/** Producer metrics: the interview questions worked out on paper, then what has to hold for any producer. */
import { describe, expect, it } from 'vitest';
import * as M from '~/finance/energy/metrics';
import { PRODUCERS, runNav } from '~/finance/energy/nav';
import { MCF_PER_BOE } from '~/finance/energy/units';
import { broken, complaint, many, near } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

describe('EBITDAX by hand', () => {
  it('energy.metrics-01: the same company under both kinds of accounting', () => {
    // Sales 1,000 less costs 380. Successful efforts charges 60 of dry holes and exploration right away and full cost puts it in DD&A.
    const se = M.ebitdax({ netIncome: 180, interest: 40, tax: 60, dda: 280, exploration: 60 }), fc = M.ebitdax({ netIncome: 210, interest: 40, tax: 70, dda: 300 });
    hand('EBITDA, successful efforts', se.ebitda, 560); // 180 + 40 + 60 + 280 = 620 - 60
    hand('EBITDAX, successful efforts', se.ebitdax, 620);
    hand('EBITDA, full cost', fc.ebitda, 620); // 210 + 40 + 70 + 300
    hand('EBITDAX, full cost', fc.ebitdax, 620);
    wellWritten([...se.steps, ...fc.steps]);
  });
  it('a write-down, a paper gain on hedges and stock pay', () => {
    const x = M.ebitdax({ netIncome: -100, interest: 50, tax: -30, dda: 400, exploration: 20, impairment: 200, paperHedgeLoss: -45, stockPay: 25 });
    hand('EBITDA', x.ebitda, 320); // -100 + 50 - 30 + 400
    hand('EBITDAX', x.ebitdax, 495); // 320 + 20 + 200 - 45
    hand('with stock pay', x.withStockPay, 520);
    expect(x.steps[1].say).toContain('Take out the paper gain');
    wellWritten(x.steps);
    if (x.table.type !== 'table') throw new Error('a table');
    expect(x.table.rows.at(-1)).toEqual(['EBITDAX', '$495.0m']);
    expect(x.table.rows[x.table.totals![0] as number][0]).toBe('EBITDA');
  });
});

describe('multiples by hand', () => {
  it('energy.metrics-03: five numbers from one company', () => {
    const m = M.multiples({ equity: 4000, netDebt: 1000, ebitdax: 1250, production: 100_000, proved: 500, price: 40, nav: 50, freeCash: 400 }), of = (id: M.MeasureId) => m.measures.find((x) => x.id === id)?.value;
    hand('enterprise value', m.ev, 5000);
    hand('EV to EBITDAX', of('evEbitdax'), 4);
    hand('EV for a flowing boe', of('evFlowing'), 50_000); // 5,000,000,000 / 100,000
    hand('EV for a proved boe', of('evProved'), 10);
    hand('price to NAV', of('priceNav'), 0.8);
    hand('free cash flow yield', of('freeCashYield'), 0.1);
    hand('debt to EBITDAX', of('debtEbitdax'), 0.8);
    wellWritten(m.steps);
  });
  it('energy.metrics-04: the dearer barrel is the cheaper one', () => {
    const slow = M.flowingBarrel({ paid: 50_000, production: 20_000, margin: 40, decline: 0.12 }), fast = M.flowingBarrel({ paid: 25_000, production: 20_000, margin: 15, decline: 0.35 });
    hand('price', slow.price, 1000);
    hand('cash', slow.cash, 292); // 7.3m barrels * 40
    hand('multiple', slow.multiple, 1000 / 292, 1e-12); // 3.42x
    hand('worth', slow.worth, 1327.27, 0.005); // 292 / 0.22
    hand('cash of the other', fast.cash, 109.5); // 7.3 * 15
    hand('multiple of the other', fast.multiple, 4.5662, 0.0001); // 500 / 109.5
    hand('worth of the other', fast.worth, 243.33, 0.005); // 109.5 / 0.45
    expect(slow.steps.at(-1)!.say).toContain('more than the price');
    expect(fast.steps.at(-1)!.say).toContain('short of the price');
    wellWritten([...slow.steps, ...fast.steps]);
  });
  it('energy.finance-03: what the acres cost once the wells are taken out', () => {
    const at = (perFlowing: number) => M.landPrice({ price: 900, production: 10_000, perFlowing, acres: 20_000, locations: 200 }), d = at(40_000);
    hand('for the wells', d.flowing, 400);
    hand('for the land', d.land, 500);
    hand('an acre', d.perAcre, 25_000); // 500,000,000 / 20,000
    hand('the headline', d.headline, 45_000);
    hand('a well still to drill', d.perLocation, 2.5);
    hand('an acre at $30,000', at(30_000).perAcre, 30_000); // (900 - 300) / 20,000
    hand('an acre at $50,000', at(50_000).perAcre, 20_000);
    expect(M.landPrice({ price: 300, production: 10_000, perFlowing: 40_000, acres: 1000 }).steps[1].say).toContain('for nothing');
    wellWritten([...d.steps, ...at(50_000).steps]);
  });
});

