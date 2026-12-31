/** One well: a small one worked out on paper, laws that always hold, and the well in the interview questions. */
import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { sum } from '~/core/num';
import * as W from '~/finance/energy/well';
import { npv } from '~/finance/tvm';
import { broken, complaint, many, near, sentences } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

/** 1,200 barrels a day for one year with no decline, so 36,500 a month. */
const flat: W.Well = { name: 'Paper well', oil: { initial: 1200, decline: 0, b: 0 }, working: 1, royalty: 0.25, severance: { oil: 0.05, gas: 0.05 }, running: { monthly: 100_000, oil: 8 }, cost: 10, years: 1 };
const at70: W.Prices = { oil: 70, gas: 3 };
const gassy: W.Well = { name: 'Paper gas well', gas: { initial: 12_000, decline: 0, b: 0 }, processing: { yield: 100, shrink: 0.2 }, working: 1, royalty: 0.2, differential: { gas: -0.5, ngl: 1 }, severance: { oil: 0.05, gas: 0.075 }, running: { monthly: 0, gas: 0.1 }, moving: { gas: 0.5 }, cost: 5, years: 1 };

describe('by hand', () => {
  it('a month of an oil well', () => {
    const m = W.runWell(flat, at70).months[0];
    hand('barrels', m.oil, 36_500, 1e-6); // 1,200 * 365 / 12
    hand('sales', m.sales, 2.555, 1e-9); // 36,500 * $70
    hand('royalty', m.royalty, 0.63875, 1e-9); // a quarter
    hand('production tax', m.taxes, 0.0958125, 1e-9); // 5% of the other 1.91625
    hand('running costs', m.running, 0.392, 1e-9); // 0.1 + 36,500 * $8 = 0.1 + 0.292
    hand('cash', m.cash, 1.4284375, 1e-9); // 2.555 - 0.63875 - 0.0958125 - 0.392
  });
  it('whether it was worth drilling', () => {
    const r = W.runWell(flat, at70);
    // A month at 10% a year costs 1.1^(1/12) - 1 = 0.797414%, so twelve payments of $1 are worth (1 - 1/1.1) / 0.00797414 = 11.4005.
    hand('worth today', r.worth, 16.2849, 0.0002); // 1.4284375 * 11.4005
    hand('net present value', r.npv, 6.2849, 0.0002); // less the $10m
    hand('for each dollar', r.perDollar, 0.62849, 0.00002);
    hand('multiple', r.multiple, 1.714125, 1e-9); // 12 * 1.4284375 / 10
    hand('payback', r.payback, 8); // seven months bring in 9.9991, a hair short of 10
    hand('years it runs', r.life, 1); // twelve months
    hand('breakeven oil price', W.breakeven(flat, at70).price, 48.802, 0.001); // ((10 / 11.4005 + 0.1) / 0.0365 + 8) / (0.75 * 0.95) = 34.7714 / 0.7125
    hand('cost of finding a barrel', r.finding.gross, 22.8311, 0.0001); // $10m / 438,000
    hand('of the barrels it keeps', r.finding.net, 30.4414, 0.0001); // $10m / 328,500
    hand('netback', r.margin.netback, 39.1353, 0.0001); // 17.14125m / 438,000
  });
  it('a month of a gas well with a plant', () => {
    const m = W.runWell(gassy, { oil: 70, gas: 3 }).months[0];
    hand('gas out of the ground', m.gas, 365_000, 1e-6); // 12,000 * 365 / 12
    hand('gas left to sell', m.dryGas, 292_000, 1e-6); // less 20%
    hand('NGLs', m.ngl, 36_500, 1e-6); // 100 barrels for each of 365 million cubic feet
    hand('sold, in boe', m.boe, 85_166.667, 0.001); // 292,000 / 6 + 36,500
    hand('sales', m.sales, 1.533, 1e-9); // 292,000 * $2.50 = 0.73, and 36,500 * (30% of $70 + $1) = 0.803
    hand('cash', m.cash, 0.9154200, 1e-7); // 1.533 * 0.8 * 0.925 = 1.13442, less 0.0365 to run and 0.1825 to move
  });
  it('energy.basics-02: a first month of 24,000 barrels leaves about $1m', () => {
    const m = W.runWell({ ...flat, oil: { initial: (24_000 * 12) / 365, decline: 0, b: 0 }, running: { monthly: 0, oil: 8 } }, at70).months[0];
    hand('sales', m.sales, 1.68, 1e-9);
    hand('royalty', m.royalty, 0.42, 1e-9);
    hand('production tax', m.taxes, 0.063, 1e-9);
    hand('running costs', m.running, 0.192, 1e-9);
    hand('cash', m.cash, 1.005, 1e-9); // 1.68 - 0.42 - 0.063 - 0.192
  });
  it('energy.basics-05: 40% of the costs and 30% of the sales', () => {
    hand('net revenue interest', W.interests({ working: 0.4, royalty: 0.25 }).net, 0.3); // 40% * 75%
    hand('with all of the working interest', W.interests({ working: 1, royalty: 0.25 }).net, 0.75);
  });
  it('a strip by year', () => {
    const deck = W.strip([68, 65, 63]);
    expect([1, 12, 13, 24, 25, 400].map((m) => W.priceIn(deck, m))).toEqual([68, 68, 65, 65, 63, 63]);
    expect([1, 2, 3, 9].map((m) => W.priceIn([70, 71, 72], m))).toEqual([70, 71, 72, 72]);
  });
});

