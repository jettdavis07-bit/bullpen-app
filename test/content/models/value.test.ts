/** The valuation models: what holds for all of them, and their numbers against the engines the drills use, or a sum worked out here in another way. */
import { describe, expect, it } from 'vitest';
import * as page from '~/content/models/dcf/_page';
import * as fiveYears from '~/content/models/dcf/five-years';
import * as freeCash from '~/content/models/dcf/free-cash';
import * as rate from '~/content/models/dcf/wacc';
import { models as whole } from '~/content/models/dcf/whole';
import * as share from '~/content/models/ev/share-price';
import { reading, shows } from '~/content/models/kit';
import * as comps from '~/content/models/val/comps';
import * as cross from '~/content/models/val/cross-check';
import * as football from '~/content/models/val/football';
import * as twelve from '~/content/models/val/last-twelve';
import { Rng } from '~/core/rng';
import { bridge } from '~/finance/bridge';
import { project, runDcf, sensitivity } from '~/finance/dcf';
import { atOffer, diluted } from '~/finance/dilution';
import { footballField } from '~/finance/field';
import { calendarize, ltm, statsOf } from '~/finance/multiples';
import { costOfEquity, peerBeta, wacc } from '~/finance/wacc';
import { Book } from '~/sheet/engine';
import { holds, made } from './_all';

holds([...share.models, ...twelve.models, ...comps.models, ...freeCash.models, ...rate.models, ...fiveYears.models, ...whole, ...football.models, ...cross.models]);

const seeds = (n: number): Rng[] => Array.from({ length: n }, (_, i) => new Rng(`numbers ${i}`));

describe('from a share price to enterprise value', () => {
  it('counts shares and claims the way our engine does', () => {
    for (const rng of seeds(8)) {
      const c = share.draw(rng), { n } = reading(share.build(c));
      const stack = { basicShares: c.basic, rsus: c.rsus, options: c.grants.map((g) => ({ count: g.count, strike: g.strike })) }, now = diluted(stack, c.price), offer = atOffer(stack, c.price, c.premium);
      expect(n('diluted')).toBeCloseTo(now.shares, 9);
      const b = bridge({ equity: now.shares * c.price, debt: c.debt, preferred: c.preferred, nci: c.nci, cash: c.cash });
      expect(n('ev')).toBeCloseTo(b.ev, 6);
      expect(n('offer')).toBeCloseTo(offer.price, 9); expect(n('offer_shares')).toBeCloseTo(offer.at.shares, 9); expect(n('offer_equity') - n('equity')).toBeCloseTo(offer.premiumPaid, 6);
    }
  });
});

describe('last twelve months', () => {
  it('agrees with our engine, and with a sum by quarters', () => {
    for (const rng of seeds(8)) {
      const r = twelve.draw(rng), { n } = reading(twelve.build(r));
      expect(n('revenue', 'ltm')).toBeCloseTo(ltm({ fiscalYear: r.year[0], thisYear: r.now[0], lastYear: r.before[0] }).value, 9);
      expect(n('adjusted', 'ltm')).toBeCloseTo(r.year[1] - r.before[1] + r.now[1] + r.charge, 9);
      for (const v of r.rivals) {
        expect(n(v.key, 'calendar'), v.name).toBeCloseTo(v.month === 12 ? v.first : calendarize({ yearEnd: v.month, first: v.first, second: v.second }).value, 9);
        expect(n(v.key, 'fair')).toBeCloseTo(v.ev / n(v.key, 'calendar'), 9);
      }
    }
  });
  it('tells the story its words tell', () => {
    for (const rng of seeds(40)) {
      const r = twelve.draw(rng), { n } = reading(twelve.build(r)), reported = n('ebitda', 'ltm') / n('revenue', 'ltm');
      // The closing hides a better year: the margin falls as reported and rises once the cost is put back.
      expect(reported).toBeLessThan(n('margin_year')); expect(n('margin')).toBeGreaterThan(n('margin_year')); expect(n('fresh')).toBeLessThan(n('stale'));
      for (const v of r.rivals) if (v.month < 12) expect(n(v.key, 'fair')).toBeLessThan(n(v.key, 'raw')); else expect(n(v.key, 'fair')).toBe(n(v.key, 'raw'));
    }
  });
});

