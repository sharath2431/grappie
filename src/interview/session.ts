// Builds the object that is saved to the database and shown in the report.
import { overallScores } from '../../shared/scoring';
import type { AnswerRecord, AttentionSummary, Evaluation, SpeechStats } from '../../shared/types';
import type { InterviewSetup } from '../context/InterviewContext';

export interface SessionItem extends AnswerRecord {
  evaluation: Evaluation['answers'][number] | null;
}

export interface SessionData {
  id?: string;
  created_at?: string;
  language: InterviewSetup['language'];
  interview_type: InterviewSetup['type'];
  target_role: string | null;
  target_company: string | null;
  model: string;
  duration_seconds: number;
  overall_score: number;
  answer_quality: number;
  completion: number;
  delivery: { attention: AttentionSummary | null; speech: SpeechStats };
  summary: Evaluation['summary'];
  items: SessionItem[];
}

export function buildSession(
  setup: InterviewSetup,
  records: AnswerRecord[],
  evaluation: Evaluation,
  extras: { durationSeconds: number; attention: AttentionSummary | null; speech: SpeechStats },
): SessionData {
  const scores = overallScores(records, evaluation.answers);
  return {
    language: setup.language,
    interview_type: setup.type,
    target_role: setup.role.trim() || null,
    target_company: setup.company.trim() || null,
    model: setup.model,
    duration_seconds: Math.min(7200, Math.round(extras.durationSeconds)),
    overall_score: scores.overall,
    answer_quality: scores.answerQuality,
    completion: scores.completion,
    delivery: { attention: extras.attention, speech: extras.speech },
    summary: evaluation.summary,
    items: records.map((r, i) => ({ ...r, evaluation: evaluation.answers.find((a) => a.index === i) ?? null })),
  };
}
