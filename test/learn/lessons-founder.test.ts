/** What the founder lessons say, worked out by hand and compared with what their dials show. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import { fmt, type Unit } from '~/core/fmt';
import type { Lesson, Play } from '~/core/lesson';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { lesson as captable } from '~/content/lessons/founder/captable';
import { lesson as runway } from '~/content/lessons/founder/runway';
import { lesson as safe } from '~/content/lessons/founder/safe';
import { lesson as terms } from '~/content/lessons/founder/terms';
import { lesson as unit } from '~/content/lessons/founder/unit';
import { lesson as vc } from '~/content/lessons/founder/vc';

type Dials = Record<string, number>;
type Made = ReturnType<Play['work']>;
const plays = (l: Lesson): Play[] => l.steps.flatMap((s) => (s.type === 'play' ? [s.play] : []));
const start = (p: Play): Dials => Object.fromEntries(p.dials.map((d) => [d.id, d.value]));
const stops = (p: Play, id: string): number[] => { const d = p.dials.find((x) => x.id === id)!; return Array.from({ length: Math.round((d.max - d.min) / d.step) + 1 }, (_, i) => +(d.min + i * d.step).toFixed(6)); };
/** Turns some dials, leaves the others where they start, and checks every result against numbers worked out by hand. */
function shows(p: Play, turned: Dials, byHand: number[], say?: RegExp, digits = 4) {
  const r = p.work({ ...start(p), ...turned });
  expect(r.out).toHaveLength(byHand.length);
  r.out.forEach((o, i) => expect(o.value, `${o.label} at ${JSON.stringify(turned)}`).toBeCloseTo(byHand[i], digits));
  if (say) expect(r.say).toMatch(say);
}
/** Which settings of one dial meet the goal, with the others where they start. */
const meets = (p: Play, id: string, fixed: Dials = {}): number[] => stops(p, id).filter((x) => p.goal!.done({ ...start(p), ...fixed, [id]: x }));
/** Every setting there is, or a few thousand spread evenly when there are more. */
function everywhere(p: Play, look: (v: Dials, r: Made) => void) {
  const all = p.dials.map((d) => stops(p, d.id)), count = all.reduce((n, xs) => n * xs.length, 1), jump = Math.max(1, Math.floor(count / 4000));
  for (let i = 0; i < count; i += jump) {
    let left = i;
    const v = Object.fromEntries(p.dials.map((d, k) => { const at = left % all[k].length; left = Math.floor(left / all[k].length); return [d.id, all[k][at]]; }));
    look(v, p.work(v));
  }
}
/** The amounts in a sentence, the way they are written: "$92.89", "7.1%", "4.5x". */
const amounts = (s: string | undefined): string[] => text(s ?? '').match(/-?\$\d+(?:,\d{3})*(?:\.\d+)?(?:m|bn)?|\d+(?:,\d{3})*(?:\.\d+)?(?:%|x)/g) ?? [];
const written = (x: number, u: Unit = 'num', decimals?: number): string[] => [fmt(x, u, { decimals, trim: true, parens: false }), fmt(Math.abs(x), u, { decimals, trim: true })];
/** Every amount in the sentence next to the dials is a result shown there, a dial, or one of the others given here. */
function saysWhatItShows(p: Play, others: string[] | ((v: Dials) => string[]) = []) {
  everywhere(p, (v, r) => {
    const known = new Set([...r.out.flatMap((o) => written(o.value, o.unit, o.decimals)), ...p.dials.flatMap((d) => written(v[d.id], d.unit, d.decimals)), ...(typeof others === 'function' ? others(v) : others)]);
    for (const x of amounts(r.say)) expect(known, `${x} at ${JSON.stringify(v)}: ${r.say}`).toContain(x);
  });
}
/** How many times each question with fresh numbers is drawn. DRAWS=400 for a wide run. */
const DRAWS = Number(process.env.DRAWS ?? 40);
/** Every question of one kind in a lesson, that many times. */
const drawn = <K extends Draft['kind']>(l: Lesson, kind: K): Extract<Draft, { kind: K }>[] => {
  const all = Array.from({ length: DRAWS }, (_, i) => i + 1).flatMap((seed) => l.steps.flatMap((s) => (s.type === 'try' ? [typeof s.task === 'function' ? s.task(new Rng(seed)) : s.task] : []))).filter((t): t is Extract<Draft, { kind: K }> => t.kind === kind);
  expect(all.length).toBeGreaterThanOrEqual(DRAWS); // a question that has gone missing must not pass unseen
  return all;
};
/** The numbers in a sentence, in order, without their signs. */
const numbers = (s: string): number[] => [...text(s).matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, '')));
/** What the page says after a goal is met, and the numbers in it. */
const after = (p: Play): number[] => numbers(p.goal!.after!);
const rowsOf = (t: Draft, at = 0): (string | number)[][] => { const b = t.show![at]; if (b.type !== 'table') throw new Error('The table is gone.'); return b.rows; };

