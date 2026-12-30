/** Four small models of other kinds: comparable companies, a loan by month, quarters that feed a year, and a merger. The reviewer has nothing to say about any of them. */
import { buildBook, cell, entry, gap, row, section, sensitivity, sheet, table, words, type Written } from '~/sheet/engine/write';

const comps = buildBook({ sheets: [sheet('Comps', [
  words('Prices as of the close on March 31, 2027.'),
  table('set', 'Company', [
    { key: 'px', label: 'Share price', style: 'price' }, { key: 'sh', label: 'Diluted shares', style: 'shares' }, { key: 'cap', label: 'Equity value', formula: '=px*sh' }, { key: 'nd', label: 'Net debt' }, { key: 'ev', label: 'Enterprise value', formula: '=cap+nd', style: 'total' },
    { key: 'ebitda', label: 'EBITDA' }, { key: 'eps', label: 'EPS', style: 'price' }, { key: 'x', label: 'EV / EBITDA', formula: '=ev/ebitda', style: 'multiple' }, { key: 'pe', label: 'P/E', formula: '=IF(eps>0,px/eps,"n.m.")', style: 'multiple' },
  ], [entry('alder', 'Alder Foods', [42, 100, 800, 500, 2.1]), entry('birch', 'Birch Snacks', [18.5, 60, 150, 140, 0.9]), entry('cedar', 'Cedar Packaging', [29.8, 48, 260, 190, -0.4]), entry('dell', 'Dellwood Dairy', [55, 75, -120, 420, 3.6])],
  [{ key: 'high', label: 'High', formula: '=MAX(column)', columns: ['x', 'pe'], style: 'total' }, { key: 'mean', label: 'Mean', formula: '=AVERAGE(column)', columns: ['x', 'pe'] }, { key: 'med', label: 'Median', formula: '=MEDIAN(column)', columns: ['x', 'pe'] }, { key: 'low', label: 'Low', formula: '=MIN(column)', columns: ['x', 'pe'] }]),
  section('What it says about Elm Bakeries'),
  cell('elm', 'EBITDA', 85), cell('elm_debt', 'Net debt', 120), cell('elm_sh', 'Diluted shares', 22, 'shares'),
  cell('elm_ev', 'Enterprise value at the median', '=elm*at(med, x)', 'total'), cell('elm_eq', 'Equity value', '=elm_ev-elm_debt'), cell('elm_px', 'Value per share', '=elm_eq/elm_sh', 'price'),
])] });

const months = Array.from({ length: 12 }, (_, i) => `Month ${i + 1}`);
const loan = buildBook({ sheets: [sheet('Loan', [
  cell('amount', 'Amount borrowed', 12), cell('rate', 'Interest rate, a year', 0.09, 'percent'), cell('n', 'Months', 12, 'whole'),
  cell('pay', 'Payment each month', '=-PMT(rate/12,n,amount)', { style: 'number', num: '#,##0.000_)' }),
  gap(),
  table('plan', 'Month', [{ key: 'open', label: 'Opening', formula: '=prev(close)' }, { key: 'int', label: 'Interest', formula: '=open*rate/12' }, { key: 'prin', label: 'Principal', formula: '=pay-int' }, { key: 'close', label: 'Closing', formula: '=open-prin' }, { key: 'paid', label: 'Interest so far', formula: '=SUM(sofar(int))' }],
    months.map((m, i) => entry(`m${i + 1}`, m, i ? {} : { open: '=amount' })), [{ key: 'sum', label: 'Total', formula: '=SUM(column)', columns: ['int', 'prin'], style: 'total' }]),
  gap(),
  cell('zero', 'Check: the loan is repaid (should be zero)', '=ROUND(last(close),6)', 'check'),
])] });

const quarters = buildBook({ years: { ahead: [2027, 2028] }, sheets: [
  sheet('Quarters', [row('season', 'Share of the year', [0.2, 0.25, 0.25, 0.3], 'percent'), row('rev', 'Revenue', '=at(total, 2027)*season'), row('days', 'Receivable days', [40, 41, 42, 45], 'days'), row('ar', 'Receivables', '=rev*4*days/365')], { years: { ahead: ['Q1 27', 'Q2 27', 'Q3 27', 'Q4 27'] } }),
  sheet('Years', [cell('base', 'Revenue last year', 400), row('g', 'Growth', [0.05, 0.04], 'percent'), row('total', 'Revenue', ['=base*(1+g)', '=prev(total)*(1+g)']), row('tie', 'Check: quarters add up to the year', ['=ROUND(SUM(ahead(rev))-total,6)', null], 'check')]),
] });

const merger = buildBook({ years: { ahead: [2027, 2028] }, sheets: [sheet('Merger', [
  section('The deal'),
  cell('price', 'Offer price per share', '=target_px*(1+premium)', 'price'), cell('target_px', 'Target share price', 40, 'price'), cell('premium', 'Premium', 0.3, 'percent'), cell('tsh', 'Target shares', 50, 'shares'), cell('stock', 'Share paid in stock', 0.5, 'percent'), cell('bpx', 'Buyer share price', 80, 'price'), cell('bsh', 'Buyer shares', 200, 'shares'), cell('kd', 'Interest rate on new debt', 0.07, 'percent'), cell('t', 'Tax rate', 0.25, 'percent'),
  gap(),
  cell('paid', 'Purchase price', '=price*tsh', 'total'), cell('newsh', 'New shares', '=paid*stock/bpx', 'shares'), cell('newdebt', 'New debt', '=paid*(1-stock)'),
  section('Earnings per share'),
  row('bni', 'Buyer net income', [900, 960]), row('tni', 'Target net income', [110, 120]), row('syn', 'Synergies, before tax', [20, 60]),
  row('cost', 'Interest on the new debt, after tax', '=-newdebt*kd*(1-t)'), row('ni', 'Combined net income', '=bni+tni+syn*(1-t)+cost', 'total'),
  row('eps', 'EPS together', '=ni/(bsh+newsh)', 'price'), row('alone', 'Buyer EPS alone', '=bni/bsh', 'price'), row('acc', 'Accretion', '=eps/alone-1', 'percent'),
  cell('acc1', 'Accretion in the first year', '=first(acc)', 'percent'),
  sensitivity('grid', 'Accretion by premium and stock', { of: 'acc1', across: ['stock', [0, 0.25, 0.5, 0.75, 1]], down: ['premium', [0.2, 0.3, 0.4]] }),
])] });

export const OTHERS: Readonly<Record<string, Written>> = { comps, loan, quarters, merger };
