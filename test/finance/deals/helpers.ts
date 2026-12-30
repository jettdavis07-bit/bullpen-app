/** Shared by the deal tests: a second way to find a return, and a reader for every sentence the engines write. */
import { expect } from 'vitest';
import { text } from '~/core/rich';
import { mathProblems, problems } from '../../helpers/text';

export const near = (got: number | null | undefined, want: number, within = 1e-6): void => {
  expect(got, `expected ${want}`).not.toBeNull();
  expect(Math.abs(got! - want), `got ${got}, expected ${want}`).toBeLessThanOrEqual(within);
};

/** IRR by halving the range until it is pinned down, written without the engine. `at` gives the years; left out, the flows are yearly. */
export function slowIrr(flows: readonly number[], at: readonly number[] = flows.map((_, i) => i)): number {
  const worth = (r: number) => flows.reduce((a, x, i) => a + x / (1 + r) ** at[i], 0);
  let lo = -0.9999, hi = 100;
  for (let i = 0; i < 300; i++) { const mid = (lo + hi) / 2; if (worth(mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** What is wrong with a sentence the engine wrote: the handbook’s rules, whole sentences, and "an $8m" but "a $10m". */
export function badly(s: string, at = ''): string[] {
  const words = text(s), out = problems(s, at);
  if (!/^[A-Z$\d“]/.test(words) || !/[.?!]$/.test(words)) out.push(`${at}: not a whole sentence: ${s}`);
  if (/\ba \$?(?:8|1[18](?![\d,]))/i.test(words)) out.push(`${at}: needs "an": ${s}`);
  if (/\ban \$?(?!8|1[18](?![\d,]))\d/i.test(words)) out.push(`${at}: needs "a": ${s}`);
  if (/(?<![\d.,])1 (?:years|months|days|times|points|turns|shares)\b|\$0m\b|\$-|--|\.\./.test(words)) out.push(`${at}: odd number or stop: ${s}`);
  if (/\d\.\d{4,}(?! of a buyer share)/.test(words)) out.push(`${at}: too many decimals: ${s}`); // exchange ratios are always quoted to four
  if (/'/.test(words)) out.push(`${at}: straight apostrophe: ${s}`);
  if (/\bnot\b[^.]*\bbut\b/i.test(words)) out.push(`${at}: says what it is not: ${s}`);
  return out;
}
/** The same for worked steps, math included. */
export const badSteps = (steps: readonly { label?: string; say: string; math?: string; value?: number | null }[], at = ''): string[] => steps.flatMap((s, i) => [
  ...badly(s.say, `${at} step ${i}`), ...(s.math ? mathProblems(s.math, `${at} step ${i}`) : []), ...(s.label ? problems(s.label, `${at} label ${i}`) : []),
  ...(s.value !== undefined && s.value !== null && !Number.isFinite(s.value) ? [`${at} step ${i}: ${s.label} is not a number`] : []),
]);