describe('unit: the coffee that comes by mail', () => {
  const [stay, ads] = plays(unit);
  it('leaves $12 a bag, for as many months as one over the part that stops', () => {
    // 30 - 11 - 6 - 1 = 12. Bags, dollars in all, and that over $48
    shows(stay, {}, [4, 48, 1], /exactly the \$48/);
    shows(stay, { leaves: 0.4 }, [2.5, 30, 0.625], /leaves \$30 and cost \$48.*loses money/);
    shows(stay, { leaves: 0.125 }, [8, 96, 2], /leaves \$96.*makes money/);
    shows(stay, { leaves: 0.05 }, [20, 240, 5]);
    expect(meets(stay, 'leaves')).toEqual([0.125]);
    everywhere(stay, ({ leaves }, r) => { expect(/loses/.test(r.say!)).toBe(leaves > 0.2501); expect(/makes/.test(r.say!)).toBe(leaves < 0.2499); });
    saysWhatItShows(stay, ['$48']);
  });
  it('spends $4,000, because the next $1,000 finds seven people for $143 each', () => {
    // 50, 82, 102, 114, 121, 125, 128 and 130 customers, each worth $96
    shows(ads, {}, [48, 250, 6000], /won 4 customers.*bring back \$384/);
    shows(ads, { ads: 1000 }, [20, 20, 3800], /bring back \$4,800/);
    shows(ads, { ads: 4000 }, [35.087719, 83.333333, 6944], /won 12 customers.*bring back \$1,152/);
    shows(ads, { ads: 5000 }, [41.322314, 142.857143, 6616], /bring back \$672/);
    shows(ads, { ads: 8000 }, [61.538462, 500, 4480]);
    expect(meets(ads, 'ads')).toEqual([4000]);
    const most = Math.max(...stops(ads, 'ads').map((x) => ads.work({ ads: x }).out[2].value));
    expect(ads.work({ ads: 4000 }).out[2].value).toBe(most);
    expect(after(ads)).toEqual([4000, 1000, 7, 143, 6000, 48, 2000, 944]); // 6,944 - 6,000
    everywhere(ads, (_, r) => { const [spent, won, each, brings] = numbers(r.say!); expect([spent, each]).toEqual([1000, 96]); expect(brings).toBe(won * 96); expect(r.out[1].value).toBeCloseTo(1000 / won, 9); });
    everywhere(ads, ({ ads: a }, r) => { const c = r.chart!; if (c.kind !== 'bar') throw new Error('The chart is gone.'); expect(c.values).toHaveLength(a / 1000); expect(c.values.at(-1)).toBe(Math.round(r.out[1].value)); });
  });
  it('takes the founder’s five times apart', () => {
    for (const t of drawn(unit, 'number')) {
      const rows = rowsOf(t), [sales, profit] = [numbers(String(rows[0][1]))[0], numbers(String(rows[0][2]))[0]], [said, leaves] = [numbers(String(rows[1][1]))[0], numbers(String(rows[1][2]))[0]], [ads1, all] = [numbers(String(rows[2][1]))[0], numbers(String(rows[2][2]))[0]];
      expect(sales / (said / 100) / ads1).toBeCloseTo(5, 6); // what the founder claims
      const worth = profit / (leaves / 100);
      expect(t.fields[0].answer).toBeCloseTo(worth, 6); expect(t.fields[1].answer).toBeCloseTo(worth / all, 6);
      expect(worth / all).toBeLessThan(2); // "a long way from three"
      expect(t.fields.map((f) => f.traps!.map((x) => +x.value.toFixed(6)))).toEqual([[sales / (leaves / 100), profit / 0.02, profit * 12], [worth / ads1]].map((xs) => xs.map((x) => +x.toFixed(6)))); // sales, too few leaving, one year, no salaries
      const last = t.solution.steps.at(-1)!.say;
      expect(/loses money/.test(last)).toBe(worth < all - 1e-6); expect(/Nothing is left/.test(last)).toBe(Math.abs(worth - all) < 1e-6);
    }
  });
  it('asks the interview question with numbers that work out', () => {
    for (const t of drawn(unit, 'recall')) {
      const [pays, serve, leaves, cost] = numbers(t.prompt), keep = pays - serve, worth = keep / (leaves / 100);
      expect(numbers(t.points[0].text)).toEqual([keep, pays]);
      expect(numbers(t.points[1].text)).toEqual([100 / leaves, worth]);
      expect(numbers(t.points[2].text)[0]).toBeCloseTo(worth / cost, 1); expect(numbers(t.points[3].text)[1]).toBeCloseTo(cost / keep, 1);
      expect(/^Yes/.test(t.solution.answer)).toBe(worth / cost >= 3);
    }
    const [shirt, market, more] = drawn(unit, 'recall')[0].follow!;
    expect(60 * 0.2 - 10).toBe(2); expect(shirt.answer).toMatch(/\$12 less.*loses about \$2/);
    expect(numbers(market.answer)).toEqual([50 * 0.12, 50, 3, 50, 50 * 0.03, 6]);
    expect(90 * 12_500).toBe(1_125_000); expect(more.answer).toMatch(/\$1\.125m.*112\.5%/);
  });
});

