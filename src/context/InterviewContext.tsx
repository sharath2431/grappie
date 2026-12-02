// Holds the current interview while moving from Setup -> Interview -> Report.
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { InterviewType, Language, Question } from '../../shared/types';

export interface InterviewSetup {
  resumeText: string;
  jobDescription: string;
  type: InterviewType;
  language: Language;
  role: string;
  company: string;
  count: number;
  followUps: boolean;
  model: string;
  useCamera: boolean;
}

interface InterviewState {
  setup: InterviewSetup | null;
  questions: Question[];
  stream: MediaStream | null;
  start: (setup: InterviewSetup, questions: Question[], stream: MediaStream | null) => void;
  reset: () => void;
}

const InterviewContext = createContext<InterviewState | null>(null);

export function InterviewProvider({ children }: { children: ReactNode }) {
  const [setup, setSetup] = useState<InterviewSetup | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const value: InterviewState = {
    setup,
    questions,
    stream,
    start(s, q, st) {
      setSetup(s);
      setQuestions(q);
      setStream(st);
    },
    reset() {
      stream?.getTracks().forEach((t) => t.stop());
      setStream(null);
      setQuestions([]);
    },
  };
  return <InterviewContext.Provider value={value}>{children}</InterviewContext.Provider>;
}

export function useInterview() {
  const ctx = useContext(InterviewContext);
  if (!ctx) throw new Error('useInterview must be used inside <InterviewProvider>');
  return ctx;
}
