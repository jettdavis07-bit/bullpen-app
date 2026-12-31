/**
 * One thing to answer. Drills, questions, lessons, labs and deals all hand the same shapes to the same runner,
 * so there is one way to ask, one way to check and one way to mark up an answer.
 */
import type { Unit } from './fmt';
import { Rng } from './rng';
import type { SkillId } from './skills';

/** Text in our small markup: **bold**, *italic*, `cell`, $math$, [[glossary term]], lists, tables. See docs/handbook.md. */
export type Rich = string;

/** 1 is a warm-up, 2 is what a good interviewer asks, 3 is the follow-up that sorts people. */
export type Level = 1 | 2 | 3;

export type CastId = 'theo' | 'dana' | 'renata' | 'hollis';

/** An answer counts when it is within either limit. */
export interface Within { abs?: number; rel?: number }

/** A wrong answer worth recognising, and what the person probably did to get it. */
export interface Trap { value: number; note: Rich; within?: Within; /** Left out when another note is about the same number. */ spare?: boolean }

export interface NumberField {
  id: string;
  label: string;
  unit: Unit;
  answer: number;
  /** Left out: half of the last decimal shown, or half a percent, whichever is looser. */
  within?: Within;
  decimals?: number;
  traps?: Trap[];
  /** Other values that also count, such as the answer worked from figures the question prints rounded. */
  also?: number[];
}

export interface Option { text: Rich; correct?: boolean; /** Shown once answered: why this is right, or what makes it tempting. */ why?: Rich }

/** One line of the three-statement walk. `answer` is the change, in the exercise's unit, positive for up. */
export interface FlowLine {
  id: string;
  part: 'is' | 'cf' | 'bs';
  label: string;
  answer: number;
  /** Asked lines are blank for the person to fill in; the rest are shown once answered. */
  ask: boolean;
  /** Sums are drawn with a rule above. */
  total?: boolean;
  /** The why for this line. Shown in red pen when it is wrong, and in the worked answer. */
  note?: Rich;
  /** Other values that also count, such as the answer worked from figures the question prints rounded. */
  also?: number[];
  /** The lines this one is made of, all of them further up, and whether each is added or taken off. When those are right, their sum as it was typed is right too. */
  from?: [id: string, sign: 1 | -1][];
}

export type Cell = string | number | { given: number; unit?: Unit; decimals?: number } | (Omit<NumberField, 'label' | 'id'> & { ask: true });
export interface GridRow { label: string; cells: Cell[]; total?: boolean; head?: boolean }

export interface KeyPoint { id: string; text: Rich; /** Without this the answer does not stand. */ must?: boolean }

/** Things shown above the answer area. */
export type Block =
  | { type: 'facts'; title?: string; items: { label: string; value: number | string; unit?: Unit; decimals?: number }[] }
  | { type: 'table'; title?: string; head?: string[]; rows: (string | number)[][]; unit?: Unit; decimals?: number; totals?: number[]; note?: Rich }
  | { type: 'quote'; who: CastId; text: Rich }
  | { type: 'chart'; chart: ChartSpec }
  | { type: 'text'; text: Rich };

/** Charts simple enough to describe as data. `src/ui/charts` draws them. */
export type ChartSpec =
  | { kind: 'line'; title?: string; x: (string | number)[]; series: { name: string; values: number[] }[]; unit?: Unit; xLabel?: string }
  | { kind: 'bar'; title?: string; labels: string[]; values: number[]; unit?: Unit; highlight?: number }
  | { kind: 'stack'; title?: string; labels: string[]; series: { name: string; values: number[] }[]; unit?: Unit }
  | { kind: 'waterfall'; title?: string; steps: { label: string; value: number; total?: boolean }[]; unit?: Unit }
  | { kind: 'football'; title?: string; rows: { label: string; low: number; high: number; mark?: number }[]; unit?: Unit; line?: { value: number; label: string } }
  | { kind: 'heat'; title?: string; rows: number[]; cols: number[]; values: number[][]; rowUnit?: Unit; colUnit?: Unit; unit?: Unit; rowLabel?: string; colLabel?: string; at?: [row: number, col: number] };

export interface Step { say: Rich; /** One line of working, in math markup without dollar signs. */ math?: string; show?: Block }
export interface Solution {
  /** The answer in one line. */
  answer: Rich;
  steps: Step[];
  /** The rule to carry away, in one sentence. */
  rule?: Rich;
  /** How to say it to an interviewer. */
  say?: Rich;
}

interface Common {
  prompt: Rich;
  show?: Block[];
  hints?: Rich[];
  solution: Solution;
  /** About how long a prepared person needs. */
  seconds?: number;
}

