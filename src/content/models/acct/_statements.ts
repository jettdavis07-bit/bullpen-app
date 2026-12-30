/**
 * Larkspur Pet Food for five years: three statements, a term loan, and a revolver that keeps cash at its minimum. The timed test takes the formulas out of it,
 * and the broken one has mistakes put in. The company builds a second plant in the first two years, so it needs the revolver and then pays it back.
 */
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
export interface Company {
  revenue: number; growth: readonly number[]; grossMargin: readonly number[]; sgaPct: readonly number[]; depPct: number; capexPct: readonly number[];
  dso: number; dio: number; dpo: number; accruedPct: number; tax: number; loanRate: number; lineRate: number; repaid: number; payout: number; minimum: number;
  /** The last year of history. Retained earnings are whatever makes it balance. */
  loan: number; ppe: number; goodwill: number; common: number;
}
export function draw(rng: Rng): Company {
  const revenue = rng.step(400, 900, 50), g = rng.step(0.1, 0.13, 0.01), gross = rng.step(0.37, 0.41, 0.01), sga = rng.step(0.19, 0.21, 0.005), ebitda = revenue * (gross - sga);
  return {
    revenue, growth: [g, g, g - 0.02, 0.06, 0.05], grossMargin: [gross, gross, gross + 0.005, gross + 0.01, gross + 0.01], sgaPct: [sga, sga, sga - 0.005, sga - 0.005, sga - 0.01],
    depPct: rng.step(0.035, 0.045, 0.005), capexPct: [rng.step(0.16, 0.19, 0.01), rng.step(0.13, 0.15, 0.01), 0.05, 0.045, 0.045],
    dso: rng.int(34, 44), dio: rng.int(48, 62), dpo: rng.int(36, 46), accruedPct: rng.step(0.03, 0.04, 0.005), tax: 0.25, loanRate: rng.step(0.065, 0.085, 0.005), lineRate: rng.step(0.06, 0.075, 0.005),
    repaid: Math.round((ebitda * 0.12) / 2) * 2, payout: rng.pick([0.1, 0.15, 0.2]), minimum: Math.round((revenue * 0.03) / 5) * 5,
    loan: Math.round((ebitda * rng.step(1.8, 2.4, 0.2)) / 10) * 10, ppe: Math.round((revenue * 0.5) / 5) * 5, goodwill: rng.step(60, 110, 10), common: rng.step(40, 80, 10),
  };
}
const tenth = (x: number): number => Math.round(x * 10) / 10;
/** 2026, typed to one decimal as it would come out of the company's accounts. */
export function lastYear(c: Company) {
  const cogs = tenth(c.revenue * (1 - c.grossMargin[0] + 0.004)), sga = tenth(c.revenue * (c.sgaPct[0] + 0.003)), dep = tenth(c.revenue * c.depPct), interest = tenth((c.loan + c.repaid) * c.loanRate);
  const pretax = c.revenue - cogs - sga - dep - interest, cash = c.minimum + tenth(c.revenue * 0.01), receivables = tenth((c.revenue * c.dso) / 365), inventory = tenth((cogs * c.dio) / 365), payables = tenth((cogs * c.dpo) / 365), accrued = tenth(c.revenue * c.accruedPct);
  return { cogs, sga, dep, interest, taxes: tenth(pretax * c.tax), cash, receivables, inventory, payables, accrued, retained: tenth(cash + receivables + inventory + c.ppe + c.goodwill - payables - accrued - c.loan - c.common) };
}

