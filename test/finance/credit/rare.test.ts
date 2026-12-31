/** Cases that come up once in a while: ties, cash in the bank, nothing left to hand out, the last coupon. The sums are done by hand in the comments. */
import { describe, expect, it } from 'vitest';
import { creditSpread, moveOf, priceBond, riskOf } from '~/finance/credit/bond';
import { acceleratedBuyback, convertibleBond, greenshoe, ipo } from '~/finance/credit/equity';
import { swapFlows } from '~/finance/credit/rates';
import { debtCapacity, ratiosOf, scorecard, stress, type Borrower, type Character } from '~/finance/credit/ratios';
import { planOf, sevenOrEleven, waterfall, type Claim } from '~/finance/credit/waterfall';
import { complaint, near, wrong } from './helpers';

const step = (x: { steps: { label: unknown; say?: unknown; math?: unknown }[] }, label: string) => { const s = x.steps.find((y) => y.label === label); expect(s, label).toBeDefined(); return s!; };
const says = (x: { steps: { label: unknown; say?: unknown; math?: unknown }[] }, label: string): unknown => step(x, label).say;
const by = (x: { rows: { id: string }[] }, id: string) => { const r = x.rows.find((y) => y.id === id); expect(r, id).toBeDefined(); return r as (typeof x.rows)[number] & { why: string; cash: number; debt: number; stock: number; total: number }; };

