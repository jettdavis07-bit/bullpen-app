/** A company that does not change in five years, bought and sold at the same price: where the gain comes from, and what the loan does when things go wrong. */
import { runLbo } from '~/finance/lbo';
import { $, ask, dial, fact, facts, field, keep, oneLoan, out, play, scale, scene, solution, step, text, times, trap, until, whole, x, type Lesson, type Rng } from './_kit';

/** It looks after elevators. The loan and the check are the ones in the story; the dials try others. */
const EBITDA = 40, MULTIPLE = 6, PRICE = EBITDA * MULTIPLE, LOAN = 140, REVENUE = 200;
/** Five years and a sale at the multiple paid. EBITDA goes to `later` in the first year and stays there. */
const deal = (loan: number, later = EBITDA) => runLbo({ revenue: REVENUE, ebitda: EBITDA, price: MULTIPLE, debt: [oneLoan(loan, 0.08)], plan: { margin: later / REVENUE, capex: 0.02, depreciation: 0.02 } });
const told = deal(LOAN), PUT = told.opening.sponsor, [first] = told.years, OWED = Math.round(told.exit.debt), BACK = PRICE - OWED;
const whole$ = { decimals: 0 } as const, twice = { unit: 'x', decimals: 2, strong: true } as const;

/** Another buyout, with some growth in it, and numbers that work out in your head. */
const another = (rng: Rng) => until(rng, (r) => {
  const before = r.step(30, 60, 5), after = before + r.pick([5, 10, 15, 20]), multiple = r.pick([6, 7, 8, 9]), price = before * multiple, loan = before * r.pick([3, 4, 5]), paid = r.step(40, 120, 10);
  return { before, after, multiple, price, loan, paid, put: price - loan, sale: after * multiple, owed: loan - paid, back: after * multiple - loan + paid };
}, (d) => d.owed >= 40 && d.paid !== d.sale - d.price && d.put >= 0.35 * d.price && d.put <= 0.55 * d.price && whole((d.back / d.put) * 10) && d.back / d.put >= 1.6 && d.back / d.put <= 3.4);

