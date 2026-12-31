/** Rare cases, where the usual sentence would be wrong: a well that gives the money back and earns too little, a plant that stands still, a tax of nothing. Sums worked out on paper are next to each one. */
import { describe, expect, it } from 'vitest';
import { text } from '~/core/rich';
import * as A from '~/finance/energy/accounting';
import * as D from '~/finance/energy/assetdeal';
import * as C from '~/finance/energy/decline';
import * as R from '~/finance/energy/downstream';
import * as H from '~/finance/energy/hedging';
import * as M from '~/finance/energy/metrics';
import * as P from '~/finance/energy/midstream';
import * as N from '~/finance/energy/nav';
import * as W from '~/finance/energy/power';
import * as L from '~/finance/energy/rbl';
import * as V from '~/finance/energy/reserves';
import * as E from '~/finance/energy/well';
import type { Working } from '~/finance/tvm';
import { hand, wellWritten } from './hand';

/** What one step says, or all of them, and that its math adds up. */
const step = (x: { steps: readonly Working[] }, label: string): Working => { wellWritten(x.steps); const s = x.steps.find((y) => y.label === label); expect(s, `${label} is not in ${x.steps.map((y) => y.label).join(', ')}`).toBeDefined(); return s!; };
const says = (x: { steps: readonly Working[] }, label: string): string => text(step(x, label).say);

describe('one well', () => {
  // A well that makes 1,200 barrels a day for a year: 36,500 a month. At $48 the company keeps $48 * 75% * 95% = $34.20 of each, less $8 to lift it and $100,000 a month.
  const flat: E.Well = { name: 'Flat', oil: { initial: 1200, decline: 0, b: 0 }, working: 1, royalty: 0.25, severance: { oil: 0.05, gas: 0.05 }, running: { monthly: 100_000, oil: 8 }, cost: 10, years: 1 };
  it('gives the money back, but not 10% a year on top', () => {
    const r = E.runWell(flat, { oil: 48, gas: 3 });
    hand('cash in the year', r.cash, 10.27560, 1e-4); // 12 * (36,500 * $26.20 - $100,000) = 12 * $856,300
    hand('worth today', r.npv, -0.23776, 1e-4); // $856,300 * (1 - 1 / 1.1) / (1.1^(1/12) - 1) = $856,300 * 0.0909091 / 0.00797414 = $9.76224m, less $10m
    expect(says(r, 'Net present value')).toBe('Take off the $10m the well costs. It gives the money back, but not 10% a year on top.');
    expect(says(r, 'Barrels over its life')).toBe('The well runs for 1 year and makes 438,000 barrels of oil equivalent. That is where the forecast ends.');
  });
  it('costs more than it brings back, or is worth exactly its cost', () => {
    const loses = E.runWell(flat, { oil: 40, gas: 3 }); hand('cash', loses.cash, 7.779, 1e-6); // 12 * (36,500 * $20.50 - $100,000)
    expect(says(loses, 'Net present value')).toContain('It costs more than it brings back.'); expect(says(loses, 'IRR')).toBe('At this yearly rate, the cash is worth exactly what the well cost.'); expect(says(E.runWell(flat, { oil: 60, gas: 3 }), 'IRR')).toContain('Shale wells give money back early');
    const worth = E.runWell(flat, { oil: 48, gas: 3 }).worth, even = E.runWell({ ...flat, cost: worth }, { oil: 48, gas: 3 });
    expect(says(even, 'Net present value')).toContain('It earns exactly 10% a year and adds nothing.');
    expect(says(even, 'For each dollar spent')).toBe('A dollar put into this well is worth a dollar, and no more.');
  });
  it('is only partly the company’s', () => {
    const half = E.runWell({ ...flat, working: 0.5 }, { oil: 48, gas: 3 });
    hand('its half', half.cash, 5.1378, 1e-4); // half of $10.2756m
    expect(says(half, 'Barrels over its life')).toContain('438,000 barrels of oil equivalent, the partners’ part included.');
    expect(says(half, 'Cash after running costs')).toContain('This is the company’s 50% of what the well brings in over its life.');
    expect(says(E.runWell(flat, { oil: 48, gas: 3 }), 'Cash after running costs')).toContain('This is what the well brings in over its life.');
  });
  it('does not cover what it costs to run', () => expect(says(E.runWell(flat, { oil: 10, gas: 0 }), 'Barrels over its life')).toBe('At these prices the well does not cover what it costs to run, so it is shut from the first day.')); // $10 * 0.7125 = $7.13, and lifting a barrel takes $8
  it('sells liquids and no oil', () => {
    const wet: E.Well = { name: 'Wet', gas: { initial: 10_000, decline: 0.5, b: 0.8 }, processing: { yield: 8, shrink: 0 }, working: 1, royalty: 0.2, severance: { oil: 0.006, gas: 0.03 }, running: { monthly: 7000 }, cost: 4 };
    expect(says(E.breakeven(wet, { oil: 70, gas: 5 }, { of: 'oil' }), 'Breakeven price')).toBe('The well earns 10% a year even if its liquids sell for nothing.');
    expect(says(E.breakeven(wet, { oil: 70, gas: 5 }, { of: 'gas' }), 'Breakeven price')).toMatch(/^Try one flat price after another/);
    expect(() => E.breakeven(wet, { oil: 70, gas: 5, ngl: 20 }, { of: 'oil' })).toThrow(/the price of oil does nothing here/);
  });
});

