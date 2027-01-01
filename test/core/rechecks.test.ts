/** What the second retest of the 151 findings found in the marking: an answer that is right and marked wrong without a word, and a wrong one that counted as right. */
import { describe, expect, it } from 'vitest';
import { check, type Verdict } from '~/core/check';
import type { Draft } from '~/core/exercise';
import type { Unit } from '~/core/fmt';
import { text } from '~/core/rich';
import { questions as basics } from '~/content/questions/energy/basics';

const solution = { answer: 'x', steps: [] };
const field = (answer: number, unit: Unit, typed: string): Verdict => check({ kind: 'number', prompt: '', solution, fields: [{ id: 'a', label: 'A', unit, answer }] } as Draft, { kind: 'number', values: { a: typed } });
const guess = (answer: number, factor: number, typed: string, unit: Unit = 'int'): Verdict => check({ kind: 'estimate', prompt: '', solution, label: '', unit, answer, factor } as Draft, { kind: 'estimate', value: typed });
const note = (v: Verdict): string => text(v.marks[0].note ?? '');

describe('a number with its zeros', () => {
  it.each<[number, Unit, string, RegExp]>([[3.8, 'usdb', '3800000000', /bn already stands for billions/], [122, 'shares', '122000000', /m already stands for millions/], [27.7, 'usdm', '28000000', /m already stands for millions/]])('%d in %s, typed %s', (answer, unit, typed, want) => {
    const v = field(answer, unit, typed);
    expect(v.right).toBe(false); expect(note(v)).toMatch(want);
  });
  it('a whole number below $10m is told how many decimals count', () => {
    expect(note(field(5.9, 'usdm', '6'))).toBe('That is the right number, rounded. Below $10m, give one decimal.');
    expect(field(27.7, 'usdm', '28').right).toBe(true);
  });
  it('a zero is not called a slip of any size', () => expect(note(field(0.004, 'usdm', '0'))).not.toMatch(/times too/));
});

describe('an estimate', () => {
  it('is never nearly right and wrong at once', () => {
    expect(text(guess(180, 1.1, '162', 'usdm').headline)).not.toMatch(/Almost exactly/);
    expect(text(guess(180, 1.1, '175', 'usdm').headline)).toBe('Almost exactly.');
  });
  it('that is wrong stays under the 0.8 from which an answer counts as right', () => {
    for (const typed of ['1150', '1200', '1500', '2000']) { const v = guess(1000, 1.1, typed); expect(v.right, typed).toBe(false); expect(v.score, typed).toBeLessThan(0.8); }
  });
});

it('a forecast for oil names who made it and what it assumes', () => {
  const q = basics.find((x) => x.id === 'energy.basics-09')!;
  expect(text(q.short)).toMatch(/International Energy Agency .* if governments do/); expect(text(q.short)).toMatch(/OPEC and its partners set output targets/);
});
