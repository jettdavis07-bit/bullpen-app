/** The text somebody is typing into a cell: whether a cell can be pointed at from where the caret is, and what goes in when a name or a cell is picked. */
import { a1, piecesOf, pointing, suggestions, troubleIn, turnDollars, type Book, type Pointing, type Range, type Suggestion } from '~/sheet/engine';

/** Text with a caret in it, or with a part selected. */
export interface Caret { text: string; from: number; to: number }

/** Bankers start a formula with a plus sign too: "+B4*2". The engine reads formulas with an equals sign, so one goes in front for as long as it looks. */
const lead = (text: string): 0 | 1 => (/^[+-]/.test(text) ? 1 : 0);
const formula = (text: string): string => (lead(text) ? '=' + text : text);
export const isFormula = (text: string): boolean => text[0] === '=' || lead(text) === 1;

/** Whether the formula is waiting for a reference at the caret: right after a sign, an open bracket or a comma. Then the arrow keys point at cells. */
export function takesRef({ text, from, to }: Caret): boolean {
  if (!isFormula(text)) return false;
  const skip = lead(text), start = from + skip, end = to + skip;
  if (start < 1) return false;
  let before = null, after = null;
  for (const p of piecesOf(formula(text))) {
    if (p.from < start && p.to > start && p.kind !== 'space') return false;
    if (p.to <= start && p.kind !== 'space') before = p;
    if (p.from >= end && !after) after = p;
  }
  // A reference pushed against the next word would run into it.
  if (after && after.from === end && /^(ref|name|function|number|text|logical|error|open)$/.test(after.kind)) return false;
  return !before || before.kind === 'open' || before.kind === 'comma' || before.kind === 'semicolon' || (before.kind === 'sign' && before.text !== '%');
}

/** A block of cells the way it is written in a formula on the sheet `home`. */
export const refText = (r: Range, home: string): string => a1(r, { sheet: r.sheet.toLowerCase() !== home.toLowerCase() });

export const splice = (text: string, from: number, to: number, by: string): string => text.slice(0, from) + by + text.slice(to);

/** The references in what is being typed, each with the number of its color. */
export function colored(book: Book, text: string, sheet: string): Pointing[] {
  const skip = lead(text);
  return pointing(book, formula(text), sheet).map((p) => ({ ...p, from: p.from - skip, to: p.to - skip }));
}

/** What the word at the caret could become. */
export function offers(book: Book, { text, from, to }: Caret): { from: number; to: number; list: Suggestion[] } | null {
  if (from !== to) return null;
  const skip = lead(text), s = suggestions(book, formula(text), from + skip);
  return s && { from: s.from - skip, to: s.to - skip, list: s.list };
}
/** Puts a suggestion in place of the half-typed word. A function gets its bracket, so that the first argument can come right away. */
export function taken(c: Caret, at: { from: number; to: number }, s: Suggestion): Caret {
  const open = s.kind === 'function' && c.text[at.to] !== '(' ? '(' : '', by = s.name + open, caret = at.from + by.length + (s.kind === 'function' && !open ? 1 : 0);
  return { text: splice(c.text, at.from, at.to, by), from: caret, to: caret };
}

/** F4. A caret goes to the end of the reference, so that the next sign can be typed. */
export function dollars(c: Caret): Caret | null {
  const skip = lead(c.text), t = turnDollars(formula(c.text), c.from + skip, c.to + skip);
  if (!t) return null;
  const from = t.from - skip, to = t.to - skip;
  return { text: t.text.slice(skip), from: c.from === c.to ? to : from, to };
}

/** Excel closes the last bracket by itself, without asking. */
export function closed(text: string): string {
  if (!isFormula(text)) return text;
  const whole = formula(text), t = troubleIn(whole);
  return t?.fix === `${whole.trimEnd()})` ? `${text.trimEnd()})` : text;
}

const word = /[\p{L}\p{N}_.$]/u;
/** Where Ctrl and an arrow take the caret: over a word, or over a run of signs. */
export function wordEnd(text: string, at: number, way: -1 | 1): number {
  let i = at;
  const next = () => text[way > 0 ? i : i - 1];
  while (next() === ' ') i += way;
  const kind = next() !== undefined && word.test(next());
  while (next() !== undefined && next() !== ' ' && word.test(next()) === kind) i += way;
  return i;
}
