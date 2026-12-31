/** Turning the buyout around: what price, how much debt or what exit gives a return, and tables of what happens when two things change. */
import type { ChartSpec, Rich } from '~/core/exercise';
import type { Unit } from '~/core/fmt';
import { bisect, lerp, range, roundTo, same, sum } from '~/core/num';
import { $, pct } from '../events/words';
import { need, ps, times } from '../tvm';
import { apart, toMarket } from './apart';
import { runLbo } from './deal';
import { amountOf } from './debt';
import { atMultiple, check, costsOf, entryMultiple, open } from './entry';
import { sell } from './exit';
import { noEquity } from './explain';
import { project } from './run';
import { onlyNumbers } from './sound';
import type { ByYear, Exit, LboInput, LboResult, YearRow } from './types';

/** Writes down the exit year and multiple. Otherwise paying more would also raise the price at exit. */
const pinned = (d: LboInput): LboInput => ({ ...d, exit: { ...d.exit, year: d.exit?.year ?? 5, multiple: d.exit?.multiple ?? entryMultiple(d) } });
/** The one number a plan stands for, or null when the years differ. */
const flat = (x: ByYear | undefined, otherwise: number): number | null => (x === undefined ? otherwise : typeof x === 'number' ? x : x.every((y) => y === x[0]) ? x[0] ?? otherwise : null);
/** Only the sale that was asked for. Years can be handed in when nothing changed but the price or the exit, which makes a search or a table many times faster. */
const outcome = (d: LboInput, years: readonly YearRow[] = project(d).years): Exit => sell(d, open(d), years.slice(0, d.exit?.year ?? 5), d.exit?.multiple ?? entryMultiple(d));
/** Everything borrowed on day one except on the revolver, in dollars. */
const borrowed = (d: LboInput): number => sum((d.debt ?? []).map((t) => (t.kind === 'revolver' ? 0 : amountOf(t, d.ebitda))));
/** Drawn on the revolver on day one, as turns of EBITDA. It stays as it is when the other loans change. */
const drawn = (d: LboInput): number => sum((d.debt ?? []).map((t) => (t.kind === 'revolver' ? amountOf(t, d.ebitda) : 0))) / d.ebitda;
/** The same loans, adding up to so many turns. They keep their proportions. When all of them stand at zero there are none left, so each gets the same. */
function resized(d: LboInput, turns: number): LboInput {
  const debt = d.debt ?? [], now = borrowed(d), loans = debt.filter((t) => t.kind !== 'revolver').length;
  need(loans > 0, 'There is no loan in the deal to make bigger or smaller.');
  return { ...d, debt: debt.map((t) => (t.kind === 'revolver' ? t : { ...t, turns: undefined, amount: (now > 0 ? amountOf(t, d.ebitda) / now : 1 / loans) * turns * d.ebitda })) };
}

