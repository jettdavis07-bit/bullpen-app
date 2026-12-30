/** Quick keys, what is remembered about them, and the keyboard that is drawn. */
import { beforeEach, describe, expect, it } from 'vitest';
import { done, mind, store, toys } from '~/core/app';
import { dueAt, review, type Card } from '~/core/memory';
import { Rng } from '~/core/rng';
import { setClock } from '~/core/time';
import { HIGH, keyboard, keysIn, WIDE } from '~/keys/board';
import { missions } from '~/keys/missions';
import { added, asks, comeBack, deal, FRESH, gradeOf, heard, instead, knows, QUICK, ROUND, type Turn } from '~/keys/quick';
import { answered, bestOf, cards, counted, finishMission, finishRound, following, met, nextMission } from '~/keys/state';
import { keysOf, par, shortest, tapsIn } from '~/keys/ways';
import { command, commands, type CommandId } from '~/sheet/ui/commands';
import { tidyKey } from '~/sheet/ui/keys';
import { problems } from '../helpers/text';

const DAY = 86_400_000, NOW = new Date(2026, 11, 30, 10).getTime();
const both = [['Windows', false], ['a Mac', true]] as const;

describe('the list of quick keys', () => {
  it('names commands that exist, once each, and leaves the plain arrows out', () => {
    expect(new Set(QUICK).size).toBe(QUICK.length);
    for (const id of QUICK) expect(command(id), id).toBeTruthy();
    for (const id of ['up', 'down', 'left', 'right', 'enter'] as CommandId[]) expect(QUICK).not.toContain(id);
  });
  it.each(both)('has a key for each on %s, and no two share one but F4, which does both in Excel too', (_, mac) => {
    const keys = QUICK.map((id) => shortest(id, mac));
    expect(keys.filter((k) => !k)).toEqual([]);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual(['F4']);
    expect(QUICK.filter((id) => shortest(id, mac) === 'F4')).toEqual(['dollars', 'repeat']);
  });
  it('asks for each in words that no other one could be meant by', () => {
    const texts = QUICK.map(asks);
    expect(texts.filter((t, i) => texts.indexOf(t) !== i)).toEqual([]); expect(texts.flatMap((t) => problems(t))).toEqual([]);
    for (const t of texts) expect(t).toMatch(/^[A-Z][^.]*[^.]$/);
  });
  it('teaches every key that a mission teaches, so that nothing is learned and never asked again', () => {
    const plain = new Set<string>(['up', 'down', 'left', 'right', 'enter', 'tab', 'select-up', 'select-down', 'select-left', 'select-right']);
    const never = [...new Set(missions.flatMap((m) => m.keys))].filter((id) => !QUICK.includes(id) && !plain.has(id));
    expect(never).toEqual([]);
  });
});

describe('what counts as right', () => {
  it.each(both)('takes every way there is on %s, one key at a time', (_, mac) => {
    for (const id of QUICK) for (const way of keysOf(id, mac)) {
      const taps = tapsIn(way).map(tidyKey);
      taps.forEach((__, i) => expect(heard(id, taps.slice(0, i + 1), mac), `${id}: ${taps.slice(0, i + 1).join(' ')}`).toBe(i === taps.length - 1 ? 'right' : 'more'));
    }
  });
  it('takes the other computer’s keys only where they work', () => {
    expect(heard('bold', ['Ctrl+B'], false)).toBe('right'); expect(heard('bold', ['Cmd+B'], false)).toBe('wrong'); expect(heard('bold', ['Cmd+B'], true)).toBe('right');
  });
  it('says no to anything else', () => {
    expect(heard('bold', ['Ctrl+I'], false)).toBe('wrong'); expect(heard('bold', ['B'], false)).toBe('wrong'); expect(heard('bold', ['Ctrl+B', 'Ctrl+B'], false)).toBe('wrong'); expect(heard('fit-column', ['Alt', 'H', 'X'], false)).toBe('wrong');
  });
  it('names what was pressed instead', () => {
    expect(instead(['Ctrl+I'], false)).toBe(command('italic').name); expect(instead(['Ctrl+B'], false)).toBe('Make it bold'); expect(instead(['Ctrl+Shift+J'], false)).toBeNull(); expect(instead(['Alt', 'H'], false)).toBeNull();
  });
  it('hears the letters after Alt however they are pressed', () => {
    // Alt let go first, Alt held down all the way, and a capital letter.
    for (const line of [[['Alt'], ['H'], ['O'], ['I']], [['Alt', 'H'], ['Alt+O'], ['Alt+I']], [['Alt', 'H'], ['Shift+O'], ['Alt+Shift+I']]]) {
      const taps = line.reduce<string[]>((all, now) => added(all, now), []);
      expect(taps).toEqual(['Alt', 'H', 'O', 'I']); expect(heard('fit-column', taps, false)).toBe('right');
    }
    expect(added([], ['Alt+='])).toEqual(['Alt+=']); expect(added(['Alt'], ['Alt+='])).toEqual(['Alt', '=']);
  });
});

