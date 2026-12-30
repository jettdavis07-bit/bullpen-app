/** Bonds: prices worked out by hand, the questions in this app, Excel’s own functions, and what always has to hold. */
import { describe, expect, it } from 'vitest';
import { roundTo } from '~/core/num';
import { irr } from '~/finance/tvm';
import { Book } from '~/sheet/engine';
import { days30 as sheetDays } from '~/sheet/engine/functions/dates';
import { accruedInterest, creditSpread, days30, holdBond, moveOf, onDates, payments, points, priceAt, priceBond, priceCurve, riskOf, yieldAt, yieldsOf, type Bond } from '~/finance/credit/bond';
import { complaint, many, near, wrong } from './helpers';

const cents = (x: number): number => roundTo(x, 2);
const five = (coupon: number, years: number, perYear = 1): Bond => ({ coupon, years, perYear });

describe('a price from a yield', () => {
  // $6 a year for 3 years at 8%: 6 / 1.08 + 6 / 1.1664 + 106 / 1.259712 = 5.5556 + 5.1440 + 84.1462 = 94.8458
  it('works out three payments', () => near(priceAt(five(0.06, 3), 0.08), 94.8458, 1e-4));
  // $2 every half year for 1 year at 6%: 2 / 1.03 + 102 / 1.0609 = 1.9417 + 96.1448 = 98.0865
  it('takes coupons twice a year', () => near(priceAt(five(0.04, 1, 2), 0.06), 98.0865, 1e-4));
  // $100 in 2 years at 10%: 100 / 1.21 = 82.6446. In 10 years at 7.2%: 1.072^10 = 2.004231, so 49.8945.
  it.each([[2, 0.1, 82.6446], [10, 0.072, 49.8944]])('prices a bond with no coupon for %d years', (years, y, want) => near(priceAt(five(0, years), y), want, 1e-4));
  // mkts.bonds-01: $5 a year against 6%, and 4%. $1 a year for ten years is worth 7.36.
  it.each([[1, 0.06, 99.06], [5, 0.06, 95.79], [10, 0.06, 92.64], [30, 0.06, 86.24], [10, 0.04, 108.11]])('agrees with the first bond question: %d years at %d', (years, y, want) => expect(cents(priceAt(five(0.05, years), y))).toBe(want));
  it('is par at the coupon rate, for any coupon, length and frequency', () => {
    for (const perYear of [1, 2, 4, 12]) for (const coupon of [0.01, 0.045, 0.09, 0.2]) for (const years of [1, 2, 7, 30]) near(priceAt(five(coupon, years, perYear), coupon), 100, 1e-9);
    expect(priceBond(five(0.07, 10), 0.07)).toMatchObject({ against: 'par' });
  });
  it('says which side of par it is on, and shows its parts', () => {
    const low = priceBond(five(0.05, 10), 0.06), high = priceBond(five(0.08, 5), 0.06);
    expect([low.against, high.against]).toEqual(['discount', 'premium']);
    // 5 * 7.3601 = 36.80 and 100 / 1.790848 = 55.84
    expect(low.steps.map((s) => cents(s.value))).toEqual([5, 36.8, 55.84, 92.64]);
    near(low.rows.reduce((a, r) => a + r.value, 0), low.full, 1e-9);
    expect(low.say).toBe('At a yield of 6% the bond is worth $92.64. It pays 5% and buyers want 6%, so it has to sell below $100.00.');
  });
});

