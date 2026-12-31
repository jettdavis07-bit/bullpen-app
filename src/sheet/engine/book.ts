/** An open workbook: what is typed in its cells, what they come to, and every change with a way back. */
import { Calc, type Spot, type World } from './calc';
import { contentFrom, reads, savedForm } from './content';
import { clipOf, cutDown, Editor, namedFrom, Refusal, type Clip } from './editor';
import type { Formula } from './formula';
import { show, type Shown } from './format';
import { apply, arrange, contentAt, Draft, type Step, type Typed } from './journal';
import { lookFrom } from './looks';
import { cellAt, colName } from './refs';
import { NO_LOOK, Sheet, type Cell, type Layout } from './store';
import { entryText } from './typed';
import type { BookData, Look, Range, Ref, SheetData, Value } from './types';
import { sameValue } from './values';

/** What an edit did. */
export interface Change {
  /** Every cell that holds, shows or looks something else now. */
  cells: Ref[];
  /** Sheets, names, widths, groups, or rows and columns changed, so everything is worth drawing again. */
  layout: boolean;
  label: string;
  /** Why nothing was done, in words: the edit touched a part that is fixed for a test, or cut through a sensitivity table. */
  refused?: string;
}

/** One cell as the screen draws it. */
export interface Drawn extends Shown {
  row: number;
  col: number;
  value: Value;
  look: Look;
  formula: boolean;
  /** Set on the answers of a sensitivity table. */
  table?: true;
}

/** A cell with something in it. */
export interface Filled {
  at: Ref;
  /** As a saved book writes it: a number, or text, where "=" in front makes a formula. */
  typed: Typed;
  formula: Formula | null;
  value: Value;
  look: Look;
  /** An answer of a sensitivity table. It has nothing typed in it. */
  table: boolean;
}

/** Excel's width for a column nobody has changed, in characters. */
export const STANDARD_WIDTH = 8.43;
const STEPS = 200;

export class Book {
  /** For the other files of the engine. Everything else goes through the methods. */
  readonly world: World = { sheets: [], names: new Map(), iterate: null };
  readonly calc: Calc;
  private done: Step[] = [];
  private undone: Step[] = [];
  /** `moved` holds what cells showed before, for the ones that were worked out in the middle of the edit. */
  private draft: { draft: Draft; editor: Editor; moved: Map<Cell, Value> } | null = null;
  private readonly listeners = new Set<(c: Change) => void>();

  constructor(data: BookData = { v: 1, sheets: [{ name: 'Sheet1', cells: {} }] }) {
    const { world } = this;
    this.calc = new Calc(world);
    world.sheets = data.sheets.map((s) => new Sheet(s.name));
    world.names = new Map(Object.entries(data.names ?? {}).map(([name, to]) => [name.toLowerCase(), namedFrom(name, to)]));
    world.iterate = data.iterate ? { ...data.iterate } : null;
    const tidy = { sheet: (n: string) => this.calc.sheetNamed(n)?.name ?? n, name: (n: string) => world.names.get(n.toLowerCase())?.name ?? n };
    data.sheets.forEach((s, i) => {
      const sheet = world.sheets[i], looks = (s.looks ?? []).map(lookFrom), { cells, looks: _, ...layout } = s;
      for (const [key, [typed, look]] of Object.entries(cells)) {
        const at = cellAt(key);
        if (!at) continue;
        const c = contentFrom(typed, (look === undefined ? undefined : looks[look]) ?? NO_LOOK, tidy);
        if (c.typed === null && !c.formula && c.look === NO_LOOK) continue;
        const cell = sheet.make(at.row, at.col);
        cell.typed = c.typed;
        cell.formula = c.formula;
        cell.look = c.look;
      }
      arrange(sheet, layout);
    });
    this.calc.reset();
    this.calc.run();
  }

  /** The whole book as plain data. Going in and out again gives the same. */
  toData(): BookData {
    const { sheets, names, iterate } = this.world;
    return {
      v: 1,
      sheets: sheets.map(sheetData),
      ...(names.size && { names: Object.fromEntries([...names.values()].map(({ name, text }) => [name, text])) }),
      ...(iterate && { iterate: { ...iterate } }),
    };
  }

  // ------------------------------------------------------------------------------------------------ reading

  sheets(): string[] { return this.world.sheets.map((s) => s.name); }
  has(sheet: string): boolean { return !!this.calc.sheetNamed(sheet); }
  /** The smallest block that holds everything typed or formatted, or null for an empty sheet. */
  used(sheet: string): Range | null { return this.calc.sheetNamed(sheet)?.used() ?? null; }
  /** Widths, frozen panes, groups, tables, notes and locked ranges, as a saved book has them. */
  layout(sheet: string): Readonly<Layout> { return this.calc.sheetNamed(sheet)?.layout ?? { name: sheet }; }
  /** What names stand for: { tax_rate: "Inputs!$C$4" }. */
  names(): Record<string, string> { return Object.fromEntries([...this.world.names.values()].map(({ name, text }) => [name, text])); }
  get iterate(): BookData['iterate'] { return this.world.iterate ?? undefined; }

