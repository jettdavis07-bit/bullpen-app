/**
 * Units, words and checks that the energy engines share.
 * Volumes are barrels, mcf and boe as they are, and reserves are in millions of boe. Prices and costs for one barrel are plain dollars. Every other amount of money is in millions.
 */
import type { Block } from '~/core/exercise';
import { fmt, ordinal, say } from '~/core/fmt';
import { allFinite, need, num } from '../tvm';

/** Show this next to any of the made-up wells, producers, plants and prices in this folder. */
export const MADE_UP = 'These numbers are made up. They are about the size of real ones, and no company is behind them.';

export const MCF_PER_BOE = 6;
export const GALLONS = 42;
export const DAYS = 365;
export const HOURS = 8760;

export interface Volumes { oil?: number; /** In mcf. */ gas?: number; ngl?: number }
/** Barrels of oil equivalent. Six mcf of gas hold about as much energy as a barrel of oil, and almost never sell for as much. */
export const boe = ({ oil = 0, gas = 0, ngl = 0 }: Volumes): number => oil + ngl + gas / MCF_PER_BOE;

/** "24,000": a count, or barrels. */
export const whole = (x: number): string => say(x, 'int');
/** "$25,000": plain dollars with no cents. */
export const usd = (x: number): string => say(x, 'usd', 0);
/** "12.5m boe". */
export const mm = (x: number): string => `${say(x, 'num', Math.abs(x) < 10 ? 2 : 1)}m boe`;

const counted = (one: string) => (x: number, decimals = 1): string => { const n = num(x, decimals); return `${n} ${one}${n === '1' ? '' : 's'}`; };
/** "1 year", "2.5 years". */
export const years = counted('year');
export const months = counted('month');
/** "1,200", and "2.5" for a pace that is not a whole number. */
export const howMany = (x: number): string => (Math.abs(x - Math.round(x)) < 0.005 ? whole(x) : num(x));
/** "1 well", "1,200 wells", "2.5 wells". */
export const wells = (x: number): string => { const n = howMany(x); return `${n} well${n === '1' ? '' : 's'}`; };

/** "first", "second", and from eleven on "11th". */
export const nth = (n: number): string => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n - 1] ?? ordinal(n);

export const positive = (words: string, ...xs: readonly number[]): void => need(allFinite(...xs) && xs.every((x) => x > 0), words);
export const notBelow = (words: string, ...xs: readonly number[]): void => need(allFinite(...xs) && xs.every((x) => x >= 0), words);
/** Each has to be a share between nothing and all of it. */
export const share = (words: string, ...xs: readonly number[]): void => need(allFinite(...xs) && xs.every((x) => x >= 0 && x <= 1), words);

type Table = Extract<Block, { type: 'table' }>;
/** A table of dollars a barrel, always with cents. */
export const perUnit = (head: string[], rows: readonly (readonly [string, ...number[]])[], totals?: number[]): Table => ({ type: 'table', head, rows: rows.map(([label, ...xs]) => [label, ...xs.map((x) => fmt(x, 'ps'))]), totals });
/** The value for period `i` in a list that carries its last value on. */
export const at = (xs: readonly number[], i: number): number => xs[Math.min(i, xs.length - 1)];
