/** Rare cases, each worked out by hand first: values below zero, ranges that tie, years without a profit, and numbers that are only there to compare with. */
import { describe, expect, it } from 'vitest';
import { claimSay, downSay } from '~/finance/bridge';
import { apv, leveredDcf, project, runDcf, valueDcf, type ApvInput, type DcfDrivers, type DcfInput } from '~/finance/dcf';
import { solvePrice } from '~/finance/dilution';
import { footballField, type Method } from '~/finance/field';
import * as M from '~/finance/multiples';
import { capm } from '~/finance/wacc';
import { bankDividends, drugValue, pipeline, propertyNav, type Drug } from '~/finance/sectors';
import { many, near } from './helpers';

const at = (r: { steps: readonly { label: string; say: string }[] }, label: string): string => r.steps.find((s) => s.label === label)!.say;
const warned = (i: DcfInput): Record<string, string> => Object.fromEntries(runDcf(i).warnings.map((w) => [w.id, String(w.say)]));

describe('cash that shareholders put in', () => {
  it('is no loss when the money goes into growth', () => {
    // Year 2: revenue 3,000 * 1.3^2 = 5,070, EBIT 304.2, tax 24.336, D&A 152.1, capital spending 456.3, working capital 4% of 1,170 = 46.8. That is -71.136.
    // The year after: -71.136 * 1.02 - 24 of interest + 1.92 of tax saved + 8 borrowed = -86.63872.
    const r = leveredDcf({ forecast: { revenue: 3000, years: 2, growth: [0.3], ebitMargin: [0.06], da: [0.03], capex: [0.09], workingCapital: [0.04], tax: 0.08 }, debt: [400], interestRate: 0.06, growth: 0.02, costOfEquity: 0.09 });
    expect(r.terminal.flow).toBeCloseTo(-86.63872, 9);
    expect(at(r, 'Terminal value')).toBe('The year after, shareholders have to put in $86.6m, and that grows 2% a year from there. Debt moves with it. Shareholders cannot go on putting in cash forever, so this says little about the later years. Forecast further out, until cash reaches them.');
    // 500 / 1.1 - 5 / 1.21 - 50 / 1.21 = 409.09. The shares have a value, so nothing may say that they cannot.
    expect(leveredDcf({ forecast: [500, -5], tax: 0.3, costOfEquity: 0.1, debt: [0], interestRate: 0, growth: 0 }).equity).toBeCloseTo(409.0909, 3);
  });
});

