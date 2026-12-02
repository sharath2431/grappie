// POST /api/coach/review — feedback on a German application. Nothing is stored.
import { Router } from 'express';
import { AppError } from '../errors.js';
import { requireUser } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { guardAiRequest } from '../services/aiGuard.js';
import { completeJson } from '../services/completeJson.js';
import { coachRequest } from '../schemas.js';
import { buildCoachMessages, coachSchema } from '../coach/prompts.js';
import type { Deps } from '../types.js';

export function coachRouter(deps: Deps) {
  const router = Router();
  router.use(requireUser(deps.verifyUser));

  router.post('/review', validateBody(coachRequest), async (req, res) => {
    const input = req.valid.body;
    const left = await guardAiRequest(deps, { token: req.token!, userId: req.user!.id, model: input.model });
    res.set('X-Usage-Remaining', String(left));
    const result = await completeJson(
      deps,
      { model: input.model, messages: buildCoachMessages(input), temperature: 0.3, maxTokens: 3000 },
      coachSchema,
    );
    if (!result) throw new AppError(502, 'AI_BAD_OUTPUT', 'The AI did not return a valid review. Please try again or choose another model.');
    const order = { missing: 0, partly: 1, met: 2 } as const;
    result.data.requirements.sort((a, b) => order[a.status] - order[b.status]);
    res.json({ ...result.data, model: result.model });
  });
  return router;
}
