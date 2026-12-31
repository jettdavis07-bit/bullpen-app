/** Words that point one way or the other, such as "above" and "below". A wrong one misleads a student as much as a wrong number, so each is held against the inputs. */
import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { bridge, bridgeBack, type ClaimId } from '~/finance/bridge';
import { apv, dcfTable, flowSteps, leveredDcf, runDcf, type DcfInput, type FlowYear } from '~/finance/dcf';
import { atOffer, solvePrice, type Stack } from '~/finance/dilution';
import { footballField } from '~/finance/field';
import * as M from '~/finance/multiples';
import * as S from '~/finance/sectors';
import { working } from '~/finance/tvm';
import { wacc } from '~/finance/wacc';
import { many, near, sumProblems } from './helpers';

const seen = new Map<string, Set<boolean>>();
/** The sentence has to have the first phrase when `first` holds and the second one when it does not, and never both. */
function reads(sentence: string, first: boolean, yes: string, no: string): string[] {
  const label = `${yes} / ${no}`, [want, not] = first ? [yes, no] : [no, yes];
  seen.set(label, (seen.get(label) ?? new Set()).add(first));
  return sentence.includes(want) && !sentence.includes(not) ? [] : [`"${sentence}" should say "${want}"`];
}
const at = (r: { steps: readonly { label: string; say: string }[] }, label: string): string => r.steps.find((s) => s.label === label)!.say;
/** A step away from zero, up or down. */
const either = (rng: Rng, from: number, to: number, by: number): number => rng.pick([-1, 1]) * rng.step(from, to, by);

