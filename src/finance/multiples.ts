/**
 * Multiples: lining up the periods, reading a peer group, getting from a multiple to a share price, what buyers paid in past deals, and why one company is worth a higher multiple than another.
 * Amounts are in millions, and a multiple is a plain number: 8.5 is 8.5x.
 */
import type { Block, ChartSpec, Rich } from '~/core/exercise';
import { fmt, list, many, say, uncap } from '~/core/fmt';
import { mean, median, percentile, roundTo, sum } from '~/core/num';
import { belowZero, claimSay, claimWords, land, netClaims, shareStep, type Claims } from './bridge';
import { atOffer, countShares, priceOfEquity, splitAt, type Stack } from './dilution';
import { $, a, pct } from './events/words';
import { about, allFinite, need, num, plus, ps, times, work, type Working } from './tvm';

// ------------------------------------------------------------------------------------------------ which multiple goes with which value

export type MetricId = 'revenue' | 'ebitda' | 'ebit' | 'unleveredCash' | 'investedCapital' | 'units' | 'ebitdar' | 'preTaxIncome' | 'netIncome' | 'leveredCash' | 'bookEquity' | 'tangibleBook' | 'ffo';
/** The ones that make a plain multiple of enterprise or equity value. EV per store is in dollars, and EBITDAR needs the leases in the value (`leaseAdjusted` in sectors.ts). */
export type RatioId = Exclude<MetricId, 'units' | 'ebitdar'>;
export interface PairInfo {
  /** As it reads inside a sentence: "EBITDA", "net income". */
  name: string;
  multiple: string;
  side: 'ev' | 'equity';
  why: Rich;
}
/** The test for every pair: has interest been paid yet? Before it, the number belongs to lenders and shareholders. After it, only to shareholders. */
export const PAIRS: Record<MetricId, PairInfo> = {
  revenue: { name: 'revenue', multiple: 'EV/revenue', side: 'ev', why: 'Revenue comes in before lenders or shareholders are paid, so it belongs to both. It is the one to use when there is no profit yet.' },
  ebitda: { name: 'EBITDA', multiple: 'EV/EBITDA', side: 'ev', why: 'Interest has not come out of EBITDA yet, so it is there for lenders and shareholders alike.' },
  ebit: { name: 'EBIT', multiple: 'EV/EBIT', side: 'ev', why: 'EBIT is before interest too, so it belongs to both. It counts the cost of wearing out equipment, which EBITDA leaves out.' },
  unleveredCash: { name: 'unlevered free cash flow', multiple: 'EV/unlevered free cash flow', side: 'ev', why: 'This cash flow is worked out as if there were no debt, so it belongs to everyone who paid for the business.' },
  investedCapital: { name: 'invested capital', multiple: 'EV/invested capital', side: 'ev', why: 'Lenders and shareholders both put that money in, so the value has to cover both.' },
  units: { name: 'subscribers, stores or barrels', multiple: 'EV per subscriber, store or barrel', side: 'ev', why: 'Customers, stores and barrels serve the whole business, whoever paid for it.' },
  ebitdar: { name: 'EBITDAR', multiple: 'Lease-adjusted EV/EBITDAR', side: 'ev', why: 'Neither interest nor rent has come out yet, so the value has to include lenders and landlords as well as shareholders.' },
  preTaxIncome: { name: 'pre-tax income', multiple: 'Equity value/pre-tax income', side: 'equity', why: 'Interest has already come out, so lenders have had their part and only shareholders are left.' },
  netIncome: { name: 'net income', multiple: 'P/E', side: 'equity', why: 'Lenders have had their interest, so everything that is left belongs to shareholders.' },
  leveredCash: { name: 'levered free cash flow', multiple: 'Equity value/levered free cash flow', side: 'equity', why: 'Interest and debt payments have already come out, so this cash is for shareholders.' },
  bookEquity: { name: 'book equity', multiple: 'Price to book', side: 'equity', why: 'Book equity is what shareholders have put in and left in, so compare it with what their shares are worth.' },
  tangibleBook: { name: 'tangible book value', multiple: 'Price to tangible book', side: 'equity', why: 'It is book equity without goodwill and other intangible assets, so it belongs to shareholders too. Banks are valued on it.' },
  ffo: { name: 'funds from operations', multiple: 'Price/FFO', side: 'equity', why: 'Funds from operations start from net income, after interest, so they belong to shareholders.' },
};
/** What goes wrong when a number is put against the other side’s value. */
export const MISMATCH: Record<PairInfo['side'], Rich> = {
  ev: 'Lenders have a claim on this number too. Put against equity value, two identical companies look different as soon as one of them borrows more.',
  equity: 'Lenders have already been paid out of this number. Put against enterprise value, a company looks more expensive the more debt it has.',
};

export interface Financed {
  debt: number;
  equity: number;
  netIncome: number;
  evEbitda: number;
  /** Null when there is no profit. */
  pe: number | null;
  /** Equity value over EBITDA, the pair that does not match. */
  mixed: number;
}
/** One business with more and more debt: what each multiple makes of it. It shows why the sides have to match, and why P/E still moves with debt when they do. */
export function acrossDebt({ ebitda, da, ev, interestRate, tax = 0.25 }: { ebitda: number; da: number; ev: number; interestRate: number; tax?: number }, debts: readonly number[]): { rows: Financed[]; say: Rich } {
  need(ebitda > 0 && ev > 0 && da >= 0 && da <= ebitda, 'The business needs EBITDA and a value above zero, and D&A no larger than EBITDA.');
  need(debts.length > 1 && debts.every((d) => d >= 0 && d < ev), 'Give at least two amounts of debt, from zero to less than the whole business is worth.');
  const rows = debts.map((debt): Financed => {
    const equity = ev - debt, preTax = ebitda - da - debt * interestRate, netIncome = preTax - Math.max(0, preTax * tax);
    return { debt, equity, netIncome, evEbitda: ev / ebitda, pe: netIncome > 0 ? equity / netIncome : null, mixed: equity / ebitda };
  });
  const [first, end] = [rows[0], rows[rows.length - 1]];
  return { rows, say: `The business is the same in every row, and EV/EBITDA stays at ${times(ev / ebitda)}. Equity value over EBITDA goes from ${times(first.mixed)} to ${times(end.mixed)}, and the only thing that changed is who paid for the business.` };
}