// 11 U.S.C. 1129(a)(9)(A): a plan pays the costs of the case, and a loan made in bankruptcy, in cash on the day it takes effect, unless they agree to something else.
describe('who has to be paid in cash', () => {
  const claims: Claim[] = [{ id: 'dip', kind: 'dip', owed: 130 }, { id: 'costs', kind: 'admin', owed: 110 }, { id: 'loan', kind: 'secured', owed: 80 }, { id: 'bonds', kind: 'senior', owed: 50 }, { id: 'junior', kind: 'subordinated', owed: 120 }], law = 'The law asks for cash in full here, unless the people who are owed agree to something else.';
  // 480 pays 130, 110, 80 and 50, and 110 of the last 120. Of the 200 in cash the new loan takes 130 and the costs 70. Of the 50 of new debt the costs take 40 and the old loan 10.
  it('is said of the costs of the case and of the new loan', () => {
    expect(planOf({ value: 200, claims, newDebt: 0, cash: 100 }).say).toBe('The company comes out with no debt and stock worth $100m. The largest part of the stock, 70%, goes to the people who are owed the costs of the case.');
    const p = planOf({ value: 480, claims, newDebt: 50, cash: 200 }); expect(p.rows.map((r) => [r.cash, r.debt, r.stock].map((x) => Math.round(x * 1e6) / 1e6))).toEqual([[130, 0, 0], [70, 40, 0], [0, 10, 70], [0, 0, 50], [0, 0, 110], [0, 0, 0]]);
    expect(by(p, 'dip').why).toBe('It gets $130m in cash.'); expect(by(p, 'costs').why).toBe(`It gets $70m in cash and $40m of new debt. ${law}`); expect(by(p, 'loan').why).not.toContain('The law');
    // Without any cash both of them end up with debt and shares.
    const none = planOf({ value: 480, claims, newDebt: 50 }); expect(by(none, 'dip').why).toBe(`It gets $50m of new debt and shares worth $80m, which are 18.6% of the new company. ${law}`); expect(by(none, 'costs').why).toContain(law); expect(wrong([p, none])).toEqual([]);
  });
  // The loan stands first here, and still the 30 in cash goes to the 20 of costs before it. The loan gets 10 of it, the 150 of debt, and 40 of the 120 of stock.
  it('goes before the place in the line, for cash alone', () => {
    const p = planOf({ value: 300, newDebt: 150, cash: 30, claims: [{ id: 'loan', kind: 'secured', owed: 200 }, { id: 'costs', kind: 'admin', owed: 20 }, { id: 'bonds', kind: 'senior', owed: 200 }] }); expect(p.rows.map((r) => [r.cash, r.debt, r.stock])).toEqual([[10, 150, 40], [20, 0, 0], [0, 0, 80], [0, 0, 0]]);
    // In one place with a loan of 150 the costs of 50 are due half of it, like the loan. The 25 come in cash, and the court wants all 50.
    const q = planOf({ value: 100, newDebt: 0, cash: 40, claims: [{ id: 'costs', kind: 'admin', owed: 50, rank: 1 }, { id: 'loan', kind: 'secured', owed: 150, rank: 1 }] }); expect(q.rows.map((r) => [r.cash, r.stock])).toEqual([[25, 0], [15, 60], [0, 0]]);
    expect(by(q, 'costs').why).toBe('It gets $25m in cash. That is less than it is owed, and a court can approve the plan only if the people who are owed agree to that.'); expect(by(planOf({ value: 100, newDebt: 0, claims: [{ id: 'loan', kind: 'secured', owed: 150 }, { id: 'costs', kind: 'admin', owed: 50 }] }), 'costs').why).toBe('Nothing is left when its turn comes. A court can approve the plan only if the people who are owed agree to that.');
  });
  // 80 is less than the 100 of costs, so the land, which the law gives to its lender first, pays lawyers here.
  it('is ahead of a lender only if the lender allows it', () => {
    const agreed = ' That counts on the lender letting the costs of the case go ahead of it.', w = waterfall([{ id: 'costs', kind: 'admin', owed: 100 }, { id: 'second', kind: 'secondLien', owed: 200, collateral: 10 }], 80);
    expect(by(w, 'second').why).toBe(`Everybody ahead of it takes all there is, so it gets nothing.${agreed}`); expect(says(w, 'Second lien lenders (covered by assets)')).toBe(`Its assets cover $10m of the $200m owed. Nothing is left at this point in the line.${agreed}`); expect(says(w, 'Second lien lenders (not covered by assets)')).toBe('$190m is owed here. Nothing is left at this point in the line.');
    // 150 less 20 leaves 130 of 200. Behind bonds the reason is another one, and a lender who is whole has nothing to allow.
    const claims: Claim[] = [{ id: 'costs', kind: 'admin', owed: 20 }, { id: 'loan', kind: 'secured', owed: 200 }]; expect(by(waterfall(claims, 150), 'loan').why).toBe(`It is owed $200m and there is only enough for $130m, or 65%.${agreed}`); expect(by(waterfall(claims, 250), 'loan').why).not.toContain(agreed); expect(by(waterfall([claims[1], claims[0]], 150), 'loan').why).not.toContain(agreed); expect(by(waterfall([{ ...claims[0], owed: 0 }, claims[1]], 150), 'loan').why).not.toContain(agreed); expect(wrong(w)).toEqual([]);
  });
  // 90 less 5% is 85.5, and 85.5 / 120 is 71.25%. Nobody comes through a sale of the pieces, so nobody ends up with shares.
  it('says nothing of shares when the pieces are sold', () => {
    const t = sevenOrEleven({ claims: [{ id: 'loan', kind: 'secured', owed: 120 }], pieces: [{ name: 'Machines', book: 90, brings: 1 }], running: 200, caseCosts: 100 }); expect(t.pieces.say).toBe('The value runs out at the secured lenders: 71.3% of that claim gets paid.'); expect(t.running.say).toContain('most of the shares'); expect(says(t, 'After the costs of selling')).toBe('A trustee and the people who run the sale take 5%.');
  });
});

