import { describe, expect, it } from 'vitest';
import { Rng } from '~/core/rng';
import { Book, isErr, type Range, type Ref, type Value } from '~/sheet/engine';
import { Slow, write, type At, type Held, type Seen, type Tree } from './slow';

const SHEET = 'Model';
const at = (p: At): Ref => ({ sheet: SHEET, row: p.row, col: p.col });
const plain = (v: Value): Seen => (isErr(v) ? v.err : typeof v === 'boolean' ? String(v) : v);
const typed = (v: Held): string | number => (typeof v === 'object' ? '=' + write(v) : v);

/** With loops, formulas point anywhere. With cuts, blocks are cut and pasted as well. */
type How = 'plain' | 'loops' | 'cuts';
/**
 * Formulas and numbers that make sense often enough. With `loops` they point anywhere, so some run in circles. Otherwise they only look at rows above, and copying
 * keeps that so. COUNT is for plain runs, because it hides the errors of a loop and then the answer depends on where one starts. Cutting can make loops too.
 */
class Maker {
  private below = 99;
  readonly loops: boolean;
  constructor(readonly rng: Rng, readonly rows: number, readonly cols: number, readonly how: How) { this.loops = how === 'loops'; }
  spot(): At { return { row: this.rng.int(0, this.rows - 1), col: this.rng.int(0, this.cols - 1) }; }
  private point() {
    const { rng, loops } = this, { row, col } = this.spot();
    return loops ? { row, col, $row: rng.chance(0.2), $col: rng.chance(0.2) } : { row: rng.int(0, Math.min(row, this.below - 1)), col, $row: false, $col: rng.chance(0.2) };
  }
  private block(): Tree {
    const a = this.point(), b = this.point(), wide = this.rng.chance(0.3);
    return {
      t: 'block', from: { row: Math.min(a.row, b.row), col: wide ? Math.min(a.col, b.col) : a.col, $row: a.$row, $col: a.$col },
      to: { row: Math.max(a.row, b.row), col: wide ? Math.max(a.col, b.col) : a.col, $row: b.$row, $col: b.$col },
    };
  }
  tree(depth = 2): Tree {
    const { rng } = this, r = rng.next();
    if (depth === 0 || r < 0.35) return rng.chance(0.25) ? { t: 'number', n: rng.int(0, 9) } : { t: 'cell', at: this.point() };
    if (r < 0.6) return { t: rng.pick(['+', '-', '*', '/'] as const), a: this.tree(depth - 1), b: this.tree(depth - 1) };
    if (r < 0.9) return { t: rng.pick(['SUM', 'SUM', 'MAX', this.how === 'plain' ? 'COUNT' : 'MAX'] as const), of: rng.chance(0.75) ? [this.block()] : [this.block(), { t: 'cell', at: this.point() }, this.tree(depth - 1)] };
    return { t: 'IF', a: this.tree(depth - 1), b: this.tree(0), yes: this.tree(depth - 1), no: this.tree(depth - 1) };
  }
  held(row: number): Held {
    const r = this.rng.next();
    this.below = row;
    return r < 0.4 || (row === 0 && !this.loops) ? this.rng.step(-50, 200, 0.5) : r < 0.48 ? this.rng.pick(['Revenue', 'n/a', 'Total']) : this.tree();
  }
}

const same = (a: Seen, b: Seen): boolean => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  // Where a loop is about, which of two errors shows depends on which cell was asked first.
  if (typeof a === 'string' && typeof b === 'string' && a[0] === '#' && b[0] === '#' && (a === '#CIRC!' || b === '#CIRC!')) return true;
  return (a ?? null) === (b ?? null);
};

function compare(book: Book, slow: Slow, what: string): void {
  const seen = slow.values(), cells = book.cells(SHEET), wrong: string[] = [];
  if (cells.length !== slow.cells.size) wrong.push(`${cells.length} cells filled, and it should be ${slow.cells.size}`);
  for (const c of cells) {
    const key = `${c.at.row},${c.at.col}`, held = slow.cells.get(key), want = seen.get(key) ?? null, got = plain(c.value);
    if (held === undefined) wrong.push(`${key} should be empty and holds ${c.typed}`);
    else if (typed(held) !== c.typed) wrong.push(`${key} holds ${c.typed}, and it should be ${typed(held)}`);
    else if (!same(got, want)) wrong.push(`${key} ${c.typed} is ${got}, and it should be ${want}`);
  }
  if (wrong.length) throw new Error(`${what}\n${wrong.slice(0, 8).join('\n')}`);
}

/** What every cell holds, shows and looks like. */
const picture = (book: Book): Map<string, string> => new Map(book.cells(SHEET, true).map((c) => [`${c.at.row},${c.at.col}`, JSON.stringify([c.typed, c.value, c.look])]));
/** The screen draws again only what a change names, so a cell that is left out would go on showing its old number. */
function watch(book: Book, what: () => string): void {
  let was = picture(book);
  book.on((change) => {
    const is = picture(book), named = new Set(change.cells.map((c) => `${c.row},${c.col}`)), missed = [...new Set([...was.keys(), ...is.keys()])].filter((k) => was.get(k) !== is.get(k) && !named.has(k));
    if (missed.length) throw new Error(`${what()}: ${change.label} does not say that these cells changed: ${missed.map((k) => `${k} from ${was.get(k)} to ${is.get(k)}`).slice(0, 6).join('; ')}`);
    was = is;
  });
}

