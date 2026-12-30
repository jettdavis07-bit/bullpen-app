/** Looks are shared between cells and compared by identity, so every look goes through here once. */
import { NO_LOOK } from './store';
import type { Look } from './types';

const KEYS = ['num', 'bold', 'italic', 'underline', 'ink', 'fill', 'top', 'bottom', 'box', 'align', 'indent', 'wrap'] as const satisfies readonly (keyof Look)[];
const known = new Map<string, Look>();

/** The one shared copy of a look. Settings that are off, or the same as the default, are left out. */
export function lookFrom(given: Look): Look {
  const kept = KEYS.flatMap((k) => { const v = given[k]; return v === undefined || v === null || !v || (k === 'num' && /^general$/i.test(String(v))) ? [] : [[k, v] as const]; });
  if (!kept.length) return NO_LOOK;
  const key = JSON.stringify(kept), old = known.get(key);
  if (old) return old;
  const look = Object.freeze(Object.fromEntries(kept)) as Look;
  known.set(key, look);
  return look;
}
/** A look with some settings changed. A setting given as undefined goes back to the default. */
export const restyled = (look: Look, change: Partial<Look>): Look => lookFrom({ ...look, ...change });
