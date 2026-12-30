import { describe, expect, it } from 'vitest';
import { readiness, think } from '~/core/mastery';
import { aboutTimes, passing, passMark, verdict } from '~/progress/pass';
import { problems } from '../helpers/text';
import { AT, PEOPLE } from './made';

/** A spread with these chances of so many right, and nothing else. */
const spread = (x: Record<number, number>, of = 12) => ({ of, spread: Array.from({ length: of + 1 }, (_, i) => x[i] ?? 0) });

describe('would I pass', () => {
  it('counts two thirds right as a pass, and never less', () => { expect([12, 10, 9, 3].map(passMark)).toEqual([8, 7, 6, 2]); });
  it('adds up the chances of the mark or more', () => {
    expect(passing(spread({ 7: 0.5, 8: 0.3, 12: 0.2 }))).toBeCloseTo(0.5, 10); // 8 is a pass and 7 is not
    expect([passing(spread({ 7: 1 })), passing(spread({ 8: 1 }))]).toEqual([0, 1]);
  });
  it('has words for every chance, and they only get better', () => {
    const steps = Array.from({ length: 101 }, (_, i) => verdict(i / 100)), kinds = [...new Set(steps)];
    expect(kinds).toEqual(['Not yet.', 'On a good day.', 'It could go either way.', 'More likely than not.', 'Very likely.']);
    expect(steps.join()).toBe(kinds.flatMap((k) => steps.filter((s) => s === k)).join());
    // The words have to be true by themselves: "more likely than not" is more than half, and "either way" is about half.
    for (let i = 0; i <= 100; i++) { if (/^More|^Very/.test(steps[i])) expect(i).toBeGreaterThan(50); if (/^Not yet|^On a/.test(steps[i])) expect(i).toBeLessThan(50); if (/either way/.test(steps[i])) expect(Math.abs(i - 50)).toBeLessThanOrEqual(10); }
  });
  it('fits inside its sentence', () => {
    for (let i = 0; i <= 100; i++) expect(problems(`Today that would happen ${aboutTimes(i / 100)}.`)).toEqual([]);
    expect([0, 0.1, 0.5, 1].map(aboutTimes)).toEqual(['less than 1 time in 10', 'about 1 time in 10', 'about 5 times in 10', 'nearly every time']);
  });
  it.each(Object.entries(PEOPLE))('is a chance, and agrees with the range, for %s', (_n, xs) => {
    const r = readiness(think(xs, { at: AT, start: 'some' })), p = passing(r);
    expect(r.spread.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 8);
    expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1 + 1e-9);
    // Nine in ten land at `low` or above, and nine in ten at `high` or below.
    if (r.low >= passMark(r.of)) expect(p).toBeGreaterThanOrEqual(0.85); if (r.high < passMark(r.of)) expect(p).toBeLessThanOrEqual(0.1 + 1e-9);
  });
});
