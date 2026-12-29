/** Random numbers that can be repeated: the same seed always gives the same question, company or deal. */
import { roundTo } from './num';

/** Turns any text into a 32-bit number, so ids and dates can be used as seeds. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b); h ^= h >>> 13; h = Math.imul(h, 0x45d9f3b); h ^= h >>> 16;
  return h >>> 0;
}

export class Rng {
  private s: number;
  readonly seed: number;
  constructor(seed: number | string) {
    this.seed = typeof seed === 'string' ? hash(seed) : seed >>> 0;
    this.s = this.seed;
  }
  /** 0 up to but not including 1. */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** A whole number from a to b, both included. */
  int(a: number, b: number): number { return a + Math.floor(this.next() * (b - a + 1)); }
  /** A number from a to b, optionally rounded to so many decimals. */
  float(a: number, b: number, decimals?: number): number { const v = a + this.next() * (b - a); return decimals == null ? v : roundTo(v, decimals); }
  /** A multiple of `step` from a to b, both included: `step(100, 500, 50)`. This is how to get numbers people can work with. */
  step(a: number, b: number, step: number): number { return roundTo(a + this.int(0, Math.round((b - a) / step)) * step, 10); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(xs: readonly T[]): T { return xs[Math.floor(this.next() * xs.length)]; }
  /** `n` different members, in random order. */
  some<T>(xs: readonly T[], n: number): T[] { return this.shuffle(xs).slice(0, n); }
  shuffle<T>(xs: readonly T[]): T[] {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  weighted<T>(xs: readonly T[], weight: (x: T) => number): T {
    const total = xs.reduce((a, x) => a + Math.max(0, weight(x)), 0);
    let r = this.next() * total;
    for (const x of xs) { r -= Math.max(0, weight(x)); if (r < 0) return x; }
    return xs[xs.length - 1];
  }
  normal(mean = 0, sd = 1): number {
    const u = 1 - this.next(), v = this.next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  /** A separate stream for one purpose, so adding a draw in one place does not change every later one. */
  fork(label: string): Rng { return new Rng(hash(`${this.seed}/${label}`)); }
}

export const newSeed = (): number => (typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 4294967296)) >>> 0;

/** A short id for something a person made. */
export const newId = (prefix = ''): string => prefix + Date.now().toString(36) + newSeed().toString(36).padStart(7, '0').slice(-5);
