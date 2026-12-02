// Types shared by the browser (src/) and the server (server/).

export const LANGUAGES = ['en', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];

export const INTERVIEW_TYPES = ['technical', 'hr', 'behavioural', 'mixed'] as const;
export type InterviewType = (typeof INTERVIEW_TYPES)[number];

/** One interview question written by the AI. */
export interface Question {
  q: string; // the question text
  category: string; // e.g. "Project deep-dive", "Motivation"
}

/** What the candidate said for one question (plus an optional follow-up). */
export interface AnswerRecord {
  question: string;
  category: string;
  answer: string; // '' when skipped
  skipped: boolean;
  followUp?: { question: string; answer: string };
  seconds: number; // how long the candidate spoke
}

/** The AI's rating of one answer. Scores are 1-10. */
export interface AnswerEvaluation {
  index: number;
  scores: { relevance: number; structure: number; specificity: number; communication: number };
  feedback: string;
  tip: string;
  example?: string; // a short example of a strong answer
}

export interface EvaluationSummary {
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  verdict: string;
}

export interface Evaluation {
  answers: AnswerEvaluation[];
  summary: EvaluationSummary;
}

/** Measured on the user's device by the camera (MediaPipe). Percentages 0-100, null = no camera data. */
export interface AttentionSummary {
  facePresentPct: number | null;
  eyeContactPct: number | null;
  samples: number;
}

/** Measured from the speech-to-text transcript. */
export interface SpeechStats {
  words: number;
  wordsPerMinute: number | null;
  fillerCount: number;
  fillerPer100Words: number | null;
}
