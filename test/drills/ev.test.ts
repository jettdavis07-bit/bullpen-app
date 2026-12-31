/**
 * Enterprise value drills, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables and the given cells. The answer is then worked out here, with sums written in this file.
 * - What an event does to equity value, debt and cash is in a key written by hand (`EVENTS`). Enterprise value then follows from the bridge.
 * - Every drill has at least one question that was worked out on paper.
 * - Every sum in a worked answer has to be true as printed.
 */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build, type Drill, type Exercise, type Level } from '~/core/exercise';
import { arithmetic } from '~/core/parse';
import { gaveUp } from '~/drills/acct/_kit';
import { drills as shares } from '~/drills/ev/diluted';
import { drills as moves } from '~/drills/ev/moves';
import { drills as odd } from '~/drills/ev/other';
import { drills as pairs } from '~/drills/ev/pairs';

const all: Drill[] = [...moves, ...pairs, ...shares, ...odd];
const seeds = (count: number): number[] => Array.from({ length: count }, (_, i) => i * 104_729 + 7);
const get = (id: string): Drill => { const d = all.find((x) => x.id === `ev.${id}`); if (!d) throw new Error(`no drill ${id}`); return d; };
const cases = (id: string, level: Level, count = 40): Exercise[] => seeds(count).map((s) => build(get(id), s, level));
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------------------------------------ reading what is on the page

