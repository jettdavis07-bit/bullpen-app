/** What the lessons on decline curves, pipelines, reserve loans and power say, worked out by hand and compared with what their dials show. */
import { describe, expect, it } from 'vitest';
import type { Block, Draft } from '~/core/exercise';
import { fmt, type Unit } from '~/core/fmt';
import type { Lesson, Play } from '~/core/lesson';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { lesson as decline } from '~/content/lessons/energy/decline';
import { lesson as finance } from '~/content/lessons/energy/finance';
import { lesson as midstream } from '~/content/lessons/energy/midstream';
import { lesson as power } from '~/content/lessons/energy/power';

type Dials = Record<string, number>;
type Made = ReturnType<Play['work']>;
const plays = (l: Lesson): Play[] => l.steps.flatMap((s) => (s.type === 'play' ? [s.play] : []));
const start = (p: Play): Dials => Object.fromEntries(p.dials.map((d) => [d.id, d.value]));
const stops = (p: Play, id: string): number[] => { const d = p.dials.find((x) => x.id === id)!; return Array.from({ length: Math.round((d.max - d.min) / d.step) + 1 }, (_, i) => +(d.min + i * d.step).toFixed(6)); };
/** Turns some dials, leaves the others where they start, and checks every result against numbers worked out by hand, to one part in ten thousand. */
function shows(p: Play, turned: Dials, byHand: number[], say?: RegExp) {
  const r = p.work({ ...start(p), ...turned });
  expect(r.out).toHaveLength(byHand.length);
  r.out.forEach((o, i) => expect(Math.abs(o.value - byHand[i]), `${o.label} at ${JSON.stringify(turned)} is ${o.value}, and by hand ${byHand[i]}`).toBeLessThanOrEqual(1e-4 * Math.max(1, Math.abs(byHand[i]))));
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
const numbers = (s: string): number[] => [...text(s).matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, '')));
/** The amounts of money in a sentence, in millions: "$1.4bn" is 1,400. Prices for one barrel are left out. */
const money = (s: string): number[] => [...text(s).matchAll(/\$([\d,]+(?:\.\d+)?)(m|bn)/g)].map((m) => Number(m[1].replace(/,/g, '')) * (m[2] === 'bn' ? 1000 : 1));
const table = (b: Block | undefined): Extract<Block, { type: 'table' }> => { if (b?.type !== 'table') throw new Error('The table is gone.'); return b; };
/** A follow-up of the question that is said out loud, once for each draw. */
const next = (l: Lesson, like: RegExp) => drawn(l, 'recall').map((t) => ({ prompt: t.prompt, ...t.follow!.find((f) => like.test(f.ask))! }));
const present = (cash: number[], rate: number): number => cash.reduce((n, c, i) => n + c / (1 + rate) ** (i + 1), 0);