describe('wells of every age', () => {
  it('all of them have reached their final decline', () => {
    // The decline eases from 100% to 50% after (1 / 0.5 - 1) / (1 * 1) = 1 year. A year after drilling stops the youngest well is a year old.
    const p = C.afterDrillingStops({ curve: { initial: 100, decline: 1, b: 1, terminal: 0.5 }, years: 1, watch: 4 }), said = p.steps.map((s) => text(s.say));
    for (const i of [1, 2, 3]) hand('every year after', p.lost[i], 0.3934693, 1e-6); // 1 - e^-0.5
    expect(said[0]).toContain('The youngest wells lose the most');
    expect(said[1]).toBe('Another 39.35% of what was left is gone. Every well has reached its final decline, so from here they all lose the same share each year.');
    expect(said[2]).toBe('Another 39.35% of what was left is gone.');
  });
  it('some of them have not', () => {
    // From 200% to 50% takes (2 / 0.5 - 1) / 2 = 1.5 years, so in the second year the youngest wells still ease.
    const said = C.afterDrillingStops({ curve: { initial: 100, decline: 2, b: 1, terminal: 0.5 }, years: 1, watch: 3 }).steps.map((s) => text(s.say));
    expect(said[1]).toContain('older wells fall more gently'); expect(said[2]).toContain('Every well has reached its final decline');
  });
});

