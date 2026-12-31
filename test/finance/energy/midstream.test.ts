/** Pipelines and gas plants: the interview questions on paper, a plant worked from its gallons, and what has to hold. */
import { describe, expect, it } from 'vitest';
import { afterUpkeep } from '~/finance/energy/metrics';
import * as P from '~/finance/energy/midstream';
import { leverageTest } from '~/finance/energy/rbl';
import { broken, complaint, many, near } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

describe('by hand', () => {
  it('energy.midstream-01: 300,000 barrels a day at $2', () => {
    const f = P.feeLine({ daily: 300_000, fee: 2, change: -0.15 });
    hand('fees', f.revenue, 219, 1e-9); // 0.3 * 365 * 2
    hand('15% less volume', f.moved, -32.85, 1e-9);
    wellWritten([...f.steps, ...P.feeLine({ daily: 120_000, fee: 0.8, change: 0.1 }).steps, ...P.feeLine({ daily: 1000, fee: 1 }).steps]);
  });
  it('energy.midstream-02: three contracts and a 30% fall in liquids', () => {
    const v: P.PlantValues = { inlet: 20, gas: 50, liquids: 50, replaced: 40 }, m = P.plantMove(v, { fee: 0.5, keeps: 0.1 }, { liquids: -0.3 });
    hand('fee', m.before.fee, 10); // 20 * 0.50
    hand('proceeds', m.before.proceeds, 10); // 10% * 100
    hand('keep-whole', m.before.keepWhole, 10); // 50 - 40
    hand('fee after', m.after.fee, 10);
    hand('proceeds after', m.after.proceeds, 8.5); // 10% * (50 + 35)
    hand('keep-whole after', m.after.keepWhole, -5); // 35 - 40
    wellWritten([...P.plantMargins(v, { fee: 0.5, keeps: 0.1 }).steps, ...m.steps, ...P.plantMove(v, { fee: 0.5, keeps: 0.1 }, { gas: -0.2, liquids: 0.1 }).steps]);
  });
  it('energy.midstream-02: 100,000 promised and 60,000 sent', () => {
    const p = P.promisedVolume({ promised: 100_000, shipped: 60_000, fee: 1 });
    hand('for the rest', p.shortfall, 40_000);
    hand('in all', p.total, 100_000);
    hand('more than promised', P.promisedVolume({ promised: 100_000, shipped: 120_000, fee: 1 }).total, 120_000);
    wellWritten([...p.steps, ...P.promisedVolume({ promised: 100_000, shipped: 120_000, fee: 1 }).steps]);
  });
  it('gas below zero, where the pipes are full', () => {
    // The same plant as below with gas at -$1: 8m mcf of clean gas cost $8m to get rid of, and the 2m it owes under keep-whole now bring in $2m.
    const v = P.plantValues({ inlet: 10, gallons: 5, shrink: 0.2, gas: -1, liquids: 0.8 }), m = P.plantMargins(v, { fee: 0.5, keeps: 0.1 });
    expect(v).toEqual({ inlet: 10, gas: -8, liquids: 40, replaced: -2 });
    hand('fee', m.margins.fee, 5);
    hand('proceeds', m.margins.proceeds, 3.2, 1e-12); // 10% * (40 - 8)
    hand('keep-whole', m.margins.keepWhole, 42); // 40 + 2
    wellWritten(m.steps);
  });
  it('a plant from its gallons', () => {
    // 10m mcf in, 5 gallons in each at $0.80, 20% shrink, gas at $4: liquids 50m gallons * 0.80 = 40, gas left 8m * 4 = 32, gas to buy back 2m * 4 = 8.
    const v = P.plantValues({ inlet: 10, gallons: 5, shrink: 0.2, gas: 4, liquids: 0.8 });
    hand('liquids', v.liquids, 40);
    hand('gas left', v.gas, 32);
    hand('gas to buy back', v.replaced, 8);
    hand('keep-whole', P.plantMargins(v, { fee: 0.5, keeps: 0.1 }).margins.keepWhole, 32);
  });
  it('energy.midstream-04: is the payout safe', () => {
    const c = P.cashToOwners({ ebitda: 500, interest: 100, upkeep: 50, paidOut: 280, projects: 300, debt: 2000 }), worn = P.cashToOwners({ ebitda: 500, interest: 100, upkeep: 90, paidOut: 280 });
    hand('distributable', c.distributable, 350);
    hand('coverage', c.coverage, 1.25);
    hand('kept', c.retained, 70); // 14% of EBITDA
    hand('to raise', c.toRaise, 230); // 300 - 70
    hand('debt to EBITDA', c.leverage, 4);
    hand('with more upkeep', worn.coverage, 310 / 280, 1e-12); // 1.11x
    expect(c.steps[2].say).toContain('14% of EBITDA');
    const thin = P.cashToOwners({ ebitda: 300, interest: 90, upkeep: 40, ahead: 20, paidOut: 180, projects: 100 });
    hand('not covered', thin.coverage, 150 / 180, 1e-12);
    hand('a payout that is not covered leaves a hole, and the projects come on top', thin.toRaise, 130); // it pays out 180 and has 150, so 30 + 100
    hand('a hole and no projects', P.cashToOwners({ ebitda: 300, interest: 90, upkeep: 40, ahead: 20, paidOut: 180 }).toRaise, 30);
    hand('a large hole', P.cashToOwners({ ebitda: 500, interest: 450, upkeep: 90, paidOut: 200, projects: 90 }).toRaise, 330); // 500 - 450 - 90 is -40, less 200, less 90
    wellWritten([...c.steps, ...worn.steps, ...thin.steps, ...P.cashToOwners({ ebitda: 500, interest: 50, upkeep: 50, paidOut: 200, projects: 100 }).steps]);
  });
  it('energy.midstream-05: by a multiple, by its payout, and a new line', () => {
    const v = P.valuePipeline({ ebitda: 500, multiple: 9, netDebt: 1700, paidOut: 280, wanted: 0.08 }), b = P.buildMultiple({ cost: 600, ebitda: 100, multiple: 9 });
    hand('enterprise value', v.ev, 4500);
    hand('to shareholders', v.equity, 2800);
    hand('yield', v.yield, 0.1);
    hand('worth at an 8% yield', v.byYield, 3500, 1e-9); // 280 / 0.08
    hand('build multiple', b.built, 6);
    hand('worth once it runs', b.worth, 900);
    hand('value created', b.created, 300);
    wellWritten([...v.steps, ...b.steps, ...P.buildMultiple({ cost: 1100, ebitda: 100, multiple: 9 }).steps, ...P.valuePipeline({ ebitda: 500, multiple: 11, netDebt: 1700, paidOut: 250, wanted: 0.08 }).steps]);
  });
  it('energy.midstream-06: the same debt after a customer leaves', () => {
    hand('today', leverageTest({ debt: 2000, ebitdax: 500, limit: 5 }).ratio, 4);
    hand('10% less', leverageTest({ debt: 2000, ebitdax: 450, limit: 5 }).ratio, 4.4444, 0.0001);
    hand('40% less', leverageTest({ debt: 2000, ebitdax: 300, limit: 5 }).ratio, 6.6667, 0.0001);
  });
  it('energy.metrics-08: 10x for a pipeline and 4x for a producer', () => {
    const pipe = afterUpkeep({ multiple: 10, ebitda: 1000, upkeep: 100 }), well = afterUpkeep({ multiple: 4, ebitda: 1000, upkeep: 600 });
    hand('pipeline', pipe.multiple, 11.1111, 0.0001); // 10,000 / 900
    hand('producer', well.multiple, 10); // 4,000 / 400
    wellWritten([...pipe.steps, ...well.steps]);
  });
});

