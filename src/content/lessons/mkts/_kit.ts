/** What the lessons on markets and credit share: the short ways to write one, and how their results are shown. */
import { n } from '~/drills/kit';

export * from '~/learn/kit';
export { many, millions, ps } from '~/drills/kit';

/** The way people say it: "2.8 times", "3 times". */
export const times = (v: number): string => `${n(v, 1)} times`;
/** Dollars and cents, for each $100 of a bond. */
export const cents = { unit: 'usd', decimals: 2 } as const;
