/** A loan that takes whatever cash is left over: the required payment first, then the sweep, and never more than is owed. */
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, cell, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export const YEARS = [2027, 2028, 2029, 2030] as const;
export interface Borrower { ebitda: readonly number[]; dep: readonly number[]; capex: readonly number[]; working: readonly number[]; loan: number; cash: number; minimum: number; rate: number; required: number; share: number }
export function draw(rng: Rng): Borrower {
  const e = rng.step(60, 100, 4), g = rng.step(0.05, 0.09, 0.01), ebitda = YEARS.map((_, i) => Math.round(e * (1 + g) ** i)), dep = ebitda.map((x) => Math.round(x * 0.18)), minimum = rng.step(8, 16, 2);
  const loan = Math.round((e * rng.step(3, 4, 0.25)) / 10) * 10;
  return {
    ebitda, dep, capex: ebitda.map((x) => Math.round(x * 0.2)), working: ebitda.map((x, i) => Math.round(x * 0.03) + (i === 1 ? 1 : 0)), loan, cash: minimum + rng.int(4, 12), minimum,
    rate: rng.step(0.075, 0.095, 0.005), required: Math.round((loan * 0.05) / 0.5) * 0.5, share: rng.pick([1, 0.75, 0.75, 0.5]),
  };
}

export function build(b: Borrower): Written {
  return buildBook({
    years: { past: [2026], ahead: [...YEARS] },
    sheets: [sheet('Model', [
      section('What we assume'),
      row('ebitda', 'EBITDA', b.ebitda),
      row('dep', 'Depreciation', b.dep),
      row('capex', 'Capital spending', b.capex),
      row('working', 'Cash into working capital', b.working),
      cell('tax', 'Tax rate', 0.25, 'percent'),
      cell('rate', 'Interest rate on the loan', b.rate, 'percent'),
      cell('schedule', 'Payment required every year', b.required),
      cell('share', 'Share of spare cash that goes to the lenders', b.share, 'percent'),
      cell('minimum', 'Cash the company keeps', b.minimum),
      section('Cash before the lenders are repaid'),
      row('cf_ebitda', 'EBITDA', '=ebitda', { only: 'ahead' }),
      row('interest', 'Interest, on what was owed as the year began', '=-prev(loan)*rate', { only: 'ahead' }),
      row('taxes', 'Taxes', '=-MAX(0,ebitda-dep+interest)*tax', { only: 'ahead' }),
      row('invested', 'Capital spending and working capital', '=-capex-working', { only: 'ahead' }),
      row('free', 'Cash before repayments', '=SUM(cf_ebitda:invested)', { only: 'ahead', style: 'total' }),
      section('The loan'),
      row('open', 'Owed as the year begins', '=prev(loan)', { only: 'ahead' }),
      row('required', 'Required payment', '=-MIN(schedule,open)', { only: 'ahead' }),
      row('spare', 'Spare cash after that', '=MAX(0,prev(cash)+free+required-minimum)', { only: 'ahead' }),
      row('swept', 'Swept to the lenders', '=-MIN(spare*share,open+required)', { only: 'ahead' }),
      row('loan', 'Owed as the year ends', '=open+required+swept', { past: [b.loan], style: 'total' }),
      section('Cash'),
      row('cash', 'Cash as the year ends', '=prev(cash)+free+required+swept', { past: [b.cash] }),
      section('What the lenders look at'),
      row('leverage', 'Loan over EBITDA', '=loan/ebitda', { only: 'ahead', style: 'multiple' }),
      row('cover', 'EBITDA over interest', '=-ebitda/interest', { only: 'ahead', style: 'multiple' }),
    ], { title: 'Cardinal Row Dental Labs: the loan' })],
  });
}

