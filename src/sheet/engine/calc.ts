/**
 * Works a book out. Only what depends on a change is done again, each cell after the ones it reads. Loops are found by going round them, as Excel does:
 * a formula that could read itself but does not, as in IF(switch=0,0,...), is not a loop.
 */
import { compile, compileOperand, reads } from './compile';
import type { Formula, Node } from './formula';
import type { Place } from './functions/define';
import { Links } from './links';
import { Area, type Operand } from './operand';
import { Cell, DONE, LENT, STALE, STUCK, WAITING, type Sheet, type Table } from './store';
import type { BookData, Value } from './types';
import { CIRC, isErr, sameValue } from './values';

/** What a book is made of, shared between the parts that work on it. */
export interface World {
  sheets: Sheet[];
  /** By name in small letters. A name that cannot be read has no tree and gives #NAME?. */
  names: Map<string, { name: string; text: string; tree: Node | null }>;
  iterate: NonNullable<BookData['iterate']> | null;
}

/** Cells that read each other in a ring, each one reading the next and the last one reading the first. */
export interface Ring {
  cells: Cell[];
  /** Whether the numbers came to rest. Always false when loops are not allowed. */
  settled: boolean;
}

/** Which cell of a sheet, whether or not there is anything in it. */
export interface Spot { sheet: Sheet; row: number; col: number }

/** Everything that can be reached from some cells by following `next`. */
function reach(from: Iterable<Cell>, next: (cell: Cell, see: (c: Cell) => void) => void): Set<Cell> {
  const found = new Set<Cell>(), left = [...from];
  for (let c = left.pop(); c; c = left.pop()) next(c, (d) => { if (!found.has(d)) { found.add(d); left.push(d); } });
  return found;
}
/** Every cell a formula mentions that holds something. */
export function eachRead(cell: Pick<Cell, 'reads'>, see: (c: Cell) => void): void {
  for (const a of cell.reads) {
    const { columns } = a.sheet, right = Math.min(a.right, columns.length - 1);
    for (let col = a.left; col <= right; col++) {
      const column = columns[col];
      if (!column) continue;
      const bottom = Math.min(a.bottom, column.length - 1);
      for (let row = a.top; row <= bottom; row++) { const c = column[row]; if (c) see(c); }
    }
  }
}
const distance = (a: Value, b: Value): number => (sameValue(a, b) ? 0 : typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) : typeof (a ?? 0) === 'number' && typeof (b ?? 0) === 'number' ? Math.abs(((a as number) ?? 0) - ((b as number) ?? 0)) : Infinity);
const byTurn = (a: Cell, b: Cell): number => a.turn - b.turn;

/** Where a formula sits. */
class Here implements Place {
  constructor(private readonly calc: Calc, private readonly world: World, readonly sheet: Sheet, readonly row: number, readonly col: number) {}
  sheetNamed(name: string): Sheet | undefined { return this.calc.sheetNamed(name); }
  named(name: string): Node | undefined { return this.world.names.get(name.toLowerCase())?.tree ?? undefined; }
  follow(name: string): Operand | undefined { const tree = this.named(name); return tree && compileOperand(tree, this)(); }
}

export class Calc {
  private links = new Links();
  private stale: Cell[] = [];
  /** Formulas that have to be worked out after every change. */
  private readonly restless = new Set<Cell>();
  private turn = 0;
  rings: Ring[] = [];

  constructor(private readonly world: World) {}

  sheetNamed(name: string): Sheet | undefined {
    const key = name.toLowerCase();
    return this.world.sheets.find((s) => s.name.toLowerCase() === key);
  }
  placeOf(cell: Spot): Place { return new Here(this, this.world, cell.sheet, cell.row, cell.col); }

  /** Calls `see` with every formula and table answer that reads a cell. */
  readers(at: Spot, see: (c: Cell) => void): void { this.links.readers(at.sheet, at.row, at.col, see); }

  // ------------------------------------------------------------------------------------------ what has to be worked out

