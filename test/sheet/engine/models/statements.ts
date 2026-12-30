/**
 * Alder Foods: an income statement, a balance sheet and a cash flow statement for five years, with a term loan and a revolver that fills any hole in the cash.
 * The numbers are kept apart from the layout, so that the test can hand the same ones to `forecast` in src/finance and compare every line.
 */
import type { Drivers } from '~/finance/types';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine/write';

export const LAST = {
  is: { revenue: 1200, cogs: 720, sga: 230, rd: 24, stockComp: 12, depreciation: 45, amortization: 5, interestExpense: 28, interestIncome: 1, taxCurrent: 34.25 },
  bs: { cash: 60, receivables: 148, inventory: 118, prepaid: 18, ppe: 420, intangibles: 40, goodwill: 150, payables: 99, accrued: 48, deferredRevenue: 12, revolver: 0, debt: 400, commonStock: 200, retained: 195 },
};
export const DRIVERS: Drivers = {
  growth: [0.1, 0.12, 0.08, 0.06, 0.05], grossMargin: [0.4, 0.405, 0.41, 0.41, 0.415], sgaPct: [0.19, 0.188, 0.185, 0.185, 0.18], rdPct: [0.02, 0.02, 0.02, 0.02, 0.02], stockCompPct: [0.01, 0.01, 0.01, 0.01, 0.01],
  capexPct: [0.17, 0.15, 0.05, 0.045, 0.04], depPct: [0.04, 0.042, 0.043, 0.043, 0.042], amortization: [5, 5, 5, 5, 5],
  dso: 45, dio: 60, dpo: 50, prepaidPct: 0.015, accruedPct: 0.04, deferredRevenuePct: 0.01, taxRate: 0.25, interestRate: 0.07, cashRate: 0.02, minCash: 50, dividendPct: 0.2,
};
export const LINE = { limit: 200, rate: 0.065, repay: [20, 20, 20, 20, 20] };

