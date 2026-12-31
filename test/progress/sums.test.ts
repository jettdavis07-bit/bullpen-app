import { beforeEach, describe, expect, it } from 'vitest';
import { award, done, finish, me, mind, remember, store, type Done } from '~/core/app';
import { counted, readiness, think, type Attempt, type Mind } from '~/core/mastery';
import { ALL_SKILLS } from '~/core/skills';
import { addDays, DAY, dayOf } from '~/core/time';
import { another, bySkill, misses } from '~/progress/misses';
import { history, mindAt, moments, moved, weekBefore, type Who } from '~/progress/over';
import { did, weeks } from '~/progress/record';
import { between, inTen, often, timesInTen } from '~/progress/say';
import { byTopic, countBy, dayAt, ENOUGH, likely, together } from '~/progress/stand';
import { rate, sureness, traps } from '~/progress/sure';
import { lookBack } from '~/progress/week';
import { ready } from '~/practice/run';
import { problems } from '../helpers/text';
import { answer, AT, CATALOG, HAS, item, PEOPLE, person } from './made';

const WHO: Who = { start: 'some', also: [] }, mindOf = (xs: Attempt[], at = AT): Mind => think(xs, { at, start: 'some' });
const every = (f: (name: string, xs: Attempt[], m: Mind) => void | Promise<void>) => it.each(Object.entries(PEOPLE))('%s', (name, xs) => f(name, xs, mindOf(xs)));

describe('how a chance is said', () => {
  it('never says never or always', () => {
    expect([0, 0.04, 0.05, 0.44, 0.45, 0.94, 0.95, 1].map(inTen)).toEqual(['fewer than 1 in 10', 'fewer than 1 in 10', '1 in 10', '4 in 10', '5 in 10', '9 in 10', 'nearly all', 'nearly all']);
    expect([timesInTen(0.1), timesInTen(0.71), timesInTen(0.01), timesInTen(0.99)]).toEqual(['1 time in 10', '7 times in 10', 'less than 1 time in 10', 'nearly every time']);
    expect([between(0.38, 0.81), between(0.61, 0.64), between(0.01, 0.52)]).toEqual(['between 4 and 8 in 10', '6 in 10', 'between 0 and 5 in 10']);
    expect([often(19, 24), often(5, 5), often(0, 4), often(98, 100)]).toEqual(['8 times in 10', 'every time', 'not once', 'nearly every time']);
  });
});

describe('where someone stands', () => {
  it('gives the chance the skill page gives, and a range around it', () => {
    expect(likely({ mu: 0.15, v: 0 })).toEqual({ p: 0.5, low: 0.5, high: 0.5 });
    const x = likely({ mu: 0.15, v: 1 }); // one standard deviation is 1, so the ends sit 1.2816 away: 1 / (1 + e^1.2816)
    expect(x.p).toBeCloseTo(0.5, 10); expect(x.low).toBeCloseTo(0.2172, 3); expect(x.high).toBeCloseTo(0.7828, 3);
  });
  it('holds the truth about eight times in ten when the truth is known', () => {
    // Draw a real level from what is believed, and see how often its chance falls inside the range.
    const s = { mu: 0.6, v: 0.7 }, r = likely(s), z = Array.from({ length: 999 }, (_, i) => (i + 1) / 1000).map(normal), inside = z.filter((k) => { const p = 1 / (1 + Math.exp(-(s.mu + k * Math.sqrt(s.v) - 0.15))); return p >= r.low && p <= r.high; }).length / z.length;
    expect(inside).toBeCloseTo(0.8, 2);
  });
  it('averages a topic by how often each skill is asked', () => {
    const r = together([{ is: { p: 0.8, low: 0.7, high: 0.9 }, weight: 5 }, { is: { p: 0.2, low: 0.1, high: 0.5 }, weight: 1 }]);
    expect(r.p).toBeCloseTo(0.7, 10); expect(r.low).toBeCloseTo(0.6, 10); expect(r.high).toBeCloseTo((4.5 + 0.5) / 6, 10);
  });
  it('waits for enough answers before a topic gets a number, and says how many are missing', () => {
    const xs = [0.1, 0.2, 0.3].map((d) => answer('d:val.comps/one:2', d, true)), t = byTopic(mindOf(xs), HAS).find((x) => x.topic.id === 'val')!;
    expect([t.tries, t.need, t.is, t.skills.find((s) => s.skill.id === 'val.comps')!.is === null, t.skills.find((s) => s.skill.id === 'val.ltm')!.is]).toEqual([3, 3, null, false, null]);
    const more = byTopic(mindOf([...xs, ...xs]), HAS).find((x) => x.topic.id === 'val')!;
    expect([more.tries, more.need, more.is !== null]).toEqual([ENOUGH, 0, true]);
  });
  it('leaves out a topic with nothing in it', () => { expect(byTopic(mindOf([]), new Set(['acct.bs'])).map((t) => [t.topic.id, t.skills.length])).toEqual([['acct', 1]]); });
  describe('holds for', () => every((_n, xs, m) => {
    for (const t of byTopic(m, HAS)) { for (const x of [t.is, ...t.skills.map((s) => s.is)]) if (x) { expect(x.low).toBeLessThan(x.p); expect(x.high).toBeGreaterThan(x.p); expect(x.low).toBeGreaterThan(0); expect(x.high).toBeLessThan(1); } expect(t.need > 0).toBe(!t.is); }
    expect(byTopic(m, HAS).reduce((a, t) => a + t.tries, 0)).toBe(xs.length);
  }));
});

