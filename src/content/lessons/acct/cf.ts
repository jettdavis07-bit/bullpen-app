/** Why profit and the bank account disagree, in three sections. */
import { totalCf } from '~/finance/statements';
import { $, ask, companyName, dial, fact, facts, field, keep, options, out, play, scene, solution, step, text, trap, type Lesson } from './_kit';

const START = { profit: 50, owed: 12, machines: 45 }, DEPRECIATION = 20, REPAID = 5;
const year = (v: Record<string, number>) => totalCf({ netIncome: v.profit, da: DEPRECIATION, receivables: -v.owed, capex: -v.machines, debtRepaid: -REPAID });
const last = year(START);
const line = (v: Record<string, number>) => ({
  kind: 'waterfall' as const, unit: 'usdm' as const,
  steps: [{ label: 'Net income', value: v.profit, total: true }, { label: 'Depreciation', value: DEPRECIATION }, { label: 'Unpaid bills', value: -v.owed }, { label: 'Machines', value: -v.machines }, { label: 'Loan repaid', value: -REPAID }, { label: 'Change in cash', value: year(v).change, total: true }],
});

export const lesson: Lesson = {
  id: 'acct.cf',
  title: 'Profit was $50m. Why did cash go up by only $8m?',
  blurb: 'From net income to the bank account, in three sections.',
  minutes: 6,
  steps: [
    text('The founder of Kestwick Controls is on the phone. “We made $50m last year. I just looked at the bank account, and it is up by $8m. Who has the rest?”\n\nNobody took it. Profit counts what was earned and what was used up. The bank account counts what came in and what went out. The [[cash flow statement]] is the page that takes you from one to the other.'),
    ask({
      kind: 'choice', many: true, seconds: 40,
      prompt: 'Which of these leave the company with less cash than its profit says?',
      options: [
        { text: 'Customers have not paid $12m of their bills yet', correct: true, why: 'Those sales are already in profit. The cash has not arrived.' },
        { text: 'It bought $45m of new machines', correct: true, why: 'The cash has left. Profit will only feel it over the years the machines run.' },
        { text: 'It paid back $5m of its loan', correct: true, why: 'Handing back borrowed money uses cash, and it is never a cost.' },
        { text: 'It recorded $20m of depreciation', why: 'This one works the other way. It lowers profit, and nobody is paid.' },
        { text: 'It paid the bank $6m of interest', why: 'Interest takes profit and cash down together, so it leaves no gap between them.' },
      ],
      solution: solution('The unpaid bills, the machines and the loan repayment.', [step('Ask two things about each one. Did cash move? Did profit move? There is a gap when only one of them did.'), step('Depreciation also makes a gap, in the other direction: profit moved and cash did not.')]),
    }),
    {
      type: 'show',
      text: 'Put them in a row and the founder has an answer.',
      block: { type: 'chart', chart: line(START) },
      after: `The statement sorts these into three sections.\n\n- **Operating** is running the business. Profit, plus the depreciation nobody was paid for, less the bills nobody has settled: it brought in ${$(last.cfo)}.\n- **Investing** is buying things that last. It used ${$(-last.cfi)}.\n- **Financing** is money to and from lenders and owners. It used ${$(-last.cff)}.`,
    },
    play({
      title: 'Can it lose money and still have more cash?',
      text: `This is the same year, and now you decide how it went. Depreciation stays at ${$(DEPRECIATION)} and the loan repayment at ${$(REPAID)}.`,
      dials: [dial('profit', 'Net income', 'usdm', START.profit, [-30, 50, 5], 0), dial('owed', 'New bills customers have not paid', 'usdm', START.owed, [0, 40, 4], 0), dial('machines', 'New machines', 'usdm', START.machines, [0, 60, 5], 0)],
      work: (v) => {
        const now = year(v), made = v.profit > 0 ? 'made a profit' : v.profit < 0 ? 'lost money' : 'broke even', has = now.change > 0 ? 'more cash than' : now.change < 0 ? 'less cash than' : 'the same cash as';
        return {
          out: [out('Cash from operating', now.cfo), out('Cash from investing', now.cfi), out('Cash from financing', now.cff), out('Change in cash', now.change, { strong: true })],
          say: `The company ${made} and has ${has} it started with.`,
          chart: line(v),
        };
      },
      goal: {
        text: 'Make the company lose money and still end the year with more cash.',
        done: (v) => v.profit < 0 && year(v).change > 0,
        hint: 'Depreciation is $20m whatever you do, and nobody is paid for it. How big a loss can that cover?',
        after: 'The loss counts $20m of depreciation that nobody was paid for. Put that back and a small loss still brings in cash, as long as the company buys very little. That cannot last, because machines wear out.',
      },
    }),
    scene(
      ['renata', 'Can a profitable company go bankrupt?'],
      ['hollis', 'I have seen it. Every order made money, and customers took ninety days to pay. Wages were due every second Friday.'],
      ['dana', 'When someone asks you, say why. The gap between profit and cash is nearly always one of four things: costs nobody was paid for, money waiting in stock or in unpaid bills, things bought to last, or money moved to and from lenders and owners.'],
    ),
    ask({
      kind: 'order', first: 'Top', last: 'Bottom', seconds: 50,
      prompt: 'Build the statement. Put these in order from top to bottom.',
      items: ['Net income', 'Depreciation, added back', 'Bills customers have not paid, taken off', 'Cash from operating', 'New machines', 'Loan repaid', 'Change in cash'],
      hints: ['It starts at profit and ends at the bank account.', 'Operating comes first, then investing, then financing.'],
      solution: solution('Net income, the two adjustments, cash from operating, then investing, then financing, then the change in cash.', [step('Within operating, costs that used no cash come first. Changes in what is owed come after them.'), step('New machines are investing. The loan is financing.')]),
    }),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'Kestwick paid $6m of interest to the bank. Which section is it in?',
      options: options('Operating', 'It is already inside net income, at the top of this section.', [
        ['Financing', 'The loan itself is here. US rules keep the interest with the running of the business.'],
        ['Investing', 'This section is for things the company buys to use or to hold.'],
        ['It is not on the statement', 'It is there, hidden inside net income.'],
      ]),
      solution: solution('Operating. It came off on the way to net income, so nothing more has to be done with it.', [step('Interest paid is a cost of the year, so US rules count it in operating. Borrowing and repaying the loan are financing.'), step('Under [[IFRS]], most companies have to show interest paid under financing from 2027, so check before you compare two companies.')]),
    }),
    ask((rng) => {
      const p = { profit: rng.step(20, 90, 5), da: rng.step(10, 40, 5), owed: rng.step(4, 30, 2), capex: rng.step(20, 80, 5), loan: rng.step(10, 40, 5), dividend: rng.step(4, 20, 2) };
      const cf = totalCf({ netIncome: p.profit, da: p.da, receivables: -p.owed, capex: -p.capex, debtIssued: p.loan, dividends: -p.dividend });
      return {
        kind: 'number', seconds: 80,
        prompt: `One more founder on the phone. This is the year at ${companyName(rng, 'industrial')}.`,
        show: [facts([fact('Dividend paid', p.dividend, 'usdm', 0), fact('Depreciation', p.da, 'usdm', 0), fact('New machines', p.capex, 'usdm', 0), fact('Net income', p.profit, 'usdm', 0), fact('New loan', p.loan, 'usdm', 0), fact('Bills customers have not paid', p.owed, 'usdm', 0)])],
        fields: [
          field('cfo', 'Cash from operating', cf.cfo, 'usdm', { traps: [trap(cf.cfo + 2 * p.owed, 'You added the unpaid bills. That cash has not arrived, so it comes off.'), trap(cf.cfo - 2 * p.da, 'You took off the depreciation. Net income already has it taken off, and nobody was paid, so it goes back.')] }),
          field('change', 'Change in cash', cf.change, 'usdm', { traps: [trap(cf.change - 2 * p.loan, 'You took off the new loan. Borrowing brings cash in.'), trap(cf.change + p.dividend, 'You left out the dividend. It is cash paid to the owners.')] }),
        ],
        hints: ['Operating is net income, the depreciation and the unpaid bills.', 'Then take off the machines and the dividend, and add the loan.'],
        solution: solution(`Operating brought in ${$(cf.cfo)}, and cash ${cf.change > 0 ? `went up by ${$(cf.change)}` : cf.change < 0 ? `went down by ${$(-cf.change)}` : 'did not change'}.`, [
          step('Operating: net income, plus the depreciation, less the unpaid bills.', `${p.profit} + ${p.da} - ${p.owed} = ${cf.cfo}`),
          step('Investing: the machines used cash.'), step('Financing: the loan brought cash in and the dividend took some out.', `${p.loan} - ${p.dividend} = ${cf.cff}`),
          step('Add the three.', `${cf.cfo} - ${p.capex} ${cf.cff < 0 ? '-' : '+'} ${Math.abs(cf.cff)} = ${cf.change}`),
        ]),
      };
    }),
    keep('The cash flow statement starts at profit and explains the gap: what running the business brought in, what it bought to last, and what lenders and owners put in or took out.'),
  ],
};
