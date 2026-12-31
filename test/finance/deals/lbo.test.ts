/** The buyout engine: deals worked out on paper, things that hold for every deal, a second model written another way, and the words it uses. */
import { describe, expect, it } from 'vitest';
import { range, roundTo, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { DEBT_KINDS, inYear, KNOBS, lenders, LIMITS, loan, runLbo, sensitivity, solveEntry, solveFor, solveLeverage, valueBridge, warnings, type DebtKind, type LboInput, type LboResult, type Tranche, type WarningId } from '~/finance/lbo';
import { blockProblems } from '../../helpers/task';
import { deal, plain, randomDeal, roundDeal, smaller } from './buyouts';
import { badly, near, shape, slowIrr } from './helpers';

const amounts = (lines: readonly { id: string; amount: number }[]) => Object.fromEntries(lines.map((l) => [l.id, l.amount]));
const held = (r: LboResult, id: 'sponsor' | 'management' | 'warrants') => r.exit.holders.find((h) => h.id === id)!;

describe('the day of the deal', () => {
  it('buys at 10x with 60% debt', () => {
    const { opening: o } = runLbo(deal());
    expect(o).toMatchObject({ ev: 1000, multiple: 10, total: 1000, debt: 600, senior: 600, sponsor: 400, equity: 400, sponsorShare: 1, fees: 0, equityPrice: null });
    expect(o.sources).toEqual([{ id: 'loan', label: 'Loan', amount: 600, turns: 6, share: 0.6 }, { id: 'sponsor', label: 'Sponsor equity', amount: 400, turns: 4, share: 0.4 }]);
  });
  // Deal fees 2% of 1,000 = 20. The loan costs 2% + 1% of 600 = 12 + 6. The revolver costs 1% of its limit of 100 = 1. In all 1,000 + 25 + 20 + 13 + 6 = 1,064
  it('pays fees, a discount and minimum cash', () => {
    const { opening: o } = runLbo(deal({ minCash: 25, dealFees: 0.02, rollover: 64, debt: [plain({ id: 'line', kind: 'revolver', turns: 0, limit: 100, fee: 0.01 }), plain({ fee: 0.02, discount: 0.01 })] }));
    expect(amounts(o.uses)).toEqual({ business: 1000, minCash: 25, dealFees: 20, financing: 13, discount: 6 });
    expect(amounts(o.sources)).toEqual({ loan: 600, rollover: 64, sponsor: 400 });
    near(o.fees, 39); near(o.sponsorShare, 400 / 464); near(o.total, 1064);
  });
  // $50 plus 30% is $65, times 20m shares is 1,300. Add 200 of debt, take off 50 of cash: 1,450, which is 10x 145
  it('buys a listed company by the share', () => {
    const { opening: o } = runLbo(deal({ ebitda: 145, price: { share: 50, premium: 0.3, shares: 20, debt: 200, cash: 50 }, minCash: 30, dealFees: 0.02 }));
    expect(o).toMatchObject({ perShare: 65, equityPrice: 1300 }); near(o.ev, 1450); near(o.multiple, 10);
    expect(amounts(o.uses)).toEqual({ shares: 1300, oldDebt: 200, minCash: 30, dealFees: 29 });
    expect(amounts(o.sources)).toEqual({ loan: 870, oldCash: 50, sponsor: 639 });
  });
  // A form with an empty field hands over undefined. That may not wipe out the usual rate
  it('fills in the usual terms of a loan', () => { const usual = loan('mezzanine', { turns: 1 }); expect(usual).toEqual({ id: 'mezzanine', name: 'Mezzanine debt', kind: 'mezzanine', ...DEBT_KINDS.mezzanine.usual, turns: 1 }); expect(loan('mezzanine', { turns: 1, rate: undefined, pik: undefined, name: undefined })).toEqual(usual); expect(loan('mezzanine', { id: 'second', rate: 0.09, pik: 0 })).toEqual({ ...usual, id: 'second', rate: 0.09, pik: 0, turns: undefined }); });
  it('knows which debt is senior', () => {
    const { opening: o } = runLbo(deal({ debt: [loan('termB', { turns: 3 }), loan('seniorNotes', { turns: 1 }), loan('mezzanine', { turns: 1 }), loan('sellerNote', { amount: 50 })] }));
    near(o.debt, 550); near(o.senior, 400);
    const each = (Object.keys(DEBT_KINDS) as DebtKind[]).filter((kind) => runLbo(deal({ debt: [loan(kind, { turns: 1, limit: 100 })] })).opening.senior === 100);
    expect(each).toEqual(['revolver', 'termA', 'termB', 'unitranche', 'secondLien', 'seniorNotes']);
    near(runLbo(deal({ debt: [loan('seniorNotes', { turns: 1, senior: false })] })).opening.senior, 0);
    // Spare cash goes to loans from banks and funds. Notes stay out until they fall due
    expect((Object.keys(DEBT_KINDS) as DebtKind[]).filter((kind) => loan(kind).sweep)).toEqual(['termA', 'termB', 'unitranche']); expect([loan('termB').repay, DEBT_KINDS.termB.what]).toEqual([0.01, expect.stringContaining('Only about 1% has to be repaid each year')]);
  });
});

describe('one year at a time', () => {
  // Revenue 550, EBITDA 110, depreciation 3% = 16.5, capital spending 4% = 22, working capital 20% of 50 = 10, interest 60
  it('goes from EBITDA to cash', () => {
    const y = runLbo(deal({ plan: { growth: 0.1, depreciation: 0.03, capex: 0.04, workingCapital: 0.2 } })).years[0];
    near(y.revenue, 550); near(y.ebitda, 110); near(y.depreciation, 16.5); near(y.ebit, 93.5); near(y.preTax, 33.5); near(y.tax, 8.375); near(y.netIncome, 25.125); near(y.workingCapital, 10); near(y.freeCash, 9.625);
  });
  it('follows a plan that changes by year, and carries the last year on', () => {
    const { years } = runLbo(deal({ plan: { growth: [0.1, 0, 0.2], margin: [0.2, 0.25], years: 5 } }));
    expect(years.map((y) => Math.round(y.revenue * 100) / 100)).toEqual([550, 550, 660, 792, 950.4]);
    near(years[1].ebitda, 137.5); near(years[4].margin, 0.25); expect(years).toHaveLength(5);
  });
  // 525, then 5% more and 50 bought is 601.25, which is 14.5% more than 525. After that, 5% again
  it('says how fast revenue grows, with what was bought', () => { const { years } = runLbo(deal({ plan: { growth: 0.05 }, addOns: [{ year: 2, ebitda: 10, multiple: 6, revenue: 50 }] })); [0.05, 601.25 / 525 - 1, 0.05].forEach((x, i) => near(years[i].growth, x, 1e-12)); });
  // Interest falls as debt does: 60, 57, 53.775 and so on, and 75% of what is left repays debt
  it('sweeps spare cash into the loan', () => {
    const { years, exit } = runLbo(deal({}, { sweep: true }));
    [570, 537.75, 503.08125, 465.81234375, 425.74826953125].forEach((x, i) => near(years[i].debt, x));
    near(years[2].interest, 53.775); near(exit.equity, 574.25173046875); near(years[4].stats.repaid, 1 - 425.74826953125 / 600); near(years[4].cash, 0);
  });
  it('sweeps only part of the spare cash when told to, and leaves last year’s alone', () => {
    const { years } = runLbo(deal({ plan: { sweep: 0.5 } }, { sweep: true }));
    near(years[0].swept, 15); near(years[0].cash, 15);
    near(years[1].swept, 0.5 * (100 - 58.5) * 0.75); near(years[1].cash, 15 + 0.5 * (100 - 58.5) * 0.75);
  });
  it('pays off the first loan in line before the second', () => {
    const { years } = runLbo(deal({ debt: [plain({ id: 'a', turns: 0.2, sweep: true }), plain({ id: 'b', turns: 5.8, sweep: true }), plain({ id: 'c', kind: 'seniorNotes', turns: 0 })] }));
    expect(years[0].loans.map((l) => Math.round(l.closing * 1e6) / 1e6)).toEqual([0, 570, 0]); near(years[0].loans[0].swept, 20); near(years[0].loans[1].swept, 10);
  });
  it('makes the repayments a loan asks for', () => {
    const { years } = runLbo(deal({ debt: [plain({ id: 'a', kind: 'termA', turns: 1, repay: [0.05, 0.1, 0.5, 0.5] }), plain({ id: 'b', turns: 1 })] }));
    expect(years.slice(0, 5).map((y) => Math.round(y.loans[0].required * 1e6) / 1e6)).toEqual([5, 10, 50, 35, 0]);
    near(years[0].cash, (100 - 20) * 0.75 - 5);
  });
  it('charges the base rate or the floor, whichever is higher', () => {
    const at = (baseRate: number) => runLbo(deal({ plan: { baseRate } }, { rate: { spread: 0.05, floor: 0.04 } })).years[0].interest;
    near(at(0.03), 54); near(at(0.05), 60);
  });
  // A bad year: EBITDA 40, interest 60. The line lends 20, then costs 2 more. The loss of 20 comes off next year’s income of 38, and 18 is taxed
  it('draws on the revolver in a bad year and pays it back in a good one', () => {
    const { years } = runLbo(deal({ minCash: 10, plan: { margin: [0.08, 0.2] }, debt: [plain({ id: 'line', kind: 'revolver', turns: 0, limit: 50 }), plain()] }));
    expect(years[0]).toMatchObject({ drawn: 20, cash: 10, short: 0, tax: 0, losses: 20, debt: 620 }); near(years[0].deferredTax, -5);
    near(years[1].interest, 62); near(years[1].tax, 4.5); near(years[1].freeCash, 33.5); near(years[1].loans[0].swept, 20); near(years[1].cash, 23.5); expect(years[1].losses).toBe(0);
  });
  it('says so when the revolver is full', () => {
    const { years } = runLbo(deal({ minCash: 10, plan: { margin: [0.08, 0.2] }, debt: [plain({ id: 'line', kind: 'revolver', turns: 0, limit: 15 }), plain()] }));
    expect(years[0]).toMatchObject({ drawn: 15, cash: 5, short: 5 });
  });
  // Nothing earned in year 1, so 60 of interest is a loss. In year 2 income is 40, and losses can take 80% of it: 32
  it('lets old losses cover at most 80% of income', () => {
    const { years } = runLbo(deal({ minCash: 60, plan: { margin: [0, 0.2] } }));
    near(years[0].losses, 60); near(years[1].tax, 2); near(years[1].losses, 28);
  });
  // EBITDA 100, depreciation 20, interest 60. 30% of EBITDA is 30 and of EBIT is 24
  it.each([['none', 5, 0], ['ebitda', 12.5, 30], ['ebit', 14, 36]] as const)('limits interest: %s', (interestLimit, tax, putOff) => {
    const { years } = runLbo(deal({ plan: { depreciation: 0.04, interestLimit } }));
    near(years[0].tax, tax); near(years[0].putOff, putOff); near(years[1].putOff, putOff * 2); near(years[0].netIncome, 15); near(years[0].deferredTax, 5 - tax);
  });
  // Depreciation of 125 is more than EBITDA. 30% of a loss of 25 is nothing, so all 60 waits, and the 25 is carried forward. With EBITDA as the base, 30 fits and makes the loss 55
  it.each([['ebit', 60, 25], ['ebitda', 30, 55]] as const)('has no room under a limit on EBIT once EBIT is gone: %s', (interestLimit, putOff, losses) => { const [y] = runLbo(deal({ plan: { depreciation: 0.25, interestLimit } })).years; near(y.putOff, putOff); near(y.deducted, 60 - putOff); near(y.losses, losses); near(y.tax, 0); });
  // Year 2 earns 300, so 90 of interest fits: this year’s 60 and the 30 that waited
  it('deducts the interest that waited once there is room', () => {
    const { years } = runLbo(deal({ plan: { margin: [0.2, 0.6], depreciation: 0.04, interestLimit: 'ebitda' } }));
    near(years[1].deducted, 90); near(years[1].putOff, 0); near(years[1].tax, 47.5);
  });
  // 100 over 10 years. The books take off 10 a year, and the tax return only does when the deal lets it
  it('amortizes new intangibles for the books, and for tax only when that is allowed', () => {
    const at = (deductible: boolean) => runLbo(deal({ plan: { intangibles: { amount: 100, years: 10, deductible } } })).years[0];
    expect(at(false)).toMatchObject({ amortization: 10, preTax: 30, tax: 10, deferredTax: -2.5, netIncome: 22.5, freeCash: 30 });
    expect(at(true)).toMatchObject({ preTax: 30, tax: 7.5, deferredTax: 0, netIncome: 22.5, freeCash: 32.5 });
  });
  it('spreads fees and the discount over the term, and moves no cash with them', () => {
    const { years } = runLbo(deal({ plan: { years: 6 } }, { fee: 0.02, discount: 0.01, term: 4 }));
    expect(years.map((y) => y.feeCost)).toEqual([4.5, 4.5, 4.5, 4.5, 0, 0]); near(years[0].freeCash, 30 + 4.5 * 0.25);
  });
  it('charges a fee on what is left of the revolver', () => near(runLbo(deal({ debt: [plain({ id: 'line', kind: 'revolver', turns: 0, amount: 40, limit: 100, unusedFee: 0.005 }), plain()] })).years[0].interest, 60 + 4 + 0.3));
  // 8% in cash and 4% added: 100 becomes 121.67 in five years
  it('adds PIK interest to the loan, and deducts it', () => {
    const { years } = runLbo(deal({ debt: [plain({ kind: 'mezzanine', turns: 1, rate: 0.08, pik: 0.04 })] }));
    near(years[4].debt, 100 * 1.04 ** 5); near(years[1].interest, 8.32); near(years[0].tax, 22); near(years[0].freeCash, 70); near(years[0].pik, 4);
  });
  it('pays the sponsor its yearly fee, and leaves EBITDA alone', () => { const y = runLbo(deal({ plan: { managementFee: 4 } })).years[0]; near(y.ebitda, 100); near(y.freeCash, 27); });
  it('earns interest on cash', () => { const { years } = runLbo(deal({ minCash: 25, plan: { cashRate: 0.02 } })); near(years[0].interestIncome, 0.5); near(years[1].interestIncome, 0.02 * (25 + 30.375)); });
  // Repaying S costs 1.02 S and saves 0.25 x 0.02 S of tax, out of 30: S = 30 / 1.015
  it('pays a premium for sweeping a loan with call protection', () => { const y = runLbo(deal({}, { sweep: true, call: [0.02] })).years[0]; near(y.swept, 30 / 1.015); near(y.premium, 0.6 / 1.015); near(y.cash, 0); });
});

describe('interest on average balances', () => {
  // Cash F = 0.75 (100 - I), and I = 10% of (600 + 600 - F) / 2, so F = 0.75 (100 - 60) / (1 - 0.75 x 0.05)
  it('matches the answer worked out with algebra', () => {
    const y = runLbo(deal({ plan: { interestOn: 'average' } }, { sweep: true })).years[0], cash = 30 / 0.9625;
    near(y.freeCash, cash, 1e-9); near(y.debt, 600 - cash, 1e-9); near(y.interest, 60 - 0.05 * cash, 1e-9);
  });
  it('shows each guess closing in', () => {
    const { guesses } = runLbo(deal({ plan: { interestOn: 'average' } }, { sweep: true })).years[0];
    near(guesses[0], 60); near(guesses[1], 58.5); expect(guesses.length).toBeGreaterThan(4); expect(guesses.length).toBeLessThan(15);
    for (let i = 2; i < guesses.length; i++) expect(Math.abs(guesses[i] - guesses[i - 1])).toBeLessThan(Math.abs(guesses[i - 1] - guesses[i - 2]));
    expect(runLbo(deal({}, { sweep: true })).years[0].guesses).toEqual([60]);
    for (const y of runLbo(deal({ plan: { interestOn: 'average', sweep: 0.5, cashRate: 0.03 } }, { sweep: true, call: [0.03, 0.02, 0.01] })).years) expect(y.guesses.length).toBeLessThan(20); // with interest on cash and a premium moving as well
  });
  it('counts a revolver that is drawn evenly over the year', () => {
    // Short by S = 60 + 0.05 S - 40 before tax does anything, so S = 20 / 0.95
    const y = runLbo(deal({ plan: { margin: 0.08, interestOn: 'average' }, debt: [plain({ id: 'line', kind: 'revolver', turns: 0, limit: 50 }), plain()] })).years[0];
    near(y.drawn, 20 / 0.95, 1e-9);
  });
});

describe('selling', () => {
  // Capital spending of 30 takes all the cash, so nothing is repaid and nothing builds up
  const still = (more: Partial<LboInput> = {}) => runLbo(deal({ plan: { capex: 0.06 }, ...more }));
  it.each([[10, 1, 0], [12, 1.5, 0.0844718], [8, 0.5, -0.1294494], [14, 2, 0.1486984]])('flat, no paydown, sold at %dx: %dx', (multiple, moic, irr) => { const r = still({ exit: { multiple } }); near(r.moic, moic); near(r.irr, irr); });
  it('keeps the cash for the owners when no loan can be repaid', () => { const r = runLbo(deal()); near(r.exit.cash, 150); near(r.exit.equity, 550); near(r.moic, 1.375); near(r.irr, 0.0657628); });
  // No debt: 1,000 in. EBITDA 110, 121, 133.1, 146.41, 161.051 adds up to 671.561, and 75% of it is kept
  it('grows without debt', () => { const r = runLbo(deal({ debt: [], plan: { growth: 0.1 } })); near(r.exit.equity, 1610.51 + 503.67075); near(r.moic, 2.11418075); expect(r.years[0].stats).toMatchObject({ leverage: 0, coverage: null, repaid: 0 }); });
  it('lists only those who own something', () => {
    const who = (d: LboInput) => runLbo(d).exit.holders.map((h) => h.id); expect(who(deal())).toEqual(['sponsor']); expect(who(deal({ rollover: 40 }))).toEqual(['sponsor', 'management']); expect(who(deal({}, { warrants: 0.05 }))).toEqual(['sponsor', 'warrants']);
    // The seller’s 400 pays for all the equity
    const r = runLbo(deal({ rollover: 400 })); expect(r.opening).toMatchObject({ sponsor: 0, sponsorShare: 0 }); near(held(r, 'management').proceeds, 550); expect(held(r, 'sponsor')).toMatchObject({ proceeds: 0, moic: null, irr: null });
  });
  it('has nothing to sell when EBITDA is gone', () => { const r = runLbo(deal({ plan: { margin: -0.02 }, exit: { year: 1, fees: 0.02 } })); expect(r.exit).toMatchObject({ ebitda: -10, ev: 0, fees: 0, equity: 0 }); near(r.exit.lost, 660); near(r.exit.unpaid, 10); expect(r.years[0].stats).toMatchObject({ leverage: null, senior: null, net: null }); near(r.years[0].stats.coverage, -1 / 6); });
  it('leaves lenders short when the business is worth too little', () => { const r = still({ exit: { multiple: 5 } }); expect(r).toMatchObject({ moic: 0, irr: -1 }); expect(r.exit).toMatchObject({ equity: 0, lost: 100 }); });
  // 60 of cash after two years, and 600 owed with 12 on top for repaying it early. 545 pays the loan and 5 of the 12. A company that spends 95 a year too much is behind by 190: 120 of that is interest, and 70 other bills
  it('pays the loan first, then the premium, then old bills, and the owners last', () => {
    const early = runLbo(deal({ exit: { year: 2, multiple: 5.45 } }, { call: [0.03, 0.02, 0.01] })); near(early.exit.premium, 5); expect(early.exit).toMatchObject({ lost: 0, unpaid: 0, equity: 0 }); const [lender] = lenders(early); near(lender.back, 120 + 605); expect(lender.lost).toBe(0);
    const broke = (multiple: number, debt?: Tranche[]) => runLbo(deal({ plan: { capex: 0.25 }, exit: { year: 2, multiple }, ...(debt ? { debt } : {}) })).exit, whole = broke(9), some = broke(7.5); expect([whole.lost, whole.unpaid]).toEqual([0, 0]); near(whole.equity, 900 - 600 - 190);
    const none = broke(5), alone = broke(0.6, []); expect([some.lost, some.equity]).toEqual([0, 0]); near(some.unpaid, 40); near(none.lost, 220); near(none.unpaid, 70); expect([alone.debt, alone.lost, alone.overdue]).toEqual([0, 0, 0]); near(alone.unpaid, 40); near(some.overdue, 120);
    // Two loans of 300 with 6 on each. 605 repays both, and the 5 that is left goes to the senior one
    const both = lenders(runLbo(deal({ exit: { year: 2, multiple: 5.45 }, debt: [plain({ turns: 3, call: [0, 0.02] }), plain({ id: 'sub', kind: 'subNotes', turns: 3, call: [0, 0.02] })] }))); near(both[0].back, 60 + 305); near(both[1].back, 60 + 300);
  });
  it('takes fees at exit, and a premium when a loan is repaid early', () => { const r = still({ exit: { year: 2, fees: 0.02 }, debt: [plain({ call: [0.03, 0.02, 0.01] })] }); expect(r.exit).toMatchObject({ fees: 20, premium: 12, equity: 368 }); near(r.irr, Math.sqrt(0.92) - 1); });
  it('works out a sale in every year', () => { const r = still({ exit: { multiple: 12 } }); expect(r.exits).toHaveLength(7); r.exits.forEach((e, i) => near(e.irr, 1.5 ** (1 / (i + 1)) - 1)); expect(r.exit).toBe(r.exits[4]); });
  it('looks as many years ahead as the exit needs', () => expect(runLbo(deal({ exit: { year: 9 } })).years).toHaveLength(9));
  it('gives rollover the same return as the sponsor', () => { const r = runLbo(deal({ rollover: 50 })); near(held(r, 'sponsor').proceeds, 550 * 0.875); near(held(r, 'management').moic, 1.375); near(r.irr, 0.0657628); });
  it('pays options on the gain above their strike', () => {
    const at = (strike?: number) => runLbo(deal({ management: { options: { share: 0.1, strike } } })).exit.management.options;
    near(at(), 15); near(at(1.25), 5); near(at(1.5), 0);
  });
  // Sold at 15x: 1,500 - 600 + 150 = 1,050, which is 2.625x
  it('pays a ratchet on what is above each step', () => {
    const at = (...ratchet: { above: number; share: number }[]) => runLbo(deal({ exit: { multiple: 15 }, management: { ratchet } })).exit.management.ratchet;
    near(at({ above: 2, share: 0.2 }), 50); near(at({ above: 2.5, share: 0.3 }, { above: 2, share: 0.1 }), 20 + 15); near(at({ above: 3, share: 0.5 }), 0);
  });
  // 1,050: 5% to warrants is 52.5. Options take 10% of 997.5 - 400. The rest, 937.75, is split 10% to rollover. The sponsor’s 843.975 is 123.975 above 2x 360
  it('splits the equity between everybody', () => {
    const r = runLbo(deal({ exit: { multiple: 15 }, rollover: 40, management: { options: { share: 0.1 }, ratchet: [{ above: 2, share: 0.2 }] } }, { warrants: 0.05 }));
    near(held(r, 'warrants').proceeds, 52.5); expect(held(r, 'warrants')).toMatchObject({ moic: null, irr: null });
    near(r.exit.management.options, 59.75); near(r.exit.management.rollover, 93.775); near(r.exit.management.ratchet, 24.795); near(held(r, 'sponsor').proceeds, 819.18); near(r.moic, 819.18 / 360);
  });
  it('has no return to give when the sponsor puts nothing in', () => { const r = runLbo(deal({}, { turns: 11 })); expect(r).toMatchObject({ moic: null, irr: null }); near(r.opening.sponsor, -100); });
});

describe('a recap and add-ons', () => {
  // Debt is 537.75 after two years. Back up to 6x lends 62.25, less 2% for the bank. Then 60 of interest again, 30 of cash, and 570 owed at the end of year 3
  const again = runLbo(deal({ recap: { year: 2, leverage: 6, loan: plain({ id: 'new', turns: undefined }) }, exit: { year: 3 } }, { sweep: true }));
  it('borrows and pays the owners', () => {
    expect(again.years[1].recap).toMatchObject({ fees: 0 }); near(again.years[1].recap!.dividend, 62.25); near(again.years[1].debt, 600); near(again.years[1].cash, 0); near(again.years[2].debt, 570);
    near(again.exit.equity, 430); near(again.moic, 492.25 / 400); near(again.irr, slowIrr([-400, 0, 62.25, 430]), 1e-9);
  });
  it('does not happen when the business is sold that year', () => { near(again.exits[1].debt, 537.75); near(again.exits[1].equity, 462.25); near(again.exits[1].irr, Math.sqrt(462.25 / 400) - 1); });
  it('pays the bank before the owners, and lowers the strike by what was paid out', () => {
    const r = runLbo(deal({ rollover: 40, management: { options: { share: 0.1 } }, recap: { year: 2, leverage: 6, loan: loan('termB', { id: 'new', rate: 0.1, fee: 0.02, discount: 0.01, term: 5 }) } }, { sweep: true }));
    near(r.years[1].recap!.fees, 62.25 * 0.03); near(r.years[2].feeCost, (62.25 * 0.03) / 5); near(r.years[1].feeCost, 0);
    near(held(r, 'management').dividends, 62.25 * 0.97 * 0.1); near(r.exit.management.options, 0.1 * (r.exit.equity - 400 + 62.25 * 0.97)); near(sum(r.exit.holders.map((h) => h.proceeds)), r.exit.equity);
  });
  // 62.25 on the way and 430 at the end is 492.25, which is 12.25 above 1.2x 400
  it('counts the dividend in a ratchet', () => near(runLbo({ ...again.input, management: { ratchet: [{ above: 1.2, share: 0.2 }] } }).exit.management.ratchet, 2.45));
  it('starts the new loan’s call prices and repayments when it is taken out', () => {
    const at = (year: number) => runLbo({ ...again.input, exit: { year }, recap: { year: 2, leverage: 6, loan: plain({ id: 'new', call: [0.03, 0.01] }) } }).exit.premium;
    near(at(3), 0.03 * 62.25); near(at(4), 0.01 * 62.25); near(at(5), 0);
    const { years } = runLbo({ ...again.input, recap: { year: 2, leverage: 6, loan: loan('termA', { id: 'new', rate: 0.1, sweep: false }) } });
    [0, 0, 0.05, 0.1, 0.15].forEach((share, i) => near(years[i].loans[1].required, share * 62.25));
    // Fees of 3% over a term of three years: years 3, 4 and 5, and nothing after that
    const short = runLbo({ ...again.input, recap: { year: 2, leverage: 6, loan: plain({ id: 'new', fee: 0.02, discount: 0.01, term: 3 }) } }); [0, 0, 1, 1, 1, 0, 0].forEach((part, i) => near(short.years[i].feeCost, (part * 62.25 * 0.03) / 3));
  });
  // Nothing is swept for two years, so 60 is in the bank. The recap borrows 100 more at 10%, and year 3 makes 100 - 70 - 7.5 = 22.5
  it('sweeps the cash kept from before into the new loan, all of it or a part of this year’s', () => {
    const run = (sweep: number, call?: number[]) => runLbo(deal({ plan: { sweep }, recap: { year: 2, leverage: 7, loan: plain({ id: 'new', sweep: true, call }) } })).years, all = run(1), half = run(0.5);
    near(all[1].cash, 60); near(all[1].recap!.dividend, 100); near(all[2].swept, 82.5); near(all[2].cash, 0); near(half[2].swept, 11.25); near(half[2].cash, 71.25);
    // At 102 the same cash repays less: 1.02 s = 82.5 + 25% of the premium of 0.02 s. The year after, what is left goes at 101
    const dear = run(1, [0.02, 0.01]); near(dear[2].swept, 82.5 / 1.015, 1e-8); near(dear[2].premium, (0.02 * 82.5) / 1.015, 1e-8); near(dear[3].swept, 100 - 82.5 / 1.015, 1e-8); near(dear[3].premium, 0.01 * (100 - 82.5 / 1.015), 1e-8);
  });
  // A strike of 0.1 x 400 is 40, and 62.25 has already been paid out
  it('never takes a strike below nothing', () => near(runLbo({ ...again.input, management: { options: { share: 0.1, strike: 0.1 } } }).exit.management.options, 43));
  it('borrows nothing when debt is already there', () => expect(runLbo(deal({ recap: { year: 1, leverage: 5, loan: plain({ id: 'new' }) } })).years[0].recap).toEqual({ borrowed: 0, fees: 0, filled: 0, dividend: 0 }));
  // 10 of EBITDA at 6x, 5% of fees: 63. It borrows 40 and makes 2 more. Year 2: EBITDA 112, interest 10% of 640 = 64, tax 12, so 36 of cash, and 36 + 30 + 40 - 63 is left
  it('buys a smaller company', () => {
    const { years, exit } = runLbo(deal({ addOns: [{ year: 2, ebitda: 10, multiple: 6, synergies: 2, fees: 0.05, borrow: { loan: 'loan', turns: 4 } }], plan: { workingCapital: 0.5 } }));
    near(years[1].ebitda, 112); near(years[1].revenue, 550); near(years[1].bought.ebitda, 12); near(years[1].acquisitions, 63); near(years[1].interest, 64); near(years[1].workingCapital, 0); near(years[1].cash, 43); near(years[1].debt, 640); near(exit.ev, 1120);
  });
  // 10 of EBITDA at the 20% the business made on the day of the deal is 50 of revenue, whatever the plan does with its own margin. Dividing by a planned margin of 0% once gave an add-on endless revenue
  it('gives an add-on the margin of the day of the deal', () => {
    for (const margin of [0, -0.05, 0.1, 0.25, [0.2, 0, 0.3]]) {
      const d = deal({ plan: { margin, capex: 0.02 }, addOns: [{ year: 2, ebitda: 10, multiple: 6 }] }), { years, exit } = runLbo(d); near(years[1].bought.revenue, 50); near(years[1].revenue, 550); near(years[1].capex, 11);
      expect([...years.flatMap((y) => [y.revenue, y.ebitda, y.cash, y.debt]), exit.equity].every(Number.isFinite)).toBe(true); expect(() => [solveEntry(d, 0.2), solveLeverage(d, 0.2)]).not.toThrow();
    }
  });
  it('lets the bought company grow with the rest', () => { const { years } = runLbo(deal({ plan: { growth: 0.1 }, addOns: [{ year: 2, ebitda: 10, multiple: 6, revenue: 40 }] })); near(years[1].ebitda, 131); near(years[2].bought.ebitda, 11); near(years[2].bought.revenue, 44); near(years[2].revenue, 665.5 + 44); });
});

describe('what lenders look at', () => {
  const r = runLbo(deal({ minCash: 20, plan: { capex: 0.02, depreciation: 0.02 }, covenants: [{ kind: 'leverage', limit: [6, 5.8] }, { kind: 'coverage', limit: 1.5 }, { kind: 'senior', limit: 3 }, { kind: 'fixedCharge', limit: 1.2 }], debt: [plain({ turns: 4, repay: 0.05, sweep: true }), plain({ id: 'sub', kind: 'subNotes', turns: 2 })] }));
  // EBITDA 100, capital spending and depreciation 10, interest 60, so 30 before tax and 7.5 of tax. 22.5 repays debt, 20 of it because it has to
  it('works out the ratios', () => { const s = r.years[0].stats; near(s.leverage, 5.775); near(s.senior, 3.775); near(s.net, 5.575); near(s.coverage, 100 / 60); near(s.afterCapex, 1.5); near(s.fixedCharge, 82.5 / 80); near(s.repaid, 22.5 / 600); });
  it('says how far EBITDA can fall before a covenant breaks', () => {
    const [leverage, coverage, senior, fixed] = r.years[0].tests;
    near(leverage.headroom, 1 - 577.5 / 600); expect(leverage.ok).toBe(true); near(coverage.headroom, 0.1); near(senior.headroom, 1 - 377.5 / 300); expect(senior.ok).toBe(false); near(fixed.headroom, 1 - (1.2 * 80 + 17.5) / 100); expect(fixed.ok).toBe(false);
    near(r.years[1].tests[0].limit, 5.8); near(r.years[4].tests[0].limit, 5.8);
  });
  // Debt stays at 600 and interest at 60, so 6x and 1.67x are met with nothing to spare. In year 2 there is no EBITDA at all
  it('passes a covenant that is met exactly, and has no headroom to show without EBITDA', () => {
    const { years } = runLbo(deal({ plan: { margin: [0.2, 0] }, covenants: [{ kind: 'leverage', limit: 6 }, { kind: 'coverage', limit: 100 / 60 }] }));
    for (const t of years[0].tests) { expect(t.ok).toBe(true); near(t.headroom, 0, 1e-12); } for (const t of years[1].tests) expect(t).toMatchObject({ ok: false, headroom: null }); expect(years[1].stats.leverage).toBeNull();
  });
  it('puts headroom at exactly the fall in EBITDA that breaks a leverage covenant', () => {
    const { headroom } = r.years[0].tests[0], after = r.years[0].debt / (100 * (1 - headroom!)); near(after, 6);
  });
});

describe('what each lender earns', () => {
  it('is the rate, more with a discount, and more again with a premium', () => {
    const [plainly] = lenders(runLbo(deal())); near(plainly.irr, 0.1, 1e-9); expect(plainly).toMatchObject({ lent: 600, back: 900, moic: 1.5, lost: 0 });
    near(lenders(runLbo(deal({}, { discount: 0.02 })))[0].irr, slowIrr([-588, 60, 60, 60, 60, 660]), 1e-9);
    near(lenders(runLbo(deal({ exit: { year: 2 } }, { call: [0.02, 0.01] })))[0].irr, slowIrr([-600, 60, 666]), 1e-9);
  });
  // All of it comes back at 102 whether it is swept or repaid at the sale, with a year of interest: 672 for 600, or for 588
  it('earns the premium on what is swept as well', () => { const at = (discount: number) => lenders(runLbo(deal({ exit: { year: 1 } }, { sweep: true, call: [0.02], discount })))[0]; near(at(0).irr, 0.12, 1e-9); near(at(0).lent, 600); near(at(0).back, 672); near(at(0.02).irr, 672 / 588 - 1, 1e-9); });
  // 62.25 lent at 99 in year 2 comes back a year later with 10% of interest and 3% on top
  it('follows the lender in a recap', () => { const [old, fresh] = lenders(runLbo(deal({ recap: { year: 2, leverage: 6, loan: plain({ id: 'new', call: [0.03, 0.01], discount: 0.01 }) }, exit: { year: 3 } }, { sweep: true }))); near(old.irr, 0.1, 1e-9); near(fresh.lent, 62.25 * 0.99); near(fresh.back, 62.25 * 1.13); near(fresh.irr, 1.13 / 0.99 - 1, 1e-9); });
  // Without discounts, premiums and warrants a lender earns its rate, whatever is repaid, drawn or lent on the way
  it('is exactly the rate for any plain loan that charges nothing for standing by, on 300 random deals', () => {
    let seen = 0, more = 0;
    for (let i = 0; i < 300; i++) {
      const d = randomDeal(new Rng(`lender ${i}`)), bare = <T extends object>(t: T): T => ({ ...t, discount: 0, call: [], warrants: 0, unusedFee: 0 }), base = 0.045, r = runLbo({ ...d, debt: d.debt!.map(bare), recap: d.recap && { ...d.recap, loan: bare(d.recap.loan) }, plan: { ...d.plan, baseRate: base, interestOn: 'opening' } }), tranches = [...r.input.debt!, ...(r.input.recap ? [r.input.recap.loan] : [])];
      for (const [k, l] of lenders(r).entries()) { if (l.irr === null || l.lost > 0 || r.years.slice(0, r.exit.year).some((y) => y.loans[k].late > 0)) continue; const t = tranches[k]; near(l.irr, (typeof t.rate === 'number' ? t.rate : t.rate.spread + base) + (t.pik ?? 0), 1e-9); seen++; if (l.lent > r.loans[k].face + 1e-6) more++; }
    }
    expect(seen).toBeGreaterThan(400); expect(more).toBeGreaterThan(60);
  });
  // 40 of 100 is drawn, at 8%, and the other 60 costs 0.5%: 3.2 and 0.3
  it('gets the fee on what a revolver has not lent', () => { const r = runLbo(deal({ exit: { year: 1 }, debt: [plain({ id: 'line', kind: 'revolver', turns: 0.4, limit: 100, rate: 0.08, unusedFee: 0.005 })] })), [l] = lenders(r); near(r.years[0].loans[0].interest, 3.2); near(r.years[0].loans[0].unused, 0.3); near(r.years[0].interest, 3.5); near(l.back, 43.5); near(l.irr, 0.0875, 1e-9); });
  // 8 of cash a year on a balance that grows 4%, then 121.67 and 5% of the equity
  it('counts PIK interest and warrants for mezzanine', () => {
    const r = runLbo(deal({ debt: [plain({ kind: 'mezzanine', turns: 1, rate: 0.08, pik: 0.04, warrants: 0.05 })] })), [m] = lenders(r), cash = [0, 1, 2, 3, 4].map((i) => 8 * 1.04 ** i);
    cash[4] += 100 * 1.04 ** 5 + 0.05 * r.exit.equity; near(m.irr, slowIrr([-100, ...cash]), 1e-9); expect(m.irr!).toBeGreaterThan(0.12);
  });
  // Each lent 100 at 10%: 50 of interest and 100 back, and then 3% or 1% of the equity
  it('gives each lender its own warrants', () => {
    const r = runLbo(deal({ debt: [plain({ id: 'a', turns: 1, warrants: 0.03 }), plain({ id: 'b', turns: 1, warrants: 0.01 })] })), [a, b] = lenders(r);
    near(a.back, 150 + 0.03 * r.exit.equity, 1e-9); near(b.back, 150 + 0.01 * r.exit.equity, 1e-9);
  });
  it('gives nothing extra to a lender without warrants', () => {
    const r = runLbo(deal({ debt: [plain({ turns: 4 }), plain({ id: 'mezz', kind: 'mezzanine', turns: 1, warrants: 0.05 })] })), [bank, mezz] = lenders(r); near(bank.back, 600, 1e-9); near(bank.irr, 0.1, 1e-9); near(mezz.back, 150 + 0.05 * r.exit.equity, 1e-9);
  });
  it('leaves out a recap that does not happen because the business is sold that year', () => { const r = runLbo(deal({ recap: { year: 2, leverage: 7, loan: plain({ id: 'new' }) }, exit: { year: 2 } })); expect(lenders(r).map((l) => l.id)).toEqual(['loan']); expect(lenders(r, 3).map((l) => l.id)).toEqual(['loan', 'new']); });
  // Sold for 500 with 600 owed: the senior loan is paid in full and the junior one gets half
  it('makes the last in line lose first', () => {
    const r = runLbo(deal({ plan: { capex: 0.06 }, exit: { multiple: 5 }, debt: [plain({ turns: 4 }), plain({ id: 'sub', kind: 'subNotes', turns: 2 })] })), [senior, junior] = lenders(r);
    expect(senior.lost).toBe(0); near(senior.irr, 0.1, 1e-9); near(junior.lost, 100); near(junior.irr, slowIrr([-200, 20, 20, 20, 20, 120]), 1e-9);
    const two = lenders(runLbo(deal({ plan: { capex: 0.06 }, exit: { multiple: 5 }, debt: [plain({ turns: 4 }), plain({ id: 'sub', kind: 'subNotes', turns: 1 }), plain({ id: 'mezz', kind: 'mezzanine', turns: 1 })] }))); [0, 0, 100].forEach((lost, i) => near(two[i].lost, lost));
  });
  // The junior loan only adds its interest to what is owed, 200 x 1.1^5, and nothing is left for it
  it('has no return to show for a loan never drawn, and shows a loss of everything', () => {
    const [line, , junior] = lenders(runLbo(deal({ exit: { multiple: 0 }, debt: [plain({ id: 'line', kind: 'revolver', turns: 0, limit: 50 }), plain({ turns: 4 }), plain({ id: 'sub', kind: 'mezzanine', turns: 2, rate: 0, pik: 0.1 })] })));
    expect(line).toMatchObject({ lent: 0, back: 0, lost: 0, moic: null, irr: null }); expect(junior).toMatchObject({ lent: 200, back: 0, moic: 0, irr: -1 }); near(junior.lost, 200 * 1.1 ** 5);
  });
});

// ------------------------------------------------------------------------------------------------ every deal

const DEALS = Array.from({ length: 400 }, (_, i) => runLbo(randomDeal(new Rng(`lbo ${i}`))));

describe('every deal', () => {
  it('comes out the same for a business a thousandth of the size, in the same words', () => {
    const ratio = /\.(stats\.\w+|multiple|perShare|share|turns|sponsorShare|year|growth|margin|moic|irr|limit|actual|headroom)$/;
    /** Every number is either a ratio, which stays, or money, which is a thousandth. */
    const same = (a: unknown, b: unknown, at: string): void => {
      if (typeof a === 'number' && typeof b === 'number') { const want = ratio.test(at) ? a : a / 1000; if (Math.abs(b - want) > 1e-7 * Math.max(1, Math.abs(want))) throw new Error(`${at}: ${a} became ${b}`); }
      else if (typeof a === 'string' && typeof b === 'string') expect(shape(b), at).toBe(shape(a));
      else if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object') { expect(Object.keys(b), at).toEqual(Object.keys(a)); for (const [k, v] of Object.entries(a)) if (k !== 'guesses') same(v, (b as Record<string, unknown>)[k], `${at}.${k}`); }
      else expect(b, at).toBe(a);
    };
    for (const [i, a] of DEALS.slice(0, 100).entries()) { const b = runLbo(smaller(a.input)); for (const of of [(r: LboResult) => r.opening, (r: LboResult) => r.loans, (r: LboResult) => r.years, (r: LboResult) => r.exits, (r: LboResult) => lenders(r), (r: LboResult) => valueBridge(r), (r: LboResult) => warnings(r)]) same(of(a), of(b), `deal ${i}`); }
  });
  it('has sources that equal uses', () => { for (const { opening: o } of DEALS) { near(sum(o.sources.map((l) => l.amount)), o.total, 1e-8); near(sum(o.uses.map((l) => l.amount)), o.total, 1e-8); near(sum(o.sources.map((l) => l.share)), 1, 1e-9); } });
  it('never owes less than nothing, and every loan adds up', () => {
    for (const { years } of DEALS) for (const [i, y] of years.entries()) {
      y.loans.forEach((l, k) => { expect(l.closing).toBeGreaterThanOrEqual(0); expect(Math.min(l.required, l.swept, l.added, l.pik)).toBeGreaterThanOrEqual(-1e-12); near(l.closing, l.opening + l.added + l.pik - l.required - l.swept, 1e-8); if (i) near(l.opening, years[i - 1].loans[k].closing, 1e-9); });
      near(y.debt, sum(y.loans.map((l) => l.closing)), 1e-8);
    }
  });
  it('keeps the minimum cash, or has a full revolver and says how short it is', () => {
    let short = 0;
    for (const { input, years } of DEALS) {
      const line = (input.debt ?? []).findIndex((t) => t.kind === 'revolver'), limit = input.debt?.[line]?.limit ?? 0;
      for (const y of years) {
        near(y.short, Math.max(0, (input.minCash ?? 0) - y.cash), 1e-8);
        if (y.short > 1e-9) { short++; near(line < 0 ? 0 : y.loans[line].closing, limit, 1e-8); expect(y.swept).toBeLessThan(1e-9); }
        if (line >= 0) { expect(y.loans[line].closing).toBeLessThanOrEqual(limit + 1e-8); if (y.drawn > 1e-9) near(y.short > 0 ? y.short : 0, Math.max(0, (input.minCash ?? 0) - y.cash), 1e-8); }
        if (y.drawn > 1e-9 && y.short < 1e-9) near(y.cash, input.minCash ?? 0, 1e-8);
      }
    }
    expect(short).toBeGreaterThan(20); // it does happen in this set, so the check means something
  });
  it('has books that balance', () => {
    for (const { years, input } of DEALS) for (const [i, y] of years.entries()) {
      const cash = y.cash - (i ? years[i - 1].cash : input.minCash ?? 0), debt = y.debt - (i ? years[i - 1].debt : sum(y.loans.map((l) => l.opening))), feesPaid = y.recap?.fees ?? 0;
      const assets = cash + y.capex - y.depreciation + y.workingCapital - y.amortization + y.acquisitions + feesPaid - y.feeCost;
      near(assets, debt + y.deferredTax + y.netIncome - (y.recap?.dividend ?? 0), 1e-7);
      near(y.freeCash, y.netIncome + y.depreciation + y.amortization + y.pik + y.feeCost + y.premium + y.deferredTax - y.capex - y.workingCapital, 1e-7);
      near(y.netIncome, y.preTax - y.tax - y.deferredTax, 1e-9);
    }
  });
  it('shares out the whole of the equity at exit, and nobody gets less than nothing', () => {
    for (const { exits } of DEALS) for (const e of exits) { near(sum(e.holders.map((h) => h.proceeds)), e.equity, 1e-8); for (const h of e.holders) expect(h.proceeds).toBeGreaterThanOrEqual(-1e-9); near(e.equity - e.lost - e.unpaid, e.ev - e.fees - e.debt - e.premium + e.cash, 1e-7); expect(e.lost).toBeLessThanOrEqual(e.debt + e.overdue + 1e-9); expect(e.unpaid).toBeLessThanOrEqual(Math.max(0, -e.cash) - e.overdue + 1e-9); expect(e.overdue).toBeGreaterThanOrEqual(0); }
  });
  it('explains the whole gain, in every year', () => {
    for (const r of DEALS) for (const e of r.exits) { const b = valueBridge(r, e.year); if (b.chart) near(sum(b.parts.map((p) => p.value)), b.gain, 1e-6); else expect([b.parts, r.opening.sponsor <= 0]).toEqual([[], true]); near(b.gain, e.holders[0].dividends + e.holders[0].proceeds - r.opening.sponsor, 1e-7); }
  });
  it('gives lenders everything the business does not give its owners', () => {
    for (const r of DEALS) near(sum(lenders(r).map((l) => l.lost)), r.exit.lost, 1e-7);
  });
  it('gives each holder the return its flows have', () => {
    for (const { years, exits, opening } of DEALS.slice(0, 120)) for (const e of exits) {
      const s = e.holders[0]; if (opening.sponsor <= 0 || e.equity <= 0) continue;
      const flows = [-opening.sponsor, ...years.slice(0, e.year).map((y) => (y.year < e.year ? (y.recap?.dividend ?? 0) * opening.sponsorShare : 0))]; flows[e.year] += s.proceeds;
      near(s.irr, slowIrr(flows), 1e-7);
    }
  });
});

/**
 * The same years by a slower road, sharing nothing with the engine: guess the year’s cash interest, see what interest that guess leads to,
 * and halve the gap until the two agree. It leaves out recaps, which are checked by hand above.
 */
function longWay(d: LboInput): { cash: number; debt: number; netIncome: number; interest: number }[] {
  const p = d.plan ?? {}, t = p.taxRate ?? 0.25, loans = d.debt ?? [], owed = loans.map((l) => l.amount ?? (l.turns ?? 0) * d.ebitda), asked = [...owed], out: ReturnType<typeof longWay> = [];
  const upfront = loans.map((l, i) => [(l.fee ?? 0) * (l.kind === 'revolver' ? l.limit! : owed[i]), (l.discount ?? 0) * owed[i], l.term ?? 7]);
  let cash = d.minCash ?? 0, sales = d.revenue, last = d.revenue, extraSales = 0, extraEbitda = 0, waiting = 0, losses = 0;
  for (let y = 1; y <= (d.exit?.year ?? 5); y++) {
    const g = 1 + inYear(p.growth, y); sales *= g; extraSales *= g; extraEbitda *= g;
    let price = 0, newSales = 0; const margin = inYear(p.margin, y, d.ebitda / d.revenue), begin = [...owed];
    for (const a of d.addOns ?? []) if (a.year === y) {
      const s = a.revenue ?? a.ebitda / (d.ebitda / d.revenue); newSales += s; extraEbitda += a.ebitda + (a.synergies ?? 0); price += a.ebitda * a.multiple * (1 + (a.fees ?? 0));
      if (a.borrow) { const k = loans.findIndex((l) => l.id === a.borrow!.loan); begin[k] += a.borrow.turns * a.ebitda; asked[k] += a.borrow.turns * a.ebitda; price -= a.borrow.turns * a.ebitda; }
    }
    extraSales += newSales;
    const total = sales + extraSales, ebitda = sales * margin + extraEbitda, dep = inYear(p.depreciation, y) * total, amort = p.intangibles && y <= p.intangibles.years ? p.intangibles.amount / p.intangibles.years : 0, taxAmort = p.intangibles?.deductible ? amort : 0;
    const capex = inYear(p.capex, y) * total, nwc = inYear(p.workingCapital, y) * (total - last - newSales), fee = inYear(p.managementFee, y), base = inYear(p.baseRate, y, 0.04), mean = p.interestOn === 'average', min = d.minCash ?? 0;
    const must = loans.map((l, i) => (l.kind === 'revolver' ? 0 : Math.min(begin[i], inYear(l.repay, y) * asked[i]))), pik = loans.map((l, i) => begin[i] * (l.pik ?? 0)), line = loans.findIndex((l) => l.kind === 'revolver');
    const arranged = sum(upfront.map(([f, , n]) => (y <= n ? f / n : 0))), off = sum(upfront.map(([, o, n]) => (y <= n ? o / n : 0)));
    /** From a guess at net cash interest and at premiums, how the year ends. */
    const end = (net: number, unused: number, earned: number, premium: number) => {
      const before = ebitda - fee - dep - taxAmort - unused - arranged, all = net - unused + earned + sum(pik) + off + premium;
      const cap = p.interestLimit === 'ebitda' ? 0.3 * Math.max(0, before + dep + taxAmort) + earned : p.interestLimit === 'ebit' ? 0.3 * Math.max(0, before) + earned : 1e9, take = Math.min(all + waiting, cap), income = before + earned - take;
      const covered = Math.min(losses, 0.8 * Math.max(0, income)), tax = t * (Math.max(0, income) - covered), made = ebitda - fee - net - tax - capex - nwc;
      const close = begin.map((x, i) => x - must[i]); let pot = cash + made - price - sum(must) - min, paid = 0;
      if (line >= 0) { const move = Math.max(-(loans[line].limit! - begin[line]), Math.min(pot, begin[line])); close[line] -= move; pot -= move; }
      let sweep = (p.sweep ?? 1) >= 1 ? Math.max(0, pot) : (p.sweep ?? 1) * Math.max(0, pot - Math.max(0, cash - min));
      loans.forEach((l, i) => { if (!l.sweep || l.kind === 'revolver' || sweep <= 0) return; const c = l.call?.[y - 1] ?? 0, s = Math.min(close[i], sweep / (1 + c)); close[i] -= s; sweep -= s * (1 + c); pot -= s * (1 + c); paid += s * c; });
      return { close, cash: min + pot, premium: paid, tax, all, take, income, covered };
    };
    // Settle the premium inside and the interest outside, each by plain halving or repeating until nothing moves
    let premium = 0, unused = 0, earned = 0, net = 0, done = end(0, 0, 0, 0);
    for (let k = 0; k < 400; k++) {
      const at = (i: number) => (mean ? (begin[i] + done.close[i]) / 2 : begin[i]), pay = sum(loans.map((l, i) => at(i) * (typeof l.rate === 'number' ? l.rate : l.rate.spread + Math.max(base, l.rate.floor ?? 0))));
      unused = line < 0 ? 0 : (loans[line].unusedFee ?? 0) * (loans[line].limit! - at(line)); earned = inYear(p.cashRate, y) * Math.max(0, mean ? (cash + done.cash) / 2 : cash); net = (net + pay + unused - earned) / 2; premium = done.premium; done = end(net, unused, earned, premium);
    }
    waiting += done.all - done.take; losses += Math.max(0, -done.income) - done.covered;
    const preTax = ebitda - fee - dep - amort - net - sum(pik) - arranged - off - premium;
    loans.forEach((_, i) => { owed[i] = done.close[i] + pik[i]; }); cash = done.cash; last = total;
    out.push({ cash, debt: sum(owed), netIncome: preTax * (1 - t), interest: net + earned });
  }
  return out;
}
describe('a second model, written another way', () => {
  it('agrees on 400 random deals', () => {
    for (const [i, { input, years, exits }] of DEALS.entries()) {
      const r = input.recap ? runLbo({ ...input, recap: undefined }) : { years, exits };
      longWay(input).forEach((w, k) => { const y = r.years[k]; for (const [a, b] of [[y.cash, w.cash], [y.debt, w.debt], [y.netIncome, w.netIncome], [y.interest, w.interest]]) expect(Math.abs(a - b), `deal ${i}, year ${k + 1}`).toBeLessThan(1e-6); });
    }
  });
});

describe('where the gain came from', () => {
  // Revenue 500 to 600, margin 20% to 25%, 10x to 11x: 200, then 300, then 150. Cash and fees make up the rest
  it('splits a gain worked out by hand', () => {
    const r = runLbo(deal({ dealFees: 0.02, exit: { year: 1, multiple: 11, fees: 0.01 }, plan: { growth: 0.2, margin: 0.25 } })), b = valueBridge(r), part = (id: string) => b.parts.find((p) => p.id === id)!.value;
    near(part('revenue'), 200); near(part('margin'), 300); near(part('multiple'), 150); near(part('cash'), (150 - 60) * 0.75); near(part('fees'), -(20 + 16.5)); near(b.gain, 681); near(b.put, 420); near(b.back, 1101);
    expect(b.parts.map((p) => p.id)).toEqual(['revenue', 'margin', 'multiple', 'cash', 'fees']);
  });
  // The business itself goes from 500 at 20% to 550 at 22%. The add-on makes 10 on 100 of revenue, costs 60 and borrows 40. Free cash is 75% of 131 - 64
  it('keeps growth and margin apart from what was bought, and says each in a sentence', () => {
    const r = runLbo(deal({ exit: { year: 1, multiple: 11 }, plan: { growth: 0.1, margin: 0.22 }, addOns: [{ year: 1, ebitda: 10, multiple: 6, revenue: 100, borrow: { loan: 'loan', turns: 4 } }] })), b = valueBridge(r);
    expect(b.parts.map((p) => [p.id, Math.round(p.value * 1e6) / 1e6, p.say])).toEqual([
      ['revenue', 100, 'Without the add-on, revenue goes from $500m to $550m. At the old margin of 20% and the entry multiple of 10x, that is worth $100m.'], ['margin', 110, 'Without the add-on, the EBITDA margin goes from 20% to 22%. On revenue of $550m, at the entry multiple, that is worth $110m.'],
      ['addOns', 40, 'The add-on costs $60m and brings in $10m of EBITDA. At the entry multiple of 10x that is worth $100m.'], ['multiple', 131, 'The business is bought at 10x and sold at 11x. On EBITDA of $131m, the difference is worth $131m.'],
      ['cash', 50.25, 'After interest, tax and investment the business made $50.25m of cash. $60m paid for the add-on and $30.25m is still in the bank. $40m more came from lenders.'],
    ]);
    near(b.gain, 431.25); near(b.parts[0].share, 100 / 431.25); near(sum(b.parts.map((p) => p.share!)), 1);
  });
  it('says so when something adds nothing, costs money or falls on somebody else', () => {
    const say = (d: LboInput) => Object.fromEntries(valueBridge(runLbo(d)).parts.map((p) => [p.id, p.say]));
    const flat = valueBridge(runLbo(deal({ plan: { capex: 0.06 } }))); expect(flat.parts.map((p) => p.share)).toEqual([null, null, null, null]); expect(flat.chart!.steps.at(-1)).toMatchObject({ label: 'Got back', total: true });
    expect(flat.parts.map((p) => p.say)).toEqual(['Revenue is $500m at the end, as it was at the start, so it adds nothing.', 'The EBITDA margin is still 20%, so it adds nothing.', 'The business is bought and sold at 10x, so the multiple adds nothing.', 'After interest, tax and investment the business made no cash, so this adds nothing.']);
    // It makes no cash here either, but a lender who charges nothing puts in another turn of EBITDA in year 2, and the owners take it out.
    expect(say(deal({ plan: { capex: 0.06 }, exit: { year: 3 }, recap: { year: 2, leverage: 7, loan: plain({ id: 'new', rate: 0 }) } })).cash).toBe('After interest, tax and investment the business made no cash. $100m went to the owners. $100m more came from lenders.');
    // Revenue 450 at 18% is 81. Interest 60 and capital spending 45 leave 81 - 60 - 5.25 - 45 = -29.25
    expect(say(deal({ exit: { year: 1, multiple: 9 }, plan: { growth: -0.1, margin: 0.18, capex: 0.1 } }))).toMatchObject({ revenue: 'Revenue goes from $500m to $450m. At the old margin of 20% and the entry multiple of 10x, that costs $100m.', margin: 'The EBITDA margin goes from 20% to 18%. On revenue of $450m, at the entry multiple, that costs $90m.', multiple: 'The business is bought at 10x and sold at 9x. On EBITDA of $81m, the difference costs $81m.', cash: 'After interest, tax and investment the business was $29.25m short. That is interest it had not paid by the day of the sale.' });
    // Sold for 500 with 600 owed and nothing in the bank. The managers’ 40 is gone too
    expect(say(deal({ plan: { capex: 0.06 }, exit: { multiple: 5 }, rollover: 40, dealFees: 0.02 }))).toMatchObject({ fees: 'From the day of the deal to the sale, fees, discounts and early repayment premiums took $20m.', lenders: 'The sale brings in $100m less than lenders are owed. Owners cannot lose more than they put in, so lenders bear that.', others: 'Management bears $40m of the loss.' });
    expect(say(deal({ management: { options: { share: 0.1 } } })).others).toBe('Management takes $15m of the gain.');
    // A margin of -2% is -10 of EBITDA, which 10x would make -100
    expect(say(deal({ exit: { year: 1 }, plan: { margin: -0.02 } })).multiple).toBe('The business has no EBITDA to sell at the end. A price cannot go below nothing, and that puts $100m back.'); expect(say(deal({ exit: { year: 1, multiple: 8 }, plan: { margin: 0 } })).multiple).toBe('The business has no EBITDA to sell at the end, so the multiple makes no difference.');
  });
  // Every road the cash can take: to lenders, to owners by way of a recap, into the bank and out of it, and interest that is added to a loan
  it('says where the cash went, and calls it debt paid down nowhere', () => {
    const part = (d: LboInput, id = 'cash') => valueBridge(runLbo(d)).parts.find((p) => p.id === id)!, start = 'After interest, tax and investment the business ';
    // 30 a year, left in the bank or swept to the lenders: 30 and then 32.25
    expect(part(deal({ exit: { year: 2 } }))).toMatchObject({ label: 'Cash made', say: `${start}made $60m of cash. All of it is still in the bank.` }); expect(part(deal({ exit: { year: 2 } }, { sweep: true })).say).toBe(`${start}made $62.25m of cash. All of it repaid lenders.`);
    // 62.25 repaid, borrowed again and paid out in year 2, less a fee of 2% of it, and a little over 30 made and repaid in year 3
    expect(part(deal({ recap: { year: 2, leverage: 6, loan: plain({ id: 'new', fee: 0.02 }) }, exit: { year: 3 } }, { sweep: true })).say).toBe(`${start}made $92.3m of cash. Of that, $30m repaid lenders, $61m went to the owners, and $1.2m covered fees.`);
    // Interest of 6% in cash and 10% on top, so the loan grows by 60 and 66. 100 less 50 of equipment, 36 of interest and 1 of tax on what is left after all of it is 13. The year after, 39.6 of interest and no tax leave 10.4
    expect(part(deal({ plan: { capex: 0.1 }, exit: { year: 2 } }, { rate: 0.06, pik: 0.1 }))).toMatchObject({ label: 'Cash less added interest', say: `${start}made $23.4m of cash. All of it is still in the bank. Interest of $126m was added to its loans, which makes it $102.6m worse off.` });
    // Capital spending of 85 with no debt, and tax of 25: 10 a year out of the 50 in the bank
    expect(part(deal({ debt: [], minCash: 50, plan: { capex: 0.17 }, exit: { year: 2 } }))).toMatchObject({ label: 'Cash used', say: `${start}used up $20m of cash. $20m came out of the bank.` });
    const broke = deal({ plan: { capex: 0.25 }, exit: { year: 2, multiple: 5 } }); expect(part(broke, 'bills')).toMatchObject({ value: 70, label: 'Bills nobody paid', say: 'The company ran out of cash, and the sale does not cover $70m of the bills it left behind. Owners cannot lose more than they put in, so somebody else bears that.' }); near(part(broke, 'lenders').value, 220);
    expect(part(broke).say).toBe(`${start}was $190m short. On the day of the sale, $120m of interest and $70m of other bills had not been paid.`); expect(part(deal({ plan: { managementFee: 5 }, exit: { year: 1 } })).say).toBe('After interest, tax, investment and the sponsor’s yearly fee the business made $26.25m of cash. All of it is still in the bank.');
    // Two thirds of a purchase for 100 that the company cannot pay. Without any loan, all of it is a bill, and the sale pays that
    expect(part(deal({ debt: [], plan: { capex: 0.09 }, exit: { year: 1 }, addOns: [{ year: 1, ebitda: 10, multiple: 10 }] })).say).toBe(`${start}made $33m of cash. $100m paid for the add-on. On the day of the sale, $67m of bills had not been paid.`);
  });
  // Warrants on 10% of the equity and options on 5% above what was paid. At 8x the sponsor’s 400 comes back as less, and only the warrants get something
  it('says who took what, and out of which gain', () => {
    const say = (multiple: number, more: Partial<LboInput> = {}) => valueBridge(runLbo(deal({ exit: { multiple }, ...more }, { warrants: 0.1 }))).parts.find((p) => p.id === 'others')!.say, options = { management: { options: { share: 0.05 } } };
    expect(say(10)).toBe('Warrant holders take $55m of the gain.'); expect(say(10, options)).toBe('Management and warrant holders take $59.75m of the gain.'); expect(say(8, options)).toBe('Warrant holders get $35m, although the deal as a whole loses $50m. The sponsor pays for that.');
    expect(say(8.9)).toBe('Warrant holders get $44m, although the deal as a whole only gains $40m. The sponsor pays for that.'); expect(say(8.5)).toBe('Warrant holders get $40m, although the deal as a whole gains nothing. The sponsor pays for that.');
    // Half of the 400 is the managers’ own. 350 comes back, 35 goes to the warrants, and of the 200 the managers put in 157.5 is left
    expect(say(8, { rollover: 200 })).toBe('Management loses $42.5m and warrant holders get $35m. The sponsor is spared the difference.'); expect(say(8.5, { rollover: 200 })).toBe('Management loses $20m and warrant holders get $40m. The sponsor pays for the difference.');
  });
  it('shows add-ons that add nothing, because they still cost something, however little', () => {
    const line = (ebitda: number) => valueBridge(runLbo(deal({ exit: { year: 1 }, addOns: [{ year: 1, ebitda, multiple: 10 }], debt: [plain({ id: 'line', kind: 'revolver', turns: 0, limit: 200 }), plain()] }))).parts.find((p) => p.id === 'addOns');
    expect(line(10)).toMatchObject({ value: 0, say: 'The add-on costs $100m and brings in $10m of EBITDA. At the entry multiple of 10x that is worth $100m.' }); expect(line(0.05)).toMatchObject({ value: 0, say: 'The add-on costs $0.5m and brings in $0.05m of EBITDA. At the entry multiple of 10x that is worth $0.5m.' });
  });
  it('credits an add-on with being bought cheaply', () => { const b = valueBridge(runLbo(deal({ addOns: [{ year: 1, ebitda: 10, multiple: 6 }] }))); near(b.parts.find((p) => p.id === 'addOns')!.value, 40); });
  it('draws a picture that starts at what was put in and ends at what came back', () => {
    for (const r of DEALS.slice(0, 60)) { const { chart, put, back } = valueBridge(r); if (!chart) { expect(r.opening.sponsor).toBeLessThanOrEqual(0); continue; } expect(chart.steps[0]).toMatchObject({ total: true, value: put }); near(put + sum(chart.steps.slice(1, -1).map((s) => s.value)), back, 1e-6); expect(blockProblems({ type: 'chart', chart }, 'bridge')).toEqual([]); }
  });
});

describe('solving for a return', () => {
  it('finds the price by hand: 550 back in five years at 20% is worth 221.03 today', () => {
    const r = solveEntry(deal(), 0.2)!; near(r.multiple, (600 + 550 / 1.2 ** 5) / 100, 1e-8); near(r.result.irr, 0.2, 1e-9); near(r.result.exit.multiple, 10);
  });
  // 1% of 500 is 5 today and 20% is 100 from next year on. Five years of 75 and a sale at 10x bring 1,375, worth 683.62 at 15%: 136.7 times what it earns now. And 981.25 more than the 18.75 of five thin years, from a business that earns 5, is 196.25x
  it('goes on looking when a business is worth a great many times what it earns', () => {
    near(solveEntry(deal({ ebitda: 5, price: 30, debt: [], plan: { margin: 0.2 }, exit: { multiple: 10 } }), 0.15)!.multiple, 1375 / 1.15 ** 5 / 5, 1e-7); near(solveFor(deal({ debt: [], plan: { margin: 0.01 } }), 'exit', 0)!.value, 196.25, 1e-7);
    expect(solveFor(deal({ debt: [], plan: { margin: -0.01 } }), 'exit', 0)).toBeNull(); expect(() => solveEntry(deal(), -1)).toThrow('Nobody can lose more than everything, so a return has to be above -100%.');
  });
  // A slider dragged to zero leaves loans of nothing behind, with no proportions to keep. 3x and 1x become 4 x 0x, and then half of the total each
  it('brings debt back after a slider has been at zero', () => {
    const line = plain({ id: 'line', kind: 'revolver', turns: 0, limit: 50 }), two = deal({ plan: { growth: 0.1 }, debt: [line, plain({ turns: 3 }), plain({ id: 'second', turns: 1 })] }), zero = KNOBS.leverage.set(two, 0), back = KNOBS.leverage.set(zero, 5), sizes = (d: LboInput) => runLbo(d).opening.sources.filter((s) => s.id !== 'sponsor').map((s) => s.amount);
    expect(KNOBS.leverage.get(zero)).toBe(0); expect(runLbo(zero).opening.debt).toBe(0); expect(sizes(KNOBS.leverage.set(two, 5))).toEqual([375, 125]); expect(sizes(back)).toEqual([250, 250]); sizes(KNOBS.leverage.set(smaller(two), 5)).forEach((x, i) => near(x, [0.375, 0.125][i], 1e-12)); near(KNOBS.leverage.get(back), 5);
    const [from, to] = KNOBS.leverage.span(zero), equal = KNOBS.leverage.span(back); near(from, 0); near(to, equal[1]); const found = solveLeverage(zero, 0.2); expect(found.reached).toBe(true); expect(found.turns).toBeGreaterThan(1); near(found.turns, solveLeverage(back, 0.2).turns, 1e-9); near(solveFor(zero, 'leverage', 0.2)!.value, found.turns, 1e-9);
  });
  // Five years of 75 and then nothing: at 20% that is worth 150.70 today. With 100 of old debt to repay, 50.70 is left for 20m shares. With 200 there is no price for the shares at all
  it('finds no price for shares that are worth nothing', () => {
    const at = (debt: number) => solveEntry(deal({ debt: [], price: { share: 50, premium: 0, shares: 20, debt, cash: 0 }, exit: { multiple: 0 } }), 0.2); near(at(100)!.perShare, (375 / 1.2 ** 5 - 100) / 20, 1e-6); near(at(100)!.result.irr, 0.2, 1e-9); expect(at(200)).toBeNull();
  });
  // The old debt less the old cash is 300, so the shares are worth something from 3x. Sold at 4x with 337.5 of cash and 100 owed, 637.5 comes back, and at 10% that is worth 395.84 today. With the loan of 100 that is 495.84 for the business
  it('counts the cash of a listed target when it looks for the lowest price', () => { const r = solveEntry(deal({ debt: [plain({ turns: 1 })], price: { share: 30, premium: 0, shares: 20, debt: 500, cash: 200 }, exit: { multiple: 4 } }), 0.1)!; near(r.multiple, 1 + 637.5 / 1.1 ** 5 / 100, 1e-8); near(r.perShare, (100 + 637.5 / 1.1 ** 5 - 300) / 20, 1e-6); });
  // 375 of cash after five years and nothing for the business: at 40% that is worth 69.7 today. And 1,000 that shrinks 15% a year is 443.7, so 68.7 has to come from the sale
  it('finds multiples below 1x', () => { near(solveEntry(deal({ debt: [], exit: { multiple: 0 } }), 0.4)!.multiple, 3.75 / 1.4 ** 5, 1e-8); near(solveFor(deal({ debt: [] }), 'exit', -0.15)!.value, 10 * 0.85 ** 5 - 3.75, 1e-8); });
  it('finds the premium for a listed target', () => {
    const r = solveEntry(deal({ ebitda: 145, price: { share: 50, premium: 0.3, shares: 20, debt: 200, cash: 50 }, dealFees: 0.02 }), 0.15)!;
    near(r.result.irr, 0.15, 1e-9); near(r.perShare, 50 * (1 + r.premium!)); near(r.perShare! * 20 + 150, r.ev, 1e-6);
  });
  it('puts every answer back into the model', () => {
    let found = 0;
    for (const { input } of DEALS.slice(0, 60)) for (const target of [0.12, 0.25]) {
      const price = solveEntry(input, target); if (price) { found++; near(price.result.irr, target, 1e-8); expect(price.result.opening.sponsor).toBeGreaterThan(0); }
      const debt = solveLeverage(input, target); if (debt.reached && debt.turns > 0) { found++; near(debt.result.irr, target, 1e-8); near(debt.result.opening.debt, debt.turns * input.ebitda + (input.debt?.[0].kind === 'revolver' ? (input.debt[0].turns ?? 0) * input.ebitda : 0), 1e-6); }
    }
    expect(found).toBeGreaterThan(100);
  });
  it('knows when no price and no amount of debt will do', () => {
    expect(solveEntry(deal({ exit: { multiple: 1 } }), 0.2)).toBeNull();
    const r = solveLeverage(deal({ plan: { capex: 0.1 } }), 0.2); expect(r.reached).toBe(false); expect(r.turns).toBe(0); expect(solveLeverage(deal({ plan: { capex: 0.2 }, exit: { multiple: 0 } }), 0.2)).toMatchObject({ reached: false, turns: 0, say: 'No amount of debt gets the sponsor to 20% a year. It loses everything, with debt or without.' });
    expect(solveLeverage(deal({ plan: { growth: 0.2 } }), 0.1)).toMatchObject({ turns: 0, reached: true });
  });
  // Cash that piles up earns nothing, so a small loan puts it to use. A large one costs 9% after tax when the business only makes 7.5%, so the return falls again.
  // A loan of D is gone in year 2 and leaves 381.75 - 1.1881 D of cash by year 5, so 1,381.75 - 1.1881 D has to be 1.07^5 times 1,000 - D
  it('takes the least debt when two amounts give the same return', () => {
    const d = deal({}, { rate: 0.12, sweep: true }), r = solveLeverage(d, 0.07), grown = 1.07 ** 5; near(r.turns, (1000 * grown - 1381.75) / (grown - 1.1881) / 100, 1e-8);
    expect([0.5, 2, 5].map((turns) => runLbo(KNOBS.leverage.set(d, turns)).irr! > 0.07)).toEqual([false, true, false]);
  });
  // At 4% each dollar borrowed costs 3 cents after tax and earns 7.5, so debt helps all the way. With 1 of equity left, 45.03 a year and 1,000 at the end come to 226.15 after the lenders: 195.7% a year
  it('looks all the way up to a deal that is nearly all debt', () => { const r = solveLeverage(deal({}, { rate: 0.04 }), 3); expect(r.reached).toBe(false); near(r.turns, 9.99); near(r.result.irr, (5 * 0.75 * (100 - 39.96) + 1) ** 0.2 - 1, 1e-6); expect(r.say).toBe('Even with debt of 9.99x EBITDA, where the sponsor puts in only $1m, it makes 195.7% a year. That is short of 300% a year.'); });
  // With E of equity the loan is 1000 - E, so the years bring in 3.75 x (60 + 0.04 E) and the owners get 225 + 1.15 E. To double every year that has to be 32 E, which makes E 225 / 30.85
  it('finds an answer just short of the most there is to borrow', () => { const r = solveLeverage(deal({}, { rate: 0.04 }), 1); expect(r.reached).toBe(true); near(r.turns, 10 - 2.25 / 30.85, 1e-6); near(r.result.irr, 1, 1e-6); });
  // At half a year's EBITDA the most to borrow is 49.95. Each year leaves (100 - 4.995) x 0.75 = 71.25, and five of those with the sale at 50, less the loan, are 356.32 on an equity of 0.05: 489.6% a year
  it('knows a small amount of debt from none', () => expect(solveLeverage(deal({ price: 0.5 }), 10).say).toBe('Even with debt of 0.5x EBITDA, where the sponsor puts in only $0.05m, it makes 489.6% a year. That is short of 1,000% a year.'));
  // 400 has to become 400 x 1.2^5 = 995.33, so 1,445.33 of enterprise value with 450 of net debt
  it('finds the exit, the growth or the margin a return needs', () => {
    near(solveFor(deal(), 'exit', 0.2)!.value, (400 * 1.2 ** 5 + 450) / 100, 1e-8);
    for (const id of ['growth', 'margin', 'base'] as const) { const s = solveFor(deal({}, { rate: { spread: 0.05 } }), id, id === 'base' ? 0.06 : 0.2)!; near(s.result.irr, id === 'base' ? 0.06 : 0.2, 1e-8); expect(badly(s.say)).toEqual([]); }
  });
  it('reads back what a knob was set to', () => { for (const { input } of DEALS.slice(0, 60)) for (const [id, knob] of Object.entries(KNOBS)) { if (id === 'leverage' && !input.debt?.some((t) => t.kind !== 'revolver')) continue; const to = id === 'year' ? 4 : knob.unit === 'pct' ? 0.07 : 5.5; near(knob.get(knob.set(input, to)), to, 1e-9); } });
});

describe('knobs and what they say', () => {
  it('looks as far as the point where the sponsor puts in nothing', () => {
    let seen = 0;
    for (const { input } of DEALS.slice(0, 80)) {
      const [low] = KNOBS.entry.span(input), [, most] = KNOBS.leverage.span(input); if (low < 0.1) continue; seen++;
      near(runLbo(KNOBS.entry.set(input, low)).opening.sponsor, 0, 0.01); near(runLbo(KNOBS.leverage.set(input, most / 0.999)).opening.sponsor, 0, 0.01);
    }
    expect(seen).toBeGreaterThan(40);
    for (const [id, knob] of Object.entries(KNOBS)) { const [from, to] = knob.span(deal()), now = knob.get(deal())!; expect(now, id).toBeGreaterThan(from); expect(now, id).toBeLessThan(to); for (const end of [from, to]) expect(Number.isFinite(runLbo(knob.set(deal(), end)).moic), `${id} at ${end}`).toBe(true); }
    expect(KNOBS.year.span()).toEqual([1, 10]);
  });
  it('knows what the plan says when it says nothing, and when the years differ', () => {
    expect(Object.fromEntries(Object.entries(KNOBS).map(([id, k]) => [id, k.get(deal())]))).toEqual({ entry: 10, exit: 10, year: 5, leverage: 6, growth: 0, margin: 0.2, base: 0.04 });
    const growing = (growth: number[]) => KNOBS.growth.get(deal({ plan: { growth } })); expect([growing([0.05, 0.05]), growing([0.05, 0.05, 0.04]), growing([0.05]), growing([])]).toEqual([0.05, null, 0.05, 0]);
    expect(() => KNOBS.leverage.set(deal({ debt: [plain({ kind: 'revolver', turns: 0, limit: 50 })] }), 3)).toThrow('There is no loan in the deal to make bigger or smaller.');
  });
  // 60% of 995.33 more than the 450 owed is 14.45x. With growth or margin the numbers come from the model, and only the wording is looked at here
  it('gives the answer in one sentence', () => {
    const said = (id: 'exit' | 'growth' | 'margin' | 'leverage' | 'entry', d = deal(), target = 0.2) => solveFor(d, id, target)!.say;
    expect(said('exit')).toBe('The sponsor makes 20% a year when the exit multiple is 14.5x.'); expect(said('entry')).toBe('The sponsor makes 20% a year when it buys at 8.21x and still sells at 10x.'); expect(said('growth')).toMatch(/^The sponsor makes 20% a year when revenue growth is \d\.\d+%\.$/); expect(said('margin')).toMatch(/^The sponsor makes 20% a year when the EBITDA margin is 2\d\.\d+%\.$/);
    // At 5% a loan of D costs 3.75% after tax: 1,375 - 1.1875 D has to be 2.48832 times 1,000 - D, so D is 855.9
    expect(said('leverage', deal({}, { rate: 0.05 }))).toBe('The sponsor makes 20% a year when debt to EBITDA is 8.56x.'); expect(solveLeverage(deal({}, { rate: 0.05 }), 0.2).say).toBe('It takes debt of 8.56x EBITDA to reach 20% a year. The sponsor then puts in $144.1m.');
    expect(solveEntry(deal(), 0.2)!.say).toBe('At 8.21x EBITDA, or $821m, the sponsor makes 20% a year, selling at 10x in year 5. Any more and the return falls below that.');
    const listed = deal({ ebitda: 145, price: { share: 50, premium: 0.3, shares: 20, debt: 200, cash: 50 } }); expect(solveEntry(listed, 0.15)!.say).toMatch(/^At \$55\.82 a share, a premium of 11\.6%, the sponsor makes 15% a year, selling at 10x in year 5\./); expect(solveEntry(listed, 0.4)!.say).toMatch(/^At \$43\.41 a share, 13\.2% below the market price, the sponsor makes 40% a year/); const now = deal({ price: { share: 50, premium: 0, shares: 20, debt: 0, cash: 0 } }); expect(solveEntry(now, runLbo(now).irr!)!.say).toBe('At $50.00 a share, the market price, the sponsor makes 6.58% a year, selling at 10x in year 5. Any more and the return falls below that.');
    // 1.375^0.2 is 1.0658. With capital spending of 50 a year the cash is 25, and 1.125^0.2 is 1.0238
    expect(solveLeverage(deal(), 0.05).say).toBe('The sponsor makes 6.6% a year with no debt at all, so it needs none to reach 5% a year.'); expect(solveLeverage(deal({ plan: { capex: 0.1 } }), 0.2).say).toBe('No amount of debt gets the sponsor to 20% a year. At best it makes 2.4% a year, with no debt at all.');
    // 100 is on the revolver whatever the other loans do. At 5% a loan of D costs 3.75% after tax, and so do the 100: the same 855.9 in all, 100 of it on the revolver
    const line = deal({ debt: [plain({ id: 'line', kind: 'revolver', turns: 1, limit: 100, rate: 0.05 }), plain({ rate: 0.05 })], plan: { sweep: 0 } }), lone = solveLeverage(line, 0.05).say; expect(lone).toMatch(/^The sponsor makes \d\.\d% a year with nothing but the 1x EBITDA drawn on the revolver, so it needs no other debt to reach 5% a year\.$/); expect(solveLeverage(line, 0.2).say).toMatch(/^It takes debt of 8\.\d+x EBITDA, 1x of it on the revolver, to reach 20% a year\. The sponsor then puts in \$1\d\d\.\dm\.$/);
    expect(solveLeverage(line, 4).say).toMatch(/^Even with debt of 9\.99x EBITDA, 1x of it on the revolver, where the sponsor puts in only \$[\d.]+m, it makes [\d.]+% a year\. That is short of 400% a year\.$/); expect(solveFor(line, 'leverage', 0.2)!.say).toMatch(/^The sponsor makes 20% a year when debt to EBITDA is 7\.\d+x, on top of 1x drawn on the revolver\.$/);
    // A loan at 12% costs 9% after tax, more than the 6.6% the business earns, but repaying it beats cash that lies in the bank. Four years of 75 repay 75 * (1 - 1.09^-4) / 0.09 = 243, and year 5 leaves 75: 1,075 on 757 is 7.3% a year
    expect(solveLeverage(deal({}, { rate: 0.12, sweep: true }), 0.2)).toMatchObject({ reached: false, say: 'No amount of debt gets the sponsor to 20% a year. At best it makes 7.3% a year, with debt of 2.43x EBITDA.' }); near(solveLeverage(deal({}, { rate: 0.12, sweep: true }), 0.2).turns, (0.75 * (1 - 1.09 ** -4)) / 0.09, 1e-3);
  });
});

describe('tables', () => {
  // A price of nothing is no deal, and neither is one below what the lenders of a listed target are owed. Growth and margins can be below zero
  it('goes below zero where that makes sense, and never to a deal that cannot be', () => {
    expect(sensitivity(deal({ plan: { growth: -0.03 } }), { rows: { knob: 'growth' } })).toMatchObject({ rows: [-0.05, -0.04, -0.03, -0.02, -0.01], at: [2, 2] }); expect(sensitivity(deal({ price: 1, debt: [] }))).toMatchObject({ rows: [0.5, 1, 1.5, 2], cols: [0, 0.5, 1, 1.5, 2], at: [1, 2] });
    expect(sensitivity(deal({ debt: [], plan: { margin: 0.01 } }), { rows: { knob: 'margin' } }).rows).toEqual([-0.01, 0, 0.01, 0.02, 0.03]); expect(sensitivity(deal({ plan: { baseRate: 0.005 } }), { rows: { knob: 'base' } }).rows).toEqual([0, 0.005, 0.01, 0.015]);
    expect(sensitivity(deal({ debt: [], price: { share: 10, premium: 0, shares: 10, debt: 400, cash: 0 } })).rows).toEqual([4.5, 5, 5.5, 6]);
  });
  it('says when the revolver is left out', () => { const line = deal({ debt: [plain({ id: 'line', kind: 'revolver', turns: 1, limit: 150 }), plain({ turns: 4 })] }); expect(sensitivity(line, { rows: { knob: 'leverage' } })).toMatchObject({ rows: [3, 3.5, 4, 4.5, 5], rowLabel: 'Debt to EBITDA, without the revolver' }); });
  it('leaves out what cannot be: no year 0, no debt below nothing', () => {
    const t = sensitivity(deal({ exit: { year: 2 } }, { turns: 0.5 }), { rows: { knob: 'leverage' }, cols: { knob: 'year' } }); expect(t).toMatchObject({ title: 'IRR', rows: [0, 0.5, 1, 1.5], cols: [1, 2, 3, 4], at: [1, 1], rowLabel: 'Debt to EBITDA', colLabel: 'Exit year', rowUnit: 'x', colUnit: 'int' });
    const g = sensitivity(deal({ plan: { growth: 0.02 } }), { rows: { knob: 'growth' }, show: 'moic' }); expect(g).toMatchObject({ title: 'Multiple of money', unit: 'x', rows: [0, 0.01, 0.02, 0.03, 0.04], rowUnit: 'pct' }); near(g.values[0][2], 1.375);
    expect(sensitivity(deal(), { rows: { knob: 'entry', values: [8, 9] } })).not.toHaveProperty('at');
    expect(sensitivity(deal(), { rows: { knob: 'entry', values: [10, 11] }, cols: { knob: 'exit', values: [10, 12] } }).at).toEqual([0, 0]); expect(sensitivity(deal(), { rows: { knob: 'entry', values: [10] }, cols: { knob: 'exit', values: [9, 11] } })).not.toHaveProperty('at');
  });
  it('starts with price against exit, with today in the middle', () => {
    const t = sensitivity(deal()); expect(t).toMatchObject({ rows: [9, 9.5, 10, 10.5, 11], cols: [9, 9.5, 10, 10.5, 11], at: [2, 2], unit: 'pct' });
    near(t.values[2][2], 0.0657628); near(t.values[0][4], (650 / 300) ** 0.2 - 1); near(t.values[4][0], (450 / 500) ** 0.2 - 1); expect(blockProblems({ type: 'chart', chart: t }, 'table')).toEqual([]);
  });
  it('keeps the exit where it was when only the price moves', () => { const t = sensitivity(deal(), { cols: { knob: 'year', values: [3, 5] }, show: 'moic' }); near(t.values[0][1], 550 / 300); near(t.values[4][1], 1.1); near(t.values[2][0], 490 / 400); });
  it('works out a sale later than the plan goes', () => { const d = deal({ plan: { growth: 0.05 } }), t = sensitivity(d, { rows: { knob: 'year', values: [2, 9] }, cols: { knob: 'exit', values: [8, 10] } }); expect(t.values).toEqual([2, 9].map((year) => [8, 10].map((multiple) => runLbo({ ...d, exit: { year, multiple } }).irr))); });
  it('matches the model in every cell', () => { const t = sensitivity(DEALS[3].input, { rows: { knob: 'leverage', values: [2, 4] }, cols: { knob: 'growth', values: [0, 0.05] } }); t.rows.forEach((r, i) => t.cols.forEach((c, k) => near(t.values[i][k], runLbo(KNOBS.growth.set(KNOBS.leverage.set(DEALS[3].input, r), c)).irr!, 1e-9))); });
  it('asks for values when there is no single one to start from', () => {
    expect(() => sensitivity(deal({ plan: { growth: [0.1, 0.05] } }), { rows: { knob: 'growth' } })).toThrow('Revenue growth changes from year to year in this plan, so say which values to try.');
    expect(() => sensitivity(deal(), { rows: { knob: 'exit' } })).toThrow('A table needs two different things to change.');
    // A multiple of no EBITDA is not a number either, so these look at the deal first
    const none = deal({ ebitda: 0, price: { share: 20, premium: 0, shares: 10, debt: 0, cash: 0 } }); for (const f of [() => sensitivity(none), () => solveEntry(none, 0.2), () => solveLeverage(none, 0.2)]) expect(f).toThrow('A buyout needs a business with revenue and EBITDA above zero.');
  });
});

/** Amounts that meet exactly on paper can miss each other by a hair in binary. The answer has to be the one on paper, for a business of any size. */
describe('landing exactly on a line', () => {
  const SIZES = range(60, 1).map((i) => i * 7), of = (ebitda: number, more: Partial<LboInput>, terms: Partial<Tranche> = {}) => runLbo(deal({ revenue: 5 * ebitda, ebitda, ...more }, terms)), ids = (r: LboResult) => warnings(r).map((w) => w.id);
  // 6.1x and a fee of 1% come to 6.161x, and 6.161x is borrowed. A return on the hair that is left would be thousands of percent
  it('sees that debt pays for everything, at 324 prices', () => {
    for (let p = 60; p <= 140; p++) for (const dealFees of [0, 0.01, 0.02, 0.03]) { const price = p / 10, r = of(100, { price, dealFees }, { turns: roundTo(price * (1 + dealFees), 4) }); expect([r.opening.sponsor, r.moic, r.irr, ids(r)[0]], `${price}x`).toEqual([0, null, null, 'no-equity']); expect(ids(r)).not.toContain('thin-equity'); }
  });
  it('says nothing about a deal that just passes', () => {
    for (const ebitda of SIZES) {
      // Interest of 5x at 10% is half of EBITDA. 6x of 8x is three quarters. 7x is the most
      for (const [turns, rate] of [[5, 0.1], [6.25, 0.08], [4, 0.125]]) expect(ids(of(ebitda, {}, { turns, rate }))).not.toContain('coverage'); expect(ids(of(ebitda, { price: 8 }, { turns: 6, rate: 0.05 }))).not.toContain('thin-equity'); expect(ids(of(ebitda, { price: 11 }, { turns: 7, rate: 0.05 }))).not.toContain('high-debt');
      // Half goes to interest, an eighth to tax, an eighth to equipment, and a quarter to the loan: all of it, and not a cent more
      const full = of(ebitda, { plan: { capex: 0.025 } }, { turns: 5, repay: 0.05 }); expect(ids(full)).not.toContain('fixed-charge'); expect(ids(full)).not.toContain('cash-short'); near(full.years[0].stats.fixedCharge, 1, 1e-9);
      // Debt of 5x against 5.5556x, and 1.8 times interest that is half of EBITDA. Either way EBITDA can fall by exactly 10%
      for (const covenants of [[{ kind: 'leverage', limit: 5 / 0.9 }], [{ kind: 'coverage', limit: 1.8 }]] as const) { const r = of(ebitda, { covenants: [...covenants] }, { turns: 5 }); near(r.years[0].tests[0].headroom, 0.1, 1e-9); expect(ids(r)).not.toContain('covenant-tight'); }
    }
  });
  it('knows a return of exactly 15%, and money that only comes back', () => {
    for (const ebitda of SIZES) {
      const idle = { debt: [], plan: { capex: 0.2, taxRate: 0 } }, r = of(ebitda, { ...idle, exit: { multiple: 10 * 1.15 ** 5 } }), back = of(ebitda, { ...idle, price: 9.3 }); near(r.irr, 0.15, 1e-9); expect(ids(r)).not.toContain('low-return');
      near(back.moic, 1, 1e-9); expect(warnings(back).map((w) => w.say)).toEqual(['An IRR of 0% is well short of the 20% that most buyout funds aim for.']);
      // The answer to a target it already meets without a loan is no loan
      const plan = { capex: 0.05 }, none = solveLeverage(deal({ revenue: 5 * ebitda, ebitda, plan }), of(ebitda, { debt: [], plan }).irr!); expect(none).toMatchObject({ turns: 0, reached: true }); expect(none.say).toContain(' with no debt at all, so it needs none ');
    }
  });
  // All that is left after interest and tax goes into equipment, so the loan of 5x stays where it is
  it('sells for exactly what is owed, and borrows nothing when debt is where the recap wants it', () => {
    for (const ebitda of SIZES) {
      const still = { plan: { capex: 0.075 } }, r = of(ebitda, { ...still, exit: { multiple: 5 } }, { turns: 5 }); expect([r.exit.equity, r.exit.lost, r.irr]).toEqual([0, 0, -1]); expect(warnings(r)[0].say).toBe('A sale in year 5 brings in just enough to repay the lenders, so the owners get nothing.');
      expect(warnings(of(ebitda, { ...still, recap: { year: 2, leverage: 5, loan: plain({ id: 'new' }) } }, { turns: 5 })).map((w) => w.say)).toContain('The recap in year 2 borrows nothing, because debt is already at 5x EBITDA or more.');
    }
  });
});

describe('what it says', () => {
  const said = (d: LboInput) => warnings(runLbo(d)).map((w) => w.say);
  it('has nothing to say about a sound deal', () => expect(said(deal({ price: 8, plan: { growth: 0.1 } }, { turns: 4, rate: 0.08, sweep: true }))).toEqual([]));
  it('warns in plain words', () => {
    expect(said(deal({}, { rate: 0.13 }))).toContain('Interest is covered only 1.3 times in year 1.');
    expect(said(deal({}, { rate: 0.2 }))).toContain('EBITDA pays for only 83% of the interest in year 1.');
    expect(said(deal({ minCash: 10, plan: { margin: [0.2, 0.08] } }, { sweep: true }))).toContain('The company runs out of cash in year 2, and there is no revolver to draw on.');
    expect(said(deal({ covenants: [{ kind: 'leverage', limit: [6, 5.3] }] }, { sweep: true }))).toContain('The covenant on total leverage is broken in year 2: 5.38x, when the most allowed is 5.3x.');
    expect(said(deal({ covenants: [{ kind: 'coverage', limit: 1.6 }] }))).toContain('The covenant on interest coverage breaks when EBITDA in year 1 comes in more than 4% below the plan.');
    expect(said(deal({ exit: { multiple: 11 } }))).toContain('The plan counts on selling at 11x after buying at 10x. At the same multiple the IRR would be 6.6%.');
    expect(said(deal({}, { term: 4 }))).toContain('The $600m still owed on Loan falls due in year 4, before the sale. The plan counts on borrowing it again on the same terms.');
    expect(said(deal({ exit: { multiple: 4 } }))).toContain('A sale in year 5 and the $150m in the bank are not enough to repay the lenders. They end up $50m short, and the owners get nothing.');
    expect(said(deal({}, { turns: 8.5 }))).toContain('Equity pays for only 15% of the deal. Lenders usually want 20% to 30% at the very least.'); expect(said(deal({ price: 9 }, { turns: 7.8 }))).toContain('Equity pays for only 13% of the deal. Lenders usually want 20% to 30% at the very least.');
    expect(said(deal({ plan: { interestLimit: 'ebitda' } }))).toContain('In year 1, $30m of interest is over the tax limit. It cannot be deducted yet, so tax is higher.');
    // With 60 of depreciation nothing is left to tax: 100 - 60 - 30 is 10, and with 75 it is a loss of 5. Without any tax the limit costs nobody anything
    const limited = (depreciation: number, taxRate = 0.25) => said(deal({ plan: { interestLimit: 'ebitda', depreciation, taxRate } })).filter((s) => s.includes('tax limit')); expect(limited(0.12)[0]).toMatch(/so tax is higher\.$/); expect(limited(0.15)).toEqual(['In year 1, $30m of interest is over the tax limit. It has to wait for a later year. No tax is due in this one, so it costs nothing yet.']); expect(limited(0.12, 0)).toEqual([]);
    // A recap loan of three years from year 1 on, and a revolver of three years that is needed in year 4
    expect(said(deal({ recap: { year: 1, leverage: 6.5, loan: plain({ id: 'new', name: 'Recap loan', term: 3 }) }, exit: { year: 6 } }, { term: 10 }))).toContain('The $50m still owed on Recap loan falls due in year 4, before the sale. The plan counts on borrowing it again on the same terms.');
    expect(said(deal({ debt: [plain({ id: 'line', kind: 'revolver', name: 'Revolver', turns: 0, limit: 50, term: 3 }), plain({ sweep: true })], plan: { margin: [0.2, 0.2, 0.2, 0.1, 0.2] } })).filter((s) => s.includes('ran out'))).toEqual(['In year 4 the plan borrows $0.308m on the revolver, which ran out in year 3. It counts on a new one on the same terms.']);
    // Someone else can pay for all of it
    expect(said(deal({ rollover: 400 }))[0]).toBe('Debt and the rollover pay for the whole deal, so the sponsor puts in nothing and there is no return to measure.'); expect(said(deal({ debt: [], rollover: 1000 }))[0]).toBe('The rollover pays for the whole deal, so the sponsor puts in nothing and there is no return to measure.'); expect(said(deal({}, { turns: 10 }))[0]).toBe('Debt pays for the whole deal, so the sponsor puts in nothing and there is no return to measure.');
    // Bills and lenders, bills alone, and nothing at all
    const broke = (multiple: number, more: Partial<LboInput> = {}) => said(deal({ plan: { capex: 0.25 }, exit: { year: 2, multiple }, ...more })).find((s) => s.startsWith('A sale')); expect(broke(6.5)).toBe('A sale in year 2 does not bring in enough to repay the lenders. They end up $70m short, counting the interest that was never paid, and the owners get nothing.');
    expect(broke(7.5)).toBe('A sale in year 2 repays the lenders and still leaves $40m of the bills the company could not pay, so the owners get nothing.'); expect(broke(0)).toBe('A sale in year 2 brings in nothing. The lenders end up $720m short, counting the interest that was never paid, and the owners get nothing.');
    expect(broke(0.6, { debt: [] })).toBe('A sale in year 2 leaves $40m of the bills the company could not pay, so the owners get nothing.'); expect(broke(0, { debt: [], plan: { capex: 0.15 } })).toBe('A sale in year 2 brings in nothing, so the owners get nothing.');
    // Nothing is owed and nothing has to be paid, so there is nothing to cover, however much goes into equipment
    const free = runLbo(deal({ debt: [], plan: { capex: 0.25 }, covenants: [{ kind: 'fixedCharge', limit: 1.2 }] })); expect(free.years[0].tests[0]).toMatchObject({ ok: true, actual: null, headroom: 1 }); expect(warnings(free).map((w) => w.id)).not.toContain('covenant');
    expect(said(deal({ recap: { year: 5, leverage: 7, loan: plain({ id: 'new' }) } }))).toContain('The recap is planned for year 5, and the business is sold then, so it does not happen.');
    expect(said(deal())).toContain('An IRR of 6.6% is well short of the 20% that most buyout funds aim for.');
    expect(said(deal({}, { turns: 7.1 }))).toContain('Debt starts at 7.1x EBITDA, which is a lot for most businesses.');
  });
  // Interest of 104, 100.2, 100, 96 and 95 on EBITDA of 100
  it('says that interest is covered only when it is', () => { for (const [interest, say, grave] of [[104, 'EBITDA pays for only 96% of the interest in year 1.', true], [100.2, 'EBITDA falls just short of the interest in year 1.', true], [100, 'EBITDA only just covers the interest in year 1.', false], [96, 'EBITDA only just covers the interest in year 1.', false], [95, 'Interest is covered only 1.1 times in year 1.', false]] as const) expect(warnings(runLbo(deal({}, { turns: 5, rate: interest / 500 }))).find((w) => w.id === 'coverage')).toMatchObject({ say, grave }); });
  // The add-on counts from the start of its year. And a deal that leaves the owners nothing does not hang on the multiple: half of the EBITDA at 11x is 550, with 600 owed
  it('brings up an add-on only when it comes too late, and a higher multiple only when something is left', () => {
    const bolt = (year: number) => said(deal({ addOns: [{ year, ebitda: 10, multiple: 6 }] })).filter((s) => s.startsWith('The add-on')); expect(bolt(6)).toEqual(['The add-on in year 6 comes after the sale in year 5, so it changes nothing.']); expect(bolt(5)).toEqual([]);
    const lost = runLbo(deal({ exit: { multiple: 11, year: 1 }, plan: { margin: 0.1 } })); expect(lost).toMatchObject({ irr: -1 }); expect(warnings(lost).map((w) => w.id)).not.toContain('higher-exit');
  });
  // Interest of 60 is covered 1.7 times. After 25 of equipment and 10 of tax, 65 is left for 60 of interest and 12 of repayments. At 20% interest is 120, and saying that is enough
  it('brings up fixed charges when EBITDA pays the interest and still falls short of the rest', () => {
    const ids = (rate: number) => warnings(runLbo(deal({ plan: { capex: 0.05 } }, { rate, repay: 0.02 }))).filter((w) => w.id === 'coverage' || w.id === 'fixed-charge').map(({ id, year, grave }) => [id, year, grave]); expect(ids(0.1)).toEqual([['coverage', 1, false], ['fixed-charge', 1, false]]); expect(ids(0.2)).toEqual([['coverage', 1, true]]);
  });
  it('is grave about missing cash, and has nothing to say about a recap that goes to plan', () => {
    expect(warnings(runLbo(deal({ minCash: 10, plan: { margin: [0.2, 0.08] } }, { sweep: true }))).find((w) => w.id === 'cash-short')).toMatchObject({ year: 2, grave: true }); expect(warnings(runLbo(deal({ recap: { year: 2, leverage: 7, loan: plain({ id: 'new' }) } }))).map((w) => w.id)).not.toContain('recap');
  });
  // Debt of 5.7x, 5.38x and 5.03x under limits of 6.5x and then 5.5x. With EBITDA lower by x in year 2, 75x less is repaid: 537.75 + 75x is 5.5 times 100 - 100x where x is 1.96%
  it('names the year with the least room under a covenant', () => expect(said(deal({ covenants: [{ kind: 'leverage', limit: [6.5, 5.5] }] }, { sweep: true }))).toContain('The covenant on total leverage breaks when EBITDA in year 2 comes in more than 2% below the plan.'));
  it('starts to warn where it says it does, and names the first year', () => {
    const of = (d: LboInput, id: WarningId) => warnings(runLbo(d)).find((w) => w.id === id);
    expect(of(deal({}, { rate: 0.084 }), 'coverage')?.say).toBe('Interest is covered a little less than 2 times in year 1.'); expect(of(deal({}, { rate: 0.086 }), 'coverage')?.say).toBe('Interest is covered only 1.9 times in year 1.');
    for (const margin of [0, -0.02]) expect(of(deal({ plan: { margin } }), 'coverage')).toMatchObject({ year: 1, grave: true, say: 'EBITDA pays for none of the interest in year 1.' }); expect(of(deal({}, { rate: 0.083 }), 'coverage')).toBeUndefined();
    expect(of(deal({}, { term: 5 }), 'refinance')).toBeUndefined(); expect(of(deal({}, { term: 4 }), 'refinance')?.year).toBe(4); expect(of(deal({}, { term: 4, sweep: true }), 'refinance')?.say).toContain('The $465.8m still owed on Loan falls due in year 4');
    // Debt of 570, 537.75, 503.1 and 465.8 on 100 of EBITDA: over the line in years 2 and 3, and inside it again in year 4
    expect(of(deal({ covenants: [{ kind: 'leverage', limit: [6, 5.3, 4.9] }] }, { sweep: true }), 'covenant')).toMatchObject({ year: 2, grave: true });
    expect(of(deal({}, { turns: 7.5 }), 'thin-equity')).toBeUndefined(); expect(of(deal({}, { turns: 7.6 }), 'thin-equity')).toBeDefined(); expect(of(deal({}, { turns: 7 }), 'high-debt')).toBeUndefined(); expect(of(deal({}, { turns: 7.1 }), 'high-debt')).toBeDefined();
  });
  // 1,450 on EBITDA of 144.6 is 10.0277x. With no debt and no cash left over, a sale at 9.98x brings back 998 for every 1,000
  it('writes two numbers it compares so that they can be told apart', () => {
    const listed = deal({ ebitda: 144.6, price: { share: 50, premium: 0.3, shares: 20, debt: 200, cash: 50 } }), part = (d: LboInput, id: string) => valueBridge(runLbo(d)).parts.find((p) => p.id === id)!.say, idle = { debt: [], plan: { capex: 0.2, taxRate: 0 } };
    expect(part({ ...listed, exit: { multiple: 10 } }, 'multiple')).toBe('The business is bought at 10.028x and sold at 10x. On EBITDA of $144.6m, the difference costs $4m.'); expect(said({ ...listed, exit: { multiple: 10.04 } }).join(' ')).toMatch(/The plan counts on selling at 10\.04x after buying at 10\.03x\./);
    expect(said(deal({ price: 10.04, exit: { multiple: 10.07 } })).join(' ')).toContain('The plan counts on selling at 10.07x after buying at 10.04x.');
    expect(part(deal({ plan: { margin: 0.20003 } }), 'margin')).toBe('The EBITDA margin goes from 20% to 20.003%. On revenue of $500m, at the entry multiple, that is worth $0.15m.'); expect(part(deal({ plan: { growth: 0.00001 } }), 'revenue')).toBe('Revenue goes from $500m to $500.025m. At the old margin of 20% and the entry multiple of 10x, that is worth $0.05m.');
    expect(said(deal({ covenants: [{ kind: 'leverage', limit: 5.998 }] }))).toContain('The covenant on total leverage is broken in year 1: 6x, when the most allowed is 5.998x.'); expect(said(deal({ covenants: [{ kind: 'coverage', limit: 1.6667 }] }))).toContain('The covenant on interest coverage is broken in year 1: 1.66667x, when the least allowed is 1.6667x.');
    for (const limit of [6, 6.002]) expect(said(deal({ covenants: [{ kind: 'leverage', limit }] }))).toContain('The covenant on total leverage is only just met in year 1. Almost any drop in EBITDA would break it.'); expect(said(deal({ covenants: [{ kind: 'leverage', limit: 6.006 }] }))).toContain('The covenant on total leverage breaks when EBITDA in year 1 comes in more than 0.1% below the plan.');
    expect(said(deal({ ...idle, exit: { multiple: 9.98 } }))).toContain('The sponsor loses money. It gets back a little less than it put in.');
    // 600 that grows by a hundredth of a percent a year is 600.3, and by a thousandth it is still 600 to anybody
    const grown = (pik: number) => said(deal({}, { pik })).filter((s) => s.startsWith('The company owes more')); expect(grown(0.0001)).toEqual(['The company owes more at exit than on the day of the deal: $600.3m against $600m.']); expect(grown(0.00001)).toEqual([]);
    const recap = (year: number) => said(deal({ recap: { year, leverage: 7, loan: plain({ id: 'new' }) } }, { pik: 0.02 })).some((s) => s.startsWith('The company owes more')); expect([recap(4), recap(5)]).toEqual([false, true]);
    // Nothing is borrowed on the day. Capital spending of 10 a year with no EBITDA to pay for it, and 10% on what has been drawn: 10, 21, 33.1, 46.41 and 61.051
    expect(said(deal({ debt: [plain({ id: 'line', kind: 'revolver', turns: 0, limit: 200 })], plan: { margin: 0, capex: 0.02 } }))).toContain('The company owes more at exit than on the day of the deal: $61.1m against nothing.');
  });
  // Multiples of 10.028x and 10.05x once printed as 10x and 10.1x, next to a difference of $3.23m on $144.6m of EBITDA. The numbers in print said $14.5m
  it('gives a reader who multiplies the numbers in print the same answer', () => {
    const [cash, share, times] = [String.raw`\$([\d,.]+)m`, String.raw`(-?[\d.]+)%`, String.raw`([\d.]+)x`], ends = `(is worth|costs) ${cash}\\.$`, n = (s: string): number => Number(s.replaceAll(',', '')), off: string[] = []; let read = 0;
    const said: Partial<Record<string, [RegExp, (x: number[], r: LboResult) => number]>> = {
      revenue: [new RegExp(`^(?:Revenue|Without the add-ons?, revenue) goes from ${cash} to ${cash}\\. At the old margin of ${share} and the entry multiple of ${times}, that ${ends}`), ([from, to, margin, multiple]) => ((to - from) * margin * multiple) / 100],
      margin: [new RegExp(`^(?:The|Without the add-ons?, the) EBITDA margin goes from ${share} to ${share}\\. On revenue of ${cash}, at the entry multiple, that ${ends}`), ([from, to, revenue], r) => ((to - from) / 100) * revenue * r.opening.multiple],
      multiple: [new RegExp(`^The business is bought at ${times} and sold at ${times}\\. On EBITDA of ${cash}, the difference ${ends}`), ([from, to, ebitda]) => (to - from) * ebitda],
    };
    for (const r of [...DEALS, runLbo(deal({ ebitda: 144.6, price: { share: 50, premium: 0.3, shares: 20, debt: 200, cash: 50 }, exit: { multiple: 10.05 } }))]) for (const p of valueBridge(r).parts) {
      const [pattern, answer] = said[p.id] ?? [], m = pattern?.exec(p.say); if (!m || !answer) continue;
      const words = m.slice(1), by = n(words.at(-1)!) * (words.at(-2) === 'costs' ? -1 : 1); if (Math.abs(by) < 1) continue; read++; const got = answer(words.slice(0, -2).map(n), r); if (Math.abs(got - by) > 0.03 * Math.abs(by) + 0.05) off.push(`${p.say} In print it comes to ${got}`);
    }
    expect(off).toEqual([]); expect(read).toBeGreaterThan(400);
  });
  // Amounts that are zero or meet exactly once crashed the search for a price, and made sentences such as "$500m against $500m"
  it('works, and finds words, for 800 deals of round numbers', () => {
    const rng = new Rng('round'), bad = new Set<string>(); let ran = 0, solved = 0;
    const note = (s: string | undefined) => { if (s !== undefined) for (const x of badly(s)) bad.add(x); };
    for (let i = 0; i < 800; i++) {
      const d = roundDeal(rng); let r: LboResult; try { r = runLbo(d); } catch (e) { note((e as Error).message); continue; } ran++;
      warnings(r).forEach((w) => note(w.say)); valueBridge(r).parts.forEach((p) => note(p.say)); expect([...r.years.flatMap((y) => [y.cash, y.debt, y.netIncome, y.tax]), r.exit.equity, r.irr ?? 0, r.moic ?? 0].every(Number.isFinite), JSON.stringify(d)).toBe(true);
      if (i % 10 === 0) for (const target of [0, 0.2]) {
        const price = solveEntry(d, target); note(price?.say); if (price) solved++;
        if (d.debt?.some((t) => t.kind !== 'revolver')) note(solveLeverage(d, target).say); else expect(() => solveLeverage(d, target)).toThrow('There is no loan in the deal to make bigger or smaller.');
      }
    }
    expect([...bad]).toEqual([]); expect(ran).toBeGreaterThan(500); expect(solved).toBeGreaterThan(25);
  });
  // Grave: the deal does not work as planned. Too little EBITDA for the interest is, and interest that is covered less than twice is only worth knowing
  it('is grave about a deal that does not work, and about nothing else', () => {
    const rng = new Rng('grave'), seen: Partial<Record<WarningId, boolean[]>> = {}, round = range(800).flatMap(() => { try { return [runLbo(roundDeal(rng))]; } catch { return []; } });
    for (const { id, grave } of [...DEALS, ...round].flatMap((r) => warnings(r))) if (!seen[id]?.includes(grave)) seen[id] = [...(seen[id] ?? []), grave].sort();
    expect(seen).toEqual({
      'no-equity': [true], 'cash-short': [true], covenant: [true], 'wiped-out': [true], loss: [true], coverage: [false, true], 'fixed-charge': [false], 'covenant-tight': [false], 'thin-equity': [false], 'high-debt': [false],
      'debt-grows': [false], refinance: [false], 'higher-exit': [false], 'low-return': [false], 'interest-limit': [false], recap: [false], 'late-add-on': [false],
    });
  });
  it('puts the grave ones first', () => { for (const r of DEALS) { const g = warnings(r).map((w) => w.grave); expect(g).toEqual([...g].sort((a, b) => Number(b) - Number(a))); } });
  it('writes every sentence by the rules', () => {
    const bad = [...DEALS.flatMap((r) => [...warnings(r).map((w) => w.say), ...valueBridge(r).parts.map((p) => p.say)]), ...DEALS.slice(0, 50).flatMap(({ input }) => [solveEntry(input, 0.2)?.say, solveLeverage(input, 0.2).say]), ...Object.values(LIMITS).map((l) => l.say), ...Object.values(DEBT_KINDS).map((k) => k.what)].filter((s): s is string => s !== undefined).flatMap((s) => badly(s));
    expect([...new Set(bad)]).toEqual([]);
  });
  const says = (d: LboInput): string => { try { runLbo(d); return 'fine'; } catch (e) { return (e as Error).message; } };
  it('stops exactly at its limits, and gives the right reason', () => {
    const listed = (more: object = {}): LboInput => deal({ price: { share: 60, premium: 0.2, shares: 10, debt: 0, cash: 0, ...more } });
    for (const d of [deal({ exit: { year: 1 } }), deal({ exit: { year: 30 } }), deal({ plan: { years: 1 } }), deal({ plan: { years: 30 } }), deal({ exit: { multiple: 0 } }), listed(), deal({ debt: [plain({ kind: 'revolver', turns: 1, limit: 100 })] }), deal({ debt: [plain({ kind: 'revolver', turns: 0, limit: 0 })] }), deal({}, { turns: 0, fee: 0, discount: 0, pik: 0 }), deal({ plan: { intangibles: { amount: 0, years: 1 } } }), deal({ recap: { year: 1, leverage: 0.5, loan: plain({ id: 'new' }) } })]) expect(says(d)).toBe('fine');
    for (const d of [deal({ revenue: 0 }), deal({ ebitda: 0 })]) expect(says(d)).toBe('A buyout needs a business with revenue and EBITDA above zero.');
    for (const more of [{ share: 0 }, { premium: -1 }, { shares: 0 }, { debt: -1 }, { cash: -1 }]) expect(says(listed(more))).toBe('A listed target needs a share price, a number of shares, and debt and cash of zero or more.');
    expect(says(deal({ price: 0 }))).toBe('The price has to be above zero times EBITDA.'); expect(says(listed({ cash: 720 }))).toBe('The target holds as much cash as it costs, or more, so there is no business to put a price on.');
    for (const d of [deal({ exit: { year: 0 } }), deal({ exit: { year: 31 } })]) expect(says(d)).toBe('The exit has to be at the end of a year, from 1 to 30.'); for (const d of [deal({ plan: { years: 0 } }), deal({ plan: { years: 31 } })]) expect(says(d)).toBe('A plan can run from 1 to 30 years.');
    expect(says(deal({ debt: [plain({ kind: 'revolver', turns: 1, limit: 99.99 })] }))).toBe('A revolver needs a limit, and cannot lend more than that.');
  });
  // A minus sign in the wrong box would give an answer that looks fine
  it('refuses a number below zero where there cannot be one, and takes zero', () => {
    const plan = (key: string) => (x: number) => deal({ plan: { [key]: x } }), term = (key: string) => (x: number) => deal({}, { [key]: x }), bolt = { year: 1, ebitda: 5, multiple: 5 }, line = plain({ id: 'line', kind: 'revolver', turns: 0, limit: 10 });
    const cases: [sentence: string, inputs: ((x: number) => LboInput)[]][] = [
      ['Capital spending, depreciation and the sponsor’s yearly fee have to be zero or more.', [plan('capex'), plan('depreciation'), plan('managementFee'), (x) => deal({ plan: { capex: [0.02, x] } })]], ['The part of the spare cash that lenders get has to be between 0% and 100%.', [plan('sweep')]],
      ['Interest, fees and repayments cannot be below zero.', [...['rate', 'pik', 'discount', 'fee', 'repay'].map(term), (x) => deal({}, { rate: { spread: x } }), (x) => deal({}, { repay: [0, x] }), (x) => deal({}, { call: [0, x] }), (x) => deal({ debt: [plain(), { ...line, unusedFee: x }] }), (x) => deal({ recap: { year: 2, leverage: 7, loan: plain({ id: 'new', rate: x }) } })]],
      ['Warrants have to be for 0% of the equity or more.', [term('warrants')]], ['An add-on cannot have revenue, fees or debt below zero.', [(x) => deal({ addOns: [{ ...bolt, revenue: x }] }), (x) => deal({ addOns: [{ ...bolt, fees: x }] }), (x) => deal({ addOns: [{ ...bolt, borrow: { loan: 'loan', turns: x } }] })]],
      ['Options and ratchets need a share between 0% and 100%, and a strike or a multiple of zero or more.', [(x) => deal({ management: { options: { share: x } } }), (x) => deal({ management: { options: { share: 0.1, strike: x } } }), (x) => deal({ management: { ratchet: [{ above: x, share: 0.1 }] } }), (x) => deal({ management: { ratchet: [{ above: 2, share: x }] } })]],
    ];
    for (const [sentence, inputs] of cases) { expect(badly(sentence)).toEqual([]); for (const of of inputs) { expect(says(of(-0.001))).toBe(sentence); expect(says(of(0))).toBe('fine'); } }
    expect([1, 1.001].map((x) => says(plan('sweep')(x)))).toEqual(['fine', cases[1][0]]); expect([1, 1.001].map((share) => says(deal({ management: { ratchet: [{ above: 2, share }] } })))).toEqual(['fine', cases[5][0]]);
    expect([-0.99, -1].map((x) => says(deal({ plan: { growth: [0.1, x] } })))).toEqual(['fine', 'Revenue cannot shrink by 100% or more in a year.']); expect(says(deal({}, { discount: 1 }))).toBe('A loan needs a term above zero, and a discount below 100%.');
  });
  // A share at 50 cents, half a turn, half a year: unusual, and nothing wrong with them
  it('takes amounts between zero and one', () => { const half = 0.5, listed = { share: half, premium: 0, shares: 100, debt: 0, cash: 0 }; for (const d of [deal({ price: listed }), deal({ price: half }), deal({ revenue: 5, ebitda: half }), deal({ revenue: half, ebitda: 0.1 }), deal({}, { term: half }), deal({ plan: { intangibles: { amount: half, years: half } } }), deal({ addOns: [{ year: 1, ebitda: half, multiple: half }] }), deal({ covenants: [{ kind: 'fixedCharge', limit: half }] }), deal({ exit: { multiple: half } })]) expect(says(d)).toBe('fine'); });
  it('refuses inputs that cannot be a deal, in plain words', () => {
    const wrong = [deal({ ebitda: 0 }), deal({ price: -1 }), deal({ exit: { year: 0 } }), deal({ exit: { year: 2.5 } }), deal({ debt: [plain(), plain()] }), deal({ debt: [plain({ kind: 'revolver' })] }), deal({}, { turns: -1 }), deal({}, { warrants: 1 }), deal({ addOns: [{ year: 1, ebitda: 5, multiple: 5, borrow: { loan: 'nobody', turns: 1 } }] }), deal({ minCash: NaN }), deal({ covenants: [{ kind: 'leverage', limit: 0 }] }), deal({}, { discount: 1 }), deal({ price: { share: 1, premium: 0, shares: 10, debt: 0, cash: 50 } }),
      deal({ price: { share: 0, premium: 0, shares: 10, debt: 0, cash: 0 } }), deal({ price: { share: 9, premium: -1, shares: 10, debt: 0, cash: 0 } }), deal({ price: { share: 9, premium: 0, shares: 10, debt: -1, cash: 0 } }), deal({ rollover: -1 }), deal({ dealFees: -0.01 }), deal({ exit: { fees: -0.01 } }), deal({ exit: { multiple: -1 } }), deal({ exit: { year: 31 } }), deal({ plan: { years: 0 } }),
      deal({ debt: [plain({ kind: 'revolver', id: 'a', turns: 0, limit: 5 }), plain({ kind: 'revolver', id: 'b', turns: 0, limit: 5 })] }), deal({ debt: [plain({ kind: 'revolver', turns: 1, limit: 99 })] }), deal({}, { term: 0 }), deal({}, { fee: -0.01 }), deal({}, { pik: -0.01 }), deal({ management: { options: { share: 0.6 } } }, { warrants: 0.4 }), deal({ plan: { intangibles: { amount: 10, years: 0 } } }),
      deal({ addOns: [{ year: 0, ebitda: 5, multiple: 5 }] }), deal({ addOns: [{ year: 1, ebitda: 0, multiple: 5 }] }), deal({ addOns: [{ year: 1, ebitda: 5, multiple: 0 }] }), deal({ recap: { year: 0, leverage: 5, loan: plain({ id: 'new' }) } }), deal({ recap: { year: 1, leverage: -1, loan: plain({ id: 'new' }) } }), deal({ recap: { year: 1, leverage: 5, loan: plain({ id: 'new', kind: 'revolver' }) } }), deal({ recap: { year: 1, leverage: 5, loan: plain() } })].map(says);
    for (const s of wrong) { expect(s).not.toBe('fine'); expect(badly(s)).toEqual([]); }
  });
});

describe('speed', () => {
  it('runs a full deal in well under a millisecond, so a slider can drive it', () => {
    const d = DEALS.find((r) => r.input.recap && r.input.addOns && r.input.plan?.interestOn === 'average')!.input; let best = Infinity;
    for (let k = 0; k < 8; k++) { const t = performance.now(); for (let i = 0; i < 50; i++) runLbo(d); best = Math.min(best, (performance.now() - t) / 50); }
    expect(best).toBeLessThan(1);
  });
});
