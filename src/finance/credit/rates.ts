/**
 * Interest rates and what they do to a company: the yield curve, a loan that floats, a swap that fixes it, and the price a buyer can pay.
 * Rates are yearly fractions and money is in millions of dollars. "Base rate" is the rate a floating loan follows, which in the US is SOFR.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { say as fmt } from '~/core/fmt';
import { lerp } from '~/core/num';
import { $, pct } from '../events/words';
import { annuity, cagr, growthFactor, need, plus, times, work, type Working } from '../tvm';
import { points } from './bond';

export interface CurvePoint { years: number; yield: number }
/** `humped` when the highest yield is in the middle, a quarter of a point or more above both ends, and `dipped` when the lowest one is, as far below them. Otherwise the two ends decide. */
export interface CurveReading { shape: 'normal' | 'flat' | 'upside down' | 'humped' | 'dipped'; /** Longest yield less shortest. */ slope: number; forwards: { from: number; to: number; rate: number; say: Rich }[]; chart: ChartSpec; steps: Working[]; say: Rich }
const span = (years: number): string => (years < 1 ? `${fmt(years * 12, 'int')} ${Math.round(years * 12) === 1 ? 'month' : 'months'}` : `${fmt(years, 'num', years % 1 ? 1 : 0)} ${years === 1 ? 'year' : 'years'}`);
const term = (years: number): string => (years < 1 ? `${fmt(years * 12, 'int')}-month` : `${fmt(years, 'num', years % 1 ? 1 : 0)}-year`);
function sorted(curve: readonly CurvePoint[]): CurvePoint[] { need(curve.length >= 2 && curve.every((p) => p.years > 0 && p.yield > -1) && new Set(curve.map((p) => p.years)).size === curve.length, 'A curve needs two or more yields, each for a different time.'); return [...curve].sort((a, b) => a.years - b.years); }
/** The yield for a time between two points, on a straight line. Before the first and after the last it stays where it is. */
export function yieldFor(curve: readonly CurvePoint[], years: number): number {
  const c = sorted(curve), i = c.findIndex((p) => p.years >= years);
  if (i === 0) return c[0]!.yield; if (i < 0) return c[c.length - 1]!.yield;
  const a = c[i - 1]!, b = c[i]!; return lerp(a.yield, b.yield, (years - a.years) / (b.years - a.years));
}
/**
 * What a curve says. A forward is the rate for a later stretch that makes one long loan pay the same as a short one followed by another. Each yield is read as
 * what a single payment at the end earns a year, which is close enough for a conversation and not how a trading desk builds a curve.
 */
export function readCurve(curve: readonly CurvePoint[]): CurveReading {
  const c = sorted(curve), a = c[0]!, z = c[c.length - 1]!, slope = z.yield - a.yield, NEAR = 0.0025 - 1e-12;
  const top = c.reduce((x, y) => (y.yield > x.yield ? y : x)), low = c.reduce((x, y) => (y.yield < x.yield ? y : x)), above = top.yield - Math.max(a.yield, z.yield), below = Math.min(a.yield, z.yield) - low.yield;
  const shape = Math.max(above, below) >= NEAR ? (above >= below ? 'humped' : 'dipped') : Math.abs(slope) < NEAR ? 'flat' : slope > 0 ? 'normal' : 'upside down';
  const forwards = c.slice(1).map((to, i) => { const from = c[i]!, rate = cagr(growthFactor(from.yield, from.years), growthFactor(to.yield, to.years), to.years - from.years); return { from: from.years, to: to.years, rate, say: `Lending for ${span(to.years)} pays ${pct(to.yield)} a year and lending for ${span(from.years)} pays ${pct(from.yield)}. So the time between them has to pay ${pct(rate)}.` }; });
  const steps = [work('Slope', slope, 'pct', `Take the ${term(a.years)} yield off the ${term(z.years)} yield.`, `${pct(z.yield)} - ${pct(a.yield)} = ${pct(slope)}`)];
  return { shape, slope, forwards, steps, chart: { kind: 'line', title: 'Yield curve', x: c.map((p) => span(p.years)), unit: 'pct', series: [{ name: 'Yield', values: c.map((p) => p.yield) }] }, say: shape === 'humped' ? `The curve has a hump. Lending for ${span(top.years)} pays ${pct(top.yield)}, which is more than ${pct(a.yield)} for ${span(a.years)} and ${pct(z.yield)} for ${span(z.years)}.` : shape === 'dipped' ? `The curve dips in the middle. Lending for ${span(low.years)} pays ${pct(low.yield)}, which is less than ${pct(a.yield)} for ${span(a.years)} and ${pct(z.yield)} for ${span(z.years)}.` : shape === 'normal' ? `The curve is normal. Lending for ${span(z.years)} pays ${points(slope)} more than lending for ${span(a.years)}.` : shape === 'flat' ? 'The curve is flat. Long loans pay about the same as short ones.' : `The curve is upside down. Lending for ${span(z.years)} pays ${points(-slope)} less than lending for ${span(a.years)}, so investors expect short rates to fall.` };
}