export const models: ModelTask[] = [{
  id: 'acct.sweep', kind: 'lab', title: 'A loan with a cash sweep', blurb: 'Pay what the contract asks for, then let the spare cash go to the lenders, and stop at zero.',
  skills: ['acct.debt', 'lbo.debt'], level: 3, minutes: 15, from: 'dana',
  note: 'Cardinal Row makes crowns for dentists and has one loan. Every year it owes the lenders a fixed payment. On top of that, the contract gives them a share of whatever cash is left over, which is called a sweep.\n\nEverything the company earns and spends is filled in. You build the loan. Money that leaves is a minus all the way down, so the totals are plain sums. Interest runs on the opening balance, so nothing goes in a circle. Two rules never bend: nobody repays more than they owe, and the company keeps its minimum cash.',
  make(rng) {
    const b = draw(rng), w = build(b), { n, $, x, pct } = reading(w), all = b.share === 1;
    return lab(w, [
      {
        say: 'Build 2027 from top to bottom, and leave the other years for later. Start with interest, because it decides how much cash is left. The company pays the rate on what it owed when the year began. Write it as a minus.',
        fill: [['interest', 2027]],
        hints: ['Last year’s closing balance is this year’s opening balance. It sits further down the sheet, one column to the left.', 'You will copy this across later. The rate is one cell for the whole model, so give it dollar signs now.'],
        after: `Interest is ${$('interest', 2027).replace('-', '')}. Taxes and the total below it have worked themselves out, because they were waiting for this number.${-n('interest', 2027) > 0.3001 * n('ebitda', 2027) ? ' Interest is more than 30% of EBITDA here, and US law lets a large company deduct only about that much in a year. So the real tax bill would be higher.' : ''}`,
      },
      {
        say: 'Now the loan: what is owed as the year begins, and the payment the contract requires. The payment is the fixed amount, or everything that is left if that is less.',
        fill: [['open', 2027], ['required', 2027]],
        hints: ['The opening balance is a link to last year’s closing balance.', 'MIN picks the smaller of two numbers: the required payment and what is still owed. Put the minus outside it.'],
        after: 'With numbers like these, MIN changes nothing. It is there for the year somebody types a better forecast and the last payment is smaller than the rest.',
      },
      {
        say: `What is spare? Take the cash the year began with, add what the year brought in, take off the required payment, and leave the company its ${$('minimum')}. It can never be less than zero.`,
        fill: [['spare', 2027]],
        hints: ['Four numbers: last year’s closing cash, cash before repayments, the required payment and the minimum. The payment is a minus already.', 'If a bad year makes the sum negative, the sweep is zero. MAX with a zero does that.'],
        after: `There is ${$('spare', 2027)} to share. Without the minimum it would be ${$('minimum')} more, and ${all ? 'the company would open the next year with an empty account' : 'part of the cash the company needs to run would go to the lenders too'}.`,
      },
      {
        say: `The sweep is ${pct('share', undefined, 0)} of that spare cash, and it stops when nothing is owed. Then close the loan: opening balance, less the payment, less the sweep.`,
        fill: [['swept', 2027], ['loan', 2027]],
        hints: ['Another MIN, with two candidates: the lenders’ share of the spare cash, and what is still owed after the required payment.', 'Payment and sweep are both minuses, so the closing balance is a plain sum of the three.'],
        after: `In one year ${$('loan', 2026)} has become ${$('loan', 2027)}. The first column is done, and that was all the thinking there is.`,
      },
      {
        say: 'Now copy it across. Select the five loan cells you built in 2027 together with the three columns to their right, and press Ctrl+R (on a phone, drag the round handle to the end, then open the menu and tap Copy right from the first column). Do the same for interest. If your dollar signs are in the right places, three more years appear at once.',
        fill: [2028, 2029, 2030].flatMap((y) => ['interest', 'open', 'required', 'spare', 'swept', 'loan'].map((key) => [key, y] as const)),
        hints: ['Click the first cell, hold Shift and press the arrows until the block is selected. Ctrl+R fills it from its left column (on a phone, drag the round handle to the end, then open the menu and tap Copy right from the first column).', 'If a number looks odd, look at what its formula points at. The rate, the required payment, the share and the minimum must not have moved to the right.'],
        after: `Interest falls to ${$('interest', 2030).replace('-', '')} by 2030, and nobody changed the rate. ${all ? 'Every spare dollar went to the lenders.' : `The part of the spare cash that is not swept stays in the company, which ends with ${$('cash', 2030)}. Each year this page takes the lenders’ share of all the spare cash in the account, so what was kept is counted again a year later. Most contracts take a share of one year’s cash flow only.`}`,
      },
      {
        say: 'Two ratios to finish, the ones every lender asks for first. How many years of EBITDA is the loan? And how many times over does EBITDA pay the interest?',
        fill: ['leverage', 'cover'],
        hints: ['Loan at the end of the year over EBITDA of the same year.', 'Interest is a minus here, so one more minus makes the ratio positive.'],
        after: `Leverage goes from ${x('leverage', 2027)} to ${x('leverage', 2030)}, and coverage from ${x('cover', 2027)} to ${x('cover', 2030)}. A lender reads both as safer.`,
      },
    ], `The loan falls from ${$('loan', 2026)} to ${$('loan', 2030)} in four years, which is ${x('leverage', 2030)} EBITDA.`);
  },
  say: 'For each year I take the opening balance and pay the required amount. Then I work out the spare cash: opening cash plus the year’s cash flow, less that payment and less the cash the company needs to run. The lenders get all of it, or the contract’s share of the year’s cash flow, and never more than they are owed. The closing balance carries into next year and sets its interest. I use the opening balance for interest, so the model has no circular reference, and I would say so.',
}];
