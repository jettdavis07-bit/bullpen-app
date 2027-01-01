/**
 * What somebody is doing in the spreadsheet: which cell they are on, what is selected, what they are typing and what they copied. Nothing here knows about the
 * screen, so every rule about how the keys behave can be tested by itself. `keys.ts` turns key presses into calls to this, and `Sheet.tsx` draws it.
 */
import {
  a1, cellAt, colName, colsIn, copyHtml, copyText, jump, LAST_COL, LAST_ROW, pasteText, quoteSheet, range as readRange, rangeOf, readsOf, dependents, regionOf, rowsIn, sameRef, sumFor, within,
  type Book, type Change, type Clip, type Editor, type Look, type PasteHow, type Range, type Ref, type Suggestion, type Trouble, type Way,
} from '~/sheet/engine';
import { now } from '~/core/time';
import type { CommandId } from './commands';
import { withDecimals } from './formats';
import { closed, dollars, isFormula, offers, refText, splice, taken, takesRef, wordEnd, type Caret } from './typing';

export interface Spot { row: number; col: number }
/** Whole rows and whole columns stay whole when the selection grows. */
export type Span = 'cells' | 'rows' | 'cols' | 'all';
/** A block somebody drew: where they began, where they are now, and what it takes in. */
export interface Block { anchor: Spot; end: Spot; span: Span }

export interface Pointed { from: number; to: number; sheet: string; block: Block; /** Suggested by Alt and =. The first arrow key starts again from the cell itself. */ guess?: true }
export interface Typing extends Caret {
  /** The cell it goes into. The sheet on the screen can be another one while a formula is being pointed together. */
  at: Ref;
  /** enter: the arrows put it down and move. edit: they move the caret. */
  mode: 'enter' | 'edit';
  /** The reference that the arrow keys are moving right now. */
  point: Pointed | null;
  trouble: Trouble | null;
  /** What was in the cell before. */
  was: string;
  /** Which suggestion is chosen, and whether the list was sent away. */
  pick: number;
  quiet: boolean;
  /** Typed in the formula bar and not in the cell. */
  bar: boolean;
  /** The end of the selected text that Shift and an arrow move. */
  head?: number;
}
export interface Copied { range: Range; cut: boolean; clip: Clip; text: string }
/** Arrows from the cells a formula reads, or to the formulas that read a cell. */
export interface Trace { at: Ref; way: 'from' | 'to'; blocks: Range[] }

/** A short list that waits for a letter, as Excel's own small windows do. */
export interface Letters { kind: 'letters'; title: string; options: readonly Option[]; pick: number }
export interface Option { letter: string; name: string; id: CommandId; run(s: SheetState): void }
/** A window with boxes to fill in, which the screen draws. */
export type WindowName = 'format' | 'go-to' | 'width' | 'table' | 'seek' | 'note' | 'rename' | 'delete-sheet' | 'steps' | 'keys';
export type Ask = Letters | { kind: 'window'; name: WindowName };

export interface Told { id: CommandId; by: 'keys' | 'pointer' | 'menu'; range: Range }

const STILL = 'This sheet is here to read. Nothing in it can be changed.';
const MOST = 20_000;

const box = (a: Spot, b: Spot): Omit<Range, 'sheet'> => ({ top: Math.min(a.row, b.row), left: Math.min(a.col, b.col), bottom: Math.max(a.row, b.row), right: Math.max(a.col, b.col) });
export function blockRange(sheet: string, { anchor, end, span }: Block): Range {
  const r = { sheet, ...box(anchor, end) };
  return { ...r, ...((span === 'cols' || span === 'all') && { top: 0, bottom: LAST_ROW }), ...((span === 'rows' || span === 'all') && { left: 0, right: LAST_COL }) };
}
const single = (s: Spot): Block => ({ anchor: s, end: s, span: 'cells' });
const spanOf = (r: Range): Span => (r.top === 0 && r.bottom === LAST_ROW ? (r.left === 0 && r.right === LAST_COL ? 'all' : 'cols') : r.left === 0 && r.right === LAST_COL ? 'rows' : 'cells');
const clampSpot = (s: Spot): Spot => ({ row: Math.max(0, Math.min(LAST_ROW, s.row)), col: Math.max(0, Math.min(LAST_COL, s.col)) });

export class SheetState {
  sheet: string;
  /** The cell that typing goes into. It sits inside the selection and is usually the corner where it began. */
  active: Spot = { row: 0, col: 0 };
  block: Block = single({ row: 0, col: 0 });
  typing: Typing | null = null;
  copied: Copied | null = null;
  ask: Ask | null = null;
  /** Something the person has to know: why a change was refused, or what a key did not find. */
  say: string | null = null;
  /** Keeps a refusal message on screen through Enter so fast typists still see why the cell stayed put. */
  private keepSay = false;
  traces: Trace[] = [];
  /** The letters pressed so far after Alt, or null. */
  ribbon: string[] | null = null;
  /** End was pressed; the next arrow key jumps to the edge of the block. */
  endMode = false;
  /** Where they came from, for going back with F5 and Enter. */
  back: Range | null = null;
  /** Goes up when the active cell has to be scrolled to even though it has not moved. */
  shown = 0;
  /** Goes up when something on the sheet in view has to be drawn again. */
  version = 0;
  still: boolean;
  /** Cells the task wants filled in. */
  wanted: readonly Ref[] = [];
  /** How much fits on the screen, for PageUp and PageDown. The screen keeps it up to date. */
  page = { rows: 20, cols: 8 };
  /** How wide some text is, in characters of a column's width. The screen measures it in the real font. */
  measure: (text: string, bold: boolean) => number = (text) => text.length;

  private readonly places = new Map<string, { active: Spot; block: Block }>();
  /** Sheets that show formulas, and sheets without gridlines. */
  private readonly formulas = new Set<string>();
  private readonly bare = new Set<string>();
  private readonly ears = new Set<() => void>();
  private readonly watchers = new Set<(c: Told) => void>();
  /** The column where a run of Tabs began. */
  private tabbed: number | null = null;
  private place: number;
  private pasting = false;
  /** The last thing that F4 can do again. */
  private again: (() => void) | null = null;
  private readonly stop: () => void;