describe('what interest saves in tax', () => {
  const flat: DcfDrivers = { revenue: 100, years: 2, growth: [0], ebitMargin: [0.2], da: [0], capex: [0], workingCapital: [0], tax: 0.3 };
  const run = (forecast: Partial<DcfDrivers>, more: Partial<ApvInput> = {}) => apv({ forecast: { ...flat, ...forecast }, debt: [100], interestRate: 0.1, growth: 0, unleveredCost: 0.1, ...more });
  const say = (...given: Parameters<typeof run>) => at(run(...given), 'Tax savings');
  const LAW = ' In at least one year interest is above 30% of EBITDA. US law lets a large company deduct only about that much, so the real saving would be smaller.';
  it('names the years with too little profit, and counts the years after the forecast', () => {
    // Interest of 10 on 20 of EBIT saves 3 in both years. Then 40 of interest on 20 of EBIT saves 6 a year: 3 / 1.1 + 3 / 1.21 + 60 / 1.21.
    const later = run({}, { debt: [100, 100, 400] });
    expect(later.shieldValue).toBeCloseTo(3 / 1.1 + 63 / 1.21, 9);
    expect(at(later, 'Tax savings')).toBe(`Interest is deductible, so in a year with enough profit it saves 30% of itself in tax. In the years after the forecast profit is smaller than interest, so interest saves only the tax there was to pay.${LAW} After the forecast the debt stays level. Discount those savings at 10%.`);
    const years = (ebitMargin: number[], debt = [150]) => /In ([^.]*) profit is smaller/.exec(say({ years: ebitMargin.length, ebitMargin }, { debt }))?.[1];
    expect(years([0.1, 0.2])).toBe('year 1');
    expect(years([0.1, 0.2, 0.1, 0.2])).toBe('years 1 and 3');
    expect(years([0.1, 0.1, 0.1, 0.2])).toBe('years 1 to 3');
    expect(years([0.1, 0.1, 0.2, 0.1, 0.2])).toBe('years 1, 2, and 4');
    expect(years([0.2, 0.1])).toBe('year 2 and the years after the forecast');
    expect(years([0.2, 0.2])).toBeUndefined();
    // The same words stand in the version for shareholders.
    expect(at(leveredDcf({ forecast: { ...flat, ebitMargin: [0.1] }, debt: [150], interestRate: 0.1, growth: 0, costOfEquity: 0.2 }), 'Cash to shareholders')).toContain('In every year profit is smaller than interest, so interest saves only the tax there was to pay.');
  });
  it('speaks of the limit in the law only where it costs something', () => {
    // EBITDA of 100, interest of 40. The limit is 30. A profit of 20 is wiped out either way, and a profit of 35 is not.
    const near30 = (ebitMargin: number) => say({ revenue: 1000, ebitMargin: [ebitMargin], da: [0.1 - ebitMargin], capex: [0.1 - ebitMargin] }, { debt: [400] });
    expect(near30(0.02)).toBe('Interest is deductible, but in every year here it is larger than the profit. So it saves only the tax there was to pay. After the forecast the debt stays level. Discount those savings at 10%, because they rise and fall with the profit.');
    expect(near30(0.035)).toContain(LAW);
    expect(near30(0.03)).not.toContain('US law');
  });
  it('gives a reason for the rate that fits the debt', () => {
    const grows = { revenue: 1000, years: 5, growth: [0.1], tax: 0.25 }, end = (debt: number[], more: Partial<ApvInput> = {}) => say(grows, { debt, interestRate: 0.06, shieldRate: 0.1, ...more }).split('Discount those savings ')[1];
    expect(end([400])).toBe('at 10%, as if they were as risky as the business.');
    expect(end([400, 440, 484, 532.4, 585.64, 644.204])).toBe('at 10%, because the debt moves with the business.');
    expect(end([400, 440, 484, 532.4, 585.64, 600])).toBe('at 10%, as if they were as risky as the business.');
    expect(end([400], { shieldRate: undefined })).toBe('at 6%, because they are about as safe as the debt.');
    // 10 of EBIT and 16 of interest: the savings are 30% of the profit, whatever the interest is.
    expect(say({ ebitMargin: [0.1] }, { debt: [200], interestRate: 0.08 })).toMatch(/Discount those savings at 8%\. They rise and fall with the profit, so the 10% for the business would suit them better\.$/);
    const losing = run({ ebitMargin: [-0.1] });
    expect([losing.shieldValue, at(losing, 'Tax savings'), losing.steps[1].math]).toEqual([0, 'Interest is deductible, but there is no profit in any year with debt, so there is no tax to save.', undefined]);
  });
});