describe('a gift', () => {
  const claims: Claim[] = [{ id: 'loan', kind: 'secured', owed: 200 }, { id: 'bonds', kind: 'senior', owed: 300 }, { id: 'junior', kind: 'subordinated', owed: 100 }], no = (value: number, to: string, share = 0.05) => complaint(() => planOf({ value, claims, newDebt: 200, gift: { to, share } }));
  it('needs somebody who is short', () => {
    expect(no(600, 'junior')).toBe('This class is already paid in full, so it needs no gift.'); expect(no(700, 'common')).toBe('Every creditor is paid in full, so what is left belongs to the old shareholders already, and they need no gift.');
    // At 590 the junior bonds are due 90 of their 100. 5% of 390 is 19.5 more. At 580 they are due 80, and 5% of 380 is 19.
    expect(no(590, 'junior')).toBe('With a gift of that size the class would get more than it is owed.'); near(by(planOf({ value: 580, claims, newDebt: 200, gift: { to: 'junior', share: 0.05 } }), 'junior').total, 99);
  });
  // At 600 every creditor is whole and nothing is left for the old owners. A gift to them is one that nobody has to make, but the bonds may.
  it('can go to owners who get nothing by themselves', () => { const p = planOf({ value: 600, claims, newDebt: 200, gift: { to: 'common', share: 0.05 } }); near(by(p, 'common').stock, 20); expect(by(p, 'common').why).toMatch(/All of it is a gift from the junior bonds, so that this class votes for the plan\.$/); });
  // Worth 210 with 100 of debt: the gift is 20% of 110. The bonds are due 10 and give all 10, and the lenders the other 12.
  it('cannot come from a class that is left with nothing', () => { const p = planOf({ value: 210, newDebt: 100, gift: { to: 'junior', share: 0.2 }, claims }); expect(by(p, 'junior').why).toMatch(/ The senior bonds get nothing, and the law counts that as voting no\. Then nobody behind them may get anything for an old claim or old shares, so a court can refuse this plan\.$/); });
  it('is nothing where there is no stock', () => { const p = planOf({ value: 100, newDebt: 100, management: 0.05, claims: [claims[0]], gift: { to: 'common', share: 0.05 } }); expect(by(p, 'management').why).toBe('There is no new stock, so managers get nothing.'); expect(by(p, 'common').why).toBe('Nothing is left when its turn comes.'); });
});

describe('two claims of one kind without a name', () => {
  // The assets pay 80 to each lender. 40 is left for 20 + 20 + 60.
  it('get a number each', () => {
    const w = waterfall([{ id: 'a', kind: 'secured', owed: 100, collateral: 80, rank: 1 }, { id: 'b', kind: 'secured', owed: 100, collateral: 80, rank: 1 }, { id: 'trade', kind: 'unsecured', owed: 60, rank: 2 }], 200); expect(w.rows.map((r) => r.name)).toEqual(['Secured lenders 1', 'Secured lenders 2', 'Unsecured creditors', 'Common stock']);
    expect(w.say).toContain('at the unsecured creditors, the part of Secured loan 1 that its assets do not cover, and the part of Secured loan 2 that its assets do not cover, which stand in the same place: 40% of each gets paid.');
    // 10 of costs and 40 of the 200 that the assets of a mortgage lender cover stand in one place, and 25 is there for the 50.
    expect(waterfall([{ id: 'costs', kind: 'admin', owed: 10, rank: 1 }, { id: 'land', name: 'Mortgage lender', kind: 'secured', owed: 200, collateral: 40, rank: 1 }], 25).say).toContain('at the costs of the case and the part of the mortgage loan that its assets cover, which stand in the same place: 50% of each gets paid.');
    expect(planOf({ value: 200, newDebt: 0, cash: 50, claims: [{ id: 'a', kind: 'senior', owed: 100, rank: 1 }, { id: 'b', kind: 'senior', owed: 100, rank: 1 }] }).say).toContain('go to Senior bonds 1 and Senior bonds 2, with 50% each.');
  });
});

