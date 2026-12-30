/**
 * Roll-forwards: what a balance opened the year at, what moved it, and where it closed. Whatever the moves do not explain is the gap.
 * `audit` in `statements.ts` checks totals, the balance and cash. This looks at the accounts underneath, which can be wrong while those tie.
 */
import { clamp } from '~/core/num';
import type { Year } from './types';

export type RollId = 'cash' | 'receivables' | 'inventory' | 'ppe' | 'intangibles' | 'goodwill' | 'debt' | 'leases' | 'deferredTax' | 'stock' | 'retained' | 'nci';

export interface Roll {
  id: RollId;
  /** "PP&E" */
  name: string;
  open: number;
  /** Lines of zero are left out. */
  moves: { label: string; amount: number }[];
  close: number;
  /** What is left over: the close less the open and every move. Zero when the statements explain it. */
  gap: number;
}

type Move = [label: string, amount: number];
interface Def { name: string; open(y: Year): number; moves(prev: Year, y: Year): Move[] }

/** Bills and customer deposits that came with a purchase, or left with a sale when it is below zero: what they moved by beyond the cash flow statement. */
const owed = (p: Year, y: Year): number => (['payables', 'accrued', 'deferredRevenue'] as const).reduce((a, k) => a + y.bs[k] - p.bs[k] - y.cf[k], 0);
/** What was paid for other companies, and the book value of what was sold or written off, each with the bills that went along: the most an account can have moved for those reasons. */
const paid = (p: Year, y: Year): number => (y.cf.acquisitions < 0 ? -y.cf.acquisitions + Math.max(0, owed(p, y)) : 0);
const gone = (p: Year, y: Year): number => y.is.writeDowns + y.cf.saleProceeds + y.cf.gains + (y.cf.saleProceeds > 0 ? Math.max(0, -owed(p, y)) : 0);

/** Adds the part of an unexplained move that a purchase, a sale or a write-down in the same year can account for. */
function withDeals(prev: Year, y: Year, of: (y: Year) => number, moves: Move[]): Move[] {
  const rest = of(y) - of(prev) - moves.reduce((a, m) => a + m[1], 0);
  return [...moves, ['Came with companies it bought', clamp(rest, 0, paid(prev, y))], ['Sold or written down', clamp(rest, -gone(prev, y), 0)]];
}

const DEFS: Record<RollId, Def> = {
  cash: { name: 'Cash', open: (y) => y.bs.cash, moves: (_, y) => [['Cash from operations', y.cf.cfo], ['Cash from investing', y.cf.cfi], ['Cash from financing', y.cf.cff]] },
  receivables: { name: 'Receivables', open: (y) => y.bs.receivables, moves: (p, y) => withDeals(p, y, (x) => x.bs.receivables, [['Sales not collected yet', -y.cf.receivables]]) },
  inventory: { name: 'Inventory', open: (y) => y.bs.inventory, moves: (p, y) => withDeals(p, y, (x) => x.bs.inventory, [['Bought or made and not sold yet', -y.cf.inventory]]) },
  ppe: { name: 'PP&E', open: (y) => y.bs.ppe, moves: (p, y) => withDeals(p, y, (x) => x.bs.ppe, [['Capital spending', -y.cf.capex], ['Depreciation', -y.is.depreciation]]) },
  intangibles: { name: 'Intangible assets', open: (y) => y.bs.intangibles, moves: (p, y) => withDeals(p, y, (x) => x.bs.intangibles, [['Amortization', -y.is.amortization]]) },
  goodwill: { name: 'Goodwill', open: (y) => y.bs.goodwill, moves: (p, y) => withDeals(p, y, (x) => x.bs.goodwill, []) },
  debt: { name: 'Debt', open: (y) => y.bs.debt + y.bs.revolver, moves: (_, y) => [['Borrowed', y.cf.debtIssued], ['Repaid', y.cf.debtRepaid]] },
  // A lease puts the same amount on both sides and moves no cash, so the two have to move together.
  leases: { name: 'Leases', open: (y) => y.bs.leases, moves: (p, y) => [['Leases signed, less what has run off', y.bs.rouAsset - p.bs.rouAsset]] },
  deferredTax: { name: 'Deferred tax, net', open: (y) => y.bs.dtl - y.bs.dta, moves: (_, y) => [['Tax put off to later years', y.is.taxDeferred]] },
  stock: { name: 'Common stock and paid-in capital', open: (y) => y.bs.commonStock, moves: (_, y) => [['Stock-based compensation', y.is.stockComp], ['Stock issued', y.cf.stockIssued], ['Share buybacks', y.cf.buybacks]] },
  retained: { name: 'Retained earnings', open: (y) => y.bs.retained, moves: (_, y) => [['Net income', y.is.netIncome], ['Outside owners’ share', -y.is.toNci], ['Dividends', y.cf.dividends]] },
  nci: { name: 'Noncontrolling interest', open: (y) => y.bs.nci, moves: (_, y) => [['Outside owners’ share of net income', y.is.toNci]] },
};

export const ROLLS = Object.keys(DEFS) as RollId[];

/** One balance carried through one year. `prev` is the year before. */
export function roll(id: RollId, prev: Year, year: Year): Roll {
  const d = DEFS[id], open = d.open(prev), close = d.open(year), moves = d.moves(prev, year).filter(([, x]) => Math.abs(x) > 1e-9);
  return { id, name: d.name, open, moves: moves.map(([label, amount]) => ({ label, amount })), close, gap: close - open - moves.reduce((a, m) => a + m[1], 0) };
}

/** Things a company cannot have less than none of. Returns the names of any that are below zero. */
export function belowZero(y: Year): string[] {
  const { bs, is } = y;
  const all: [string, number][] = [['Cash', bs.cash], ['Receivables', bs.receivables], ['Inventory', bs.inventory], ['Prepaid expenses', bs.prepaid], ['PP&E', bs.ppe], ['Intangible assets', bs.intangibles], ['Goodwill', bs.goodwill], ['Payables', bs.payables], ['Debt', bs.debt], ['The revolver', bs.revolver], ['Revenue', is.revenue], ['Depreciation', is.depreciation]];
  return all.filter(([, x]) => x < -1e-9).map(([name]) => name);
}
