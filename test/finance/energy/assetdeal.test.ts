/** Deals for wells and land: closing day, one price looked at five ways, and a DrillCo worked out year by year on paper. */
import { describe, expect, it } from 'vitest';
import { sum } from '~/core/num';
import * as D from '~/finance/energy/assetdeal';
import { AREAS, EXAMPLE_PRICES, runWell } from '~/finance/energy/well';
import { npv } from '~/finance/tvm';
import { broken, complaint, many, near } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

describe('by hand', () => {
  it('energy.finance-02: three months between the dates and one new well', () => {
    const c = D.closing({ price: 500, collected: [10, 10, 10], spent: 8 });
    hand('collected', c.collected, 30);
    hand('at closing', c.adjusted, 478); // 500 - 30 + 8
    const full = D.closing({ price: 500, collected: [12, 11, 10.5, 10], spent: 8, title: 15, deposit: 50 });
    hand('with a title problem', full.adjusted, 449.5); // 500 - 43.5 + 8 - 15
    hand('less the deposit', full.due, 399.5);
    wellWritten([...c.steps, ...full.steps, ...D.closing({ price: 100, collected: [] }).steps, ...D.closing({ price: 100, collected: [3] }).steps]);
    for (const x of [c, full]) { const t = x.table; if (t.type !== 'table') throw new Error('a table'); expect(t.rows[t.totals![0] as number][0]).toBe('Price at closing'); if (t.totals![1]) expect(t.rows[t.totals![1] as number][0]).toBe('Paid on the day'); }
  });
  it('energy.finance-03: one price, every way', () => {
    const x = D.crossCheck({ price: 900, production: 10_000, perFlowing: 40_000, acres: 20_000, locations: 200, cash: 150, flowingValue: 420, proved: 75 }), of = (label: string) => x.rows.find((r) => r.label === label)!.value;
    hand('an acre', x.land.perAcre, 25_000);
    hand('a flowing boe', of('Price for each flowing boe a day'), 90_000); // 900,000,000 / 10,000
    hand('cash', of('Price over next year’s cash'), 6);
    hand('a proved boe', of('Price for each proved boe'), 12);
    hand('covered', of('Covered by flowing wells'), 420 / 900, 1e-12);
    wellWritten(x.steps); wellWritten(D.crossCheck({ price: 300, production: 10_000, perFlowing: 25_000, acres: 5000, flowingValue: 320 }).steps);
  });
  it('energy.finance-06: twenty wells, 90% of the cost for 80% of the cash until 15%, with $100m a year', () => {
    const d = D.drillCo({ wells: 20, each: 9, pays: 0.9, before: 0.8, after: 0.1, hurdle: 0.15, cash: [100, 100, 100, 100], perYear: 1 });
    hand('the investor pays', d.investorPays, 162);
    hand('the company pays', d.companyPays, 18, 1e-9);
    hand('owed after year 1', d.rows[0].owed, 106.3, 1e-6); // 162 * 1.15 - 80
    hand('owed after year 2', d.rows[1].owed, 42.245, 1e-6); // 106.3 * 1.15 - 80
    // In year 3 it is owed 48.58175. That takes 60.7272 of cash at 80%, and it gets 10% of the other 39.2728.
    hand('the investor in year 3', d.rows[2].investor, 52.50903, 1e-5);
    hand('the company in year 3', d.rows[2].company, 47.49097, 1e-5);
    hand('the investor in year 4', d.rows[3].investor, 10, 1e-9);
    expect(d.turns).toBe(3);
    hand('alone, at 10%', d.alone, 136.98654, 1e-4); // 100 * 3.1698654 - 180
    hand('its own side, at 10%', d.value, 113.86262, 1e-4); // -18 + 20/1.1 + 20/1.21 + 47.49097/1.331 + 90/1.4641 = -18 + 18.18182 + 16.52893 + 35.68067 + 61.47121
    wellWritten(d.steps);
  });
});

