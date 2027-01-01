/**
 * The figures in the markets and credit answers. Each one is worked out here from the inputs in the question, and then looked for in the text.
 * `figures` also fails on any figure that is in the text and neither given nor worked out, so a slip in a number cannot hide.
 */
import { describe, expect, it } from 'vitest';
import { questions as bonds } from '~/content/questions/mkts/bonds';
import { questions as credit } from '~/content/questions/mkts/credit';
import { questions as debt } from '~/content/questions/mkts/debt';
import { questions as equity } from '~/content/questions/mkts/equity';
import { questions as macro } from '~/content/questions/mkts/macro';
import { questions as rx } from '~/content/questions/mkts/rx';
import type { Question } from '~/core/exercise';
import { fmt, millions, say } from '~/core/fmt';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...bonds, ...credit, ...debt, ...equity, ...rx, ...macro];

const $ = (v: number, decimals?: number): string => say(v, 'usdm', decimals);
const pct = (v: number, decimals = 0): string => say(v, 'pct', decimals);
const ps = (v: number): string => fmt(v, 'ps', { parens: false });
const x = (v: number, decimals?: number): string => say(v, 'x', decimals);
/** Shares in words: "10 million". */
const mm = (v: number): string => `${say(v, 'num')} million`;
/** A cost in a table: "($20m)". */
const off = (v: number): string => `(${$(v)})`;
const TAX = 0.25;

const PARTS = ['ask', 'short', 'full', 'trap', 'points', 'follow', 'options'] as const;
type Want = Parameters<typeof says>[2];
/** Every figure in a text, written one way: "$1.2bn" and "$1,200m" are the same, and so are "10 million" and "10m". */
function read(s: string): string[] {
  const out: string[] = [];
  for (const m of s.replace(/^\d+\. /gm, '').matchAll(/(\$?)(\d[\d,]*(?:\.\d+)?)(%|bn\b|m\b| million\b| billion\b)?/g)) {
    const size = /b/.test(m[3] ?? '') ? 1e9 : /m/.test(m[3] ?? '') ? 1e6 : 1;
    out.push(`${m[1]}${+(+m[2].replace(/,/g, '') * size).toFixed(6)}${m[3] === '%' ? '%' : ''}`);
  }
  return out;
}
const checked = new Set<string>();
function figures(id: string, given: string, want: Want = {}): void {
  says(all, id, want);
  checked.add(id);
  const q = all.find((o) => o.id === id)!, known = new Set(read([given, ...Object.values(want).flat()].join(' ; ')));
  const stray = PARTS.flatMap((p) => read(partOf(q, p)).filter((t) => !known.has(t)).map((t) => `${p}: ${t}`));
  expect([...new Set(stray)], `${id} has figures that nobody worked out`).toEqual([]);
}

/** Price of a $100 bond with one coupon a year. */
const price = (coupon: number, yld: number, years: number): number => {
  let sum = 100 / (1 + yld) ** years;
  for (let t = 1; t <= years; t++) sum += coupon / (1 + yld) ** t;
  return sum;
};
/** The yield that gives a price, by halving. */
const yieldOf = (coupon: number, at: number, years: number): number => {
  let low = 0, high = 1;
  for (let i = 0; i < 100; i++) { const mid = (low + high) / 2; if (price(coupon, mid, years) > at) low = mid; else high = mid; }
  return low;
};
/** Change in price for one point of yield, as a share of the price, measured on the price itself. */
const duration = (coupon: number, yld: number, years: number): number => (price(coupon, yld - 1e-5, years) - price(coupon, yld + 1e-5, years)) / 2e-5 / price(coupon, yld, years);