export interface NumberTask extends Common { kind: 'number'; fields: NumberField[] }
export interface ChoiceTask extends Common { kind: 'choice'; options: Option[]; /** More than one may be right. */ many?: boolean; /** Keep the order given, for options that are a scale. */ fixed?: boolean }
export interface FlowTask extends Common { kind: 'flow'; lines: FlowLine[]; unit?: Unit }
export interface OrderTask extends Common { kind: 'order'; /** In the right order. The runner shuffles them. */ items: Rich[]; first?: string; last?: string }
export interface MatchTask extends Common { kind: 'match'; pairs: { left: Rich; right: Rich }[]; /** Right-hand choices that match nothing. */ extra?: Rich[] }
export interface SortTask extends Common { kind: 'sort'; bins: { id: string; label: string }[]; cards: { text: Rich; bin: string; why?: Rich }[] }
export interface GridTask extends Common { kind: 'grid'; head: string[]; rows: GridRow[]; unit?: Unit; decimals?: number }
export interface RecallTask extends Common { kind: 'recall'; points: KeyPoint[]; /** How long a good spoken answer runs. */ talk?: number; follow?: { ask: Rich; answer: Rich }[] }
export interface EstimateTask extends Common { kind: 'estimate'; label: string; unit: Unit; answer: number; /** Full marks within this factor either way: 2 means half to double. */ factor: number }
export interface RapidTask extends Common { kind: 'rapid'; items: { ask: string; answer: number; unit: Unit; within?: Within }[] }
export interface WordTask extends Common { kind: 'word'; label: string; /** Any of these, whatever the capitals or punctuation. The first is the one shown. */ accept: string[] }

/** What a drill returns: the task itself, before it has an id. */
export type Draft = NumberTask | ChoiceTask | FlowTask | OrderTask | MatchTask | SortTask | GridTask | RecallTask | EstimateTask | RapidTask | WordTask;
export type TaskKind = Draft['kind'];

export interface Meta {
  /** What the memory model keeps track of: "d:acct.link/depreciation:2" or "q:acct.link-07". The same item can come back with new numbers. */
  item: string;
  /** Exactly this version of it: the item plus the seed. */
  id: string;
  title: string;
  /** The first is the main one. */
  skills: SkillId[];
  level: Level;
  seconds: number;
}
export type Exercise = Draft & Meta;

export interface Drill {
  /** "acct.link/depreciation": the main skill, a slash, a short name. Never change one once it is out: people's history is kept under it. */
  id: string;
  name: string;
  skills: [SkillId, ...SkillId[]];
  levels: Level[];
  /** Makes a question. It must use `rng` for every choice, so the same seed gives the same question. */
  make(rng: Rng, level: Level): Draft;
}

export const SECONDS: Record<TaskKind, number> = { number: 75, choice: 35, flow: 120, order: 60, match: 60, sort: 60, grid: 150, recall: 75, estimate: 90, rapid: 60, word: 25 };

/** Turns a drill and a seed into something to answer. */
export function build(d: Drill, seed: number, level?: Level): Exercise {
  const lv = level && d.levels.includes(level) ? level : nearest(d.levels, level ?? 2);
  const draft = d.make(new Rng(`${d.id}|${lv}|${seed}`), lv);
  const item = `d:${d.id}:${lv}`;
  return { ...draft, item, id: `${item}@${(seed >>> 0).toString(36)}`, title: d.name, skills: [...d.skills], level: lv, seconds: draft.seconds ?? SECONDS[draft.kind] };
}
const nearest = (levels: Level[], want: Level): Level => [...levels].sort((a, b) => Math.abs(a - want) - Math.abs(b - want) || a - b)[0];

export interface Question {
  /** "acct.link-07". Never change one once it is out. */
  id: string;
  skills: [SkillId, ...SkillId[]];
  level: Level;
  /** How often it comes up, 1 to 5. */
  asks: 1 | 2 | 3 | 4 | 5;
  /** The interviewer's words. */
  ask: Rich;
  /** What to say, in 20 to 40 seconds. Spoken English. */
  short: Rich;
  /** The fuller explanation, for someone who does not follow yet. */
  full: Rich;
  /** What a good answer has to touch. Two to five. */
  points: KeyPoint[];
  /** What people get wrong. */
  trap?: Rich;
  follow?: { ask: Rich; answer: Rich }[];
  /** A multiple-choice version, for warm-ups. */
  options?: Option[];
}

/** A question as something to answer out loud, or as multiple choice when `quick` is set and it has options. */
export function ask(q: Question, quick = false): Exercise {
  const meta: Meta = { item: `q:${q.id}`, id: `q:${q.id}`, title: q.ask, skills: [...q.skills], level: q.level, seconds: 0 };
  const steps: Step[] = [{ say: q.full }, ...(q.trap ? [{ say: `**Watch out.** ${q.trap}` }] : [])];
  if (quick && q.options) return { ...meta, kind: 'choice', prompt: q.ask, options: q.options, solution: { answer: q.short, steps }, seconds: SECONDS.choice };
  return { ...meta, kind: 'recall', prompt: q.ask, points: q.points, follow: q.follow, talk: 40, solution: { answer: q.short, steps, say: q.short }, seconds: SECONDS.recall };
}

/** What the item id says about itself, without loading anything. */
export function readItem(item: string): { type: 'drill' | 'question' | 'other'; skill: string; drill?: string; level: Level } {
  const d = /^d:([a-z]+\.[a-z]+)\/([^:]+):([123])$/.exec(item);
  if (d) return { type: 'drill', skill: d[1], drill: `${d[1]}/${d[2]}`, level: +d[3] as Level };
  const q = /^q:([a-z]+\.[a-z]+)-/.exec(item);
  if (q) return { type: 'question', skill: q[1], level: 2 };
  return { type: 'other', skill: /([a-z]+\.[a-z]+)/.exec(item)?.[1] ?? '', level: 2 };
}
