/** The energy, markets and founder models: what holds for all of them, and their numbers against the engines the drills use, or a sum worked out here in another way. */
import { describe, expect, it } from 'vitest';
import * as page from '~/content/models/energy/_page';
import * as base from '~/content/models/energy/borrowing-base';
import * as nav from '~/content/models/energy/nav';
import * as well from '~/content/models/energy/one-well';
import * as pipe from '~/content/models/energy/pipeline';
import * as whole from '~/content/models/energy/whole';
import { reading } from '~/content/models/kit';
import { Rng } from '~/core/rng';
import { cashToOwners, promisedVolume } from '~/finance/energy/midstream';
import { navFromParts } from '~/finance/energy/nav';
import { borrowingBase, cures, liquidity } from '~/finance/energy/rbl';
import { holds } from './_all';

holds([...well.models, ...nav.models, ...base.models, ...pipe.models, ...whole.models]);

const seeds = (n: number): Rng[] => Array.from({ length: n }, (_, i) => new Rng(`numbers ${i}`));

describe('one oil well', () => {
  it('is worth what five hundred years of cash add up to', () => {
    for (const rng of seeds(20)) { const d = well.draw(rng), { n } = reading(well.build(d)); expect(n('npv')).toBeCloseTo(well.worth(d), 9); }
  });
  it('is worth nothing at its breakeven price, and a dollar on oil is worth what it says', () => {
    for (const rng of seeds(20)) {
      const d = well.draw(rng), { n } = reading(well.build(d));
      expect(well.worth(d, n('even'))).toBeCloseTo(0, 9);
      expect(well.worth(d, d.oil + 1) - well.worth(d)).toBeCloseTo(n('dollar'), 9);
    }
  });
  it('looks like a real well: most of the oil comes early, and it pays back in a few years', () => {
    for (const rng of seeds(60)) {
      const d = well.draw(rng), { n } = reading(well.build(d)), sum = well.YEARS.reduce((s, y) => s + n('volume', y), 0);
      expect((n('volume', 2027) + n('volume', 2028)) / sum).toBeGreaterThan(0.6);
      expect(n('back', 2030), 'the money is back within four years').toBeGreaterThan(0);
      expect(n('even')).toBeGreaterThan(38); expect(n('even')).toBeLessThan(d.oil - 5);
    }
  });
});

describe('what an oil company is worth', () => {
  it('comes to what our own engine and a long sum come to', () => {
    for (const rng of seeds(20)) {
      const p = nav.draw(rng), { n } = reading(nav.build(p)), h = nav.byHand(p);
      expect(n('flowing')).toBeCloseTo(h.flowing, 6); expect(n('undrilled', 'value')).toBeCloseTo(h.undrilled, 6); expect(n('office_pv')).toBeCloseTo(h.office, 6);
      const r = navFromParts({ flowing: h.flowing, undrilled: h.undrilled, overhead: h.office, plugging: p.plug, netDebt: p.debt - p.cash, shares: p.shares, price: p.price });
      expect(n('nav')).toBeCloseTo(r.equity, 6); expect(n('per_share')).toBeCloseTo(r.perShare, 6); expect(n('no_drilling')).toBeCloseTo(r.flowingOnly, 6); expect(n('p_nav')).toBeCloseTo(r.priceToNav!, 9);
    }
  });
  it('has a market that pays for a part of the land', () => {
    for (const rng of seeds(60)) {
      const { n } = reading(nav.build(nav.draw(rng)));
      expect(n('paid_part')).toBeGreaterThan(0.4); expect(n('paid_part')).toBeLessThan(0.9); expect(n('p_nav')).toBeGreaterThan(0.6); expect(n('p_nav')).toBeLessThan(1);
      expect(n('per_share')).toBeGreaterThan(20); expect(n('no_drilling')).toBeGreaterThan(0);
      expect(n('oil', 'part') + n('gas', 'part') + n('ngl', 'part')).toBeCloseTo(1, 9);
      expect(n('gas', 'brings') / n('per_boe', 'brings'), 'gas is a small part of the money').toBeLessThan(n('gas', 'part'));
    }
  });
});

