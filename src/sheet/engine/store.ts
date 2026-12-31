/** Where cells live while a book is open. A cell knows what was typed into it, how it looks and what it comes to. */
import type { Formula } from './formula';
import type { Area } from './operand';
import { range as readRange } from './refs';
import type { Look, Range, SheetData, TableData, Value } from './types';

/**
 * Where a cell stands while a book is being worked out. DONE and LENT can be read; the others make a formula that needs them wait.
 * LENT: part of a loop that is allowed to settle, holding its old value until it has been worked out.
 * STALE: has to be worked out. WAITING: is waiting for the cells it reads. STUCK: was tried, and needs one that is still waiting.
 */
export const DONE = 0, LENT = 1, STALE = 2, WAITING = 3, STUCK = 4;
export type State = typeof DONE | typeof LENT | typeof STALE | typeof WAITING | typeof STUCK;

export const NO_LOOK: Look = Object.freeze({});

export class Cell {
  /** What was typed when it is not a formula. */
  typed: string | number | boolean | null = null;
  formula: Formula | null = null;
  /** Shared between cells and never changed in place. */
  look: Look = NO_LOOK;
  value: Value = null;
  /** The sensitivity table this cell is an answer of. */
  table: Table | null = null;

  // The rest belongs to calc.ts.
  /** Every block of cells the formula mentions. */
  reads: readonly Area[] = [];
  state: State = DONE;
  run: (() => Value) | null = null;
  /** The cell this one is waiting for. */
  waits: Cell | null = null;
  before: Value = null;
  /** When it was last worked out, counted across the book. */
  turn = 0;
  /** Goes up when the formula changes, so that old links to it can be told apart. */
  version = 0;

  constructor(readonly sheet: Sheet, readonly row: number, readonly col: number) {}

  /** Nothing typed and nothing worked out. It may still have a look. */
  get empty(): boolean { return this.typed === null && !this.formula && !this.table; }
}

/** A sensitivity table on its sheet, with its ranges read. */
export interface Table {
  sheet: Sheet;
  data: TableData;
  block: Range;
  rowInput: { row: number; col: number } | null;
  colInput: { row: number; col: number } | null;
}

/** Everything about a sheet that is not in a cell. Never changed in place, so that undo can hold on to an old one. */
export type Layout = Omit<SheetData, 'cells' | 'looks'>;

/** The cells of a column in order. When something sits very far down, going by what is there beats walking a million empty rows. */
const filled = (column: readonly (Cell | undefined)[]): Cell[] => (column.length > 5000 ? Object.keys(column).map((k) => column[Number(k)]) : column).filter((c) => c !== undefined);

export class Sheet {
  /** Cells by column, then by row. Whole columns are what models are made of, and this makes reading down one fast. */
  readonly columns: (Cell | undefined)[][] = [];
  /** Rows folded away, which SUBTOTAL(109,...) leaves out. */
  folded: (readonly [from: number, to: number])[] = [];
  tables: Table[] = [];
  /** What a test does not let anyone change. */
  locks: Range[] = [];
  /** Changed by journal.ts only. */
  layout: Layout;

  constructor(public name: string) { this.layout = { name }; }

  isLocked(row: number, col: number): boolean { return this.locks.some((r) => row >= r.top && row <= r.bottom && col >= r.left && col <= r.right); }
  /** Takes over a new layout, and works out what follows from it. */
  arrange(layout: Layout): void {
    this.layout = layout;
    this.name = layout.name;
    this.folded = (layout.groups?.rows ?? []).flatMap(([from, to, closed]) => (closed ? [[from, to] as const] : []));
    this.locks = (layout.locked ?? []).map((r) => readRange(r, layout.name));
  }

  isFolded(row: number): boolean { return this.folded.some(([from, to]) => row >= from && row <= to); }

  at(row: number, col: number): Cell | undefined { return this.columns[col]?.[row]; }

  /** The cell at a place, made if there is none. */
  make(row: number, col: number): Cell {
    const column = (this.columns[col] ??= []);
    return (column[row] ??= new Cell(this, row, col));
  }
  drop(row: number, col: number): void {
    const column = this.columns[col];
    if (!column || !(row in column)) return;
    delete column[row];
    let end = column.length;
    while (end > 0 && !column[end - 1]) end--;
    column.length = end;
  }
  *[Symbol.iterator](): Generator<Cell> {
    for (const column of this.columns) if (column) yield* filled(column);
  }
  /** The cells that are there in part of the sheet, column by column. */
  *inside(top: number, left: number, bottom: number, right: number): Generator<Cell> {
    for (let col = left; col <= Math.min(right, this.columns.length - 1); col++) {
      const column = this.columns[col] ?? [], end = Math.min(bottom, column.length - 1);
      // A short span is read place by place. Going through the whole column for one cell, once for each formula of a long block, froze the screen.
      if (end - top < 5000) for (let row = top; row <= end; row++) { const cell = column[row]; if (cell) yield cell; }
      else for (const cell of filled(column)) if (cell.row >= top && cell.row <= bottom) yield cell;
    }
  }

  /** How far down anything sits in these columns. Whole-column ranges stop here instead of at row 1,048,576. */
  depth(left: number, right: number): number {
    let deepest = 0;
    for (let c = left; c <= Math.min(right, this.columns.length - 1); c++) deepest = Math.max(deepest, this.columns[c]?.length ?? 0);
    return deepest;
  }

  /** The smallest block that holds everything typed or formatted. */
  used(): Range | null {
    let top = Infinity, bottom = -1, left = Infinity, right = -1;
    this.columns.forEach((column, col) => {
      if (!column?.length) return;
      left = Math.min(left, col);
      right = Math.max(right, col);
      bottom = Math.max(bottom, column.length - 1);
      top = Math.min(top, filled(column)[0]?.row ?? Infinity);
    });
    return bottom < 0 ? null : { sheet: this.name, top, left, bottom, right };
  }
}