describe('a DrillCo', () => {
  const base = { wells: 10, each: 10, pays: 0.8, before: 0.8, after: 0, hurdle: 0.1 };
  it('costs the company nothing when the investor earns exactly 10%', () => {
    const r = D.drillCo({ ...base, cash: [60, 60] });
    hand('alone', r.alone, 18.5798, 1e-4); // 60 / 1.00797414 + 60 / 1.00797414^2 = 59.5253 + 59.0544, less 100
    hand('with the investor', r.value, r.alone, 1e-9);
    expect(says(r, 'Value to the company')).toBe('Discounted at 10%, its side is worth $18.6m after the $20m it puts in. Drilling alone would be worth the same, but it would have to find $100m first. The investor earns exactly the 10% used here, so none of the value goes to it.');
  });
  it('costs it something when the investor earns more', () => expect(says(D.drillCo({ ...base, hurdle: 0.15, cash: [60, 60], perYear: 1 }), 'Value to the company')).toContain('and it would have to find $100m first. The difference is the price of someone else’s money.'));
  it('helps it when the investor earns less', () => {
    // 80 / 1.007974 = 79.367, less 180 is -100.6. The company’s fifth is 15.873 less 36.
    const bad = D.drillCo({ wells: 20, each: 9, pays: 0.8, before: 0.8, after: 0.1, hurdle: 0.1, cash: [80] });
    hand('alone', bad.alone, -100.633, 0.001); hand('its fifth', bad.value, -20.127, 0.001);
    expect(says(bad, 'Value to the company')).toContain('Drilling alone would be worth -$100.6m, so the company loses less with the investor in.');
    // The investor pays 90 of the 100 and gets 90 of the 110 a year later, which is its money back and nothing on top. The company gets 20 for its 10.
    const good = D.drillCo({ ...base, pays: 0.9, before: 9 / 11, after: 9 / 11, hurdle: 0.2, cash: [110], perYear: 1 });
    hand('with the investor', good.value, 8.18182, 1e-4); hand('alone', good.alone, 0, 1e-9); // 20 / 1.1 - 10, and 110 / 1.1 - 100
    expect(says(good, 'Value to the company')).toContain('Drilling alone would be worth nothing, so the company is better off with the investor in, who earns less than 10% a year.');
  });
  it('closing day on the effective date', () => {
    const c = D.closing({ price: 500, collected: [], spent: 8 });
    expect(says(c, 'Price at closing')).toBe('Start from the price. Add what the seller had already paid ahead for wells the buyer now owns.');
    expect(JSON.stringify(c.table)).toContain('Paid ahead by the seller'); expect(JSON.stringify(D.closing({ price: 500, collected: [5], spent: 8 }).table)).toContain('Spent by the seller since');
  });
});

describe('power', () => {
  const line = { rateBase: 4000, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, spent: 1000, life: 40 };
  it('rates that go up on the first day', () => {
    const r = W.regulatoryLag({ ...line, months: 0 });
    expect(r.steps.map((s) => s.label)).toEqual(['Missed while it waits']); hand('earned', r.earned, 250); hand('return', r.return, 0.1); hand('missed', r.missed, 0); // (4,000 + 1,000) * 50% * 10%
  });
  it('a contract at the same rate', () => {
    const c = W.contractValue({ cash: 10, years: 20, rate: 0.06, to: 0.06 });
    hand('no change', c.change, 0); hand('worth', c.after, 114.699, 0.001); // 10 * (1 - 1.06^-20) / 6%
    expect(says(c, 'Change')).toBe('The rate did not move, so the contract is worth the same.'); expect(says(c, 'Worth at 6%')).not.toContain('new rate');
  });
  it('a loan that stops at the cost', () => {
    const p = { capacity: 100, factor: 0.3, price: 90, running: 2, cost: 100, years: 30, loan: { rate: 0.05, years: 20, coverage: 1 } }, r = W.renewable(p);
    hand('payment', r.rows[0].payment, 8.02426, 1e-4); hand('cash', r.rows[0].cash, 21.652, 1e-9); // 100 * 5% / (1 - 1.05^-20), and 262,800 * $90 - $2m
    expect(says(r, 'Payment the cash can carry')).toBe('This is the most it could pay if all of the cash went to the lender.');
    expect(says(r, 'What the lender really lends')).toContain('the payment comes down to $8m. The cash covers that 2.7x.'); // 21.652 / 8.024 = 2.698
    expect(says(W.renewable({ ...p, loan: { ...p.loan, coverage: 1.3 } }), 'Payment the cash can carry')).toContain('does not break the loan');
  });
  it('says what it counts', () => {
    const r = W.renewable({ capacity: 100, factor: 0.5, price: 50, running: 2, cost: 40, years: 4 });
    hand('MWh', step(r, 'MWh in a year').value, 438_000); expect(says(r, 'Cash in the first year')).toBe('The contract pays $50.00 for each MWh, and it sells 0.438 million of them. There is no fuel to buy.');
  });
  it('a credit for one year, for some, and for none', () => {
    const p = (years: number) => W.renewable({ capacity: 300, factor: 0.2, price: 60, running: 5, cost: 300, years: 30, credit: { kind: 'production', perMwh: 8, years } });
    expect(says(p(1), 'Production credit in the first year')).toContain('It gets $8.00 of tax credit for each MWh in the first year.'); expect(says(p(10), 'Production credit in the first year')).toContain('for each MWh over the first 10 years.');
    expect(p(0).steps.some((s) => s.label.startsWith('Production credit'))).toBe(false); hand('no credit', p(0).rows[0].credit, 0);
  });
  it('a year with a payment for being ready and with fixed costs', () => {
    const y = (o: { ready?: number; fixed?: number }) => W.plantYear({ plant: { capacity: 500, heatRate: 7 }, gas: 3, blocks: [{ name: 'On', hours: 5000, power: 40 }, { name: 'Off', hours: 3500, power: 20 }], ...o }), both = y({ ready: 100, fixed: 30 });
    hand('EBITDA', both.ebitda, 35.75); // 500 * 5,000 * $19 = $47.5m, plus 500 * $100 * 365 = $18.25m, less $30m
    expect(says(both, 'EBITDA')).toBe('Add the two, and take off the wages and repairs that are there either way.'); expect(says(y({ ready: 100 }), 'EBITDA')).toBe('Add the two.'); expect(says(y({ fixed: 30 }), 'EBITDA')).toBe('Take off the wages and repairs that are there either way.');
  });
  it('why the last year of a loan is the hardest', () => {
    const p = (o: { rises?: number; fades?: number }) => says(W.renewable({ capacity: 100, factor: 0.3, price: 50, running: 2, cost: 100, years: 20, loan: { rate: 0.06, years: 15, coverage: 1.3 }, ...o }), 'Cash in the lowest year of the loan');
    expect(p({ rises: -0.02 })).toBe('The price falls, so of the 15 years the loan runs, year 15 brings in the least. The lender sizes the loan on that year.');
    expect(p({ fades: 0.01 })).toMatch(/^Output fades, so/); expect(p({ rises: -0.02, fades: 0.01 })).toMatch(/^Output fades and the price falls, so/); expect(p({ rises: 0.005, fades: 0.02 })).toMatch(/^Output fades faster than the price rises, so/);
  });
});

