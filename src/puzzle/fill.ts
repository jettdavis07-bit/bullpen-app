/**
 * "Fill in the statements." Three small statements that tie, with eight numbers missing. Every missing one follows from the others,
 * though some only once another has been found. The rules that tie them are written down once, and they do three jobs:
 * they check that a puzzle can be solved, they give the hints, and they explain the answer.
 */
import type { Rich } from '~/core/exercise';
import { plain } from '~/core/fmt';
import { Rng } from '~/core/rng';
import { companyName } from '~/drills/kit';

export type Part = 'is' | 'cf' | 'bs';
/** The lines, in the order they are printed. The balance sheet has two columns: `0` is last year and `1` is this year. */
export const LINES: readonly { part: Part; id: string; label: string; total?: boolean }[] = [
  { part: 'is', id: 'revenue', label: 'Revenue' },
  { part: 'is', id: 'cogs', label: 'Cost of goods sold' },
  { part: 'is', id: 'gross', label: 'Gross profit', total: true },
  { part: 'is', id: 'sga', label: 'Selling and office costs' },
  { part: 'is', id: 'ebitda', label: 'EBITDA', total: true },
  { part: 'is', id: 'da', label: 'Depreciation' },
  { part: 'is', id: 'ebit', label: 'EBIT', total: true },
  { part: 'is', id: 'interest', label: 'Interest' },
  { part: 'is', id: 'pretax', label: 'Pre-tax income', total: true },
  { part: 'is', id: 'tax', label: 'Tax at 25%' },
  { part: 'is', id: 'net', label: 'Net income', total: true },
  { part: 'cf', id: 'cfNet', label: 'Net income' },
  { part: 'cf', id: 'cfDa', label: 'Depreciation' },
  { part: 'cf', id: 'cfOwed', label: 'Receivables' },
  { part: 'cf', id: 'cfStock', label: 'Inventory' },
  { part: 'cf', id: 'cfOwing', label: 'Payables' },
  { part: 'cf', id: 'cfo', label: 'Cash from operations', total: true },
  { part: 'cf', id: 'capex', label: 'Capital spending' },
  { part: 'cf', id: 'borrowed', label: 'Borrowed, less repaid' },
  { part: 'cf', id: 'dividends', label: 'Dividends' },
  { part: 'cf', id: 'change', label: 'Change in cash', total: true },
  { part: 'bs', id: 'cash', label: 'Cash' },
  { part: 'bs', id: 'owed', label: 'Receivables' },
  { part: 'bs', id: 'stock', label: 'Inventory' },
  { part: 'bs', id: 'ppe', label: 'Equipment and buildings' },
  { part: 'bs', id: 'assets', label: 'Total assets', total: true },
  { part: 'bs', id: 'owing', label: 'Payables' },
  { part: 'bs', id: 'debt', label: 'Debt' },
  { part: 'bs', id: 'equity', label: 'Equity' },
  { part: 'bs', id: 'claims', label: 'Liabilities and equity', total: true },
];
/** A line of the balance sheet for one of its two years. */
export const cellOf = (id: string, year: 0 | 1): string => `${id}${year}`;
export type Cells = Record<string, number>;

interface Rule {
  /** The first is what the rest add up to. */
  terms: readonly (readonly [id: string, sign: 1 | -1])[];
  /** Tax is a quarter of the line it is taken from. */
  quarter?: true;
  say: Rich;
}
/** How long a rule takes to use. Going from tax back to income is a multiplication, so a plain sum is easier. */
const effort = (r: Rule): number => (r.quarter ? 3.5 : r.terms.length);
const add = (total: string, parts: readonly (readonly [string, 1 | -1])[], say: Rich): Rule => ({ terms: [[total, 1], ...parts], say });
const both = (make: (y: 0 | 1) => Rule): Rule[] => [make(0), make(1)];