  /** A cell has a new formula or value. */
  touch(cell: Cell): void {
    this.enter(cell);
    if (cell.formula || cell.table) this.mark(cell);
    else { cell.state = DONE; cell.value = cell.typed; }
    this.spread(cell);
  }
  /** A cell is no longer there. */
  forget(cell: Cell): void {
    cell.version++;
    cell.state = DONE;
    this.restless.delete(cell);
    this.unring(cell);
    this.spread(cell);
  }
  private unring(cell: Cell): void { if (this.rings.length) this.rings = this.rings.filter((r) => !r.cells.includes(cell)); }
  /** Reads every formula again and works everything out. For changes that touch the whole book: a sheet, a name, rows put in. */
  reset(): void {
    this.links = new Links();
    this.restless.clear();
    this.rings = [];
    this.stale = [];
    for (const sheet of this.world.sheets) for (const cell of sheet) {
      this.enter(cell);
      cell.state = DONE;
      if (cell.formula || cell.table) this.mark(cell);
      else cell.value = cell.typed;
    }
  }
  /** Works everything out as if the book had just been opened. The way out for a loop that is stuck on an error. */
  restart(): void {
    this.reset();
    for (const cell of this.stale) cell.value = null;
  }

  private enter(cell: Cell): void {
    cell.version++;
    cell.run = null;
    cell.waits = null;
    this.restless.delete(cell);
    this.unring(cell);
    cell.reads = cell.formula ? reads(cell.formula.tree, this.placeOf(cell)) : cell.table ? tableReads(cell, cell.table) : [];
    this.links.add(cell, cell.reads);
    if (cell.formula?.volatile) this.restless.add(cell);
  }
  private mark(cell: Cell): void {
    if (cell.state !== DONE) return;
    cell.before = cell.value;
    cell.state = STALE;
    this.stale.push(cell);
  }
  private spread(from: Spot): void {
    const left: Spot[] = [from];
    // A sensitivity table is worked out as one piece, as in Excel. Doing only some of its answers would miss that it feeds itself through another.
    for (let at = left.pop(); at; at = left.pop()) this.readers(at, (c) => { for (const d of c.state !== DONE ? [] : c.table ? interior(c.table) : [c]) if (d.state === DONE) { this.mark(d); left.push(d); } });
  }

  /** Works out whatever has gone stale. Brings back the cells that came to something else. */
  run(): Cell[] {
    for (const c of this.restless) if (c.state === DONE) { this.mark(c); this.spread(c); }
    const { stale } = this;
    if (!stale.length) return stale;
    this.stale = [];
    this.rings = this.rings.filter((r) => r.cells.every((c) => c.state === DONE));
    this.work(stale, this.rings);
    return stale.filter((c) => !sameValue(c.before, c.value));
  }

  // ------------------------------------------------------------------------------------------ working it out

  private work(stale: readonly Cell[], rings: Ring[]): void {
    const tables = new Set<Table>();
    for (const c of stale) if (c.table && c.state !== DONE) tables.add(c.table);
    const others = tables.size ? stale.filter((c) => !c.table) : stale;
    for (;;) {
      const lent: Cell[] = [], found: Ring[] = [];
      for (const c of others) if (c.state !== DONE) this.settle(c, lent, found);
      if (lent.length) this.repeat(lent, found, new Set(stale));
      rings.push(...found);
      if (!tables.size) return;
      // Tables come last, once the cells they start from are known. One that waits for itself, straight or through another, is a loop.
      const ready = [...tables].find((t) => sources(t).every((c) => c.state === DONE));
      for (const t of ready ? [ready] : tables) {
        const answers = interior(t).filter((c) => c.state !== DONE);
        if (ready) this.fill(t, answers);
        else { for (const c of answers) c.value = CIRC; rings.push({ cells: answers.slice(0, 1), settled: false }); }
        for (const c of answers) { c.state = DONE; c.turn = ++this.turn; }
        tables.delete(t);
      }
    }
  }

  /** Works out one cell and everything it needs, without going deeper into the call stack however long the chain is. */
  private settle(start: Cell, lent: Cell[], rings: Ring[]): void {
    const stack = [start];
    for (let cell = stack[0]; cell; cell = stack[stack.length - 1]) {
      if (cell.state === DONE) { stack.pop(); continue; }
      if (cell.state === STALE) {
        cell.state = WAITING;
        const before = stack.length;
        eachRead(cell, (c) => { if (c.state === STALE && !c.table) stack.push(c); });
        if (stack.length > before) continue;
      }
      const need = this.attempt(cell);
      if (!need) { stack.pop(); continue; }
      cell.state = STUCK;
      cell.waits = need;
      // What it needs may itself be stuck on another. Follow the line: when it comes back here, this is a loop.
      let last = cell, next = need;
      while (next.state === STUCK && next !== cell) { last = next; next = next.waits!; }
      if (next === cell) this.close(cell, lent, rings);
      else if (next.state <= LENT) stack.push(last);
      else if (next.state === STALE && !next.table) stack.push(next);
      // It is further down the stack, or an answer of a table. This one gets another turn after it.
      else stack.pop();
    }
  }