describe('net asset value', () => {
  const well: E.Well = { name: 'Paper', oil: { initial: 1000, decline: 0, b: 0 }, working: 1, royalty: 0.3, severance: { oil: 0.05, gas: 0.05 }, running: { monthly: 100_000 }, cost: 10 };
  const company = (areas: Omit<N.DrillArea, 'name' | 'well' | 'keep'>[], base: Partial<N.Base> = {}, price?: number): N.Producer => ({ name: 'Paper', base: { rate: 10_000, mix: { oil: 1, gas: 0, ngl: 0 }, decline: [0.5], taxes: 0.1, perBoe: 10, yearly: 30, ...base }, areas: areas.map((a, i) => ({ name: `Area ${i + 1}`, well, keep: 0.5, ...a })), overhead: { yearly: 5, years: 10 }, debt: 60, cash: 10, shares: 10, price });
  const area = (a: Omit<N.DrillArea, 'name' | 'well' | 'keep'> & { well?: E.Well }, oil: number | number[] = 70): string => says(N.runNav(company([a]), { oil, gas: 3 }), 'Area 1');
  it('wells that start later', () => {
    expect(area({ locations: 180, perYear: 30, begins: 1 })).toMatch(/^180 wells, 30 a year, and the first ones in the second year, so the last is 7 years away\. The first one is worth/); // the wait, and then 180 / 30
    expect(area({ locations: 220, perYear: 20, begins: 2 })).toMatch(/^220 wells, 20 a year, and the first ones in the third year, so the last is 13 years away\./);
    expect(area({ locations: 30, perYear: 10 })).toMatch(/^30 wells, 10 a year, so the last is 3 years away\./);
  });
  it('more rigs than places', () => {
    expect(area({ locations: 10, perYear: 50 })).toMatch(/^10 wells, drilled in the first year\. The first one/); expect(area({ locations: 1, perYear: 50, begins: 1 })).toMatch(/^1 well, drilled in the second year\. The first one/);
    // A well that runs for a year and is drilled at the end of the first sells its oil at $5: 365,000 * $3.325 is $1.2m, and running it takes that much. At the end of the second it sells at $70: 365,000 * $46.55 - $1.2m = $15.8m, for a cost of $10m.
    expect(area({ locations: 10, perYear: 50, well: { ...well, years: 1 } }, [70, 5, 70])).toMatch(/^10 wells, drilled in the second year\. Before that a new well would lose money, so the places wait\./);
  });
  it('flowing wells that never stop', () => {
    const p = company([], { yearly: 0, decline: [0.4] }), r = N.runNav(p, { oil: 90, gas: 5 });
    expect(r.base.rows).toHaveLength(80); expect(says(r, 'Flowing wells')).toMatch(/Discount each year at 10%\. The forecast ends after 80 years\.$/);
    expect(says(N.runNav(company([]), { oil: 70, gas: 3 }), 'Flowing wells')).toMatch(/Discount each year at 10%, until they stop paying after \d+ years\.$/);
  });
  it('a value that is mostly pipes', () => {
    const n = N.navFromParts({ flowing: 100, undrilled: 100, other: [{ name: 'Gathering pipes', value: 800 }], overhead: 0, netDebt: 0, shares: 10 });
    hand('without a new well', n.flowingOnly, 90); expect(says(n, 'For each share')).toBe('Divide by the diluted shares. Without a single new well it would be $90.00, so most of this does not need a new well.'); // (100 + 800) / 10
  });
  it('a gap that would take oil below zero', () => {
    const g = N.closeTheGap({ nav: 30, oil: 70, perDollar: 0.2, undrilled: 20, price: 10 });
    hand('oil', g.oil, -30); expect(says(g, 'Oil price that closes it')).toContain('Oil does not stay below zero for long, so oil alone cannot explain the gap.'); // 70 - 20 / 0.2
  });
  it('a share price that pays for less than one well, for one, and for some', () => {
    const at = (price: number): N.Implied => N.impliedByPrice(company([{ locations: 30, perYear: 10 }], {}, price), { oil: 70, gas: 3 }), n = N.runNav(company([{ locations: 30, perYear: 10 }]), { oil: 70, gas: 3 }), first = n.areas[0].rows[0].present / 10, rest = n.perShare - n.undrilled / 10;
    const less = at(rest + (0.07 * first) / 10), one = at(rest + (1.2 * first) / 10), some = at(rest + (13 * first) / 10);
    hand('part of a well', less.wells, 0.07, 1e-9); expect(says(less, 'Wells the market pays for')).toMatch(/of that, which does not cover the first well\.$/);
    expect(says(one, 'Wells the market pays for')).toMatch(/which covers the first one, or 0\.1 years of drilling\.$/); hand('one of ten in a year', one.years, 0.12, 1e-9);
    // Ten wells in the first year, and the ones after that are worth 1 / 1.1 as much, so 3 more take 3.3 of the next ten.
    hand('some', some.wells, 13.3, 1e-9); expect(says(some, 'Wells the market pays for')).toMatch(/which covers the first 13, or 1\.3 years of drilling\.$/);
  });
  it('places that run out before the year does', () => {
    const all = N.inventory({ locations: 10, perYear: 50, each: 8 }), tail = N.inventory({ locations: 25, perYear: 10, each: 2 }), even = N.inventory({ locations: 20, perYear: 10, each: 2 });
    hand('all in a year', all.value, 72.72727, 1e-4); expect(says(all, 'A year of drilling')).toBe('It drills all 10 wells in the first year, and each adds $8m on the day it is drilled.'); // 80 / 1.1
    expect(says(all, 'Worth today')).toBe('The wait is one year. Discounted at 10%, it is worth 90.9% of the $80m it would be if they could all be drilled today.');
    hand('a short last year', tail.value, 42.22389, 1e-4); // 20 / 1.1 + 20 / 1.21 + 10 / 1.331
    expect(says(tail, 'Worth today')).toMatch(/^That goes on for 2 years, and the last 5 wells follow in the third\. Discounted/); expect(says(N.inventory({ locations: 21, perYear: 10, each: 2 }), 'Worth today')).toMatch(/and the last well follows in the third\./);
    expect(says(even, 'Worth today')).toMatch(/^That goes on for 2 years\. Discounted/); expect(says(N.inventory({ locations: 1, perYear: 10, each: 2 }), 'A year of drilling')).toBe('It drills the only well in the first year, and it adds $2m on the day it is drilled.');
  });
});

