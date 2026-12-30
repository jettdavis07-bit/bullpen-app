/** What an investor gets besides a part of the company: the money back first, sharing twice, two offers with different terms, a round at a lower price, who is paid before whom, and the words of a term sheet. */
import type { MatchTask } from '~/core/exercise';
import { applyAll, held, total } from '~/finance/startup/captable';
import { sellCompany, type Holding } from '~/finance/startup/exit';
import { a as an, drill, pct, plain, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, cash, dollars, draw, mx, startup, usd, whole } from './_kit';

interface Terms { amount: number; part: number; multiple?: number; participating?: boolean; cap?: number }
const common = (part: number): Holding => ({ holder: 'Common', name: 'Common', kind: 'common', shares: 100 * (1 - part) });
/** What one investor takes out of a sale. The rest goes to the common shares. */
const takes = (v: Terms, value: number): number => roundTo(sellCompany({ value, holdings: [common(v.part), { holder: 'Investor', name: 'Preferred', kind: 'preferred', shares: 100 * v.part, money: v.amount, multiple: v.multiple ?? 1, participating: v.participating, cap: v.cap }] }).payouts.find((p) => p.holder === 'Investor')!.amount, 9);
const million = (x: number): string => `${plain(roundTo(x, 3), 3, true)} million`;
const PARTS = [0.1, 0.125, 0.15, 0.16, 0.2, 0.24, 0.25, 0.3, 0.4];

/** Words of a term sheet, and what each of them does. */
const TERMS: [string, string, string][] = [
  ['Liquidation preference', 'The investor is paid before the common shares when the company is sold', '**A [[liquidation preference]]** says who is paid first in a sale. A plain one gives the investor the money back, and nothing on top.'],
  ['Participation', 'The investor takes the money back first, and then a part of the rest as well', '**Participation** lets the investor collect twice. Founders try to get it out of the deal, or at least to put a limit on it.'],
  ['Full ratchet', 'If a later round is cheaper, the investor is treated as if it had paid that price from the start', '**A full ratchet** gives the investor new shares until the old price has come down all the way. The size of the new round does not matter.'],
  ['Weighted average', 'If a later round is cheaper, the investor’s price comes down a little, and less for a small round', '**A weighted average** is the usual and milder kind of protection. It looks at how many cheap shares were sold.'],
  ['Pro rata right', 'The investor may buy enough of the next round to keep the same part of the company', '**A pro rata right** is a right to buy. The investor pays the same price as the new ones do.'],
  ['Protective provisions', 'A list of things that the company cannot do without a yes from the investors', '**Protective provisions** let investors say no to a sale, or to new shares that are paid before theirs, even if they own a small part.'],
  ['Drag-along', 'If enough of the owners agree to sell the company, the others have to sell too', '**A drag-along** stops a small owner from blocking a sale that the rest have agreed on.'],
  ['No-shop', 'For some weeks after signing, the founders may not look for another investor', '**A no-shop** gives the investor time to check the company. It is one of the few parts of a term sheet that bind you right away.'],
  ['Vesting', 'The founders earn their shares by staying, and lose what is left if they quit', '**[[Vesting]]** is asked for even when the founders have been at it for years. They can ask for credit for the time they have put in.'],
];

