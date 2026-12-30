/** The six valuation lessons: their main numbers worked out by hand, and every dial taken through its whole range to see that each sentence stays true. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import type { Lesson, Play } from '~/core/lesson';
import { median } from '~/core/num';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { axis } from '~/ui/charts/scale';
import { lesson as comps } from '~/content/lessons/val/comps';
import { lesson as methods } from '~/content/lessons/val/methods';
import { lesson as precedents } from '~/content/lessons/val/precedents';
import { lesson as multiples } from '~/content/lessons/val/multiples';
import { lesson as ltm } from '~/content/lessons/val/ltm';
import { lesson as sectors } from '~/content/lessons/val/sectors';

type Dials = Record<string, number>;
const plays = (l: Lesson): Play[] => l.steps.flatMap((s) => (s.type === 'play' ? [s.play] : []));
const start = (p: Play): Dials => Object.fromEntries(p.dials.map((d) => [d.id, d.value]));
const spots = (p: Play, id: string): number[] => { const d = p.dials.find((x) => x.id === id)!; return Array.from({ length: Math.round((d.max - d.min) / d.step) + 1 }, (_, i) => +(d.min + i * d.step).toFixed(8)); };
/** Every setting there is, for a play with few enough of them. */
const settings = (p: Play): Dials[] => p.dials.reduce<Dials[]>((all, d) => all.flatMap((v) => spots(p, d.id).map((x) => ({ ...v, [d.id]: x }))), [{}]);
/** Turns some dials, leaves the others where they start, and checks every result against numbers worked out by hand. */
function shows(p: Play, turned: Dials, byHand: number[], say?: RegExp, digits = 6) {
  const r = p.work({ ...start(p), ...turned });
  expect(r.out).toHaveLength(byHand.length);
  r.out.forEach((o, i) => expect(o.value, `${o.label} at ${JSON.stringify(turned)}`).toBeCloseTo(byHand[i], digits));
  if (say) expect(r.say).toMatch(say);
}
/** Which settings of one dial meet the goal, with the others where they start. */
const meets = (p: Play, id: string, fixed: Dials = {}): number[] => spots(p, id).filter((x) => p.goal!.done({ ...start(p), ...fixed, [id]: x }));
/** Every question of one kind in a lesson, drawn forty times. */
const drawn = <K extends Draft['kind']>(l: Lesson, kind: K, nth = 0): Extract<Draft, { kind: K }>[] => {
  const tasks = l.steps.flatMap((s) => (s.type === 'try' ? [s.task] : [])), out = Array.from({ length: 40 }, (_, i) => tasks.map((t) => (typeof t === 'function' ? t(new Rng(i + 1)) : t)).filter((t): t is Extract<Draft, { kind: K }> => t.kind === kind)[nth]);
  expect(out.every(Boolean)).toBe(true); // a question that has gone missing must not pass unseen
  return out;
};
const cells = (t: Draft, i = 0): (string | number)[][] => { const b = t.show![i]; if (b.type !== 'table') throw new Error('The table is gone.'); return b.rows; };
const given = (t: Draft, i = 0): number[] => { const b = t.show![i]; if (b.type !== 'facts') throw new Error('The facts are gone.'); return b.items.map((x) => Number(x.value)); };
const times = (s: string | number): number => Number(String(s).replace('x', ''));

describe('all six', () => {
  it('have charts that can be drawn at every setting', () => { // a line that is flat but for 1e-15 crashes the page
    for (const l of [comps, methods, precedents, multiples, ltm, sectors]) for (const p of plays(l)) for (const v of settings(p)) {
      const c = p.work(v).chart, values = c?.kind === 'line' ? c.series.flatMap((s) => s.values).filter((n): n is number => n !== null) : c?.kind === 'bar' ? c.values : [];
      if (values.length) expect(axis(values, 0, 100, { zero: c?.kind === 'bar', pad: c?.kind === 'line' ? 0.04 : 0 }).ticks.length, `${l.id} at ${JSON.stringify(v)}`).toBeLessThan(20);
    }
  });
});

