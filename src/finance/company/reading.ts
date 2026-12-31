/** What to read off a set of years, past or projected: ratios, where a change in EBITDA came from, and what a careful reader would circle. */
import type { Rich } from '~/core/exercise';
import { list, say } from '~/core/fmt';
import { range } from '~/core/num';
import type { Year } from '../types';

const $ = (x: number): string => say(x, 'usdm', Math.abs(x) < 1 ? 2 : 1);
const pct = (x: number): string => say(x, 'pct');
const times = (x: number): string => say(x, 'x');

// ------------------------------------------------------------------------------------------------ ratios

/** Null means the ratio says nothing here: leverage when EBITDA is negative, coverage when there is no interest, growth with no year before. */
export interface Ratios {
  growth: number | null;
  grossMargin: number; sgaPct: number; rdPct: number; stockCompPct: number; ebitdaMargin: number; ebitMargin: number; netMargin: number;
  capexPct: number; depPct: number;
  /** Tax, current and deferred, as a share of pre-tax income. */
  taxRate: number | null;
  /** Year-end balances against a day's sales (receivables) or a day's cost of goods (inventory and payables). */
  dso: number; dio: number | null; dpo: number | null;
  /** Days from paying for goods to being paid for them. */
  cashCycle: number | null;
  prepaidPct: number; accruedPct: number; deferredRevenuePct: number;
  /** What everyday business ties up: no cash and no debt. */
  workingCapital: number; workingCapitalPct: number;
  /** EBIT before write-downs, less 25% tax, on debt plus equity less cash. On the average of the two year ends when the year before is given, like the two below. */
  returnOnCapital: number | null;
  returnOnEquity: number | null;
  returnOnAssets: number | null;
  /** Term debt and the revolver. */
  debt: number; netDebt: number;
  debtToEbitda: number | null; netDebtToEbitda: number | null;
  /** Debt as a share of debt plus equity, at book value. */
  debtToCapital: number | null;
  ebitdaCover: number | null; ebitCover: number | null;
  /** EBITDA less capital spending, against interest. */
  cashCover: number | null;
  /** Cash from operations less capital spending. */
  freeCashFlow: number;
}

/** Margins, days, returns, leverage and coverage for one year. */
export function ratiosOf(year: Year, before?: Year | null): Ratios {
  const { is, bs, cf } = year, of = (x: number): number => (is.revenue ? x / is.revenue : 0), over = (a: number, b: number): number | null => (b > 1e-9 ? a / b : null);
  const mid = (f: (y: Year) => number): number => (before ? (f(before) + f(year)) / 2 : f(year));
  const debt = bs.debt + bs.revolver, workingCapital = bs.receivables + bs.inventory + bs.prepaid - bs.payables - bs.accrued - bs.deferredRevenue;
  const dso = of(bs.receivables) * 365, dio = over(bs.inventory * 365, is.cogs), dpo = over(bs.payables * 365, is.cogs);
  return {
    growth: before?.is.revenue ? is.revenue / before.is.revenue - 1 : null,
    grossMargin: of(is.grossProfit), sgaPct: of(is.sga), rdPct: of(is.rd), stockCompPct: of(is.stockComp), ebitdaMargin: of(is.ebitda), ebitMargin: of(is.ebit), netMargin: of(is.netIncome),
    capexPct: of(-cf.capex), depPct: of(is.depreciation), taxRate: over(is.taxCurrent + is.taxDeferred, is.preTax),
    dso, dio, dpo, cashCycle: dio == null || dpo == null ? null : dso + dio - dpo,
    prepaidPct: of(bs.prepaid), accruedPct: of(bs.accrued), deferredRevenuePct: of(bs.deferredRevenue), workingCapital, workingCapitalPct: of(workingCapital),
    returnOnCapital: over((is.ebit + is.writeDowns) * 0.75, mid((y) => y.bs.debt + y.bs.revolver + y.bs.equity - y.bs.cash)),
    returnOnEquity: over(is.toCommon, mid((y) => y.bs.commonStock + y.bs.retained)), returnOnAssets: over(is.netIncome, mid((y) => y.bs.assets)),
    debt, netDebt: debt - bs.cash, debtToEbitda: over(debt, is.ebitda), netDebtToEbitda: over(debt - bs.cash, is.ebitda), debtToCapital: bs.equity > 0 ? over(debt, debt + bs.equity) : null,
    ebitdaCover: over(is.ebitda, is.interestExpense), ebitCover: over(is.ebit, is.interestExpense), cashCover: over(is.ebitda + cf.capex, is.interestExpense), freeCashFlow: cf.cfo + cf.capex,
  };
}