describe('cash in the bank and cash that comes in', () => {
  // 100 - 10 of interest - 95 of capital spending is 5 short, and there is no profit to tax. Those 5 come out of the bank first.
  it('counts when a year leaves nothing', () => {
    const at = (cash: number) => says(ratiosOf({ ebitda: 100, debt: 200, rate: 0.05, capex: 95, cash }), 'Free cash flow to debt'), more = 'This year leaves nothing to repay debt with, and takes $5m out of the bank. ';
    expect(at(500)).toBe(`${more}The $495m left there would cover all of the debt.`); expect(at(205)).toBe(`${more}The $200m left there would cover all of the debt.`); expect(at(200)).toBe(`${more}The $195m left there covers part of the debt, and the rest has to be borrowed again when it falls due.`);
    for (const cash of [5, 3]) expect(at(cash)).toBe('This year leaves nothing to repay debt with and uses up the cash in the bank, so the debt has to be borrowed again when it falls due.');
    // With 90 of capital spending the year comes out even, and the bank stays as it is
    const even = (cash: number) => says(ratiosOf({ ebitda: 100, debt: 200, rate: 0.05, capex: 90, cash }), 'Free cash flow to debt'); expect(even(200)).toBe('This year leaves nothing to repay debt with. The cash in the bank would cover all of it.'); expect(even(50)).toBe('This year leaves nothing to repay debt with. The cash in the bank covers part of it, and the rest has to be borrowed again when it falls due.'); expect(at(0)).toBe('Nothing is left to repay debt with, so it has to be borrowed again when it falls due.');
  });
  // 100 - 10 - 22.5 + 10 = 77.5, and in the bad year 80 - 10 - 17.5 + 10 = 62.5. Without debt: 80 - 20 + 10 = 70, and 48 - 12 + 10 = 46.
  it('says that working capital brings cash in when it does', () => {
    const b: Borrower = { ebitda: 100, debt: 200, rate: 0.05, workingCapital: -10 }, x = stress(b, 0.2), y = stress({ ebitda: 80, debt: 0, workingCapital: -10 }, 0.4); near(x.before.freeCash, 77.5); near(x.after.freeCash, 62.5); near(y.before.freeCash, 70); near(y.after.freeCash, 46);
    expect(says(ratiosOf(b), 'Free cash flow')).toBe('What is left after interest and tax, with the cash that working capital brings in.'); expect(says(x, 'Free cash flow')).toBe('Interest takes as much as in a good year, and working capital brings in as much. Only tax falls, to $17.5m.'); expect(says(y, 'Free cash flow')).toBe('Working capital brings in as much as in a good year. Only tax falls, to $12m.');
    const free = ratiosOf({ ebitda: 50, debt: 0, taxRate: 0, workingCapital: -10 }); near(free.freeCash, 60); expect(step(free, 'Free cash flow')).toMatchObject({ say: 'Nothing has to be paid, and working capital brings in $10m.', math: '$50m + $10m = $60m' }); expect(says(ratiosOf({ ebitda: 50, debt: 0, taxRate: 0 }), 'Free cash flow')).toBe('Nothing has to be paid, so free cash flow is the same as EBITDA.');
    expect(wrong([x, y, free])).toEqual([]);
  });
  // A buyer who paid 10x EBITDA of 80 would not pay it for 40, so the bad year has no price.
  it('leaves the price of a sale out of the bad year', () => { const s = stress({ ebitda: 80, debt: 700, rate: 0.09, value: 800 }, 0.5); near(s.before.toValue!, 0.875); expect(s.after.toValue).toBeNull(); expect(s.after.steps.map((x) => x.label)).not.toContain('Debt to value'); });
  it('has nothing to tell of a year that does not change', () => { const s = stress({ ebitda: 80, debt: 160, rate: 0.05 }, 0); expect(s.steps.map((x) => x.say)).toEqual(['It stays where it is.', 'Nothing changes here either.', 'Nothing changes here either.', 'Nothing changes here either.']); });
});