describe('comps: six companies and a family with school buses', () => {
  const [app, family] = plays(comps), five = [7, 7.5, 8, 8.5, 9];
  it('gets $400m from the average and $320m from the median, as the title says', () => {
    expect(comps.title).toMatch(/\$400m.*\$320m/); // (40 + 20) / 6 * 40, and 8 * 40
    shows(app, {}, [10, 8.25, 400, 330], /higher than what any/);
    shows(app, { app: 14 }, [9, 8.25, 360, 330], /pulls the average up/); // 54 / 6
    shows(app, { app: 30 }, [70 / 6, 8.25, 2800 / 6, 330]);
    shows(app, { app: 9 }, [49 / 6, 8.25, 1960 / 6, 330], /close/);
  });
  it('finds the three places where the average and the median meet', () => {
    expect(meets(app, 'app')).toEqual([6.5, 8, 9.5]); // 46.5/6 = 7.75, 48/6 = 8, 49.5/6 = 8.25
  });
  it('says true things about the app at every multiple', () => {
    for (const v of settings(app)) {
      const all = [...five, v.app], average = all.reduce((a, b) => a + b) / 6, middle = median(all), said = app.work(v).say!;
      if (/higher than what any/.test(said)) expect(average).toBeGreaterThan(9);
      else if (/pulls the average up/.test(said)) { expect(average).toBeGreaterThan(middle + 0.19); expect(middle).toBe(8.25); }
      else if (/are the same/.test(said)) expect(average).toBeCloseTo(middle, 9);
      else { expect(said).toMatch(/close/); expect(Math.abs(average - middle)).toBeLessThan(0.2); expect(v.app).toBeLessThanOrEqual(10.5); }
    }
  });
  it('takes the net debt off before the family sees any money', () => {
    shows(family, {}, [320, 80, 240], /inside the range/);
    shows(family, { multiple: 9.5 }, [380, 80, 300], /None of the five/);
    shows(family, { multiple: 9, ebitda: 43 }, [387, 80, 307], /\$3m of EBITDA/);
    shows(family, { multiple: 6 }, [240, 80, 160], /All five trade higher/);
    expect(meets(family, 'multiple')).toEqual([]); // $300m needs 9.5x on $40m
    expect(meets(family, 'ebitda', { multiple: 9 })[0]).toBe(43); // 380 / 9 = 42.2
    expect(meets(family, 'ebitda', { multiple: 8 })[0]).toBe(48); // 380 / 8 = 47.5
    expect(family.goal!.after).toMatch(/9x it takes \$42\.2m.*8x it takes \$47\.5m/);
  });
  it('puts every multiple on the right side of the range', () => {
    for (const v of settings(family)) {
      const said = family.work(v).say!;
      if (/None/.test(said)) expect(v.multiple).toBeGreaterThan(9);
      else if (/All five/.test(said)) expect(v.multiple).toBeLessThan(7);
      else { expect(said).toMatch(/inside the range/); expect(v.multiple).toBeGreaterThanOrEqual(7); expect(v.multiple).toBeLessThanOrEqual(9); }
    }
  });
  it('asks for a median that can be worked out from the page', () => {
    for (const t of drawn(comps, 'number')) {
      const peers = cells(t).map((r) => times(r[1])), [ebitda, debt, cash] = given(t, 1), middle = [...peers].sort((a, b) => a - b)[2];
      expect(t.fields.map((f) => f.answer)).toEqual([middle, middle * ebitda, middle * ebitda - debt + cash]);
      expect(peers[2]).not.toBe(middle); // the third on the list is a mistake worth catching
      expect(new Set(peers).size).toBe(5);
    }
  });
  it('gives the range out loud with the right dollars', () => {
    const points = drawn(comps, 'recall')[0].points.map((p) => text(p.text)).join(' ');
    expect(points).toMatch(/\$280m to \$360m, with \$320m in the middle/); // 7 and 9 times 40
    expect(points).toMatch(/\$200m to \$280m for the owners/);
  });
});

