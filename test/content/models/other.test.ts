/** The energy, markets and founder models: what holds for all of them, and their numbers against the engines the drills use, or a sum worked out here in another way. */
import { describe, expect, it } from 'vitest';
import * as page from '~/content/models/energy/_page';
import * as base from '~/content/models/energy/borrowing-base';
import * as nav from '~/content/models/energy/nav';
import * as well from '~/content/models/energy/one-well';
import * as pipe from '~/content/models/energy/pipeline';
import * as whole from '~/content/models/energy/whole';
import * as cap from '~/content/models/founder/cap-table';
import * as exit from '~/content/models/founder/exit';
import * as payback from '~/content/models/founder/payback';
import * as owners from '~/content/models/founder/_table';
import { reading } from '~/content/models/kit';
import * as bond from '~/content/models/mkts/bond';
import * as rx from '~/content/models/mkts/recovery';
import { Rng } from '~/core/rng';
import { moveOf, priceBond, riskOf } from '~/finance/credit/bond';
import { waterfall } from '~/finance/credit/waterfall';
import { cashToOwners, promisedVolume } from '~/finance/energy/midstream';
import { navFromParts } from '~/finance/energy/nav';
import { borrowingBase, cures, liquidity } from '~/finance/energy/rbl';
import { applyAll, held, total } from '~/finance/startup/captable';
import { sellCompany, type Holding } from '~/finance/startup/exit';
import { costToWin, customerValue } from '~/finance/startup/unit';
import { holds } from './_all';

holds([...well.models, ...nav.models, ...base.models, ...pipe.models, ...whole.models, ...bond.models, ...rx.models, ...cap.models, ...exit.models, ...payback.models]);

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

describe('a bond', () => {
  it('has the price, the duration and the moves of our bond engine', () => {
    for (const rng of seeds(20)) {
      const t = bond.draw(rng), { n } = reading(bond.build(t)), b = { coupon: t.coupon, years: 5, perYear: 2 }, risk = riskOf(b, t.yield);
      expect(n('price')).toBeCloseTo(priceBond(b, t.yield).price, 9); expect(n('macaulay')).toBeCloseTo(risk.macaulay, 9); expect(n('duration')).toBeCloseTo(risk.modified, 9);
      const up = moveOf(b, t.yield, t.move), down = moveOf(b, t.yield, -t.move);
      expect(n('real_up')).toBeCloseTo(up.real, 9); expect(n('real_down')).toBeCloseTo(down.real, 9); expect(n('guess')).toBeCloseTo(down.estimate, 9);
      expect(n('better')).toBeCloseTo((up.after + down.after) / 2 - up.before, 9);
    }
  });
  it('is right that the guess is a little too dark both ways, and that five years give a duration of a little over four', () => {
    for (const rng of seeds(60)) {
      const { n } = reading(bond.build(bond.draw(rng)));
      expect(-n('real_up')).toBeLessThan(n('guess')); expect(n('real_down')).toBeGreaterThan(n('guess')); expect(n('better')).toBeGreaterThan(0);
      expect(n('duration')).toBeGreaterThan(3.95); expect(n('duration')).toBeLessThan(4.6); expect(n('yield_down')).toBeGreaterThan(0);
    }
  });
});

describe('who gets paid first', () => {
  it('pays what our waterfall pays, on both views', () => {
    for (const rng of seeds(20)) {
      const c = rx.draw(rng), { n } = reading(rx.build(c));
      rx.VIEWS.forEach((v, i) => {
        const r = waterfall([{ id: 'dip', kind: 'dip', owed: c.dip }, { id: 'costs', kind: 'admin', owed: c.costs }, { id: 'first', kind: 'secured', owed: c.first }, { id: 'second', kind: 'secondLien', owed: c.second }, { id: 'notes', kind: 'senior', owed: c.notes, rank: 9 }, { id: 'trade', kind: 'unsecured', owed: c.trade, rank: 9 }], rx.valueOf(c, i as 0 | 1));
        const paid = (id: string): number => r.rows.find((x) => x.id === id)!.paid;
        expect(n('to_dip', v)).toBeCloseTo(paid('dip'), 9); expect(n('to_costs', v)).toBeCloseTo(paid('costs'), 9); expect(n('to_first', v)).toBeCloseTo(paid('first'), 9); expect(n('to_second', v)).toBeCloseTo(paid('second'), 9);
        expect(n('to_notes', v)).toBeCloseTo(paid('notes'), 9); expect(n('to_trade', v)).toBeCloseTo(paid('trade'), 9); expect(n('to_owners', v)).toBeCloseTo(r.common, 9);
        expect(r.fulcrum).toBe(i ? 'notes' : 'second');
      });
    }
  });
  it('runs out in the second lien on one view and in the bonds on the other', () => {
    for (const rng of seeds(60)) {
      const { n } = reading(rx.build(rx.draw(rng))), [low, high] = rx.VIEWS;
      expect(n('r_first', low)).toBe(1); expect(n('r_second', low)).toBeGreaterThan(0.35); expect(n('r_second', low)).toBeLessThan(0.8); expect(n('r_notes', low)).toBe(0);
      expect(n('r_second', high)).toBe(1); expect(n('r_notes', high)).toBeGreaterThan(0.2); expect(n('r_notes', high)).toBeLessThan(0.8); expect(n('to_owners', high)).toBe(0);
    }
  });
});

