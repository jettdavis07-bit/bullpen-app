/** Every drill in the app, at every level, with many seeds. New files are picked up by themselves. To run one topic, one skill or one drill, loading little else: DRILLS=acct npx vitest run test/drills/all.test.ts, or DRILLS=acct.wc,acct.link */
import { describe, expect, it } from 'vitest';
import { build, type Drill } from '~/core/exercise';
import { isSkill, topicOf, type SkillId } from '~/core/skills';
import { taskProblems } from '../helpers/task';

/** Files that make drills for several topics from one engine. The index puts each drill under its own topic. */
const SHARED = ['/drills/acct/events.ts'];
const only = (process.env.DRILLS ?? '').split(',').map((x) => x.trim()).filter(Boolean), SEEDS = +(process.env.SEEDS ?? 60);
const files = Object.entries(import.meta.glob<{ drills?: Drill[] }>('../../src/drills/*/*.ts')).filter(([p]) => !only.length || only.some((x) => p.includes(`/drills/${x.split('.')[0]}/`)) || SHARED.some((f) => p.endsWith(f)));
const all = (await Promise.all(files.map(async ([path, load]) => ((await load()).drills ?? []).map((d) => ({ d, path }))))).flat();

const picked = all.filter((x) => !only.length || only.some((o) => x.d.id.startsWith(o)));

it('finds the drills that were asked for', () => { for (const o of only.length ? only : ['']) expect(picked.some((x) => x.d.id.startsWith(o)), `a drill whose id starts with "${o}"`).toBe(true); });
it('has no two drills with the same id', () => { const ids = all.map((x) => x.d.id); expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([]); });

for (const { d, path } of picked) describe(d.id, () => {
  it('is filed where it belongs', () => {
    expect(d.id).toMatch(/^[a-z]+\.[a-z]+\/[a-z0-9-]+$/);
    expect(d.skills[0]).toBe(d.id.split('/')[0]);
    expect(d.skills.every(isSkill)).toBe(true);
    if (!SHARED.some((f) => path.endsWith(f))) expect(path).toContain(`/drills/${topicOf(d.skills[0] as SkillId)}/`);
    expect(d.levels.length).toBeGreaterThan(0);
  });
  for (const level of d.levels) it(`level ${level} holds up`, () => {
    const bad = new Set<string>(), prompts = new Set<string>();
    for (let seed = 0; seed < SEEDS; seed++) {
      const ex = build(d, seed * 7919 + 1, level);
      if (seed < 3) expect(build(d, seed * 7919 + 1, level)).toEqual(ex);
      for (const p of taskProblems(ex, `seed ${seed * 7919 + 1}`)) bad.add(p);
      prompts.add(JSON.stringify([ex.prompt, ex.show, ex.kind === 'choice' ? ex.options : ex.kind === 'sort' ? ex.cards : 0]));
      if (bad.size > 5) break;
    }
    expect([...bad]).toEqual([]);
    expect(prompts.size, 'different questions out of ' + SEEDS).toBeGreaterThan(Math.min(6, SEEDS / 4));
  });
});
