/**
 * Bonds: what one is worth at a yield, what it yields at a price, how far the price moves when yields do, and what a holder really earns.
 * Prices are dollars for each $100 of face value, the way traders quote them. A coupon comes once a year unless `perYear` says otherwise, as in the
 * questions of this app; most US company bonds pay twice. Yields are yearly and follow the coupons: 6% paid twice a year is 3% every half year.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { many, say } from '~/core/fmt';
import { bisect, sum } from '~/core/num';
import { isDay, type Day } from '~/core/time';
import { pct } from '../events/words';
import { allFinite, annuity, annuityFuture, growthFactor, need, num, plus, ps, work, type Working } from '../tvm';

const FACE = 100;
/** "300 basis points". One is a hundredth of a percentage point. */
export const points = (x: number): string => many(Math.round(x * 1e4 * 10) / 10, 'basis point');

/** A day on which the company may repay early, in years from now, and what it pays for each $100. */
export interface Call { year: number; price: number }
export interface Bond {
  /** Yearly, as a share of face value. Zero for a bond that pays only at the end. */
  coupon: number;
  /** Until it falls due. 4.75 with yearly coupons means the next one is three quarters of a year away. */
  years: number;
  /** Coupons a year: 1, 2, 4 or 12. */
  perYear?: number;
  calls?: readonly Call[];
}

interface Shape { /** Coupons a year. */ f: number; /** Coupons still to come. */ n: number; /** The part of a period until the next one. */ first: number; /** One coupon in dollars. */ c: number }
function shapeOf({ coupon, years, perYear = 1 }: Bond): Shape {
  need(allFinite(coupon, years) && coupon >= 0, 'A coupon has to be zero or more.');
  need(years > 0, 'A bond needs some time left to run.');
  need([1, 2, 4, 12].includes(perYear), 'Coupons come 1, 2, 4 or 12 times a year.');
  const periods = years * perYear, n = Math.max(1, Math.ceil(periods - 1e-9));
  return { f: perYear, n, first: Math.min(1, periods - (n - 1)), c: (FACE * coupon) / perYear };
}
const needYield = (y: number, f: number): void => need(Number.isFinite(y) && y / f > -1, 'A yield has to be above -100%.');

/** Everything a buyer pays, the interest already earned included. With one payment left the market counts plain interest, and so does a spreadsheet. */
function fullPrice(b: Bond, y: number, redemption = FACE): number {
  const { f, n, first, c } = shapeOf(b), q = y / f;
  needYield(y, f);
  return n === 1 ? (redemption + c) / (1 + first * q) : (annuity(c, q, n) + redemption / growthFactor(q, n)) * growthFactor(q, 1 - first);
}
/** Interest the seller has earned since the last coupon. The buyer pays it on top of the quoted price and gets it back with the next coupon. */
export const accruedInterest = (b: Bond): number => { const { c, first } = shapeOf(b); return c * (1 - first); };
/** The quoted price at a yield, with no words. Quick enough for a slider. */
export const priceAt = (b: Bond, y: number, redemption = FACE): number => fullPrice(b, y, redemption) - accruedInterest(b);
/** The yield at a quoted price, with no words. */
export function yieldAt(b: Bond, price: number, redemption = FACE): number {
  need(Number.isFinite(price) && price > 0, 'A price has to be above zero.');
  const { f } = shapeOf(b), y = bisect((x) => priceAt(b, x, redemption) - price, -0.9 * f, 1000);
  need(y !== null, 'No yield gives that price.');
  return y;
}

export interface Payment { /** Years from now. */ t: number; amount: number; /** What $1 paid then is worth now. */ factor: number; value: number }
/** Every payment that is left and what it is worth today. The values add up to the full price. */
export function payments(b: Bond, y: number): Payment[] {
  const { f, n, first, c } = shapeOf(b), q = y / f;
  needYield(y, f);
  return Array.from({ length: n }, (_, k) => {
    const amount = c + (k === n - 1 ? FACE : 0), factor = 1 / (n === 1 ? 1 + first * q : growthFactor(q, k + first));
    return { t: (k + first) / f, amount, factor, value: amount * factor };
  });
}

