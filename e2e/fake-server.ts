// The REAL Grappie server, but with a fake AI and an in-memory database.
// Used only by the browser tests (Playwright): no keys, no internet, same answers every time.
import { randomUUID } from 'node:crypto';
import { createApp } from '../server/app.js';
import type { SessionRow } from '../server/services/supabase.js';

const store: SessionRow[] = [];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function complete({ messages }: { messages: { content: string }[] }) {
  await sleep(150);
  const sys = messages[0].content;
  const user = messages[1].content;
  const de = sys.includes('Deutsch');
  const json = (o: unknown) => ({ text: JSON.stringify(o), finishReason: 'stop' });

  if (sys.includes('Write interview questions')) {
    return json({
      questions: de
        ? [{ q: 'Erzählen Sie mir von Ihrem Projekt Cocode.', category: 'Projekt' }, { q: 'Wie haben Sie einen schwierigen Bug gelöst?', category: 'Verhalten' }, { q: 'Warum möchten Sie zu uns?', category: 'Motivation' }]
        : [{ q: 'Tell me about your project Cocode.', category: 'Project' }, { q: 'Describe a difficult bug you fixed.', category: 'Behavioural' }, { q: 'Why do you want this internship?', category: 'Motivation' }],
    });
  }
  if (sys.includes('follow-up')) return json({ followUp: user.includes('Cocode') ? (de ? 'Was war das messbare Ergebnis?' : 'What was the measurable result?') : null });
  if (sys.includes('careers adviser')) {
    return json({
      matchScore: 68,
      requirements: [
        { requirement: 'React', status: 'met', evidence: 'Cocode project' },
        { requirement: 'German B2', status: 'missing', evidence: '' },
        { requirement: 'TypeScript', status: 'partly', evidence: 'Grappie' },
      ],
      missingKeywords: ['Docker', 'Scrum'],
      germanConventions: [{ ok: false, point: 'State your language levels (e.g. German B1).' }],
      improvements: [{ before: 'I made an app', after: 'Built an AI interview coach in React and TypeScript, tested with 50+ tests.', why: 'Concrete and measurable.' }],
      summary: 'A good technical match; German level is the main gap.',
    });
  }
  // evaluation: score by answer length (long = strong), so the lab gets realistic numbers
  const answers = [...user.matchAll(/#(\d+)\nQuestion: .*\nAnswer: (.*)/g)]
    .filter((m) => m[2] !== '(skipped)')
    .map((m) => {
      const words = m[2].split(/\s+/).length;
      const s = words > 60 ? 8 : words >= 25 ? 5 : 3;
      return {
        index: Number(m[1]),
        scores: { relevance: s, structure: s, specificity: s, communication: s },
        feedback: de ? 'Klare Antwort, aber ohne Zahlen.' : 'Clear answer, but without numbers.',
        tip: de ? 'Nennen Sie ein konkretes Ergebnis.' : 'Name one concrete result.',
        example: de ? 'Ich habe Cocode gebaut … [Ergebnis in Zahlen].' : 'I built Cocode … [result in numbers].',
      };
    });
  return json({
    answers,
    summary: {
      strengths: ['Clear language', 'Good project example', 'Motivated'],
      weaknesses: ['Few numbers', 'STAR not complete', 'Short answers'],
      improvements: ['Use STAR', 'Quantify results', 'Research the company'],
      verdict: de ? 'Solide Grundlage.' : 'A solid base.',
    },
  });
}

const port = Number(process.env.FAKE_API_PORT) || 3002;
createApp({
  config: {
    openRouterKey: 'fake', supabaseUrl: 'x', supabaseAnonKey: 'y', dailyLimit: 1000,
    rateLimitPerMinute: 1000, generalRateLimitPerMinute: 1000, appUrl: 'x', defaultModel: 'test/model:free', fallbackModels: [],
  },
  verifyUser: async (t) => (t === 'test-token' ? { id: 'u1', email: 'test@example.com' } : null),
  countToday: async () => 0,
  logUsage: async () => {},
  isFreeModel: async (m) => m.endsWith(':free'),
  complete,
  saveFeedback: async () => {},
  sessions: {
    insert: async (_t, row) => {
      const r = { ...row, id: randomUUID(), created_at: new Date().toISOString() } as SessionRow;
      store.unshift(r);
      return { id: r.id, created_at: r.created_at };
    },
    list: async (_t, { limit }) => store.slice(0, limit + 1),
    get: async (_t, id) => store.find((r) => r.id === id) ?? null,
    remove: async (_t, id) => {
      const i = store.findIndex((r) => r.id === id);
      if (i < 0) return 0;
      store.splice(i, 1);
      return 1;
    },
    removeAll: async () => store.splice(0).length,
  },
}).listen(port, () => console.log(`fake api on ${port}`));
