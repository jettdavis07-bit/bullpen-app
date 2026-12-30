/** What the lessons on markets and credit say, worked out by hand and compared with what their dials show. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import { fmt, type Unit } from '~/core/fmt';
import type { Lesson, Play } from '~/core/lesson';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { lesson as bonds } from '~/content/lessons/mkts/bonds';
import { lesson as credit } from '~/content/lessons/mkts/credit';
import { lesson as debt } from '~/content/lessons/mkts/debt';
import { lesson as equity } from '~/content/lessons/mkts/equity';
import { lesson as macro } from '~/content/lessons/mkts/macro';
import { lesson as rx } from '~/content/lessons/mkts/rx';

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
const amounts = (s: string | undefined): string[] => text(s ?? '').match(/-?\$[\d,]+(?:\.\d+)?(?:m|bn)?|\d[\d,]*(?:\.\d+)?(?:%|x)/g) ?? [];
const written = (x: number, unit: Unit = 'num', decimals?: number): string[] => [fmt(x, unit, { decimals, trim: true, parens: false }), fmt(Math.abs(x), unit, { decimals, trim: true })];
/** Every amount in the sentence next to the dials is a result shown there, a dial, or one of the others given here. */
function saysWhatItShows(p: Play, others: string[] | ((v: Dials) => string[]) = []) {
  everywhere(p, (v, r) => {
    const known = new Set([...r.out.flatMap((o) => written(o.value, o.unit, o.decimals)), ...p.dials.flatMap((d) => written(v[d.id], d.unit, d.decimals)), ...(typeof others === 'function' ? others(v) : others)]);
    for (const x of amounts(r.say)) expect(known, `${x} at ${JSON.stringify(v)}: ${r.say}`).toContain(x);
  });
}
/** Every question of one kind in a lesson, drawn forty times. */
const drawn = <K extends Draft['kind']>(l: Lesson, kind: K): Extract<Draft, { kind: K }>[] => {
  const all = Array.from({ length: 40 }, (_, i) => i + 1).flatMap((seed) => l.steps.flatMap((s) => (s.type === 'try' ? [typeof s.task === 'function' ? s.task(new Rng(seed)) : s.task] : []))).filter((t): t is Extract<Draft, { kind: K }> => t.kind === kind);
  expect(all.length).toBeGreaterThanOrEqual(40); // a question that has gone missing must not pass unseen
  return all;
};
/** The numbers in a sentence, in order, without their signs. */
const numbers = (s: string): number[] => [...s.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, '')));

describe('bonds: which bond the rowing club owns', () => {
  const [which, quick] = plays(bonds);
  it('takes a dollar a year off the price, at what each is worth today', () => {
    // (1 - 1 / 1.05^n) / 0.05: 0.952381 for one year, 7.107822 for nine, 15.372451 for thirty
    shows(which, { years: 1 }, [1, 0.952381, 99.047619], /once/);
    shows(which, { years: 9 }, [9, 7.107822, 92.892178]);
    shows(which, { years: 30 }, [30, 15.372451, 84.627549]);
    expect(meets(which, 'years')).toEqual([9]);
    saysWhatItShows(which, ['$1', '$100']);
  });
  it('compares duration with the real price', () => {
    // (1 - 1 / 1.04^9) / 0.04 = 7.435332, which is the duration of a bond at its face value
    shows(quick, {}, [-0.07435332, 92.564668, 92.892178, 0.32751]);
    shows(quick, { move: 0.02 }, [-0.14870663, 85.129337, 86.396615, 1.267278], /up, so the price goes down/); // 100 - 2 * 6.801692
    shows(quick, { move: -0.02 }, [0.14870663, 114.870663, 116.324473, 1.45381], /down, so the price goes up/); // 100 + 2 * 8.162237
    expect(meets(quick, 'move')).toEqual([-0.03, -0.025, -0.02, 0.02, 0.025, 0.03]);
    everywhere(quick, ({ move }, r) => { expect(r.out[3].value).toBeGreaterThanOrEqual(-1e-9); if (move) expect(r.out[2].value > 100).toBe(move < 0); else expect(r.say).toMatch(/not moved/); });
    saysWhatItShows(quick, ['$100']);
  });
  it('puts the four bonds in order: 1.9%, 7.1%, 15.4% and 25%', () => {
    const t = drawn(bonds, 'order')[0], table = t.solution.steps[0].show;
    if (table?.type !== 'table') throw new Error('The table is gone.');
    expect(table.rows.map((r) => r[1])).toEqual(['-1.9%', '-7.1%', '-15.4%', '-25%']); // the last one is 1 - (1.04 / 1.05)^30
    expect(table.rows.map((r) => r[0])).toEqual(t.items);
  });
  it('asks for duration times the change, the other way', () => {
    const size: Record<string, number> = { 'a quarter of a point': 0.25, 'half a point': 0.5, 'one and a half points': 1.5 }, ways = new Set<string>();
    for (const t of drawn(bonds, 'number')) {
      const m = /owns \$(\d+)m of bonds with a duration of (\d)\. Yields (rise|fall) by ([a-z ]+)\./.exec(t.prompt)!, percent = (m[3] === 'rise' ? -1 : 1) * Number(m[2]) * size[m[4]];
      ways.add(m[3]);
      expect(t.fields[0].answer * 100).toBeCloseTo(percent, 6); expect(t.fields[1].answer).toBeCloseTo((Number(m[1]) * percent) / 100, 6);
    }
    expect(ways.size).toBe(2);
    for (const t of drawn(bonds, 'recall')) { const d = numbers(t.prompt)[0]; expect(t.points[2].text).toContain(`${d / 2}%`); }
  });
});

