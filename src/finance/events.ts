/** Every event the accounting engine knows, in groups, and the one place to import the engine from. */
import { roundTo } from '~/core/num';
import type { Rng } from '~/core/rng';
import { ACQUISITIONS } from './events/acquisitions';
import { CAPITAL } from './events/capital';
import { DEBT } from './events/debt';
import { EQUITY } from './events/equity';
import { INVENTORY } from './events/inventory';
import type { EventKind, Values } from './events/kit';
import { LEASES } from './events/leases';
import { OPERATIONS } from './events/operations';
import { REVENUE } from './events/revenue';
import { SALES } from './events/sales';
import { STAKES } from './events/stakes';
import { TAXES } from './events/taxes';
import { TIMING } from './events/timing';
import { WRITEDOWNS } from './events/writedowns';
import { addWalks, settle, type Walk } from './walk';

export type { Line } from './accounts';
export type { EventKind, Input, Slip, Values } from './events/kit';
export { applyTo, audit, totalBs, totalCf, totalIs } from './statements';
export { addWalks, flowLines, lineOf, rounded, settle, walkOf, type Entry, type FlowOptions, type Posting, type Settled, type TaxRule, type Walk } from './walk';

export const EVENTS: readonly EventKind[] = [
  ...OPERATIONS, ...INVENTORY, ...REVENUE, ...TIMING, ...CAPITAL, ...WRITEDOWNS, ...SALES, ...DEBT, ...LEASES, ...EQUITY, ...TAXES, ...ACQUISITIONS, ...STAKES,
];
/** The names of the groups, in the order they are taught. */
export const GROUPS: readonly string[] = [...new Set(EVENTS.map((e) => e.group))];

const byId = new Map(EVENTS.map((e) => [e.id, e]));
export function eventById(id: string): EventKind {
  const e = byId.get(id);
  if (!e) throw new Error(`There is no event called "${id}"`);
  return e;
}

/** Every dial where it starts. */
export const startValues = (e: EventKind): Values => Object.fromEntries(e.inputs.map((d) => [d.id, d.value]));

/**
 * The values for a page. Where amounts never come out even, a page prints them rounded and the reader goes on from there. With these values the event does
 * the same, so every sum on the page is true as printed. The books themselves (the event with its plain values) keep every decimal.
 */
export const asPrinted = (e: EventKind, v: Values): Values => (e.rounds ? { ...v, printed: 2 ** e.rounds - 1 } : v);
/** Every way to go on from a page like that: each of those amounts the way it is printed, or with all of its decimals. The first has them all, as the books do. */
export const mixesOf = (e: EventKind, v: Values): Values[] => (e.rounds ? Array.from({ length: 2 ** e.rounds }, (_, printed) => ({ ...v, printed })) : [v]);

/** Everything from the first stage up to this one, added together. */
export const runningTotal = (e: EventKind, v: Values, stage = e.stages.length - 1): Walk => addWalks(...e.stages.slice(0, stage + 1).map((_, i) => e.walk(v, i)));

/** Tax rates people really use in interviews. */
const TAX_RATES = [0.2, 0.25, 0.3, 0.4];
const EASY = [0.5, 0.1, 0.25, 0.05];
/** How awkward an amount is to say out loud: 0 for $7.5m, 2 for $7.25m, 4 for $7.4726m. */
function awkward(x: number): number {
  const i = EASY.findIndex((step) => Math.abs(x / step - Math.round(x / step)) < 1e-6);
  return i < 0 ? EASY.length : i;
}

/** Fresh numbers for a question: always on the dials’ steps, a familiar tax rate, and answers that come out as clean as the event allows. */
export function sampleValues(e: EventKind, rng: Rng, tries = 40): Values {
  const draw = (): Values => Object.fromEntries(e.inputs.map((d) => [d.id, d.id === 'tax' ? rng.pick(TAX_RATES) : rng.step(d.min, d.max, d.step)]));
  const mess = (v: Values): number => Math.max(...e.stages.flatMap((_, i) => Object.values(settle(e.entry(asPrinted(e, v), i)).moves).map(awkward)), 0);
  let best = draw(), least = mess(best);
  for (let i = 1; i < tries && least > 0; i++) {
    const v = draw(), m = mess(v);
    if (m < least) [best, least] = [v, m];
  }
  return Object.fromEntries(Object.entries(best).map(([id, x]) => [id, roundTo(x, 10)]));
}