describe('readiness over time', () => {
  it('has a point for each day with answers once there are twenty, and none for the days between', () => {
    const day = (d: number, n: number) => Array.from({ length: n }, (_, i) => answer('d:acct.bs/one:2', d + (n - i) / 1000, true));
    const xs = [...day(30, 15), ...day(29, 4), ...day(20, 3), ...day(5, 2), ...day(4, 1), ...day(0, 6)];
    expect(moments(xs, AT)).toEqual([20, 5, 4].map((d) => AT - (d + 0.001) * DAY));
    expect(moments(xs.slice(0, 19), AT)).toEqual([]);
  });
  it('thins a long history and keeps the ends of it', () => {
    const xs = PEOPLE['a year'], ms = moments(xs, AT);
    expect(ms.length).toBeLessThanOrEqual(13); expect(ms.length).toBeGreaterThan(9);
    expect([...ms].sort((a, b) => a - b)).toEqual(ms);
    for (const t of ms) { const i = xs.findIndex((x) => x.at === t); expect(dayAt(xs[i + 1].at)).not.toBe(dayAt(t)); }
    expect(dayAt(ms[ms.length - 1])).toBe(addDays(dayAt(AT), -1));
  });
  it('is at every point what the first screen said that evening', async () => {
    const xs = PEOPLE['a week'], m = mindOf(xs), line = await history(m, readiness(m), WHO);
    expect(line.length).toBeGreaterThan(3);
    for (const p of line.slice(0, -1)) { const r = readiness(think(xs.filter((x) => x.at <= p.at), { at: p.at, start: 'some' })); expect([p.expect, p.low, p.high]).toEqual([r.expect, r.low, r.high]); }
  });
  describe('ends where the first screen is, for', () => every(async (_n, _xs, m) => {
    const now = readiness(m), line = await history(m, now, WHO);
    if (!now.known) { expect(line).toEqual([]); return; }
    expect(line[line.length - 1]).toEqual({ at: AT, expect: now.expect, low: now.low, high: now.high, of: 12 });
    for (const p of line) { expect(p.low).toBeLessThanOrEqual(p.expect + 0.5); expect(p.high).toBeGreaterThanOrEqual(p.expect - 0.5); }
  }));
  it('stays quick with ten thousand answers, and lets go of the screen between points', async () => {
    const all: number[] = [], pieces: number[] = [];
    // The best of three, so that a busy computer does not count against it. Each is moved by a hair, so nothing is remembered from the one before.
    for (const hair of [3, 4, 5]) {
      const m = mindOf(PEOPLE['a year'].map((x) => ({ ...x, at: x.at - hair })), AT - hair), now = readiness(m), start = performance.now();
      let last = start, longest = 0;
      await history(m, now, WHO, () => false, async () => { longest = Math.max(longest, performance.now() - last); last = performance.now(); });
      all.push(performance.now() - start); pieces.push(longest);
    }
    expect(Math.min(...all)).toBeLessThan(2500); expect(Math.min(...pieces)).toBeLessThan(250);
  });
  it('gives up when nobody is looking', async () => { const m = mindOf(PEOPLE['a year'].map((x) => ({ ...x, at: x.at - 2 })), AT - 2); let n = 0; expect(await history(m, readiness(m), WHO, () => ++n > 1)).toEqual([]); expect(n).toBe(2); });
  it('counts the answers up to a moment', () => { const xs = [5, 4, 4, 1].map((d) => answer('d:acct.bs/one:1', d, true)); expect([6, 5, 4, 2, 1, 0].map((d) => countBy(xs, AT - d * DAY))).toEqual([0, 1, 3, 3, 4, 4]); });
});

