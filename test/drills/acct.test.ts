/**
 * Accounting drills, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables and the given cells. The answer is then worked out here.
 * - Statements have to tie, roll-forwards have to work backwards, and layers of goods are taken off one unit at a time.
 * - Every sum in a worked answer has to be true as printed.
 * - For sorting there is a key written by hand.
 */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build, type Drill, type Exercise, type Level } from '~/core/exercise';
import { arithmetic } from '~/core/parse';
import { gaveUp } from '~/drills/acct/_kit';
import { drills as accrual } from '~/drills/acct/accrual';
import { drills as bs } from '~/drills/acct/bs';
import { drills as cf } from '~/drills/acct/cf';
import { drills as da } from '~/drills/acct/da';
import { drills as debt } from '~/drills/acct/debt';
import { drills as gw } from '~/drills/acct/gw';
import { drills as inv } from '~/drills/acct/inv';
import { drills as is } from '~/drills/acct/is';
import { drills as link } from '~/drills/acct/link';
import { drills as qoe } from '~/drills/acct/qoe';
import { drills as sbc } from '~/drills/acct/sbc';
import { drills as tax } from '~/drills/acct/tax';
import { drills as wc } from '~/drills/acct/wc';

const all: Drill[] = [...is, ...bs, ...cf, ...link, ...da, ...wc, ...accrual, ...inv, ...tax, ...sbc, ...debt, ...gw, ...qoe];
const seeds = (count: number): number[] => Array.from({ length: count }, (_, i) => i * 104_729 + 7);
const get = (id: string): Drill => { const d = all.find((x) => x.id === `acct.${id}`); if (!d) throw new Error(`no drill ${id}`); return d; };
const cases = (id: string, level: Level, count = 50): Exercise[] => seeds(count).map((s) => build(get(id), s, level));
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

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
/** What is wrong with a printed sum. Lines with words in them are left alone, and counted. */
let skipped = 0, tried = 0;
function untrue(math: string): string | null {
  for (const one of math.split(/,\s(?=.*=)/)) {
    const sides = one.split(/\s=\s/), got = sides.map(worked);
    if (sides.length < 2) continue;
    tried++;
    if (got.some((v) => v == null)) { skipped++; continue; }
    for (let i = 1; i < got.length; i++) { const a = got[i - 1] as number, b = got[i] as number, give = (sides[i].match(NUMBER) ?? []).length > 1 ? 0 : half(sides[i]) * 1.02; if (Math.abs(a - b) > give + 0.006 * Math.abs(b) + 1e-9) return `"${one}" comes to ${a}`; }
  }
  return null;
}
const asked = (t: Exercise): number[] => (t.kind === 'number' ? t.fields.map((f) => f.answer) : t.kind === 'estimate' ? [t.answer] : t.kind === 'rapid' ? t.items.map((i) => i.answer) : []);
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
const labels = (t: Exercise): string[] => (t.show ?? []).flatMap((b) => (b.type === 'facts' ? b.items.map((i) => i.label) : []));
/** A row of the tables shown above the question. */
const row = (t: Exercise, re: RegExp): number[] => { for (const b of t.show ?? []) if (b.type === 'table') { const r = b.rows.find((x) => re.test(String(x[0]))); if (r) return r.slice(1).map((c) => value(c as number | string)); } throw new Error(`no row ${re} in ${t.prompt}`); };
const table = (t: Exercise): (number | string)[][] => { const b = t.show?.find((x) => x.type === 'table'); if (b?.type !== 'table') throw new Error('no table'); return b.rows as (number | string)[][]; };
/** The cells of a grid by label, given and asked alike. */
function grid(t: Exercise, re: RegExp, nth = 0): number[] {
  if (t.kind !== 'grid') throw new Error('not a grid');
  const r = t.rows.filter((x) => re.test(x.label))[nth];
  if (!r) throw new Error(`no line ${re} in ${t.rows.map((x) => x.label).join(' | ')}`);
  return r.cells.flatMap((c) => (typeof c === 'number' ? [c] : typeof c === 'string' ? [] : 'given' in c ? [c.given] : 'ask' in c ? [c.answer] : []));
}
const right = (t: Exercise): string[] => (t.kind === 'choice' ? t.options.filter((o) => o.correct).map((o) => String(o.text)) : []);
const near = (got: number, want: number, why: string): void => expect(Math.abs(got - want), `${why}: the drill says ${got}, worked out here as ${want}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(want)));
const same = (id: string, level: Level, solve: (t: Exercise) => number[], count = 50): void => { for (const t of cases(id, level, count)) { const want = solve(t), got = asked(t); expect(got.length, t.prompt).toBe(want.length); want.forEach((w, i) => near(got[i], w, `${t.prompt} [${i}]`)); } };
const rate = (t: Exercise): number => { const m = /tax(?: rate)? is ([\d.]+%)/i.exec(t.prompt); return m ? read(m[1]) : fact(t, /^Tax rate/); };

// ------------------------------------------------------------------------------------------------ the same rules for every drill

/** Drills whose subject is small: a fixed list of lines, or few numbers that work out. */
const SMALL: Record<string, number> = {};
describe('every drill', () => {
  for (const d of all) for (const level of d.levels) it(`${d.id} at level ${level}: worked sums are true, and forty in a row do not repeat`, () => {
    const bad = new Set<string>(), seen = new Set<string>();
    for (const t of cases(d.id.slice(5), level, 40)) {
      for (const s of t.solution.steps) if (s.math) { const w = untrue(s.math); if (w) bad.add(w); }
      seen.add(JSON.stringify([t.prompt, t.show, t.kind === 'rapid' ? t.items : 0, t.kind === 'choice' ? t.options.map((o) => o.text).sort() : 0, t.kind === 'grid' ? t.rows : 0, t.kind === 'sort' ? t.cards.map((c) => c.text).sort() : 0, t.kind === 'order' ? t.items : 0, t.kind === 'match' ? t.pairs : 0]));
      expect(check(t, perfect(t)).right, t.prompt).toBe(true);
    }
    expect([...bad].slice(0, 5)).toEqual([]);
    expect(seen.size).toBeGreaterThanOrEqual(SMALL[`${d.id}:${level}`] ?? 25);
  });
  it('most worked sums can be read here', () => { expect(tried).toBeGreaterThan(3000); expect(skipped / tried).toBeLessThan(0.1); });
  it('never runs out of tries for clean numbers', () => { const before = gaveUp.times; for (const d of all) for (const l of d.levels) for (const s of seeds(80)) build(d, s, l); expect(gaveUp.times - before).toBe(0); }, 120_000);
});

// ------------------------------------------------------------------------------------------------ the income statement

describe('income statement', () => {
  it('build: every total from the lines above it, and the lines from the facts', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('is/build', level)) {
      const g = (re: RegExp) => grid(t, re)[0], w = (a: number, b: number) => near(a, b, t.prompt);
      w(g(/^Gross profit/), g(/^Revenue/) - g(/^Cost of goods/)); w(g(/^EBITDA/), g(/^Gross profit/) - g(/^Operating costs/)); w(g(/^EBIT$/), g(/^EBITDA/) - g(/^Depreciation/));
      w(g(/^Pre-tax/), g(/^EBIT$/) - g(/^Interest/)); w(g(/^Taxes/), g(/^Pre-tax/) * rate(t)); w(g(/^Net income/), g(/^Pre-tax/) * (1 - rate(t)));
      if (level === 3) {
        const [people, pay] = numbers(said(t, /^Office staff/)), [cost, life] = numbers(said(t, /^Equipment/)), [loan, r] = numbers(said(t, /^Bank loan/)), items = (t.show ?? []).flatMap((b) => (b.type === 'facts' ? b.items : [])), price = fact(t, /^(Price of|Fee for)/), units = value(items.find((i) => typeof i.value === 'string' && /^[\d,]+$/.test(i.value))?.value ?? NaN), make = value(items.find((i) => i.unit === 'usd' && !/^(Price of|Fee for)/.test(i.label))?.value ?? NaN);
        w(g(/^Revenue/), (price * units) / 1e6); w(g(/^Cost of goods/), (make * units) / 1e6); w(g(/^Operating costs/), fact(t, /^Rent and marketing/) + (people * pay) / 1e6); w(g(/^Depreciation/), cost / life); w(g(/^Interest/), loan * r);
      }
    }
  });
  it('margins', () => {
    same('is/margins', 1, (t) => { const r = fact(t, /^Revenue/), gp = r - fact(t, /^Cost of goods/), e = gp - fact(t, /^SG&A/); return [gp / r, e / r, (e - fact(t, /^Dep/) - fact(t, /^Interest/) - fact(t, /^Taxes/)) / r]; });
    same('is/margins', 2, (t) => { const r = row(t, /^Revenue/), e = row(t, /^EBITDA/); return [e[1] / r[1], e[1] / r[1] - e[0] / r[0]]; });
    same('is/margins', 3, (t) => { const r = row(t, /^Revenue/), e = row(t, /^EBITDA/), k = (e[1] - e[0]) / (r[1] - r[0]); return [k, (2 * e[1] - e[0]) / (2 * r[1] - r[0])]; });
  });
  it('a price rise against a cost cut', () => {
    same('is/price-or-cost', 1, (t) => { const p = pick(t.prompt, /by ([\d.]+%)/)[0], more = fact(t, /^Revenue/) * p, e = fact(t, /^EBITDA/); return [e + more, more / e]; });
    same('is/price-or-cost', 2, (t) => { const p = pick(t.prompt, /by ([\d.]+%)/)[0], r = fact(t, /^Revenue/), c = fact(t, /^Cost of goods/), s = fact(t, /^SG&A/); return [1 - (c + s) / (r * (1 + p)), (r - c * (1 - p) - s) / r]; });
    for (const t of cases('is/price-or-cost', 3)) { const [a, b] = pick(t.prompt, /from (\$[\d.]+) to (\$[\d.]+)/), c = fact(t, /^Cost to make/), x = asked(t)[0]; near((b - c) * (b > a ? 1 - x : 1 + x), a - c, t.prompt); }
  });
  it('up and down between EBITDA and net income', () => {
    const rest = (t: Exercise) => [fact(t, /^Depreciation/), fact(t, /^Interest/)];
    same('is/up-and-down', 1, (t) => { const [d, i] = rest(t); return [(pick(t.prompt, /(\$[\d.,]+m)/)[0] - d - i) * (1 - rate(t))]; });
    for (const t of cases('is/up-and-down', 2)) { const [d, i] = rest(t); near((asked(t)[0] - d - i) * (1 - rate(t)), pick(t.prompt, /(\$[\d.,]+m)/)[0], t.prompt); }
    for (const t of cases('is/up-and-down', 3)) { const [d, i] = rest(t), [e, v] = asked(t); near((e - d - i + fact(t, /^Gain/)) * (1 - rate(t)), pick(t.prompt, /reports (\$[\d.,]+m)/)[0], t.prompt); near(v / e, pick(t.prompt, /at ([\d.]+x)/)[0], t.prompt); }
  });
  it('a fall in sales', () => {
    same('is/sales-fall', 2, (t) => { const f = pick(t.prompt, /by ([\d.]+%)/)[0], v = table(t).map((r) => Number(r[1])), now = v[0] - v[1] - v[2], then = v[0] * (1 - f) - v[1] * (1 - f) - v[2]; return [then, (now - then) / now]; });
    same('is/sales-fall', 3, (t) => { if (/lender/.test(t.prompt)) { const r = fact(t, /^Revenue/), k = 1 - fact(t, /^Costs that move/) / r; return [(r * k - fact(t, /^Costs that stay/) - fact(t, /^Interest/)) / (r * k)]; } const f = pick(t.prompt, /fall ([\d.]+%)/)[0]; return [0, 1].map((j) => { const v = table(t).map((r) => Number(r[j + 1])); return (v[0] - v[1]) * (1 - f) - v[2]; }); });
  });
  it('what moved: the shares of sales say so', () => {
    for (const t of cases('is/what-moved', 2)) { const r = row(t, /^Revenue/), up = (re: RegExp) => row(t, re)[1] / r[1] - row(t, re)[0] / r[0], g = up(/^Cost of goods/), s = up(/^SG&A/), text = right(t)[0]; expect(text, `${t.prompt} ${g} ${s}`).toMatch(Math.abs(g) > Math.abs(s) ? /goods/i : /SG&A/); }
    for (const t of cases('is/what-moved', 3)) { const r = row(t, /^Revenue/), pts = (re: RegExp) => Math.round((row(t, re)[1] / r[1] - row(t, re)[0] / r[0]) * 1000) / 10, g = pts(/^Gross profit/), s = pts(/^SG&A/), text = right(t)[0]; if (g) expect(text).toMatch(new RegExp(`Gross margin ${g > 0 ? 'rose' : 'fell'} ${Math.abs(g)} point`)); else expect(text).toMatch(/Gross margin (kept|did not|stayed)/); if (s) expect(text).toMatch(new RegExp(`SG&A ${s > 0 ? 'rose' : 'fell'} ${Math.abs(s)} point`)); }
  });
});

// ------------------------------------------------------------------------------------------------ the balance sheet

const OWNS = /^(Cash|Accounts receivable|Receivables|Inventory|Prepaid|PP&E|Intangible|Goodwill|Other assets|Short-term inv|Investments)/, OWES = /^(Accounts payable|Payables|Accrued|Deferred|Debt|Common stock|Retained|Loan|Taxes payable)/;
describe('balance sheet', () => {
  it('the missing number makes both sides match', () => {
    for (const t of cases('bs/missing', 1)) { const v = table(t), x = asked(t)[0], side = (re: RegExp) => sum(v.filter((r) => re.test(String(r[0]))).map((r) => (r[1] === '?' ? x : value(r[1])))); expect(v.every((r) => OWNS.test(String(r[0])) || OWES.test(String(r[0]))), String(v.map((r) => r[0]))).toBe(true); near(side(OWNS), side(OWES), t.prompt); }
    for (const t of cases('bs/missing', 2)) { if (t.kind !== 'grid') continue; const part = (re: RegExp) => sum(t.rows.filter((r) => re.test(r.label)).map((r) => grid(t, new RegExp(`^${r.label.replace(/[&()]/g, '.')}$`))[0])); const total = grid(t, /^Total assets/)[0]; near(part(OWNS), total, t.prompt); near(part(OWES), total, t.prompt); near(grid(t, /^Total liabilities$/)[0] + grid(t, /^Total equity/)[0], total, t.prompt); }
    same('bs/missing', 3, (t) => { if (/only long-term liability/.test(t.prompt)) { const now = fact(t, /^Cash/) + fact(t, /^Receivables and/), left_ = now + fact(t, /^PP&E and/) - now / fact(t, /^Current ratio/), e = left_ / (1 + fact(t, /^Debt to equity/)); return [left_ - e, e]; } const owed = fact(t, /^Net debt/) + fact(t, /^Cash/) + fact(t, /^Liabilities other/), e = fact(t, /^Equity as/); return [owed / (1 - e), (owed / (1 - e)) * e]; });
  });
  it('retained earnings', () => {
    for (const t of cases('bs/retained', 1)) { const has = (re: RegExp) => (labels(t).some((l) => re.test(l)) ? fact(t, re) : asked(t)[0]); near(has(/at the start/) + has(/^Net income/) - has(/^Dividends/), has(/at the end/), t.prompt); }
    same('bs/retained', 2, (t) => { const ni = fact(t, /^Pre-tax/) * (1 - fact(t, /^Tax rate/)), kept = ni * (1 - fact(t, /^Dividends, as a share/)); return [kept, fact(t, /at the start/) + kept]; });
    same('bs/retained', 3, (t) => { if (/after three years/.test(t.prompt)) { const [start, ni, g, pay] = pick(t.prompt, /are (\$[\d.,]+m) today\. It earns (\$[\d.,]+m) .* grows ([\d.]+%) .* pays out ([\d.]+%)/); let kept = start, x = ni; for (let i = 0; i < 3; i++) { kept += x * (1 - pay); x *= 1 + g; } return [kept]; } const [lost, next, then, step] = pick(t.prompt, /has lost (\$[\d.,]+m) .* lose (\$[\d.,]+m) next year, earn (\$[\d.,]+m) .* add (\$[\d.,]+m)/); let re = -lost - next, year = 1, ni = then; while (re <= 0) { year++; re += ni; ni += step; } return [year, re]; });
  });
  it('off by: one line does not fit what happened', () => {
    const MOVES: [RegExp, [string, number][]][] = [
      [/^Bought goods for cash/, [['Cash', -1], ['Inventory', 1]]], [/^Borrowed/, [['Cash', 1], ['Debt', 1]]], [/^Paid suppliers/, [['Cash', -1], ['Accounts payable', -1]]], [/^Collected/, [['Cash', 1], ['Accounts receivable', -1]]],
      [/^Paid a dividend/, [['Cash', -1], ['Retained earnings', -1]]], [/^Bought (equipment|a machine|machines|new equipment)/, [['Cash', -1], ['PP&E', 1]]], [/^(Paid back|Repaid|Paid off)/, [['Cash', -1], ['Debt', -1]]], [/^Sold new shares/, [['Cash', 1], ['Common stock', 1]]], [/^Bought goods and/, [['Inventory', 1], ['Accounts payable', 1]]],
    ];
    for (const t of cases('bs/off-by', 1)) {
      const events = t.show?.find((b) => b.type === 'facts'), move: Record<string, number> = {};
      if (events?.type !== 'facts') throw new Error('no events');
      for (const e of events.items) { const m = MOVES.find(([re]) => re.test(e.label)); if (!m) throw new Error(`no move for ${e.label}`); for (const [line, sign] of m[1]) move[line] = (move[line] ?? 0) + sign * value(e.value); }
      const wrong = table(t).filter((r) => !/^(Total|Liabilities and)/.test(String(r[0])) && Math.abs(Number(r[2]) - Number(r[1]) - (move[String(r[0])] ?? 0)) > 1e-9).map((r) => r[0]);
      expect(wrong, t.prompt).toEqual(right(t));
      near(Math.abs(row(t, /^Total assets/)[1] - row(t, /^Liabilities and/)[1]), pick(t.prompt, /(\$[\d.]+m)/)[0], t.prompt);
    }
  });
});

// ------------------------------------------------------------------------------------------------ cash flow

const ASSET = /^(Receivables|Accounts receivable|Inventory|Prepaid)/;
describe('cash flow', () => {
  it('signs: more of an asset uses cash, more of a liability brings it', () => {
    same('cf/signs', 1, (t) => (t.kind === 'rapid' ? t.items.map(({ ask }) => { const up = /\brises? by/.test(ask) ? 1 : -1; return (ASSET.test(ask) ? -1 : 1) * up * numbers(ask)[0]; }) : []));
    same('cf/signs', 2, (t) => (t.kind === 'rapid' ? t.items.map(({ ask }) => { const [a, b] = numbers(ask); return (ASSET.test(ask) ? a - b : b - a); }) : []));
  });
  it('cash from operations, from net income', () => {
    const line = (l: string, v: number): number => (/^(Spent on|Bought|Dividend|Loan|New shares|Sold)/.test(l) ? 0 : /^(Depreciation|Goodwill|Loss|Stock|Part of the tax charge)/.test(l) ? v : /^Gain/.test(l) ? -v : / rose by| fell by/.test(l) ? (/ rose by/.test(l) ? 1 : -1) * (/^(Accounts receivable|Inventory|Prepaid)/.test(l) ? -v : v) : NaN);
    for (const level of [1, 2] as const) same('cf/cfo', level, (t) => [numbers(t.prompt)[0] + sum(labels(t).map((l) => line(l, fact(t, new RegExp(`^${l.replace(/[&()]/g, '.')}$`)))))]);
    same('cf/cfo', 3, (t) => [(/(happened to|did) (inventory|accounts receivable)/.test(t.prompt) ? -1 : 1) * (fact(t, /^Cash from operations/) - fact(t, /^Net income/) - sum(labels(t).filter((l) => !/^(Cash from|Net income)/.test(l)).map((l) => line(l, fact(t, new RegExp(`^${l.replace(/[&()]/g, '.')}$`))))))]);
  });
  it('build: every line from the balance sheets, and cash ends where they say', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('cf/build', level)) {
      const g = (re: RegExp) => grid(t, re)[0], w = (a: number, b: number) => near(a, b, t.prompt), d = (re: RegExp) => { const r = row(t, re); return r[1] - r[0]; };
      w(g(/^Receivables/), -d(/eceivable/)); w(g(/^Inventory/), -d(/^Inventory/)); w(g(/^Payables/), d(/ayable/));
      const ops = g(/^Net income/) + g(/^Depreciation/) + g(/^Receivables/) + g(/^Inventory/) + g(/^Payables/) + (level === 3 ? g(/^Gain|^Loss/) : 0);
      w(g(/^Cash from operations/), ops);
      const change = g(/^Change in cash/);
      if (level === 1) { w(change, ops + g(/^New equipment/) + g(/^Debt repaid/) + g(/^Dividends/)); continue; }
      w(change, d(/^Cash/)); w(change, ops + g(/^Cash from investing/) + g(/^Cash from financing/));
      w(g(/^Dividends/), d(/^Retained/) - g(/^Net income/));
      if (level === 2) { w(g(/^New equipment/), -(d(/^PP&E/) + g(/^Depreciation/))); w(g(/^Debt repaid/), d(/^Debt/)); }
      else { w(g(/^Borrowed/) + g(/^Repaid/), d(/^Debt/)); w(g(/^New equipment/) + g(/^Machines sold/) + g(/^Gain|^Loss/), -(d(/^PP&E/) + g(/^Depreciation/))); }
    }
  });
  it('free cash flow', () => {
    same('cf/fcf', 1, (t) => [fact(t, /^Cash from operations/) - fact(t, /^Capital spending/)]);
    same('cf/fcf', 2, (t) => { const ni = numbers(t.prompt)[0], nwc = labels(t).some((l) => /capital fell/.test(l)) ? -fact(t, /capital fell/) : fact(t, /capital rose/), f = ni + fact(t, /^Dep/) - nwc - fact(t, /^Capital sp/) + (labels(t).some((l) => /^Stock/.test(l)) ? fact(t, /^Stock/) : 0) - (labels(t).some((l) => /^Gain/.test(l)) ? fact(t, /^Gain/) : 0); return [f, f / ni]; });
    same('cf/fcf', 3, (t) => { const e = fact(t, /^EBITDA/), d = fact(t, /^Depreciation/), owed = fact(t, /^Debt at/), f = (e - d - owed * fact(t, /^Interest rate/)) * (1 - fact(t, /^Tax rate/)) + d - fact(t, /^Rise in/) - fact(t, /^Capital sp/); return [f, (owed - f) / e]; });
  });
  it('roll-forwards: each end is the start plus what came in less what went out', () => {
    for (const level of [1, 2, 3] as const) for (const t of cases('link/roll', level)) {
      if (t.kind !== 'grid') continue;
      const blocks: number[][][] = []; for (const r of t.rows) { const c = r.cells.flatMap((x) => (typeof x === 'object' ? ['given' in x ? x.given : 'ask' in x ? x.answer : NaN] : typeof x === 'number' ? [x] : [])); if (/^At the start/.test(r.label)) blocks.push([]); if (c.length) blocks[blocks.length - 1].push(c); }
      for (const b of blocks) b[0].forEach((start, y) => { near(start + sum(b.slice(1, -1).map((r) => r[y])), b[b.length - 1][y], t.prompt); if (y) near(start, b[b.length - 1][y - 1], t.prompt); });
    }
  });
});

// ------------------------------------------------------------------------------------------------ depreciation

describe('depreciation', () => {
  const years = (t: Exercise): number[] => { if (t.kind !== 'grid') throw new Error('not a grid'); return t.head.filter((h) => /^Year \d/.test(h)).map((_, i) => i); };
  it('schedules', () => {
    for (const t of cases('da/schedule', 1)) { const [cost, life] = pick(t.prompt, /pays (\$[\d.,]+m) .* last (\d+) years/), end = /sold for/.test(t.prompt) ? pick(t.prompt, /sold for (\$[\d.,]+m)/)[0] : 0; let left = cost; for (const y of years(t)) { left -= (cost - end) / life; near(grid(t, /^Depreciation/)[y], (cost - end) / life, t.prompt); near(grid(t, /^Book value/)[y], left, t.prompt); } near(left, end, t.prompt); }
    for (const t of cases('da/schedule', 2)) { const [cost, life] = pick(t.prompt, /spends (\$[\d.,]+m) .* lasts (\d+) years/), s = grid(t, /^Share of the cost/), net = grid(t, /^Net income/); for (const y of years(t)) { near(grid(t, /^Depreciation, faster/)[y], cost * s[y], t.prompt); near(net[y], (cost / life - cost * s[y]) * (1 - rate(t)), t.prompt); } near(sum(years(t).map((y) => net[y])), 0, t.prompt); }
    for (const t of cases('da/schedule', 3)) { const [cost, life] = pick(t.prompt, /for (\$[\d.,]+m), with a life of (\d+) years/); let left = cost; for (const y of years(t)) { const d = (left * 2) / life; near(grid(t, /^Depreciation/)[y], d, t.prompt); near(grid(t, /^EBIT/)[y], cost / life - d, t.prompt); left -= d; near(grid(t, /at the end/)[y], left, t.prompt); } }
  });
  it('expensing against capitalizing', () => {
    for (const level of [2, 3] as const) for (const t of cases('da/expense-or-capitalize', level)) { const [spent, life] = pick(t.prompt, /spends (\$[\d.,]+m) .* over (\d+) years/); for (const y of years(t)) { const now = level === 2 ? (y ? 0 : spent) : spent, slice = level === 2 ? (y < life ? spent / life : 0) : (spent / life) * Math.min(y + 1, life); near(grid(t, /^Charge at the one that cap/)[y], slice, t.prompt); near(grid(t, /^EBITDA/)[y], now, t.prompt); near(grid(t, /^EBIT is/)[y], now - slice, t.prompt); } }
  });
  it('sales, and PP&E from both ends', () => {
    const sale = (t: Exercise): number[] => pick(t.prompt, /for (\$[\d.,]+m), to be spread evenly over (\d+) years\. After (\d+) years? it sells for (\$[\d.,]+m)/);
    same('da/sale', 1, (t) => { const [cost, life, held, got] = sale(t); return [cost * (1 - held / life), got - cost * (1 - held / life)]; });
    same('da/sale', 2, (t) => { const [cost, life, held, got] = sale(t), gain = got - cost * (1 - held / life); return [gain, got - gain * rate(t)]; });
    same('da/sale', 3, (t) => { const [got, cost] = pick(t.prompt, /for (\$[\d.,]+m)\. It cost (\$[\d.,]+m)/); return [got - cost + fact(t, /financial statements/), (got - cost + fact(t, /tax return/)) * rate(t)]; });
    for (const t of cases('da/ppe', 1)) { const ends = labels(t).some((l) => /at the end/.test(l)); near(fact(t, /at the start/) + fact(t, /^Spent/) - (ends ? asked(t)[0] : fact(t, /^Depreciation/)), ends ? fact(t, /at the end/) : asked(t)[0], t.prompt); }
    same('da/ppe', 2, (t) => { const m = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].findIndex((x) => t.prompt.includes(`start of ${x}`)), cost = fact(t, /^Cost of the new/), d = fact(t, /^Depreciation on/) + (cost / fact(t, /^Life/)) * ((12 - m) / 12); return [d, fact(t, /at the start/) + cost - d - fact(t, /^Book value/)]; });
    same('da/ppe', 3, (t) => { const c = fact(t, /^What the equip/), so = fact(t, /so far/), y = fact(t, /this year/); return [so / c, so / y, (c - so) / y]; });
  });
  it('waterfall: every dollar is followed on its own', () => {
    for (const level of [2, 3] as const) for (const t of cases('da/waterfall', level)) {
      const spend = row(t, /^Capital spending/), life = pick(t.prompt, /lasts (\d+) years/)[0], old = grid(t, /^On what it already/), total = grid(t, /^Total dep/), first = /half a year/.test(t.prompt) ? 0.5 : 1; let ppe = level === 3 ? pick(t.prompt, /PP&E is (\$[\d.,]+m)/)[0] : 0;
      for (const y of years(t)) { const d = old[y] + sum(spend.slice(0, y + 1).map((s, i) => (s / life) * (i === y ? first : 1))); near(total[y], d, t.prompt); ppe += spend[y] - d; if (level === 3) near(grid(t, /^PP&E at the end/)[y], ppe, t.prompt); }
    }
  });
});

// ------------------------------------------------------------------------------------------------ working capital and accruals

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Months from the first of a month to December 31. */
const left = (text: string): number => 12 - MONTHS.findIndex((m) => text.includes(m));
describe('working capital', () => {
  it('the balance, the change and the cash', () => {
    const nwc = (t: Exercise, j: number): number => sum(table(t).map((r) => (/^(Accounts receivable|Inventory|Prepaid)/.test(String(r[0])) ? 1 : /^(Accounts payable|Accrued|Deferred rev|Taxes pay)/.test(String(r[0])) ? -1 : 0) * Number(r[j])));
    same('wc/change', 1, (t) => [nwc(t, 1)]);
    same('wc/change', 2, (t) => [nwc(t, 2), nwc(t, 1) - nwc(t, 2)]);
    same('wc/change', 3, (t) => { const [s, w] = numbers(t.prompt), g = pick(t.prompt, /by ([\d.]+%)/)[0], k = /sales fall/.test(t.prompt) ? -g : g, tighter = /down by/.test(t.prompt) ? pick(t.prompt, /down by ([\d.]+) points?/)[0] / 100 : 0, then = s * (1 + k) * (w / s - tighter); return [then, w - then]; });
  });
  it('days, from a year of 365', () => {
    same('wc/days', 1, (t) => { const s = fact(t, /^Sales/), c = fact(t, /^Cost of goods/), l = labels(t); return [l.includes('Receivables') ? (fact(t, /^Receivables/) / s) * 365 : (fact(t, l.includes('Payables') ? /^Payables/ : /^Inventory/) / c) * 365]; });
    same('wc/days', 2, (t) => { const s = fact(t, /^Sales/) / 365, c = fact(t, /^Cost of goods/) / 365, r = fact(t, /^Receivables/) / s, i = fact(t, /^Inventory/) / c, p = fact(t, /^Payables/) / c; return [r, i, p, r + i - p]; });
    same('wc/timeline', 1, (t) => { const got = /on the spot/.test(t.prompt) ? pick(t.prompt, /sells \w+ on day (\d+)/)[0] : pick(t.prompt, /buyer pays on day (\d+)/)[0]; return [got - pick(t.prompt, /own supplier on day (\d+)/)[0]]; });
  });
  it('what growth takes', () => {
    for (const t of cases('wc/growth-plan', 2)) { const s = grid(t, /^Sales/), k = pick(t.prompt, /stays at ([\d.]+%)/)[0], m = pick(t.prompt, /net income at ([\d.]+%)/)[0]; grid(t, /^Cash that goes/).forEach((x, i) => { near(x, (s[i + 1] - s[i]) * k, t.prompt); near(grid(t, /^Cash left/)[i], s[i + 1] * m - (s[i + 1] - s[i]) * k, t.prompt); }); }
    for (const t of cases('wc/growth-plan', 3)) { const [r, g, p] = pick(t.prompt, /after (\d+) days\. .* for (\d+) days\. .* after (\d+) days/), s = row(t, /^Sales/), c = row(t, /^Cost of goods/), w = s.map((x, i) => x * r + c[i] * (g - p)); grid(t, /^Net working/).forEach((x, i) => near(x, w[i], t.prompt)); grid(t, /^Cash that goes/).forEach((x, i) => near(x, w[i + 1] - w[i], t.prompt)); }
    for (const t of cases('wc/who-funds', 2)) { const v = table(t).map((r) => ({ who: String(r[0]), k: value(r[1]) + value(r[2]) - value(r[3]) - value(r[4]) })).sort((a, b) => b.k - a.k); expect(right(t)[0], t.prompt).toBe((/gets the most cash/.test(t.prompt) ? v[v.length - 1] : v[0]).who); }
  });
});
describe('accruals', () => {
  it('this year’s part of a contract', () => {
    same('accrual/this-year', 1, (t) => { const p = numbers(t.prompt)[0], m = left(/starts on (\w+) 1/.exec(t.prompt)?.[1] ?? ''); return [(p * m) / 12, /twelve months are over/.test(t.prompt) ? (p * m) / 12 : p - (p * m) / 12]; });
    same('accrual/this-year', 2, (t) => { let rev = 0, later = 0; for (const [, start, price] of table(t)) { const p = value(price), m = left(String(start)); if (/last year/.test(String(start))) rev += (p * (12 - m)) / 12; else if (/this year/.test(String(start))) { rev += (p * m) / 12; later += (p * (12 - m)) / 12; } else later += p; } return [rev, later]; });
    same('accrual/this-year', 3, (t) => { const [a, b, both] = pick(t.prompt, /charges (\$[\d.,]+m) .*? and (\$[\d.,]+m) for .* together for (\$[\d.,]+m)/), m = left(/on (\w+) 1/.exec(t.prompt)?.[1] ?? ''), n = /two years/.test(t.prompt) ? 2 : /three years/.test(t.prompt) ? 3 : /four years/.test(t.prompt) ? 4 : /five years/.test(t.prompt) ? 5 : 1; return [(both * a) / (a + b), (((both * b) / (a + b) / n) * m) / 12]; });
  });
  it('balances that roll', () => {
    for (const t of cases('accrual/deferred-roll', 1)) { const v = numbers(t.prompt); expect(v.length).toBe(3); }
    for (const t of cases('accrual/deferred-roll', 2)) { const billed = grid(t, /^Billed/), half_ = /six months/.test(t.prompt) ? 2 : /nine months/.test(t.prompt) ? 3 : 4; let open: [number, number][] = []; billed.forEach((b, q) => { open.push([b / half_, half_]); let rev = 0; open = open.map(([x, k]) => { rev += x; return [x, k - 1] as [number, number]; }).filter(([, k]) => k > 0); near(grid(t, /^Revenue/)[q], rev, t.prompt); near(grid(t, /^Deferred/)[q], sum(open.map(([x, k]) => x * k)), t.prompt); }); }
    same('accrual/deferred-roll', 3, (t) => { const r = row(t, /^Revenue/).filter((x) => !Number.isNaN(x)), d = row(t, /^Deferred/), a = r[r.length - 2] + d[1] - d[0], b = r[r.length - 1] + d[2] - d[1]; return [a, b, b / a - 1]; });
    same('accrual/prepaid', 1, (t) => { const p = numbers(t.prompt.replace(/On \w+ 1,/, ''))[0], m = left(/On (\w+) 1/.exec(t.prompt)?.[1] ?? ''); const n = pick(t.prompt, /next (\d+) months/)[0]; return [(p * m) / n, (p * (n - m)) / n]; });
    same('accrual/prepaid', 2, (t) => { const [a, b] = pick(t.prompt, /paid (\$[\d.,]+m)\. .* to (\$[\d.,]+m)/), m = left(/every (\w+) 1/.exec(t.prompt)?.[1] ?? ''); return [(a * (12 - m) + b * m) / 12, (b * (12 - m)) / 12]; });
    same('accrual/owed', 2, (t) => { if (/planned bonuses/.test(t.prompt)) { const [plan, real] = pick(t.prompt, /bonuses of (\$[\d.,]+m) .* bonuses will be (\$[\d.,]+m)/); return [real - (3 * plan) / 4]; } if (/What did staff cost/.test(t.prompt)) { const [a, b, paid] = pick(t.prompt, /owed its staff (\$[\d.,]+m) .* and (\$[\d.,]+m) at the end\. It paid them (\$[\d.,]+m)/); return [paid - a + b]; } const [a, b, cost] = pick(t.prompt, /owed its staff (\$[\d.,]+m) .* and (\$[\d.,]+m) at the end\. .* (\$[\d.,]+m) this year/); return [a + cost - b]; });
    for (const level of [2, 3] as const) for (const t of cases('accrual/cash-or-accrual', level)) { const b = (re: RegExp) => { try { return row(t, re); } catch { return [0, 0, 0]; } }, ar = b(/^Owed by/), dr = b(/^Paid ahead by/), ap = b(/^Owed to/), pre = b(/^Paid ahead to/); [0, 1].forEach((y) => { const rev = grid(t, /^Cash from cust/)[y] + ar[y + 1] - ar[y] - dr[y + 1] + dr[y], cost = grid(t, /^Cash paid/)[y] + ap[y + 1] - ap[y] - pre[y + 1] + pre[y]; near(grid(t, /^Revenue/)[y], rev, t.prompt); near(grid(t, /^Costs/)[y], cost, t.prompt); near(grid(t, /by accrual/)[y], rev - cost, t.prompt); }); }
  });
});

// ------------------------------------------------------------------------------------------------ inventory and tax

describe('inventory', () => {
  /** Takes units off a pile one at a time, from the front or the back. */
  const take = (piles: [number, number][], sold: number, front: boolean): number => { const units = piles.flatMap(([n, c]) => Array<number>(Math.round(n)).fill(c)); let cost = 0; for (let i = 0; i < sold; i++) cost += (front ? units.shift() : units.pop()) as number; return cost; };
  it('layers, one unit at a time', () => {
    for (const level of [1, 2] as const) for (const t of cases('inv/layers', level)) {
      const [sold, price] = pick(t.prompt, /sells ([\d.]+m) units .* at (\$[\d.]+) each/), piles = table(t).map((r) => [value(r[1]), value(r[2])] as [number, number]), whole = sum(piles.map(([n, c]) => n * c));
      for (const [name, cost] of [[/^FIFO/, take(piles, sold, true)], [/^LIFO/, take(piles, sold, false)], ...(level === 2 ? [[/^Average/, (whole / sum(piles.map(([n]) => n))) * sold] as [RegExp, number]] : [])] as [RegExp, number][]) { const [c, i, m] = grid(t, name); near(c, cost, t.prompt); near(i, whole - cost, t.prompt); near(m, 1 - cost / (sold * price), t.prompt); }
    }
    same('inv/layers', 3, (t) => { const [bought, sold, price] = pick(t.prompt, /bought ([\d.]+m) units and sold ([\d.]+m), at (\$[\d.]+) each/), piles = table(t).map((r) => [value(r[1]), value(r[2])] as [number, number]), cost = take(piles, sold, false); return [sold * price - cost, (sold - bought) * (piles[1][1] - piles[0][1])]; });
  });
  it('from LIFO to FIFO, and goods that are gone', () => {
    same('inv/reserve', 2, (t) => { const i = row(t, /^Inventory/), r = row(t, /^LIFO reserve/), c = fact(t, /^Cost of goods/); return [i[1] + r[1], c - (r[1] - r[0]), r[1] * rate(t)]; });
    same('inv/reserve', 3, (t) => { const at = (re: RegExp) => row(t, re)[0], e = at(/^Revenue/) - at(/^Cost of goods/) - at(/^Other costs/) + at(/this year$/) - at(/last year$/); return [e, e / at(/^Revenue/), at(/^Enterprise/) / e]; });
    same('inv/cogs-roll', 2, (t) => { const [start, bought, sales, m] = pick(t.prompt, /with (\$[\d.,]+m) of goods and bought (\$[\d.,]+m) more\. .* sold (\$[\d.,]+m) .* of ([\d.]+%)\./), should = start + bought - sales * (1 - m); return /burned/.test(t.prompt) ? [should] : [should, should - pick(t.prompt, /find (\$[\d.,]+m)/)[0]]; });
    for (const t of cases('inv/write-down', 2)) { let off = 0; for (const [name, cost, price, finish] of table(t)) { const worth = Number(price) - Number(finish), [v, w] = grid(t, new RegExp(`^${name}$`)); near(v, worth < Number(cost) ? worth : Number(cost), t.prompt); near(w, Math.max(0, Number(cost) - worth), t.prompt); off += Math.max(0, Number(cost) - worth); } near(grid(t, /^Total/)[1], off, t.prompt); }
    same('inv/write-down', 3, (t) => { const [cost, down, got] = pick(t.prompt, /cost (\$[\d.,]+m)\. .* by (\$[\d.,]+m)\. .* for (\$[\d.,]+m)/); return [got - (cost - down), got - cost]; });
    same('inv/overproduce', 3, (t) => { const [sold, fixed, unit] = pick(t.prompt, /sells ([\d.]+m) units .* costs (\$[\d.]+m) .* cost (\$[\d.]+) a unit/), made = fact(t, /^Made this/); return [(fixed / made) * (made - sold), -unit * (made - sold)]; });
  });
});
describe('tax', () => {
  it('book tax, cash tax and what is put off', () => {
    for (const t of cases('tax/asset-life', 2)) { const p = pick(t.prompt, /depreciation is (\$[\d.,]+m)/)[0], book = row(t, /in the books/), ret = row(t, /tax return/); let dtl = 0; book.forEach((b, y) => { near(grid(t, /^Tax expense/)[y], (p - b) * rate(t), t.prompt); near(grid(t, /^Tax paid/)[y], (p - ret[y]) * rate(t), t.prompt); dtl += (ret[y] - b) * rate(t); near(grid(t, /^Deferred/)[y], dtl, t.prompt); }); near(dtl, 0, t.prompt); }
    for (const t of cases('tax/asset-life', 3)) { const s = grid(t, /^Machines bought/); let dtl = 0; s.forEach((_, y) => { const d = sum(s.slice(Math.max(0, y - 3), y + 1)) / 4; near(grid(t, /^Depreciation/)[y], d, t.prompt); dtl += (s[y] - d) * rate(t); near(grid(t, /^Deferred/)[y], dtl, t.prompt); }); }
  });
  it('old losses, at most 80% of a year', () => {
    same('tax/nol', 1, (t) => { const [loss, profit] = pick(t.prompt, /has (\$[\d.,]+m) of losses .* profit of (\$[\d.,]+m)/), used = Math.min(loss, 0.8 * profit); return [(profit - used) * rate(t), loss - used]; });
    for (const t of cases('tax/nol', 2)) { let loss = pick(t.prompt, /with (\$[\d.,]+m) of losses/)[0]; grid(t, /^Taxable profit/).forEach((p, y) => { const used = p > 0 ? Math.min(loss, 0.8 * p) : p; loss -= used; near(grid(t, /^Losses left/)[y], loss, t.prompt); near(grid(t, /^Tax paid/)[y], Math.max(0, p - Math.max(0, used)) * rate(t), t.prompt); }); }
  });
  it('rates', () => {
    same('tax/effective', 1, (t) => { const p = fact(t, /^EBIT/) - fact(t, /^Interest/); return [(labels(t).includes('Tax expense') ? fact(t, /^Tax expense/) : p - fact(t, /^Net income/)) / p]; });
    same('tax/effective', 2, (t) => { const [p, c] = numbers(t.prompt); if (/city bonds/.test(t.prompt)) { const fine = /fine/.test(t.prompt) ? pick(t.prompt, /paid an? (\$[\d.,]+m) fine/)[0] : 0, due = (p - c + fine) * rate(t); return [due, due / p]; } if (/fine/.test(t.prompt)) return [(p + c) * rate(t), ((p + c) * rate(t)) / p]; if (/abroad/.test(t.prompt)) { const [w, low, home] = pick(t.prompt, /earns ([\d.]+%) .* pays ([\d.]+%)\. .* taxed at ([\d.]+%)/); return [w * low + (1 - w) * home]; } return [p * rate(t) - c, (p * rate(t) - c) / p, (p - c) * rate(t)]; });
    same('tax/cash-tax', 2, (t) => { const e = numbers(t.prompt)[0], d = (re: RegExp) => { try { const r = row(t, re); return r[1] - r[0]; } catch { return 0; } }; return [e - d(/^Income taxes payable/) - d(/^Deferred tax liab/) + d(/^Deferred tax asset/)]; });
  });
});

// ------------------------------------------------------------------------------------------------ stock pay and debt

describe('stock pay', () => {
  it('earned evenly, and spread over more shares', () => {
    same('sbc/vesting', 1, (t) => { const [n, y, p] = pick(t.prompt, /staff ([\d.]+m) shares if they stay (\d+) years\. .* costs (\$[\d.]+) that day/); return [(((n * p) / y) * left(t.prompt)) / 12, 0]; });
    for (const t of cases('sbc/vesting', 2)) { const g = table(t).map((r) => value(r[1]) * value(r[2])), y = pick(t.prompt, /over (\d+) years/)[0]; let open = 0; grid(t, /^Stock pay/).forEach((x, i) => { const cost = sum(g.map((v, k) => (i >= k && i < k + y ? v / y : 0))); near(x, cost, t.prompt); open += (g[i] ?? 0) - cost; near(grid(t, /^Still to be/)[i], open, t.prompt); }); }
    same('sbc/dilution', 2, (t) => { const [n, gives, back, y, a, b] = pick(t.prompt, /has ([\d.]+m) shares\. .* staff ([\d.]+m) .* back ([\d.]+m)\. Over (\d+) years .* from (\$[\d.,]+m) to (\$[\d.,]+m)/); let s = n; for (let i = 0; i < y; i++) s += gives - back; return [s, b / s, b / s / (a / n) - 1]; });
    same('sbc/dilution', 1, (t) => { const [v, n, own, more] = pick(t.prompt, /worth (\$[\d.,]+m) and has ([\d.]+m) shares\. .* owns ([\d.]+m) .* staff ([\d.]+m)/); return [own / (n + more), (v * own) / (n + more)]; });
    same('sbc/true-cost', 2, (t) => { const v = (re: RegExp) => row(t, re), m = (j: number, s: number) => v(/^Enterprise/)[j] / (v(/^Revenue/)[j] - v(/^Cash costs/)[j] - s * v(/^Stock pay/)[j]); return [m(0, 0), m(0, 1), m(1, 0)]; });
    same('sbc/true-cost', 3, (t) => { const f = fact(t, /^Free cash/), s = fact(t, /^Of that/), k = fact(t, /^Discount/) - fact(t, /^Growth/); return [f / k, (f - s) / k, f / (f - s) - 1]; });
  });
});
describe('debt', () => {
  it('tables', () => {
    for (const t of cases('debt/table', 1)) { const [d, r, pay] = pick(t.prompt, /borrows (\$[\d.,]+m) at ([\d.]+%)\. It pays back (\$[\d.,]+m)/); let owed = d; grid(t, /^Interest/).forEach((x, y) => { near(x, owed * r, t.prompt); near(grid(t, /^Total cash/)[y], pay + owed * r, t.prompt); owed -= pay; near(grid(t, /at the end/)[y], owed, t.prompt); }); }
    for (const t of cases('debt/table', 2)) { const r = pick(t.prompt, /at ([\d.]+%)/)[0], start = grid(t, /at the start/), int = grid(t, /interest/), back = grid(t, /paid back/), end = grid(t, /at the end/), pay = grid(t, /^Payment/); start.forEach((s, y) => { expect(Math.abs(int[y] - s * r)).toBeLessThan(0.006); expect(Math.abs(int[y] + back[y] - pay[y])).toBeLessThan(0.011); expect(Math.abs(s - back[y] - end[y])).toBeLessThan(0.011); if (y) expect(Math.abs(s - end[y - 1])).toBeLessThan(0.006); }); expect(Math.abs(end[end.length - 1])).toBeLessThan(0.011); }
    for (const t of cases('debt/table', 3)) { const [d, r, pay] = pick(t.prompt, /owes (\$[\d.,]+m) at ([\d.]+%) and pays back (\$[\d.,]+m)/), e = grid(t, /^EBITDA$/); e.forEach((x, y) => { near(grid(t, /^Debt at/)[y], d - pay * (y + 1), t.prompt); near(grid(t, /^Interest/)[y], (d - pay * y) * r, t.prompt); expect(Math.abs(grid(t, /^Debt over/)[y] - (d - pay * (y + 1)) / x)).toBeLessThan(0.0501); }); }
  });
  it('interest that is added to the loan, and interest on an average', () => {
    same('debt/pik', 1, (t) => { const [d, r, y] = pick(t.prompt, /borrows (\$[\d.,]+m) at ([\d.]+%)\. .* after (\d+) years/); let owed = d, last = 0; for (let i = 0; i < y; i++) { last = owed * r; owed += last; } return [owed, last]; });
    same('debt/pik', 2, (t) => { const [d, r, cash, pik] = pick(t.prompt, /borrows (\$[\d.,]+m) at ([\d.]+%)\. Of that, ([\d.]+%) .* and ([\d.]+%)/), y = pick(t.prompt, /In year (\d)/)[0]; let owed = d; for (let i = 1; i < y; i++) owed += owed * pik; return [owed * r, owed * cash, owed + owed * pik]; });
    same('debt/average', 1, (t) => { const [a, b, r] = pick(t.prompt, /owing (\$[\d.,]+m) and ends it owing (\$[\d.,]+m)\. The rate is ([\d.]+%)/); return [a * r, ((a + b) / 2) * r]; });
    for (const t of cases('debt/average', 3)) { const [d, r, cash] = pick(t.prompt, /owes (\$[\d.,]+m) .* at ([\d.]+%)\. It makes (\$[\d.,]+m)/), [i, end] = asked(t); near(i, (r * (d + end)) / 2, t.prompt); near(end, d - (cash - i), t.prompt); }
  });
  it('leases', () => {
    same('debt/lease-ebitda', 2, (t) => { const [p, rent, d, i] = pick(t.prompt, /makes (\$[\d.,]+m) .* for (\$[\d.,]+m) a year\. .* show (\$[\d.,]+m) of depreciation and (\$[\d.,]+m)/); return [p - rent, p, p - rent, p - d - i]; });
    same('debt/lease-ebitda', 3, (t) => { const [p, rent, ev, lease] = [/^Profit before rent/, /^Rent/, /^Enterprise/, /^Operating lease/].map((re) => row(t, re)); return [ev[0] / (p[0] - rent[0]), ev[1] / (p[1] - rent[1]), (ev[0] + lease[0]) / p[0]]; });
    for (const t of cases('debt/lease-test', 3)) { const f = (re: RegExp) => fact(t, re), life = f(/^Length/) / f(/^How long/), worth = (f(/^Payment/) * f(/^\$1 a year/)) / f(/worth today/); if (life >= 0.75 || worth >= 0.9) expect(right(t)[0], `${life} ${worth}`).toMatch(/^Finance lease/); if (/^Operating/.test(right(t)[0])) { expect(life).toBeLessThan(0.75); expect(worth).toBeLessThan(0.9); } }
  });
});

// ------------------------------------------------------------------------------------------------ goodwill and quality of earnings

describe('goodwill', () => {
  it('what is left over', () => {
    same('gw/left-over', 1, (t) => [pick(t.prompt, /for (\$[\d.,]+m)/)[0] - sum(labels(t).map((l) => (/^(Receivables|Inventory|PP&E|Cash)/.test(l) ? 1 : /payable|Debt|Loan/.test(l) ? -1 : NaN) * fact(t, new RegExp(`^${l.replace(/[&()]/g, '.')}$`))))]);
    const parts = (t: Exercise) => { const up = fact(t, /^PP&E/), list = fact(t, /^Customer list/); return { price: pick(t.prompt, /pays (\$[\d.,]+m)/)[0], book: fact(t, /^Equity/) - fact(t, /^Goodwill/), up: up + list }; };
    same('gw/left-over', 2, (t) => { const p = parts(t); return [p.book + p.up, p.price - p.book - p.up]; });
    same('gw/left-over', 3, (t) => { const p = parts(t), r = pick(t.prompt, /rate is ([\d.]+%)/)[0], dtl = p.up * r; return [dtl, p.book + p.up - dtl, p.price - (p.book + p.up - dtl)]; });
  });
  it('the yearly test stops at the goodwill there is', () => {
    same('gw/test', 1, (t) => { const [book, g] = pick(t.prompt, /at (\$[\d.,]+m), and (\$[\d.,]+m)/), v = /sell for/.test(t.prompt) ? pick(t.prompt, /makes (\$[\d.,]+m) of EBITDA/)[0] * pick(t.prompt, /sell for ([\d.]+x)/)[0] : pick(t.prompt, /(?:pay|worth) (\$[\d.,]+m)/)[0], off = Math.min(g, Math.max(0, book - v)); return [off, g - off]; });
    for (const t of cases('gw/test', 2)) { if (t.kind !== 'grid') continue; let total = 0; for (const r of t.rows.slice(0, -1)) { const [b, g, v, off] = grid(t, new RegExp(`^${r.label}$`)); near(off, Math.min(g, Math.max(0, b - v)), t.prompt); total += off; } near(grid(t, /^Total/)[0], total, t.prompt); }
    same('gw/test', 3, (t) => { const [book, g, list] = pick(t.prompt, /at (\$[\d.,]+m), .* (\$[\d.,]+m) of goodwill and a [\w ]+ at (\$[\d.,]+m)/), [now, v] = pick(t.prompt, /worth (\$[\d.,]+m) now, .* worth (\$[\d.,]+m)/); return [list - now, Math.min(g, book - (list - now) - v)]; });
  });
  it('earnings without it, and the tax it saves', () => {
    same('gw/clean', 1, (t) => { const [ni, off, n, p] = pick(t.prompt, /income of (-?\$[\d.,]+m)\. .* after (\$[\d.,]+m) of goodwill .* has ([\d.]+m) shares at (\$[\d.]+) each/), c = ni + off; return [c, c / n, p / (c / n)]; });
    same('gw/clean', 2, (t) => { const [ni, off, one, r, n, p] = pick(t.prompt, /income of (-?\$[\d.,]+m)\. .* after (\$[\d.,]+m) of goodwill .* and an? (\$[\d.,]+m) charge .* rate is ([\d.]+%)\. It has ([\d.]+m) shares at (\$[\d.]+) each/), c = ni + off + one - one * r; return [c, c / n, p / (c / n)]; });
    same('gw/clean', 3, (t) => { const [loss, bill, r] = pick(t.prompt, /loss of (\$[\d.,]+m) before tax, .* bill of (\$[\d.,]+m)\. The tax rate is ([\d.]+%)/); return [bill / r + loss, -loss - bill]; });
    same('gw/tax-life', 2, (t) => { const g = pick(t.prompt, /and (\$[\d.,]+m) of the price/)[0], y = pick(t.prompt, /after (\d+) years/)[0]; let dtl = 0; for (let i = 0; i < y; i++) dtl += (g / 15) * rate(t); return [(g / 15) * rate(t), dtl]; });
    same('gw/tax-life', 3, (t) => { const g = pick(t.prompt, /with (\$[\d.,]+m) of goodwill/)[0], y = pick(t.prompt, /after (\d+) years/)[0]; return [-(g / 10) * (1 - rate(t)), (g / 10 - g / 15) * Math.min(y, 10) * rate(t) - (y > 10 ? (g / 15) * (y - 10) * rate(t) : 0)]; });
  });
});
describe('quality of earnings', () => {
  it('adjusted EBITDA', () => {
    for (const level of [2, 3] as const) for (const t of cases('qoe/adjusted', level)) {
      if (t.kind !== 'grid') continue;
      const found = new Map(table(t).map((r) => [String(r[0]), String(r[1])])); let seller = 0, mine = 0;
      for (const r of t.rows) {
        const cells = r.cells.map((c) => (typeof c === 'number' ? c : typeof c === 'object' && 'given' in c ? c.given : typeof c === 'object' && 'ask' in c ? c.answer : NaN)), why = found.get(r.label) ?? '';
        if (/^Reported/.test(r.label)) { seller = cells[0]; mine = cells[1]; continue; }
        if (/^Adjusted/.test(r.label)) { near(cells[0], seller, t.prompt); near(cells[1], mine, t.prompt); continue; }
        seller += cells[0]; mine += cells[1];
        if (/below EBITDA|would have to|year in a row/.test(why)) near(cells[1], 0, why);
        if (/first in ten years|Nothing to do with/.test(why)) near(cells[1], cells[0], why);
        if (/normal year costs/.test(why)) near(cells[1], cells[0] - numbers(why)[0], why);
        // A line the seller left out: its size has to stand in what the accountants found, because the seller shows 0.
        if (/Not on the seller|for a fire|must hire one/.test(why)) { near(cells[0], 0, why); near(cells[1], -numbers(why)[0], why); }
        if (cells[0] === 0) expect(why, r.label).toMatch(/\$\d/);
      }
    }
  });
  it('at the multiple, and for a whole year', () => {
    same('qoe/at-the-multiple', 1, (t) => { const [m, l, a] = pick(t.prompt, /for ([\d.]+x) EBITDA\. .* ([\d.]+x) EBITDA\. .* of (\$[\d.]+m)/); return [m * a, l * a]; });
    same('qoe/at-the-multiple', 2, (t) => { const [e, back, price, m, ok] = pick(t.prompt, /reports (\$[\d.,]+m) .* back (\$[\d.,]+m) .* for (\$[\d.,]+m), .only ([\d.]+x).\. You believe (\$[\d.,]+m)/); near(price / (e + back), m, t.prompt); return [price / (e + ok), (e + ok) * m]; });
    same('qoe/at-the-multiple', 3, (t) => { const [lev, e, back, most] = pick(t.prompt, /debt of ([\d.]+x) .* EBITDA is (\$[\d.,]+m), and (\$[\d.,]+m) .* than ([\d.]+x)/), least = (lev * e) / most; return [least, (e - least) / back]; });
    same('qoe/run-rate', 1, (t) => { const [s, p] = pick(t.prompt, /sells (\$[\d.,]+m) a month\. .* by ([\d.]+%)/), m = left(/On (\w+) 1/.exec(t.prompt)?.[1] ?? ''); return [s * p * m, s * p * (12 - m)]; });
    same('qoe/run-rate', 2, (t) => { const [s, c, p, lost] = pick(t.prompt, /sold (\$[\d.,]+m) a month, .* cost ([\d.]+%) .* by ([\d.]+%), .* sells ([\d.]+%) fewer/), m = left(/On (\w+) 1/.exec(t.prompt)?.[1] ?? ''), more = s * (1 + p) * (1 - lost) - s * c * (1 - lost) - s * (1 - c); return [more, more * (12 - m)]; });
    for (const level of [1, 2] as const) for (const t of cases('qoe/owner', level)) { const rows = [/^Owner/, /^Rent/, /^Pay for rel/].map((re) => grid(t, re)), e = pick(t.prompt, /reports (\$[\d.,]+m)/)[0]; let total = e; for (const [book, market, change] of rows) { near(change, book - market, t.prompt); total += change; } near(grid(t, /^EBITDA/)[0], total, t.prompt); }
  });
});

// ------------------------------------------------------------------------------------------------ sorting, against a key written by hand

const KEY: Record<string, [RegExp, RegExp][]> = {
  'bs/sort': [[/^Cash in the bank/, /asset/i], [/factory$/, /asset/i], [/^Goodwill/, /asset/i], [/supplier’s bill/, /liabilit/i], [/^Every profit since/, /Equity/], [/^A bond that comes due/, /liabilit/i], [/^A signed order/, /Not on it/], [/bought back and kept/, /Equity/], [/^Preferred stock/, /Equity/], [/^Wages earned/, /liabilit/i], [/customers owe/, /asset/i]],
  'bs/both-sides': [[/^Buys back/, /Both sides shrink/], [/^Sells .* of new shares/, /Both sides grow/], [/in cash$/, /Only assets/], [/^Pays a dividend/, /Both sides shrink/], [/^Collects/, /Only assets/], [/^Borrows/, /Both sides grow/], [/^Declares a dividend/, /Only liabilities/], [/^Pays back/, /Both sides shrink/]],
  'cf/section': [[/^Buys equipment/, /Investing/], [/^Collects/, /Operating/], [/^Pays shareholders a dividend/, /Financing/], [/^Pays back/, /Financing/], [/of income tax/, /Operating/], [/^Pays .* of interest/, /Operating/], [/^Borrows/, /Financing/], [/^Sells an old/, /Investing/], [/^Receives .* dividends on shares it owns/, /Operating/], [/^Gives lenders shares/, /Not on it/], [/^Lends/, /Investing/]],
  'is/which-statement': [[/^Sales made/, /Income/], [/dividend paid/i, /Cash flow/], [/in the warehouse/, /Balance/], [/still owe$/, /Balance/], [/tax charge/, /Income/], [/spent on new equipment/, /Cash flow/]],
  'is/when-a-cost': [[/office salaries/, /This year/], [/buy back its own shares/, /Never/], [/pay back part of a loan/, /Never/], [/delivery trucks/, /slice/], [/a factory$/, /slice/], [/interest on its loans/, /This year/], [/own research/, /This year/], [/another company’s patent/, /slice/]],
  'wc/in-or-out': [[/bank credit line/, /Leave it out/], [/owed to suppliers/, /Takes/], [/customers owe/, /Adds/], [/in the warehouse/, /Adds/], [/of cash$/, /Leave it out/], [/of factories/, /Leave it out/], [/paid for work not done/, /Takes/]],
  'accrual/when-revenue': [[/loan from a bank/, /Never/], [/selling new shares/, /Never/], [/sales tax collected/, /Never/], [/deposit on a machine/, /later/], [/^\S+ of goods delivered on December/, /this year/], [/gift cards sold last year and spent this year/, /this year/], [/gift cards sold in December/, /later/]],
  'accrual/four-boxes': [[/^Customers paid you/, /Deferred/], [/^You paid .* for a year of insurance/, /Prepaid/], [/^Lawyers did/, /Accrued/], [/^A shop took/, /receivable/], [/electricity in December/, /Accrued/], [/^You signed a contract/, /None/]],
  'tax/which-one': [[/^A fine/, /Neither/], [/city bonds/, /Neither/], [/depreciates machines faster/, /liability/], [/lost money/, /asset/], [/warranty/, /asset/], [/may not pay/, /asset/], [/wrote the target’s factories up/, /liability/]],
  'sbc/instead-of-cash': [[/^Net income/, /same/], [/^Cash/, /Higher/], [/^Shares outstanding/, /Higher/], [/^Earnings per share/, /Lower/], [/^Operating income/, /same/], [/^Retained/, /same/], [/^Total equity/, /Higher/]],
  'inv/which-method': [[/^Gross profit/, /FIFO/], [/^Cost of goods/, /LIFO/], [/^Inventory on/, /FIFO/], [/^Cash at the end/, /LIFO/], [/^Tax paid/, /FIFO/], [/^Revenue/, /same/], [/^Cash paid to suppliers/, /same/], [/^Retained/, /FIFO/]],
  'debt/lease-test': [[/becomes yours at the end/, /Finance/], [/office floor/, /Operating/], [/for \$1 at the end/, /Finance/], [/whatever it is worth then/, /Operating/], [/should last 25 years, leased new for 2[0-5]/, /Finance/], [/^A crane .* leased for [2-4],/, /Operating/]],
  'gw/own-line': [[/^Savings the buyer expects/, /goodwill/], [/walk in off the street/, /goodwill/], [/^A list of customers/, /own line/], [/^A patent/, /own line/], [/lawyers and accountants/, /expense/], [/license/, /own line/], [/beat another bidder/, /goodwill/]],
  'gw/after': [[/^Cash/, /not move/], [/^Debt$/, /not move/], [/^EBITDA/, /not move/], [/^Total assets/, /down/], [/^Retained/, /down/], [/^The tax bill/, /not move/], [/^Return on/, /up/], [/^Price to book/, /up/]],
  'qoe/stands-up': [[/lawsuit that is settled/, /Fair/], [/working on this sale/, /Fair/], [/year in a row/, /Wishful/], [/new app will bring/, /Wishful/], [/finance chief/, /Lowers/], [/stopped before the sale/, /Lowers/], [/above what a hired/, /Fair/], [/are expected back/, /Wishful/]],
};
describe('sorting, against a key written by hand', () => {
  for (const [id, key] of Object.entries(KEY)) it(id, () => {
    const used = new Set<number>(); let hits = 0, cards = 0;
    for (const level of get(id).levels) for (const t of cases(id, level, 60)) { if (t.kind !== 'sort' || (id === 'inv/which-method' && !/goes up all year/.test(t.prompt))) continue; for (const c of t.cards) { cards++; const k = key.findIndex(([re]) => re.test(String(c.text))); if (k < 0) continue; hits++; used.add(k); expect(t.bins.find((b) => b.id === c.bin)?.label, `${c.text}`).toMatch(key[k][1]); } }
    expect(key.flatMap(([re], i) => (used.has(i) ? [] : [String(re)])), 'lines of the key that no card fits').toEqual([]);
    expect(hits / cards).toBeGreaterThan(0.25);
  });
});

// ------------------------------------------------------------------------------------------------ worked out on paper

/** Printed with seed 7 and worked out by hand: drill, level, words that show it is still the same question, answers. */
const HAND: [string, Level, string, (number | string)[]][] = [
  ['is/margins', 3, 'Vellacott Cloud', [0.36, 0.26]],
  ['is/price-or-cost', 2, 'by 4%', [0.3, 0.288]],
  ['is/up-and-down', 3, '$98m of net income', [200, 1200]],
  ['is/sales-fall', 2, 'fall by 5%', [40, 0.2]],
  ['bs/missing', 3, 'Harlow Fasteners', [400, 100]],
  ['bs/retained', 3, 'has lost $240m', [5, 80]],
  ['cf/cfo', 2, 'earned $67m', [137]],
  ['cf/cfo', 3, '$133m', [11]],
  ['cf/fcf', 3, 'Yarrow Staffing', [120, 2.5]],
  ['link/find-the-flow', 2, 'new equipment', [28]],
  ['link/find-the-flow', 3, 'pay its suppliers', [366]],
  ['da/sale', 3, 'It cost $130m', [40, 20]],
  ['da/ppe', 2, 'start of July', [47.5, 367.5]],
  ['wc/change', 2, 'Brockhurst Outdoor', [68, 23]],
  ['wc/days', 2, 'Harlow Machine Works', [58, 60, 46, 72]],
  ['wc/days', 3, '68 days, down from 82', [103]],
  ['wc/timeline', 2, 'shoe wholesaler', [4, 4]],
  ['accrual/this-year', 2, 'Brockhurst Software', [84, 86]],
  ['accrual/deferred-roll', 1, '$63m of deferred revenue', [80]],
  ['accrual/deferred-roll', 3, 'Kestwick Data', [320, 336, 0.05]],
  ['accrual/prepaid', 3, '$12m in year 1', [13, 1]],
  ['accrual/owed', 1, '$0.8m', [4, 4]],
  ['inv/layers', 3, 'bought 8m units and sold 10m', [194, 24]],
  ['inv/reserve', 3, 'Pellbrook Hardware', [90, 0.1, 10]],
  ['inv/cogs-roll', 1, '$215m more', [52]],
  ['inv/overproduce', 3, 'sells 10m units', [40, -52]],
  ['tax/nol', 1, '$84m of losses', [29, 0]],
  ['tax/effective', 3, '$500m before tax', [0.23, 0.26, 143]],
  ['tax/cash-tax', 2, '$75m of tax expense', [70]], // payable 13 to 10, liability 28 to 36: 75 + 3 - 8
  ['sbc/vesting', 1, 'On July 1', [75, 0]],
  ['sbc/vesting', 3, 'Ulverdale Cloud', [32, 112]],
  ['sbc/dilution', 2, '400m shares', [480, 1.25, 0.25]],
  ['sbc/dilution', 3, '$240m of free cash flow', [60, 180, 0.018]],
  ['sbc/true-cost', 3, 'Larkhollow Systems', [1250, 1000, 0.25]],
  ['debt/pik', 2, '$500m at 12%', [62.4, 41.6, 540.8]],
  ['debt/pik', 3, '$400m of debt at 10%', [987.6, 1000, 12.4]],
  ['debt/average', 2, 'On September 1', [8.4, 10.2, 9.6]],
  ['debt/lease-ebitda', 3, 'Juneberry Kitchens', [11.25, 9.5, 9.5]],
  ['gw/left-over', 3, '$389m', [23, 159, 230]],
  ['gw/test', 3, 'Yarrow Diagnostics', [25, 180]],
  ['gw/clean', 2, '$104m charge', [270, 10.8, 14]],
  ['gw/tax-life', 3, '$120m of goodwill', [-9, 8]],
  ['qoe/adjusted', 1, 'Cinderford Diagnostics', [40, 0.1]],
  ['qoe/at-the-multiple', 3, 'Juneberry Systems', [52, 0.5]],
  ['qoe/run-rate', 3, 'Larkhollow Laundry', [7.2, 4, 72.2]],
];
describe('worked out on paper', () => {
  it.each(HAND)('%s, level %i', (id, level, words, answers) => {
    const t = build(get(id), 7, level);
    expect(JSON.stringify([t.prompt, t.show]), 'the question has changed, so work it out again').toContain(words);
    if (typeof answers[0] === 'string') { expect(right(t).join(' ')).toContain(answers[0]); return; }
    const got = t.kind === 'grid' ? t.rows.flatMap((r) => r.cells.flatMap((c) => (typeof c === 'object' && 'ask' in c ? [c.answer] : []))) : asked(t);
    expect(got.length).toBe(answers.length);
    answers.forEach((a, i) => expect(Math.abs(got[i] - Number(a)), `${t.prompt} [${i}] is ${got[i]}, by hand ${a}`).toBeLessThan(0.0006 * Math.max(0.2, Math.abs(Number(a)))));
  });
});
