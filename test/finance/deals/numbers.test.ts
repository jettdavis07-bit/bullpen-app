/** A box on the screen that was just emptied hands over NaN. Every engine has to stop there with a sentence, whichever of its numbers it is, and never hand NaN on. */
import { describe, expect, it } from 'vitest';
import { loan, paperLbo, runLbo, sensitivity, solveEntry, solveFor, solveLeverage, type LboInput } from '~/finance/lbo';
import { onlyNumbers, taxRates } from '~/finance/lbo/sound';
import { bestMix, highestPremium, QUICK_RULES, runMerger, synergiesToBreakEven, valueSplit, yields, type MergerInput } from '~/finance/merger';
import { runPurchase, type PurchaseInput } from '~/finance/ppa';
import { estimateIrr, explainIrr, irrFrom, judgeGuess, multipleFrom, returnsDated, returnsOf } from '~/finance/returns';
import { assetOrStock, breakUp, closeGap, closingPrice, compareBids, exchangeAt, valueEarnout, type AssetOrStockInput, type BreakUpInput, type ClosingInput, type EarnoutInput, type ExchangeInput } from '~/finance/structure';
import { deal, plain } from './buyouts';
import { badly } from './helpers';

const MISSING = 'Every amount, rate and year has to be a number.';
type Path = readonly string[];
/** Where all the numbers in an input are. */
const numbersIn = (x: unknown, at: Path = []): Path[] => (typeof x === 'number' ? [at] : typeof x === 'object' && x !== null ? Object.entries(x).flatMap(([k, v]) => numbersIn(v, [...at, k])) : []);
/** The same input with one of them gone. */
const without = (x: unknown, [k, ...rest]: Path): unknown => (k === undefined ? NaN : Object.assign(Array.isArray(x) ? [...(x as unknown[])] : { ...(x as object) }, { [k]: without((x as Record<string, unknown>)[k], rest) }));
/** Takes out one number after the other. */
function emptied<T extends object>(input: T, run: (x: T) => unknown): void {
  expect(() => run(input)).not.toThrow();
  const all = numbersIn(input); expect(all.length).toBeGreaterThan(1);
  for (const path of all) {
    let stopped: unknown = null;
    try { run(without(input, path) as T); } catch (e) { stopped = e; }
    expect(stopped, `without ${path.join('.')}`).toBeInstanceOf(RangeError); expect(badly((stopped as RangeError).message)).toEqual([]);
  }
}

const BUYOUT: LboInput = {
  revenue: 500, ebitda: 100, price: { share: 40, premium: 0.25, shares: 18, debt: 150, cash: 50 }, minCash: 10, dealFees: 0.02, rollover: 40,
  debt: [loan('revolver', { turns: 0, limit: 50 }), loan('termA', { turns: 1 }), loan('termB', { turns: 3, discount: 0.01, rate: { spread: 0.04, floor: 0.01 } }), loan('mezzanine', { amount: 50, warrants: 0.02 })],
  management: { options: { share: 0.1, strike: 1 }, ratchet: [{ above: 2, share: 0.1 }] }, exit: { year: 5, multiple: 10, fees: 0.01 }, covenants: [{ kind: 'leverage', limit: [6, 5] }, { kind: 'coverage', limit: 2 }],
  plan: { years: 7, growth: [0.05, 0.04], margin: [0.2, 0.21], capex: 0.03, depreciation: 0.03, workingCapital: 0.1, intangibles: { amount: 100, years: 10 }, managementFee: 1, taxRate: 0.25, baseRate: [0.04, 0.035], cashRate: 0.02, sweep: 0.75 },
  recap: { year: 3, leverage: 4, loan: loan('termB', { id: 'recap' }) }, addOns: [{ year: 2, ebitda: 10, multiple: 6, revenue: 40, synergies: 1, fees: 0.02, borrow: { loan: 'termB', turns: 2 } }],
};
const MERGER: MergerInput = {
  buyer: { netIncome: [100, 110], shares: 50, price: 40, taxRate: 0.25, cash: 500, debt: 100, revenue: 1000, ebitda: 200 }, target: { netIncome: 30, shares: 20, price: 20, taxRate: 0.2, cash: 10, debt: 50, revenue: 300, ebitda: 60 }, offer: { premium: 0.25 }, mix: { cash: 0.3, debt: 0.3, stock: 0.4 },
  cashRate: 0.03, debtRate: 0.08, fees: { deal: 10, financing: 0.02, term: 5 }, synergies: { yearly: 20, reached: [0.5, 1] }, writeUps: { intangibles: 100, years: 10, ppe: 20, ppeYears: 8 }, refinance: { rate: 0.07 }, years: 3,
};

