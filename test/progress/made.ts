/** Made-up people for these tests: what they answered, when, and how well. Every number here can be worked out again. */
import { readCatalog, type CatalogItem } from '~/core/catalog';
import type { Attempt, Sure } from '~/core/mastery';
import { Rng } from '~/core/rng';
import { ALL_SKILLS, type SkillId } from '~/core/skills';
import { DAY } from '~/core/time';

/** Noon on a Wednesday. */
export const AT = new Date(2026, 11, 30, 12).getTime();
/** Two drills at three levels and two questions for every skill, so nothing here depends on what has been written so far. */
export const CATALOG: CatalogItem[] = readCatalog(ALL_SKILLS.flatMap((s) => [
  ...([1, 2, 3] as const).flatMap((l) => ['one', 'two'].map((d) => [`d:${s.id}/${d}:${l}`, `${s.name}, drill ${d}`, s.id, 60, 'number', s.asks, 0, l] as Parameters<typeof readCatalog>[0][number])),
  ...['01', '02'].map((n) => [`q:${s.id}-${n}`, `${s.name}, question ${n}?`, s.id, 90, 'recall', s.asks, 1, 2] as Parameters<typeof readCatalog>[0][number]),
]));
export const item = (name: string): CatalogItem => CATALOG.find((c) => c.item === name)!;
export const HAS: ReadonlySet<SkillId> = new Set(CATALOG.map((c) => c.skills[0]));

/** One answer, `days` before AT. */
export function answer(name: string, days: number, right: boolean, o: Partial<Attempt> = {}): Attempt {
  const c = item(name);
  return { at: AT - days * DAY, item: name, seed: 7, score: right ? 1 : 0.2, right, ms: 45_000, hints: 0, where: 'session', skills: [...c.skills], level: c.level, ...o };
}
/** Many answers over many days. `good` is the chance of getting one right, which can grow with time (0 at the start, 1 at the end). */
export function person(o: { answers: number; days: number; good?: (t: number, c: CatalogItem) => number; topics?: string[]; seed?: number; sure?: boolean; skip?: (day: number) => boolean }): Attempt[] {
  const rng = new Rng(o.seed ?? 11), pool = CATALOG.filter((c) => !o.topics || o.topics.includes(c.skills[0].split('.')[0]));
  const when = Array.from({ length: o.answers }, () => { for (;;) { const d = rng.next() * o.days; if (!o.skip?.(Math.floor(d))) return AT - d * DAY - 60_000; } }).sort((a, b) => a - b);
  return when.map((at, i) => { const c = rng.pick(pool), right = rng.chance(o.good?.(o.answers > 1 ? i / (o.answers - 1) : 1, c) ?? 0.6), sure = o.sure === false ? undefined : (rng.int(0, 2) as Sure); return { at, item: c.item, seed: rng.int(1, 1e6), score: right ? 1 : 0.2, right, ms: 20_000 + rng.int(0, 60_000), hints: 0, where: 'session', skills: [...c.skills], level: c.level, ...(sure == null ? {} : { sure }) }; });
}
