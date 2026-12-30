/** What the drills about an analyst's day share: moments with one good thing to do and a reason for each of the others, code names, and times of day the way people write them. */
import type { Block, Rich } from '~/core/exercise';
import type { Rng } from '~/core/rng';

export { addsUp, ask, blank, cardSteps, deal, draw, gaveUp, maker, places, whole, type Card } from '../acct/_kit';
export { mx, usd } from '../lbo/_kit';

/** Something happens, and there is one good thing to do. */
export interface Scene { ask: string; show?: Block[]; right: [text: Rich, why: Rich]; wrong: [text: Rich, why: Rich][] }
/** Made fresh each time, with new numbers. */
export interface Moment { level: 1 | 2; make(r: Rng, name: string): Scene }

/** Deals are called by a code name until they are announced. */
const CODES = ['Heron', 'Lantern', 'Cedar', 'Kestrel', 'Anchor', 'Maple', 'Compass', 'Pelican', 'Granite', 'Willow'];
export const project = (r: Rng): string => `Project ${r.pick(CODES)}`;

/** Minutes after midnight as people write them: 870 is "2:30 p.m.", 480 is "8 a.m.", 720 is "noon". */
export function clockTime(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440, h = Math.floor(m / 60), rest = m % 60, twelve = h % 12 || 12;
  if (m === 720) return 'noon';
  if (m === 0) return 'midnight';
  return `${twelve}${rest ? `:${String(rest).padStart(2, '0')}` : ''} ${h < 12 ? 'a.m.' : 'p.m.'}`;
}
/** With a full stop, unless there is one already: "11 a.m." has its own, "noon" and most sentences need one. */
export const ended = (sentence: string): string => (/[.?!][”’)]?$/.test(sentence) ? sentence : `${sentence}.`);
