/** Cells and ranges by name: "B4", "Inputs!B4:F9", "C:C", "3:3", and back again. */
import type { Range, Ref } from './types';

/** The last row and column of a sheet, counted from 0. The same as Excel's: XFD1048576. */
export const LAST_ROW = 1_048_575, LAST_COL = 16_383;

/** 0 is "A", 25 is "Z", 26 is "AA". */
export function colName(col: number): string {
  let s = '';
  for (let n = col + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** "A" is 0 and "aa" is 26. Anything that is not a column of the sheet is -1. */
export function colIndex(name: string): number {
  let n = 0;
  for (let i = 0; i < name.length; i++) {
    const d = (name.charCodeAt(i) | 32) - 96;
    if (d < 1 || d > 26) return -1;
    n = n * 26 + d;
  }
  return n > 0 && n <= LAST_COL + 1 ? n - 1 : -1;
}

const CELL = /^\$?([A-Za-z]{1,3})\$?([1-9]\d{0,6})$/;
/** "B4" or "$B$4" as a row and column, or null when it is not a cell of the sheet. */
export function cellAt(text: string): { row: number; col: number } | null {
  const m = CELL.exec(text);
  if (!m) return null;
  const col = colIndex(m[1]), row = Number(m[2]) - 1;
  return col >= 0 && row <= LAST_ROW ? { row, col } : null;
}

/** Splits "'Debt schedule'!C4" into the sheet's name and the rest. The name is null when there is none. */
function splitSheet(text: string): [sheet: string | null, rest: string] {
  const m = /^(?:'((?:[^']|'')+)'|([^'!]+))!(.*)$/s.exec(text);
  return m ? [m[1] ? m[1].replace(/''/g, "'") : m[2], m[3]] : [null, text];
}

function locate(text: string, sheet: string | undefined): [sheet: string, rest: string] {
  const [own, rest] = splitSheet(text.trim());
  const name = own ?? sheet;
  if (!name) throw new Error(`Say which sheet ${text} is on, as in Inputs!${rest}.`);
  return [name, rest];
}

/** "Inputs!B4", or "B4" with a sheet given. Throws when it is not a cell, because that is a mistake in the code that calls it. */
export function ref(a1: string, sheet?: string): Ref {
  const [name, rest] = locate(a1, sheet), at = cellAt(rest);
  if (!at) throw new Error(`"${a1}" is not a cell. Write it like B4 or Inputs!B4.`);
  return { sheet: name, ...at };
}

/** "B4:F9", "B4", "C:C", "C:E", "3:3". Whole rows and columns run to the edge of the sheet. */
export function range(a1: string, sheet?: string): Range {
  const [name, rest] = locate(a1, sheet), halves = rest.split(':'), [a, b = a] = halves;
  const bad = () => new Error(`"${a1}" is not a range. Write it like B4:F9, B4, C:C or 3:3.`);
  if (halves.length > 2) throw bad();
  const p = cellAt(a), q = cellAt(b);
  if (p && q) return { sheet: name, top: Math.min(p.row, q.row), left: Math.min(p.col, q.col), bottom: Math.max(p.row, q.row), right: Math.max(p.col, q.col) };
  if (halves.length < 2) throw bad();
  const cols = [a, b].map((x) => (/^\$?[A-Za-z]{1,3}$/.test(x) ? colIndex(x.replace('$', '')) : -1));
  if (cols.every((c) => c >= 0)) return { sheet: name, top: 0, left: Math.min(...cols), bottom: LAST_ROW, right: Math.max(...cols) };
  const rows = [a, b].map((x) => (/^\$?[1-9]\d{0,6}$/.test(x) ? Number(x.replace('$', '')) - 1 : -1));
  if (rows.every((r) => r >= 0 && r <= LAST_ROW)) return { sheet: name, top: Math.min(...rows), left: 0, bottom: Math.max(...rows), right: LAST_COL };
  throw bad();
}

/** A sheet's name as it goes in a formula: Inputs, 'Debt schedule', 'Bob''s case'. A name that could be read as a cell, such as LBO1, needs the quotes too. */
export function quoteSheet(name: string): string {
  const plain = /^[\p{L}_][\p{L}\p{N}_.]*$/u.test(name) && !cellAt(name) && !/^(r|c|rc|r\d+c?\d*|c\d+|true|false)$/i.test(name);
  return plain ? name : `'${name.replace(/'/g, "''")}'`;
}

const isRange = (r: Ref | Range): r is Range => 'top' in r;

/** "B4", "B4:F9", "C:C". With `sheet` on, "Inputs!B4". */
export function a1(r: Ref | Range, o: { sheet?: boolean } = {}): string {
  const at = o.sheet ? quoteSheet(r.sheet) + '!' : '';
  if (!isRange(r)) return at + colName(r.col) + (r.row + 1);
  if (r.top === 0 && r.bottom === LAST_ROW) return `${at}${colName(r.left)}:${colName(r.right)}`;
  if (r.left === 0 && r.right === LAST_COL) return `${at}${r.top + 1}:${r.bottom + 1}`;
  const from = colName(r.left) + (r.top + 1), to = colName(r.right) + (r.bottom + 1);
  return at + (from === to ? from : `${from}:${to}`);
}

export const rangeOf = (r: Ref): Range => ({ sheet: r.sheet, top: r.row, left: r.col, bottom: r.row, right: r.col });
export const rowsIn = (r: Range): number => r.bottom - r.top + 1;
export const colsIn = (r: Range): number => r.right - r.left + 1;
export const sameRef = (a: Ref, b: Ref): boolean => a.row === b.row && a.col === b.col && a.sheet.toLowerCase() === b.sheet.toLowerCase();
/** Whether a cell sits inside a range. */
export const within = (r: Range, at: Ref): boolean =>
  at.row >= r.top && at.row <= r.bottom && at.col >= r.left && at.col <= r.right && at.sheet.toLowerCase() === r.sheet.toLowerCase();

/** Every cell of a range, row by row. Cut whole rows and columns down first: they hold a million cells. */
export function cellsOf(r: Range): Ref[] {
  const out: Ref[] = [];
  for (let row = r.top; row <= r.bottom; row++) for (let col = r.left; col <= r.right; col++) out.push({ sheet: r.sheet, row, col });
  return out;
}
