/**
 * The deals behind the buyout and merger questions, put through the engines. Two other people wrote those questions and worked the numbers out without
 * the engines (`test/content/numbers` has their sums). A student who reads an answer and then opens the model has to find the same thing in both.
 */
import { describe, expect, it } from 'vitest';
import { range, sum } from '~/core/num';
import { loan, paperLbo, runLbo, solveEntry, solveFor, type LboInput, type Tranche } from '~/finance/lbo';
import { contribution, runMerger, synergiesToBreakEven, valueSplit, yields, type MergerInput, type Side } from '~/finance/merger';
import { openingBalance, runPurchase } from '~/finance/ppa';
import { irrFrom, returnsOf } from '~/finance/returns';
import { totalBs } from '~/finance/statements';
import { assetOrStock, breakUp, closingPrice, exchangeAt, valueEarnout } from '~/finance/structure';
import { plain } from './buyouts';
import { near } from './helpers';

/** Kept after tax at 25%. */
const KEEP = 0.75;

describe('buyouts', () => {
  const irr = (put: number, back: number, years = 5): number => (back / put) ** (1 / years) - 1;
  /** Debt after five years, when the same cash comes in every year and pays the interest first. */
  const owed = (debt: number, cash: number, rate: number): number => range(5).reduce((d) => d * (1 + rate) - cash, debt);
  /** What takes 300 of debt to 200 at 6%, which is 8% after tax. */
  const CASH = (300 * 1.06 ** 5 - 200) / sum(range(5).map((i) => 1.06 ** i));
  const owes = (amount: number, rate: number, more: Partial<Tranche> = {}): Tranche => plain({ turns: undefined, amount, rate, sweep: true, ...more });
  /** The example that runs through their questions: 10x EBITDA of 50, which grows to 70. Capital spending takes whatever is not `cash`, and the rate is after tax, so there is no tax here. */
  function running(debt: Tranche[], more: Partial<LboInput> = {}, cash = CASH): LboInput {
    const growth = 1.4 ** 0.2 - 1, capex = range(5, 1).map((n) => { const revenue = 100 * (1 + growth) ** n; return (revenue / 2 - cash) / revenue; });
    return { revenue: 100, ebitda: 50, price: 10, debt, ...more, plan: { growth, capex, taxRate: 0 } };
  }

  it('200 becomes 500: 2.5x', () => { const r = runLbo(running([owes(300, 0.06)])); near(r.opening.sponsor, 200); near(r.exit.ev, 700, 1e-9); near(r.exit.debt, 200, 1e-9); near(r.moic, 2.5, 1e-9); near(r.irr, irr(200, 500), 1e-9); });
  it('the most a fund can pay, for three returns, with less cash and with more debt', () => {
    const most = (d: LboInput, target: number): number => solveEntry({ ...d, exit: { multiple: 10 } }, target)!.ev;
    for (const target of [0.15, 0.2, 0.25]) near(most(running([owes(300, 0.06)]), target), 300 + 500 / (1 + target) ** 5, 1e-6);
    near(most(running([owes(300, 0.06)], {}, 35), 0.2), 300 + (700 - owed(300, 35, 0.06)) / 1.2 ** 5, 1e-6); near(most(running([owes(350, 0.06)]), 0.2), 350 + (700 - owed(350, CASH, 0.06)) / 1.2 ** 5, 1e-6);
  });
  it('what moves the return: the price, the exit, the rate and the debt', () => {
    const at = (debt: number, rate: number, more: Partial<LboInput> = {}) => runLbo(running([owes(debt, rate)], more));
    near(at(300, 0.06, { price: 11, exit: { multiple: 10 } }).irr, irr(250, 500), 1e-9); near(at(300, 0.06, { exit: { multiple: 9 } }).irr, irr(200, 430), 1e-9); near(at(300, 0.075).irr, irr(200, 700 - owed(300, CASH, 0.075)), 1e-9); near(at(350, 0.06).irr, irr(150, 700 - owed(350, CASH, 0.06)), 1e-9);
    near(at(300, 0.06, { dealFees: 15 / 500 }).irr, irr(215, 500), 1e-9);
  });
  it('a seller note in place of part of the loan', () => { const r = runLbo(running([owes(250, 0.06), loan('sellerNote', { amount: 50, rate: 0, pik: 0.1 })])); near(r.exit.equity, 700 - owed(250, CASH, 0.06) - 50 * 1.1 ** 5, 1e-9); });
  it('a founder who leaves 20 in, and managers who share the gain or the whole', () => {
    const paid = (more: Partial<LboInput>): number[] => runLbo(running([owes(300, 0.06)], more)).exit.holders.map((h) => h.proceeds), are = (got: number[], theirs: number[]): void => { expect(got.length).toBe(theirs.length); got.forEach((x, i) => near(x, theirs[i], 1e-9)); };
    are(paid({ rollover: 20 }), [450, 50]); are(paid({ management: { options: { share: 0.1 } } }), [470, 30]);
    // 20 of cash in the business, and 10 of costs when it is sold: 510 for the owners
    are(paid({ minCash: 20, exit: { fees: 10 / 700 }, management: { options: { share: 0.1, strike: 0 } } }), [459, 51]);
  });
  it('the one with a pen: EBITDA of 55 to 75, bought and sold at 9x, with interest that stays or falls', () => {
    const ebitda = [55, 60, 65, 70, 75], revenue = ebitda.map((e) => 2 * e), ten = revenue.map((r) => 10 / r), left = (flat: boolean): number => ebitda.reduce((d, e) => d - (e - 10 - 0.08 * (flat ? 250 : d)) * KEEP, 250);
    const d = (sweep: boolean): LboInput => ({ revenue: 100, ebitda: 50, price: 9, debt: [owes(250, 0.08, { sweep })], plan: { growth: revenue.map((r, i) => r / (i ? revenue[i - 1] : 100) - 1), depreciation: ten, capex: ten } });
    for (const flat of [true, false]) near(runLbo(d(!flat)).irr, irr(200, 675 - left(flat)), 1e-9);
    expect(paperLbo(d(true))).toMatchObject({ price: 450, equity: 200, owed: 119, back: 556, moic: 2.8, irr: 0.23 });
  });
  it('one year: 80 of EBITDA less 30 of interest, 10 of tax, 14 of capital spending and 1 of working capital is 25', () => {
    const [y] = runLbo({ revenue: 160, ebitda: 80, price: 10, debt: [owes(300, 0.1)], plan: { growth: 4 / 160, margin: 80 / 164, depreciation: 10 / 164, capex: 14 / 164, workingCapital: 1 / 4 } }).years; near(y.tax, 10); near(y.freeCash, 25); near(y.loans[0].swept, 25);
  });
  it('how fast EBITDA has to grow for 2x, 2.5x and 3x when no debt is repaid', () => { for (const m of [2, 2.5, 3]) near(solveFor({ revenue: 100, ebitda: 50, price: 10, debt: [plain({ turns: 5, rate: 0 })], plan: { capex: 0.5, taxRate: 0 } }, 'growth', irrFrom(m, 5))!.value, ((m * 250 + 250) / 500) ** 0.2 - 1, 1e-6); });
  it('sources and uses, and the size of the check', () => {
    const o = runLbo({ revenue: 100, ebitda: 50, price: 10, dealFees: 0.03, minCash: 10, rollover: 25, debt: [plain({ id: 'one', turns: 4 }), plain({ id: 'two', turns: 2 })] }).opening; near(o.total, 525); near(o.sponsor, 200);
    for (const [turns, check] of [[5, 350], [4, 430]]) near(runLbo({ revenue: 200, ebitda: 80, price: 9, dealFees: 20 / 720, minCash: 10, debt: [plain({ turns })] }).opening.sponsor, check);
  });
  it('the balance sheet the day after: goodwill of 300, debt of 291 and equity of 209', () => {
    const { sheet, purchase } = openingBalance({ buyer: totalBs({}), target: totalBs({ ppe: 230, payables: 30, debt: 80, commonStock: 120 }), price: 500 - 80, debt: 300, stock: 215, refinance: true, fees: { deal: 6, financing: 0.03 } });
    near(purchase.goodwill, 300); expect([sheet.assets, sheet.debt, sheet.equity, sheet.cash]).toEqual([530, 291, 209, 0]);
  });
  it('fees and carry take a fund’s 22% down to what its investors get', () => { const end = 100 * 1.22 ** 5, flows = [-102, -2, -2, -2, -2, end - 0.2 * (end - 110)], r = returnsOf(flows); near(sum(flows.map((f, i) => f / (1 + r.irr!) ** i)), 0, 1e-6); });
});

