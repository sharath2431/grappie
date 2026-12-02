// A fake world for tests: fake login, fake database, fake AI. No internet, no keys.
import { vi } from 'vitest';
import { createApp } from '../server/app.js';
import type { Deps } from '../server/types.js';
import type { SessionRow } from '../server/services/supabase.js';

export function makeApp(opts: { aiReplies?: (string | Error)[]; used?: number; dailyLimit?: number; fallbackModels?: string[] } = {}) {
  const replies = [...(opts.aiReplies ?? [])];
  const store: SessionRow[] = [];
  const logUsage = vi.fn(async () => {});
  const feedback: unknown[] = [];
  const complete = vi.fn(async (_o: { model: string }) => {
    const next = replies.shift() ?? '';
    if (next instanceof Error) throw next;
    return { text: next, finishReason: 'stop' };
  });
  const deps: Deps = {
    config: {
      openRouterKey: 'test-key',
      supabaseUrl: 'x',
      supabaseAnonKey: 'y',
      dailyLimit: opts.dailyLimit ?? 30,
      rateLimitPerMinute: 1000,
      generalRateLimitPerMinute: 1000,
      appUrl: 'http://localhost',
      defaultModel: 'free/model:free',
      fallbackModels: opts.fallbackModels ?? [],
    },
    verifyUser: async (t) => (t === 'good' ? { id: 'user-1' } : t === 'other' ? { id: 'user-2' } : null),
    countToday: async () => opts.used ?? 0,
    logUsage,
    isFreeModel: async (m) => m.endsWith(':free'),
    complete,
    saveFeedback: async (_t, row) => {
      feedback.push(row);
    },
    sessions: {
      insert: async (token, row) => {
        const saved = { ...row, id: crypto.randomUUID(), created_at: new Date(Date.now() + store.length).toISOString(), owner: token } as any;
        store.push(saved);
        return { id: saved.id, created_at: saved.created_at };
      },
      list: async (token, { limit, before }) =>
        store
          .filter((r: any) => r.owner === token && (!before || r.created_at < before))
          .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
          .slice(0, limit + 1),
      get: async (token, id) => store.find((r: any) => r.id === id && r.owner === token) ?? null,
      remove: async (token, id) => {
        const i = store.findIndex((r: any) => r.id === id && r.owner === token);
        if (i < 0) return 0;
        store.splice(i, 1);
        return 1;
      },
      removeAll: async (token) => {
        const before = store.length;
        for (let i = store.length - 1; i >= 0; i--) if ((store[i] as any).owner === token) store.splice(i, 1);
        return before - store.length;
      },
    },
  };
  return { app: createApp(deps), complete, logUsage, store, feedback };
}

export const RESUME = 'Jane Doe. Computer science student. Built a React and Node.js web app with OpenRouter and Supabase. Python, SQL.';