export interface LoanMix { /** Debt that follows the base rate, and what it pays on top. */ floating: number; margin: number; /** The base rate counts as at least this. */ floor?: number; fixed?: number; fixedRate?: number; ebitda?: number }
/** The yearly bill at different base rates. The first one is where rates are today. */
export function rateChange(l: LoanMix, bases: readonly number[]): { rows: { base: number; floating: number; fixed: number; total: number; coverage: number | null; change: number }[]; /** What one point more on today’s base rate costs in a year. Less than a whole point of the loan when a floor holds it up. */ perPoint: number; /** The base rate at which floating costs the same as the fixed rate. Null when a floor keeps the loan above it at every base rate. */ even: number | null; steps: Working[]; say: Rich } {
  const { floating, margin, floor = -1, fixed = 0, fixedRate, ebitda } = l; need(floating >= 0 && fixed >= 0 && floating + fixed > 0 && margin >= 0 && bases.length > 0, 'There has to be some debt, a margin that is not below zero, and at least one base rate.'); need(fixed === 0 || fixedRate !== undefined, 'Fixed debt needs its rate.');
  const steady = fixed * (fixedRate ?? 0), bill = (base: number) => floating * (Math.max(base, floor) + margin), today = Math.max(bases[0]!, floor), next = Math.max(bases[0]! + 0.01, floor), now = bill(bases[0]!) + steady, perPoint = floating * (next - today), meet = fixedRate === undefined ? null : fixedRate - margin, never = meet !== null && meet < floor - 1e-12, even = never ? null : meet;
  const rows = bases.map((base) => { const f = bill(base), total = f + steady; return { base, floating: f, fixed: steady, total, coverage: ebitda !== undefined && total > 0 ? ebitda / total : null, change: total - now }; }), first = rows[0]!, last = rows[rows.length - 1]!;
  const steps = [
    ...(floating > 0 ? [work('Interest today, floating', first.floating, 'usdm', floor > bases[0]! ? `The base rate is ${pct(bases[0]!)}, but the loan counts it as at least ${pct(floor)}. Add the margin and multiply by the loan.` : 'Add the margin to the base rate and multiply by the loan.', `${$(floating)} * (${pct(today)} + ${pct(margin)}) = ${$(first.floating)}`)] : []),
    ...(fixed > 0 ? [work('Interest, fixed', steady, 'usdm', 'This one stays the same whatever rates do.', `${$(fixed)} * ${pct(fixedRate!)} = ${$(steady)}`)] : []),
    ...(floating > 0 ? [next - today > 0.01 - 1e-12 ? work('One point more costs', perPoint, 'usdm', 'Only the floating part moves.', `${$(floating)} * 1% = ${$(perPoint)}`)
      : next - today < 1e-12 ? work('One point more costs', 0, 'usdm', `The base rate is ${pct(bases[0]!)}. One point more does not get it past the floor of ${pct(floor)}, so the bill stays the same.`)
      : work('One point more costs', perPoint, 'usdm', `The loan already counts ${pct(floor)}, so only what lies above that is new.`, `${$(floating)} * (${pct(next)} - ${pct(floor)}) = ${$(perPoint)}`)] : []),
    ...(first.coverage !== null ? [work('EBITDA over interest, today', first.coverage, 'x', first.coverage > 0 ? 'How many times the year’s earnings pay the bill.' : 'There are no earnings to pay the bill with.', `${$(ebitda!)} / ${$(first.total)} = ${times(first.coverage)}`)] : []),
    ...(even !== null && floating > 0 ? [work('Base rate at which both cost the same', even, 'pct', 'Take the margin off the fixed rate.', `${pct(fixedRate!)} - ${pct(margin)} = ${pct(even)}`)] : []),
  ];
  return { rows, perPoint, even, steps, say: `At a base rate of ${pct(first.base)} the interest is ${$(first.total)} a year.${rows.length > 1 ? ` At ${pct(last.base)} it is ${$(last.total)}.` : ''}${last.coverage !== null && rows.length > 1 ? (ebitda! > 0 ? ` EBITDA covers it ${times(last.coverage)} then${first.coverage === null ? '. Today there is no interest to cover.' : `, against ${times(first.coverage)} today.`}` : ' There is no EBITDA to pay it with.') : ''}${never && floating > 0 ? ` With its floor the loan never costs less than ${pct(floor + margin)}, so it costs more than the fixed rate of ${pct(fixedRate!)} whatever the base rate does.` : ''}` };
}

