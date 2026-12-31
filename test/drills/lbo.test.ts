/**
 * Buyout drills, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables and the given cells. The answer is then worked out here, without the engine.
 * - Every sum in a worked answer has to be true as printed.
 * - For sorting and matching there is a key written by hand.
 * - `hand` holds answers worked out on paper, at least one for every drill.
 */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build, type Drill, type Exercise, type Level } from '~/core/exercise';
import { arithmetic } from '~/core/parse';
import { gaveUp } from '~/drills/lbo/_kit';
import { drills as basics } from '~/drills/lbo/basics';
import { drills as returns } from '~/drills/lbo/returns';
import { drills as su } from '~/drills/lbo/su';
import { drills as paper } from '~/drills/lbo/paper';
import { drills as debt } from '~/drills/lbo/debt';
import { drills as worth } from '~/drills/lbo/value';
import { drills as exit } from '~/drills/lbo/exit';

const all: Drill[] = [...basics, ...returns, ...su, ...paper, ...debt, ...worth, ...exit];
const seeds = (count: number): number[] => Array.from({ length: count }, (_, i) => i * 104_729 + 7);
const get = (id: string): Drill => { const d = all.find((x) => x.id === `lbo.${id}`); if (!d) throw new Error(`no drill ${id}`); return d; };
const cases = (id: string, level: Level, count = 40): Exercise[] => seeds(count).map((s) => build(get(id), s, level));
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------------------------------------ reading what is on the page

