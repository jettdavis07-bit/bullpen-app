import { afterEach, describe, expect, it } from 'vitest';
import { done, mind } from '~/core/app';
import { strength } from '~/core/mastery';
import { gather } from '~/interview/script';
import { file, forget, keptOf, live, newTape, past, pastOnes, planFor, recent, tapes, teach } from '~/interview/tape';
import type { Item, Tape, Turn } from '~/interview/types';
import { bank } from './bank';

const plan = planFor({ who: 'theo', kind: 'first', minutes: 10 }), pool = gather({ ...plan, also: [] }, bank);
const item = (id: string): Item => Object.values(pool).flat().find((i) => i.id === id)!;
const turn = (id: string, score: number | null, said = 'A real answer with enough words in it to count as one.'): Turn => ({ item: item(id), score, seconds: 40, lines: [{ by: 'them', as: 'ask', text: 'x' }, { by: 'you', as: 'answer', text: said, ms: 30_000, spoken: true, ...(score == null ? {} : { marks: { hit: [], score, by: 'claude' as const } }) }] });
const tape = (turns: Turn[], o: Partial<Tape> = {}): Tape => ({ ...newTape(plan, 'talk', true), turns, clock: 300, ended: 'finished', ...o });
const all = (): Turn[] => [turn('q:fit.story-01', 0.8), turn('q:acct.da-01', 0.9), turn('q:dcf.wacc-01', 0.2), turn('i:fit.behav/ethics', 0.6), turn('q:fit.ask-01', null)];
afterEach(async () => { for (const k of pastOnes()) await forget(k.id); recent.set({ ids: [] }); live.set({ tape: null }); });

describe('filing an interview', () => {
  it('keeps a line for the list and the whole conversation on its own', async () => {
    const t = await file(tape(all())), [k] = pastOnes();
    expect(pastOnes()).toHaveLength(1);
    expect(k).toMatchObject({ id: t.id, who: 'theo', mode: 'talk', asked: 5, marked: 4, clock: 300, weak: ['dcf.wacc', 'fit.behav'] });
    expect(JSON.stringify(k).length).toBeLessThan(500);
    expect((await tapes.get(t.id))?.turns).toHaveLength(5);
    expect(recent.get().ids.slice(0, 2)).toEqual(['q:fit.story-01', 'q:acct.da-01']);
  });
  it('teaches the practice sessions each marked question once, however often it is filed', async () => {
    const times = done.one('interview:first')?.times ?? 0, before = mind().attempts.length, wacc = strength(mind().skills.get('dcf.wacc')!), first = await file(tape(all()));
    const got = mind().attempts.slice(before);
    expect(got.map((a) => `${a.item} ${a.score} ${a.where}`).sort()).toEqual(['i:fit.behav/ethics 0.6 interview', 'q:acct.da-01 0.9 interview', 'q:dcf.wacc-01 0.2 interview', 'q:fit.story-01 0.8 interview']);
    expect(strength(mind().skills.get('dcf.wacc')!)).toBeLessThan(wacc);
    expect(got.find((a) => a.item.startsWith('i:'))?.skills).toEqual(['fit.behav']);
    // Marking the last one afterwards adds that one and nothing else.
    await file({ ...first, turns: first.turns.map((t) => (t.score == null ? { ...t, score: 1 } : t)) });
    expect(mind().attempts.length - before).toBe(5);
    expect(pastOnes()).toHaveLength(1);
    expect(pastOnes()[0].marked).toBe(5);
    expect(done.one('interview:first')?.times).toBe(times + 1);
  });
  it('counts a hint against the memory of it, and time only from their own answers', () => {
    const n = mind().attempts.length, t = turn('q:acct.link-01', 0.9);
    teach([{ ...t, lines: [...t.lines, { by: 'them', as: 'hint', text: 'x', ms: 99_000 }, { by: 'you', as: 'answer', text: 'y', ms: 5000 }] }]);
    expect(mind().attempts[n]).toMatchObject({ hints: 1, ms: 35_000, right: true });
  });
  it('says when it was cut short, and is gone when it is thrown away', async () => {
    const t = await file(tape(all().slice(0, 2), { ended: 'cut' }));
    expect(past.one(t.id)).toMatchObject({ cut: true, call: 'short' });
    await forget(t.id);
    expect(pastOnes()).toEqual([]);
    expect(await tapes.get(t.id)).toBeNull();
  });
  it('lists the newest first and ignores what it cannot read', () => {
    past.put('a', keptOf(tape(all(), { at: 5 }))); past.put('b', keptOf(tape(all(), { at: 9 }))); past.put('c', { bad: 1 } as never);
    expect(pastOnes().map((x) => x.id)).toEqual(['b', 'a']);
    past.remove('c');
  });
});

it('starts from what we know about the person', () => {
  const p = planFor({ who: 'dana', kind: 'tech', minutes: 20, seed: 3 });
  expect(p).toMatchObject({ who: 'dana', kind: 'tech', minutes: 20, seed: 3 });
  expect(Object.keys(p.levels).length).toBeGreaterThan(50);
  expect(Object.values(p.levels).every((x) => x! >= 0 && x! <= 1)).toBe(true);
});
