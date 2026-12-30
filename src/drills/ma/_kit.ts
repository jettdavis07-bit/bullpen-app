/** What the merger drills share: a deal looked at in one year, earnings per share written the way people say them, and two sums that no engine has: a bank's success fee, and what a seller owes for a broken promise. */
import { fmt, say } from '~/core/fmt';
import { roundTo, sum } from '~/core/num';
import type { Rng } from '~/core/rng';
import { runMerger, type MergerInput, type MergerLineId } from '~/finance/merger';

export { ask, blank, cardSteps, deal, draw, gaveUp, places, whole, type Card } from '../acct/_kit';
export { mx, usd } from '../lbo/_kit';
export { sh } from '~/finance/tvm';

export const TAX = 0.25;
/** Earnings of one share, always with both cents: "$2.10". */
export const each = (x: number): string => fmt(x, 'ps', { parens: false });

/** A percentage with the decimals it needs, up to two: "6%", "6.25%", "1.5%". */
export const fine = (x: number): string => say(roundTo(x, 4), 'pct', 2);
/** "$75,000": an amount in millions that is small enough to write out. */
export const dollars = (millions: number): string => `$${Math.round(millions * 1_000_000).toLocaleString('en-US')}`;

/** A buyer in round numbers: shares in millions, earnings of one share, and how many times earnings it trades at. */
export function buyer(rng: Rng) {
  const shares = rng.pick([20, 25, 40, 50, 80, 100]), eps = rng.pick([1, 1.5, 2, 2.5, 3, 4, 5]), pe = rng.pick([10, 12, 14, 15, 16, 18, 20, 22, 24, 25]);
  return { shares, eps, pe, price: eps * pe, income: shares * eps };
}
/** One year of a deal. `cost('debt')` is what a line adds to net income after tax, so what a loan costs comes out below zero. */
export function run(input: MergerInput, year = 1) {
  const r = runMerger({ years: year, ...input }), y = r.years[year - 1];
  return { ...r, y, cost: (id: MergerLineId): number => y.lines.find((l) => l.id === id)?.after ?? 0 };
}
/** "up 5%", "down 2.5%". */
export const way = (x: number, decimals?: number): string => `${x > 0 ? 'up' : 'down'} ${fmt(Math.abs(x), 'pct', { decimals, trim: true })}`;
/** "accretive", "dilutive". */
export const verdict = (x: number): string => (x > 0 ? 'accretive' : 'dilutive');

export interface Slice { /** The part of the price this rate is for, and what it brings. */ amount: number; rate: number; fee: number }
/** What a bank is paid when a sale closes: a rate on each slice of the price, never less than `least`, with the retainers it already had taken off. */
export function successFee(price: number, { steps, least = 0, credit = 0 }: { steps: readonly { upTo?: number; rate: number }[]; least?: number; credit?: number }) {
  let from = 0;
  const slices = steps.map(({ upTo = Infinity, rate }): Slice => { const to = Math.min(price, upTo), amount = Math.max(0, to - from); from = Math.max(from, to); return { amount, rate, fee: amount * rate }; });
  const earned = sum(slices.map((s) => s.fee)), fee = Math.max(least, earned);
  return { slices, earned, fee, due: Math.max(0, fee - credit) };
}

/** What a seller pays for a loss that a broken promise caused. Only the part above `basket` counts, or all of it once the loss is past the basket when `tipping` is set. Never more than `cap`. */
export function claim(loss: number, { basket, cap, tipping = false }: { basket: number; cap: number; tipping?: boolean }) {
  const counts = loss <= basket ? 0 : tipping ? loss : loss - basket, seller = Math.min(cap, counts);
  return { counts, seller, buyer: loss - seller, capped: counts > cap };
}