const NUMBER = /-?\$?\d[\d,]*(?:\.\d+)?(?:\s?(?:bn|m|x|%)(?![a-z]))?/gi;
const SCALE: Record<string, number> = { bn: 1e9, m: 1e6, x: 1, '%': 0.01 };
/** In dollars, or in units. */
function read(text: string): number {
  const m = /^(-?)\$?([\d,]*\.?\d*)\s?([a-z%]*)$/i.exec(text.trim());
  if (!m || !m[2]) return NaN;
  return (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, '')) * (SCALE[m[3].toLowerCase()] ?? (m[3] ? NaN : 1));
}
/** In millions when it is printed in millions or billions, and as it is otherwise. */
const amount = (text: string): number => (/\d\s?(m|bn)$/i.test(text.trim()) ? read(text) / 1e6 : read(text));
const numbers = (text: string): number[] => (text.match(NUMBER) ?? []).map(amount);
const pick = (text: string, re: RegExp): number[] => { const m = re.exec(text); if (!m) throw new Error(`cannot read "${text}" with ${re}`); return m.slice(1).map(amount); };
const half = (text: string): number => { const one = (text.match(NUMBER) ?? [''])[0], places = /\.(\d+)/.exec(one)?.[1].length ?? 0; return 0.5 * 10 ** -places * Math.abs(read(one.replace(/[\d,.]+/, '1'))); };
/** "//" keeps a fraction on the line, so it is a division like any other. */
const worked = (side: string): number | null => arithmetic(side.replace(/\/\//g, '/').replace(NUMBER, (x) => String(read(x))));
/** What is wrong with a printed sum. Lines with words in them are left alone, and counted. */
let skipped = 0, tried = 0;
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
type Cells = Extract<Exercise, { kind: 'grid' }>['rows'][number]['cells'];
const blanks = (cells: Cells): number[] => cells.flatMap((c) => (typeof c === 'object' && 'ask' in c ? [c.answer] : []));
const asked = (t: Exercise): number[] => (t.kind === 'number' ? t.fields.map((f) => f.answer) : t.kind === 'estimate' ? [t.answer] : t.kind === 'rapid' ? t.items.map((i) => i.answer) : t.kind === 'grid' ? t.rows.flatMap((r) => blanks(r.cells)) : []);
const value = (x: number | string): number => (typeof x === 'number' ? x : numbers(x)[0]);
/** The first fact, or row of a table, whose label fits. */
function fact(t: Exercise, re: RegExp): number {
  for (const b of t.show ?? []) {
    if (b.type === 'facts') { const f = b.items.find((i) => re.test(i.label)); if (f) return value(f.value); }
    if (b.type === 'table') { const r = b.rows.find((x) => re.test(String(x[0]))); if (r) return value(r[r.length - 1] as number | string); }
  }
  throw new Error(`no ${re} in ${JSON.stringify(t.show)?.slice(0, 600)}`);
}
const said = (t: Exercise, re: RegExp): string => { for (const b of t.show ?? []) if (b.type === 'facts') { const f = b.items.find((i) => re.test(i.label)); if (f) return String(f.value); } throw new Error(`no ${re}`); };
const table = (t: Exercise): (number | string)[][] => { const b = t.show?.find((x) => x.type === 'table'); if (b?.type !== 'table') throw new Error('no table'); return b.rows as (number | string)[][]; };
/** The same table with its rows and columns swapped, for the ones that have companies or cases side by side. */
const turned = (t: Exercise): (number | string)[][] => { const b = t.show?.find((x) => x.type === 'table'); if (b?.type !== 'table' || !b.head) throw new Error('no table with a head'); return b.head.slice(1).map((name, i) => [name, ...b.rows.map((r) => (typeof r[i + 1] === 'string' ? amount(String(r[i + 1])) : r[i + 1]))]); };
/** The cells of a grid by label, given and asked alike. */
function grid(t: Exercise, re: RegExp): number[] {
  if (t.kind !== 'grid') throw new Error('not a grid');
  const r = t.rows.find((x) => re.test(x.label));
  if (!r) throw new Error(`no line ${re} in ${t.rows.map((x) => x.label).join(' | ')}`);
  return r.cells.flatMap((c) => (typeof c === 'number' ? [c] : typeof c === 'string' ? [] : 'given' in c ? [c.given] : 'ask' in c ? [c.answer] : []));
}
const right = (t: Exercise): string[] => (t.kind === 'choice' ? t.options.filter((o) => o.correct).map((o) => String(o.text)) : []);
const near = (got: number, want: number, why: string): void => expect(Math.abs(got - want), `${why}: the drill says ${got}, worked out here as ${want}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(want)));
/** Every blank of every question, in the order of the page, against what is worked out here. */
const same = (id: string, level: Level, solve: (t: Exercise) => number[], count = 40): void => { for (const t of cases(id, level, count)) { const want = solve(t), got = asked(t); expect(got.length, t.prompt).toBe(want.length); want.forEach((w, i) => near(got[i], w, `${t.prompt} [${i}]`)); } };
const chosen = (id: string, level: Level, solve: (t: Exercise) => string, count = 40): void => { for (const t of cases(id, level, count)) expect(right(t), t.prompt).toEqual([solve(t)]); };
/** A yearly rate from a multiple, found by trying rates and not by a formula. */
function rate(back: (yearly: number) => number): number { let lo = -0.99, hi = 5; for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (back(mid) > 0) lo = mid; else hi = mid; } return (lo + hi) / 2; }
const irr = (put: number, got: number, years: number): number => rate((r) => { let v = put; for (let i = 0; i < years; i++) v *= 1 + r; return got - v; });
/** The same for money that comes in several parts: the rate at which they are worth nothing today. */
const irrOf = (flows: readonly number[]): number => rate((r) => flows.reduce((a, x, t) => a + x / (1 + r) ** t, 0));
const grow = (r: number, years: number): number => { let v = 1; for (let i = 0; i < years; i++) v *= 1 + r; return v; };

/** What the page says, as one line of text. */
const page = (t: Exercise): string => [t.prompt, ...(t.show ?? []).flatMap((b) => (b.type === 'facts' ? b.items.map((i) => `${i.label} ${i.value}`) : b.type === 'table' ? [b.head ?? [], ...b.rows].map((r) => r.join(' ').trim()) : [])), ...(t.kind === 'sort' ? t.cards.map((c) => c.text) : t.kind === 'match' ? t.pairs.map((c) => c.left) : t.kind === 'rapid' ? t.items.map((q) => q.ask) : []), ...(t.kind === 'grid' ? t.rows.map((r) => `${r.label} ${r.cells.map((c) => (typeof c === 'object' ? ('ask' in c ? '?' : c.given) : c)).join(' ')}`) : [])].join(' | ');
/**
 * An answer worked out on paper from the question alone. `on` is what the page has to say, so that a change in the drill cannot leave an answer
 * to another question here. Numbers are given to three digits or so.
 */
const PAPER = new Set<string>();
function hand(id: string, level: Level, nth: number, on: string[], answers: (number | string)[]): void {
  PAPER.add(`lbo.${id}`);
  it(`on paper: ${id} ${level}`, () => {
    const t = build(get(id), nth * 104_729 + 7, level), text = page(t);
    for (const s of on) expect(text).toContain(s);
    const got: (number | string)[] = t.kind === 'choice' ? right(t) : t.kind === 'order' ? t.items : t.kind === 'match' ? t.pairs.map((p) => p.right) : t.kind === 'sort' ? t.cards.map((c) => c.bin) : t.kind === 'recall' ? t.points.map((p) => p.text) : asked(t);
    expect(got.length, text).toBe(answers.length);
    answers.forEach((want, i) => { const g = got[i]; if (typeof want === 'string') expect(g).toContain(want); else expect(Math.abs((g as number) - want), `${text} [${i}]: the drill says ${g}, on paper it is ${want}`).toBeLessThanOrEqual(Math.max(0.0006, 0.004 * Math.abs(want))); });
  });
}

// ------------------------------------------------------------------------------------------------ the same rules for every drill

/** A sentence that says which way a number went has to agree with the numbers in it. */
const N = NUMBER.source, WAYS: [RegExp, (a: number, b: number) => boolean][] = [
  [new RegExp(`(?:[Ff]alls?|fell|drops?|goes down) from (${N}) to (${N})`, 'g'), (a, b) => a > b],
  [new RegExp(`(?:[Rr]ises?|rose|grows?|goes up) from (${N}) to (${N})`, 'g'), (a, b) => a < b],
  [new RegExp(`to (${N})\\. That is less than (${N})`, 'g'), (a, b) => a < b],
  [new RegExp(`(${N}), which is more than the (${N})`, 'g'), (a, b) => a > b],
];
let directions = 0;
function wrongWay(t: Exercise): string[] {
  const said = JSON.stringify([t.prompt, t.hints, t.solution, t.kind === 'choice' ? t.options : 0]), out: string[] = [];
  for (const [re, ok] of WAYS) for (const m of said.matchAll(re)) { directions++; if (!ok(amount(m[1]), amount(m[2]))) out.push(m[0]); }
  // 1134.0000000000002 is a true sum and still a mistake on the page
  for (const m of said.matchAll(/\d+\.\d{4,}|NaN|undefined/g)) out.push(m[0]);
  return out;
}

describe('every drill', () => {
  for (const d of all) for (const level of d.levels) it(`${d.id} at level ${level}: worked sums are true, and forty in a row do not repeat`, () => {
    const bad = new Set<string>(), seen = new Set<string>();
    for (const t of cases(d.id.slice(4), level, 60)) {
      for (const s of t.solution.steps) if (s.math) { const w = untrue(s.math); if (w) bad.add(w); }
      for (const w of wrongWay(t)) bad.add(w);
      seen.add(JSON.stringify([t.prompt, t.show, t.kind === 'rapid' ? t.items : 0, t.kind === 'choice' ? t.options.map((o) => o.text).sort() : 0, t.kind === 'grid' ? t.rows : 0, t.kind === 'sort' ? t.cards.map((c) => c.text).sort() : 0, t.kind === 'order' ? t.items : 0, t.kind === 'match' ? t.pairs : 0]));
      expect(check(t, perfect(t)).right, t.prompt).toBe(true);
    }
    expect([...bad].slice(0, 5)).toEqual([]);
    expect(seen.size).toBeGreaterThanOrEqual(30);
  });
  it('most worked sums can be read here', () => { expect(tried).toBeGreaterThan(200); expect(skipped / tried).toBeLessThan(0.1); });
  it('sentences that say which way a number went were found and read', () => { expect(directions).toBeGreaterThan(150); });
  it('never runs out of tries for clean numbers', () => { const before = gaveUp.times; for (const d of all) for (const l of d.levels) for (const s of seeds(200)) build(d, s, l); expect(gaveUp.times - before).toBe(0); }, 60_000);
});

/** Every card a sort can show, against a key written by hand. A card that no line of the key knows is an error. */
function sorted(id: string, level: Level, key: Record<string, RegExp[]>): void {
  for (const t of cases(id, level, 60)) if (t.kind === 'sort') for (const c of t.cards) {
    const fits = Object.entries(key).filter(([, res]) => res.some((re) => re.test(String(c.text)))).map(([bin]) => bin);
    expect(fits, String(c.text)).toEqual([c.bin]);
  }
}

// ------------------------------------------------------------------------------------------------ why buyouts work

describe('basics', () => {
  it('good targets: the key by hand', () => {
    sorted('basics/good-target', 1, { yes: [/dental/, /trash/, /elevators/, /hospitals/, /pet food/, /storage/, /filters/], no: [/drug/, /app that/, /homebuilder/, /steel/, /mine$/, /clothing/, /80% of its output/, /airline/] });
    sorted('basics/good-target', 2, {
      for: [/contracts that run/, /last recession/, /Capital spending is/, /pay before/, /owns its warehouses/, /raises prices/, /No customer is more/],
      against: [/^One customer/, /stand still/, /EBITDA over the last three years/, /sit in its warehouse/, /copper/, /patent/, /founder/], none: [/share price/, /goodwill/, /fiscal year/, /employees/],
    });
  });
  it('one year with and without a loan', () => {
    same('basics/more-debt', 1, (t) => {
      const [price, good] = numbers(t.prompt), [loan, r] = pick(t.prompt, /borrow (\$[\d.,]+m) at ([\d.]+%)/), left = price * good - loan * r;
      return [loan * r, left, left / (price - loan)];
    });
    same('basics/more-debt', 2, (t) => {
      const [price, loan, r, good] = numbers(t.prompt), bad = /makes nothing/.test(t.prompt) ? 0 : /it loses/.test(t.prompt) ? -pick(t.prompt, /it loses ([\d.]+%)/)[0] : pick(t.prompt, /makes only ([\d.]+%)/)[0], i = loan * r, own = price - loan;
      return [i, i, price * good - i, price * bad - i, (price * good - i) / own, (price * bad - i) / own];
    });
  });
  it('five years with a small loan and a big one', () => {
    for (const t of cases('basics/more-debt', 3)) {
      const [price, sale] = numbers(t.prompt), loans = grid(t, /^Borrowed/), owed = grid(t, /^Debt still/), put = loans.map((l) => price - l), got = owed.map((o) => sale - o);
      const want = [...put, ...got, ...got.map((g, i) => g / put[i]), ...got.map((g, i) => irr(put[i], g, 5))];
      asked(t).forEach((a, i) => near(a, want[i], t.prompt));
      expect(want[7], 'the big loan earns more a year').toBeGreaterThan(want[6] + 0.01);
      expect(got[0] - put[0], 'and fewer dollars').toBeGreaterThan(got[1] - put[1]);
      // Interest takes the difference: about 6% a year after tax on the extra debt
      const extra = (loans[0] - owed[0]) - (loans[1] - owed[1]), share = extra / (loans[1] - loans[0]);
      expect(share).toBeGreaterThan(0.25); expect(share).toBeLessThan(0.45);
    }
  });
  it('how far profit can fall', () => {
    same('basics/fall', 1, (t) => { const e = fact(t, /^EBITDA/), low = (e * fact(t, /^Debt/)) / fact(t, /^Price/); return [low, (e - low) / e]; });
    same('basics/fall', 2, (t) => { const e = fact(t, /^EBITDA/) * (1 - pick(t.prompt, /down ([\d.]+%)/)[0]), d = fact(t, /^Debt/), put = fact(t, /check/), left = e * fact(t, /^Multiple/) - d; return [d / e, left, (put - left) / put]; });
    same('basics/fall', 3, (t) => { const e = fact(t, /^EBITDA/) * (1 - pick(t.prompt, /down ([\d.]+%)/)[0]), d = fact(t, /^Debt/), sale = e * (fact(t, /^Multiple/) - (/one turn/.test(t.prompt) ? 1 : 2)); return [sale, sale > d ? sale - d : 0, sale > d ? 0 : d - sale]; });
    const some = cases('basics/fall', 3, 60).map((t) => asked(t)[1] > 0);
    expect(some.filter(Boolean).length, 'the fund keeps something in some of them').toBeGreaterThan(12); expect(some.filter((x) => !x).length).toBeGreaterThan(12);
    for (const level of [2, 3] as const) for (const t of cases('basics/fall', level)) near(fact(t, /check/), fact(t, /^EBITDA/) * fact(t, /^Multiple/) - fact(t, /^Debt/), 'the check on the page');
  });
  it('which company can carry it', () => {
    chosen('basics/which-one', 1, (t) => String([...table(t)].sort((a, b) => (+b[1] - +b[2] - +b[3]) - (+a[1] - +a[2] - +a[3]))[0][0]));
    chosen('basics/which-one', 2, (t) => { expect(table(t).map((r) => r[0])).toEqual(['EBITDA in a normal year', 'EBITDA in a bad year', 'Capital spending']); const i = pick(t.prompt, /owe (\$\d+m)/)[0], ok = turned(t).filter((r) => +r[2] - +r[3] >= i); expect(ok.length).toBe(1); expect(turned(t).every((r) => numbers(t.prompt).includes(+r[1])), 'the normal year is in the question too').toBe(true); return String(ok[0][0]); });
    chosen('basics/which-one', 3, (t) => { expect(table(t).map((r) => r[0])).toEqual(['EBITDA in a bad year', 'Capital spending', 'Of that, for growth']); const i = pick(t.prompt, /owes (\$\d+m)/)[0], ok = turned(t).filter((r) => +r[1] - (+r[2] - +r[3]) >= i); expect(ok.length).toBe(1); expect(turned(t).every((r) => +r[1] - +r[2] < i), 'none makes it at full spending').toBe(true); return String(ok[0][0]); });
  });
  it('said out loud: the numbers in the points and in the spoken answer', () => {
    for (const t of cases('basics/say-it', 2)) if (t.kind === 'recall') {
      const price = fact(t, /^Price/), [loan, r] = numbers(said(t, /^Loan/)), [g] = numbers(said(t, /^It makes/)), i = loan * r, left = price * g - i, mine = `${Math.round((left / (price - loan)) * 1000) / 10}%`, words = t.points.map((p) => p.text).join(' ');
      expect(words).toContain(`here $${Math.round(i)}m`); expect(words).toContain(`$${Math.round(left)}m`); expect(words).toContain(`you make ${mine}`); expect(t.solution.say).toContain(mine);
      expect(t.follow?.[0].answer).toContain(`lose ${Math.round((i / (price - loan)) * 1000) / 10}%`);
    }
  });
});

// ------------------------------------------------------------------------------------------------ IRR and the multiple of money

describe('returns', () => {
  /** One quick question, read from its words. */
  const quick = (q: string): number => {
    const x = numbers(q);
    if (/still owed\. IRR$/.test(q)) return irr(x[0], x[2] - x[3], x[1]);
    if (/out after \d years, as an IRR$/.test(q)) return irr(x[0], x[1], x[2]);
    if (/^[\d.]+x in \d years, as an IRR$/.test(q)) return irr(1, x[0], x[1]);
    if (/^[\d.]+% a year for \d years, as a multiple$/.test(q)) return grow(x[0], x[1]);
    if (/in, .* out, as a multiple$/.test(q)) return x[1] / x[0];
    if (/^[\d.]+x on/.test(q)) return x[0] * x[1];
    if (/^Years to double/.test(q)) return rate((n) => 2 - (1 + x[0]) ** (n * 10)) * 10;
    if (/^You put in/.test(q)) return x[0] * grow(x[1], x[2]);
    if (/comes back in 5 years/.test(q)) return x[0] / grow(x[2], x[1]);
    throw new Error(`cannot read "${q}"`);
  };
  it('quick rounds', () => { for (const level of [1, 2, 3] as const) for (const t of cases('returns/in-your-head', level, 60)) if (t.kind === 'rapid') for (const q of t.items) near(q.answer, quick(q.ask), q.ask); });
  it('quick rounds: what somebody would say at a table counts', () => {
    // The pairs everybody learns, and the rules of 72 and 114
    const say: Record<string, number> = { '2x in 5': 0.15, '2.5x in 5': 0.2, '3x in 5': 0.25, '4x in 5': 0.32, '2x in 3': 0.26, '2x in 4': 0.18, '2x in 7': 0.103, '1.5x in 5': 0.08, '3x in 6': 0.2, '3x in 7': 0.17 };
    for (const level of [1, 2, 3] as const) for (const t of cases('returns/in-your-head', level, 60)) if (t.kind === 'rapid') t.items.forEach((q, i) => {
      const key = Object.keys(say).find((k) => q.ask.startsWith(`${k} years`)), multiple = /% a year for 5 years, as a multiple/.test(q.ask) ? { '15%': 2, '20%': 2.5, '25%': 3 }[q.ask.split(' ')[0]] : undefined;
      const typed = key ? `${say[key] * 100}%` : multiple ? String(multiple) : null;
      if (typed) expect(check(t, { kind: 'rapid', values: t.items.map((_, j) => (j === i ? typed : '')), ms: [] }).marks[i].ok, `${typed} for ${q.ask}`).toBe(true);
    });
  });
  it('quick rounds: the rules of 72 and 114 count wherever the hint sends somebody to them', () => {
    let used = 0;
    for (const t of cases('returns/in-your-head', 2, 60)) if (t.kind === 'rapid') t.items.forEach((q, i) => {
      const n = Number(/^[23]x in (\d) years/.exec(q.ask)?.[1]), g = Number(/^Years to double at ([\d.]+)%/.exec(q.ask)?.[1]);
      const typed = /^2x/.test(q.ask) ? `${Math.round(720 / n) / 10}%` : /^3x/.test(q.ask) ? `${Math.round(1140 / n) / 10}%` : g ? String(Math.round(720 / g) / 10) : null;
      if (typed) { used++; expect(check(t, { kind: 'rapid', values: t.items.map((_, j) => (j === i ? typed : '')), ms: [] }).marks[i].ok, `${typed} for ${q.ask}`).toBe(true); }
    });
    expect(used).toBeGreaterThan(60);
  });
  it('from dollars to a return', () => {
    same('returns/from-dollars', 1, (t) => { const m = /^A fund/.test(t.prompt) ? pick(t.prompt, /puts (\$[\d.,]+m) .*After (\d) years.*gets (\$[\d.,]+m)/) : pick(t.prompt, /fund (\$[\d.,]+m)/), [put, years, got] = m.length > 1 ? m : [m[0], pick(t.prompt, /sold, (\d) years/)[0], pick(t.prompt, /got (\$[\d.,]+m)/)[0]]; return [got / put, irr(put, got, years)]; });
    same('returns/from-dollars', 2, (t) => { const [put, e, m, d] = pick(t.prompt, /put (\$[\d.,]+m).*EBITDA is (\$[\d.,]+m).*pays ([\d.]+x).*owes (\$[\d.,]+m)/), got = e * m - d; return [got, got / put, irr(put, got, 5)]; });
    same('returns/from-dollars', 3, (t) => { const [put, sale, share] = pick(t.prompt, /put (\$[\d.,]+m).*for (\$[\d.,]+m)\..*own ([\d.]+%)/), got = (sale - fact(t, /^Debt/) + fact(t, /^Cash/) - fact(t, /^Bankers/)) * (1 - share); return [got, got / put, irr(put, got, 5)]; });
  });
  it('a sale that comes later', () => {
    const f = (t: Exercise) => { const [put, got, plan, late] = pick(t.prompt, /put (\$[\d.,]+m).*expected (\$[\d.,]+m) back in year (\d)\. The sale slips to year (\d)/); return { put, got, plan, late, r: irr(put, got, plan) }; };
    same('returns/late', 1, (t) => { const { put, got, late, r } = f(t); return [r, irr(put, got, late)]; });
    same('returns/late', 2, (t) => { const { got, plan, late, r } = f(t), need = got * grow(r, late - plan); return [r, need, need - got]; });
  });
  it('money that comes early', () => {
    const seen = new Set<string>();
    for (const t of cases('returns/dividend', 2, 60)) {
      const [a, b] = turned(t).map((r) => r.slice(1).map(Number)), m = [a, b].map((f) => sum(f.slice(1)) / -f[0]), i = [a, b].map(irrOf), way = (x: number, y: number) => (Math.abs(x - y) < 1e-6 ? 'the same' : y > x ? 'higher' : 'lower');
      const want = `The multiple is ${way(m[0], m[1])}, and the IRR is ${way(i[0], i[1])}`;
      expect(right(t)).toEqual([want]); seen.add(want);
      // The page says how large the dividend is and when it comes
      const [d] = pick(t.prompt, /dividend of (\$[\d.,]+m)/), [y] = pick(t.prompt, /in year (\d)/); expect(b[y]).toBe(d);
      if (/can borrow/.test(t.prompt)) { const cost = a[5] - sum(b.slice(1)), yearly = (1 + cost / d) ** (1 / (5 - y)) - 1; expect(yearly, 'interest on the loan, after tax').toBeGreaterThan(0.05); expect(yearly).toBeLessThan(0.11); }
    }
    expect(seen.size, 'all three outcomes come up').toBe(3);
    same('returns/dividend', 3, (t) => { const f = turned(t)[0].slice(1).map(Number); return [sum(f.slice(1)) / -f[0], irrOf(f)]; });
  });
  it('working backwards from a target', () => {
    same('returns/need', 1, (t) => { const [put, r, n] = numbers(t.prompt); return [grow(r, n), put * grow(r, n)]; });
    same('returns/need', 2, (t) => { const [put, , e, d, r] = pick(t.prompt, /put (\$[\d.,]+m) .* at ([\d.]+x) EBITDA.*expects (\$[\d.,]+m) of EBITDA and (\$[\d.,]+m) of debt.*make ([\d.]+%)/), got = put * grow(r, 5); return [got, got + d, (got + d) / e]; });
    same('returns/need', 3, (t) => { const [sale, d, loan, r] = pick(t.prompt, /years for (\$[\d.,]+m), with (\$[\d.,]+m) of debt left\. Lenders offer (\$[\d.,]+m) today\. The fund wants ([\d.]+%)/), got = sale - d; return [got, got / grow(r, 5), got / grow(r, 5) + loan]; });
    // The answer turned around: at that price the fund makes what it wants
    for (const t of cases('returns/need', 3)) { const [sale, d, loan, r] = pick(t.prompt, /years for (\$[\d.,]+m), with (\$[\d.,]+m) of debt left\. Lenders offer (\$[\d.,]+m) today\. The fund wants ([\d.]+%)/); near(irr(asked(t)[2] - loan, sale - d, 5), r, t.prompt); }
  });
  it('two deals', () => {
    chosen('returns/two-deals', 1, (t) => String([...table(t)].sort((a, b) => irr(value(b[1]), value(b[2]), +b[3]) - irr(value(a[1]), value(a[2]), +a[3]))[0][0]), 60);
    same('returns/two-deals', 2, (t) => { const [, m1, y1, m2, y2] = numbers(t.prompt), a = irr(1, m1, y1), b = irr(1, m2, y2); expect(a, 'the first deal is ahead when it pays out').toBeGreaterThan(b); return [a, b, irr(m1, m2, y2 - y1)]; });
    for (const t of cases('returns/two-deals', 3)) {
      const rows = table(t), of = (i: number) => { const [price, loan, sale, owed, years] = rows.map((r) => value(r[i])); return { r: irr(price - loan, sale - owed, years), up: sale / price }; }, a = of(1), b = of(2);
      const win = a.r > b.r ? 0 : 1, text = t.kind === 'choice' ? right(t)[0] : '', head = t.show?.[0].type === 'table' ? t.show[0].head! : [];
      expect(text).toBe(head[win + 1]); expect(Math.abs(a.r - b.r)).toBeGreaterThan(0.045);
      expect(win === 0 ? b.up > a.up : a.up > b.up, 'the other company rose more in price').toBe(true);
    }
  });
});

// ------------------------------------------------------------------------------------------------ who pays for it

describe('sources and uses', () => {
  const D = String.raw`(\$[\d.,]+m)`, X = String.raw`([\d.]+x)`, P = String.raw`([\d.]+%)`, re = (s: string) => new RegExp(s);
  it('what is a source and what is a use: the key by hand', () => {
    sorted('su/sides', 1, {
      source: [/group of banks/, /Notes sold/, /own check/, /founder keeps/, /seller lends/, /bank account/, /managers put/], use: [/^The price of the company/, /Paying off/, /bankers and lawyers/, /arranging the loan/, /Cash put into/],
      none: [/last twelve months/, /first year/, /nobody has drawn/, /^Goodwill/, /New machines/, /hopes to sell/],
    });
  });
  it('the table', () => {
    same('su/table', 1, (t) => {
      const [e, m, k] = /its EBITDA/.test(t.prompt) ? ((a) => [a[1], a[0], a[2]])(pick(t.prompt, re(`for ${X} its EBITDA of ${D}. Lenders give ${X}`))) : pick(t.prompt, re(`EBITDA of ${D}. A fund pays ${X} for it, and lenders put up ${X}`)), [fees, cash] = pick(t.prompt, re(`Fees are ${D}, and the company needs ${D} of cash`)), uses = e * m + fees + cash;
      return [e * m, uses, e * k, uses - e * k, uses];
    });
    same('su/table', 2, (t) => {
      const [m, e, a, b, adv, fin, cash, roll] = pick(t.prompt, re(`for ${X} its EBITDA of ${D}. It takes a term loan of ${X} EBITDA and notes of ${X}. Advisers cost ${P} of the price, and lenders charge ${P} of what they lend. ${D} of cash stays in the company, and the managers put in ${D}`.replace(/\$\(/g, '(')));
      const price = m * e, one = price * adv, two = (a + b) * e * fin, uses = price + one + two + cash, check = uses - (a + b) * e - roll;
      return [price, one, two, uses, a * e, b * e, check, check / (check + roll)];
    });
    same('su/table', 3, (t) => { const [prem, k] = [pick(t.prompt, /premium of ([\d.]+%)/)[0], pick(t.prompt, /give ([\d.]+x)/)[0]], shares = fact(t, /^Share price/) * (1 + prem) * fact(t, /^Diluted/), old = fact(t, /^Old debt/), uses = shares + old + fact(t, /^Fees/), debt = fact(t, /^EBITDA/) * k; return [shares, old, uses, debt, uses - debt - fact(t, /^Cash/)]; });
  });
  it('when lenders give less', () => {
    same('su/gap', 1, (t) => { const [e, was, now, check] = [pick(t.prompt, re(`EBITDA of ${D}`))[0], pick(t.prompt, re(`promised ${X}`))[0], pick(t.prompt, re(`(?:give|back with) ${X}`))[0], pick(t.prompt, re(`going to be ${D}`))[0]], gap = e * was - e * now; return [gap, check + gap, gap / check]; });
    const terms = (t: Exercise) => { const [m, e, fees, was] = pick(t.prompt, re(`for ${X} its EBITDA of ${D}, and fees are ${D}. Lenders promised ${X}`)), now = pick(t.prompt, re(`(?:give|back with) ${X}`))[0]; return { uses: m * e + fees, gap: (was - now) * e, debt: now * e }; };
    same('su/gap', 2, (t) => { const { uses, gap, debt } = terms(t); return [gap, uses - debt, (uses - debt) / uses]; });
    same('su/gap', 3, (t) => { const { uses, gap, debt } = terms(t), [part, roll] = pick(t.prompt, re(`lend you ${P} of what is missing, and the managers put in ${D}`)), check = uses - debt - part * gap - roll; return [part * gap, check, check / (check + roll)]; });
  });
  it('what the seller takes home', () => {
    same('su/seller', 1, (t) => { const [p, d, c] = numbers(t.prompt); return [p - d + c]; });
    for (const level of [2, 3] as const) same('su/seller', level, (t) => {
      const [p, own] = [pick(t.prompt, re(`for ${D}`))[0], pick(t.prompt, re(`owns ${P}`))[0]], all = p - fact(t, /^Debt/) + fact(t, /^Cash/) - (fact(t, /^Normal/) - fact(t, /closing day$/)) - fact(t, /bankers and lawyers/) - (level === 3 ? fact(t, /^Bonuses/) : 0);
      return [all, all * own];
    });
  });
  it('an owner who stays in', () => {
    const f = (t: Exercise) => { const [p, d] = pick(t.prompt, re(`for ${D}, with ${D} of new debt`)), old = /owes/.test(t.prompt) ? pick(t.prompt, re(`owes ${D}`))[0] : 0, own = /owns all of it/.test(t.prompt) ? 1 : pick(t.prompt, re(`owns ${P}`))[0], back = pick(t.prompt, re(`puts ${P}`))[0], gets = (p - old) * own; return { gets, rolls: gets * back, equity: p - d }; };
    same('su/rollover', 2, (t) => { const { rolls, equity } = f(t); return [rolls, rolls / equity]; });
    same('su/rollover', 3, (t) => { const { gets, rolls, equity } = f(t), end = pick(t.prompt, re(`and ${D} is left for the owners`))[0], second = (rolls / equity) * end; return [rolls / equity, second, gets - rolls + second]; });
    // "It buys more than that, because there is more debt now"
    for (const level of [2, 3] as const) for (const t of cases('su/rollover', level)) { const { rolls, equity, gets } = f(t), own = /owns all of it/.test(t.prompt) ? 1 : pick(t.prompt, re(`owns ${P}`))[0]; expect(rolls / equity).toBeGreaterThan(own * (rolls / gets) + 1e-9); }
  });
});

// ------------------------------------------------------------------------------------------------ the whole deal on a sheet of paper

describe('on one sheet of paper', () => {
  const D = String.raw`(\$[\d.,]+m)`, X = String.raw`([\d.]+x)`, P = String.raw`([\d.]+%)`, re = (s: string) => new RegExp(s);
  const get = (t: Exercise, a: RegExp): number => { try { return fact(t, a); } catch { return 0; } };
  it('the steps in order: each line follows from the lines above it', () => {
    for (const t of cases('paper/steps', 1)) if (t.kind === 'order') {
      const [[m, e, price], [debt, check], [cash], [left], [e5, m5, got], [k, y]] = t.items.map((i) => numbers(String(i)));
      expect(t.prompt).toContain(`EBITDA today is $${e}m`); near(price, m * e, 'price'); near(check, price - debt, 'check'); near(left, debt - 5 * cash, 'debt left'); near(got, m5 * e5 - left, 'what the fund gets'); expect(m5).toBe(m);
      expect(Math.abs(k - got / check)).toBeLessThan(0.0501); expect(Math.abs(y - irr(check, got, 5))).toBeLessThan(0.00501);
    }
  });
  it('one year of cash', () => {
    const f = (t: Exercise) => ({ e: fact(t, /^EBITDA/), da: fact(t, /^Depreciation/), debt: fact(t, /^Debt/), r: fact(t, /^Interest rate/), capex: fact(t, /^Capital/), wc: get(t, /tied up/) - get(t, /sets free/), tax: fact(t, /^Tax rate/) });
    const year = (q: ReturnType<typeof f>, debt: number, wc: number) => { const i = debt * q.r, tax = q.tax * (q.e - q.da - i); return { i, tax, cash: q.e - i - tax - q.capex - wc }; };
    for (const level of [1, 2] as const) same('paper/cash', level, (t) => { const q = f(t), y = year(q, q.debt, q.wc); return [y.i, y.tax, y.cash]; });
    same('paper/cash', 3, (t) => { const q = f(t), one = year(q, q.debt, q.wc), left = q.debt - one.cash; return [one.cash, left, year(q, left, 0).cash]; });
    const free = cases('paper/cash', 3, 60).map((t) => get(t, /sets free/) > 0);
    expect(free.some(Boolean) && free.some((x) => !x), 'working capital helps in some and hurts in others').toBe(true);
  });
  const ends = (price: number, debt: number, sale: number, left: number): number[] => [sale - left, (sale - left) / (price - debt), irr(price - debt, sale - left, 5)];
  it('a whole buyout: with and without growth', () => {
    same('paper/whole', 1, (t) => { const [e, up, m, k, pay] = pick(t.prompt, re(`EBITDA of ${D}, and it grows by ${D} a year. You pay ${X}, and ${X} of that is debt. The company pays off ${D} of debt a year`)), price = e * m, debt = e * k, e5 = e + 5 * up, left = debt - 5 * pay; return [price, debt, price - debt, e5, e5 * m, left, ...ends(price, debt, e5 * m, left)]; });
    const terms = (t: Exercise) => { const [e] = pick(t.prompt, re(`EBITDA of ${D}`)), [m, k, r, da, tax] = pick(t.prompt, re(`You pay ${X}, and ${X} of that is debt at ${P}. Depreciation and capital spending are both ${D} a year, and tax is ${P}`)); return { e, m, k, r, da, tax, g: /grows/.test(t.prompt) ? pick(t.prompt, re(`grows ${P} a year`))[0] : 0 }; };
    same('paper/whole', 2, (t) => { const q = terms(t), price = q.e * q.m, debt = q.e * q.k, i = debt * q.r, tax = q.tax * (q.e - q.da - i), cash = q.e - i - tax - q.da, left = debt - 5 * cash; return [price, debt, price - debt, i, tax, cash, price, left, ...ends(price, debt, price, left)]; });
    // With growth the page rounds as it goes. Somebody who does not round has to be marked right as well.
    let apart = 0;
    for (const t of cases('paper/whole', 3, 60)) {
      const q = terms(t), price = q.e * q.m, debt = q.e * q.k, i = debt * q.r, years = [1, 2, 3, 4, 5].map((n) => { const e = q.e * grow(q.g, n), tax = q.tax * (e - q.da - i); return { e, tax, cash: e - i - tax - q.da }; }), left = debt - sum(years.map((y) => y.cash)), sale = years[4].e * q.m;
      const want = [price, price - debt, i, years[0].e, years[0].tax, years[0].cash, years[4].e, years[4].cash, sale, left, ...ends(price, debt, sale, left)], cells = t.kind === 'grid' ? t.rows.flatMap((r) => r.cells).filter((c): c is Extract<Cells[number], { ask: true }> => typeof c === 'object' && 'ask' in c) : [];
      expect(cells.length).toBe(want.length);
      cells.forEach((c, n) => { const off = Math.abs(c.answer - want[n]), give = Math.max(c.within?.abs ?? 0, (c.within?.rel ?? (c.within?.abs ? 0 : 0.01)) * Math.abs(c.answer)); apart = Math.max(apart, off / Math.max(1, Math.abs(want[n]))); expect(off, `${t.prompt} [${n}]: ${c.answer} on the page, ${want[n]} without rounding`).toBeLessThanOrEqual(give + 1e-9); });
      expect(Math.abs(grid(t, /two to four/)[0] - sum(years.slice(1, 4).map((y) => y.cash))), 'the years that are given').toBeLessThan(2.1);
    }
    expect(apart, 'and the two are not the same').toBeGreaterThan(0);
  });
  it('which change helps the most: every change tried', () => {
    const wins = new Set<string>();
    for (const level of [2, 3] as const) chosen('paper/change', level, (t) => {
      const check = fact(t, /check/), e = fact(t, /^EBITDA/), m = fact(t, /^Multiple/), debt = fact(t, /^Debt/), made = (sale: number, owed: number, years = 5) => irr(check, sale - owed, years);
      near(fact(t, /What the fund gets/), e * m - debt, 'the plan');
      const tried = t.kind === 'choice' ? t.options.map((o) => { const x = numbers(String(o.text))[0]; return { text: String(o.text), irr: /pays/.test(String(o.text)) ? made(e * x, debt) : /EBITDA/.test(String(o.text)) ? made((e + x) * m, debt) : /debt/.test(String(o.text)) ? made(e * m, debt - x) : made(e * m, debt, 4) }; }) : [];
      const best = tried.sort((a, b) => b.irr - a.irr)[0].text; expect(tried.length).toBe(level + 1); expect(tried[0].irr - tried[1].irr).toBeGreaterThan(0.004); wins.add(best.replace(/[\d$.,xm]+/g, '')); return best;
    }, 60);
    expect(wins.size, 'each of the four wins at some point').toBe(4);
  });
});

// ------------------------------------------------------------------------------------------------ the loans

describe('the loans', () => {
  const D = String.raw`(\$[\d.,]+m)`, X = String.raw`([\d.]+x)`, P = String.raw`([\d.]+%)`, re = (s: string) => new RegExp(s);
  it('which loan is which: the key by hand', () => {
    const key: Record<string, RegExp> = { Revolver: /when cash is short|credit card|small fee/, 'Term loan A': /Banks hold it|real steps/, 'Term loan B': /sold to loan funds|Only 1%/, 'Senior notes': /^Bonds/, 'Mezzanine debt': /waits behind all|Part of its interest/, Unitranche: /private lender|One lender/, 'Second lien loan': /same assets as the first/, 'Seller note': /old owner|No bank/ }, seen = new Set<string>();
    for (const t of cases('debt/which-loan', 1, 60)) if (t.kind === 'match') for (const p of t.pairs) {
      expect(Object.entries(key).filter(([, r]) => r.test(String(p.left))).map(([k]) => k), String(p.left)).toEqual([p.right]); seen.add(String(p.left)); expect(t.extra).not.toContain(p.right);
    }
    expect(seen.size, 'every line comes up').toBe(16);
  });
  it('who is paid first: the key by hand', () => {
    const line = [/first claim|^Term loan|^Revolver/, /second claim|^Second lien/, /no claim on/, /^Subordinated|^Mezzanine|agreed to wait|^Junior/, /The fund’s equity|shares that the fund/];
    for (const level of [1, 2] as const) for (const t of cases('debt/rank', level, 60)) if (t.kind === 'order') {
      const at = t.items.map((i) => line.map((r, n) => (r.test(String(i)) ? n : -1)).filter((n) => n >= 0)); at.forEach((a) => expect(a.length).toBe(1));
      expect(at.flat()).toEqual([...at.flat()].sort((a, b) => a - b)); expect(new Set(at.flat()).size).toBe(t.items.length); expect(t.items.length).toBe(level === 1 ? 4 : 5);
    }
  });
  it('who gets what', () => {
    /** Pays one after the other. */
    const line = (value: number, owed: number[]): number[] => { let left = value; return [...owed.map((o) => { const x = Math.min(o, left); left -= x; return x; }), left]; };
    same('debt/shortfall', 1, (t) => { const [a, b] = pick(t.prompt, re(`owes ${D} on a term loan and ${D} on notes`)), [sale] = pick(t.prompt, re(`for ${D}\\. Who`)); return line(sale, [a, b]); });
    same('debt/shortfall', 2, (t) => { const [e, m] = pick(t.prompt, re(`EBITDA of ${D}, and a buyer pays ${X}`)), owed = [/^First/, /^Second/, /^Notes/].map((r) => grid(t, r)[0]), got = line(e * m, owed); return [...owed.flatMap((o, i) => [got[i], got[i] / o]), got[3]]; });
    let shared = 0;
    same('debt/shortfall', 3, (t) => {
      const [e, m, cost] = pick(t.prompt, re(`EBITDA of ${D} and is sold for ${X}\\. Bankers and lawyers take ${D}`)), owed = [/^Revolver/, /^Term/, /^Notes/].map((r) => grid(t, r)[0]), value = e * m - cost, [top, c, rest] = line(value, [owed[0] + owed[1], owed[2]]), part = top / (owed[0] + owed[1]);
      if (part < 1) shared++;
      return [value, part * owed[0], part * owed[1], c, rest];
    }, 60);
    expect(shared, 'the two loans have to share in some of them').toBeGreaterThan(10); expect(shared).toBeLessThan(50);
  });
  it('covenants', () => {
    same('debt/covenant', 1, (t) => { const [d, e, limit] = pick(t.prompt, re(`owes ${D} and has EBITDA of ${D}\\..* below ${X}`)); return [d / limit, 1 - d / limit / e]; });
    same('debt/covenant', 2, (t) => { const [d, e, fall, limit] = pick(t.prompt, re(`owes ${D}\\. EBITDA was ${D} and falls by ${P}\\..* below ${X}`)), now = e * (1 - fall); expect(d / e, 'fine before the fall').toBeLessThan(limit); return [d / now, limit * now, d - limit * now]; });
    const first = new Set<string>();
    same('debt/covenant', 3, (t) => { const [d, r, e, limit, cover] = pick(t.prompt, re(`owes ${D} at ${P} and has EBITDA of ${D}\\..* more than ${X} EBITDA.* least ${X} the`)), a = d / limit, b = d * r * cover; first.add(a > b ? 'debt' : 'interest'); expect(t.solution.answer).toContain(a > b ? 'The debt test' : 'The interest test'); return [a, b, (e - Math.max(a, b)) / e]; });
    expect(first.size, 'either test can be the one that breaks').toBe(2);
  });
  it('where the cash goes', () => {
    for (const level of [2, 3] as const) same('debt/sweep', level, (t) => {
      const rows = table(t), of = (r: RegExp) => { const x = rows.find((q) => r.test(String(q[0])))!; return [value(x[1]), value(x[2])]; }, [term, rt] = of(/^Term/), [notes, rn] = of(/^Senior/), [cash] = pick(t.prompt, re(`has ${D} left`)), due = term / 100;
      if (level === 2) { const end = term - cash; return [due, cash - due, end, notes, end * rt + notes * rn]; }
      const [line] = of(/^Revolver/), [part] = pick(t.prompt, re(`and ${P} of what`)), spare = cash - due - line, end = term - due - part * spare;
      return [due, line, part * spare, (1 - part) * spare, end, notes, end * rt + notes * rn];
    });
  });
  it('interest that is added', () => {
    same('debt/pik', 1, (t) => { const [d, r, n] = numbers(t.prompt); return [d * grow(r, n)]; });
    same('debt/pik', 2, (t) => { const [r, d, n] = numbers(t.prompt), flat = d + d * r * n, end = d * grow(r, n); return [flat, end, end - flat]; });
  });
});

// ------------------------------------------------------------------------------------------------ where the gain comes from

describe('where the gain comes from', () => {
  const D = String.raw`(\$[\d.,]+m)`, X = String.raw`([\d.]+x)`, re = (s: string) => new RegExp(s);
  it('split in two and in three', () => {
    const f = (t: Exercise) => { const [m0, m1, e0, e1, d0, d1] = pick(t.prompt, re(`for ${X} EBITDA and sells it five years later for ${X}\\. EBITDA goes from ${D} to ${D}, and debt from ${D} to ${D}`)), put = m0 * e0 - d0, back = m1 * e1 - d1, growth = m0 * (e1 - e0), turn = (m1 - m0) * e1, debt = d0 - d1; near(growth + turn + debt, back - put, 'the parts add up'); return { put, back, growth, turn, debt }; };
    same('value/split', 1, (t) => { const q = f(t); expect(q.turn).toBe(0); return [q.put, q.back, q.back - q.put, q.growth, q.debt]; });
    same('value/split', 2, (t) => { const q = f(t); return [q.put, q.back, q.back - q.put, q.growth, q.turn, q.debt, q.growth / (q.back - q.put)]; });
  });
  it('split into sales, margin, multiple and debt', () => {
    same('value/split', 3, (t) => {
      const [r, g, m, d] = table(t).map((x) => [value(x[1]), value(x[2])]), gain = m[1] * r[1] * g[1] - d[1] - (m[0] * r[0] * g[0] - d[0]);
      const sales = (r[1] - r[0]) * g[0] * m[0], margin = (g[1] - g[0]) * r[1] * m[0], turn = (m[1] - m[0]) * r[1] * g[1], debt = d[0] - d[1];
      near(sales + margin + turn + debt, gain, 'the parts add up'); return [gain, sales, margin, turn, debt];
    });
  });
  it('which deal made its money how', () => {
    chosen('value/where-from', 2, (t) => {
      const rows = table(t), at = (i: number) => rows.map((r) => value(r[i])), want = /growth in EBITDA/.test(t.prompt) ? 0 : /higher multiple/.test(t.prompt) ? 1 : 2, head = t.show?.[0].type === 'table' ? t.show[0].head! : [];
      const shares = [1, 2, 3].map((i) => { const [e0, e1, m0, m1, d0, d1] = at(i), p = [(e1 - e0) * m0, (m1 - m0) * e1, d0 - d1]; return p[want] / sum(p); }), most = shares.filter((s) => s > 0.5);
      expect(most.length, 'only one of them').toBe(1); return head[1 + shares.indexOf(most[0])];
    }, 60);
  });
  it('savings and small companies', () => {
    same('value/savings', 1, (t) => { const [s, c, m] = numbers(t.prompt); return [s * m, s * m - c]; });
    same('value/savings', 2, (t) => { const [s, c, n, m, tax] = numbers(t.prompt), cash = (s * n - c) * (1 - tax); return [s * m, cash, s * m + cash]; });
    same('value/add-ons', 1, (t) => { const [m, a, p, sold] = numbers(t.prompt); expect(sold).toBe(m); return [a * p, a * (m - p)]; });
    same('value/add-ons', 2, (t) => { const [e, m, a, p, sold] = numbers(t.prompt); expect(sold).toBe(m); return [e * m + a * p, (e * m + a * p) / (e + a), a * (m - p)]; });
    same('value/add-ons', 3, (t) => { const [m, a, p, s, k] = numbers(t.prompt), check = a * p - a * k, end = (a + s) * m - a * k; return [check, end, end / check]; });
  });
});

// ------------------------------------------------------------------------------------------------ getting out

describe('getting out', () => {
  it('which way out: the key by hand', () => {
    sorted('exit/which-way', 1, {
      sale: [/on one day/, /competitor pays extra/, /Another fund/, /antitrust/], ipo: [/keeps most of its shares/, /six months/, /publish its results/, /pays off debt$/], recap: [/still owns the whole/, /Nobody buys/, /The IRR usually goes up/, /Lenders have to agree/],
    });
    const key: [RegExp, string][] = [[/one head office/, 'Sell it to the competitor'], [/No competitor and no fund/, 'List it on the stock market'], [/wants to keep all/, 'Borrow and pay the fund a dividend'], [/nine years old/, 'Sell it to another fund']], seen = new Set<string>();
    chosen('exit/which-way', 2, (t) => { const fits = key.filter(([r]) => r.test(t.prompt)); expect(fits.length).toBe(1); seen.add(fits[0][1]); return fits[0][1]; }, 60);
    expect(seen.size, 'all four come up').toBe(4);
  });
  it('sell or wait', () => {
    const f = (t: Exercise) => { const [put, at, now, then, year] = numbers(t.prompt); return { put, at, now, then, year, wait: irr(now, then, year - at) }; }, both = new Set<string>();
    chosen('exit/wait', 1, (t) => { const { wait } = f(t); expect(t.prompt).toContain('wants 20% a year'); both.add(wait < 0.2 ? 'sell' : 'wait'); return wait < 0.2 ? `Sell. Waiting earns about ${Math.round(wait * 100 + 1e-7)}% a year` : `Wait. That earns about ${Math.round(wait * 100 + 1e-7)}% a year`; }, 60);
    expect(both.size, 'both answers come up').toBe(2);
    same('exit/wait', 2, (t) => { const [m, e, e1, d, d1] = numbers(t.prompt), now = m * e - d, then = m * e1 - d1; return [now, then, (then - now) / now]; });
    same('exit/wait', 3, (t) => { const q = f(t); return [irr(q.put, q.now, q.at), irr(q.put, q.then, q.year), q.wait]; });
  });
  it('a dividend from borrowed money', () => {
    same('exit/recap', 2, (t) => { const [put, , e, owed, most, fee] = numbers(t.prompt), loan = most * e - owed, got = loan * (1 - fee); return [loan, got, got / put]; });
    same('exit/recap', 3, (t) => {
      const [put, sale, at, loan, got, cost] = numbers(t.prompt), end = sale - loan - cost * (5 - at), flows = [-put, 0, 0, 0, 0, end]; flows[at] += got;
      // What the rule says: the IRR goes up, and the multiple goes down
      expect(irrOf(flows)).toBeGreaterThan(irr(put, sale, 5) + 0.004); expect((got + end) / put).toBeLessThan(sale / put - 0.02);
      expect(cost / loan, 'interest after tax').toBeGreaterThan(0.055); expect(cost / loan).toBeLessThan(0.095); expect(got).toBeLessThan(loan);
      return [end, (got + end) / put, irrOf(flows)];
    });
  });
});

// ------------------------------------------------------------------------------------------------ worked out on paper

describe('on paper', () => {
  hand('basics/good-target', 1, 0, ['A pet food maker', 'A mining company', 'A steel mill', 'An app that doubles', 'Billing software', 'elevators'], ['yes', 'no', 'no', 'no', 'yes', 'yes']);
  hand('basics/good-target', 2, 0, ['It sells copper', 'Its share price', 'goodwill', 'Customers pay before', 'EBITDA over the last three years', 'Goods sit', 'It raises prices', 'Capital spending is 1%'], ['against', 'none', 'none', 'for', 'against', 'against', 'for', 'for']);
  // 500 at 14% is 70. 200 at 8% is 16. 54 is left on 300.
  hand('basics/more-debt', 1, 0, ['for $500m', 'makes 14%', 'borrow $200m at 8%'], [16, 54, 0.18]);
  // 450 at 6% is 27. 126 less 27 is 99, on 450. Then nothing less 27.
  hand('basics/more-debt', 2, 0, ['for $900m', '$450m of it at 6%', 'makes 14%', 'it makes nothing'], [27, 27, 99, -27, 0.22, -0.06]);
  // 1,650 on 880 is 1.875, and its fifth root is 1.134. 1,060 on 440 is 2.409, and its fifth root is 1.1923.
  hand('basics/more-debt', 3, 0, ['for $1,100m', 'for $1,650m', 'Borrowed 220 660', 'Debt still owed then 0 590'], [880, 440, 1650, 1060, 1.875, 2.409, 0.134, 0.1923]);
  hand('basics/fall', 1, 0, ['EBITDA at the deal 75', 'Price 525', 'Debt 315', '7x'], [45, 0.4]);
  // EBITDA 21. 105 over 21 is 5. 7 times 21 is 147, less 105 is 42, out of 105.
  hand('basics/fall', 2, 0, ['down 30%', 'EBITDA at the deal 30', 'Multiple paid 7', 'Debt 105'], [5, 42, 0.6]);
  // EBITDA 72 at 6x is 432 against 630 of debt.
  hand('basics/fall', 3, 0, ['down 40%', 'one turn less', 'EBITDA at the deal 120', 'Multiple paid 7', 'Debt 630'], [432, 0, 198]);
  // 90 less 50 less 26 is 14. 80 less 4 less 26 is 50.
  hand('basics/which-one', 1, 0, ['Cinderford Logistics 90 50 26', 'Aldermere Pet Supply 80 4 26'], ['Aldermere Pet Supply']);
  // After capital spending in the bad year: 20, 19 and 48, against 28 of interest.
  hand('basics/which-one', 2, 0, ['$28m of interest', 'Nettlebrook Controls Vellacott Fasteners Garrowby Fasteners', 'normal year $60m $60m $60m', 'bad year $30m $54m $51m', 'Capital spending $10m $35m $3m'], ['Garrowby Fasteners']);
  // What has to be spent: 8, 24 and 44. That leaves 42, 30 and 20, against 32 of interest.
  hand('basics/which-one', 3, 0, ['$32m of interest', 'Garrowby Home Birchmoor Staffing Saltbrook Controls', 'bad year $50m $54m $64m', 'Capital spending $34m $30m $44m', 'for growth $26m $6m $0m'], ['Garrowby Home']);
  // 300 at 6% is 18. 100 less 18 is 82, on 200.
  hand('basics/say-it', 2, 0, ['Price 500', '$300m at 6%', '20%, or $100m'], ['here $18m', '$82m, falls on $200m of your own money and not on $500m. So you make 41%', 'bad year', 'tax']);

  hand('returns/in-your-head', 1, 0, ['3x in 3 years', '2x in 3 years', '2.5x on $20m', '2.5x on $100m', '2.5x in 5 years', '20% a year for 5 years'], [0.4422, 0.2599, 50, 250, 0.2011, 2.488]);
  hand('returns/in-your-head', 2, 0, ['12% a year', '25% a year for 4 years', '3x in 9 years', '3x in 7 years', '$180m in, $540m out', '15% a year', '30% a year for 3 years'], [6.116, 2.441, 0.1298, 0.1699, 0.2457, 4.96, 2.197]);
  hand('returns/in-your-head', 3, 0, ['2.2x in 5', '5x in 5', '2.5x in 3', '$150m in. Sold after 5 years for $600m, with $300m', '$140m and want 25%', '$150m in. Sold after 5 years for $400m, with $100m'], [0.1708, 0.3797, 0.3572, 0.1487, 427.2, 0.1487]);
  hand('returns/from-dollars', 1, 0, ['$110m', '$165m', '5 years'], [1.5, 0.0845]);
  hand('returns/from-dollars', 2, 0, ['put $90m', 'EBITDA is $50m', 'pays 11x', 'owes $280m'], [270, 3, 0.2457]);
  // 400 less 90 plus 25 less 10 is 325, and four fifths of that is 260.
  hand('returns/from-dollars', 3, 0, ['put $130m', 'for $400m', 'own 20%', 'sale 90', 'company 25', 'sale 10'], [260, 2, 0.1487]);
  hand('returns/late', 1, 0, ['put $80m', '$240m back in year 5', 'year 7'], [0.2457, 0.1699]);
  // The fourth root of 3 is 1.3161. Times 720 is 947.6.
  hand('returns/late', 2, 0, ['put $240m', '$720m back in year 4', 'year 5'], [0.3161, 947.6, 227.6]);
  // 380 on 160 is 2.375, below 2.5. At 22% the two payments are worth 53.7 and 111, more than 160, so the IRR is above 22%. The plan has 20.1%.
  hand('returns/dividend', 2, 0, ['All at the end Some of it early', 'Today -160 -160', 'Year 1 0 0', 'Year 2 0 80', 'Year 3 0 0', 'Year 4 0 0', 'Year 5 400 300'], ['The multiple is lower, and the IRR is higher']);
  // At 22.4% the payments are worth 54.53 and 145.60, at 22.5% they are worth 54.40 and 145.00. 200 lies between.
  hand('returns/dividend', 3, 0, ['Today -200', 'Year 1 0', 'Year 2 0', 'Year 3 100', 'Year 4 0', 'Year 5 400'], [2.5, 0.2242]);
  hand('returns/need', 1, 0, ['puts $260m', '20% a year for 5 years'], [2.488, 647]);
  hand('returns/need', 2, 0, ['put $290m', '$75m of EBITDA and $120m of debt', '20% a year'], [721.6, 841.6, 11.22]);
  hand('returns/need', 3, 0, ['for $900m, with $120m', 'offer $250m', '20% a year'], [780, 313.5, 563.5]);
  // 3x in 4 years is 31.6%. 1.5x in 2 years is 22.5%.
  hand('returns/two-deals', 1, 0, ['Otterburn Staffing $100m $300m 4', 'Ulverdale Controls $230m $345m 2'], ['Otterburn Staffing']);
  // The cube root of 2.5, the sixth root of 4, and the cube root of 1.6.
  hand('returns/two-deals', 2, 0, ['2.5x after 3 years', '4x after 6 years'], [0.3572, 0.2599, 0.1696]);
  // 350 became 940 in three years, 2.69x. 315 became 655 in five, 2.08x.
  hand('returns/two-deals', 3, 0, ['Price $700m $450m', 'Borrowed $350m $135m', 'Sold for $1,120m $765m', 'Debt left at the sale $180m $110m', 'Years 3 5'], ['Zelham Machine Works']);
  hand('su/sides', 1, 0, ['New machines', 'founder keeps', 'bankers and lawyers', 'Goodwill', 'group of banks', 'managers put', 'pay its bills'], ['none', 'source', 'use', 'none', 'source', 'source', 'use']);
  hand('su/table', 1, 0, ['EBITDA of $100m', 'pays 8x', 'put up 4x', 'Fees are $15m', 'needs $20m'], [800, 835, 400, 435, 835]);
  // Advisers 1.5% of 600 is 9. Lenders 2% of 300 is 6. 600 + 9 + 6 + 15 is 630, less 300 and 20 is 310, of 330.
  hand('su/table', 2, 0, ['for 10x its EBITDA of $60m', '4x EBITDA and notes of 1x', '1.5% of the price', '2% of what they lend', '$15m of cash', 'put in $20m'], [600, 9, 6, 630, 240, 60, 310, 0.9394]);
  // 28 plus a quarter is 35, times 26 is 910. 910 + 180 + 30 is 1,120. Less 630 and 20.
  hand('su/table', 3, 0, ['premium of 25%', 'give 6x', 'today 28', 'in millions 26', 'Old debt 180', 'Cash 20', 'EBITDA 105', 'Fees 30'], [910, 180, 1120, 630, 470]);
  hand('su/gap', 1, 0, ['EBITDA of $70m', 'promised 6x', 'give 5.5x', 'be $365m'], [35, 400, 0.0959]);
  // 11 times 140 is 1,540, plus 35 is 1,575. 4.5 times 140 is 630.
  hand('su/gap', 2, 0, ['for 11x its EBITDA of $140m', 'fees are $35m', 'promised 6x', 'with 4.5x'], [210, 945, 0.6]);
  // 840 and 15 is 855. Less 350 from the lenders, 42 from the seller and 60 from the managers is 403, of 463.
  hand('su/gap', 3, 0, ['for 12x its EBITDA of $70m', 'fees are $15m', 'promised 6x and now give 5x', 'lend you 60%', 'put in $60m'], [42, 403, 0.8704]);
  hand('su/seller', 1, 0, ['on $300m', '$100m of debt', '$30m of cash'], [230]);
  hand('su/seller', 2, 0, ['for $500m', 'owns 40%', 'Debt 190', 'Cash 60', 'contract 75', 'closing day 67', 'lawyers 12'], [350, 140]);
  hand('su/seller', 3, 0, ['for $340m', 'owns 25%', 'Debt 80', 'Cash 20', 'contract 70', 'closing day 62', 'sold 18', 'lawyers 6'], [248, 62]);
  // A fifth of 440 is 88, and half of that is 44. The new equity is 440 less 264, or 176.
  hand('su/rollover', 2, 0, ['for $440m, with $264m of new debt', 'owns 20%', 'puts 50%'], [44, 0.25]);
  // A quarter of 800 is 200, and 80 of it goes back in, on 400 of equity. 120 kept, and a fifth of 800.
  hand('su/rollover', 3, 0, ['for $800m, with $400m of new debt', 'owns 25%', 'puts 40%', '$800m is left'], [0.2, 160, 280]);
  // 80 at 10x is 800. 400 less five times 24 is 280. 1,050 less 280 is 770, or 1.9 times 400.
  hand('paper/steps', 1, 0, ['EBITDA today is $80m'], ['10x EBITDA of $80m is $800m', 'check is $400m', '$24m is left each year', 'the debt to $280m', 'the fund gets $770m', '1.9x the check, or about 14%']);
  hand('paper/cash', 1, 0, ['EBITDA 110', 'Depreciation 6', 'Debt 400', 'rate 0.07', 'spending 6'], [28, 19, 57]);
  // 195 less 38 less 33 is 124, and a quarter of it is 31. 195 less 33, 31, 34 and 5.
  hand('paper/cash', 2, 0, ['EBITDA 195', 'Depreciation 38', 'Debt 550', 'rate 0.06', 'spending 34', 'working capital 5'], [33, 31, 92]);
  // Year one: 180 less 50, 26, 38 and 4. Year two: interest 43.8, tax on 110.2.
  hand('paper/cash', 3, 0, ['EBITDA 180', 'Depreciation 26', 'Debt 500', 'rate 0.1', 'spending 38', 'tied up in working capital 4'], [62, 438, 70.65]);
  // Year one: 115 less 45, 12 and 8, plus 4. Year two: interest 39.6, tax on 53.4.
  hand('paper/cash', 3, 1, ['EBITDA 115', 'Depreciation 22', 'Debt 450', 'rate 0.1', 'spending 8', 'sets free 4'], [54, 396, 54.05]);
  hand('paper/whole', 1, 0, ['EBITDA of $80m', 'grows by $9m', 'pay 10x, and 5.5x', 'pays off $16m'], [800, 440, 360, 125, 1250, 360, 890, 2.472, 0.1984]);
  // 100 less 8 less 28 is 64, taxed 16. 100 less 28, 16 and 8 is 48, five times is 240. The fifth root of 1.8 is 1.1247.
  hand('paper/whole', 2, 0, ['EBITDA of $100m', 'pay 7x, and 4x', 'at 7%', 'both $8m'], [700, 400, 300, 28, 16, 48, 700, 160, 540, 1.8, 0.1247]);
  // Year one 158 less 58, taxed 25, leaves 75. Year five 191 less 58, taxed 33, leaves 100. 435 of 600 is paid off. 8 times 191 less 165.
  hand('paper/whole', 3, 0, ['EBITDA of $150m', 'grows 5%', 'pay 8x, and 4x', 'at 8%', 'both $10m', 'two to four 260'], [1200, 600, 48, 158, 25, 75, 191, 100, 1528, 165, 1363, 2.272, 0.1783]);
  // 20 more at 9x is 180. A turn is 115, and debt is 90.
  hand('paper/change', 2, 0, ['check 450', 'year five 115', 'sale 9x'], ['$20m more EBITDA']);
  // 180 more makes 500 on 200, 20.1% a year. 1.6 times the money in four years is 12.5%.
  hand('paper/change', 3, 0, ['check 200', 'year five 60', 'sale 9x', 'gets 320'], ['$20m more EBITDA']);
  hand('debt/which-loan', 1, 0, ['same assets as the first loan', 'old owner', 'One lender', 'waits behind', 'credit card'], ['Second lien loan', 'Seller note', 'Unitranche', 'Mezzanine debt', 'Revolver']);
  hand('debt/rank', 1, 0, ['cannot pay everybody'], ['Term loan A', 'Senior notes', 'Mezzanine', 'equity']);
  hand('debt/rank', 2, 0, ['cannot pay everybody'], ['first claim', 'second claim', 'no claim on any asset', 'Junior debt', 'shares that the fund']);
  hand('debt/shortfall', 1, 0, ['owes $190m', '$200m on notes', 'for $130m'], [130, 0, 0]);
  // 7 times 70 is 490. 400 goes first, and 90 is left for the 150.
  hand('debt/shortfall', 2, 0, ['EBITDA of $70m', 'pays 7x', 'First loan 400', 'Second loan 150', 'Notes 80'], [400, 1, 90, 0.6, 0, 0, 0]);
  // 300 less 12 is 288, for 420 of loans that rank the same. That is 68.57% of 70 and of 350.
  hand('debt/shortfall', 3, 0, ['EBITDA of $60m', 'for 5x', 'take $12m', 'Revolver 70', 'Term loan 350', 'Notes 180'], [288, 48, 240, 0, 0]);
  // 300 less 20 is 280. The two loans take 250, and 30 is left for the notes.
  hand('debt/shortfall', 3, 1, ['EBITDA of $75m', 'for 4x', 'take $20m', 'Revolver 100', 'Term loan 150', 'Notes 140'], [280, 100, 150, 30, 0]);
  hand('debt/covenant', 1, 0, ['owes $90m', 'EBITDA of $20m', 'below 6x'], [15, 0.25]);
  // EBITDA is 48. 5.5 times that is 264.
  hand('debt/covenant', 2, 0, ['owes $270m', 'was $60m', 'by 20%', 'below 5.5x'], [5.625, 264, 6]);
  // 1,200 over 7.5 is 160. Interest is 96, and half as much again is 144.
  hand('debt/covenant', 3, 0, ['owes $1,200m at 8%', 'EBITDA of $200m', '7.5x', '1.5x'], [160, 144, 0.2]);
  // 7% of 570 is 39.9, and 11% of 100 is 11.
  hand('debt/sweep', 2, 0, ['has $30m left', 'Term loan B $600m 7%', 'Senior notes $100m 11%'], [6, 24, 570, 100, 50.9]);
  // 40 less 4 less 15 is 21, split in half. 8% of 385.5 is 30.84, and 11% of 250 is 27.5.
  hand('debt/sweep', 3, 0, ['has $40m left', '50% of what', 'Revolver $15m', 'Term loan B $400m 8%', 'Senior notes $250m 11%'], [4, 15, 10.5, 10.5, 385.5, 250, 58.34]);
  hand('debt/pik', 1, 0, ['$240m at 10%', '2 years'], [290.4]);
  // 1.1 four times over is 1.4641.
  hand('debt/pik', 2, 0, ['10% a year', '$280m', '4 years'], [392, 409.95, 17.95]);
  hand('value/split', 1, 0, ['for 12x EBITDA', 'later for 12x', 'from $70m to $105m', 'from $460m to $320m'], [380, 940, 560, 420, 140]);
  // 840 less 400 goes in, 990 less 220 comes back. 45 at 7x, one turn less on 165, and 180 of debt.
  hand('value/split', 2, 0, ['for 7x EBITDA', 'later for 6x', 'from $120m to $165m', 'from $400m to $220m'], [440, 770, 330, 315, -165, 180, 0.9545]);
  // EBITDA 96 and 147. 250 more sales at 12% is 30, and 2% of 1,050 is 21, both at 11x.
  hand('value/split', 3, 0, ['Revenue $800m $1,050m', 'margin 12% 14%', 'EBITDA 11x 11x', 'Debt $500m $380m'], [681, 330, 231, 0, 120]);
  // 45 from growth, 375 from three turns on 125, 50 from debt.
  hand('value/where-from', 2, 0, ['from a higher multiple', 'bought $120m $90m $40m', 'sold $125m $120m $45m', 'paid 9x 9x 7x', 'sold 12x 9x 7x'], ['Birchmoor Machine Works']);
  hand('value/savings', 1, 0, ['save $11m', 'costs $28m', 'at 8x'], [88, 60]);
  // Three years of 4 is 12, less 8 is 4, and three quarters of it is 3.
  hand('value/savings', 2, 0, ['save $4m', 'costs $8m', 'year 3', 'at 9x'], [36, 3, 39]);
  hand('value/add-ons', 1, 0, ['paid 12x', '$40m of EBITDA', 'for 5x'], [200, 280]);
  // 1,170 and 100 over 115.
  hand('value/add-ons', 2, 0, ['$90m of EBITDA for 13x', '$25m of EBITDA for 4x'], [1270, 11.043, 225]);
  // 120 less 40 goes in. 23 at 10x is 230, less 40.
  hand('value/add-ons', 3, 0, ['worth 10x', '$20m of EBITDA for 6x', 'saves $3m', 'pay for 2x'], [80, 190, 2.375]);
  hand('exit/which-way', 1, 0, ['keeps most of its shares', 'Another fund', 'still owns the whole', 'pays off debt', 'Nobody buys', 'competitor pays extra', 'publish its results'], ['ipo', 'sale', 'recap', 'ipo', 'recap', 'sale', 'ipo']);
  hand('exit/which-way', 2, 0, ['save $10m a year', 'no objection'], ['Sell it to the competitor']);
  // 890 over 500 is 1.78, and the square root of it is 1.334.
  hand('exit/wait', 1, 0, ['offers $500m', '$890m in year 6'], ['Wait. That earns about 33% a year']);
  hand('exit/wait', 2, 0, ['for 11x', '$110m', '$116m', '$290m', '$260m'], [920, 1016, 0.1043]);
  // The cube root of 2.033, the fourth root of 2.267, and 70 on 610.
  hand('exit/wait', 3, 0, ['put $300m', 'In year 3', 'offers $610m', '$680m in year 4'], [0.2669, 0.227, 0.1148]);
  hand('exit/recap', 2, 0, ['put $160m', '$50m of EBITDA and owes $150m', 'up to 4x', 'fee of 2%'], [50, 49, 0.30625]);
  // 680 less 280 less two times 21 is 358. At 16.46% the two payments are worth 172.8 and 167.1, together 340.
  hand('exit/recap', 3, 0, ['put $340m', 'expects $680m', 'In year 3', 'borrows $280m', '$273m of that', 'another $21m'], [358, 1.856, 0.1646]);
});
// Counted when the file is read, so it holds for any selection of tests.
describe('coverage', () => { it('every drill has an answer worked out on paper', () => { expect(all.map((d) => d.id).filter((id) => !PAPER.has(id))).toEqual([]); }); });
