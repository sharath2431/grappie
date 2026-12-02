import { describe, expect, it } from 'vitest';
import { LAB_ITEMS, computeMetrics, levelOf, type RunResult } from '../shared/lab';

const perfect = LAB_ITEMS.map((i) => (i.level === 'good' ? 85 : i.level === 'average' ? 55 : 20));

describe('evaluation lab maths', () => {
  it('has 4 questions x 3 levels', () => {
    expect(LAB_ITEMS).toHaveLength(12);
    for (const level of ['good', 'average', 'weak']) expect(LAB_ITEMS.filter((i) => i.level === level)).toHaveLength(4);
  });

  it('maps scores to levels at 70 and 45', () => {
    expect([levelOf(70), levelOf(69), levelOf(45), levelOf(44)]).toEqual(['good', 'average', 'average', 'weak']);
  });

  it('gives 100% for a perfect rater, and 0 spread when two runs agree', () => {
    const run: RunResult = { ok: true, ms: 1000, scores: perfect };
    const m = computeMetrics([run, { ...run, ms: 3000 }]);
    expect(m.accuracy).toBe(100);
    expect(m.orderAccuracy).toBe(100);
    expect(m.spread).toBe(0);
    expect(m.avgMs).toBe(2000);
    expect(m.avgScoreByLevel).toEqual({ good: 85, average: 55, weak: 20 });
  });

  it('punishes a rater that gives everyone the same score', () => {
    const m = computeMetrics([{ ok: true, ms: 1, scores: LAB_ITEMS.map(() => 60) }]);
    expect(m.accuracy).toBe(33); // only the 4 "average" answers are right
    expect(m.orderAccuracy).toBe(0);
    expect(m.spread).toBeNull(); // needs 2 runs
  });

  it('counts failed runs in the valid-JSON rate but not in accuracy', () => {
    const m = computeMetrics([{ ok: true, ms: 1, scores: perfect }, { ok: false, ms: 1, scores: [] }]);
    expect(m.validRate).toBe(50);
    expect(m.accuracy).toBe(100);
  });

  it('measures how much scores change between runs', () => {
    const shifted = perfect.map((s) => s + 10);
    expect(computeMetrics([{ ok: true, ms: 1, scores: perfect }, { ok: true, ms: 1, scores: shifted }]).spread).toBe(10);
  });
});
