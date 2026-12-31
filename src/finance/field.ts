/**
 * The football field: what each method says a company is worth, side by side, and how they come to one number.
 * Every row is in the same terms: dollars per share, or millions of equity value or enterprise value.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { list } from '~/core/fmt';
import { sum } from '~/core/num';
import type { Grid } from './dcf';
import { $, pct } from './events/words';
import type { Ranged, Valued } from './multiples';
import { about, allFinite, need, ps, work, type Working } from './tvm';

/** What the rows are in. */
export type Terms = 'price' | 'equity' | 'ev';

export interface Method {
  /** On the chart. */
  label: string;
  /** In a sentence. The label up to its first comma unless you say, and "the last 52 weeks" for a 52-week range. */
  name?: string;
  low: number;
  high: number;
  /** What the method itself points to. Halfway unless you say. */
  mid?: number;
  /** How much it counts next to the others. 1 unless you say. 0 shows it without counting it, which suits a 52-week trading range or analysts’ targets. */
  weight?: number;
  /** Set by `fromRange` and `fromGrid`, so that a price never ends up next to an enterprise value. */
  of?: Terms;
}
export interface FieldRow {
  label: string;
  name: string;
  low: number;
  mid: number;
  high: number;
  /** Its part of the answer. They add up to 1. */
  share: number;
  /** Where the price it is held against falls. Null without one. */
  sits: 'below' | 'inside' | 'above' | null;
}
/** A range that most of the methods cover. */
export interface Overlap { low: number; high: number; /** The methods that cover it, by name. */ by: string[]; /** Those that count and do not reach it. */ apart: string[] }
export interface Field {
  rows: FieldRow[];
  /** Null when no two methods agree on anything. */
  overlap: Overlap | null;
  /** Other ranges with as many methods and as much weight behind them. Which one to start from is then an open question. */
  rivals: Overlap[];
  /** The weighted middle, and the same weights on every low and every high. */
  point: number;
  low: number;
  high: number;
  /** The point against the price it is held against. Null without one. */
  premium: number | null;
  steps: Working[];
  /** Where the methods agree, and where the price falls. */
  say: Rich;
  chart: Extract<ChartSpec, { kind: 'football' }>;
}
export interface FieldOptions { /** What the rows are in. Left out: what they are marked with, when all of them are marked the same, and share prices otherwise. */ of?: Terms; /** A price or a value to hold the bars against: today’s, or an offer. */ against?: { value: number; label?: string } }

/** A row from a range of multiples or premiums. */
export const fromRange = (r: Ranged<Valued>, of: Terms = 'price', more: Partial<Method> = {}): Method => {
  const [low, mid, high] = [r.low, r.mid, r.high].map((v) => v[of]);
  need(low !== null && mid !== null && high !== null, 'This range has no price per share. Give it the share count first.');
  return { label: r.label, low, mid, high, of, ...more };
};
/** A row from a DCF table. The ends are its lowest and highest cells. In a big table those are far-fetched, so `reach` can keep to the cells close to the starting one. */
export function fromGrid(g: Grid, { reach = Infinity, ...more }: Partial<Method> & { reach?: number } = {}): Method {
  const [r, c] = g.at ?? [0, 0], cells = g.values.flatMap((row, i) => row.filter((x, j): x is number => x !== null && (!g.at || (Math.abs(i - r) <= reach && Math.abs(j - c) <= reach))));
  need(cells.length > 0, 'This table has no answers in it.');
  const base = g.at ? g.values[r][c] : null;
  return { label: 'DCF', low: Math.min(...cells), high: Math.max(...cells), ...(base === null ? {} : { mid: base }), of: g.of, ...more };
}

/** The ranges inside the most methods, and of those the ones with the most weight behind them. Usually there is one. When several tie, the widest comes first. */
function overlapsOf(rows: readonly FieldRow[]): Overlap[] {
  // As a price rises, methods only join at one of their low ends, so the busiest ranges start at one of those.
  const all = [...new Set(rows.map((r) => r.low))].map((low) => { const inside = rows.filter((r) => r.low <= low && low <= r.high); return { low, high: Math.min(...inside.map((r) => r.high)), inside, share: sum(inside.map((r) => r.share)) }; });
  const most = Math.max(...all.map((o) => o.inside.length)), busy = all.filter((o) => most > 1 && o.inside.length === most), weight = Math.max(...busy.map((o) => o.share));
  return busy.filter((o) => o.share > weight - 1e-12).sort((x, y) => y.high - y.low - (x.high - x.low)).map((o) => ({ low: o.low, high: o.high, by: o.inside.map((r) => r.name), apart: rows.filter((r) => !o.inside.includes(r)).map((r) => r.name) }));
}

