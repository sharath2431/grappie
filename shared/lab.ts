// AI evaluation lab: a small labelled test set + the maths to measure how well a model rates answers.
// Each question has one strong, one average and one weak answer, written by hand so the "right" level is known.
import type { AnswerEvaluation, AnswerRecord } from './types';
import { answerScore } from './scoring';

export type Level = 'good' | 'average' | 'weak';
export interface LabItem {
  question: string;
  category: string;
  level: Level;
  answer: string;
}

const Q = {
  conflict: 'Tell me about a time you had a disagreement with a teammate. How did you handle it?',
  rest: 'What is the difference between PUT and PATCH in a REST API?',
  why: 'Why do you want to do your internship in Germany, and why at our company?',
  bug: 'Describe the hardest bug you have fixed. How did you find the cause?',
};

export const LAB_ITEMS: LabItem[] = [
  {
    question: Q.conflict, category: 'behavioural', level: 'good',
    answer:
      'In my second-year web project, a teammate wanted to rewrite our backend in a new framework two weeks before the deadline. I disagreed because we had no time to test it. ' +
      'I asked for a 20-minute call, listed the risks and suggested a compromise: we keep the current backend for the deadline and he builds a small prototype in the new framework afterwards. ' +
      'He agreed. We delivered on time with all tests passing, and his prototype later became the base for version two. I learned to argue with facts and to offer an option, not only a "no".',
  },
  {
    question: Q.conflict, category: 'behavioural', level: 'average',
    answer:
      'Once a teammate and I disagreed about which database to use. We talked about it and in the end we chose PostgreSQL because most of the team knew it. It worked out fine and the project was finished.',
  },
  {
    question: Q.conflict, category: 'behavioural', level: 'weak',
    answer: 'I do not really have conflicts, I get along with everyone. If there is a problem I just do what the others want.',
  },
  {
    question: Q.rest, category: 'technical', level: 'good',
    answer:
      'PUT replaces the whole resource with the body you send, so missing fields are reset; PATCH sends only the fields that change. PUT should be idempotent: sending the same request twice gives the same result. ' +
      'PATCH is not guaranteed to be idempotent, for example a patch that says "add 1 to the counter". In practice I use PATCH for small updates like changing a user\'s email, and PUT when the client owns the full object.',
  },
  {
    question: Q.rest, category: 'technical', level: 'average',
    answer: 'PUT updates the full object and PATCH updates only part of it. Both are used to change data on the server.',
  },
  {
    question: Q.rest, category: 'technical', level: 'weak',
    answer: 'They are both HTTP methods. I think PATCH is newer. I normally just use POST for everything so I am not sure.',
  },
  {
    question: Q.why, category: 'motivation', level: 'good',
    answer:
      'I study in a German-Indian dual degree in Albstadt, so I already live here and my German is at B1 and improving. I want to work where engineering quality matters, and German companies are known for that. ' +
      'Your team builds the diagnostics software for industrial machines, which connects directly to my AI projects: I built an AI code-analysis tool and an interview coach. ' +
      'An internship with you would let me apply that to real production data, and it fits my study plan, which requires a six-month internship from February 2027.',
  },
  {
    question: Q.why, category: 'motivation', level: 'average',
    answer: 'Germany has a strong industry and good opportunities for engineers. Your company is well known and I think I can learn a lot here and grow my skills.',
  },
  {
    question: Q.why, category: 'motivation', level: 'weak',
    answer: 'Because I need an internship for my degree and you were hiring.',
  },
  {
    question: Q.bug, category: 'technical', level: 'good',
    answer:
      'Our app sometimes showed an empty AI answer, but only for some models. First I logged the provider\'s finish reason and the length of the reply. ' +
      'That showed the provider returned nothing at all, so my first idea, a token limit, was wrong. I added a clear error message with the finish reason and an automatic switch to a backup model. ' +
      'Empty answers stopped reaching users, and I wrote a test so it cannot come back. The lesson: measure first, then fix.',
  },
  {
    question: Q.bug, category: 'technical', level: 'average',
    answer: 'I had a bug where the login did not work. I searched online, found that the redirect URL was wrong in the settings, and changed it. After that it worked.',
  },
  {
    question: Q.bug, category: 'technical', level: 'weak',
    answer: 'I had many bugs. Usually I ask ChatGPT and it fixes them.',
  },
];

export const labRecords = (): AnswerRecord[] =>
  LAB_ITEMS.map((i) => ({ question: i.question, category: i.category, answer: i.answer, skipped: false, seconds: 60 }));

/** Score (0-100) -> level. Same bands are shown on the lab page. */
export function levelOf(score: number): Level {
  return score >= 70 ? 'good' : score >= 45 ? 'average' : 'weak';
}

const RANK: Record<Level, number> = { weak: 0, average: 1, good: 2 };

export interface RunResult {
  ok: boolean; // valid JSON with a rating for every answer
  ms: number;
  scores: (number | null)[]; // one per LAB_ITEMS entry
}

export function scoresFromEvaluation(answers: AnswerEvaluation[]): (number | null)[] {
  return LAB_ITEMS.map((_, i) => {
    const a = answers.find((x) => x.index === i);
    return a ? answerScore(a) : null;
  });
}

export interface ModelMetrics {
  runs: number;
  validRate: number; // % of runs with usable output
  accuracy: number | null; // % of answers put in the right level
  orderAccuracy: number | null; // % of answer pairs (same question) ranked in the right order
  spread: number | null; // average score change between runs (lower = more consistent)
  avgMs: number | null;
  avgScoreByLevel: Record<Level, number | null>;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : null);

export function computeMetrics(runs: RunResult[]): ModelMetrics {
  const good = runs.filter((r) => r.ok);
  let hit = 0, total = 0, pairsOk = 0, pairs = 0;
  const byLevel: Record<Level, number[]> = { good: [], average: [], weak: [] };

  for (const run of good) {
    run.scores.forEach((s, i) => {
      if (s === null) return;
      total++;
      if (levelOf(s) === LAB_ITEMS[i].level) hit++;
      byLevel[LAB_ITEMS[i].level].push(s);
    });
    // pairwise order within each question
    for (let i = 0; i < LAB_ITEMS.length; i++) {
      for (let j = i + 1; j < LAB_ITEMS.length; j++) {
        const a = LAB_ITEMS[i], b = LAB_ITEMS[j];
        const sa = run.scores[i], sb = run.scores[j];
        if (a.question !== b.question || sa === null || sb === null) continue;
        pairs++;
        if (Math.sign(sa - sb) === Math.sign(RANK[a.level] - RANK[b.level])) pairsOk++;
      }
    }
  }

  // consistency: for each answer, the average distance between its scores in different runs
  let spread: number | null = null;
  if (good.length >= 2) {
    const diffs: number[] = [];
    LAB_ITEMS.forEach((_, i) => {
      const s = good.map((r) => r.scores[i]).filter((x): x is number => x !== null);
      for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) diffs.push(Math.abs(s[a] - s[b]));
    });
    const d = avg(diffs);
    spread = d === null ? null : Math.round(d * 10) / 10;
  }

  const ms = avg(runs.map((r) => r.ms));
  const lvl = (l: Level) => {
    const v = avg(byLevel[l]);
    return v === null ? null : Math.round(v);
  };
  return {
    runs: runs.length,
    validRate: pct(good.length, runs.length) ?? 0,
    accuracy: pct(hit, total),
    orderAccuracy: pct(pairsOk, pairs),
    spread,
    avgMs: ms === null ? null : Math.round(ms),
    avgScoreByLevel: { good: lvl('good'), average: lvl('average'), weak: lvl('weak') },
  };
}
