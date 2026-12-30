import { describe, expect, it } from 'vitest';
import { burnMultiple, cutNowOrLater, forecast, growthNeeded, runwayOf, whenToRaise } from '~/finance/startup/runway';
import { complaint, many, near, wrong } from '../credit/helpers';

describe('runway, as our questions ask it', () => {
  it('divides cash by what goes missing', () => {
    // 0.4 - 0.15 = 0.25 a month. 3 / 0.25 = 12. Five people at 12,000: 0.46 - 0.15 = 0.31, and 3 / 0.31 = 9.68. A customer of 30,000 leaves: 3 / 0.28 = 10.7.
    near(runwayOf({ cash: 3, spends: 0.4, earns: 0.15 }).months!, 12); near(runwayOf({ cash: 3, spends: 0.46, earns: 0.15 }).months!, 9.677, 5e-4); near(runwayOf({ cash: 3, spends: 0.4, earns: 0.12 }).months!, 10.714, 5e-4); expect(runwayOf({ cash: 1, spends: 0.1, earns: 0.2 }).months).toBeNull();
  });
  it('counts back to the day to start raising', () => {
    // 12 - 6 - 6 = today. 20 - 6 - 6 = in eight months. With 9 months left it is three months late.
    expect([12, 20, 9].map((months) => [whenToRaise({ months }).start, whenToRaise({ months }).late])).toEqual([[0, 0], [8, 0], [0, 3]]);
  });
  it('makes the same cut worth less every month', () => {
    // 1.2 / 0.1 = 12. After two months 0.8 / 0.1 = 8, after four 0.4 / 0.1 = 4.
    expect(cutNowOrLater({ cash: 1.2, burn: 0.2, less: 0.1, wait: [0, 2, 4] }).rows.map((r) => Math.round(r.months! * 1e6) / 1e6)).toEqual([12, 8, 4]);
  });
  it('divides burn by new revenue', () => {
    // 4 / 5 = 0.8 and 6 / 2 = 3.0.
    near(burnMultiple({ burned: 4, added: 5 }).multiple!, 0.8); near(burnMultiple({ burned: 6, added: 2 }).multiple!, 3); expect(burnMultiple({ burned: 6, added: -1 }).multiple).toBeNull();
  });
});

describe('month by month, as our questions ask it', () => {
  const plan = { cash: 0.5, sales: 0.1, growth: 0.1, costs: 0.2 };
  it('only just makes it at 10%', () => {
    const f = forecast(plan);
    // Sales 100, 110, 121, 133.1, 146.4, 161.1, 177.2, 194.9, 214.4 thousand. Losses 100 + 90 + 79 + 66.9 + 53.6 + 38.9 + 22.8 + 5.1 = 456.4. 500 - 456.4 = 43.6, and month 9 adds 14.4: 57.9.
    expect(f.profitIn).toBe(9); near(f.needs, 0.456411, 5e-6); near(f.lowest.cash, 0.043589, 5e-6); expect(f.lowest.month).toBe(8); near(f.rows[8]!.cash, 0.057948, 5e-6); expect(f.alive).toBe(true); expect(f.outIn).toBeNull();
    expect(f.rows.slice(0, 3).map((r) => Math.round(r.cash * 1000))).toEqual([400, 310, 231]); expect(Math.round(f.rows[5]!.cash * 1000)).toBe(72);
  });
  it('runs out in month seven at 8%', () => {
    const f = forecast({ ...plan, growth: 0.08 }); expect(f.outIn).toBe(7); near(f.needs, 0.551, 5e-4); expect(f.alive).toBe(false);
  });
  it('has room after a cut of $20,000', () => {
    // Costs of 180: 80 + 70 + 59 + 46.9 + 33.6 + 18.9 + 2.8 = 311.3.
    const f = forecast({ ...plan, costs: 0.18 }); near(f.needs, 0.311, 5e-4); near(0.5 - f.needs, 0.189, 5e-4);
  });
  it('lets growth slow down, prices rise and people join', () => {
    // Growth 10%, 9%, 8%: 100, 110, 119.9, 129.5.
    expect(forecast({ ...plan, growthChange: -0.01 }).rows.slice(0, 4).map((r) => Math.round(r.sales * 1e4) / 10)).toEqual([100, 110, 119.9, 129.5]);
    // It stops at 100 * 1.10 * 1.09 * ... * 1.01 = 170.2 thousand and never covers the 200 thousand of costs.
    const slow = forecast({ ...plan, growthChange: -0.01 }); near(slow.rows[35]!.sales, 0.170182, 5e-6); expect(slow.profitIn).toBeNull(); expect(slow.alive).toBe(false);
    // Prices up 20% in month 2 and a tenth of sales leaves: 100 * 1.1 * 1.2 * 0.9 = 118.8. Two hires in month 2 at 10,000: costs 220.
    const f = forecast({ ...plan, change: { month: 2, price: 0.2, lose: 0.1 }, hires: [{ month: 2, people: 2, each: 0.01 }] }); near(f.rows[1]!.sales, 0.1188); near(f.rows[1]!.costs, 0.22); near(f.rows[0]!.costs, 0.2);
    // A quarter of sales goes to serving them: 75 - 200 = -125 in month 1.
    near(forecast({ ...plan, serving: 0.25 }).rows[0]!.net, -0.125);
    // $1m in month 3: 500 - 100 - 90 - 79 + 1,000 = 1,231.
    near(forecast({ ...plan, raise: { month: 3, amount: 1 } }).rows[2]!.cash, 1.231);
  });
  it('finds the slowest growth that works', () => {
    // Between the 8% that fails and the 10% that works.
    const g = growthNeeded(plan)!; expect(g > 0.08 && g < 0.1).toBe(true); expect(forecast({ ...plan, growth: g + 1e-6, months: 240 }).alive).toBe(true); expect(forecast({ ...plan, growth: g - 1e-6, months: 240 }).alive).toBe(false); expect(growthNeeded({ ...plan, sales: 0 })).toBeNull(); expect(growthNeeded({ ...plan, costs: 0.05 })).toBe(0);
  });
});