describe('what moved it', () => {
  describe('adds up to the whole change, for', () => every((_n, xs, m) => {
    const now = readiness(m), r = moved(m, now, WHO);
    if (!r) { expect(!now.known || xs.length < 25).toBe(true); return; }
    const from = r.since ? weekBefore(xs)!.at : xs[19].at, then = readiness(mindAt(xs, from, WHO));
    expect(r.before).toBeCloseTo(then.expect, 8); expect(r.after).toBe(now.expect);
    expect(r.topics.reduce((a, x) => a + x.by, 0) + r.rest).toBeCloseTo(now.expect - then.expect, 8);
    for (const xs of [r.topics, ...r.topics.map((t) => t.skills)]) for (let i = 1; i < xs.length; i++) expect(Math.abs(xs[i].by)).toBeLessThanOrEqual(Math.abs(xs[i - 1].by));
    for (const t of r.topics) expect(t.skills.every((s) => s.id.startsWith(t.id + '.'))).toBe(true);
  }));
  it('names the skill that was worked on, and counts how it went', () => {
    const before = person({ answers: 100, days: 60, skip: (d) => d < 30, seed: 3 }), xs = [...before, ...[3, 2.5, 2, 1, 0.5, 0.2].map((d, i) => answer('d:val.comps/one:2', d, i !== 0))], r = moved(mindOf(xs), readiness(mindOf(xs)), WHO)!;
    expect(r.since).toBe(addDays(dayOf(AT), -6)); expect(r.topics).toHaveLength(1); expect(r.topics[0]).toMatchObject({ id: 'val', skills: [{ id: 'val.comps', tries: 6, right: 5 }] }); expect(r.topics[0].by).toBeGreaterThan(r.topics[0].skills[0].by); expect(r.topics[0].skills[0].by).toBeGreaterThan(0.05);
  });
  it('measures a first week from the first twenty answers', () => { const xs = PEOPLE['a week'], r = moved(mindOf(xs), readiness(mindOf(xs)), WHO)!, count = new Set(counted().map((c) => c.id)); expect(r.since).toBeNull(); expect(r.topics.flatMap((t) => t.skills).reduce((a, x) => a + x.tries, 0)).toBe(xs.slice(20).filter((x) => count.has(x.skills[0])).length); });
});

