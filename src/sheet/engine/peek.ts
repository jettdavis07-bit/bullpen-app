/** What the screen asks for while someone types or selects: references to color, the function they are inside, what the cell would show, and where the keys go. */
import type { Book } from './book';
import { reads } from './content';
import { show, type Shown } from './format';
import { isTrouble, readFormula, type Trouble } from './formula';
import { FUNCTIONS } from './functions';
import type { FnInfo } from './functions/define';
import { piecesOf, type Piece } from './pieces';
import { LAST_COL, LAST_ROW } from './refs';
import type { Cell } from './store';
import { readEntry } from './typed';
import type { Err, Range, Ref, Value } from './types';
import { isErr } from './values';

/** What is wrong with something being typed, or null when it is fine or not a formula at all. */
export function troubleIn(text: string): Trouble | null {
  if (text.length < 2 || text[0] !== '=') return null;
  const f = readFormula(text);
  return isTrouble(f) ? f : null;
}

/** A reference in a formula and the cells it points at. */
export interface Pointing {
  /** text.slice(from, to). */
  from: number;
  to: number;
  cells: Range;
  /** Counts from 0. The same cells get the same number, so they can have the same color. */
  color: number;
}
/** Every reference in a formula that is being typed on `sheet`, finished or not. Names that stand for cells are among them. */
export function pointing(book: Book, text: string, sheet: string): Pointing[] {
  const out: Pointing[] = [];
  if (text[0] !== '=') return out;
  for (const p of piecesOf(text)) {
    const behind = p.kind === 'name' ? book.world.names.get(p.text.toLowerCase())?.tree : null, points = p.points ?? (behind?.t === 'ref' ? behind.points : undefined);
    const on = points && book.calc.sheetNamed(points.sheet ?? sheet);
    if (!points || !on) continue;
    const { top, left, bottom, right } = points, cells = { sheet: on.name, top, left, bottom, right };
    const twin = out.find(({ cells: c }) => c.sheet === on.name && c.top === top && c.left === left && c.bottom === bottom && c.right === right);
    out.push({ from: p.from, to: p.to, cells, color: twin ? twin.color : new Set(out.map((x) => x.color)).size });
  }
  return out;
}

/** The function someone is typing the arguments of. */
export interface Hint {
  fn: FnInfo;
  /** The arguments as they are shown, optional ones in square brackets: ["rate", "nper", "pv", "[fv]", "[type]"]. */
  args: string[];
  /** Which of `args` the caret is in, or -1 when there are more than the function takes. */
  arg: number;
  /** Where the function's name sits in the text. */
  from: number;
  to: number;
}
export function hintAt(text: string, caret: number): Hint | null {
  if (text[0] !== '=') return null;
  const open: { name: Piece | null; commas: number }[] = [];
  let before: Piece | null = null;
  for (const p of piecesOf(text)) {
    if (p.from >= caret) break;
    if (p.kind === 'open' || p.text === '{') open.push({ name: before?.kind === 'function' ? before : null, commas: 0 });
    else if (p.kind === 'close' || p.text === '}') { if (p.to <= caret) open.pop(); }
    else if (p.kind === 'comma') { const last = open.at(-1); if (last) last.commas++; }
    if (p.kind !== 'space') before = p;
  }
  for (const { name, commas } of open.reverse()) {
    const fn = name && FUNCTIONS.find((f) => f.name === name.text.toUpperCase());
    if (!fn) continue;
    const fixed = fn.args.length - fn.repeat, args = fn.args.slice(0, fixed).map((a) => (a.optional ? `[${a.name}]` : a.name));
    if (fn.repeat) {
      // SUM(number1, [number2], ...) grows as arguments are added, as Excel's hint does.
      const rounds = Math.max(2, Math.floor((commas - fixed) / fn.repeat) + 2);
      for (let n = 1; n <= rounds; n++) for (const a of fn.args.slice(fixed)) args.push(n === 1 ? a.name + n : `[${a.name}${n}]`);
      args.push('...');
    }
    return { fn, args, arg: commas < args.length ? commas : -1, from: name.from, to: name.to };
  }
  return null;
}

