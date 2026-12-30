/**
 * Mental math, with every answer worked out a second way.
 * - The question is read back from the page, as a person would read it, and worked out here with plain arithmetic.
 * - Where the drill counts every case, this file uses the formula, and where the drill uses a formula, this file counts or plays it out.
 * - Every sum in a worked answer has to be true as printed.
 * - `HAND` holds at least one question per drill worked out on paper. If a draw changes, print the question again and work it out again.
 */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build, type Drill, type Exercise, type Level } from '~/core/exercise';
import { arithmetic } from '~/core/parse';
import { gaveUp } from '~/drills/acct/_kit';
import { drills as cagrs } from '~/drills/math/cagr';
import { COUNTED, drills as ests, spread } from '~/drills/math/est';
import { back, drills as mults, ways } from '~/drills/math/mult';
import { drills as pcts } from '~/drills/math/pct';
import { angle, crossing, doors, drops, drills as teasers, teams, weighings, worth } from '~/drills/math/teasers';

const all: Drill[] = [...pcts, ...mults, ...cagrs, ...ests, ...teasers];
const seeds = (count: number): number[] => Array.from({ length: count }, (_, i) => i * 104_729 + 7);
const get = (id: string): Drill => { const d = all.find((x) => x.id === id); if (!d) throw new Error(`no drill ${id}`); return d; };
const cases = (id: string, level: Level, count = 60): Exercise[] => seeds(count).map((s) => build(get(id), s, level));

// ------------------------------------------------------------------------------------------------ reading what is on the page

