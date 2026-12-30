/** Small number helpers shared by every part of the app. Nothing here knows about finance. */

export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
export const mean = (xs: readonly number[]): number => (xs.length ? sum(xs) / xs.length : NaN);
export const last = <T>(xs: readonly T[]): T => xs[xs.length - 1];
export const range = (n: number, from = 0): number[] => Array.from({ length: Math.max(0, n) }, (_, i) => i + from);

/** Rounds half away from zero, the way a person rounds: 2.5 becomes 3 and -2.5 becomes -3. Hides binary noise such as 1.005. */
export function roundTo(x: number, decimals = 0): number {
  if (!Number.isFinite(x)) return x;
  const k = 10 ** decimals;
  const r = (Math.sign(x) * Math.round(Math.abs(x) * k * (1 + Number.EPSILON * 4))) / k;
  return r === 0 ? 0 : r;
}

/** Rounds to the nearest multiple of `step`: `roundStep(37, 5)` is 35. */
export const roundStep = (x: number, step: number): number => roundTo(Math.round(x / step) * step, 10);

export function median(xs: readonly number[]): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Same method as Excel's QUARTILE.INC and PERCENTILE.INC. `p` runs from 0 to 1. */
export function percentile(xs: readonly number[], p: number): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), i = clamp(p, 0, 1) * (s.length - 1), lo = Math.floor(i);
  return lo + 1 < s.length ? lerp(s[lo], s[lo + 1], i - lo) : s[lo];
}

/** True when two numbers are the same apart from floating-point noise. */
export const same = (a: number, b: number, eps = 1e-9): boolean => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));

/** Finds x in [lo, hi] where f(x) is zero. Returns null when f does not change sign there. */
export function bisect(f: (x: number) => number, lo: number, hi: number, steps = 200): number | null {
  let a = lo, b = hi, fa = f(a);
  const fb = f(b);
  if (fa === 0) return a;
  if (fb === 0) return b;
  if (!(fa * fb < 0)) return null;
  for (let i = 0; i < steps; i++) {
    const m = (a + b) / 2, fm = f(m);
    if (fm === 0 || (b - a) / 2 < 1e-13 * Math.max(1, Math.abs(m))) return m;
    if (fa * fm < 0) b = m;
    else { a = m; fa = fm; }
  }
  return (a + b) / 2;
}

export const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));
export const logit = (p: number): number => Math.log(p / (1 - p));

/** Two numbers so close that only rounding tells them apart: 0.3 and 0.1 + 0.2. */
export const flat = (lo: number, hi: number): boolean => !(hi - lo > 1e-9 * Math.max(Math.abs(lo), Math.abs(hi)));
/** Evenly spaced "nice" axis ticks covering [lo, hi]. */
export function ticks(lo: number, hi: number, about = 5): number[] {
  if (flat(lo, hi)) return [lo];
  const raw = (hi - lo) / Math.max(1, about), p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  const step = (m >= 7.5 ? 10 : m >= 3.5 ? 5 : m >= 2.25 ? 2.5 : m >= 1.5 ? 2 : 1) * p;
  const out: number[] = [];
  for (let i = Math.ceil(lo / step - 1e-9); i * step <= hi + step * 1e-9; i++) out.push(roundTo(i * step, 10));
  return out;
}