  constructor(readonly book: Book, o: { still?: boolean; wanted?: readonly Ref[] } = {}) {
    this.sheet = book.sheets()[0];
    this.place = 0;
    this.still = o.still ?? false;
    this.wanted = o.wanted ?? [];
    this.stop = book.on((c) => this.changedBook(c));
  }
  /** Stops listening to the book. */
  close(): void { this.stop(); }

  // ------------------------------------------------------------------------------------------------ telling

  /** Calls `f` after anything here has changed. */
  on(f: () => void): () => void { this.ears.add(f); return () => { this.ears.delete(f); }; }
  /** Calls `f` with every command that was given. */
  watch(f: (c: Told) => void): () => void { this.watchers.add(f); return () => { this.watchers.delete(f); }; }
  tell(): void { for (const f of [...this.ears]) f(); }
  told(id: CommandId, by: Told['by']): void { for (const f of [...this.watchers]) f({ id, by, range: this.range }); }

  private changedBook(c: Change): void {
    if (!this.pasting) this.copied = null;
    const sheets = this.book.sheets();
    if (!this.book.has(this.sheet)) this.turnTo(sheets[Math.min(this.place, sheets.length - 1)]);
    else this.place = sheets.indexOf(this.sheet);
    if (c.layout) this.traces = [];
    if (c.layout || c.cells.some((x) => x.sheet === this.sheet)) this.version++;
    this.tell();
  }

  // ------------------------------------------------------------------------------------------------ looking

  get at(): Ref { return { sheet: this.sheet, ...this.active }; }
  get range(): Range { return blockRange(this.sheet, this.block); }
  /** The word at the bottom left, the same four as in Excel. */
  get mode(): 'Ready' | 'Enter' | 'Edit' | 'Point' | 'End mode' {
    const t = this.typing;
    return !t ? (this.endMode ? 'End mode' : 'Ready') : t.point ? 'Point' : t.mode === 'edit' ? 'Edit' : 'Enter';
  }
  get showsFormulas(): boolean { return this.formulas.has(this.sheet); }
  get showsLines(): boolean { return !this.bare.has(this.sheet); }
  /** Whether an arrow key or a press on a cell writes an address now. */
  get points(): boolean { const t = this.typing; return !!t && (!!t.point || (!t.trouble && takesRef(t))); }
  /** What the half-typed word could become, or null when nothing is offered. */
  get offered(): { from: number; to: number; list: Suggestion[] } | null { const t = this.typing; return !t || t.quiet || t.point || !isFormula(t.text) ? null : offers(this.book, t); }
  /** Cells that are still empty and have to be filled in, in the order the task gave them. */
  get missing(): readonly Ref[] { return this.wanted.filter((r) => this.book.typed(r) === ''); }
  private get freeze(): Spot { const f = this.book.layout(this.sheet).freeze; return (f && cellAt(f)) || { row: 0, col: 0 }; }

  // ------------------------------------------------------------------------------------------------ going places

  private folded(axis: 'rows' | 'cols', i: number): boolean { return (this.book.layout(this.sheet).groups?.[axis] ?? []).some(([from, to, shut]) => shut && i >= from && i <= to); }
  /** The next cell that way, over anything folded away. */
  private next(from: Spot, way: Way): Spot {
    const down = way === 'down' ? 1 : way === 'up' ? -1 : 0, across = way === 'right' ? 1 : way === 'left' ? -1 : 0;
    let { row, col } = from;
    do { row += down; col += across; } while (down ? this.folded('rows', row) : this.folded('cols', col));
    return row < 0 || col < 0 || row > LAST_ROW || col > LAST_COL ? from : { row, col };
  }
  private leap(from: Spot, way: Way): Spot {
    const to = jump(this.book, { sheet: this.sheet, ...from }, way), spot = { row: to.row, col: to.col };
    return this.folded(way === 'up' || way === 'down' ? 'rows' : 'cols', way === 'up' || way === 'down' ? spot.row : spot.col) ? this.next(spot, way) : spot;
  }

  /**
   * Every move goes through here. While a formula waits for a reference it moves the box that points, while something else is being typed it puts that down first,
   * and otherwise it moves the selection.
   */
  private clearSay(): void { this.say = null; this.keepSay = false; }
  private travel(extend: boolean, to: (from: Block) => Spot): void {
    this.clearSay();
    const t = this.typing;
    if (t && this.points) {
      const here = t.at.sheet === this.sheet ? single({ row: t.at.row, col: t.at.col }) : single(this.active), from = t.point && !t.point.guess && t.point.sheet === this.sheet ? t.point.block : here, spot = clampSpot(to(from));
      this.pointAt(extend ? { ...from, end: spot } : single(spot));
      return;
    }
    if (t && !this.settle()) return;
    const from = sameSpot(this.active, this.block.anchor) ? this.block : { ...single(this.active), span: this.block.span }, spot = clampSpot(to(from));
    if (extend) this.block = { ...from, end: spot };
    else { this.active = spot; this.block = single(spot); }
    this.tabbed = null;
    this.tell();
  }
  /** One cell that way. `far` goes to the edge of the filled cells, `extend` stretches the selection. */
  arrow(way: Way, o: { extend?: boolean; far?: boolean } = {}): void {
    const far = !!o.far || (!this.typing && this.endMode);
    if (this.endMode) this.endMode = false;
    const upright = way === 'up' || way === 'down';
    this.travel(!!o.extend, ({ anchor, end }) => {
      if (!o.extend) return far ? this.leap(anchor, way) : this.next(anchor, way);
      // Stretching to the edge follows the row or column of the cell where it began.
      const to = far ? this.leap(upright ? { row: end.row, col: anchor.col } : { row: anchor.row, col: end.col }, way) : this.next(end, way);
      return upright ? { row: to.row, col: end.col } : { row: end.row, col: to.col };
    });
  }
  toggleEnd(): void { this.endMode = !this.endMode; this.tell(); }
  screen(way: Way, extend = false): void {
    const by = way === 'up' || way === 'down' ? Math.max(1, this.page.rows - 1) : Math.max(1, this.page.cols - 1), sign = way === 'down' || way === 'right' ? 1 : -1;
    this.travel(extend, ({ anchor, end }) => { const { row, col } = extend ? end : anchor; return way === 'up' || way === 'down' ? { row: row + sign * by, col } : { row, col: col + sign * by }; });
  }
  /** Home: the first column or, with frozen panes, the first one that scrolls. */
  rowStart(extend = false): void {
    const { col } = this.freeze;
    this.travel(extend, ({ anchor, end }) => { const from = extend ? end : anchor; return { row: from.row, col: from.col > col ? col : 0 }; });
  }
  sheetStart(extend = false): void { const f = this.freeze; this.travel(extend, () => f); }
  sheetEnd(extend = false): void { const u = this.book.used(this.sheet); this.travel(extend, () => (u ? { row: u.bottom, col: u.right } : { row: 0, col: 0 })); }