describe('refineries, pipes and books', () => {
  it('a refinery that stands still', () => {
    const r = R.refineryYear({ capacity: 200_000, runs: 0, margin: 10, running: 8, fixed: 90 });
    hand('the year', r.year, -90); expect(says(r, 'In a year')).toBe('Multiply by 365 days and take off the costs that are there whether or not it runs. A better crack spread adds nothing until it starts again.'); expect(says(r, 'Barrels run in a day')).toBe('It does not run at all.');
    expect(says(R.refineryYear({ capacity: 200_000, runs: 0.9, margin: 10, running: 8 }), 'In a year')).toContain('would add $65.7m, which is why these earnings swing so much'); // 180,000 * 365
  });
  it('one barrel out of one barrel, and exactly the benchmark', () => {
    // 0.33 + 0.56 + 0.11 is 1, and the computer makes it 1.0000000000000002.
    const g = R.grossMargin({ crude: 70, products: [{ name: 'A', yield: 0.33, price: 90 }, { name: 'B', yield: 0.56, price: 90 }, { name: 'C', yield: 0.11, price: 90 }], benchmark: 20 });
    hand('margin', g.margin, 20, 1e-9); expect(says(g, 'Everything it makes')).not.toContain('More than one barrel'); expect(says(g, 'Share of the benchmark it captures')).toBe('The benchmark crack spread is $20.00. It makes exactly the benchmark.');
  });
  it('no production tax, and no income tax', () => {
    const e = A.priceEffects({ barrels: 10, change: -10, productionTax: 0 }), none = A.priceEffects({ barrels: 10, change: 10, productionTax: 0, tax: 0 });
    hand('net income', e.netIncome, -75); hand('without tax', none.netIncome, 100); // -100 * 75%
    expect(says(e, 'Production tax')).toBe('There is no production tax here. Running costs and depletion stay where they are, because the company pumped the same barrels.'); expect(says(none, 'Net income')).toMatch(/^There is no income tax here\./);
  });
  it('proved barrels, and a dry hole under full cost', () => {
    expect(says(A.depletion({ book: 1000, reserves: 100, produced: 10 }), 'Cost for each barrel')).toBe('Divide the cost still on the books by the proved barrels.');
    expect(says(A.dryHoleEffects(10).full, 'Net income')).toBe('None of it is an expense at once. It comes through bit by bit, as depletion.');
  });
  it('what is paid ahead of the owners', () => {
    const c = P.cashToOwners({ ebitda: 300, interest: 90, upkeep: 40, ahead: 20, paidOut: 200 });
    hand('for the owners', c.distributable, 150); expect(says(c, 'Distributable cash flow')).toMatch(/^Start from EBITDA and take off interest, the spending that keeps the pipes running, and what is paid ahead of the owners\./);
    expect(says(P.cashToOwners({ ebitda: 300, interest: 90, upkeep: 40, paidOut: 100 }), 'Distributable cash flow')).toMatch(/^Start from EBITDA and take off interest and the spending that keeps the pipes running\./);
  });
  it('barrels or mcf', () => {
    expect(says(P.feeLine({ daily: 500_000, fee: 2 }), 'Fees in a year')).toMatch(/^It moves 500,000 barrels a day and charges \$2\.00 for each\./); expect(says(P.feeLine({ daily: 500_000, fee: 2, unit: 'mcf' }), 'Fees in a year')).toMatch(/^It moves 500,000 mcf a day/);
    const p = P.promisedVolume({ promised: 100_000, shipped: 60_000, fee: 0.5, unit: 'mcf' }); hand('paid', p.total, 50_000);
    expect(says(p, 'Fees on what it shipped')).toBe('The customer sent 60,000 mcf a day.'); expect(says(p, 'Paid for what it did not ship')).toMatch(/^It promised 100,000 mcf a day, so it owes the fee on the other 40,000 as well\./);
  });
});