describe('an empty box', () => {
  it('stops a buyout, on the full page and on paper', () => { emptied(BUYOUT, runLbo); emptied(deal({ plan: { growth: 0.1, taxRate: 0.25, capex: 0.02 }, exit: { year: 5, multiple: 10 } }), paperLbo); });
  it('stops a merger, its rules and its solvers', () => {
    for (const run of [runMerger, (d: MergerInput) => bestMix(d, { maxLeverage: 3, minCash: 50 }), highestPremium, synergiesToBreakEven, yields, ...QUICK_RULES.map((r) => r.test)]) emptied(MERGER, run);
    for (const limits of [{ maxLeverage: NaN }, { maxLeverage: 3, minCash: NaN }]) expect(() => bestMix(MERGER, limits)).toThrow(MISSING); expect(() => valueSplit(runMerger(MERGER), NaN)).toThrow('Synergies that last for good need a discount rate above zero.');
  });
  it('stops purchase accounting', () => {
    const input: PurchaseInput = { price: 500, bookEquity: 200, earnout: 10, oldGoodwill: 20, oldDeferredTax: 5, writeUps: { intangibles: 100, years: 10, ppe: 40, ppeYears: 8, inventory: 5 }, taxRate: 0.25, kind: 'asset', ppeTaxYears: 5 }; emptied(input, runPurchase);
  });
  it('stops everything about the structure of a deal', () => {
    const earnout: EarnoutInput = { upfront: 100, rate: 0.1, terms: { kind: 'share', over: 20, share: 0.4, most: 10 }, scenarios: [{ name: 'Good', chance: 0.5, results: [30, 40] }, { name: 'Bad', chance: 0.5, results: [10, 20] }] };
    const collar: ExchangeInput = { terms: { kind: 'ratioCollar', ratio: 0.5, low: 36, high: 44 }, targetShares: 30, buyerShares: 60, signed: 40, walkBelow: 30 }, taxes: AssetOrStockInput = { seller: 'sCorp', price: 200, assetBasis: 50, stockBasis: 60, recapture: 20, discountRate: 0.1, gainsRate: 0.2, ordinaryRate: 0.37, corporateRate: 0.25, buyerRate: 0.25 };
    const closing: ClosingInput = { headline: 200, cash: 12, debt: 50, peg: [20, 21, 22], workingCapital: 23, band: 1, beyondOnly: true }, fee: BreakUpInput = { perShare: 50, shares: 10, netDebt: 100, fee: 15, rivalWorth: 560 }, bids = { all: [{ name: 'Alder', perShare: 50, chance: 0.9, fallback: 40, years: 1, reverseFee: 10 }], shares: 10, rate: 0.05 }, sides = { buyer: { price: 100, chance: 0.3 }, seller: { price: 120, chance: 0.8 }, years: 2, rate: 0.1 };
    emptied(earnout, valueEarnout); emptied({ input: collar, price: 42 }, (x) => exchangeAt(x.input, x.price)); emptied(taxes, assetOrStock); emptied(closing, closingPrice); emptied(fee, breakUp); emptied(bids, (b) => compareBids(b.all, b.shares, b.rate)); emptied(sides, (s) => closeGap(s.buyer, s.seller, s));
  });
  it('stops returns, and a guess that is not there', () => {
    const pair = { multiple: 2, years: 5 }; for (const run of [explainIrr, estimateIrr, irrFrom, (m: number, y: number) => judgeGuess(0.15, m, y)]) emptied(pair, (x) => run(x.multiple, x.years));
    emptied({ yearly: 0.2, years: 5 }, (x) => multipleFrom(x.yearly, x.years)); for (const flows of [[-100, 10, 120], [-100, 120]]) emptied(flows, returnsOf); emptied([{ on: '2026-01-01', amount: -100 }, { on: '2027-01-01', amount: 110 }] as const, returnsDated); expect(() => judgeGuess(NaN, 2, 5)).toThrow('A guess has to be a number.');
  });
  // Without a check these came back with no answer, which reads as "no price is low enough"
  it('stops a solver whose target is missing, or whose plan is', () => {
    for (const f of [() => solveEntry(deal(), NaN), () => solveLeverage(deal(), NaN), () => solveFor(deal(), 'exit', NaN), () => solveFor(deal({ plan: { growth: NaN } }), 'margin', 0.2), () => solveLeverage(deal({ plan: { capex: NaN } }), 0.2), () => sensitivity(deal({ plan: { capex: NaN } }))]) expect(f).toThrow(MISSING);
  });
});