describe('between two coupons', () => {
  // A 6% bond with yearly coupons and 1.75 years left, at 6%: one whole period back it is worth 100, and a quarter of the year has gone by: 100 * 1.06^0.25 = 101.4674.
  // The seller has earned a quarter of $6 = $1.50, so the quoted price is 99.9674.
  it('grows the value and takes off the interest earned so far', () => {
    const p = priceBond(five(0.06, 1.75), 0.06);
    near(p.full, 101.4674, 1e-4); near(p.accrued, 1.5, 1e-12); near(p.price, 99.9674, 1e-4);
    near(p.rows.reduce((a, r) => a + r.value, 0), p.full, 1e-9);
  });
  // The last period counts plain interest: (100 + 6) / (1 + 0.5 * 10%) = 100.9524, less $3 earned so far = 97.9524.
  it('uses plain interest for the last payment', () => near(priceAt(five(0.06, 0.5), 0.1), 97.9524, 1e-4));
  // January 15 to March 31: two months of 30 and 31 - 15 = 16 more, so 76. A 31st becomes a 30th only when the first date is a 30th or a 31st: 60 from both of those.
  it('treats a 31st the way Excel does', () => {
    expect([['2027-01-15', '2027-03-31'], ['2027-01-30', '2027-03-31'], ['2027-01-31', '2027-03-31'], ['2027-01-31', '2027-02-28'], ['2028-02-29', '2029-02-28']].map(([a, b]) => days30(a!, b!))).toEqual([76, 60, 60, 28, 360]);
    const day = (s: string) => { const [year, month, d] = s.split('-').map(Number); return { year: year!, month: month!, day: d! }; };
    expect(many('day counts', 400, (rng) => {
      const pick = (y: number) => { const m = rng.int(1, 12), last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return `${y}-${String(m).padStart(2, '0')}-${String(rng.chance(0.6) ? rng.pick([last, last - 1, Math.min(30, last)]) : rng.int(1, 28)).padStart(2, '0')}`; }, a = pick(rng.int(2024, 2027)), b = pick(rng.int(2028, 2031));
      return days30(a, b) === sheetDays(day(a), day(b)) ? [] : [`${a} to ${b}: ${days30(a, b)} against ${sheetDays(day(a), day(b))}`];
    })).toEqual([]);
  });
  // From March 10 to July 31 with coupons on January 31: 30/360 gives 40 days since the last one.
  it('counts thirty-day months for company bonds and real days for Treasuries', () => {
    expect(days30('2027-01-31', '2027-03-10')).toBe(40); expect(days30('2027-02-28', '2027-03-31')).toBe(31); expect(days30('2027-01-15', '2027-07-15')).toBe(180);
    const company = onDates({ coupon: 0.05, settle: '2027-03-10', maturity: '2032-01-31' }), treasury = onDates({ coupon: 0.05, settle: '2027-03-10', maturity: '2032-01-31', count: 'actual' });
    expect(company).toMatchObject({ last: '2027-01-31', next: '2027-07-31', left: 10, since: 40, period: 180 });
    near(company.accrued, (2.5 * 40) / 180, 1e-12);
    expect(treasury).toMatchObject({ since: 38, period: 181 }); // February has 28 days: 28 + 10
    expect(wrong([company, treasury])).toEqual([]);
  });
});

