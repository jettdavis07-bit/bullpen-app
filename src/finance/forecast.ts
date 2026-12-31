/**
 * The years ahead, worked out from the last one: three statements that tie, driven by growth, margins and days, with a revolver
 * that fills any hole in the cash and is paid back when there is cash to spare. What to read off the result is in `company/reading.ts`,
 * and comes out of here too: `ratiosOf`, `bridgeEbitda`, `warningsOf`.
 */
import type { Rich } from '~/core/exercise';
import { say } from '~/core/fmt';
import { roundTo } from '~/core/num';
import { totalBs, totalCf, totalIs } from './statements';
import { roll, type RollId } from './tieout';
import type { Drivers, Year } from './types';

export { bridgeEbitda, ratiosOf, warningsOf } from './company/reading';
export type { EbitdaBridge, EbitdaStep, Ratios, Warning, WarningId } from './company/reading';

/** The drivers of one year: each a single number. */
export type YearDrivers = { [K in keyof Drivers]: number };
/** Picks out one projected year, counting from 0. A list that runs short carries on with its last value. */
export function driversIn(d: Drivers, year: number): YearDrivers {
  const at = (x: number | number[]): number => (Array.isArray(x) ? x[Math.min(year, x.length - 1)] ?? 0 : x);
  return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, at(v)])) as YearDrivers;
}

/** What comes or goes with a business that is bought or sold, at the value it is carried at. Cash and debt stay with the seller. */
export interface Parcel {
  /** Cash paid or received. When buying, whatever the price does not find in the other assets is goodwill, so pay at least what the parts below come to. */
  price: number;
  /** What it adds to this year's sales, or takes away from them. */
  revenue?: number;
  receivables?: number; inventory?: number; prepaid?: number; ppe?: number; intangibles?: number;
  payables?: number; accrued?: number; deferredRevenue?: number;
  /** For a sale: the goodwill that leaves with it. */
  goodwill?: number;
}

/** What happens in a year that growth, margins and days do not describe. */
export interface Extra {
  /** A cost that will not come back, inside SG&A: a settlement, severance, a failed computer system. */
  oneOffCost?: number;
  /**
   * A loss on goods for sale is part of the cost of goods sold, so EBITDA falls with it. The others have a line of their own below EBITDA.
   * For tax, goodwill is never deducted, equipment and intangible assets are deducted later, and inventory is deducted now.
   */
  wroteDown?: { goodwill?: number; intangibles?: number; ppe?: number; inventory?: number };
  bought?: Parcel;
  sold?: Parcel;
  /** Term debt, on top of anything scheduled. */
  borrowed?: number;
  repaid?: number;
  /** Cash raised by issuing shares, and cash spent buying them back. */
  sharesSold?: number;
  sharesBought?: number;
  specialDividend?: number;
  /** Leases signed, less what has run off. */
  newLeases?: number;
  /** The share of this year's tax that can be put off, mostly because equipment is deducted faster than it is depreciated. */
  taxPutOff?: number;
}

export interface YearOptions {
  /** Interest on what was owed when the year opened (the default), or on the average over the year. The average depends on itself, so it is solved by going round until it settles. */
  interest?: 'opening' | 'average';
  /** Scheduled repayment of term debt. */
  repay?: number;
  /** The most the revolver can lend. Once it is full, cash falls below the minimum, and `warningsOf` says so when it runs out. */
  revolverLimit?: number;
  /** The same as the other debt unless given. */
  revolverRate?: number;
  extra?: Extra;
  label?: string;
  /** Rounds every line, so that a printed page adds up exactly. Totals are added up from the rounded lines. */
  decimals?: number;
}

/** Past losses can cover at most this share of a later year's taxable income, under US federal law. */
export const LOSS_LIMIT = 0.8;

/** "2026" is followed by "2027E", and "2027E" by "2028E". */
function nextLabel(label: string): string {
  const m = /(\d+)\D*$/.exec(label);
  return m ? `${label.slice(0, m.index)}${String(+m[1] + 1).padStart(m[1].length, '0')}${m[1].length === 4 ? 'E' : ''}` : `${label} + 1`;
}

