/** A family that makes ice cream needs $200m for a plant, and four offers are on the table. What each one costs, and what each one forbids. */
import { ratiosOf, testCovenants } from '~/finance/credit/ratios';
import { rateChange } from '~/finance/credit/rates';
import { $, ask, dial, field, keep, many, options, out, pct, play, scene, solution, step, text, times, trap, type Lesson } from './_kit';

/** The loan follows a base rate that starts at 4%. The bond is fixed, and leaving it early costs a part of its face value. */
const DEBT = 200, EBITDA = 50, BASE = 0.04, MARGIN = 0.03, BOND = 0.08, PREMIUM: Record<number, number> = { 3: 0.04, 4: 0.02 };
const loanYear = (base: number) => rateChange({ floating: DEBT, margin: MARGIN }, [base]).rows[0].total, bondYear = DEBT * BOND;
/** What each has cost by the time the money goes back, if the base rate moves on the first day and stays there. */
function kept(years: number, move: number) {
  const loan = loanYear(BASE + move) * years, interest = bondYear * years, leave = DEBT * (PREMIUM[years] ?? 0);
  return { loan, interest, leave, less: interest + leave - loan };
}
/** The bank checks debt against EBITDA every quarter. The bond only asks for cover when the company wants to borrow more. */
const LIMIT = 5, TWICE = 2;
function badYear(fall: number) {
  const b = { ebitda: EBITDA * (1 - fall), debt: DEBT, interest: bondYear }, [bank, more] = testCovenants(b, [{ kind: 'leverage', limit: LIMIT }, { kind: 'coverage', limit: TWICE }]), r = ratiosOf(b);
  return { ebitda: b.ebitda, leverage: r.leverage!, coverage: r.coverage!, bank: bank.ok, borrow: more.ok, pays: r.coverage! >= 1, room: bank.headroom! };
}

