import { describe, expect, it } from 'vitest';
import { priceAt } from '~/finance/credit/bond';
import { buyerPrice, rateChange, readCurve, swapFlows, swapValue, yieldFor } from '~/finance/credit/rates';
import { complaint, many, near, wrong } from './helpers';

const curve = (a: number, b: number, c: number) => [{ years: 0.25, yield: a }, { years: 2, yield: b }, { years: 10, yield: c }];

describe('the yield curve', () => {
  it('reads the two curves of our question', () => {
    const up = readCurve(curve(0.03, 0.034, 0.04)), down = readCurve(curve(0.05, 0.044, 0.04)), flat = readCurve(curve(0.04, 0.041, 0.041));
    near(up.slope, 0.01); expect([up.shape, down.shape, flat.shape]).toEqual(['normal', 'upside down', 'flat']); near(down.slope, -0.01); expect(down.say).toMatch(/3 months/);
  });
  it('works out what the time in between has to pay', () => {
    // One year at 4% and two at 5%: 1.05^2 / 1.04 = 1.1025 / 1.04 = 1.060096, so 6.01% for the second year.
    near(readCurve([{ years: 1, yield: 0.04 }, { years: 2, yield: 0.05 }]).forwards[0]!.rate, 0.060096, 5e-7);
    // Lending twice comes to the same as lending once, whatever the curve.
    const c = readCurve(curve(0.05, 0.044, 0.04)), [a, b] = c.forwards; near(1.05 ** 0.25 * (1 + a!.rate) ** 1.75 * (1 + b!.rate) ** 8, 1.04 ** 10);
  });
  it('sees a hump, and a dip', () => {
    const at = (one: number, five: number, ten: number) => readCurve([{ years: 1, yield: one }, { years: 5, yield: five }, { years: 10, yield: ten }]);
    expect(at(0.04, 0.055, 0.041)).toMatchObject({ shape: 'humped', say: 'The curve has a hump. Lending for 5 years pays 5.5%, which is more than 4% for 1 year and 4.1% for 10 years.' });
    // A quarter of a point above both ends is a hump, and anything less is not. The longer end at 4.5% keeps the curve normal with a middle of 4.7%.
    expect([at(0.04, 0.0425, 0.04).shape, at(0.04, 0.0424, 0.04).shape, at(0.04, 0.047, 0.045).shape, at(0.05, 0.0524, 0.04).shape]).toEqual(['humped', 'flat', 'normal', 'upside down']);
    expect(at(0.05, 0.04, 0.05)).toMatchObject({ shape: 'dipped', say: 'The curve dips in the middle. Lending for 5 years pays 4%, which is less than 5% for 1 year and 5% for 10 years.' });
    // First down by 1.5 points, then up by 1.75. A quarter of a point below both ends is a dip, whatever the ends do, and anything less is not
    expect(readCurve([{ years: 0.25, yield: 0.05 }, { years: 2, yield: 0.035 }, { years: 10, yield: 0.0525 }]).say).toBe('The curve dips in the middle. Lending for 2 years pays 3.5%, which is less than 5% for 3 months and 5.25% for 10 years.'); expect([at(0.04, 0.0375, 0.045).shape, at(0.04, 0.0376, 0.045).shape, at(0.05, 0.0374, 0.04).shape, at(0.05, 0.0376, 0.04).shape]).toEqual(['dipped', 'normal', 'dipped', 'upside down']);
    // Up to 5.5%, down to 3%, and back to 4%: the dip is one point deep and the hump one and a half high
    const both = [{ years: 1, yield: 0.04 }, { years: 3, yield: 0.055 }, { years: 5, yield: 0.03 }, { years: 10, yield: 0.04 }]; expect(readCurve(both).shape).toBe('humped'); expect(readCurve(both.map((p) => ({ ...p, yield: 0.08 - p.yield }))).shape).toBe('dipped'); expect(at(0.05, 0.049, 0.05).say).toBe('The curve is flat. Long loans pay about the same as short ones.');
    expect(wrong([at(0.04, 0.055, 0.041), at(0.05, 0.04, 0.05)])).toEqual([]);
  });
  it('reads between two points', () => {
    // From 2 to 10 years it goes from 3.4% to 4.0%. Five years is 3/8 of the way: 3.4% + 0.225% = 3.625%.
    near(yieldFor(curve(0.03, 0.034, 0.04), 5), 0.03625); near(yieldFor(curve(0.03, 0.034, 0.04), 30), 0.04); near(yieldFor(curve(0.03, 0.034, 0.04), 0.1), 0.03);
  });
});