describe('one barrel by hand', () => {
  it('energy.metrics-05: a netback at $70 and at $50', () => {
    const at = (benchmark: number) => M.netback({ benchmark, discount: 2, royalty: 0.25, tax: 0.05, running: 9, moving: 3 }), n = at(70);
    hand('netback', n.netback, 36.45); // 68 - 17 - 2.55 - 9 - 3
    hand('at $50', at(50).netback, 22.2); // 48 - 12 - 1.80 - 12
    hand('running cost for each barrel owned', n.runningPerNet, 12); // 9 / 0.75
    hand('for each barrel owned', n.perNet, 48.6); // 36.45 / 0.75
    hand('breakeven', n.breakeven, 12 / 0.7125 + 2, 1e-12); // $18.84
    hand('at the breakeven', M.netback({ benchmark: n.breakeven, discount: 2, royalty: 0.25, tax: 0.05, running: 9, moving: 3 }).netback, 0, 1e-12);
    wellWritten([...n.steps, ...at(50).steps, ...M.netback({ benchmark: 60, discount: -1.5, royalty: 0.2, tax: 0.05, running: 10 }).steps, ...M.netback({ benchmark: 15, royalty: 0.2, tax: 0.05, running: 20 }).steps]);
  });
  it('energy.price-03: a day of sales when gas is worth something, and when it is worth less than nothing', () => {
    const at = (gas: number) => M.dailySales({ oil: 1000, gas: 3000 }, { oil: 70, gas }), good = at(3), bad = at(-1);
    hand('with gas at $3', good.total, 79_000); // 70,000 + 9,000
    hand('with gas at -$1', bad.total, 67_000); // 70,000 - 3,000
    hand('gas as a share of the barrels', good.rows[1].ofVolume, 1 / 3, 1e-12); // 500 of 1,500 boe
    hand('gas as a share of the money', good.rows[1].ofSales, 9 / 79, 1e-12);
    hand('NGLs at 30% of oil', M.dailySales({ oil: 1000, ngl: 100 }, { oil: 70, gas: 3 }).total, 72_100);
    wellWritten([...good.steps, ...bad.steps, ...M.dailySales({ gas: 50_000 }, { oil: 70, gas: 3 }).steps, ...M.dailySales({ gas: 50_000 }, { oil: 70, gas: -0.5 }).steps]);
  });
  it('an all-in cost', () => {
    const c = M.allInCost(45, { running: 8, moving: 3, taxes: 3.5, overhead: 2.5, interest: 2, finding: 14 });
    hand('cash cost', c.cash, 19);
    hand('all-in cost', c.allIn, 33);
    hand('left', c.margin, 12);
    wellWritten(c.steps); wellWritten(M.allInCost(30, { running: 8, taxes: 3.5, overhead: 2.5, interest: 2, finding: 14 }).steps);
    if (c.table.type !== 'table') throw new Error('a table');
    expect(c.table.totals!.map((i) => c.table.type === 'table' && c.table.rows[i as number][0])).toEqual(['Cash cost', 'All-in cost']);
  });
  it('the netback table has its last line in bold whatever is in it', () => {
    for (const x of [{}, { discount: 2 }, { moving: 3 }, { discount: 2, moving: 3 }]) {
      const t = M.netback({ benchmark: 70, royalty: 0.2, tax: 0.05, running: 9, ...x }).table;
      if (t.type !== 'table') throw new Error('a table');
      expect(t.rows[t.totals![0] as number][0]).toBe('Netback');
      expect(t.totals![0]).toBe(t.rows.length - 1);
    }
  });
});

