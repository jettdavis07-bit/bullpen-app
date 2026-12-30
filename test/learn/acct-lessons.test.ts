/** What the later accounting lessons say, worked out by hand and compared with what their dials show. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import type { Lesson, Play } from '~/core/lesson';
import { Rng } from '~/core/rng';
import { lesson as accrual } from '~/content/lessons/acct/accrual';
import { lesson as debt } from '~/content/lessons/acct/debt';
import { lesson as gw } from '~/content/lessons/acct/gw';
import { lesson as inv } from '~/content/lessons/acct/inv';
import { lesson as qoe } from '~/content/lessons/acct/qoe';
import { lesson as sbc } from '~/content/lessons/acct/sbc';
import { lesson as tax } from '~/content/lessons/acct/tax';

type Dials = Record<string, number>;
const plays = (l: Lesson): Play[] => l.steps.flatMap((s) => (s.type === 'play' ? [s.play] : []));
const start = (p: Play): Dials => Object.fromEntries(p.dials.map((d) => [d.id, d.value]));
/** Turns some dials, leaves the others where they start, and checks every result against numbers worked out by hand. */
function shows(p: Play, turned: Dials, byHand: number[], say?: RegExp) {
  const r = p.work({ ...start(p), ...turned });
  expect(r.out).toHaveLength(byHand.length);
  r.out.forEach((o, i) => expect(o.value, `${o.label} at ${JSON.stringify(turned)}`).toBeCloseTo(byHand[i], 6));
  if (say) expect(r.say).toMatch(say);
}
/** Which settings of one dial meet the goal, with the others where they start. */
function meets(p: Play, id: string, fixed: Dials = {}): number[] {
  const d = p.dials.find((x) => x.id === id)!, n = Math.round((d.max - d.min) / d.step) + 1;
  return Array.from({ length: n }, (_, i) => +(d.min + i * d.step).toFixed(6)).filter((x) => p.goal!.done({ ...start(p), ...fixed, [id]: x }));
}

/** Every question of one kind in a lesson, drawn twenty times. */
const drawn = <K extends Draft['kind']>(l: Lesson, kind: K): Extract<Draft, { kind: K }>[] => {
  const all = Array.from({ length: 20 }, (_, i) => i + 1).flatMap((seed) => l.steps.flatMap((s) => (s.type === 'try' ? [typeof s.task === 'function' ? s.task(new Rng(seed)) : s.task] : []))).filter((t): t is Extract<Draft, { kind: K }> => t.kind === kind);
  expect(all).toHaveLength(20); // a question that has gone missing must not pass unseen
  return all;
};
/** The dollar amounts in a sentence, in order. */
const amounts = (s: string): number[] => [...s.matchAll(/\$([\d.]+)/g)].map((m) => Number(m[1]));

describe('the questions with fresh numbers, worked out again from what they show', () => {
  it('inventory: the price less the cost that goes first', () => {
    for (const t of drawn(inv, 'number')) { const [older, newer, price] = amounts(t.prompt); expect(newer).toBeGreaterThan(older); expect(t.fields.map((f) => f.answer)).toEqual([price - older, price - newer]); }
  });
  it('tax: a quarter of what the old loss may not cover', () => {
    const seen = new Set<boolean>();
    for (const t of drawn(tax, 'number')) { const [old, profit] = amounts(t.prompt), used = Math.min(old, 0.8 * profit); seen.add(old > 0.8 * profit); expect(t.fields[0].answer).toBeCloseTo((profit - used) / 4, 6); expect(t.fields[1].answer).toBeCloseTo(old - used, 6); }
    expect(seen.size).toBe(2); // sometimes the limit decides, and sometimes the loss does
  });
  it('quality of earnings: what leaves goes back, what comes every year stays, and a lucky gain comes off', () => {
    for (const t of drawn(qoe, 'number')) {
      const box = t.show![0]; if (box.type !== 'facts') throw new Error('The facts are gone.');
      const [reported, owner, manager, storm, , lawsuit, multiple] = box.items.map((i) => Number(i.value)), ebitda = reported + owner - manager + storm - lawsuit;
      expect(t.fields[0].answer).toBeCloseTo(ebitda, 6); expect(t.fields[1].answer).toBeCloseTo(ebitda * multiple, 6);
    }
  });
  it('accrual: the six quick ones', () => { expect(drawn(accrual, 'rapid')[0].items.map((i) => i.answer)).toEqual([3, 5, 0, 12, 2, 0]); });
});

