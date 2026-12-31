/** A board says no and the stock hardly falls: the odds of a deal in a share price, and what a board can do to a buyer it does not want. */
import { same } from '~/core/num';
import { compareBids } from '~/finance/structure';
import { $, ask, dial, field, keep, options, out, pct, pill, play, ps, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

const BEFORE = 30, OFFER = 50, NOW = 44;
/** What a share is worth while nobody knows whether the offer goes through. */
const between = (chance: number, fallback: number): number => compareBids([{ name: 'The offer', perShare: OFFER, chance, fallback }], 1).bids[0].worth;

const COMPANY = { shares: 100, price: 40, line: 0.15 };

export const lesson: Lesson = {
  id: 'ma.public',
  title: 'The board said no. Why is the stock still up?',
  blurb: 'Read the odds of a deal off a share price, and see what a board can do to a buyer it does not want.',
  minutes: 7,
  steps: [
    text('The shares of a company that makes camping stoves trade at $30. On Monday morning another company offers $50 in cash for each of them. By noon the board has said no.\n\nThe stock does not go back to $30. It ends the day at $44.'),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'What is a price of $44 telling you?',
      options: options('Investors think a deal is likely, but not certain.', 'If they were sure of $50, the stock would be close to $50. If they had given up, it would be back near $30.', [
        ['The company is really worth $44 a share.', 'Nothing about the stoves has changed since Friday. Only the offer is new.'],
        ['Investors have not heard about the board yet.', 'It was in the news by noon, and people trade on news like that right away.'],
        ['Investors are sure that a better offer is coming.', 'Then the stock would trade above $50 already.'],
      ]),
      solution: solution('Investors think a deal is likely, but not certain.', [step('The price sits between what a share is worth with the deal and what it is worth without it. Where it sits shows the odds.')]),
    }),
    play({
      title: 'Read the odds',
      text: 'If a deal goes through, a share is worth $50. If it fails, say the stock goes back to $30. Set the chance and see what a share is worth in between.',
      dials: [dial('chance', 'Chance of a deal', 'pct', 0, [0, 1, 0.05], 0), dial('back', 'Price if it fails', 'ps', BEFORE, [20, 40, 2], 0)],
      work: (v) => {
        const worth = between(v.chance, v.back);
        return {
          out: [out('With the deal', OFFER, { unit: 'ps', linked: true }), out('Without it', v.back, { unit: 'ps', linked: true }), out('What a share is worth now', worth, { unit: 'ps', strong: true })],
          say: v.chance === 0 ? 'Nobody believes in a deal, so the offer adds nothing to the price.' : v.chance === 1 ? 'Everybody is sure of the deal, so a share is worth what the offer says.' : `The deal adds ${ps(OFFER - v.back)} to a share if it happens. At a chance of ${pct(v.chance)}, ${ps(worth - v.back)} of that is in the price.`,
        };
      },
      goal: {
        text: 'Leave the price if it fails at $30. Find the chance that makes a share worth $44.',
        done: (v) => v.back === BEFORE && same(between(v.chance, v.back), NOW),
        hint: 'How much of the way from $30 to $50 is $44?',
        after: 'The deal is worth $20 a share, and $14 of it is in the price. So investors act as if the chance is 70%. The $6 that is left is what somebody can earn for waiting and for taking the risk that it fails.',
      },
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const before = r.pick([20, 24, 25, 40, 50, 60]), premium = r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), chance = r.pick([0.5, 0.6, 0.75, 0.8, 0.9]), offer = before * (1 + premium); return { before, premium, chance, offer, now: before + chance * (offer - before) }; }, (x) => whole(x.offer * 2, x.now * 10));
      return {
        kind: 'number', seconds: 60,
        prompt: `Another company, and this time both boards have agreed. The stock was at ${ps(d.before)} before anybody knew. The offer is ${ps(d.offer)} in cash, and the stock now trades at ${ps(d.now)}. If the deal fails, say it goes back to ${ps(d.before)}.`,
        fields: [
          field('premium', 'The premium in the offer', d.premium, 'pct', { decimals: 0, traps: [trap(d.offer / d.now - 1, 'You measured from today’s price. That one already has the deal in it. Start from the price before anybody knew.')] }),
          field('chance', 'The chance investors see', d.chance, 'pct', { decimals: 0, traps: [trap(d.now / d.offer, 'That is today’s price as a part of the offer. Ask how far it has come from the old price toward the offer.'), trap(1 - d.chance, 'That is the chance that it fails.')] }),
        ],
        hints: ['Both of them start from the price before anybody knew.', 'For the chance: what the stock has gained already, over what it would gain with the deal.'],
        solution: solution(`A premium of ${pct(d.premium)}, and a chance of ${pct(d.chance)}.`, [
          step('The premium is measured from the price before anybody knew.', `${ps(d.offer)} // ${ps(d.before)} - 1 = ${pct(d.premium)}`),
          step('The deal would add this much to a share, and this much of it is in the price already.', `${ps(d.offer)} - ${ps(d.before)} = ${ps(d.offer - d.before)}, ${ps(d.now)} - ${ps(d.before)} = ${ps(d.now - d.before)}`),
          step('The second over the first is the chance.', `${ps(d.now - d.before)} // ${ps(d.offer - d.before)} = ${pct(d.chance)}`),
        ]),
      };
    }),
    scene(
      ['renata', 'Our stove board said no. Is that the end of it?'],
      ['dana', 'The buyer can go around the board and ask the shareholders directly. That is a [[tender offer]]: anybody who likes $50 hands in their shares. Friendly buyers use one too, because it is quick. It normally has to stay open for at least 20 business days.'],
      ['hollis', 'And the board can answer that with a [[poison pill]]. I have never seen one go off. I have seen plenty of them do their job.'],
    ),
    play({
      title: 'What the pill does',
      text: 'Another company has 100 million shares at $40. Its pill is a simple one. Once anybody owns 15%, every other holder may buy one more share for each they have, at half price. The buyer may not.',
      dials: [dial('stake', 'What the buyer owns', 'pct', 0.05, [0, 0.3, 0.01], 0)],
      work: (v) => {
        const p = pill({ ...COMPANY, stake: v.stake });
        return {
          out: [out('Shares in all', p.shares, { unit: 'shares', decimals: 0 }), out('The buyer’s part of them', p.stake, { unit: 'pct' }), out('One share is worth', p.each, { unit: 'ps' }), out('The buyer has lost', p.lost, { strong: true, decimals: 0 })],
          say: p.set ? `The others buy ${Math.round(p.bought)} million shares for $20 each. The buyer now owns ${pct(p.stake)} of the company, and each of its shares is worth less.` : 'The buyer is below 15%, so nothing happens.',
        };
      },
      goal: {
        text: 'Find the stake at which the pill goes off.',
        done: (v) => same(v.stake, COMPANY.line),
        hint: 'Go up slowly, and watch the number of shares.',
        after: 'One more percent of the shares, and the buyer is down $138m. The other holders gained what it lost. Hardly any buyer does that on purpose. They stop below the line and talk to the board. The board can cancel the pill for a buyer it likes.',
      },
    }),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'Months later the board agrees to $56. Before it signs, a bank writes a [[fairness opinion]]: the price is fair to shareholders from a financial point of view. What does the letter tell them?',
      options: options('The price is inside the range that the bank worked out.', 'It can be near the bottom of that range and still be called fair.', [
        ['Nobody else would pay more than $56.', 'The bank does not promise that. Asking other buyers is how a board finds out.'],
        ['They should vote for the deal.', 'That advice comes from the board. The letter usually says that it is no advice on voting.'],
        ['The bank has checked the company’s accounts.', 'That is the auditor’s job. The bank relies on the numbers it is given, and says so.'],
      ]),
      solution: solution('The price is inside the range that the bank worked out.', [step('Boards ask for the letter to show that they took care before they said yes. It does not say that the price is the best one.')]),
    }),
    ask({
      kind: 'recall', talk: 35, seconds: 60,
      prompt: 'Your turn, out loud. “You offered to buy a listed company and its board said no. What can you do, and what can the board do?”',
      points: [
        { id: 'tender', must: true, text: 'The buyer can go to the shareholders directly with a tender offer.' },
        { id: 'pill', must: true, text: 'The board can adopt a poison pill: past a set stake, everybody except the buyer gets cheap new shares.' },
        { id: 'board', text: 'The buyer can ask shareholders to elect new directors, who can cancel the pill.' },
        { id: 'other', text: 'The board can look for a buyer it likes better, or show why the company is worth more.' },
        { id: 'talk', must: true, text: 'Says where it usually ends: the two sides talk, and the price is what they talk about.' },
      ],
      solution: solution('I can take the offer to the shareholders with a tender offer. The board can adopt a poison pill, so that everybody but me could buy cheap shares once I pass a set stake. Then I would ask shareholders to elect directors who will cancel it. The board can look for another buyer meanwhile. In the end we talk about the price.', [step('Neither side can finish this alone. The board can slow a buyer down, and the shareholders choose the board.')]),
      follow: [{ ask: 'The offer is $50 and the stock trades at $44. What does that say?', answer: 'It depends on the price before the offer. If that was $30, the stock has gained $14 of the $20, so investors see a chance of about 70%.' }],
    }),
    keep('After an offer, a stock usually trades between its price with the deal and its price without it, and that shows the odds. A board can slow a buyer down, and shareholders choose the board.'),
  ],
};