describe('standing still by hand', () => {
  it('energy.decline-03: what 100,000 barrels a day cost to keep', () => {
    const s = M.standStill({ production: 100_000, decline: 0.3, perFlowing: 20_000, ebitdax: 1000 }), half = M.standStill({ production: 100_000, decline: 0.15, perFlowing: 20_000, ebitdax: 1000 });
    hand('lost', s.lost, 30_000);
    hand('capital', s.capital, 600);
    hand('left', s.left, 400);
    hand('half the decline', half.capital, 300);
    hand('left', half.left, 700);
    const c = M.capitalEfficiency({ spent: 700, start: 100_000, end: 105_000, decline: 0.3 });
    hand('new barrels', c.added, 35_000);
    hand('cost of each', c.perFlowing, 20_000);
    wellWritten([...s.steps, ...half.steps, ...c.steps, ...M.standStill({ production: 50_000, decline: 0.4, perFlowing: 25_000, ebitdax: 300 }).steps]);
  });
});

describe('the comps table', () => {
  const c = M.energyComps(M.PEERS);
  it('medians by hand', () => {
    // EV to EBITDAX: 11,500/2,450 = 4.694, 5,660/1,420 = 3.986, 3,250/705 = 4.610, 9,120/1,750 = 5.211, 1,520/610 = 2.492. The middle one is 4.610.
    hand('EV to EBITDAX', c.median.evEbitdax, 3250 / 705);
    // EV for each flowing boe: 53,488, 47,966, 46,429, 17,208, 24,918.
    hand('EV for each flowing boe', c.median.evFlowing, 3250e6 / 70_000, 1e-6);
    // Price to NAV: 48/56 = 0.857, 26/36 = 0.722, 22/30.46 = 0.722, 31/35 = 0.886, 14/21 = 0.667.
    hand('price to NAV', c.median.priceNav, 22 / 30.46, 0.0001);
  });
  it('a target at the median', () => {
    const v = M.valueAt({ ebitdax: 500, production: 40_000, proved: 200, netDebt: 400, shares: 50, oil: 0.5, decline: 0.3 }, { evEbitdax: 4, evFlowing: 45_000, evProved: 9.5, priceNav: null, freeCashYield: null, debtEbitdax: null });
    hand('on EBITDAX', v.rows[0].perShare, 32); // (2,000 - 400) / 50
    hand('on flowing barrels', v.rows[1].perShare, 28); // (1,800 - 400) / 50
    hand('on proved reserves', v.rows[2].perShare, 30); // (1,900 - 400) / 50
    wellWritten(v.steps);
  });
  it('the made-up producers hang together', () => {
    for (const p of M.PEERS) {
      const m = M.multiples(p), margin = (p.ebitdax * 1e6) / (p.production * 365);
      expect(margin, p.name).toBeGreaterThan(6);
      expect(margin, p.name).toBeLessThan(40);
      expect(m.measures.length, p.name).toBe(6);
      expect(Math.abs(p.equity / p.price! - Math.round(p.equity / p.price! / 5) * 5), `${p.name}: a round number of shares`).toBeLessThan(1e-9);
      wellWritten(m.steps, p.name);
    }
    // The one that is also in nav.ts is the same company there.
    const [n] = PRODUCERS, peer = M.PEERS.find((p) => p.name === n.name)!;
    expect(peer).toMatchObject({ production: n.base.rate, netDebt: n.debt - n.cash, equity: n.price! * n.shares, price: n.price });
    expect(peer.nav).toBeCloseTo(runNav(n, { oil: 70, gas: 3.5 }).perShare, 2);
    const sales = n.base.mix.oil * 68.5 + n.base.mix.gas * MCF_PER_BOE * 2.25 + n.base.mix.ngl * 21, cash = ((sales * (1 - n.base.taxes) - n.base.perBoe) * n.base.rate * 365) / 1e6 - n.base.yearly! - n.overhead.yearly;
    expect(Math.abs(peer.ebitdax - cash), `about ${cash}`).toBeLessThan(5);
  });
  it('writes a table with the median on its last line', () => { const t = c.table; if (t.type !== 'table') throw new Error('a table'); expect(t.rows).toHaveLength(M.PEERS.length + 1); expect(t.rows.at(-1)![0]).toBe('Median'); expect(t.rows.every((r) => r.length === t.head!.length)).toBe(true); });
  it('says so when a producer has more cash than debt', () => { const x = M.energyComps([{ ...M.PEERS[0], netDebt: -100 }]); expect(JSON.stringify(x.table)).toContain('net cash'); wellWritten(M.multiples({ ...M.PEERS[0], netDebt: -100 }).steps); });
  it('has no multiple for a producer that holds more cash than its shares cost', () => {
    const co = { equity: 100, netDebt: -500, ebitdax: 400, production: 40_000, proved: 150 }, m = M.multiples(co);
    expect(m.ev).toBe(-400);
    expect(m.measures).toEqual([]);
    wellWritten(m.steps);
    // It stands in the table with its value, and it does not pull the median down.
    const x = M.energyComps([...M.PEERS, { ...M.PEERS[0], ...co, price: undefined, nav: undefined, freeCash: undefined, name: 'Test' }]);
    expect(x.rows.at(-1)!.values.evEbitdax).toBeNull();
    expect(x.median.evEbitdax).toBe(c.median.evEbitdax);
  });
});

