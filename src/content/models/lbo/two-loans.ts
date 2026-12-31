/** Two loans side by side: one takes every spare dollar, the other waits for the sale. Then the company is sold in each of five years. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030, 2031] as const;
export interface Two { ebitda: readonly number[]; da: readonly number[]; capex: readonly number[]; nwc: readonly number[]; tax: number; term: number; termRate: number; repay: number; notes: number; notesRate: number; cash: number; multiple: number; put: number }
export function draw(rng: Rng): Two {
  const first = rng.step(80, 150, 5), g = rng.step(0.06, 0.09, 0.01), ebitda = [0, 1, 2, 3, 4, 5].map((i) => Math.round(first * (1 + g) ** i)), multiple = rng.step(9, 11, 0.5);
  const term = Math.round((first * rng.step(3.5, 4, 0.25)) / 5) * 5, notes = Math.round((first * rng.step(1, 1.25, 0.25)) / 5) * 5, cash = rng.step(10, 20, 5);
  return {
    ebitda, da: ebitda.slice(1).map((x) => Math.round(x * 0.16)), capex: ebitda.slice(1).map((x) => Math.round(x * 0.19)), nwc: ebitda.slice(1).map((x, i) => Math.max(1, Math.round((x - ebitda[i]) * 0.4))), tax: 0.25,
    term, termRate: rng.step(0.075, 0.085, 0.005), repay: Math.round(term * 0.01 * 2) / 2, notes, notesRate: rng.step(0.09, 0.1, 0.005), cash, multiple, put: Math.round(first * multiple * 1.03 + cash - term - notes),
  };
}

export function build(d: Two): Written {
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What we assume'),
      row('ebitda', 'EBITDA', d.ebitda.slice(1), { past: [d.ebitda[0]] }),
      row('da', 'Depreciation', d.da),
      row('capex', 'Capital spending', d.capex),
      row('nwc', 'Cash into working capital', d.nwc),
      cell('tax', 'Tax rate', d.tax, 'percent'),
      cell('term_rate', 'Rate on the term loan', d.termRate, 'percent'),
      cell('notes_rate', 'Rate on the notes', d.notesRate, 'percent'),
      cell('payment', 'Payment the term loan requires each year', d.repay),
      cell('min_cash', 'Cash the company needs', d.cash),
      cell('exit', 'Multiple at the sale', d.multiple, 'multiple'),
      cell('put', 'What the owners put in', d.put),
      cell('closing', 'At the end of', 2026, { style: 'switch', unit: '' }),
      section('Cash for the lenders'),
      row('int_term', 'Interest on the term loan', '=prev(term)*term_rate', { only: 'ahead' }),
      row('int_notes', 'Interest on the notes', '=prev(notes)*notes_rate', { only: 'ahead' }),
      row('taxes', 'Taxes', '=(ebitda-da-int_term-int_notes)*tax', { only: 'ahead' }),
      row('free', 'Free cash flow', '=ebitda-int_term-int_notes-taxes-capex-nwc', { only: 'ahead', style: 'total' }),
      section('The loans'),
      row('repaid', 'Paid back on the term loan', '=MIN(prev(term),MAX(payment,prev(cash)+free-min_cash))', { only: 'ahead' }),
      row('term', 'Term loan', '=prev(term)-repaid', { past: [d.term] }),
      row('notes', 'Senior notes', '=prev(notes)', { past: [d.notes] }),
      row('cash', 'Cash', '=prev(cash)+free-repaid', { past: [d.cash] }),
      row('leverage', 'Debt to EBITDA', '=(term+notes)/ebitda', 'multiple'),
      section('Sold at the end of the year'),
      row('sale', 'Price', '=ebitda*exit', { only: 'ahead' }),
      row('owners', 'What the owners get', '=sale-term-notes+cash', { only: 'ahead', style: 'total' }),
      row('moic', 'Money back for each dollar', '=owners/put', { only: 'ahead', style: 'multiple', num: '0.00"x"_)' }),
      row('t', 'Years since the deal', '=year-closing', { only: 'ahead', style: 'switch' }),
      row('irr', 'IRR', '=moic^(1/t)-1', { only: 'ahead', style: 'total percent' }),
    ], { title: 'Sallow Creek Spices: five years of debt' })],
  });
}

export const models: ModelTask[] = [{
  id: 'lbo.two-loans', kind: 'lab', title: 'Two loans and a sale', blurb: 'One loan takes every spare dollar, the other waits for the end. Then sell the company in each of five years and see what waiting does.',
  skills: ['lbo.debt', 'lbo.returns', 'lbo.exit'], level: 2, minutes: 18, from: 'dana',
  note: 'A fund bought Sallow Creek, which mixes spices for other brands. It borrowed twice. The term loan is cheaper, and it can be repaid early. The notes cost more, and repaying them early comes with a penalty, so everybody leaves them alone until the company is sold.\n\nEvery year the company earns cash, and all of it goes to the term loan. Build that, and then find out what the owners would have in their hands at the end of each year. Interest runs on what was owed as the year began. Everything is written as a plus here, so you decide what comes off.',
  make(rng) {
    const w = build(draw(rng)), { n, $, x, pct } = reading(w), best = YEARS.reduce((a, y) => (n('irr', y) > n('irr', a) ? y : a)), paid = n('term', 2026) - n('term', 2031);
    return lab(w, [
      {
        say: 'Build 2027 first, from top to bottom, and leave the other years for later. Start with the interest on each loan: what was owed at the end of 2026, times the rate.',
        fill: [['int_term', 2027], ['int_notes', 2027]],
        hints: ['The balance is further down, one column to the left. The rate sits in one cell, so hold it still with $ signs. You will copy this across.', 'Both lines work the same way. If the first one is right, the second is a copy that points at other cells.'],
        after: `The notes are ${Math.round((n('notes', 2026) / (n('notes', 2026) + n('term', 2026))) * 100)}% of the debt and ${Math.round((n('int_notes', 2027) / (n('int_notes', 2027) + n('int_term', 2027))) * 100)}% of the interest. Money that stands further back in line costs more.`,
      },
      {
        say: 'What is left after interest, tax and investment? Tax first: it is on EBITDA less depreciation less all the interest. Then take everything that costs cash off EBITDA.',
        fill: [['taxes', 2027], ['free', 2027]],
        hints: ['Four things go into the bracket for tax: EBITDA, depreciation and two lines of interest.', 'Free cash flow is EBITDA less interest, taxes, capital spending and working capital. Depreciation is no cash, so it stays out.'],
        after: `${$('free', 2027)} is free in 2027. That is ${Math.round((n('free', 2027) / n('ebitda', 2027)) * 100)} cents of every dollar of EBITDA, and it belongs to the term loan.${n('int_term', 2027) + n('int_notes', 2027) > 0.3 * n('ebitda', 2027) ? ' Interest is more than 30% of EBITDA here, and US law lets a large company deduct only about that much in a year. So the real tax bill would be higher.' : ''}`,
      },
      {
        say: 'The term loan takes the required payment or everything the company can spare, whichever is more. It never takes more than is owed. Spare is what the year began with, plus free cash flow, less the cash the company needs.',
        fill: [['repaid', 2027], ['term', 2027]],
        hints: ['MAX picks the larger of the required payment and the spare cash.', 'Put a MIN around it, with last year’s balance as the limit. The new balance is the old one less what was paid back.'],
        after: `The contract asks for ${$('payment')}, and the loan got ${$('repaid', 2027)}. The difference is the sweep.`,
      },
      {
        say: 'Two quiet lines finish the year. The notes stay as they are. Cash is last year’s cash plus the free cash flow, less what was paid back.',
        fill: [['notes', 2027], ['cash', 2027]],
        hints: ['The notes only need a link to the year before.', 'If cash is anything but the minimum, the payment above has a mistake in it.'],
        after: `Cash is back at ${$('cash', 2027)}, which is what the company needs. That tells you the payment is right.`,
      },
      {
        say: 'Now copy 2027 across to 2031: select the cells you built together with the four columns to their right, and press Ctrl+R (on a phone, open the menu and tap Copy right from the first column). Then put both loans over EBITDA, from 2026 on.',
        fill: [...YEARS.slice(1).flatMap((y) => ['int_term', 'int_notes', 'taxes', 'free', 'repaid', 'term', 'notes', 'cash'].map((key) => [key, y] as const)), 'leverage'],
        hints: ['There are two blocks to fill, one for the cash and one for the loans.', 'If a later year looks odd, look at what its formula points at. The rates, the payment and the minimum must not have moved to the right.'],
        after: `The loan falls from ${$('term', 2026)} to ${$('term', 2031)}, and leverage from ${x('leverage', 2026)} to ${x('leverage', 2031)}. EBITDA grows and interest falls, so there is more free cash and each year pays back more than the one before.`,
      },
      {
        say: 'Suppose somebody buys the company at the end of each year, for the same multiple. What do the owners get once both loans are paid? Leave out the penalty on the notes, although a sale in the first years would cost it. The cash in the company is theirs as well.',
        fill: ['sale', 'owners'],
        hints: ['The price is EBITDA of that year times the multiple.', 'Both loans come off, and cash comes on top.'],
        after: `In 2031 the company is worth ${$('sale', 2031)}, and the owners get ${$('owners', 2031)} of it. They put in ${$('put')}.`,
      },
      {
        say: 'Finish with the return in every year: how many times the money came back, and what that is per year. The number of years is already there.',
        fill: ['moic', 'irr'],
        hints: ['What the owners get over what they put in.', 'The multiple to the power of one over the number of years, less one.'],
        after: `Waiting always brings more money, from ${n('moic', 2027).toFixed(2)} to ${n('moic', 2031).toFixed(2)} times. ${best === 2031 ? 'The IRR is best in the last year too, because the fees of the first day are spread over more years.' : `But the IRR is highest in ${best}, at ${pct('irr', best, 1)}, and in 2031 it is ${pct('irr', 2031, 1)}. With less debt in the company, the same growth adds a smaller percentage to the owners’ money each year.`}`,
      },
    ], `The company pays back $${paid.toFixed(0)}m of the term loan in five years. Sold in 2031, the owners get ${n('moic', 2031).toFixed(2)} times their money, which is ${pct('irr', 2031, 1)} a year.`);
  },
  say: 'I start each year with interest on the opening balances, then tax, then free cash flow. The term loan gets its required payment and whatever is left above the minimum cash, and the notes stay in place because they are expensive to repay early. At each possible exit I take the multiple times EBITDA, subtract the debt that is left, and add the cash. The multiple of money keeps rising with time, but the IRR usually peaks after a few years, so sponsors care about when they sell.',
}];
