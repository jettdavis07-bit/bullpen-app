import { describe, expect, it } from 'vitest';
import type { CatalogItem } from '~/core/catalog';
import type { Level, TaskKind } from '~/core/exercise';
import { think, type Attempt } from '~/core/mastery';
import { nextSkill, plan, type PlanOptions } from '~/core/planner';
import { Rng } from '~/core/rng';
import { ALL_SKILLS, topicOf, type SkillId } from '~/core/skills';

const DAY = 86_400_000, NOW = Date.UTC(2027, 0, 20, 18);
const KINDS: [TaskKind, number][] = [['number', 60], ['choice', 35], ['flow', 120], ['sort', 60], ['grid', 150]];
const catalog: CatalogItem[] = ALL_SKILLS.flatMap((s) => [
  ...([1, 2, 3] as Level[]).flatMap((level) => [0, 1].map((n): CatalogItem => { const [kind, seconds] = KINDS[(s.id.length + level + n) % KINDS.length]; return { item: `d:${s.id}/x${n}:${level}`, type: 'drill', name: 'x', skills: [s.id], level, seconds, kind, asks: s.asks }; })),
  ...([1, 2, 3] as Level[]).map((level): CatalogItem => ({ item: `q:${s.id}-0${level}`, type: 'question', name: 'q', skills: [s.id], level, seconds: 75, kind: 'recall', asks: s.asks, quick: level < 3 })),
]);
const did = (item: string, ago: number, right = true): Attempt => { const c = catalog.find((x) => x.item === item)!; return { at: NOW - ago * DAY, item, score: right ? 1 : 0, right, ms: 30_000, hints: 0, where: 'session', skills: [...c.skills], level: c.level }; };
const go = (attempts: Attempt[], o: Partial<PlanOptions> = {}) => plan({ minutes: 5, mind: think([...attempts].sort((a, b) => a.at - b.at), { at: NOW }), catalog, now: NOW, seed: 1, ...o });
const total = (xs: { seconds: number }[]) => xs.reduce((a, x) => a + x.seconds, 0);

/** A few weeks of mixed work. */
const history = (n = 120, seed = 4): Attempt[] => { const r = new Rng(seed), ids = ALL_SKILLS.filter((s) => ['acct', 'ev', 'val', 'dcf'].includes(s.topic)); return Array.from({ length: n }, () => { const s = r.pick(ids); return did(`d:${s.id}/x${r.int(0, 1)}:${r.int(1, 2)}`, r.float(1, 25), r.chance(0.65)); }); };

describe('the first session', () => {
  const p = go([], { minutes: 6 });
  it('looks across topics with short questions', () => { expect(p.length).toBeGreaterThan(5); expect(new Set(p.map((x) => topicOf(x.item.skills[0]))).size).toBeGreaterThan(4); expect(p.every((x) => x.why === 'look' && (x.quick || x.item.kind !== 'recall'))).toBe(true); });
  it('starts where the person says they are', () => {
    const EARLY = ['acct.is', 'acct.bs', 'acct.cf', 'acct.da', 'ev.bridge', 'dcf.discount', 'ma.process', 'energy.basics', 'energy.reserves', 'math.pct', 'math.mult'];
    for (let seed = 0; seed < 30; seed++) {
      const isNew = go([], { start: 'new', also: ['energy'], seed }), ready = go([], { start: 'ready', seed });
      expect(isNew.length).toBeGreaterThan(3); expect(isNew.every((x) => x.item.level === 1 && EARLY.includes(x.item.skills[0])), isNew.map((x) => x.item.item).join()).toBe(true);
      expect(ready.length).toBeGreaterThan(3); expect(ready.every((x) => x.item.level > 1 && x.item.asks > 3), ready.map((x) => x.item.item).join()).toBe(true);
    }
  });
  it('leaves out what was not asked for', () => { expect(p.some((x) => ['fit', 'desk', 'energy', 'founder'].includes(topicOf(x.item.skills[0])))).toBe(false); });
});

describe('an ordinary session', () => {
  it('fits the time', () => { for (const minutes of [5, 10, 25]) for (let seed = 0; seed < 12; seed++) { const s = total(go(history(), { minutes, seed })); expect(s).toBeGreaterThan(minutes * 60 * 0.6); expect(s).toBeLessThan(minutes * 60 * 1.35 + 40); } });
  it('repeats nothing and mixes skills', () => {
    for (let seed = 0; seed < 25; seed++) {
      const p = go(history(120, seed), { minutes: 15, seed });
      expect(new Set(p.map((x) => x.item.item)).size).toBe(p.length);
      let same = 0;
      for (let i = 1; i < p.length; i++) if (p[i].item.skills[0] === p[i - 1].item.skills[0]) same++;
      expect(same).toBeLessThanOrEqual(1);
    }
  });
  it('opens and closes with things they can do', () => { for (let seed = 0; seed < 10; seed++) { const h = history(200, seed), p = go(h, { minutes: 12, seed }), m = think(h, { at: NOW }); expect(p[0].item.seconds).toBeLessThanOrEqual(75); expect(m.skills.get(p[p.length - 1].item.skills[0])).toBeTruthy(); } });
  it('brings back what is about to be forgotten', () => { const p = go([did('d:acct.link/x0:1', 20), did('d:ev.bridge/x0:1', 20), ...history(30)], { minutes: 12 }); expect(p.some((x) => x.why === 'due')).toBe(true); });
  it('is the same for the same seed', () => { expect(go(history(), { seed: 9 })).toEqual(go(history(), { seed: 9 })); });
  it('brings nothing new the day before', () => { for (let seed = 0; seed < 8; seed++) expect(go(history(150, seed), { minutes: 10, seed, daysLeft: 1 }).filter((x) => x.why === 'new').length).toBe(0); });
  it('stays quiet when asked to', () => { for (let seed = 0; seed < 8; seed++) expect(go(history(), { silent: true, seed, minutes: 15 }).every((x) => x.item.type === 'drill' || x.quick)).toBe(true); });
});

describe('working on one thing', () => {
  it('stays on the skill', () => { const p = go(history(), { only: { skill: 'lbo.paper' }, minutes: 10 }); expect(p.length).toBeGreaterThan(2); expect(p.every((x) => x.item.skills[0] === 'lbo.paper')).toBe(true); });
  it('stays on the topic, optional ones too', () => { const p = go([], { only: { topic: 'energy' }, minutes: 10 }); expect(p.length).toBeGreaterThan(3); expect(p.every((x) => topicOf(x.item.skills[0]) === 'energy')).toBe(true); });
  it('gives up politely when there is nothing', () => { expect(go([], { catalog: [] })).toEqual([]); });
});

it('suggests something asked often whose groundwork is done', () => {
  const s = nextSkill(think([], { at: NOW }));
  expect(['acct.cf', 'acct.is', 'acct.bs', 'ma.process', 'math.pct', 'ev.bridge', 'acct.link'] as SkillId[]).toContain(s);
});
