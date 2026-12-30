/** "Which word is it?" Shows what a term means with its name taken out, and four names to choose from. */
import type { Rich } from '~/core/exercise';
import { kit } from '~/core/app';
import { cap } from '~/core/fmt';
import { Rng } from '~/core/rng';
import { topicOf } from '~/core/skills';
import type { Term } from '~/content/glossary';

/** What is kept of each word: how often it was known, how often not, and how it went last. */
export interface Known { yes: number; no: number; last: boolean; at: number }
export const known = kit.record<{ [id: string]: Known }>('words', {});

export interface Ask { id: string; text: Rich; options: { id: string; name: string }[] }

const escaped = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Links would name other terms, so they turn into plain words: "[[net debt|debt, less cash]]" is "debt, less cash". */
const unlinked = (s: string): string => s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1');

/** The meaning, with the name of the term left out wherever it appears. */
export function hidden(t: Term): Rich {
  const names = [t.name, t.name.replace(/\s*\(.*\)$/, ''), ...(t.aka ?? [])].filter((x) => x.length > 1).sort((a, b) => b.length - a.length);
  let out = unlinked(t.def);
  // Short forms in capitals only match as they are written: "PIK" is a term, "pik" inside another word is not.
  for (const n of names) out = out.replace(new RegExp(`(?<![A-Za-z0-9])(?:an? |the )?${escaped(n)}(?:s|es)?(?![A-Za-z0-9])`, /^[A-Z&/0-9]+$/.test(n) ? 'g' : 'gi'), '___');
  // "Selling, general and administrative costs: salespeople, ..." starts with the name written out. What comes after it is the meaning.
  return cap(out.replace(/^___[^.:]{0,24}[.:] +/, '').replace(/^___ (is|are|means) /, 'This $1 '));
}

/** Could the text be about this other term as well? If its name is right there, it is a poor thing to guess. */
const named = (text: string, t: Term): boolean => [t.name, ...(t.aka ?? [])].some((n) => new RegExp(`(?<![A-Za-z0-9])${escaped(n)}(?![A-Za-z])`, 'i').test(text));

export function askFor(t: Term, all: readonly Term[], rng: Rng): Ask {
  const text = hidden(t), byId = new Map(all.map((x) => [x.id, x])), near = t.see.map((id) => byId.get(id)).filter((x): x is Term => !!x && x.id !== t.id);
  const same = rng.shuffle(all.filter((x) => x.id !== t.id && !near.includes(x) && topicOf(x.skill) === topicOf(t.skill))), rest = rng.shuffle(all.filter((x) => x.id !== t.id && topicOf(x.skill) !== topicOf(t.skill)));
  // Related words first, because telling those apart is the point. A word that the text itself mentions goes to the back of the line.
  const line = [...rng.shuffle(near), ...same, ...rest], good = line.filter((x) => !named(text, x)), others = [...good, ...line.filter((x) => named(text, x))].slice(0, 3);
  return { id: t.id, text, options: rng.shuffle([t, ...others]).map((x) => ({ id: x.id, name: x.name })) };
}

/** Which words to ask: the ones missed last time, then new ones, then the ones that were known longest ago. */
export function choose(from: readonly Term[], memory: Readonly<Record<string, Known>>, count: number, rng: Rng): Term[] {
  const missed: Term[] = [], fresh: Term[] = [], old: Term[] = [];
  for (const t of from) { const k = memory[t.id]; (k ? (k.last ? old : missed) : fresh).push(t); }
  const when = (t: Term): number => memory[t.id].at;
  // At most half of a round is repeats, so a bad day does not come back all at once.
  const again = missed.sort((a, b) => when(a) - when(b)).slice(0, fresh.length ? Math.ceil(count / 2) : count), left = missed.slice(again.length);
  return rng.shuffle([...again, ...rng.shuffle(fresh), ...old.sort((a, b) => when(a) - when(b)), ...left].slice(0, count));
}

export function wasRight(id: string, right: boolean, at: number): void {
  const k = known.get()[id] ?? { yes: 0, no: 0, last: false, at: 0 };
  known.set({ [id]: { yes: k.yes + (right ? 1 : 0), no: k.no + (right ? 0 : 1), last: right, at } });
}
