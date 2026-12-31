/** Whole statements: filling in the totals, putting a change through a company's year, and checking that a set ties. */
import { say } from '~/core/fmt';
import { addUp, LINES, partsOf, type LineInfo } from './accounts';
import type { BalanceSheet, CashFlow, IncomeStatement, Year } from './types';
import type { Walk } from './walk';

const fields = (o: object): Record<string, number | undefined> => o as Record<string, number | undefined>;
const fill = <T>(part: 'is' | 'cf' | 'bs', given: object): T => Object.fromEntries(addUp(part, (l) => fields(given)[l.field] ?? 0)) as T;

/**
 * Fills in every subtotal from the lines above it. Preferred dividends have no line of their own,
 * so pass them when there are any and they come off what is left for the common shareholders.
 */
export function totalIs(p: Partial<IncomeStatement>, preferredDividends = 0): IncomeStatement {
  const is = fill<IncomeStatement>('is', p);
  return { ...is, toCommon: is.toCommon - preferredDividends };
}
export const totalBs = (p: Partial<BalanceSheet>): BalanceSheet => fill<BalanceSheet>('bs', p);
export const totalCf = (p: Partial<CashFlow>): CashFlow => fill<CashFlow>('cf', p);

const valueOf = (y: Year, l: LineInfo): number => fields(y[l.part])[l.field] ?? 0;
const preferredDividends = (is: IncomeStatement): number => is.netIncome - is.toNci - is.toCommon;

/** Puts a change into full statements and brings back statements that still tie. The year passed in is left alone. */
export function applyTo(year: Year, w: Pick<Walk, 'moves'>): Year {
  const of = (part: 'is' | 'cf' | 'bs') => Object.fromEntries(LINES.filter((l) => l.part === part).map((l) => [l.field, valueOf(year, l) + (w.moves[l.id] ?? 0)]));
  const is = of('is') as unknown as IncomeStatement;
  return { label: year.label, is: totalIs(is, preferredDividends(is)), bs: totalBs(of('bs')), cf: totalCf(of('cf')) };
}

/** Lines that have to say the same thing in two places. */
const TWINS: [cash: keyof CashFlow, what: string, from: (is: IncomeStatement) => number][] = [
  ['netIncome', 'net income', (is) => is.netIncome],
  ['da', 'depreciation and amortization', (is) => is.depreciation + is.amortization],
  ['stockComp', 'stock-based compensation', (is) => is.stockComp],
  ['writeDowns', 'write-downs', (is) => is.writeDowns],
  ['deferredTax', 'deferred tax', (is) => is.taxDeferred],
];

/**
 * Everything wrong with a set of statements, in words; empty when they tie. Gaps smaller than `within` (in millions) are rounding.
 * `prev` is the year before, for the checks that need an opening balance. Leave it null for a first year.
 */
export function audit(prev: Year | null, year: Year, within = 0.001): string[] {
  const out: string[] = [], $ = (x: number) => say(x, 'usdm', Math.abs(x) < 10 ? 3 : 1), off = (a: number, b: number) => Math.abs(a - b) > within;
  const broken = LINES.filter((l) => !Number.isFinite(fields(year[l.part])[l.field]));
  if (broken.length) return broken.map((l) => `${l.name} is missing or is not a number.`);

  const { is, bs, cf } = year;
  for (const t of LINES) {
    if (!t.total || t.id === 'is.toCommon') continue;
    const sum = partsOf(t.id).reduce((a, p) => a + p.sign * valueOf(year, p), 0);
    if (off(sum, valueOf(year, t))) out.push(`${t.name} ${t.plural ? 'are' : 'is'} shown as ${$(valueOf(year, t))}, but the lines that make ${t.plural ? 'them' : 'it'} up come to ${$(sum)}.`);
  }
  if (off(bs.assets, bs.claims)) out.push(`The balance sheet does not balance. Total assets are ${$(bs.assets)} and liabilities and equity are ${$(bs.claims)}, a gap of ${$(Math.abs(bs.assets - bs.claims))}.`);
  for (const [field, what, from] of TWINS) if (off(cf[field], from(is))) out.push(`The cash flow statement has ${$(cf[field])} of ${what}, and the income statement has ${$(from(is))}.`);
  if (!prev) return out;

  const cash = bs.cash - prev.bs.cash;
  if (off(cash, cf.change)) out.push(`Cash on the balance sheet moved by ${$(cash)}, but the cash flow statement ends at ${$(cf.change)}.`);

  // Dividends declared and not yet paid sit in accrued expenses, and payouts to a subsidiary's outside owners come out of their own line.
  const kept = is.netIncome - is.toNci + cf.dividends, moved = bs.retained - prev.bs.retained, gap = moved - kept;
  const unpaid = bs.accrued - prev.bs.accrued - cf.accrued, outside = bs.nci - prev.bs.nci - is.toNci;
  // The accrued line also holds other liabilities that never touch the cash flow statement, such as an earnout,
  // so the unpaid dividend can be any part of that change. Only warn when no such part, with or without the outside owners' payout, explains the gap.
  const explains = (x: number) => (unpaid >= 0 ? x >= -within && x <= unpaid + within : x <= within && x >= unpaid - within);
  if ([0, outside].every((o) => !explains(-(gap + o)))) out.push(`Retained earnings moved by ${$(moved)}, but net income less dividends is ${$(kept)}.`);
  return out;
}
