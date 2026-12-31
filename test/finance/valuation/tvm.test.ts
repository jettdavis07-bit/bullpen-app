import { describe, expect, it } from 'vitest';
import { sum } from '~/core/num';
import type { Rng } from '~/core/rng';
import { annuity, annuityFuture, cagr, discountTable, effectiveRate, futureValue, growthFactor, irr, irrReport, loanPayment, loanSchedule, nominalRate, npv, num, perpetuity, plus, presentValue, ps, rateToDouble, sh, times, working, xirr, xnpv, yearsBetween, yearsToDouble, yearsToReach, type Dated, type Working } from '~/finance/tvm';
import { badWorking, broken, complaint, many, near, sentences } from './helpers';

describe('one amount', () => {
  it('grows and shrinks by hand', () => {
    expect(futureValue(100, 0.1, 3)).toBeCloseTo(133.1, 9); // 110, 121, 133.1
    expect(presentValue(133.1, 0.1, 3)).toBeCloseTo(100, 9);
    expect(futureValue(100, 0.12, 1, 12)).toBeCloseTo(112.682503, 6); // 1.01 twelve times over
    expect(futureValue(100, 0.05, 2, Infinity)).toBeCloseTo(110.517092, 6); // e^0.1
    expect(presentValue(100, -0.5, 1)).toBeCloseTo(200, 9);
    expect(growthFactor(0.08, 0)).toBe(1);
  });
  it('tells a quoted rate from the one you pay', () => {
    expect(effectiveRate(0.1, 2)).toBeCloseTo(0.1025, 9); // 1.05 squared
    expect(effectiveRate(0.12, 12)).toBeCloseTo(0.12682503, 8);
    expect(nominalRate(0.1025, 2)).toBeCloseTo(0.1, 9);
    expect(nominalRate(Math.E - 1, Infinity)).toBeCloseTo(1, 9);
    expect(many('rates', 200, (rng) => { const r = rng.float(-0.5, 1), k = rng.pick([1, 2, 4, 12, 365, Infinity]); return near(nominalRate(effectiveRate(r, k), k), r) ? [] : [`${r} ${k}`]; })).toEqual([]);
  });
  it('finds growth, and the time and rate it takes to double', () => {
    expect(cagr(100, 200, 5)).toBeCloseTo(0.148698, 6);
    expect(cagr(400, 100, 2)).toBeCloseTo(-0.5, 9);
    expect(yearsToReach(3, 0.2)).toBeCloseTo(6.025685, 6); // ln 3 / ln 1.2
    expect(yearsToDouble(0.1)).toEqual({ quick: expect.closeTo(7.2, 9), exact: expect.closeTo(7.272541, 6) });
    expect(rateToDouble(5)).toEqual({ quick: expect.closeTo(0.144, 9), exact: expect.closeTo(0.148698, 6) });
  });
});

describe('payments in a row', () => {
  it('matches the tables', () => {
    expect(annuity(100, 0.1, 5)).toBeCloseTo(379.078677, 6); // 90.91 + 82.64 + 75.13 + 68.30 + 62.09
    expect(annuity(100, 0.1, 5, { due: true })).toBeCloseTo(416.986545, 6);
    expect(annuityFuture(100, 0.1, 5)).toBeCloseTo(610.51, 9); // 146.41 + 133.10 + 121 + 110 + 100
    expect(annuity(100, 0, 5)).toBe(500);
    expect(annuity(100, 0.05, 4, { growth: 0.05 })).toBeCloseTo(380.952381, 6); // growth and discounting cancel: 4 * 100 / 1.05
  });
  it('agrees with adding the payments up one at a time', () => {
    expect(many('annuity', 300, (rng) => {
      const r = rng.float(-0.5, 1), g = rng.chance(0.2) ? r + rng.float(-1e-9, 1e-9) : rng.float(-0.5, 0.5), n = rng.int(1, 40), due = rng.chance(0.5);
      let slow = 0;
      for (let i = 1; i <= n; i++) slow += (100 * (1 + g) ** (i - 1)) / (1 + r) ** (due ? i - 1 : i);
      return near(annuity(100, r, n, { growth: g, due }), slow, 1e-8) ? [] : [`${r} ${g} ${n}: ${annuity(100, r, n, { growth: g, due })} and ${slow}`];
    })).toEqual([]);
  });
  it('values payments that never stop', () => {
    expect(perpetuity(100, 0.1)).toBeCloseTo(1000, 9);
    expect(perpetuity(100, 0.1, { growth: 0.03 })).toBeCloseTo(1428.571429, 6);
    expect(perpetuity(100, 0.1, { due: true })).toBeCloseTo(1100, 9); // the first 100 is today
    expect(perpetuity(100, 0.08, { growth: 0.02 })).toBeCloseTo(annuity(100, 0.08, 600, { growth: 0.02 }), 6);
  });
});

