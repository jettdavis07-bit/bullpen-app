/** The check every lesson has to pass is only worth something if it notices mistakes. Each test here breaks a good lesson in one way. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import type { Lesson, LessonStep, Play } from '~/core/lesson';
import { Rng } from '~/core/rng';
import { ask, dial, keep, out, play, scene, solution, step, text } from '~/learn/kit';
import { honestMinutes, lessonProblems } from './lesson-check';

const words = (n: number) => `${Array.from({ length: n }, (_, i) => `word${i}`).join(' ')}.`;
const question = (rng: Rng): Draft => { const a = rng.int(2, 9); return { kind: 'number', prompt: `What is twice ${a}?`, fields: [{ id: 'x', label: 'Twice', unit: 'num', answer: 2 * a }], solution: solution(`It is ${2 * a}.`, [step('Double it.', `2 * ${a} = ${2 * a}`)]) }; };
const dials: Play = {
  title: 'Try it', text: 'Move the dial.', dials: [dial('a', 'Sales', 'usdm', 10, [0, 50, 5]), dial('b', 'Costs', 'usdm', 10, [0, 50, 5])],
  work: (v) => ({ out: [out('Profit', v.a - v.b, { strong: true })], say: v.a > v.b ? 'There is a profit.' : 'There is no profit.' }),
  goal: { text: 'Make a profit of $20m.', done: (v) => v.a - v.b === 20, hint: 'Sell more.', after: 'Sales are $20m above costs.' },
};
const line = [text('A company sells coffee.'), ask(question), play(dials), scene(['renata', 'What did it earn?'], ['theo', 'Sales less costs.']), ask({ kind: 'word', prompt: 'What is left after costs?', label: 'Word', accept: ['profit'], solution: solution('Profit.', [step('It is what is left.')]) }), keep('Profit is what is left after costs.')];
const good: Lesson = { id: 'acct.is', title: 'What is profit?', blurb: 'What is left after costs.', minutes: 3, steps: line };
const PATH = '../../src/content/lessons/acct/is.ts';
const on = (change: Partial<Lesson>, path = PATH) => lessonProblems({ ...good, ...change }, path).join('\n');
const swap = (i: number, s: LessonStep) => on({ steps: line.map((x, j) => (j === i ? s : x)) });
const playing = (p: Partial<Play>) => swap(2, play({ ...dials, ...p }));

it('finds nothing wrong with a good lesson', () => {
  expect(lessonProblems(good, PATH)).toEqual([]);
  expect(honestMinutes(good)).toBeCloseTo((75 + 25) / 60 + 1 + 41 / 200, 1);
});

describe('the lesson as a whole', () => {
  it('is filed where its skill says', () => {
    expect(on({ id: 'acct.bs' })).toMatch(/filed in acct\/is.ts, but its id is acct.bs/);
    expect(on({}, '../../src/content/lessons/ev/is.ts')).toMatch(/filed in ev/);
    expect(on({ id: 'acct.nothing' as never })).toMatch(/not a skill/);
  });
  it('has five to fourteen steps and one thing to keep, at the end', () => {
    expect(on({ steps: [line[0], line[1], line[2], line[5]] })).toMatch(/4 steps/);
    expect(on({ steps: line.slice(0, 5) })).toMatch(/0 keep steps/);
    expect(on({ steps: [line[5], ...line] })).toMatch(/2 keep steps/);
    expect(on({ steps: [...line.slice(0, 4), line[5], line[4]] })).toMatch(/the last step is try/);
    expect(swap(5, keep('One thing. And another. And a third.'))).toMatch(/3 sentences/);
    expect(swap(5, keep('It cost $1.2bn, or 8.5x. Sales were $4m.'))).toBe('');
  });
  it('never leaves the reader with nothing to do for three steps', () => {
    expect(on({ steps: [text('One.'), text('Two.'), line[0], ...line.slice(1)] })).toMatch(/steps 1 to 3 give the reader nothing to do/);
    expect(on({ steps: [...line.slice(0, 5), text('One.'), text('Two.'), line[5]] })).toMatch(/steps 6 to 8 give/);
    expect(on({ steps: [text('One.'), ...line] })).toBe('');
  });
  it('is honest about how long it takes', () => {
    expect(on({ minutes: 7 })).toMatch(/honest estimate is 2\.9/);
    expect(on({ minutes: 2 })).toMatch(/3 to 10/);
    expect(on({ minutes: 3.5 })).toMatch(/whole minutes/);
    expect(swap(0, text(words(900)))).toMatch(/honest estimate/);
  });
  it('does not say the same thing twice, because a kept place could not tell the two apart', () => {
    expect(on({ steps: [line[0], line[1], line[0], ...line.slice(2)] })).toMatch(/steps 1 and 3 say the same thing/);
  });
});

describe('the words', () => {
  it('are checked wherever they are', () => {
    const dash = 'A long dash — here.', seen = /long dash/;
    expect(on({ title: dash })).toMatch(seen); expect(on({ blurb: dash })).toMatch(seen); expect(swap(0, text(dash))).toMatch(seen);
    expect(swap(0, { type: 'show', text: dash, block: { type: 'text', text: 'Fine.' } })).toMatch(seen);
    expect(swap(0, { type: 'show', block: { type: 'text', text: dash } })).toMatch(seen);
    expect(swap(0, { type: 'show', block: { type: 'text', text: 'Fine.' }, after: dash })).toMatch(seen);
    expect(swap(3, scene(['theo', dash]))).toMatch(seen);
    expect(swap(3, { type: 'walk', title: 'Slowly', lines: [{ say: 'One.' }, { say: dash }] })).toMatch(seen);
    expect(swap(5, keep(dash))).toMatch(seen);
    for (const p of [{ title: dash }, { text: dash }, { goal: { ...dials.goal!, text: dash } }, { goal: { ...dials.goal!, hint: dash } }, { goal: { ...dials.goal!, after: dash } }] as Partial<Play>[]) expect(playing(p)).toMatch(seen);
    expect(playing({ work: (v) => ({ ...dials.work(v), say: v.a > 40 ? dash : 'Fine.' }) })).toMatch(seen);
    expect(playing({ dials: [{ ...dials.dials[0], label: dash }, dials.dials[1]] })).toMatch(seen);
    for (const word of ['more', 'less', 'higher', 'fewer']) expect(playing({ work: (v) => ({ ...dials.work(v), say: v.a > 40 ? `Costs come to $14.9m, ${word} than the rent of $14.9m.` : 'Costs come to $14.9m, more than the rent of $14m.' }) })).toMatch(/more or less than itself/);
    expect(playing({ work: (v) => ({ ...dials.work(v), say: 'Costs are $5m, more than last year. Sales are $5m.' }) })).toBe('');
    expect(swap(4, ask({ ...(question(new Rng(1)) as Draft), hints: [dash] }))).toMatch(seen);
    expect(swap(4, ask({ kind: 'recall', prompt: 'Say it.', points: [{ id: 'a', text: 'One.', must: true }, { id: 'b', text: 'Two.' }], follow: [{ ask: 'And?', answer: dash }], solution: solution('It.', [step('It.')]) }))).toMatch(seen);
  });
  it('are short when someone is speaking', () => {
    expect(swap(3, scene(['dana', words(50)]))).toMatch(/50 words/);
    expect(swap(3, scene(['dana', words(49)]))).toBe('');
  });
  it('have sums that can be drawn', () => { expect(swap(3, { type: 'walk', title: 'Slowly', lines: [{ say: 'One.', math: '2 * (3' }, { say: 'Two.' }] })).toMatch(/math/); });
});

describe('the questions', () => {
  it('hold for every draw, not only the first', () => {
    const sometimes = (rng: Rng): Draft => { const t = question(rng); return rng.chance(0.2) && t.kind === 'number' ? { ...t, fields: [{ ...t.fields[0], answer: NaN }] } : t; };
    expect(swap(1, ask(sometimes))).toMatch(/no finite answer/);
  });
  it('take their chances from the seed', () => {
    let n = 0;
    expect(swap(1, ask((rng) => ({ ...question(rng), prompt: `Question number ${n++}?` }) as Draft))).toMatch(/same seed gives a different question/);
  });
  it('do not give the answer away by its length', () => {
    const o = (long: string): Draft => ({ kind: 'choice', prompt: 'Which?', options: [{ text: long, correct: true }, { text: 'No change.' }, { text: 'It falls.' }], solution: solution('That.', [step('So.')]) });
    expect(swap(4, ask(o('It rises by a good deal, because the customers pay.')))).toMatch(/much longer/);
    expect(swap(4, ask(o('It rises.')))).toBe('');
  });
  it('give numbers exactly as they show them', () => {
    const given = (value: number, unit: 'usdm' | 'pct', decimals?: number) => swap(4, ask({ ...(question(new Rng(1)) as Draft), show: [{ type: 'facts', items: [{ label: 'Costs', value, unit, decimals }] }] }));
    expect(given(112.5, 'usdm', 0)).toMatch(/shown as \$113m but is really 112.5/);
    expect(given(112.5, 'usdm')).toBe('');
    expect(given(0.1237, 'pct', 0)).toMatch(/shown as 12%/);
    expect(given(0.125, 'pct')).toBe('');
    expect(swap(4, ask({ ...(question(new Rng(1)) as Draft), show: [{ type: 'table', rows: [['Costs', 1 / 3]] }] }))).toMatch(/Costs is shown as 0.3/);
  });
});

describe('the things to play with', () => {
  it('have dials that can land on every value they show', () => {
    expect(playing({ dials: [{ ...dials.dials[0], value: 12 }, dials.dials[1]] })).toMatch(/dial a starts at 12/);
    expect(playing({ dials: [{ ...dials.dials[0], value: 60 }, dials.dials[1]] })).toMatch(/starts at 60/);
    expect(playing({ dials: [{ ...dials.dials[0], max: 52 }, dials.dials[1]] })).toMatch(/do not all land/);
    expect(playing({ dials: [{ ...dials.dials[0], min: 50 }, dials.dials[1]] })).toMatch(/nowhere to go/);
    expect(playing({ dials: [dials.dials[0], { ...dials.dials[1], id: 'a' }] })).toMatch(/share an id/);
    expect(playing({ dials: [...dials.dials, ...['c', 'd', 'e'].map((id) => dial(id, id, 'num', 1, [0, 2, 1]))] })).toMatch(/5 dials/);
    expect(playing({ dials: [...dials.dials, dial('c', 'Weather', 'num', 1, [0, 2, 1])] })).toMatch(/dial c changes nothing/);
  });
  it('give numbers at every setting, with the same labels in the same order', () => {
    expect(playing({ work: (v) => ({ out: [out('Margin', (v.a - v.b) / v.a)] }) })).toMatch(/Margin is/);
    expect(playing({ work: (v) => ({ out: v.a > 30 ? [out('Loss', v.a - v.b)] : [out('Profit', v.a - v.b)] }) })).toMatch(/started as Profit/);
    expect(playing({ work: (v) => ({ out: v.a > 30 ? [out('Costs', v.b), out('Sales', v.a)] : [out('Sales', v.a), out('Costs', v.b)] }) })).toMatch(/same order/);
    expect(playing({ work: (v) => ({ out: [out('Profit', v.a - v.b), out('Profit', v.a)] }) })).toMatch(/share a label/);
    expect(playing({ work: (v) => ({ out: [out('Sales', v.a, { strong: true }), out('Costs', v.b, { strong: true })] }) })).toMatch(/more than one result/);
    expect(playing({ work: () => ({ out: [] }) })).toMatch(/no results/);
    let n = 0;
    expect(playing({ work: (v) => ({ out: [out('Profit', v.a - v.b + n++)] }) })).toMatch(/two different results/);
  });
  it('have charts and tables that hold together', () => {
    expect(playing({ work: (v) => ({ ...dials.work(v), chart: { kind: 'line', x: [1, 2, 3], series: [{ name: 'Sales', values: v.a > 40 ? [1, 2] : [1, 2, 3] }] } }) })).toMatch(/chart lengths/);
    expect(playing({ work: (v) => ({ ...dials.work(v), table: { type: 'table', rows: v.a > 40 ? [['a', 1], ['b']] : [['a', 1], ['b', 2]] } }) })).toMatch(/uneven table/);
  });
  it('have a goal that is neither met at the start nor out of reach', () => {
    const goal = (done: (v: Record<string, number>) => boolean) => playing({ goal: { ...dials.goal!, done } });
    expect(goal((v) => v.a === 10)).toMatch(/before anyone touches/);
    expect(goal((v) => v.a > 50)).toMatch(/no setting/);
    expect(goal((v) => v.a === 50 && v.b === 0)).toBe('');
  });
});
