/** Goal seek: finds the input that makes a formula come out at a number. */
import { say } from '~/core/fmt';
import type { Book } from './book';
import { show } from './format';
import { a1 } from './refs';
import type { Ref } from './types';
import { dependents } from './trace';

export interface Sought {
  /** Whether the formula gets there. */
  found: boolean;
  /** The input that gets there or, when nothing does, the one that comes closest. The book still has the old one. */
  input: number;
  /** What the formula comes to with that input. */
  gives: number;
  /** How far that is from what was asked for. */
  off: number;
  /** All of it in a sentence. */
  say: string;
}

/** Tries inputs further and further out on both sides until the answer goes past the target, then closes in. `seek` leaves the book as it is: put the input in with an edit. */
export function seek(book: Book, set: Ref, to: number, byChanging: Ref): Sought {
  const start = book.value(byChanging), now = book.value(set), sorry = (words: string): Sought => ({ found: false, input: typeof start === 'number' ? start : 0, gives: typeof now === 'number' ? now : NaN, off: typeof now === 'number' ? now - to : NaN, say: words });
  if (!book.formula(set)) return sorry(`${a1(set)} has to be a formula, because goal seek changes its answer.`);
  if (book.formula(byChanging)) return sorry(`${a1(byChanging)} is a formula. Pick a typed number for goal seek to change.`);
  if (typeof start !== 'number' && start !== null) return sorry(`${a1(byChanging)} has to be a number.`);
  if (!dependents(book, byChanging, true).some((r) => r.row === set.row && r.col === set.col && r.sheet === set.sheet)) return sorry(`${a1(set)} does not depend on ${a1(byChanging)}, so changing it makes no difference.`);

  const x0 = start ?? 0, tries = new Map<number, number>();
  /** How far off an input is. NaN where the formula gives an error. */
  const off = (x: number): number => {
    let y = tries.get(x);
    if (y === undefined) { const [v] = book.whatIf([[byChanging, x]], [set]); tries.set(x, (y = typeof v === 'number' ? v - to : NaN)); }
    return y;
  };
  const close = Math.max(1e-9, Math.abs(to) * 1e-10), good = (x: number): boolean => Math.abs(off(x)) <= close;
  const inWords = (x: number): string => { const num = book.look(byChanging).num, text = show(x, num).text.trim(); return num && Math.abs((Number(text.replace(/[$,%x]/g, '')) || 0) / (text.includes('%') ? 100 : 1) - x) <= Math.abs(x) * 1e-9 ? text : say(x, 'num', Math.abs(x) < 1 ? 4 : 2); };
  const answer = (x: number): Sought => {
    // The shortest number that does the job reads better than one with dust at the end.
    let best = x;
    for (let digits = 3; digits <= 14; digits++) { const short = Number(x.toPrecision(digits)); if (Math.abs(off(short)) <= Math.max(1e-12, Math.abs(to) * 1e-13) || (digits > 9 && Math.abs(off(short)) <= Math.abs(off(x)))) { best = short; break; } }
    return { found: true, input: best, gives: off(best) + to, off: off(best), say: `${a1(byChanging)} has to be ${inWords(best)}.` };
  };
  if (good(x0)) return answer(x0);

  const first = Math.max(Math.abs(x0) * 0.01, 1e-4), sides = [{ way: 1, near: x0, step: first }, { way: -1, near: x0, step: first }];
  for (let i = 0; i < 110; i++) for (const s of sides) {
    const far = s.near + s.way * s.step, a = off(s.near), b = off(far);
    if (good(far)) return answer(far);
    // An error past a good input is a wall, as below zero for a logarithm. The answer may sit right in front of it, so go on in smaller steps.
    if (Number.isNaN(b) && !Number.isNaN(a)) { s.step /= 2; continue; }
    if (a * b < 0) { const x = closeIn(off, s.near, far); if (good(x) || Math.abs(off(x)) <= Math.min(Math.abs(a), Math.abs(b)) * 1e-9) return answer(x); }
    s.near = far;
    s.step *= 1.35;
  }
  const [input, y] = nearest(off, tries, x0);
  if (Math.abs(y) <= close * 100) return answer(input);
  return Number.isNaN(y) ? sorry(`${a1(set)} is an error for every input that was tried.`)
    : { found: false, input, gives: y + to, off: y, say: `No input gets ${a1(set)} to ${show(to, book.look(set).num).text.trim()}. The closest is ${show(y + to, book.look(set).num).text.trim()}, with ${a1(byChanging)} at ${inWords(input)}.` };
}

/** Halves the gap, and guesses along a straight line where that is quicker. */
function closeIn(f: (x: number) => number, from: number, to: number): number {
  let a = from, b = to, fa = f(a), fb = f(b);
  for (let i = 0; i < 200 && Math.abs(b - a) > Math.max(Math.abs(a), Math.abs(b)) * 1e-16; i++) {
    const guess = i % 3 === 2 ? (a + b) / 2 : (a * fb - b * fa) / (fb - fa), x = guess > Math.min(a, b) && guess < Math.max(a, b) ? guess : (a + b) / 2, y = f(x);
    if (y === 0 || x === a || x === b) return y === 0 || Math.abs(y) < Math.min(Math.abs(fa), Math.abs(fb)) ? x : Math.abs(fa) < Math.abs(fb) ? a : b;
    // An error in between means the two ends are on different sides of a gap.
    if (Number.isNaN(y)) return Math.abs(fa) < Math.abs(fb) ? a : b;
    if (y * fa > 0) { a = x; fa = y; } else { b = x; fb = y; }
  }
  return Math.abs(fa) < Math.abs(fb) ? a : b;
}
/** The best of everything tried, made a little better by looking around it. */
function nearest(f: (x: number) => number, tries: ReadonlyMap<number, number>, x0: number): [x: number, off: number] {
  const known = [...tries].filter(([, y]) => !Number.isNaN(y)).sort((p, q) => p[0] - q[0]);
  if (!known.length) return [x0, NaN];
  const best = known.reduce((m, p, i) => (Math.abs(p[1]) < Math.abs(known[m][1]) ? i : m), 0);
  let lo = known[Math.max(0, best - 1)][0], hi = known[Math.min(known.length - 1, best + 1)][0], top = known[best];
  for (let i = 0; i < 80; i++) {
    const p = lo + (hi - lo) * 0.382, q = lo + (hi - lo) * 0.618, a = Math.abs(f(p)), b = Math.abs(f(q));
    if (a < Math.abs(top[1])) top = [p, f(p)];
    if (b < Math.abs(top[1])) top = [q, f(q)];
    if (!(a > b)) hi = q; else lo = p;
  }
  return [top[0], top[1]];
}
