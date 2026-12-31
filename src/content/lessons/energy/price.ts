/** A swap at $70 and a year at $90: it looks like a mistake until the same year comes in at $50. Then a collar, where the student picks the floor and the bank sets the cap. */
import { payoffChart, realizedPrice, type Hedge } from '~/finance/energy/hedging';
import { $, ask, dial, fact, facts, keep, MADE_UP, options, out, play, ps, scene, solution, step, text, type Lesson } from './_kit';

const near = (v: number): string => $(v, 0);
/** Millions of barrels a year, all of them hedged. Running the business costs the same for each barrel at any price. */
const BARRELS = 10, RUN = 35, BILLS = 200, FIXED = 70, NOW = 90, LOW = 40;
/** What is left of the year's oil after running the business, and what the bank pays. Below zero the company pays the bank. */
const year = (hedge: Hedge, market: number) => { const r = realizedPrice({ volume: BARRELS, hedged: BARRELS, hedge, market }); return { bank: r.settled, left: r.total - BARRELS * RUN }; };
const SWAP: Hedge = { kind: 'swap', price: FIXED };
const open = (market: number): number => BARRELS * (market - RUN);
const NEEDS = RUN + BILLS / BARRELS;

/** The cap a bank gives for each floor, when nothing is paid up front. At $70 both are the price of the swap. All of them are on the $5 grid of the chart, so its line bends in the right place. */
const CAPS: Record<number, number> = { 40: 115, 45: 105, 50: 95, 55: 85, 60: 80, 65: 75, 70: 70 };
const collar = (floor: number): Hedge => (floor === FIXED ? SWAP : { kind: 'collar', floor, cap: CAPS[floor] });
const best = year(collar(NEEDS), NOW);

