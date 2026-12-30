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
    if (/\b1 (?:years|months|days|shares|methods|peers|companies)\b/.test(t)) out.push(`${where} has an odd number: ${s}`);
    return out;
  });
}
/** The same for lines of working: a sentence, a formula that parses, a label, and a number that is one. */
export function badWorking(steps: readonly { label: string; value: number; say: string; math?: string }[], where = ''): string[] {
  return steps.flatMap((s) => [
    ...sentences([s.say], `${where} ${s.label}`), ...(s.math ? mathProblems(s.math, `${where} ${s.label}`) : []), ...problems(s.label, `${where} label`),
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
