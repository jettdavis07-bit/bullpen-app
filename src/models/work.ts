/**
 * What happens to somebody's sheet, without the page: which cells of a step are there, which mistakes have been found, and what a test is worth.
 * All marking is the engine's (`mark`, `review`, `flex`). This decides what it means for a lab, a fix or a test.
 */
import type { ModelRun, ModelStep, Planted } from '~/core/model';
import { a1, Book, flex, isErr, LAST_COL, LAST_ROW, mark, range, review, sameRef, score, within, type Check, type Finding, type Flexed, type Mark, type Ref } from '~/sheet/engine';

/** What the red pen draws on a cell. The same shape the grid takes. */
export interface Drawn { at: Ref; look: 'right' | 'wrong' | 'half' | 'carried' | 'circle'; say: string }
export const place = (at: Ref): string => a1(at, { sheet: true });
/** Right, or right in itself while something above it is not. */
export const holds = (m: Mark): boolean => m.verdict === 'right' || m.verdict === 'carried';
const LOOKS = { right: 'right', carried: 'carried', typed: 'half', wrong: 'wrong', blank: 'wrong' } as const;
export const drawn = (m: Mark): Drawn => ({ at: m.at, look: LOOKS[m.verdict], say: m.say });

// ------------------------------------------------------------------------------------------------ a lab

/** Marks the cells of one step. Empty ones are left out: nobody has got them wrong yet. */
export function checkStep(book: Book, key: Book, run: ModelRun, step: ModelStep): { marks: Mark[]; empty: Ref[]; done: boolean } {
  const all = mark(book, key, step.cells.map((at): Check => run.checks.find((c) => sameRef(c.at, at)) ?? { at }), { hide: true });
  const marks = all.filter((m) => m.verdict !== 'blank');
  return { marks, empty: all.filter((m) => m.verdict === 'blank').map((m) => m.at), done: all.every(holds) };
}
/** The first cell of a step that still needs something, which is where the cursor goes and what "Show me" fills in. */
export const nextCell = (book: Book, key: Book, step: ModelStep): Ref | null => step.cells.find((at) => !holds(mark(book, key, [{ at }])[0])) ?? null;

/** Whole points for a cell somebody got by themselves, half for one that was wrong when it was checked, none for one that was shown. */
export function labScore(cells: readonly Ref[], missed: readonly string[], shown: readonly string[]): number {
  if (!cells.length) return 0;
  return cells.reduce((n, at) => n + (shown.includes(place(at)) ? 0 : missed.includes(place(at)) ? 0.5 : 1), 0) / cells.length;
}

// ------------------------------------------------------------------------------------------------ a fix

/** Whether each planted mistake has been put right. A repair counts when the cell works, however it is written. */
export const repaired = (book: Book, key: Book, planted: readonly Planted[]): boolean[] => mark(book, key, planted.map((p) => ({ at: p.at }))).map(holds);

/** Cells somebody changed that were fine before, and no longer do what they did. */
export function strays(book: Book, key: Book, planted: readonly Planted[]): Ref[] {
  const out: Ref[] = [];
  for (const s of key.sheets()) for (const c of key.cells(s)) {
    if (book.typed(c.at) === key.typed(c.at) || planted.some((p) => sameRef(p.at, c.at))) continue;
    // A formula written another way is no harm. A number typed over one is, even when it is the right number.
    if (!c.formula ? book.value(c.at) !== c.value : !holds(mark(book, key, [{ at: c.at }])[0])) out.push(c.at);
  }
  return out;
}
/** Half a point for a mistake that took a hint, none for one that was shown. */
export const fixScore = (count: number, hinted: readonly number[], shown: readonly number[]): number =>
  count ? Array.from({ length: count }, (_, i) => (shown.includes(i) ? 0 : hinted.includes(i) ? 0.5 : 1)).reduce((a: number, b) => a + b, 0) / count : 0;

// ------------------------------------------------------------------------------------------------ a test

