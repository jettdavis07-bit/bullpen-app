/** Net asset value: a tiny producer worked out on paper from the wells up, the interview questions, and what has to hold for any producer. */
import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { sum } from '~/core/num';
import * as N from '~/finance/energy/nav';
import { fading } from '~/finance/energy/reserves';
import { AREAS, type Well } from '~/finance/energy/well';
import { broken, complaint, many, near } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

/** The well worked out in well.test.ts: worth $6.2849m on the day it is drilled, with oil at $70. */
const well: Well = { name: 'Paper well', oil: { initial: 1200, decline: 0, b: 0 }, working: 1, royalty: 0.25, severance: { oil: 0.05, gas: 0.05 }, running: { monthly: 100_000, oil: 8 }, cost: 10, years: 1 };
const small: N.Producer = {
  name: 'Paper Oil', base: { rate: 10_000, mix: { oil: 1, gas: 0, ngl: 0 }, decline: [0.5], differential: { oil: -10 }, taxes: 0.1, perBoe: 14, yearly: 30 },
  areas: [{ name: 'North', well, locations: 30, perYear: 10, keep: 0.5 }], other: [{ name: 'Pipes', value: 20 }], overhead: { yearly: 5, years: 10 }, plugging: 4, debt: 60, cash: 10, shares: 10, price: 6,
};
const at70: N.YearPrices = { oil: 70, gas: 3 };