describe('credit: the bowling alleys in a bad year', () => {
  const [sales, loan] = plays(credit);
  it('loses 80 cents of EBITDA for each dollar of sales, and a quarter of what is left goes to tax', () => {
    // EBITDA, new lanes, interest, tax, cash left
    shows(sales, {}, [25, 8, 9, 2, 6], /normal year/); // 25 - 8 - 9 = 8, taxed at 25%
    shows(sales, { fall: 0.05 }, [21, 8, 9, 1, 3], /EBITDA is down 16%/);
    shows(sales, { fall: 0.1 }, [17, 8, 9, 0, 0], /EBITDA is down 32%, and nothing is left/);
    shows(sales, { fall: 0.2 }, [9, 8, 9, 0, -8], /\$8m short/);
    expect(meets(sales, 'fall')).toEqual([0.1]);
    saysWhatItShows(sales, ({ fall }) => ['$6m', `${+(fall * 320).toFixed(1)}%`]);
  });
  it('carries $50m when sales are down 15%', () => {
    // debt to EBITDA of 25, interest at 10%, and 13 - 8 - interest, taxed if anything is left
    shows(loan, {}, [3.6, 9, -4], /cannot pay/);
    shows(loan, { debt: 50 }, [2, 5, 0], /exactly/);
    shows(loan, { debt: 40 }, [1.6, 4, 0.75], /You are paid/);
    expect(meets(loan, 'debt')).toEqual([50]);
    everywhere(loan, ({ debt }, r) => expect(/cannot/.test(r.say!)).toBe(debt > 50));
    saysWhatItShows(loan, ['$5m']);
  });
  it('asks how far EBITDA can fall under a promise, and what a company can pay in a bad year', () => {
    for (const t of drawn(credit, 'number')) {
      const [limit, debt, ebitda] = numbers(t.prompt);
      expect(t.fields[0].answer).toBeCloseTo(debt / limit, 6); expect(t.fields[1].answer).toBeCloseTo(1 - debt / limit / ebitda, 6);
    }
    for (const t of drawn(credit, 'recall')) {
      const box = t.show![0]; if (box.type !== 'facts') throw new Error('The facts are gone.');
      const [ebitda, equipment, interest, debt, value] = box.items.map((i) => Number(i.value));
      expect(numbers(t.points[0].text)).toEqual([ebitda - equipment, interest, (ebitda - equipment) / interest]);
      expect(numbers(t.points[1].text)).toEqual([debt, debt / ebitda, value]);
      expect(numbers(t.points[2].text)).toEqual([ebitda / 2 - equipment, interest]);
      expect(ebitda / 2 - equipment).toBeLessThan(interest); // the answer says that it cannot pay
    }
  });
});

