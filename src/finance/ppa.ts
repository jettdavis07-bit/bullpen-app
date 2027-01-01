/**
 * Purchase accounting: what the price paid for a company turns into on the buyer’s books, and what that does to profit, tax and cash afterwards.
 * `runPurchase` splits the price up, and `openingBalance` puts two balance sheets together with it.
 * Money is in millions of dollars. Year 1 is the first full year after the deal.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { cap, list, say } from '~/core/fmt';
import { range, roundTo } from '~/core/num';
import { LINES, type BsField } from './accounts';
import { $, pct } from './events/words';
import { some } from './lbo/apart';
import { onlyNumbers, taxRates } from './lbo/sound';
import { totalBs } from './statements';
import { need, plus, work, type Working } from './tvm';
import type { BalanceSheet } from './types';

export type DealKind = 'stock' | 'asset' | 'election';
/** The three ways to buy a company, as the tax return sees them. */
export const DEAL_KINDS: Readonly<Record<DealKind, { name: string; what: Rich; tax: Rich }>> = {
  stock: { name: 'Stock deal', what: 'The buyer buys the shares, so it gets the whole company, with every debt and every lawsuit in it.', tax: 'The tax return carries on with the target’s old values. Write-ups and goodwill cannot be deducted, so write-ups come with a deferred tax liability.' },
  asset: { name: 'Asset deal', what: 'The buyer picks the assets it wants and the debts it is willing to take on.', tax: 'The tax return starts again at the price, with the same values as the books. Write-ups and goodwill can be deducted, and there is no deferred tax on the day of the deal.' },
  election: { name: '338(h)(10) election', what: 'The buyer buys the shares, and both sides agree to be taxed as if it had bought the assets. The target has to be an S corporation or a subsidiary, and the buyer a corporation.', tax: 'The tax return starts again at the price, the same as in an asset deal.' },
};
/** Goodwill and other intangibles are deducted over this many years, whatever the books do. */
export const TAX_LIFE = 15;

/** What things are worth above what the target’s books say. Below zero writes them down. */
export interface WriteUps {
  /** Customer lists, brands and the like, most of which were never on the target’s books. */
  intangibles?: number;
  /** How long the books spread them over. Ten unless you say. */
  years?: number;
  ppe?: number;
  ppeYears?: number;
  /** Goods are sold within a year, so this all counts in year 1. */
  inventory?: number;
}
export interface PurchaseInput {
  /** Paid on the day for all of the target’s equity. In an asset deal, for the assets less the debts taken on. */
  price: number;
  /** What a later payment that depends on results is worth today. It is part of the price from the first day. The tax return gets it once it is paid, and nobody knows when that is, so the deductions here leave it out. */
  earnout?: number;
  /** The target’s equity on its own books. In an asset deal, what the buyer takes over less what it takes on. */
  bookEquity: number;
  /** Goodwill on the target’s books, from deals it did itself. */
  oldGoodwill?: number;
  /** Deferred tax liabilities on the target’s books, less deferred tax assets, at the same tax rate. In a stock deal they stay, because the old gap between the books and the tax return is still there. */
  oldDeferredTax?: number;
  writeUps?: WriteUps;
  /** 25% unless you say. */
  taxRate?: number;
  /** A stock deal unless you say. */
  kind?: DealKind;
  /** Years over which the tax return deducts written-up PP&E when it starts again. The same as the books unless you say; 1 when it can all go at once. */
  ppeTaxYears?: number;
}

