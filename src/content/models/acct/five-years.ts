/** Three statements over five years against the clock, and the same model after somebody was careless with it. */
import { say } from '~/core/fmt';
import type { ModelRun, ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { broken, cellIn, laidOut, reading, type Mistake } from '../kit';
import { build, draw, LINES, YEARS } from './_statements';

function test(rng: Rng): ModelRun {
  const w = build(draw(rng)), { n, $ } = reading(w), peak = YEARS.reduce((a, y) => (n('revolver', y) > n('revolver', a) ? y : a)), clear = YEARS.find((y) => y > peak && n('revolver', y) < 0.05);
  return laidOut(w, LINES.flatMap((key) => YEARS.map((y) => [key, y] as const)),
    `Net income goes from ${$('net_income', 2026)} to ${$('net_income', 2031)}. The new plant takes the revolver up to ${$('revolver', peak)} in ${peak}, and ${clear ? `it is paid off by the end of ${clear}` : `${$('revolver', 2031)} of it is still owed in 2031`}.`,
    { cf_line: 3, cash: 2, net_income: 2, cfo: 2, retained: 2, interest: 2 });
}

/** Things people really do to a model at two in the morning. Each spoils one cell. */
function careless(rng: Rng): ModelRun {
  const w = build(draw(rng)), { n, $ } = reading(w), at = cellIn(w, 'Model'), before = (y: number): number => y - 1;
  // The check notices these.
  const loud: ((y: number) => Mistake)[] = [
    (y) => ({
      at: ['cf_receivables', y], typed: `=${at('receivables', y)}-${at('receivables', before(y))}`,
      say: `The sign was the wrong way around in ${y}. Customers owed more, which uses cash, and this line added it. Cash flow was too high by twice the increase, so the revolver looked smaller or cash larger than it was, and the check stayed off by that amount.`,
      hint: 'Receivables grow in every year. Look at what the cash flow statement does with that, one year after another.',
    }),
    (y) => ({
      at: ['assets', y], typed: `=SUM(${at('cash', y)}:${at('ppe', y)})`,
      say: `The sum stopped one row early in ${y} and left out ${$('goodwill', y)} of goodwill. It happens when somebody adds a row at the end of a list.`,
      hint: `${y === 2031 ? 'In the last year the check jumps.' : 'In one year the check jumps, and a year later the jump is gone again.'} What is missing from the total of that year?`,
    }),
    (y) => ({
      at: ['retained', y], typed: `=${at('retained', before(y))}+${at('net_income', y)}`,
      say: `The dividends of ${y} left as cash and never left retained earnings, so equity was too high from then on.`,
      hint: 'Roll equity forward by hand: last year, plus the profit, less what the owners took out. One year does not work.',
    }),
    (y) => ({
      at: ['ppe', y], typed: `=${at('ppe', before(y))}-${at('cf_capex', y)}+${at('dep', y)}`,
      say: `Depreciation was added to the equipment in ${y} where it should come off. The assets were too big by twice the depreciation.`,
      hint: 'Equipment grows by what was bought and shrinks by what wore out. Try it with a calculator for each year.',
    }),
  ];
  // It does not notice these, because both sides move together.
  const quiet: ((y: number) => Mistake)[] = [
    (y) => ({
      at: ['sga', y], typed: Math.round(n('sga', y) * 0.93 * 10) / 10,
      say: `Somebody typed a number over the formula in ${y}, and it made the year look better than the inputs say. The model still balances, so the check is no help. Typed numbers in a row of formulas are the first thing to look for.`,
      hint: 'One number on the income statement is not a formula any more. Ctrl+` shows every formula at once.',
    }),
    (y) => ({
      at: ['interest', y], typed: `=${at('loan', y)}*${at('loan_rate')}+${at('revolver', before(y))}*${at('line_rate')}`,
      say: `Interest in ${y} was charged on the term loan at the end of the year. The repayment comes on the last day, so the larger opening balance was owed all year. The error is small, and it is in the one line a lender reads.`,
      hint: 'The label of the interest line says which balances it uses. Does every year do what the label says?',
    }),
    (y) => ({
      at: ['payables', y], typed: `=${at('revenue', y)}*${at('dpo')}/365`,
      say: `Payables in ${y} were worked out on revenue. Suppliers are owed for what they sold to the company, which is cost of goods sold. It made the cash flow of ${y} look better than it was${y === 2031 ? '' : ', and that of the next year worse'}.`,
      hint: `Payables jump in one year${y === 2031 ? '' : ' and come down in the next'}, and nothing in the business explains it.`,
    }),
  ];
  // A year each, so that no two mistakes hide each other.
  const years = rng.shuffle(YEARS.slice(1)), [a, b] = rng.some(loud, 2), [c, d] = rng.some(quiet, 2), odd = rng.pick([2029, 2030] as const), was = n('growth', odd);
  const typo: Mistake = {
    at: ['growth', odd], typed: Math.round(was * 1000) / 100,
    say: `Revenue growth of ${say(was * 10, 'pct', 0)} in ${odd} was a slip of the finger for ${say(was, 'pct', 0)}. Every formula did its job perfectly on a wrong input, which is why you look at the inputs too.`,
    hint: 'Before any formula, read the revenue line from left to right. Would you believe this company?',
  };
  const run = broken(w, [a(years[0]), b(years[1]), c(years[2]), d(years[3]), typo], ''), bad = reading({ ...w, data: run.start });
  return { ...run, answer: `With all five put right, the check is zero in every year. Net income in 2031 is ${$('net_income', 2031)}, and the page you were given said ${bad.$('net_income', 2031)}.` };
}

export const models: ModelTask[] = [
  {
    id: 'acct.five-years', kind: 'test', title: 'Three statements in an hour', blurb: 'Five years of income statement, cash flow and balance sheet, with a loan and a revolver.',
    skills: ['acct.link', 'acct.cf', 'acct.debt'], level: 3, minutes: 60, from: 'dana',
    note: 'Larkspur makes pet food and is building a second plant, so the first two years cost a lot of money. The Inputs sheet has everything you need, and the Model sheet has the rows. Fill in 2027 to 2031.\n\n- Interest runs on what was owed as the year began, for both loans.\n- The term loan goes down by the same amount every year.\n- Cash may not end a year below the minimum. The revolver covers whatever is missing, and it has no limit. When there is cash above the minimum, the revolver is repaid first.\n- Dividends are a share of net income. Goodwill and common stock do not change.\n- Lines that take cash are minuses on the cash flow statement.\n- A year has 365 days.\n\nBuild 2027 from top to bottom, then fill right. Cash and the revolver need each other, so leave those for last. The check at the bottom is already there.',
    make: test,
    say: 'I build one year first and copy it across. Income statement down to EBIT, then interest on opening balances, tax and net income. The cash flow statement starts from net income, adds depreciation back, takes the change in each working capital line, then capital spending and debt. The revolver comes last: it covers any shortfall against minimum cash, and it is repaid when there is a surplus. Closing cash goes to the balance sheet, and if the check is zero in every year, the three statements are linked.',
  },
  {
    id: 'acct.unbalanced', kind: 'fix', title: 'The balance sheet does not balance', blurb: 'Five mistakes in a three-statement model. The check finds some of them, and you have to find the rest.',
    skills: ['acct.link', 'desk.format'], level: 3, minutes: 15, from: 'theo',
    note: 'I need your eyes. This is the Larkspur model, and three people worked on it last night. The check at the bottom is off in some years, and I found out ten minutes before Dana wants it.\n\nThere are five mistakes, all in single cells. Start where the check starts to be wrong and work back from there. But do not stop when it says zero. A model can balance and still be wrong, and three of these are that kind. Read across each row and ask which year does not belong.',
    make: careless,
    say: 'I start with the first year in which the check is off, because one mistake carries forward. The size helps: if the gap equals a line on the page, that line is missing, and if it is twice a line, a sign is wrong. Then I read across each row for the formula that differs from its neighbors, and for numbers typed over formulas. A balanced model can still be wrong, so I also look at growth and margins over time and ask whether I believe them.',
  },
];