export interface Result {
  marks: Mark[];
  /** 0 to 1. */
  score: number;
  /** What an associate would circle, most serious first, without what the marks already say. */
  circled: Finding[];
  /** What happens to the right answers when the inputs move. */
  moved: Flexed | null;
}
/** Everything there is to say about a finished test. */
export function handIn(book: Book, key: Book, checks: readonly Check[], o: { free?: boolean; start?: Book } = {}): Result {
  const shared = o.free
    ? [
        ...checks.map((c) => c.at),
        ...(o.start ? o.start.sheets().flatMap((s) => o.start!.cells(s).filter((c) => o.start!.isLocked(c.at)).map((c) => c.at)) : []),
      ]
    : undefined;
  const opts = o.free ? { free: true, shared } : undefined;
  const marks = mark(book, key, checks, opts), { earned, worth } = score(marks), marked = new Set(checks.map((c) => place(c.at)));
  const anything = marks.some((m) => m.verdict !== 'blank');
  return {
    marks, score: worth ? earned / worth : 0,
    circled: anything ? review(book).filter((f) => f.kind !== 'empty' && !f.cells.every((c) => marked.has(place(c)))) : [],
    moved: marks.some((m) => m.verdict === 'right') ? flex(book, key, undefined, o.free ? { free: true, shared, checks: checks.map((c) => c.at) } : undefined)[0] : null,
  };
}
/** Cells of a test that still have nothing in them. */
export const unfilled = (book: Book, checks: readonly Check[]): Ref[] => checks.filter((c) => book.value(c.at) === null && !book.formula(c.at)).map((c) => c.at);

/** Puts the finished formula into a cell, as somebody at the next desk would. It can be undone like anything else. */
export function showCell(book: Book, key: Book, at: Ref): void {
  const typed = key.formula(at)?.text ?? key.value(at);
  book.edit('Show me', (e) => { e.set(at, isErr(typed) ? null : typed); }, { force: true });
}

/** Blue typed input cells outside sensitivity tables, which can be varied in a read-only model copy. */
export function blueInputs(book: Book): Ref[] {
  const out: Ref[] = [];
  for (const s of book.sheets()) {
    const tables = (book.layout(s).tables ?? []).map((t) => range(t.at, s));
    for (const c of book.cells(s)) {
      if (c.look.ink === 'blue' && !c.formula && !c.table && c.value !== null && !tables.some((t) => within(t, c.at))) out.push(c.at);
    }
  }
  return out;
}

/** Lock ranges covering every cell of a sheet except the listed open cells. */
function complementLocks(sheet: string, open: readonly Ref[]): string[] {
  if (!open.length) return [`1:${LAST_ROW + 1}`];
  const byRow = new Map<number, number[]>();
  for (const r of open) {
    const cols = byRow.get(r.row);
    if (cols) cols.push(r.col);
    else byRow.set(r.row, [r.col]);
  }
  const locks: string[] = [];
  let nextRow = 0;
  for (const row of [...byRow.keys()].sort((a, b) => a - b)) {
    if (nextRow < row) locks.push(a1({ sheet, top: nextRow, bottom: row - 1, left: 0, right: LAST_COL }));
    let nextCol = 0;
    for (const col of [...new Set(byRow.get(row)!)].sort((a, b) => a - b)) {
      if (nextCol < col) locks.push(a1({ sheet, top: row, bottom: row, left: nextCol, right: col - 1 }));
      nextCol = col + 1;
    }
    if (nextCol <= LAST_COL) locks.push(a1({ sheet, top: row, bottom: row, left: nextCol, right: LAST_COL }));
    nextRow = row + 1;
  }
  if (nextRow <= LAST_ROW) locks.push(a1({ sheet, top: nextRow, bottom: LAST_ROW, left: 0, right: LAST_COL }));
  return locks;
}

/** An unsaved copy of a finished sheet where blue inputs can be typed over and everything else stays locked. */
export function sandboxBook(book: Book): Book {
  const open = blueInputs(book);
  const data = structuredClone(book.toData());
  for (const s of data.sheets) s.locked = complementLocks(s.name, open.filter((r) => r.sheet === s.name));
  return new Book(data);
}