/** What the deal changes in one year, next to the target carrying on as it was. */
export interface PurchaseYear {
  year: number;
  /** Extra costs in the books, by the line they are on. */
  cogs: number;
  depreciation: number;
  amortization: number;
  /** Extra deductions on the tax return, and the cash tax they save. */
  deducted: number;
  saved: number;
  /** Below zero: the extra costs, less tax on them. */
  netIncome: number;
  /** Deferred tax liability from the deal at the end of the year. Below zero it is an asset. */
  deferredTax: number;
  /** Write-ups still on the books at the end of the year. */
  left: number;
}
export interface PurchaseResult {
  input: PurchaseInput;
  kind: DealKind;
  taxRate: number;
  /** The price with the earnout. */
  paid: number;
  writeUps: number;
  /** Deferred tax on the target’s books that goes, because the tax return starts again. Zero in a stock deal, where it stays. */
  oldTaxGone: number;
  /** The deductions behind that: what the old tax return had already used up and the new one gets again. Below zero: what it still had and the new one does not. They are spread over `ppeTaxYears`, because most old deferred tax comes from equipment. */
  regained: number;
  /** How far the tax return is behind the books on the day, and the deferred tax liability for it, with an earnout counted as if it had been paid, which is how accountants do it. Below zero it is an asset. */
  gap: number;
  deferredTax: number;
  /** Everything the buyer can name at what it is worth, less everything the target owes. */
  netAssets: number;
  goodwill: number;
  /** The gain when the price is lower than that. Then there is no goodwill. */
  bargain: number;
  /** What the tax return can deduct over the years for what was written up and for goodwill. All zero in a stock deal. All of the goodwill counts as extra, as if the old tax return had none left to write off. */
  deductible: { inventory: number; ppe: number; intangibles: number; goodwill: number };
  /** Until everything is written off, in the books and for tax. Empty when nothing changes. */
  years: PurchaseYear[];
}

/** The part of a cost spread evenly over so many years that falls in one of them. */
const spread = (amount: number, over: number, year: number): number => (amount / over) * Math.min(1, Math.max(0, over - year + 1));
const tidy = (x: number): number => roundTo(x, 9);

/** Splits the price into what can be named and what is left over: goodwill. */
export function runPurchase(input: PurchaseInput): PurchaseResult {
  const { price, earnout = 0, bookEquity, oldGoodwill = 0, oldDeferredTax = 0, taxRate = 0.25, kind = 'stock' } = input, { intangibles = 0, years: life = 10, ppe = 0, ppeYears = 10, inventory = 0 } = input.writeUps ?? {}, taxYears = input.ppeTaxYears ?? ppeYears;
  onlyNumbers(input); taxRates(taxRate);
  need(price >= 0 && earnout >= 0 && oldGoodwill >= 0, 'The price, the earnout and the old goodwill have to be zero or more.');
  need([life, ppeYears, taxYears].every((n) => n > 0), 'Say over how many years the write-ups are spread.');
  const afresh = kind !== 'stock', paid = price + earnout, writeUps = tidy(ppe + intangibles + inventory), oldTaxGone = afresh ? oldDeferredTax : 0, regained = taxRate ? tidy(oldTaxGone / taxRate) : 0, worth = bookEquity - oldGoodwill + oldTaxGone + writeUps;
  // A stock deal keeps the old tax values, so every write-up opens a gap. When the tax return starts again at the price, it only falls behind the books if the price does
  const gap = afresh ? Math.max(0, tidy(worth - paid)) : writeUps, deferredTax = taxRate * gap, netAssets = worth - deferredTax, over = tidy(paid - netAssets), goodwill = Math.max(0, over);
  // The tax return hands out what has been paid, so an earnout is not in it yet. What is missing comes off goodwill first, then intangibles and then PP&E
  const missing = afresh ? Math.max(0, tidy(worth - price)) : 0, cut = Math.min(missing, Math.max(0, intangibles)), deductible = afresh ? { inventory, ppe: tidy(ppe - (missing - cut)), intangibles: tidy(intangibles - cut), goodwill: Math.max(0, tidy(goodwill - earnout)) } : { inventory: 0, ppe: 0, intangibles: 0, goodwill: 0 }, slow = tidy(deductible.intangibles + deductible.goodwill);

  const lives: [amount: number, years: number][] = [[inventory, 1], [ppe, ppeYears], [intangibles, life], [deductible.ppe, taxYears], [deductible.goodwill || deductible.intangibles, TAX_LIFE], [regained, taxYears]];
  let left = writeUps, behind = gap;
  const years = range(Math.ceil(Math.max(0, ...lives.filter(([x]) => x !== 0).map(([, n]) => n))), 1).map((year): PurchaseYear => {
    const cogs = year === 1 ? inventory : 0, depreciation = spread(ppe, ppeYears, year), amortization = spread(intangibles, life, year), charge = cogs + depreciation + amortization;
    const bought = (year === 1 ? deductible.inventory : 0) + spread(deductible.ppe, taxYears, year) + spread(slow, TAX_LIFE, year), deducted = bought + spread(regained, taxYears, year);
    // What is regained opens no new gap: the books and the tax return start at the same values
    left -= charge; behind += bought - charge;
    return { year, cogs, depreciation, amortization, deducted, saved: taxRate * deducted, netIncome: -(1 - taxRate) * charge, deferredTax: tidy(taxRate * behind), left: tidy(left) };
  });
  return { input, kind, taxRate, paid, writeUps, oldTaxGone, regained, gap, deferredTax, netAssets, goodwill, bargain: Math.max(0, -over), deductible, years };
}

