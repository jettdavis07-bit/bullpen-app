/** Purchase accounting: prices split up by hand, balance sheets that have to balance, the same facts put through the accounting engine, and the words. */
import { describe, expect, it } from 'vitest';
import { range, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { eventById, settle, startValues, totalBs, type Values } from '~/finance/events';
import { cr, dr, type Posting } from '~/finance/walk';
import { runMerger } from '~/finance/merger';
import { DEAL_KINDS, goodwillChart, openingBalance, purchaseSteps, runPurchase, unwindChart, yearsAfter, type DealKind, type OpeningInput, type PurchaseInput } from '~/finance/ppa';
import type { BalanceSheet } from '~/finance/types';
import { blockProblems } from '../../helpers/task';
import { spread } from '../statements/helpers';
import { badly, badSteps, near } from './helpers';

/** $500m for a company with $200m of equity on its books, $50m of it old goodwill. PP&E is worth $50m more, and there are $100m of customer lists. */
const deal = (more: Partial<PurchaseInput> = {}): PurchaseInput => ({ price: 500, bookEquity: 200, oldGoodwill: 50, writeUps: { ppe: 50, intangibles: 100 }, ...more });

describe('goodwill by hand', () => {
  // 25% of 150 is 37.5. 200 - 50 + 150 - 37.5 = 262.5, and 500 - 262.5 = 237.5
  it('in a stock deal', () => { const r = runPurchase(deal()); near(r.deferredTax, 37.5); near(r.netAssets, 262.5); near(r.goodwill, 237.5); near(r.bargain, 0); expect(r.deductible).toEqual({ inventory: 0, ppe: 0, intangibles: 0, goodwill: 0 }); });
  // No deferred tax: 200 - 50 + 150 = 300
  it.each(['asset', 'election'] as const)('when the tax return starts again: %s', (kind) => { const r = runPurchase(deal({ kind })); near(r.deferredTax, 0); near(r.goodwill, 200); expect(r.deductible).toEqual({ inventory: 0, ppe: 50, intangibles: 100, goodwill: 200 }); });
  it('at another tax rate, and at none', () => { near(runPurchase(deal({ taxRate: 0.4 })).goodwill, 260); near(runPurchase(deal({ taxRate: 0 })).goodwill, 200); });
  it('with no write-ups at all', () => { const r = runPurchase({ price: 500, bookEquity: 200 }); near(r.goodwill, 300); expect(r.years).toEqual([]); });
  // Its books hold 20 for tax put off. A stock deal keeps that. In an asset deal it goes, so net assets are 20 higher
  it('leaves old deferred tax in a stock deal, and takes it out otherwise', () => { near(runPurchase(deal({ oldDeferredTax: 20 })).goodwill, 237.5); near(runPurchase(deal({ oldDeferredTax: 20, kind: 'election' })).goodwill, 180); near(runPurchase(deal({ oldDeferredTax: -12, kind: 'asset' })).goodwill, 212); });
  it('counts an earnout from the first day', () => { near(runPurchase(deal({ earnout: 30 })).goodwill, 267.5); near(runPurchase(deal({ earnout: 30, kind: 'asset' })).deductible.goodwill, 200); });
  // Books of 200, and equipment worth 40 less. Tax saved later: 10. Net assets 170
  it('writes things down as well as up', () => { const r = runPurchase({ price: 300, bookEquity: 200, writeUps: { ppe: -40 } }); near(r.deferredTax, -10); near(r.goodwill, 130); near(r.years[0].netIncome, 3); near(r.years[9].deferredTax, 0); });
  it('books a gain when the price is low', () => { const r = runPurchase({ price: 80, bookEquity: 100 }); near(r.goodwill, 0); near(r.bargain, 20); const up = runPurchase({ price: 80, bookEquity: 60, writeUps: { intangibles: 40 } }); near(up.deferredTax, 10); near(up.bargain, 10); });
  // Worth 100 for 80, so the tax return starts 20 lower. 25% of that is 5, and the gain is 15. The 20 comes off what can be deducted for the list
  it('books a smaller gain when the tax return starts again at a low price', () => { const r = runPurchase({ price: 80, bookEquity: 60, writeUps: { intangibles: 40 }, kind: 'asset' }); near(r.gap, 20); near(r.deferredTax, 5); near(r.bargain, 15); expect(r.deductible).toEqual({ inventory: 0, ppe: 0, intangibles: 20, goodwill: 0 }); near(r.years[14].deferredTax, 0); });
});

describe('the years after, by hand', () => {
  // 5 of depreciation and 10 of amortization a year, 11.25 after tax. 3.75 of deferred tax goes each year
  it('unwinds the deferred tax in a stock deal, without any cash', () => { const { years } = runPurchase(deal()); expect(years).toHaveLength(10); expect(years[0]).toEqual({ year: 1, cogs: 0, depreciation: 5, amortization: 10, deducted: 0, saved: 0, netIncome: -11.25, deferredTax: 33.75, left: 135 }); near(years[3].deferredTax, 22.5); expect(years[9]).toMatchObject({ deferredTax: 0, left: 0 }); });
  // The tax return takes 50 over 10 years and 300 over 15: 5 + 20 = 25, which saves 6.25. By year 10 it is 100 ahead of the books, by year 15 the whole 200 of goodwill
  it('saves tax in an asset deal, and builds up deferred tax on goodwill', () => { const { years } = runPurchase(deal({ kind: 'asset' })); expect(years).toHaveLength(15); expect(years[0]).toMatchObject({ deducted: 25, saved: 6.25, netIncome: -11.25, deferredTax: 2.5 }); near(years[9].deferredTax, 25); near(years[14].deferredTax, 50); });
  it('spreads each thing over its own life', () => { const { years } = runPurchase(deal({ writeUps: { ppe: 60, ppeYears: 20, intangibles: 100, years: 5, inventory: 8 } })); expect(years).toHaveLength(20); expect(years[0]).toMatchObject({ cogs: 8, depreciation: 3, amortization: 20 }); expect(years[1]).toMatchObject({ cogs: 0, depreciation: 3, amortization: 20 }); expect(years[5]).toMatchObject({ depreciation: 3, amortization: 0 }); near(years[4].deferredTax, 0.25 * 45); });
  it('takes part of a year at the end', () => { const { years } = runPurchase(deal({ writeUps: { intangibles: 75, years: 7.5 } })); expect(years).toHaveLength(8); near(years[6].amortization, 10); near(years[7].amortization, 5); near(years[7].left, 0); });
  // 60 at once saves 15 in year 1. The books only took 6, so 13.5 of tax is put off, less what the 15-year life of the rest does
  it('can deduct equipment at once', () => { const y = runPurchase({ price: 300, bookEquity: 240, writeUps: { ppe: 60 }, kind: 'asset', ppeTaxYears: 1 }).years; near(y[0].saved, 15); near(y[0].deferredTax, 13.5); near(y[9].deferredTax, 0); });
  it('costs what the merger model says it costs', () => {
    const writeUps = { intangibles: 90, years: 6, ppe: 40, ppeYears: 8 }, { years } = runPurchase(deal({ writeUps, taxRate: 0.3 })), m = runMerger({ buyer: { netIncome: 100, shares: 50, price: 40 }, target: { netIncome: 30, shares: 20, taxRate: 0.3 }, offer: { total: 500 }, mix: { stock: 1 }, writeUps, years: 9 });
    for (const { year, lines } of m.years) near(years[year - 1]?.netIncome ?? 0, sum(lines.filter((l) => l.id === 'amortization' || l.id === 'depreciation').map((l) => l.after)), 1e-9);
  });
});

/** Buyer: 800 of assets, 200 of debt, 600 of equity. Target: 350 of assets, 160 of debts, 190 of equity. */
const BUYER = totalBs({ cash: 300, ppe: 500, debt: 200, commonStock: 100, retained: 500 }), TARGET = totalBs({ cash: 20, receivables: 60, inventory: 40, ppe: 200, goodwill: 30, payables: 50, debt: 100, dtl: 10, commonStock: 40, retained: 150 });
const both = (more: Partial<OpeningInput> = {}): OpeningInput => ({ buyer: BUYER, target: TARGET, price: 400, writeUps: { ppe: 40, intangibles: 80 }, debt: 250, stock: 100, refinance: true, fees: { deal: 8, financing: 0.02 }, ...more });

describe('one opening balance sheet, by hand', () => {
  // Deferred tax 30. Net assets 190 - 30 + 120 - 30 = 250, so goodwill is 150. Cash: 400 + 100 + 8 + 5 - 250 - 100 = 163
  it('adds up in a stock deal', () => {
    const { sheet, uses, sources, short } = openingBalance(both());
    expect(sheet).toEqual(totalBs({ cash: 157, receivables: 60, inventory: 40, ppe: 740, intangibles: 80, goodwill: 150, payables: 50, debt: 445, dtl: 40, commonStock: 200, retained: 492 })); near(sheet.assets, 1227); near(sheet.claims, 1227); expect(short).toBe(0);
    expect(uses).toEqual([{ label: 'Paid to the sellers', amount: 400 }, { label: 'Target’s debt repaid', amount: 100 }, { label: 'Fees for advice', amount: 8 }, { label: 'Fees for raising debt', amount: 5 }]); expect(sources).toEqual([{ label: 'New debt', amount: 250 }, { label: 'New shares', amount: 100 }, { label: 'Cash on hand', amount: 163 }]);
  });
  // Net assets 190 - 30 + 10 + 120 = 290, so goodwill is 110 and there is no deferred tax left
  it('adds up with a 338(h)(10) election', () => { const { sheet } = openingBalance(both({ kind: 'election' })); near(sheet.goodwill, 110); near(sheet.dtl, 0); near(sheet.assets, 1187); near(sheet.claims, 1187); });
  it('gives the same goodwill whether the target’s debt is repaid or comes along', () => { const kept = openingBalance(both({ refinance: false })); near(kept.sheet.goodwill, 150); near(kept.sheet.debt, 545); near(kept.sheet.cash, 257); });
  // 100 of new debt and 300 of new equity in an empty company, for 350 and 10 of fees: 40 is left over, plus the target’s 20
  it('works for a new company set up to buy the target', () => { const r = openingBalance(both({ buyer: totalBs({}), price: 350, debt: 100, stock: 300, refinance: false, fees: { deal: 10 } })); near(r.sheet.cash, 60); near(r.sheet.equity, 290); expect(r.uses.at(-1)).toEqual({ label: 'Cash left over', amount: 40 }); near(r.sheet.assets, r.sheet.claims); });
  it('says how much cash is missing', () => near(openingBalance(both({ debt: 0 })).short, 400 + 100 + 8 - 100 - 320));
  it('shows each line with what the deal does to it', () => {
    const { rows } = openingBalance(both()), at = (id: string) => rows.find((r) => r.id === id)!;
    expect(at('ppe')).toEqual({ id: 'ppe', name: 'PP&E', total: false, buyer: 500, target: 200, change: 40, combined: 740, say: 'The target’s buildings and equipment are worth $40m more than its books said.' });
    expect(at('goodwill').say).toBe('The target’s old goodwill of $30m goes. The buyer pays $150m more than the net assets are worth, and that is the new goodwill.'); expect(at('debt').say).toBe('The buyer borrows $250m, shown less the $5m it cost to raise. The target’s $100m of debt is repaid.'); expect(at('dtl').say).toBe('The books will write off $120m that the tax return cannot deduct. Tax at 25% on that is $30m.');
    expect(at('receivables')).toMatchObject({ change: 0 }); expect(at('receivables').say).toBeUndefined(); expect(rows.some((r) => r.id === 'leases')).toBe(false); expect(at('assets')).toMatchObject({ total: true, combined: 1227 });
  });
});

/** Any company at all, with every line in use, tied up with retained earnings, which can be negative. */
function company(rng: Rng, size: number): BalanceSheet {
  const x = (top: number) => rng.float(0, top * size), b = { cash: x(80), receivables: x(100), inventory: x(80), prepaid: x(10), ppe: x(400), rouAsset: x(40), intangibles: x(60), goodwill: rng.chance(0.4) ? 0 : x(150), investments: x(20), dta: x(20), payables: x(80), accrued: x(40), deferredRevenue: x(30), taxesPayable: x(10), revolver: x(30), debt: x(250), leases: x(40), dtl: x(40), preferred: rng.chance(0.7) ? 0 : x(40), commonStock: x(150), nci: rng.chance(0.7) ? 0 : x(20) };
  const sheet = totalBs(b); return totalBs({ ...b, retained: sheet.assets - sheet.claims });
}
function anyDeal(rng: Rng): OpeningInput {
  const target = company(rng, 1);
  return {
    buyer: company(rng, 4), target, price: rng.float(10, 900), earnout: rng.chance(0.3) ? rng.float(5, 60) : 0, kind: rng.pick(['stock', 'stock', 'asset', 'election'] as const), taxRate: rng.pick([0.21, 0.25, 0.3]), debt: rng.chance(0.6) ? rng.float(10, 500) : 0, stock: rng.chance(0.5) ? rng.float(10, 500) : 0,
    refinance: rng.chance(0.5), fees: rng.chance(0.5) ? { deal: rng.float(1, 20), financing: rng.float(0, 0.03) } : {}, writeUps: rng.chance(0.85) ? { ppe: rng.float(-60, 120), ppeYears: rng.int(3, 20), intangibles: rng.chance(0.3) ? 0 : rng.float(0, 250), years: rng.int(2, 18), inventory: rng.chance(0.4) ? rng.float(1, 12) : 0 } : undefined,
  };
}

/** Goodwill the long way: list every asset at what it is worth and every debt, one at a time, and see what the price does not explain. */
function overpaid(d: OpeningInput): number {
  const { target: t, writeUps: w = {} } = d, rate = d.taxRate ?? 0.25, paid = d.price + (d.earnout ?? 0), afresh = d.kind === 'asset' || d.kind === 'election';
  const assets = t.cash + t.receivables + t.inventory + (w.inventory ?? 0) + t.prepaid + t.ppe + (w.ppe ?? 0) + t.rouAsset + t.intangibles + (w.intangibles ?? 0) + t.investments, owed = t.payables + t.accrued + t.deferredRevenue + t.taxesPayable + t.revolver + t.debt + t.leases + t.nci;
  if (!afresh) return paid - (assets + t.dta - owed - t.dtl - rate * ((w.inventory ?? 0) + (w.ppe ?? 0) + (w.intangibles ?? 0)));
  return paid >= assets - owed ? paid - (assets - owed) : (1 - rate) * (paid - (assets - owed));
}
/** The whole deal as debits and credits, written out from scratch: take the target in line by line, pay for it, and clear everything else. */
function booked(d: OpeningInput, goodwill: number, deferred: number): Posting[] {
  const { target: t, writeUps: w = {}, debt = 0, stock = 0, earnout = 0 } = d, afresh = d.kind === 'asset' || d.kind === 'election', raising = (d.fees?.financing ?? 0) * debt, advice = d.fees?.deal ?? 0, gain = Math.max(0, -goodwill), bought = Math.max(0, goodwill);
  const took: Posting[] = [
    dr('receivables', t.receivables, 'acquisitions'), dr('inventory', t.inventory + (w.inventory ?? 0), 'acquisitions'), dr('prepaid', t.prepaid, 'acquisitions'), dr('ppe', t.ppe + (w.ppe ?? 0), 'acquisitions'), dr('rouAsset', t.rouAsset, 'acquisitions'),
    dr('intangibles', t.intangibles + (w.intangibles ?? 0), 'acquisitions'), dr('goodwill', bought - stock, 'acquisitions'), dr('goodwill', stock, 'none'), dr('investments', t.investments, 'acquisitions'), dr('dta', (afresh ? 0 : t.dta) + Math.max(0, -deferred), 'acquisitions'),
    cr('payables', t.payables, 'acquisitions'), cr('accrued', t.accrued + earnout, 'acquisitions'), cr('deferredRevenue', t.deferredRevenue, 'acquisitions'), cr('taxesPayable', t.taxesPayable, 'acquisitions'), cr('revolver', t.revolver, 'acquisitions'), cr('debt', t.debt, 'acquisitions'),
    cr('leases', t.leases, 'acquisitions'), cr('dtl', (afresh ? 0 : t.dtl) + Math.max(0, deferred), 'acquisitions'), cr('commonStock', stock, 'none'), cr('nci', t.nci, 'acquisitions'), cr('otherIncome', gain, { off: 'gains', on: 'acquisitions' }),
    dr('cash', t.cash), cr('cash', d.price - stock),
  ];
  return [...took, dr('cash', debt - raising), cr('debt', debt - raising, 'debtIssued'), dr('sga', advice), cr('cash', advice), ...(d.refinance ? [dr('debt', t.debt, 'debtRepaid'), dr('revolver', t.revolver, 'debtRepaid'), cr('cash', t.debt + t.revolver)] : [])];
}

describe('has to hold, over 600 random deals', () => {
  const rng = new Rng('ppa'), deals = range(600).map(() => anyDeal(rng)), done = deals.map((d) => openingBalance(d)), seen = (test: (i: number) => boolean) => deals.filter((_, i) => test(i)).length;
  it('covers every kind of deal, low prices included', () => { for (const kind of ['stock', 'asset', 'election']) expect(seen((i) => deals[i].kind === kind)).toBeGreaterThan(100); expect(seen((i) => done[i].purchase.bargain > 0 && deals[i].kind === 'stock')).toBeGreaterThan(20); expect(seen((i) => done[i].purchase.bargain > 0 && deals[i].kind !== 'stock')).toBeGreaterThan(20); expect(seen((i) => done[i].purchase.deferredTax < 0)).toBeGreaterThan(20); });
  it('balances, with goodwill as the plug', () => { for (const { sheet } of done) near(sheet.assets, sheet.claims, 1e-6); });
  it('has the goodwill that the formula gives', () => deals.forEach((d, i) => { const { goodwill, bargain } = done[i].purchase; near(goodwill - bargain, overpaid(d), 1e-6); expect(goodwill === 0 || bargain === 0).toBe(true); }));
  it('gives every line the same amount as debits and credits put through the accounting engine', () => deals.forEach((d, i) => {
    const { purchase, sheet, rows } = done[i], { moves } = settle({ postings: booked(d, overpaid(d), purchase.deferredTax) });
    for (const id of Object.keys(sheet) as (keyof BalanceSheet)[]) near(sheet[id] - d.buyer[id], moves[`bs.${id}`] ?? 0, 1e-6);
    for (const r of rows) near(r.buyer + r.target + r.change, r.combined, 1e-6);
  }));
  it('has sources that equal uses', () => done.forEach(({ sources, uses, sheet, short }, i) => { near(sum(sources.map((x) => x.amount)), sum(uses.map((x) => x.amount)), 1e-9); near(short, Math.max(0, -sheet.cash), 1e-9); expect([...sources, ...uses].every((x) => x.amount > 0), `deal ${i}`).toBe(true); }));
  it('writes off every write-up, and settles the deferred tax once the tax return has caught up', () => done.forEach(({ purchase: p }) => {
    const { years, writeUps, deductible: d, taxRate, input } = p, total = (f: (y: (typeof years)[number]) => number) => sum(years.map(f));
    near(total((y) => y.cogs + y.depreciation + y.amortization), writeUps, 1e-6); near(total((y) => y.deducted), d.inventory + d.ppe + d.intangibles + d.goodwill, 1e-6); if (years.length) { near(years.at(-1)!.left, 0, 1e-6); near(years.at(-1)!.deferredTax, taxRate * d.goodwill, 1e-6); }
    if (p.kind !== 'stock') near(d.inventory + d.ppe + d.intangibles + d.goodwill, writeUps + p.goodwill - Math.min(p.goodwill, input.earnout ?? 0) - p.gap, 1e-6);
  }));
  it('follows each year through the accounting engine', () => done.slice(0, 200).forEach(({ purchase: p }) => {
    let owed = p.deferredTax;
    for (const y of p.years) {
      const m = settle({ postings: [dr('cogs', y.cogs), cr('inventory', y.cogs), dr('depreciation', y.depreciation), cr('ppe', y.depreciation, 'da'), dr('amortization', y.amortization), cr('intangibles', y.amortization, 'da')], tax: { rate: p.taxRate, taxable: -y.deducted, gap: 'dtl' } }).moves;
      near(m['is.netIncome'] ?? 0, y.netIncome, 1e-6); near(m['bs.cash'] ?? 0, y.saved, 1e-6); near(m['bs.dtl'] ?? 0, y.deferredTax - owed, 1e-6); owed = y.deferredTax;
    }
  }));
});

describe('agrees with the accounting engine’s own deals', () => {
  /** A buyer with plenty of cash, and a target made of exactly what the event says. */
  const rich = totalBs({ cash: 5000, commonStock: 1000, retained: 4000 });
  const same = (id: string, make: (v: Values) => Omit<OpeningInput, 'buyer'>): void => {
    const e = eventById(id);
    for (const v of [startValues(e), ...spread(e, 60)]) {
      const { moves } = e.walk(v, 0), { sheet } = openingBalance({ buyer: rich, ...make(v) });
      for (const line of Object.keys(sheet) as (keyof BalanceSheet)[]) near(sheet[line] - rich[line], moves[`bs.${line}`] ?? 0, 1e-6);
    }
  };
  const owns = (b: Partial<BalanceSheet>): BalanceSheet => { const s = totalBs(b); return totalBs({ ...b, commonStock: s.assets - s.claims }); };
  it('for cash', () => same('buy-company-cash', (v) => ({ price: v.price, target: owns({ ppe: v.equipment, inventory: v.inventory }) })));
  it('for shares', () => same('buy-company-stock', (v) => ({ price: v.price, stock: v.price, target: owns({ ppe: v.equipment }) })));
  it('for borrowed money', () => same('buy-company-debt', (v) => ({ price: v.price, debt: v.price, target: owns({ ppe: v.equipment }) })));
  it('with debt that comes along', () => same('buy-company-with-debt', (v) => ({ price: v.price, target: owns({ ppe: v.equipment, debt: v.debt }) })));
  it('with a customer list and deferred tax', () => same('buy-company-write-ups', (v) => ({ price: v.price, taxRate: v.tax, writeUps: { intangibles: v.intangibles, years: v.life }, target: owns({ ppe: v.ppe }) })));
  it('at a low price', () => same('bargain-purchase', (v) => ({ price: v.worth - v.saved, target: owns({ ppe: v.worth }) })));
  it('with an earnout', () => same('earnout', (v) => ({ price: v.cash, earnout: v.expected, target: owns({ ppe: v.equipment }) })));
  it('and its fees', () => { const e = eventById('deal-fees'), v = startValues(e), { moves } = e.walk(v, 0), without = openingBalance({ buyer: rich, target: owns({ ppe: 50 }), price: 80 }).sheet, fees = openingBalance({ buyer: rich, target: owns({ ppe: 50 }), price: 80, fees: { deal: v.amount } }).sheet; for (const line of ['cash', 'goodwill', 'retained', 'assets', 'claims'] as const) near(fees[line] - without[line], moves[`bs.${line}`] ?? 0); });
  it('in the first year of the customer list', () => { const e = eventById('buy-company-write-ups'); for (const v of [startValues(e), ...spread(e, 60)]) { const m = e.walk(v, 1).moves, r = runPurchase({ price: v.price, bookEquity: v.ppe, taxRate: v.tax, writeUps: { intangibles: v.intangibles, years: v.life } }), y = r.years[0]; near(y.amortization, m['is.amortization']); near(y.netIncome, m['is.netIncome']); near(y.deferredTax - r.deferredTax, m['bs.dtl']); near(y.saved, m['bs.cash'] ?? 0); } });
});

describe('what it says', () => {
  it('walks from the price to goodwill', () => {
    const steps = purchaseSteps(runPurchase(deal())), at = (label: string) => steps.find((s) => s.label === label)!;
    expect(steps.map((s) => s.label)).toEqual(['Price', 'Book equity', 'Old goodwill', 'Write-ups', 'Deferred tax', 'Net assets', 'Goodwill']); expect(at('Write-ups').say).toBe('The buyer counts everything at what it is worth. PP&E is worth $50m more than the books say and intangibles such as customer lists are worth $100m.');
    expect(at('Deferred tax')).toMatchObject({ value: -37.5, math: '25% * $150m = $37.5m' }); expect(at('Net assets').math).toBe('$200m - $50m + $150m - $37.5m = $262.5m'); expect(at('Goodwill')).toMatchObject({ value: 237.5, say: 'The buyer pays $500m for net assets worth $262.5m. The other $237.5m is goodwill.', math: '$500m - $262.5m = $237.5m' });
    expect(purchaseSteps(runPurchase(deal({ price: 200 }))).at(-1)).toMatchObject({ label: 'Gain', value: 62.5 }); near(sum(steps.filter((s) => ['Book equity', 'Old goodwill', 'Write-ups', 'Deferred tax'].includes(s.label)).map((s) => s.value)), 262.5);
  });
  it('says what happens afterwards', () => {
    expect(yearsAfter(runPurchase(deal()))).toBe('In year 1 the books write off $15m more than the target would have, so net income is $11.25m lower after tax at 25%. The tax return does not change, so no cash moves. The deferred tax liability shrinks by $3.75m in year 1 and is gone after 10 years.');
    expect(yearsAfter(runPurchase(deal({ kind: 'asset' })))).toBe('In year 1 the books write off $15m more than the target would have, so net income is $11.25m lower after tax at 25%. The tax return deducts $25m more, which saves $6.25m of cash tax. It writes goodwill off over 15 years while the books keep it, so a deferred tax liability builds up, to $50m by year 15.');
    expect(yearsAfter(runPurchase({ price: 10, bookEquity: 5 }))).toMatch(/^Nothing was written up/);
  });
  it('draws bars that end at goodwill, and lines that end at zero', () => {
    for (const d of [deal(), deal({ kind: 'election', oldDeferredTax: 15 }), deal({ price: 100, earnout: 20 }), deal({ writeUps: { ppe: -20, inventory: 5 } })]) { const r = runPurchase(d), c = goodwillChart(r); near(sum(c.steps.slice(0, -1).map((s) => s.value)), c.steps.at(-1)!.value, 1e-9); near(c.steps.at(-1)!.value, r.goodwill - r.bargain); expect(blockProblems({ type: 'chart', chart: c }, 'bars')).toEqual([]); }
    const c = unwindChart(runPurchase(deal())); expect(c.x).toEqual(range(11)); expect(c.series.map((s) => [s.values[0], s.values[10]])).toEqual([[150, 0], [37.5, 0]]); expect(blockProblems({ type: 'chart', chart: c }, 'lines')).toEqual([]);
  });
  it('writes every sentence by the rules', () => {
    const rng = new Rng('ppa words'), bad = new Set<string>(), whole = (x: number) => Math.round(x);
    for (let i = 0; i < 400; i++) {
      const d = anyDeal(rng), neat = rng.chance(0.5) ? d : { ...d, price: whole(d.price), writeUps: { ...d.writeUps, ppe: whole(d.writeUps?.ppe ?? 0), intangibles: whole(d.writeUps?.intangibles ?? 0) } }, { purchase: r, rows } = openingBalance(neat);
      for (const s of [...badSteps(purchaseSteps(r), 'steps'), ...badly(yearsAfter(r), 'after'), ...rows.flatMap((x) => (x.say ? badly(x.say, x.id) : []))]) bad.add(s);
    }
    for (const k of Object.keys(DEAL_KINDS) as DealKind[]) for (const s of [DEAL_KINDS[k].what, DEAL_KINDS[k].tax].flatMap((x) => badly(x, k))) bad.add(s);
    expect([...bad]).toEqual([]);
  });
  it('refuses what cannot be a deal, in plain words', () => {
    const says = (f: () => unknown): string => { try { f(); return 'fine'; } catch (e) { return (e as Error).message; } };
    for (const s of [() => runPurchase(deal({ price: -1 })), () => runPurchase(deal({ price: NaN })), () => runPurchase(deal({ taxRate: 1 })), () => runPurchase(deal({ writeUps: { intangibles: 10, years: 0 } })), () => openingBalance(both({ debt: -5 })), () => openingBalance(both({ target: { ...TARGET, cash: 90 } }))].map(says)) { expect(s).not.toBe('fine'); expect(badly(s)).toEqual([]); }
  });
});