describe('accrual: a gym that is paid before it opens', () => {
  const [sell] = plays(accrual);
  it('earns a twelfth for each month and never moves the cash', () => {
    shows(sell, {}, [24, 0, 24], /done nothing/);
    shows(sell, { months: 1 }, [24, 2, 22]);
    shows(sell, { months: 9, amount: 48 }, [48, 36, 12]);
    shows(sell, { months: 12 }, [24, 24, 0], /nothing is owed/);
  });
  it('reaches $30m of revenue only with cash and time together', () => {
    expect(meets(sell, 'months')).toEqual([]); // $24m can never be $30m
    expect(meets(sell, 'months', { amount: 36 })).toEqual([10]);
    expect(meets(sell, 'months', { amount: 60 })).toEqual([6]);
    expect(meets(sell, 'amount')).toEqual([]); // no month given, nothing earned
  });
});

describe('inventory: one box, and forty that nobody wants', () => {
  const [box, shelf] = plays(inv);
  it('books the cost on the day the box leaves', () => {
    // on the shelf, owed to the supplier, owed by the shop, cash, profit
    shows(box, { today: 0 }, [60, 60, 0, 0, 0]);
    shows(box, { today: 25 }, [60, 60, 0, 0, 0]);
    shows(box, { today: 30 }, [60, 0, 0, -60, 0]);
    shows(box, { today: 45 }, [0, 0, 100, -60, 40]);
    shows(box, { today: 90 }, [0, 0, 0, 40, 40]);
    expect(meets(box, 'today')).toEqual([45, 50, 55, 60, 65, 70]);
  });
  it('writes down only what will not come back, and never writes up', () => {
    shows(shelf, {}, [60, 0, 1200]); // 40 boxes at $90 that cost $60
    shows(shelf, { fetch: 60 }, [60, 0, 0]);
    shows(shelf, { fetch: 55 }, [55, -200, 0]);
    shows(shelf, { fetch: 20 }, [20, -1600, 0]);
    expect(meets(shelf, 'fetch')).toEqual([55]);
  });
});

describe('tax: old losses and fast deductions', () => {
  const [loss, machine] = plays(tax);
  it('lets an old loss cover 80% of a year and taxes the rest at 25%', () => {
    shows(loss, {}, [80, 5, 20], /year 2/);
    shows(loss, { profit: 125 }, [100, 6.25, 0], /after one year/);
    shows(loss, { profit: 25 }, [20, 1.25, 80], /year 5/); // $20m a year for five years
    shows(loss, { loss: 0 }, [0, 25, 0], /no old loss/);
    expect(meets(loss, 'profit')).toEqual([125, 150, 175, 200]);
    expect(meets(loss, 'profit', { loss: 75 })).toEqual([]); // the loss has to stay at $100m
  });
  it('never lets the old loss save more or less than a quarter of itself', () => {
    const chart = loss.work({ profit: 50, loss: 200 }).chart!;
    if (chart.kind !== 'stack') throw new Error('The chart changed kind.');
    const [paid, covered] = chart.series.map((s) => s.values);
    expect(covered.reduce((a, b) => a + b)).toBeCloseTo(50, 6); // five years of $40m, a quarter of it saved
    paid.forEach((p, i) => expect(p + covered[i]).toBeCloseTo(12.5, 6));
  });
  it('puts tax off for a while and pays all of it back by year 5', () => {
    // deducted on the return, deducted in the books, tax put off
    [20, 15, 10, 5, 0].forEach((off, i) => shows(machine, { year: i + 1 }, [100, 20 * (i + 1), off]));
    shows(machine, { share: 0.6, year: 2 }, [70, 40, 7.5]); // 60 and then a quarter of the other 40
    expect(meets(machine, 'year')).toEqual([5]);
    expect(meets(machine, 'year', { share: 0.2 })).toEqual([1, 2, 3, 4, 5]); // the same speed as the books
  });
});

describe('stock pay: the same profit, more cash, more shares', () => {
  const [years, undo] = plays(sbc);
  it('keeps the $40m and costs the owners a part of the company', () => {
    // net income, cash so far, shares, net income per share
    shows(years, {}, [45, 45, 100, 0.45], /are 10%/);
    shows(years, { stock: 1 }, [45, 85, 102, 45 / 102]);
    shows(years, { stock: 0.5, years: 4 }, [45, 260, 104, 45 / 104]);
    shows(years, { stock: 1, years: 10 }, [45, 850, 120, 0.375], /8\.3%/);
    expect(meets(years, 'years')).toEqual([]); // cash pay gets to $450m in ten years
    expect(meets(years, 'years', { stock: 1 })).toEqual([9, 10]);
  });
  it('costs what cash pay costs once the shares are bought back', () => {
    // shares, cash added, cash added if all pay were cash
    shows(undo, {}, [102, 85, 45]);
    shows(undo, { buyback: 40 }, [100, 45, 45], /as many shares/);
    shows(undo, { stock: 0 }, [100, 45, 45]);
    expect(meets(undo, 'buyback')).toEqual([40, 50, 60]);
    expect(meets(undo, 'stock')).toEqual([]); // paying less in stock is not the way out
  });
});

