/** Every drill in the app, at every level, with many seeds. New files are picked up by themselves. To run one topic: DRILLS=acct npx vitest run test/drills/all.test.ts */
import { describe, expect, it } from 'vitest';
import { build, type Drill } from '~/core/exercise';
import { isSkill, topicOf, type SkillId } from '~/core/skills';
import { taskProblems } from '../helpers/task';

const files = import.meta.glob<{ drills?: Drill[] }>('../../src/drills/*/*.ts', { eager: true });
const only = process.env.DRILLS ?? '', SEEDS = +(process.env.SEEDS ?? 60);
const all = Object.entries(files).flatMap(([path, m]) => (m.drills ?? []).map((d) => ({ d, path })));

it('has no two drills with the same id', () => { const ids = all.map((x) => x.d.id); expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([]); });

/** Files that make drills for several topics from one engine. The index puts each drill under its own topic. */
const SHARED = ['/drills/acct/events.ts'];

for (const { d, path } of all.filter((x) => x.d.id.startsWith(only))) describe(d.id, () => {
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