// ------------------------------------------------------------------------------------------------ in words

const parts = (r: PurchaseResult): [what: string, amount: number][] => {
  const { ppe = 0, intangibles = 0, inventory = 0 } = r.input.writeUps ?? {};
  return ([['PP&E', ppe], ['intangibles', intangibles], ['inventory', inventory]] as [string, number][]).filter(([, x]) => x !== 0);
};

/** Every step from the price to goodwill. */
export function purchaseSteps(r: PurchaseResult): Working[] {
  const { input: { price, earnout = 0, bookEquity, oldGoodwill = 0 }, taxRate, paid, writeUps, oldTaxGone, gap, deferredTax, netAssets, goodwill, bargain } = r, rate = pct(taxRate), ups = parts(r), afresh = r.kind !== 'stock', moved = [-oldGoodwill, oldTaxGone, writeUps, -deferredTax].filter((x) => x !== 0);
  const more = list(ups.map(([what, x]) => (what === 'intangibles' && x > 0 ? `intangibles such as customer lists are worth ${$(x)}` : `${what} ${what === 'intangibles' ? 'are' : 'is'} worth ${$(Math.abs(x))} ${x > 0 ? 'more' : 'less'} than the books say`)));
  const tax: Rich = gap && !taxRate ? 'The tax rate is 0%, so there is no deferred tax.' : !afresh ? (gap > 0 ? `The books will write ${ups.length === 1 ? 'this' : 'these'} off ${r.years.length === 1 ? 'in year 1' : 'over the years'}, and the tax return will not. Tax at ${rate} on ${$(gap)} is ${$(deferredTax)}, and it goes on as a liability now.` : `The books now show ${$(-gap)} less than the tax return can still deduct. Tax at ${rate} on that is ${$(-deferredTax)} saved later, which is an asset now.`)
    : gap > 0 ? earnout > 0 ? `Even with the later payment, the price is ${$(gap)} less than all of this is worth. The tax return starts at the price, so it will be that far below the books once everything is paid, and accountants count it that way from the first day. Tax at ${rate} on it is ${$(deferredTax)}, which is a liability.` : `The price is ${$(gap)} less than all of this is worth, so the tax return starts that far below the books. Tax at ${rate} on it is ${$(deferredTax)}, which is a liability.` : earnout > 0 ? 'The tax return starts again at the price, the same as the books. The later payment joins it once it is paid, and until then accountants treat it as if it had been, so there is no deferred tax.' : 'The tax return starts again at the same values as the books, so there is no gap between the two and no deferred tax.';
  return [
    work('Price', paid, 'usdm', earnout > 0 ? `The buyer pays ${some(price)} now and may have to pay ${price > 0 ? 'more ' : ''}later. That promise is worth ${$(earnout)} today, so the price is ${$(paid)}.` : `The buyer pays ${some(price)}.`, earnout > 0 ? `${$(price)} + ${$(earnout)} = ${$(paid)}` : undefined),
    work('Book equity', bookEquity, 'usdm', `On the target’s own books, its equity is ${bookEquity === 0 ? 'zero' : $(bookEquity)}.`),
    ...(oldGoodwill ? [work('Old goodwill', -oldGoodwill, 'usdm', `${$(oldGoodwill)} of the target’s assets is goodwill from deals it did itself. The buyer works goodwill out again from its own price, so the old amount comes off.`)] : []),
    ...(oldTaxGone ? [work('Old deferred tax', oldTaxGone, 'usdm', oldTaxGone > 0 ? `The target’s books owe ${$(oldTaxGone)} for tax it put off. The tax return starts again at the price, so the buyer never gets that bill and the amount goes back on.` : `The target was counting on ${$(-oldTaxGone)} of tax savings from its past. They do not pass to the buyer, so they come off.`)] : []),
    ...(ups.length ? [work('Write-ups', writeUps, 'usdm', `The buyer counts everything at what it is worth. ${cap(more)}.`, ups.length > 1 ? `${plus(ups.map(([, x]) => x))} = ${$(writeUps)}` : undefined)] : []),
    ...(gap || (afresh && ups.length) ? [work('Deferred tax', deferredTax === 0 ? 0 : -deferredTax, 'usdm', tax, deferredTax ? `${rate} * ${$(Math.abs(gap))} = ${$(Math.abs(deferredTax))}` : undefined)] : []),
    work('Net assets', netAssets, 'usdm', `Everything the buyer can name, less everything the target owes, is worth ${some(netAssets)}.`, moved.length ? `${plus([bookEquity, ...moved])} = ${$(netAssets)}` : undefined),
    bargain > 0 ? work('Gain', bargain, 'usdm', `The buyer pays ${some(paid)} for net assets worth ${$(netAssets)}. Goodwill cannot be negative, so the ${$(bargain)} is a gain on the income statement that day.`, paid ? `${$(netAssets)} - ${$(paid)} = ${$(bargain)}` : undefined)
      : work('Goodwill', goodwill, 'usdm', goodwill === 0 ? 'The buyer pays exactly what the net assets are worth, so there is no goodwill.' : `The buyer pays ${some(paid)} for ${netAssets > 0 ? `net assets worth ${$(netAssets)}. The other ${$(goodwill)} is goodwill.` : netAssets === 0 ? 'net assets worth nothing, so all of it is goodwill.'
        : `a company that owes ${$(-netAssets)} more than everything it has is worth. ${paid > 0 ? `Both amounts end up in goodwill, ${$(goodwill)} in all.` : 'All of that is goodwill.'}`}`, paid && netAssets ? `${plus([paid, -netAssets])} = ${$(goodwill)}` : undefined),
  ];
}