describe('words with a direction', () => {
  it('go the way the numbers go', () => {
    expect(many('directions', 120, (rng) => {
      const g = either(rng, 0.01, 0.05, 0.01), premium = either(rng, 0.05, 0.5, 0.05), debt = either(rng, 50, 400, 50), claims = debt > 0 ? { debt } : { cash: -debt }, then = { growth: either(rng, 0.01, 0.03, 0.01), returns: 0.12 };
      const high: M.Profile = { name: 'Alder Tool', growth: g * 2, returns: 0.2, rate: 0.09, da: rng.step(0.1, 0.3, 0.05) }, low: M.Profile = { name: 'Birch Metal', growth: -g, returns: 0.15, rate: 0.1, da: rng.step(0.125, 0.325, 0.05) }, two = M.compareMultiples(high, low, { then }), why = (d: M.Reason['driver']) => two.reasons.find((r) => r.driver === d)!.why, staged = M.twoStage({ first: { growth: g, returns: 0.2 }, years: 5, then, rate: 0.1 });
      const roe = 0.1 + either(rng, 0.01, 0.05, 0.01), losses = 700 + either(rng, 20, 200, 20), sold = either(rng, 5, 50, 5), from = 0.06, to = from + either(rng, 0.005, 0.02, 0.005), price = 20 + either(rng, 1, 15, 1), churn = 40 + either(rng, 5, 35, 5), capex = 200 + either(rng, 20, 150, 10), marketEv = 1200 + either(rng, 50, 400, 50), ebitdar = 200, ev = 1600 + either(rng, 100, 600, 50), growth = either(rng, 0.01, 0.04, 0.01);
      const nav = S.propertyNav({ properties: [{ name: 'Offices', noi: 60, capRate: 0.06 }], stack: { basicShares: 50 }, price }), insurer = S.insurerYear({ premiums: 1000, losses, expenses: 300, investmentIncome: 80, equity: 800 }), move = S.capRateMove({ noi: 60, from, to });
      const answer = 40 + either(rng, 5, 30, 5), field = footballField([{ label: 'Comps', low: 30, high: 40 }, { label: 'DCF', low: 35, high: 45 }, { label: 'Buyout', low: answer * 3 - 75, high: answer * 3 - 75 }], { against: { value: 40 } }), middle = (35 + 40 + answer * 3 - 75) / 3;
      return [
        reads(working.annuity(100, 0.12, 5, { growth: g })[1].say, g > 0, 'have grown', 'have shrunk'),
        reads(at(atOffer({ basicShares: 10 }, 20, premium), 'Offer price'), premium > 0, 'above', 'below'),
        reads(at(M.controlPremium({ equity: 1000, claims, premium: 0.3, ebitda: 100 }), 'Premium on enterprise value'), debt > 0, 'a smaller percentage', 'a bigger percentage'),
        reads(why('da'), high.da < low.da, 'keeps more of', 'keeps less of'), reads(why('growth').split(', and')[0], g > 0, 'Alder Tool grows', 'Alder Tool shrinks'), reads(why('growth').split(', and')[1], g < 0, 'Birch Metal grows', 'Birch Metal shrinks'),
        reads(at(staged, 'First years'), g > 0, 'profit grows', 'profit shrinks'), reads(at(staged, 'After that'), then.growth > 0, 'profit grows', 'profit shrinks'),
        reads(at(S.priceToBook({ returnOnBook: roe, growth: 0.02, costOfEquity: 0.1 }), 'Price to tangible book'), roe > 0.1, 'worth more than', 'worth less than'),
        reads(at(S.bankDividends({ capital: 1000, years: [{ netIncome: 150, assets: 10000 }], target: 0.1, costOfEquity: 0.1, growth }), 'Dividends after that'), growth > 0, 'because it grows', 'because it shrinks'),
        reads(at(insurer, 'Combined ratio'), losses < 700, 'makes money', 'loses money'), reads(at(insurer, 'Net income'), losses < 700, 'made on insurance', 'lost on insurance'),
        reads(at(S.fundsFromOperations({ netIncome: 60, depreciation: 50, gains: sold, shares: 10 }), 'Funds from operations'), sold > 0, 'Take out the gain', 'Take out the loss'),
        reads(at(move, 'Change'), to > from, 'rate rose', 'rate fell'), reads(at(move, 'Change'), to < from, 'value rose', 'value fell'), reads(at(move, 'After'), to < from, 'pay more', 'pay less'),
        reads(at(nav, 'Per share'), price > 20, 'above that', 'below that'), reads(at(nav, 'Implied cap rate'), price < 20, 'shares are the cheaper way', 'buying them directly is cheaper'),
        reads(at(S.ruleOf40({ growth: 0.4 + g, margin: 0 }), 'Growth plus margin'), g > 0, 'is 40% or more', 'is under 40%'),
        reads(at(S.retention({ opening: 200, expansion: 40, contraction: 0, churn }), 'Net revenue retention'), churn < 40, 'would grow', 'would shrink'),
        reads(S.ownOrRent({ ebitdar, ev, rent: 50 }).say, ev > 1600, 'more expensive', 'cheaper'), // rent at eight times against 1,600 / 200 = 8x
        reads(at(S.utilityYear({ rateBase: 5000, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, operating: 100, depreciation: 200, capex }), 'Next year’s rate base'), capex > 200, 'rate base grows', 'rate base shrinks'),
        reads(at(S.sumOfParts({ parts: [{ name: 'Tools', ebitda: 100, multiple: 9 }, { name: 'Pipes', ebitda: 50, multiple: 6 }], marketEv }), 'Enterprise value'), marketEv > 1200, 'above that', 'below that'),
        reads(at(field, 'Against today’s price'), middle > 40, 'above today', 'below today'), ...(middle > 40 || middle < 35 ? [reads(at(field, 'Weighted answer'), middle > 40, 'lands above', 'lands below')] : []),
      ].flat();
    })).toEqual([]);
    expect([...seen].filter(([, ways]) => ways.size < 2).map(([label]) => label)).toEqual([]);
    expect(seen.size).toBeGreaterThan(18);
  });
});