describe('when the bank looks again', () => {
  it('lends what our borrowing base engine lends', () => {
    for (const rng of seeds(20)) {
      const l = base.draw(rng), { n } = reading(base.build(l));
      base.DATES.forEach((d, i) => {
        const h = base.byHand(l, l.market[i]), e = borrowingBase({ classes: [{ category: 'pdp', value: h.values[0], keep: l.flowing.keep }, { category: 'pdnp', value: h.values[1], keep: l.waiting.keep }, { category: 'pud', value: h.values[2], keep: l.undrilled.keep }], advance: l.advance, cap: l.cap });
        expect(n('base', d)).toBeCloseTo(e.base, 9); expect(n('counts', d)).toBeCloseTo(e.counted, 9); expect(n('rest', d) > n('most', d)).toBe(e.capped);
        const line = liquidity({ base: e.base, drawn: l.drawn, cash: l.cash });
        expect(Math.max(0, n('room', d))).toBeCloseTo(line.room, 9); expect(n('ready', d)).toBeCloseTo(line.total, 9);
        if (d === 'Fall') {
          const fix = cures({ short: line.short, cutPerDollar: l.lost, over: l.months }).list;
          expect(n('over')).toBeCloseTo(line.short, 9); expect(n('monthly')).toBeCloseTo(fix.find((x) => x.id === 'months')!.amount, 9); expect(n('sell')).toBeCloseTo(fix.find((x) => x.id === 'sell')!.amount, 9);
        }
      });
    }
  });
  it('has room in spring and none in the fall, and the base falls faster than oil', () => {
    let capped = 0;
    for (const rng of seeds(60)) {
      const { n } = reading(base.build(base.draw(rng)));
      expect(n('room', 'Spring')).toBeGreaterThan(0); expect(n('over')).toBeGreaterThan(0); expect(n('base_move', 'Fall')).toBeLessThan(n('price_move', 'Fall'));
      expect(n('v_pud', 'Fall') / n('v_pud', 'Spring'), 'undrilled wells lose more').toBeLessThan(n('v_pdp', 'Fall') / n('v_pdp', 'Spring'));
      expect(n('sell'), 'the wells that flow are worth more than the sale').toBeLessThan(n('v_pdp', 'Fall'));
      expect(n('monthly') * n('months'), 'cash does not cover it').toBeGreaterThan(n('till'));
      if (n('rest', 'Spring') > n('most', 'Spring')) capped++;
    }
    expect(capped, 'the limit bites in some draws').toBeGreaterThan(5); expect(capped, 'and not in others').toBeLessThan(55);
  });
});

describe('the pipeline', () => {
  it('agrees with our midstream engine, year by year', () => {
    for (const rng of seeds(20)) {
      const p = pipe.draw(rng), { n } = reading(pipe.build(p)), h = pipe.byHand(p);
      let owed = p.debt;
      pipe.YEARS.forEach((y, i) => {
        if (p.promised[i] > 0) expect(n('fees', y)).toBeCloseTo((promisedVolume({ promised: p.promised[i], shipped: p.shipped[i], fee: n('fee', y) }).total * 365) / 1000, 9);
        const e = cashToOwners({ ebitda: n('ebitda', y), interest: owed * p.rate, upkeep: p.upkeep[i], paidOut: n('paid', y), projects: p.projects[i], debt: n('debt', y) });
        expect(n('ebitda', y)).toBeCloseTo(h[i].ebitda, 9); expect(n('free', y)).toBeCloseTo(e.distributable, 9); expect(n('coverage', y)).toBeCloseTo(e.coverage, 9); expect(n('kept', y)).toBeCloseTo(e.retained, 9); expect(n('leverage', y)).toBeCloseTo(e.leverage!, 9);
        owed += p.projects[i] - e.retained;
        expect(n('debt', y)).toBeCloseTo(owed, 9);
      });
    }
  });
  it('is covered until the contracts end, and not after', () => {
    for (const rng of seeds(60)) {
      const p = pipe.draw(rng), { n } = reading(pipe.build(p));
      expect(n('billed', 2030), 'the promise pays in 2030').toBeGreaterThan(p.shipped[3]);
      for (const y of [2027, 2028, 2029, 2030]) expect(n('coverage', y)).toBeGreaterThan(1);
      expect(n('coverage', 2031)).toBeLessThan(1); expect(n('coverage', 2027)).toBeGreaterThan(n('coverage', 2030));
      expect(n('cut')).toBeLessThan(n('ebitda', 2031) / n('ebitda', 2030) - 1);
      expect(n('leverage', 2027)).toBeLessThan(4.5);
    }
  });
});

describe('the net asset value of a whole company', () => {
  it('comes to what a year by year sum comes to', () => {
    for (const rng of seeds(20)) {
      const c = page.draw(rng), { n } = reading(page.build(c, 'Test', true)), h = page.byHand(c);
      page.YEARS.forEach((y, i) => expect(n('margin', y)).toBeCloseTo(h.margins[i], 9));
      expect(n('a_flowing')).toBeCloseTo(h.flowing, 6); expect(n('a_north')).toBeCloseTo(h.one.north, 6); expect(n('a_south')).toBeCloseTo(h.one.south, 6);
      expect(n('land', 'north')).toBeCloseTo(h.all.north, 6); expect(n('land', 'south')).toBeCloseTo(h.all.south, 6); expect(n('a_new')).toBeCloseTo(h.undrilled, 6);
      expect(n('a_office')).toBeCloseTo(h.office, 6); expect(n('a_nav')).toBeCloseTo(h.nav, 6); expect(n('a_share')).toBeCloseTo(h.perShare, 6); expect(n('a_ratio')).toBeCloseTo(c.price / h.perShare, 8);
    }
  });
  it('is a company somebody could meet', () => {
    for (const rng of seeds(60)) {
      const c = page.draw(rng), { n } = reading(page.build(c, 'Test', true));
      expect(c.mix.oil + c.mix.gas + c.mix.ngl).toBeCloseTo(1, 9);
      for (const y of page.YEARS) { expect(n('margin', y)).toBeGreaterThan(18); expect(n('margin', y)).toBeLessThan(48); }
      expect(n('one', 'north')).toBeGreaterThan(n('one', 'south')); expect(n('one', 'south')).toBeGreaterThan(0.5);
      expect(n('p_nav')).toBeGreaterThan(0.55); expect(n('p_nav')).toBeLessThan(1); expect(n('stopped')).toBeGreaterThan(0); expect(n('debt') / n('cash', 2027)).toBeLessThan(2.5);
    }
  });
});