describe('decline: the shareholder who wants all of it', () => {
  const [one, all] = plays(decline), D = 1 / 0.35 - 1; // a well that leaves 350 of 1,000 after a year, and eases: 1,000 / (1 + D * years)
  it('runs one well down', () => {
    shows(one, {}, [1000, 0, 0], /first day/);
    shows(one, { years: 1 }, [350, 0.65, 206330.4], /lost 650 of its 1,000/); // 365,000 / D * ln(1 / 0.35)
    shows(one, { years: 2 }, [212.1212, 0.393939, 304739.1]); // 1,000 / 4.714286, and 196,538.46 * ln(4.714286)
    shows(one, { years: 5 }, [97.2222, 0.180556, 458083.2]);
    expect(meets(one, 'years')).toEqual([5]); // year four: 1 - 118.6 / 152.2 = 22%
    everywhere(one, ({ years: y }, r) => {
      const at = (t: number) => 1000 / (1 + D * t);
      expect(r.out[0].value).toBeCloseTo(at(y), 6);
      if (y < 2) return;
      const [which, now, before] = numbers(r.say!);
      expect([which, now, before]).toEqual([y, Math.round(at(y - 1) - at(y)), Math.round(at(y - 2) - at(y - 1))]);
      expect(now).toBeLessThan(before); // the sentence is there to show that the loss gets smaller
    });
    expect(numbers(one.goal!.after!)).toEqual([18, 65, 45]); // 206,330 / 458,083
  });
  it('needs $600m to stand still at 30%, and $300m at 15%', () => {
    // lost, added at $20,000 for each, what is left a year later, and $1bn less the drilling
    shows(all, {}, [30000, 30000, 100000, 400], /same size/);
    shows(all, { spent: 300 }, [30000, 15000, 85000, 700], /15% smaller/);
    shows(all, { spent: 300, fades: 0.15 }, [15000, 15000, 100000, 700], /same size/);
    shows(all, { spent: 0 }, [30000, 0, 70000, 1000], /get \$1bn, and the company is 30% smaller/);
    shows(all, { spent: 1000, fades: 0.1 }, [10000, 50000, 140000, 0], /grows by 40%\. The owners get nothing/);
    everywhere(all, ({ spent, fades }, r) => {
      expect(all.goal!.done({ spent, fades })).toBe(spent <= 300 && spent >= fades * 2000 - 1e-6);
      if (all.goal!.done({ spent, fades })) expect(fades).toBeLessThanOrEqual(0.15); // what the words after the goal say
      expect(/smaller/.test(r.say!)).toBe(spent < fades * 2000 - 1e-6); expect(/grows/.test(r.say!)).toBe(spent > fades * 2000 + 1e-6);
    });
    saysWhatItShows(all, ({ spent, fades }) => ['$1bn', ...written(Math.abs(spent / 2000 - fades), 'pct')]);
  });
  it('loses half of its oil in three years, while the decline rate halves', () => {
    const t = drawn(decline, 'choice').find((x) => /good news/.test(x.prompt))!, rows = table(t.solution.steps[0].show).rows;
    // 14 years of wells: ln(1 + 15D) - ln(1 + D) over ln(1 + 14D) is 70.2%, then 56.9% and 48.6%
    const all14 = Math.log(1 + 14 * D), left = [1, 2, 3].map((k) => (Math.log(1 + (14 + k) * D) - Math.log(1 + k * D)) / all14);
    expect(rows.slice(1).map((r) => r[1])).toEqual(left.map((x) => fmt(Math.round(x * 100) * 1000, 'int')));
    expect(rows.slice(1).map((r) => r[2])).toEqual(['30%', '19%', '15%']);
    expect(numbers(t.prompt)).toEqual([30, 15]);
    expect(numbers(t.options.find((o) => o.correct)!.why!)).toEqual([100000, 49000]);
    const young = Math.log(1 + D) / all14;
    expect(young).toBeLessThan(0.5); // most of the oil comes from wells past their first year, as the scene says
  });
  it('spreads the money over everything the new wells added', () => {
    for (const t of drawn(decline, 'number')) {
      const [from, to, rate, , spent, again] = numbers(t.prompt), added = to - from + (from * rate) / 100;
      expect(again).toBe(rate); expect(to).toBeGreaterThan(from);
      expect(t.fields[0].answer).toBeCloseTo(added, 6); expect(t.fields[1].answer).toBeCloseTo((spent * 1e6) / added, 4); expect(t.fields[2].answer).toBeCloseTo((((to * rate) / 100) * spent) / added, 6);
      expect((from * rate) / 100).toBeGreaterThan(to - from); // “most of the new oil went into replacing”
    }
  });
  it('asks how much could be paid out, and answers with what is left', () => {
    for (const t of drawn(decline, 'recall')) {
      const [earns] = money(t.prompt), [, made, rate, each] = numbers(t.prompt), gone = (made * rate) / 100, cost = (gone * each) / 1e6;
      expect(numbers(t.points[0].text)).toEqual([gone]); expect(money(t.points[1].text)).toEqual([cost]); expect(money(t.points[2].text)).toEqual([earns - cost, earns]);
      expect(money(t.solution.answer)).toEqual([earns - cost, cost, earns, earns - cost, earns]);
    }
  });
  it('has follow-ups whose sums are right', () => {
    expect(numbers(next(decline, /type curve/)[0].answer)).toEqual([9, 12, 12 * (5 / 6), 12 - 9, 10 - 9]);
    const cash = [6, 3, 2, 1, 1, 1], worth = present(cash, 0.1);
    expect(worth).toBeCloseTo(11.3, 1); expect(cash[0] + cash[1]).toBe(9);
    expect(numbers(next(decline, /decide whether to drill/)[0].answer)).toEqual([6, 3, 2, 1, 9, 10, 11.3, 2.3]);
  });
});

