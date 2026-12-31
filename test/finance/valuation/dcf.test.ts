import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { netClaims } from '~/finance/bridge';
import { apv, breakdown, dcfTable, ECONOMY, flowSteps, fromStatements, gridChart, leveredDcf, project, runDcf, sensitivity, stubOf, tornado, tornadoChart, valueDcf, withVar, type DcfDrivers, type DcfInput, type DcfVar } from '~/finance/dcf';
import { YEAR } from '../statements/helpers';
import { badWorking, broken, complaint, many, near, sentences } from './helpers';

/** Revenue of 1,000 growing 10%, a 20% EBIT margin, D&A at 5% and capital spending at 6% of revenue, a tenth of new revenue tied up, 25% tax. */
const DRIVERS: DcfDrivers = { revenue: 1000, years: 2, growth: [0.1], ebitMargin: [0.2], da: [0.05], capex: [0.06], workingCapital: [0.1], tax: 0.25 };
const BASE: DcfInput = { forecast: DRIVERS, rate: 0.1, terminal: { growth: 0.03 }, claims: { debt: 500, cash: 100 }, stack: { basicShares: 100, options: [{ count: 10, strike: 10 }] } };

const some = (rng: Rng): DcfInput => {
  const years = rng.int(1, 12), xs = (lo: number, hi: number) => Array.from({ length: rng.int(1, years) }, () => rng.float(lo, hi)), rate = rng.float(0.05, 0.25), growth = rng.float(-0.03, Math.min(0.045, rate - 0.015)), on = rng.int(0, 2);
  return {
    forecast: { revenue: rng.float(50, 5000), years, growth: xs(-0.1, 0.4), ...(rng.chance(0.5) ? { ebitMargin: xs(0.02, 0.4) } : { ebitdaMargin: xs(0.1, 0.5) }), da: xs(0.01, 0.1), capex: xs(0.01, 0.12), workingCapital: rng.chance(0.5) ? xs(-0.1, 0.3) : { dso: rng.float(10, 90), dio: rng.float(0, 120), dpo: rng.float(10, 90), cogs: rng.float(0.2, 0.8), opening: rng.chance(0.5) ? rng.float(-50, 200) : undefined }, tax: rng.float(0, 0.4) },
    rate, mid: rng.chance(0.5), stub: rng.chance(0.4) ? rng.float(0.05, 1) : undefined,
    terminal: { growth: on !== 1 ? growth : undefined, multiple: on !== 0 ? rng.float(3, 18) : undefined, use: on === 2 ? rng.pick(['growth', 'multiple', undefined] as const) : undefined, normal: rng.chance(0.3) ? { capex: 0.05, da: 0.045, margin: 0.15, workingCapital: 0.1 } : undefined },
    claims: { debt: rng.float(0, 800), cash: rng.float(0, 300), nci: rng.float(0, 50) }, stack: { basicShares: rng.float(10, 300), options: [{ count: rng.float(0, 20), strike: rng.float(1, 60) }], rsus: rng.float(0, 5), convertibles: rng.chance(0.3) ? [{ principal: rng.float(10, 300), conversionPrice: rng.float(5, 60) }] : [] },
  };
};

describe('the forecast', () => {
  it('goes from revenue to free cash flow by hand', () => {
    const [one, two] = project(DRIVERS);
    // 220 of EBIT less 55 of tax, plus 55, less 66, less 10
    expect(one).toEqual({ revenue: 1100, ebitda: 275, da: 55, ebit: 220, taxes: 55, capex: 66, workingCapital: expect.closeTo(10, 9), flow: expect.closeTo(144, 9) });
    expect(two.revenue).toBeCloseTo(1210, 9);
    expect(two.flow).toBeCloseTo(158.4, 9); // 242 - 60.5 + 60.5 - 72.6 - 11
  });
  it('gives the same from an EBITDA margin', () => {
    const { ebitMargin: _, ...rest } = DRIVERS;
    expect(project({ ...rest, ebitdaMargin: [0.25] }).map((y) => y.flow)).toEqual(project(DRIVERS).map((y) => expect.closeTo(y.flow, 9)));
  });
  it('works out working capital from days', () => {
    // A tenth of revenue in receivables, and half of revenue times 73 - 36.5 days: 15% of revenue in all. Revenue is up 100.
    const days = { dso: 36.5, dio: 73, dpo: 36.5, cogs: 0.5 };
    expect(project({ ...DRIVERS, workingCapital: days }).map((y) => y.workingCapital)).toEqual([expect.closeTo(15, 9), expect.closeTo(16.5, 9)]);
    expect(project({ ...DRIVERS, workingCapital: { ...days, opening: 200 } })[0].workingCapital).toBeCloseTo(-35, 9); // 165 less the 200 it starts with
  });
  it('charges no tax on a loss and gives none back', () => {
    const [y] = project({ ...DRIVERS, ebitMargin: [-0.1] });
    expect(y).toMatchObject({ ebit: expect.closeTo(-110, 9), taxes: 0, flow: expect.closeTo(-110 + 55 - 66 - 10, 9) });
  });
  it('carries the last value on when a list runs short', () => {
    const y = project({ ...DRIVERS, years: 4, growth: [0.2, 0.1] });
    expect(y.map((l) => Math.round(l.revenue * 100) / 100)).toEqual([1200, 1320, 1452, 1597.2]);
  });
  it('reads the same lines out of full statements', () => {
    // From the tests of the accounting engine: EBITDA 200, D&A 65, capital spending 90; working capital took 12 + 8 + 1 - 6 - 3 - 4 = 8.
    expect(fromStatements([YEAR], 0.25)[0]).toEqual({ revenue: 1000, ebitda: 200, da: 65, ebit: 135, taxes: 33.75, capex: 90, workingCapital: 8, flow: 68.25 });
  });
});

