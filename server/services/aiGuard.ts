// Checks before EVERY AI call: server configured? model free? user under the daily limit?
import { AppError, forbidden, tooManyRequests } from '../errors.js';
import type { Deps } from '../types.js';

export async function guardAiRequest(deps: Deps, { token, userId, model }: { token: string; userId: string; model: string }) {
  const { config, isFreeModel, countToday, logUsage } = deps;
  if (!config.openRouterKey) throw new AppError(500, 'CONFIG_MISSING', 'Server is not configured: OPENROUTER_API_KEY is missing.');
  if (!(await isFreeModel(model))) throw forbidden('MODEL_NOT_ALLOWED', `Only free models are allowed (${model}).`);
  const used = await countToday(token, userId);
  if (used >= config.dailyLimit) {
    throw tooManyRequests('DAILY_LIMIT', `Daily limit reached (${config.dailyLimit} AI calls per day). Try again tomorrow.`);
  }
  await logUsage(token, userId);
  return config.dailyLimit - used - 1; // calls left today
}
