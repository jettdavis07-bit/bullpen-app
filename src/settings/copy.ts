/** What a saved copy says about itself, so that nobody mixes somebody else's work into their own by accident. */
import { isDay, type Day } from '~/core/time';

export interface About { name: string; /** The day it was made. */ day: Day | null; answers: number }

const bag = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
/** Throws when it is not a copy of ours. */
export function aboutCopy(file: unknown): About {
  const f = bag(file), docs = bag(f.docs);
  if (f.app !== 'bullpen' || !f.docs) throw new Error('That is not a Bullpen copy.');
  const name = bag(docs.me).name, day = String(f.at ?? '').slice(0, 10);
  const answers = Object.keys(docs).filter((n) => n.startsWith('log-')).reduce((n, k) => n + Object.values(bag(docs[k])).filter((c) => Array.isArray(c) && c[1] !== null).length, 0);
  return { name: Array.isArray(name) && typeof name[1] === 'string' ? name[1].trim() : '', day: isDay(day) ? day : null, answers };
}