describe('the working of one year', () => {
  it('writes the sum out', () => {
    const steps = flowSteps(project(DRIVERS)[0]);
    expect(steps.map((s) => s.math)).toEqual(['$275m - $55m = $220m', '$220m - $55m = $165m', '$165m + $55m - $66m - $10m = $144m']);
    expect(steps.map((s) => s.value)).toEqual([220, 165, expect.closeTo(144, 9)]);
  });
  it('turns the words around when working capital frees cash or there is no profit', () => {
    const [y] = project({ ...DRIVERS, growth: [-0.1], ebitMargin: [-0.1] }), steps = flowSteps(y);
    expect(steps[2].say).toContain('Add the $10m that came out of working capital.');
    expect(steps[2].math).toBe('-$90m + $45m - $54m + $10m = -$89m');
    expect(steps[1].say).toBe('There is no profit to tax.');
  });
});

describe('a valuation by hand', () => {
  it('discounts plain cash flows', () => {
    // 100, 110 and 121 are each worth 90.909 at 10%. After that, 124.63 / 0.07 = 1,780.43, worth 1,337.66.
    const v = valueDcf({ forecast: [100, 110, 121], rate: 0.1, terminal: { growth: 0.03 } });
    expect(v.years.map((y) => y.present)).toEqual([expect.closeTo(90.909091, 6), expect.closeTo(90.909091, 6), expect.closeTo(90.909091, 6)]);
    expect(v.byGrowth!.value).toBeCloseTo(1780.428571, 6);
    expect(v.terminalPresent).toBeCloseTo(1337.662338, 6);
    expect(v.ev).toBeCloseTo(1610.38961, 5);
    expect(v.terminalShare).toBeCloseTo(0.830645, 6);
    expect(v.price).toBeNull();
    expect(v.byGrowth!.multiple).toBeNull(); // nothing to multiply
  });
  it('is worth a perpetuity when nothing changes', () => {
    expect(valueDcf({ forecast: [100, 100, 100], rate: 0.1, terminal: { growth: 0 } }).ev).toBeCloseTo(1000, 9);
    expect(valueDcf({ forecast: [100], rate: 0.08, terminal: { growth: 0 } }).ev).toBeCloseTo(1250, 9);
  });
  it('goes from drivers to a share price', () => {
    // EBITDA of 302.5 at 8x is 2,420, worth 2,000. The two years are worth 130.909 each.
    const v = valueDcf({ ...BASE, terminal: { multiple: 8 } });
    expect(v.ev).toBeCloseTo(2261.818182, 6);
    expect(v.equity).toBeCloseTo(1861.818182, 6);
    expect(v.price).toBeCloseTo(17.834711, 6); // 100P + 10(P - 10) = 1,861.818
    expect(v.byMultiple!.growth).toBeCloseTo(0.032423, 6); // (242 - 158.4) / (2,420 + 158.4)
    const g = valueDcf(BASE).byGrowth!;
    expect(g.value).toBeCloseTo(2330.742857, 6); // 158.4 * 1.03 / 0.07
    expect(g.multiple).toBeCloseTo(7.704935, 6);
  });
  it('averages the two terminal values when given both, or uses the one asked for', () => {
    const both = { ...BASE, terminal: { growth: 0.03, multiple: 8 } }, v = valueDcf(both);
    expect(v.ev).toBeCloseTo((v.byGrowth!.ev + v.byMultiple!.ev) / 2, 9);
    expect(valueDcf({ ...both, terminal: { ...both.terminal, use: 'growth' } }).ev).toBeCloseTo(valueDcf(BASE).ev, 9);
    expect(valueDcf({ ...both, terminal: { ...both.terminal, use: 'multiple' } }).ev).toBeCloseTo(2261.818182, 6);
    expect(valueDcf({ ...both, terminal: { growth: 0.2, multiple: 8, use: 'multiple' } }).ev).toBeCloseTo(2261.818182, 6); // a growth rate that is not used cannot get in the way
  });
  it('multiplies EBIT or revenue when asked', () => {
    expect(valueDcf({ ...BASE, terminal: { multiple: 10, of: 'ebit' } }).ev).toBeCloseTo(2261.818182, 6); // 242 * 10 is the same 2,420
    expect(valueDcf({ ...BASE, terminal: { multiple: 2, of: 'revenue' } }).ev).toBeCloseTo(2261.818182, 6);
    expect(valueDcf({ forecast: [144, 158.4], rate: 0.1, terminal: { multiple: 8, metric: 302.5 } }).ev).toBeCloseTo(2261.818182, 6);
  });
  it('starts from a normal year when the last one is not', () => {
    // Year 3 at 3% growth: revenue 1,246.3, EBIT 249.26 less 62.315, capital spending equal to D&A, and a tenth of 36.3 tied up.
    const v = valueDcf({ ...BASE, terminal: { growth: 0.03, normal: { capex: 0.05 } } });
    expect(v.normalYear!.flow).toBeCloseTo(183.315, 6);
    expect(v.byGrowth!.value).toBeCloseTo(2618.785714, 6);
  });
});

