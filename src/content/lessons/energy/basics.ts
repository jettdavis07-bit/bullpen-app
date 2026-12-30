/** Four companies in Houston and one fall in the oil price. The producer is hit at once, the drilling company months later and harder, and the refinery turns out to live on a gap. */
import { crackSpread } from '~/finance/energy/downstream';
import { $, ask, dial, keep, MADE_UP, options, out, pct, play, ps, scene, solution, step, text, type Lesson } from './_kit';

const HIGH = 70, LOW = 56, EACH = 30;
/** One month of each, in millions of barrels and of dollars. All four make the same before the fall. */
const PRODUCER = { barrels: 1, cost: 40 }, PIPE = { barrels: 10, fee: 4, fixed: 10 }, REFINERY = { barrels: 2, gap: 21, running: 6 }, RIG = { cost: 15_000, days: 30 };
/** What happens after the fall, month by month. The last number in a list stays. */
const GAPS = [21, 26, 24, 22, 21], RIGS = [100, 100, 100, 100, 90, 80, 70, 60], RATES = [25, 25, 25, 25, 24, 22, 21, 20], FADE = { after: 9, by: 0.01 };
const at = (xs: readonly number[], month: number): number => xs[Math.min(month, xs.length - 1)], perDay = (x: number): string => `${ps(x)} a day`;
function later(month: number) {
  const oil = month ? LOW : HIGH, less = Math.max(0, month - FADE.after) * FADE.by, gap = at(GAPS, month), rigs = at(RIGS, month), rate = at(RATES, month) * 1000;
  return {
    less, gap, rigs, rate,
    producer: PRODUCER.barrels * (1 - less) * (oil - PRODUCER.cost),
    pipe: PIPE.barrels * (1 - less) * PIPE.fee - PIPE.fixed,
    refinery: REFINERY.barrels * (gap - REFINERY.running),
    driller: (rigs * (rate - RIG.cost) * RIG.days) / 1e6,
  };
}
const YEAR = later(12), CHEAP = 50;