export type Against = 'par' | 'premium' | 'discount';
export interface Priced {
  yield: number;
  /** The quoted price, interest earned so far left out. */
  price: number;
  accrued: number;
  /** What changes hands: both of the above. */
  full: number;
  /** At face value, above it or below it. */
  against: Against;
  rows: Payment[];
  steps: Working[];
  say: Rich;
}
const often = (f: number): string => (f === 1 ? 'a year' : f === 2 ? 'every half year' : f === 4 ? 'every quarter' : 'a month');
const raised = (q: string, n: number): string => (n === 1 ? `(1 + ${q})` : `(1 + ${q})^${n}`);
const rateText = (y: number, f: number): string => (f === 1 ? pct(y) : `${pct(y)} / ${f}`);

/** What a bond is worth at a yield, one part at a time. */
export function priceBond(b: Bond, y: number): Priced {
  const { f, n, first, c } = shapeOf(b), q = y / f, full = fullPrice(b, y), accrued = accruedInterest(b), price = full - accrued, gap = price - FACE;
  const against: Against = Math.abs(gap) < 0.005 ? 'par' : gap > 0 ? 'premium' : 'discount', each = annuity(1, q, n), coupons = c * each, face = FACE / growthFactor(q, n), whole = first > 1 - 1e-9;
  const steps: Working[] = [];
  if (n === 1) steps.push(work('Full price', full, 'ps', whole ? 'Only one payment is left. Divide it by one plus the yield.' : 'Only one payment is left, so the market counts plain interest for the part of a period until it comes.', `${c ? `(${ps(FACE)} + ${ps(c)})` : ps(FACE)} / (1 + ${whole ? '' : `${num(first, 4)} * `}${rateText(y, f)}) = ${ps(full)}`));
  else {
    if (c) steps.push(
      work('One coupon', c, 'ps', `The bond pays ${pct(b.coupon)} of ${ps(FACE)} a year${f === 1 ? '' : `, in ${f} parts`}.`, `${pct(b.coupon)} * ${ps(FACE)}${f === 1 ? '' : ` / ${f}`} = ${ps(c)}`),
      work('All the coupons', coupons, 'ps', `There are ${n} of them. A row of ${n} payments of $1 is worth ${ps(each)} today, so multiply by that.`, `${num(c, 4)} * ${num(each, 4)} = ${ps(coupons)}`),
    );
    steps.push(work('Face value', face, 'ps', `The ${ps(FACE)} comes ${n} ${f === 1 ? 'years' : 'periods'} from now. Divide it by what $1 grows to in that time.`, `${ps(FACE)} / ${raised(rateText(y, f), n)} = ${ps(face)}`));
    if (whole) { if (c) steps.push(work('Price', full, 'ps', 'Add the two parts.', `${ps(coupons)} + ${ps(face)} = ${ps(full)}`)); }
    else steps.push(work('Full price', full, 'ps', `That is the value one whole period before the next coupon. ${pct(1 - first)} of the period has gone by, so let it grow for that long.`, `(${num(coupons, 4)} + ${num(face, 4)}) * (1 + ${rateText(y, f)})^${num(1 - first, 6)} = ${ps(full)}`));
  }
  if (accrued > 1e-9) steps.push(
    work('Interest earned so far', accrued, 'ps', `The seller has waited ${pct(1 - first)} of a period for the next coupon, and gets that part of it.`, `${num(1 - first, 6)} * ${num(c, 4)} = ${ps(accrued)}`),
    work('Quoted price', price, 'ps', 'Take it off, because prices are quoted without it.', `${ps(full)} - ${ps(accrued)} = ${ps(price)}`),
  );
  const why = c === 0 ? `It pays nothing until the end, so all of what the buyer earns is the way from ${ps(price)} up to ${ps(FACE)}.`
    : against === 'par' ? 'Its coupon is what buyers want, so it is worth its face value.'
    : against === 'discount' ? `It pays ${pct(b.coupon)} and buyers want ${pct(y)}, so it has to sell below ${ps(FACE)}.` : `It pays ${pct(b.coupon)} and buyers would accept ${pct(y)}, so it sells above ${ps(FACE)}.`;
  return { yield: y, price, accrued, full, against, rows: payments(b, y), steps, say: `At a yield of ${pct(y)} the bond is worth ${ps(price)}. ${why}` };
}