describe('captable: the app for referees', () => {
  const [pool, later] = plays(captable);
  it('takes the whole pool from the founder, and needs $18m to make up for it', () => {
    // your part, the investor’s part, and your 8m shares at the price: the value before the money less the pool’s part of the value after it
    shows(pool, {}, [0.7, 0.2, 7], /\$2m buys 20%.*10% comes from you alone/);
    shows(pool, { pool: 0 }, [0.8, 0.2, 8], /You keep the rest/);
    shows(pool, { pool: 0.05 }, [0.75, 0.2, 7.5]); // the words after the goal
    shows(pool, { pre: 18 }, [0.8, 0.1, 16]); // 18 - 10% of 20
    shows(pool, { pre: 6, pool: 0.2 }, [0.55, 0.25, 4.4]); // 6 - 20% of 8
    expect(meets(pool, 'pre')).toEqual([18]);
    expect(meets(pool, 'pool', { pre: 18 })).toEqual([0.1]);
    everywhere(pool, ({ pre, pool: p }, r) => {
      expect(r.out[1].value).toBeCloseTo(2 / (pre + 2), 9); // the pool never moves the investor
      expect(r.out[0].value).toBeCloseTo(1 - 2 / (pre + 2) - p, 9); expect(r.out[2].value).toBeCloseTo(pre - p * (pre + 2), 9);
    });
    saysWhatItShows(pool, ({ pre }) => ['$2m', `$${pre + 2}m`]);
  });
  it('changes what you own with the money, and what it is worth with the price', () => {
    shows(later, {}, [0.7 * (10 / 15), 7], /still worth \$7m/);
    shows(later, { money: 20 }, [0.7 / 3, 7], /still worth \$7m/);
    shows(later, { pre: 20 }, [0.56, 14], /up from \$10m/);
    shows(later, { pre: 20, money: 9 }, [14 / 29, 14]);
    shows(later, { pre: 6 }, [0.7 * (6 / 11), 4.2], /down from \$10m.*less than \$7m/);
    everywhere(later, ({ money, pre }, r) => {
      expect(r.out[0].value).toBeCloseTo((0.7 * pre) / (pre + money), 8); expect(r.out[1].value).toBeCloseTo(0.7 * pre, 8);
      expect(later.goal!.done({ money, pre })).toBe(pre >= 20 && money > 0.4 * pre + 1e-9);
      expect(/more than/.test(r.say!)).toBe(pre > 10); expect(/less than/.test(r.say!)).toBe(pre < 10);
    });
    saysWhatItShows(later, ({ pre }) => ['$7m', '$10m', `$${pre}m`]);
  });
  it('fills in a table that adds up', () => {
    for (const t of drawn(captable, 'grid')) {
      const [founders, money, pre, size] = numbers(t.prompt), cell = (row: number, col: number) => { const c = t.rows[row].cells[col]; if (typeof c !== 'object') throw new Error('Not a number.'); return 'given' in c ? c.given : c.answer; };
      const investor = money / (money + pre), own = 1 - investor - size / 100, all = founders / own;
      expect(cell(0, 0)).toBeCloseTo(investor, 9); expect(cell(2, 0)).toBeCloseTo(own, 9); expect(cell(3, 1)).toBeCloseTo(all, 9);
      expect(cell(0, 1)).toBeCloseTo(investor * all, 9); expect(cell(1, 1)).toBeCloseTo((size / 100) * all, 9);
      expect(cell(0, 1) + cell(1, 1) + cell(2, 1)).toBeCloseTo(all, 9);
      const traps = (row: number, col: number) => { const c = t.rows[row].cells[col]; return typeof c === 'object' && 'answer' in c ? c.traps!.map((x) => +x.value.toFixed(6)) : []; }, six = (...xs: number[]) => xs.map((x) => +x.toFixed(6));
      expect(traps(0, 0)).toEqual(six(money / pre)); expect(traps(1, 1)).toEqual(six((size / 100) * founders)); expect(traps(2, 0)).toEqual(six(1 - investor, (1 - investor) * (1 - size / 100)));
      expect(numbers(t.solution.steps.at(-1)!.math!).at(-1)).toBeCloseTo((money + pre) / all, 6); // a share costs the value after the money over all shares
    }
  });
  it('asks the interview question with a pool', () => {
    for (const t of drawn(captable, 'recall')) {
      const [money, pre, size, mine] = numbers(t.prompt), investor = money / (money + pre), side = 1 - investor - size / 100;
      expect(numbers(t.points[0].text)).toEqual([money + pre, +(investor * 100).toFixed(1)]);
      expect(numbers(t.points[1].text)[0]).toBeCloseTo(side * 100, 1); expect(numbers(t.points[2].text)).toEqual([mine, +(mine * side).toFixed(1)]);
      expect(numbers(t.follow![0].answer)).toEqual([18, 48, (18 / 48) * 100]);
    }
  });
  it('splits the $8m into $7m for your shares and $1m for the pool', () => {
    const s = captable.steps.find((x) => x.type === 'scene'); if (s?.type !== 'scene') throw new Error('The conversation is gone.');
    expect(numbers(s.lines[2].text)).toEqual([8, 7, 1]);
  });
});