export interface Knob {
  name: string;
  /** Inside a sentence. */
  word: string;
  unit: Unit;
  /** A sensible gap between two rows of a table. */
  step: number;
  /** Turning it changes what the business owes and earns each year. The price and the exit multiple do not. */
  years: boolean;
  /** Null when it has no single value, such as growth that changes from year to year. */
  get(d: LboInput): number | null;
  set(d: LboInput, to: number): LboInput;
  /** Where a solver looks. For the two multiples it goes on from there when the answer is higher still. */
  span(d: LboInput): [from: number, to: number];
}
/** Everything a slider, a solver or a table can turn. The exit stays as it was unless the knob is the exit. */
export const KNOBS = {
  entry: {
    name: 'Entry multiple', word: 'the entry multiple', unit: 'x', step: 0.5, years: false, get: entryMultiple, set: (d, to) => atMultiple(pinned(d), to),
    // From the price at which debt pays for everything, or a listed target’s shares are worth nothing, up to one nobody would pay
    span: (d) => { const lowest = entryMultiple(d) - open(d).sponsor / (d.ebitda * (1 + (d.dealFees ?? 0))), owed = typeof d.price === 'number' ? 0 : (d.price.debt - d.price.cash) / d.ebitda, from = Math.max(lowest, owed, 0) + 1e-6; return [from, from + 60]; },
  },
  exit: { name: 'Exit multiple', word: 'the exit multiple', unit: 'x', step: 0.5, years: false, get: (d) => d.exit?.multiple ?? entryMultiple(d), set: (d, multiple) => ({ ...d, exit: { ...d.exit, multiple } }), span: () => [0, 60] },
  year: { name: 'Exit year', word: 'the exit year', unit: 'int', step: 1, years: true, get: (d) => d.exit?.year ?? 5, set: (d, year) => ({ ...d, exit: { ...d.exit, year } }), span: () => [1, 10] },
  /** Every loan grows or shrinks in proportion. The revolver stays as it is. */
  leverage: {
    name: 'Debt to EBITDA', word: 'debt to EBITDA', unit: 'x', step: 0.5, years: true, get: (d) => borrowed(d) / d.ebitda, set: resized,
    // Up to where the sponsor has almost nothing left to put in: from one turn on, each dollar brings in what is left after its own fee and discount
    span: (deal) => { const d = resized(deal, 1), costs = sum(d.debt!.map((t) => (t.kind === 'revolver' ? 0 : sum(Object.values(costsOf(t, amountOf(t, d.ebitda))))))); return [0, (1 + open(d).sponsor / (d.ebitda - costs)) * 0.999]; },
  },
  growth: { name: 'Revenue growth', word: 'revenue growth', unit: 'pct', step: 0.01, years: true, get: (d) => flat(d.plan?.growth, 0), set: (d, growth) => ({ ...d, plan: { ...d.plan, growth } }), span: () => [-0.3, 0.6] },
  margin: { name: 'EBITDA margin', word: 'the EBITDA margin', unit: 'pct', step: 0.01, years: true, get: (d) => flat(d.plan?.margin, d.ebitda / d.revenue), set: (d, margin) => ({ ...d, plan: { ...d.plan, margin } }), span: () => [0.01, 0.95] },
  /** What every floating loan is priced over. */
  base: { name: 'Base rate', word: 'the base rate', unit: 'pct', step: 0.005, years: true, get: (d) => flat(d.plan?.baseRate, 0.04), set: (d, baseRate) => ({ ...d, plan: { ...d.plan, baseRate } }), span: () => [0, 0.25] },
} satisfies Record<string, Knob>;
export type KnobId = keyof typeof KNOBS;

const STEPS = 40;
/** "makes 20% a year", "loses 10% a year": a return over all the years would be another number. */
const makes = (x: number, write: (x: number) => string = pct): string => (Math.abs(x) < 1e-9 ? 'gets its money back and nothing more' : x < -1 + 1e-9 ? 'loses everything' : `${x > 0 ? 'makes' : 'loses'} ${write(Math.abs(x))} a year`);
/** A target anybody can have. */
const possible = (target: number): void => { onlyNumbers(target); need(target > -1, 'Nobody can lose more than everything, so a return has to be above -100%.'); };
/** Evenly spaced values, the ends included. */
const between = (from: number, to: number, steps: number): number[] => range(steps + 1).map((i) => lerp(from, to, i / steps));
/** Where a return is highest: the best of evenly spaced values, and then of closer and closer ones around it. Of equals the smallest. `below` is a value under it to search on from. */
function highest(at: (x: number) => number, from: number, to: number): { x: number; y: number; below: number; /** It is the same everywhere. */ flat: boolean } {
  const seek = (stops: readonly number[]) => { const all = stops.map((x) => ({ x, y: at(x) })), top = Math.max(...all.map((p) => p.y)), i = all.findIndex((p) => p.y >= top - 1e-9); return { ...all[i], lo: stops[Math.max(0, i - 1)], hi: stops[Math.min(stops.length - 1, i + 1)], flat: all.every((p) => Math.abs(p.y - top) <= 1e-9) }; };
  const first = seek(between(from, to, STEPS));
  let best = first;
  for (let round = 0; round < 5 && !first.flat; round++) best = seek(between(best.lo, best.hi, 10)); // the best so far is always one of the eleven
  return { x: best.x, y: best.y, below: first.lo, flat: first.flat };
}
/**
 * The first value of a knob that gives the sponsor its target IRR, and null when none within its span does. Returns do not always move one way
 * (more debt helps until interest eats the gain), so this looks at evenly spaced values before closing in between two of them.
 */
