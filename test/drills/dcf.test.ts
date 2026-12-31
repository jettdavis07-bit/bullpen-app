/**
 * Discounted cash flow drills, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables and the given cells. The answer is then worked out here with plain arithmetic, and no finance engine is imported.
 * - Every sum in a worked answer has to be true as printed.
 * - Sorting, matching and ordering are compared with a key or a sum written here.
 * - `HAND` holds at least one question per drill worked out on paper. If a draw changes, print the question again and work it out again.
 */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build, type Drill, type Exercise, type Level } from '~/core/exercise';
import { arithmetic } from '~/core/parse';
import { gaveUp } from '~/drills/dcf/_kit';
import { drills as fcf } from '~/drills/dcf/fcf';
import { drills as wacc } from '~/drills/dcf/wacc';
import { drills as tv } from '~/drills/dcf/tv';
import { drills as capm } from '~/drills/dcf/capm';
import { drills as discount } from '~/drills/dcf/discount';
import { drills as sens } from '~/drills/dcf/sens';
import { drills as levered } from '~/drills/dcf/levered';

const all: Drill[] = [...fcf, ...wacc, ...tv, ...capm, ...discount, ...sens, ...levered];
const seeds = (count: number): number[] => Array.from({ length: count }, (_, i) => i * 104_729 + 7);
const get = (id: string): Drill => { const d = all.find((x) => x.id === `dcf.${id}`); if (!d) throw new Error(`no drill ${id}`); return d; };
const cases = (id: string, level: Level, count = 50): Exercise[] => seeds(count).map((s) => build(get(id), s, level));
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------------------------------------ reading what is on the page

