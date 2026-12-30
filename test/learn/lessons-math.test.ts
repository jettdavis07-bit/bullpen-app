/** What the mental math lessons say, worked out by hand and compared with what their dials show and their questions ask. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import type { Lesson, Play } from '~/core/lesson';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { lesson as cagr } from '~/content/lessons/math/cagr';
import { lesson as est } from '~/content/lessons/math/est';
import { lesson as mult } from '~/content/lessons/math/mult';
import { lesson as pct } from '~/content/lessons/math/pct';
import { lesson as teasers } from '~/content/lessons/math/teasers';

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
/** How many times each fresh question is drawn. DRAWS=400 for a wide run. */
const DRAWS = Number(process.env.DRAWS ?? 40);
/** Every question of one kind in a lesson, with fresh numbers each time. */
const drawn = <K extends Draft['kind']>(l: Lesson, kind: K, like?: RegExp): Extract<Draft, { kind: K }>[] => {
  const all = Array.from({ length: DRAWS }, (_, i) => i + 1).flatMap((seed) => l.steps.flatMap((s) => (s.type === 'try' ? [typeof s.task === 'function' ? s.task(new Rng(seed)) : s.task] : []))).filter((t): t is Extract<Draft, { kind: K }> => t.kind === kind && (!like || like.test(t.prompt)));
  expect(all.length).toBeGreaterThanOrEqual(DRAWS); // a question that has gone missing must not pass unseen
  return all;
};
/** The numbers in a sentence, in order, without their signs. */
const numbers = (s: string | undefined): number[] => [...text(s ?? '').matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, '')));
/** Close enough to be the same number, rounded. */
const near = (got: number, want: number, gap: number): void => expect(Math.abs(got - want), `${got} and ${want}`).toBeLessThanOrEqual(gap + 1e-9);
/** What the people in one of a lesson's scenes say, one after another. */
const said = (l: Lesson, scene: number): string[] => l.steps.flatMap((s) => (s.type === 'scene' ? [s.lines.map((x) => text(x.text))] : []))[scene];
/** Two digits, the way a guess is said out loud. */
const two = (x: number): number => Number(x.toPrecision(2));
/** Every quick question, worked out again from its own words. `rules` says how to read each kind, and every kind has to come up. */
function quickOnes(l: Lesson, rules: [like: RegExp, answer: (xs: number[], said: RegExpExecArray) => number, close?: number][]) {
  const met = new Set<number>();
  for (const t of drawn(l, 'rapid')) t.items.forEach((q, i) => {
    const k = rules.findIndex(([like]) => like.test(q.ask));
    expect(k, `nobody knows how to work out “${q.ask}”`).toBeGreaterThanOrEqual(0);
    const want = rules[k][1](numbers(q.ask), rules[k][0].exec(q.ask)!);
    met.add(k);
    expect(q.answer, q.ask).toBeCloseTo(want, rules[k][2] ?? 6);
    expect(text(t.solution.steps[i].say)).toContain(q.ask);
  });
  expect(met.size).toBe(rules.length);
}

