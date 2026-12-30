/** The buyout engine: deals worked out on paper, things that hold for every deal, a second model written another way, and the words it uses. */
import { describe, expect, it } from 'vitest';
import { sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { DEBT_KINDS, inYear, KNOBS, lenders, LIMITS, loan, runLbo, sensitivity, solveEntry, solveFor, solveLeverage, valueBridge, warnings, type LboInput, type LboResult } from '~/finance/lbo';
import { blockProblems } from '../../helpers/task';
import { deal, plain, randomDeal } from './buyouts';
import { badly, near, slowIrr } from './helpers';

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
    const { opening: o } = runLbo(deal({ ebitda: 145, price: { share: 50, premium: 0.3, shares: 20, debt: 200, cash: 50 }, minCash: 30 }));
    expect(o).toMatchObject({ perShare: 65, equityPrice: 1300 }); near(o.ev, 1450); near(o.multiple, 10);
    expect(amounts(o.uses)).toEqual({ shares: 1300, oldDebt: 200, minCash: 30 });
    expect(amounts(o.sources)).toEqual({ loan: 870, oldCash: 50, sponsor: 610 });
  });
  it('knows which debt is senior', () => {
    const { opening: o } = runLbo(deal({ debt: [loan('termB', { turns: 3 }), loan('seniorNotes', { turns: 1 }), loan('mezzanine', { turns: 1 }), loan('sellerNote', { amount: 50 })] }));
    near(o.debt, 550); near(o.senior, 400);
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
  it('leaves lenders short when the business is worth too little', () => { const r = still({ exit: { multiple: 5 } }); expect(r).toMatchObject({ moic: 0, irr: -1 }); expect(r.exit).toMatchObject({ equity: 0, lost: 100 }); });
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
  it('borrows nothing when debt is already there', () => expect(runLbo(deal({ recap: { year: 1, leverage: 5, loan: plain({ id: 'new' }) } })).years[0].recap).toEqual({ borrowed: 0, fees: 0, dividend: 0 }));
  // 10 of EBITDA at 6x, 5% of fees: 63. It borrows 40 and makes 2 more. Year 2: EBITDA 112, interest 10% of 640 = 64, tax 12, so 36 of cash, and 36 + 30 + 40 - 63 is left
  it('buys a smaller company', () => {
    const { years, exit } = runLbo(deal({ addOns: [{ year: 2, ebitda: 10, multiple: 6, synergies: 2, fees: 0.05, borrow: { loan: 'loan', turns: 4 } }], plan: { workingCapital: 0.5 } }));
    near(years[1].ebitda, 112); near(years[1].revenue, 550); near(years[1].bought.ebitda, 12); near(years[1].acquisitions, 63); near(years[1].interest, 64); near(years[1].workingCapital, 0); near(years[1].cash, 43); near(years[1].debt, 640); near(exit.ev, 1120);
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
  it('puts headroom at exactly the fall in EBITDA that breaks a leverage covenant', () => {
    const { headroom } = r.years[0].tests[0], after = r.years[0].debt / (100 * (1 - headroom!)); near(after, 6);
  });
});

describe('what each lender earns', () => {
  it('is the rate, more with a discount, and more again with a premium', () => {
    near(lenders(runLbo(deal()))[0].irr, 0.1, 1e-9);
    near(lenders(runLbo(deal({}, { discount: 0.02 })))[0].irr, slowIrr([-588, 60, 60, 60, 60, 660]), 1e-9);
    near(lenders(runLbo(deal({ exit: { year: 2 } }, { call: [0.02, 0.01] })))[0].irr, slowIrr([-600, 60, 666]), 1e-9);
  });
  // 8 of cash a year on a balance that grows 4%, then 121.67 and 5% of the equity
  it('counts PIK interest and warrants for mezzanine', () => {
    const r = runLbo(deal({ debt: [plain({ kind: 'mezzanine', turns: 1, rate: 0.08, pik: 0.04, warrants: 0.05 })] })), [m] = lenders(r), cash = [0, 1, 2, 3, 4].map((i) => 8 * 1.04 ** i);
    cash[4] += 100 * 1.04 ** 5 + 0.05 * r.exit.equity; near(m.irr, slowIrr([-100, ...cash]), 1e-9); expect(m.irr!).toBeGreaterThan(0.12);
  });
  // Sold for 500 with 600 owed: the senior loan is paid in full and the junior one gets half
  it('makes the last in line lose first', () => {
    const r = runLbo(deal({ plan: { capex: 0.06 }, exit: { multiple: 5 }, debt: [plain({ turns: 4 }), plain({ id: 'sub', kind: 'subNotes', turns: 2 })] })), [senior, junior] = lenders(r);
    expect(senior.lost).toBe(0); near(senior.irr, 0.1, 1e-9); near(junior.lost, 100); near(junior.irr, slowIrr([-200, 20, 20, 20, 20, 120]), 1e-9);
  });
});

// ------------------------------------------------------------------------------------------------ every deal

const DEALS = Array.from({ length: 400 }, (_, i) => runLbo(randomDeal(new Rng(`lbo ${i}`))));

describe('every deal', () => {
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
    for (const { exits } of DEALS) for (const e of exits) { near(sum(e.holders.map((h) => h.proceeds)), e.equity, 1e-8); for (const h of e.holders) expect(h.proceeds).toBeGreaterThanOrEqual(-1e-9); near(e.equity - e.lost, e.ev - e.fees - e.debt - e.premium + e.cash, 1e-7); }
  });
  it('explains the whole gain, in every year', () => {
    for (const r of DEALS) for (const e of r.exits) { const b = valueBridge(r, e.year); near(sum(b.parts.map((p) => p.value)), b.gain, 1e-6); near(b.gain, e.holders[0].dividends + e.holders[0].proceeds - r.opening.sponsor, 1e-7); }
  });
  it('gives lenders everything the business does not give its owners', () => {
    for (const r of DEALS) near(sum(lenders(r).map((l) => l.lost)), Math.min(r.exit.lost, r.exit.debt + r.exit.premium), 1e-7);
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
      const s = a.revenue ?? a.ebitda / margin; newSales += s; extraEbitda += a.ebitda + (a.synergies ?? 0); price += a.ebitda * a.multiple * (1 + (a.fees ?? 0));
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
  it('credits an add-on with being bought cheaply', () => { const b = valueBridge(runLbo(deal({ addOns: [{ year: 1, ebitda: 10, multiple: 6 }] }))); near(b.parts.find((p) => p.id === 'addOns')!.value, 40); });
  it('draws a picture that starts at what was put in and ends at what came back', () => {
    for (const r of DEALS.slice(0, 60)) { const { chart, put, back } = valueBridge(r); expect(chart.steps[0]).toMatchObject({ total: true, value: put }); near(put + sum(chart.steps.slice(1, -1).map((s) => s.value)), back, 1e-6); expect(blockProblems({ type: 'chart', chart }, 'bridge')).toEqual([]); }
  });
});

describe('solving for a return', () => {
  it('finds the price by hand: 550 back in five years at 20% is worth 221.03 today', () => {
    const r = solveEntry(deal(), 0.2)!; near(r.multiple, (600 + 550 / 1.2 ** 5) / 100, 1e-8); near(r.result.irr, 0.2, 1e-9); near(r.result.exit.multiple, 10);
  });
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
    const r = solveLeverage(deal({ plan: { capex: 0.1 } }), 0.2); expect(r.reached).toBe(false); expect(r.turns).toBe(0);
    expect(solveLeverage(deal({ plan: { growth: 0.2 } }), 0.1)).toMatchObject({ turns: 0, reached: true });
  });
  // 400 has to become 400 x 1.2^5 = 995.33, so 1,445.33 of enterprise value with 450 of net debt
  it('finds the exit, the growth or the margin a return needs', () => {
    near(solveFor(deal(), 'exit', 0.2)!.value, (400 * 1.2 ** 5 + 450) / 100, 1e-8);
    for (const id of ['growth', 'margin', 'base'] as const) { const s = solveFor(deal({}, { rate: { spread: 0.05 } }), id, id === 'base' ? 0.06 : 0.2)!; near(s.result.irr, id === 'base' ? 0.06 : 0.2, 1e-8); expect(badly(s.say)).toEqual([]); }
  });
  it('reads back what a knob was set to', () => { for (const { input } of DEALS.slice(0, 60)) for (const [id, knob] of Object.entries(KNOBS)) { if (id === 'leverage' && !input.debt?.some((t) => t.kind !== 'revolver')) continue; const to = id === 'year' ? 4 : knob.unit === 'pct' ? 0.07 : 5.5; near(knob.get(knob.set(input, to)), to, 1e-9); } });
});

