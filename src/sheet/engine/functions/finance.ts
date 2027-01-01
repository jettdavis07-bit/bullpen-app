/** Loans, returns, depreciation and bonds. Money coming in is plus and money going out is minus, all the way through. */
import { addMonths, dateOf, dayNumber, daysInMonth, isMonthEnd, LAST_DAY } from '../dates';
import type { Operand } from '../operand';
import type { Err, Value } from '../types';
import { DIV0, finite, isErr, NUM, power, VALUE } from '../values';
import { days30, days360 } from './dates';
import { fn, type Fn } from './define';
import { numbersIn, valuesIn, withNumbers } from './gather';
import { roundAt } from './math';

/** (1 + r)^n - 1, without losing digits when r is tiny. */
const growthLess1 = (r: number, n: number): number => (r > -1 ? Math.expm1(n * Math.log1p(r)) : (1 + r) ** n - 1);
/** What 1 paid every period grows to. With no interest it is just the number of payments. */
const annuity = (r: number, n: number, early: number): number => (r === 0 ? n : (1 + r * early) * (growthLess1(r, n) / r));

const futureValue = (r: number, n: number, pmt: number, pv: number, early: number): number => -(pv * (1 + growthLess1(r, n)) + pmt * annuity(r, n, early));
const payment = (r: number, n: number, pv: number, fv: number, early: number): number => -(pv * (1 + growthLess1(r, n)) + fv) / annuity(r, n, early);
const atStart = (type: number): number => (type ? 1 : 0);

/** The interest part of one payment. Paid at the start of the period, the first one has none. */
function interestIn(r: number, period: number, n: number, pv: number, fv: number, early: number): number {
  const pmt = payment(r, n, pv, fv, early);
  if (early) return period === 1 ? 0 : (futureValue(r, period - 2, pmt, pv, 1) - pmt) * r;
  return futureValue(r, period - 1, pmt, pv, 0) * r;
}

function periods(r: number, pmt: number, pv: number, fv: number, early: number): number | Err {
  if (r === 0) return pmt === 0 ? NUM : -(pv + fv) / pmt;
  const p = pmt * (1 + r * early), ratio = (p - fv * r) / (p + pv * r);
  return ratio > 0 && r > -1 ? finite(Math.log(ratio) / Math.log1p(r)) : NUM;
}

/**
 * The rate at which `f` is zero, looking near `guess` first and then further and further away on both sides.
 * Rates of -100% and below make no sense and are never tried.
 */
export function solveRate(f: (r: number) => number, guess: number): number | Err {
  let r = guess;
  for (let i = 0; i < 40 && r > -1; i++) {
    const y = f(r), h = 1e-6 * Math.max(1, Math.abs(r)), slope = (f(r + h) - f(r - h)) / (2 * h);
    if (y === 0) return r;
    if (!Number.isFinite(y) || !Number.isFinite(slope) || slope === 0) break;
    const next = r - y / slope;
    if (Math.abs(next - r) <= 1e-14 * Math.max(1, Math.abs(next))) return next > -1 ? next : NUM;
    r = next;
  }
  // Steps in the size of 1 + rate, so that the search covers -99.99% up to a million percent evenly.
  const from = Math.log(1 + Math.max(guess, -0.9999)), at = (k: number) => Math.exp(from + k * 0.02) - 1;
  for (let k = 0; k < 900; k++) {
    for (const [a, b] of [[at(k), at(k + 1)], [at(-k - 1), at(-k)]]) {
      const fa = f(a), fb = f(b);
      if (fa === 0) return a;
      if (Number.isFinite(fa) && Number.isFinite(fb) && fa * fb < 0) return halve(f, a, b, fa);
    }
  }
  return NUM;
}
function halve(f: (r: number) => number, a: number, b: number, fa: number): number {
  let low = a, high = b, atLow = fa;
  for (let i = 0; i < 200; i++) {
    const m = (low + high) / 2, y = f(m);
    if (y === 0 || m === low || m === high) return m;
    if (y * atLow > 0) { low = m; atLow = y; } else high = m;
  }
  return (low + high) / 2;
}