describe('a list of cash flows', () => {
  it('discounts by hand', () => {
    expect(npv(0.1, [-100, 60, 60])).toBeCloseTo(4.132231, 6); // -100 + 54.545 + 49.587
    expect(npv(0.1, [0, 100], { mid: true })).toBeCloseTo(95.346259, 6); // 100 / 1.1^0.5
    const t = discountTable(0.1, [-100, 60, 60], { mid: true });
    expect(t.rows.map((r) => r.t)).toEqual([0, 0.5, 1.5]);
    expect(t.rows[0]).toEqual({ t: 0, flow: -100, factor: 1, value: -100 });
    expect(t.total).toBeCloseTo(sum(t.rows.map((r) => r.flow * r.factor)), 9);
  });
  it('is worth more by half a year of growth when cash comes in through the year', () => {
    expect(npv(0.12, [0, 50, 60, 70], { mid: true })).toBeCloseTo(npv(0.12, [0, 50, 60, 70]) * Math.sqrt(1.12), 9);
  });
  it('matches a spreadsheet on dated flows', () => {
    // The example in Microsoft's own help pages for XNPV and XIRR.
    const flows: Dated[] = [{ on: '2008-01-01', amount: -10000 }, { on: '2008-03-01', amount: 2750 }, { on: '2008-10-30', amount: 4250 }, { on: '2009-02-15', amount: 3250 }, { on: '2009-04-01', amount: 2750 }];
    expect(xnpv(0.09, flows)).toBeCloseTo(2086.6476, 4);
    expect(xirr(flows)).toBeCloseTo(0.373362535, 7);
    expect(xirr([...flows].reverse())).toBeCloseTo(0.373362535, 7); // the order does not matter
  });
  it('counts real days', () => {
    expect(yearsBetween('2026-06-30', '2026-12-31')).toBeCloseTo(184 / 365, 12);
    expect(yearsBetween('2028-01-01', '2029-01-01')).toBeCloseTo(366 / 365, 12); // a leap year
    expect(xnpv(0.1, [{ on: '2027-01-01', amount: 110 }], '2026-01-01')).toBeCloseTo(100, 9);
    expect(xnpv(0.1, [{ on: '2026-01-01', amount: 100 }], '2027-01-01')).toBeCloseTo(110, 9); // an earlier flow grows
    expect(xnpv(0.1, [])).toBe(0);
  });
});

