/** Ratios, a bad year, debt capacity, covenants and our scorecard: the credit questions of this app, sums by hand, and what always has to hold. */
import { describe, expect, it } from 'vitest';
import { roundTo } from '~/core/num';
import { breakEven, debtCapacity, GRADES, isInvestmentGrade, ratiosOf, scorecard, stress, testCovenants, type Borrower, type Limit } from '~/finance/credit/ratios';
import { loan, runLbo } from '~/finance/lbo';
import { complaint, many, near, wrong } from './helpers';

const step = (steps: readonly { label: string; say: unknown; math?: string }[], label: string): string => { const s = steps.find((x) => x.label === label); return s ? `${String(s.say)} ${s.math ?? ''}`.trim() : ''; };

describe('the ratios', () => {
  // mkts.credit-01: 50 / 16 = 3.125, (50 - 15) / 16 = 2.1875, 200 / 50 = 4, 200 / 350 = 57.1%
  it('agree with the first credit question', () => {
    const r = ratiosOf({ ebitda: 50, interest: 16, debt: 200, capex: 15, value: 350, cash: 20 });
    near(r.coverage, 3.125); near(r.afterCapex, 2.1875); near(r.leverage, 4); near(r.toValue, 200 / 350); near(r.net, 3.6);
  });
  // mkts.credit-02: 9% of 500 is 45. Tax is 25% of 100 - 30 - 45 = 6.25. Left: 100 - 45 - 30 - 6.25 = 18.75, which is 3.75% of 500 and takes 26.7 years.
  const heavy: Borrower = { ebitda: 100, debt: 500, rate: 0.09, capex: 30 };
  it('follow the cash past the first ratio', () => { const r = ratiosOf(heavy); near(r.interest, 45); near(r.tax, 6.25); near(r.freeCash, 18.75); near(r.freeCashToDebt, 0.0375); near(r.yearsToRepay, 500 / 18.75); expect(roundTo(r.coverage!, 1)).toBe(2.2); expect(roundTo(r.afterCapex!, 1)).toBe(1.6); });
  // Fixed charges: (100 - 30 - 6.25) / (45 + 5) = 63.75 / 50 = 1.275
  it('count tax and repayments among the fixed charges', () => near(ratiosOf({ ...heavy, repayments: 5 }).fixedCharge, 1.275));
  it('fall apart in a bad year', () => {
    // EBITDA 80: tax 25% of 5 = 1.25, left 80 - 45 - 30 - 1.25 = 3.75. That is 80% less.
    const s = stress(heavy, 0.2); near(s.after.freeCash, 3.75); near(s.cashFall, 0.8); near(s.after.leverage, 6.25);
    expect(s.say).toBe('EBITDA falls by 20% and free cash flow by 80%.');
    // With depreciation equal to capital spending no tax is due at 45 + 30 = 75, a quarter below 100.
    near(breakEven(heavy).ebitda, 75); near(breakEven(heavy).fall, 0.25);
    // Capital spending of 50 against depreciation of 30: E - 45 - 50 - 0.25 (E - 75) = 0, so E = (95 - 18.75) / 0.75 = 101.67.
    near(breakEven({ ...heavy, capex: 50, depreciation: 30 }).ebitda, 101.6667, 1e-4);
  });
  // What stays the same in a bad year is named, and tax only falls when nobody has said what it is. Profit is 100 - 20 - 32 = 48 and then 28, so tax goes from 12 to 7.
  it('say what stays and what falls in a bad year', () => {
    const b: Borrower = { ebitda: 100, debt: 400, rate: 0.08, capex: 20 }, at = (x: Partial<Borrower>, fall = 0.2) => step(stress({ ...b, ...x }, fall).steps, 'Free cash flow');
    expect(at({})).toBe('Interest and capital spending take as much as in a good year. Only tax falls, to $7m. $80m - $32m - $7m - $20m = $21m');
    expect(at({ tax: 10 })).toBe('Interest, capital spending, and tax take as much as in a good year. $80m - $32m - $10m - $20m = $18m'); expect(at({ tax: 0 })).toBe('Interest and capital spending take as much as in a good year. $80m - $32m - $20m = $28m');
    expect(at({}, 0.6)).toBe('Interest and capital spending take as much as in a good year. There is no profit left to tax. $40m - $32m - $20m = -$12m'); expect(at({}, 0)).toBe('Nothing changes here either. $100m - $32m - $12m - $20m = $36m');
    expect(at({ capex: 0, taxRate: 0 })).toBe('Interest takes as much as in a good year. $80m - $32m = $48m'); expect(at({ debt: 0, capex: 0, taxRate: 0 })).toBe('Nothing else has to be paid.');
    // A loss cannot fall by a fifth: that would make it smaller.
    expect(complaint(() => stress({ ...b, ebitda: -10 }, 0.2))).toBe('There is no EBITDA that could fall.'); near(stress({ ...b, ebitda: -10 }, 0).after.freeCash, -62);
  });
  it('need no interest rate without debt, and name what comes off', () => {
    near(ratiosOf({ ebitda: 100, debt: 0 }).freeCash, 75); expect(step(ratiosOf({ ebitda: 100, debt: 0 }).steps, 'Free cash flow')).toBe('What is left after tax. $100m - $25m = $75m'); expect(step(ratiosOf({ ebitda: 100, debt: 0, taxRate: 0 }).steps, 'Free cash flow')).toBe('Nothing has to be paid, so free cash flow is the same as EBITDA.');
    const s = ratiosOf({ ebitda: 100, debt: 800, rate: 0.05, value: 700, repayments: 5 }).steps; expect(step(s, 'Free cash flow')).toMatch(/^What is left after interest and tax\. /); expect(step(s, 'Debt to value')).toMatch(/^The company owes more than a sale would bring, so lenders could not all be paid from one\. /);
    // Tax is 25% of 60, so 85 over 40 + 5. Without a profit there is no tax to take off, only the repayment to add.
    expect(step(s, 'Fixed charge coverage')).toBe('Take off tax, and add what has to be repaid this year to the interest. ($100m - $15m) / ($40m + $5m) = 1.89x'); expect(step(ratiosOf({ ebitda: 100, debt: 800, rate: 0.1, capex: 30, repayments: 5 }).steps, 'Fixed charge coverage')).toMatch(/^Add what has to be repaid this year to the interest\. /);
    expect(step(ratiosOf({ ebitda: 100, debt: 400, rate: 0.08, capex: 20 }).steps, 'Fixed charge coverage')).toMatch(/^Take off tax as well\. /); expect(step(ratiosOf({ ebitda: -10, debt: 100, rate: 0.1 }).steps, 'EBITDA to interest')).toMatch(/^There are no earnings to cover the interest with\. /);
  });
  it('say what the least EBITDA is that pays for everything', () => {
    // 32 + 20 = 52, and depreciation of 20 leaves no profit there. Working capital that brings in 20 pays for 5 of equipment.
    expect(breakEven({ ebitda: 100, debt: 400, rate: 0.08, capex: 20 }).say).toBe('EBITDA can fall by 48%, to $52m, before nothing is left over.'); expect(breakEven({ ebitda: 50, debt: 0, capex: 5, workingCapital: -20 }).say).toMatch(/^Working capital brings in enough/); expect(breakEven({ ebitda: 50, debt: 0 }).say).toMatch(/^The company has nothing to pay/);
  });
  // mkts.credit-03: rigs at 3x with EBITDA cut in half are at 6x and -14 before tax. Water at 5x less 5% is at 5.26x with 25 left.
  it('compare two companies in a bad year', () => {
    const rigs = stress({ ebitda: 100, debt: 300, rate: 0.08, capex: 40, taxRate: 0 }, 0.5).after, water = stress({ ebitda: 100, debt: 500, rate: 0.08, capex: 30, taxRate: 0 }, 0.05).after;
    near(rigs.leverage, 6); near(rigs.freeCash, -14); near(water.leverage, 500 / 95); near(water.freeCash, 25);
  });
  it('are the ones the buyout model uses', () => {
    const y = runLbo({ revenue: 500, ebitda: 100, price: 9, minCash: 10, debt: [loan('termB', { turns: 4, repay: 0.01, sweep: false }), loan('subNotes', { turns: 1.5, rate: 0.11 })], plan: { growth: 0.04, capex: 0.05, depreciation: 0.03 }, covenants: [{ kind: 'leverage', limit: 6 }, { kind: 'coverage', limit: 2 }, { kind: 'fixedCharge', limit: 1.1 }, { kind: 'senior', limit: 4.5 }] }).years[0];
    const b: Borrower = { ebitda: y.ebitda, debt: y.debt, senior: y.loans[0].closing, cash: y.cash, interest: y.interest, capex: y.capex, tax: y.tax, repayments: y.required }, r = ratiosOf(b);
    for (const k of ['leverage', 'senior', 'net', 'coverage', 'afterCapex', 'fixedCharge'] as const) near(r[k], y.stats[k]!, 1e-9);
    testCovenants(b, y.tests).forEach((t, i) => { near(t.headroom, y.tests[i].headroom!, 1e-9); expect(t.ok).toBe(y.tests[i].ok); });
  });
});

