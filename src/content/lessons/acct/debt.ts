/** Two bakeries with the same ovens and the same yearly payment: one borrowed to buy them, and one rents. */
import { sum } from '~/core/num';
import { annuity, loanSchedule } from '~/finance/tvm';
import { $, ask, dial, keep, moved, options, out, play, scene, solution, statements, step, text, type Lesson, type Line } from './_kit';

/** The ovens cost $100m and fetch $50m after five years. Either bakery makes $60m a year before it pays for them. */
const OVENS = 100, AFTER = 50, YEARS = 5, MAKES = 60, START = { year: 1, rate: 0.06 };

/** The loan leaves $50m to pay at the end, which selling the ovens covers. So the yearly payment is what it costs to use the ovens for five years, and the rent is the same. */
function year({ year: n, rate }: { year: number; rate: number }) {
  const loan = loanSchedule({ amount: OVENS, rate, years: YEARS, perYear: 1, balloon: AFTER }), row = loan.rows[n - 1], paid = loan.payment, principal = paid - row.interest;
  const parts = [moved('loan-payment', { principal, interest: row.interest, tax: 0 }), moved('depreciation-up', { amount: (OVENS - AFTER) / YEARS, tax: 0 })];
  const rents = moved('operating-lease', { rent: paid, years: YEARS - n + 1, rate, tax: 0 }, 1), buys = (line: Line) => sum(parts.map((x) => x(line)));
  return {
    paid, interest: row.interest, principal, worn: buys('is.depreciation'),
    buys: { ebitda: MAKES + buys('is.ebitda'), preTax: MAKES + buys('is.preTax'), owes: row.opening - principal },
    rents: { ebitda: MAKES + rents('is.ebitda'), preTax: MAKES + rents('is.preTax'), owes: n < YEARS ? annuity(paid, rate, YEARS - n) : 0 },
  };
}
const first = year(START), size = (x: number) => $(Math.round(x * 10) / 10);