/** What a buyer can pay when lenders want EBITDA to cover the interest so many times. The fund puts in the same amount each time, so the whole change comes from the debt. */
export function buyerPrice({ ebitda, coverage, equity, rates }: { ebitda: number; coverage: number; equity: number; rates: readonly number[] }): { rows: { rate: number; interest: number; debt: number; price: number; multiple: number }[]; steps: Working[]; say: Rich } {
  need(ebitda > 0 && coverage > 0 && equity >= 0 && rates.length > 0 && rates.every((r) => r > 0), 'EBITDA, the coverage and the rates have to be above zero.');
  const interest = ebitda / coverage, rows = rates.map((rate) => ({ rate, interest, debt: interest / rate, price: interest / rate + equity, multiple: (interest / rate + equity) / ebitda })), a = rows[0]!, b = rows[rows.length - 1]!;
  const steps = [work('Interest it can pay', interest, 'usdm', 'Divide EBITDA by the coverage lenders ask for.', `${$(ebitda)} / ${times(coverage)} = ${$(interest)}`), ...rows.flatMap((r) => [work(`Debt at ${pct(r.rate)}`, r.debt, 'usdm', 'Divide that interest by the rate.', `${$(interest)} / ${pct(r.rate)} = ${$(r.debt)}`), work(`Price at ${pct(r.rate)}`, r.price, 'usdm', `Add the fund’s own money. That is ${times(r.multiple)} EBITDA.`, `${plus([r.debt, equity])} = ${$(r.price)}`)])];
  return { rows, steps, say: rows.length > 1 ? `At ${pct(a.rate)} the buyer can pay ${$(a.price)}, or ${times(a.multiple)} EBITDA. ${Math.abs(b.rate - a.rate) < 1e-12 ? 'The rate stays the same, and so does the price.' : `At ${pct(b.rate)} the same EBITDA carries ${b.rate > a.rate ? 'less' : 'more'} debt, and the price is ${$(b.price)}, or ${times(b.multiple)}.`}` : `The buyer can pay ${$(a.price)}, or ${times(a.multiple)} EBITDA.` };
}

export interface SwapInput { notional: number; /** What the company pays on the swap. */ fixed: number; /** The base rate in each year. The bank pays this one. */ bases: readonly number[]; /** Margin on the company’s own floating loan of the same size. */ margin: number }
/** A floating loan and a swap that turns it into a fixed one. Only the difference between the two rates changes hands. */
export function swapFlows({ notional, fixed, bases, margin }: SwapInput): { rows: { year: number; base: number; loan: number; receives: number; pays: number; /** From the bank, or to it if below zero. */ settles: number; total: number }[]; allIn: number; steps: Working[]; say: Rich } {
  need(notional > 0 && margin >= 0 && bases.length > 0, 'A swap needs an amount and at least one year.');
  const rows = bases.map((base, i) => { const loan = notional * (base + margin), receives = notional * base, pays = notional * fixed; return { year: i + 1, base, loan, receives, pays, settles: receives - pays, total: loan - receives + pays }; }), allIn = fixed + margin, r = rows[0]!, same = Math.abs(r.settles) < 1e-9;
  const steps = [work('Interest on the loan, year 1', r.loan, 'usdm', 'The loan still floats.', `${$(notional)} * (${pct(r.base)} + ${pct(margin)}) = ${$(r.loan)}`), work('Settled on the swap, year 1', r.settles, 'usdm', `The bank pays the base rate and the company pays the fixed one. ${same ? 'The two rates are the same, so nobody owes anything' : `The ${r.settles > 0 ? 'bank' : 'company'} owes the difference`}.`, `${$(notional)} * (${pct(r.base)} - ${pct(fixed)}) = ${$(r.settles)}`), same ? work('All in, year 1', r.total, 'usdm', 'Nothing changes hands on the swap, so only the interest on the loan is left.') : work('All in, year 1', r.total, 'usdm', r.settles > 0 ? 'Interest on the loan less what comes in on the swap.' : 'Interest on the loan plus what the company pays on the swap.', `${$(r.loan)} ${r.settles > 0 ? '-' : '+'} ${$(Math.abs(r.settles))} = ${$(r.total)}`), work('Rate it really pays', allIn, 'pct', 'The base rate cancels out. What stays is the fixed rate and the margin.', `${pct(fixed)} + ${pct(margin)} = ${pct(allIn)}`)];
  return { rows, allIn, steps, say: `Whatever the base rate does, the company pays ${pct(allIn)} on ${$(notional)}, which is ${$(notional * allIn)} a year.` };
}
/** What the swap is worth to the company once the market’s fixed rate has moved. It gains when rates go up, because it locked in the old one. */
export function swapValue({ notional, fixed, now, years }: { notional: number; fixed: number; now: number; years: number }): { value: number; steps: Working[]; say: Rich } {
  need(notional > 0 && years > 0 && now > -1, 'A swap needs an amount and some years to run.');
  const yearly = notional * (now - fixed), value = yearly === 0 ? 0 : annuity(yearly, now, years);
  const steps = [work('Saved each year', yearly, 'usdm', 'A new swap would cost today’s rate. This one costs the old one.', `${$(notional)} * (${pct(now)} - ${pct(fixed)}) = ${$(yearly)}`), work('Worth today', value, 'usdm', `Discount ${span(years)} of that at today’s rate.`)];
  return { value, steps, say: Math.abs(value) < 1e-9 ? 'The rate has not moved, so the swap is worth nothing to either side.' : value > 0 ? `The swap is worth ${$(value)} to the company. Leaving it early would bring that in.` : `The swap is worth ${$(-value)} to the bank. Leaving it early would cost the company that much.` };
}