describe('by hand', () => {
  const n = N.runNav(small, at70);
  it('the flowing wells', () => {
    // The first year averages 10,000 * 0.5 / ln 2 = 7,213.5 a day, so 2.63293m barrels. Each leaves ($70 - $10) * 0.9 - $14 = $40.
    hand('barrels a day', n.base.rows[0].rate, 7213.475, 0.001);
    hand('cash in year 1', n.base.rows[0].cash, 75.3167, 0.0005); // 105.3167 - 30
    hand('cash in year 2', n.base.rows[1].cash, 22.6584, 0.0005); // 52.6584 - 30
    expect(n.base.rows).toHaveLength(2); // the third year would bring in 26.33 against 30 of costs
    hand('worth today', n.base.value, 87.1956, 0.0005); // 75.3167 / 1.1 + 22.6584 / 1.21 = 68.4697 + 18.7259
  });
  it('the undrilled wells', () => {
    hand('before the haircut', n.undrilledFull, 156.297, 0.005); // 10 * 6.2849 = 62.849 a year for three years, times 2.486852
    hand('after half off', n.undrilled, 78.148, 0.003);
  });
  it('down to a share', () => {
    hand('head office', n.overhead, 30.7228, 0.0001); // 5 * 6.144567
    hand('worth to shareholders', n.equity, 100.621, 0.004); // 87.1956 + 78.148 + 20 - 30.7228 - 4 - 50
    hand('a share', n.perShare, 10.0621, 0.0004);
    hand('without a new well', n.flowingOnly, 2.24728, 0.0002); // (100.621 - 78.148) / 10
    hand('price to NAV', n.priceToNav, 0.5963, 0.0001); // 6 / 10.0621
  });
  it('what the market is paying for', () => {
    // The company trades at 60 + 50 = 110. The rest of the NAV is 87.1956 + 20 - 30.7228 - 4 = 72.4728, so 37.5272 is for undrilled wells.
    const i = N.impliedByPrice(small, at70);
    hand('enterprise value', i.ev, 110);
    hand('for undrilled wells', i.paid, 37.5272, 0.0005);
    // The first year of drilling is worth 62.849 * 0.5 / 1.1 = 28.5677. The other 8.9595 is 34.499% of the second year's 25.9707.
    hand('wells', i.wells, 13.45, 0.01);
    hand('years', i.years, 1.345, 0.001);
    expect(i.of).toBe(30);
  });
  it('energy.nav-03: $20 a share, and $130m for the undrilled wells at $9', () => {
    const parts: N.NavParts = { flowing: 1400, undrilled: 900, overhead: 200, plugging: 50, netDebt: 650, shares: 70 }, a = N.navFromParts(parts);
    hand('everything it owns', a.assets, 2300);
    hand('to lenders and shareholders', a.firm, 2050); // 2,300 - 200 - 50
    hand('a share', a.perShare, 20); // 1,400 / 70
    hand('flowing wells alone', a.flowingOnly, 500 / 70, 1e-9); // $7.14
    hand('price to NAV at $28 on a NAV of $40', N.navFromParts({ flowing: 2800, undrilled: 0, overhead: 0, netDebt: 0, shares: 70, price: 28 }).priceToNav, 0.7);
    hand('paid for undrilled wells at $9', 9 * 70 - a.flowingOnly * 70, 130, 1e-9); // 630 - 500
    wellWritten(a.steps);
  });
  it('energy.nav-06: a NAV of $40 and a share price of $28', () => {
    const g = N.closeTheGap({ nav: 40, price: 28, oil: 65, perDollar: 1.5, undrilled: 20 });
    hand('the gap', g.gap, 12);
    hand('price to NAV', g.ratio, 0.7);
    hand('oil price', g.oil, 57); // 65 - 12 / 1.5
    hand('undrilled wells', g.undrilled, 8); // 20 - 12
    wellWritten([...g.steps, ...N.closeTheGap({ nav: 40, price: 46, oil: 65, perDollar: 1.5, undrilled: 20 }).steps, ...N.closeTheGap({ nav: 40, price: 15, oil: 65, perDollar: 1.5, undrilled: 20 }).steps]);
  });
  it('energy.nav-09: the pipes apart from the wells', () => {
    const fee = fading({ first: 50, decline: 0.2 }).value, n = N.navFromParts({ flowing: 2000 - fee, undrilled: 0, other: [{ name: 'Pipes', value: 8 * 50 }], overhead: 0, netDebt: 0, shares: 100 });
    hand('the fee, fading with the wells', fee, 166.6667, 0.0001); // 50 / (10% + 20%)
    hand('all of it', n.assets, 2233.3333, 0.0001); // 1,833.33 + 400
  });
  it('energy.nav-07: 500 places to drill', () => {
    hand('25 a year', N.inventory({ locations: 500, perYear: 25, each: 4 }).value, 851.36, 0.01); // 100 * 8.513564
    hand('50 a year', N.inventory({ locations: 500, perYear: 50, each: 4 }).value, 1228.91, 0.01); // 200 * 6.144567
    hand('100 a year', N.inventory({ locations: 500, perYear: 100, each: 4 }).value, 1516.31, 0.01); // 400 * 3.790787
    hand('finance-03: 200 at 20 a year', N.inventory({ locations: 200, perYear: 20, each: 4 }).value, 491.57, 0.01); // 80 * 6.144567
    hand('25 at 10 a year, the last five in year three', N.inventory({ locations: 25, perYear: 10, each: 1 }).value, 21.1119, 0.0001); // 10/1.1 + 10/1.21 + 5/1.331
    for (const x of [{ locations: 500, perYear: 25, each: 4 }, { locations: 25, perYear: 10, each: 1.5, keep: 0.6 }]) wellWritten(N.inventory(x).steps);
  });
  it('places wait through a bad year, and stay where they are when a new well stops paying for good', () => {
    // A well drilled at the end of a year sells its oil over the next one. At $25 the paper well brings in 438,000 * ($25 * 0.75 * 0.95 - $8) = $4.3m less $1.2m of running costs, against a cost of $10m.
    const area = small.areas[0], bad = N.runArea(area, { oil: [70, 25, 70], gas: 3 }), over = N.runArea(area, { oil: [70, 70, 25], gas: 3 }), good = N.runArea(area, at70), north = (oil: number[]) => N.runNav(small, { oil, gas: 3 }).steps.find((s) => s.label === 'North')!;
    expect(good.rows.map((r) => [r.year, r.wells])).toEqual([[1, 10], [2, 10], [3, 10]]);
    expect(bad.rows.map((r) => [r.year, r.wells])).toEqual([[2, 10], [3, 10], [4, 10]]); expect([bad.drilled, bad.years]).toEqual([30, 4]);
    hand('one year later', bad.full, 156.297 / 1.1, 0.005); // the same three years of drilling, each a year further away
    expect(over.rows.map((r) => [r.year, r.wells])).toEqual([[1, 10]]); expect([over.drilled, over.years]).toEqual([10, 1]);
    hand('the first year alone', over.full, 57.135, 0.002); // 62.849 / 1.1
    expect(north([70, 25, 70]).say).toBe('30 wells, 10 a year, so the last is 4 years away. In one of those years a new well would not earn 10% a year, so the places wait. The first one is worth $6.3m on the day it is drilled. Count 50% of the total, for wells that disappoint.');
    expect(north([70, 70, 25]).say).toBe('10 of the 30 wells get drilled, all in the first year. After that a new well would not earn 10% a year any more. The first one is worth $6.3m on the day it is drilled. Count 50% of the total, for wells that disappoint.');
    expect(north([25]).say).toBe('At this price a new well here does not earn back its cost, so none is drilled.');
    // At $45 the well brings in 438,000 * ($45 * 0.7125 - $8) = $10.539m less $1.2m, so $9.3m: not enough. At $48 it is $10.275m, which is the money back and not 10% on top.
    expect(north([45]).say).toBe('At this price a new well here does not earn back its cost, so none is drilled.');
    expect(north([48]).say).toBe('At this price a new well here earns back its cost, but not 10% a year on top. So none is drilled.');
    // The market pays for wells in the order they get drilled, and a year without drilling is not a year of drilling.
    const paid = N.impliedByPrice({ ...small, areas: [{ ...area, keep: 1 }], price: 12 }, { oil: [70, 25, 70], gas: 3 }); expect(paid.of).toBe(30); hand('years of drilling', paid.wells / 10, paid.years, 1e-9);
    wellWritten(N.runNav(small, { oil: [70, 25, 70], gas: 3 }).steps); wellWritten(N.runNav(small, { oil: [70, 70, 25], gas: 3 }).steps);
  });
  it('shares lose no more than all they have, and wells that lose money get shut', () => {
    // $50 less a fifth is $40, so the margin goes from $30 to $20 and the wells from 3,000 to 2,000. The debt of 2,700 is 700 more than that.
    const under = N.priceLever({ kept: 50, cost: 20, wells: 3000, debt: 2700, move: -0.2 }), shut = N.priceLever({ kept: 50, cost: 20, wells: 3000, debt: 1000, move: -0.7 });
    hand('wells', under.after.wells, 2000, 1e-9); hand('shares', under.shares, -1); hand('left', under.after.equity, 0); hand('the lenders are short', under.after.short, 700, 1e-9);
    // $50 less 70% is $15, and a barrel costs $20.
    hand('margin', shut.after.margin, -5, 1e-9); hand('wells that get shut', shut.after.wells, 0); hand('all of their value', shut.wells, -1); hand('shares then', shut.shares, -1); hand('lenders then', shut.after.short, 1000);
    wellWritten(under.steps); wellWritten(shut.steps);
  });
  it('energy.nav-08: oil up or down 10%', () => {
    const up = N.priceLever({ kept: 50, cost: 25, wells: 2000, debt: 800, move: 0.1 }), down = N.priceLever({ kept: 50, cost: 25, wells: 2000, debt: 800, move: -0.1 });
    hand('margin', up.margin, 0.2, 1e-12); // 30 / 25
    hand('wells', up.after.wells, 2400, 1e-9);
    hand('shares', up.shares, 1 / 3, 1e-12); // 1,600 / 1,200
    hand('shares on the way down', down.shares, -1 / 3, 1e-12); // 800 / 1,200
    wellWritten(up.steps); wellWritten(down.steps);
    expect(down.steps[0].say).toContain('falls from $25.00 to $20.00');
  });
});

