/**
 * What the tests of a topic's drills share. The question is read back from the page (the prompt, the facts, the tables, the given cells) and
 * worked out again in the test, without the drill's own numbers and without the engine. `drillBook` ties that to one topic.
 */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build, type Drill, type Exercise, type Level } from '~/core/exercise';
import { arithmetic } from '~/core/parse';

export const seeds = (count: number): number[] => Array.from({ length: count }, (_, i) => i * 104_729 + 7);
export const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
/** A power, one step at a time. */
export const grow = (r: number, years: number): number => { let v = 1; for (let i = 0; i < years; i++) v *= 1 + r; return v; };

// ------------------------------------------------------------------------------------------------ reading what is on the page

export const NUMBER = /-?\$?\d[\d,]*(?:\.\d+)?(?:\s?(?:bn|m|x|%)(?![a-z]))?/gi;
const SCALE: Record<string, number> = { bn: 1e9, m: 1e6, x: 1, '%': 0.01 };
/** In dollars, or in units. */
export function read(text: string): number {
  const m = /^(-?)\$?([\d,]*\.?\d*)\s?([a-z%]*)$/i.exec(text.trim());
  if (!m || !m[2]) return NaN;
  return (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, '')) * (SCALE[m[3].toLowerCase()] ?? (m[3] ? NaN : 1));
}
/** In millions when it is printed in millions or billions, and as it is otherwise. */
export const amount = (text: string): number => (/\d\s?(m|bn)$/i.test(text.trim()) ? read(text) / 1e6 : read(text));
export const numbers = (text: string): number[] => (text.match(NUMBER) ?? []).map(amount);
export const pick = (text: string, re: RegExp): number[] => { const m = re.exec(text); if (!m) throw new Error(`cannot read "${text}" with ${re}`); return m.slice(1).map(amount); };
const half = (text: string): number => { const one = (text.match(NUMBER) ?? [''])[0], places = /\.(\d+)/.exec(one)?.[1].length ?? 0; return 0.5 * 10 ** -places * Math.abs(read(one.replace(/[\d,.]+/, '1'))); };
/** "//" keeps a fraction on the line, so it is a division like any other. */
const worked = (side: string): number | null => arithmetic(side.replace(/\/\//g, '/').replace(NUMBER, (x) => String(read(x))));

type Cells = Extract<Exercise, { kind: 'grid' }>['rows'][number]['cells'];
const blanks = (cells: Cells): number[] => cells.flatMap((c) => (typeof c === 'object' && 'ask' in c ? [c.answer] : []));
export const asked = (t: Exercise): number[] => (t.kind === 'number' ? t.fields.map((f) => f.answer) : t.kind === 'estimate' ? [t.answer] : t.kind === 'rapid' ? t.items.map((i) => i.answer) : t.kind === 'grid' ? t.rows.flatMap((r) => blanks(r.cells)) : t.kind === 'flow' ? t.lines.filter((l) => l.ask).map((l) => l.answer) : []);
const value = (x: number | string): number => (typeof x === 'number' ? x : numbers(x)[0]);
/** The first fact, or the last cell of the first row of a table, whose label fits. */
export function fact(t: Exercise, re: RegExp): number {
  for (const b of t.show ?? []) {
    if (b.type === 'facts') { const f = b.items.find((i) => re.test(i.label)); if (f) return value(f.value); }
    if (b.type === 'table') { const r = b.rows.find((x) => re.test(String(x[0]))); if (r) return value(r[r.length - 1] as number | string); }
  }
  throw new Error(`no ${re} in ${JSON.stringify(t.show)?.slice(0, 600)}`);
}
/** All the numbers of a row of the table above the question. */
export function row(t: Exercise, re: RegExp): number[] {
  for (const b of t.show ?? []) if (b.type === 'table') { const r = b.rows.find((x) => re.test(String(x[0]))); if (r) return r.slice(1).map((x) => value(x as number | string)); }
  throw new Error(`no row ${re} in ${JSON.stringify(t.show)?.slice(0, 600)}`);
}
/** The cells of a grid by label, given and asked alike. */
export function grid(t: Exercise, re: RegExp): number[] {
  if (t.kind !== 'grid') throw new Error('not a grid');
  const r = t.rows.find((x) => re.test(x.label));
  if (!r) throw new Error(`no line ${re} in ${t.rows.map((x) => x.label).join(' | ')}`);
  return r.cells.flatMap((c) => (typeof c === 'number' ? [c] : typeof c === 'string' ? [] : 'given' in c ? [c.given] : 'ask' in c ? [c.answer] : []));
}
export const right = (t: Exercise): string[] => (t.kind === 'choice' ? t.options.filter((o) => o.correct).map((o) => String(o.text)) : []);
export const near = (got: number, want: number, why: string): void => expect(Math.abs(got - want), `${why}: the drill says ${got}, worked out here as ${want}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(want)));

/** What the page says, as one line of text. Blanks are question marks, and nothing gives an answer away. */
export const page = (t: Exercise): string => [
  t.prompt, ...(t.show ?? []).flatMap((b) => (b.type === 'facts' ? b.items.map((i) => `${i.label} ${i.value}`) : b.type === 'table' ? [b.head ?? [], ...b.rows].map((r) => r.join(' ').trim()) : [])),
  ...(t.kind === 'sort' ? t.cards.map((c) => c.text) : t.kind === 'match' ? t.pairs.map((c) => c.left) : t.kind === 'rapid' ? t.items.map((q) => q.ask) : []),
  ...(t.kind === 'grid' ? t.rows.map((r) => `${r.label} ${r.cells.map((c) => (typeof c === 'object' ? ('ask' in c ? '?' : c.given) : c)).join(' ')}`) : []),
].join(' | ');

/** A sentence that says which way a number went has to agree with the numbers in it. */
const N = NUMBER.source, WAYS: [RegExp, (a: number, b: number) => boolean][] = [
  [new RegExp(`(?:[Ff]alls?|fell|drops?|goes down) from (${N}) to (${N})`, 'g'), (a, b) => a > b],
  [new RegExp(`(?:[Rr]ises?|rose|grows?|goes up) from (${N}) to (${N})`, 'g'), (a, b) => a < b],
  [new RegExp(`(${N}), which is more than the (${N})`, 'g'), (a, b) => a > b],
  [new RegExp(`(${N}), which is less than the (${N})`, 'g'), (a, b) => a < b],
];

/** Everything above for the drills of one topic. `gaveUp` counts how often a drill ran out of tries for clean numbers. */
export function drillBook(topic: string, all: Drill[], gaveUp: { times: number }) {
  const get = (id: string): Drill => { const d = all.find((x) => x.id === `${topic}.${id}`); if (!d) throw new Error(`no drill ${id}`); return d; };
  const cases = (id: string, level: Level, count = 40): Exercise[] => seeds(count).map((s) => build(get(id), s, level));
  /** Every blank of every question, in the order of the page, against what is worked out in the test. */
  const same = (id: string, level: Level, solve: (t: Exercise) => number[], count = 40): void => { for (const t of cases(id, level, count)) { const want = solve(t), got = asked(t); expect(got.length, t.prompt).toBe(want.length); want.forEach((w, i) => near(got[i], w, `${t.prompt} [${i}]`)); } };
  const chosen = (id: string, level: Level, solve: (t: Exercise) => string, count = 40): void => { for (const t of cases(id, level, count)) expect(right(t), t.prompt).toEqual([solve(t)]); };
  /** Every card a sort can show, against a key written by hand. A card that no line of the key knows is an error, and so is one that two lines know. */
  const sorted = (id: string, level: Level, key: Record<string, RegExp[]>): void => {
    for (const t of cases(id, level, 80)) if (t.kind === 'sort') for (const c of t.cards) {
      const fits = Object.entries(key).filter(([, res]) => res.some((re) => re.test(String(c.text)))).map(([bin]) => bin);
      expect(fits, String(c.text)).toEqual([c.bin]);
    }
  };
  /** The same for a match: what belongs to what, written by hand. */
  const matched = (id: string, level: Level, key: [left: RegExp, right: string][]): void => {
    for (const t of cases(id, level, 80)) if (t.kind === 'match') for (const p of t.pairs) {
      const fits = key.filter(([re]) => re.test(String(p.left))).map(([, name]) => name);
      expect(fits, String(p.left)).toEqual([p.right]);
    }
  };
  /** What an order drill puts on the page has to follow the order of this list. */
  const ordered = (id: string, level: Level, key: RegExp[]): void => {
    for (const t of cases(id, level, 80)) if (t.kind === 'order') {
      const at = t.items.map((x) => { const i = key.flatMap((re, n) => (re.test(String(x)) ? [n] : [])); expect(i.length, String(x)).toBe(1); return i[0]; });
      expect(at, t.items.join(' | ')).toEqual([...at].sort((a, b) => a - b));
    }
  };

  const PAPER = new Set<string>();
  /**
   * An answer worked out on paper from the question alone. `on` is what the page has to say, so that a change in the drill cannot leave an answer
   * to another question here. Numbers are given to three digits or so.
   */
  const hand = (id: string, level: Level, nth: number, on: string[], answers: (number | string)[]): void => {
    PAPER.add(`${topic}.${id}`);
    it(`on paper: ${id} ${level}`, () => {
      const t = build(get(id), nth * 104_729 + 7, level), text = page(t);
      for (const s of on) expect(text).toContain(s);
      const got: (number | string)[] = t.kind === 'choice' ? right(t) : t.kind === 'order' ? t.items : t.kind === 'match' ? t.pairs.map((p) => p.right) : t.kind === 'sort' ? t.cards.map((c) => c.bin) : t.kind === 'recall' ? t.points.map((p) => p.text) : asked(t);
      expect(got.length, text).toBe(answers.length);
      answers.forEach((want, i) => { const g = got[i]; if (typeof want === 'string') expect(g).toContain(want); else expect(Math.abs((g as number) - want), `${text} [${i}]: the drill says ${g}, on paper it is ${want}`).toBeLessThanOrEqual(Math.max(0.0006, 0.004 * Math.abs(want))); });
    });
  };

  /** What is wrong with a printed sum. Lines with words in them are left alone, and counted. */
  let skipped = 0, tried = 0, directions = 0;
  const untrue = (math: string): string | null => {
    for (const one of math.split(/,\s(?=.*=)/)) {
      const sides = one.split(/\s=\s/), got = sides.map(worked);
      if (sides.length < 2) continue;
      tried++;
      if (got.some((v) => v == null)) { skipped++; continue; }
      for (let i = 1; i < got.length; i++) { const a = got[i - 1] as number, b = got[i] as number, give = (sides[i].match(NUMBER) ?? []).length > 1 ? 0 : half(sides[i]) * 1.02; if (Math.abs(a - b) > give + 0.004 * Math.abs(b) + 1e-9) return `"${one}" comes to ${a}`; }
    }
    return null;
  };
  const wrongWay = (t: Exercise): string[] => {
    const said = JSON.stringify([t.prompt, t.hints, t.solution, t.kind === 'choice' ? t.options : 0]), out: string[] = [];
    for (const [re, ok] of WAYS) for (const m of said.matchAll(re)) { directions++; if (!ok(amount(m[1]), amount(m[2]))) out.push(m[0]); }
    // 1134.0000000000002 is a true sum and still a mistake on the page
    for (const m of said.matchAll(/\d+\.\d{4,}|NaN|undefined|Infinity/g)) out.push(m[0]);
    return out;
  };

  /** The rules that hold for every drill. Call it once, at the end of the file, after the last `hand`. */
  const everyDrill = ({ sums = 200 }: { /** How many printed sums there have to be at least. */ sums?: number } = {}): void => {
    describe('every drill', () => {
      for (const d of all) for (const level of d.levels) it(`${d.id} at level ${level}: worked sums are true, and forty in a row do not repeat`, () => {
        const bad = new Set<string>(), seen = new Set<string>();
        for (const t of cases(d.id.slice(topic.length + 1), level, 60)) {
          for (const s of t.solution.steps) if (s.math) { const w = untrue(s.math); if (w) bad.add(w); }
          for (const w of wrongWay(t)) bad.add(w);
          seen.add(JSON.stringify([t.prompt, t.show, t.kind === 'rapid' ? t.items : 0, t.kind === 'choice' ? t.options.map((o) => o.text).sort() : 0, t.kind === 'grid' ? t.rows : 0, t.kind === 'sort' ? t.cards.map((c) => c.text).sort() : 0, t.kind === 'order' ? t.items : 0, t.kind === 'match' ? t.pairs : 0]));
          expect(check(t, perfect(t)).right, t.prompt).toBe(true);
        }
        expect([...bad].slice(0, 5)).toEqual([]);
        expect(seen.size).toBeGreaterThanOrEqual(30);
      });
      it('most worked sums can be read here', () => { expect(tried).toBeGreaterThan(sums); expect(skipped / tried).toBeLessThan(0.1); });
      it('never runs out of tries for clean numbers', () => { const before = gaveUp.times; for (const d of all) for (const l of d.levels) for (const s of seeds(200)) build(d, s, l); expect(gaveUp.times - before).toBe(0); }, 60_000);
      // Counted when the file is read, so it holds for any selection of tests
      it('every drill has an answer worked out on paper', () => { expect(all.map((d) => d.id).filter((id) => !PAPER.has(id))).toEqual([]); });
    });
  };
  return { get, cases, same, chosen, sorted, matched, ordered, hand, everyDrill, directions: () => directions };
}