describe('how well they know what they know', () => {
  const said = (sure: 0 | 1 | 2, right: number, n: number) => Array.from({ length: n }, (_, i) => answer('d:acct.bs/one:1', 5 - i / 100, i < right, { sure }));
  it('finds the range of a rate', () => { // by hand for 8 of 10: middle 0.7577, half 0.1561
    const r = rate(8, 10); expect(r.low).toBeCloseTo(0.6016, 3); expect(r.high).toBeCloseTo(0.9138, 3);
    expect(rate(0, 0)).toEqual({ low: 0, high: 1 }); expect(rate(5, 5).high).toBeCloseTo(1, 10); expect(rate(0, 5).low).toBeCloseTo(0, 10);
  });
  it('says too sure only when the numbers are certain of it', () => {
    expect(sureness(said(2, 12, 24))).toMatchObject({ kind: 'over', say: 'When you say you are sure, you are right 5 times in 10.' });
    expect(sureness(said(2, 8, 10))).toMatchObject({ kind: 'near', say: 'When you say you are sure, you are right 8 times in 10.' });
    expect(sureness(said(2, 24, 25))).toMatchObject({ kind: 'even', say: 'When you say you are sure, you are right nearly every time.' });
    expect(sureness(said(2, 10, 10))).toMatchObject({ kind: 'even', say: 'When you say you are sure, you are right every time.' });
    expect(sureness(said(2, 7, 7)).kind).toBe('few');
    expect(sureness(said(2, 0, 9)).say).toBe('You said you were sure 9 times, and missed every one.');
  });
  it('notices someone who knows more than they say', () => {
    expect(sureness([...said(2, 14, 15), ...said(1, 24, 25)])).toMatchObject({ kind: 'under', say: 'When you say you are sure, you are right 9 times in 10. When you only think so, you are right nearly every time.' });
    expect(sureness([...said(2, 14, 15), ...said(0, 15, 20)]).say).toMatch(/Even your guesses are right 8 times in 10\.$/);
    expect(sureness(said(1, 30, 34)).say).toMatch(/^You almost never say you are sure, and when you think so you are right 9 times in 10\.$/);
  });
  it('counts each feeling, sure first, and only the latest answers', () => {
    expect(sureness([...said(2, 1, 2), ...said(0, 3, 9)]).rows.map((r) => [r.name, r.right, r.n])).toEqual([['Sure', 1, 2], ['A guess', 3, 9]]);
    expect(sureness([...said(2, 0, 100), ...said(2, 150, 150)]).rows[0]).toMatchObject({ n: 150, right: 150 });
  });
  it('lists what was said with certainty and wrong, newest first', () => { expect(traps([answer('d:acct.bs/one:1', 3, false, { sure: 2 }), answer('d:acct.cf/one:1', 2, false, { sure: 1 }), answer('d:acct.wc/one:1', 1, false, { sure: 2 })]).map((a) => a.item)).toEqual(['d:acct.wc/one:1', 'd:acct.bs/one:1']); });
});

