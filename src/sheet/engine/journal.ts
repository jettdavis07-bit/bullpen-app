/** Writes down what an edit changes while it happens, so that it can be taken back and done again. Everything in a book is changed here and nowhere else. */
import type { Calc, World } from './calc';
import type { Formula } from './formula';
import { range, cellAt } from './refs';
import { NO_LOOK, type Cell, type Layout, type Sheet, type Table } from './store';
import type { Look, TableData, Value } from './types';
import { sameValue } from './values';

export type Typed = string | number | boolean | null;
/** What a cell holds. No cell at all, or one with nothing in it and no look, is null. */
export interface Content { typed: Typed; formula: Formula | null; look: Look; value: Value }

/** What sits above the sheets. Its parts are replaced and never changed in place. */
type Frame = Pick<World, 'sheets' | 'names' | 'iterate'>;
interface Changed<T> { before: T; after: T }

/** One thing that can be undone. */
export interface Step {
  label: string;
  cells: (Changed<Content | null> & { sheet: Sheet; row: number; col: number })[];
  /** Places that hold the same as before and show something else: the same formula stands there after rows moved, or a sensitivity table came or went. */
  also: { sheet: Sheet; row: number; col: number }[];
  layouts: (Changed<Layout> & { sheet: Sheet })[];
  frame: Changed<Frame> | null;
  /** So much moved that the whole book has to be read and worked out again. */
  whole: boolean;
}

const ROWS = 2 ** 20;

export function contentAt(sheet: Sheet, row: number, col: number): Content | null {
  const c = sheet.at(row, col);
  return !c || (c.typed === null && !c.formula && c.look === NO_LOOK) ? null : { typed: c.typed, formula: c.formula, look: c.look, value: c.value };
}
const same = (a: Content | null, b: Content | null): boolean => a === b || (!!a && !!b && a.typed === b.typed && a.formula?.text === b.formula?.text && a.look === b.look);

function write(calc: Calc, sheet: Sheet, row: number, col: number, content: Content | null, whole: boolean): void {
  const old = sheet.at(row, col);
  if (!content || (content.typed === null && !content.formula && content.look === NO_LOOK)) {
    if (!old) return;
    const held = old.typed !== null || old.formula !== null;
    old.typed = null;
    old.formula = null;
    old.look = NO_LOOK;
    if (old.table) return;
    sheet.drop(row, col);
    if (!whole && held) calc.forget(old);
    return;
  }
  const cell = old ?? sheet.make(row, col), changed = cell.typed !== content.typed || cell.formula !== content.formula;
  cell.look = content.look;
  if (!changed) return;
  cell.typed = content.typed;
  cell.formula = content.formula;
  if (whole) cell.value = content.value;
  else calc.touch(cell);
}

const readTable = (sheet: Sheet, data: TableData): Table => ({
  sheet, data, block: range(data.at, sheet.name),
  rowInput: data.rowInput ? cellAt(data.rowInput) : null,
  colInput: data.colInput ? cellAt(data.colInput) : null,
});
function eachAnswer(t: Table, see: (row: number, col: number) => void): void {
  for (let row = t.block.top + 1; row <= t.block.bottom; row++) for (let col = t.block.left + 1; col <= t.block.right; col++) see(row, col);
}

/** Gives a sheet a new layout. Brings back whether the numbers in the book may have moved because of it. */
export function arrange(sheet: Sheet, layout: Layout): boolean {
  const old = sheet.layout;
  sheet.arrange(layout);
  if (old.tables !== layout.tables) {
    for (const t of sheet.tables) eachAnswer(t, (row, col) => {
      const cell = sheet.at(row, col);
      if (!cell) return;
      cell.table = null;
      cell.value = null;
      if (cell.empty && cell.look === NO_LOOK) sheet.drop(row, col);
    });
    sheet.tables = (layout.tables ?? []).map((t) => readTable(sheet, t));
    for (const t of sheet.tables) eachAnswer(t, (row, col) => {
      const cell: Cell = sheet.make(row, col);
      cell.typed = null;
      cell.formula = null;
      cell.table = t;
    });
  }
  return old.tables !== layout.tables || old.name !== layout.name || old.groups !== layout.groups;
}

