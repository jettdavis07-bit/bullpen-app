/** Reserve-based loans: a borrowing base on paper, the interview questions, and what has to hold for any producer. */
import { describe, expect, it } from 'vitest';
import * as L from '~/finance/energy/rbl';
import { EXAMPLE_GROUPS } from '~/finance/energy/reserves';
import { broken, complaint, many, near } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

describe('by hand', () => {
  it('energy.finance-01: 60% of flowing wells, and a line that ends up below the debt', () => {
    const spring = L.borrowingBase({ classes: [{ category: 'pdp', value: 800 }] }), fall = L.borrowingBase({ classes: [{ category: 'pdp', value: 600 }] });
    hand('spring', spring.base, 480); // 800 * 0.6
    hand('fall', fall.base, 360); // 600 * 0.6
    const before = L.liquidity({ base: spring.base, drawn: 420 }), after = L.liquidity({ base: fall.base, drawn: 420 });
    hand('room in spring', before.room, 60);
    hand('short in fall', after.short, 60);
    expect([before.short, after.room]).toEqual([0, 0]);
    hand('selling $100m of wells', L.sellWells({ price: 100, cut: 50 }).closes, 50);
    wellWritten([...spring.steps, ...fall.steps, ...before.steps, ...after.steps, ...L.sellWells({ price: 100, cut: 50 }).steps, ...L.sellWells({ price: 40, cut: 50 }).steps]);
  });
  it('three classes with the cap on wells that are not flowing', () => {
    const b = L.borrowingBase({ classes: [{ category: 'pdp', value: 600 }, { category: 'pdnp', value: 100 }, { category: 'pud', value: 800 }, { category: 'probable', value: 500 }] });
    hand('before the cap', b.wanted, 950); // 600 + 70 + 280 + 0
    hand('after it', b.counted, 857.142857, 1e-6); // 600 / 0.7
    hand('base', b.base, 514.285714, 1e-6); // * 0.6
    hand('the part not flowing', (b.counted - 600) / b.counted, 0.3, 1e-12);
    expect(b.capped).toBe(true);
    const loose = L.borrowingBase({ classes: [{ category: 'pdp', value: 600 }, { category: 'pdnp', value: 100 }, { category: 'pud', value: 200 }], advance: 0.65 });
    hand('under the cap', loose.base, 481); // (600 + 70 + 70) * 0.65
    expect(loose.capped).toBe(false);
    // Undrilled wells that are worth less than nothing get no loan, and they do not eat into the flowing ones.
    hand('a class below zero', L.borrowingBase({ classes: [{ category: 'pdp', value: 100 }, { category: 'pud', value: -50 }] }).base, 60);
    wellWritten([...b.steps, ...loose.steps]);
    for (const x of [b, loose]) { if (x.table.type !== 'table') throw new Error('a table'); expect(x.table.totals!.map((i) => (x.table.type === 'table' ? x.table.rows[i as number][0] : ''))).toEqual(['Total', 'Borrowing base']); }
  });
  it('liquidity with a promise below the base, letters of credit and cash', () => {
    const l = L.liquidity({ base: 700, promised: 600, drawn: 250, letters: 20, cash: 45 });
    hand('left on the line', l.room, 330); // 600 - 250 - 20
    hand('liquidity', l.total, 375);
    wellWritten(l.steps); wellWritten(L.liquidity({ base: 100, drawn: 120, letters: 5, cash: 10 }).steps);
  });
  it('what each way out takes for a gap of $60m', () => {
    const { list, steps } = L.cures({ short: 60 }), of = (id: L.CureId) => list.find((c) => c.id === id)!.amount;
    hand('a month', of('months'), 10); // 60 / 6
    hand('wells to pledge', of('pledge'), 100); // 60 / 0.6
    hand('wells to sell', of('sell'), 120); // 60 / (1 - 0.5)
    // Check it: sell 120, the loan falls 120 and the base falls 60, so the gap closes by 60.
    hand('it closes the gap', L.sellWells({ price: 120, cut: 60 }).closes, 60);
    wellWritten(steps);
    wellWritten(list.flatMap((c) => [{ label: c.label, value: c.amount, unit: 'usdm' as const, say: c.how }, { label: c.label, value: c.amount, unit: 'usdm' as const, say: c.catch }]));
  });
  it('energy.price-06: debt of $3,000m at 3.5x', () => {
    const at70 = L.leverageTest({ debt: 3000, ebitdax: 1000 }), at50 = L.leverageTest({ debt: 3000, ebitdax: 650 }), hedged = L.leverageTest({ debt: 3000, ebitdax: 860 });
    hand('at $70', at70.ratio, 3);
    hand('at $50', at50.ratio, 4.61538, 0.00001);
    hand('at $50 with hedges', hedged.ratio, 3.48837, 0.00001);
    expect([at70.passes, at50.passes, hedged.passes]).toEqual([true, false, true]);
    hand('room', at70.room, 500); // 3.5 * 1,000 - 3,000
    hand('how far it can fall', at70.fall, 1 / 7, 1e-12); // 3,000 / 3.5 = 857.14
    hand('over the limit', at50.room, -725); // 2,275 - 3,000
    wellWritten([...at70.steps, ...at50.steps, ...hedged.steps]);
  });
});