describe('bonds', () => {
  it('01: rates go up', () => {
    figures('mkts.bonds-01', '$100 $5 $6 6% 1 5 10 30 4% $100m', {
      short: [`about $${price(5, 0.06, 10).toFixed(0)}`, `about $${price(5, 0.06, 1).toFixed(0)}`],
      full: [`$${6 - 5} a year less`, ps(100 - price(5, 0.06, 10)), ...[1, 5, 10, 30].map((n) => ps(price(5, 0.06, n))), ps(price(5, 0.04, 10))],
      follow: [$(100 * 0.01)],
    });
  });
  it('02: a duration of 7', () => {
    const est = (move: number) => 100 * (1 - 7 * move), show = (v: number) => (Number.isInteger(+v.toFixed(6)) ? `$${v.toFixed(0)}` : ps(v));
    figures('mkts.bonds-02', '7 $100 7% 0.5% 6.5% 7.5% 10% 2% 8% $200m', {
      short: [pct(7 * 0.005, 1), show(est(0.005))],
      full: [pct(7 * 0.005, 1), ...[-0.005, 0.005, 0.03].map((m) => show(est(m))), ...[0.065, 0.075, 0.1].map((y) => ps(price(7, y, 10)))],
      points: [pct(7 * 0.005, 1)],
      follow: ['a little over 9', $(200 * 0.035), pct(0.035, 1), `$${(200e6 * 7 * 0.0001).toLocaleString('en-US')}`],
      options: [pct(7 * 0.005, 1), pct(7 * 0.01), pct((7 / 0.5) / 100), 'divides 7 by 0.5'],
    });
    expect(duration(7, 0.07, 10)).toBeCloseTo(7, 1);
    expect(duration(0, 0.07, 10)).toBeGreaterThan(9);
    expect(duration(0, 0.07, 10)).toBeLessThan(9.5);
    expect(duration(2, 0.07, 10)).toBeGreaterThan(duration(8, 0.07, 10));
    for (const y of [0.04, 0.065, 0.075, 0.1]) expect(price(7, y, 10)).toBeGreaterThan(est(y - 0.07));
    expect(price(7, 0.065, 10) - est(-0.005)).toBeLessThan(0.1);
    expect(price(7, 0.1, 10) - est(0.03)).toBeGreaterThan(2);
  });
  it('03: what a buyer at $90 earns', () => {
    const exact = yieldOf(6, 90, 5), rough = (6 + 10 / 5) / ((90 + 100) / 2);
    figures('mkts.bonds-03', '6% $90 $100 $6 $10 5 2', {
      short: [pct(exact, 1), pct(6 / 90, 1), `$${10 / 5}`, `$${6 + 2} a year`, `$${(90 + 100) / 2}`, pct(rough, 1)],
      full: [pct(6 / 90, 1), pct(exact, 1), pct(rough, 1), '$8', '$95'],
      points: [pct(exact, 1)],
      follow: [pct(exact, 1)],
      options: [pct(exact, 1), pct(rough, 1), pct(6 / 90, 1), pct(16 / 90), `$${6 + 10}`],
    });
  });
  it('04: what a spread pays for', () => {
    const loss = 0.03 * 0.6;
    figures('mkts.bonds-04', '4% 7% 3% 60% 60 cents 4.0% 5%', {
      short: [`${Math.round((0.07 - 0.04) * 1e4)} basis points`, pct(loss, 1), pct(0.03 - loss, 1)],
      full: [pct(loss, 1), pct(0.03 - loss, 1)],
      points: ['300 basis points'],
      follow: [pct(0.04 + 0.05), pct(4 * 0.02), 'duration is 4'],
    });
  });
  it('05: which bonds gain the most', () => {
    const gain = (coupon: number, years: number, to: number) => price(coupon, to, years) / price(coupon, 0.05, years) - 1;
    const rows = [[5, 2], [5, 10], [5, 30], [0, 30]].flatMap(([c, n]) => [`+${pct(gain(c, n, 0.04), 1)}`, say(gain(c, n, 0.06), 'pct', 1)]);
    figures('mkts.bonds-05', '5% 4% 6%', { short: [pct(gain(5, 2, 0.04)), pct(gain(5, 30, 0.04)), pct(gain(0, 30, 0.04))], full: rows, options: ['less than 2%'] });
    expect(Math.abs(gain(5, 2, 0.04))).toBeLessThan(0.02);
  });
  it('06: paying more than $100', () => {
    const p = price(8, 0.06, 5), extra = p - 100, early = (called: number, paid: number) => (called + 8) / paid - 1;
    figures('mkts.bonds-06', '$108 $100 8% 6% $102 $8 $92', {
      short: [`$${8 - 6} a year`, ps(extra), 'under 2%'],
      full: [ps(p), ps(p * 0.06), ps(8 - p * 0.06), ps(extra), (extra / 2).toFixed(2), ps(extra / 2), '$1', '$2', '6.0%', pct(early(102, p), 1)],
      points: ['$2'],
      follow: ['$300m', $(300 * 0.02)],
    });
    expect(early(102, 108)).toBeLessThan(0.02);
    expect((300 * 102) / 100 - 300).toBeCloseTo(300 * 0.02, 9);
  });
});

