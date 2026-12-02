// The three AI steps of an interview:
//   POST /api/interview/questions  -> personalised questions (1 AI call)
//   POST /api/interview/followup   -> one follow-up question, or none (1 AI call)
//   POST /api/interview/evaluate   -> scores + feedback for every answer (1 AI call)
import { Router, type Request } from 'express';
import type { ZodType } from 'zod';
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
import { parseAiJson } from '../interview/json.js';
import type { CompleteOptions, Deps } from '../types.js';

const AI_TIMEOUT_MS = 50_000; // stays under the 60-second hosting limit

/** One AI call + JSON check. If the JSON is broken, ask once more (models sometimes slip). */
async function completeJson<T>(deps: Deps, options: CompleteOptions, schema: ZodType<T>, tries = 2): Promise<T | null> {
  for (let i = 0; i < tries; i++) {
    const { text } = await deps.complete({ ...options, signal: AbortSignal.timeout(AI_TIMEOUT_MS) });
    const parsed = parseAiJson(text, schema);
    if (parsed) return parsed;
  }
  return null;
}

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
    res.json({ questions: result.questions.slice(0, input.count) });
  });

  router.post('/followup', validateBody(followUpRequest), async (req, res) => {
    const input = req.valid.body;
    await guard(deps, req, res);
    // A follow-up is optional: if the AI answer is unusable, we simply continue without one.
    const result = await completeJson(
      deps,
      { model: input.model, messages: buildFollowUpMessages(input), temperature: 0.4, maxTokens: 400 },
      followUpSchema,
      1,
    );
    const followUp = result?.followUp?.trim() || null;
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
    );
    if (!result) throw new AppError(502, 'AI_BAD_OUTPUT', 'The AI did not return a valid evaluation. Please try again or choose another model.');
    // Keep only ratings for questions that exist and were answered, one per question.
    const seen = new Set<number>();
    const answers = result.answers.filter((a) => {
      const r = input.records[a.index];
      if (!r || r.skipped || !r.answer.trim() || seen.has(a.index)) return false;
      seen.add(a.index);
      return true;
    });
    res.json({ answers, summary: result.summary });
  });

  return router;
}
