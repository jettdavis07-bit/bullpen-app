import { describe, expect, it } from 'vitest';
import type { Level } from '~/core/exercise';
import { calibration, chance, counted, gradeOf, pack, readiness, standing, strength, think, unpack, type Attempt } from '~/core/mastery';
import { sigmoid } from '~/core/num';
import { Rng } from '~/core/rng';
import type { SkillId } from '~/core/skills';

const DAY = 86_400_000, T = Date.UTC(2027, 0, 5, 18);
const one = (o: Partial<Attempt>): Attempt => ({ at: T, item: 'd:acct.link/dep:2', score: 1, right: true, ms: 30_000, hints: 0, where: 'session', skills: ['acct.link'], level: 2, ...o });

describe('keeping an answer', () => {
  it('comes back the same', () => {
    for (const a of [one({}), one({ seed: 99, sure: 2 }), one({ skills: ['acct.link', 'acct.tax'], score: 0.5, right: false, hints: 1 }), one({ item: 'q:ev.moves-04', skills: ['ev.moves'], level: 3, where: 'interview' })]) {
      const { at, ...rest } = a;
      expect(unpack(JSON.parse(JSON.stringify(pack(rest))), at)).toEqual({ seed: undefined, sure: undefined, ...a });
    }
  });
  it('grades an answer the way the schedule needs', () => {
    expect(gradeOf(one({ score: 0.3, right: false }))).toBe(1);
    expect(gradeOf(one({ score: 0.7, right: false }))).toBe(2);
    expect(gradeOf(one({ sure: 0 }))).toBe(2);
    expect(gradeOf(one({}))).toBe(3);
    expect(gradeOf(one({ sure: 2, ms: 10_000 }), 60)).toBe(4);
  });
});

describe('skill levels', () => {
  it('find the true level of a pretend student', () => {
    const r = new Rng(11);
    for (const truth of [-1.5, 0, 1.5]) {
      const xs: Attempt[] = [];
      for (let i = 0; i < 80; i++) { const level = r.int(1, 3) as Level, ok = r.next() < sigmoid(truth - { 1: -0.9, 2: 0.15, 3: 1.05 }[level]); xs.push(one({ at: T + i * 60_000, level, item: `d:acct.link/dep:${level}`, right: ok, score: ok ? 1 : 0 })); }
      const s = think(xs, { at: T + DAY / 2 }).skills.get('acct.link')!;
      expect(Math.abs(s.mu - truth)).toBeLessThan(0.6);
      expect(s.v).toBeLessThan(0.25);
    }
  });
  it('sink, slowly, with time away', () => {
    const xs = Array.from({ length: 12 }, (_, i) => one({ at: T + i * DAY }));
    const soon = think(xs, { at: T + 12 * DAY }).skills.get('acct.link')!, later = think(xs, { at: T + 100 * DAY }).skills.get('acct.link')!;
    expect(strength(soon)).toBeGreaterThan(0.75);
    expect(strength(later)).toBeLessThan(strength(soon));
    expect(strength(later)).toBeGreaterThan(0.6);
    expect(standing(soon)).toBe('strong');
  });
  it('one lucky day is not "strong"', () => { expect(standing(think(Array.from({ length: 30 }, (_, i) => one({ at: T + i * 1000, level: 3 })), { at: T + DAY }).skills.get('acct.link')!)).toBe('solid'); });
  it('say something about the neighbors', () => {
    const good = think(Array.from({ length: 20 }, () => one({})), { at: T }), none = think([], { at: T });
    expect(good.skills.get('acct.wc')!.mu).toBeGreaterThan(none.skills.get('acct.wc')!.mu);
    expect(good.skills.get('acct.wc')!.mu).toBeGreaterThan(good.skills.get('lbo.paper')!.mu);
    expect(standing(good.skills.get('acct.wc')!)).toBe('untried');
  });
});

describe('readiness', () => {
  const student = (level: number, n: number): Attempt[] => { const r = new Rng(5), pool = counted(); return Array.from({ length: n }, (_, i) => { const id = r.pick(pool).id as SkillId, lv = r.int(1, 3) as Level, ok = r.next() < sigmoid(level - { 1: -0.9, 2: 0.15, 3: 1.05 }[lv]); return one({ at: T + i * 60_000, item: `d:${id}/x:${lv}`, skills: [id], level: lv, right: ok, score: ok ? 1 : 0 }); }); };
  it('rises with skill and stays inside the page', () => {
    const [weak, mid, top] = [-1.2, 0.3, 2.5].map((l) => readiness(think(student(l, 500), { at: T + DAY })));
    expect(weak.expect).toBeLessThan(mid.expect);
    expect(mid.expect).toBeLessThan(top.expect);
    expect(top.expect).toBeGreaterThan(9.5);
    for (const r of [weak, mid, top]) { expect(r.spread.reduce((a, b) => a + b, 0)).toBeCloseTo(1); expect(r.low).toBeLessThanOrEqual(r.expect + 0.5); expect(r.high).toBeGreaterThanOrEqual(r.expect - 0.5); expect(r.high).toBeLessThanOrEqual(12); }
  });
  it('does not pretend to know someone new', () => { expect(readiness(think([], { at: T })).known).toBe(false); expect(readiness(think(student(0, 300), { at: T })).known).toBe(true); });
  it('counts oil and gas only when asked to', () => { expect(counted().some((s) => s.id.startsWith('energy'))).toBe(false); expect(counted(['energy']).some((s) => s.id.startsWith('energy'))).toBe(true); });
  it('points at what is asked often and weak', () => { const g = readiness(think(student(2.5, 400).filter((a) => a.skills[0] !== 'dcf.wacc'), { at: T + DAY })).gains; expect(g.slice(0, 6).map((x) => x.id)).toContain('dcf.wacc'); });
  it('is quick enough to run on a phone', () => { const m = think(student(0, 5000), { at: T }), t = performance.now(); readiness(m); expect(performance.now() - t).toBeLessThan(250); });
});

it('calibration counts by how sure you were', () => {
  expect(calibration([one({ sure: 2 }), one({ sure: 2, right: false }), one({ sure: 0 })])).toEqual([{ sure: 0, n: 1, right: 1 }, { sure: 1, n: 0, right: 0 }, { sure: 2, n: 2, right: 0.5 }]);
  expect(chance({ mu: 0.15, v: 0 }, 2)).toBeCloseTo(0.5);
});
