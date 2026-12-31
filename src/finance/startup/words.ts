/** How startup numbers are written. Rounds are small and shares are cheap, so "$500,000" and "588,235 shares" read better than "$0.5m" and "0.59m". */
import { plain, say } from '~/core/fmt';
import { $ } from '../events/words';

const even = (x: number, digits: number): boolean => Math.abs(x * 10 ** digits - Math.round(x * 10 ** digits)) < 1e-6;
/** An amount given in millions: "$500,000", "$2.25m". */
export const cash = (x: number): string => (Math.abs(x) >= 1 - 5e-7 || x === 0 ? $(x) : `${x < 0 ? '-' : ''}$${plain(Math.abs(x) * 1e6, 0)}`);
/** The same amount in a line of math, on one scale and with the digits it takes for the sum to come out: "$0.0145m", "$2.875m". */
export const inMath = (x: number): string => (Math.abs(x) >= 100 || x === 0 ? $(x) : `${x < 0 ? '-' : ''}$${say(Math.abs(x), 'num', Math.abs(x) < 1 ? 4 : Math.abs(x) < 10 ? 3 : 2)}m`);
/** A number of shares given in millions: "588,235", "4.8m". */
export const count = (x: number): string => (x === 0 ? '0' : Math.abs(x) >= 1 - 5e-7 ? say(x, 'shares', even(x, 1) ? 1 : 2) : plain(x * 1e6, 0));
/** A price for one share in a sentence, "$0.325", and in a line of math, where one more digit is needed for the sum to come out. */
export const price = (x: number): string => say(x, 'usd', even(x, 2) ? 2 : x < 1 ? 3 : 2).replace(/^(-?\$\d[\d,]*)$/, '$1.00').replace(/(\.\d)$/, '$10');
export const exact = (x: number): string => (even(x, 2) ? price(x) : say(x, 'usd', 4));
/** Shares in a line of math: "0.5882m". */
export const many4 = (x: number): string => say(x, 'shares', 4);
/** "12 months", "9.7 months", "1 month". */
export const fmtMonths = (x: number): string => `${say(x, 'num', Math.abs(x - Math.round(x)) < 0.05 ? 0 : 1)} ${Math.abs(x - 1) < 0.05 ? 'month' : 'months'}`;
