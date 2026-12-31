/** Buyouts in cases that come up rarely, each worked out by hand first: money that was never paid, a sale that needs the cash in the bank, returns close to nothing, and debt that changes nothing. */
import { describe, expect, it } from 'vitest';
import { text } from '~/core/rich';
import { paperLbo, runLbo, solveFor, solveLeverage, valueBridge, warnings, type LboInput, type WarningId } from '~/finance/lbo';
import { deal, plain } from './buyouts';
import { near } from './helpers';

const told = (d: LboInput, id: WarningId): string[] => warnings(runLbo(d)).filter((w) => w.id === id).map((w) => text(w.say));
const part = (d: LboInput, id: string): string | undefined => valueBridge(runLbo(d)).parts.find((p) => p.id === id)?.say;
const again = (rate: number, more = {}) => plain({ id: 'recap', name: 'Recap loan', rate, ...more }), bare: LboInput = { revenue: 500, ebitda: 100, price: 10 };

describe('where the cash went', () => {
  // Interest on a loan that is due to fall by 30 a year: 60 + 57 + 54 + 51 + 48 = 270
  it('keeps interest apart from repayments that nobody made', () => {
    // EBITDA of 50 a year is 250. In year 5 a profit of 2 is left, and old losses may only cover 80% of it: tax of 0.1
    expect(part(deal({ plan: { margin: 0.1 } }, { repay: 0.05 }), 'cash')).toBe('After interest, tax and investment the business was $20.1m short. On the day of the sale, $20.1m of interest and $150m of repayments had not been paid.');
    // One year without any EBITDA, so 400 in all. The loss of 57 covers 36.8 of 46, then 20.2 of 49. Tax is 10, 0, 2.3, 7.2 and 13, and 97.5 is left for the 150 that was due
    expect(part(deal({ plan: { margin: [0.2, 0, 0.2] } }, { repay: 0.05 }), 'cash')).toBe('After interest, tax and investment the business made $97.5m of cash. All of it repaid lenders. On the day of the sale, another $52.5m of repayments had not been paid.');
  });
  it('says once that a company was short, when that is the interest it did not pay', () => {
    // 50 less 25 of investment, 40 of interest and 2.5 of tax: 17.5 short in each of five years
    expect(part({ ...deal({ plan: { margin: 0.1, capex: 0.05 } }, { turns: 2, rate: 0.2 }), price: 4 }, 'cash')).toBe('After interest, tax and investment the business was $87.5m short. That is interest it had not paid by the day of the sale.');
    // 50 less 60 of interest and 2 for the sponsor
    expect(part(deal({ plan: { margin: 0.1, managementFee: 2 } }), 'cash')).toBe('After interest, tax, investment and the sponsor’s yearly fee the business was $60m short. That is interest it had not paid by the day of the sale. The sponsor took its yearly fee all the same. Loan agreements usually stop that fee while a payment is late.');
  });
  it('adds to what was in the bank already', () => {
    // 37.5 for three years, then 28.5 for two, after 12 of interest on the 150: 169.5, on top of the 30 from the start
    expect(part({ revenue: 300, ebitda: 50, price: 8, minCash: 30, recap: { year: 3, leverage: 3, loan: again(0.08) } }, 'cash')).toBe('After interest, tax and investment the business made $169.5m of cash. $150m went to the owners and $169.5m was added to the $30m in the bank. $150m more came from lenders.');
  });
  it('counts the fees on an add-on where the add-on is counted', () => {
    const d: LboInput = { ...bare, dealFees: 0.02, addOns: [{ year: 1, ebitda: 10, multiple: 10, fees: 0.05 }] };
    expect(part(d, 'fees')).toBe('From the day of the deal to the sale, fees, discounts and early repayment premiums took $20m. The $5m of fees on the add-on is part of what it cost.');
    expect(part({ ...d, addOns: [...d.addOns!, { year: 2, ebitda: 10, multiple: 10, fees: 0.05 }] }, 'fees')).toMatch(/ The \$10m of fees on the add-ons is part of what they cost\.$/); expect(part({ ...bare, dealFees: 0.02 }, 'fees')).toMatch(/took \$20m\.$/);
  });
});