describe('a business worth less than nothing', () => {
  const run = (claims: DcfInput['claims']) => runDcf({ forecast: [-5], rate: 0.1, terminal: { growth: 0 }, claims, stack: { basicShares: 10 } }), end = (claims: DcfInput['claims']) => String(run(claims).bridge.steps.at(-1)!.why);
  it('is not the reason when its cash makes up for it', () => {
    // -5 a year at 10% is -50. With 200 of cash that is 150, and 1,000 of debt is 850 more.
    expect(end({ cash: 200, debt: 1000 })).toBe('The claims come to $850m more than the business and its cash are worth, so the common shares have nothing.');
    expect(warned({ forecast: [-5], rate: 0.1, terminal: { growth: 0 }, claims: { cash: 200, debt: 1000 } })['no-equity']).toBe('The claims ahead of the shareholders come to more than the business and its cash are worth. On these numbers the shares are worth nothing.');
    expect(end({ cash: 200, debt: 150 })).toBe('The claims take all that the business and its cash are worth, so nothing is left for the common shares.');
    for (const cash of [40, 50]) {
      expect(end({ cash, debt: 1000 })).toBe('The business itself is worth less than nothing, so the common shares have nothing, even with its cash.');
      expect(warned({ forecast: [-5], rate: 0.1, terminal: { growth: 0 }, claims: { cash, debt: 1000 } })['no-equity']).toMatch(/^On these numbers the business itself is worth less than nothing/);
    }
  });
  it('belongs to nobody', () => {
    expect(downSay(-200)).toBe('Nobody is paid before the shareholders, but the business itself is worth less than nothing, so the shares are worth nothing.');
    expect(at(apv({ forecast: [-20], tax: 0.3, unleveredCost: 0.1, growth: 0, debt: [0], interestRate: 0 }), 'Equity value')).toBe(downSay(-200));
    expect([downSay(200), downSay(0)]).toEqual([claimSay({}), claimSay({})]);
    expect(downSay(-150, { cash: 50 })).toBe('Nobody is paid before the shareholders, so just add the cash. That is below zero, so the shares are worth nothing.');
    // 2,000 is not enough for 5,000 of debt, so nobody has "been paid".
    expect(solvePrice({ basicShares: 100 }, -3000).steps.map((s) => s.say)).toEqual(['Nothing is left for the shares.']);
  });
});

describe('a cash flow of exactly nothing', () => {
  // 20% * 75% + 10% - 25% is 0% of revenue.
  const drivers: DcfDrivers = { revenue: 1000, years: 7, growth: [-0.05], ebitMargin: [0.2], da: [0.1], capex: [0.25], workingCapital: [0], tax: 0.25 };
  it('is not a hair below or above it', () => {
    const r = runDcf({ forecast: drivers, rate: 0.12, terminal: { growth: -0.1 } });
    expect([r.ev, ...r.years.map((y) => y.flow)]).toEqual(Array(8).fill(0));
    expect(at(r, 'Terminal value, by growth')).toBe('Year 7 brings in no cash. Growth on nothing is nothing, so this gives the later years no value.');
    expect(r.steps[1].math).toBe('$0m / (12% + 10%) = $0m');
    expect(r.warnings.find((w) => w.id === 'last-flow')!.say).toBe('The last year of the forecast brings in no cash, so a growth rate cannot give it a value. Forecast further out, or use a multiple.');
    const normal = runDcf({ forecast: { ...drivers, capex: [0.2] }, rate: 0.12, terminal: { growth: 0, normal: { capex: 0.25 } } });
    expect(at(normal, 'Terminal value, by growth')).toBe('The normal year after year 7 brings in no cash. Growth on nothing is nothing, so this gives the later years no value.');
    expect(many('no cash at all', 400, (rng) => {
      const tax = rng.pick([0.2, 0.21, 0.25, 0.3]), margin = rng.step(0.05, 0.4, 0.01), da = rng.step(0.01, 0.12, 0.01), lines = project({ revenue: rng.step(50, 5000, 10), years: rng.int(1, 8), growth: [rng.step(-0.1, 0.3, 0.01)], ebitMargin: [margin], da: [da], capex: [margin * (1 - tax) + da], workingCapital: [0], tax });
      return lines.every((l) => l.flow === 0) ? [] : [JSON.stringify(lines.map((l) => l.flow))];
    })).toEqual([]);
  });
});