describe('pct: the climbing gyms', () => {
  const [back, both] = plays(pct);
  it('needs one part in four to win back one part in five', () => {
    // the fall, dollars lost, dollars left, and lost over left, on $120m
    shows(back, {}, [0.2, 24, 96, 0.25], /four are left. Those four have to grow by one part, and that is 25%/);
    shows(back, { parts: 3 }, [0.333333, 40, 80, 0.5]);
    shows(back, { parts: 2 }, [0.5, 60, 60, 1], /sales have to double/);
    shows(back, { parts: 10 }, [0.1, 12, 108, 0.111111], /One part in ten is lost, and nine are left.*11.1%/);
    expect(meets(back, 'parts')).toEqual([3]);
    everywhere(back, ({ parts }, r) => {
      expect(numbers(r.say)).toEqual([+(100 / (parts - 1)).toFixed(1)]);
      if (r.chart?.kind !== 'stack') throw new Error('The chart is gone.');
      const [kept, lost] = r.chart.series;
      expect(kept.values.map((k, i) => k + lost.values[i])).toEqual([120, 120 - 120 / parts, 120]);
    });
  });
  it('makes 37.5% out of 10% more sales and five points of margin', () => {
    shows(both, {}, [110, 22, 0.1], /as fast as sales, by 10%/);
    shows(both, { margin: 0.25 }, [110, 27.5, 0.375], /Times 1.1 for sales and times 1.25 for the margin is times 1.375/);
    shows(both, { grow: 0, margin: 0.21 }, [100, 21, 0.05], /up 1 point\. Next to the old 20, that is 5% more/);
    shows(both, { grow: 0.5, margin: 0.35 }, [150, 52.5, 1.625], /up 162.5%/);
    expect(meets(both, 'margin', { grow: 0 })).toEqual([0.3]);
    everywhere(both, ({ grow, margin }, r) => {
      const byHand = ((1 + grow) * margin * 100) / 20;
      expect(r.out[2].value).toBeCloseTo(byHand - 1, 9);
      if (/Times/.test(r.say!)) { const [a, b, c, up] = numbers(r.say); expect(a * b).toBeCloseTo(c, 6); expect(c).toBeCloseTo(byHand, 6); expect(up).toBeCloseTo((byHand - 1) * 100, 6); }
      else expect(grow === 0 || margin === 0.2).toBe(true);
      if (both.goal!.done({ grow, margin })) expect([grow, byHand]).toEqual([0, 1.5]);
    });
  });
  it('ends 4% below after 20% down and 20% up', () => {
    const t = drawn(pct, 'choice', /back where they were/)[0];
    expect(t.options.find((o) => o.correct)!.text).toMatch(/4% below/); // 100, 80, 96
    expect(t.solution.steps.map((s) => s.math)).toEqual(['100 * 0.8 = 80', '80 * 1.2 = 96']);
  });
  it('has two analysts go back a year, and only one of them comes forward to the right place', () => {
    for (const t of drawn(pct, 'choice', /analyst/)) {
      const [grew, now, one, other] = numbers(t.prompt), right = t.options.find((o) => o.correct)!, wrong = t.options.find((o) => o.text.includes(`$${other}m`))!;
      expect(one * (1 + grew / 100)).toBeCloseTo(now, 6);
      expect(other).toBeCloseTo(now * (1 - grew / 100), 6);
      expect(right.text).toContain(`$${one}m`);
      expect(numbers(right.why)).toEqual([grew, one, now - one, now]);
      const [, , more, end] = numbers(wrong.why);
      near(more, (other * grew) / 100, 0.051); near(end, other * (1 + grew / 100), 0.051); expect(end).toBeLessThan(now);
      expect(numbers(t.options.find((o) => /rounding/.test(o.text))!.why)[0]).toBeCloseTo(one - other, 6);
    }
  });
  it('asks quick ones that come out the same when they are worked out again', () => {
    quickOnes(pct, [
      [/interest/, ([debt, rate]) => (debt * rate) / 100],
      [/margin goes/, ([a, b]) => b / a - 1],
      [/^Up/, ([p]) => 1 - (1 + p / 100) * (1 - p / 100)],
      [/loses (half|a third|a quarter|a tenth)/, (_, m) => { const f = { half: 1 / 2, 'a third': 1 / 3, 'a quarter': 1 / 4, 'a tenth': 1 / 10 }[m[1]]!; return f / (1 - f); }],
      [/^Revenue/, ([g, now]) => now / (1 + g / 100)],
      [/^Sales up/, ([g, a, b]) => ((1 + g / 100) * b) / a - 1],
    ]);
    for (const t of drawn(pct, 'rapid')) { // the pieces of the interest add up to it
      const [debt, rate] = numbers(t.items[0].ask), said = text(t.solution.steps[0].say), xs = numbers(said.slice(said.indexOf('.** ') + 1)).slice(-6), five = debt / 20;
      expect(said).toContain(`5% is ${five}`);
      expect(rate === 7.5 ? five + five / 2 : rate === 5.5 ? five + xs.at(-1)! : five - xs.at(-1)!).toBeCloseTo(t.items[0].answer, 6);
    }
  });
  it('asks for a worse year out loud', () => {
    for (const t of drawn(pct, 'recall')) {
      const f = numbers(t.prompt)[0] / 100, low = 100 - 100 * f, end = low + low * f;
      expect(numbers(t.points[0].text)).toEqual([+(100 - end).toFixed(6)]);
      expect(numbers(t.points[1].text)).toEqual([100, low, 100 * f, low, +(low * f).toFixed(6)]);
      expect(numbers(t.points[2].text)).toEqual([Math.round((100 * f) / (1 - f)), 100 * f, low]);
      expect(numbers(t.solution.answer)).toEqual([+(100 - end).toFixed(6), 100, low, 100 * f, low, +(low * f).toFixed(6), end, 100 * f, low, Math.round((100 * f) / (1 - f))]);
    }
    const [points, shop, interest] = drawn(pct, 'recall')[0].follow!.map((f) => numbers(f.answer));
    expect(points.slice(0, 3)).toEqual([25, 2, 8]);
    expect(shop).toEqual([20, 20, 25]); // $20 on a price of $100 and on a cost of $80
    expect(interest).toEqual([27, 10, 36, 5, 18, 2.5, 9, 8, 29]); // 360 * 8% = 28.8
  });
});

