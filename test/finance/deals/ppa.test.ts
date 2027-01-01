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
import { badly, badSteps, near, shape } from './helpers';

/** $500m for a company with $200m of equity on its books, $50m of it old goodwill. PP&E is worth $50m more, and there are $100m of customer lists. */
const deal = (more: Partial<PurchaseInput> = {}): PurchaseInput => ({ price: 500, bookEquity: 200, oldGoodwill: 50, writeUps: { ppe: 50, intangibles: 100 }, ...more });

describe('goodwill by hand', () => {
  // 25% of 150 is 37.5. 200 - 50 + 150 - 37.5 = 262.5, and 500 - 262.5 = 237.5
  it('in a stock deal', () => { const r = runPurchase(deal()); near(r.deferredTax, 37.5); near(r.netAssets, 262.5); near(r.goodwill, 237.5); near(r.bargain, 0); expect(r.deductible).toEqual({ inventory: 0, ppe: 0, intangibles: 0, goodwill: 0 }); });
  // No deferred tax: 200 - 50 + 150 = 300
  it.each(['asset', 'election'] as const)('when the tax return starts again: %s', (kind) => { const r = runPurchase(deal({ kind })); near(r.deferredTax, 0); near(r.goodwill, 200); expect(r.deductible).toEqual({ inventory: 0, ppe: 50, intangibles: 100, goodwill: 200 }); });
  it('at another tax rate, and at none', () => { near(runPurchase(deal({ taxRate: 0.4 })).goodwill, 260); near(runPurchase(deal({ taxRate: 0 })).goodwill, 200); });
  it('is done with the target’s goods in a year', () => { const { years } = runPurchase({ price: 100, bookEquity: 80, writeUps: { inventory: 10 } }); expect(years.map((y) => [y.cogs, y.deferredTax, y.left])).toEqual([[10, 0, 0]]); });
  it('with no write-ups at all', () => { const r = runPurchase({ price: 500, bookEquity: 200 }); near(r.goodwill, 300); expect(r.years).toEqual([]); });
  // Its books hold 20 for tax put off. A stock deal keeps that. In an asset deal it goes, so net assets are 20 higher
  it('leaves old deferred tax in a stock deal, and takes it out otherwise', () => { near(runPurchase(deal({ oldDeferredTax: 20 })).goodwill, 237.5); near(runPurchase(deal({ oldDeferredTax: 20, kind: 'election' })).goodwill, 180); near(runPurchase(deal({ oldDeferredTax: -12, kind: 'asset' })).goodwill, 212); });
  it('counts an earnout from the first day', () => { near(runPurchase(deal({ earnout: 30 })).goodwill, 267.5); near(runPurchase(deal({ earnout: 30, kind: 'asset' })).deductible.goodwill, 200); });
  // Books of 200, and equipment worth 40 less. Tax saved later: 10. Net assets 170
  it('writes things down as well as up', () => { const r = runPurchase({ price: 300, bookEquity: 200, writeUps: { ppe: -40 } }); near(r.deferredTax, -10); near(r.goodwill, 130); near(r.years[0].netIncome, 3); near(r.years[9].deferredTax, 0); });
  it('books a gain when the price is low', () => { const r = runPurchase({ price: 80, bookEquity: 100 }); near(r.goodwill, 0); near(r.bargain, 20); const up = runPurchase({ price: 80, bookEquity: 60, writeUps: { intangibles: 40 } }); near(up.deferredTax, 10); near(up.bargain, 10); });
  // Worth 100 for 80, so the tax return starts 20 lower. 25% of that is 5, and the gain is 15. The 20 comes off what can be deducted for the list
  it('books a smaller gain when the tax return starts again at a low price', () => { const r = runPurchase({ price: 80, bookEquity: 60, writeUps: { intangibles: 40 }, kind: 'asset' }); near(r.gap, 20); near(r.deferredTax, 5); near(r.bargain, 15); expect(r.deductible).toEqual({ inventory: 0, ppe: 0, intangibles: 20, goodwill: 0 }); near(r.years[14].deferredTax, 0); });
  // The numbers of a published example, which is in the report: worth 290 for 230, so 15 of deferred tax, net assets of 275 and a gain of 45
  it('agrees with a published example of a low price', () => { const r = runPurchase({ price: 230, bookEquity: 290, kind: 'asset' }); near(r.gap, 60); near(r.deferredTax, 15); near(r.netAssets, 275); near(r.bargain, 45); });
  // Worth 60 + 20 + 40 = 120 for 90. The missing 30 takes the whole 20 off the list and 10 off the equipment
  it('takes a low price off intangibles before equipment', () => { const r = runPurchase({ price: 90, bookEquity: 60, writeUps: { intangibles: 20, ppe: 40 }, kind: 'asset' }); near(r.deferredTax, 7.5); near(r.bargain, 22.5); expect(r.deductible).toEqual({ inventory: 0, ppe: 30, intangibles: 0, goodwill: 0 }); });
  // Worth 100 for 90, and only equipment to take the 10 off
  it('takes a low price off equipment alone when there is nothing else', () => expect(runPurchase({ price: 90, bookEquity: 60, writeUps: { ppe: 40 }, kind: 'asset' }).deductible).toEqual({ inventory: 0, ppe: 30, intangibles: 0, goodwill: 0 }));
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
  // Worth 212 for 500, so 288 of goodwill over 15 years is 19.2 a year. The goods are sold in year 1, in the books and on the tax return
  it('deducts the write-up of goods in the year they are sold', () => { const { years } = runPurchase({ price: 500, bookEquity: 200, writeUps: { inventory: 12 }, kind: 'asset' }); near(years[0].deducted, 31.2); near(years[0].cogs, 12); near(years[0].deferredTax, 4.8); near(years[1].deducted, 19.2); near(years[1].cogs, 0); });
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
  it('talks about the target’s own stock only when it has some', () => {
    const said = (commonStock: number) => openingBalance({ buyer: totalBs({ cash: 100, commonStock: 100 }), target: totalBs({ ppe: 80, commonStock, retained: 80 - commonStock }), price: 80 }).rows.find((r) => r.id === 'commonStock')!.say;
    expect(said(0)).toBeUndefined(); for (const some of [0.5, 1, 80]) expect(said(some)).toBe('The target’s own stock goes, because the buyer holds all of it.');
  });
  it('keeps a line that the deal brings to zero', () => { const { rows } = openingBalance({ buyer: totalBs({ cash: 100, commonStock: 100 }), target: totalBs({ ppe: 80, commonStock: 80 }), price: 100 }); expect(rows.map((r) => [r.id, r.buyer, r.target, r.change, r.combined]).filter(([id]) => id === 'cash' || id === 'retained')).toEqual([['cash', 100, 0, -100, 0]]); });
  it('shows each line with what the deal does to it', () => {
    const { rows } = openingBalance(both()), at = (id: string) => rows.find((r) => r.id === id)!;
    expect(at('ppe')).toEqual({ id: 'ppe', name: 'PP&E', total: false, buyer: 500, target: 200, change: 40, combined: 740, say: 'The target’s buildings and equipment are worth $40m more than its books said.' });
    expect(at('goodwill').say).toBe('The target’s old goodwill of $30m goes. The buyer pays $150m more than the net assets are worth, and that is the new goodwill.'); expect(at('debt').say).toBe('The buyer borrows $250m, shown less the $5m it cost to raise. The target’s $100m of debt is repaid.'); expect(at('dtl').say).toBe('The books will write off $120m that the tax return cannot deduct. Tax at 25% on that is $30m.');
    expect(at('receivables')).toMatchObject({ change: 0 }); expect(at('receivables').say).toBeUndefined(); expect(rows.some((r) => r.id === 'leases')).toBe(false); expect(at('assets')).toMatchObject({ total: true, combined: 1227 });
  });
});

