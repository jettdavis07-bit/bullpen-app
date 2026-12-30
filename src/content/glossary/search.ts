/** Finds the glossary term somebody means from what they typed, with room for typos, short forms and half words. */
import { closeness as score, FILLER, wordsOf as plain } from '~/core/find';
import type { Term } from './types';

/** Short forms written out, so that "unlevered fcf" is also read as "unlevered free cash flow". */
const longer = (all: readonly Term[], typed: string[]): string[] => typed.flatMap((w) => plain(all.find((t) => t.aka?.some((a) => /^[A-Z&]{2,5}$/.test(a) && a.toLowerCase() === w))?.name ?? w));

export function search(all: readonly Term[], query: string, max = 8): Term[] {
  const typed = plain(query);
  if (!typed.length) return [];
  const full = typed.length > 1 ? longer(all, typed) : typed, real = typed.filter((w) => !FILLER.has(w) && w.length > 2);
  return all
    .map((t, i) => {
      const as = (name: string): number => Math.max(score(typed, name), full.length > typed.length ? score(full, name) - 2 : 0), named = Math.max(as(t.name), ...(t.aka ?? []).map((a) => as(a) - 1));
      if (named >= 45 || !real.length) return { t, i, s: named };
      // Nothing in the name fits, so look for the words in what the card says: "money owed to suppliers".
      const said = plain(t.def), found = real.filter((w) => said.some((x) => x === w || (w.length > 3 && x.startsWith(w)))).length / real.length;
      return { t, i, s: found > 0.6 ? 40 * found : 0 };
    })
    .filter((x) => x.s >= 24)
    .sort((a, b) => b.s - a.s || a.t.name.length - b.t.name.length || a.i - b.i)
    .slice(0, max)
    .map((x) => x.t);
}
