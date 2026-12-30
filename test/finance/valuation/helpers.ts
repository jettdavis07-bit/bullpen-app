/** Shared by the valuation tests: closeness, plain-worded errors, clean sentences and repeatable random inputs. */
import { expect } from 'vitest';
import { Rng } from '~/core/rng';
import { text } from '~/core/rich';
import { mathProblems, problems } from '../../helpers/text';

export const near = (a: number, b: number, tolerance = 1e-6): boolean => Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b));

/** The message a function throws. Fails when it does not throw, or when the message is not a clean sentence. */
export function complaint(f: () => unknown): string {
  let message = '';
  try { f(); } catch (e) { message = (e as Error).message; }
  expect(message, 'it should have thrown').not.toBe('');
  expect(sentences([message])).toEqual([]);
  return message;
}

/** What is wrong with a list of sentences: the handbook's rules, a capital at the start, a full stop at the end, and "an $8m" but "a $10m". */
export function sentences(all: readonly string[], where = ''): string[] {
  return all.flatMap((s) => {
    const t = text(s), out = problems(s, where);
    if (!/[.?!]$/.test(t.trim()) || !/^[A-Z$\d]/.test(t.trim())) out.push(`${where} is not a whole sentence: ${s}`);
    if (/\ba \$?(?:8|1[18](?![\d,]))/i.test(t)) out.push(`${where} needs "an": ${s}`);
    if (/\ban \$?(?!8|1[18](?![\d,]))\d/i.test(t)) out.push(`${where} needs "a": ${s}`);
    if (/(?<![\d.,])1 (?:years|months|days|shares|methods|peers|companies|points)\b/.test(t)) out.push(`${where} has an odd number: ${s}`);
    return out;
  });
}

// ------------------------------------------------------------------------------------------------ reading a line of math

/** A printed number stands for a small range, because it was rounded. */
type Span = readonly [low: number, high: number];
const ANY: Span = [-Infinity, Infinity], span = (...xs: number[]): Span => (xs.some(Number.isNaN) ? ANY : [Math.min(...xs), Math.max(...xs)]);
const PRINTED = /^\$?(\d[\d,]*)(?:\.(\d+))?(m|%|x)?/;
/** Works out one side of a line of math from the numbers as they are printed. Null for words, which nobody can work out. */
export function workOut(side: string): Span | null {
  let at = 0;
  const skip = () => { while (side[at] === ' ') at++; }, take = (s: string): boolean => { skip(); if (!side.startsWith(s, at)) return false; at += s.length; return true; };
  const minus = (x: Span): Span => [-x[1], -x[0]], mix = (a: Span, b: Span, f: (x: number, y: number) => number): Span => span(f(a[0], b[0]), f(a[0], b[1]), f(a[1], b[0]), f(a[1], b[1]));
  const atom = (exact = false): Span => {
    if (take('ln(')) { const x = sum(); if (!take(')')) throw 0; return span(Math.log(x[0]), Math.log(x[1])); }
    if (take('(')) { const x = sum(); if (!take(')')) throw 0; return x; }
    if (take('e^')) { at--; return [Math.E, Math.E]; }
    skip();
    const m = PRINTED.exec(side.slice(at));
    if (!m) throw 0;
    at += m[0].length;
    const [whole, digits = '', unit] = [m[1], m[2], m[3]], x = Number(`${whole.replace(/,/g, '')}.${digits || 0}`), decimals = digits.length || (unit ? 1 : exact ? 6 : 2), half = 0.5000001 * 10 ** -decimals;
    return unit === '%' ? [(x - half) / 100, (x + half) / 100] : [x - half, x + half];
  };
  const raised = (): Span => { const x = atom(); return take('^') ? mix(x, take('-') ? minus(atom(true)) : atom(true), (a, b) => a ** b) : x; };
  const negative = (): Span => (take('-') ? minus(negative()) : raised());
  const product = (): Span => { let x = negative(); for (;;) { if (take('*')) x = mix(x, negative(), (a, b) => a * b); else if (take('/')) { const y = negative(); x = y[0] <= 0 && y[1] >= 0 ? ANY : mix(x, y, (a, b) => a / b); } else return x; } };
  const sum = (): Span => { let x = product(); for (;;) { if (take('+')) { const y = product(); x = [x[0] + y[0], x[1] + y[1]]; } else if (take('-')) { const y = product(); x = [x[0] - y[1], x[1] - y[0]]; } else return x; } };
  try { const x = sum(); skip(); return at === side.length ? x : null; } catch { return null; }
}
const meet = (a: Span, b: Span): boolean => a[0] <= b[1] && b[0] <= a[1];
/** What is wrong with a line of math: its two sides do not agree, or it ends on another number than the step does. */
export function sumProblems(math: string, value: number, where = ''): string[] {
  if (math.includes('"')) return [];
  const sides = math.split(' = ').map(workOut);
  if (sides.some((x) => x === null)) return [`${where} cannot be worked out: ${math}`];
  const [first, end] = [sides[0]!, sides[sides.length - 1]!];
  return [...(meet(first, end) ? [] : [`${where} does not add up: ${math}`]), ...(meet(end, [value, value]) || meet(end, [-value, -value]) ? [] : [`${where} is ${value} and its math ends elsewhere: ${math}`])];
}

/** The same for lines of working: a sentence, a formula that parses and adds up, a label, and a number that is one. */
export function badWorking(steps: readonly { label: string; value: number; say: string; math?: string }[], where = ''): string[] {
  return steps.flatMap((s) => [
    ...sentences([s.say], `${where} ${s.label}`), ...(s.math ? [...mathProblems(s.math, `${where} ${s.label}`), ...sumProblems(s.math, s.value, `${where} ${s.label}`)] : []), ...problems(s.label, `${where} label`),
    ...(Number.isFinite(s.value) ? [] : [`${where} ${s.label} is ${s.value}`]),
  ]);
}

/** Runs a check on many random inputs that come out the same every time, and lists the first few that fail. */
export function many(label: string, count: number, look: (rng: Rng, i: number) => string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < count && out.length < 5; i++) out.push(...look(new Rng(`${label}/${i}`), i).map((s) => `${label} ${i}: ${s}`));
  return out.slice(0, 5);
}
/** Every number inside a result, however deep, that is not finite. */
export function broken(x: unknown, at = ''): string[] {
  if (typeof x === 'number') return Number.isFinite(x) ? [] : [`${at || 'the result'} is ${x}`];
  if (Array.isArray(x)) return x.flatMap((y, i) => broken(y, `${at}[${i}]`));
  return x && typeof x === 'object' ? Object.entries(x).flatMap(([k, y]) => broken(y, at ? `${at}.${k}` : k)) : [];
}
