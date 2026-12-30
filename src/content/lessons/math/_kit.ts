/** What the mental math lessons share: the short ways to write a lesson, numbers as words, and a row of quick ones with the short way and the check for each. */
import type { RapidTask } from '~/core/exercise';
import { asked, tricks, type Quick } from '~/drills/math/_kit';
import { solution } from '~/drills/kit';

export * from '~/learn/kit';
export { a, many, n, ps, roundTo } from '~/drills/kit';
export { about, num, per, usd, type Quick } from '~/drills/math/_kit';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'];
/** 4 is "four", for a sentence. */
export const word = (count: number): string => WORDS[count];

/** A row of quick ones. Each one brings its own short way, which is shown with the answers. */
export const sprint = (prompt: string, items: Quick[], seconds: number, hint: string): RapidTask => {
  const round = { items, about: '' };
  return { kind: 'rapid', prompt, items: asked(round), seconds, hints: [hint], solution: solution('Here is the short way for each one.', tricks(round)) };
};
