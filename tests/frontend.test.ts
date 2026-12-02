// Tests for browser logic that does not need a real browser.
import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';
import { de } from '../src/i18n/de';
import { format, translate } from '../src/i18n';
import { AttentionCounter, headPose, isEyeContact } from '../src/interview/attention';
import { pickFreeTextModels } from '../src/lib/models';
import { buildSession } from '../src/interview/session';
import { cleanText } from '../src/interview/resumeParser';

/** All "a.b.c" keys of a nested object. */
function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
}

describe('translations', () => {
  it('German has exactly the same keys as English', () => {
    expect(keys(de).sort()).toEqual(keys(en).sort());
  });
  it('no German text is left empty', () => {
    const empty = keys(de).filter((k) => translate('de', k) === '');
    expect(empty).toEqual([]);
  });
  it('fills in {{variables}}', () => {
    expect(format('Question {{n}} of {{total}}', { n: 2, total: 6 })).toBe('Question 2 of 6');
    expect(translate('de', 'interview.question', { n: 1, total: 4 })).toBe('Frage 1 von 4');
  });
});

/** Column-major 4x4 matrix for a head turned by yaw (around Y) and pitch (around X), in degrees. */
function matrix(yawDeg: number, pitchDeg: number): number[] {
  const y = (yawDeg * Math.PI) / 180;
  const p = (pitchDeg * Math.PI) / 180;
  // R = Ry(yaw) * Rx(pitch), written row by row
  const R = [
    [Math.cos(y), Math.sin(y) * Math.sin(p), Math.sin(y) * Math.cos(p)],
    [0, Math.cos(p), -Math.sin(p)],
    [-Math.sin(y), Math.cos(y) * Math.sin(p), Math.cos(y) * Math.cos(p)],
  ];
  const m = new Array(16).fill(0);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) m[col * 4 + row] = R[row][col];
  m[15] = 1;
  return m;
}

describe('eye-contact tracking maths', () => {
  it('reads head yaw and pitch from the matrix', () => {
    expect(headPose(matrix(0, 0)).yaw).toBeCloseTo(0);
    expect(headPose(matrix(30, 0)).yaw).toBeCloseTo(30);
    expect(headPose(matrix(0, -15)).pitch).toBeCloseTo(-15);
  });

  it('counts a frame as eye contact only when the head faces the camera and the eyes are centred', () => {
    expect(isEyeContact(matrix(5, 5))).toBe(true);
    expect(isEyeContact(matrix(35, 0))).toBe(false);
    expect(isEyeContact(matrix(0, 25))).toBe(false);
    expect(isEyeContact(matrix(0, 0), [{ categoryName: 'eyeLookOutLeft', score: 0.8 }])).toBe(false);
    expect(isEyeContact(null)).toBe(false);
  });

  it('turns frames into honest percentages, and null with too few frames', () => {
    const c = new AttentionCounter();
    for (let i = 0; i < 5; i++) c.add(true, true);
    expect(c.summary().eyeContactPct).toBeNull();
    for (let i = 0; i < 15; i++) c.add(i < 10, i < 5);
    expect(c.summary()).toEqual({ facePresentPct: 75, eyeContactPct: 50, samples: 20 });
  });
});

describe('model list', () => {
  it('keeps only free text models and puts tested models first', () => {
    const list = pickFreeTextModels([
      { id: 'z/zeta:free', name: 'Zeta', pricing: { prompt: '0', completion: '0' } },
      { id: 'google/lyria-3:free', name: 'Lyria', pricing: { prompt: '0', completion: '0' }, architecture: { output_modalities: ['audio'] } },
      { id: 'paid/model', name: 'Paid', pricing: { prompt: '0.1', completion: '0.1' } },
      { id: 'baidu/ernie-5.5-flash-preview:free', name: 'ERNIE', pricing: { prompt: '0', completion: '0' } },
      { id: 'openrouter/free', name: 'Free Models Router', pricing: { prompt: '0', completion: '0' } },
    ]);
    expect(list.map((m) => m.id)).toEqual(['baidu/ernie-5.5-flash-preview:free', 'z/zeta:free']);
  });
});

describe('session builder', () => {
  it('matches each answer with its rating and computes the scores', () => {
    const setup = { resumeText: 'x', jobDescription: '', type: 'hr' as const, language: 'de' as const, role: ' ', company: 'SAP', count: 2, followUps: true, model: 'm:free', useCamera: false };
    const records = [
      { question: 'Q1', category: 'A', answer: 'Antwort', skipped: false, seconds: 30 },
      { question: 'Q2', category: 'B', answer: '', skipped: true, seconds: 0 },
    ];
    const evaluation = {
      answers: [{ index: 0, scores: { relevance: 8, structure: 8, specificity: 8, communication: 8 }, feedback: 'gut', tip: 'mehr Zahlen' }],
      summary: { strengths: ['a'], weaknesses: ['b'], improvements: ['c'], verdict: 'd' },
    };
    const s = buildSession(setup, records, evaluation, { durationSeconds: 95.4, attention: null, speech: { words: 1, wordsPerMinute: null, fillerCount: 0, fillerPer100Words: 0 } });
    expect(s).toMatchObject({ target_role: null, target_company: 'SAP', duration_seconds: 95, answer_quality: 80, completion: 50, overall_score: 73 });
    expect(s.items[0].evaluation?.tip).toBe('mehr Zahlen');
    expect(s.items[1].evaluation).toBeNull();
  });
});

describe('resume text cleaning', () => {
  it('removes repeated spaces and empty lines', () => {
    expect(cleanText('  Jane   Doe\n\n\n  Python \t SQL  ')).toBe('Jane Doe\n Python SQL');
  });
});

describe('translation placeholders', () => {
  const flat = (o: Record<string, unknown>, pre = ''): [string, string][] =>
    Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[pre + k, v] as [string, string]] : Array.isArray(v) ? [] : flat(v as Record<string, unknown>, pre + k + '.')));
  const enMap = new Map(flat(en as unknown as Record<string, unknown>));
  const deMap = new Map(flat(de as unknown as Record<string, unknown>));
  const vars = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

  it('uses {{name}} (never single braces) and the same names in EN and DE', () => {
    for (const [key, text] of enMap) {
      expect(text.replace(/\{\{\w+\}\}/g, ''), key).not.toMatch(/\{\w+\}/);
      expect(vars(deMap.get(key) ?? ''), key).toEqual(vars(text));
    }
  });
});