describe('comparable companies', () => {
  it('has the quartiles our engine finds, and lands where it lands', () => {
    for (const rng of seeds(8)) {
      const p = comps.draw(rng), { n } = reading(comps.build(p)), xs = p.peers.map((q) => (q.price * q.shares + q.netDebt) / q.next), s = statsOf(xs);
      expect(n('median', 'to_next')).toBeCloseTo(s.median, 9); expect(n('q1', 'to_next')).toBeCloseTo(s.q1, 9); expect(n('q3', 'to_next')).toBeCloseTo(s.q3, 9); expect(n('mean', 'to_next')).toBeCloseTo(s.mean, 9);
      expect(n('per_share', 'mid')).toBeCloseTo((s.median * p.next - p.netDebt) / p.shares, 9);
    }
  });
  it('has one company that stands out and moves only the average', () => {
    for (const rng of seeds(60)) {
      const p = comps.draw(rng), { n } = reading(comps.build(p)), at = (key: string): number => n(key, 'to_next'), rest = p.peers.filter((q) => q.key !== p.hot).map((q) => at(q.key)), without = statsOf(rest);
      expect(at(p.hot), 'nothing comes near it').toBeGreaterThan(Math.max(...rest) + 4);
      expect(at('mean') - at('median')).toBeGreaterThan(0.4);
      expect(Math.abs(at('median') - without.median), 'the median hardly moves').toBeLessThan(0.75);
      expect(at('mean') - without.mean, 'the average does').toBeGreaterThan(0.75);
      expect(n('per_share', 'low')).toBeGreaterThan(10); expect(n('per_share', 'high')).toBeLessThan(90);
      for (const q of p.peers) expect(q.shares).toBeGreaterThan(8);
    }
  });
});

describe('a comps page with mistakes', () => {
  it('shows every one of them, and gives hints that are true', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const run = made(comps.models[1], seed), start = new Book(run.start), at = (row: number, col: number): number => start.value({ sheet: 'Model', row, col }) as number, [ev, next, , mid] = run.planted!.map((p) => p.at);
      expect(shows(run), `${seed}`).toBe(true);
      expect(at(ev.row, ev.col), 'below the equity value').toBeLessThan(at(ev.row, 2) * at(ev.row, 3));
      expect(at(next.row, next.col)).toBe(at(next.row, next.col - 1));
      expect(at(mid.row + 1, mid.col), 'the middle price is out of line').toBeGreaterThan(at(mid.row + 1, mid.col + 1));
    }
  });
});

describe('from EBITDA to free cash flow', () => {
  it('is what the forecast in our DCF engine says', () => {
    for (const rng of seeds(8)) {
      const c = freeCash.draw(rng), { n } = reading(freeCash.build(c));
      const years = project({ revenue: c.revenue, years: 5, growth: c.growth, ebitdaMargin: c.margin, da: [c.da], capex: c.capex, workingCapital: [c.nwc], tax: c.tax });
      years.forEach((y, i) => {
        const at = 2027 + i;
        expect(n('ebit', at)).toBeCloseTo(y.ebit, 6); expect(-n('taxes', at)).toBeCloseTo(y.taxes, 6); expect(-n('capex', at)).toBeCloseTo(y.capex, 6); expect(-n('tied', at)).toBeCloseTo(y.workingCapital, 6); expect(n('fcf', at)).toBeCloseTo(y.flow, 6);
        expect(n('to_owners', at)).toBeCloseTo(y.flow - c.interest[i] * 0.75, 6);
      });
    }
  });
  it('gets better as the company buys less', () => {
    for (const rng of seeds(40)) {
      const { n } = reading(freeCash.build(freeCash.draw(rng)));
      expect(n('fcf', 2027)).toBeGreaterThan(0); expect(n('kept', 2031)).toBeGreaterThan(n('kept', 2027) + 0.05); expect(n('kept', 2031)).toBeLessThan(0.65); expect(n('ebitda', 2027)).toBeGreaterThan(n('ebitda', 2026));
    }
  });
});