describe('warnings about a DCF', () => {
  const grows: DcfDrivers = { revenue: 1000, years: 3, growth: [0.2], ebitMargin: [0.2], da: [0.05], capex: [0.05], workingCapital: [0], tax: 0.25 };
  const fast = (growth: number, forever: number) => warned({ forecast: { ...grows, growth: [growth] }, rate: 0.1, terminal: { growth: forever } })['still-growing-fast'];
  it('say which way revenue goes', () => {
    expect(fast(0.2, 0.03)).toBe('Revenue still grows 20% in the last year, and that growth then drops to 3% forever. A longer forecast would let it slow down on the way.');
    expect(fast(0.08, 0)).toBe('Revenue still grows 8% in the last year, and then it stays level forever. A longer forecast would let it slow down on the way.');
    expect(fast(0.03, -0.04)).toBe('Revenue still grows 3% in the last year, and then it shrinks 4% a year forever. A longer forecast would let it slow down on the way.');
    expect(fast(0, -0.1)).toBe('Revenue is level in the last year, and then it shrinks 10% a year forever. Be ready to say why the fall starts, or forecast further out, so that it comes step by step.');
    expect(fast(-0.02, -0.1)).toBe('Revenue shrinks 2% in the last year, and then it shrinks 10% a year forever. Be ready to say why the fall gets faster, or forecast further out, so that it comes step by step.');
    expect(fast(-0.02, -0.05)).toBeUndefined();
    const apart = (growth: number) => warned({ forecast: { ...grows, growth: [0] }, rate: 0.1, terminal: { growth, multiple: 12 } })['methods-apart'];
    // 150 of cash on 250 of EBITDA: 150 / 10% is 6x, and 150 * 90% / 20% is 2.7x.
    expect([apart(0), apart(-0.1)]).toEqual(['The two terminal values do not agree. Staying level forever is like selling at 6x, and you used 12x. At least one of them needs another look.', 'The two terminal values do not agree. Shrinking 10% a year forever is like selling at 2.7x, and you used 12x. At least one of them needs another look.']);
  });
  it('say nothing about a method that is only there to compare with', () => {
    // Too much capital spending, so cash is below zero and growth has nothing to work with. The value is by multiple.
    const burns: DcfInput = { forecast: { ...grows, ebitMargin: [0.1], capex: [0.15] }, rate: 0.1, terminal: { growth: 0.05, multiple: 12 } }, by = (use?: 'growth' | 'multiple') => Object.keys(warned({ ...burns, terminal: { ...burns.terminal, use } }));
    expect(by('growth')).toEqual(expect.arrayContaining(['last-flow', 'growth-above-economy', 'still-growing-fast']));
    for (const id of ['last-flow', 'growth-above-economy', 'still-growing-fast']) { expect(by('multiple')).not.toContain(id); expect(by()).toContain(id); }
    const loss: DcfInput = { forecast: [10, 12], rate: 0.1, terminal: { growth: 0.02, multiple: 8, metric: -5 } };
    expect(Object.keys(warned({ ...loss, terminal: { ...loss.terminal, use: 'growth' } }))).not.toContain('multiple-of-a-loss');
    expect(Object.keys(warned(loss))).toContain('multiple-of-a-loss');
    // 14x EBITDA of 250 stands for growth of 5.5% a year forever: 3,500 = 150 * (1 + g) / (10% - g).
    const high = (use?: 'growth' | 'multiple') => Object.keys(warned({ forecast: { ...grows, growth: [0] }, rate: 0.1, terminal: { growth: 0.03, multiple: 14, use } }));
    expect(high('multiple')).toContain('multiple-means-growth'); expect(high('growth')).not.toContain('multiple-means-growth');
  });
  it('do not ask for a profit where revenue is multiplied', () => {
    expect(warned({ forecast: [-20], rate: 0.1, terminal: { multiple: 8, metric: 0, of: 'revenue' } })['multiple-of-a-loss']).toBe('The last year’s revenue is $0m, so there is nothing to multiply. Forecast further out, until there are sales.');
  });
});