describe('timing', () => {
  it('is worth half a year of growth more with mid-year cash flows', () => {
    const plain = valueDcf({ forecast: [100, 110, 121], rate: 0.1, terminal: { growth: 0.03 } }).ev;
    expect(valueDcf({ forecast: [100, 110, 121], rate: 0.1, mid: true, terminal: { growth: 0.03 } }).ev).toBeCloseTo(1688.990872, 5);
    expect(plain * Math.sqrt(1.1)).toBeCloseTo(1688.990872, 5);
    expect(many('mid-year', 200, (rng) => { const i = { ...some(rng), stub: undefined, terminal: { growth: 0.02 } }; return near(valueDcf({ ...i, mid: true }).ev, valueDcf({ ...i, mid: false }).ev * (1 + i.rate) ** 0.5, 1e-10) ? [] : ['differs']; })).toEqual([]);
  });
  it('still discounts a sale from the end of the last year', () => {
    const v = valueDcf({ ...BASE, mid: true, terminal: { growth: 0.03, multiple: 8 } });
    expect(v.years.map((y) => y.t)).toEqual([0.5, 1.5]);
    expect([v.byGrowth!.t, v.byMultiple!.t]).toEqual([1.5, 2]);
    expect(v.byMultiple!.present).toBeCloseTo(2000, 9);
  });
  it('counts only the part of the first year still ahead', () => {
    // Half of 100 in half a year, then 110 a year and a half from now: 47.673 + 95.346. After that 110 a year forever is 1,100, worth 953.463.
    const v = valueDcf({ forecast: [100, 110], rate: 0.1, stub: 0.5, terminal: { growth: 0 } });
    expect(v.years.map((y) => [y.t, y.counted])).toEqual([[0.5, 50], [1.5, 110]]);
    expect(v.forecastPresent).toBeCloseTo(143.019388, 6);
    expect(v.terminalPresent).toBeCloseTo(953.462589, 5);
    // Mid-year: the half year counts from its own middle, 0.25, and the next from 1.0.
    const m = valueDcf({ forecast: [100, 110], rate: 0.1, stub: 0.5, mid: true, terminal: { growth: 0 } });
    expect(m.years.map((y) => y.t)).toEqual([0.25, 1]);
    expect(m.ev).toBeCloseTo(50 / 1.1 ** 0.25 + 100 + 1000, 9);
  });
  // With cash through the year, a value by growth stands half a year before the end of the last year. That day is ahead of us, today or behind us, depending on how much of a single year is left.
  it('says why the value by growth is brought back the way it is', () => {
    const back = (more: Partial<DcfInput>) => { const i: DcfInput = { forecast: [100], rate: 0.1, mid: true, terminal: { growth: 0 }, ...more }, r = runDcf(i); return [r.byGrowth!.t, r.steps.find((s) => s.label === 'Its value today')!.say]; }, start = 'Bring it back to today. Cash comes in through the year, so ', stands = `${start}this value stands half a year before the end of year 1.`;
    expect(back({ mid: false })).toEqual([1, 'Bring it back to today with the last year’s factor.']); expect(back({ mid: false, stub: 0.25 })).toEqual([0.25, 'Bring it back to today with the last year’s factor.']);
    for (const more of [{}, { stub: 1 }]) expect(back(more)).toEqual([0.5, `${start}it uses the last year’s mid-year factor.`]);
    expect(back({ forecast: [100, 100], stub: 0.5 })).toEqual([1, `${start}it uses the last year’s mid-year factor.`]);
    expect(back({ stub: 0.75 })).toEqual([0.25, stands]); expect(back({ stub: 0.5 })).toEqual([0, `${stands} That is today, so nothing changes.`]); expect(back({ stub: 0.25 })).toEqual([-0.25, `${stands} That is behind us already, so it grows until today.`]);
  });
  it('works out the part still ahead from dates', () => {
    expect(stubOf('2026-09-30', '2026-12-31')).toBeCloseTo(92 / 365, 12);
    expect(stubOf('2027-12-31', '2028-12-31')).toBe(1); // a leap year is still one year
  });
  it('gets the timing of a published example, with a part year and mid-year cash flows together', () => {
    // Ten forecast years, valued on April 30 with a December year end: 245 of 365 days are still ahead.
    const stub = stubOf('2026-04-30', '2026-12-31'), flows = Array.from({ length: 10 }, () => 100), run = (mid: boolean) => valueDcf({ forecast: flows, rate: 0.1, stub, mid, terminal: { growth: 0.02, multiple: 8, metric: 150 } }), three = (x: number) => Math.round(x * 1000) / 1000;
    expect(stub).toBeCloseTo(245 / 365, 12);
    expect(run(false).years.slice(0, 3).map((y) => three(y.t))).toEqual([0.671, 1.671, 2.671]);
    expect(run(true).years.slice(0, 3).map((y) => three(y.t))).toEqual([0.336, 1.171, 2.171]);
    expect([run(true).byGrowth!.t, run(true).byMultiple!.t].map(three)).toEqual([9.171, 9.671]);
  });
  it('agrees with adding up two thousand years one at a time', () => {
    expect(many('slow', 150, (rng) => {
      const i = { ...some(rng), terminal: { growth: rng.float(-0.03, 0.03) } }, flows = project(i.forecast as DcfDrivers).map((y) => y.flow), stub = i.stub ?? 1, rate = Math.max(i.rate, 0.055);
      let slow = 0;
      for (let k = 0; k < 2000; k++) {
        const full = k < flows.length ? flows[k] : flows[flows.length - 1] * (1 + i.terminal.growth) ** (k - flows.length + 1), opens = k ? stub + k - 1 : 0, ends = stub + k;
        slow += (k ? full : full * stub) / (1 + rate) ** (i.mid ? (opens + ends) / 2 : ends);
      }
      const got = valueDcf({ ...i, rate }).ev;
      return near(got, slow, 1e-8) ? [] : [`${got} and ${slow}`];
    })).toEqual([]);
  });
});

