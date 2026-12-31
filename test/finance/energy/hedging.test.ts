/** Hedges: every payoff on paper, the interview questions, and what has to hold at any price. */
import { describe, expect, it } from 'vitest';
import * as H from '~/finance/energy/hedging';
import { broken, complaint, many, near } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

const swap: H.Hedge = { kind: 'swap', price: 70 }, collar: H.Hedge = { kind: 'collar', floor: 60, cap: 80 }, put: H.Hedge = { kind: 'put', floor: 60, premium: 3 }, three: H.Hedge = { kind: 'three-way', sold: 50, floor: 60, cap: 80 };
const gets = (h: H.Hedge, market: number, local?: number): number => H.settle(h, market, local).realized;

describe('by hand', () => {
  it('energy.price-04: four hedges at $50, $70 and $90', () => {
    for (const [h, name, paper] of [[swap, 'swap', [70, 70, 70]], [collar, 'collar', [60, 70, 80]], [put, 'put', [57, 67, 87]], [three, 'three-way', [60, 70, 80]]] as const) [50, 70, 90].forEach((m, i) => hand(`${name} at $${m}`, gets(h, m), paper[i]));
    hand('three-way at $40', gets(three, 40), 50); // 40 + (60 - 50)
    hand('three-way at $20', gets(three, 20), 30);
    hand('collar at $40', gets(collar, 40), 60);
  });
  it('a basis swap, alone and with a swap on the benchmark', () => {
    const basis: H.Hedge = { kind: 'basis', gap: -2 };
    hand('pays when the gap is $6', H.payoff(basis, 70, 64), 4); // -2 - (-6)
    hand('the barrel', gets(basis, 70, 64), 68); // benchmark less 2
    hand('costs when the gap closes', H.payoff(basis, 70, 69.5), -1.5);
    hand('with the benchmark fixed at $75 as well', 64 + H.payoff(basis, 70, 64) + H.payoff({ kind: 'swap', price: 75 }, 70), 73); // 75 - 2 whatever happens
    hand('whatever happens', 41 + H.payoff(basis, 50, 41) + H.payoff({ kind: 'swap', price: 75 }, 50), 73);
  });
  it('energy.price-05: half the barrels swapped, then too many', () => {
    const at = (market: number) => H.realizedPrice({ volume: 10, hedged: 5, hedge: swap, market });
    hand('average at $50', at(50).average, 60); // (500 + 100) / 10
    hand('average at $90', at(90).average, 80); // (900 - 100) / 10
    hand('the hedge at $50', at(50).settled, 100);
    hand('the hedge at $90', at(90).settled, -100);
    const over = H.realizedPrice({ volume: 10, hedged: 12, hedge: swap, market: 90 });
    hand('barrels it never had', over.extra, 2);
    hand('what they lost', over.extraMade, -40); // 2 * -20
    hand('hedge in all', over.settled, -240);
    wellWritten([...at(50).steps, ...at(90).steps, ...over.steps, ...H.realizedPrice({ volume: 10, hedged: 12, hedge: swap, market: 60 }).steps]);
  });
  it('energy.price-06: 60% swapped when EBITDAX falls from 1,000 to 650', () => {
    const low = H.protect({ before: 1000, after: 650, share: 0.6, debt: 500 }), high = H.protect({ before: 1000, after: 650, share: 0.6, debt: 3000 });
    hand('EBITDAX with hedges', low.ebitdax, 860); // 650 + 0.6 * 350
    hand('little debt', low.leverage!.open, 500 / 650, 1e-12); // 0.77x
    hand('a lot of debt, open', high.leverage!.open, 4.615385, 1e-6);
    hand('a lot of debt, hedged', high.leverage!.hedged, 3.488372, 1e-6);
    wellWritten([...low.steps, ...high.steps, ...H.protect({ before: 1000, after: 1200, share: 0.5, debt: 800 }).steps]);
  });
  it('a book over four quarters', () => {
    // Quarter 1: 1.5m swapped at $70 makes 1.5 * 10 = 15, and 0.5m collared at $60 to $80 pays nothing at $60. Quarter 4 has only 0.5m swapped.
    const b = H.hedgeBook({ produced: [2, 2, 2, 2], positions: [{ hedge: swap, volumes: [1.5, 1, 1, 0.5] }, { hedge: collar, volumes: [0.5, 0.5, 0, 0] }], markets: [60, 55, 75, 90] });
    hand('quarter 1', b.rows[0].settled, 15);
    hand('quarter 2', b.rows[1].settled, 17.5); // 1 * 15 + 0.5 * 5
    hand('quarter 3', b.rows[2].settled, -5); // 1 * -5
    hand('quarter 4', b.rows[3].settled, -10); // 0.5 * -20
    hand('price after hedges in quarter 2', b.rows[1].realized, 63.75); // 55 + 17.5 / 2
    hand('all of it', b.settled, 17.5);
    hand('share hedged', b.share, 0.625); // 5 / 8
    expect(b.over).toEqual([]);
    wellWritten(b.steps);
    // A basis swap fixes the local gap and leaves the price open, so it does not count as cover. The local price is $6 lower, the gap is fixed at $2.
    const local = H.hedgeBook({ produced: [2], positions: [{ hedge: swap, volumes: [1] }, { hedge: { kind: 'basis', gap: -2 }, volumes: [2] }], markets: [60], locals: [54] });
    hand('share hedged with a basis swap in the book', local.share, 0.5);
    hand('paid', local.settled, 18); // 1 * 10 + 2 * 4
    hand('price after hedges', local.rows[0].realized, 63); // 54 + 18 / 2
    const over = H.hedgeBook({ produced: [2, 1], positions: [{ hedge: swap, volumes: [1.5, 1.5] }], markets: [80] });
    expect(over.over).toEqual([2]);
    wellWritten(over.steps);
  });
  it('what a swap is worth today', () => {
    // 1m barrels a quarter swapped at $70, with forwards at 65, 64, 63 and 62. It would pay 5, 6, 7 and 8.
    const m = H.markToMarket({ hedge: swap, volumes: [1, 1, 1, 1], forwards: [65, 64, 63, 62], rate: 0.08 });
    hand('discounted at 8% a year', m.value, 24.693, 0.0005); // 4.9047 + 5.7735 + 6.6074 + 7.4074
    hand('not discounted', H.markToMarket({ hedge: swap, volumes: [1, 1, 1, 1], forwards: [65, 64, 63, 62], rate: 0 }).value, 26);
    // A premium is paid on the day the hedge settles, here as in `payoff`. Once it has been paid it is left out of the hedge.
    hand('a premium that is still owed', H.markToMarket({ hedge: put, volumes: [2], forwards: [55], rate: 0 }).value, 4); // 2 * (60 - 55 - 3)
    hand('a premium that has been paid', H.markToMarket({ hedge: { ...put, premium: 0 }, volumes: [2], forwards: [55], rate: 0 }).value, 10); // 2 * (60 - 55)
    const both = { hedge: put, volumes: [1, 1], rate: 0 }, book = H.hedgeBook({ produced: [2, 2], positions: [both], markets: [70, 55] });
    hand('the same as the book when forward prices come true', H.markToMarket({ ...both, forwards: [70, 55] }).value, book.settled, 1e-12); hand('which loses the premium twice and wins once', book.settled, -1); // -3 + (5 - 3)
    wellWritten(H.markToMarket({ ...both, forwards: [70, 55] }).steps);
    wellWritten([...m.steps, ...H.markToMarket({ hedge: collar, volumes: [1, 1], forwards: [90, 85] }).steps, ...H.markToMarket({ hedge: collar, volumes: [1], forwards: [70] }).steps]);
  });
});