describe('a football field where ranges tie', () => {
  const row = (label: string, low: number, high: number, weight = 1): Method => ({ label, low, high, weight }), five = [row('A', 100, 100), row('B', 0, 10), row('C', 5, 40), row('D', 60, 90), row('E', 85, 90)];
  it('names all of them', () => {
    const f = footballField(five);
    expect([f.overlap, ...f.rivals].map((o) => [o!.low, o!.high, o!.by])).toEqual([[5, 10, ['B', 'C']], [85, 90, ['D', 'E']]]);
    expect(f.say).toBe('B and C overlap from $5.00 to $10.00, and D and E overlap from $85.00 to $90.00. Both have the same backing, so find out which one is right before you start from either. The range for A reaches neither.');
    // (100 + 5 + 22.5 + 75 + 87.5) / 5 = 58, which is in neither.
    expect(f.point).toBe(58);
    expect(at(f, 'Weighted answer')).toContain('The answer lands outside the ranges where methods overlap, so expect to be asked about it.');
    // The order of the rows decides nothing but which one is named first.
    expect(footballField([...five].reverse()).say).toBe('E and D overlap from $85.00 to $90.00, and C and B overlap from $5.00 to $10.00. Both have the same backing, so find out which one is right before you start from either. The range for A reaches neither.');
    const three = footballField([row('A', 0, 10), row('B', 10, 20), row('C', 30, 40), row('D', 35, 45), row('E', 60, 70), row('F', 65, 80)]);
    expect(three.say).toBe('C and D overlap from $35.00 to $40.00, E and F overlap from $65.00 to $70.00, and A and B meet at $10.00. All 3 have the same backing, so find out which one is right before you start from any of them.');
  });
  it('starts from the one with more behind it', () => {
    const f = footballField([...five.slice(0, 3), row('D', 60, 90, 2), row('E', 85, 90)]);
    expect(f.rivals).toEqual([]);
    expect(f.say).toBe('D and E overlap from $85.00 to $90.00, so start there. Find out why the ranges for A, B, and C are somewhere else.');
    // (100 + 5 + 22.5 + 2 * 75 + 87.5) / 6 = 60.83
    expect(at(f, 'Weighted answer')).toContain('The answer lands below the range where the methods overlap');
    expect(at(footballField([row('A', 30, 40), row('B', 35, 45)]), 'Weighted answer')).not.toContain('lands');
  });
});

