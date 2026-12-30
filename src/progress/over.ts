/** How readiness got to where it is: a point for each day that had answers, and what moved it. */
import type { Me } from '~/core/app';
import { counted, readiness, strength, think, type Attempt, type Mind, type Readiness } from '~/core/mastery';
import { topicOf, type SkillId, type TopicId } from '~/core/skills';
import { addDays, DAY, HOUR, noon, type Day } from '~/core/time';
import { countBy, dayAt } from './stand';

/** What the sums need to know about the person. */
export type Who = Pick<Me, 'start' | 'also'>;
export interface Point { at: number; expect: number; low: number; high: number; of: number }
const pointOf = (at: number, r: Readiness): Point => ({ at, expect: r.expect, low: r.low, high: r.high, of: r.of });
/** Answers before an interview can be guessed at. The same number the first screen waits for. */
export const FIRST = 20;

/**
 * The moments worth a point: the last answer of each day that had any, once there was enough to go on, and at most `most` of them.
 * Days with no answers get no point, so a break is only a longer line. Today is left out, because today is still going on.
 */
export function moments(attempts: readonly Attempt[], at: number, most = 13): number[] {
  const today = dayAt(at), ends: number[] = [];
  let day: Day = '', until = -Infinity;
  for (let i = FIRST - 1; i < attempts.length; i++) {
    const t = attempts[i].at;
    if (t >= until) { day = dayAt(t); until = noon(addDays(day, 1)).getTime() - 8 * HOUR; if (day >= today) break; ends.push(t); } else ends[ends.length - 1] = t;
  }
  if (ends.length <= most) return ends;
  const from = ends[0], width = (at - from) / most, kept = new Map<number, number>();
  for (const e of ends) kept.set(Math.min(most - 1, Math.floor((e - from) / width)), e);
  return [...kept.values()];
}

/** What there was to know at a moment in the past. */
export const mindAt = (attempts: readonly Attempt[], at: number, who: Who): Mind => think(attempts.slice(0, countBy(attempts, at)), { at, start: who.start });

const kept = new Map<string, Point | null>();
/** The past does not change, so each point is worked out once a visit. Null when there was not enough to go on yet. */
function pointAt(attempts: readonly Attempt[], at: number, who: Who): Point | null {
  const n = countBy(attempts, at), key = [at, n, attempts[n >> 1]?.at, who.start, ...who.also].join();
  let p = kept.get(key);
  if (p === undefined) { const r = readiness(mindAt(attempts, at, who), who.also); p = r.known ? pointOf(at, r) : null; if (kept.size > 200) kept.clear(); kept.set(key, p); }
  return p;
}
/**
 * Readiness over time. The last point is the very number the first screen shows, since it is made from the same thing.
 * Works in short pieces with a pause between them, so a long history never holds up the screen. Gives up when `gone` says so.
 */
export async function history(m: Mind, now: Readiness, who: Who, gone: () => boolean = () => false, pause = () => new Promise<void>((ok) => { setTimeout(ok, 0); })): Promise<Point[]> {
  const out: Point[] = [];
  let since = Date.now();
  for (const at of moments(m.attempts, m.at)) {
    if (Date.now() - since > 12) { await pause(); since = Date.now(); if (gone()) return []; }
    const p = pointAt(m.attempts, at, who);
    if (p) out.push(p);
  }
  return now.known ? [...out, pointOf(m.at, now)] : [];
}

// ------------------------------------------------------------------------------------------------ what moved it

export interface Move { id: SkillId; /** In questions out of twelve. */ by: number; tries: number; right: number }
export interface TopicMove { id: TopicId; by: number; /** The skills in it that were worked on, the biggest change first. */ skills: Move[] }
export interface Moved {
  /** The first day that counts, or null for "since your first 20 answers". */
  since: Day | null;
  before: number;
  after: number;
  /** Topics worked on since then, the biggest change first. One skill is a small part of twelve questions, so topics carry the numbers. */
  topics: TopicMove[];
  /** Topics that were left alone. They fade a little with time. */
  rest: number;
}
/** The start of the seven days that end with the last answer. */
export function weekBefore(attempts: readonly Attempt[]): { day: Day; at: number } | null {
  if (!attempts.length) return null;
  const day = addDays(dayAt(attempts[attempts.length - 1].at), -6);
  return { day, at: noon(day).getTime() - 8 * HOUR - 1 };
}
/** Readiness is a weighted average of the skills, so the change splits exactly into what each skill did. */
export function moved(m: Mind, now: Readiness, who: Who): Moved | null {
  const week = weekBefore(m.attempts);
  if (!week || !now.known) return null;
  let at = week.at, since: Day | null = week.day;
  if (countBy(m.attempts, at) < FIRST) { at = m.attempts[FIRST - 1].at; since = null; }
  const n = countBy(m.attempts, at), recent = m.attempts.slice(n);
  if (recent.length < 5) return null;
  const then = mindAt(m.attempts, at, who), pool = counted(who.also), all = pool.reduce((a, p) => a + p.weight, 0), touched = new Map<SkillId, { tries: number; right: number }>();
  for (const a of recent) a.skills.forEach((id, i) => { const t = touched.get(id) ?? { tries: 0, right: 0 }; if (i === 0) { t.tries++; t.right += a.right ? 1 : 0; } touched.set(id, t); });
  const by = pool.map((p) => ({ id: p.id, by: (p.weight / all) * now.of * (strength(m.skills.get(p.id)!) - strength(then.skills.get(p.id)!)) })), size = (a: { by: number }, b: { by: number }) => Math.abs(b.by) - Math.abs(a.by);
  const groups = new Map<TopicId, TopicMove>();
  for (const x of by) { const id = topicOf(x.id), g = groups.get(id) ?? { id, by: 0, skills: [] }, t = touched.get(x.id); g.by += x.by; if (t) g.skills.push({ ...x, ...t }); groups.set(id, g); }
  const topics = [...groups.values()].filter((g) => g.skills.length).map((g) => ({ ...g, skills: g.skills.sort(size) })).sort(size);
  return { since, before: now.expect - by.reduce((a, x) => a + x.by, 0), after: now.expect, topics, rest: [...groups.values()].reduce((a, g) => a + (g.skills.length ? 0 : g.by), 0) };
}
/** A week in milliseconds, for "the last seven days". */
export const WEEK = 7 * DAY;