describe('a discount rate from peers', () => {
  it('agrees with our engines for the beta, the cost of equity and the blend', () => {
    for (const rng of seeds(8)) {
      const r = rate.draw(rng), { n } = reading(rate.build(r)), D = r.weight, E = 1 - r.weight;
      const b = peerBeta(r.peers.map((p) => ({ ...p, tax: r.tax })), { debt: D, equity: E, tax: r.tax }), ke = costOfEquity({ riskFree: r.riskFree, beta: b.beta, premium: r.premium, size: r.size });
      expect(n('median', 'asset')).toBeCloseTo(b.median, 9); expect(n('own_beta')).toBeCloseTo(b.beta, 9); expect(n('equity_cost')).toBeCloseTo(ke, 9);
      expect(n('wacc')).toBeCloseTo(wacc({ equity: E, debt: D, costOfEquity: ke, costOfDebt: r.debtCost, tax: r.tax }).value, 9);
    }
  });
  it('stays where real discount rates are, and tells the story its words tell', () => {
    for (const rng of seeds(60)) {
      const r = rate.draw(rng), w = rate.build(r), { n, book } = reading(w), t = w.tables.mix, cell = (i: number, col: number): number => book.value({ sheet: 'Model', row: t.top + 1 + i, col: t.left + col }) as number;
      expect(n('wacc')).toBeGreaterThan(0.075); expect(n('wacc')).toBeLessThan(0.125); expect(n('equity_cost')).toBeGreaterThan(n('debt_cost') + 0.015);
      expect(n('median', 'beta')).toBeGreaterThan(n('median', 'asset')); expect(n('own_beta')).toBeGreaterThan(n('median', 'asset'));
      for (const p of r.peers) { expect(n(p.key, 'asset')).toBeGreaterThan(0.7); expect(n(p.key, 'asset')).toBeLessThan(1.3); }
      // The blend hardly moves from no debt to half debt, and the cost of equity moves a lot.
      const equity = [0, 1, 2, 3, 4, 5].map((i) => cell(i, 2)), blend = [0, 1, 2, 3, 4, 5].map((i) => cell(i, 3));
      expect(equity[5] - equity[0]).toBeGreaterThan(0.025); expect(blend[0] - blend[5]).toBeGreaterThan(0.001); expect(blend[0] - blend[5]).toBeLessThan((equity[5] - equity[0]) / 2);
    }
  });
});