describe('what went wrong', () => {
  const names = (xs: Attempt[]) => misses(xs, CATALOG, AT).open.map((m) => m.key);
  it('keeps the numbers of the last miss, and how often', () => {
    const xs = [answer('d:acct.bs/one:1', 9, false, { seed: 1 }), answer('d:acct.bs/one:2', 4, false, { seed: 2, sure: 2, where: 'interview' })];
    expect(misses(xs, CATALOG, AT)).toMatchObject({ cleared: 0, open: [{ key: 'd:acct.bs/one', item: { item: 'd:acct.bs/one:2' }, seed: 2, times: 2, sure: true, where: 'interview', at: AT - 4 * DAY }] });
  });
  it('moves one out of the way once it goes right, at the same level or a harder one', () => {
    const miss = answer('d:acct.bs/one:2', 9, false);
    expect(misses([miss, answer('d:acct.bs/one:3', 8, true)], CATALOG, AT)).toEqual({ open: [], cleared: 1 });
    expect(names([miss, answer('d:acct.bs/one:1', 8, true)])).toEqual(['d:acct.bs/one']);
    expect(names([miss, answer('d:acct.bs/two:2', 8, true)])).toEqual(['d:acct.bs/one']);
    expect(misses([miss, answer('d:acct.bs/one:2', 8, true), answer('d:acct.bs/one:2', 1, false)], CATALOG, AT)).toMatchObject({ cleared: 0, open: [{ times: 2 }] });
  });
  it('puts recent and often first', () => {
    const xs = [answer('q:val.comps-01', 28, false), answer('d:acct.bs/one:1', 20, false), answer('d:acct.bs/one:1', 13, false), answer('d:acct.cf/one:1', 2, false), answer('d:acct.wc/one:1', 1, false), answer('d:acct.wc/one:1', 0.9, false)].sort((a, b) => a.at - b.at);
    // Weights: 1.9 or so for two misses yesterday, 0.9 for one the day before, 0.9 for two older ones (0.37 + 0.53), 0.25 for a month ago.
    expect(names(xs)).toEqual(['d:acct.wc/one', 'd:acct.cf/one', 'd:acct.bs/one', 'q:val.comps-01']);
    expect(misses(xs, CATALOG, AT).open.map((m) => +m.weight.toFixed(2))).toEqual([1.91, 0.91, 0.9, 0.25]);
  });
  it('leaves out what cannot be asked again', () => { expect(misses([{ ...answer('d:acct.bs/one:1', 1, false), item: 'i:fit.story/open' }, { ...answer('d:acct.bs/one:1', 1, false), item: 's:acct.link/3' }], CATALOG, AT)).toEqual({ open: [], cleared: 0 }); });
  it('groups by skill, the heaviest first', () => {
    const { open } = misses([answer('d:acct.bs/one:1', 3, false), answer('q:val.comps-01', 2, false), answer('d:acct.bs/two:1', 1, false)], CATALOG, AT);
    expect(bySkill(open).map((g) => [g.id, g.misses.length])).toEqual([['acct.bs', 2], ['val.comps', 1]]);
  });
  it('finds another like it', () => {
    const drill = misses([answer('d:acct.bs/one:2', 1, false)], CATALOG, AT).open[0], q = answer('q:acct.bs-01', 1, false), question = misses([q], CATALOG, AT).open[0];
    expect(another(drill, CATALOG, [])).toBe('d:acct.bs/one:2');
    expect(another(question, CATALOG, [q])).toBe('q:acct.bs-02');
    const three = [...CATALOG, { ...item('q:acct.bs-01'), item: 'q:acct.bs-03' }];
    expect(another(question, three, [answer('q:acct.bs-02', 3, true), q])).toBe('q:acct.bs-03');
    expect(another(question, three, [{ ...q, item: 'q:acct.bs-03', at: AT - 9 * DAY }, answer('q:acct.bs-02', 3, true), q])).toBe('q:acct.bs-03');
    expect(another(question, [item('q:acct.bs-01'), item('d:acct.bs/one:2')], [q])).toBe('d:acct.bs/one:2');
    expect(another(question, [item('q:acct.bs-01')], [q])).toBe('q:acct.bs-01');
  });
  describe('adds up, for', () => every((_n, xs) => {
    const { open, cleared } = misses(xs, CATALOG, AT), keys = new Set(xs.filter((x) => !x.right).map((x) => x.item.replace(/^(d:.*):\d$/, '$1')));
    expect(open.length + cleared).toBe(keys.size);
    for (const o of open) { const last = xs.filter((x) => x.item.startsWith(o.key)).at(-1)!; expect(last.right && last.level >= o.item.level).toBe(false); }
  }));
});