describe('a group of peers', () => {
  const group = (...xs: number[]) => xs.map((x, i): M.Peer => ({ name: 'ABCDEFGH'[i], ev: x * 100, equity: x * 100, metrics: { ebitda: 100 } })), say = (kind: M.PeerKind, ...xs: number[]) => M.compsTable(group(...xs), ['ebitda'], kind).columns[0].say;
  it('counts how many share the number that pulls the mean', () => {
    expect(say('companies', 9, 8, 8, 8, 9)).toBe('Use the median, 8x. The mean is 8.4x, because 2 companies at 9x pull it up.');
    expect(say('deals', 7, 8, 8, 8, 7)).toBe('Use the median, 8x. The mean is 7.6x, because 2 deals at 7x pull it down.');
    expect(say('companies', 8, 9, 10, 14)).toBe('Use the median, 9.5x. The mean is 10.3x, because one high number, 14x, pulls it up.');
  });
  it('does not call an even group a close one', () => {
    // The quarters of 4, 5, 19 and 20 are at 4.75 and 19.25.
    expect(say('deals', 4, 5, 19, 20)).toBe('The median is 12x and the mean is 12x. They are close, but the middle half of the deals runs from 4.75x to 19.3x. With numbers that far apart, look for the deals that are most like yours.');
    expect(say('companies', 8, 9, 11, 12)).toBe('The median is 10x and the mean is 10x. They are close, so either one describes the group.');
  });
  const odd = (id: M.RatioId, alder: Partial<M.Peer>, rest: Partial<M.Peer>, values: [number, number, number, number]) => M.compsTable(['Alder', 'Birch', 'Cedar', 'Dune'].map((name, i): M.Peer => ({ metrics: {}, ...(i ? rest : alder), name, ev: values[i], equity: values[i] })), [id]).columns[0].notes[0].say;
  it('does not blame the books of a company that earns more on them', () => {
    const books = (netIncome: number) => odd('bookEquity', { metrics: { bookEquity: 400, revenue: 500, netIncome } }, { metrics: { bookEquity: 400, revenue: 2000, netIncome: 40 } }, [300, 900, 1000, 1000]);
    expect(books(60)).toContain('It makes 15% a year on its book equity, and the others make 10%, so look for another reason, such as a lawsuit hanging over it or slower growth.');
    expect(books(36)).toContain('Its book equity is 80% of revenue, and for the others that is 20%. That much money behind each dollar of sales tends to earn less, so investors pay less for each dollar of it.');
    // A margin that points the other way is no reason either: 20% kept against 10%, and a lower price.
    expect(odd('revenue', { metrics: { revenue: 500, ebitda: 100 } }, { metrics: { revenue: 500, ebitda: 50 } }, [200, 900, 1000, 1000])).toContain('It keeps 20% of its revenue as EBITDA, and the others keep 10%, so look for another reason, such as a lawsuit hanging over it or slower growth.');
  });
  it('names growth beside another reason that is too small', () => {
    const pe = (growth: number, pace: number) => odd('netIncome', { growth, metrics: { netIncome: 100, revenue: 500 } }, { growth: pace, metrics: { netIncome: 100, revenue: 1000 } }, [300, 1500, 1600, 1700]);
    expect(pe(-0.1, 0.1)).toContain('Its net income is 20% of revenue, and for the others that is 10%. That explains only part of the gap. The rest may be growth, because its revenue shrinks 10% a year and that of the others grows 10%.');
    expect(pe(0, 0.1)).toContain('because its revenue stays level and that of the others grows 10% a year.');
    expect(pe(-0.1, 0)).toContain('because its revenue shrinks 10% a year and that of the others stays level.');
    expect(pe(0.1, 0.1)).toContain('That explains only part of the gap, so look for more, such as a lawsuit hanging over it.');
  });
});

describe('the prices around an offer', () => {
  const say = (offer: number, day: number, week: number, month: number) => M.dealPremiums({ offer, day, week, month }).say;
  it('are only generous above the usual range', () => {
    expect(say(121, 100, 103, 106)).toBe('The stock fell 5.7% in the month before the news, so the one-day premium of 21% is measured from a low price. Against the price a month earlier it is 14.2%.');
    expect(say(145, 100, 103, 106)).toBe('The stock fell 5.7% in the month before the news. The one-day premium of 45% looks generous, and against the price a month earlier it is 36.8%.');
    expect(say(49.99, 50, 50, 50)).toBe('The offer is a little below the last price before the news. Owners rarely accept that unless the company is in trouble or the price had already jumped on rumors of a deal.');
  });
  it('measure the way up and the way down alike', () => {
    expect(say(120, 95.1, 95.1, 100)).toMatch(/^The stock hardly moved/);
    expect(say(120, 94.9, 94.9, 100)).toMatch(/^The stock fell 5\.1%/);
    expect(say(120, 95, 95, 100)).toMatch(/^The stock hardly moved/);
    // Prices are only listed when the one in the middle stands out.
    expect(many('three prices', 3000, (rng) => {
      const [day, week, month] = [0, 1, 2].map(() => rng.step(40, 48, 0.05)), s = say(60, day, week, month);
      return /went from/.test(s) && !(week > Math.max(day, month) || week < Math.min(day, month)) ? [`${month}, ${week}, ${day}: ${s}`] : [];
    })).toEqual([]);
  });
});

