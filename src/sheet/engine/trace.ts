/** Finding your way around a book: what a cell reads, what reads it, what it is called, and how its formula works out one step at a time. */
import type { Book } from './book';
import { refOf } from './book';
import { eachRead } from './calc';
import { compile, compileOperand } from './compile';
import type { Formula, Node } from './formula';
import { findFn } from './functions';
import { Grid } from './operand';
import { a1, LAST_ROW } from './refs';
import { NO_LOOK, type Cell, type Sheet } from './store';
import { isDate, numberText } from './typed';
import type { Range, Ref, Value } from './types';
import { isErr, toLogical } from './values';
import { show } from './format';

const cellOf = (book: Book, at: Ref): Cell | undefined => book.calc.sheetNamed(at.sheet)?.at(at.row, at.col);

/** The blocks of cells a formula mentions, each one once, in the order they are written. Names count as the cells they stand for. */
export function readsOf(book: Book, at: Ref): Range[] {
  const out: Range[] = [];
  for (const a of cellOf(book, at)?.reads ?? []) if (!out.some((r) => r.sheet === a.sheet.name && r.top === a.top && r.left === a.left && r.bottom === a.bottom && r.right === a.right)) out.push({ sheet: a.sheet.name, top: a.top, left: a.left, bottom: a.bottom, right: a.right });
  return out;
}

/** Goes from cell to cell, nearest first. */
function walk(start: Cell, next: (c: Cell, see: (d: Cell) => void) => void, all: boolean): Ref[] {
  const found = new Set<Cell>();
  let edge = [start];
  while (edge.length) {
    const further: Cell[] = [];
    for (const c of edge) next(c, (d) => { if (!found.has(d)) { found.add(d); further.push(d); } });
    if (!all) break;
    edge = further;
  }
  return [...found].map(refOf);
}
/** The filled cells a formula reads, nearest first. With `all`, everything they read in turn. In a circular reference the cell itself is among them. */
export function precedents(book: Book, at: Ref, all = false): Ref[] {
  const cell = cellOf(book, at);
  return cell ? walk(cell, (c, see) => eachRead(c, (d) => { if (!d.empty) see(d); }), all) : [];
}
/** The cells whose formulas read this one, nearest first. With `all`, everything that hangs on them in turn. */
export function dependents(book: Book, at: Ref, all = false): Ref[] {
  const sheet = book.calc.sheetNamed(at.sheet), out: Ref[] = [];
  if (!sheet) return out;
  // An empty cell can be read too, and it has no Cell of its own.
  const first = new Set<Cell>();
  book.calc.readers({ sheet, row: at.row, col: at.col }, (c) => first.add(c));
  if (!all) return [...first].map(refOf);
  const found = new Set(first);
  let edge = [...first];
  while (edge.length) {
    const further: Cell[] = [];
    for (const c of edge) book.calc.readers(c, (d) => { if (!found.has(d)) { found.add(d); further.push(d); } });
    edge = further;
  }
  return [...found].map(refOf);
}

// ------------------------------------------------------------------------------------------------ what a cell is called

/** Words that stand for "no number here", which are not headings. */
const BLANKS = /^\s*(n\/?a|nm|n\.m\.?|n\.a\.?|-+|–|—|x|tbd)?\s*$/i;
/** A number that was typed as text, such as '150 or (1,200), is not a heading either. A year is. */
const NUMBER = /^\s*(?!(19[5-9]|20\d|21[0-4])\d\s*$)[-+($]*[\d.,]+\s*[)%x]*\s*$/i;
const words = (c: Cell | undefined): string | null => (c && typeof c.value === 'string' && !BLANKS.test(c.value) && !NUMBER.test(c.value) ? c.value.trim() : null);
const isYear = (v: Value | undefined): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1950 && v <= 2150;
/** Whether a cell is one of the numbers of its row: a number, a formula, "n/a" in place of one, or empty with a format waiting for one. */
const counts = (c: Cell | undefined): boolean => !!c && (c.empty ? c.look !== NO_LOOK : !!c.formula || !words(c));

/** The words at the left of a row. Units between the label and the numbers are passed over, and so is anything that belongs to a block further left. */
function rowLabel(sheet: Sheet, row: number, col: number): string | null {
  let c = col - 1;
  while (c >= 0 && !words(sheet.at(row, c))) c--;
  let label = words(sheet.at(row, c));
  for (c--; c >= 0; c--) {
    const further = words(sheet.at(row, c));
    if (!further) break;
    label = further;
  }
  return label;
}
/** A date, a year in a run of years, or words. */
function heading(sheet: Sheet, row: number, col: number): string | null {
  const c = sheet.at(row, col), text = words(c);
  if (!c || text) return text;
  if (typeof c.value !== 'number') return null;
  const next = [sheet.at(row, col - 1)?.value, sheet.at(row, col + 1)?.value];
  if (isDate(c.look.num) || (isYear(c.value) && next.some((v, i) => isYear(v ?? undefined) && v === (c.value as number) + (i ? 1 : -1)))) return show(c.value, c.look.num).text.trim();
  return null;
}
function columnLabel(sheet: Sheet, row: number, col: number): string | null {
  for (let r = row - 1; r >= 0; r--) {
    const text = heading(sheet, r, col);
    if (!text) continue;
    // A row with a single number under a wide heading, such as a tax rate above which years happen to run, is not about that year.
    const wide = [col - 1, col + 1].some((c) => c >= 0 && heading(sheet, r, c) !== null), used = sheet.columns.filter((column) => counts(column?.[row])).length;
    return wide && used <= 1 ? null : text;
  }
  return null;
}
/**
 * What a cell is, in the words of the sheet: "Revenue, 2027E". That is the label at the left of its row and the heading above its column.
 * A cell with words in it is called by those words. Where there is nothing to go by, it is "cell B4".
 */