describe('a price move', () => {
  const at = (spring: number, fall: number, drawn = 300) => L.redetermine({ groups: EXAMPLE_GROUPS, spring, fall, drawn, cash: 20 });
  it('moves the base by more than the price', () => {
    const r = at(70, 50);
    expect(r.before.base).toBeGreaterThan(r.after.base);
    expect(r.change).toBeLessThan(50 / 70 - 1);
    expect(at(60, 60).change).toBe(0);
    for (const x of [r, at(50, 70), at(60, 60), at(75, 45, 600)]) wellWritten(x.steps);
  });
  it('uses the price the bank uses', () => { expect(near(at(70, 50).before.base, L.borrowingBase({ classes: L.atBankPrice(EXAMPLE_GROUPS, 63, 0) }).base)).toBe(true); });
});

describe('what always holds', () => {
  it('the base never passes what flows allows, falls with the price, and closing the gap closes it', () => {
    expect(many('loans', 60, (rng) => {
      const classes = [{ category: 'pdp' as const, value: rng.float(50, 1000) }, { category: 'pdnp' as const, value: rng.float(-20, 300) }, { category: 'pud' as const, value: rng.float(-50, 1500) }], cap = rng.float(0.1, 0.4), advance = rng.float(0.5, 0.65), b = L.borrowingBase({ classes, cap, advance }), out = broken(b.rows.map((r) => r.counted));
      if (b.base > (classes[0].value / (1 - cap)) * advance + 1e-9 || b.base < classes[0].value * advance - 1e-9) out.push('between flowing alone and the cap');
      const p = rng.float(45, 90), q = p * rng.float(0.6, 0.95), r = L.redetermine({ groups: EXAMPLE_GROUPS, spring: p, fall: q, drawn: rng.float(0, 700) });
      if (r.after.base > r.before.base + 1e-9) out.push('price');
      if (r.line.short > 0) { const cut = rng.float(0.2, 0.8), sold = L.cures({ short: r.line.short, cutPerDollar: cut }).list.find((c) => c.id === 'sell')!.amount; if (!near(L.sellWells({ price: sold, cut: sold * cut }).closes, r.line.short)) out.push('selling'); }
      const t = L.leverageTest({ debt: rng.float(100, 900), ebitdax: rng.float(300, 900), limit: 3 });
      if (!t.passes || !near(L.leverageTest({ debt: 3 * 100 * (1 - 0), ebitdax: 100, limit: 3 }).room, 0)) out.push('covenant');
      return out;
    })).toEqual([]);
  });
  it('falling exactly as far as it can leaves the company on the limit', () => { const t = L.leverageTest({ debt: 700, ebitdax: 400 }); expect(L.leverageTest({ debt: 700, ebitdax: 400 * (1 - t.fall) }).ratio).toBeCloseTo(3.5, 9); });
  it('inputs that make no sense get a sentence', () => { for (const f of [() => L.borrowingBase({ classes: [] }), () => L.borrowingBase({ classes: [{ category: 'pdp', value: 1 }], advance: 2 }), () => L.liquidity({ base: -1, drawn: 0 }), () => L.cures({ short: 0 }), () => L.leverageTest({ debt: 1, ebitdax: 0 })]) expect(complaint(f)).not.toBe(''); });
});