describe('midstream: the pipeline that pays 10%', () => {
  const [broken, yields] = plays(midstream);
  it('takes $2 for each barrel, and pays $165m of costs, interest and upkeep first', () => {
    // the oil of one day, 0.73 for each thousand barrels a day, less 165, and that over 160
    shows(broken, {}, [35, 365, 200, 1.25], /\$1m a day for moving \$35m/);
    shows(broken, { price: 40 }, [20, 365, 200, 1.25], /costs \$40, and the pipe takes in the same \$365m/);
    shows(broken, { barrels: 450_000 }, [31.5, 328.5, 163.5, 1.021875], /drop by \$36\.5m.*with \$3\.5m to spare/);
    shows(broken, { barrels: 440_000 }, [30.8, 321.2, 156.2, 0.97625], /drop by \$43\.8m.*\$3\.8m less than the payout/);
    shows(broken, { barrels: 600_000, price: 100 }, [60, 438, 273, 1.70625], /go up by \$73m/);
    for (const price of [30, 70, 110]) expect(meets(broken, 'barrels', { price }).at(-1)).toBe(440_000); // whatever oil costs
    expect(numbers(broken.goal!.after!)).toEqual([440_000, 12, 22]); // 60 of 500, and 43.8 of 200
    everywhere(broken, ({ barrels }, r) => { expect(/less than the payout/.test(r.say!)).toBe(barrels < 445_205); expect(/to spare/.test(r.say!)).toBe(barrels < 500_000 && barrels > 445_205); });
    saysWhatItShows(broken, ({ barrels }) => { const fees = (barrels * 730) / 1e6; return ['$1m', '$365m', ...written(fees - 365, 'usdm'), ...written(fees - 165 - 160, 'usdm')]; });
  });
  it('is worth $100 a unit only if a fifth of the payout goes', () => {
    shows(yields, {}, [10, 125, 25], /bargain/); // 10 / 8%
    shows(yields, { cut: 0.1 }, [9, 112.5, 12.5], /more than \$100/);
    shows(yields, { cut: 0.2 }, [8, 100, 0], /worth what it costs/);
    shows(yields, { cut: 0.6 }, [4, 50, -50], /\$50 less than it costs.* 5 years/);
    expect(meets(yields, 'cut')).toEqual([0.2]);
    everywhere(yields, ({ cut }, r) => { const m = /as much as ([\d.]+) year/.exec(r.say!); expect(!!m).toBe(cut > 0.2); if (m) expect(Number(m[1])).toBeCloseTo((100 - 125 * (1 - cut)) / 10, 0.9); });
    saysWhatItShows(yields, ['$100', '$10']);
  });
  it('puts the contracts in order, and shows what a drop in liquids does to each', () => {
    const t = drawn(midstream, 'order')[0], rows = table(t.solution.steps[0].show).rows;
    expect(t.items.map((x) => /space/.test(x) ? 'space' : /set fee/.test(x) ? 'fee' : /tenth/.test(x) ? 'share' : 'liquids')).toEqual(['space', 'fee', 'share', 'liquids']);
    expect([t.first, t.last]).toEqual(['Safest', 'Riskiest']);
    // 20 million mcf at 50 cents, a tenth of $50m of gas and $35m of liquids, and $35m less $40m of gas
    expect(rows.map((r) => [r[1], r[2]])).toEqual([['$10m', '$10m'], ['$10m', '$10m'], ['$10m', '$8.5m'], ['$10m', '-$5m']]);
    expect(numbers(t.solution.steps[2].say)).toEqual([50 * 0.7, 40]);
  });
  it('values a pipeline two ways, and says which one is higher', () => {
    const ways = new Set<boolean>();
    for (const t of drawn(midstream, 'number')) {
      const [ebitda, debt, paid, multiple, wanted] = numbers(t.prompt), byMultiple = ebitda * multiple - debt, byPayout = paid / (wanted / 100);
      expect(t.fields[0].answer).toBeCloseTo(byMultiple, 6); expect(t.fields[1].answer).toBeCloseTo(byPayout, 6);
      expect(/points higher/.test(t.solution.steps[2].say)).toBe(byPayout > byMultiple); ways.add(byPayout > byMultiple);
    }
    expect(ways.size).toBe(2);
  });
  it('asks whether a payout is safe', () => {
    for (const t of drawn(midstream, 'recall')) {
      const [ebitda, interest, upkeep, paid] = money(t.prompt), cash = ebitda - interest - upkeep, times = cash / paid;
      expect(money(t.points[0].text)).toEqual([cash]); expect(numbers(t.points[1].text)).toEqual([+times.toFixed(2)]);
      expect(numbers(t.points[2].text)).toEqual([cash - paid, Math.round(((cash - paid) / ebitda) * 100)]);
      expect(money(t.solution.answer)).toEqual([ebitda, interest, upkeep, cash, paid, upkeep]);
      expect(/only just/.test(t.solution.answer)).toBe(times < 1.15);
    }
  });
});