/** Years in a row with a deferred tax liability from the deal (`up`), or with an asset: the first of them, how large it gets, and when. */
interface Stretch { up: boolean; from: number; most: number; at: number }
function stretches(years: readonly PurchaseYear[]): Stretch[] {
  const out: Stretch[] = [];
  for (const { year, deferredTax: x } of years) {
    const last = out[out.length - 1], up = x > 0, size = Math.abs(x);
    if (x === 0) continue;
    if (!last || last.up !== up) out.push({ up, from: year, most: size, at: year });
    else if (size > last.most) { last.most = size; last.at = year; }
  }
  return out;
}
const side = (up: boolean): string => (up ? 'a liability' : 'an asset');
/** The deferred tax of a stock deal, from the day it appears until everything is written off. */
function unwinding({ years, taxRate, gap }: PurchaseResult, charge: number): Rich {
  if (!taxRate || !gap) return '';
  const start = gap > 0, all = stretches(years), turns = all.length > 0 && all[0].up === start ? all.slice(1) : all, over = [...years].reverse().find((y) => y.deferredTax !== 0)?.year ?? 0, gone = over ? `is gone after ${say(over + 1, 'years')}` : 'is gone by the end of year 1', name = `The deferred tax ${start ? 'liability' : 'asset'}`;
  const [turn] = turns, moves = charge ? `${gap * charge > 0 ? 'shrinks' : 'grows'} by ${$(Math.abs(taxRate * charge))} in year 1` : `stays at ${$(Math.abs(taxRate * gap))} in year 1`;
  if (turns.length > 1) return ` ${name} changes sides more than once on the way, and ${gone}.`;
  if (turn?.from === 1) return ` ${name} turns into ${side(turn.up)} in year 1, ${$(turn.most)} at its largest, and that ${gone}.`;
  if (turn) return ` ${name} ${moves}. In year ${turn.from} it turns into ${side(turn.up)}, ${$(turn.most)} at its largest, and that ${gone}.`;
  return ` ${name} ${over ? `${moves} and ` : ''}${gone}.`;
}
/** The deferred tax when the tax return started again at the price. Goodwill is what makes it: only the tax return writes that off. */
function building({ input, years, deductible }: PurchaseResult): Rich {
  const all = stretches(years), end = years[years.length - 1], last = all[all.length - 1], to = `${$(Math.abs(end.deferredTax))} by year ${end.year}`, most = (s: Stretch): string => `${$(s.most)} at its largest in year ${s.at}`;
  if (end.deferredTax < 0) return ` The later payment is not in these deductions. By year ${end.year} there is a deferred tax asset of ${$(-end.deferredTax)}, for what the tax return can write off once it is paid.`;
  if (deductible.goodwill === 0) return '';
  const liability = last.at === end.year || last.most - end.deferredTax < 1e-9 ? to : `${most(last)} and ${to}`;
  const life = input.writeUps?.years ?? 10;
  // Intangibles that the books take slower than the tax return, or write down faster, are in the same liability
  if (all.length === 1 && deductible.intangibles * (life - TAX_LIFE) > 0) return ` It spreads goodwill and ${deductible.intangibles > 0 ? 'intangibles' : 'the lower value of the intangibles'} over ${TAX_LIFE} years. The books keep the goodwill and take ${say(life, 'years')} over the rest, so there is a deferred tax liability, ${liability}.`;
  if (all.length === 1) return ` It writes goodwill off over ${TAX_LIFE} years while the books keep it, so ${last.at === end.year ? `a deferred tax liability builds up, to ${to}` : `there is a deferred tax liability, ${liability}`}.`;
  if (all.length === 2) return ` At first the books write off more than the tax return, so there is a deferred tax asset, ${most(all[0])}. But the tax return also writes goodwill off, over ${TAX_LIFE} years, and the books keep it. So from year ${last.from} there is a deferred tax liability, ${liability}.`;
  return ` The books and the tax return write things off at different speeds, so the deferred tax changes sides on the way. By year ${end.year} it is a liability of ${$(end.deferredTax)}, because the tax return has written goodwill off and the books have not.`;
}
/** What happens in the years after, in a few sentences. */
export function yearsAfter(r: PurchaseResult): Rich {
  const { years, taxRate, regained, kind } = r, first = years[0], charge = first ? tidy(first.cogs + first.depreciation + first.amortization) : 0, taxed = taxRate ? ` after tax at ${pct(taxRate)}` : '';
  if (!first) return 'Nothing was written up, and goodwill is not amortized, so the deal adds no costs in the years after.';
  const books = charge > 0 ? `In year 1 the books write off ${$(charge)} more than the target would have, so net income is ${$(-first.netIncome)} lower${taxed}.` : charge < 0 ? `In year 1 the books write off ${$(-charge)} less than the target would have, so net income is ${$(first.netIncome)} higher${taxed}.`
    : parts(r).length ? 'Some things were written up and others down, and in year 1 the two cancel out, so net income stays as it was.' : 'Nothing was written up, and goodwill is not amortized, so net income stays as it was.';
  if (kind === 'stock') return `${books} The tax return does not change, so no cash moves.${unwinding(r, charge)}`;
  if (!taxRate) return `${books} The tax rate is 0%, so deductions save nothing and no cash moves.`;
  const cash = first.deducted > 0 ? `The tax return deducts ${$(first.deducted)} more, which saves ${$(first.saved)} of cash tax.` : first.deducted < 0 ? `The tax return deducts ${$(-first.deducted)} less, which costs ${$(-first.saved)} of cash tax.` : 'The tax return deducts the same as before, so no cash moves.';
  const again = regained > 0 ? ` The target’s old tax return had already used up ${$(regained)} of deductions, and the new one gets them again.` : regained < 0 ? ` The target’s old tax return still had ${$(-regained)} to deduct that was gone from its books. The new one does not get that.` : '';
  return `${books} ${cash}${again}${building(r)}`;
}

