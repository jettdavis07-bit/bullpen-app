/** The day of the deal: what has to be paid for, where the money comes from, and what is left for the sponsor to put in. */
import { sum } from '~/core/num';
import { allFinite, need } from '../tvm';
import { amountOf, isSenior } from './debt';
import { onlyNumbers, taxRates } from './sound';
import { inYear, type ByYear, type LboInput, type MoneyLine, type Opening, type Tranche } from './types';

/** Every number in an amount that can change by year. */
const each = (x: ByYear | undefined): readonly number[] => (x === undefined ? [] : [x].flat());

/** Stops with a plain sentence when the inputs cannot describe a deal. A deal that is only bad, such as one with too much debt, still runs. */
export function check(input: LboInput): void {
  const { price, debt = [], plan = {}, exit = {}, addOns = [], recap, management } = input, year = exit.year ?? 5;
  onlyNumbers(input);
  need(allFinite(input.revenue, input.ebitda) && input.revenue > 0 && input.ebitda > 0, 'A buyout needs a business with revenue and EBITDA above zero.');
  need(input.ebitda <= input.revenue && each(plan.margin).every((x) => x <= 1), 'EBITDA is what is left of revenue, so it cannot be more than that.');
  if (typeof price === 'number') need(allFinite(price) && price > 0, 'The price has to be above zero times EBITDA.');
  else {
    need(allFinite(price.share, price.premium, price.shares, price.debt, price.cash) && price.share > 0 && price.premium > -1 && price.shares > 0 && price.debt >= 0 && price.cash >= 0, 'A listed target needs a share price, a number of shares, and debt and cash of zero or more.');
    need(entryMultiple(input) > 0, 'The target holds as much cash as it costs, or more, so there is no business to put a price on.');
  }
  need([input.minCash ?? 0, input.dealFees ?? 0, input.rollover ?? 0, exit.fees ?? 0].every((x) => Number.isFinite(x) && x >= 0), 'Minimum cash, fees and rollover have to be zero or more.');
  need((input.dealFees ?? 0) < 1 && (exit.fees ?? 0) < 1, 'Fees have to be less than the price itself.');
  need(Number.isInteger(year) && year >= 1 && year <= 30, 'The exit has to be at the end of a year, from 1 to 30.');
  need(Number.isInteger(plan.years ?? 1) && (plan.years ?? 1) >= 1 && (plan.years ?? 1) <= 30, 'A plan can run from 1 to 30 years.');
  need(exit.multiple === undefined || (Number.isFinite(exit.multiple) && exit.multiple >= 0), 'The exit multiple cannot be below zero.');
  need(each(plan.growth).every((x) => x > -1), 'Revenue cannot shrink by 100% or more in a year.');
  need([plan.capex, plan.depreciation, plan.managementFee].flatMap(each).every((x) => x >= 0), 'Capital spending, depreciation and the sponsor’s yearly fee have to be zero or more.');
  need((plan.sweep ?? 1) >= 0 && (plan.sweep ?? 1) <= 1, 'The part of the spare cash that lenders get has to be between 0% and 100%.');
  need(new Set([...debt, ...(recap ? [recap.loan] : [])].map((t) => t.id)).size === debt.length + (recap ? 1 : 0), 'Every loan needs an id of its own.');
  need(debt.filter((t) => t.kind === 'revolver').length <= 1, 'One revolver is enough.');
  for (const t of debt) {
    need(allFinite(amountOf(t, input.ebitda)) && amountOf(t, input.ebitda) >= 0, 'A loan cannot be for less than zero.');
    if (t.kind === 'revolver') need((t.limit ?? -1) >= 0 && amountOf(t, input.ebitda) <= t.limit! + 1e-9, 'A revolver needs a limit, and cannot lend more than that.');
  }
  for (const t of [...debt, ...(recap ? [recap.loan] : [])]) {
    need((t.term ?? 7) > 0 && (t.discount ?? 0) < 1, 'A loan needs a term above zero, and a discount below 100%.');
    need([typeof t.rate === 'number' ? t.rate : t.rate.spread, t.pik ?? 0, t.discount ?? 0, t.fee ?? 0, t.unusedFee ?? 0, ...each(t.repay), ...(t.call ?? [])].every((x) => x >= 0), 'Interest, fees and repayments cannot be below zero.');
  }
  need((management?.options?.share ?? 0) >= 0 && (management?.options?.strike ?? 1) >= 0 && (management?.ratchet ?? []).every((r) => r.above >= 0 && r.share >= 0 && r.share <= 1), 'Options and ratchets need a share between 0% and 100%, and a strike or a multiple of zero or more.');
  need(debt.every((t) => (t.warrants ?? 0) >= 0), 'Warrants have to be for 0% of the equity or more.');
  need(sum(debt.map((t) => t.warrants ?? 0)) + (management?.options?.share ?? 0) < 1, 'Warrants and options together have to leave something for the owners.');
  for (const a of addOns) {
    need(Number.isInteger(a.year) && a.year >= 1 && a.ebitda > 0 && a.multiple > 0, 'An add-on needs a year, EBITDA and a multiple above zero.');
    need((a.revenue ?? 0) >= 0 && (a.fees ?? 0) >= 0 && (a.borrow?.turns ?? 0) >= 0, 'An add-on cannot have revenue, fees or debt below zero.');
    need(!a.borrow || debt.some((t) => t.id === a.borrow!.loan && t.kind !== 'revolver'), 'An add-on can borrow by adding to one of the loans in the deal. The revolver is drawn without asking.');
  }
  need(!recap || (Number.isInteger(recap.year) && recap.year >= 1 && recap.leverage > 0 && recap.loan.kind !== 'revolver'), 'A recap needs a year, a loan that is not a revolver, and debt above zero times EBITDA.');
  need(!plan.intangibles || (plan.intangibles.amount >= 0 && plan.intangibles.years > 0), 'Intangibles need a life above zero years.');
  need((input.covenants ?? []).every((c) => { const by = [c.limit].flat(); return by.length > 0 && by.every((x) => x > 0); }), 'A covenant needs a limit above zero.');
  taxRates(plan.taxRate ?? 0);
}