describe('methods: garage doors, valued four ways', () => {
  const [bars, apart] = plays(methods);
  /** What a fund can pay: 240 borrowed, plus the 80 of EBITDA it sells less the 140 still owed, over 1.2 or 1.25 five times. */
  const fund = (m: number) => 240 + (80 * m - 140) * (1 / 2.48832 + 1 / 3.0517578125) / 2;
  it('puts the three market bars where the page says they are', () => {
    shows(bars, {}, [600, 480, fund(8)], /Past deals are on top/);
    expect(fund(8)).toBeCloseTo(422.39, 2); // "about $420m"
    shows(bars, { peers: 10 }, [600, 600, fund(10)], /level/);
    shows(bars, { peers: 12 }, [600, 720, fund(12)], /comps are on top/);
    expect(meets(bars, 'peers')).toEqual([10.5, 11, 11.5, 12, 12.5, 13]);
  });
  it('names the right bars as the top and the bottom one', () => {
    for (const v of settings(bars)) {
      const { out, say } = bars.work(v), [deals, comps, buyout] = out.map((o) => o.value);
      expect(buyout).toBeLessThan(Math.min(deals, comps));
      expect(say).toMatch(comps > deals ? /comps are on top/ : comps === deals ? /level/ : /Past deals are on top, and the buyout model is at the bottom/);
    }
  });
  it('draws the DCF from $30m of cash, a rate and a growth rate', () => {
    shows(apart, {}, [750, 12.5, 600, 540], /do not share a single price/); // 30 / 4%, and 30 / 5% at the low end
    shows(apart, { growth: 0.04 }, [600, 10, 500, 540], /some with the past deals/);
    shows(apart, { rate: 0.1 }, [600, 10, 500, 540]);
    shows(apart, { growth: 0.045 }, [30 / 0.045, 30 / 0.045 / 60, 30 / 0.055, 540], /do not share/);
    shows(apart, { growth: 0.01, rate: 0.12 }, [30 / 0.11, 30 / 0.11 / 60, 250, 540], /too low/);
  });
  it('needs one whole point on one dial, and does not count two half steps', () => {
    expect(meets(apart, 'growth')).toEqual([0.01, 0.015, 0.02, 0.025, 0.03, 0.035, 0.04]);
    expect(meets(apart, 'rate')).toEqual([0.1, 0.105, 0.11, 0.115, 0.12]);
    expect(meets(apart, 'rate', { growth: 0.045 })).toEqual([]); // both moved, or one not far enough
  });
  it('says which bars the DCF touches, and is right at every setting', () => {
    for (const v of settings(apart)) {
      const low = 30 / (v.rate + 0.01 - v.growth), high = 30 / (v.rate - 0.01 - v.growth), touches = (a: number, b: number) => low <= b + 1e-9 && high >= a - 1e-9, said = apart.work(v).say!;
      if (/do not share/.test(said)) expect(low).toBeGreaterThan(540);
      else if (/too low/.test(said)) expect(high).toBeLessThan(420);
      else { expect(touches(420, 540)).toBe(true); expect(touches(540, 660)).toBe(/some with the past deals/.test(said)); }
    }
  });
  it('turns a price per share into a multiple', () => {
    for (const t of drawn(methods, 'number')) {
      const [price, shares, net, ebitda] = given(t), peers = Number(/trade at ([\d.]+)x/.exec(t.prompt)![1]), ev = price * shares + net;
      expect(t.fields[0].answer).toBeCloseTo(ev, 6); expect(t.fields[1].answer).toBeCloseTo(ev / ebitda, 6);
      expect(ev / ebitda - peers).toBeGreaterThanOrEqual(3); // the two really are far apart
    }
  });
});

describe('past deals: 35% more than on Friday', () => {
  const [pay] = plays(precedents);
  it('sets the savings, at ten times a year, against the premium on $600m of shares', () => {
    shows(pay, {}, [210, 100, -110, 1010 / 80], /loses by this/); // 35% of 20m shares at $30, and (600 + 210 + 200) / 80
    shows(pay, { savings: 21 }, [210, 210, 0, 1010 / 80], /exactly/);
    shows(pay, { premium: 0.2, savings: 21 }, [120, 210, 90, 11.5], /something is left/);
    shows(pay, { premium: 0 }, [0, 100, 100, 10], /no reason to sell/);
    shows(pay, { premium: 0.6, savings: 0 }, [360, 0, -360, 14.5]);
    expect(meets(pay, 'savings')).toEqual([21]);
    expect(meets(pay, 'premium', { savings: 24 })).toEqual([]); // 24 pays for 40% exactly, and the premium has to stay
  });
  it('never says that a losing buyer gains, at any setting', () => {
    for (const v of settings(pay)) {
      const over = v.savings * 10 - 600 * v.premium, said = pay.work(v).say!;
      expect(said).toMatch(v.premium === 0 ? /no reason to sell/ : Math.abs(over) < 1e-6 ? /exactly/ : over < 0 ? /loses by this/ : /something is left/);
    }
  });
  it('tells the story with the right dollars', () => {
    const words = precedents.steps.flatMap((s) => (s.type === 'text' ? [text(s.text)] : s.type === 'scene' ? s.lines.map((l) => text(l.text)) : [])).join(' ');
    expect(precedents.title).toMatch(/\$30 on Friday.*\$40\.50 on Monday/); // 30 * 1.35
    expect(words).toMatch(/\$3,000 on Friday, and now somebody wants to pay her \$4,050/); // 100 shares
    expect(words).toMatch(/from 10x to 12\.6x, so about 26%/); // 12.625 / 10
    expect(pay.goal!.after).toMatch(/\$21m every year, which is more than a quarter/); // 21 / 80
  });
  it('puts a premium on the shares and never on the debt', () => {
    for (const t of drawn(precedents, 'number')) {
      const [price, offer] = [...t.prompt.matchAll(/\$(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1])), [shares, net, ebitda, before] = given(t);
      expect(t.fields[0].answer).toBeCloseTo(offer / price - 1, 6);
      expect(t.fields[1].answer).toBeCloseTo((offer * shares + net) / ebitda, 6);
      expect(before).toBeCloseTo((price * shares + net) / ebitda, 6);
      expect(t.fields[1].answer).toBeLessThan(before * (offer / price)); // the debt did not go up
      expect(net / ebitda).toBeLessThanOrEqual(4);
    }
  });
});

