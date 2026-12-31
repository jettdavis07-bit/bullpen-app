/** What a business is worth and what its owner gets: down from the price of two car wash chains, then up from a share price. */
import { same } from '~/core/num';
import { bridge, bridgeBack } from '~/finance/bridge';
import { $, ask, dial, fact, facts, field, keep, options, out, picture, play, ps, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

/** The buyer pays the same for each business. The first owner’s chain owes nothing and has no spare cash, so the check is the whole price. */
const PRICE = 80, HERS = { debt: 50, cash: 5 }, hers = bridgeBack(PRICE, HERS).equity;
/** A listed chain ten times the size. */
const LISTED = { price: 24, debt: 280 }, SHARES = 25, CASH = 80, RIVAL = 30;
const listed = (price: number, debt: number) => bridge({ equity: price * SHARES, debt, cash: CASH }), START = listed(LISTED.price, LISTED.debt);

export const lesson: Lesson = {
  id: 'ev.bridge',
  title: `Two car wash chains, one price. Why is one check ${$(PRICE - hers)} smaller?`,
  blurb: 'What a business is worth, what its owners get, and the walk from one to the other.',
  minutes: 7,
  steps: [
    text(`Two owners sell their car wash chains in the same week, to the same buyer. The chains are the same size, and each one makes $10m a year before it pays any interest. The buyer pays ${$(PRICE)} for each business.\n\nThe first owner goes home with a check for ${$(PRICE)}. The second one gets ${$(hers)}, and now she is on the phone to you. “Did they cheat me?”`),
    ask({
      kind: 'choice', seconds: 25,
      prompt: `Make a guess first. Why did she get ${$(PRICE - hers)} less?`,
      options: options('Her chain had borrowed money, and that was paid back first', `The buyer paid ${$(PRICE)} for her business too. The lenders were paid out of it before she was.`, [
        ['Her business was worth less to the buyer', `The buyer paid ${$(PRICE)} for each of them. Something happened to the money after that.`],
        ['She had to pay tax on the sale and the first owner did not', 'Both owners will owe tax later. These checks are from before it.'],
        ['Her chain made less money that year', 'Each chain makes $10m a year before interest.'],
      ]),
      solution: solution('Nobody cheated her. Her lenders were paid first.', [
        step(`Her chain owed ${$(HERS.debt)}. Most loans have to be paid back when a company is sold, so that came out of the price.`, `${$(PRICE)} - ${$(HERS.debt)} = ${$(PRICE - HERS.debt)}`),
        step(`It also had ${$(HERS.cash)} in the bank. That is hers, so the buyer paid for it on top.`, `${$(PRICE - HERS.debt)} + ${$(HERS.cash)} = ${$(hers)}`),
        step('The first chain owed nothing and had no spare cash, so its owner got the whole price.'),
      ]),
    }),
    play({
      title: 'Write her check',
      text: `The buyer’s ${$(PRICE)} for the business stays where it is. The dials change what her chain owes and what it has in the bank.`,
      dials: [dial('debt', 'Her chain owes', 'usdm', HERS.debt, [0, 80, 5], 0), dial('cash', 'Cash in the bank', 'usdm', HERS.cash, [0, 40, 5], 0)],
      work: ({ debt, cash }) => {
        const b = bridgeBack(PRICE, { debt, cash }), check = b.equity;
        return {
          out: [out('Price for the business', PRICE, { linked: true, decimals: 0 }), out('Paid to lenders', -debt, { decimals: 0 }), out('Paid for its cash', cash, { decimals: 0 }), out('Her check', check, { strong: true, decimals: 0 })],
          chart: picture(b, { ev: 'The business', debt: 'Lenders', cash: 'Cash', equity: 'Her check' }),
          say: check === 0 ? `The lenders are owed all ${$(PRICE)}, so nothing is left for her.`
            : debt === cash ? `${debt ? 'The cash covers the debt exactly' : 'Nobody else has a claim'}, so she gets the whole ${$(PRICE)}.`
            : check > PRICE ? `Her chain has more cash than debt, so she gets more than the ${$(PRICE)} price of the business.`
            : `The business still sells for ${$(PRICE)}. ${debt === PRICE ? 'All' : $(debt)} of that goes to lenders, ${cash ? `the ${$(cash)} in the bank is paid for on top` : 'there is no cash to pay for'}, and she gets ${$(check)}.`,
        };
      },
      goal: {
        text: `Get her check up to ${$(PRICE)}, the same as the first owner’s, while her chain still owes at least $20m.`,
        done: ({ debt, cash }) => debt >= 20 && same(bridgeBack(PRICE, { debt, cash }).equity, PRICE),
        hint: 'Less debt helps, but you have to stop at $20m. What else in her chain belongs to her?',
        after: 'A dollar of cash makes up for a dollar of debt. So what counts is the gap between them, debt less cash, which is called [[net debt]]. Here it is zero, and she keeps the whole price.',
      },
    }),
    text(`Both numbers have names. The ${$(PRICE)} is the [[enterprise value]]: what the whole business is worth, to everybody with a claim on it. Her check is the [[equity value]]: what is left for the owners.\n\nWhen a company is on the stock exchange, nobody tells you the first number. You see a share price, and that is about the owners’ part. So you start there and walk the other way: what came off now goes on, and what went on comes off.`),
    {
      type: 'walk', title: 'From a share price up to enterprise value',
      lines: [
        { say: `**The shares.** A listed chain has ${SHARES} million [[diluted shares]]: the ones that exist and the ones already promised to people. They trade at ${ps(LISTED.price)}. Multiply, and you have its equity value.`, math: `${ps(LISTED.price)} * ${SHARES}m = ${$(START.equity)}` },
        { say: `**Add the debt.** Lenders come first, so the shares are only worth what is left after the ${$(LISTED.debt)} they are owed. Put it back.`, math: `${$(START.equity)} + ${$(LISTED.debt)} = ${$(START.equity + LISTED.debt)}` },
        { say: '**Add anybody else who put money in and is not a common shareholder.** That is [[preferred stock]], and [[noncontrolling interest]], the part of a subsidiary that other people own. This chain has neither. Unpaid bills for soap stay out, because they are part of running the business every day.' },
        { say: `**Take off the cash.** Part of what the shares are worth is the ${$(CASH)} in the bank, and that is separate from washing cars.`, math: `${$(START.equity + LISTED.debt)} - ${$(CASH)} = ${$(START.ev)}` },
      ],
    },
    play({
      title: 'The same business at another share price',
      text: `The dials start at the chain you just worked out. It has ${SHARES} million shares and ${$(CASH)} of cash.`,
      dials: [dial('price', 'Share price', 'ps', LISTED.price, [10, 40, 1], 0), dial('debt', 'Debt', 'usdm', LISTED.debt, [0, 500, 10], 0)],
      work: ({ price, debt }) => {
        const b = listed(price, debt), gap = b.ev - START.ev;
        return {
          out: [out('Equity value', b.equity, { decimals: 0 }), out('Plus debt', debt, { decimals: 0 }), out('Less cash', -CASH, { linked: true, decimals: 0 }), out('Enterprise value', b.ev, { strong: true, decimals: 0 })],
          say: `At ${ps(price)} a share the owners have ${$(b.equity)}, and the business is worth ${$(b.ev)}${gap === 0 ? '' : `, ${$(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than at the start`}.`,
        };
      },
      goal: {
        text: `A rival washes as many cars for the same profit, so its business is worth ${$(START.ev)} too. It has as many shares and as much cash, and its stock is at ${ps(RIVAL)}. Find out what it owes.`,
        done: ({ price, debt }) => price === RIVAL && same(listed(price, debt).ev, START.ev),
        hint: `Set the share price first. The shares are now worth ${$((RIVAL - LISTED.price) * SHARES)} more than before, and the business is not.`,
        after: `It owes ${$(LISTED.debt - (RIVAL - LISTED.price) * SHARES)}. One share costs ${ps(RIVAL - LISTED.price)} more, and the business is worth exactly the same. The rival’s owners have a bigger part of it, because its lenders have a smaller one.`,
      },
    }),
    scene(
      ['renata', 'Debt is bad news for a company. Why are you adding it?'],
      ['theo', 'I started from the shares, and the debt has already made those cheaper. Adding it back gives me the whole business.'],
      ['renata', 'Cash is good news. Why does it come off?'],
      ['theo', 'A buyer gets it along with the company. Pay $100 for a wallet with $20 in it, and the wallet cost you $80.'],
      ['dana', 'And the chain washes just as many cars without that cash. Soap is worth something too, but the business cannot run without it, so nobody takes off the soap.'],
    ),
    ask((rng) => {
      const { ev, debt, cash, shares, price } = until(rng, (r) => {
        const v = { ev: r.step(500, 950, 50), debt: r.step(100, 350, 50), cash: r.step(20, 90, 10), shares: r.pick([20, 25, 40, 50]) };
        return { ...v, price: bridgeBack(v.ev, v).equity / v.shares };
      }, (x) => whole(x.price * 2) && x.price >= 6);
      const equity = price * shares;
      return {
        kind: 'number', seconds: 70,
        prompt: `Now back down. A fund thinks a listed chain’s business is worth ${$(ev)}. What does that make one share worth?`,
        show: [facts([fact('Debt', debt, 'usdm', 0), fact('Cash', cash, 'usdm', 0), fact('Diluted shares', shares, 'shares', 0)])],
        fields: [
          field('equity', 'Equity value', equity, 'usdm', { decimals: 0, traps: [trap(ev + debt - cash, 'That is the way up. Coming down from the whole business, the lenders are paid first and the cash goes on top.'), trap(ev - debt - cash, 'The debt comes off. The cash belongs to the shareholders, so it goes on.'), trap(ev - debt, 'The lenders are paid. Now add the cash, which belongs to the shareholders.')] }),
          field('price', 'Price per share', price, 'ps', { traps: [trap(ev / shares, 'That shares out the whole business. Part of it belongs to the lenders.')] }),
        ],
        hints: ['Think of her check. Who was paid before she was, and what went on top?'],
        solution: solution(`${ps(price)} a share.`, [
          step('Pay the lenders, then add the cash.', `${$(ev)} - ${$(debt)} + ${$(cash)} = ${$(equity)}`),
          step('Share that out.', `${$(equity)} / ${shares}m = ${ps(price)}`),
        ]),
      };
    }),
    ask((rng) => {
      const price = rng.step(12, 28, 2), shares = rng.pick([30, 35, 45, 50]), debt = rng.step(150, 400, 50), cash = rng.step(20, 90, 10), { equity, ev } = bridge({ equity: price * shares, debt, cash });
      return {
        kind: 'recall', talk: 35, seconds: 60,
        prompt: `Your turn, out loud. “The stock is at ${ps(price)}. There are ${shares} million diluted shares, ${$(debt)} of debt and ${$(cash)} of cash. Walk me from the share price to enterprise value.”`,
        points: [
          { id: 'equity', must: true, text: `Price times diluted shares gives ${$(equity)} of equity value.` },
          { id: 'debt', must: true, text: `Adds the ${$(debt)} of debt, because the lenders have a claim on the business too.` },
          { id: 'cash', must: true, text: `Takes off the ${$(cash)} of cash, because a buyer gets it along with the company, and lands on ${$(ev)}.` },
          { id: 'others', text: 'Says that preferred stock and noncontrolling interest would be added too, if there were any.' },
        ],
        solution: solution(`I get to ${$(ev)}. ${ps(price)} times ${shares} million diluted shares is ${$(equity)} of equity value. I add the ${$(debt)} of debt, because the lenders have a claim on the business too. I’d also add preferred stock and noncontrolling interest, and there are none here. Then I take off the ${$(cash)} of cash, because a buyer gets it along with the company.`, [step('Shares, then everybody else’s part, then the cash.', `${$(equity)} + ${$(debt)} - ${$(cash)} = ${$(ev)}`)]),
        follow: [
          { ask: 'Can a company’s enterprise value be lower than its equity value?', answer: 'Yes, whenever it has more cash than debt. Then more comes off than goes on.' },
          { ask: 'The balance sheet has a line called shareholders’ equity. Why not start from that?', answer: 'That line is an accounting record: what owners paid in over the years, plus the profits the company kept. I want what their part is worth today, and that is the share price times the shares.' },
        ],
      };
    }),
    keep('Enterprise value is the whole business, and equity value is the owners’ part of it. From the shares up, add the debt and everybody else’s claims, and take off the cash.'),
  ],
};