describe('safe: the $500,000 from a year ago', () => {
  const [price, more] = plays(safe);
  it('takes a fixed part above the cap and a fixed amount below it', () => {
    // $0.5m over the lower of $5m and the price, what that is worth, and that over $0.5m
    shows(price, {}, [0.1, 2, 4], /above the \$5m cap.*10%/);
    shows(price, { pre: 30 }, [0.1, 3, 6]);
    shows(price, { pre: 5 }, [0.1, 0.5, 1], /exactly at the cap/);
    shows(price, { pre: 2.5 }, [0.2, 0.5, 1], /below the \$5m cap.*worth \$500,000/);
    shows(price, { pre: 1 }, [0.5, 0.5, 1]);
    expect(meets(price, 'pre')).toEqual([2.5]);
    everywhere(price, ({ pre }, r) => {
      expect(r.out[0].value).toBeCloseTo(Math.max(0.1, 0.5 / pre), 8); expect(r.out[1].value).toBeCloseTo(Math.max(0.1 * pre, 0.5), 8);
      expect(/above/.test(r.say!)).toBe(pre > 5); expect(/below/.test(r.say!)).toBe(pre < 5);
    });
    saysWhatItShows(price, ['$5m', '10%', '$500,000']);
  });
  it('takes every new SAFE out of the founder’s part', () => {
    // $0.5m each, 10 points each, 70% of what is left, and 70% of 10% for the first one
    shows(more, {}, [0.5, 0.9, 0.63, 0.07], /For \$500,000 you have promised 10%/);
    shows(more, { safes: 2 }, [1, 0.8, 0.56, 0.07], /For \$1m you have promised 20%/);
    shows(more, { safes: 3 }, [1.5, 0.7, 0.49, 0.07]);
    shows(more, { safes: 8 }, [4, 0.2, 0.14, 0.07], /For \$4m you have promised 80%/);
    expect(meets(more, 'safes')).toEqual([2]);
    everywhere(more, (_, r) => expect(r.out[3].value).toBeCloseTo(0.07, 9));
    saysWhatItShows(more, ({ safes }) => [`${10 * safes}%`, '$500,000']);
  });
  it('gives 72%, and each wrong answer comes from the mistake it names', () => {
    const t = drawn(safe, 'choice')[0];
    expect(t.options.map((o) => numbers(o.text)[0])).toEqual([100 - 10 - 20, 90 * 0.8, (100 - (0.5 / 20) * 100) * 0.8, 80]);
    expect(t.options.map((o) => !!o.correct)).toEqual([false, true, false, false]);
  });
  it('uses the cap or the discount, whichever is lower', () => {
    for (const t of drawn(safe, 'rapid')) {
      const [cap, off] = numbers(t.prompt), used = t.items.map((q) => { const at = numbers(q.ask)[0]; expect(q.answer).toBeCloseTo(Math.min(cap, at * (1 - off / 100)), 9); return at * (1 - off / 100) < cap - 1e-9; });
      expect(new Set(used).size).toBe(2); // both of them come up
      const [turn] = numbers(t.solution.answer); expect(turn * (1 - off / 100)).toBeCloseTo(cap, 9);
    }
  });
  it('asks the interview question, and what comes after the round', () => {
    for (const t of drawn(safe, 'recall')) {
      const [amount, capped, sold] = numbers(t.prompt), dollars = amount > 100 ? amount / 1e6 : amount, part = dollars / capped;
      expect(numbers(t.points[0].text)[0]).toBeCloseTo(part * 100, 1);
      expect(numbers(t.points[2].text).map((x) => x / 100)).toEqual([expect.closeTo(part * (1 - sold / 100), 6), expect.closeTo((1 - part) * (1 - sold / 100), 6)]);
      expect(numbers(t.follow![0].answer)).toEqual([10, 10, 8, 28, 20, 10, 70, 72, 50]);
    }
    expect(500 / 5000 + 900 / 9000 + 960 / 12_000).toBeCloseTo(0.28, 9); expect(0.72 * 0.7).toBeCloseTo(0.504, 9);
  });
});

