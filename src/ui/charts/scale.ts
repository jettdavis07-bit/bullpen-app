/** The arithmetic behind a chart: a sensible axis, and places to put things on it. */
import { fmt, type Unit } from '~/core/fmt';
import { clamp, ticks } from '~/core/num';

export interface Axis { lo: number; hi: number; ticks: number[]; at(v: number): number }

/** An axis from the data to pixels. `zero` makes it start at (or cross) zero, which bars always need. */
export function axis(values: readonly number[], from: number, to: number, o: { zero?: boolean; about?: number; pad?: number } = {}): Axis {
  let lo = Math.min(...values), hi = Math.max(...values);
  if (o.zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (lo === hi) { const d = Math.abs(lo) * 0.1 || 1; lo -= o.zero && lo === 0 ? 0 : d; hi += d; }
  const pad = (hi - lo) * (o.pad ?? 0);
  if (!(o.zero && lo === 0)) lo -= pad;
  if (!(o.zero && hi === 0)) hi += pad;
  const t = ticks(lo, hi, o.about ?? 4), step = t.length > 1 ? t[1] - t[0] : 1, a = Math.min(t[0], lo - (lo < t[0] - 1e-9 ? step - (t[0] - lo) : 0)), b = t[t.length - 1] < hi - 1e-9 ? t[t.length - 1] + step : t[t.length - 1];
  const all = [...(a < t[0] - 1e-9 ? [t[0] - step] : []), ...t, ...(b > t[t.length - 1] + 1e-9 ? [b] : [])], low = all[0], high = all[all.length - 1];
  return { lo: low, hi: high, ticks: all, at: (v) => from + ((v - low) / (high - low || 1)) * (to - from) };
}

/** Axis labels are short: "$200m", "12%", "8.5x", with no more decimals than the steps need. */
export function tickText(v: number, ts: readonly number[], unit: Unit): string {
  const step = ts.length > 1 ? Math.abs(ts[1] - ts[0]) : Math.abs(v) || 1, s = unit === 'pct' ? step * 100 : step, decimals = clamp(-Math.floor(Math.log10(s) + 1e-9), 0, 3);
  if (unit === 'usdm' && Math.max(...ts.map(Math.abs)) >= 2000) return fmt(v / 1000, 'usdb', { decimals: step >= 1000 ? 0 : 1, parens: false });
  return fmt(v, unit, { decimals, parens: false, trim: unit !== 'ps' });
}

/** Moves labels apart so that none overlap, keeping their order and staying inside the space. */
export function spread(ys: readonly number[], gap: number, lo: number, hi: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y), out: number[] = [];
  for (let k = 1; k < order.length; k++) if (order[k].y < order[k - 1].y + gap) order[k].y = order[k - 1].y + gap;
  const over = order.length ? order[order.length - 1].y - hi : 0;
  if (over > 0) { order[order.length - 1].y = hi; for (let k = order.length - 2; k >= 0; k--) order[k].y = Math.min(order[k].y, order[k + 1].y - gap); }
  for (const o of order) out[o.i] = Math.max(lo, o.y);
  return out;
}
export const color = (i: number): string => `var(--c${(i % 6) + 1})`;
/** Roughly how wide a label is, without asking the browser. */
export const wide = (s: string, size = 13): number => s.length * size * 0.54;
