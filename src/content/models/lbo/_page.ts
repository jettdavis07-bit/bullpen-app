/**
 * A whole buyout on two sheets: inputs on one, and on the other the day of the deal, five years of profit and cash, two loans and a sale in every year.
 * One test takes its formulas out, another leaves nothing but the answers on top, and the broken one has mistakes put in.
 */
import type { Rng } from '~/core/rng';
import { buildBook, cell, entry, row, section, sheet, table, type Written } from '~/sheet/engine';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
export interface Buyout {
  revenue: number; margin: number; growth: readonly number[]; margins: readonly number[]; da: number; capex: number; nwc: number; tax: number;
  multiple: number; dealFee: number; minCash: number;
  term: number; sofr: readonly number[]; spread: number; repay: number; notes: number; notesRate: number; loanFee: number; feeYears: number; managers: number;
  exit: number; target: number;
}
/** At the end of 2026 lenders stop at half of the price, so a cheap business carries fewer turns. The notes are never smaller than half a turn. */
export function draw(rng: Rng): Buyout {
  const revenue = rng.step(500, 1000, 50), margin = rng.step(0.18, 0.24, 0.01), g = rng.step(0.06, 0.09, 0.01), better = rng.pick([0.0025, 0.005]), multiple = rng.step(9, 11, 0.5), term = Math.min(rng.step(3.5, 4.25, 0.25), multiple / 2 - 0.5), da = rng.step(0.03, 0.04, 0.005), sofr = rng.step(0.042, 0.046, 0.001);
  return {
    revenue, margin, growth: [g, g, g - 0.01, g - 0.01, g - 0.02], margins: [1, 2, 3, 4, 4].map((n) => margin + n * better), da, capex: da + 0.005, nwc: rng.step(0.08, 0.14, 0.02), tax: 0.25,
    multiple, dealFee: 0.02, minCash: Math.round((revenue * 0.02) / 5) * 5,
    term, sofr: [0, 0.002, 0.001, 0, 0].map((d) => sofr + d), spread: rng.step(0.035, 0.0425, 0.0025), repay: rng.pick([0.01, 0.025, 0.05]), notes: Math.min(rng.step(1, 1.5, 0.25), Math.floor((multiple * 0.5 - term) * 4) / 4), notesRate: rng.step(0.09, 0.1, 0.005), loanFee: rng.step(0.02, 0.03, 0.005), feeYears: 7,
    managers: Math.round((revenue * margin * multiple * rng.float(0.02, 0.05, 3)) / 5) * 5, exit: multiple + rng.pick([-0.5, 0, 0, 0.5]), target: 0.2,
  };
}

