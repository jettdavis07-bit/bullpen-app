/** You own all of an app for soccer referees. An investor and a pool come in, then a second investor. Who pays for the pool, and what does new money really change? */
import { same } from '~/core/num';
import { applyAll, held, total, type CapEvent, type CapTable } from '~/finance/startup/captable';
import { $, ask, dial, keep, n, out, pct, play, ps, scale, scene, solution, step, text, trap, whole, type Lesson, type Rng } from './_kit';

/** $2m at $8m before the money, with a pool of 10% of the company after the round. Protection is left out, so that a lower price shows up as nothing but a lower price. */
const SHARES = 8, MONEY = 2, PRE = 8, POOL = 0.1;
const FOUND: CapEvent = { type: 'found', holders: [{ name: 'You', shares: SHARES }] };
const mine = (t: CapTable) => { const own = held(t, 'You') / total(t); return { own, worth: held(t, 'You') * (t.price ?? 0) }; };
const first = (pre: number, pool: number) => applyAll([FOUND, { type: 'round', name: 'Seed', lead: 'First investor', amount: MONEY, pre, pool: { size: pool }, protection: 'none' }]).table;
const AFTER = first(PRE, POOL), START = mine(AFTER), LAST = PRE + MONEY;
const second = (amount: number, pre: number) => mine(applyAll([{ type: 'round', name: 'Series A', lead: 'Second investor', amount, pre }], AFTER).table);

/** A round for the table to fill in: the shares come out even because we start from the total, and a share costs whole cents. */
function round(rng: Rng) {
  const [money, pre] = rng.pick([[2, 8], [3, 12], [4, 16], [3, 9], [5, 15], [6, 18]]), pool = rng.pick([0.05, 0.1, 0.15]), all = rng.pick([10, 20, 40].filter((x) => whole(((money + pre) / x) * 100))), investor = money / (money + pre), own = 1 - investor - pool;
  return { money, pre, pool, all, investor, own, founders: own * all, price: money / (investor * all) };
}

