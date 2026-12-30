/** The pencil version: one page worked out by hand from top to bottom, how it differs from the full model, and the sentences on it. */
import { describe, expect, it } from 'vitest';
import { sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { loan, paperLbo, runLbo } from '~/finance/lbo';
import { deal, plain, randomDeal } from './buyouts';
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
  it('uses one decimal for a small company', () => { const s = paperLbo({ revenue: 40, ebitda: 8, price: 6, debt: [plain({ turns: 3 })], plan: { growth: 0.05 } }); near(s.years[0].ebitda, 8.4); near(s.years[1].revenue, 44.1); });
  it('starts from the price of the shares when the target is listed', () => expect(paperLbo(deal({ ebitda: 145, price: { share: 50, premium: 0.3, shares: 20, debt: 200, cash: 50 } })).steps[0].say).toBe('The shares cost $65.00 each, $1,300m in all. Add $200m of debt and take off $50m of cash to get $1,450m, or 10x EBITDA.'));
  it('counts interest that is added to the loan as interest', () => near(paperLbo(deal({ debt: [plain({ turns: 2, rate: 0.08, pik: 0.04 })] })).steps.find((s) => s.label === 'Interest')!.value, 24));
  it('has nothing to measure without equity', () => expect(() => paperLbo(deal({}, { turns: 10 }))).toThrow('On paper the debt has to be smaller than the price, or there is nothing for the sponsor to put in.'));
});

describe('against the full model', () => {
  it('blames the biggest reason', () => {
    expect(paperLbo(deal({ plan: { growth: 0.08 }, dealFees: 0.03, debt: [loan('termB', { turns: 6, rate: 0.09 })] })).say).toMatch(/too high\. The biggest reason is what the pencil leaves out: fees\.$/);
    expect(paperLbo(deal({}, { sweep: true, turns: 7 })).say).toMatch(/too low\. The biggest reason is interest, which the pencil keeps the same while the model lets it fall as debt is repaid\.$/);
  });
  it('splits the difference so that it adds up, on 300 random deals', () => {
    let seen = 0;
    for (let i = 0; i < 300; i++) {
      const input = randomDeal(new Rng(`paper ${i}`)); if (runLbo(input).opening.sponsor <= 0) continue;
      let p; try { p = paperLbo(input); } catch { continue; }
      seen++; if (p.gap) { near(sum(Object.values(p.gap)), p.off!, 1e-9); if (!p.leftOut.length) near(p.gap.leftOut, 0, 1e-9); }
      expect([...badSteps(p.steps, `deal ${i}`), ...badly(p.say, `deal ${i}`)]).toEqual([]);
      near(p.owed, p.debt - sum(p.years.map((y) => y.cash)), 1e-6); near(p.equity, p.price - p.debt, 1e-6);
    }
    expect(seen).toBeGreaterThan(200);
  });
  it('is within three points of the model for simple deals', () => {
    const rng = new Rng('simple');
    for (let i = 0; i < 150; i++) {
      const ebitda = rng.step(50, 300, 10), p = paperLbo({ revenue: ebitda * 5, ebitda, price: rng.step(8, 12, 0.5), debt: [plain({ turns: rng.step(3, 6, 0.5), rate: rng.step(0.06, 0.1, 0.01), sweep: true })], plan: { growth: rng.step(0, 0.12, 0.01), capex: 0.02, depreciation: 0.02 } });
      expect(Math.abs(p.off!), p.say).toBeLessThan(0.03);
    }
  });
});
