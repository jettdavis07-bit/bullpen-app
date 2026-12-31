/** Cases at the edges of the credit engines, each worked out by hand first: a company that loses money, a claim that no law lets a plan pass over, a loan in its last days, and a bill of nothing. */
import { describe, expect, it } from 'vitest';
import { creditSpread, priceBond } from '~/finance/credit/bond';
import { ipo, rightsOffering } from '~/finance/credit/equity';
import { rateChange } from '~/finance/credit/rates';
import { breakEven, debtCapacity, ratiosOf, scorecard, stress, testCovenants, type Borrower, type Character } from '~/finance/credit/ratios';
import { planOf, sevenOrEleven, waterfall, type Claim, type PlanInput } from '~/finance/credit/waterfall';
import { complaint, near, wrong } from './helpers';

const says = (x: { steps: { label: unknown; say?: unknown }[] }, label: string): unknown => { const s = x.steps.find((y) => y.label === label); expect(s, label).toBeDefined(); return s!.say; };

describe('a company that does not earn enough', () => {
  it('uses up the bank before it repays anything', () => {
    // 20 - 80 of interest - 30 - 4 = -94, against 30 in the bank
    const r = ratiosOf({ ebitda: 20, debt: 800, rate: 0.1, cash: 30, capex: 30, workingCapital: 4 }); near(r.freeCash, -94); expect(says(r, 'Free cash flow to debt')).toBe('This year leaves nothing to repay debt with and uses up the cash in the bank, so the debt has to be borrowed again when it falls due.');
  });
  // What it needs is what it has to pay less what working capital brings in. It may be below zero, and the company can be further below that
  it('may still be short when it needs no EBITDA', () => {
    const say = (ebitda: number, workingCapital = 0, capex = 0) => breakEven({ ebitda, debt: 0, workingCapital, capex }).say;
    expect(say(-5, -3)).toBe('Working capital brings in more than the company has to pay, so it could lose $3m a year and still get by. It loses $5m.'); expect(say(-3, -3)).toBe('Working capital brings in enough to pay for everything, so the company gets by without any EBITDA.');
    expect(say(-5, -3, 3)).toBe('Working capital brings in just enough to pay for everything else, so the company gets by as long as EBITDA is not below zero. Today it loses $5m.');
    expect(say(-10)).toBe('The company has nothing else to pay, so it gets by as long as EBITDA is not below zero. Today it loses $10m.'); expect(say(0)).toBe('The company has nothing to pay, so it needs no EBITDA to get by.');
    expect(breakEven({ ebitda: -20, debt: 100, interest: 5, workingCapital: -15 }).say).toBe('Working capital brings in more than the company has to pay, so it could lose $10m a year and still get by. It loses $20m.');
  });
  // The limit asks for 1.2 * (32 + 15) + 20 = 76.4 after tax. A quarter of the profit of 32.5 is 8.13, so 84.53 in all, and today there are 50
  it('would pay more tax on the way up to its promise', () => {
    const [t] = testCovenants({ ebitda: 50, debt: 400, rate: 0.08, capex: 20, repayments: 15 }, [{ kind: 'fixedCharge', limit: 1.2 }]); near(t.lowest, 76.4 + 24.4 / 3); expect(t.ok).toBe(false); expect(says(t, 'Lowest EBITDA')).toBe('Tax comes on top. It moves with EBITDA, and at this level it is $8.1m.'); expect(wrong(t)).toEqual([]);
  });
});

describe('a bad year', () => {
  it('names what is there, and no more', () => {
    // 32 less a quarter
    const free = stress({ ebitda: 40, debt: 0 }, 0.2); near(free.after.freeCash, 24); expect(says(free, 'Free cash flow')).toBe('Only tax has to be paid, and it falls to $8m.'); expect(says(free, 'Debt to EBITDA')).toBe('There is no debt, so this stays at zero.');
    // Everything is gone, so the debt has no ratio, and the interest is the first thing on the list
    const gone = stress({ ebitda: 100, debt: 200, rate: 0.08 }, 1); expect(gone.steps.map((s) => s.label)).not.toContain('Debt to EBITDA'); expect(says(gone, 'EBITDA to interest')).toBe('The interest stays the same. It was covered 6.25x.'); expect(says(stress({ ebitda: 100, debt: 200, rate: 0.08 }, 0.5), 'EBITDA to interest')).toBe('The interest is the same as well. It was covered 6.25x.');
    expect(wrong([free, gone])).toEqual([]);
  });
});

