import { describe, expect, it } from 'vitest';
import { countFillers, countWords, speechStats } from '../shared/speech';
import { answerScore, overallScores } from '../shared/scoring';
import { extractJson } from '../server/interview/json';
import { loadConfig } from '../server/config';

describe('speech stats', () => {
  it('counts words', () => {
    expect(countWords('  one two   three ')).toBe(3);
    expect(countWords('')).toBe(0);
  });

  it('counts English and German filler words as whole words only', () => {
    expect(countFillers('Um, I like, you know, built it. I liked it.', 'en')).toBe(3);
    expect(countFillers('Ähm, das war halt sozusagen gut. Also ja.', 'de')).toBe(4);
    expect(countFillers('Alsoniemand', 'de')).toBe(0);
  });

  it('calculates words per minute and fillers per 100 words', () => {
    const s = speechStats([{ text: 'um ' + 'word '.repeat(59), seconds: 30 }], 'en');
    expect(s.words).toBe(60);
    expect(s.wordsPerMinute).toBe(120);
    expect(s.fillerPer100Words).toBeCloseTo(1.7, 1);
  });

  it('gives null instead of a fake number when there is too little data', () => {
    const s = speechStats([{ text: 'hello', seconds: 2 }], 'en');
    expect(s.wordsPerMinute).toBeNull();
    expect(speechStats([], 'en').fillerPer100Words).toBeNull();
  });
});

describe('scoring', () => {
  const ev = (index: number, n: number) => ({ index, scores: { relevance: n, structure: n, specificity: n, communication: n }, feedback: '', tip: '' });
  const rec = (skipped: boolean) => ({ question: 'q', category: 'c', answer: skipped ? '' : 'answer', skipped, seconds: 10 });

  it('turns four 1-10 ratings into a 0-100 score', () => {
    expect(answerScore(ev(0, 7))).toBe(70);
  });

  it('overall = 75% answer quality + 25% completion', () => {
    const r = overallScores([rec(false), rec(false), rec(true), rec(true)], [ev(0, 8), ev(1, 6)]);
    expect(r).toMatchObject({ answerQuality: 70, completion: 50, overall: 65, answered: 2, total: 4 });
  });

  it('ignores ratings for skipped questions', () => {
    const r = overallScores([rec(false), rec(true)], [ev(0, 8), ev(1, 2)]);
    expect(r.answerQuality).toBe(80);
  });
});

describe('AI JSON extraction', () => {
  it('finds JSON inside code fences and text', () => {
    expect(extractJson('Here:\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('[1,2] done')).toEqual([1, 2]);
  });
  it('throws when there is no JSON', () => {
    expect(() => extractJson('no json')).toThrow();
  });
});

describe('server config', () => {
  it('uses the same Supabase project as the website (VITE_ pair first, never mixed)', () => {
    const c = loadConfig({ VITE_SUPABASE_URL: 'https://site.supabase.co', VITE_SUPABASE_ANON_KEY: 'site-key', SUPABASE_URL: 'https://other.supabase.co', SUPABASE_ANON_KEY: 'other-key' } as any);
    expect([c.supabaseUrl, c.supabaseAnonKey]).toEqual(['https://site.supabase.co', 'site-key']);
    const d = loadConfig({ SUPABASE_URL: ' https://other.supabase.co\n', SUPABASE_ANON_KEY: 'other-key' } as any);
    expect([d.supabaseUrl, d.supabaseAnonKey]).toEqual(['https://other.supabase.co', 'other-key']);
  });
});
