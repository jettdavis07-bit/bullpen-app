// @vitest-environment happy-dom
/** The lesson page itself, with a small lesson made for the purpose: moving on, coming back, finishing, and a lesson that has changed. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { done, isDone, mind } from '~/core/app';
import type { Lesson } from '~/core/lesson';
import { go } from '~/core/router';
import { bookmarks } from '~/learn/bookmarks';
import { ask, dial, keep, out, play, scene, solution, step, text } from '~/learn/kit';
import { LessonPage } from '~/learn/LessonPage';
import { Keypad } from '~/ui/Keypad';

const lesson: Lesson = {
  id: 'acct.is', title: 'What is profit?', blurb: 'What is left after costs.', minutes: 3,
  steps: [
    text('A company sells coffee.'),
    ask((rng) => { const a = rng.int(100, 999); return { kind: 'choice', fixed: true, prompt: `Sales are ${a} and costs are nothing. What is the profit?`, options: [{ text: `${a}`, correct: true }, { text: `${a + 1}` }], solution: solution(`${a}.`, [step('Nothing comes off.')]) }; }),
    play({ title: 'Try it', dials: [dial('a', 'Sales', 'usdm', 10, [0, 50, 10])], work: (v) => ({ out: [out('Profit', v.a - 10)] }), goal: { text: 'Make a profit.', done: (v) => v.a > 10, after: 'Sales are above costs now.' } }),
    { type: 'walk', title: 'Slowly', lines: [{ say: 'First line.' }, { say: 'Second line.' }] },
    scene(['theo', 'So that is profit.']),
    keep('Profit is what is left after costs.'),
  ],
};
const shelf = vi.hoisted(() => ({ now: null as unknown }));
vi.mock('~/generated/catalog', () => ({ rows: [], lessonList: [{ id: 'acct.is', title: 'What is profit?', blurb: 'What is left after costs.', minutes: 3 }, { id: 'acct.bs', title: 'What is a balance sheet?', blurb: 'What it owns and owes.', minutes: 4 }], modelList: [{ id: 'acct.one-year', kind: 'lab', title: 'One year, three statements', blurb: 'Fill in a year.', skills: ['acct.is'], level: 1, minutes: 12 }] }));
vi.mock('~/practice/library', () => ({ lessonFor: async (id: string) => (id === 'acct.is' ? shelf.now : null) }));

/** Long enough for a page that has just been drawn to start listening for keys. */
const settle = () => new Promise((f) => setTimeout(f, 120));
const open = async (arg: string | undefined = 'acct-is') => { go('lesson', arg || undefined, { replace: true }); const r = render(<LessonPage />); await waitFor(() => expect(r.container.querySelector('h1, .empty')).toBeTruthy()); await settle(); return r; };
const at = (r: { container: Element }) => r.container.querySelector('.session-count')?.textContent;
const enter = () => fireEvent.keyDown(document.body, { key: 'Enter' });
const steps = (r: { container: Element }) => r.container.querySelectorAll('.step').length;

beforeEach(() => { shelf.now = lesson; Element.prototype.scrollIntoView = () => {}; window.scrollTo = () => {}; });
afterEach(() => { cleanup(); bookmarks.remove('acct.is'); done.remove('lesson:acct.is'); });

it('goes on a step at a time, waits at a question, and is done at the end', async () => {
  const r = await open();
  expect([at(r), steps(r)]).toEqual(['1 of 6', 1]);
  enter(); await waitFor(() => expect(at(r)).toBe('2 of 6'));
  enter(); expect(at(r)).toBe('2 of 6');
  const before = mind().skills.get('acct.is')!.tries;
  fireEvent.click(r.getAllByRole('radio')[0]); fireEvent.click(r.getByRole('button', { name: 'Check' }));
  await waitFor(() => expect(r.container.querySelector('#next')).toBeTruthy());
  expect(mind().skills.get('acct.is')!.tries).toBe(before + 1);
  fireEvent.click(r.container.querySelector('#next')!); await waitFor(() => expect(at(r)).toBe('3 of 6'));
  enter(); await waitFor(() => expect(at(r)).toBe('4 of 6')); // The goal is not met, and that is no reason to stop anyone.
  expect(r.container.querySelectorAll('.walk li').length).toBe(1);
  enter(); await waitFor(() => expect(r.container.querySelectorAll('.walk li').length).toBe(2));
  enter(); await waitFor(() => expect(at(r)).toBe('5 of 6'));
  expect(isDone('lesson', 'acct.is')).toBe(false);
  enter(); await waitFor(() => expect(r.container.querySelector('.lesson-end')).toBeTruthy());
  expect(r.container.querySelector('.lesson-keep')!.textContent).toBe('Profit is what is left after costs.');
  expect(r.container.querySelector('.lesson-next')!.textContent).toContain('What is a balance sheet?');
  expect(r.container.querySelector('.lesson-end')!.textContent).toContain('Build it in a spreadsheet, 12 min');
  expect(isDone('lesson', 'acct.is')).toBe(true);
  expect(bookmarks.one('acct.is')).toBeUndefined();
});

it('comes back to the same step and the same numbers', async () => {
  let r = await open();
  enter(); await waitFor(() => expect(at(r)).toBe('2 of 6'));
  const asked = r.container.querySelector('.task')!.textContent;
  cleanup(); r = await open();
  expect([at(r), steps(r)]).toEqual(['2 of 6', 2]);
  expect(r.container.querySelector('.task')!.textContent).toBe(asked);
});