describe('the scorecard', () => {
  const why = (b: Borrower, label: string, c: Character = {}) => scorecard(b, c).notches.filter((x) => x.label === label).map((x) => [x.steps, x.why]);
  // -10 - 5 + 40 = 25, a quarter of the debt. Without the 40 the company is 15 short every year
  it('gives nothing for cash that comes only once', () => {
    expect(why({ ebitda: -10, debt: 100, rate: 0.05, workingCapital: -40 }, 'Free cash flow')).toEqual([[-1, 'Free cash flow is 25% of the debt, but all of it comes from working capital, and that cash can be set free only once.']]);
    // 60 - 5 - 13.75 + 10 = 51.25, and 41.25 of that comes every year
    expect(why({ ebitda: 60, debt: 100, rate: 0.05, workingCapital: -10 }, 'Free cash flow')).toEqual([[1, 'Free cash flow is 51.25% of the debt, so the company can pay it down quickly by itself.']]);
  });
  it('does not call a company young because it loses money', () => expect(why({ ebitda: 0, debt: 100, interest: 5 }, 'Size', { worstFall: 0.4 })).toEqual([[-2, 'The company does not earn anything. One lost customer or one bad plant can decide the year.']]));
  it('speaks of ratios only where there is debt', () => { expect(why({ ebitda: 100, debt: 0 }, 'Steadiness', { worstFall: 0.05 })).toEqual([[1, 'In its worst year EBITDA fell by only 5%, so a bad year changes little.']]); expect(why({ ebitda: 100, debt: 200, rate: 0.05 }, 'Steadiness', { worstFall: 0.05 })).toEqual([[1, 'In its worst year EBITDA fell by only 5%, so the ratios get only a little worse in a bad year.']]); });
  it('wants the debt that the interest is for, and a limit above zero', () => {
    expect(complaint(() => scorecard({ ebitda: 5, debt: 0, interest: 20 }))).toBe('A company without debt pays no interest, so give the debt as well.'); expect(complaint(() => debtCapacity({ ebitda: 100, rate: 0.08, leverage: 0 }))).toBe('The most turns of EBITDA have to be more than zero.');
  });
});

describe('who gets the shares', () => {
  const two = (value: number): string => String(waterfall([{ id: 'loan', kind: 'secured', owed: 400 }, { id: 'bonds', kind: 'senior', owed: 300 }], value).say);
  // The bonds get what 400 leaves. They hold most of the stock when debt and cash cover all but that much of the loan: at 450 that takes more than 350 of 450, at 600 more than 200 of 600
  it('says "most" only where that is likely', () => {
    expect(two(450)).toBe('The value runs out at the senior bonds: 16.7% of that claim gets paid. If the company comes through this, the claims ahead are usually paid with cash and new debt, and whoever holds this one is usually paid in shares.');
    for (const value of [600, 650]) expect(two(value)).toMatch(/whoever holds this one ends up with most of the shares\.$/); expect(two(599)).toMatch(/is usually paid in shares\.$/); expect(two(300)).toMatch(/gets paid\. If the company comes through this, whoever holds this one ends up with most of the shares\.$/);
  });
});

