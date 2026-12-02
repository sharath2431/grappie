// Builds the Express app. Order matters:
//   request ID -> JSON body -> rate limits -> route (login check -> validation -> handler) -> error handler
import express from 'express';
import { requestId } from './middleware/requestId.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { interviewRouter } from './routes/interview.js';
import { sessionsRouter } from './routes/sessions.js';
import { coachRouter } from './routes/coach.js';
import { feedbackRouter } from './routes/feedback.js';
import type { Deps } from './types.js';

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url ? 'invalid URL' : null;
  }
};

export function createApp(deps: Deps) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestId);
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/api/config', (_req, res) => {
    res.json({
      defaultModel: deps.config.defaultModel || null,
      dailyLimit: deps.config.dailyLimit,
      // Public info (it is also inside the website's code): which Supabase project the SERVER uses,
      // so a mismatch with the website's project is easy to spot. Never the key itself.
      supabaseHost: hostOf(deps.config.supabaseUrl),
      supabaseKeySet: Boolean(deps.config.supabaseAnonKey),
    });
  });

  app.use('/api', createRateLimiter({ limit: deps.config.generalRateLimitPerMinute }));
  app.use('/api/interview', createRateLimiter({ limit: deps.config.rateLimitPerMinute }), interviewRouter(deps));
  app.use('/api/coach', createRateLimiter({ limit: deps.config.rateLimitPerMinute }), coachRouter(deps));
  app.use('/api/sessions', sessionsRouter(deps));
  app.use('/api/feedback', createRateLimiter({ limit: 5 }), feedbackRouter(deps));

  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