/** Amounts that meet exactly on paper can miss each other by a hair in binary. The answer has to be the one on paper. */
describe('landing exactly on a line', () => {
  it('finds no goodwill, no gain and no gap when the price is what the assets are worth', () => {
    for (let b = 501; b <= 700; b += 3) for (let w = 1; w <= 60; w += 7) for (const kind of ['stock', 'asset', 'election'] as const) {
      const book = b / 10, up = w / 10, r = runPurchase({ price: Number((book + up * (kind === 'stock' ? 0.75 : 1)).toFixed(6)), bookEquity: book, writeUps: { ppe: up }, kind }), steps = purchaseSteps(r); expect([r.goodwill, r.bargain, kind === 'stock' ? 0 : r.gap], `${book} ${up} ${kind}`).toEqual([0, 0, 0]);
      expect(steps.at(-1)!.say).toBe('The buyer pays exactly what the net assets are worth, so there is no goodwill.'); if (kind !== 'stock') { expect(r.deductible).toEqual({ inventory: 0, ppe: up, intangibles: 0, goodwill: 0 }); expect(steps.find((s) => s.label === 'Deferred tax')!.say).toBe('The tax return starts again at the same values as the books, so there is no gap between the two and no deferred tax.'); }
    }
  });
  it('cancels write-ups against write-downs to nothing', () => {
    for (let a = 1; a <= 30; a++) for (const c of [1, 2, 7]) { const r = runPurchase({ price: 50, bookEquity: 30, writeUps: { ppe: a / 10, ppeYears: 1, intangibles: c / 10, years: 1, inventory: -(a + c) / 10 } }); expect([r.writeUps, r.gap, r.deferredTax]).toEqual([0, 0, 0]); expect(purchaseSteps(r).some((s) => s.label === 'Deferred tax')).toBe(false); expect(yearsAfter(r)).toBe('Some things were written up and others down, and in year 1 the two cancel out, so net income stays as it was. The tax return does not change, so no cash moves.'); }
  });
  // The earnout is all there is to deduct over 15 years, and it has not been paid yet
  it('deducts no goodwill when all of it is an earnout', () => { for (let e = 1; e <= 60; e++) { const r = runPurchase({ price: 50.1, bookEquity: 50.1, earnout: e / 10, kind: 'asset' }); expect(r.deductible.goodwill).toBe(0); expect(r.years).toEqual([]); } });
  it('leaves cash alone when new debt and shares pay for the deal exactly', () => {
    const buyer = totalBs({ cash: 40, commonStock: 40 }), target = totalBs({ ppe: 20, commonStock: 20 });
    for (let p = 201; p <= 260; p++) { const r = openingBalance({ buyer, target, price: p / 10, stock: 10.3, debt: Number((p / 10 - 10.3 + 0.7).toFixed(6)), fees: { deal: 0.7 } }), cash = r.rows.find((x) => x.id === 'cash')!; expect([cash.change, cash.say, r.short]).toEqual([0, undefined, 0]); expect(r.sources.map((s) => s.label)).toEqual(['New debt', 'New shares']); expect(r.uses.map((u) => u.label)).toEqual(['Paid to the sellers', 'Fees for advice']); }
  });
});