// ------------------------------------------------------------------------------------------------ lining up the periods

/** The last twelve months from three filings: the last full year, this year so far, and the same months of last year. */
export function ltm({ fiscalYear, thisYear, lastYear }: { fiscalYear: number; thisYear: number; lastYear: number }): { value: number; steps: Working[] } {
  need(allFinite(fiscalYear, thisYear, lastYear), 'LTM needs three numbers: the last full year, this year so far, and the same months of last year.');
  const value = fiscalYear + thisYear - lastYear;
  return { value, steps: [
    work('Last fiscal year', fiscalYear, 'usdm', 'Start with the last full year, from the 10-K.'),
    work('This year so far', thisYear, 'usdm', 'Add the months since then, from the latest 10-Q.'),
    work('Same months last year', -lastYear, 'usdm', 'Take off the same months of last year. The full year already counts them, and the new months take their place.'),
    work('Last twelve months', value, 'usdm', 'What is left covers exactly twelve months.', `${plus([fiscalYear, thisYear, -lastYear])} = ${$(value)}`),
  ] };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const months = (n: number): string => many(n, 'month'), areOf = (n: number): string => (roundTo(n, 1) === 1 ? 'is' : 'are');
export interface Blend { value: number; /** Months taken from each year. They add up to 12. */ months: [first: number, second: number]; steps: Working[] }
function blend(first: number, second: number, late: number, names: [string, string], words: [Rich, Rich]): Blend {
  need(allFinite(first, second), 'Both years need a number.');
  const early = 12 - late, value = (early * first + late * second) / 12;
  return { value, months: [early, late], steps: [
    work(names[0], (early * first) / 12, 'usdm', words[0], `${early}/12 * ${$(first)} = ${$((early * first) / 12)}`),
    work(names[1], (late * second) / 12, 'usdm', words[1], `${late}/12 * ${$(second)} = ${$((late * second) / 12)}`),
    work('Together', value, 'usdm', early && late ? 'Add the two. This treats every month of a year as equal, so a seasonal business needs its quarters instead.' : 'One full year covers it, so there is nothing to blend.', `${plus([(early * first) / 12, (late * second) / 12])} = ${$(value)}`),
  ] };
}
/**
 * A company with an odd year end, put on the same twelve months as everyone else.
 * `first` is the fiscal year that ends in the target month or in the eleven months before it, and `second` is the next one. Months run from 1 to 12, and the target is December unless you say.
 */
export function calendarize({ yearEnd, first, second, target = 12 }: { yearEnd: number; first: number; second: number; target?: number }): Blend {
  need([yearEnd, target].every((m) => Number.isInteger(m) && m >= 1 && m <= 12), 'A month runs from 1 for January to 12 for December.');
  const late = (target - yearEnd + 12) % 12, end = MONTHS[yearEnd - 1], goal = MONTHS[target - 1];
  return blend(first, second, late, ['From the year that ends first', 'From the next year'], late === 0
    ? [`The fiscal year ends in ${end} already, so all of it counts.`, 'Nothing is needed from the next year.']
    : [`The fiscal year ends in ${end}, ${months(late)} before ${goal}. So ${months(12 - late)} of it ${late === 11 ? 'falls' : 'fall'} inside the twelve we want.`, `The other ${late === 1 ? 'month comes' : `${late} months come`} from the year after.`]);
}
/** The next twelve months, blended from this year’s and next year’s estimates. `passed` is how many months of the current fiscal year are over. */
export function ntm({ passed, thisYear, nextYear }: { passed: number; thisYear: number; nextYear: number }): Blend {
  need(passed >= 0 && passed <= 12, 'Between 0 and 12 months of the current year can be over.');
  return blend(thisYear, nextYear, passed, ['Rest of this year', 'Start of next year'], [
    passed === 0 ? 'The year has just started, so all of it is still ahead.' : `${months(passed)} of this year ${areOf(passed)} over, so ${passed === 12 ? 'none of it is' : `${num(12 - passed, 1)} of its 12 months ${areOf(12 - passed)}`} still ahead.`,
    passed === 0 ? 'Nothing is needed from next year.' : `Take ${months(passed)} of next year’s estimate to make up twelve.`,
  ]);
}

// ------------------------------------------------------------------------------------------------ a peer group

export interface Stats { count: number; mean: number; median: number; high: number; low: number; /** The 25th and 75th percentile, as Excel’s QUARTILE.INC works them out. */ q1: number; q3: number }
export function statsOf(xs: readonly number[]): Stats {
  need(xs.length > 0 && allFinite(...xs), 'A summary needs at least one number.');
  return { count: xs.length, mean: mean(xs), median: median(xs), high: Math.max(...xs), low: Math.min(...xs), q1: percentile(xs, 0.25), q3: percentile(xs, 0.75) };
}

/** A company to compare with. `marketValue` in bridge.ts gives both values. For a past deal, use what the buyer paid. */
export interface Peer {
  name: string;
  /** Either value can be left out when nobody knows it. */
  ev?: number;
  equity?: number;
  metrics: Partial<Record<RatioId, number>>;
  /** Yearly revenue growth. It only helps to explain a multiple that sticks out. */
  growth?: number;
}
export interface PeerNote { peer: number; /** No number, or one that is far from the rest. */ kind: 'none' | 'outlier'; say: Rich }
export interface CompsColumn {
  id: RatioId;
  /** In the order of the peers. Null when there is no number that means anything. */
  values: (number | null)[];
  /** Every number there is, and the same without the outliers. Null when there are none. */
  all: Stats | null;
  kept: Stats | null;
  notes: PeerNote[];
  /** Which number to use for the group, and why. */
  say: Rich;
}
export interface Comps { peers: readonly Peer[]; columns: CompsColumn[]; table: Block }
/** A price in the market and a price that somebody paid for a whole company are read in different words, and stick out for different reasons. */
export type PeerKind = 'companies' | 'deals';

/** An outlier is past the usual fences, one and a half times the middle half’s width beyond it, and also at least a third away from the median, so a tight group does not throw out a neighbor. */
const FENCE = 1.5, FAR = 1 / 3, ENOUGH = 4;
const sticksOut = (x: number, s: Stats): boolean => { const reach = FENCE * (s.q3 - s.q1); return s.count >= ENOUGH && (x > s.q3 + reach || x < s.q1 - reach) && Math.abs(x / s.median - 1) > FAR; };
const goes = (g: number): string => (g < 0 ? `shrinks ${about(-g)}` : `grows ${about(g)}`), flat = (g: number): boolean => about(Math.abs(g)) === '0%';
/** "grows 25% a year and the group’s grows 6%", or "stays level and the group’s grows 6% a year". */
const beside = (own: number, usual: number, theirs: string): string => (flat(own) ? `stays level and ${theirs} ${goes(usual)} a year` : `${goes(own)} a year and ${theirs} ${flat(usual) ? 'stays level' : goes(usual)}`);

/** Multiples of revenue, of what the books say is in the business, and of a year’s profit or cash stick out for different reasons. */
type Under = 'sales' | 'books' | 'profit';
const UNDER: Partial<Record<RatioId, Under>> = { revenue: 'sales', investedCapital: 'books', bookEquity: 'books', tangibleBook: 'books' };
/** What a dollar of sales or of the books makes in a year. That is what investors pay for. */
const MAKES: Partial<Record<RatioId, RatioId>> = { revenue: 'ebitda', investedCapital: 'ebit', bookEquity: 'netIncome', tangibleBook: 'netIncome' };
const ELSE: Record<Under, [high: string, low: string]> = {
  sales: ['much better margins', 'much thinner margins'],
  books: ['a brand that the books leave out', 'assets that are worth less than the books say'],
  profit: ['a bad year for profit', 'a one-off gain in its profit'],
};
interface GroupWords { none: string; alone: string; more: string; all: string; at: string; rest: string; does: (verb: string) => string; theirs: string; paid: string; high: string; low: string }
const GROUPS: Record<PeerKind, GroupWords> = {
  companies: { none: 'No company in the group has', alone: 'Only one company has a number, so there is no group to compare with.', more: 'companies', all: 'the group', at: 'trades at', rest: 'the group', does: (verb) => `the group ${verb}s`, theirs: 'the group’s', paid: 'investors pay', high: 'a takeover offer in the share price', low: 'a lawsuit hanging over it' },
  deals: { none: 'No deal on the page has', alone: 'Only one deal has a number, so there is nothing to compare it with.', more: 'deals', all: 'the deals', at: 'was bought for', rest: 'the others', does: (verb) => `the others ${verb}`, theirs: 'that of the others', paid: 'the buyer paid', high: 'two buyers bidding against each other', low: 'an owner who had to sell' },
};
/** A reason has to explain at least this much of the distance to the group, and numbers this close to the group’s are no reason at all. */
const MOST = 0.5, ALIKE = 1.25;
/** Past this, the middle half is so wide next to the median that one number does not describe the group. */
const WIDE = 0.5;
/** The likeliest reason a multiple sticks out, from the peer’s own numbers. `others` are the peers that have this multiple, and `gap` is this one over their middle. */
function reason(p: Peer, id: RatioId, gap: number, others: readonly Peer[], w: GroupWords): Rich {
  const { name } = PAIRS[id], under = UNDER[id] ?? 'profit', makes = MAKES[id], high = gap > 1, paid = `${w.paid} ${high ? 'more' : 'less'} for each dollar`;
  /** One number of this company as a share of another, and the middle of the group. */
  const against = (top: RatioId, below: RatioId): { own: number; usual: number } | null => {
    const part = (q: Peer) => (q.metrics[top]! > 0 && q.metrics[below]! > 0 ? q.metrics[top]! / q.metrics[below]! : null), own = part(p), all = others.map(part).filter((x) => x !== null);
    return own !== null && all.length > 1 ? { own, usual: median(all) } : null;
  };
  /** How much of the distance a number explains that is this many times the group’s. */
  const covers = (times: number): number => Math.log(times) / Math.log(gap);
  const made = makes ? against(makes, id) : null, size = under === 'sales' ? null : against(id, 'revenue'), found: { covers: number; fact: string; so: string }[] = [];
  const earns = made && `${under === 'sales' ? `It keeps ${about(made.own)} of its revenue as ${PAIRS[makes!].name}` : `It makes ${about(made.own)} a year on its ${name}${makes === 'ebit' ? ', before tax' : ''}`}, and ${w.does(under === 'sales' ? 'keep' : 'make')} ${about(made.usual)}`, holds = size && `Its ${name} is ${about(size.own)} of revenue, and for ${w.rest} that is ${about(size.usual)}`;
  if (made && (high ? made.own > 1.3 * made.usual : made.own < 0.75 * made.usual)) found.push({ covers: covers(made.own / made.usual), fact: earns!, so: `, so ${paid} of it.` });
  // A lot of money behind each sale explains a low price only while that money does not earn more than the others’ does.
  if (size && (high ? size.own < 0.6 * size.usual : size.own > 1.6 * size.usual && (under === 'profit' || !made || made.own < made.usual))) {
    const why = under === 'profit' ? (high ? 'Dividing by a smaller profit makes the multiple look big.' : 'If this was an unusually good year, that alone makes the multiple look low.')
      : high ? `${id === 'investedCapital' ? 'Old write-offs' : 'Buybacks, old write-offs'} or a business that needs few assets can leave a small number like that, and dividing by it makes the multiple look big.` : `That much money behind each dollar of sales tends to earn less, so ${paid} of it.`;
    found.push({ covers: covers(size.usual / size.own), fact: holds!, so: `. ${why}` });
  }
  const best = found.find((f) => f.covers >= MOST) ?? found.sort((x, y) => y.covers - x.covers)[0];
  if (best && best.covers >= MOST) return best.fact + best.so;
  const growths = others.map((q) => q.growth).filter((x) => x !== undefined), pace = median(growths), paced = p.growth !== undefined && growths.length > 1;
  if (paced && (high ? p.growth! > pace + 0.08 : p.growth! < pace - 0.05)) return best ? `${best.fact}. That explains only part of the gap. The rest may be growth, because its revenue ${beside(p.growth!, pace, w.theirs)}.` : `Its revenue ${beside(p.growth!, pace, w.theirs)}, so ${paid}.`;
  // What the table already answers is not worth looking for.
  const known = under === 'profit' ? size : made, fact = under === 'profit' ? holds : earns, times = known ? known.own / known.usual : 1, near = !!known && Math.max(times, 1 / times) <= ALIKE, helps = covers(under === 'profit' ? 1 / times : times) > 0;
  const such = `such as ${list([high ? w.high : w.low, ...(known ? [] : [ELSE[under][high ? 0 : 1]]), ...(known && !paced ? [high ? 'faster growth' : 'slower growth'] : [])], 'or')}`;
  if (best || (known && !near && helps)) return `${best?.fact ?? fact}. That explains only part of the gap, so look for more, ${such}.`;
  if (known && !near) return `${fact}, so look for another reason, ${such}.`;
  return near ? `It ${under === 'books' ? `earns about as much on its ${name}` : 'keeps about as much of its revenue'} as ${w.rest} ${w.rest === 'the group' ? 'does' : 'do'}, so look for another reason, ${such}.` : `Look for a reason, ${such}.`;
}
function summary(id: RatioId, all: Stats | null, kept: Stats | null, notes: readonly PeerNote[], peers: readonly Peer[], values: readonly (number | null)[], w: GroupWords): Rich {
  if (!all || !kept) return `${w.none} a number for ${uncap(PAIRS[id].multiple)} that means anything.`;
  const mid = times(all.median), gap = all.mean / all.median - 1, out = notes.filter((n) => n.kind === 'outlier' && (values[n.peer]! > all.median) === (gap > 0)).map((n) => peers[n.peer].name); // only those on the side the mean was pulled to
  if (all.count === 1) return w.alone;
  if (all.count < ENOUGH) return `Only ${all.count} ${w.more} have a number, so look at each one. A middle of so few says little.`;
  // A group can be even on both sides with nobody near the middle.
  if (Math.abs(gap) < 0.05) return `The median is ${mid} and the mean is ${times(all.mean)}. They are close, ${all.q3 - all.q1 > WIDE * all.median ? `but the middle half of ${w.all} runs from ${times(all.q1)} to ${times(all.q3)}. With numbers that far apart, look for the ${w.more} that are most like yours.` : `so either one describes ${w.all}.`}`;
  // Without the furthest number the two may agree. Then that one alone did it, or the few that share it.
  const side = gap > 0 ? 'high' : 'low', numbers = values.filter((x) => x !== null), end = times(all[side]), rest = numbers.filter((x) => times(x) !== end), same = numbers.length - rest.length, alone = Math.abs(mean(rest) / median(rest) - 1) < 0.05;
  return `Use the median, ${mid}. The mean is ${times(all.mean)}, because ${out.length ? list(out) : !alone ? `a few ${side} numbers` : same > 1 ? `${same} ${w.more} at ${end}` : `one ${side} number, ${end},`} ${out.length === 1 || (!out.length && alone && same === 1) ? 'pulls' : 'pull'} it ${gap > 0 ? 'up' : 'down'}.`;
}
const worth = (p: Peer, id: RatioId): number | undefined => (PAIRS[id].side === 'ev' ? p.ev : p.equity);
/** What to write where there is no multiple. A gap in the data is n/a, and a number that would mean nothing is NM. */
function without(p: Peer, id: RatioId): { cell: 'n/a' | 'NM'; say: Rich } {
  const { name, multiple, side } = PAIRS[id], x = p.metrics[id], value = side === 'ev' ? 'enterprise value' : 'equity value', none = (what: string) => ({ cell: 'n/a' as const, say: `There is no figure for the ${what} of ${p.name}.` }), empty = (what: string, is: string) => ({ cell: 'NM' as const, say: `The ${what} of ${p.name} is ${is}, so its ${uncap(multiple)} means nothing.` });
  if (x === undefined) return none(name);
  if (x <= 0) return empty(name, x === 0 ? 'zero' : 'below zero');
  return worth(p, id) === undefined ? none(value) : empty(value, 'not above zero');
}
const MEANS = { NM: 'NM means the number would not mean anything', 'n/a': 'n/a means there is no figure' };

/** Every multiple for every peer, the usual summary under it, and a reason for each number that is missing or strange. Say when the peers are past deals, because then the prices are what buyers paid. */
export function compsTable(peers: readonly Peer[], ids: readonly RatioId[], kind: PeerKind = 'companies'): Comps {
  need(peers.length > 0 && ids.length > 0, 'A comps table needs at least one company and one multiple.');
  const w = GROUPS[kind];
  const columns = ids.map((id): CompsColumn => {
    const values = peers.map((p) => { const x = p.metrics[id], value = worth(p, id); return x !== undefined && x > 0 && value !== undefined && value > 0 ? value / x : null; });
    const numbers = values.filter((x) => x !== null), all = numbers.length ? statsOf(numbers) : null;
    const notes = values.flatMap((x, peer): PeerNote[] => {
      const p = peers[peer];
      if (x === null) return [{ peer, kind: 'none', say: without(p, id).say }];
      if (!all || !sticksOut(x, all)) return [];
      const others = peers.flatMap((_, i) => (i !== peer && values[i] !== null ? [i] : []));
      return [{ peer, kind: 'outlier', say: `${p.name} ${w.at} ${times(x)}, and the middle half of ${w.all} runs from ${times(all.q1)} to ${times(all.q3)}. ${reason(p, id, x / median(others.map((i) => values[i]!)), others.map((i) => peers[i]), w)}` }];
    });
    const out = new Set(notes.map((n) => n.peer)), left = values.filter((x, i) => x !== null && !out.has(i)) as number[], kept = left.length ? statsOf(left) : null;
    return { id, values, all, kept, notes, say: summary(id, all, kept, notes, peers, values, w) };
  });
  const row = (label: string, of: (s: Stats) => number) => [label, ...columns.map((c) => (c.all ? fmt(of(c.all), 'x') : 'n/a'))];
  const rows = [...peers.map((p, i) => [p.name, ...columns.map((c) => { const x = c.values[i]; return x === null ? without(p, c.id).cell : fmt(x, 'x'); })]), row('High', (s) => s.high), row('75th percentile', (s) => s.q3), row('Mean', (s) => s.mean), row('Median', (s) => s.median), row('25th percentile', (s) => s.q1), row('Low', (s) => s.low)];
  const signs = (['NM', 'n/a'] as const).filter((sign) => rows.some((r) => r.includes(sign))).map((sign) => MEANS[sign]);
  return { peers, columns, table: { type: 'table', head: ['', ...ids.map((id) => PAIRS[id].multiple)], rows, unit: 'x', totals: [peers.length, peers.length + 3], ...(signs.length ? { note: `${signs.join(', and ')}.` } : {}) } };
}

// ------------------------------------------------------------------------------------------------ from a multiple to a price

/** The company being valued. Without a stack there is no price per share. */
export interface Landing { claims?: Claims; stack?: Stack }
export interface Valued { ev: number; equity: number; price: number | null }
export interface ByMultiple extends Valued { multiple: number }
export interface Range { low: number; /** Halfway unless you say. */ mid?: number; high: number }
export interface Ranged<V> { label: string; low: V; mid: V; high: V; /** For the middle one. */ steps: Working[]; table: Block }

const spread = (r: Range): [number, number, number] => { const mid = r.mid ?? (r.low + r.high) / 2; need(allFinite(r.low, mid, r.high) && r.low <= mid && mid <= r.high, 'A range runs from low to high, with the middle in between.'); return [r.low, mid, r.high]; };
const ends = (cells: readonly Valued[]) => [['Enterprise value', ...cells.map((c) => c.ev)], ['Equity value', ...cells.map((c) => c.equity)], ...(cells[0].price === null ? [] : [['Price per share', ...cells.map((c) => ps(c.price!))]])];

/** A range of multiples, times what the company makes, down to a range of prices. */
export function applyMultiple(id: RatioId, amount: number, range: Range, { claims = {}, stack }: Landing = {}): Ranged<ByMultiple> {
  const info = PAIRS[id], xs = spread(range), between = netClaims(claims);
  need(amount > 0, `The company’s ${info.name} has to be above zero for a multiple to mean anything.`);
  need(xs[0] >= 0, 'A multiple has to be zero or more.');
  const [low, mid, high] = xs.map((multiple): ByMultiple => {
    if (info.side === 'ev') return { multiple, ev: multiple * amount, ...land(multiple * amount, claims, stack) };
    const equity = multiple * amount, price = stack ? priceOfEquity(stack, equity) : null;
    return { multiple, ev: equity + between + (stack ? splitAt(stack, price!, equity).convertibleDebt : 0), equity, price };
  });
  const value = `${times(mid.multiple)} * ${$(amount)}`;
  return { label: `${info.multiple}, ${times(low.multiple)} to ${times(high.multiple)}`, low, mid, high, table: { type: 'table', head: ['', 'Low', 'Middle', 'High'], unit: 'usdm', rows: [[info.multiple, ...[low, mid, high].map((c) => fmt(c.multiple, 'x'))], ...ends([low, mid, high])] }, steps: [
    ...(info.side === 'ev' ? [
      work('Enterprise value', mid.ev, 'usdm', `Multiply ${info.name} by the middle of the range. That gives the value of the whole business.`, `${value} = ${$(mid.ev)}`),
      ...(mid.equity === mid.ev ? [] : [work('Equity value', mid.equity, 'usdm', `Walk down the bridge. ${claimSay(claims, stack, mid.price)}${belowZero(mid.equity, claims, stack, mid.price)}`, `${$(mid.ev)} ${claimWords(claims, stack, mid.price)} = ${$(mid.equity)}`)]),
    ] : [work('Equity value', mid.equity, 'usdm', `Multiply ${info.name} by the middle of the range. ${info.multiple} gives the value of the shares directly, so there is no bridge to walk.`, `${value} = ${$(mid.equity)}`)]),
    ...(stack ? [shareStep(mid.equity, mid.price!, stack)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ past deals and premiums

export interface OfferPrices { /** What the buyer offered per share. */ offer: number; /** The closing price one day, one week and one month before the news. */ day: number; week: number; month: number }
export interface Premiums { day: number; week: number; month: number; /** How far the stock moved in the month before the news. */ runUp: number; say: Rich; steps: Working[] }
/** Prices this close together count as one. Buyers of whole companies usually pay 20% to 40% on top, so only more than that looks generous. */
const CALM = 0.05, GENEROUS = 0.4;
/** What a buyer paid above the share price, against three dates, because a price can move before the news is out. */
export function dealPremiums({ offer, day, week, month }: OfferPrices): Premiums {
  need(allFinite(offer, day, week, month) && Math.min(offer, day, week, month) > 0, 'Premiums need an offer and three share prices above zero.');
  const over = (p: number) => offer / p - 1, runUp = day / month - 1, calm = 1 - Math.min(day, week, month) / Math.max(day, week, month) <= CALM + 1e-9, line = (label: string, words: string, p: number) => work(label, over(p), 'pct', words, `${ps(offer)} / ${ps(p)} - 1 = ${pct(over(p))}`);
  const words = offer <= day ? `The offer is ${offer === day ? 'no higher than' : flat(1 - offer / day) ? 'a little below' : `${about(1 - offer / day)} below`} the last price before the news. Owners rarely accept that unless the company is in trouble or the price had already jumped on rumors of a deal.`
    : calm ? 'The stock hardly moved in the month before the news, so the one-day premium is a fair one to quote.'
    : runUp > CALM ? `The stock rose ${about(runUp)} in the month before the news. If word got out, the one-month premium of ${about(over(month))} says more about what the buyer paid. If the whole market rose, the one-day premium of ${about(over(day))} does. Compare the stock with the market to find out.`
    : runUp < -CALM ? `The stock fell ${about(-runUp)} in the month before the news${over(day) > GENEROUS ? `. The one-day premium of ${about(over(day))} looks generous, and against the price a month earlier it is ${about(over(month))}` : `, so the one-day premium of ${about(over(day))} is measured from a low price. Against the price a month earlier it is ${about(over(month))}`}.`
    : `The stock went from ${ps(month)} to ${ps(week)} and ${ps(day) === ps(month) ? 'back' : 'then'} to ${ps(day)} in the month before the news. Show all three premiums, and find out what moved it.`;
  return { day: over(day), week: over(week), month: over(month), runUp, say: words, steps: [
    line('One-day premium', 'Compare the offer with the last price before the news.', day), line('One-week premium', 'Compare it with the price a week before.', week), line('One-month premium', 'Compare it with the price a month before, when nobody should have known.', month),
  ] };
}

export interface Deal extends Peer { prices?: OfferPrices }
/** A set of past deals: the multiples paid, and the premiums where the target was listed. */
export function precedents(deals: readonly Deal[], ids: readonly RatioId[]): { comps: Comps; premiums: Record<'day' | 'week' | 'month', Stats> | null } {
  const listed = deals.flatMap((d) => (d.prices ? [dealPremiums(d.prices)] : []));
  return { comps: compsTable(deals, ids, 'deals'), premiums: listed.length ? { day: statsOf(listed.map((p) => p.day)), week: statsOf(listed.map((p) => p.week)), month: statsOf(listed.map((p) => p.month)) } : null };
}

export interface ByPremium extends Valued { premium: number; price: number }
/** A range of premiums on today’s price. A higher price brings more options into the money, so equity value rises by more than the premium. */
export function applyPremium(price: number, range: Range, { claims = {}, stack }: Landing & { stack: Stack }): Ranged<ByPremium> {
  need(price > 0, 'A premium needs a share price above zero to go on top of.');
  const [low, mid, high] = spread(range).map((premium): ByPremium => { const { at } = atOffer(stack, price, premium); return { premium, price: at.price, equity: at.equityValue, ev: at.equityValue + netClaims(claims) + at.convertibleDebt }; });
  const { shares, convertibleDebt } = countShares(stack, mid.price), owed = netClaims(claims) + convertibleDebt;
  return { label: `Premiums paid, ${pct(low.premium)} to ${pct(high.premium)}`, low, mid, high, table: { type: 'table', head: ['', 'Low', 'Middle', 'High'], unit: 'usdm', rows: [['Premium', ...[low, mid, high].map((c) => fmt(c.premium, 'pct'))], ['Offer per share', ...[low, mid, high].map((c) => ps(c.price))], ...ends([low, mid, high]).slice(0, 2)] }, steps: [
    work('Offer per share', mid.price, 'ps', mid.premium < 0 ? `Take ${pct(-mid.premium)} off today’s price.` : `Put ${a(pct(mid.premium))} premium on top of today’s price.`, `${ps(price)} * (1 ${mid.premium < 0 ? '-' : '+'} ${pct(Math.abs(mid.premium))}) = ${ps(mid.price)}`),
    work('Equity value', mid.equity, 'usdm', `Multiply by the ${num(shares)}m diluted shares that count at the offer price.`, `${ps(mid.price)} * ${num(shares)}m = ${$(mid.equity)}`),
    ...(owed ? [work('Enterprise value', mid.ev, 'usdm', 'Add what is owed to lenders and everyone else, and take off the cash.', `${plus([mid.equity, owed])} = ${$(mid.ev)}`)] : []),
  ] };
}

export interface ControlPremium { /** Above what the shares were worth. */ paid: number; /** The same dollars as a share of enterprise value. */ onEv: number; before: number; after: number; /** Yearly EBITDA savings that would pay for the premium. */ savings: number; steps: Working[] }
/** What a premium does to the multiple, and how much the buyer has to save each year to earn it back. */
export function controlPremium({ equity, claims = {}, premium, ebitda }: { equity: number; claims?: Claims; premium: number; ebitda: number }): ControlPremium {
  need(equity > 0 && ebitda > 0 && premium >= 0, 'This needs an equity value and EBITDA above zero, and a premium of zero or more.');
  const ev = equity + netClaims(claims), paid = equity * premium, before = ev / ebitda, after = (ev + paid) / ebitda;
  need(ev > 0, 'This company has more cash than its shares and debts are worth together, so a multiple means nothing.');
  return { paid, onEv: paid / ev, before, after, savings: paid / before, steps: [
    work('Premium in dollars', paid, 'usdm', 'The premium goes on the shares. Lenders are owed what they were owed.', `${pct(premium)} * ${$(equity)} = ${$(paid)}`),
    work('Premium on enterprise value', paid / ev, 'pct', !premium ? 'There is no premium, so there is nothing to compare.' : ev === equity ? 'With no net debt it is the same on enterprise value.' : `Against the ${$(ev)} enterprise value, the same dollars are ${ev > equity ? 'a smaller' : 'a bigger'} percentage.`, `${$(paid)} / ${$(ev)} = ${pct(paid / ev)}`),
    work('Multiple paid', after, 'x', `The company traded at ${times(before)} EBITDA${premium ? '. The premium comes on top.' : ', and without a premium the buyer pays the same.'}`, `(${$(ev)} + ${$(paid)}) / ${$(ebitda)} = ${times(after)}`),
    work('Savings that pay for it', paid / before, 'usdm', !premium ? 'There is no premium to earn back.' : `Each $1 of extra EBITDA a year is worth about ${say(before, 'usd')} at the old multiple, so divide the premium by it.`, `${$(paid)} / ${times(before)} = ${$(paid / before)}`),
  ] };
}

// ------------------------------------------------------------------------------------------------ what drives a multiple

/** Growth and what it costs. `returns` is what each new dollar put into the business earns a year after tax: ROIC for enterprise value multiples, ROE for P/E. */
export interface Growing { growth: number; returns: number }
function checkGrowing({ growth, returns }: Growing): void {
  need(allFinite(growth, returns) && growth > -1 && returns > 0, 'Growth has to be above -100%, and the return on new money above zero.');
}
function checkForever(g: Growing, rate: number): void {
  checkGrowing(g);
  need(rate > 0 && rate < 1, 'The discount rate has to be above 0% and under 100%.');
  need(g.growth < rate, `Growing ${pct(g.growth)} forever needs a discount rate above that, and ${pct(rate)} is not.`);
  need(g.growth <= g.returns, `Growing ${pct(g.growth)} forever on a return of ${pct(g.returns)} means putting back more than the business earns, so nothing would ever be left for investors.`);
}
/** Value today of $1 of next year’s after-tax profit that grows for some years at one pace and then forever at another. Each year’s growth is paid for the year before. */
function worthOfADollar(first: Growing, years: number, then: Growing, rate: number): { early: number; later: number } {
  const k = (1 + first.growth) / (1 + rate), left = 1 - first.growth / first.returns;
  const early = (left / (1 + rate)) * (Math.abs(k - 1) < 1e-12 ? years : (1 - k ** years) / (1 - k));
  return { early, later: (k ** years * (1 - then.growth / then.returns)) / (rate - then.growth) };
}

export interface MultipleInput extends Growing { rate: number; tax?: number; /** D&A as a share of EBITDA. */ da?: number }
export interface DrivenMultiple { /** The part of after-tax profit that goes back in to pay for growth. */ reinvested: number; evEbit: number; evEbitda: number; steps: Working[] }
/** "1" for one whole and percentages for everything else, so that 1 - 30% reads as it is written by hand. */
const share = (x: number): string => (x === 1 ? '1' : pct(x));
const checkCosts = (tax: number, da: number): void => { need(tax >= 0 && tax < 1, 'A tax rate runs from 0% to under 100%.'); need(da >= 0 && da < 1, 'D&A as a share of EBITDA runs from 0% to under 100%.'); };
/** What EV/EBIT and EV/EBITDA should be, on next year’s numbers, for a business that grows at one pace forever. */
export function driveMultiple({ growth: g, returns, rate, tax = 0.25, da = 0 }: MultipleInput): DrivenMultiple {
  checkForever({ growth: g, returns }, rate);
  checkCosts(tax, da);
  const reinvested = g / returns, evEbit = ((1 - tax) * (1 - reinvested)) / (rate - g), evEbitda = evEbit * (1 - da);
  return { reinvested, evEbit, evEbitda, steps: [
    work('Put back into the business', reinvested, 'pct', g < 0 ? 'A shrinking business needs less, so it frees money instead of using it.' : g === 0 ? 'It does not grow, so nothing has to go back in.' : `To grow ${pct(g)} when each new dollar earns ${pct(returns)}, the business puts back this share of its after-tax profit.`, `${pct(g)} / ${pct(returns)} = ${pct(reinvested)}`),
    work('EV/EBIT', evEbit, 'x', 'Take one dollar of next year’s EBIT. Take off tax and what goes back in, and divide what is left by the discount rate less growth.', `(1 - ${pct(tax)}) * (${plus([1, -reinvested], share)}) / (${plus([rate, -g], pct)}) = ${times(evEbit)}`),
    ...(da ? [work('EV/EBITDA', evEbitda, 'x', `D&A takes ${pct(da)} of each dollar of EBITDA, so EBITDA is worth less per dollar than EBIT.`, `${times(evEbit)} * (1 - ${pct(da)}) = ${times(evEbitda)}`)] : []),
  ] };
}
/** The same for P/E: growth, return on equity and the cost of equity. Tax and interest have already come out. */
export function drivePe({ growth: g, roe, costOfEquity: ke }: { growth: number; roe: number; costOfEquity: number }): { payout: number; pe: number; steps: Working[] } {
  checkForever({ growth: g, returns: roe }, ke);
  const payout = 1 - g / roe, pe = payout / (ke - g);
  return { payout, pe, steps: [
    work('Paid out', payout, 'pct', g < 0 ? 'A shrinking company needs less money in it, so it can pay out more than it earns.' : g === 0 ? 'It does not grow, so it can pay out everything it earns.' : `To grow ${pct(g)} on a return on equity of ${pct(roe)}, the company ${payout < 1e-9 ? 'has to keep all of its profit, so nothing is paid out.' : `keeps ${pct(g / roe)} of its profit and can pay out the rest.`}`, `${plus([1, -g], share)} / ${pct(roe)} = ${pct(payout)}`),
    work('P/E', pe, 'x', 'Divide what is paid out of each dollar of profit by the cost of equity less growth. This is on next year’s earnings.', `${pct(payout)} / (${plus([ke, -g], pct)}) = ${times(pe)}`),
  ] };
}

export interface TwoStage { /** The years before it settles down. */ first: Growing; years: number; then: Growing; rate: number; tax?: number; da?: number }
export interface StagedMultiple { evEbit: number; evEbitda: number; /** How much of the value comes from the first stage. */ early: number; steps: Working[] }
function checkStages({ first, years, then, rate }: TwoStage): void {
  checkGrowing(first);
  checkForever(then, rate);
  need(first.growth <= 1 && Number.isInteger(years) && years >= 1 && years <= 50, 'The first stage runs for 1 to 50 whole years, growing up to 100% a year.');
}
const SPENT = 'Growing this fast on such a low return uses up more money than the business will ever make.';
/** For companies that grow fast for a while and then settle down. With both stages the same it gives the one-stage answer. With the cost of equity, ROE and no tax, `evEbit` is the P/E. */
export function twoStage(i: TwoStage): StagedMultiple {
  const { tax = 0.25, da = 0 } = i;
  checkStages(i);
  checkCosts(tax, da);
  const { early, later } = worthOfADollar(i.first, i.years, i.then, i.rate), evEbit = (1 - tax) * (early + later), evEbitda = evEbit * (1 - da);
  need(evEbit > 0, SPENT);
  const { growth: g, returns } = i.first, moves = g ? `${goes(g)}${i.years === 1 ? '' : ' a year'}` : 'stays level', grown = num((1 + g) ** i.years, 2);
  return { evEbit, evEbitda, early: early / (early + later), steps: [
    work('First years', (1 - tax) * early, 'x', `For ${i.years === 1 ? 'one year' : `${i.years} years`} profit ${moves}${g > 0 ? `, and ${g === returns ? 'all' : about(g / returns)} of it goes back in to pay for that` : g < 0 ? ', which frees some money on top' : ''}. ${g === returns ? 'Nothing is left, so these years add nothing.' : g > returns ? 'That is more than it makes, so these years cost investors money.' : `${g > 0 ? 'What is left' : 'All of it'}, discounted, is worth this many times next year’s EBIT.`}`),
    work('After that', (1 - tax) * later, 'x', `Then profit ${i.then.growth ? `${goes(i.then.growth)} a year` : 'stays level'} forever, starting from ${grown === '1' ? 'where it is now' : `${grown} times what it was`}.`),
    work('EV/EBIT', evEbit, 'x', 'Add the two. This is on next year’s EBIT.', `${plus([(1 - tax) * early, (1 - tax) * later], times)} = ${times(evEbit)}`),
    ...(da ? [work('EV/EBITDA', evEbitda, 'x', `D&A takes ${pct(da)} of each dollar of EBITDA.`, `${times(evEbit)} * (1 - ${pct(da)}) = ${times(evEbitda)}`)] : []),
  ] };
}
/** EV/EBITDA against growth, one line for each return on new money. Where the return equals the discount rate the line is flat, because growth that earns only what investors ask for adds nothing. Below that return it slopes down, even under zero. */
export function growthChart({ growths, returns, years, then, rate, tax = 0.25, da = 0 }: Omit<TwoStage, 'first'> & { growths: readonly number[]; returns: readonly number[] }): Extract<ChartSpec, { kind: 'line' }> {
  return { kind: 'line', x: growths.map((g) => pct(g)), xLabel: `Growth for ${many(years, 'year')}`, unit: 'x', series: returns.map((r) => ({ name: `${pct(r)} return on new money`, values: growths.map((growth) => twoStageNumber({ first: { growth, returns: r }, years, then, rate, tax, da })) })) };
}
function twoStageNumber(i: TwoStage): number {
  checkStages(i);
  const { early, later } = worthOfADollar(i.first, i.years, i.then, i.rate);
  return (1 - (i.tax ?? 0.25)) * (1 - (i.da ?? 0)) * (early + later);
}

/** What sets one company’s multiple: growth for some years, what that growth costs, risk, and how much equipment it wears out. */
export interface Profile { name: string; growth: number; returns: number; rate: number; da: number }
export interface Reason { driver: 'growth' | 'returns' | 'rate' | 'da'; label: string; change: number; why: Rich }
/**
 * Why one company trades at 15x and its rival at 8x, split into reasons that add up to the difference.
 * The drivers work on each other, so each one’s part is its average over every order in which they could be changed.
 */
export function compareMultiples(high: Profile, low: Profile, { years = 10, then, tax = 0.25 }: { years?: number; then: Growing; tax?: number }): { high: number; low: number; reasons: Reason[]; chart: ChartSpec } {
  const drivers = ['growth', 'returns', 'rate', 'da'] as const, value = (p: Pick<Profile, 'growth' | 'returns' | 'rate' | 'da'>) => twoStageNumber({ first: p, years, then, rate: p.rate, tax, da: p.da });
  need([high.da, low.da].every((d) => d >= 0 && d < 1), 'D&A as a share of EBITDA runs from 0% to under 100%.');
  // Every mix of the two companies: bit k says whether driver k already has the first company’s number.
  const mixes = Array.from({ length: 16 }, (_, mix) => { const p = (k: number) => (mix & (1 << k) ? high : low)[drivers[k]]; return value({ growth: p(0), returns: p(1), rate: p(2), da: p(3) }); });
  const weight = [6, 2, 2, 6].map((x) => x / 24), size = (mix: number) => [0, 1, 2, 3].filter((k) => mix & (1 << k)).length;
  const part = (k: number) => sum(mixes.map((x, mix) => (mix & (1 << k) ? 0 : weight[size(mix)] * (mixes[mix | (1 << k)] - x))));
  need(mixes[0] > 0 && mixes[15] > 0, SPENT);
  const span = years === 1 ? 'year' : `${years} years`;
  /** The facts, then what they do in the usual case, and what to say when the driver works the other way. */
  const words: Record<Reason['driver'], [label: string, better: 1 | -1, facts: Rich, usual: Rich, other: Rich]> = {
    growth: ['Growth', 1, `${high.name} ${flat(high.growth) ? `stays level over the next ${span}` : `${goes(high.growth)}${years === 1 ? '' : ' a year'} over the next ${span}`}, and ${low.name} ${flat(low.growth) ? 'stays level' : goes(low.growth)}.`, '', 'Growing faster lowers the multiple here, because that growth costs more than it is worth.'],
    returns: ['Return on new money', 1, `Each new dollar earns ${high.name} ${pct(high.returns)} a year after tax, and ${low.name} ${pct(low.returns)}.`, 'The higher that is, the less has to go back in to grow.', 'The higher one is worth less here, because a company that shrinks frees less money when its returns are high.'],
    rate: ['Risk', -1, `Investors ask ${high.name} for ${pct(high.rate)} a year and ${low.name} for ${pct(low.rate)}.`, 'The safer one is worth more for each dollar it makes.', ''],
    da: ['D&A', -1, `D&A takes ${pct(high.da)} of EBITDA at ${high.name} and ${pct(low.da)} at ${low.name}, so ${high.name} keeps ${low.da > high.da ? 'more' : 'less'} of each dollar of EBITDA.`, '', ''],
  };
  const reasons = drivers.flatMap((driver, k): Reason[] => {
    const change = part(k), [label, better, facts, usual, other] = words[driver], gap = high[driver] - low[driver];
    // A difference that moves nothing is no reason.
    return Math.abs(gap) < 1e-9 || Math.abs(change) < 1e-9 ? [] : [{ driver, label, change, why: `${facts} ${better * gap * change < 0 ? other : usual}`.trim() }];
  }).sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  return { high: mixes[15], low: mixes[0], reasons, chart: { kind: 'waterfall', unit: 'x', steps: [{ label: low.name, value: mixes[0], total: true }, ...reasons.map((r) => ({ label: r.label, value: r.change })), { label: high.name, value: mixes[15], total: true }] } };
}