describe('debt: a loan next to a lease', () => {
  const [both] = plays(debt), at = (year: number, rate: number) => both.work({ year, rate });
  /** The level payment that turns $100m into $50m in five years, from the formula in the textbooks. */
  const payment = (r: number) => 100 * r + (50 * r) / ((1 + r) ** 5 - 1);
  it('shows the first year in the opening text', () => {
    expect(payment(0.06)).toBeCloseTo(14.8698, 4);
    shows(both, {}, [60, 60 - payment(0.06), 60 - 10 - 6, 60 - payment(0.06)], /more than/);
  });
  it('adds up to the same cost over five years at every rate', () => {
    for (const rate of [0.02, 0.06, 0.1]) {
      const profit = (i: number) => [1, 2, 3, 4, 5].reduce((n, y) => n + at(y, rate).out[i].value, 0);
      expect(profit(2)).toBeCloseTo(profit(3), 6);
      expect(profit(3)).toBeCloseTo(5 * (60 - payment(rate)), 6);
    }
  });
  it('is owed what the ovens can be sold for at the end, and the lease owes nothing', () => {
    const row = at(5, 0.06).table!.rows.at(-1)!;
    expect(row[1]).toBeCloseTo(50, 6); expect(row[2]).toBe(0);
    // Halfway, the rent still to come is worth what is left of the loan less today’s value of the last $50m.
    const mid = at(3, 0.06).table!.rows.at(-1)!;
    expect(Number(mid[1]) - Number(mid[2])).toBeCloseTo(50 / 1.06 ** 2, 6);
  });
  it('turns round in year 4 at every rate, and calls year 3 even', () => {
    for (const rate of [0.02, 0.04, 0.06, 0.08, 0.1]) expect(meets(both, 'year', { rate })).toEqual([4, 5]);
    expect(at(3, 0.06).say).toMatch(/about the same/);
  });
  it('is a lease US rules let the renter call an operating lease', () => {
    const today = [1, 2, 3, 4, 5].reduce((n, y) => n + payment(0.06) / 1.06 ** y, 0);
    expect(today / 100).toBeLessThan(0.9); // most of its price is 90% in practice
    expect(5 / 10).toBeLessThan(0.75); // half of the ten years the ovens last
  });
});

describe('goodwill: bought once, written off once', () => {
  const [bought, written] = plays(gw);
  it('is the price less what the list is worth', () => {
    shows(bought, {}, [200, 300]);
    shows(bought, { owns: 400, owes: 100 }, [300, 200]);
    shows(bought, { price: 200, owns: 300 }, [250, 0], /\$50m less/); // a bargain has no goodwill
    expect(meets(bought, 'owns')).toEqual([550, 600]);
    expect(meets(bought, 'price')).toEqual([]); // paying less does not count
  });
  it('lowers profit and equity by all of it, and nothing else', () => {
    // EBITDA, cash, net income, equity, debt as a part of debt and equity
    shows(written, {}, [200, 60, 105, 800, 1 / 3]);
    shows(written, { amount: 300 }, [200, 60, -195, 500, 4 / 9], /broken/);
    shows(written, { amount: 200 }, [200, 60, -95, 600, 0.4], /still holds/); // exactly at the limit
    expect(meets(written, 'amount')).toEqual([220, 240, 260, 280, 300]);
  });
});

describe('quality of earnings: what a buyer pays for', () => {
  const [list] = plays(qoe);
  it('starts where the seller does and ends at $12.1m', () => {
    shows(list, {}, [16, 128], /\$14\.4m/);
    shows(list, { savings: 0 }, [14.2, 113.6], /\$9\.6m/);
    shows(list, { savings: 0, layoffs: 0 }, [13, 104], /will cost \$0\.5m/);
    shows(list, { savings: 0, layoffs: 0, owner: 1.5 }, [12.5, 100], /insurer/);
    shows(list, { savings: 0, layoffs: 0, owner: 1.5, flood: 0.6 }, [12.1, 96.8], /can explain/);
    shows(list, { savings: 0, layoffs: 0, owner: 0, flood: 0.6 }, [10.6, 84.8], /can prove/);
  });
  it('has one answer', () => {
    const none = { savings: 0, layoffs: 0, owner: 1.5, flood: 0.6 };
    expect(meets(list, 'owner', none)).toEqual([1.5]);
    expect(meets(list, 'flood', none)).toEqual([0.6]);
    expect(meets(list, 'layoffs', none)).toEqual([0]);
    expect(meets(list, 'savings', none)).toEqual([0]);
  });
});
