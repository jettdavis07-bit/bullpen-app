/** One year, three statements, and a balance sheet that has to come out even. The first model anybody should build. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export interface Bakery {
  revenue: number; growth: number; grossMargin: number; sgaPct: number; depreciation: number; capex: number;
  dso: number; dio: number; dpo: number; rate: number; loan: number; repaid: number; dividends: number; cash: number; ppe: number; common: number;
}
export function draw(rng: Rng): Bakery {
  const revenue = rng.step(320, 600, 20);
  return {
    revenue, growth: rng.step(0.06, 0.14, 0.01), grossMargin: rng.step(0.38, 0.44, 0.01), sgaPct: rng.step(0.19, 0.23, 0.01),
    depreciation: Math.round(revenue * 0.04), capex: Math.round(revenue * rng.step(0.05, 0.07, 0.005)), dso: rng.step(36, 48, 2), dio: rng.step(44, 60, 2), dpo: rng.step(30, 42, 2),
    rate: rng.step(0.06, 0.09, 0.005), loan: rng.step(100, 180, 10), repaid: rng.step(10, 25, 5), dividends: rng.int(5, 12), cash: rng.int(18, 36), ppe: Math.round(revenue * 0.45), common: rng.step(20, 40, 5),
  };
}

/** Last year is history: typed, to one decimal, as it would come out of the company's own accounts. Retained earnings are whatever makes it balance. */
export function lastYear(b: Bakery) {
  const cogs = b.revenue * (1 - b.grossMargin), at = (x: number): number => Math.round(x * 10) / 10;
  const was = { cogs: at(cogs), sga: at(b.revenue * (b.sgaPct + 0.005)), dep: at(b.depreciation * 0.95), receivables: at((b.revenue * b.dso) / 365), inventory: at((cogs * b.dio) / 365), payables: at((cogs * b.dpo) / 365) };
  return { ...was, retained: at(b.cash + was.receivables + was.inventory + b.ppe - was.payables - b.loan - b.common) };
}

export function build(b: Bakery): Written {
  const was = lastYear(b);
  return buildBook({
    years: { past: [2026], ahead: [2027] },
    sheets: [sheet('Model', [
      section('What we assume for 2027'),
      row('growth', 'Revenue growth', [b.growth], 'percent'),
      row('gross_margin', 'Gross margin', [b.grossMargin], 'percent'),
      row('sga_pct', 'SG&A, share of revenue', [b.sgaPct], 'percent'),
      row('dso', 'Days of sales in receivables', [b.dso], 'days'),
      row('dio', 'Days of cost of goods in inventory', [b.dio], 'days'),
      row('dpo', 'Days of cost of goods in payables', [b.dpo], 'days'),
      row('capex', 'Capital spending', [b.capex]),
      row('repaid', 'Loan repaid at the end of the year', [b.repaid]),
      row('dividends', 'Dividends', [b.dividends]),
      row('rate', 'Interest rate on the loan', [b.rate], 'percent'),
      row('tax', 'Tax rate', [0.25], 'percent'),
      section('Income statement'),
      row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: [b.revenue] }),
      row('cogs', 'Cost of goods sold', '=revenue*(1-gross_margin)', { past: [was.cogs] }),
      row('gross_profit', 'Gross profit', '=revenue-cogs', 'total'),
      row('sga', 'SG&A', '=revenue*sga_pct', { past: [was.sga] }),
      row('ebitda', 'EBITDA', '=gross_profit-sga', 'total'),
      row('dep', 'Depreciation', [b.depreciation], { past: [was.dep] }),
      row('ebit', 'EBIT', '=ebitda-dep', { only: 'ahead', style: 'total' }),
      row('interest', 'Interest, on what was owed as the year began', '=prev(loan)*rate', { only: 'ahead' }),
      row('pretax', 'Income before tax', '=ebit-interest', { only: 'ahead', style: 'total' }),
      row('taxes', 'Tax', '=pretax*tax', { only: 'ahead' }),
      row('net_income', 'Net income', '=pretax-taxes', { only: 'ahead', style: 'total' }),
      section('Cash flow statement'),
      row('cf_income', 'Net income', '=net_income', { only: 'ahead' }),
      row('cf_dep', 'Depreciation, added back', '=dep', { only: 'ahead' }),
      row('cf_inventory', 'Less increase in inventory', '=prev(inventory)-inventory', { only: 'ahead' }),
      row('cf_receivables', 'Less increase in receivables', '=prev(receivables)-receivables', { only: 'ahead' }),
      row('cf_payables', 'Plus increase in payables', '=payables-prev(payables)', { only: 'ahead' }),
      row('cfo', 'Cash from operations', '=SUM(cf_income:cf_payables)', { only: 'ahead', style: 'total' }),
      row('cf_capex', 'Capital spending', '=-capex', { only: 'ahead' }),
      row('cf_repaid', 'Loan repaid', '=-repaid', { only: 'ahead' }),
      row('cf_dividends', 'Dividends paid', '=-dividends', { only: 'ahead' }),
      row('change', 'Change in cash', '=SUM(cfo:cf_dividends)', { only: 'ahead', style: 'total' }),
      section('Balance sheet'),
      row('cash', 'Cash', '=prev(cash)+change', { past: [b.cash] }),
      row('receivables', 'Accounts receivable', '=revenue*dso/365', { past: [was.receivables] }),
      row('inventory', 'Inventory', '=cogs*dio/365', { past: [was.inventory] }),
      row('ppe', 'Ovens, vans and buildings, net', '=prev(ppe)+capex-dep', { past: [b.ppe] }),
      row('assets', 'Total assets', '=SUM(cash:ppe)', 'total'),
      row('payables', 'Accounts payable', '=cogs*dpo/365', { past: [was.payables] }),
      row('loan', 'Loan', '=prev(loan)-repaid', { past: [b.loan] }),
      row('common', 'Common stock', '=prev(common)', { past: [b.common] }),
      row('retained', 'Retained earnings', '=prev(retained)+net_income-dividends', { past: [was.retained] }),
      row('claims', 'Total liabilities and equity', '=SUM(payables:retained)', 'total'),
      row('check', 'Check: the two totals, one less the other', '=ROUND(assets-claims,3)', 'check'),
    ], { title: 'Pell Street Bakeries: one year forward' })],
  });
}