describe('multiples: two chains of day care centers that earn the same', () => {
  const [climb, rates] = plays(multiples), turns = (growth: number, returns: number, want = 0.075): number => (0.6 * (1 - growth / returns)) / (want - growth);
  it('gets 8x and 15x, as the title says, from growth and the return on a new center', () => {
    expect(multiples.title).toMatch(/15x.*8x/);
    shows(climb, {}, [16, 44, 800, 8], /Growing faster or slower changes nothing/); // 60 * 2/7.5 = 16, and 44 / 5.5%
    shows(climb, { growth: 0.045, returns: 0.18 }, [15, 45, 1500, 15], /growth adds value/); // 60 / 4 = 15, and 45 / 3%
    shows(climb, { growth: 0.04 }, [32, 28, 800, 8]); // the plan of the first chain: 28 / 3.5% is $800m again
    shows(climb, { growth: 0.04, returns: 0.24 }, [10, 50, 50 / 0.035, 50 / 3.5]);
    shows(climb, { growth: 0, returns: 0.06 }, [0, 60, 800, 8], /builds nothing new/);
  });
  it('cannot be won with growth alone', () => {
    expect(meets(climb, 'growth')).toEqual([]);
    expect(meets(climb, 'returns')).toEqual([]);
    expect(meets(climb, 'returns', { growth: 0.04 })).toEqual([]);
    expect(meets(climb, 'returns', { growth: 0.045 })[0]).toBe(0.18);
    expect(meets(climb, 'returns', { growth: 0.05 })[0]).toBe(0.135); // 0.6 * (1 - 5/13.5) / 2.5% = 15.1
  });
  it('is right about growth at every return, and the chart has the same number as the result', () => {
    for (const v of settings(climb)) {
      const r = climb.work(v), now = turns(v.growth, v.returns), slower = turns(Math.max(0, v.growth - 0.005), v.returns);
      expect(r.out[3].value).toBeCloseTo(now, 9);
      if (/builds nothing/.test(r.say!)) expect(v.growth).toBe(0);
      else if (/changes nothing/.test(r.say!)) expect(now).toBeCloseTo(slower, 9);
      else if (/the less it is worth/.test(r.say!)) expect(now).toBeLessThan(slower - 1e-6);
      else { expect(r.say).toMatch(/adds value/); expect(now).toBeGreaterThan(slower + 1e-6); }
      if (r.chart?.kind !== 'line') throw new Error('The chart is gone.');
      expect(r.chart.series[0].values[Math.round(v.growth / 0.005)]).toBeCloseTo(now, 5);
    }
  });
  it('takes a third off the fast chain and about a fifth off the slow one', () => {
    shows(rates, {}, [15, 0, 8, 0], /started/);
    shows(rates, { want: 0.09 }, [10, -1 / 3, 44 / 7, 44 / 56 - 1], /the fast one loses more/); // 45 / 4.5%, and 44 / 7%
    shows(rates, { want: 0.1 }, [45 / 5.5, 3 / 5.5 - 1, 5.5, -0.3125]);
    shows(rates, { want: 0.065 }, [22.5, 0.5, 44 / 4.5, 5.5 / 4.5 - 1], /the fast one gains more/);
    expect(meets(rates, 'want')[0]).toBe(0.09);
    for (const v of settings(rates)) { const [f, s] = [rates.work(v).out[1].value, rates.work(v).out[3].value]; if (v.want !== 0.075) expect(Math.abs(f)).toBeGreaterThan(Math.abs(s)); }
  });
  it('opens more than two centers with the money for one', () => {
    expect(1_000_000 / (75_000 / 0.18)).toBeCloseTo(2.4, 9);
  });
  it('asks for a multiple that a steady company would have, whatever the numbers', () => {
    for (const t of drawn(multiples, 'number')) {
      const [ebitda, cash, want, growth] = given(t);
      expect(t.fields[0].answer).toBeCloseTo(cash / (want - growth) / ebitda, 6);
      expect(t.fields[1].answer).toBeCloseTo(cash / (want - growth + 0.01) / ebitda, 6);
      expect(t.fields[0].answer - t.fields[1].answer).toBeGreaterThan(1 - 1e-6);
      expect(growth).toBeLessThanOrEqual(0.04);
      expect(cash).toBeLessThanOrEqual(0.6 * ebitda); // no more than what tax and wear leave in the story
    }
  });
});

