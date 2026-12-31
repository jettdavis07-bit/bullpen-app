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
  it('sees a company that makes money lose it again', () => {
    // 300 - 60 of serving - 200 = 40 thousand a month for five months, so 2,200 is there when ten people join. From then on 300 - 60 - 400 = -160: 13 months take 2,080, and the 14th, which is month 19, takes the rest.
    const p = { cash: 2, sales: 0.3, growth: 0, costs: 0.2, serving: 0.2, hires: [{ month: 6, people: 10, each: 0.02 }] }, f = forecast(p); near(f.rows[4]!.cash, 2.2); near(f.rows[17]!.cash, 0.12); expect([f.profitIn, f.againIn, f.outIn, f.alive]).toEqual([1, 6, 19, false]);
    // Down 31 * 160 - 200 = 4,760 at the end of month 36.
    near(f.needs, 4.76); expect(f.say).toBe('It makes money at first, but starts to lose money in month 6. The money runs out in month 19.');
    // Enough cash does not make it a company that pays for itself.
    const rich = forecast({ ...p, cash: 9 }); expect([rich.outIn, rich.alive]).toEqual([null, false]); expect(rich.say).toBe('It makes money at first, but starts to lose money in month 6. After 36 months it still does, and $4.24m is left.');
    // At 4% growth sales pass 400 / 0.8 = 500 in month 15, because 1.04^14 = 1.73 and 1.04^13 = 1.665.
    const grows = forecast({ ...p, growth: 0.04 }); expect([grows.againIn, grows.outIn, grows.alive]).toEqual([6, null, true]); expect(grows.say).toBe('It makes money at first, but starts to lose money in month 6. From month 15 on it makes money, and the least it ever has is $1.8m.');
    expect(forecast({ ...plan, cash: 0.2, hires: [{ month: 12, people: 10, each: 0.02 }] }).say).toBe('The money runs out in month 3. It would have made money from month 9, and lost money again from month 12.');
    // Sales that shrink 2% a month fall under 200 in month 22: 300 * 0.98^21 = 196.3, and 0.98^20 leaves 200.3.
    expect(forecast({ cash: 1, sales: 0.3, growth: -0.02, costs: 0.2 })).toMatchObject({ profitIn: 1, againIn: 22, outIn: null, needs: 0, alive: false });
  });
  it('adds up the bad months, and only those', () => {
    // Sales of 1, 2, 4 and 8 against 5: -4, -3, -1 and +3. The first three months cost 8, and the plan runs on for a year after that.
    const f = forecast({ cash: 10, sales: 1, growth: 1, costs: 5, months: 15 }), step = (x: typeof f, label: string) => x.steps.find((s) => s.label === label);
    expect(f.rows.slice(0, 4).map((r) => r.net)).toEqual([-4, -3, -1, 3]); expect([f.profitIn, f.needs, f.lowest]).toEqual([4, 8, { month: 3, cash: 2 }]); expect(step(f, 'Losses until it makes money')).toMatchObject({ value: 8, say: 'Add up the losses of the first 3 months. This is what it needs in all.' });
    // Sales of 10, 5, 2.5 and 1.25 against 5: +5, 0, -2.5 and -3.75. After the good month it is down 1.25.
    const g = forecast({ cash: 1, sales: 10, growth: -0.5, costs: 5, months: 4 });
    expect([g.profitIn, g.againIn, g.outIn, g.needs]).toEqual([1, 3, 4, 1.25]); expect(step(g, 'The most it is down in these months')).toMatchObject({ value: 1.25, say: 'Add up what every month brings in or loses. The total is lowest after month 4, and it still loses money then.' }); expect(step(g, 'Losses until it makes money')).toBeUndefined();
    // Two months of it take nothing away from what month 1 brought in, so it needs no cash at all.
    const h = forecast({ cash: 1, sales: 10, growth: -0.5, costs: 5, months: 3 }); expect([h.againIn, h.needs]).toEqual([3, 0]); expect(h.steps.map((s) => s.label)).toEqual(['Month 1']);
  });
  it('does not charge more for serving when the price goes up', () => {
    // 25 of 100 goes to serving. At a price 20% higher that is still 25, of 120: 120 - 25 - 200 = -105. If a tenth of the customers leaves, it is 108 - 22.5 - 200.
    const f = (lose: number) => forecast({ cash: 5, sales: 0.1, growth: 0, costs: 0.2, serving: 0.25, change: { month: 2, price: 0.2, lose } }).rows; near(f(0)[1]!.serving, 0.025); near(f(0)[1]!.net, -0.105); near(f(0.1)[2]!.net, -0.1145);
  });
  it('says when new money comes too late', () => {
    // 200 is gone in month 3, after 100 + 90 + 79. The million comes in month 5.
    const spare = (month: number, cash: number) => forecast({ ...plan, cash, raise: { month, amount: 1 } }).steps.find((s) => s.label === 'To spare')!;
    near(spare(5, 0.2).value, 0.743589, 5e-6); expect(spare(5, 0.2).say).toBe('The cash it has, less what it needs. But the cash is gone in month 3, before the new money comes in month 5.'); expect(spare(3, 0.3).say).toBe('The cash it has, less what it needs.');
    // Money that comes after the months shown does not count.
    near(spare(50, 0.2).value, -0.256411, 5e-6);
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
      if (f.alive !== (f.rows[f.rows.length - 1]!.net >= -1e-12 && !f.rows.some((r) => r.cash < -1e-12))) out.push('alive is wrong');
      let total = 0, most = 0; for (const r of f.rows) { total += r.net; most = Math.max(most, -total); } if (Math.abs(most - f.needs) > 1e-9) out.push('needs is wrong');
      if (f.againIn !== null && !(f.rows[f.againIn - 1]!.net < 0 && f.rows[f.againIn - 2]!.net >= -1e-12 && f.againIn > f.profitIn!)) out.push('again is wrong');
      const spends = rng.step(0.05, 1, 0.05); return [...out, ...wrong([f, runwayOf({ cash: p.cash, spends, earns: rng.step(0, 0.6, 0.05) }), whenToRaise({ months: rng.step(1, 30, 0.5) }), cutNowOrLater({ cash: p.cash, burn: spends, less: spends * rng.pick([0.25, 0.5, 1]), wait: [rng.int(0, 1), rng.int(2, 9)] }), burnMultiple({ burned: rng.step(0, 9, 0.5), added: rng.step(-1, 6, 0.5) })])];
    })).toEqual([]);
  });
  it('says what is wrong', () => { expect(complaint(() => runwayOf({ cash: -1, spends: 1 }))).toMatch(/below zero/); expect(complaint(() => forecast({ cash: 1, sales: 1, growth: 0, costs: 1, months: 0 }))).toMatch(/240 months/); expect(complaint(() => cutNowOrLater({ cash: 1, burn: 1, less: 0, wait: [0] }))).toMatch(/above zero/); });
});
