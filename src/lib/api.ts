// Calls OUR server (/api/...) with the user's login token.
// Errors come back as { error: { code, message, requestId } } and become an ApiError.
import { supabase } from './supabase';

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

async function getToken() {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  return data.session?.access_token ?? null;
}

interface FetchOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function apiFetch<T>(path: string, { method = 'GET', body, signal, timeoutMs = 70_000 }: FetchOptions = {}): Promise<T> {
  const token = await getToken();
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      signal: combined,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    if (timeout.aborted) throw new ApiError('TIMEOUT', 'Timeout');
    if (signal?.aborted) throw new ApiError('CANCELLED', 'Cancelled');
    throw new ApiError('NETWORK', (e as Error).message);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(data?.error?.code ?? 'HTTP_' + res.status, data?.error?.message ?? `HTTP ${res.status}`, res.status);
  }
  return data as T;
}

/** AI calls: if the model is busy, wait a little and try once more. */
export async function aiFetch<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  try {
    return await apiFetch<T>(path, { method: 'POST', body, signal });
  } catch (e) {
    if (e instanceof ApiError && e.code === 'AI_BUSY') {
      await new Promise((r) => setTimeout(r, 2500));
      return apiFetch<T>(path, { method: 'POST', body, signal });
    }
    throw e;
  }
}

/** A message the user understands, in their language (t = translate function). */
export function friendlyError(e: unknown, t: (key: string) => string): string {
  if (!(e instanceof ApiError)) return t('errors.generic');
  switch (e.code) {
    case 'NETWORK':
      return t('errors.network');
    case 'TIMEOUT':
      return t('errors.timeout');
    case 'AI_BUSY':
      return t('errors.busy');
    case 'DAILY_LIMIT':
      return t('errors.daily');
    case 'UNAUTHORIZED':
      return t('errors.login');
    default:
      return e.message || t('errors.generic');
  }
}