describe('reserves and the loan on them', () => {
  // The company owns a quarter of the oil and pays nothing to get it out, so both the value and a loan on it move with the price.
  const royalty: V.Group[] = [{ category: 'pdp', first: 10, decline: 0.2, keeps: 0.25, perBoe: 0, yearly: 0 }];
  it('a value with no costs in it', () => {
    const m = V.priceMove(royalty, 80, 70); hand('value', m.rows[0].value, -0.125, 1e-12); expect(text(m.say)).toMatch(/falls 12\.5%\. There are no costs here, so the value moves exactly with the price\.$/);
    expect(text(V.priceMove([{ ...royalty[0], perBoe: 5 }], 80, 70).say)).toMatch(/Costs do not move with the price, so value moves more\.$/);
    const r = L.redetermine({ groups: royalty, spring: 80, fall: 60, drawn: 10 }); hand('base', r.change, -0.25, 1e-12); expect(says(r, 'Change in the base')).toContain('There are no costs here, so the base moves exactly with the price.');
  });
  it('how long the money takes', () => expect(says(V.recycleRatio({ netback: 15, finding: 20 }), 'Recycle ratio')).toMatch(/so the company would do better to stop\. The ratio leaves out how long it takes to get the money back\.$/));
  it('barrels that are revised away, and ones that are added', () => {
    const r = V.rollForward({ opening: 100, produced: 10, drilled: 20, bought: 5, sold: 2, revised: -3 });
    hand('closing', r.closing, 110); hand('replaced', r.all, 2.2, 1e-12); // 100 - 10 + 20 + 5 - 3 - 2, and 22 / 10
    expect(says(r, 'Closing reserves')).toBe('Start with the opening barrels. Take off what was produced, sold, and revised away, and add what was drilled and bought.'); expect(says(r, 'Replaced in all')).toMatch(/^Divide everything that was added, less what was revised away, by production\./);
  });
  it('a sale that makes it worse', () => {
    const s = L.sellWells({ price: 50, cut: 80 }); hand('closes', s.closes, -30); hand('widens', step(s, 'Widens the gap by').value, 30);
    expect(says(L.sellWells({ price: 50, cut: 50 }), 'Closes the gap by')).toContain('The sale does not help the loan at all.'); expect(says(L.sellWells({ price: 50, cut: 20 }), 'Closes the gap by')).toMatch(/because those wells are gone\.$/);
  });
  it('a bank that counts less than all of the flowing wells', () => {
    const b = L.borrowingBase({ classes: [{ category: 'pdp', value: 100, keep: 0.9 }] }); hand('base', b.base, 54, 1e-12); // 100 * 90% * 60%
    expect(says(b, 'Borrowing base')).toBe('The bank counts 90% of what the flowing wells are worth at its prices and lends 60% of that, so it is covered even if the wells disappoint.');
    const none = L.borrowingBase({ classes: [{ category: 'pud', value: 100 }] }); hand('nothing flows', none.base, 0); expect(says(none, 'Borrowing base')).toBe('No flowing wells stand behind this loan, so the bank lends nothing.');
    expect(says(L.borrowingBase({ classes: [{ category: 'pdp', value: 100, keep: 1 }] }), 'Borrowing base')).toBe('The bank lends 60% of what the flowing wells are worth at its prices, so it is covered even if the wells disappoint.');
  });
});

