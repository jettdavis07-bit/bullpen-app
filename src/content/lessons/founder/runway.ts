/** Fourteen months of money, and a round that takes six. When to start raising, what a hiring plan does to that day, and the small cut that decides whether a company needs a round at all. */
import { same } from '~/core/num';
import { forecast, runwayOf, whenToRaise } from '~/finance/startup/runway';
import { cash } from '~/finance/startup/words';
import { $, ask, dial, dollars, field, keep, many, n, out, play, scale, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

/** The parking app, by the month. */
const BANK = 4.2, SPENDS = 0.45, EARNS = 0.15, EACH = 0.01, TAKES = 6, SPARE = 6;
const START = { people: 0, round: TAKES };
function plan({ people, round }: Record<string, number>) {
  const r = runwayOf({ cash: BANK, spends: SPENDS + people * EACH, earns: EARNS });
  return { burn: r.net, months: r.months!, ...whenToRaise({ months: r.months!, takes: round, spare: SPARE }) };
}
const NOW = plan(START);
/** The younger company that has nobody to ask. The dials are in dollars, and the engine counts in millions. */
const HAS = 0.5, SELLS = 0.1, COSTS = 0.2, GROWS = 0.08;
const ahead = ({ growth, cut }: Record<string, number>) => forecast({ cash: HAS, sales: SELLS, growth, costs: COSTS - cut / 1e6, months: 24 });
const FREE = ahead({ growth: GROWS, cut: 0 }), SAVED = ahead({ growth: GROWS, cut: 10_000 });

export const lesson: Lesson = {
  id: 'founder.runway',
  title: 'Fourteen months of money. When do you have to start raising?',
  blurb: 'A round takes longer than people think, and it goes badly for a founder who is running out.',
  minutes: 7,
  steps: [
    text(`You run an app that rents out empty parking spots. There is ${$(BANK)} in the bank. Each month you spend ${cash(SPENDS)} and take in ${cash(EARNS)}, so you lose ${cash(NOW.burn)}. That is your net [[burn rate|burn]], and the money lasts ${n(NOW.months)} months. That is your [[runway]].\n\nYour last round took six months, from the first call to the money in the bank. And on the day the next one arrives, you want six months of cash left.`),
    ask({
      kind: 'choice', fixed: true, seconds: 40,
      prompt: 'How long can you wait before you start raising?',
      options: scale(['Not at all', 'Two months', 'Five months', 'Eight months'], 1, [
        'You can start today, and the money would arrive with eight months of cash left. Your plan gives you two more months to get something done first.',
        'Six months for the round and six to spare leave two of the 14.',
        'The money would arrive in month 11, with only three months of cash left.',
        'The money would arrive in month 14, on the day the bank is empty.',
      ]),
      solution: solution('Two months.', [
        step('Divide the cash by what you lose each month.', `${$(BANK)} / ($0.45m - $0.15m) = ${n(NOW.months)}`),
        step('Count back from the day it is gone: six months to spare, and six for the round.', `${n(NOW.months)} - ${SPARE} - ${TAKES} = ${n(NOW.start)}`),
        step('Why six to spare? An investor can do this sum too. One who sees that you run out in four weeks only has to wait, and the price comes down.'),
      ]),
    }),
    play({
      title: 'And the hiring plan?',
      text: `Your plan has new people in it. Each one costs ${cash(EACH)} a month, with taxes and insurance. And nobody knows how long the next round will take.`,
      dials: [dial('people', 'New people', 'int', START.people, [0, 12, 1]), dial('round', 'Months the round takes', 'int', START.round, [3, 9, 1])],
      work: (v) => {
        const p = plan(v);
        return {
          out: [out('You lose each month', p.burn * 1e6, dollars), out('Months of money', p.months, { unit: 'num', decimals: 1 }), out('Months you can wait', p.start, { unit: 'num', decimals: 1, strong: true })],
          say: p.late > 1e-9 ? `You should have started ${many(+n(p.late, 1), 'month')} ago. The money would arrive with ${many(+n(p.months - v.round, 1), 'month')} of cash left, and you wanted six.` : same(p.start, 0) ? 'There is no time to wait. Start today.' : 'Start by then, and the money arrives with six months of cash left.',
        };
      },
      goal: {
        text: 'Leave the round at six months. Find how many people you can add before you have to start today.',
        done: (v) => v.round === TAKES && same(plan(v).start, 0) && same(plan(v).late, 0),
        hint: `Twelve months of money is where the waiting ends. What can you lose each month to make ${$(BANK)} last twelve?`,
        after: 'Five. They cost $50,000 a month, and that takes two of your 14 months. Both come out of the time you could have waited. So a hiring plan moves the day you have to start raising, and a big customer who leaves moves it too. Do this sum again before you sign the offers.',
      },
    }),
    scene(
      ['renata', 'The round will be done by then. Why keep six months of cash that you may never need?'],
      ['hollis', 'I saw a fund walk away on the morning the money was due. The founder could pay her people for nine more days.'],
      ['theo', 'With six months left she could have called the next fund.'],
      ['hollis', 'And if the next one says no as well?'],
    ),
    play({
      title: 'What if nobody says yes?',
      text: `A younger company has ${cash(HAS)} and no investor. It sells ${cash(SELLS)} this month, and it spends ${cash(COSTS)} every month.`,
      dials: [dial('growth', 'Sales grow each month', 'pct', GROWS, [0.06, 0.12, 0.01], 0), dial('cut', 'Costs cut each month', 'usd', 0, [0, 40_000, 5000])],
      work: (v) => {
        const f = ahead(v), rows = f.rows.slice(0, 14);
        return {
          out: [out('Makes money from month', f.profitIn!, { unit: 'int' }), out('Least cash it ever has', f.lowest.cash * 1e6, { ...dollars, strong: true })],
          chart: { kind: 'line', title: 'Cash at the end of each month', x: rows.map((r) => r.month), unit: 'usdm', xLabel: 'Month', series: [{ name: 'Cash', values: rows.map((r) => r.cash) }] },
          say: f.alive ? 'It gets to profit on the money it has.' : `The cash is gone in month ${f.outIn}.`,
        };
      },
      goal: {
        text: 'At 8% growth, find the smallest cut that keeps it alive.',
        done: ({ growth, cut }) => same(growth, GROWS) && cut === 10_000,
        hint: `It has ${cash(HAS)}. So the losses until the first good month may not add up to more than that.`,
        after: `${cash(0.01)} a month, which is 5% of the costs. It counts in every month, and it brings the first good month closer. So the lowest point is about ${cash(+(SAVED.lowest.cash - FREE.lowest.cash).toFixed(3))} higher. Founders have a name for a company that gets to profit on the money it has: default alive. Now try 6% growth, and see how much more it takes.`,
      },
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const months = r.pick([14, 15, 16, 18, 20]), people = r.pick([3, 4, 5, 6, 8, 10]), burn = r.pick([0.15, 0.2, 0.25, 0.3, 0.35, 0.4]), earns = r.pick([0.05, 0.08, 0.1, 0.12, 0.2]), takes = r.pick([4, 5, 6]), after = burn + people * EACH; return { months, people, burn, earns, takes, after, spends: burn + earns, bank: months * after, start: months - takes - SPARE }; }, (x) => whole(x.bank * 10) && x.start >= 2 && x.months - x.bank / (x.after + x.earns) > 1.5 && x.bank / x.burn - x.months > 1.5);
      return {
        kind: 'number', seconds: 80,
        prompt: `Another company has ${$(d.bank)}. It spends ${cash(d.spends)} a month and takes in ${cash(d.earns)}. Next week ${many(d.people, 'new person', 'new people')} will start, at ${cash(EACH)} each a month. A round takes about ${d.takes} months, and they want ${SPARE} months of cash left when the money arrives.`,
        fields: [
          field('months', 'Months of money, with the new people', d.months, 'num', { traps: [
            trap(d.bank / d.burn, 'That leaves out the new people. They start next week, so their pay belongs in the sum.'),
            trap(d.bank / (d.after + d.earns), 'That divides by all the spending. Take off the money that comes in.'),
          ] }),
          field('start', 'Months they can wait', d.start, 'num', { traps: [
            trap(d.months - d.takes, 'Then the money arrives on the day the bank is empty. Take off the months they want left as well.'),
            trap(d.months - SPARE, 'That leaves no time for the round itself.'),
          ] }),
        ],
        hints: ['First add the new people to the spending. Then take off what comes in.', 'Count back from the month the money is gone.'],
        solution: solution(`The money lasts ${d.months} months, and they can wait ${d.start}.`, [
          step('What they lose each month, with the new people.', `${cash(d.spends)} + ${d.people} * ${cash(EACH)} - ${cash(d.earns)} = ${cash(d.after)}`),
          step('The cash, over what they lose each month.', `${$(d.bank)} / ${cash(d.after)} = ${d.months}`),
          step('Take off the months to spare and the months the round takes.', `${d.months} - ${SPARE} - ${d.takes} = ${d.start}`),
        ]),
      };
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const months = r.pick([10, 11, 12]), burn = r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), earns = r.pick([0.05, 0.1, 0.15, 0.2]); return { months, burn, earns, spends: burn + earns, bank: months * burn, left: months - TAKES }; }, (x) => whole(x.bank * 10));
      return {
        kind: 'recall', talk: 40, seconds: 75,
        prompt: `Your turn, out loud. “You have ${$(d.bank)} in the bank. You spend ${cash(d.spends)} a month and take in ${cash(d.earns)}. How long do you have, and when do you start raising?”`,
        points: [
          { id: 'net', must: true, text: `Uses what you lose each month, ${cash(d.burn)}.` },
          { id: 'months', must: true, text: `Gets ${d.months} months.` },
          { id: 'now', must: true, text: 'Starts now, because a round takes months and you want cash left at the end.' },
          { id: 'plan', text: 'Does the sum again with the hiring plan in it.' },
        ],
        solution: solution(`${d.months} months, and I would start now. I lose ${cash(d.burn)} a month, and ${$(d.bank)} covers ${d.months} of those. A round can take six months, so the money would arrive with ${d.left} months of cash left. I would not want it later than that. Once investors can see that I am running out, they only have to wait. I would also do the sum again with every hire in the plan, because each one brings the last day closer.`, [step('What you lose each month, how long that lasts, then count back.')]),
        follow: [
          { ask: 'Why do people try to raise enough for 18 to 24 months?', answer: 'Because the last twelve are taken. Six are for the next round and six are to spare. If I raise enough for twelve months, I am back on the phone the day the money arrives. With 18 to 24 I have six to twelve months to build something new to show.' },
          { ask: 'Six months of cash are left, and nobody has said yes. What do you do?', answer: 'I cut now, and only once. If I halve what I lose, six months become twelve. Then I look for money that needs no new investor: customers who pay for a year up front, bills that others owe us, and the investors I already have. I keep the wages and the payroll taxes aside, and I ask a lawyer about both, because in the US a founder can end up owing those taxes personally.' },
          { ask: 'What is a burn multiple?', answer: 'The dollars I lose for each new dollar of yearly revenue. If I burned $4m and recurring revenue grew by $5m, it is 0.8, which is very good. Above 2, investors start to ask hard questions. It counts every cost, so it is hard to make it look better than it is.' },
        ],
      };
    }),
    keep('Count back from the day the money is gone: six months to spare, and then the months a round takes. Every hire brings that day closer, and every cut moves it away.'),
  ],
};
