import { expect, it } from 'vitest';
import { readCatalog } from '~/core/catalog';
import { rows } from '~/generated/catalog';
import { readiness, think, type Attempt } from '~/core/mastery';
import { review } from '~/core/memory';
import { plan } from '~/core/planner';
import { Rng } from '~/core/rng';
import { counted } from '~/core/mastery';
import { topicOf } from '~/core/skills';

const catalog = readCatalog(rows);
const noon = new Date(2027, 0, 5, 12).getTime(), day = 86400000;
it('does not infer an interview from accounting alone, even with a long history', () => {
  const attempts = catalog.filter(c => c.skills[0].startsWith('acct.')).map((c, i): Attempt => ({
    at: noon + i, item: c.item, score: 1, right: true, hints: 0, ms: 25000, where: 'session', level: c.level, skills: [...c.skills],
  }));
  expect(readiness(think(attempts, { at: noon + day })).known).toBe(false);
});
it('treats a review one minute earlier tomorrow as a separate practice day', () => {
  const a = review(undefined, 3, noon);
  expect(review(a, 3, noon + day - 60000).s).toBeCloseTo(review(a, 3, noon + day).s, 6);
  expect(review(a, 3, noon + 15 * 3600000).s).toBeLessThan(review(a, 3, noon + 16 * 3600000).s);
});
for (const accuracy of [0.4, 0.7, 0.95]) it(`covers all topics in 90 five-minute sessions at ${accuracy}`, () => {
  const attempts: Attempt[] = [], rng = new Rng(42), topics = new Set<string>(), levels = [0, 0, 0];
  for (let d = 0; d < 90; d++) {
    const now = noon + day * d;
    const entries = plan({ minutes: 5, mind: think(attempts, { at: now }), now, catalog, seed: 100 + d });
    for (const { item: c, seconds } of entries) {
      const right = rng.chance(accuracy);
      topics.add(topicOf(c.skills[0]));
      if (d >= 30) levels[c.level - 1]++;
      attempts.push({ at: now + attempts.length, item: c.item, score: +right, right, hints: 0, ms: seconds * 1000, where: 'session', level: c.level, skills: [...c.skills] });
    }
  }
  expect(topics).toEqual(new Set(counted().map(s => topicOf(s.id))));
  if (accuracy > 0.9) expect(levels[1] + levels[2]).toBeGreaterThan(levels[0]);
});