// 11 U.S.C. 1123(a)(1), 1126(g) and 1129(a)(9)(A): the costs of the case and a loan made in bankruptcy are in no class and do not vote. Each of the people who are owed has to be paid in full, or agree to less
describe('claims that no plan may pass over', () => {
  const loan: Claim = { id: 'loan', kind: 'secured', owed: 200 }, costs: Claim = { id: 'costs', kind: 'admin', owed: 20 }, dip: Claim = { id: 'dip', kind: 'dip', owed: 50 }, junior: Claim = { id: 'junior', kind: 'subordinated', owed: 60 };
  const rest = 'in full unless the people who are owed agree to less. If they do not, there is no plan, and the case ends in a sale or in Chapter 7.';
  it('stop a plan when a lender ahead of them takes it all', () => {
    expect(waterfall([loan, costs], 150).say).toBe(`The value runs out at the secured lenders: 75% of that claim gets paid. That leaves nothing for the costs of the case. A plan has to pay them ${rest}`);
    expect(waterfall([loan, costs], 200).say).toBe(`The value is used up exactly where one claim ends, so nobody below that gets anything. That leaves nothing for the costs of the case. A plan has to pay them ${rest}`); expect(waterfall([loan, dip, costs], 150).say).toContain(`nothing for the loan made in bankruptcy and the costs of the case. A plan has to pay them ${rest}`);
    expect(waterfall([loan, dip], 150).say).toContain(`nothing for the loan made in bankruptcy. A plan has to pay it ${rest}`);
    // With 201 one of the 20 gets paid, and in a sale of the pieces there is no plan to stop
    expect(waterfall([loan, costs], 201).say).toContain('The value runs out at the costs of the case: 5% of that claim gets paid.'); expect(waterfall([loan, costs], 150, true).say).toBe('The value runs out at the secured lenders: 75% of that claim gets paid.'); expect(waterfall([loan, junior], 200).say).toBe('The value is used up exactly where one claim ends, so nobody below that gets anything.');
  });
  // 300 less the new loan of 50 leaves 250 of 400. 11 U.S.C. 364(d)(1): the old lender agrees, or the court finds it protected
  it('go ahead of an older lender only under conditions', () => {
    const w = (first: Claim[], value = 300) => waterfall([...first, { ...loan, owed: 400 }], value).rows.find((r) => r.id === 'loan')!.why;
    expect(w([dip])).toBe('It is owed $400m and there is only enough for $250m, or 62.5%. That counts on the lender letting the loan made in bankruptcy go ahead of it, or on the court finding that it is protected.');
    expect(w([dip, costs])).toMatch(/ That counts on the lender letting the loan made in bankruptcy and the costs of the case go ahead of it\.$/); expect(w([dip], 450)).not.toContain('counts on'); expect(w([])).not.toContain('counts on');
  });
  const why = (o: PlanInput, id: string): string => String(planOf(o).rows.find((r) => r.id === id)!.why);
  it('have no vote, and still have to agree', () => {
    const gift = { to: 'junior', share: 0.1 }, big: Claim = { ...loan, owed: 120 };
    expect(why({ value: 100, newDebt: 0, claims: [big, costs, junior], gift }, 'junior')).toBe('It gets shares worth $10m, which are 10% of the new company. All of it is a gift from the secured lenders, so that this class votes for the plan. The costs of the case get nothing. They have no vote, but the law wants them paid in full in cash unless the people who are owed agree to less. So a court cannot approve this plan without their consent.');
    expect(why({ value: 100, newDebt: 0, claims: [big, dip, { id: 'bonds', kind: 'senior', owed: 80 }, junior], gift }, 'junior')).toMatch(/ The senior bonds get nothing, and the law counts that as voting no\. Then nobody behind them may get anything for an old claim or old shares, so a court can refuse this plan\. The loan made in bankruptcy gets nothing\. It has no vote, but the law wants it paid /);
    // What a lender gives them buys no vote
    expect(why({ value: 100, newDebt: 0, claims: [big, costs], gift: { to: 'costs', share: 0.1 } }, 'costs')).toBe('It gets shares worth $10m, which are 10% of the new company. All of it comes from the secured lenders. That is less than it is owed, and a court can approve the plan only if the people who are owed agree to that.');
  });
  it('are owed to people, who can hold shares and give them away', () => {
    const o: PlanInput = { value: 60, newDebt: 0, claims: [{ ...costs, owed: 100 }, junior], gift: { to: 'junior', share: 0.1 } };
    expect(why(o, 'junior')).toBe('It gets shares worth $6m, which are 10% of the new company. All of it is a gift from the people who are owed the costs of the case, so that this class votes for the plan.'); expect(why({ ...o, claims: [{ ...loan, owed: 80 }, { ...costs, owed: 100 }], gift: { to: 'costs', share: 0.1 } }, 'loan')).toContain('That is after giving shares worth $6m to the people who are owed the costs of the case.');
    // 80 and 190 come first and take the 150 of new debt, so the costs are left with 120 in shares, as many as the bonds
    expect(planOf({ value: 500, newDebt: 150, claims: [{ ...dip, owed: 80 }, { ...costs, owed: 190 }, { id: 'senior', kind: 'senior', owed: 120 }] }).say).toMatch(/The largest parts of the stock go to the senior bonds and to the people who are owed the costs of the case, with 34\.29% each\.$/);
    // Both give: the bonds hold 10 of the 60 and give all of it, and the costs the other 2
    expect(why({ value: 60, newDebt: 0, claims: [{ ...costs, owed: 50 }, { id: 'bonds', kind: 'senior', owed: 40 }, junior], gift: { to: 'junior', share: 0.2 } }, 'junior')).toContain('All of it is a gift from the senior bonds and from the people who are owed the costs of the case, so that this class votes for the plan.');
  });
  // 11 U.S.C. 1129(b)(1): against a class that votes no, a plan must not discriminate unfairly
  it('is a different matter for a class beside the gift', () => {
    const o = (value: number, bonds: Partial<Claim> = {}): PlanInput => ({ value, newDebt: 0, claims: [loan, { id: 'bonds', kind: 'senior', owed: 100, rank: 5, ...bonds }, { id: 'trade', kind: 'unsecured', owed: 50, rank: 5 }], gift: { to: 'trade', share: 0.1 } });
    expect(why(o(150), 'trade')).toMatch(/ so that this class votes for the plan\. The senior bonds stand in the same place and get nothing, so they can object that the plan treats them unfairly\.$/); expect(why(o(150, { rank: 6 }), 'trade')).toMatch(/votes for the plan\.$/);
    // 230 leaves 30 for 150: 20 for the bonds and 10 for the trade creditors, who get 23 more
    expect(why(o(230), 'trade')).toMatch(/ The senior bonds stand in the same place and get a smaller part of what they are owed, so they can object that the plan treats them unfairly\.$/);
  });
  it('are not the only ones who may find nothing owed or nothing left', () => {
    const empty = planOf({ value: 500, newDebt: 100, claims: [loan, { id: 'bonds', kind: 'senior', owed: 0 }] }); expect(empty.rows.find((r) => r.id === 'bonds')!.why).toBe('Nothing is owed here.'); near(empty.rows.find((r) => r.id === 'common')!.total, 300);
    const out = (value: number, newDebt: number, cash = 0) => planOf({ value, newDebt, cash, claims: [loan] }).say;
    expect([out(100, 100), out(100, 0, 100), out(100, 60, 40), out(0, 0)]).toEqual(['No stock is left to hand out, because the new debt uses up all of the value.', 'No stock is left to hand out, because the cash paid out uses up all of the value.', 'No stock is left to hand out, because debt and cash use up all of the value.', 'There is nothing to share out.']);
  });
});

