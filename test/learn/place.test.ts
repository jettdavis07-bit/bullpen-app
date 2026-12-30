import { describe, expect, it } from 'vitest';
import { build } from '~/core/exercise';
import type { Lesson, LessonStep } from '~/core/lesson';
import { chance, pack, think, unpack } from '~/core/mastery';
import { Rng } from '~/core/rng';
import { answer, atEnd, begin, bookmark, itemFor, markOf, moveOn, openAt, type Visit } from '~/learn/place';

const text = (words: string): LessonStep => ({ type: 'text', text: words });
const question = (prompt: string): LessonStep => ({ type: 'try', task: { kind: 'word', prompt, label: 'Word', accept: ['yes'], solution: { answer: 'Yes.', steps: [{ say: 'Yes.' }] } } });
const A = text('One'), B = question('Two?'), C = text('Three'), D = question('Four?'), E = text('Five'), KEEP: LessonStep = { type: 'keep', text: 'Keep it.' };
const steps: Lesson['steps'] = [A, B, C, D, E, KEEP];
/** Someone who got this far and answered these on the way. */
const upTo = (at: number, answered: number[] = []): Visit => ({ at, seed: 7, answered, whole: false });
const saved = (at: number, answered: number[] = []) => bookmark(steps, upTo(at, answered), 1000);

describe('going through a lesson', () => {
  it('starts at the first step and goes on one at a time until the last', () => {
    let v = openAt(steps, undefined, false, 5);
    expect(v).toEqual({ at: 0, seed: 5, answered: [], whole: false });
    for (let i = 1; i < steps.length; i++) { expect(atEnd(steps, v)).toBe(false); v = moveOn(steps, v); expect(v.at).toBe(i); }
    expect(atEnd(steps, v)).toBe(true);
    expect(moveOn(steps, v)).toBe(v);
  });
  it('remembers an answer once', () => {
    const v = answer(answer(upTo(1), 1), 1);
    expect(v.answered).toEqual([1]);
    expect(answer(v, 3).answered).toEqual([1, 3]);
  });
});

describe('coming back', () => {
  it('opens where it was left, with the same numbers and the same answers', () => {
    for (const at of [0, 1, 2, 3, 4]) expect(openAt(steps, saved(at, at > 1 ? [1] : []), false, 99)).toEqual({ at, seed: 7, answered: at > 1 ? [1] : [], whole: false });
  });
  it('shows everything once it was finished, with fresh numbers', () => {
    expect(openAt(steps, undefined, true, 99)).toEqual({ at: 5, seed: 99, answered: [], whole: true });
  });
  it('goes back to the middle of a second time through, though it was finished before', () => {
    expect(openAt(steps, saved(2), true, 99)).toMatchObject({ at: 2, whole: false });
  });
  it('starts again when what was saved makes no sense', () => {
    for (const bad of [{}, { steps: [] }, { steps: 'x' }, { steps: ['nothing', 'like', 'this'], seed: 7 }]) expect(openAt(steps, bad as never, false, 5).at).toBe(0);
  });
});

describe('a lesson that has changed since', () => {
  const NEW = text('Added later');
  it('finds the same step after something is added before it', () => {
    expect(openAt([A, NEW, B, C, D, E, KEEP], saved(3, [1]), false, 0)).toMatchObject({ at: 4, answered: [2] });
  });
  it('finds the same step after something before it is taken out', () => {
    expect(openAt([A, C, D, E, KEEP], saved(3, [1]), false, 0)).toMatchObject({ at: 2, answered: [] });
  });
  it('stays on a step that was reworded', () => {
    expect(openAt([A, B, text('Three, said better'), D, E, KEEP], saved(2, [1]), false, 0)).toMatchObject({ at: 2, answered: [1] });
  });
  it('goes to what comes next when the step is gone', () => {
    expect(openAt([A, B, D, E, KEEP], saved(2, [1]), false, 0)).toMatchObject({ at: 2, answered: [1] });
  });
  it('forgets an answer to a question that was reworded', () => {
    expect(openAt([A, question('Two, asked better?'), C, D, E, KEEP], saved(3, [1]), false, 0)).toMatchObject({ at: 3, answered: [] });
  });
  it('never opens on the last step, because only going on finishes a lesson', () => {
    expect(openAt([A, B, C, KEEP], saved(4, [1, 3]), false, 0)).toMatchObject({ at: 2 });
    expect(openAt([A, B, C, KEEP], saved(3, [1, 3]), false, 0)).toMatchObject({ at: 2, answered: [1] });
  });
  it('starts again when nothing is left of it', () => {
    expect(openAt([text('New'), text('Lesson'), KEEP], saved(3), false, 0)).toMatchObject({ at: 0, answered: [] });
  });
});