export interface Yields {
  coupon: number;
  /** One year of coupons over the price. */
  current: number;
  toMaturity: number;
  toCalls: (Call & { yield: number })[];
  /** The lowest of them, which is what a careful buyer counts on. */
  worst: { yield: number; /** Null when that is maturity. */ call: Call | null };
  /** Yield to maturity as it is done in your head: a year of gain over the average of what you pay and what you get. */
  shortcut: number;
  steps: Working[];
  say: Rich;
}
/** Every yield a price can mean. */
export function yieldsOf(b: Bond, price: number): Yields {
  const toMaturity = yieldAt(b, price), dollars = FACE * b.coupon, current = dollars / price, gain = (FACE - price) / b.years, shortcut = (dollars + gain) / ((FACE + price) / 2);
  const toCalls = (b.calls ?? []).map((c) => {
    need(c.year > 0 && c.year <= b.years && c.price > 0, 'A bond can only be repaid early between today and the day it falls due, for more than nothing.');
    return { ...c, yield: yieldAt({ ...b, years: c.year }, price, c.price) };
  });
  const low = toCalls.reduce<{ yield: number; call: Call | null }>((w, c) => (c.yield < w.yield - 1e-12 ? { yield: c.yield, call: { year: c.year, price: c.price } } : w), { yield: toMaturity, call: null });
  const steps = [
    work('Current yield', current, 'pct', 'A year of coupons over the price you pay.', `${ps(dollars)} / ${ps(price)} = ${pct(current)}`),
    work('Shortcut', shortcut, 'pct', `${Math.abs(gain) < 5e-5 ? 'You pay what you get back, so there is no gain or loss to add' : `You also ${gain > 0 ? 'gain' : 'lose'} ${ps(Math.abs(FACE - price))} by the end. Spread that over ${say(b.years, 'years')}`}. Divide by the average of what you pay and what you get back.`, `(${plus([dollars, gain], ps)}) / ((${ps(price)} + ${ps(FACE)}) / 2) = ${pct(shortcut)}`),
    work('Yield to maturity', toMaturity, 'pct', `A calculator finds the rate at which every payment together is worth ${ps(price)}. It is ${pct(toMaturity)}.`),
    ...toCalls.map((c) => work(`Yield if repaid in ${say(c.year, 'years')}`, c.yield, 'pct', `The company pays ${ps(c.price)} after ${say(c.year, 'years')} and the coupons stop.`)),
    ...(toCalls.length ? [work('Yield to worst', low.yield, 'pct', 'Count on the lowest of them, because the company chooses the day.')] : []),
  ];
  return { coupon: b.coupon, current, toMaturity, toCalls, worst: low, shortcut, steps, say: `At ${ps(price)} the bond yields ${pct(toMaturity)} if it is held to the end and pays.${low.call ? ` If the company repays it in ${say(low.call.year, 'years')} it earns only ${pct(low.yield)}, and that is the yield to worst.` : ''}` };
}

// ------------------------------------------------------------------------------------------------ how the price moves

export interface Risk {
  full: number;
  /** The average wait for the money in years, each payment weighted by what it is worth today. */
  macaulay: number;
  /** About how many percent the price moves for one point of yield. */
  modified: number;
  /** How much that itself changes. It makes real prices better than the estimate both ways. */
  convexity: number;
  /** What one basis point costs, in dollars for each $100 of face value. */
  perBasisPoint: number;
  rows: (Payment & { share: number })[];
  steps: Working[];
}
export function riskOf(b: Bond, y: number): Risk {
  const { f } = shapeOf(b), all = payments(b, y), full = sum(all.map((p) => p.value)), rows = all.map((p) => ({ ...p, share: p.value / full })), q = y / f;
  const macaulay = sum(rows.map((p) => p.t * p.share)), modified = macaulay / (1 + q), convexity = sum(rows.map((p) => p.t * (p.t + 1 / f) * p.share)) / (1 + q) ** 2, perBasisPoint = (modified * full) / 1e4, years = (x: number) => say(x, 'years', 2);
  return {
    full, macaulay, modified, convexity, perBasisPoint, rows,
    steps: [
      work('Average wait', macaulay, 'years', b.coupon ? `Weight the wait for each payment by what it is worth today. The average is ${years(macaulay)}, which is less than ${years(b.years)} because the coupons bring some of the money back sooner.${rows.length === 1 ? ' Only one payment is left here.' : ''}` : `There is only one payment, so the average wait is the whole ${years(macaulay)}.`),
      work('Duration', modified, 'num', 'Divide by one plus the yield for a period. This is about how many percent the price moves for one point of yield.', `${num(macaulay, 4)} / (1 + ${rateText(y, f)}) = ${num(modified, 2)}`),
      work('One basis point', perBasisPoint, 'ps', `On ${ps(full)} of bonds, a hundredth of a point is worth about ${say(perBasisPoint * 100, 'num', 1)} cents.`),
    ],
  };
}