const NUMBER = /-?\$?\d[\d,]*(?:\.\d+)?(?:\s?(?:bn|m|k|billion|million|thousand|x|%|bps)(?![a-z]))?/gi;
const SCALE: Record<string, number> = { bn: 1e9, billion: 1e9, m: 1e6, million: 1e6, k: 1e3, thousand: 1e3, x: 1, '%': 0.01, bps: 0.0001 };
/** In dollars, or in units. */
function read(text: string): number {
  const m = /^(-?)\$?([\d,]*\.?\d*)\s?([a-z%]*)$/i.exec(text.trim());
  if (!m || !m[2]) return NaN;
  return (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, '')) * (SCALE[m[3].toLowerCase()] ?? (m[3] ? NaN : 1));
}
/** In millions when it is printed in millions or billions, and as it is otherwise. */
const amount = (text: string): number => (/\d\s?(m|bn|million|billion)$/i.test(text.trim()) ? read(text) / 1e6 : read(text));
const numbers = (text: string): number[] => (text.match(NUMBER) ?? []).map(amount);
const pick = (text: string, re: RegExp): number[] => { const m = re.exec(text); if (!m) throw new Error(`cannot read "${text}" with ${re}`); return m.slice(1).map(amount); };
const half = (text: string): number => { const one = (text.match(NUMBER) ?? [''])[0], places = /\.(\d+)/.exec(one)?.[1].length ?? 0; return 0.5 * 10 ** -places * Math.abs(read(one.replace(/[\d,.]+/, '1'))); };
const worked = (side: string): number | null => arithmetic(side.replace(NUMBER, (x) => String(read(x))));
/** What is wrong with a printed sum. Every "=" has to hold to the last digit shown, give or take the rounding of what went in. */
let skipped = 0, tried = 0;
function untrue(math: string): string | null {
  for (const one of math.split(/,\s(?=.*=)/)) {
    const sides = one.split(/\s=\s/), got = sides.map(worked);
    if (sides.length < 2) continue;
    tried++;
    if (got.some((v) => v == null)) { skipped++; continue; }
    // A plain addition has to be right to the last digit, because everybody can check it by eye.
    if (sides.length === 2 && / [+-] /.test(sides[0]) && !/[*/^()]/.test(sides[0])) { const places = Math.max(...(one.match(NUMBER) ?? []).map((x) => /\.(\d+)/.exec(x)?.[1].length ?? 0)), unit = Math.abs(read((sides[1].match(NUMBER) ?? ['1'])[0].replace(/[\d,.]+/, '1'))); if (Math.abs((got[0] as number) - (got[1] as number)) > 0.05 * 10 ** -places * unit) return `"${one}" is off by one as printed`; }
    for (let i = 1; i < got.length; i++) { const a = got[i - 1] as number, b = got[i] as number, give = (sides[i].match(NUMBER) ?? []).length > 1 ? 0 : half(sides[i]) * 1.02; if (Math.abs(a - b) > give + 0.004 * Math.abs(b) + 1e-9) return `"${one}" comes to ${a}`; }
  }
  return null;
}
type Shown = number | string | undefined;
const value = (x: Shown): number => (typeof x === 'number' ? x : x === undefined || x === '' ? NaN : numbers(x)[0]);
/** The first fact, or row of a table, whose label fits. */
function fact(t: Exercise, re: RegExp): number {
  for (const b of t.show ?? []) {
    if (b.type === 'facts') { const f = b.items.find((i) => re.test(i.label)); if (f) return value(f.value); }
    if (b.type === 'table') { const r = b.rows.find((x) => re.test(String(x[0]))); if (r) return value(r[r.length - 1]); }
  }
  throw new Error(`no ${re} in ${JSON.stringify(t.show)?.slice(0, 600)}`);
}
const said = (t: Exercise, re: RegExp): string => { for (const b of t.show ?? []) if (b.type === 'facts') { const f = b.items.find((i) => re.test(i.label)); if (f) return String(f.value); } throw new Error(`no ${re}`); };
/** A row of the tables shown above the question. */
const row = (t: Exercise, re: RegExp, nth = 0): number[] => { const found = (t.show ?? []).flatMap((b) => (b.type === 'table' ? b.rows.filter((x) => re.test(String(x[0]))) : []))[nth]; if (!found) throw new Error(`no row ${re} in ${t.prompt}`); return found.slice(1).map((c) => value(c)); };
/** The cells of a grid by label, given and asked alike. */
function grid(t: Exercise, re: RegExp, nth = 0): number[] {
  if (t.kind !== 'grid') throw new Error('not a grid');
  const r = t.rows.filter((x) => re.test(x.label))[nth];
  if (!r) throw new Error(`no line ${re} in ${t.rows.map((x) => x.label).join(' | ')}`);
  return r.cells.flatMap((c) => (typeof c === 'number' ? [c] : typeof c === 'string' ? [] : 'given' in c ? [c.given] : [c.answer]));
}
/** The amount in the label of a line of a grid: "Debt, $150m". */
function labeled(t: Exercise, re: RegExp, nth = 0): number { if (t.kind !== 'grid') throw new Error('not a grid'); const r = t.rows.filter((x) => re.test(x.label))[nth]; if (!r) throw new Error(`no line ${re}`); return pick(r.label, /(\$[\d,.]+m)$/)[0]; }
/** The answers a task asks for, in order. */
const asked = (t: Exercise): number[] => (t.kind === 'number' ? t.fields.map((f) => f.answer) : t.kind === 'estimate' ? [t.answer] : t.kind === 'rapid' ? t.items.map((i) => i.answer) : t.kind === 'grid' ? t.rows.flatMap((r) => r.cells.flatMap((c) => (typeof c === 'object' && 'ask' in c ? [c.answer] : []))) : []);
const right = (t: Exercise): string => (t.kind === 'choice' ? String(t.options.find((o) => o.correct)?.text) : '');
const near = (got: number, want: number, why: string): void => expect(Math.abs(got - want), `${why}: the drill says ${got}, worked out here as ${want}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(want)));
/** Every question of a drill at one level against what `solve` makes of the page. */
const same = (id: string, level: Level, solve: (t: Exercise) => number[], count = 50): void => { for (const t of cases(id, level, count)) { const want = solve(t), got = asked(t); expect(got.length, t.prompt).toBe(want.length); want.forEach((w, i) => near(got[i], w, `${t.prompt} [${i}]`)); } };

// ------------------------------------------------------------------------------------------------ the same rules for every drill

describe('every drill', () => {
  for (const d of all) for (const level of d.levels) it(`${d.id} at level ${level}: worked sums are true, and forty in a row do not repeat`, () => {
    const bad = new Set<string>(), seen = new Set<string>();
    for (const t of cases(d.id.slice(4), level, 40)) {
      for (const s of t.solution.steps) if (s.math) { const w = untrue(s.math); if (w) bad.add(w); }
      seen.add(JSON.stringify([t.prompt, t.show, t.kind === 'rapid' ? t.items : 0, t.kind === 'choice' ? t.options.map((o) => o.text).sort() : 0, t.kind === 'grid' ? t.rows : 0, t.kind === 'sort' ? t.cards.map((c) => c.text).sort() : 0, t.kind === 'order' ? t.items : 0, t.kind === 'match' ? t.pairs : 0]));
      expect(check(t, perfect(t)).right, t.prompt).toBe(true);
    }
    expect([...bad].slice(0, 5)).toEqual([]);
    expect(seen.size).toBeGreaterThanOrEqual(30);
  });
  it('most worked sums can be read here', () => { expect(tried).toBeGreaterThan(1000); expect(skipped / tried).toBeLessThan(0.05); });
  it('never runs out of tries for clean numbers', () => { const before = gaveUp.times; for (const d of all) for (const l of d.levels) for (const s of seeds(80)) build(d, s, l); expect(gaveUp.times - before).toBe(0); }, 120_000);
});

// ------------------------------------------------------------------------------------------------ numbers in the words

const debtOf = (t: Exercise): number => { const [k, r] = [fact(t, /^Debt/), fact(t, /^Share price/) * fact(t, /^Diluted/)]; return k / (k + r); };
/** Numbers that only the words have (a hint, the answer in a sentence, what to say out loud), worked out from the page. */
const WORDS: Record<string, (t: Exercise) => number[]> = {
  'fcf/build:2': (t) => [asked(t)[0] - fact(t, /^Sales this/)],
  'fcf/from-net-income:2': (t) => [fact(t, /^Interest/) / 4],
  'fcf/from-net-income:3': (t) => [fact(t, /^Interest/) * 0.75],
  'fcf/growth:2': (t) => { const [kit, nwc] = pick(t.prompt, /needs ([\d.]+) cents of new equipment and ([\d.]+) cents/), now = row(t, /^Sales this/), next = row(t, /^Sales next/); return [kit + nwc, next[0] - now[0], next[1] - now[1]]; },
  'fcf/growth:3': (t) => { const grown = fact(t, /^Capital/) - fact(t, /^D&A/); return [grown, grown + fact(t, /^Increase/), asked(t)[2] * (grown + fact(t, /^Increase/))]; },
  'fcf/find-the-slip:2': (t) => slipOf(t), 'fcf/find-the-slip:3': (t) => slipOf(t),
  'wacc/blend:2': (t) => [fact(t, /^Share price/) * fact(t, /^Diluted/) + fact(t, /^Debt/), fact(t, /^Interest/) * 0.75, debtOf(t)],
  'wacc/market:2': (t) => { const d = fact(t, /^Debt on/), b = fact(t, /^Equity on/); return [mix(d / (d + b), fact(t, /^Cost of equity/), fact(t, /^Cost of debt/), 0), d / (d + b)]; },
  'wacc/target:2': (t) => [pick(t.prompt, /new debt would cost ([\d.]+%)/)[0] * 0.75],
  'wacc/target:3': (t) => [pick(t.prompt, /new debt would cost ([\d.]+%)/)[0] * 0.75, sum(asked(t).slice(0, 5)) / 5],
  'wacc/moves:2': (t) => [fact(t, /^Debt/) * 0.75],
  'wacc/moves:3': (t) => { const LINES = [/^Risk-free/, /^Beta/, /^Equity risk/, /^Rate lenders/, /^Share of debt/], put = (one: number, all = false) => { const [rf, b, m, k, d] = LINES.map((re, i) => row(t, re)[all || i === one ? 1 : 0]); return mix(d, rf + b * m, k); }, moves = LINES.map((_, i) => (put(i) - put(-1)) * 100); return [...moves, sum(moves), (put(-1, true) - put(-1)) * 100]; },
  'wacc/check:2': (t) => [fact(t, /^Yield/) * 0.75],
  'wacc/whose:3': (t) => { const [one, safe, risky, g] = pick(t.prompt, /one WACC of ([\d.]+%)\..*would have a WACC of ([\d.]+%) and the second ([\d.]+%)\. Both grow ([\d.]+%)/); return [safe - g, risky - g, one - g, t.show!.flatMap((x) => (x.type === 'facts' ? x.items.map((i) => value(i.value)) : []))[0] / (one - g)]; },
  'tv/both:1': (t) => { const p = String(t.prompt), [g] = pick(p, /(?:grows|after that is|from there is) ([\d.]+%)/), [r] = pick(p, /WACC is ([\d.]+%)/); return [r - g]; },
  'tv/both:2': (t) => [fact(t, /^WACC/) - fact(t, /^Growth/), inside(asked(t)[1], fact(t, /^Free cash/), fact(t, /^WACC/))],
  'tv/both:3': (t) => { const [g, m, f, e, r] = pick(t.prompt, /growth of ([\d.]+%) and once with an exit multiple of ([\d.]+x) EBITDA\. In year five it makes (\$[\d,.]+m) of free cash flow and (\$[\d,.]+m) of EBITDA\. WACC is ([\d.]+%)/); return [r - g, inside(m * e, f, r)]; },
  'tv/implied:3': (t) => [fact(t, /^Free cash/) / (pick(t.prompt, /([\d.]+x) EBITDA/)[0] * fact(t, /^EBITDA/))],
  'tv/share:3': (t) => { const [f, g] = pick(t.prompt, /make (\$[\d,.]+m) of free cash flow next year, and that grows ([\d.]+%)/); return [f * (1 + g) ** 5, f * (1 + g) ** 10, pick(t.prompt, /WACC is ([\d.]+%)/)[0] - g]; },
  'tv/set-up:2': (t) => [YEARS[/in year (\w+)/.exec(String(t.prompt))![1]] + 1],
  'tv/last-year:3': (t) => { const [k] = pick(t.prompt, /spend ([\d.]+) times/); return [k * row(t, /^Depr/)[0] - Math.abs(row(t, /^Capital/)[0])]; },
  'capm/cost:2': (t) => [asked(t)[0] * pick(t.prompt, /beta of ([\d.]*\d)/)[0]],
  'capm/cost:3': (t) => { const [[b1, k1], [b2, k2]] = t.show!.flatMap((x) => (x.type === 'table' ? x.rows.map((r) => r.slice(1).map((c) => value(c))) : [])); return [Math.abs(b2 - b1), Math.abs(k2 - k1) * 100]; },
  'capm/peers:3': (t) => [sum(asked(t).slice(0, 5)) / 5],
  'capm/borrow:3': (t) => { const [d] = pick(t.prompt, /to ([\d.]+%) debt/), [kd] = pick(t.prompt, /want ([\d.]+%) then/); return [mix(d, grid(t, /^Cost of equity/)[0], kd)]; },
  'discount/table:1': (t) => [100 / (1 + pick(t.prompt, /WACC is ([\d.]+%)/)[0]), sum(upTo(4).map((k) => grid(t, /^Year/, k - 1)[0]))],
  'discount/table:2': (t) => [sum([1, 3, 5, 7].map((i) => asked(t)[i]))],
  'discount/npv:1': (t) => [grows(t).yearly - 1],
  'discount/npv:2': (t) => [grows(t).all],
  'sens/read:1': (t) => { const { rates, growths, v } = printed(t), [r, g] = pick(t.prompt, /uses ([\d.]+%) WACC and ([\d.]+%) growth/), i = rates.indexOf(r), j = growths.indexOf(g); return [v[i - 1][j] - v[i][j]]; },
  // Nobody can work this one out from the page. It has to fit between its neighbors.
  'sens/read:3': (t) => { const { rates, growths, v } = printed(t), [r, g] = numbers(right(t)), [x] = pick(t.solution.steps.map((s) => s.say).join(' '), /right number is (\$[\d,.]+m)/); v[rates.indexOf(r)][growths.indexOf(g)] = x; return runs(v) ? [x] : []; },
  'sens/rank:2': (t) => { const [now, less, more] = asked(t), [g] = pick(t.prompt, /(?:growing|grows) ([\d.]+%)/), [r] = pick(t.prompt, /WACC is ([\d.]+%)/); return [r - g, r - g - 0.01, less - now, more - now, less / now - 1, 0.01 / (r - g)]; },
  'sens/rank:3': (t) => { const { base, adds, gap } = gains(t), up = 1 + fact(t, /^Sales growth/); return [gap, 0.005 / gap, ...adds, ...adds.map((x) => x / base), ((up + 0.01) / up) ** 5 - 1]; },
  'sens/once:2': (t) => { const [g] = pick(t.prompt, /growing ([\d.]+%)/), [r] = pick(t.prompt, /WACC is ([\d.]+%)/); return [r - g, asked(t)[1] / asked(t)[0]]; },
  'sens/once:3': (t) => { const [x, r] = pick(t.prompt, /pays (\$[\d,.]+m) after tax.*WACC is ([\d.]+%)/); return [x / (1 + r) ** 5]; },
  'levered/shield:3': (t) => [pick(t.prompt, /borrows (\$[\d,.]+m)/)[0] / 4],
  'levered/convert:3': (t) => [fact(t, /^Interest/) * 0.75],
  'discount/mid-year:2': (t) => [asked(t)[2] / (fact(t, /^Forecast/) + fact(t, /^Terminal/)) - 1, Math.sqrt(1 + pick(t.prompt, /WACC is ([\d.]+%)/)[0]) - 1],
};
/** How many times the money of a project grows, over the whole time and per year. */
function grows(t: Exercise): { all: number; yearly: number } {
  const [out, back] = numbers((String(t.prompt).match(/\$[\d,.]*\dm/g) ?? []).join(' ')), n = { one: 1, two: 2, three: 3 }[/(one|two|three) years?/.exec(String(t.prompt))![1]]!;
  return { all: back / out, yearly: (back / out) ** (1 / n) };
}
/** The growth forever at which the growth formula gives this terminal value. */
const inside = (tv: number, last: number, rate: number): number => (tv * rate - last) / (tv + last);
const slipOf = (t: Exercise): number[] => { const [was, now] = numbers(said(t, /^Net working/)); return [row(t, /^Unlevered/)[0] - cash(fact(t, /^EBITDA/), fact(t, /^D&A/), fact(t, /^Capital/), now - was)]; };
const flat = (x: unknown): string[] => (typeof x === 'string' ? [x] : typeof x === 'number' ? [String(x)] : Array.isArray(x) ? x.flatMap(flat) : x && typeof x === 'object' ? Object.entries(x).filter(([k]) => !['traps', 'why', 'id', 'kind', 'unit', 'decimals', 'seconds', 'skill', 'hints', 'solution'].includes(k)).flatMap(([, v]) => flat(v)) : []);
describe('numbers in the words', () => {
  for (const d of all) for (const level of d.levels) it(`${d.id} at level ${level}: each one is on the page, in a sum, an answer or a line of WORDS`, () => {
    const odd = new Set<string>();
    for (const t of cases(d.id.slice(4), level, 40)) {
      const own = WORDS[`${d.id.slice(4)}:${level}`]?.(t) ?? [], known = [...flat(t).flatMap(numbers), ...asked(t), ...t.solution.steps.flatMap((s) => (s.math ? numbers(s.math) : [])), ...own];
      const words = [...(t.hints ?? []), t.solution.answer, t.solution.say ?? '', t.solution.rule ?? '', ...t.solution.steps.map((s) => s.say)].map(String);
      for (const text of words) for (const raw of text.match(NUMBER) ?? []) {
        const x = Math.abs(amount(raw)), give = (half(raw) * 1.02) / (/\d\s?(m|bn)$/i.test(raw) ? 1e6 : 1) + 1e-9;
        if ((/^\d+$/.test(raw) && x <= 12) || known.some((k) => Math.abs(Math.abs(k) - x) <= give || Math.abs(1 - k - x) <= 1e-9)) continue;
        odd.add(`${raw} in "${text}"`);
      }
    }
    expect([...odd].slice(0, 4)).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------ free cash flow

/** EBITDA down to cash, in one line. */
const cash = (ebitda: number, da: number, capex: number, tied: number, tax = 0.25): number => (ebitda - da) * (1 - tax) + da - capex - tied;
describe('free cash flow', () => {
  it('build: from EBITDA, from sales, and from a table with lines that do not belong', () => {
    same('fcf/build', 1, (t) => { const [e] = grid(t, /^EBITDA/), [d] = grid(t, /^Less: D&A/), [c] = grid(t, /capital spending/), [w] = grid(t, /working capital/); return [e - d, (e - d) / 4, d, cash(e, d, c, w)]; });
    same('fcf/build', 2, (t) => {
      const s = fact(t, /^Sales this/), next = s * (1 + fact(t, /^Sales growth/)), [m, d, c, w] = [/^EBITDA/, /^D&A/, /^Capital/, /^Net working/].map((re) => fact(t, re));
      return [next, next * m, next * d, next * (m - d), (next * (m - d)) / 4, next * c, (next - s) * w, cash(next * m, next * d, next * c, (next - s) * w)];
    });
    same('fcf/build', 3, (t) => {
      const [, ...e] = row(t, /^EBITDA/), [, ...p] = row(t, /^Pay in stock/), [, ...d] = row(t, /^D&A/), [, ...c] = row(t, /^Capital/), w = row(t, /^Net working/), two = (f: (i: number) => number) => [f(0), f(1)];
      return [...two((i) => e[i] - p[i]), ...two((i) => e[i] - p[i] - d[i]), ...two((i) => (e[i] - p[i] - d[i]) / 4), ...two((i) => w[i + 1] - w[i]), ...two((i) => cash(e[i] - p[i], d[i], c[i], w[i + 1] - w[i]))];
    });
  });
  it('from net income, and from cash flow from operations', () => {
    const f = (t: Exercise) => ({ d: fact(t, /^D&A/), c: fact(t, /^Capital/), w: fact(t, /^Increase/) });
    same('fcf/from-net-income', 1, (t) => { const { d, c, w } = f(t); return [fact(t, /^Net income/) + d - c - w]; });
    same('fcf/from-net-income', 2, (t) => { const { d, c, w } = f(t), ebit = fact(t, /^Net income/) / 0.75 + fact(t, /^Interest/); return [ebit * 0.75, cash(ebit + d, d, c, w)]; });
    same('fcf/from-net-income', 3, (t) => { const all = fact(t, /^Cash flow/) + fact(t, /^Interest/) * 0.75 - fact(t, /^Capital/); return [all - fact(t, /^Stock pay/), all]; });
  });
  it('what counts: a key written by hand', () => {
    const KEY: [RegExp, string][] = [[/of depreciation$|amortization/, 'add'], [/owe .* less|Suppliers are owed .* more|in advance/, 'add'], [/machines|trucks|Inventory is up|owe .* more/, 'take'], [/interest|loan|dividends|shares/, 'out']];
    for (const level of [1, 2] as const) for (const t of cases('fcf/what-counts', level)) {
      if (t.kind !== 'sort') throw new Error('not a sort');
      for (const c of t.cards) { const [a, b] = numbers(c.text), want = /^Net working/.test(c.text) ? (b < a ? 'add' : 'take') : KEY.find(([re]) => re.test(c.text))?.[1]; expect(c.bin, c.text).toBe(want); }
      const text = t.cards.map((c) => c.text).join('|');
      expect(/owe \S+ more/.test(text) && /owe \S+ less/.test(text), text).toBe(false);
    }
  });
  it('growth: what new sales take, and what the growth money earns', () => {
    same('fcf/growth', 2, (t) => { const [kit, nwc] = pick(t.prompt, /needs ([\d.]+) cents of new equipment and ([\d.]+) cents/).map((x) => x / 100), now = row(t, /^Sales this/), next = row(t, /^Sales next/), e = row(t, /^EBITDA/), d = row(t, /^D&A/); return [0, 1].map((i) => cash(e[i], d[i], d[i] + kit * (next[i] - now[i]), nwc * (next[i] - now[i]))); });
    same('fcf/growth', 3, (t) => { const e = fact(t, /^EBITDA/), d = fact(t, /^D&A/), c = fact(t, /^Capital/), w = fact(t, /^Increase/), [adds] = pick(t.prompt, /add (\$[\d.]+m) of EBIT/); return [cash(e, d, c, w), (e - d) * 0.75, (adds * 0.75) / (c - d + w)]; });
    for (const t of cases('fcf/growth', 3)) expect(t.solution.answer).toContain(asked(t)[2] > fact(t, /^WACC/) ? 'above' : 'below');
  });
  it('find the slip: the draft is off by just what the right option says, and no other option fits', () => {
    for (const level of [2, 3] as const) {
      const kinds = new Set<string>();
      for (const t of cases('fcf/find-the-slip', level, 60)) {
        const e = fact(t, /^EBITDA/), d = fact(t, /^D&A/), i = fact(t, /^Interest/), c = fact(t, /^Capital/), [was, now] = numbers(said(t, /^Net working/)), loan = fact(t, /^Paid back/), good = cash(e, d, c, now - was);
        const off: [RegExp, number][] = [[/on EBITDA/, -d / 4], [/wrong way/, 2 * (now - was)], [/never put back/, -d], [/spending is missing/, c], [/^Interest was/, -i * 0.75], [/whole balance/, -was], [/counts interest/, i / 4], [/^A loan/, -loan], [/^Nothing/, 0]];
        const says = (o: string) => off.find(([re]) => re.test(o))![1], draft = row(t, /^Unlevered/)[0];
        if (t.kind !== 'choice') throw new Error('not a choice');
        near(draft - good, says(right(t)), `${right(t)} at ${t.prompt}`);
        for (const o of t.options) if (!o.correct) expect(Math.abs(says(o.text) - (draft - good)), `"${o.text}" would also explain it`).toBeGreaterThan(0.4);
        const lines = t.show!.flatMap((b) => (b.type === 'table' ? b.rows : [])), parts = lines.filter((r) => !/^EBIT$|^Unlevered/.test(String(r[0])));
        near(sum(parts.map((r) => r[1] as number)), draft, 'the draft adds up');
        kinds.add(right(t));
      }
      expect(kinds.size).toBeGreaterThanOrEqual(5);
    }
  });
});

// ------------------------------------------------------------------------------------------------ WACC

/** Equity's share times its cost, plus debt's share times its cost less tax. */
const mix = (d: number, ke: number, kd: number, tax = 0.25): number => (1 - d) * ke + d * kd * (1 - tax);
const middle = (xs: number[]): number => [...xs].sort((a, b) => a - b)[(xs.length - 1) / 2];
/** The one option that fits, and how far off the others are. */
const only = (t: Exercise, fits: (text: string) => boolean): void => { if (t.kind !== 'choice') throw new Error('not a choice'); for (const o of t.options) expect(fits(String(o.text)), `"${o.text}" at ${t.prompt}`).toBe(!!o.correct); };
describe('WACC', () => {
  it('blend: from a sentence, from a list of facts, and with preferred stock', () => {
    same('wacc/blend', 1, (t) => {
      const p = String(t.prompt), kd = pick(p, /(?:and charge|Debt costs|Lenders charge .*?) ([\d.]+%)/)[0], ke = pick(p, /(?:who want|equity costs|shareholders expect) ([\d.]+%)/)[0], d = pick(p, /(?:the other|By value it is|is) ([\d.]+%)(?= and charge| debt)/)[0];
      return [kd * 0.75, mix(d, ke, kd)];
    });
    same('wacc/blend', 2, (t) => { const e = fact(t, /^Share price/) * fact(t, /^Diluted/), d = fact(t, /^Debt/), ke = fact(t, /^Risk-free/) + fact(t, /^Beta/) * fact(t, /^Equity risk/); return [ke, e / (e + d), mix(d / (e + d), ke, fact(t, /^Interest/))]; });
    same('wacc/blend', 3, (t) => {
      const [ke, kd] = pick(t.prompt, /want ([\d.]+%)\. New debt would cost ([\d.]+%)/), [paid, price] = pick(t.prompt, /pays (\$[\d.]+) a year, and trades at (\$[\d.]+)/), [e, d, p] = [/^Equity/, /^Debt/, /^Preferred/].map((re) => labeled(t, re)), all = e + d + p;
      return [e / all, d / all, kd * 0.75, p / all, paid / price, (e * ke + d * kd * 0.75 + p * (paid / price)) / all];
    });
  });
  it('market: the shares count at their price, and old bonds at today’s price and yield', () => {
    same('wacc/market', 2, (t) => { const d = fact(t, /^Debt on/), e = fact(t, /^Share price/) * fact(t, /^Diluted/); return [d / (d + e), mix(d / (d + e), fact(t, /^Cost of equity/), fact(t, /^Cost of debt/), 0)]; });
    same('wacc/market', 3, (t) => { const [cents, y] = pick(t.prompt, /trade at (\d+) cents on the dollar, which is a yield of ([\d.]+%)/), d = (fact(t, /^Bonds/) * cents) / 100, e = fact(t, /^Share price/) * fact(t, /^Diluted/); return [d, y * 0.75, mix(d / (d + e), fact(t, /^Cost of equity/), y)]; });
    // The price, the coupon, the yield and the years left have to belong together: discount every payment.
    for (const t of cases('wacc/market', 3)) { const [coupon, years, cents, y] = pick(t.prompt, /with a ([\d.]+%) coupon\. They have (\d+) years left and trade at (\d+) cents on the dollar, which is a yield of ([\d.]+%)/); let worth = 100 / (1 + y) ** years; for (let i = 1; i <= years; i++) worth += (100 * coupon) / (1 + y) ** i; expect(Math.abs(worth - cents), t.prompt).toBeLessThan(0.15); }
  });
  it('target: the median of what similar companies carry', () => {
    for (const level of [2, 3] as const) same('wacc/target', level, (t) => {
      if (t.kind !== 'grid') throw new Error('not a grid');
      const shares = t.rows.slice(0, -2).map((r) => { const [d, e] = r.cells.slice(0, 2).map((c) => (typeof c === 'object' && 'given' in c ? c.given : NaN)); return d / (d + e); }), [ke, kd] = pick(t.prompt, /would want ([\d.]+%), new debt would cost ([\d.]+%)/), d = middle(shares);
      return [...shares, d, mix(d, ke, kd)];
    });
  });
  it('moves: every piece of news, worked through from the inputs shown', () => {
    for (const t of cases('wacc/moves', 2)) {
      if (t.kind !== 'match') throw new Error('not a match');
      const d = fact(t, /^Debt/), rf = fact(t, /^Risk/), b = fact(t, /^Beta/), p = fact(t, /^Equity risk/), k = fact(t, /^Lenders/), now = mix(d, rf + b * p, k), to = (s: string): number => pick(s, / to ([\d.]+%?)$/)[0], sign = (s: string): number => (/rise|more/.test(s) ? 0.01 : -0.01);
      near(pick(t.prompt, /is ([\d.]+%) today/)[0], Number(now.toFixed(6)), t.prompt);
      const after = (s: string): number => (/^Treasury/.test(s) ? mix(d, rf + sign(s) + b * p, k + sign(s)) : /^Lenders/.test(s) ? mix(d, rf + b * p, k + sign(s)) : /premium/.test(s) ? mix(d, rf + b * to(s), k) : /beta/.test(s) ? mix(d, rf + to(s) * p, k) : /tax rate/.test(s) ? mix(d, rf + b * p, k, to(s)) : NaN);
      for (const x of t.pairs) { const [, way, size] = /^(Up|Down) ([\d.]+) points?$/.exec(String(x.right))!; near((way === 'Up' ? 1 : -1) * Number(size), Number(((after(String(x.left)) - now) * 100).toFixed(6)), `${x.left}`); }
    }
    for (const t of cases('wacc/moves', 3)) {
      const now = (i: number) => (re: RegExp) => row(t, re)[i], put = (f: (re: RegExp) => number) => mix(f(/^Share of debt/), f(/^Risk-free/) + f(/^Beta/) * f(/^Equity risk/), f(/^Rate lenders/)), was = put(now(0));
      const LINE: [RegExp, RegExp][] = [[/risk-free/, /^Risk-free/], [/beta/, /^Beta/], [/premium/, /^Equity risk/], [/lenders/, /^Rate lenders/], [/share of debt/, /^Share of debt/]];
      const by = LINE.map(([, own]) => Math.abs(put((re) => row(t, re)[String(re) === String(own) ? 1 : 0]) - was)), top = by.indexOf(Math.max(...by));
      expect(Math.abs(row(t, /^WACC/)[1] - put(now(1)))).toBeLessThan(5.1e-5);
      only(t, (o) => LINE[top][0].test(o));
    }
  });
  it('check: the one that lies where it must, and the slip that gives the analyst’s number', () => {
    for (const t of cases('wacc/check', 1)) { const e = fact(t, /^Equity/), ke = fact(t, /^Cost of equity/), kd = fact(t, /^Cost of debt/); near(kd, fact(t, /^Interest/) * 0.75, 'after tax'); only(t, (o) => Math.abs(numbers(o)[0] - (e * ke + (1 - e) * kd)) < 1e-6); }
    for (const t of cases('wacc/check', 2)) {
      const e = fact(t, /^Shares/), book = fact(t, /^Equity on/), d = fact(t, /^Debt/), ke = fact(t, /^Cost/), y = fact(t, /^Yield/), old = fact(t, /^Coupon/), s = d / (d + e), [got] = pick(t.prompt, /comes to ([\d.]+%)/);
      const MADE: [RegExp, number][] = [[/^Nothing/, mix(s, ke, y)], [/^Forgot/, mix(s, ke, y, 0)], [/balance sheet/, mix(d / (d + book), ke, y)], [/coupon/, mix(s, ke, old)], [/cost of equity as well/, mix(s, ke * 0.75, y)], [/^Swapped/, mix(1 - s, ke, y)]];
      only(t, (o) => Math.abs(MADE.find(([re]) => re.test(o))![1] - got) < 6e-5);
    }
  });
  it('whose: the rate follows the risk of the cash', () => {
    same('wacc/whose', 2, (t) => { const [ours, theirs, cash, g] = pick(t.prompt, /WACC of ([\d.]+%)\..*WACC of ([\d.]+%)\..* make (\$[\d,.]+m) of.*growing ([\d.]+%)/); return [cash / (theirs - g), cash / (ours - g) - cash / (theirs - g)]; });
    same('wacc/whose', 3, (t) => { const [one, safe, risky, g] = pick(t.prompt, /one WACC of ([\d.]+%)\..*would have a WACC of ([\d.]+%) and the second ([\d.]+%)\. Both grow ([\d.]+%)/), [a, b] = t.show!.flatMap((x) => (x.type === 'facts' ? x.items.map((i) => value(i.value)) : [])); return [a / (safe - g), b / (risky - g), b / (one - g) - b / (risky - g)]; });
  });
});

// ------------------------------------------------------------------------------------------------ terminal value

/** A cash flow, grown once, that grows forever. */
const forever = (last: number, g: number, r: number): number => (last * (1 + g)) / (r - g);
const YEARS: Record<string, number> = { five: 5, six: 6, seven: 7, eight: 8, ten: 10 };
/** The sum printed on an option, worked out. */
const formula = (text: string): number => (worked(text.replace(/[{}]/g, '')) ?? NaN) / 1e6;
describe('terminal value', () => {
  it('both: from growth, from a multiple, and down to a share', () => {
    same('tv/both', 1, (t) => {
      const p = String(t.prompt), [f] = pick(p, /(\$[\d,.]+m)/), [g] = pick(p, /(?:grows|after that is|from there is) ([\d.]+%)/), [r] = pick(p, /WACC is ([\d.]+%)/);
      return [f * (1 + g), forever(f, g, r)];
    });
    same('tv/both', 2, (t) => { const n = YEARS[/year (\w+)/.exec(String(t.prompt))![1]], tv = forever(fact(t, /^Free cash/), fact(t, /^Growth/), fact(t, /^WACC/)); return [tv, fact(t, /^EBITDA/) * fact(t, /^Exit/), tv / (1 + fact(t, /^WACC/)) ** n]; });
    same('tv/both', 3, (t) => {
      const [g, m, f, e, r, shares] = pick(t.prompt, /growth of ([\d.]+%) and once with an exit multiple of ([\d.]+x) EBITDA\. In year five it makes (\$[\d,.]+m) of free cash flow and (\$[\d,.]+m) of EBITDA\. WACC is ([\d.]+%), and there are (\d+)m/), first = grid(t, /^Forecast years/)[0], owed = grid(t, /^Less: net debt/)[0], two = (h: (tv: number) => number) => [h(forever(f, g, r)), h(m * e)], now = (tv: number) => tv / (1 + r) ** 5;
      return [...two((x) => x), ...two(now), ...two((x) => now(x) + first), ...two((x) => (now(x) + first - owed) / shares * 1)];
    });
  });
  it('implied: growth to a multiple, and a multiple to growth', () => {
    same('tv/implied', 2, (t) => { const tv = forever(fact(t, /^Free cash/), fact(t, /^Growth/), fact(t, /^WACC/)); return [tv, tv / fact(t, /^EBITDA/)]; });
    // The growth is right if the growth formula gives the multiple back.
    for (const t of cases('tv/implied', 3)) {
      const [m] = pick(t.prompt, /([\d.]+x) EBITDA/), e = fact(t, /^EBITDA/), f = fact(t, /^Free cash/), r = fact(t, /^WACC/), [g, steady] = asked(t);
      near(forever(f, g, r) / e, m, String(t.prompt)); near(steady, forever(f, 0.03, r) / e, String(t.prompt));
      expect(t.solution.steps.some((s) => /too high for a company/.test(s.say)), `${g}`).toBe(g > 0.04);
    }
  });
  it('share: in today’s money, and the same value however long the forecast is', () => {
    same('tv/share', 2, (t) => { const label = t.show!.flatMap((b) => (b.type === 'facts' ? b.items.map((i) => i.label) : [])).find((l) => /^Terminal/.test(l))!, n = numbers(label)[0], now = fact(t, /^Terminal/) / (1 + fact(t, /^WACC/)) ** n, first = fact(t, /^Forecast/); return [now, now + first, now / (now + first)]; });
    same('tv/share', 3, (t) => {
      const [f, g, r] = pick(t.prompt, /make (\$[\d,.]+m) of free cash flow next year, and that grows ([\d.]+%) a year forever\. WACC is ([\d.]+%)/), ev = f / (r - g), two = (h: (n: number) => number) => [h(5), h(10)], tv = (n: number) => (f * (1 + g) ** n) / (r - g), now = (n: number) => tv(n) / (1 + r) ** n;
      grid(t, /^Forecast years/).forEach((x, k) => { let all = 0; for (let y = 1; y <= [5, 10][k]; y++) all += (f * (1 + g) ** (y - 1)) / (1 + r) ** y; near(x, all, 'the forecast years'); });
      return [...two(tv), ...two(now), ev, ev, ...two((n) => now(n) / ev)];
    });
  });
  it('set-up: every option’s sum is worked out, and one of them is right', () => {
    for (const t of cases('tv/set-up', 1)) { const p = String(t.prompt), [f] = pick(p, /(\$[\d,.]+m)/), [g] = pick(p, /growing ([\d.]+%)/), [r] = pick(p, /WACC is ([\d.]+%)/); only(t, (o) => Math.abs(formula(o) / forever(f, g, r) - 1) < 1e-6); }
    const kinds = new Set<string>();
    for (const t of cases('tv/set-up', 2, 60)) {
      const p = String(t.prompt), [e, f] = pick(p, /makes (\$[\d,.]+m) of EBITDA and (\$[\d,.]+m) of free/), n = YEARS[/in year (\w+)/.exec(p)![1]], [r] = pick(p, /WACC is ([\d.]+%)/), mid = /from the middle/.test(p), growth = /grows ([\d.]+%)/.exec(p);
      const want = growth ? forever(f, read(growth[1]), r) / (1 + r) ** (mid ? n - 0.5 : n) : (e * pick(p, /multiple of ([\d.]+x)/)[0]) / (1 + r) ** n;
      kinds.add(`${mid}${!!growth}`); only(t, (o) => Math.abs(formula(o) / want - 1) < 1e-6);
    }
    expect(kinds.size).toBe(4);
  });
  it('last year: a key written by hand, and what one odd year does to the value', () => {
    const FINE = /grows (2|2\.5|3)% a year|1\.[12] times depreciation|grows along with|average over ten|full 25%|Repairs|come down to|close to their/, NOT = /grows [6-9]% a year|only \d+% of depreciation|shrinks|best it has|earlier years|sold some land|still growing|ten-year high/;
    for (const level of [1, 2] as const) for (const t of cases('tv/last-year', level)) { if (t.kind !== 'sort') throw new Error('not a sort'); for (const c of t.cards) { expect([FINE.test(c.text), NOT.test(c.text)].filter(Boolean).length, c.text).toBe(1); expect(c.bin, c.text).toBe(FINE.test(c.text) ? 'fine' : 'not'); } }
    same('tv/last-year', 3, (t) => { const [k, g, r] = pick(t.prompt, /spend ([\d.]+) times its depreciation\..*grows ([\d.]+%) a year, and WACC is ([\d.]+%)/), v = (re: RegExp) => Math.abs(row(t, re)[0]), draft = cash(v(/^EBITDA/), v(/^Depr/), v(/^Capital/), v(/^Increase/)), normal = cash(v(/^EBITDA/), v(/^Depr/), k * v(/^Depr/), v(/^Increase/)); near(row(t, /^Unlevered/)[0], draft, 'the draft adds up'); return [normal, forever(normal, g, r), forever(draft, g, r) - forever(normal, g, r)]; });
  });
});

// ------------------------------------------------------------------------------------------------ CAPM and beta

/** Debt into a beta, and out of it, at a 25% tax rate. */
const withDebt = (business: number, de: number): number => business * (1 + 0.75 * de);
const without = (beta: number, de: number): number => beta / (1 + 0.75 * de);
describe('CAPM and beta', () => {
  it('cost: with the premium, with the market’s return, and backwards from two companies', () => {
    same('capm/cost', 1, (t) => { const p = String(t.prompt), [rf] = pick(p, /(?:bond pays|Risk-free is|risk-free rate of) ([\d.]+%)/), [m] = pick(p, /(?:people want|premium is|premium of) ([\d.]+%)/), [b] = pick(p, /beta of(?: .*?)? (?:is )?([\d.]*\d)/); return [rf + b * m]; });
    same('capm/cost', 2, (t) => { const p = String(t.prompt), [m] = pick(p, /(?:as a whole to return|market returns|expects) ([\d.]+%)/), [rf] = pick(p, /(?:bond pays|Treasuries are at|risk-free rate is) ([\d.]+%)/), [b] = pick(p, /beta of ([\d.]*\d)/); return [m - rf, rf + b * (m - rf)]; });
    same('capm/cost', 3, (t) => { const [[b1, k1], [b2, k2]] = t.show!.flatMap((x) => (x.type === 'table' ? x.rows.map((r) => r.slice(1).map((c) => value(c))) : [])), [b] = pick(t.prompt, /beta of ([\d.]*\d)/), slope = (k2 - k1) / (b2 - b1), start = k1 - b1 * slope; return [slope, start, start + b * slope]; });
  });
  it('relever: out with their debt, in with yours', () => {
    same('capm/relever', 1, (t) => { const p = String(t.prompt), [b] = pick(p, /beta (?:of|is) ([\d.]*\d)/), [de] = pick(p, /(?:worth|ratio of|debt is) ([\d.]+%)/); return [without(b, de)]; });
    same('capm/relever', 2, (t) => { const p = String(t.prompt), [b] = pick(p, /(?:has a beta of|It is) ([\d.]*\d)/), [theirs] = pick(p, /debt worth ([\d.]+%) of its equity/), ours = /has (?:no debt|none)/.test(p) ? 0 : pick(p, /(?:\. .*? has debt worth|and .*? has) ([\d.]+%)(?: of its equity)?\. The tax/)[0], bare = without(b, theirs); return [bare, withDebt(bare, ours)]; });
    same('capm/relever', 3, (t) => { const [d] = pick(t.prompt, /debt at ([\d.]+%) of its total/), bare = without(fact(t, /^Beta/), fact(t, /^Its debt/) / fact(t, /^Its equity/)), de = d / (1 - d), b = withDebt(bare, de); return [bare, de, b, fact(t, /^Risk/) + b * fact(t, /^Equity risk/)]; });
  });
  it('peers: unlever each, take the middle one, relever', () => {
    for (const level of [2, 3] as const) same('capm/peers', level, (t) => {
      const [own] = pick(t.prompt, /which is ([\d.]+%) of its equity/), bare = t.show!.flatMap((x) => (x.type === 'table' ? x.rows.map((r) => r.slice(1).map((c) => value(c))) : [])).map((g) => without(g[0], g.length === 3 ? g[1] / g[2] : g[1]));
      return [...bare, middle(bare), withDebt(middle(bare), own)];
    });
  });
  it('borrow: the equity gets riskier, and WACC moves less than people hope', () => {
    same('capm/borrow', 2, (t) => { const [de, rf, m] = pick(t.prompt, /worth ([\d.]+%) of its equity.*rate is ([\d.]+%), the premium ([\d.]+%)/), [b] = grid(t, /^Beta/), b2 = withDebt(b, de); return [b2, rf + b * m, rf + b2 * m]; });
    let less = 0, more = 0;
    same('capm/borrow', 3, (t) => {
      const p = String(t.prompt), from = /from no debt/.test(p) ? 0 : pick(p, /from ([\d.]+%) debt/)[0], [to] = pick(p, /to ([\d.]+%) debt/), [now] = pick(p, /charge ([\d.]+%)/), [then] = pick(p, /would want ([\d.]+%) then/), [b, rf, m] = pick(p, /beta is ([\d.]*\d) today\. The risk-free rate is ([\d.]+%), the premium ([\d.]+%)/);
      const de = to / (1 - to), b2 = withDebt(without(b, from / (1 - from)), de), ke = rf + b * m, ke2 = rf + b2 * m, w = [mix(from, ke, now), mix(to, ke2, then)];
      if (w[1] < w[0]) less++; else more++;
      const say = String(t.solution.answer); expect(/goes down/.test(say), say).toBe(w[1] < w[0] - 5e-5); expect(/goes up/.test(say), say).toBe(w[1] > w[0] + 5e-5);
      return [de, b2, ke, ke2, then * 0.75, ...w];
    });
    expect(less).toBeGreaterThan(5); expect(more).toBeGreaterThan(0);
  });
  it('what raises beta: a key written by hand', () => {
    const KEY: Record<string, RegExp> = { high: /airline|builder|steel|luxury|chip|car maker|staffing/, low: /utility|supermarket|toothpaste|trash|insulin|baby/, up: /borrows to buy|robots|sells its water|drop their yearly/, down: /pays off its loans|buys a water|sign ten-year|stops owning/, same: /fire|lawsuit|chief executive|large order|auditor/ };
    for (const level of [1, 2] as const) for (const t of cases('capm/what-raises', level)) { if (t.kind !== 'sort') throw new Error('not a sort'); for (const c of t.cards) expect((level === 1 ? ['high', 'low'] : ['up', 'down', 'same']).filter((k) => KEY[k].test(c.text)), c.text).toEqual([c.bin]); }
  });
});

// ------------------------------------------------------------------------------------------------ discounting

const COUNT: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
/** What an offer is worth today, from its words. */
function offer(text: string, r: number): number {
  const [x] = numbers(text), years = /(?:in|for) (\w+) years?/.exec(text), n = years ? COUNT[years[1]] : 0;
  if (/today$/.test(text)) return x;
  if (/growing/.test(text)) return x / (r - pick(text, /growing ([\d.]+%)/)[0]);
  if (/a year forever, starting in a year$/.test(text)) return x / r;
  if (/a year for/.test(text)) return sum(upTo(n).map((k) => x / (1 + r) ** k));
  return x / (1 + r) ** n;
}
describe('discounting', () => {
  it('table: with the factors given, without them, and from the middle of the year', () => {
    const rate = (t: Exercise) => pick(t.prompt, /WACC is ([\d.]+%)/)[0], flows = (t: Exercise, n: number) => upTo(n).map((k) => grid(t, /^Year/, k - 1)[0]);
    same('discount/table', 1, (t) => { const r = rate(t), worth = flows(t, 4).map((f, k) => f / (1 + r) ** (k + 1)); upTo(4).forEach((k) => expect(Math.abs(grid(t, /^Year/, k - 1)[1] - (1 + r) ** -k)).toBeLessThan(5.1e-4)); return [...worth, sum(worth)]; });
    const cashOf = (t: Exercise, n: number) => [...upTo(n).map((k) => labeled(t, /^Year/, k - 1)), labeled(t, /^Terminal/)];
    same('discount/table', 2, (t) => { const r = rate(t), cash = cashOf(t, 4), f = [1, 2, 3, 4, 4].map((k) => (1 + r) ** -k); return [...cash.flatMap((x, i) => [f[i], x * f[i]]), sum(cash.map((x, i) => x * f[i]))]; });
    const seen = new Set<number>();
    same('discount/table', 3, (t) => { const r = rate(t), cash = cashOf(t, 3), end = /from the growth formula/.test(String(t.prompt)) ? 2.5 : 3, at = [0.5, 1.5, 2.5, end]; seen.add(end); return [...cash.flatMap((x, i) => [at[i], x / (1 + r) ** at[i]]), sum(cash.map((x, i) => x / (1 + r) ** at[i]))]; });
    expect(seen.size).toBe(2);
  });
  it('mid-year: what moves by half a year, and what a short first year does', () => {
    same('discount/mid-year', 2, (t) => { const [r] = pick(t.prompt, /WACC is ([\d.]+%)/), up = Math.sqrt(1 + r), a = fact(t, /^Forecast/) * up, b = fact(t, /^Terminal/) * (/growth formula/.test(String(t.prompt)) ? up : 1); return [a, b, a + b]; });
    same('discount/mid-year', 3, (t) => { const left = { 'March 31': 9 / 12, 'June 30': 6 / 12, 'September 30': 3 / 12 }[/Today is (\w+ \d+)/.exec(String(t.prompt))![1]]!, [now, next, r] = pick(t.prompt, /make (\$[\d,.]+m) of.* and (\$[\d,.]+m) in the next one.*WACC is ([\d.]+%)/); return [now * left, left / 2, left + 0.5, (now * left) / (1 + r) ** (left / 2) + next / (1 + r) ** (left + 0.5)]; });
  });
  it('NPV and IRR: one project, and a choice between two', () => {
    const read = (t: Exercise) => { const p = String(t.prompt); return { cash: (p.match(/\$[\d,.]+m/g) ?? []).map(amount), r: pick(p, /([\d.]+%)/)[0], n: COUNT[/(one|two|three) years?/.exec(p)?.[1] ?? 'one'] }; };
    same('discount/npv', 1, (t) => { const { cash: [out, back], r, n } = read(t); return [back / (1 + r) ** n, back / (1 + r) ** n - out]; });
    same('discount/npv', 2, (t) => { const { cash: [out, back], r, n } = read(t); return [(back / out) ** (1 / n) - 1, back / (1 + r) ** n - out]; });
    for (const level of [1, 2] as const) for (const t of cases('discount/npv', level)) expect(/Do it/.test(String(t.solution.answer)), String(t.solution.answer)).toBe(asked(t)[1] > 0);
    same('discount/npv', 3, (t) => { const { cash: [a, a1, b, b1], r } = read(t), worth = [a1 / (1 + r) - a, b1 / (1 + r) - b]; expect(worth[1]).toBeGreaterThan(worth[0]); expect(a1 / a).toBeGreaterThan(b1 / b); return [a1 / a - 1, worth[0], b1 / b - 1, worth[1]]; });
  });
  it('order: every offer in today’s money, and the largest sum is never the best', () => {
    for (const level of [1, 2] as const) for (const t of cases('discount/order', level)) {
      if (t.kind !== 'order') throw new Error('not an order');
      const [r] = pick(t.prompt, /(?:earns?) ([\d.]+%)/), worth = t.items.map((x) => offer(String(x), r));
      worth.forEach((w, i) => { if (i) expect(worth[i - 1] / w, `${t.items[i - 1]} before ${t.items[i]} at ${r}`).toBeGreaterThan(1.04); });
      if (level === 1) expect(Math.max(...t.items.map((x) => numbers(String(x))[0]))).toBeGreaterThan(numbers(String(t.items[0]))[0]);
    }
  });
  it('quick: each line worked out from its own words', () => {
    const themes = new Set<string>();
    for (const level of [1, 2] as const) for (const t of cases('discount/quick', level, 60)) {
      if (t.kind !== 'rapid') throw new Error('not a round');
      themes.add(/This round: (.*?)\./.exec(String(t.prompt))![1]);
      for (const { answer } of t.items) expect(t.items.filter((x) => x.answer === answer).length, 'the same answer again and again').toBeLessThan(3);
      for (const { ask, answer } of t.items) {
        const r = pick(ask, /(?:at|want) ([\d.]+%)/.test(ask) ? /(?:at|want) ([\d.]+%)/ : /(.*)/)[0], [x, y] = numbers(ask), n = COUNT[/(one|two) years?/.exec(ask)?.[1] ?? 'one'];
        const want = /first one today/.test(ask) ? x / r + x : /growing/.test(ask) ? x / (r - pick(ask, /growing ([\d.]+%)/)[0]) : /The return$/.test(ask) ? y / x : /Growth needed$/.test(ask) ? r - y / x : /today, after/.test(ask) ? x * (1 + r) ** n : /forever/.test(ask) ? x / r : x / (1 + r) ** n;
        near(answer, want, ask);
      }
    }
    expect(themes.size).toBe(7);
  });
});

// ------------------------------------------------------------------------------------------------ sensitivities

/** A printed table: the rates down the side, the growth rates across the top, and the values. */
function printed(t: Exercise): { rates: number[]; growths: number[]; v: number[][] } {
  const b = t.show!.find((x) => x.type === 'table'); if (!b || b.type !== 'table') throw new Error('no table');
  return { rates: b.rows.map((r) => value(r[0])), growths: b.head!.slice(1).map((h) => numbers(h)[0]), v: b.rows.map((r) => r.slice(1).map((c) => value(c))) };
}
/** Down a column value falls, and across a row it rises. True when that holds without one cell. */
const runs = (v: number[][], out?: [number, number]): boolean => {
  const at = (i: number, j: number) => (out && out[0] === i && out[1] === j ? NaN : v[i][j]), falls = (xs: number[]) => xs.filter((x) => !Number.isNaN(x)).every((x, i, all) => i === 0 || x < all[i - 1]);
  return v[0].every((_, j) => falls(v.map((__, i) => at(i, j)))) && v.every((r, i) => falls(r.map((_, j) => at(i, j)).reverse()));
};
/** What each of the four changes adds, from a small model written here. */
function gains(t: Exercise): { base: number; adds: number[]; gap: number } {
  if (t.kind !== 'order') throw new Error('not an order');
  const f = { sales: fact(t, /^Sales this/), up: fact(t, /^Sales growth/), m: fact(t, /^EBITDA/), da: fact(t, /^D&A/), cx: fact(t, /^Capital/), tax: fact(t, /^Tax/), g: fact(t, /^Growth/), r: fact(t, /^WACC/) };
  const worth = (x: typeof f): number => { let s = x.sales, v = 0, last = 0; for (let y = 1; y <= 5; y++) { s *= 1 + x.up; last = cash(s * x.m, s * x.da, s * x.cx, 0, x.tax); v += last / (1 + x.r) ** y; } return v + (last * (1 + x.g)) / (x.r - x.g) / (1 + x.r) ** 5; }, base = worth(f);
  const adds = t.items.map((i) => { const s = String(i); return /^WACC/.test(s) ? worth({ ...f, r: f.r - 0.01 }) - base : /^Growth after/.test(s) ? worth({ ...f, g: f.g + 0.005 }) - base : /margin/.test(s) ? worth({ ...f, m: f.m + 0.01 }) - base : /^Sales grow/.test(s) ? worth({ ...f, up: f.up + 0.01 }) - base : /^The tax/.test(s) ? worth({ ...f, tax: f.tax - 0.05 }) - base : numbers(s)[0] / (1 + f.r); });
  return { base, adds, gap: f.r - f.g };
}
describe('sensitivities', () => {
  it('which way: a key written by hand', () => {
    const KEY: Record<string, RegExp> = { up: /two weeks sooner|tax rate is cut|margin is a point|grows faster after|more depreciation on its tax|Suppliers let/, down: /WACC goes up|more on equipment|inventory|Wages go up|month longer to pay|larger premium|beta goes up/, none: /dividend|splits its stock|sells new shares|goodwill|buys back|in its own books/ };
    for (const level of [1, 2] as const) for (const t of cases('sens/which-way', level)) { if (t.kind !== 'sort') throw new Error('not a sort'); for (const c of t.cards) expect(c.bin === 'up' && /Suppliers/.test(c.text) ? ['up'] : Object.keys(KEY).filter((k) => KEY[k].test(c.text)), c.text).toEqual([c.bin]); }
  });
  it('read: the cells, the market price, and the one that cannot be right', () => {
    same('sens/read', 1, (t) => {
      const { rates, growths, v } = printed(t), [r, g] = pick(t.prompt, /uses ([\d.]+%) WACC and ([\d.]+%) growth/), i = rates.indexOf(r), j = growths.indexOf(g); if (t.kind !== 'number') throw new Error('');
      const [r2, g2] = pick(t.fields[0].label, /at ([\d.]+%) WACC and ([\d.]+%) growth/); expect(runs(v)).toBe(true);
      return [v[rates.indexOf(r2)][growths.indexOf(g2)], v[i][j] - v[i + 1][j], v[i][j + 1] - v[i][j]];
    });
    same('sens/read', 2, (t) => { const { rates, growths, v } = printed(t), [price, r, g] = pick(t.prompt, /trade at (\$[\d.]+)\..* is ([\d.]+%) WACC and ([\d.]+%) growth/), all = v.flat(); expect(runs(v)).toBe(true); return [v[rates.indexOf(r)][growths.indexOf(g)] / price - 1, all.filter((x) => x > price).length, Math.min(...all) / price - 1]; });
    for (const t of cases('sens/read', 3, 80)) {
      const { rates, growths, v } = printed(t), bad = rates.flatMap((_, i) => growths.map((__, j): [number, number] => [i, j])).filter((x) => runs(v, x));
      expect(runs(v)).toBe(false); expect(bad.length, JSON.stringify(v)).toBe(1);
      only(t, (o) => { const [r, g] = numbers(o); return rates.indexOf(r) === bad[0][0] && growths.indexOf(g) === bad[0][1]; });
    }
  });
  it('rank: every change put through a small model written here', () => {
    same('sens/rank', 2, (t) => { const p = String(t.prompt), [f] = pick(p, /makes (\$[\d,.]+m)/), [g] = pick(p, /(?:growing|grows) ([\d.]+%)/), [r] = pick(p, /WACC is ([\d.]+%)/); return [f / (r - g), f / (r - 0.01 - g), (f * 1.1) / (r - g)]; });
    const seen = new Set<string>();
    for (const t of cases('sens/rank', 3, 60)) {
      if (t.kind !== 'order') throw new Error('not an order');
      const { base, adds } = gains(t);
      expect(Math.abs(pick(t.prompt, /says (\$[\d,.]+m)/)[0] - base)).toBeLessThan(0.51);
      t.items.forEach((i) => seen.add(String(i).slice(0, 12)));
      adds.forEach((a, i) => { if (i) expect(adds[i - 1] / a, `${t.items[i - 1]} before ${t.items[i]}`).toBeGreaterThan(1.15); expect(Math.abs(numbers(String(t.solution.steps[i].say)).find((x) => Math.abs(x - a) < 0.51) ?? NaN)).toBeGreaterThan(0); });
    }
    expect(seen.size).toBe(6);
  });
  it('once: one payment, one that never stops, and one that the terminal value repeats by mistake', () => {
    same('sens/once', 2, (t) => { const p = String(t.prompt), [x] = pick(p, /(\$[\d,.]+m)/), [r] = pick(p, /WACC is ([\d.]+%)/), [g] = pick(p, /growing ([\d.]+%)/); return [x / (1 + r), x / (r - g)]; });
    same('sens/once', 3, (t) => { const [x, f, g, r] = pick(t.prompt, /pays (\$[\d,.]+m) after tax.*cash flow, (\$[\d,.]+m), and.*after that is ([\d.]+%) and WACC is ([\d.]+%)/); return [f + x, forever(f + x, g, r), forever(x, g, r) / (1 + r) ** 5]; });
  });
});

// ------------------------------------------------------------------------------------------------ levered and unlevered

describe('levered and unlevered', () => {
  it('convert: both ways, with loans that come in and go out', () => {
    same('levered/convert', 1, (t) => { const p = String(t.prompt), [u] = pick(p, /(?:made |is )(\$[\d,.]+m)/), [i] = pick(p, /(?:It paid |Interest is )(\$[\d,.]+m)/), [back] = pick(p, /(?:paid back |and )(\$[\d,.]+m) of (?:its loans|debt)/); return [i * 0.75, u - i * 0.75 - back]; });
    same('levered/convert', 2, (t) => { const i = fact(t, /^Debt at/) * fact(t, /^Interest/) * 0.75; return [i, fact(t, /^Unlevered/) - i - fact(t, /^Loans/) + fact(t, /^New loans/)]; });
    same('levered/convert', 3, (t) => { const n = fact(t, /^Net income/), i = fact(t, /^Interest/), d = fact(t, /^D&A/), c = fact(t, /^Capital/), w = fact(t, /^Increase/); return [n + d - c - w - fact(t, /^Loans/) + fact(t, /^New loans/), cash(n / 0.75 + i + d, d, c, w)]; });
  });
  it('route: whose cash it is, how the analyst got there, and two ways to the same equity', () => {
    const KEY: Record<string, RegExp> = { wacc: /^Unlevered|^EBIT after|still take net debt|EV\/EBITDA|alike$/, ke: /^Levered|^Cash left|^Dividends|do not take net|price-to-earnings|bank/ };
    for (const t of cases('levered/route', 1)) { if (t.kind !== 'sort') throw new Error('not a sort'); for (const c of t.cards) expect(Object.keys(KEY).filter((k) => KEY[k].test(c.text)), c.text).toEqual([c.bin]); }
    const kinds = new Set<string>();
    for (const t of cases('levered/route', 2, 60)) {
      const [got] = pick(t.prompt, /worth (\$[\d,.]+m)/), u = fact(t, /^Unlevered/), l = fact(t, /^Levered/), w = fact(t, /^WACC/), k = fact(t, /^Cost of equity/), d = fact(t, /^Net debt/);
      near(u / w - d, l / k, 'both ways agree');
      const MADE: [RegExp, number][] = [[/^Nothing/, l / k], [/^Levered cash at the cost/, l / k - d], [/^Levered cash at WACC/, l / w - d], [/^Unlevered cash at the cost/, u / k - d], [/forgot/, u / w]];
      only(t, (o) => Math.abs(MADE.find(([re]) => re.test(o))![1] - got) < 0.51); kinds.add(right(t).slice(0, 24));
    }
    expect(kinds.size).toBe(5);
    same('levered/route', 3, (t) => {
      const [d, kd, g, w, k] = pick(t.prompt, /has (\$[\d,.]+m) of debt at ([\d.]+%)\..*grow ([\d.]+%) a year.*WACC is ([\d.]+%), the cost of equity is ([\d.]+%)/), u = grid(t, /^Unlevered/)[0], i = d * kd * 0.75, l = u - i + d * g;
      near(u / (w - g) - d, l / (k - g), 'both ways agree'); near(w, mix(d / (u / (w - g)), k, kd), 'WACC has the weights it leads to');
      return [i, d * g, l, w - g, k - g, u / (w - g), l / (k - g), u / (w - g) - d, l / (k - g)];
    });
  });
  it('shield: for a loan that stays, and for one that is paid back', () => {
    same('levered/shield', 2, (t) => { const p = String(t.prompt), [base] = pick(p, /worth (\$[\d,.]+m)/), [d] = pick(p, /(?:borrows|loan of) (\$[\d,.]+m)/), [k] = pick(p, /at ([\d.]+%)/); return [d * k * 0.25, (d * k * 0.25) / k, base + (d * k * 0.25) / k]; });
    same('levered/shield', 3, (t) => { const [base, d, k] = pick(t.prompt, /worth (\$[\d,.]+m)\. It borrows (\$[\d,.]+m) at ([\d.]+%)/), open = [d, (d * 2) / 3, d / 3], worth = open.map((x, y) => { near(labeled(t, /^Year/, y), x, 'what is owed'); return (x * k * 0.25) / (1 + k) ** (y + 1); }); return [...open.flatMap((x, y) => [x * k * 0.25, worth[y]]), sum(worth), base + sum(worth)]; });
  });
});

// ------------------------------------------------------------------------------------------------ worked out on paper

/** Numbers as written down, or the option, the bins or the order. */
type Paper = string | { right: string } | { bins: Record<string, string[]> } | { order: string[] };
/** The question at seed 7, a few words of it to show that it is still the same one, and the answers from paper. */
const HAND: [id: string, level: Level, words: string, answer: Paper][] = [
  // 175 - 13 = 162, less 14 is 148, a quarter is 37. 111 + 14 - 38 - 10 = 77. Then 195 - 14 = 181, less 25 is 156, a quarter is 39. 117 + 25 - 53 + 11 = 100.
  ['fcf/build', 3, 'Wexcombe Facility Services', '162 181 148 156 37 39 10 -11 77 100'],
  // 98 + 4 * 0.75 - 30 = 71, and 7 less when stock pay is a cost.
  ['fcf/from-net-income', 3, '$98m of cash flow from operations', '64 71'],
  ['fcf/what-counts', 2, 'Larkhollow Foods', { bins: { add: ['$33m of depreciation', 'Customers paid', 'Suppliers are owed'], take: ['Inventory is up', '$20m spent', 'Customers owe'], out: ['$22m of interest', '$4m of interest', '$10m spent buying'] } }],
  // (135 - 55) * 0.75 = 60, plus 55 less 105 less 10 is 0. The growth money is 50 + 10 = 60, and it earns 12.
  ['fcf/growth', 3, 'Medbourne Outdoor', '0 60 20%'],
  // 180 - 45 + 28 - 33 - 6 = 124. The draft has 106, which is 24 * 0.75 less.
  ['fcf/find-the-slip', 3, 'Farthingale Data', { right: 'Interest was taken off' }],
  // 60% of 12.5% is 7.5%. 30% of 6% is 1.8%. 10% of 6 / 62.5 is 0.96%.
  ['wacc/blend', 3, 'Zelham Tool', '60% 30% 6% 10% 9.6% 10.26%'],
  // 460 of bonds and 1,380 of shares: 25% debt. 0.75 * 13% + 0.25 * 6%.
  ['wacc/market', 3, 'Otterburn Data', '460 6% 11.25%'],
  // 690 / 2,300, 600 / 4,000, 385 / 1,100, 725 / 2,900, 2,145 / 3,300. Then 0.7 * 13.5% + 0.3 * 4.5%.
  ['wacc/target', 3, 'Ulverdale Fasteners', '30% 15% 35% 25% 65% 30% 10.8%'],
  // One at a time: +1.5 * 0.8 = +1.2, +0.6 * 0.8 = +0.48, -1 * 0.8 = -0.8, and +0.05 * (10.5 - 5.25) = +0.26.
  ['wacc/moves', 3, 'Medbourne Data', { right: 'The risk-free rate, from 4.5% to 6%' }],
  // 20% debt. Right is 0.8 * 14 + 0.2 * 5.25 = 12.25. And 0.8 * 10.5 + 1.05 = 9.45.
  ['wacc/check', 2, 'Pellbrook Machine Works', { right: 'Took tax off the cost of equity as well' }],
  // 56 / 3.5% = 1,600. 72 / 8% = 900. 72 / 5% = 1,440.
  ['wacc/whose', 3, 'an electric utility and a software business', '1600 900 540'],
  // 107.1 / 6% = 1,785 and 2,100, both over 1.08^5 = 1.46933. Then + 357 - 250, over 40.
  ['tv/both', 3, 'Aldermere Facility Services', '1785 2100 1214.8 1429.2 1571.8 1786.2 33.05 38.41'],
  // 2,030 * 9% - 150 = 32.7, over 2,180. Then 150 * 1.03 / 6% = 2,575, over 290.
  ['tv/implied', 3, 'Aldermere Security', '1.50% 8.88'],
  // 550 today. 550 * 1.02^5 = 607.2 and 550 * 1.02^10 = 670.4, over 1.12^5 = 1.76234 and 1.12^10 = 3.10585.
  ['tv/share', 3, 'Stanmere Machine Works', '607.2 670.4 344.6 215.9 550 550 62.6% 39.2%'],
  ['tv/set-up', 2, 'Mossgate Outdoor', { right: '{{ $160m * 8.5 / (1 + 8%)^5 }}' }],
  // 218 + 30 - 60 = 188. 188 * 1.02 / 8.5% = 2,256, and 218 * 1.02 / 8.5% = 2,616.
  ['tv/last-year', 3, 'Lynwick Brands', '188 2256 360'],
  // 4.2 / 0.7 = 6. 9.4 - 5.4 = 4. 4 + 9 = 13.
  ['capm/cost', 3, 'Mossgate Systems', '6% 4% 13%'],
  // 1.22 / 1.525 = 0.8. 20 / 80 = 25%. 0.8 * 1.1875 = 0.95. 4 + 5.7.
  ['capm/relever', 3, 'Medbourne Staffing', '0.80 25% 0.95 9.7%'],
  // 1.22 / 1.525, 1.68 / 1.6, 1.1 without debt, 2.47 / 1.3, 1.6 / 1.6. The middle one is 1.05, times 1.3.
  ['capm/peers', 3, 'Stanmere Foods', '0.80 1.05 1.10 1.90 1.00 1.05 1.365'],
  // 40 / 60. 1.1 * 1.5 = 1.65. 4 + 5.5 and 4 + 8.25. 8 * 0.75 = 6. 0.6 * 12.25 + 0.4 * 6 = 9.75, so WACC goes up.
  ['capm/borrow', 3, 'Ravensholt Systems', '66.7% 1.65 9.5% 12.25% 6% 9.5% 9.75%'],
  ['capm/what-raises', 2, 'Lynwick Systems', { bins: { up: ['It sells its water', 'It buys robots'], down: ['It sells new shares', 'Customers sign'], same: ['A fire', 'It wins a large'] } }],
  // 1.08^0.5 = 1.03923. One over it is 0.96225, then divide by 1.08 each year. A sale after three full years: 1 / 1.259712.
  ['discount/table', 3, 'Yarrow Data', '0.5 163.58 1.5 164.83 2.5 169.12 3 3695.29 4192.82'],
  // Nine months are left: 300, 0.375 and 1.25. 300 / 1.03991 = 288.49 and 440 / 1.13934 = 386.19.
  ['discount/mid-year', 3, 'Today is March 31. Ravensholt Outdoor', '300 0.375 1.25 674.67'],
  // 70 / 1.1 = 63.64 and 480 / 1.1 = 436.36.
  ['discount/npv', 3, 'Juneberry Software', '40% 13.64 20% 36.36'],
  // 135. 21 * 5.01877 = 105.4. 12 / 12% = 100. 13 / 15% = 86.7. 122 / 1.520875 = 80.2.
  ['discount/order', 2, 'Farthingale Systems', { order: ['$135m today', '$21m a year for ten years', '$12m next year', '$13m a year forever', '$122m in three years'] }],
  // 7 - 4, 9 - 6, 9 - 5, 10 - 9, 8 - 6, 7 - 5.
  ['discount/quick', 2, 'the growth that a price needs', '3% 3% 4% 1% 2% 2%'],
  ['sens/which-way', 2, 'Nettlebrook Data', { bins: { up: ['Cash flow grows', 'The tax rate is cut', 'Suppliers let'], down: ['It builds up', 'Customers take', 'Its beta goes up'], none: ['It splits', 'It sells new shares'] } }],
  // 722 is more than 694 above it and more than 682 to its right.
  ['sens/read', 3, 'Wexcombe Home Health', { right: '9.5% WACC and 3% growth' }],
  // 763.5 today: 32.5 growing 6% for five years is 153.7, and 895.9 / 1.46933 is 609.8. With 7% it is 956.5, with 3.5% growth 834.5, with 7% sales growth 797.1. Ten once is 9.3.
  ['sens/rank', 3, 'Harlow Outdoor', { order: ['WACC', 'Growth after', 'Sales grow', 'Customers pay'] }],
  // 180 * 1.02 / 9% = 2,040. 30 * 1.02 / 9% = 340, over 1.11^5 = 1.68506.
  ['sens/once', 3, 'Otterburn Industries', '180 2040 201.8'],
  // 210 + 25 - 40 - 10 = 185. 185 - 20 + 15 = 180, and 185 + 18 = 203.
  ['levered/convert', 3, 'Medbourne Data', '180 203'],
  // 800 * 6% * 0.75 = 36 and 800 * 3% = 24. 131 - 36 + 24 = 119. 131 / 5.24% = 2,500 and 119 / 7% = 1,700.
  ['levered/route', 3, 'Cinderford Data', '36 24 119 5.24% 7% 2500 1700 1700 1700'],
  // 6 / 1.1 + 4 / 1.21 + 2 / 1.331 = 5.455 + 3.306 + 1.503.
  ['levered/shield', 3, 'Pellbrook Home', '6 5.455 4 3.306 2 1.503 10.263 610.3'],
];
describe('worked out on paper', () => {
  it('has one for every drill', () => { for (const d of all) expect(HAND.some(([id]) => `dcf.${id}` === d.id), d.id).toBe(true); });
  for (const [id, level, words, answer] of HAND) it(`${id} at level ${level}`, () => {
    const t = build(get(id), 7, level), starts = (text: unknown, xs: string[]) => xs.some((x) => String(text).startsWith(x));
    expect(JSON.stringify([t.prompt, t.show]), 'the draw has changed: print it again and work it out again').toContain(words);
    if (typeof answer === 'string') {
      const paper = answer.split(' '), got = asked(t);
      expect(got.length).toBe(paper.length);
      // Within 0.2%. That covers what the page and the paper round, and nothing else.
      paper.forEach((p, i) => { const want = Number(p.replace('%', '')) * (p.endsWith('%') ? 0.01 : 1); expect(Math.abs(got[i] - want), `answer ${i + 1}: ${p} on paper, ${got[i]} from the drill`).toBeLessThanOrEqual(0.002 * Math.abs(want) + 1e-9); });
    } else if ('right' in answer) expect(right(t).startsWith(answer.right), right(t)).toBe(true);
    else if ('order' in answer) { if (t.kind !== 'order') throw new Error('not an order'); expect(t.items.map((x, i) => starts(x, [answer.order[i]]))).toEqual(answer.order.map(() => true)); }
    else { if (t.kind !== 'sort') throw new Error('not a sort'); expect(t.cards.length).toBe(sum(Object.values(answer.bins).map((x) => x.length))); for (const c of t.cards) expect(starts(c.text, answer.bins[c.bin] ?? []), `${c.text} in ${c.bin}`).toBe(true); }
  });
});
