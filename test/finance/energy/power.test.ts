/** Utilities, gas plants, wind and solar: the interview questions on paper, and what has to hold. */
import { describe, expect, it } from 'vitest';
import { text } from '~/core/rich';
import * as W from '~/finance/energy/power';
import { utilityYear } from '~/finance/sectors';
import { broken, complaint, many, near } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

const utility: W.RateCase = { rateBase: 10_000, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, operating: 1500, depreciation: 400 };
describe('a utility by hand', () => {
  it('energy.power-01: what customers pay', () => {
    const r = W.revenueRequirement({ ...utility, sales: 25 });
    hand('profit', r.profit, 500); // 10,000 * 50% * 10%
    hand('interest', r.interest, 250); // 5,000 * 5%
    hand('tax', r.incomeTax, 166.6667, 0.0001); // 500 / 0.75 - 500
    hand('all of it', r.total, 2816.6667, 0.0001); // 1,500 + 400 + 250 + 500 + 166.67
    hand('blended return', r.blended, 0.075); // half at 10% and half at 5%
    hand('cents', r.cents, 11.2667, 0.0001); // 2,816.67 / 25 = $112.67 for each MWh
    wellWritten(r.steps);
  });
  it('agrees with utilityYear, whatever goes in', () => {
    expect(many('utility', 50, (rng) => { const u = { rateBase: rng.float(500, 30_000), equityShare: rng.float(0.3, 0.7), allowedReturn: rng.float(0.07, 0.12), debtCost: rng.float(0.03, 0.08), operating: rng.float(100, 5000), depreciation: rng.float(10, 900), tax: rng.float(0, 0.35) }, a = W.revenueRequirement(u), b = utilityYear({ ...u, capex: 1000 }); return [...(near(a.total, b.revenue) ? [] : ['revenue']), ...(near(a.profit, b.netIncome) ? [] : ['profit'])]; })).toEqual([]);
  });
  it('energy.power-01: a $1bn line that runs for two years before rates go up', () => {
    const l = W.regulatoryLag({ ...utility, spent: 1000, life: 40, months: 24 });
    hand('allowed', l.allowed, 550); // 11,000 * 50% * 10%
    hand('earned', l.earned, 462.5); // 500 - (25 + 25) * 0.75
    hand('return', l.return, 0.0840909, 1e-6); // 462.5 / 5,500
    hand('missed', l.missed, 175); // 87.5 * 2
    wellWritten(l.steps); wellWritten(W.regulatoryLag({ ...utility, spent: 500, life: 30, months: 12 }).steps);
    hand('no waiting', W.regulatoryLag({ ...utility, spent: 1000, life: 40, months: 0 }).missed, 0);
  });
});

describe('a gas plant by hand', () => {
  it('energy.power-02: two plants at two prices of power', () => {
    const at = (power: number, heatRate: number) => W.sparkSpread({ power, gas: 3, heatRate });
    hand('new plant at $40', at(40, 7).spread, 19); // 40 - 21
    hand('old plant at $40', at(40, 10).spread, 10); // 40 - 30
    hand('new plant at $25', at(25, 7).spread, 4);
    expect([at(25, 7).runs, at(25, 10).runs]).toEqual([true, false]);
    hand('heat rate at which it breaks even', at(42, 7).market, 14);
    wellWritten([...at(40, 7).steps, ...at(25, 10).steps, ...W.sparkSpread({ power: 24, gas: 3, heatRate: 7, variable: 4 }).steps, ...W.sparkSpread({ power: 40, gas: 3, heatRate: 7, variable: 4 }).steps]);
  });
  it('energy.power-02: gas doubles and the good plant earns more', () => {
    hand('at $3', W.marginalPrice({ gas: 3, setter: 10, own: 7 }).spread, 9); // 30 - 21
    hand('at $6', W.marginalPrice({ gas: 6, setter: 10, own: 7 }).spread, 18); // 60 - 42
    wellWritten([...W.marginalPrice({ gas: 6, setter: 10, own: 7 }).steps, ...W.marginalPrice({ gas: 6, setter: 7, own: 7 }).steps]);
  });
  it('energy.power-02: 500 megawatts for 60% of the year', () => {
    const y = W.plantYear({ plant: { capacity: 500, heatRate: 7 }, gas: 3, blocks: [{ name: 'On', hours: 5256, power: 40 }, { name: 'Off', hours: 3504, power: 15 }], ready: 100, fixed: 25 });
    hand('output', y.output, 2.628, 1e-12); // 500 * 8,760 * 60%
    hand('capacity factor', y.factor, 0.6, 1e-12);
    hand('from running', y.margin, 49.932, 1e-9); // 2.628 * 19
    hand('for being ready', y.capacityPaid, 18.25, 1e-12); // 500 * 100 * 365
    hand('EBITDA', y.ebitda, 43.182, 1e-9);
    wellWritten(y.steps);
  });
  it('a few terrible days can matter more than thousands of hours', () => {
    const y = W.plantYear({ plant: W.EXAMPLE_PLANT, gas: 3, blocks: W.EXAMPLE_YEAR });
    // 60 hours at 900 - 21 - 2 = 877 on 500 MW is 26.31. The 4,000 ordinary hours at 34 - 23 = 11 are 22.
    hand('60 hours', y.rows[3].made, 26.31, 1e-9);
    hand('4,000 hours', y.rows[1].made, 22, 1e-9);
    expect(y.rows[0].made).toBe(0);
    wellWritten(y.steps);
  });
});