describe('what always holds', () => {
  it('a fee ignores prices, proceeds move less than prices, and keep-whole breaks even when liquids cost what gas does', () => {
    expect(many('plants', 100, (rng) => {
      const p: P.Plant = { inlet: rng.float(5, 60), gallons: rng.float(2, 7), shrink: rng.float(0.08, 0.3), gas: rng.float(1.5, 6), liquids: rng.float(0.3, 1.1) }, v = P.plantValues(p), t = { fee: rng.float(0.2, 1), keeps: rng.float(0.05, 0.3) }, move = { gas: rng.float(-0.5, 0.5), liquids: rng.float(-0.5, 0.5) }, m = P.plantMove(v, t, move), out = broken({ ...m, table: 0, steps: 0 });
      if (!near(m.before.fee, m.after.fee)) out.push('fee');
      const moved = m.after.proceeds / m.before.proceeds - 1;
      if (moved > Math.max(move.gas, move.liquids) + 1e-9 || moved < Math.min(move.gas, move.liquids) - 1e-9) out.push('proceeds');
      if (!near(P.plantMargins(P.plantValues({ ...p, liquids: (p.shrink * p.gas) / p.gallons }), t).margins.keepWhole, 0)) out.push('keep-whole');
      // The gas that is left and the gas that is bought back are all of the gas that came in.
      if (!near(v.gas + v.replaced, p.inlet * p.gas)) out.push('gas');
      const pr = { promised: rng.float(1000, 90_000), shipped: rng.float(0, 90_000), fee: rng.float(0.1, 2) }, pay = P.promisedVolume(pr).total;
      if (!near(pay, Math.max(pr.promised, pr.shipped) * pr.fee)) out.push('promise');
      return out;
    })).toEqual([]);
  });
  it('the example plant earns about the same under all three, until prices move', () => { const v = P.plantValues(P.EXAMPLE_PLANT), { margins, steps } = P.plantMargins(v, P.EXAMPLE_TERMS), m = P.plantMove(v, P.EXAMPLE_TERMS, { liquids: -0.3 }); for (const x of Object.values(margins)) { expect(x).toBeGreaterThan(19); expect(x).toBeLessThan(23); } expect(m.after.fee - m.after.proceeds).toBeGreaterThan(1); expect(m.after.proceeds - m.after.keepWhole).toBeGreaterThan(5); wellWritten([...steps, ...m.steps]); });
  it('the words about each contract are whole sentences', () => wellWritten(Object.values(P.CONTRACTS).flatMap((c) => [c.what, c.risk].map((say) => ({ label: c.name, value: 1, unit: 'num' as const, say })))));
  it('the walk to the owners adds up', () => { const t = P.cashToOwners({ ebitda: 500, interest: 100, upkeep: 50, ahead: 30, paidOut: 280 }).table; if (t.type !== 'table') throw new Error('a table'); expect(t.totals!.map((i) => t.rows[i as number][0])).toEqual(['Distributable cash flow', 'Kept']); expect(t.rows.at(-1)![1]).toBe(40); });
  it('inputs that make no sense get a sentence', () => { for (const f of [() => P.feeLine({ daily: 0, fee: 1 }), () => P.feeLine({ daily: 1, fee: 1, change: -2 }), () => P.valuePipeline({ ebitda: 100, multiple: 5, netDebt: 600, paidOut: 10, wanted: 0.08 }), () => P.buildMultiple({ cost: 1, ebitda: 0, multiple: 9 }), () => P.cashToOwners({ ebitda: 1, interest: 0, upkeep: 0, paidOut: 0 }), () => afterUpkeep({ multiple: 4, ebitda: 100, upkeep: 100 })]) expect(complaint(f)).not.toBe(''); });
});
