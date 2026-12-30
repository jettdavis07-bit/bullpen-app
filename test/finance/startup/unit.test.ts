import { describe, expect, it } from 'vitest';
import { cohortTable, costToWin, customerValue, marketplace, monthlyFrom, orderProfit, retention, stillThere } from '~/finance/startup/unit';
import { complaint, many, near, wrong } from '../credit/helpers';

describe('one customer', () => {
  it('follows our question', () => {
    // 50 - 10 = 40. 1 / 4% = 25 months. 40 * 25 = $1,000. 1,000 / 300 = 3.33x. 300 / 40 = 7.5 months. 0.96^12 = 61.3% still there, so 38.7% gone.
    const v = customerValue({ pays: 50, serve: 10, leaves: 0.04, cost: 300 });
    near(v.keep, 40); near(v.stay, 25); near(v.simple, 1000); near(v.ratio, 10 / 3); near(v.payback, 7.5); near(v.goneInYear, 0.3873, 5e-5); near(customerValue({ pays: 50, serve: 10, leaves: 0.05, cost: 300 }).simple, 800);
  });
  it('shows how five times turns into one and a quarter', () => {
    // 50 / 2% = 2,500, over 500 = 5, back in 10 months. 35 / 4% = 875, over 700 = 1.25, back in 20.
    const a = customerValue({ pays: 50, leaves: 0.02, cost: 500 }), b = customerValue({ pays: 35, leaves: 0.04, cost: 700 }); expect([a.simple, a.ratio, a.payback, b.simple, b.ratio, b.payback].map((x) => Math.round(x * 1e6) / 1e6)).toEqual([2500, 5, 10, 875, 1.25, 20]);
  });
  it('is worth less once later money counts for less', () => {
    // 12% a year is 1.12^(1/12) - 1 = 0.94888% a month. 40 / 0.0494888 = $808.26. Adding 600 months one by one gives the same.
    const v = customerValue({ pays: 50, serve: 10, leaves: 0.04, cost: 300, rate: 0.12 }); near(v.discounted!, 808.26, 5e-3);
    let slow = 0; for (let k = 1; k <= 3000; k++) slow += (40 * 0.96 ** (k - 1)) / 1.12 ** (k / 12); near(v.discounted!, slow, 5e-7);
  });
  it('can be read from a real group', () => {
    // 1 + 0.8 + 0.7 + 0.65 = 3.15 months of $40 = $126. Last month 65 / 70 stayed, so 7.14% left. What is still to come: 40 * 0.65 * 13 = $338. In all $464.
    const g = customerValue({ pays: 50, serve: 10, leaves: 0.04, cost: 300, group: [1, 0.8, 0.7, 0.65] }).fromGroup!; near(g.seen, 126); near(g.tail, 338); near(g.value, 464);
    // A group that loses 4% every month gives the simple answer.
    near(customerValue({ pays: 50, serve: 10, leaves: 0.04, cost: 300, group: Array.from({ length: 9 }, (_, i) => 0.96 ** i) }).fromGroup!.value, 1000);
  });
  it('takes longer to earn back when some leave first', () => {
    // 40 * (1 - 0.96^n) / 0.04 = 300, so 0.96^n = 0.7 and n = ln 0.7 / ln 0.96 = 8.74. At a cost of $1,000 it never comes back.
    near(customerValue({ pays: 50, serve: 10, leaves: 0.04, cost: 300 }).slowPayback!, 8.737, 5e-4); expect(customerValue({ pays: 50, serve: 10, leaves: 0.04, cost: 1000 }).slowPayback).toBeNull();
  });
  it('turns a yearly loss into a monthly one', () => { near(stillThere(monthlyFrom(0.3), 12), 0.7); });
});

describe('ways of finding customers', () => {
  it('shows what the average hides', () => {
    // Ads: 20,000 / 40 = $500. 60 came through friends for free. 20,000 / 100 = $200 on average.
    const r = costToWin([{ name: 'Ads', spend: 20000, customers: 40 }, { name: 'Friends', spend: 0, customers: 60 }]); near(r.blended, 200); near(r.paid!, 500); near(r.rows[0]!.each!, 500); expect(r.rows[1]!.each).toBe(0);
  });
  it('does not divide by nobody', () => { expect(costToWin([{ name: 'Ads', spend: 100, customers: 0 }, { name: 'Shows', spend: 100, customers: 2 }]).rows[0]!.each).toBeNull(); });
});

describe('customers who stay', () => {
  it('follows our question', () => {
    // 90 * 12,500 = 1,125,000 of 1,000,000 = 112.5%. Gross: 900,000 of 1,000,000 = 90%. After five years 1.125^5 = 1.80.
    const r = retention([{ name: 'Left', customers: 10, before: 10000, after: 0 }, { name: 'Stayed', customers: 90, before: 10000, after: 12500 }]); near(r.net, 1.125); near(r.gross, 0.9); near(r.customersLost, 0.1); near(r.revenueLost, 0.1); near(r.net ** 5, 1.802, 5e-4);
  });
  it('tells losing customers from losing revenue', () => {
    // 10 small ones paid 1,000 each, 90 big ones 10,000. 10% of the customers left with 10,000 / 910,000 = 1.1% of the revenue. 20 of the big ones now pay 8,000.
    const r = retention([{ name: 'Small', customers: 10, before: 1000, after: 0 }, { name: 'Big', customers: 70, before: 10000, after: 10000 }, { name: 'Cut back', customers: 20, before: 10000, after: 8000 }]);
    near(r.customersLost, 0.1); near(r.revenueLost, 10 / 910); near(r.gross, 860 / 910); near(r.net, 860 / 910); expect(r.say).toMatch(/the small ones are leaving/);
  });
  it('compares groups at the same age', () => {
    // First: 100, 80, 70. Second: 200, 140. Month 2: 220 of 300 = 73.3%. Second less first at month 2: 70% - 80%.
    const c = cohortTable([{ name: 'January', active: [100, 80, 70] }, { name: 'February', active: [200, 140] }]); near(c.average[1]!, 220 / 300); near(c.average[2]!, 0.7); near(c.change!, -0.1); expect(c.say).toMatch(/leave faster/); expect(c.block).toMatchObject({ rows: [['January', '100%', '80%', '70%'], ['February', '100%', '70%', '']] });
  });
});

