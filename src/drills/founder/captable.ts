/** Who owns what: a first round, a value before the money or after it, an offer of options, what makes your part shrink or grow, who pays for the option pool, and shares that are earned by staying. */
import { applyAll, held, total, vestedShare, type CapEvent } from '~/finance/startup/captable';
import { sum } from '~/core/num';
import { drill, options, pct, plain, roundTo, spare, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, cardSteps, deal, dollars, draw, places, startup, usd, whole, type Card } from './_kit';

/** "4.8 million" */
const million = (x: number): string => `${plain(roundTo(x, 3), 3, true)} million`;
/** The company after some events, and what part of it somebody owns. */
function after(events: CapEvent[]) {
  const { table, outcomes } = applyAll(events), all = total(table);
  return { all, part: (who: string): number => held(table, who) / all, shares: (who: string): number => held(table, who), round: outcomes[outcomes.length - 1].round };
}
/** Prices for a round that come out even: the money, the value before it, and the part that the money buys. */
const PRICES = [1, 2, 3, 4, 5, 6, 8, 10].flatMap((amount) => Array.from({ length: 43 }, (_, i) => roundTo(0.12 + i * 0.005, 3)).map((sold) => ({ amount, sold, pre: roundTo(amount / sold - amount, 6) })).filter((x) => whole(x.pre * 2) && x.pre >= 3));

/** What can happen, and what it does to the part of somebody who does nothing. Every share is counted, options and the unused pool as well. */
const EVENTS: Card[] = [
  ['The company sells new shares to an investor', 'down', 'Your number of shares stays the same, and there are more shares in all.'],
  ['The board makes the option pool bigger', 'down', 'The new shares count from the day they are set aside, even if nobody has them yet.'],
  ['The money from an old SAFE turns into shares', 'down', 'New shares are made for the investor who held the SAFE.'],
  ['The company makes new shares to pay an adviser', 'down', 'They are new shares, so everybody else owns a smaller part.'],
  ['A competitor is bought and paid for with new shares', 'down', 'New shares go to the people who sold it. You own less of a bigger company.'],
  ['Your co-founder sells some shares to a fund', 'same', 'Old shares change hands. The company makes no new ones and gets no money.'],
  ['A new engineer gets options out of the pool', 'same', 'The pool was counted already. It gets smaller by what the engineer gets.'],
  ['One investor sells its shares to another one', 'same', 'Old shares change hands, and the number of shares does not move.'],
  ['Every share is split into ten', 'same', 'You have ten times as many shares, and so has everybody else.'],
  ['An employee uses options that were given out last year', 'same', 'Those options were counted from the day they were set aside.'],
  ['A newspaper writes that the company is worth twice as much', 'same', 'The price of a share changes nothing about how many there are.'],
  ['A co-founder leaves after six months, before anything is earned', 'up', 'The company takes the shares back, and fewer are left in all.'],
  ['The company buys back the shares of an early investor and cancels them', 'up', 'There are fewer shares, and yours are still there.'],
  ['The company is about to be sold, and the unused pool is cancelled', 'up', 'Shares that nobody was given get nothing, so everybody else owns a bit more.'],
  ['You buy the shares of an employee who needs cash', 'up', 'The number of shares stays the same, and more of them are yours.'],
];