describe('the two terminal values', () => {
  it('agree when one is set from what the other stands for', () => {
    expect(many('agree', 400, (rng) => {
      const i = some(rng), out: string[] = [], byGrowth = valueDcf({ ...i, terminal: { ...i.terminal, use: undefined, multiple: undefined, growth: i.terminal.growth ?? 0.02 } }), m = byGrowth.byGrowth!.multiple;
      if (m !== null && m >= 0 && byGrowth.byGrowth!.value > 0) {
        const back = valueDcf({ ...i, terminal: { ...i.terminal, use: undefined, growth: undefined, multiple: m } });
        if (!near(back.ev, byGrowth.ev, 1e-9)) out.push(`${byGrowth.ev} at ${m}x is ${back.ev}`);
        if (!near(back.byMultiple!.growth ?? NaN, byGrowth.byGrowth!.growth!, 1e-9)) out.push(`growth ${byGrowth.byGrowth!.growth} came back as ${back.byMultiple!.growth}`);
      }
      return out;
    })).toEqual([]);
  });
  it('does not invent a growth rate for a business that loses cash', () => {
    expect(valueDcf({ forecast: [-50, -20], rate: 0.1, terminal: { multiple: 8, metric: 30 } }).byMultiple!.growth).toBeNull();
  });
});

describe('from the answer back down', () => {
  it('adds up: years, terminal value, bridge, shares', () => {
    expect(many('adds up', 300, (rng) => {
      const i = some(rng), v = valueDcf(i), parts = breakdown(v), out: string[] = [];
      if (!near(parts.reduce((a, p) => a + p.value, 0), v.ev, 1e-9)) out.push('the parts do not make enterprise value');
      if (v.ev > 0 && !near(parts.reduce((a, p) => a + p.share!, 0), 1, 1e-9)) out.push('the shares do not make 100%');
      if (v.price! > 0 && !(v.equity > 0)) out.push('a price with no equity value');
      const above = v.ev - netClaims(i.claims!); // for the shares and the convertible together
      if (v.price! > 0) { const own = v.price! * (i.stack!.basicShares + (i.stack!.rsus ?? 0)) + i.stack!.options!.reduce((a, o) => a + o.count * Math.max(0, v.price! - o.strike), 0) + i.stack!.convertibles!.reduce((a, c) => a + Math.max(c.principal, (v.price! * c.principal) / c.conversionPrice), 0); if (!near(own, above, 1e-8)) out.push(`${own} of ${above}`); }
      return out;
    })).toEqual([]);
  });
  it('gives the same numbers with and without the words', () => {
    expect(many('same', 60, (rng) => { const i = some(rng), v = valueDcf(i), r = runDcf(i); return r.ev === v.ev && r.price === v.price && near(r.bridge.equity, v.equity, 1e-9) && near(r.solved!.price, v.price!, 1e-12) ? [] : [`${r.bridge.equity} and ${v.equity}`]; })).toEqual([]);
  });
  it('lays the forecast out as a table', () => {
    const t = dcfTable(valueDcf(BASE));
    expect(t.rows.map((r) => r[0])).toEqual(['Revenue', 'EBITDA', 'Less D&A', 'EBIT', 'Less taxes on EBIT', 'Plus D&A', 'Less capital spending', 'Less increase in working capital', 'Free cash flow', 'Discount factor', 'Worth today']);
    expect(t.totals!.map((r) => t.rows[r][0])).toEqual(['Free cash flow', 'Worth today']);
    expect(t.rows[9]).toEqual(['Discount factor', '0.9091', '0.8264']);
    expect(dcfTable(valueDcf({ forecast: [100, 110], rate: 0.1, stub: 0.5, terminal: { growth: 0 } })).rows.map((r) => r[0])).toEqual(['Free cash flow', 'Part still ahead', 'Discount factor', 'Worth today']);
  });
  it('shows its working', () => {
    const r = runDcf({ ...BASE, terminal: { multiple: 8 } });
    expect(r.steps.map((s) => s.math)).toEqual(['$130.9m + $130.9m = $261.8m', '8x * $302.5m = $2,420m', '$2,420m / (1 + 10%)^2 = $2,000m', '$261.8m + $2,000m = $2,261.8m', '$2,261.8m - $500m + $100m = $1,861.8m', '$1,861.8m / 104.39m = $17.83']);
  });
});