  /** A loop has been found. It gets an error, or one of its cells lends its old value so that the others can start. */
  private close(cell: Cell, lent: Cell[], rings: Ring[]): void {
    const cells = [cell];
    for (let c = cell.waits!; c !== cell; c = c.waits!) cells.push(c);
    rings.push({ cells, settled: false });
    if (!this.world.iterate) {
      for (const c of cells) { c.value = CIRC; c.state = DONE; c.turn = ++this.turn; }
      return;
    }
    // Excel goes through a sheet from the top left, so the first cell of the loop reads the old value of the one it needs.
    const order = (c: Cell) => [this.world.sheets.indexOf(c.sheet), c.row, c.col];
    const first = cells.reduce((a, b) => { const p = order(a), q = order(b), i = p.findIndex((x, k) => x !== q[k]); return i < 0 || p[i] < q[i] ? a : b; }), giver = first.waits!;
    // A formula that has not been worked out yet counts as 0, as in Excel. With an empty cell instead, AVERAGE would start the loop off on an error it never gets rid of.
    if (giver.value === null || (isErr(giver.value) && giver.value.err === '#CIRC!')) giver.value = 0;
    giver.state = LENT;
    lent.push(giver);
    for (const c of cells) if (c.state === STUCK) c.state = STALE;
  }

  /** Works a cell out. When it needs one that is not ready, brings that one back. */
  private attempt(cell: Cell): Cell | null {
    try {
      cell.value = (cell.run ??= compile(cell.formula!.tree, this.placeOf(cell)))();
    } catch (need) {
      if (need instanceof Cell) return need;
      throw need;
    }
    cell.state = DONE;
    cell.waits = null;
    cell.turn = ++this.turn;
    return null;
  }

  /** Goes round the loops again and again until nothing moves by as much as the book allows, or for as many rounds as it allows. */
  private repeat(lent: Cell[], rings: Ring[], here: ReadonlySet<Cell>): void {
    const { max, change } = this.world.iterate!, named = rings.flatMap((r) => r.cells);
    const after = reach([...lent, ...named], (c, see) => this.readers(c, (d) => { if (here.has(d)) see(d); })), before = reach([...lent, ...named], (c, see) => eachRead(c, (d) => { if (after.has(d)) see(d); }));
    const round = [...new Set([...before, ...named])].filter((c) => c.state === DONE && c.formula).sort(byTurn), inRound = new Set(round);
    let moved = Math.max(...round.map((c) => distance(c.before, c.value)));
    for (let pass = 1; pass < max && moved > 0 && moved >= change; pass++) {
      moved = 0;
      for (const c of round) { const old = c.value; this.attempt(c); moved = Math.max(moved, distance(old, c.value)); }
    }
    for (const r of rings) r.settled = moved === 0 || moved < change;
    for (const c of [...after].filter((d) => !inRound.has(d) && d.state === DONE && d.formula).sort(byTurn)) this.attempt(c);
  }

  // ------------------------------------------------------------------------------------------ what if

  /**
   * What some cells would come to if others held something else. Everything is put back afterwards, so the book is not disturbed.
   * Call the function it gives back once for each set of values. Every set starts from the book as it stands.
   */
  trial(inputs: readonly Spot[], results: readonly Spot[]): (values: readonly Value[]) => Value[] {
    const made = inputs.filter((s) => !s.sheet.at(s.row, s.col)), cells = inputs.map((s) => s.sheet.make(s.row, s.col)), given = new Set(cells);
    const upstream = reach(results.flatMap((s) => s.sheet.at(s.row, s.col) ?? []), eachRead);
    for (const s of results) { const c = s.sheet.at(s.row, s.col); if (c) upstream.add(c); }
    // What OFFSET and INDIRECT read cannot be told from the formula. With one of them in the way, everything downstream is worked out.
    const loose = [...this.restless].filter((c) => upstream.has(c)), after = reach([...cells, ...loose], (c, see) => this.readers(c, see));
    const moving = [...new Set([...after, ...loose])].filter((c) => c.formula && !given.has(c) && (loose.length || upstream.has(c)));
    for (const s of made) s.sheet.drop(s.row, s.col);
    return (values) => {
      for (const c of made) (c.sheet.columns[c.col] ??= [])[c.row] = cells[inputs.indexOf(c)];
      const kept = [...moving, ...cells].map(({ value, state, waits, before, turn }) => ({ value, state, waits, before, turn }));
      try {
        cells.forEach((c, i) => { c.value = values[i]; c.state = DONE; });
        for (const c of moving) { c.before = c.value; c.state = STALE; }
        this.work(moving, []);
        return results.map((s) => { const c = s.sheet.at(s.row, s.col); return !c ? null : c.state === DONE ? c.value : CIRC; });
      } finally {
        [...moving, ...cells].forEach((c, i) => Object.assign(c, kept[i]));
        for (const s of made) s.sheet.drop(s.row, s.col);
      }
    };
  }