const NOTHING = { price: 0, revenue: 0, receivables: 0, inventory: 0, prepaid: 0, ppe: 0, intangibles: 0, goodwill: 0, payables: 0, accrued: 0, deferredRevenue: 0 };
type Whole = typeof NOTHING;
const net = (p: Whole): number => p.receivables + p.inventory + p.prepaid + p.ppe + p.intangibles - p.payables - p.accrued - p.deferredRevenue;

/** One year on from `prev`. Everything `forecast` does, for a single year with plain numbers. */
export function nextYear(prev: Year, d: YearDrivers, o: YearOptions = {}): Year {
  const r = o.decimals == null ? (v: number): number => v : (v: number): number => roundTo(v, o.decimals);
  // What is new is rounded. What is carried over from last year keeps whatever it had, or the page would stop tying; only binary noise comes off.
  const carry = o.decimals == null ? r : (v: number): number => roundTo(v, 10);
  const parcel = (p?: Parcel): Whole => (p ? (Object.fromEntries(Object.entries({ ...NOTHING, ...p }).map(([k, v]) => [k, r(v)])) as Whole) : NOTHING);
  const x = o.extra ?? {}, b0 = prev.bs, buy = parcel(x.bought), sell = parcel(x.sold), given = (v?: number): number => r(v ?? 0);
  // Nothing can be written down past zero.
  const lost = (loss: number | undefined, held: number): number => Math.min(given(loss), Math.max(0, held)), goodwillHeld = b0.goodwill + buy.price - net(buy) - sell.goodwill;
  const goodwillLoss = lost(x.wroteDown?.goodwill, goodwillHeld), ppeLoss = lost(x.wroteDown?.ppe, b0.ppe + buy.ppe - sell.ppe), intangiblesLoss = lost(x.wroteDown?.intangibles, b0.intangibles + buy.intangibles - sell.intangibles), lateLoss = ppeLoss + intangiblesLoss, stockLoss = given(x.wroteDown?.inventory);

  // Down to EBIT, nothing depends on how the company is financed. The days of inventory and payables go by the goods that were sold, without what was written off.
  const revenue = r(prev.is.revenue * (1 + d.growth) + buy.revenue - sell.revenue), goodsSold = r(revenue * (1 - d.grossMargin)), cogs = goodsSold + stockLoss;
  const sga = r(revenue * d.sgaPct + (x.oneOffCost ?? 0)), rd = r(revenue * d.rdPct), stockComp = r(revenue * d.stockCompPct), capex = r(revenue * d.capexPct);
  // Nothing can be worn down past zero.
  const ppeBefore = b0.ppe + capex + buy.ppe - sell.ppe - ppeLoss, depreciation = Math.min(r(revenue * d.depPct), ppeBefore);
  const intangiblesBefore = b0.intangibles + buy.intangibles - sell.intangibles - intangiblesLoss, amortization = Math.min(r(d.amortization), intangiblesBefore);
  const writeDowns = goodwillLoss + lateLoss, gain = sell.price - net(sell) - sell.goodwill;
  const ebit = revenue - cogs - sga - rd - stockComp - depreciation - amortization - writeDowns;

  const work = {
    receivables: r((revenue * d.dso) / 365), inventory: r((goodsSold * d.dio) / 365), prepaid: r(revenue * d.prepaidPct),
    payables: r((goodsSold * d.dpo) / 365), accrued: r(revenue * d.accruedPct), deferredRevenue: r(revenue * d.deferredRevenuePct),
  };
  // Working capital that arrives or leaves with a whole business is part of its price, so it stays out of operations. Goods that were written off are a cost that used no cash, and the change in inventory adds them back.
  const grew = (k: keyof typeof work): number => work[k] - b0[k] - buy[k] + sell[k];
  const flows = { receivables: -grew('receivables'), inventory: -grew('inventory'), prepaid: -grew('prepaid'), payables: grew('payables'), accrued: grew('accrued'), deferredRevenue: grew('deferredRevenue') };

  const borrowed = given(x.borrowed), repaid = Math.min(given(o.repay) + given(x.repaid), b0.debt + borrowed), debt = carry(b0.debt + borrowed - repaid), stockIssued = given(x.sharesSold), buybacks = given(x.sharesBought);
  const beforeProfit = b0.cash + depreciation + amortization + stockComp + writeDowns - gain + flows.receivables + flows.inventory + flows.prepaid + flows.payables + flows.accrued + flows.deferredRevenue
    - capex - buy.price + sell.price + borrowed - repaid + stockIssued - buybacks;

  // What the drivers do not set carries on from last year: income a stake pays in cash, the outside owners' share, and preferred dividends.
  const otherIncome = r((b0.investments ? Math.max(0, prev.is.otherIncome + prev.cf.gains) : 0) + gain), toNci = r(prev.is.revenue ? (prev.is.toNci * revenue) / prev.is.revenue : 0);
  const preferredDividend = b0.preferred ? carry(prev.is.netIncome - prev.is.toNci - prev.is.toCommon) : 0, minCash = r(d.minCash), room = Math.max(0, r(o.revolverLimit ?? Infinity) - b0.revolver);

  /** Everything below EBIT, once the interest is known. */
  const settle = (interestExpense: number, interestIncome: number) => {
    const preTax = ebit - interestExpense + interestIncome + otherIncome, bill = r(d.taxRate * (preTax + goodwillLoss + lateLoss)), later = r(d.taxRate * lateLoss);
    // A loss is not taxed. What it will save is kept as a deferred tax asset and used against later profits.
    const kept = Math.max(0, -bill), used = bill > 0 ? r(Math.min(b0.dta, LOSS_LIMIT * bill)) : 0, putOff = bill > 0 ? r((bill - used) * (x.taxPutOff ?? 0)) : 0;
    const taxCurrent = Math.max(0, bill) - used - putOff, taxDeferred = used + putOff - kept - later, offDtl = Math.min(later, b0.dtl + putOff);
    const netIncome = preTax - taxCurrent - taxDeferred, common = netIncome - toNci - preferredDividend, dividends = r(Math.max(0, common) * d.dividendPct) + preferredDividend + given(x.specialDividend);
    const before = beforeProfit + netIncome + taxDeferred - dividends, short = minCash - before, draw = carry(short > 0 ? Math.min(short, room) : -Math.min(-short, b0.revolver));
    return { interestExpense, interestIncome, taxCurrent, taxDeferred, netIncome, dividends, draw, cash: carry(before + draw), dtl: carry(b0.dtl + putOff - offDtl), dta: carry(b0.dta - used + kept + later - offDtl) };
  };
  const rate = d.interestRate, lineRate = o.revolverRate ?? rate;
  let cost = b0.debt * rate + b0.revolver * lineRate, earned = Math.max(0, b0.cash) * d.cashRate;
  if (o.interest === 'average') {
    // Each round moves the answer by a few percent of the last move, so this settles in about ten.
    for (let i = 0; i < 100; i++) {
      const s = settle(cost, earned), cost2 = ((b0.debt + debt) / 2) * rate + (b0.revolver + s.draw / 2) * lineRate, earned2 = Math.max(0, (b0.cash + s.cash) / 2) * d.cashRate;
      const moved = Math.abs(cost2 - cost) + Math.abs(earned2 - earned);
      cost = cost2; earned = earned2;
      if (moved < 1e-12) break;
    }
  }
  const s = settle(r(cost), r(earned));

  return {
    label: o.label ?? nextLabel(prev.label),
    is: totalIs({ revenue, cogs, sga, rd, stockComp, depreciation, amortization, writeDowns, interestExpense: s.interestExpense, interestIncome: s.interestIncome, otherIncome, taxCurrent: s.taxCurrent, taxDeferred: s.taxDeferred, toNci }, preferredDividend),
    bs: totalBs({
      ...work, cash: s.cash, ppe: carry(ppeBefore - depreciation), rouAsset: carry(b0.rouAsset + given(x.newLeases)), intangibles: carry(intangiblesBefore - amortization),
      goodwill: carry(goodwillHeld - goodwillLoss), investments: b0.investments, dta: s.dta,
      taxesPayable: b0.taxesPayable, revolver: carry(b0.revolver + s.draw), debt, leases: carry(b0.leases + given(x.newLeases)), dtl: s.dtl,
      preferred: b0.preferred, commonStock: carry(b0.commonStock + stockComp + stockIssued - buybacks), retained: carry(b0.retained + s.netIncome - toNci - s.dividends), nci: carry(b0.nci + toNci),
    }),
    cf: totalCf({
      netIncome: s.netIncome, da: depreciation + amortization, stockComp, writeDowns, deferredTax: s.taxDeferred, gains: -gain, ...flows,
      capex: -capex, acquisitions: -buy.price, saleProceeds: sell.price,
      debtIssued: borrowed + Math.max(0, s.draw), debtRepaid: -(repaid + Math.max(0, -s.draw)), stockIssued, buybacks: -buybacks, dividends: -s.dividends,
    }),
  };
}