describe('how much it could borrow', () => {
  // mkts.macro-01: EBITDA of 100 covers 50 of interest twice. At 6% that is 833 of debt, at 10% it is 500.
  it.each([[0.06, 833.3333], [0.1, 500]])('from interest cover at %d', (rate, want) => near(debtCapacity({ ebitda: 100, rate, coverage: 2 }).most, want, 1e-4));
  // mkts.credit-02, the follow-up: (100 - 30) / 2 = 35 of interest, and at 9% that is 388.9.
  it('from what is left after equipment', () => near(debtCapacity({ ebitda: 100, capex: 30, afterCapex: true, rate: 0.09, coverage: 2 }).most, 388.8889, 1e-4));
  it('gives no multiple without EBITDA', () => {
    const c = (ebitda: number, cash: number) => debtCapacity({ ebitda, rate: 0.08, repay: { cash, years: 5 } }).say; expect([c(0, 10), c(-10, 10)]).toEqual(Array(2).fill('The company can carry about $39.9m of debt.')); expect(c(50, 10)).toBe('The company can carry about $39.9m of debt, or 0.8x EBITDA.'); expect(c(50, 0)).toBe('The company cannot carry any debt. There is no cash to repay a loan with.');
  });
  // 20 a year for 7 years at 8%: a row of 7 is worth 5.2064, so 104.13. That is less than 5 times 40.
  it('takes the tightest of several limits', () => { const c = debtCapacity({ ebitda: 40, rate: 0.08, coverage: 2, leverage: 5, repay: { cash: 20, years: 7 } }); near(c.most, 104.1274, 1e-4); expect(c.binding).toBe('repay'); expect(c.limits.map((l) => Math.round(l.debt))).toEqual([250, 200, 104]); });
  // 40 / 2 = 20 of interest at 8% is 250, and 5 times 40 is 200. With only one limit there is nothing to be tighter than.
  it('says which limit it was, when there is more than one', () => {
    const say = (coverage?: number) => debtCapacity({ ebitda: 40, rate: 0.08, coverage, leverage: 5 }).say;
    expect(say(2)).toBe('The company can carry about $200m of debt, or 5x EBITDA. 5x EBITDA is $200m. That is the tightest of the limits.'); expect(say()).toBe('The company can carry about $200m of debt, or 5x EBITDA.');
  });
});

