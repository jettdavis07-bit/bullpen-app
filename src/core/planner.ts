/**
 * Decides what to work on, so the person never has to.
 *
 * A session starts with something easy, mixes what is about to be forgotten with what interviewers ask and this person cannot do yet,
 * brings in at most a little that is new, never asks two of the same kind in a row, and ends on something they can do.
 */
import type { CatalogItem } from './catalog';
import type { Level } from './exercise';
import { chance, counted, standing, strength, type Mind, type Start } from './mastery';
import { recallAt } from './memory';
import { clamp, median } from './num';
import { Rng } from './rng';
import { ALL_SKILLS, skill, topicOf, type SkillId, type TopicId } from './skills';

export type Why = 'warm' | 'due' | 'weak' | 'new' | 'win' | 'look' | 'pick';
export const WHY: Record<Why, string> = { warm: 'An easy one first', due: 'Due again', weak: 'Asked often, still shaky', new: 'New', win: 'You can do this one', look: 'Seeing where you stand', pick: 'You picked this' };

export interface Planned { item: CatalogItem; seed: number; why: Why; /** Ask a question as multiple choice. */ quick: boolean; /** Seconds we expect it to take this person. */ seconds: number }

export interface PlanOptions {
  minutes: number;
  mind: Mind;
  catalog: readonly CatalogItem[];
  now: number;
  seed: number;
  /** Optional topics that are turned on. */
  also?: readonly TopicId[];
  /** Work on just this. */
  only?: { skill?: SkillId; topic?: TopicId };
  /** Days until the next interview, if there is one. Closer means less new material and more practice of what is asked most. */
  daysLeft?: number;
  /** Leave these out: what was just done. */
  skip?: ReadonlySet<string>;
  /** No speaking or typing sentences: on a bus, in a library. */
  silent?: boolean;
  /** Where they said they are starting from. Decides what the very first session asks. */
  start?: Start;
}

/** How this person's time compares with the time we expect. 1 is as expected. */
export function pace(mind: Mind, catalog: readonly CatalogItem[]): number {
  const secs = new Map(catalog.map((c) => [c.item, c.seconds])), xs = mind.attempts.slice(-60).flatMap((a) => { const s = secs.get(a.item); return s && a.ms > 1500 ? [a.ms / 1000 / s] : []; });
  return xs.length < 8 ? 1 : clamp(median(xs), 0.5, 2);
}

const TARGET = 0.9, SWEET = 0.72;

