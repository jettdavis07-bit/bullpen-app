/** A company sells for $30m, and the people who own 60% of it get $6m. Which line of the term sheet did that, what it costs at every other price, and what the offer they refused would have paid. */
import { same } from '~/core/num';
import { sellCompany, type Holding } from '~/finance/startup/exit';
import { $, ask, dial, keep, out, pct, play, scene, solution, step, text, until, whole, type Lesson } from './_kit';

/** Both offers were for $10m. The one they signed had the higher price, and the investor is paid twice. */
const MONEY = 10, SIGNED = { pre: 15, multiple: 2, participating: true }, REFUSED = { pre: 10, multiple: 1, participating: false }, PLAIN = { ...REFUSED, pre: SIGNED.pre };
type Terms = Pick<Holding, 'multiple' | 'participating'> & { pre: number };
/** What the founders and their staff get when the company is sold. There is a share for each dollar of value on the day of the investment. */
const team = (terms: Terms, value: number, money = MONEY): number => sellCompany({ value, holdings: [{ holder: 'Team', name: 'Common', kind: 'common', shares: terms.pre }, { holder: 'Investor', name: 'Preferred', kind: 'preferred', shares: money, money, multiple: terms.multiple, participating: terms.participating }] }).payouts[0].amount;
const SOLD = 30, THOUGHT = 0.6 * SOLD, GOT = team(SIGNED, SOLD), FIRST = SIGNED.multiple * MONEY;

