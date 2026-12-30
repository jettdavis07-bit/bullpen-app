/** An offer 35% above the share price: what the buyer gets for it, what it has to save, and which past deals say anything about the next one. */
import { controlPremium } from '~/finance/multiples';
import { $, ask, dial, fact, facts, field, keep, options, out, pct, play, ps, roundTo, same, scene, solution, step, text, trap, until, whole, x, type Lesson, type Rng } from './_kit';

/** It delivers water to offices, and so does the company that wants to buy it. */
const TARGET = { price: 30, shares: 20, netDebt: 200, ebitda: 80 }, EQUITY = TARGET.price * TARGET.shares, OFFER = 0.35;
const deal = (premium: number) => controlPremium({ equity: EQUITY, claims: { debt: TARGET.netDebt }, premium, ebitda: TARGET.ebitda });
const now = deal(OFFER), bid = TARGET.price * (1 + OFFER);
/** What is left of the savings once the premium is paid. Each dollar saved a year is worth what a dollar of EBITDA is worth today. */
const left = (v: { premium: number; savings: number }) => { const d = deal(v.premium); return roundTo(v.savings * d.before - d.paid, 6); };

/** Another offer, with a premium and a multiple that come out clean. */
const another = (rng: Rng) => until(rng, (r) => {
  const price = r.pick([20, 24, 25, 30, 40, 50]), premium = r.pick([0.2, 0.25, 0.3, 0.4]), shares = r.step(10, 50, 5), netDebt = r.step(100, 600, 50), ebitda = r.step(50, 200, 10), offer = price * (1 + premium);
  return { price, premium, offer, shares, netDebt, ebitda, before: (price * shares + netDebt) / ebitda, after: (offer * shares + netDebt) / ebitda };
}, (d) => whole(d.offer, d.before * 2, d.after * 10) && d.before >= 6 && d.before <= 12 && d.netDebt <= 4 * d.ebitda);