describe('terms: the $30m sale that paid the team $6m', () => {
  const [line, two] = plays(terms);
  it('pays the investor $20m and then 40% of the rest, which costs the team $12m at any price from $25m', () => {
    // 60% of what is left after $20m, then the plain kind: all but $10m up to $25m and 60% above it, then the difference
    shows(line, {}, [6, 18, 12], /takes \$20m.*40% of the other \$10m/);
    shows(line, { sale: 5 }, [0, 0, 0], /first \$20m.*gets nothing/);
    shows(line, { sale: 15 }, [0, 5, 5]);
    shows(line, { sale: 20 }, [0, 10, 10], /gets nothing/);
    shows(line, { sale: 25 }, [3, 15, 12], /the other \$5m/);
    shows(line, { sale: 50 }, [18, 30, 12]);
    shows(line, { sale: 100 }, [48, 60, 12]);
    expect(meets(line, 'sale')).toEqual([50]);
    everywhere(line, ({ sale }, r) => { if (sale >= 25) expect(r.out[2].value).toBeCloseTo(0.6 * 20, 9); });
    expect(after(line)).toEqual([50, 12, 50, 12, 100, 40, 20, 60, 20]);
    saysWhatItShows(line, ({ sale }) => ['$20m', '40%', `$${sale - 20}m`]);
  });
  it('makes the higher price win only above $120m', () => {
    // 60% of what is left after $20m, against half, or all but $10m below $20m
    shows(two, {}, [6, 15], /refused would have paid the team \$9m more/);
    shows(two, { sale: 10 }, [0, 0], /the same/);
    shows(two, { sale: 20 }, [0, 10]);
    shows(two, { sale: 120 }, [60, 60], /the same/);
    shows(two, { sale: 130 }, [66, 65], /signed pays the team \$1m more/);
    shows(two, { sale: 200 }, [108, 100]);
    expect(meets(two, 'sale')).toEqual([130]);
    expect(after(two)).toEqual([120, 25]); // which is 4.8 times, "almost five"
    everywhere(two, (_, r) => { const [signed, refused] = r.out.map((o) => o.value), gap = Math.abs(signed - refused); expect(amounts(r.say)).toEqual(gap < 1e-9 ? [] : [`$${+gap.toFixed(6)}m`]); expect(/refused/.test(r.say!)).toBe(refused - signed > 1e-9); });
  });
  it('finds the line that did it', () => {
    const t = drawn(terms, 'choice')[0];
    expect(rowsOf(t)[1]).toEqual(['Paid first', '2x, participating']); expect(t.options.map((o) => !!o.correct)).toEqual([true, false, false, false]);
    expect(numbers(t.solution.answer)).toEqual([20 + 4, 30]); expect(t.solution.steps.map((s) => numbers(s.math!))).toEqual([[2, 10, 20], [40, 30, 20, 4], [60, 30, 20, 6]]);
    for (const m of drawn(terms, 'match')) expect(m.pairs.map((p) => numbers(text(p.right)).length)).toEqual([0, 0, 0, 0, 0]);
  });
  it('asks the interview question, and what a participating preference would add', () => {
    for (const t of drawn(terms, 'recall')) {
      const [money, percent, once, sale] = numbers(t.prompt), part = percent / 100, post = money / part, far = 2 * post, near = (x: number) => expect.closeTo(x, 6);
      expect(once).toBe(1); expect(part * sale).toBeLessThan(money);
      expect(numbers(t.points[1].text)).toEqual([money, percent, sale, near(part * sale)]); expect(numbers(t.points[2].text)).toEqual([near(sale - money)]); expect(numbers(t.points[3].text)).toEqual([near(post)]);
      expect(numbers(t.follow![0].ask)).toEqual([near(far)]);
      expect(numbers(t.follow![0].answer)).toEqual([money, percent, near(far - money), near(money + part * (far - money)), near(part * far)]);
      // the $8m would have bought 2 million at $4, so the old price times (12 + 2) over (12 + 4)
      expect(numbers(t.follow![1].answer)).toEqual([3, 4, 12, 4, 2, 2, (3 * 4) / 2, (4 * (12 + (4 * 2) / 4)) / (12 + 4), near(+((3 * 4) / 3.5).toFixed(1))]);
    }
  });
});

