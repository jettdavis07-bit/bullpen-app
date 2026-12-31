import { describe, expect, it } from 'vitest';
import { bisect, percentile, roundTo, ticks } from '~/core/num';
import { delta, fmt, list, many, millions, ordinal, say, uncap } from '~/core/fmt';
import { arithmetic, readNumber, typedTo } from '~/core/parse';
import { Rng } from '~/core/rng';
import { addDays, daysBetween, inDays, weekOf } from '~/core/time';

describe('numbers', () => {
  it('rounds the way people do', () => {
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(-2.5)).toBe(-3);
    expect(Object.is(roundTo(-0.001, 1), 0)).toBe(true);
  });
  it('matches Excel percentiles', () => {
    expect(percentile([1, 2, 3, 4], 0.25)).toBeCloseTo(1.75);
    expect(percentile([5], 0.9)).toBe(5);
  });
  it('finds roots and refuses to guess', () => {
    expect(bisect((x) => x * x - 2, 0, 2)).toBeCloseTo(Math.SQRT2, 10);
    expect(bisect((x) => x * x + 1, -1, 1)).toBeNull();
  });
  it('picks nice ticks', () => { expect(ticks(0, 100, 5)).toEqual([0, 20, 40, 60, 80, 100]); });
});

describe('writing numbers', () => {
  it('follows the house style', () => {
    expect(fmt(0.125, 'pct')).toBe('12.5%');
    expect(fmt(-4, 'usdm')).toBe('($4.0m)');
    expect(fmt(11.24, 'x')).toBe('11.2x');
    expect(fmt(-0.04, 'usdm')).toBe('$0.0m');
    expect(fmt(1234.5, 'num')).toBe('1,234.5');
    expect(say(12, 'usdm')).toBe('$12m');
    expect(say(-4, 'usdm')).toBe('-$4m');
    expect(delta(10)).toBe('+$10m');
    expect(delta(0)).toBe('no change');
    expect(millions(1250)).toBe('$1.25bn');
    expect(list(['a', 'b', 'c'])).toBe('a, b, and c');
    expect([1, 2, 3, 11, 12, 21].map(ordinal)).toEqual(['1st', '2nd', '3rd', '11th', '12th', '21st']);
  });
});

describe('counting things', () => {
  it('keeps a half, and says one only for one', () => {
    expect([1, 0, 2, 1.5, 0.5, 2.04, 1.04].map((n) => many(n, 'year'))).toEqual(['1 year', '0 years', '2 years', '1.5 years', '0.5 years', '2 years', '1 year']);
    expect(many(1200, 'share')).toBe('1,200 shares');
    expect(many(2, 'company', 'companies')).toBe('2 companies');
  });
});

describe('reading numbers', () => {
  const cases: [string, Parameters<typeof readNumber>[1], number | null][] = [
    ['1,250', 'num', 1250], ['$1.2bn', 'usdm', 1200], ['$450m', 'usdm', 450], ['450', 'usdm', 450], ['(4.5)', 'usdm', -4.5], ['-4.5', 'usdm', -4.5], ['$-4', 'usdm', -4], ['-$4', 'usdm', -4],
    ['12%', 'pct', 0.12], ['12.5', 'pct', 0.125], ['250 bps', 'pct', 0.025], ['3.5x', 'x', 3.5], ['3.5', 'x', 3.5], ['2/3', 'num', 2 / 3], ['5 5/11', 'num', 60 / 11], ['16 2/3%', 'num', 1 / 6], ['-2 1/2', 'x', -2.5], ['1 250/2', 'num', 625], ['=12*4.5', 'num', 54], ['=20%', 'pct', 0.2], ['=20', 'pct', 0.2],
    ['1/6', 'pct', 1 / 6], ['=30/120', 'pct', 0.25], ['-30/120', 'pct', -0.25], ['12+3', 'pct', 0.15], ['25/2', 'pct', 0.125], ['12%+3%', 'pct', 0.15],
    ['120mm', 'shares', 120], ['1.5 million', 'usd', 1500000], ['$71.50/bbl', 'bbl', 71.5], ['3 years', 'years', 3], ['', 'num', null], ['abc', 'num', null], ['12 apples', 'num', null], ['3,10x', 'usdm', null], ['−7', 'num', -7], ['100+20', 'num', 120],
  ];
  for (const [text, unit, want] of cases) it(`${text || '(empty)'} as ${unit}`, () => { const got = readNumber(text, unit); if (want == null) expect(got).toBeNull(); else expect(got).toBeCloseTo(want, 9); });
  it('knows how many digits were typed', () => {
    const half = (text: string, unit: Parameters<typeof readNumber>[1]) => typedTo(text, unit);
    expect([half('540', 'usdm'), half('$338.17m', 'usdm'), half('$1.2bn', 'usdm'), half('(4.5)', 'usdm'), half('1,250', 'usdm')]).toEqual([0.5, 0.005, 50, 0.05, 0.5]);
    expect(half('12.5%', 'pct')).toBeCloseTo(0.0005, 12); expect(half('12', 'pct')).toBeCloseTo(0.005, 12); expect(half('-40 bps', 'pct')).toBeCloseTo(0.00005, 12);
    expect([half('2/3', 'num'), half('=12*4.5', 'num'), half('', 'num'), half('lots', 'num')]).toEqual([0, 0, 0, 0]);
  });
  it('does sums', () => { expect(arithmetic('(1+2)*3^2')).toBe(27); expect(arithmetic('1+')).toBeNull(); expect(arithmetic('-2^2')).toBe(-4); });
});

describe('repeatable chance', () => {
  it('gives the same draws for the same seed', () => {
    const a = new Rng('x'), b = new Rng('x');
    expect([a.int(1, 9), a.next(), a.pick('abc'.split(''))]).toEqual([b.int(1, 9), b.next(), b.pick('abc'.split(''))]);
  });
  it('steps stay on the grid', () => { const r = new Rng(4); for (let i = 0; i < 200; i++) { const v = r.step(100, 500, 50); expect(v % 50).toBe(0); expect(v).toBeGreaterThanOrEqual(100); expect(v).toBeLessThanOrEqual(500); } });
  it('shuffles without losing anyone', () => { expect(new Rng(1).shuffle([1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]); });
});

describe('names in the middle of a sentence', () => {
  it('lose their capital, unless the first word is made of capitals', () => {
    expect(['Free cash flow', 'EBITDAX and producer multiples', 'WACC', 'IRR and MOIC', 'SAFEs and notes', 'A quick look', '', 'already small', 'P/E', 'D&A', 'Price/FFO'].map(uncap)).toEqual(['free cash flow', 'EBITDAX and producer multiples', 'WACC', 'IRR and MOIC', 'SAFEs and notes', 'a quick look', '', 'already small', 'P/E', 'D&A', 'price/FFO']);
  });
});

describe('days', () => {
  it('counts across months and clock changes', () => {
    expect(addDays('2027-02-27', 2)).toBe('2027-03-01');
    expect(daysBetween('2027-03-13', '2027-03-15')).toBe(2);
    expect(weekOf('2026-12-27')).toBe('2026-12-21');
    expect(inDays('2027-01-05', '2026-12-30')).toBe('in 6 days');
  });
});