  /** What a formula would come to in a cell. The cell keeps what it has, and so does everything that reads it. */
  probe(at: Spot, formula: Formula): Value {
    const made = !at.sheet.at(at.row, at.col), cell = at.sheet.make(at.row, at.col), after = [...reach([cell], (c, see) => this.readers(c, see))].filter((c) => c !== cell && c.formula), all = [cell, ...after];
    const kept = all.map(({ value, state, waits, before, turn, formula, reads, run }) => ({ value, state, waits, before, turn, formula, reads, run }));
    try {
      Object.assign(cell, { formula, reads: reads(formula.tree, this.placeOf(cell)), run: null, value: null });
      for (const c of all) c.state = STALE;
      const lent: Cell[] = [], rings: Ring[] = [];
      this.settle(cell, lent, rings);
      if (lent.length) this.repeat(lent, rings, new Set(all));
      return cell.state === DONE ? cell.value : CIRC;
    } finally {
      all.forEach((c, i) => Object.assign(c, kept[i]));
      if (made) at.sheet.drop(at.row, at.col);
    }
  }

  /** Works out the answers of a sensitivity table that have gone stale: one set of inputs for each row and column. */
  private fill(t: Table, answers: readonly Cell[]): void {
    const { sheet } = answers[0], { top, left } = t.block, value = (row: number, col: number): Value => sheet.at(row, col)?.value ?? null;
    const inputs = [t.rowInput, t.colInput].flatMap((p) => (p ? [{ sheet, ...p }] : [])), both = inputs.length === 2;
    const from = (c: Cell): Spot => ({ sheet, row: both || t.colInput ? top : c.row, col: both || !t.colInput ? left : c.col });
    const heads = [...new Map(answers.map((c) => { const s = from(c); return [`${s.row},${s.col}`, s]; })).values()], work = this.trial(inputs, heads);
    const known = new Map<string, Value[]>();
    for (const c of answers) {
      const key = both ? `${c.row},${c.col}` : String(t.colInput ? c.row : c.col), across = value(top, c.col), down = value(c.row, left);
      let found = known.get(key);
      if (!found) known.set(key, (found = work(both ? [across, down] : [t.colInput ? down : across])));
      const s = from(c);
      c.value = found[heads.findIndex((h) => h.row === s.row && h.col === s.col)] ?? 0;
    }
  }
}

/** The cells a table fills in. */
const interior = (t: Table): Cell[] => {
  const out: Cell[] = [];
  for (let row = t.block.top + 1; row <= t.block.bottom; row++) for (let col = t.block.left + 1; col <= t.block.right; col++) out.push(t.sheet.make(row, col));
  return out;
};
/** The formulas and values along the edges, which have to be known before the table is. */
const sources = (t: Table): Cell[] => {
  const { top, left, bottom, right } = t.block, out: (Cell | undefined)[] = [];
  for (let row = top; row <= bottom; row++) out.push(t.sheet.at(row, left));
  for (let col = left + 1; col <= right; col++) out.push(t.sheet.at(top, col));
  return out.filter((c) => c !== undefined);
};
function tableReads(cell: Cell, t: Table): Area[] {
  const { top, left } = t.block, at = (row: number, col: number) => new Area(cell.sheet, row, col, row, col), heads = [at(top, cell.col), at(cell.row, left)];
  return t.rowInput && t.colInput ? [at(top, left), ...heads] : heads;
}