describe('what counts as a number', () => {
  it('looks as deep as it has to, and lets words, switches and gaps be', () => {
    for (const fine of [0, -1, 'a', undefined, true, [], {}, { a: { b: [1, { c: undefined, d: 'x' }] } }]) expect(() => onlyNumbers(fine)).not.toThrow(); expect(() => onlyNumbers()).not.toThrow();
    for (const wrong of [NaN, Infinity, -Infinity, [1, NaN], { a: { b: [1, { c: NaN }] } }]) { expect(() => onlyNumbers(wrong)).toThrow(MISSING); expect(() => onlyNumbers(1, wrong)).toThrow(MISSING); }
  });
  it('takes a tax rate from nothing to just under everything', () => {
    expect(() => taxRates(0, 0.25, 0.999)).not.toThrow(); for (const wrong of [-0.01, 1, 25, NaN]) expect(() => taxRates(0.25, wrong)).toThrow('A tax rate has to be between 0% and 100%.');
    for (const run of [() => runLbo(deal({ plan: { taxRate: 1 } })), () => runMerger({ ...MERGER, buyer: { ...MERGER.buyer, taxRate: 1 } }), () => runMerger({ ...MERGER, target: { ...MERGER.target, taxRate: -0.1 } }), () => runPurchase({ price: 1, bookEquity: 1, taxRate: 1 }), () => assetOrStock({ seller: 'cCorp', price: 100, assetBasis: 40, stockBasis: 40, discountRate: 0.1, gainsRate: 1 })]) expect(run).toThrow('A tax rate has to be between 0% and 100%.');
  });
  it('needs a limit for a covenant, and a whole number of years', () => {
    expect(() => runLbo(deal({ covenants: [{ kind: 'leverage', limit: [] }] }))).toThrow('A covenant needs a limit above zero.'); expect(() => runLbo(deal({ covenants: [{ kind: 'leverage', limit: [6, 0] }] }))).toThrow('A covenant needs a limit above zero.');
    for (const years of [0, 2.5, 31]) expect(() => runMerger({ ...MERGER, years })).toThrow('A plan can run from 1 to 30 years.'); for (const years of [1, 30]) expect(runMerger({ ...MERGER, years }).years).toHaveLength(years);
    expect(multipleFrom(0.2, 0)).toBe(1); expect(() => multipleFrom(0.2, -1)).toThrow('A return needs some time to happen in.'); expect(runLbo(deal({ debt: [plain()] })).irr).toBeGreaterThan(0);
  });
});
