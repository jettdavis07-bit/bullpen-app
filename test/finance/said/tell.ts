/**
 * Reads out what the engines say. Every kind of sentence is printed once, under an input that brings it out, so a person can check each against its numbers,
 * and a test notices when one changes. Two sentences are of one kind when they differ only in their numbers, or in the names that came in with the input.
 */
import { fmt, type Unit } from '~/core/fmt';
import { text } from '~/core/rich';
import { EVENTS, startValues, type EventKind, type Values } from '~/finance/events';
import { lenders, runLbo, valueBridge, warnings, type LboInput } from '~/finance/lbo';
import { contribution, mergerNotes, mergerSteps, runMerger, valueSplit, verdict, type MergerInput } from '~/finance/merger';
import { goodwillChart, purchaseSteps, runPurchase, unwindChart, yearsAfter, type PurchaseInput } from '~/finance/ppa';
import { exchangeAt, exchangeSay, type ExchangeInput } from '~/finance/structure';

/** One way to call an engine: `file.function` under src/finance, or a name from `TOGETHER`, and what goes in. */
export type Case = readonly [name: string, ...input: unknown[]];
type Say = (...input: never[]) => unknown;

/** Functions that need the result of another one. They get what went into that one, so that nobody can type in a result that contradicts itself. */
const TOGETHER: Readonly<Record<string, Say>> = {
  'lbo.valueBridge': (d: LboInput) => valueBridge(runLbo(d)),
  'lbo.warnings': (d: LboInput) => warnings(runLbo(d)),
  'lbo.lenders': (d: LboInput) => lenders(runLbo(d)),
  'merger.contribution': (d: MergerInput) => contribution(runMerger(d)),
  'merger.mergerNotes': (d: MergerInput) => mergerNotes(runMerger(d)),
  'merger.mergerSteps': (d: MergerInput, year?: number) => mergerSteps(runMerger(d), year),
  'merger.valueSplit': (d: MergerInput, rate: number) => valueSplit(runMerger(d), rate),
  'merger.verdict': (d: MergerInput, year?: number) => verdict(runMerger(d), year),
  'ppa.goodwillChart': (d: PurchaseInput) => goodwillChart(runPurchase(d)),
  'ppa.purchaseSteps': (d: PurchaseInput) => purchaseSteps(runPurchase(d)),
  'ppa.unwindChart': (d: PurchaseInput) => unwindChart(runPurchase(d)),
  'ppa.yearsAfter': (d: PurchaseInput) => yearsAfter(runPurchase(d)),
  'structure.exchangeSay': (d: ExchangeInput, price: number) => exchangeSay(exchangeAt(d, price)),
};
export async function find(name: string): Promise<Say> {
  if (TOGETHER[name]) return TOGETHER[name];
  const at = name.lastIndexOf('.'), all = (await import(/* @vite-ignore */ new URL(`../../../src/finance/${name.slice(0, at)}.ts`, import.meta.url).href)) as Record<string, Say>;
  return all[name.slice(at + 1)]!;
}