export const drills: Drill[] = [
  drill('founder.terms/plain', 'Money back, or a part of the price?', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ amount: r.pick([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20]), part: r.pick(PARTS), at: [r.pick([0.5, 0.6, 0.8]), ...r.some([0.4, 0.5, 0.6, 0.7, 0.75, 0.8], 2), ...r.some([1.5, 2, 2.5, 3, 4, 5], 2)] }), (v) => { const even = v.amount / v.part; return whole(even) && v.at.slice(1).every((x, i) => whole(even * x) && (i > 1 || even * x > v.amount * 1.2)) && whole(v.amount * v.at[0] * 10); });
      const even = roundTo(v.amount / v.part, 6), sales = rng.shuffle([v.amount * v.at[0], ...v.at.slice(1).map((x) => x * even)]).map((x) => ({ sale: roundTo(x, 6), gets: takes(v, x) }));
      return {
        kind: 'rapid', prompt: `An investor put ${usd(v.amount)} into ${startup(rng)} for ${pct(v.part)} of it, with a 1x non-participating [[liquidation preference]]. That means the investor can take the money back before anybody else, or give that up and take ${pct(v.part)} of the price, whichever is more. There are no loans and no other investors. What does the investor get at each of these prices?`,
        items: sales.map((x) => ({ ask: `Sold for ${usd(x.sale)}`, answer: x.gets, unit: 'usdm' as const })),
        hints: [`Work out ${pct(v.part)} of the price and compare it with ${usd(v.amount)}.`, `The two are even at ${usd(even)}, because ${pct(v.part)} of that is ${usd(v.amount)}.`],
        solution: solution(`Up to ${usd(even)} the investor takes the money back. Above that, ${pct(v.part)} of the price is more.`, [
          step('The price at which the two are the same.', `${usd(v.amount)} / ${pct(v.part)} = ${usd(even)}`),
          ...sales.map((x) => (x.sale < v.amount ? step(`**Sold for ${usd(x.sale)}.** That is less than the investor put in, so all of it goes to the investor.`) : x.sale < even ? step(`**Sold for ${usd(x.sale)}.** The part is worth less than ${usd(v.amount)}, so the investor takes the money back.`, `${pct(v.part)} * ${usd(x.sale)} = ${usd(v.part * x.sale)}`) : step(`**Sold for ${usd(x.sale)}.** The part is worth more.`, `${pct(v.part)} * ${usd(x.sale)} = ${usd(x.gets)}`))),
        ], 'A plain preference pays the money back or a part of the price, never both. It takes something from you only if you sell for less than the company was worth on the day of the deal.', `They choose between their ${usd(v.amount)} and ${pct(v.part)} of the price. The switch comes at ${usd(even)}, which is also what the company was worth after their money went in. So if we sell for more than that, the preference costs us nothing. Below it, they are paid first and we split what is left.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => { const amount = r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30]), part = r.pick(PARTS); return { amount, part, multiple: r.pick([1, 1, 1, 1.5, 2]), sale: roundTo((amount / part) * r.pick([0.4, 0.5, 0.6, 0.75, 0.8, 1.2, 1.25, 1.5, 2, 2.5, 3]), 6), mine: r.pick([0.005, 0.01, 0.02, 0.05, 0.1]) }; }, (v) => { const even = (v.multiple * v.amount) / v.part, got = Math.max(v.multiple * v.amount, v.part * v.sale); return whole(v.sale, even * 2, got * 10, v.mine * (v.sale - got) * 1000) && v.sale >= 1.15 * v.multiple * v.amount && Math.abs(v.sale - even) >= 0.08 * even; });
    const got = takes(v, v.sale), back = v.multiple * v.amount, converts = got > back + 1e-9, left = v.sale - got, even = back / v.part, name = startup(rng);
    return {
      kind: 'number', prompt: `An investor put ${usd(v.amount)} into ${name} for ${pct(v.part)} of it, with ${an(mx(v.multiple))} non-participating liquidation preference. You own ${pct(v.mine)} of the common shares, and there are no loans, no options and no other investors. ${name} is sold for ${usd(v.sale)}. Who gets what?`,
      fields: [
        blank('got', 'Investor gets', got, 'usdm', { traps: [trap(converts ? back : v.part * v.sale, converts ? `${pct(v.part)} of the price is more than that, so the investor gives up the preference.` : `The investor can take ${usd(back)}, which is more.`), trap(back + v.part * (v.sale - back), 'That is the money back and a part of the rest. A non-participating investor has to choose.'), v.multiple !== 1 && trap(v.amount, `The preference is ${mx(v.multiple)}, so it is ${usd(back)}.`)] }),
        blank('you', 'You get', v.mine * left * 1e6, 'usd', { decimals: 0, traps: [trap(v.mine * v.sale * 1e6, 'Your part is a part of the common shares. They share what the investor leaves.')] }),
        blank('even', 'The investor would rather own shares above a price of', even, 'usdm', { traps: [trap(back, `At that price ${pct(v.part)} is worth much less than ${usd(back)}.`), v.multiple !== 1 && trap(v.amount / v.part, `The investor gives up ${usd(back)} by taking shares, because the preference is ${mx(v.multiple)}.`)] }),
      ],
      hints: [`The investor picks the larger of two amounts: ${usd(back)}, or ${pct(v.part)} of ${usd(v.sale)}.`, 'You own a part of the common shares. So take the investor’s money off the price before you work out yours.'],
      solution: solution(`The investor gets ${usd(got)}, and you get ${cash(v.mine * left)}.`, [
        ...(v.multiple === 1 ? [] : [step('What the investor can take first.', `${mx(v.multiple)} * ${usd(v.amount)} = ${usd(back)}`)]), step(converts ? `The part is worth more than ${usd(back)}, so the investor takes shares.` : `The part is worth less than ${usd(back)}, so the investor takes that first.`, `${pct(v.part)} * ${usd(v.sale)} = ${usd(v.part * v.sale)}`),
        step('What is left for the common shares.', `${usd(v.sale)} - ${usd(got)} = ${usd(left)}`), step('Yours.', `${pct(v.mine)} * ${usd(left)} = ${cash(v.mine * left)}`), step('The price at which the two choices are the same.', `${usd(back)} / ${pct(v.part)} = ${usd(even)}`),
      ], 'A part of the common shares is a part of what the investors leave. Ask how much is paid out ahead of you.', `${pct(v.part)} of the price is ${usd(v.part * v.sale)}, and that is ${converts ? 'more' : 'less'} than the ${usd(back)} they are owed first. So they take the ${usd(got)}, and ${usd(left)} is left for the common shares. My ${pct(v.mine)} of those is ${cash(v.mine * left)}. ${converts ? `Above ${usd(even)} the preference no longer matters, and we are above it.` : `Without the preference I would have had ${cash(v.mine * v.sale * (1 - v.part))}. It stops mattering above ${usd(even)}.`}`),
      seconds: 100,
    };
  }),

  drill('founder.terms/twice', 'Paid twice', [2, 3], (rng, level) => {
    if (level === 2) {
      const v = draw(rng, (r) => ({ amount: r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15, 20]), part: r.pick(PARTS), times: r.pick([0.5, 0.6, 0.75, 1.25, 1.5, 2, 2.5, 3, 4]) }), (v) => { const s = (v.amount / v.part) * v.times; return whole(s) && s >= 1.4 * v.amount && whole((v.amount + v.part * (s - v.amount)) * 10, Math.max(v.amount, v.part * s) * 10); }), sale = roundTo((v.amount / v.part) * v.times, 6), one = takes(v, sale), two = takes({ ...v, participating: true }, sale), converts = one > v.amount + 1e-9;
      return {
        kind: 'grid', prompt: `An investor puts ${usd(v.amount)} into ${startup(rng)} for ${pct(v.part)} of it. Later the company is sold for ${usd(sale)}, with no loans and no other investors. What does everybody get if the investor’s 1x preference is non-participating? And if it is participating, with no limit?`,
        head: ['$ in millions', 'Non-participating', 'Participating'],
        rows: [
          { label: 'Investor', cells: [ask(one, 'usdm', { traps: [trap(two, 'That is the money back and a part of the rest. Here the investor has to choose.'), trap(converts ? v.amount : v.part * sale, 'The investor takes the larger of the two.')] }), ask(two, 'usdm', { traps: [trap(one, 'This investor collects twice: the money first, then a part of what is left.'), trap(v.amount + v.part * sale, `The part is ${pct(v.part)} of what is left once the ${usd(v.amount)} is paid.`)] })] },
          { label: 'Everybody else', cells: [ask(sale - one, 'usdm'), ask(sale - two, 'usdm')] },
        ],
        hints: ['Non-participating: the money back or a part of the price, whichever is more.', `Participating: ${usd(v.amount)} first, and then ${pct(v.part)} of what is left.`],
        solution: solution(`The investor gets ${usd(one)} in the first case and ${usd(two)} in the second.`, [
          step(`Non-participating: compare the part with ${usd(v.amount)}. ${converts ? 'The part is more.' : 'The money back is more.'}`, `${pct(v.part)} * ${usd(sale)} = ${usd(v.part * sale)}`), step('What is left for everybody else.', `${usd(sale)} - ${usd(one)} = ${usd(sale - one)}`), step('Participating: the money first, then a part of the rest.', `${usd(v.amount)} + ${pct(v.part)} * (${usd(sale)} - ${usd(v.amount)}) = ${usd(two)}`), step('What is left for everybody else.', `${usd(sale)} - ${usd(two)} = ${usd(sale - two)}`),
        ], 'A participating preference pays the investor twice: the money back, and then a part of what is left.', `A plain investor chooses, and gets ${usd(one)}. A participating one takes the ${usd(v.amount)} off the top and then ${pct(v.part)} of the rest, so ${usd(two)}. That costs the rest of us ${usd(roundTo(two - one, 6))} in this sale. ${converts ? 'It goes on costing the same amount however high the price is.' : `And above ${usd(v.amount / v.part)} it costs ${usd(roundTo(v.amount * (1 - v.part), 6))} however high the price is.`} I would ask for no participation, and if that fails, for a limit on it.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const amount = r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15, 20]), part = r.pick([0.1, 0.125, 0.15, 0.16, 0.2, 0.25, 0.3]), stop = r.pick([2, 2, 2.5, 3]); return { amount, part, stop, low: amount * r.step(1.5, 4.5, 0.5), mid: r.step(0.3, 0.9, 0.05), high: r.pick([1.25, 1.5, 2, 2.5]) }; }, (v) => { const full = v.amount + ((v.stop - 1) * v.amount) / v.part, turn = (v.stop * v.amount) / v.part, mid = full + v.mid * (turn - full), high = turn * v.high; return whole(v.low, mid, high, turn) && v.low <= 0.8 * full && whole(...[v.low, mid, high].flatMap((s) => [(v.amount + v.part * (s - v.amount)) * 10]), v.part * high * 10); });
    const full = v.amount + ((v.stop - 1) * v.amount) / v.part, turn = (v.stop * v.amount) / v.part, sales = [v.low, full + v.mid * (turn - full), turn * v.high].map((s) => roundTo(s, 6)), most = v.stop * v.amount, free = { amount: v.amount, part: v.part, participating: true }, held_ = { ...free, cap: v.stop };
    return {
      kind: 'grid', prompt: `An investor puts ${usd(v.amount)} into ${startup(rng)} for ${pct(v.part)} of it, with a 1x participating preference. What does the investor get out of a sale at each of these prices, if there is no limit? And if the investor stops at ${mx(v.stop)} the money in all, or takes ${pct(v.part)} of the price like an ordinary shareholder where that is more? There are no loans and no other investors.`,
      head: ['$ in millions', 'No limit', `Stops at ${mx(v.stop)}`],
      rows: sales.map((s, i) => ({ label: `Sold for ${usd(s)}`, cells: [ask(takes(free, s), 'usdm', { traps: [trap(v.amount + v.part * s, `The part is ${pct(v.part)} of what is left once the ${usd(v.amount)} is paid.`), trap(Math.max(v.amount, v.part * s), 'This investor collects twice: the money first, then a part of what is left.')] }), ask(takes(held_, s), 'usdm', { traps: [i > 0 && trap(takes(free, s), `That is more than ${usd(most)}, where the investor has to stop.`), i === 2 && trap(most, `${pct(v.part)} of ${usd(s)} is more than that, so the investor takes ordinary shares.`), i < 2 && trap(v.part * s, 'The preference pays more than that here.')] })] })),
      hints: [`With no limit: ${usd(v.amount)} first, and then ${pct(v.part)} of what is left.`, `With the limit there are three amounts to look at: the one without a limit, ${usd(most)}, and ${pct(v.part)} of the whole price.`],
      solution: solution(`At ${usd(sales[0])} the limit changes nothing. At ${usd(sales[1])} the investor stops at ${usd(most)}. At ${usd(sales[2])} the investor takes ordinary shares.`, [
        ...sales.map((s) => step(`**Sold for ${usd(s)}, no limit.** The money first, then a part of the rest.`, `${usd(v.amount)} + ${pct(v.part)} * (${usd(s)} - ${usd(v.amount)}) = ${usd(takes(free, s))}`)), step('The most that the investor can take with the limit.', `${mx(v.stop)} * ${usd(v.amount)} = ${usd(most)}`),
        step(`**Sold for ${usd(sales[0])}.** The investor does not get that far, so nothing changes.`), step(`**Sold for ${usd(sales[1])}.** The investor stops at ${usd(most)}. An ordinary part would be less.`, `${pct(v.part)} * ${usd(sales[1])} = ${usd(v.part * sales[1])}`), step(`**Sold for ${usd(sales[2])}.** An ordinary part is worth more than ${usd(most)}, so the investor takes that.`, `${pct(v.part)} * ${usd(sales[2])} = ${usd(v.part * sales[2])}`), step('The price above which the investor takes ordinary shares.', `${usd(most)} / ${pct(v.part)} = ${usd(turn)}`),
      ], 'A limit makes a participating preference go away in a very good sale. Without one, it costs the others the same amount at any high price.', `Without a limit they take ${usd(v.amount)} off the top and ${pct(v.part)} of the rest, at any price. With a limit of ${mx(v.stop)} they stop at ${usd(most)}, and above ${usd(turn)} they would rather have ordinary shares. So at ${usd(sales[2])} the limit saves the rest of us ${usd(roundTo(takes(free, sales[2]) - takes(held_, sales[2]), 6))}. First I would ask for no participation at all, and then for a low limit.`),
      seconds: 150,
    };
  }),

  drill('founder.terms/offers', 'A high price or good terms?', [3], (rng) => {
    const above = rng.chance(0.2), v = draw(rng, (r) => ({ amount: r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15, 20]), sa: r.pick([0.1, 0.12, 0.125, 0.15, 0.16, 0.2]), sb: r.pick([0.15, 0.16, 0.2, 0.24, 0.25, 0.3]), multiple: r.pick([1, 1.5, 2]), times: r.pick([1.5, 2, 2.5, 3, 4, 5, 6, 8]) }), (v) => { const pa = v.amount / v.sa - v.amount, pb = v.amount / v.sb - v.amount, cross = ((1 - v.sa) * v.multiple * v.amount) / (v.sb - v.sa), sale = (v.amount / v.sb) * v.times; return v.sb - v.sa >= 0.03 && whole(pa * 2, pb * 2, cross, sale) && pa <= 1.8 * pb && cross >= 1.3 * (v.amount / v.sb) && cross <= 25 * (v.amount / v.sb) && sale > cross === above && Math.abs(sale - cross) >= 0.12 * cross && whole((1 - v.sa) * (sale - v.multiple * v.amount) * 10, (1 - v.sb) * sale * 10); });
    const pa = roundTo(v.amount / v.sa - v.amount, 6), pb = roundTo(v.amount / v.sb - v.amount, 6), sale = roundTo((v.amount / v.sb) * v.times, 6), top = v.multiple * v.amount, one = (at: number): number => at - takes({ amount: v.amount, part: v.sa, multiple: v.multiple, participating: true }, at), two = (at: number): number => at - takes({ amount: v.amount, part: v.sb }, at), a = one(sale), b = two(sale), better = a > b;
    // Above the value of the second offer both are straight lines, so two prices are enough to find where they meet.
    const from = (2 * v.amount) / v.sb, gap = (at: number): number => one(at) - two(at), cross = from - (gap(from) * from) / (gap(2 * from) - gap(from));
    return {
      kind: 'number', prompt: `${startup(rng)} has two offers of ${usd(v.amount)}. The first is at ${usd(pa)} pre-money, with ${an(mx(v.multiple))} participating preference and no limit on it. The second is at ${usd(pb)} pre-money, with a plain 1x non-participating preference. There are no loans, no other investors and no option pool. The founders expect to sell the company for ${usd(sale)}. What does each offer leave for everybody except this investor? You may need a calculator.`,
      fields: [
        blank('a', `First offer, sold for ${usd(sale)}`, a, 'usdm', { traps: [trap((1 - v.sa) * sale, `The investor takes ${usd(top)} off the top first.`), v.multiple !== 1 && trap((1 - v.sa) * (sale - v.amount), `The preference is ${mx(v.multiple)}, so ${usd(top)} comes off the top.`), trap(sale - top - v.sa * sale, `After the ${usd(top)}, the investor’s part is counted on what is left.`)] }),
        blank('b', `Second offer, sold for ${usd(sale)}`, b, 'usdm', { traps: [trap(sale - v.amount, `${pct(v.sb)} of the price is more than the money back, so the investor takes shares.`), trap((1 - v.sb) * (sale - v.amount), 'A non-participating investor chooses, and does not collect twice.')] }),
        blank('cross', 'Both leave the same if sold for', cross, 'usdm', { within: { rel: 0.01 }, traps: [trap(top / (v.sb - v.sa), `The others give up only ${pct(1 - v.sa)} of the ${usd(top)}. The rest of it would have gone to the investor anyway.`)] }),
      ],
      hints: [`First work out the part that each investor buys. The first one gets ${usd(v.amount)} of ${usd(pa + v.amount)}.`, `In the first offer, take ${usd(top)} off the price, and the others keep ${pct(1 - v.sa)} of the rest. In the second they keep ${pct(1 - v.sb)} of all of it.`],
      solution: solution(`The ${better ? 'first' : 'second'} offer is better in this sale: ${usd(better ? a : b)} against ${usd(better ? b : a)}. They are even at ${usd(cross)}.`, [
        step('What the first investor buys.', `${usd(v.amount)} / ${usd(pa + v.amount)} = ${pct(v.sa)}`), step('And the second one.', `${usd(v.amount)} / ${usd(pb + v.amount)} = ${pct(v.sb)}`), step('First offer: the money comes off the top, and then everybody shares.', `(1 - ${pct(v.sa)}) * (${usd(sale)} - ${usd(top)}) = ${usd(a)}`), step('Second offer: the investor takes shares, because they are worth more than the money back.', `(1 - ${pct(v.sb)}) * ${usd(sale)} = ${usd(b)}`),
        step(`They are even where ${pct(1 - v.sa)} of the price, less ${pct(1 - v.sa)} of ${usd(top)}, is the same as ${pct(1 - v.sb)} of the price.`, `${pct(1 - v.sa)} * ${usd(top)} / (${pct(1 - v.sa)} - ${pct(1 - v.sb)}) = ${usd(cross)}`),
      ], 'Compare what is left for you at a price you believe in. A high value before the money can be paid for by the terms.', `The first offer sells ${pct(v.sa)} and the second ${pct(v.sb)}, so the first looks better. But that investor takes ${usd(top)} off the top and then shares in the rest. If we sell for ${usd(sale)}, the first leaves us ${usd(a)} and the second ${usd(b)}. The first one is better only above ${usd(cross)}. ${better ? 'We expect to sell for more than that, so I would take it, and still ask for a limit on what they can collect.' : 'We expect less than that, so I would take the lower price with the plain terms.'}`),
      seconds: 170,
    };
  }),

  drill('founder.terms/down', 'A round at a lower price', [2, 3], (rng, level) => {
    const v = draw(rng, (r) => ({ others: r.step(4, 12, 1), had: r.pick([1, 1.5, 2, 2.5, 3, 4]), old: r.pick([1, 2, 2.4, 3, 4, 5, 6, 8]), now: r.pick([0.5, 0.75, 0.8, 1, 1.2, 1.5, 2, 2.5, 3, 4]), sold: r.pick([1, 1.5, 2, 2.5, 3, 4, 5]) }), (v) => { const paid = v.had * v.old, ratchet = paid / v.now, all = v.others + v.had, money = v.sold * v.now, to = (v.old * (all + money / v.old)) / (all + v.sold); return v.now < 0.8 * v.old && v.now >= 0.3 * v.old && whole(ratchet * 10, money * 10, paid * 10) && ratchet <= 1.2 * v.others && v.had <= 0.6 * v.others && v.sold <= 0.6 * all && (level === 2 ? whole(((v.others) / (v.others + ratchet + v.sold)) * 1000) || whole((v.others / (all + v.sold)) * 1000) : whole((money / v.old) * 10) && Math.abs(roundTo(to, 2) / to - 1) < 0.003) && v.old - to > 0.04; });
    const paid = v.had * v.old, money = v.sold * v.now, after = (protection: 'none' | 'average' | 'ratchet') => { const { table, outcomes } = applyAll([{ type: 'found', holders: [{ name: 'Founders', shares: v.others }] }, { type: 'round', name: 'Seed', amount: paid, price: v.old, lead: 'Earlier', protection }, { type: 'round', name: 'Series A', amount: money, price: v.now, lead: 'New' }]), all = total(table); return { all, has: held(table, 'Earlier'), part: (who: string): number => held(table, who) / all, to: outcomes[2].round!.adjustments[0]?.to ?? v.old }; };
    const none = after('none'), mild = after('average'), hard = after('ratchet'), all = v.others + v.had, name = startup(rng), start = `The founders and staff of ${name} hold ${million(v.others)} shares, with no unused option pool. An earlier investor paid ${dollars(v.old)} a share for ${million(v.had)} more. Now the company sells ${million(v.sold)} new shares to a new investor at only ${dollars(v.now)} each.`;
    if (level === 2) return {
      kind: 'number', prompt: `${start} The earlier investor has a full ratchet, so it is treated as if it had paid ${dollars(v.now)} as well, and gets the missing shares for free. What part of the company do the founders and staff own after the round?`,
      fields: [
        blank('has', 'Earlier investor holds, in millions of shares', hard.has, 'shares', { traps: [trap(v.had, 'With the same money at the lower price, the investor would have more shares.'), trap(hard.has - v.had, 'That is what is added. The investor has the old ones too.')] }),
        blank('with', 'Founders and staff own, with the ratchet', hard.part('Founders'), 'pct', { traps: [trap(none.part('Founders'), 'The free shares count too.'), trap(v.others / (v.others + hard.has), 'Add the new investor’s shares too.')] }),
        blank('without', 'Without any protection', none.part('Founders'), 'pct', { traps: [trap(v.others / all, 'That is before the round. Add the new shares.')] }),
      ],
      hints: [`The earlier investor paid ${usd(paid)} in all. How many shares is that at ${dollars(v.now)}?`, `With the ratchet, there are ${million(v.others)}, plus the investor’s ${million(hard.has)}, plus ${million(v.sold)} new ones.`],
      solution: solution(`${pct(hard.part('Founders'))}, where it would have been ${pct(none.part('Founders'))} without the ratchet.`, [
        step('What the earlier investor paid.', `${plain(v.had, 1, true)}m * ${dollars(v.old)} = ${usd(paid)}`), step('How many shares that buys at the new price.', `${usd(paid)} / ${dollars(v.now)} = ${plain(hard.has, 1, true)}m`), step('All shares after the round.', `${plain(v.others, 1, true)}m + ${plain(hard.has, 1, true)}m + ${plain(v.sold, 1, true)}m = ${plain(hard.all, 1, true)}m`), step('The founders and staff.', `${plain(v.others, 1, true)}m / ${plain(hard.all, 1, true)}m = ${pct(hard.part('Founders'))}`),
        step('Without the ratchet the earlier investor would still hold the old number.', `${plain(v.others, 1, true)}m / (${plain(v.others, 1, true)}m + ${plain(v.had, 1, true)}m + ${plain(v.sold, 1, true)}m) = ${pct(none.part('Founders'))}`),
      ], 'A full ratchet hands out free shares until the old price has come down to the new one. The people without protection pay for them.', `They paid ${usd(paid)}, and at ${dollars(v.now)} that is ${million(hard.has)} shares, so they get ${million(hard.has - v.had)} for free. No cash moves, but everybody else owns less. The founders and staff end up with ${pct(hard.part('Founders'))}, where they would have had ${pct(none.part('Founders'))}. A full ratchet does this even if the new round is tiny, so I would ask for a weighted average.`),
      seconds: 110,
    };
    const atOld = money / v.old;
    return {
      kind: 'grid', prompt: `${start} What does the earlier investor’s protection do, if it is the usual weighted average? And if it is a full ratchet? The weighted average counts all ${million(all)} shares that exist before the round. You may need a calculator.`,
      head: ['', 'Weighted average', 'Full ratchet'],
      rows: [
        { label: 'The old price becomes', cells: [ask(mild.to, 'ps', { traps: [trap((v.old * v.had + money) / (v.had + v.sold), `That counts only the investor’s own shares next to the new ones. Count all ${million(all)}.`), trap(v.now, 'Only a full ratchet goes all the way down.'), trap((v.old + v.now) / 2, 'It is not the middle of the two prices. The number of shares counts.')] }), ask(hard.to, 'ps', { traps: [trap(mild.to, 'A full ratchet goes all the way down to the new price.')] })] },
        { label: 'Its shares, in millions', cells: [ask(mild.has, 'shares', { decimals: 2, traps: [trap(v.had, 'At a lower price, the same money buys more shares.')] }), ask(hard.has, 'shares', { decimals: 2, traps: [trap(v.had, 'At a lower price, the same money buys more shares.')] })] },
        { label: 'Founders and staff own', cells: [ask(mild.part('Founders'), 'pct', { traps: [trap(none.part('Founders'), 'That is without any protection.'), trap(v.others / (v.others + mild.has), 'Add the new investor’s shares too.')] }), ask(hard.part('Founders'), 'pct', { traps: [trap(none.part('Founders'), 'That is without any protection.'), trap(v.others / (v.others + hard.has), 'Add the new investor’s shares too.')] })] },
      ],
      hints: [`The new money is ${usd(money)}. At the old price it would have bought ${million(atOld)} shares, and it really buys ${million(v.sold)}.`, 'Weighted average: take the old price, times the shares there would be if the new money had paid that price, over the shares there really are.', 'The investor’s shares are what it paid, over the price it is now treated as having paid.'],
      solution: solution(`The founders and staff keep ${pct(mild.part('Founders'))} with the weighted average and ${pct(hard.part('Founders'))} with the ratchet.`, [
        step('What the new money would have bought at the old price.', `${plain(v.sold, 1, true)}m * ${dollars(v.now)} / ${dollars(v.old)} = ${plain(atOld, 1, true)}m`), step('The weighted average.', `${dollars(v.old)} * (${plain(all, 1, true)} + ${plain(atOld, 1, true)}) / (${plain(all, 1, true)} + ${plain(v.sold, 1, true)}) = ${dollars(mild.to)}`), step(`The earlier investor paid ${usd(paid)}. At that price it is this many shares.`, `${usd(paid)} / ${dollars(mild.to)} = ${plain(mild.has, 2)}m`), step('The founders and staff.', `${plain(v.others, 1, true)}m / (${plain(v.others, 1, true)}m + ${plain(mild.has, 2)}m + ${plain(v.sold, 1, true)}m) = ${pct(mild.part('Founders'))}`),
        step('With the full ratchet, the old price becomes the new one.', `${usd(paid)} / ${dollars(v.now)} = ${plain(hard.has, 2, true)}m`), step('The founders and staff.', `${plain(v.others, 1, true)}m / (${plain(v.others, 1, true)}m + ${plain(hard.has, 2, true)}m + ${plain(v.sold, 1, true)}m) = ${pct(hard.part('Founders'))}`),
      ], 'A weighted average looks at how many cheap shares were sold, so a small round moves the price only a little. A full ratchet does not care about the size.', `With the weighted average their price goes from ${dollars(v.old)} to ${dollars(mild.to)}, because only ${million(v.sold)} cheap shares were sold next to ${million(all)} old ones. We keep ${pct(mild.part('Founders'))}. With a full ratchet it drops to ${dollars(v.now)}, and we keep ${pct(hard.part('Founders'))}. Without any protection it would be ${pct(none.part('Founders'))}. No cash moves in any of them. The cost falls on whoever has no protection, and that is mostly the founders and the staff.`),
      seconds: 190,
    };
  }),

  drill('founder.terms/first', 'Who is paid before whom?', [2], (rng) => {
    const v = draw(rng, (r) => ({ early: r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15]), late: r.pick([5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 25, 30, 40]), sale: r.step(4, 50, 1), pe: r.pick([0.1, 0.15, 0.2]), pl: r.pick([0.15, 0.2, 0.25]) }), (v) => { const owed = v.early + v.late; return v.late >= 1.5 * v.early && v.sale > v.late && v.sale < owed && v.sale - v.late >= 1 && owed - v.sale >= 1 && whole((v.sale * v.late * 10) / owed); });
    const owed = v.early + v.late, pay = (late: number, early: number) => { const r = sellCompany({ value: v.sale, holdings: [{ holder: 'Common', name: 'Common', kind: 'common', shares: 100 * (1 - v.pe - v.pl) }, { holder: 'Early', name: 'Series A', kind: 'preferred', shares: 100 * v.pe, money: v.early, multiple: 1, rank: early }, { holder: 'Late', name: 'Series B', kind: 'preferred', shares: 100 * v.pl, money: v.late, multiple: 1, rank: late }] }).payouts, of = (h: string): number => r.find((p) => p.holder === h)!.amount; return { early: of('Early'), late: of('Late'), common: of('Common') }; }, stacked = pay(1, 2), level = pay(1, 1);
    return {
      kind: 'grid', prompt: `${startup(rng)} raised ${usd(v.early)} in a first round and ${usd(v.late)} in a second one. Both investors have a plain 1x non-participating preference. Things went badly, and now it is sold for ${usd(v.sale)}, with no loans to pay back. Who gets what if the newest investor is paid first? And if the two are paid side by side, each in proportion to what it put in?`,
      head: ['$ in millions', 'Newest first', 'Side by side'],
      rows: [
        { label: 'Second-round investor', cells: [ask(stacked.late, 'usdm', { traps: [trap(level.late, 'Here this investor is paid in full before the other one gets anything.')] }), ask(level.late, 'usdm', { traps: [trap(v.late, 'There is not enough for both, so each gets the same part of what it is owed.'), trap(v.sale / 2, 'Each gets a part in proportion to what it put in.')] })] },
        { label: 'First-round investor', cells: [ask(stacked.early, 'usdm', { traps: [trap(v.early, 'Only what the other one leaves.')] }), ask(level.early, 'usdm', { traps: [trap(v.early, 'There is not enough for both, so each gets the same part of what it is owed.'), trap(v.sale / 2, 'Each gets a part in proportion to what it put in.')] })] },
        { label: 'Founders and staff', cells: [ask(stacked.common, 'usdm'), ask(level.common, 'usdm')] },
      ],
      hints: [`The two investors are owed ${usd(owed)} before anybody else gets a dollar. The price is ${usd(v.sale)}.`, `Side by side, the price covers ${pct(v.sale / owed)} of what is owed, and each investor gets that part.`],
      solution: solution('The founders and staff get nothing either way. The order only decides how the investors split the price.', [
        step('What is owed before the common shares get anything.', `${usd(v.early)} + ${usd(v.late)} = ${usd(owed)}`), step('That is more than the price, so nothing is left for the founders and staff.'), step('Newest first: the second round is paid in full, and the first round gets the rest.', `${usd(v.sale)} - ${usd(v.late)} = ${usd(stacked.early)}`), step('Side by side: the second round gets its part of what is owed.', `${usd(v.sale)} * ${usd(v.late)} / ${usd(owed)} = ${usd(level.late)}`), step('And the first round.', `${usd(v.sale)} * ${usd(v.early)} / ${usd(owed)} = ${usd(level.early)}`),
      ], 'Add up all the preferences before you think about your own part. Below that number, the common shares get nothing.', `The investors are owed ${usd(owed)} between them, and the price is only ${usd(v.sale)}. So the founders and staff get nothing. If the newest money is paid first, the second round gets its ${usd(v.late)} back and the first round ${usd(stacked.early)}. Side by side they get ${usd(level.late)} and ${usd(level.early)}. Each round we raise lifts the price at which I start to earn something, so I keep a running total of what is paid before me.`),
      seconds: 100,
    };
  }),

  drill('founder.terms/words', 'The words of a term sheet', [1], (rng) => {
    const both = rng.some(TERMS, 5), pairs: MatchTask['pairs'] = both.map(([left, right]) => ({ left, right }));
    return {
      kind: 'match', prompt: `An investor sends ${startup(rng)} a [[term sheet]]. The price is on the first page, and all of these words come after it. What does each of them do?`, pairs,
      hints: ['Ask when each one matters: in a sale, in a cheaper round, or in everyday life.', 'Some of these decide who gets the money, and some decide who has to say yes.'],
      solution: solution('Match each one to the day on which it starts to matter.', both.map(([, , why]) => step(why)), 'The price makes the headline. The terms decide who gets the money, and who has to agree before you can do something.', 'I read a term sheet by asking when each line would hurt. In a sale it is the preference. In a cheaper round it is the protection against dilution. In normal times it is the list of things I need a yes for. Then I look at the price.'),
      seconds: 70,
    };
  }),
];