describe('wind and solar by hand', () => {
  it('energy.power-03: 100 megawatts of solar at $35', () => {
    const p = W.renewable({ capacity: 100, factor: 0.25, price: 35, running: 1.5, cost: 110, years: 25, loan: { rate: 0.06, years: 15, coverage: 1.3 } });
    hand('power', p.output, 0.219, 1e-12); // 100 * 8,760 * 25%
    hand('sales', p.rows[0].sales, 7.665, 1e-12);
    hand('cash', p.rows[0].cash, 6.165, 1e-12);
    hand('debt payment', p.rows[0].payment, 4.7423, 0.0001); // 6.165 / 1.3
    hand('loan', p.debt, 46.058, 0.002); // 4.7423 * 9.71225
    hand('left to pay', p.equity, 63.942, 0.002);
    hand('to the owners once the loan is gone', p.rows[15].owner, 6.165, 1e-12);
    wellWritten(p.steps);
  });
  it('the cost of each MWh over its life', () => {
    const l = W.levelizedCost({ cost: 110, running: 1.5, output: 0.219, rate: 0.08, years: 25 });
    hand('each year', l.perYear, 10.30466, 0.0001); // 110 * 0.0936788
    hand('each MWh', l.cost, 53.9026, 0.0005); // 11.80466 / 0.219
    hand('with fuel', W.levelizedCost({ cost: 110, running: 1.5, output: 0.219, rate: 0.08, years: 25, fuel: 21 }).cost, 74.9026, 0.0005);
    wellWritten([...l.steps, ...W.levelizedCost({ cost: 600, running: 12, output: 2.6, rate: 0.09, years: 30, fuel: 21 }).steps]);
  });
  it('the return with a loan and without one, on two years of paper', () => {
    // 0.438m MWh at $50 less 1.9 is 20 a year on a cost of 35. With x = 1 / (1 + r), x + x^2 = 1.75, so x = 0.9142136.
    const p = W.renewable({ capacity: 100, factor: 0.5, price: 50, running: 1.9, cost: 35, years: 2, loan: { rate: 0.1, years: 2, coverage: 2 } });
    hand('without', p.irr, 0.0938363, 1e-6);
    // The loan is 10 / 1.1 + 10 / 1.21 = 17.35537, so owners pay 17.64463 for 10 a year: x + x^2 = 1.764463, x = 0.9193165.
    hand('loan', p.debt, 17.35537, 1e-5);
    hand('with', p.levered, 0.0877646, 1e-5);
    expect(text(p.steps.at(-1)!.say)).toContain('lowers the return');
    wellWritten(p.steps);
  });
  it('panels that fade and a price that rises', () => {
    // 0.438m MWh at $50. A year later it is 2% less power at 3% more money: 21.9 * 0.98 * 1.03 = 22.10586.
    const p = W.renewable({ capacity: 100, factor: 0.5, price: 50, rises: 0.03, fades: 0.02, running: 1.9, cost: 100, years: 10 });
    hand('year 1', p.rows[0].sales, 21.9, 1e-12);
    hand('year 2', p.rows[1].sales, 22.10586, 1e-9);
    hand('power in year 3', p.rows[2].output, 0.438 * 0.9604, 1e-12);
  });
  it('energy.power-04: one point on the rate, on twenty years and on five', () => {
    const long = W.contractValue({ cash: 10, years: 20, rate: 0.07, to: 0.08 }), short = W.contractValue({ cash: 10, years: 5, rate: 0.07, to: 0.08 });
    hand('at 7%', long.before, 105.9401, 0.0001); // 10 * 10.59401
    hand('at 8%', long.after, 98.1815, 0.0001); // 10 * 9.81815
    hand('change', long.change, -0.0732, 0.0001);
    hand('five years at 7%', short.before, 41.002, 0.0001); // 10 * 4.1002
    hand('five years at 8%', short.after, 39.9271, 0.0001);
    hand('change over five years', short.change, -0.0262, 0.0001);
    wellWritten([...long.steps, ...short.steps, ...W.contractValue({ cash: 10, years: 20, rate: 0.08, to: 0.07 }).steps]);
  });
  it('credits: so much for each MWh, or a share of the cost', () => {
    const base: W.Renewable = { capacity: 100, factor: 0.5, price: 50, running: 1.9, cost: 35, years: 4 }, made = W.renewable({ ...base, credit: { kind: 'production', perMwh: 10, years: 3 } }), built = W.renewable({ ...base, credit: { kind: 'investment', share: 0.3 } });
    hand('production credit', made.rows[0].credit, 4.38, 1e-12); // 0.438 * 10
    expect(made.rows.map((r) => r.credit > 0)).toEqual([true, true, true, false]);
    hand('investment credit', built.equity, 24.5, 1e-12); // 35 * 0.7
    expect(made.irr!).toBeGreaterThan(W.renewable(base).irr!);
    expect(text(made.steps.map((s) => text(s.say)).join(' '))).toContain('depends on current law');
    wellWritten([...made.steps, ...built.steps]);
  });
});

