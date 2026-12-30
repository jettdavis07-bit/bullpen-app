/** What the first five lessons on oil and gas say, worked out by hand and compared with what their dials show. */
import { describe, expect, it } from 'vitest';
import type { Block, Draft } from '~/core/exercise';
import { fmt, type Unit } from '~/core/fmt';
import type { Lesson, Play } from '~/core/lesson';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { lesson as nav } from '~/content/lessons/energy/nav';
import { lesson as price } from '~/content/lessons/energy/price';
import { lesson as metrics } from '~/content/lessons/energy/metrics';
import { lesson as reserves } from '~/content/lessons/energy/reserves';
import { lesson as basics } from '~/content/lessons/energy/basics';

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
  if (say) expect(text(r.say ?? '')).toMatch(say);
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
const amounts = (s: string | undefined): string[] => text(s ?? '').match(/-?\$\d{1,3}(?:,\d{3})*(?:\.\d+)?(?:m|bn)?|\d[\d,]*(?:\.\d+)?(?:%|x)/g) ?? [];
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
/** The rows of the table a question shows. */
const rows = (t: Draft): (string | number)[][] => { const b = t.show?.find((x): x is Extract<Block, { type: 'table' }> => x.type === 'table'); if (!b) throw new Error('The table is gone.'); return b.rows; };
/** Everything a lesson says after its goals, joined, for the claims made there. */
const after = (p: Play): string => text(p.goal!.after!);