  /** Enter and Tab. Inside a selection they go round it, and otherwise one cell on. */
  advance(way: 'down' | 'up' | 'right' | 'left'): void {
    const down = way === 'down' || way === 'up', back = way === 'up' || way === 'left';
    if (this.typing && !this.settle()) return;
    if (this.keepSay) this.keepSay = false;
    else this.say = null;
    const r = this.range, many = rowsIn(r) * colsIn(r) > 1;
    if (many) { this.active = this.round(r, down, back); this.tell(); return; }
    const from = this.active;
    if (down) {
      const home = way === 'down' && this.tabbed !== null ? this.tabbed : from.col, to = this.next(from, way);
      this.active = { row: to.row, col: home };
      this.tabbed = null;
    } else {
      this.tabbed ??= from.col;
      this.active = this.unlocked(way as 'right' | 'left') ?? this.next(from, way);
    }
    this.block = single(this.active);
    this.tell();
  }
  private round(r: Range, down: boolean, back: boolean): Spot {
    const used = this.book.used(this.sheet), bottom = Math.min(r.bottom, Math.max(r.top, r.bottom === LAST_ROW ? (used?.bottom ?? 0) : r.bottom)), right = Math.min(r.right, Math.max(r.left, r.right === LAST_COL ? (used?.right ?? 0) : r.right));
    const high = bottom - r.top + 1, wide = right - r.left + 1, i = this.active.row - r.top, j = this.active.col - r.left, n = high * wide;
    for (let k = 1; k <= n; k++) {
      const at = ((down ? j * high + i : i * wide + j) + (back ? -k : k) + n * 2) % n, spot = down ? { row: r.top + (at % high), col: r.left + Math.floor(at / high) } : { row: r.top + Math.floor(at / wide), col: r.left + (at % wide) };
      if (!this.folded('rows', spot.row) && !this.folded('cols', spot.col)) return spot;
    }
    return this.active;
  }
  /** On a sheet with fixed cells, Tab goes to the next one that is to be filled in, as it does on a protected sheet in Excel. */
  private unlocked(way: 'right' | 'left'): Spot | null {
    const open = this.wanted.filter((r) => r.sheet === this.sheet);
    if (!open.length || !this.book.layout(this.sheet).locked?.length) return null;
    const onWanted = open.some((r) => r.row === this.active.row && r.col === this.active.col);
    if (!onWanted && !this.book.isLocked(this.at)) return null;
    const order = [...open].sort((a, b) => a.row - b.row || a.col - b.col), { row, col } = this.active, sign = way === 'right' ? 1 : -1;
    if (way === 'left') order.reverse();
    const to = order.find((r) => ((r.row - row || r.col - col) * sign) > 0) ?? order[0];
    return { row: to.row, col: to.col };
  }

  /** Puts another sheet on the screen, with the selection it had. A formula that is waiting for a reference goes along. */
  turnTo(sheet: string): void {
    const to = this.book.sheets().find((s) => s.toLowerCase() === sheet.toLowerCase());
    if (!to || to === this.sheet) return;
    this.places.set(this.sheet, { active: this.active, block: this.block });
    const was = this.places.get(to);
    this.sheet = to;
    this.place = this.book.sheets().indexOf(to);
    this.active = was?.active ?? { row: 0, col: 0 };
    this.block = was?.block ?? single(this.active);
    this.tabbed = null;
  }
  openSheet(sheet: string): void {
    if (this.typing && !isFormula(this.typing.text) && !this.settle()) return;
    if (this.typing && !this.points && !this.settle()) return;
    this.clearSay();
    this.turnTo(sheet);
    this.tell();
  }
  nextSheet(by: 1 | -1): void { const s = this.book.sheets(), to = s[s.indexOf(this.sheet) + by]; if (to) this.openSheet(to); }

  /** Goes to a cell or a block, on whichever sheet it is. */
  select(r: Range | Ref): void {
    if (this.typing && !this.settle()) return;
    if (!this.book.has(r.sheet)) return;
    this.turnTo(r.sheet);
    const b = 'row' in r ? rangeOf(r) : r;
    this.active = { row: b.top, col: b.left };
    this.block = { anchor: this.active, end: { row: b.bottom, col: b.right }, span: spanOf(b) };
    this.tabbed = null;
    this.clearSay();
    this.shown++;
    this.tell();
  }
  /** What was typed into the name box or the Go To window: an address, a range, or a name. */
  goTo(text: string): boolean {
    const to = this.find(text);
    if (!to) { this.say = `There is no cell or name called ${text.trim()} in this book.`; this.tell(); return false; }
    this.back = this.range;
    this.select(to);
    return true;
  }
  /** Reads an address or a name. Null when there is no such place. */
  find(text: string): Range | null {
    const s = text.trim().replace(/^=/, ''), names = this.book.names(), name = Object.keys(names).find((n) => n.toLowerCase() === s.toLowerCase());
    try { const r = readRange(name ? names[name] : s, this.sheet); return this.book.has(r.sheet) ? r : null; } catch { return null; }
  }
  /** Ctrl and a square bracket: to the cells a formula reads, or to the formulas that read this cell. */
  follow(way: 'from' | 'to'): void {
    const to = way === 'from' ? readsOf(this.book, this.at) : blocksOf(dependents(this.book, this.at));
    const first = to.find((r) => r.sheet === this.sheet) && way === 'to' ? to.filter((r) => r.sheet === this.sheet)[0] : to[0];
    if (!first) { this.say = way === 'from' ? 'This cell does not read any others.' : 'No formula reads this cell.'; this.tell(); return; }
    const from = this.range, rest = to.filter((r) => r !== first).map((r) => refText(r, first.sheet));
    this.select(first);
    this.back = from;
    if (rest.length) { this.say = `${way === 'from' ? 'It also reads' : 'It is also read by'} ${rest.slice(0, 4).join(', ')}${rest.length > 4 ? ` and ${rest.length - 4} more` : ''}.`; this.tell(); }
  }
  /** The next cell of the task that is still empty. */
  nextMissing(): void {
    if (this.typing && !this.settle()) return;
    const all = this.missing, i = all.findIndex((r) => sameRef(r, this.at)), later = i >= 0 ? all[(i + 1) % all.length] : (all.find((r) => r.sheet === this.sheet && (r.row > this.active.row || (r.row === this.active.row && r.col > this.active.col))) ?? all[0]);
    if (later) this.select(later);
  }