const mixed = (vs: readonly number[]): boolean => vs.some((v) => v > 0) && vs.some((v) => v < 0);
const presentValue = (r: number, vs: readonly number[]): number => { let s = 0, f = 1; for (const v of vs) { s += v * f; f /= 1 + r; } return s; };

/** Payments with dates. Both lists have to be the same length and hold nothing but numbers, and nothing may come before the first date. */
function dated(values: Operand, dates: Operand): { amounts: number[]; years: number[] } | Err {
  const amounts = numbersIn(values), days = numbersIn(dates);
  if (isErr(amounts)) return amounts;
  if (isErr(days)) return days;
  const dateCells = valuesIn(dates);
  // Range coercion skips text. Check the original cells before pairing cash flows with dates.
  if (dateCells.some(v => typeof v === 'string' && v.trim() !== '')) return VALUE;
  if (amounts.length !== days.length || valuesIn(values).length !== dateCells.length || !days.length) return NUM;
  const whole = days.map(Math.floor);
  if (whole.some((d) => d < 0 || d > LAST_DAY)) return VALUE;
  if (whole.some((d) => d < whole[0])) return NUM;
  return { amounts, years: whole.map((d) => (d - whole[0]) / 365) };
}
const datedValue = (r: number, p: { amounts: number[]; years: number[] }): number => p.amounts.reduce((s, v, i) => s + v / (1 + r) ** p.years[i], 0);

// ---------------------------------------------------------------------------------------------- depreciation

/** Excel's DB rounds the yearly rate to three decimals, and gives a first year with fewer months a part of a year at both ends. */
function fixedDeclining(cost: number, salvage: number, life: number, period: number, months: number): number | Err {
  if (cost < 0 || salvage < 0 || life <= 0 || period <= 0 || months < 1 || months > 12 || period > life + (months < 12 ? 1 : 0)) return NUM;
  if (cost === 0) return 0;
  const rate = roundAt(1 - (salvage / cost) ** (1 / life), 3, 'near');
  let written = (cost * rate * months) / 12, now = written;
  for (let p = 2; p <= Math.trunc(period); p++) {
    now = (cost - written) * rate;
    if (p === life + 1) now = (now * (12 - months)) / 12;
    written += now;
  }
  return now;
}

/**
 * Declining balance over part of a life, going over to straight line as soon as that is faster. When it starts partway into a year, the years are counted
 * from there. That is why VDB(cost,0,5,0.5,1.5) and the years after it give the half-year tables that US tax depreciation uses.
 */
function declining(cost: number, salvage: number, life: number, start: number, end: number, factor: number, stay: boolean): number | Err {
  if (cost < 0 || salvage < 0 || life <= 0 || start < 0 || end < start || end > life || factor < 0) return NUM;
  let book = cost, t = 0, total = 0;
  while (t < end - 1e-9) {
    const step = Math.min(t === 0 && start % 1 ? start % 1 : 1, (t < start - 1e-9 ? start : end) - t), left = Math.max(0, book - salvage);
    const amount = Math.max(Math.min(left, (book * factor) / life) * step, stay ? 0 : (left * step) / (life - t));
    if (t >= start - 1e-9) total += amount;
    book -= amount;
    t += step;
  }
  return total;
}

// ---------------------------------------------------------------------------------------------- bonds

interface Coupons { left: number; since: number; until: number; period: number }
/**
 * Where a settlement date falls between two coupons. They are counted back from maturity, and stay on month ends when it is one.
 * The days still to go are the period less the days gone, on every basis. Microsoft's page says to count them, but this is what Excel does.
 */
