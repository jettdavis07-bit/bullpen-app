/** Where every row and column sits on the screen, in pixels, and which ones can be seen. Folded rows and columns take no room. */
import { cellAt, colName, LAST_COL, LAST_ROW, STANDARD_WIDTH, type Book, type Range } from '~/sheet/engine';

export interface Rect { x: number; y: number; w: number; h: number }
export interface Sizes {
  /** The height of a row. */
  row: number;
  /** The width of one digit in the font of the cells. */
  digit: number;
  /** Room left and right of what is in a cell. */
  pad: number;
  /** The widest a column may be drawn. On a phone a long column of labels would push the numbers off the screen. */
  most: number;
}

type Run = readonly [from: number, to: number];
/** Closed groups as runs that do not overlap. */
function runs(groups: readonly (readonly [number, number, boolean?])[] | undefined): Run[] {
  const out: [number, number][] = [];
  for (const [from, to, shut] of [...(groups ?? [])].sort((a, b) => a[0] - b[0])) {
    if (!shut) continue;
    const last = out.at(-1);
    if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to); else out.push([from, to]);
  }
  return out;
}

export class Shape {
  private readonly shutRows: Run[];
  private readonly shutCols: Run[];
  /** Left edges of the first columns. Past them every column has the standard width. */
  private readonly edges: number[] = [0];
  private readonly plain: number;
  /** The first row and column that scroll. */
  readonly frozen: { row: number; col: number };

  constructor(book: Book, sheet: string, readonly sizes: Sizes, wide = false) {
    const { widths = {}, groups, freeze } = book.layout(sheet), px = (chars: number): number => Math.min(sizes.most, Math.round(chars * sizes.digit * (wide ? 2 : 1)) + sizes.pad * 2);
    this.shutRows = runs(groups?.rows);
    this.shutCols = runs(groups?.cols);
    this.plain = px(STANDARD_WIDTH);
    const last = Math.max(book.used(sheet)?.right ?? 0, ...Object.keys(widths).map((k) => cellAt(`${k}1`)?.col ?? 0), ...this.shutCols.map((r) => r[1]), 0);
    for (let col = 0; col <= last; col++) { const chars = widths[colName(col)]; this.edges.push(this.edges[col] + (this.isShut('cols', col) || chars === 0 ? 0 : px(chars ?? STANDARD_WIDTH))); }
    this.frozen = (freeze && cellAt(freeze)) || { row: 0, col: 0 };
  }

  isShut(axis: 'rows' | 'cols', i: number): boolean { return (axis === 'rows' ? this.shutRows : this.shutCols).some(([a, b]) => i >= a && i <= b); }
  colX(col: number): number { const n = this.edges.length - 1; return col <= n ? this.edges[col] : this.edges[n] + (col - n) * this.plain; }
  colW(col: number): number { return this.colX(col + 1) - this.colX(col); }
  rowY(row: number): number { let gone = 0; for (const [a, b] of this.shutRows) { if (row <= a) break; gone += Math.min(b + 1, row) - a; } return (row - gone) * this.sizes.row; }
  rowH(row: number): number { return this.isShut('rows', row) ? 0 : this.sizes.row; }

  /** The column under a place, and the row. Past the end it is the last one. */
  colAt(x: number): number {
    const n = this.edges.length - 1;
    if (x >= this.edges[n]) return Math.min(LAST_COL, n + Math.floor((x - this.edges[n]) / this.plain));
    let lo = 0, hi = n - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (this.edges[mid] <= x) lo = mid; else hi = mid - 1; }
    return Math.max(0, lo);
  }
  rowAt(y: number): number {
    let row = Math.max(0, Math.floor(y / this.sizes.row));
    for (const [a, b] of this.shutRows) { if (row < a) break; row += b - a + 1; }
    return Math.min(LAST_ROW, row);
  }
  /** The box around a block. */
  rect(r: Omit<Range, 'sheet'>): Rect { const x = this.colX(r.left), y = this.rowY(r.top); return { x, y, w: this.colX(r.right + 1) - x, h: this.rowY(r.bottom + 1) - y }; }
  /** The rows from one to another that are not folded away. */
  rows(from: number, to: number): number[] { const out: number[] = []; for (let r = from; r <= to; r++) if (!this.isShut('rows', r)) out.push(r); return out; }
  cols(from: number, to: number): number[] { const out: number[] = []; for (let c = from; c <= to; c++) if (this.colW(c) > 0) out.push(c); return out; }
}

/** Moves a window along until a stretch from `a` to `b` is inside. `lost` is what frozen panes cover at its start. With a `step`, it stops where a row begins. */
export function reveal(scroll: number, room: number, lost: number, a: number, b: number, step = 1): number {
  if (a < scroll + lost) return Math.max(0, a - lost);
  return b > scroll + room ? Math.min(a - lost, Math.ceil((b - room) / step) * step) : scroll;
}