describe('Excel', () => {
  const book = (formula: string): number => new Book({ v: 1, sheets: [{ name: 'Bonds', cells: { A1: [formula] } }] }).value({ sheet: 'Bonds', row: 0, col: 0 }) as number;
  const date = (d: string): string => `DATE(${d.split('-').map(Number).join(',')})`;
  // Microsoft’s own example for PRICE: 94.63436162
  it('agrees with the published example', () => near(priceAt(onDates({ coupon: 0.0575, settle: '2008-02-15', maturity: '2017-11-15' }).bond, 0.065), 94.63436162, 1e-7));
  it('agrees with PRICE, YIELD, DURATION and MDURATION on 150 random bonds', () => {
    expect(many('excel', 150, (rng) => {
      const settle = `20${rng.int(25, 29)}-${String(rng.int(1, 12)).padStart(2, '0')}-${String(rng.int(1, 28)).padStart(2, '0')}`, maturity = `20${rng.int(31, 55)}-${String(rng.int(1, 12)).padStart(2, '0')}-${rng.chance(0.3) ? '30' : '15'}`.replace(/-02-30/, '-02-28');
      const coupon = rng.step(0.01, 0.12, 0.0025), y = rng.step(0.01, 0.15, 0.0025), perYear = rng.pick([1, 2, 4]), actual = rng.chance(0.4), { bond } = onDates({ coupon, settle, maturity, perYear, count: actual ? 'actual' : '30/360' });
      const args = (z: number) => `${date(settle)},${date(maturity)},${coupon},${z},100,${perYear},${actual ? 1 : 0}`, risk = `${date(settle)},${date(maturity)},${coupon},${y},${perYear},${actual ? 1 : 0}`, price = priceAt(bond, y), r = riskOf(bond, y);
      const pairs: [string, number, number][] = [['PRICE', price, book(`=PRICE(${args(y)})`)], ['YIELD', yieldAt(bond, price), book(`=YIELD(${args(price)})`)], ['DURATION', r.macaulay, book(`=DURATION(${risk})`)], ['MDURATION', r.modified, book(`=MDURATION(${risk})`)]];
      return pairs.filter(([, a, b]) => !(Math.abs(a - b) < 1e-7)).map(([name, a, b]) => `${name} ${settle} ${maturity} ${coupon} ${y} ${perYear}: ${a} against ${b}`);
    })).toEqual([]);
  });
});

describe('a yield from a price', () => {
  it('comes back to where it started', () => {
    expect(many('round trip', 300, (rng) => {
      const b = five(rng.step(0, 0.14, 0.005), rng.step(0.25, 30, 0.25), rng.pick([1, 2, 4])), y = rng.step(-0.01, 0.25, 0.005);
      return Math.abs(yieldAt(b, priceAt(b, y)) - y) < 1e-9 ? [] : [`${JSON.stringify(b)} at ${y}`];
    })).toEqual([]);
  });
  it('is the IRR of buying and holding', () => near(yieldAt(five(0.06, 5), 90), irr([-90, 6, 6, 6, 6, 106])!, 1e-10));
  // mkts.bonds-03: a five-year 6% bond at $90. Current yield 6 / 90 = 6.67%, shortcut (6 + 2) / 95 = 8.42%, exactly 8.54%.
  it('agrees with the question about a bond at $90', () => {
    const r = yieldsOf(five(0.06, 5), 90);
    expect([r.current, r.shortcut, r.toMaturity].map((x) => roundTo(x, 4))).toEqual([0.0667, 0.0842, 0.0854]);
    expect(r.worst.call).toBeNull();
  });
  // mkts.bonds-06: an 8% bond at $108.42 yields 6%. Repaid next year at $102 it earns 110 / 108.42 - 1 = 1.46%.
  it('finds the yield to worst', () => {
    const r = yieldsOf({ coupon: 0.08, years: 5, calls: [{ year: 1, price: 102 }, { year: 3, price: 101 }] }, 108.4247);
    near(r.toMaturity, 0.06, 1e-6); near(r.toCalls[0].yield, 110 / 108.4247 - 1, 1e-9);
    expect(r.worst.call).toEqual({ year: 1, price: 102 });
    // Below par an early call at 102 is good news, so maturity is the worst.
    expect(yieldsOf({ coupon: 0.05, years: 5, calls: [{ year: 1, price: 102 }] }, 95).worst.call).toBeNull();
  });
});