describe('a cap table', () => {
  it('has the shares and the price of our cap table engine', () => {
    for (const rng of seeds(20)) {
      const c = owners.draw(rng), { n } = reading(owners.build(c, 'Test'));
      const { table, outcomes } = applyAll([{ type: 'found', holders: [{ name: 'one', shares: c.one }, { name: 'two', shares: c.two }], pool: c.pool }, { type: 'safe', from: 'safe', amount: c.amount, cap: c.cap }, { type: 'round', name: 'Series A', amount: c.raise, pre: c.pre, lead: 'lead', pool: { size: c.target } }]), round = outcomes[2].round!;
      expect(n('price')).toBeCloseTo(round.price, 8); expect(n('all_after')).toBeCloseTo(total(table), 7);
      for (const h of ['one', 'two', 'safe', 'lead'] as const) { expect(n(h, 'after')).toBeCloseTo(held(table, h), 7); expect(n(h, 'after_part')).toBeCloseTo(held(table, h) / total(table), 8); }
      expect(n('pool', 'after')).toBeCloseTo(held(table, 'Option pool'), 7); expect(round.conversions[0].by).toBe('cap'); expect(n('safe_price')).toBeCloseTo(round.conversions[0].price, 8);
    }
  });
  it('is a round somebody would sign', () => {
    for (const rng of seeds(60)) {
      const { n } = reading(owners.build(owners.draw(rng), 'Test'));
      expect(n('everybody', 'after_part')).toBeCloseTo(1, 9); expect(n('c_after')).toBe(0); expect(n('c_price')).toBe(0);
      expect(n('lead_part')).toBeGreaterThan(0.12); expect(n('lead_part')).toBeLessThan(0.35); expect(n('safe_gain')).toBeGreaterThan(1.3); expect(n('founders')).toBeGreaterThan(0.4); expect(n('pool', 'after')).toBeGreaterThan(n('pool', 'day_one'));
    }
  });
});

describe('who gets what when it is sold', () => {
  it('pays what our exit engine pays, for all three versions', () => {
    for (const rng of seeds(20)) {
      const t = exit.draw(rng), { n } = reading(exit.build(t));
      const others = (value: number, terms: Partial<Holding>): number => { const hs: Holding[] = [{ holder: 'Others', name: 'Common', kind: 'common', shares: t.pre }, { holder: 'Investor', name: 'Preferred', kind: 'preferred', shares: t.amount, money: t.amount, multiple: 1, ...terms }]; return sellCompany({ value, holdings: hs }).payouts.find((p) => p.holder === 'Others')!.amount; };
      exit.SALES.forEach((s, i) => {
        expect(n('left', s)).toBeCloseTo(others(t.prices[i], {}), 8); expect(n('both_left', s)).toBeCloseTo(others(t.prices[i], { participating: true }), 8); expect(n('twice_left', s)).toBeCloseTo(others(t.prices[i], { multiple: t.multiple }), 8);
      });
      expect(n('turn')).toBeCloseTo(t.pre + t.amount, 9);
    }
  });
  it('is right in what it says around the numbers', () => {
    for (const rng of seeds(60)) {
      const { n } = reading(exit.build(exit.draw(rng))), [fire, low, mid, good, great] = exit.SALES;
      expect(n('left', fire)).toBe(0); expect(n('money_back', low), 'money back is better below the round').toBeGreaterThan(n('share', low)); expect(n('left', low)).toBeGreaterThan(0); expect(n('share', great)).toBeGreaterThan(n('money_back', great));
      for (const s of [low, mid, good, great]) expect(n('cost_both', s), s).toBeGreaterThan(0);
      expect(n('cost_twice', mid)).toBeGreaterThan(0); expect(n('cost_twice', great)).toBe(0); expect(n('sale', good)).toBeGreaterThan(n('sale', mid));
    }
  });
});

describe('does a customer pay back', () => {
  it('agrees with our customer engine and with a count month by month', () => {
    for (const rng of seeds(20)) {
      const s = payback.draw(rng), { n } = reading(payback.build(s)), cost = costToWin([{ name: 'Ads', spend: s.ads, customers: s.won }, { name: 'Samples', spend: s.samples, customers: 0 }]).blended;
      expect(n('cost')).toBeCloseTo(cost, 9);
      const v = customerValue({ pays: s.pays, serve: s.goods + s.shipping + s.pays * s.fee, leaves: s.leaves, cost });
      expect(n('each')).toBeCloseTo(v.keep, 9); expect(n('stay')).toBeCloseTo(v.stay, 9); expect(n('worth')).toBeCloseTo(v.simple, 9); expect(n('ratio')).toBeCloseTo(v.ratio, 9); expect(n('simple')).toBeCloseTo(v.payback, 9); expect(n('slow')).toBeCloseTo(v.slowPayback!, 9);
      let still = 1, sum = -cost;
      payback.MONTHS.forEach((m) => { sum += still * v.keep; still *= 1 - s.leaves; expect(n('so_far', m)).toBeCloseTo(sum, 9); });
    }
  });
  it('is back within the months on the page, and later than the plain sum says', () => {
    for (const rng of seeds(60)) {
      const { n } = reading(payback.build(payback.draw(rng))), slow = n('slow'), month = payback.MONTHS.findIndex((m) => n('so_far', m) >= 0) + 1;
      expect(month, 'the month in which the line turns').toBe(Math.ceil(slow - 1e-9)); expect(slow).toBeGreaterThan(n('simple') + 0.4); expect(n('after_eight')).toBeGreaterThan(0);
      expect(n('ratio')).toBeGreaterThan(1.7); expect(n('ratio')).toBeLessThan(5); expect(n('ads') / n('won') / n('cost'), 'the samples matter').toBeLessThan(0.9);
    }
  });
});
