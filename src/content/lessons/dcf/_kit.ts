/** What the lessons on discounted cash flow share: the short ways to write one, and a few helpers for numbers. */
import { say } from '~/core/fmt';
import { $ } from '~/learn/kit';

export * from '~/learn/kit';
export { last, range, same, sum } from '~/core/num';

/** No two of these can be taken for each other. A wrong answer that two mistakes lead to would name the wrong one half of the time. */
export const apart = (gap: number, ...xs: number[]): boolean => xs.every((a, i) => xs.slice(i + 1).every((b) => Math.abs(a - b) > gap));
/** Whole millions, for amounts the text calls about right: "$631m". */
export const near = (x: number): string => $(Math.round(x));
/** A number in a line of working, without the dust that sums leave behind: 7, 1.35, 0.6499. */
export const n = (x: number, decimals = 2): string => say(x, 'num', decimals);