export const lesson: Lesson = {
  id: 'lbo.basics',
  title: `Bought for ${$(PRICE)}, sold for ${$(PRICE)}. How did you double your money?`,
  blurb: 'A buyout where nothing about the company changes, and then one where the largest customer leaves.',
  minutes: 9,
  steps: [
    text(`A company that looks after elevators is for sale. Building owners pay it every month, in good years and in bad ones. It makes ${$(EBITDA)} of [[EBITDA]] a year, and the price is six times that, ${$(PRICE)}.\n\nYou work at a [[private equity]] fund. It borrows ${$(LOAN)}, puts in ${$(PUT)} of its own money and buys the company. Then nothing happens. For five years there are the same customers, the same prices and the same ${$(EBITDA)}. In year five the fund sells it for ${$(PRICE)}, exactly what it paid.`),
    ask({
      kind: 'choice', fixed: true, seconds: 30,
      prompt: 'On the day of the sale, the lenders take what they are still owed and the fund keeps the rest. Make a guess: how much does the fund keep?',
      options: scale([`Less than ${$(PUT)}`, `${$(PUT)}, what it put in`, `About ${$(BACK)}`, `All ${$(PRICE)}`], 2, [
        `Interest does cost money. The company paid it out of its own ${$(EBITDA)} a year and still had cash to spare.`,
        'The price did not move, so this is the natural guess. Now ask what the company did with its cash for five years.',
        `The company used its spare cash to pay off the loan. Only ${$(OWED)} of the ${$(LOAN)} is still owed.`,
        `The lenders are paid first, and they are still owed ${$(OWED)}.`,
      ]),
      solution: solution(`About ${$(BACK)}, twice what it put in.`, [
        step(`Every year the ${$(EBITDA)} pays the interest, the tax and some new equipment. What is left pays off part of the loan.`),
        step(`After five years the loan is down from ${$(LOAN)} to about ${$(OWED)}. The rest of the price belongs to the fund.`, `${$(PRICE)} - ${$(OWED)} = ${$(BACK)}`),
      ]),
    }),
    play({
      title: 'What the loan does',
      text: `Here is the same company bought with no loan at all. It makes ${$(EBITDA)} every year whatever you do, and it sells for ${$(PRICE)} in year five. You only decide how much of the price is borrowed.`,
      dials: [dial('loan', 'Loan on the first day', 'usdm', 0, [0, 200, 20], 0)],
      work: ({ loan }) => {
        const { opening, years, exit, moic } = deal(loan), seen = years.slice(0, 5), gone = loan - exit.debt;
        return {
          out: [out('The fund puts in', opening.sponsor, whole$), out('Still owed in year 5', exit.debt, whole$), out('The fund gets back', exit.equity, whole$), out('Times its money', moic!, twice)],
          say: !loan ? `The fund pays for all of it. In five years the company also piles up ${$(exit.cash, 0)} of cash, and that is the whole gain.`
            : exit.debt ? `The company pays off ${$(gone, 0)} of the loan with its own cash. What it no longer owes belongs to the fund.`
            : `The company pays off the whole loan and has ${$(exit.cash, 0)} in the bank. All of that belongs to the fund.`,
          chart: { kind: 'stack', title: 'Who the company belongs to', unit: 'usdm', labels: ['Day 1', ...seen.map((y) => `Year ${y.year}`)], series: [{ name: 'Lenders', values: [loan, ...seen.map((y) => y.debt)] }, { name: 'The fund', values: [opening.sponsor, ...seen.map((y) => PRICE + y.cash - y.debt)] }] },
        };
      },
      goal: {
        text: 'Double the fund’s money. The company will not help you, because it does the same thing every year.',
        done: ({ loan }) => deal(loan).moic! >= 2,
        hint: 'The fund’s result is what it gets back, divided by what it put in. Which of those two can you make much smaller?',
        after: 'The lenders took part of the gain as interest, so the fund gains fewer dollars than it would with no loan. It also put in far fewer, and each of them earned more. Buying a company this way is a [[leveraged buyout]].',
      },
    }),
    {
      type: 'walk', title: 'The whole deal in five lines',
      lines: [
        { say: `**Price.** Six times ${$(EBITDA)} of EBITDA is ${$(PRICE)}.`, math: `${MULTIPLE} * ${EBITDA} = ${PRICE}` },
        { say: `**Who pays.** Lenders put in ${$(LOAN)}. The fund puts in ${$(PUT)}, which is called [[sponsor equity]]. From now on the company owes the loan. The fund does not.` },
        { say: `**Five years.** In the first year, interest takes ${$(first.interest)} of the ${$(EBITDA)}, tax takes ${$(first.tax)}, and new equipment takes ${$(first.capex)}. The other ${$(first.freeCash)} pays off part of the loan, so the next year has less interest. By year five the loan is down to about ${$(OWED)}.`, math: `${EBITDA} - ${first.interest.toFixed(1)} - ${first.tax.toFixed(1)} - ${first.capex.toFixed(0)} = ${first.freeCash.toFixed(1)}` },
        { say: `**Sale.** A buyer pays six times again, ${$(PRICE)}. The lenders take the ${$(OWED)} and the fund keeps ${$(BACK)}.`, math: `${PRICE} - ${OWED} = ${BACK}` },
        { say: `**Return.** ${$(BACK)} on ${$(PUT)} is about twice the money. Doubling in five years is about 15% a year.`, math: `${BACK} / ${PUT.toFixed(0)} = 2.05` },
      ],
    },
    ask((rng) => {
      const d = another(rng);
      return {
        kind: 'number', seconds: 75,
        prompt: 'Now one where the company grows. The fund buys it and sells it five years later at the same multiple. What does the fund get back, and how many times its money is that?',
        show: [facts([fact('EBITDA on the day it buys', d.before, 'usdm'), fact('EBITDA on the day it sells', d.after, 'usdm'), fact('Multiple, both times', d.multiple, 'x'), fact('Loan on the first day', d.loan, 'usdm'), fact('Paid off in five years', d.paid, 'usdm')])],
        fields: [
          field('back', 'The fund gets back', d.back, 'usdm', { traps: [trap(d.sale, 'That is the whole price. The lenders come first, and they are still owed part of the loan.'), trap(d.sale - d.loan, `You took off the whole loan. The company has already paid back ${$(d.paid)} of it.`), trap(d.price - d.owed, 'That uses the EBITDA of the first day. The buyer pays for what the company makes now.')] }),
          field('times', 'Times its money', d.back / d.put, 'x', { traps: [trap(d.back / d.price, 'You divided by the whole price. The fund only paid the part that was not borrowed.'), trap(d.sale / d.put, 'That counts the lenders’ part of the sale as the fund’s.')] }),
        ],
        hints: ['Price first, then the fund’s check. Then the sale, less what is still owed.'],
        solution: solution(`${$(d.back)}, which is ${times(d.back / d.put, 1)} its money.`, [
          step('The price on the first day.', `${d.multiple} * ${$(d.before)} = ${$(d.price)}`),
          step('The part of it that the fund pays.', `${$(d.price)} - ${$(d.loan)} = ${$(d.put)}`),
          step(`The sale, less the ${$(d.owed)} that is still owed.`, `${d.multiple} * ${$(d.after)} - ${$(d.owed)} = ${$(d.back)}`),
          step('What came back, over what went in.', `${$(d.back)} // ${$(d.put)} = ${x(d.back / d.put)}`),
        ]),
      };
    }),
    scene(
      ['renata', 'So the more you borrow, the better it gets. Why does anybody put in their own money?'],
      ['theo', 'Because all of that was with a company that made the same amount every year. The loan stays the same size when the company has a bad year.'],
      ['dana', 'Try one. The elevator company loses its largest customer.'],
    ),
    play({
      title: 'The largest customer leaves',
      text: 'EBITDA drops in the first year and never comes back. A buyer in year five still pays six times EBITDA, for less EBITDA. The loan starts at $200m, where it looked best.',
      dials: [dial('later', 'EBITDA after the customer leaves', 'usdm', EBITDA, [20, 40, 2], 0), dial('loan', 'Loan on the first day', 'usdm', 200, [0, 200, 20], 0)],
      work: ({ later, loan }) => {
        const { exit, opening, moic } = deal(loan, later), put = $(opening.sponsor, 0), back = $(exit.equity, 0);
        return {
          out: [out('It sells for', exit.ev, whole$), out('Still owed in year 5', exit.debt, whole$), out('The fund gets back', exit.equity, whole$), out('Times its money', moic!, twice)],
          say: exit.equity < 0.5 ? `The company sells for ${$(exit.ev, 0)} and owes ${$(exit.debt, 0)}. The lenders take all of it, and the fund’s ${put} is gone.`
            : put === back ? `The fund gets its ${put} back, and nothing for five years of work.`
            : moic! < 1 ? `The fund put in ${put} and gets back ${back}. It lost money.`
            : `The fund put in ${put} and gets back ${back}.`,
        };
      },
      goal: {
        text: 'EBITDA falls to $30m. Find the largest loan at which the fund still gets all its money back.',
        done: ({ later, loan }) => later === 30 && loan === LOAN,
        hint: 'Put EBITDA at $30m first. Then bring the loan down until the fund gets back what it put in.',
        after: `With ${$(LOAN)} the fund just gets its money back. With $200m it loses almost half, and that same loan more than tripled its money when nothing went wrong. Debt makes a good result better and a bad result worse.`,
      },
    }),
    ask({
      kind: 'sort', seconds: 60,
      prompt: 'Lenders want their interest in bad years too. Which of these companies could carry a large loan?',
      bins: [{ id: 'yes', label: 'Could' }, { id: 'no', label: 'Could not' }],
      cards: [
        { text: 'Washes sheets for hospitals, on five-year contracts', bin: 'yes', why: 'Hospitals need clean sheets in every economy, and the contracts say what they will pay.' },
        { text: 'Builds yachts to order', bin: 'no', why: 'In a bad year few people order a yacht. The interest is due all the same.' },
        { text: 'Keeps the books of 3,000 small shops, and few ever leave', bin: 'yes', why: 'The same customers pay every year, and the work takes little equipment.' },
        { text: 'Will launch its first product next year', bin: 'no', why: 'No cash is coming in yet, so nothing can pay the interest.' },
        { text: 'Spends nearly all it makes on new trucks, just to keep going', bin: 'no', why: 'EBITDA looks fine, but the trucks take the cash before the lenders see any.' },
        { text: 'Checks fire alarms in office buildings every year', bin: 'yes', why: 'The work comes back each year, and it takes little equipment.' },
      ],
      solution: solution('The ones whose cash comes in every year and is not already spent.', [
        step('Interest is due every year, so look at what the company makes in a bad one.'),
        step('Then look at what it has to buy to keep going. That cash is gone before any lender is paid.'),
        step('A fund also wants a fair price, something it can improve, and somebody who will want the company in five years.'),
      ]),
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 80,
      prompt: `Your turn, out loud. “Walk me through an LBO.” Use the elevator company: ${$(PRICE)}, with ${$(LOAN)} of it borrowed.`,
      points: [
        { id: 'buy', must: true, text: 'A fund buys a company with some of its own money and a loan that the company owes.' },
        { id: 'pay', must: true, text: 'For about five years, the company’s own cash pays the interest and pays off part of the loan.' },
        { id: 'sell', must: true, text: 'The fund sells. The lenders get what they are still owed, and the fund keeps the rest.' },
        { id: 'return', text: 'It ends with a return: about twice the money in five years, or 15% a year.' },
      ],
      solution: solution(`A fund buys a company, partly with borrowed money, and sells it after about five years. Say it pays ${$(PRICE)}, six times EBITDA of ${$(EBITDA)}. It borrows ${$(LOAN)} and puts in ${$(PUT)}. The company’s cash pays the interest and pays off the loan, down to about ${$(OWED)}. Even at the same ${$(PRICE)}, the fund keeps ${$(BACK)}. That is twice its money, or about 15% a year.`, [
        step('Go in the order it happens: price, who pays, five years of cash, the sale, the return.'),
        step('Say what happens to the loan. A person who stops at the sale price has left the lenders out.'),
      ]),
      follow: [
        { ask: 'Where did the gain come from?', answer: 'All of it came from paying off the loan. EBITDA did not grow, and the multiple was six both times.' },
        { ask: 'Why does borrowing raise the return?', answer: 'Lenders only get their interest, and the fund keeps everything above that, on a much smaller check. It works as long as the company earns more than the loan costs.' },
        { ask: 'If it goes wrong, who pays the lenders back?', answer: `The company, as far as it can. The loan is in its name. The fund can lose the ${$(PUT)} it put in, and no more than that. Lenders want that money there because it is lost before theirs is.` },
      ],
    }),
    keep('The company’s own cash pays off the loan, and every dollar it no longer owes belongs to the fund. The loan makes a good result better and a bad result worse.'),
  ],
};
