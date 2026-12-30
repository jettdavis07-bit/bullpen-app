/** The shapes everyone shares: what a cell can hold, how it looks, and a whole book as plain data. */

export type ErrCode = '#DIV/0!' | '#N/A' | '#NAME?' | '#NUM!' | '#REF!' | '#VALUE!' | '#CIRC!';
export interface Err { err: ErrCode }
/** What a cell can be. An empty cell is null. Dates are day numbers, as in Excel: 1/31/2027 is 46418. */
export type Value = number | string | boolean | null | Err;

/** Row and column count from 0. `sheet` is the sheet's name. */
export interface Ref { sheet: string; row: number; col: number }
export interface Range { sheet: string; top: number; left: number; bottom: number; right: number }

export type Ink = 'blue' | 'black' | 'green' | 'red' | 'grey' | 'white';
export type Fill = 'yellow' | 'blue' | 'grey' | 'green' | 'red' | 'navy';

/** How a cell looks. Left out means the default. */
export interface Look {
  /** A real Excel number format: "#,##0.0_);(#,##0.0)". */
  num?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** Blue is typed, black is worked out, green comes from another sheet. */
  ink?: Ink;
  fill?: Fill;
  top?: 'thin' | 'double';
  bottom?: 'thin' | 'double';
  box?: boolean;
  align?: 'left' | 'center' | 'right';
  indent?: 1 | 2 | 3;
  wrap?: boolean;
}

export interface BookData {
  v: 1;
  sheets: SheetData[];
  /** "tax_rate": "Inputs!$C$4" */
  names?: Record<string, string>;
  /** Present when circular references are allowed to settle. Excel starts with 100 and 0.001. */
  iterate?: { max: number; change: number };
}

/** A sensitivity table, laid out the way Excel does it. */
export interface TableData {
  /** The whole block, as you would select it in Excel: the row and column of inputs, and the formula in the corner or along the edge. */
  at: string;
  /** The cell that takes each value along the top row. It has to be on the same sheet, as in Excel. */
  rowInput?: string;
  /** The cell that takes each value down the left column. */
  colInput?: string;
}

/** Rows or columns folded together, counted from 0, both ends included. */
export type Group = [from: number, to: number, closed?: boolean];

export interface SheetData {
  name: string;
  /**
   * "B4": what was typed, and optionally which look (an index into `looks`). Text that starts with "=" is a formula.
   * Text that is meant to start with "=" or with an apostrophe gets one more apostrophe in front, as it does in Excel.
   */
  cells: Record<string, [typed: string | number | boolean | null, look?: number]>;
  looks?: Look[];
  /** "A": 28, in characters. */
  widths?: Record<string, number>;
  /** "C5": what is above and left of it stays put. */
  freeze?: string;
  groups?: { rows?: Group[]; cols?: Group[] };
  tables?: TableData[];
  /** Ranges a test does not let you change. */
  locked?: string[];
  notes?: Record<string, string>;
}
