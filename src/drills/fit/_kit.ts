/** What the drills about yourself share: made-up students with a first name only, how long it takes to say something, and a few cards or options drawn from a longer list. */
import type { Option, Rich } from '~/core/exercise';
import type { Rng } from '~/core/rng';
import { options } from '../kit';

export { ask, blank, cardSteps, deal, draw, gaveUp, whole, type Card } from '../acct/_kit';
export { mx, usd } from '../lbo/_kit';

/** None of them is one of the four people at Brandt & Cruz. */
const NAMES = ['Ana', 'Ben', 'Cora', 'Dev', 'Elena', 'Felix', 'Grace', 'Hugo', 'Ines', 'Jonah', 'Kira', 'Leo', 'Maya', 'Noor', 'Omar', 'Priya', 'Quinn', 'Rosa', 'Sam', 'Tess', 'Uma', 'Victor', 'Wendy', 'Yusuf', 'Zoe'];
export const student = (rng: Rng): string => rng.pick(NAMES);
export const students = (rng: Rng, count: number): string[] => rng.some(NAMES, count);

/** Words a minute when nobody hurries. The interviews in this app measure against the same number. */
export const PACE = 150;
export const secondsFor = (words: number): number => (words * 60) / PACE;
export const wordsIn = (seconds: number): number => (seconds * PACE) / 60;

/** The right option and so many of the tempting ones, so that the same question can come back with other wrong answers. */
export const choose = (rng: Rng, right: readonly [text: Rich, why: Rich], wrong: readonly (readonly [text: Rich, why: Rich])[], count = 3): Option[] =>
  options(right[0], right[1], rng.some(wrong, count).map(([text, why]): [Rich, Rich] => [text, why]));

/** Notes on a card, one to a line. */
export const notes = (lines: readonly string[]): { type: 'text'; text: Rich } => ({ type: 'text', text: lines.map((x) => `- ${x}`).join('\n') });