const lower = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
const upper = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** Two whole clauses need a comma between them, unlike two names. */
const joined = (clauses: readonly string[]): string => (clauses.length === 2 ? clauses.join(', and ') : list(clauses));
/** Puts the methods side by side, finds where they agree, and weighs them into one number. */
export function footballField(methods: readonly Method[], { of: said, against }: FieldOptions = {}): Field {
  const mark = methods[0]?.of, of = said ?? (methods.every((m) => m.of === mark) ? mark : undefined) ?? 'price';
  need(methods.length > 0, 'Give at least one method.');
  need(methods.every((m) => (m.of ?? of) === of), 'Every method has to be in the same terms, such as dollars per share.');
  need(methods.every((m) => allFinite(m.low, m.high, m.mid ?? m.low) && m.low <= m.high && m.low <= (m.mid ?? m.low) && (m.mid ?? m.low) <= m.high), 'Every method runs from a low to a high, with its middle in between.');
  need(methods.every((m) => allFinite(m.weight ?? 1) && (m.weight ?? 1) >= 0), 'A weight is a number of zero or more.');
  need(!against || (allFinite(against.value) && against.value > 0), 'The price to hold this against has to be above zero.');
  const total = sum(methods.map((m) => m.weight ?? 1)), write = of === 'price' ? ps : $, line = against?.value;
  need(total > 0, 'At least one method has to count.');
  const rows = methods.map((m): FieldRow => ({ label: m.label, name: m.name ?? (/^52[- ]week\b/i.test(m.label) ? 'the last 52 weeks' : m.label.split(',')[0]), low: m.low, mid: m.mid ?? (m.low + m.high) / 2, high: m.high, share: (m.weight ?? 1) / total, sits: line === undefined ? null : line < m.low ? 'below' : line > m.high ? 'above' : 'inside' }));
  const counted = rows.filter((r) => r.share > 0), weigh = (end: 'low' | 'mid' | 'high') => sum(counted.map((r) => r.share * r[end])), [low, point, high] = [weigh('low'), weigh('mid'), weigh('high')], even = counted.every((r) => Math.abs(r.share - counted[0].share) < 1e-12);
  const [overlap = null, ...rivals] = overlapsOf(counted), ways = overlap ? [overlap, ...rivals] : [], label = against?.label ?? (of === 'price' ? 'Today’s price' : 'Today’s value'), premium = line === undefined ? null : point / line - 1, one = counted.length === 1, that = counted.length < rows.length ? ' that count' : '';
  const span = (o: Overlap): string => (o.low === o.high ? `meet at ${write(o.low)}` : `overlap from ${write(o.low)} to ${write(o.high)}`), left = counted.map((r) => r.name).filter((name) => ways.every((o) => o.apart.includes(name)));
  const agree = one ? 'Only one method counts here, so no other method backs it up.' : !overlap ? `No two ${that ? 'of the methods that count' : 'methods'} agree on any number. Find out why before you show this to anyone.`
    : rivals.length ? `${upper(joined(ways.map((o) => `${list(o.by)} ${span(o)}`)))}. ${ways.length === 2 ? 'Both' : `All ${ways.length}`} have the same backing, so find out which one is right before you start from ${ways.length === 2 ? 'either' : 'any of them'}.${left.length ? ` The ${left.length === 1 ? 'range' : 'ranges'} for ${list(left)} ${left.length === 1 ? 'reaches' : 'reach'} ${ways.length === 2 ? 'neither' : 'none of them'}.` : ''}`
    : `${overlap.apart.length ? upper(list(overlap.by)) : `${counted.length === 2 ? 'Both' : `All ${counted.length}`} methods${that}`} ${span(overlap)}, so start there.${overlap.apart.length ? ` Find out why the ${overlap.apart.length === 1 ? 'range' : 'ranges'} for ${list(overlap.apart)} ${overlap.apart.length === 1 ? 'is' : 'are'} somewhere else.` : ''}`;
  const off = ways.some((o) => point <= o.high + 1e-9 && point >= o.low - 1e-9) || !overlap ? '' : rivals.length ? 'outside the ranges where methods overlap' : `${point > overlap.high ? 'above' : 'below'} the range where the methods overlap`;
  const where = (['inside', 'below', 'above'] as const).flatMap((s) => { const names = rows.filter((r) => r.sits === s).map((r) => r.name); return names.length ? [`${s} the ${names.length === 1 ? 'range' : 'ranges'} for ${list(names)}`] : []; });
  return {
    rows, overlap, rivals, point, low, high, premium, say: `${agree}${line === undefined ? '' : ` ${label} of ${write(line)} is ${where.join(', and ')}.`}`,
    chart: { kind: 'football', unit: of === 'price' ? 'ps' : 'usdm', rows: rows.map((r) => ({ label: r.label, low: r.low, high: r.high, mark: r.mid })), ...(line === undefined ? {} : { line: { value: line, label } }) },
    steps: [
      ...counted.map((r) => { const half = Math.abs(r.mid - (r.low + r.high) / 2) < 1e-9; return work(r.label, r.mid, of === 'price' ? 'ps' : 'usdm', half ? 'Take the middle of the range.' : `The method points to this, inside a range of ${write(r.low)} to ${write(r.high)}.`, half ? `(${write(r.low)} + ${write(r.high)}) / 2 = ${write(r.mid)}` : undefined); }),
      ...(one ? [] : [work('Weighted answer', point, of === 'price' ? 'ps' : 'usdm', `${even ? `${counted.length < rows.length ? 'The methods that count' : 'All of the methods'} have the same weight here, so take their average.` : 'Give each method the weight it deserves for this company, and be ready to say why.'} The same weights on the lows and on the highs give ${write(low)} to ${write(high)}. Show that range too, because the weights are an opinion.${off ? ` The answer lands ${off}, so expect to be asked about it.` : ''}`, even ? `(${counted.map((r) => write(r.mid)).join(' + ')}) / ${counted.length} = ${write(point)}` : `${counted.map((r) => `${pct(r.share)} * ${write(r.mid)}`).join(' + ')} = ${write(point)}`)]),
      ...(premium === null ? [] : [work(`Against ${lower(label)}`, premium, 'pct', Math.abs(premium) < 0.0005 ? `That is the same as ${lower(label)}.` : `That is ${about(Math.abs(premium))} ${premium > 0 ? 'above' : 'below'} ${lower(label)} of ${write(line!)}.`, `${write(point)} / ${write(line!)} - 1 = ${pct(premium)}`)]),
    ],
  };
}
