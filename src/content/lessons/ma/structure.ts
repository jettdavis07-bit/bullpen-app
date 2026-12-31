/** Two people who disagree about the future sign the same contract. Then the price is paid in shares, and somebody has to carry the risk until closing. */
import { roundTo } from '~/core/num';
import { exchangeAt, valueEarnout, type ExchangeTerms } from '~/finance/structure';
import { $, ask, dial, fact, facts, field, keep, n, options, out, pct, play, ps, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

const OWNER = { chance: 0.8, wants: 90 }, BUYER = { chance: 0.2, pays: 60 };
/** What a deal is worth to somebody who gives the contract this chance. The wait is left out. */
const seen = (chance: number, now: number, later: number): number => valueEarnout({ upfront: now, terms: { kind: 'all', over: 1, pay: later }, rate: 0, measure: 'The contract', scenarios: [{ name: 'With the contract', chance, results: [1] }, { name: 'Without it', chance: 1 - chance, results: [0] }] }).price;

/** $28 a share, paid in buyer shares that trade at $40 on the day both sides sign. */
const SIGNED = 40, OFFER = 28, RATIO = OFFER / SIGNED;
const closing = (terms: ExchangeTerms, price: number) => exchangeAt({ terms, targetShares: 100, buyerShares: 300, signed: SIGNED }, price);

export const lesson: Lesson = {
  id: 'ma.structure',
  title: 'The seller says $90m. The buyer says $60m. Now what?',
  blurb: 'Close the gap without anybody changing their mind. Then see who carries the risk when the price is paid in shares.',
  minutes: 7,
  steps: [
    text('A chain of driving schools is for sale. Next year a school district may hire it to teach every teenager in town. Both sides agree on what that means: with the contract the business is worth $100m, and without it $50m.\n\nThe owner puts the chance at 80% and wants $90m. The buyer puts it at 20% and will not go above $60m.'),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'Neither of them is going to change their mind. How do you close the gap?',
      options: options('Pay a part of the price later, only if the contract comes.', 'They disagree about one thing, and next year will settle it. Let that decide the last part of the price.', [
        ['Meet in the middle, at $75m.', 'Then the buyer thinks it pays $15m too much, and the owner thinks it is $15m too little. Both can still walk away.'],
        ['Wait a year and see who was right.', 'The owner wants to sell now, and by then somebody else may have bought it.'],
        ['Ask an expert what the real chance is.', 'Each side would believe the expert if it liked the answer.'],
      ]),
      solution: solution('Pay a part of it later, and only if the contract comes.', [step('They agree on both values and disagree on the chance. So let the price depend on what happens.')]),
    }),
    play({
      title: 'Get two yeses',
      text: 'One part is paid now. The other is paid next year, and only with the contract. Each side counts that later part at its own chance. We leave out what a year of waiting costs.',
      dials: [dial('now', 'Paid now', 'usdm', BUYER.pays, [40, 80, 5], 0), dial('later', 'Paid later, with the contract', 'usdm', 0, [0, 70, 5], 0)],
      work: (v) => {
        const costs = seen(BUYER.chance, v.now, v.later), gets = seen(OWNER.chance, v.now, v.later), yes = costs <= BUYER.pays + 1e-9, sold = gets >= OWNER.wants - 1e-9;
        return {
          out: [out('What the buyer thinks it costs', costs, { decimals: 0 }), out('What the owner thinks it is worth', gets, { decimals: 0, strong: true })],
          say: yes && sold ? 'The buyer says yes, and so does the owner.' : yes ? 'The buyer says yes. The owner wants more.' : sold ? 'The owner says yes. The buyer says it is too much.' : 'Both of them say no.',
        };
      },
      goal: {
        text: 'Find a deal that both sides sign. The buyer will not go above $60m, and the owner will not go below $90m.',
        done: (v) => seen(BUYER.chance, v.now, v.later) <= BUYER.pays + 1e-9 && seen(OWNER.chance, v.now, v.later) >= OWNER.wants - 1e-9,
        hint: 'Which of the two parts is worth more to the owner than it costs the buyer?',
        after: 'Nobody changed their mind. The owner thinks the contract is four times as likely as the buyer does, so the later part is worth four times as much to the owner. With $50m now and $50m later, the price is right either way: $50m without the contract and $100m with it. This is called an [[earnout]].',
      },
    }),
    scene(
      ['renata', 'So we got the owner $90m.'],
      ['dana', 'The owner got the first part and a promise. From tomorrow the buyer runs the schools. If the promise depends on profit, the buyer can add costs until the goal is missed. The contract has to say what counts.'],
      ['hollis', 'Pick something nobody can argue about. The district signs, or it does not.'],
    ),
    ask((rng) => {
      const { stock, ratio, offer, move, then, worth } = until(rng, (r) => { const stock = r.pick([20, 40, 50, 60, 80]), ratio = r.pick([0.2, 0.25, 0.4, 0.5, 0.75, 0.8]), move = r.pick([-0.25, -0.2, -0.1, 0.1, 0.2]), then = stock * (1 + move); return { stock, ratio, offer: stock * ratio, move, then, worth: ratio * then }; }, (d) => whole(d.offer * 100, d.then * 100, d.worth * 100));
      return {
        kind: 'number', seconds: 60,
        prompt: `A bigger deal, between two companies on the stock market. The buyer offers ${ps(offer)} for each target share and pays in its own shares, which trade at ${ps(stock)}. The contract fixes the number of shares. Closing is four months away, and by then the buyer’s stock is at ${ps(then)}.`,
        fields: [
          field('ratio', 'Buyer shares for each target share', ratio, 'num', { decimals: 2, traps: [trap(stock / offer, 'Upside down. A target share is worth less than a buyer share here, so it gets less than one.'), trap(offer / then, 'That is the price at closing. The number was fixed on the day of signing.')] }),
          field('worth', 'What they are worth at closing', worth, 'ps', { decimals: 2, traps: [trap(offer, 'The number of shares is fixed, so what they are worth moves with the buyer’s stock.')] }),
        ],
        hints: ['The offer divided by the price of a buyer share on the day of signing.', 'That number of shares, at the new price.'],
        solution: solution(`${n(ratio, 2)} of a buyer share, worth ${ps(worth)} at closing.`, [
          step('How many buyer shares make up the offer. This is the [[exchange ratio]].', `${ps(offer)} // ${ps(stock)} = ${n(ratio, 2)}`),
          step('At closing the same number of shares has a new price.', `${n(ratio, 2)} * ${ps(then)} = ${ps(worth)}`),
          step(`The buyer’s stock went ${move > 0 ? 'up' : 'down'} by ${pct(Math.abs(move))}, and so did what the target’s holders get.`),
        ]),
      };
    }),
    play({
      title: 'Who carries the risk?',
      text: 'The offer is $28 a share, paid in buyer shares that trade at $40 when both sides sign. That is 0.7 of a share. The contract can fix the number, 0.7, or it can fix the value, $28. Move the price at closing.',
      dials: [dial('price', 'Buyer’s price at closing', 'ps', SIGNED, [20, 60, 2], 0)],
      work: (v) => {
        const fixed = closing({ kind: 'fixed', ratio: RATIO }, v.price), value = closing({ kind: 'floating', value: OFFER }, v.price), move = Math.abs(roundTo(v.price / SIGNED - 1, 3));
        return {
          out: [out('Number fixed: worth', fixed.perShare, { unit: 'ps', strong: true }), out('Value fixed: worth', value.perShare, { unit: 'ps' }), out('Value fixed: shares', value.ratio, { unit: 'num', decimals: 2 })],
          say: v.price === SIGNED ? 'On the day of signing the two come to the same.' : v.price < SIGNED ? `The buyer’s stock is down ${pct(move)}. With the number fixed, the target’s holders lose that. With the value fixed, the buyer hands over more shares.` : `The buyer’s stock is up ${pct(move)}. With the number fixed, the target’s holders gain that. With the value fixed, the buyer hands over fewer shares.`,
        };
      },
      goal: {
        text: 'With the number fixed, find the closing price at which the $28 has turned into $21.',
        done: (v) => v.price === 30,
        hint: 'What price, times 0.7, is $21?',
        after: 'The buyer’s stock fell by a quarter, and so did what the target’s holders get. With the value fixed they still get $28, and the buyer hands over 0.93 of a share in place of 0.7. Its own holders end up with a smaller part of the company. Until closing, one side or the other carries that risk.',
      },
    }),
    ask({
      kind: 'sort', seconds: 45,
      prompt: 'Each of these suits one side better than the other. Which one?',
      bins: [{ id: 'sell', label: 'Seller' }, { id: 'buy', label: 'Buyer' }],
      cards: [
        { text: 'All of the price in cash, on the day', bin: 'sell', why: 'The seller knows what it has. What happens next is the buyer’s problem.' },
        { text: 'Paying in stock that looks expensive', bin: 'buy', why: 'The buyer gives up less than it seems to. A seller should ask what those shares are really worth.' },
        { text: 'Taking the assets and leaving the company behind', bin: 'buy', why: 'The buyer leaves most old problems behind, and its tax return starts again from the price.' },
        { text: 'Selling the shares of a company that pays its own tax', bin: 'sell', why: 'The owners pay tax once. If the company sold its assets, it would pay tax first, and the owners would pay again.' },
        { text: 'An earnout that counts sales and ignores costs', bin: 'sell', why: 'The buyer runs the business and could add costs to it. That does nothing to sales.' },
      ],
      solution: solution('Cash, a share sale and an earnout on sales suit the seller. Expensive stock and an asset deal suit the buyer.', [step('A side that gives one of these up can ask for a better price in return.')]),
    }),
    ask((rng) => {
      const pays = rng.pick([70, 110, 120, 150]), gap = rng.pick([20, 30]), wants = pays + gap;
      return {
        kind: 'recall', talk: 35, seconds: 60,
        prompt: `Your turn, out loud. “The seller wants ${$(wants)} and the buyer will not go above ${$(pays)}. How could you close the gap?”`,
        points: [
          { id: 'earnout', must: true, text: `Names an earnout: ${$(pays)} now, or a bit less, and more later if the business does what the seller says it will.` },
          { id: 'why', text: 'First finds out what they disagree about. An earnout works when it is the future.' },
          { id: 'fight', must: true, text: 'Says what goes wrong: the buyer runs the business afterward, so the two may argue about whether the goal was met.' },
          { id: 'less', must: true, text: 'Says that the later part is worth less than its full amount today.' },
          { id: 'other', text: 'Names another way, such as the seller keeping a stake or lending the buyer a part of the price.' },
        ],
        solution: solution(`With an earnout, if what they disagree about is the future. The buyer pays ${$(pays)} now, or a bit less, and ${$(gap)} or more later if the business does what the seller says. The seller should count the later part at less than its full amount, because it may never come. And the buyer runs the business afterward, so the contract has to say exactly what counts.`, [step('Ask what they disagree about. If it is the future, let the future decide the last part.')]),
        follow: [{ ask: 'As the seller, would you want the goal in sales or in EBITDA?', answer: 'Sales. The buyer can add costs to the business and bring EBITDA down. The buyer will ask for EBITDA, because sales can be bought with low prices.' }],
      };
    }),
    keep('An earnout lets two people who disagree about the future sign the same contract. When a part of the price comes later, or in shares, ask who carries the risk until then.'),
  ],
};
