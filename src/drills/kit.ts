/** Short ways to write a drill. See docs/handbook.md, "Writing a drill", and src/drills/ev/bridge.ts for a finished one. */
import { fmt, say as sayNumber, type Unit } from '~/core/fmt';
import type { Block, Draft, Drill, Level, NumberField, Option, Rich, Solution, Step, Trap, Within } from '~/core/exercise';
import type { Rng } from '~/core/rng';
import type { SkillId } from '~/core/skills';

export { a, fmt, money, millions, delta, many, list, plain } from '~/core/fmt';
export { roundTo, sum, clamp } from '~/core/num';
export type { Block, Draft, Drill, Level, Option, Rich, Solution, Step, Trap } from '~/core/exercise';
export type { Rng } from '~/core/rng';

/** Numbers inside a sentence: no trailing zeros, minus signs instead of parentheses. `$(12)` is "$12m". */
export const $ = (x: number, decimals?: number): string => sayNumber(x, 'usdm', decimals);
export const pct = (x: number, decimals?: number): string => sayNumber(x, 'pct', decimals);
export const x = (v: number, decimals?: number): string => sayNumber(v, 'x', decimals);
/** Dollars and cents, for a share, a barrel or one of anything: "$31.50", "$31". */
export const ps = (v: number, decimals?: number): string => sayNumber(v, 'ps', decimals);
export const n = (v: number, decimals?: number): string => sayNumber(v, 'num', decimals);

export function drill(id: string, name: string, levels: Level[], make: (rng: Rng, level: Level) => Draft, also: SkillId[] = []): Drill {
  return { id, name, levels, make, skills: [id.slice(0, id.indexOf('/')) as SkillId, ...also] };
}

/** A line of a "here is what you know" box. */
export type Fact = { label: string; value: number | string; unit?: Unit; decimals?: number };
export const fact = (label: string, value: number | string, unit?: Unit, decimals?: number): Fact => ({ label, value, unit, decimals });
export const facts = (items: (Fact | false | null | undefined)[], title?: string): Block => ({ type: 'facts', title, items: items.filter((i): i is Fact => !!i) });

export const trap = (value: number, note: Rich, within?: Within): Trap => ({ value, note, within });
/** A general remark next to more exact ones. It only shows when no other note is about the same number. */
export const spare = (value: number, note: Rich): Trap => ({ value, note, spare: true });
export const withoutSpares = (traps: Trap[]): Trap[] => traps.filter((t, i) => !t.spare || !traps.some((x, j) => (j < i || (j > i && !x.spare)) && Math.abs(x.value - t.value) <= 1e-9 * Math.max(1, Math.abs(t.value))));
export const step = (say: Rich, math?: string, show?: Block): Step => ({ say, math, show });

/** One number to find. Traps that land on the right answer are dropped, so a lucky set of inputs cannot mark a right answer wrong. */
export function field(id: string, label: string, answer: number, unit: Unit, { also, ...o }: { decimals?: number; within?: Within; traps?: Trap[]; also?: number[] } = {}): NumberField {
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(o.within?.abs ?? 0, (o.within?.rel ?? 0.01) * Math.abs(b), 1e-9);
  return { id, label, unit, answer, ...o, ...(also?.length ? { also } : {}), traps: o.traps && withoutSpares(o.traps.filter((t) => Number.isFinite(t.value) && !near(t.value, answer))) };
}

/** Right answer first, then the tempting wrong ones; the runner shuffles them. Wrong ones equal to the right one or to each other are dropped. */
export function options(right: Rich, why: Rich | undefined, wrong: [text: Rich, why: Rich][]): Option[] {
  const seen = new Set([right]), out: Option[] = [{ text: right, correct: true, why }];
  for (const [text, w] of wrong) if (!seen.has(text)) { seen.add(text); out.push({ text, why: w }); }
  return out;
}

/** A scale to choose from, kept in order: "Goes up", "Goes down", "Stays the same". */
export function scale(choices: Rich[], right: number, why: Rich[] = []): Option[] { return choices.map((text, i) => ({ text, correct: i === right || undefined, why: why[i] })); }

export const solution = (answer: Rich, steps: Step[], rule?: Rich, say?: Rich): Solution => ({ answer, steps, rule, say });

/** A sum written out: `chain([['Equity value', 500], ['Debt', 120], ['Cash', -40]])` is "$500m + $120m - $40m". */
export function chain(parts: [label: string, value: number][], unit: Unit = 'usdm'): string {
  return parts.filter(([, v], i) => i === 0 || v !== 0).map(([, v], i) => (i === 0 ? sayNumber(v, unit) : `${v < 0 ? '-' : '+'} ${sayNumber(Math.abs(v), unit)}`)).join(' ');
}
/** `=SUM`-style line for a facts box or table cell. */
export const cellText = (v: number, unit: Unit): string => fmt(v, unit);

/**
 * Company names for one-off questions. Longer-lived companies come from `src/finance/company.ts`. The first words are ones that no well-known
 * company uses: with a common word like Pinnacle, chance soon puts together the name of a real one.
 */
const FIRST = ['Aldermere', 'Brockhurst', 'Cinderford', 'Dunreath', 'Edgerly', 'Farthingale', 'Garrowby', 'Harlow', 'Ibis', 'Juneberry', 'Kestwick', 'Lynwick', 'Medbourne', 'Nettlebrook', 'Otterburn', 'Pellbrook', 'Quarry', 'Ravensholt', 'Stanmere', 'Tannersby', 'Ulverdale', 'Vellacott', 'Wexcombe', 'Yarrow', 'Zelham', 'Birchmoor', 'Copperwick', 'Larkhollow', 'Mossgate', 'Saltbrook'];
const KINDS: Record<string, string[]> = {
  industrial: ['Tool', 'Controls', 'Fasteners', 'Industries', 'Machine Works'], consumer: ['Foods', 'Home', 'Outdoor', 'Brands', 'Pet Supply'], health: ['Dental', 'Diagnostics', 'Home Health', 'Medical Supply'],
  software: ['Software', 'Data', 'Systems', 'Cloud'], services: ['Staffing', 'Logistics', 'Facility Services', 'Security'],
};
/** Oil and gas is not one of them: put together with these first words, most of its names belong to a real company. */
export type Sector = 'industrial' | 'consumer' | 'health' | 'software' | 'services';
export const companyName = (rng: Rng, sector?: Sector): string => `${rng.pick(FIRST)} ${rng.pick(KINDS[sector ?? rng.pick(['industrial', 'consumer', 'health', 'software', 'services'])])}`;
/** Two or more names that share no word. */
export function companyNames(rng: Rng, count: number, sector?: Sector): string[] {
  const firsts = rng.some(FIRST, count);
  return firsts.map((f) => `${f} ${rng.pick(KINDS[sector ?? rng.pick(['industrial', 'consumer', 'health', 'software', 'services'])])}`);
}