describe('what has been done', () => {
  it('has a week for each week with answers and no others, and a late night counts as the day before', () => {
    const at = (day: number, h: number, ms = 60_000) => ({ ...answer('d:acct.bs/one:1', 0, true, { ms }), at: new Date(2026, 11, day, h).getTime() }); // December 2026: the 7th, 14th, 21st and 28th are Mondays
    expect(weeks([at(9, 12), at(13, 23, 3_600_000), at(14, 2), at(28, 3), at(28, 5)])).toEqual([{ from: '2026-12-28', minutes: 1, answers: 1, right: 1 }, { from: '2026-12-21', minutes: 1, answers: 1, right: 1 }, { from: '2026-12-07', minutes: 12, answers: 3, right: 3 }]);
  });
  it('counts lessons once and interviews each time', () => {
    const d = (id: string, kind: Done['kind'], days: number, o: Partial<Done> = {}) => ({ id, kind, at: AT - days * DAY, times: 1, ...o });
    expect(did([d('lesson:acct.bs', 'lesson', 3, { times: 4 }), d('lesson:acct.cf', 'lesson', 1), d('interview:first', 'interview', 2, { times: 3, best: 0.7, score: 0.5 }), d('look:first', 'look', 9)])).toEqual([
      { kind: 'lesson', one: 'lesson', more: 'lessons', n: 2, last: AT - DAY, lastId: 'acct.cf' }, { kind: 'interview', one: 'interview', more: 'interviews', n: 3, last: AT - 2 * DAY, lastId: 'first', best: 0.7 }]);
  });
  describe('adds up, for', () => every((_n, xs, m) => { const w = weeks(xs); expect(w.reduce((a, x) => a + x.answers, 0)).toBe(xs.length); expect(w.reduce((a, x) => a + x.minutes, 0)).toBeCloseTo(m.minutes, 6); expect(w.every((x) => x.answers > 0)).toBe(true); }));
});

describe('a look back at the last seven days', () => {
  const back = (xs: Attempt[], done: (Done & { id: string })[] = []) => { const m = mindOf(xs); return lookBack(m, readiness(m), WHO, done, HAS); };
  it('is nothing when there was nothing', () => { expect(back([])).toBeNull(); expect(back(PEOPLE['back after three months'])).toBeNull(); });
  it('is one or two sentences after one answer', () => { expect(back(PEOPLE['one answer'])!.says).toEqual(['In the last seven days you answered 1 question in 1 min.', '19 more answers, on three topics or more, and this page can say how an interview would go.']); });
  it('says what was done, what moved, what was hard and where that leaves them', () => {
    const before = person({ answers: 120, days: 60, skip: (d) => d < 20, seed: 5, good: () => 0.5 });
    const xs = [...before, ...[6, 5, 4, 3, 2, 1].map((d) => answer('d:acct.wc/one:2', d, true)), ...[5.5, 4.5, 3.5, 2.5].map((d, i) => answer('d:val.comps/one:2', d, i === 3))].sort((a, b) => a.at - b.at), r = back(xs, [{ id: 'lesson:acct.wc', kind: 'lesson', at: AT - DAY, times: 1 }, { id: 'sheet:three', kind: 'sheet', at: AT - DAY, times: 1 }, { id: 'lesson:acct.bs', kind: 'lesson', at: AT - 20 * DAY, times: 1 }])!;
    expect(r.says).toHaveLength(4);
    expect(r.says[0]).toBe('In the last seven days you answered 10 questions in 8 min, mostly on accounting, and finished 1 lesson and 1 model.');
    expect(r.says[1]).toMatch(/^Working capital moved most: an interview question on it would now go right about \d times in 10, up from \d\.$/);
    expect(r.says[2]).toBe('Comparable companies gave the most trouble, with three of four missed.');
    expect(r.says[3]).toMatch(/^If the interview were today, you would get about \d+ of 12, (up from \d+ a week ago|down from \d+ a week ago|the same as a week ago)\.$/);
    expect(r.next).toBe('val.comps');
  });
  it('does not claim a skill moved when it had never been tried', () => { const xs = [0.4, 0.3, 0.2, 0.1].map((d) => answer('d:acct.wc/one:2', d, true)); expect(back(xs)!.says[1]).toMatch(/^Working capital went best: .* about \d times in 10\.$/); });
  it('is kind when nothing went right', () => { const r = back(Array.from({ length: 6 }, (_, i) => answer('d:acct.wc/one:2', 1 - i / 100, false)))!; expect(r.says).toEqual(['In the last seven days you answered 6 questions in 5 min, all on accounting.', 'None went right yet, and that is what the lessons are for.', 'Working capital gave the most trouble, with six of six missed.', '14 more answers, on three topics or more, and this page can say how an interview would go.']); });
  it('does not blame the skill it has just praised', () => {
    const on = (name: string, n: number, right: number, at: number) => Array.from({ length: n }, (_, i) => answer(name, at - i / 100, i < right)), rest = ['val.comps', 'dcf.wacc', 'ev.bridge', 'lbo.basics'].flatMap((id, i) => on(`d:${id}/one:2`, 1, i % 2, 2 - i / 10));
    const long = person({ answers: 400, days: 90, skip: (d) => d < 12, seed: 8, good: () => 0.9, topics: ['acct'] }); // so that nothing moves much this week
    expect(back([...long, ...on('d:acct.wc/one:2', 16, 14, 3), ...rest])!.says.slice(1, 3)).toEqual(['Working capital went best, with 14 of 16 right.', 'Nothing else went wrong more than once.']);
    expect(back([...long, ...on('d:acct.wc/one:2', 16, 14, 3), ...on('d:acct.bs/one:2', 9, 7, 2.5), ...rest])!.says[2]).toBe('Balance sheet went wrong twice in nine, which is fine.');
    expect(back([...long, ...on('d:acct.wc/one:2', 16, 15, 3), ...rest])!.says[2]).toBe('Nothing went wrong more than once.');
    for (let seed = 1; seed <= 40; seed++) { const says = back(person({ answers: 20 + seed * 9, days: 14, seed, good: () => 0.55 + (seed % 5) * 0.1, topics: seed % 2 ? ['acct', 'ev'] : undefined }))!.says, names = says.slice(1, 3).map((x) => ALL_SKILLS.find((k) => x.startsWith(k.name))?.id).filter(Boolean); expect(new Set(names).size, says.join(' ')).toBe(names.length); }
  });
  it('says why there is no number when all the answers are on one thing', () => { const r = back(Array.from({ length: 30 }, (_, i) => answer('d:math.est/one:2', 1 - i / 100, i % 5 !== 0)))!; expect(r.says.at(-1)).toMatch(/^So far the answers are all on a few topics\./); });
  describe('reads well, for', () => every((name, xs) => { const r = back(xs); if (!r) return; expect(r.says.length).toBeLessThanOrEqual(4); expect(r.says.flatMap((s) => problems(s, name))).toEqual([]); for (const s of r.says) expect(s).toMatch(/^[A-Z0-9].*\.$/); }));
});