describe('marks', () => {
  it('are the same for the same words and different for different ones, whatever the kind', () => {
    const kinds: LessonStep[] = [
      A, KEEP, B, D,
      { type: 'show', block: { type: 'facts', items: [{ label: 'Cash', value: 1 }] } }, { type: 'show', block: { type: 'facts', items: [{ label: 'Cash', value: 2 }] } },
      { type: 'scene', lines: [{ who: 'theo', text: 'Hello.' }] }, { type: 'scene', lines: [{ who: 'dana', text: 'Hello.' }] },
      { type: 'walk', title: 'Slowly', lines: [{ say: 'First.' }] }, { type: 'walk', title: 'Slowly', lines: [{ say: 'First.' }, { say: 'Second.' }] },
      { type: 'play', play: { title: 'Dials', dials: [{ id: 'a', label: 'A', unit: 'num', value: 1, min: 0, max: 2, step: 1 }], work: () => ({ out: [] }) } }, { type: 'play', play: { title: 'Dials', dials: [{ id: 'b', label: 'A', unit: 'num', value: 1, min: 0, max: 2, step: 1 }], work: () => ({ out: [] }) } },
      { type: 'text', text: 'Keep it.' },
    ];
    expect(new Set(kinds.map(markOf)).size).toBe(kinds.length);
    expect(kinds.map(markOf)).toEqual(kinds.map((s) => markOf(structuredCloneOf(s))));
  });
  it('do not depend on the numbers a question happens to draw', () => {
    const drawn: LessonStep = { type: 'try', task: (rng: Rng) => ({ kind: 'word', prompt: `What is ${rng.int(1, 1e6)}?`, label: 'Word', accept: ['a number'], solution: { answer: 'A number.', steps: [{ say: 'It is.' }] } }) };
    expect(markOf(drawn)).toBe(markOf(drawn));
  });
});
/** A copy that shares no objects. Functions are kept as they are. */
const structuredCloneOf = <T>(x: T): T => (Array.isArray(x) ? x.map(structuredCloneOf) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, structuredCloneOf(v)])) : x) as T;

describe('what a lesson answer says about someone', () => {
  const item = itemFor({ id: 'acct.link' }, 2), at = Date.UTC(2026, 0, 5, 15);
  const given = (right: boolean) => unpack(JSON.parse(JSON.stringify(pack({ item, skills: ['acct.link'], level: 1, seed: 7, score: right ? 1 : 0, right, ms: 20_000, hints: 0, where: 'lesson' }))), at);
  it('is kept under the lesson, the step and the skill, as a warm-up', () => {
    expect(item).toBe('l:acct.link:3');
    expect(given(true)).toMatchObject({ item, skills: ['acct.link'], level: 1, right: true, where: 'lesson', seed: 7 });
  });
  it('moves the skill the right way, by less than an interview question would', () => {
    const p = (right?: boolean, level?: 2) => chance(think(right == null ? [] : [{ ...given(right), level: level ?? 1 }], { at }).skills.get('acct.link')!, 2);
    expect(p(true)).toBeGreaterThan(p());
    expect(p(false)).toBeLessThan(p());
    expect(p(true) - p()).toBeLessThan(p(true, 2) - p());
  });
  it('leaves the other skills to their own answers', () => {
    const m = think([given(true)], { at });
    expect(m.skills.get('acct.link')!.tries).toBe(1);
    expect(m.skills.get('acct.da')!.tries).toBe(0);
  });
  it('is never offered again in a session, because sessions choose from the catalog', async () => {
    const { rows } = await import('~/generated/catalog');
    expect(rows.some((r) => r[0].startsWith('l:'))).toBe(false);
    expect(build).toBeTypeOf('function');
  });
});