export const lesson: Lesson = {
  id: 'acct.debt',
  title: `Same ovens, same payments. Why is one EBITDA ${$(Math.round(first.paid))} lower?`,
  blurb: 'A loan and a lease side by side, and where each payment lands on the statements.',
  minutes: 6,
  steps: [
    text(`Two bakery chains need the same ovens. The ovens cost ${$(OVENS)} and can be sold for ${$(AFTER)} after five years.\n\n**Alder** borrows ${$(OVENS)} at 6% and buys them. In five years it will sell them and use the money to pay off the last ${$(AFTER)} of the loan.\n\n**Elgin** rents the same ovens for five years and then gives them back.\n\nBoth pay ${size(first.paid)} a year, and both make ${$(MAKES)} a year before paying for the ovens. Alder reports [[EBITDA]] of ${$(MAKES)}. Elgin reports ${size(first.rents.ebitda)}.`),
    ask({
      kind: 'choice', seconds: 40,
      prompt: `Start with the loan. A classmate writes four lines about Alder’s first payment of ${size(first.paid)}: ${size(first.interest)} of interest, and ${size(first.principal)} that pays down the loan. One line is wrong. Which one?`,
      options: options(`The income statement shows a cost of ${size(first.paid)}`, `Only the ${size(first.interest)} of interest is a cost. The rest gives back borrowed money, and that never touches the income statement.`, [
        [`The interest is in cash from operating, inside net income`, 'This line is right. Interest came off on the way to net income, at the top of the cash flow statement.'],
        [`The other ${size(first.principal)} is under financing, as debt repaid`, 'This line is right. Money to and from lenders is financing.'],
        [`On the balance sheet, the loan is ${size(first.principal)} smaller`, 'This line is right. Interest is the price of the loan, so only the rest makes it smaller.'],
      ]),
      solution: solution(`The first one. Only the ${size(first.interest)} of interest is a cost.`, [
        step('Interest is the price of using the money for a year.', '$100m * 6% = $6m'),
        step('The rest hands back money that was never income when it came in, so it is no cost when it goes out. It lowers cash and the loan together.'),
      ]),
    }),
    play({
      title: 'The two bakeries, year by year',
      text: 'Move through the five years. You can change the interest rate too. The company that rents the ovens out has to pay for its money as well, so the rent moves with it.',
      dials: [dial('year', 'Year', 'int', START.year, [1, YEARS, 1]), dial('rate', 'Interest rate', 'pct', START.rate, [0.02, 0.1, 0.01], 0)],
      work: (v) => {
        const y = year({ year: v.year, rate: v.rate }), { buys, rents } = y, costs = size(y.worn + y.interest), rent = size(y.paid);
        return {
          out: [out('EBITDA, Alder buys', buys.ebitda), out('EBITDA, Elgin rents', rents.ebitda), out('Profit before tax, Alder', buys.preTax, { strong: true }), out('Profit before tax, Elgin', rents.preTax)],
          table: {
            type: 'table', head: ['$ in millions', 'Alder', 'Elgin'], totals: [4],
            rows: [['Rent', 0, y.paid], ['Wear on the ovens', y.worn, 0], ['Interest', y.interest, 0], ['Cash paid this year', y.paid, y.paid], ['Still owed at year end', buys.owes, rents.owes]],
          },
          say: costs === rent ? `Alder’s costs come to ${costs}, about the same as Elgin’s rent.` : `Alder’s costs come to ${costs}, ${buys.preTax < rents.preTax ? 'more' : 'less'} than Elgin’s rent of ${rent}.`,
        };
      },
      goal: {
        text: 'Find a year in which Alder shows the higher profit.',
        done: (v) => { const y = year({ year: v.year, rate: v.rate }); return y.buys.preTax > y.rents.preTax; },
        hint: 'Interest is charged on what is still owed. When does Alder owe the least?',
        after: 'Alder owes the most at the start, so its interest is highest then, and it shrinks every year. Elgin’s rent stays level. Over all five years the two show the same total cost, because they paid the same cash.',
      },
    }),
    scene(
      ['renata', 'So on EBITDA, Alder looks better for five years running. Is it?'],
      ['theo', 'It has the same ovens and pays the same cash. EBITDA is measured before wear and before interest, so it misses everything Alder pays for its ovens. Rent is a running cost, so EBITDA sees all of Elgin’s.'],
      ['dana', 'Then finish the job when you compare them. Alder’s loan counts as debt. Elgin’s rent is already in its EBITDA, so its lease does not count as debt on top. Do both and you have charged Elgin twice.'],
    ),
    ask({
      kind: 'choice', seconds: 40,
      prompt: `Elgin tears up its lease and signs a new one for ten years, which is as long as the ovens will last. What does that do to its EBITDA?`,
      options: options('It goes up, to the same as Alder’s', 'Renting something for its whole life is close to buying it with a loan, and the books show it that way.', [
        ['It stays where it is, because rent is rent', 'It would, for a lease that ends long before the ovens wear out.'],
        ['It goes down, because the lease is twice as long', 'A longer lease adds years of payments. It does not make one year cost twice as much.'],
        ['It goes to zero until the ten years are over', 'Elgin still sells the same bread every day.'],
      ]),
      solution: solution('It goes up. The new lease is a [[finance lease]], and its cost comes off below EBITDA.', [
        step('The old one was an [[operating lease]]: one rent cost, inside EBITDA. That is how US rules treat renting something for a part of its life.'),
        step('A finance lease splits into wear, shown as [[amortization]], and interest. Both come off after EBITDA. The part of each payment that is not interest goes under financing.'),
        step('So it counts as debt, like Alder’s loan. Under [[IFRS]], almost every lease is shown this way.'),
      ]),
    }),
    ask((rng) => statements(rng, 'loan-payment')),
    keep('Interest is a cost, and paying back the loan is not. Rent comes off EBITDA and a loan never does, so before you compare two companies, find out who rents.'),
  ],
};
