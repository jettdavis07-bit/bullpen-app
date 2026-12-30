import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import type { Capital } from '~/finance/types';
import { atOffer, converted, countShares, diluted, dilutionCurve, priceFor, solvePrice, treasury, type Stack } from '~/finance/dilution';
import { badWorking, broken, complaint, many, near, sentences } from './helpers';

/** 100m shares, 10m options at $20, 2m restricted shares and a $200m convertible at $40. */
const STACK: Stack = { basicShares: 100, options: [{ count: 10, strike: 20 }], rsus: 2, convertibles: [{ principal: 200, conversionPrice: 40 }] };
const someStack = (rng: Rng): Stack => ({
  basicShares: rng.float(10, 500), rsus: rng.chance(0.5) ? rng.float(0, 20) : undefined,
  options: Array.from({ length: rng.int(0, 5) }, () => ({ count: rng.float(0, 30), strike: rng.float(0, 80) })),
  convertibles: Array.from({ length: rng.int(0, 3) }, () => ({ principal: rng.float(0, 800), conversionPrice: rng.float(5, 90) })),
});

describe('options', () => {
  it('buys back shares with what holders pay in', () => {
    // 10m at $20 is $200m, which buys 4m shares at $50.
    expect(treasury([{ count: 10, strike: 20 }], 50).rows[0]).toMatchObject({ inTheMoney: true, paid: 200, bought: 4, added: 6 });
  });
  it('goes strike by strike', () => {
    // $50m / $40 = 1.25m of 5m; $120m / $40 = 3m of 4m; the $45 ones stay out.
    const t = treasury([{ count: 5, strike: 10 }, { count: 4, strike: 30 }, { count: 7, strike: 45 }], 40);
    expect(t.rows.map((r) => r.added)).toEqual([3.75, 1, 0]);
    expect(t.added).toBe(4.75);
  });
  it('dilutes nothing at or below every strike', () => {
    for (const price of [0, 5, 19.99, 20]) expect(treasury([{ count: 10, strike: 20 }, { count: 3, strike: 35 }], price).added).toBe(0);
  });
});

describe('convertibles', () => {
  it('counts as shares above the conversion price and as debt otherwise', () => {
    expect(converted([{ principal: 200, conversionPrice: 40 }], 50)).toMatchObject({ added: 5, debt: 0 });
    expect(converted([{ principal: 200, conversionPrice: 40 }], 30)).toMatchObject({ added: 0, debt: 200 });
    expect(converted([{ principal: 200, conversionPrice: 40 }], 40)).toMatchObject({ added: 0, debt: 200 });
  });
});

describe('everyone together', () => {
  it('adds up by hand', () => {
    const d = diluted(STACK, 50); // 100 + 6 + 2 + 5
    expect(d.count).toEqual({ basic: 100, options: 6, rsus: 2, convertibles: 5, shares: 113, convertibleDebt: 0 });
    expect(d).toMatchObject({ shares: 113, equityValue: 5650, convertibleDebt: 0 });
    expect(d.dilution).toBeCloseTo(0.13, 9);
    expect(countShares(STACK, 25)).toMatchObject({ options: 2, shares: 104, convertibleDebt: 200 }); // 10 - 200 / 25
    expect(diluted(STACK, 25).equityValue).toBe(2600);
    expect(diluted({ basicShares: 80 }, 10)).toMatchObject({ shares: 80, equityValue: 800 });
  });
  it('takes a company’s capital as it is', () => {
    const c: Capital = { sharePrice: 50, basicShares: 100, options: [{ count: 10, strike: 20 }], rsus: 2, convertibles: [{ principal: 200, conversionPrice: 40, coupon: 0.02 }], debt: [], cash: 0, preferred: 0, nci: 0, investments: 0 };
    expect(diluted(c, 50).shares).toBe(113);
  });
  it('shows its working', () => {
    const d = diluted(STACK, 50);
    expect(d.steps.map((s) => s.label)).toEqual(['Basic shares', 'Options at $20.00', 'Restricted stock', 'Convertible at $40.00', 'Diluted shares', 'Equity value']);
    expect(d.steps[1].math).toBe('10m - 10m * $20.00 / $50.00 = 6m');
    expect(d.steps[4].math).toBe('100m + 6m + 2m + 5m = 113m');
    expect(d.steps[5]).toMatchObject({ value: 5650, math: '113m * $50.00 = $5,650m' });
  });
});