describe('ltm: the pool company whose year ends in March', () => {
  const [build, other] = plays(ltm);
  it('gets to $92m from three reports, and to nothing else', () => {
    shows(build, {}, [12, 80], /stop in March/); // 36 + 30 + 2 + 12
    shows(build, { now: 1 }, [15, 128], /Fifteen months.*two springs/);
    shows(build, { now: 1, then: -1 }, [12, 92], /the latest twelve/); // 30 + 2 + 12 + 48
    shows(build, { now: 1, then: 1 }, [18, 164], /more than a year/);
    shows(build, { year: 0, now: 1 }, [3, 48], /less than a year/);
    shows(build, { year: -1 }, [-12, -80], /or more/);
    shows(build, { now: -1, then: 1 }, [12, 68], /last spring is in there twice/);
    expect(settings(build).filter((v) => build.goal!.done(v))).toEqual([{ year: 1, now: 1, then: -1 }]);
    expect(build.goal!.after).toMatch(/\$80m plus \$48m less \$36m is \$92m/);
  });
  it('counts the quarters and the months the same way at every setting', () => {
    for (const v of settings(build)) {
      const r = build.work(v), n = r.out[0].value;
      if (r.chart?.kind !== 'bar') throw new Error('The chart is gone.');
      expect(3 * r.chart.values.reduce((a, b) => a + b, 0)).toBe(n);
      expect(r.chart.values.reduce((a, times, i) => a + times * [36, 30, 2, 12, 48][i], 0)).toBe(r.out[1].value);
      expect(build.goal!.done(v)).toBe(r.chart.values.join() === '0,1,1,1,1');
      if (/more than a year|Fifteen/.test(r.say!)) expect(n).toBeGreaterThan(12);
      else if (/less than a year/.test(r.say!)) { expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(12); }
      else if (/as much time/.test(r.say!)) expect(n).toBeLessThanOrEqual(0);
      else expect(n).toBe(12);
    }
  });
  it('moves the peer to January to December, a month at a time', () => {
    shows(other, {}, [90, 0, 90, 11], /The page is right/);
    shows(other, { end: 6 }, [45, 54, 99, 10], /June.*6 months from this report and 6 from the next/);
    shows(other, { end: 3 }, [22.5, 81, 103.5, 990 / 103.5], /March.*3 months.*9 from/);
    shows(other, { end: 1 }, [7.5, 99, 106.5, 990 / 106.5], /January.*1 month from this report and 11/);
    shows(other, { end: 11 }, [82.5, 9, 91.5, 990 / 91.5], /November.*11 months.*1 from/);
    expect(meets(other, 'end')).toEqual([1, 2, 3, 4, 5, 6]); // at July it is 990 / 97.5 = 10.15x, which is 0.85x less
  });
  it('asks for twelve months out of three reports, whatever the numbers', () => {
    for (const t of drawn(ltm, 'number')) {
      const [year, now, then, ev] = given(t);
      expect(t.fields[0].answer).toBe(year + now - then);
      expect(t.fields[1].answer).toBeCloseTo(ev / (year + now - then), 9);
      expect((10 * t.fields[1].answer) % 1).toBeCloseTo(0, 6); // one decimal is enough to type
      expect(then).toBeLessThan(year); // part of a year is less than the year
      expect(now).not.toBe(then);
      expect([year, now, then]).not.toEqual([120, 70, 60]); // the numbers of the interview question
    }
  });
  it('has a spring that is a third better, and most of the money before October', () => {
    expect(48 / 36 - 1).toBeCloseTo(1 / 3, 9);
    expect(36 + 30).toBeGreaterThan(80 / 2);
  });
});