export const RULES: readonly Rule[] = [
  add('gross', [['revenue', 1], ['cogs', -1]], 'Gross profit is revenue less the cost of goods sold.'),
  add('ebitda', [['gross', 1], ['sga', -1]], 'EBITDA is gross profit less selling and office costs.'),
  add('ebit', [['ebitda', 1], ['da', -1]], 'EBIT is EBITDA less depreciation.'),
  add('pretax', [['ebit', 1], ['interest', -1]], 'Pre-tax income is EBIT less interest.'),
  { terms: [['tax', 1], ['pretax', 1]], quarter: true, say: 'Tax is a quarter of pre-tax income.' },
  add('net', [['pretax', 1], ['tax', -1]], 'Net income is pre-tax income less tax.'),
  add('cfNet', [['net', 1]], 'The cash flow statement starts with net income, straight from the income statement.'),
  add('cfDa', [['da', 1]], 'Depreciation is added back in full, because no cash left the company.'),
  add('cfOwed', [['owed0', 1], ['owed1', -1]], 'When customers owe more than a year ago, that much of the sales has not come in as cash yet.'),
  add('cfStock', [['stock0', 1], ['stock1', -1]], 'More goods in stock means that cash was spent on them.'),
  add('cfOwing', [['owing1', 1], ['owing0', -1]], 'Owing suppliers more than a year ago means that cash is still here.'),
  add('cfo', [['cfNet', 1], ['cfDa', 1], ['cfOwed', 1], ['cfStock', 1], ['cfOwing', 1]], 'Cash from operations is the five lines above it, added up.'),
  add('change', [['cfo', 1], ['capex', 1], ['borrowed', 1], ['dividends', 1]], 'The change in cash is cash from operations and the three lines below it, with their signs.'),
  add('cash1', [['cash0', 1], ['change', 1]], 'Cash at the end is cash at the start plus the change.'),
  add('ppe1', [['ppe0', 1], ['capex', -1], ['da', -1]], 'Equipment grows by what was spent on it and shrinks by depreciation.'),
  add('debt1', [['debt0', 1], ['borrowed', 1]], 'Debt moves by what was borrowed or repaid.'),
  add('equity1', [['equity0', 1], ['net', 1], ['dividends', 1]], 'Equity grows by net income and shrinks by dividends.'),
  ...both((y) => add(`assets${y}`, [[`cash${y}`, 1], [`owed${y}`, 1], [`stock${y}`, 1], [`ppe${y}`, 1]], 'Total assets are the four lines above, added up.')),
  ...both((y) => add(`claims${y}`, [[`owing${y}`, 1], [`debt${y}`, 1], [`equity${y}`, 1]], 'Liabilities and equity are the three lines above, added up.')),
  ...both((y) => add(`claims${y}`, [[`assets${y}`, 1]], 'The two sides of a balance sheet are the same number.')),
];

/** What is left when the rest of the rule is taken away from its total. Zero when the numbers tie. */
export function gapIn(r: Rule, c: Cells): number {
  const [total, ...parts] = r.terms;
  return c[total[0]] - (r.quarter ? c[parts[0][0]] / 4 : parts.reduce((a, [id, sign]) => a + sign * c[id], 0));
}

/** Everything that can be worked out from what is known, in the order in which it can be. `turn` counts how many finds have to come before it. */
export interface Find { id: string; rule: Rule; turn: number }
export function solve(missing: readonly string[]): Find[] {
  const open = new Set(missing), found: Find[] = [];
  for (let turn = 1; open.size; turn++) {
    const now: Find[] = [];
    for (const id of open) {
      const rule = RULES.filter((r) => r.terms.some(([t]) => t === id) && r.terms.every(([t]) => t === id || !open.has(t))).sort((a, b) => effort(a) - effort(b))[0];
      if (rule) now.push({ id, rule, turn });
    }
    if (!now.length) break;
    now.forEach((f) => open.delete(f.id));
    found.push(...now);
  }
  return found;
}

export interface Fill { seed: number; name: string; cells: Cells; missing: string[] }
export const HOLES = 8;

/** Three statements in whole millions that tie. */
function statements(rng: Rng): Cells {
  for (;;) {
    const revenue = rng.step(240, 900, 10), cogs = Math.round(revenue * rng.float(0.45, 0.7)), gross = revenue - cogs, sga = Math.round(gross * rng.float(0.4, 0.62)), ebitda = gross - sga, da = Math.round(revenue * rng.float(0.03, 0.06)), ebit = ebitda - da, debt0 = rng.step(60, 320, 10), rough = Math.round(debt0 * rng.float(0.05, 0.08));
    // Tax is a quarter, so pre-tax income has to divide by four.
    const interest = rough + ((((ebit - rough) % 4) + 4) % 4), pretax = ebit - interest, tax = pretax / 4, net = pretax - tax;
    const owed0 = Math.round(revenue * rng.float(0.1, 0.15)), stock0 = Math.round(cogs * rng.float(0.12, 0.24)), owing0 = Math.round(cogs * rng.float(0.08, 0.14)), ppe0 = Math.round(revenue * rng.float(0.3, 0.7)), cash0 = rng.int(20, 90);
    const cfOwed = -rng.int(-6, 16), cfStock = -rng.int(-8, 16), cfOwing = rng.int(-6, 12), cfo = net + da + cfOwed + cfStock + cfOwing, capex = -Math.round(da * rng.float(0.8, 1.9)), borrowed = rng.pick([-40, -30, -25, -20, -15, -10, 10, 15, 20, 25, 30]), dividends = -rng.step(0, 30, 5), change = cfo + capex + borrowed + dividends;
    const assets0 = cash0 + owed0 + stock0 + ppe0, equity0 = assets0 - owing0 - debt0, cash1 = cash0 + change, ppe1 = ppe0 - capex - da, owed1 = owed0 - cfOwed, stock1 = stock0 - cfStock, owing1 = owing0 + cfOwing, debt1 = debt0 + borrowed, equity1 = equity0 + net + dividends, assets1 = cash1 + owed1 + stock1 + ppe1;
    if (net < 12 || cash1 < 8 || equity0 < 40 || Math.abs(change) < 3 || !cfOwed || !cfStock || !cfOwing || interest < 3 || dividends === 0) continue;
    return { revenue, cogs, gross, sga, ebitda, da, ebit, interest, pretax, tax, net, cfNet: net, cfDa: da, cfOwed, cfStock, cfOwing, cfo, capex, borrowed, dividends, change, cash0, owed0, stock0, ppe0, assets0, owing0, debt0, equity0, claims0: assets0, cash1, owed1, stock1, ppe1, assets1, owing1, debt1, equity1, claims1: assets1 };
  }
}

