/**
 * Time value of money: what a dollar on one date is worth on another. The other valuation engines do their discounting here.
 * Rates are fractions per period, and a period is a year unless a function says otherwise. In a list of flows the first one is today.
 * Made for rates from -50% to 100% a period, growth of up to 50%, and up to 600 periods. An input that makes no sense throws a sentence a person can read.
 */
import type { Rich, Step } from '~/core/exercise';
import { list, say, type Unit } from '~/core/fmt';
import { bisect, roundTo, same, sum } from '~/core/num';
import { daysBetween, isDay, type Day } from '~/core/time';
import { $, pct } from './events/words';

// ------------------------------------------------------------------------------------------------ shared by the valuation engines

/** One line of working: what it is, what it comes to, and how. It is also a `Step`, so a drill can show it as it stands. */
export interface Working extends Step { label: string; value: number; unit: Unit }
export const work = (label: string, value: number, unit: Unit, words: Rich, math?: string): Working => ({ label, value, unit, say: words, math });

/** Stops with a plain sentence when something makes no sense. */
export function need(ok: boolean, words: string): asserts ok { if (!ok) throw new RangeError(words); }
export const allFinite = (...xs: readonly number[]): boolean => xs.every(Number.isFinite);

/** Numbers inside a sentence: "8.5x", "$42.50", "1.25", and "40m" for shares. Dollars in millions and percentages come from `events/words.ts`. */
export const times = (x: number): string => say(x, 'x', Math.abs(x) < 10 && Math.abs(x * 10 - Math.round(x * 10)) > 1e-6 ? 2 : 1);
export const ps = (x: number): string => (x < 0 ? '-' : '') + '$' + Math.abs(roundTo(x, 2)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const num = (x: number, decimals = 2): string => say(x, 'num', decimals);
/** A percentage that only has to give the size of something: "6.7%". */
export const about = (x: number): string => say(x, 'pct', 1);
/** "$50m - $20m + $5m": a sum as a person writes it, whatever the signs. */
export const plus = (xs: readonly number[], write: (x: number) => string = $): string => xs.map((x, i) => (i === 0 ? write(x) : `${x < 0 ? '-' : '+'} ${write(Math.abs(x))}`)).join(' ');
export const sh = (x: number): string => say(x, 'shares', Math.abs(x * 10 - Math.round(x * 10)) < 1e-6 ? 1 : 2);

const needRate = (rate: number): void => need(Number.isFinite(rate) && rate > -1, 'A rate has to be above -100%.');

// ------------------------------------------------------------------------------------------------ one amount

/** What $1 grows to. `perYear` is how often interest is added: 1 for yearly, 12 for monthly, Infinity for all the time. */
export function growthFactor(rate: number, years: number, perYear = 1): number {
  need(perYear > 0, 'Interest has to be added at least some of the time.');
  need(Number.isFinite(rate) && rate / perYear > -1, 'A rate has to be above -100%.');
  return perYear === Infinity ? Math.exp(rate * years) : (1 + rate / perYear) ** (years * perYear);
}
export const futureValue = (amount: number, rate: number, years: number, perYear = 1): number => amount * growthFactor(rate, years, perYear);
export const presentValue = (amount: number, rate: number, years: number, perYear = 1): number => amount / growthFactor(rate, years, perYear);

/** The yearly rate you really earn or pay. 12% added monthly is 12.68%. */
export const effectiveRate = (nominal: number, perYear: number): number => growthFactor(nominal, 1, perYear) - 1;
/** The rate a bank would quote, from the one you really pay. */
export function nominalRate(effective: number, perYear: number): number {
  needRate(effective);
  need(perYear > 0, 'Interest has to be added at least some of the time.');
  return perYear === Infinity ? Math.log1p(effective) : perYear * ((1 + effective) ** (1 / perYear) - 1);
}

/** The yearly growth that takes one amount to another: CAGR. Both have to be above zero. */
export function cagr(from: number, to: number, years: number): number {
  need(from > 0 && to > 0, 'Growth between two amounts only means something when both are above zero.');
  need(years > 0, 'Growth needs some time to happen in.');
  return (to / from) ** (1 / years) - 1;
}
/** How many years until money is `multiple` times what it was. */
export function yearsToReach(multiple: number, rate: number): number {
  need(multiple > 0, 'Money cannot grow to nothing or less.');
  need(rate > 0, 'At a rate of zero or less, money never grows.');
  return Math.log(multiple) / Math.log1p(rate);
}
/** Years to double: 72 divided by the rate, and the truth. */
export const yearsToDouble = (rate: number): { quick: number; exact: number } => ({ exact: yearsToReach(2, rate), quick: 0.72 / rate });
/** The rate that doubles money in so many years: 72 divided by the years, and the truth. */
export const rateToDouble = (years: number): { quick: number; exact: number } => ({ exact: cagr(1, 2, years), quick: 0.72 / years });

// ------------------------------------------------------------------------------------------------ the same amount again and again

export interface Payments {
  /** Each payment is this much bigger than the last. */
  growth?: number;
  /** The first payment is today, as with rent. Otherwise it is a period from now. */
  due?: boolean;
}

/** Today's value of `count` payments in a row. */
export function annuity(payment: number, rate: number, count: number, { growth = 0, due = false }: Payments = {}): number {
  needRate(rate);
  need(growth > -1, 'Payments cannot shrink by more than all of themselves.');
  need(count >= 0 && Number.isFinite(count), 'Say how many payments there are.');
  const gap = rate - growth, factor = gap === 0 ? count / (1 + rate) : -Math.expm1(count * Math.log1p(-gap / (1 + rate))) / gap;
  return payment * factor * (due ? 1 + rate : 1);
}
/** What the same payments add up to by the end of the last period, with interest. */
export const annuityFuture = (payment: number, rate: number, count: number, o: Payments = {}): number => annuity(payment, rate, count, o) * growthFactor(rate, count);

/** Today's value of payments that never stop. The rate has to be above the growth, or the sum has no end. */
export function perpetuity(payment: number, rate: number, { growth = 0, due = false }: Payments = {}): number {
  needRate(rate);
  need(rate > growth, `Payments that grow ${pct(growth)} a year forever have no value at a rate of ${pct(rate)}. The rate has to be above the growth.`);
  return (payment / (rate - growth)) * (due ? 1 + rate : 1);
}

// ------------------------------------------------------------------------------------------------ a list of cash flows

export interface DiscountRow { /** Years from today. */ t: number; flow: number; factor: number; value: number }
export interface Timing {
  /** Cash comes in evenly over each year, so it counts from the middle. The first flow is still today. */
  mid?: boolean;
}

/** Every flow with its discount factor and what it is worth today. */
export function discountTable(rate: number, flows: readonly number[], { mid = false }: Timing = {}): { rows: DiscountRow[]; total: number } {
  needRate(rate);
  const rows = flows.map((flow, i) => {
    const t = mid && i > 0 ? i - 0.5 : i, factor = 1 / growthFactor(rate, t);
    return { t, flow, factor, value: flow * factor };
  });
  return { rows, total: sum(rows.map((r) => r.value)) };
}
/** Net present value. The first flow is today, so unlike NPV in a spreadsheet it is not discounted. */
export const npv = (rate: number, flows: readonly number[], o?: Timing): number => discountTable(rate, flows, o).total;

export interface Dated { on: Day; amount: number }
/** Real days over 365, which is how XNPV and XIRR count in a spreadsheet. */
export function yearsBetween(from: Day, to: Day): number {
  need(isDay(from) && isDay(to), 'A date has to look like 2027-06-30.');
  return daysBetween(from, to) / 365;
}
/** Net present value of dated flows on a day, or on the date of the first one listed. Flows before that day are grown up to it. */
export function xnpv(rate: number, flows: readonly Dated[], asOf: Day | undefined = flows[0]?.on): number {
  needRate(rate);
  return sum(flows.map((f) => f.amount / growthFactor(rate, yearsBetween(asOf!, f.on))));
}

// ------------------------------------------------------------------------------------------------ IRR

interface Flow { at: number; amount: number }
/** How far to look, as the natural log of 1 + rate: from a hair above -100% to money growing 72 billion times over in a period. */
const EDGE = 25;

/**
 * Every log rate where the flows are worth nothing in total, lowest first.
 * Flows that change direction once have exactly one. With more changes, taking the slope around one of them removes that change, so the
 * places where the slope is zero can be found the same way, and between two of those the value crosses zero at most once. None can be missed.
 */
function zeros(given: readonly Flow[]): number[] {
  const flows = given.filter((f) => f.amount !== 0), turn = flows.findIndex((f, i) => i > 0 && f.amount * flows[i - 1].amount < 0);
  if (turn < 0) return [];
  const first = flows[0].at, end = flows[flows.length - 1].at;
  /** Worth at a log rate, seen from whichever end keeps the numbers small. Only its sign and its size next to the parts matter. */
  const parts = (u: number) => flows.map((f) => f.amount * Math.exp(-(f.at - (u >= 0 ? first : end)) * u));
  const worth = (u: number): number => { const p = parts(u), total = sum(p); return Math.abs(total) <= 1e-12 * sum(p.map(Math.abs)) ? 0 : total; };
  const pivot = (flows[turn].at + flows[turn - 1].at) / 2;
  const stops = [-EDGE, ...zeros(flows.map((f) => ({ at: f.at, amount: f.amount * (pivot - f.at) }))), EDGE];
  const found = stops.slice(1, -1).filter((u) => worth(u) === 0);
  for (let i = 1; i < stops.length; i++) {
    const [lo, hi] = [stops[i - 1], stops[i]];
    if (worth(lo) * worth(hi) < 0) found.push(bisect((u) => sum(parts(u)), lo, hi)!);
  }
  return found.sort((a, b) => a - b);
}

const yearly = (flows: readonly number[]): Flow[] => flows.map((amount, at) => ({ at, amount }));
function dated(flows: readonly Dated[]): Flow[] {
  if (!flows.length) return [];
  const byDay = new Map<number, number>();
  for (const f of flows) { const at = yearsBetween(flows[0].on, f.on); byDay.set(at, (byDay.get(at) ?? 0) + f.amount); }
  return [...byDay].map(([at, amount]) => ({ at, amount })).sort((a, b) => a.at - b.at);
}
const isDated = (flows: readonly number[] | readonly Dated[]): flows is readonly Dated[] => typeof flows[0] === 'object';
function rates(flows: readonly number[] | readonly Dated[]): number[] {
  const all = isDated(flows) ? dated(flows) : yearly(flows);
  need(allFinite(...all.map((f) => f.amount)), 'Every cash flow has to be a number.');
  return zeros(all).map(Math.expm1);
}
/** With several to choose from, the one nearest 10%, because that is where a spreadsheet starts looking. */
const usual = (all: readonly number[]): number | null => (all.length ? all.reduce((a, b) => (Math.abs(b - 0.1) < Math.abs(a - 0.1) ? b : a)) : null);

/** The rate at which a list of flows is worth nothing in total. Null when there is none. `irrReport` says whether there are more. */
export const irr = (flows: readonly number[]): number | null => usual(rates(flows));
/** The same for flows with dates, as a yearly rate. */
export const xirr = (flows: readonly Dated[]): number | null => usual(rates(flows));

export interface IrrReport { rate: number | null; /** Every rate that works, lowest first. */ all: number[]; say: Rich }
/** The IRR with what to make of it: whether there is one, and whether it is the only one. */
export function irrReport(flows: readonly number[] | readonly Dated[]): IrrReport {
  const all = rates(flows), rate = usual(all), shown = (r: number) => pct(roundTo(r, 4));
  const amounts = isDated(flows) ? flows.map((f) => f.amount) : flows;
  const words = rate !== null && all.length === 1 ? `The IRR is ${shown(rate)}. At that rate, what comes back is worth exactly what went in.`
    : rate !== null ? `There are ${all.length} answers, ${list(all.map(shown))}, because the cash changes direction more than once. Compare net present values here.`
    : amounts.some((x) => x > 0) && amounts.some((x) => x < 0) ? 'There is no IRR. These flows are not worth zero at any rate. Compare net present values here.'
    : 'There is no IRR. All the cash goes the same way, so there is nothing to compare.';
  return { rate, all, say: words };
}

// ------------------------------------------------------------------------------------------------ loans

export interface Loan {
  amount: number;
  /** The yearly rate as a bank quotes it. */
  rate: number;
  years: number;
  /** Payments a year. 12 unless you say. */
  perYear?: number;
  /** Still owed at the end and paid with the last payment. The whole amount makes it interest-only. */
  balloon?: number;
}
export interface LoanRow { n: number; opening: number; payment: number; interest: number; principal: number; closing: number }

/** The level payment that pays a loan down to its balloon. */
export function loanPayment({ amount, rate, years, perYear = 12, balloon = 0 }: Loan): number {
  const count = years * perYear, i = rate / perYear;
  need(amount > 0, 'A loan has to be for more than nothing.');
  need(rate >= 0, 'A loan needs an interest rate of zero or more.');
  need(count >= 1 && same(count, Math.round(count)), 'A loan has to run for a whole number of payments.');
  need(balloon >= 0 && balloon <= amount, 'What is left at the end has to be between nothing and the whole loan.');
  return (amount - balloon / growthFactor(i, count)) / annuity(1, i, count);
}
/** Every payment split into interest and principal, and what is still owed after it. */
export function loanSchedule(loan: Loan): { payment: number; rows: LoanRow[]; interest: number } {
  const { amount, rate, years, perYear = 12, balloon = 0 } = loan, payment = loanPayment(loan), count = Math.round(years * perYear), rows: LoanRow[] = [];
  let opening = amount;
  for (let n = 1; n <= count; n++) {
    const interest = (opening * rate) / perYear, closing = n === count ? 0 : opening - (payment - interest);
    rows.push({ n, opening, payment: payment + (n === count ? balloon : 0), interest, principal: opening - closing, closing });
    opening = closing;
  }
  return { payment, rows, interest: sum(rows.map((r) => r.interest)) };
}