describe('equity: the oven company', () => {
  const [price, later] = plays(equity);
  it('splits $208m between the company and the buyers', () => {
    // 8 million shares: sold, gained by tomorrow, both, and the jump to $26
    shows(price, {}, [160, 48, 208, 0.3]);
    shows(price, { price: 25 }, [200, 8, 208, 0.04]);
    shows(price, { price: 26 }, [208, 0, 208, 0], /gained nothing/);
    shows(price, { price: 30 }, [240, -32, 208, -0.133333], /lose \$32m/);
    expect(meets(price, 'price')).toEqual([24, 25]);
    saysWhatItShows(price);
  });
  it('makes the convertible cost as much as a normal bond at $52', () => {
    // 6 points of $120m for five years, 3 million shares, what they are worth above $120m, and the difference
    shows(later, {}, [36, 0, 0, 36], /cheap loan/);
    shows(later, { stock: 40 }, [36, 0, 0, 36], /worth the same/);
    shows(later, { stock: 52 }, [36, 3, 36, 0], /exactly/);
    shows(later, { stock: 80 }, [36, 3, 120, -84], /worth \$240m.* more than the interest/);
    expect(meets(later, 'stock')).toEqual([52]);
    everywhere(later, ({ stock }, r) => { expect(/less than the bond/.test(r.say!)).toBe(stock < 40); expect(/makes up/.test(r.say!)).toBe(stock > 40 && stock < 52); });
    saysWhatItShows(later, ({ stock }) => ['$120m', `$${3 * stock}m`]);
  });
  it('asks what a share is worth after a follow-on', () => {
    for (const t of drawn(equity, 'number')) {
      const [old, at, fresh, below] = numbers(t.prompt), raised = fresh * at * (1 - below / 100);
      expect(t.fields[0].answer).toBeCloseTo(raised, 6); expect(t.fields[1].answer).toBeCloseTo((old * at + raised) / (old + fresh), 6);
    }
  });
  it('has the banks owe 3 million shares, which are $45m more for the company if the price goes up', () => {
    const t = drawn(equity, 'choice').find((x) => /banks sold 23 million/.test(x.prompt))!;
    expect(numbers(t.prompt)).toEqual([20, 15, 23, 3, 15, 12]);
    expect(t.solution.steps[1].math).toBe('3m * $15 = $45m');
  });
});

describe('macro: the car washes, and the two ends of the curve', () => {
  const [move, both] = plays(macro);
  it('lets $12m of interest decide the price', () => {
    // interest is 30 / 2.5 = 12. The rate, the debt it pays for, that debt and the fund’s own $150m, and the price over $30m
    shows(move, {}, [0.08, 150, 300, 10], /can pay \$300m/);
    shows(move, { move: 0.02 }, [0.1, 120, 270, 9], /drops by \$30m/);
    shows(move, { move: 0.03 }, [0.11, 109.0909, 259.0909, 8.636364]);
    shows(move, { move: -0.02 }, [0.06, 200, 350, 11.666667], /rises by \$50m/);
    expect(meets(move, 'move')).toEqual([0.03]); // at 3.5 points the price is 12 / 0.115 + 150 = 254.3
    saysWhatItShows(move, ({ move: m }) => ['$12m', '$150m', ...written(12 / (0.08 + m) - 150, 'usdm')]);
  });
  it('makes the ten-year yield an average of ten short rates and half a point', () => {
    shows(both, {}, [0.05, 0.037], /upside down/); // (5 + 9 * 3) / 10 + 0.5
    shows(both, { fed: 0.04 }, [0.04, 0.036]); // the hint: a cut of one point moves it by a tenth of a point
    shows(both, { fed: 0.04, later: 0.035 }, [0.04, 0.0405], /flat/);
    shows(both, { fed: 0.04, later: 0.05 }, [0.04, 0.054], /slopes up/);
    everywhere(both, (v, r) => {
      const byHand = (v.fed + 9 * v.later) / 10 + 0.005, gap = byHand - v.fed;
      expect(r.out[1].value).toBeCloseTo(byHand, 9);
      expect(both.goal!.done(v)).toBe(v.fed < 0.05 && byHand > 0.037 + 1e-9);
      if (/slopes up/.test(r.say!)) expect(gap).toBeGreaterThan(0.002);
      else if (/flat/.test(r.say!)) expect(Math.abs(gap)).toBeLessThan(0.0025);
      else { expect(gap).toBeLessThan(-0.002); expect(v.later).toBeLessThan(v.fed); } // it says that investors expect short rates to fall
    });
    const c = both.work({ fed: 0.05, later: 0.03 }).chart!;
    if (c.kind !== 'line') throw new Error('The chart is gone.');
    [0.05, 0.0405556, 0.0362222, 0.037].forEach((y, i) => expect(c.series[1].values[i]).toBeCloseTo(y, 6)); // two years: (5 + 3) / 2 + 0.0556
  });
  it('asks what a company can borrow at two rates', () => {
    for (const t of drawn(macro, 'number')) {
      const [ebitda, cover, from, to] = numbers(t.prompt);
      expect(t.fields[0].answer).toBeCloseTo((ebitda / cover / from) * 100, 6); expect(t.fields[1].answer).toBeCloseTo((ebitda / cover / to) * 100, 6);
    }
    const [interest, before, low, now, high] = numbers(drawn(macro, 'recall')[0].points[2].text);
    expect([before, now]).toEqual([(interest / low) * 100, (interest / high) * 100]);
  });
});

