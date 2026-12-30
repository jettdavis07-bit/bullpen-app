/**
 * The shapes every finance engine shares. Money is in millions of dollars, shares in millions, rates and margins as fractions.
 * Costs, liabilities and share counts are stored as positive numbers. In the cash flow statement, plus is cash in and minus is cash out.
 */

export interface IncomeStatement {
  revenue: number;
  cogs: number; //              without depreciation
  grossProfit: number; //       revenue - cogs
  sga: number;
  rd: number;
  stockComp: number; //         shown on its own line so it can be followed
  ebitda: number; //            grossProfit - sga - rd - stockComp: stock pay is a real cost here
  depreciation: number;
  amortization: number;
  writeDowns: number; //        impairments of goodwill, PP&E, inventory: positive when there is a charge
  ebit: number; //              ebitda - depreciation - amortization - writeDowns
  interestExpense: number;
  interestIncome: number;
  otherIncome: number; //       gains on sales, equity-method income; negative for a loss
  preTax: number;
  taxCurrent: number; //        what is owed to the tax office for this year
  taxDeferred: number; //       book tax less current tax
  netIncome: number; //         for everyone, before noncontrolling interest
  toNci: number;
  toCommon: number; //          netIncome - toNci - preferred dividends
}

export interface BalanceSheet {
  cash: number;
  receivables: number;
  inventory: number;
  prepaid: number;
  ppe: number; //               net of accumulated depreciation
  rouAsset: number;
  intangibles: number; //       net of amortization
  goodwill: number;
  investments: number; //       stakes in companies that are not consolidated
  dta: number;
  assets: number;
  payables: number;
  accrued: number;
  deferredRevenue: number;
  taxesPayable: number;
  revolver: number;
  debt: number;
  leases: number;
  dtl: number;
  liabilities: number;
  preferred: number;
  commonStock: number; //       par and additional paid-in capital, net of treasury stock
  retained: number;
  nci: number;
  equity: number; //            preferred + commonStock + retained + nci
  claims: number; //            liabilities + equity; has to match assets
}

export interface CashFlow {
  netIncome: number;
  da: number;
  stockComp: number;
  writeDowns: number;
  deferredTax: number;
  gains: number; //             minus the gain, since the cash shows up in investing
  receivables: number; //       minus the increase
  inventory: number;
  prepaid: number;
  payables: number; //          plus the increase
  accrued: number;
  deferredRevenue: number;
  taxesPayable: number;
  cfo: number;
  capex: number; //             negative
  acquisitions: number; //      negative
  saleProceeds: number;
  cfi: number;
  debtIssued: number;
  debtRepaid: number; //        negative
  stockIssued: number;
  buybacks: number; //          negative
  dividends: number; //         negative
  cff: number;
  change: number;
}

export interface Year { label: string; is: IncomeStatement; bs: BalanceSheet; cf: CashFlow }

export type Industry = 'industrial' | 'consumer' | 'healthcare' | 'software' | 'services' | 'distribution' | 'restaurants' | 'media' | 'upstream' | 'midstream' | 'oilfield';

/** What drives a forecast. One value per projected year; the last one carries on if a list runs short. */
export interface Drivers {
  growth: number[];
  grossMargin: number[];
  sgaPct: number[];
  rdPct: number[];
  stockCompPct: number[];
  capexPct: number[];
  /** Depreciation as a share of revenue. */
  depPct: number[];
  amortization: number[];
  dso: number;
  dio: number;
  dpo: number;
  prepaidPct: number;
  accruedPct: number;
  deferredRevenuePct: number;
  taxRate: number;
  /** Yearly, on the opening balance unless a model says average. */
  interestRate: number;
  cashRate: number;
  minCash: number;
  dividendPct: number;
}

export interface Capital {
  sharePrice: number | null; // null for a private company
  basicShares: number;
  options: { count: number; strike: number }[];
  rsus: number;
  convertibles: { principal: number; conversionPrice: number; coupon: number }[];
  debt: { name: string; amount: number; rate: number }[];
  cash: number;
  preferred: number;
  nci: number;
  investments: number;
}

export interface Company {
  id: string;
  name: string;
  ticker: string | null;
  industry: Industry;
  /** One plain sentence: what it sells and to whom. */
  what: string;
  city: string;
  founded: number;
  employees: number;
  fiscalYearEnd: string; // "December"
  history: Year[]; //       oldest first, three years or more
  drivers: Drivers;
  capital: Capital;
  beta: number;
  seed: number;
}