/** A number as it is printed: "$1.2bn", "12.5%", "3.4x", "5 million". Dollars come out in dollars. */
const NUMBER = /-?\$?\d[\d,]*(?:\.\d+)?(?:\s?(?:bn|m|k|billion|million|thousand|x|%|bps)(?![a-z]))?/gi;
const SCALE: Record<string, number> = { bn: 1e9, billion: 1e9, m: 1e6, million: 1e6, k: 1e3, thousand: 1e3, x: 1, '%': 0.01, bps: 0.0001 };
function read(text: string): number {
  const m = /^(-?)\$?([\d,]*\.?\d*)\s?([a-z%]*)$/i.exec(text.trim());
  if (!m || !m[2]) return NaN;
  return (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, '')) * (SCALE[m[3].toLowerCase()] ?? (m[3] ? NaN : 1));
}
const numbers = (text: string): number[] => (text.match(NUMBER) ?? []).map(read);
/** Half of the last digit that is printed. */
const half = (text: string): number => { const one = (text.match(NUMBER) ?? [''])[0], places = /\.(\d+)/.exec(one)?.[1].length ?? 0; return 0.5 * 10 ** -places * Math.abs(read(one.replace(/[\d,.]+/, '1'))); };
const worked = (side: string): number | null => {
  let s = side.replace(NUMBER, (x) => String(read(x)));
  for (let m = /sqrt\(([^()]+)\)/.exec(s); m; m = /sqrt\(([^()]+)\)/.exec(s)) { const v = arithmetic(m[1]); if (v == null) return null; s = s.replace(m[0], String(Math.sqrt(v))); }
  return arithmetic(s);
};
/** What is wrong with a printed sum. Every "=" has to hold to the last digit shown, give or take the rounding of what went in. */
function untrue(math: string): string | null {
  for (const one of math.split(/,\s(?=.*=)/)) {
    const sides = one.split(/\s=\s/), got = sides.map(worked);
    if (sides.length < 2) continue;
    if (got.some((v) => v == null)) return `cannot read "${one}"`;
    for (let i = 1; i < got.length; i++) {
      const a = got[i - 1] as number, b = got[i] as number, give = numbers(sides[i]).length > 1 ? 0 : half(sides[i]) * 1.02;
      if (Math.abs(a - b) > give + 0.006 * Math.abs(b) + 1e-9) return `"${one}" comes to ${a}`;
    }
  }
  return null;
}
/** The answers a task asks for, in order, in its own units. */
function asked(t: Exercise): number[] {
  if (t.kind === 'number') return t.fields.map((f) => f.answer);
  if (t.kind === 'estimate') return [t.answer];
  if (t.kind === 'rapid') return t.items.map((i) => i.answer);
  if (t.kind === 'grid') return t.rows.flatMap((r) => r.cells.flatMap((c) => (typeof c === 'object' && 'ask' in c ? [c.answer] : [])));
  return [];
}
const rows = (t: Exercise): (string | number)[][] => { const b = t.show?.find((x) => x.type === 'table'); return b?.type === 'table' ? b.rows as (string | number)[][] : []; };
const right = (t: Exercise): string => (t.kind === 'choice' ? (t.options.find((o) => o.correct)?.text as string) : '');
/** Compares every question of a drill at one level with what `solve` makes of the page. */
function same(id: string, level: Level, solve: (t: Exercise) => number[], count = 60): void {
  for (const t of cases(id, level, count)) {
    const want = solve(t), got = asked(t);
    expect(got.length, t.prompt).toBe(want.length);
    want.forEach((w, i) => expect(Math.abs(got[i] - w), `${t.prompt} [${i}] is ${got[i]}, worked out here as ${w}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(w))));
  }
}
const pick = (text: string, re: RegExp): number[] => { const m = re.exec(text); if (!m) throw new Error(`cannot read "${text}" with ${re}`); return m.slice(1).map((x) => read(x)); };
/** Signed moves in a sentence: "up 40%", "fell 25%", "after rising 30%". */
const moves = (text: string): number[] => [...text.matchAll(/\b(up|rise|rose|rising|rises|grows|grew|down|fall|fell|falling|falls)\b[^\d%]{0,14}([\d.]+)%/gi)].map((m) => (/^(up|ris|ros|gr)/i.test(m[1]) ? 1 : -1) * Number(m[2]) / 100);
const M = 1e6;

// ------------------------------------------------------------------------------------------------ the same rules for every drill

describe('every drill', () => {
  for (const d of all) for (const level of d.levels) it(`${d.id} at level ${level}: worked sums are true, and forty in a row do not repeat`, () => {
    const bad = new Set<string>(), seen = new Set<string>();
    for (const t of cases(d.id, level, 40)) {
      for (const s of t.solution.steps) if (s.math) { const w = untrue(s.math); if (w) bad.add(w); }
      seen.add(JSON.stringify([t.prompt, t.show, t.kind === 'rapid' ? t.items.map((i) => i.ask) : 0, t.kind === 'choice' ? t.options.map((o) => o.text).sort() : 0, t.kind === 'grid' ? t.rows : 0]));
      expect(check(t, perfect(t)).right, t.prompt).toBe(true);
    }
    expect([...bad].slice(0, 5)).toEqual([]);
    expect(seen.size).toBeGreaterThanOrEqual(25);
  });
  it('never runs out of tries for clean numbers', () => { const before = gaveUp.times; for (const d of all) for (const l of d.levels) for (const s of seeds(150)) build(d, s, l); expect(gaveUp.times - before).toBe(0); }, 120_000);
  it('a sum that is wrong is noticed', () => {
    expect(untrue('$900m * sqrt(9) = $2.7bn')).toBeNull();
    expect(untrue('$900m * sqrt(9) = $2.8bn')).not.toBeNull();
    expect(untrue('6 / 36 = 0.167')).toBeNull();
    expect(untrue('6 / 36 = 0.177')).not.toBeNull();
    expect(untrue('$575m / $83m = 6.9x, $565m / $60m = 9.9x')).not.toBeNull();
  });
});

// ------------------------------------------------------------------------------------------------ quick rounds

/** Every kind of quick question, read back and worked out again. */
const QUICK: [RegExp, (...x: number[]) => number][] = [
  [/^([\d.]+%) in basis points$/, (p) => p * 1e4],
  [/^([\d,]+) basis points in percent$/, (b) => b / 1e4],
  [/^([\d,.]+) out of ([\d,.]+)$/, (a, b) => a / b],
  [/^(?:About )?([\d.]+%) of ([\d,.]+)$/, (p, x) => p * x],
  [/^([\d,.]+) plus ([\d.]+%)$/, (x, p) => x + x * p],
  [/^From ([\d,.]+) to ([\d,.]+), the change$/, (a, b) => (b - a) / a],
  [/^([\d,.]+) after a rise of ([\d.]+%)\. Before it$/, (x, p) => x / (1 + p)],
  [/^([\d,.]+) after a fall of ([\d.]+%)\. Before it$/, (x, p) => x / (1 - p)],
  [/^Markup of ([\d.]+%)\. The margin$/, (k) => 1 - 1 / (1 + k)],
  [/^Markup of one ninth\. The margin$/, () => 0.1],
  [/^Markup of one third\. The margin$/, () => 0.25],
  [/^Costs ([\d,.]+), sells for ([\d,.]+)\. The margin$/, (c, p) => (p - c) / p],
  [/^Up ([\d.]+%), then down ([\d.]+%), in all$/, (a, b) => (1 + a) * (1 - b) - 1],
  [/^Up ([\d.]+%), then up ([\d.]+%), in all$/, (a, b) => (1 + a) * (1 + b) - 1],
  [/^Sales up ([\d.]+%), margin from ([\d.]+%) to ([\d.]+%)\. Profit is up$/, (g, a, b) => ((1 + g) * b) / a - 1],
  [/^([\d,]+) basis points more on (\$[\d,]+m) of debt, a year$/, (b, d) => (b / 1e4) * (d / M)],
  [/^Down ([\d.]+%)\. The rise that brings it back$/, (d) => 1 / (1 - d) - 1],
  [/^([\d.]+%) of sales at an? ([\d.]+%) margin, the rest at ([\d.]+%)\. In all$/, (w, a, b) => w * a + (1 - w) * b],
  [/^Profit up ([\d.]+%), shares down ([\d.]+%)\. Earnings per share are up$/, (p, s) => (1 + p) / (1 - s) - 1],
  [/^([\d,.]+) × ([\d,.]+)$/, (a, b) => a * b],
  [/^([\d,.]+) \/ ([\d,.]+)$/, (a, b) => a / b],
  [/^(\d+)\/(\d+) as a percent$/, (a, b) => a / b],
  [/^(?:About )?(\$[\d,.]+m) of EBITDA at ([\d.]+x)$/, (e, m) => (e / M) * m],
  [/^About (\$[\d,.]+m) at ([\d.]+x)$/, (e, m) => (e / M) * m],
  [/^A P\/E of ([\d.]+x), turned into a yield$/, (p) => 1 / p],
  [/^(?:About )?(\$[\d,.]+m) for (\$[\d,.]+m) of EBITDA, as a multiple$/, (p, e) => p / e],
  [/^About how much EBITDA is behind (\$[\d,.]+m) at ([\d.]+x)$/, (p, m) => p / M / m],
  [/^About how much is an? ([\d.]+%) margin on (\$[\d,.]+m)$/, (p, x) => (p * x) / M],
  [/^Up ([\d.]+%) over two years\. Growth a year$/, (g) => Math.sqrt(1 + g) - 1],
  [/^Money doubles in (\d+) years\. Growth a year$/, (y) => Math.exp(Math.log(2) / y) - 1],
  [/^Money triples in (\d+) years\. Growth a year$/, (y) => Math.exp(Math.log(3) / y) - 1],
  [/^([\d.]+)x in (\d+) years\. IRR$/, (k, y) => Math.exp(Math.log(k) / y) - 1],
  [/^([\d.]+%) a year for two years, in all$/, (g) => 2 * g + g * g],
  [/^([\d.]+%) a year for three years, in all$/, (g) => 3 * g + 3 * g * g + g ** 3],
  [/^([\d.]+%) a year for (\d+) years, as a multiple of money$/, (g, y) => { let x = 1; for (let i = 0; i < y; i++) x *= 1 + g; return x; }],
  [/^At ([\d.]+%) a year, years to double$/, (g) => Math.log(2) / Math.log(1 + g)],
  [/^At ([\d.]+%) a year, years to triple$/, (g) => Math.log(3) / Math.log(1 + g)],
  [/^At ([\d.]+%) a year, years to grow to four times$/, (g) => Math.log(4) / Math.log(1 + g)],
];
describe('quick rounds', () => {
  for (const id of ['math.pct/rapid', 'math.mult/rapid', 'math.cagr/rapid']) for (const level of get(id).levels) it(`${id} at level ${level}`, () => {
    same(id, level, (t) => (t.kind === 'rapid' ? t.items.map(({ ask }) => { const q = QUICK.find(([re]) => re.test(ask)); if (!q) throw new Error(`no second way for "${ask}"`); return q[1](...pick(ask, q[0])); }) : []));
  });
});

// ------------------------------------------------------------------------------------------------ percentages

describe('percentages', () => {
  it('undo: going forward from the answer gives what the question says', () => {
    for (const t of cases('math.pct/undo', 1)) { const [before] = asked(t), [move] = moves(t.prompt), now = numbers(t.prompt.split(' to ')[1])[0]; expect(before * (1 + move)).toBeCloseTo(now >= M ? now / M : now, 6); }
    for (const t of cases('math.pct/undo', 2)) {
      const [before, other] = asked(t);
      if (/A share fell/.test(t.prompt)) { const [move] = moves(t.prompt), [now] = pick(t.prompt, /costs (\$[\d.,]+) now/); expect(before * (1 + move)).toBeCloseTo(now, 6); expect(now * (1 + other)).toBeCloseTo(before, 6); }
      else { const [offer, above, count] = pick(t.prompt, /offers (\$[\d.,]+) a share .* is ([\d.]+%) above .* are ([\d,.]+m) shares/); expect(before + before * above).toBeCloseTo(offer, 6); expect(other).toBeCloseTo((count * (offer - before)) / M, 6); }
    }
    for (const t of cases('math.pct/undo', 3)) { const [then, change] = asked(t), [last, first] = moves(t.prompt), now = numbers(t.prompt)[0] / M; expect(then * (1 + first) * (1 + last)).toBeCloseTo(now, 6); expect(change).toBeCloseTo((now - then) / then, 9); }
  });
  it('chain: a hundred, moved step by step', () => {
    same('math.pct/chain', 1, (t) => { let x = 100; for (const m of moves(t.prompt)) x += x * m; return [(x - 100) / 100]; });
    same('math.pct/chain', 2, (t) => { const move = /grows revenue by/.test(t.prompt) ? pick(t.prompt, /by ([\d.]+%)/)[0] : -pick(t.prompt, /fall ([\d.]+%)/)[0], [rev, a, b] = pick(t.prompt, /from (\$[\d,]+m), .* from ([\d.]+%) to ([\d.]+%)/); return [(rev * (1 + move) * b) / (rev * a) - 1]; });
    same('math.pct/chain', 3, (t) => { const [ni, bought, a, b] = pick(t.prompt, /is up ([\d.]+%), .* back ([\d.]+%) .* from ([\d.]+x) to ([\d.]+x)/), eps = (100 * (1 + ni)) / (100 - 100 * bought); return [eps - 1, (eps * b) / a - 1]; });
  });
  it('points: basis points, markup and margin, and interest in dollars', () => {
    same('math.pct/points', 1, (t) => { const [a, b] = pick(t.prompt, /from ([\d.]+%) to ([\d.]+%)/); return [Math.round((b - a) * 1e4), b / a - 1]; });
    same('math.pct/points', 2, (t) => { const [k, m] = pick(t.prompt, /markup of ([\d.]+%) .* margin of ([\d.]+%)/), exact = [1 / 3, 2 / 3, 0.6, 1, 1.5, 3, 0.2, 0.25, 0.5].find((x) => Math.abs(x - k) < 6e-4) as number, cost = 80, price = cost + cost * exact; return [(price - cost) / price, m / (1 - m)]; });
    same('math.pct/points', 3, (t) => { const [debt, a, b] = pick(t.prompt, /has (\$[\d,]+m) .* from ([\d.]+%) to ([\d.]+%)/); return [Math.round((b - a) * 1e4), (debt * b - debt * a) / M, (debt * b - debt * a) / (debt * a)]; });
  });
  it('blend: weighed out in dollars', () => {
    same('math.pct/blend', 1, (t) => { const [a, b, x, y] = pick(t.prompt, /of ([\d.]+%) and .*? ([\d.]+%)\. They are (\$[\d,]+m) and (\$[\d,]+m)/); return [(a * x + b * y) / (x + y)]; });
    same('math.pct/blend', 2, (t) => { const [a, b, mix] = pick(t.prompt, /of ([\d.]+%) and .*? ([\d.]+%)\. Together it is ([\d.]+%)/); const w = Array.from({ length: 101 }, (_, i) => i / 100).find((k) => Math.abs(a * (1 - k) + b * k - mix) < 1e-6); return [w ?? NaN]; });
    same('math.pct/blend', 3, (t) => { const v = rows(t).map((r) => r.slice(1).map((c) => read(String(c)))); return [0, 1].map((y) => v[0][y] * v[2][y] + v[1][y] * v[3][y]); });
  });
});

// ------------------------------------------------------------------------------------------------ multiples

describe('multiples', () => {
  it('price: from the numbers in the sentence', () => {
    for (const level of [1, 2] as const) same('math.mult/price', level, (t) => { const m = pick(t.prompt, /([\d.]+x)/)[0], e = pick(t.prompt, /(\$[\d,.]+m)/)[0]; return [(m * e) / M]; });
    same('math.mult/price', 3, (t) => { const [rev, margin, m, debt] = pick(t.prompt, /has (\$[\d,.]+m) of revenue and an? ([\d.]+%) .* for ([\d.]+x), and it has (\$[\d,.]+m) of net debt/); return [(rev * margin * m) / M, (rev * margin * m - debt) / M]; });
  });
  it('back: the multiple times EBITDA gives the price again', () => {
    for (const level of [1, 2] as const) for (const t of cases('math.mult/back', level)) { const [p, e] = numbers(t.prompt); expect(asked(t)[0] * e).toBeCloseTo(p, 3); }
    for (const t of cases('math.mult/back', 3)) { const [p, m, rev] = numbers(t.prompt), [e, margin] = asked(t); expect((e * m * M) / p, t.prompt).toBeCloseTo(1, 2); expect((margin * rev) / M).toBeCloseTo(e, 6); }
  });
  it('the short ways end at the exact product, or name how far off they are', () => {
    for (let e = 10; e <= 150; e += 1) for (const m of [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10.5, 11, 12, 13, 15]) { const w = ways(e, m), last = w[w.length - 1].math; expect(untrue(last), last).toBeNull(); expect(Math.abs((worked(last.split(' = ')[1]) as number) / M - e * m), `${e} at ${m}: ${last}`).toBeLessThan(0.051); }
    expect(back(665, 95).length).toBeGreaterThan(0);
  });
  it('zeros: every number in the sentence multiplied out in full', () => {
    for (const level of [1, 2, 3] as const) same('math.mult/zeros', level, (t) => {
      const p = t.prompt.replace('Within 10% counts.', ''), x = numbers(p).reduce((a, b) => a * b, 1);
      if (/bank/.test(p)) { const [loans, spread, cost] = numbers(p.replace('1%', '')); return [(loans * spread * (1 - cost)) / M]; }
      const full = x * (/a month/.test(p) ? 12 : 1) * (/a day/.test(p) ? 365 : 1) * (/megawatts/.test(p) ? 24 * 365 : 1);
      return [full / (t.kind === 'estimate' && t.unit === 'usdb' ? 1e9 : M)];
    });
  });
  it('which: every company is worked out, and the best one is marked', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('math.mult/which', level)) { const v = rows(t).map((r) => ({ name: r[0], m: read(String(r[1])) / read(String(r[2])) })).sort((a, b) => b.m - a.m); expect(right(t)).toBe(v[0].name); expect(v[0].m / v[1].m).toBeGreaterThan(1.02); }
  });
});

// ------------------------------------------------------------------------------------------------ growth

describe('growth', () => {
  /** Years until it is there, counted in steps of a thousandth of a year. */
  const wait = (from: number, to: number, g: number): number => { let t = 0, x = from; const k = (1 + g) ** 0.001; while (x < to) { x *= k; t += 0.001; } return t; };
  it('doubling: waited out in small steps', () => {
    for (const level of [1, 2] as const) for (const t of cases('math.cagr/doubling', level, 25)) { const [a, g, b] = pick(t.prompt, /is (\$[\d,.]+m?) and goes up ([\d.]+%) a year.* until it is (\$[\d,.]+m?)\?/); expect(asked(t)[0]).toBeCloseTo(wait(a, b, g), 2); }
    for (const t of cases('math.cagr/doubling', 3, 25)) { const [a, g, b, h] = pick(t.prompt, /revenue of (\$[\d,.]+m) and grows ([\d.]+%) .* has (\$[\d,.]+m) and grows ([\d.]+%)/); expect(asked(t)[0]).toBeCloseTo(wait(b / a, 1, (1 + h) / (1 + g) - 1), 2); }
  });
  it('endpoints: growing at the answer gets from the first number to the second', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('math.cagr/endpoints', level)) {
      const money = [...t.prompt.matchAll(/\$[\d,.]+(?:m|bn)?/g)].map((m) => read(m[0].replace(/[.,]$/, ''))), years = /two years/.test(t.prompt) ? 2 : /three years/.test(t.prompt) ? 3 : pick(t.prompt, /(\d+) years/)[0];
      let x = money[0]; for (let i = 0; i < years; i++) x *= 1 + asked(t)[0];
      expect(x / money[1], t.prompt).toBeCloseTo(1, 6);
    }
  });
  it('faster: the best return a year is marked', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('math.cagr/faster', level)) { const v = rows(t).map((r) => ({ name: r[0], g: (read(String(r[2])) / read(String(r[1]))) ** (1 / Number(r[3])) })).sort((a, b) => b.g - a.g); expect(right(t)).toBe(v[0].name); expect(v[0].g - v[1].g).toBeGreaterThan(0.01); }
  });
  it('simple against compound: year by year', () => {
    same('math.cagr/simple', 1, (t) => { const [p, r, y] = pick(t.prompt, /borrows (\$[\d,]+m) at ([\d.]+%) for (\d+) years/); let owed = p; for (let i = 0; i < y; i++) owed += owed * r; return [(p * r * y) / M, (owed - p) / M]; });
    same('math.cagr/simple', 2, (t) => { const [p] = pick(t.prompt, /(\$[\d,]+m)/), [r] = pick(t.prompt, /falls ([\d.]+%)/), [y] = pick(t.prompt, /after (\d+) years/); let x = p; for (let i = 0; i < y; i++) x -= x * r; return [x / M, (p - x) / p]; });
    same('math.cagr/simple', 3, (t) => { const [a, b] = moves(t.prompt); return [(a + b) / 2, Math.sqrt((1 + a) * (1 + b)) - 1]; });
  });
});

// ------------------------------------------------------------------------------------------------ sizing up

describe('sizing up', () => {
  it('pieces: each line from the one above, read from its label', () => {
    for (const level of [1, 2] as const) for (const t of cases('math.est/pieces', level)) {
      if (t.kind !== 'grid') throw new Error('not a grid');
      const start = t.rows[0].cells[0]; let x = typeof start === 'object' && 'given' in start ? start.given : NaN, market = 0;
      for (const r of t.rows.slice(1)) {
        const c = r.cells[0], got = typeof c === 'object' && 'ask' in c ? c.answer : NaN, at = r.label.split(/, at | with /).pop() as string, k = numbers(at)[0];
        if (r.label.startsWith('One company')) x = market * k; else if (r.label.startsWith('Its EBITDA')) x *= k;
        else x = r.label.startsWith('Homes, at') ? x / k : /per 1,000/.test(at) ? (x * k) / 1000 : x * k;
        const dollars = typeof c === 'object' && c.unit === 'usdm';
        expect(got, `${t.prompt} ${r.label}`).toBeCloseTo(dollars ? x / M : x, 6);
        if (r.label.startsWith('Spent')) market = x;
      }
    }
  });
  it('from nothing: the range holds the real count, and the middle of it is marked right', () => {
    for (const c of COUNTED) { const [lo, hi] = spread(c, 341.8e6); expect(lo, c.id).toBeLessThan(c.real); expect(hi, c.id).toBeGreaterThan(c.real); expect(hi / lo, `${c.id}: wide enough to be honest, narrow enough to be useful`).toBeLessThan(5.5); expect(hi / lo).toBeGreaterThan(1.3); }
    for (const level of [2, 3] as const) for (const t of cases('math.est/from-nothing', level, 120)) {
      const middle = numbers(/a fair middle is about ([\d,.]+(?: million| billion)?)/.exec(t.solution.steps.map((s) => s.say).join(' '))?.[1] ?? '')[0], told = level === 2 ? middle : numbers(/From the middle, that is about ([\d,.]+(?: million| billion)?)/.exec(t.solution.steps.map((s) => s.say).join(' '))?.[1] ?? '')[0];
      expect(check(t, { kind: 'estimate', value: String(told) }).right, `${t.prompt} ${told} against ${asked(t)[0]}`).toBe(true);
    }
  });
  it('range: all the low guesses, all the high ones, and as many times from one as from the other', () => {
    const cell = (s: string): number => (/people a home/.test(s) ? 1 / 2.5 : /per 1,000/.test(s) ? numbers(s)[0] / 1000 : numbers(s)[0]);
    for (const level of [2, 3] as const) for (const t of cases('math.est/range', level)) { const [lo, hi] = [1, 2].map((j) => rows(t).reduce((x, r) => x * cell(String(r[j])), 1) / M), [a, b, mid] = asked(t); expect(a / lo).toBeCloseTo(1, 1.7); expect(b / hi).toBeCloseTo(1, 1.7); expect(mid / a).toBeCloseTo(b / mid, 6); }
  });
  it('weakest: the widest ratio is marked, and never the widest gap', () => {
    for (const level of [1, 2] as const) for (const t of cases('math.est/weakest', level)) { if (t.kind !== 'choice') continue; const v = t.options.map((o) => { const [a, b] = numbers(o.text.split(': ')[1]); return { text: o.text, ratio: b / a, gap: b - a }; }); expect(right(t)).toBe([...v].sort((a, b) => b.ratio - a.ratio)[0].text); expect(right(t)).not.toBe([...v].sort((a, b) => b.gap - a.gap)[0].text); }
  });
  it('one site: places, times, price and days', () => {
    const facts = (t: Exercise): number[] => { const b = t.show?.[0]; return b?.type === 'facts' ? b.items.map((i) => (typeof i.value === 'number' ? i.value : numbers(i.value)[0])) : []; };
    same('math.est/one-site', 1, (t) => [facts(t).reduce((a, b) => a * b, 1) / M]);
    for (const t of cases('math.est/one-site', 2)) { const off = pick(t.prompt, /takes in (\$[\d.,]+(?:m|bn)?) a year/)[0] / facts(t).reduce((a, b) => a * b, 1); expect(right(t)).toMatch(off > 2 ? /too high/ : off < 0.5 ? /too low/ : /about right/); expect(off > 2.5 || off < 0.4 || Math.abs(off - 1) < 0.15, `${off}`).toBe(true); }
    for (const t of cases('math.est/one-site', 3)) expect(asked(t)[0] * facts(t).reduce((a, b) => a * b, 1)).toBeCloseTo(pick(t.prompt, /takes in (\$[\d.,]+(?:m|bn)?) a year/)[0], 2);
  });
});

// ------------------------------------------------------------------------------------------------ brain teasers

const choose = (n: number, k: number): number => { let x = 1; for (let i = 1; i <= k; i++) x = (x * (n - k + i)) / i; return x; };
/** The drill counts every case. These are the formulas. */
const CHANCE: [RegExp, (...x: number[]) => number][] = [
  [/^You roll two dice\. .* add up to (\d+)\?/, (t) => (6 - Math.abs(t - 7)) / 36],
  [/^A bag holds (\d+) red balls and (\d+) blue ones\. You take one/, (r, b) => b / (r + b)],
  [/^You flip a fair coin (\d+) times\. .* heads every time/, (n) => 0.5 ** n],
  [/^You roll one die with (\d+) sides, .* more than (\d+)\?/, (s, k) => (s - k) / s],
  [/^You roll two dice\. .* at least one \d\?/, () => 1 - (5 / 6) ** 2], [/^You roll three dice\. .* at least one \d\?/, () => 1 - (5 / 6) ** 3], [/^You roll four dice\. .* at least one \d\?/, () => 1 - (5 / 6) ** 4],
  [/^You flip a fair coin (\d+) times\. .* exactly one head\?/, (n) => n / 2 ** n], [/^You flip a fair coin (\d+) times\. .* exactly (\d+) heads\?/, (n, k) => choose(n, k) / 2 ** n],
  [/^A bag holds (\d+) red balls and (\d+) blue ones\. You take two/, (r, b) => choose(r, 2) / choose(r + b, 2)],
  [/^You draw two cards .* both are aces/, () => 1 / 221], [/^You draw two cards .* both are hearts/, () => 1 / 17], [/^You draw two cards .* both are face cards/, () => 11 / 221], [/^You draw two cards .* both are red cards/, () => 25 / 102],
  [/^A drawer holds (\d+) black socks and (\d+) blue ones/, (a, b) => 1 - (2 * a * b) / ((a + b) * (a + b - 1))],
  [/^You and a friend each roll a die with (\d+) sides/, (s) => (1 - 1 / s) / 2],
  [/^You roll three dice with (\d+) sides each/, (s) => (6 * choose(s, 3)) / s ** 3],
  // the series ends when a team has its wins, so count the losses before the last win
  [/^Your team wins ([\d.]+%) of its games .* best of (\d+)\./, (p, g) => { const w = (g + 1) / 2; let x = 0; for (let l = 0; l < w; l++) x += choose(w - 1 + l, l) * p ** w * (1 - p) ** l; return x; }],
  [/^([\d.]+%) of invoices are fake\. A check flags every fake one, and also flags ([\d.]+%)/, (f, s) => f / (f + (1 - f) * s)], [/^([\d.]+%) of invoices are fake\. A check flags ([\d.]+%) of the fake ones, and also flags ([\d.]+%)/, (f, h, s) => (f * h) / (f * h + (1 - f) * s)],
];
describe('brain teasers', () => {
  it('chances: counting every case agrees with the formula', () => {
    for (const level of [1, 2, 3] as const) same('math.teasers/odds', level, (t) => { const q = CHANCE.find(([re]) => re.test(t.prompt)); if (!q) throw new Error(`no formula for "${t.prompt}"`); return [q[1](...pick(t.prompt, q[0]))]; }, 150);
    const t = build(get('math.teasers/odds'), 7, 1), one = asked(t)[0];
    for (const typed of [String(one.toFixed(3)), `${(one * 100).toFixed(1)}%`, `=${one}`]) expect(check(t, { kind: 'number', values: { p: typed } }).right, typed).toBe(true);
  });
  it('bets: the best rule, found by trying every one', () => {
    /** Every pair of rolls is as likely as the next. Keep the first from `keep` up, or else take the second less the fee. */
    const two = (s: number, fee: number, keep: number): number => { let x = 0; for (let a = 1; a <= s; a++) for (let b = 1; b <= s; b++) x += a >= keep ? a : b - fee; return x / s ** 2; };
    const three = (s: number, k: number, j: number): number => { let x = 0; for (let a = 1; a <= s; a++) for (let b = 1; b <= s; b++) for (let c = 1; c <= s; c++) x += a >= k ? a : b >= j ? b : c; return x / s ** 3; };
    const best = (s: number, f: (keep: number) => number): number => Math.max(...Array.from({ length: s + 1 }, (_, i) => f(i + 1)));
    same('math.teasers/bet', 1, (t) => { const [s, pay] = pick(t.prompt, /die with (\d+) sides and get (\$[\d,.]+) for/), cost = /It costs (\$[\d,.]+) to play/.exec(t.prompt); return [((s + 1) / 2) * pay - (cost ? read(cost[1]) : 0)]; });
    same('math.teasers/bet', 2, (t) => { const [s, pay] = pick(t.prompt, /die with (\d+) sides and get (\$[\d,.]+) for/), fee = /pay \$/.test(t.prompt) ? 1 : 0; return [best(s, (k) => two(s, fee, k)) * pay]; });
    same('math.teasers/bet', 3, (t) => { const [s, pay] = pick(t.prompt, /dic?e with (\d+) sides and get (\$[\d,.]+) for/); return [(/higher one/.test(t.prompt) ? ((s + 1) * (4 * s - 1)) / (6 * s) : best(s, (k) => best(s, (j) => three(s, k, j)))) * pay]; });
    expect([worth(6, 0), worth(6, 1), worth(6, 2)].map((x) => Math.round(x * 1e4) / 1e4)).toEqual([3.5, 4.25, 4.6667]);
  });
  it('clocks: the formula, and the hands turned in small steps', () => {
    for (let h = 1; h <= 12; h++) for (let m = 0; m < 60; m++) { const d = Math.abs(30 * h - 5.5 * m) % 360; expect(angle(h, m)).toBeCloseTo(Math.min(d, 360 - d), 9); }
    for (const level of [1, 2] as const) same('math.teasers/clock', level, (t) => { const m = /at (\d+):(\d+)\?/.exec(t.prompt) as RegExpExecArray, d = Math.abs(30 * +m[1] - 5.5 * +m[2]) % 360; return [Math.min(d, 360 - d)]; });
    const gap = (min: number): number => (((30 * (min / 60) - 6 * min) % 360) + 360) % 360;
    for (const t of cases('math.teasers/clock', 3, 80)) {
      const at = /It is (\d+):(\d+)\./.exec(t.prompt) as RegExpExecArray, now = +at[1] * 60 + +at[2], got = asked(t)[0], aims = /right angle/.test(t.prompt) ? [90, 270] : [0];
      let found = NaN;
      for (let k = 2; k < 800_000 && Number.isNaN(found); k++) { const a = gap(now + (k - 1) / 1e4), b = gap(now + k / 1e4); if (aims.some((x) => (x ? a > x && b <= x : b > a + 180))) found = k / 1e4; }
      expect(got, t.prompt).toBeCloseTo(found, 3);
    }
  });
  it('rates: put the answer back and the job is just done', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('math.teasers/rates', level, 80)) {
      const [x] = asked(t), p = t.prompt, done = (got: number, want: number) => expect(got / want, `${p} ${x}`).toBeCloseTo(1, 9);
      if (/head toward/.test(p)) { const [d, a, b] = pick(p, /start ([\d,]+) miles apart .* goes (\d+) miles an hour and the other (\d+)/); done(a * x + b * x, d); }
      else if (/data room/.test(p)) { const [men, days, more] = pick(p, /team of (\d+) analysts .* in (\d+) days\. (\d+) more/); done((men + more) * x, men * days); }
      else if (/both at once/.test(p)) { const [a, b] = pick(p, /in (\d+) \w+, and .* same in (\d+)/); done(x / a + x / b, 1); }
      else if (/truck leaves/.test(p)) { const [a, b] = pick(p, /leaves at (\d+) .* road at (\d+)/), head = { 'Half an hour': 0.5, 'An hour later': 1, 'An hour and a half': 1.5, 'Two hours': 2, 'Three hours': 3 }, h = Object.entries(head).find(([w]) => p.includes(w)) as [string, number]; done(a * (h[1] + x), b * x); }
      else if (/average speed/.test(p)) { const [a, b] = pick(p, /at (\d+) miles an hour and come back the same way at (\d+)/); done(200, x * (100 / a + 100 / b)); }
      else { const [a, b, out] = pick(p, /in (\d+) hours and a second one in (\d+)\. .* in (\d+) hours/); done(x / a + x / b - x / out, 1); }
    }
  });
  it('logic: played out against the formula', () => {
    for (let k = 2; k <= 200; k++) { expect(weighings(k), `${k} coins`).toBe(Math.ceil(Math.log(k) / Math.log(3) - 1e-9)); expect(doors(k).length).toBe(Math.floor(Math.sqrt(k))); expect(drops(k, 2)).toBe(Math.ceil((Math.sqrt(8 * k + 1) - 1) / 2 - 1e-9)); }
    for (let k = 2; k <= 12; k++) for (let s = 1; s <= 4; s++) expect(teams(k, s)).toBe(s > k ? 0 : Math.round(choose(k, s)));
    expect(crossing([1, 2, 5, 10])).toBe(17); expect(crossing([1, 4, 5, 6])).toBe(17);
    for (const level of [1, 2, 3] as const) same('math.teasers/logic', level, (t) => {
      const p = t.prompt, one = (re: RegExp) => pick(p, re);
      if (/shakes hands/.test(p)) { const [k] = one(/^(\d+) people/); return [choose(k, 2)]; }
      if (/knockout/.test(p)) { let [left] = one(/^(\d+) teams/), games = 0; while (left > 1) { const g = Math.floor(left / 2); games += g; left -= g; } return [games]; }
      if (/fence/.test(p)) { const [len, gap] = one(/is (\d+) feet long, with a post every (\d+)/); let posts = 0; for (let at = 0; at <= len; at += gap) posts++; return [posts]; }
      if (/different teams/.test(p)) { const [s, k] = one(/picks (\d+) of (\d+)/); return [choose(k, s)]; }
      if (/squares of any size/.test(p)) { const [k] = one(/of (\d+) by/); return [(k * (k + 1) * (2 * k + 1)) / 6]; }
      if (/heavier/.test(p)) { const [k] = one(/of (\d+) coins/); return [Math.ceil(Math.log(k) / Math.log(3) - 1e-9)]; }
      if (/lockers/.test(p)) { const [k] = one(/^(\d+) lockers/); return [Math.floor(Math.sqrt(k))]; }
      if (/bridge/.test(p)) { const [a, b, c, d] = one(/They take (\d+), (\d+), (\d+), and (\d+)/); return [Math.min(2 * a + b + c + d, a + 3 * b + d)]; }
      if (/eggs/.test(p)) { const [f] = one(/with (\d+) floors/); let k = 0; while ((k * (k + 1)) / 2 < f) k++; return [k]; }
      const [high, up, down] = one(/of (\d+) feet\. It goes up (\d+) feet each day and slides back (\d+)/); return [1 + Math.ceil((high - up) / (up - down))];
    }, 100);
  });
});

// ------------------------------------------------------------------------------------------------ worked out on paper

/** Printed with seed 7 and worked out by hand: drill, level, words that show it is still the same question, answers. */
const HAND: [string, Level, string, (number | string)[]][] = [
  ['math.pct/rapid', 3, 'winning back a loss', [0.25, 0.5625, 1.5, 0.4667, 7, 0.44, 3]],
  ['math.pct/undo', 3, '$78m. It fell 25% this year, after rising 30%', [80, -0.025]],
  ['math.pct/chain', 3, 'is up 8%, and it has bought back 25%', [0.44, 0.8]],
  ['math.pct/points', 3, '$760m of debt', [150, 11.4, 0.3]],
  ['math.pct/blend', 1, 'growth of 2% and the newer one 19%', [0.122]],
  ['math.mult/rapid', 2, 'multiples with a half', [0.04, 798, 504, 363, 9.5, 288, 0.1, 11.5]],
  ['math.mult/price', 3, '$260m of revenue', [364, 208]],
  ['math.mult/back', 3, '$720m', [60, 0.3]],
  ['math.mult/zeros', 3, '20 planes with 180 seats', [1.0643]],
  ['math.mult/which', 3, 'Three companies', ['Zephyr Industries']],
  ['math.cagr/rapid', 1, 'triplings', [0.1892, 0.1699, 0.1, 0.3161, 0.1025, 0.44, 0.2599]],
  ['math.cagr/doubling', 1, 'goes up 6% a year', [11.896]],
  ['math.cagr/endpoints', 1, '$80m to $180m in two years', [0.5]],
  ['math.cagr/faster', 2, 'three companies', ['Quarry Machine Works']],
  ['math.cagr/simple', 1, '$700m at 20% for 3 years', [420, 509.6]],
  ['math.est/pieces', 1, 'school lunches in a state', [1200000, 216000000, 1080]],
  ['math.est/pieces', 2, 'haircut business in a city', [10000000, 250, 50, 7.5]],
  ['math.est/range', 2, 'school lunches in a state', [324, 2916, 972]],
  ['math.est/range', 3, 'haircut business in a city', [144, 576, 288]],
  ['math.est/weakest', 1, 'Montrose Logistics', ['Homes that would buy it']],
  ['math.teasers/odds', 1, '7 red balls and 3 blue ones', [0.3]],
  ['math.teasers/odds', 2, 'both are red cards', [0.2451]],
  ['math.teasers/odds', 3, 'three dice with 11 sides', [0.7438]],
  ['math.teasers/bet', 1, 'It costs $450 to play', [75]],
  ['math.teasers/bet', 2, 'you may pay $1 to roll once more', [12.525]],
  ['math.teasers/bet', 3, 'You may roll up to three times', [14.9]],
  ['math.teasers/clock', 1, '8:45', [7.5]],
  ['math.teasers/clock', 2, '5:40', [70]],
  ['math.teasers/clock', 3, 'It is 5:10', [17.2727]],
  ['math.teasers/rates', 1, '4 analysts', [3.3333]],
  ['math.teasers/rates', 2, '55 miles an hour', [11]],
  ['math.teasers/rates', 3, '20 miles an hour', [24]],
  ['math.teasers/logic', 1, '8 people meet', [28]],
  ['math.teasers/logic', 2, 'picks 4 of 6 analysts', [15]],
  ['math.teasers/logic', 3, 'a wall of 13 feet', [11]],
];
describe('worked out on paper', () => {
  it.each(HAND)('%s, level %i', (id, level, words, answers) => {
    const t = build(get(id), 7, level);
    expect(JSON.stringify([t.prompt, t.show]), 'the question has changed, so work it out again').toContain(words);
    if (typeof answers[0] === 'string') { expect(right(t)).toContain(answers[0]); return; }
    const got = asked(t);
    expect(got.length).toBe(answers.length);
    answers.forEach((a, i) => expect(Math.abs(got[i] - Number(a)), `${t.prompt} [${i}] is ${got[i]}, by hand ${a}`).toBeLessThan(0.0006 * Math.max(0.2, Math.abs(Number(a)))));
  });
});
