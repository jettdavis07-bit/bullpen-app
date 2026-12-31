/** How an event is written: its dials, and for each stage a question, the debits and credits, the reasons, what to say, and the mistakes people make. */
import { close } from '~/core/check';
import type { Level, Rich } from '~/core/exercise';
import type { Unit } from '~/core/fmt';
import { roundTo, same } from '~/core/num';
import type { SkillId } from '~/core/skills';
import type { Line } from '../accounts';
import { settle, walkOf, type Entry, type Walk } from '../walk';
import { $, by, type Moves } from './words';

export { cr, dr } from '../walk';
export { $, A, a, by, pct } from './words';

export type Values = Record<string, number>;
export interface Input { id: string; label: string; unit: Unit; value: number; min: number; max: number; step: number; decimals?: number }
export interface Slip { line: Line; value: number; note: Rich }

export interface EventKind {
  /** "depreciation-up". Never change one once it is out. */
  id: string;
  group: string;
  /** "Depreciation goes up" */
  name: string;
  level: Level;
  skill: SkillId;
  /** Dials with sensible ranges and round steps. The tax rate is always called "tax". */
  inputs: Input[];
  /** How many of the amounts here never come out even, as with the payments on a lease. A page has to use `asPrinted` values for these. */
  rounds?: number;
  /** The interviewer's sentence for these inputs. One per stage, and each stands on its own. */
  ask(v: Values, stage: number): Rich;
  /** [""] when there is only one. */
  stages: string[];
  walk(v: Values, stage: number): Walk;
  /** The mistakes people make on this one: which line, what they put, and what to tell them. None of them is close enough to be right. */
  slips?: (v: Values, stage: number) => Slip[];
  /** Lines people expect to move here and that stay put, each with the reason. Good decoys. */
  still?: (v: Values, stage: number) => Record<Line, Rich>;
  /** The debits and credits, before tax. `settle` in walk.ts turns them into a ledger with the tax written out. */
  entry(v: Values, stage: number): Entry;
}

/** The numbers a sentence is likely to need, already worked out. */
export interface Change { pre: number; tax: number; ni: number; cash: number; assets: number; of(line: Line): number }

export interface Stage {
  /** "A year later". Left out when the event has only one stage. */
  name?: string;
  ask(v: Values): Rich;
  entry(v: Values): Entry;
  /** Reasons where the reason is the lesson. The rest are filled in. */
  why?(v: Values, c: Change): Record<Line, Rich>;
  say(v: Values, c: Change): Rich;
  slips?(v: Values, c: Change): Slip[];
  still?(v: Values, c: Change): Record<Line, Rich>;
}
export interface Spec extends Pick<EventKind, 'id' | 'group' | 'name' | 'level' | 'skill' | 'inputs' | 'rounds'> { stages: Stage[] }

/** As many decimals as the values on a dial need: "5%", but "2.5%" when it moves in halves. */
function places(unit: Unit, xs: number[]): number {
  const shown = xs.map((x) => (unit === 'pct' ? x * 100 : x));
  return [0, 1].find((d) => shown.every((x) => same(roundTo(x, d), x))) ?? 2;
}
const input = (unit: Unit) => (id: string, label: string, value: number, min: number, max: number, step: number): Input => ({ id, label, unit, value, min, max, step, decimals: places(unit, [min, step]) });
export const money = input('usdm'), rate = input('pct'), years = input('years'), days = input('days'), count = input('int'), price = input('ps');
export const TAX: Input = rate('tax', 'Tax rate', 0.25, 0, 0.4, 0.05);
/** For stories that are about the tax itself, which would be empty at a zero rate. */
export const TAXED: Input = { ...TAX, min: 0.1 };

const changeOf = (m: Moves): Change => {
  const of = (id: Line) => m[id] ?? 0;
  return { of, pre: of('is.preTax'), tax: of('is.taxCurrent') + of('is.taxDeferred'), ni: of('is.netIncome'), cash: of('bs.cash'), assets: of('bs.assets') };
};

export function event(spec: Spec): EventKind {
  const at = (stage: number): Stage => {
    const s = spec.stages[stage];
    if (!s) throw new Error(`${spec.id} has no stage ${stage}`);
    return s;
  };
  const change = (v: Values, stage: number) => changeOf(settle(at(stage).entry(v)).moves);
  const { stages, ...head } = spec;
  return {
    ...head,
    stages: stages.map((s) => s.name ?? ''),
    ask: (v, stage) => at(stage).ask(v),
    entry: (v, stage) => at(stage).entry(v),
    walk: (v, stage) => {
      const s = at(stage), c = change(v, stage);
      return walkOf(s.entry(v), { why: s.why?.(v, c), say: s.say(v, c) });
    },
    slips: (v, stage) => {
      const c = change(v, stage), seen = new Set<string>();
      return [...(at(stage).slips?.(v, c) ?? []), ...everydaySlips(c)].filter((s) => {
        const key = `${s.line} ${s.value.toFixed(3)}`, fresh = !seen.has(key);
        seen.add(key);
        return fresh && Number.isFinite(s.value) && !close(s.value, c.of(s.line), 'usdm');
      }).map((s) => ({ ...s, value: roundTo(s.value, 8) }));
    },
    still: (v, stage) => {
      const c = change(v, stage);
      return Object.fromEntries(Object.entries(at(stage).still?.(v, c) ?? {}).filter(([id]) => !c.of(id)));
    },
  };
}

/** Mistakes that can be made on almost any change. */
function everydaySlips(c: Change): Slip[] {
  const out: Slip[] = [], kept = c.of('bs.retained');
  if (c.pre && c.tax) {
    out.push({ line: 'is.netIncome', value: c.pre, note: `You stopped before tax. Pre-tax income is ${by(c.pre)}, tax is ${by(c.tax)}, so net income is ${by(c.ni)}.` });
    for (const line of ['cf.da', 'cf.stockComp', 'cf.writeDowns']) {
      const x = c.of(line);
      if (x > 0) out.push({ line, value: x * (c.ni / c.pre), note: `You added back what was left after tax. The tax saving is already inside net income, so add back the full ${$(x)}.` });
    }
  }
  if (c.ni && c.ni !== c.cash) {
    out.push({ line: 'bs.cash', value: c.ni, note: `You took net income straight to cash. Go through the cash flow statement first. It ends with cash ${by(c.cash)}.` });
    if (kept === c.ni) out.push({ line: 'bs.retained', value: c.cash, note: `That is the change in cash. Retained earnings follow net income, so they are ${by(kept)}.` });
  }
  return out;
}