describe('what moves the answer', () => {
  const both: DcfInput = { ...BASE, terminal: { growth: 0.03, multiple: 8 } };
  it('fills a table cell by cell', () => {
    const g = sensitivity(BASE, 'rate', [0.09, 0.1, 0.11], 'terminalGrowth', [0.02, 0.03, 0.04]);
    expect(g.of).toBe('price');
    expect(g.at).toEqual([1, 1]);
    expect(g.values[1][1]).toBeCloseTo(valueDcf(BASE).price!, 12);
    expect(g.values[0][2]).toBeCloseTo(valueDcf({ ...BASE, rate: 0.09, terminal: { growth: 0.04 } }).price!, 12);
    g.values.forEach((r, i) => r.forEach((x, j) => { if (j) expect(x!).toBeGreaterThan(r[j - 1]!); if (i) expect(x!).toBeLessThan(g.values[i - 1][j]!); }));
    expect(sensitivity(BASE, 'rate', [0.09], 'terminalGrowth', [0.02]).at).toBeNull();
    expect(sensitivity(BASE, 'rate', [0.08, 0.09, 0.1], 'terminalGrowth', [0.03, 0.035]).at).toEqual([2, 0]); // the row first, then the column
  });
  it('leaves a cell empty where growth catches the discount rate', () => {
    const g = sensitivity(BASE, 'rate', [0.03, 0.1], 'terminalGrowth', [0.02, 0.03], 'ev');
    expect(g.values[0][1]).toBeNull();
    expect(g.values[0][0]).toBeGreaterThan(0);
    expect(gridChart(g)).toMatchObject({ kind: 'heat', unit: 'usdm', rowUnit: 'pct', values: [[expect.any(Number), NaN], [expect.any(Number), expect.any(Number)]] });
  });
  it('changes one thing and leaves the rest', () => {
    const changed: Record<DcfVar, [number, Partial<DcfInput>]> = {
      rate: [0.12, { rate: 0.12 }], terminalGrowth: [0.01, { terminal: { growth: 0.01, multiple: 8 } }], terminalMultiple: [9, { terminal: { growth: 0.03, multiple: 9 } }],
      tax: [0.3, { forecast: { ...DRIVERS, tax: 0.3 } }], growth: [0.02, { forecast: { ...DRIVERS, growth: [0.1 + 0.02] } }], margin: [-0.01, { forecast: { ...DRIVERS, ebitMargin: [0.2 - 0.01] } }],
      capex: [0.01, { forecast: { ...DRIVERS, capex: [0.06 + 0.01] } }], workingCapital: [0.05, { forecast: { ...DRIVERS, workingCapital: [0.1 + 0.05] } }],
    };
    for (const [id, [x, want]] of Object.entries(changed) as [DcfVar, [number, Partial<DcfInput>]][]) expect(withVar(both, id, x), id).toEqual({ ...both, ...want });
  });
  it('ranks the inputs by how much they move the price', () => {
    const t = tornado(both, [{ id: 'tax', from: 0.21, to: 0.29 }, { id: 'rate', from: 0.08, to: 0.12 }, { id: 'margin', from: -0.02, to: 0.02 }]);
    expect(t.base).toBeCloseTo(valueDcf(both).price!, 12);
    expect(t.rows.map((r) => r.swing)).toEqual([...t.rows.map((r) => r.swing)].sort((a, b) => b - a));
    for (const r of t.rows) { expect(r.low).toBeLessThan(t.base); expect(r.high).toBeGreaterThan(t.base); expect(r.swing).toBeCloseTo(r.high - r.low, 12); }
    const rate = t.rows.find((r) => r.id === 'rate')!;
    expect(rate.from.value).toBe(rate.high); // a lower discount rate is worth more
    expect(tornadoChart(t)).toMatchObject({ kind: 'football', unit: 'ps', line: { value: t.base } });
  });
});

