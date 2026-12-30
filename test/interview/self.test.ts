import { describe, expect, it } from 'vitest';
import { covered, turnScore } from '~/interview/marks';
import { markMyself, unmarked } from '~/interview/self';
import type { Item, Line, Turn } from '~/interview/types';

/** Two points that are needed and one that is not. A needed point counts double, so the whole is five. */
const item: Item = {
  id: 'q:test.one-01', slot: 'tech', lead: '', ask: 'What does it do to cash?', skills: ['acct.da'], level: 1, asks: 5, good: 'Cash goes up by the tax that is saved.', follow: [], hints: [], expect: 45,
  points: [{ id: 'up', text: 'Cash goes up.', must: true }, { id: 'tax', text: 'By the tax saved.', must: true }, { id: 'why', text: 'Because it is not paid in cash.' }],
};
const them = (as: Line['as'], text = 'And?'): Line => ({ by: 'them', as, text }), you = (text: string, o: Partial<Line> = {}): Line => ({ by: 'you', as: 'answer', text, ms: 20_000, ...o });
const turn = (...lines: Line[]): Turn => ({ item, lines: [them('ask', item.ask), ...lines], score: null, seconds: 60 });

describe('answers nobody has marked', () => {
  it('finds the ones with a real answer and no score, by their place', () => {
    const done: Turn = { ...turn(you('Cash goes up.')), score: 0.4 }, wrong: Turn = { ...turn(you('Cash goes down.')), score: 0 };
    expect(unmarked([turn(you('Cash goes up by the tax.')), done, wrong, turn(you('It rises a little.'))])).toEqual([0, 3]);
  });
  it('counts words said to nobody, and leaves out saying nothing or not knowing', () => {
    expect(unmarked([turn(you('', { ms: 30_000 }))])).toEqual([0]);
    expect(unmarked([turn(), turn(you('', { ms: 0 })), turn(you('I do not know this one.')), turn(you('I am stuck.'))])).toEqual([]);
  });
  it('counts a real answer that came after not knowing', () => {
    expect(unmarked([turn(you('I do not know this one.'), them('hint'), you('Cash goes up by the tax.'))])).toEqual([0]);
  });
});

describe('marking yourself', () => {
  const said = turn(you('Cash goes up by the tax that is saved.'));
  it('gives the share of the points, with the needed ones counting more', () => {
    const score = (hit: string[]) => markMyself(said, hit).score!;
    expect(score(['up', 'tax', 'why'])).toBe(1);
    expect(score(['up', 'tax'])).toBe(0.8);
    expect(score(['up', 'why'])).toBe(0.6);
    expect(score(['why'])).toBe(0.2);
    expect(score([])).toBe(0);
  });
  it('agrees with the score the room would have given, and remembers what was ticked', () => {
    const t = markMyself(said, ['up', 'why']);
    expect(t.score).toBe(turnScore(t));
    expect([...covered(t)]).toEqual(['up', 'why']);
    expect(t.lines[1].marks).toMatchObject({ by: 'self', hit: ['up', 'why'] });
    expect(unmarked([t])).toEqual([]);
  });
  it('puts the marks on the first real answer and nowhere else', () => {
    const t = markMyself(turn(you('I do not know this one.'), them('hint'), you('Cash goes up by the tax.'), them('follow'), you('Because nobody pays it.')), ['up', 'tax', 'why']);
    expect(t.lines.map((l) => !!l.marks)).toEqual([false, false, false, true, false, false]);
  });
  it('keeps the price of a hint', () => {
    const alone = markMyself(turn(you('Cash goes up by the tax.')), ['up', 'tax', 'why']), helped = markMyself(turn(you('I do not know this one.'), them('hint'), you('Cash goes up by the tax.')), ['up', 'tax', 'why']);
    expect(alone.score).toBe(1);
    expect(helped.score).toBe(0.67);
  });
  it('changes nothing it was given', () => {
    const before = JSON.stringify(said);
    markMyself(said, ['up']);
    expect(JSON.stringify(said)).toBe(before);
  });
  it('can mark an answer that was only said aloud', () => {
    const t = markMyself(turn(you('', { ms: 30_000 })), ['up', 'tax']);
    expect(t.score).toBe(0.8);
    expect(t.lines[1].marks?.by).toBe('self');
  });
});
