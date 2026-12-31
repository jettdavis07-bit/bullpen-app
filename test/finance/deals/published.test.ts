/**
 * Deals that other people worked out and published, put through the engines, so that not every answer in these tests is my own. Only the numbers are
 * theirs, and docs/reports/f3.md says where each one comes from. They print rounded numbers, so a check is as exact as what they print.
 */
import { describe, expect, it } from 'vitest';
import { bisect, roundTo, sum } from '~/core/num';
import { loan, paperLbo, runLbo, valueBridge, type LboInput } from '~/finance/lbo';
import { highestPremium, runMerger, synergiesToBreakEven, valueSplit, yields, type MergerInput, type MergerYear } from '~/finance/merger';
import { runPurchase } from '~/finance/ppa';
import { returnsDated, returnsOf } from '~/finance/returns';
import { assetOrStock, closeGap, closingPrice, exchangeAt, valueEarnout, type ExchangeTerms } from '~/finance/structure';
import { plain } from './buyouts';
import { near } from './helpers';

/** The same number once it is rounded the way they print it. */
const prints = (got: number | null | undefined, theirs: number, digits: number): void => expect(roundTo(got!, digits), `got ${got}`).toBe(theirs);

describe('buyouts', () => {
  it('3.2x and 26%: revenue of 100 up 10% a year, EBITDA of 50, bought and sold at 10x with 6x of debt at 8%', () => {
    const d: LboInput = { revenue: 100, ebitda: 50, price: 10, debt: [plain({ turns: 6, rate: 0.08 })], plan: { growth: 0.1, depreciation: 0.05, capex: 0.05 } }, page = paperLbo(d), r = runLbo(d);
    prints(r.moic, 3.2, 1); near(r.irr, 0.26, 0.005); expect([page.moic, page.irr]).toEqual([3.2, 0.26]);
  });
  // Amounts that stay the same every year become shares of that year's revenue
  const each = (x: number, revenue: readonly number[]): number[] => revenue.slice(1).map((r) => x / r), more = (x: number, revenue: readonly number[]): number[] => revenue.slice(1).map((r, i) => x / (r - revenue[i])), up = (revenue: readonly number[]): number[] => revenue.slice(1).map((r, i) => r / revenue[i] - 1);
  it('2.6x and 21%: revenue up 10 every year, a margin of 40%, 10 a year into working capital, and tax at 40%', () => {
    const revenue = [100, 110, 120, 130, 140, 150], d: LboInput = { revenue: 100, ebitda: 40, price: 10, debt: [plain({ turns: 6, rate: 0.05 })], plan: { growth: up(revenue), depreciation: each(5, revenue), capex: each(5, revenue), workingCapital: more(10, revenue), taxRate: 0.4 } }, r = runLbo(d);
    prints(r.moic, 2.6, 1); prints(r.irr, 0.21, 2); expect(paperLbo(d)).toMatchObject({ moic: 2.6, irr: 0.21 });
  });
  // They pay 5x next year's EBITDA and sell at 5x the year after. With growth of 10% that is 5.5x the last twelve months, both times. They round the sale to 320, so their equity is 234 where exact numbers give 236
  it('2.93x and about 24%: priced on the year ahead, with cash of 5, 6, 7, 8 and 9 and debt of 86 at the end', () => {
    const revenue = [0, 1, 2, 3, 4, 5].map((n) => 100 * 1.1 ** (n - 1)), d: LboInput = { revenue: revenue[0], ebitda: 0.4 * revenue[0], price: 5.5, debt: [plain({ turns: undefined, amount: 120, rate: 0.1 })], plan: { growth: 0.1, capex: 0.15, depreciation: each(20, revenue), workingCapital: more(5, revenue), taxRate: 0.4 } }, r = runLbo(d);
    near(r.opening.ev, 200); near(r.opening.sponsor, 80); expect(r.years.slice(0, 5).map((y) => Math.round(y.freeCash))).toEqual([5, 6, 7, 8, 9]); expect(r.years.slice(0, 5).map((y) => Math.round(y.ebitda))).toEqual([40, 44, 48, 53, 59]);
    prints(r.exit.debt - r.exit.cash, 86, 0); near(r.exit.equity, 234, 2.5); near(r.moic, 2.93, 0.03); prints(r.irr, 0.24, 2);
  });

  // From here on whole models, with interest on average balances. An unused revolver costs 0.25%, and floating loans cost the base rate, or 2% if that is higher, and 4% on top
  const line = (limit: number) => loan('revolver', { limit, rate: { spread: 0.04 }, unusedFee: 0.0025, fee: 0 }), floating = { rate: { spread: 0.04, floor: 0.02 }, repay: 0.05, term: 7 }, fixed = { term: 7, call: [] };
  it('2.8x and 22.4%: 10x for EBITDA of 100, with a term loan that floats over a floor, and notes at 8.5%', () => {
    const debt = [line(50), loan('termB', { ...floating, turns: 4, sweep: false, fee: 0.02 }), loan('seniorNotes', { ...fixed, turns: 2, rate: 0.085, fee: 0.02 })];
    // They take working capital as 1% of revenue. At growth of 10% that is 11% of the extra revenue
    const r = runLbo({ revenue: 1000, ebitda: 100, price: 10, minCash: 5, dealFees: 0.01, debt, plan: { growth: 0.1, depreciation: 0.02, capex: 0.02, workingCapital: 0.11, taxRate: 0.35, baseRate: [0.015, 0.017, 0.019, 0.021, 0.023], interestOn: 'average' } });
    expect(r.opening.uses.map((u) => u.amount)).toEqual([1000, 5, 10, 12]); near(r.opening.total, 1027); near(r.opening.sponsor, 427);
    const [, term, notes] = [0, 1, 2].map((i) => r.years.slice(0, 5).map((y) => y.loans[i])); expect([term[0], term[4]].map((l) => Math.round(l.interest))).toEqual([23, 20]); for (const l of term) near(l.required, 20); for (const l of notes) near(l.interest, 17);
    // They count days, and a leap year makes these five years a day longer
    prints(r.moic, 2.8, 1); prints(returnsDated([{ on: '2020-12-31', amount: -427 }, { on: '2025-12-31', amount: r.exit.equity }]).irr, 0.224, 3);
  });
  it('2.6x and 21.0%: a loan repaid with all the spare cash, two kinds of notes, one of them with PIK interest, and managers who keep a fifth', () => {
    const debt = [line(80), loan('termB', { ...floating, turns: 3.5, sweep: true, fee: 0.025 }), loan('seniorNotes', { ...fixed, turns: 1.5, rate: 0.07, fee: 0.025 }), loan('subNotes', { ...fixed, turns: 1, rate: 0.085, pik: 0.04, fee: 0.025 })];
    const at = (workingCapital: number, exit: LboInput['exit'] = {}): LboInput => ({ revenue: 715, ebitda: 50, price: 12.5, minCash: 5, dealFees: 10 / 625, rollover: 0.2 * 347.5, debt, plan: { growth: [0.08, 0.085, 0.09, 0.095, 0.1], margin: [0.072, 0.074, 0.076, 0.078, 0.08], depreciation: 0.014, capex: 0.02, workingCapital, managementFee: 2, taxRate: 0.35, baseRate: [0.02, 0.02, 0.02, 0.023, 0.025], interestOn: 'average' }, exit });
    // The page keeps its working capital in a spreadsheet, and says that 86 of the term loan is left after five years. This finds the working capital that goes with that, and everything below follows from it
    const share = bisect((w) => runLbo(at(w)).years[4].loans[1].closing - 86, 0, 0.1)!, r = runLbo(at(share)), five = r.years.slice(0, 5); expect(share).toBeGreaterThan(0);
    prints(r.opening.total, 648, 0); prints(r.opening.equity, 348, 0); prints(r.opening.rollover, 70, 0); near(r.opening.sponsor, 278); near(r.opening.debt, 300);
    expect([five[0], five[4]].map((y) => y.loans.map((l) => Math.round(l.interest)))).toEqual([[0, 10, 5, 4], [0, 6, 5, 5]]); prints(five[4].loans[3].closing, 61, 0); for (const y of five) { near(y.cash, 5); near(y.loans[0].closing, 0); }
    // They count the 2 a year that the company pays the sponsor as part of its return, and this engine does not
    const sponsor = (year: number, multiple?: number) => { const { proceeds } = runLbo(at(share, { year, multiple })).exit.holders[0]; return { proceeds, ...returnsOf([-278, ...Array.from({ length: year - 1 }, () => 2), 2 + proceeds]) }; };
    prints(sponsor(5).moic, 2.6, 1); prints(sponsor(5).irr, 0.21, 3); prints(sponsor(2).proceeds, 399, 0); prints(sponsor(5, 14).moic, 3, 1); prints(sponsor(5, 10.22).irr, 0.15, 3);
  });

  // They leave out interest and tax on the new debt. EBITDA of 24 less a quarter for tax is 18 a year, so 140 of debt falls to the 50 on their page, and 6x at the end of year 2 is 40 more than the 104 still owed
  it('13.7% without a recap and 16.3% with 40 paid out in year 2, at 1.9x both times', () => {
    const free = { rate: 0, sweep: true }, d: LboInput = { revenue: 100, ebitda: 24, price: 10, debt: [plain({ ...free, turns: undefined, amount: 140 })] }, r = runLbo(d), recapped = runLbo({ ...d, recap: { year: 2, leverage: 6, loan: plain({ id: 'new', turns: 0, rate: 0 }) } });
    expect([r.opening.sponsor, r.exit.ev, r.exit.debt, r.exit.equity]).toEqual([100, 240, 50, 190]); near(r.moic, 1.9); prints(r.irr, 0.137, 3);
    near(recapped.years[1].recap!.dividend, 40); expect([recapped.exit.debt, recapped.exit.equity]).toEqual([90, 150]); near(recapped.moic, 1.9); prints(recapped.irr, 0.163, 3);
  });

  /** No debt, and every dollar the business makes is spent, so it sells for whatever the last multiple says. */
  const sold = (put: number, equity: number, more: Partial<LboInput>) => runLbo({ revenue: 100, ebitda: 10, price: put / 10, plan: { capex: 0.075 }, ...more, exit: { ...more.exit, multiple: equity / 10 } });
  it('an option pool of 8% above the 80 put in, for a sale at five prices', () => {
    for (const [equity, pool, moic, irr] of [[100, 1.6, 1.23, 0.042], [150, 5.6, 1.81, 0.125], [200, 9.6, 2.38, 0.189], [245.3, 13.224, 2.9, 0.237], [300, 17.6, 3.53, 0.287]]) { const r = sold(80, equity, { management: { options: { share: 0.08 } } }); near(r.exit.equity, equity); near(r.exit.management.options, pool, 1e-9); prints(r.moic, moic, 2); prints(r.irr, irr, 3); }
    const none = sold(80, 245.3, {}); prints(none.moic, 3.07, 2); prints(none.irr, 0.251, 3);
  });
  it('a pool of 10% above 100, where 70 was put in', () => { const at = (equity: number) => sold(70, equity, { management: { options: { share: 0.1, strike: 100 / 70 } } }); near(at(175).exit.management.options, 7.5); near(at(175).exit.holders[0].proceeds, 167.5); prints(at(175).moic, 2.39, 2); near(at(95).exit.management.options, 0); });
  // Managers own a fifth, and above a return of 25% a year everything is split in half. Half of it is 62.5% of the four fifths that are the fund's, so 37.5% of its part changes hands
  it('a ratchet that leaves 248 for the fund and 102 for the managers', () => { const { holders } = sold(100, 350, { rollover: 20, exit: { year: 4 }, management: { ratchet: [{ above: 1.25 ** 4, share: 0.375 }] } }).exit; near(holders[0].invested, 80); expect(holders.map((h) => Math.round(h.proceeds))).toEqual([248, 102]); });
  it('gains 8.5 by buying 7 of EBITDA for 33.5 and selling it at 6x, and 6.5 after 2 of costs', () => {
    const gained = (cost: number) => valueBridge(runLbo({ revenue: 100, ebitda: 25, price: 6, addOns: [{ year: 2, ebitda: 3, multiple: 4.5, fees: cost / 13.5 }, { year: 3, ebitda: 4, multiple: 5, fees: cost / 20 }] })).parts.find((p) => p.id === 'addOns')!.value; near(gained(0), 8.5); near(gained(1), 6.5);
  });

  const steady = (ebitda: number, owes: number, terms = {}, more: Partial<LboInput> = {}) => runLbo({ revenue: 100, ebitda, price: 10, debt: [plain({ turns: undefined, amount: owes, rate: 0.05, ...terms })], ...more }).years[0];
  it('lets EBITDA fall by 20% when 80 is owed on EBITDA of 20 and 5x is allowed, and by 1.18% with 84 owed on 17', () => { for (const [ebitda, owes, leverage, room] of [[20, 80, 4, 0.2], [17, 84, 4.94, 0.0118]]) { const { stats, tests } = steady(ebitda, owes, {}, { covenants: [{ kind: 'leverage', limit: 5 }] }); prints(stats.leverage, leverage, 2); prints(tests[0].headroom, room, 4); } });
  // The second example in the tax rule itself. It has 10 more of a kind of interest that only car dealers pay, and 10 more of room for it
  it('deducts 50 of 70 of interest: 30% of the 100 that is earned before it, and the 20 of interest received', () => {
    const at = (interest: number) => steady(100, interest / 0.1, { rate: 0.1 }, { minCash: 200, plan: { depreciation: 0.1, cashRate: 0.1, interestLimit: 'ebitda' } }), over = at(70), under = at(40);
    near(over.interestIncome, 20); near(over.deducted, 50); near(over.putOff, 20); near(under.deducted, 40); near(under.putOff, 0);
  });
  it('covers fixed charges 2.0 times: 20, less 2.5 of capital spending and 5 of tax, over 2.25 of interest and 4 of repayments', () => { const { stats, tax, interest, required } = steady(20, 45, { repay: 4 / 45 }, { plan: { capex: 0.025, taxRate: 5 / 17.75 } }); near(tax, 5); near(interest, 2.25); near(required, 4); near(stats.fixedCharge, 2); });
});