export function plan(o: PlanOptions): Planned[] {
  const rng = new Rng(o.seed), { mind } = o, speed = pace(mind, o.catalog), budget = o.minutes * 60;
  const allowed = new Set<SkillId>(o.only?.skill ? [o.only.skill] : ALL_SKILLS.filter((s) => (o.only?.topic ? s.topic === o.only.topic : s.topic !== 'fit' && s.topic !== 'desk' && !(isOptional(s.topic) && !o.also?.includes(s.topic)))).map((s) => s.id));
  const pool = o.catalog.filter((c) => allowed.has(c.skills[0]) && !o.skip?.has(c.item) && !(o.silent && c.type === 'question' && !c.quick));
  if (!pool.length) return [];
  const weights = new Map(counted(o.also).map((c) => [c.id, c.weight])), sk = (id: SkillId) => mind.skills.get(id)!;
  const seconds = (c: CatalogItem, quick: boolean) => (quick ? 35 : c.seconds) * speed;
  const p = (c: CatalogItem) => chance(sk(c.skills[0]), c.level);
  /** A skill is open once the ones before it have been met, unless it was asked for by name. */
  const open = (id: SkillId) => !!o.only?.skill || sk(id).tries > 0 || skill(id).after.every((a) => { const s = mind.skills.get(a as SkillId); return !s || s.tries > 0 && strength(s) > 0.42 || strength(s) > 0.62; });
  const jitter = () => 0.85 + rng.next() * 0.3;

  if (!mind.attempts.length && !o.only) return firstLook(pool, rng, budget, weights, o.start ?? 'some');

  const days = o.daysLeft ?? 60, fresh = days <= 2 ? 0 : days <= 7 ? 0.1 : 0.22;
  type Scored = { c: CatalogItem; score: number; why: Why };
  const due: Scored[] = [], weak: Scored[] = [], brandNew: Scored[] = [], easy: Scored[] = [];
  for (const c of pool) {
    const id = c.skills[0], s = sk(id), card = mind.cards.get(c.item), w = (weights.get(id) ?? skill(id).asks ** 1.7) * (0.6 + 0.1 * c.asks), chanceNow = p(c), fits = 1 - Math.abs(chanceNow - SWEET);
    if (card) {
      const r = recallAt(card, o.now), idle = (o.now - card.at) / 3_600_000;
      if (r < TARGET && idle > 6) due.push({ c, why: 'due', score: (TARGET + 0.05 - r) * w * (r < 0.3 ? 0.7 : 1) * jitter() });
      if (r >= TARGET || idle <= 6) { if (chanceNow > 0.8) easy.push({ c, why: 'warm', score: chanceNow * jitter() }); continue; }
    }
    if (chanceNow > 0.82 && s.tries) easy.push({ c, why: 'warm', score: (chanceNow + (card ? 0 : 0.1)) * jitter() });
    const early = open(id) ? 1 : 0.2; // working through one topic, the later skills are allowed, just not first
    if (early < 1 && !o.only) continue;
    const st = standing(s);
    if (st === 'untried') { if (c.level === 1 || chanceNow > 0.55 || o.only) brandNew.push({ c, why: 'new', score: early * w * fits * (c.level === 1 ? 1.3 : 1) * jitter() }); }
    else if (!card && st !== 'strong') weak.push({ c, why: strength(s) < 0.6 ? 'weak' : 'pick', score: early * w * (1 - strength(s)) * fits * jitter() });
    else if (!card) weak.push({ c, why: 'pick', score: 0.15 * w * fits * jitter() });
  }
  const by = (a: Scored, b: Scored) => b.score - a.score;
  for (const l of [due, weak, brandNew, easy]) l.sort(by);

  const out: Planned[] = [], used = new Set<string>(), usedDrill = new Set<string>(), perSkill = new Map<SkillId, number>();
  let left = budget, spoken = 0, newSkill: SkillId | null = null;
  const cap = o.only?.skill ? 99 : Math.max(2, Math.round(o.minutes / 6));
  const add = (x: Scored, why = x.why): boolean => {
    const { c } = x, id = c.skills[0], drill = c.item.replace(/:\d$/, ''), quick = c.type === 'question' && !!c.quick && (!!o.silent || spoken >= Math.max(1, Math.floor(o.minutes / 5)) || rng.chance(0.45));
    const s = seconds(c, quick);
    if (used.has(c.item) || (usedDrill.has(drill) && !o.only?.skill) || (perSkill.get(id) ?? 0) >= cap) return false;
    if (c.kind === 'recall' && !quick && spoken >= Math.max(1, Math.round(o.minutes / 4)) && o.only?.topic !== 'fit') return false;
    if (s > left + 40 && out.length > 1) return false;
    out.push({ item: c, seed: rng.int(0, 2 ** 31), why, quick, seconds: s });
    used.add(c.item); usedDrill.add(drill); perSkill.set(id, (perSkill.get(id) ?? 0) + 1);
    if (c.kind === 'recall' && !quick) spoken++;
    left -= s;
    return true;
  };
  const take = (l: Scored[], ok: (x: Scored) => boolean = () => true, why?: Why): boolean => { for (const x of l) if (ok(x) && add(x, why ?? x.why)) return true; return false; };

  // Start with something short that they can do.
  take(easy, (x) => seconds(x.c, false) <= 60 * speed, 'warm') || take([...weak, ...brandNew], (x) => x.c.level === 1 && x.c.kind !== 'recall' && x.c.seconds <= 60, 'warm');
  const reserve = Math.min(60, budget * 0.15);
  for (let guard = 0; left > reserve && guard < 200; guard++) {
    const done = budget - left, share = (w: Why[]) => out.filter((x) => w.includes(x.why)).reduce((a, x) => a + x.seconds, 0) / Math.max(1, done);
    const wantNew = share(['new']) < fresh && brandNew.length > 0, wantDue = share(['due']) < 0.45;
    const isNew = (x: Scored) => { const id = x.c.skills[0]; return !newSkill || newSkill === id || o.minutes >= 20 || !!o.only; };
    const got = (wantDue && take(due)) || (wantNew && take(brandNew, isNew) && ((newSkill ??= out[out.length - 1].item.skills[0]), true)) || take(weak) || take(due) || (fresh > 0 && take(brandNew, isNew)) || take(brandNew) || take(easy, undefined, 'pick');
    if (!got) break;
  }
  return arrange(out, p, rng);
}