describe('debt: the ice cream plant', () => {
  const [cost, rules] = plays(debt);
  it('adds up the interest and the price of leaving', () => {
    // $200m: 7% and the move on the loan, 8% on the bond, 4% or 2% of $200m to leave after three or four years
    shows(cost, {}, [42, 48, 8, 14], /loan is cheaper by \$14m\. Leaving the bond early costs \$8m/);
    shows(cost, { years: 5, move: 0.01 }, [80, 80, 0, 0], /cost the same\.$/);
    shows(cost, { years: 4, move: 0.015 }, [68, 64, 4, 0], /cost the same/);
    shows(cost, { move: 0.025 }, [57, 48, 8, -1], /bond is cheaper by \$1m/);
    shows(cost, { years: 7, move: 0.04 }, [154, 112, 0, -42], /bond is cheaper by \$42m\.$/);
    // the words after the goal: more than two points for three years, more than one from five years on
    expect([3, 4, 5, 6, 7].map((years) => meets(cost, 'move', { years })[0])).toEqual([0.025, 0.02, 0.015, 0.015, 0.015]);
    saysWhatItShows(cost, ({ years, move: m }) => written(200 * years * 0.08 + (years === 3 ? 8 : years === 4 ? 4 : 0) - 200 * years * (0.07 + m), 'usdm'));
  });
  it('breaks the promise to the bank long before a payment is missed', () => {
    // EBITDA of $50m and the fall, $200m over it, and it over $16m of interest
    shows(rules, {}, [50, 4, 3.125], /Nobody can object/);
    shows(rules, { fall: 0.2 }, [40, 5, 2.5], /exactly 5 times.*no room left/);
    shows(rules, { fall: 0.25 }, [37.5, 5.333333, 2.34375], /have no reason to object/);
    shows(rules, { fall: 0.4 }, [30, 6.666667, 1.875], /can only forbid new debt/);
    shows(rules, { fall: 0.7 }, [15, 13.333333, 0.9375], /no longer pays/);
    expect(meets(rules, 'fall')).toEqual([0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65]);
    everywhere(rules, ({ fall }, r) => {
      expect(/ank’s limit is broken/.test(r.say!)).toBe(fall > 0.2 && fall < 0.68); // at 68% the $16m left just pays the interest
      expect(/forbid new debt/.test(r.say!)).toBe(fall > 0.36 && fall < 0.68); // twice the interest is $32m, or 64%
      if (fall < 0.18) expect(numbers(r.say!)[0]).toBe(+(4 / (1 - fall)).toFixed(1));
    });
  });
  it('asks what a bond costs more than a loan', () => {
    for (const t of drawn(debt, 'number')) {
      const [owed, loan, bond, years, early] = numbers(t.prompt), interest = (owed * (bond - loan) * years) / 100;
      expect(t.fields[0].answer).toBeCloseTo(interest, 6); expect(t.fields[1].answer).toBeCloseTo(interest + (owed * early) / 100, 6);
    }
    for (const t of drawn(debt, 'recall')) expect(t.points[3].text).toContain(`$${numbers(t.prompt)[0] / 100}m a year`);
  });
});