describe('sectors: a bank, warehouses, a mine and software', () => {
  const [bank, mine] = plays(sectors);
  it('finds that a bank is worth its book when it earns what investors want', () => {
    shows(bank, {}, [72, 600, 2 / 3, 600 / 72], /less than a dollar/); // (8 - 2) / (11 - 2), and 900 * 2/3
    shows(bank, { earns: 0.11 }, [99, 900, 1, 900 / 99], /worth a dollar/);
    shows(bank, { earns: 0.2 }, [180, 1800, 2, 10], /more than a dollar/); // 18 / 9
    shows(bank, { want: 0.08 }, [72, 900, 1, 12.5], /worth a dollar/);
    shows(bank, { earns: 0.04, want: 0.14 }, [36, 150, 1 / 6, 150 / 36], /less than a dollar/); // 2 / 12
    for (const v of settings(bank)) {
      const r = bank.work(v), said = r.say!;
      expect(bank.goal!.done(v)).toBe(Math.round(100 * v.earns) === Math.round(100 * v.want));
      if (/less than a dollar/.test(said)) expect(r.out[2].value).toBeLessThan(1 - 1e-6);
      else if (/more than a dollar/.test(said)) expect(r.out[2].value).toBeGreaterThan(1 + 1e-6);
      else expect(r.out[2].value).toBeCloseTo(1, 9);
      if (r.chart?.kind !== 'line') throw new Error('The chart is gone.');
      expect(r.chart.series[0].values[Math.round(100 * v.earns) - 4]).toBeCloseTo(r.out[2].value, 5);
    }
    expect(bank.text).toContain('$600m, a third less');
    expect(drawn(sectors, 'recall')[0].solution.steps.map((s) => s.math)).toContain('(8% - 2%) / (11% - 2%) = 0.67');
  });
  it('gives the mine the same $400m however little gold is left', () => {
    shows(mine, { years: 1 }, [40 / 1.1, 400 - 40 / 1.1, 400]);
    shows(mine, {}, [151.63, 248.37, 400], /\$248m is for gold/, 2); // 40 * 3.7908, and 400 / 1.61051
    shows(mine, { years: 10 }, [245.78, 154.22, 400], /\$154m/, 2); // 40 * 6.1446
    shows(mine, { years: 15 }, [304.24, 95.76, 400], /\$96m/, 2); // 40 * 7.6061
    expect(meets(mine, 'years')).toEqual([15, 16, 17, 18, 19, 20]); // 400 / 1.1^14 = 105.3
    expect(mine.goal!.after).toMatch(/fifteen years.*\$400m the whole time/);
    for (const { years } of settings(mine)) { // the slow way: one year after another, and then a value for good
      const cash = Array.from({ length: years }, (_, i) => 40 / 1.1 ** (i + 1)).reduce((a, b) => a + b, 0), later = 40 / 0.1 / 1.1 ** years, r = mine.work({ years });
      expect(r.out[0].value).toBeCloseTo(cash, 6);
      expect(r.out[1].value).toBeCloseTo(later, 6);
      expect(r.say).toContain(`$${Math.round(later)}m is for gold`);
    }
  });
  it('divides by the cap rate, and a higher one always means a lower price', () => {
    for (const t of drawn(sectors, 'number')) {
      const [income, now, later] = given(t);
      expect(t.fields[0].answer).toBeCloseTo(income / now, 6);
      expect(t.fields[1].answer).toBeCloseTo(income / later, 6);
      expect(t.fields[1].answer).toBeLessThan(t.fields[0].answer);
      for (const f of t.fields) expect(f.answer).toBeCloseTo(Math.round(f.answer), 6);
      const less = Number(/worth (\d+)% less/.exec(t.solution.steps.map((s) => text(s.say)).join(' '))![1]);
      expect(Math.abs(less - 100 * (1 - now / later))).toBeLessThan(0.51);
    }
  });
  it('has two software companies that add up to the same sales in two ways', () => {
    const [before, same, fresh, now] = cells(drawn(sectors, 'choice', 1)[0]).map((r) => r.slice(1).map((c) => Number(String(c).slice(1, -1))));
    expect(before).toEqual([40, 40]);
    expect(now).toEqual([50, 50]);
    for (const i of [0, 1]) expect(same[i] + fresh[i]).toBe(now[i]);
    expect([same[0] / before[0], same[1] / before[1]]).toEqual([1.15, 0.85]);
  });
});