describe('a loan that floats', () => {
  it('follows our question', () => {
    // 300 * (3% + 3.5%) = 19.5, then 22.5, 24, 28.5, 31.5. Fixed at 8% is 24. They meet at 8% - 3.5% = 4.5%. One point is $3m.
    const r = rateChange({ floating: 300, margin: 0.035, fixedRate: 0.08 }, [0.03, 0.04, 0.045, 0.06, 0.07]); expect(r.rows.map((x) => Math.round(x.total * 1e6) / 1e6)).toEqual([19.5, 22.5, 24, 28.5, 31.5]); near(r.even!, 0.045); near(r.perPoint, 3); near(r.rows[4]!.change, 12);
  });
  it('leaves the fixed part alone, and shows coverage', () => {
    // 200 * 7% = 14 and 100 * 6% = 6, so 20: 80 / 20 = 4.0x. Two points more: 18 + 6 = 24: 80 / 24 = 3.33x.
    const r = rateChange({ floating: 200, margin: 0.03, fixed: 100, fixedRate: 0.06, ebitda: 80 }, [0.04, 0.06]); near(r.rows[0]!.total, 20); near(r.rows[0]!.coverage!, 4); near(r.rows[1]!.total, 24); near(r.rows[1]!.coverage!, 80 / 24);
  });
  it('does not go below the floor', () => {
    // The base rate is 0.5% and the floor 1%: 300 * (1% + 3.5%) = 13.5.
    near(rateChange({ floating: 300, margin: 0.035, floor: 0.01 }, [0.005]).rows[0]!.total, 13.5);
  });
  it('counts the floor in what one more point costs', () => {
    // 400 and a floor of 2%. From 1% one point only reaches the floor. From 1.5% it reaches 2.5%, half a point above it: $2m. From 2% it is a whole point: $4m.
    const from = (base: number, floor?: number) => { const r = rateChange({ floating: 400, margin: 0.03, floor }, [base, base + 0.01]); near(r.perPoint, r.rows[1]!.change); return { cost: Math.round(r.perPoint * 1e6) / 1e6, step: r.steps.find((s) => s.label === 'One point more costs')! }; };
    expect([from(0.01, 0.02), from(0.015, 0.02), from(0.02, 0.02), from(0.01), from(0.017, 0.03)].map((x) => x.cost)).toEqual([0, 2, 4, 4, 0]);
    expect(from(0.01, 0.02).step).toMatchObject({ say: 'The base rate is 1%. One point more does not get it past the floor of 2%, so the bill stays the same.', math: undefined }); expect(from(0.015, 0.02).step).toMatchObject({ say: 'The loan already counts 2%, so only what lies above that is new.', math: '$400m * (2.5% - 2%) = $2m' }); expect(from(0.02, 0.02).step.say).toBe('Only the floating part moves.');
  });
  it('never costs the same as a fixed rate that lies below the floor', () => {
    // With a floor of 4% and a margin of 3% the loan costs 7% or more. A bond at 6% is cheaper whatever happens, and one at 7% or 8% can be matched.
    const at = (fixedRate: number) => rateChange({ floating: 400, margin: 0.03, floor: 0.04, fixed: 200, fixedRate }, [0.03, 0.05]); expect(at(0.06).even).toBeNull(); near(at(0.07).even!, 0.04); near(at(0.08).even!, 0.05);
    expect(at(0.06).say).toMatch(/With its floor the loan never costs less than 7%, so it costs more than the fixed rate of 6% whatever the base rate does\.$/); expect(at(0.08).say).not.toMatch(/floor/); expect(at(0.06).steps.some((s) => /cost the same/.test(s.label))).toBe(false); expect(wrong([at(0.06), at(0.07)])).toEqual([]);
  });
  it('does not say that a loss covers the interest', () => { const r = rateChange({ floating: 400, margin: 0.03, ebitda: -20 }, [0.04, 0.05]); near(r.rows[0]!.coverage!, -20 / 28); expect(r.say).toMatch(/There is no EBITDA to pay it with\.$/); expect(r.steps.find((s) => s.unit === 'x')!.say).toBe('There are no earnings to pay the bill with.'); expect(wrong(r)).toEqual([]); });
  it('does not promise more debt at the same rate', () => expect(buyerPrice({ ebitda: 100, coverage: 2, equity: 400, rates: [0.08, 0.08] }).say).toBe('At 8% the buyer can pay $1,025m, or 10.3x EBITDA. The rate stays the same, and so does the price.'));
  it('changes what a buyer can pay', () => {
    // 100 / 2 = 50 of interest. 50 / 6% = 833.3, plus 400 = 1,233.3, or 12.3x. 50 / 10% = 500, plus 400 = 900, or 9.0x.
    const r = buyerPrice({ ebitda: 100, coverage: 2, equity: 400, rates: [0.06, 0.1] }).rows; near(r[0]!.debt, 2500 / 3); near(r[0]!.price, 1233.33, 5e-3); near(r[0]!.multiple, 12.333, 5e-4); near(r[1]!.debt, 500); near(r[1]!.multiple, 9);
  });
});