describe('assets behind a loan', () => {
  // The assets were put at 100, and the whole company brings 60
  it('may bring less than they were thought to', () => {
    const w = waterfall([{ id: 'land', name: 'Mortgage lender', kind: 'secured', owed: 200, collateral: 100 }, { id: 'trade', kind: 'unsecured', owed: 200 }], 60); expect(says(w, 'Mortgage lender (covered by assets)')).toBe('Its assets should bring $100m of the $200m owed, but only $60m is left. The money runs out here: 60%.'); expect(wrong(w)).toEqual([]);
  });
  it('may bring more than the books say', () => expect(says(sevenOrEleven({ claims: [{ id: 'loan', kind: 'secured', owed: 200 }], pieces: [{ name: 'Land', book: 100, brings: 1.6 }], running: 1000 }), 'What the pieces bring')).toBe('What each asset brings in a quick sale, next to what the books say.'));
});

describe('prices and rates', () => {
  // A day before the end 100 and the last coupon are as good as paid, at any yield
  it('says why a bond in its last days is worth its face value', () => {
    const soon = 'It is repaid at $100.00 so soon that a different yield hardly moves its price.'; expect(priceBond({ coupon: 0.06, years: 0, left: 1 }, 0.3).say).toBe(`At a yield of 30% the bond is worth $100.00. ${soon}`); expect(priceBond({ coupon: 0.06, years: 0.01 }, 0.064).say).toContain(soon);
    expect(priceBond({ coupon: 0, years: 0.001 }, 0.04).say).toBe('At a yield of 4% the bond is worth $100.00. It pays nothing until the end, and is repaid at $100.00 so soon that a different yield hardly moves its price.');
    expect(priceBond({ coupon: 0, years: 5 }, 0).say).toMatch(/and buyers ask for nothing\.$/); expect(priceBond({ coupon: 0.06, years: 5 }, 0.06).say).toMatch(/Its coupon is what buyers want, so it is worth its face value\.$/);
  });
  it('tells a loss that hardly ever comes from one that costs nothing', () => {
    // 8 in a million fail, and lenders lose 60%: 0.0005 of a percent
    expect(creditSpread({ yield: 0.06, treasury: 0.04, defaults: 0.000008 }).say).toMatch(/ Such a company almost never fails, so the average loss is close to zero\.$/); expect(creditSpread({ yield: 0.06, treasury: 0.04, defaults: 0.02, recovery: 1 }).say).toMatch(/ Lenders get everything back when such a company fails, so there is no average loss\.$/);
  });
  it('has no word for a bill that is not there', () => {
    const l = { floating: 500, margin: 0, ebitda: 100 }; expect(rateChange(l, [0, 0.02]).say).toBe('At a base rate of 0% the interest is $0m a year. At 2% it is $10m. EBITDA covers it 10x then. Today there is no interest to cover.'); expect(rateChange(l, [0.01, 0.02]).say).toMatch(/EBITDA covers it 10x then, against 20x today\.$/);
    // Nothing floats, so there is no rate at which a loan that floats would cost the same
    const fixed = { floating: 0, margin: 0.03, fixed: 300, fixedRate: 0.06 }; expect(rateChange(fixed, [0.04, 0.06]).steps.map((s) => s.label)).toEqual(['Interest, fixed']); expect(rateChange({ ...fixed, floating: 100 }, [0.04]).steps.map((s) => s.label)).toContain('Base rate at which both cost the same');
  });
});

