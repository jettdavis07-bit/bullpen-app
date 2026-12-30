import { afterEach, describe, expect, it, vi } from 'vitest';
import { topicOf } from '~/core/skills';
import { begun, clipsOf, dropClips, goOn, keepClip, left, markTurn, mayRedo, pickSet, putAnswer, readRun, recordAs, redo, RULES, suits, THINK, toAnswer, toThink, TROUBLE, troubleOf, worthSaying, type CameraRun, type Rules } from '~/interview/camera';
import { readReply } from '~/interview/reply';
import { gather, type Pool } from '~/interview/script';
import { newTape, planFor } from '~/interview/tape';
import type { Item } from '~/interview/types';
import { problems } from '../helpers/text';
import { bank, without } from './bank';

const plan = planFor({ who: 'dana', kind: 'first', minutes: 10, seed: 4 }), pool = gather({ ...plan, also: [] }, bank), COUNTS: Rules['count'][] = [3, 4, 5];
const run = (count: Rules['count'] = 3, rules: Partial<Rules> = {}): CameraRun => begun(newTape(plan, 'camera', true), pickSet(pool, count, 7), { ...RULES, count, ...rules });
const said = (text = 'Net income falls and cash rises.', o = {}) => ({ text, ms: 40_000, spoken: true, ...o });
afterEach(() => { dropClips(); vi.unstubAllGlobals(); });

describe('the questions', () => {
  it('has as many as were asked for: reasons or yourself, a story and some finance, nothing twice', () => {
    for (const count of COUNTS) for (let seed = 1; seed <= 150; seed++) {
      const xs = pickSet(pool, count, seed), at = `${count} ${seed}`, slots = xs.map((i) => i.slot);
      expect(xs, at).toHaveLength(count);
      expect(slots, at).toEqual({ 3: ['why', 'story', 'tech'], 4: ['open', 'story', 'tech', 'story'], 5: ['open', 'why', 'story', 'tech', 'story'] }[count]);
      expect(new Set(xs.map((i) => i.id)).size, at).toBe(count);
      const themes = xs.map((i) => i.theme).filter(Boolean), topics = xs.filter((i) => i.slot === 'tech').map((i) => topicOf(i.skills[0]));
      expect(new Set(themes).size, at).toBe(themes.length);
      expect(new Set(topics).size, at).toBe(topics.length);
      for (const i of xs) { expect(i.seed, `${at}: a sum`).toBeUndefined(); expect(i.level, at).toBeLessThan(3); expect(i.lead, at).toBe(''); }
    }
  });
  it('leaves out what needs a room, a page or a long read', () => {
    const like = (ask: string, o: Partial<Item> = {}): Item => ({ ...pool.tech.find((i) => i.id === 'q:acct.da-01')!, ask, ...o }), fine = like('How do the three statements connect?');
    expect(suits(fine)).toBe(true);
    for (const bad of [like('We’ve got about a minute before the next person. What should I know about you?', { slot: 'open' }), like('Which line on here are you proudest of?', { slot: 'why' }), like('Hi, thanks for calling. So, how can I help?'), like('You have nine coins. How many times do you weigh them?', { skills: ['math.teasers'] }), like('A long one. '.repeat(12)), like('Too hard?', { level: 3 }), like('A sum.', { seed: 4 })]) expect(suits(bad), bad.ask.slice(0, 40)).toBe(false);
    for (let seed = 1; seed <= 40; seed++) for (const i of pickSet({ ...pool, tech: [fine, like('Hi, thanks for calling. So, how can I help?', { id: 'x', asks: 5 })] }, 5, seed)) expect(i.id).not.toBe('x');
  });
  it('picks the same ones again after the page loads again, and others next time', () => {
    const ids = (seed: number, recent: string[] = []): string => pickSet(pool, 5, seed, recent).map((i) => i.id).join();
    expect(ids(9)).toBe(ids(9));
    expect(new Set(Array.from({ length: 30 }, (_, i) => ids(i + 1))).size).toBeGreaterThan(15);
  });
  it('would sooner ask something they have not just had', () => {
    const story = pool.tech.filter((i) => !i.seed && i.level < 3)[0].id, n = (recent: string[]): number => Array.from({ length: 200 }, (_, i) => pickSet(pool, 3, i + 1, recent)).filter((xs) => xs.some((x) => x.id === story)).length;
    expect(n([story])).toBeLessThan(n([]) / 2);
  });
  it('is still a full set when a part of the bank is missing', () => {
    for (const b of [without('acct', 'ev', 'val', 'dcf', 'ma', 'lbo', 'mkts', 'math', 'desk', 'energy'), without('fit'), { questions: [], drills: [] }]) for (const count of COUNTS) expect(pickSet(gather({ ...plan, also: [] }, b), count, 3).length, `${b.questions.length} ${count}`).toBe(count);
    const none: Pool = { open: [], why: [], tech: [], judge: [], story: [], ask: [] };
    expect(pickSet(none, 3, 1)).toEqual([]);
  });
});