describe('credit', () => {
  it('01: four ratios on one loan', () => {
    figures('mkts.credit-01', '$50m $16m $200m $15m 7 times about three times', {
      short: ['four times'],
      full: [x(50 / 16, 1), $(50 - 15), x((50 - 15) / 16, 1), `${(200 / 50).toFixed(1)}x`, $(50 * 7), pct(200 / (50 * 7))],
    });
    expect(Math.round(50 / 16)).toBe(3);
    expect(200 / 50).toBe(4);
  });
  it('02: $500m at 9%', () => {
    const interest = 500 * 0.09, run = (ebitda: number) => { const taxed = ebitda - 30 - interest, tax = taxed * TAX; return { taxed, tax, left: ebitda - interest - 30 - tax }; };
    const now = run(100), bad = run(80), debt = 70 / 2 / 0.09;
    const allowed = 0.3 * 100, capped = (100 - 30 - allowed) * TAX; // the limit on deducting interest, 30% of EBITDA
    figures('mkts.credit-02', '$100m $500m 9% $30m 20% 25% 30%', {
      short: [$(interest), `${(100 / interest).toFixed(1)} times`, `about ${$(now.tax, 0)}`, `about ${$(now.left, 0)}`, '25 years'],
      full: [$(now.taxed), $(80), off(45), off(30), `(${$(now.tax, 2)})`, `(${$(bad.tax, 2)})`, $(now.left, 2), $(bad.left, 2), pct(1 - bad.left / now.left), $(70), `${(70 / interest).toFixed(1)} times`, `so ${$(allowed)} of the ${$(interest)} here`, `Tax would then be ${$(capped)}, and the cash left ${$(100 - interest - 30 - capped)}`],
      points: [$(interest), `${(100 / interest).toFixed(1)} times`],
      follow: [`${$(70)} / 2`, $(70 / 2), `about ${$(Math.round(debt / 10) * 10)}`, 'under 4 times', 'instead of 5'],
    });
    expect(500 / now.left).toBeGreaterThan(25);
    expect(run(75).left).toBeCloseTo(0, 9);
    expect(debt / 100).toBeLessThan(4);
  });
  it('03: 3 times or 5 times', () => {
    const rigs = { debt: 300, bad: 100 * 0.5, equipment: 40 }, water = { debt: 500, bad: 100 * 0.95, equipment: 30 }, left = (c: typeof rigs) => c.bad - c.equipment - c.debt * 0.08;
    figures('mkts.credit-03', '3 5 $100m 5% 8% 2 times ten twenty-year', {
      short: [`turns into ${300 / rigs.bad}`, (500 / water.bad).toFixed(1)],
      full: [$(300), $(500), '3.0x', '5.0x', $(rigs.bad), $(water.bad), '6.0x', `${(500 / water.bad).toFixed(1)}x`, off(40), off(30), off(300 * 0.08), off(500 * 0.08), $(left(rigs)), $(left(water))],
      options: [`becomes ${300 / rigs.bad}`],
    });
  });
  it('04: room under a limit', () => {
    const low = 400 / 5, room = 1 - 4 / 5;
    figures('mkts.credit-04', '5 times 4 times $400m $100m 25% $76m 1 4 / 5', {
      short: [pct(room), $(low), $(5 * 100 - 400)],
      full: [$(low), pct(room), pct(1 - 3 / 5), pct(1 - 4.5 / 5), 'At 3 times', 'At 4.5 times', `${(400 / 76).toFixed(1)} times`, $(76 * 5), $(400 - 76 * 5), `${$(low - 76)} is enough`],
      points: [pct(room), $(low), $(100)],
      trap: [pct(5 / 4 - 1), pct(room)],
      options: [pct(room), pct(5 / 4 - 1), pct(1 - room), `${(400 / 75).toFixed(1)} times`, `${(4 * 1.2).toFixed(1)} times`],
    });
  });
  it('05: the cost of one more point', () => {
    figures('mkts.credit-05', '$1bn 1 to 3 Baa3 Ba1', { short: [$(1000 * 0.01)] });
  });
  it('06: a loan due in March', () => {
    const found = 30 + 40 + 50;
    figures('mkts.credit-06', '2 times $100m $200m $30m $50m $40m', { short: [$(found), $(200 - found)], full: [$(found), off(200), $(found - 200)] });
    expect(200 / 40).toBe(5);
  });
});