describe('what always holds', () => {
  it('a collar is flat outside its band, a put never costs more than its premium, and a swap is one price', () => {
    expect(many('payoffs', 300, (rng) => {
      const floor = rng.float(30, 70), cap = floor + rng.float(0, 40), premium = rng.float(0, 6), sold = floor * rng.float(0.5, 1), m = rng.float(0, 150), out: string[] = [];
      const c: H.Hedge = { kind: 'collar', floor, cap }, p: H.Hedge = { kind: 'put', floor, premium }, t: H.Hedge = { kind: 'three-way', sold, floor, cap };
      if (!near(m + H.payoff(c, m), Math.min(cap, Math.max(floor, m)))) out.push('collar');
      if (H.payoff(p, m) < -premium - 1e-9) out.push('put');
      if (m + H.payoff(p, m) < floor - premium - 1e-9) out.push('floor');
      if (!near(m + H.payoff({ kind: 'swap', price: floor }, m), floor)) out.push('swap');
      // Below the sold put, a three-way pays the distance between the two puts and no more. Above it, it is the collar.
      if (!near(H.payoff(t, m), m < sold ? floor - sold : H.payoff(c, m))) out.push('three-way');
      return out;
    })).toEqual([]);
  });
  it('a collar with both ends together is a swap, and one with no cap in sight is a put', () => {
    for (const m of [20, 60, 100]) { expect(H.payoff({ kind: 'collar', floor: 65, cap: 65 }, m)).toBeCloseTo(H.payoff({ kind: 'swap', price: 65 }, m), 9); expect(H.payoff({ kind: 'collar', floor: 65, cap: 1e6 }, m)).toBeCloseTo(H.payoff({ kind: 'put', floor: 65 }, m), 9); }
  });
  it('fully swapped, the price stops mattering, and the hedge takes exactly what the barrels gain', () => { for (const m of [30, 70, 120]) { const r = H.realizedPrice({ volume: 3, hedged: 3, hedge: swap, market: m }); expect(r.average).toBeCloseTo(70, 9); expect(r.extra).toBe(0); expect(broken({ ...r, steps: [] })).toEqual([]); } });
  it('says true things in every zone', () => {
    for (const h of [swap, collar, put, three] as const) for (const m of [40, 50, 60, 65, 70, 80, 95]) wellWritten(H.settle(h, m).steps, `${h.kind} at ${m}`);
    for (const [m, l] of [[70, 64], [70, 72], [70, 68]]) wellWritten(H.settle({ kind: 'basis', gap: -2 }, m, l).steps);
    wellWritten(Object.values(H.HEDGES).flatMap((x) => [x.what, x.cost, x.when].map((say) => ({ label: x.name, value: 1, unit: 'num' as const, say }))));
  });
  it('the chart and the table show the same prices', () => {
    const t = H.hedgeTable([swap, put], [50, 90]), c = H.payoffChart([swap, put], 50, 90, 5);
    expect(t.rows[2]).toEqual(['Put at $60.00', '$57.00', '$87.00']);
    expect(c.series[2].values[0]).toBe(57);
    expect(c.series[2].values.at(-1)).toBe(87);
    expect(c.x).toEqual([50, 60, 70, 80, 90]);
  });
  it('inputs that make no sense get a sentence', () => { for (const f of [() => H.payoff({ kind: 'collar', floor: 60, cap: 50 }, 1), () => H.payoff({ kind: 'three-way', sold: 65, floor: 60, cap: 70 }, 1), () => H.payoff({ kind: 'swap', price: 0 }, 1), () => H.realizedPrice({ volume: 0, hedged: 1, hedge: swap, market: 1 }), () => H.hedgeBook({ produced: [], positions: [], markets: [] }), () => H.protect({ before: 1, after: 1, share: 2 })]) expect(complaint(f)).not.toBe(''); });
});
