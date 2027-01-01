/** One box of candles, from the delivery to the income statement, and what happens when nobody wants it any more. */
import { last, same, sum } from '~/core/num';
import { ask, dial, field, keep, moved, out, play, scale, scene, solution, statements, step, text, trap, type Lesson, type Line } from './_kit';

/** One box, in dollars. Tax is left out until the end of the lesson. */
const BOX = { cost: 60, price: 100, tax: 0 };
/** What happens to it, in the order of the engine's own story. */
const DAYS = [
  { day: 0, says: 'The box arrives, and the supplier gives Larkspur 30 days to pay. Larkspur owns something new and owes the same amount.' },
  { day: 30, says: 'On day 30 Larkspur paid the supplier. The cash is gone, and there is still no cost, because the box is on the shelf.' },
  { day: 45, says: 'On day 45 a gift shop took the box, to be paid for in 30 days. The $100 sale and the $60 it cost both count on that day.' },
  { day: 75, says: 'On day 75 the gift shop paid. The cash came in, and the profit did not move, because it was already counted.' },
];
function box(today: number) {
  const past = DAYS.flatMap((e, stage) => (e.day <= today ? [{ ...e, x: moved('trading-cycle', BOX, stage) }] : []));
  return { of: (line: Line) => sum(past.map((e) => e.x(line))), says: last(past).says };
}

const LEFT = 40, PAID = LEFT * BOX.cost;
/** Forty boxes that will fetch so much each. Above cost the books wait for the sale; below it they come down today. */
function shelf(fetch: number) {
  const loss = Math.max(0, PAID - LEFT * fetch), v = { cost: PAID, loss, extra: LEFT * fetch - (PAID - loss), tax: 0 };
  return { each: (PAID + moved('inventory-write-down', v)('bs.inventory')) / LEFT, now: moved('inventory-write-down', v)('is.netIncome'), later: moved('inventory-write-down', v, 1)('is.netIncome') };
}
const dollars = { unit: 'usd', decimals: 0 } as const;