/** From the price down to goodwill, one bar for each step. */
export function goodwillChart(r: PurchaseResult): Extract<ChartSpec, { kind: 'waterfall' }> {
  const { input: { bookEquity, oldGoodwill = 0 }, paid, oldTaxGone, deferredTax, goodwill, bargain } = r;
  const between: [string, number][] = [['Book equity', -bookEquity], ['Old goodwill', oldGoodwill], ['Old deferred tax', -oldTaxGone], ...parts(r).map(([what, x]): [string, number] => [cap(what), -x]), ['New deferred tax', deferredTax]];
  return { kind: 'waterfall', title: 'From the price to goodwill', unit: 'usdm', steps: [{ label: 'Price', value: paid, total: true }, ...between.filter(([, x]) => x !== 0).map(([label, value]) => ({ label, value })), { label: bargain > 0 ? 'Gain' : 'Goodwill', value: bargain > 0 ? -bargain : goodwill, total: true }] };
}
/** The write-ups and the deferred tax on them at the end of each year, from the day of the deal. */
export const unwindChart = (r: PurchaseResult): Extract<ChartSpec, { kind: 'line' }> => ({
  kind: 'line', title: 'What is left at the end of each year', unit: 'usdm', xLabel: 'Year', x: [0, ...r.years.map((y) => y.year)],
  series: [{ name: 'Write-ups', values: [r.writeUps, ...r.years.map((y) => y.left)] }, { name: 'Deferred tax liability', values: [r.deferredTax, ...r.years.map((y) => y.deferredTax)] }],
});