describe('runway: fourteen months of money', () => {
  const [hire, alone] = plays(runway);
  it('counts back from the day the money is gone', () => {
    // $4.2m over $300,000 and $10,000 for each new person, then less the round and six months to spare
    shows(hire, {}, [300_000, 14, 2], /six months of cash left/);
    shows(hire, { people: 3 }, [330_000, 12.727273, 0.727273]);
    shows(hire, { people: 5 }, [350_000, 12, 0], /Start today/);
    shows(hire, { people: 10 }, [400_000, 10.5, 0], /1.5 months ago.*with 4.5 months/);
    shows(hire, { round: 3 }, [300_000, 14, 5]);
    shows(hire, { round: 9 }, [300_000, 14, 0], /1 month ago.*with 5 months/);
    shows(hire, { people: 12, round: 9 }, [420_000, 10, 0], /5 months ago.*with 1 month of/);
    expect(meets(hire, 'people')).toEqual([5]); expect(meets(hire, 'round')).toEqual([]);
    everywhere(hire, ({ people, round }, r) => {
      const months = 4.2e6 / (300_000 + 10_000 * people), wait = months - round - 6;
      expect(r.out[2].value).toBeCloseTo(Math.max(0, wait), 8);
      expect(numbers(r.say!)).toEqual(wait < -1e-9 ? [expect.closeTo(-wait, 1), expect.closeTo(months - round, 1)] : []); expect(/today/.test(r.say!)).toBe(Math.abs(wait) < 1e-9);
    });
  });
  /** Month by month until sales cover the costs: the first good month, the least cash, and the month the bank is empty. */
  const life = (growth: number, cut: number) => {
    let left = 500_000, sales = 100_000, least = Infinity, gone = 0, month = 1;
    for (; sales < 200_000 - cut; month++, sales *= 1 + growth) { left -= 200_000 - cut - sales; least = Math.min(least, left); if (left < 0 && !gone) gone = month; }
    return { month, least, gone };
  };
  it('saves the younger company with a cut of $10,000 a month', () => {
    shows(alone, {}, [11, -51_344], /gone in month 7\./, 0);
    shows(alone, { cut: 5000 }, [10, -6_244], /gone in month 9\./, 0);
    shows(alone, { cut: 10_000 }, [10, 38_756], /gets to profit/, 0);
    everywhere(alone, ({ growth, cut }, r) => {
      const by = life(growth, cut);
      expect(r.out[0].value).toBe(by.month); expect(r.out[1].value).toBeCloseTo(by.least, 3);
      expect(numbers(r.say!)).toEqual(by.gone ? [by.gone] : []);
      const line = r.chart; if (line?.kind !== 'line') throw new Error('The chart is gone.');
      expect(line.x).toHaveLength(14); expect(Math.min(...line.series[0].values.slice(0, by.month))).toBeCloseTo(by.least / 1e6, 8);
    });
    expect(meets(alone, 'cut')).toEqual([10_000]); expect(meets(alone, 'cut', { growth: 0.12 })).toEqual([]);
    expect(after(alone)).toEqual([10_000, 5, 90_000, 6]); expect(life(0.08, 10_000).least - life(0.08, 0).least).toBeCloseTo(90_000, -3);
  });
  it('gives two months, and says where each other answer ends', () => {
    const t = drawn(runway, 'choice')[0];
    expect(t.options.map((o) => !!o.correct)).toEqual([false, true, false, false]); expect(t.solution.steps.slice(0, 2).map((s) => numbers(s.math!))).toEqual([[4.2, 0.45, 0.15, 14], [14, 6, 6, 2]]);
    expect(t.options.map((o) => numbers(text(o.why ?? '')))).toEqual([[], [14], [5 + 6], [8 + 6]]);
  });
  it('puts the new people in the sum, and names the mistake of leaving them out', () => {
    for (const t of drawn(runway, 'number')) {
      const [bank, spends, earns, people, each, takes, spare] = numbers(t.prompt), months = (bank * 1e6) / (spends + people * each - earns), [a, b] = t.fields;
      expect(spare).toBe(6); expect(a.answer).toBeCloseTo(months, 6); expect(b.answer).toBeCloseTo(months - takes - 6, 6);
      expect(a.traps!.map((x) => x.value)).toEqual([expect.closeTo((bank * 1e6) / (spends - earns), 6), expect.closeTo((bank * 1e6) / (spends + people * each), 6)]);
      expect(b.traps!.map((x) => x.value)).toEqual([expect.closeTo(months - takes, 6), expect.closeTo(months - 6, 6)]);
    }
  });
  it('asks the interview question, where there is no time to wait', () => {
    for (const t of drawn(runway, 'recall')) {
      const [bank, spends, earns] = numbers(t.prompt), months = (bank * 1e6) / (spends - earns);
      expect(months - 12).toBeLessThan(1e-9); expect(numbers(t.points[0].text)).toEqual([spends - earns]); expect(numbers(t.points[1].text)).toEqual([expect.closeTo(months, 6)]);
      expect(numbers(t.solution.answer)).toEqual([months, spends - earns, bank, months, months - 6].map((x) => expect.closeTo(x, 6)));
      expect(numbers(t.follow![2].answer)).toEqual([4, 5, 4 / 5, 2]);
    }
  });
});