describe('promises to lenders', () => {
  const b: Borrower = { ebitda: 100, debt: 400, interest: 36, capex: 20, tax: 8, repayments: 4 };
  // mkts.credit-04: 400 / 5 = 80, so EBITDA can fall by 20%, or debt can grow by 100.
  it('turns the limit into a lowest EBITDA', () => { const [t] = testCovenants(b, [{ kind: 'leverage', limit: 5 }]); near(t.lowest, 80); near(t.headroom, 0.2); near(t.room, 100); expect(t.ok).toBe(true); expect(t.say).toBe('EBITDA can fall by 20%, to $80m, before the promise is broken.'); expect(t.steps[2]).toMatchObject({ label: 'Room to borrow', math: '5 * $100m - $400m = $100m', say: 'Or EBITDA holds, and the company borrows more.' }); });
  // At 80 the limit is reached to the dollar: 5 * 80 = 400.
  it('says so when there is no room left at all', () => { const [t] = testCovenants({ ...b, ebitda: 80 }, [{ kind: 'leverage', limit: 5 }]); expect([t.ok, t.room, t.missing, t.say]).toEqual([true, 0, 0, 'There is no room left. Any fall in EBITDA breaks the promise.']); expect(t.steps[2]).toMatchObject({ label: 'Room to borrow', value: 0, say: 'Nothing more can be borrowed at today’s EBITDA.' }); });
  // At 76 the most debt is 380, so it has to repay 20, or the owners put in 4 that counts as EBITDA.
  it('says what fixes a broken one', () => { const [t] = testCovenants({ ...b, ebitda: 76 }, [{ kind: 'leverage', limit: 5 }]); expect(t.ok).toBe(false); near(t.room, -20); near(t.missing, 4); });
  // Coverage of 2: 72 of EBITDA. Fixed charges of 1.1: 1.1 * 40 + 20 + 8 = 72 as well.
  it('works out coverage the other way round', () => { const [c, f] = testCovenants(b, [{ kind: 'coverage', limit: 2 }, { kind: 'fixedCharge', limit: 1.1 }]); near(c.headroom, 0.28); near(f.lowest, 72); expect(c.room).toBeNull(); });
  // Interest of 32 and 10 to repay, covered 1.25 times, is 52.5. With 20 for equipment it is 72.5, and tax is a quarter of what is left of EBITDA after 20 + 32: (E - 52) / 4 = E - 72.5, so E is 79.33 and tax 6.83.
  it('lets tax fall with EBITDA, unless it was given', () => {
    const c: Borrower = { ebitda: 100, debt: 400, rate: 0.08, capex: 20, repayments: 10 }, at = (x: Partial<Borrower>, limit = 1.25) => testCovenants({ ...c, ...x }, [{ kind: 'fixedCharge', limit }])[0], t = at({});
    near(t.lowest, 238 / 3); expect(t.say).toBe('EBITDA can fall by 20.67%, to $79.3m, before the promise is broken.'); expect(t.steps.slice(0, 2).map((s) => s.math)).toEqual(['1.25 * ($32m + $10m) + $20m = $72.5m', '$72.5m + $6.8m = $79.3m']);
    near(at({ tax: 8 }).lowest, 80.5); expect(at({ tax: 8 }).say).toBe('EBITDA can fall by 19.5%, to $80.5m, before the promise is broken, as long as tax stays at $8m.'); near(at({ tax: 0 }).lowest, 72.5); expect(at({ tax: 0 }).say).toMatch(/before the promise is broken\.$/);
    // 0.9 * 42 + 20 = 57.8 is still a profit of 5.8. 0.7 * 42 + 20 = 49.4 is not.
    near(at({}, 0.9).lowest, (57.8 - 13) / 0.75); near(at({}, 0.7).lowest, 49.4); expect(at({}, 0.7).steps[0].say).toContain('There is no profit left to tax at that point.');
  });
  it('cannot be broken by a company that owes nothing', () => {
    const all: Limit[] = (['leverage', 'senior', 'coverage', 'fixedCharge'] as const).map((kind) => ({ kind, limit: 2 }));
    for (const ebitda of [-10, 0, 50]) for (const t of testCovenants({ ebitda, debt: 0, capex: 60, tax: 3 }, all)) { expect([t.ok, t.missing, t.lowest]).toEqual([true, 0, 0]); expect(t.say).toBe('The company owes nothing that counts here, so it cannot break this promise.'); }
    for (const t of testCovenants({ ebitda: -10, debt: 100, rate: 0.1 }, all)) { expect(t.ok).toBe(false); expect(t.say).toBe('There is no EBITDA, so the promise is broken.'); }
  });
  it('is exactly at the limit when EBITDA falls by the headroom', () => {
    expect(many('covenants', 300, (rng) => {
      const b: Borrower = { ebitda: rng.step(50, 300, 10), debt: rng.step(100, 900, 50), interest: rng.step(10, 60, 5), capex: rng.step(0, 40, 5), tax: rng.chance(0.3) ? rng.step(0, 10, 1) : undefined, taxRate: rng.pick([0, 0.21, 0.25]), depreciation: rng.chance(0.5) ? rng.step(0, 60, 5) : undefined, repayments: rng.step(0, 20, 5) };
      return testCovenants(b, [{ kind: 'leverage', limit: 5 }, { kind: 'coverage', limit: 2 }, { kind: 'fixedCharge', limit: 1.2 }]).flatMap((t) => { const low = ratiosOf({ ...b, ebitda: b.ebitda * (1 - t.headroom!) })[t.kind]!; return Math.abs(low - t.limit) < 1e-9 && t.ok === (t.kind === 'leverage' ? t.actual! <= t.limit + 1e-9 : t.actual! >= t.limit - 1e-9) ? [] : [`${t.kind} ${low} ${t.limit}`]; });
    })).toEqual([]);
  });
});