describe('a sale that does not repay the loans', () => {
  const at = (multiple: number): LboInput => deal({ exit: { multiple } });
  // Five years of 30 leave 150 in the bank, and lenders are owed 600
  it('counts what is in the bank next to what the sale brings in', () => {
    expect(part(at(3.5), 'lenders')).toBe('The sale and the cash in the bank come to $100m less than lenders are owed. Owners cannot lose more than they put in, so lenders bear that.');
    expect(told(at(3.5), 'wiped-out')).toEqual(['A sale in year 5 and the $150m in the bank are not enough to repay the lenders. They end up $100m short, and the owners get nothing.']);
    expect(told(at(4.5), 'wiped-out')).toEqual(['A sale in year 5 and the $150m in the bank are just enough to repay the lenders, so the owners get nothing.']);
    expect(told(at(0), 'wiped-out')).toEqual(['A sale in year 5 brings in nothing, and the $150m in the bank is not enough to repay the lenders. They end up $450m short, and the owners get nothing.']);
  });
  // A recap of 2 at 8% costs 0.12 a year after tax: 149.52 in the bank and 200 from the sale, against 602
  it('blames the recap only for a loss that would not be there without it', () => {
    const recap = (leverage: number, multiple: number): LboInput => deal({ recap: { year: 1, leverage, loan: again(0.08) }, exit: { multiple } });
    expect(part(recap(6.02, 2), 'lenders')).toBe('The sale and the cash in the bank come to $252.48m less than lenders are owed. Owners cannot lose more than they put in, so lenders bear that. The recap had already paid them $2m.');
    // 200 more at 8% costs 12 a year: 150 - 48 = 102, and 502 is 298 less than 800. Without it, 550 is 50 less than 600
    expect(part(recap(8, 4), 'lenders')).toBe('The sale and the cash in the bank come to $298m less than lenders are owed. The recap had already paid the owners $200m, so lenders bear that.');
  });
  it('finds what is owed at the end, with the interest that was never paid', () => {
    // 60 of interest against EBITDA of 50, five times over, and a note of 50 that grows 12% a year to 88.1
    expect(told(deal({ debt: [plain(), plain({ id: 'pik', kind: 'subNotes', turns: 0.5, rate: 0, pik: 0.12 })], plan: { margin: 0.1 } }), 'debt-grows')).toEqual(['The company owes more at exit than on the day of the deal: $738.1m against $650m, counting $50m of interest that was never paid.']);
    // 300 * 1.12^5 = 528.7. A recap to 3x borrows nothing when the note is already above that, so it is not the reason
    const grown = deal({ recap: { year: 1, leverage: 3, loan: again(0.08) } }, { kind: 'subNotes', turns: 3, rate: 0, pik: 0.12 });
    expect(told(grown, 'debt-grows')).toEqual(['The company owes more at exit than on the day of the deal: $528.7m against $300m.']); expect(told({ ...grown, recap: { ...grown.recap!, leverage: 5 } }, 'debt-grows')).toEqual([]);
  });
});

describe('a year that goes wrong', () => {
  it('says when cash is below the minimum and when it is gone', () => {
    // 30 less 35 of investment: 20 at the start, then 15, 10, 5, 0 and -5
    expect(told(deal({ minCash: 20, plan: { capex: 0.07 } }), 'cash-short')).toEqual(['Cash falls $5m below the minimum in year 1 and runs out in year 5, and there is no revolver to draw on.']);
    expect(told(deal({ minCash: 20, plan: { capex: 0.07 }, exit: { year: 4 } }), 'cash-short')).toEqual(['Cash falls $5m below the minimum in year 1, and there is no revolver to draw on.']);
  });
  it('names the first year that does not cover the interest, even after one that covers it poorly', () => {
    // 100 against 60 is 1.7x in years 1 and 2, and 25 against 60 is 42% in year 3
    expect(told(deal({ plan: { margin: [0.2, 0.2, 0.05] } }), 'coverage')).toEqual(['EBITDA pays for only 42% of the interest in year 3.']); expect(told(deal(), 'coverage')).toEqual([expect.stringContaining('year 1')]);
  });
  // 380 on 95 is exactly 4x, and that still passes
  it('says how far below the plan a covenant breaks', () => expect(told(deal({ covenants: [{ kind: 'leverage', limit: 4 }] }, { turns: 3.8, rate: 0.08 }), 'covenant-tight')).toEqual(['The covenant on total leverage breaks when EBITDA in year 1 comes in more than 5% below the plan.']));
});

