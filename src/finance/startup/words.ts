/** How startup numbers are written. Rounds are small and shares are cheap, so "$500,000" and "588,235 shares" read better than "$0.5m" and "0.59m". */
import { plain, say } from '~/core/fmt';
import { $ } from '../events/words';

const even = (x: number, digits: number): boolean => Math.abs(x * 10 ** digits - Math.round(x * 10 ** digits)) < 1e-6;
/** Less than half a dollar, in millions. A sum that should come out at nothing can leave a crumb like that. */
export const none = (x: number): boolean => Math.abs(x) < 5e-7;
/** A solver stops a hair before the answer, and $1.375 has to be written the same whether it was found or divided. */
export const neat = (x: number): number => Number(x.toPrecision(10));
/** What a solver finds, without the hair: a price of 0.37499999999997 is 0.375. */
export const clean = (x: number): number => Number(x.toPrecision(12));
/** An amount given in millions: "$500,000", "$2.25m". */
export const cash = (x: number): string => (none(x) ? $(0) : Math.abs(x) >= 1 - 5e-7 ? $(x) : `${x < 0 ? '-' : ''}$${plain(Math.abs(x) * 1e6, 0)}`);
/** The same amount in a line of math, on one scale and with the digits it takes for the sum to come out: "$0.0145m", "$2.875m". */
export const inMath = (x: number): string => (none(x) ? $(0) : Math.abs(x) >= 100 ? $(x) : `${x < 0 ? '-' : ''}$${say(Math.abs(x), 'num', Math.abs(x) < 1 ? 4 : Math.abs(x) < 10 ? 3 : 2)}m`);
/** A number of shares given in millions: "588,235", "4.8m". */
export const count = (x: number): string => (x === 0 ? '0' : Math.abs(x) >= 1 - 5e-7 ? say(x, 'shares', even(x, 1) ? 1 : 2) : plain(x * 1e6, 0));
/** A price for one share in a sentence, "$0.325", and in a line of math, where one more digit is needed for the sum to come out. */
export const price = (x: number): string => say(neat(x), 'usd', even(x, 2) ? 2 : x < 1 ? 3 : 2).replace(/^(-?\$\d[\d,]*)$/, '$1.00').replace(/(\.\d)$/, '$10');
export const exact = (x: number): string => (even(x, 2) ? price(x) : say(neat(x), 'usd', 4));
/** Two numbers next to each other, with the digits it takes to tell them apart: "$0.6973" and "$0.6974", "$1.01m" and "$1m". */
const apart = (short: (x: number) => string, unit: 'usd' | 'usdm', digits: readonly number[]) => (x: number, y: number): [string, string] => { const write = [short, ...digits.map((n) => (v: number) => say(v, unit, n))].find((w) => w(x) !== w(y)) ?? short; return [write(x), write(y)]; };
export const prices = apart(price, 'usd', [4, 5, 6, 7, 8]);
export const amounts = apart(cash, 'usdm', [2, 3, 4]);
/** Shares in a line of math: "0.5882m". */
export const many4 = (x: number): string => say(x, 'shares', 4);
/** "12 months", "9.7 months", "1 month". */
export const fmtMonths = (x: number): string => `${say(x, 'num', Math.abs(x - Math.round(x)) < 0.05 ? 0 : 1)} ${Math.abs(x - 1) < 0.05 ? 'month' : 'months'}`;
