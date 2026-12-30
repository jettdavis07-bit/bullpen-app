/** What a formula passes around while it is being worked out: single values, blocks of cells, and arrays. */
import { LENT, type Cell, type Sheet } from './store';
import type { Err, Value } from './types';

/**
 * Reading a cell that has not been worked out yet throws the cell itself. The recalculation in calc.ts catches it, works that one out first and tries again.
 * It is rare, because cells are visited in the right order to begin with. A cell that is only LENT can be read: a loop is settling, and it still has its old value.
 */
export function read(sheet: Sheet, row: number, col: number): Value {
  const cell = sheet.at(row, col);
  if (!cell) return null;
  if (cell.state > LENT) throw cell;
  return cell.value;
}

/** A block of cells on a sheet, as in B2:B9. Its values are read when they are needed. */
export class Area {
  constructor(readonly sheet: Sheet, readonly top: number, readonly left: number, readonly bottom: number, readonly right: number) {}
  get rows(): number { return this.bottom - this.top + 1; }
  get cols(): number { return this.right - this.left + 1; }
  /** Row and column inside the block, from 0. */
  get(row: number, col: number): Value { return read(this.sheet, this.top + row, this.left + col); }
  /** The rows and columns worth reading: a whole column stops at the last cell in use. */
  get usedRows(): number { return Math.max(0, Math.min(this.rows, this.sheet.depth(this.left, this.right) - this.top)); }
  get usedCols(): number { return Math.max(0, Math.min(this.cols, this.sheet.columns.length - this.left)); }
  /** Part of the block, or null when it falls outside. */
  part(row: number, col: number, rows: number, cols: number): Area {
    return new Area(this.sheet, this.top + row, this.left + col, this.top + row + rows - 1, this.left + col + cols - 1);
  }
  /** Every cell that holds something, row by row, until `see` returns true. */
  each(see: (cell: Cell) => boolean | void): void {
    const { columns } = this.sheet, bottom = Math.min(this.bottom, this.top + this.usedRows - 1), right = Math.min(this.right, columns.length - 1);
    for (let row = this.top; row <= bottom; row++) {
      for (let col = this.left; col <= right; col++) {
        const cell = columns[col]?.[row];
        if (!cell) continue;
        if (cell.state > LENT) throw cell;
        if (see(cell)) return;
      }
    }
  }
}

/** Several blocks in one, as in (B2,D2:H2). */
export class Areas {
  constructor(readonly parts: readonly Area[]) {}
}

/** Values in rows and columns that are not on a sheet: {1,2;3,4}, or what B2:B9*C2:C9 comes to. */
export class Grid {
  constructor(readonly rows: number, readonly cols: number, readonly values: readonly Value[]) {}
  get(row: number, col: number): Value { return this.values[row * this.cols + col]; }
}

export type Operand = Value | Area | Areas | Grid;

export const isBlock = (x: Operand): x is Area | Grid => x instanceof Area || x instanceof Grid;

/** A block of cells as an array. Whole columns are cut to the part in use, the same for every column of a sheet so that C:C*D:D lines up. */
export function toGrid(x: Area | Grid): Grid {
  if (x instanceof Grid) return x;
  const whole = x.top === 0 && x.rows > 100_000, wide = x.left === 0 && x.cols > 10_000;
  const rows = whole ? Math.max(1, x.sheet.depth(0, x.sheet.columns.length - 1)) : x.rows, cols = wide ? Math.max(1, x.sheet.columns.length) : x.cols;
  const values: Value[] = new Array<Value>(rows * cols);
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++) values[i++] = x.get(r, c);
  return new Grid(rows, cols, values);
}

/** The one value of an operand, or an array when it holds several. */
export function single(x: Operand): Value | Grid {
  if (x instanceof Area) return x.top === x.bottom && x.left === x.right ? read(x.sheet, x.top, x.left) : toGrid(x);
  if (x instanceof Grid) return x.values.length === 1 ? x.values[0] : x;
  if (x instanceof Areas) return single(x.parts[0]);
  return x;
}

/** The value in the top left corner. A cell can only show one. */
export function firstOf(x: Operand): Value {
  if (x instanceof Areas) return firstOf(x.parts[0]);
  return x instanceof Area || x instanceof Grid ? x.get(0, 0) : x;
}

/** Works something out for each value of one or more arrays, stretching single values, rows and columns to fit. A gap where two arrays do not line up is #N/A. */
export function spread(xs: readonly (Value | Grid)[], work: (vs: Value[]) => Value, missing: Err): Value | Grid {
  let rows = 1, cols = 1;
  for (const x of xs) if (x instanceof Grid) { rows = Math.max(rows, x.rows); cols = Math.max(cols, x.cols); }
  const out: Value[] = new Array<Value>(rows * cols);
  for (let r = 0, i = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let short = false;
      const vs = xs.map((x) => {
        if (!(x instanceof Grid)) return x;
        const row = x.rows === 1 ? 0 : r, col = x.cols === 1 ? 0 : c;
        if (row < x.rows && col < x.cols) return x.get(row, col);
        short = true;
        return null;
      });
      out[i++] = short ? missing : work(vs);
    }
  }
  return new Grid(rows, cols, out);
}