describe('nav: an oil field that runs out', () => {
  const [longer, share] = plays(nav);
  /** Worked out year by year, without the engine: $100m that falls 15% a year, at 10%. */
  const cash = (y: number) => 100 * 0.85 ** (y - 1), counted = (n: number) => Array.from({ length: n }, (_, i) => cash(i + 1) / 1.1 ** (i + 1)).reduce((a, b) => a + b, 0), ending = (n: number) => (cash(n) * 1.02) / 0.08 / 1.1 ** n;
  it('is worth $400m to the last barrel, and $703m with five years and a terminal value', () => {
    // 100 / 1.1 + 85 / 1.21 + 72.25 / 1.331 + ... = 289.8, and 52.2 * 1.02 / 0.08 / 1.61051 = 413.3
    shows(longer, {}, [52.200625, 289.797564, 413.259135, 703.056699], /In year 5 the wells bring in \$52m.*adds \$413m\.$/);
    shows(longer, { years: 10 }, [23.161695, 369.638558, 113.855408, 483.493966], /come down by \$220m|come down by \$219m/);
    shows(longer, { years: 20 }, [4.559945, 397.695457, 8.642036, 406.337493]);
    shows(longer, { years: 30 }, [0.897736, 399.825077, 0.655962, 400.481039]);
    expect(counted(200)).toBeCloseTo(400, 6);
    expect(meets(longer, 'years')).toEqual([20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
    expect(after(longer)).toMatch(/takes 20 years.*close to \$400m.*extra \$303m/);
    everywhere(longer, ({ years: n }, r) => {
      expect(r.out.map((o) => o.value)).toEqual([cash(n), counted(n), ending(n), counted(n) + ending(n)].map((x) => expect.closeTo(x, 6)));
      if (n > 5) expect(numbers(r.say!.split('come down by')[1])[0]).toBe(703 - Math.round(counted(n) + ending(n))); // what a reader gets from the two totals on the page
      const c = r.chart!; if (c.kind !== 'line') throw new Error('The chart is gone.');
      expect(c.series[0].values[29]).toBeCloseTo(cash(30), 9);
      expect(c.series[1].values[29]).toBeCloseTo(cash(n) * 1.02 ** (30 - n), 9);
    });
    saysWhatItShows(longer, ({ years: n }) => [`$${703 - Math.round(counted(n) + ending(n))}m`]);
  });
  it('is worth $8 a share when half of the undrilled wells count', () => {
    // 200 / 1.1 + 200 / 1.21 = 347.1 at 50 a year, and 40 * 6.144567 = 245.8 at 10 a year. A share is (400 + that - 200) / 40.
    shows(share, {}, [400, 347.107438, -200, 13.677686], /takes 2 years.*\$53m off the \$400m\. You count all/);
    shows(share, { pace: 10 }, [400, 245.782684, -200, 11.144567], /takes 10 years.*\$154m off/);
    shows(share, { pace: 10, part: 0.5 }, [400, 122.891342, -200, 8.072284], /count 50% of what is left/);
    shows(share, { pace: 30 }, [400, 325.742777, -200, 13.143569], /takes 4 years/); // 30, 30, 30 and 10
    expect(meets(share, 'part', { pace: 10 })).toEqual([0.5]);
    everywhere(share, (v, r) => {
      if (share.goal!.done(v)) expect(v).toEqual({ pace: 10, part: 0.5 });
      let left = 100, now = 0; for (let y = 1; left > 0; y++) { const drilled = Math.min(v.pace, left); now += (drilled * 4) / 1.1 ** y; left -= drilled; }
      expect(r.out.map((o) => o.value)).toEqual([400, now * v.part, -200, (400 + now * v.part - 200) / 40].map((x) => expect.closeTo(x, 6)));
    });
    expect(after(share)).toMatch(/\$400m into \$246m.*about half.*worth \$5, so buyers pay about \$3/);
    saysWhatItShows(share, ({ pace }) => { const y = Math.ceil(100 / pace); let left = 100, now = 0; for (let i = 1; i <= y; i++) { const w = Math.min(pace, left); now += (w * 4) / 1.1 ** i; left -= w; } return ['$400m', `$${Math.round(400 - now)}m`]; });
  });
  it('sends back the one line that forgets to wait', () => {
    for (const t of drawn(nav, 'choice').filter((x) => /classmate/.test(x.prompt))) {
      const pace = numbers(t.prompt)[0], line = rows(t)[1], [wells, each] = numbers(String(line[0])), [total] = numbers(String(line[1])), years = wells / pace;
      expect(total).toBe(wells * each);
      expect(numbers(t.options.find((o) => o.correct)!.why!)).toEqual([pace, years]);
      let now = 0; for (let y = 1; y <= years; y++) now += (pace * each) / 1.1 ** y;
      expect(numbers(t.solution.steps[1].math!).at(-1)).toBe(Math.round(now));
      expect(now).toBeLessThan(0.7 * total); // the answer says that it is much less
    }
  });
  it('doubles a move in oil: 10% more on $50 is 20% more on a margin of $25', () => {
    const f = drawn(nav, 'recall')[0].follow!.find((x) => /goes up 10%/.test(x.ask))!;
    expect(numbers(f.answer)).toEqual([50, 25, 10, 55, 25, 30, 20]);
    expect((55 - 25) / (50 - 25) - 1).toBeCloseTo(0.2, 9);
  });
});

describe('basics: four companies and one fall in the oil price', () => {
  const [months, refinery] = plays(basics);
  it('hits the producer on the first day and the drilling company in month six', () => {
    // The producer: 1m barrels at $70 or $56 less $40. The pipeline: 10m at $4 less $10m. The refinery: 2m times the gap less $6. The rigs: 100 * (25,000 - 15,000) * 30.
    shows(months, {}, [30, 30, 30, 30], /Oil is at \$70, and each of them makes \$30m/);
    shows(months, { month: 1 }, [16, 30, 40, 30], /gets \$14 less for each barrel/); // a gap of $26
    shows(months, { month: 4 }, [16, 30, 30, 24.3], /90 rigs are at work, at \$24,000 a day/); // 90 * 9,000 * 30
    shows(months, { month: 5 }, [16, 30, 30, 16.8]); // 80 * 7,000 * 30
    shows(months, { month: 6 }, [16, 30, 30, 12.6]); // 70 * 6,000 * 30
    shows(months, { month: 9 }, [16, 30, 30, 9], /60 rigs are at work, at \$20,000 a day\. Running one still costs \$15,000/);
    shows(months, { month: 12 }, [15.52, 28.8, 30, 9], /3% less oil/); // 0.97 * 16, and 9.7 * 4 - 10
    shows(months, { month: 18 }, [14.56, 26.4, 30, 9], /9% less oil/);
    expect(meets(months, 'month')).toEqual([6]);
    const falls = months.work({ month: 12 }).out.map((o) => 1 - o.value / 30); // the answer to the guess: the drilling company is down the most
    expect(Math.max(...falls)).toBe(falls[3]); expect(falls[3]).toBeCloseTo(0.7, 9); expect(falls[0]).toBeGreaterThan(0.45); expect(falls[0]).toBeLessThan(0.5);
    expect(after(months)).toMatch(/six months.*almost half.*nothing for three months.*70% less/);
  });
  it('says at every month what is true at that month', () => {
    let before = months.work({ month: 0 }).out.map((o) => o.value);
    everywhere(months, ({ month }, r) => {
      const now = r.out.map((o) => o.value), strong = r.out.findIndex((o) => o.strong);
      if (/fuel has not come down as far yet/.test(r.say!)) expect(now[2]).toBeGreaterThan(30); // so the refinery earns more than it did
      if (/Rig contracts run out/.test(r.say!)) expect(now[3]).toBeLessThan(before[3]);
      if (/feels it too/.test(r.say!)) expect(now[1]).toBeLessThan(before[1]); else expect(now[1]).toBe(30);
      const gap = [21, 26, 24, 22][month] ?? 21, rigs = month < 4 ? 100 : [90, 80, 70][month - 4] ?? 60, rate = month < 4 ? 25 : [24, 22, 21][month - 4] ?? 20, less = Math.max(0, month - 9) / 100;
      expect(now).toEqual([(1 - less) * ((month ? 56 : 70) - 40), 10 * (1 - less) * 4 - 10, 2 * (gap - 6), (rigs * (rate - 15) * 30) / 1000].map((x) => expect.closeTo(x, 9)));
      expect(strong).toBe(month === 0 ? -1 : month <= 3 ? 0 : month <= 9 ? 3 : 1);
      expect(now[3] < now[0]).toBe(month >= 6);
      before = now;
    });
    saysWhatItShows(months, ({ month }) => ['$70', '$14', '$15,000', '$24,000', '$22,000', '$21,000', '$20,000', `${month - 9}%`]);
  });
  it('lives on the gap: $21 to begin with, and less than nothing with crude at $50', () => {
    // 2 * 42 * 2.00 + 42 * 2.50 = 273, less 3 * 70 = 210, over 3 = 21, less 6 = 15
    shows(refinery, {}, [273, 210, 21, 15], /sells for \$273, and the crude for it cost \$210.*keeps \$15 on a barrel/);
    shows(refinery, { crude: 50 }, [273, 150, 41, 35]);
    shows(refinery, { crude: 50, gasoline: 1.3, diesel: 1.3 }, [163.8, 150, 4.6, -1.4], /loses \$1\.40 on a barrel/);
    shows(refinery, { crude: 100 }, [273, 300, -9, -15], /loses \$15/);
    everywhere(refinery, ({ crude, gasoline, diesel }, r) => {
      const left = (42 * (2 * gasoline + diesel) - 3 * crude) / 3 - 6;
      expect(r.out[3].value).toBeCloseTo(left, 9);
      expect(refinery.goal!.done({ crude, gasoline, diesel })).toBe(crude <= 50 && left < -1e-9);
      expect(/loses/.test(r.say!)).toBe(left < -0.005); expect(/keeps/.test(r.say!)).toBe(left > 0.005);
    });
    saysWhatItShows(refinery);
  });
  it('works out a producer’s fall for every pair of prices', () => {
    for (const t of drawn(basics, 'recall')) {
      const [percent, from, to] = numbers(t.prompt), said = numbers(t.points[0].text), cost = said[1];
      expect(to).toBeCloseTo(from * (1 - percent / 100), 9);
      expect(said).toEqual([percent, cost, from - cost, to - cost, expect.closeTo((1 - (to - cost) / (from - cost)) * 100, 6)]);
      expect(said[4]).toBeGreaterThan(percent); // the point says by more than 20%
      expect(numbers(t.solution.answer).slice(1)).toEqual([cost, from - cost, to - cost, said[4]]);
      expect(cost).not.toBe(from - cost); // "spends $40 and kept $40" reads like a slip
    }
    const f = drawn(basics, 'recall')[0].follow!;
    expect(numbers(f[0].answer)).toEqual([70, 3, 6 * 3, 70]);
    expect(numbers(f[1].ask + f[1].answer)).toEqual([100, 25, 100 - 25]);
  });
});

describe('reserves: barrels that leave the report when oil falls', () => {
  const [oil, two] = plays(reserves);
  /** The wells that flow today: 15.7m barrels in the first year and a fifth less each year, until a year no longer pays for its $30m of fixed costs. A barrel leaves 72% of the price less $14. */
  const flowing = (p: number) => { let v = 15.7, sum = 0, years = 0; while (v * (0.72 * p - 14) > 30) { sum += v; v *= 0.8; years++; } return { sum, years }; };
  /** The others count if their barrels bring in more than the wells cost: 72% of the price less $12, for 25m, 20m and 15m barrels. */
  const pays = (barrels: number, cost: number, p: number) => (barrels * (0.72 * p - 12) > cost ? barrels : 0);
  it('counts 100 million at $70 and 65 million at $35', () => {
    shows(oil, {}, [75.05, 25, 100.05, 20, 15], /At \$70, all of these barrels/, 1);
    shows(oil, { oil: 55 }, [73.1, 25, 98.1, 20, 0], /^The possible barrels/, 0); // 15 * 27.6 = 414, and the wells cost 440
    shows(oil, { oil: 50 }, [71.8, 25, 96.8, 0, 0], /^The probable and the possible barrels/, 0); // 20 * 24 = 480 against 500
    shows(oil, { oil: 45 }, [71.8, 25, 96.8, 0, 0], undefined, 0); // 25 * 20.4 = 510 against 430
    shows(oil, { oil: 40 }, [70.1, 0, 70.1, 0, 0], /would bring in \$420m and cost \$430m\. All 25 million/, 1); // 25 * 16.8
    shows(oil, { oil: 35 }, [65.3, 0, 65.3, 0, 0], /bring in \$330m/, 1);
    everywhere(oil, ({ oil: p }, r) => expect(r.out.map((o) => o.value)).toEqual([flowing(p).sum, pays(25, 430, p), flowing(p).sum + pays(25, 430, p), pays(20, 500, p), pays(15, 440, p)].map((x) => expect.closeTo(x, 1))));
    saysWhatItShows(oil, ({ oil: p }) => [`$${Math.round(25 * (0.72 * p - 12))}m`, '$430m']);
  });
  it('loses the undrilled wells at $40, and the end of the others', () => {
    expect(meets(oil, 'oil')).toEqual([40]);
    expect(stops(oil, 'oil').filter((p) => oil.work({ oil: p }).out[1].value === 0)).toEqual([30, 35, 40]); // so $40 is the highest
    expect([70, 40, 35].map((p) => flowing(p).years)).toEqual([14, 10, 8]);
    expect(after(oil)).toMatch(/bring in \$420m.*cost \$430m.*last 4 years/);
    const guess = drawn(reserves, 'choice')[0], first = reserves.steps[0];
    expect(reserves.title).toContain('35 million');
    expect(first.type === 'text' ? numbers(first.text) : []).toEqual([100, 65]);
    expect(guess.solution.steps.flatMap((s) => numbers(s.say))).toEqual([25, 35, 10, 8, 14]);
  });
  it('halves an undrilled well when it costs $1.5m more', () => {
    // (12 - 9) / 1.331 = 2.254, and (12 - 10.5) / 1.331 = 1.127
    shows(two, {}, [12, 3, 2.253944], /worth 19% of the PDP/);
    shows(two, { cost: 10.5 }, [12, 1.5, 1.126972], /worth 9% of the PDP/);
    shows(two, { years: 0 }, [12, 3, 3], /worth 25% of the PDP/);
    shows(two, { cost: 12 }, [12, 0, 0], /exactly what it brings in/);
    shows(two, { cost: 13 }, [12, 0, 0], /cost \$1m more than it brings in/);
    everywhere(two, ({ years, cost }, r) => { const first = Math.max(0, 12 - cost); expect(r.out.map((o) => o.value)).toEqual([12, first, first / 1.1 ** years].map((x) => expect.closeTo(x, 9))); });
    expect(meets(two, 'cost')).toEqual([10.5, 11, 11.5, 12, 12.5, 13]);
    expect(meets(two, 'cost', { years: 5 })).toEqual([]);
    expect(after(two)).toMatch(/^\$10\.5m is enough\. The well costs 17% more, and half/);
    const waits = stops(two, 'years').map((years) => two.work({ ...start(two), years }).out[2].value);
    waits.slice(1).forEach((v, i) => expect(v).toBeLessThan(waits[i])); // a longer wait takes value away
    expect(waits.at(-1)! / 2.253944).toBeGreaterThan(0.5); // and never half of it, so the page must not say that it does
    expect(after(two)).toMatch(/longer wait or a lower oil price takes value away too/);
    saysWhatItShows(two, ({ years, cost }) => [`${Math.round((Math.max(0, 12 - cost) / 12 / 1.1 ** years) * 100)}%`, `$${cost - 12}m`]);
  });
  it('pays all of what flows, 80%, 60% and 20%', () => {
    expect(drawn(reserves, 'order')[0].solution.steps.map((s) => numbers(s.say))).toEqual([[], [80], [60], [20], []]);
    for (const t of drawn(reserves, 'recall')) {
      const f = t.show!.find((b): b is Extract<Block, { type: 'facts' }> => b.type === 'facts')!, [pdp, pud, probable] = f.items.map((i) => Number(i.value)), counted = pdp + 0.6 * pud + 0.2 * probable;
      expect(numbers(t.solution.answer)).toEqual([90, 50, pdp, 60, 0.6 * pud, 20, 0.2 * probable, counted, pdp + pud + probable].map((x) => expect.closeTo(x, 6)));
      expect(numbers(t.points[3].text)).toEqual([expect.closeTo(counted, 6), pdp + pud + probable]);
    }
  });
});

describe('metrics: failed wells, and a price for a barrel a day', () => {
  const [same, barrel] = plays(metrics);
  it('shows one EBITDAX for the twins, whatever the search found', () => {
    // $1,000m less $380m is $620m. Each failed well takes $10m off the EBITDA of one company, and off the cash of both.
    shows(same, {}, [560, 620, 620, 560], /At 4x EBITDA.*successful efforts looks \$240m cheaper/);
    shows(same, { failed: 0 }, [620, 620, 620, 620], /Nothing failed/);
    shows(same, { failed: 10 }, [520, 620, 620, 520], /looks \$400m cheaper/);
    everywhere(same, ({ failed: k }, r) => expect(r.out.map((o) => o.value)).toEqual([620 - 10 * k, 620, 620, 620 - 10 * k].map((v) => expect.closeTo(v, 6))));
    expect(meets(same, 'failed')).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(after(same)).toMatch(/^Ten failed wells.*puts the \$100m back, so at 4x both of them cost \$2,480m/); // 4 * 620
    saysWhatItShows(same, ({ failed: k }) => ['4x', `$${40 * k}m`]);
    expect(drawn(metrics, 'choice')[0].solution.steps.map((s) => numbers(s.math!).at(-1))).toEqual([560, 620]);
  });
  it('sorts what EBITDAX has paid for', () => {
    const cards = drawn(metrics, 'sort')[0].cards;
    expect(cards.filter((c) => c.bin === 'in').map((c) => c.text)).toEqual([expect.stringMatching(/crew/), expect.stringMatching(/tax on the oil/), expect.stringMatching(/head office/)]);
    expect(cards.filter((c) => c.bin === 'out').map((c) => c.text)).toEqual([expect.stringMatching(/found nothing/), expect.stringMatching(/Interest/), expect.stringMatching(/New wells/)]);
  });
  it('values the wells behind $40,000 a flowing barrel at $146m or $1,460m', () => {
    // 20,000 a day for 365 days is 7.3m boe. The cash falls every year, so divide it by 10% plus the decline.
    shows(barrel, {}, [800, 19, 138.7, 5.767844, 308.222222], /cover \$308m\. The other \$492m is for land/);
    shows(barrel, { oil: 1, fall: 0.1 }, [800, 40, 292, 2.739726, 1460], /land comes with them for nothing/);
    shows(barrel, { oil: 0, fall: 0.4 }, [800, 10, 73, 10.958904, 146], /cover \$146m\. The other \$654m/);
    shows(barrel, { oil: 0.8, fall: 0.2 }, [800, 34, 248.2, 3.223207, 827.333333], /for nothing/);
    expect([meets(barrel, 'oil'), meets(barrel, 'fall')]).toEqual([[], []]); // one dial is not enough
    everywhere(barrel, (v, r) => { const worth = (7.3 * (10 + 30 * v.oil)) / (0.1 + v.fall); expect(r.out[4].value).toBeCloseTo(worth, 6); expect(barrel.goal!.done(v)).toBe(worth >= 800); expect(/for nothing/.test(r.say!)).toBe(worth >= 800); });
    expect(numbers(after(barrel))).toEqual([20000, 800, 146, 1460, 50000, 25000]);
    saysWhatItShows(barrel, (v) => [`$${800 - numbers(written(barrel.work(v).out[4].value, 'usdm', 0)[0])[0]}m`]); // what a reader gets from the two totals on the page
  });
  it('says the multiples it can work out, and what each one misses', () => {
    for (const t of drawn(metrics, 'recall')) {
      const f = t.show!.find((b): b is Extract<Block, { type: 'facts' }> => b.type === 'facts')!, [equity, debt, earns, makes] = f.items.map((i) => Number(i.value)), ev = equity + debt, margin = (earns * 1e6) / (makes * 365);
      expect(numbers(t.solution.answer)).toEqual([ev, expect.closeTo(ev / earns, 6), expect.closeTo((ev * 1e6) / makes, 6)]);
      expect(margin).toBeGreaterThan(20); expect(margin).toBeLessThan(40); // what a boe can earn when oil is at $70
      const [kept, statements, wells] = t.follow!.map((x) => numbers(String(x.answer)));
      expect(kept).toEqual([68, 17, 5, 2.55, 9, 3, 36.45]);
      expect(68 - 0.25 * 68 - 0.05 * 0.75 * 68 - 9 - 3).toBeCloseTo(36.45, 9);
      expect(statements).toEqual([100, 5, 95, 25, 71]); // 10m barrels at $10 less, and 95 * 0.75 = 71.25
      expect(wells).toEqual([10]);
    }
  });
});

describe('price: a swap at $70, and a year at $90', () => {
  const [others, range] = plays(price);
  it('leaves $350m with the swap in every year, and too little without it below $55', () => {
    // 10m barrels that cost $35 each to run, and $200m of bills: the company on its own needs 35 + 20.
    shows(others, {}, [-200, 350, 550, 200], /pays the bank \$200m\. Both of them can pay/);
    shows(others, { oil: 70 }, [0, 350, 350, 200], /nobody pays anybody/);
    shows(others, { oil: 55 }, [150, 350, 200, 200], /The bank pays \$150m\. The company without a swap can still pay/);
    shows(others, { oil: 50 }, [200, 350, 150, 200], /The bank pays \$200m\. The company without a swap is \$50m short/);
    shows(others, { oil: 30 }, [400, 350, -50, 200], /is \$250m short/);
    everywhere(others, ({ oil: p }, r) => {
      expect(r.out.map((o) => o.value)).toEqual([10 * (70 - p), 350, 10 * (p - 35), 200].map((v) => expect.closeTo(v, 6)));
      expect(/short of its bills/.test(r.say!)).toBe(10 * (p - 35) < 200);
    });
    expect(meets(others, 'oil')).toEqual([30, 35, 40, 45, 50]);
    expect(numbers(after(others))).toEqual([55, 350, 90, 200, 50, 200]);
    saysWhatItShows(others, ({ oil: p }) => [`$${Math.abs(10 * (70 - p))}m`, `$${200 - 10 * (p - 35)}m`]);
    expect(drawn(price, 'choice').find((t) => /refinery/.test(t.prompt))!.solution.steps.map((s) => numbers(s.math!))).toEqual([[90, 20, 70], [50, 20, 70]]);
  });
  it('needs a floor of $55 and no more', () => {
    const offers: [number, number, number, number][] = [[70, 70, 350, 350], [65, 75, 300, 400], [60, 80, 250, 450], [55, 85, 200, 500], [50, 95, 150, 550], [45, 105, 100, 550], [40, 115, 50, 550]]; // floor, cap, and the cash at $40 and at $90
    for (const [floor, cap, low, high] of offers) shows(range, { floor }, [cap, low, high, 200], floor === 70 ? /this is the swap/ : low >= 200 ? new RegExp(`between \\$${floor} and \\$${cap} for each barrel\\. That pays the bills`) : new RegExp(`\\$${200 - low}m short`));
    expect(stops(range, 'floor')).toEqual(offers.map((o) => o[0]).reverse());
    const enough = offers.filter((o) => o[2] >= 200);
    expect(meets(range, 'floor')).toEqual([enough.reduce((a, b) => (b[3] > a[3] ? b : a))[0]]); // the best of those that pay the bills
    expect(numbers(after(range))).toEqual([55, 35, 20, 90, 500, 350]);
    const line = (floor: number) => { const c = range.work({ floor }).chart!; if (c.kind !== 'line') throw new Error('The chart is gone.'); return (x: number) => c.series[1].values[c.x.indexOf(x)]; };
    expect([40, 55, 70, 85, 90, 120].map(line(55))).toEqual([55, 55, 70, 85, 85, 85]);
    for (const [floor, cap] of offers) expect([30, floor, cap, 120].map(line(floor))).toEqual([floor, floor, cap, cap]); // it bends exactly at the floor and at the cap
    saysWhatItShows(range, ({ floor }) => ['$40', `$${200 - 10 * (floor - 35)}m`]);
  });
  it('picks the swap only when the floor would not pay the bills', () => {
    const seen = new Set<boolean>();
    for (const t of drawn(price, 'recall')) {
      const f = t.show!.find((b): b is Extract<Block, { type: 'facts' }> => b.type === 'facts')!, [swap, floor, cap, needs] = f.items.map((i) => Number(i.value)), short = needs > floor;
      seen.add(short);
      expect(floor).toBeLessThan(swap); expect(cap).toBeGreaterThan(swap); expect(needs).toBeLessThan(swap);
      expect(/I’d take the swap/.test(t.solution.answer)).toBe(short);
      expect(/So take the swap/.test(t.points[3].text)).toBe(short);
      const view = String(t.follow![0].answer), [now, later] = numbers(view); // the step before says that a strip like this means scarce oil, so the tanks have to agree
      expect(/emptying for months, so I’d go higher/.test(view)).toBe(now > later);
      expect(numbers(t.solution.answer)).toEqual(short ? [swap, floor, cap, cap, needs, floor, needs - floor] : [swap, floor, cap, cap, needs, floor, cap]);
    }
    expect(seen.size).toBe(2);
  });
});