describe('mergers', () => {
  /** 1,800 for a target that earns 90: 300 of cash that earned 4%, 900 of debt at 6%, and 600 of stock at $32. */
  const deal: MergerInput = { buyer: { netIncome: 480, shares: 240, price: 32 }, target: { netIncome: 90, shares: 50, price: 27 }, offer: { perShare: 36 }, mix: { cash: 1 / 6, debt: 1 / 2, stock: 1 / 3 }, cashRate: 0.04, debtRate: 0.06 };
  const written: MergerInput = { ...deal, writeUps: { intangibles: 400, years: 10 } }, full: MergerInput = { ...written, synergies: { yearly: 60, reached: [1 / 3, 2 / 3, 1] } };
  const reads = ({ netIncome, eps, percent }: MergerYear, income: number, share: number, change: number): void => { near(netIncome, income, 1e-9); prints(eps, share, 2); prints(percent, change, 3); };
  it('one deal, before and after amortization and synergies', () => {
    const r = runMerger(deal); near(r.price.equity, 1800); prints(r.price.premium, 0.33, 2); near(r.price.pe, 20); near(r.buyerPe, 16); near(r.funding.newShares, 18.75); near(r.shares, 258.75);
    reads(r.years[0], 520.5, 2.01, 0.006); reads(runMerger(written).years[0], 490.5, 1.9, -0.052); const [one, two, three] = runMerger(full).years; reads(one, 505.5, 1.95, -0.023); reads(two, 520.5, 2.01, 0.006); reads(three, 535.5, 2.07, 0.035); prints(three.cashEps, 2.19, 2);
    reads(runMerger({ ...deal, debtRate: 0.07 }).years[0], 513.75, 1.99, -0.007); const lower = runMerger({ ...full, buyer: { ...full.buyer, price: 28.8 } }); prints(lower.funding.newShares, 20.8, 1); prints(lower.years[0].percent, -0.031, 3);
  });
  it('the same deal, turned around', () => {
    const y = yields(deal); [[y.target, 0.05], [y.cash, 0.03], [y.debt, 0.045], [y.stock, 0.0625]].forEach(([got, theirs]) => near(got, theirs)); prints(y.blend, 0.0483, 4);
    near(synergiesToBreakEven(written).needed, 36, 1e-9); const most = highestPremium(deal)!; prints(most.perShare, 37.24, 2); prints(most.total, 1862, 0); near(runPurchase({ price: 1800, bookEquity: 700, writeUps: { intangibles: 400 } }).goodwill, 800);
    const split = valueSplit(runMerger(full), 0.09); near(split.premium, 450); near(split.synergies, 460, 0.5);
  });
  it('the same target, all in stock or without any', () => {
    const stock = runMerger({ ...deal, mix: { stock: 1 } }); near(stock.funding.newShares, 56.25); reads(stock.years[0], 570, 1.92, -0.038); near(synergiesToBreakEven({ ...written, mix: { stock: 1 } }).needed, 70, 1e-9); const most = highestPremium({ ...deal, mix: { stock: 1 } })!; near(most.perShare, 28.8); prints(most.premium, 0.067, 3);
    const mix = { cash: 1 / 6, debt: 5 / 6 }; reads(runMerger({ ...deal, mix }).years[0], 493.5, 2.06, 0.028); reads(runMerger({ ...written, mix }).years[0], 463.5, 1.93, -0.034); near(synergiesToBreakEven({ ...written, mix }).needed, 22, 1e-9);
  });
  it('$5.29 and 5.8%: 10,000 paid half in cash and half in debt, with 3,000 of intangibles and 30% of 200 of synergies', () => {
    const r = runMerger({ buyer: { netIncome: 2500, shares: 500, price: 100 }, target: { netIncome: 700, shares: 100 }, offer: { total: 10000 }, mix: { cash: 0.5, debt: 0.5 }, cashRate: 0.04, debtRate: 0.06, writeUps: { intangibles: 3000, years: 10 }, synergies: { yearly: 200, reached: [0.3] } });
    reads(r.years[0], 2645, 5.29, 0.058); expect(r.years[0].lines.map((l) => [l.id, roundTo(l.after, 6)])).toEqual([['buyer', 2500], ['target', 700], ['synergies', 45], ['cash', -150], ['debt', -225], ['amortization', -225]]);
  });
  it('$2.83 and 13%: all stock at market prices, 20 times earnings for 10 times', () => { const r = runMerger({ buyer: { netIncome: 1000, shares: 400, price: 50 }, target: { netIncome: 300, shares: 100, price: 30 }, offer: { premium: 0 }, mix: { stock: 1 } }); near(r.funding.newShares, 60); near(r.shares, 460); prints(r.years[0].eps, 2.83, 2); prints(r.years[0].percent, 0.13, 2); });
  // They count a one-off fee of 100 for advisers in the first year, taxed at 20%. This engine leaves it out of EPS, so 80 has to come off before the two agree
  it('$4.25 and 6.4%: half stock and half debt, with write-ups, fees and synergies', () => {
    const tax = { taxRate: 0.2 }, r = runMerger({ buyer: { netIncome: 2400, shares: 600, price: 40, ...tax }, target: { netIncome: 400, shares: 200, price: 16, ...tax }, offer: { premium: 0.25 }, mix: { debt: 0.5, stock: 0.5 }, debtRate: 0.05, cashRate: 0, fees: { financing: 0.02, term: 5 }, synergies: { yearly: 200 }, writeUps: { ppe: 500, ppeYears: 20, intangibles: 200, years: 20 } }), [y] = r.years, eps = (y.netIncome - 100 * 0.8) / r.shares;
    near(r.price.equity, 4000); near(r.funding.newShares, 50); near(r.funding.fees, 40); const line = (id: string) => y.lines.find((l) => l.id === id)!.before; near(line('debt'), -100); near(line('financing'), -8); near(line('depreciation') + line('amortization'), -35); prints(eps, 4.25, 2); prints(eps / y.alone - 1, 0.064, 3);
    const p = runPurchase({ price: 4000, bookEquity: 2000, writeUps: { ppe: 500, intangibles: 200 }, ...tax }); near(p.deferredTax, 140); near(p.goodwill, 1440);
  });
});

