/** A made-up company's year in whole millions: last year's balance sheet, then an income statement, a cash flow statement and a balance sheet that all follow from it. */
import type { Block } from '~/core/exercise';
import type { Rng } from '~/core/rng';
import { LINES, lineInfo, type Part } from '~/finance/accounts';
import { totalBs, totalCf, totalIs } from '~/finance/statements';
import type { BalanceSheet, Year } from '~/finance/types';
import { draw, whole } from './_kit';

export interface TiedYear { before: BalanceSheet; year: Year }

/** Everything that happened in the year, in millions. Plus is up, except where the name says what it is. */
export interface Happened {
  revenue: number; cogs: number; sga: number; depreciation: number; interest: number; tax: number;
  receivables: number; inventory: number; payables: number; accrued: number;
  capex: number; borrowed: number; repaid: number; dividends: number; buybacks: number;
  /** Equipment sold: what the books said and what the buyer paid. */
  soldBook: number; soldFor: number;
}

/** Puts a year's events through all three statements. */
export function closeYear(before: BalanceSheet, h: Happened): Year {
  const gain = h.soldFor - h.soldBook;
  const is = totalIs({ revenue: h.revenue, cogs: h.cogs, sga: h.sga, depreciation: h.depreciation, interestExpense: h.interest, otherIncome: gain, taxCurrent: h.tax });
  const cf = totalCf({
    netIncome: is.netIncome, da: h.depreciation, gains: -gain, receivables: -h.receivables, inventory: -h.inventory, payables: h.payables, accrued: h.accrued,
    capex: -h.capex, saleProceeds: h.soldFor, debtIssued: h.borrowed, debtRepaid: -h.repaid, buybacks: -h.buybacks, dividends: -h.dividends,
  });
  const bs = totalBs({
    ...before, cash: before.cash + cf.change, receivables: before.receivables + h.receivables, inventory: before.inventory + h.inventory, ppe: before.ppe + h.capex - h.depreciation - h.soldBook,
    payables: before.payables + h.payables, accrued: before.accrued + h.accrued, debt: before.debt + h.borrowed - h.repaid, commonStock: before.commonStock - h.buybacks, retained: before.retained + is.netIncome - h.dividends,
  });
  return { label: 'This year', is, cf, bs };
}

export interface YearOptions {
  /** Changes to what an ordinary year looks like, such as a jump in receivables. */
  with?: (h: Happened, rng: Rng) => Partial<Happened>;
  /** Also carry accrued expenses. */
  accrued?: boolean;
  ok?: (y: TiedYear, h: Happened) => boolean;
}

/** An ordinary year with whole numbers, a 25% tax rate, and nothing below zero that should not be. */
export function tiedYear(rng: Rng, o: YearOptions = {}): TiedYear & { happened: Happened } {
  return draw(rng, (r) => {
    const revenue = r.step(300, 900, 50), debt = r.step(80, 300, 20), interest = debt * r.pick([0.05, 0.1]);
    const before = totalBs({
      cash: r.step(20, 80, 5), receivables: r.step(30, 90, 5), inventory: r.step(30, 90, 5), ppe: r.step(150, 400, 10),
      payables: r.step(20, 60, 5), accrued: o.accrued ? r.step(10, 30, 5) : 0, debt, commonStock: r.step(50, 150, 10),
    });
    const retained = before.assets - before.claims;
    const usual: Happened = {
      revenue, cogs: revenue * r.pick([0.5, 0.6]), sga: revenue * r.pick([0.2, 0.24]), depreciation: r.step(12, 40, 2), interest, tax: 0,
      receivables: r.step(4, 20, 1), inventory: r.step(3, 18, 1), payables: r.step(2, 14, 1), accrued: o.accrued ? r.step(1, 8, 1) : 0,
      capex: r.step(20, 60, 1), borrowed: 0, repaid: r.step(5, 30, 5), dividends: r.step(4, 20, 1), buybacks: 0, soldBook: 0, soldFor: 0,
    };
    const h = { ...usual, ...o.with?.(usual, r) };
    const preTax = h.revenue - h.cogs - h.sga - h.depreciation - h.interest + h.soldFor - h.soldBook, happened = { ...h, tax: preTax * 0.25 }, opening = totalBs({ ...before, retained });
    return { before: opening, year: closeYear(opening, happened), happened };
  }, (y) => {
    const { is, bs } = y.year;
    return whole(is.netIncome, is.cogs, is.sga, is.interestExpense, bs.cash) && is.netIncome > 10 && y.before.retained > 30 && [bs.cash, bs.receivables, bs.inventory, bs.payables, bs.debt, bs.retained].every((x) => x > 4) && (o.ok?.(y, y.happened) ?? true);
  }, 4000);
}

const RENAME: Record<string, string> = { 'is.taxCurrent': 'Taxes', 'bs.commonStock': 'Common stock', 'is.otherIncome': 'Gain on sale of equipment', 'cf.gains': 'Gain on sale of equipment', 'cf.payables': 'Change in payables', 'cf.receivables': 'Change in receivables', 'cf.inventory': 'Change in inventory', 'cf.accrued': 'Change in accrued expenses' };
/** The name of a line as these drills print it. */
export const nameOf = (id: string): string => RENAME[id] ?? lineInfo(id).name;

type Statement = Year['is'] | Year['bs'] | Year['cf'];
const read = (s: Statement, field: string): number => (s as unknown as Record<string, number | undefined>)[field] ?? 0;
/** Totals that would only repeat the line above them here. */
const SKIP = new Set(['is.toCommon', 'bs.equity', 'bs.liabilities']);

/** A statement as a table. Lines that are zero in every column are left out. */
export function statement(part: Part, columns: [head: string, values: Statement][], title: string, o: { hide?: string[]; note?: string } = {}): Block {
  const shown = LINES.filter((l) => l.part === part && !SKIP.has(l.id) && !o.hide?.includes(l.id) && columns.some(([, s]) => read(s, l.field)));
  const rows = shown.map((l) => [nameOf(l.id), ...columns.map(([, s]) => read(s, l.field))]);
  return { type: 'table', title, head: ['$ in millions', ...columns.map(([h]) => h)], rows, decimals: 0, totals: shown.flatMap((l, i) => (l.total ? [i] : [])), note: o.note };
}
