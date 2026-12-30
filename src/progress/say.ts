/** How chances and counts are said on this page: "7 times in 10", "three more". */
import { plain } from '~/core/fmt';

const COUNTS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** Small numbers are words, the way they are said. */
export const count = (n: number): string => COUNTS[n] ?? plain(n, 0);
/** A chance as "7 in 10". It stops short of never and always, because nobody can know that. */
export const inTen = (p: number): string => { const n = Math.round(p * 10); return n < 1 ? 'fewer than 1 in 10' : n > 9 ? 'nearly all' : `${n} in 10`; };
/** For sentences: "7 times in 10". */
export const timesInTen = (p: number): string => { const n = Math.round(p * 10); return n < 1 ? 'less than 1 time in 10' : n > 9 ? 'nearly every time' : `${n} ${n === 1 ? 'time' : 'times'} in 10`; };
/** "between 4 and 8 in 10", or one number when both ends round to it. */
export const between = (low: number, high: number): string => { const a = Math.max(0, Math.round(low * 10)), b = Math.min(10, Math.round(high * 10)); return a === b ? inTen(low) : `between ${a} and ${b} in 10`; };
/** What happened, out of what happened: "8 times in 10", "every time". */
export const often = (right: number, n: number): string => (right === n ? 'every time' : right === 0 ? 'not once' : timesInTen(right / n));
