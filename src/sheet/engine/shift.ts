/** What happens to a reference when cells move: rows put in or taken out, a block cut and pasted, a formula copied. */
import { straighten, type Pointer } from './pieces';
import { LAST_COL, LAST_ROW } from './refs';

/** A block of cells without the name of its sheet. */
export interface Box { top: number; left: number; bottom: number; right: number }

export const holds = (outer: Box, inner: Box): boolean => inner.top >= outer.top && inner.bottom <= outer.bottom && inner.left >= outer.left && inner.right <= outer.right;
export const touches = (a: Box, b: Box): boolean => a.top <= b.bottom && b.top <= a.bottom && a.left <= b.right && b.left <= a.right;

/** The first and last row (or column) of a block after `count` new ones went in before number `before`. In the middle they widen it. At either edge they do not. */
export function spanInserted(a: number, b: number, before: number, count: number, last: number): [number, number] {
  const move = (n: number, edge: number) => (before <= edge ? Math.min(last, n + count) : n);
  return [move(a, a), move(b, b)];
}
/** The same after `count` of them, starting at `from`, were taken out. Null when nothing is left. */
export function spanDeleted(a: number, b: number, from: number, count: number): [number, number] | null {
  const end = from + count;
  if (a >= from && b < end) return null;
  return [a < from ? a : Math.max(from, a - count), b < from ? b : b < end ? from - 1 : b - count];
}

export type Axis = 'rows' | 'cols';
/** Rows of a block, or columns. */
export const spanOf = (b: Box, axis: Axis): [number, number] => (axis === 'rows' ? [b.top, b.bottom] : [b.left, b.right]);
export const withSpan = <B extends Box>(b: B, axis: Axis, [from, to]: readonly [number, number]): B => (axis === 'rows' ? { ...b, top: from, bottom: to } : { ...b, left: from, right: to });

/** A change to the rows or columns of a sheet. `count` is below zero when they are taken out. */
export interface Change1D { axis: Axis; at: number; count: number }
export function boxAfter<B extends Box>(b: B, c: Change1D): B | null {
  const [from, to] = spanOf(b, c.axis);
  const span = c.count > 0 ? spanInserted(from, to, c.at, c.count, c.axis === 'rows' ? LAST_ROW : LAST_COL) : spanDeleted(from, to, c.at, -c.count);
  return span && withSpan(b, c.axis, span);
}
/** B:B does not care about rows, and 3:3 does not care about columns. */
export const pointerAfter = (p: Pointer, c: Change1D): Pointer | null => (p.kind === (c.axis === 'rows' ? 'cols' : 'rows') ? p : boxAfter(p, c));

/**
 * A block was cut and pasted somewhere else on the same sheet. References inside it go along. When it holds one end of a longer range and moves along it,
 * that end goes along too, which stretches or shrinks the range: cut the last number of a sum and paste it two rows down, and the sum gets two rows longer.
 */
export function pointerMoved(p: Pointer, from: Box, down: number, across: number): Pointer {
  if (holds(from, p)) return shiftBy(p, down, across);
  if (across === 0 && from.left <= p.left && from.right >= p.right) {
    const top = from.top <= p.top && from.bottom >= p.top, bottom = from.top <= p.bottom && from.bottom >= p.bottom;
    if (top || bottom) return straighten({ ...p, top: p.top + (top ? down : 0), bottom: p.bottom + (bottom ? down : 0) });
  }
  if (down === 0 && from.top <= p.top && from.bottom >= p.bottom) {
    const left = from.left <= p.left && from.right >= p.left, right = from.left <= p.right && from.right >= p.right;
    if (left || right) return straighten({ ...p, left: p.left + (left ? across : 0), right: p.right + (right ? across : 0) });
  }
  return p;
}
const shiftBy = (p: Pointer, down: number, across: number): Pointer => ({ ...p, top: p.top + down, bottom: p.bottom + down, left: p.left + across, right: p.right + across });

/** A formula was copied: sides without a dollar sign move along. Null when that runs off the sheet. */
export function pointerCopied(p: Pointer, down: number, across: number): Pointer | null {
  const rows = p.kind !== 'cols', cols = p.kind !== 'rows';
  const q = {
    ...p,
    top: rows && !p.$top ? p.top + down : p.top, bottom: rows && !p.$bottom ? p.bottom + down : p.bottom,
    left: cols && !p.$left ? p.left + across : p.left, right: cols && !p.$right ? p.right + across : p.right,
  };
  return Math.min(q.top, q.bottom) < 0 || Math.min(q.left, q.right) < 0 || Math.max(q.top, q.bottom) > LAST_ROW || Math.max(q.left, q.right) > LAST_COL ? null : straighten(q);
}

/** A formula was pasted with rows and columns swapped. One that looked two columns to the left now looks two rows up, and a dollar sign on the column becomes one on the row. */
export function pointerTurned(p: Pointer, from: { row: number; col: number }, to: { row: number; col: number }): Pointer | null {
  if (p.kind === 'cols' || p.kind === 'rows') return null;
  const held = p.$top && p.$left && p.$bottom && p.$right;
  if (held) return p;
  const row = (col: number, $: boolean) => ($ ? col : to.row + col - from.col), col = (r: number, $: boolean) => ($ ? r : to.col + r - from.row);
  const q = { ...p, top: row(p.left, p.$left), bottom: row(p.right, p.$right), left: col(p.top, p.$top), right: col(p.bottom, p.$bottom), $top: p.$left, $bottom: p.$right, $left: p.$top, $right: p.$bottom };
  return Math.min(q.top, q.bottom, q.left, q.right) < 0 ? null : straighten(q);
}