describe('purchase accounting and structure', () => {
  // 625 for the business less 50 of net debt. A tenth of the 488 paid over book value goes to intangibles, and buildings and equipment of 83 go up by a fifth
  it('goodwill of 445 and deferred tax of 23, on 575 for equity of 115 with 28 of old goodwill in it', () => {
    const r = runPurchase({ price: 575, bookEquity: 115, oldGoodwill: 28, taxRate: 0.35, writeUps: { intangibles: 48.8, years: 15, ppe: 0.2 * 83, ppeYears: 10 } }), [first] = r.years;
    prints(r.goodwill, 445, 0); prints(r.deferredTax, 23, 0); expect([first.amortization, first.depreciation, r.deferredTax - first.deferredTax].map(Math.round)).toEqual([3, 2, 2]);
  });
  it('goodwill of 42 and deferred tax of 2, and deferred tax of 9 in a stock deal and none in an asset deal', () => {
    expect(runPurchase({ price: 100, bookEquity: 50, writeUps: { ppe: 10 }, taxRate: 0.2 })).toMatchObject({ deferredTax: 2, goodwill: 42 });
    for (const [kind, theirs] of [['stock', 9], ['asset', 0]] as const) near(runPurchase({ price: 125, bookEquity: 50, writeUps: { ppe: 10, intangibles: 20 }, taxRate: 0.3, kind }).deferredTax, theirs);
  });
  it('$50 of stock for each of 10m shares, with a collar from $80 to $120, at five prices', () => {
    const at = (terms: ExchangeTerms) => [60, 80, 100, 120, 140].map((price) => { const p = exchangeAt({ terms, targetShares: 10, buyerShares: 100, signed: 100 }, price); return [roundTo(p.ratio, 6), roundTo(p.perShare, 2), roundTo(p.newShares, 4)]; }), owns = (terms: ExchangeTerms) => exchangeAt({ terms, targetShares: 10, buyerShares: 100, signed: 100 }, 80).targetOwns;
    const value = { kind: 'valueCollar', value: 50, low: 80, high: 120 } as const, ratio = { kind: 'ratioCollar', ratio: 0.5, low: 80, high: 120 } as const;
    expect(at(value)).toEqual([[0.625, 37.5, 6.25], [0.625, 50, 6.25], [0.5, 50, 5], [0.416667, 50, 4.1667], [0.416667, 58.33, 4.1667]]); expect(at(ratio)).toEqual([[0.666667, 40, 6.6667], [0.5, 40, 5], [0.5, 50, 5], [0.5, 60, 5], [0.428571, 60, 4.2857]]); prints(owns(value), 0.0588, 4); prints(owns(ratio), 0.0476, 4);
    const [, low, , high] = at({ kind: 'fixed', ratio: 0.5 }), [, few, , many] = at({ kind: 'floating', value: 50 }); expect([low[1], high[1], few[0], many[0]]).toEqual([40, 60, 0.625, 0.416667]);
  });
  it('an earnout of half of what a company earns over 0.8: 2.35 in ten years', () => { const results = [0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.3, 1.4, 1.5, 1.6], [only] = valueEarnout({ terms: { kind: 'share', over: 0.8, share: 0.5 }, scenarios: [{ name: 'Plan', chance: 1, results }], rate: 0 }).cases; expect(only.payments.map((x) => roundTo(x, 9))).toEqual([0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.25, 0.3, 0.35, 0.4]); near(only.total, 2.35); });
  it('an earnout of everything over 5, worth 0.55 when 5 is what to expect', () => {
    const scenarios = [[0.06, 8], [0.11, 7], [0.15, 6], [0.37, 5], [0.14, 4], [0.1, 3], [0.07, 2]].map(([chance, result]) => ({ name: `EBITDA of ${result}`, chance, results: [result] })), r = valueEarnout({ terms: { kind: 'share', over: 5, share: 1 }, scenarios, rate: 0 });
    near(sum(scenarios.map((s) => s.chance * s.results[0])), 5); near(r.expected, 0.55); near(r.atAverage, 0);
  });
  it('an earnout of 30% of EBITDA in three cases: 600', () => { const r = valueEarnout({ terms: { kind: 'share', over: 0, share: 0.3 }, scenarios: [['Low', 0.25, 1500], ['Base', 0.5, 2000], ['High', 0.25, 2500]].map(([name, chance, result]) => ({ name: String(name), chance: Number(chance), results: [Number(result)] })), rate: 0 }); expect(r.cases.map((c) => c.total)).toEqual([450, 600, 750]); near(r.expected, 600); });
  it('an earnout of 20 a year from now, worth 18.18 at 10%', () => near(valueEarnout({ terms: { kind: 'share', over: 80, share: 1 }, scenarios: [{ name: 'Sure', chance: 1, results: [100] }], rate: 0.1 }).worth, 18.18, 0.005));
  it('4 now and 12 later, when the buyer says 4 and the seller 16', () => expect(closeGap({ price: 4, chance: 0 }, { price: 16, chance: 1 })).toMatchObject({ upfront: 4, pay: 12 }));
  // Bills the sellers have not paid yet, 2 in the first and 2,095 and then 2,190 in the second, count as debt
  it('75 at closing with 12 of working capital, and 72 once it turns out to be 9', () => { for (const [workingCapital, theirs] of [[12, 75], [9, 72]]) near(closingPrice({ headline: 100, cash: 5, debt: 30 + 2, peg: 10, workingCapital }).paid, theirs); });
  it('88,755 when the deal closes, and 87,568 when both sides have checked the numbers', () => { for (const [cash, debt, workingCapital, theirs] of [[3475, 28620 + 2095, 12195, 88755], [3293, 28755 + 2190, 11420, 87568]]) near(closingPrice({ headline: 115600, cash, debt, peg: 11800, workingCapital }).paid, theirs); });
  it('a peg of 2 with a band of 0.05: nothing for 0.03 over it, and all of 0.06', () => expect([1.85, 2.03, 2.06].map((workingCapital) => closingPrice({ headline: 20, peg: 2, workingCapital, band: workingCapital < 2 ? 0 : 0.05 }).adjustment).map((x) => roundTo(x, 9))).toEqual([-0.15, 0, 0.06]));
  // A $10m sale with $1m left on the tax return and $0.2m paid for the shares, at state and federal rates together: 29.84% for the company and 37.1% for its owners
  it('keeps $4,674,958 of an asset sale by a C corporation, and $6,364,200 of a sale of S corporation shares', () => {
    const sale = { price: 10, assetBasis: 1, stockBasis: 0.2, corporateRate: 0.2984, gainsRate: 0.371, discountRate: 0.1 }, c = assetOrStock({ ...sale, seller: 'cCorp' }).asset, s = assetOrStock({ ...sale, seller: 'sCorp' }).stock;
    near(c.taxes[0].amount, 2.6856, 1e-9); near(c.tax, 5.325042, 1e-6); near(c.net, 4.674958, 1e-6); near(s.tax, 3.6358, 1e-9); near(s.net, 6.3642, 1e-9);
  });
  it('gives a parent a gain of 400 on the shares, or 550 on the assets, with tax at 35%', () => { const r = assetOrStock({ seller: 'subsidiary', price: 600, stockBasis: 200, assetBasis: 200 - 150, corporateRate: 0.35, discountRate: 0.1 }); near(r.stock.tax, 0.35 * 400); near(r.asset.tax, 0.35 * 550); });
});