describe('mult: 14 times 37', () => {
  const [rough] = plays(mult), exact = 567.6; // 66 * 8.6
  it('is 11% off when both numbers go up, and close when one goes up and the other down', () => {
    // how far each one moved, what you say, and how far off that is
    shows(rough, {}, [0.060606, 0.046512, 630, 0.109937], /Both went up.* 11% too high/);
    shows(rough, { multiple: 8 }, [0.060606, -0.069767, 560, -0.01339], /nearly cancel/);
    shows(rough, { ebitda: 66, multiple: 8.5 }, [0, -0.011628, 561, -0.011628], /Only the multiple.* 1.2% too low/);
    shows(rough, { ebitda: 60, multiple: 7 }, [-0.090909, -0.186047, 420, -0.260042], /Both went down.* 26% too low/);
    shows(rough, { ebitda: 61, multiple: 9.5 }, [-0.075758, 0.104651, 579.5, 0.020965], /not by the same amount.* 2.1% too high/);
    const met: number[][] = [];
    everywhere(rough, (v, r) => {
      const off = (v.ebitda * v.multiple) / exact - 1, up = [v.ebitda > 66, v.multiple > 8.6];
      if (rough.goal!.done(v)) met.push([v.ebitda, v.multiple]);
      if (/Only/.test(r.say!)) expect(v.ebitda).toBe(66);
      else if (/Both went/.test(r.say!)) { expect(up[0]).toBe(up[1]); expect(/Both went up/.test(r.say!)).toBe(up[0]); }
      else { expect(up[0]).not.toBe(up[1]); expect(/nearly cancel/.test(r.say!)).toBe(Math.abs(off) <= 0.02); }
      if (!/cancel/.test(r.say!)) { expect(numbers(r.say)).toEqual([+Math.abs(off * 100).toFixed(1)]); expect(/too high/.test(r.say!)).toBe(off > 0); }
    });
    expect(met).toEqual([[70, 8]]);
  });
  it('leaves one answer after two looks', () => {
    const t = drawn(mult, 'choice')[0], right = t.options.find((o) => o.correct)!.text;
    expect(right).toBe('518'); // 370 + 148
    const fits = t.options.map((o) => Number(o.text)).filter((v) => v % 10 === 8 && v < 560 && v > 470);
    expect(fits).toEqual([518]);
  });
  it('asks for two pieces and their sum', () => {
    for (const t of drawn(mult, 'number')) {
      const [a, b] = numbers(t.prompt);
      expect(t.fields.map((f) => f.answer)).toEqual([10 * b, (a - 10) * b, a * b]);
      expect(t.fields.map((f) => (f.traps ?? []).map((x) => x.value))).toEqual([[], [(a - 10) * b - 10], [10 * (b - (b % 10)) + (a - 10) * (b % 10), a * b - 100]]);
      const [k, one, product, ends] = numbers(t.solution.steps[1].say);
      expect([k, one, product, ends]).toEqual([a - 10, b % 10, (a - 10) * (b % 10), (a * b) % 10]);
      const [, near] = numbers(t.solution.steps[2].say), more = a * b > a * near;
      expect(/a bit more than this/.test(t.solution.steps[2].say)).toBe(more);
      expect(Math.abs(near - b)).toBeLessThanOrEqual(4);
    }
  });
  it('gives four results that cannot be right and two that are', () => {
    for (const t of drawn(mult, 'sort')) {
      let digits = 0, floors = 0;
      for (const c of t.cards) {
        const [a, b, said] = numbers(c.text), plain = c.text.includes('×'), why = numbers(c.why);
        expect(c.bin).toBe(Math.abs(a * b - said) < 1e-9 ? 'yes' : 'no');
        if (c.bin === 'yes') { if (plain) { expect(why.slice(0, 3)).toEqual([a % 10, b % 10, (a % 10) * (b % 10)]); expect(why[3] * why[4]).toBe(why[5]); near(why[5] / said, 1, 0.06); } else expect(why).toEqual([10 * a, a * b]); }
        else if (plain) { digits++; expect(why).toEqual([a % 10, b % 10, (a % 10) * (b % 10), (a * b) % 10]); expect(said % 10).not.toBe((a * b) % 10); }
        else { floors++; const [low, floor] = why; expect(low * Math.floor(b)).toBe(floor); expect(said).toBeLessThan(floor); expect(a).toBeGreaterThan(low); expect(b).toBeGreaterThan(Math.floor(b)); expect(String(a * b).split('').filter((d, i) => d !== String(said)[i])).toHaveLength(1); }
      }
      expect([digits, floors]).toEqual([2, 2]);
    }
  });
  it('asks quick ones where the short way lands within 2%', () => {
    quickOnes(mult, [
      [/^About [\d,]+ ×/, ([a, b]) => a * b],
      [/^About \$/, ([e, m]) => e * m],
      [/multiple/, ([price, e]) => price / e],
    ]);
    for (const t of drawn(mult, 'rapid')) t.items.forEach((q, i) => {
      expect(q.within).toEqual({ rel: 0.02 });
      const said = text(t.solution.steps[i].say), way = numbers(said.slice(said.indexOf('. ') + 1));
      if (q.ask.includes('×')) { const [a, b] = numbers(q.ask), [p, r, round] = way.slice(-3); expect(p * r).toBe(round); near(round / (a * b), 1, 0.02); expect(p > a).toBe(r < b); }
    });
  });
  it('asks for a price out loud', () => {
    for (const t of drawn(mult, 'recall')) {
      const [e, m] = numbers(t.prompt), k = Math.floor(m);
      expect(numbers(t.points[0].text)).toEqual([e * m]);
      expect(numbers(t.points[1].text)).toEqual(m === 9.5 ? [e, 10 * e, e, e / 2] : [e, k * e, e, e / 2]);
      expect(numbers(t.points[2].text)).toEqual([k * e, k, (k + 1) * e, k + 1]);
      expect(numbers(t.solution.answer)[0]).toBe(e * m);
    }
    const [multiple, check, yields] = drawn(mult, 'recall')[0].follow!.map((f) => numbers(f.answer));
    expect(multiple).toEqual([7.5, 550, 140, 140, 55, 7.5, 55, 412.5]); // 410 / 55 = 7.45
    expect(check).toEqual([6, 80, 480, 533, 530]);
    expect(yields).toEqual([6, 1, 16, 6.25, 1, 8, 12.5]);
  });
});

