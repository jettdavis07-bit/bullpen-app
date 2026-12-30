/** Two P/Es in an elevator, the same yardstick for cash and loans, and a customer list that proves the rule wrong. */
import { same } from '~/core/num';
import { ask, deal, dial, field, keep, options, out, pct, play, scale, scene, solution, step, text, trap, type Lesson } from './_kit';

/** A company bought in stock that earns a quarter of what the buyer earns, at any two P/Es. */
const swap = (mine: number, paid: number) => deal({ buyer: { netIncome: 100, shares: 100, price: mine }, target: { netIncome: 25, shares: 10 }, offer: { total: 25 * paid }, mix: { stock: 1 } });
/** The profit that goes with $100 at a P/E. */
const per100 = (pe: number): number => 100 / pe;
const usd = (v: number): string => (same(v, Math.round(v)) ? `$${Math.round(v)}` : `$${v.toFixed(2)}`);

const YEARLY = 120, BOUGHT = 24;
/** A buyer at 20 times earnings pays 15 times. Part of the price is a customer list, written off over so many years. */
const listed = (list: number, years: number) => deal({ buyer: { netIncome: YEARLY, shares: 40, price: 60 }, target: { netIncome: BOUGHT, shares: 10 }, offer: { total: 15 * BOUGHT }, mix: { stock: 1 }, writeUps: { intangibles: list, years } });
const BY_RULE = listed(0, 10).first.percent!;

