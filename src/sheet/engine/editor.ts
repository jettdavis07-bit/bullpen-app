/** Everything that can be done to a book. An Editor lives as long as one `book.edit(...)`, and all it does is one step to undo. */
import { borrowedFormat } from './borrow';
import type { World } from './calc';
import { contentFrom, EMPTY, frozen, repointed, reads } from './content';
import { isTrouble, readFormula, writeFormula, type Node, type Rewrite, type Trouble } from './formula';
import { contentAt, type Content, type Draft, type Typed } from './journal';
import { restyled } from './looks';
import { piecesOf, pointerText, type Pointer } from './pieces';
import { a1, cellAt, colIndex, colName, LAST_COL, LAST_ROW, range } from './refs';
import { carryOn, type FillHow } from './series';
import { boxAfter, holds, pointerAfter, pointerCopied, pointerMoved, pointerTurned, spanDeleted, spanInserted, touches, type Axis, type Box, type Change1D } from './shift';
import { NO_LOOK, Sheet, type Layout } from './store';
import { readEntry } from './typed';
import type { BookData, Group, Look, Range, Ref } from './types';

/** Thrown when an edit touches something it may not. The book then takes the whole edit back and says why. */
export class Refusal extends Error {}

/** A copy of a block of cells. It stays as it was when the book moves on, and can be pasted into another book. */
export interface Clip {
  from: Range;
  rows: number;
  cols: number;
  /** Row by row. Null is an empty cell. */
  cells: readonly (Content | null)[];
}
export type PasteHow = 'all' | 'formulas' | 'values' | 'formats' | 'transpose';

const size = (b: Box): [rows: number, cols: number] => [b.bottom - b.top + 1, b.right - b.left + 1];
const onSheet = (row: number, col: number): boolean => row >= 0 && col >= 0 && row <= LAST_ROW && col <= LAST_COL;

/** Whole rows and columns are cut down to the part in use, or at least to `spare` rows and columns. */
export function cutDown(r: Range, sheet: Sheet, spareRows = 0, spareCols = 0): Box {
  const used = sheet.used();
  return {
    top: r.top, left: r.left,
    bottom: r.bottom === LAST_ROW ? Math.max(r.top - 1, used?.bottom ?? -1, spareRows - 1) : r.bottom,
    right: r.right === LAST_COL ? Math.max(r.left - 1, used?.right ?? -1, spareCols - 1) : r.right,
  };
}
export function clipOf(sheet: Sheet, r: Range): Clip {
  const box = cutDown(r, sheet), [rows, cols] = size(box), cells: (Content | null)[] = [];
  for (let row = box.top; row <= box.bottom; row++) for (let col = box.left; col <= box.right; col++) {
    const cell = sheet.at(row, col);
    // The answers of a sensitivity table are copied as numbers.
    cells.push(cell?.table ? frozen(cell.value, cell.look) : contentAt(sheet, row, col));
  }
  return { from: { sheet: sheet.name, ...box }, rows, cols, cells };
}

/** Why a sheet cannot have this name, or null when it can. */
export function sheetNameTrouble(name: string, taken: readonly string[] = []): string | null {
  if (!name.trim()) return 'A sheet needs a name.';
  if (name.length > 31) return 'A sheet name can have at most 31 characters.';
  if (/[:\\/?*[\]]/.test(name)) return 'A sheet name cannot have any of these in it: \\ / ? * : [ ]';
  if (/^'|'$/.test(name)) return 'A sheet name cannot start or end with an apostrophe.';
  return taken.some((t) => t.toLowerCase() === name.toLowerCase()) ? `There is already a sheet called ${name}.` : null;
}
/** Why a cell or range cannot be given this name, or null when it can. */
export function nameTrouble(name: string): string | null {
  if (cellAt(name) || /^(r|c|r\d*c\d*)$/i.test(name)) return `${name} is the address of a cell, so it cannot be a name.`;
  if (/^(true|false)$/i.test(name) || name.length > 255 || !/^[\p{L}_\\][\p{L}\p{N}_.\\]*$/u.test(name)) return 'A name starts with a letter and has only letters, numbers, dots and underscores. It cannot have spaces.';
  return null;
}

/** Reads what a name stands for: "Inputs!$C$4", "0.25" or "=Inputs!C4*2". */
export function namedFrom(name: string, given: string): { name: string; text: string; tree: ReturnType<typeof readTree> } {
  const text = given.replace(/^=/, '');
  return { name, text, tree: readTree(text) };
}
const readTree = (text: string) => { const f = readFormula('=' + text); return isTrouble(f) ? null : f.tree; };

export class Editor {
  /** `settle` works out what has gone stale so far in this edit. */
  constructor(private readonly world: World, private readonly draft: Draft, private readonly force: boolean, private readonly settle: () => void) {}