export function solveFor(input: LboInput, id: Exclude<KnobId, 'year'>, target: number): { value: number; result: LboResult; say: Rich } | null {
  check(input); possible(target);
  const knob: Knob = KNOBS[id], fixed = pinned(input), at = (x: number): LboResult => runLbo(knob.set(fixed, x)), years = knob.years ? undefined : runLbo(fixed).years;
  const off = (x: number): number => (outcome(knob.set(fixed, x), years).irr ?? NaN) - target;
  const [from, first] = knob.span(fixed);
  // A dearer deal always returns less and a dearer sale always returns more. A business that earns little today and recovers can be worth hundreds of times what it earns, so double the span until the target is inside
  let to = first;
  if (id === 'entry' || id === 'exit') for (let i = 0; i < 40 && (id === 'entry' ? off(to) > 0 : off(to) < 0); i++) to = from + 2 * (to - from);
  // The first dollar of a loan can bring all of its warrants with it, and then the return jumps. A jump over the target is no answer, because nowhere there does the sponsor make it
  const stops = between(from, to, STEPS), hits = (x: number | null): x is number => x !== null && Math.abs(off(x)) < 1e-5;
  if (id === 'leverage') stops.splice(1, 0, from + 1e-6);
  let value: number | null = null;
  for (let i = 0, last = off(from); i < stops.length - 1 && value === null; i++) {
    const next = off(stops[i + 1]), found = last === 0 ? stops[i] : last * next <= 0 ? bisect(off, stops[i], stops[i + 1]) : null;
    if (hits(found)) value = found;
    last = next;
  }
  // It can also rise to the target and fall back again between two of them
  if (value === null) { const top = highest((x) => { const y = off(x); return Number.isNaN(y) ? -Infinity : y; }, from, to), found = top.y >= 0 && off(top.below) < 0 ? bisect(off, top.below, top.x) : null; if (hits(found)) value = found; }
  if (value === null) return null;
  return { value, result: at(value), say: `The sponsor ${makes(target)} when ${id === 'entry' ? `it buys at ${times(roundTo(value, 2))} and still sells at ${times(roundTo(fixed.exit!.multiple!, 2))}` : `${knob.word} is ${knob.unit === 'pct' ? pct(roundTo(value, 4)) : times(roundTo(value, 2))}`}${id === 'leverage' && drawn(fixed) > 1e-9 ? `, on top of ${times(roundTo(drawn(fixed), 2))} drawn on the revolver` : ''}.` };
}

export interface EntryAnswer { /** Of LTM EBITDA. */ multiple: number; ev: number; /** For a listed target. */ perShare: number | null; premium: number | null; result: LboResult; say: Rich }
/** The most a sponsor can pay and still make its target, with the exit left where the plan has it. Null when no price is low enough. */
export function solveEntry(input: LboInput, target: number): EntryAnswer | null {
  const found = solveFor(input, 'entry', target);
  if (!found) return null;
  const { opening: { ev, perShare }, exit, input: at } = found.result, multiple = found.value, premium = typeof at.price === 'number' ? null : at.price.premium;
  const price = perShare === null ? `${times(roundTo(multiple, 2))} EBITDA, or ${$(ev)},` : `${ps(perShare)} a share, ${toMarket(premium!)},`;
  return { multiple, ev, perShare, premium, result: found.result, say: `At ${price} the sponsor ${makes(target)}, selling at ${times(roundTo(exit.multiple, 2))} in year ${exit.year}. Any more and the return falls below that.` };
}

