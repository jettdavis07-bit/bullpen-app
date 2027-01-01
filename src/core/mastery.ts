/**
 * How good are you at each skill, how sure are we, and how would an interview go today.
 *
 * Every skill has a level on one line with the questions: at the same height, you get it right half the time.
 * Each answer moves the level a little and narrows the doubt. Time away widens the doubt again and lets the level sink slowly.
 * It is worked out from the answers every time, never saved, so it can be improved later without losing anyone's history.
 */
import { practiceIndex } from './time';
import { clamp, sigmoid } from './num';
import { readItem, type Level } from './exercise';
import { review, type Card, type Grade } from './memory';
import { Rng } from './rng';
import { ALL_SKILLS, isSkill, topic, topicOf, TOPICS, type SkillId, type TopicId } from './skills';

export type Sure = 0 | 1 | 2; // a guess, think so, sure
export type Where = 'session' | 'skill' | 'lesson' | 'lab' | 'interview' | 'deal' | 'puzzle' | 'test' | 'sheet';

/** One answered question. */
export interface Attempt {
  at: number;
  item: string;
  /** Which version of it, for a drill. */
  seed?: number;
  score: number;
  right: boolean;
  ms: number;
  sure?: Sure;
  hints: number;
  where: Where;
  skills: SkillId[];
  level: Level;
}

/** How it is kept: short, because there will be thousands. */
export type Packed = [item: string, score: number, ms: number, sure: number, hints: number, where: number, seed?: number | null, extra?: string];
const PLACES: readonly Where[] = ['session', 'skill', 'lesson', 'lab', 'interview', 'deal', 'puzzle', 'test', 'sheet'];
export function pack(a: Omit<Attempt, 'at'>): Packed {
  const main = readItem(a.item).skill, extra = a.skills.filter((s) => s !== main).join(',') + (readItem(a.item).level !== a.level ? `|${a.level}` : '');
  const p: Packed = [a.item, Math.round(a.score * 100), Math.round(a.ms), a.sure ?? -1, a.hints, PLACES.indexOf(a.where)];
  if (a.seed != null || extra) p.push(a.seed ?? null);
  if (extra) p.push(extra);
  return p;
}
export function unpack(p: Packed, at: number): Attempt {
  const it = readItem(p[0]), [more, lv] = (p[7] ?? '').split('|'), skills = [it.skill, ...more.split(',')].filter(isSkill), score = p[1] / 100;
  return { at, item: p[0], score, right: score >= 0.8, ms: p[2], sure: p[3] < 0 ? undefined : (p[3] as Sure), hints: p[4], where: PLACES[p[5]] ?? 'session', seed: p[6] ?? undefined, skills, level: (lv ? +lv : it.level) as Level };
}

/** What the memory schedule should make of an answer. */
export function gradeOf(a: Pick<Attempt, 'score' | 'right' | 'hints' | 'sure' | 'ms'>, seconds?: number): Grade {
  if (a.score < 0.6) return 1;
  if (!a.right || a.hints > 0 || a.sure === 0) return 2;
  return a.sure === 2 && seconds && a.ms < seconds * 600 ? 4 : 3;
}

// ------------------------------------------------------------------------------------------------ levels

const DAY = 86_400_000;
/** Where each kind of question sits on the line. */
export const HEIGHT: Record<Level, number> = { 1: -0.9, 2: 0.15, 3: 1.05 };
export type Start = 'new' | 'some' | 'ready';
const PRIOR: Record<Start, number> = { new: -1.15, some: -0.45, ready: 0.35 };
const DOUBT = 1.1, DOUBT_MAX = 1.5, WIDEN = 0.012, SINK_DAYS = 70;

export interface SkillState {
  id: SkillId;
  /** Level on the line. */
  mu: number;
  /** How unsure we are (a variance). */
  v: number;
  tries: number;
  right: number;
  last: number | null;
  /** Different days it was worked on. */
  days: number;
  ms: number;
}
/** The chance of a good answer to a question of this level, doubt included. */
export const chance = (s: Pick<SkillState, 'mu' | 'v'>, level: Level): number => sigmoid((s.mu - HEIGHT[level]) / Math.sqrt(1 + (Math.PI * s.v) / 8));
/** One number for a skill: the chance of a good answer to an ordinary interview question on it. */
export const strength = (s: Pick<SkillState, 'mu' | 'v'>): number => 0.3 * chance(s, 1) + 0.5 * chance(s, 2) + 0.2 * chance(s, 3);