describe('an offer', () => {
  it('counts the shares again at the higher price', () => {
    // At $30: 10 - 250/30 = 1.6667. At $42: 10 - 250/42 = 4.0476, and the $35 options come in with 5 - 175/42 = 0.8333.
    const o = atOffer({ basicShares: 100, options: [{ count: 10, strike: 25 }, { count: 5, strike: 35 }] }, 30, 0.4);
    expect(o.price).toBeCloseTo(42, 9);
    expect(o.before.shares).toBeCloseTo(101.666667, 6);
    expect(o.at.shares).toBeCloseTo(104.880952, 6);
    expect(o.extraShares).toBeCloseTo(3.214286, 6);
    expect(o.at.equityValue).toBeCloseTo(4405, 9); // 42 * 100 + 10 * 17 + 5 * 7
    expect(o.premiumPaid).toBeCloseTo(4405 - 3050, 9);
    expect(o.steps[1].say).toContain('because the options at $35.00 are now in the money');
  });
  it('costs more than the premium on the price suggests when there are options', () => {
    expect(many('offer', 100, (rng) => {
      const s = someStack(rng), price = rng.float(5, 60), premium = rng.float(0.01, 0.6), o = atOffer({ ...s, convertibles: [] }, price, premium);
      return o.at.equityValue >= o.before.equityValue * (1 + premium) - 1e-6 && o.extraShares >= -1e-9 ? [] : ['cheaper'];
    })).toEqual([]);
  });
});

describe('price and share count together', () => {
  it('solves by hand', () => {
    // 100P + 10(P - 20) = 5,300, so P = 50 and 106m shares count.
    const s = solvePrice({ basicShares: 100, options: [{ count: 10, strike: 20 }] }, 5300);
    expect(s.price).toBeCloseTo(50, 9);
    expect(s.diluted.shares).toBeCloseTo(106, 9);
    // The convertible's 5m shares count: 105P = 5,250.
    expect(solvePrice({ basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 40 }] }, 5250).price).toBeCloseTo(50, 9);
    // Here it is paid back first: (3,200 - 200) / 100.
    const back = solvePrice({ basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 40 }] }, 3200);
    expect(back.price).toBeCloseTo(30, 9);
    expect(back.diluted.convertibleDebt).toBe(200);
    // At exactly the conversion price both ways give the same answer: 4,200 / 105 = (4,200 - 200) / 100 = 40.
    expect(solvePrice({ basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 40 }] }, 4200).price).toBeCloseTo(40, 9);
  });
  it('leaves nothing for the shares when the claims ahead are bigger', () => {
    expect(solvePrice(STACK, -50).price).toBe(0);
    expect(solvePrice(STACK, 150).price).toBe(0); // holders of the $200m convertible take it all
    expect(solvePrice(STACK, 150).steps[0].say).toMatch(/nothing is left/);
  });
  it('agrees with a separate search, for any mix', () => {
    expect(many('solve', 600, (rng) => {
      const s = someStack(rng), value = rng.float(0, 40_000);
      // What everyone together would be owed at a price: shares, options less what they pay in, and the better of cash and shares for each convertible.
      const claims = (p: number) => p * (s.basicShares + (s.rsus ?? 0)) + s.options!.reduce((a, o) => a + o.count * Math.max(0, p - o.strike), 0) + s.convertibles!.reduce((a, c) => a + Math.max(c.principal, (c.principal / c.conversionPrice) * p), 0);
      let lo = 0, hi = value / s.basicShares + 1;
      for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (claims(m) < value) lo = m; else hi = m; }
      const price = priceFor(s, value), at = countShares(s, price), used = price * at.shares + at.convertibleDebt;
      const out = near(price, claims(0) >= value ? 0 : lo, 1e-7) ? [] : [`${price} and ${lo}`];
      if (price > 0 && !near(used, value, 1e-8)) out.push(`uses ${used} of ${value}`);
      return out;
    })).toEqual([]);
  });
  it('gives the same price with and without the words', () => {
    expect(many('same', 60, (rng) => { const s = someStack(rng), value = rng.float(-100, 40_000), one = solvePrice(s, value); return one.price === priceFor(s, value) && one.diluted.shares === countShares(s, one.price).shares ? [] : ['differs']; })).toEqual([]);
  });
  it('gets there by guessing again and again, the way a spreadsheet does', () => {
    const { rounds, price } = solvePrice(STACK, 5650);
    expect(price).toBeCloseTo(50, 9);
    expect(rounds[0].price).toBeCloseTo(5450 / 102, 9);
    expect(rounds.length).toBeGreaterThan(2);
    expect(Math.abs(rounds.at(-1)!.price - price)).toBeLessThan(0.01);
    expect(many('rounds', 60, (rng) => { const s = { ...someStack(rng), convertibles: [] }, big = { ...s, basicShares: 200 + s.basicShares }, r = solvePrice(big, rng.float(5000, 40_000)); return Math.abs(r.rounds.at(-1)!.price - r.price) < 0.01 ? [] : [`${r.rounds.at(-1)!.price} and ${r.price}`]; })).toEqual([]);
  });
});