export interface Move {
  from: number;
  to: number;
  before: number;
  after: number;
  /** The real change, as a share of the price before. */
  real: number;
  /** By duration alone, and with convexity as well. */
  estimate: number;
  better: number;
  /** The real price less the one duration gives, in dollars. Never below zero by more than rounding. */
  missed: number;
  steps: Working[];
  say: Rich;
}
/** What a change in yields does to the price, and what duration says it does. 0.005 is half a point up. */
export function moveOf(b: Bond, y: number, change: number): Move {
  need(Number.isFinite(change), 'A change in yield has to be a number.');
  const { modified, convexity } = riskOf(b, y), before = fullPrice(b, y), after = fullPrice(b, y + change), real = after / before - 1, estimate = -modified * change, better = estimate + (convexity * change ** 2) / 2, missed = after - before * (1 + estimate);
  const word = change > 0 ? 'rise' : 'fall';
  return {
    from: y, to: y + change, before, after, real, estimate, better, missed,
    steps: [
      work('Estimate', estimate, 'pct', 'Multiply the duration by the change in yield. The price goes the other way, so put a minus sign in front.', `-${num(modified, 2)} * ${change < 0 ? `(${pct(change)})` : pct(change)} = ${pct(estimate)}`),
      work('Real price', after, 'ps', `Price the bond again at ${pct(y + change)}. It goes from ${ps(before)} to ${ps(after)}.`),
      work('Real change', real, 'pct', 'Compare the two prices.', `${ps(after)} / ${ps(before)} - 1 = ${pct(real)}`),
      work('Missed', missed, 'ps', Math.abs(missed) < 0.005 ? 'The estimate is right to the cent, because the move is small.' : `The estimate gives ${ps(before * (1 + estimate))}. The real price is ${ps(missed)} better, and that is what convexity means.`),
    ],
    say: change === 0 ? 'Yields do not move, so the price does not either.' : `If yields ${word} from ${pct(y)} to ${pct(y + change)}, the price goes from ${ps(before)} to ${ps(after)}, a change of ${pct(real)}. Duration says ${pct(estimate)}.`,
  };
}

/** The real price and the straight line that duration draws, for a chart. They touch at `at`. */
export function priceCurve(b: Bond, at: number, from: number, to: number, count = 21): Extract<ChartSpec, { kind: 'line' }> {
  need(to > from && count >= 2, 'A curve needs a low yield, a higher one, and at least two points.');
  const { modified, full } = riskOf(b, at), xs = Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1)), accrued = accruedInterest(b);
  return { kind: 'line', title: 'Price and yield', x: xs.map(pct), xLabel: 'Yield', unit: 'ps', series: [{ name: 'Real price', values: xs.map((y) => priceAt(b, y)) }, { name: 'What duration says', values: xs.map((y) => full * (1 - modified * (y - at)) - accrued) }] };
}

// ------------------------------------------------------------------------------------------------ what the extra yield pays for