export type Standing = 'untried' | 'shaky' | 'coming' | 'solid' | 'strong';
export function standing(s: SkillState): Standing {
  if (!s.tries) return 'untried';
  const p = strength(s);
  return p < 0.45 ? 'shaky' : p < 0.64 ? 'coming' : p < 0.8 || s.days < 2 ? 'solid' : 'strong';
}
export const STANDING: Record<Standing, string> = { untried: 'Not tried yet', shaky: 'Shaky', coming: 'Coming along', solid: 'Solid', strong: 'Strong' };

export interface Mind {
  /** When this was worked out for. */
  at: number;
  skills: ReadonlyMap<SkillId, SkillState>;
  cards: ReadonlyMap<string, Card>;
  attempts: readonly Attempt[];
  /** Time spent answering, in all. */
  minutes: number;
}

export interface MindOptions { at: number; start?: Start; /** Expected seconds per item, to tell quick from slow. */ seconds?: (item: string) => number | undefined }

export function think(attempts: readonly Attempt[], o: MindOptions): Mind {
  const base = PRIOR.some + (PRIOR[o.start ?? 'some'] - PRIOR.some) * 30 / (30 + attempts.length), cards = new Map<string, Card>();
  for (const a of attempts) cards.set(a.item, review(cards.get(a.item), gradeOf(a, o.seconds?.(a.item)), a.at));
  // Two passes. The first asks how this person is doing overall and topic by topic; the second starts every skill from there,
  // so seven answers on a new skill are read in the light of the five hundred before them.
  const first = pass(attempts, o.at, () => base), lean = new Map<TopicId, number>();
  const tried = [...first.values()].filter((s) => s.tries), pull = (xs: typeof tried, from: number, weight: number) => (xs.length ? xs.reduce((a, s) => a + s.mu - from, 0) / (xs.length + weight) : 0);
  const means = TOPICS.flatMap(t => {
    const xs = tried.filter(s => topicOf(s.id) === t.id);
    return xs.length ? [pull(xs, base, 1)] : [];
  });
  const overall = base + means.reduce((sum, x) => sum + x, 0) / (means.length + 2);
  for (const t of TOPICS) lean.set(t.id, clamp(overall + pull(tried.filter((s) => topicOf(s.id) === t.id), overall, 3), base - 1.5, base + 2.4));
  const prior = (id: SkillId) => lean.get(topicOf(id))!, last = pass(attempts, o.at, prior), skills = new Map<SkillId, SkillState>();
  for (const { id } of ALL_SKILLS) skills.set(id, last.get(id) ?? { id, mu: prior(id), v: DOUBT, tries: 0, right: 0, last: null, days: 0, ms: 0 });
  return { at: o.at, skills, cards, attempts, minutes: attempts.reduce((a, x) => a + Math.min(x.ms, 10 * 60_000), 0) / 60_000 };
}

function pass(attempts: readonly Attempt[], at: number, prior: (id: SkillId) => number): Map<SkillId, SkillState> {
  const skills = new Map<SkillId, SkillState>(), dayKey = new Map<SkillId, number>();
  const age = (s: SkillState, t: number) => {
    if (s.last == null) return;
    const days = Math.max(0, (t - s.last) / DAY);
    if (days < 0.2) return;
    // The more separate days it was worked on, the slower it sinks.
    s.mu = prior(s.id) + (s.mu - prior(s.id)) * Math.exp(-days / (SINK_DAYS * (1 + 0.6 * Math.min(s.days, 10))));
    s.v = Math.min(DOUBT_MAX, s.v + WIDEN * days);
  };
  for (const a of attempts) a.skills.forEach((id, i) => {
    let s = skills.get(id);
    if (!s) skills.set(id, (s = { id, mu: prior(id), v: DOUBT, tries: 0, right: 0, last: null, days: 0, ms: 0 }));
    const weight = (i === 0 ? 1 : 0.35) * (a.hints ? 0.6 : 1);
    age(s, a.at);
    // One step of a Bayesian logistic update: the surprise moves the level, and every answer narrows the doubt.
    const p = chance(s, a.level), info = weight * p * (1 - p), score = a.hints ? Math.min(a.score, 0.75) : a.score;
    s.v = 1 / (1 / s.v + info);
    s.mu = clamp(s.mu + s.v * weight * (score - p), -3.5, 3.5);
    s.last = a.at;
    if (i > 0) return;
    s.tries++; s.right += a.right ? 1 : 0; s.ms += a.ms;
    const day = practiceIndex(a.at);
    if (day !== dayKey.get(id)) { dayKey.set(id, day); s.days++; }
  });
  for (const s of skills.values()) age(s, at);
  return skills;
}

