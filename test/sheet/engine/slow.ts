/**
 * A second spreadsheet, slow and simple, written without looking at the first. It keeps formulas as little trees, moves references by asking where every single
 * cell of a range went, and works everything out from nothing each time. The random tests make the same edits to both.
 */
export interface At { row: number; col: number }
interface Point extends At { $row: boolean; $col: boolean }
export type Tree =
  | { t: 'number'; n: number }
  | { t: 'cell'; at: Point }
  | { t: 'block'; from: Point; to: Point }
  | { t: 'lost' }
  | { t: '+' | '-' | '*' | '/'; a: Tree; b: Tree }
  | { t: 'SUM' | 'MAX' | 'COUNT'; of: Tree[] }
  | { t: 'IF'; a: Tree; b: Tree; yes: Tree; no: Tree };
export type Held = number | string | Tree;
export type Seen = number | string | null;

const letter = (col: number): string => String.fromCharCode(65 + col);
const name = (p: Point): string => `${p.$col ? '$' : ''}${letter(p.col)}${p.$row ? '$' : ''}${p.row + 1}`;
export function write(t: Tree): string {
  switch (t.t) {
    case 'number': return String(t.n);
    case 'cell': return name(t.at);
    case 'block': return `${name(t.from)}:${name(t.to)}`;
    case 'lost': return '#REF!';
    case 'IF': return `IF(${write(t.a)}>${write(t.b)},${write(t.yes)},${write(t.no)})`;
    case 'SUM': case 'MAX': case 'COUNT': return `${t.t}(${t.of.map(write).join(',')})`;
    default: return `(${write(t.a)}${t.t}${write(t.b)})`;
  }
}
const isError = (x: Seen): x is string => typeof x === 'string' && x[0] === '#';

export class Slow {
  cells = new Map<string, Held>();
  constructor(readonly rows: number, readonly cols: number) {}
  copy(): Slow { const s = new Slow(this.rows, this.cols); s.cells = new Map(this.cells); return s; }
  get(at: At): Held | undefined { return this.cells.get(`${at.row},${at.col}`); }
  put(at: At, held: Held | undefined): void { if (held === undefined) this.cells.delete(`${at.row},${at.col}`); else this.cells.set(`${at.row},${at.col}`, held); }

  /**
   * Changes every reference in every formula. `to` says where a cell went, or null when it is gone. A range covers whatever is left of its cells,
   * unless `whole` says something else about it.
   */
  private follow(to: (at: At) => At | null, whole?: (from: Point, to: Point) => [Point, Point] | null): void {
    const point = (p: Point): Point | null => { const q = to(p); return q && { ...p, ...q }; };
    const fix = (t: Tree): Tree => {
      switch (t.t) {
        case 'number': case 'lost': return t;
        case 'cell': { const at = point(t.at); return at ? { t: 'cell', at } : { t: 'lost' }; }
        case 'block': {
          if (whole) { const ends = whole(t.from, t.to); return ends ? { t: 'block', from: ends[0], to: ends[1] } : { t: 'lost' }; }
          const left: At[] = [];
          for (let row = t.from.row; row <= t.to.row; row++) for (let col = t.from.col; col <= t.to.col; col++) { const q = to({ row, col }); if (q) left.push(q); }
          if (!left.length) return { t: 'lost' };
          const rows = left.map((c) => c.row), cols = left.map((c) => c.col);
          return { t: 'block', from: { ...t.from, row: Math.min(...rows), col: Math.min(...cols) }, to: { ...t.to, row: Math.max(...rows), col: Math.max(...cols) } };
        }
        case 'IF': return { t: 'IF', a: fix(t.a), b: fix(t.b), yes: fix(t.yes), no: fix(t.no) };
        case 'SUM': case 'MAX': case 'COUNT': return { t: t.t, of: t.of.map(fix) };
        default: return { t: t.t, a: fix(t.a), b: fix(t.b) };
      }
    };
    for (const [k, v] of this.cells) if (typeof v === 'object') this.cells.set(k, fix(v));
  }
  private shuffle(to: (at: At) => At | null): void {
    this.follow(to);
    const old = [...this.cells];
    this.cells = new Map();
    for (const [k, v] of old) { const [row, col] = k.split(',').map(Number), q = to({ row, col }); if (q) this.put(q, v); }
  }
  insert(axis: 'row' | 'col', before: number, count: number): void { this.shuffle((at) => (at[axis] >= before ? { ...at, [axis]: at[axis] + count } : at)); }
  remove(axis: 'row' | 'col', from: number, count: number): void { this.shuffle((at) => (at[axis] < from ? at : at[axis] < from + count ? null : { ...at, [axis]: at[axis] - count })); }

