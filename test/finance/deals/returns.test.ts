/** Multiples and yearly returns: answers known by hand, a second way of finding them, and what the shortcuts say. */
import { describe, expect, it } from 'vitest';
import { roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import { estimateIrr, explainIrr, irrFrom, irrTable, judgeGuess, multipleFrom, returnsDated, returnsOf, RULES, SHORTCUTS } from '~/finance/returns';
import { blockProblems } from '../../helpers/task';
import { badly, badSteps, near, slowIrr } from './helpers';

describe('one amount in, one amount out', () => {
  // 1.1^2 = 1.21, 1.2^3 = 1.728, 1.25^4 = 2.44140625, 1.5^2 = 2.25, 0.9^2 = 0.81: roots that come out even.
  it.each([[1.21, 2, 0.1], [1.728, 3, 0.2], [2.44140625, 4, 0.25], [2.25, 2, 0.5], [0.81, 2, -0.1], [3, 1, 2], [1, 7, 0], [0, 5, -1]])('%dx in %d years', (multiple, years, want) => {
    near(irrFrom(multiple, years), want, 1e-12);
    if (multiple) near(multipleFrom(want, years), multiple, 1e-12);
  });
  // The fifth root of 2 is 1.148698, of 3 is 1.245731, of 2.5 is 1.201124; the cube root of 2 is 1.259921 and of 3 is 1.442250.
  it.each([[2, 5, 14.87], [3, 5, 24.57], [2.5, 5, 20.11], [2, 3, 25.99], [3, 3, 44.22], [2, 4, 18.92], [2, 7, 10.41], [3, 7, 16.99]])('%dx in %d years is %d%%', (multiple, years, percent) => {
    expect(roundTo(irrFrom(multiple, years) * 100, 2)).toBe(percent);
  });
  it('takes part years', () => near((1 + irrFrom(2, 4.5)) ** 4.5, 2, 1e-12));
  it('refuses nonsense in plain words', () => {
    expect(() => irrFrom(-1, 5)).toThrow('A multiple of money cannot be below zero.');
    expect(() => irrFrom(2, 0)).toThrow('A return needs some time to happen in.');
  });
});

describe('returns from flows', () => {
  it('adds up what went in and what came out', () => {
    const r = returnsOf([-100, 20, 0, 0, 0, 230]);
    expect(r).toMatchObject({ invested: 100, returned: 250, gain: 150, moic: 2.5 });
    near(r.irr, slowIrr([-100, 20, 0, 0, 0, 230]), 1e-9);
    expect(r.irr!).toBeGreaterThan(irrFrom(2.5, 5)); // the same 2.5x, with some of it early
  });
  // 100 in, 60 after a year and 55 after two: 100 x² - 60 x - 55 = 0, x = (60 + sqrt(3600 + 22000)) / 200 = (60 + 160) / 200 = 1.1.
  it('solves a dividend on the way', () => near(returnsOf([-100, 60, 55]).irr, 0.1, 1e-9));
  // 50 now and 60 a year later, 121 back after two years: 50 x² + 60 x - 121 = 0 at x = 1.0668
  it('takes money put in twice', () => { const r = returnsOf([-50, -60, 121]); expect(r.moic).toBeCloseTo(1.1, 12); near(r.irr, (-60 + Math.sqrt(3600 + 4 * 50 * 121)) / 100 - 1, 1e-9); });
  it('knows a total loss from no answer', () => {
    expect(returnsOf([-100, 0, 0])).toMatchObject({ moic: 0, irr: -1, gain: -100 });
    expect(returnsOf([0, 0, 50])).toMatchObject({ moic: null, irr: null });
  });
  it('counts real days over 365, as a spreadsheet does', () => {
    near(returnsDated([{ on: '2025-01-01', amount: -100 }, { on: '2027-01-01', amount: 121 }]).irr, 0.1, 1e-9); // 730 days
    near(returnsDated([{ on: '2027-06-30', amount: -100 }, { on: '2028-06-30', amount: 110 }]).irr, 1.1 ** (365 / 366) - 1, 1e-9); // a leap day inside
    const days = [0, 181, 546, 1277], flows = [-250, 40, 60, 330]; // 2026-01-01 and so many days
    near(returnsDated([{ on: '2026-01-01', amount: -250 }, { on: '2026-07-01', amount: 40 }, { on: '2027-07-01', amount: 60 }, { on: '2029-07-01', amount: 330 }]).irr, slowIrr(flows, days.map((d) => d / 365)), 1e-9);
  });
  it('agrees with a second method on 300 random sets of flows', () => {
    const rng = new Rng('returns');
    for (let i = 0; i < 300; i++) {
      const n = rng.int(1, 9), flows = [-rng.float(10, 500), ...Array.from({ length: n - 1 }, () => (rng.chance(0.4) ? rng.float(0, 80) : 0)), rng.float(5, 1500)];
      near(returnsOf(flows).irr, slowIrr(flows), 1e-8);
    }
  });
});

describe('the shortcuts', () => {
  it('has the ones everybody quotes', () => {
    const about = (m: number, n: number) => SHORTCUTS.find((s) => s.multiple === m && s.years === n)?.about;
    expect([about(2, 5), about(3, 5), about(2, 3), about(2.5, 5), about(3, 3), about(2, 7)]).toEqual([0.15, 0.25, 0.26, 0.2, 0.44, 0.1]);
    expect(SHORTCUTS.flatMap((s) => badly(s.say))).toEqual([]);
    expect(SHORTCUTS[2].say).toBe('2x in 5 years is about 15% a year.');
    for (const s of SHORTCUTS) expect(Math.abs(s.about - s.exact)).toBeLessThanOrEqual(0.005);
  });
  it('knows the rules behind them: 72, 114 and 144 are nearly exact at 8%', () => {
    for (const r of RULES) near(irrFrom(r.multiple, r.number / 8), 0.08, 0.0005);
    expect(RULES.map((r) => r.number)).toEqual([72, 114, 144]);
  });
  it('lays them out as a table that can be drawn', () => {
    const t = irrTable();
    expect(t.values).toHaveLength(t.rows.length);
    near(t.values[t.rows.indexOf(2)][t.cols.indexOf(5)], 0.148698, 1e-6);
    for (const row of t.values) expect([...row].sort((a, b) => b - a)).toEqual(row); // longer is lower
    for (let c = 0; c < t.cols.length; c++) for (let r = 1; r < t.rows.length; r++) expect(t.values[r][c]).toBeGreaterThan(t.values[r - 1][c]);
    expect(blockProblems({ type: 'chart', chart: t }, 'table')).toEqual([]);
  });
});

describe('explaining and estimating', () => {
  it('writes the line of math with the real numbers', () => {
    expect(explainIrr(2, 5).map((s) => s.math)).toEqual(['(1 + IRR)^5 = 2x', '2x^(1//5) - 1 = 14.9%', '72 // 5 = 14.4%']);
    expect(explainIrr(2, 5)[2].say).toBe('Money doubles at about 72 divided by the years. That runs a little low at high returns.');
    expect(explainIrr(2.2, 5)).toHaveLength(2);
    expect(explainIrr(1.3, 1).map((s) => s.math)).toEqual(['(1 + IRR)^1 = 1.3x', '1.3x - 1 = 30%']);
  });
  it('estimates between two known pairs', () => {
    // 2x in 5 years is 15% and 2.5x is 20%; 2.2x is two fifths of the way: 17%.
    const e = estimateIrr(2.2, 5);
    expect([e.irr, e.steps.map((s) => s.value)]).toEqual([0.17, [0.15, 0.2, 0.17, irrFrom(2.2, 5)]]);
    expect(e.steps[2].say).toBe('2.2x is 40% of the way from one to the other, so about 17%.');
    expect(estimateIrr(3, 5)).toMatchObject({ irr: 0.25 });
    expect(estimateIrr(3, 5).steps[0].say).toBe('3x in 5 years is one to know: about 25%.');
    expect(() => estimateIrr(12, 5)).toThrow('The shortcuts run from 0.5x to 10x.');
  });
  it('is good to within a point and a half for the deals people ask about', () => {
    let worst = 0;
    for (let m = 1; m <= 5; m += 0.05) for (let n = 3; n <= 8; n++) worst = Math.max(worst, Math.abs(estimateIrr(roundTo(m, 2), n).off));
    expect(worst).toBeLessThan(0.015);
  });
  it('grades a guess and names the usual mistake', () => {
    const say = (g: number, m = 2, n = 5) => { const j = judgeGuess(g, m, n); return [j.grade, j.say]; };
    expect(say(0.15)).toEqual(['spot on', 'Spot on. 2x in 5 years is 14.9% a year.']);
    expect(say(0.14)).toEqual(['close', 'Close enough to say out loud. 2x in 5 years is 14.9% a year.']);
    expect(say(0.17)).toEqual(['near', 'You are 2.1 points too high. 2x in 5 years is 14.9% a year.']);
    expect(say(0.2)).toEqual(['far', 'You split the gain evenly over 5 years, which is 20% a year. Each year’s gain earns more in the years after it, so 14.9% is enough.']);
    expect(say(0.1)).toEqual(['far', 'You are 4.9 points too low. 2x in 5 years is 14.9% a year.']);
  });
  it('writes whole, clean sentences for any pair', () => {
    const rng = new Rng('words'), out: string[] = [];
    for (let i = 0; i < 400; i++) {
      const m = rng.step(0.5, 10, 0.05), n = rng.int(1, 10), g = rng.step(-0.2, 1, 0.01);
      out.push(...badSteps(explainIrr(m, n), `${m}x ${n}`), ...badSteps(estimateIrr(m, n).steps, `${m}x ${n}`), ...badly(judgeGuess(g, m, n).say, `${g} for ${m}x ${n}`));
    }
    expect(out).toEqual([]);
  });
});