const NUMBER = /-?\$?\d[\d,]*(?:\.\d+)?(?:\s?(?:bn|m|billion|million|thousand|x|%)(?![a-z]))?/gi;
const SCALE: Record<string, number> = { bn: 1e3, billion: 1e3, m: 1, million: 1, thousand: 1e-3, x: 1, '%': 0.01 };
/** Money and shares in millions, percentages as fractions. */
function read(text: string): number {
  const m = /^(-?)\$?([\d,]*\.?\d*)\s?([a-z%]*)$/i.exec(text.trim());
  if (!m || !m[2]) return NaN;
  return (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, '')) * (SCALE[m[3].toLowerCase()] ?? (m[3] ? NaN : 1));
}
const numbers = (text: string): number[] => (text.match(NUMBER) ?? []).map(read);
const pick = (text: string, re: RegExp): number[] => { const m = re.exec(text); if (!m) throw new Error(`cannot read "${text}" with ${re}`); return m.slice(1).map(read); };
const half = (text: string): number => { const one = (text.match(NUMBER) ?? [''])[0], places = /\.(\d+)/.exec(one)?.[1].length ?? 0; return 0.5 * 10 ** -places * Math.abs(read(one.replace(/[\d,.]+/, '1'))); };
const worked = (side: string): number | null => arithmetic(side.replace(NUMBER, (x) => String(read(x))));
let skipped = 0, tried = 0;
/** What is wrong with a printed sum. A single number after the equals sign may be rounded, and nothing else. */
function untrue(math: string): string | null {
  for (const one of math.split(/,\s(?=.*=)/)) {
    const sides = one.split(/\s=\s/), got = sides.map(worked);
    if (sides.length < 2) continue;
    tried++;
    if (got.some((v) => v == null)) { skipped++; continue; }
    for (let i = 1; i < got.length; i++) { const a = got[i - 1] as number, b = got[i] as number, give = (sides[i].match(NUMBER) ?? []).length > 1 ? 0 : half(sides[i]) * 1.02; if (Math.abs(a - b) > give + 1e-9) return `"${one}" comes to ${a}`; }
  }
  return null;
}
const asked = (t: Exercise): number[] => (t.kind === 'number' ? t.fields.map((f) => f.answer) : []);
const value = (x: number | string): number => (typeof x === 'number' ? x : numbers(x)[0]);
/** The first fact, or row of a table, whose label fits. */
function fact(t: Exercise, re: RegExp): number {
  for (const b of t.show ?? []) {
    if (b.type === 'facts') { const f = b.items.find((i) => re.test(i.label)); if (f) return value(f.value); }
    if (b.type === 'table') { const r = b.rows.find((x) => re.test(String(x[0]))); if (r) return value(r[r.length - 1] as number | string); }
  }
  throw new Error(`no ${re} in ${JSON.stringify(t.show)?.slice(0, 600)}`);
}
const maybe = (t: Exercise, re: RegExp): number => { try { return fact(t, re); } catch { return 0; } };
/** The cells of a grid by label, given and asked alike. */
function grid(t: Exercise, re: RegExp): number[] {
  if (t.kind !== 'grid') throw new Error('not a grid');
  const r = t.rows.find((x) => re.test(x.label));
  if (!r) throw new Error(`no line ${re} in ${t.rows.map((x) => x.label).join(' | ')}`);
  return r.cells.flatMap((c) => (typeof c === 'number' ? [c] : typeof c === 'string' ? [] : 'given' in c ? [c.given] : 'ask' in c ? [c.answer] : []));
}
const right = (t: Exercise): string[] => (t.kind === 'choice' ? t.options.filter((o) => o.correct).map((o) => String(o.text)) : []);
const near = (got: number, want: number, why: string): void => expect(Math.abs(got - want), `${why}: the drill says ${got}, worked out here as ${want}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(want)));
const all3 = (got: number[], want: number[], why: string): void => { expect(got.length, why).toBe(want.length); want.forEach((w, i) => near(got[i], w, `${why} [${i}]`)); };
const same = (id: string, level: Level, solve: (t: Exercise) => number[], count = 40): void => { for (const t of cases(id, level, count)) all3(asked(t), solve(t), t.prompt); };

// ------------------------------------------------------------------------------------------------ the same rules for every drill

describe('every drill', () => {
  for (const d of all) for (const level of d.levels) it(`${d.id} at level ${level}: worked sums are true, and forty in a row do not repeat`, () => {
    const bad = new Set<string>(), seen = new Set<string>();
    for (const t of cases(d.id.slice(3), level)) {
      for (const s of t.solution.steps) if (s.math) { const w = untrue(s.math); if (w) bad.add(w); }
      seen.add(JSON.stringify([t.prompt, t.show, t.kind === 'choice' ? t.options.map((o) => o.text).sort() : 0, t.kind === 'grid' ? t.rows : 0, t.kind === 'sort' ? t.cards.map((c) => c.text).sort() : 0]));
      expect(check(t, perfect(t)).right, t.prompt).toBe(true);
    }
    expect([...bad].slice(0, 5)).toEqual([]);
    expect(seen.size).toBeGreaterThanOrEqual(25);
  });
  it('most worked sums can be read here', () => { expect(tried).toBeGreaterThan(200); expect(skipped / tried).toBeLessThan(0.05); });
  it('never runs out of tries for clean numbers', () => { const before = gaveUp.times; for (const d of all) for (const l of d.levels) for (const s of seeds(80)) build(d, s, l); expect(gaveUp.times - before).toBe(0); }, 120_000);
  it('has a name of two to six words', () => { for (const d of all) { const words = d.name.split(' ').length; expect(words, d.name).toBeGreaterThanOrEqual(2); expect(words, d.name).toBeLessThanOrEqual(6); } });
});

// ------------------------------------------------------------------------------------------------ what moves each value

/** A change, by hand: equity value, debt, cash, everything else that is added in the bridge, and what one share does. */
interface Change { e?: number; d?: number; c?: number; o?: number; share: 'same' | 'up' | 'down' }
const M = '(\\$[\\d,.]+m)', P = '([\\d.]+%)';
const EVENTS: [string, (n: number[]) => Change][] = [
  [`borrows ${M} and leaves the cash in the bank`, ([a]) => ({ d: a, c: a, share: 'same' })],
  [`borrows ${M} and uses all of it to buy back its own stock`, ([a]) => ({ e: -a, d: a, share: 'same' })],
  [`borrows ${M} and pays all of it out as a one-off dividend`, ([a]) => ({ e: -a, d: a, share: 'down' })],
  [`borrows ${M} and spends all of it on a new factory`, ([a]) => ({ d: a, share: 'same' })],
  [`uses ${M} of its cash to pay down debt`, ([a]) => ({ d: -a, c: -a, share: 'same' })],
  [`has ${M} of convertible debt that you have been counting as debt.*take shares instead`, ([a]) => ({ e: a, o: -a, share: 'same' })],
  [`draws ${M} on its credit line to pay suppliers it already owed`, ([a]) => ({ d: a, share: 'same' })],
  [`sells ${M} of new stock and leaves the cash in the bank`, ([a]) => ({ e: a, c: a, share: 'same' })],
  [`sells ${M} of new stock and uses the money to pay down debt`, ([a]) => ({ e: a, d: -a, share: 'same' })],
  [`sells ${M} of new stock and spends all of the money on a new factory`, ([a]) => ({ e: a, share: 'same' })],
  [`spends ${M} of its cash on buying back its own stock`, ([a]) => ({ e: -a, c: -a, share: 'same' })],
  [`pays an? ${M} dividend out of its cash`, ([a]) => ({ e: -a, c: -a, share: 'down' })],
  [`issues ${M} of preferred stock and leaves the cash in the bank`, ([a]) => ({ o: a, c: a, share: 'same' })],
  [`issues ${M} of preferred stock and uses the money to buy back common stock`, ([a]) => ({ e: -a, o: a, share: 'same' })],
  [`with ${M} of equity value splits its stock (\\d+) for 1`, () => ({ share: 'down' })],
  [`sells ${M} of new stock and pays all of it out as a dividend to the shareholders it had before`, () => ({ share: 'down' })],
  [`sells ${M} of new stock, pays its bankers ${P} of that, and keeps the rest in cash`, ([a, f]) => ({ e: a - a * f, c: a - a * f, share: 'down' })],
  [`spends ${M} of its cash on a new factory`, ([a]) => ({ c: -a, share: 'same' })],
  [`spends ${M} of its cash on a project\\. The project’s future cash flows are worth ${M} today`, ([a, w]) => ({ e: w - a, c: -a, share: 'up' })],
  [`spends ${M} of its cash on extra inventory`, ([a]) => ({ c: -a, share: 'same' })],
  [`Customers pay ${M} of bills that a company sent them last quarter`, ([a]) => ({ c: a, share: 'same' })],
  [`Customers who used to pay a software company month by month pay ${M} up front`, ([a]) => ({ c: a, share: 'same' })],
  [`sells its headquarters for ${M} in cash and rents it back under an operating lease`, ([a]) => ({ c: a, share: 'same' })],
  [`buys a competitor for ${M} in cash`, ([a]) => ({ c: -a, share: 'same' })],
  [`borrows ${M} and buys a competitor with it`, ([a]) => ({ d: a, share: 'same' })],
  [`buys a competitor for ${M} and pays with its own stock`, ([a]) => ({ e: a, share: 'same' })],
  [`pays ${M} in its own stock for all the shares of a competitor\\. The competitor also has ${M} of debt`, ([a, b]) => ({ e: a, d: b, share: 'same' })],
  [`pays ${M} in cash for a competitor that is worth only ${M}`, ([a, w]) => ({ e: w - a, c: -a, share: 'down' })],
  [`buys a competitor that has no debt and is worth ${M} on its own\\. It pays an? ${P} premium in cash\\. The savings from combining are worth ${M}`, ([w, p, s]) => ({ e: s - w * p, c: -w * (1 + p), share: s - w * p > 1e-9 ? 'up' : s - w * p < -1e-9 ? 'down' : 'same' })],
  [`sells a division for ${M} in cash, which is what it is worth, and keeps the money`, ([a]) => ({ c: a, share: 'same' })],
  [`Investors value one of a company’s divisions at ${M}\\. The company sells it for ${M} in cash after tax`, ([w, a]) => ({ e: a - w, c: a, share: 'up' })],
  [`sells a division for ${M}, which is what it is worth, and pays all of it out as a dividend`, ([a]) => ({ e: -a, share: 'down' })],
  [`turns a division worth ${M} into a company of its own and gives all of its stock to the shareholders`, ([a]) => ({ e: -a, share: 'down' })],
  [`with ${M} of equity value beats its earnings forecast, and the stock jumps ${P}`, ([a, p]) => ({ e: a * p, share: 'up' })],
  [`a company’s shares fall ${P} with it\\. The company had ${M} of equity value`, ([p, a]) => ({ e: -a * p, share: 'down' })],
  [`offers to buy a company for ${P} more than its share price.*Its equity value was ${M}`, ([p, a]) => ({ e: a * p, share: 'up' })],
  [`trades at ([\\d.]+x) EBITDA\\. It finds a way to cut ${M} a year`, ([m, s]) => ({ e: m * s, share: 'up' })],
  [`writes down ${M} of goodwill`, () => ({ share: 'same' })],
  [`depreciate its equipment faster in its financial statements, which adds ${M}.*Its tax return stays the same`, () => ({ share: 'same' })],
  [`loses a lawsuit that nobody saw coming and pays ${M} in cash\\. It can deduct the payment, and its tax rate is ${P}`, ([a, t]) => ({ e: -a * (1 - t), c: -a * (1 - t), share: 'down' })],
  [`gets a one-off tax refund of ${M}`, ([a]) => ({ e: a, c: a, share: 'up' })],
  [`A fire destroys a warehouse worth ${M}\\. It was not insured`, ([a]) => ({ e: -a, share: 'down' })],
];
function change(text: string): Required<Change> & { ev: number } {
  const hits = EVENTS.flatMap(([re, f]) => { const m = new RegExp(re).exec(text); return m ? [f(m.slice(1).map(read))] : []; });
  expect(hits.length, `one event, and only one, fits "${text}"`).toBe(1);
  const { e = 0, d = 0, c = 0, o = 0, share } = hits[0];
  return { e, d, c, o, share, ev: e + d + o - c };
}
/** Which bin every card belongs in, by hand. */
const WHERE: Record<string, 'equity' | 'ev' | 'both' | 'neither'> = {
  'Borrows and keeps the cash': 'neither', 'Pays down debt with cash': 'neither', 'Issues preferred stock and keeps the cash': 'neither', 'Sells new stock to pay a dividend': 'neither', 'Signs an operating lease': 'neither', 'Buys a small stake in another company with cash': 'neither',
  'Buys out the other owners of a subsidiary with cash': 'neither', 'Sells part of a subsidiary and keeps control': 'neither', 'Writes down goodwill': 'neither', 'Depreciates its equipment faster in its accounts': 'neither',
  'Borrows to buy back stock': 'equity', 'Borrows to pay a dividend': 'equity', 'Convertible debt, counted as debt so far, turns into stock': 'equity', 'Sells new stock and keeps the cash': 'equity', 'Sells new stock to pay down debt': 'equity', 'Buys back stock with cash': 'equity', 'Pays a dividend': 'equity',
  'Issues preferred stock to buy back common': 'equity', 'A stake in another company gains value': 'equity', 'Agrees to a fine it will pay later': 'equity', 'The gap in its pension plan grows': 'equity',
  'Borrows to build a factory': 'ev', 'Buys a factory with cash': 'ev', 'Draws on its credit line to pay suppliers': 'ev', 'Stocks up on goods and pays cash': 'ev', 'Collects what customers owe': 'ev', 'Customers pay a year ahead': 'ev', 'Sells its headquarters and rents it back': 'ev', 'Takes trucks on a finance lease': 'ev',
  'Buys a competitor with cash': 'ev', 'Buys a competitor with debt': 'ev', 'Sells a division for cash': 'ev',
  'Sells new stock to build a factory': 'both', 'Buys a competitor with stock': 'both', 'Sells a division and pays out the money': 'both', 'Spins off a division to its shareholders': 'both', 'Loses an uninsured building in a fire': 'both',
};

describe('what moves each value', () => {
  it('both values, from a key written by hand', () => {
    for (const level of [1, 2, 3] as const) same('moves/both-values', level, (t) => { const x = change(t.prompt); return [x.e, x.ev]; }, 80);
  });
  it('every card is in the bin that the key gives it, and every bin is used', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('moves/sort', level)) {
      if (t.kind !== 'sort') throw new Error('not a sort');
      for (const c of t.cards) expect(c.bin, String(c.text)).toBe(WHERE[String(c.text)]);
      expect(new Set(t.cards.map((c) => c.bin)).size).toBe(4);
      expect(t.cards.length).toBe([5, 7, 8][level - 1]);
    }
  });
  it('the bridge after one event and after two', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('moves/before-and-after', level)) {
      const told = t.prompt.replace(/ Fill in the bridge.*/, '').split(/ Then it /).map((x) => change(x)), E = grid(t, /^Equity/), D = grid(t, /^Plus debt/), C = grid(t, /^Less cash/), EV = grid(t, /^(Enterprise value|EV)$/);
      expect(told.length).toBe(level === 1 ? 1 : 2);
      E.forEach((_, i) => near(EV[i], E[i] + D[i] - C[i], t.prompt));
      told.forEach((x, i) => { near(E[i + 1], E[i] + x.e, t.prompt); near(D[i + 1], D[i] + x.d, t.prompt); near(C[i + 1], C[i] + x.c, t.prompt); });
    }
  });
  it('one share after an event', () => {
    for (const level of [1, 2] as const) same('moves/per-share', level, (t) => {
      const [n, p] = pick(t.prompt, /has (\d+ million) shares that trade at (\$[\d.]+)/), k = /splits its stock (\d+) for 1/.exec(t.prompt);
      if (k) return [n * p, p / +k[1]];
      const x = change(t.prompt), trade = /buy back its own stock|buying back its own stock/.test(t.prompt) ? -1 : /of new stock|with its own stock/.test(t.prompt) ? 1 : 0, count = n + (trade * Math.abs(x.e)) / p, worth = n * p + x.e;
      return level === 1 ? [worth, worth / count] : [worth, count, worth / count];
    });
    same('moves/per-share', 3, (t) => {
      const [n, p] = pick(t.prompt, /has (\d+ million) shares that trade at (\$[\d.]+)/), sells = /sells new shares/.test(t.prompt), [money, at] = sells ? pick(t.prompt, /To raise (\$[\d,.]+m) in a hurry, it sells new shares at (\$[\d.]+)/) : pick(t.prompt, /spends (\$[\d,.]+m) .* pays (\$[\d.]+), above/), s = sells ? 1 : -1;
      expect(sells ? at < p : at > p, t.prompt).toBe(true);
      return [n * p + s * money, n + (s * money) / at, (n * p + s * money) / (n + (s * money) / at)];
    });
  });
  it('dollars and percent', () => {
    const net = (t: Exercise) => maybe(t, /^Net debt/) - maybe(t, /^Net cash/), way = (t: Exercise) => (/ (fall|less) |less than/.test(t.prompt) ? -1 : 1) * pick(t.prompt, /([\d.]+%)/)[0];
    same('moves/in-percent', 1, (t) => { const e = fact(t, /^Equity/), x = e * way(t); return [x, x / (e + net(t))]; });
    same('moves/in-percent', 2, (t) => { const v = fact(t, /^Enterprise/), x = v * way(t); return [x, x / (v - net(t))]; });
    for (const t of cases('moves/in-percent', 3)) {
      const v = pick(t.prompt, /worth (\$[\d,.]+m) each/)[0], x = v * pick(t.prompt, /worth ([\d.]+%) /)[0] * (/% less/.test(t.prompt) ? -1 : 1), rows = ['A', 'B', 'C'].map((c) => grid(t, new RegExp(`^${c}$`)));
      expect(rows.map(([d]) => Math.sign(d))).toEqual([0, 1, -1]);
      for (const [d, e, moved] of rows) all3([e, moved], [v - d, x / (v - d)], t.prompt);
    }
  });
  it('one sentence of the intern is wrong, and it is the one that is marked', () => {
    for (const level of [2, 3] as const) for (const t of cases('moves/wrong-sentence', level, 80)) {
      if (t.kind !== 'choice') throw new Error('not a choice');
      const x = change(t.prompt), share = { up: 'Each share is worth more than before.', down: 'Each share is worth less than before.', same: 'Each share is worth what it was before.' }[x.share];
      const holds = (s: string): boolean => {
        if (/^Each share/.test(s)) return s === share;
        const by = /goes (up|down) by (\$[\d,.]+m)/.exec(s), said = by ? (by[1] === 'up' ? 1 : -1) * read(by[2]) : 0, is = /^Cash/.test(s) ? x.c : /^Debt/.test(s) ? x.d : /^Equity value/.test(s) ? x.e : /^Enterprise value/.test(s) ? x.ev : NaN;
        expect(is, s).not.toBeNaN();
        return Math.abs(said - is) < 1e-6;
      };
      for (const o of t.options) expect(holds(String(o.text)), `${t.prompt} ${o.text}`).toBe(!o.correct);
      expect(t.options.length).toBeGreaterThanOrEqual(4);
    }
  });
});

// ------------------------------------------------------------------------------------------------ matching multiples

/** Which value goes over each number, by hand. */
const OVER: Record<'ev' | 'equity', string[]> = {
  ev: ['revenue', 'ebitda', 'ebit', 'number of stores', 'gross profit', 'unlevered free cash flow', 'invested capital', 'ebitdar', 'barrels of oil in the ground', 'revenue expected next year', 'ebit less tax at the full rate', 'ebitda less capital spending', 'pre-tax income plus interest expense', 'net income plus interest and taxes', 'net income plus interest after tax'],
  equity: ['net income', 'pre-tax income', 'book equity', 'dividends on common stock', 'levered free cash flow', 'tangible book value', 'funds from operations', 'net income expected next year', 'ebitda less interest', 'net income plus d&a', 'net income plus taxes', 'ebit less interest expense', 'cash from operations less capital spending, as us companies report it'],
};
const sideOf = (what: string): 'ev' | 'equity' => { const w = what.toLowerCase(), ev = OVER.ev.includes(w), eq = OVER.equity.includes(w); expect(ev !== eq, `the key has "${what}" once`).toBe(true); return ev ? 'ev' : 'equity'; };
const earn = (ebit: number, interest: number, tax: number): number => ebit - interest - (ebit - interest) * tax;

describe('matching multiples', () => {
  it('every number is under the value that the key gives it', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('pairs/which-value', level)) {
      if (t.kind !== 'sort') throw new Error('not a sort');
      for (const c of t.cards) expect(c.bin, String(c.text)).toBe(sideOf(String(c.text)));
      expect(new Set(t.cards.map((c) => c.bin)).size).toBe(2);
      expect(t.cards.length).toBe([5, 6, 7][level - 1]);
    }
  });
  it('EV/EBITDA, EV/EBIT and P/E', () => {
    same('pairs/three-multiples', 1, (t) => [fact(t, /^Enterprise value/) / fact(t, /^EBITDA/), fact(t, /^Equity value/) / fact(t, /^Net income/)]);
    same('pairs/three-multiples', 2, (t) => { const e = fact(t, /^Equity value/), v = e + fact(t, /^Debt/) - fact(t, /^Cash/), x = fact(t, /^EBITDA/), ebit = x - fact(t, /^D&A/); return [v, v / x, v / ebit, e / earn(ebit, fact(t, /^Interest/), fact(t, /^Tax/))]; });
    same('pairs/three-multiples', 3, (t) => {
      // Any EBITDA has to give the same answer, so this one is not a round number.
      const x = 37, [m, da, tax] = pick(t.prompt, /trades at ([\d.]+x) EBITDA\. D&A is ([\d.]+%) of EBITDA, and the tax rate is ([\d.]+%)\./), owes = /Its debt is ([\d.]+x) EBITDA and costs ([\d.]+%) a year/.exec(t.prompt), [k, r] = owes ? owes.slice(1).map(read) : [0, 0], ebit = x - x * da;
      expect(!owes).toBe(/no debt and no cash/.test(t.prompt));
      return [(m * x) / ebit, (m * x - k * x) / earn(ebit, k * x * r, tax)];
    }, 80);
  });
  it('one multiple has the wrong value on top, and it is the one that is marked', () => {
    for (const level of [1, 2] as const) for (const t of cases('pairs/mixed', level, 80)) {
      if (t.kind !== 'choice') throw new Error('not a choice');
      expect(t.options.length).toBe(4);
      for (const o of t.options) { const m = /^(Enterprise|Equity) value \/ \(?(.+?)\)?$/.exec(String(o.text))!; expect((m[1] === 'Enterprise' ? 'ev' : 'equity') === sideOf(m[2]), String(o.text)).toBe(!o.correct); }
    }
  });
  it('the intern’s multiples, put right', () => {
    for (const t of cases('pairs/mixed', 3)) {
      const x = grid(t, /^EBITDA$/), nd = grid(t, /^Net debt$/), mixed = grid(t, /^Equity value \/ EBITDA$/), v = grid(t, /^Enterprise value$/), m = grid(t, /^EV \/ EBITDA$/);
      all3(v, [0, 1].map((i) => mixed[i] * x[i] + nd[i]), t.prompt); all3(m, [0, 1].map((i) => mixed[i] + nd[i] / x[i]), t.prompt);
      expect(mixed[0], 'A looks cheaper').toBeLessThan(mixed[1]);
      expect(nd[0] / x[0], 'A carries more debt for its size').toBeGreaterThan(nd[1] / x[1]);
      expect(m[0], 'and it is not').toBeGreaterThanOrEqual(m[1] - 1e-9);
      expect(/net debt is negative/.test(t.prompt)).toBe(nd[1] < 0);
      expect(String(t.solution.answer)).toContain(Math.abs(m[0] - m[1]) < 1e-9 ? 'Both cost the same' : 'A is the more expensive one');
    }
  });
  it('the same business with and without debt', () => {
    for (const t of cases('pairs/more-debt', 1)) { const [v, d] = pick(t.prompt, /worth (\$[\d,.]+m)\. .* owes (\$[\d,.]+m)\./), [x] = grid(t, /^EBITDA$/); all3(grid(t, /^Equity value$/), [v, v - d], t.prompt); all3(grid(t, /^EV \/ EBITDA$/), [v / x, v / x], t.prompt); all3(grid(t, /^Equity value \/ EBITDA$/), [v / x, (v - d) / x], t.prompt); }
    for (const t of cases('pairs/more-debt', 2)) {
      const [d, r, tax] = pick(t.prompt, /owes (\$[\d,.]+m) at ([\d.]+%) interest\. Both pay ([\d.]+%) tax/), [v] = grid(t, /^Enterprise value$/), [ebit] = grid(t, /^EBIT$/), net = [earn(ebit, 0, tax), earn(ebit, d * r, tax)];
      all3(grid(t, /^Interest$/), [0, d * r], t.prompt); all3(grid(t, /^Net income$/), net, t.prompt); all3(grid(t, /^Equity value$/), [v, v - d], t.prompt); all3(grid(t, /^P\/E$/), [v / net[0], (v - d) / net[1]], t.prompt);
      expect((v - d) / net[1], 'the text says that debt lowers the P/E').toBeLessThan(v / net[0]);
    }
    let up = 0, down = 0;
    same('pairs/more-debt', 3, (t) => {
      const v = fact(t, /^Enterprise/), ebit = fact(t, /^EBIT/), d = fact(t, /^Debt/), i = d * fact(t, /^Interest/), tax = fact(t, /^Tax/), a = v / earn(ebit, 0, tax), b = (v - d) / earn(ebit, i, tax), even = 1 / (fact(t, /^Interest/) * (1 - tax));
      // Price the business so that A trades at the turning point. Then B has to trade there too.
      near((even * earn(ebit, 0, tax) - d) / earn(ebit, i, tax), even, 'the turning point');
      expect(b > a).toBe(a > even); if (b > a) up++; else down++;
      expect(String(t.solution.steps[4].say)).toContain(b > a ? 'leaves something higher' : 'leaves something lower');
      return [a, b, even];
    });
    expect(Math.min(up, down), 'both ways come up').toBeGreaterThan(5);
  });
  it('from revenue to EBITDA and back', () => {
    same('pairs/margin', 1, (t) => { const [s, m] = pick(t.prompt, /trades at ([\d.]+x) revenue, and its EBITDA margin is ([\d.]+%)/); return [s / m]; });
    const kinds = new Set<string>();
    same('pairs/margin', 2, (t) => {
      const two = /^Company A trades at ([\d.]+x) revenue and company B at ([\d.]+x), so A looks cheaper\. The EBITDA margin of A is ([\d.]+%), and that of B is ([\d.]+%)/.exec(t.prompt);
      kinds.add(two ? 'two' : 'one');
      if (two) { const [a, b, ma, mb] = two.slice(1).map(read); expect(a).toBeLessThan(b); expect(a / ma).toBeGreaterThan(b / mb); return [a / ma, b / mb]; }
      const [m, r, g] = pick(t.prompt, /trade at ([\d.]+x) EBITDA\. .* has (\$[\d,.]+m) of revenue and an EBITDA margin of ([\d.]+%)/); return [m * r * g, (m * r * g) / r];
    });
    expect(kinds.size).toBe(2);
    same('pairs/margin', 3, (t) => { const [s, g, y, m] = pick(t.prompt, /trades at ([\d.]+x) revenue\. .* grow ([\d.]+%) a year, and in (\d+) years its EBITDA margin should reach ([\d.]+%)/); let sales = 1; for (let i = 0; i < y; i++) sales += sales * g; return [s / m, s / (sales * m)]; });
  });
});

// ------------------------------------------------------------------------------------------------ diluted shares

/** New shares from options, the short way: what the holders gain, paid out in stock. */
const gain = (count: number, strike: number, price: number): number => (price > strike ? (count * (price - strike)) / price : 0);
/** A holder of a convertible compares the shares with the money. */
const swap = (principal: number, at: number, price: number): { shares: number; debt: number } => ((principal / at) * price > principal ? { shares: principal / at, debt: 0 } : { shares: 0, debt: principal });
const MIL = '([\\d.]+) million', USD = '(\\$[\\d,.]*\\d)';

describe('diluted shares', () => {
  it('one group of options, stock units, and the price from the value', () => {
    same('diluted/treasury', 1, (t) => { const [b, c, k, p] = pick(t.prompt, new RegExp(`has ${MIL} basic shares and ${MIL} options with a strike of ${USD}\\. The stock trades at ${USD}\\.`)); return [c * k, c - gain(c, k, p), b + gain(c, k, p)]; });
    let out = 0;
    same('diluted/treasury', 2, (t) => { const [p, b, c, k, u] = pick(t.prompt, new RegExp(`trades at ${USD}\\. It has ${MIL} basic shares, ${MIL} options with an? ${USD} strike, and ${MIL} restricted`)), more = gain(c, k, p); if (!more) out++; return [more, b + more + u, (b + more + u) * p]; });
    expect(out, 'some options are out of the money').toBeGreaterThan(4);
    let two = 0;
    same('diluted/treasury', 3, (t) => {
      const [v, b, c, k] = pick(t.prompt, new RegExp(`worth ${M}\\. There are ${MIL} basic shares and ${MIL} options with an? ${USD} strike`)), far = new RegExp(`and another ${MIL} with an? ${USD} strike`).exec(t.prompt), [c2, k2] = far ? far.slice(1).map(read) : [0, 1];
      if (far) two++;
      let low = 0, high = v / b;
      for (let i = 0; i < 200; i++) { const p = (low + high) / 2; if (p * (b + gain(c, k, p) + gain(c2, k2, p)) > v) high = p; else low = p; }
      return [low, b + gain(c, k, low) + gain(c2, k2, low)];
    });
    expect(two).toBeGreaterThan(8);
  });
  it('several groups in a table', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('diluted/table', level)) {
      if (t.kind !== 'grid') throw new Error('not a grid');
      const [p, b] = pick(t.prompt, new RegExp(`trades at ${USD} and has ${MIL} basic shares`));
      let total = b;
      for (const r of t.rows.slice(0, -1)) {
        const got = grid(t, new RegExp(`^${r.label.replace(/[$.]/g, '\\$&')}$`)), o = /^([\d.]+m) options at (\$[\d.]+)$/.exec(r.label), u = /^([\d.]+m) stock units$/.exec(r.label), c = /^(\$[\d,.]+m) bond, converts at (\$[\d.]+)$/.exec(r.label);
        if (o) { const [n, k] = o.slice(1).map(read), more = gain(n, k, p); all3(got, [more ? n - more : 0, more], `${t.prompt} ${r.label}`); total += more; }
        else if (u) { all3(got, [read(u[1])], r.label); total += read(u[1]); }
        else if (c) { const [d, k] = c.slice(1).map(read), s = swap(d, k, p).shares; all3(got, [s], r.label); total += s; }
        else throw new Error(`cannot read ${r.label}`);
      }
      all3(grid(t, /^Diluted shares$/), [total], t.prompt);
      expect(t.rows.length).toBe([3, 5, 6][level - 1]);
    }
  });
  it('convertible bonds are shares or debt, and never both', () => {
    const ways = new Set<boolean>();
    same('diluted/convertible', 1, (t) => { const [d, k, p] = pick(t.prompt, new RegExp(`has an? ${M} convertible bond that can be turned into stock at ${USD} a share\\. The stock trades at ${USD}\\.`)), s = swap(d, k, p); ways.add(s.debt > 0); return [s.shares, s.debt]; });
    for (const level of [2, 3] as const) same('diluted/convertible', level, (t) => {
      const p = fact(t, /^Share price/), items = (t.show ?? []).flatMap((x) => (x.type === 'facts' ? x.items : [])), bonds = items.flatMap((i) => { const at = /^Bond.*converts at (\$[\d.]+)$/.exec(i.label); return at ? [swap(value(i.value), read(at[1]), p)] : []; });
      expect(bonds.length).toBe(level - 1);
      if (level === 3) expect(bonds.filter((x) => x.debt).length).toBe(1); else ways.add(bonds[0].debt > 0);
      const n = fact(t, /^Basic/) + sum(bonds.map((x) => x.shares));
      return [n, n * p, n * p + fact(t, /^Other debt/) + sum(bonds.map((x) => x.debt)) - fact(t, /^Cash/)];
    });
    expect(ways.size).toBe(2);
  });
  it('the count at the offer', () => {
    same('diluted/offer', 1, (t) => { const [, q, b, c, k] = pick(t.prompt, new RegExp(`trades at ${USD}, and a buyer offers ${USD} a share\\. There are ${MIL} basic shares and ${MIL} options with an? ${USD} strike`)), n = b + gain(c, k, q); return [n, n * q]; });
    same('diluted/offer', 2, (t) => { const [p, up, b, c, k, c2, k2] = pick(t.prompt, new RegExp(`trades at ${USD}, and a buyer offers ${P} more\\. There are ${MIL} basic shares, ${MIL} options with an? ${USD} strike and ${MIL} with an? ${USD} strike`)), q = p + p * up, n = b + gain(c, k, q) + gain(c2, k2, q); expect(k2 > p && k2 < q, 'the second group only counts at the offer').toBe(true); return [q, n, n * q]; });
    for (const t of cases('diluted/offer', 3)) {
      const [b, c, k, d, at, up] = pick(t.prompt, new RegExp(`has ${MIL} basic shares, ${MIL} options with an? ${USD} strike, and an? ${M} bond that converts at ${USD}\\. A buyer offers ${P} more`)), prices = grid(t, /^Share price$/);
      near(prices[1], prices[0] * (1 + up), 'the offer');
      const o = prices.map((p) => gain(c, k, p)), s = prices.map((p) => swap(d, at, p).shares), n = prices.map((_, i) => b + o[i] + s[i]);
      all3(grid(t, /^From the options$/), o, t.prompt); all3(grid(t, /^From the bond$/), s, t.prompt); all3(grid(t, /^Diluted shares$/), n, t.prompt); all3(grid(t, /^Equity value$/), n.map((x, i) => x * prices[i]), t.prompt);
      expect(s[0]).toBe(0); expect(s[1]).toBeGreaterThan(0);
    }
  });
  it('what adds all, part or none', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('diluted/what-counts', level)) {
      if (t.kind !== 'sort') throw new Error('not a sort');
      const [p] = pick(t.prompt, /trades at (\$[\d.]+)\./);
      for (const c of t.cards) {
        const s = String(c.text), bond = /^Convertible (?:bond|preferred stock), conversion price (\$[\d.]+)$/.exec(s), paid = /^(?:Options|Warrants) with an? (\$[\d.]+) strike/.exec(s);
        const want = bond ? (p > read(bond[1]) ? 'all' : 'none') : paid ? (p > read(paid[1]) ? 'part' : 'none') : /restricted stock units$|target has been met$/.test(s) ? 'all' : /bought back$|may grant later$|was missed$/.test(s) ? 'none' : `no key for ${s}`;
        expect(c.bin, `${s} at ${p}`).toBe(want);
      }
      expect(new Set(t.cards.map((c) => String(c.text))).size).toBe(t.cards.length);
      expect(new Set(t.cards.map((c) => c.bin)).size).toBe(3);
    }
  });
  it('one line of the analyst is wrong, and it is the one that is marked', () => {
    const seen = new Set<string>();
    for (const level of [2, 3] as const) for (const t of cases('diluted/wrong-line', level, 80)) {
      if (t.kind !== 'choice') throw new Error('not a choice');
      const [p] = pick(t.prompt, /trades at (\$[\d.]+)\./), eq = (x: number, y: number) => Math.abs(x - y) < 1e-6, amount = (x: string) => (x === 'nothing' ? 0 : read(x));
      const holds = (s: string): boolean => {
        const full = /^The ([\d.]+m) options at (\$[\d.]+) bring in (\$[\d,.]+m), which buys back ([\d.]+m) shares\. They add (nothing|[\d.]+m)\.$/.exec(s), short = /^The ([\d.]+m) options at (\$[\d.]+) (?:are all used\. They )?add (nothing|[\d.]+m)\.$/.exec(s), units = /^The ([\d.]+m) restricted stock units (?:bring in no money, so they )?add (nothing|[\d.]+m)\.$/.exec(s), bond = /^The (\$[\d,.]+m) bond converts at (\$[\d.]+), so it (.+)$/.exec(s);
        if (full) { const [c, k, m, back] = full.slice(1, 5).map(read), add = gain(c, k, p); return p > k && eq(m, c * k) && eq(back, c - add) && eq(amount(full[5]), add); }
        if (short) return eq(amount(short[3]), gain(read(short[1]), read(short[2]), p));
        if (units) return eq(amount(units[2]), read(units[1]));
        if (!bond) throw new Error(`cannot read ${s}`);
        const should = swap(read(bond[1]), read(bond[2]), p), adds = /adds ([\d.]+m) shares/.exec(bond[3]);
        return eq(adds ? read(adds[1]) : 0, should.shares) && /stays in debt/.test(bond[3]) === should.debt > 0;
      };
      for (const o of t.options) expect(holds(String(o.text)), `${t.prompt} ${o.text}`).toBe(!o.correct);
      seen.add(right(t)[0].replace(/[\d,.$]+m?/g, '#'));
    }
    expect(seen.size, 'kinds of mistakes').toBe(7);
  });
});

// ------------------------------------------------------------------------------------------------ the odd items

/** What a bill or a balance does to a price for a company with no debt and no cash, by hand. */
const PRICE: Record<string, 'off' | 'on' | 'stay'> = {
  'A bank loan': 'off', 'Interest it already owes the bank': 'off', 'A lawsuit it settled and has not paid yet': 'off', 'Taxes that are overdue from last year': 'off', 'The last payment for a company it bought, still owed': 'off', 'Bonuses for last year, left out of working capital': 'off',
  'Cash in its bank account': 'on', 'Treasury bills that it holds': 'on',
  'Bonuses for last year, counted in working capital': 'stay', 'Bills from suppliers, due next month': 'stay', 'Goods in its warehouse': 'stay', 'A credit line that it has not used': 'stay', 'Wages for this week': 'stay',
};
/** What a line of the bridge does to enterprise value, by hand: 1 goes on, -1 comes off, 0 stays out. */
const LINE: Record<string, number> = {
  Debt: 1, Cash: -1, 'Noncontrolling interest': 1, 'Stake in another company': -1, 'Preferred stock': 1, 'Finance leases': 1, 'Lawsuit settled, not paid': 1,
  'Operating leases': 0, 'Owed to suppliers': 0, Goodwill: 0, 'Undrawn credit line': 0, Inventory: 0, 'Wages owed': 0,
};

describe('the odd items', () => {
  it('a subsidiary with outside owners, and a stake in somebody else', () => {
    for (const level of [1, 2, 3] as const) same('other/stakes', level, (t) => {
      const sub = /owns ([\d.]+%) of a subsidiary, .* the subsidiary are worth (\$[\d,.]+m)\./.exec(t.prompt), far = /owns ([\d.]+%) of another company, whose shares are worth (\$[\d,.]+m) in the market/.exec(t.prompt);
      expect([!!sub, !!far]).toEqual([level !== 2, level !== 1]);
      const [own, all] = sub ? sub.slice(1).map(read) : [1, 0], [held, worth] = far ? far.slice(1).map(read) : [0, 0], others = all - all * own, stake = held * worth;
      const v = fact(t, /^Equity value/) + fact(t, /^Debt/) - fact(t, /^Cash/) + others - stake;
      return [...(sub ? [others] : []), ...(far ? [stake] : []), v, v / fact(t, /^EBITDA/)];
    });
  });
  it('a pension gap, after tax, on the way up and on the way down', () => {
    const after = (t: Exercise) => { const g = fact(t, /^Promised/) - fact(t, /^Investments/); return g - g * fact(t, /^Tax rate/); };
    same('other/pension', 1, (t) => [fact(t, /^Promised/) - fact(t, /^Investments/), after(t)]);
    same('other/pension', 2, (t) => { const v = fact(t, /^Equity value/) + fact(t, /^Debt/) + after(t) - fact(t, /^Cash/); return [after(t), v, v / fact(t, /^EBITDA/)]; });
    same('other/pension', 3, (t) => { const [m] = pick(t.prompt, /at ([\d.]+x) EBITDA/), e = m * fact(t, /^EBITDA/) + fact(t, /^Cash/) - fact(t, /^Debt/) - after(t); return [after(t), e, e / fact(t, /^Diluted shares/)]; });
  });
  it('leases under two sets of rules', () => {
    for (const t of cases('other/leases', 1)) {
      const [x] = grid(t, /^EBITDA before rent$/), [r] = grid(t, /^Rent$/), [v] = grid(t, /^Equity value plus net debt$/), [l] = grid(t, /^Lease liability$/);
      all3(grid(t, /^EBITDA$/), [x - r, x], t.prompt); all3(grid(t, /^Enterprise value$/), [v, v + l], t.prompt); all3(grid(t, /^EV \/ EBITDA$/), [v / (x - r), (v + l) / x], t.prompt);
    }
    same('other/leases', 2, (t) => {
      const [us, ifrs] = (t.show ?? []).map((b) => ({ ...t, show: [b] })), x = fact(ifrs, /^EBITDA/) - fact(ifrs, /^Depreciation and interest/);
      expect(t.show!.map((b) => (b.type === 'facts' ? b.title : ''))).toEqual(['A, under US GAAP', 'B, under IFRS']);
      return [fact(us, /^Equity value/) / fact(us, /^EBITDA/), x, fact(ifrs, /^Equity value/) / x];
    });
    const asks = new Set<string>();
    for (const t of cases('other/leases', 3)) {
      const x = fact(t, /^EBITDA before/), r = fact(t, /^Rent/), v = fact(t, /^Equity value/), l = fact(t, /^Lease/), q = /Which one (.+)\?$/.exec(t.prompt)![1];
      const want = /buildings twice/.test(q) ? (v + l) / (x - r) : /as free/.test(q) ? v / x : /US GAAP/.test(q) ? v / (x - r) : /IFRS/.test(q) ? (v + l) / x : NaN;
      asks.add(q);
      expect(Math.abs(read(right(t)[0]) - want), `${t.prompt} ${right(t)[0]}`).toBeLessThan(0.051);
      if (t.kind === 'choice') { expect(t.options.length).toBe(4); const m = t.options.map((o) => read(String(o.text))).sort((a, b) => a - b); expect(Math.abs(m[0] - v / x), 'the free one looks cheapest').toBeLessThan(0.051); expect(Math.abs(m[3] - (v + l) / (x - r)), 'the double one looks dearest').toBeLessThan(0.051); }
    }
    expect(asks.size).toBe(4);
  });
  it('what comes off the price', () => {
    for (const t of cases('other/debt-like', 1)) { if (t.kind !== 'sort') throw new Error('not a sort'); for (const c of t.cards) expect(c.bin, String(c.text)).toBe(PRICE[String(c.text)]); expect(new Set(t.cards.map((c) => c.bin)).size).toBe(3); }
    for (const level of [2, 3] as const) same('other/debt-like', level, (t) => {
      const [offer] = pick(t.prompt, /offers (\$[\d,.]+m)/), owes = fact(t, /^Bank loan/) + fact(t, /^Lawsuit/) + fact(t, /^Overdue taxes/), move = level === 3 ? fact(t, /on the day$/) - fact(t, /agreed on$/) : 0;
      return level === 3 ? [owes, move, offer + fact(t, /^Cash/) + move - owes] : [owes, offer + fact(t, /^Cash/) - owes];
    });
  });
  it('a bridge with odd items, line by line', () => {
    const rules = new Set<string>();
    for (const level of [1, 2, 3] as const) for (const t of cases('other/messy-bridge', level)) {
      if (t.kind !== 'grid') throw new Error('not a grid');
      const ifrs = /reports under IFRS/.test(t.prompt), tax = level === 3 ? pick(t.prompt, /pays ([\d.]+%) tax/)[0] : 0;
      let total = grid(t, /^Equity value$/)[0], out = 0;
      for (const r of t.rows.slice(1, -1)) {
        const [amount, got] = grid(t, new RegExp(`^${r.label}$`)), factor = r.label === 'Pension gap before tax' ? 1 - tax : r.label === 'Leases on its offices' ? (ifrs ? 1 : 0) : LINE[r.label];
        near(got, amount * factor, `${t.prompt} ${r.label}`);
        if (!factor) out++;
        total += amount * factor;
      }
      if (level === 3) rules.add(ifrs ? 'IFRS' : 'US');
      expect(out).toBe(level === 1 ? 1 : level === 2 ? 2 : ifrs ? 1 : 2);
      all3(grid(t, /^Enterprise value$/), [total], t.prompt);
    }
    expect(rules.size).toBe(2);
  });
});

// ------------------------------------------------------------------------------------------------ the notes on mistakes

const debts = (t: Exercise): number => fact(t, /^Bank loan/) + fact(t, /^Lawsuit/) + fact(t, /^Overdue taxes/);
const gapOf = (t: Exercise): number => fact(t, /^Promised/) - fact(t, /^Investments/);
const FAR = /owns ([\d.]+%) of another company, whose shares are worth (\$[\d,.]+m) in the market\. The stake is on the books at (\$[\d,.]+m)\./;
/** A bridge with odd items, added up from the page. `off` is -1 for somebody who adds what should come off, and `taxed` is false for somebody who forgets the tax on the pension gap. */
const walked = (t: Exercise, off: 1 | -1, taxed: boolean): number => (t.kind === 'grid' ? sum(t.rows.slice(0, -1).map((r) => {
  const factor = r.label === 'Equity value' ? 1 : r.label === 'Pension gap before tax' ? 1 - (taxed ? pick(t.prompt, /pays ([\d.]+%) tax/)[0] : 0) : r.label === 'Leases on its offices' ? (/reports under IFRS/.test(t.prompt) ? 1 : 0) : LINE[r.label];
  return grid(t, new RegExp(`^${r.label}$`))[0] * (factor < 0 ? factor * off : factor);
})) : 0);
/** One slip, worked out from the page, and words that belong in the note on it. A cell is its line and its place, so "Cash 1" is the second cell. `null` where the numbers leave no room for the slip. */
const SLIPS: [string, Level, string, (t: Exercise) => number | null, RegExp][] = [
  ['moves/both-values', 1, 'ev', (t) => { const m = /pays a (\$[\d,.]+m) dividend out of its cash/.exec(t.prompt); return m ? -read(m[1]) : null; }, /left out cash/],
  ['moves/before-and-after', 1, 'Enterprise value 1', (t) => grid(t, /^Equity value$/)[1] + grid(t, /^Plus debt$/)[1] + grid(t, /^Less cash$/)[1], /added the cash/],
  ['moves/per-share', 3, 'price', (t) => { const [n] = pick(t.prompt, /has (\d+ million) shares/); return asked(t)[0] / n; }, /old number of shares/],
  ['moves/in-percent', 1, 'percent', (t) => (/ fall /.test(t.prompt) ? -1 : 1) * pick(t.prompt, /([\d.]+%)/)[0], /how far the shares moved/],
  ['moves/in-percent', 3, 'B 2', (t) => (/% less/.test(t.prompt) ? -1 : 1) * pick(t.prompt, /worth ([\d.]+%) /)[0], /how far the business moved/],
  ['pairs/three-multiples', 1, 'ebitda', (t) => fact(t, /^Equity value/) / fact(t, /^EBITDA/), /used equity value/],
  ['pairs/three-multiples', 1, 'pe', (t) => fact(t, /^Enterprise value/) / fact(t, /^Net income/), /used enterprise value/],
  ['pairs/three-multiples', 2, 'pe', (t) => fact(t, /^Equity value/) / (fact(t, /^EBITDA/) - fact(t, /^D&A/) - fact(t, /^Interest/)), /left out tax/],
  ['pairs/mixed', 3, 'EV / EBITDA 0', (t) => grid(t, /^Equity value \/ EBITDA$/)[0], /still the intern/],
  ['pairs/more-debt', 1, 'Equity value 1', (t) => { const [v, d] = pick(t.prompt, /worth (\$[\d,.]+m)\. .* owes (\$[\d,.]+m)\./); return v + d; }, /so debt comes off/],
  ['pairs/more-debt', 3, 'even', (t) => 1 / fact(t, /^Interest rate/), /use the rate after tax/],
  ['pairs/margin', 1, 'ebitda', (t) => { const [s, m] = pick(t.prompt, /trades at ([\d.]+x) revenue, and its EBITDA margin is ([\d.]+%)/); return s * m; }, /You multiplied/],
  ['pairs/margin', 3, 'later', (t) => { const [s, g, y, m] = pick(t.prompt, /trades at ([\d.]+x) revenue\. .* grow ([\d.]+%) a year, and in (\d+) years its EBITDA margin should reach ([\d.]+%)/); return s / m / (1 + g * y); }, /Growth builds on itself/],
  ['diluted/treasury', 1, 'all', (t) => sum(pick(t.prompt, new RegExp(`has ${MIL} basic shares and ${MIL} options`))), /every option in full/],
  ['diluted/treasury', 1, 'bought', (t) => pick(t.prompt, new RegExp(`and ${MIL} options`))[0], /used the strike/],
  ['diluted/treasury', 2, 'options', (t) => { const [p, c, k] = pick(t.prompt, new RegExp(`trades at ${USD}\\. .* ${MIL} options with an? ${USD} strike`)); return k < p ? (c * k) / p : null; }, /shares that were bought back/],
  ['diluted/treasury', 2, 'options', (t) => { const [p, c, k] = pick(t.prompt, new RegExp(`trades at ${USD}\\. .* ${MIL} options with an? ${USD} strike`)); return k > p ? c - (c * k) / p : null; }, /never goes down/],
  ['diluted/treasury', 3, 'price', (t) => { const [v, b] = pick(t.prompt, new RegExp(`worth ${M}\\. There are ${MIL} basic shares`)); return v / b; }, /only if the options add no shares/],
  ['diluted/table', 2, 'Diluted shares 1', (t) => (t.kind === 'grid' ? sum(t.rows.map((r) => (/^([\d.]+m) (options|stock units)/.test(r.label) ? read(r.label.split(' ')[0]) : 0))) : 0) + pick(t.prompt, new RegExp(`has ${MIL} basic`))[0], /every option in full/],
  ['diluted/convertible', 1, 'shares', (t) => { const [d, k, p] = pick(t.prompt, new RegExp(`has an? ${M} convertible bond that can be turned into stock at ${USD} a share\\. The stock trades at ${USD}\\.`)); return p > k ? d / p : null; }, /Divide by the conversion price/],
  ['diluted/convertible', 3, 'ev', (t) => asked(t)[1] + sum((t.show ?? []).flatMap((b) => (b.type === 'facts' ? b.items : [])).map((i) => (/^Bond|^Other debt/.test(i.label) ? value(i.value) : 0))) - fact(t, /^Cash/), /twice, as shares and as debt/],
  ['diluted/offer', 1, 'all', (t) => { const [p, b, c, k] = pick(t.prompt, new RegExp(`trades at ${USD}, .* There are ${MIL} basic shares and ${MIL} options with an? ${USD} strike`)); return b + gain(c, k, p); }, /count again at that price/],
  ['diluted/offer', 3, 'Equity value 1', (t) => grid(t, /^Diluted shares$/)[0] * grid(t, /^Share price$/)[1], /from before the offer/],
  ['other/stakes', 1, 'nci', (t) => { const [own, worth] = pick(t.prompt, /owns ([\d.]+%) of a subsidiary, .* the subsidiary are worth (\$[\d,.]+m)\./); return own * worth; }, /in the share price already/],
  ['other/stakes', 3, 'stake', (t) => pick(t.prompt, FAR)[2], /old value on the books/],
  ['other/pension', 2, 'gap', gapOf, /before tax/],
  ['other/pension', 3, 'equity', (t) => { const [m] = pick(t.prompt, /at ([\d.]+x) EBITDA/); return m * fact(t, /^EBITDA/) + fact(t, /^Cash/) - fact(t, /^Debt/) + gapOf(t) * (1 - fact(t, /^Tax rate/)); }, /the gap comes off like debt/],
  ['other/leases', 1, 'EV / EBITDA 0', (t) => (grid(t, /^Equity value plus net debt$/)[0] + grid(t, /^Lease liability$/)[0]) / (grid(t, /^EBITDA before rent$/)[0] - grid(t, /^Rent$/)[0]), /paid for twice/],
  ['other/leases', 2, 'b', (t) => { const b = { ...t, show: (t.show ?? []).slice(1) }; return (fact(b, /^Equity value/) + fact(b, /^Lease liability/)) / fact(b, /^EBITDA/); }, /That is B under IFRS/],
  ['other/debt-like', 2, 'items', (t) => debts(t) + fact(t, /^Last year’s bonuses/), /You took off the bonuses\./],
  ['other/debt-like', 3, 'paid', (t) => pick(t.prompt, /offers (\$[\d,.]+m)/)[0] - debts(t) + fact(t, /^Cash/), /left out working capital/],
  ['other/messy-bridge', 2, 'Cash 1', (t) => grid(t, /^Cash$/)[0], /goes the other way/],
  ['other/messy-bridge', 3, 'Enterprise value 1', (t) => (t.kind === 'grid' ? sum(t.rows.slice(0, -1).map((r) => grid(t, new RegExp(`^${r.label}$`))[0])) : 0), /added everything/],
  ['other/messy-bridge', 3, 'Enterprise value 1', (t) => walked(t, -1, true), /Cash and stakes in other companies come off/],
  ['other/messy-bridge', 3, 'Enterprise value 1', (t) => walked(t, 1, false), /pension gap before tax/],
];
function trapsAt(t: Exercise, at: string): { value: number; note: unknown }[] {
  if (t.kind === 'number') return t.fields.find((f) => f.id === at)?.traps ?? [];
  const m = /^(.+) (\d)$/.exec(at), c = t.kind === 'grid' && m ? t.rows.find((r) => r.label === m[1])?.cells[+m[2]] : null;
  return c && typeof c === 'object' && 'ask' in c ? c.traps ?? [] : [];
}
describe('the note on a mistake is about that mistake', () => {
  for (const [id, level, at, slip, note] of SLIPS) it(`${id}, level ${level}, ${at}: ${note.source}`, () => {
    let room = 0, hits = 0, other = '';
    for (const t of cases(id, level, 100)) {
      const x = slip(t);
      if (x == null) continue;
      room++;
      const found = trapsAt(t, at).find((y) => Math.abs(y.value - x) < 1e-6 * Math.max(1, Math.abs(x)));
      if (found && note.test(String(found.note))) hits++; else other = `${t.prompt} ${x}: ${found ? String(found.note) : 'no note'}`;
    }
    expect(room).toBeGreaterThan(5);
    expect(hits / room, other).toBeGreaterThan(0.8);
  });
  it('four ways to treat a lease', () => {
    for (const t of cases('other/leases', 3)) {
      const x = fact(t, /^EBITDA before/), r = fact(t, /^Rent/), v = fact(t, /^Equity value/), l = fact(t, /^Lease/);
      if (t.kind !== 'choice') throw new Error('not a choice');
      for (const [m, note] of [[v / (x - r), /US GAAP does it/], [(v + l) / x, /IFRS does it/], [v / x, /Nobody pays/], [(v + l) / (x - r), /paid for twice/]] as const) expect(t.options.some((o) => Math.abs(read(String(o.text)) - m) < 0.051 && note.test(String(o.why))), `${t.prompt} ${m}`).toBe(true);
    }
  });
});

// ------------------------------------------------------------------------------------------------ worked out on paper

/** Printed without answers, with seed 7, and worked out by hand: drill, level, words that show it is still the same question, answers. The answers of a table go row by row. */
const HAND: [string, Level, string, (number | string)[]][] = [
  ['moves/both-values', 1, '$220m dividend', [-220, 0]],
  ['moves/both-values', 2, 'competitor for $430m and pays with its own stock', [430, 430]],
  ['moves/both-values', 3, 'headquarters for $110m', [0, -110]],
  ['moves/sort', 3, 'Each is for $50m', ['Sells new stock to build a factory: both', 'The gap in its pension plan grows: equity', 'Customers pay a year ahead: ev', 'Signs an operating lease: neither', 'Stocks up on goods and pays cash: ev', 'Writes down goodwill: neither', 'Issues preferred stock to buy back common: equity', 'Sells new stock to pay a dividend: neither']],
  ['moves/before-and-after', 1, 'spends $150m of its cash on a new factory', [850, 550, 90, 1310]],
  ['moves/before-and-after', 2, 'uses $50m of its cash to pay down debt. Then it buys a competitor for $180m', [1300, 1480, 250, 250, 150, 150, 1400, 1580]],
  ['moves/before-and-after', 3, 'spends $20m of its cash on extra inventory', [1600, 2030, 550, 690, 20, 20, 2130, 2700]],
  ['moves/per-share', 1, '40 million shares that trade at $42', [1500, 37.5]],
  ['moves/per-share', 2, '25 million shares that trade at $45', [1035, 23, 45]],
  ['moves/per-share', 3, 'it pays $16, above the market', [540, 40, 13.5]],
  ['moves/in-percent', 1, 'rise 20% in a day', [220, 0.088]],
  ['moves/in-percent', 2, 'worth 25% more', [150, 0.125]],
  ['moves/in-percent', 3, 'worth $1,200m each', [1200, -0.1, 300, -0.4, 1500, -0.08]],
  ['moves/wrong-sentence', 2, 'pays $170m in cash', ['Each share is worth what it was before.']],
  ['moves/wrong-sentence', 3, 'draws $95m', ['Cash goes up by $95m.']],
  ['pairs/which-value', 3, 'You divide the value', ['Net income plus D&A: equity', 'Net income plus interest after tax: ev', 'Net income plus interest and taxes: ev', 'Cash from operations less capital spending, as US companies report it: equity', 'Net income plus taxes: equity', 'EBIT less tax at the full rate: ev', 'EBIT less interest expense: equity']],
  ['pairs/three-multiples', 1, '"value":1870', [11, 26.5]],
  ['pairs/three-multiples', 2, '"value":3060', [3120, 12, 15, 20.4]],
  ['pairs/three-multiples', 3, 'trades at 9.5x EBITDA. D&A is 25%', [12.667, 17.5]],
  ['pairs/mixed', 1, 'Equity value / book equity', ['Equity value / EBITDA']],
  ['pairs/mixed', 2, 'Equity value / tangible book value', ['Equity value / (net income plus interest and taxes)']],
  ['pairs/mixed', 3, 'Edgerly Logistics (A) is cheaper', [2100, 825, 10.5, 7.5]],
  ['pairs/more-debt', 1, 'worth $2,100m', [2100, 1800, 10.5, 10.5, 10.5, 9]],
  ['pairs/more-debt', 2, 'owes $250m at 10% interest', [25, 40, 20, 450, 200, 11.25, 10]],
  ['pairs/more-debt', 3, '"value":2585', [29.375, 35, 12.5]],
  ['pairs/margin', 1, 'trades at 7x revenue', [17.5]],
  ['pairs/margin', 2, 'Company A trades at 2x revenue and company B at 3x', [20, 6]],
  ['pairs/margin', 3, 'trades at 8x revenue. Its revenue should grow 50% a year', [22.857, 10.159]],
  ['diluted/treasury', 1, '10 million options with a strike of $30', [300, 5, 85]],
  ['diluted/treasury', 2, '11 million options with a $20 strike, and 1.5 million', [6.6, 68.1, 3405]],
  ['diluted/treasury', 3, 'worth $5,252m', [26, 202]],
  ['diluted/table', 1, 'trades at $60 and has 100 million', [0.9, 0.1, 0, 0, 100.1]],
  ['diluted/table', 2, 'trades at $20 and has 200 million', [8.8, 2.2, 9, 1, 0, 0, 1.5, 204.7]],
  ['diluted/table', 3, 'trades at $20 and has 60 million', [2.1, 3.9, 1.2, 0.3, 0, 0, 0.5, 0, 64.7]],
  ['diluted/convertible', 1, '$930m convertible bond', [0, 930]],
  ['diluted/convertible', 2, 'converts at $28', [90, 3150, 3630]],
  ['diluted/convertible', 3, 'Bond B, converts at $62', [160, 11200, 12680]],
  ['diluted/offer', 1, 'a buyer offers $56 a share', [127.5, 7140]],
  ['diluted/offer', 2, 'trades at $24, and a buyer offers 25% more', [30, 151.4, 4542]],
  ['diluted/offer', 3, '$475m bond that converts at $95', [0.5, 1.2, 0, 5, 40.5, 46.2, 3240, 4620]],
  ['diluted/what-counts', 1, 'trades at $35', ['Convertible bond, conversion price $28: all', 'Options with a $15 strike: part', 'Convertible bond, conversion price $41: none', 'Options with a $24 strike: part', 'Options with a $55 strike: none']],
  ['diluted/what-counts', 3, 'trades at $25', ['Convertible preferred stock, conversion price $12: all', 'Options with a $21 strike: part', 'Options with a $40 strike: none', 'Performance shares whose target has been met: all', 'Shares set aside for options it may grant later: none', 'Options with a $13 strike: part', 'Performance shares whose target was missed: none']],
  ['diluted/wrong-line', 2, 'trades at $60', ['The $540m bond converts at $45, so it adds 12m shares and stays in debt as well.']],
  ['other/stakes', 1, 'owns 80% of a subsidiary', [116, 2436, 11.6]],
  ['other/stakes', 2, 'owns 40% of another company, whose shares are worth $1,040m', [416, 2904, 12.1]],
  ['other/stakes', 3, 'owns 75% of a subsidiary', [100, 300, 2250, 9]],
  ['other/pension', 1, '"value":740', [300, 240]],
  ['other/pension', 2, '"value":3335', [320, 3875, 12.5]],
  ['other/pension', 3, 'at 6.5x EBITDA', [140, 1275, 12.75]],
  ['other/leases', 1, 'A chain of 190 shops', [100, 150, 750, 1050, 7.5, 7]],
  ['other/leases', 2, '"value":1610', [8, 230, 7]],
  ['other/leases', 3, 'Which one pays for the buildings twice?', ['13.3x']],
  ['other/debt-like', 1, 'with a normal amount of working capital', ['A lawsuit it settled and has not paid yet: off', 'Treasury bills that it holds: on', 'Wages for this week: stay', 'Bonuses for last year, counted in working capital: stay', 'Bills from suppliers, due next month: stay', 'Interest it already owes the bank: off']],
  ['other/debt-like', 2, 'offers $260m', [53, 218]],
  ['other/debt-like', 3, 'offers $270m', [26, -5, 248]],
  ['other/messy-bridge', 1, 'Zelham Dental', [300, -180, 80, 100, 0, 1900]],
  ['other/messy-bridge', 2, 'Tannersby Pet Supply reports under US GAAP', [900, -170, 70, 0, 0, -80, 100, 3520]],
  ['other/messy-bridge', 3, 'Ravensholt Home reports under IFRS and pays 25% tax', [350, -100, 195, 120, 140, 70, 0, 1575]],
  ['diluted/wrong-line', 3, 'trades at $60', ['The 11m options at $30 bring in $330m, which buys back 5.5m shares. They add 16.5m.']],
];
describe('worked out on paper', () => {
  it.each(HAND)('%s, level %i', (id, level, words, answers) => {
    const t = build(get(id), 7, level);
    expect(JSON.stringify([t.prompt, t.show, t.kind === 'choice' ? t.options.map((o) => o.text) : 0]), 'the question has changed, so work it out again').toContain(words);
    if (t.kind === 'sort') { expect(t.cards.map((c) => `${c.text}: ${c.bin}`).sort()).toEqual(answers.map(String).sort()); return; }
    if (typeof answers[0] === 'string') { expect(right(t)).toEqual(answers); return; }
    const got = t.kind === 'grid' ? t.rows.flatMap((r) => r.cells.flatMap((c) => (typeof c === 'object' && 'ask' in c ? [c.answer] : []))) : asked(t);
    expect(got.length).toBe(answers.length);
    answers.forEach((a, i) => expect(Math.abs(got[i] - Number(a)), `${t.prompt} [${i}] is ${got[i]}, by hand ${a}`).toBeLessThan(0.0006 * Math.max(0.2, Math.abs(Number(a)))));
  });
  it('covers every drill', () => { const done = new Set(HAND.map(([id]) => `ev.${id}`)); expect(all.map((d) => d.id).filter((id) => !done.has(id))).toEqual([]); });
});