export function labelOf(book: Book, at: Ref): string {
  const sheet = book.calc.sheetNamed(at.sheet), cell = sheet?.at(at.row, at.col);
  if (!sheet || at.row > LAST_ROW) return `cell ${a1(at)}`;
  const own = cell?.formula ? null : words(cell);
  if (own) return own;
  const parts = [rowLabel(sheet, at.row, at.col), columnLabel(sheet, at.row, at.col)].filter((p) => p !== null);
  return parts.length ? parts.map((p) => p.replace(/\s*:$/, '')).join(', ') : `cell ${a1(at)}`;
}

// ------------------------------------------------------------------------------------------------ one step at a time

/** One step of working out a formula. */
export interface Worked {
  /** The formula as it stands before this step, with its equals sign. */
  text: string;
  /** The part that is worked out now: text.slice(from, to). */
  from: number;
  to: number;
  /** What that part comes to. */
  value: Value;
  /** The same, written the way it goes into the formula. */
  becomes: string;
}

const written = (v: Value): string => (isErr(v) ? v.err : typeof v === 'string' ? `"${v.replace(/"/g, '""')}"` : typeof v === 'number' ? numberText(Number(v.toPrecision(10))) : v === null ? '0' : v ? 'TRUE' : 'FALSE');
const parts = (n: Node): Node[] => (n.t === 'sign' || n.t === 'join' ? [n.a, n.b] : n.t === 'minus' || n.t === 'plus' || n.t === 'percent' || n.t === 'bracket' ? [n.a] : n.t === 'call' ? n.args : n.t === 'union' ? n.parts : []);

/** How a formula works out, from the inside to the outside, the way Evaluate Formula shows it in Excel. The last step gives the value of the cell. */
export function stepsOf(book: Book, at: Ref): Worked[] {
  const cell = cellOf(book, at), out: Worked[] = [];
  book.value(at);
  if (!cell?.formula) return out;
  const { text, tree }: Formula = cell.formula, place = book.calc.placeOf(cell), done = new Map<Node, string>();

  /** The formula as it stands, and where one part of it is. */
  const written0 = (target: Node): Pick<Worked, 'text' | 'from' | 'to'> => {
    let s = '=', from = 0, to = 0;
    const go = (n: Node): void => {
      const start = s.length, known = done.get(n);
      if (known !== undefined) s += known;
      else {
        let i = n.from;
        for (const p of parts(n)) { s += text.slice(i, p.from); go(p); i = p.to; }
        s += text.slice(i, n.to);
      }
      if (n === target) { from = start; to = s.length; }
    };
    go(tree);
    return { text: s, from, to };
  };
  const valueOf = (n: Node): Value => compile(n, place)();
  const isList = (n: Node): boolean => { const v = compileOperand(n, place)(); return v instanceof Grid && v.values.length > 1; };
  const settle = (n: Node): void => {
    const value = n === tree ? cell.value : valueOf(n), becomes = written(value);
    out.push({ ...written0(n), value, becomes });
    done.set(n, becomes);
  };

  const visit = (n: Node, wantsCells = false): void => {
    switch (n.t) {
      case 'ref': case 'name': {
        const one = n.t === 'name' || n.points.kind === 'cell';
        if (!wantsCells && one && !isList(n)) settle(n);
        return;
      }
      case 'bracket': {
        visit(n.a, wantsCells);
        const inner = done.get(n.a);
        if (inner !== undefined) done.set(n, inner.startsWith('-') ? `(${inner})` : inner);
        return;
      }
      case 'minus': case 'plus': case 'percent':
        if (isList(n)) return;
        // -5 and 10% are numbers as they stand.
        if (n.a.t === 'value') return;
        visit(n.a);
        return settle(n);
      case 'sign':
        if (isList(n)) return;
        visit(n.a);
        visit(n.b);
        return settle(n);
      case 'call': {
        const f = findFn(n.name);
        if (n.name === 'IF' && n.args.length) {
          visit(n.args[0]);
          const yes = toLogical(valueOf(n.args[0])), branch = typeof yes === 'boolean' ? n.args[yes ? 1 : 2] : undefined;
          if (branch && branch.t !== 'gap') visit(branch);
        } else if ((n.name === 'IFERROR' || n.name === 'IFNA') && n.args.length > 1) {
          visit(n.args[0]);
          const first = valueOf(n.args[0]);
          if (isErr(first) && (n.name === 'IFERROR' || first.err === '#N/A')) visit(n.args[1]);
        } else if (f) n.args.forEach((a, i) => {
          const fixed = f.kinds.length - f.repeat, kind = f.kinds[i < fixed ? i : fixed + ((i - fixed) % (f.repeat || 1))];
          // What a function reads as cells stays as it is written, and so does what it only works out when it needs to.
          if (kind !== 'z' && a.t !== 'gap') visit(a, kind === 'r' || kind === 'a');
        });
        return settle(n);
      }
      case 'join': case 'union': case 'array': case 'gap': case 'value': return;
    }
  };
  visit(tree);
  if (!done.has(tree)) settle(tree);
  return out;
}