const PARTS: readonly Part[] = ['is', 'cf', 'bs'];
/** Every statement has at least this many holes. */
const EACH = 2;
const partOf = (id: string): Part => (/[01]$/.test(id) ? 'bs' : LINES.find((l) => l.id === id)!.part);

/** How much there is to find out: later finds count for more, and so do rules that join two statements. */
function worth(missing: readonly string[]): number {
  const finds = solve(missing), parts = PARTS.map((p) => missing.filter((id) => partOf(id) === p).length);
  const across = finds.filter((f) => new Set(f.rule.terms.map(([id]) => partOf(id))).size > 1).length;
  return finds.reduce((a, f) => a + Math.min(f.turn, 5), 0) + across * 0.7 - Math.max(0, Math.max(...parts) - 4) * 2;
}

export function makeFill(seed: number): Fill {
  const rng = new Rng(seed), cells = statements(rng.fork('numbers')), ids = Object.keys(cells);
  let best: string[] = [], most = -Infinity;
  for (let turn = 0; turn < 8; turn++) {
    const at = rng.fork(`holes${turn}`);
    let missing: string[] = [];
    // One hole at a time: of a few that can still be solved, the one that makes the best puzzle. The last ones go where there are too few.
    while (missing.length < HOLES) {
      const thin = PARTS.filter((p) => missing.filter((id) => partOf(id) === p).length < EACH), owed = thin.reduce((a, p) => a + EACH - missing.filter((id) => partOf(id) === p).length, 0);
      const from = ids.filter((id) => !missing.includes(id) && (owed < HOLES - missing.length || thin.includes(partOf(id))));
      const next = at.some(from, 14).filter((id) => solve([...missing, id]).length === missing.length + 1).map((id) => ({ id, w: worth([...missing, id]) })).sort((a, b) => b.w - a.w);
      if (!next.length) break;
      missing = [...missing, next[Math.min(next.length - 1, at.int(0, 1))].id];
    }
    const w = missing.length === HOLES ? worth(missing) : -Infinity;
    if (w > most) { most = w; best = missing; }
  }
  return { seed, name: companyName(rng.fork('name')), cells, missing: ids.filter((id) => best.includes(id)) };
}

/** "Receivables, this year", as a sentence would call it. */
export function nameOf(id: string): string {
  const year = /[01]$/.exec(id)?.[0], line = LINES.find((l) => l.id === (year ? id.slice(0, -1) : id) && (year ? l.part === 'bs' : l.part !== 'bs'))!;
  return year ? `${line.label}, ${year === '1' ? 'this year' : 'last year'}` : line.part === 'cf' && ['cfNet', 'cfDa', 'cfOwed', 'cfStock', 'cfOwing'].includes(id) ? `${line.label} in the cash flow statement` : line.label;
}

const n = (x: number): string => (x < 0 ? `-${plain(-x, 0)}` : plain(x, 0));
/** The sum that gives one missing number, solved for it: "812 - 455 = 357". Empty when it is only copied from somewhere else. */
export function sumFor(f: Find, c: Cells): string {
  const [total, ...parts] = f.rule.terms;
  if (parts.length === 1 && !f.rule.quarter) return '';
  if (f.rule.quarter) return f.id === total[0] ? `${n(c[parts[0][0]])} / 4 = ${n(c[f.id])}` : `${n(c[total[0]])} * 4 = ${n(c[f.id])}`;
  const own = parts.find(([id]) => id === f.id)?.[1] ?? 0;
  // For the total: the parts as they are. For a part: the total less the other parts, turned round when the part is taken away.
  const rest = own ? [[total[0], own], ...parts.filter(([id]) => id !== f.id).map(([id, s]) => [id, -s * own])] as [string, number][] : parts.map(([id, s]) => [id, s] as [string, number]);
  // Numbers that are added come first, so that no sum starts with a minus sign unless it has to.
  const signed = rest.map(([id, s]) => s * c[id]).filter((x, _, all) => x !== 0 || all.length === 1).sort((a, b) => Number(b > 0) - Number(a > 0));
  return `${signed.map((x, i) => (i ? `${x < 0 ? '-' : '+'} ${plain(Math.abs(x), 0)}` : n(x))).join(' ')} = ${n(c[f.id])}`;
}

/** The next number that can be found with what is there already, and the rule that gives it. */
export function hintFor(f: Fill, typed: Readonly<Record<string, boolean>>): { id: string; say: Rich } | null {
  const next = solve(f.missing.filter((id) => !typed[id]))[0];
  return next ? { id: next.id, say: `**${nameOf(next.id)}.** ${next.rule.say}` } : null;
}

/** The share that was right the first time, less a little for each hint. */
export const scoreFill = (right: number, hints: number): number => Math.max(0.1, right / HOLES - 0.05 * hints);