describe('IRR', () => {
  /** Net present value written out separately, for checking. */
  const worth = (flows: readonly number[], r: number) => flows.reduce((a, x, i) => a + x / (1 + r) ** i, 0);
  /** A plain bisection between two rates, for checking. */
  const halve = (flows: readonly number[], lo: number, hi: number) => { for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (worth(flows, lo) * worth(flows, m) <= 0) hi = m; else lo = m; } return (lo + hi) / 2; };

  it('gets the known ones', () => {
    expect(irr([-100, 0, 0, 0, 0, 200])).toBeCloseTo(0.1487, 4);
    expect(irr([-100, 110])).toBeCloseTo(0.1, 9);
    expect(irr([-100, 60, 60])).toBeCloseTo(0.130662, 6); // the quadratic formula: 60x + 60x^2 = 100
    expect(irr([-100, 50])).toBeCloseTo(-0.5, 9);
    expect(irr([100, -110])).toBeCloseTo(0.1, 9); // borrowing at 10%
    expect(irr([0, 0, -100, 121])).toBeCloseTo(0.21, 9); // starts late
    expect(irr([-1, 0, 0, 1000])).toBeCloseTo(9, 9);
  });
  it('gets the three that Microsoft prints for its own function', () => {
    const shop = [-70000, 12000, 15000, 18000, 21000, 26000];
    expect([5, 6, 3].map((n) => Math.round(irr(shop.slice(0, n))! * 1000) / 1000)).toEqual([-0.021, 0.087, -0.444]);
  });
  it('says there is none when there is none', () => {
    for (const flows of [[], [0, 0], [100, 50], [-100, -5], [100, -200, 150]]) expect(irr(flows)).toBeNull();
    expect(irrReport([100, -200, 150]).say).toMatch(/not worth zero at any rate/);
    expect(irrReport([100, 50]).say).toMatch(/same way/);
  });
  it('finds a rate however large it is, and does not print all of it', () => {
    const day = (n: number, back: number) => [{ on: '2027-01-01', amount: -100 }, { on: `2027-01-${String(1 + n).padStart(2, '0')}`, amount: back }];
    expect(irr([-100, 1e15])! / 1e13).toBeCloseTo(1, 6);
    expect(xirr(day(1, 110))! / 1.1 ** 365).toBeCloseTo(1, 6);
    expect(xirr(day(7, 60))).toBeCloseTo(0.6 ** (365 / 7) - 1, 14);
    expect(irrReport(day(1, 110)).say).toBe('The IRR is more than 10,000%. At the exact rate, what comes back is worth exactly what went in. All of this happens within a day, so a rate for a whole year says little.');
    expect(irrReport(day(7, 60)).say).toMatch(/^The IRR is close to -100%\. .* within 7 days/);
    // Twenty times the money overnight, every day for a year, has 474 digits. A computer cannot hold that.
    expect(irrReport(day(1, 2000))).toEqual({ rate: null, all: [], say: 'The IRR is too large to write down, because so much comes back so soon. Look at the gain itself.' });
  });
  it('sees that money in and out on one day is worth zero at every rate', () => {
    const on = '2027-01-01';
    expect(irrReport([{ on, amount: -0.3 }, { on, amount: 0.1 }, { on, amount: 0.2 }]).say).toBe('There is no IRR. What goes in comes back on the same day, so the flows are worth zero at every rate.'); // 0.1 + 0.2 - 0.3 is not quite zero to a computer
    expect(irrReport([0, 0]).say).toBe('There is no IRR. No cash moves at all.');
  });
  it('finds every one when there are several, and says so', () => {
    const two = irrReport([-100, 230, -132]); // 1.1 and 1.2 solve 100y^2 - 230y + 132 = 0
    expect(two.all).toEqual([expect.closeTo(0.1, 9), expect.closeTo(0.2, 9)]);
    expect(two.rate).toBeCloseTo(0.1, 9);
    expect(two.say).toContain('2 answers, 10% and 20%');
    const [a, b, c] = [1.15, 1.19, 1.25], three = [-100, 100 * (a + b + c), -100 * (a * b + a * c + b * c), 100 * a * b * c]; // built to be zero at 15%, 19% and 25%
    expect(irrReport(three).all).toEqual([expect.closeTo(0.15, 7), expect.closeTo(0.19, 7), expect.closeTo(0.25, 7)]);
    // 5% and 12% solve (y - 1.05)(y - 1.12) = 0. A spreadsheet starts looking from 10%, so the one closer to that is the one to give.
    expect(irrReport([-100, 217, -117.6])).toMatchObject({ rate: expect.closeTo(0.12, 7), all: [expect.closeTo(0.05, 7), expect.closeTo(0.12, 7)] });
    expect(irrReport([100, -220, 121]).all).toEqual([expect.closeTo(0.1, 5)]); // touches zero at 10% without crossing
  });
  it('agrees with a separate bisection on ordinary investments', () => {
    expect(many('irr', 400, (rng) => {
      const flows = [-rng.float(50, 500), ...Array.from({ length: rng.int(1, 12) }, () => rng.float(0, 150))], got = irr(flows)!, slow = halve(flows, -0.9999, 100);
      return near(got, slow, 1e-7) ? [] : [`${got} and ${slow} for ${flows}`];
    })).toEqual([]);
  });
  it('misses none and invents none, however often the cash changes direction', () => {
    let most = 0;
    expect(many('wild', 400, (rng) => {
      const flows = Array.from({ length: rng.int(3, 9) }, () => rng.step(-200, 200, 10)), { all } = irrReport(flows), size = flows.reduce((a, x) => a + Math.abs(x), 0);
      most = Math.max(most, all.length);
      const out = all.filter((r) => Math.abs(worth(flows, r)) > 1e-7 * size * Math.max(1, (1 + r) ** -flows.length)).map((r) => `${r} is not a root of ${flows}`);
      for (let r = -0.95; r < 20; r += r < 1 ? 0.0037 : 0.037) { // every place a plain scan sees the value change sign
        const next = r + (r < 1 ? 0.0037 : 0.037);
        if (worth(flows, r) * worth(flows, next) < 0 && !all.some((x) => x >= r - 1e-9 && x <= next + 1e-9)) out.push(`missed one between ${r} and ${next} for ${flows}`);
      }
      return out;
    })).toEqual([]);
    expect(most).toBeGreaterThanOrEqual(3);
  });
  it('does the same with dates', () => {
    const on = (rng: Rng, year: number) => `${year}-${String(rng.int(1, 12)).padStart(2, '0')}-${String(rng.int(1, 28)).padStart(2, '0')}`;
    expect(many('xirr', 300, (rng) => {
      const flows: Dated[] = [{ on: '2025-03-31', amount: -rng.float(100, 300) }, ...Array.from({ length: rng.int(1, 8) }, (_, i) => ({ on: on(rng, 2026 + i), amount: rng.float(5, 120) }))];
      const f = (r: number) => flows.reduce((a, x) => a + x.amount / (1 + r) ** ((Date.parse(x.on) - Date.parse('2025-03-31')) / 86_400_000 / 365), 0);
      let lo = -0.99999, hi = 1000;
      for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
      return near(xirr(flows)!, lo, 1e-7) ? [] : [`${xirr(flows)} and ${lo}`];
    })).toEqual([]);
    expect(xirr([{ on: '2026-01-01', amount: -100 }, { on: '2026-01-01', amount: 40 }, { on: '2027-01-01', amount: 66 }])).toBeCloseTo(0.1, 9); // two on one day count together
  });
  it('is quick with thirty years of months', () => {
    const flows = [-1000, ...Array.from({ length: 360 }, (_, i) => (i % 50 === 49 ? -20 : 8))];
    const start = performance.now();
    expect(Math.abs(npv(irr(flows)!, flows))).toBeLessThan(1e-6);
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe('loans', () => {
  it('matches a mortgage table', () => {
    expect(loanPayment({ amount: 100_000, rate: 0.06, years: 30 })).toBeCloseTo(599.55, 2);
    expect(loanPayment({ amount: 1000, rate: 0.12, years: 1 })).toBeCloseTo(88.85, 2);
    expect(loanPayment({ amount: 1000, rate: 0.1, years: 2, perYear: 1 })).toBeCloseTo(576.190476, 6); // 1000 * 0.1 * 1.21 / 0.21
    expect(loanPayment({ amount: 1200, rate: 0, years: 1 })).toBeCloseTo(100, 9);
  });
  it('splits each payment and ends at zero', () => {
    const s = loanSchedule({ amount: 1000, rate: 0.1, years: 2, perYear: 1 });
    expect(s.rows[0]).toMatchObject({ n: 1, opening: 1000, interest: 100, principal: expect.closeTo(476.190476, 6), closing: expect.closeTo(523.809524, 6) });
    expect(s.rows[1]).toMatchObject({ interest: expect.closeTo(52.380952, 6), principal: expect.closeTo(523.809524, 6), closing: 0 });
    expect(s.interest).toBeCloseTo(152.380952, 6);
  });
  it('pays only interest when the whole loan is left to the end', () => {
    const s = loanSchedule({ amount: 500, rate: 0.08, years: 3, perYear: 1, balloon: 500 });
    expect(s.payment).toBeCloseTo(40, 9);
    expect(s.rows.map((r) => r.closing)).toEqual([expect.closeTo(500, 9), expect.closeTo(500, 9), 0]);
    expect(s.rows[2].payment).toBeCloseTo(540, 9);
  });
  it('is worth what was lent, at its own rate', () => {
    expect(many('loans', 200, (rng) => {
      const amount = rng.step(100, 900, 100), perYear = rng.pick([1, 2, 4, 12]), rate = rng.float(0, 0.2), balloon = rng.chance(0.5) ? amount * rng.float(0, 1) : 0, s = loanSchedule({ amount, rate, years: rng.int(1, 30), perYear, balloon });
      const paid = sum(s.rows.map((r, i) => r.payment / (1 + rate / perYear) ** (i + 1))), principal = sum(s.rows.map((r) => r.principal));
      return near(paid, amount, 1e-8) && near(principal, amount, 1e-8) && near(s.rows.at(-1)!.principal + s.rows.at(-1)!.interest, s.rows.at(-1)!.payment, 1e-8) ? [] : [`${paid} and ${principal} of ${amount}`];
    })).toEqual([]);
  });
});

describe('the edges', () => {
  it('stays finite over the ranges it is made for', () => {
    expect(many('ranges', 500, (rng) => {
      const r = rng.float(-0.5, 1), n = rng.int(0, 600), g = rng.float(-0.5, 0.5), flows = Array.from({ length: rng.int(1, 60) }, () => rng.float(-100, 100));
      return broken([futureValue(1, r, n), presentValue(1, r, n), annuity(1, r, n, { growth: g }), r > g ? perpetuity(1, r, { growth: g }) : 0, npv(r, flows), npv(r, flows, { mid: true }), irrReport(flows).all, effectiveRate(r, 12)]);
    })).toEqual([]);
  });
  it('complains in plain words outside them', () => {
    expect(complaint(() => npv(-1, [1, 2]))).toMatch(/above -100%/);
    expect(complaint(() => futureValue(1, NaN, 2))).toMatch(/above -100%/);
    expect(complaint(() => perpetuity(100, 0.04, { growth: 0.05 }))).toContain('grow 5% a year forever');
    complaint(() => perpetuity(100, 0.05, { growth: 0.05 }));
    complaint(() => cagr(-5, 10, 3));
    complaint(() => cagr(5, 10, 0));
    expect([[2, 0], [2, -0.1], [0.5, 0.1]].map(([m, r]) => complaint(() => yearsToReach(m, r)))).toEqual(['At a rate of zero, money never changes.', 'At a rate below zero, money never grows.', 'At a rate above zero, money never shrinks.']);
    expect(yearsToReach(1, 0)).toBe(0);
    complaint(() => yearsToReach(0, 0.1));
    complaint(() => annuity(1, 0.1, -1));
    complaint(() => annuity(1, 0.1, 3, { growth: -1 }));
    complaint(() => growthFactor(0.1, 1, 0));
    complaint(() => nominalRate(0.1, 0));
    complaint(() => irr([-100, NaN]));
    complaint(() => xnpv(0.1, [{ on: '2026-02-30', amount: 1 }]));
    complaint(() => loanPayment({ amount: 0, rate: 0.1, years: 5 }));
    complaint(() => loanPayment({ amount: 100, rate: -0.1, years: 5 }));
    complaint(() => loanPayment({ amount: 100, rate: 0.1, years: 0.3, perYear: 2 }));
    complaint(() => loanPayment({ amount: 100, rate: 0.1, years: 5, balloon: 101 }));
  });
  it('writes numbers and reports the way the handbook asks', () => {
    expect([times(8.5), times(11.24), times(7.43), times(12), ps(42.5), ps(-4), ps(1234.567), num(1.25), num(0.123456, 4), sh(40), sh(12.35)]).toEqual(['8.5x', '11.2x', '7.43x', '12x', '$42.50', '-$4.00', '$1,234.57', '1.25', '0.1235', '40m', '12.35m']);
    expect(sentences([[-100, 110], [100, -200, 150], [1, 2], [-100, 230, -132]].map((f) => irrReport(f).say))).toEqual([]);
  });
});

describe('the working', () => {
  it('writes a sum as a person does, and a zero keeps the sign it was given', () => {
    expect(plus([50, -20, 5])).toBe('$50m - $20m + $5m');
    expect(plus([-50, 20])).toBe('-$50m + $20m');
    expect([plus([5, 0]), plus([5, -0])]).toEqual(['$5m + $0m', '$5m - $0m']); // "less nothing" is still something taken off
    expect(plus([0.1, -0.02], (x) => `${Math.round(x * 100)}%`)).toBe('10% - 2%');
  });
  const end = (steps: Working[]) => steps[steps.length - 1];
  it('writes the sums the way a person would', () => {
    expect(end(working.presentValue(100, 0.1, 5)).math).toBe('$100m / (1 + 10%)^5 = $62.09m');
    expect(end(working.futureValue(100, 0.12, 5, 12)).math).toBe('$100m * (1 + 12% / 12)^60 = $181.67m');
    expect(end(working.effectiveRate(0.12, 12)).math).toBe('(1 + 12% / 12)^12 - 1 = 12.68%');
    expect(end(working.cagr(100, 200, 5)).math).toBe('($200m / $100m)^(1 / 5) - 1 = 14.87%');
    expect(end(working.irr([-100, 0, 0, 0, 0, 200])).math).toBe('($200m / $100m)^(1 / 5) - 1 = 14.87%');
    expect(end(working.perpetuity(100, 0.1, { growth: 0.03 })).math).toBe('$100m / (10% - 3%) = $1,428.57m');
    expect(working.annuity(100, 0.08, 5).map((s) => s.math)).toEqual(['$100m / 8% = $1,250m', '$1,250m / (1 + 8%)^5 = $850.73m', '$1,250m - $850.73m = $399.27m']);
    expect(working.loanPayment({ amount: 100, rate: 0.08, years: 5, perYear: 1 }).map((s) => s.math)).toEqual(['(1 - 1 / (1 + 8%)^5) / 8% = 3.9927', '$100m / 3.9927 = $25.05m']);
    expect(working.yearsToDouble(0.08).map((s) => s.math)).toEqual(['72 / 8 = 9', 'ln(2) / ln(1 + 8%) = 9.01']);
  });
  it('always ends on the number its function gives, in clean words', () => {
    expect(many('working', 200, (rng) => {
      const amount = rng.step(5, 500, 5), rate = rng.step(-0.02, 0.2, 0.005), up = rng.step(0.005, 0.2, 0.005), growth = rng.step(-0.05, 0.1, 0.005), n = rng.int(1, 30), due = rng.chance(0.4), perYear = rng.pick([1, 2, 4, 12, 365, Infinity]), flows = [-amount, ...Array.from({ length: rng.int(1, 8) }, () => rng.step(0, 100, 5)), 60], loan = { amount, rate: rng.chance(0.1) ? 0 : up, years: rng.int(1, 30), perYear: rng.pick([1, 4, 12]), balloon: rng.chance(0.3) ? amount / 5 : 0 };
      const pairs: [string, Working[], number][] = [
        ['future', working.futureValue(amount, up, n, perYear), futureValue(amount, up, n, perYear)], ['present', working.presentValue(amount, up, n, perYear), presentValue(amount, up, n, perYear)], ['effective', working.effectiveRate(up, perYear), effectiveRate(up, perYear)],
        ['cagr', working.cagr(amount, 200, n), cagr(amount, 200, n)], ['double', working.yearsToDouble(up), yearsToDouble(up).exact], ['annuity', working.annuity(amount, rate, n, { growth, due }), annuity(amount, rate, n, { growth, due })], ['level', working.annuity(amount, up, n), annuity(amount, up, n)],
        ['forever', working.perpetuity(amount, Math.max(growth, 0) + 0.02, { growth, due }), perpetuity(amount, Math.max(growth, 0) + 0.02, { growth, due })], ['npv', working.npv(up, flows, { mid: due }), npv(up, flows, { mid: due })], ['irr', working.irr(flows), irr(flows)!], ['loan', working.loanPayment(loan), loanPayment(loan)],
      ];
      return pairs.flatMap(([name, steps, value]) => [...badWorking(steps, name), ...(near(end(steps).value, value, 1e-9) ? [] : [`${name} ends on ${end(steps).value} and the answer is ${value}`])]);
    })).toEqual([]);
  });
  it('has nothing to show when there is no IRR, and says why', () => { expect(complaint(() => working.irr([100, 50]))).toContain('There is no IRR'); });
});
