/** A fair price that lowers earnings per share, the mix of cash and shares at which it stops, and the whole sum in the order to say it. */
import { same } from '~/core/num';
import { $, ask, deal, dial, each, fact, facts, field, keep, out, pct, play, ps, scale, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

const LOAN = 300, STORES = { netIncome: 160, shares: 80, price: 25 }, GARDENS = { netIncome: 25, shares: 10 }, PRICE = 500;
/** The stores buy the garden centers. What is not paid in cash or with the loan is paid in new shares. */
const buy = ({ cash = 0, loan = 0, price = PRICE, saved = 0 }: { cash?: number; loan?: number; price?: number; saved?: number }) => deal({ buyer: STORES, target: GARDENS, offer: { total: price }, mix: { cash, debt: loan / price, stock: 1 - cash - loan / price }, cashRate: 0.04, debtRate: 0.06, synergies: { yearly: saved } });
/** What happened to one share, in words. */
const compare = (eps: number): string => (each(eps) === '$2.00' ? 'Each share earns $2.00, the same as without the deal.' : `Each share earns ${each(eps)}. Without the deal it would earn $2.00.`);

export const lesson: Lesson = {
  id: 'ma.accretion',
  title: 'The price was fair. Why did earnings per share fall?',
  blurb: 'A chain of hardware stores buys a chain of garden centers. Find the way of paying that leaves earnings per share where they were.',
  minutes: 8,
  steps: [
    text('A chain of hardware stores is buying a chain of garden centers for $500m. An outside firm calls the price fair. The garden centers earn $25m a year, so the stores will make more money than before.\n\nThe next morning somebody writes that the deal will lower the [[earnings per share]] of the stores. That is right too.'),
    ask({
      kind: 'choice', fixed: true, seconds: 40,
      prompt: 'The sellers are paid in new shares of the hardware stores. What will each share earn next year?',
      show: [facts([fact('The stores earn', 160, 'usdm', 0), fact('Their shares', 80, 'shares', 0), fact('So each share earns', '$2.00'), fact('Price of one share', 25, 'ps', 0), fact('The garden centers earn', 25, 'usdm', 0), fact('Their price', PRICE, 'usdm', 0)])],
      options: scale(['$1.60', '$1.85', '$2.00', '$2.31'], 1, [
        'That is the old $160m over the new number of shares. The garden centers bring $25m of their own.',
        'Profit goes up by $25m, and it has to be shared with 20 million new shares.',
        'It would stay there if the garden centers earned $2.00 for every new share. They earn $1.25.',
        'That is the new profit over the old 80 million shares. The sellers hold 20 million new ones now, and those get a part too.',
      ]),
      solution: solution('It falls from $2.00 to $1.85.', [
        step('The stores pay $500m with shares that are worth $25 each.', '$500m // $25 = 20m'),
        step('Add the two profits.', '$160m + $25m = $185m'),
        step('Spread them over the old shares and the new ones.', '$185m // (80m + 20m) = $1.85'),
        step('That is 7.5% less than before. A deal that lowers the buyer’s earnings per share is [[dilution|dilutive]]. One that raises them is [[accretion|accretive]].'),
      ]),
    }),
    play({
      title: 'Pay for it another way',
      text: 'The price stays at $500m. The stores have cash in the bank that earns 4% a year, less 25% tax. The dial says how much of the price comes from there. The rest is still paid in new shares.',
      dials: [dial('cash', 'Part paid in cash', 'pct', 0, [0, 1, 0.1], 0)],
      work: (v) => {
        const d = buy(v);
        return {
          out: [out('New shares', d.funding.newShares, { unit: 'shares', decimals: 0 }), out('Interest lost, after tax', -d.cost('cash')), out('Net income together', d.first.netIncome), out('Earnings per share', d.first.eps, { unit: 'ps', strong: true })],
          say: compare(d.first.eps),
        };
      },
      goal: {
        text: 'Find the smallest part in cash at which earnings per share do not fall.',
        done: (v) => same(v.cash, 0.6),
        hint: 'A share earned $2.00 without the deal. Go up from zero until you are back there.',
        after: 'At 60% the garden centers earn exactly what the money costs. The $300m of cash used to bring in $9m a year after tax. The 8 million new shares need $16m to earn $2.00 each. That makes $25m.',
      },
    }),
    {
      type: 'walk', title: 'With a loan, in the order you would say it',
      lines: [
        { say: '**How it is paid.** The stores keep their cash. They borrow $300m at 6% and pay the other $200m in shares worth $25 each.', math: '200 / 25 = 8' },
        { say: '**Both profits.** $160m from the stores and $25m from the garden centers.', math: '160 + 25 = 185' },
        { say: '**What the money costs, after tax.** Interest is $18m a year, and it lowers the tax bill by $4.5m.', math: '185 - 18 * (1 - 25%) = 171.5' },
        { say: '**Anything else that changes, after tax.** Savings go in. The yearly [[amortization]] of customer lists and technology that were bought comes off. This deal has neither.' },
        { say: '**Each share.** Divide by the old shares and the new ones. $1.95 is below $2.00, so this is still dilutive. A loan at 6% costs more than cash that was earning 4%.', math: '171.5 / (80 + 8) = 1.95' },
      ],
    },
    ask((rng) => {
      const d = until(rng, (r) => {
        const eps = r.pick([2, 2.5, 3, 4]), shares = r.pick([40, 50, 60, 80, 100]), price = eps * r.pick([10, 12, 14, 15, 16, 20]), half = r.step(60, 300, 20);
        const rate = r.pick([0.06, 0.08]), target = r.step(8, 60, 2), interest = half * rate, issued = half / price, together = shares * eps + target - interest * 0.75;
        return { eps, shares, price, half, rate, target, interest, issued, together, after: together / (shares + issued), multiple: (2 * half) / target };
      }, (x) => whole(x.issued, x.interest * 0.75 * 2, x.price * 2) && x.multiple >= 9 && x.multiple <= 22 && Math.abs(x.after - x.eps) >= 0.03 && x.after < 1.3 * x.eps);
      const up = d.after > d.eps;
      return {
        kind: 'number', seconds: 90,
        prompt: `Another deal, from the start. The buyer pays ${$(2 * d.half)} for a company, half with a loan and half with new shares. The tax rate is 25%.`,
        show: [facts([fact('The buyer earns', d.shares * d.eps, 'usdm'), fact('Its shares', d.shares, 'shares', 0), fact('Price of one share', d.price, 'ps'), fact('The target earns', d.target, 'usdm', 0), fact('Interest rate on the loan', d.rate, 'pct', 0)])],
        fields: [
          field('issued', 'New shares', d.issued, 'shares', { decimals: 1, traps: [trap(2 * d.issued, 'That pays all of the price in shares. Half of it comes from the loan.')] }),
          field('together', 'Net income together', d.together, 'usdm', { decimals: 1, traps: [trap(d.together - d.interest * 0.25, 'You took off all of the interest. It lowers the tax bill too, so only three quarters of it is lost.'), trap(d.together + d.interest * 0.75, 'The loan has to be paid for. Take off the interest, after tax.')] }),
          field('after', 'Earnings per share', d.after, 'ps', { decimals: 2, traps: [trap(d.together / d.shares, 'That leaves out the new shares. The sellers own them, and they get their part of the profit.')] }),
        ],
        hints: ['Half of the price, divided by the price of one share, is the number of new shares.', 'Add the two profits. Then take off the interest on the other half, less 25% tax.'],
        solution: solution(`${each(d.after)} a share. Without the deal it is ${each(d.eps)}, so the deal is ${up ? 'accretive' : 'dilutive'}.`, [
          step(`Half of the price is ${$(d.half)}, paid in shares worth ${ps(d.price)} each.`, `${$(d.half)} // ${ps(d.price)} = ${d.issued}m`),
          step(`The other ${$(d.half)} is borrowed at ${pct(d.rate)}. After tax that costs ${$(d.interest * 0.75)}.`, `${$(d.half)} * ${pct(d.rate)} * (1 - 25%) = ${$(d.interest * 0.75)}`),
          step('Add the two profits and take that off.', `${$(d.shares * d.eps)} + ${$(d.target)} - ${$(d.interest * 0.75)} = ${$(d.together)}`),
          step('Divide by the old shares and the new ones.', `${$(d.together)} // ${d.shares + d.issued}m = ${each(d.after)}`),
        ]),
      };
    }),
    scene(
      ['renata', 'Even with the loan the stores end up at $1.95. So it is a bad deal.'],
      ['theo', 'We only know about next year. The garden centers are growing. Once they earn $30m, with the stores still at $160m, each share is back above $2.00.'],
      ['dana', 'And accretive does not make it a good one. With a cheap enough loan, nearly any profitable company adds to earnings per share. Whether the price is right is a separate question.'],
    ),
    play({
      title: 'What can you change?',
      text: 'Keep the loan of $300m, and pay the rest in new shares. That is the $1.95 from before. Two things can still move: the price, and what the two chains save by sharing a head office.',
      dials: [dial('price', 'Price', 'usdm', PRICE, [300, 600, 25], 0), dial('saved', 'Savings, before tax', 'usdm', 0, [0, 20, 2], 0)],
      work: (v) => {
        const d = buy({ ...v, loan: LOAN }), eps = d.first.eps;
        return {
          out: [out('New shares', d.funding.newShares, { unit: 'shares', decimals: 0 }), out('Savings, after tax', d.cost('synergies')), out('Net income together', d.first.netIncome), out('Earnings per share', eps, { unit: 'ps', strong: true })],
          say: compare(eps),
        };
      },
      goal: {
        text: 'The sellers will not take less than $500m. Find the smallest savings that bring earnings per share back to $2.00.',
        done: (v) => same(v.price, PRICE) && same(buy({ ...v, loan: LOAN }).first.eps, 2),
        hint: 'Leave the price at $500m. How much do 88 million shares have to earn in all to make $2.00 each?',
        after: 'Giving 88 million shares $2.00 each takes $176m, and the two earn $171.5m. So $4.5m is missing after tax. Savings are taxed like any other profit, and it takes $6m of them to leave $4.5m. Bankers call them [[synergies]].',
      },
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 65,
      prompt: 'Your turn, out loud. “Walk me through a merger model.” Use the hardware stores if an example helps.',
      points: [
        { id: 'paid', must: true, text: 'Starts with the price and how it is paid: cash, new debt or new shares.' },
        { id: 'income', must: true, text: 'Adds the two net incomes.' },
        { id: 'costs', must: true, text: 'Takes off the interest on new debt and the interest lost on cash, both after tax.' },
        { id: 'else', text: 'Adds savings, and takes off the amortization of what was bought, after tax.' },
        { id: 'compare', must: true, text: 'Divides by the buyer’s shares plus the new ones, and compares with the buyer’s own earnings per share for the same year.' },
      ],
      solution: solution('Start with the price and what it is paid with. End with earnings per share, with the deal and without it.', [
        step('I start with the price and how it is paid: cash, debt or new shares. Then I add the two net incomes. I take off what the money costs after tax, which is interest on new debt and interest lost on the cash. Savings go in, and amortization of what was bought comes off.'),
        step('I divide that by the buyer’s old shares plus the new ones. If the result is higher than what the buyer would have earned per share alone that year, the deal is accretive.'),
      ]),
      follow: [
        { ask: 'Do the target’s own shares count?', answer: 'No. The buyer owns them after the deal, so they are gone. The only shares to add are new ones that the buyer issues.' },
        { ask: 'Which year do you look at?', answer: 'The first two or three full years. Savings take time to arrive, so the first year often looks the worst.' },
      ],
    }),
    keep('A deal raises earnings per share when the target earns more than the money for it costs, all after tax. Compare the same year with the deal and without it.'),
  ],
};