function couponsAt(settle: number, maturity: number, perYear: number, basis: number): Coupons {
  const last = dateOf(maturity), end = isMonthEnd(last);
  const date = (k: number): number => {
    const d = dateOf(addMonths(maturity, (-k * 12) / perYear));
    return dayNumber(d.year, d.month, end ? daysInMonth(d.year, d.month) : d.day);
  };
  let left = Math.max(1, Math.floor(((last.year - dateOf(settle).year) * 12 + last.month - dateOf(settle).month) / (12 / perYear)));
  while (date(left) > settle) left++;
  while (left > 1 && date(left - 1) <= settle) left--;
  const before = date(left), period = basis === 1 ? date(left - 1) - before : (basis === 3 ? 365 : 360) / perYear;
  const since = basis === 0 ? days30(dateOf(before), dateOf(settle)) : basis === 4 ? days360(dateOf(before), dateOf(settle), true) : settle - before;
  return { left, since, until: period - since, period };
}
function bondPrice(c: Coupons, rate: number, y: number, redemption: number, perYear: number): number {
  const coupon = (100 * rate) / perYear, first = c.until / c.period, accrued = (coupon * c.since) / c.period, q = y / perYear;
  if (c.left === 1) return (redemption + coupon) / (1 + first * q) - accrued;
  let price = redemption / (1 + q) ** (c.left - 1 + first);
  for (let k = 0; k < c.left; k++) price += coupon / (1 + q) ** (k + first);
  return price - accrued;
}
/** Settles the dates and conventions of a bond before anything is worked out from them. */
function onBond(settle: number, maturity: number, perYear: number, basis: number, work: (c: Coupons, f: number) => Value): Value {
  const s = Math.floor(settle), m = Math.floor(maturity), f = Math.trunc(perYear), b = Math.trunc(basis);
  return s < 0 || m > LAST_DAY || s >= m || ![1, 2, 4].includes(f) || b < 0 || b > 4 ? NUM : work(couponsAt(s, m, f, b), f);
}
function bondYield(c: Coupons, rate: number, price: number, redemption: number, perYear: number): number | Err {
  if (c.left > 1) return solveRate((y) => bondPrice(c, rate, y, redemption, perYear) - price, rate || 0.05);
  const paid = price / 100 + ((c.since / c.period) * rate) / perYear, back = redemption / 100 + rate / perYear;
  return ((back - paid) / paid) * ((perYear * c.period) / c.until);
}
/** Macaulay duration: the average wait for the money, weighted by what each payment is worth today. */
function duration(c: Coupons, rate: number, y: number, perYear: number): number {
  let worth = 0, waited = 0;
  for (let k = 0; k < c.left; k++) {
    const t = k + c.until / c.period, pv = ((100 * rate) / perYear + (k === c.left - 1 ? 100 : 0)) / (1 + y / perYear) ** t;
    worth += pv;
    waited += (t / perYear) * pv;
  }
  return waited / worth;
}

/** Interest or principal over a stretch of payments. */
function cumulative(r: number, n: number, pv: number, start: number, end: number, type: number, interest: boolean): number | Err {
  const from = Math.ceil(start), to = Math.floor(end);
  if (r <= 0 || n <= 0 || pv <= 0 || from < 1 || to < from || to > n || (type !== 0 && type !== 1)) return NUM;
  const pmt = payment(r, n, pv, 0, type);
  let s = 0;
  for (let p = from; p <= to; p++) { const i = interestIn(r, p, n, pv, 0, type); s += interest ? i : pmt - i; }
  return s;
}