describe('what always holds', () => {
  it('selling at the levelized cost earns exactly that rate, and the loan is covered as promised', () => {
    expect(many('projects', 40, (rng) => {
      const capacity = rng.float(20, 400), factor = rng.float(0.15, 0.5), cost = capacity * rng.float(0.8, 2), running = cost * rng.float(0.005, 0.03), years = rng.int(10, 30), rate = rng.float(0.04, 0.12), price = W.levelizedCost({ cost, running, output: W.outputOf(capacity, factor), rate, years }).cost, p = W.renewable({ capacity, factor, price, running, cost, years, loan: { rate: 0.05, years: Math.min(years, 12), coverage: 1.4 } }), out = broken({ ...p, steps: 0, table: 0 });
      if (p.irr === null || !near(p.irr, rate, 1e-6)) out.push(`return ${p.irr} against ${rate}`);
      if (!near(p.rows[0].cash / p.rows[0].payment, 1.4)) out.push('coverage');
      if (rate > 0.05 && p.levered !== null && p.levered < p.irr! - 1e-9) out.push('borrowing below the return lifts it');
      return out;
    })).toEqual([]);
  });
  it('a plant never loses by running, and dearer power never hurts', () => {
    expect(many('plants', 60, (rng) => { const plant = { capacity: rng.float(100, 900), heatRate: rng.float(6, 11), variable: rng.float(0, 5) }, gas = rng.float(1, 9), blocks = [{ name: 'A', hours: rng.float(100, 4000), power: rng.float(-10, 60) }, { name: 'B', hours: rng.float(100, 4000), power: rng.float(20, 400) }], y = W.plantYear({ plant, gas, blocks }), up = W.plantYear({ plant, gas, blocks: blocks.map((b) => ({ ...b, power: b.power + 5 })) }); return [...(y.rows.some((r) => r.made < 0) ? ['loss'] : []), ...(up.margin < y.margin - 1e-9 ? ['dearer power'] : []), ...broken({ ...y, steps: 0, table: 0 })]; })).toEqual([]);
  });
  it('the example project works on its numbers', () => { const p = W.renewable(W.EXAMPLE_PROJECT); expect(p.equity).toBeGreaterThan(0); expect(p.irr!).toBeGreaterThan(0.06); expect(p.levered!).toBeGreaterThan(p.irr!); expect(p.levered!).toBeLessThan(0.16); wellWritten(p.steps); if (p.table.type !== 'table') throw new Error('a table'); expect(p.table.totals!.map((i) => (p.table.type === 'table' ? p.table.rows[i as number][0] : ''))).toEqual(['Cash', 'To the owners']); });
  it('inputs that make no sense get a sentence', () => { for (const f of [() => W.revenueRequirement({ ...utility, rateBase: 0 }), () => W.sparkSpread({ power: 1, gas: 1, heatRate: 0 }), () => W.plantYear({ plant: W.EXAMPLE_PLANT, gas: 3, blocks: [{ name: 'A', hours: 9000, power: 1 }] }), () => W.renewable({ capacity: 1, factor: 2, price: 1, running: 0, cost: 1, years: 1 }), () => W.renewable({ capacity: 100, factor: 0.2, price: 1, running: 5, cost: 1, years: 1 }), () => W.renewable({ capacity: 100, factor: 0.25, price: 35, running: 1, cost: 100, years: 10, loan: { rate: 0.05, years: 12, coverage: 1.3 } }), () => W.debtFor({ cash: 1, coverage: 0, rate: 0, years: 1 })]) expect(complaint(f)).not.toBe(''); });
});