describe('shares', () => {
  it('leaves the owners what the banks do not take', () => {
    const x = (spread?: number) => says(ipo({ existing: 40, primary: 0, secondary: 5, price: 20, spread }), 'To the company'); expect(x()).toBe('Only new shares would bring the company cash, and there are none. The $100m is for the owners who sold, less the banks’ part.'); expect(x(0)).toMatch(/The \$100m goes to the owners who sold\.$/);
  });
  // 1 at 50 and 1 at 20 average 35; 5 at 50 and 2 at 36 average 46
  it('counts one share as one', () => {
    const one = rightsOffering({ existing: 100, price: 50, give: 1, for: 1, at: 20 }), more = rightsOffering({ existing: 100, price: 50, give: 2, for: 5, at: 36 }); near(one.exRights, 35); near(more.exRights, 46);
    expect(says(one, 'Raised')).toBe('Every old share may buy 1, so there are 100m new ones.'); expect(says(one, 'Price after the rights come off')).toBe('Take 1 old share at the market price and 1 new one at the lower price, and average them.');
    expect(says(more, 'Raised')).toBe('Every 5 old shares may buy 2, so there are 40m new ones.'); expect(says(more, 'Price after the rights come off')).toBe('Take 5 old shares at the market price and 2 new ones at the lower price, and average them.'); expect(wrong([one, more])).toEqual([]);
  });
});
