// Rate limit = requests per IP address per minute (stops bursts and scripts).
// Different from the daily limit, which is per logged-in user per day.
import rateLimit from 'express-rate-limit';
import { tooManyRequests } from '../errors.js';

export function createRateLimiter({ limit = 20, windowMs = 60_000 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(tooManyRequests('RATE_LIMITED', 'Too many requests from your network. Please wait a minute.')),
  });
}
