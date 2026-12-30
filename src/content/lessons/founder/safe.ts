/** A year ago somebody gave you $500,000 and got no shares. On the day of the round the promise comes due. What it takes above and below the cap, and what happens when you sign more of them. */
import { same } from '~/core/num';
import { applyAll, held, total, type CapEvent } from '~/finance/startup/captable';
import { cash } from '~/finance/startup/words';
import { $, an, ask, dial, keep, out, pct, play, scale, scene, solution, step, text, until, whole, type Lesson } from './_kit';

/** The SAFE, and the round a year later. */
const PAID = 0.5, CAP = 5, PRE = 20, MONEY = 5, PART = PAID / CAP;
const FOUND: CapEvent = { type: 'found', holders: [{ name: 'You', shares: 9 }] };
const safe = (from: string): CapEvent => ({ type: 'safe', from, amount: PAID, cap: CAP });
/** The angel’s part just before the new money, and what it is worth at the price of the round. */
function angel(pre: number) {
  const { outcomes } = applyAll([FOUND, safe('Angel'), { type: 'round', name: 'Series A', amount: MONEY, pre }]), r = outcomes[2].round!, mine = r.conversions[0].shares;
  return { part: mine / r.countBefore, worth: mine * r.price };
}
/** So many of the same SAFE, and then a round with a new pool in it. */
const POOL = 0.1, NAMES = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
function stack(count: number) {
  const { table } = applyAll([FOUND, ...NAMES.slice(0, count).map(safe), { type: 'round', name: 'Series A', amount: MONEY, pre: PRE, pool: { size: POOL } }]), all = total(table);
  return { before: 1 - PART * count, own: held(table, 'You') / all, first: held(table, 'First') / all };
}