export const lesson: Lesson = {
  id: 'founder.terms',
  title: `They owned 60%, and it sold for ${$(SOLD)}. Why did they get ${$(GOT)}?`,
  blurb: `Two founders took the higher of two offers. Three years later, one line of it costs them ${$(team(PLAIN, SOLD) - GOT)}.`,
  minutes: 7,
  steps: [
    text(`Three years ago two founders raised ${$(MONEY)} for an app that finds you a dentist. The investor got 40%. The founders and their staff kept 60%.\n\nThis week the company was sold for ${$(SOLD)}. They expected 60% of that, which is ${$(THOUGHT)}. What arrived was ${$(GOT)}. The bank made no mistake, and nobody broke a promise. It is all in the [[term sheet]] they signed.`),
    ask({
      kind: 'choice', seconds: 60,
      prompt: `Which line turned ${$(THOUGHT)} into ${$(GOT)}?`,
      show: [{ type: 'table', title: 'What they signed', head: ['Line', 'What it says'], rows: [
        ['Price', `${$(MONEY)} at ${$(SIGNED.pre)} pre-money`], ['Paid first', '2x, participating'], ['Anti-dilution', 'Weighted average'], ['Founders’ shares', 'Earned over four years'], ['Board', 'Two founders, one investor'],
      ] }],
      options: [
        { text: 'Paid first: 2x, participating', correct: true, why: `The investor takes twice the money, ${$(FIRST)}, and then 40% of the rest as well.` },
        { text: 'Anti-dilution: weighted average', why: 'That gives the investor more shares when a later round is priced lower. There was no later round.' },
        { text: 'Founders’ shares: earned over four years', why: 'That takes shares from a founder who leaves early. Both of them stayed.' },
        { text: `Price: ${$(MONEY)} at ${$(SIGNED.pre)} pre-money`, why: 'That made it 40% for the investor and 60% for the team. Those parts still hold. They only start to count after something else.' },
      ],
      solution: solution(`The second line, the [[liquidation preference]]. The investor gets $24m of the ${$(SOLD)}.`, [
        step('2x means that the investor is paid twice the money before anybody else gets a cent.', `2 * ${$(MONEY)} = ${$(FIRST)}`),
        step('[[participating preferred|Participating]] means that the investor also shares in what is left.', `40% * (${$(SOLD)} - ${$(FIRST)}) = $4m`),
        step('The team gets the other 60% of what is left.', `60% * (${$(SOLD)} - ${$(FIRST)}) = ${$(GOT)}`),
      ]),
    }),
    play({
      title: 'What would it have taken?',
      text: `Move the price of the sale. Beside what the team got, you see what they would have got with a plain 1x. That kind lets the investor take the ${$(MONEY)} back or share as a 40% owner, whichever pays more.`,
      dials: [dial('sale', 'The company sells for', 'usdm', SOLD, [5, 100, 5])],
      work: ({ sale }) => {
        const now = team(SIGNED, sale), plain = team(PLAIN, sale);
        return {
          out: [out('The team gets', now, { strong: true, decimals: 1 }), out('With a plain 1x', plain, { decimals: 1 }), out('What that line costs them', plain - now, { decimals: 1 })],
          say: sale <= FIRST ? `The investor is owed the first ${$(FIRST)}, so the team gets nothing.` : `The investor takes ${$(FIRST)}, and then 40% of the other ${$(sale - FIRST)}.`,
        };
      },
      goal: {
        text: `Find the sale that pays the team the ${$(THOUGHT)} they expected.`,
        done: ({ sale }) => same(team(SIGNED, sale), THOUGHT),
        hint: `They get 60% of whatever is left after the first ${$(FIRST)}.`,
        after: 'It takes a sale of $50m. Now look at the last line. It costs the team $12m at $50m, and still $12m at $100m. So a great sale does not make this go away. The investor keeps the 40% and has $20m on top, and 60% of that $20m would have been the team’s.',
      },
    }),
    scene(
      ['renata', 'Is that what investors normally ask for?'],
      ['dana', 'No. A plain 1x is normal. One large law firm counts the deals it works on every quarter, and more than nine in ten have it. And 40% is a lot to sell in one round. A fifth or less is usual.'],
      ['renata', 'Then why did they sign this one?'],
      ['theo', 'They had a second offer with a plain 1x. It was only at $10m pre-money, so the investor would have owned half. They took the higher price.'],
    ),
    play({
      title: 'The offer they turned down',
      text: `Both offers were for ${$(MONEY)}. The one they signed left them 60%. The other one would have left them 50%, with a plain 1x.`,
      dials: [dial('sale', 'The company sells for', 'usdm', SOLD, [10, 200, 10])],
      work: ({ sale }) => {
        const now = team(SIGNED, sale), other = team(REFUSED, sale), gap = now - other;
        return {
          out: [out('Signed: the team gets', now, { decimals: 1 }), out('Refused: the team gets', other, { decimals: 1 })],
          say: same(gap, 0) ? 'Both offers pay the team the same.' : gap < 0 ? `The offer they refused would have paid the team ${$(-gap)} more.` : `The offer they signed pays the team ${$(gap)} more.`,
        };
      },
      goal: {
        text: 'Find the lowest price at which the offer they signed starts to win.',
        done: ({ sale }) => sale === 130,
        hint: `One pays 60% of what is left after ${$(FIRST)}. The other pays half of everything.`,
        after: `At $120m the two are level, and above that the higher valuation wins. The company was worth ${$(SIGNED.pre + MONEY)} on the day they signed. So the extra ten points were worth something only if it grew almost five times over. The price is the number that everybody hears about, and the terms decide who gets the money.`,
      },
    }),
    ask({
      kind: 'match', seconds: 60,
      prompt: 'Each line of a term sheet waits for its own day. On which day does each of these cost the founders something?',
      pairs: [
        { left: 'Liquidation preference', right: 'The company sells for less than people hoped' },
        { left: 'Anti-dilution protection', right: 'The next round is priced below this one' },
        { left: 'Option pool in the pre-money', right: 'The day the money comes in' },
        { left: 'Vesting', right: 'A founder leaves after a year' },
        { left: 'The investor’s right to say no', right: 'You want to sell, and they want to wait' },
      ],
      hints: ['One of them costs something straight away, because it lowers the price of the founders’ own shares.'],
      solution: solution('Only the pool costs something on the first day. The others wait.', [
        step('The [[option pool]] comes out of the founders’ part when the round closes.'),
        step('A [[liquidation preference]] matters in a sale, [[anti-dilution protection]] in a [[down round]], and [[vesting]] when somebody leaves.'),
        step('A right to say no costs nothing until the two sides want different things. So ask which decisions it covers.'),
      ]),
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const money = r.pick([5, 6, 8, 10, 12, 20]), part = r.pick([0.2, 0.25, 0.4]), post = money / part, sale = r.pick([0.6, 0.75, 0.8]) * post; return { money, part, post, sale, asCommon: part * sale, far: 2 * post, both: 2 * post - team({ pre: post - money, multiple: 1, participating: true }, 2 * post, money) }; }, (x) => whole(x.sale, x.asCommon * 10, x.post, x.both * 10) && x.sale > x.money * 1.5);
      const left = team({ pre: d.post - d.money, multiple: 1, participating: false }, d.sale, d.money);
      return {
        kind: 'recall', talk: 45, seconds: 75,
        prompt: `Your turn, out loud. “An investor put in ${$(d.money)} for ${pct(d.part)} of a company, with a 1x non-participating preference. The company sells for ${$(d.sale)}. Who gets what?”`,
        points: [
          { id: 'choice', must: true, text: 'The investor chooses: the money back, or their part of the sale.' },
          { id: 'pick', must: true, text: `They take the ${$(d.money)}, because ${pct(d.part)} of ${$(d.sale)} is only ${$(d.asCommon)}.` },
          { id: 'left', must: true, text: `Everybody else shares ${$(left)}.` },
          { id: 'switch', text: `Above ${$(d.post)} they would rather hold common shares.` },
        ],
        solution: solution(`The investor gets ${$(d.money)} and the common shareholders get ${$(left)}. Non-participating means that the investor picks one of two things. They can take their ${$(d.money)} back, or turn into common shares and take ${pct(d.part)} of the sale. That would be only ${$(d.asCommon)}, so they take the money back. The switch comes at ${$(d.post)}, where ${pct(d.part)} is worth exactly ${$(d.money)}. That is also what the company was worth on the day they invested, so a plain preference takes something from the founders only when the company sells for less than that.`, [step('Name the choice, do both sums, then say where it flips.')]),
        follow: [
          { ask: `What if it had been participating, and the company sold for ${$(d.far)}?`, answer: `They take ${$(d.money)} first and then ${pct(d.part)} of the other ${$(d.far - d.money)}, so ${$(d.both)} in all. With the plain kind they would convert and get ${$(d.part * d.far)}.` },
          { ask: 'The next round is priced lower. What does anti-dilution protection do?', answer: 'It gives the earlier investor more shares, as if they had paid less. Say they bought 3 million shares at $4, there are 12 million in all, and we now sell 4 million at $2. With a full ratchet they are treated as if they had paid $2, so they get 6 million. The usual kind is a weighted average, which looks at how small the new round is. Here it brings their price to $3.50, so they get about 3.4 million. Either way the founders and the staff carry it.' },
          { ask: 'What would you ask a lawyer before you sign a term sheet?', answer: 'Which of these lines are unusual for a round of this size. How many times the money is paid first, and whether the investor shares after that. What the investor can block. And which parts bind me already. Normally that is only the promise to keep it secret and not to talk to other investors for some weeks. The next investor will want whatever this one gets, so I would rather give on price than on terms.' },
        ],
      };
    }),
    keep('The price decides how much of the company you keep. The preference decides how much of a sale is paid out before your part counts.'),
  ],
};