/** A function or a name that starts with the word at the caret. */
export interface Suggestion { name: string; kind: 'function' | 'name'; say: string }
/** What a half-typed word could become. `from` and `to` are the part to replace. Null when the caret is not at the end of a word. */
export function suggestions(book: Book, text: string, caret: number): { from: number; to: number; list: Suggestion[] } | null {
  if (text[0] !== '=') return null;
  const word = piecesOf(text).find((p) => p.kind === 'name' && p.to === caret);
  if (!word) return null;
  const start = word.text.toUpperCase(), names = book.names();
  const list: Suggestion[] = [
    ...Object.keys(names).filter((n) => n.toUpperCase().startsWith(start)).map((name) => ({ name, kind: 'name' as const, say: `Stands for ${names[name]}.` })),
    ...FUNCTIONS.filter((f) => f.name.startsWith(start)).map(({ name, say }) => ({ name, kind: 'function' as const, say })),
  ];
  return list.length ? { from: word.from, to: word.to, list } : null;
}

export interface Preview extends Shown {
  value: Value;
  /** Set when it is a formula that cannot be read. */
  trouble?: Trouble;
}
/** What a cell would show if this were typed into it. The book does not change. */
export function preview(book: Book, at: Ref, text: string): Preview {
  const num = book.look(at).num, entry = readEntry(text, num, reads);
  if (!entry.formula) return { value: entry.value, ...show(entry.value, num ?? entry.num) };
  const f = readFormula(entry.value as string);
  if (isTrouble(f)) return { value: null, text: '', trouble: f };
  const sheet = book.calc.sheetNamed(at.sheet);
  if (!sheet) return { value: null, text: '' };
  book.value(at);
  const value = book.calc.probe({ sheet, row: at.row, col: at.col }, f);
  return { value, ...show(value, num) };
}

/** What the bar at the bottom shows about a selection. */
export interface Summary {
  /** Cells with something in them. */
  count: number;
  /** Cells with a number in them. The rest is null when there are none. */
  numbers: number;
  /** An error in the selection is the answer to all of these, as in Excel. */
  sum: number | Err | null;
  average: number | Err | null;
  min: number | Err | null;
  max: number | Err | null;
}
export function summaryOf(book: Book, blocks: Range | readonly Range[]): Summary {
  let count = 0, numbers = 0, sum = 0, min = Infinity, max = -Infinity, error: Err | null = null;
  const seen = new Set<Cell>();
  for (const b of Array.isArray(blocks) ? (blocks as readonly Range[]) : [blocks as Range]) {
    book.value({ sheet: b.sheet, row: b.top, col: b.left });
    const columns = book.calc.sheetNamed(b.sheet)?.columns ?? [];
    for (let col = b.left; col <= Math.min(b.right, columns.length - 1); col++) for (let row = b.top; row <= Math.min(b.bottom, (columns[col]?.length ?? 0) - 1); row++) {
      const c = columns[col]?.[row];
      if (!c || c.empty || seen.has(c)) continue;
      seen.add(c);
      count++;
      if (typeof c.value === 'number') { numbers++; sum += c.value; min = Math.min(min, c.value); max = Math.max(max, c.value); } else if (isErr(c.value)) error ??= c.value;
    }
  }
  const or = (x: number) => error ?? (numbers ? x : null);
  return { count, numbers, sum: or(sum), average: or(sum / numbers), min: or(min), max: or(max) };
}

// ------------------------------------------------------------------------------------------------ keys

const DOLLARS = [['', ''], ['$', '$'], ['', '$'], ['$', '']];
/**
 * The F4 key: B4, $B$4, B$4, $B4 and back to B4. `from` and `to` are the caret, or the two ends of what is selected. With a caret only the cell it touches turns,
 * so one end of B2:B9 can be held by itself. Brings back the new text with that part selected, or null when there is no reference there.
 */
export function turnDollars(text: string, from: number, to: number): { text: string; from: number; to: number } | null {
  if (text[0] !== '=') return null;
  let out = text, moved = 0, start = -1, end = -1, state: number | null = null;
  for (const p of piecesOf(text)) {
    if (p.kind !== 'ref' || p.to < from || p.from > to) continue;
    const cellsAt = p.from + (p.text.lastIndexOf('!') + 1), whole = p.points!.kind === 'cols' || p.points!.kind === 'rows';
    for (const m of text.slice(cellsAt, p.to).matchAll(/(\$?)([A-Za-z]*)(\$?)(\d*)/g)) {
      const a = cellsAt + m.index, b = a + m[0].length;
      if (!m[0] || b < from || a > to) continue;
      const [, $col, col, $row, row] = m, now: number = state ?? (whole ? ($col || $row ? 0 : 1) : (DOLLARS.findIndex(([c, r]) => c === $col && r === $row) + 1) % 4);
      state = now;
      const next = whole ? (now ? '$' : '') + col + row : DOLLARS[now][0] + col + DOLLARS[now][1] + row;
      out = out.slice(0, a + moved) + next + out.slice(b + moved);
      if (start < 0) start = a + moved;
      moved += next.length - m[0].length;
      end = b + moved;
    }
  }
  return state === null ? null : { text: out, from: start, to: end };
}

