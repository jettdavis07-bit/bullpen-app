/**
 * R13: a blind check of the credit engines (bond, rates, ratios, waterfall, equity).
 *
 * "My own version" below was written from the rules and from the promises in the types, before the engine was read. Where there was a choice it takes another road:
 * a bank account that pays every coupon and has to end empty, days counted month by month, a value handed out in thin slices, covenants put back in.
 *
 * `it.fails` marks a mistake that is in the engine today, with a comment that says what is right. Once it is mended the test starts to complain: take `.fails` off.
 * The findings are written out in `docs/reviews/r13-claude-credit.md`, with the same numbers.
 */
import { describe, expect, it } from 'vitest';
import { accruedInterest, creditSpread, days30, holdBond, moveOf, onDates, payments, priceAt, priceBond, priceCurve, riskOf, yieldAt, yieldsOf, type Bond } from '~/finance/credit/bond';
import { acceleratedBuyback, convertibleBond, followOn, greenshoe, ipo, ipoRange, rightsOffering } from '~/finance/credit/equity';
import { buyerPrice, rateChange, readCurve, swapFlows, swapValue, yieldFor } from '~/finance/credit/rates';
import { breakEven, debtCapacity, GRADES, isInvestmentGrade, ratiosOf, scorecard, stress, testCovenants, type Borrower, type Limit } from '~/finance/credit/ratios';
import { planOf, recoveryCurve, sevenOrEleven, shareOut, waterfall, type Claim, type ClaimKind } from '~/finance/credit/waterfall';

// ------------------------------------------------------------------------------------------------ my own version: tools

