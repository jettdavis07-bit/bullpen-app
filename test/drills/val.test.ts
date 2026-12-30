/**
 * Valuation drills, with every answer worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables, the chart and the given cells. The answer is then worked out here with plain arithmetic.
 * - Every sum in a worked answer has to be true as printed.
 * - For sorting and matching there is a key written by hand.
 * - `HAND` holds questions worked out on paper, at least one for every drill. If a draw changes, print the question again (node scripts/read.mjs drill val.comps/table --seed 1) and work it out again.
 */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build, type Drill, type Exercise, type Level } from '~/core/exercise';
import { arithmetic } from '~/core/parse';
import { text } from '~/core/rich';
import { gaveUp } from '~/drills/acct/_kit';
import { drills as comps } from '~/drills/val/comps';
import { drills as twelveMonths } from '~/drills/val/ltm';
import { drills as methods } from '~/drills/val/methods';
import { drills as multiples } from '~/drills/val/multiples';
import { drills as precedents } from '~/drills/val/precedents';
import { drills as sectors } from '~/drills/val/sectors';

const all: Drill[] = [...comps, ...methods, ...precedents, ...multiples, ...twelveMonths, ...sectors];
const seeds = (count: number): number[] => Array.from({ length: count }, (_, i) => i * 104_729 + 7);
const get = (id: string): Drill => { const d = all.find((x) => x.id === `val.${id}`); if (!d) throw new Error(`no drill ${id}`); return d; };
const cases = (id: string, level: Level, count = 40): Exercise[] => seeds(count).map((s) => build(get(id), s, level));
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
const mid = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// ------------------------------------------------------------------------------------------------ reading what is on the page