/** The multiple of LTM EBITDA being paid. For a listed target it follows from the price of the shares. */
export function entryMultiple({ price, ebitda }: LboInput): number {
  return typeof price === 'number' ? price : (price.share * (1 + price.premium) * price.shares + price.debt - price.cash) / ebitda;
}
/** The same deal at another multiple. For a listed target that means another premium. */
export function atMultiple(input: LboInput, multiple: number): LboInput {
  const { price, ebitda } = input;
  return typeof price === 'number' ? { ...input, price: multiple } : { ...input, price: { ...price, premium: (multiple * ebitda - price.debt + price.cash) / price.shares / price.share - 1 } };
}

/** What arranging a loan costs on day one: the fee, and the discount lenders keep. */
export const costsOf = (t: Tranche, face: number): { fee: number; discount: number } => ({ fee: (t.fee ?? 0) * (t.kind === 'revolver' ? (t.limit ?? 0) : face), discount: (t.discount ?? 0) * face });

/** Sources and uses, with sponsor equity as whatever is still missing. */
export function open(input: LboInput): Opening {
  const { ebitda, price, debt = [], minCash = 0, rollover = 0 } = input, listed = typeof price === 'number' ? null : price;
  const multiple = entryMultiple(input), ev = multiple * ebitda, perShare = listed ? listed.share * (1 + listed.premium) : null, equityPrice = listed ? perShare! * listed.shares : null;
  const dealFees = (input.dealFees ?? 0) * ev, faces = debt.map((t) => amountOf(t, ebitda)), costs = debt.map((t, i) => costsOf(t, faces[i])), financing = sum(costs.map((c) => c.fee)), discount = sum(costs.map((c) => c.discount));
  const uses: [string, string, number][] = [
    ...(listed ? [['shares', 'Price of the shares', equityPrice!], ['oldDebt', 'Repay the target’s debt', listed.debt]] as [string, string, number][] : [['business', 'Price of the business', ev]] as [string, string, number][]),
    ['minCash', 'Cash left in the business', minCash], ['dealFees', 'Deal fees', dealFees], ['financing', 'Financing fees', financing], ['discount', 'Discount to lenders', discount],
  ];
  // When the others pay for all of it, binary rounding can leave a trace of a cent, and a return on that would be enormous
  const total = sum(uses.map((u) => u[2])), borrowed = sum(faces), missing = total - borrowed - (listed?.cash ?? 0) - rollover, sponsor = Math.abs(missing) < 1e-9 ? 0 : missing;
  const sources: [string, string, number][] = [...debt.map((t, i): [string, string, number] => [t.id, t.name, faces[i]]), ['oldCash', 'The target’s own cash', listed?.cash ?? 0], ['rollover', 'Rollover equity', rollover], ['sponsor', 'Sponsor equity', sponsor]];
  /** Lines at zero are left out, except the one everybody looks for. */
  const lines = (all: [string, string, number][]): MoneyLine[] => all.filter(([id, , amount]) => amount !== 0 || id === 'sponsor').map(([id, label, amount]) => ({ id, label, amount, turns: amount / ebitda, share: amount / total }));
  const equity = sponsor + rollover;
  return {
    ev, multiple, equityPrice, perShare, sources: lines(sources), uses: lines(uses), total, debt: borrowed, senior: sum(debt.map((t, i) => (isSenior(t) ? faces[i] : 0))), cash: minCash, fees: dealFees + financing + discount,
    sponsor, rollover, equity, sponsorShare: rollover === 0 ? 1 : sponsor > 0 ? sponsor / equity : 0,
  };
}

/** One add-on or several, among those bought by the end of a year. */
export const addOnWord = (input: LboInput, year: number): string => (input.addOns?.filter((a) => a.year <= year).length === 1 ? 'add-on' : 'add-ons');
/** The last year a run has to reach. */
export const horizon = (input: LboInput): number => Math.max(input.plan?.years ?? 7, input.exit?.year ?? 5);
export const marginIn = (input: LboInput, year: number): number => inYear(input.plan?.margin, year, input.ebitda / input.revenue);