describe('companies of any size', () => {
  const K = 1000, sheet = (b: BalanceSheet): BalanceSheet => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v / K])) as unknown as BalanceSheet, part = (x: number | undefined) => (x === undefined ? undefined : x / K);
  const small = (d: OpeningInput): OpeningInput => ({ ...d, buyer: sheet(d.buyer), target: sheet(d.target), price: d.price / K, earnout: part(d.earnout), debt: part(d.debt), stock: part(d.stock), fees: { ...d.fees, deal: part(d.fees?.deal) }, writeUps: { ...d.writeUps, ppe: part(d.writeUps?.ppe), intangibles: part(d.writeUps?.intangibles), inventory: part(d.writeUps?.inventory) } });
  it.each<[string, Partial<OpeningInput>]>([
    ['a stock deal', { earnout: 30 }], ['an election', { kind: 'election' }], ['a low price', { price: 90 }], ['a low price with a new start for tax', { price: 90, kind: 'asset' }], ['things worth less', { writeUps: { ppe: -40, intangibles: -20, inventory: 15 } }], ['a tax return with less to deduct', { price: 170, kind: 'asset', writeUps: { ppe: -90 } }], ['nothing but cash', { debt: 0, stock: 0, fees: {} }], ['too much money', { debt: 700 }],
  ])('come out at a thousandth of every amount, in the same words: %s', (_, more) => {
    const d = both({ ...more, target: totalBs({ cash: 20, receivables: 60, inventory: 40, ppe: 200, goodwill: 30, dta: 16, payables: 50, revolver: 12, debt: 88, dtl: 26, preferred: 24, commonStock: 40, retained: 126 }) }), a = openingBalance(d), b = openingBalance(small(d)), said = (r: ReturnType<typeof openingBalance>) => [...r.rows.map((x) => [x.id, x.say ? shape(x.say) : '']), ...purchaseSteps(r.purchase).map((x) => [x.label, shape(x.say), shape(x.math ?? '')]), ['after', shape(yearsAfter(r.purchase))], ...goodwillChart(r.purchase).steps.map((x) => [x.label, String(x.total)]), ...r.uses.map((x) => [x.label]), ...r.sources.map((x) => [x.label])];
    expect(said(b)).toEqual(said(a)); for (const [i, r] of a.rows.entries()) near(b.rows[i].combined * K, r.combined, 1e-5); goodwillChart(a.purchase).steps.forEach((x, i) => near(goodwillChart(b.purchase).steps[i].value * K, x.value, 1e-5)); [...a.uses, ...a.sources].forEach((x, i) => near([...b.uses, ...b.sources][i].amount * K, x.amount, 1e-5));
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
    near(total((y) => y.cogs + y.depreciation + y.amortization), writeUps, 1e-6); near(total((y) => y.deducted), d.inventory + d.ppe + d.intangibles + d.goodwill + p.regained, 1e-6); near(p.regained * taxRate, p.oldTaxGone, 1e-6); if (years.length) near(years.at(-1)!.left, 0, 1e-6);
    if (p.kind === 'stock') { expect(p.regained).toBe(0); if (years.length) near(years.at(-1)!.deferredTax, 0, 1e-6); return; }
    // Everything but goodwill is worth this much. The tax return hands out the price, without an earnout, so it can write off this much more than the target’s books had. Accountants count the earnout as if it had been paid, and what the tax return still misses because of that is tax saved later
    const worth = p.netAssets + p.deferredTax, handed = writeUps + input.price - worth; near(d.inventory + d.ppe + d.intangibles + d.goodwill, handed, 1e-6); if (years.length) near(years.at(-1)!.deferredTax, taxRate * (input.price - worth + p.gap), 1e-6);
  }));
  it('follows each year through the accounting engine', () => done.slice(0, 200).forEach(({ purchase: p }) => {
    let owed = p.deferredTax;
    for (const y of p.years) {
      const m = settle({ postings: [dr('cogs', y.cogs), cr('inventory', y.cogs), dr('depreciation', y.depreciation), cr('ppe', y.depreciation, 'da'), dr('amortization', y.amortization), cr('intangibles', y.amortization, 'da')], tax: { rate: p.taxRate, taxable: -y.deducted, gap: 'dtl' } }).moves;
      near(m['is.netIncome'] ?? 0, y.netIncome, 1e-6); near(m['bs.cash'] ?? 0, y.saved, 1e-6); 
      // The target alone would have paid off its old deferred tax at the pace at which that is deducted again
      const again = (p.regained / (p.input.ppeTaxYears ?? p.input.writeUps?.ppeYears ?? 10)) * (y.year <= (p.input.ppeTaxYears ?? p.input.writeUps?.ppeYears ?? 10) ? 1 : 0); near(m['bs.dtl'] ?? 0, y.deferredTax - owed + p.taxRate * again, 1e-6); owed = y.deferredTax;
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
  it('chooses its words by what happens', () => {
    const at = (d: PurchaseInput, label: string) => { const s = purchaseSteps(runPurchase(d)).find((x) => x.label === label)!; return [s.value, s.say, s.math]; };
    // Written down in a stock deal: 40 and 20 less, 5 more. The tax return still has 55 to deduct
    const down: PurchaseInput = { price: 300, bookEquity: 200, writeUps: { ppe: -40, intangibles: -20, inventory: 5 } };
    expect(at(down, 'Write-ups')).toEqual([-55, 'The buyer counts everything at what it is worth. PP&E is worth $40m less than the books say, intangibles are worth $20m less than the books say, and inventory is worth $5m more than the books say.', '-$40m - $20m + $5m = -$55m']);
    expect(at(down, 'Deferred tax')).toEqual([13.75, 'The books now show $55m less than the tax return can still deduct. Tax at 25% on that is $13.75m saved later, which is an asset now.', '25% * $55m = $13.75m']);
    expect(yearsAfter(runPurchase(down))).toBe('In year 1 the books write off $1m less than the target would have, so net income is $0.75m higher after tax at 25%. The tax return does not change, so no cash moves. The deferred tax asset shrinks by $0.25m in year 1 and is gone after 10 years.');
    // Worth 120 for 90, with the tax return starting again
    const low: PurchaseInput = { price: 90, bookEquity: 60, writeUps: { intangibles: 20, ppe: 40 }, kind: 'asset' };
    expect(at(low, 'Deferred tax')).toEqual([-7.5, 'The price is $30m less than all of this is worth, so the tax return starts that far below the books. Tax at 25% on it is $7.5m, which is a liability.', '25% * $30m = $7.5m']);
    expect(at(low, 'Gain')).toEqual([22.5, 'The buyer pays $90m for net assets worth $112.5m. Goodwill cannot be negative, so the $22.5m is a gain on the income statement that day.', '$112.5m - $90m = $22.5m']);
    expect(at(deal({ earnout: 30 }), 'Price')).toEqual([530, 'The buyer pays $500m now and may have to pay more later. That promise is worth $30m today, so the price is $530m.', '$500m + $30m = $530m']); expect(at(deal(), 'Price')).toEqual([500, 'The buyer pays $500m.', undefined]);
    expect(at(deal({ kind: 'asset' }), 'Deferred tax')).toEqual([0, 'The tax return starts again at the same values as the books, so there is no gap between the two and no deferred tax.', undefined]); expect(purchaseSteps(runPurchase({ price: 250, bookEquity: 200, kind: 'asset' })).map((s) => s.label)).toEqual(['Price', 'Book equity', 'Net assets', 'Goodwill']);
    expect(at(deal({ kind: 'asset', oldDeferredTax: 20 }), 'Old deferred tax')).toEqual([20, 'The target’s books owe $20m for tax it put off. The tax return starts again at the price, so the buyer never gets that bill and the amount goes back on.', undefined]); expect(at(deal({ kind: 'asset', oldDeferredTax: -12 }), 'Old deferred tax')).toEqual([-12, 'The target was counting on $12m of tax savings from its past. They do not pass to the buyer, so they come off.', undefined]);
    // An asset deal that loses more depreciation than goodwill brings in: -200 over 10 years and 150 over 15
    expect(yearsAfter(runPurchase({ price: 350, bookEquity: 400, writeUps: { ppe: -200 }, kind: 'asset' }))).toBe('In year 1 the books write off $20m less than the target would have, so net income is $15m higher after tax at 25%. The tax return deducts $10m less, which costs $2.5m of cash tax. It writes goodwill off over 15 years while the books keep it, so a deferred tax liability builds up, to $37.5m by year 15.');
  });
  it('says when a write-up is gone: in one year, or over many', () => { const tax = (writeUps: PurchaseInput['writeUps']) => purchaseSteps(runPurchase({ price: 300, bookEquity: 200, writeUps })).find((s) => s.label === 'Deferred tax')!.say; expect(tax({ inventory: 20 })).toBe('The books will write this off in year 1, and the tax return will not. Tax at 25% on $20m is $5m, and it goes on as a liability now.'); expect(tax({ inventory: 20, ppe: 40 })).toBe('The books will write these off over the years, and the tax return will not. Tax at 25% on $60m is $15m, and it goes on as a liability now.'); });
  it('finds words for the days when things come out even', () => {
    const at = (d: PurchaseInput) => purchaseSteps(runPurchase(d));
    expect(at({ price: 200, bookEquity: 200 }).at(-1)).toMatchObject({ label: 'Goodwill', value: 0, say: 'The buyer pays exactly what the net assets are worth, so there is no goodwill.' }); expect([{ ppe: 50 }, { ppe: 50, intangibles: 20 }, { ppe: 50, intangibles: 20, inventory: -5 }].map((writeUps) => at({ price: 300, bookEquity: 200, writeUps }).find((x) => x.label === 'Write-ups')!.math)).toEqual([undefined, '$50m + $20m = $70m', '$50m + $20m - $5m = $65m']);
    // Half a million for a company that owes ten million more than it has
    expect([0.5, 0].map((price) => at({ price, bookEquity: -10 }).at(-1)!.say)).toEqual(['The buyer pays $0.5m for a company that owes $10m more than everything it has is worth. Both amounts end up in goodwill, $10.5m in all.', 'The buyer pays nothing for a company that owes $10m more than everything it has is worth. All of that is goodwill.']);
    // Worth 80 for 60: all of the write-up is lost for tax, so the tax return has nothing to deduct
    expect(yearsAfter(runPurchase({ price: 60, bookEquity: 60, writeUps: { ppe: 20 }, kind: 'asset' }))).toBe('In year 1 the books write off $2m more than the target would have, so net income is $1.5m lower after tax at 25%. The tax return deducts the same as before, so no cash moves.');
    const cancel = 'Some things were written up and others down, and in year 1 the two cancel out, so net income stays as it was. The tax return does not change, so no cash moves.'; expect(yearsAfter(runPurchase({ price: 300, bookEquity: 200, writeUps: { ppe: 20, intangibles: -20 } }))).toBe(cancel); expect(yearsAfter(runPurchase({ price: 300, bookEquity: 200, writeUps: { ppe: 20, ppeYears: 10, intangibles: -40, years: 20 } }))).toBe(`${cancel} The deferred tax asset stays at $5m in year 1 and is gone after 20 years.`); expect(yearsAfter(runPurchase({ price: 300, bookEquity: 200, writeUps: { ppe: 40, ppeYears: 20, intangibles: -20, years: 10 } }))).toBe(`${cancel} The deferred tax liability stays at $5m in year 1 and is gone after 20 years.`); expect(badly(cancel)).toEqual([]);
    expect(yearsAfter(runPurchase({ price: 275, bookEquity: 200, kind: 'asset' }))).toBe('Nothing was written up, and goodwill is not amortized, so net income stays as it was. The tax return deducts $5m more, which saves $1.25m of cash tax. It writes goodwill off over 15 years while the books keep it, so a deferred tax liability builds up, to $18.75m by year 15.');
  });
  it('finds words for a company that is worth nothing without its goodwill, or less', () => {
    const end = (price: number, bookEquity: number, more: Partial<PurchaseInput> = {}) => { const s = purchaseSteps(runPurchase({ price, bookEquity, ...more })).at(-1)!; return [s.label, s.value, s.say, s.math]; };
    expect(end(100, 0)).toEqual(['Goodwill', 100, 'The buyer pays $100m for net assets worth nothing, so all of it is goodwill.', undefined]);
    expect(end(100, -20)).toEqual(['Goodwill', 120, 'The buyer pays $100m for a company that owes $20m more than everything it has is worth. Both amounts end up in goodwill, $120m in all.', '$100m + $20m = $120m']); expect(end(0, -20)).toEqual(['Goodwill', 20, 'The buyer pays nothing for a company that owes $20m more than everything it has is worth. All of that is goodwill.', undefined]);
    expect(end(0, 50)).toEqual(['Gain', 50, 'The buyer pays nothing for net assets worth $50m. Goodwill cannot be negative, so the $50m is a gain on the income statement that day.', undefined]);
    const says = purchaseSteps(runPurchase({ price: 0, earnout: 30, bookEquity: 0 })).map((s) => s.say); expect(says).toEqual(['The buyer pays nothing now and may have to pay later. That promise is worth $30m today, so the price is $30m.', 'On the target’s own books, its equity is zero.', 'Everything the buyer can name, less everything the target owes, is worth nothing.', 'The buyer pays $30m for net assets worth nothing, so all of it is goodwill.']);
  });
  it('leaves tax out of it when the rate is 0%', () => {
    const at = purchaseSteps(runPurchase(deal({ taxRate: 0 }))).find((s) => s.label === 'Deferred tax')!; expect([at.value, at.say, at.math]).toEqual([0, 'The tax rate is 0%, so there is no deferred tax.', undefined]);
    const after = (d: Partial<PurchaseInput>) => yearsAfter(runPurchase(deal({ taxRate: 0, ...d }))); expect(after({})).toBe('In year 1 the books write off $15m more than the target would have, so net income is $15m lower. The tax return does not change, so no cash moves.');
    expect(after({ kind: 'asset' })).toBe('In year 1 the books write off $15m more than the target would have, so net income is $15m lower. The tax rate is 0%, so deductions save nothing and no cash moves.'); expect(after({ writeUps: { ppe: -40 } })).toBe('In year 1 the books write off $4m less than the target would have, so net income is $4m higher. The tax return does not change, so no cash moves.');
  });
  it('says nothing about things the target never had', () => {
    // The buyer has some of everything: 852 of assets, 385 owed or paid in, and 467 of past profits. The target is equipment and stock
    const buyer = totalBs({ cash: 300, ppe: 500, goodwill: 40, dta: 12, accrued: 10, revolver: 30, debt: 200, dtl: 20, preferred: 25, commonStock: 100, retained: 467 }), said = (d: Partial<OpeningInput>) => Object.fromEntries(openingBalance({ buyer, target: totalBs({ ppe: 100, commonStock: 100 }), price: 150, kind: 'asset', refinance: true, ...d }).rows.filter((r) => r.say).map((r) => [r.id, r.say]));
    const stock = { commonStock: 'The buyer takes over assets and debts. The sellers keep the old company, its shares included.' }, goodwill = { goodwill: 'The buyer pays $50m more than the net assets are worth, and that is the new goodwill.' };
    expect(said({})).toEqual({ ...stock, ...goodwill, cash: 'All $150m is paid in cash.' }); for (const kind of ['stock', 'election'] as const) expect(said({ kind })).toEqual({ commonStock: 'The target’s own stock goes, because the buyer holds all of it.', ...goodwill, cash: 'All $150m is paid in cash.' }); expect(said({ price: 100 })).toEqual({ ...stock, cash: 'All $100m is paid in cash.' }); expect(said({ debt: 150 })).toEqual({ ...stock, ...goodwill, debt: 'The buyer borrows $150m.' });
  });
  it('says why each line of the balance sheet moves', () => {
    /** Preferred stock, a drawn revolver, past losses, and deferred tax on both sides: 92 of equity, 9 of it tax savings still to come. */
    const odd = totalBs({ cash: 5, ppe: 100, intangibles: 30, dta: 15, revolver: 12, debt: 40, dtl: 6, preferred: 10, commonStock: 90, retained: -8 }), said = (d: Partial<OpeningInput>) => Object.fromEntries(openingBalance({ buyer: BUYER, target: odd, price: 60, ...d }).rows.filter((r) => r.say).map((r) => [r.id, r.say]));
    const always = { preferred: 'The price pays the target’s preferred holders too.', commonStock: 'The target’s own stock goes, because the buyer holds all of it.' };
    // Worth 92 - 9 - 10 = 73 for 67 in all: 6 short, 1.5 of tax on it, and a gain of 4.5
    expect(said({ kind: 'election', refinance: true, earnout: 7, writeUps: { intangibles: -10 } })).toEqual({
      ...always, cash: 'All $112m is paid in cash.', intangibles: 'The target’s intangibles are worth $10m less than its books said.', dta: 'The target’s old tax savings do not pass to the buyer.', accrued: 'The buyer may have to pay the sellers more later, and that promise is worth $7m today.',
      revolver: 'The $12m the target had drawn on its revolver is repaid.', debt: 'The target’s $40m of debt is repaid.', dtl: 'The tax return starts again at the price, so the $6m the target owed for tax it put off goes. The price is low. Once the later payment is made too, the tax return is still $6m below the books. Tax at 25% on that is $1.5m.',
      retained: 'The target’s past losses go with the rest of its equity. Paying less than the net assets are worth is a gain of $4.5m.',
    });
    expect(said({ stock: 20 }).cash).toBe('New shares do not cover all of it, so $40m comes out of cash.'); expect(said({ debt: 45 }).cash).toBe('New debt does not cover all of it, so $15m comes out of cash.'); expect(said({ stock: 70 }).cash).toBe('New shares bring in $10m more than the deal costs, and that stays in cash.');
    // Equipment worth 20 less: 92 - 20 + 5 is 77, and 150 is 73 more than that
    expect(said({ price: 150, debt: 300, writeUps: { ppe: -20 } })).toEqual({ ...always, cash: 'New debt brings in $150m more than the deal costs, and that stays in cash.', ppe: 'The target’s buildings and equipment are worth $20m less than its books said.', goodwill: 'The buyer pays $73m more than the net assets are worth, and that is the new goodwill.', dta: 'The tax return can still deduct what the books wrote down, which will save $5m.', debt: 'The buyer borrows $300m.', retained: 'The target’s past losses go with the rest of its equity.' });
    const { rows } = openingBalance(both({ fees: { deal: 8 } })), at = (id: string) => rows.find((r) => r.id === id)!.say; expect(at('cash')).toBe('New debt and new shares do not cover all of it, so $158m comes out of cash.'); expect(at('commonStock')).toBe('The target’s own stock goes, because the buyer holds all of it. The buyer issues new shares worth $100m to pay for the deal.');
    // Assets and debts change hands, and the company that sold them keeps its owners and its past
    const old = 'The buyer takes over assets and debts. The sellers keep the old company, its'; expect(said({ kind: 'asset', price: 90 })).toMatchObject({ preferred: `${old} preferred stock included.`, commonStock: `${old} shares included.`, retained: `${old} past losses included.` }); expect(openingBalance(both({ kind: 'asset', fees: { deal: 8 } })).rows.find((r) => r.id === 'retained')!.say).toBe(`${old} past profits included. Fees of $8m for advice are an expense that day.`);
    // A fund pays cash for these shares, and the sellers get the cash
    expect(openingBalance(both({ buyer: totalBs({}), price: 350, debt: 100, stock: 300, refinance: false })).rows.find((r) => r.id === 'commonStock')!.say).toMatch(/ The buyer issues new shares worth \$300m to pay for the deal\.$/);
    expect(at('retained')).toBe('The target’s past profits are part of what the buyer paid for, so they go. Fees of $8m for advice are an expense that day.'); expect(at('intangibles')).toBe('Customer lists, brands and the like are worth $80m, and now they go on the books.');
  });
  it('says what happens afterwards', () => {
    expect(yearsAfter(runPurchase(deal()))).toBe('In year 1 the books write off $15m more than the target would have, so net income is $11.25m lower after tax at 25%. The tax return does not change, so no cash moves. The deferred tax liability shrinks by $3.75m in year 1 and is gone after 10 years.');
    expect(yearsAfter(runPurchase(deal({ kind: 'asset' })))).toBe('In year 1 the books write off $15m more than the target would have, so net income is $11.25m lower after tax at 25%. The tax return deducts $25m more, which saves $6.25m of cash tax. It writes goodwill off over 15 years while the books keep it, so a deferred tax liability builds up, to $50m by year 15.');
    expect(yearsAfter(runPurchase({ price: 10, bookEquity: 5 }))).toMatch(/^Nothing was written up/);
    expect(yearsAfter(runPurchase({ price: 100, bookEquity: 80, writeUps: { inventory: 10 } }))).toMatch(/ The deferred tax liability is gone by the end of year 1\.$/);
  });
  /** The part about deferred tax: what comes after the sentence about cash. */
  const later = (d: PurchaseInput): string => { const s = yearsAfter(runPurchase(d)), at = /(cash moves|cash tax)\.( |$)/.exec(s)!; expect(badly(s)).toEqual([]); return s.slice(at.index + at[0].length); }, writes = 'It writes goodwill off over 15 years while the books keep it, so';
  it('follows deferred tax that turns around on the way: a deal for the shares', () => {
    // 40 over 5 years up and 20 over 10 down: 20 at first, then 14, 8, 2, -4, -10, and 2 less each year from there. Tax on 6 is 1.5, and on 10 it is 2.5
    expect(later({ price: 300, bookEquity: 200, writeUps: { intangibles: 40, years: 5, ppe: -20, ppeYears: 10 } })).toBe('The deferred tax liability shrinks by $1.5m in year 1. In year 4 it turns into an asset, $2.5m at its largest, and that is gone after 10 years.');
    // Goods 25 up, equipment 20 down: 5 at first, and 18 the other way once the goods are sold
    expect(later({ price: 300, bookEquity: 200, writeUps: { inventory: 25, ppe: -20, ppeYears: 10 } })).toBe('The deferred tax liability turns into an asset in year 1, $4.5m at its largest, and that is gone after 10 years.');
    expect(later({ price: 300, bookEquity: 200, writeUps: { inventory: -25, ppe: 20, ppeYears: 10 } })).toBe('The deferred tax asset turns into a liability in year 1, $4.5m at its largest, and that is gone after 10 years.');
    // 30 of goods, 20 less over 3 years, 10 more over 10: 20, then -4.3, then 1.3
    expect(later({ price: 300, bookEquity: 200, writeUps: { inventory: 30, ppe: -20, ppeYears: 3, intangibles: 10 } })).toBe('The deferred tax liability changes sides more than once on the way, and is gone after 10 years.');
    // 10 less over 2 years and 40 more over 20: in year 1 the books write off 3 less than before
    expect(later({ price: 300, bookEquity: 200, writeUps: { ppe: -10, ppeYears: 2, intangibles: 40, years: 20 } })).toBe('The deferred tax liability grows by $0.75m in year 1 and is gone after 20 years.');
  });
  it('and a deal for the assets', () => {
    // 100 of goodwill. The tax return takes 400 / 15 a year and the books 15: 175 ahead after 15 years, then the books catch up by 75
    expect(later({ price: 500, bookEquity: 100, kind: 'asset', writeUps: { intangibles: 300, years: 20 } })).toBe(`It spreads goodwill and intangibles over 15 years. The books keep the goodwill and take 20 years over the rest, so there is a deferred tax liability, $43.75m at its largest in year 15 and $25m by year 20.`);
    // The write-down of 10 cancels the goodwill of 10 on the tax return, and the books still take it in year 1
    expect(later({ price: 0, bookEquity: 0, oldGoodwill: 20, kind: 'asset', writeUps: { ppe: 20, intangibles: -10, years: 1 } })).toBe('It spreads goodwill and the lower value of the intangibles over 15 years. The books keep the goodwill and take 1 year over the rest, so there is a deferred tax liability, $2.5m by year 15.');
    // The books take 60 a year for 5 years: 300 against 133.3 is 166.7 behind. In year 12 the tax return has taken 320
    expect(later({ price: 500, bookEquity: 100, kind: 'asset', writeUps: { intangibles: 300, years: 5 } })).toBe('At first the books write off more than the tax return, so there is a deferred tax asset, $41.7m at its largest in year 5. But the tax return also writes goodwill off, over 15 years, and the books keep it. So from year 12 there is a deferred tax liability, $25m by year 15.');
    // Equipment goes at once for tax, a list of customers in five years in the books, and 20 of goodwill: 51.3 ahead, 143.3 behind, and 20 ahead at the end
    expect(later({ price: 520, bookEquity: 100, kind: 'asset', ppeTaxYears: 1, writeUps: { ppe: 100, intangibles: 300, years: 5 } })).toBe('The books and the tax return write things off at different speeds, so the deferred tax changes sides on the way. By year 15 it is a liability of $5m, because the tax return has written goodwill off and the books have not.');
  });
  it('deducts again what the old tax return had used up, and not what it still had', () => {
    // Equity of 90 with 10 of deferred tax that goes: worth 100. The old tax return was 10 / 25% = 40 further along than the books, and the new one starts at 100
    const up = runPurchase({ price: 100, bookEquity: 90, oldDeferredTax: 10, kind: 'asset' }), saved = (r: typeof up) => sum(r.years.map((y) => y.saved)); expect([up.regained, up.gap, up.deferredTax, up.goodwill]).toEqual([40, 0, 0, 0]); expect(up.years).toHaveLength(10); near(up.years[0].deducted, 4); near(saved(up), 10); expect(up.years.every((y) => y.deferredTax === 0 && y.netIncome === 0)).toBe(true);
    expect(yearsAfter(up)).toBe('Nothing was written up, and goodwill is not amortized, so net income stays as it was. The tax return deducts $4m more, which saves $1m of cash tax. The target’s old tax return had already used up $40m of deductions, and the new one gets them again.');
    const down = runPurchase({ price: 100, bookEquity: 130, oldDeferredTax: -30, kind: 'election', ppeTaxYears: 5 }); expect([down.regained, down.goodwill]).toEqual([-120, 0]); near(saved(down), -30); expect(down.years).toHaveLength(5);
    expect(yearsAfter(down)).toBe('Nothing was written up, and goodwill is not amortized, so net income stays as it was. The tax return deducts $24m less, which costs $6m of cash tax. The target’s old tax return still had $120m to deduct that was gone from its books. The new one does not get that.');
    // In a stock deal the old tax return carries on, and with no tax there is nothing behind it
    expect([runPurchase({ price: 100, bookEquity: 90, oldDeferredTax: 10 }).regained, runPurchase({ price: 100, bookEquity: 90, oldDeferredTax: 10, kind: 'asset', taxRate: 0 }).regained]).toEqual([0, 0]); expect(badly(yearsAfter(up))).toEqual([]); expect(badly(yearsAfter(down))).toEqual([]);
  });
  // Worth 230 against a price of 150 and 50 later. The tax return starts at the 150 and gets the 50 when it is paid, which leaves it 30 behind
  it('counts a later payment when it says how far the tax return is behind', () => {
    const r = runPurchase({ price: 150, earnout: 50, bookEquity: 200, writeUps: { ppe: 30 }, kind: 'asset' }), now = runPurchase({ price: 200, bookEquity: 200, writeUps: { ppe: 30 }, kind: 'asset' }), tax = (x: typeof r) => purchaseSteps(x).find((s) => s.label === 'Deferred tax')!; expect([r.gap, r.deferredTax, now.gap]).toEqual([30, 7.5, 30]);
    expect(tax(r).say).toBe('Even with the later payment, the price is $30m less than all of this is worth. The tax return starts at the price, so it will be that far below the books once everything is paid, and accountants count it that way from the first day. Tax at 25% on it is $7.5m, which is a liability.');
    expect(tax(now).say).toBe('The price is $30m less than all of this is worth, so the tax return starts that far below the books. Tax at 25% on it is $7.5m, which is a liability.'); near(r.years[0].deducted, -5); // 150 is 50 less than the 200 the old tax return had, over ten years
  });
  it('leaves an earnout out of the deductions until it is paid, and still has no deferred tax on the day', () => {
    // Worth 450 for 380 now and 100 later, so 30 of goodwill. The tax return has 380 to hand out: nothing for goodwill, nothing for the list of 50, and 20 less for the equipment
    const r = runPurchase({ price: 380, bookEquity: 400, earnout: 100, kind: 'asset', writeUps: { intangibles: 50 } }); expect([r.goodwill, r.gap, r.deferredTax]).toEqual([30, 0, 0]); expect(r.deductible).toEqual({ inventory: 0, ppe: -20, intangibles: 0, goodwill: 0 });
    expect(purchaseSteps(r).find((s) => s.label === 'Deferred tax')!.say).toBe('The tax return starts again at the price, the same as the books. The later payment joins it once it is paid, and until then accountants treat it as if it had been, so there is no deferred tax.');
    expect(later({ price: 380, bookEquity: 400, earnout: 100, kind: 'asset', writeUps: { intangibles: 50 } })).toBe('The later payment is not in these deductions. By year 10 there is a deferred tax asset of $17.5m, for what the tax return can write off once it is paid.');
  });
  it('draws bars that end at goodwill, and lines that end at zero', () => {
    for (const d of [deal(), deal({ kind: 'election', oldDeferredTax: 15 }), deal({ price: 100, earnout: 20 }), deal({ writeUps: { ppe: -20, inventory: 5 } })]) { const r = runPurchase(d), c = goodwillChart(r); near(sum(c.steps.slice(0, -1).map((s) => s.value)), c.steps.at(-1)!.value, 1e-9); near(c.steps.at(-1)!.value, r.goodwill - r.bargain); expect(blockProblems({ type: 'chart', chart: c }, 'bars')).toEqual([]); }
    expect(goodwillChart(runPurchase(deal())).steps).toEqual([{ label: 'Price', value: 500, total: true }, { label: 'Book equity', value: -200 }, { label: 'Old goodwill', value: 50 }, { label: 'PP&E', value: -50 }, { label: 'Intangibles', value: -100 }, { label: 'New deferred tax', value: 37.5 }, { label: 'Goodwill', value: 237.5, total: true }]);
    expect(goodwillChart(runPurchase({ price: 80, bookEquity: 100 })).steps).toEqual([{ label: 'Price', value: 80, total: true }, { label: 'Book equity', value: -100 }, { label: 'Gain', value: -20, total: true }]);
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
  it('works, and finds words, for 600 deals of round numbers', () => {
    const rng = new Rng('round ppa'), pick = <T>(...xs: T[]): T => rng.pick(xs), bad = new Set<string>();
    for (let i = 0; i < 600; i++) {
      const r = runPurchase({ price: pick(0, 50, 100, 500), bookEquity: pick(-50, 0, 50, 100), earnout: pick(0, 0, 25), oldGoodwill: pick(0, 20), oldDeferredTax: pick(0, 10, -10), taxRate: pick(0, 0.25), kind: pick<DealKind>('stock', 'asset', 'election'), writeUps: { ppe: pick(0, 20, -20), intangibles: pick(0, 40, -10), inventory: pick(0, 10, -10), years: pick(1, 5, 15), ppeYears: pick(1, 8) }, ppeTaxYears: pick(undefined, 1) });
      for (const s of [...badSteps(purchaseSteps(r)), ...badly(yearsAfter(r))]) bad.add(s); near(r.goodwill - r.bargain, r.paid - r.netAssets, 1e-9);
    }
    expect([...bad]).toEqual([]);
  });
  it('refuses what cannot be a deal, in plain words', () => {
    const says = (f: () => unknown): string => { try { f(); return 'fine'; } catch (e) { return (e as Error).message; } };
    for (const s of [() => runPurchase(deal({ price: -1 })), () => runPurchase(deal({ price: NaN })), () => runPurchase(deal({ taxRate: 1 })), () => runPurchase(deal({ writeUps: { intangibles: 10, years: 0 } })), () => openingBalance(both({ debt: -5 })), () => openingBalance(both({ target: { ...TARGET, cash: 90 } }))].map(says)) { expect(s).not.toBe('fine'); expect(badly(s)).toEqual([]); }
  });
});