describe('loans and bonds', () => {
  it('01: a loan or a bond', () => {
    const extra = 300 * (0.09 - 0.08), premium = 300 * 0.045;
    figures('mkts.debt-01', '$300m 8% 9% $104.50 $100', { full: [$(extra), $(extra * 3), $(premium), $(extra * 3 + premium)], points: [$(extra)] });
  });
  it('02: what moves each price', () => {
    figures('mkts.debt-02', '7 4 1.0% 0.5% $300m 9% 7%', { full: [`-${pct(7 * 0.01)}`, `-${pct(4 * (0.01 - 0.005))}`], follow: [$(300 * (0.09 - 0.07))] });
  });
  it('03: a plant for $200m', () => {
    const run = (owed: number) => ({ debt: owed + 200, interest: (owed + 200) * 0.08 }), low = run(100), high = run(400);
    figures('mkts.debt-03', '$200m $100m $400m 8%', {
      full: [$(200 * 0.08), $(low.debt), $(high.debt), `${(low.debt / 100).toFixed(1)}x`, `${(high.debt / 100).toFixed(1)}x`, $(low.interest), $(high.interest), x(100 / low.interest, 1), x(100 / high.interest, 1)],
    });
    expect([low.debt / 100, high.debt / 100]).toEqual([3, 6]);
  });
  it('04: fixed or floating', () => {
    const bill = (base: number) => 300 * (base + 0.035), fixed = 300 * 0.08;
    figures('mkts.debt-04', '$300m $20m $5m 3% 4% 4.5% 6% 7% 3.5% 8%', {
      short: [$(300 * 0.01), $(300 * 0.03)],
      full: [...[0.03, 0.04, 0.045, 0.06, 0.07].map((b) => $(bill(b))), $(fixed)],
      points: [$(300 * 0.01)],
    });
    expect(bill(0.045)).toBeCloseTo(fixed, 9);
    expect(300 * 0.03).toBeLessThan(20);
    expect(300 * 0.03).toBeGreaterThan(5);
  });
  it('05: underwriting', () => {
    const loss = 500 * (1 - 0.95), fee = 500 * 0.02;
    figures('mkts.debt-05', '$500m 95 cents 2% $800m $98 $100 $2', { short: [$(loss), $(fee)], full: [off(500), $(500 - loss), $(fee), $(fee - loss), $(500 * 0.01)], follow: [$(500 * 0.98)] });
    expect(2 / 4).toBe(0.5);
  });
});