describe('one barrel', () => {
  it('a barrel that only pays its way', () => {
    const n = M.netback({ benchmark: 50, royalty: 0.2, tax: 0, running: 40 }); hand('left', n.netback, 0); hand('breakeven', n.breakeven, 50); // 50 * 80% - 40
    expect(says(n, 'Netback')).toBe('Take off the cost of running the well. Each barrel covers that and leaves nothing.');
  });
  it('a buyer who pays more', () => { expect(JSON.stringify(M.netback({ benchmark: 60, discount: -2, royalty: 0.2, tax: 0.05, running: 10 }).table)).toContain('Local premium'); expect(JSON.stringify(M.netback({ benchmark: 60, discount: 2, royalty: 0.2, tax: 0.05, running: 10 }).table)).toContain('Local discount'); });
  it('a year without new wells', () => expect(says(M.standStill({ production: 40_000, decline: 0.4, perFlowing: 20_000 }), 'Production lost in a year')).toBe('After a year without new wells the company makes 16,000 boe a day less.'));
  it('a target with more cash than debt, and one with neither', () => {
    const median = { evEbitdax: 5, evFlowing: 30_000, evProved: 10, priceNav: null, freeCashYield: null, debtEbitdax: null }, target = (netDebt: number) => M.valueAt({ ebitdax: 500, production: 100_000, proved: 300, netDebt, shares: 100, oil: 0.5, decline: 0.3 }, median);
    const cash = target(-100), even = target(0); hand('on EBITDAX', cash.rows[0].perShare, 26); hand('on barrels', cash.rows[1].perShare, 31); hand('on reserves', cash.rows[2].perShare, 31); hand('even', even.rows[0].perShare, 25); // (2,500 + 100) / 100, (3,000 + 100) / 100
    expect(step(cash, 'On EBITDAX').math).toBe('(5 * $500m + $100m) / 100m = $26.00'); expect(says(cash, 'On EBITDAX')).toContain('It has more cash than debt, so add the difference and divide by the shares.');
    expect(step(even, 'On EBITDAX').math).toBe('(5 * $500m) / 100m = $25.00'); expect(says(even, 'On proved reserves')).toContain('It has no net debt, so divide by the shares.'); expect(says(target(100), 'On flowing barrels')).toContain('Take off net debt and divide by the shares.');
  });
  it('a gap to the benchmark that is not there', () => {
    const basis = (gap: number, market: number, local: number) => says(H.settle({ kind: 'basis', gap }, market, local), 'What the hedge pays');
    expect(basis(0.05, 70, 70)).toBe('The local price is the same as the benchmark, and the hedge fixed it at $0.05 above. The other side pays the difference.');
    expect(basis(0, 70, 68)).toBe('The local price is $2.00 below the benchmark, and the hedge fixed the two at the same price. The other side pays the difference.');
    // $62.10 - $64.10 is -$2, and the computer makes it -1.9999999999999929.
    expect(basis(-2, 64.1, 62.1)).toBe('The local price is $2.00 below the benchmark, and the hedge fixed that gap at $2.00 below. Nobody pays anything.');
  });
  it('more hedged than sold, one barrel, and none', () => {
    const r = (volume: number, hedged: number) => says(H.realizedPrice({ volume, hedged, hedge: { kind: 'swap', price: 80 }, market: 90 }), 'Average price');
    hand('average', H.realizedPrice({ volume: 8, hedged: 9, hedge: { kind: 'swap', price: 80 }, market: 90 }).average, 78.75); // (8 * 90 - 9 * 10) / 8
    expect(r(8, 9)).toBe('Divide what came in by the barrels sold. The hedge was for 112.5% of what it sold.'); expect(r(2, 1)).toContain('for 50% of what it sold'); expect(r(2, 0)).toBe('Divide what came in by the barrels sold.');
    expect(says(H.realizedPrice({ volume: 2, hedged: 0, hedge: { kind: 'swap', price: 80 }, market: 90 }), 'Paid by the hedge')).toBe('Nothing was hedged, so nothing is paid.');
  });
});