describe('rx: the movie theaters', () => {
  const [value, months] = plays(rx);
  it('pays $120m, $200m and $80m in that order, and marks the layer where the money runs out', () => {
    shows(value, {}, [120, 100, 0, 0], /get all the rest, which is 50 cents/);
    shows(value, { value: 40 }, [40, 0, 0, 0], /less than the loan.* 33 cents/);
    shows(value, { value: 120 }, [120, 0, 0, 0], /exactly what the loan is/);
    shows(value, { value: 320 }, [120, 200, 0, 0], /loan and the bonds are paid in full, and there is nothing/);
    shows(value, { value: 360 }, [120, 200, 40, 0], /junior bondholders get 50 cents/);
    shows(value, { value: 400 }, [120, 200, 80, 0], /nothing for the owner/);
    shows(value, { value: 480 }, [120, 200, 80, 80], /worth \$80m to her/);
    expect(meets(value, 'value')).toEqual([40, 60, 80, 100, 120]);
    everywhere(value, ({ value: v }, r) => {
      const at = v <= 120 ? 0 : v <= 320 ? 1 : v <= 400 ? 2 : 3, said = /(\d+) cents/.exec(r.say!), part = [v / 120, (v - 120) / 200, (v - 320) / 80, 1][at];
      expect(said ? Number(said[1]) : 100).toBe(Math.round(part * 100)); // no cents are named where a layer is paid in full
      expect(r.out.map((o) => !!o.strong)).toEqual([0, 1, 2, 3].map((i) => i === at));
      expect(r.out.reduce((n, o) => n + o.value, 0)).toBeCloseTo(v, 9);
    });
    saysWhatItShows(value);
  });
  it('takes $5m a month from the bondholders for twenty months, and then from the lenders', () => {
    // what is left, the loan, the bonds, and what is left less the $90m of a sale in pieces
    shows(months, {}, [220, 120, 100, 130], /brings \$90m/);
    shows(months, { months: 12 }, [160, 120, 40, 70], /cost \$60m, and the bondholders have paid for all of it/);
    shows(months, { months: 20 }, [120, 120, 0, 30], /cost \$100m\. The loan is still paid in full/);
    shows(months, { months: 25 }, [95, 95, 0, 5], /now the lenders pay/);
    shows(months, { months: 26 }, [90, 90, 0, 0], /no more than if/);
    shows(months, { months: 30 }, [70, 70, 0, -20], /would have done better/);
    expect(meets(months, 'months')).toEqual([20]);
    saysWhatItShows(months, ({ months: m }) => ['$90m', `$${5 * m}m`]);
  });
  it('shows why the bondholders want the lower number', () => {
    const t = drawn(rx, 'choice').find((x) => /adviser/.test(x.prompt))!;
    expect(numbers(t.prompt)).toEqual([220, 360]);
    expect(t.solution.steps[0].math).toBe('$360m - $120m = $240m'); // more than the $200m they were owed
    expect(t.options.find((o) => o.correct)!.why).toMatch(/\$40m belongs to the junior/);
  });
  it('asks for a line with costs in front of it', () => {
    for (const t of drawn(rx, 'number')) {
      const [worth, loan, bonds, junior, costs] = numbers(t.prompt), get = worth - costs - loan;
      expect(junior).toBeGreaterThan(0); expect(get).toBeGreaterThan(0); expect(get).toBeLessThan(bonds);
      expect(t.fields[0].answer).toBeCloseTo(get, 6); expect(t.fields[1].answer).toBeCloseTo((get / bonds) * 100, 6);
    }
    for (const t of drawn(rx, 'recall')) {
      const [worth, loan, bonds] = numbers(t.prompt), [price] = numbers(t.follow![1].ask), left = worth - loan, paid = (bonds * price) / 100;
      expect(numbers(t.points[1].text)).toEqual([left, (left / bonds) * 100]);
      expect(numbers(t.follow![1].answer)).toEqual([paid, left, loan, paid]);
      expect(paid).toBeLessThan(left); // the fund hopes to gain
    }
  });
});

describe('what they ask next', () => {
  const next = (l: Lesson, like: RegExp) => drawn(l, 'recall').map((t) => ({ debt: numbers(t.prompt)[0], ...t.follow!.find((f) => like.test(f.ask))! }));
  it('splits a spread of two points: 2% default, half is lost, and one point is left', () => {
    const f = next(bonds, /extra 2%/)[0];
    expect(numbers(f.ask)).toEqual([7, 5, 7 - 5]);
    expect(numbers(f.answer)).toEqual([2, 2 * 0.5, 2 - 2 * 0.5]);
  });
  it('lets costs of $40m go up by 10%, without and with the price', () => {
    expect(numbers(next(macro, /inflation/)[0].answer)).toEqual([50, 40, 50 - 40, 10, 50 - 44, 10, 55 - 44]);
  });
  it('loses 4 cents on each dollar of a loan that sells for 96', () => {
    for (const f of next(debt, /promises/)) expect(numbers(f.answer)).toEqual([96, f.debt / 25]);
  });
  it('leaves room for a new loan of $30m in front of the old one', () => {
    expect(numbers(next(rx, /already bankrupt/)[0].answer)).toEqual([90, 120, 30, 220, 30, 120]);
    expect(220 - 30).toBeGreaterThan(120);
  });
});