export const lesson: Lesson = {
  id: 'ma.rules',
  title: 'Two P/Es and five seconds. Accretive or dilutive?',
  blurb: 'Turn a P/E upside down and the answer is in it. Then meet the deal where the rule is wrong.',
  minutes: 7,
  steps: [
    scene(
      ['hollis', 'Quick one before my floor. Our client trades at 25 times earnings. It wants to buy a company at 16 times, all in stock. Does that raise its earnings per share?'],
      ['theo', 'You have two numbers and about five seconds. That is enough, once you know what to compare.'],
    ),
    ask({
      kind: 'choice', fixed: true, seconds: 25,
      prompt: 'The buyer trades at a [[P/E]] of 25 and pays a P/E of 16, in new shares. What happens to its earnings per share, or EPS?',
      options: scale(['They go up.', 'They stay where they are.', 'They go down.', 'Nobody can tell without the full numbers.'], 0, [
        'It hands over stock with little profit in it and gets more profit back.',
        'That is what happens when the two P/Es are the same.',
        'New shares do take a part of the profit. The company it buys brings in more than that.',
        'You need them to say by how much. The direction is in the two P/Es, as long as nothing else changes.',
      ]),
      solution: solution('They go up. The deal is accretive.', [
        step('A P/E of 25 means $25 for each $1 of yearly profit. So $100 of the buyer’s stock has $4 of profit in it.', '$100 // 25 = $4'),
        step('At 16 times earnings, $100 buys more profit than that.', '$100 // 16 = $6.25'),
        step('The buyer gives up $4 and gets $6.25. The $2.25 between them goes to everybody who holds the stock.'),
      ]),
    }),
    play({
      title: 'What $100 of stock is worth in profit',
      text: 'A new pair. This company trades at 12 times earnings and pays 18 times, in stock, for one that earns a quarter of what it earns itself.',
      dials: [dial('mine', 'The buyer’s own P/E', 'x', 12, [8, 30, 1], 0), dial('paid', 'The P/E it pays', 'x', 18, [8, 30, 1], 0)],
      work: (v) => {
        const gives = per100(v.mine), gets = per100(v.paid), change = swap(v.mine, v.paid).first.percent!;
        return {
          out: [out('Profit in $100 of its stock', gives, { unit: 'usd' }), out('Profit that $100 buys', gets, { unit: 'usd' }), out('Change in EPS', change, { unit: 'pct', strong: true })],
          say: v.mine === v.paid ? 'It gives up as much profit as it gets, so nothing changes.' : `For each $100 it gives up ${usd(gives)} of profit and gets ${usd(gets)}. The deal is ${v.mine > v.paid ? 'accretive' : 'dilutive'}.`,
        };
      },
      goal: {
        text: 'The sellers want 18 times earnings and will not move. Make the deal accretive.',
        done: (v) => v.paid === 18 && v.mine > 18,
        hint: 'The price stays at 18 times. What is the buyer paying with?',
        after: 'The company it buys is no better than before. Only the buyer’s own stock went up, so it has to hand over fewer shares. That is the rule: in stock, a deal is accretive when the buyer’s P/E is higher than the P/E it pays.',
      },
    }),
    scene(
      ['renata', 'Stock is one way to pay. What if they borrow?'],
      ['theo', 'Ask the same thing: what does $100 cost in profit each year? A loan at 8% costs $8 of interest, and $6 after 25% tax. Cash that was earning 4% costs $3 after tax. Then compare that with the profit $100 buys.'],
      ['dana', 'And take the P/E at the price you pay, with the premium in it. The one on the stock screen leaves it out.'],
    ),
    ask({
      kind: 'rapid', seconds: 40,
      prompt: 'Five quick ones. What does each $100 cost, or bring in, as profit after tax? The tax rate is 25%.',
      items: [
        { ask: 'Stock of a buyer at 20 times earnings', answer: 5, unit: 'usd' },
        { ask: 'A loan at 8%', answer: 6, unit: 'usd' },
        { ask: 'A target bought at 10 times earnings', answer: 10, unit: 'usd' },
        { ask: 'Cash that was earning 4%', answer: 3, unit: 'usd' },
        { ask: 'A target bought at 12.5 times earnings', answer: 8, unit: 'usd' },
      ],
      solution: solution('$5, $6, $10, $3 and $8.', [step('For a P/E, divide 100 by it.', '$100 // 20 = $5'), step('For interest, take off the tax it saves.', '$8 * (1 - 25%) = $6')]),
    }),
    ask((rng) => {
      // A rate and a P/E at which each mistake ends at a number of its own.
      const [rate, mine] = rng.pick([[0.06, 10], [0.06, 12.5], [0.06, 20], [0.06, 25], [0.08, 10], [0.08, 20], [0.1, 12.5], [0.1, 25]] as const), stock = per100(mine), loan = rate * 75, cost = (stock + loan) / 2, paid = rng.pick([10, 12.5, 16, 20, 25].filter((p) => Math.abs(per100(p) - cost) > 0.3)), gets = per100(paid), up = gets > cost;
      return {
        kind: 'number', seconds: 60,
        prompt: `Half and half. A buyer trades at ${mine} times earnings and can borrow at ${pct(rate)}. It pays ${paid} times earnings for a company, half with the loan and half in stock. The tax rate is 25%. Look at $100 of the price.`,
        fields: [
          field('cost', 'What it costs in profit', cost, 'usd', { decimals: 2, traps: [trap((stock + rate * 100) / 2, 'You used the interest before tax. Interest lowers the tax bill, so take 25% off it first.'), trap(stock, 'That is all stock. Half of the money is a loan.'), trap(loan, 'That is all loan. Half of the money is stock.')] }),
          field('gets', 'The profit it buys', gets, 'usd', { decimals: 2, traps: [trap(stock, 'That is the buyer’s own P/E. Use the one it pays.')] }),
        ],
        hints: ['Work out what $100 of stock costs and what $100 of the loan costs, both after tax. Then take the middle.'],
        solution: solution(`It costs ${usd(cost)} and buys ${usd(gets)}, so the deal is ${up ? 'accretive' : 'dilutive'}.`, [
          step(`Stock at ${mine} times earnings.`, `$100 // ${mine} = ${usd(stock)}`),
          step('The loan, after tax.', `$100 * ${pct(rate)} * (1 - 25%) = ${usd(loan)}`),
          step('Half of each.', `(${usd(stock)} + ${usd(loan)}) // 2 = ${usd(cost)}`),
          step(`The company costs ${paid} times earnings. Compare the two.`, `$100 // ${paid} = ${usd(gets)}`),
        ]),
      };
    }),
    play({
      title: 'The rule says yes. The model says no.',
      text: `A buyer at 20 times earnings makes $${YEARLY}m a year. It pays 15 times, in stock, for a company that makes $${BOUGHT}m. But part of the price is for a list of customers. That goes on the buyer’s books and is written off over some years, which is called [[amortization]].`,
      dials: [dial('list', 'The customer list', 'usdm', 0, [0, 200, 10], 0), dial('years', 'Written off over', 'years', 10, [5, 15, 5], 0)],
      work: (v) => {
        const d = listed(v.list, v.years), change = d.first.percent!;
        return {
          out: [out('Change by the rule', BY_RULE, { unit: 'pct', linked: true }), out('Written off each year', v.list / v.years), out('Off net income, after tax', -d.cost('amortization')), out('Change in the model', change, { unit: 'pct', strong: true })],
          say: same(change, 0) ? 'The list takes away exactly what the lower P/E brought in.' : change > 0 ? (v.list === 0 ? 'With no list to write off, the rule and the model agree.' : 'The list takes away a part of the gain. The deal is still accretive.') : 'The list costs more than the lower P/E brings in. The deal is dilutive, whatever the rule says.',
        };
      },
      goal: {
        text: 'Find a customer list that uses up exactly all of the gain.',
        done: (v) => same(listed(v.list, v.years).first.percent!, 0),
        hint: 'The gain is $6m a year after tax. How much can be written off before tax to cost $6m?',
        after: 'Writing off $8m a year costs $6m after tax, and $6m was all there was to gain. The rule sees two P/Es and nothing else. Amortization and fees make the answer worse than it says, and savings make it better.',
      },
    }),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'Hollis again: “This one has a P/E of minus 10 and we trade at 15. Minus 10 is lower than 15, so it is accretive.” What do you tell him?',
      options: options('It loses money, so its P/E means nothing. We would be dilutive.', 'We hand over new shares and get a loss for them. Both push earnings per share down.', [
        ['Yes, any P/E below our own is accretive.', 'The rule compares two profits. Here there is only one.'],
        ['Yes, as long as all of it is paid in stock.', 'Stock is where the rule works, and only when both companies make money.'],
        ['It depends on the tax rate.', 'No tax rate turns a loss into a profit.'],
      ]),
      solution: solution('The deal is dilutive.', [step('The rule asks how much profit $100 buys. Here it buys a loss.'), step('Only savings large enough to cover the loss and the new shares could change that.')]),
    }),
    ask((rng) => {
      const [mine, paid] = rng.pick([[25, 12.5], [20, 12.5], [10, 16], [12.5, 20], [20, 10]] as const), up = mine > paid, a = usd(per100(mine)), b = usd(per100(paid));
      return {
        kind: 'recall', talk: 25, seconds: 50,
        prompt: `Your turn, out loud. “A company at ${mine} times earnings buys one at ${paid} times, all in stock. Accretive or dilutive, and why?”`,
        points: [
          { id: 'way', must: true, text: `Says ${up ? 'accretive' : 'dilutive'}, because ${mine} is ${up ? 'higher' : 'lower'} than ${paid}.` },
          { id: 'why', must: true, text: `Explains it as profit: $100 of the buyer’s stock has ${a} in it, and $100 buys ${b}.` },
          { id: 'premium', text: 'Says that it has to be the P/E at the price paid, with the premium in it.' },
          { id: 'else', text: 'Says that amortization, fees or savings can change the answer.' },
        ],
        solution: solution(`${up ? 'Accretive' : 'Dilutive'}. For each $100 of stock the buyer gives up ${a} of profit and gets ${b}. That holds for the P/E at the price paid. New amortization or savings could still move it, so I would check that in the model.`, [step('Turn both P/Es upside down.', `$100 // ${mine} = ${a}`), step('Do the same with the P/E it pays.', `$100 // ${paid} = ${b}`)]),
        follow: [{ ask: 'And if it paid in cash?', answer: 'Then its own P/E does not matter. I would compare what the target earns on its price with what the cash was earning after tax.' }],
      };
    }),
    keep('In stock, a deal is accretive when the buyer’s P/E is higher than the P/E it pays. With cash or a loan, compare what the target earns on its price with what the money costs after tax.'),
  ],
};