describe('going through them', () => {
  it('goes from the thinking to the answer to the next one, and to the marking after the last', () => {
    let r = toThink(run(3));
    for (const n of [0, 1, 2]) { expect([r.at, r.step, r.redone]).toEqual([n, 'think', 0]); r = putAnswer(toAnswer(r), said(`Answer ${n}.`), 30 + n); expect(r.step).toBe('after'); r = goOn(r); }
    expect(r.step).toBe('marking');
    expect(r.tape.turns.map((t) => t.lines.map((l) => l.text))).toEqual(r.items.map((i, n) => [i.ask, `Answer ${n}.`]));
    expect(r.tape.clock).toBe(93);
  });
  it('lets each answer be done again once, and only the last one counts', () => {
    let r = putAnswer(toAnswer(toThink(run(3))), said('First try.'), 20);
    expect(mayRedo(r)).toBe(true);
    r = redo(r);
    expect([r.at, r.step, r.redone]).toEqual([0, 'think', 1]);
    r = putAnswer(toAnswer(r), said('Second try.'), 50);
    expect(r.tape.turns).toHaveLength(1);
    expect(r.tape.turns[0].lines[1].text).toBe('Second try.');
    expect(r.tape.clock).toBe(50);
    expect(mayRedo(r)).toBe(false);
    expect(redo(r)).toBe(r);
    // The next question has its own go.
    expect(mayRedo(putAnswer(toAnswer(goOn(r)), said(), 5))).toBe(true);
    expect(mayRedo(putAnswer(toAnswer(toThink(run(3, { again: 0 }))), said(), 5))).toBe(false);
    expect(mayRedo(toThink(run()))).toBe(false);
  });
  it('keeps how long the answer ran and how it was given', () => {
    const [spoken, typed, silent] = [said('  Out loud. ', { ms: 41_400.6 }), said('Typed.', { spoken: false }), { text: '', ms: 0 }].map((a) => putAnswer(toAnswer(toThink(run())), a, 61.4).tape.turns[0]);
    expect(spoken).toMatchObject({ seconds: 61, score: null, lines: [{ by: 'them', as: 'ask' }, { by: 'you', as: 'answer', text: 'Out loud.', ms: 41_401, spoken: true }] });
    expect(typed.lines[1].spoken).toBeUndefined();
    expect(silent.lines[1].text).toBe('');
  });
  it('carries on after a reload, and ignores what cannot be used', () => {
    const r = putAnswer(toAnswer(toThink(run())), said(), 10), back = readRun(JSON.parse(JSON.stringify(r)) as CameraRun)!;
    expect(back.step).toBe('after');
    expect(back.tape.turns[0].lines[1].text).toBe('Net income falls and cash rises.');
    for (const bad of [null, {}, { ...r, items: [] }, { ...r, items: undefined }, { ...r, tape: null }, { ...r, tape: { ...r.tape, turns: undefined } }, { ...r, at: 9 }, { ...r, at: -1 }, { ...r, at: 'x' }, { ...r, rules: undefined }, { ...r, step: 'over' }]) expect(readRun(bad as never), JSON.stringify(bad)?.slice(0, 60)).toBeNull();
  });
});