  /** Cut and paste. What was pasted over is gone, and references to it are lost. */
  move(from: At, to: At, high: number, wide: number): void {
    const down = to.row - from.row, across = to.col - from.col, inside = (c: At, corner: At): boolean => c.row >= corner.row && c.row < corner.row + high && c.col >= corner.col && c.col < corner.col + wide;
    const go = <T extends At>(c: T): T => ({ ...c, row: c.row + down, col: c.col + across });
    if (!down && !across) return;
    const every = (a: At, b: At, corner: At): boolean => { for (let row = a.row; row <= b.row; row++) for (let col = a.col; col <= b.col; col++) if (!inside({ row, col }, corner)) return false; return true; };
    this.follow((c) => (inside(c, from) ? go(c) : inside(c, to) ? null : c), (a, b) => {
      if (every(a, b, from)) return [go(a), go(b)];
      if (every(a, b, to)) return null;
      // One whole side of the range was cut and moves along the range, so the range gets longer or shorter. Past the other side, it turns around.
      const [top, bottom, left, right] = [every(a, { ...b, row: a.row }, from), every({ ...a, row: b.row }, b, from), every(a, { ...b, col: a.col }, from), every({ ...a, col: b.col }, b, from)];
      let p = a, q = b;
      if (!across && top) p = { ...a, row: a.row + down };
      if (!across && bottom) q = { ...b, row: b.row + down };
      if (!down && left) p = { ...a, col: a.col + across };
      if (!down && right) q = { ...b, col: b.col + across };
      const [over, under] = p.row <= q.row ? [p, q] : [q, p], [first, last] = p.col <= q.col ? [p, q] : [q, p];
      return [{ row: over.row, $row: over.$row, col: first.col, $col: first.$col }, { row: under.row, $row: under.$row, col: last.col, $col: last.$col }];
    });
    const cut: [At, Held][] = [];
    for (let row = 0; row < high; row++) for (let col = 0; col < wide; col++) { const c = { row: from.row + row, col: from.col + col }, held = this.get(c); if (held !== undefined) cut.push([go(c), held]); this.put(c, undefined); }
    for (let row = 0; row < high; row++) for (let col = 0; col < wide; col++) this.put({ row: to.row + row, col: to.col + col }, undefined);
    for (const [c, held] of cut) this.put(c, held);
  }

  /** A copy of what is in one cell, pasted into another. */
  copied(from: At, to: At): Held | undefined {
    const v = this.get(from), down = to.row - from.row, across = to.col - from.col;
    if (typeof v !== 'object') return v;
    const point = (p: Point): Point | null => { const q = { ...p, row: p.$row ? p.row : p.row + down, col: p.$col ? p.col : p.col + across }; return q.row < 0 || q.col < 0 ? null : q; };
    const go = (t: Tree): Tree => {
      switch (t.t) {
        case 'number': case 'lost': return t;
        case 'cell': { const at = point(t.at); return at ? { t: 'cell', at } : { t: 'lost' }; }
        case 'block': {
          const a = point(t.from), b = point(t.to);
          if (!a || !b) return { t: 'lost' };
          const [top, bottom] = a.row <= b.row ? [a, b] : [b, a], [left, right] = a.col <= b.col ? [a, b] : [b, a];
          return { t: 'block', from: { row: top.row, $row: top.$row, col: left.col, $col: left.$col }, to: { row: bottom.row, $row: bottom.$row, col: right.col, $col: right.$col } };
        }
        case 'IF': return { t: 'IF', a: go(t.a), b: go(t.b), yes: go(t.yes), no: go(t.no) };
        case 'SUM': case 'MAX': case 'COUNT': return { t: t.t, of: t.of.map(go) };
        default: return { t: t.t, a: go(t.a), b: go(t.b) };
      }
    };
    return go(v);
  }

  /** Every cell worked out from nothing. A cell that needs itself, straight or through others, is #CIRC!. */
  values(): Map<string, Seen> {
    const known = new Map<string, Seen>(), open: string[] = [];
    const cell = (row: number, col: number): Seen => {
      const key = `${row},${col}`, v = this.cells.get(key);
      if (typeof v !== 'object') return v ?? null;
      if (known.has(key)) return known.get(key)!;
      if (open.includes(key)) { for (const k of open.slice(open.indexOf(key))) known.set(k, '#CIRC!'); return '#CIRC!'; }
      open.push(key);
      const x = value(v);
      open.pop();
      if (!known.has(key)) known.set(key, x ?? 0);
      return known.get(key)!;
    };
    const number = (x: Seen): number | string => (x === null ? 0 : typeof x === 'number' ? x : isError(x) ? x : '#VALUE!');
    const value = (t: Tree): Seen => {
      switch (t.t) {
        case 'number': return t.n;
        case 'lost': return '#REF!';
        case 'cell': return cell(t.at.row, t.at.col);
        case 'block': throw new Error('a block has no single value');
        case 'IF': {
          const a = value(t.a), b = value(t.b);
          if (isError(a)) return a;
          if (isError(b)) return b;
          // Text comes after every number, and an empty cell counts as 0 or as empty text.
          const x = a as Seen, y = b as Seen;
          const more = typeof x === 'string' ? typeof y !== 'string' || x.toLowerCase() > y.toLowerCase() : typeof y === 'string' ? false : (x ?? 0) > (y ?? 0);
          return value(more ? t.yes : t.no);
        }
        case 'SUM': case 'MAX': case 'COUNT': {
          const ns: number[] = [];
          let error: string | null = null;
          const take = (x: Seen): void => { if (typeof x === 'number') ns.push(x); else if (isError(x)) error ??= x; };
          for (const p of t.of) {
            if (p.t === 'block') for (let row = p.from.row; row <= p.to.row; row++) for (let col = p.from.col; col <= p.to.col; col++) take(cell(row, col));
            else if (p.t === 'cell') take(cell(p.at.row, p.at.col));
            else take(value(p));
          }
          if (t.t === 'COUNT') return ns.length;
          return error ?? (t.t === 'SUM' ? ns.reduce((a, b) => a + b, 0) : ns.length ? Math.max(...ns) : 0);
        }
        default: {
          // An error on either side comes before the complaint about text. LibreOffice does the same.
          const p = value(t.a), q = value(t.b), a = number(p), b = number(q);
          if (isError(p)) return p;
          if (isError(q)) return q;
          if (typeof a === 'string') return a;
          if (typeof b === 'string') return b;
          const x = t.t === '+' ? a + b : t.t === '-' ? a - b : t.t === '*' ? a * b : b === 0 ? '#DIV/0!' : a / b;
          return typeof x === 'number' && !Number.isFinite(x) ? '#NUM!' : x;
        }
      }
    };
    for (const k of this.cells.keys()) { const [row, col] = k.split(',').map(Number); known.set(k, cell(row, col)); }
    return known;
  }
}