export const drills: Drill[] = [
  drill('founder.captable/round', 'What a round does to your part', [1, 2], (rng, level) => {
    if (level === 1) {
      const name = startup(rng), v = draw(rng, (r) => ({ amount: r.pick([0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6]), sold: r.pick([0.1, 0.125, 0.15, 0.2, 0.25, 0.3]), mine: r.step(0.25, 0.8, 0.05) }), (v) => { const pre = v.amount / v.sold - v.amount; return whole(pre * 2, v.mine * (1 - v.sold) * 200, v.mine * pre * 100) && Math.abs(v.mine - v.sold - v.mine * (1 - v.sold)) > 0.015; });
      const pre = roundTo(v.amount / v.sold - v.amount, 6), a = after([{ type: 'found', holders: [{ name: 'You', shares: 10 * v.mine }, { name: 'Others', shares: 10 * (1 - v.mine) }] }, { type: 'round', name: 'Seed', amount: v.amount, pre }]), post = a.round!.post, mine = a.part('You');
      return {
        kind: 'number', prompt: `You own ${pct(v.mine)} of ${name}. An investor puts ${usd(v.amount)} into the company at ${usd(pre)} pre-money, and no option pool is added. Who owns what afterwards?`,
        fields: [
          blank('post', 'The company is worth, after the money', post, 'usdm', { traps: [trap(pre, 'That is before the money. The investor’s cash is now in the company.')] }),
          blank('investor', 'The investor owns', v.amount / post, 'pct', { traps: [trap(v.amount / pre, `That divides by the ${usd(pre)}. The new ${usd(v.amount)} is a part of what the company is worth afterwards.`)] }),
          blank('you', 'You own', mine, 'pct', { traps: [trap(v.mine - v.sold, `The ${pct(v.sold)} comes out of everybody in proportion. You give up ${pct(v.sold)} of your ${pct(v.mine)}.`), spare(v.mine * (1 - v.amount / pre), `The investor gets ${pct(v.sold)}, so you keep ${pct(1 - v.sold)} of what you had.`), trap(v.mine, 'New shares were made, so the same number of shares is a smaller part.')] }),
        ],
        hints: ['Start with what the company is worth once the money is in it.', `The investor owns ${usd(v.amount)} of ${usd(post)}. Everybody else keeps the same part of what they had.`],
        solution: solution(`The investor owns ${pct(v.sold)}, and your ${pct(v.mine)} becomes ${pct(mine)}.`, [
          step('Add the new money to the value before it.', `${usd(pre)} + ${usd(v.amount)} = ${usd(post)}`), step('The investor’s part.', `${usd(v.amount)} / ${usd(post)} = ${pct(v.sold)}`), step('Everybody who was there before keeps the rest, in proportion.', `${pct(v.mine)} * (1 - ${pct(v.sold)}) = ${pct(mine)}`),
        ], 'The value after the money is the value before it plus the money. The investor’s part is the money over that.', `They own ${pct(v.sold)}: ${usd(v.amount)} of the ${usd(post)} the company is worth after the money. Nobody takes shares away from me. The company makes new ones, so everybody keeps ${pct(1 - v.sold)} of what they had, and my ${pct(v.mine)} becomes ${pct(mine)}. On that day my part is worth the same as before, ${usd(roundTo(v.mine * pre, 4))}.`),
        seconds: 50,
      };
    }
    const v = draw(rng, (r) => ({ you: r.step(2, 7, 0.2), other: r.step(1, 6, 0.2), pre: r.step(4, 40, 1), amount: r.step(1, 12, 0.5) }), (v) => { const n = v.you + v.other, price = v.pre / n, sold = v.amount / price, all = n + sold; return whole(n * 2, price * 20, sold * 10, (v.you / all) * 200, (v.other / all) * 200, (sold / all) * 200) && v.amount / (v.pre + v.amount) >= 0.1 && v.amount / (v.pre + v.amount) <= 0.32 && Math.abs(v.you - v.other) >= 0.4 && price >= 0.5; });
    const old = v.you + v.other, a = after([{ type: 'found', holders: [{ name: 'You', shares: v.you }, { name: 'Partner', shares: v.other }] }, { type: 'round', name: 'Series A', amount: v.amount, pre: v.pre }]), r = a.round!, new_ = r.sold;
    return {
      kind: 'grid', prompt: `You and a partner started ${startup(rng)}. You hold ${million(v.you)} shares and your partner ${million(v.other)}. Now an investor puts in ${usd(v.amount)} at ${usd(v.pre)} pre-money. Fill in the table of who owns what, which is called a cap table. There is no option pool.`,
      head: ['', 'Number', 'Part of the company'],
      rows: [
        { label: 'Price of a share', cells: [ask(r.price, 'ps', { traps: [trap(r.post / old, `The ${usd(v.pre)} is before the money, so it belongs to the ${million(old)} shares that are there today.`), trap(v.amount / old, 'Divide what the company is worth before the money by the shares that are there today.')] }), ''] },
        { label: 'Your shares', cells: [{ given: v.you, unit: 'shares' }, ask(a.part('You'), 'pct', { traps: [trap(v.you / old, 'That is before the round. Divide by all the shares, the new ones included.')] })] },
        { label: 'Your partner’s shares', cells: [{ given: v.other, unit: 'shares' }, ask(a.part('Partner'), 'pct', { traps: [trap(v.other / old, 'That is before the round. Divide by all the shares, the new ones included.')] })] },
        { label: 'The investor’s shares', cells: [ask(new_, 'shares', { traps: [trap((v.amount / r.post) * old, 'That would be the investor’s part of the old shares. The company makes new ones: the money over the price of a share.')] }), ask(new_ / a.all, 'pct', { traps: [trap(v.amount / v.pre, 'Divide by all the shares, the new ones included.')] })] },
        { label: 'All shares', total: true, cells: [ask(a.all, 'shares', { traps: [trap(old, 'Add the new shares.')] }), { given: 1, unit: 'pct' }] },
      ],
      hints: ['The value before the money belongs to the shares that exist today. That gives the price.', `${usd(v.pre)} over ${million(old)} shares is ${dollars(r.price)}. How many new ones does ${usd(v.amount)} buy?`],
      solution: solution(`A share costs ${dollars(r.price)}. You own ${pct(a.part('You'))}, your partner ${pct(a.part('Partner'))} and the investor ${pct(new_ / a.all)}.`, [
        step('The price of a share.', `${usd(v.pre)} / ${plain(old, 1, true)}m = ${dollars(r.price)}`), step('The new shares.', `${usd(v.amount)} / ${dollars(r.price)} = ${plain(new_, 1, true)}m`), step('All shares together.', `${plain(old, 1, true)}m + ${plain(new_, 1, true)}m = ${plain(a.all, 1, true)}m`),
        step('Your part.', `${plain(v.you, 1, true)}m / ${plain(a.all, 1, true)}m = ${pct(a.part('You'))}`), step('Your partner’s.', `${plain(v.other, 1, true)}m / ${plain(a.all, 1, true)}m = ${pct(a.part('Partner'))}`), step('The investor’s. It is the same as the money over the value after it.', `${usd(v.amount)} / ${usd(r.post)} = ${pct(new_ / a.all)}`),
      ], 'Price first: the value before the money over the shares that exist. Then new shares, then parts.', `The ${usd(v.pre)} belongs to the ${million(old)} shares we have today, so a share costs ${dollars(r.price)}. ${usd(v.amount)} buys ${million(new_)} new ones, and then there are ${million(a.all)}. I hold ${million(v.you)} of them, so I own ${pct(a.part('You'))} where I had ${pct(roundTo(v.you / old, 3))}. The investor owns ${pct(new_ / a.all)}.`),
      seconds: 110,
    };
  }),

  drill('founder.captable/before', 'Before the money or after it?', [1], (rng) => {
    const parts = [0.1, 0.125, 0.15, 0.2, 0.25, 0.3, 0.4], one = (kind: 'pre' | 'post' | 'worth') => draw(rng, (r) => ({ kind, amount: r.pick([0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10]), part: r.pick(parts) }), (x) => whole((x.amount / x.part) * 2));
    const items = rng.shuffle([one('pre'), one('pre'), one('post'), one('post'), one('worth'), one('worth')]).map((x) => ({ ...x, post: roundTo(x.amount / x.part, 6), pre: roundTo(x.amount / x.part - x.amount, 6) }));
    return {
      kind: 'rapid', prompt: `Six offers for ${startup(rng)}. Pre-money is what the company is worth before the investor’s cash comes in, and post-money is what it is worth with it. What does each investor own, or what is the company worth before the money?`,
      items: items.map((x) => (x.kind === 'worth' ? { ask: `${usd(x.amount)} for ${pct(x.part)} of the company. It is worth, pre-money`, answer: x.pre, unit: 'usdm' as const } : { ask: `${usd(x.amount)} at ${usd(x.kind === 'pre' ? x.pre : x.post)} ${x.kind}-money. They own`, answer: x.part, unit: 'pct' as const })),
      hints: ['The investor’s part is always the money over the value after it.', 'With a pre-money value, add the money first. With a post-money value, it is in there already.'],
      solution: solution('Find the value after the money first. Everything else follows from it.', items.map((x) => (x.kind === 'pre' ? step(`**${usd(x.amount)} at ${usd(x.pre)} pre-money.** Add the money first.`, `${usd(x.amount)} / (${usd(x.pre)} + ${usd(x.amount)}) = ${pct(x.part)}`) : x.kind === 'post' ? step(`**${usd(x.amount)} at ${usd(x.post)} post-money.** The money is in there already.`, `${usd(x.amount)} / ${usd(x.post)} = ${pct(x.part)}`) : step(`**${usd(x.amount)} for ${pct(x.part)}.** That makes it worth ${usd(x.post)} after the money.`, `${usd(x.amount)} / ${pct(x.part)} - ${usd(x.amount)} = ${usd(x.pre)}`))),
        'Always ask whether a value is before the money or after it. The same number means a different part of the company.', `The part is the money over the value after the money. So for a pre-money value I add the cash first, and for a post-money value I divide right away. One word between them can cost a founder several points.`),
      seconds: 75,
    };
  }),

  drill('founder.captable/options', 'An offer with options', [1, 2], (rng, level) => {
    if (level === 1) {
      const names = rng.some(['a payments company', 'a mapping company', 'a robotics company', 'a payroll company', 'a chip designer', 'a games studio', 'a drone maker', 'a language school'], 4);
      const v = draw(rng, (r) => names.map((n) => ({ n, get: r.pick([5, 8, 10, 12, 15, 20, 24, 30, 40, 50, 60, 80, 100]) * 1000, all: r.pick([1, 2, 4, 5, 8, 10, 12, 16, 20, 25, 40, 50, 60]) })), (xs) => { const p = xs.map((x) => x.get / x.all / 1e6), top = [...p].sort((a, b) => b - a), most = xs.reduce((a, b) => (b.get > a.get ? b : a)), best = xs[p.indexOf(top[0])]; return p.every((x) => x >= 0.0004 && x <= 0.02 && whole(x * 1e5)) && top[0] >= 1.35 * top[1] && most !== best && new Set(xs.map((x) => x.get)).size === 4 && new Set(p.map((x) => x.toFixed(6))).size === 4; });
      const part = (x: { get: number; all: number }): number => x.get / x.all / 1e6, best = v.reduce((a, b) => (part(b) > part(a) ? b : a)), text = (x: (typeof v)[number]): string => `Options on ${plain(x.get, 0)} shares of ${x.n} that has ${million(x.all)} in all`, most = v.reduce((a, b) => (b.get > a.get ? b : a)), big = (x: number): string => pct(x, 3);
      return {
        kind: 'choice', prompt: 'A friend has four job offers from young companies. All of them pay the same, and each one adds stock options. Which offer gives the largest part of a company, counting every share there is?',
        options: options(text(best), `${plain(best.get, 0)} out of ${million(best.all)} is ${big(part(best))}.`, v.filter((x) => x !== best).map((x): [string, string] => [text(x), `${plain(x.get, 0)} out of ${million(x.all)} is ${big(part(x))}.${x === most ? ' It is the largest number of shares, and that alone says nothing.' : ''}`])),
        hints: ['The number of options says nothing until you know how many shares there are.', 'Divide each number by all the shares of that company. 10,000 out of 1 million is 1%.'],
        solution: solution(`${text(best)}, which is ${big(part(best))} of it.`, [...v].sort((a, b) => part(b) - part(a)).map((x) => step(`**${x.n[0].toUpperCase()}${x.n.slice(1)}.**`, `${plain(x.get, 0)} / ${plain(x.all * 1e6, 0)} = ${big(part(x))}`)),
          'A number of options means nothing alone. Ask what part of the company it is, counting every share, every option and the unused pool.', `I would divide each offer by all the shares of that company. The best one is ${plain(best.get, 0)} out of ${million(best.all)}, or ${big(part(best))}. The one with the most options is only ${big(part(most))}. After that I would ask what a share costs me, what investors last paid, and how much they get before common shares get anything.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ get: r.step(10_000, 150_000, 5000), all: r.pick([4, 5, 8, 10, 12, 15, 16, 20, 25]), strike: r.step(0.1, 2, 0.1), sale: r.step(20, 200, 5) }), (v) => { const p = v.sale / v.all, part = v.get / v.all / 1e6; return whole(p * 10, part * 1e5, (v.get * (p - v.strike)) / 100) && p >= 4 * v.strike && p <= 20 && part >= 0.001 && part <= 0.02; });
    const each = v.sale / v.all, part = v.get / v.all / 1e6, gain = v.get * (each - v.strike);
    return {
      kind: 'number', prompt: `${startup(rng)} offers you options on ${plain(v.get, 0)} shares. The strike price, which is what you will pay for each share, is ${dollars(v.strike)}. There are ${million(v.all)} shares in all, counting every option, and no unused pool is left. Suppose the company is sold for ${usd(v.sale)} once all of your options are earned. There were no new shares before that, investors are owed nothing first, and every share gets the same. What are they worth to you, before tax?`,
      fields: [
        blank('part', 'Your part of the company', part, 'pct', { decimals: 2, traps: [trap(part / 100, 'Right digits. It is a percentage, so multiply by a hundred.')] }), blank('each', 'A share brings', each, 'ps', { traps: [trap(each - v.strike, 'That is what is left after you have paid for it. First work out what the buyer pays for a share.')] }),
        blank('gain', 'You make', gain, 'usd', { decimals: 0, traps: [trap(v.get * each, `You have to pay ${dollars(v.strike)} for each share first.`), trap(v.get * v.strike, 'That is what you pay for them.')] }),
      ],
      hints: ['Share out the price of the company over all the shares.', `A share brings ${dollars(each)}, and it costs you ${dollars(v.strike)}.`],
      solution: solution(`${dollars(gain)}.`, [step('Your part, counting everything.', `${plain(v.get, 0)} / ${plain(v.all * 1e6, 0)} = ${pct(part, 2)}`), step('What a share brings.', `${usd(v.sale)} / ${plain(v.all, 0)}m = ${dollars(each)}`), step('What you make on each share, times your shares.', `${plain(v.get, 0)} * (${dollars(each)} - ${dollars(v.strike)}) = ${dollars(gain)}`), step('Expect less in real life. Later rounds add shares, and investors are paid first.')],
        'An option is worth what the share brings, less the strike price. How many shares there are in all decides what a share brings.', `My options are ${pct(part, 2)} of the company. At ${usd(v.sale)} a share brings ${dollars(each)}, and I pay ${dollars(v.strike)} for it, so I make ${dollars(gain)} before tax. I would not count on that. Later rounds add shares, and investors usually get their money first. So I would ask for both of those numbers.`),
      seconds: 90,
    };
  }),

  drill('founder.captable/whose', 'Does your part shrink?', [1, 2], (rng, level) => {
    const cards = deal(rng, EVENTS, level === 1 ? { down: 3, same: 3 } : { down: 2, same: 3, up: 2 });
    return {
      kind: 'sort', prompt: `You hold ${rng.int(2, 6)} million shares of ${startup(rng)}. ${level === 1 ? 'Which of these make your part of the company smaller?' : 'What does each of these do to your part of the company?'} Count every share there is, options that were given out and the unused option pool included.`,
      bins: level === 1 ? [{ id: 'down', label: 'Smaller' }, { id: 'same', label: 'Stays the same' }] : [{ id: 'down', label: 'Smaller' }, { id: 'same', label: 'The same' }, { id: 'up', label: 'Larger' }], cards,
      hints: ['Ask one thing each time: does the number of all shares change, or does it only change hands?', 'The option pool is counted from the day it is made, whether somebody has the options or not.'],
      solution: solution('Your part is your shares over all shares. It moves only when one of those two numbers does.', cardSteps(cards), 'New shares make everybody’s part smaller. Old shares that change hands do nothing to the others.', `I ask whether the company makes new shares. If it does, my part shrinks, because my number of shares stays the same and the total grows. If somebody sells old shares, nothing happens to me. ${level === 1 ? 'Options out of the pool do nothing either, because the pool was counted from the start.' : 'And when shares are taken back and cancelled, my part grows.'}`),
      seconds: level === 1 ? 45 : 60,
    };
  }),

  drill('founder.captable/pool', 'Who pays for the option pool?', [2, 3], (rng, level) => {
    const found: CapEvent = { type: 'found', holders: [{ name: 'Founders', shares: 10 }] }, name = startup(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ amount: r.pick([1, 2, 3, 4, 5, 6, 8, 10]), sold: r.pick([0.15, 0.2, 0.25, 0.3]), pool: r.pick([0.05, 0.08, 0.1, 0.12, 0.15, 0.2]) }), (v) => whole((v.amount / v.sold) * 2, v.sold * (1 - v.pool) * 1000)), pre = roundTo(v.amount / v.sold - v.amount, 6), post = pre + v.amount;
      const [first, later] = (['before', 'after'] as const).map((when) => after([found, { type: 'round', name: 'Seed', amount: v.amount, pre, lead: 'Investor', pool: { size: v.pool, when } }])), real = pre - v.pool * post;
      return {
        kind: 'grid', prompt: `The founders own all of ${name}. An investor puts in ${usd(v.amount)} at ${usd(pre)} pre-money. There also has to be an option pool, for people who will be hired, and in the end it is ${pct(v.pool)} of the company. It can be made before the money comes in, out of the founders’ side alone. Or it can be made after that, and then everybody gives up a part for it. Who owns what in the end?`,
        head: ['', 'Pool first', 'Pool later'],
        rows: [
          { label: 'Investor', cells: [ask(first.part('Investor'), 'pct', { traps: [trap(v.sold * (1 - v.pool), 'The pool comes out of the founders’ side here, so the investor gives up nothing.'), trap(v.amount / pre, 'Divide the money by the value after it.')] }), ask(later.part('Investor'), 'pct', { traps: [trap(v.sold, 'Here the investor gives up a part for the pool, like everybody else.'), trap(v.sold - v.pool, `The investor gives up ${pct(v.pool)} of what it has.`)] })] },
          { label: 'Option pool', cells: [{ given: v.pool, unit: 'pct' }, { given: v.pool, unit: 'pct' }] },
          { label: 'Founders', cells: [ask(first.part('Founders'), 'pct', { traps: [trap(1 - v.sold, 'The pool comes out of the founders’ side as well.'), trap((1 - v.sold) * (1 - v.pool), `The investor keeps the full ${pct(v.sold)}, so the founders pay for all of the pool.`)] }), ask(later.part('Founders'), 'pct', { traps: [trap(1 - v.sold - v.pool, 'Here the investor pays for a part of the pool.')] })] },
        ],
        hints: ['If the pool is made first, the investor’s part is the money over the value after it, as if there were no pool.', `Without a pool it would be ${pct(v.sold)} and ${pct(1 - v.sold)}. If the pool is made later, both of them give up ${pct(v.pool)} of what they have.`],
        solution: solution(`The founders keep ${pct(first.part('Founders'))} if the pool is made first, and ${pct(later.part('Founders'))} if it is made later.`, [
          step('What the money buys.', `${usd(v.amount)} / (${usd(pre)} + ${usd(v.amount)}) = ${pct(v.sold)}`), step('Pool first: the founders get what the other two leave.', `100% - ${pct(v.sold)} - ${pct(v.pool)} = ${pct(first.part('Founders'))}`), step('Pool later: the investor gives up a part.', `${pct(v.sold)} * (1 - ${pct(v.pool)}) = ${pct(later.part('Investor'))}`), step('And so do the founders.', `${pct(1 - v.sold)} * (1 - ${pct(v.pool)}) = ${pct(later.part('Founders'))}`),
        ], 'A pool that is made before the money comes out of the founders alone. Most investors ask for that one, so what you can argue about is its size.', `Pool first, the investor still gets the full ${pct(v.sold)}, so we pay for all of the pool and keep ${pct(first.part('Founders'))}. Pool later, everybody gives up ${pct(v.pool)} of what they have, and we keep ${pct(later.part('Founders'))}. Put another way, with the pool first, ${usd(roundTo(v.pool * post, 4))} of the ${usd(pre)} is for shares that nobody owns yet, so what we have built is really priced at ${usd(roundTo(real, 4))}. I would bring a hiring plan and argue for a smaller pool.`),
        seconds: 110,
      };
    }
    const wins = rng.chance(0.7), v = draw(rng, (r) => { const one = r.pick(PRICES), two = r.pick(PRICES.filter((x) => x.amount === one.amount)); return { amount: one.amount, a: one.pre, b: two.pre, sa: one.sold, sb: two.sold, pa: r.pick([0.1, 0.12, 0.14, 0.15, 0.16, 0.18, 0.2]), pb: r.pick([0.05, 0.06, 0.08, 0.1, 0.12]) }; }, (v) => { const ka = 1 - v.sa - v.pa, kb = 1 - v.sb - v.pb; return v.a > v.b && v.a <= 1.5 * v.b && v.pa > v.pb && Math.abs(ka - kb) >= 0.0149 && kb > ka === wins; });
    const offer = (pre: number, pool: number) => after([found, { type: 'round', name: 'Seed', amount: v.amount, pre, lead: 'Investor', pool: { size: pool } }]), A = offer(v.a, v.pa), B = offer(v.b, v.pb), ka = A.part('Founders'), kb = B.part('Founders'), real = (pre: number, pool: number): number => roundTo(pre - pool * (pre + v.amount), 6), more = kb > ka, ra = real(v.a, v.pa), rb = real(v.b, v.pb), better = rb > ra;
    return {
      kind: 'number', prompt: `The founders own all of ${name} and have two offers of ${usd(v.amount)}. The first is at ${usd(v.a)} pre-money, with an option pool of ${pct(v.pa)}. The second is at ${usd(v.b)} pre-money, with a pool of ${pct(v.pb)}. Both pools come out of the founders’ side alone, and the percentages are counted after the round. What do the founders keep in each? And how much of each price is really paid for the shares they already have?`,
      fields: [
        blank('a', 'Founders keep, first offer', ka, 'pct', { traps: [trap(1 - v.amount / (v.a + v.amount), 'The pool comes out of the founders’ side as well.'), trap((1 - v.amount / (v.a + v.amount)) * (1 - v.pa), 'The investor gives up nothing for this pool. The founders pay for all of it.'), trap(1 - v.amount / v.a - v.pa, 'Divide the money by the value after it.')] }),
        blank('b', 'Founders keep, second offer', kb, 'pct', { traps: [trap(1 - v.amount / (v.b + v.amount), 'The pool comes out of the founders’ side as well.'), trap((1 - v.amount / (v.b + v.amount)) * (1 - v.pb), 'The investor gives up nothing for this pool. The founders pay for all of it.'), trap(1 - v.amount / v.b - v.pb, 'Divide the money by the value after it.')] }),
        blank('real', 'First offer, for the founders’ own shares', ra, 'usdm', { traps: [trap(v.a, 'A part of that is for the pool, which nobody owns yet.'), trap(v.a * (1 - v.pa), 'The pool is a part of the company after the round, so take it from the value after the money.')] }),
        blank('other', 'Second offer, for the founders’ own shares', rb, 'usdm', { traps: [trap(v.b, 'A part of that is for the pool, which nobody owns yet.'), trap(v.b * (1 - v.pb), 'The pool is a part of the company after the round, so take it from the value after the money.')] }),
      ],
      hints: ['After the round, the founders own whatever the investor and the pool leave.', `In the first offer the investor gets ${usd(v.amount)} of ${usd(v.a + v.amount)}, and the pool another ${pct(v.pa)}.`, 'What is paid for the founders’ shares is their part of the value after the money.'],
      solution: solution(`The ${better ? 'second' : 'first'} offer pays more for the shares they have: ${usd(better ? rb : ra)} against ${usd(better ? ra : rb)}. They keep ${pct(ka)} in the first and ${pct(kb)} in the second.`, [
        step('First offer: the investor’s part.', `${usd(v.amount)} / ${usd(v.a + v.amount)} = ${pct(A.part('Investor'))}`), step('What the founders keep.', `100% - ${pct(A.part('Investor'))} - ${pct(v.pa)} = ${pct(ka)}`), step('Second offer: the investor’s part.', `${usd(v.amount)} / ${usd(v.b + v.amount)} = ${pct(B.part('Investor'))}`), step('What the founders keep.', `100% - ${pct(B.part('Investor'))} - ${pct(v.pb)} = ${pct(kb)}`),
        step('In the first offer, the founders’ own shares are priced at their part of the value after the money.', `${pct(ka)} * ${usd(v.a + v.amount)} = ${usd(ra)}`), step('In the second offer it is this much.', `${pct(kb)} * ${usd(v.b + v.amount)} = ${usd(rb)}`),
        step(more === better ? `So the ${better ? 'second' : 'first'} offer is better both ways.` : 'The second leaves them a larger part only because its pool is smaller. Options that nobody gets disappear when the company is sold, so the price of the shares they have decides.'),
      ], 'Compare offers by what is paid for the shares you already have. The part you keep depends on the size of the pool as well.', `I take each pool out of the price first. The first offer pays ${usd(ra)} for the shares we have, and the second ${usd(rb)}. So the ${better ? 'second' : 'first'} is the better price${more === better ? ', and we also keep more' : ', although we keep a smaller part'}: ${pct(ka)} after the first and ${pct(kb)} after the second. ${more === better ? 'Then I would bring a hiring plan and argue for a smaller pool.' : 'That gap is only the larger pool, and options we never hand out disappear when the company is sold. I would still bring a hiring plan and argue for a smaller pool.'}`),
      seconds: 170,
    };
  }),

  drill('founder.captable/vest', 'Shares you earn by staying', [1, 2], (rng, level) => {
    if (level === 1) {
      const months = draw(rng, (r) => r.some([3, 6, 9, 11, 12, 15, 18, 24, 30, 36, 42, 48, 60], 6), (xs) => xs.some((m) => m < 12) && xs.some((m) => m >= 48) && xs.filter((m) => m < 12).length <= 2);
      return {
        kind: 'rapid', prompt: `The founders of ${startup(rng)} earn their shares over four years, a bit every month, with a cliff of one year. Nothing is earned before the cliff. How much has a founder earned who leaves after this long?`,
        items: months.map((m) => ({ ask: `After ${m === 60 ? 'five years' : `${m} months`}`, answer: vestedShare({}, m), unit: 'pct' as const })),
        hints: ['Four years are 48 months. From the cliff on, the part earned is the months over 48.', 'At one year a quarter is earned at once, and nothing one day before.'],
        solution: solution('Nothing before twelve months, then the months over 48, and never more than all of it.', [...months].sort((a, b) => a - b).map((m) => (m < 12 ? step(`**After ${m} months.** That is before the cliff, so nothing is earned.`) : m >= 48 ? step(`**After ${m === 60 ? 'five years' : `${m} months`}.** All of it is earned.`) : step(`**After ${m} months.**`, `${m} / 48 = ${pct(vestedShare({}, m))}`))),
          'Four years with a one-year [[cliff]] is the usual deal: nothing in the first year, a quarter at one year, and a bit more every month after that.', 'I earn my shares by staying. If I leave in the first year, I keep nothing. At one year a quarter is mine, and after that a forty-eighth every month. It protects the founders who stay from one who leaves early with half of the company.'),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ you: r.step(2, 6, 0.5), other: r.step(2, 6, 0.5), after: r.pick([12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42]) }), (v) => { const keep = v.other * (v.after / 48); return whole(keep * 100, (keep / (keep + v.you)) * 200); });
    const events: CapEvent[] = [{ type: 'found', holders: [{ name: 'You', shares: v.you, vesting: {} }, { name: 'Partner', shares: v.other, vesting: {} }] }], a = after([...events, { type: 'leave', month: v.after, who: 'Partner' }]), keep = a.shares('Partner'), had = v.other / (v.you + v.other), all = sum([v.you, keep]);
    return {
      kind: 'number', prompt: `You and a partner started ${startup(rng)}. You got ${million(v.you)} shares and your partner ${million(v.other)}. Both of you earn them over four years, a bit every month, with a cliff of one year. After ${v.after} months your partner quits. The company buys back what has not been earned and cancels it. You stay. Who owns what now, counting all of your own shares?`,
      fields: [
        blank('keep', 'Your partner keeps, in millions of shares', keep, 'shares', { decimals: places(keep) > 1 ? 2 : undefined, traps: [trap(v.other, 'Only the part that was earned.'), trap(v.other - keep, 'That is what goes back to the company.'), trap(v.other * ((v.after - 12) / 48), 'The first year counts as well, once it is over.')] }),
        blank('part', 'Your partner owns', keep / all, 'pct', { traps: [trap(keep / (v.you + v.other), 'The shares that went back are cancelled, so there are fewer in all.'), trap(had, 'That is before leaving.'), trap(v.after / 48, 'That is how much of their shares they earned.')] }), blank('you', 'You own', v.you / all, 'pct', { traps: [trap(v.you / (v.you + v.other), 'The shares that went back are cancelled, so there are fewer in all.')] }),
      ],
      hints: ['First work out what part of four years your partner has stayed.', `${v.after} of 48 months are ${pct(v.after / 48)}. That part of ${million(v.other)} stays with your partner, and the rest is gone.`],
      solution: solution(`Your partner keeps ${million(keep)} shares, which is ${pct(keep / all)} of the company. You own ${pct(v.you / all)}.`, [
        step('What your partner earned.', `${v.after} / 48 * ${plain(v.other, 1, true)}m = ${plain(keep, 3, true)}m`), step('The rest is cancelled, so fewer shares are left.', `${plain(v.you, 1, true)}m + ${plain(keep, 3, true)}m = ${plain(all, 3, true)}m`), step('Your partner’s part.', `${plain(keep, 3, true)}m / ${plain(all, 3, true)}m = ${pct(keep / all)}`), step('Yours.', `${plain(v.you, 1, true)}m / ${plain(all, 3, true)}m = ${pct(v.you / all)}`), step(`Without this deal your partner would have walked away with ${pct(roundTo(had, 3))}.`),
      ], 'Shares that are earned over time protect whoever stays. It has to be agreed on the first day, before anybody wants to leave.', `My partner stayed ${v.after} of 48 months, so ${million(keep)} shares are earned and the rest goes back. That is ${pct(keep / all)} of the company, and I own ${pct(v.you / all)}. Without vesting it would have been ${pct(roundTo(had, 3))} for somebody who is gone. In the US I would also file an 83(b) election within 30 days of getting the shares, so that they are taxed on day one, when they are worth almost nothing.`),
      seconds: 100,
    };
  }),
];