export const models: ModelTask[] = [{
  id: 'acct.one-year', kind: 'lab', title: 'Link the three statements', blurb: 'Take a bakery one year forward, until both sides of its balance sheet match without being told to.',
  skills: ['acct.link', 'acct.cf', 'acct.bs'], level: 1, minutes: 15, from: 'theo',
  note: 'This is the one to do first. Pell Street Bakeries bakes bread for schools and hospitals. The assumptions for 2027 are at the top, and I filled in the parts that are only arithmetic. The yellow cells are yours: the lines where one statement hands a number to the next.\n\nWork downward: profit, then cash, then the balance sheet. The last line is a check. It goes to zero by itself once everything is linked, and seeing that happen once is worth a week of reading about it.',
  make(rng) {
    const w = build(draw(rng)), { n, $ } = reading(w), y = 2027, up = n('change', y), tiedUp = -(n('cf_inventory', y) + n('cf_receivables', y) + n('cf_payables', y));
    return lab(w, [
      {
        say: 'EBITDA is there. Finish the income statement. Take off depreciation, then interest on what was owed when the year began, then tax. What is left is net income.',
        fill: ['ebit', 'interest', 'pretax', 'taxes', 'net_income'],
        hints: ['Each profit is the line above it less one more cost. For interest you need two numbers from other places: the loan at the end of 2026, near the bottom of the sheet, and the rate, near the top.', 'The repayment comes at the end of 2027, so the whole loan was owed all year. That is why interest uses last year’s balance. Tax is the rate times income before tax.'],
        after: `Net income is ${$('net_income', y)}. The other two statements both start from it, which is why it comes first.`,
      },
      {
        say: 'Now turn that profit into cash. Start with net income and add depreciation back, because no money left when the ovens got older. Then ask what customers and suppliers did. Inventory is filled in to show the pattern.',
        fill: ['cf_income', 'cf_dep', 'cf_receivables', 'cf_payables', 'cfo'],
        hints: ['When customers owe more than last year, that money has not arrived, so cash is lower by the difference. Write it as last year less this year, the way inventory does.', 'Payables go the other way around. Owing suppliers more means the money is still in the company: this year less last year. The total is a sum of the five lines.'],
        after: `Cash from operations is ${$('cfo', y)}, next to net income of ${$('net_income', y)}. Depreciation adds ${$('dep', y)}, and inventory, receivables and payables together ${tiedUp >= 0 ? `tie up ${say(tiedUp, 'usdm')} as the bakery grows` : `free ${say(-tiedUp, 'usdm')}`}.`,
      },
      {
        say: 'Cash also goes into new ovens, back to the bank, and to the owners. The amounts are at the top. Write all three as minuses, because the money leaves. Then add up the year.',
        fill: ['cf_capex', 'cf_repaid', 'cf_dividends', 'change'],
        hints: ['Type `=-` and then point at the amount. The minus sign goes in front of the cell, inside the formula.', 'The three lines are already minuses, so the change in cash is a plain sum that starts at cash from operations.'],
        after: `Cash goes ${up >= 0 ? 'up' : 'down'} by ${say(Math.abs(up), 'usdm')} in the year. The repayment and the dividends never touched the income statement, and here they are.`,
      },
      {
        say: 'Last, carry the balance sheet forward. Each of these lines is last year’s number plus whatever the other two statements did to it. Watch the check at the bottom as you go.',
        fill: [['cash', y], ['ppe', y], ['loan', y], ['retained', y]],
        hints: ['Cash moves by the change you just worked out. Equipment goes up by what was spent on it and down by depreciation. The loan goes down by what was repaid.', 'Retained earnings are the profits the owners left in the company. They go up by net income and down by dividends.'],
        after: `The check is zero, and nobody forced it. Both sides went from ${$('assets', 2026)} to ${$('assets', y)}, because every change was entered twice. Net income is a good example: it reached cash through the cash flow statement, and equity through retained earnings.`,
      },
    ], `Pell Street ends 2027 with ${$('cash', y)} of cash, and both sides of its balance sheet come to ${$('assets', y)}.`);
  },
  say: 'Net income goes to the top of the cash flow statement and into retained earnings. I add depreciation back, take off what went into receivables and inventory, add what suppliers lent, and that is cash from operations. Then capital spending, debt repaid and dividends come off, and the change in cash goes to the balance sheet. Equipment moves with capital spending and depreciation, and debt with what was repaid. If the two sides do not match, the size of the gap usually tells me which line I left out.',
}];