/** The same edits, one after another, on both. */
function run(seed: string, edits: number, how: How): void {
  const rng = new Rng(seed), make = new Maker(rng, 14, 8, how), book = new Book({ v: 1, sheets: [{ name: SHEET, cells: {} }] });
  let now = '';
  watch(book, () => now);
  let slow = new Slow(14, 8), past: Slow[] = [], future: Slow[] = [];
  const block = (high: number, wide: number): Range => { const a = make.spot(); return { sheet: SHEET, top: a.row, left: a.col, bottom: a.row + rng.int(0, high), right: a.col + rng.int(0, wide) }; };
  const each = (r: Range, see: (p: At) => void): void => { for (let row = r.top; row <= r.bottom; row++) for (let col = r.left; col <= r.right; col++) see({ row, col }); };
  for (let i = 0; i < edits; i++) {
    now = `${seed}, edit ${i}`;
    const r = rng.next(), before = slow, next = slow.copy();
    let what = '';
    if (r < 0.12 && past.length) { what = 'undo'; future.push(slow); slow = past.pop()!; expect(book.undo()).not.toBeNull(); }
    else if (r < 0.18 && future.length) { what = 'redo'; past.push(slow); slow = future.pop()!; expect(book.redo()).not.toBeNull(); }
    else {
      const change = book.edit('Edit', (e) => {
        if (how === 'cuts' && r < 0.4) {
          const b = block(3, 2), to = make.spot();
          what = `cut ${JSON.stringify([b, to])}`;
          next.move({ row: b.top, col: b.left }, to, b.bottom - b.top + 1, b.right - b.left + 1);
          e.move(b, at(to));
        } else if (r < 0.6) {
          for (let n = rng.int(1, 6); n > 0; n--) { const p = make.spot(), v = make.held(p.row); what += ` set ${p.row},${p.col} to ${typed(v)}`; next.put(p, v); e.set(at(p), typed(v)); }
        } else if (r < 0.66) { const b = block(3, 2); what = `clear ${JSON.stringify(b)}`; each(b, (p) => next.put(p, undefined)); e.clear(b); }
        else if (r < 0.76) {
          const from = make.spot(), down = rng.chance(0.5), to = down ? { ...from, row: from.row + rng.int(1, 5) } : { ...from, col: from.col + rng.int(1, 5) };
          what = `fill ${JSON.stringify([from, to])}`;
          each({ sheet: SHEET, top: from.row, left: from.col, bottom: to.row, right: to.col }, (p) => next.put(p, before.copied(from, p)));
          e.fill({ sheet: SHEET, top: from.row, left: from.col, bottom: from.row, right: from.col }, { sheet: SHEET, top: from.row, left: from.col, bottom: to.row, right: to.col }, 'copy');
        } else if (r < 0.84) {
          const from = block(3, 2), to = make.spot();
          what = `paste ${JSON.stringify([from, to])}`;
          each(from, (p) => { const q = { row: p.row - from.top + to.row, col: p.col - from.left + to.col }; next.put(q, before.copied(p, q)); });
          e.paste(book.clip(from), at(to));
        } else {
          const rows = rng.chance(0.6), n = rng.int(1, 3), p = rows ? rng.int(0, 13) : rng.int(0, 7), wide = Math.max(0, ...[...slow.cells.keys()].map((k) => Number(k.split(',')[1])));
          if (rng.chance(0.5) && wide < 20) { what = `put ${n} ${rows ? 'rows' : 'columns'} in before ${p}`; next.insert(rows ? 'row' : 'col', p, n); if (rows) e.insertRows(SHEET, p, n); else e.insertCols(SHEET, p, n); }
          else { what = `take ${n} ${rows ? 'rows' : 'columns'} out from ${p}`; next.remove(rows ? 'row' : 'col', p, n); if (rows) e.deleteRows(SHEET, p, n); else e.deleteCols(SHEET, p, n); }
        }
      });
      expect(change.refused).toBeUndefined();
      // An edit that changes nothing leaves nothing to undo.
      if (JSON.stringify([...next.cells]) !== JSON.stringify([...before.cells]) && book.canUndo && (past.length + 1 === steps(book))) { past.push(before); future = []; }
      else if (past.length < steps(book)) { past.push(before); future = []; }
      slow = next;
    }
    compare(book, slow, `${seed}, edit ${i}: ${what}`);
    if (i % 5 === 0) {
      const data = book.toData(), again = new Book(data);
      expect(again.toData()).toEqual(data);
      compare(again, slow, `${seed}, opened again after edit ${i}`);
    }
  }
  // All the way back to nothing, and all the way forward again.
  now = `${seed}, going back`;
  const end = book.toData(), back = past.length;
  while (past.length) { book.undo(); slow = past.pop()!; compare(book, slow, `${seed}, going back`); }
  for (let i = 0; i < back; i++) book.redo();
  expect(book.toData()).toEqual(end);
}
const steps = (book: Book): number => (book as unknown as { done: unknown[] }).done.length;

describe('hundreds of random edits give the same book as a slow one that starts from nothing each time', () => {
  for (let i = 0; i < 20; i++) it(`run ${i + 1}`, () => run(`edits ${i}`, 60, 'plain'));
  for (let i = 0; i < 20; i++) it(`run ${i + 1} with circular references`, () => run(`loops ${i}`, 60, 'loops'));
  for (let i = 0; i < 20; i++) it(`run ${i + 1} with cutting and pasting`, () => run(`cuts ${i}`, 60, 'cuts'));
});
