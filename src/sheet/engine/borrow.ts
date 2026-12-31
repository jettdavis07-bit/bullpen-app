/**
 * The number format a typed formula takes over from the cells it adds up, as Excel does. Microsoft does not publish the whole rule, so this answers only
 * where the answer is plain: sums, differences and a few functions over cells that all show their numbers the same way.
 */
import type { Node } from './formula';
import type { Pointer } from './pieces';
import type { Look, Value } from './types';
import { isDate } from './typed';

/** How a formula looks at the book it is typed into. */
export interface Cells {
  /** What a name stands for. */
  named(name: string): Node | null | undefined;
  /** The cells that exist in what a reference points at. A sheet that is missing has none. */
  inside(points: Pointer): Iterable<{ look: Look; value: Value }>;
}

/** These give back a number of the same kind as the ones they are given. */
const KEEPS = new Set(['SUM', 'AVERAGE', 'MIN', 'MAX', 'MEDIAN']);

export function borrowedFormat(tree: Node, cells: Cells): string | undefined {
  const read: Pointer[] = [];
  /** The names being read, so that one that stands for itself does not go round for ever. */
  const open = new Set<string>();
  const named = (name: string, then: (tree: Node) => boolean): boolean => {
    const key = name.toLowerCase(), inner = open.has(key) ? null : cells.named(name);
    if (!inner) return false;
    open.add(key);
    const out = then(inner);
    open.delete(key);
    return out;
  };
  /** Notes every reference, and says whether the whole formula is of the plain kind. */
  const plain = (n: Node): boolean => {
    switch (n.t) {
      case 'value': return typeof n.value === 'number';
      case 'ref': read.push(n.points); return true;
      case 'name': return named(n.name, plain);
      case 'bracket': case 'plus': case 'minus': return plain(n.a);
      case 'sign': return (n.sign === '+' || n.sign === '-') && plain(n.a) && plain(n.b);
      case 'call': return KEEPS.has(n.name) && n.args.every(plain);
      default: return false;
    }
  };
  const oneCell = (n: Node): boolean => {
    switch (n.t) {
      case 'ref': return n.points.top === n.points.bottom && n.points.left === n.points.right;
      case 'name': return named(n.name, oneCell);
      case 'bracket': case 'plus': return oneCell(n.a);
      default: return false;
    }
  };
  if (!plain(tree)) return undefined;

  let found: string | undefined;
  for (const points of read) for (const { look, value } of cells.inside(points)) {
    if (!look.num || typeof value !== 'number') continue;
    if (found !== undefined && found !== look.num) return undefined;
    found = look.num;
  }
  // Text stays text only where someone asked for it. The difference between two dates is a number of days.
  return found === '@' || (isDate(found) && !oneCell(tree)) ? undefined : found;
}