describe('what drives a multiple', () => {
  const side = (name: string, growth: number, returns: number, rate = 0.1): M.Profile => ({ name, growth, returns, rate, da: 0.1 }), then = { growth: 0.02, returns: 0.1 };
  it('names a year as a year, and growth of nothing as none', () => {
    const why = (years: number, a: number, b: number) => M.compareMultiples(side('Alder', a, 0.2), side('Birch', b, 0.2), { years, then }).reasons[0].why;
    expect(why(1, 0.1, 0.03)).toBe('Alder grows 10% over the next year, and Birch grows 3%.');
    expect(why(10, 0, 0.03)).toBe('Alder stays level over the next 10 years, and Birch grows 3%.');
    expect(why(10, 0.1, 0)).toBe('Alder grows 10% a year over the next 10 years, and Birch stays level.');
  });
  it('leaves out a difference that moves nothing', () => {
    // Neither one grows, so nothing goes back in, whatever new money earns.
    const r = M.compareMultiples({ ...side('Alder', 0, 0.4, 0.08), da: 0 }, { ...side('Birch', 0, 0.05, 0.12), da: 0 }, { years: 10, then });
    expect(r.reasons.map((x) => x.driver)).toEqual(['rate']);
    expect(near(r.reasons[0].change, r.high - r.low)).toBe(true);
  });
  it('has nothing left when growth takes all of the profit', () => {
    const pe = M.drivePe({ growth: 0.05, roe: 0.05, costOfEquity: 0.12 });
    expect([pe.payout, pe.pe, at(pe, 'Paid out')]).toEqual([0, 0, 'To grow 5% on a return on equity of 5%, the company has to keep all of its profit, so nothing is paid out.']);
    const slow = M.twoStage({ first: { growth: 0.2, returns: 0.2 }, years: 30, then: { growth: -0.02, returns: 0.1 }, rate: 0.06 });
    expect([slow.steps[0].value, slow.steps[0].say]).toEqual([0, 'For 30 years profit grows 20% a year, and all of it goes back in to pay for that. Nothing is left, so these years add nothing.']);
  });
  it('takes a little off for the very largest companies', () => {
    const r = capm({ riskFree: 0.04, beta: 0.8, premium: 0.06, size: -0.01 });
    expect(r.value).toBeCloseTo(0.078, 12);
    expect([at(r, 'Cost of equity'), r.steps[1].math]).toEqual(['Add it to the risk-free rate, and take off 1% because the very largest companies have earned a little less than their betas suggest.', '4% + 4.8% - 1% = 7.8%']);
  });
});

it('a value by growth and one by multiple still come from the same cash', () => {
  const i: DcfInput = { forecast: [100, 104], rate: 0.1, terminal: { growth: 0.04, multiple: 9, metric: 180 } }, both = valueDcf(i);
  // 104 * 1.04 / 6% = 1,802.67, and 9 * 180 = 1,620.
  expect([both.byGrowth!.value, both.byMultiple!.value].map((x) => Math.round(x * 100) / 100)).toEqual([1802.67, 1620]);
  expect(both.ev).toBeCloseTo((both.byGrowth!.ev + both.byMultiple!.ev) / 2, 9);
});