  /** What the formula bar shows: "=SUM(B2:B5)", "12.5%", "1/31/2027". */
  typed(at: Ref): string {
    const c = this.cell(at);
    if (!c) return '';
    if (c.table) return `{=TABLE(${c.table.data.rowInput ?? ''},${c.table.data.colInput ?? ''})}`;
    return c.formula ? c.formula.text : entryText(c.typed, c.look.num, reads);
  }
  value(at: Ref): Value { this.settle(); return this.cell(at)?.value ?? null; }
  /** As the cell shows it, through its number format. `show` in format.ts also takes the width of the column into account. */
  text(at: Ref): string { this.settle(); const c = this.cell(at); return c ? show(c.value, c.look.num).text : ''; }
  look(at: Ref): Look { return this.cell(at)?.look ?? NO_LOOK; }
  /** The formula in a cell, already read: its tree, its pieces and its text. */
  formula(at: Ref): Formula | null { return this.cell(at)?.formula ?? null; }
  /** Whether a test keeps this cell from being changed. */
  isLocked(at: Ref): boolean { return this.calc.sheetNamed(at.sheet)?.isLocked(at.row, at.col) ?? false; }

  /** Everything a sheet holds, row by row. Cells that only have a look are left out unless asked for. */
  cells(sheet: string, looksToo = false): Filled[] {
    this.settle();
    const s = this.calc.sheetNamed(sheet);
    if (!s) return [];
    return [...s].filter((c) => looksToo || !c.empty).sort((a, b) => a.row - b.row || a.col - b.col)
      .map((c) => ({ at: { sheet: s.name, row: c.row, col: c.col }, typed: savedForm(c), formula: c.formula, value: c.value, look: c.look, table: !!c.table }));
  }

  /** The cells of a block as they are drawn, each cut to the width of its column. Empty ones without a look are left out. */
  view(block: Range): Drawn[] {
    this.settle();
    const sheet = this.calc.sheetNamed(block.sheet), out: Drawn[] = [];
    if (!sheet) return out;
    const box = cutDown(block, sheet), widths = sheet.layout.widths ?? {};
    for (let col = box.left; col <= Math.min(box.right, sheet.columns.length - 1); col++) {
      const column = sheet.columns[col], width = widths[colName(col)] ?? STANDARD_WIDTH;
      if (!column) continue;
      for (let row = box.top; row <= Math.min(box.bottom, column.length - 1); row++) {
        const c = column[row];
        if (c) out.push({ row, col, value: c.value, look: c.look, formula: !!c.formula, ...(c.table && { table: true as const }), ...show(c.value, c.look.num, width) });
      }
    }
    return out;
  }

  /** Circular references: the cells of each loop, each one reading the next and the last one reading the first. */
  loops(): { cells: Ref[]; settled: boolean }[] {
    this.settle();
    return this.calc.rings.map((r) => ({ cells: r.cells.map(refOf), settled: r.settled }));
  }

  /** A copy of a block, to paste. */
  clip(block: Range): Clip {
    this.settle();
    const sheet = this.calc.sheetNamed(block.sheet);
    if (!sheet) throw new Error(`There is no sheet called ${block.sheet}.`);
    return clipOf(sheet, block);
  }

  /** What some cells would come to if others held something else. The book itself does not change, and nothing is left to undo. */
  whatIf(given: readonly (readonly [at: Ref, value: Value])[], results: readonly Ref[]): Value[] {
    this.settle();
    const spot = (r: Ref): Spot => ({ sheet: this.must(r.sheet), row: r.row, col: r.col });
    return this.calc.trial(given.map(([at]) => spot(at)), results.map(spot))(given.map(([, v]) => v));
  }

  // ------------------------------------------------------------------------------------------------ changing