/** A random producer from the made-up wells. */
const some = (rng: Rng): N.Producer => {
  const gas = rng.float(0, 0.6), ngl = rng.float(0, 1 - gas) * 0.5;
  return {
    name: 'Any Oil', base: { rate: rng.float(5000, 100_000), mix: { oil: 1 - gas - ngl, gas, ngl }, decline: [rng.float(0.2, 0.4), rng.float(0.1, 0.25), rng.float(0.06, 0.15)], differential: { oil: rng.float(-5, 0) }, taxes: rng.float(0.03, 0.1), perBoe: rng.float(6, 14), yearly: rng.float(0, 30) },
    areas: Array.from({ length: rng.int(1, 3) }, (_, i) => ({ name: `Area ${i + 1}`, well: rng.pick(AREAS.filter((a) => a.well.cost > 0)).well, locations: rng.int(20, 300), perYear: rng.int(5, 40), begins: rng.int(0, 3), keep: rng.float(0.4, 1) })),
    overhead: { yearly: rng.float(5, 60), years: rng.int(5, 25) }, plugging: rng.float(0, 50), hedges: rng.float(-50, 50), debt: rng.float(0, 800), cash: rng.float(0, 100), shares: rng.float(20, 120), price: rng.float(5, 40),
  };
};
describe('what always holds', () => {
  it('the parts add up to what belongs to shareholders, and every number is one', () => {
    expect(many('parts', 25, (rng) => { const p = some(rng), n = N.runNav(p, { oil: rng.float(50, 90), gas: rng.float(2.5, 5) }, { mid: rng.chance(0.5) }); return [...(near(sum(n.parts.map((x) => x.value)), n.equity, 1e-9) ? [] : ['parts']), ...(near(n.equity / p.shares, n.perShare) ? [] : ['shares']), ...broken({ ...n, priceToNav: n.priceToNav ?? 0 })]; })).toEqual([]);
  });
  it('less when the price is lower, less when the rate is higher, more when cash counts from the middle of the year', () => {
    expect(many('moves', 20, (rng) => {
      const p = some(rng), base = N.runNav(p, { oil: 75, gas: 4 }), out: string[] = [];
      if (!(N.runNav(p, { oil: 65, gas: 3.5 }).assets < base.assets)) out.push('price');
      if (!(N.runNav(p, { oil: 75, gas: 4 }, { rate: 0.13 }).assets < base.assets)) out.push('rate');
      if (!(N.runNav(p, { oil: 75, gas: 4 }, { mid: true }).assets > base.assets)) out.push('middle');
      return out;
    })).toEqual([]);
  });
  it('at the oil price in the shares, the NAV is the share price', () => {
    for (const p of N.PRODUCERS) {
      const i = N.impliedByPrice(p, { oil: 70, gas: 3.5 });
      expect(i.price).not.toBeNull();
      expect(N.runNav(p, { oil: 70, gas: 3.5, [i.priced]: i.price! }).perShare).toBeCloseTo(p.price!, 5);
    }
    expect(N.PRODUCERS.map((p) => N.impliedByPrice(p, { oil: 70, gas: 3.5 }).priced)).toEqual(['oil', 'gas']);
  });
  it('paying the NAV pays for every well, and paying more says so', () => {
    const n = N.runNav(small, at70), full = N.impliedByPrice({ ...small, price: n.perShare }, at70), more = N.impliedByPrice({ ...small, price: n.perShare * 2 }, at70), none = N.impliedByPrice({ ...small, price: 1 }, at70);
    expect(full.wells).toBeCloseTo(30, 6);
    expect(full.part).toBeCloseTo(1, 9);
    expect(more.wells).toBe(30);
    expect(none).toMatchObject({ wells: 0, years: 0 });
    expect(none.steps[1].say).toContain('come for free');
    // A price that leaves nothing for undrilled wells pays for none of them, so there is no line that counts them.
    const counted = (i: N.Implied) => i.steps.filter((s) => s.label === 'Wells the market pays for').map((s) => s.say);
    expect(counted(none)).toEqual([]); expect(counted(N.impliedByPrice(small, at70))).toEqual(['This NAV puts $78.1m on 30 wells. The market pays 48% of that, which covers the first 13.4, or 1.3 years of drilling.']);
    expect(counted(full)).toEqual(['This NAV puts $78.1m on all 30 wells, and the market pays the same. It expects about what this NAV does.']); expect(counted(more)).toEqual(['This NAV puts $78.1m on all 30 wells. The market pays more than that, so it expects better wells, more of them, or a higher price.']);
    for (const i of [full, more, none]) wellWritten(i.steps);
  });
  it('a list of prices that is all the same is a flat price, and wells drilled later see later prices', () => {
    const p = N.PRODUCERS[0], flat = N.runNav(p, { oil: 70, gas: 3.5 }).equity;
    expect(N.runNav(p, { oil: [70, 70, 70], gas: [3.5, 3.5] }).equity).toBeCloseTo(flat, 6);
    const area = N.runArea(p.areas[0], { oil: [80, 70, 60], gas: 3.5 });
    expect(area.rows[0].each).toBeGreaterThan(area.rows[1].each);
    expect(area.rows[3].each).toBe(area.rows[2].each);
  });
  it('counting from the middle of the year moves every yearly amount half a year closer', () => {
    const end = N.runNav(small, at70), mid = N.runNav(small, at70, { mid: true });
    expect(mid.overhead / end.overhead).toBeCloseTo(1.1 ** 0.5, 12);
    expect(mid.base.value / end.base.value).toBeCloseTo(1.1 ** 0.5, 12);
    expect(mid.undrilled / end.undrilled).toBeCloseTo(1.1 ** 0.5, 12);
  });
  it('no company drills a well that loses money', () => {
    const n = N.runNav(small, { oil: 45, gas: 3 });
    expect(n.undrilled).toBe(0);
    expect(n.areas[0].rows.every((r) => r.each === 0)).toBe(true);
    wellWritten(n.steps);
  });
  it('at one price every well gets drilled or none does, and none twice', () => {
    const seen = new Set<string>();
    for (const p of N.PRODUCERS) for (const at of [at70, { oil: 70, gas: 3.5 }, { oil: 30, gas: 2 }]) for (const a of N.runNav(p, at).areas) { const drilled = sum(a.rows.map((r) => r.wells)); expect(a.drilled).toBeCloseTo(drilled, 9); expect([0, a.locations]).toContain(Math.round(drilled * 1e6) / 1e6); expect(a.rows.every((r) => r.each > 0)).toBe(true); seen.add(drilled ? 'all' : 'none'); }
    expect([...seen].sort()).toEqual(['all', 'none']);
  });
  it('drilling faster is worth more', () => { const v = [10, 25, 50, 100].map((perYear) => N.inventory({ locations: 500, perYear, each: 4 }).value); expect(v).toEqual([...v].sort((a, b) => a - b)); });
});

