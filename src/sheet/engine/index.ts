/**
 * The spreadsheet engine. Everything outside this folder imports from here.
 *
 *   const book = new Book({ v: 1, sheets: [{ name: 'Model', cells: { A1: ['Revenue'], B1: [100], C1: ['=B1*1.05'] } }] });
 *   book.value(ref('Model!C1'))                      105. An error is a value too: { err: '#DIV/0!' }
 *   book.text(ref('C1', 'Model'))                    "105", through the cell's number format
 *   book.typed(ref('C1', 'Model'))                   "=B1*1.05", what the formula bar shows
 *   book.toData()                                    plain data to save. new Book(data) opens it again
 *
 * Changing it. Everything inside one `edit` is one step to undo:
 *
 *   const change = book.edit('Type', (e) => {
 *     e.type(ref('B1', 'Model'), '12.5%');           as a person types it: text, numbers, dates, percentages, formulas
 *     e.set(ref('B2', 'Model'), '=SUM(B1:B1)');      exactly this
 *     e.style(range('A1:C1', 'Model'), { bold: true, ink: 'blue', num: '#,##0.0_);(#,##0.0)' });
 *     e.fill(range('B1', 'Model'), range('B1:F1', 'Model'));      drag the corner. 'copy' as a third argument is Ctrl+R and Ctrl+D
 *     e.paste(book.clip(range('A1:C1', 'Model')), ref('A5', 'Model'), 'values');
 *     e.move(range('A5:C5', 'Model'), ref('A9', 'Model'));        cut and paste
 *     e.insertRows('Model', 3, 1);                   rows count from 0, as in a Ref
 *   });
 *   change.cells      every cell that holds, shows or looks something else now
 *   change.refused    set when it touched something locked, or cut through a sensitivity table. Then nothing was done.
 *   book.undo(), book.redo(), book.canUndo           the label of the step, or null
 *   book.on((change) => redraw(change))              after every edit, undo and redo
 *
 * `e.type` brings back the trouble when a formula cannot be read, and leaves the cell as it was: { say: "There is a bracket missing at the end.", from, to, fix }.
 * A formula that cannot be read in saved data shows #NAME? and keeps its text; `book.formula(at)?.trouble` says what is wrong.
 * Locked cells refuse every edit. Code that has to change them passes { force: true } as the last argument of `edit`.
 *
 * Looking around: book.cells('Model') lists what is filled, book.view(range) is made for drawing, book.formula(at) has the tree and the pieces,
 * book.loops() names circular references, and book.whatIf([[at, value]], [result]) tries other inputs without touching the book.
 *
 * Helpers that take a book: labelOf(book, at) is "Revenue, 2027E"; precedents and dependents go one step, or all the way with `true`;
 * stepsOf(book, at) works a formula out one step at a time; seek(book, set, to, byChanging) is goal seek and leaves the book alone.
 *
 * While someone types: troubleIn(text), pointing(book, text, sheet) for the references to color, hintAt(text, caret), suggestions(book, text, caret),
 * preview(book, at, text) for what the cell would show, and turnDollars(text, from, to) for F4.
 * For the grid: summaryOf(book, range), jump(book, at, 'down') for Ctrl and an arrow, regionOf(book, at) for Ctrl+A, sumFor(book, at) for Alt and =.
 */
export type { BookData, Err, ErrCode, Fill, Group, Ink, Look, Range, Ref, SheetData, TableData, Value } from './types';
export { a1, cellAt, cellsOf, colIndex, colName, colsIn, LAST_COL, LAST_ROW, quoteSheet, range, rangeOf, ref, rowsIn, sameRef, within } from './refs';
export { Book, STANDARD_WIDTH, type Change, type Drawn, type Filled } from './book';
export { nameTrouble, sheetNameTrouble, type Clip, type Editor, type PasteHow } from './editor';
export type { FillHow } from './series';
export { isTrouble, readFormula, writeFormula, type Formula, type Node, type Sign, type Trouble } from './formula';
export { piecesOf, pointerText, type Piece, type PieceKind, type Pointer } from './pieces';
export { formatTrouble, generalText, show, type Shown } from './format';
export { numberText, readPlain } from './typed';
export { isErr, sameValue } from './values';
export { dependents, labelOf, precedents, readsOf, stepsOf, type Worked } from './trace';
export { seek, type Sought } from './seek';
export {
  hintAt, jump, pointing, preview, regionOf, suggestions, sumFor, summaryOf, troubleIn, turnDollars,
  type Hint, type Pointing, type Preview, type Suggestion, type Summary, type Way,
} from './peek';
export { FUNCTIONS } from './functions';
export { signature, type FnGroup, type FnInfo } from './functions/define';

// ---------------------------------------------------------------------------- the rest of the engine adds its exports below this line
// Writing models in code, files, the clipboard, and reading somebody's work. docs/reports/s1b.md has a model written out in full.
export {
  blanked, buildBook, cell, changed, entry, every, gap, NUM, originalLabelWidths, row, section, sensitivity, sheet, table, words,
  type BookPlan, type CellOptions, type Column, type Content, type Entry, type Foot, type Kind, type Label, type Line, type LineOptions, type RowOptions,
  type Sensitivity, type SheetPlan, type Stress, type Style, type Written, type Years,
} from './write';
export { fileName, toXlsx } from './xlsx';
export { copyHtml, copyText, pasteText, readText } from './copy';
export { review, type Finding, type FindingKind } from './review';
export { CREDIT, flex, mark, score, shaken, type Check, type Flaw, type Flexed, type Mark, type Try, type Verdict } from './grade';
