/** Where someone stands: the chance that an interview-level question goes right, and how far off that guess could be. */
import { chance, HEIGHT, type Attempt, type Mind, type SkillState } from '~/core/mastery';
import { sigmoid } from '~/core/num';
import { ALL_SKILLS, TOPICS, type Skill, type SkillId, type Topic } from '~/core/skills';
import { dayOf, HOUR, type Day } from '~/core/time';

/** 0 to 1. Eight times in ten the truth is between `low` and `high`. */
export interface Likely { p: number; low: number; high: number }
const WIDE = 1.2816; // standard deviations either side that hold the middle 80%
export const likely = (s: Pick<SkillState, 'mu' | 'v'>): Likely => { const d = WIDE * Math.sqrt(s.v); return { p: chance(s, 2), low: sigmoid(s.mu - d - HEIGHT[2]), high: sigmoid(s.mu + d - HEIGHT[2]) }; };
/** Several skills read as one. Their ranges are averaged too, which is wider than it has to be and never too narrow. */
export function together(xs: readonly { is: Likely; weight: number }[]): Likely {
  const all = xs.reduce((a, x) => a + x.weight, 0), of = (k: keyof Likely) => xs.reduce((a, x) => a + x.weight * x.is[k], 0) / all;
  return { p: of('p'), low: of('low'), high: of('high') };
}

export interface SkillStand { skill: Skill<SkillId>; state: SkillState; /** Null until it has been tried. */ is: Likely | null }
export interface TopicStand { topic: Topic; /** Null until there are enough answers. */ is: Likely | null; /** Answers still needed. */ need: number; tries: number; last: number | null; skills: SkillStand[] }
/** Answers before a topic gets a number. */
export const ENOUGH = 6;
/** Every topic that has something to practice, with the skills in it. */
export function byTopic(m: Mind, has: ReadonlySet<SkillId>): TopicStand[] {
  return TOPICS.flatMap((topic) => {
    const xs = ALL_SKILLS.filter((s) => s.topic === topic.id && (has.has(s.id) || m.skills.get(s.id)!.tries)).map((skill) => { const state = m.skills.get(skill.id)!; return { skill, state, is: state.tries ? likely(state) : null }; });
    if (!xs.length) return [];
    const tries = xs.reduce((a, x) => a + x.state.tries, 0), times = xs.flatMap((x) => x.state.last ?? []);
    return [{ topic, tries, need: Math.max(0, ENOUGH - tries), last: times.length ? Math.max(...times) : null, skills: xs, is: tries >= ENOUGH ? together(xs.map((x) => ({ is: likely(x.state), weight: x.skill.asks }))) : null }];
  });
}

/** The day an answer belongs to. A late night counts as the day it started. */
export const dayAt = (at: number): Day => dayOf(at - 4 * HOUR);
/** How many answers there were by a moment. They are kept in order of time. */
export function countBy(attempts: readonly Attempt[], at: number): number {
  let lo = 0, hi = attempts.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (attempts[mid].at <= at) lo = mid + 1; else hi = mid; }
  return lo;
}