export interface ForecastOptions extends Pick<YearOptions, 'interest' | 'revolverLimit' | 'revolverRate' | 'decimals'> {
  /** Scheduled repayments of term debt, a year at a time. One number means the same every year; a list that runs short stops. */
  repay?: number | number[];
  /** What else happens, by year: `[undefined, { bought: { price: 40 } }]` is a purchase in the second year. */
  extras?: (Extra | undefined)[];
  labels?: string[];
}

/** Rolls the company forward. The year passed in is left alone, and the first one returned is the year after it. */
export function forecast(last: Year, drivers: Drivers, years: number, o: ForecastOptions = {}): Year[] {
  const { repay = 0, extras = [], labels = [], ...same } = o, out: Year[] = [];
  for (let i = 0; i < years; i++) out.push(nextYear(out[i - 1] ?? last, driversIn(drivers, i), { ...same, repay: typeof repay === 'number' ? repay : repay[i], extra: extras[i], label: labels[i] }));
  return out;
}

// ------------------------------------------------------------------------------------------------ checks

export type CheckId = 'balance' | 'cash' | 'retained' | 'debt' | 'ppe';
export interface Check {
  id: CheckId;
  /** What the row is called on a page of checks. */
  name: string;
  /** What is left over in each year, in the order given: zero when it ties, plus when the balance sheet is too high. Null for the first year when the check needs the year before. */
  gaps: (number | null)[];
  /** The largest gap, with its sign. */
  worst: number;
  ok: boolean;
  say: Rich;
}