describe('the scorecard', () => {
  const why = (b: Borrower, label: string, c: Character = {}) => scorecard(b, c).notches.filter((x) => x.label === label).map((x) => [x.steps, x.why]);
  // Without debt: 60 - 200 is 140 short. AA, then AA- and A+.
  it('minds a company that spends more than it makes, with or without debt', () => {
    const s = scorecard({ ebitda: 60, debt: 0, capex: 200 }); expect([s.start, s.grade]).toEqual(['AA', 'A+']); expect(why({ ebitda: 60, debt: 0, capex: 200 }, 'Free cash flow')).toEqual([[-2, 'The company spends more cash than it makes, so it needs new money from its owners or from lenders even if nothing goes wrong.']]);
    expect(why({ ebitda: 60, debt: 0, capex: 200, cash: 90 }, 'Free cash flow')).toEqual([[-2, 'The company spends more cash than it makes, and what it has in the bank does not cover the gap. So it needs new money even if nothing goes wrong.']]); expect(why({ ebitda: 60, debt: 0, capex: 200, cash: 140 }, 'Free cash flow')).toEqual([[-2, 'The company spends more cash than it makes, so it has to use up its cash or borrow even if nothing goes wrong.']]); expect(why({ ebitda: 100, debt: 200, rate: 0.05, capex: 95, cash: 500 }, 'Free cash flow')).toEqual([[-2, 'The company spends more cash than it makes, so it has to use up its cash or borrow more even if nothing goes wrong.']]);
    expect(why({ ebitda: 100, debt: 200, rate: 0.05, capex: 95 }, 'Free cash flow')).toEqual([[-2, 'The company spends more cash than it makes, so it needs new money from its owners or from lenders even if nothing goes wrong.']]); expect(why({ ebitda: 100, debt: 200, rate: 0.05, capex: 90 }, 'Free cash flow')).toEqual([[-1, 'The company spends all the cash it makes, so none of the debt gets repaid.']]);
  });
  // Half of 400 is 200. A year leaves 100 - 32 - 7 - 40 = 21, so two years and 157 in the bank are just short of it, and with 158 they are enough.
  it('minds debt that falls due only when cash cannot repay it', () => {
    const due = (cash: number) => why({ ebitda: 100, debt: 400, rate: 0.08, capex: 40, cash }, 'Debt due soon', { dueSoon: 0.5 }); expect(due(0)).toEqual([[-1, '50% of the debt falls due within two years. The company needs lenders to be in a good mood at the right time.']]); expect(due(157)).toHaveLength(1); expect(due(158)).toEqual([]); expect(why({ ebitda: 200, debt: 100, interest: 10 }, 'Debt due soon', { dueSoon: 0.4 })).toEqual([]);
  });
  // 350 / 90 is 3.89 against 3.5, so a fall of 10% is not nothing.
  it('does not say that a bad year changes nothing', () => {
    const b: Borrower = { ebitda: 100, debt: 350, rate: 0.06 }; expect(why(b, 'Steadiness', { worstFall: 0.1 })).toEqual([[1, 'In its worst year EBITDA fell by only 10%, so the ratios get only a little worse in a bad year.']]); expect(why(b, 'Steadiness', { worstFall: 0 })).toEqual([[1, 'EBITDA has not fallen in any year, so lenders can count on it.']]);
    expect(why({ ebitda: 0, debt: 100, interest: 5 }, 'Steadiness', { worstFall: 0 })).toEqual([]); expect(why({ ebitda: 0, debt: 100, interest: 5 }, 'Steadiness', { worstFall: 0.4 })).toEqual([[-1, 'In its worst year EBITDA fell by 40%. Today there is none to pay lenders with.']]); expect(why(b, 'Steadiness', { worstFall: 1 })).toEqual([[-2, 'In its worst year EBITDA fell by 100%. Then nothing is left to pay lenders with.']]);
  });
  it('calls no cash spare that is not there', () => { expect(why({ ebitda: 100, debt: 400, rate: 0.08, capex: 90 }, 'Owners take the cash', { paysOut: true })).toEqual([[-1, 'The owners take cash out, so lenders should not count on the debt falling.']]); expect(why({ ebitda: 100, debt: 0 }, 'Owners take the cash', { paysOut: true })).toEqual([[-1, 'The owners take cash out, so little of it is there when a bad year comes.']]); });
});

