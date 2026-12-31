/** For answers worked out on paper. The sum is in the comment next to each one, and `within` is how far off the rounding on paper may be. */
import { expect } from 'vitest';
import { text } from '~/core/rich';
import type { Working } from '~/finance/tvm';
import { badWorking } from '../valuation/helpers';

export function hand(what: string, engine: number | null | undefined, paper: number, within = 1e-9): void {
  expect(engine, what).not.toBeNull();
  expect(Math.abs(engine! - paper), `${what}: the engine says ${engine}, paper says ${paper}`).toBeLessThanOrEqual(within);
}
/** A large answer printed with no decimals was rounded, and sometimes its parts were too. So the line may add up to the printed number or to the exact one behind it. */
function eitherWay(s: Working, where: string): string[] {
  const tail = / = (-?)(\$?)([\d,]+)$/.exec(s.math ?? '');
  if (!tail || Math.abs(s.value) < 100) return badWorking([s], where);
  const whole = Math.round(Math.abs(s.value)), exact = { ...s, math: s.math!.slice(0, tail.index) + ` = ${tail[1]}${tail[2]}${Math.abs(s.value).toFixed(6)}` };
  if (Number(tail[3].replace(/,/g, '')) !== whole) return [`${where} ${s.label} is ${s.value} and its math ends elsewhere: ${s.math}`];
  const printed = badWorking([{ ...s, value: Math.sign(s.value) * whole }], where);
  return printed.length ? badWorking([exact], where) : [];
}
/** Lines of working that read well, whose math parses and adds up, and that end on the number they claim. */
export const wellWritten = (steps: readonly Working[], where = ''): void => expect(steps.flatMap((s) => eitherWay(s, where))).toEqual([]);
/** One of the steps, once all of them are found to be well written. */
export const step = (x: { steps: readonly Working[] }, label: string): Working => { wellWritten(x.steps); const s = x.steps.find((y) => y.label === label); expect(s, `${label} is not in ${x.steps.map((y) => y.label).join(', ')}`).toBeDefined(); return s!; };
/** What it says. */
export const says = (x: { steps: readonly Working[] }, label: string): string => text(step(x, label).say);
