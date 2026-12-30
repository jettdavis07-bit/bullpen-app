/** Two sisters sell coffee by the month. First what one customer leaves over a whole stay, then what the next customer costs, which the average hides. */
import { same, sum } from '~/core/num';
import { customerValue, orderProfit } from '~/finance/startup/unit';
import { ask, dial, dollars, field, keep, n, options, out, pct, play, scene, solution, step, text, times, trap, until, usd, whole, type Lesson } from './_kit';

/** One bag, in dollars, and what a customer cost last month. */
const BAG = { price: 30, making: 11, shipping: 6, cardFee: 1 }, LEFT = orderProfit(BAG).left, COST = 48, STOP = 0.125;
const customer = (leaves: number) => customerValue({ pays: BAG.price, serve: BAG.price - LEFT, leaves, cost: COST });
const WORTH = customer(STOP).simple;
/** New customers from the first $1,000 of ads in a month, from the second, and so on. The easy ones come first. */
const FOUND = [50, 32, 20, 12, 7, 4, 3, 2], EACH = 1000;
function month(ads: number) {
  const steps = Math.round(ads / EACH), won = sum(FOUND.slice(0, steps)), last = FOUND[steps - 1];
  return { won, last, average: ads / won, lastCost: EACH / last, left: won * WORTH - ads };
}
const now = month(6000), best = month(4000), next = month(5000);