describe('what always holds', () => {
  it('adding back cannot change what was never charged, and all numbers are numbers', () => {
    expect(many('ebitdax', 60, (rng) => {
      const ex = rng.float(0, 80), base = { netIncome: rng.float(-100, 300), interest: rng.float(0, 60), tax: rng.float(-20, 90), dda: rng.float(50, 400) }, se = M.ebitdax({ ...base, exploration: ex }), out = broken(se);
      if (!near(se.ebitdax - se.ebitda, ex)) out.push('exploration');
      const p = rng.float(20_000, 200_000), d = rng.float(0.05, 0.6), f = rng.float(10_000, 40_000), s = M.standStill({ production: p, decline: d, perFlowing: f });
      // Spending exactly that much at that cost leaves production flat.
      if (!near(M.capitalEfficiency({ spent: s.capital, start: p, end: p, decline: d }).perFlowing, f)) out.push('standing still');
      const price = rng.float(30, 90), n = M.netback({ benchmark: price, royalty: rng.float(0.1, 0.3), tax: rng.float(0.03, 0.1), running: rng.float(4, 15), moving: rng.float(0, 5) });
      if ((n.netback > 0) !== (price > n.breakeven)) out.push('breakeven');
      return out;
    })).toEqual([]);
  });
  it('inputs that make no sense get a sentence', () => { for (const f of [() => M.ebitdax({ netIncome: 1, interest: -1, tax: 0, dda: 0 }), () => M.multiples({ equity: 1, netDebt: 0, ebitdax: 0, production: 1, proved: 1 }), () => M.landPrice({ price: 1, production: 1, perFlowing: 1, acres: 0 }), () => M.netback({ benchmark: 2, discount: 3, royalty: 0.2, tax: 0, running: 1 }), () => M.capitalEfficiency({ spent: 1, start: 100, end: 10, decline: 0.1 }), () => M.energyComps([]), () => M.standStill({ production: 1, decline: 2, perFlowing: 1 })]) expect(complaint(f)).not.toBe(''); });
  it('what each measure misses is a whole sentence', () => wellWritten(Object.entries(M.MISSES).map(([label, say]) => ({ label, say, value: 1, unit: 'num' }))));
});