describe('industries', () => {
  // Two years at $10m each cost 10 / 1.1 + 10 / 1.21 = $17.355m today. Half of $20m three years out is 10 / 1.331 = $7.513m. That is -$9.842m, and nobody has to run the trial.
  const trial = (profit: number): Drug => ({ name: 'Drug A', stages: [{ name: 'Trial', years: 2, cost: 20, chance: 0.5 }], profits: [profit] });
  it('stops a drug that costs more than it can bring in', () => {
    expect(drugValue(trial(20), 0.1).value).toBeCloseTo(10 / 1.331 - 10 / 1.1 - 10 / 1.21, 9); expect(at(drugValue(trial(20), 0.1), 'Value of Drug A')).toMatch(/ As things are, going on costs more than it can be expected to bring in, so the company would stop\.$/);
    const p = pipeline({ drugs: [trial(20)], rate: 0.1, claims: { cash: 10, debt: 3 }, stack: { basicShares: 10 } }); expect([p.ev, p.equity]).toEqual([0, 7]); expect(p.price).toBeCloseTo(0.7, 9);
    expect(at(p, 'Drug A')).toBe('Going on with it would lose $9.8m, so the company would stop, and it counts for nothing.'); expect(at(p, 'The pipeline')).toBe('It has only this one.');
    // An approved one that loses $11m next year: -$10m today, next to one that brings $110m.
    const two = pipeline({ drugs: [{ name: 'Old', stages: [], profits: [-11] }, { name: 'New', stages: [], profits: [110] }], rate: 0.1 }); expect(two.ev).toBeCloseTo(100, 9); expect(two.steps.find((s) => s.label === 'The pipeline')!.math).toBe('$0m + $100m = $100m'); expect(at(drugValue({ name: 'Old', stages: [], profits: [-11] }, 0.1), 'Value of Old')).toMatch(/ It loses money, so the company would stop selling it\.$/);
  });
  it('does not keep a head office for less than it costs', () => {
    // Half of $200m is 100 / 1.331 = $75.131m, less 17.355 is $57.776m, and head office costs $100m. The $20m of cash is still there, $2.00 for each of 10m shares.
    const p = pipeline({ drugs: [trial(200)], rate: 0.1, overhead: 100, claims: { cash: 20 }, stack: { basicShares: 10 } }); expect(p.price).toBeCloseTo(2, 9);
    expect(at(p, 'The pipeline')).toBe('Head office will cost $100m, and the drugs are worth only $57.8m. The company does better to stop and hand out what it has, so this counts for nothing.');
    // 57.776 - 30 = 27.776 is above zero, so it stays.
    expect(pipeline({ drugs: [trial(200)], rate: 0.1, overhead: 30 }).ev).toBeCloseTo(27.7761, 4);
  });
  it('speaks of cash only where some of the value is left', () => {
    const say = (debt: number) => at(pipeline({ drugs: [trial(200)], rate: 0.1, claims: { debt, cash: 50 } }), 'Equity value'); expect(say(0)).toMatch(/ cash is often a large part of the value\.$/);
    // 57.776 + 50 - 200 = -92.224.
    expect(say(200)).toBe('Take off what is owed to everyone who is paid before shareholders, and add the cash. That is below zero, so the shares are worth nothing, and those ahead of them are $92.2m short.');
  });
  it('sees a tie as a tie', () => {
    // 7 / 7% = $100m. A computer finds a hair less.
    const say = (debt: number, cash = 0) => at(propertyNav({ properties: [{ name: 'Offices', noi: 7, capRate: 0.07 }], claims: { debt, cash } }), 'Net asset value'); expect(say(100)).toBe('Take off what is owed to everyone who is paid before shareholders. Nothing is left.'); expect(say(120, 20)).toMatch(/ Nothing is left\.$/); expect(say(101)).toMatch(/ More is owed than the buildings are worth\.$/); expect(say(99)).toMatch(/shareholders\.$/);
  });
  it('does not call a loss earnings', () => {
    // 800 - 50 - 100 = $650m, 800 - 100 = $700m, and 800 + 50 - 100 = $750m.
    const say = (netIncome: number) => at(bankDividends({ capital: 800, years: [{ netIncome, assets: 1000 }, { netIncome: 100, assets: 1000 }], target: 0.1, costOfEquity: 0.1, growth: 0.02 }), 'Dividends in the forecast').split('Discount what it pays out at 10%. ')[1];
    expect([-50, 0, 50].map(say)).toEqual(['In year 1 it loses money and can still pay out $650m, because it starts with more capital than it needs.', 'In year 1 it earns nothing and can still pay out $700m, because it starts with more capital than it needs.', 'In year 1 that is more than it earns, because it starts with more capital than it needs.']);
  });
});