describe('cagr: the bicycle helmets', () => {
  const [rule, count] = plays(cagr);
  it('gets close to 72 whatever the growth is, and a little more when it is fast', () => {
    // ln 2 / ln (1 + growth), and that times the growth
    shows(rule, {}, [14.206699, 71.033496], /double in about 14.2 years. Growth times years is 71, a bit below 72/);
    shows(rule, { grow: 0.08 }, [9.006468, 72.051746], /is 72\.$/);
    shows(rule, { grow: 0.18 }, [4.187835, 75.38103], /is 75 by now/);
    shows(rule, { grow: 0.19 }, [3.984674, 75.708802]);
    shows(rule, { grow: 0.3 }, [2.641928, 79.257842]);
    expect(meets(rule, 'grow')).toEqual([0.19]);
    near(2 ** (1 / 4) - 1, 0.19, 0.005); // the exact answer for four years is 18.9%
    everywhere(rule, ({ grow }, r) => {
      const [, years, , product] = [...numbers(r.say).slice(0, 2), 0, numbers(r.say)[2]], p = grow * 100 * (Math.log(2) / Math.log(1 + grow));
      near(years, p / (100 * grow), 0.051); expect(product).toBe(Math.round(p));
      expect(/below/.test(r.say!)).toBe(Math.round(p) < 72); expect(/above|runs a little low/.test(r.say!)).toBe(Math.round(p) > 72);
      if (grow > 0.15) expect(2 ** (1 / (0.72 / grow)) - 1).toBeGreaterThan(grow); // for the years the rule names, the real rate is higher
    });
  });
  it('makes $80m out of $5m with four doublings, at the same growth as one in six years', () => {
    // sales, the years for each doubling, and 2 ^ (1 / those years) - 1
    shows(count, {}, [10, 6, 0.122462], /^One doubling in 6 years\. 72 over 6 is 12\.$/);
    shows(count, { count: 4, years: 24 }, [80, 6, 0.122462], /^Four doublings in 24 years is one every 6 years/);
    shows(count, { count: 2, years: 8 }, [20, 4, 0.189207], /72 over 4 is 18, and at this speed you add a little/);
    shows(count, { count: 3 }, [40, 2, 0.414214], /72 over 2 is 36. For growth this fast, the rule is too low/);
    shows(count, { count: 6, years: 40 }, [320, 6.666667, 0.109569]);
    const met: number[][] = [];
    everywhere(count, (v, r) => {
      const each = v.years / v.count, real = 2 ** (1 / each) - 1, said = numbers(r.say);
      if (count.goal!.done(v)) met.push([v.count, v.years]);
      near(said.at(-1)!, 72 / each, 0.051); expect(said.at(-3)).toBe(72);
      expect(/add a little|too low/.test(r.say!)).toBe(real - 0.72 / each >= 0.006);
      if (r.chart?.kind !== 'bar') throw new Error('The chart is gone.');
      expect(r.chart.values.at(-1)).toBe(5 * 2 ** v.count);
      expect(numbers(r.chart.labels.at(-1))).toEqual([v.years]);
    });
    expect(met).toEqual([[4, 24]]);
  });
  it('offers 6%, 9%, 12% and 17% for a doubling in six years', () => {
    const t = drawn(cagr, 'choice')[0];
    near(2 ** (1 / 6) - 1, 0.12, 0.005);
    expect(t.options.find((o) => o.correct)!.text).toBe('About 12%');
    expect(numbers(t.options[0].why)).toEqual([6, 12]); expect(numbers(t.options[1].why)).toEqual([9, 8]);
    expect(numbers(t.options[3].why)).toEqual([100, 17, 103]); // 40 * 1.17^6 = 102.6
  });
  it('triples in six years at about 20%', () => {
    const talk = cagr.steps.find((s) => s.type === 'scene')!;
    if (talk.type !== 'scene') throw new Error('The talk is gone.');
    expect(numbers(talk.lines[1].text)).toEqual([114, 6, 19, 20]); // 3^(1/6) = 1.2009
    expect(numbers(talk.lines[2].text)).toEqual([200, 200, 6, 33]);
  });
  it('asks quick ones where the short way is close enough to count', () => {
    quickOnes(cagr, [
      [/^(?:Sales go|EBITDA goes)/, ([a, b, y]) => (b / a) ** (1 / y) - 1],
      [/years until/, ([g]) => Math.log(2) / Math.log(1 + g / 100)],
      [/how many times/, ([g, y]) => (1 + g / 100) ** y],
      [/^Money doubles/, ([y]) => 2 ** (1 / y) - 1],
    ]);
    for (const t of drawn(cagr, 'rapid')) t.items.forEach((q, i) => {
      const way = numbers(t.solution.steps[i].say).at(-1)! / (q.unit === 'pct' ? 100 : 1), room = Math.max(q.within!.abs ?? 0, (q.within!.rel ?? 0) * q.answer);
      near(way, q.answer, room);
    });
  });
  it('holds a forecast against the past', () => {
    const seen = new Set<number>();
    for (const t of drawn(cagr, 'recall')) {
      const years = /in three years/.test(t.prompt) ? 3 : 4, rate = Math.round((2 ** (1 / years) - 1) * 100), slow = 80 * 1.12 ** years;
      seen.add(years);
      expect(numbers(t.points[0].text)).toEqual([rate, 72, years, 72 / years]);
      expect(numbers(t.points[1].text)).toEqual([rate, 12]);
      expect(numbers(t.points[3].text)).toEqual([12, Math.round(slow)]);
      expect(numbers(t.solution.answer)).toEqual([rate, 72, years, 72 / years, 12, Math.round(slow), Math.round(160 - slow), 12]);
    }
    expect([...seen].sort()).toEqual([3, 4]);
    const [, ten, fund] = drawn(cagr, 'recall')[0].follow!.map((f) => numbers(f.answer));
    expect(ten).toEqual([11, 12, 114, 10, 11.4, 11.6]); // 3^(1/10) = 1.1161
    expect(fund).toEqual([100, 150, 75, 13]); // sqrt(0.75) = 0.866
  });
});