// ------------------------------------------------------------------------------------------------ readiness

export interface Readiness {
  /** Good answers expected out of `of`. */
  expect: number;
  of: number;
  /** Eight interviews in ten would land in this range. */
  low: number;
  high: number;
  /** Chance of each count, 0 to `of`. */
  spread: number[];
  /** Is there enough to go on? */
  known: boolean;
  /** Answers that count toward it. */
  answers: number;
  /** Skills that would add the most if they were solid, best first. */
  gains: { id: SkillId; gain: number }[];
}

/** Which skills count: everything asked in a technical round, plus the optional topics the person turned on. */
export function counted(also: readonly TopicId[] = []): { id: SkillId; weight: number }[] {
  return ALL_SKILLS.filter((s) => s.topic !== 'fit' && s.topic !== 'desk' && (!topic(s.topic).optional || also.includes(s.topic))).map((s) => ({ id: s.id, weight: (s.topic === 'math' ? 0.4 : s.topic === 'energy' ? 1.2 : 1) * s.asks ** 1.7 }));
}

/** If the interview were today: `of` technical questions, drawn the way interviewers draw them. */
export function readiness(m: Mind, also: readonly TopicId[] = [], of = 12): Readiness {
  const pool = counted(also), total = pool.reduce((a, p) => a + p.weight, 0), rng = new Rng(20270101), runs = 600, spread = new Array<number>(of + 1).fill(0);
  let expect = 0;
  for (const p of pool) expect += (p.weight / total) * strength(m.skills.get(p.id)!);
  // Play the interview many times: draw what we believe about each skill, then the questions, then the answers.
  for (let r = 0; r < runs; r++) {
    const mood = rng.normal(0, 0.25), draw = new Map<SkillId, number>();
    let good = 0;
    for (let q = 0; q < of; q++) {
      const { id } = rng.weighted(pool, (p) => p.weight), s = m.skills.get(id)!;
      if (!draw.has(id)) draw.set(id, s.mu + rng.normal(0, Math.sqrt(s.v)) * 0.8 + mood);
      const x = rng.next(), level: Level = x < 0.3 ? 1 : x < 0.8 ? 2 : 3;
      if (rng.next() < sigmoid(draw.get(id)! - HEIGHT[level])) good++;
    }
    spread[good] += 1 / runs;
  }
  const at = (q: number) => { let c = 0; for (let i = 0; i <= of; i++) { c += spread[i]; if (c >= q) return i; } return of; };
  const target = { mu: 1.6, v: 0.25 };
  const gains = pool.map((p) => ({ id: p.id, gain: (p.weight / total) * Math.max(0, strength(target) - strength(m.skills.get(p.id)!)) * of })).sort((a, b) => b.gain - a.gain);
  const tried = pool.filter(p => m.skills.get(p.id)!.tries > 0);
  const breadth = new Set(tried.map(p => topicOf(p.id))).size;
  const answers = tried.reduce((sum, p) => sum + m.skills.get(p.id)!.tries, 0);
  const seen = tried.reduce((a, p) => a + p.weight, 0) / total;
  return { expect: expect * of, of, low: at(0.1), high: at(0.9), spread, known: answers >= 20 && breadth >= 3 && seen > 0.15, answers, gains };
}

/** Were you as right as you felt? One row per level of confidence that has been used. */
export function calibration(attempts: readonly Attempt[]): { sure: Sure; n: number; right: number }[] {
  return ([0, 1, 2] as Sure[]).map((k) => { const xs = attempts.filter((a) => a.sure === k); return { sure: k, n: xs.length, right: xs.length ? xs.filter((a) => a.right).length / xs.length : 0 }; });
}

export function topicStrength(m: Mind, t: TopicId): { p: number; tried: number; of: number } {
  const xs = ALL_SKILLS.filter((s) => s.topic === t), w = xs.reduce((a, s) => a + s.asks, 0);
  return { p: xs.reduce((a, s) => a + s.asks * strength(m.skills.get(s.id)!), 0) / w, tried: xs.filter((s) => m.skills.get(s.id)!.tries).length, of: xs.length };
}
