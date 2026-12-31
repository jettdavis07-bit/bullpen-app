/** From sales to profit: put the costs in their places, then find out which profits notice a change. */
import { same } from '~/core/num';
import { totalIs } from '~/finance/statements';
import type { IncomeStatement } from '~/finance/types';
import { $, ask, companyName, dial, fact, facts, field, keep, out, play, scale, scene, solution, step, text, trap, until, whole, type Lesson, type Rng } from './_kit';

/** A year at the soup company. A loss is not taxed. */
function year({ price, making, interest }: Record<string, number>): IncomeStatement {
  const p = { revenue: 100 * (1 + price), cogs: making, sga: 22, depreciation: 4, interestExpense: interest };
  return totalIs({ ...p, taxCurrent: Math.max(0, totalIs(p).preTax) * 0.25 });
}
const START = { price: 0, making: 60, interest: 4 }, last = year(START);
const LADDER = [['Revenue', 'revenue'], ['Gross profit', 'grossProfit'], ['EBITDA', 'ebitda'], ['EBIT', 'ebit'], ['Pre-tax income', 'preTax'], ['Net income', 'netIncome']] as const;

const another = (rng: Rng): IncomeStatement => until(rng, (r) => {
  const revenue = r.step(200, 600, 50), p = { revenue, cogs: revenue * r.pick([0.5, 0.6]), sga: revenue * r.pick([0.2, 0.24]), depreciation: r.step(4, 20, 2), interestExpense: r.step(2, 14, 2) };
  return totalIs({ ...p, taxCurrent: totalIs(p).preTax * 0.25 });
}, (is) => whole(is.sga, is.netIncome));