// ------------------------------------------------------------------------------------------------ two balance sheets into one

export interface OpeningInput extends Pick<PurchaseInput, 'earnout' | 'writeUps' | 'taxRate' | 'kind' | 'ppeTaxYears'> {
  /** Both just before the deal. In an asset deal, the target’s has only what the buyer takes over and takes on. A new company set up for a buyout is all zeros. */
  buyer: BalanceSheet;
  target: BalanceSheet;
  /** Paid on the day for all of the target’s equity, preferred stock included. Outside owners of its subsidiaries keep theirs. */
  price: number;
  /** New debt, and new buyer shares at what they are worth, whether the sellers get them or a fund pays cash for them. Cash pays for the rest. */
  debt?: number;
  stock?: number;
  /** The target’s debt and revolver are repaid that day. Otherwise they come along. Goodwill is the same either way. */
  refinance?: boolean;
  /** `deal` is dollars for bankers and lawyers, and an expense right away. `financing` is a share of the new debt, and comes off it on the balance sheet. */
  fees?: { deal?: number; financing?: number };
}
export interface SheetRow { id: BsField; name: string; total: boolean; buyer: number; target: number; /** What the deal does to the two added together. */ change: number; combined: number; /** What happened to it, when something did. */ say?: Rich }
export interface OpeningResult {
  purchase: PurchaseResult;
  /** The day of the deal, once everything is paid. */
  sheet: BalanceSheet;
  /** Every line that either company has, in the order of the statement. */
  rows: SheetRow[];
  /** What the deal costs and where the money comes from. They add up to the same. */
  uses: { label: string; amount: number }[];
  sources: { label: string; amount: number }[];
  /** Cash the two companies do not have. Zero when the plan works. */
  short: number;
}