export const lesson: Lesson = {
  id: 'acct.inv',
  title: 'It spent $6,000 and took in $6,000. Did it make any money?',
  blurb: 'Follow one box of candles from the delivery door to the income statement.',
  minutes: 7,
  steps: [
    text('Larkspur Candles buys candles by the box and sells them to gift shops. This month it bought 100 boxes at $60 each and sold 60 of them at $100 each. Everything was paid in cash.\n\nThe owner does the sum on the back of an envelope. “$6,000 out, $6,000 in. A whole month for nothing.”'),
    ask({
      kind: 'choice', fixed: true, seconds: 30,
      prompt: 'How much profit did Larkspur really make on candles this month?',
      options: scale(['It lost $2,400.', 'Nothing.', 'It made $2,400.', 'It made $6,000.'], 2, [
        'Every box that left was sold for more than it cost, so there cannot be a loss.',
        'That is how much the cash moved. Now look at what is still in the back room.',
        'Each box sold made $40, and 60 of them were sold.',
        'That is what the gift shops paid. The boxes they took had cost something.',
      ]),
      solution: solution('It made $2,400.', [
        step('Only the boxes that were sold are a cost this month.', '60 * $60 = $3,600'),
        step('Take that off the sales.', '$6,000 - $3,600 = $2,400'),
        step('The other 40 boxes are in the back room. They cost $2,400, and Larkspur still has them. They are [[inventory]], something it owns, until a shop buys them.'),
      ]),
    }),
    play({
      title: 'One box, day by day',
      text: 'This time nobody pays on the spot. Move through the days and watch what the box is on each of them.',
      dials: [dial('today', 'Day', 'int', 0, [0, 90, 5])],
      work: (v) => {
        const { of, says } = box(v.today);
        return {
          out: [out('The box on the shelf', of('bs.inventory'), dollars), out('Owed to the supplier', of('bs.payables'), dollars), out('Owed by the gift shop', of('bs.receivables'), dollars), out('Cash', of('bs.cash'), dollars), out('Profit', of('is.netIncome'), { ...dollars, strong: true })],
          say: says,
        };
      },
      goal: {
        text: 'Stop on a day when the box has made a profit and Larkspur has less cash than before it came.',
        done: (v) => { const { of } = box(v.today); return of('is.netIncome') > 0 && of('bs.cash') < 0; },
        hint: 'Profit comes with the sale. The cash for the sale comes 30 days later.',
        after: 'The $60 was paid on day 30 and became a cost on day 45, the day the box was sold. The sale and its cost always count together. That is the [[matching principle]].',
      },
    }),
    ask((rng) => {
      const price = rng.pick([100, 110, 120]), older = rng.step(40, 60, 5), newer = older + rng.pick([10, 15, 20]);
      return {
        kind: 'number', seconds: 60,
        prompt: `Two boxes on the shelf are exactly alike. The older one cost $${older}. Then prices went up, and the newer one cost $${newer}. A shop takes one of them for $${price}. Which one did it take? Nobody can tell, so the books need a rule.`,
        fields: [
          field('fifo', 'Profit if the oldest cost goes first', price - older, 'usd', { decimals: 0, traps: [trap(price - newer, 'That is the newest cost. Here the older box goes first.'), trap(price - (older + newer) / 2, 'That is the average of the two. Companies may use an average too, but this rule takes the older cost.')] }),
          field('lifo', 'Profit if the newest cost goes first', price - newer, 'usd', { decimals: 0, traps: [trap(price - older, 'That is the oldest cost. Here the newer box goes first.')] }),
        ],
        hints: ['The price is the same both ways. Only the cost that comes off it changes.'],
        solution: solution(`$${price - older} with the oldest cost first, and $${price - newer} with the newest.`, [
          step('Oldest first is called [[FIFO]]: first in, first out.', `$${price} - $${older} = $${price - older}`),
          step('Newest first is called [[LIFO]]: last in, first out.', `$${price} - $${newer} = $${price - newer}`),
          step('When costs are rising, LIFO shows less profit, so there is less tax to pay. US rules allow both. [[IFRS]] does not allow LIFO.'),
        ]),
      };
    }),
    play({
      title: 'Nobody wants pumpkin in November',
      text: `It is November 1, and ${LEFT} boxes of pumpkin candles are left. They cost $60 each. You decide what a box will still sell for.`,
      dials: [dial('fetch', 'What a box will sell for now', 'usd', 90, [20, 120, 5], 0)],
      work: (v) => {
        const s = shelf(v.fetch), under = BOX.cost - v.fetch;
        return {
          out: [out('One box on the books', s.each, dollars), out('Profit today', s.now, { ...dollars, strong: true }), out('Profit when they sell', s.later, dollars)],
          say: under > 0 ? `Each box comes down by $${under} today. Selling them later adds no profit and no loss.` : under < 0 ? 'The boxes will sell for more than they cost. The books say nothing until they do.' : 'They will sell for exactly what they cost, so there is nothing to change.',
        };
      },
      goal: {
        text: 'Find the highest price at which the books have to change today.',
        done: (v) => same(v.fetch, 55),
        hint: 'Start high and come down slowly. When does the box on the books stop saying $60?',
        after: 'The books never show a box above what it cost, however good the price. Once it will fetch less than that, the whole loss counts today, before anybody buys it. That is a [[write-down]]. The US tax return usually waits until the goods are sold, thrown away or offered at the lower price.',
      },
    }),
    scene(
      ['renata', 'So the write-down is a loss. How much cash left the building?'],
      ['theo', 'None. The boxes were paid for months ago. Today the books admit that some of that money is not coming back.'],
      ['dana', 'And if pumpkin is popular again in January, US rules do not let you write them back up. The gain waits for the sale.'],
    ),
    ask((rng) => statements(rng, 'inventory-write-down')),
    keep('Goods are something you own until the day they are sold, and only then a cost. If they lose value before that, the loss counts on the day you know about it.'),
  ],
};
