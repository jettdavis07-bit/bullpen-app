/**
 * What the models have in common: reading finished numbers back for the sentences around them, taking out what a person fills in,
 * emptying a page for somebody to build on, and putting mistakes in.
 */
import type { Rich } from '~/core/exercise';
import { say } from '~/core/fmt';
import type { ModelRun, ModelStep, Planted } from '~/core/model';
import { a1, blanked, Book, cellAt, changed, mark, range, type BookData, type Check, type Content, type Label, type Ref, type Written } from '~/sheet/engine';

/** A whole line by its key, or one cell of it by its key and its year or column. */
export type Where = string | readonly [key: string, column: Label];

/** Reads a finished model, so that the words around it always have its own numbers. */
export function reading(w: Written) {
  const book = new Book(w.data);
  const n = (key: string, column?: Label): number => {
    const at = w.at(key, column), v = book.value(at);
    if (typeof v !== 'number') throw new Error(`${a1(at, { sheet: true })} ("${key}") does not come to a number.`);
    return v;
  };
  return {
    book, n,
    /** "$41.2m" */
    $: (key: string, column?: Label, decimals?: number): string => say(n(key, column), 'usdm', decimals),
    /** "12.5%" */
    pct: (key: string, column?: Label, decimals?: number): string => say(n(key, column), 'pct', decimals),
    /** "8.5x" */
    x: (key: string, column?: Label, decimals?: number): string => say(n(key, column), 'x', decimals),
  };
}

const refsOf = (w: Written, fill: readonly Where[]): readonly Ref[] => blanked({ ...w, blanks: [] }, fill).blanks;

export interface Part extends Omit<ModelStep, 'cells'> { fill: readonly Where[] }
/** A guided model: what the steps fill in is taken out, and everything else is locked. */
export function lab(w: Written, parts: readonly Part[], answer: Rich): ModelRun {
  const start = blanked(w, parts.flatMap((p) => p.fill), { lock: true });
  return { key: w.data, start: start.data, checks: start.blanks.map((at) => ({ at })), steps: parts.map(({ fill, ...p }) => ({ ...p, cells: [...refsOf(w, fill)] })), answer };
}

/** A model laid out for somebody, with its formulas taken out. `worth` gives a line more points than the 1 it has by itself. */
export function laidOut(w: Written, fill: readonly Where[], answer: Rich, worth: Readonly<Record<string, number>> = {}): ModelRun {
  const start = blanked(w, fill, { lock: true });
  const points = new Map(Object.entries(worth).flatMap(([key, n]) => refsOf(w, [key]).map((r) => [a1(r, { sheet: true }), n] as const)));
  return { key: w.data, start: start.data, checks: start.blanks.map((at): Check => { const n = points.get(a1(at, { sheet: true })); return n ? { at, worth: n } : { at }; }), answer };
}

/**
 * An empty page to build on. The sheet keeps its title and everything down to the last answer, and loses all that is below. The answers are taken out,
 * and the other sheets are locked. So the finished model has its answers at the top of that sheet, and what they rest on underneath.
 */
export function emptyPage(w: Written, sheet: string, answers: readonly (readonly [at: Where, worth: number])[], answer: Rich): ModelRun {
  const checks = answers.flatMap(([at, worth]) => refsOf(w, [at]).map((r): Check => ({ at: r, worth }))), last = Math.max(...checks.map((c) => c.at.row));
  if (checks.some((c) => c.at.sheet !== sheet)) throw new Error(`The answers have to be on the sheet "${sheet}".`);
  const data: BookData = structuredClone(blanked(w, answers.map(([at]) => at), { lock: true }).data), page = data.sheets.find((s) => s.name === sheet)!;
  page.cells = Object.fromEntries(Object.entries(page.cells).filter(([at]) => cellAt(at)!.row <= last));
  page.locked = page.locked?.map((r) => range(r, sheet)).filter((r) => r.top <= last).map((r) => a1({ ...r, bottom: Math.min(r.bottom, last) }));
  if (page.notes) page.notes = Object.fromEntries(Object.entries(page.notes).filter(([at]) => cellAt(at)!.row <= last));
  delete page.tables;
  delete page.groups;
  return { key: w.data, start: data, checks, free: true, answer };
}

export interface Mistake {
  at: readonly [key: string, column?: Label];
  /** What somebody typed instead: a number, or a formula in Excel's own words. `cellIn` gives the addresses. */
  typed: Content;
  say: Rich;
  hint: Rich;
}
/** The address of a cell for a formula on the sheet `from`: "D12", or "Inputs!D12" from another sheet. A cell without a year is there once, so it comes with dollar signs. */
export const cellIn = (w: Written, from: string) => (key: string, column?: Label): string => {
  const at = w.at(key, column), text = a1(at, { sheet: at.sheet !== from });
  return column === undefined ? text.replace(/([A-Z]+)(\d+)$/, '$$$1$$$2') : text;
};
/** Somebody else's model, with mistakes in it. Everything can be changed, as in real life. */
export function broken(w: Written, mistakes: readonly Mistake[], answer: Rich): ModelRun {
  const key = new Book(w.data);
  let bad = w;
  const planted = mistakes.map(({ at: [name, column], typed, say: said, hint }): Planted => { const at = w.at(name, column), was = key.typed(at); bad = changed(bad, at, typed); return { at, was, say: said, hint }; });
  return { key: w.data, start: bad.data, checks: planted.map((p) => ({ at: p.at })), planted, answer };
}
/** Whether every mistake can be seen in the numbers of the page as it is handed over. Two of them can hide each other, and then other cells have to be picked. */
export const shows = (run: ModelRun): boolean => mark(new Book(run.start), new Book(run.key), run.checks).every((m) => m.verdict === 'wrong' || m.verdict === 'typed');
/** The first of these that shows all its mistakes. */
export function firstToShow(runs: Iterable<ModelRun>): ModelRun {
  let last: ModelRun | undefined;
  for (const run of runs) if (shows((last = run))) return run;
  if (!last) throw new Error('There is nothing to pick from.');
  return last;
}
