// One AI step that must return JSON, with automatic model switching. Used by every AI route.
import type { ZodType } from 'zod';
import { AppError } from '../errors.js';
import { parseAiJson } from '../interview/json.js';
import type { CompleteOptions, Deps } from '../types.js';

const TOTAL_BUDGET_MS = 52_000; // all attempts together stay under the 60-second hosting limit
const MIN_ATTEMPT_MS = 8_000;

// Errors where another model may succeed. Everything else (e.g. invalid key) stops at once.
const SWITCHABLE = new Set(['AI_BUSY', 'AI_ERROR', 'MODEL_NOT_FOUND', 'AI_TIMEOUT']);

/** The chosen model first, then the free backup models (no duplicates). */
async function modelChain(deps: Deps, chosen: string): Promise<string[]> {
  const chain = [chosen];
  for (const m of deps.config.fallbackModels) {
    if (!chain.includes(m) && (await deps.isFreeModel(m).catch(() => false))) chain.push(m);
  }
  return chain;
}

/**
 * One AI step with automatic model switching:
 *   - broken JSON  -> ask the same model once more
 *   - busy / error / timeout / still broken -> try the next free backup model
 * Returns the parsed result and which model answered, or null if every model failed.
 */
export async function completeJson<T>(
  deps: Deps,
  options: CompleteOptions,
  schema: ZodType<T>,
  { triesPerModel = 2, fallback = true } = {},
): Promise<{ data: T; model: string } | null> {
  const started = Date.now();
  let lastError: AppError | null = null;
  const chain = fallback ? await modelChain(deps, options.model) : [options.model];
  for (const model of chain) {
    for (let i = 0; i < triesPerModel; i++) {
      const left = TOTAL_BUDGET_MS - (Date.now() - started);
      if (left < MIN_ATTEMPT_MS) break;
      try {
        const { text } = await deps.complete({ ...options, model, signal: AbortSignal.timeout(left) });
        const parsed = parseAiJson(text, schema);
        if (parsed) return { data: parsed, model };
      } catch (e) {
        const err = e instanceof AppError ? e : (e as Error)?.name === 'TimeoutError' ? new AppError(504, 'AI_TIMEOUT', 'The AI took too long.') : null;
        if (!err || !SWITCHABLE.has(err.code)) throw e;
        lastError = err;
        break; // this model is busy or broken: go to the next one
      }
    }
  }
  if (lastError?.code === 'AI_BUSY') throw lastError;
  return null;
}