  // ------------------------------------------------------------------------------------------------ cells

  /**
   * As if typed: "12%" becomes 0.12 shown as a percent, "1/31/2027" a date, "(5)" minus five, "=a1+1" a formula, "'007" text.
   * A formula that cannot be read changes nothing. The trouble with it comes back, in words.
   * A formula in a cell without a number format takes over the one of the cells it adds, unless `borrow` is off, as it is for pasted text.
   */
  type(at: Ref, text: string, { borrow = true } = {}): Trouble | null {
    const sheet = this.sheet(at.sheet), look = sheet.at(at.row, at.col)?.look ?? NO_LOOK, entry = readEntry(text, look.num, reads);
    if (entry.formula) {
      const f = readFormula(entry.value as string);
      if (isTrouble(f)) return f;
      const num = borrow && !look.num ? this.borrowed(sheet, f.tree, this.settleOnce()) : undefined;
      this.put(sheet, at.row, at.col, contentFrom(entry.value, num ? restyled(look, { num }) : look, this.tidy));
      return null;
    }
    this.put(sheet, at.row, at.col, { typed: entry.value, formula: null, value: entry.value, look: entry.num && !look.num ? restyled(look, { num: entry.num }) : look });
    return null;
  }

  /**
   * For a command that put formulas in by another way than typing: gives each cell the format that typing it there would have, one after the other.
   * With =B2 filled into B1:B3 and only B4 formatted, the upper cells look before the lower ones have a format and so get none, which we accept.
   */
  borrowFormat(cells: readonly Ref[]): void {
    // New looks leave no number stale, so the whole list needs the book worked out only once.
    const settle = this.settleOnce();
    for (const at of cells) {
      const sheet = this.sheet(at.sheet), c = contentAt(sheet, at.row, at.col);
      if (!c?.formula || c.look.num) continue;
      const num = this.borrowed(sheet, c.formula.tree, settle);
      if (num) this.put(sheet, at.row, at.col, { ...c, look: restyled(c.look, { num }) }, true);
    }
  }

  /** Exactly this value or formula, no guessing. Text with an equals sign in front is a formula. An apostrophe in front keeps it text. */
  set(at: Ref, v: Typed): void {
    const sheet = this.sheet(at.sheet);
    this.put(sheet, at.row, at.col, contentFrom(v, sheet.at(at.row, at.col)?.look ?? NO_LOOK, this.tidy));
  }

  /** `contents` is the Delete key and leaves the looks. `all` also takes off notes. */
  clear(r: Range, what: 'contents' | 'looks' | 'all' = 'contents'): void {
    const sheet = this.sheet(r.sheet), box = cutDown(r, sheet);
    if (what !== 'looks') this.dropTables(sheet, box);
    for (const { row, col } of [...sheet.inside(box.top, box.left, box.bottom, box.right)]) {
      const c = contentAt(sheet, row, col);
      if (c) this.put(sheet, row, col, what === 'contents' ? { ...EMPTY, look: c.look } : what === 'looks' ? { ...c, look: NO_LOOK } : null);
    }
    if (sheet.locks.length) this.mayTouch(sheet, box);
    if (what === 'all') this.arrange(sheet, { notes: keyed(sheet.layout.notes, (at) => (inBox(box, at) ? null : at)) });
  }

  /**
   * Changes some settings of the look and leaves the others. A setting given as undefined is taken off.
   * For whole rows and columns it changes the cells in use, and the first 100 rows or 26 columns besides, so that what is typed there next has the look too.
   */
  style(r: Range, look: Partial<Look>): void {
    const sheet = this.sheet(r.sheet), spare = { ...r, bottom: r.bottom === LAST_ROW ? Math.max(r.top, 99) : r.bottom, right: r.right === LAST_COL ? Math.max(r.left, 25) : r.right };
    const change = (row: number, col: number): void => {
      const c = contentAt(sheet, row, col) ?? EMPTY, next = restyled(c.look, look);
      if (next !== c.look) this.put(sheet, row, col, { ...c, look: next }, true);
    };
    for (const { row, col } of [...sheet.inside(r.top, r.left, r.bottom, r.right)]) change(row, col);
    for (let row = spare.top; row <= spare.bottom; row++) for (let col = spare.left; col <= spare.right; col++) change(row, col);
  }

