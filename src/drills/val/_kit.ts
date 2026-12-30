/** What the valuation drills share: ways to write a row of multiples, and the few small sums that no engine has. */
import type { Rich } from '~/core/exercise';
import { list, say } from '~/core/fmt';
import { trap, type Trap } from '~/drills/kit';

export { $, pct } from '~/finance/events/words';
export { num, plus } from '~/finance/tvm';
export { ask, blank, cardSteps, deal, draw, places, whole, type Card } from '../acct/_kit';

/** A multiple with every digit that a sum on the page needs: "8.5x", "10.25x". One that does not come out even gets two digits under ten and one above, as in the engines. */
export const times = (x: number): string => say(x, 'x', clean(0.1, x) ? 1 : clean(0.01, x) || Math.abs(x) < 10 ? 2 : 1);
/** "7x, 8x, and 9.5x", in the order they come. */
export const row = (xs: readonly number[]): string => list(xs.map(times));
export const sorted = (xs: readonly number[]): number[] => [...xs].sort((p, q) => p - q);
/** True when every number is a multiple of `step`, so that it can be worked with on paper. */
export const clean = (step: number, ...xs: number[]): boolean => xs.every((x) => Math.abs(x / step - Math.round(x / step)) < 1e-7);

/** One thing found in a company’s EBITDA, and what it does to a normal year. */
export interface Item { label: string; amount: number; /** 1 goes back on, -1 comes off, 0 stays as it is. */ way: 1 | 0 | -1; why: Rich }
export const normal = (reported: number, items: readonly Item[]): number => items.reduce((sum, i) => sum + i.way * i.amount, reported);
/** What EBITDA comes to when one of them is handled the wrong way, with a word on each. */
export const slips = (reported: number, items: readonly Item[], turn: (x: number) => number = (x) => x): Trap[] => items.map((i) => trap(turn(i.way === 0 ? normal(reported, items) + i.amount : normal(reported, items) - i.way * i.amount), i.why));