describe('ties', () => {
  // 100 / 2.5 / 8% = 500 and 5 x 100 = 500. A year that pays 540 repays 500 with 8% on it.
  it('has two limits stop at one place', () => {
    const say = (o: Omit<Parameters<typeof debtCapacity>[0], 'ebitda' | 'rate'>) => debtCapacity({ ebitda: 100, rate: 0.08, ...o }).say, repay = { cash: 540, years: 1 }, all = 'The company can carry about $500m of debt, or 5x EBITDA. At 8%, $40m of interest pays for $500m of debt.';
    expect(say({ coverage: 2.5, leverage: 5 })).toBe(`${all} Both limits stop there.`); expect(say({ coverage: 2.5, leverage: 5, repay })).toBe(`${all} All three limits stop there.`); expect(say({ coverage: 2.5, leverage: 6, repay })).toBe(`${all} Two of the three limits stop there.`); expect(say({ coverage: 2.5, leverage: 6 })).toBe(`${all} That is the tightest of the limits.`);
  });
  // 5.2% - 4% is 1.2%, and so is 2% x 60%. The computer’s own rounding falls on either side of that, and the words must not.
  it('has a spread that just covers the average loss', () => {
    const s = creditSpread({ yield: 0.052, treasury: 0.04, defaults: 0.02 }); expect(s.say).toBe('The bond pays 120 basis points more than a Treasury of the same length. About 1.2% a year covers the average loss, and that is all of the spread.'); expect(step(s, 'For the risk itself')).toMatchObject({ say: 'The spread just covers the average loss. Nothing is left for taking the risk.', math: '1.2% - 1.2% = 0%' });
    const t = creditSpread({ yield: 0.06, treasury: 0.03, defaults: 0.05 }); expect(t.say).toContain('that is all of the spread'); expect(creditSpread({ yield: 0.06, treasury: 0.04, defaults: 0.02, recovery: 1 }).say).toMatch(/ Lenders get everything back when such a company fails, so there is no average loss\.$/); expect(wrong([s, t])).toEqual([]);
  });
  // The base rate is the fixed rate: 600 x (4% + 5%) is all there is to pay. With 7% fixed the company owes 600 x 3% = 18 on top of the 54.
  it('has a swap on which nobody owes anything', () => {
    const at = (fixed: number) => swapFlows({ notional: 600, fixed, margin: 0.05, bases: [0.04] }), s = at(0.04), t = at(0.07); expect(says(s, 'Settled on the swap, year 1')).toMatch(/ The two rates are the same, so nobody owes anything\.$/); expect(says(s, 'All in, year 1')).toBe('Nothing changes hands on the swap, so only the interest on the loan is left.'); near(s.rows[0].total, 54);
    expect(step(t, 'All in, year 1')).toMatchObject({ say: 'Interest on the loan plus what the company pays on the swap.', math: '$54m + $18m = $72m' }); expect(says(at(0.01), 'All in, year 1')).toBe('Interest on the loan less what comes in on the swap.'); expect(wrong([s, t])).toEqual([]);
  });
});

describe('a bond near its last coupon', () => {
  // 105 / 1.01. The rate for half a year is 1%, and a year of it would be 2%.
  it('divides by the yield for a period', () => { expect(step(priceBond({ coupon: 0.1, years: 0.5, perYear: 2 }, 0.02), 'Full price')).toMatchObject({ say: 'Only one payment is left. Divide it by one plus the yield for a period.', math: '($100.00 + $5.00) / (1 + 2% / 2) = $103.96' }); expect(says(priceBond({ coupon: 0.1, years: 1 }, 0.02), 'Full price')).toBe('Only one payment is left. Divide it by one plus the yield.'); });
  // 106 / 1.03 is 102.91, less the 3.00 earned so far. The buyer lends the seller those 3.00 for half a year: 3 - 3 / 1.03 is 0.09.
  it('is quoted under its face value for another reason than earlier on', () => {
    expect(priceBond({ coupon: 0.06, years: 0.5 }, 0.06).say).toMatch(/worth \$99\.91\. .* The quote is a little under \$100\.00, because the buyer pays for the interest earned so far today and gets it back only with the last payment\.$/); expect(priceBond({ coupon: 0.06, years: 1.5 }, 0.06).say).toMatch(/because the interest earned so far is counted plainly and the price compounds\.$/);
  });
  // 0.5 x 0.488 + 1 x 95.657, over 96.145, is 0.997 years.
  it('waits just under a year when the coupons are small', () => { const r = riskOf({ coupon: 0.01, years: 1, perYear: 2 }, 0.05); near(r.macaulay, (0.5 * (0.5 / 1.025) + 100.5 / 1.025 ** 2) / (0.5 / 1.025 + 100.5 / 1.025 ** 2)); expect(says(r, 'Average wait')).toMatch(/The average is just under 1 year, because the coupons bring a little of the money back sooner\.$/); expect(says(riskOf({ coupon: 0.06, years: 5 }, 0.05), 'Average wait')).toMatch(/The average is 4\.48 years, which is less than 5 years because/); });
  // Half a year of a 6% coupon is 3.00, so the 99.96 that traders quote is 102.96 to pay.
  it('moves by its full price, and says so', () => {
    const between = moveOf({ coupon: 0.06, years: 4.5 }, 0.06, 0.01), after = moveOf({ coupon: 0.06, years: 5 }, 0.06, 0.01); expect(between.say).toContain('the full price, with the interest earned so far, goes from $102.96 to $99.20, a change of -3.65%'); expect(says(between, 'Real price')).toBe('Price the bond again at 7%. With the interest earned so far, it goes from $102.96 to $99.20.');
    expect(after.say).toContain('the price goes from $100.00 to $95.90'); expect(says(after, 'Real price')).toBe('Price the bond again at 7%. It goes from $100.00 to $95.90.'); expect(says(moveOf({ coupon: 0.05, years: 0.25 }, 0.05, 0.02), 'Missed')).toBe('The estimate is right to the cent here.'); expect(says(moveOf({ coupon: 0.05, years: 3 }, 0.05, 0), 'Real price')).toBe('The yield is the same, so the price is too.');
  });
});