/** A random well with everything switched on now and then. */
const some = (rng: Rng): W.Well => ({
  name: 'Test well', ...(rng.chance(0.8) ? { oil: { initial: rng.float(300, 1800), decline: rng.float(0.8, 4), b: rng.float(0, 1.3), terminal: 0.07 } } : {}), gas: { initial: rng.float(500, 15_000), decline: rng.float(0.5, 3), b: rng.float(0, 1.3), terminal: 0.06 },
  processing: { yield: rng.float(0, 130), shrink: rng.float(0, 0.25) }, working: rng.float(0.2, 1), royalty: rng.float(0.1, 0.3), differential: { oil: rng.float(-6, 1), gas: rng.float(-1, 0.2) }, severance: { oil: rng.float(0, 0.1), gas: rng.float(0, 0.1) }, adValorem: rng.float(0, 0.03),
  running: { monthly: rng.float(5000, 30_000), oil: rng.float(0, 9), gas: rng.float(0, 0.3) }, moving: { oil: rng.float(0, 3), gas: rng.float(0, 1) }, cost: rng.float(3, 14), wait: rng.int(0, 8), plugging: rng.float(0, 0.3), years: rng.int(5, 50),
});
const prices = (rng: Rng): W.Prices => ({ oil: rng.float(45, 95), gas: rng.float(2, 6) });