describe('things that always hold', () => {
  it('ends with the cash it started with and everything that came and went', () => {
    expect(many('plans', 200, (rng) => {
      const p = { cash: rng.step(0.2, 6, 0.1), sales: rng.step(0, 0.5, 0.01), growth: rng.step(-0.02, 0.2, 0.01), growthChange: rng.pick([0, -0.01]), costs: rng.step(0.05, 0.8, 0.01), serving: rng.pick([0, 0.2]), hires: rng.chance(0.4) ? [{ month: rng.int(1, 9), people: rng.int(1, 5), each: 0.012 }] : [], change: rng.chance(0.4) ? { month: rng.int(1, 12), less: 0.03, price: 0.1, lose: 0.05 } : undefined, raise: rng.chance(0.3) ? { month: rng.int(1, 12), amount: 2 } : undefined, months: rng.pick([1, 12, 36]) }, f = forecast(p), out: string[] = [];
      const end = p.cash + f.rows.reduce((s, r) => s + r.net, 0) + (p.raise && p.raise.month <= p.months ? p.raise.amount : 0); if (Math.abs(end - f.rows[f.rows.length - 1]!.cash) > 1e-9) out.push('cash does not add up');
      if (f.alive !== (f.profitIn !== null && !f.rows.some((r) => r.cash < -1e-12 && r.month <= f.profitIn!))) out.push('alive is wrong');
      const spends = rng.step(0.05, 1, 0.05); return [...out, ...wrong([f, runwayOf({ cash: p.cash, spends, earns: rng.step(0, 0.6, 0.05) }), whenToRaise({ months: rng.step(1, 30, 0.5) }), cutNowOrLater({ cash: p.cash, burn: spends, less: spends * rng.pick([0.25, 0.5, 1]), wait: [rng.int(0, 1), rng.int(2, 9)] }), burnMultiple({ burned: rng.step(0, 9, 0.5), added: rng.step(-1, 6, 0.5) })])];
    })).toEqual([]);
  });
  it('says what is wrong', () => { expect(complaint(() => runwayOf({ cash: -1, spends: 1 }))).toMatch(/below zero/); expect(complaint(() => forecast({ cash: 1, sales: 1, growth: 0, costs: 1, months: 0 }))).toMatch(/240 months/); expect(complaint(() => cutNowOrLater({ cash: 1, burn: 1, less: 0, wait: [0] }))).toMatch(/above zero/); });
});