describe('tables', () => {
  it('starts with price against exit, with today in the middle', () => {
    const t = sensitivity(deal()); expect(t).toMatchObject({ rows: [9, 9.5, 10, 10.5, 11], cols: [9, 9.5, 10, 10.5, 11], at: [2, 2], unit: 'pct' });
    near(t.values[2][2], 0.0657628); near(t.values[0][4], (650 / 300) ** 0.2 - 1); near(t.values[4][0], (450 / 500) ** 0.2 - 1); expect(blockProblems({ type: 'chart', chart: t }, 'table')).toEqual([]);
  });
  it('keeps the exit where it was when only the price moves', () => { const t = sensitivity(deal(), { cols: { knob: 'year', values: [3, 5] }, show: 'moic' }); near(t.values[0][1], 550 / 300); near(t.values[4][1], 1.1); near(t.values[2][0], 490 / 400); });
  it('matches the model in every cell', () => { const t = sensitivity(DEALS[3].input, { rows: { knob: 'leverage', values: [2, 4] }, cols: { knob: 'growth', values: [0, 0.05] } }); t.rows.forEach((r, i) => t.cols.forEach((c, k) => near(t.values[i][k], runLbo(KNOBS.growth.set(KNOBS.leverage.set(DEALS[3].input, r), c)).irr!, 1e-9))); });
  it('asks for values when there is no single one to start from', () => {
    expect(() => sensitivity(deal({ plan: { growth: [0.1, 0.05] } }), { rows: { knob: 'growth' } })).toThrow('Revenue growth changes from year to year in this plan, so say which values to try.');
    expect(() => sensitivity(deal(), { rows: { knob: 'exit' } })).toThrow('A table needs two different things to change.');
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
    expect(said(deal({ covenants: [{ kind: 'coverage', limit: 1.6 }] }))).toContain('EBITDA only has to come in 4% lower in year 1 to break the covenant on interest coverage.');
    expect(said(deal({ exit: { multiple: 11 } }))).toContain('The plan counts on selling at 11x after buying at 10x. At the same multiple the IRR would be 6.6%.');
    expect(said(deal({}, { term: 4 }))).toContain('The $600m still owed on Loan falls due in year 4, before the sale. The plan counts on borrowing it again on the same terms.');
    expect(said(deal({ exit: { multiple: 4 } }))).toContain('The business owes more than it sells for in year 5. The owners get nothing, and lenders are $50m short.');
    expect(said(deal({}, { turns: 8.5 }))).toContain('Equity pays for only 15% of the deal. Lenders usually want 20% to 30% at the very least.');
    expect(said(deal({ plan: { interestLimit: 'ebitda' } }))).toContain('The tax limit on interest bites in year 1: $30m of interest cannot be deducted yet, so tax is higher.');
    expect(said(deal({ recap: { year: 5, leverage: 7, loan: plain({ id: 'new' }) } }))).toContain('The recap is planned for year 5, and the business is sold then, so it does not happen.');
  });
  it('puts the grave ones first', () => { for (const r of DEALS) { const g = warnings(r).map((w) => w.grave); expect(g).toEqual([...g].sort((a, b) => Number(b) - Number(a))); } });
  it('writes every sentence by the rules', () => {
    const bad = [...DEALS.flatMap((r) => [...warnings(r).map((w) => w.say), ...valueBridge(r).parts.map((p) => p.say)]), ...DEALS.slice(0, 50).flatMap(({ input }) => [solveEntry(input, 0.2)?.say, solveLeverage(input, 0.2).say]), ...Object.values(LIMITS).map((l) => l.say), ...Object.values(DEBT_KINDS).map((k) => k.what)].filter((s): s is string => s !== undefined).flatMap((s) => badly(s));
    expect([...new Set(bad)]).toEqual([]);
  });
  it('refuses inputs that cannot be a deal, in plain words', () => {
    const says = (d: LboInput): string => { try { runLbo(d); return 'fine'; } catch (e) { return (e as Error).message; } };
    const wrong = [deal({ ebitda: 0 }), deal({ price: -1 }), deal({ exit: { year: 0 } }), deal({ exit: { year: 2.5 } }), deal({ debt: [plain(), plain()] }), deal({ debt: [plain({ kind: 'revolver' })] }), deal({}, { turns: -1 }), deal({}, { warrants: 1 }), deal({ addOns: [{ year: 1, ebitda: 5, multiple: 5, borrow: { loan: 'nobody', turns: 1 } }] }), deal({ minCash: NaN }), deal({ covenants: [{ kind: 'leverage', limit: 0 }] }), deal({}, { discount: 1 }), deal({ price: { share: 1, premium: 0, shares: 10, debt: 0, cash: 50 } })].map(says);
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