describe('selling shares', () => {
  it('01: an IPO', () => {
    const raised = 10 * 20, fee = raised * 0.07;
    figures('mkts.equity-01', '10 million $20 7% 180 days 40 million 2 to 3 months, 1 to 2 weeks S-1 five times', { short: [$(raised)], full: [$(raised), $(fee), $(raised - fee), mm(40 + 10), millions((40 + 10) * 20), pct(10 / 50)] });
  });
  it('02: who gets the cash', () => {
    figures('mkts.equity-02', '10 million $20 6 million 4 million $4m $15m $300m', { full: [$(6 * 20), $(4 * 20)] });
    expect(4 / 15).toBeGreaterThan(0.25);
    expect(4 / 300).toBeLessThan(0.02);
  });
  it('03: up 40% on the first day', () => {
    const raised = 10 * 20, close = 20 * 1.4, needed = raised / close;
    figures('mkts.equity-03', '40% 10 million $20 1980 20% 40 million 10%', {
      short: [$(raised), `$${close}`, $(10 * close - raised), `${needed.toFixed(1)} million`],
      full: [$(raised), $(10 * close), `${needed.toFixed(1)} million`, pct(10 / 50), pct(needed / (40 + needed)), `$${close - 20}`, $(40 * (close - 20)), $(10 * (close - 20))],
      points: [$(10 * (close - 20))],
      options: [$(80), `$${close}`],
    });
  });
  it('04: a greenshoe', () => {
    const extra = 10 * 0.15;
    figures('mkts.equity-04', '15% 10 million $20 $24 $18 $0m $12 30 days 180 days $40', {
      short: [mm(10 + extra), mm(extra), $(extra * 20), `$${20 - 18} a share`],
      full: [mm(extra), $((10 + extra) * 20), $(10 * 20), $(extra * (20 - 18))],
      follow: [mm(extra)],
    });
  });
  it('05: a listed company sells shares', () => {
    const worth = 100 * 30, cash = 10 * 28.5, each = (worth + cash) / (100 + 10), before = 150 / 100, after = 150 / 110;
    figures('mkts.equity-05', '$150m 100 million $30 10 million $28.50 $29', {
      short: [mm(100 + 10), ps(after), ps(before)],
      full: [millions(worth), $(cash), ps(each), `${Math.round((30 - each) * 100)} cents`, `${Math.round((each - 29) * 100)} cents`, pct(1 - after / before), mm(110)],
      follow: [$(cash)],
    });
  });
  it('06: a convertible bond', () => {
    const at = 1000 / 20, shares = 200 / at, given = shares * 80;
    figures('mkts.equity-06', '7% 2% $200m $1,000 20 shares $40 $80 $30 4 million 5 million', {
      short: [$(200 * (0.07 - 0.02)), `$${at}`, $(given)],
      full: [`$${20 * 30}`, `$${(20 * at).toLocaleString('en-US')}`, `$${(20 * 80).toLocaleString('en-US')}`, $(200 * 0.07), $(200 * 0.02), mm(shares), mm(200 / 40)],
      trap: [$(given - 200), $(200 * 0.05 * 5)],
      follow: [mm(shares), `$${at}`],
    });
  });
});

describe('when a company cannot pay', () => {
  /** Pays each claim in order until the money is gone. */
  const line = (value: number, claims: number[]) => claims.map((c) => { const paid = Math.min(value, c); value -= paid; return paid; });
  const cents = (paid: number, owed: number) => `${Math.round((paid / owed) * 100)} cents`;
  it('01: who gets what', () => {
    const owed = [200, 150, 50], paid = line(300, owed), high = line(380, owed), low = line(250, owed), costs = line(300 - 20, owed), total = owed.reduce((a, b) => a + b);
    const rate = (300 - 150) / (50 + 150), lenders = 150 + 50 * rate, holders = 150 * rate;
    figures('mkts.rx-01', '$300m $200m $150m $50m $0m $20m $380m $250m 10 cents', {
      short: [$(paid[0]), $(paid[1]), cents(paid[1], 150), $(costs[1]), cents(costs[1], 150)],
      full: [$(paid[0]), $(paid[1]), $(high[2]), cents(high[2], 50), $(low[1])],
      points: [cents(paid[1], 150)],
      follow: [cents(rate, 1), $(lenders), $(holders), cents(high[2], 50)],
      options: [`${$(paid[0])}, ${$(paid[1])} and nothing`, owed.map((c) => $((c / total) * 300)).join(', ').replace(/, ([^,]*)$/, ' and $1'), `$200m, ${$(150 * 0.5)} and ${$(50 * 0.5)}`],
    });
    expect(paid[2]).toBe(0);
    expect(low[0]).toBe(200);
    expect(lenders + holders).toBe(300);
  });
  it('02: where the money runs out', () => {
    const [, left] = line(300, [200, 250]), cost = 250 * 0.3;
    figures('mkts.rx-02', '$300m $200m $250m 30 cents $400m', { short: [$(left), $(cost), $(400 - 200)], full: [$(left), cents(left, 250), $(cost)], points: [$(left)] });
    expect(200 / 450).toBeLessThan(0.5);
  });
  it('03: alive or in pieces', () => {
    figures('mkts.rx-03', '7 11 $300m $120m $200m 363', { short: [cents(120, 200)] });
    expect(line(300, [200])[0]).toBe(200);
  });
  it('04: a swap before a filing', () => {
    figures('mkts.rx-04', '$100 $80 $300m 50 cents 90% 95% $50', { short: [$(300 * 0.8)], full: [`$${80 * 0.9}`, pct(1 - 0.95), $(300 * 0.05)] });
  });
  it('05: lending after a filing', () => {
    const [fresh, old, rest] = line(300, [40, 250, 1000]);
    figures('mkts.rx-05', '$300m $250m $40m $120m $0m 7', { short: [$(300 - fresh), cents(120, 250)], full: [$(old), $(rest), $(260)] });
    expect(old).toBe(250);
    expect(line(260, [40, 250])[1]).toBeLessThan(250);
  });
});