/** Never two of the same skill side by side if it can be helped, hard things in the middle, a good chance at the end. */
function arrange(xs: Planned[], p: (c: CatalogItem) => number, rng: Rng): Planned[] {
  if (xs.length < 3) return xs;
  const [first, ...rest] = xs, last = rest.reduce((a, b) => (p(b.item) > p(a.item) ? b : a)), middle = rng.shuffle(rest.filter((x) => x !== last)), out = [first];
  while (middle.length) {
    const prev = out[out.length - 1].item, i = middle.findIndex((x) => x.item.skills[0] !== prev.skills[0] && x.item.kind !== prev.kind), j = i < 0 ? middle.findIndex((x) => x.item.skills[0] !== prev.skills[0]) : i;
    out.push(middle.splice(Math.max(0, j), 1)[0]);
  }
  return [...out, p(last.item) > 0.6 ? { ...last, why: last.why === 'due' ? 'due' : 'win' } : last];
}

/** How many skills come before this one, one after the other. */
const depths = new Map<string, number>();
export function depth(id: string): number {
  let d = depths.get(id);
  if (d === undefined) { depths.set(id, 0); d = Math.max(-1, ...skill(id as SkillId).after.map(depth)) + 1; depths.set(id, d); }
  return d;
}
/** How deep the very first questions go, and how hard they are, round by round. Somebody new gets what needs little before it. */
const LOOK: Record<Start, { deep: number; asks: number; levels: readonly Level[] }> = { new: { deep: 1, asks: 4, levels: [1] }, some: { deep: 3, asks: 3, levels: [1, 2, 2, 1] }, ready: { deep: 9, asks: 4, levels: [2, 2, 3, 2] } };

/** The very first session: short questions across what gets asked most, so the first readiness number means something. */
function firstLook(pool: readonly CatalogItem[], rng: Rng, budget: number, weights: ReadonlyMap<SkillId, number>, start: Start): Planned[] {
  const { deep, asks, levels } = LOOK[start], fits = (c: CatalogItem) => (c.kind !== 'recall' || c.quick) && (c.quick ? 35 : c.seconds) <= 80 && c.kind !== 'grid';
  const short = pool.filter((c) => fits(c) && c.skills.every((s) => depth(s) <= deep) && skill(c.skills[0]).asks >= asks), out: Planned[] = [];
  const topics = [...new Set(short.map((c) => topicOf(c.skills[0])))].sort((a, b) => best(b) - best(a));
  function best(t: TopicId): number { return Math.max(0, ...short.filter((c) => topicOf(c.skills[0]) === t).map((c) => weights.get(c.skills[0]) ?? 0)); }
  let left = budget;
  const seen = new Set<SkillId>();
  for (let round = 0; left > 20 && round < 6; round++) for (const t of topics) {
    if (left <= 20) break;
    const level = levels[round % levels.length], xs = short.filter((c) => topicOf(c.skills[0]) === t && !seen.has(c.skills[0]) && c.level === level);
    if (!xs.length) continue;
    const taps = xs.filter((c) => c.kind === 'choice' || c.quick); // the first one of all only takes a tap
    const c = rng.weighted(out.length || !taps.length ? xs : taps, (x) => (weights.get(x.skills[0]) ?? 0.1) * x.asks ** 1.5 * (x.kind === 'choice' || x.quick ? 1.5 : 1) * (start === 'new' && depth(x.skills[0]) ? 0.4 : 1)), quick = c.type === 'question', s = quick ? 35 : c.seconds;
    seen.add(c.skills[0]);
    out.push({ item: c, seed: rng.int(0, 2 ** 31), why: 'look', quick, seconds: s });
    left -= s;
  }
  return out;
}

const OPTIONAL = new Set<TopicId>(['energy', 'founder']);
const isOptional = (t: TopicId): boolean => OPTIONAL.has(t);

/** The one skill to look at next, for a suggestion in words. */
export function nextSkill(mind: Mind, also: readonly TopicId[] = []): SkillId {
  const c = counted(also).map(({ id, weight }) => { const s = mind.skills.get(id)!, ready = skill(id).after.every((a) => { const x = mind.skills.get(a as SkillId); return !x || strength(x) > 0.45; }); return { id, v: weight * (1 - strength(s)) * (ready ? 1 : 0.35) }; });
  return c.reduce((a, b) => (b.v > a.v ? b : a)).id;
}