describe('warnings', () => {
  const ids = (i: DcfInput) => runDcf(i).warnings.map((w) => w.id);
  it('says nothing about a sound valuation', () => {
    expect(ids({ ...BASE, forecast: { ...DRIVERS, years: 5, growth: [0.08, 0.07, 0.06, 0.05, 0.04] } })).toEqual([]);
  });
  it('speaks up when an input is hard to defend', () => {
    const say = (i: DcfInput, id: string) => runDcf(i).warnings.find((w) => w.id === id)?.say;
    expect(ECONOMY).toBe(0.04);
    expect(say({ ...BASE, terminal: { growth: 0.05 } }, 'growth-above-economy')).toMatch(/^Growing 5% a year forever is faster than the economy/);
    expect(ids({ ...BASE, terminal: { growth: 0.04 } })).not.toContain('growth-above-economy');
    expect(say({ forecast: [10, 20], rate: 0.1, terminal: { growth: 0.03 } }, 'terminal-heavy')).toContain('is 90% of the total');
    expect(say({ ...BASE, forecast: { ...DRIVERS, capex: [0.04] } }, 'capex-below-da')).toContain('spends $48.4m on equipment and counts $60.5m of D&A');
    expect(ids({ ...BASE, forecast: { ...DRIVERS, capex: [0.04] }, terminal: { growth: 0.03, normal: { capex: 0.05 } } })).not.toContain('capex-below-da');
    expect(say({ ...BASE, terminal: { multiple: 14 } }, 'multiple-means-growth')).toMatch(/^Selling at 14x only makes sense if cash flow then grows 6\.\d+% a year forever/);
    expect(say({ ...BASE, terminal: { multiple: 3 } }, 'multiple-means-shrinking')).toMatch(/shrinks/);
    expect(say({ ...BASE, terminal: { growth: 0.03, multiple: 12 } }, 'methods-apart')).toContain('is like selling at 7.7x, and you used 12x');
    expect(say({ ...BASE, rate: 0.055 }, 'thin-gap')).toContain('only 2.5 points above');
    expect(say(BASE, 'still-growing-fast')).toBe('Revenue still grows 10% in the last year, and that growth then drops to 3% forever. A longer forecast would let it slow down on the way.');
    expect(say({ ...BASE, forecast: { ...DRIVERS, ebitMargin: [0.1, 0.2] } }, 'margin-climbs')).toContain('from 10% to 20%');
    expect(ids({ forecast: [-50, -20], rate: 0.1, terminal: { growth: 0.03 } })).toContain('last-flow');
    expect(say({ forecast: [-100, 80], rate: 0.1, terminal: { growth: 0.03 } }, 'terminal-everything')).toContain('because the forecast years lose cash');
    expect(ids({ forecast: [-50, 80], rate: 0.1, terminal: { growth: 0.03 } })).toEqual(['terminal-heavy']); // 20.7 of 993.5 comes from the forecast
    expect(ids({ ...BASE, claims: { debt: 5000 } })).toContain('no-equity');
    // What is worth nothing, what is worth less, and claims that take exactly all of it are three different things.
    const plain = (forecast: number[], debt = 0) => runDcf({ forecast, rate: 0.1, terminal: { growth: 0 }, claims: { debt } }).warnings.filter((w) => ['no-equity', 'last-flow'].includes(w.id)).map((w) => String(w.say).split('. ')[0]);
    expect(plain([-10])).toEqual(['On these numbers the business itself is worth less than nothing, before anybody with a claim on it is paid', 'Free cash flow is still below zero when the forecast ends, so a growth rate cannot give it a value']);
    expect(plain([0])).toEqual(['On these numbers the business itself is worth nothing, before anybody with a claim on it is paid', 'The last year of the forecast brings in no cash, so a growth rate cannot give it a value']);
    expect(plain([100], 1000)).toEqual(['The claims ahead of the shareholders take all that the business is worth']);
    expect(plain([100], 1001)).toEqual(['The claims ahead of the shareholders come to more than the business is worth']);
    expect(say({ forecast: [100], rate: 0.1, terminal: { growth: 0 }, claims: { debt: 1200, cash: 50 } }, 'no-equity')).toBe('The claims ahead of the shareholders come to more than the business and its cash are worth. On these numbers the shares are worth nothing.');
    // -50 / 1.1 + 5 / 1.21 + 50 / 1.21 is nothing, and so is 50 / 1.1 - 5 / 1.21 - 50 / 1.21. A computer lands a hair below zero with the first and a hair above with the second.
    for (const forecast of [[-50, 5], [50, -5]]) { expect(plain(forecast)[0]).toBe('On these numbers the business itself is worth nothing, before anybody with a claim on it is paid'); expect(Math.abs(valueDcf({ forecast, rate: 0.1, terminal: { growth: 0 } }).ev)).toBeLessThan(1e-9); }
    // Cash flow that was above zero before is not "still" below it.
    expect(plain([50, -5])[1]).toBe('Free cash flow is below zero when the forecast ends, so a growth rate cannot give it a value');
    expect(plain([-50, -5])[1]).toMatch(/^Free cash flow is still below zero/);
    // A normal year can lose money after a last year that does not.
    const odd = runDcf({ ...BASE, terminal: { growth: 0.02, normal: { margin: 0 } } });
    expect(odd.warnings.find((w) => w.id === 'last-flow')?.say).toBe('The normal year after the forecast loses cash, so a growth rate cannot give it a value. Look again at what a normal year is.');
    // A multiple of a loss: the advice is not to use one.
    const loss = runDcf({ forecast: [-20], rate: 0.1, terminal: { growth: 0.02, multiple: 8, metric: -5 } }).warnings;
    expect(loss.map((w) => w.id)).toEqual(['no-equity', 'last-flow', 'multiple-of-a-loss']);
    expect(loss[1].say).toMatch(/Forecast further out\.$/);
    // Of a profit it says nothing of the kind.
    expect(ids({ ...BASE, terminal: { growth: 0.03, multiple: 8 } })).not.toContain('multiple-of-a-loss'); expect(ids({ forecast: [-20], rate: 0.1, terminal: { multiple: 8, metric: 0 } })).toContain('multiple-of-a-loss');
  });
});

describe('cash to shareholders', () => {
  it('matches the classic case by hand', () => {
    // Free cash flow of 100 forever, unlevered cost 10%, 400 of debt at 6%, tax 25%. With debt the business is worth 1,000 + 0.25 * 400 = 1,100, so equity is 700.
    // Shareholders get 100 - 24 + 6 = 82 a year and want 10% + 4% * 0.75 * 400 / 700 = 11.714%.
    const r = leveredDcf({ forecast: [100, 100, 100], tax: 0.25, costOfEquity: 0.1 + (0.04 * 0.75 * 400) / 700, debt: [400], interestRate: 0.06, growth: 0 });
    expect(r.years[0]).toMatchObject({ interest: 24, shield: 6, borrowed: 0, flow: 82 });
    expect(r.equity).toBeCloseTo(700, 9);
  });
  it('gives the same equity value as the ordinary DCF when debt stays a fixed part of the business', () => {
    expect(many('levered', 200, (rng) => {
      // Debt is a constant share of value and as risky as the business, so WACC = ru - tax * rd * share and the cost of equity follows from it.
      const ru = rng.float(0.08, 0.15), rd = rng.float(0.03, 0.07), tax = rng.float(0, 0.35), share = rng.float(0, 0.6), g = rng.float(0, 0.03), n = rng.int(1, 8), w = ru - tax * rd * share, ke = ru + ((ru - rd) * share) / (1 - share);
      const flows = Array.from({ length: n }, (_, k) => 100 * (1 + g) ** k), ev = valueDcf({ forecast: flows, rate: w, terminal: { growth: g } }).ev, debt = Array.from({ length: n + 1 }, (_, k) => share * ev * (1 + g) ** k);
      const r = leveredDcf({ forecast: flows, tax, costOfEquity: ke, debt, interestRate: rd, growth: g }), a = apv({ forecast: flows, tax, unleveredCost: ru, shieldRate: ru, debt, debtGrowth: g, interestRate: rd, growth: g });
      return [...(near(r.equity, ev * (1 - share), 1e-9) ? [] : [`equity ${r.equity}, not ${ev * (1 - share)}`]), ...(near(a.ev, ev, 1e-9) ? [] : [`adjusted ${a.ev}, not ${ev}`]), ...(near(a.equity, r.equity, 1e-9) ? [] : ['the two differ'])];
    })).toEqual([]);
  });
  it('adds what never went through the cash flows, and divides by the shares', () => {
    const r = leveredDcf({ forecast: [82, 82], tax: 0.25, costOfEquity: 0.1, debt: [0], interestRate: 0.06, growth: 0, claims: { cash: 50, nci: 20 }, stack: { basicShares: 85 } });
    expect(r.equity).toBeCloseTo(850, 9); // 820 + 50 - 20
    expect(r.price).toBeCloseTo(10, 9);
  });
});

