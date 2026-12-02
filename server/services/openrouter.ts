// Talks to OpenRouter (one API for many AI models). Only the server has the secret key.
import { AppError } from '../errors.js';
import type { CompleteOptions } from '../types.js';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

/** Turns OpenRouter's HTTP errors into clear messages for the user. */
export async function toAppError(res: Response): Promise<AppError> {
  const detail = await res
    .json()
    .then((d: any) => d?.error?.message)
    .catch(() => '');
  const extra = detail ? ` (${detail})` : '';
  if (res.status === 401 || res.status === 403) return new AppError(502, 'AI_KEY_INVALID', 'The server AI key is not valid.');
  if (res.status === 402) return new AppError(502, 'AI_NO_CREDITS', 'The AI account has no credits left.');
  if (res.status === 404) return new AppError(400, 'MODEL_NOT_FOUND', `This AI model is not available.${extra}`);
  if (res.status === 429) return new AppError(503, 'AI_BUSY', `The AI model is busy. Try again in a moment.${extra}`);
  return new AppError(502, 'AI_ERROR', `The AI provider returned an error (HTTP ${res.status}).${extra}`);
}

export function createOpenRouter({ apiKey, appUrl, fetchImpl = fetch }: { apiKey: string; appUrl: string; fetchImpl?: typeof fetch }) {
  return {
    async complete({ model, messages, maxTokens = 2000, temperature = 0.4, signal }: CompleteOptions) {
      const res = await fetchImpl(OPENROUTER_URL, {
        method: 'POST',
        signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': appUrl,
          'X-Title': 'Grappie',
        },
        body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
      });
      if (!res.ok) throw await toAppError(res);
      const data: any = await res.json().catch(() => ({}));
      if (data?.error) throw new AppError(502, 'AI_ERROR', `The AI provider returned an error. (${data.error.message})`);
      return {
        text: String(data?.choices?.[0]?.message?.content ?? ''),
        finishReason: (data?.choices?.[0]?.finish_reason as string) ?? null,
      };
    },
  };
}
