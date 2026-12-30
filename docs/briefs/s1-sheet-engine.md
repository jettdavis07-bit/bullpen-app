# S1: the spreadsheet engine

**Yours:** `src/sheet/engine/*.ts`, `test/sheet/engine/*`. Report: `docs/reports/s1.md`.

Interviewers hand people a laptop and say "build this in 90 minutes". Bullpen gives them a real spreadsheet to train on: real formulas, real Excel keys, and a reviewer who finds the mistake. This part is everything under the grid: no screen, no DOM, plain TypeScript. Two others build on it straight after you: the grid itself, and the models and timed tests.

It has to behave the way Excel does. When you are not sure what Excel does, look it up or try it: LibreOffice is installed here (`soffice --headless --convert-to csv --outdir <dir> file.xlsx`) and so is Python with `openpyxl`, so you can compare hundreds of formulas against a program you did not write. Where LibreOffice and Excel differ, follow Excel and say so in a comment.

## The door

Everything others use is exported from `src/sheet/engine/index.ts`, with a comment at the top that shows how to use it in 40 lines. Keep these shapes; add what you need around them.

```ts
export type ErrCode = '#DIV/0!' | '#N/A' | '#NAME?' | '#NUM!' | '#REF!' | '#VALUE!' | '#CIRC!';
export interface Err { err: ErrCode }
export type Value = number | string | boolean | null | Err;

/** Row and column count from 0. `sheet` is the sheet's name. */
export interface Ref { sheet: string; row: number; col: number }
export interface Range { sheet: string; top: number; left: number; bottom: number; right: number }
export function ref(a1: string, sheet?: string): Ref;          // "Inputs!B4", "B4" with a sheet given
export function range(a1: string, sheet?: string): Range;      // "B4:F9", "B4", "C:C", "3:3"
export function a1(r: Ref | Range, o?: { sheet?: boolean }): string;

/** How a cell looks. Left out means the default. */
export interface Look {
  num?: string;                                                 // a real Excel number format
  bold?: boolean; italic?: boolean; underline?: boolean;
  ink?: 'blue' | 'black' | 'green' | 'red' | 'grey' | 'white';  // blue typed, black worked out, green from another sheet
  fill?: 'yellow' | 'blue' | 'grey' | 'green' | 'red' | 'navy';
  top?: 'thin' | 'double'; bottom?: 'thin' | 'double'; box?: boolean;
  align?: 'left' | 'center' | 'right'; indent?: 1 | 2 | 3; wrap?: boolean;
}

export interface BookData {
  v: 1;
  sheets: SheetData[];
  /** "tax_rate": "Inputs!$C$4" */
  names?: Record<string, string>;
  /** Present when circular references are allowed to settle. */
  iterate?: { max: number; change: number };
}
export interface SheetData {
  name: string;
  /** "B4": what was typed, and optionally which look (an index into `looks`). Formulas start with "=". */
  cells: Record<string, [typed: string | number | boolean | null, look?: number]>;
  looks?: Look[];
  widths?: Record<string, number>;                              // "A": 28, in characters
  freeze?: string;                                              // "C5": what is above and left of it stays put
  groups?: { rows?: [from: number, to: number, closed?: boolean][]; cols?: [from: number, to: number, closed?: boolean][] };
  tables?: { at: string; rowInput?: string; colInput?: string }[]; // sensitivity tables, laid out the way Excel does it
  locked?: string[];                                            // ranges a test does not let you change
  notes?: Record<string, string>;
}

export class Book {
  constructor(data?: BookData);
  toData(): BookData;                                           // small, JSON-safe, and the same going in and out
  sheets(): string[];
  used(sheet: string): Range | null;
  typed(at: Ref): string;                                       // what the formula bar shows: "=SUM(B2:B5)", "12.5%", "1/31/2027"
  value(at: Ref): Value;
  text(at: Ref): string;                                        // as the cell shows it, through its number format
  look(at: Ref): Look;
  /** One undo step, however much happens inside. Returns what changed. */
  edit(label: string, work: (e: Editor) => void): Change;
  undo(): Change | null; redo(): Change | null; readonly canUndo: string | null; readonly canRedo: string | null;   // the label
  on(f: (c: Change) => void): () => void;
}
export interface Change { cells: Ref[]; layout: boolean; label: string }
export interface Editor {
  /** As if typed: "12%" becomes 0.12 shown as a percent, "1/31/2027" a date, "(5)" minus five, "=a1+1" a formula, "'007" text. */
  type(at: Ref, text: string): void;
  /** Exactly this value or formula, no guessing. */
  set(at: Ref, v: string | number | boolean | null): void;
  clear(r: Range, what?: 'contents' | 'looks' | 'all'): void;
  style(r: Range, look: Partial<Look>): void;                   // undefined takes a setting off
  /** Ctrl+R, Ctrl+D and dragging the corner: copies formulas with relative references moving, and carries on a series (2026, 2027; Jan, Feb; Q1, Q2). */
  fill(from: Range, to: Range): void;
  paste(clip: Clip, at: Ref, how?: 'all' | 'formulas' | 'values' | 'formats' | 'transpose'): Range;
  move(from: Range, to: Ref): void;                             // cut and paste: formulas elsewhere follow the cells
  insertRows(sheet: string, before: number, count: number): void; // and deleteRows, insertCols, deleteCols: references adjust, lost ones become #REF!
  // sheets: add, rename (references follow), remove, reorder. Names: set, remove. Widths, freeze, groups, notes, tables.
}
```

