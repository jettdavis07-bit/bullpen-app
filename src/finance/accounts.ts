/**
 * The chart of accounts: every line of the three statements in reading order, with its name and the total it adds into.
 * Lines that are not totals can be posted to, except those on the cash flow statement, which are worked out from the postings.
 */
import type { BalanceSheet, CashFlow, IncomeStatement } from './types';

export type Part = 'is' | 'cf' | 'bs';
export type IsField = keyof IncomeStatement;
export type CfField = keyof CashFlow;
export type BsField = keyof BalanceSheet;
/** The statement, a dot, and the field in `types.ts`: "is.revenue", "cf.da", "bs.ppe". */
export type Line = string;

export interface LineInfo {
  id: Line;
  part: Part;
  field: string;
  /** As it is printed on the statement: "Accounts receivable". */
  name: string;
  /** As it reads inside a sentence: "receivables". */
  word: string;
  /** "Write-downs are", not "write-downs is". */
  plural: boolean;
  /** Added up from other lines, so nothing is ever posted to it. */
  total: boolean;
  /** The total this line goes into. The last total of a statement goes nowhere. */
  into: Line | null;
  /** -1 for costs, which are stored as positive numbers and come off profit. */
  sign: 1 | -1;
}

/** Name on the page, name in a sentence, where it goes and which way, and whether it is a total or a plural. */
type Def<F extends string> = [name: string, word: string, into: `${'+' | '-'}${F}` | '', kind?: 'total' | 'many' | 'total many'];

const IS: Record<IsField, Def<IsField>> = {
  revenue: ['Revenue', 'revenue', '+grossProfit'],
  cogs: ['Cost of goods sold', 'cost of goods sold', '-grossProfit'],
  grossProfit: ['Gross profit', 'gross profit', '+ebitda', 'total'],
  sga: ['SG&A', 'SG&A', '-ebitda'],
  rd: ['R&D', 'R&D', '-ebitda'],
  stockComp: ['Stock-based compensation', 'stock-based compensation', '-ebitda'],
  ebitda: ['EBITDA', 'EBITDA', '+ebit', 'total'],
  depreciation: ['Depreciation', 'depreciation', '-ebit'],
  amortization: ['Amortization', 'amortization', '-ebit'],
  writeDowns: ['Write-downs', 'write-downs', '-ebit', 'many'],
  ebit: ['EBIT', 'EBIT', '+preTax', 'total'],
  interestExpense: ['Interest expense', 'interest expense', '-preTax'],
  interestIncome: ['Interest income', 'interest income', '+preTax'],
  otherIncome: ['Gains, losses and other income', 'other income', '+preTax'],
  preTax: ['Pre-tax income', 'pre-tax income', '+netIncome', 'total'],
  taxCurrent: ['Taxes (current)', 'current tax', '-netIncome'],
  taxDeferred: ['Taxes (deferred)', 'deferred tax', '-netIncome'],
  netIncome: ['Net income', 'net income', '+toCommon', 'total'],
  toNci: ['Net income to noncontrolling interest', 'the outside owners’ share', '-toCommon'],
  toCommon: ['Net income to common shareholders', 'net income to common shareholders', '', 'total'],
};

const CF: Record<CfField, Def<CfField>> = {
  netIncome: ['Net income', 'net income', '+cfo'],
  da: ['Depreciation and amortization', 'D&A', '+cfo'],
  stockComp: ['Stock-based compensation', 'stock-based compensation', '+cfo'],
  writeDowns: ['Write-downs', 'write-downs', '+cfo', 'many'],
  deferredTax: ['Deferred tax', 'deferred tax', '+cfo'],
  gains: ['Gains and other non-cash items', 'gains and other non-cash items', '+cfo', 'many'],
  receivables: ['Accounts receivable', 'receivables', '+cfo', 'many'],
  inventory: ['Inventory', 'inventory', '+cfo'],
  prepaid: ['Prepaid expenses', 'prepaid expenses', '+cfo', 'many'],
  payables: ['Accounts payable', 'payables', '+cfo', 'many'],
  accrued: ['Accrued expenses', 'accrued expenses', '+cfo', 'many'],
  deferredRevenue: ['Deferred revenue', 'deferred revenue', '+cfo'],
  taxesPayable: ['Taxes payable', 'taxes payable', '+cfo', 'many'],
  cfo: ['Cash from operations', 'cash from operations', '+change', 'total'],
  capex: ['Capital expenditures', 'capital expenditures', '+cfi', 'many'],
  acquisitions: ['Acquisitions and investments', 'acquisitions and investments', '+cfi', 'many'],
  saleProceeds: ['Proceeds from selling assets', 'proceeds from selling assets', '+cfi', 'many'],
  cfi: ['Cash from investing', 'cash from investing', '+change', 'total'],
  debtIssued: ['Debt issued', 'debt issued', '+cff'],
  debtRepaid: ['Debt repaid', 'debt repaid', '+cff'],
  stockIssued: ['Stock issued', 'stock issued', '+cff'],
  buybacks: ['Share buybacks', 'share buybacks', '+cff', 'many'],
  dividends: ['Dividends paid', 'dividends paid', '+cff', 'many'],
  cff: ['Cash from financing', 'cash from financing', '+change', 'total'],
  change: ['Change in cash', 'the change in cash', '', 'total'],
};

