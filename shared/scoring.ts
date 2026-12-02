// How the final scores are calculated. The formula is shown in the report, so users can check it.
import type { AnswerEvaluation, AnswerRecord } from './types';

export const SCORE_WEIGHTS = { answerQuality: 0.75, completion: 0.25 } as const;

/** Average of the four AI ratings (1-10) for one answer, as 0-100. */
export function answerScore(e: AnswerEvaluation): number {
  const { relevance, structure, specificity, communication } = e.scores;
  return Math.round(((relevance + structure + specificity + communication) / 4) * 10);
}

/**
 * Overall = 75% answer quality (AI rating of answered questions) + 25% completion (share answered).
 * Camera and speech numbers are shown separately and do NOT change this score.
 */
export function overallScores(records: AnswerRecord[], evaluations: AnswerEvaluation[]) {
  const answered = records.filter((r) => !r.skipped && r.answer.trim()).length;
  const completion = records.length ? Math.round((answered / records.length) * 100) : 0;
  const rated = evaluations.filter((e) => records[e.index] && !records[e.index].skipped);
  const answerQuality = rated.length ? Math.round(rated.reduce((s, e) => s + answerScore(e), 0) / rated.length) : 0;
  const overall = Math.round(answerQuality * SCORE_WEIGHTS.answerQuality + completion * SCORE_WEIGHTS.completion);
  return { overall, answerQuality, completion, answered, total: records.length };
}
