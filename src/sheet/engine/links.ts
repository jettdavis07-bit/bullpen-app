/** Who reads whom. For any cell it finds the formulas that point at it, by itself or inside a range. */
import type { Area } from './operand';
import type { Cell, Sheet } from './store';

/** Up to this many cells, a range is written down cell by cell. Bigger ones are kept as ranges and looked through. */
const SMALL = 24;
/** Ranges wider than this, such as whole rows, are not written down column by column. */
const WIDE = 64;
const ROWS = 2 ** 20;

/** `version` is the version of the formula it was made for. When the cell has moved on, the link is dead. */
interface Link { cell: Cell; version: number }
interface RangeLink extends Link { top: number; bottom: number; left: number; right: number }

/** The links into one sheet. */
class Into {
  /** Most cells have one reader, and then there is no list. */
  readonly single = new Map<number, Link | Link[]>();
  readonly columns: (RangeLink[] | undefined)[] = [];
  readonly wide: RangeLink[] = [];
}

const alive = (l: Link): boolean => l.cell.version === l.version;

export class Links {
  private readonly into = new Map<Sheet, Into>();

  /** Notes down everything a formula reads. Links made for its older formula die by themselves. */
  add(cell: Cell, reads: readonly Area[]): void {
    if (!reads.length) return;
    const { version } = cell, one: Link = { cell, version };
    for (const a of reads) {
      let into = this.into.get(a.sheet);
      if (!into) this.into.set(a.sheet, (into = new Into()));
      if (a.rows * a.cols <= SMALL) {
        for (let r = a.top; r <= a.bottom; r++) for (let c = a.left; c <= a.right; c++) {
          const at = c * ROWS + r, list = into.single.get(at);
          if (!list) into.single.set(at, one);
          else if (Array.isArray(list)) list.push(one);
          else into.single.set(at, [list, one]);
        }
        continue;
      }
      const link: RangeLink = { cell, version, top: a.top, bottom: a.bottom, left: a.left, right: a.right };
      if (a.cols > WIDE) into.wide.push(link);
      else for (let c = a.left; c <= a.right; c++) (into.columns[c] ??= []).push(link);
    }
  }

  /** Calls `see` with every formula that reads the cell at this place. */
  readers(sheet: Sheet, row: number, col: number, see: (cell: Cell) => void): void {
    const into = this.into.get(sheet);
    if (!into) return;
    const at = col * ROWS + row, single = into.single.get(at);
    if (single && !Array.isArray(single)) { if (alive(single)) see(single.cell); else into.single.delete(at); }
    else if (single) {
      let dead = 0;
      for (const l of single) if (alive(l)) see(l.cell); else dead++;
      if (dead) into.single.set(at, single.filter(alive));
    }
    const column = into.columns[col];
    if (column) {
      let dead = 0;
      for (const l of column) if (row >= l.top && row <= l.bottom) { if (alive(l)) see(l.cell); else dead++; }
      if (dead) into.columns[col] = column.filter(alive);
    }
    for (const l of into.wide) if (row >= l.top && row <= l.bottom && col >= l.left && col <= l.right && alive(l)) see(l.cell);
  }
}