describe('duration', () => {
  it('of a bond with no coupon is its length', () => { for (const years of [1, 3, 10, 30]) near(riskOf(five(0, years), 0.06).macaulay, years, 1e-10); });
  // A two-year 10% bond at 10%: 10 / 1.1 = 9.0909 and 110 / 1.21 = 90.9091, so 0.0909 * 1 + 0.9091 * 2 = 1.9091. Over 1.1 that is 1.7355.
  // Convexity: (9.0909 * 1 * 2 + 90.9091 * 2 * 3) / 1.21 / 100 = (18.1818 + 545.4545) / 121 = 4.6582
  it('is worked out by hand for two years', () => { const r = riskOf(five(0.1, 2), 0.1); near(r.macaulay, 1.9091, 1e-4); near(r.modified, 1.7355, 1e-4); near(r.convexity, 4.6582, 1e-4); near(r.perBasisPoint, 0.017355, 1e-6); });
  // mkts.bonds-02: a ten-year 7% bond has a duration of 7. At 6.5% it is worth 103.59, at 7.5% 96.57, at 10% 81.57.
  it('agrees with the duration question', () => {
    expect(roundTo(riskOf(five(0.07, 10), 0.07).modified, 1)).toBe(7);
    expect([-0.005, 0.005, 0.03].map((d) => cents(moveOf(five(0.07, 10), 0.07, d).after))).toEqual([103.59, 96.57, 81.57]);
  });
  // mkts.bonds-05: bonds that yield 5%, after a move of one point either way.
  it.each([[0.05, 2, 1.9, -1.8], [0.05, 10, 8.1, -7.4], [0.05, 30, 17.3, -13.8], [0, 30, 33.3, -24.8]])('agrees with the question about falling rates: %d for %d years', (coupon, years, down, up) => {
    expect([-0.01, 0.01].map((d) => roundTo(moveOf(five(coupon, years), 0.05, d).real * 100, 1))).toEqual([down, up]);
  });
  it('is the slope of the price, and convexity how the slope bends', () => {
    expect(many('slope', 200, (rng) => {
      const b = five(rng.step(0, 0.12, 0.01), rng.step(1, 30, 0.5), rng.pick([1, 2])), y = rng.step(0.01, 0.14, 0.01), h = 1e-4, r = riskOf(b, y), at = (z: number) => priceAt(b, z) + accruedInterest(b);
      if (Math.abs(b.years * b.perYear! - 0.5) < 1e-9 || b.years * b.perYear! < 1.01) return [];
      const slope = -(at(y + h) - at(y - h)) / (2 * h) / at(y), bend = (at(y + h) - 2 * at(y) + at(y - h)) / h ** 2 / at(y);
      return Math.abs(slope - r.modified) < 1e-4 * r.modified && Math.abs(bend - r.convexity) < 1e-3 * r.convexity ? [] : [`${JSON.stringify(b)} at ${y}: ${slope} ${r.modified} ${bend} ${r.convexity}`];
    })).toEqual([]);
  });
  it('is always beaten by the real price, both ways', () => {
    for (const change of [-0.03, -0.01, 0.01, 0.03]) { const m = moveOf(five(0.05, 20, 2), 0.06, change); expect(m.missed).toBeGreaterThan(0); expect(Math.abs(m.real - m.better)).toBeLessThan(Math.abs(m.real - m.estimate)); }
  });
});

describe('spreads', () => {
  // mkts.bonds-04: 7% against 4%, 3% fail in a year and lenders lose 60%: 1.8% for losses, 1.2% for the rest.
  it('split into what they pay for', () => { const s = creditSpread({ yield: 0.07, treasury: 0.04, defaults: 0.03, recovery: 0.4 }); near(s.spread, 0.03); near(s.expected, 0.018); near(s.rest, 0.012); expect(points(s.spread)).toBe('300 basis points'); expect(points(0.0001)).toBe('1 basis point'); });
  it('can be too small for the risk', () => expect(creditSpread({ yield: 0.06, treasury: 0.05, defaults: 0.05 }).steps[2].say).toContain('paid too little'));
});

