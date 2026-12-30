/** What went wrong and has not gone right since, with a way back to the same question. */
import type { CatalogItem } from '~/core/catalog';
import type { Attempt } from '~/core/mastery';
import type { SkillId } from '~/core/skills';
import { DAY } from '~/core/time';

export interface Miss {
  /** The drill without its level, or the question. */
  key: string;
  /** The version that was missed last. */
  item: CatalogItem;
  /** The numbers it had. */
  seed?: number;
  /** How often it went wrong, in all. */
  times: number;
  at: number;
  /** They said they were sure, the last time. */
  sure: boolean;
  where: Attempt['where'];
  /** Recent and often come first: a miss counts half as much two weeks later. */
  weight: number;
}
export interface Misses { open: Miss[]; /** Missed once, right since. */ cleared: number }
const HALF = 14 * DAY;
const keyOf = (item: string): string => (item.startsWith('d:') ? item.replace(/:\d$/, '') : item);

/** A drill moves out of the way once it goes right at the same level or a harder one. */
export function misses(attempts: readonly Attempt[], catalog: readonly CatalogItem[], now: number): Misses {
  const of = new Map(catalog.map((c) => [c.item, c])), all = new Map<string, Miss & { open: boolean }>();
  for (const a of attempts) {
    const key = keyOf(a.item), was = all.get(key);
    if (a.right) { if (was && a.level >= was.item.level) was.open = false; continue; }
    const item = of.get(a.item);
    if (item) all.set(key, { key, item, seed: a.seed, times: (was?.times ?? 0) + 1, at: a.at, sure: a.sure === 2, where: a.where, weight: (was ? was.weight * 0.5 ** ((a.at - was.at) / HALF) : 0) + 1, open: true });
  }
  const xs = [...all.values()], open = xs.filter((x) => x.open).map(({ open: _, ...x }) => ({ ...x, weight: x.weight * 0.5 ** (Math.max(0, now - x.at) / HALF) })).sort((a, b) => b.weight - a.weight || b.at - a.at);
  return { open, cleared: xs.length - open.length };
}

/** By skill, in the order of what weighs most. */
export function bySkill(xs: readonly Miss[]): { id: SkillId; misses: Miss[] }[] {
  const by = new Map<SkillId, Miss[]>();
  for (const x of xs) { const id = x.item.skills[0]; by.set(id, [...(by.get(id) ?? []), x]); }
  const weight = (ys: Miss[]) => ys.reduce((a, y) => a + y.weight, 0);
  return [...by].map(([id, ys]) => ({ id, misses: ys })).sort((a, b) => weight(b.misses) - weight(a.misses));
}

/** Another like it: the same drill with new numbers, or the question on the same skill that has waited longest for an answer. */
export function another(m: Miss, catalog: readonly CatalogItem[], attempts: readonly Attempt[]): string {
  if (m.item.type === 'drill') return m.item.item;
  const last = new Map(attempts.map((a) => [a.item, a.at])), near = catalog.filter((c) => c.skills[0] === m.item.skills[0] && c.item !== m.item.item), wait = (c: CatalogItem) => last.get(c.item) ?? 0;
  const best = (xs: CatalogItem[]) => xs.sort((a, b) => wait(a) - wait(b) || Math.abs(a.level - m.item.level) - Math.abs(b.level - m.item.level) || b.asks - a.asks)[0]?.item;
  return best(near.filter((c) => c.type === 'question')) ?? best(near) ?? m.item.item;
}