export interface Spread { spread: number; /** The average loss a year. */ expected: number; /** What is left for taking the risk and for being hard to sell. */ rest: number; steps: Working[]; say: Rich }
/** A company's yield over a Treasury of the same length. `defaults` is the share of such companies that fail in a year, `recovery` what lenders get back. */
export function creditSpread(o: { yield: number; treasury: number; defaults?: number; recovery?: number }): Spread {
  const { treasury, defaults = 0, recovery = 0.4 } = o, spread = o.yield - treasury, expected = defaults * (1 - recovery), rest = spread - expected;
  need(allFinite(o.yield, treasury), 'A spread needs two yields.');
  need(defaults >= 0 && defaults <= 1 && recovery >= 0 && recovery <= 1, 'The share that fails and the share that comes back both lie between 0% and 100%.');
  return {
    spread, expected, rest,
    steps: [
      work('Spread', spread, 'pct', 'Take the Treasury yield off the bond’s yield.', `${pct(o.yield)} - ${pct(treasury)} = ${pct(spread)}`),
      ...(defaults ? [
        work('Average loss', expected, 'pct', `${pct(defaults)} of companies like this one fail in a year, and lenders then lose ${pct(1 - recovery)} of what they are owed.`, `${pct(defaults)} * (1 - ${pct(recovery)}) = ${pct(expected)}`),
        work('For the risk itself', rest, 'pct', rest >= 0 ? 'The rest pays for not knowing when losses come, and for owning something that is harder to sell.' : 'The spread does not even cover the average loss, so the lender is paid too little.', `${pct(spread)} - ${pct(expected)} = ${pct(rest)}`),
      ] : []),
    ],
    say: `The bond pays ${points(spread)} more than a Treasury of the same length.${defaults ? ` About ${pct(expected)} a year covers the average loss.` : ''}`,
  };
}

// ------------------------------------------------------------------------------------------------ owning one for a while

export interface Holding {
  bought: number;
  sold: number;
  coupons: number;
  /** Earned by putting the coupons to work. */
  onCoupons: number;
  priceChange: number;
  /** Everything gained over what was paid. */
  total: number;
  /** The same as growth a year. */
  yearly: number;
  /** The same quoted the way yields are, so it can be held against one. */
  asYield: number;
  steps: Working[];
  say: Rich;
}
/** Buys just after a coupon at a yield, holds for some years, and sells at another one. Coupons earn `reinvest`, the yield it was bought at unless you say. */
export function holdBond(b: Bond, o: { at: number; years: number; sellAt?: number; reinvest?: number }): Holding {
  const { f, n, first, c } = shapeOf(b), { at, years, sellAt = at, reinvest = at } = o, m = Math.round(years * f);
  need(first > 1 - 1e-9, 'Start on a day when a coupon has just been paid.');
  need(m >= 1 && Math.abs(years * f - m) < 1e-9 && m <= n, 'Hold the bond for a whole number of coupons, and no longer than it runs.');
  const bought = fullPrice(b, at), end = m === n, sold = end ? FACE : fullPrice({ ...b, years: (n - m) / f }, sellAt), coupons = c * m, onCoupons = c ? annuityFuture(c, reinvest / f, m) - coupons : 0, priceChange = sold - bought, back = sold + coupons + onCoupons, total = back / bought - 1;
  const yearly = growthFactor(total, 1 / years) - 1, asYield = f * (growthFactor(total, 1 / m) - 1);
  return {
    bought, sold, coupons, onCoupons, priceChange, total, yearly, asYield,
    steps: [
      work('Paid', bought, 'ps', `At a yield of ${pct(at)} the bond costs ${ps(bought)}.`),
      ...(c ? [work('Coupons', coupons, 'ps', `${m === 1 ? 'One coupon comes' : `${m} coupons come`} in.`, `${m} * ${num(c, 4)} = ${ps(coupons)}`)] : []),
      ...(c && m > 1 ? [work('Interest on the coupons', onCoupons, 'ps', `Put to work at ${pct(reinvest)} until the end, they earn ${ps(onCoupons)} more.`)] : []),
      work('Got at the end', sold, 'ps', end ? `The bond is repaid at ${ps(FACE)}.` : `With ${say((n - m) / f, 'years')} left and a yield of ${pct(sellAt)}, it sells for ${ps(sold)}.`),
      work('Total return', total, 'pct', 'Add up everything that came in and compare it with what was paid.', `(${plus([sold, ...(c ? [coupons] : []), ...(c && m > 1 ? [onCoupons] : [])], ps)}) / ${ps(bought)} - 1 = ${pct(total)}`),
      work('A year', yearly, 'pct', years === 1 ? 'It was held for one year, so that is the return for a year.' : `Turn it into growth for one year. It took ${say(years, 'years')}.`, years === 1 ? undefined : `(1 + ${pct(total)})^(1 / ${num(years)}) - 1 = ${pct(yearly)}`),
    ],
    say: `The holder earns ${pct(total)} in ${say(years, 'years')}, or ${pct(yearly)} a year. ${Math.abs(asYield - at) < 5e-5 ? `That is the yield it was bought at, because nothing changed on the way.` : asYield > at ? `That beats the ${pct(at)} it was bought at.` : `That is less than the ${pct(at)} it was bought at.`}`,
  };
}