describe('what always holds', () => {
  it('sales less everything taken off is the cash, the months make the years, and the interests split the sales', () => {
    expect(many('lines', 40, (rng) => {
      const w = some(rng), r = W.runWell(w, prices(rng)), out: string[] = [];
      for (const m of r.months) if (!near(m.sales - m.royalty - m.taxes - m.running - m.moving, m.cash, 1e-9)) out.push(`month ${m.month}`);
      if (!near(sum(r.years.map((y) => y.cash)), sum(r.months.map((m) => m.cash)), 1e-9) || !near(sum(r.years.map((y) => y.boe)), r.eur, 1e-9)) out.push('years');
      if (!near(sum(r.months.map((m) => m.sales - m.royalty)), (sum(r.months.map((m) => m.sales)) / w.working) * W.interests(w).net, 1e-9)) out.push('interests');
      if (!near(r.margin.sales - r.margin.royalty - r.margin.taxes - r.margin.running - r.margin.moving, r.margin.netback, 1e-9)) out.push('margin');
      if (r.flows.length !== 1 + w.wait! + r.months.length) out.push('timing');
      return [...out, ...broken({ ...r, irr: r.irr ?? 0, payback: r.payback ?? 0 })];
    })).toEqual([]);
  });
  it('at the IRR the well is worth exactly what it cost', () => {
    let found = 0;
    expect(many('irr', 40, (rng) => { const w = some(rng), p = prices(rng), r = W.runWell(w, p); if (r.irr === null) return []; found++; const v = W.valueWell(w, p, { rate: r.irr }).npv; return Math.abs(v) < 1e-6 * w.cost ? [] : [`${v} at ${r.irr}`]; })).toEqual([]);
    expect(found).toBeGreaterThan(25);
  });
  it('sealing the well at the end can leave two rates that fit, and the one on the cash that comes first is the return', () => {
    let found = 0;
    expect(many('quick', 60, (rng) => {
      const w: W.Well = { ...some(rng), cost: rng.float(0.5, 2), wait: 0, plugging: rng.float(0.2, 2) }, p = prices(rng), r = W.runWell(w, p);
      if (r.irr === null) return [];
      found++;
      // Nothing above the return fits: from there on the well is worth less than it cost, however high the rate.
      const worth = (rate: number) => npv(W.perMonth(rate), r.flows);
      return [...(Math.abs(worth(r.irr)) < 1e-6 ? [] : ['does not fit']), ...([1.02, 1.2, 2, 5, 20, 100].every((k) => worth((1 + r.irr!) * k - 1) < 0) ? [] : ['a higher rate fits as well'])];
    })).toEqual([]);
    expect(found).toBeGreaterThan(40);
  });
  it('at the breakeven price the net present value at 10% is zero', () => {
    expect(many('breakeven', 25, (rng) => {
      const w = some(rng), p = prices(rng), of = w.oil && rng.chance(0.5) ? 'oil' as const : 'gas' as const, b = W.breakeven(w, p, { of }).price;
      if (b === null || b === 0) return [];
      const v = W.valueWell(w, { ...p, [of]: b }).npv;
      return Math.abs(v) < 1e-6 ? [] : [`${v} at ${b}`];
    })).toEqual([]);
  });
  it('a higher price is never worse, and a well in a low market is shut sooner', () => {
    expect(many('price', 30, (rng) => {
      const w = some(rng), low = W.runWell(w, { oil: 50, gas: 2.5 }), high = W.runWell(w, { oil: 60, gas: 3 });
      return [...(high.npv > low.npv ? [] : ['worth less']), ...(high.months.length >= low.months.length ? [] : ['shut sooner'])];
    })).toEqual([]);
  });
  it('shutting the well later or sooner would bring in less', () => {
    const w = W.area('midland').well, r = W.runWell(w, W.EXAMPLE_PRICES);
    expect(r.months.at(-1)!.cash).toBeGreaterThan(0);
    const next = W.runWell({ ...w, running: { ...w.running, monthly: 0 } }, W.EXAMPLE_PRICES).months[r.months.length];
    expect(next.cash - w.running.monthly / 1e6).toBeLessThanOrEqual(0);
  });
  it('half of the working interest is half of everything but the return', () => {
    const w = W.area('delaware').well, all = W.runWell(w, W.EXAMPLE_PRICES), part = W.runWell({ ...w, working: 0.5 }, W.EXAMPLE_PRICES);
    expect(part.npv).toBeCloseTo(all.npv / 2, 9);
    expect(part.irr).toBeCloseTo(all.irr!, 9);
    expect(part.eur).toBe(all.eur);
    expect(part.finding.net).toBeCloseTo(all.finding.net, 9);
    expect(part.margin.netback).toBeCloseTo(all.margin.netback, 9);
  });
  it('waiting costs money, and drilling later only matters when the price is not flat', () => {
    const w = W.area('eagle-ford').well, now = W.valueWell(w, W.EXAMPLE_PRICES).npv;
    expect(W.valueWell({ ...w, wait: 12 }, W.EXAMPLE_PRICES).npv).toBeLessThan(now);
    expect(W.valueWell(w, W.EXAMPLE_PRICES, { after: 36 }).npv).toBe(now);
    const falling = { ...W.EXAMPLE_PRICES, oil: W.strip([75, 70, 65, 60]) };
    expect(W.valueWell(w, falling, { after: 36 }).npv).toBeLessThan(W.valueWell(w, falling).npv);
    expect(W.valueWell(w, falling, { after: 36 }).npv).toBeCloseTo(W.valueWell(w, { ...falling, oil: 60 }).npv, 9);
  });
  it('a well that waits a year sells at next year’s price', () => {
    const p = { ...at70, oil: W.strip([75, 60]) };
    hand('no wait', W.runWell(flat, p).months[0].sales, 2.7375, 1e-9); // 36,500 * $75
    hand('a year of waiting', W.runWell({ ...flat, wait: 12 }, p).months[0].sales, 2.19, 1e-9); // 36,500 * $60
  });
  it('gas below zero is a cost, and no tax comes back on it', () => {
    const w: W.Well = { ...flat, gas: { initial: 3600, decline: 0, b: 0 } }, r = W.runWell(w, { oil: 70, gas: -1 }).months[0], none = W.runWell(flat, at70).months[0];
    expect(r.taxes).toBeCloseTo(none.taxes, 12);
    expect(r.cash).toBeCloseTo(none.cash - ((3600 * 365) / 12) * 0.75e-6, 9); // the royalty owner bears a quarter of it
  });
  it('a well is shut in the month it stops paying, and its life ends there', () => {
    // 1,200 a day that halves every year. A barrel leaves $70 * 0.7125 - $8 = $41.875, so $100,000 a month takes 2,388.1 barrels, or 78.5 a day. The rate gets there after 3.93 halvings, which is in month 48.
    const r = W.runWell({ ...flat, oil: { initial: 1200, decline: Math.LN2, b: 0 }, years: 10 }, at70), rate = (month: number) => 1200 * 0.5 ** (month / 12);
    expect(r.months).toHaveLength(47); hand('years', r.life, 47 / 12, 1e-12); expect(rate(46.5)).toBeGreaterThan(78.5); expect(rate(47.5)).toBeLessThan(78.5);
    expect(r.steps[0].say).toBe(`The well runs for 3.9 years and makes ${Math.round(r.eur).toLocaleString('en-US')} barrels of oil equivalent. Then it stops paying for itself, or the forecast ends.`);
  });
  it('a well that never pays is not run, and has no IRR or payback', () => {
    const r = W.runWell(flat, { oil: 10, gas: 0 });
    expect(r).toMatchObject({ life: 0, eur: 0, irr: null, payback: null, npv: -10 });
    expect(broken({ ...r, irr: 0, payback: 0 })).toEqual([]);
    expect(W.breakeven({ ...flat, cost: 500 }, at70).price).toBeNull();
  });
  it('a month at the monthly rate, twelve times, is a year', () => { expect((1 + W.perMonth(0.1)) ** 12).toBeCloseTo(1.1, 12); expect(npv(W.perMonth(0.1), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 110])).toBeCloseTo(100, 9); });
});