describe('finance: the letter from the bank', () => {
  const [letter, selling] = plays(finance);
  it('has a limit of 8 times the oil price less $160m', () => {
    // The wells are worth 1,000 / 75 for each dollar of oil, less 800 / 3. At $80 that is 1,066.67 - 266.67. The bank lends 60%.
    shows(letter, {}, [72, 800, 480, 60], /saw in April.*another \$60m/);
    shows(letter, { price: 65 }, [58.5, 600, 360, -60], /oil is down 19% and the limit is down 25%.*\$60m more than the bank allows/);
    shows(letter, { price: 60 }, [54, 533.3333, 320, -100], /down 25% and the limit is down 33%/);
    shows(letter, { price: 100 }, [90, 1066.6667, 640, 220], /up 25% and the limit is up 33%/);
    shows(letter, { price: 40 }, [36, 266.6667, 160, -260]);
    expect(meets(letter, 'price')).toEqual([65]);
    expect(numbers(letter.goal!.hint!)).toEqual([5, 8 * 5]);
    expect(numbers(letter.goal!.after!)).toEqual([80, 65, 19, 25]); // 15 of 80, and 120 of 480
    everywhere(letter, ({ price }, r) => {
      const limit = 8 * price - 160;
      expect(r.out[2].value).toBeCloseTo(limit, 5); expect(r.out[3].value).toBeCloseTo(limit - 420, 5);
      expect(/could borrow another/.test(r.say!)).toBe(limit >= 420);
      if (price !== 80) { const [oil, bank] = numbers(r.say!); expect([oil, bank]).toEqual([Math.round(Math.abs(price / 80 - 1) * 100 + 1e-9), Math.round(Math.abs(limit / 480 - 1) * 100 + 1e-9)]); expect(bank).toBeGreaterThan(oil); }
    });
  });
  it('closes the gap with $80m if the land goes first, and with $120m of wells alone', () => {
    // sold, still owed, the limit less half of the wells, and the room
    shows(selling, {}, [0, 420, 360, -60], /Nothing is sold/);
    shows(selling, { wells: 60 }, [60, 360, 330, -30], /still owes \$30m.*\$60m of wells helped by only \$30m/);
    shows(selling, { wells: 120 }, [120, 300, 300, 0], /exactly at the limit/);
    shows(selling, { land: 40 }, [40, 380, 360, -20], /still owes \$20m.*\$40m of land helped by all of it/);
    shows(selling, { land: 40, wells: 40 }, [80, 340, 340, 0], /exactly at the limit/);
    shows(selling, { land: 40, wells: 160 }, [200, 220, 280, 60], /\$60m under the limit/);
    const met: Dials[] = [];
    everywhere(selling, (v, r) => { expect(/under the limit\./.test(r.say!)).toBe(v.land + v.wells / 2 > 60); if (selling.goal!.done(v)) met.push(v); });
    expect(met).toEqual([{ wells: 40, land: 40 }]);
    expect(numbers(selling.goal!.after!)).toEqual([40, 50, 120]);
    saysWhatItShows(selling, ({ wells, land }) => [...written(land + wells / 2 - 60, 'usdm'), ...written(wells / 2, 'usdm')]);
  });
  it('takes the flowing wells out before it looks at an acre', () => {
    for (const t of drawn(finance, 'number')) {
      const [paid] = money(t.prompt), [, acres, made, each] = numbers(t.prompt), wells = (made * each) / 1e6;
      expect(t.fields[0].answer).toBeCloseTo(wells, 6); expect(t.fields[1].answer).toBeCloseTo(((paid - wells) * 1e6) / acres, 4);
      expect(numbers(t.solution.steps[2].say)).toEqual([Math.round((paid * 1e6) / acres)]);
    }
  });
  it('asks what a cut does, and answers with both limits and the gap', () => {
    for (const t of drawn(finance, 'recall')) {
      const [owed, before, after] = money(t.prompt), part = Number(/(\d+)%/.exec(text(t.prompt))![1]), was = (before * part) / 100, is = (after * part) / 100;
      expect(money(t.points[1].text)).toEqual([was, is]); expect(money(t.points[2].text)).toEqual([owed - is]);
      expect(money(t.solution.answer)).toEqual([before, was, after, is, owed, owed - is]);
      expect(owed).toBeLessThan(was); expect(owed).toBeGreaterThan(is); // it was inside the limit, and now it is not
    }
  });
  it('has follow-ups whose sums are right', () => {
    expect(money(next(finance, /buying some wells/)[0].answer)).toEqual([500, 10, 500 - 3 * 10]); // January, February and March
    expect(money(next(finance, /leveraged buyout/)[0].answer)).toEqual([100, 45, 60, 45 + 60 - 100]);
    const land = drawn(finance, 'choice').find((t) => /neighbor/.test(t.prompt))!;
    expect(money(land.solution.steps[0].say)).toEqual([6, 9]); expect(land.solution.steps[0].math).toBe('2 * $6m - $9m = $3m');
  });
});

