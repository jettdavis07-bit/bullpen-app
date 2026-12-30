/** Refining: crack spreads and a refinery's year on paper, and what has to hold. */
import { describe, expect, it } from 'vitest';
import * as R from '~/finance/energy/downstream';
import { broken, complaint, many, near } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

const prices: R.FuelPrices = { crude: 70, gasoline: 2, diesel: 2.5 };
describe('by hand', () => {
  it('energy.basics-06: a 3-2-1 crack spread', () => {
    const c = R.crackSpread(prices);
    hand('gasoline', c.gasolineBarrel, 84); // 42 * 2
    hand('diesel', c.dieselBarrel, 105); // 42 * 2.5
    hand('on three barrels', c.total, 63); // 168 + 105 - 210
    hand('on one', c.spread, 21);
    wellWritten(c.steps);
  });
  it('the other mixes at the same prices', () => {
    const at = (id: string) => R.crackSpread(prices, R.SPREADS.find((s) => s.id === id)!.mix);
    hand('5-3-2', at('5-3-2').spread, 22.4); // (252 + 210 - 350) / 5
    hand('2-1-1', at('2-1-1').spread, 24.5); // (84 + 105 - 140) / 2
    hand('gasoline', at('gasoline').spread, 14);
    hand('diesel', at('diesel').spread, 35);
    for (const s of R.SPREADS) wellWritten(at(s.id).steps, s.id);
    hand('when crude jumps to $95', R.crackSpread({ ...prices, crude: 95 }).spread, -4); // (273 - 285) / 3
    wellWritten(R.crackSpread({ ...prices, crude: 95 }).steps);
  });
  it('energy.basics-06: a refinery that runs 200,000 barrels a day at $8', () => {
    const y = R.refineryYear({ capacity: 200_000, runs: 1, margin: 21, running: 8 });
    hand('left', y.left, 13);
    hand('a day', y.perDay, 2.6, 1e-12);
    hand('a year', y.year, 949, 1e-9); // 2.6 * 365
    hand('a dollar', y.perDollar, 73, 1e-9); // 0.2 * 365
    const part = R.refineryYear({ capacity: 250_000, runs: 0.92, margin: 17, running: 5, fixed: 300 });
    hand('barrels', part.daily, 230_000, 1e-6);
    hand('with fixed costs', part.year, 707.4, 1e-6); // 0.23 * 12 * 365 - 300
    wellWritten([...y.steps, ...part.steps, ...R.refineryYear({ capacity: 100_000, runs: 0.8, margin: 4, running: 6 }).steps]);
  });
  it('what a real refinery keeps of the benchmark', () => {
    const g = R.grossMargin({ crude: 70, discount: 3, products: [{ name: 'Gasoline', yield: 0.5, price: 84 }, { name: 'Diesel', yield: 0.3, price: 105 }, { name: 'Other', yield: 0.25, price: 40 }], benchmark: 21 });
    hand('margin', g.margin, 16.5); // 42 + 31.5 + 10 - 67
    hand('capture', g.capture, 16.5 / 21, 1e-12);
    wellWritten(g.steps);
    if (g.table.type !== 'table') throw new Error('a table');
    expect(g.table.totals!.map((i) => (g.table.type === 'table' ? g.table.rows[i as number][0] : ''))).toEqual(['Everything it makes', 'Gross margin']);
  });
});

describe('what always holds', () => {
  it('a mix is the average of its two cracks, and a dollar on crude is a dollar off the spread', () => {
    expect(many('cracks', 100, (rng) => {
      const p = { crude: rng.float(40, 110), gasoline: rng.float(1.2, 4), diesel: rng.float(1.4, 4.5) }, m = rng.pick(R.SPREADS).mix, c = R.crackSpread(p, m), out = broken({ ...c, steps: 0 });
      if (!near(c.spread, (m[1] * R.crackSpread(p, [1, 1, 0]).spread + m[2] * R.crackSpread(p, [1, 0, 1]).spread) / m[0])) out.push('average');
      if (!near(R.crackSpread({ ...p, crude: p.crude + 1 }, m).spread, c.spread - 1)) out.push('crude');
      const y = { capacity: rng.float(50_000, 400_000), runs: rng.float(0.5, 1), margin: rng.float(5, 30), running: rng.float(3, 9), fixed: rng.float(0, 200) };
      if (!near(R.refineryYear({ ...y, margin: y.margin + 1 }).year - R.refineryYear(y).year, R.refineryYear(y).perDollar, 1e-6)) out.push('a dollar');
      return out;
    })).toEqual([]);
  });
  it('the example refinery keeps less than the benchmark and still makes money', () => { const b = R.crackSpread(R.EXAMPLE_FUEL).spread, g = R.grossMargin({ crude: R.EXAMPLE_FUEL.crude, products: R.EXAMPLE_PRODUCTS, benchmark: b }); expect(g.capture!).toBeGreaterThan(0.6); expect(g.capture!).toBeLessThan(1); wellWritten(g.steps); });
  it('the words are whole sentences', () => { wellWritten(R.MOVERS.flatMap((m) => [m.what, m.why].map((say) => ({ label: m.id, value: 1, unit: 'num' as const, say })))); wellWritten(R.SPREADS.map((s) => ({ label: s.name, value: 1, unit: 'num' as const, say: s.use }))); expect(new Set(R.MOVERS.map((m) => m.id)).size).toBe(R.MOVERS.length); });
  it('inputs that make no sense get a sentence', () => { for (const f of [() => R.crackSpread(prices, [3, 1, 1]), () => R.crackSpread({ ...prices, crude: -1 }), () => R.refineryYear({ capacity: 1, runs: 2, margin: 1, running: 1 }), () => R.grossMargin({ crude: 1, products: [] })]) expect(complaint(f)).not.toBe(''); });
});