describe('words with a number, a side or a reason in them', () => {
  const drivers = { revenue: 1000, years: 3, growth: [0.08, 0.06, 0.04], ebitMargin: [0.15], da: [0.04], capex: [0.06], workingCapital: [0.1], tax: 0.25 };
  it('in a cost of capital and a DCF', () => {
    const funding = wacc({ equity: 700, debt: 300, costOfEquity: 0.11, costOfDebt: 0.06, tax: 0.25 });
    expect(funding.parts.find((p) => p.id === 'debt')!.why).toBe('Debt is 30% of the value, and new lenders would charge 6%. Interest lowers the tax bill, so it really costs 4.5%.');
    const untaxed = wacc({ equity: 700, debt: 300, costOfEquity: 0.11, costOfDebt: 0.06, tax: 0 }).steps[1];
    expect([untaxed.say, untaxed.math]).toEqual(['Debt is 30% of the value, and new lenders would charge 6%. No tax is counted here, so that is what it costs.', '30% * 6% = 1.8%']);
    const save = (shieldRate?: number, debtGrowth?: number) => at(apv({ forecast: [100], tax: 0.25, debt: [400], interestRate: 0.05, growth: 0.02, unleveredCost: 0.1, shieldRate, debtGrowth }), 'Tax savings');
    expect(save()).toMatch(/at 5%, because they are about as safe as the debt\.$/);
    // Interest at 10% is as high as what the business is discounted at. Nobody said that the debt moves with it, so the reason stays the same.
    expect(at(apv({ forecast: [100], tax: 0.25, debt: [200], interestRate: 0.1, growth: 0, unleveredCost: 0.1 }), 'Tax savings')).toMatch(/at 10%, because they are about as safe as the debt\.$/);
    // The debt only moves with the business when it grows as fast as the business does.
    expect(save(0.1, 0.02)).toMatch(/After the forecast the debt grows 2% a year\. Discount those savings at 10%, because the debt moves with the business\.$/);
    expect(save(0.1)).toMatch(/After the forecast the debt stays level\. Discount those savings at 10%, as if they were as risky as the business\.$/);
    expect(save(0.07)).toMatch(/Discount those savings at 7%\.$/);
    const ev = (terminal: { growth?: number; multiple?: number }) => at(runDcf({ forecast: drivers, rate: 0.1, terminal }), 'Enterprise value');
    expect(ev({ growth: 0.02, multiple: 8 })).toMatch(/^Average the two terminal values/);
    for (const one of [{ growth: 0.02 }, { multiple: 8 }]) expect(ev(one)).toMatch(/^Add the two parts/);
  });
  it('in one year of free cash flow, whatever it is missing', () => {
    const year = (x: Partial<FlowYear>): string[] => { const y = { revenue: 500, ebitda: 100, da: 20, ebit: 80, taxes: 20, capex: 30, workingCapital: 5, flow: 0, ...x }; return flowSteps({ ...y, flow: y.ebit - y.taxes + y.da - y.capex - y.workingCapital }).slice(1).map((s) => s.say); };
    expect(year({})).toEqual(['Take off $20m of tax, as if the company had no debt. Interest is left out, because the discount rate already counts what lenders want.', 'Put D&A back, because it used no cash. Take off capital spending, and the $5m that went into working capital.']);
    expect(year({ taxes: 0, workingCapital: -5 })).toEqual(['No tax is charged here, so all of it is kept.', 'Put D&A back, because it used no cash. Take off capital spending. Add the $5m that came out of working capital.']);
    expect(year({ ebitda: 10, ebit: -10, taxes: 0, capex: 0 })).toEqual(['There is no profit to tax.', 'Put D&A back, because it used no cash. Take off the $5m that went into working capital.']);
    expect(year({ ebitda: 80, da: 0, capex: 0, workingCapital: 0 })[1]).toBe('Nothing else moves, so that is the cash flow too.');
    // 80 + 20 - 30 + 5 is 75, and 90 - 5 is 85. A year that says something else is refused.
    for (const [ebitda, flow] of [[100, 80], [90, 75]]) expect(() => flowSteps({ revenue: 500, ebitda, da: 20, ebit: 80, taxes: 0, capex: 30, workingCapital: -5, flow })).toThrow('The lines of this year do not add up to its EBIT and its free cash flow.');
  });
  it('in a DCF that starts part of the way through a year, or never grows', () => {
    const run = (more: Partial<DcfInput>, growth = 0.02) => runDcf({ forecast: drivers, rate: 0.1, ...more, terminal: { growth } });
    expect(at(run({ stub: 0.75 }), 'Forecast years')).toBe('Discount each year’s free cash flow at 10% and add up the results. Only 75% of the first year is still ahead, so only that part of its cash counts.');
    expect(at(run({}), 'Forecast years')).toBe('Discount each year’s free cash flow at 10% and add up the results.');
    expect([0.02, 0, -0.02].map((g) => at(run({}, g), 'Terminal value, by growth').split(',')[1])).toEqual([' cash flow grows 2% a year forever', ' cash flow stays level forever', ' cash flow shrinks 2% a year forever']);
    const owners = (debt: number, growth: number) => at(leveredDcf({ forecast: [100], tax: 0.25, costOfEquity: 0.12, debt: [debt], interestRate: 0.05, growth }), 'Terminal value').split('shareholders, ')[1];
    // Cash below zero is money that shareholders put in. It need not be a loss: the money can go into growth.
    const flat = { revenue: 100, years: 2, growth: [0], ebitMargin: [0.1], da: [0], capex: [0], workingCapital: [0], tax: 0.25 }, pays = (growth: number) => at(leveredDcf({ forecast: flat, debt: [200], interestRate: 0.1, growth, costOfEquity: 0.2 }), 'Terminal value');
    expect(pays(0)).toBe('The year after, shareholders have to put in $10m, and that stays level from there. Debt moves with it. Shareholders cannot go on putting in cash forever, so this says little about the later years. Forecast further out, until cash reaches them.');
    expect(at(leveredDcf({ forecast: [5], tax: 0.25, costOfEquity: 0.1, debt: [0], interestRate: 0.05, growth: 0 }), 'Cash to shareholders')).toBe('There is no debt, so all of the free cash flow is for shareholders. Discount it at the 10% cost of equity.');
    expect(at(leveredDcf({ forecast: [0], tax: 0.25, costOfEquity: 0.1, debt: [0], interestRate: 0.05, growth: 0 }), 'Terminal value')).toBe('The year after, nothing reaches shareholders, and it stays that way.');
    const adds = (debt: number, claims = {}) => at(leveredDcf({ forecast: [100], tax: 0.25, costOfEquity: 0.1, debt: [debt], interestRate: 0.05, growth: 0, claims }), 'Equity value');
    expect([adds(0), adds(200), adds(0, { cash: 20 }), adds(200, { cash: 20 })]).toEqual(['Add the two parts. There is no debt, so nothing comes off.', 'Add the two parts. Lenders have already been paid out of the cash flows, so no debt comes off.', 'Add the two parts, then the items that never went through the cash flows.', 'Add the two parts, then the items that never went through the cash flows. Lenders have already been paid, so no debt comes off.']);
    const burns = (growth: number) => at(runDcf({ forecast: [-10, -20], rate: 0.1, terminal: { growth } }), 'Terminal value, by growth');
    expect([burns(0.02), burns(0)]).toEqual(['After year 2 the company uses up cash every year. That starts at $20.4m and grows 2% a year forever. Divide it by the discount rate less the growth.', 'After year 2 the company uses up cash every year. That starts at $20m and stays level forever. Divide it by the discount rate.']);
    // Shares cannot be worth less than nothing, and lenders cannot lose more than they are owed.
    const short = (forecast: number[], claims = {}) => at(runDcf({ forecast, rate: 0.1, terminal: { growth: 0 }, claims, stack: { basicShares: 10 } }), 'Equity value');
    expect([short([100], { debt: 1200, cash: 50 }), short([-10], { debt: 300, cash: 50 }), short([-10], { cash: 50 }), short([100], { debt: 300 })].map((s) => s.split('.').slice(1).join('.').trim())).toEqual(['That is below zero, so the shares are worth nothing, and those ahead of them are $150m short.', 'That is below zero, so the shares are worth nothing, and those ahead of them are $300m short.', 'That is below zero, so the shares are worth nothing.', '']);
    const parts = (debt: number) => at(S.sumOfParts({ parts: [{ name: 'Tools', ebitda: 10, multiple: 8 }, { name: 'Pipes', ebitda: 10, multiple: 6 }], claims: { debt } }), 'Equity value');
    expect([parts(100), parts(200)]).toEqual(['Take off what is owed to everyone who is paid before shareholders. Do it once, for the whole company.', 'Take off what is owed to everyone who is paid before shareholders. Do it once, for the whole company. That is below zero, so the shares are worth nothing, and those ahead of them are $60m short.']);
    expect(at(S.pipeline({ drugs: [{ name: 'Drug A', stages: [], profits: [110] }], rate: 0.1, claims: { debt: 130 } }), 'Equity value')).toBe('Take off what is owed to everyone who is paid before shareholders. That is below zero, so the shares are worth nothing, and those ahead of them are $30m short.');
    expect([owners(200, 0.02), owners(200, -0.02), owners(0, 0)]).toEqual(['and it grows 2% a year from there. Debt moves with it.', 'and it shrinks 2% a year from there. Debt moves with it.', 'and it stays level from there.']);
    const gap = (rate: number, growth: number) => runDcf({ forecast: [100, 102], rate, terminal: { growth } }).warnings.find((w) => w.id === 'thin-gap')!.say;
    expect([gap(0.05, 0.03), gap(0.05, 0.04)]).toEqual(['The discount rate is only 2 points above the growth rate. A small change in either one moves the value a lot.', 'The discount rate is only 1 point above the growth rate. A small change in either one moves the value a lot.']);
  });
  it('in a DCF table, where the lines add up as they are signed', () => {
    const { rows } = dcfTable(runDcf({ forecast: drivers, rate: 0.1, terminal: { growth: 0.02 } })), line = (label: string): number[] => rows.find((r) => r[0] === label)!.slice(1) as number[], add = (...labels: string[]) => [0, 1, 2].map((y) => labels.reduce((a, l) => a + line(l)[y], 0));
    const same = (a: number[], b: number[]) => expect(a.every((x, k) => near(x, b[k]))).toBe(true);
    same(add('EBITDA', 'Less D&A'), line('EBIT'));
    same(add('EBIT', 'Less taxes on EBIT', 'Plus D&A', 'Less capital spending', 'Less increase in working capital'), line('Free cash flow'));
    // Year 1 by hand: 1,080 of revenue, 15% of it EBIT, 25% tax, 4% and 6% of revenue in and out, and 10% of the extra 80 tied up.
    expect(rows.map((r) => r[1]).slice(2, 9).map((x) => Math.round((x as number) * 100) / 100)).toEqual([-43.2, 162, -40.5, 43.2, -64.8, -8, 91.9]);
  });
  it('in a bridge with a convertible bond that nobody would convert', () => {
    const stack = { basicShares: 100, convertibles: [{ principal: 60, conversionPrice: 90 }] }, given = { forecast: [50, 55, 60], tax: 0.25, debt: [200], interestRate: 0.05, growth: 0.02, claims: { cash: 20 }, stack };
    const equity = (r: { steps: readonly { label: string; value: number; say: string; math?: string }[] }) => r.steps.find((s) => s.label === 'Equity value')!, one = leveredDcf({ ...given, costOfEquity: 0.12 }), two = apv({ ...given, unleveredCost: 0.1 });
    const levered = equity(one), adjusted = equity(two), plain = equity(leveredDcf({ ...given, stack: undefined, costOfEquity: 0.12 }));
    for (const r of [one, two]) expect(r.steps.at(-1)).toMatchObject({ label: 'Price per share', value: r.price, say: 'Divide by the 100m diluted shares that count at this price.' });
    expect(levered.math).toMatch(/ - \$60m \+ \$20m = /);
    expect(adjusted.math).toMatch(/ - \$200m - \$60m \+ \$20m = /);
    expect(levered.say).toMatch(/The convertible bond is one of them, because nobody would convert it at this price\./);
    expect(plain.say).toMatch(/Lenders have already been paid, so no debt comes off\.$/);
    expect(plain.value - levered.value).toBeCloseTo(60, 9);
  });
  it('in a bridge, where each reason is the one for that direction', () => {
    const claims = { debt: 1, preferred: 2, nci: 3, cash: 9 } as const, why = (steps: readonly { id: string; why: unknown }[], id: ClaimId) => steps.find((x) => x.id === id)!.why, up = bridge({ equity: 100, ...claims }).steps, down = bridgeBack(100, claims).steps;
    expect([why(up, 'cash'), why(down, 'cash')]).toEqual(['A buyer gets the $9m of cash along with the company, so it lowers what the business itself costs.', 'The $9m of cash belongs to the shareholders on top of the business, so it goes back on.']);
    expect(why(down, 'preferred')).toMatch(/before/);
    expect((['debt', 'preferred', 'nci', 'cash'] as const).filter((id) => why(up, id) === why(down, id))).toEqual([]);
  });
  it('in a group of peers', () => {
    const say = (...xs: number[]) => M.compsTable(xs.map((x, i) => ({ name: `Peer ${'ABCDEFGH'[i]}`, ev: x * 100, equity: x * 100, metrics: { ebitda: 100 } })), ['ebitda']);
    expect(say(8, 9, 10, 14, 15).columns[0].say).toBe('Use the median, 10x. The mean is 11.2x, because a few high numbers pull it up.');
    expect(say(5, 6, 10, 11, 12).columns[0].say).toBe('Use the median, 10x. The mean is 8.8x, because a few low numbers pull it down.');
    expect(say(8).columns[0].say).toBe('Only one company has a number, so there is no group to compare with.');
    expect(say(8, 9).columns[0].say).toBe('Only 2 companies have a number, so look at each one. A middle of so few says little.');
    // 8, 9 and 10 have the same mean and median, so 14 did it alone. 10, 11 and 12 the same, so 5 did.
    expect(say(8, 9, 10, 14).columns[0].say).toBe('Use the median, 9.5x. The mean is 10.3x, because one high number, 14x, pulls it up.');
    expect(say(5, 10, 11, 12).columns[0].say).toBe('Use the median, 10.5x. The mean is 9.5x, because one low number, 5x, pulls it down.');
    // Three stick out, and the high one cannot be why the mean is low.
    expect(say(4, 4.2, 9.8, 10, 10, 10.1, 10.2, 14).columns[0].say).toBe('Use the median, 10x. The mean is 9.04x, because Peer A and Peer B pull it down.');
    const { table } = say(8, 9, 10, 14, 15);
    expect(table.type === 'table' && table.rows.slice(5)).toEqual([['High', '15.0x'], ['75th percentile', '14.0x'], ['Mean', '11.2x'], ['Median', '10.0x'], ['25th percentile', '9.0x'], ['Low', '8.0x']]);
  });
  it('in the reasons for a higher multiple, when one of them works backwards', () => {
    const then = { growth: 0.02, returns: 0.1 }, side = (name: string, growth: number, returns: number, rate = 0.1): M.Profile => ({ name, growth, returns, rate, da: 0.2 }), only = (x: M.Profile, y: M.Profile) => { const { reasons } = M.compareMultiples(x, y, { then }); expect(reasons).toHaveLength(1); return reasons[0]; };
    const good = only(side('Alder', 0.08, 0.2), side('Birch', 0.03, 0.2)), bad = only(side('Alder', 0.08, 0.07), side('Birch', 0.03, 0.07));
    expect([good.change > 0, good.why]).toEqual([true, 'Alder grows 8% a year over the next 10 years, and Birch grows 3%.']);
    expect([bad.change < 0, bad.why]).toEqual([true, 'Alder grows 8% a year over the next 10 years, and Birch grows 3%. Growing faster lowers the multiple here, because that growth costs more than it is worth.']);
    const growing = only(side('Alder', 0.05, 0.2), side('Birch', 0.05, 0.1)), shrinking = only(side('Alder', -0.05, 0.2), side('Birch', -0.05, 0.1));
    expect([growing.change > 0, growing.why]).toEqual([true, 'Each new dollar earns Alder 20% a year after tax, and Birch 10%. The higher that is, the less has to go back in to grow.']);
    expect([shrinking.change < 0, shrinking.why]).toEqual([true, 'Each new dollar earns Alder 20% a year after tax, and Birch 10%. The higher one is worth less here, because a company that shrinks frees less money when its returns are high.']);
    const risky = only(side('Alder', 0.05, 0.2, 0.12), side('Birch', 0.05, 0.2, 0.09));
    expect([risky.change < 0, risky.why]).toEqual([true, 'Investors ask Alder for 12% a year and Birch for 9%. The safer one is worth more for each dollar it makes.']);
    expect(() => M.compareMultiples(side('Alder', 0.3, 0.03), side('Birch', 0.03, 0.2), { then })).toThrow(/uses up more money than the business will ever make/);
  });
  it('in growth that costs nothing, or more than there is', () => {
    expect(at(M.driveMultiple({ growth: 0, returns: 0.12, rate: 0.1 }), 'Put back into the business')).toBe('It does not grow, so nothing has to go back in.');
    expect(at(M.drivePe({ growth: 0, roe: 0.12, costOfEquity: 0.1 }), 'Paid out')).toBe('It does not grow, so it can pay out everything it earns.');
    const fast = (returns: number) => M.twoStage({ first: { growth: 0.2, returns }, years: 5, then: { growth: 0.03, returns: 0.12 }, rate: 0.1 }).steps[0];
    const slow = (growth: number, years: number, later = 0.03) => M.twoStage({ first: { growth, returns: 0.3 }, years, then: { growth: later, returns: 0.12 }, rate: 0.1 }).steps.slice(0, 2).map((s) => s.say);
    expect(slow(-0.01, 5)).toEqual(['For 5 years profit shrinks 1% a year, which frees some money on top. All of it, discounted, is worth this many times next year’s EBIT.', 'Then profit grows 3% a year forever, starting from 0.95 times what it was.']);
    expect(slow(0.2, 1)).toEqual(['For one year profit grows 20%, and 66.7% of it goes back in to pay for that. What is left, discounted, is worth this many times next year’s EBIT.', 'Then profit grows 3% a year forever, starting from 1.2 times what it was.']);
    expect(slow(0, 3, 0)).toEqual(['For 3 years profit stays level. All of it, discounted, is worth this many times next year’s EBIT.', 'Then profit stays level forever, starting from where it is now.']);
    expect([1, 5].map((years) => M.growthChart({ growths: [0.1], returns: [0.2], years, then: { growth: 0.03, returns: 0.12 }, rate: 0.1 }).xLabel)).toEqual(['Growth for 1 year', 'Growth for 5 years']);
    const free = M.controlPremium({ equity: 600, claims: { debt: 200 }, premium: 0, ebitda: 80 });
    expect(free.steps.slice(1).map((s) => s.say)).toEqual(['There is no premium, so there is nothing to compare.', 'The company traded at 10x EBITDA, and without a premium the buyer pays the same.', 'There is no premium to earn back.']);
    expect([fast(0.4).value > 0, fast(0.4).say]).toEqual([true, 'For 5 years profit grows 20% a year, and 50% of it goes back in to pay for that. What is left, discounted, is worth this many times next year’s EBIT.']);
    expect([fast(0.16).value < 0, fast(0.16).say]).toEqual([true, 'For 5 years profit grows 20% a year, and 125% of it goes back in to pay for that. That is more than it makes, so these years cost investors money.']);
  });
  it('in the prices around an offer', () => {
    const say = (offer: number, day: number, month: number) => M.dealPremiums({ offer, day, week: day, month }).say;
    expect(say(26, 20, 19.5)).toBe('The stock hardly moved in the month before the news, so the one-day premium is a fair one to quote.');
    expect(say(26, 20, 16)).toBe('The stock rose 25% in the month before the news. If word got out, the one-month premium of 62.5% says more about what the buyer paid. If the whole market rose, the one-day premium of 30% does. Compare the stock with the market to find out.');
    expect(say(26, 20, 25)).toBe('The stock fell 20% in the month before the news, so the one-day premium of 30% is measured from a low price. Against the price a month earlier it is 4%.');
    expect(say(45, 40, 50)).toBe('The stock fell 20% in the month before the news, so the one-day premium of 12.5% is measured from a low price. Against the price a month earlier it is -10%.');
    expect(say(70, 54.9, 50)).toMatch(/^The stock rose 9\.8% in the month before the news\./);
    // The first and the last price are close, and the one in between is not.
    const week = (offer: number, day: number, middle: number, month: number) => M.dealPremiums({ offer, day, week: middle, month }).say;
    expect([week(50, 35, 40, 35), week(50, 36, 40, 35)]).toEqual(['The stock went from $35.00 to $40.00 and back to $35.00 in the month before the news. Show all three premiums, and find out what moved it.', 'The stock went from $35.00 to $40.00 and then to $36.00 in the month before the news. Show all three premiums, and find out what moved it.']);
    expect(week(50, 35, 36, 35)).toMatch(/hardly moved/);
    expect(say(18, 20, 15)).toBe('The offer is 10% below the last price before the news. Owners rarely accept that unless the company is in trouble or the price had already jumped on rumors of a deal.');
    const offer = (premium: number) => at(M.applyPremium(20, { low: premium, high: premium }, { stack: { basicShares: 10 } }), 'Offer per share');
    expect([offer(0.3), offer(-0.1)]).toEqual(['Put a 30% premium on top of today’s price.', 'Take 10% off today’s price.']);
  });
  it('in a year put together from two', () => {
    expect(at(M.ntm({ passed: 3, thisYear: 100, nextYear: 120 }), 'Rest of this year')).toBe('3 months of this year are over, so 9 of its 12 months are still ahead.');
    expect(at(M.ntm({ passed: 11, thisYear: 100, nextYear: 120 }), 'Rest of this year')).toBe('11 months of this year are over, so 1 of its 12 months is still ahead.');
    const together = 'Add the two. This treats every month of a year as equal, so a seasonal business needs its quarters instead.', whole = 'One full year covers it, so there is nothing to blend.';
    expect([0, 3, 12].map((passed) => at(M.ntm({ passed, thisYear: 100, nextYear: 120 }), 'Together'))).toEqual([whole, together, whole]);
    expect([9, 12].map((yearEnd) => at(M.calendarize({ yearEnd, first: 80, second: 100 }), 'Together'))).toEqual([together, whole]);
    expect(at(M.calendarize({ yearEnd: 9, first: 80, second: 100 }), 'From the year that ends first')).toBe('The fiscal year ends in September, 3 months before December. So 9 months of it fall inside the twelve we want.');
  });
  it('in an IRR, where there may be more than one', () => {
    expect(working.irr([-100, 60, 60])[0].say).toBe('No simple formula gives this, so a spreadsheet tries one rate after another. Discounted at 13.07%, the flows add up to nothing.');
    expect(working.irr([-100, 230, -132])[0].say).toMatch(/Discounted at 10%, the flows add up to nothing\. There are 2 answers, 10% and 20%, because the cash changes direction more than once\. Compare net present values here\.$/);
  });
  it('in a share count, about who comes in and who does not', () => {
    const more = (options: { count: number; strike: number }[]) => at(atOffer({ basicShares: 100, options }, 20, 0.3), 'Shares at the offer');
    // Two groups at one price are named once
    expect(more([{ count: 10, strike: 25 }, { count: 5, strike: 25 }])).toMatch(/because the options at \$25\.00 are now in the money\.$/);
    const bonds = (n: number) => at(atOffer({ basicShares: 100, convertibles: Array.from({ length: n }, () => ({ principal: 50, conversionPrice: 25 })) }, 20, 0.3), 'Shares at the offer');
    expect([1, 2].map((n) => bonds(n).split('because ')[1])).toEqual(['the convertible at $25.00 is now in the money.', 'the convertibles at $25.00 are now in the money.']);
    expect(more([{ count: 5, strike: 10 }, { count: 4, strike: 24 }])).toMatch(/because the options at \$24\.00 are now in the money, and the money from the other options buys back fewer shares\.$/);
    expect(more([{ count: 4, strike: 24 }])).toMatch(/because the options at \$24\.00 are now in the money\.$/);
    expect(more([{ count: 5, strike: 10 }])).toMatch(/because the option money buys back fewer shares\.$/);
    const alone = (stack: Stack) => solvePrice(stack, 1000).steps.at(-1)!.say;
    expect(alone({ basicShares: 100, options: [{ count: 5, strike: 30 }] })).toBe('Nothing dilutes at this price, so divide by the shares there are.');
    expect(alone({ basicShares: 100, rsus: 2, options: [{ count: 5, strike: 30 }] })).toBe('Only the basic and the restricted shares count at this price, so divide by those.');
  });
  it('in a P/E, an insurer, a landlord, a group and a sale of what is left', () => {
    expect(at(M.drivePe({ growth: 0.03, roe: 0.12, costOfEquity: 0.09 }), 'Paid out')).toBe('To grow 3% on a return on equity of 12%, the company keeps 25% of its profit and can pay out the rest.');
    expect(at(S.insurerYear({ premiums: 1000, losses: 650, expenses: 300, investmentIncome: 80, equity: 800 }), 'Combined ratio')).toMatch(/\$95\b/);
    const sold = S.liquidation({ assets: [{ name: 'Plant', book: 400, recovery: 0.5 }], creditors: [{ name: 'Bank loan', amount: 120, rank: 1 }, { name: 'Bonds', amount: 160, rank: 2 }, { name: 'Junior notes', amount: 50, rank: 3 }] });
    const owns = S.fundsFromOperations({ netIncome: 60, depreciation: 50, upkeep: 10, unpaidRent: -4, shares: 10 });
    expect([owns.affo, at(owns, 'Adjusted funds from operations')]).toEqual([104, 'Take off the spending that keeps the buildings in shape. Add the rent that came in before it was counted. This is closer to the cash that can be paid out. Companies do not all work it out the same way.']);
    const parts = S.sumOfParts({ parts: [{ name: 'Tools', ebitda: 100, multiple: 9 }, { name: 'Apps', ebitda: -10, multiple: 12 }] });
    expect([at(parts, 'Tools'), at(parts, 'Apps')]).toEqual(['Use the multiple of companies like it.', 'Use the multiple of companies like it. It loses money, so this takes value away. If it is meant to grow into a profit, value it on revenue instead.']);
    expect(['Bank loan', 'Bonds', 'Junior notes'].map((name) => at(sold, name))).toEqual(['Owed $120m, and paid in full.', 'Owed $160m, and paid 50% of it.', 'Owed $50m. The money ran out before their turn.']);
  });
});