describe('one order', () => {
  const shirt = { price: 60, making: 15, shipping: 8, cardFee: 2, returns: 5, ads: 20, fixed: 10000 };
  it('follows our question', () => {
    // 60 - 15 - 8 - 2 - 5 = 30. Less 20 of ads is 10. 60 / 30 = $2 of sales for each dollar of ads. 10,000 / 10 = 1,000 shirts.
    const r = orderProfit(shirt); near(r.beforeAds, 30); near(r.left, 10); near(r.breakEvenPerAdDollar!, 2); near(r.perAdDollar!, 3); near(r.orders!, 1000);
    // 20% off: 48 - 30 = 18, less 20 is -2. No number of shirts covers the rent.
    const s = orderProfit({ ...shirt, discount: 0.2 }); near(s.pays, 48); near(s.beforeAds, 18); near(s.left, -2); expect(s.orders).toBeNull();
  });
  it('works out the card fee and the returns', () => {
    // 2.9% of 60 + 0.30 = $2.04. One in ten comes back and costs $30, so $3 an order. 60 - 15 - 2.04 - 3 = $39.96.
    near(orderProfit({ price: 60, making: 15, cardFee: { rate: 0.029, fixed: 0.3 }, returns: { rate: 0.1, each: 30 } }).left, 39.96);
  });
});

describe('a marketplace', () => {
  it('follows our question', () => {
    // 50 * 12% = 6, less 50 * 3% = 1.5 is 4.5. At 15% it keeps 7.5.
    const m = marketplace({ sales: 50, take: 0.12, costs: 0.03 }); near(m.revenue, 6); near(m.left, 4.5); near(m.sellers, 44); near(marketplace({ sales: 50, take: 0.15 }).revenue, 7.5);
  });
});

describe('things that always hold', () => {
  it('writes sentences and sums that are right', () => {
    expect(many('units', 200, (rng) => {
      const pays = rng.step(5, 500, 5), v = customerValue({ pays, serve: Math.min(pays - 1, rng.step(0, 80, 2.5)), leaves: rng.step(0.005, 0.15, 0.005), cost: rng.step(20, 3000, 10), rate: rng.pick([undefined, 0, 0.1, 0.15]), group: rng.chance(0.5) ? [1, rng.step(0.6, 1, 0.05), rng.step(0.3, 0.6, 0.05)] : undefined }), out: string[] = [];
      if (v.discounted !== null && v.discounted > v.simple + 1e-9) out.push('discounting added value'); if (v.slowPayback !== null && v.slowPayback < v.payback - 0.6) out.push('leavers made it faster');
      const r = retention([{ name: 'a', customers: rng.int(1, 40), before: rng.step(100, 5000, 100), after: 0 }, { name: 'b', customers: rng.int(1, 90), before: 2000, after: rng.step(500, 4000, 100) }]); if (r.net < r.gross - 1e-12) out.push('net below gross');
      const order = orderProfit({ price: rng.step(20, 200, 5), discount: rng.pick([0, 0.1, 0.25]), making: rng.step(2, 60, 1), shipping: rng.pick([0, 5, 7.5]), cardFee: rng.pick([undefined, 2, { rate: 0.029, fixed: 0.3 }]), returns: rng.pick([undefined, 4, { rate: 0.15, each: 20 }]), ads: rng.pick([0, 10, 25]), fixed: rng.pick([undefined, 5000, 12000]) });
      if (Math.abs(order.lines.filter((l) => !l.total).reduce((s, l) => s + l.value, 0) - order.left) > 1e-9) out.push('the lines do not add up');
      const groups = Array.from({ length: rng.int(1, 4) }, (_, i) => { let n = rng.int(50, 300); return { name: `Group ${i + 1}`, active: Array.from({ length: 5 - i }, () => { const now = n; n = Math.round(n * rng.float(0.6, 1)); return now; }) }; });
      return [...out, ...wrong([v, r, order, cohortTable(groups), costToWin([{ name: 'Ads', spend: rng.step(0, 50000, 500), customers: rng.int(1, 90) }, { name: 'Search', spend: rng.step(100, 9000, 100), customers: rng.int(0, 40) }]), marketplace({ sales: rng.step(5, 900, 5), take: rng.step(0.05, 0.3, 0.01), costs: rng.pick([0, 0.03]) })])];
    })).toEqual([]);
  });
  it('says what is wrong', () => {
    expect(complaint(() => customerValue({ pays: 10, serve: 12, leaves: 0.04, cost: 300 }))).toMatch(/more than it costs/); expect(complaint(() => customerValue({ pays: 10, leaves: 0, cost: 300 }))).toMatch(/leave every month/); expect(complaint(() => customerValue({ pays: 10, leaves: 0.1, cost: 5, group: [1, 1.1] }))).toMatch(/only get smaller/);
    expect(complaint(() => orderProfit({ price: 0, making: 5 }))).toMatch(/above zero/); expect(complaint(() => retention([]))).toMatch(/customers/); expect(complaint(() => marketplace({ sales: 5, take: 1.2 }))).toMatch(/between 0% and 100%/); expect(complaint(() => costToWin([]))).toMatch(/at least one/); expect(complaint(() => cohortTable([]))).toMatch(/group/);
  });
});
