import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import type { Capital } from '~/finance/types';
import { atOffer, converted, countShares, diluted, dilutionCurve, priceFor, priceOfEquity, solvePrice, splitAt, treasury, type Stack } from '~/finance/dilution';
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
    expect(solvePrice(STACK, 150).steps[0].say).toBe('Nothing is left for the shares once everyone ahead of them has been paid.');
  });
  it('says what the first guess leaves out', () => {
    const guess = (stack: Stack) => solvePrice(stack, 5650).steps.find((s) => s.label === 'First guess')!;
    // 5,650 less the 200 bond is 5,450, for 100m shares
    expect(guess({ basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 40 }] })).toMatchObject({ value: 54.5, say: 'Start with only the shares that count at any price, and take off all $200m of convertible debt.', math: '$5,450m / 100m = $54.50' });
    expect(guess({ basicShares: 100, options: [{ count: 10, strike: 20 }] })).toMatchObject({ value: 56.5, say: 'Start with only the shares that count at any price.' });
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

describe('from the value of the shares to a price', () => {
  const NOTE: Stack = { basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 20 }] };
  it('divides by whoever counts at the answer', () => {
    // 100P + 10(P - 20) = 5,300 again, so P = 50. With 10m options at $60 as well, nothing changes.
    expect(priceOfEquity({ basicShares: 100, options: [{ count: 10, strike: 60 }, { count: 10, strike: 20 }] }, 5300)).toBeCloseTo(50, 12);
    expect(priceOfEquity({ basicShares: 40, rsus: 10 }, 1000)).toBe(20);
    expect(priceOfEquity(NOTE, 1500)).toBe(15); // the bond stays a bond
    expect(priceOfEquity(NOTE, 2420)).toBe(22); // all 110m shares count
    expect([priceOfEquity(NOTE, 0), priceOfEquity(NOTE, -5)]).toEqual([0, 0]);
    complaint(() => priceOfEquity(NOTE, NaN));
    complaint(() => priceOfEquity({ basicShares: 0 }, 100));
  });
  it('stays at the conversion price while the bond turns into shares, by hand', () => {
    // At $20 the 100m shares are worth $2,000m, and the $200m bond is worth its 10m shares. So from $2,000m to $2,200m the price is $20.
    expect([2000, 2050, 2100, 2200].map((x) => priceOfEquity(NOTE, x))).toEqual([20, 20, 20, 20]);
    expect([2000, 2050, 2100, 2200].map((x) => splitAt(NOTE, 20, x))).toEqual([
      { shares: 100, convertibleDebt: 200, part: null },
      { shares: 102.5, convertibleDebt: 150, part: { counted: 2.5, of: 10 } },
      { shares: 105, convertibleDebt: 100, part: { counted: 5, of: 10 } },
      { shares: 110, convertibleDebt: 0, part: { counted: 10, of: 10 } },
    ]);
    // Away from that price it is the plain count.
    expect(splitAt(NOTE, 15, 1500)).toEqual({ shares: 100, convertibleDebt: 200, part: null });
    expect(splitAt(NOTE, 22, 2420)).toEqual({ shares: 110, convertibleDebt: 0, part: null });
  });
  it('takes two convertibles at one price together, after the options below it', () => {
    // At $25: 50m shares and 10m options at $5, which are worth 10 * 20 = 200. That is 1,250 + 200 = 1,450. The two bonds are $100m (4m shares) and $50m (2m).
    const two: Stack = { basicShares: 50, options: [{ count: 10, strike: 5 }], convertibles: [{ principal: 100, conversionPrice: 25 }, { principal: 50, conversionPrice: 25 }, { principal: 300, conversionPrice: 30 }] };
    expect([1450, 1570, 1600].map((x) => priceOfEquity(two, x))).toEqual([25, 25, 25]);
    // $120m of the $150m counts as shares: 4.8m of 6m. With 50m and 8m from the options that is 62.8m, and 62.8 * 25 = 1,570. The third bond is still debt.
    const s = splitAt(two, 25, 1570);
    expect(s.shares).toBeCloseTo(62.8, 12);
    expect(s.convertibleDebt).toBeCloseTo(330, 9);
    expect(s.part).toEqual({ counted: expect.closeTo(4.8, 12), of: expect.closeTo(6, 12) });
  });
  it('agrees with a separate search and with the way down from enterprise value, for any mix', () => {
    let inside = 0;
    expect(many('shares', 600, (rng) => {
      const s = someStack(rng), sure = s.basicShares + (s.rsus ?? 0);
      if (s.convertibles!.length > 1 && rng.chance(0.3)) s.convertibles = s.convertibles!.map((c) => ({ ...c, conversionPrice: s.convertibles![0].conversionPrice }));
      // What the shares are worth at a price, with a convertible at exactly that price left out or let in.
      const worth = (p: number, letIn: boolean) => p * sure + s.options!.reduce((a, o) => a + o.count * Math.max(0, p - o.strike), 0) + s.convertibles!.reduce((a, c) => a + (c.conversionPrice < p || (letIn && c.conversionPrice === p) ? (c.principal / c.conversionPrice) * p : 0), 0);
      const at = s.convertibles!.length && rng.chance(0.6) ? rng.pick(s.convertibles!).conversionPrice : null;
      const equity = at === null ? rng.float(0, 40_000) : worth(at, false) + rng.float(0, 1) * (worth(at, true) - worth(at, false)), price = priceOfEquity(s, equity), split = splitAt(s, price, equity);
      if (split.part) inside++;
      let lo = 0, hi = equity / s.basicShares + 1;
      for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (worth(m, true) < equity) lo = m; else hi = m; }
      const owed = s.convertibles!.reduce((a, c) => a + Math.max(c.principal, (c.principal / c.conversionPrice) * price), 0), everyone = price * sure + s.options!.reduce((a, o) => a + o.count * Math.max(0, price - o.strike), 0) + owed;
      return [
        ...(near(price, hi, 1e-7) ? [] : [`${price} and ${hi}`]),
        ...(price === 0 || near(price * split.shares, equity, 1e-8) ? [] : [`${split.shares} shares at ${price} are not ${equity}`]),
        ...(near(price * split.shares + split.convertibleDebt, everyone, 1e-8) ? [] : [`${split.convertibleDebt} of debt does not close at ${price}`]),
        ...(price === 0 || near(priceFor(s, equity + split.convertibleDebt), price, 1e-8) ? [] : [`from the other side it is ${priceFor(s, equity + split.convertibleDebt)}`]),
        ...(split.part && (split.part.counted > split.part.of * (1 + 1e-9) || (at !== null && at !== price)) ? [`${split.part.counted} of ${split.part.of}`] : []),
      ];
    })).toEqual([]);
    expect(inside).toBeGreaterThan(200);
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
  it('turns once at each price, whoever comes in there', () => {
    const turns = (s: Omit<Stack, 'basicShares'>) => dilutionCurve({ basicShares: 100, ...s }, 10, 60).turns;
    expect(turns({ options: [{ count: 0, strike: 15 }, { count: 10, strike: 20 }, { count: 5, strike: 20 }], convertibles: [{ principal: 100, conversionPrice: 40 }, { principal: 0, conversionPrice: 45 }] })).toEqual([
      { price: 20, why: 'Above $20.00, 15m options start to count.' }, { price: 40, why: 'Above $40.00, the convertible turns from $100m of debt into 2.5m shares.' },
    ]);
    expect(turns({ options: [{ count: 10, strike: 50 }], convertibles: [{ principal: 100, conversionPrice: 50 }, { principal: 200, conversionPrice: 50 }] })).toEqual([
      { price: 50, why: 'Above $50.00, 10m options start to count, and the convertibles turn from $300m of debt into 6m shares.' },
    ]);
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