  /**
   * One undo step, however much happens inside. Says what changed. When it touches something it may not, nothing is done and `refused` says why.
   * `force` lets code change what is locked for the person.
   */
  edit(label: string, work: (e: Editor) => void, o: { force?: boolean } = {}): Change {
    // An edit inside an edit is part of it.
    if (this.draft) { work(this.draft.editor); return { cells: [], layout: false, label }; }
    const draft = new Draft(this.world, this.calc), editor = new Editor(this.world, draft, o.force ?? false, () => this.settle()), moved = new Map<Cell, Value>();
    this.draft = { draft, editor, moved };
    try {
      work(editor);
      this.settle();
      this.draft = null;
    } catch (e) {
      this.draft = null;
      const half = draft.finish(label);
      if (half) apply(half, 'before', this.world, this.calc);
      for (const c of this.calc.run()) if (!moved.has(c)) moved.set(c, c.before);
      // Everything holds what it held. A loop that settles can have come to rest a hair away from where it was, and then the screen has to know.
      const shifted = [...moved].filter(([c, was]) => { const first = draft.showed(c); return c.sheet.at(c.row, c.col) === c && !sameValue(first === undefined ? was : first, c.value); }).map(([c]) => refOf(c));
      const change: Change = { cells: shifted, layout: false, label, ...(e instanceof Refusal && { refused: e.message }) };
      if (shifted.length) this.announce(change);
      if (e instanceof Refusal) return change;
      throw e;
    }
    const step = draft.finish(label);
    // Nothing to take back. Numbers can still have moved, because a loop that settles goes round once more when the book is read again.
    if (!step) return moved.size ? this.tell({ label, cells: [], also: [], layouts: [], frame: null, whole: false }, moved.keys()) : { cells: [], layout: false, label };
    this.done.push(step);
    if (this.done.length > STEPS) this.done.shift();
    this.undone = [];
    return this.tell(step, moved.keys());
  }

  undo(): Change | null { return this.travel(this.done, this.undone, 'before'); }
  redo(): Change | null { return this.travel(this.undone, this.done, 'after'); }
  /** The label of what undo would take back, or null. */
  get canUndo(): string | null { return this.done.at(-1)?.label ?? null; }
  get canRedo(): string | null { return this.undone.at(-1)?.label ?? null; }
  /** Forgets how it got here, so that undo stops at this point. For a test that has just been set up. */
  forgetSteps(): void { this.done = []; this.undone = []; }

  /** Calls `f` after every change, undo and redo included. Gives back a way to stop. */
  on(f: (c: Change) => void): () => void {
    this.listeners.add(f);
    return () => { this.listeners.delete(f); };
  }

  /** Works everything out as if the book had just been opened. This gets a loop going again that is stuck on an error. */
  restart(): Change {
    this.calc.restart();
    return this.announce({ cells: this.calc.run().map(refOf), layout: true, label: 'Work it out again' });
  }

  private travel(from: Step[], to: Step[], way: 'before' | 'after'): Change | null {
    const step = this.draft ? undefined : from.pop();
    if (!step) return null;
    apply(step, way, this.world, this.calc);
    to.push(step);
    return this.tell(step, this.calc.run());
  }
  private tell(step: Step, moved: Iterable<Cell>): Change {
    const cells: Ref[] = [], known = new Map<Sheet, Set<number>>();
    for (const list of [step.cells, step.also, moved]) for (const c of list) {
      let s = known.get(c.sheet);
      if (!s) known.set(c.sheet, (s = new Set()));
      const key = c.col * 2 ** 20 + c.row;
      if (!s.has(key)) { s.add(key); cells.push(refOf(c)); }
    }
    return this.announce({ cells, layout: step.whole || !!step.layouts.length || !!step.frame, label: step.label });
  }
  private announce(change: Change): Change {
    for (const f of [...this.listeners]) f(change);
    return change;
  }

  /** Inside an edit, values are worked out when somebody asks for one. */
  private settle(): void {
    if (!this.draft) return;
    const { draft, moved } = this.draft;
    if (draft.upset) { this.calc.reset(); draft.upset = false; }
    for (const c of this.calc.run()) if (!moved.has(c)) moved.set(c, c.before);
  }

  private cell(at: Ref): Cell | undefined { return this.calc.sheetNamed(at.sheet)?.at(at.row, at.col); }
  private must(sheet: string): Sheet {
    const s = this.calc.sheetNamed(sheet);
    if (!s) throw new Error(`There is no sheet called ${sheet}.`);
    return s;
  }
}

export const refOf = (c: Spot): Ref => ({ sheet: c.sheet.name, row: c.row, col: c.col });

function sheetData(sheet: Sheet): SheetData {
  const looks: Look[] = [], numbers = new Map<Look, number>(), cells: SheetData['cells'] = {};
  for (const c of [...sheet].sort((a, b) => a.row - b.row || a.col - b.col)) {
    const held = contentAt(sheet, c.row, c.col);
    if (!held) continue;
    const typed = savedForm(held), key = colName(c.col) + (c.row + 1);
    if (held.look === NO_LOOK) { cells[key] = [typed]; continue; }
    let n = numbers.get(held.look);
    if (n === undefined) { numbers.set(held.look, (n = looks.length)); looks.push({ ...held.look }); }
    cells[key] = [typed, n];
  }
  const { name, ...rest } = sheet.layout;
  return { name, cells, ...(looks.length && { looks }), ...structuredClone(rest) };
}
