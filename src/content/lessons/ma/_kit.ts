/** What the merger lessons share: the merger engine in one line, and the small sums that no engine has. */
import { fmt } from '~/core/fmt';
import { clamp } from '~/core/num';
import { runMerger, type MergerInput, type MergerLineId } from '~/finance/merger';

export * from '~/learn/kit';
export { n, ps } from '~/drills/kit';

/** Earnings of one share, always with both cents: "$2.00". */
export const each = (x: number): string => fmt(x, 'ps', { parens: false });

/** One deal, looked at in its first year. `cost('cash')` is what a line takes from net income or adds to it, after tax. */
export function deal(input: MergerInput) {
  const r = runMerger({ years: 1, ...input }), first = r.years[0];
  return { ...r, first, cost: (id: MergerLineId): number => first.lines.find((l) => l.id === id)?.after ?? 0 };
}

/**
 * What a sale brings when buyers who value the company differently bid against each other. The price goes up until the second-best has had enough,
 * so it is the second-highest value. With one buyer left there is nobody to beat, and the owner’s own lowest price is all that holds it up.
 */
export function lastPrice(values: readonly number[], least: number): number {
  const [best = 0, next = 0] = [...values].sort((a, b) => b - a);
  return best < least ? 0 : clamp(next, least, best);
}

/**
 * A simple poison pill. Once somebody holds `line` or more, every other holder may buy one more share for each they have, at half price.
 * Money and shares in millions. `lost` is what the crossing costs whoever did it.
 */
export function pill({ shares, price, stake, line }: { shares: number; price: number; stake: number; line: number }) {
  const set = stake >= line - 1e-9, bought = set ? (1 - stake) * shares : 0, all = shares + bought, each = (shares * price + (bought * price) / 2) / all;
  return { set, bought, shares: all, each, stake: (stake * shares) / all, lost: stake * shares * (price - each) };
}