describe('our scorecard', () => {
  const strong: Borrower = { ebitda: 1500, debt: 1500, interest: 75, capex: 300 }, weak: Borrower = { ebitda: 30, debt: 165, interest: 16, capex: 10 };
  it('says that it is ours', () => expect(scorecard(strong).label).toContain('not a real rating'));
  // 1x is an A (place 3) and 20x is an AA (place 0): the middle is 1.5, so AA- or A+. Weak: 5.5x is 12.5 and 1.875x is 12.25, so B.
  it('starts from the two ratios', () => { expect(scorecard(strong).start).toBe('A+'); expect(scorecard(weak).start).toBe('B'); });
  // Debt of one year of EBITDA is place 3, and debt that costs nothing is the best there is: AA, so the middle is A+ whether interest is 0, 1 or 4.
  it('does not mind debt that costs nothing, or no debt', () => {
    expect([0, 1, 4].map((interest) => scorecard({ ebitda: 100, debt: 100, interest }).start)).toEqual(['A+', 'A+', 'A+']); expect(scorecard({ ebitda: 100, debt: 100, interest: 0 }).say).toMatch(/because debt is 1x EBITDA and costs no interest\./);
    const free = scorecard({ ebitda: 100, debt: 0 }, { worstFall: 0.5, dueSoon: 0.5, paysOut: true }); expect(free.say).toMatch(/^It starts at AA, because the company has no debt\./); expect(free.notches.map((n) => n.label)).toEqual(['Steadiness', 'Owners take the cash']); expect(free.notches.map((n) => n.why).join(' ')).not.toMatch(/same debt|repaying/);
    expect(scorecard({ ebitda: -10, debt: 0 }).say).toBe('It starts at CCC-, because there is no EBITDA to carry any debt. The rest speaks for less, but the scale stops there, so it ends at CCC-, which is high yield.'); expect(scorecard({ ebitda: 1500, debt: 0 }).say).toMatch(/ The rest speaks for more, but the scale stops there, so it ends at AA,/);
  });
  it('moves one notch at a time, each with a reason', () => {
    const s = scorecard(weak, { worstFall: 0.5, dueSoon: 0.5, biggestCustomer: 0.3, paysOut: true });
    // Free cash: 30 - 16 - 10 - 25% of 4 = 3, or 1.8% of 165.
    expect(s.notches.map((n) => [n.label, n.steps])).toEqual([['Size', -1], ['Free cash flow', -1], ['Steadiness', -2], ['Debt due soon', -1], ['One big customer', -1], ['Owners take the cash', -1]]);
    expect(s.grade).toBe('CCC-'); expect(s.investmentGrade).toBe(false);
    expect(scorecard(strong, { worstFall: 0.05 }).notches.map((n) => n.steps)).toEqual([1, 1, 1]);
  });
  it('never gives more debt a better grade', () => {
    expect(many('monotone', 200, (rng) => { const b: Borrower = { ebitda: rng.step(10, 2000, 10), debt: 0, rate: 0.08, capex: 5 }, at = (turns: number) => GRADES.indexOf(scorecard({ ...b, debt: turns * b.ebitda }).grade), t = rng.step(0.5, 8, 0.5); return at(t + 0.5) >= at(t) ? [] : [`${b.ebitda} at ${t}`]; })).toEqual([]);
  });
  it('draws the line at BBB minus', () => { expect(isInvestmentGrade('BBB-')).toBe(true); expect(isInvestmentGrade('BB+')).toBe(false); });
});