describe('the tax savings on their own', () => {
  it('adds the tax rate times the debt when debt never changes', () => {
    const r = apv({ forecast: [100, 100], tax: 0.25, unleveredCost: 0.1, debt: [400], interestRate: 0.06, growth: 0 });
    expect(r.unlevered.ev).toBeCloseTo(1000, 9);
    expect(r.shieldValue).toBeCloseTo(100, 9); // 0.25 * 400
    expect(r.ev).toBeCloseTo(1100, 9);
    expect(r.equity).toBeCloseTo(700, 9);
  });
  it('follows a loan that is paid down', () => {
    // Interest of 24, 12 and 0 saves 6 and 3: 6 / 1.06 + 3 / 1.1236.
    const r = apv({ forecast: [100, 100, 100], tax: 0.25, unleveredCost: 0.1, debt: [400, 200, 0], interestRate: 0.06, growth: 0, distress: { chance: 0.1, cost: 50 } });
    expect(r.shields.map((s) => s.shield)).toEqual([6, 3, 0]);
    expect(r.shieldValue).toBeCloseTo(8.330367, 6);
    expect(r.distress).toBe(5);
    expect(r.ev).toBeCloseTo(1003.330367, 6);
  });
  it('saves no more tax than there was to pay, and none in a year without a profit', () => {
    // Revenue of 100 that never grows, 10 of EBIT, 2.5 of tax and 7.5 of cash a year. Interest is 20, so it saves the 2.5 and no more: 25 at 10% forever.
    const flat: DcfDrivers = { revenue: 100, years: 2, growth: [0], ebitMargin: [0.1], da: [0], capex: [0], workingCapital: [0], tax: 0.25 }, heavy = { debt: [200], interestRate: 0.1, growth: 0 };
    const r = apv({ forecast: flat, ...heavy, unleveredCost: 0.1 });
    expect([r.unlevered.ev, r.shieldValue, r.ev].map((x) => Math.round(x * 1e6) / 1e6)).toEqual([75, 25, 100]);
    expect(r.steps[1].say).toBe('Interest is deductible, but in every year here it is larger than the profit. So it saves only the tax there was to pay. In at least one year interest is above 30% of EBITDA. US law lets a large company deduct only about that much, so the real saving would be smaller. After the forecast the debt stays level. Discount those savings at 10%, because they rise and fall with the profit.');
    // Shareholders pay 20 and get 2.5 back out of 7.5, forever: -10 at 20%.
    expect(leveredDcf({ forecast: flat, ...heavy, costOfEquity: 0.2 }).equity).toBeCloseTo(-50, 9);
    // The same business grows 10% a year after its one forecast year, and its debt with it. EBIT is 11 by then, so interest of 20 saves 2.75: 7.5 * 1.1 - 20 + 2.75 + 20 borrowed = 11, and 11 / (20% - 10%) = 110.
    const grows = leveredDcf({ forecast: { ...flat, years: 1 }, ...heavy, growth: 0.1, costOfEquity: 0.2 });
    expect([grows.terminal.flow, grows.terminal.value, grows.equity].map((x) => Math.round(x * 1e6) / 1e6)).toEqual([11, 110, 83.333333]); // (110 - 10) / 1.2
    // The first year loses 10 and the second makes 10. Interest of 4 saves 1 in the second, and 1 a year from then on.
    const turns = apv({ forecast: { ...flat, ebitMargin: [-0.1, 0.1] }, debt: [40], interestRate: 0.1, growth: 0, unleveredCost: 0.1 });
    expect(turns.shields.map((s) => s.shield)).toEqual([0, 1]);
    expect(turns.shieldValue).toBeCloseTo(1 / 0.1 / 1.1, 9);
    expect(turns.steps[1].say).toBe('Interest is deductible, so in a year with enough profit it saves 25% of itself in tax. In year 1 profit is smaller than interest, so interest saves only the tax there was to pay. In at least one year interest is above 30% of EBITDA. US law lets a large company deduct only about that much, so the real saving would be smaller. After the forecast the debt stays level. Discount those savings at 10%.');
    // Plain cash flows do not say what EBIT is, so there all of the interest counts.
    expect(apv({ forecast: [7.5, 7.5], tax: 0.25, ...heavy, unleveredCost: 0.1 }).shieldValue).toBeCloseTo(50, 9);
  });
  it('needs no rate for savings that are not there', () => {
    const alone = { forecast: [100], tax: 0.25, unleveredCost: 0.1, growth: 0 };
    for (const [more, say] of [[{ debt: [0], interestRate: 0 }, 'There is no debt, so there is no interest and no tax to save.'], [{ debt: [50], interestRate: 0 }, 'Interest saves no tax here.'], [{ debt: [50], interestRate: 0.06, tax: 0 }, 'Interest saves no tax here.']] as const) {
      const r = apv({ ...alone, ...more, debt: [...more.debt] });
      expect(r.ev).toBeCloseTo(1000, 9); expect(r.steps[1].say).toBe(say);
    }
    const free = apv({ ...alone, debt: [0], interestRate: 0.06 }).steps.at(-1)!;
    expect([free.say, free.math]).toEqual(['Nobody is paid before the shareholders, so all of it is theirs.', undefined]);
  });
  it('takes the tax rate from the drivers', () => {
    expect(apv({ forecast: DRIVERS, unleveredCost: 0.1, debt: [400], interestRate: 0.06, growth: 0.03 }).shieldValue).toBeCloseTo(100, 9);
  });
});