export const lesson: Lesson = {
  id: 'founder.captable',
  title: 'You owned all of it. Two rounds later, what is yours?',
  blurb: 'Take in an investor and set aside shares for the people you will hire. Then see what the next round does to your part.',
  minutes: 8,
  steps: [
    text(`You built an app that finds a referee for any youth soccer game. You own all of it, ${SHARES} million shares.\n\nAn investor offers ${$(MONEY)} at ${$(PRE)} [[pre-money valuation|pre-money]], so that is what the company is worth before the ${$(MONEY)} goes in. The email ends with one more line: “This assumes an [[option pool]] of ${pct(POOL)} of the company after the round, made before our money comes in.” The pool is shares for people you have yet to hire.`),
    ask({
      kind: 'choice', fixed: true, seconds: 45,
      prompt: 'After the round, how much of the company is yours?',
      options: scale(['65%', '70%', '72%', '80%'], 1, [
        `That gives the investor ${$(MONEY)} out of ${$(PRE)}, or 25%. Their money is part of what the company is worth afterward, so it is ${$(MONEY)} out of ${$(LAST)}.`,
        'The investor gets 20% and the pool is 10%. Both come out of what used to be yours.',
        'That lets the investor pay for a part of the pool. It is made before their money comes in, so all of it comes from you.',
        'That is what the investor’s 20% leaves. The pool has to come from somewhere too.',
      ]),
      solution: solution('70%.', [
        step('After the round the company is worth the old value plus the new money.', `${$(PRE)} + ${$(MONEY)} = ${$(LAST)}`),
        step('The investor owns their money’s part of that.', `${$(MONEY)} / ${$(LAST)} = 20%`),
        step('The pool has to be 10% after the round, and the investor still gets 20%. So you give up both.', '100% - 20% - 10% = 70%'),
      ]),
    }),
    play({
      title: 'What would make up for the pool?',
      text: 'Without the pool you would keep 80%. You can argue about two things, the price and the size of the pool. Move them and watch who pays.',
      dials: [dial('pre', 'Worth before the money', 'usdm', PRE, [6, 24, 1], 0), dial('pool', 'Pool after the round', 'pct', POOL, [0, 0.2, 0.01], 0)],
      work: ({ pre, pool }) => {
        const m = mine(first(pre, pool)), investor = MONEY / (pre + MONEY);
        return {
          out: [out('You own', m.own, { unit: 'pct', strong: true }), out('The investor owns', investor, { unit: 'pct' }), out('Your shares are worth', m.worth)],
          say: pool === 0 ? `${$(MONEY)} buys ${pct(investor)} of the ${$(pre + MONEY)} that the company is worth afterward. You keep the rest.` : `${$(MONEY)} buys ${pct(investor)}, whatever the pool is. The pool’s ${pct(pool)} comes from you alone.`,
        };
      },
      goal: {
        text: 'Leave the pool at 10%, and find the price at which you own 80% again.',
        done: ({ pre, pool }) => same(pool, POOL) && same(mine(first(pre, pool)).own, 0.8),
        hint: `The investor has to be down to 10%. What is the company worth if ${$(MONEY)} is a tenth of it?`,
        after: `It takes $18m, and then your shares are worth $16m, twice what they were without a pool. So 80% is the wrong thing to ask for. At ${$(PRE)} the pool takes $1m from your shares, and a price a little over $9m makes up for that. A smaller pool helps as well, so list the people you will hire before the next round. If 5% is enough, your shares are worth $7.5m at the old price.`,
      },
    }),
    ask((rng) => {
      const d = round(rng), sh = (x: number) => `${n(x)}m`;
      return {
        kind: 'grid', seconds: 100,
        prompt: `Another company. The founders have ${sh(d.founders)} shares. An investor puts in ${$(d.money)} at ${$(d.pre)} pre-money, and wants a pool of ${pct(d.pool)} after the round, made before the money. Fill in the [[cap table]].`,
        head: ['', 'Owns', 'Shares'],
        rows: [
          { label: 'Investor', cells: [{ ask: true, answer: d.investor, unit: 'pct', decimals: 0, traps: [trap(d.money / d.pre, `That divides by the ${$(d.pre)} before the money. Divide by the value after it.`)] }, { ask: true, answer: d.investor * d.all, unit: 'shares' }] },
          { label: 'Pool', cells: [{ given: d.pool, unit: 'pct', decimals: 0 }, { ask: true, answer: d.pool * d.all, unit: 'shares', traps: [trap(d.pool * d.founders, 'That is a part of the founders’ shares. The pool is a part of all of them.')] }] },
          { label: 'Founders', cells: [{ ask: true, answer: d.own, unit: 'pct', decimals: 0, traps: [trap(1 - d.investor, 'That leaves out the pool. It comes out of the founders’ side.'), trap((1 - d.investor) * (1 - d.pool), 'That lets the investor pay for a part of the pool. It is made before their money comes in.')] }, { given: d.founders, unit: 'shares' }] },
          { label: 'Everybody', total: true, cells: [{ given: 1, unit: 'pct', decimals: 0 }, { ask: true, answer: d.all, unit: 'shares' }] },
        ],
        hints: ['Start with what each one owns. The founders have what is left.', 'The founders’ shares are that part of all shares. How many are there in all?'],
        solution: solution(`The founders keep ${pct(d.own)}, and there are ${sh(d.all)} shares after the round.`, [
          step('The investor’s part is their money over the value after it.', `${$(d.money)} / (${$(d.pre)} + ${$(d.money)}) = ${pct(d.investor)}`),
          step('The founders have what the investor and the pool leave.', `100% - ${pct(d.investor)} - ${pct(d.pool)} = ${pct(d.own)}`),
          step(`Their ${sh(d.founders)} shares are ${pct(d.own)} of all shares.`, `${sh(d.founders)} / ${pct(d.own)} = ${sh(d.all)}`),
          step('The investor and the pool own their parts of those.', `${pct(d.investor)} * ${sh(d.all)} = ${sh(d.investor * d.all)}, ${pct(d.pool)} * ${sh(d.all)} = ${sh(d.pool * d.all)}`),
          step('And that gives the price of a share.', `${$(d.money)} / ${sh(d.investor * d.all)} = ${ps(d.price)}`),
        ]),
      };
    }),
    scene(
      ['renata', 'You had all of it, and now you have 70%. The next round takes another piece. How is that not getting poorer?'],
      ['theo', `Nobody takes shares away from you. The company makes new ones, and it has ${$(MONEY)} in the bank to show for them.`],
      ['dana', `The pool is different. It brings in no money. So the ${$(PRE)} was ${$(START.worth)} for your shares and ${$(PRE - START.worth)} for shares that nobody owns yet. Ask about the pool before you shake hands on a price.`],
    ),
    play({
      title: 'The second round',
      text: `Two years have passed. The company was worth ${$(LAST)} after the last round, so your ${pct(START.own)} was worth ${$(START.worth)}. Now a new investor comes in, this time without a new pool. Move how much they put in, and what the company is worth before that.`,
      dials: [dial('money', 'The new investor puts in', 'usdm', 5, [2, 20, 1], 0), dial('pre', 'Worth before that', 'usdm', LAST, [4, 40, 2], 0)],
      work: ({ money, pre }) => {
        const m = second(money, pre);
        return {
          out: [out('You own', m.own, { unit: 'pct' }), out('Your part is worth', m.worth, { strong: true })],
          say: pre === LAST ? `The price has not moved, and your part is still worth ${$(START.worth)}. It is a smaller part of a company with more money in the bank.` : pre > LAST ? `Before this money the company is worth ${$(pre)}, up from ${$(LAST)}. That is why your part is worth more than ${$(START.worth)}.` : `Before this money the company is worth ${$(pre)}, down from ${$(LAST)}. That is why your part is worth less than ${$(START.worth)}. It is called a [[down round]].`,
        };
      },
      goal: {
        text: `Own less than half of the company, with a part that is worth at least twice the ${$(START.worth)}.`,
        done: ({ money, pre }) => { const m = second(money, pre); return m.own < 0.5 - 1e-9 && m.worth >= 2 * START.worth - 1e-9; },
        hint: 'One of the two dials never moves what your part is worth. Which one?',
        after: 'The money that comes in changes your percentage, and on that day it does nothing to what your part is worth. The price before the money does that. So a smaller part is no loss by itself. The question is whether the money will make the smaller part grow into more than the bigger one would have.',
      },
    }),
    ask((rng) => {
      const [money, pre] = rng.pick([[2, 8], [3, 12], [5, 20], [3, 9], [5, 15]]), pool = rng.pick([0.05, 0.1]), own = rng.pick([0.6, 0.8]), investor = money / (money + pre), side = 1 - investor - pool, mineNow = own * side;
      return {
        kind: 'recall', talk: 45, seconds: 80,
        prompt: `Your turn, out loud. “An investor puts ${$(money)} into your company at ${$(pre)} pre-money, and wants an option pool of ${pct(pool)} after the round, made before the money comes in. You own ${pct(own)} today, and your co-founder owns the rest. What does the investor own, and what do you own after the round?”`,
        points: [
          { id: 'after', must: true, text: `The company is worth ${$(money + pre)} after the money, so the investor owns ${pct(investor)}.` },
          { id: 'pool', must: true, text: `The pool comes out of the founders’ side alone, so together they keep ${pct(side)}.` },
          { id: 'mine', must: true, text: `Your ${pct(own)} becomes ${pct(mineNow)}.` },
          { id: 'size', text: 'Would argue about the size of the pool, with a list of the people to hire.' },
        ],
        solution: solution(`They own ${pct(investor)}. The company is worth ${$(pre)} before the money and ${$(money + pre)} after it, and ${$(money)} is ${pct(investor)} of that. The pool takes another ${pct(pool)}, and because it is made first, it comes out of our side only. So the founders keep ${pct(side)} between them, and my ${pct(own)} of that is ${pct(mineNow)}. We do need a pool. I’d argue about its size, and bring a list of the people we plan to hire before the next round.`, [step('Value after the money, the investor’s part, the pool, and then your part of what is left.')]),
        follow: [
          { ask: 'Your co-founder leaves after 18 months. How much do they keep?', answer: 'With the usual deal, four years and a one-year cliff, they have earned 18 of 48 months, or 37.5% of their shares. The company buys back the rest, often for almost nothing. Without vesting they keep all of it, and I spend the next years building something that is partly theirs.' },
          { ask: 'Your first engineer wants options. What sets the price?', answer: 'It has to be at least what a common share is worth on that day. A private company usually hires an outside appraiser for that, a 409A valuation, and it lasts up to a year. What a good engineer asks me is which part of the company the options are, counting everything.' },
          { ask: 'What would you ask a lawyer before you sign for your own shares?', answer: 'First about the 83(b) election. If my shares are earned over time, US law gives me 30 days from the day I get them to choose to be taxed now, while they are worth almost nothing, and a missed deadline cannot be fixed. Then whether they count as qualified small business stock. If so, half of my gain can be free of federal tax after three years and all of it after five, up to a limit. The company has to be a US C corporation for that, and the rules changed in 2025.' },
        ],
      };
    }),
    keep('Your part shrinks with every round, and what it is worth follows the price before the money. A pool made before the round comes out of your side alone, so settle its size together with the price.'),
  ],
};
