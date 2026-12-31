/** The pencil version: one page worked out by hand from top to bottom, how it differs from the full model, and the sentences on it. */
import { describe, expect, it } from 'vitest';
import { sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { loan, paperLbo, runLbo, type LboInput, type Tranche } from '~/finance/lbo';
import { irrFrom } from '~/finance/returns';
import { deal, plain, randomDeal, roundDeal } from './buyouts';
import { badly, badSteps, near } from './helpers';

describe('a page done by hand', () => {
  // Revenue 550, 605, 666, 733, 806 and 20% of it. Interest 60. Tax is a quarter of 50, 61, 73, 87 and 101, to a whole number
  const p = paperLbo(deal({ plan: { growth: 0.1 } }, { sweep: true }));
  it('has every number on it', () => {
    expect(p).toMatchObject({ price: 1000, debt: 600, equity: 400, sale: 1610, owed: 321, back: 1289, moic: 3.2, irr: 0.26 });
    expect(p.years.map((y) => y.revenue)).toEqual([550, 605, 666, 733, 806]);
    expect(p.years.map((y) => y.ebitda)).toEqual([110, 121, 133, 147, 161]);
    expect(p.years.map((y) => y.tax)).toEqual([13, 15, 18, 22, 25]);
    expect(p.years.map((y) => y.cash)).toEqual([37, 46, 55, 65, 76]);
  });
  it('says each step the way a person would', () => {
    expect(p.steps.map((s) => s.label)).toEqual(['Price', 'Sponsor equity', 'EBITDA in year 5', 'Interest', 'Cash in year 1', 'Cash over 5 years', 'Sale', 'Equity at the end', 'Multiple of money', 'IRR']);
    expect(p.steps[0]).toMatchObject({ say: 'The business costs 10x its EBITDA of $100m, which is $1,000m.', math: '10x * $100m = $1,000m' });
    expect(p.steps[2].say).toBe('Revenue goes from $500m to $806m, at 10% a year. At a margin of 20%, EBITDA in year 5 is $161m.');
    expect(p.steps[4].say).toBe('EBITDA of $110m less $60m of interest is $50m before tax. Tax takes $13m. So $37m is left.');
    expect(p.steps[9].say).toBe('3x in 5 years is about 25%. 4x is about 32%. 3.2x is 20% of the way from one to the other, so about 26%.');
  });
  it('keeps the numbers in the steps the same as on the page', () => { const at = (label: string) => p.steps.find((s) => s.label === label)!.value; expect([at('Price'), at('Sponsor equity'), at('EBITDA in year 5'), at('Interest'), at('Cash in year 1'), at('Cash over 5 years'), at('Sale'), at('Equity at the end'), at('Multiple of money'), at('IRR')]).toEqual([1000, 400, 161, 60, 37, 279, 1610, 1289, 3.2, 0.26]); });
  it('is a little low, because the model lets interest fall', () => { expect(p.gap!.leftOut).toBe(0); expect(p.gap!.interest).toBeLessThan(0); expect(p.leftOut).toEqual([]); });
  // Revenue 550: depreciation 16.5 to 17, capital spending 22, working capital 20% of 50. Then 110 - 17 - 60 = 33, tax 8, and 33 - 8 + 17 - 22 - 10 = 10
  it('puts depreciation back, and takes off what is spent', () => {
    const s = paperLbo(deal({ plan: { growth: 0.1, depreciation: 0.03, capex: 0.04, workingCapital: 0.2 } })).steps[4];
    expect(s).toMatchObject({ value: 10, math: '$33m - $8m + $17m - $22m - $10m = $10m', say: 'EBITDA of $110m less $17m of depreciation and $60m of interest is $33m before tax. Tax takes $8m. Then put back the $17m of depreciation and take off $22m of capital spending and $10m of working capital, and $10m is left.' });
  });
  it('sells at the multiple and in the year the plan says', () => { const q = paperLbo(deal({ plan: { growth: 0.1 }, exit: { multiple: 12, year: 4 } }, { sweep: true })); expect(q).toMatchObject({ sale: 1764, owed: 397, back: 1367, moic: 3.4 }); expect(q.years).toHaveLength(4); });
  it('uses one decimal for a small company', () => { const s = paperLbo({ revenue: 40, ebitda: 8, price: 6, debt: [plain({ turns: 3 })], plan: { growth: 0.05 } }); near(s.years[0].ebitda, 8.4); near(s.years[1].revenue, 44.1); });
  // Everything here is under $1m somewhere: the equity of 0.5, what is left of the sale, a loan of 0.4, and the 0.4 still owed on EBITDA of 0.8
  it('works the same for a tiny company', () => {
    const small = (turns: number, rate: number, id = 'loan') => plain({ id, name: id, turns, rate, sweep: true }), say = (q: ReturnType<typeof paperLbo>, label: string) => { const s = q.steps.find((x) => x.label === label)!; return [s.say, s.math]; };
    const one = paperLbo({ revenue: 5, ebitda: 1, price: 5, debt: [small(4.5, 0.1)], exit: { multiple: 3 } }), two = paperLbo({ revenue: 4, ebitda: 0.8, price: 5, debt: [small(2.5, 0.1), small(0.5, 0.12, 'second')] });
    expect(one).toMatchObject({ price: 5, debt: 4.5, equity: 0.5, owed: 2.5, sale: 3, back: 0.5, moic: 1, irr: 0 }); expect(two).toMatchObject({ price: 4, debt: 2.4, equity: 1.6, owed: 0.4, sale: 4, back: 3.6, moic: 2.3, irr: 0.18 });
    expect(say(one, 'Multiple of money')).toEqual(['$0.5m back on $0.5m is about 1x.', '$0.5m // $0.5m = 1x']); expect(say(two, 'Interest')).toEqual(['Interest is 10% of $2m and 12% of $0.4m, $0.2m in all. Keep it the same every year.', '10% * $2m + 12% * $0.4m = $0.2m']);
    expect(say(one, 'Equity at the end')).toEqual(['All that cash goes to the debt, which ends at $2.5m. That leaves $0.5m for the owners.', '$3m - $2.5m = $0.5m']); expect(say(two, 'Sale')).toEqual(['At 5x, EBITDA of $0.8m sells for $4m.', '5x * $0.8m = $4m']);
    expect(say(two, 'Equity at the end')).toEqual(['All that cash goes to the debt, which ends at $0.4m. That leaves $3.6m for the owners.', '$4m - $0.4m = $3.6m']);
  });
  it('charges a small company no tax on a loss', () => { const q = paperLbo({ revenue: 50, ebitda: 10, price: 10, debt: [plain({ turns: 8, rate: 0.15 })] }); expect(q.years.map((y) => [y.interest, y.tax, y.cash])).toEqual(new Array(5).fill([12, 0, -2])); expect(q).toMatchObject({ owed: 90, back: 10, moic: 0.5 }); });
  it('starts from the price of the shares when the target is listed', () => expect(paperLbo(deal({ ebitda: 145, price: { share: 50, premium: 0.3, shares: 20, debt: 200, cash: 50 } })).steps[0].say).toBe('The shares cost $65.00 each, $1,300m in all. Add $200m of debt and take off $50m of cash to get $1,450m, or 10x EBITDA.'));
  it('counts interest that is added to the loan as interest', () => near(paperLbo(deal({ debt: [plain({ turns: 2, rate: 0.08, pik: 0.04 })] })).steps.find((s) => s.label === 'Interest')!.value, 24));
  it('has nothing to measure without equity', () => expect(() => paperLbo(deal({}, { turns: 10 }))).toThrow('On paper the debt has to be smaller than the price, or there is nothing for the sponsor to put in.'));
});

describe('what the page says in each case', () => {
  const page = (d: LboInput) => Object.fromEntries(paperLbo(d).steps.map((s) => [s.label, s.math ? `${s.say} ${s.math}` : s.say]));
  // Every year 40 before tax, 10 of tax and 30 of cash
  it('nothing grows', () => expect(page(deal())).toEqual({
    Price: 'The business costs 10x its EBITDA of $100m, which is $1,000m. 10x * $100m = $1,000m', 'Sponsor equity': 'Lenders put in $600m, or 6x EBITDA. The sponsor puts in the rest, $400m. $1,000m - $600m = $400m',
    'EBITDA in year 5': 'Revenue stays at $500m. At a margin of 20%, EBITDA in year 5 is $100m. 20% * $500m = $100m', Interest: 'Interest is 10% of $600m, or $60m. Keep it the same every year. 10% * $600m = $60m',
    'Cash in year 1': 'EBITDA of $100m less $60m of interest is $40m before tax. Tax takes $10m. So $30m is left. $40m - $10m = $30m', 'Cash over 5 years': 'The other years come out the same, so over 5 years that is $150m. 5 * $30m = $150m',
    Sale: 'At 10x, EBITDA of $100m sells for $1,000m. 10x * $100m = $1,000m', 'Equity at the end': 'All that cash goes to the debt, which ends at $450m. That leaves $550m for the owners. $1,000m - $450m = $550m', 'Multiple of money': '$550m back on $400m is about 1.4x. $550m // $400m = 1.4x',
    IRR: '1x is 0%, however long it takes. 1.5x in 5 years is about 8%. 1.4x is 80% of the way from one to the other, which makes 6.4%. The real curve runs a little above that straight line, so say 7%.',
  }));
  it('the cash that comes in', () => {
    const first = (d: LboInput) => page(d)['Cash in year 1'], all = (d: LboInput, years = 5) => page(d)[`Cash over ${years} years`];
    expect(first(deal({ plan: { capex: 0.1 } }))).toBe('EBITDA of $100m less $60m of interest is $40m before tax. Tax takes $10m. Then take off $50m of capital spending, and the company is $20m short. $40m - $10m - $50m = -$20m'); expect(all(deal({ plan: { capex: 0.1 } }))).toBe('The other years come out the same, so over 5 years that is -$100m. 5 * -$20m = -$100m');
    expect(first(deal({ plan: { capex: 0.06 } }))).toBe('EBITDA of $100m less $60m of interest is $40m before tax. Tax takes $10m. Then take off $30m of capital spending, and nothing is left. $40m - $10m - $30m = $0m'); expect(all(deal({ plan: { capex: 0.06 } }))).toBe('The other years come out the same, so no cash builds up.');
    expect(first(deal({}, { rate: 0.17 }))).toBe('EBITDA of $100m less $102m of interest is -$2m before tax. There is no tax to pay. So the company is $2m short.');
    // Revenue falls from 500 to 475, so 5 of working capital comes back. 95 - 60 = 35, tax 9, capital spending 10
    expect(first(deal({ plan: { growth: -0.05, workingCapital: 0.2, capex: 0.02 } }))).toBe('EBITDA of $95m less $60m of interest is $35m before tax. Tax takes $9m. Then add $5m that working capital sets free and take off $10m of capital spending, and $21m is left. $35m - $9m - $10m + $5m = $21m');
    expect(first({ revenue: 40, ebitda: 8, price: 6, debt: [plain({ turns: 3 })], plan: { growth: 0.05, capex: 0.01, workingCapital: 0.2 } })).toBe('EBITDA of $8.4m less $2.4m of interest is $6m before tax. Tax takes $1.5m. Then take off $0.4m of capital spending and $0.4m of working capital, and $3.7m is left. $6m - $1.5m - $0.4m - $0.4m = $3.7m');
    expect(all(deal({ exit: { year: 2 }, plan: { capex: [0, 0.12] } }), 2)).toBe('Do the same for each year: $30m and -$30m. Together that is nothing.'); expect(Object.keys(page(deal({ exit: { year: 1 } })))).toEqual(['Price', 'Sponsor equity', 'EBITDA in year 1', 'Interest', 'Cash in year 1', 'Sale', 'Equity at the end', 'Multiple of money', 'IRR']);
  });
  it('what is owed at the end, and what is left', () => {
    const end = (d: LboInput) => page(d)['Equity at the end'];
    expect(end(deal({ plan: { capex: 0.1 } }))).toBe('The company uses more cash than it makes, so it ends up owing $700m. That leaves $300m for the owners. $1,000m - $700m = $300m'); expect(end(deal({ plan: { capex: 0.06 } }))).toBe('Nothing is repaid, so the debt is still $600m. That leaves $400m for the owners. $1,000m - $600m = $400m');
    // 100 of debt costs 10: 90 before tax, tax 23, cash 67 a year and 335 in all
    expect(end(deal({}, { turns: 1 }))).toBe('The cash pays off all the debt, with $235m to spare. Added to the sale, that makes $1,235m for the owners. $1,000m + $235m = $1,235m'); expect(end(deal({}, { turns: 3.75, rate: 0 }))).toBe('The cash pays off all the debt. That leaves $1,000m for the owners.');
    expect(end(deal({ debt: [] }))).toBe('The cash is still there, $375m of it. Added to the sale, that makes $1,375m for the owners. $1,000m + $375m = $1,375m'); expect(end(deal({ debt: [], plan: { capex: 0.15 } }))).toBe('The company owes nothing. That leaves $1,000m for the owners.');
    const lost = deal({ exit: { multiple: 4 } }); expect(end(lost)).toBe('All that cash goes to the debt, which ends at $450m. That is more than the business sells for, so the owners get nothing.'); expect(end(deal({ exit: { multiple: 4.5 } }))).toBe('All that cash goes to the debt, which ends at $450m. That is all that the business sells for, so the owners get nothing.');
    expect(page(lost)).toMatchObject({ 'Multiple of money': 'Nothing comes back, so the multiple is 0x.', IRR: 'Everything is lost, so the return is -100%.' }); expect(paperLbo(lost).say).toBe('On paper the owners lose everything. The full model says the same.');
  });
  it('a business that stops making money', () => {
    const at = (margin: number | number[], more: Partial<LboInput> = {}) => page(deal({ ...more, plan: { margin, ...more.plan } })), none = { debt: [] };
    // 100, 50 and then nothing, with 60 of interest: 30, -10 and three times -60, so 160 more is owed
    expect(at([0.2, 0.1, 0])).toMatchObject({ 'EBITDA in year 5': 'Revenue stays at $500m. At a margin of 0%, EBITDA in year 5 is nothing. 0% * $500m = $0m', Sale: 'There is no EBITDA to sell in year 5, so the business brings in nothing.', 'Equity at the end': 'The company uses more cash than it makes, so it ends up owing $760m. That is more than the business sells for, so the owners get nothing.' });
    expect(at(0)['Cash in year 1']).toBe('There is no EBITDA, and after $60m of interest that makes -$60m before tax. There is no tax to pay. So the company is $60m short.'); expect(at(0, { plan: { depreciation: 0.03 } })['Cash in year 1']).toBe('There is no EBITDA, and after $15m of depreciation and $60m of interest that makes -$75m before tax. There is no tax to pay. Then put back the $15m of depreciation, and the company is $60m short. -$75m + $15m = -$60m');
    expect(at(0, none)).toMatchObject({ 'Cash in year 1': 'EBITDA is nothing, with no interest and no depreciation to take off. There is no tax to pay. So nothing is left.', 'Equity at the end': 'The company owes nothing. The sale brings in nothing, so the owners get nothing.' });
    expect(at(-0.02, none)).toMatchObject({ 'Cash in year 1': 'EBITDA is -$10m, with no interest and no depreciation to take off. There is no tax to pay. So the company is $10m short.', Sale: 'There is no EBITDA to sell in year 5, so the business brings in nothing.', 'Equity at the end': 'The company uses more cash than it makes, so it ends up owing $50m. That is more than the business sells for, so the owners get nothing.' });
    // With no tax rate the $100m is not taxed at all, and a sale at 0x brings in nothing
    expect(at(0.2, { ...none, plan: { taxRate: 0 } })['Cash in year 1']).toBe('EBITDA is $100m, with no interest and no depreciation to take off. There is no tax to pay. So $100m is left.'); expect(at(0.2, { exit: { multiple: 0 } }).Sale).toBe('At 0x, EBITDA of $100m sells for nothing. 0x * $100m = $0m');
  });
  // Four years of 75 and one of -10 leave 290 in the bank. Ten times a loss of 10 is no price at all, and the model says so too
  it('never sells for less than nothing', () => { const p = paperLbo(deal({ debt: [], plan: { margin: [0.2, 0.2, 0.2, 0.2, -0.02] } })); expect(p).toMatchObject({ sale: 0, owed: -290, back: 290 }); near(p.full.exit.ev, 0); near(p.full.exit.equity, 290); });
  it('who pays, and what it costs', () => {
    expect(page(deal({ debt: [] }))).toMatchObject({ 'Sponsor equity': 'Nobody lends, so the sponsor puts in all $1,000m.', 'Cash in year 1': 'There is no interest and no depreciation, so all $100m of EBITDA is taxed. Tax takes $25m. So $75m is left. $100m - $25m = $75m' }); expect(page(deal({ debt: undefined }))).toEqual(page(deal({ debt: [] }))); expect(page(deal({ debt: [] }))).not.toHaveProperty('Interest');
    expect(page(deal({ debt: [plain({ turns: 4, rate: { spread: 0.04 } }), plain({ id: 'b', turns: 2, rate: 0.08, pik: 0.04 }), loan('revolver', { limit: 50 })] })).Interest).toBe('Interest is 8% of $400m and 12% of $200m, $56m in all. Keep it the same every year. 8% * $400m + 12% * $200m = $56m');
    const shares = (debt: number, cash: number, count: number) => page(deal({ price: { share: 50, premium: 0.2, shares: count, debt, cash } })).Price;
    expect(shares(100, 0, 15)).toBe('The shares cost $60.00 each, $900m in all. Add $100m of debt to get $1,000m, or 10x EBITDA.'); expect(shares(0, 80, 18)).toBe('The shares cost $60.00 each, $1,080m in all. Take off $80m of cash to get $1,000m, or 10x EBITDA.'); expect(shares(0, 0, 14.6)).toBe('The shares cost $60.00 each, $876m in all, or 8.8x EBITDA.');
  });
  it('uses numbers the way they are written down', () => {
    expect(page(deal({ price: 10.04, exit: { multiple: 9.876 } }))).toMatchObject({ Price: 'The business costs 10x its EBITDA of $100m, which is $1,000m. 10x * $100m = $1,000m', Sale: 'At 9.88x, EBITDA of $100m sells for $988m. 9.88x * $100m = $988m' });
    // 550, 577.5 to 578, 607, 637 and 669, then 21% of that
    expect(page(deal({ plan: { growth: [0.1, 0.05], margin: [0.2, 0.21] } }))['EBITDA in year 5']).toBe('Revenue goes from $500m to $669m. At a margin of 21%, EBITDA in year 5 is $140m. 21% * $669m = $140m');
    expect(paperLbo({ revenue: 250, ebitda: 50, price: 8, plan: { growth: 0.05 } }).years[0].ebitda).toBe(53); expect(paperLbo({ revenue: 40, ebitda: 8, price: 6, plan: { growth: 0.05 } }).years.map((y) => y.revenue)).toEqual([42, 44.1, 46.3, 48.6, 51]);
    expect(page(deal({}, { turns: 4.26 }))['Sponsor equity']).toBe('Lenders put in $426m, or 4.3x EBITDA. The sponsor puts in the rest, $574m. $1,000m - $426m = $574m');
    // The shortcuts run from 0.5x (650 - 450 back on 400) to 10x (1,450 - 450 back on 100)
    const irr = (price: number, multiple: number) => page(deal({ price, exit: { multiple } })).IRR; expect([irr(10, 6.5), irr(7, 14.5)]).toEqual(['0.5x in 5 years is one to know: about -13%.', '10x in 5 years is one to know: about 58%.']);
    expect(irr(7, 18)).toBe('13.5x is outside the range of the shortcuts. A calculator says about 68%.'); expect(irr(10, 6.1)).toBe('0.4x is outside the range of the shortcuts. A calculator says about -17%.');
  });
});

describe('against the full model', () => {
  it('says how far off it is', () => {
    expect(paperLbo(deal()).say).toBe('On paper the deal makes about 7% a year. The full model says 6.6%, so the pencil is good enough.'); expect(paperLbo(deal({ plan: { capex: 0.06 } })).say).toBe('On paper the owners only get their money back. The full model says 0%, so the pencil is good enough.');
    // 700 owed leaves 300 of 400: 0.75^0.2 is 0.944. On paper 0.8x is 60% of the way from -13% to nothing, and 0.8^0.2 is 0.956, so reading it off that way makes the gap smaller
    expect(paperLbo(deal({ plan: { capex: 0.1 } })).say).toBe('On paper the deal loses about 5% a year. The full model says -5.6%, so the pencil is 0.6 points too high. The biggest reason is rounding.');
    expect(paperLbo(deal({ debt: [plain({ rate: 0.02, pik: 0.1 })] })).say).toMatch(/2\.9 points too high\. The biggest reason is interest, which the pencil keeps the same while in the model it moves with the debt\.$/);
    const none = paperLbo(deal({ rollover: 400 })); expect(none).toMatchObject({ off: null, gap: null, say: 'On paper the deal makes about 7% a year. In the full model the old owners put in all of the equity, so there is no return for the sponsor to compare.' });
  });
  // The model repays 30, 32.25, 34.67, 37.27 and 40.06, so it owes 425.75 of the 450 the business sells for. 24.25 on 400 is a loss of 42.9% a year
  it('says so when only the pencil loses everything', () => expect(paperLbo(deal({ exit: { multiple: 4.5 } }, { sweep: true })).say).toBe('On paper the owners lose everything. The full model says -42.9%, so the pencil is 57.1 points too low. The biggest reason is interest, which the pencil keeps the same while the model lets it fall as debt is repaid.'));
  it('measures what it leaves out by leaving it out of the model', () => {
    const line = plain({ id: 'line', kind: 'revolver', turns: 0, limit: 100 }), swept = { growth: 0.07, capex: 0.02 }, p = paperLbo(deal({ dealFees: 0.02, plan: { ...swept, managementFee: 2 }, debt: [{ ...line, fee: 0.01, unusedFee: 0.005 }, plain({ sweep: true, fee: 0.02, discount: 0.01, call: [0.02, 0.01] })] }));
    const without = runLbo(deal({ plan: swept, debt: [line, plain({ sweep: true })] })).irr!; near(p.gap!.leftOut, without - p.full.irr!, 1e-9); expect(p.gap!.leftOut).toBeGreaterThan(0.01); expect(p.gap!.interest).toBeLessThan(0);
  });
  it('lists what it leaves out, and only that', () => {
    expect(paperLbo(deal({ minCash: 5, dealFees: 0.01, plan: { cashRate: [0, 0.02], managementFee: 1, interestLimit: 'ebitda', intangibles: { amount: 100, years: 10, deductible: true } }, management: { options: { share: 0.05 } }, recap: { year: 3, leverage: 6, loan: plain({ id: 'new' }) }, addOns: [{ year: 2, ebitda: 5, multiple: 5 }] })).leftOut)
      .toEqual(['fees', 'the cash left in the business', 'the sponsor’s yearly fee', 'interest earned on cash', 'the tax limit on interest', 'the tax saved on intangibles', 'what managers get', 'the recap', 'the add-on']);
    expect(paperLbo(deal({ dealFees: 0, exit: { fees: 0 }, minCash: 0, plan: { cashRate: [0, 0], managementFee: 0, interestLimit: 'none', intangibles: { amount: 100, years: 10 } }, addOns: [] }, { fee: 0, discount: 0, unusedFee: 0, call: [0, 0], warrants: 0 })).leftOut).toEqual([]);
    for (const [t, what] of [[{ fee: 0.01 }, 'fees'], [{ discount: 0.01 }, 'the discount that lenders keep'], [{ call: [0, 0, 0, 0, 0.01] }, 'the premium for repaying early']] as const) expect(paperLbo(deal({}, t)).leftOut).toEqual([what]);
    expect(paperLbo(deal({ addOns: [{ year: 1, ebitda: 5, multiple: 5 }, { year: 2, ebitda: 5, multiple: 5 }] })).leftOut).toEqual(['the add-ons']); expect(paperLbo(deal({ management: { options: { share: 0.05 } } }, { warrants: 0.05 })).leftOut).toEqual(['what managers and warrant holders get']); expect(paperLbo(deal({ exit: { fees: 0.01 } })).leftOut).toEqual(['fees']); expect(paperLbo(deal({ debt: [plain(), plain({ id: 'line', kind: 'revolver', turns: 0, limit: 50, unusedFee: 0.005 })] })).leftOut).toEqual(['fees']); expect(paperLbo(deal({}, { warrants: 0.05 })).leftOut).toEqual(['what warrant holders get']);
  });
  // A premium that has run out by the sale, a recap and an add-on after it, interest on cash that is never there, options below their strike, a limit far away, and intangibles of a company that pays no tax
  it('names nothing that changes nothing', () => {
    const swept = { sweep: true, repay: 0 }; for (const [d, t] of [[{}, { call: [0, 0.01] }], [{ recap: { year: 7, leverage: 6, loan: plain({ id: 'new' }) } }, {}], [{ addOns: [{ year: 6, ebitda: 5, multiple: 5 }] }, {}], [{ plan: { cashRate: 0.03 } }, swept], [{ exit: { multiple: 8 }, management: { options: { share: 0.1 } } }, {}], [{ plan: { interestLimit: 'ebitda' } }, { turns: 2 }], [{ plan: { taxRate: 0, intangibles: { amount: 100, years: 10, deductible: true } } }, {}]] as [Partial<LboInput>, Partial<Tranche>][]) expect(paperLbo(deal(d, t)).leftOut, JSON.stringify(d)).toEqual([]);
  });
  // The loan stays at 600. In the first the base rate goes from 1% to 5%, and in the second the first two years lose 84 each
  it('knows what moves the interest, and what is not about interest at all', () => {
    const base = [0.01, 0.02, 0.03, 0.04, 0.05], floating = { rate: { spread: 0.05 } }; expect(paperLbo(deal({ plan: { baseRate: base } }, floating)).say).toMatch(/The biggest reason is interest, which the pencil keeps the same while the base rate moves\.$/);
    expect(paperLbo(deal({ plan: { baseRate: [0.01, 0.05, 0.08, 0.1, 0.12] } }, { ...floating, sweep: true })).say).toMatch(/The biggest reason is interest, which the pencil keeps the same while in the model it moves with the debt and the base rate\.$/);
    const lost = paperLbo(deal({ debt: [plain({ turns: 7, rate: 0.12 })], plan: { margin: [0, 0, 0.3, 0.3, 0.3] } })); expect(lost.gap!.interest).toBeCloseTo(0, 9); expect(lost.say).toMatch(/too low\. The biggest reason is the tax that early losses save later, which the pencil forgets\.$/);
    // The other three earn 150 - 84 = 66 each, and old losses can wipe out 80% of that. Three times 52.8 at 25% is 39.6 less tax on top of the 780.5 the owners get on paper, for the 300 they put in
    const back = 1500 - 700 - 2 * 84 + 3 * (66 - 16.5); near(back, 780.5); near(lost.gap!.losses, irrFrom(back / 300, 5) - irrFrom((back + 3 * 0.8 * 66 * 0.25) / 300, 5), 1e-9);
  });
  it('blames the biggest reason', () => {
    expect(paperLbo(deal({ plan: { growth: 0.08 }, dealFees: 0.03, debt: [loan('termB', { turns: 6, rate: 0.09 })] })).say).toMatch(/too high\. The biggest reason is what the pencil leaves out: fees\.$/);
    expect(paperLbo(deal({}, { sweep: true, turns: 7 })).say).toMatch(/too low\. The biggest reason is interest, which the pencil keeps the same while the model lets it fall as debt is repaid\.$/);
  });
  it('splits the difference so that it adds up, on 300 random deals', () => {
    let seen = 0, named = 0;
    for (let i = 0; i < 300; i++) {
      const input = randomDeal(new Rng(`paper ${i}`)); if (runLbo(input).opening.sponsor <= 0) continue;
      let p; try { p = paperLbo(input); } catch { continue; }
      seen++; if (p.gap) { near(sum(Object.values(p.gap)), p.off!, 1e-9); if (!p.leftOut.length) near(p.gap.leftOut, 0, 1e-9); }
      expect([...badSteps(p.steps, `deal ${i}`, input.ebitda >= 50 ? 0.5 : 0.05), ...badly(p.say, `deal ${i}`)]).toEqual([]);
      near(p.owed, p.debt - sum(p.years.map((y) => y.cash)), 1e-6); near(p.equity, p.price - p.debt, 1e-6);
      // The reason it gives has to push the same way as the whole difference, and harder than the others
      const why = /reason is (rounding|interest|what the pencil leaves out|the tax that early losses save)/.exec(p.say)?.[1]; if (!why || !p.gap) continue;
      const part = p.gap[why === 'rounding' ? 'rounding' : why === 'interest' ? 'interest' : why.startsWith('the tax') ? 'losses' : 'leftOut'] * Math.sign(p.off!); named++;
      expect(part, p.say).toBeGreaterThan(0); expect(part).toBe(Math.max(...Object.values(p.gap).map((x) => x * Math.sign(p.off!))));
    }
    expect(seen).toBeGreaterThan(200); expect(named).toBeGreaterThan(150);
  });
  it('works, and finds words, for 300 deals of round numbers', () => {
    const rng = new Rng('round paper'), bad = new Set<string>(); let pages = 0;
    for (let i = 0; i < 300; i++) {
      const d = roundDeal(rng); try { runLbo(d); } catch { continue; }
      let p; try { p = paperLbo(d); } catch (e) { expect((e as Error).message).toBe('On paper the debt has to be smaller than the price, or there is nothing for the sponsor to put in.'); continue; }
      pages++; for (const s of [...badSteps(p.steps, '', d.ebitda >= 50 ? 0.5 : 0.05), ...badly(p.say)]) bad.add(s); expect(p.sale).toBeGreaterThanOrEqual(0); expect(Number.isFinite(p.irr)).toBe(true);
    }
    expect([...bad]).toEqual([]); expect(pages).toBeGreaterThan(150);
  });
  it('is within three points of the model for simple deals', () => {
    const rng = new Rng('simple');
    for (let i = 0; i < 150; i++) {
      const ebitda = rng.step(50, 300, 10), p = paperLbo({ revenue: ebitda * 5, ebitda, price: rng.step(8, 12, 0.5), debt: [plain({ turns: rng.step(3, 6, 0.5), rate: rng.step(0.06, 0.1, 0.01), sweep: true })], plan: { growth: rng.step(0, 0.12, 0.01), capex: 0.02, depreciation: 0.02 } });
      expect(Math.abs(p.off!), p.say).toBeLessThan(0.03);
    }
  });
});
