// POST /api/feedback — a star rating + optional message from a logged-in user.
import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { feedbackCreate } from '../schemas.js';
import type { Deps } from '../types.js';

export function feedbackRouter(deps: Deps) {
  const router = Router();
  router.use(requireUser(deps.verifyUser));
  router.post('/', validateBody(feedbackCreate), async (req, res) => {
    await deps.saveFeedback(req.token!, req.valid.body);
    res.status(201).json({ ok: true });
  });
  return router;
}