describe('owning one for a while', () => {
  // A 5% bond bought at par, sold after a year at 6% with 9 years left: 100 - 1 * 6.8017 = 93.1983. Total: 5 - 6.8017 = -1.80%.
  it('loses more on the price than the coupon brings', () => { const h = holdBond(five(0.05, 10), { at: 0.05, years: 1, sellAt: 0.06 }); near(h.sold, 93.1983, 1e-4); near(h.total, -0.018017, 1e-6); near(h.yearly, h.total, 1e-12); });
  // Two years of $10 at 10% reinvested: 10 * 1.1 + 10 = 21, so $1 on the coupons. (100 + 21) / 100 = 1.21, or 10% a year.
  it('adds interest on the coupons', () => { const h = holdBond(five(0.1, 5), { at: 0.1, years: 2 }); near(h.onCoupons, 1, 1e-10); near(h.total, 0.21, 1e-10); near(h.yearly, 0.1, 1e-10); });
  it('earns its yield when nothing changes, however long it is held', () => {
    expect(many('hold', 150, (rng) => { const f = rng.pick([1, 2, 4]), years = rng.int(1, 20), b = five(rng.step(0, 0.1, 0.01), years, f), at = rng.step(0.01, 0.12, 0.01), h = holdBond(b, { at, years: rng.int(1, years) }); return Math.abs(h.asYield - at) < 1e-9 ? [] : [`${JSON.stringify(b)} ${at} ${h.asYield}`]; })).toEqual([]);
  });
  it('earns less than its yield when coupons go to work for less', () => expect(holdBond(five(0.08, 10), { at: 0.08, years: 10, reinvest: 0.03 }).yearly).toBeLessThan(0.08));
});

describe('words and nonsense', () => {
  it('reads well for 200 random bonds, with sums that come out', () => {
    expect(many('bond words', 200, (rng) => {
      const years = rng.pick([rng.int(1, 30), rng.step(0.25, 12, 0.25)]), b: Bond = { ...five(rng.pick([0, rng.step(0.01, 0.12, 0.005), rng.step(0.02, 0.09, 0.00125)]), years, rng.pick([1, 2, 4])), ...(rng.chance(0.5) && years > 1 ? { calls: [{ year: 1, price: 102 }] } : {}) }, y = rng.step(0.01, 0.15, 0.0025), change = rng.pick([-0.01, -0.005, 0, 0.0001, 0.005, 0.01, 0.02]), p = priceBond(b, y);
      return wrong([p, yieldsOf(b, roundTo(p.price, 2)), riskOf(b, y), moveOf(b, y, change), creditSpread({ yield: y + 0.02, treasury: y, defaults: rng.step(0, 0.05, 0.01) }), priceCurve(b, y, 0.001, 0.2), ...(Number.isInteger(years) ? [holdBond(b, { at: y, years: rng.int(1, years), sellAt: rng.step(0.01, 0.15, 0.01) })] : [])], JSON.stringify(b));
    })).toEqual([]);
  });
  it('stops with a sentence', () => {
    expect(complaint(() => priceAt(five(-0.01, 5), 0.05))).toBe('A coupon has to be zero or more.');
    expect(complaint(() => priceAt(five(0.05, 0), 0.05))).toBe('A bond needs some time left to run.');
    expect(complaint(() => priceAt(five(NaN, 5), 0.05))).toBe('A coupon has to be zero or more.');
    expect(complaint(() => yieldAt(five(0.05, 5), 0))).toBe('A price has to be above zero.');
    expect(complaint(() => priceAt(five(0.05, 5, 3), 0.05))).toBe('Coupons come 1, 2, 4 or 12 times a year.');
    complaint(() => holdBond(five(0.05, 5), { at: 0.05, years: 6 })); complaint(() => onDates({ coupon: 0.05, settle: '2027-01-01', maturity: '2026-01-01' })); complaint(() => yieldsOf({ ...five(0.05, 5), calls: [{ year: 9, price: 101 }] }, 100));
  });
  it('lists every payment', () => expect(payments(five(0.06, 2, 2), 0.06).map((p) => [p.t, p.amount])).toEqual([[0.5, 3], [1, 3], [1.5, 3], [2, 103]]));
});