/** Seeded numbers, the same on every run. */
function rnd(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const picker = (r: () => number) => <T,>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
/** Finds where a falling line crosses zero, by halving. */
function zeroOf(f: (x: number) => number, low: number, high: number): number {
  let lo = low, hi = high;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
const near = (a: number | null, b: number | null, at: string, within = 1e-6): void => {
  if (a === null || b === null) { expect(a, at).toBe(b); return; }
  expect(Math.abs(a - b), `${at}: engine ${a}, mine ${b}`).toBeLessThanOrEqual(within * Math.max(1, Math.abs(b)));
};
const words = (steps: readonly { label: string; say: string }[], label: string): string => steps.find((s) => s.label === label)?.say ?? '';

// ------------------------------------------------------------------------------------------------ my own version: bonds

interface D { y: number; m: number; d: number }
interface Flow { t: number; amount: number }
const leap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const dim = (y: number, m: number): number => (m === 2 ? (leap(y) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31);
const parse = (s: string): D => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
const show = (x: D): string => `${x.y}-${String(x.m).padStart(2, '0')}-${String(x.d).padStart(2, '0')}`;
const before = (a: D, b: D): boolean => (a.y !== b.y ? a.y < b.y : a.m !== b.m ? a.m < b.m : a.d < b.d);
/** Real days, by walking from month to month. */
function realDays(a: D, b: D): number { let n = 0, { y, m } = a; while (y !== b.y || m !== b.m) { n += dim(y, m); m++; if (m > 12) { m = 1; y++; } } return n + b.d - a.d; }
/** The US rule for 30/360, in the order it is written: two ends of February, then one, then the 31st of the second date, then the 31st of the first. */
function thirty(a: D, b: D): number {
  const endFeb = (x: D): boolean => x.m === 2 && x.d === dim(x.y, 2);
  let d1 = a.d, d2 = b.d;
  if (endFeb(a) && endFeb(b)) d2 = 30;
  if (endFeb(a)) d1 = 30;
  if (d2 === 31 && d1 >= 30) d2 = 30;
  if (d1 === 31) d1 = 30;
  return (b.y - a.y) * 360 + (b.m - a.m) * 30 + (d2 - d1);
}
/** Coupon days, counted back from maturity until one is not after `until`. On month ends when maturity is one. */
function couponDays(maturity: D, perYear: number, until: D): D[] {
  const step = 12 / perYear, end = maturity.d === dim(maturity.y, maturity.m), out: D[] = [];
  for (let k = 0; ; k++) {
    const months = maturity.y * 12 + (maturity.m - 1) - k * step, y = Math.floor(months / 12), m = (months % 12) + 1, x = { y, m, d: end ? dim(y, m) : Math.min(maturity.d, dim(y, m)) };
    out.unshift(x);
    if (!before(until, x)) return out;
  }
}
/** What is still to be paid on $100. Coupon days run back from maturity. A bond that is called ends at `end` for `price`, with the interest since the last coupon. */
function flowsOf(coupon: number, years: number, perYear: number, end = years, price = 100): Flow[] {
  const c = (coupon * 100) / perYear, grid: number[] = [], out: Flow[] = [];
  for (let k = 0; years - k / perYear > 1e-9; k++) grid.unshift(years - k / perYear);
  let last = grid[0] - 1 / perYear;
  for (const t of grid) if (t <= end + 1e-9) { out.push({ t, amount: c }); last = t; }
  const part = (end - last) * perYear;
  if (Math.abs(part) < 1e-9) out[out.length - 1].amount += price; else out.push({ t: end, amount: price + c * part });
  return out;
}
const accruedOn = (coupon: number, years: number, perYear: number): number => { let t = years; while (t - 1 / perYear > 1e-9) t -= 1 / perYear; return ((coupon * 100) / perYear) * (1 - t * perYear); };
/** What has to go into an account that earns `y` so that it pays every flow and ends empty. In the last coupon period interest is plain, as the market counts it. */
function fullOf(y: number, perYear: number, flows: readonly Flow[]): number {
  if (flows.length === 1 && flows[0].t <= 1 / perYear + 1e-9) return flows[0].amount / (1 + y * flows[0].t);
  const ends = (put: number): number => { let account = put, at = 0; for (const f of flows) { account *= (1 + y / perYear) ** ((f.t - at) * perYear); account -= f.amount; at = f.t; } return account; };
  return zeroOf((put) => -ends(put), 0, 1e5);
}
const yieldOf = (full: number, perYear: number, flows: readonly Flow[]): number => zeroOf((y) => fullOfQuick(y, perYear, flows) - full, -0.5 * perYear, 5);
const fullOfQuick = (y: number, perYear: number, flows: readonly Flow[]): number => { let s = 0; for (const f of flows) s += f.amount / (flows.length === 1 && f.t <= 1 / perYear + 1e-9 ? 1 + y * f.t : (1 + y / perYear) ** (f.t * perYear)); return s; };

// ------------------------------------------------------------------------------------------------ my own version: who gets what

interface Place { id: string; owed: number; got: number; level: number }
/** A claim with too little collateral is cut in two. What the assets cover keeps its place, and the rest stands with the first unsecured claim in the list (they rank alike in law). */
function line(claims: readonly Claim[]): Place[] {
  const level = claims.map((c, i) => c.rank ?? i + 1), open = claims.findIndex((c) => c.kind === 'unsecured' || c.kind === 'senior'), junior = claims.findIndex((c) => c.kind === 'subordinated' || c.kind === 'preferred');
  const rest = open >= 0 ? level[open] : junior >= 0 ? level[junior] - 0.5 : Math.max(...level) + 1;
  return claims.flatMap((c, i) => (c.collateral !== undefined && c.collateral < c.owed ? [{ id: c.id, owed: c.collateral, got: 0, level: level[i] }, { id: c.id, owed: c.owed - c.collateral, got: 0, level: rest }] : [{ id: c.id, owed: c.owed, got: 0, level: level[i] }]));
}
/** The value goes out in thin slices. Each one goes to whoever is first in line at that moment, and those who share a place share the slice by size. */
function pay(claims: readonly Claim[], value: number, slices = 2000): Record<string, number> {
  const places = line(claims), out: Record<string, number> = { common: 0 };
  for (const c of claims) out[c.id] = 0;
  for (let i = 0; i < slices; i++) {
    let left = value / slices;
    while (left > 1e-12) {
      const open = places.filter((p) => p.got < p.owed - 1e-9);
      if (!open.length) { out.common += left; break; }
      let top = Infinity; for (const p of open) top = Math.min(top, p.level);
      const now = open.filter((p) => p.level === top); let size = 0, room = 0;
      for (const p of now) { size += p.owed; room += p.owed - p.got; }
      const give = Math.min(left, room);
      for (const p of now) { const part = (give * p.owed) / size; p.got += part; out[p.id] += part; }
      left -= give;
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ my own version: a year of cash

interface Year { interest: number; tax: number; capex: number; working: number; repay: number; cash: number }
/** Depreciation is taken to be the same as capital spending when it is left out, as the engine does without saying so (finding 21). */
function year(b: Borrower): Year {
  const interest = b.interest ?? b.debt * (b.rate ?? 0), capex = b.capex ?? 0, profit = b.ebitda - (b.depreciation ?? capex) - interest, tax = b.tax ?? Math.max(0, profit * (b.taxRate ?? 0.25)), working = b.workingCapital ?? 0;
  let cash = b.ebitda;
  for (const out of [interest, tax, capex, working]) cash -= out;
  return { interest, tax, capex, working, repay: b.repayments ?? 0, cash };
}
function borrower(r: () => number): Borrower {
  const debt = 10 * Math.floor(1 + r() * 80);
  return {
    ebitda: Math.round(20 + r() * 180), debt, rate: 0.03 + Math.round(r() * 80) / 1000, ...(r() < 0.5 ? { senior: Math.round(debt * r()) } : {}), ...(r() < 0.5 ? { cash: Math.round(r() * 100) } : {}), ...(r() < 0.7 ? { capex: Math.round(r() * 40) } : {}),
    ...(r() < 0.4 ? { workingCapital: Math.round(r() * 20 - 5) } : {}), ...(r() < 0.4 ? { depreciation: Math.round(r() * 40) } : {}), ...(r() < 0.3 ? { tax: Math.round(r() * 20) } : {}), ...(r() < 0.5 ? { repayments: Math.round(r() * 30) } : {}), ...(r() < 0.5 ? { value: Math.round(200 + r() * 900) } : {}),
  };
}

// ================================================================================================ bonds

describe('R13 bond', () => {
  it('prices, accrued interest, yields and risk of 600 bonds match an account that pays every coupon', () => {
    const r = rnd(13), pick = picker(r);
    for (let i = 0; i < 600; i++) {
      const m = pick([1, 2, 4, 12]), coupon = pick([0, 0.01, 0.025, 0.05, 0.08, 0.12, r() * 0.15]), whole = Math.max(1, Math.floor(r() * 25 * m)) / m, years = r() < 0.5 ? whole : Math.max(0.02, whole - r() / m), y = pick([0, 0.02, 0.05, 0.08, coupon, r() * 0.2, -0.01]);
      const b: Bond = { coupon, years, perYear: m }, at = JSON.stringify({ b, y }), flows = flowsOf(coupon, years, m), earned = accruedOn(coupon, years, m), full = fullOf(y, m, flows), p = priceBond(b, y);
      near(accruedInterest(b), earned, at); near(priceAt(b, y), full - earned, at); near(p.full, full, at); near(p.price, full - earned, at); near(p.accrued, earned, at);
      near(yieldAt(b, full - earned), y, at, 1e-7);
      const rows = payments(b, y); expect(rows.length, at).toBe(flows.length);
      rows.forEach((x, k) => { near(x.t, flows[k].t, at); near(x.amount, flows[k].amount, at); });
      if (flows.length < 2) continue; // the last coupon period has a finding of its own
      const price = (z: number): number => fullOfQuick(z, m, flows), risk = riskOf(b, y), small = 1e-5, step = 1e-4;
      near(risk.modified, (price(y - small) - price(y + small)) / (2 * small) / full, at, 1e-5);
      near(risk.convexity, (price(y + step) - 2 * price(y) + price(y - step)) / step ** 2 / full, at, 1e-3);
      near(risk.perBasisPoint, price(y - 0.00005) - price(y + 0.00005), at, 1e-6);
      let wait = 0; for (const f of flows) wait += (f.t * f.amount) / (1 + y / m) ** (f.t * m); near(risk.macaulay, wait / full, at);
    }
  });

  it('gives the answers that a spreadsheet maker publishes for its own bond functions', () => {
    // PRICE, 30/360, twice a year: 94.63436. The same bond a year shorter at 95.04287 yields 6.5%.
    const price = onDates({ coupon: 0.0575, settle: '2008-02-15', maturity: '2017-11-15' }), earn = onDates({ coupon: 0.0575, settle: '2008-02-15', maturity: '2016-11-15' });
    expect(priceAt(price.bond, 0.065)).toBeCloseTo(94.63436, 5); expect(yieldAt(earn.bond, 95.04287)).toBeCloseTo(0.065, 6);
    // DURATION and MDURATION, real days.
    expect(riskOf(onDates({ coupon: 0.08, settle: '2018-07-01', maturity: '2048-01-01', count: 'actual' }).bond, 0.09).macaulay).toBeCloseTo(10.9191453, 6);
    expect(riskOf(onDates({ coupon: 0.08, settle: '2008-01-01', maturity: '2016-01-01', count: 'actual' }).bond, 0.09).modified).toBeCloseTo(5.73567, 5);
  });

  it('finds the coupon days, days and accrued interest of 600 dated bonds, a third of them close to the end', () => {
    const r = rnd(29), pick = picker(r); let last1 = 0;
    for (let i = 0; i < 600; i++) {
      const m = 1 + Math.floor(r() * 12), my = r() < 0.35 ? 2025 + Math.floor(r() * 2) : 2027 + Math.floor(r() * 25), end = { y: my, m, d: r() < 0.4 ? dim(my, m) : 1 + Math.floor(r() * dim(my, m)) }, sm = 1 + Math.floor(r() * 12), settle = { y: 2025, m: sm, d: 1 + Math.floor(r() * dim(2025, sm)) }, perYear = pick([1, 2, 4]), count = pick(['30/360', 'actual'] as const);
      if (!before(settle, end)) continue;
      const coupon = Math.round(r() * 100) / 1000, days = couponDays(end, perYear, settle), [last, next] = days, o = onDates({ coupon, settle: show(settle), maturity: show(end), perYear, count }), at = JSON.stringify({ settle, end, perYear, count });
      expect(o.last, at).toBe(show(last)); expect(o.next, at).toBe(show(next)); expect(o.left, at).toBe(days.length - 1); if (o.left === 1) last1++;
      if (count === '30/360' && last.m === 2 && last.d === dim(last.y, 2) && settle.d === 31) continue; // finding 9
      const since = count === 'actual' ? realDays(last, settle) : thirty(last, settle), period = count === 'actual' ? realDays(last, next) : 360 / perYear;
      expect(o.since, at).toBe(since); expect(o.period, at).toBe(period); near(o.accrued, ((coupon * 100) / perYear) * (since / period), at);
    }
    expect(last1).toBeGreaterThan(20);
  });

  it('earns what a holder ends up with, coupon by coupon, in 300 cases', () => {
    const r = rnd(5), pick = picker(r);
    for (let i = 0; i < 300; i++) {
      const m = pick([1, 2, 4]), total = 1 + Math.floor(r() * 12), held = 1 + Math.floor(r() * total * m), b: Bond = { coupon: Math.round(r() * 100) / 1000, years: total, perYear: m }, at = 0.02 + r() * 0.08, sellAt = 0.02 + r() * 0.08, reinvest = pick([at, 0, 0.05]), o = { at, years: held / m, sellAt, reinvest }, h = holdBond(b, o), where = JSON.stringify({ b, o });
      const paid = fullOf(at, m, flowsOf(b.coupon, total, m)), left = total - held / m, sold = left < 1e-9 ? 100 : fullOf(sellAt, m, flowsOf(b.coupon, left, m)); let account = 0;
      for (let k = 0; k < held; k++) account = account * (1 + reinvest / m) + (b.coupon * 100) / m;
      near(h.bought, paid, where); near(h.sold, sold, where); near(h.coupons + h.onCoupons, account, where); near(h.total, (sold + account) / paid - 1, where); near((1 + h.yearly) ** (held / m), (sold + account) / paid, where); near((1 + h.asYield / m) ** held, (sold + account) / paid, where);
    }
  });

  it('gives call yields on coupon days, the worst of them, real moves, and the spread over a Treasury', () => {
    const r = rnd(17);
    for (let i = 0; i < 200; i++) {
      const years = 4 + Math.floor(r() * 12), first = 1 + Math.floor(r() * (years - 1)), coupon = Math.round(20 + r() * 80) / 1000, price = 85 + Math.round(r() * 300) / 10, call = { year: first, price: 100 + Math.round(r() * 5) }, y = yieldsOf({ coupon, years, calls: [call] }, price), at = JSON.stringify({ coupon, years, price, call });
      const end = yieldOf(price, 1, flowsOf(coupon, years, 1)), early = yieldOf(price, 1, flowsOf(coupon, years, 1, first, call.price));
      near(y.toMaturity, end, at); near(y.toCalls[0].yield, early, at); near(y.worst.yield, Math.min(end, early), at); near(y.current, (coupon * 100) / price, at);
      const change = (r() - 0.5) / 20, b: Bond = { coupon, years }, m = moveOf(b, 0.06, change), from = fullOfQuick(0.06, 1, flowsOf(coupon, years, 1)), to = fullOfQuick(0.06 + change, 1, flowsOf(coupon, years, 1));
      near(m.real, to / from - 1, at); near(m.missed, to - from * (1 + m.estimate), at); expect(m.missed, at).toBeGreaterThan(-1e-9);
    }
    const s = creditSpread({ yield: 0.085, treasury: 0.045, defaults: 0.03, recovery: 0.4 }); near(s.spread, 0.04, 'spread'); near(s.expected, 0.018, 'expected'); near(s.rest, 0.022, 'rest');
    const chart = priceCurve({ coupon: 0.05, years: 10 }, 0.05, 0.02, 0.08, 7); near(chart.series[0].values[3], 100, 'touches'); near(chart.series[1].values[3], 100, 'touches'); chart.series[0].values.forEach((v, k) => { expect(Number(v)).toBeGreaterThanOrEqual(Number(chart.series[1].values[k]) - 1e-9); });
  });

  // Right: a bond that pays what buyers want is worth its face value on a coupon day. Between two coupons it is quoted a few cents under, because interest earned so far is counted plainly and the
  // price compounds. The second bond pays MORE than buyers want, and the page still says "It pays 6% and buyers want 5.99%, so it has to sell below $100.00."
  it.fails('does not say that a bond sells below face value because buyers want what it pays, or less', () => {
    expect(priceBond({ coupon: 0.06, years: 4.75 }, 0.06).say).not.toMatch(/buyers want 6%, so it has to sell below/);
    expect(priceBond({ coupon: 0.06, years: 4.5 }, 0.0599).say).not.toMatch(/buyers want 5\.99%, so it has to sell below/);
  });

  // Right: hold 6.07% (growth a year) against 6.09%, or 5.98% (quoted as yields are) against 6%. The page says "6.07% a year. That is less than the 6% it was bought at."
  it.fails('compares the return with the yield in the same kind of rate', () => {
    expect(holdBond({ coupon: 0.06, years: 10, perYear: 2 }, { at: 0.06, years: 3, sellAt: 0.0601 }).say).not.toMatch(/6\.07% a year\. That is less than the 6%/);
  });

  // Right: 30, 90, 90 and 180. The first date becomes the 30th, and then a 31st in the second date becomes the 30th as well.
  it.fails('counts 30/360 days from the last day of February to a 31st', () => {
    for (const [a, b] of [['2025-02-28', '2025-03-31'], ['2025-02-28', '2025-05-31'], ['2024-02-29', '2024-05-31'], ['2025-02-28', '2025-08-31']] as const) expect(days30(a, b), `${a} to ${b}`).toBe(thirty(parse(a), parse(b)));
  });
  it('counts 30/360 days between 1,500 other pairs of dates', () => {
    const r = rnd(3);
    for (let i = 0; i < 1500; i++) {
      const y = 2023 + Math.floor(r() * 3), m = 1 + Math.floor(r() * 12), a = { y, m, d: r() < 0.4 ? dim(y, m) : 1 + Math.floor(r() * dim(y, m)) }, y2 = y + Math.floor(r() * 3), m2 = 1 + Math.floor(r() * 12), b = { y: y2, m: m2, d: r() < 0.4 ? dim(y2, m2) : 1 + Math.floor(r() * dim(y2, m2)) };
      if (before(b, a) || (a.m === 2 && a.d === dim(a.y, 2) && b.d === 31)) continue;
      expect(days30(show(a), show(b)), `${show(a)} ${show(b)}`).toBe(thirty(a, b));
    }
  });

  // Right: $3.00 earned and $103.00 to pay, against $102.98 the day before. 180 of 180 days have gone by, so `bond.years` becomes 4.5 and the whole coupon is lost.
  // One day before it falls due the bond has 0 years left, and pricing it is refused.
  it.fails('keeps the coupon on the last day of a period', () => {
    const o = onDates({ coupon: 0.06, settle: '2026-05-31', maturity: '2030-12-01' });
    expect(o.accrued).toBeCloseTo(3, 9); expect(accruedInterest(o.bond)).toBeCloseTo(3, 9);
    expect(() => priceBond(onDates({ coupon: 0.06, settle: '2030-05-30', maturity: '2030-05-31' }).bond, 0.06)).not.toThrow();
  });

  // Right: the real price is never worse than the estimate, as the type promises. Here it says "The real price is -$0.01 better, and that is what convexity means." The price counts plain interest in the
  // last coupon period, 105 / (1 + y / 2), and moves by 0.4878, while the duration of 0.4762 is the one for interest that compounds. A spreadsheet's MDURATION is 0.4762 too, so which of the two to change is a choice.
  it.fails('never misses on the wrong side', () => { expect(moveOf({ coupon: 0.05, years: 0.5 }, 0.05, 0.02).missed).toBeGreaterThan(-1e-9); });
  it.fails('does not call one year less than one year', () => { expect(riskOf({ coupon: 0.05, years: 1 }, 0.05).steps[0].say).not.toMatch(/1 year, which is less than 1 year/); });

  // Right: 6.597%. The buyer pays $111.00 with the interest earned so far, and gets $8 at 0.5, 1.5 and 2.5 years and $108 at 3 years. The engine counts coupon days back from the call, and says 6.601%.
  it.fails('yields to a call that is not on a coupon day', () => {
    const flows = flowsOf(0.08, 7.5, 1, 3, 104); expect(yieldsOf({ coupon: 0.08, years: 7.5, calls: [{ year: 3, price: 104 }] }, 107).toCalls[0].yield).toBeCloseTo(yieldOf(111, 1, flows), 5);
  });
  // Right: the payments together are worth $111.00, the price and the interest earned so far.
  it.fails('says which price the payments add up to', () => { expect(words(yieldsOf({ coupon: 0.08, years: 7.5 }, 107).steps, 'Yield to maturity')).toMatch(/\$111\.00/); });
  // Right: 7%. It answers "No yield gives that price." for bonds without coupons, counted monthly, from about 26 years on.
  it.fails('finds the yield of a long bond with no coupon that is counted monthly', () => { const b: Bond = { coupon: 0, years: 30, perYear: 12 }; expect(yieldAt(b, priceAt(b, 0.07))).toBeCloseTo(0.07, 6); });
});

// ================================================================================================ rates

describe('R13 rates', () => {
  it('reads forwards that leave a saver with the same money either way, on 300 curves', () => {
    const r = rnd(31);
    for (let i = 0; i < 300; i++) {
      const curve = [0.25, 0.5, 1, 2, 3, 5, 7, 10, 20, 30].filter(() => r() < 0.5).map((years) => ({ years, yield: 0.01 + Math.round(r() * 60) / 1000 })); if (curve.length < 2) continue;
      const c = readCurve(curve), at = JSON.stringify(curve); near(c.slope, curve[curve.length - 1].yield - curve[0].yield, at); expect(c.forwards.length).toBe(curve.length - 1);
      c.forwards.forEach((f, k) => { const a = curve[k], b = curve[k + 1], want = (1 + b.yield) ** b.years, have = (1 + a.yield) ** a.years; near(f.rate, zeroOf((x) => want - have * (1 + x) ** (b.years - a.years), -0.9, 9), at); });
      const x = r() * 35; let mine = curve[0].yield; if (x > curve[curve.length - 1].years) mine = curve[curve.length - 1].yield; else for (let k = 1; k < curve.length; k++) if (x >= curve[k - 1].years && x <= curve[k].years) mine = curve[k - 1].yield + ((curve[k].yield - curve[k - 1].yield) * (x - curve[k - 1].years)) / (curve[k].years - curve[k - 1].years);
      near(yieldFor(curve, x), mine, at);
    }
  });

  it('bills loans, prices buyers and settles swaps, 200 of each', () => {
    const r = rnd(37), pick = picker(r);
    for (let i = 0; i < 200; i++) {
      const floating = 50 * Math.floor(1 + r() * 20), margin = Math.round(r() * 60) / 1000, fixed = 50 * Math.floor(r() * 8), fixedRate = 0.03 + Math.round(r() * 60) / 1000, floor = pick([undefined, 0, 0.01, 0.03]), ebitda = Math.round(50 + r() * 300), bases = Array.from({ length: 1 + Math.floor(r() * 4) }, () => Math.round(r() * 80) / 1000);
      const q = rateChange({ floating, margin, fixed, fixedRate, ebitda, ...(floor === undefined ? {} : { floor }) }, bases), at = JSON.stringify({ floating, margin, fixed, fixedRate, floor, bases }); let first = 0;
      bases.forEach((base, k) => { let total = fixed * fixedRate; for (let quarter = 0; quarter < 4; quarter++) total += (floating * ((floor !== undefined && base < floor ? floor : base) + margin)) / 4; if (!k) first = total; near(q.rows[k].total, total, at); near(q.rows[k].change, total - first, at); near(q.rows[k].coverage, ebitda / total, at); });
      const coverage = pick([1.5, 2, 2.5, 3]), equity = Math.round(r() * 500), rate = 0.04 + r() * 0.08, b = buyerPrice({ ebitda, coverage, equity, rates: [rate] }).rows[0], debt = zeroOf((d) => ebitda / (d * rate) - coverage, 1, 1e6); near(b.debt, debt, at); near(b.price, debt + equity, at); near(b.multiple, (debt + equity) / ebitda, at);
      const notional = 100 * (1 + Math.floor(r() * 9)), pays = 0.02 + r() * 0.05, s = swapFlows({ notional, fixed: pays, bases, margin }); near(s.allIn, pays + margin, at); s.rows.forEach((x, k) => { near(x.settles, notional * bases[k] - notional * pays, at); near(x.total, notional * (pays + margin), at); });
      const now = 0.01 + r() * 0.08, years = 1 + Math.floor(r() * 12); let gets = 0, gives = 0, one = 1; for (let t = 0; t < years; t++) { one /= 1 + now; gets += notional * now * one; gives += notional * pays * one; } near(swapValue({ notional, fixed: pays, now, years }).value, gets - gives, at);
    }
  });

  // Right: $0m. The floor is 2% and the base rate 1%, so one more point only brings it up to the floor. Its own row for 1.5% shows a change of 0.
  it.fails('counts the floor in what one point more costs', () => { expect(rateChange({ floating: 400, margin: 0.03, floor: 0.02 }, [0.01, 0.015]).perPoint).toBeCloseTo(0, 9); });
  // Right: null. With a floor of 4% and a margin of 3% the loan never costs less than 7%, so it never costs the same as 6%. The engine says 3%.
  it.fails('has no even rate below the floor', () => { expect(rateChange({ floating: 400, margin: 0.03, floor: 0.04, fixed: 200, fixedRate: 0.06 }, [0.03]).even).toBeNull(); });
  // Right: this curve has a hump. Five years pays 1.5 points more than one year and 1.4 more than ten, so long loans do not all "pay about the same as short ones".
  it.fails('does not call a hump flat', () => { expect(readCurve([{ years: 1, yield: 0.04 }, { years: 5, yield: 0.055 }, { years: 10, yield: 0.041 }]).say).not.toMatch(/curve is flat/); });
});

// ================================================================================================ ratios

describe('R13 ratios', () => {
  it('gives every ratio, a bad year and the break-even of 600 borrowers', () => {
    const r = rnd(41), pick = picker(r);
    for (let i = 0; i < 600; i++) {
      const b = borrower(r), y = year(b), q = ratiosOf(b), at = JSON.stringify(b);
      near(q.leverage, b.debt / b.ebitda, at); near(q.senior, (b.senior ?? b.debt) / b.ebitda, at); near(q.net, (b.debt - (b.cash ?? 0)) / b.ebitda, at); near(q.coverage, b.ebitda / y.interest, at); near(q.afterCapex, (b.ebitda - y.capex) / y.interest, at); near(q.fixedCharge, (b.ebitda - y.capex - y.tax) / (y.interest + y.repay), at);
      near(q.freeCash, y.cash, at); near(q.freeCashToDebt, y.cash / b.debt, at); near(q.yearsToRepay, y.cash > 1e-9 ? b.debt / y.cash : null, at); near(q.toValue, b.value ? b.debt / b.value : null, at);
      const fall = pick([0, 0.1, 0.2, 0.5]), s = stress(b, fall), bad = year({ ...b, ebitda: b.ebitda * (1 - fall) }); near(s.after.freeCash, bad.cash, at); near(s.cashFall, y.cash > 1e-9 ? 1 - bad.cash / y.cash : null, at, 1e-5);
      near(year({ ...b, ebitda: breakEven(b).ebitda }).cash, 0, at);
    }
  });

  it('gives covenants that just hold when the lowest EBITDA or the room to borrow is put back in', () => {
    const r = rnd(43), pick = picker(r);
    for (let i = 0; i < 500; i++) {
      const b = borrower(r), y = year(b), at = JSON.stringify(b), limits: Limit[] = [{ kind: 'leverage', limit: pick([2, 3, 4.5]) }, { kind: 'senior', limit: pick([1.5, 2.5, 3]) }, { kind: 'coverage', limit: pick([1.5, 2, 3]) }], ratio = (k: Limit['kind'], ebitda: number, more = 0): number => (k === 'leverage' ? (b.debt + more) / ebitda : k === 'senior' ? ((b.senior ?? b.debt) + more) / ebitda : ebitda / y.interest);
      testCovenants(b, limits).forEach((t, k) => { const { kind, limit } = limits[k], now = ratio(kind, b.ebitda); expect(t.ok, at).toBe(kind === 'coverage' ? now >= limit - 1e-12 : now <= limit + 1e-12); if (t.lowest > 0) near(ratio(kind, t.lowest), limit, at); near(t.headroom, 1 - t.lowest / b.ebitda, at); if (t.room !== null) near(ratio(kind, b.ebitda, t.room), limit, at); });
    }
  });

  it('gives a debt that meets each lender rule exactly, 200 cases', () => {
    const r = rnd(47), pick = picker(r);
    for (let i = 0; i < 200; i++) {
      const ebitda = 40 + Math.round(r() * 200), capex = Math.round(r() * 15), rate = 0.05 + r() * 0.07, coverage = pick([2, 2.5, 3]), leverage = pick([3, 4, 5]), cash = Math.round(5 + r() * 60), years = pick([5, 7, 8]), afterCapex = r() < 0.5, c = debtCapacity({ ebitda, capex, rate, coverage, afterCapex, leverage, repay: { cash, years } }), at = JSON.stringify({ ebitda, capex, rate, coverage, leverage, cash, years });
      const [a, l, p] = c.limits; near((ebitda - (afterCapex ? capex : 0)) / (a.debt * rate), coverage, at); near(l.debt / ebitda, leverage, at); let owed = p.debt; for (let k = 0; k < years; k++) owed = owed * (1 + rate) - cash; near(owed, 0, at, 1e-5); near(c.most, Math.min(a.debt, l.debt, p.debt), at);
    }
  });

  it('never gives a weaker borrower a better grade, and cuts investment grade at BBB-', () => {
    const r = rnd(53);
    for (let i = 0; i < 500; i++) {
      const b = borrower(r), place = (x: Borrower): number => GRADES.indexOf(scorecard(x).grade), now = place(b), at = JSON.stringify(b);
      expect(place({ ...b, debt: b.debt * 1.3, senior: b.senior }), at).toBeGreaterThanOrEqual(now); expect(place({ ...b, rate: (b.rate ?? 0) * 1.4 }), at).toBeGreaterThanOrEqual(now); expect(place({ ...b, capex: (b.capex ?? 0) + 10, depreciation: b.depreciation ?? b.capex ?? 0 }), at).toBeGreaterThanOrEqual(now);
    }
    expect(GRADES.filter(isInvestmentGrade)).toEqual(['AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-']);
  });

  // Right: EBITDA can fall by 20.7%, to $79.33m, because tax falls with it. The engine holds tax still and says "EBITDA can fall by 15.5%, to $84.5m, before the promise is broken", but at $84.5m its own ratio is 1.342x.
  it.fails('finds the fixed charge headroom that breaks the promise when it is put back in', () => {
    const b: Borrower = { ebitda: 100, debt: 400, rate: 0.08, capex: 20, repayments: 10 }, [t] = testCovenants(b, [{ kind: 'fixedCharge', limit: 1.25 }]);
    expect(ratiosOf({ ...b, ebitda: t.lowest }).fixedCharge).toBeCloseTo(1.25, 4);
  });
  // Right: a company with no interest and nothing to repay cannot break a promise about covering them. The engine says "The promise is broken. It takes $60m of EBITDA, and the company has $50m."
  it.fails('does not break a fixed charge promise when there is no charge', () => { expect(testCovenants({ ebitda: 50, debt: 0, interest: 0, capex: 60 }, [{ kind: 'fixedCharge', limit: 2 }])[0].ok).toBe(true); });
  // Right: refuse a fall in percent when there is no EBITDA to fall, or make the loss bigger. The engine turns a loss of $10m into one of $8m, and the company burns less cash in its bad year.
  it.fails('does not make a loss smaller in a bad year', () => {
    const b: Borrower = { ebitda: -10, debt: 100, rate: 0.08, capex: 5 }; let worse = true; try { const s = stress(b, 0.2); worse = s.after.freeCash <= s.before.freeCash; } catch { worse = true; } expect(worse).toBe(true);
  });
  // Right: tax was given as $10m and stays there, so nothing falls but EBITDA. The page says "Only tax falls, to $10m." With `tax: 0` it says "there is no profit to tax" next to a profit of $28m.
  it.fails('does not say that tax falls when it is held still', () => { expect(words(stress({ ebitda: 100, debt: 400, rate: 0.08, tax: 10, capex: 20 }, 0.2).steps, 'Free cash flow')).not.toMatch(/Only tax falls, to \$10m/); });
  it.fails('does not say that there is no profit when tax was given as zero', () => { expect(words(stress({ ebitda: 100, debt: 400, rate: 0.08, tax: 0, capex: 20 }, 0.2).steps, 'Free cash flow')).not.toMatch(/no profit to tax/); });
  // Right: a loan that costs nothing is easier to carry than one that costs 1%. The engine gives BB with no interest and AA- with $1m of it.
  it.fails('does not mark a company down because its debt costs nothing', () => { const at = (interest: number): number => GRADES.indexOf(scorecard({ ebitda: 100, debt: 100, interest }).grade); expect(at(0)).toBeLessThanOrEqual(at(1)); });
  // Right: there is no multiple of an EBITDA of zero. It says "or ∞x EBITDA".
  it.fails('prints no endless multiple', () => { expect(debtCapacity({ ebitda: 0, rate: 0.08, repay: { cash: 10, years: 5 } }).say).not.toMatch(/∞|Infinity/); });
});

// ================================================================================================ who gets what

const BASE: readonly Claim[] = [{ id: 'loan', kind: 'secured', owed: 200 }, { id: 'bonds', kind: 'senior', owed: 300 }, { id: 'junior', kind: 'subordinated', owed: 100 }];
const LAND: readonly Claim[] = [{ id: 'land', name: 'Mortgage lender', kind: 'secured', owed: 200, collateral: 120 }, { id: 'trade', kind: 'unsecured', owed: 240 }];
const row = <T extends { id: string }>(rows: readonly T[], id: string): T => { const found = rows.find((x) => x.id === id); if (!found) throw new Error(`no row for ${id}`); return found; };

describe('R13 waterfall', () => {
  it('shares out 800 values as thin slices do', () => {
    const r = rnd(21), pick = picker(r), order: ClaimKind[] = ['dip', 'secured', 'secondLien', 'admin', 'senior', 'unsecured', 'subordinated', 'preferred'];
    for (let i = 0; i < 800; i++) {
      const ranked = r() < 0.5, claims: Claim[] = []; let rank = 0;
      for (const kind of order) if (r() < 0.55) { rank++; for (let j = 0; j < (ranked && r() < 0.3 ? 2 : 1); j++) claims.push({ id: `c${claims.length}`, kind, owed: 10 * (1 + Math.floor(r() * 40)), ...(ranked ? { rank } : {}) }); }
      if (!claims.length) continue;
      let total = 0; for (const c of claims) total += c.owed;
      const value = pick([0, total, total * r(), total * r(), total * 1.3]); let room = value;
      if (ranked && r() < 0.5) claims.sort(() => r() - 0.5); // with ranks, the order of the list is free
      else if (r() < 0.5) for (const c of claims) if (c.kind === 'secured') { c.collateral = Math.round(Math.min(room, c.owed * r() * 1.2)); room -= c.collateral; }
      const got = shareOut(claims, value), mine = pay(claims, value), w = waterfall(claims, value), at = JSON.stringify({ value, claims }); let sum = 0;
      for (const id of Object.keys(mine)) { expect(Math.abs(got[id] - mine[id]), `${at} ${id} engine ${got[id]} mine ${mine[id]}`).toBeLessThanOrEqual(Math.max(0.02, value / 500)); near(row(w.rows, id).paid, got[id], at); sum += got[id]; }
      near(sum, value, at);
    }
  });

  it('draws recovery curves and turning points of claims without collateral', () => {
    const c = recoveryCurve(BASE, 700, 15);
    c.values.forEach((v, k) => { const mine = pay(BASE, v); for (const s of c.series) expect(Math.abs(s.paid[k] - mine[s.id])).toBeLessThan(0.5); });
    expect(c.turns.map((t) => [t.id, t.from, t.whole])).toEqual([['loan', 0, 200], ['bonds', 200, 500], ['junior', 500, 600], ['common', 600, 600]]);
  });

  it('hands out debt and stock down the line when every claim has a place of its own and is listed in order', () => {
    const r = rnd(77);
    for (let i = 0; i < 400; i++) {
      const claims: Claim[] = (['secured', 'senior', 'unsecured', 'subordinated'] as const).slice(0, 2 + Math.floor(r() * 3)).map((kind, k) => ({ id: `c${k}`, kind, owed: 20 + Math.floor(r() * 300) })); let total = 0; for (const c of claims) total += c.owed;
      const value = total * (0.2 + r()), newDebt = value * r() * 0.8, p = planOf({ value, claims, newDebt }), at = JSON.stringify({ value, newDebt, claims }); let debt = newDebt, stock = value - newDebt; const equity = stock;
      for (const c of claims) { const d = Math.min(debt, c.owed), s = Math.min(stock, c.owed - d); debt -= d; stock -= s; near(row(p.rows, c.id).debt, d, at); near(row(p.rows, c.id).share, s / equity, at); }
      near(row(p.rows, 'common').share, stock / equity, at);
    }
  });

  it('sets a sale of the pieces next to the running business, class by class', () => {
    const r = rnd(91);
    for (let i = 0; i < 200; i++) {
      const pieces = [{ name: 'Stock', book: 50 + r() * 300, brings: r() }, { name: 'Machines', book: 50 + r() * 300, brings: r() }], costs = r() * 0.15, running = 100 + r() * 600, caseCosts = r() * 40, t = sevenOrEleven({ claims: BASE, pieces, costs, running, caseCosts }); let cash = 0; for (const p of pieces) cash += p.book * p.brings;
      const seven = pay(BASE, cash * (1 - costs)), eleven = pay(BASE, running - caseCosts); near(t.gross, cash, 'gross');
      for (const x of t.rows) { expect(Math.abs(x.pieces - seven[x.id])).toBeLessThan(0.5); expect(Math.abs(x.running - eleven[x.id])).toBeLessThan(0.5); }
    }
  });

  // Right: 100 and 0. A claim without a rank comes after the one listed before it. The engine gives it its place in the list, counted from zero (here 1), which is the rank the first lien was given.
  it.fails('puts a claim without a rank after the one before it, also when that one has a rank', () => {
    const got = shareOut([{ id: 'first', kind: 'secured', owed: 100, rank: 1 }, { id: 'second', kind: 'secondLien', owed: 100 }], 100); expect([got.first, got.second]).toEqual([100, 0]);
  });
  it.fails('does not pay a junior claim first because the others have high ranks', () => {
    expect(shareOut([{ id: 'a', kind: 'secured', owed: 100, rank: 10 }, { id: 'b', kind: 'unsecured', owed: 100, rank: 20 }, { id: 'c', kind: 'subordinated', owed: 100 }], 100).a).toBeCloseTo(100, 9);
  });

  // Right: 50 and 100. The rest of the loan waits behind the second lien, just before the junior bonds. The engine puts it half a rank before them, which is 1.4 here and ahead of the second lien.
  it.fails('keeps a shortfall behind a second lien when ranks lie close together', () => {
    const at = (second: number, junior: number) => shareOut([{ id: 'loan', kind: 'secured', owed: 100, collateral: 50, rank: 1 }, { id: 'second', kind: 'secondLien', owed: 100, rank: second }, { id: 'junior', kind: 'subordinated', owed: 100, rank: junior }], 150);
    expect(at(2, 3).second).toBeCloseTo(100, 9); expect(at(1.5, 1.9)).toEqual(at(2, 3));
  });
  // Right: the ranks are the same, so the answer is too. Listed loan, bonds, trade the bonds get $66.67m. Listed trade, bonds, loan they get $100m.
  it.fails('does not move a shortfall when the same ranks are listed in another order', () => {
    const loan: Claim = { id: 'loan', kind: 'secured', owed: 100, collateral: 50, rank: 1 }, bonds: Claim = { id: 'bonds', kind: 'senior', owed: 100, rank: 2 }, trade: Claim = { id: 'trade', kind: 'unsecured', owed: 100, rank: 3 };
    expect(shareOut([trade, bonds, loan], 150).bonds).toBeCloseTo(shareOut([loan, bonds, trade], 150).bonds, 9);
  });

  // Right: `land`. The lender gets 60% of what it is owed and nobody else gets anything. The engine says null, and "The value is used up exactly where one claim ends". The plan on the same input says that the lender owns 100%.
  it.fails('names the lender whose assets take the whole value as the place where it runs out', () => { for (const value of [60, 100, 120]) expect(waterfall(LAND, value).fulcrum, String(value)).toBe('land'); });
  // Right: the lender is whole at 440, together with trade, and trade starts at 120. The engine says 200, and 200 to 440. Its own series has the lender at 165 when the value is 300.
  it.fails('finds the turning points of a lender whose assets fall short', () => {
    const c = recoveryCurve(LAND, 500, 11), land = row(c.turns, 'land'), trade = row(c.turns, 'trade'); expect(shareOut(LAND, 300).land).toBeCloseTo(165, 9); expect([land.whole, trade.from]).toEqual([440, 120]);
  });
  // Right: it is owed $200m and gets $160m in all. $120m is what its assets cover.
  it.fails('does not say that a lender whose assets fall short is owed what they cover', () => {
    const w = waterfall([{ id: 'costs', kind: 'admin', owed: 10 }, ...LAND], 290); expect(row(w.rows, 'land').paid).toBeCloseTo(160, 9); expect(w.steps.map((s) => s.say).join(' ')).not.toMatch(/owed \$120m and get all of it/);
  });
  // Right: at 600 every creditor is paid in full and nothing is left over.
  it.fails('does not say that creditors are short when they are paid to the dollar', () => { const w = waterfall(BASE, 600); for (const c of BASE) expect(row(w.rows, c.id).recovery).toBe(1); expect(row(w.rows, 'common').why).not.toMatch(/Creditors are not paid in full/); });
  // Right: a plan has to pay the costs of the case in full, in cash, unless they agree to less. If the value does not cover them there is no plan, and nobody "ends up owning most of it".
  it.fails('does not make the lawyers the owners', () => { const w = waterfall([{ id: 'costs', kind: 'admin', owed: 20 }, ...BASE], 10); expect(w.fulcrum).toBe('costs'); expect(w.say).not.toMatch(/owning most of it/); });

  // Right: the loan is first in line, so it takes all $150m of the new debt and 20% of the stock, and the bondholders own 80%. The engine follows the list, gives the debt to the bonds, and names the lenders as owners.
  it.fails('hands out new debt down the line and not down the list', () => {
    const p = planOf({ value: 400, newDebt: 150, claims: [{ id: 'bonds', kind: 'senior', owed: 300, rank: 2 }, { id: 'loan', kind: 'secured', owed: 200, rank: 1 }] }); expect(row(p.rows, 'loan').debt).toBeCloseTo(150, 9); expect(p.owner).toBe('bonds');
  });
  // Right: two claims of the same size in the same place get the same. The engine gives all of the cash to the one listed first, and 75% of the company to the other.
  it.fails('treats two claims in the same place alike', () => {
    const p = planOf({ value: 150, newDebt: 0, cash: 50, claims: [{ id: 'a', kind: 'senior', owed: 100, rank: 1 }, { id: 'b', kind: 'senior', owed: 100, rank: 1 }] }); expect(row(p.rows, 'a').share).toBeCloseTo(row(p.rows, 'b').share, 9);
  });
  // Right: at 700 there is enough for the managers' $55m and for every creditor, so all of them are whole and the old owners keep $45m. The engine takes the shares from everybody alike: bonds and junior bonds end at 90% while old stock keeps $90m.
  it.fails('takes the shares for managers from the owners before any creditor', () => { const p = planOf({ value: 700, newDebt: 150, management: 0.1, claims: BASE }); for (const c of BASE) expect(row(p.rows, c.id).total, c.id).toBeCloseTo(c.owed, 6); });
  // Right: the bondholders give it. The loan ahead of them stays whole. The engine takes 5% of the lenders' stock as well, so they end at 98.75%.
  it.fails('takes a gift from the class that gives it, and leaves the one ahead whole', () => { expect(row(planOf({ value: 400, newDebt: 150, gift: { to: 'junior', share: 0.05 }, claims: BASE }).rows, 'loan').recovery).toBeCloseTo(1, 9); });
  // Right: refuse it, or leave the stock where it was. The engine lets 5% of the company vanish.
  it.fails('does not lose stock on a gift to somebody who is not there', () => {
    let share = 0; try { for (const x of planOf({ value: 400, newDebt: 150, gift: { to: 'nobody', share: 0.05 }, claims: BASE }).rows) share += x.share; } catch { share = 1; } expect(share).toBeCloseTo(1, 9);
  });

  // Right: the pieces bring $198m after costs and the running business $140m, so it is worth less alive. The same page says so in its last line.
  it.fails('does not say that the business is worth more alive when it is not', () => {
    const t = sevenOrEleven({ claims: BASE, pieces: [{ name: 'Inventory', book: 200, brings: 0.5 }, { name: 'Machines', book: 300, brings: 0.4 }], costs: 0.1, running: 150, caseCosts: 10 }); expect(t.say).toMatch(/no case for keeping it running/); expect(words(t.steps, 'Kept running')).not.toMatch(/worth more alive/);
  });
  // Right: creditors are whole both ways, so all of the $300m goes to the shareholders. The page says "worth $300m more to the creditors as a group. Common stock gain from it."
  it.fails('does not credit the creditors with what goes to the shareholders', () => { expect(sevenOrEleven({ claims: BASE, pieces: [{ name: 'Land', book: 900, brings: 1 }], costs: 0, running: 1200 }).say).not.toMatch(/\$300m more to the creditors/); });
});

// ================================================================================================ selling and buying back shares

describe('R13 equity', () => {
  it('prices 300 IPOs, share by share', () => {
    const r = rnd(61), pick = picker(r);
    for (let i = 0; i < 300; i++) {
      const existing = 20 + Math.round(r() * 200), primary = pick([5, 10, 25]), secondary = pick([0, 5, 10]), price = 5 + Math.round(r() * 60), spread = pick([0, 0.035, 0.07]), close = 3 + Math.round(r() * 90), worth = 5 + Math.round(r() * 90), o = ipo({ existing, primary, secondary, price, spread, close, worth }), at = JSON.stringify({ existing, primary, secondary, price, spread, close });
      near(o.preMoney, existing * price, at); near(o.postMoney, (existing + primary) * price, at); near(o.toCompany, primary * price, at); near(o.toSellers, secondary * price, at); near(o.netToCompany, primary * price * (1 - spread), at); near(o.spread, (primary + secondary) * price * spread, at); near(o.newHolders, (primary + secondary) / (existing + primary), at);
      near(o.leftOnTable, (primary + secondary) * close - (primary + secondary) * price, at); near(o.jump, close / price - 1, at); near(o.sharesNeeded, o.raised / close, at); near(o.discount, 1 - price / worth, at);
    }
    expect(ipoRange({ existing: 80, primary: 20 }, 18, 22).map((x) => [x.price, x.result.raised])).toEqual([[18, 360], [20, 400], [22, 440]]);
  });

  it('covers what the banks owe from the cheaper place, 300 cases', () => {
    const r = rnd(67), pick = picker(r);
    for (let i = 0; i < 300; i++) {
      const base = pick([10, 20, 40]), price = 10 + Math.round(r() * 40), later = 5 + Math.round(r() * 60), size = pick([0, 0.1, 0.15]), beyond = pick([0, 0.5, 1]), g = greenshoe({ base, price, later, size, beyond }), at = JSON.stringify({ base, price, later, size, beyond }); let need = base * size + beyond, spent = 0, fromCompany = 0;
      const sale = need * price, take = later > price ? Math.min(need, base * size) : 0; fromCompany = take; need -= take; spent = take * price + need * later; near(g.fromCompany, fromCompany, at); near(g.fromMarket, need, at); near(g.raised, (base + fromCompany) * price, at); near(g.banks, sale - spent, at);
    }
  });

  it('keeps holders as well off as cash and shares say, in follow-ons, rights and buybacks, 300 of each', () => {
    const r = rnd(71), pick = picker(r);
    for (let i = 0; i < 300; i++) {
      const existing = 20 + Math.round(r() * 200), price = 10 + Math.round(r() * 60), newShares = 1 + Math.round(r() * 40), discount = Math.round(r() * 15) / 100, netIncome = 5 + Math.round(r() * 300), f = followOn({ existing, price, newShares, discount, netIncome }), at = JSON.stringify({ existing, price, newShares, discount, netIncome }), cash = newShares * price * (1 - discount);
      near(f.fair * (existing + newShares), existing * price + cash, at); near(f.cost, price - f.fair, at); near(f.kept, existing / (existing + newShares), at); near((netIncome + (f.eps?.needed ?? NaN)) / (existing + newShares), netIncome / existing, at);
      const give = pick([1, 2, 3]), per = pick([1, 2, 4, 5, 10]), low = Math.max(1, Math.round(price * (0.3 + r() * 0.7))), q = rightsOffering({ existing, price, give, for: per, at: low }), worth = (per * price + give * low) / (per + give); near(q.exRights, worth, at); near(q.newShares, (existing * give) / per, at); near(q.perNewShare, worth - low, at); near(q.perOldShare * per, q.perNewShare * give, at); near(q.holder.use, price, at); near(q.holder.sell, price, at); near(q.holder.nothing, worth, at);
      const average = price * (0.7 + r() * 0.6), upfront = pick([0.7, 0.8, 1]), a = acceleratedBuyback({ amount: existing * price * 0.2, price, average, discount: 0.5, upfront, existing, netIncome }), all = (existing * price * 0.2) / (average - 0.5); near(a.total, all, at); near(a.first, (existing * 0.2) * upfront, at); near(a.last, all - existing * 0.2 * upfront, at); near(a.eps?.after ?? NaN, netIncome / (existing - all), at);
    }
  });

  it('values 300 convertibles at the end and today', () => {
    const r = rnd(73), pick = picker(r);
    for (let i = 0; i < 300; i++) {
      const stock = 10 + Math.round(r() * 80), amount = pick([100, 200, 500]), coupon = Math.round(r() * 40) / 1000, years = pick([3, 5, 7]), perYear = pick([1, 2]), straight = 0.04 + Math.round(r() * 60) / 1000, conversionPrice = Math.round(stock * (1 + r() * 0.6) * 10) / 10, trades = 900 + Math.round(r() * 500), c = convertibleBond({ amount, coupon, years, perYear, straight, stock, conversionPrice, trades }), at = JSON.stringify({ stock, amount, coupon, years, perYear, straight, conversionPrice, trades });
      const each = 1000 / conversionPrice, floor = 10 * fullOf(straight, perYear, flowsOf(coupon, years, perYear)); near(c.shares * conversionPrice, amount, at); near(c.parity, each * stock, at); near(c.floor, floor, at); near(c.least, Math.max(floor, each * stock), at); near(c.overParity, trades / (each * stock) - 1, at); near(c.overFloor, trades / floor - 1, at); near(c.premium, conversionPrice / stock - 1, at); near(c.saved, amount * straight - amount * coupon, at);
      const later = 5 + r() * 150, e = c.atEnd(later), given = Math.max(0, c.shares * later - amount); near(e.holder, Math.max(1000, each * later), at); near(e.given, given, at); near(c.shares * c.even - amount, c.saved * years, at); expect(e.better, at).toBe(c.saved * years >= given);
    }
  });

  // Right: the option price is the IPO price less the banks' part, so they earn that part on these shares too. For 3m shares at $20 and 7% it is $4.2m. "Nothing is made on the extra shares" needs "beyond their usual part".
  it.fails('does not say that the banks make nothing on the extra shares', () => { expect(words(greenshoe({ base: 20, price: 20, later: 25 }).steps, 'The banks make')).not.toMatch(/nothing is made on the extra shares\.$/); });
  // Right: at the IPO price they sold and bought at the same price. "They sold high and bought back lower. 3m * ($20.00 - $20.00) = $0m" is not true.
  it.fails('does not say that the banks bought back lower when the stock is at the price', () => { expect(words(greenshoe({ base: 20, price: 20, later: 20 }).steps, 'The banks make')).not.toMatch(/bought back lower/); });
  // Right: with `size: 0` there is no option and there are no extra shares.
  it.fails('does not use an option that is not there', () => { const g = greenshoe({ base: 20, price: 20, later: 25, size: 0 }); expect(g.fromCompany).toBe(0); expect(words(g.steps, 'Taken from the company')).not.toMatch(/worth using/); });
  // Right: the shares are worth as much as a bond that trades at $1,100 once the stock is up 43%. 30% is how far it has to rise to reach the conversion price.
  it.fails('does not call the way to the conversion price the way to the price of the bond', () => {
    const c = convertibleBond({ amount: 200, coupon: 0.02, years: 5, straight: 0.07, stock: 40, conversionPrice: 52, trades: 1100 }); expect((c.ratio * 40 * (1 + c.premium)) / 1100).toBeLessThan(0.95); expect(words(c.steps, 'Conversion premium')).not.toMatch(/worth as much as the bond/);
  });
  // Right: the loss for each share gets smaller. `change` says -9.1%, which reads as a fall.
  it.fails('does not show a smaller loss a share as a fall', () => { const f = followOn({ existing: 100, price: 20, newShares: 10, netIncome: -50 }); expect(f.eps?.after ?? 0).toBeGreaterThan(f.eps?.before ?? 0); expect(f.eps?.change ?? 0).toBeGreaterThan(0); });
});