describe('what always holds', () => {
  const real = (scale = 1): number[] => runWell(AREAS[0].well, EXAMPLE_PRICES).months.map((m) => Math.max(0, m.cash) * 20 * scale);
  it('the two sides share all of the cash, and the investor gets at least its return once the wells turn back', () => {
    expect(many('drillco', 40, (rng) => {
      const cash = Array.from({ length: rng.int(5, 60) }, (_, i) => (rng.float(8, 20) * 1) / (1 + i * 0.1)), hurdle = rng.float(0.08, 0.25), d = D.drillCo({ wells: rng.int(5, 20), each: rng.float(4, 12), pays: rng.float(0.5, 1), before: rng.float(0.6, 1), after: rng.float(0, 0.3), hurdle, cash }), out = broken({ a: d.rows, b: d.value, c: d.alone });
      if (d.rows.some((r) => !near(r.investor + r.company, r.cash))) out.push('split');
      const monthly = (1 + hurdle) ** (1 / 12) - 1, until = d.turns ?? d.rows.length, flows = [-d.investorPays, ...d.rows.slice(0, until).map((r) => r.investor)];
      if (d.turns !== null && npv(monthly, flows) < -1e-6) out.push('return');
      if (d.turns === null && !(d.rows.at(-1)!.owed > 0)) out.push('owed');
      if (d.turns !== null && d.investor.irr !== null && d.investor.irr < hurdle - 1e-6) out.push('irr');
      return out;
    })).toEqual([]);
  });
  it('with nothing kept afterwards, the investor earns exactly its return', () => {
    const d = D.drillCo({ wells: 20, each: 9.5, pays: 0.9, before: 0.8, after: 0, hurdle: 0.15, cash: real() });
    expect(d.turns).not.toBeNull();
    expect(d.investor.irr!).toBeCloseTo(0.15, 6);
  });
  it('on a made-up well the company does better on its own money and worse in dollars', () => {
    const d = D.drillCo({ wells: 20, each: 9.5, pays: 0.9, before: 0.8, after: 0.1, hurdle: 0.15, cash: real() });
    expect(d.company.irr!).toBeGreaterThan(0.5);
    expect(d.value).toBeLessThan(d.alone);
    wellWritten(d.steps);
    if (d.table.type !== 'table') throw new Error('a table');
    const [all, a, b] = d.table.rows.map((r) => r.slice(1).map(Number));
    all.forEach((x, i) => expect(a[i] + b[i]).toBeCloseTo(x, 6));
    expect(sum(all.slice(1))).toBeCloseTo(sum(d.rows.map((r) => r.cash)), 6);
  });
  it('discounts monthly cash at a monthly rate that comes to exactly 10% a year', () => {
    const cash = real(), d = D.drillCo({ wells: 20, each: 9.5, pays: 0.9, before: 0.8, after: 0.1, hurdle: 0.15, cash }), monthly = 1.1 ** (1 / 12) - 1;
    expect(d.alone).toBeCloseTo(npv(monthly, [-190, ...cash]), 6);
    expect(d.value).toBeCloseTo(npv(monthly, [-19, ...d.rows.map((r) => r.company)]), 6);
  });
  it('bad wells never turn back, and the working says so', () => { const d = D.drillCo({ wells: 20, each: 9.5, pays: 0.9, before: 0.8, after: 0.1, hurdle: 0.15, cash: real(0.3) }); expect(d.turns).toBeNull(); expect(d.investor.irr ?? 0).toBeLessThan(0.15); wellWritten(d.steps); });
  it('inputs that make no sense get a sentence', () => { for (const f of [() => D.drillCo({ wells: 10, each: 10, pays: 0, before: 0.8, after: 0.15, hurdle: 0.12, cash: [40] }), () => D.crossCheck({ price: 1, production: 0, perFlowing: 0, acres: 1, proved: -1 }), () => D.closing({ price: 0, collected: [] }), () => D.drillCo({ wells: 1, each: 1, pays: 2, before: 0.8, after: 0.1, hurdle: 0.1, cash: [1] }), () => D.drillCo({ wells: 1, each: 1, pays: 0.9, before: 0.1, after: 0.8, hurdle: 0.1, cash: [1] }), () => D.drillCo({ wells: 1, each: 1, pays: 0.9, before: 0.8, after: 0.1, hurdle: 0.1, cash: [] })]) expect(complaint(f)).not.toBe(''); });
});