describe('est: the car washes of Houston', () => {
  const [argue] = plays(est);
  it('turns 8 million people into about 1,900 car washes, and one correction into a third of that', () => {
    // 8m people * 0.7 = 5.6m cars. Times washes, over 360 days, is the washes in a day. Over the cars at one site is the sites. All said with two digits.
    shows(argue, {}, [190_000, 6, 1_900], /says 1,500\. For a guess, that is the same number/); // 186,667 and 1,867
    shows(argue, { washes: 4 }, [62_000, 6, 620], /That is 2\.4 times as many as your guesses make/); // 62,222 and 622
    shows(argue, { washes: 4, site: 40 }, [62_000, 15, 1_600], /same number/); // 1,556
    shows(argue, { washes: 24, site: 10 }, [370_000, 60, 37_000], /Your guesses make 24\.7 times as many/);
    shows(argue, { washes: 1, site: 300 }, [16_000, 2, 52]);
    const met: number[][] = [];
    everywhere(argue, (v, r) => {
      const sites = two((8e6 * 0.7 * v.washes) / 360 / v.site), off = sites / 1500, [dana, times] = numbers(r.say);
      if (argue.goal!.done(v)) met.push([v.washes, v.site]);
      expect(r.out[2].value).toBeCloseTo(sites, 6); expect(dana).toBe(1500);
      expect(/same number/.test(r.say!)).toBe(off >= 1 / 1.5 && off <= 1.5);
      if (times) { near(times, Math.max(off, 1 / off), 0.051); expect(/Your guesses make/.test(r.say!)).toBe(off > 1); }
      if (r.chart?.kind !== 'bar') throw new Error('The chart is gone.');
      expect(r.chart.values).toEqual([sites, 1500]);
    });
    expect(met).toEqual([[4, 40]]);
    expect(numbers(argue.goal!.after)).toEqual([1500, 40, 60 * 10 / 40]);
  });
  it('shows for each size what one car wash would have to do', () => {
    const t = drawn(est, 'choice', /from the gut/)[0], day = (8e6 * 0.7) / 30;
    expect(t.options.map((o) => numbers(o.text)[0])).toEqual([150, 1500, 15_000, 150_000]);
    expect(t.options.findIndex((o) => o.correct)).toBe(1);
    expect(numbers(t.options[0].why)[0]).toBe(two(day / 150)); near(day / 150 / 600, 2, 0.1); // two a minute, for ten hours
    expect(numbers(t.options[1].why)).toEqual([two(day / 1500)]);
    expect(numbers(t.options[2].why)).toEqual([Math.round(day / 15_000)]);
    expect(numbers(t.options[3].why)).toEqual([Math.round(8e6 / 150_000)]);
  });
  it('works the guesses through in steps that can be done in the head', () => {
    const t = drawn(est, 'estimate')[0];
    expect(t.answer).toBe(1900); near(t.answer / 1866.667, 1, 0.02); expect(t.factor).toBe(1.25);
    expect(t.solution.steps.map((s) => s.math)).toEqual(['8 million * 0.7 = 5.6 million', '(5.6 million) / 30 = 187,000', '187,000 / 100 = 1,870']);
    const table = t.show![0]; if (table.type !== 'table') throw new Error('The guesses are gone.');
    expect(numbers(String(table.rows[2]))).toEqual([100, 600 / 100]);
  });
  it('agrees with a home town and with what has been counted', () => {
    const [ask, town, both] = said(est, 1).map(numbers), [roads, trade, end] = said(est, 2).map(numbers);
    expect(ask).toEqual([1900]); expect(both).toEqual([1900, 1500]);
    expect(town[2]).toBe((8e6 / town[0]) * town[1]); expect(8e6 / town[0]).toBe(100); // “a hundred times as big”
    expect(roads).toEqual([7.9, 2025, 5.8, 2024, Math.round(57.7 / 7.9)]);
    expect(trade).toEqual([63_000, 2020, two(331.4e6 / 62_750), two(8e6 / (331.4e6 / 62_750))]); // 5,281 people for each one, and 1,515
    expect(end).toEqual([1900, 100]);
  });
  it('asks for another place out loud, with the same guesses', () => {
    const met = new Set<number>();
    for (const t of drawn(est, 'recall')) {
      const people = numbers(t.prompt)[0], cars = +(people * 0.7).toFixed(6), day = (cars * 1e6) / 30, sites = two(day / 100);
      met.add(people);
      const [per10, of, day2, site, count, weak] = numbers(t.solution.answer);
      expect([per10, day2, site, count, weak]).toEqual([7, two(day), 100, sites, 100]); near(of, cars, 0.051);
      expect(numbers(t.points[2].text)).toEqual([sites]);
      expect(numbers(t.points[4].text)).toEqual([two((people * 1e6) / (day / 100))]);
      const tires = numbers(t.follow![2].answer); expect(tires[0]).toBe(tires[1]); near(tires[0], cars, 0.051);
    }
    expect([...met].sort()).toEqual([3, 5, 6.5]);
  });
});