it('finds the place again in a lesson that has changed', async () => {
  let r = await open();
  enter(); await waitFor(() => expect(at(r)).toBe('2 of 6'));
  cleanup(); shelf.now = { ...lesson, steps: [text('A new first step.'), ...lesson.steps] };
  r = await open();
  expect(at(r)).toBe('3 of 7');
  expect(r.container.querySelector('.task')).toBeTruthy();
});

it('shows everything once it is done, and can be taken again', async () => {
  done.put('lesson:acct.is', { kind: 'lesson', at: 1, times: 1 });
  const r = await open();
  expect([at(r), steps(r)]).toEqual(['6 steps', 5]);
  expect(r.container.querySelector('.task')).toBeNull();
  expect(r.container.querySelectorAll('.walk li').length).toBe(2);
  fireEvent.click(r.getByRole('button', { name: /one step at a time/ }));
  await waitFor(() => expect([at(r), steps(r)]).toEqual(['1 of 6', 1]));
  expect(isDone('lesson', 'acct.is')).toBe(true);
});

it('says so when a goal is met, and not while a dial is only passing', async () => {
  const r = await open();
  enter(); await waitFor(() => expect(at(r)).toBe('2 of 6'));
  fireEvent.click(r.getAllByRole('radio')[0]); fireEvent.click(r.getByRole('button', { name: 'Check' })); await waitFor(() => expect(r.container.querySelector('#next')).toBeTruthy());
  fireEvent.click(r.container.querySelector('#next')!); await waitFor(() => expect(at(r)).toBe('3 of 6'));
  const dial = r.container.querySelector('input[type=range]')!, goal = () => r.container.querySelector('.goal')!.textContent;
  fireEvent.input(dial, { target: { value: '30' } }); await settle(); fireEvent.input(dial, { target: { value: '10' } });
  await new Promise((f) => setTimeout(f, 450)); expect(goal()).toBe('Make a profit.');
  fireEvent.input(dial, { target: { value: '30' } });
  await waitFor(() => expect(goal()).toContain('Sales are above costs now.'));
  fireEvent.click(r.getByRole('button', { name: 'Put the dial back' }));
  await waitFor(() => expect((r.container.querySelector('input[type=range]') as HTMLInputElement).value).toBe('10'));
  await waitFor(() => expect(r.container.querySelector('.play-read-now')!.textContent).toBe('$0.0m'));
  expect(goal()).toContain('Sales are above costs now.');
});

it('brings the results up again when the words of a goal cover them', async () => {
  const rect = Element.prototype.getBoundingClientRect, by = window.scrollBy, moves: number[] = [];
  Element.prototype.getBoundingClientRect = function (this: Element) {
    // A phone: the panel of dials starts at 400, and at 300 once its words are longer. The results end at 390.
    const [top, bottom] = this.matches('.play-dials') ? [this.querySelector('.goal-met') ? 300 : 400, 640] : this.matches('.reads') ? [200, 390] : [0, 0];
    return { top, bottom, left: 0, right: 360, width: 360, height: bottom - top, x: 0, y: top, toJSON() {} };
  };
  window.scrollBy = ((o: ScrollToOptions) => void moves.push(o.top!)) as never;
  shelf.now = { ...lesson, steps: [lesson.steps[2], keep('Profit is what is left after costs.')] };
  try {
    const r = await open();
    fireEvent.input(r.container.querySelector('input[type=range]')!, { target: { value: '30' } });
    await settle(); expect(moves).toEqual([]);
    await waitFor(() => expect(r.container.querySelector('.goal-met')).toBeTruthy()); await settle();
    expect(moves.at(-1)).toBe(90);
  } finally { Element.prototype.getBoundingClientRect = rect; window.scrollBy = by; }
});

it('starts each quick question with an empty cell when the number pad is up', async () => {
  const real = window.matchMedia;
  window.matchMedia = ((q: string) => ({ matches: q.includes('coarse'), addEventListener() {}, removeEventListener() {} })) as never;
  shelf.now = { ...lesson, steps: [ask({ kind: 'rapid', prompt: 'Quick ones.', items: [1, 2, 3].map((n) => ({ ask: `What is twice ${n}?`, answer: 2 * n, unit: 'num' as const })), solution: solution('2, 4, 6.', [step('Double each one.')]) }), keep('Doubling is adding it to itself.')] };
  go('lesson', 'acct-is', { replace: true });
  const r = render(<><LessonPage /><Keypad /></>), press = (name: string) => fireEvent.click(r.getByRole('button', { name })), cell = () => r.container.querySelector<HTMLInputElement>('.rapid input')!;
  try {
    await waitFor(() => expect(r.queryByRole('button', { name: 'Start' })).toBeTruthy()); press('Start');
    await waitFor(() => expect(cell()).toBeTruthy()); cell().focus();
    await waitFor(() => expect(r.container.querySelector('.pad')).toBeTruthy()); press('5');
    await waitFor(() => expect(cell().value).toBe('5'));
    fireEvent.click(r.container.querySelector('.pad-go')!);
    await waitFor(() => expect(r.container.querySelector('.rapid')!.textContent).toContain('2 of 3')); await settle();
    expect(cell().value).toBe(''); press('7');
    await waitFor(() => expect(cell().value).toBe('7'));
  } finally { window.matchMedia = real; }
});

it('lists what there is, and says when there is no such lesson', async () => {
  const r = await open('');
  expect(r.container.querySelectorAll('.lesson-row').length).toBe(2);
  expect(r.container.querySelector('.lead')!.textContent).toContain('What is profit?');
  cleanup();
  for (const name of ['acct-bs', 'nowhere']) { const q = await open(name); await waitFor(() => expect(q.container.querySelector('.empty')?.textContent).toContain('There is no lesson on this yet.')); cleanup(); }
});
