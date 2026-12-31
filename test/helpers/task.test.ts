/** The checker is only worth something if it catches things. */
import { expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import { taskProblems } from './task';
import { problems } from './text';

const solution = { answer: 'It is 4.', steps: [{ say: 'Two and two.' }] };
it('catches broken questions', () => {
  const bad: [Draft, RegExp][] = [
    [{ kind: 'number', prompt: 'What is it?', solution, fields: [{ id: 'a', label: 'A', unit: 'usdm', answer: NaN }] }, /finite/],
    [{ kind: 'number', prompt: 'What is it?', solution, fields: [{ id: 'a', label: 'A', unit: 'usdm', answer: 100, traps: [{ value: 100.04, note: 'Too close.' }] }] }, /close enough/],
    [{ kind: 'choice', prompt: 'Which?', solution, options: [{ text: 'a', correct: true }, { text: 'b', correct: true }] }, /2 right/],
    [{ kind: 'flow', prompt: 'Walk it.', solution, lines: [{ id: 'assets', part: 'bs', label: 'Assets', answer: 5, ask: true }, { id: 'claims', part: 'bs', label: 'Claims', answer: 4, ask: true }] }, /does not balance/],
    [{ kind: 'recall', prompt: 'Why?', solution, points: [{ id: 'a', text: 'One' }, { id: 'b', text: 'Two' }] }, /must-have/],
    [{ kind: 'number', prompt: 'It is $NaNm.', solution, fields: [{ id: 'a', label: 'A', unit: 'usdm', answer: 1 }] }, /broken value/],
  ];
  for (const [t, re] of bad) expect(taskProblems(t).join('\n')).toMatch(re);
});
it('catches writing problems', () => {
  expect(problems('A fine sentence about [[EBITDA]] for $10m.')).toEqual([]);
  for (const s of ['An $18m loan, a $1.8m loan and a $180m loan', 'an 8-K, an 80% stake and a 1,800-acre farm', 'It fell by $0.5m, from $31.50 to $31', 'a $31.5m plant']) expect(problems(s)).toEqual([]);
  for (const s of ['Cash — the king', 'Up → down', 'The [[wobble]] rate', '**Half bold', 'A robust model', 'the the end', 'Gets a $18m power bill', 'a 8% rise', 'an $1.8m loan', 'Cash rose by only $0m', 'It costs $31.5 a share']) expect(problems(s).length).toBeGreaterThan(0);
});