describe('a DCF over five years', () => {
  it('is what our DCF engine says, both ways, and in every cell of the table', () => {
    for (const rng of seeds(8)) {
      const c = fiveYears.draw(rng), w = fiveYears.build(c), { n, book } = reading(w);
      const input = { forecast: c.fcf, rate: c.wacc, terminal: { growth: c.growth, multiple: c.multiple, metric: c.ebitda[4] }, claims: { debt: c.netDebt }, stack: { basicShares: c.shares } }, v = runDcf(input);
      expect(n('sum_pv')).toBeCloseTo(v.forecastPresent, 6);
      for (const [col, by] of [['forever', v.byGrowth!], ['sold', v.byMultiple!]] as const) {
        expect(n('tv', col)).toBeCloseTo(by.value, 6); expect(n('tv_pv', col)).toBeCloseTo(by.present, 6); expect(n('ev', col)).toBeCloseTo(by.ev, 6); expect(n('per_share', col)).toBeCloseTo(by.price!, 9);
      }
      expect(n('implied_multiple')).toBeCloseTo(v.byGrowth!.multiple!, 9); expect(n('implied_growth')).toBeCloseTo(v.byMultiple!.growth!, 9);
      const t = w.tables.grid, five = [-2, -1, 0, 1, 2], g = sensitivity({ ...input, terminal: { growth: c.growth } }, 'rate', five.map((i) => c.wacc + i * 0.005), 'terminalGrowth', five.map((i) => c.growth + i * 0.005));
      five.forEach((_, i) => five.forEach((__, j) => expect(book.value({ sheet: 'Model', row: t.top + 1 + i, col: t.left + 1 + j })).toBeCloseTo(g.values[i][j]!, 6)));
    }
  });
  it('keeps to numbers a coffee company could have', () => {
    for (const rng of seeds(60)) {
      const c = fiveYears.draw(rng), { n } = reading(fiveYears.build(c));
      expect(n('implied_multiple')).toBeGreaterThan(5); expect(n('implied_multiple')).toBeLessThan(14); expect(Math.abs(n('implied_multiple') - c.multiple)).toBeGreaterThan(0.4);
      expect(n('implied_growth')).toBeGreaterThan(-0.02); expect(n('implied_growth')).toBeLessThan(0.05);
      expect(n('tv_share', 'forever')).toBeGreaterThan(0.6); expect(n('tv_share', 'forever')).toBeLessThan(0.88);
      expect(n('per_share', 'sold')).toBeGreaterThan(8); expect(n('upside')).toBeGreaterThan(-0.3); expect(n('upside')).toBeLessThan(0.9);
    }
  });
});

describe('a football field', () => {
  it('finds the range our engine finds, with the offer inside it', () => {
    for (const rng of seeds(60)) {
      const c = football.draw(rng), { n } = reading(football.build(c)), each = (ev: number): number => (ev - c.netDebt) / c.shares;
      const f = footballField([{ label: 'Peers', low: each(c.peers[0] * c.next), high: each(c.peers[1] * c.next) }, { label: 'Deals', low: each(c.deals[0] * c.last), high: each(c.deals[1] * c.last) }, { label: 'DCF', low: each(c.dcf[0]), high: each(c.dcf[1]) }], { against: { value: c.offer } });
      expect(f.overlap!.by).toHaveLength(3);
      expect(n('from')).toBeCloseTo(f.overlap!.low, 9); expect(n('to')).toBeCloseTo(f.overlap!.high, 9);
      expect(c.offer).toBeGreaterThan(n('from')); expect(c.offer).toBeLessThan(n('to'));
      // The words say that deals cost more than the market does, that the offer is a real premium, and that it is within what past deals paid.
      expect(n('deals', 'ev_low')).toBeGreaterThan(n('peers', 'ev_low')); expect(n('deals', 'ev_high')).toBeGreaterThan(n('peers', 'ev_high'));
      expect(n('premium')).toBeGreaterThan(0.15); expect(n('premium')).toBeLessThan(0.45); expect(n('offer_ltm')).toBeGreaterThan(c.deals[0]); expect(n('offer_ltm')).toBeLessThan(c.deals[1]);
      expect(c.year[0]).toBeLessThan(c.price); expect(c.year[1]).toBeGreaterThan(c.price);
      expect(n('f_dcf', 'high') / n('f_dcf', 'low')).toBeGreaterThan(c.dcf[1] / c.dcf[0]);
    }
  });
});

describe('comps against a DCF', () => {
  it('has both answers right, and the growth that would make them agree', () => {
    for (const rng of seeds(40)) {
      const c = cross.draw(rng), { n } = reading(cross.build(c)), value = (g: number) => runDcf({ forecast: c.fcf, rate: c.wacc, terminal: { growth: g }, claims: { debt: c.netDebt }, stack: { basicShares: c.shares } }), s = statsOf(c.peers.map((p) => p.value / p.ebitda));
      expect(n('per_share', 'dcf')).toBeCloseTo(value(c.g).price!, 6);
      expect(n('per_share', 'mid')).toBeCloseTo((s.median * c.ebitda[0] - c.netDebt) / c.shares, 9); expect(n('per_share', 'low')).toBeCloseTo((s.q1 * c.ebitda[0] - c.netDebt) / c.shares, 9);
      // Put into the DCF, the slower growth gives exactly the peers' price.
      expect(value(n('slow')).price!).toBeCloseTo(n('per_share', 'mid'), 6);
      expect(n('slow')).toBeLessThan(c.g - 0.003); expect(n('slow')).toBeGreaterThan(-0.005); expect(n('gap')).toBeGreaterThan(0.05); expect(n('gap')).toBeLessThan(0.4);
      expect(n('implied')).toBeGreaterThan(6); expect(n('implied')).toBeLessThan(14); expect(n('per_share', 'low')).toBeGreaterThan(8);
    }
  });
});

