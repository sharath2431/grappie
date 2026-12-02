// The three AI steps of an interview:
//   POST /api/interview/questions  -> personalised questions (1 AI call)
//   POST /api/interview/followup   -> one follow-up question, or none (1 AI call)
//   POST /api/interview/evaluate   -> scores + feedback for every answer (1 AI call)
import { Router, type Request } from 'express';
import { AppError } from '../errors.js';
import { requireUser } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { guardAiRequest } from '../services/aiGuard.js';
import { evaluateRequest, followUpRequest, questionsRequest } from '../schemas.js';
import {
  buildEvaluationMessages,
  buildFollowUpMessages,
  buildQuestionMessages,
  evaluationSchema,
  followUpSchema,
  questionsSchema,
} from '../interview/prompts.js';
import { completeJson } from '../services/completeJson.js';
import type { Deps } from '../types.js';

async function guard(deps: Deps, req: Request, res: any) {
  const left = await guardAiRequest(deps, { token: req.token!, userId: req.user!.id, model: req.valid.body.model });
  res.set('X-Usage-Remaining', String(left));
}

export function interviewRouter(deps: Deps) {
  const router = Router();
  router.use(requireUser(deps.verifyUser));

  router.post('/questions', validateBody(questionsRequest), async (req, res) => {
    const input = req.valid.body;
    await guard(deps, req, res);
    const result = await completeJson(
      deps,
      { model: input.model, messages: buildQuestionMessages(input), temperature: 0.7, maxTokens: 2500 },
      questionsSchema,
    );
    if (!result) throw new AppError(502, 'AI_BAD_OUTPUT', 'The AI did not return valid questions. Please try again or choose another model.');
    res.json({ questions: result.data.questions.slice(0, input.count), model: result.model });
  });

  router.post('/followup', validateBody(followUpRequest), async (req, res) => {
    const input = req.valid.body;
    await guard(deps, req, res);
    // A follow-up is optional: if the AI answer is unusable, we simply continue without one.
    const result = await completeJson(
      deps,
      { model: input.model, messages: buildFollowUpMessages(input), temperature: 0.4, maxTokens: 400 },
      followUpSchema,
      { triesPerModel: 1 },
    ).catch(() => null);
    const followUp = result?.data.followUp?.trim() || null;
    res.json({ followUp });
  });

  router.post('/evaluate', validateBody(evaluateRequest), async (req, res) => {
    const input = req.valid.body;
    if (input.records.every((r: { skipped: boolean; answer: string }) => r.skipped || !r.answer.trim())) {
      throw new AppError(400, 'NOTHING_TO_RATE', 'You did not answer any question, so there is nothing to rate.');
    }
    await guard(deps, req, res);
    const result = await completeJson(
      deps,
      { model: input.model, messages: buildEvaluationMessages(input), temperature: 0.2, maxTokens: 4000 },
      evaluationSchema,
      input.strictModel ? { triesPerModel: 1, fallback: false } : {},
    );
    if (!result) throw new AppError(502, 'AI_BAD_OUTPUT', 'The AI did not return a valid evaluation. Please try again or choose another model.');
    // Keep only ratings for questions that exist and were answered, one per question.
    const seen = new Set<number>();
    const answers = result.data.answers.filter((a) => {
      const r = input.records[a.index];
      if (!r || r.skipped || !r.answer.trim() || seen.has(a.index)) return false;
      seen.add(a.index);
      return true;
    });
    res.json({ answers, summary: result.data.summary, model: result.model });
  });

  return router;
}