  // ------------------------------------------------------------------------------------------------ selecting

  /** Whole columns, whole rows, or the whole sheet. */
  whole(span: 'rows' | 'cols'): void {
    const t = this.typing;
    if (t && this.points) { this.pointAt({ ...(t.point?.block ?? single(this.sheet === t.at.sheet ? t.at : this.active)), span }); return; }
    if (t && !this.settle()) return;
    this.block = { ...this.block, span: this.block.span === 'cells' || this.block.span === span ? span : 'all' };
    this.tell();
  }
  /** Ctrl+A: first the block of filled cells around the active one, then everything. */
  all(): void {
    if (this.typing && !this.settle()) return;
    const region = regionOf(this.book, this.at), now = a1(this.range), one = region.top === region.bottom && region.left === region.right;
    this.block = one || a1(region) === now || this.block.span !== 'cells' ? { anchor: this.active, end: this.active, span: 'all' } : { anchor: { row: region.top, col: region.left }, end: { row: region.bottom, col: region.right }, span: 'cells' };
    this.tell();
  }
  region(): void {
    if (this.typing && !this.settle()) return;
    const r = regionOf(this.book, this.at);
    this.block = { anchor: { row: r.top, col: r.left }, end: { row: r.bottom, col: r.right }, span: 'cells' };
    this.tell();
  }
  /** Drags from one corner to another. The active cell is the first. */
  draw(block: Block): void { this.active = block.anchor; this.block = block; this.tabbed = null; this.clearSay(); this.tell(); }

  /**
   * A press on a cell. While a formula waits for a reference it writes the address. Otherwise what is being typed goes down and the cell is selected.
   * False when something that cannot be read keeps the person where they are.
   */
  press(at: Spot, extend = false): boolean {
    const t = this.typing;
    if (t && this.points) {
      const from = t.point && t.point.sheet === this.sheet ? t.point.block : null;
      this.pointAt(extend && from ? { ...from, end: at } : single(at));
      return true;
    }
    if (t && !this.settle()) return false;
    this.clearSay();
    this.tabbed = null;
    if (extend) this.block = { ...this.block, anchor: this.active, end: at };
    else { this.active = at; this.block = single(at); }
    this.tell();
    return true;
  }
  /** A press on the letter of a column or the number of a row. In a formula that waits for a reference it writes B:B or 3:3. */
  pressHead(axis: 'rows' | 'cols', i: number, extend = false): boolean {
    const at = axis === 'cols' ? { row: 0, col: i } : { row: i, col: 0 }, t = this.typing;
    if (t && this.points) { this.pointAt({ anchor: extend && t.point ? t.point.block.anchor : at, end: at, span: axis }); return true; }
    if (t && !this.settle()) return false;
    this.draw({ anchor: extend ? this.active : at, end: at, span: axis });
    return true;
  }
  /** The finger or the mouse goes on to another cell with the button down. */
  drag(to: Spot): void {
    const t = this.typing;
    if (t) { if (t.point) this.pointAt({ ...t.point.block, end: to }); return; }
    if (sameSpot(this.block.end, to)) return;
    this.block = { ...this.block, end: to };
    this.tell();
  }

  // ------------------------------------------------------------------------------------------------ typing