/** What each check is called, what it says when it ties, and how it goes wrong. */
const CHECKS: Record<CheckId, [name: string, ties: string, off: (amount: string, way: string, year: string) => string, roll?: RollId]> = {
  balance: ['Balance sheet', 'Assets equal liabilities and equity', (a, way, y) => `In ${y}, assets are ${a} ${way} than liabilities and equity.`],
  cash: ['Cash', 'Cash moves by the total of the cash flow statement', (a, way, y) => `Cash in ${y} is ${a} ${way} than the cash flow statement makes it.`, 'cash'],
  retained: ['Retained earnings', 'Retained earnings move by net income less dividends', (a, way, y) => `Retained earnings in ${y} are ${a} ${way} than net income less dividends makes them.`, 'retained'],
  debt: ['Debt', 'Debt moves by what was borrowed and repaid', (a, way, y) => `Debt in ${y} is ${a} ${way} than the borrowing and repayments make it.`, 'debt'],
  ppe: ['PP&E', 'PP&E moves by capital spending less depreciation', (a, way, y) => `PP&E in ${y} is ${a} ${way} than capital spending less depreciation makes it.`, 'ppe'],
};

/** The page of checks at the bottom of a model: does it balance, and does each balance follow from the year before? `within` is what counts as rounding. */
export function checks(years: readonly Year[], within = 0.001): Check[] {
  return (Object.entries(CHECKS) as [CheckId, (typeof CHECKS)[CheckId]][]).map(([id, [name, ties, off, rollId]]) => {
    const gaps = years.map((y, i) => (!rollId ? y.bs.assets - y.bs.claims : i ? roll(rollId, years[i - 1], y).gap : null));
    // A gap that is not a number is the worst there is.
    const size = (g: number | null): number => (g == null ? 0 : Number.isNaN(g) ? Infinity : Math.abs(g)), at = gaps.reduce<number>((a, g, i) => (size(g) > size(gaps[a]) ? i : a), 0);
    const worst = gaps[at] ?? 0, ok = size(worst) <= within, year = years[at]?.label ?? '';
    return { id, name, gaps, worst, ok, say: ok ? `${ties}${years.length > 1 ? ' in every year' : ''}.` : Number.isFinite(worst) ? off(say(Math.abs(worst), 'usdm', Math.abs(worst) < 1 ? 3 : 1), worst > 0 ? 'higher' : 'lower', year) : `${name} in ${year} cannot be checked, because a number is missing.` };
  });
}
