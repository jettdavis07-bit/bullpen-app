/**
 * One change, taken through the three statements. An event is written as debits and credits; this works out the income statement,
 * the cash flow statement and the balance sheet from them, taxes included, and gives a reason for every line that moves.
 */
import type { FlowLine, Rich } from '~/core/exercise';
import { roundTo, sum } from '~/core/num';
import type { Rng } from '~/core/rng';
import { account, addUp, isLine, lineInfo, LINES, partsOf, type AccountId, type CfField, type Line } from './accounts';
import { $, a, by, pct, signed, stillReason, summaryOf, tell, usualReason, type Moves } from './events/words';

export type { Line } from './accounts';

export interface Walk {
  /** Every line that moves, by id, totals included. Lines not listed do not move. */
  moves: Record<Line, number>;
  /** Why a line moves, in one plain sentence using this walk's numbers. Every line in `moves` has one. */
  why: Record<Line, Rich>;
  /** The change in tax expense, current and deferred together. Plus means more tax. */
  tax: number;
  /** "Net income falls by $7.5m, cash rises by $2.5m, and both sides fall by $7.5m." */
  summary: Rich;
  /** What to tell an interviewer, 40 to 90 words. */
  say: Rich;
}

// ------------------------------------------------------------------------------------------------ postings

/**
 * Where a posting shows up on the cash flow statement.
 * - A line: this change in a balance sheet account is a cash flow of that kind. `cr('ppe', 10, 'da')` adds back $10m.
 * - 'none': no cash was involved, as when a lease starts. These have to cancel out within an entry.
 * - off and on, for a gain or loss: take it out of operations and show it where the cash really was. `on: 'none'` when there was no cash.
 */
export type CashTag = CfField | 'none' | { off: CfField; on: CfField | 'none' };
export interface Posting {
  account: AccountId;
  /** Plus is a debit, minus is a credit. */
  amount: number;
  cash?: CashTag;
}
export const dr = (id: AccountId, amount: number, cash?: CashTag): Posting => ({ account: id, amount, cash });
export const cr = (id: AccountId, amount: number, cash?: CashTag): Posting => ({ account: id, amount: -amount, cash });

export interface TaxRule {
  rate: number;
  /** The change in this year's taxable income, when that is not the same as the change in pre-tax income. */
  taxable?: number;
  /** Where tax on the gap between the two waits until the gap closes. Leave it out when the gap never closes: a fine, most goodwill. */
  gap?: 'dta' | 'dtl';
  /** The tax is still owed at the end of the period. Otherwise it is paid in cash. */
  owed?: boolean;
}

export interface Entry {
  postings: Posting[];
  /** A plain rate means the whole change in pre-tax income is taxed now and paid in cash. Leave it out when there is no tax effect. */
  tax?: number | TaxRule;
  /** The share of net income that belongs to the outside owners of a subsidiary. */
  outside?: number;
  /** How much of the dividends posted goes to preferred holders. It comes off net income to common shareholders. */
  preferredDividend?: number;
}

export interface Settled {
  moves: Moves;
  /** Every posting with the tax written out: the debits and credits a bookkeeper would show. Net income is closed to retained earnings after these. */
  ledger: Posting[];
  taxable: number;
  rate: number;
}