export const lesson: Lesson = {
  id: 'founder.unit',
  title: `A customer costs ${usd(COST)} to win. Is that a lot?`,
  blurb: 'Follow one customer of a small coffee shop online. Then ask what the next one costs.',
  minutes: 7,
  steps: [
    text(`Two sisters roast coffee and sell it online. A customer gets one bag a month for ${usd(BAG.price)}, and can stop at any time.\n\nLast month the sisters spent $6,000 on ads and won ${now.won} customers. “That is ${usd(COST)} for each of them,” one of them says. “We pay ${usd(COST)} to sell a ${usd(BAG.price)} bag of coffee.”`),
    ask({
      kind: 'choice', seconds: 40,
      prompt: `Is ${usd(COST)} too much?`,
      show: [{ type: 'table', head: ['One bag', ''], rows: [['Price', usd(BAG.price)], ['Beans and the bag', `(${usd(BAG.making)})`], ['Shipping', `(${usd(BAG.shipping)})`], ['Card fee', `(${usd(BAG.cardFee)})`]] }],
      options: options('Nobody can say yet. How long do they stay?', `One bag does not pay the ${usd(COST)} back, and eight bags do it twice over. It all depends on what comes after the first bag.`, [
        [`Yes. They lose ${usd(COST - BAG.price)} on every new customer.`, 'That counts one bag. There is another one next month, and no second ad.'],
        [`Yes. A bag leaves ${usd(LEFT)}, so they lose ${usd(COST - LEFT)}.`, `${usd(LEFT)} is the right thing to count. But it comes in again next month, and the ${usd(COST)} is paid only once.`],
        ['No. Two bags bring in $60, so they are fine.', `That counts sales. The sisters keep only ${usd(LEFT)} of each ${usd(BAG.price)}.`],
      ]),
      solution: solution('It depends on how many bags a customer buys.', [
        step('What one bag leaves after its own costs. This is the [[contribution margin]].', `${usd(BAG.price)} - ${usd(BAG.making)} - ${usd(BAG.shipping)} - ${usd(BAG.cardFee)} = ${usd(LEFT)}`),
        step('So it takes four bags to pay for the ads.', `${usd(COST)} / ${usd(LEFT)} = ${n(COST / LEFT)}`),
        step(`What it costs to win a customer, here ${usd(COST)}, is called [[CAC]].`),
      ]),
    }),
    play({
      title: 'How long do they stay?',
      text: 'Some customers stop every month. Move how many, and see what an average one leaves over their whole stay.',
      dials: [dial('leaves', 'Customers who stop each month', 'pct', 0.25, [0.05, 0.4, 0.025], 1)],
      work: ({ leaves }) => {
        const c = customer(leaves);
        return {
          out: [out('Bags an average one buys', c.stay, { unit: 'num' }), out('What they leave in all', c.simple, dollars), out(`Times the ${usd(COST)}`, c.ratio, { unit: 'x', strong: true })],
          say: same(c.simple, COST) ? `A customer leaves exactly the ${usd(COST)} it took to win them.` : `A customer leaves $${n(c.simple, 0)} and cost ${usd(COST)} to win. Every new one ${c.simple < COST ? 'loses' : 'makes'} money.`,
        };
      },
      goal: {
        text: `Find the most that can stop each month while a customer still brings back twice the ${usd(COST)}.`,
        done: ({ leaves }) => same(leaves, STOP),
        hint: `Twice ${usd(COST)} is ${usd(2 * COST)}. How many bags is that, at ${usd(LEFT)} each?`,
        after: `Eight bags, so one in eight can stop each month. When the sisters count, that is what they find. A customer of theirs leaves ${usd(WORTH)}, which is called [[LTV]], for lifetime value. Many investors want to see three times the cost, because rent and salaries have to come out of it too.`,
      },
    }),
    play({
      title: '“Then let’s buy more ads”',
      text: `Each extra $1,000 finds fewer people, because the easiest ones were found first. Every customer still leaves ${usd(WORTH)}.`,
      dials: [dial('ads', 'Ads this month', 'usd', 6000, [1000, 8000, 1000], 0)],
      work: ({ ads }) => {
        const m = month(ads);
        return {
          out: [out('A customer cost, on average', m.average, dollars), out('With the last $1,000', m.lastCost, dollars), out('Left after the ads', m.left, { ...dollars, strong: true })],
          chart: { kind: 'bar', title: 'What a customer cost, one $1,000 after another', unit: 'usd', labels: FOUND.slice(0, ads / EACH).map((_, i) => `${i + 1}`), values: FOUND.slice(0, ads / EACH).map((x) => Math.round(EACH / x)), highlight: ads / EACH - 1 },
          say: `The last $1,000 won ${m.last} customers. At ${usd(WORTH)} each, they bring back ${usd(m.last * WORTH)}.`,
        };
      },
      goal: {
        text: 'Find the amount that leaves the sisters with the most money.',
        done: ({ ads }) => ads === 4000,
        hint: `When does one more customer cost more than the ${usd(WORTH)} they leave?`,
        after: `$4,000. The next $1,000 finds only ${next.last} people, at $${n(next.lastCost, 0)} each. At $6,000 the average still says ${usd(COST)}, half of what a customer leaves, and it looks fine. The last $2,000 lost ${usd(best.left - now.left)}. So ask what the next customer costs. The average hides it.`,
      },
    }),
    scene(
      ['renata', `Fine. $4,000 a month, and we keep ${usd(best.left)}.`],
      ['theo', `Over their whole stay. Today the $4,000 is gone, and even a customer who stays pays for their own ad only with the third bag. Grow fast enough and you run out of cash while every customer is worth having.`],
      ['dana', 'And one in eight is a guess until you have watched them leave. Take the people who joined in January and count who is left in June. That group is called a [[cohort]].'],
    ),
    ask((rng) => {
      const d = until(rng, (r) => {
        const sales = r.pick([40, 50, 60, 80]), profit = sales * r.pick([0.6, 0.7, 0.75, 0.8]), leaves = r.pick([0.04, 0.05]), cost = sales * 10 * r.pick([1.2, 1.4, 1.5, 1.6]), real = customerValue({ pays: sales, serve: sales - profit, leaves, cost });
        return { sales, profit, leaves, cost, worth: real.simple, ratio: real.ratio };
      }, (x) => whole(x.profit, x.cost, x.worth, x.ratio * 100));
      return {
        kind: 'number', seconds: 75,
        prompt: 'The founder of a software company says that a customer is worth five times what they cost to win. You ask how each number was made, and find this. What is it really?',
        show: [{ type: 'table', head: ['', 'The founder', 'You'], rows: [['Counted each month', `${usd(d.sales)} of sales`, `${usd(d.profit)} of profit`], ['Leave each month', '2%', pct(d.leaves)], ['Cost to win one', `${usd(d.sales * 10)}, ads only`, `${usd(d.cost)}, with salaries`]] }],
        fields: [
          field('worth', 'What a customer is worth', d.worth, 'usd', { decimals: 0, traps: [trap(d.sales / d.leaves, 'That uses sales. A customer is worth the profit they leave.'), trap(d.profit / 0.02, 'That still has 2% leaving each month.'), trap(d.profit * 12, 'That is one year. Divide by the part that leaves each month to get the whole stay.')] }),
          field('ratio', 'Times the cost to win one', d.ratio, 'x', { decimals: 2, within: { abs: 0.05 }, traps: [trap(d.worth / (d.sales * 10), 'That leaves out the salaries of the people who sell.')] }),
        ],
        hints: ['Profit a month, divided by the part that leaves each month.'],
        solution: solution(`${same(d.ratio, 1) ? 'Exactly what it costs to win one' : `${n(d.ratio, 2)} times the cost`}. The founder said five times.`, [
          step('What a customer is worth: profit a month, over the part that leaves.', `${usd(d.profit)} / ${pct(d.leaves)} = ${usd(d.worth)}`),
          step('Hold that against the full cost of winning one.', `${usd(d.worth)} / ${usd(d.cost)} = ${n(d.ratio, 2)}`),
          step(`${d.ratio < 1 ? 'Every new customer loses money, so growing makes it worse' : same(d.ratio, 1) ? 'Nothing is left for rent and everybody else’s pay' : 'That is a long way from the three that many investors want to see'}. Nobody has to be lying. The first customers are often friends and fans, and they stay. The next ones come from ads and leave sooner.`),
        ]),
      };
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const pays = r.pick([30, 40, 50, 60, 80]), serve = r.pick([5, 10, 15, 20]), leaves = r.pick([0.025, 0.04, 0.05]), cost = r.step(100, 500, 50); return { pays, serve, leaves, cost, ...customerValue({ pays, serve, leaves, cost }) }; }, (x) => x.serve <= x.pays / 3 && whole(x.simple / 50, x.payback * 2) && x.ratio >= 2.5 && x.ratio <= 5), stay = n(d.stay, 0);
      return {
        kind: 'recall', talk: 40, seconds: 75,
        prompt: `Your turn, out loud. “A customer pays ${usd(d.pays)} a month and costs ${usd(d.serve)} a month to serve. ${pct(d.leaves)} of customers leave every month, and it costs ${usd(d.cost)} to win one. Is that a good business?”`,
        points: [
          { id: 'keep', must: true, text: `Uses the ${usd(d.keep)} that is left after serving them, and not the ${usd(d.pays)}.` },
          { id: 'worth', must: true, text: `They stay ${stay} months on average, so one is worth about ${usd(d.simple)}.` },
          { id: 'ratio', must: true, text: `That is about ${times(d.ratio)} the ${usd(d.cost)}.` },
          { id: 'back', text: `The ${usd(d.cost)} comes back in ${n(d.payback)} months.` },
          { id: 'next', text: 'Would check how long customers have been watched, or what the next one costs.' },
        ],
        solution: solution(`${d.ratio >= 3 ? 'Yes, on these numbers' : 'It makes money, and it could be better'}. I keep ${usd(d.keep)} a month on each customer. If ${pct(d.leaves)} leave every month, the average one stays ${stay} months, so each is worth about ${usd(d.simple)}. It costs ${usd(d.cost)} to win one, so I get back about ${times(d.ratio)} what I spend, and I have my money back in ${n(d.payback)} months. Many investors want to see at least three. I’d check the ${pct(d.leaves)} first, and then what the next customers cost, because the average can hide that.`, [step('What you keep each month, how long they stay, what one costs. Then the number you trust least.')]),
        follow: [
          { ask: 'A $60 shirt leaves you $10 after every cost, ads included. You run a 20% off sale. What happens?', answer: 'I take in $12 less, and nearly all of the costs stay. So each shirt loses about $2, and selling more of them makes it worse. I would do it to clear old stock, and not to make this month’s sales look bigger.' },
          { ask: 'A marketplace has $50m of sales and keeps 12%. How big is it?', answer: 'It is a $6m business. The $50m is what buyers paid, and most of that belongs to the sellers. If card fees are 3% of the $50m, that is another $1.5m gone. So any multiple goes on the $6m or on what is left of it.' },
          { ask: 'A software company loses 10% of its customers in a year and still grows without new ones. How?', answer: 'Those who stay buy more. Say 100 customers pay $10,000 each. Ten leave, and the other 90 now pay $12,500. That is $1.125m from the same group that paid $1m, so 112.5%. It is called net revenue retention.' },
        ],
      };
    }),
    keep(`Hold the ${usd(COST)} against what a customer leaves over their whole stay, after every cost of serving them. Then ask what the next customer costs, because the average hides it.`),
  ],
};
