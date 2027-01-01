/**
 * What gets asked, in what order, and when to stop. Pure: the same plan and the same answers always give the same interview,
 * so one that was left halfway can be picked up exactly where it was.
 */
import { build, type CastId, type Drill, type Exercise, type Level, type Question } from '~/core/exercise';
import { fmt, list } from '~/core/fmt';
import { clamp, sum } from '~/core/num';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { skill, topicOf, type SkillId, type TopicId } from '~/core/skills';
import { CLASSIC_WEIGHTS } from '~/firms/likely';
import { fill, FIRST, MANNER, TOPIC_WORDS } from './lines';
import { BEHAVE, firmName, FIXED, JUDGE, THEMES, themeOf, WHY_FIRM, whyFirm, type Theme } from './own';
import type { Figure, Item, Kind, Plan, Slot, Turn } from './types';

export interface Bank { questions: readonly Question[]; drills: readonly Drill[] }

// ------------------------------------------------------------------------------------------------ who likes to ask what

interface Taste { topics: Partial<Record<TopicId, number>>; /** How often a sum comes in place of a question in words. */ sums: number; /** Where this person starts, above or below the candidate's own level. */ shift: number; follows: number; /** How often they go on to a written follow-up when there is no Claude. */ digs: number }
export const TASTE: Record<CastId, Taste> = {
  theo: { topics: { acct: 3, ev: 2.6, val: 1.8, math: 1, dcf: 1.2, desk: 1.4, ma: 0.8, lbo: 0.7, energy: 1.2 }, sums: 0.2, shift: -0.25, follows: 2, digs: 0.35 },
  dana: { topics: { acct: 2, ev: 2, val: 2.2, dcf: 3, ma: 1.6, lbo: 1.4, math: 0.8, mkts: 0.8, energy: 1.3 }, sums: 0.45, shift: 0, follows: 2, digs: 0.55 },
  renata: { topics: { ma: 3, lbo: 3, dcf: 1.8, val: 1.8, ev: 1.6, acct: 1.4, mkts: 1.6, math: 0.6, energy: 1.4 }, sums: 0.2, shift: 0.25, follows: 3, digs: 0.95 },
  hollis: { topics: { val: 2, ma: 2.4, energy: 3, mkts: 1.6, acct: 1, ev: 1, lbo: 0.9, dcf: 0.8, desk: 0.8, founder: 0.5 }, sums: 0.1, shift: 0, follows: 2, digs: 0.3 },
};
/** In a superday each person covers their own ground. */
export const GROUND: Record<CastId, TopicId[]> = { theo: ['acct', 'ev', 'desk'], dana: ['dcf', 'val', 'math'], renata: ['ma', 'lbo'], hollis: ['energy', 'mkts'] };

/** Which subjects an interview of this kind draws on, before the interviewer's own taste. */
function subjects(p: Plan): Partial<Record<TopicId, number>> {
  const base: Partial<Record<TopicId, number>> = { acct: 1, ev: 1, val: 1, dcf: 1, ma: 1, lbo: 1, mkts: 0.7, math: 0.6, desk: 0.35 };
  for (const t of p.also) if (t === 'energy' || t === 'founder') base[t] = t === 'energy' ? 0.8 : 0.3;
  if (p.kind === 'energy') { base.energy = 1; base.desk = 0; base.founder = 0; }
  if (p.kind === 'fit') { base.desk = 1.5; base.math = 0; }
  const taste = TASTE[p.who].topics, out: Partial<Record<TopicId, number>> = {};
  for (const [t, w] of Object.entries(base) as [TopicId, number][]) { const v = w * (taste[t] ?? 0.4); if (v > 0) out[t] = v; }
  if (p.kind === 'energy') out.energy = 1.8 * sum(Object.entries(out).map(([t, w]) => (t === 'energy' ? 0 : w))); // about two questions in three
  return out;
}
/** The topics whose questions have to be loaded for this interview. */
export const topicsFor = (p: Plan): TopicId[] => [...new Set<TopicId>([...(Object.keys(subjects(p)) as TopicId[]), 'fit'])];