describe('a recap', () => {
  // 57 a year on 300 at 8%, and 175 of investment in year 3: 114 + 57 - 175 = -4
  const short = (year: number, terms = {}): LboInput => deal({ plan: { capex: [0, 0, 0.35] }, recap: { year: 3, leverage: 5, loan: again(0.08, terms) }, exit: { year } }, { turns: 3, rate: 0.08 });
  it('says what comes off the loan before the owners see any of it', () => {
    expect(told(short(5, { fee: 0.02, discount: 0.03 }), 'recap')).toEqual(['The recap in year 3 borrows $200m. The fee and the discount take $10m, and the company needs $4m for bills it could not pay, so only $186m goes to the owners.']);
    expect(told(short(5), 'recap')).toEqual(['The recap in year 3 borrows $200m. The company needs $4m of that for bills it could not pay, so only $196m goes to the owners.']);
  });
  it('that never happens hides nothing and breaks nothing', () => {
    expect(told(short(3), 'cash-short')).toEqual(['The company runs out of cash in year 3, and there is no revolver to draw on.']); expect(told(short(3), 'recap')).toEqual(['The recap is planned for year 3, and the business is sold then, so it does not happen.']);
    const calm = deal({ recap: { year: 3, leverage: 5, loan: again(0.08) }, exit: { year: 3 }, covenants: [{ kind: 'leverage', limit: 4.5 }] }, { turns: 3, rate: 0.08 });
    expect(warnings(runLbo(calm)).map((w) => w.id).filter((id) => id.startsWith('covenant'))).toEqual([]); expect(told({ ...calm, exit: { year: 5 } }, 'covenant')).toHaveLength(1);
  });
});

describe('on paper', () => {
  it('writes small multiples with enough decimals', () => {
    // 465 + 150 - 600 = 15 on 400. 0.04^0.2 is 0.525, and the unrounded 0.0375^0.2 is 0.519
    const p = paperLbo(deal({ exit: { multiple: 4.65 } })); near(p.moic, 0.04); near(runLbo(deal({ exit: { multiple: 4.65 } })).irr, 0.0375 ** 0.2 - 1, 1e-9);
    expect(p.steps.map((s) => s.say)).toContain('$15m back on $400m is about 0.04x.'); expect(p.say).toContain('loses about 47% a year. The full model says -48.1%, so the pencil is 1.1 points too high. The biggest reason is rounding.');
    // 1 on 400 is 0.0025x
    expect(paperLbo(deal({ exit: { multiple: 4.51 } })).steps.map((s) => s.say)).toContain('$1m back on $400m is about 0.003x.');
  });
  it('names the old owners when nobody else is left to pay', () => { expect(paperLbo(deal({ rollover: 400 })).steps.map((s) => s.say)).toContain('Lenders put in $600m, or 6x EBITDA. The old owners put in the rest, $400m.'); });
  it('says "year 2" when there is only one more year', () => { const said = (year: number) => paperLbo(deal({ exit: { year } })).steps.map((s) => s.say).join(' '); expect(said(2)).toContain('Year 2 comes out the same, so over 2 years that is $60m.'); expect(said(3)).toContain('so over 3 years that is $90m.'); });
  it('takes the gap from the two returns as they are printed', () => {
    // 1,075 on 1,000 is 1.1x on paper, so 10% against 7.5%. With growth, 1,100 - 27.5 is 7.25%, which prints as 7.3%
    expect(paperLbo({ ...bare, exit: { year: 1 } }).say).toContain('The full model says 7.5%, so the pencil is 2.5 points too high. The biggest reason is rounding.');
    expect(paperLbo({ revenue: 1000, ebitda: 100, price: 10, plan: { growth: 0.1, capex: 0.1 }, exit: { year: 1 } }).say).toContain('The full model says 7.3%, so the pencil is 2.7 points too high.');
  });
  it('names what it leaves out by what there is', () => {
    expect(paperLbo({ revenue: 300, ebitda: 50, price: 10, management: { options: { share: 0.1 } }, plan: { cashRate: 0.03 }, addOns: [{ year: 1, ebitda: 10, multiple: 5 }] }).say).toMatch(/leaves out: the add-on and interest earned on cash\. What managers get pulls the other way\.$/);
  });
});