export const FINANCE: Fn[] = [
  fn('CUMIPMT', 'Interest paid on a loan between two payments.', ['rate:n', 'nper:n', 'pv:n', 'start_period:n', 'end_period:n', 'type:n'], (r, n, pv, a, b, type) => cumulative(r, n, pv, a, b, type, true)),
  fn('CUMPRINC', 'Principal paid off a loan between two payments.', ['rate:n', 'nper:n', 'pv:n', 'start_period:n', 'end_period:n', 'type:n'], (r, n, pv, a, b, type) => cumulative(r, n, pv, a, b, type, false)),
  fn('DB', 'Depreciation at a fixed rate on what is left.', ['cost:n', 'salvage:n', 'life:n', 'period:n', 'month:n?'], (cost, salvage, life, period, month = 12) => fixedDeclining(cost, salvage, life, period, Math.trunc(month))),
  fn('DDB', 'Double-declining depreciation: twice the straight-line rate on what is left.', ['cost:n', 'salvage:n', 'life:n', 'period:n', 'factor:n?'], (cost, salvage, life, period, factor = 2) => {
    if (cost < 0 || salvage < 0 || life <= 0 || period <= 0 || period > life || factor <= 0) return NUM;
    const rate = Math.min(1, factor / life), p = Math.max(1, period), before = cost * (1 - rate) ** (p - 1), after = cost * (1 - rate) ** p;
    return Math.max(0, before - Math.max(after, salvage));
  }),
  fn('DURATION', 'The average wait for a bond’s payments in years, weighted by their value.', ['settlement:n', 'maturity:n', 'coupon:n', 'yld:n', 'frequency:n', 'basis:n?'], (s, m, rate, y, f, basis = 0) => (rate < 0 || y < 0 ? NUM : onBond(s, m, f, basis, (c, per) => duration(c, rate, y, per)))),
  fn('EFFECT', 'The yearly rate you really pay when interest is added several times a year.', ['nominal_rate:n', 'npery:n'], (r, n) => { const times = Math.trunc(n); return r <= 0 || times < 1 ? NUM : growthLess1(r / times, times); }),
  fn('FV', 'What a starting amount and level payments grow to.', ['rate:n', 'nper:n', 'pmt:n', 'pv:n?', 'type:n?'], (r, n, pmt, pv = 0, type = 0) => finite(futureValue(r, n, pmt, pv, atStart(type)) + 0)),
  fn('FVSCHEDULE', 'What an amount grows to at a different rate each period.', ['principal:n', 'schedule:r'], (p, rates) => withNumbers([rates], (rs) => rs.reduce((s, r) => s * (1 + r), p))),
  fn('IPMT', 'The interest inside one loan payment.', ['rate:n', 'per:n', 'nper:n', 'pv:n', 'fv:n?', 'type:n?'], (r, p, n, pv, fv = 0, type = 0) => (p < 1 || p > n ? NUM : finite(interestIn(r, p, n, pv, fv, atStart(type)) + 0))),
  fn('IRR', 'The yearly return on cash flows one year apart: the discount rate at which they are worth nothing.', ['values:r', 'guess:n?'], (values, guess = 0.1) => withNumbers([values], (vs) => (mixed(vs) && guess > -1 ? solveRate((r) => presentValue(r, vs), guess) : NUM))),
  fn('MDURATION', 'About how many percent a bond’s price falls when its yield goes up one point.', ['settlement:n', 'maturity:n', 'coupon:n', 'yld:n', 'frequency:n', 'basis:n?'], (s, m, rate, y, f, basis = 0) => (rate < 0 || y < 0 ? NUM : onBond(s, m, f, basis, (c, per) => duration(c, rate, y, per) / (1 + y / per)))),
  fn('MIRR', 'A return that puts money received to work at a rate you choose.', ['values:r', 'finance_rate:n', 'reinvest_rate:n'], (values, borrow, reinvest) => withNumbers([values], (vs) => {
    if (!mixed(vs)) return DIV0;
    const n = vs.length, out = vs.reduce((s, v, i) => s + Math.min(0, v) / (1 + borrow) ** i, 0), back = vs.reduce((s, v, i) => s + Math.max(0, v) * (1 + reinvest) ** (n - 1 - i), 0);
    return finite((back / -out) ** (1 / (n - 1)) - 1);
  })),
  fn('NOMINAL', 'The quoted yearly rate behind an effective one.', ['effect_rate:n', 'npery:n'], (r, n) => { const times = Math.trunc(n); return r <= 0 || times < 1 ? NUM : times * growthLess1(r, 1 / times); }),
  fn('NPER', 'How many payments it takes to pay off a loan or reach a goal.', ['rate:n', 'pmt:n', 'pv:n', 'fv:n?', 'type:n?'], (r, pmt, pv, fv = 0, type = 0) => periods(r, pmt, pv, fv, atStart(type))),
  fn('NPV', 'Cash flows brought back to today, with the first one a full year away. Add money spent today outside it.', ['rate:n', 'value:r*'], (r, ...values) => withNumbers(values, (vs) => (r === -1 ? DIV0 : finite(presentValue(r, vs) / (1 + r))))),
  fn('PDURATION', 'How many periods an amount needs to grow to another.', ['rate:n', 'pv:n', 'fv:n'], (r, pv, fv) => (r <= 0 || pv <= 0 || fv <= 0 ? NUM : (Math.log(fv) - Math.log(pv)) / Math.log1p(r))),
  fn('PMT', 'The level payment that pays off a loan.', ['rate:n', 'nper:n', 'pv:n', 'fv:n?', 'type:n?'], (r, n, pv, fv = 0, type = 0) => (n === 0 ? NUM : finite(payment(r, n, pv, fv, atStart(type)) + 0))),
  fn('PPMT', 'The part of one loan payment that pays off the loan itself.', ['rate:n', 'per:n', 'nper:n', 'pv:n', 'fv:n?', 'type:n?'], (r, p, n, pv, fv = 0, type = 0) => (p < 1 || p > n ? NUM : finite(payment(r, n, pv, fv, atStart(type)) - interestIn(r, p, n, pv, fv, atStart(type)) + 0))),
  fn('PRICE', 'A bond’s price for each $100 of face value, from its yield.', ['settlement:n', 'maturity:n', 'rate:n', 'yld:n', 'redemption:n', 'frequency:n', 'basis:n?'], (s, m, rate, y, redemption, f, basis = 0) => (rate < 0 || y < 0 || redemption <= 0 ? NUM : onBond(s, m, f, basis, (c, per) => bondPrice(c, rate, y, redemption, per)))),
  fn('PV', 'What level payments, and an amount at the end, are worth today.', ['rate:n', 'nper:n', 'pmt:n', 'fv:n?', 'type:n?'], (r, n, pmt, fv = 0, type = 0) => finite(-(fv + pmt * annuity(r, n, atStart(type))) / (1 + growthLess1(r, n)) + 0)),
  fn('RATE', 'The interest rate per period behind a loan or an investment.', ['nper:n', 'pmt:n', 'pv:n', 'fv:n?', 'type:n?', 'guess:n?'], (n, pmt, pv, fv = 0, type = 0, guess = 0.1) => (n <= 0 ? NUM : solveRate((r) => -futureValue(Math.abs(r) < 1e-13 ? 0 : r, n, pmt, pv, atStart(type)) + fv, guess))),
  fn('RRI', 'The steady yearly growth between two amounts: the CAGR.', ['nper:n', 'pv:n', 'fv:n'], (n, pv, fv) => { const x = n <= 0 || pv === 0 ? NUM : power(fv / pv, 1 / n); return isErr(x) ? x : x - 1; }),
  fn('SLN', 'Straight-line depreciation: the same amount every year.', ['cost:n', 'salvage:n', 'life:n'], (cost, salvage, life) => (life === 0 ? DIV0 : (cost - salvage) / life)),
  fn('SYD', 'Sum-of-the-years’-digits depreciation, faster at the start.', ['cost:n', 'salvage:n', 'life:n', 'per:n'], (cost, salvage, life, per) => (life <= 0 || per <= 0 || per > life ? NUM : ((cost - salvage) * (life - per + 1) * 2) / (life * (life + 1)))),
  fn('VDB', 'Declining-balance depreciation between two points in time, with a switch to straight line. It rebuilds the tax depreciation tables.', ['cost:n', 'salvage:n', 'life:n', 'start_period:n', 'end_period:n', 'factor:n?', 'no_switch:b?'], (cost, salvage, life, start, end, factor = 2, stay = false) => declining(cost, salvage, life, start, end, factor, stay)),
  fn('XIRR', 'The yearly return on cash flows with their own dates.', ['values:r', 'dates:r', 'guess:n?'], (values, dates, guess = 0.1) => { const p = dated(values, dates); return isErr(p) ? p : mixed(p.amounts) && guess > -1 ? solveRate((r) => datedValue(r, p), guess) : NUM; }),
  fn('XNPV', 'Cash flows with their own dates, brought back to the first of them.', ['rate:n', 'values:r', 'dates:r'], (r, values, dates) => { const p = dated(values, dates); return isErr(p) ? p : r <= -1 ? NUM : finite(datedValue(r, p)); }),
  fn('YIELD', 'A bond’s yield to maturity, from its price for each $100 of face value.', ['settlement:n', 'maturity:n', 'rate:n', 'pr:n', 'redemption:n', 'frequency:n', 'basis:n?'], (s, m, rate, price, redemption, f, basis = 0) => (rate < 0 || price <= 0 || redemption <= 0 ? NUM : onBond(s, m, f, basis, (c, per) => bondYield(c, rate, price, redemption, per)))),
];