export const lesson: Lesson = {
  id: 'energy.basics',
  title: 'Oil falls 20%. Who gets hurt, and when?',
  blurb: 'Four companies in Houston, one bad morning, and the different things they live on.',
  minutes: 7,
  steps: [
    text(`Four companies in Houston each made ${$(EACH)} last month.\n\n- One drills for oil and sells it at the price of the day.\n- One owns a pipeline and charges ${ps(PIPE.fee)} for every barrel that goes through.\n- One buys crude oil and turns it into gasoline and diesel.\n- One rents out drilling rigs with their crews, by the day.\n\nThis morning oil went from ${ps(HIGH)} to ${ps(LOW)} a barrel. Assume that it stays there.\n\n> note: ${MADE_UP}`),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'Make a guess. A year from now, whose profit is down the most?',
      options: options('The drilling company', 'Its customers send rigs back, and it has to charge less for the ones that still work. Move the months in the next step and watch it happen.', [
        ['The producer', `It is hit first, and it loses almost half of its profit. But it goes on selling oil from wells that it paid for long ago.`],
        ['The pipeline', `It gets ${ps(PIPE.fee)} a barrel, whatever the oil inside is worth. It feels a low price only once there is less oil to move.`],
        ['The refinery', 'Crude is what it buys, so cheap oil is a lower cost. For a few months it even earns more.'],
      ]),
      solution: solution('The drilling company.', [
        step(`The producer gets ${ps(HIGH - LOW)} less for each barrel, and its costs stay. What it keeps on a barrel falls by almost half.`, `$${HIGH} - $${PRODUCER.cost} = $${HIGH - PRODUCER.cost}, $${LOW} - $${PRODUCER.cost} = $${LOW - PRODUCER.cost}`),
        step(`The drilling company loses twice. A year later it has ${YEAR.rigs} rigs at work where it had ${RIGS[0]}, and each one leaves half as much.`, `${YEAR.rigs} * $5,000 * ${RIG.days} = ${$(YEAR.driller)}`),
      ]),
    }),
    play({
      title: 'Let the months go by',
      text: 'This is what each of the four makes in a month. Month 0 is the last one before oil fell.',
      dials: [dial('month', 'Months since oil fell', 'int', 0, [0, 18, 1])],
      work: ({ month }) => {
        const m = later(month), about = month === 0 ? -1 : month <= 3 ? 0 : month <= FADE.after ? 3 : 1;
        return {
          out: [m.producer, m.pipe, m.refinery, m.driller].map((x, i) => out(['The producer', 'The pipeline', 'The refinery', 'The drilling company'][i], x, { strong: i === about })),
          say: month === 0 ? `Oil is at ${ps(HIGH)}, and each of them makes ${$(EACH)} a month.`
            : month <= 3 ? `The producer gets ${ps(HIGH - LOW)} less for each barrel, and its costs are the same. The refinery pays less for crude, and fuel has not come down as far yet.`
              : month < 7 ? `Rig contracts run out, and producers do not sign new ones. ${m.rigs} rigs are at work, at ${perDay(m.rate)}.`
                : month <= FADE.after ? `${m.rigs} rigs are at work, at ${perDay(m.rate)}. Running one still costs ${perDay(RIG.cost)}.`
                  : `Old wells fade, and few new ones take their place. There is ${pct(m.less)} less oil to sell and to move, so now the pipeline feels it too.`,
        };
      },
      goal: {
        text: 'Find the first month in which the drilling company makes less than the producer.',
        done: ({ month }) => month === 6,
        hint: 'Nothing happens to it at first, because its rigs are under contract.',
        after: `It takes six months. The producer lost almost half on the first day, and then it went on selling oil. The drilling company felt nothing for three months. Then it lost customers and price at the same time, and it ends up with ${pct(1 - YEAR.driller / EACH)} less.`,
      },
    }),
    scene(
      ['renata', 'So who lives on what? One word for each.'],
      ['dana', 'The producer is [[upstream]] and lives on the price. The pipeline is [[midstream]] and lives on volume. The drilling company belongs to [[oilfield services]] and lives on what producers spend.'],
      ['renata', 'And the refinery?'],
      ['theo', 'That is [[downstream]]. It buys oil, so I thought it would just want cheap oil. It took me a while to see what it really wants.'],
    ),
    play({
      title: 'What does a refinery want?',
      text: `Three barrels of crude make about two of gasoline and one of diesel. Fuel is priced by the gallon, and a barrel has 42 gallons. Running this refinery costs ${ps(REFINERY.running)} a barrel.`,
      dials: [dial('crude', 'Crude, a barrel', 'ps', 70, [30, 100, 5], 0), dial('gasoline', 'Gasoline, a gallon', 'ps', 2, [1, 3, 0.1], 2), dial('diesel', 'Diesel, a gallon', 'ps', 2.5, [1, 3.5, 0.1], 2)],
      work: ({ crude, gasoline, diesel }) => {
        const c = crackSpread({ crude, gasoline, diesel }), fuel = 2 * c.gasolineBarrel + c.dieselBarrel, left = c.spread - REFINERY.running, shown = Math.round(left * 100) / 100;
        return {
          out: [out('Fuel from three barrels', fuel, { unit: 'ps' }), out('Three barrels of crude', 3 * crude, { unit: 'ps' }), out('Gap on one barrel', c.spread, { unit: 'ps', strong: true }), out('After running costs', left, { unit: 'ps' })],
          say: `The fuel sells for ${ps(fuel)}, and the crude for it cost ${ps(3 * crude)}. ${shown > 0 ? `After its running costs the refinery keeps ${ps(left)} on a barrel.` : shown < 0 ? `After its running costs the refinery loses ${ps(-left)} on a barrel.` : 'After its running costs nothing is left.'}`,
        };
      },
      goal: {
        text: `Bring crude down to ${ps(CHEAP)} or less, and make the refinery lose money all the same.`,
        done: ({ crude, gasoline, diesel }) => crude <= CHEAP && crackSpread({ crude, gasoline, diesel }).spread < REFINERY.running - 1e-9,
        hint: 'Cheap crude alone helps it. What else gets cheaper when people drive and fly less?',
        after: 'Crude was cheap and the refinery still lost money, because its fuel was cheap too. So the oil price on its own tells you little about a refinery. It lives on the gap between crude and fuel, which is called the [[crack spread]]. Three of crude, two of gasoline and one of diesel is the 3-2-1.',
      },
    }),
    ask({
      kind: 'match', seconds: 45,
      prompt: 'Four pieces of news on one morning. Which of the four companies calls a meeting first?',
      pairs: [
        { left: 'Crude gets cheaper, and gasoline gets cheaper by more', right: 'The refinery' },
        { left: 'A large field in Asia starts up and will sell oil for years', right: 'The producer' },
        { left: 'A new pipe opens next door and asks for less per barrel', right: 'The pipeline' },
        { left: 'Next year’s budgets for new wells are cut by a third', right: 'The drilling company' },
      ],
      hints: ['Ask what each piece of news changes: the price, the volume, the gap, or what producers spend.'],
      solution: solution('The gap is the refinery’s problem, the price the producer’s, the volume the pipeline’s, and the budgets the drilling company’s.', [
        step('More oil in the world means a lower price, and the producer sells at the price.'),
        step('Oil that takes the new pipe does not pay the old one.'),
        step('Fewer new wells need fewer rigs, a few months from now.'),
      ]),
    }),
    ask((rng) => {
      const [from, to, cost] = rng.pick([[80, 64, 30], [90, 72, 40], [75, 60, 25], [60, 48, 20], [65, 52, 39], [100, 80, 60]]), before = from - cost, now = to - cost, down = 1 - now / before;
      return {
        kind: 'recall', talk: 60, seconds: 85,
        prompt: `Out loud. “Oil falls 20% overnight, from ${ps(from)} to ${ps(to)}. Who gets hurt, and who does not?”`,
        points: [
          { id: 'up', must: true, text: `Producers first, and by more than 20%, because their costs stay. With ${ps(cost)} of costs, ${ps(before)} a barrel becomes ${ps(now)}, or ${pct(down)} less.` },
          { id: 'mid', must: true, text: 'Pipelines are paid a fee for each barrel. They hardly notice until there is less to move.' },
          { id: 'down', must: true, text: 'Refiners buy crude and live on the gap, so they may even gain for a while.' },
          { id: 'serve', must: true, text: 'Service companies come later and harder: fewer jobs, and a lower price for each.' },
          { id: 'who', text: 'Among producers, ask who has hedged and who has a lot of debt.' },
        ],
        solution: solution(`Producers first, and by more than 20%, because their costs stay where they are. One that spends ${ps(cost)} a barrel kept ${ps(before)}, and now it keeps ${ps(now)}. That’s ${pct(down)} less. Service companies come a few months later. Producers cut drilling, so there’s less work and a lower price for it. Pipelines get a fee per barrel, so they hardly notice unless volumes fall. Refiners buy crude, so they can gain for a while, as long as fuel gets cheaper more slowly. Among the producers, I’d ask who has hedged and who has a lot of debt.`, [step('Price, spending, volume, gap. Then the one question that sorts producers: hedges and debt.')]),
        follow: [
          { ask: 'Two producers each make 100,000 boe a day. Are they the same size?', answer: 'In energy, yes. A boe counts six thousand cubic feet of gas as one barrel, because they hold about the same heat. But with oil at $70 and gas at $3, those six bring in $18 and the barrel of oil $70. So I would ask how much of it is oil.' },
          { ask: 'Who gets paid when a well sells $100 of oil?', answer: 'The owner of the minerals takes a royalty off the top, say $25, and pays nothing to drill or run the well. The company that drilled it gets the other $75 and pays all of the bills. It also owes the state a production tax on its part.' },
          { ask: 'Where would you find these producers?', answer: 'For oil, the Permian in West Texas and New Mexico is the largest, and then there are the Eagle Ford in South Texas and the Bakken in North Dakota. For gas, the Marcellus and Utica around Pennsylvania, and the Haynesville in East Texas and Louisiana.' },
        ],
      };
    }),
    keep('Producers live on the price, pipelines on volume, refiners on the gap between crude and fuel, and service companies on what producers spend. Ask which of the four moved, and you know who is hurt.'),
  ],
};