describe('the debt that gets a return', () => {
  // Debt of T turns with warrants for 4%: 0.96 * (1,375 - 130T) on 1,000 - 100T. A return of 6% needs 1.3382 times the money, so T = 18.226 / 9.0226
  it('finds the crossing even where a little debt is worse than none', () => {
    const d = deal({}, { kind: 'mezzanine', turns: 2, rate: 0.08, warrants: 0.04 }), turns = (target: number) => (0.96 * 1375 - 1000 * (1 + target) ** 5) / (0.96 * 130 - 100 * (1 + target) ** 5);
    near(turns(0.06), 2.02, 0.001); for (const target of [0.06, 0.058, 0.064]) near(solveFor(d, 'leverage', target)?.value, turns(target), 1e-4);
    // Without any debt there are no warrants, and it makes 6.58%. Any debt at all takes 4% of what is left, so nothing makes exactly 5%
    expect(solveFor(d, 'leverage', 0.05)).toBeNull();
  });
  // 10% costs 7.5% after tax, and the business earns 75 on 1,000: the sponsor gets 1.375 times its money at any debt. 1.375^0.2 = 1.0658
  it('says so when the debt makes no difference', () => {
    expect(text(solveLeverage(deal(), 0.066).say)).toBe('No amount of debt gets the sponsor to 6.6% a year. It makes 6.58% a year, with debt or without.');
    // 500 + 375 is 0.875 of the money: 0.875^0.2 = 0.97365
    expect(text(solveLeverage(deal({ exit: { multiple: 5 } }), -0.026).say)).toBe('No amount of debt keeps the loss to 2.6% a year. At best it loses 2.64% a year, with no debt at all.');
    expect(text(solveLeverage(deal({ plan: { margin: -0.05 } }), 0).say)).toBe('No amount of debt gets the sponsor its money back. It loses everything, with debt or without.');
  });
  it('says who pays instead of the sponsor', () => {
    const said = (rollover: number): string => text(solveLeverage(deal({ rollover }), 0.2).say);
    expect(said(1000)).toBe('The rollover pays for the whole deal, so the sponsor puts in nothing and there is no return to measure.'); expect(said(1200)).toBe('The rollover brings in $200m more than the deal costs. That leaves no room for the sponsor’s money, and no return to measure.');
  });
  // Only 30 of interest may be deducted. At 9% that is 3.33x, and more debt costs 9% where the business earns 7.5%. There: 1,000 + 5 * 52.5 - 333.3 = 929.2 on 666.7
  it('finds the best debt between two stops', () => {
    const d = deal({ plan: { interestLimit: 'ebitda' } }, { rate: 0.09 }), best = (929.1667 / 666.6667) ** 0.2 - 1; near(best, 0.0687, 1e-4);
    const r = solveLeverage(d, 0.2); near(r.turns, 10 / 3, 0.001); near(r.result!.irr, best, 1e-6); expect(text(r.say)).toBe('No amount of debt gets the sponsor to 20% a year. At best it makes 6.9% a year, with debt of 3.33x EBITDA.');
    expect(text(solveLeverage(d, 0.06865).say)).toBe('It takes debt of 3.33x EBITDA to reach 6.87% a year. The sponsor then puts in $666.9m.');
  });
  // 1,000 back is 625 from the sale and 375 from five years of cash
  it('calls a return of nothing by its name', () => {
    const d: LboInput = { ...bare, exit: { multiple: 6.25 } }; near(solveFor(bare, 'exit', 0)?.value, 6.25, 1e-6);
    const { gain, chart } = valueBridge(runLbo(d)); near(gain, 0); expect(chart!.title).toBe('Why there was no gain');
  });
});

describe('a deal that somebody else pays for', () => {
  // 200 of price against 200 of debt and 50 from the old owners
  it('has no gain to split', () => { const b = valueBridge(runLbo({ revenue: 300, ebitda: 50, price: 4, rollover: 50, debt: [plain({ turns: 4, rate: 0.2 })], exit: { multiple: 3 } })); expect(b.put).toBeLessThanOrEqual(0); expect(b).toMatchObject({ parts: [], chart: null }); });
});
