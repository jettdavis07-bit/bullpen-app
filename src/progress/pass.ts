/** "Would I pass?" in words. Nobody publishes a mark, so this page picks one and says so: two thirds right. */
import type { Readiness } from '~/core/mastery';
import { timesInTen } from './say';

export const passMark = (of: number): number => Math.ceil((of * 2) / 3);
/** The chance of that many or more, from the same rehearsed interviews that the range on the first screen comes from. */
export const passing = (r: Pick<Readiness, 'spread' | 'of'>): number => r.spread.slice(passMark(r.of)).reduce((a, b) => a + b, 0);
export const verdict = (p: number): string => (p < 0.15 ? 'Not yet.' : p < 0.4 ? 'On a good day.' : p < 0.6 ? 'It could go either way.' : p < 0.85 ? 'More likely than not.' : 'Very likely.');
/** "about 2 times in 10", "nearly every time". */
export const aboutTimes = (p: number): string => { const t = timesInTen(p); return /^\d/.test(t) ? `about ${t}` : t; };