describe('a swap', () => {
  it('turns a floating loan into a fixed one', () => {
    // $300m at the base rate plus 3.5%, and a swap at 4.5%. At 3%: 19.5 on the loan and 4.5 to the bank. At 6%: 28.5 on the loan and 4.5 from the bank. 24 each time, which is 8%.
    const r = swapFlows({ notional: 300, fixed: 0.045, margin: 0.035, bases: [0.03, 0.06, 0.045] }); expect(r.rows.map((x) => [x.loan, x.settles, x.total].map((y) => Math.round(y * 1e6) / 1e6))).toEqual([[19.5, -4.5, 24], [28.5, 4.5, 24], [24, 0, 24]]); near(r.allIn, 0.08);
  });
  it('gains when rates go up', () => {
    // $100m fixed at 4%, and a new swap costs 5%: $1m a year for three years at 5% = 0.95238 + 0.90703 + 0.86384 = 2.72325.
    near(swapValue({ notional: 100, fixed: 0.04, now: 0.05, years: 3 }).value, 2.72325, 5e-6);
    // The same as owing a bond with a 4% coupon that now trades below what it pays back.
    expect(many('swaps', 80, (rng) => { const fixed = rng.step(0.01, 0.09, 0.005), now = rng.step(0.01, 0.09, 0.005), years = rng.int(1, 20), v = swapValue({ notional: 100, fixed, now, years }); return Math.abs(v.value - (100 - priceAt({ coupon: fixed, years }, now))) < 1e-9 ? wrong(v) : [`${fixed} ${now} ${years}`]; })).toEqual([]);
  });
});

describe('things that always hold', () => {
  it('writes sentences and sums that are right', () => {
    expect(many('rates', 200, (rng) => {
      const margin = rng.step(0.01, 0.06, 0.0025), base = rng.step(0, 0.08, 0.0025), fixed = rng.pick([0, 100, 250]), l = rateChange({ floating: rng.pick([0, 150, 420]) + (fixed ? 0 : 50), margin, floor: rng.pick([undefined, 0.01, 0.03]), fixed, fixedRate: fixed || rng.chance(0.5) ? rng.step(0.04, 0.12, 0.005) : undefined, ebitda: rng.pick([undefined, 90]) }, [base, base + 0.02, base + 0.03]);
      const s = swapFlows({ notional: rng.step(50, 800, 50), fixed: rng.step(0.01, 0.07, 0.0025), margin, bases: [base, rng.step(0, 0.09, 0.005)] }), out = s.rows.some((r) => Math.abs(r.total - s.rows[0]!.total) > 1e-9) ? ['the swap does not fix the rate'] : [];
      return [...out, ...wrong([l, s, buyerPrice({ ebitda: rng.step(20, 300, 10), coverage: rng.pick([1.5, 2, 3]), equity: rng.step(0, 600, 50), rates: [rng.step(0.05, 0.12, 0.005), rng.step(0.05, 0.12, 0.005)] }), readCurve(curve(rng.step(0, 0.06, 0.0025), rng.step(0.01, 0.06, 0.0025), rng.step(0.02, 0.06, 0.0025)))])];
    })).toEqual([]);
  });
  it('says what is wrong', () => {
    expect(complaint(() => readCurve([{ years: 1, yield: 0.04 }]))).toMatch(/two or more/); expect(complaint(() => rateChange({ floating: 0, margin: 0.03 }, [0.04]))).toMatch(/some debt/); expect(complaint(() => rateChange({ floating: 0, margin: 0.03, fixed: 50 }, [0.04]))).toMatch(/needs its rate/); expect(complaint(() => buyerPrice({ ebitda: 0, coverage: 2, equity: 1, rates: [0.05] }))).toMatch(/above zero/); expect(complaint(() => swapFlows({ notional: 0, fixed: 0.04, bases: [0.03], margin: 0.02 }))).toMatch(/amount/);
  });
});