describe('teasers: the birthday bet', () => {
  const [bet] = plays(teasers);
  /** Everybody's day, in every way it can come out: how often at least two of them are the same. */
  const known = new Map<string, number>(), counted = (people: number, days: number): number => {
    const key = `${people} in ${days}`, all = days ** people; let same = 0;
    if (!known.has(key)) { for (let i = 0; i < all; i++) { const seen = new Set<number>(); for (let k = 0, left = i; k < people; k++, left = Math.floor(left / days)) seen.add(left % days); if (seen.size < people) same++; } known.set(key, same / all); }
    return known.get(key)!;
  };
  it('turns against you at 23 people', () => {
    // pairs, the chance of a match worked out in Python, and $20 * (1 - 2 * chance)
    shows(bet, {}, [1, 0.00274, 19.8904], /^One pair, with 1 chance in 365\. You would win/);
    shows(bet, { people: 3 }, [3, 0.008204, 19.6718], /^3 pairs/);
    shows(bet, { people: 22 }, [231, 0.475695, 0.9722], /You would win/);
    shows(bet, { people: 23 }, [253, 0.507297, -0.2919], /He would win/);
    shows(bet, { people: 30 }, [435, 0.706316, -8.2526], /He would win/);
    expect(meets(bet, 'people')).toEqual([23]);
    everywhere(bet, ({ people }, r) => {
      let none = 1; for (let i = 1; i < people; i++) none *= 1 - i / 365;
      expect(r.out[1].value).toBeCloseTo(1 - none, 9); expect(r.out[2].value).toBeCloseTo(20 * none - 20 * (1 - none), 9);
      expect(/He would win/.test(r.say!)).toBe(none < 0.5); if (people > 2) expect(numbers(r.say)[0]).toBe((people * (people - 1)) / 2);
      if (r.chart?.kind !== 'bar') throw new Error('The chart is gone.');
      expect(r.chart.values[0] + r.chart.values[1]).toBeCloseTo(1, 9); expect(r.chart.values[0]).toBeCloseTo(1 - none, 9);
    });
    expect(numbers(bet.goal!.after)).toEqual([23, 253, Math.round(2530 / 365), 10, 30, 71]);
  });
  it('starts from a guess of 8% that asks a different question', () => {
    const t = drawn(teasers, 'choice', /Do you take the bet/)[0];
    expect(numbers(t.options.find((o) => o.correct)!.why)).toEqual([71]);
    expect(numbers(t.options.find((o) => /he wins about/.test(o.text))!.text)).toEqual([30, 365, 8]);
    near(1 - (364 / 365) ** 30, 0.08, 0.005); // the chance that one of 30 has your birthday
    expect(numbers(said(teasers, 1)[1])).toEqual([364, 365, 363, 30, 29]);
    const [back] = drawn(teasers, 'choice', /What should he say/);
    expect(numbers(back.options.find((o) => o.correct)!.text)).toEqual([8, 30, 435]);
  });
  it('counts pairs that can be counted on fingers', () => {
    const list = (k: number): number => { let c = 0; for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) c++; return c; }, sizes: Record<string, number> = { four: 4, five: 5, six: 6 }, met = new Set<number>();
    for (const t of drawn(teasers, 'number')) {
      const mid = sizes[t.fields[1].label.replace('Among ', '')]; met.add(mid);
      expect(t.fields.map((f) => f.answer)).toEqual([list(3), list(mid), list(30)]);
      expect(t.fields.map((f) => (f.traps ?? []).map((x) => x.value))).toEqual([[6, 2], [2 * list(mid)], [870, 450, 29]]); // both ways round, only the new pairs, with oneself, one person’s share
    }
    expect(met.size).toBe(3);
  });
  it('asks the same puzzle about months and weekdays', () => {
    const sizes: Record<string, number> = { four: 4, five: 5, six: 6 }, met = new Set<string>();
    for (const t of drawn(teasers, 'recall')) {
      const people = sizes[/There are (\w+) of us/.exec(text(t.prompt))![1]], days = /month/.test(t.prompt) ? 12 : 7, p = people === 6 ? 1 - 665_280 / 12 ** 6 : counted(people, days), // 12 * 11 * 10 * 9 * 8 * 7 ways without a match
        left = Array.from({ length: people - 1 }, (_, i) => days - 1 - i);
      met.add(`${people} in ${days}`);
      expect(p).toBeGreaterThan(0.5); // “more likely than not”
      expect(numbers(t.points[2].text)).toEqual([Math.round(100 * p)]); expect(numbers(t.points[3].text)).toEqual([Math.round(100 * (1 - p))]);
      expect(numbers(t.solution.answer)).toEqual([1, days, (people * (people - 1)) / 2, days, left[0], days, ...left.slice(1), Math.round(100 * (1 - p)), Math.round(100 * p)]);
      const [none, some] = t.solution.steps.map((s) => numbers(s.math)); near(none.at(-1)!, 100 * (1 - p), 0.051); near(some.at(-1)!, 100 * p, 0.051);
      expect(text(t.follow![0].answer)).toMatch(days === 12 ? /^Thirteen\. Twelve people could have a month/ : /^Eight\. Seven people could have a day/);
    }
    expect([...met].sort()).toEqual(['4 in 7', '5 in 12', '6 in 12']);
  });
  it('says that every month counts the same, and starts a clock at an easy time', () => {
    for (const t of drawn(teasers, 'recall')) expect(text(t.solution.answer)).toContain(`if every ${/month/.test(t.prompt) ? 'month' : 'day'} is equally likely`);
    const { ask, answer } = drawn(teasers, 'recall')[0].follow![2], minute = 20 * 6, hour = 4 * 30 + 20 * 0.5; // degrees from the top
    expect(text(ask)).toMatch(/twenty past four/);
    expect(numbers(answer)).toEqual([4, 5, 360 / 12, hour - minute]);
    expect(text(answer)).toMatch(/a third of the way/); expect((hour - 4 * 30) / 30).toBeCloseTo(1 / 3, 9);
  });
  it('names a price at which his bet is just about fair', () => {
    const [fifty, twenty, wins, , loses] = [...numbers(drawn(teasers, 'recall')[0].follow![1].answer).slice(0, 3), 0, numbers(drawn(teasers, 'recall')[0].follow![1].answer)[3]], p = 0.706316;
    expect([wins, loses]).toEqual([71, 29]);
    expect(fifty * (1 - p) - twenty * p).toBeGreaterThan(0); expect(45 * (1 - p) - twenty * p).toBeLessThan(0); near(p / (1 - p), 2.5, 0.1);
  });
});
