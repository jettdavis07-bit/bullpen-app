/**
 * The decision, worked out from the marks and nothing else. How it was said, who it was and what Claude made of it do not enter,
 * and a better mark can never lead to a worse decision. Putting it into words comes afterwards.
 */
import { clamp, sum } from '~/core/num';
import { skill, topicOf, type SkillId } from '~/core/skills';
import type { Kind, Slot, Turn } from './types';

/** `yes` passes them on. `maybe` means it depends on who else came. `short` is too little to say anything. */
export type Call = 'yes' | 'maybe' | 'no' | 'short';
export const ORDER: Record<Call, number> = { short: 0, no: 0, maybe: 1, yes: 2 };

const WEIGHT: Record<Slot, number> = { open: 1.4, why: 1.2, tech: 1, judge: 1.2, story: 1.3, ask: 0.4, bye: 0 };
/** A fair answer to a hard question says more than a fair answer to an easy one. */
const HARD = [0.94, 1, 1.08];

export interface Weighed { id: string; slot: Slot; score: number; level: number }
export interface Verdict { call: Call; /** 0 to 1. */ all: number; tech: number | null; fit: number | null; marked: number }

const average = (xs: readonly Weighed[]): number | null => { const w = sum(xs.map((x) => WEIGHT[x.slot])); return w ? sum(xs.map((x) => WEIGHT[x.slot] * clamp(x.score * HARD[x.level - 1], 0, 1))) / w : null; };
const isTech = (x: Weighed): boolean => x.slot === 'tech';

/** What each kind of interview needs before it is a yes. A fit round is about the person, so finance counts for less there. */
const BAR: Record<Kind, { tech: number; fit: number; all: number }> = { first: { tech: 0.58, fit: 0.52, all: 0.64 }, tech: { tech: 0.64, fit: 0.4, all: 0.64 }, fit: { tech: 0.35, fit: 0.64, all: 0.62 }, energy: { tech: 0.58, fit: 0.5, all: 0.64 } };
/** Below a yes by this much, it is still a maybe. */
const NEAR = 0.15;

export function decide(xs: readonly Weighed[], kind: Kind): Verdict {
  const tech = average(xs.filter(isTech)), fit = average(xs.filter((x) => !isTech(x))), counted = xs.filter((x) => WEIGHT[x.slot] > 0.5).length;
  // Finance and the person are averaged on their own first, so ten technical answers do not drown out one story.
  const share = kind === 'tech' ? 0.75 : kind === 'fit' ? 0.2 : 0.55, all = tech == null ? (fit ?? 0) : fit == null ? tech : share * tech + (1 - share) * fit, bar = BAR[kind];
  const out = { all, tech, fit, marked: counted };
  if (counted < 3) return { ...out, call: 'short' };
  const passes = (off: number): boolean => all >= bar.all - off && (tech ?? 1) >= bar.tech - off && (fit ?? 1) >= bar.fit - off;
  return { ...out, call: passes(0) ? 'yes' : passes(NEAR) ? 'maybe' : 'no' };
}

export const weigh = (turns: readonly Turn[]): Weighed[] => turns.flatMap((t) => (t.score == null ? [] : [{ id: t.item.id, slot: t.item.slot, score: t.score, level: t.item.level }]));

// ------------------------------------------------------------------------------------------------ a whole day

export type Offer = 'offer' | 'maybe' | 'no';
/** Four people, four calls. Everyone counts the same, and one flat no can be outvoted only by three clear yeses. */
export function decideDay(calls: readonly Verdict[]): Offer {
  const said = calls.filter((c) => c.call !== 'short');
  if (!said.length) return 'no';
  const n = (c: Call): number => said.filter((x) => x.call === c).length, points = sum(said.map((c) => ORDER[c.call])) / (2 * said.length), all = sum(said.map((c) => c.all)) / said.length;
  if (points >= 0.75 && n('no') <= (n('yes') >= 3 ? 1 : 0) && all >= 0.6) return 'offer';
  return points >= 0.375 && all >= 0.45 ? 'maybe' : 'no';
}

// ------------------------------------------------------------------------------------------------ what stood out

export interface Stood { /** The answer that helped the most. */ best: Turn | null; /** The one that worries them. */ worry: Turn | null; /** Skills by how much a better answer would have changed the decision, most first. */ gains: { id: SkillId; lost: number; turns: Turn[] }[] }
export function stood(turns: readonly Turn[]): Stood {
  const marked = turns.filter((t) => t.score != null && t.item.slot !== 'ask'), value = (t: Turn): number => WEIGHT[t.item.slot] * (t.score! - 0.55) * (t.item.slot === 'tech' ? skill(t.item.skills[0]).asks / 5 + 0.4 : 1) * (0.8 + 0.1 * t.item.level);
  const up = [...marked].filter((t) => t.score! >= 0.6).sort((a, b) => value(b) - value(a)), down = [...marked].filter((t) => t.score! < 0.7).sort((a, b) => value(a) - value(b)), by = new Map<SkillId, { id: SkillId; lost: number; turns: Turn[] }>();
  for (const t of marked) { const id = t.item.skills[0], g = by.get(id) ?? { id, lost: 0, turns: [] }; g.lost += WEIGHT[t.item.slot] * (1 - t.score!) * (skill(id).asks / 5); g.turns.push(t); by.set(id, g); }
  return { best: up[0] ?? null, worry: down[0] ?? null, gains: [...by.values()].filter((g) => g.lost > 0.15).sort((a, b) => b.lost - a.lost) };
}
export const isFit = (id: SkillId): boolean => topicOf(id) === 'fit';