const BS: Record<BsField, Def<BsField>> = {
  cash: ['Cash', 'cash', '+assets'],
  receivables: ['Accounts receivable', 'receivables', '+assets', 'many'],
  inventory: ['Inventory', 'inventory', '+assets'],
  prepaid: ['Prepaid expenses', 'prepaid expenses', '+assets', 'many'],
  ppe: ['PP&E', 'PP&E', '+assets'],
  rouAsset: ['Right-of-use assets', 'the right-of-use asset', '+assets'],
  intangibles: ['Intangible assets', 'intangible assets', '+assets', 'many'],
  goodwill: ['Goodwill', 'goodwill', '+assets'],
  investments: ['Investments in other companies', 'investments', '+assets', 'many'],
  dta: ['Deferred tax asset', 'the deferred tax asset', '+assets'],
  assets: ['Total assets', 'total assets', '', 'total many'],
  payables: ['Accounts payable', 'payables', '+liabilities', 'many'],
  accrued: ['Accrued expenses', 'accrued expenses', '+liabilities', 'many'],
  deferredRevenue: ['Deferred revenue', 'deferred revenue', '+liabilities'],
  taxesPayable: ['Taxes payable', 'taxes payable', '+liabilities', 'many'],
  revolver: ['Revolver', 'the revolver', '+liabilities'],
  debt: ['Debt', 'debt', '+liabilities'],
  leases: ['Lease liabilities', 'the lease liability', '+liabilities'],
  dtl: ['Deferred tax liability', 'the deferred tax liability', '+liabilities'],
  liabilities: ['Total liabilities', 'total liabilities', '+claims', 'total many'],
  preferred: ['Preferred stock', 'preferred stock', '+equity'],
  commonStock: ['Common stock and paid-in capital', 'common stock', '+equity'],
  retained: ['Retained earnings', 'retained earnings', '+equity', 'many'],
  nci: ['Noncontrolling interest', 'noncontrolling interest', '+equity'],
  equity: ['Total equity', 'total equity', '+claims', 'total'],
  claims: ['Liabilities and equity', 'liabilities and equity', '', 'total many'],
};

const read = <F extends string>(part: Part, defs: Record<F, Def<F>>): LineInfo[] =>
  (Object.entries(defs) as [F, Def<F>][]).map(([field, [name, word, into, kind = '']]) => ({
    id: `${part}.${field}`, part, field, name, word,
    plural: kind.includes('many'), total: kind.includes('total'),
    into: into ? `${part}.${into.slice(1)}` : null, sign: into.startsWith('-') ? -1 : 1,
  }));

/** Every line of the three statements, from revenue to total claims, in the order they are read. */
export const LINES: readonly LineInfo[] = [...read('is', IS), ...read('cf', CF), ...read('bs', BS)];

const byId = new Map(LINES.map((l) => [l.id, l]));
export function lineInfo(id: Line): LineInfo {
  const l = byId.get(id);
  if (!l) throw new Error(`There is no line called "${id}"`);
  return l;
}
export const isLine = (id: string): boolean => byId.has(id);

const parts = new Map(LINES.filter((l) => l.total).map((t) => [t.id, LINES.filter((l) => l.into === t.id)]));
/** The lines a total is made of, in order. */
export const partsOf = (total: Line): readonly LineInfo[] => parts.get(total) ?? [];

/** Fills in every total of one statement from the lines above it. Lines left out count as zero. */
export function addUp(part: Part, given: (l: LineInfo) => number): Map<string, number> {
  const out = new Map<string, number>();
  for (const l of LINES) if (l.part === part) out.set(l.field, l.total ? partsOf(l.id).reduce((a, x) => a + x.sign * out.get(x.field)!, 0) : given(l));
  return out;
}

// ------------------------------------------------------------------------------------------------ accounts

type IsTotal = 'grossProfit' | 'ebitda' | 'ebit' | 'preTax' | 'netIncome' | 'toNci' | 'toCommon';
type BsTotal = 'assets' | 'liabilities' | 'equity' | 'claims';
/** What can be debited or credited. The outside owners' share of profit is split off when the books are closed, so it is not one of these. */
export type AccountId = Exclude<IsField, IsTotal> | Exclude<BsField, BsTotal>;

export interface Account {
  id: AccountId;
  line: Line;
  name: string;
  /** The side that makes it bigger. */
  side: 'debit' | 'credit';
  /** Where a change in it lands on the cash flow statement unless a posting says otherwise. Working capital and deferred tax have an obvious home; the rest have to say. */
  cash?: CfField;
}

const HOME: Partial<Record<AccountId, CfField>> = {
  receivables: 'receivables', inventory: 'inventory', prepaid: 'prepaid', payables: 'payables', accrued: 'accrued',
  deferredRevenue: 'deferredRevenue', taxesPayable: 'taxesPayable', dta: 'deferredTax', dtl: 'deferredTax',
};

export const ACCOUNTS: readonly Account[] = LINES.filter((l) => l.part !== 'cf' && !l.total && l.field !== 'toNci').map((l) => {
  const id = l.field as AccountId;
  const debit = l.part === 'bs' ? l.into === 'bs.assets' : l.sign < 0;
  return { id, line: l.id, name: l.name, side: debit ? 'debit' : 'credit', cash: HOME[id] };
});
const accountById = new Map<string, Account>(ACCOUNTS.map((a) => [a.id, a]));
export function account(id: AccountId): Account {
  const a = accountById.get(id);
  if (!a) throw new Error(`There is no account called "${id}"`);
  return a;
}