/** With `average` on, interest runs on the average of the opening and closing balances. That makes a loop, which the book is allowed to settle. */
export function statementsModel({ average = false, last = LAST, drivers: d = DRIVERS, line = LINE } = {}): Written {
  const { is, bs } = last;
  return buildBook({
    years: { past: [2026], ahead: [2027, 2028, 2029, 2030, 2031] },
    iterate: { max: 100, change: 1e-9 },
    sheets: [
      sheet('Inputs', [
        section('The same in every year'),
        cell('tax', 'Tax rate', d.taxRate, { style: 'percent', name: 'tax_rate' }),
        cell('payout', 'Dividends, share of net income', d.dividendPct, 'percent'),
        cell('min_cash', 'Minimum cash', d.minCash),
        cell('loan_rate', 'Interest rate on the term loan', d.interestRate, 'percent'),
        cell('line_rate', 'Interest rate on the revolver', line.rate, 'percent'),
        cell('line_limit', 'Revolver limit', line.limit),
        cell('cash_rate', 'Interest rate on cash', d.cashRate, 'percent'),
        cell('average', 'Interest on average balances (1 is yes, 0 is no)', average ? 1 : 0, 'switch'),
        cell('dso', 'Days of sales in receivables', d.dso, 'days'),
        cell('dio', 'Days of cost of goods in inventory', d.dio, 'days'),
        cell('dpo', 'Days of cost of goods in payables', d.dpo, 'days'),
        cell('prepaid_pct', 'Prepaid expenses, share of revenue', d.prepaidPct, 'percent'),
        cell('accrued_pct', 'Accrued expenses, share of revenue', d.accruedPct, 'percent'),
        cell('deferred_pct', 'Deferred revenue, share of revenue', d.deferredRevenuePct, 'percent'),
        section('Year by year'),
        row('growth', 'Revenue growth', d.growth, 'percent'),
        row('gross_margin', 'Gross margin', d.grossMargin, { style: 'percent', past: '=gross_profit/revenue' }),
        row('sga_pct', 'SG&A, share of revenue', d.sgaPct, { style: 'percent', past: '=sga/revenue' }),
        row('rd_pct', 'Research, share of revenue', d.rdPct, { style: 'percent', past: '=rd/revenue' }),
        row('stock_pct', 'Stock-based pay, share of revenue', d.stockCompPct, { style: 'percent', past: '=stock_comp/revenue' }),
        row('capex_pct', 'Capital spending, share of revenue', d.capexPct, 'percent'),
        row('dep_pct', 'Depreciation, share of revenue', d.depPct, { style: 'percent', past: '=depreciation/revenue' }),
        row('amortization_plan', 'Amortization', d.amortization),
        row('repay', 'Scheduled repayment of the term loan', line.repay),
      ], { title: 'Alder Foods: inputs' }),
      sheet('Model', [
        section('Income statement'),
        row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: [is.revenue] }),
        row('cogs', 'Cost of goods sold', '=revenue*(1-gross_margin)', { past: [is.cogs] }),
        row('gross_profit', 'Gross profit', '=revenue-cogs', 'total'),
        row('sga', 'SG&A', '=revenue*sga_pct', { past: [is.sga] }),
        row('rd', 'Research and development', '=revenue*rd_pct', { past: [is.rd] }),
        row('stock_comp', 'Stock-based pay', '=revenue*stock_pct', { past: [is.stockComp] }),
        row('ebitda', 'EBITDA', '=gross_profit-SUM(sga:stock_comp)', 'total'),
        row('depreciation', 'Depreciation', '=revenue*dep_pct', { past: [is.depreciation] }),
        row('amortization', 'Amortization', '=amortization_plan', { past: [is.amortization] }),
        row('ebit', 'EBIT', '=ebitda-depreciation-amortization', 'total'),
        row('interest_expense', 'Interest expense', '=loan_interest+line_interest', { past: [is.interestExpense] }),
        row('interest_income', 'Interest income', '=cash_interest', { past: [is.interestIncome] }),
        row('pretax', 'Income before tax', '=ebit-interest_expense+interest_income', 'total'),
        row('taxes', 'Taxes', '=MAX(0,pretax)*tax', { past: [is.taxCurrent] }),
        row('net_income', 'Net income', '=pretax-taxes', 'total'),

        section('Balance sheet'),
        row('cash', 'Cash', '=prev(cash)+change', { past: [bs.cash] }),
        row('receivables', 'Accounts receivable', '=revenue*dso/365', { past: [bs.receivables] }),
        row('inventory', 'Inventory', '=cogs*dio/365', { past: [bs.inventory] }),
        row('prepaid', 'Prepaid expenses', '=revenue*prepaid_pct', { past: [bs.prepaid] }),
        row('ppe', 'Property, plant and equipment, net', '=prev(ppe)+capex-depreciation', { past: [bs.ppe] }),
        row('intangibles', 'Intangible assets, net', '=prev(intangibles)-amortization', { past: [bs.intangibles] }),
        row('goodwill', 'Goodwill', '=prev(goodwill)', { past: [bs.goodwill] }),
        row('assets', 'Total assets', '=SUM(cash:goodwill)', 'total'),
        row('payables', 'Accounts payable', '=cogs*dpo/365', { past: [bs.payables] }),
        row('accrued', 'Accrued expenses', '=revenue*accrued_pct', { past: [bs.accrued] }),
        row('deferred', 'Deferred revenue', '=revenue*deferred_pct', { past: [bs.deferredRevenue] }),
        row('revolver', 'Revolver', '=line_end'),
        row('term_loan', 'Term loan', '=loan_end'),
        row('liabilities', 'Total liabilities', '=SUM(payables:term_loan)', 'total'),
        row('common_stock', 'Common stock', '=prev(common_stock)+stock_comp', { past: [bs.commonStock] }),
        row('retained', 'Retained earnings', '=prev(retained)+net_income-dividends', { past: [bs.retained] }),
        row('equity', 'Total equity', '=common_stock+retained', 'total'),
        row('claims', 'Total liabilities and equity', '=liabilities+equity', 'total'),
        row('balance_check', 'Balance check (should be zero)', '=ROUND(assets-claims,3)', 'check'),

        section('Cash flow statement'),
        row('cf_net_income', 'Net income', '=net_income', { only: 'ahead' }),
        row('cf_da', 'Depreciation and amortization', '=depreciation+amortization', { only: 'ahead' }),
        row('cf_stock', 'Stock-based pay', '=stock_comp', { only: 'ahead' }),
        row('cf_receivables', 'Less increase in receivables', '=prev(receivables)-receivables'),
        row('cf_inventory', 'Less increase in inventory', '=prev(inventory)-inventory'),
        row('cf_prepaid', 'Less increase in prepaid expenses', '=prev(prepaid)-prepaid'),
        row('cf_payables', 'Plus increase in payables', '=payables-prev(payables)'),
        row('cf_accrued', 'Plus increase in accrued expenses', '=accrued-prev(accrued)'),
        row('cf_deferred', 'Plus increase in deferred revenue', '=deferred-prev(deferred)'),
        row('cfo', 'Cash from operations', '=SUM(cf_net_income:cf_deferred)', 'total'),
        row('capex', 'Capital spending', '=revenue*capex_pct'),
        row('cfi', 'Cash from investing', '=-capex', 'total'),
        row('cf_line', 'Revolver drawn, less repaid', '=line_draw'),
        row('cf_loan', 'Term loan repaid', '=-loan_repaid'),
        row('dividends', 'Dividends paid', '=MAX(0,net_income)*payout'),
        row('cff', 'Cash from financing', '=cf_line+cf_loan-dividends', 'total'),
        row('change', 'Change in cash', '=cfo+cfi+cff', 'total'),
      ], { title: 'Alder Foods: three statements' }),
      sheet('Debt schedule', [
        section('Revolver'),
        row('open_cash', 'Cash as the year opens', '=prev(cash)'),
        row('before_line', 'Cash before the revolver', '=open_cash+cfo+cfi-loan_repaid-dividends', 'total'),
        row('line_draw', 'Drawn, or repaid when negative', '=MIN(line_limit-prev(line_end),MAX(min_cash-before_line,-prev(line_end)))'),
        row('line_end', 'Revolver at the end of the year', '=prev(line_end)+line_draw', { past: [bs.revolver], style: 'total' }),
        section('Term loan'),
        row('loan_repaid', 'Repaid', '=MIN(repay,prev(loan_end))'),
        row('loan_end', 'Term loan at the end of the year', '=prev(loan_end)-loan_repaid', { past: [bs.debt], style: 'total' }),
        section('Interest'),
        row('loan_interest', 'On the term loan', '=IF(average=1,AVERAGE(prev(loan_end),loan_end),prev(loan_end))*loan_rate'),
        row('line_interest', 'On the revolver', '=IF(average=1,AVERAGE(prev(line_end),line_end),prev(line_end))*line_rate'),
        row('cash_interest', 'Earned on cash', '=MAX(0,IF(average=1,AVERAGE(prev(cash),cash),prev(cash)))*cash_rate'),
      ], { title: 'Alder Foods: debt' }),
    ],
  });
}