  /** Starts typing in the active cell: with what is in it, or with something new in its place. Says why when it cannot be changed. */
  begin(mode: Typing['mode'], text?: string, o: { bar?: boolean; caret?: number } = {}): boolean {
    const { at, book } = this, refused = this.still ? STILL : book.isLocked(at) ? `${a1(at)} is fixed and cannot be changed.` : /^\{=TABLE\(/.test(book.typed(at)) ? `${a1(at)} is worked out by a sensitivity table, so nothing can be typed into it.` : null;
    if (refused) { this.say = refused; this.keepSay = true; this.tell(); return false; }
    const was = book.typed(at), now = text ?? was, caret = o.caret ?? now.length;
    this.typing = { at, text: now, from: caret, to: caret, mode, point: null, trouble: null, was, pick: 0, quiet: text === undefined, bar: o.bar ?? false };
    this.clearSay();
    this.ribbon = null;
    this.endMode = false;
    this.ask = null;
    this.tell();
    return true;
  }
  /** The text is something else now, because somebody typed. In a cell that nobody was typing in, it starts a new entry. */
  input(text: string, from = text.length, to = from): void {
    const t = this.typing;
    if (!t) { if (text) this.begin('enter', text, { caret: from }); if (this.typing) Object.assign(this.typing, { from, to, quiet: false }); this.tell(); return; }
    Object.assign(t, { text, from, to, point: null, trouble: null, pick: 0, quiet: false });
    this.clearSay();
    this.tell();
  }
  /** The caret went somewhere else in the text. */
  caret(from: number, to = from): void {
    const t = this.typing;
    if (!t || (t.from === from && t.to === to)) return;
    // A press inside the text means they want to change it, so the arrows belong to the caret from here on.
    Object.assign(t, { from, to, point: null, mode: 'edit', quiet: true });
    this.tell();
  }
  /** What a text box does with a key by itself. The screen leaves these to the browser; the tests come through here. */
  textKey(key: string, o: { extend?: boolean; far?: boolean } = {}): void {
    const t = this.typing;
    if (!t) return;
    const { text, from, to } = t, none = from === to, put = (a: number, b: number, by = '') => this.input(splice(text, a, b, by), a + by.length);
    const head = t.head ?? to, go = (at: number) => { const i = Math.max(0, Math.min(text.length, at)), base = head === from ? to : from; if (o.extend) { this.caret(Math.min(base, i), Math.max(base, i)); t.head = i; } else { this.caret(i); t.head = undefined; } };
    if (key === 'Backspace') return none ? put(o.far ? wordEnd(text, from, -1) : Math.max(0, from - 1), from) : put(from, to);
    if (key === 'Delete') return none ? put(from, o.far ? text.length : Math.min(text.length, from + 1)) : put(from, to);
    if (key === 'Left') return go(!none && !o.extend ? from : o.far ? wordEnd(text, head, -1) : head - 1);
    if (key === 'Right') return go(!none && !o.extend ? to : o.far ? wordEnd(text, head, 1) : head + 1);
    if (key === 'Home') return go(0);
    if (key === 'End') return go(text.length);
    if (key === 'All') { this.caret(0, text.length); return; }
    if (key.length === 1 || key === '\n') put(from, to, key);
  }

  /** F2: from a cell into its text and, while typing, between moving the caret and pointing at cells. */
  editing(): void {
    const t = this.typing;
    if (!t) { this.begin('edit'); return; }
    t.mode = t.point || t.mode === 'enter' ? 'edit' : 'enter';
    t.point = null;
    this.tell();
  }
  /** Writes a block's address where the formula is waiting for it, in place of the one that is being moved. */
  private pointAt(block: Block): void {
    const t = this.typing!, from = t.point?.from ?? t.from, to = t.point?.to ?? t.to, by = refText(blockRange(this.sheet, block), t.at.sheet);
    Object.assign(t, { text: splice(t.text, from, to, by), from: from + by.length, to: from + by.length, point: { from, to: from + by.length, sheet: this.sheet, block }, trouble: null, quiet: true });
    this.tell();
  }
  /** F4: holds the reference at the caret still with dollar signs, one kind after another. */
  turn(): void {
    const t = this.typing, next = t && dollars(t);
    if (!t || !next) return;
    const grew = next.text.length - t.text.length;
    Object.assign(t, next, t.point && { point: { ...t.point, to: t.point.to + grew } });
    this.tell();
  }
  /** Takes one of the suggestions. */
  accept(i = this.typing?.pick ?? 0): void {
    const t = this.typing, o = this.offered, s = o?.list[i];
    if (!t || !o || !s) return;
    const next = taken(t, o, s);
    this.input(next.text, next.from);
  }
  /** Up and Down in the list of suggestions. */
  choose(by: 1 | -1): void { const t = this.typing, n = Math.min(this.offered?.list.length ?? 0, OFFERS); if (t && n) { t.pick = (t.pick + by + n) % n; this.tell(); } }

  /** Puts down what is being typed, as Enter would, and stays where it is. False when it cannot be read: then it stays in the cell with a sentence about why. */
  settle(): boolean {
    const t = this.typing;
    if (!t) return true;
    const text = closed(t.text);
    if (text !== t.was) {
      const trouble = this.put(t.at, text, 'Type');
      if (trouble) {
        const atEnd = trouble.say.startsWith('The formula stops after the ');
        Object.assign(t, { trouble, mode: 'edit', point: null, quiet: true, from: atEnd ? t.text.length : trouble.from, to: atEnd ? t.text.length : Math.min(trouble.to, t.text.length) });
        this.turnTo(t.at.sheet); this.tell(); return false;
      }
    }
    this.finish(t);
    return true;
  }
  /** Types one cell. Brings back what is wrong with a formula that cannot be read. */
  private put(at: Ref, text: string, label: string): Trouble | null {
    const found: { trouble: Trouble | null } = { trouble: null };
    this.edit(label, (e) => { found.trouble = e.type(at, text); });
    return found.trouble;
  }
  private finish(t: Typing): void { this.typing = null; if (this.sheet !== t.at.sheet) this.turnTo(t.at.sheet); this.tell(); }
  /** Puts right what cannot be read, when there is only one way to do it. */
  repair(): void { const t = this.typing; if (t?.trouble?.fix) this.input(t.trouble.fix); }
  /** Esc: sends the suggestions away, then throws away what is being typed, or else the dashed line around what was copied. */
  cancel(): void {
    const t = this.typing;
    if (t && this.offered) { t.quiet = true; this.tell(); return; }
    if (t) this.finish(t);
    else { this.copied = null; this.clearSay(); this.tell(); }
  }
  /** Ctrl+Enter: what is being typed goes into every selected cell, with its references moving along. */
  fillSelection(): void {
    const t = this.typing;
    if (!t) return;
    const cells = this.cells();
    if (!cells || !this.settle()) return;
    const isOne = cells.length === 1, first = t.at, made = this.book.formula(first);
    if (isOne) return;
    this.edit('Fill', (e) => {
      const clip = this.book.clip(rangeOf(first));
      for (const r of cells) if (!sameRef(r, first)) { if (made) e.paste(clip, r, 'formulas'); else e.type(r, closed(t.text)); }
      // In order and after all are in, so that one that reads the cell above finds its format.
      e.borrowFormat(cells);
    });
    this.tell();
  }

  // ------------------------------------------------------------------------------------------------ changing cells

  /** Everything that changes the book goes through here, so that a refusal is always said and a sheet that is only for reading stays as it is. */
  edit(label: string, work: (e: Editor) => void): Change | null {
    if (this.still) { this.say = STILL; this.keepSay = true; this.tell(); return null; }
    this.clearSay();
    const change = this.book.edit(label, work);
    if (change.refused) { this.say = change.refused.replace(/ fixed for the test\b/, ' fixed'); this.keepSay = true; this.tell(); return null; }
    return change;
  }
  /** Does something now, and keeps it for F4. */
  private repeatable(work: () => void): void { this.again = work; work(); }
  repeat(): void { if (this.again) this.again(); else { this.say = 'There is nothing to repeat yet.'; this.tell(); } }

  /** The selected cells one by one. Whole rows and columns stop where the sheet does. Null, with a sentence, when there are too many. */
  private cells(): Ref[] | null {
    const r = this.range, used = this.book.used(this.sheet), bottom = r.bottom === LAST_ROW ? Math.max(r.top, used?.bottom ?? 0) : r.bottom, right = r.right === LAST_COL ? Math.max(r.left, used?.right ?? 0) : r.right;
    if ((bottom - r.top + 1) * (right - r.left + 1) > MOST) { this.say = 'That is a very large block. Select fewer cells.'; this.tell(); return null; }
    const out: Ref[] = [];
    for (let row = r.top; row <= bottom; row++) for (let col = r.left; col <= right; col++) out.push({ sheet: r.sheet, row, col });
    return out;
  }
  clear(what: 'contents' | 'looks' | 'all' = 'contents'): void { this.edit('Clear', (e) => e.clear(this.range, what)); }
  style(look: Partial<Look>, label = 'Format'): void { this.repeatable(() => this.edit(label, (e) => e.style(this.range, look))); }
  /** Bold and its kind: off when the active cell has it, on when it does not. */
  toggle(key: 'bold' | 'italic' | 'underline'): void { const on = !this.book.look(this.at)[key]; this.style({ [key]: on || undefined }, key === 'bold' ? 'Bold' : key === 'italic' ? 'Italic' : 'Underline'); }
  /** One decimal more or fewer, in whatever format each cell has. */
  decimals(by: 1 | -1): void {
    this.repeatable(() => {
      const cells = this.cells();
      if (cells) this.edit(by > 0 ? 'More decimals' : 'Fewer decimals', (e) => {
        for (const r of cells) { const num = this.book.look(r).num, next = withDecimals(num, by, this.book.text(r)); if (next !== num) e.style(rangeOf(r), { num: next }); }
      });
    });
  }
  /** A line above, or below, the whole selection. */
  line(side: 'top' | 'bottom', kind: 'thin' | 'double' | undefined): void {
    this.repeatable(() => { const r = this.range; this.edit(side === 'top' ? 'Line above' : 'Line below', (e) => e.style(side === 'top' ? { ...r, bottom: r.top } : { ...r, top: r.bottom }, { [side]: kind })); });
  }
  totalLines(): void { this.repeatable(() => { const r = this.range; this.edit('Total lines', (e) => { e.style({ ...r, bottom: r.top }, { top: 'thin' }); e.style({ ...r, top: r.bottom }, { bottom: 'double' }); }); }); }
  indent(by: 1 | -1): void { const now = this.book.look(this.at).indent ?? 0, next = Math.max(0, Math.min(3, now + by)); this.style({ indent: next ? (next as 1 | 2 | 3) : undefined }, 'Indent'); }

  undo(): void { this.travelTime('undo'); }
  redo(): void { this.travelTime('redo'); }
  private travelTime(way: 'undo' | 'redo'): void {
    if (this.typing && (this.typing.text !== this.typing.was || !this.settle())) return;
    if (this.still) { this.say = STILL; this.tell(); return; }
    const change = this.book[way]();
    this.say = change ? null : way === 'undo' ? 'There is nothing to undo.' : 'There is nothing to redo.';
    // Shows where it happened when that is on another sheet.
    if (change?.cells.length && !change.cells.some((c) => c.sheet === this.sheet)) this.turnTo(change.cells[0].sheet);
    this.tell();
  }

  /** Alt and =: writes a SUM of the numbers above, or of those to the left, and waits for Enter. With a block selected it adds up each column at once. */
  sum(): void {
    if (this.typing) return;
    const r = this.range;
    if (r.top === r.bottom && r.left === r.right) {
      const found = sumFor(this.book, this.at), ref = found ? refText(found, this.sheet) : '';
      if (!this.begin('enter', `=SUM(${ref})`, { caret: 5 + ref.length })) return;
      if (found) this.typing!.point = { from: 5, to: 5 + ref.length, sheet: this.sheet, block: { anchor: { row: found.top, col: found.left }, end: { row: found.bottom, col: found.right }, span: 'cells' }, guess: true };
      this.typing!.quiet = true;
      this.tell();
      return;
    }
    const cells = this.cells();
    if (!cells) return;
    const empty = (at: Ref) => this.book.typed(at) === '', last = cells.filter((c) => c.row === r.bottom), under = r.top < r.bottom && last.every(empty), blank = cells.every(empty);
    const row = under || r.bottom === LAST_ROW ? r.bottom : r.bottom + 1;
    this.edit('Sum', (e) => {
      const totals: Ref[] = [], total = (at: Ref, of: Range) => { e.set(at, `=SUM(${a1(of)})`); totals.push(at); };
      if (blank) for (const at of cells) { const s = sumFor(this.book, at); if (s) total(at, s); }
      else for (const { col } of last) { const at = { sheet: this.sheet, row, col }; if (empty(at)) total(at, { sheet: this.sheet, top: r.top, bottom: row - 1, left: col, right: col }); }
      e.borrowFormat(totals);
    });
    this.tell();
  }
  /** Ctrl+D and Ctrl+R: the first row or column of the selection goes into the rest. With a single one selected, it comes from the cell next to it. */
  fill(way: 'down' | 'right'): void {
    const r = this.range, down = way === 'down', one = down ? r.top === r.bottom : r.left === r.right;
    if (one && (down ? r.top : r.left) === 0) return;
    const from = down ? { ...r, top: one ? r.top - 1 : r.top, bottom: one ? r.top - 1 : r.top } : { ...r, left: one ? r.left - 1 : r.left, right: one ? r.left - 1 : r.left };
    this.edit(down ? 'Fill down' : 'Fill right', (e) => e.fill(from, r, 'copy'));
  }
  /** The corner of the selection was dragged to here. */
  fillTo(to: Range, series: boolean): void {
    const from = this.range;
    if (a1(from) === a1(to) || !this.edit('Fill', (e) => e.fill(from, to, series ? 'series' : 'auto'))) return;
    this.block = { anchor: { row: to.top, col: to.left }, end: { row: to.bottom, col: to.right }, span: spanOf(to) };
    this.active = { row: from.top, col: from.left };
    this.tell();
  }
  /** A double press on the corner: fills down as far as the column next to it goes. */
  fillAlong(): void {
    const r = this.range, last = [r.left - 1, r.right + 1].map((col) => { let row = r.bottom; while (col >= 0 && row < LAST_ROW && this.book.typed({ sheet: r.sheet, row: row + 1, col }) !== '') row++; return row; }), bottom = Math.max(...last);
    if (bottom > r.bottom) this.fillTo({ ...r, bottom }, false);
  }
  /** Ctrl and a semicolon: today, ready for Enter. */
  today(): void { const d = new Date(now()), text = `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`; if (this.typing) this.input(splice(this.typing.text, this.typing.from, this.typing.to, text), this.typing.from + text.length); else this.begin('enter', text); }

  // ------------------------------------------------------------------------------------------------ copying

  /** Marks the selection as copied, or cut, and hands over what goes on the clipboard for other programs. */
  copy(cut = false): { text: string; html: string } | null {
    if (this.typing) return null;
    if (cut && this.still) { this.say = STILL; this.tell(); return null; }
    const { range } = this, text = copyText(this.book, range);
    this.copied = { range, cut, clip: this.book.clip(range), text };
    this.say = null;
    this.tell();
    return { text, html: copyHtml(this.book, range) };
  }
  /** Whether text on the clipboard is what was copied here, so that formulas and looks can come along. */
  isOwn(text: string): boolean { const same = (s: string) => s.replace(/\r\n/g, '\n').replace(/\n$/, ''); return !!this.copied && same(this.copied.text) === same(text); }
  /** Pastes what was copied here. */
  paste(how: PasteHow = 'all'): void {
    const c = this.copied;
    if (!c) { this.say = 'Copy something first.'; this.tell(); return; }
    if (c.cut && how !== 'all') { this.say = 'What was cut can only be pasted whole.'; this.tell(); return; }
    this.pasting = true;
    try {
      const to: { range: Range | null } = { range: null };
      const done = this.edit(c.cut ? 'Move' : 'Paste', (e) => {
        if (c.cut) { e.move(c.range, this.corner()); to.range = { sheet: this.sheet, top: this.range.top, left: this.range.left, bottom: this.range.top + rowsIn(c.clip.from) - 1, right: this.range.left + colsIn(c.clip.from) - 1 }; }
        else to.range = e.paste(c.clip, a1(this.range) === a1(rangeOf(this.at)) ? this.at : this.range, how);
      });
      if (!done || !to.range) return;
      this.land(to.range);
      if (c.cut) this.copied = null;
    } finally { this.pasting = false; }
    this.tell();
  }
  /** Pastes text from another program, each cell as if it had been typed. */
  pasteOutside(text: string): void {
    if (!text) return;
    const to: { range: Range | null } = { range: null };
    if (this.edit('Paste', (e) => { to.range = pasteText(e, text, this.corner()); }) && to.range) { this.land(to.range); this.tell(); }
  }
  private corner(): Ref { const { sheet, top, left } = this.range; return { sheet, row: top, col: left }; }
  private land(r: Range): void { this.active = { row: r.top, col: r.left }; this.block = { anchor: this.active, end: { row: r.bottom, col: r.right }, span: spanOf(r) }; }
  /** Enter while the dashed line is there: pastes once, and that is the end of it. */
  pasteOnce(): void { this.paste(); this.copied = null; this.tell(); }

  // ------------------------------------------------------------------------------------------------ rows, columns and sheets

  insert(axis: 'rows' | 'cols'): void {
    this.repeatable(() => { const { top, bottom, left, right, sheet } = this.range; this.edit(axis === 'rows' ? 'Insert rows' : 'Insert columns', (e) => { if (axis === 'rows') e.insertRows(sheet, top, bottom === LAST_ROW ? 1 : bottom - top + 1); else e.insertCols(sheet, left, right === LAST_COL ? 1 : right - left + 1); }); });
  }
  remove(axis: 'rows' | 'cols'): void {
    const { top, bottom, left, right, sheet, } = this.range, u = this.book.used(sheet);
    this.edit(axis === 'rows' ? 'Delete rows' : 'Delete columns', (e) => { if (axis === 'rows') e.deleteRows(sheet, top, Math.min(bottom, Math.max(top, u?.bottom ?? 0)) - top + 1); else e.deleteCols(sheet, left, Math.min(right, Math.max(left, u?.right ?? 0)) - left + 1); });
  }
  group(axis: 'rows' | 'cols', on: boolean): void {
    const { top, bottom, left, right, sheet } = this.range, [from, to] = axis === 'rows' ? [top, bottom] : [left, right];
    this.edit(on ? 'Group' : 'Ungroup', (e) => (on ? e.group(sheet, axis, from, to) : e.ungroup(sheet, axis, from, to)));
  }
  /** Folds away the group the active cell is in, or the one right before it, where its total sits. Opens the same way. */
  fold(closed: boolean): void {
    const g = this.book.layout(this.sheet).groups, { row, col } = this.active;
    for (const [axis, i] of [['rows', row], ['cols', col]] as const) {
      const near = (g?.[axis] ?? []).filter(([from, to, shut]) => !!shut !== closed && i >= from && i <= to + 1).sort((a, b) => a[1] - a[0] - (b[1] - b[0]))[0];
      if (!near) continue;
      this.edit(closed ? 'Fold away' : 'Open', (e) => e.fold(this.sheet, axis, near[0], near[1], closed));
      if (closed && i <= near[1]) this.press(axis === 'rows' ? { row: near[1] + 1, col } : { row, col: near[1] + 1 });
      return;
    }
    this.say = closed ? 'There is no open group here.' : 'There is no closed group here.';
    this.tell();
  }
  /** Makes columns just wide enough for what is in them: the selected cells or, for a whole column, all of it. */
  fit(cols?: { from: number; to: number }): void {
    const r = this.range, from = cols?.from ?? r.left, to = Math.min(cols?.to ?? r.right, Math.max(from, this.book.used(this.sheet)?.right ?? from)), whole = !!cols || r.top === r.bottom || r.bottom === LAST_ROW;
    const widths = new Map<number, number>();
    for (const c of this.book.cells(this.sheet)) {
      if (c.at.col < from || c.at.col > to || (!whole && (c.at.row < r.top || c.at.row > r.bottom))) continue;
      const text = this.showsFormulas ? this.book.typed(c.at) : this.book.text(c.at).trimEnd(), number = typeof c.value === 'number';
      // A heading that runs over empty cells would make its column far too wide, so with several cells to go by the first row on its own does not count.
      widths.set(c.at.col, Math.max(widths.get(c.at.col) ?? 0, number ? text.length : this.measure(text, !!c.look.bold) + (c.look.indent ?? 0) * 1.4));
    }
    if (!widths.size) return;
    this.edit('Fit the column', (e) => { for (const [col, chars] of widths) e.width(this.sheet, col, col, Math.min(255, Math.round((Math.ceil(chars * 10) / 10 + 0.71) * 100) / 100)); });
  }
  width(from: number, to: number, chars: number | null): void { this.edit('Column width', (e) => e.width(this.sheet, from, Math.min(to, from + 500), chars)); }
  /** Keeps what is above and to the left of the active cell in place, or lets go again. */
  freezeAt(where: 'here' | 'top' | 'left'): void {
    const now = this.book.layout(this.sheet).freeze, spot = where === 'top' ? { row: 1, col: 0 } : where === 'left' ? { row: 0, col: 1 } : this.active;
    if (!now && !spot.row && !spot.col) { this.say = 'Select the cell below and to the right of what should stay in place, such as B2.'; this.tell(); return; }
    this.edit(now ? 'Let the panes go' : 'Freeze panes', (e) => e.freeze(this.sheet, now ? null : spot));
  }
  addSheet(): void { let name = ''; if (this.edit('New sheet', (e) => { name = e.addSheet(undefined, this.book.sheets().indexOf(this.sheet) + 1); })) { this.turnTo(name); this.tell(); } }
  renameSheet(name: string, sheet = this.sheet): void { const mine = sheet === this.sheet, place = this.book.sheets().indexOf(sheet); this.place = mine ? place : this.place; if (this.edit('Rename sheet', (e) => e.renameSheet(sheet, name)) && mine) { this.sheet = name; this.tell(); } }
  removeSheet(sheet = this.sheet): void { this.edit('Delete sheet', (e) => e.removeSheet(sheet)); }
  /** Gives the selection a name, to use in formulas. */
  nameIt(name: string): boolean {
    const r = this.range, end = r.top !== r.bottom || r.left !== r.right ? `:$${colName(r.right)}$${r.bottom + 1}` : '';
    return !!this.edit('Name', (e) => e.name(name.trim(), `${quoteSheet(r.sheet)}!$${colName(r.left)}$${r.top + 1}${end}`));
  }
  note(text: string | null): void { this.edit('Note', (e) => e.note(this.at, text)); }

  // ------------------------------------------------------------------------------------------------ checking

  toggleFormulas(): void { if (!this.formulas.delete(this.sheet)) this.formulas.add(this.sheet); this.tell(); }
  toggleLines(): void { if (!this.bare.delete(this.sheet)) this.bare.add(this.sheet); this.tell(); }
  /** Draws arrows from what the active cell reads, or to what reads it. */
  trace(way: 'from' | 'to'): void {
    const at = this.at, blocks = way === 'from' ? readsOf(this.book, at) : blocksOf(dependents(this.book, at));
    if (!blocks.length) this.say = way === 'from' ? 'This cell does not read any others.' : 'No formula reads this cell.';
    else {
      const away = blocks.filter((b) => b.sheet !== this.sheet).map((b) => a1(b, { sheet: true }));
      this.traces = [...this.traces.filter((t) => !(t.way === way && sameRef(t.at, at))), { at, way, blocks }];
      this.say = away.length ? `${way === 'from' ? 'On other sheets it reads' : 'On other sheets it is read by'} ${away.slice(0, 4).join(', ')}.` : null;
    }
    this.tell();
  }
  untrace(): void { this.traces = []; this.tell(); }
  recalculate(): void { this.book.restart(); this.tell(); }

  // ------------------------------------------------------------------------------------------------ windows

  open(name: WindowName): void { if (this.typing && !this.settle()) return; this.ask = { kind: 'window', name }; this.tell(); }
  offer(title: string, options: readonly Option[], pick = 0): void { this.ask = { kind: 'letters', title, options, pick }; this.say = null; this.tell(); }
  /** Does what is chosen in the short list, and closes it. */
  choice(i?: number, by: Told['by'] = 'keys'): void {
    const a = this.ask;
    if (a?.kind !== 'letters') return;
    const o = a.options[i ?? a.pick];
    this.ask = null;
    o.run(this);
    this.tell();
    this.told(o.id, by);
  }
  shut(): void { this.ask = null; this.tell(); }
}

/** How many suggestions are shown at once. */
export const OFFERS = 7;
export const sameSpot = (a: Spot, b: Spot): boolean => a.row === b.row && a.col === b.col;

/** Single cells as blocks: runs along a row, and the same run in the rows below, become one. */
export function blocksOf(cells: readonly Ref[]): Range[] {
  const out: Range[] = [];
  for (const c of [...cells].sort((a, b) => (a.sheet < b.sheet ? -1 : a.sheet > b.sheet ? 1 : a.row - b.row || a.col - b.col))) {
    const side = out.find((r) => r.sheet === c.sheet && r.top === c.row && r.bottom === c.row && r.right === c.col - 1);
    if (side) side.right = c.col; else out.push(rangeOf(c));
  }
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; ) {
    const a = out[i], b = out[j];
    if (a.sheet === b.sheet && a.left === b.left && a.right === b.right && b.top === a.bottom + 1) { a.bottom = b.bottom; out.splice(j, 1); } else j++;
  }
  return out;
}
export const holdsSpot = (r: Range, sheet: string, s: Spot): boolean => within(r, { sheet, ...s });
