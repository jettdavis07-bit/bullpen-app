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
export const plus = (xs: readonly number[], write: (x: number) => string = $): string => xs.map((x, i) => (i === 0 ? write(x) : `${x < 0 || Object.is(x, -0) ? '-' : '+'} ${write(Math.abs(x))}`)).join(' ');
export const sh = (x: number): string => say(x, 'shares', Math.abs(x * 10 - Math.round(x * 10)) < 1e-6 ? 1 : 2);

const needRate = (rate: number): void => need(Number.isFinite(rate) && rate > -1, 'A rate has to be above -100%.');
/** Two rates that are the same to a person. A computer can leave a hair between them: 5% less 1% less 1% is 3.0000000000000002%. */
const HAIR = 1e-9;
/** Payments that grow this fast forever have no end to their value at this rate. */
export const outgrows = (growth: number, rate: number): boolean => rate - growth < HAIR;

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
/** How many years until money is `multiple` times what it was. With a rate below zero, how long until it is down to a half, or any other part. */
export function yearsToReach(multiple: number, rate: number): number {
  need(multiple > 0, 'Money cannot grow to nothing or less.');
  needRate(rate);
  need(multiple === 1 || (multiple > 1 ? rate > 0 : rate < 0), rate === 0 ? 'At a rate of zero, money never changes.' : rate > 0 ? 'At a rate above zero, money never shrinks.' : 'At a rate below zero, money never grows.');
  return multiple === 1 ? 0 : Math.log(multiple) / Math.log1p(rate);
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
  need(!outgrows(growth, rate), `Payments that grow ${pct(growth)} a year forever cannot be valued at a rate of ${pct(rate)}. The rate has to be above the growth.`);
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
/** Where the cash changes direction: the places of the flows that go the other way from the one before. */
const turns = (flows: readonly Flow[]): number[] => flows.flatMap((f, i) => (i > 0 && f.amount * flows[i - 1].amount < 0 ? [i] : []));

/**
 * Every log rate (the natural log of 1 + rate) where the flows are worth nothing in total, lowest first.
 * Flows that change direction once have exactly one. With more changes, taking the slope around one of them removes that change, so the
 * places where the slope is zero can be found the same way, and between two of those the value crosses zero at most once. None can be missed:
 * past the two ends of the search, the first flow or the last one weighs more than all the others together.
 */
function zeros(given: readonly Flow[]): number[] {
  const flows = given.filter((f) => f.amount !== 0), [turn] = turns(flows), n = flows.length;
  if (turn === undefined) return [];
  const first = flows[0].at, end = flows[n - 1].at, all = sum(flows.map((f) => Math.abs(f.amount)));
  /** How far to look on the side where `one` weighs most. The nearest other flow is `gap` away, and one more keeps the answer off the end itself. */
  const edge = (one: number, gap: number): number => 1 + Math.max(0, Math.log((all - Math.abs(one)) / Math.abs(one)) / gap), low = -edge(flows[n - 1].amount, end - flows[n - 2].at), high = edge(flows[0].amount, flows[1].at - first);
  /** Worth at a log rate, seen from whichever end keeps the numbers small. Only its sign and its size next to the parts matter. */
  const parts = (u: number) => flows.map((f) => f.amount * Math.exp(-(f.at - (u >= 0 ? first : end)) * u));
  const worth = (u: number): number => { const p = parts(u), total = sum(p); return Math.abs(total) <= 1e-12 * sum(p.map(Math.abs)) ? 0 : total; };
  const pivot = (flows[turn].at + flows[turn - 1].at) / 2;
  const stops = [low, ...zeros(flows.map((f) => ({ at: f.at, amount: f.amount * (pivot - f.at) }))).filter((u) => u > low && u < high), high];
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
  const byDay = new Map<number, number[]>();
  for (const f of flows) { const at = yearsBetween(flows[0].on, f.on); byDay.set(at, [...(byDay.get(at) ?? []), f.amount]); }
  // What goes in and out on one day is one flow. Two that cancel leave nothing, whatever hair the computer leaves between them.
  const net = (xs: readonly number[]): number => { const total = sum(xs); return Math.abs(total) <= 1e-12 * sum(xs.map(Math.abs)) ? 0 : total; };
  return [...byDay].map(([at, xs]) => ({ at, amount: net(xs) })).sort((a, b) => a.at - b.at);
}
const isDated = (flows: readonly number[] | readonly Dated[]): flows is readonly Dated[] => typeof flows[0] === 'object';
/** The flows that move any cash, in order. */
function moves(flows: readonly number[] | readonly Dated[]): Flow[] {
  const all = isDated(flows) ? dated(flows) : yearly(flows);
  need(allFinite(...all.map((f) => f.amount)), 'Every cash flow has to be a number.');
  return all.filter((f) => f.amount !== 0);
}
/** A yearly rate for ten times the money overnight is a number with hundreds of digits, which a computer cannot hold. Those are left out. */
const rates = (flows: readonly number[] | readonly Dated[]): number[] => zeros(moves(flows)).map(Math.expm1).filter(Number.isFinite);
/** With several to choose from, the one nearest 10%, because that is where a spreadsheet starts looking. */
const usual = (all: readonly number[]): number | null => (all.length ? all.reduce((a, b) => (Math.abs(b - 0.1) < Math.abs(a - 0.1) ? b : a)) : null);

/** The rate at which a list of flows is worth nothing in total. Null when there is none. `irrReport` says whether there are more. */
export const irr = (flows: readonly number[]): number | null => usual(rates(flows));
/** The same for flows with dates, as a yearly rate. */
export const xirr = (flows: readonly Dated[]): number | null => usual(rates(flows));

export interface IrrReport { rate: number | null; /** Every rate that works, lowest first. */ all: number[]; say: Rich }
/** The IRR with what to make of it: whether there is one, and whether it is the only one. */
export function irrReport(flows: readonly number[] | readonly Dated[]): IrrReport {
  const all = rates(flows), rate = usual(all), shown = (r: number) => (r > 100 ? 'more than 10,000%' : r < -0.9999 ? 'close to -100%' : pct(roundTo(r, 4)));
  const left = moves(flows), changes = turns(left).length, days = left.length ? Math.round((left[left.length - 1].at - left[0].at) * 365) : 0, soon = days > 0 && days <= 31 ? ` All of this happens within ${days === 1 ? 'a day' : `${days} days`}, so a rate for a whole year says little.` : '';
  const words = rate !== null && all.length === 1 ? `The IRR is ${shown(rate)}. At ${rate > 100 || rate < -0.9999 ? 'the exact rate' : 'that rate'}, what comes back is worth exactly what went in.${soon}`
    : rate !== null ? `There are ${all.length} answers, ${list(all.map(shown))}, because the cash changes direction more than once. Compare net present values here.`
    : !left.length ? (flows.some((f) => (typeof f === 'number' ? f : f.amount) !== 0) ? 'There is no IRR. What goes in comes back on the same day, so the flows are worth zero at every rate.' : 'There is no IRR. No cash moves at all.')
    : changes % 2 ? 'The IRR is too large to write down, because so much comes back so soon. Look at the gain itself.' // an odd number of changes always has an answer
    : changes ? 'There is no IRR. These flows are not worth zero at any rate. Compare net present values here.'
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
  need(years > 0 && perYear > 0 && count >= 1 && same(count, Math.round(count)), 'A loan has to run for a whole number of payments.');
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

// ------------------------------------------------------------------------------------------------ with the working

const fine = (x: number): string => say(x, 'usdm', 2);
const power = (base: string, n: string): string => (n === '1' ? base : `${base}^${n}`);
/** "(1 + 8%)", "(1 - 5%)" when money shrinks, and "(1 + 8% / 12)" for a month. */
const onePlus = (rate: number, perYear = 1): string => `(1 ${rate < 0 ? '-' : '+'} ${pct(Math.abs(rate))}${perYear === 1 ? '' : ` / ${perYear}`})`;
/** What $1 grows to, written out: "(1 + 8%)^5", or "(1 + 8% / 12)^60" for months. */
const grows = (rate: number, years: number, perYear = 1): string => (perYear === Infinity ? `e^(${pct(rate)} * ${num(years)})` : power(onePlus(rate, perYear), num(years * perYear)));
const often = (years: number, perYear: number): string => (perYear === 1 ? '' : perYear === Infinity ? ' Interest is added at every moment, which is what the number e is for.' : ` Interest is added ${perYear} times a year, so use the rate over ${perYear}, once for each of the ${num(years * perYear)} periods.`);
const sooner = (value: number, rate: number): Working => work('With the first one today', value * (1 + rate), 'usdm', 'The first payment is today, so every payment comes one period sooner. Multiply by one plus the rate.', `${fine(value)} * ${onePlus(rate)} = ${fine(value * (1 + rate))}`);

/** The working behind the numbers above, for a drill to show. Each entry takes what the function of that name takes, and its last line is the answer. */
export const working = {
  futureValue: (amount: number, rate: number, years: number, perYear = 1): Working[] => { const value = futureValue(amount, rate, years, perYear); return [work('Future value', value, 'usdm', `${perYear === 1 ? 'Multiply by one plus the rate once for each year' : 'Multiply by what $1 would grow to'}, because interest earns interest too.${often(years, perYear)}`, `${fine(amount)} * ${grows(rate, years, perYear)} = ${fine(value)}`)]; },
  presentValue: (amount: number, rate: number, years: number, perYear = 1): Working[] => { const value = presentValue(amount, rate, years, perYear); return [work('Present value', value, 'usdm', `Divide by what $1 would grow to in the same time.${often(years, perYear)}`, `${fine(amount)} / ${grows(rate, years, perYear)} = ${fine(value)}`)]; },
  effectiveRate: (nominal: number, perYear: number): Working[] => { const value = effectiveRate(nominal, perYear); return [work('Rate for a whole year', value, 'pct', perYear === 1 ? 'Interest is added once a year, so the two rates are the same.' : `See what $1 grows to in a year when interest is added ${perYear === Infinity ? 'at every moment' : `${perYear} times`}, and take off the $1 you started with.`, perYear === 1 ? undefined : `${perYear === Infinity ? `e^(${pct(nominal)})` : grows(nominal, 1, perYear)} - 1 = ${pct(value)}`)]; },
  cagr: (from: number, to: number, years: number): Working[] => { const value = cagr(from, to, years); return [work('Growth a year', value, 'pct', years === 1 ? 'Divide the end by the start and take off one.' : 'Divide the end by the start. Raise that to one over the years, which leaves a single year of it, and take off one.', `${years === 1 ? `${fine(to)} / ${fine(from)}` : `(${fine(to)} / ${fine(from)})^(1 / ${num(years)})`} - 1 = ${pct(value)}`)]; },
  yearsToDouble: (rate: number): Working[] => { const { quick, exact } = yearsToDouble(rate); return [work('Rule of 72', quick, 'years', 'Divide 72 by the rate in percent.', `72 / ${num(rate * 100)} = ${num(quick)}`), work('Exactly', exact, 'years', 'A calculator does it with logarithms.', `ln(2) / ln(1 + ${pct(rate)}) = ${num(exact)}`)]; },
  perpetuity: (payment: number, rate: number, { growth = 0, due = false }: Payments = {}): Working[] => { const value = perpetuity(payment, rate, { growth }); return [work('Payments forever', value, 'usdm', growth ? 'Divide the first payment by the rate less the growth.' : 'Divide one payment by the rate.', `${fine(payment)} / ${growth ? `(${plus([rate, -growth], pct)})` : pct(rate)} = ${fine(value)}`), ...(due ? [sooner(value, rate)] : [])]; },
  annuity: (payment: number, rate: number, count: number, { growth = 0, due = false }: Payments = {}): Working[] => {
    const value = annuity(payment, rate, count, { growth }), steps: Working[] = [], n = num(count);
    if (Math.abs(rate - growth) < HAIR) steps.push(work('Payments that stop', value, 'usdm', rate ? 'Each payment grows as fast as it is discounted, so all of them are worth the same today.' : 'At a rate of zero, waiting costs nothing, so add the payments up.', `${n} * ${fine(payment)}${rate ? ` / ${onePlus(rate)}` : ''} = ${fine(value)}`));
    else if (rate > growth) {
      const forever = perpetuity(payment, rate, { growth }), rest = forever - value;
      steps.push(...working.perpetuity(payment, rate, { growth }), work('The ones that never come', rest, 'usdm', `These payments stop after ${say(count, 'int')}. ${growth ? `By then the rest would have ${growth > 0 ? 'grown' : 'shrunk'}.` : `The rest would still be worth ${fine(forever)} at that point.`} Work out what that is today.`, `${fine(forever)}${growth ? ` * ${power(onePlus(growth), n)}` : ''} / ${grows(rate, count)} = ${fine(rest)}`), work('Payments that stop', value, 'usdm', 'Take them off.', `${plus([forever, -rest], fine)} = ${fine(value)}`));
    } else steps.push(work('Payments that stop', value, 'usdm', 'The payments grow faster than they are discounted, so each one is worth more today than the one before. Use the formula for payments that grow and then stop.', `${fine(payment)} * (${power(`(${onePlus(growth)} / ${onePlus(rate)})`, n)} - 1) / (${plus([growth, -rate], pct)}) = ${fine(value)}`));
    return due ? [...steps, sooner(value, rate)] : steps;
  },
  npv: (rate: number, flows: readonly number[], o: Timing = {}): Working[] => { const { rows, total } = discountTable(rate, flows, o); return [{ ...work('Net present value', total, 'usdm', `Divide each flow by what $1 would grow to by then, and add them up. The first one is today, so it stays as it is.${o.mid ? ' The others come in over the year, so they count from the middle of it.' : ''}`), show: { type: 'table', head: ['', 'Cash', 'Years away', 'Factor', 'Worth today'], rows: rows.map((r, i) => [i ? `Year ${i}` : 'Today', fine(r.flow), num(r.t, 1), num(r.factor, 4), fine(r.value)]) } }]; },
  irr: (flows: readonly number[]): Working[] => {
    const { rate, all, say: words } = irrReport(flows), others = all.length > 1 ? ` ${words}` : '';
    need(rate !== null, words);
    const { rows } = discountTable(rate, flows), some = rows.filter((r) => r.flow !== 0), [first, end] = some;
    return [some.length === 2 ? work('IRR', rate, 'pct', 'Only two flows, so this is growth from one to the other.', `${end.t - first.t === 1 ? `${fine(Math.abs(end.flow))} / ${fine(Math.abs(first.flow))}` : `(${fine(Math.abs(end.flow))} / ${fine(Math.abs(first.flow))})^(1 / ${end.t - first.t})`} - 1 = ${pct(rate)}`)
      : { ...work('IRR', rate, 'pct', `No simple formula gives this, so a spreadsheet tries one rate after another. Discounted at ${pct(rate)}, the flows add up to nothing.${others}`), show: { type: 'table', head: ['', 'Cash', 'Worth today'], rows: rows.map((r, i) => [i ? `Year ${i}` : 'Today', fine(r.flow), fine(r.value)]) } }];
  },
  loanPayment: (loan: Loan): Working[] => {
    const { amount, rate, years, perYear = 12, balloon = 0 } = loan, value = loanPayment(loan), count = Math.round(years * perYear), i = rate / perYear, factor = annuity(1, i, count), each = perYear === 1 ? pct(rate) : `${pct(rate)} / ${perYear}`, late = balloon / growthFactor(i, count);
    return [
      ...(balloon ? [work('Paid by the payments', amount - late, 'usdm', `The ${fine(balloon)} left for the end is worth ${fine(late)} today. The payments have to cover the rest.`, `${plus([amount, -late], fine)} = ${fine(amount - late)}`)] : []),
      ...(rate ? [work('Worth of $1 a payment', factor, 'num', `A row of ${say(count, 'int')} payments of $1 each is worth ${ps(factor)} today.`, `(1 - 1 / ${grows(rate, years, perYear)}) / ${perYear === 1 ? each : `(${each})`} = ${num(factor, 4)}`)] : []),
      work('Payment', value, 'usdm', rate ? 'Divide what the payments have to cover by that.' : 'There is no interest, so split it evenly.', `${fine(amount - late)} / ${rate ? num(factor, 4) : say(count, 'int')} = ${fine(value)}`),
    ];
  },
};
