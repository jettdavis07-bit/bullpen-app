/** A chain of bowling alleys wants $90m. Its interest is covered almost three times, and a small fall in sales still leaves nothing for its lenders. */
import { ratiosOf, testCovenants } from '~/finance/credit/ratios';
import { $, ask, dial, fact, facts, field, keep, out, pct, play, scale, scene, solution, step, text, times, trap, type Lesson } from './_kit';

/** One normal year in millions. Of each dollar of sales 80 cents is left after food, drinks and shoes; the other costs do not move. */
const SALES = 100, KEEPS = 0.8, FIXED = 55, LANES = 8, RATE = 0.1, LOAN = 90, BAD = 0.15;
function year(fall: number, debt = LOAN) {
  const ebitda = SALES * (1 - fall) * KEEPS - FIXED, r = ratiosOf({ ebitda, debt, rate: RATE, capex: LANES });
  return { ebitda, interest: r.interest, tax: r.tax, left: Math.abs(r.freeCash) < 1e-9 ? 0 : r.freeCash, leverage: r.leverage ?? 0, coverage: r.coverage ?? 0 };
}
const normal = year(0), most = normal.ebitda - normal.interest - LANES;

export const lesson: Lesson = {
  id: 'mkts.credit',
  title: 'It covers its interest almost three times. Would you lend to it?',
  blurb: 'Take a company’s sales down a little, and see what is left for the people who lent to it.',
  minutes: 9,
  steps: [
    text(`A chain of bowling alleys asks your bank for ${$(LOAN)}, so that one brother can buy out the other. In a normal year it has ${$(SALES)} of sales and ${$(normal.ebitda)} of [[EBITDA]]. The loan costs ${pct(RATE)}, so the interest is ${$(normal.interest)} a year.\n\n“We cover that almost three times,” the owner says. The sum is right. ${$(normal.ebitda)} over ${$(normal.interest)} is ${times(normal.coverage)}, and lenders call that [[interest coverage]].`),
    ask({
      kind: 'choice', fixed: true, seconds: 45,
      prompt: 'Make a guess. How far can sales fall before nothing is left after new lanes and interest?',
      show: [facts([fact('Sales', SALES, 'usdm', 0), fact('Costs that move with sales', `${100 - KEEPS * 100} cents of each dollar`), fact('Rent, staff and power, every year', FIXED, 'usdm', 0), fact('New lanes and machines, every year', LANES, 'usdm', 0), fact('Interest', normal.interest, 'usdm', 0)], 'What you know')],
      options: scale(['About 10%', 'About 25%', 'About 32%', 'About 64%'], 0, [
        'Each dollar of sales that goes away takes 80 cents of EBITDA with it, and hardly anything else gets cheaper.',
        'That is the part of sales that is EBITDA today. When a dollar of sales goes away, much more than a quarter of it is lost.',
        'That is how far EBITDA can fall. Sales have to fall much less than that to do it.',
        'That is how far EBITDA can fall until it only just pays the interest. A much smaller fall in sales does that, and the new lanes cost money too.',
      ]),
      solution: solution('About 10%.', [
        step('These two have to be paid in any year.', `${$(normal.interest)} + ${$(LANES)} = ${$(normal.interest + LANES)}`),
        step('So EBITDA can fall by this much. By then there is no profit left to tax.', `${$(normal.ebitda)} - ${$(normal.interest + LANES)} = ${$(most)}`),
        step('Rent and staff stay, so each $1m of lost sales takes $0.8m of EBITDA.', `${$(most)} / ${KEEPS} = ${$(most / KEEPS)}`),
      ]),
    }),
    play({
      title: 'Take the sales down',
      text: 'Everything here is for one year. Turn sales down and watch which lines move and which do not. Tax is 25% of what is left of EBITDA after the interest and the new lanes, as if the lanes wore out as fast as they are bought. That is the simple way to do it. US law lets a large company deduct interest only up to about 30% of its EBITDA, so the real bill would be a little higher in a good year.',
      dials: [dial('fall', 'Sales fall by', 'pct', 0, [0, 0.3, 0.01], 0)],
      work: ({ fall }) => {
        const y = year(fall), down = 1 - y.ebitda / normal.ebitda;
        return {
          out: [out('EBITDA', y.ebitda), out('New lanes and machines', LANES), out('Interest', y.interest), out('Tax', y.tax), out('Cash left', y.left, { strong: true })],
          say: fall === 0 ? `A normal year. After the lanes, the interest and the tax, ${$(y.left)} is left.` : y.left > 0 ? `Sales are down ${pct(fall)} and EBITDA is down ${pct(down)}. Of the ${$(normal.left)}, ${$(y.left)} is left.` : y.left === 0 ? `Sales are down ${pct(fall)}, EBITDA is down ${pct(down)}, and nothing is left.` : `The company is ${$(-y.left)} short. It has to use savings, put off new lanes, or ask its lenders for more time.`,
        };
      },
      goal: {
        text: 'Take sales down just far enough that nothing is left.',
        done: ({ fall }) => year(fall).left === 0,
        hint: 'Go one step at a time. The cash runs out well before the interest is bigger than EBITDA.',
        after: 'It takes 10%. Rent and staff cost the same when the lanes are half empty, so EBITDA falls more than three times as fast as sales. The interest and the new lanes do not shrink at all, so what is left takes the whole hit.',
      },
    }),
    scene(
      ['renata', `They could skip the new lanes for a year. That is another ${$(LANES)}.`],
      ['theo', 'Once, yes. But worn lanes lose customers, and then sales fall further. That is why a lender takes equipment off before looking at the interest.'],
      ['dana', `Then say it that way. ${$(normal.ebitda)} less ${$(LANES)} is ${$(normal.ebitda - LANES)}, and that covers ${$(normal.interest)} of interest ${times((normal.ebitda - LANES) / normal.interest)}. The owner’s “almost three” has become less than two.`],
    ),
    play({
      title: 'How much would you lend?',
      text: `In the last recession the chain’s sales fell by ${pct(BAD)}. Assume a year like that comes while your loan is out. Turn the loan down until the company gets through it.`,
      dials: [dial('debt', 'You lend', 'usdm', LOAN, [20, 120, 5], 0)],
      work: ({ debt }) => {
        const bad = year(BAD, debt), room = bad.ebitda - LANES;
        return {
          out: [out('Debt to EBITDA today', year(0, debt).leverage, { unit: 'x' }), out('Interest a year', bad.interest), out('Cash left in the bad year', bad.left, { strong: true })],
          say: `After new lanes the bad year leaves ${$(room)} for interest, and you ask for ${bad.left === 0 ? 'exactly that. You are paid, with nothing to spare' : `${$(bad.interest)}. ${bad.left < 0 ? 'It cannot pay you' : 'You are paid'}`}.`,
        };
      },
      goal: {
        text: 'Find the most you can lend and still be paid in that year.',
        done: ({ debt }) => debt === 50,
        hint: `The bad year leaves ${$(year(BAD).ebitda - LANES)} for interest. At ${pct(RATE)}, how much debt does that pay for?`,
        after: `$50m, which is 2 times EBITDA. They asked for ${times(normal.leverage)}. You began with a bad year, paid for the lanes, and lent what the rest can carry. That is how a lender finds [[debt capacity]].`,
      },
    }),
    scene(
      ['theo', 'That was the first question: can it pay every year? The second is what you get back if it cannot. What would somebody pay for the company, and who is paid before you?'],
      ['hollis', 'And look at the date. I saw a company go under that owed only twice its EBITDA. The business was fine. The loan was due in March, and that March nobody was lending.'],
    ),
    ask({
      kind: 'sort', seconds: 60,
      prompt: 'Six things you learn about another company that wants a loan. Which ones let you lend more, and which make you lend less?',
      bins: [{ id: 'more', label: 'Lend more' }, { id: 'less', label: 'Lend less' }],
      cards: [
        { text: 'Its customers sign for five years.', bin: 'more', why: 'Most of next year’s sales are known today, so a bad year is a mild one.' },
        { text: 'One customer brings in half of its sales.', bin: 'less', why: 'If that customer leaves, the ratios of last year mean nothing.' },
        { text: 'All of its debt is due in eight months.', bin: 'less', why: 'It needs somebody to lend again on a certain day, whatever the mood is by then.' },
        { text: 'You would be paid before everyone else.', bin: 'more', why: 'If it goes wrong, the first money that comes in is yours.' },
        { text: 'Its machines wear out every four years.', bin: 'less', why: 'Each new one takes cash that could have paid your interest.' },
        { text: 'In the last recession its sales fell by 2%.', bin: 'more', why: 'Its bad year looks a lot like its normal one, so it can carry more debt.' },
      ],
      solution: solution('Steady sales and a place at the front of the line let you lend more.', [step('Ask of each one: does it make a bad year worse, or does it decide what you get back?')]),
    }),
    ask((rng) => {
      const ebitda = rng.pick([40, 80, 120]), [now, limit] = rng.pick([[3, 4], [3, 5], [3.5, 5], [4.5, 5], [4.5, 6]]), debt = now * ebitda, [t] = testCovenants({ ebitda, debt, interest: 0 }, [{ kind: 'leverage', limit }]), room = t.headroom!;
      return {
        kind: 'number', seconds: 75,
        prompt: `Lenders ask for a promise too, called a [[covenant]]. This one says that debt may not go above ${times(limit)} EBITDA. The company owes ${$(debt)} and has EBITDA of ${$(ebitda)}. How far can EBITDA fall before the promise is broken?`,
        fields: [
          field('lowest', 'Lowest EBITDA allowed', t.lowest, 'usdm', { traps: [trap(ebitda * (2 - limit / now), 'That takes the rise in the ratio off EBITDA. Divide the debt by the limit instead.')] }),
          field('room', 'EBITDA can fall by', room, 'pct', { traps: [trap(limit / now - 1, 'That is how far the ratio can rise. EBITDA is on the bottom of it, so a smaller fall is enough.'), trap(1 - room, 'That is what has to stay. The question is how much can go.')] }),
        ],
        hints: ['At which EBITDA is the debt exactly at the limit?'],
        solution: solution(`EBITDA can fall by ${pct(room)}, to ${$(t.lowest)}.`, [
          step('Divide the debt by the limit.', `${$(debt)} / ${limit} = ${$(t.lowest)}`),
          step('Compare that with today.', `1 - ${$(t.lowest)} / ${$(ebitda)} = ${pct(room)}`),
          step('If it is broken, the lenders can ask for their money back. Usually they agree to wait, for a fee and a higher rate.'),
        ]),
      };
    }),
    ask((rng) => {
      const ebitda = rng.pick([40, 60, 80, 120]), capex = ebitda / 4, debt = ebitda * 3, value = ebitda * 7, r = ratiosOf({ ebitda, debt, rate: 0.1, capex }), half = ebitda / 2 - capex;
      return {
        kind: 'recall', talk: 40, seconds: 80,
        prompt: 'Say it out loud. “How would you decide whether to lend to this company?”',
        show: [facts([fact('EBITDA', ebitda, 'usdm', 0), fact('Equipment it has to buy each year', capex, 'usdm', 0), fact('Interest', r.interest, 'usdm', 0), fact('Debt', debt, 'usdm', 0), fact('What the business might sell for', value, 'usdm', 0)])],
        points: [
          { id: 'pay', must: true, text: `Can it pay? After equipment it has ${$(ebitda - capex)} for ${$(r.interest)} of interest, which covers it ${times(r.afterCapex!)}.` },
          { id: 'back', must: true, text: `What if it cannot? It owes ${$(debt)}, or ${times(r.leverage!)} EBITDA, and might sell for ${$(value)}.` },
          { id: 'bad', must: true, text: `A bad year: if EBITDA halves, ${$(half)} is left for ${$(r.interest)} of interest.` },
          { id: 'line', text: 'Who is paid first, and when the debt is due.' },
        ],
        solution: solution(`I’d ask two things. Can it pay every year, and what do I get back if it can’t? After equipment it has ${$(ebitda - capex)} for ${$(r.interest)} of interest, so it covers that ${times(r.afterCapex!)}. It owes ${$(debt)}, which is ${times(r.leverage!)} EBITDA, and the business might sell for ${$(value)}. Then I’d test a bad year. If EBITDA halves, only ${$(half)} is left for the interest, and it can’t pay. So I’d want to know how far EBITDA fell in the last recession, who gets paid before me, and when the debt is due.`, [step('Pay, get back, bad year. Then the order of the line and the date.')]),
        follow: [{ ask: 'One company owes 3 times its EBITDA and another 5 times. Which is safer?', answer: 'I can’t say yet. If the first one’s EBITDA halves in a bad year, it is at 6 times. If the second one’s falls by 5%, it is at about 5.3 times. I would judge both on their bad year.' }],
      };
    }),
    keep('Lend against a bad year: what is left after equipment when sales are down has to pay the interest. Then ask who is paid before you, and when the debt is due.'),
  ],
};