describe('power: the Sunday when it was free at noon', () => {
  const [day, three] = plays(power), PRICES = [22, 19, 29, 8, 0, 12, 70, 34];
  it('runs a gas plant for a day, and does best at the cost of its gas', () => {
    // Each dollar in a block of three hours is $1,500. The gas is $21 a megawatt-hour, or $31,500 for each block.
    shows(day, {}, [291_000, 252_000, 39_000], /never stops.*\$10,500/);
    shows(day, { rule: 3 }, [291_000, 220_500, 70_500], /runs in pay \$8\. .*misses pay \$0/);
    shows(day, { rule: 18 }, [261_000, 157_500, 103_500], /runs in pay \$19\. .*misses pay \$12/);
    shows(day, { rule: 21 }, [232_500, 126_000, 106_500], /runs in pay \$22\. .*misses pay \$19/);
    shows(day, { rule: 24 }, [199_500, 94_500, 105_000]);
    shows(day, { rule: 36 }, [105_000, 31_500, 73_500], /runs in pay \$70\. .*misses pay \$34/);
    expect(meets(day, 'rule')).toEqual([21]);
    const kept = stops(day, 'rule').map((rule) => day.work({ rule }).out[2].value);
    expect(Math.max(...kept)).toBe(106_500); // and no other rule gets there
    expect(numbers(day.goal!.after!)).toEqual([7, 3, 21, 6, 73_500, 106_500]);
    everywhere(day, ({ rule }, r) => {
      if (r.chart?.kind !== 'stack') throw new Error('The chart of the day is gone.');
      const [on, off] = r.chart.series.map((s) => s.values);
      expect(on).toEqual(PRICES.map((p) => (p >= rule ? p : 0))); expect(off).toEqual(PRICES.map((p) => (p >= rule ? 0 : p)));
      expect(r.chart.labels[PRICES.indexOf(0)]).toBe('Noon'); expect(r.chart.labels[PRICES.indexOf(70)]).toBe('6 p.m.');
    });
  });
  it('moves each company with a different dial', () => {
    // $10bn, half of it, 10%; 3 MMBtu less for each megawatt-hour; and $6.5m times (1 - 1.07^-20) / 0.07
    shows(three, {}, [500, 9, 68.86109], /stand today/);
    shows(three, { lines: 1000 }, [550, 9, 68.86109], /paid for \$500m of the new lines, and earn 10%/);
    shows(three, { gas: 6 }, [500, 18, 68.86109], /costs \$60 now.*burns \$42/);
    shows(three, { gas: 2 }, [500, 6, 68.86109], /costs \$20 now.*burns \$14/);
    shows(three, { rate: 0.05 }, [500, 9, 81.00437], /At 5%.* worth more/);
    shows(three, { rate: 0.09 }, [500, 9, 59.33555], /At 9%.* worth less/);
    everywhere(three, (v, r) => {
      expect(three.goal!.done(v)).toBe(v.lines > 0 && v.gas > 3 && v.rate < 0.07 - 1e-9);
      expect(/worth more/.test(r.say!)).toBe(v.rate < 0.07 - 1e-9); expect(/worth less/.test(r.say!)).toBe(v.rate > 0.07 + 1e-9);
    });
    saysWhatItShows(three, ({ lines, gas }) => ['10%', ...written(lines / 2, 'usdm'), ...written(10 * gas, 'ps'), ...written(7 * gas, 'ps')]);
    expect(numbers(three.text!)).toEqual([10, 10, 6.5, 20, 10, 7]);
  });
  it('says who was paid at noon, and who sets the price of six others', () => {
    const noon = drawn(power, 'choice')[0], who = table(noon.solution.steps[0].show).rows;
    expect(text(noon.options.find((o) => o.correct)!.text)).toBe('The solar farm and the utility.');
    expect(who.map((r) => [r[0], r[2]])).toEqual([['Solar farm', '$35'], ['Utility', 'Its usual rate'], ['Gas plant', 'Nothing']]);
    const t = drawn(power, 'sort')[0], bins = Object.fromEntries(t.cards.map((c) => [/gas pipes|battery|wind|coal|water|nuclear/.exec(text(c.text))![0], c.bin]));
    expect(bins).toEqual({ 'gas pipes': 'state', water: 'state', wind: 'contract', nuclear: 'contract', battery: 'market', coal: 'market' });
  });
  it('works out a spark spread and a year of it', () => {
    for (const t of drawn(power, 'number')) {
      const [heat, gas, price, size, hours] = numbers(t.prompt), spread = price - heat * gas;
      expect(t.fields[0].answer).toBeCloseTo(spread, 6); expect(t.fields[1].answer).toBeCloseTo((spread * size * hours) / 1e6, 6);
      expect(hours).toBeLessThan(8760);
    }
  });
  it('says how much one point on the rate takes off a long contract and a short one', () => {
    const flat = (years: number, rate: number) => present(Array.from({ length: years }, () => 1), rate / 100);
    for (const t of drawn(power, 'recall')) {
      const [from, to, years] = numbers(t.prompt), lost = (n: number) => Math.round((1 - flat(n, to) / flat(n, from)) * 100);
      expect(to).toBe(from + 1);
      expect(numbers(t.points[3].text)).toEqual([years, lost(years), lost(5)]);
      expect(numbers(t.solution.answer)).toEqual([years, lost(years), from, to, lost(5)]);
      expect(lost(years)).toBeGreaterThanOrEqual(2 * lost(5)); // “the solar farm is hurt the most”
    }
  });
  it('has a follow-up whose loan is right', () => {
    const loan = present(Array.from({ length: 15 }, () => 6.5 / 1.3), 0.06);
    expect(numbers(next(power, /pays for a solar farm/)[0].answer)).toEqual([6.5, 1.3, 5, 6, Math.round(loan)]);
    expect(loan / 6.5).toBeGreaterThan(7); expect(loan / 6.5).toBeLessThan(8); // “more than seven times the yearly cash”
  });
});

describe('all four', () => {
  it('hold up when somebody types a number between two stops of a dial', () => {
    const rng = new Rng(7);
    for (const l of [decline, midstream, finance, power]) for (const p of plays(l)) for (let i = 0; i < 300; i++) {
      const v = Object.fromEntries(p.dials.map((d) => [d.id, +(d.min + rng.next() * (d.max - d.min)).toFixed(4)])), r = p.work(v), at = `${l.id} at ${JSON.stringify(v)}`;
      for (const o of r.out) expect(Number.isFinite(o.value), `${o.label}, ${at}`).toBe(true);
      expect(text(r.say!), at).not.toMatch(/NaN|undefined|null|Infinity|\.\d{3}/);
      expect(typeof p.goal!.done(v)).toBe('boolean');
    }
    expect(plays(decline)[0].work({ years: 3.6 })).toEqual(plays(decline)[0].work({ years: 4 }));
  });
});