export const lesson: Lesson = {
  id: 'mkts.debt',
  title: 'The loan costs 7% and the bond costs 8%. Who takes the bond?',
  blurb: 'Four ways to borrow $200m: what each one costs, and what each one forbids.',
  minutes: 7,
  steps: [
    text(`A family that makes ice cream needs ${$(DEBT)} for a second plant. The company has EBITDA of ${$(EBITDA)} and no debt yet, so it would owe 4 times its EBITDA. The rating agencies say that would make it a B plus, because it is a small company.\n\nFour offers are on the kitchen table. The two loans have a first claim on the plant, and a [[floating rate]] that follows the market. The two bonds have no asset behind them, and a [[fixed rate]].`),
    ask({
      kind: 'choice', seconds: 40,
      prompt: 'The family points at the last line. “That is the cheapest, and it cannot move for ten years. We take that one.” Why can they not have it?',
      show: [{ type: 'table', head: ['Offer', 'Rate', 'Years', 'Its rules'], rows: [['Bank loan', '6.5%, moves', '5', 'Checked every quarter'], ['Loan sold to funds', '7%, moves', '7', 'Checked if it borrows more'], ['High-yield bond', '8%, fixed', '8', 'Checked if it borrows more'], ['Investment-grade bond', '6%, fixed', '10', 'Very few']] }],
      options: options('Its buyers want a rating of BBB minus or better.', 'That is the line for [[investment grade]]. Many insurers and funds may own little or nothing below it, and this company is a B plus.', [
        ['It is only for companies that are listed.', 'Private companies sell bonds as well. What counts is how sure the buyers are of being paid.'],
        ['It pays too little for anyone to buy it.', 'Plenty of investors take a low rate from a borrower that is almost certain to pay.'],
        ['It runs too long for a new plant.', 'A plant lasts longer than ten years. Money for a plant should be long.'],
      ]),
      solution: solution('The company is a B plus, and that is below the line.', [step('Below BBB minus a bond is called [[high yield]]. Fewer investors may own it, and they want more for the risk. So the family is left with the first three lines.')]),
    }),
    play({
      title: 'What does each one cost?',
      text: `Take the loan sold to funds, at ${pct(BASE + MARGIN)} today, and the high-yield bond, at ${pct(BOND)}. The loan can be repaid on any day for nothing. Repaying the bond early costs ${pct(PREMIUM[3])} extra after three years, ${pct(PREMIUM[4])} after four, and nothing after that. Before three years, the company would also have to pay most of the interest it skips.`,
      dials: [dial('years', 'Years until it is repaid', 'int', 3, [3, 7, 1]), dial('move', 'The market rate moves by', 'pct', 0, [-0.02, 0.04, 0.005], 1)],
      work: ({ years, move }) => {
        const k = kept(years, move), gap = Math.abs(k.less) < 1e-9 ? 0 : k.less;
        return {
          out: [out('Interest on the loan', k.loan), out('Interest on the bond', k.interest), out('To leave the bond early', k.leave), out('The loan is cheaper by', gap, { strong: true })],
          say: gap === 0 ? `Over ${years} years the two cost the same.` : `Over ${years} years the ${gap > 0 ? 'loan' : 'bond'} is cheaper by ${$(Math.abs(gap))}.${k.leave ? ` Leaving the bond early costs ${$(k.leave)}.` : ''}`,
        };
      },
      goal: {
        text: 'Find a future in which the bond turns out to be cheaper.',
        done: ({ years, move }) => kept(years, move).less < -1e-9,
        hint: 'What can happen to the loan that cannot happen to the bond?',
        after: 'The market rate has to go up. If the money is kept for five years or more, a rise of more than one point is enough. If it goes back after three years, it takes more than two, because leaving the bond early is expensive.',
      },
    }),
    scene(
      ['renata', 'So which one? Give me one word.'],
      ['theo', 'First tell me when the money goes back. If they may sell the company in three years, take the loan, because leaving it costs nothing. If they want the money for eight, look at the bond.'],
      ['dana', `And do not base it on where you think rates are going. Ask what the company could stand. Two more points on ${$(DEBT)} is ${$(DEBT * 0.02)} a year. If that would hurt, it needs a fixed rate.`],
    ),
    play({
      title: 'What does each one forbid?',
      text: `The plant is open, and now comes a bad year. If the family took the bank loan, debt may not go above ${LIMIT} times EBITDA, and the bank checks every quarter. If they sold the bond, the only limit is on new debt: they may not borrow more unless EBITDA covers the interest twice.`,
      dials: [dial('fall', 'EBITDA falls by', 'pct', 0, [0, 0.7, 0.05], 0)],
      work: ({ fall }) => {
        const y = badYear(fall);
        return {
          out: [out('EBITDA', y.ebitda), out('Debt to EBITDA', y.leverage, { unit: 'x', strong: true }), out('EBITDA to bond interest', y.coverage, { unit: 'x' })],
          say: y.bank ? (Math.abs(y.room) < 1e-9 ? `Debt is exactly ${LIMIT} times EBITDA. The bank’s limit holds, with no room left.` : `Debt is ${times(y.leverage)} EBITDA, below the bank’s limit. Nobody can object.`)
            : y.pays ? `The bank’s limit is broken, though the interest is paid. The bank may ask for its money back. The bondholders ${y.borrow ? 'have no reason to object' : 'can only forbid new debt'}.`
              : 'EBITDA no longer pays the interest on the bond. Once a payment is missed, the bondholders can act as well.',
        };
      },
      goal: {
        text: 'Find a year in which the bank can step in and the bondholders cannot.',
        done: ({ fall }) => { const y = badYear(fall); return !y.bank && y.pays; },
        hint: `The bank’s limit is ${LIMIT} times EBITDA. The debt stays at ${$(DEBT)}.`,
        after: 'The promise to the bank can break while every bill is paid. It is checked every quarter, whatever happens, and that is called a [[maintenance covenant]]. The promise to the bondholders is checked only when the company wants to do something, and that is an [[incurrence covenant]]. This freedom is part of what the higher rate pays for.',
      },
    }),
    ask({
      kind: 'match', seconds: 45,
      prompt: 'Four other companies, and the same four kinds of offer. Which one fits each?',
      pairs: [
        { left: 'Rated A, wants the money for ten years', right: 'Investment-grade bond' },
        { left: 'Rated BB, wants a rate that cannot move', right: 'High-yield bond' },
        { left: 'Rated B, owned by a fund that will sell it in three years', right: 'Loan sold to funds' },
        { left: 'A small family firm that repays a part every year', right: 'Bank loan' },
      ],
      hints: ['Two of them care most about the rate. One cares most about being able to leave.'],
      solution: solution('The rating decides what is open to you, and time decides which of those to take.', [
        step('With an A rating the bond market is open and cheap, for ten years or for thirty.'),
        step('The fund’s company needs a way out, and a loan has the cheapest one. Loans that banks arrange and then sell to funds are called [[leveraged loan|leveraged loans]].'),
        step('A bank that keeps the loan itself wants to be repaid along the way, and it watches closely.'),
      ]),
    }),
    ask((rng) => {
      const debt = rng.pick([200, 300, 400, 600]), loan = rng.pick([0.065, 0.07, 0.075]), more = rng.pick([0.01, 0.015]), years = rng.pick([3, 4]), premium = rng.pick([0.02, 0.03, 0.04]), interest = debt * more * years, leave = debt * premium;
      return {
        kind: 'number', seconds: 60,
        prompt: `Another company borrows ${$(debt)}. A loan costs ${pct(loan)} and can be repaid at any time. A bond costs ${pct(loan + more)}, and repaying it after ${years} years costs ${pct(premium)} extra. The company is sold after ${years} years, and all of its debt is repaid. If the loan’s rate never moves, how much more does the bond cost?`,
        fields: [
          field('interest', `Extra interest over ${many(years, 'year')}`, interest, 'usdm', { traps: [trap(debt * more, `That is for one year. The debt was there for ${years}.`), trap(debt * (loan + more) * years, 'That is all of the interest on the bond. The loan costs interest too, so count only the difference.')] }),
          field('all', 'In all', interest + leave, 'usdm', { traps: [trap(interest, 'That leaves out what it costs to repay the bond early.'), trap(leave, 'That is only the cost of leaving early. Add the extra interest.')] }),
        ],
        hints: ['First the difference between the two rates, for every year. Then the cost of leaving early.'],
        solution: solution(`${$(interest + leave)} more.`, [
          step('The bond’s rate is higher every year.', `${$(debt)} * ${pct(more)} * ${years} = ${$(interest)}`),
          step('Then the company pays to leave early.', `${$(debt)} * ${pct(premium)} = ${$(leave)}`),
          step('Together.', `${$(interest)} + ${$(leave)} = ${$(interest + leave)}`),
        ]),
      };
    }),
    ask((rng) => {
      const debt = rng.pick([250, 300, 400]);
      return {
        kind: 'recall', talk: 40, seconds: 75,
        prompt: `Your turn, out loud. “A client rated BB needs to borrow ${$(debt)}. A loan or a bond?”`,
        points: [
          { id: 'time', must: true, text: 'It depends on how long the client needs the money.' },
          { id: 'loan', must: true, text: 'The loan: cheaper, easy to repay, but the rate moves and the lenders hold the assets and watch more closely.' },
          { id: 'bond', must: true, text: 'The bond: a fixed rate for longer and looser rules, but it costs more and is expensive to repay early.' },
          { id: 'sum', text: `A sum: one point on ${$(debt)} is ${$(debt / 100)} a year.` },
        ],
        solution: solution(`It depends on how long they need it. A loan is usually cheaper, and they can repay it at almost any time. In return the rate moves with the market, the lenders have a claim on the assets, and the rules are closer. A bond has a fixed rate for perhaps eight years and looser rules, but it costs more and it is expensive to leave early. One point on ${$(debt)} is ${$(debt / 100)} a year. So if they plan to sell the company soon or pay down debt fast, I’d take the loan. If they want the money for long, the bond.`, [step('Say what it depends on, then one side, then the other, then choose.')]),
        follow: [
          { ask: 'What if the client were rated A?', answer: 'Then the bond is usually the cheaper one. Many more investors may own it, it can run for ten or thirty years, and it comes with few rules.' },
          { ask: 'They took the loan and now want a fixed rate. Can they have one?', answer: 'Yes, with a swap. The company pays a bank a fixed rate and receives the market rate, which it passes on to its lenders. What it pays in the end no longer moves.' },
          { ask: `The bank promises the ${$(debt)} before it has found the lenders. What is its risk?`, answer: `That it pays out more than it gets back when it sells the loan. If funds pay only 96 cents on the dollar, the bank loses ${$(debt * 0.04)}, and its fee may be smaller than that. So it keeps the right to raise the rate a little, and it sells the loan as fast as it can. This is the risk of [[underwriting]].` },
        ],
      };
    }),
    keep('Take the loan if the money goes back soon, because leaving it is cheap. Take the bond if you need the money for long, because its rate cannot move and its rules are looser.'),
  ],
};