describe('the made-up wells', () => {
  it('are the size of real ones', () => {
    for (const a of W.AREAS.filter((x) => x.well.cost > 0)) {
      const r = W.runWell(a.well, W.EXAMPLE_PRICES), b = W.breakeven(a.well, W.EXAMPLE_PRICES);
      expect(r.irr!, a.id).toBeGreaterThan(0.12);
      expect(r.irr!, a.id).toBeLessThan(0.9);
      if (b.of === 'oil') { expect(b.price!, a.id).toBeGreaterThan(35); expect(b.price!, a.id).toBeLessThan(60); }
      else { expect(b.price!, a.id).toBeGreaterThan(2.2); expect(b.price!, a.id).toBeLessThan(3.5); }
    }
  });
  it('have clean words, and no price or person in them', () => {
    expect(sentences(W.AREAS.map((a) => a.what))).toEqual([]);
    expect(new Set(W.AREAS.map((a) => a.id)).size).toBe(W.AREAS.length);
    expect(complaint(() => W.area('nowhere'))).toContain('no such area');
  });
  it('explain themselves', () => {
    for (const a of W.AREAS) for (const p of [W.EXAMPLE_PRICES, { oil: 45, gas: 2 }]) {
      const r = W.runWell(a.well, p);
      wellWritten(r.steps, a.id);
      if (r.months.length) wellWritten(W.monthSteps(r, 1), a.id);
      if (a.well.cost) wellWritten(W.breakeven(a.well, p).steps, a.id);
    }
    wellWritten(W.interests({ working: 0.4, royalty: 0.25 }).steps);
    wellWritten(W.interests({ working: 1, royalty: 0.2 }).steps);
  });
});

describe('tables and charts', () => {
  it('the table adds up across and down', () => {
    const r = W.runWell(W.area('delaware').well, W.EXAMPLE_PRICES), t = W.wellTable(r.years), rows = t.rows.map((x) => x.slice(1) as number[]);
    for (const x of rows) expect(sum(x.slice(0, -1))).toBeCloseTo(x.at(-1)!, 9);
    for (let c = 0; c < rows[0].length; c++) expect(sum(rows.slice(0, 5).map((x) => x[c]))).toBeCloseTo(rows[5][c], 9);
    expect(t.head).toHaveLength(rows[0].length + 1);
  });
  it('the running total crosses zero in the payback month', () => {
    const r = W.runWell(W.area('delaware').well, W.EXAMPLE_PRICES), c = W.paybackChart(r);
    if (c.kind !== 'line') throw new Error('a line');
    const first = c.series[0].values.findIndex((v) => v >= 0);
    expect(first - r.well.wait!).toBe(r.payback);
  });
  it('a row of prices', () => { const t = W.priceTable(flat, at70, [40, 50, 70]); expect(t.map((x) => x.npv > 0)).toEqual([false, true, true]); expect(t[2].npv).toBeCloseTo(6.2849, 3); });
});
