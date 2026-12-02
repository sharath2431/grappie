// What every route needs. createApp() receives these as parameters ("dependency injection"):
// the real app passes real services, the tests pass fakes.
import type { Config } from './config.js';
import type { SessionRow, SessionInsert } from './services/supabase.js';

export interface CompleteOptions {
  model: string;
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
}

export interface Deps {
  config: Config;
  verifyUser: (token: string) => Promise<{ id: string; email?: string } | null>;
  countToday: (token: string, userId: string) => Promise<number>;
  logUsage: (token: string, userId: string) => Promise<void>;
  isFreeModel: (model: string) => Promise<boolean>;
  complete: (options: CompleteOptions) => Promise<{ text: string; finishReason: string | null }>;
  saveFeedback: (token: string, row: { rating: number; message: string; page: string; language: string }) => Promise<void>;
  sessions: {
    insert: (token: string, row: SessionInsert) => Promise<{ id: string; created_at: string }>;
    list: (token: string, opts: { limit: number; before?: string }) => Promise<SessionRow[]>;
    get: (token: string, id: string) => Promise<SessionRow | null>;
    remove: (token: string, id: string) => Promise<number>;
    removeAll: (token: string, userId: string) => Promise<number>;
  };
}

// Express adds these to each request (see middleware/auth.ts and middleware/validate.ts).
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      id: string;
      user?: { id: string; email?: string };
      token?: string;
      valid: Record<string, any>;
    }
  }
}