describe('with the real log', () => {
  beforeEach(async () => { await store.startOver(); });
  it('ends exactly where the first screen is', async () => {
    for (let i = 0; i < 60; i++) { const c = CATALOG[(i * 37) % CATALOG.length]; remember({ ex: { item: c.item, skills: [...c.skills], level: c.level }, seed: i, verdict: { score: i % 3 ? 1 : 0, right: i % 3 > 0 }, ms: 30_000, where: 'session' }); }
    const line = await history(mind(), ready(), me.get()), first = ready();
    expect(first.known).toBe(true);
    expect(line.at(-1)).toMatchObject({ expect: first.expect, low: first.low, high: first.high, of: first.of });
  });
  it('reads finished things as they are saved', () => { finish('lesson', 'acct.bs'); finish('interview', 'first', { score: 0.6 }); finish('interview', 'first', { score: 0.8 }); award('x', { shape: 'plate', title: 'A', line: 'B', tint: 0, seed: 1, from: 'deal' }); expect(did(done.all()).map((d) => [d.kind, d.n, d.best])).toEqual([['lesson', 1, undefined], ['interview', 2, 0.8]]); });
});

/** The point on a bell curve with this much below it, near enough for a test. */
function normal(p: number): number { let lo = -6, hi = 6; for (let i = 0; i < 60; i++) { const x = (lo + hi) / 2; if (below(x) < p) lo = x; else hi = x; } return lo; }
function below(x: number): number { let s = 0; const n = 400, h = (x + 8) / n; for (let i = 0; i < n; i++) { const t = -8 + (i + 0.5) * h; s += Math.exp((-t * t) / 2); } return (s * h) / Math.sqrt(2 * Math.PI); }