describe('the marking', () => {
  const turn = (text: string, id = 'q:acct.da-01') => putAnswer({ ...run(), items: [pool.tech.find((i) => i.id === id)!], at: 0 }, said(text), 30).tape.turns[0];
  it('takes Claude’s reading of an answer, and leaves the conversation as it was', () => {
    const t = markTurn(turn('It spreads the cost of an asset over its life, and it uses no cash because the money left when it was bought.'), readReply('<say>Right.</say><marks>{"hit":["spread","cash"],"score":0.8,"good":"The answer came first.","good_words":"It spreads the cost","fix":"","fix_words":""}</marks>', pool.tech.find((i) => i.id === 'q:acct.da-01')!, { more: false }));
    expect(t.score).toBeGreaterThan(0.6);
    expect(t.lines.map((l) => l.by)).toEqual(['them', 'you']);
    expect(t.lines[1].marks?.hit).toEqual(expect.arrayContaining(['spread', 'cash']));
    expect(t.seconds).toBe(30);
  });
  it('leaves an answer for the person to mark when nobody read it', () => {
    const t = markTurn(turn('It spreads the cost of an asset over its life, and it uses no cash because the money left when it was bought.'), null);
    expect(t.score).toBeNull();
    expect(t.lines).toHaveLength(2);
  });
  it('counts having no idea as having no answer', () => { expect(markTurn(turn('I do not know'), null).blank).toBe(true); });
  it('leaves a question alone that was never answered', () => { const t = { ...turn('x'), lines: [] }; expect(markTurn(t, null)).toBe(t); });
});

describe('the countdowns', () => {
  it('shows the seconds that are left, never less than none', () => {
    expect([0, 1, 999, 1000, 29_001, 30_000, 45_000].map((ms) => left(5000, THINK, 5000 + ms))).toEqual([30, 30, 30, 29, 1, 0, 0]);
  });
  it('says out loud only what is worth breaking into an answer for', () => {
    const heard = (of: number): string[] => Array.from({ length: of + 1 }, (_, i) => worthSaying(of - i, of)).filter(Boolean);
    expect(heard(30)).toEqual(['10 seconds left', 'Time']);
    expect(heard(90)).toEqual(['One minute left', '30 seconds left', '10 seconds left', 'Time']);
    expect(heard(120)).toEqual(['One minute left', '30 seconds left', '10 seconds left', 'Time']);
  });
});

describe('the camera', () => {
  it('has one plain line for each thing that can go wrong, and says that this goes on', () => {
    const names: [string | undefined, keyof typeof TROUBLE][] = [['NotAllowedError', 'refused'], ['SecurityError', 'refused'], ['NotFoundError', 'missing'], ['OverconstrainedError', 'missing'], ['NotReadableError', 'busy'], ['AbortError', 'busy'], [undefined, 'missing']];
    for (const [name, what] of names) expect(troubleOf(name ? { name } : undefined), name).toBe(what);
    expect(troubleOf('text')).toBe('missing');
    for (const line of Object.values(TROUBLE)) { expect(problems(line)).toEqual([]); expect(line).toMatch(/goes on without it\.$/); expect(line.split(/\s+/).length).toBeLessThan(18); }
  });
  it('records in the first format this browser can write, and lets the browser choose when it says nothing', () => {
    expect(recordAs(() => true)).toBe('video/webm;codecs=vp9,opus');
    expect(recordAs((t) => t === 'video/mp4')).toBe('video/mp4');
    expect(recordAs(() => false)).toBe('');
  });
  it('keeps the recordings in this page only, one for each question, and lets go of them', () => {
    const gone: string[] = [];
    vi.stubGlobal('URL', { revokeObjectURL: (u: string) => gone.push(u) });
    keepClip('t', 0, 'blob:a'); keepClip('t', 1, 'blob:b'); keepClip('t', 0, 'blob:c'); keepClip('u', 0, 'blob:d');
    expect([...clipsOf('t')]).toEqual([[0, 'blob:c'], [1, 'blob:b']]);
    expect(gone).toEqual(['blob:a']);
    dropClips();
    expect(gone.sort()).toEqual(['blob:a', 'blob:b', 'blob:c', 'blob:d']);
    expect(clipsOf('t').size).toBe(0);
  });
});