const MONTHS = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g;
const NUMBER = /[-+]?\(?-?\$?-?\d[\d,]*(\.\d+)?(%|x\b|bn\b|m\b|k\b)?\)?/g;
/** Every name that came in with the input, longest first, so that "Bond A" goes before "Bond". */
function namesIn(x: unknown, out = new Set<string>()): string[] {
  const walk = (y: unknown): void => { if (typeof y === 'string') { if (/[A-Z]/.test(y)) out.add(y).add(y.charAt(0).toLowerCase() + y.slice(1)); } else if (y && typeof y === 'object') Object.values(y).forEach(walk); };
  walk(x); return [...out].sort((a, b) => b.length - a.length);
}
/** The kinds of sentence in a text: numbers, months and names are taken out, and "3 + 4 + 5" counts as "3 + 4". */
export function kindsOf(s: string, names: readonly string[]): string[] {
  let t = s; for (const n of names) t = t.split(n).join('@');
  t = t.replace(MONTHS, '@').replace(NUMBER, '#').replace(/#( [-+*/] #)+/g, '#').replace(/([#@])(, [#@])*,? and [#@]/g, '$1');
  return t.split(/(?<=[.?!][”"]?) (?=[A-Z“"$#@])/).filter((x) => /[a-z]{2}/i.test(x));
}

interface Line { text: string; kinds: string[] }
/** Every text in a result with the word in front of it that says where it stands: the label of a step, or the name of the field. */
export function linesOf(result: unknown, names: readonly string[]): Line[] {
  const out: Line[] = [], seen = new Set<unknown>(), put = (where: string, s: string) => { if (/[a-z]{2,} [a-z]/i.test(s)) out.push({ text: `${where}: ${text(s)}`, kinds: kindsOf(s, names) }); };
  // A step with a line of math is another kind than the same step without one.
  const step = (label: string, say: string, math: unknown, value: unknown, unit: unknown) => out.push({ text: `${label}${typeof value === 'number' && typeof unit === 'string' ? `, ${fmt(value, unit as Unit)}` : ''}: ${text(say)}${math ? `  [${String(math)}]` : ''}`, kinds: [...kindsOf(say, names), `${kindsOf(label, names).join(' ')}${math ? ' [math]' : ''}`] });
  const walk = (x: unknown, where: string): void => {
    if (typeof x === 'string') put(where, x);
    if (!x || typeof x !== 'object' || seen.has(x)) return;
    seen.add(x);
    if (Array.isArray(x)) { x.forEach((y) => walk(y, where)); return; }
    const { label, say, math, ...rest } = x as Record<string, unknown>;
    // A mistake on an accounting line: which line, what somebody put there, and what we tell them
    if (typeof rest.note === 'string' && typeof rest.line === 'string' && typeof rest.value === 'number') { put(`mistake, ${fmt(rest.value, 'usdm')} on ${rest.line}`, rest.note); return; }
    if (typeof label === 'string' && typeof say === 'string') step(label, say, math, rest.value, rest.unit); else for (const [k, v] of Object.entries({ label, say, math })) if (v !== undefined) walk(v, k);
    for (const [k, v] of Object.entries(rest)) walk(v, k);
  };
  walk(result, 'says');
  return out;
}

/** Numbers and words that JSON has no way to write. */
export const revive = (x: unknown): unknown => (x === '$undefined' ? undefined : x === '$inf' ? Infinity : Array.isArray(x) ? x.map(revive) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, revive(v)])) : x);

/** The page for one part of the engines. */
export async function tell(cases: readonly Case[]): Promise<string> {
  const out: string[] = []; let last = '', seen = new Set<string>();
  for (const [name, ...input] of cases) {
    if (name !== last) { out.push(`${last ? '\n' : ''}== ${name}`); last = name; seen = new Set(); }
    const f = await find(name), all = linesOf(f(...(revive(input) as never[])), namesIn(input));
    out.push('', `  ${input.map((x) => JSON.stringify(x)).join(', ')}`, ...fresh(all, seen).map((s) => `    ${s}`));
  }
  return `${out.join('\n')}\n`;
}
/** The lines with a kind of sentence that has not been printed yet, and how many are left over. */
function fresh(all: readonly Line[], seen: Set<string>): string[] {
  const mine = all.filter((l) => { const is = l.kinds.some((k) => !seen.has(k)); l.kinds.forEach((k) => seen.add(k)); return is; }).map((l) => l.text), rest = all.length - mine.length;
  return [...mine, ...(rest ? [`(${rest} more like those above)`] : [])];
}

/** What an accounting event says: with the dials where they start, and with each of them all the way down and all the way up. */
export function tellEvent(e: EventKind, seen: Set<string>): string {
  const start = startValues(e), out = [`== ${e.id}`];
  const settings: [string, Values][] = [['as it starts', start], ...e.inputs.flatMap((d): [string, Values][] => [[`${d.id} ${d.min}`, { ...start, [d.id]: d.min }], [`${d.id} ${d.max}`, { ...start, [d.id]: d.max }]])];
  for (const [what, v] of settings) e.stages.forEach((name, i) => {
    const lines = fresh(linesOf({ ask: e.ask(v, i), walk: e.walk(v, i), slips: e.slips?.(v, i), still: e.still?.(v, i) }, []), seen);
    if (lines.length > 1 || !/^\(/.test(lines[0] ?? '(')) out.push('', `  ${what}${name ? `, ${name.toLowerCase()}` : ''}`, ...lines.map((s) => `    ${s}`));
  });
  return out.join('\n');
}
export function tellEvents(): string { const seen = new Set<string>(); return `${EVENTS.map((e) => tellEvent(e, seen)).join('\n\n')}\n`; }
