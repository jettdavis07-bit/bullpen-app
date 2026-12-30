/** What goes into a cell: from the text of a saved book to a formula that has been read, and back again. */
import { brokenFormula, isTrouble, readFormula, somePart, writeFormula, type Formula, type Rewrite } from './formula';
import type { Content, Typed } from './journal';
import { NO_LOOK } from './store';
import type { Look, Value } from './types';
import { isErr } from './values';

/** Whether an equals sign and this make a formula that can be read. */
export const reads = (formula: string): boolean => !isTrouble(readFormula(formula));

/** Whether a formula might not be tidy yet: small letters, a sheet that may be spelled another way, 1.50, a space at the end. */
const ROUGH = /[a-z!_]|\.\d*0(?!\d)|(?<![\d.])0\d|\s$|[^ -~]/;

/** A formula read from its text. One that cannot be read keeps its text and shows #NAME?, so that a mistake in a saved book is seen and nothing is lost. */
export function formulaFrom(text: string, tidy?: Rewrite): Formula {
  const f = readFormula(text);
  if (isTrouble(f)) return brokenFormula(text, f);
  if (!tidy || !(ROUGH.test(text) || somePart(f.tree, (n) => n.t === 'name'))) return f;
  const neat = writeFormula(f, tidy);
  return neat === f.text ? f : formulaFrom(neat);
}
/** The same formula with its references put through something. Brings back the very same one when none of them moved. */
export function repointed(f: Formula, point: NonNullable<Rewrite['point']>): Formula {
  return somePart(f.tree, (n) => n.t === 'ref' && point(n.points) !== n.points) ? formulaFrom(writeFormula(f, { point })) : f;
}

export const EMPTY: Content = Object.freeze({ typed: null, formula: null, look: NO_LOOK, value: null });

/** A value exactly as given: text with an equals sign in front is a formula, and an apostrophe in front says that the rest is text. */
export function contentFrom(given: Typed, look: Look, tidy?: Rewrite): Content {
  if (typeof given === 'string') {
    if (given.length > 1 && given[0] === '=') return { typed: null, formula: formulaFrom(given, tidy), look, value: null };
    const typed = given[0] === "'" ? given.slice(1) : given;
    return { typed, formula: null, look, value: typed };
  }
  if (typeof given === 'number' && !Number.isFinite(given)) return { typed: null, formula: formulaFrom('=#NUM!'), look, value: null };
  // JSON has no minus zero, and neither does Excel.
  const typed = given === 0 ? 0 : (given ?? null);
  return { typed, formula: null, look, value: typed };
}
/** The way a saved book writes it. */
export function savedForm(c: Pick<Content, 'typed' | 'formula'>): Typed {
  if (c.formula) return c.formula.text;
  return typeof c.typed === 'string' && (c.typed[0] === '=' || c.typed[0] === "'") ? `'${c.typed}` : c.typed;
}
/** A value that was worked out, as something typed. An error has to go in as a formula. */
export const frozen = (value: Value, look: Look): Content => contentFrom(isErr(value) ? `=${value.err === '#CIRC!' ? '#REF!' : value.err}` : typeof value === 'string' && /^[=']/.test(value) ? `'${value}` : value, look);
