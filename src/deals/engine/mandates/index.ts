/** The mandates written by hand, easiest first, and one made up from a number. */
import type { Spec } from '../model';
import { boat } from './boat';
import { bolts } from './bolts';
import { candles } from './candles';
import { fresh } from './fresh';
import { gifts } from './gifts';
import { name } from './name';
import { rival } from './rival';
import { studio } from './studio';
import { wells } from './wells';

export const MANDATES: readonly Spec[] = [bolts, boat, studio, name, wells, candles, rival, gifts];
/** The whole mandate, for one that comes back from a saved game with its functions gone. */
export function specOf(m: { id: string }): Spec {
  if ('company' in m && typeof m.company === 'function') return m as Spec;
  const found = MANDATES.find((x) => x.id === m.id), seed = /^fresh-(-?\d+)$/.exec(m.id);
  if (found) return found;
  if (seed) return fresh(Number(seed[1]));
  throw new Error(`There is no mandate ${m.id}.`);
}
export { fresh };