describe('rates and the economy', () => {
  it('01: one buyout at two interest rates', () => {
    const most = 100 / 2, debt = (rate: number) => most / rate, price = (rate: number) => debt(rate) + 400;
    figures('mkts.macro-01', '$100m 6% 10% $400m', {
      short: [$(most), `about ${$(Math.round(debt(0.06) / 10) * 10)}`, $(debt(0.1))],
      full: [$(most), $(debt(0.06), 0), $(debt(0.1)), millions(price(0.06)), $(price(0.1)), `${(price(0.06) / 100).toFixed(1)}x`, `${(price(0.1) / 100).toFixed(1)}x`],
      points: [$(debt(0.06), 0), $(debt(0.1))],
    });
    expect(1 - price(0.1) / price(0.06)).toBeGreaterThan(0.25);
  });
  it('02: what the Fed sets', () => {
    figures('mkts.macro-02', '2%');
  });
  it('03: the curve upside down', () => {
    figures('mkts.macro-03', '5% 4% 3 2 10 3.0% 3.4% 4.0% 5.0% 4.4% 3% 1969 1967 2022');
  });
  it('04: a cut, and a higher ten-year yield', () => {
    // The ten-year yield on September 17, 2024 and January 13, 2025, and the Federal Reserve’s estimate of the term premium in it. What is left is the short rates people expect.
    const yields = [0.0365, 0.0479], extra = [0.0005, 0.008], [before, after] = yields.map((v) => pct(v, 1));
    expect((extra[1] - extra[0]) / (yields[1] - yields[0])).toBeGreaterThan(0.5);
    expect(yields.map((v, i) => pct(v - extra[i], 1))).toEqual(['3.6%', '4%']);
    figures('mkts.macro-04', '2024 2025 3.6% 0.1% 4.0% 0.8%', { short: [before, after], full: [before, after] });
    expect([0.036 + 0.001, 0.04 + 0.008].map((v) => pct(v, 1))).toEqual([before, after]);
  });
  it('05: inflation', () => {
    const cost = 80 * 1.1, stuck = 100 - cost, both = 100 * 1.1 - cost;
    figures('mkts.macro-05', '$100m $80m 10% 12% $15m $10m 2%', {
      short: [$(100 - 80), $(stuck), $(both), $(20 / 0.1), $(both / 0.12, 0)],
      full: [$(110), off(80), off(cost), $(20), $(stuck), $(both), pct(1 - stuck / 20), $(15 * 1.1), $(1.5)],
      points: [$(stuck), $(both)],
      follow: [`${$(both)} growing 2% a year, at 12%, is worth ${$(both / (0.12 - 0.02))}`, `${pct(both / (0.12 - 0.02) / (20 / 0.1) - 1)} more than before`],
    });
  });
  it('06: five numbers', () => {
    figures('mkts.macro-06', '500 16', { full: [pct(16 / Math.sqrt(252) / 100)] });
  });
  it('07: deals this year and the Fed', () => {
    // All of it is made up, and the card says so. The change in the rate has to fit the range.
    figures('mkts.macro-07', '$1.3 trillion 14% 3.5% 3.75% 3');
    expect(partOf(all.find((q) => q.id === 'mkts.macro-07')!, 'full')).toMatch(/We made up every figure/);
  });
  it('08: tariffs and strong dollar', () => {
    const after = 100 * 0.9;
    figures('mkts.macro-08', '$100m 10%', { short: [$(after)] });
  });
  it('rx 06: good company with too much debt vs bad company', () => {
    figures('mkts.rx-06', '$40m 10% $50m $5m $15m 11 7', { full: [$(50 - 15), `(${$(15 - 5)})`] });
  });
});

it('leaves no figure in these answers unchecked', () => {
  const missed = all.filter((q) => !checked.has(q.id) && PARTS.some((p) => read(partOf(q, p)).length)).map((q) => q.id);
  expect(missed).toEqual([]);
});