/** An edit while it is going on. */
export class Draft {
  /** So much moved that the book has to be read again, now and whenever this is undone. */
  whole = false;
  /** That still has to happen. Until then nothing is worked out cell by cell. */
  upset = false;
  /** For every place that was touched, what it held and showed before the edit. */
  private readonly cells = new Map<Sheet, Map<number, { held: Content | null; showed: Value }>>();
  private readonly layouts = new Map<Sheet, Layout>();
  private readonly frame: Frame;

  constructor(private readonly world: World, private readonly calc: Calc) { this.frame = { sheets: world.sheets, names: world.names, iterate: world.iterate }; }

  private remember(sheet: Sheet, row: number, col: number): void {
    let cells = this.cells.get(sheet);
    if (!cells) this.cells.set(sheet, (cells = new Map()));
    const key = col * ROWS + row;
    if (!cells.has(key)) cells.set(key, { held: contentAt(sheet, row, col), showed: sheet.at(row, col)?.value ?? null });
  }
  /** What a place showed before the edit, or undefined when it was not touched. */
  showed(at: { sheet: Sheet; row: number; col: number }): Value | undefined { return this.cells.get(at.sheet)?.get(at.col * ROWS + at.row)?.showed; }
  put(sheet: Sheet, row: number, col: number, content: Content | null): void {
    this.remember(sheet, row, col);
    write(this.calc, sheet, row, col, content, this.upset);
  }
  arrange(sheet: Sheet, layout: Layout): void {
    const { tables } = sheet.layout;
    if (!this.layouts.has(sheet)) this.layouts.set(sheet, sheet.layout);
    if (tables !== layout.tables) for (const t of [...(tables ?? []), ...(layout.tables ?? [])]) eachAnswer(readTable(sheet, t), (row, col) => this.remember(sheet, row, col));
    if (arrange(sheet, layout)) this.shake();
  }
  reframe(change: Partial<Frame>): void {
    Object.assign(this.world, change);
    this.shake();
  }
  /** Says that the whole book is about to move. */
  shake(): void { this.whole = this.upset = true; }

  /** What came of it all, or null when everything is as it was. */
  finish(label: string): Step | null {
    const { world, frame } = this, cells: Step['cells'] = [], also: Step['also'] = [], layouts: Step['layouts'] = [];
    for (const [sheet, old] of this.cells) for (const [key, { held, showed }] of old) {
      const row = key % ROWS, col = Math.floor(key / ROWS), after = contentAt(sheet, row, col);
      if (!same(held, after)) cells.push({ sheet, row, col, before: held, after });
      else if (!sameValue(showed, sheet.at(row, col)?.value ?? null)) also.push({ sheet, row, col });
    }
    for (const [sheet, before] of this.layouts) if (before !== sheet.layout) layouts.push({ sheet, before, after: sheet.layout });
    const moved = world.sheets !== frame.sheets || world.names !== frame.names || world.iterate !== frame.iterate;
    if (!cells.length && !layouts.length && !moved) return null;
    return { label, cells, also, layouts, frame: moved ? { before: frame, after: { sheets: world.sheets, names: world.names, iterate: world.iterate } } : null, whole: this.whole };
  }
}

/** Takes a step back, or does it again. */
export function apply(step: Step, way: 'before' | 'after', world: World, calc: Calc): void {
  if (step.frame) Object.assign(world, step.frame[way]);
  // Going back, tables have to be gone before the cells under them can be put back. Going forward, the cells go first.
  if (way === 'before') for (const l of step.layouts) arrange(l.sheet, l[way]);
  for (const c of step.cells) write(calc, c.sheet, c.row, c.col, c[way], step.whole);
  if (way === 'after') for (const l of step.layouts) arrange(l.sheet, l[way]);
  if (step.whole) calc.reset();
}