describe('vc: the friendly no', () => {
  const [run, sums] = plays(vc);
  it('needs $134m from each of two winners', () => {
    // eight checks of $4m, two checks of $4m, and both over $100m
    shows(run, {}, [32, 80, 1.12], /get it back/);
    shows(run, { some: 0, big: 1 }, [0, 8, 0.08], /lose some/);
    shows(run, { big: 33.5 }, [32, 268, 3], /good fund, and she/);
    shows(run, { some: 3, big: 25.5 }, [96, 204, 3]);
    shows(run, { some: 5, big: 50 }, [160, 400, 5.6]);
    expect(meets(run, 'big')[0]).toBe(33.5); expect(meets(run, 'big', { some: 3 })[0]).toBe(25.5); expect(meets(run, 'some')).toEqual([]);
    everywhere(run, ({ some, big }, r) => {
      const all = 32 * some + 8 * big;
      expect(r.out[2].value).toBeCloseTo(all / 100, 9); expect(/lose/.test(r.say!)).toBe(all < 100); expect(/raise the next/.test(r.say!)).toBe(all >= 300); expect(run.goal!.done({ some, big })).toBe(all >= 300);
    });
    expect(after(run)).toEqual([1, 134, 33.5, 10 * 4 * 3, 300]); expect(run.goal!.after).toMatch(/all ten.*three times/);
  });
  it('works back from the sale to a price, and finds none at $60m', () => {
    // $40m over the sale, over the 60% that later rounds leave, and $4m over that less her $4m
    shows(sums, {}, [2 / 3, 10 / 9, -0.4], /no price/);
    shows(sums, { exit: 80 }, [0.5, 0.833333, 0.8], /\$4m for 83.3% makes the company worth \$4.8m/);
    shows(sums, { exit: 100 }, [0.4, 0.666667, 2]);
    shows(sums, { exit: 400 }, [0.1, 0.166667, 20], /\$4m for 16.7% makes the company worth \$24m/);
    shows(sums, { exit: 500 }, [0.08, 0.133333, 26]);
    shows(sums, { exit: 1000 }, [0.04, 0.066667, 56]);
    expect(meets(sums, 'exit')).toEqual([400]); expect(after(sums)).toEqual([400, 60]);
    everywhere(sums, ({ exit }, r) => { expect(r.out[2].value).toBeCloseTo(0.06 * exit - 4, 8); expect(/no price/.test(r.say!)).toBe(exit < 66); if (exit > 66) expect(numbers(r.say!)[2]).toBeCloseTo(0.06 * exit, 1); });
  });
  it('says that the sale is good for her and too small for her fund', () => {
    const t = drawn(vc, 'choice')[0];
    expect(t.options.map((o) => !!o.correct)).toEqual([true, false, false, false]); expect(t.solution.steps.slice(0, 2).map((s) => numbers(s.math!))).toEqual([[20, 60, 12], [12, 4, 3]]);
    expect(numbers(t.prompt)).toEqual([100, 4, 25]); expect(25 * 4).toBe(100);
  });
  it('shrinks the fund twice before it reads the offer', () => {
    for (const t of drawn(vc, 'number')) {
      const [owns, size, sold, offer] = numbers(t.prompt), keeps = 1 - sold / 100, part = (owns / 100) * keeps ** 2, [gets, sale] = t.fields, near = (y: number) => expect.closeTo(y, 6);
      expect(gets.answer).toBeCloseTo(offer * part, 6); expect(sale.answer).toBeCloseTo(size / part, 6);
      expect(gets.traps!.map((y) => y.value)).toEqual([near((offer * owns) / 100), near(((offer * owns) / 100) * keeps)]); expect(sale.traps!.map((y) => y.value)).toEqual([near(size / (owns / 100)), size]);
      expect(sale.answer).toBeGreaterThan(7.99 * offer); // so the offer pays back an eighth of the fund at most, and "does little for it"
    }
  });
  it('asks the interview question, from the sale back to the price', () => {
    for (const t of drawn(vc, 'recall')) {
      const [amount, exit, later] = numbers(t.prompt), end = (10 * amount) / exit, now = end / (1 - later / 100), post = amount / now;
      expect(numbers(t.points[0].text)).toEqual([amount, 10 * amount, expect.closeTo(end * 100, 1), exit]); expect(Math.abs(numbers(t.points[1].text)[0] - now * 100)).toBeLessThan(0.0501); expect(numbers(t.points[2].text)).toEqual([post, post - amount].map((y) => expect.closeTo(y, 6)));
      expect(numbers(t.solution.answer)[0]).toBeCloseTo(post - amount, 6);
      expect(numbers(t.follow![0].answer)).toEqual([2, 20, 100, 300, 20, (300 - 100) * 0.2]); expect(numbers(t.follow![1].answer)).toEqual([10, 10, 15, Math.round(10 / 0.15)]);
    }
  });
});