describe('selling shares and buying them back', () => {
  // 6 of the 10 sold are new: 120 for the company, 80 for the owners, and the banks keep 7% of all 200. All 46 shares are then worth 920.
  it('takes the banks’ part from owners as well', () => {
    const x = ipo({ existing: 40, primary: 6, secondary: 4, price: 20 }); near(x.spread, 14); expect(says(x, 'To the company')).toBe('Only the new shares bring the company cash. The other $80m is for the owners who sold, and the banks take their part from that too.'); expect(says(x, 'Post-money')).toBe('Count the new shares as well. That is what all the shares are worth once the new money is in.'); expect(x.say).toContain('All its shares are worth $920m afterward');
    expect(says(ipo({ existing: 40, primary: 6, secondary: 4, price: 20, spread: 0 }), 'To the company')).toBe('Only the new shares bring the company cash. The other $80m goes to the owners who sold.');
    const old = ipo({ existing: 40, primary: 0, secondary: 4, price: 20 }); expect(says(old, 'To the company')).toBe('Only new shares would bring the company cash, and there are none. The $80m is for the owners who sold, less the banks’ part.'); expect(says(old, 'Post-money')).toBe('There are no new shares, so all of them together are worth the same after as before.'); expect(wrong([x, old])).toEqual([]);
  });
  it('sells no extra shares below the price', () => expect(says(greenshoe({ base: 10, price: 20, later: 18 }), 'The company raises')).toBe('It raises what it set out to raise, and no extra shares come on top.'));
  // 7% of 500 is 35 a year. Over 5 years that is 175 on 25 shares, or $7 a share on top of the $20.
  it('gives the right to swap for lower interest', () => { const c = convertibleBond({ amount: 500, coupon: 0, years: 5, straight: 0.07, stock: 20, conversionPrice: 20 }); near(c.even!, 27); expect(c.say).toMatch(/ For the right to swap, holders accept 0% and not 7%, which saves the company \$35m a year\.$/); expect(says(c, 'Even at the end')).toMatch(/Above this price a normal bond would have been the cheaper one, before tax\.$/); });
  // 500 at $50 is 10 of 200 shares: 400 / 190 is $2.11 against $2.00. The interest on the 500 is not in that.
  it('says what an accelerated buyback leaves out', () => {
    const o = { amount: 500, price: 50, average: 50, existing: 200, netIncome: 400 }, x = acceleratedBuyback(o); near(x.eps!.after, 400 / 190); expect(says(x, 'Earnings per share')).toBe('The same profit is spread over fewer shares. It was $2.00. This leaves out what the $500m would have earned.');
    expect(says(x, 'First day')).toBe('The company pays all $500m. The bank borrows shares and hands over 80% of the money’s worth at today’s price.'); expect(says(acceleratedBuyback({ ...o, upfront: 1 }), 'First day')).toMatch(/hands over all of the money’s worth at today’s price\.$/); expect(says(acceleratedBuyback({ ...o, upfront: 0 }), 'First day')).toBe('The company pays all $500m, and the bank hands over nothing yet.');
  });
});