const twice = { num: '0.00"x"_)' } as const;
/** What the sponsor and the managers put in, which every multiple of money is measured against. */
const PUT = '(at(sponsor,money)+at(managers,money))';
/** `answers` puts eleven of them on top of the Model sheet, for the test that starts from an empty page. */
export function build(c: Buyout, name: string, answers = false): Written {
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [
      sheet('Inputs', [
        section('Year by year'),
        row('growth', 'Revenue growth', c.growth, 'percent'),
        row('margin', 'EBITDA margin', c.margins, { style: 'percent', num: '0.00%_)' }),
        row('sofr', 'SOFR, the rate the term loan is priced over', c.sofr, 'percent'),
        section('The same in every year'),
        cell('da_pct', 'Depreciation, share of revenue', c.da, 'percent'),
        cell('capex_pct', 'Capital spending, share of revenue', c.capex, 'percent'),
        cell('nwc_pct', 'Working capital, share of extra revenue', c.nwc, 'percent'),
        cell('tax', 'Tax rate', c.tax, 'percent'),
        section('The deal, at the end of 2026'),
        cell('closing', 'Closes at the end of', 2026, { style: 'switch', unit: '' }),
        cell('sales', 'Revenue in 2026', c.revenue),
        cell('earned', 'EBITDA in 2026', Math.round(c.revenue * c.margin * 10) / 10),
        cell('multiple', 'Multiple paid', c.multiple, 'multiple'),
        cell('deal_fee', 'Bankers and lawyers, share of enterprise value', c.dealFee, 'percent'),
        cell('min_cash', 'Cash the company needs, from the first day', c.minCash),
        section('Who pays'),
        cell('term_x', 'Term loan, times EBITDA', c.term, { style: 'multiple', num: '0.00"x"_)' }),
        cell('spread', 'Its rate above SOFR', c.spread, { style: 'percent', num: '0.00%_)' }),
        cell('repay', 'Required payment, share of the first amount', c.repay, 'percent'),
        cell('notes_x', 'Senior notes, times EBITDA', c.notes, { style: 'multiple', num: '0.00"x"_)' }),
        cell('notes_rate', 'Their rate', c.notesRate, 'percent'),
        cell('loan_fee', 'Fee on both loans', c.loanFee, 'percent'),
        cell('fee_years', 'Years the fee is spread over', c.feeYears, { style: 'switch', unit: '' }),
        cell('stays', 'What the managers put in', c.managers),
        section('The sale'),
        cell('exit', 'Multiple a buyer will pay', c.exit, 'multiple'),
        cell('target', 'Yearly return the fund wants', c.target, 'percent'),
        ...(answers ? [cell('turn', 'For the last answer: multiple lower by', 1, 'multiple')] : []),
      ], { title: `${name}: inputs` }),
      sheet('Model', [
        ...(answers ? [
          section('Answers'),
          cell('a_total', 'Total uses', '=at(uses_total,cost)'),
          cell('a_check', 'What the sponsor puts in', '=at(sponsor,money)'),
          cell('a_free', 'Free cash flow in 2027', '=at(free,2027)'),
          cell('a_term', 'Term loan at the end of 2031', '=at(term,2031)'),
          cell('a_cover', 'EBITDA to interest in 2027', '=at(cover,2027)', 'multiple'),
          cell('a_leverage', 'Debt to EBITDA at the end of 2031', '=at(leverage,2031)', 'multiple'),
          cell('a_moic', 'Money back for each dollar, sold in 2031', '=at(moic,2031)', { style: 'multiple', ...twice }),
          cell('a_irr', 'IRR, sold in 2031', '=at(irr,2031)', 'percent'),
          cell('a_over', 'Above or below what the fund wants', '=at(over,2031)', 'percent'),
          cell('a_early', 'IRR, sold in 2029', '=at(irr,2029)', 'percent'),
          cell('a_lower', 'IRR, sold in 2031 at the lower multiple', `=((last(ebitda)*(exit-turn)-last(net_debt))/${PUT})^(1/last(t))-1`, 'percent'),
        ] : []),
        section('The day of the deal'),
        cell('ev', 'Enterprise value', '=earned*multiple'),
        table('uses', 'Where the money goes', [{ key: 'cost', label: 'Amount' }], [
          entry('buy', 'Buy the business, free of cash and debt', { cost: '=ev' }),
          entry('advice', 'Bankers and lawyers', { cost: '=ev*deal_fee' }),
          entry('loan_fees', 'Fees on the loans', { cost: '=(at(term_in,money)+at(notes_in,money))*loan_fee' }),
          entry('till', 'Cash for the company', { cost: '=min_cash' }),
        ], [{ key: 'uses_total', label: 'Total uses', formula: '=SUM(column)', style: 'total' }]),
        table('sources', 'Where it comes from', [{ key: 'money', label: 'Amount' }], [
          entry('term_in', 'Term loan', { money: '=earned*term_x' }),
          entry('notes_in', 'Senior notes', { money: '=earned*notes_x' }),
          entry('managers', 'Managers', { money: '=stays' }),
          entry('sponsor', 'Sponsor', { money: '=at(uses_total,cost)-SUM(at(term_in,money):at(managers,money))' }),
        ], [{ key: 'sources_total', label: 'Total sources', formula: '=SUM(column)', style: 'total' }]),
        section('Profit'),
        row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: ['=sales'] }),
        row('ebitda', 'EBITDA', '=revenue*margin', { past: ['=earned'] }),
        row('da', 'Depreciation', '=revenue*da_pct', { only: 'ahead' }),
        row('fee_cost', 'Loan fees, one year’s part', '=at(loan_fees,cost)/fee_years', { only: 'ahead' }),
        row('int_term', 'Interest on the term loan', '=prev(term)*(sofr+spread)', { only: 'ahead' }),
        row('int_notes', 'Interest on the notes', '=prev(notes)*notes_rate', { only: 'ahead' }),
        row('pretax', 'Profit before tax', '=ebitda-da-fee_cost-int_term-int_notes', { only: 'ahead', style: 'total' }),
        row('taxes', 'Taxes', '=pretax*tax', { only: 'ahead' }),
        row('profit', 'Net income', '=pretax-taxes', { only: 'ahead', style: 'total' }),
        section('Cash'),
        row('back', 'Depreciation and loan fees, put back', '=da+fee_cost', { only: 'ahead' }),
        row('capex', 'Capital spending', '=-revenue*capex_pct', { only: 'ahead' }),
        row('nwc', 'Working capital', '=-(revenue-prev(revenue))*nwc_pct', { only: 'ahead' }),
        row('free', 'Free cash flow', '=profit+back+capex+nwc', { only: 'ahead', style: 'total' }),
        section('Debt and cash as each year ends'),
        row('required', 'Required payment', `=-MIN(at(term_in,money)*repay,prev(term))`, { only: 'ahead' }),
        row('swept', 'Swept from spare cash', '=-MIN(MAX(0,prev(cash)+free+required-min_cash),prev(term)+required)', { only: 'ahead' }),
        row('term', 'Term loan', '=prev(term)+required+swept', { past: ['=at(term_in,money)'], style: 'total' }),
        row('notes', 'Senior notes', '=prev(notes)', { past: ['=at(notes_in,money)'] }),
        row('cash', 'Cash', '=prev(cash)+free+required+swept', { past: ['=at(till,cost)'] }),
        row('net_debt', 'Net debt', '=term+notes-cash', 'total'),
        row('leverage', 'Debt to EBITDA', '=(term+notes)/ebitda', 'multiple'),
        row('cover', 'EBITDA to interest', '=ebitda/(int_term+int_notes)', { only: 'ahead', style: 'multiple' }),
        section('A sale at the end of any year'),
        row('t', 'Years after closing', '=year-closing', { only: 'ahead', style: 'switch' }),
        row('sale', 'Price', '=ebitda*exit', { only: 'ahead' }),
        row('owners', 'What the owners get', '=sale-net_debt', { only: 'ahead', style: 'total' }),
        row('moic', 'Money back for each dollar', `=owners/${PUT}`, { only: 'ahead', style: 'multiple', ...twice }),
        row('irr', 'IRR', '=moic^(1/t)-1', { only: 'ahead', style: 'total percent' }),
        row('over', 'Above or below what the fund wants', '=irr-target', { only: 'ahead', style: 'percent' }),
        section('Checks'),
        row('check', 'Fall in net debt, less free cash flow', '=ROUND(prev(net_debt)-net_debt-free,3)', { only: 'ahead', style: 'check' }),
        cell('closed', 'Sources less uses', '=ROUND(at(sources_total,money)-at(uses_total,cost),3)', 'check'),
      ], { title: `${name}: the buyout` }),
    ],
  });
}