const card = (days: number, s: number): Card => ({ s, d: 5, at: NOW - days * DAY, seen: 1, lapses: 0 });
describe('which ones come up', () => {
  it('starts with the first ten', () => { expect(new Set(deal(new Map(), new Set(), NOW, new Rng(1)))).toEqual(new Set(QUICK.slice(0, FRESH))); });
  it('asks first what a mission has just shown', () => {
    const shown = new Set<string>(['group', 'freeze', 'today']), out = deal(new Map(), shown, NOW, new Rng(1));
    expect(out).toEqual(expect.arrayContaining([...shown])); expect(out).toHaveLength(FRESH); expect(out).toContain(QUICK[0]);
  });
  it('puts what is due before what is new, the shakiest first', () => {
    // Thirty are due: the twenty most likely forgotten are asked, and nothing new.
    const due = new Map(QUICK.slice(0, 30).map((id, i) => [id, card(i + 2, 0.5)] as const)), out = deal(due, new Set(), NOW, new Rng(2));
    expect(new Set(out)).toEqual(new Set(QUICK.slice(10, 30)));
  });
  it('fills up with what is closest to being forgotten once nothing is new or due', () => {
    const all = new Map(QUICK.map((id, i) => [id, card(0, 5 + i)] as const));
    expect(new Set(deal(all, new Set(), NOW, new Rng(3)))).toEqual(new Set(QUICK.slice(0, ROUND)));
  });
  it('never asks one twice and never too many, whatever is known', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = new Rng(seed), some = new Map(QUICK.filter(() => rng.chance(0.6)).map((id) => [id, card(rng.float(0, 30, 1), rng.float(0.1, 40, 2))] as const)), out = deal(some, new Set(QUICK.filter(() => rng.chance(0.2))), NOW, rng);
      expect(new Set(out).size).toBe(out.length); expect(out.length).toBeLessThanOrEqual(ROUND);
      expect(out.length).toBeGreaterThanOrEqual(FRESH);
      expect(out.filter((id) => !some.has(id)).length).toBeLessThanOrEqual(FRESH);
      const due = QUICK.filter((id) => some.has(id) && dueAt(some.get(id)!) <= NOW);
      if (due.length <= ROUND) expect(out).toEqual(expect.arrayContaining(due)); else expect(out.every((id) => due.includes(id))).toBe(true);
    }
  });
});

describe('what was missed', () => {
  const line = (...ids: CommandId[]): Turn[] => ids.map((id) => ({ id, again: false }));
  it('comes back after three others', () => { expect(comeBack(line('bold', 'copy', 'paste', 'undo', 'redo', 'cut'), 1).map((t) => `${t.id}${t.again ? '!' : ''}`)).toEqual(['bold', 'copy', 'paste', 'undo', 'redo', 'copy!', 'cut']); });
  it('comes back at the end when there are fewer left', () => { expect(comeBack(line('bold', 'copy'), 1).map((t) => t.id)).toEqual(['bold', 'copy', 'copy']); });
  it('waits in the line once only', () => { const once = comeBack(line('bold', 'copy', 'paste'), 0); expect(comeBack(once, 0)).toEqual(once); expect(comeBack(once, 0)).not.toBe(once); });
});

describe('how well it is known', () => {
  it('gives a walk through the ribbon more time than one key', () => {
    expect([1900, 1901, 4700, 4701].map((ms) => gradeOf('bold', ms, false))).toEqual([4, 3, 3, 2]);
    expect(tapsIn(shortest('fit-column', false))).toHaveLength(4);
    expect([3100, 3101, 6800, 6801].map((ms) => gradeOf('fit-column', ms, false))).toEqual([4, 3, 3, 2]);
  });
  it('calls a key known when it went right and has not faded', () => {
    expect(knows(undefined, NOW)).toBe(false); expect(knows(review(undefined, 1, NOW), NOW)).toBe(false); expect(knows(review(undefined, 3, NOW), NOW)).toBe(true); expect(knows(review(undefined, 3, NOW), NOW + 60 * DAY)).toBe(false);
  });
});