export type Way = 'up' | 'down' | 'left' | 'right';
const STEP: Record<Way, [row: number, col: number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
/** Where Ctrl and an arrow key go: to the end of a run of filled cells, or across the gap to the next one, or to the edge of the sheet. */
export function jump(book: Book, at: Ref, way: Way): Ref {
  const sheet = book.calc.sheetNamed(at.sheet), [down, across] = STEP[way], used = sheet?.used() ?? null;
  const filled = (row: number, col: number): boolean => { const c = sheet?.at(row, col); return !!c && !c.empty; };
  const inside = (row: number, col: number): boolean => row >= 0 && col >= 0 && row <= LAST_ROW && col <= LAST_COL;
  let row = at.row + down, col = at.col + across;
  if (!inside(row, col)) return at;
  const run = filled(at.row, at.col) && filled(row, col);
  for (;;) {
    if (run) { if (!inside(row + down, col + across) || !filled(row + down, col + across)) return { sheet: at.sheet, row, col }; }
    else if (filled(row, col)) return { sheet: at.sheet, row, col };
    else if (!used || (down > 0 && row >= used.bottom) || (across > 0 && col >= used.right)) return { sheet: at.sheet, row: down > 0 ? LAST_ROW : row, col: across > 0 ? LAST_COL : col };
    if (!inside(row + down, col + across)) return { sheet: at.sheet, row, col };
    row += down;
    col += across;
  }
}
/** The block of filled cells around a cell, up to the first empty row and column on every side. This is what Ctrl+A selects first. */
export function regionOf(book: Book, at: Ref): Range {
  const sheet = book.calc.sheetNamed(at.sheet), r: Range = { sheet: at.sheet, top: at.row, left: at.col, bottom: at.row, right: at.col };
  const any = (top: number, left: number, bottom: number, right: number): boolean => {
    for (let row = Math.max(0, top); row <= bottom; row++) for (let col = Math.max(0, left); col <= right; col++) { const c = sheet?.at(row, col); if (c && !c.empty) return true; }
    return false;
  };
  for (let grew = true; grew; ) {
    grew = false;
    if (r.top > 0 && any(r.top - 1, r.left - 1, r.top - 1, r.right + 1)) { r.top--; grew = true; }
    if (any(r.bottom + 1, r.left - 1, r.bottom + 1, r.right + 1)) { r.bottom++; grew = true; }
    if (r.left > 0 && any(r.top - 1, r.left - 1, r.bottom + 1, r.left - 1)) { r.left--; grew = true; }
    if (any(r.top - 1, r.right + 1, r.bottom + 1, r.right + 1)) { r.right++; grew = true; }
  }
  return r;
}
/** The numbers that Alt and = would add up in a cell: the ones right above it or, when there are none, the ones to its left. */
export function sumFor(book: Book, at: Ref): Range | null {
  book.value(at);
  const sheet = book.calc.sheetNamed(at.sheet), number = (row: number, col: number): boolean => typeof sheet?.at(row, col)?.value === 'number';
  const run = (down: boolean, skip: boolean): Range | null => {
    const last = (down ? at.row : at.col) - 1, is = (i: number) => (down ? number(i, at.col) : number(at.row, i));
    let i = last;
    if (skip) while (i >= 0 && !is(i)) i--;
    if (i < 0 || !is(i)) return null;
    while (i > 0 && is(i - 1)) i--;
    return down ? { sheet: at.sheet, top: i, left: at.col, bottom: last, right: at.col } : { sheet: at.sheet, top: at.row, left: i, bottom: at.row, right: last };
  };
  return run(true, false) ?? run(false, false) ?? run(true, true) ?? run(false, true);
}