// ------------------------------------------------------------------------------------------------ EBITDA from one year to another

export interface EbitdaStep { id: 'growth' | 'price' | 'gross' | 'sga' | 'rd' | 'stockComp'; label: string; amount: number; say: Rich }
export interface EbitdaBridge { from: number; to: number; /** They add up to the change, exactly. */ steps: EbitdaStep[] }

/**
 * Where a change in EBITDA came from. Growth is worth the old margin on the new sales. Everything after that is a margin that moved, on this year's sales.
 * Give `price`, the average price rise as a fraction, to split growth into volume and price: a price rise costs nothing to deliver, so all of it reaches EBITDA.
 */
export function bridgeEbitda(from: Year, to: Year, price = 0): EbitdaBridge {
  const a = from.is, b = to.is, was = (x: number): number => x / a.revenue, volume = b.revenue / (1 + price), extra = b.revenue - volume, grown = volume - a.revenue;
  const cost = (id: 'sga' | 'rd' | 'stockComp', label: string): EbitdaStep => {
    const amount = was(a[id]) * volume - b[id];
    return { id, label, amount, say: `${label} went from ${pct(was(a[id]))} of revenue to ${pct(b[id] / b.revenue)}, which ${amount < 0 ? 'costs' : 'saves'} ${$(Math.abs(amount))}${price ? ' once the price change is set aside' : ''}.` };
  };
  const gross = b.grossProfit - extra - was(a.grossProfit) * volume, way = (x: number, up: string, down: string): string => (x < 0 ? down : up);
  const steps: EbitdaStep[] = [
    { id: 'growth', label: price ? 'Volume' : 'Growth', amount: grown * was(a.ebitda), say: `${price ? 'At the old prices, revenue' : 'Revenue'} ${way(grown, 'grew', 'fell')} by ${$(Math.abs(grown))}. At the old margin of ${pct(was(a.ebitda))} that is worth ${$(grown * was(a.ebitda))}.` },
    { id: 'price', label: 'Price', amount: extra, say: `Prices went ${way(price, 'up', 'down')} by ${pct(Math.abs(price))}. The goods cost the same as before, so all ${$(Math.abs(extra))} reaches EBITDA.` },
    { id: 'gross', label: price ? 'Cost of goods' : 'Gross margin', amount: gross, say: price ? `At the old prices, cost of goods took a ${way(gross, 'smaller', 'larger')} share of revenue, which ${way(gross, 'saves', 'costs')} ${$(Math.abs(gross))}.` : `Gross margin went from ${pct(was(a.grossProfit))} to ${pct(b.grossProfit / b.revenue)}, which ${way(gross, 'adds', 'costs')} ${$(Math.abs(gross))}.` },
    cost('sga', 'SG&A'), cost('rd', 'R&D'), cost('stockComp', 'Stock-based compensation'),
  ];
  return { from: a.ebitda, to: b.ebitda, steps: steps.filter((s) => s.id === 'growth' || Math.abs(s.amount) > 1e-9) };
}

// ------------------------------------------------------------------------------------------------ warnings

export type WarningId = 'cash' | 'revolver' | 'leverage' | 'coverage' | 'losses' | 'equity' | 'shrinking' | 'margin' | 'collecting' | 'goods' | 'uses-cash' | 'payout' | 'wearing-out' | 'one-time' | 'hopeful';
export interface Warning { id: WarningId; /** The year it is about, or the last one of several. */ year: string; say: Rich }

