/** Finding a value in a table, and pointing at cells by position. */
import { Area, Areas, Grid, isBlock, toGrid, type Operand } from '../operand';
import { piecesOf } from '../pieces';
import { colName, LAST_COL, LAST_ROW, quoteSheet } from '../refs';
import type { Err, Value } from '../types';
import { compare, isErr, NA, REF, VALUE } from '../values';
import { fn, fnAt, volatile, type Fn } from './define';
import { hasWildcard, wildcard } from './gather';

type Block = Area | Grid;
const asBlock = (x: Operand): Block | Err => (x instanceof Areas ? x.parts[0] : isBlock(x) ? x : isErr(x) ? x : new Grid(1, 1, [x]));

/** A row or column of a block as a list that is read as it is needed. */
interface Line { length: number; at: (i: number) => Value }
function lineOf(b: Block, down: boolean, across = 0): Line {
  const length = down ? (b instanceof Area ? Math.min(b.rows, b.usedRows) : b.rows) : b instanceof Area ? Math.min(b.cols, b.usedCols) : b.cols;
  return { length, at: down ? (i) => b.get(i, across) : (i) => b.get(across, i) };
}

type Known = Exclude<Value, Err>;
const alike = (a: Value, b: Value): boolean => typeof a === typeof b && a !== null && b !== null && !isErr(a) && !isErr(b);

/** The first place that holds exactly this, or -1. Text may use * and ? when `wild` is on. */
function findExact(line: Line, target: Known, wild: boolean, fromEnd = false): number {
  const pattern = wild && typeof target === 'string' && hasWildcard(target) ? wildcard(target) : null, want = target ?? 0;
  for (let k = 0; k < line.length; k++) {
    const i = fromEnd ? line.length - 1 - k : k, v = line.at(i);
    if (pattern ? typeof v === 'string' && pattern.test(v) : alike(v, want) && compare(v as Known, want) === 0) return i;
  }
  return -1;
}

/**
 * The last place whose value is no more than the target in a list sorted upward, or -1. It halves the list again and again, as Excel does,
 * so on a list that is not sorted it goes wrong in the same way. Cells of another kind and errors are stepped over, which is what makes LOOKUP(2,1/(B2:B9<>""),B2:B9) work.
 */
function findSorted(line: Line, target: Known, descending = false): number {
  const want = target ?? 0;
  let low = 0, high = line.length - 1, best = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    let i = middle;
    while (i <= high && !alike(line.at(i), want)) i++;
    if (i > high) { high = middle - 1; continue; }
    const order = compare(line.at(i) as Known, want);
    if (descending ? order >= 0 : order <= 0) { best = i; low = i + 1; } else high = middle - 1;
  }
  return best;
}

/** VLOOKUP and HLOOKUP: find in the first line of a table, answer from another. */
function lookIn(target: Known, table: Operand, index: number, near: boolean, down: boolean): Operand {
  const b = asBlock(table);
  if (isErr(b)) return b;
  const n = Math.trunc(index);
  if (n < 1) return VALUE;
  if (n > (down ? b.cols : b.rows)) return REF;
  const line = lineOf(b, down), i = near ? findSorted(line, target) : findExact(line, target, true);
  return i < 0 ? NA : (down ? b.get(i, n - 1) : b.get(n - 1, i));
}

function match(target: Known, list: Operand, how: number): number | Err {
  const b = asBlock(list);
  if (isErr(b)) return b;
  if (b.rows > 1 && b.cols > 1) return NA;
  const line = lineOf(b, b.cols === 1);
  const i = how === 0 ? findExact(line, target, true) : findSorted(line, target, how < 0);
  return i < 0 ? NA : i + 1;
}

/** XLOOKUP and XMATCH: exact unless told otherwise, from the top or from the end. */
function crossMatch(target: Known, list: Operand, mode: number, search: number): number | Err {
  const b = asBlock(list);
  if (isErr(b)) return b;
  if (b.rows > 1 && b.cols > 1) return VALUE;
  if (![0, -1, 1, 2].includes(mode) || ![1, -1, 2, -2].includes(search)) return VALUE;
  const line = lineOf(b, b.cols === 1), exact = findExact(line, target, mode === 2, search === -1);
  if (exact >= 0) return exact;
  if (mode === 0 || mode === 2) return NA;
  // The next one down is the largest that is smaller, wherever it is: the list does not have to be sorted.
  let best = -1;
  const want = target ?? 0;
  for (let k = 0; k < line.length; k++) {
    const i = search === -1 ? line.length - 1 - k : k, v = line.at(i);
    if (!alike(v, want) || (mode < 0 ? compare(v as Known, want) > 0 : compare(v as Known, want) < 0)) continue;
    if (best < 0 || (mode < 0 ? compare(v as Known, line.at(best) as Known) > 0 : compare(v as Known, line.at(best) as Known) < 0)) best = i;
  }
  return best < 0 ? NA : best;
}