describe('mergers', () => {
  const buys = (netIncome: number, shares: number, price: number): Side & { price: number } => ({ netIncome, shares, price }), of = (netIncome: MergerInput['target']['netIncome']): Side => ({ netIncome, shares: 10 });
  const eps = (input: MergerInput): number => runMerger(input).years[0].eps;

  it('200 paid in stock at $20 and at $5, and 400 paid in cash or in debt', () => {
    for (const price of [20, 5]) near(eps({ buyer: buys(100, 100, price), target: of(20), offer: { total: 200 }, mix: { stock: 1 } }), 120 / (100 + 200 / price));
    for (const [mix, income] of [[{ cash: 1 }, 165], [{ debt: 1 }, 156]] as const) near(eps({ buyer: buys(150, 50, 60), target: of(30), offer: { total: 400 }, mix, cashRate: 0.05, debtRate: 0.08 }), income / 50);
  });
  it('dilutive in year 1, even in year 2, accretive in year 3', () => expect(runMerger({ buyer: buys(300, 100, 60), target: of([15, 30, 60]), offer: { total: 500 }, mix: { debt: 1 }, debtRate: 0.08 }).years.map((y) => y.eps)).toEqual([2.85, 3, 3.3]));
  it('20 of synergies to break even', () => near(synergiesToBreakEven({ buyer: buys(200, 100, 40), target: of(45), offer: { total: 1200 }, mix: { stock: 1 } }).needed, 20, 1e-9));
  it('one deal with half the stock, a lower price and 16 of synergies', () => {
    const at = (total: number, stock: number, yearly = 0): number => eps({ buyer: buys(300, 100, 60), target: of(48), offer: { total }, mix: { stock, debt: 1 - stock }, debtRate: 0.06, synergies: { yearly } });
    near(at(1200, 1), 348 / 120); near(at(1200, 0.5), (348 - 600 * 0.06 * KEEP) / 110); near(at(1080, 1), 348 / 118); near(at(1200, 1, 16), 3);
  });
  it('the whole thing on paper, with 12 a year of amortization', () => {
    for (const [debt, yearly] of [[450, 30], [450, 0], [0, 30]]) near(eps({ buyer: buys(300, 100, 45), target: of(60), offer: { total: 900 }, mix: { debt: debt / 900, stock: 1 - debt / 900 }, debtRate: 0.08, synergies: { yearly }, writeUps: { intangibles: 120, years: 10 } }), (360 + (yearly - 12 - debt * 0.08) * KEEP) / (100 + (900 - debt) / 45));
  });
  it('the quick rules: 20 times buying 12 and 20 times, a blend of 5.5%, a premium on equal multiples, and amortization that eats a small gain', () => {
    const all = (total: number) => runMerger({ buyer: buys(100, 100, 20), target: of(50), offer: { total }, mix: { stock: 1 } }).years[0]; near(all(600).eps, 150 / 130); near(all(1000).percent, 0);
    const half: MergerInput = { buyer: buys(200, 100, 40), target: of(40), offer: { total: 600 }, mix: { debt: 0.5, stock: 0.5 }, debtRate: 0.08 }; near(yields(half).blend, 0.055); near(eps(half), (200 + 40 - 18) / 107.5);
    near(eps({ buyer: buys(100, 100, 15), target: { netIncome: 100, shares: 100, price: 15 }, offer: { premium: 0.2 }, mix: { stock: 1 } }), 200 / 220);
    const small: MergerInput = { buyer: buys(200, 100, 40), target: of(50), offer: { total: 900 }, mix: { stock: 1 } }; near(eps(small), 250 / 122.5); near(eps({ ...small, writeUps: { intangibles: 200, years: 10 } }), 235 / 122.5);
  });
  it('goodwill of 195, or 245 with 50 of old goodwill, and two balance sheets into one', () => {
    for (const [oldGoodwill, goodwill] of [[0, 195], [50, 245]]) near(runPurchase({ price: 500, bookEquity: 200, oldGoodwill, writeUps: { ppe: 40, intangibles: 100 } }).goodwill, goodwill);
    const { sheet } = openingBalance({ buyer: totalBs({ cash: 400, ppe: 900, debt: 500, commonStock: 800 }), target: totalBs({ ppe: 300, debt: 100, commonStock: 200 }), price: 500, stock: 150 }); expect([sheet.cash, sheet.ppe, sheet.goodwill, sheet.debt, sheet.equity]).toEqual([50, 1200, 300, 600, 950]);
  });
  it('a premium of 200 against savings of 30 a year, and who gets an extra 100', () => {
    const cash = valueSplit(runMerger({ buyer: buys(100, 100, 50), target: { ...of(40), shares: 100, price: 10 }, offer: { premium: 0.2 }, mix: { cash: 1 }, cashRate: 0.04, synergies: { yearly: 30 }, fees: { deal: 25 } }), 0.1); near(cash.synergies, 225); near(cash.synergies - 25, cash.premium); near(cash.buyer, 0);
    // 800 buys 150 with 20 new shares at $10. The extra is worth 100 for good at 10% when it brings in 10 a year after tax
    const stock = (extra: number) => valueSplit(runMerger({ buyer: buys(100, 80, 10), target: { netIncome: 15, shares: 15, price: 10 }, offer: { total: 200 }, mix: { stock: 1 }, synergies: { yearly: extra / 10 / KEEP } }), 0.1);
    for (const [extra, buyer, seller] of [[100, 840, 210], [0, 760, 190]]) { const v = stock(extra); near(v.buyer, buyer - 800, 1e-9); near(v.target, seller - 150, 1e-9); }
  });
  it('60% of the EBITDA and 43% of the company', () => {
    const rows = contribution(runMerger({ buyer: { netIncome: (60 - 10 - 24) * KEEP, shares: 10, price: 30, debt: 300, ebitda: 60 }, target: { netIncome: (40 - 6) * KEEP, shares: 10, price: 40, ebitda: 40 }, offer: { premium: 0 }, mix: { stock: 1 } })), row = (metric: string) => rows.find((r) => r.metric === metric)!;
    near(1 - row('EBITDA').share, 0.6); near(1 - row('EBITDA').fair!, 3 / 7); near(1 - row('Net income').share, 19.5 / 45);
  });
  it('$100m for the shares or $133m for the assets', () => { const a = assetOrStock({ seller: 'cCorp', price: 100, assetBasis: 0, stockBasis: 0, discountRate: 0.1 }), price = 80 / KEEP / 0.8; near(a.stock.net, 80); near(a.asset.net, 60); near(a.sellerLeast, price, 1e-6); near(a.perDollar * price, ((price / 15) * 0.25 * (1 - 1.1 ** -15)) / 0.1); });
  it('0.6 of a share, $30 of stock, and a collar that stops at $45', () => {
    const at = (terms: Parameters<typeof exchangeAt>[0]['terms'], price: number) => exchangeAt({ terms, targetShares: 10, buyerShares: 100, signed: 50 }, price);
    for (const price of [60, 50, 40]) { near(at({ kind: 'fixed', ratio: 0.6 }, price).perShare, 0.6 * price); near(at({ kind: 'floating', value: 30 }, price).ratio, 30 / price); } near(at({ kind: 'valueCollar', value: 30, low: 45, high: 55 }, 40).perShare, (30 / 45) * 40);
  });
  it('an earnout of 8 for each dollar over 10, a peg of 20, a price cut for debt, and a rival that owes $1.50 a share', () => {
    const pays = (ebitda: number): number => valueEarnout({ upfront: 80, terms: { kind: 'share', over: 10, share: 8, most: 20 }, scenarios: [{ name: 'Plan', chance: 1, results: [ebitda] }], rate: 0 }).price; near(pays(11), 88); near(pays(12.5), 100); near(pays(13), 100);
    expect([17, 22].map((workingCapital) => closingPrice({ headline: 100, peg: 20, workingCapital }).adjustment)).toEqual([-3, 2]); near(closingPrice({ headline: 600, cash: 30, debt: 150, peg: 0, workingCapital: 0 }).paid, 480);
    const fee = breakUp({ perShare: 50, shares: 40, fee: 60, rivalWorth: 54 * 40 + 60 }); near(fee.ofEquity, 0.03); near(fee.each, 1.5); near(fee.rivalMost, 54);
  });
});