export const lesson: Lesson = {
  id: 'val.precedents',
  title: `The shares cost ${ps(TARGET.price)} on Friday. Why pay ${ps(bid)} on Monday?`,
  blurb: 'What a buyer gets for paying more than the market, and what past deals can tell you.',
  minutes: 7,
  steps: [
    text(`Two companies deliver bottled water to offices. Their trucks drive down the same streets on the same mornings.\n\nOn Friday the shares of the smaller one closed at ${ps(TARGET.price)}. On Monday the larger one offered ${ps(bid)} for every share, which is ${pct(OFFER)} more. Your cousin owns 100 of them. They were worth $3,000 on Friday, and now somebody wants to pay her $4,050.\n\nShe is happy, and she does not understand it. “They could have bought them on Friday. What do they know that I do not?”`),
    ask({
      kind: 'choice', seconds: 30,
      prompt: `Make a guess. What does the buyer get for the extra ${ps(bid - TARGET.price)} a share?`,
      options: options('The right to run the company, and to join it with its own', 'With all of the shares it can send one truck where there were two. Nobody who owns a few shares can decide that.', [
        ['Shares that are worth more than $30 to anyone who has them', 'On Friday anyone could buy them for $30. They are worth more only to somebody who can change the company.'],
        ['Nothing, but the law says an offer has to be higher', 'There is no such rule in the US. The owners can say no, though, and at $30 they have no reason to say yes.'],
        ['A company that the stock market had priced 35% too low', 'That can happen. Buyers also pay more for companies that were priced fairly, so there has to be another reason.'],
      ]),
      solution: solution('It pays for control, and for what it can do with it.', [
        step('A few shares let you live with the plan the company has. All of the shares let you choose the plan.'),
        step('This buyer can close one of two warehouses, and fill one truck where there were two half empty ones.'),
        step('What it pays above the share price is called the [[control premium]]. In past US deals it has often been between 20% and 40%.'),
      ]),
    }),
    play({
      title: 'Does it pay off for the buyer?',
      text: `You decide how much more than Friday’s price the buyer pays, and how much it saves each year by joining the two companies. The smaller one makes ${$(TARGET.ebitda)} of [[EBITDA]] and trades at ${x(now.before)}, so a dollar saved every year is worth about $10 as well.`,
      dials: [dial('premium', 'Paid above Friday’s price', 'pct', OFFER, [0, 0.6, 0.05], 0), dial('savings', 'Saved every year', 'usdm', 10, [0, 40, 1], 0)],
      work: (v) => {
        const d = deal(v.premium), over = left({ premium: v.premium, savings: v.savings });
        return {
          out: [out('Premium in dollars', d.paid, { decimals: 0 }), out('Worth of the savings', v.savings * d.before, { decimals: 0 }), out('Gain for the buyer', over, { decimals: 0, strong: true }), out('Multiple paid', d.after, { unit: 'x', decimals: 1 })],
          say: v.premium === 0 ? 'At Friday’s price, the owners have no reason to sell.' : over < 0 ? 'The premium costs more than the savings are worth, so the buyer loses by this.' : over === 0 ? 'The savings pay for the premium exactly. The buyer gains nothing.' : 'The savings pay for the premium, and something is left for the buyer.',
        };
      },
      goal: {
        text: `Leave the premium at ${pct(OFFER)}. How much does the buyer have to save each year so that it does not lose?`,
        done: (v) => same(v.premium, OFFER) && left({ premium: v.premium, savings: v.savings }) === 0,
        hint: `The premium is ${$(now.paid)}. Each $1m saved every year is worth about $10m.`,
        after: `It has to save ${$(now.savings)} every year, which is more than a quarter of what the company earns now. The old owners get paid for all of that on the first day. The buyer still has to do the work, and pay for it. A fund that owns no other trucks has less to save, so it usually has to offer less.`,
      },
    }),
    scene(
      ['renata', `The shares cost ${pct(OFFER)} more. So the multiple is up ${pct(OFFER)}?`],
      ['theo', `It went from ${x(now.before)} to ${x(now.after)}, so about ${pct(now.after / now.before - 1, 0)}. The lenders are owed the same ${$(TARGET.netDebt)} as on Friday. Only the shares cost more.`],
      ['dana', 'Good. The premium goes on the share price. Then you add the debt, and only then do you work out the multiple.'],
    ),
    ask((rng) => {
      const d = another(rng), equity = d.offer * d.shares, ev = equity + d.netDebt;
      return {
        kind: 'number', seconds: 80,
        prompt: `Another company, another Monday. Its shares closed at ${ps(d.price)}, and somebody offers ${ps(d.offer)}. What premium is that, and what multiple is the buyer paying?`,
        show: [facts([fact('Shares', d.shares, 'shares', 0), fact('Net debt', d.netDebt, 'usdm', 0), fact('EBITDA', d.ebitda, 'usdm', 0), fact('EV / EBITDA before the offer', d.before, 'x', 1)])],
        fields: [
          field('premium', 'Premium', d.premium, 'pct', { decimals: 0, traps: [trap(1 - d.price / d.offer, 'That is measured on the offer. A premium is measured on the old price.')] }),
          field('multiple', 'Multiple paid', d.after, 'x', { decimals: 1, within: { abs: 0.051 }, traps: [trap(d.before * (1 + d.premium), 'You put the premium on the multiple. Only the shares cost more. The debt is the same as before.'), trap(equity / d.ebitda, 'That is only the shares. Add the net debt first.'), trap(d.before, 'That is the multiple before the offer.')] }),
        ],
        hints: ['For the premium, divide the extra by the old price.', 'For the multiple, work out what all the shares cost at the offer. Then add net debt, and divide by EBITDA.'],
        solution: solution(`The premium is ${pct(d.premium)}, and the buyer pays ${x(d.after)} EBITDA.`, [
          step('The extra, over the old price.', `(${d.offer} - ${d.price}) / ${d.price} = ${pct(d.premium)}`),
          step('All the shares at the offer, plus net debt.', `${d.offer} * ${d.shares} + ${d.netDebt} = ${ev}`),
          step('Divide by EBITDA.', `${ev} / ${d.ebitda} = ${roundTo(d.after, 1)}`),
          step(`The shares cost ${pct(d.premium)} more, and the whole business ${pct(d.after / d.before - 1, 0)} more.`),
        ]),
      };
    }),
    ask({
      kind: 'sort', seconds: 60,
      prompt: `The board of the water company wants to know what others were paid. On Friday the whole business was worth ${$(EQUITY + TARGET.netDebt)}, debt included. Which of these deals belong on the page?`,
      bins: [{ id: 'use', label: 'Use it' }, { id: 'leave', label: 'Leave it out' }],
      cards: [
        { text: 'Office water and coffee, $900m, last year', bin: 'use', why: 'The same trucks, the same customers, about the same size, and a recent price.' },
        { text: 'Office water, $600m, two years ago', bin: 'use', why: 'The same business. It is a little smaller, and that is close enough.' },
        { text: 'Snack machines in offices, $700m, last year', bin: 'use', why: 'It is one step further away. It fills machines in the same offices from the same kind of truck. Say on the page that you widened the search.' },
        { text: 'Office water, $400m, out of bankruptcy', bin: 'leave', why: 'The seller had no choice. A healthy company should get more.' },
        { text: 'Office water, $700m, eleven years ago', bin: 'leave', why: 'Share prices and the cost of borrowing were different then, so the price can mislead.' },
        { text: 'A maker of soft drinks, $40bn, last year', bin: 'leave', why: 'It makes what it sells, and it is about 40 times as large.' },
      ],
      solution: solution('A similar business, a similar size, a healthy seller, and the last few years.', [
        step('Three deals that you can explain are better than twenty that you cannot.'),
        step('Put the ones you left out on a second list, with the reason next to each. Somebody will ask about them.'),
        step('Use the [[EBITDA]] of the twelve months before each deal, because that is what the buyer was looking at.'),
      ]),
    }),
    scene(
      ['hollis', 'In the spring of 2009 I sold a good company for five times EBITDA. The owner needed the money, and nobody was lending. For years after that, every buyer I met put that deal in front of me.'],
      ['theo', 'What did you say to them?'],
      ['hollis', 'I read them the date.'],
    ),
    ask({
      kind: 'recall', talk: 35, seconds: 65,
      prompt: 'Your turn, out loud. “Why do past deals usually come out higher than trading comps? And when would they not?”',
      points: [
        { id: 'control', must: true, text: 'The buyer pays for control of the whole company. The market price is for a few shares.' },
        { id: 'savings', text: `It can afford to, because it can save money by joining the two. Here it needed ${$(now.savings)} a year.` },
        { id: 'size', text: 'Give a size, such as 20% to 40% over the share price.' },
        { id: 'lower', must: true, text: 'They can come out lower: deals from a weak market, sellers in trouble, or a stock market that has gone up a lot since.' },
      ],
      solution: solution('Because the buyer pays for control. If I buy a few shares, I live with the plan the company has. If I buy all of them, I can change the plan and join the company with my own. Those savings are why a competitor can pay 20 to 40% over the share price. It can go the other way. If the deals were done in a bad market, or the sellers had no choice, they can sit below today’s comps. So I always look at the dates.', [step('Give the reason, give a size, and then give the case where it is not true, before they ask.')]),
      follow: [
        { ask: 'Would a buyout fund pay the same premium?', answer: 'Often less. It usually has no other company to join it with, so there is less to save. It still pays something, because it needs all of the company to carry out its plan.' },
        { ask: 'Who gets the value of the savings?', answer: `The two sides share it. In our example the premium was ${$(now.paid)}. If the buyer saves just ${$(now.savings)} a year, the old owners got all of it. Whatever it saves on top of that is its own.` },
      ],
    }),
    keep('A premium pays for control, and what the buyer can save decides how high it can go. Before you trust a past deal, check its date, its size and why the seller sold.'),
  ],
};