export interface LeverageAnswer { /** Total debt over LTM EBITDA, without the revolver. */ turns: number; /** False when no amount of debt is enough. Then this is the best there is. */ reached: boolean; result: LboResult; say: Rich }
/** The least debt that gets the sponsor to its target. Look at `warnings` for the result: the answer can be more than anybody would lend. */
export function solveLeverage(input: LboInput, target: number): LeverageAnswer {
  check(input); possible(target);
  const fixed = pinned(input), none = runLbo(KNOBS.leverage.set(fixed, 0)), alone = noEquity(none.opening);
  if (alone) return { turns: 0, reached: false, result: none, say: alone };
  const found = solveFor(fixed, 'leverage', target), way = Math.abs(target) < 1e-9 ? 0 : Math.sign(target), line = drawn(fixed), lent = (x: number): string => times(roundTo(x, 2));
  const aim = way > 0 ? `reach ${pct(target)} a year` : way < 0 ? `keep the loss to ${pct(-target)} a year` : 'get its money back';
  const debt = (turns: number): string => (line > 1e-9 ? `debt of ${lent(turns + line)} EBITDA, ${lent(line)} of it on the revolver` : `debt of ${lent(turns)} EBITDA`), nothing = line > 1e-9 ? `nothing but the ${lent(line)} EBITDA drawn on the revolver` : 'no debt at all';
  if ((none.irr ?? -1) >= target - 1e-9) return { turns: 0, reached: true, result: none, say: `The sponsor ${makes(roundTo(none.irr!, 3))} with ${nothing}, so it needs ${line > 1e-9 ? 'no other debt' : 'none'} to ${aim}.` };
  if (found) return { turns: found.value, reached: true, result: found.result, say: `It takes ${debt(found.value)}${line > 1e-9 ? ',' : ''} ${way ? '' : 'for the sponsor '}to ${aim}. The sponsor then puts in ${$(found.result.opening.sponsor)}.` };
  const [from, to] = KNOBS.leverage.span(fixed), { x: turns, y: irr, flat: same } = highest((x) => outcome(KNOBS.leverage.set(fixed, x)).irr ?? -1, from, to), result = runLbo(KNOBS.leverage.set(fixed, turns));
  // The best there is falls short, and the two numbers have to look like it. A return that rounds to nothing or to all of it is called that, unless it is the target that is nothing
  const write = apart(Math.abs(target), Math.abs(irr), (x) => pct(roundTo(x, 3)), 'pct'), best = makes(irr < -0.9995 ? -1 : way && Math.abs(irr) < 0.0005 ? 0 : irr, write);
  // Still rising where the search ends: with less and less of its own money in, there is no limit to a return, and no point in looking for it either
  if (turns > to - 1e-9) return { turns, reached: false, result, say: `Even with ${debt(turns)}, where the sponsor puts in only ${$(result.opening.sponsor)}, it ${best}. ${way > 0 ? `That is short of ${write(target)} a year.` : 'That is still not enough.'}` };
  return { turns, reached: false, result, say: `No amount of debt ${way > 0 ? `gets the sponsor to ${write(target)} a year` : way < 0 ? `keeps the loss to ${write(-target)} a year` : 'gets the sponsor its money back'}. ${same ? `It ${best}, with ${line > 1e-9 ? 'more ' : ''}debt or without.` : `At best it ${best}, with ${turns > 0 ? debt(turns) : nothing}.`}` };
}

export interface Axis { knob: KnobId; /** Five around where the deal is now unless you say. */ values?: readonly number[] }
/** Whether there is a deal like this at all: no price of nothing, no year 0, no loan below zero. */
const can = (d: LboInput): boolean => { try { check(d); return true; } catch { return false; } };
/** The sponsor’s return for every pair of two things, ready to draw. A cell with no return, because there is no equity in it, is not a number and shows as n/a. */
export function sensitivity(input: LboInput, { rows = { knob: 'entry' }, cols = { knob: 'exit' }, show = 'irr' }: { rows?: Axis; cols?: Axis; show?: 'irr' | 'moic' } = {}): Extract<ChartSpec, { kind: 'heat' }> {
  check(input); need(rows.knob !== cols.knob, 'A table needs two different things to change.');
  const fixed = pinned(input), base = runLbo(fixed), [down, across] = [rows, cols].map(({ knob: id, values }) => {
    const knob: Knob = KNOBS[id], now = knob.get(fixed);
    need(values !== undefined || now !== null, `${knob.name} changes from year to year in this plan, so say which values to try.`);
    const list = values ?? range(5, -2).map((i) => roundTo(now! + i * knob.step, 6)).filter((x) => (id !== 'base' || x >= 0) && can(knob.set(fixed, x)));
    return { knob, label: id === 'leverage' && drawn(fixed) > 1e-9 ? `${knob.name}, without the revolver` : knob.name, list: [...list], at: now === null ? -1 : list.findIndex((x) => same(x, now)) };
  });
  return {
    kind: 'heat', title: show === 'irr' ? 'IRR' : 'Multiple of money', rows: down.list, cols: across.list, unit: show === 'irr' ? 'pct' : 'x', rowLabel: down.label, colLabel: across.label, rowUnit: down.knob.unit, colUnit: across.knob.unit,
    values: down.list.map((r) => across.list.map((c) => outcome(across.knob.set(down.knob.set(fixed, r), c), down.knob.years || across.knob.years ? undefined : base.years)[show] ?? NaN)), ...(down.at >= 0 && across.at >= 0 ? { at: [down.at, across.at] as [number, number] } : {}),
  };
}