## What to build

- **Reading formulas.** The whole everyday grammar: `+ - * / ^ & % = <> < > <= >=`, Excel's order of precedence (including `-2^2` = 4), `$` references, other sheets (`'Debt schedule'!C4`), whole rows and columns, names, text with doubled quotes, `{1,2;3,4}`, nested functions, spaces and line breaks, lower case. Bad formulas come back with a plain sentence that says what is wrong and where ("There is a bracket missing at the end"). Writing a formula back out gives what was typed, tidied the way Excel does it. Expose the pieces with their positions so the screen can color each reference.
- **Functions**, about 150, chosen by what analysts use: sums and conditional sums, counting, rounding, averages, ranks and percentiles, IF and its family, IFERROR, lookups (VLOOKUP, HLOOKUP, XLOOKUP, INDEX, MATCH, XMATCH, CHOOSE, OFFSET, INDIRECT), SUMPRODUCT with arrays inside, text, dates (EDATE, EOMONTH, YEARFRAC with its bases, NETWORKDAYS), statistics, and the finance set (PV, FV, PMT, IPMT, PPMT, NPER, RATE, NPV, IRR, MIRR, XNPV, XIRR, SLN, DB, DDB, SYD, EFFECT, NOMINAL, CUMIPMT, CUMPRINC, PRICE, YIELD, DURATION, MDURATION). Each has a one-line description and named arguments, exposed as data, for the hint that shows while someone types. TODAY and NOW go through `src/core/time.ts`; no RAND.
- **Working it out.** Only what depends on a change is worked out again, in the right order. 10,000 formulas in well under a tenth of a second. A loop is found and named cell by cell; with `iterate` on it settles the way Excel's does. Blank, text and TRUE behave as they do in Excel, in sums and in arithmetic (they differ).
- **Number formats.** Real Excel codes: sections for positive, negative, zero and text, `_)`, `#,##0`, thousands commas that scale, `%`, `0.0x`, `"text"`, `\x`, `?/?`, dates, `[Red]`, General the way Excel shows it in a narrow and a wide cell. A named set of the ones bankers use.
- **Sensitivity tables.** One-way and two-way, computed by swapping the inputs and working the book out again without disturbing it.
- **Goal seek.** `seek(book, set, to, byChanging)`: finds the input, says how close it got, and says so when there is no answer.
- **Finding your way.** Precedents and dependents (direct and all the way), a formula worked out one step at a time, and `labelOf(ref)`: the words at the left of the row and the top of the column ("Revenue, 2027E"), so a message can say what a cell is and not only where.
- **`review.ts`: what an associate would circle.** Takes a book, returns `{ at, kind, say }[]` with a sentence for each: a number typed inside a formula (`=B4*1.05`), a typed number in a row of formulas, a formula that breaks the pattern of its row, a typed input that is not blue, a formula colored blue, a sum that stops one row short, a reference to an empty cell or to words, a check row that is not zero, a negative where there cannot be one, an error and the first cell that caused it. Few false alarms: `=B4/365`, `=1-C5`, `=C5*1000` and `=(1+C5)^0.5` are fine.
- **`grade.ts`: marking a model test.** Given the person's book and a finished one laid out the same way:
  - `mark(book, key, checks)`: for each checked cell: right; blank; wrong; **carried** (their formula is right, but it is fed by a cell that is wrong further up: it says which one and gives the credit, the way a fair examiner does); or typed in where a formula was asked for.
  - `flex(book, key, tries)`: changes the inputs in both and compares again, because a model that only works for one set of numbers is not a model. Finds what was typed in by hand.
  - Every result has a sentence in the red pen's voice, using `labelOf`.
- **Copying to and from other programs.** Tab-separated text in and out, with quotes and line breaks. **`toXlsx(book): Promise<Uint8Array>`**: a real .xlsx with formulas, saved values, formats, colors, widths, frozen panes, names, groups, sensitivity tables (as Excel data tables if you can make them open cleanly, otherwise as values with a note) and `iterate`. It must open in Excel with no repair message: check with openpyxl and by converting with LibreOffice, and compare every value. No package: write the zip yourself (stored, or `CompressionStream` where there is one).
- **A small way to write models in code**, since others will write about forty of them: `buildBook({ sheets: [...] })` or whatever you find reads best, where a row is a label, a set of formulas with the year filled in, and a style by name ("input", "calc", "total", "check", "percent", "multiple"). Show a small three-statement model written with it in a test.

## Must hold (tests)

- At least 400 formulas with answers from outside your own code: from Excel's documentation, worked by hand, or from LibreOffice or Python, with a note of which.
- Anything typed, undone and redone gives the same book. `new Book(b.toData()).toData()` equals `b.toData()`. Test with hundreds of random edits, including inserted and deleted rows, against a slow and simple version that works everything out from scratch.
- Inserting a row inside a summed range widens the sum; at its edge it follows Excel.
- A 200-row model with a circular interest calculation settles, and matches the answer from algebra.
- `review` finds each kind of mistake planted in a clean model and says nothing about the clean one. `mark` gives credit for a carried error and names the cell that caused it.