describe('the curve', () => {
  it('rises with the price and never passes everyone who could own stock', () => {
    expect(many('curve', 100, (rng) => {
      const s = someStack(rng), { points } = dilutionCurve(s, 0, 200), all = s.basicShares + (s.rsus ?? 0) + s.options!.reduce((a, o) => a + o.count, 0) + s.convertibles!.reduce((a, c) => a + c.principal / c.conversionPrice, 0);
      return points.flatMap((p, i) => [...(i && p.shares < points[i - 1].shares - 1e-9 ? [`falls at ${p.price}`] : []), ...(p.shares > all + 1e-9 ? [`${p.shares} of ${all}`] : []), ...(near(s.basicShares + p.options + p.rsus + p.convertibles, p.shares) ? [] : ['parts'])]);
    })).toEqual([]);
  });
  it('marks where something new starts to count', () => {
    const c = dilutionCurve(STACK, 10, 60, 11);
    expect(c.points.map((p) => p.price)).toEqual([10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]);
    expect(c.turns.map((t) => t.price)).toEqual([20, 40]);
    expect(dilutionCurve(STACK, 25, 60).turns.map((t) => t.price)).toEqual([40]);
  });
});

describe('the edges and the words', () => {
  it('stays finite and writes cleanly for any mix', () => {
    expect(many('any', 120, (rng) => {
      const s = someStack(rng), d = diluted(s, rng.chance(0.1) ? 0 : rng.float(0, 200)), o = atOffer(s, rng.float(0.5, 100), rng.float(-0.3, 1)), p = solvePrice(s, rng.float(-500, 40_000)), c = dilutionCurve(s, 0, 100, 5);
      return [...broken([d, o, p, c]), ...badWorking([...d.steps, ...o.steps, ...p.steps]), ...sentences(c.turns.map((t) => t.why)), ...sentences([...d.options, ...d.convertibles].map((r) => r.why))];
    })).toEqual([]);
  });
  it('complains in plain words', () => {
    complaint(() => diluted(STACK, -1));
    complaint(() => diluted({ basicShares: 0 }, 10));
    complaint(() => diluted({ basicShares: 10, rsus: -1 }, 10));
    complaint(() => treasury([{ count: -1, strike: 5 }], 10));
    complaint(() => converted([{ principal: 100, conversionPrice: 0 }], 10));
    complaint(() => atOffer(STACK, 0, 0.3));
    complaint(() => atOffer(STACK, 10, -1));
    complaint(() => solvePrice(STACK, NaN));
    complaint(() => dilutionCurve(STACK, 10, 10));
  });
});