/** A whole row or column out of a block, or one value. Cells stay cells, so the answer can be summed or offset. */
function pick(b: Block, row: number, col: number): Operand {
  const r = Math.trunc(row), c = Math.trunc(col);
  if (r < 0 || c < 0) return VALUE;
  if (r > b.rows || c > b.cols) return REF;
  if (b instanceof Area) return b.part(r ? r - 1 : 0, c ? c - 1 : 0, r ? 1 : b.rows, c ? 1 : b.cols);
  if (r && c) return b.get(r - 1, c - 1);
  const rows = r ? [r - 1] : Array.from({ length: b.rows }, (_, i) => i), cols = c ? [c - 1] : Array.from({ length: b.cols }, (_, i) => i);
  return new Grid(rows.length, cols.length, rows.flatMap((i) => cols.map((j) => b.get(i, j))));
}

/** The whole numbers the ROW and COLUMN functions give for a block: one for a single cell, a list for more. */
function positions(first: number, count: number, down: boolean): Operand {
  return count === 1 ? first + 1 : new Grid(down ? count : 1, down ? 1 : count, Array.from({ length: count }, (_, i) => first + i + 1));
}

export const LOOKUP: Fn[] = [
  fn('ADDRESS', 'The name of a cell as text, from its row and column numbers.', ['row_num:n', 'column_num:n', 'abs_num:n?', 'a1:b?', 'sheet_text:t?'], (row, col, held = 1, letters = true, sheet) => {
    if (row < 1 || col < 1 || row > LAST_ROW + 1 || col > LAST_COL + 1 || held < 1 || held > 4) return VALUE;
    const r = Math.trunc(row), c = Math.trunc(col), $row = held === 1 || held === 2, $col = held === 1 || held === 3, at = sheet === undefined ? '' : sheet === '' ? '!' : quoteSheet(sheet) + '!';
    return at + (letters ? `${$col ? '$' : ''}${colName(c - 1)}${$row ? '$' : ''}${r}` : `R${$row ? r : `[${r}]`}C${$col ? c : `[${c}]`}`);
  }),
  fn('CHOOSE', 'Picks one of a list by number. This is how a model switches between cases.', ['index_num:n', 'value:z*'], (index, ...xs) => { const i = Math.trunc(index); return i >= 1 && i <= xs.length ? xs[i - 1]() : VALUE; }),
  fnAt('COLUMN', 'The number of a column: 1 for A.', ['reference:a?'], (place, area) => (area ? positions(area.left, area.cols, false) : place.col + 1)),
  fn('COLUMNS', 'How many columns a range has.', ['array:r'], (x) => { const b = asBlock(x); return isErr(b) ? b : b.cols; }),
  fn('FORMULATEXT', 'The formula in a cell, as text.', ['reference:a'], (area) => area.sheet.at(area.top, area.left)?.formula?.text ?? NA),
  fn('HLOOKUP', 'Finds a value in the top row of a table and gives the one so many rows below it.', ['lookup_value:v', 'table_array:r', 'row_index_num:n', 'range_lookup:b?'], (x, table, index, near = true) => lookIn(x, table, index, near, false)),
  fn('INDEX', 'The cell at a given row and column of a range. Row 0 is the whole column.', ['array:r', 'row_num:n', 'column_num:n?', 'area_num:n?'], (x, row, col, area = 1) => {
    if (x instanceof Areas && (area < 1 || area > x.parts.length)) return REF;
    const b = x instanceof Areas ? x.parts[Math.trunc(area) - 1] : asBlock(x);
    if (isErr(b)) return b;
    return col === undefined && b.rows === 1 ? pick(b, b.cols === 1 ? row : 1, b.cols === 1 ? 1 : row) : pick(b, row, col ?? (b.cols === 1 ? 1 : 0));
  }),
  volatile(fnAt('INDIRECT', 'Turns text such as "Inputs!B4" into the cell itself. Hard to follow when someone checks the model.', ['ref_text:t', 'a1:b?'], (place, text, letters = true) => {
    const pieces = piecesOf(text.trim()), [p] = pieces;
    if (!letters || pieces.length !== 1) return REF;
    if (p.kind === 'name') return place.follow(p.text) ?? REF;
    const at = p.points, sheet = at ? (at.sheet == null ? place.sheet : place.sheetNamed(at.sheet)) : undefined;
    return at && sheet ? new Area(sheet, at.top, at.left, at.bottom, at.right) : REF;
  })),
  fn('LOOKUP', 'Finds the last value that is no more than the one you ask for, in a sorted list, and gives what lies beside it.', ['lookup_value:v', 'lookup_vector:r', 'result_vector:r?'], (x, list, result) => {
    const b = asBlock(list), r = result === undefined ? null : asBlock(result);
    if (isErr(b)) return b;
    if (isErr(r)) return r;
    // Without a list of results, a table is searched along its longer side and answers from the far one.
    const down = b.rows >= b.cols, i = findSorted(lineOf(b, down), x);
    if (i < 0) return NA;
    if (!r) return down ? b.get(i, b.cols - 1) : b.get(b.rows - 1, i);
    return r.cols === 1 ? r.get(i, 0) : r.get(0, i);
  }),
  fn('MATCH', 'Where a value stands in a list. Use 0 at the end for an exact match.', ['lookup_value:v', 'lookup_array:r', 'match_type:n?'], (x, list, how = 1) => match(x, list, how)),
  volatile(fn('OFFSET', 'A range so many rows and columns away from a cell. It is worked out again after every change.', ['reference:a', 'rows:n', 'cols:n', 'height:n?', 'width:n?'], (from, rows, cols, height = from.rows, width = from.cols) => {
    const h = Math.trunc(height), w = Math.trunc(width), top = from.top + Math.trunc(rows) + (h < 0 ? h + 1 : 0), left = from.left + Math.trunc(cols) + (w < 0 ? w + 1 : 0);
    const bottom = top + Math.abs(h) - 1, right = left + Math.abs(w) - 1;
    return h === 0 || w === 0 || top < 0 || left < 0 || bottom > LAST_ROW || right > LAST_COL ? REF : new Area(from.sheet, top, left, bottom, right);
  })),
  fnAt('ROW', 'The number of a row.', ['reference:a?'], (place, area) => (area ? positions(area.top, area.rows > 100_000 ? Math.max(1, area.usedRows) : area.rows, true) : place.row + 1)),
  fn('ROWS', 'How many rows a range has. ROWS(B$2:B2) counts 1, 2, 3 as it is copied down.', ['array:r'], (x) => { const b = asBlock(x); return isErr(b) ? b : b.rows; }),
  fn('TRANSPOSE', 'Turns rows into columns. Here it works inside another formula, as in MMULT.', ['array:r'], (x) => {
    const b = asBlock(x);
    if (isErr(b)) return b;
    const g = toGrid(b);
    return new Grid(g.cols, g.rows, Array.from({ length: g.values.length }, (_, i) => g.get(i % g.rows, Math.floor(i / g.rows))));
  }),
  fn('VLOOKUP', 'Finds a value in the first column of a table and gives the one so many columns to the right. End it with FALSE for an exact match.', ['lookup_value:v', 'table_array:r', 'col_index_num:n', 'range_lookup:b?'], (x, table, index, near = true) => lookIn(x, table, index, near, true)),
  fn('XLOOKUP', 'Finds a value in one list and gives what stands in the same place in another. Exact unless you say otherwise.', ['lookup_value:v', 'lookup_array:r', 'return_array:r', 'if_not_found:r?', 'match_mode:n?', 'search_mode:n?'], (x, list, answers, instead, mode = 0, search = 1) => {
    const from = asBlock(list), to = asBlock(answers);
    if (isErr(from)) return from;
    if (isErr(to)) return to;
    const down = from.cols === 1;
    if (down ? to.rows !== from.rows : to.cols !== from.cols) return VALUE;
    const i = crossMatch(x, from, mode, search);
    if (isErr(i)) return i.err === '#N/A' && instead !== undefined ? instead : i;
    return down ? pick(to, i + 1, to.cols === 1 ? 1 : 0) : pick(to, to.rows === 1 ? 1 : 0, i + 1);
  }),
  fn('XMATCH', 'Where a value stands in a list. Exact unless you say otherwise.', ['lookup_value:v', 'lookup_array:r', 'match_mode:n?', 'search_mode:n?'], (x, list, mode = 0, search = 1) => { const i = crossMatch(x, list, mode, search); return isErr(i) ? i : i + 1; }),
];