// ------------------------------------------------------------------------------------------------ real dates

/** Company bonds count thirty-day months. Treasuries count the real days between two coupons. */
export type DayCount = '30/360' | 'actual';
export interface DatedBond { coupon: number; settle: Day; maturity: Day; perYear?: number; count?: DayCount }
type Date3 = readonly [year: number, month: number, day: number];
const split = (d: Day): Date3 => { need(isDay(d), 'A date has to look like 2027-06-30.'); const [y, m, x] = d.split('-').map(Number); return [y, m, x]; };
const lastDay = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();
const dayNumber = ([y, m, d]: Date3): number => Date.UTC(y, m - 1, d) / 86_400_000;
const written = ([y, m, d]: Date3): Day => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
/** Days between two dates when every month has 30: a 31st counts as the 30th when the first date is one too, and so does the last day of February. */
export function days30(from: Day, to: Day): number {
  const [y1, m1, d1] = split(from), [y2, m2, d2] = split(to), feb = (y: number, m: number, d: number) => m === 2 && d === lastDay(y, m), a = feb(y1, m1, d1) || d1 === 31 ? 30 : d1;
  const b = feb(y1, m1, d1) ? (feb(y2, m2, d2) ? 30 : d2) : d2 === 31 && a === 30 ? 30 : d2;
  return (y2 - y1) * 360 + (m2 - m1) * 30 + b - a;
}
export interface OnDates {
  /** The same bond in years, ready for every function above. */
  bond: Bond;
  /** The coupon days on either side of the day it changes hands. */
  last: Day;
  next: Day;
  /** Coupons left, days since the last one, and days from one to the next. */
  left: number;
  since: number;
  period: number;
  accrued: number;
  steps: Working[];
}
/** Turns two dates into a bond. Coupon days are counted back from maturity, and stay at month ends when maturity is one. */
export function onDates({ coupon, settle, maturity, perYear = 2, count = '30/360' }: DatedBond): OnDates {
  const [ey, em, ed] = split(maturity), atEnd = ed === lastDay(ey, em), today = dayNumber(split(settle)), gap = 12 / perYear;
  need([1, 2, 4, 12].includes(perYear), 'Coupons come 1, 2, 4 or 12 times a year.');
  need(today < dayNumber([ey, em, ed]), 'A bond has to change hands before it falls due.');
  const back = (k: number): Date3 => { const months = ey * 12 + em - 1 - k * gap, y = Math.floor(months / 12), m = (months % 12) + 1; return [y, m, atEnd ? lastDay(y, m) : Math.min(ed, lastDay(y, m))]; };
  let left = 1;
  while (dayNumber(back(left)) > today) left++;
  const last = written(back(left)), next = written(back(left - 1)), real = count === 'actual', period = real ? dayNumber(back(left - 1)) - dayNumber(back(left)) : 360 / perYear, since = real ? today - dayNumber(back(left)) : days30(last, settle);
  const bond: Bond = { coupon, perYear, years: (left - since / period) / perYear }, each = (FACE * coupon) / perYear, accrued = (each * since) / period;
  return {
    bond, last, next, left, since, period, accrued,
    steps: [
      work('Days since the last coupon', since, 'days', real ? 'Treasuries count the days on the calendar.' : 'Company bonds count every month as 30 days and a year as 360.'),
      work('Interest earned so far', accrued, 'ps', `The buyer pays the seller for ${since} of the ${period} days in this period.`, `${num(each, 4)} * ${since} / ${period} = ${ps(accrued)}`),
    ],
  };
}