/**
 * What a careful reader would circle in a run of years, the most serious first and each thing at most once.
 * Give the history and the forecast together (projected years end in "E"), and it also says when the plan is rosier than anything that has happened yet.
 */
export function warningsOf(years: readonly Year[]): Warning[] {
  const n = years.length, end = n - 1, r = years.map((y, i) => ratiosOf(y, years[i - 1])), out: Warning[] = [];
  if (!n) return out;
  const at = (i: number): string => years[i].label, add = (id: WarningId, i: number, words: Rich): void => { out.push({ id, year: at(i), say: words }); };
  /** The year where something is worst, among those bad enough to mention. `size` gives null where it is not. */
  const worst = (size: (i: number) => number | null): number | null => range(n).reduce<number | null>((a, i) => { const s = size(i); return s != null && (a == null || s > size(a)!) ? i : a; }, null);
  /** How many years in a row, ending with year i. */
  const run = (test: (i: number) => boolean, i = end): number => { let k = 0; while (i - k >= 0 && test(i - k)) k++; return k; };
  const rise = (of: (x: Ratios) => number | null, i: number, by: number): number | null => { const a = i > 0 ? of(r[i - 1]) : null, b = of(r[i]); return a != null && b != null && b - a > by ? b - a : null; };

  const dry = years.findIndex((y) => y.bs.cash < -1e-6);
  if (dry >= 0) add('cash', dry, `Cash runs out in ${at(dry)}. The year ends ${$(-years[dry].bs.cash)} short, so that much more has to be raised or saved.`);

  const longer = run((i) => i > 0 && years[i].bs.revolver > years[i - 1].bs.revolver + 1e-6);
  if (longer >= 2) add('revolver', end, `The revolver goes up ${longer} years in a row, to ${$(years[end].bs.revolver)} in ${at(end)}. A revolver is meant for gaps that close, and this one is not closing.`);

  const broke = years.findIndex((y, i) => y.is.ebitda <= 0 && r[i].debt > 0), owing = worst((i) => ((r[i].debtToEbitda ?? 0) > 5 ? r[i].debtToEbitda : null));
  if (broke >= 0) add('leverage', broke, `EBITDA is ${$(years[broke].is.ebitda)} in ${at(broke)}, so nothing the business earns can go to the lenders. It owes them ${$(r[broke].debt)}.`);
  else if (owing != null) add('leverage', owing, `Debt is ${times(r[owing].debtToEbitda!)} EBITDA in ${at(owing)}. That leaves little room for a bad year.`);

  const thin = worst((i) => (r[i].ebitCover != null && r[i].ebitCover! < 1.5 ? -r[i].ebitCover! : null));
  if (thin != null) add('coverage', thin, years[thin].is.ebit <= 0 ? `EBIT is ${$(years[thin].is.ebit)} in ${at(thin)}, so none of the ${$(years[thin].is.interestExpense)} of interest is covered by profit.` : `EBIT covers interest only ${say(r[thin].ebitCover!, 'num')} times in ${at(thin)}.`);

  const lost = range(n).filter((i) => years[i].is.netIncome < -1e-6);
  if (lost.length) add('losses', lost[lost.length - 1], `It loses money in ${list(lost.map(at))}.`);

  if (years[end].bs.equity < 0) add('equity', end, `At the end of ${at(end)} it owes ${$(-years[end].bs.equity)} more than its assets are carried at, so book equity is negative.`);

  const fell = (i: number): boolean => i > 0 && r[i].growth! < 0, down = worst((i) => (run(fell, i) >= 2 ? run(fell, i) : null));
  if (down != null) add('shrinking', down, `Revenue falls ${run(fell, down)} years in a row, from ${$(years[down - run(fell, down)].is.revenue)} to ${$(years[down].is.revenue)}.`);

  const squeezed = worst((i) => (i > 0 && r[i - 1].ebitdaMargin - r[i].ebitdaMargin > 0.02 ? r[i - 1].ebitdaMargin - r[i].ebitdaMargin : null));
  if (squeezed != null) add('margin', squeezed, `EBITDA margin falls from ${pct(r[squeezed - 1].ebitdaMargin)} to ${pct(r[squeezed].ebitdaMargin)} in ${at(squeezed)}. Find out how much of that comes back.`);

  const slow = worst((i) => rise((x) => x.dso, i, 7));
  if (slow != null) add('collecting', slow, `Customers take ${say(r[slow].dso, 'days')} to pay in ${at(slow)}, up from ${say(r[slow - 1].dso, 'days')}. The difference ties up ${$(((r[slow].dso - r[slow - 1].dso) * years[slow].is.revenue) / 365)}.`);

  const piled = worst((i) => (years[i].bs.inventory > 0.02 * years[i].is.revenue ? rise((x) => x.dio, i, 12) : null));
  if (piled != null) add('goods', piled, `Goods sit for ${say(r[piled].dio!, 'days')} before they sell in ${at(piled)}, up from ${say(r[piled - 1].dio!, 'days')}. Some of them may never sell at full price.`);

  const uses = run((i) => years[i].is.netIncome > 0 && r[i].freeCashFlow < 0);
  if (uses >= 2) add('uses-cash', end, `It reports a profit and still uses cash ${uses} years in a row. In ${at(end)}, net income is ${$(years[end].is.netIncome)} and cash after capital spending is ${$(r[end].freeCashFlow)}.`);

  const given = (i: number): number => -years[i].cf.dividends - years[i].cf.buybacks;
  const borrowed = worst((i) => (i > 0 && r[i].debt > r[i - 1].debt + 1e-6 && given(i) > Math.max(1e-6, r[i].freeCashFlow) ? given(i) : null));
  if (borrowed != null) add('payout', borrowed, `It pays its owners ${$(given(borrowed))} in ${at(borrowed)}, more than the business brings in, and debt goes up by ${$(r[borrowed].debt - r[borrowed - 1].debt)}. Part of that payment is borrowed.`);

  const worn = run((i) => -years[i].cf.capex < 0.8 * years[i].is.depreciation);
  if (worn >= 3) add('wearing-out', end, `Capital spending has been well below depreciation for ${worn} years, and is ${pct(-years[end].cf.capex / years[end].is.depreciation)} of it in ${at(end)}. Equipment is wearing out faster than it is replaced.`);

  const odd = worst((i) => { const s = Math.abs(years[i].cf.gains) + years[i].is.writeDowns; return s > 0.1 * Math.abs(years[i].is.ebitda) ? s : null; });
  if (odd != null) add('one-time', odd, years[odd].is.writeDowns > Math.abs(years[odd].cf.gains) ? `${at(odd)} includes ${$(years[odd].is.writeDowns)} of write-downs. They cost no cash, so look at the year without them.` : `${at(odd)} includes a one-time ${years[odd].cf.gains < 0 ? 'gain' : 'loss'} of ${$(Math.abs(years[odd].cf.gains))}. Take it out before you use the year.`);

  const plan = years.findIndex((y) => /E$/.test(y.label));
  if (plan > 1) {
    const top = (of: (i: number) => number, is: number[]): number => is.reduce((a, i) => (of(i) > of(a) ? i : a)), margin = (i: number): number => r[i].ebitdaMargin, growth = (i: number): number => r[i].growth!;
    const m = top(margin, range(n - plan, plan)), m0 = top(margin, range(plan)), g = top(growth, range(n - plan, plan)), g0 = top(growth, range(plan - 1, 1));
    if (margin(m) > margin(m0) + 0.01) add('hopeful', m, `The plan has the EBITDA margin reaching ${pct(margin(m))} in ${at(m)}. The best year so far was ${at(m0)}, at ${pct(margin(m0))}.`);
    else if (growth(g) > growth(g0) + 0.01) add('hopeful', g, `The plan has revenue growing ${pct(growth(g))} in ${at(g)}. The best year so far was ${at(g0)}, at ${pct(growth(g0))}.`);
  }
  return out;
}