describe('the check on written sums itself', () => {
  it('passes sums that add up, with room for rounding', () => {
    for (const [math, value] of [['$100m - $20m + $5.5m = $85.5m', 85.5], ['$42.50 * (1 - 10%) = $38.25', 38.25], ['8.3x * $120m = $1,000m', 1000], ['$100m / (1 + 10%)^2 = $82.64m', 82.6446], ['e^(8% * 10) - 1 = 122.55%', 1.2255409], ['ln(2) / ln(1 + 7%) = 10.24', 10.2448], ['(1 - 25%) * (1 + 25%) / (9% + 3%) = 7.81x', 7.8125], ['-$50m - $30m = -$80m', -80], ['$1,000m / 41.2m = $24.27', 24.2718], ['0.08 * $100m = $8m', -8]] as const) expect(sumProblems(math, value)).toEqual([]);
  });
  it('catches a sum that does not, a wrong ending, and words', () => {
    expect(sumProblems('$100m - $20m = $70m', 70, 'x')).toEqual(['x does not add up: $100m - $20m = $70m']);
    expect(sumProblems('$100m - $20m = $80m', 70, 'x')).toEqual(['x is 70 and its math ends elsewhere: $100m - $20m = $80m']);
    expect(sumProblems('$100m * 8.5x = $85m', 85, 'x')).toHaveLength(1);
    expect(sumProblems('equity plus debt = $80m', 80, 'x')).toEqual(['x cannot be worked out: equity plus debt = $80m']);
  });
});