describe('what is remembered', () => {
  beforeEach(async () => { await store.startOver(); setClock(NOW); });
  const all = (m = missions) => m.forEach((x) => finishMission(x, { presses: par(x, false), par: par(x, false), ms: 9000, shown: false }));
  it('goes on to the next one, and round to what was skipped', () => {
    expect(nextMission()?.id).toBe(missions[0].id); expect(following(missions[0].id)?.id).toBe(missions[1].id); expect(following(missions.at(-1)!.id)).toBeNull();
    all(missions.slice(3));
    expect(nextMission()?.id).toBe(missions[0].id); expect(nextMission(missions[1].id)?.id).toBe(missions[2].id); expect(nextMission(missions.at(-1)!.id)?.id).toBe(missions[0].id);
    all(missions.slice(0, 3));
    expect(nextMission()).toBeNull(); expect(nextMission('edge')).toBeNull();
  });
  it('keeps the best try', () => {
    const m = missions[1];
    finishMission(m, { presses: 4, par: 2, ms: 9000, shown: false }); expect(bestOf(m.id)).toBe(0.5);
    finishMission(m, { presses: 2, par: 2, ms: 9000, shown: false }); expect(bestOf(m.id)).toBe(1);
    finishMission(m, { presses: 9, par: 2, ms: 9000, shown: false }); expect(bestOf(m.id)).toBe(1); expect(done.one(`mission:${m.id}`)?.times).toBe(3);
    // Fewer keys than the way that is shown is no better than the shortest way.
    finishMission(missions[2], { presses: 1, par: 2, ms: 9000, shown: false }); expect(bestOf(missions[2].id)).toBe(1);
  });
  it('counts a mission as practice, and one that was shown as not known yet', () => {
    finishMission(missions[0], { presses: 1, par: 1, ms: 9000, shown: false }); finishMission(missions[1], { presses: 8, par: 2, ms: 9000, shown: false }); finishMission(missions[2], { presses: 1, par: 1, ms: 9000, shown: true });
    const by = new Map(mind().attempts.map((a) => [a.item, a]));
    expect([0, 1, 2].map((i) => by.get(`k:${missions[i].id}`)).map((a) => [a?.right, a?.score])).toEqual([[true, 1], [true, 0.8], [false, 0.4]]);
  });
  it('gives something for the shelf when the last one is done, and only then', () => { all(missions.slice(1)); expect(toys.get().size).toBe(0); all(missions.slice(0, 1)); expect([...toys.get().keys()]).toEqual(['keys:missions']); });
  it('knows what the finished missions have shown', () => { expect(met().size).toBe(0); all(missions.slice(0, 1)); expect([...met()]).toEqual([...missions[0].keys]); });
  it('counts the keys that are known and the ones that are due', () => {
    expect(counted()).toEqual({ known: 0, due: 0, all: QUICK.length });
    answered('bold', 3); answered('copy', 4); answered('sum', 1);
    expect(counted()).toEqual({ known: 2, due: 0, all: QUICK.length });
    expect(cards.one('sum')?.lapses).toBe(1);
    expect(counted(NOW + 2 * DAY).due).toBe(1); expect(counted(NOW + 200 * DAY).due).toBe(3);
  });
  it('counts a round', () => { finishRound(8, 10, 60_000); finishRound(7, 10, 60_000); expect(done.one('shortcut:round')).toMatchObject({ times: 2, best: 0.8 }); expect(mind().attempts.map((a) => a.right).sort()).toEqual([false, true]); finishRound(0, 0, 0); expect(done.one('shortcut:round')?.score).toBe(0); });
});

describe('the keyboard that is drawn', () => {
  it.each(both)('has no two keys in one place on %s, and none off the edge', (_, mac) => {
    const keys = keyboard(mac);
    for (const [i, a] of keys.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(0); expect(a.x + a.w).toBeLessThanOrEqual(WIDE + 1e-9); expect(a.y + 1).toBeLessThanOrEqual(HIGH + 1e-9);
      for (const b of keys.slice(i + 1)) if (Math.abs(a.y - b.y) < 0.99) expect(a.x + a.w <= b.x + 1e-9 || b.x + b.w <= a.x + 1e-9, `${a.says} and ${b.says}`).toBe(true);
    }
    // The five rows of the main part are equally long.
    const ends = [1, 2, 3, 4, 5].map((r) => Math.max(...keys.filter((k) => Math.abs(k.y - (0.35 + r)) < 0.01 && k.x < 15).map((k) => k.x + k.w)));
    expect(ends.map((x) => Math.round(x * 100) / 100)).toEqual([15, 15, 15, 15, 15]);
  });
  it.each(both)('has every key that a command on %s needs', (_, mac) => {
    const there = new Set(keyboard(mac).map((k) => k.name)), missing = new Set<string>();
    for (const c of commands) for (const k of keysOf(c.id, mac)) for (const tap of tapsIn(k)) for (const key of keysIn(tap)) if (!there.has(key)) missing.add(`${c.id}: ${key}`);
    expect([...missing]).toEqual([]);
  });
  it('takes a press apart into its keys', () => { expect(['Ctrl+Shift+Right', 'F2', 'Ctrl++', 'Option+=', '+'].map(keysIn)).toEqual([['Ctrl', 'Shift', 'Right'], ['F2'], ['Ctrl', '+'], ['Alt', '='], ['+']]); });
});