const NUMBER = /-?\$?\d[\d,]*(?:\.\d+)?(?:\s?(?:bn|m|k|billion|million|thousand|x|%|bps)(?![a-z]))?/gi;
const SCALE: Record<string, number> = { bn: 1e9, billion: 1e9, m: 1e6, million: 1e6, k: 1e3, thousand: 1e3, x: 1, '%': 0.01, bps: 0.0001 };
/** In dollars, or in units. */
function read(s: string): number {
  const m = /^(-?)\$?([\d,]*\.?\d*)\s?([a-z%]*)$/i.exec(s.trim());
  if (!m || !m[2]) return NaN;
  return (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, '')) * (SCALE[m[3].toLowerCase()] ?? (m[3] ? NaN : 1));
}
/** In millions when it is printed in millions or billions, and as it is otherwise. */
const amount = (s: string): number => (/\d\s?(m|bn|million|billion)$/i.test(s.trim()) ? read(s) / 1e6 : read(s));
const numbers = (s: string): number[] => (s.match(NUMBER) ?? []).map(amount);
const pick = (s: string, re: RegExp): number[] => { const m = re.exec(s); if (!m) throw new Error(`cannot read "${s}" with ${re}`); return m.slice(1).map(amount); };
const half = (s: string): number => { const one = (s.match(NUMBER) ?? [''])[0], places = /\.(\d+)/.exec(one)?.[1].length ?? 0; return 0.5 * 10 ** -places * Math.abs(read(one.replace(/[\d,.]+/, '1'))); };
const worked = (side: string): number | null => arithmetic(side.replace(NUMBER, (x) => String(read(x))));
let skipped = 0, tried = 0;
/** What is wrong with a printed sum. Lines with words in them are left alone, and counted. */
function untrue(math: string): string | null {
  for (const one of math.split(/,\s(?=.*=)/)) {
    const sides = one.split(/\s=\s/), got = sides.map(worked);
    if (sides.length < 2) continue;
    tried++;
    if (got.some((v) => v == null)) { skipped++; continue; }
    for (let i = 1; i < got.length; i++) { const a = got[i - 1] as number, b = got[i] as number, give = (sides[i].match(NUMBER) ?? []).length > 1 ? 0 : half(sides[i]) * 1.02; if (Math.abs(a - b) > give + 0.004 * Math.abs(b) + 1e-9) return `"${one}" comes to ${a}`; }
  }
  return null;
}
/** The answers a task asks for, in order, in its own units. */
const asked = (t: Exercise): number[] => (t.kind === 'number' ? t.fields.map((f) => f.answer) : t.kind === 'estimate' ? [t.answer] : t.kind === 'rapid' ? t.items.map((i) => i.answer) : t.kind === 'grid' ? t.rows.flatMap((r) => r.cells.flatMap((c) => (typeof c === 'object' && 'ask' in c ? [c.answer] : []))) : []);
const value = (x: number | string): number => (typeof x === 'number' ? x : numbers(x)[0]);
/** The first fact, or last cell of a table row, whose label fits. */
function fact(t: Exercise, re: RegExp): number {
  for (const b of t.show ?? []) {
    if (b.type === 'facts') { const f = b.items.find((i) => re.test(i.label)); if (f) return value(f.value); }
    if (b.type === 'table') { const r = b.rows.find((x) => re.test(String(x[0]))); if (r) return value(r[r.length - 1]); }
  }
  throw new Error(`no ${re} in ${JSON.stringify(t.show)?.slice(0, 600)}`);
}
const has = (t: Exercise, re: RegExp): boolean => (t.show ?? []).some((b) => (b.type === 'facts' && b.items.some((i) => re.test(i.label))) || (b.type === 'table' && b.rows.some((r) => re.test(String(r[0])))));
/** The rows of the first table above the question, as printed. */
const table = (t: Exercise): (number | string)[][] => { const b = t.show?.find((x) => x.type === 'table'); if (b?.type !== 'table') throw new Error('no table'); return b.rows; };
/** The numbers of a grid row by label, given and asked alike. */
function grid(t: Exercise, re: RegExp): number[] {
  if (t.kind !== 'grid') throw new Error('not a grid');
  const r = t.rows.find((x) => re.test(x.label));
  if (!r) throw new Error(`no line ${re} in ${t.rows.map((x) => x.label).join(' | ')}`);
  return r.cells.flatMap((c) => (typeof c === 'number' ? [c] : typeof c === 'string' ? (numbers(c).length ? [numbers(c)[0]] : []) : 'given' in c ? [c.given] : 'ask' in c ? [c.answer] : []));
}
/** The bars of a football field: label, low, high. */
const bars = (t: Exercise): { label: string; low: number; high: number }[] => { for (const b of t.show ?? []) if (b.type === 'chart' && b.chart.kind === 'football') return b.chart.rows; throw new Error('no football field'); };
const right = (t: Exercise): string => { if (t.kind !== 'choice') throw new Error('not a choice'); return text(t.options.filter((o) => o.correct).map((o) => o.text).join(' | ')); };
const near = (got: number, want: number, why: string): void => expect(Math.abs(got - want), `${why}: the drill says ${got}, worked out here as ${want}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(want)));
/** The same, for an answer read off the page, where it has been rounded. */
const shown = (got: string, want: number, why: string): void => expect(Math.abs(amount(got) - want), `${why}: printed ${got}, worked out here as ${want}`).toBeLessThanOrEqual(half(got) / (/\d\s?(m|bn)$/i.test(got) ? 1e6 : 1) * 1.02 + 1e-9);
const same = (id: string, level: Level, solve: (t: Exercise) => number[], count = 40): void => { for (const t of cases(id, level, count)) { const want = solve(t), got = asked(t); expect(got.length, t.prompt).toBe(want.length); want.forEach((w, i) => near(got[i], w, `${t.prompt} [${i}]`)); } };

// ------------------------------------------------------------------------------------------------ the same rules for every drill

/** Drills whose subject is small: a fixed list of cases. */
const SMALL: Record<string, number> = {};
describe('every drill', () => {
  for (const d of all) for (const level of d.levels) it(`${d.id} at level ${level}: worked sums are true, and forty in a row do not repeat`, () => {
    const bad = new Set<string>(), seen = new Set<string>();
    for (const t of cases(d.id.slice(4), level)) {
      for (const s of t.solution.steps) if (s.math) { const w = untrue(s.math); if (w) bad.add(w); }
      seen.add(JSON.stringify([t.prompt, t.show, t.kind === 'rapid' ? t.items : 0, t.kind === 'choice' ? t.options.map((o) => o.text).sort() : 0, t.kind === 'grid' ? t.rows : 0, t.kind === 'sort' ? t.cards.map((c) => c.text).sort() : 0, t.kind === 'order' ? t.items : 0, t.kind === 'match' ? t.pairs : 0]));
      expect(check(t, perfect(t)).right, t.prompt).toBe(true);
    }
    expect([...bad].slice(0, 5)).toEqual([]);
    expect(seen.size).toBeGreaterThanOrEqual(SMALL[`${d.id}:${level}`] ?? 25);
  });
  it('most worked sums can be read here', () => { expect(tried).toBeGreaterThan(400); expect(skipped / tried).toBeLessThan(0.1); });
  it('never runs out of tries for clean numbers', () => { const before = gaveUp.times; for (const d of all) for (const l of d.levels) for (const s of seeds(80)) build(d, s, l); expect(gaveUp.times - before).toBe(0); }, 120_000);
});

// ------------------------------------------------------------------------------------------------ worked out on paper

/** Skill/drill, level, seed, and the answers in the order they are asked. */
const HAND: [id: string, level: Level, seed: number, answers: number[]][] = [
  // $20 x 100m is 2,000, plus 420 is 2,420, over 220 is 11. $26 x 55m is 1,430, plus 460 is 1,890, over 210 is 9. The third is at 12.
  ['comps/table', 2, 1, [2000, 1430, 2420, 1890, 11, 9, 11]],
  // The first has 60 more cash than debt: 1,080 less 60 is 1,020, over 170. The second closed a site for 10: 780 plus 320 is 1,100, over 110. The third is at 12.
  ['comps/table', 3, 1, [1080, 780, 1020, 1100, 170, 110, 6, 10, 10]],
  ['comps/middle', 1, 1, [7.5, 600]], // 6, 7, 7.5, 8.5, 9.5, on 80
  ['comps/middle', 2, 1, [8.75, 11, 700]], // 6, 7, 8.5, 9, 9.5, 26 add up to 66, on 80
  ['comps/middle', 3, 1, [8.75, 11.5, 175, 230, 145, 200]], // 7, 8.5, 9, 10, 11, 12, 14, on 20, with 30 owed
  ['comps/to-price', 1, 1, [185, 285]], // 325 and 425, less 140
  ['comps/to-price', 2, 1, [38, 71]], // 660 and 990, less 300, plus 20, over 10m shares
  ['comps/to-price', 3, 1, [9.75, 13.5]], // 640 less 250 over 40m, and 540 over 40m
  ['comps/odd-one', 3, 1, [140, 10]], // 160 less 25 plus 5, and 1,280 plus 120 over that
  ['methods/read-field', 1, 1, [35, 40]], // 29 to 40, 35 to 48, 33 to 43
  ['methods/read-field', 1, 2, [50, 52]], // 44 to 52, 50 to 60, 47 to 59
  ['methods/read-field', 2, 1, [40.75, 10.75 / 30]], // 40 twice, 44 and 39 make 163, over 4, on a price of 30
  ['methods/read-field', 3, 1, [7 / 27, 12 / 27, 7]], // 34 to 39 on a price of 27, and 1,170 plus 300 over 210
  ['methods/build-field', 2, 1, [1710, 1980, 29, 35.75, 31.25, 40, 31.25, 35.75]], // 550 of net debt, 40m shares
  // Peers on 180 of next year: 1,980 and 2,250. Deals on 170: 2,040 and 2,550. Less 350, over 20m shares.
  ['methods/build-field', 3, 1, [1980, 2250, 81.5, 95, 2040, 2550, 84.5, 110, 80, 95, 84.5, 95]],
  ['methods/check-dcf', 1, 1, [13.5]], // 1,420 plus 200 over 120
  ['methods/check-dcf', 2, 1, [12, 22]], // 2,350 plus 650 over 250, and 1,750 less 650 over 50m
  ['methods/fund-price', 2, 1, [302, 622]], // 935 less 180 is 755, over 2.5, plus 320
  ['methods/fund-price', 3, 1, [1360, 60, 7 / 53]], // 2,100 less 340 is 1,760, over 2 is 880, plus 480. Less 160 over 20m is 60, on a price of 53
  ['precedents/paid', 1, 1, [0.2, 7.5]], // 24 on 20, and 600 plus 600 over 160
  ['precedents/paid', 2, 1, [6.5, 7.5, 180 / 1170]], // 720 plus 450 is 1,170, over 180. A quarter of 720 is 180 more
  ['precedents/paid', 3, 1, [0.35, 29 / 52, 9.8]], // 81 on 60, 81 on 52, and 2,430 plus 1,000 over 350
  ['precedents/to-value', 1, 1, [12.25, 367.5]], // 8.5, 12, 12.5, 13, on 30
  ['precedents/to-value', 2, 1, [38, 51, 3 / 35]], // 1,300 and 1,625, less 350, over 25m shares, on a price of 35
  ['precedents/to-value', 3, 1, [56.5, 66, 13.4]], // 2,875 less 50 over 50m. 32% on 50 is 66, and 3,300 plus 50 over 250
  ['precedents/savings', 2, 1, [12, 8]], // 1,200 over 100, and over 150
  ['precedents/savings', 3, 2, [11.5, 9.8, 35]], // 920 over 80. 980 over 100. 920 over 8 is 115, less 80
  ['multiples/earns', 1, 1, [800, 5]], // 64 over 8%, on 160
  ['multiples/earns', 2, 1, [0.16, 9]], // 4 over 25. 75 cents, less 16% of it, is 63 cents, over 7%
  ['multiples/rates', 1, 1, [1125, 750, 1 / 3]], // 45 over 4%, and over 6%
  ['multiples/rates', 2, 1, [0.4, 0.25]], // 3% becomes 5%, and 6% becomes 8%
  ['multiples/convert', 1, 1, [6.5, 0.4, 20, 10, 1.5, 0.5]],
  ['multiples/convert', 2, 1, [20, 1.2, 0.05, 12.5, 1.2, 27.5]],
  ['multiples/normal-year', 2, 1, [3.6, 6]], // the six add up to 1,080, so 180 a year, with a value of 1,080 and 300 this year
  ['multiples/normal-year', 3, 1, [200, 1700, 5]], // the margins add up to 60%, so 10% of 2,000, at 8.5x, against 340 this year
  ['ltm/build', 1, 1, [225]], // 200 plus 115, less 90
  ['ltm/build', 2, 1, [2175, 435, 1.2, 6]], // 1,970 + 1,565 - 1,360, and 400 + 305 - 270. 2,610 over each
  ['ltm/build', 3, 1, [300, 12]], // 270 + 105 - 115 is 260. July is inside July to June, so 40 goes back. 3,600 over 300
  ['ltm/year-end', 1, 1, [245]], // three quarters of 230 is 172.50, and a quarter of 290 is 72.50
  ['ltm/year-end', 2, 2, [15, 12.5]], // 4,500 over 300. A quarter of 300 is 75, three quarters of 380 is 285: 360
  ['ltm/year-end', 3, 1, [85, 240, 8, 10.5]], // 60 + 25, and 52.50 + 187.50. 680 over 85, and 2,520 over 240
  ['ltm/bought', 2, 1, [290, 10]], // nine twelfths of 72 is 54, on top of 236
  ['ltm/bought', 3, 1, [210, 10.5]], // 197, plus ten twelfths of 48, less half of 54
  ['ltm/next', 1, 1, [9.5, 7.5]], // 1,425 over 150, and over 190
  ['ltm/next', 2, 2, [270, 9.5]], // a third of 250 and two thirds of 280 is 810 over 3
  ['ltm/next', 3, 1, [910, 900, 260]], // 13 x 70, 10 x 90, and 13 x 90 is 1,170
  ['sectors/bank', 1, 1, [1.25, 1625]], // 10 over 8, on 1,300
  ['sectors/bank', 2, 1, [120, 0.08, 0.75]], // 515 - 195 + 165 - 285 - 40 is 160, less a quarter, on 1,500. 6 over 8
  ['sectors/bank', 3, 1, [0.85, 1.3, 78]], // 4,200 over 70m is 60 a share. 630 over 4,200 is 15%. 13 over 10
  ['sectors/building', 1, 1, [240]], // 24.50 less 6.50 is 18, over 7.5%
  ['sectors/building', 2, 1, [350, 280, 0.4]], // 28 over 8%, and over 10%. 70 lost on 175
  ['sectors/building', 3, 1, [21, 1.4, 20.3]], // 45.50 over 7% is 650, less 230, over 20m. 19 + 16 - 7 is 28
  ['sectors/parts', 2, 1, [300, 570, 700, 120, 1450, 22.5]], // 900 left after 550 of net debt, over 40m
  ['sectors/parts', 3, 1, [97.25, 10 / 97.25, 4.5]], // 450 + 1,955 + 425 - 135 - 750 is 1,945, over 20m. 10 x 20m is 200 less for the last, so 225 over 50
  ['sectors/rent', 2, 1, [12, 12.5, 12]], // 960 over 80. 1,375 over 110. 1,980 over 165
  ['sectors/rent', 3, 1, [10.1, 13.3]], // 1,380 plus 640, and plus 1,280, over 200
];
/** For choices: what the right one says. */
const PICKED: [id: string, level: Level, seed: number, says: RegExp][] = [
  ['comps/odd-one', 2, 1, /median of the other four, 8\.25x/], // 7, 8, 8.5, 9.5
  ['comps/odd-one', 2, 3, /normal year, at 8x/], // 960 over 120
  ['comps/odd-one', 2, 4, /before the offer, which gives 11\.5x/], // $36 x 30m plus 300 is 1,380, over 120
  ['comps/odd-one', 2, 5, /\$60m out, which gives 10\.5x/], // 1,207.5 over 115
  ['comps/odd-one', 2, 7, /\$55m back, which gives 7\.5x/], // 975 over 130
  ['comps/odd-one', 2, 8, /as a cost too, which gives 9x/], // 450 over 50
  ['methods/which', 2, 1, /^A DCF over 12 years/],
  ['methods/which', 2, 2, /^A multiple of revenue/],
  ['methods/check-dcf', 3, 1, /^Sales growth.*15% a year/], // 5% until now
  ['methods/check-dcf', 3, 7, /^WACC: 6\.5%/], // 9.5% for the peers
  ['sectors/measure', 2, 2, /it is at 20x$/], // 80 x 4 is 320, over 4 plus 12
  ['sectors/measure', 2, 3, /^\$2,640m/], // 160 x 12 is 1,920, and 120 x 6 is 720
  ['sectors/measure', 2, 5, /^Use price to book/],
  ['sectors/measure', 2, 10, /^The leases/], // 1,040 over 160 is 6.5x. With 400 it is 1,440, or 9x
];
describe('worked out on paper', () => {
  for (const [id, level, seed, answers] of HAND) it(`${id} ${level}, seed ${seed}`, () => { const got = asked(build(get(id), seed, level)); expect(got.length).toBe(answers.length); answers.forEach((a, i) => expect(got[i], `answer ${i + 1}`).toBeCloseTo(a, 6)); });
  for (const [id, level, seed, says] of PICKED) it(`${id} ${level}, seed ${seed}`, () => expect(right(build(get(id), seed, level))).toMatch(says));
});

// ------------------------------------------------------------------------------------------------ comparable companies

describe('comparable companies', () => {
  it('belongs: agrees with a key written by hand', () => {
    const KEY: [RegExp, 'in' | 'out'][] = [
      [/^Runs (climbing gyms|yoga studios|swim clubs)/, 'in'], [/^Makes treadmills/, 'out'], [/^Sells protein/, 'out'], [/^Runs hospitals/, 'out'], [/^Runs luxury hotels/, 'out'],
      [/^Distributes/, 'in'], [/^Makes faucets/, 'out'], [/^Runs home improvement/, 'out'], [/^Fixes pipes/, 'out'], [/^Sells software to plumbing/, 'out'],
      [/software .* by subscription$|vets pay for every month$/, 'in'], [/^Runs 300 dental/, 'out'], [/X-ray/, 'out'], [/billed by the hour/, 'out'], [/video games/, 'out'],
      [/^Makes (breakfast cereal|nuts|frozen pizza|chips)/, 'in'], [/chain of supermarkets/, 'out'], [/^Grows potatoes/, 'out'], [/cardboard/, 'out'], [/doughnut/, 'out'],
      [/^(Tests|Inspects)/, 'in'], [/^Makes elevators/, 'out'], [/^Builds office/, 'out'], [/^Paints/, 'out'], [/^Owns office/, 'out'],
      [/^Runs (animal emergency|dental offices in|eye care)/, 'in'], [/pet food|pet insurance|drug for dogs|pet toys/, 'out'], [/^Hauls/, 'in'], [/^Makes trucks/, 'out'], [/owns no trucks/, 'out'], [/^Leases ships/, 'out'],
    ];
    let seen = 0, keyed = 0;
    for (const level of [1, 2] as const) for (const t of cases('comps/belongs', level)) { if (t.kind !== 'sort') throw new Error(); for (const c of t.cards) { seen++; const k = KEY.find(([re]) => re.test(c.text)); if (k) { keyed++; expect(c.bin, c.text).toBe(k[1]); } } }
    expect(keyed / seen).toBeGreaterThan(0.85);
  });
  it('belongs, with real numbers: the ones left out are another business, another size or in trouble, and the card shows it', () => {
    for (const t of cases('comps/belongs', 3)) {
      if (t.kind !== 'sort') throw new Error();
      const own = pick(t.prompt, /It has (\$[\d.,]+(?:m|bn)) of revenue/)[0];
      expect(t.cards.filter((c) => c.bin === 'in').length).toBe(3);
      for (const c of t.cards) {
        const [revenue] = pick(c.text, /Revenue (\$[\d.,]+(?:m|bn))/), [debt] = pick(c.text, /debt (-?[\d.]+x)/), [margin] = pick(c.text, /EBITDA margin (-?[\d.]+%)/), off = Math.abs(margin - pick(t.prompt, /EBITDA margin of ([\d.]+%)/)[0]), apart = Math.max(revenue / own, own / revenue);
        if (c.bin === 'in') { expect(apart, c.text).toBeLessThan(6.05); expect(debt, c.text).toBeLessThan(3.56); expect(off, c.text).toBeLessThan(0.111); }
        else expect(apart >= 7.9 || debt >= 4.9 || (/runs a different business/.test(c.why ?? '') && off > 0.089), `${c.text}: ${c.why}`).toBe(true);
      }
    }
  });
  it('table: every column from the share price down', () => {
    for (const level of [2, 3] as const) for (const t of cases('comps/table', level)) {
      const price = grid(t, /^Share price/), shares = grid(t, /^Diluted/), debt = grid(t, /^Net debt/), e = grid(t, /^EBITDA, last/), ev = grid(t, /^Enterprise/), eq = grid(t, /^Equity/), m = grid(t, /^EV\/EBITDA/);
      const usual = e.map((x, i) => { if (level === 2) return x; const name = t.kind === 'grid' ? t.head[i + 1] : ''; return t.prompt.includes(`EBITDA of ${name}`) ? x + pick(t.prompt, /cost of (\$[\d.]+m)/)[0] : x; });
      price.forEach((p, i) => { near(eq[i], p * shares[i], t.prompt); near(ev[i], p * shares[i] + debt[i], t.prompt); near(m[i], (p * shares[i] + debt[i]) / usual[i], t.prompt); });
      if (level === 3) { grid(t, /normal year/).forEach((x, i) => near(x, usual[i], t.prompt)); const rich = t.kind === 'grid' ? t.head.slice(1).findIndex((n) => new RegExp(`${n}[\\w ]* has more cash`).test(t.prompt)) : -1; expect(debt[rich]).toBeLessThan(0); }
      expect(m.length).toBe(2); near(grid(t, /^Median/)[0], mid([...m, ...pick(t.prompt, /is done, at ([\d.]+x)\.$/)]), t.prompt);
    }
  });
  it('middle: the median, the average and the quartiles', () => {
    const xs = (t: Exercise) => (t.prompt.match(/[\d.]+x/g) ?? []).map(read), e = (t: Exercise) => pick(t.prompt, /(?:makes|has) (\$[\d.]+m) of EBITDA/)[0];
    same('comps/middle', 1, (t) => [mid(xs(t)), mid(xs(t)) * e(t)]);
    same('comps/middle', 2, (t) => { expect(xs(t).length).toBe(6); return [mid(xs(t)), sum(xs(t)) / 6, mid(xs(t)) * e(t)]; });
    same('comps/middle', 3, (t) => { const s = xs(t).sort((a, b) => a - b), owed = pick(t.prompt, /(\$[\d.]+m) of net debt/)[0]; expect(s.length).toBe(7); const ends = [(s[1] + s[2]) / 2, (s[4] + s[5]) / 2]; return [...ends, ...ends.map((m) => m * e(t)), ...ends.map((m) => m * e(t) - owed)]; });
  });
  it('to-price: from the peers to the shares', () => {
    const range = (t: Exercise) => pick(t.prompt, /([\d.]+x) to ([\d.]+x)/);
    same('comps/to-price', 1, (t) => { const [e] = pick(t.prompt, /makes (\$[\d.]+m)/), [d] = pick(t.prompt, /has (\$[\d.]+m) of net debt/); return range(t).map((m) => m * e - d); });
    same('comps/to-price', 2, (t) => range(t).map((m) => (m * fact(t, /^EBITDA/) - fact(t, /^Debt/) + fact(t, /^Cash/)) / fact(t, /^Diluted/)));
    same('comps/to-price', 3, (t) => { const [m, pe] = pick(t.prompt, /([\d.]+x) EBITDA and ([\d.]+x) earnings/); return [(m * fact(t, /^EBITDA/) - fact(t, /^Net debt/)) / fact(t, /^Diluted/), (pe * fact(t, /^Net income/)) / fact(t, /^Diluted/)]; }, 200); // 200 of them, because the engine’s own price for a P/E is 0 for about one draw in fifty
    // Raising the multiple lifts the shares by more than the business, as the worked answer says, whenever there is net debt.
    for (const t of cases('comps/to-price', 2)) { const [lo, hi] = asked(t), [a, b] = range(t); expect(hi / lo).toBeGreaterThan(b / a); }
  });
  it('odd-one: the multiple on the right option comes from the story', () => {
    const stories = new Set<string>();
    for (const t of cases('comps/odd-one', 2, 60)) {
      const name = /together, and (.+?) does not\./.exec(t.prompt)![1], rows = table(t), own = rows.find((r) => r[0] === name)!, others = rows.filter((r) => r !== own).map((r) => value(r[3])), [ev, e] = [value(own[1]), value(own[2])], says = right(t), say = (re: RegExp) => pick(t.prompt, re)[0], end = says.match(/-?[\d.]+x/g)!.pop()!;
      rows.forEach((r) => shown(String(r[3]), value(r[1]) / value(r[2]), t.prompt));
      expect(Math.max(...others) - Math.min(...others)).toBeLessThanOrEqual(3.01);
      if (/fire/.test(t.prompt)) { stories.add('fire'); shown(end, ev / say(/about (\$[\d.]+m) of EBITDA/), t.prompt); }
      else if (/offered/.test(t.prompt)) { stories.add('offer'); const p = say(/It was at (\$[\d.]+)/), n = say(/with ([\d.]+m) diluted/), d = say(/and (\$[\d.]+m) of net debt/); near(say(/offered (\$[\d.]+)/) * n + d, ev, t.prompt); shown(end, (p * n + d) / e, t.prompt); }
      else if (/lawsuit/.test(t.prompt)) { stories.add('charge'); shown(end, ev / (e + say(/cost of (\$[\d.]+m)/)), t.prompt); }
      else if (/building/.test(t.prompt)) { stories.add('gain'); shown(end, ev / (e - say(/includes (\$[\d.]+m)/)), t.prompt); }
      else if (/in stock/.test(t.prompt)) { stories.add('stock'); shown(end, ev / (e - say(/pays staff (\$[\d.]+m)/)), t.prompt); }
      else { stories.add('loss'); expect(e).toBeLessThan(0); shown(end, mid(others), t.prompt); }
    }
    expect(stories.size).toBe(6);
    // Level 3: go through the notes by what they are.
    same('comps/odd-one', 3, (t) => { const f = (re: RegExp) => (has(t, re) ? fact(t, re) : 0), e = fact(t, /^EBITDA as/) + f(/lawsuit/) + f(/^Storm/) - f(/^Gain/) - f(/^Stock pay/); return [e, (fact(t, /^Share price/) * fact(t, /^Diluted/) + fact(t, /^Net debt/)) / e]; });
  });
});

// ------------------------------------------------------------------------------------------------ valuation methods

describe('valuation methods', () => {
  it('which: agrees with a key written by hand', () => {
    const KEY: [RegExp, string][] = [
      [/1% of a listed grocer|plans to list|by noon/, 'Comparable companies'], [/were sold in the last|changed hands|were bought this spring/, 'Past deals'], [/toll road|wind farm|pipeline/, 'DCF'],
      [/needs 20% a year|still earns its return/, 'Buyout model, worked backward'], [/candy maker|selling cement/, 'Sum of the parts'], [/shipyard|bankrupt chain/, 'What the assets would sell for'],
    ];
    for (const t of cases('methods/which', 1)) { if (t.kind !== 'match') throw new Error(); expect(t.pairs.length).toBe(4); for (const p of t.pairs) { const k = KEY.filter(([re]) => re.test(p.left)); expect(k.length, p.left).toBe(1); expect(p.right).toBe(k[0][1]); } for (const e of t.extra ?? []) expect(t.pairs.map((p) => p.right)).not.toContain(e); }
    const RIGHT: [RegExp, RegExp][] = [[/software by subscription/, /multiple of revenue/], [/gold mine/, /^A DCF over \d+ years/], [/regional bank/, /^Price to book/], [/buy all of/, /buyers paid for whole companies/], [/funeral homes/, /^Each business on its own peers/], [/buyout fund/, /worked backward/], [/apartment buildings/, /divided by the cap rate/], [/department stores/, /quick sale/]];
    const met = new Set<number>();
    for (const t of cases('methods/which', 2, 80)) {
      const k = RIGHT.findIndex(([re]) => re.test(t.prompt)); met.add(k); expect(right(t), t.prompt).toMatch(RIGHT[k][1]);
      if (k === 1) expect(right(t)).toContain(`over ${/for (\d+) more years/.exec(t.prompt)![1]} years`);
    }
    expect(met.size).toBe(8);
  });
  const three = (t: Exercise) => bars(t).filter((b) => b.label !== 'Last 52 weeks'), agree = (t: Exercise) => { const b = three(t); expect(b.length).toBe(3); return [Math.max(...b.map((x) => x.low)), Math.min(...b.map((x) => x.high))]; };
  it('read-field: where the bars overlap, a weighted middle, and premiums', () => {
    same('methods/read-field', 1, agree);
    same('methods/read-field', 2, (t) => { const twice = /count the (peers|past deals|DCF) twice/.exec(t.prompt)![1].toLowerCase(), b = three(t), total = sum(b.map((x) => ((x.low + x.high) / 2) * (x.label.toLowerCase() === twice ? 2 : 1))) / 4, [today] = pick(t.prompt, /today’s (\$[\d.]+)/); return [total, total / today - 1]; });
    same('methods/read-field', 3, (t) => { const [lo, hi] = agree(t), [today] = pick(t.prompt, /shares are at (\$[\d.]+)/); return [lo / today - 1, hi / today - 1, (hi * fact(t, /^Diluted/) + fact(t, /^Net debt/)) / fact(t, /^EBITDA/)]; });
  });
  it('build-field: every method on its own EBITDA, down to a share', () => {
    for (const level of [2, 3] as const) for (const t of cases('methods/build-field', level)) {
      const e = fact(t, /^EBITDA(, last|$)/), next = level === 3 ? fact(t, /^EBITDA, next/) : e, debt = fact(t, /^Net debt/), n = fact(t, /^Diluted/), each = (evs: number[]) => evs.map((x) => (x - debt) / n);
      const peers = grid(t, /^Peers, EV/).map((m) => m * next), deals = level === 3 ? grid(t, /^Past deals, EV/).map((m) => m * e) : [], dcf = grid(t, /^DCF, whole/), all = [each(peers), ...(level === 3 ? [each(deals)] : []), each(dcf)];
      const lines: [RegExp, number[]][] = [[/^Peers, whole/, peers], [/^Peers, per/, all[0]], ...(level === 3 ? ([[/^Past deals, whole/, deals], [/^Past deals, per/, all[1]]] as [RegExp, number[]][]) : []), [/^DCF, per/, all[all.length - 1]], [/agree$/, [Math.max(...all.map((x) => x[0])), Math.min(...all.map((x) => x[1]))]]];
      for (const [re, want] of lines) { const got = grid(t, re); expect(got.length, t.prompt).toBe(2); want.forEach((w, i) => near(got[i], w, `${t.prompt} ${re}`)); }
    }
  });
  it('check-dcf: the multiple in a DCF price, and the line that is out of place', () => {
    const own = (t: Exercise) => { const [p] = pick(t.prompt, /worth (\$[\d.]+) a share/); return (p * fact(t, /^Diluted/) + fact(t, /^Net debt/)) / fact(t, /^EBITDA/); };
    same('methods/check-dcf', 1, (t) => [own(t)]);
    same('methods/check-dcf', 2, (t) => { const [m] = pick(t.prompt, /trade at ([\d.]+x)/); return [own(t), (m * fact(t, /^EBITDA/) - fact(t, /^Net debt/)) / fact(t, /^Diluted/)]; });
    for (const t of cases('methods/check-dcf', 3)) {
      const odd = table(t).filter(([line, yours, next]) => { const a = value(yours), b = value(next); return /^Growth after/.test(String(line)) ? a > b : /^EBITDA margin/.test(String(line)) ? a > b + 0.02 : Math.abs(a - b) > 1e-9; });
      expect(odd.length, t.prompt).toBe(1); expect(right(t)).toBe(`${odd[0][0]}: ${odd[0][1]}`);
      const [dcf] = pick(t.prompt, /worth (\$[\d.]+) a share/), [peers] = pick(t.prompt, /peers say (\$[\d.]+)/); expect(dcf).toBeGreaterThan(peers * 1.3);
    }
  });
  it('fund-price: from the sale back to today', () => {
    const cheque = (t: Exercise, back: number) => (fact(t, /^EBITDA in year five/) * fact(t, /^Multiple/) - fact(t, /still owed/)) / back;
    same('methods/fund-price', 2, (t) => { const [back] = pick(t.prompt, /wants ([\d.]+x) its money/), c = cheque(t, back); return [c, c + fact(t, /^Debt it can borrow/)]; });
    same('methods/fund-price', 3, (t) => { const [rate, back] = pick(t.prompt, /earn ([\d.]+%) a year .* Use ([\d.]+x)/), [today] = pick(t.prompt, /today’s (\$[\d.]+)/), pay = cheque(t, back) + fact(t, /^Debt it can borrow/), each = (pay - fact(t, /^Net debt the company/)) / fact(t, /^Diluted/); expect(Math.abs((1 + rate) ** 5 / back - 1)).toBeLessThan(0.02); return [pay, each, each / today - 1]; });
  });
});

// ------------------------------------------------------------------------------------------------ past deals

describe('past deals', () => {
  it('paid: the premium, the multiple, and what the premium is on the whole business', () => {
    const paid = (t: Exercise, price: number) => (price * fact(t, /^Diluted/) + fact(t, /^Net debt/)) / fact(t, /^EBITDA/);
    same('precedents/paid', 1, (t) => { const [offer] = pick(t.prompt, /for (\$[\d.]+) a share/), [was] = pick(t.prompt, /closed at (\$[\d.]+)/); return [offer / was - 1, paid(t, offer)]; });
    same('precedents/paid', 2, (t) => { const [was] = pick(t.prompt, /traded at (\$[\d.]+) a share/), [up] = pick(t.prompt, /pays an? ([\d.]+%) premium/), [b, a] = [paid(t, was), paid(t, was * (1 + up))]; expect(a / b - 1).toBeLessThan(up); return [b, a, a / b - 1]; });
    same('precedents/paid', 3, (t) => { const [offer] = pick(t.prompt, /pays (\$[\d.]+) a share/); expect(t.prompt).toContain('Two weeks before'); expect(fact(t, /^A month/)).toBeLessThan(fact(t, /^A week/)); expect(fact(t, /^A week/)).toBeLessThan(fact(t, /^The day/)); return [offer / fact(t, /^The day before/) - 1, offer / fact(t, /^A month before/) - 1, paid(t, offer)]; });
  });
  it('which-deals: agrees with a key written by hand', () => {
    const OUT = /^Twelve years ago|^Last year a court|a maker of (car wax|coffins|light bulbs|dental chairs)|chain of ice cream shops|chain of small hotels|sold in supermarkets|bought 15% of|have not agreed|the largest|her son/;
    for (const level of [1, 2] as const) for (const t of cases('precedents/which-deals', level)) {
      if (t.kind !== 'sort') throw new Error();
      const [own] = pick(t.prompt, /EBITDA is (\$[\d.]+m)/);
      expect(t.cards.length).toBe(level === 1 ? 4 : 6);
      for (const c of t.cards) { expect(c.bin, c.text).toBe(OUT.test(c.text) ? 'out' : 'in'); if (c.bin === 'in') { const [e] = pick(c.text, /with (\$[\d.]+m) of EBITDA/); expect(e / own, c.text).toBeGreaterThan(0.4); expect(e / own, c.text).toBeLessThan(2.7); expect(c.text).toMatch(/ all of /); } if (/the largest/.test(c.text)) expect(pick(c.text, /with (\$[\d.,]+m) of EBITDA/)[0]).toBe(own * 20); }
      expect(new Set(t.cards.map((c) => /all of ([^,]+)|15% of ([^,]+)/.exec(c.text)![0])).size).toBe(t.cards.length);
    }
  });
  it('to-value: from what buyers paid to a price', () => {
    for (const t of cases('precedents/to-value', 1)) {
      const deals = table(t).map((r) => value(r[1]) / value(r[2])), m = mid(deals), [own] = pick(t.prompt, /makes (\$[\d.]+m) of EBITDA/), got = asked(t);
      expect(deals.length).toBe(4); near(got[0], m, t.prompt); near(got[1], m * own, t.prompt); expect(got.length).toBe(2);
    }
    const down = (t: Exercise, m: number) => (m * fact(t, /^EBITDA/) - fact(t, /^Net debt/)) / fact(t, /^Diluted/);
    same('precedents/to-value', 2, (t) => { const r = pick(t.prompt, /paid ([\d.]+x) to ([\d.]+x) EBITDA/).map((m) => down(t, m)), [today] = pick(t.prompt, /shares are at (\$[\d.]+)/); return [...r, r[0] / today - 1]; });
    same('precedents/to-value', 3, (t) => { const rows = table(t), [today] = pick(t.prompt, /trades at (\$[\d.]+)/), two = today * (1 + mid(rows.map((r) => value(r[2])))); return [down(t, mid(rows.map((r) => value(r[1])))), two, (two * fact(t, /^Diluted/) + fact(t, /^Net debt/)) / fact(t, /^EBITDA/)]; });
  });
  it('savings: what goes on the page, and what the buyer hopes', () => {
    const f = (t: Exercise) => { const [paid] = pick(t.prompt, /pays (\$[\d.,]+m) for all/), [past] = pick(t.prompt, /deal was at ([\d.]+x)/), [save] = pick(t.prompt, /save (\$[\d.]+m) a year/), e = fact(t, /^EBITDA of/); expect(paid / e).toBeGreaterThan(past); return { paid, past, save, e }; };
    same('precedents/savings', 2, (t) => { const { paid, save, e } = f(t); return [paid / e, paid / (e + save)]; });
    same('precedents/savings', 3, (t) => { const { paid, past, save, e } = f(t), [cost] = pick(t.prompt, /cost (\$[\d.]+m) once/); return [paid / e, (paid + cost) / (e + save / 2), paid / past - e]; });
  });
});

// ------------------------------------------------------------------------------------------------ what drives a multiple

describe('what drives a multiple', () => {
  /** EV/EBIT by adding up 3,000 years of cash, one at a time, instead of using a formula. */
  const slow = (g: number, returns: number, rate: number): number => { let profit = 0.75, worth = 0, factor = 1; for (let y = 1; y <= 3000; y++) { factor /= 1 + rate; worth += (profit - (profit * g) / returns) * factor; profit *= 1 + g; } return worth; };
  it('drivers: agrees with a key written by hand, and the order comes from adding up the cash', () => {
    const KEY: [RegExp, string][] = [[/five years$|ends up as cash$|its customers stay$|last recession$|earns 25% a year$|more than 2% of its sales$/, 'up'], [/machines every five years$|half of its sales$|shrink 3% a year$|this is a boom$|earns 4% a year$|runs out in two years$/, 'down'], [/two for one$|about \$40$|in December$|its own shares$|to another$/, 'none']];
    for (const level of [1, 2] as const) for (const t of cases('multiples/drivers', level)) { if (t.kind !== 'sort') throw new Error(); expect(t.cards.length).toBe(level === 1 ? 4 : 6); for (const c of t.cards) { const want = /machines every/.test(c.text) ? 'down' : KEY.find(([re]) => re.test(c.text))![1]; expect(c.bin, c.text).toBe(want); } }
    for (const t of cases('multiples/drivers', 3)) {
      if (t.kind !== 'order') throw new Error();
      const ms = table(t).map((r) => ({ name: String(r[0]), m: slow(value(r[1]), value(r[2]), value(r[3])), g: value(r[1]) })).sort((a, b) => b.m - a.m);
      expect(t.items).toEqual(ms.map((x) => x.name)); ms.forEach((x, i) => { if (i) expect(ms[i - 1].m - x.m).toBeGreaterThan(0.7); shown(new RegExp(`${x.name} at ([\\d.]+x)`).exec(text(t.solution.answer))![1], x.m, t.prompt); });
      expect(ms[0].g).toBeLessThan(Math.max(...ms.map((x) => x.g)));
    }
  });
  it('earns: a multiple from cash, growth and risk', () => {
    same('multiples/earns', 1, (t) => { const [e] = pick(t.prompt, /make (\$[\d.]+m) of EBITDA/), [cash] = pick(t.prompt, /(\$[\d.]+m) of that is free cash flow/), [g] = pick(t.prompt, /grows ([\d.]+%)/), [k] = pick(t.prompt, /ask for ([\d.]+%)/); return [cash / (k - g), cash / (k - g) / e]; });
    for (const t of cases('multiples/earns', 2)) { const [g] = pick(t.prompt, /grows ([\d.]+%)/), [r] = pick(t.prompt, /invests earns ([\d.]+%)/), [k] = pick(t.prompt, /ask for ([\d.]+%)/), got = asked(t); near(got[0], g / r, t.prompt); expect(Math.abs(got[1] / slow(g, r, k) - 1), t.prompt).toBeLessThan(1e-6); }
    const ways = new Set<string>();
    for (const t of cases('multiples/earns', 3)) {
      const [g1] = pick(t.prompt, /grows ([\d.]+%)/), [g2] = pick(t.prompt, /boss wants ([\d.]+%)/), [r] = pick(t.prompt, /invests earns ([\d.]+%)/), [k] = pick(t.prompt, /ask for ([\d.]+%)/), want = [slow(g1, r, k), slow(g2, r, k)], got = asked(t), says = text(t.solution.answer);
      got.forEach((x, i) => expect(Math.abs(x / want[i] - 1), t.prompt).toBeLessThan(1e-6));
      const way = Math.abs(want[1] / want[0] - 1) < 1e-6 ? 'nothing' : want[1] > want[0] ? 'worth it' : 'worth less'; ways.add(way); expect(says, t.prompt).toContain(way);
    }
    expect(ways.size).toBe(3);
  });
  it('rates: what a higher rate takes off', () => {
    same('multiples/rates', 1, (t) => { const [cash] = pick(t.prompt, /bring in (\$[\d.]+m)/), [g] = pick(t.prompt, /growing ([\d.]+%)/), [to, from] = pick(t.prompt, /now ask for ([\d.]+%) where they asked for ([\d.]+%)/), a = cash / (from - g), b = cash / (to - g); return [a, b, (a - b) / a]; });
    same('multiples/rates', 2, (t) => { const [from, to] = pick(t.prompt, /both for ([\d.]+%), and now they ask for ([\d.]+%)/), falls = table(t).map((r) => { const g = value(r[1]), was = 100 / (from - g), is = 100 / (to - g); return (was - is) / was; }); expect(table(t).map((r) => r[0])).toEqual(t.kind === 'number' ? t.fields.map((f) => f.label.replace('Fall of ', '')) : []); return falls; });
    for (const t of cases('multiples/rates', 2)) { const rows = table(t).map((r, i) => ({ name: String(r[0]), g: value(r[1]), fall: asked(t)[i] })).sort((a, b) => b.g - a.g); expect(rows[0].fall).toBeGreaterThan(rows[1].fall); expect(t.solution.say).toContain(`${rows[0].name} falls more`); }
  });
  it('convert: every line worked out from its own words', () => {
    const HOW: [RegExp, (n: number[]) => number][] = [
      [/^[\d.]+x revenue at/, ([m, k]) => m / k], [/^[\d.]+x EBITDA at/, ([m, k]) => m * k], [/^A share costs/, ([p, e]) => p / e], [/^A P\/E of [\d.]+x\. Earnings over/, ([m]) => 1 / m], [/^The business is worth/, ([m, d]) => (m - d) / m],
      [/D&A is/, ([m, d]) => m / (1 - d)], [/on last year/, ([m, g]) => m / (1 + g)], [/return on equity/, ([m, r]) => m * r], [/PEG ratio/, ([m, g]) => m / (g * 100)], [/EBITDA margin\?$/, ([s, m]) => s / m],
    ];
    const met = new Set<number>();
    for (const level of [1, 2] as const) for (const t of cases('multiples/convert', level)) { if (t.kind !== 'rapid') throw new Error(); for (const q of t.items) { const k = HOW.findIndex(([re]) => re.test(q.ask)); expect(k, q.ask).toBeGreaterThanOrEqual(0); met.add(k); near(q.answer, HOW[k][1](numbers(q.ask)), q.ask); } }
    expect(met.size).toBe(HOW.length);
  });
  it('normal-year: an average year, and an average margin on today’s sales', () => {
    const column = (t: Exercise, i: number) => { const r = table(t); expect(r.length).toBe(6); expect(String(r[5][0])).toContain('now'); return r.map((x) => value(x[i])); };
    same('multiples/normal-year', 2, (t) => { const [ev] = pick(t.prompt, /enterprise value is (\$[\d.,]+m)/), xs = column(t, 1); return [ev / xs[5], ev / (sum(xs) / 6)]; });
    same('multiples/normal-year', 3, (t) => { const [m] = pick(t.prompt, /trade at ([\d.]+x)/), sales = column(t, 1), margins = column(t, 2), n = (sum(margins) / 6) * sales[5]; expect(Math.max(...margins)).toBe(margins[5]); return [n, n * m, (n * m) / (margins[5] * sales[5])]; });
  });
});

// ------------------------------------------------------------------------------------------------ which twelve months

describe('which twelve months', () => {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const month = (s: string, re: RegExp): number => { const m = re.exec(s), i = m ? MONTHS.indexOf(m[1]) : -1; if (i < 0) throw new Error(`no month for ${re} in ${s}`); return i + 1; };
  const count = (s: string, re: RegExp): number => { const m = re.exec(s), i = m ? WORDS.indexOf(m[1].toLowerCase()) : -1; if (i < 0) throw new Error(`no number word for ${re} in ${s}`); return i; };
  /** Two years laid out month by month from the first month of the first one, then twelve of them added up, starting after `skip` months. */
  const twelve = (first: number, second: number, skip: number): number => sum([...Array<number>(12).fill(first / 12), ...Array<number>(12).fill(second / 12)].slice(skip, skip + 12));
  it('which-date: agrees with a key written by hand', () => {
    const YEAR = /^(Revenue|EBITDA|Capital spending|Net income|Free cash flow|D&A|Interest expense|Stock pay)$/, DATE = /^(Cash|Debt|Diluted shares|Preferred stock|Share price|Noncontrolling interest|Inventory)$/;
    for (const t of cases('ltm/which-date', 1)) { if (t.kind !== 'sort') throw new Error(); expect(t.cards.length).toBe(6); for (const c of t.cards) { expect(YEAR.test(c.text) !== DATE.test(c.text), c.text).toBe(true); expect(c.bin, c.text).toBe(YEAR.test(c.text) ? 'year' : 'date'); } }
  });
  it('build: the window rolls forward, and a one-time cost counts only while its month is inside', () => {
    same('ltm/build', 1, (t) => { const [full, now, then] = pick(t.prompt, /made (\$[\d.,]+m) of EBITDA last year\. From January to \w+ this year it made (\$[\d.,]+m), against (\$[\d.,]+m)/); return [full + now - then]; });
    for (const t of cases('ltm/build', 2)) {
      if (t.kind !== 'grid') throw new Error();
      const [ev] = pick(t.prompt, /enterprise value of (\$[\d.,]+m)/), given = t.rows.slice(0, 3).map((r) => r.cells.map((c) => value(c as number | string))), last = [0, 1].map((i) => given[0][i] + given[1][i] - given[2][i]);
      expect(t.rows.slice(0, 3).map((r) => r.label.replace(/^January to \w+/, 'months'))).toEqual(['Last fiscal year', 'months, this year', 'months, last year']);
      const want = [...last, ...last.map((x) => ev / x)], got = asked(t); expect(got.length).toBe(want.length); want.forEach((w, i) => near(got[i], w, t.prompt));
    }
    const ways = new Set<boolean>();
    same('ltm/build', 3, (t) => {
      const [cost] = pick(t.prompt, /paid (\$[\d.]+m) to settle/), when = month(t.prompt, /lawsuit in (\w+) of last year/), until = t.show?.flatMap((b) => (b.type === 'facts' ? b.items.map((i) => i.label) : [])).find((l) => /this year$/.test(l)) ?? '', k = month(until, /January to (\w+) this year/), inside = when > k; ways.add(inside);
      const e = fact(t, /^EBITDA, last year$/) + fact(t, /this year$/) - fact(t, /^EBITDA, January.*last year$/) + (inside ? cost : 0); expect(text(t.solution.say ?? '')).toMatch(inside ? /still in the last twelve months/ : /./); return [e, fact(t, /^Enterprise value/) / e];
    });
    expect(ways.size).toBe(2);
  });
  it('year-end: two fiscal years laid out month by month', () => {
    const read1 = (t: Exercise) => { const k = month(t.prompt, /closes (?:its books )?in ((?!December)\w+)\. It made/), [a, b] = pick(t.prompt, /It made (\$[\d.,]+m) of EBITDA in the year to this \w+, and should make (\$[\d.,]+m) in the year to next/); return { a, year: twelve(a, b, 12 - k) }; };
    same('ltm/year-end', 1, (t) => [read1(t).year]);
    same('ltm/year-end', 2, (t) => { const [ev] = pick(t.prompt, /enterprise value is (\$[\d.,]+m)/), r = read1(t); return [ev / r.a, ev / r.year]; });
    for (const t of cases('ltm/year-end', 3)) {
      if (t.kind !== 'grid') throw new Error();
      const own = month(t.prompt, /^Your client’s year ends in (\w+)/), ends = t.rows[0].cells.map((c) => { const [m, , which] = String(c).split(' '); return MONTHS.indexOf(m) + 1 + (String(c).endsWith('this year') ? 12 : which ? 0 : NaN); });
      const a = grid(t, /^EBITDA, first year/), b = grid(t, /^EBITDA, the year after/), ev = grid(t, /^Enterprise/), e = grid(t, /^EBITDA to this/), m = grid(t, /^EV\/EBITDA/);
      // Months are counted from January of last year. The first fiscal year starts twelve months before its end, and so does the client’s.
      ends.forEach((end, i) => { const want = twelve(a[i], b[i], own + 12 - end); near(e[i], want, t.prompt); near(m[i], ev[i] / want, t.prompt); expect(own + 12 - end).toBeGreaterThan(0); expect(own + 12 - end).toBeLessThan(12); });
    }
  });
  it('bought: a full year of what came in, and nothing of what went out', () => {
    for (const level of [2, 3] as const) same('ltm/bought', level, (t) => {
      const [said] = pick(t.prompt, /reports (\$[\d.,]+m) of EBITDA/), [rival] = pick(t.prompt, /rival that makes (\$[\d.,]+m) a year/), [ev] = pick(t.prompt, /enterprise value (?:is|of) (\$[\d.,]+m)/), has = count(t.prompt, /(\w+) months? ago it bought/);
      const gone = level === 3 ? (pick(t.prompt, /sold a division that makes (\$[\d.,]+m) a year/)[0] * count(t.prompt, /for the first (\w+) months?/)) / 12 : 0, e = said + (rival * (12 - has)) / 12 - gone; return [e, ev / e];
    });
  });
  it('next: the same months on both sides', () => {
    same('ltm/next', 1, (t) => { const [ev, a, b] = pick(t.prompt, /enterprise value of (\$[\d.,]+m)\. It made (\$[\d.,]+m) .* should make (\$[\d.,]+m)/); return [ev / a, ev / b]; });
    same('ltm/next', 2, (t) => { const k = month(t.prompt, /end of (\w+)\./), [a, b, ev] = pick(t.prompt, /make (\$[\d.,]+m) of EBITDA this calendar year and (\$[\d.,]+m) next year\. Its enterprise value is (\$[\d.,]+m)/), e = twelve(a, b, k); return [e, ev / e]; });
    same('ltm/next', 3, (t) => { const [m, n, a, b] = pick(t.prompt, /trade at ([\d.]+x) EBITDA of the last twelve months and ([\d.]+x) of the next.* made (\$[\d.,]+m) in the last twelve and should make (\$[\d.,]+m)/); expect(m).toBeGreaterThan(n); expect(b).toBeGreaterThan(a); return [m * a, n * b, m * b - Math.max(m * a, n * b)]; });
  });
});

// ------------------------------------------------------------------------------------------------ businesses that need something else

describe('businesses where the usual multiple misleads', () => {
  const KEY: [RegExp, RegExp][] = [[/^A bank/, /return on equity/], [/office/, /^Net asset value/], [/software/, /^EV\/revenue/], [/gold mine/, /nothing after/], [/drug/, /chance of approval/], [/restaurant/, /EBITDAR/], [/brewer/, /added up/], [/steel/, /normal year/]];
  it('measure: agrees with a key written by hand, and the spare one fits none of them', () => {
    for (const t of cases('sectors/measure', 1)) { if (t.kind !== 'match') throw new Error(); expect(t.pairs.length).toBe(4); for (const p of t.pairs) { const fits = KEY.find(([l]) => l.test(text(p.left)))![1]; expect(fits.test(text(p.right)), text(p.left)).toBe(true); for (const x of t.extra ?? []) expect(fits.test(text(x))).toBe(false); } }
  });
  it('measure: the six pages with something wrong on them, with the sums done again', () => {
    const met = new Set<string>(), wrong = (t: Exercise): string => (t.kind === 'choice' ? t.options.filter((o) => !o.correct).map((o) => text(o.text)).join(' | ') : '');
    for (const t of cases('sectors/measure', 2, 80)) {
      const p = t.prompt, says = right(t);
      if (/values a bank/.test(p)) { met.add('bank'); expect(says).toMatch(/price to book.*return on equity/); }
      else if (/copper mine/.test(p)) { met.add('mine'); const [y] = pick(p, /in year (\d+)\./); expect(says).toContain(`Stop after year ${y}`); expect(says).toMatch(/closing the mine/); }
      else if (/apartment buildings/.test(p)) { met.add('property'); const [own, dep, pe] = pick(p, /made (\$[\d.]+m), after (\$[\d.]+m) of depreciation.* P\/E is ([\d.]+x)/); near(pick(says, /it is at ([\d.]+x)/)[0], (pe * own) / (own + dep), p); }
      else if (/rents all of its sites/.test(p)) { met.add('rent'); const [e, rent, ev, hers, theirs] = pick(p, /makes (\$[\d.]+m) of EBITDA after (\$[\d.]+m) of rent, and its enterprise value is (\$[\d.,]+m).* gets ([\d.]+x)\..* are at ([\d.]+x)/); near(hers, ev / (e + rent), p); near(theirs, (ev + 8 * rent) / (e + rent), p); expect(says).toMatch(/^The leases/); }
      else if (/software company/.test(p)) { met.add('software'); const [loss, sales, ev] = pick(p, /lost (\$[\d.]+m) of EBITDA on (\$[\d.]+m) of revenue\. Its enterprise value is (\$[\d.,]+m)/); expect(says).toMatch(/^EV\/revenue/); near(pick(text(t.solution.say ?? ''), /show ([\d.]+x) revenue/)[0], ev / sales, p); near(pick(wrong(t), /minus sign, ([\d.]+x)/)[0], ev / loss, p); }
      else { met.add('group'); const [beer, print, hi, lo] = pick(p, /makes (\$[\d.]+m) of EBITDA from beer and (\$[\d.]+m) from printing\. Brewers trade at ([\d.]+x), printers at ([\d.]+x)/); near(pick(says, /^(\$[\d.,]+m)/)[0], beer * hi + print * lo, p); near(pick(wrong(t), /(\$[\d.,]+m), with everything on the brewers/)[0], (beer + print) * hi, p); }
    }
    expect(met.size).toBe(6);
  });
  /** What a dollar of book is worth, by adding up 3,000 years of payouts. */
  const book = (r: number, g: number, ke: number): number => { let paid = r - g, worth = 0, factor = 1; for (let y = 1; y <= 3000; y++) { factor /= 1 + ke; worth += paid * factor; paid *= 1 + g; } return worth; };
  const close = (got: number, want: number, why: string): void => expect(Math.abs(got / want - 1), `${why}: the drill says ${got}, adding up gives ${want}`).toBeLessThan(1e-6);
  const terms = (t: Exercise) => pick(t.prompt, /grow ([\d.]+%) a year for good, and shareholders ask for ([\d.]+%)/) as [number, number];
  it('bank: what it can pay out, added up year by year', () => {
    for (const t of cases('sectors/bank', 1)) { const [b, r] = pick(t.prompt, /book value of (\$[\d.,]+m) and earns ([\d.]+%)/), [g, ke] = terms(t), got = asked(t); close(got[0], book(r, g, ke), t.prompt); close(got[1], b * book(r, g, ke), t.prompt); expect(text(t.solution.say ?? '')).toContain(r > ke + 1e-9 ? 'more than a dollar' : r < ke - 1e-9 ? 'less than a dollar' : 'worth a dollar'); }
    for (const t of cases('sectors/bank', 2)) { const [g, ke] = terms(t), own = (fact(t, /^Interest it earned/) - fact(t, /^Interest it paid/) + fact(t, /^Fees/) - fact(t, /^Running/) - fact(t, /^Set aside/)) * 0.75, r = own / fact(t, /^Tangible/), got = asked(t); expect(t.prompt).toContain('Tax is 25%'); near(got[0], own, t.prompt); near(got[1], r, t.prompt); close(got[2], book(r, g, ke), t.prompt); }
    const met = new Set<string>();
    for (const t of cases('sectors/bank', 3)) {
      const [g, ke] = terms(t), [price] = pick(t.prompt, /trades at (\$[\d.]+) a share/), hard = fact(t, /^Book value/) - fact(t, /^Goodwill/), n = fact(t, /^Diluted/), m = book(fact(t, /^Net income/) / hard, g, ke), got = asked(t), says = `${text(t.solution.answer)} ${text(t.solution.say ?? '')}`;
      near(got[0], (price * n) / hard, t.prompt); close(got[1], m, t.prompt); close(got[2], (hard / n) * m, t.prompt);
      const low = price < hard / n, cheap = price < (hard / n) * m; met.add(`${low} ${cheap}`); expect(says).toMatch(low ? /Below book/ : /Above book/); expect(says).toMatch(cheap ? /cheap on these numbers.*it looks cheap/ : /not cheap on these numbers.*it is not cheap/);
    }
    expect(met.size).toBe(4);
  });
  it('building: income over the cap rate, the loan, and two ways to value a share', () => {
    same('sectors/building', 1, (t) => { const [rent, costs, rate] = pick(t.prompt, /brings in (\$[\d.]+m) of rent a year, and running it costs (\$[\d.]+m)\..* after running costs, is ([\d.]+%) of the price/); return [(rent - costs) / rate]; });
    const ways = new Set<boolean>();
    same('sectors/building', 2, (t) => { const [noi, from, loan, to] = pick(t.prompt, /makes (\$[\d.]+m) a year after running costs\..* cap rate of ([\d.]+%), with a loan of (\$[\d.]+m)\. Now buildings like it sell at ([\d.]+%)/), a = noi / from, b = noi / to; ways.add(b > a); expect(t.prompt).toMatch(b > a ? /has the owner’s own money grown\?$/ : /own money is gone\?$/); return [a, b, Math.abs(b - a) / (a - loan)]; });
    expect(ways.size).toBe(2);
    same('sectors/building', 3, (t) => { const [rate, m] = pick(t.prompt, /cap rate of ([\d.]+%), and similar companies trade at ([\d.]+x)/), n = fact(t, /^Diluted/), ffo = (fact(t, /^Net income/) + fact(t, /^Depreciation/) - fact(t, /^Gain/)) / n; return [(fact(t, /^Net operating/) / rate - fact(t, /^Net debt/)) / n, ffo, ffo * m]; });
  });
  it('parts: each one on its own multiple, head office off, and what is left for the last one', () => {
    const office = (t: Exercise) => { const [cost, m] = pick(t.prompt, /Head office costs (\$[\d.]+m) a year .* take it off at ([\d.]+x)/); return { cost, m }; };
    const average = (parts: { e: number; m: number }[], m: number, why: string) => expect(Math.abs(sum(parts.map((p) => p.e * p.m)) / sum(parts.map((p) => p.e)) - m), why).toBeLessThan(0.2501);
    for (const t of cases('sectors/parts', 2)) {
      if (t.kind !== 'grid') throw new Error();
      const parts = t.rows.slice(0, 3).map((r) => ({ e: value(r.cells[0] as number), m: value(r.cells[1] as string) })), { cost, m } = office(t), [n] = pick(t.prompt, /and ([\d.]+m) diluted shares/), values = parts.map((p) => p.e * p.m), ev = sum(values) - cost * m; average(parts, m, t.prompt);
      const want = [...values, cost * m, ev, (ev - grid(t, /^Less net debt/)[0]) / n], got = asked(t); expect(got.length).toBe(6); want.forEach((w, i) => near(got[i], w, t.prompt));
    }
    same('sectors/parts', 3, (t) => {
      const parts = table(t).map((r) => ({ e: value(r[1]), m: value(r[2]) })), { cost, m } = office(t), [price] = pick(t.prompt, /trades at (\$[\d.]+) a share/), debt = fact(t, /^Net debt/), n = fact(t, /^Diluted/), worth = (sum(parts.map((p) => p.e * p.m)) - cost * m - debt) / n; average(parts, m, t.prompt);
      // The multiple that makes the parts add up to today’s price, found by halving instead of by formula.
      let lo = 0, hi = 60; for (let i = 0; i < 80; i++) { const q = (lo + hi) / 2, at = (parts[0].e * parts[0].m + parts[1].e * parts[1].m + parts[2].e * q - cost * m - debt) / n; if (at < price) lo = q; else hi = q; }
      expect(t.prompt).toContain(`pay for ${String(table(t)[2][0]).toLowerCase()}?`); return [worth, (worth - price) / worth, lo];
    });
  });
  it('rent: the owner and the renter on the same footing', () => {
    const met = new Set<string>();
    same('sectors/rent', 2, (t) => {
      const [stores] = pick(t.prompt, /sell for about (\$[\d.,]+m)/), [ev, rent, e] = table(t).map((r) => [value(r[1]), value(r[2])]), own = ev[0] / e[0], plain = ev[1] / e[1], both = (ev[1] + stores) / (e[1] + rent[1]), says = text(t.solution.say ?? ''); expect(rent[0]).toBe(0);
      expect(says).toMatch(plain < own ? /looks cheaper than/ : /looks more expensive than/); const now = Math.abs(both - own) < 1e-9 ? /it is the same/ : both < own ? (plain < own ? /back it is still cheaper than/ : /back it is cheaper than/) : plain < own ? /back it is more expensive than/ : /back it is still more expensive than/; expect(says).toMatch(now); met.add(String(now)); return [own, plain, both];
    });
    expect(met.size).toBeGreaterThanOrEqual(4);
    same('sectors/rent', 3, (t) => { const [rent, e, ev, rate] = pick(t.prompt, /for (\$[\d.]+m) a year\. It makes (\$[\d.]+m) of EBITDA after that, and its enterprise value is (\$[\d.,]+m)\..* sell at a price where the rent is ([\d.]+%) of it/); return [(ev + 8 * rent) / (e + rent), (ev + rent / rate) / (e + rent)]; });
  });
});