  /**
   * Fills the cells of `to` that lie next to `from`. Formulas are copied with their relative references moving along, and looks come too.
   * With `auto`, what dragging the corner does, a series carries on. Ctrl+R and Ctrl+D are `copy`, with the first column or row as `from`.
   */
  fill(from: Range, to: Range, how: FillHow = 'auto'): void {
    const sheet = this.sheet(from.sheet), a = cutDown(from, sheet), b = cutDown(to, sheet);
    const across: Box = { top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom), left: a.left, right: a.right };
    if (b.top < a.top || b.bottom > a.bottom) for (let col = a.left; col <= a.right; col++) this.lane(sheet, { ...a, left: col, right: col }, 'rows', b, how);
    if (b.left < a.left || b.right > a.right) for (let row = Math.max(across.top, b.top); row <= Math.min(across.bottom, b.bottom); row++) this.lane(sheet, { top: row, bottom: row, left: a.left, right: a.right }, 'cols', b, how);
  }
  private lane(sheet: Sheet, from: Box, axis: Axis, to: Box, how: FillHow): void {
    const down = axis === 'rows', start = down ? from.top : from.left, end = down ? from.bottom : from.right, cells: (Content | null)[] = [];
    for (let i = start; i <= end; i++) { const row = down ? i : from.top, col = down ? from.left : i, cell = sheet.at(row, col); cells.push(cell?.table ? frozen(cell.value, cell.look) : contentAt(sheet, row, col)); }
    const next = carryOn(cells, how), first = down ? to.top : to.left, last = down ? to.bottom : to.right;
    for (let i = first; i <= last; i++) {
      if (i >= start && i <= end) continue;
      const k = i - start, { from: source, typed } = next(k), c = cells[source], row = down ? i : from.top, col = down ? from.left : i;
      if (!onSheet(row, col)) continue;
      this.put(sheet, row, col, c && (typed !== undefined ? { ...c, typed, value: typed } : this.copied(c, down ? k - source : 0, down ? 0 : k - source)));
    }
  }

  /** Pastes at a cell. Given a range that holds the copied block a whole number of times, it fills it, as Excel does. Brings back where it went. */
  paste(clip: Clip, at: Ref | Range, how: PasteHow = 'all'): Range {
    const sheet = this.sheet(at.sheet), turned = how === 'transpose', rows = turned ? clip.cols : clip.rows, cols = turned ? clip.rows : clip.cols;
    const box = 'row' in at ? { top: at.row, left: at.col, bottom: at.row, right: at.col } : cutDown(at, sheet, rows, cols), [high, wide] = size(box);
    const down = rows && high % rows === 0 ? high / rows : 1, across = cols && wide % cols === 0 ? wide / cols : 1;
    for (let i = 0; i < rows * down; i++) for (let j = 0; j < cols * across; j++) {
      const r = turned ? j % cols : i % rows, c = turned ? i % rows : j % cols, source = clip.cells[r * clip.cols + c], row = box.top + i, col = box.left + j;
      if (!onSheet(row, col)) continue;
      const old = contentAt(sheet, row, col) ?? EMPTY, was = { row: clip.from.top + r, col: clip.from.left + c };
      if (how === 'formats') { this.put(sheet, row, col, { ...old, look: source?.look ?? NO_LOOK }, true); continue; }
      const moved = !source ? null : how === 'values' ? frozen(source.formula ? source.value : source.typed, old.look) : turned && source.formula ? { ...source, formula: repointed(source.formula, (p) => pointerTurned(p, was, { row, col })) } : this.copied(source, row - was.row, col - was.col);
      this.put(sheet, row, col, how === 'all' || turned ? moved : { ...(moved ?? EMPTY), look: old.look });
    }
    return { sheet: sheet.name, top: box.top, left: box.left, bottom: Math.min(LAST_ROW, box.top + rows * down - 1), right: Math.min(LAST_COL, box.left + cols * across - 1) };
  }

  /** Cut and paste. Formulas elsewhere follow the cells, and references to whatever was pasted over become #REF!. */
  move(from: Range, to: Ref): void {
    const a = this.sheet(from.sheet), b = this.sheet(to.sheet), box = cutDown(from, a), [rows, cols] = size(box), down = to.row - box.top, across = to.col - box.left;
    if ((a === b && !down && !across) || rows < 1 || cols < 1) return;
    const target: Box = { top: to.row, left: to.col, bottom: to.row + rows - 1, right: to.col + cols - 1 };
    if (!onSheet(target.bottom, target.right) || !onSheet(target.top, target.left)) throw new Refusal('There is not enough room on the sheet to paste this here.');
    const tables = a.tables.filter((t) => touches(t.block, box));
    for (const t of tables) if (!holds(box, t.block) || a !== b) throw new Refusal(`${a === b ? 'This would cut through' : 'A sensitivity table has to stay on the sheet with its inputs, so this cannot move'} the table in ${a1(t.block)}.`);
    for (const t of b.tables) if (touches(t.block, target) && !tables.includes(t)) throw new Refusal(`This would go on top of the sensitivity table in ${a1(t.block)}. Clear the table first.`);
    this.mayTouch(a, box);
    this.mayTouch(b, target);
    this.draft.shake();
    const point = (p: Pointer, on: Sheet | null, row?: number, col?: number): Pointer | null => {
      const at = p.sheet == null ? on : this.find(p.sheet), home = on === a && row !== undefined && col !== undefined && inBox(box, { row, col }) ? b : on;
      if (!at) return p;
      let q: Pointer | null = p, now = at;
      if (at === a && holds(box, p)) { q = pointerMoved(p, box, down, across); now = b; }
      else if (at === b && holds(target, p)) return null;
      else if (at === a && a === b) q = pointerMoved(p, box, down, across);
      const sheet = p.sheet == null ? (now === home ? null : now.name) : now === at ? p.sheet : now.name;
      return q === p && sheet === p.sheet ? p : { ...q, sheet };
    };
    this.follow(point);
    const moving: (Content | null)[] = [];
    this.each(a, box, (row, col, c) => { moving.push(c); });
    this.each(a, box, (row, col, c) => { if (c) this.draft.put(a, row, col, null); });
    this.each(b, target, (row, col) => this.draft.put(b, row, col, moving[(row - target.top) * cols + col - target.left]));
    // Tables, their inputs and notes go along.
    const go = (at: string): string => { const c = cellAt(at); return c && inBox(box, c) ? cellText(c.row + down, c.col + across) : at; };
    if (a === b) {
      if (a.layout.tables) this.arrange(a, { tables: sameOr(a.layout.tables, (t) => ({ ...t, at: tables.some((x) => x.data === t) ? a1(moveBox(range(t.at, a.name), down, across)) : t.at, ...(t.rowInput && { rowInput: go(t.rowInput) }), ...(t.colInput && { colInput: go(t.colInput) }) })) });
      this.arrange(a, { notes: keyed(a.layout.notes, (at) => (inBox(box, at) ? { row: at.row + down, col: at.col + across } : inBox(target, at) ? null : at)) });
    } else {
      for (const t of a.tables) for (const input of [t.rowInput, t.colInput]) if (input && inBox(box, input)) throw new Refusal(`${cellText(input.row, input.col)} feeds the sensitivity table in ${a1(t.block)}, so it has to stay on this sheet.`);
      const notes = Object.entries(a.layout.notes ?? {}).filter(([at]) => inBox(box, cellAt(at)!));
      if (notes.length) {
        this.arrange(b, { notes: { ...keyed(b.layout.notes, (at) => (inBox(target, at) ? null : at)), ...Object.fromEntries(notes.map(([at, say]) => [go(at), say])) } });
        this.arrange(a, { notes: keyed(a.layout.notes, (at) => (inBox(box, at) ? null : at)) });
      }
    }
  }

  // ------------------------------------------------------------------------------------------------ rows and columns

  /** Rows are counted from 0, as in a Ref. The new ones take their look from the row above. References adjust all over the book. */
  insertRows(sheet: string, before: number, count = 1): void { this.reshape(sheet, { axis: 'rows', at: before, count }); }
  insertCols(sheet: string, before: number, count = 1): void { this.reshape(sheet, { axis: 'cols', at: before, count }); }
  /** References to what goes become #REF!, and ranges that lose a part get shorter. */
  deleteRows(sheet: string, from: number, count = 1): void { this.reshape(sheet, { axis: 'rows', at: from, count: -count }); }
  deleteCols(sheet: string, from: number, count = 1): void { this.reshape(sheet, { axis: 'cols', at: from, count: -count }); }

  private reshape(name: string, c: Change1D): void {
    const sheet = this.sheet(name), rows = c.axis === 'rows', last = rows ? LAST_ROW : LAST_COL, what = rows ? 'Rows' : 'Columns';
    if (!c.count || c.at < 0 || c.at > last) return;
    if (sheet.locks.length && !this.force) {
      const hit = sheet.locks.some((l) => (rows ? c.at <= l.bottom : c.at <= l.right));
      if (hit) throw new Refusal(`Part of this sheet is fixed for the test, so ${rows ? 'rows' : 'columns'} inside or before it have to stay where they are.`);
    }
    const used = sheet.used(), end = used ? (rows ? used.bottom : used.right) : -1;
    if (c.count > 0 && end + c.count > last) throw new Refusal(`There is no room for that many ${what.toLowerCase()}.`);
    for (const t of sheet.tables) {
      const [from, to] = rows ? [t.block.top, t.block.bottom] : [t.block.left, t.block.right], where = a1(t.block);
      if (c.count > 0 ? c.at > from && c.at <= to : c.at <= to && c.at - c.count > from && !(c.at <= from && c.at - c.count > to)) throw new Refusal(`This would cut through the sensitivity table in ${where}. Clear the table first.`);
      if (c.count < 0 && c.at <= from && c.at - c.count > to) continue;
      for (const input of [t.rowInput, t.colInput]) if (input && !boxAfter(boxAt(input.row, input.col), c)) throw new Refusal(`${cellText(input.row, input.col)} is an input of the sensitivity table in ${where}. Clear the table first.`);
    }
    this.draft.shake();
    this.follow((p, on) => ((p.sheet == null ? on : this.find(p.sheet)) === sheet ? pointerAfter(p, c) : p));

    const moving: [row: number, col: number, c: Content][] = [];
    for (const cell of sheet) if ((rows ? cell.row : cell.col) >= c.at) { const held = contentAt(sheet, cell.row, cell.col); if (held) moving.push([cell.row, cell.col, held]); }
    const before = c.count > 0 && c.at > 0 ? [...sheet].filter((x) => (rows ? x.row : x.col) === c.at - 1 && x.look !== NO_LOOK).map((x) => [x.row, x.col, x.look] as const) : [];
    // The tables come off while the cells move, and go back on afterwards.
    const { tables, ...rest } = sheet.layout;
    if (tables) this.draft.arrange(sheet, rest);
    for (const [row, col] of moving) this.draft.put(sheet, row, col, null);
    for (const [row, col, held] of moving) {
      const to = (rows ? row : col) + c.count;
      if (to >= c.at) this.draft.put(sheet, rows ? to : row, rows ? col : to, held);
    }
    for (const [row, col, look] of before) for (let i = 0; i < c.count; i++) this.draft.put(sheet, rows ? c.at + i : row, rows ? col : c.at + i, { ...EMPTY, look });
    this.draft.arrange(sheet, layoutAfter({ ...rest, ...(tables && { tables }) }, c));
  }

  // ------------------------------------------------------------------------------------------------ sheets and names

  /** Adds an empty sheet, at the end unless told where. Without a name it gets the next free one, "Sheet2". */
  addSheet(name?: string, at = this.world.sheets.length): string {
    const taken = this.world.sheets.map((s) => s.name);
    let free = name;
    for (let i = taken.length + 1; free === undefined; i++) if (!sheetNameTrouble(`Sheet${i}`, taken)) free = `Sheet${i}`;
    const trouble = sheetNameTrouble(free, taken);
    if (trouble) throw new Refusal(trouble);
    this.draft.reframe({ sheets: this.world.sheets.toSpliced(at, 0, new Sheet(free)) });
    return free;
  }
  /** Formulas everywhere follow the new name. */
  renameSheet(name: string, to: string): void {
    const sheet = this.sheet(name), trouble = sheetNameTrouble(to, this.world.sheets.filter((s) => s !== sheet).map((s) => s.name));
    if (trouble) throw new Refusal(trouble);
    if (sheet.name === to) return;
    this.draft.shake();
    this.follow((p) => (p.sheet != null && this.find(p.sheet) === sheet ? { ...p, sheet: to } : p));
    this.arrange(sheet, { name: to });
  }
  /** References to it become #REF!. */
  removeSheet(name: string): void {
    const sheet = this.sheet(name);
    if (this.world.sheets.length === 1) throw new Refusal('A book needs at least one sheet.');
    if (sheet.locks.length && !this.force) throw new Refusal('Part of this sheet is fixed for the test, so it has to stay.');
    this.draft.shake();
    this.follow((p, on) => (on !== sheet && p.sheet != null && this.find(p.sheet) === sheet ? null : p));
    this.draft.reframe({ sheets: this.world.sheets.filter((s) => s !== sheet) });
  }
  /** Moves a sheet's tab to another place, counted from 0. */
  moveSheet(name: string, to: number): void {
    const sheet = this.sheet(name);
    this.draft.reframe({ sheets: this.world.sheets.filter((s) => s !== sheet).toSpliced(to, 0, sheet) });
  }
  /** A second copy of a sheet, right after it. Its formulas point at the copy where they pointed at the sheet itself. */
  copySheet(name: string, as?: string): string {
    const sheet = this.sheet(name), taken = this.world.sheets.map((s) => s.name);
    let free = as;
    for (let i = 2; free === undefined; i++) if (!sheetNameTrouble(`${name.slice(0, 26)} (${i})`, taken)) free = `${name.slice(0, 26)} (${i})`;
    this.addSheet(free, this.world.sheets.indexOf(sheet) + 1);
    const copy = this.sheet(free);
    for (const cell of sheet) { const c = contentAt(sheet, cell.row, cell.col); if (c) this.draft.put(copy, cell.row, cell.col, c); }
    this.draft.arrange(copy, { ...sheet.layout, name: free });
    return free;
  }

  /** Names a cell or range: name('tax_rate', 'Inputs!$C$4'). Null takes the name away, and formulas that use it show #NAME?. */
  name(name: string, to: string | null): void {
    const names = new Map(this.world.names), key = name.toLowerCase();
    if (to === null) { if (names.delete(key)) this.draft.reframe({ names }); return; }
    const trouble = nameTrouble(name);
    if (trouble) throw new Refusal(trouble);
    const f = readFormula('=' + to.replace(/^=/, ''));
    if (isTrouble(f)) throw new Refusal(f.say);
    names.set(key, namedFrom(name, writeFormula(f, this.tidy)));
    this.draft.reframe({ names });
  }
  /** Lets circular references settle, or stops them with null. Excel starts with { max: 100, change: 0.001 }. */
  iterate(how: BookData['iterate'] | null): void { this.draft.reframe({ iterate: how ?? null }); }

  // ------------------------------------------------------------------------------------------------ the sheet around the cells

  /** In characters, as Excel counts them. Null goes back to the standard width. */
  width(sheet: string, from: number, to: number, chars: number | null): void {
    const s = this.sheet(sheet), widths = { ...s.layout.widths };
    for (let col = from; col <= to; col++) if (chars === null) delete widths[colName(col)]; else widths[colName(col)] = Math.max(0, Math.min(255, chars));
    this.arrange(s, { widths });
  }
  /** What is above and to the left of this cell stays put while the rest scrolls. Null lets go. */
  freeze(sheet: string, at: { row: number; col: number } | null): void { this.arrange(this.sheet(sheet), { freeze: at && (at.row || at.col) ? cellText(at.row, at.col) : undefined }); }
  /** Rows or columns that can be folded away together. Both ends are included. */
  group(sheet: string, axis: Axis, from: number, to: number): void { this.groups(sheet, axis, (gs) => [...gs, [Math.min(from, to), Math.max(from, to)]]); }
  /** Takes the group off again: the smallest one that holds these rows or columns. */
  ungroup(sheet: string, axis: Axis, from: number, to: number): void {
    this.groups(sheet, axis, (gs) => { const g = gs.filter(([a, b]) => a <= from && b >= to).sort((x, y) => x[1] - x[0] - (y[1] - y[0]))[0]; return gs.filter((x) => x !== g); });
  }
  /** Folds a group away, or opens it. */
  fold(sheet: string, axis: Axis, from: number, to: number, closed: boolean): void { this.groups(sheet, axis, (gs) => gs.map(([a, b, c]) => (a === from && b === to ? (closed ? [a, b, true] : [a, b]) : c ? [a, b, c] : [a, b]))); }
  private groups(name: string, axis: Axis, work: (gs: readonly Group[]) => Group[]): void {
    const sheet = this.sheet(name), groups = { ...sheet.layout.groups, [axis]: work(sheet.layout.groups?.[axis] ?? []) };
    this.arrange(sheet, { groups: { ...(groups.rows?.length && { rows: groups.rows }), ...(groups.cols?.length && { cols: groups.cols }) } });
  }
  note(at: Ref, say: string | null): void {
    const sheet = this.sheet(at.sheet), notes = { ...sheet.layout.notes }, key = cellText(at.row, at.col);
    if (say) notes[key] = say; else delete notes[key];
    this.arrange(sheet, { notes });
  }
  /** Ranges nobody can change, for a test. */
  lock(sheet: string, ranges: readonly string[]): void { this.arrange(this.sheet(sheet), { locked: [...ranges] }); }

  /**
   * Makes a sensitivity table out of a block laid out as Excel wants it: inputs along the top row, down the left column, or both, with the formula in the corner or along the edge.
   * `rowInput` is the cell that takes each value along the top, and `colInput` the one that takes each value down the left.
   */
  table(block: Range, rowInput: Ref | null, colInput: Ref | null): void {
    const sheet = this.sheet(block.sheet), at: Range = { sheet: sheet.name, ...cutDown(block, sheet) }, inputs = [rowInput, colInput].filter((r) => r !== null);
    if ((at.bottom - at.top) * (at.right - at.left) > 10_000) throw new Refusal('This table would have more than 10,000 answers, which takes too long to work out. Select a smaller block.');
    if (at.bottom <= at.top || at.right <= at.left) throw new Refusal('A sensitivity table needs at least two rows and two columns: its inputs, and the cells it fills in.');
    if (!inputs.length) throw new Refusal('Say which cell takes the values along the top, or the ones down the left.');
    if (inputs.some((r) => r.sheet.toLowerCase() !== at.sheet.toLowerCase())) throw new Refusal('The input cell has to be on the same sheet as the table, as in Excel.');
    if (inputs.some((r) => inBox(at, r))) throw new Refusal('The input cell cannot be inside the table.');
    if (sheet.tables.some((t) => touches(t.block, at))) throw new Refusal('There is already a sensitivity table here. Clear it first.');
    const inside = { top: at.top + 1, left: at.left + 1, bottom: at.bottom, right: at.right };
    this.mayTouch(sheet, inside);
    this.each(sheet, inside, (row, col, c) => { if (c) this.draft.put(sheet, row, col, { ...EMPTY, look: c.look }); });
    this.arrange(sheet, { tables: [...(sheet.layout.tables ?? []), { at: a1(at), ...(rowInput && { rowInput: cellText(rowInput.row, rowInput.col) }), ...(colInput && { colInput: cellText(colInput.row, colInput.col) }) }] });
  }

  // ------------------------------------------------------------------------------------------------ the inside

  private find(name: string): Sheet | undefined { const key = name.toLowerCase(); return this.world.sheets.find((s) => s.name.toLowerCase() === key); }
  private sheet(name: string): Sheet {
    const s = this.find(name);
    if (!s) throw new Error(`There is no sheet called ${name}.`);
    return s;
  }
  /** Works the book out the first time it is called and not again, because each time does the volatile formulas over. */
  private settleOnce(): () => void {
    let settled = false;
    return () => { if (!settled) this.settle(); settled = true; };
  }
  /** The number format a formula typed on this sheet takes over. */
  private borrowed(on: Sheet, tree: Node, settle: () => void): string | undefined {
    const find = (name: string) => this.find(name);
    return borrowedFormat(tree, {
      named: (name) => this.world.names.get(name.toLowerCase())?.tree,
      *inside(p) {
        const sheet = p.sheet == null ? on : find(p.sheet);
        if (!sheet) return;
        for (const cell of sheet.inside(p.top, p.left, p.bottom, p.right)) {
          // A formula typed a moment ago has not been worked out yet. Only one with a format matters here.
          if (cell.look.num && (cell.formula || cell.table)) settle();
          yield cell;
        }
      },
    });
  }
  /** The book's own spelling of its sheets and names. */
  private readonly tidy: Rewrite = { sheet: (name) => this.find(name)?.name ?? name, name: (name) => this.world.names.get(name.toLowerCase())?.name ?? name };

  private mayTouch(sheet: Sheet, box: Box): void {
    const lock = this.force ? undefined : sheet.locks.find((l) => touches(l, box));
    if (lock) throw new Refusal(`${a1(lock)} is fixed for the test and cannot be changed.`);
  }
  private put(sheet: Sheet, row: number, col: number, c: Content | null, lookOnly = false): void {
    if (!onSheet(row, col)) return;
    if (sheet.locks.length) this.mayTouch(sheet, boxAt(row, col));
    const table = lookOnly ? null : sheet.at(row, col)?.table;
    if (table && c && (c.typed !== null || c.formula)) throw new Refusal(`${cellText(row, col)} is worked out by the sensitivity table in ${a1(table.block)}. Clear the table before typing here.`);
    this.draft.put(sheet, row, col, c);
  }
  private each(sheet: Sheet, box: Box, see: (row: number, col: number, c: Content | null) => void): void {
    for (let row = box.top; row <= box.bottom; row++) for (let col = box.left; col <= box.right; col++) see(row, col, contentAt(sheet, row, col));
  }
  private copied(c: Content, down: number, across: number): Content {
    return c.formula && (down || across) ? { ...c, formula: repointed(c.formula, (p) => pointerCopied(p, down, across)), value: null } : c;
  }
  private arrange(sheet: Sheet, change: Partial<Layout>): void {
    const next: Record<string, unknown> = { ...sheet.layout, ...change };
    for (const [k, v] of Object.entries(next)) if (v === undefined || (typeof v === 'object' && v !== null && !Object.keys(v).length)) delete next[k];
    this.draft.arrange(sheet, next as unknown as Layout);
  }

  /** Clearing all of a sensitivity table takes it away. Clearing a part of its answers is refused, as in Excel. */
  private dropTables(sheet: Sheet, box: Box): void {
    const inside = (t: Sheet['tables'][number]): Box => ({ ...t.block, top: t.block.top + 1, left: t.block.left + 1 });
    const hit = sheet.tables.filter((t) => touches(inside(t), box));
    for (const t of hit) if (!holds(box, inside(t))) throw new Refusal(`These cells belong to the sensitivity table in ${a1(t.block)}. Select all of its answers to clear them.`);
    if (hit.length) {
      this.mayTouch(sheet, box);
      this.arrange(sheet, { tables: sheet.layout.tables!.filter((d) => !hit.some((t) => t.data === d)) });
    }
  }

  /** Puts every reference in the book through something: those in formulas and those behind names. */
  private follow(point: (p: Pointer, on: Sheet | null, row?: number, col?: number) => Pointer | null): void {
    for (const sheet of this.world.sheets) for (const cell of [...sheet]) {
      const { formula, row, col } = cell;
      if (!formula) continue;
      const next = repointed(formula, (p) => point(p, sheet, row, col));
      if (next !== formula) this.draft.put(sheet, row, col, { typed: null, formula: next, look: cell.look, value: cell.value });
    }
    let names: World['names'] | null = null;
    for (const [key, { name, text }] of this.world.names) {
      const pieces = piecesOf(text);
      if (pieces.some((p) => p.points && point(p.points, null) !== p.points)) (names ??= new Map(this.world.names)).set(key, namedFrom(name, writeFormula({ pieces }, { point: (p) => point(p, null) })));
    }
    if (names) this.draft.reframe({ names });
  }
}

