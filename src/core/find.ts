/** Compares a few typed words with a name, with room for typos, short forms and half words. The glossary and "find anything" both use it. */

const seen = new Map<string, string[]>();
/** The words of a name or a query. Names are kept, because every key pressed asks for all of them again. */
export const wordsOf = (s: string): string[] => {
  let w = seen.get(s);
  if (!w) {
    w = s.toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
    if (seen.size > 5000) seen.clear();
    seen.set(s, w);
  }
  return w;
};
/** Little words that say nothing about which term is meant. */
export const FILLER: ReadonlySet<string> = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'to', 'and', 'for', 'is', 'what', 'whats', 'does', 'mean', 'means', 'define', 'definition']);

/** How many letters have to be added, dropped, changed or swapped with their neighbor. Stops counting past `most`. */
function typos(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let two: number[] = [], one = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const now = [i];
    for (let j = 1; j <= b.length; j++) {
      now[j] = Math.min(one[j] + 1, now[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) now[j] = Math.min(now[j], two[j - 2] + 1);
    }
    two = one;
    one = now;
  }
  return one[b.length];
}
const allowed = (word: string): number => (word.length < 4 ? 0 : word.length < 7 ? 1 : 2);

/** How well one typed word fits one word of a name: 1 for the same word, less for the start of it, less again for a typo. */
function fit(typed: string, word: string): number {
  if (typed === word) return 1;
  if (word.startsWith(typed)) return typed.length > 1 ? 0.75 + (0.15 * typed.length) / word.length : 0.5;
  if (typed === `${word}s` || word === `${typed}s`) return 0.95;
  if (typed[0] !== word[0] && typed[0] !== word[1]) return 0; // hardly anyone gets the first letter wrong, and this keeps it fast
  const room = allowed(typed), off = Math.min(typos(typed, word, room), word.length > typed.length + 1 ? typos(typed, word.slice(0, typed.length), room) + 0.5 : Infinity);
  return off <= room ? 0.7 - 0.12 * off : 0;
}

/** From 0 for nothing in common to 100 for the very name. */
export function closeness(typed: string[], name: string): number {
  const words = wordsOf(name), whole = typed.join(''), run = words.join('');
  if (whole === run) return typed.length === words.length ? 100 : 98; // "PE" is private equity, "P/E" is the multiple
  if (words.length > 1 && whole === words.map((w) => w[0]).join('')) return 88;
  const real = typed.filter((w) => !FILLER.has(w)), left = words.filter((w) => !FILLER.has(w));
  if (!real.length) return 0;
  let sum = 0;
  const free = [...left];
  for (const t of real) {
    let best = 0, at = -1;
    free.forEach((w, i) => { const f = fit(t, w); if (f > best) { best = f; at = i; } });
    if (at >= 0) free.splice(at, 1);
    sum += best;
  }
  const hit = sum / real.length, missed = free.length / Math.max(1, left.length), words85 = hit < 0.5 ? 0 : 85 * hit * (1 - 0.3 * missed);
  const room = allowed(whole), off = whole.length > 3 ? typos(whole, run, room) : room + 1;
  return Math.max(words85, off <= room ? 80 - 8 * off : 0, whole.length > 2 && run.startsWith(whole) ? 78 : 0);
}

/** How many of the typed words a longer text holds, from 0 to 1. The length of the text does not count against it. */
export function holds(typed: string[], text: string): number {
  const real = typed.filter((w) => !FILLER.has(w)), words = wordsOf(text);
  return real.length ? real.reduce((a, t) => a + words.reduce((best, w) => Math.max(best, fit(t, w)), 0), 0) / real.length : 0;
}