/** Puts the two companies on one balance sheet. The target’s equity goes, because the buyer paid for it, and goodwill is what makes the rest fit. */
export function openingBalance(input: OpeningInput): OpeningResult {
  const { price, earnout = 0, debt = 0, stock = 0, refinance = false, fees = {} } = input, { ppe = 0, intangibles = 0, inventory = 0 } = input.writeUps ?? {}, buyer = totalBs(input.buyer), target = totalBs(input.target);
  need([buyer, target].every((b) => Math.abs(b.assets - b.claims) < 0.01), 'Both balance sheets have to balance before the deal.');
  need([debt, stock, fees.deal ?? 0, fees.financing ?? 0].every((x) => Number.isFinite(x) && x >= 0), 'New debt, new shares and fees have to be zero or more.');
  const purchase = runPurchase({ price, earnout, writeUps: input.writeUps, taxRate: input.taxRate, kind: input.kind, ppeTaxYears: input.ppeTaxYears, bookEquity: target.equity - target.nci, oldGoodwill: target.goodwill, oldDeferredTax: target.dtl - target.dta });
  const { goodwill, bargain, gap, deferredTax, kind } = purchase, afresh = kind !== 'stock', dealFee = fees.deal ?? 0, raising = (fees.financing ?? 0) * debt, repaid = refinance ? target.debt + target.revolver : 0, cash = tidy(price + repaid + dealFee + raising - debt - stock);

  const change: Partial<BalanceSheet> = {
    cash: -cash, inventory, ppe, intangibles, goodwill: goodwill - target.goodwill, dta: Math.max(0, -deferredTax) - (afresh ? target.dta : 0),
    accrued: earnout, revolver: refinance ? -target.revolver : 0, debt: debt - raising - (refinance ? target.debt : 0), dtl: Math.max(0, deferredTax) - (afresh ? target.dtl : 0),
    preferred: -target.preferred, commonStock: stock - target.commonStock, retained: bargain - target.retained - dealFee,
  };
  const both = (id: BsField): number => buyer[id] + target[id], lines = LINES.filter((l) => l.part === 'bs').map((l) => ({ ...l, id: l.field as BsField }));
  const sheet = totalBs(Object.fromEntries(lines.map(({ id }) => [id, tidy(both(id) + (change[id] ?? 0))])));

  /** What happened to a line, one sentence for each thing that did. */
  const and = (...said: [happened: boolean, words: Rich][]): Rich => said.filter(([happened]) => happened).map(([, words]) => words).join(' ');
  const off = (what: string, x: number): [boolean, Rich] => [x !== 0, `${what} worth ${$(Math.abs(x))} ${x > 0 ? 'more' : 'less'} than its books said.`];
  const raised = stock === 0 ? ['New debt', 'brings', 'does'] : [debt === 0 ? 'New shares' : 'New debt and new shares', 'bring', 'do'];
  /** Buying shares ends the target’s old equity. Buying assets leaves it where it was, with the sellers. */
  const ends = (what: string, words: Rich): Rich => (kind === 'asset' ? `The buyer takes over assets and debts. The sellers keep the old company, its ${what} included.` : words);
  const why: Partial<Record<BsField, Rich>> = {
    cash: and([cash < 0, `${raised[0]} ${raised[1]} in ${$(-cash)} more than the deal costs, and that stays in cash.`], [cash > 0, debt + stock > 0 ? `${raised[0]} ${raised[2]} not cover all of it, so ${$(cash)} comes out of cash.` : `All ${$(cash)} is paid in cash.`]),
    inventory: and(off('The target’s goods are', inventory)), ppe: and(off('The target’s buildings and equipment are', ppe)),
    intangibles: and(intangibles > 0 ? [true, `Customer lists, brands and the like are worth ${$(intangibles)}, and now they go on the books.`] : off('The target’s intangibles are', intangibles)),
    goodwill: and([target.goodwill > 0, `The target’s old goodwill of ${$(target.goodwill)} goes.`], [goodwill > 0, `The buyer pays ${$(goodwill)} more than the net assets are worth, and that is the new goodwill.`]),
    dta: and([afresh && target.dta > 0, 'The target’s old tax savings do not pass to the buyer.'], [deferredTax < 0, `The tax return can still deduct what the books wrote down, which will save ${$(-deferredTax)}.`]),
    accrued: and([earnout > 0, `The buyer may have to pay the sellers more later, and that promise is worth ${$(earnout)} today.`]),
    revolver: and([refinance && target.revolver > 0, `The ${$(target.revolver)} the target had drawn on its revolver is repaid.`]),
    debt: and([debt > 0, `The buyer borrows ${$(debt)}${raising > 0 ? `, shown less the ${$(raising)} it cost to raise` : ''}.`], [refinance && target.debt > 0, `The target’s ${$(target.debt)} of debt is repaid.`]),
    dtl: and([afresh && target.dtl > 0, `The tax return starts again at the price, so the ${$(target.dtl)} the target owed for tax it put off goes.`], [deferredTax > 0, `${afresh ? earnout > 0 ? `The price is low. Once the later payment is made too, the tax return is still ${$(gap)} below the books.` : `The price is low, so the tax return starts ${$(gap)} below the books.` : `The books will write off ${$(gap)} that the tax return cannot deduct.`} Tax at ${pct(purchase.taxRate)} on that is ${$(deferredTax)}.`]),
    preferred: and([target.preferred > 0, ends('preferred stock', 'The price pays the target’s preferred holders too.')]),
    commonStock: and([target.commonStock !== 0, ends('shares', 'The target’s own stock goes, because the buyer holds all of it.')], [stock > 0, `The buyer issues new shares worth ${$(stock)} to pay for the deal.`]),
    retained: and([target.retained !== 0, ends(`past ${target.retained > 0 ? 'profits' : 'losses'}`, `The target’s past ${target.retained > 0 ? 'profits are part of what the buyer paid for, so they go' : 'losses go with the rest of its equity'}.`)], [dealFee > 0, `Fees of ${$(dealFee)} for advice are an expense that day.`], [bargain > 0, `Paying less than the net assets are worth is a gain of ${$(bargain)}.`]),
  };
  const rows = lines.map(({ id, name, total }): SheetRow => ({ id, name, total, buyer: buyer[id], target: target[id], change: tidy(sheet[id] - both(id)), combined: sheet[id], ...(why[id] ? { say: why[id] } : {}) }))
    .filter((r) => r.total || r.buyer !== 0 || r.target !== 0 || r.combined !== 0);
  const shown = (all: [string, number][]) => all.filter(([, x]) => x > 0).map(([label, amount]) => ({ label, amount }));
  return {
    purchase, sheet, rows, short: Math.max(0, -sheet.cash),
    uses: shown([['Paid to the sellers', price], ['Target’s debt repaid', repaid], ['Fees for advice', dealFee], ['Fees for raising debt', raising], ['Cash left over', -cash]]),
    sources: shown([['New debt', debt], ['New shares', stock], ['Cash on hand', cash]]),
  };
}
