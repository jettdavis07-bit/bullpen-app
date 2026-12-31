/** When a sale and a cost count, whatever the cash is doing, and the four places a balance sheet keeps the wait. */
import { range } from '~/core/num';
import { $, ask, dial, keep, moved, options, out, play, scene, solution, step, text, type Lesson } from './_kit';

const SOLD = 24, MONTHS = 12;
/** A year of membership, paid up front, with so many months of it used when the year ends. Tax is left out. */
const used = (amount: number, months: number) => moved('subscription', { amount, months, tax: 0 });

export const lesson: Lesson = {
  id: 'acct.accrual',
  title: 'The gym took in $24m on New Year’s Eve. How much did it earn?',
  blurb: 'When a sale counts, when a cost counts, and where the wait in between is kept.',
  minutes: 6,
  steps: [
    text('It is December 31. Juniper Fitness is running a New Year offer, and by midnight members have paid $24m for all of next year. The owner is on the phone. “Best year we ever had,” he says.\n\nThe accountant is looking at the same bank account. “Those payments add nothing to this year’s sales,” she says. “Nothing at all.”'),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'Who is right?',
      options: options('The accountant. Nobody has used the gym for it yet.', 'The members paid for next year, and next year has not started.', [
        ['The owner. The money is in the bank.', 'It is, and the gym still owes twelve months of service for it.'],
        ['The owner. Nobody can ask for a refund.', 'Even then, the gym has to stay open for twelve months before it has done what it was paid for.'],
        ['Half each. It was sold this year and used next year.', 'Selling a membership earns nothing yet. Each month the gym is open earns a twelfth of it.'],
      ]),
      solution: solution('The accountant is right. None of the $24m is this year’s [[revenue]].', [
        step('Revenue counts when a company does what it was paid for. Things go into the books when they happen, whatever the cash is doing. That is [[accrual accounting]].'),
        step('Until then, the gym owes its members a year of service. That goes on the balance sheet as a liability called [[deferred revenue]]. It is not debt. The gym pays it off by being open, and it pays no interest on it.'),
      ]),
    }),
    play({
      title: 'Sell it sooner',
      text: 'The year still ends on December 31. You choose how much members pay, and how many months of the gym they have had by then.',
      dials: [dial('amount', 'Paid by members', 'usdm', SOLD, [12, 60, 12], 0), dial('months', 'Months they have had by December 31', 'int', 0, [0, MONTHS, 1])],
      work: (v) => {
        const x = used(v.amount, v.months), at = range(MONTHS + 1).map((m) => (m <= v.months ? used(v.amount, m) : () => 0));
        return {
          out: [out('Cash from members', x('bs.cash')), out('Revenue this year', x('is.revenue'), { strong: true }), out('Still owed to members', x('bs.deferredRevenue'))],
          say: !v.months ? `The gym has all ${$(v.amount)}, and it has done nothing for it yet.` : v.months < MONTHS ? `The gym has been open for ${v.months} of the 12 months, so ${$(x('is.revenue'))} of the ${$(v.amount)} is earned.` : 'All twelve months are done, so every dollar is earned and nothing is owed.',
          chart: { kind: 'stack', title: 'The same money, by months of service given', labels: range(MONTHS + 1).map(String), series: [{ name: 'Earned', values: at.map((y) => y('is.revenue')) }, { name: 'Still owed', values: at.map((y) => y('bs.deferredRevenue')) }], unit: 'usdm' },
        };
      },
      goal: {
        text: 'Get this year’s revenue to exactly $30m.',
        done: (v) => Math.abs(used(v.amount, v.months)('is.revenue') - 30) < 1e-6,
        hint: 'More cash does nothing by itself. Try it with zero months, then give the members some months.',
        after: 'Cash moved with the first dial alone. Revenue needed both, because the gym only earns the money by being open.',
      },
    }),
    scene(
      ['theo', 'Costs work the same way. The cleaners worked all of December, and they get paid on January 5. Their December pay is a December cost.'],
      ['renata', 'No cash left in December. How can it be a cost?'],
      ['theo', 'The work is done and the gym owes them for it.'],
      ['dana', 'Ask two questions. Has it happened? Has the cash moved? When the answers are different, the balance sheet holds the difference until they agree. For work and services there are four places it can wait.'],
    ),
    ask({
      kind: 'match',
      prompt: 'Five things happen at the gym in December. Where does each one wait on December 31?',
      pairs: [
        { left: 'Members pay for next year', right: 'Deferred revenue: service it owes' },
        { left: 'A team trains there and pays in January', right: 'Accounts receivable: money it is owed' },
        { left: 'The gym pays next year’s insurance', right: 'Prepaid expenses: paid for, not used' },
        { left: 'Cleaners work and are paid in January', right: 'Accrued expenses: money it owes' },
        { left: 'A visitor pays and works out', right: 'Nowhere: it is all done' },
      ],
      hints: ['Ask who is waiting. If the gym is waiting for something, it is something the gym owns.', 'If somebody else is waiting for the gym, it is something the gym owes.'],
      solution: solution('Two of the four are things the gym owns, and two are things it owes.', [
        step('Cash came first and the work comes later: [[deferred revenue]]. The work came first and the cash comes later: [[accounts receivable]].'),
        step('The gym paid first and uses it later: [[prepaid expenses]]. The gym used it first and pays later: [[accrued expenses]].'),
      ]),
    }),
    ask({
      kind: 'rapid', seconds: 70,
      prompt: 'Quick ones, in millions of dollars. The year ends on December 31. How much counts **this year**?',
      items: [
        { ask: 'A customer pays $12m on October 1 for a year of service. Revenue?', answer: 3, unit: 'usdm' },
        { ask: '$5m of goods are delivered in December. The customer pays in February. Revenue?', answer: 5, unit: 'usdm' },
        { ask: 'A $10m deposit comes in for a machine that ships in March. Revenue?', answer: 0, unit: 'usdm' },
        { ask: 'On July 1 the company pays $24m for a year of insurance. Cost?', answer: 12, unit: 'usdm' },
        { ask: 'December wages of $2m are paid in January. Cost?', answer: 2, unit: 'usdm' },
        { ask: 'A $30m contract is signed in December. The work starts in January. Revenue?', answer: 0, unit: 'usdm' },
      ],
      solution: solution('$3m, $5m, nothing, $12m, $2m, nothing.', [
        step('October, November and December are 3 of the 12 months, so $3m of the $12m is earned. Half of the insurance year is used up by December 31, so half of the $24m is a cost.'),
        step('The delivered goods and the December wages count in full, because the goods and the work were done in December.'),
        step('The deposit and the contract count for nothing yet. The machine has not shipped and the work has not started.'),
      ]),
    }),
    ask({
      kind: 'recall', talk: 25, seconds: 50,
      prompt: 'Call the owner back. Tell him, in words he would use, why the $24m is not revenue yet and when it will be.',
      points: [
        { id: 'owes', must: true, text: 'The gym has been paid and has not done anything for the money yet. It owes those members a year.' },
        { id: 'when', must: true, text: 'It earns a twelfth, $2m, in each month it is open next year.' },
        { id: 'cash', text: 'The cash is real. It is in the bank, and it is on this year’s cash flow statement.' },
        { id: 'name', text: 'Until it is earned it sits on the balance sheet as deferred revenue.' },
      ],
      solution: solution('The cash is yours to use, and you still owe those members a year of the gym. You earn the money by being open, $2m each month. By next December all $24m will be revenue. Until then your balance sheet lists it as something you owe, called deferred revenue.', [step('Twelve months of service for $24m is $2m a month.', '24 / 12 = 2')]),
      follow: [{ ask: 'What if a member is refunded in March?', answer: 'The months already used stay as revenue. The rest was still owed, so paying it back lowers cash and deferred revenue together and does not touch profit.' }],
    }),
    keep('A sale counts when the work is done, and a cost counts when the thing is used. When the cash comes earlier or later, the balance sheet holds the difference until the two meet.'),
  ],
};