export const lesson: Lesson = {
  id: 'energy.price',
  title: `They sold next year’s oil at ${ps(FIXED)}. It went to ${ps(NOW)}. Were they wrong?`,
  blurb: 'Swaps, collars and the strip, and how to judge a hedge.',
  minutes: 7,
  steps: [
    text(`In December, a producer in the Uinta Basin fixes the price of next year’s oil. It signs a [[swap]] with a bank at ${ps(FIXED)} a barrel, for all of its ${BARRELS} million barrels.\n\nThen oil goes to ${ps(NOW)} and stays there all year. The company next door has no swap, and it is having a wonderful time.\n\n> note: ${MADE_UP}`),
    ask({
      kind: 'choice', seconds: 40,
      prompt: `The producer sells its oil to a refinery for ${ps(NOW)}, as it always does. What does the swap do?`,
      options: options(`The producer pays the bank ${ps(NOW - FIXED)} for each barrel`, `So it ends up with ${ps(FIXED)}. A swap works in both directions.`, [
        [`The bank pays the producer ${ps(NOW - FIXED)} for each barrel`, `That happens when oil is ${ps(NOW - FIXED)} below the price of the swap.`],
        [`The bank takes the oil and pays ${ps(FIXED)} for it`, 'No oil goes to the bank. The two of them only settle the difference, in cash.'],
        ['Nothing, because oil went up', 'You would have to pay for a deal like that. It is called a [[put option]].'],
      ]),
      solution: solution(`The producer pays the difference, and ends up with ${ps(FIXED)}.`, [
        step(`At ${ps(NOW)} it sells for more than the swap price, and pays the bank the rest.`, `${ps(NOW)} - ${ps(NOW - FIXED)} = ${ps(FIXED)}`),
        step(`Had oil gone to ${ps(50)}, the bank would have paid.`, `${ps(50)} + ${ps(FIXED - 50)} = ${ps(FIXED)}`),
      ]),
    }),
    play({
      title: 'The years that did not happen',
      text: `Both companies sell ${BARRELS} million barrels, and running the business costs them ${ps(RUN)} a barrel. Both have ${near(BILLS)} of bills this year: interest, and wells that they have promised to drill. In December nobody knew the price. So try some other years.`,
      dials: [dial('oil', 'Oil price this year', 'ps', NOW, [30, 110, 5], 0)],
      work: ({ oil }) => {
        const s = year(SWAP, oil), alone = open(oil), o = { decimals: 0 } as const, short = BILLS - alone;
        return {
          out: [out('From the bank', s.bank, o), out('Cash with the swap', s.left, o), out('Cash without a swap', alone, { ...o, strong: true }), out('Bills to pay', BILLS, o)],
          say: oil > FIXED ? `The company with the swap pays the bank ${near(-s.bank)}. Both of them can pay their bills.`
            : oil === FIXED ? 'Oil is at the price of the swap, so nobody pays anybody.'
              : short > 0 ? `The bank pays ${near(s.bank)}. The company without a swap is ${near(short)} short of its bills.`
                : `The bank pays ${near(s.bank)}. The company without a swap can still pay its bills.`,
        };
      },
      goal: {
        text: 'Find a year in which the company without a swap can’t pay its bills.',
        done: ({ oil }) => open(oil) < BILLS,
        hint: `It needs ${ps(RUN)} for each barrel to run the business, and then ${near(BILLS)} for the bills.`,
        after: `Below ${ps(NEEDS)}, the company without a swap can’t pay. The one with the swap has ${near(year(SWAP, NOW).left)} in every one of these years. At ${ps(NOW)} it gave up ${near(-year(SWAP, NOW).bank)}, in a year when both could pay everything. At ${ps(50)} it would have had ${near(year(SWAP, 50).bank)} more than its neighbor, in a year when that decides who survives.`,
      },
    }),
    scene(
      ['renata', `The board has seen the ${near(-year(SWAP, NOW).bank)}. It wants to know who is to blame.`],
      ['theo', `Nobody lost money on the oil. The company wanted ${ps(FIXED)} for sure, and it got ${ps(FIXED)}.`],
      ['hollis', 'I knew a board that stopped hedging after a year like this. The next year was the bad one.'],
      ['dana', `There is a better question. Did it have to fix ${ps(FIXED)}, or would less have been enough?`],
    ),
    play({
      title: 'A floor and a cap',
      text: `The bank also offers a [[costless collar]]. Below the floor, the bank pays the difference. Above the cap, the company does. Nobody pays anything up front, but the higher the floor you ask for, the lower the cap you get.`,
      dials: [dial('floor', 'Floor', 'ps', FIXED, [40, 70, 5], 0)],
      work: ({ floor }) => {
        const h = collar(floor), lines = payoffChart([h], 30, 120, 19), low = year(h, LOW).left, high = year(h, NOW).left, o = { decimals: 0 } as const;
        return {
          out: [out('Cap', CAPS[floor], { unit: 'ps', decimals: 0 }), out(`Cash with oil at ${ps(LOW)}`, low, o), out(`Cash with oil at ${ps(NOW)}`, high, { ...o, strong: true }), out('Bills to pay', BILLS, o)],
          chart: { ...lines, series: [lines.series[0], { ...lines.series[1], name: floor === FIXED ? 'Swap' : 'Collar' }] },
          say: floor === FIXED ? 'The floor and the cap are the same price, so this is the swap.'
            : low >= BILLS ? `The company gets between ${ps(floor)} and ${ps(CAPS[floor])} for each barrel. That pays the bills in any year.`
              : `With oil at ${ps(LOW)}, the company is ${near(BILLS - low)} short of its bills.`,
        };
      },
      goal: {
        text: `Pay the bills with oil at ${ps(LOW)}, and keep as much as you can with oil at ${ps(NOW)}.`,
        done: ({ floor }) => floor === NEEDS,
        hint: 'What does each barrel have to bring in, to run the business and pay the bills?',
        after: `A floor of ${ps(NEEDS)} is just enough: ${ps(RUN)} to run the business and ${ps(BILLS / BARRELS)} for the bills. With this collar, the year at ${ps(NOW)} would have left ${near(best.left)}, where the swap left ${near(year(SWAP, NOW).left)}. So the producer was right to protect itself. It could have done that for less.`,
      },
    }),
    ask({
      kind: 'choice', seconds: 45,
      prompt: `On the day of the swap, oil cost ${ps(75)}. Why did the bank offer only ${ps(FIXED)} for next year?`,
      options: options(`Oil for next year cost about ${ps(FIXED)} in the futures market`, 'The bank covers itself there, so it can’t offer much more than that.', [
        ['The bank thinks that oil is going to fall next year', 'It does not need a view. It covers itself with futures, and earns a margin whichever way oil goes.'],
        [`The other ${ps(5)} is what the bank earns on each barrel`, 'It does take a margin. Before you blame that, look at what oil for next year costs.'],
        ['Oil from this basin sells for less than the benchmark', 'That gap is the [[differential]]. It comes off when the company sells its oil, with a swap or without.'],
      ]),
      solution: solution('A swap follows the prices of futures for the months ahead. That row of prices is called the [[strip price|strip]].', [
        step('Here, oil for later costs less than oil today. That is [[backwardation]], and it usually means that barrels are scarce right now.'),
        step('When oil for later costs more, it is [[contango]]. Then there is plenty of oil today, and the later price has to pay for storing it.'),
      ]),
    }),
    ask((rng) => {
      const [swap, floor, cap, needs] = rng.pick([[70, 60, 80, 64], [70, 60, 80, 54], [65, 55, 75, 60], [65, 55, 75, 50], [75, 65, 86, 58], [75, 65, 86, 70]]), fits = needs <= floor;
      return {
        kind: 'recall', talk: 60, seconds: 90,
        prompt: 'Your turn, out loud. “This producer can take a swap or a costless collar. What’s the difference, and which one would you pick?”',
        show: [facts([fact('Swap', swap, 'ps', 0), fact('Floor of the collar', floor, 'ps', 0), fact('Cap of the collar', cap, 'ps', 0), fact('Price it needs for its bills', needs, 'ps', 0)])],
        points: [
          { id: 'swap', must: true, text: `A swap fixes one price, ${ps(swap)}, wherever oil goes.` },
          { id: 'collar', must: true, text: `A collar is a range. Below ${ps(floor)} the bank pays, above ${ps(cap)} the company pays, and in between it gets the market price.` },
          { id: 'cost', must: true, text: 'Costless means that the cap pays for the floor. The company still gives up everything above the cap.' },
          { id: 'pick', must: true, text: fits ? `It needs ${ps(needs)}, and the floor is ${ps(floor)}. So the collar is enough, and leaves it more of a good year.` : `It needs ${ps(needs)}, and the floor is only ${ps(floor)}. So take the swap.` },
          { id: 'less', text: 'Hedge fewer barrels than it expects to produce.' },
        ],
        solution: solution(`A swap fixes one price. Here that’s ${ps(swap)}, wherever oil goes. A collar is a range. Below ${ps(floor)} the bank pays the company, above ${ps(cap)} the company pays the bank, and in between it gets the market price. Costless means that nobody pays up front, because the cap pays for the floor. The company still gives up everything above ${ps(cap)}. To choose, I’d look at its bills. ${fits ? `It needs ${ps(needs)} a barrel, and the floor is ${ps(floor)}. So the collar is enough, and I’d take it, because it keeps the good years up to ${ps(cap)}.` : `It needs ${ps(needs)} a barrel, and the floor is only ${ps(floor)}. In a bad year that’s ${ps(needs - floor)} short on every barrel, so I’d take the swap.`} And I’d hedge fewer barrels than it expects to produce, in case some of them never come.`, [step('One price, a range, what costless means, and then the price this company needs.')]),
        follow: [
          { ask: 'Where do you think oil goes from here?', answer: `Look up the prices that morning. Start from the futures, take a side, and say what would change your mind. For example, with made-up prices: “Oil is at ${ps(65)}, and futures for next year are at ${ps(62)}. Storage tanks have been emptying for months, so I’d go higher than that. If OPEC pumped more, I’d change my mind.”` },
          { ask: 'If hedges protect a producer, why wouldn’t it hedge everything?', answer: 'Because a hedge gives away good years. With little debt, a company can live through a bad one, and some shareholders own it because they want the oil price. With a lot of debt it needs more protection, and its lenders may insist on it. Also, nobody knows exactly how much oil the wells will make. A hedge on barrels that never come is a bet.' },
          { ask: 'Gas in West Texas often sells for far less than at Henry Hub. Why?', answer: 'It comes out of the ground with the oil, and few companies shut a good oil well because gas is cheap. When there aren’t enough pipelines to carry it away, sellers compete for the space, and the local price falls. The gap to Henry Hub is called the basis. The local price has even been below zero, so producers paid to be rid of their gas.' },
        ],
      };
    }),
    keep('They were right to hedge, because a hedge pays the bills in a bad year. Next time, start from the price the company needs, and give up only as much of the good years as that costs.'),
  ],
};