// ------------------------------------------------------------------------------------------------ everything that could be asked

const plainText = (s: string): string => text(s).replace(/\s*\n+\s*/g, ' ').trim();
const fromQuestion = (q: Question, slot: Slot, o: Partial<Item> = {}): Item => ({
  id: q.id.startsWith('i:') ? q.id : `q:${q.id}`, slot, lead: '', ask: plainText(q.ask), skills: [...q.skills], level: q.level, asks: q.asks, points: q.points, good: plainText(q.short), trap: q.trap && plainText(q.trap),
  follow: (q.follow ?? []).map((f) => ({ ask: plainText(f.ask), answer: plainText(f.answer) })), hints: [], expect: slot === 'open' ? 90 : slot === 'story' ? 90 : slot === 'judge' ? 60 : slot === 'why' ? 60 : slot === 'ask' ? 60 : [35, 45, 60][q.level - 1], ...o,
});

const lower = (s: string): string => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
/** Does the prompt say this fact already? The same digits inside a longer figure, or about something else, do not count. */
function saysIt(prompt: string, label: string, value: string): boolean {
  const words = (label.toLowerCase().match(/[a-z&]{4,}/g) ?? []).filter((w) => !/^(year|last|this|what|each|with|today)$/.test(w));
  for (let at = prompt.indexOf(value); at >= 0; at = prompt.indexOf(value, at + 1)) {
    const end = at + value.length, whole = !/[\d.,$]/.test(prompt[at - 1] ?? '') && !/^([\da-z%]|[.,]\d)/i.test(prompt.slice(end, end + 2)), near = prompt.slice(Math.max(0, at - 25), end + 12).toLowerCase();
    if (whole && words.some((w) => near.includes(w))) return true;
  }
  return false;
}
/** A sum that can be asked across a table: one or two figures to find, few facts, nothing to read off a page. Null when it cannot. */
export function aloud(ex: Exercise): { ask: string; figures: Figure[] } | null {
  if (ex.kind !== 'number' || ex.fields.length > 2 || !ex.fields.length) return null;
  if (/\{\{|^\s*[-|>]|\|.*\||^\s*\d+\.\s/m.test(ex.prompt)) return null;
  const given: string[] = [], prompt = plainText(ex.prompt);
  for (const b of ex.show ?? []) {
    if (b.type !== 'facts') return null;
    for (const i of b.items) {
      const value = typeof i.value === 'number' ? fmt(i.value, i.unit ?? 'num', { decimals: i.decimals, trim: true, parens: false }) : lower(text(i.value));
      if (value && saysIt(prompt, text(i.label), value)) continue;
      given.push(`${lower(text(i.label))} ${value}`);
    }
  }
  if (given.length > 5) return null;
  const facts = given.length ? `Here is what you know: ${list(given)}.` : '', ask = [facts, prompt].filter(Boolean).join(' ');
  if (ask.split(/\s+/).length > 75 || /undefined|NaN/.test(ask)) return null;
  return { ask, figures: ex.fields.map((f) => ({ label: f.label, unit: f.unit, answer: f.answer, shown: fmt(f.answer, f.unit, { decimals: f.decimals, trim: true, parens: false }) })) };
}
/** As many of these sentences as fit, and never half of one. */
function upTo(max: number, says: readonly string[]): string {
  let out = '';
  for (const s of says) { if (out && out.length + 1 + s.length > max) break; out = out ? `${out} ${s}` : s; }
  return out;
}
function fromDrill(d: Drill, level: Level, seed: number): Item | null {
  let ex: Exercise;
  try { ex = build(d, seed, level); } catch { return null; } // one broken drill must not end an interview
  const a = aloud(ex);
  if (!a || !ex.solution.answer) return null;
  const steps = ex.solution.steps.map((s) => plainText(s.say)).filter(Boolean);
  return {
    id: ex.item, slot: 'tech', lead: '', ask: a.ask, skills: [...ex.skills], level: ex.level, asks: skill(ex.skills[0]).asks, good: upTo(900, [plainText(ex.solution.answer), ...steps]), trap: undefined, follow: [], hints: (ex.hints ?? []).map(plainText), expect: [30, 50, 75][ex.level - 1], seed, figures: a.figures,
    points: [...a.figures.map((f, i) => ({ id: `n${i}`, text: `${f.label}: ${f.shown}.`, must: true })), { id: 'how', text: 'Says how they got there, step by step.' }],
  };
}

export interface Pool { open: Item[]; why: Item[]; tech: Item[]; judge: Item[]; story: Item[]; ask: Item[] }
const OPENS = /about yourself|your (resume|résumé|background)|your story|introduce yourself|who you are/i, YOURS = /(any|what|which|your) questions?.*(for|of|to ask) (me|us)|anything (you|you.d) (like|want) to ask/i;

/** Everything this interview could ask, sorted by the part it belongs to. Any part of the bank may be missing. */
export function gather(p: Plan, bank: Bank): Pool {
  const want = subjects(p), seen = new Set<string>(), skip = new Set(p.skip ?? []), rng = new Rng(p.seed).fork('sums'), pool: Pool = { open: [], why: [], tech: [], judge: [], story: [], ask: [] };
  const add = (slot: keyof Pool, i: Item | null): void => { if (i && !seen.has(i.id) && !skip.has(i.id)) { seen.add(i.id); pool[slot].push(i); } };
  for (const q of bank.questions) {
    const s = q.skills[0], t = topicOf(s);
    if (t !== 'fit') { if (want[t]) add('tech', fromQuestion(q, 'tech')); continue; }
    if (s === 'fit.story') add(OPENS.test(q.ask) ? 'open' : 'why', fromQuestion(q, OPENS.test(q.ask) ? 'open' : 'why'));
    else if (s === 'fit.why') add('why', fromQuestion(q, 'why'));
    else if (s === 'fit.behav') add('story', fromQuestion(q, 'story', { theme: themeOf(q.ask) }));
    else if (s === 'fit.curve') add('story', fromQuestion(q, 'story', { expect: 60 }));
    else if (s === 'fit.ask') { if (YOURS.test(q.ask)) add('ask', fromQuestion(q, 'ask')); }
    else if (p.who !== 'theo') add('story', fromQuestion(q, 'story', { expect: 75 })); // a deal or a company they followed
  }
  for (const d of bank.drills) if (want[topicOf(d.skills[0])]) for (const lv of d.levels) add('tech', fromDrill(d, lv, rng.int(1, 2 ** 31 - 1)));
  // What the bank does not have, we ask in our own words. Hollis's stories are only ever his.
  if (p.repeatOpen) pool.open.unshift(fromQuestion({ ...FIXED.open, id: 'i:fit.story/open-again', ask: 'I know you have done this once today. Walk me through your resume.' }, 'open'));
  if (!pool.open.length) add('open', fromQuestion(FIXED.open, 'open'));
  if (!pool.why.some((i) => /why.*bank/i.test(i.ask))) add('why', fromQuestion(FIXED.why[0], 'why'));
  if (!pool.why.some((i) => /why.*(us\b|here|this (firm|bank)|our|small|boutique|size)/i.test(i.ask))) add('why', fromQuestion(FIXED.why[1], 'why'));
  if (p.kind === 'energy' && !pool.why.some((i) => /why.*(energy|oil|houston)/i.test(i.ask))) add('why', fromQuestion(FIXED.why[2], 'why'));
  const firm = p.setting?.firm ? firmName(p.setting.firm) : '';
  if (firm) add('why', fromQuestion(whyFirm(firm), 'why', { firm }));
  if (!pool.ask.length) add('ask', fromQuestion(FIXED.ask, 'ask'));
  const told = new Set(pool.story.map((i) => i.theme));
  for (const t of THEMES) if (!told.has(t.id)) add('story', fromQuestion(BEHAVE[t.id], 'story', { theme: t.id }));
  if (p.who === 'hollis') for (const j of JUDGE) if (want.energy || topicOf(j.skills[0]) !== 'energy') add('judge', fromQuestion(j, 'judge'));
  return pool;
}

// ------------------------------------------------------------------------------------------------ the shape and the clock

interface Part { slot: Exclude<Slot, 'bye'>; least: number; most: number; /** Takes up whatever time is left. */ fills?: boolean }
/** The parts of the interview in order. The one that fills is as long as the clock allows. */
export function shape(p: Pick<Plan, 'who' | 'kind' | 'minutes' | 'setting'>): Part[] {
  const long = p.minutes >= 28, mid = p.minutes >= 18, firm = p.setting?.firm ? 1 : 0, judge = p.who === 'hollis' ? (long ? 3 : mid ? 2 : 1) : 0, one = (slot: Part['slot'], most = 1, least = 1): Part => ({ slot, least, most });
  const parts: Part[] = p.kind === 'fit'
    ? [one('open'), one('why', (mid ? 2 : 1) + firm), { slot: 'tech', least: 0, most: long ? 2 : mid ? 1 : 0 }, one('judge', judge), { slot: 'story', least: 1, most: 5, fills: true }, one('ask')]
    : [one('open'), ...(p.kind === 'tech' && !long && !firm ? [] : [one('why', (long && p.kind !== 'tech' ? 2 : 1) + (p.kind === 'tech' ? 0 : firm))]), { slot: 'tech', least: 1, most: 40, fills: true }, one('judge', judge), one('story', p.kind === 'tech' ? (long ? 1 : 0) : mid ? 2 : 1, p.kind === 'tech' ? 0 : 1), one('ask')];
  return parts.filter((x) => x.most > 0);
}

const words = (s: string): number => s.split(/\s+/).filter(Boolean).length;
const COST: Record<Slot, number> = { open: 105, why: 75, tech: 80, judge: 95, story: 115, ask: 100, bye: 12 };
/** Seconds this question is likely to use, with the asking, a word back and a follow-up or two. */
export const cost = (i: Pick<Item, 'ask' | 'expect'>, who: CastId): number => words(i.ask) / 2.6 + i.expect + 8 + TASTE[who].follows * TASTE[who].digs * 14;
/** No more questions than this, however short the answers are. */
export const most = (minutes: number): number => Math.max(6, Math.round(minutes * 0.85) + 2);

export type Next = { done: false; item: Item } | { done: true };

/** What comes next, given what has been said so far. */
export function next(p: Plan, pool: Pool, turns: readonly Turn[], clock = sum(turns.map((t) => t.seconds))): Next {
  const total = p.minutes * 60, parts = shape(p), used = (s: Slot): number => turns.filter((t) => t.item.slot === s).length, last = turns[turns.length - 1], at = last ? parts.findIndex((x) => x.slot === last.item.slot) : 0;
  for (let i = Math.max(0, at); i < parts.length; i++) {
    const part = parts[i], n = used(part.slot);
    if (n >= part.most) continue;
    // What has to fit after this: the least of every later part.
    const tail = COST.bye + sum(parts.slice(i + 1).map((x) => COST[x.slot] * Math.max(x.least, x.fills ? Math.min(1, x.least) : x.most > 1 ? 1 : x.least)));
    if (n >= part.least) {
      if (clock + COST[part.slot] * 0.75 + tail > total) continue;
      if (turns.length + sum(parts.slice(i + 1).map((x) => x.least)) >= most(p.minutes)) continue;
    } else if (i > 0 && clock > total - COST.ask * 0.5 && part.slot !== 'ask') continue; // far over time: straight to their questions
    const item = choose(p, pool, part.slot, turns, total - tail - clock);
    if (item) return { done: false, item: { ...item, lead: lead(p, item, turns) } };
  }
  return { done: true };
}

// ------------------------------------------------------------------------------------------------ choosing one question

const GOOD = 0.75, BAD = 0.45;
export const wentWell = (t: Turn): boolean => t.score != null && t.score >= GOOD;
export const wentBadly = (t: Turn): boolean => (t.score != null && t.score <= BAD) || (t.score == null && !!t.blank);

/** How far the answers so far have pushed the difficulty up or down from where this person started. */
export function heat(turns: readonly Turn[]): number {
  let h = 0;
  for (const t of turns) { if (t.item.slot !== 'tech') continue; h = clamp(wentWell(t) ? h + 0.45 : wentBadly(t) ? h - 0.55 : h * 0.9, -1.4, 1.4); }
  return h;
}
const aim = (p: Plan, i: Item, h: number): number => clamp(0.9 + 2.1 * (p.levels[i.skills[0]] ?? 0.45) + TASTE[p.who].shift + h, 1, 3);
const before = (id: SkillId): readonly string[] => skill(id).after;

function choose(p: Plan, pool: Pool, slot: Exclude<Slot, 'bye'>, turns: readonly Turn[], room: number): Item | null {
  const asked = new Set(turns.map((t) => t.item.id)), drills = new Set(turns.map((t) => drillOf(t.item.id))), free = pool[slot].filter((i) => !asked.has(i.id) && !(i.seed != null && drills.has(drillOf(i.id))));
  if (!free.length) return null;
  const rng = new Rng(p.seed).fork(`${slot}${turns.length}`), old = new Set(p.recent ?? []), fresh = (i: Item): number => (old.has(i.id) ? 0.12 : 1);
  if (slot === 'tech') return technical(p, free, turns, rng, fresh, room);
  if (slot === 'why') {
    // The real firm comes first in a short interview and second in a longer one. Then why banking, why here, why this industry, and whatever else the bank has.
    const n = turns.filter((t) => t.item.slot === 'why').length, real = free.find((i) => i.id === WHY_FIRM);
    if (real && (n > 0 || p.minutes < 18 || p.kind === 'tech')) return real;
    const order = p.kind === 'energy' ? [/why.*(energy|oil|houston)/i, /why.*bank/i, /why.*(us\b|here|this|our|small|boutique)/i] : [/why.*bank/i, /why.*(us\b|here|this|our|small|boutique|size|consulting)|rather be|five years|where else|the money|our bank|bulge bracket/i], due = order.slice(n).concat(order).map((re) => free.filter((i) => re.test(i.ask))).find((xs) => xs.length);
    return rng.weighted(due ?? free, (i) => fresh(i) * (i.level === 3 ? 0.5 : 1));
  }
  if (slot === 'story') {
    // A different theme each time, and at most one that is not a story: a hard question, or a deal they followed.
    const nStory = turns.filter((t) => t.item.slot === 'story').length;
    const done = new Set(turns.map((t) => t.item.theme).filter(Boolean)), odd = turns.some((t) => t.item.slot === 'story' && !t.item.theme), h = p.who === 'hollis' || p.who === 'renata' ? 1.3 : 0.7;
    const themedFirst = p.kind !== 'fit' && p.minutes >= 18 && nStory === 0 ? free.filter((i) => i.theme && !done.has(i.theme)) : [];
    const xs = themedFirst.length ? themedFirst : free.filter((i) => (i.theme ? !done.has(i.theme) : !odd));
    return rng.weighted(xs.length ? xs : free, (i) => fresh(i) * (p.told?.includes(i.theme ?? '') ? 1.5 : 1) * (i.theme ? THEME_WEIGHT[i.theme as Theme] : h * (i.skills[0] === 'fit.behav' ? 1 : 0.8)));
  }
  return rng.weighted(free, fresh);
}
/** How often each kind of story gets asked for. */
const THEME_WEIGHT: Record<Theme, number> = { leadership: 2, failure: 2, teamwork: 2, conflict: 1.7, pressure: 1.5, mistake: 1.5, detail: 1.3, initiative: 1.3, persuasion: 1, ethics: 0.8 };
const drillOf = (id: string): string => (id.startsWith('d:') ? id.slice(0, id.lastIndexOf(':')) : id);

function technical(p: Plan, all: Item[], turns: readonly Turn[], rng: Rng, fresh: (i: Item) => number, room: number): Item {
  const mine = turns.filter((t) => t.item.slot === 'tech'), last = mine[mine.length - 1], h = heat(turns), want = subjects(p), taste = TASTE[p.who], topic = (i: Item): TopicId => topicOf(i.skills[0]), was = last && topic(last.item);
  let xs = all, streak = 0;
  for (let i = mine.length - 1; i >= 0 && topic(mine[i].item) === was; i--) streak++;
  const only = (f: (i: Item) => boolean): void => { const ys = xs.filter(f); if (ys.length) xs = ys; };
  // Harder after a good answer, easier after a bad one. The first time it goes badly they get a simpler question close by; after a second bad one the subject changes.
  const good = !!last && wentWell(last), bad = !!last && wentBadly(last), twice = bad && mine.length > 1 && wentBadly(mine[mine.length - 2]);
  // In a superday each person keeps to their own subjects, and goes back once to what a colleague was not sure about. Not as their first question, unless they only ask one.
  const doubt = p.ground && (mine.length || p.kind === 'fit') ? (p.worry ?? []).filter((id) => mine.every((t) => t.item.skills[0] !== id)) : [], back = new Set(doubt.map(topicOf));
  if (p.ground) only((i) => p.ground!.includes(topic(i)) || doubt.includes(i.skills[0]));
  if (twice) only((i) => topic(i) !== was);
  if (good) only((i) => i.level >= last.item.level);
  if (bad) only((i) => i.level <= Math.max(1, last.item.level - 1));
  if (room < 100) only((i) => i.level < 3); // no time for a long one
  const near = new Set<string>(bad && !twice ? [last.item.skills[0], ...before(last.item.skills[0])] : []), sums = mine.filter((t) => t.item.seed != null).length, used = new Set(mine.map((t) => t.item.skills[0]));
  const fit = (i: Item): number => Math.exp(-1.1 * (i.level - aim(p, i, h)) ** 2);
  // First rounds open with two or three classic questions weighted like src/firms/likely.ts.
  if (p.kind === 'first' && mine.length < (p.minutes >= 18 ? 3 : 2)) {
    const classics = xs.filter((i) => i.seed == null && i.asks === 5 && i.level <= 2 && CLASSIC_WEIGHTS[i.skills[0]] && !used.has(i.skills[0]));
    if (classics.length) return rng.weighted(classics, (i) => CLASSIC_WEIGHTS[i.skills[0]]! * fresh(i) * fit(i));
  }
  const each = (i: Item): number => {
    const s = i.skills[0];
    let w = i.asks ** 1.4 * skill(s).asks ** 0.8 * fit(i) * fresh(i);
    if (used.has(s) && !near.has(s)) w *= 0.35;
    if (p.worry?.includes(s) && !used.has(s)) w *= 4;
    if (i.seed != null) w *= sums / (mine.length + 1) > taste.sums ? 0.08 : taste.sums * 1.6; // near the share of sums this person likes
    return w + 1e-9;
  };
  // The subject first and the question second, so a subject with ninety questions does not come up nine times as often as one with ten.
  const by = new Map<TopicId, { items: Item[]; mass: number; best: number }>();
  for (const i of xs) { const g = by.get(topic(i)) ?? { items: [], mass: 0, best: 0 }; g.items.push(i); g.mass += each(i); g.best = Math.max(g.best, fit(i) * fresh(i)); by.set(topic(i), g); }
  const weight = (t: TopicId): number => (want[t] ?? 0.01) * (back.has(t) && !p.ground!.includes(t) ? 4 : 1) * by.get(t)!.best * (t === was ? (streak >= 2 ? 0.12 : 2.4) : 1) / (1 + 0.8 * mine.filter((x) => topic(x.item) === t).length);
  return rng.weighted(xs, (i) => { const g = by.get(topic(i))!; return (weight(topic(i)) * each(i) / g.mass) * (near.has(i.skills[0]) ? 9 : 1); });
}

// ------------------------------------------------------------------------------------------------ the few words before a question

function lead(p: Plan, item: Item, turns: readonly Turn[]): string {
  const m = MANNER[p.who], rng = new Rng(p.seed).fork(`lead${turns.length}`), last = turns[turns.length - 1], topic = TOPIC_WORDS[topicOf(item.skills[0])];
  // Nobody says "let me take a step back" three times in ten minutes. Some questions simply follow the last one.
  const lately = turns.slice(-5).map((t) => t.item.lead), used = (x: string): boolean => { const [a, b = ''] = x.split('{topic}'); return lately.some((l) => l && l.startsWith(a) && l.endsWith(b)); };
  const pick = (xs: readonly string[], often = 1): string => { const free = xs.filter((x) => !used(x)); return free.length && rng.chance(often) ? fill(rng.pick(free), { topic }) : ''; };
  if (!last) return item.slot === 'open' ? rng.pick(FIRST[p.who]) : ''; // "you first" only fits a question about them
  if (item.slot === 'judge') return pick(m.judge);
  if (item.slot !== last.item.slot && item.slot === 'story') {
    if (item.skills[0] === 'fit.markets') return pick(['Let us talk about the markets for a minute.', 'Let’s switch to the markets.']);
    if (item.skills[0] === 'fit.deals') return pick(['Let us talk about deals for a minute.', 'Let’s look at a deal.']);
    return pick(m.story);
  }
  if (item.slot === 'story' && last.item.slot === 'story' && turns.filter((t) => t.item.slot === 'story').length % 2 === 1) {
    return pick(['Here is another one.', 'Let us try a different kind of story.', 'Moving on to another example.']);
  }
  if (item.slot !== last.item.slot && item.slot === 'ask') return pick(m.ask);
  if (item.slot !== 'tech') return '';
  if (p.worry?.includes(item.skills[0]) && turns.every((x) => x.item.slot !== 'tech' || !p.worry!.includes(x.item.skills[0]))) return fill('I want to come back to {topic} once more.', { topic });
  if (last.item.slot !== 'tech') return pick(m.turnTo);
  if (topicOf(last.item.skills[0]) !== topicOf(item.skills[0])) return pick(m.turnTo, 0.55);
  if (wentBadly(last) && item.level <= last.item.level) return pick(m.back, 0.6);
  return wentWell(last) && item.level > last.item.level ? pick(m.harder, 0.5) : '';
}

/** Is there time for a follow-up, and has this person had enough of them already? */
export function mayFollow(p: Plan, turn: Turn, clock: number): boolean {
  if (turn.item.slot === 'ask' || turn.item.slot === 'bye') return false;
  const asked = turn.lines.filter((l) => l.as === 'follow' || l.as === 'hint').length;
  return asked < TASTE[p.who].follows && clock + 30 + COST.ask * 0.7 + COST.bye < p.minutes * 60;
}

export const KIND_WORDS: Record<Kind, { name: string; line: string }> = {
  first: { name: 'First round', line: 'You, why banking, some finance, a story' },
  tech: { name: 'Technical', line: 'Mostly finance, harder as you go' },
  fit: { name: 'Fit', line: 'Mostly stories, one or two on finance' },
  energy: { name: 'Energy', line: 'Oil and gas on top of the basics' },
};