const boxAt = (row: number, col: number): Box => ({ top: row, left: col, bottom: row, right: col });
const inBox = (b: Box, at: { row: number; col: number }): boolean => at.row >= b.top && at.row <= b.bottom && at.col >= b.left && at.col <= b.right;
const moveBox = <B extends Box>(b: B, down: number, across: number): B => ({ ...b, top: b.top + down, bottom: b.bottom + down, left: b.left + across, right: b.right + across });
const cellText = (row: number, col: number): string => colName(col) + (row + 1);

/** The same list when nothing in it changed, so that a layout that stays the same is seen to. */
function sameOr<T extends object>(list: readonly T[], change: (x: T) => T): T[] {
  const next = list.map(change);
  return next.every((x, i) => JSON.stringify(x) === JSON.stringify(list[i])) ? (list as T[]) : next;
}
/** Moves what is written down by cell. Null takes it out. */
function keyed<T>(by: Record<string, T> | undefined, move: (at: { row: number; col: number }) => { row: number; col: number } | null): Record<string, T> | undefined {
  return by && Object.fromEntries(Object.entries(by).flatMap(([key, v]) => { const at = cellAt(key), to = at && move(at); return to ? [[cellText(to.row, to.col), v]] : []; }));
}

/** Widths, notes, groups and the rest after rows or columns went in or out. */
function layoutAfter(l: Layout, c: Change1D): Layout {
  const rows = c.axis === 'rows', last = rows ? LAST_ROW : LAST_COL, out: Layout = { ...l };
  const span = (from: number, to: number): [number, number] | null => (c.count > 0 ? spanInserted(from, to, c.at, c.count, last) : spanDeleted(from, to, c.at, -c.count));
  if (l.widths && !rows) out.widths = Object.fromEntries(Object.entries(l.widths).flatMap(([k, w]) => { const n = colIndex(k), s = span(n, n); return s ? [[colName(s[0]), w]] : []; }));
  if (l.notes) out.notes = keyed(l.notes, ({ row, col }) => { const b = boxAfter(boxAt(row, col), c); return b && { row: b.top, col: b.left }; });
  const held = l.freeze ? cellAt(l.freeze) : null;
  if (held) {
    const n = rows ? held.row : held.col, to = c.count > 0 ? (c.at < n ? Math.min(last, n + c.count) : n) : n - Math.max(0, Math.min(n, c.at - c.count) - c.at);
    out.freeze = rows ? cellText(to, held.col) : cellText(held.row, to);
    if (out.freeze === 'A1') delete out.freeze;
  }
  const groups = l.groups?.[c.axis]?.flatMap((g): Group[] => { const s = span(g[0], g[1]); return s ? [g[2] ? [...s, true] : s] : []; });
  if (groups) {
    out.groups = { ...l.groups, [c.axis]: groups };
    if (!groups.length) delete out.groups[c.axis];
  }
  if (l.locked) out.locked = l.locked.flatMap((r) => { const p = piecesOf(r)[0]?.points, q = p && pointerAfter(p, c); return q ? [pointerText(q)] : []; });
  if (l.tables) out.tables = l.tables.flatMap((t) => {
    const b = boxAfter(range(t.at, l.name), c), input = (at: string | undefined) => { const x = at ? cellAt(at) : null, y = x && boxAfter(boxAt(x.row, x.col), c); return y ? cellText(y.top, y.left) : undefined; };
    if (!b) return [];
    const rowInput = input(t.rowInput), colInput = input(t.colInput);
    return [{ at: a1(b), ...(rowInput && { rowInput }), ...(colInput && { colInput }) }];
  });
  for (const k of ['widths', 'notes', 'groups', 'locked', 'tables'] as const) if (out[k] && !Object.keys(out[k]).length) delete out[k];
  return out;
}