export const lesson: Lesson = {
  id: 'founder.safe',
  title: `You took ${cash(PAID)} and gave no shares. What did you sell?`,
  blurb: 'A year ago you signed a SAFE. Today a fund wants to invest, and the old promise comes due.',
  minutes: 7,
  steps: [
    text(`A year ago an angel, somebody who invests their own money, gave you ${cash(PAID)} for your tutoring app. Nobody set a price and no shares were made. You signed a short form called a [[SAFE]], with a post-money [[valuation cap]] of ${$(CAP)}. That is the highest value at which the money may turn into shares.\n\nToday a fund offers ${$(MONEY)} at ${$(PRE)} pre-money. You still hold every share there is. “I sell 20%,” you think, “and I keep 80%.”`),
    ask({
      kind: 'choice', fixed: true, seconds: 45,
      prompt: 'How much of the company will you own after the round?',
      options: scale(['70%', '72%', '78%', '80%'], 1, [
        'That takes 10 points and then 20 points from you. The fund’s new shares shrink the angel’s part too, so you do not carry all of the 20.',
        'The SAFE turns into 10% before the new money. Then everybody who was there keeps 80% of what they had.',
        'That lets the angel pay the same price as the fund. The cap gives them a lower one, as if the company were worth $5m.',
        'That leaves out the SAFE. It has no shares today, and on the day of the round it gets them.',
      ]),
      solution: solution('72%.', [
        step('Just before the new money, the SAFE turns into its amount over the cap.', `$0.5m / ${$(CAP)} = ${pct(PART)}`),
        step('You are left with 90%. Then the fund buys its part.', `${$(MONEY)} / (${$(PRE)} + ${$(MONEY)}) = 20%`),
        step('Everybody who was there keeps 80% of what they had.', '90% * 80% = 72%'),
      ]),
    }),
    play({
      title: 'What if the price had been different?',
      text: `${$(PRE)} is good news. Move the price of the round, and see what the angel’s ${cash(PAID)} turns into just before the fund’s money comes in.`,
      dials: [dial('pre', 'Price before the new money', 'usdm', PRE, [1, 30, 0.5], 1)],
      work: ({ pre }) => {
        const a = angel(pre);
        return {
          out: [out('The angel owns', a.part, { unit: 'pct', strong: true }), out('That part is worth', a.worth, { decimals: 2 }), out('Times their money', a.worth / PAID, { unit: 'x' })],
          say: pre > CAP ? `The round is above the ${$(CAP)} cap, so the angel gets ${pct(PART)}, however high the price is.` : pre === CAP ? `The round is exactly at the cap. The angel gets ${pct(PART)}, and it is worth the ${cash(PAID)} they paid.` : `The round is below the ${$(CAP)} cap, so the cap does nothing. The angel gets shares worth ${cash(PAID)}, however low the price is.`,
        };
      },
      goal: {
        text: 'Find the price at which the angel owns 20%.',
        done: ({ pre }) => same(angel(pre).part, 0.2),
        hint: `The angel is owed shares worth at least ${cash(PAID)}. When is that a fifth of the company?`,
        after: 'At $2.5m the company is worth half of the cap, and the SAFE takes twice as much of it. Above the cap the angel has a fixed part of the company. Below it the angel has a fixed amount of money, and the part grows. So a SAFE takes the largest piece of your company when things have gone badly.',
      },
    }),
    scene(
      ['renata', 'And if there is never another round?'],
      ['theo', 'Then the SAFE just waits. It is no loan, so there is no interest and no date to pay it back. A [[convertible note]] is a loan. It has both, and on that date the investor can ask for the money.'],
      ['dana', `If the company is sold first, the SAFE holder gets the better of two things: the ${cash(PAID)} back, or about 10% of the sale.`],
    ),
    ask((rng) => {
      const [cap, off, turn] = rng.pick([[8, 0.2, 10], [9, 0.1, 10], [16, 0.2, 20], [15, 0.25, 20], [18, 0.1, 20]]), rounds = rng.shuffle([turn / 2, turn * 0.9, turn, turn * 2, turn * 3]);
      return {
        kind: 'rapid', seconds: 60,
        prompt: `Another SAFE has a cap of ${$(cap)} and a ${pct(off)} [[conversion discount|discount]]. The investor uses whichever gives the lower price, never both. Here are five values for the round, all before the new money. The investor buys as if the company were worth how much?`,
        items: rounds.map((r) => ({ ask: `The round is at ${$(r)}`, answer: Math.min(cap, r * (1 - off)), unit: 'usdm' })),
        hints: [`Take ${pct(off)} off the price of the round. Is that lower than ${$(cap)}?`],
        solution: solution(`Below a ${$(turn)} round they use the discount, and above it the cap.`, [
          step('The two meet where the price less the discount is the cap.', `${$(turn)} * (1 - ${pct(off)}) = ${$(cap)}`),
          step(`From there on the price of the round can go anywhere, and they still pay as if the company were worth ${$(cap)}.`),
          step('The standard forms have a cap or a discount. Some investors ask for both.'),
        ]),
      };
    }),
    play({
      title: '“It is only another small one”',
      text: `Say you had signed more of them. Each is for ${cash(PAID)} at the same ${$(CAP)} cap, so each is owed its own ${pct(PART)}. Then the round comes. The fund takes 20% and a new pool takes ${pct(POOL)}, so everybody who was there keeps 70% of what they had.`,
      dials: [dial('safes', 'SAFEs you signed', 'int', 1, [1, 8, 1])],
      work: ({ safes }) => {
        const s = stack(safes);
        return {
          out: [out('Money they brought', PAID * safes), out('You own before the round', s.before, { unit: 'pct', decimals: 0 }), out('You own after it', s.own, { unit: 'pct', strong: true }), out('The first angel, after it', s.first, { unit: 'pct' })],
          say: `For ${cash(PAID * safes)} you have promised ${pct(PART * safes)} of the company. The first angel still ends up with ${pct(s.first)}.`,
        };
      },
      goal: {
        text: 'Find the most you can sign and still own more than half after the round.',
        done: ({ safes }) => safes === 2,
        hint: 'After the round you have 70% of what you had before it.',
        after: 'Two. With a third one you are at 49%. Look at the first angel, who has 7% however many you sign. With a post-money cap, each new SAFE comes out of your part and nobody else’s. So keep one list of them, and look at your own line after the next round before you sign another.',
      },
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const [amount, cap] = r.pick([[0.5, 5], [0.6, 6], [0.4, 8], [1, 10], [0.75, 5], [0.9, 6], [0.5, 10]]), sold = r.pick([0.2, 0.25, 0.1]), part = amount / cap; return { amount, cap, sold, part, theirs: part * (1 - sold), mine: (1 - part) * (1 - sold) }; }, (x) => whole(x.theirs * 1000, x.mine * 1000));
      return {
        kind: 'recall', talk: 40, seconds: 75,
        prompt: `Your turn, out loud. “An investor puts in ${cash(d.amount)} on a SAFE with ${an($(d.cap))} post-money cap. What do they own? And what do you both own after a round that sells ${pct(d.sold)}?”`,
        points: [
          { id: 'part', must: true, text: `They own ${pct(d.part)}: ${cash(d.amount)} over ${$(d.cap)}.` },
          { id: 'when', must: true, text: 'That is counted just before the new money, which then shrinks everybody.' },
          { id: 'after', must: true, text: `After the round they own ${pct(d.theirs)}, and the founders ${pct(d.mine)}.` },
          { id: 'more', text: 'Another SAFE would come out of the founders’ part alone.' },
          { id: 'below', text: 'If the round is priced below the cap, the SAFE takes more.' },
        ],
        solution: solution(`They own ${pct(d.part)}, counted just before the next round’s money comes in: ${cash(d.amount)} over ${$(d.cap)}. Then the round shrinks everybody. If it sells ${pct(d.sold)}, the investor goes from ${pct(d.part)} to ${pct(d.theirs)}, and we founders go from ${pct(1 - d.part)} to ${pct(d.mine)}. If I sign a second SAFE before then, it comes out of our part and not out of theirs. And if the round is priced below the cap, they get more than ${pct(d.part)}.`, [step('The money over the cap, then the new round, then what could make it more.')]),
        follow: [
          { ask: 'You signed three: $500,000 at a $5m cap, $900,000 at $9m and $960,000 at $12m. What have you sold?', answer: 'Each one counts at its own cap, so 10%, 10% and 8%, or 28% in all. After a round that sells 20% and adds a 10% pool, I keep 70% of my 72%, which is about 50%. None of the three looked expensive.' },
          { ask: 'What is a SAFE, and how is it different from a convertible note?', answer: 'A SAFE is a promise of shares at the next round. The investor pays now, and the cap is the highest value at which that money may turn into shares. A convertible note turns into shares in the same way, but until then it is a loan. It earns interest, which turns into shares as well. It has a due date. And if the company fails, it is paid before any shareholder.' },
          { ask: 'What would you ask a lawyer before you sign a SAFE?', answer: 'Whether the cap counts the SAFE money or leaves it out, because older forms leave it out. Whether they get better terms if I give those to somebody later. Whether they may buy into the next round. What they get if we are sold first. And whether the paper was changed from the standard form.' },
        ],
      };
    }),
    keep('A SAFE has sold a part of your company, even while no share shows it. With a post-money cap that part is at least the money over the cap, and every new one comes out of yours.'),
  ],
};
