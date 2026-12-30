/** What the founder lessons share: the short ways to write one, and how small amounts and parts of a company are written. */
import { say } from '~/core/fmt';
import { n } from '~/drills/kit';

export * from '~/learn/kit';
export { a as an, many, n, ps } from '~/drills/kit';

/** The way people say it: "2.5 times", "3 times". */
export const times = (v: number, decimals = 1): string => `${n(v, decimals)} times`;
/** Dollars as they are, for one customer or one bag: "$48", "$6,944". */
export const usd = (v: number): string => say(v, 'usd', Number.isInteger(+v.toFixed(6)) ? 0 : 2);
/** The same for a result. */
export const dollars = { unit: 'usd', decimals: 0 } as const;
