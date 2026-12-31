/** Two dairies on the same streets: what a premium has to be earned back with, and who ends up with the savings. */
import { valueSplit } from '~/finance/merger';
import { same } from '~/core/num';
import { $, ask, deal, dial, fact, facts, field, keep, options, out, pct, play, scene, solution, step, text, trap, type Lesson } from './_kit';

const PRICE = 375, WORTH = 300, RETURN = 0.1, PLAN = 20;
/** The buyer is worth $1,125m and the target $300m before anybody talks. What is not paid in new shares is paid in cash. */
const split = (o: { saved: number; premium?: number; stock?: number }) => valueSplit(deal({
  buyer: { netIncome: 75, shares: 75, price: 15 }, target: { netIncome: 20, shares: 30, price: WORTH / 30 }, offer: { total: WORTH + (o.premium ?? PRICE - WORTH) },
  mix: { cash: 1 - (o.stock ?? 0), stock: o.stock ?? 0 }, cashRate: 0.04, synergies: { yearly: o.saved },
}), RETURN);
const worth = (saved: number): number => (saved * 0.75) / RETURN;

export const lesson: Lesson = {
  id: 'ma.synergy',
  title: 'Why would anyone pay $75m too much on purpose?',
  blurb: 'Two dairies, the same streets. Work out what the buyer has to save, and who ends up with it.',
  minutes: 7,
  steps: [
    text('Two dairies deliver milk in the same city. Every morning each of them sends a truck down the same streets.\n\nOne of them offers $375m for the other. The stock market says that company is worth $300m. Nobody made a mistake: the board knows that it is paying $75m more, and it votes yes. The extra is called the [[control premium|premium]].'),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'What is the best reason for the board to pay the extra $75m?',
      options: options('Together they can save money that neither could save alone.', 'One truck can serve both customers on a street. Neither dairy can do that by itself.', [
        ['The market has the price of the target wrong.', 'That happens. It is a bet against everybody else who looks at the company, and here there is a better reason in plain sight.'],
        ['The buyer has spare cash that earns very little.', 'It could hand that cash to its owners. Having money is no reason to overpay.'],
        ['The deal raises the buyer’s earnings per share.', 'It may. With a cheap loan nearly any purchase does, and the $75m would still be gone.'],
      ]),
      solution: solution('Together they can save money that neither could save alone.', [step('Money that two companies can make together, and could not make apart, is called a [[synergies|synergy]]. It is the usual reason to pay more than the market does.')]),
    }),
    ask({
      kind: 'sort', seconds: 50,
      prompt: 'Not everything in the plan is a synergy. A saving on costs, extra revenue, or neither?',
      bins: [{ id: 'cost', label: 'Cost' }, { id: 'more', label: 'Revenue' }, { id: 'none', label: 'Neither' }],
      cards: [
        { text: 'One truck on each street in place of two', bin: 'cost', why: 'The dairy decides this by itself. It can name the trucks and the date.' },
        { text: 'Cheaper bottles, by ordering for both', bin: 'cost', why: 'A larger order usually gets a better price, and it is easy to check on the bill.' },
        { text: 'The target’s yogurt, sold to schools the buyer serves', bin: 'more', why: 'The schools have to want it. Customers decide this one.' },
        { text: 'One yearly audit in place of two', bin: 'cost', why: 'Two companies need two audits. One company needs one.' },
        { text: 'Growth that the target had planned anyway', bin: 'none', why: 'It would come without the deal, so it is already in the $300m.' },
      ],
      solution: solution('Three are cost savings, the yogurt is extra revenue, and the growth is neither.', [step('Ask who decides. The buyer decides about its costs, and customers decide what they buy. That is why bankers trust the cost savings more, and count only a part of the extra sales.')]),
    }),
    play({
      title: 'What does it have to save?',
      text: 'Savings come every year and the premium is paid once, so turn the savings into one value first. They are taxed at 25%. The owners want 10% a year on their money, so a saving that lasts is worth ten times what is left after tax.',
      dials: [dial('saved', 'Savings, before tax', 'usdm', 0, [0, 30, 2], 0), dial('premium', 'Premium', 'usdm', PRICE - WORTH, [0, 150, 15], 0)],
      work: (v) => {
        const s = split({ saved: v.saved, premium: v.premium }), left = s.buyer;
        return {
          out: [out('Savings a year, after tax', v.saved * 0.75), out('What they are worth today', s.synergies, { decimals: 0 }), out('Paid to the sellers for them', s.premium, { decimals: 0 }), out('Left for the buyer', left, { strong: true, decimals: 0 })],
          say: same(left, 0, 1e-6) ? 'The savings are worth exactly what the sellers were paid for them.' : left > 0 ? `The savings are worth ${$(left)} more than the premium. That is the buyer’s gain.` : `The savings are worth ${$(-left)} less than the premium. The buyer’s owners lose that much.`,
        };
      },
      goal: {
        text: 'Leave the premium at $75m. Find the savings at which the buyer’s owners neither gain nor lose.',
        done: (v) => same(v.premium, PRICE - WORTH) && same(split({ saved: v.saved }).buyer, 0, 1e-6),
        hint: 'What yearly amount after tax is worth $75m, if it is worth ten times that?',
        after: 'It takes $10m a year. After tax that is $7.5m, and ten times that is $75m. So the first $10m of savings belongs to the sellers, and they were paid for it in advance. The buyer only gains what it saves beyond that.',
      },
    }),
    ask((rng) => {
      const saved = rng.step(12, 40, 4), cost = rng.pick([10, 20, 30, 40].filter((c) => c !== saved * 2.5)), value = worth(saved) - cost, gain = rng.pick([-50, -30, -20, 20, 30, 50].filter((g) => value - g >= 40)), premium = value - gain;
      return {
        kind: 'number', seconds: 70,
        prompt: 'Another deal, with one thing added. Closing depots and paying people who leave costs money first. Write a loss with a minus.',
        show: [facts([fact('Premium', premium, 'usdm', 0), fact('Savings a year, before tax', saved, 'usdm', 0), fact('One-time cost of getting them, after tax', cost, 'usdm', 0), fact('Tax rate', 0.25, 'pct', 0), fact('Return the owners want', RETURN, 'pct', 0)])],
        fields: [
          field('value', 'What the savings are worth, less that cost', value, 'usdm', { decimals: 0, traps: [trap(worth(saved), 'The savings are worth that before what it takes to get them. Take the one-time cost off.'), trap(saved / RETURN - cost, 'Savings are profit, so they are taxed. Take off 25% before you multiply.')] }),
          field('gain', 'What the buyer’s owners gain or lose', gain, 'usdm', { decimals: 0, traps: [trap(-gain, 'Right size, other direction. Take the premium off what the savings are worth.')] }),
        ],
        hints: ['Take off the tax, then multiply by ten. Then take off the one-time cost.', 'The premium is what the owners paid for all this. A loss is a minus.'],
        solution: solution(`The savings are worth ${$(value)}, so the owners ${gain > 0 ? 'gain' : 'lose'} ${$(Math.abs(gain))}.`, [
          step('Savings after tax.', `${$(saved)} * (1 - 25%) = ${$(saved * 0.75)}`),
          step('At a 10% return, a yearly amount that lasts is worth ten times that.', `${$(saved * 0.75)} // 10% = ${$(worth(saved))}`),
          step('Take off what it costs to get them.', `${$(worth(saved))} - ${$(cost)} = ${$(value)}`),
          step('Take off the premium.', `${$(value)} - ${$(premium)} = ${$(gain)}`),
        ]),
      };
    }),
    scene(
      ['renata', 'The CEO says the deal also brings $40m of extra sales. Add that.'],
      ['dana', 'I add the profit on it. If 25% is left after the milk, the bottles and the driver, that is $10m before tax. Then I count a part of it, because customers still have to say yes, and I show the deal without it.'],
      ['hollis', 'Ask which customers, by name, and who is going to call them. If nobody knows, leave it out.'],
    ),
    play({
      title: 'Who gets the savings?',
      text: `The dairies plan to save $${PLAN}m a year, worth $${worth(PLAN)}m today. The price is still $375m. Paid in cash, the sellers leave with it. Paid in new shares, they own a quarter of the two dairies together.`,
      dials: [dial('here', 'Part of the plan that arrives', 'pct', 1, [0, 1, 0.1], 0), dial('stock', 'Part paid in new shares', 'pct', 0, [0, 1, 0.25], 0)],
      work: (v) => {
        const s = split({ saved: PLAN * v.here, stock: v.stock });
        return {
          out: [out('What the savings are worth', s.synergies), out('The sellers gain', s.target), out('The buyer’s owners gain', s.buyer, { strong: true })],
          say: same(s.buyer, 0, 1e-6) ? 'The savings only cover the premium, so the sellers get all of the gain.' : s.buyer > 0 ? `Both sides gain. The sellers get ${$(s.target)} of the ${$(s.synergies)}.` : `The sellers still gain ${$(s.target)}. The buyer’s owners lose ${$(-s.buyer)}.`,
        };
      },
      goal: {
        text: 'Suppose none of the savings arrive. Find the way of paying that costs the buyer’s owners the least.',
        done: (v) => v.here === 0 && v.stock === 1,
        hint: 'Bring the first dial to zero. Then see what the second one does to the loss.',
        after: 'Paid in cash, the sellers take their $75m and leave, and the buyer’s owners carry the whole loss. Paid in shares, the sellers own a quarter of it all, so they carry a quarter of the loss. When the savings do arrive, they get a quarter of those too.',
      },
    }),
    ask((rng) => {
      const [premium, saved] = rng.pick([[90, 16], [150, 16], [120, 20], [180, 20], [240, 40], [360, 40]] as const), v = worth(saved), left = v - premium;
      return {
        kind: 'recall', talk: 35, seconds: 60,
        prompt: `Your turn, out loud. “We are paying a premium of ${$(premium)} and expect to save ${$(saved)} a year. Is that enough?” Use a tax rate of 25% and a return of 10%.`,
        points: [
          { id: 'value', must: true, text: `Turns the savings into one value: ${$(saved * 0.75)} a year after tax, worth ${$(v)} at a 10% return.` },
          { id: 'premium', must: true, text: `Compares that with the premium: ${$(Math.abs(left))} ${left > 0 ? 'is left for the buyer’s owners' : 'is missing'}.` },
          { id: 'cost', text: 'Says that it costs something to get the savings, and that comes off.' },
          { id: 'risk', must: true, text: 'Says that the sellers are paid in advance, and the buyer carries the risk that the savings fall short.' },
          { id: 'where', text: 'Asks where the savings come from: which sites, which contracts, by when.' },
        ],
        solution: solution(`${left > 0 ? 'Yes, if they arrive' : 'No'}. ${$(saved)} is ${$(saved * 0.75)} after tax, and at a 10% return that is worth ${$(v)}. The premium is ${$(premium)}, so ${left > 0 ? `the owners keep ${$(left)}, less what it costs to get there` : `the owners are ${$(-left)} short, before what it costs to get there`}. The sellers are paid today, so the buyer carries the risk. I would ask which sites and contracts the savings come from.`, [
          step('Take off the tax and divide by the return.', `${$(saved)} * (1 - 25%) // 10% = ${$(v)}`), step('Take off the premium.', `${$(v)} - ${$(premium)} = ${$(left)}`),
        ]),
        follow: [{ ask: 'Would you rather have $10m of cost savings or $10m of extra sales?', answer: 'The savings. $10m of cost saved is $10m of profit before tax, and the buyer decides whether it happens. Extra sales bring costs with them, and customers have to say yes.' }],
      };
    }),
    keep('A premium pays the sellers in advance for savings that have not happened yet. The buyer only gains what it saves beyond that.'),
  ],
};