it('states the rules and the counts the way the sources do (listed in docs/reports/l6.md)', () => {
  const said = (l: Lesson): string => JSON.stringify(l.steps.map((s) => (s.type === 'try' ? (typeof s.task === 'function' ? s.task(new Rng(1)) : s.task) : s)));
  expect(said(captable)).toMatch(/30 days from the day I get them/); // 83(b), IRS Form 15620
  expect(said(captable)).toMatch(/half of my gain can be free of federal tax after three years and all of it after five, up to a limit/); // section 1202, for shares issued after July 4, 2025
  expect(said(captable)).toMatch(/at least what a common share is worth on that day.*409A valuation, and it lasts up to a year/);
  expect(said(safe)).toMatch(/no interest and no date to pay it back/); expect(said(safe)).toMatch(/older forms leave it out/);
  expect(said(terms)).toMatch(/more than nine in ten have it/); // 95.8% at 1x and 96.4% not participating leave at least 92% with both
  expect(said(terms)).toMatch(/only the promise to keep it secret and not to talk to other investors for some weeks/);
  expect(said(runway)).toMatch(/wages and the payroll taxes aside.*in the US a founder can end up owing those taxes personally/);
  expect(said(vc)).toMatch(/more than 21,000 investments made over ten years\. About two in three lost money\. One in 25 returned ten times or more/); // 65% and 4%
});
