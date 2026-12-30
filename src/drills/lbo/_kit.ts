/** What the buyout drills share: a deal told by its first and last day and run through the engine, and amounts written with the decimals they need. */
import { range, roundTo } from '~/core/num';
import { runLbo, type LboResult } from '~/finance/lbo';
import { estimateIrr } from '~/finance/returns';
import { $, step, x as times, type Step } from '../kit';
import { places } from '../acct/_kit';

export { ask, blank, cardSteps, deal, draw, gaveUp, places, whole, type Card } from '../acct/_kit';

/** "$12m", "$12.5m", "$12.25m": as many decimals as it takes, so that the sums on the page add up. */
export const usd = (x: number): string => $(x, places(x));
/** "2.5x", and "2.48x" where one decimal would hide something. */
export const mx = (x: number): string => times(x, 2);

/** An IRR counts within a point, the way people say it at a table. */
export const POINT = { abs: 0.01 };
export const POINTS = 'An IRR within one point counts.';
/** From a multiple and years to a yearly rate the way it is done at a table, between two pairs worth knowing, and then exactly. */
export function toIrr(moic: number, years: number): Step[] {
  const between = estimateIrr(roundTo(moic, 6), years).steps, round = roundTo(Math.round(moic * 2) / 2, 1), known = Math.abs(moic - round) < 0.02 ? estimateIrr(round, years).steps : [];
  // A multiple that is almost one of the pairs is that pair, and there is nothing to share out between two of them
  return (known.length === 2 ? [known[0], between[between.length - 1]] : between).map((s) => step(s.say.replace(' is about 0%', ' is 0%')));
}

/** A deal told by its two ends: what it was bought and sold for, and what it owed on both days. */
export interface Ends { ebitda: readonly [number, number]; multiple: readonly [number, number]; debt: readonly [number, number]; years?: number; revenue?: readonly [number, number]; /** Paid on the first day, in dollars. */ fees?: number }
/**
 * Runs it through the engine. These questions say how much debt is left at the end, so interest and tax are nothing here, and capital
 * spending is whatever leaves that much for the lenders.
 */
export function buyout({ ebitda: [e0, e1], multiple: [m0, m1], debt: [d0, d1], years = 5, revenue: [r0, r1] = [e0 * 5, e1 * 5], fees = 0 }: Ends): LboResult {
  const growth = (r1 / r0) ** (1 / years) - 1, margin = range(years).map((i) => e0 / r0 + ((e1 / r1 - e0 / r0) * (i + 1)) / years), paid = (d0 - d1) / years;
  return runLbo({
    revenue: r0, ebitda: e0, price: m0, dealFees: fees / (e0 * m0), debt: d0 > 0 ? [{ id: 'loan', name: 'Loan', kind: 'termB', amount: d0, rate: 0, sweep: true }] : [],
    plan: { years, growth, margin, capex: range(years).map((i) => margin[i] - paid / (r0 * (1 + growth) ** (i + 1))), taxRate: 0 }, exit: { year: years, multiple: m1 },
  });
}
