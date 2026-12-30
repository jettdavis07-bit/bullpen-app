/** What the drills on markets and credit share: moves in yields the way people say them, prices for each $100, and what a lender earns on a loan that is sold below its face value. */
import { many, say } from '~/core/fmt';
import { roundTo } from '~/core/num';

export { addsUp, ask, blank, cardSteps, deal, draw, gaveUp, places, maker, whole, type Card } from '../acct/_kit';
export { mx, usd } from '../lbo/_kit';
export { sh } from '~/finance/tvm';
export { points } from '~/finance/credit/bond';

/** A percentage with the decimals it needs, up to two: "6%", "6.25%", "1.5%". */
export const fine = (x: number): string => say(roundTo(x, 4), 'pct', 2);
/** "+0.5%", "-0.25%". For a table that shows which way something went. */
export const signed = (x: number): string => (Math.abs(x) < 1e-12 ? 'No change' : `${x > 0 ? '+' : '-'}${fine(Math.abs(x))}`);

const QUARTERS = ['', 'a quarter', 'half', 'three quarters'], ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
/** A change in a rate the way it is said: "a quarter of a point", "half a point", "one point", "two and a half points". Whole quarters only. */
export function move(x: number): string {
  const q = Math.round(Math.abs(x) * 400), full = Math.floor(q / 4), rest = q % 4;
  if (Math.abs(Math.abs(x) * 400 - q) > 1e-6 || full >= ONES.length) return many(roundTo(Math.abs(x) * 100, 2), 'point');
  if (!full) return rest === 2 ? 'half a point' : `${QUARTERS[rest]} of a point`;
  return rest ? `${ONES[full]} and ${rest === 1 ? 'a quarter' : rest === 2 ? 'a half' : 'three quarters'} points` : many(full, 'point').replace(/^\d+/, ONES[full]);
}

/** A loan of $100 that lenders pay `price` for: the discount counts as interest, spread over the years people expect it to last. */
export function allIn({ base, margin, floor = 0, price, life }: { base: number; margin: number; /** The base rate counts as at least this. */ floor?: number; price: number; life: number }) {
  const counted = Math.max(base, floor), interest = counted + margin, spread = (100 - price) / 100 / life;
  return { counted, interest, spread, total: interest + spread };
}