describe('the edges and the words', () => {
  it('stays finite and writes cleanly for any sensible input', () => {
    expect(many('any', 150, (rng) => {
      const i = some(rng), r = runDcf(i), d = i.forecast as DcfDrivers, debt = Array.from({ length: rng.int(1, 4) }, () => rng.float(0, 500)), common = { forecast: d, debt, interestRate: rng.float(0, 0.1), growth: 0.02, mid: i.mid, claims: { cash: 20 }, stack: i.stack };
      const l = leveredDcf({ ...common, costOfEquity: rng.float(0.05, 0.25) }), a = apv({ ...common, interestRate: rng.float(0.02, 0.1), unleveredCost: rng.float(0.05, 0.2), distress: rng.chance(0.5) ? { chance: 0.08, cost: 100 } : undefined });
      return [...broken([r, l, a]), ...badWorking([...r.steps, ...l.steps, ...a.steps, ...r.years.flatMap((y) => flowSteps(y.lines!))]), ...sentences([...r.warnings, ...r.bridge.steps.map((s) => ({ say: s.why }))].map((w) => w.say))];
    })).toEqual([]);
  });
  it('is quick enough to run while a slider moves', () => {
    const start = performance.now();
    for (let k = 0; k < 500; k++) valueDcf({ ...BASE, rate: 0.08 + k / 10_000 });
    expect(performance.now() - start).toBeLessThan(500);
  });
  it('complains in plain words', () => {
    expect(complaint(() => valueDcf({ ...BASE, terminal: { growth: 0.1 } }))).toBe('Growing 10% forever needs a discount rate above that, and 10% is not. The value would have no end.');
    complaint(() => valueDcf({ ...BASE, terminal: {} }));
    complaint(() => valueDcf({ ...BASE, terminal: { growth: 0.03, use: 'multiple' } }));
    complaint(() => valueDcf({ ...BASE, terminal: { multiple: -1 } }));
    complaint(() => valueDcf({ forecast: [100], rate: 0.1, terminal: { multiple: 8 } }));
    complaint(() => valueDcf({ forecast: [100], rate: 0.1, terminal: { growth: 0.02, normal: { capex: 0.1 } } }));
    complaint(() => valueDcf({ forecast: [], rate: 0.1, terminal: { growth: 0.02 } }));
    complaint(() => valueDcf({ ...BASE, rate: 0 }));
    complaint(() => valueDcf({ ...BASE, stub: 0 }));
    complaint(() => valueDcf({ ...BASE, stub: 1.2 }));
    complaint(() => project({ ...DRIVERS, revenue: 0 }));
    complaint(() => project({ ...DRIVERS, years: 2.5 }));
    complaint(() => project({ ...DRIVERS, ebitdaMargin: [0.2] }));
    complaint(() => project({ ...DRIVERS, capex: [] }));
    complaint(() => project({ ...DRIVERS, tax: 1 }));
    complaint(() => project({ ...DRIVERS, growth: [-1] }));
    complaint(() => stubOf('2026-12-31', '2026-12-31'));
    complaint(() => stubOf('2026-12-31', '2028-12-31'));
    complaint(() => sensitivity(BASE, 'rate', [0.1], 'rate', [0.1]));
    complaint(() => sensitivity({ ...BASE, stack: undefined }, 'rate', [0.1], 'terminalGrowth', [0.02], 'price'));
    complaint(() => withVar(BASE, 'terminalMultiple', 8));
    complaint(() => withVar({ ...BASE, terminal: { multiple: 8 } }, 'terminalGrowth', 0.02));
    complaint(() => withVar({ ...BASE, forecast: [1, 2] }, 'margin', 0.01));
    complaint(() => withVar({ ...BASE, forecast: { ...DRIVERS, workingCapital: { dso: 1, dio: 1, dpo: 1, cogs: 0.5 } } }, 'workingCapital', 0.01));
    complaint(() => tornado(BASE, [{ id: 'rate', from: 0.03, to: 0.1 }]));
    complaint(() => leveredDcf({ forecast: [1], costOfEquity: 0.1, debt: [10], interestRate: 0.05, growth: 0.02 })); // no tax rate anywhere
    complaint(() => leveredDcf({ forecast: [1], tax: 0.25, costOfEquity: 0.1, debt: [], interestRate: 0.05, growth: 0.02 }));
    complaint(() => leveredDcf({ forecast: [1], tax: 0.25, costOfEquity: 0.1, debt: [5], interestRate: -0.05, growth: 0.02 }));
    complaint(() => apv({ forecast: [1], tax: 0.25, unleveredCost: 0.1, debt: [5], interestRate: 0.05, growth: 0.02, debtGrowth: 0.05 }));
    complaint(() => apv({ forecast: [1], tax: 0.25, unleveredCost: 0.1, debt: [5], interestRate: 0.05, growth: 0.02, distress: { chance: 2, cost: 1 } }));
    complaint(() => apv({ forecast: [1], tax: 0.25, unleveredCost: 0.1, debt: [5], interestRate: 0.05, shieldRate: 0, growth: 0.02 }));
    complaint(() => tornado({ forecast: [1], rate: 0.03, terminal: { growth: 0.04 } }, [{ id: 'rate', from: 0.08, to: 0.1 }]));
  });
});