describe('words and nonsense', () => {
  it('reads well for 300 random companies, with sums that come out', () => {
    expect(many('credit words', 300, (rng) => {
      const debt = rng.step(0, 900, 25), b: Borrower = { ebitda: rng.step(-20, 300, 5), debt, senior: rng.chance(0.5) ? debt * 0.6 : undefined, interest: debt * 0.08, capex: rng.step(0, 60, 5), cash: rng.step(0, 40, 10), workingCapital: rng.step(-10, 10, 5), repayments: rng.step(0, 10, 5), value: rng.chance(0.5) ? 1000 : undefined };
      return wrong([ratiosOf(b), stress(b, b.ebitda > 0 ? rng.step(0, 1, 0.1) : 0), breakEven(b), testCovenants(b, [{ kind: 'leverage', limit: 4.5 }, { kind: 'senior', limit: 3 }, { kind: 'coverage', limit: 2.25 }, { kind: 'fixedCharge', limit: 1.1 }]), debtCapacity({ ebitda: b.ebitda, capex: b.capex, afterCapex: rng.chance(0.5), rate: 0.085, coverage: 2, leverage: 4, repay: { cash: 15, years: 6 } }), scorecard(b, { worstFall: rng.step(0, 1, 0.1), dueSoon: rng.step(0, 1, 0.1), biggestCustomer: 0.4, paysOut: rng.chance(0.5) })], JSON.stringify(b));
    })).toEqual([]);
  });
  it('stops with a sentence', () => {
    expect(complaint(() => ratiosOf({ ebitda: 100, debt: 200 }))).toBe('Say how much interest the company pays, or at what rate it borrows.');
    complaint(() => ratiosOf({ ebitda: NaN, debt: 200, rate: 0.08 })); complaint(() => ratiosOf({ ebitda: 10, debt: 200, rate: 0.08, senior: 300 })); complaint(() => debtCapacity({ ebitda: 100, rate: 0.08 })); complaint(() => debtCapacity({ ebitda: 100, rate: 0, coverage: 2 })); complaint(() => stress({ ebitda: 1, debt: 1, rate: 0.1 }, 2)); complaint(() => ratiosOf({ ebitda: 100, debt: 200, rate: 0.08, taxRate: 1 })); complaint(() => ratiosOf({ ebitda: 100, debt: NaN }));
  });
});