const tidy = (x: number): number => roundTo(x, 8);
const near = (a: number, b: number, size: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(1, size);

/**
 * Turns debits and credits into the change on every line. Throws when an entry does not balance or leaves cash unexplained.
 *
 * With `decimals` it works the way people do on paper: each line is written down with that many, and the next one goes on from what is written. Tax of $1.25m
 * becomes $1.3m, and net income is worked out from the $1.3m. The totals can land a tenth away from the books, and the two sides from each other.
 */
export function settle(e: Entry, decimals?: number): Settled {
  const exact = decimals === undefined, write = (x: number): number => (exact ? x : roundTo(x, decimals));
  const given = e.postings.map((p) => ({ ...p, amount: write(p.amount) })).filter((p) => p.amount !== 0), size = sum(given.map((p) => Math.abs(p.amount)));
  const debits = sum(given.filter((p) => p.amount > 0).map((p) => p.amount)), credits = -sum(given.filter((p) => p.amount < 0).map((p) => p.amount));
  if (!Number.isFinite(size)) throw new Error('A posting has no amount');
  if (exact && !near(debits, credits, size)) throw new Error(`This entry does not balance: debits are ${$(debits)} and credits are ${$(credits)}`);

  const profit = (ps: Posting[]) => -sum(ps.filter((p) => lineInfo(account(p.account).line).part === 'is').map((p) => p.amount));
  const rule: TaxRule = typeof e.tax === 'number' ? { rate: e.tax } : e.tax ?? { rate: 0, taxable: 0 };
  const preTax = profit(given.filter((p) => p.account !== 'taxCurrent' && p.account !== 'taxDeferred')), taxable = write(rule.taxable ?? preTax);
  const current = write(rule.rate * taxable), deferred = rule.gap ? write(rule.rate * (preTax - taxable)) : 0;
  const ledger = [
    ...given,
    ...(current ? [dr('taxCurrent', current), cr(rule.owed ? 'taxesPayable' : 'cash', current)] : []),
    ...(deferred ? [dr('taxDeferred', deferred), cr(rule.gap!, deferred)] : []),
  ];

  const leaf = new Map<Line, number>(), add = (id: Line, x: number) => leaf.set(id, (leaf.get(id) ?? 0) + x);
  const netIncome = profit(ledger), toNci = write(netIncome * (e.outside ?? 0));
  let noCash = 0;
  const flow = (to: CfField | 'none', x: number) => (to === 'none' ? void (noCash += x) : add(`cf.${to}`, x));
  for (const p of ledger) {
    const a = account(p.account), onBooks = lineInfo(a.line).part === 'bs', tag = p.cash ?? a.cash;
    add(a.line, a.side === 'debit' ? p.amount : -p.amount);
    if (p.account === 'cash') continue;
    if (typeof tag === 'object') { flow(tag.off, p.amount); flow(tag.on, -p.amount); }
    if (!onBooks) continue;
    if (tag === undefined || typeof tag === 'object') throw new Error(`Say where a change in ${a.name} shows up on the cash flow statement`);
    flow(tag, -p.amount);
  }
  if (exact && !near(noCash, 0, size)) throw new Error(`Postings marked as using no cash leave ${$(noCash)} unexplained`);
  add('is.toNci', toNci);
  add('bs.nci', toNci);
  add('bs.retained', netIncome - toNci);
  add('cf.netIncome', netIncome);
  if (!exact) leaf.set('bs.cash', addUp('cf', (l) => leaf.get(l.id) ?? 0).get('change')!); // on paper, cash comes from the bottom of the cash flow statement

  const moves: Moves = {};
  for (const part of ['is', 'cf', 'bs'] as const) {
    const all = addUp(part, (l) => leaf.get(l.id) ?? 0);
    if (part === 'is') all.set('toCommon', all.get('toCommon')! - write(e.preferredDividend ?? 0));
    for (const [field, x] of all) if (tidy(x)) moves[`${part}.${field}`] = tidy(x);
  }
  const of = (id: Line) => moves[id] ?? 0;
  if (exact && (!near(of('cf.change'), of('bs.cash'), size) || !near(of('bs.assets'), of('bs.claims'), size))) throw new Error('This entry does not tie');
  return { moves, ledger, taxable: tidy(taxable), rate: rule.rate };
}

/**
 * The other way to do it on paper: every line is rounded by itself, from the books with all their decimals, and only the sums are added up from what is
 * written. `settle` with decimals takes tax from the written pre-tax income, so the two can land a tenth apart.
 */
export function rounded(m: Moves, decimals = 1): Moves {
  const of = (id: Line) => m[id] ?? 0, x = (id: Line) => roundTo(of(id), decimals), kept = of('is.netIncome') - of('is.toNci');
  const is = addUp('is', (l) => x(l.id)), net = is.get('netIncome')!, owners = net - x('is.toNci');
  is.set('toCommon', owners + roundTo(of('is.toCommon') - kept, decimals));
  const cf = addUp('cf', (l) => (l.id === 'cf.netIncome' ? net : x(l.id)));
  const bs = addUp('bs', (l) => (l.id === 'bs.cash' ? cf.get('change')! : l.id === 'bs.retained' ? owners + roundTo(of('bs.retained') - kept, decimals) : x(l.id)));
  const out: Moves = {};
  for (const [part, lines] of [['is', is], ['cf', cf], ['bs', bs]] as const) for (const [field, v] of lines) if (tidy(v)) out[`${part}.${field}`] = tidy(v);
  return out;
}

// ------------------------------------------------------------------------------------------------ walks

export interface Words {
  /** Reasons for the lines where the reason is the lesson. Lines that end up not moving are dropped. */
  why?: Record<Line, Rich>;
  say: Rich;
}

/** An entry with its explanation. */
export function walkOf(e: Entry, words: Words): Walk {
  const { moves, taxable, rate } = settle(e), why: Record<Line, Rich> = {};
  for (const id of Object.keys(words.why ?? {})) if (!isLine(id)) throw new Error(`There is no line called "${id}"`);
  for (const id of Object.keys(moves)) {
    const reason = words.why?.[id] ?? (id === 'is.taxCurrent' ? taxReason(moves, taxable, rate) : usualReason(id, moves));
    if (!reason) throw new Error(`${lineInfo(id).name} moves and nobody says why`);
    why[id] = reason;
  }
  return { moves, why, tax: taxOf(moves), summary: summaryOf(moves), say: words.say };
}
const taxOf = (m: Moves): number => tidy((m['is.taxCurrent'] ?? 0) + (m['is.taxDeferred'] ?? 0));

function taxReason(m: Moves, taxable: number, rate: number): Rich {
  const what = near(taxable, m['is.preTax'] ?? 0, Math.abs(taxable)) ? 'Pre-tax income' : 'Taxable income';
  return `${what} is ${by(taxable)}, so at ${a(pct(rate))} rate the tax bill is ${by(m['is.taxCurrent'])}.`;
}

/** Several walks as one: the running total of a story told in stages. One walk alone keeps its own words. */
export function addWalks(...walks: Walk[]): Walk {
  if (walks.length === 1) return walks[0];
  const moves: Moves = {}, why: Record<Line, Rich> = {};
  for (const l of LINES) {
    const steps = walks.filter((w) => w.moves[l.id]), x = tidy(sum(steps.map((w) => w.moves[l.id])));
    if (x) moves[l.id] = x;
  }
  for (const id of Object.keys(moves)) {
    const steps = walks.filter((w) => w.moves[id]);
    const usual = lineInfo(id).total || id === 'bs.cash' || id === 'cf.netIncome';
    why[id] = usual ? usualReason(id, moves)! : steps.length === 1 ? steps[0].why[id] : `Step by step it goes ${steps.map((w) => signed(w.moves[id])).join(', then ')}, which makes ${signed(moves[id])}.`;
  }
  return { moves, why, tax: taxOf(moves), summary: summaryOf(moves), say: tell(moves) };
}

// ------------------------------------------------------------------------------------------------ the drill's view

export interface FlowOptions {
  /** 'movers' leaves blank every line that moves, plus the decoys. A list leaves blank exactly those lines. Left out: everything shown is blank. */
  ask?: Line[] | 'movers';
  /** How many lines that do not move to mix in. */
  decoys?: number;
  rng?: Rng;
  /** Lines people expect to move here and why they do not, from `EventKind.still`. They are the first choice for decoys. */
  still?: Record<Line, Rich>;
}

/** Totals that are always on the page, moving or not. */
const ALWAYS = new Set(['is.ebitda', 'is.ebit', 'is.preTax', 'is.netIncome', 'cf.cfo', 'cf.cfi', 'cf.cff', 'cf.change', 'bs.assets', 'bs.claims']);
/** Drills call the two balance sheet totals by these names. */
const SHORT: Record<Line, string> = { 'bs.assets': 'assets', 'bs.claims': 'claims' };
const LONG: Record<string, Line> = { assets: 'bs.assets', claims: 'bs.claims' };
/** The engine's name for a line of a drill. */
export const lineOf = (id: string): Line => LONG[id] ?? id;

/** Lines people mix up with one that moves. */
const MIXED_UP: Record<Line, Line[]> = {
  'is.revenue': ['bs.receivables', 'bs.deferredRevenue'], 'is.cogs': ['bs.inventory', 'bs.payables'], 'is.sga': ['bs.accrued', 'bs.prepaid'], 'is.rd': ['is.sga', 'bs.intangibles'],
  'is.stockComp': ['cf.stockIssued', 'is.sga'], 'is.depreciation': ['cf.capex', 'is.amortization'], 'is.amortization': ['is.depreciation', 'bs.goodwill'], 'is.writeDowns': ['cf.saleProceeds', 'is.depreciation'],
  'is.interestExpense': ['cf.debtRepaid', 'bs.debt'], 'is.interestIncome': ['is.revenue'], 'is.otherIncome': ['is.revenue'], 'is.taxDeferred': ['bs.taxesPayable'],
  'bs.receivables': ['bs.deferredRevenue', 'is.revenue'], 'bs.inventory': ['is.cogs', 'bs.payables'], 'bs.prepaid': ['is.sga', 'bs.accrued'], 'bs.ppe': ['is.depreciation', 'cf.capex'],
  'bs.rouAsset': ['bs.ppe', 'cf.debtIssued'], 'bs.intangibles': ['bs.goodwill', 'is.amortization'], 'bs.goodwill': ['bs.intangibles', 'is.amortization'], 'bs.investments': ['bs.goodwill', 'is.revenue'],
  'bs.payables': ['is.cogs', 'bs.accrued'], 'bs.accrued': ['bs.payables', 'is.sga'], 'bs.deferredRevenue': ['is.revenue', 'bs.receivables'], 'bs.debt': ['is.interestExpense', 'cf.debtRepaid'],
  'bs.leases': ['bs.debt', 'cf.debtRepaid'], 'bs.preferred': ['bs.debt', 'is.interestExpense'], 'bs.commonStock': ['cf.stockIssued', 'bs.debt'], 'cf.dividends': ['is.sga', 'cf.buybacks'],
  'cf.debtIssued': ['cf.stockIssued', 'is.interestExpense'], 'cf.saleProceeds': ['is.otherIncome', 'cf.capex'], 'cf.acquisitions': ['cf.capex', 'is.sga'],
};
const COMMON: Line[] = ['is.cogs', 'is.depreciation', 'is.interestExpense', 'cf.capex', 'cf.debtIssued', 'cf.dividends', 'bs.receivables', 'bs.inventory', 'bs.ppe', 'bs.payables', 'bs.debt', 'bs.commonStock'];

/** `shown` already holds every line that moves, so anything outside it stays put. */
function decoysFor(w: Walk, count: number, shown: Set<Line>, still: Record<Line, Rich>, rng?: Rng): Line[] {
  const free = (id: Line) => isLine(id) && !lineInfo(id).total && !shown.has(id);
  const pools = [Object.keys(still), Object.keys(w.moves).flatMap((id) => MIXED_UP[id] ?? []), COMMON].map((ids) => [...new Set(ids)].filter(free));
  return [...new Set(pools.flatMap((ids) => (rng ? rng.shuffle(ids) : ids)))].slice(0, count);
}

/** Lines that take their number from another statement. Net income leads the cash flow statement, and its last line is the change in cash. */
const CARRIED: Record<Line, [Line, 1 | -1][]> = { 'cf.netIncome': [['is.netIncome', 1]], 'bs.cash': [['cf.change', 1]], 'bs.retained': [['is.netIncome', 1], ['is.toNci', -1], ['cf.dividends', 1]] };
/** What a line on the page is made of, in lines that are on the page too. A total that is not shown stands for its own parts. */
function madeOf(id: Line, shown: (id: Line) => boolean, sign: 1 | -1 = 1): [Line, 1 | -1][] {
  const parts: [Line, 1 | -1][] = CARRIED[id] ?? partsOf(id).map((p) => [p.id, p.sign]);
  return parts.flatMap(([part, way]) => { const s = (sign * way) as 1 | -1; return shown(part) ? [[part, s] as [Line, 1 | -1]] : madeOf(part, shown, s); });
}

/** The walk as lines for the drill runner, in statement order: every line that moves, the totals, and any decoys. */
export function flowLines(w: Walk, o: FlowOptions = {}): FlowLine[] {
  const still = o.still ?? {}, named = Array.isArray(o.ask) ? o.ask.map(lineOf) : [];
  for (const id of named) lineInfo(id); // a name that does not exist is a mistake in the drill
  const m = w.moves, shared = (m['is.toCommon'] ?? 0) !== (m['is.netIncome'] ?? 0);
  const shown = new Set([...ALWAYS, ...named, ...Object.keys(m).filter((id) => !lineInfo(id).total || (id === 'is.grossProfit' && m['is.cogs']) || (id === 'is.toCommon' && shared))]);
  const decoys = new Set(decoysFor(w, o.decoys ?? 0, shown, still, o.rng));
  const blank = (id: Line) => (o.ask === undefined ? true : o.ask === 'movers' ? !!m[id] || decoys.has(id) : named.includes(id) || decoys.has(id));
  const there = (id: Line) => shown.has(id) || decoys.has(id);
  /** Left out where the page does not show all of it, as with preferred dividends. */
  const from = (id: Line) => { const parts = madeOf(id, there), adds = parts.reduce((a, [part, sign]) => a + sign * (m[part] ?? 0), 0); return parts.length && near(adds, m[id] ?? 0, 1) ? parts.map(([part, sign]): [string, 1 | -1] => [SHORT[part] ?? part, sign]) : undefined; };
  return LINES.filter((l) => there(l.id)).map((l) => ({
    id: SHORT[l.id] ?? l.id, part: l.part, label: l.name, answer: m[l.id] ?? 0, ask: blank(l.id), total: l.total || undefined,
    note: w.why[l.id] ?? still[l.id] ?? stillReason(l.id, m), from: from(l.id),
  }));
}