describe('a whole DCF', () => {
  const engine = (c: page.Firm, more = 0) => {
    const ke = costOfEquity({ riskFree: c.riskFree, beta: c.beta, premium: c.premium }), blend = wacc({ equity: 1 - c.weight, debt: c.weight, costOfEquity: ke, costOfDebt: c.debtCost, tax: c.tax }).value;
    return { blend, v: runDcf({ forecast: { revenue: c.revenue, years: 5, growth: c.growth, ebitdaMargin: c.margin, da: [c.da], capex: c.capex, workingCapital: [c.nwc], tax: c.tax }, rate: blend + more, terminal: { growth: c.forever, multiple: c.multiple }, claims: { debt: c.debt, cash: c.cash }, stack: { basicShares: c.shares } }) };
  };
  it('has the nine answers of our engines', () => {
    for (const rng of seeds(12)) {
      const c = page.draw(rng), { n } = reading(page.build(c, 'Somebody')), { blend, v } = engine(c), g = v.byGrowth!;
      expect(n('a_wacc')).toBeCloseTo(blend, 9); expect(n('a_near')).toBeCloseTo(v.years[0].flow, 6); expect(n('a_far')).toBeCloseTo(v.years[4].flow, 6);
      expect(n('a_ev')).toBeCloseTo(g.ev, 6); expect(n('a_after')).toBeCloseTo(g.present / g.ev, 9); expect(n('a_price')).toBeCloseTo(g.price!, 9); expect(n('a_upside')).toBeCloseTo(g.price! / c.price - 1, 9);
      expect(n('a_sold')).toBeCloseTo(v.byMultiple!.price!, 9); expect(n('a_bump')).toBeCloseTo(engine(c, 0.01).v.byGrowth!.price!, 9);
      expect(n('check')).toBe(0);
    }
  });
  it('keeps to numbers a real company could have', () => {
    for (const rng of seeds(60)) {
      const c = page.draw(rng), { n } = reading(page.build(c, 'Somebody'));
      expect(n('a_wacc')).toBeGreaterThan(0.075); expect(n('a_wacc')).toBeLessThan(0.115); expect(n('a_near')).toBeGreaterThan(20); expect(n('a_after')).toBeGreaterThan(0.6); expect(n('a_after')).toBeLessThan(0.86);
      expect(c.multiple).toBeGreaterThan(5); expect(c.multiple).toBeLessThan(15); expect(n('a_upside')).toBeGreaterThan(0.05); expect(n('a_upside')).toBeLessThan(0.45); expect(n('a_sold')).toBeGreaterThan(8); expect(c.shares).toBeGreaterThan(8);
    }
  });
  it('shows every mistake of the careless one, whatever is drawn', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const run = made(whole[1], seed), start = new Book(run.start), key = new Book(run.key), price = (b: Book): number => b.value({ sheet: 'Model', row: 10, col: 2 }) as number;
      expect(run.planted, `${seed}`).toHaveLength(5); expect(shows(run), `${seed}`).toBe(true);
      expect(new Set(run.planted!.map((p) => `${p.at.row},${p.at.col}`)).size).toBe(5);
      expect(/cancel each other out/.test(run.answer), `${seed}: says when it is luck`).toBe(Math.abs(price(start) / price(key) - 1) < 0.05);
    }
  });
});