export function build(c: Company): Written {
  const was = lastYear(c);
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [
      sheet('Inputs', [
        section('Year by year'),
        row('growth', 'Revenue growth', c.growth, 'percent'),
        row('gross_margin', 'Gross margin', c.grossMargin, 'percent'),
        row('sga_pct', 'SG&A, share of revenue', c.sgaPct, 'percent'),
        row('capex_pct', 'Capital spending, share of revenue', c.capexPct, 'percent'),
        section('The same in every year'),
        cell('dep_pct', 'Depreciation, share of revenue', c.depPct, 'percent'),
        cell('dso', 'Days of sales in receivables', c.dso, 'days'),
        cell('dio', 'Days of cost of goods in inventory', c.dio, 'days'),
        cell('dpo', 'Days of cost of goods in payables', c.dpo, 'days'),
        cell('accrued_pct', 'Accrued expenses, share of revenue', c.accruedPct, 'percent'),
        cell('tax', 'Tax rate', c.tax, 'percent'),
        cell('payout', 'Dividends, share of net income', c.payout, 'percent'),
        cell('repaid', 'Term loan repaid each year', c.repaid),
        cell('loan_rate', 'Interest rate on the term loan', c.loanRate, 'percent'),
        cell('line_rate', 'Interest rate on the revolver', c.lineRate, 'percent'),
        cell('minimum', 'Cash the company keeps', c.minimum),
      ], { title: 'Larkspur Pet Food: inputs' }),
      sheet('Model', [
        section('Income statement'),
        row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: [c.revenue] }),
        row('cogs', 'Cost of goods sold', '=revenue*(1-gross_margin)', { past: [was.cogs] }),
        row('gross_profit', 'Gross profit', '=revenue-cogs', 'total'),
        row('sga', 'SG&A', '=revenue*sga_pct', { past: [was.sga] }),
        row('ebitda', 'EBITDA', '=gross_profit-sga', 'total'),
        row('dep', 'Depreciation', '=revenue*dep_pct', { past: [was.dep] }),
        row('ebit', 'EBIT', '=ebitda-dep', 'total'),
        row('interest', 'Interest, on opening balances', '=prev(loan)*loan_rate+prev(revolver)*line_rate', { past: [was.interest] }),
        row('pretax', 'Income before tax', '=ebit-interest', 'total'),
        row('taxes', 'Taxes', '=MAX(0,pretax)*tax', { past: [was.taxes] }),
        row('net_income', 'Net income', '=pretax-taxes', 'total'),
        section('Cash flow statement'),
        row('cf_income', 'Net income', '=net_income', { only: 'ahead' }),
        row('cf_dep', 'Depreciation, added back', '=dep', { only: 'ahead' }),
        row('cf_receivables', 'Less increase in receivables', '=prev(receivables)-receivables', { only: 'ahead' }),
        row('cf_inventory', 'Less increase in inventory', '=prev(inventory)-inventory', { only: 'ahead' }),
        row('cf_payables', 'Plus increase in payables', '=payables-prev(payables)', { only: 'ahead' }),
        row('cf_accrued', 'Plus increase in accrued expenses', '=accrued-prev(accrued)', { only: 'ahead' }),
        row('cfo', 'Cash from operations', '=SUM(cf_income:cf_accrued)', { only: 'ahead', style: 'total' }),
        row('cf_capex', 'Capital spending', '=-revenue*capex_pct', { only: 'ahead' }),
        row('cf_loan', 'Term loan repaid', '=-MIN(repaid,prev(loan))', { only: 'ahead' }),
        row('cf_dividends', 'Dividends', '=-MAX(0,net_income)*payout', { only: 'ahead' }),
        row('before', 'Cash flow before the revolver', '=SUM(cfo:cf_dividends)', { only: 'ahead', style: 'total' }),
        row('cf_line', 'Revolver drawn, a minus when repaid', '=MAX(minimum-prev(cash)-before,-prev(revolver))', { only: 'ahead' }),
        row('change', 'Change in cash', '=before+cf_line', { only: 'ahead', style: 'total' }),
        section('Balance sheet'),
        row('cash', 'Cash', '=prev(cash)+change', { past: [was.cash] }),
        row('receivables', 'Accounts receivable', '=revenue*dso/365', { past: [was.receivables] }),
        row('inventory', 'Inventory', '=cogs*dio/365', { past: [was.inventory] }),
        row('ppe', 'Property, plant and equipment, net', '=prev(ppe)-cf_capex-dep', { past: [c.ppe] }),
        row('goodwill', 'Goodwill', '=prev(goodwill)', { past: [c.goodwill] }),
        row('assets', 'Total assets', '=SUM(cash:goodwill)', 'total'),
        row('payables', 'Accounts payable', '=cogs*dpo/365', { past: [was.payables] }),
        row('accrued', 'Accrued expenses', '=revenue*accrued_pct', { past: [was.accrued] }),
        row('revolver', 'Revolver', '=prev(revolver)+cf_line', { past: [0] }),
        row('loan', 'Term loan', '=prev(loan)+cf_loan', { past: [c.loan] }),
        row('common', 'Common stock', '=prev(common)', { past: [c.common] }),
        row('retained', 'Retained earnings', '=prev(retained)+net_income+cf_dividends', { past: [was.retained] }),
        row('claims', 'Total liabilities and equity', '=SUM(payables:retained)', 'total'),
        row('check', 'Check: the two totals, one less the other', '=ROUND(assets-claims,3)', 'check'),
      ], { title: 'Larkspur Pet Food: three statements' }),
    ],
  });
}
/** Everything somebody builds, from the top of the model to the bottom. The check at the end is there from the start. */
export const LINES = [
  'revenue', 'cogs', 'gross_profit', 'sga', 'ebitda', 'dep', 'ebit', 'interest', 'pretax', 'taxes', 'net_income',
  'cf_income', 'cf_dep', 'cf_receivables', 'cf_inventory', 'cf_payables', 'cf_accrued', 'cfo', 'cf_capex', 'cf_loan', 'cf_dividends', 'before', 'cf_line', 'change',
  'cash', 'receivables', 'inventory', 'ppe', 'goodwill', 'assets', 'payables', 'accrued', 'revolver', 'loan', 'common', 'retained', 'claims',
] as const;
