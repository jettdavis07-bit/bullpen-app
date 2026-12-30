/** Where cells live while a book is open. A cell knows what was typed into it, how it looks and what it comes to. */
import type { Formula } from './formula';
import type { Area } from './operand';
import type { Look, Range, TableData, Value } from './types';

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

export class Sheet {
  /** Cells by column, then by row. Whole columns are what models are made of, and this makes reading down one fast. */
  readonly columns: (Cell | undefined)[][] = [];
  /** Rows folded away, which SUBTOTAL(109,...) leaves out. */
  folded: (readonly [from: number, to: number])[] = [];
  tables: Table[] = [];

  constructor(public name: string) {}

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
    for (const column of this.columns) if (column) for (const cell of column) if (cell) yield cell;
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
      top = Math.min(top, column.findIndex((cell) => cell !== undefined));
    });
    return bottom < 0 ? null : { sheet: this.name, top, left, bottom, right };
  }
}