describe('the made-up producers', () => {
  it('trade below their NAV with something to argue about', () => {
    for (const p of N.PRODUCERS) { const n = N.runNav(p, { oil: 70, gas: 3.5 }); expect(n.priceToNav!, p.name).toBeGreaterThan(0.5); expect(n.priceToNav!, p.name).toBeLessThan(0.95); expect(n.base.value).toBeGreaterThan(p.debt); }
  });
  it('explain themselves at any price', () => {
    for (const p of N.PRODUCERS) for (const x of [{ oil: 45, gas: 2.2 }, { oil: 70, gas: 3.5 }, { oil: [80, 70, 65], gas: [3, 3.5, 4] }]) { wellWritten(N.runNav(p, x).steps, p.name); wellWritten(N.impliedByPrice(p, x).steps, p.name); }
  });
  it('the grid has the base case where it says', () => {
    const p = N.PRODUCERS[0], g = N.navGrid(p, { oil: 70, gas: 3.5 }, [60, 70, 80], [0.08, 0.1, 0.12]);
    if (g.chart.kind !== 'heat') throw new Error('a heat map');
    expect(g.chart.at).toEqual([1, 1]);
    expect(g.values[1][1]).toBeCloseTo(N.runNav(p, { oil: 70, gas: 3.5 }).perShare, 9);
    expect(g.values[0][1]).toBeLessThan(g.values[2][1]);
    expect(g.values[1][2]).toBeLessThan(g.values[1][0]);
  });
  it('the table ends on the shareholders’ line', () => { const n = N.runNav(small, at70), t = n.table; if (t.type !== 'table') throw new Error('a table'); expect(t.rows.at(-1)![0]).toBe('Worth to shareholders'); expect(t.totals).toEqual([t.rows.length - 1]); });
  it('inputs that make no sense get a sentence', () => {
    for (const f of [() => N.runNav({ ...small, shares: 0 }, at70), () => N.runNav({ ...small, base: { ...small.base, mix: { oil: 0.5, gas: 0, ngl: 0 } } }, at70), () => N.impliedByPrice({ ...small, price: undefined }, at70), () => N.inventory({ locations: 0, perYear: 1, each: 1 }), () => N.priceLever({ kept: 20, cost: 25, wells: 1, debt: 0, move: 0.1 })]) expect(complaint(f)).not.toBe('');
  });
});