export const lesson: Lesson = {
  id: 'acct.is',
  title: 'Sales were $100m. Where did the other $92.5m go?',
  blurb: 'An income statement from top to bottom, and which profit notices what.',
  minutes: 7,
  steps: [
    text('Harlow Foods makes soup. Last year stores paid it $100m, and when the year was over there was $7.5m of profit to show for it. The owner asks you one thing: where did the other $92.5m go?\n\nThe [[income statement]] answers that. It starts with everything the company sold and takes the costs off in a set order, one kind at a time.'),
    ask({
      kind: 'sort',
      prompt: 'Here is some of what Harlow paid for last year. Where does each one go?',
      bins: [{ id: 'cogs', label: 'Making the soup' }, { id: 'sga', label: 'Running the company' }, { id: 'below', label: 'Interest and tax' }, { id: 'off', label: 'Does not go on it' }],
      cards: [
        { text: 'Tomatoes, salt and cans', bin: 'cogs', why: 'No tomatoes, no soup. What it takes to make the thing that was sold is called cost of goods sold.' },
        { text: 'Pay for the people on the canning line', bin: 'cogs', why: 'Pay goes here when the work makes the product.' },
        { text: 'Pay for the finance team', bin: 'sga', why: 'Also pay, in a different place. These people run the company and never touch the soup.' },
        { text: 'Television ads', bin: 'sga', why: 'Selling the soup is part of running the company.' },
        { text: 'Interest on the bank loan', bin: 'below', why: 'The price of borrowing. It comes off near the bottom.' },
        { text: 'Paying back $5m of the loan', bin: 'off', why: 'Handing back borrowed money is not a cost, just as borrowing it was not a sale.' },
        { text: 'A new $20m canning machine, paid for in cash', bin: 'off', why: 'It will run for years, so the $20m does not go on. A part of it does each year, as depreciation.' },
      ],
      solution: solution('Ask what the money was for: making the product, running the company, or paying the lender and the government.', [step('Tomatoes, cans and the canning line make the soup. The finance team and the ads run the company. Interest pays the lender.'), step('Repaying a loan and buying a machine use cash, and neither one is a cost of the year.')]),
    }),
    {
      type: 'show',
      text: 'Here is the whole year. Read down the page: every total is a profit, and each one has its own name.',
      block: {
        type: 'table', title: 'Harlow Foods, last year', head: ['$ in millions', ''], totals: [2, 4, 6, 8, 10],
        rows: [['Revenue', last.revenue], ['Cost of goods sold', -last.cogs], ['Gross profit', last.grossProfit], ['SG&A', -last.sga], ['EBITDA', last.ebitda], ['Depreciation', -last.depreciation], ['EBIT', last.ebit], ['Interest', -last.interestExpense], ['Pre-tax income', last.preTax], ['Tax', -last.taxCurrent], ['Net income', last.netIncome]],
      },
      after: '[[SG&A]] is the cost of running the company: offices, ads, salaries. [[EBITDA]] is earnings before interest, taxes, depreciation and amortization. The name is the definition: it is the profit before those four come off.\n\n> note: Real companies often fold depreciation into the cost lines above. Then you find it on the cash flow statement. For years that begin after December 15, 2026, US public companies also have to say in a note how much of it sits in each cost line.',
    },
    ask({
      kind: 'choice', fixed: true, seconds: 30,
      prompt: 'The owner wants to charge 10% more for every can. Suppose stores buy just as many. How much more profit does Harlow make?',
      options: scale(['10% more', '25% more', '50% more', 'Twice as much'], 3, [
        'Revenue goes up 10%. The costs do not, so profit goes up by much more.',
        'Look at the table again. How big is an extra $10m next to $10m of pre-tax income?',
        'You are on the right track. The extra $10m is as large as all of last year’s pre-tax income.',
        'An extra $10m comes in, and making the soup costs the same as before.',
      ]),
      solution: solution('Net income doubles, from $7.5m to $15m.', [step('Ten percent more on $100m of sales is $10m. The same number of cans costs the same to make, so all of it reaches pre-tax income.', '10 + 10 = 20'), step('A quarter goes in tax.', '20 * (1 - 25%) = 15')]),
    }),
    play({
      title: 'Where does a change land?',
      text: 'Set the price 10% higher to check your answer. Then put it back and try the other two. Watch which lines move and which stay where they were.',
      dials: [dial('price', 'Change in price', 'pct', START.price, [-0.1, 0.1, 0.01], 0), dial('making', 'Cost of making the soup', 'usdm', START.making, [50, 70, 1], 0), dial('interest', 'Interest on the loan', 'usdm', START.interest, [0, 8, 1], 0)],
      work: (v) => {
        const now = year(v), first = LADDER.find(([, f]) => !same(now[f], last[f]))?.[0];
        return {
          out: LADDER.map(([label, f]) => out(label, now[f], { strong: f === 'netIncome' })),
          say: !first ? 'Every line is where it was last year.' : now.preTax < 0 ? 'The company loses money, so there is no tax to pay.' : first === 'Revenue' ? 'Revenue is the first line to move, and the profits under it follow.' : `${first} is the first line to move. Everything above it is where it was.`,
        };
      },
      goal: {
        text: 'Raise net income to $9m and leave EBITDA at exactly $18m.',
        done: (v) => same(year(v).ebitda, last.ebitda) && year(v).netIncome > 8.999,
        hint: 'Find the cost that comes off after EBITDA.',
        after: 'Only the interest can do that. It comes off further down than EBITDA, so EBITDA never sees it. Two companies with very different loans can have the same EBITDA.',
      },
    }),
    scene(
      ['renata', 'EBITDA ignores the loan. So why does everyone quote it?'],
      ['theo', 'Because the loan was the owner’s choice. Someone buying the company would pay it off and set up their own. What the soup earns before any loan is what the buyer is really getting.'],
      ['dana', 'It ignores the machines too, and those wear out. Quote EBITDA, and know what it leaves out.'],
    ),
    ask({
      kind: 'match',
      prompt: 'Each of these happens on its own. Which profit is the first one to fall?',
      pairs: [
        { left: 'Tomatoes cost more', right: 'Gross profit' },
        { left: 'The head office moves somewhere more expensive', right: 'EBITDA' },
        { left: 'A new machine starts work, so depreciation goes up', right: 'EBIT' },
        { left: 'The bank raises the interest rate', right: 'Pre-tax income' },
        { left: 'The government raises the tax rate', right: 'Net income' },
      ],
      hints: ['Find the line the cost sits on. The first total under it is the first to fall.'],
      solution: solution('Find the line the cost sits on. The first total under it falls first.', [step('Tomatoes are cost of goods sold, right above gross profit. Office rent is SG&A, right above EBITDA.'), step('Depreciation sits between EBITDA and EBIT. Interest sits between EBIT and pre-tax income. Tax is the last cost of all.')]),
    }),
    ask((rng) => {
      const is = another(rng);
      return {
        kind: 'number', seconds: 90,
        prompt: `Now build one yourself. This is last year at ${companyName(rng, 'consumer')}. The tax rate is 25%.`,
        show: [facts([fact('Paying the lenders', is.interestExpense, 'usdm', 0), fact('Making what it sold', is.cogs, 'usdm', 0), fact('Depreciation', is.depreciation, 'usdm', 0), fact('Sales', is.revenue, 'usdm', 0), fact('Running the company', is.sga, 'usdm', 0)])],
        fields: [
          field('gross', 'Gross profit', is.grossProfit, 'usdm'),
          field('ebitda', 'EBITDA', is.ebitda, 'usdm', { traps: [trap(is.ebit, 'You took off depreciation. EBITDA is the profit before it.')] }),
          field('net', 'Net income', is.netIncome, 'usdm', { traps: [trap(is.preTax, 'That is before tax. A quarter of it still has to come off.'), trap(is.ebit * 0.75, 'You taxed EBIT. The interest comes off first.')] }),
        ],
        hints: ['Start with sales. Take off the cost of making it, then the cost of running the company.', 'Then depreciation, then interest, then a quarter for tax.'],
        solution: solution(`Gross profit is ${$(is.grossProfit)}, EBITDA is ${$(is.ebitda)} and net income is ${$(is.netIncome)}.`, [
          step('Sales less the cost of making them.', `${is.revenue} - ${is.cogs} = ${is.grossProfit}`), step('Less the cost of running the company.', `${is.grossProfit} - ${is.sga} = ${is.ebitda}`),
          step('Less depreciation and interest.', `${is.ebitda} - ${is.depreciation} - ${is.interestExpense} = ${is.preTax}`), step('Less a quarter for tax.', `${is.preTax} - ${is.taxCurrent} = ${is.netIncome}`),
        ]),
      };
    }),
    keep('A cost lowers every profit under it and none above it. The name of a profit tells you which costs have come off so far.'),
  ],
};
