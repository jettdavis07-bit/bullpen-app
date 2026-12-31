/** Selling shares: who gets the cash in an IPO, what the first day says about the price, how many shares it takes, the extra 15%, a sale by a listed company, a bond that can turn into shares, and the order of things. */
import { convertibleBond, followOn, greenshoe, ipo } from '~/finance/credit/equity';
import { companyName, drill, fact, facts, n, pct, ps, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, fine, sh, usd, whole, type Card } from './_kit';

const mil = (x: number): string => `${n(x, 2)} million`;

/** Does the company itself get cash? In most trades of its shares it does not. */
const CASH: Card[] = [
  ['It sells 8 million new shares in its IPO', 'yes', 'New shares are the ones that bring the company cash.'],
  ['A listed company sells 5 million new shares overnight', 'yes', 'They are new, so the buyers pay the company.'],
  ['The stock goes up after the IPO, and the banks use their option to buy 15% more shares from the company', 'yes', 'The company sells them new shares at the IPO price.'],
  ['It sells a bond that can be turned into its shares later', 'yes', 'It is a loan at first, and the money comes in on the first day.'],
  ['Employees use their options and pay $5 for each share', 'yes', 'They pay the company, and it gives them new shares.'],
  ['It lets its own shareholders buy new shares below the market price, and they do', 'yes', 'Whoever buys them, new shares are paid to the company.'],
  ['A fund that owned a third of the company sells its shares in the IPO', 'no', 'Old shares change hands, so the fund gets the money.'],
  ['The founder sells some shares to a mutual fund', 'no', 'The money goes to the founder.'],
  ['The stock goes up by 40% on the first day', 'no', 'The gain belongs to whoever got shares the evening before.'],
  ['An investor buys 1,000 shares on the exchange', 'no', 'Another investor sold them. The company has no part in the trade.'],
  ['Holders of its convertible bond swap it for shares', 'no', 'No money moves. A debt goes away and new shares take its place.'],
  ['It pays for a small competitor with new shares', 'no', 'It gets the competitor for them, and no cash.'],
  ['It splits its stock, two for one', 'no', 'Everybody has twice as many shares at half the price.'],
  ['The stock joins a large index, and funds that follow it have to buy', 'no', 'They buy from other investors.'],
  ['It lists its old shares on an exchange without selling any new ones', 'no', 'That is a direct listing. The shares can be traded, and nobody has paid the company.'],
];

/** The steps of an IPO, in order. `name` is what a banker would say, and `scene` is what somebody would see. */
const STAGES: { name: string; scene: string; why: string }[] = [
  { name: 'Choose the banks', scene: 'Six banks take turns in a conference room, and two of them get the job', why: 'They help with everything that comes after.' },
  { name: 'Check the business and write the prospectus', scene: 'Lawyers and bankers spend two months on two hundred pages about the company', why: 'Investors decide on what it says, so every line is checked.' },
  { name: 'File with the SEC and answer its questions', scene: 'A letter from the SEC asks thirty questions about how the company counts its sales', why: 'No share can be sold before the SEC is done.' },
  { name: 'Print a price range', scene: 'The cover of the document now says $16 to $18 a share', why: 'It comes once the hard questions are answered, and before anybody is asked to buy.' },
  { name: 'Go on the road show and collect orders', scene: 'The managers tell the same story to sixty investors in nine days', why: 'The orders show how many shares people want, and at which price.' },
  { name: 'Set the price and decide who gets how many shares', scene: 'On the last evening, the company and its banks agree on $19', why: 'All the orders are in, and the stock trades the next morning.' },
  { name: 'The first day of trading', scene: 'A bell rings, and the first trade is at $23', why: 'From here on the market sets the price.' },
  { name: 'The lock-up ends, and the old owners may sell', scene: 'Half a year later, the founder is allowed to sell shares for the first time', why: 'The old owners promise to wait, usually for 180 days, so that the market is not flooded.' },
];

export const drills: Drill[] = [
  drill('mkts.equity/who-gets', 'Does the company get cash?', [1], (rng) => {
    const name = companyName(rng), cards = deal(rng, CASH, { yes: 3, no: 3 });
    return {
      kind: 'sort', prompt: `Shares of ${name} and five other companies change hands. When does the company itself get cash?`,
      bins: [{ id: 'yes', label: 'It gets cash' }, { id: 'no', label: 'It gets none' }], cards,
      hints: ['Ask who is selling. If it is the company, the cash goes to the company.', 'New shares come from the company. Old shares come from somebody who already had them.'],
      solution: solution('Only new shares, or new debt, bring the company cash.', cardSteps(cards), 'Primary means new shares, and the company is paid. Secondary means old shares, and their owner is paid.', 'I ask who is selling. When the company sells new shares, it gets the cash and everybody else owns a little less of it. When an owner sells old ones, the company gets nothing, and the number of shares stays the same.'),
      seconds: 50,
    };
  }),

  drill('mkts.equity/ipo', 'What does the IPO bring in?', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ old: r.step(20, 120, 4), fresh: r.step(4, 40, 1), price: r.step(10, 40, 1) }), (v) => { const part = v.fresh / (v.old + v.fresh); return whole(part * 100) && part >= 0.1 && part <= 0.4 && whole((v.price * (v.old + v.fresh)) / 10); });
      const r = ipo({ existing: v.old, primary: v.fresh, price: v.price });
      return {
        kind: 'number', prompt: `The founders of ${name} own all of its ${mil(v.old)} shares. In its IPO the company sells ${mil(v.fresh)} new ones at ${ps(v.price)}. How much does it raise, what is the whole company worth afterward, and which part of it do the new investors own? Leave out what the banks keep.`,
        fields: [
          blank('raised', 'Raised', r.raised, 'usdm'),
          blank('worth', 'Worth of all the shares afterward', r.postMoney, 'usdm', { traps: [trap(r.preMoney, 'That leaves out the new shares. Their money is in the company now.'), trap(r.preMoney - r.raised, 'The new shares come on top of the old ones.')] }),
          blank('part', 'The new investors own', r.newHolders, 'pct', { decimals: 0, traps: [trap(v.fresh / v.old, 'Compare their shares with all of the shares, the new ones included.')] }),
        ],
        hints: ['How many shares are there once the new ones are out?', `${mil(v.old)} and ${mil(v.fresh)} make ${mil(r.sharesAfter)}. Each of them is worth ${ps(v.price)}.`],
        solution: solution(`It raises ${usd(r.raised)} and is worth ${usd(r.postMoney)} afterward. The new investors own ${pct(r.newHolders)}.`, [
          step('The new shares at the price of the IPO.', `${sh(v.fresh)} * ${ps(v.price)} = ${usd(r.raised)}`), step('All the shares, old and new.', `(${sh(v.old)} + ${sh(v.fresh)}) * ${ps(v.price)} = ${usd(r.postMoney)}`), step('Their part of it.', `${sh(v.fresh)} // ${sh(r.sharesAfter)} = ${pct(r.newHolders)}`),
        ], 'New shares bring in cash, and they count in what the company is worth afterward.', `It sells ${mil(v.fresh)} shares at ${ps(v.price)}, so it raises ${usd(r.raised)}. With the new ones there are ${mil(r.sharesAfter)} shares, worth ${usd(r.postMoney)}, and the new investors own ${pct(r.newHolders)}. Before the money came in it was worth ${usd(r.preMoney)}. People call that the pre-money value.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ old: r.step(30, 160, 5), fresh: r.step(5, 30, 1), sells: r.step(2, 15, 1), price: r.step(10, 40, 1), fee: r.pick([0.05, 0.06, 0.07]) }), (v) => { const part = (v.fresh + v.sells) / (v.old + v.fresh); return whole(part * 200, v.fresh * v.price * v.fee * 10, v.sells * v.price * v.fee * 10) && part >= 0.1 && part <= 0.4 && v.sells < v.fresh && v.fresh * v.price >= 80; });
    const r = ipo({ existing: v.old, primary: v.fresh, secondary: v.sells, price: v.price, spread: v.fee }), sellers = r.toSellers * (1 - v.fee);
    return {
      kind: 'number', prompt: `${name} goes public at ${ps(v.price)}. It has ${mil(v.old)} shares. It sells ${mil(v.fresh)} new ones, and a fund that owns a part of it sells ${mil(v.sells)} of its own. The banks keep ${pct(v.fee)} of everything that is sold. Who gets how much, and what does it look like afterward?`,
      fields: [
        blank('company', 'To the company, after the banks', r.netToCompany, 'usdm', { decimals: 1, traps: [trap(r.toCompany, `The banks keep ${pct(v.fee)}.`), trap(r.raised * (1 - v.fee), 'A part of that goes to the fund, which sold its own shares.')] }),
        blank('fund', 'To the fund, after the banks', sellers, 'usdm', { decimals: 1, traps: [trap(r.toSellers, `The banks keep ${pct(v.fee)} of that as well.`)] }),
        blank('worth', 'Worth of all the shares afterward', r.postMoney, 'usdm', { traps: [trap((v.old + v.fresh + v.sells) * v.price, 'The fund’s shares were there before. Only the new ones add to the number.'), trap(r.preMoney, 'Add the new shares.')] }),
        blank('part', 'The new investors own', r.newHolders, 'pct', { decimals: 1, traps: [trap(v.fresh / r.sharesAfter, 'They bought the fund’s shares as well.'), trap(r.sold / (v.old + r.sold), 'The fund’s shares were there before, so they do not add to the total.')] }),
      ],
      hints: ['Two sellers: the company sells new shares, and the fund sells old ones. Which of the two changes the number of shares?', `There are ${mil(r.sharesAfter)} shares afterward, and the new investors hold ${mil(r.sold)} of them.`],
      solution: solution(`${usd(r.netToCompany)} goes to the company and ${usd(sellers)} to the fund. The company is worth ${usd(r.postMoney)}, and the new investors own ${pct(r.newHolders)}.`, [
        step('The company gets the new shares’ money, less the banks’ part.', `${sh(v.fresh)} * ${ps(v.price)} * (1 - ${pct(v.fee)}) = ${usd(r.netToCompany)}`), step('The fund gets the rest.', `${sh(v.sells)} * ${ps(v.price)} * (1 - ${pct(v.fee)}) = ${usd(sellers)}`),
        step('Only the new shares add to the number.', `(${sh(v.old)} + ${sh(v.fresh)}) * ${ps(v.price)} = ${usd(r.postMoney)}`), step('The new investors hold both kinds.', `(${sh(v.fresh)} + ${sh(v.sells)}) // ${sh(r.sharesAfter)} = ${pct(r.newHolders)}`),
      ], 'New shares pay the company and add to the count. Old shares pay their owner and change nothing else.', `Investors pay ${usd(r.raised)} in all. The banks keep ${usd(r.spread)}, the company gets ${usd(r.netToCompany)} and the fund ${usd(sellers)}. There are ${mil(r.sharesAfter)} shares afterward, so the company is worth ${usd(r.postMoney)}. I would ask why the fund is selling, because investors will.`),
      seconds: 120,
    };
  }),

  drill('mkts.equity/steps', 'What comes next in an IPO?', [1, 2], (rng, level) => {
    const name = companyName(rng), kept = [...new Set([4, 5, ...rng.some([0, 1, 2, 3, 6, 7], 4)])].sort((x, y) => x - y), items = kept.map((i) => (level === 1 ? STAGES[i].name : STAGES[i].scene));
    return {
      kind: 'order', prompt: level === 1 ? `${name} wants to go public. Put these six steps in order.` : `Here is how ${name} went public, told in six scenes. ${rng.pick(['The pages got mixed up.', 'Somebody shuffled them.'])} Put them back in order.`,
      items, first: 'First', last: 'Last',
      hints: ['Before anybody is asked to buy, there has to be something to read, and the SEC has to have read it.', 'The price range comes first, then the orders, then the price. The price is set the evening before the stock trades.'],
      solution: solution('Banks, prospectus, SEC, price range, road show, price, first day, end of the lock-up.', kept.map((i, k) => step(`**${items[k]}.** ${STAGES[i].why}`)), 'First the document, then the range, then the orders, and the price at the very end.', 'The company picks its banks, and they write the prospectus together. The SEC reads it and asks questions. Then a price range is printed, and the managers go on the road and collect orders. The price is set the evening before trading. The old owners have to wait, usually 180 days, before they can sell.'),
      seconds: level === 1 ? 50 : 60,
    };
  }),

  drill('mkts.equity/first-day', 'What did the first day cost?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ old: r.step(40, 120, 10), sold: r.step(6, 40, 1), price: r.step(10, 40, 1), jump: r.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6]) }), (v) => whole(v.price * (1 + v.jump), v.sold / (1 + v.jump), v.sold * v.price * v.jump) && v.sold * v.price >= 100);
      const close = v.price * (1 + v.jump), r = ipo({ existing: v.old, primary: v.sold, price: v.price, close });
      return {
        kind: 'number', prompt: `${name} sold ${mil(v.sold)} new shares at ${ps(v.price)} in its IPO. The first day of trading ended at ${ps(close)}. How far did the stock go up, how much more would those shares have brought at that price, and how many shares would have raised the same money?`,
        fields: [
          blank('jump', 'Up on the first day', r.jump!, 'pct', { decimals: 0, traps: [trap(1 - v.price / close, `Divide by where it started, ${ps(v.price)}.`)] }),
          blank('left', 'Left on the table', r.leftOnTable!, 'usdm', { traps: [trap(v.sold * close, 'That is what the shares are worth now. How much more is it than the company got?')] }),
          blank('need', 'Shares that would have raised the same', r.sharesNeeded!, 'shares', { decimals: 0, traps: [trap(v.sold * (1 - v.jump), `A price that is ${pct(v.jump)} higher does not mean ${pct(v.jump)} fewer shares. Divide what it raised by the higher price.`)] }),
        ],
        hints: ['The buyers paid the IPO price. What would they have been willing to pay a day later?', `The difference is ${ps(close - v.price)} a share. And the company raised ${usd(r.raised)} in all.`],
        solution: solution(`Up ${pct(v.jump)}. ${usd(r.leftOnTable!)} was left on the table, and ${mil(r.sharesNeeded!)} shares would have done.`, [
          step('The move, from the IPO price.', `${ps(close)} // ${ps(v.price)} - 1 = ${pct(v.jump)}`), step('What the buyers would have paid on top.', `${sh(v.sold)} * (${ps(close)} - ${ps(v.price)}) = ${usd(r.leftOnTable!)}`), step('Shares that raise the same money at the higher price.', `${sh(v.sold)} * ${ps(v.price)} // ${ps(close)} = ${sh(r.sharesNeeded!)}`),
        ], 'A big first day is a gift from the company to whoever got shares.', `The stock went up ${pct(v.jump)}. That sounds good, but the company sold ${mil(v.sold)} shares at ${ps(v.price)} that people were happy to buy at ${ps(close)} a day later. So it gave away ${usd(r.leftOnTable!)}, or sold ${mil(v.sold - r.sharesNeeded!)} shares more than it had to. Some of that is normal. On average, US stocks have gone up by close to 20% on their first day.`),
        seconds: 85,
      };
    }
    const v = draw(rng, (r) => ({ sold: r.step(6, 40, 1), price: r.step(10, 40, 1), up: r.step(2, 16, 1), fee: r.pick([0.05, 0.06, 0.065, 0.07]), other: r.pick([4, 5, 6, 8]) }), (v) => { const raised = v.sold * v.price, all = raised * v.fee + v.sold * v.up + v.other, worth = v.sold * (v.price + v.up); return whole(raised * v.fee * 10, (all / worth) * 1000) && raised >= 100 && raised <= 800 && v.up / v.price >= 0.08 && v.up / v.price <= 0.6; });
    const close = v.price + v.up, r = ipo({ existing: 100, primary: v.sold, price: v.price, spread: v.fee, close }), kept = r.netToCompany - v.other, all = r.spread + r.leftOnTable! + v.other, worth = v.sold * close;
    return {
      kind: 'number', prompt: `${name} sold ${mil(v.sold)} new shares at ${ps(v.price)} in its IPO, and the first day ended at ${ps(close)}. The banks kept ${pct(v.fee)}. Lawyers, accountants and the listing came to another ${usd(v.other)}. How much cash did the company end up with? And what did going public cost in all, as a part of what those shares were worth that evening?`,
      fields: [
        blank('fee', 'The banks’ part', r.spread, 'usdm', { decimals: 1, traps: [trap(worth * v.fee, 'The banks are paid on the IPO price.')] }),
        blank('left', 'Left on the table', r.leftOnTable!, 'usdm', { decimals: 1 }),
        blank('kept', 'Cash the company ends up with', kept, 'usdm', { decimals: 1, traps: [trap(r.netToCompany, `Take off the other ${usd(v.other)} as well.`), trap(worth - all - r.leftOnTable!, 'What was left on the table never came in, so it is not taken off the cash again.')] }),
        blank('part', 'All of it, against what the shares were worth', all / worth, 'pct', { decimals: 1, traps: [trap(all / r.raised, 'That is against what was raised. The question asks for what the shares were worth that evening.'), trap((r.spread + v.other) / worth, 'The largest part may be the low price. Count what was left on the table.')] }),
      ],
      hints: ['Three things cost money: the banks, the other bills, and selling below what people would pay.', `That evening the shares sold were worth ${usd(worth)}. The company sold them for ${usd(r.raised)}.`],
      solution: solution(`It ends up with ${usd(kept)}. In all, going public cost ${pct(all / worth)} of what the shares were worth.`, [
        step('The banks’ part.', `${sh(v.sold)} * ${ps(v.price)} * ${pct(v.fee)} = ${usd(r.spread)}`), step('Left on the table.', `${sh(v.sold)} * (${ps(close)} - ${ps(v.price)}) = ${usd(r.leftOnTable!)}`), step('Cash that stays in the company.', `${usd(r.raised)} - ${usd(r.spread)} - ${usd(v.other)} = ${usd(kept)}`),
        step('All three against what the shares were worth.', `(${usd(r.spread)} + ${usd(r.leftOnTable!)} + ${usd(v.other)}) // ${usd(worth)} = ${pct(all / worth)}`),
      ], 'The cost of an IPO is the fee, the bills, and the gap between its price and the first day’s close.', `It sold shares worth ${usd(worth)} that evening and kept ${usd(kept)}. The banks took ${usd(r.spread)}, the other bills were ${usd(v.other)}, and ${usd(r.leftOnTable!)} was left on the table. Together that is ${pct(all / worth)}. ${r.leftOnTable! > r.spread ? 'Most owners argue about the fee, and here the low price cost more.' : 'Here the fee was the larger part, because the stock was priced close to right.'}`),
      seconds: 160,
    };
  }),

  drill('mkts.equity/how-many', 'How many shares does it have to sell?', [2], (rng) => {
    const v = draw(rng, (r) => ({ gross: r.step(50, 500, 10), fee: r.pick([0.05, 0.06, 0.07]), price: r.step(10, 40, 1), old: r.step(20, 160, 2) }), (v) => { const fresh = v.gross / v.price, part = fresh / (v.old + fresh); return whole(v.gross * (1 - v.fee), fresh, part * 200) && part >= 0.08 && part <= 0.4; });
    const name = companyName(rng), need = v.gross * (1 - v.fee), fresh = v.gross / v.price, r = ipo({ existing: v.old, primary: fresh, price: v.price, spread: v.fee });
    return {
      kind: 'number', prompt: `${name} needs ${usd(need)} from its IPO to repay its debt. The banks expect a price of ${ps(v.price)} and keep ${pct(v.fee)} of what is sold. There are ${mil(v.old)} shares today. How many new ones does the company have to sell, and how much of it do its owners keep?`,
      fields: [
        blank('gross', 'Shares it has to sell, in dollars', v.gross, 'usdm', { within: { abs: 0.1 }, traps: [trap(need * (1 + v.fee), `The banks keep ${pct(v.fee)} of what is sold, which is the larger number. Divide by what is left of each dollar.`), trap(need, 'Then the banks’ part would be missing.')] }),
        blank('new', 'New shares', r.sold, 'shares', { decimals: 1, within: { abs: 0.05 }, traps: [trap(need / v.price, 'That leaves out what the banks keep.')] }),
        blank('keep', 'The owners keep', 1 - r.newHolders, 'pct', { decimals: 1, traps: [trap(r.newHolders, 'That is the part they give up.'), trap(1 - fresh / v.old, 'Compare the new shares with all of the shares, the new ones included.')] }),
      ],
      hints: [`Of every dollar sold, the company gets ${pct(1 - v.fee)}. How many dollars does it have to sell?`, `It has to sell ${usd(v.gross)}. How many shares is that at ${ps(v.price)}?`],
      solution: solution(`${mil(fresh)} new shares. The owners keep ${pct(1 - r.newHolders)}.`, [
        step('What it has to sell so that enough is left.', `${usd(need)} // (1 - ${pct(v.fee)}) = ${usd(v.gross)}`), step('In shares.', `${usd(v.gross)} // ${ps(v.price)} = ${sh(fresh)}`), step('The old shares out of all of them.', `${sh(v.old)} // (${sh(v.old)} + ${sh(fresh)}) = ${pct(1 - r.newHolders)}`),
      ], 'When somebody keeps a part of the total, divide by what is left of each dollar.', `To keep ${usd(need)} after ${pct(v.fee)} it has to sell ${usd(v.gross)}. At ${ps(v.price)} that is ${mil(fresh)} shares, so the owners go from all of it to ${pct(1 - r.newHolders)}. At a lower price it would take more shares to repay the same debt, which is why they care about every dollar.`),
      seconds: 95,
    };
  }),

  drill('mkts.equity/greenshoe', 'Where do the extra shares come from?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ base: r.pick([10, 20, 30, 40, 60]), price: r.step(12, 40, 1), up: r.step(2, 14, 1), down: r.step(1, 6, 1) }), (v) => v.up / v.price <= 0.5 && v.down / v.price <= 0.25 && v.base * v.price <= 1500 && whole(v.base * 1.15 * v.price * 2, v.base * 0.15 * v.down * 2));
      const up = greenshoe({ base: v.base, price: v.price, later: v.price + v.up }), down = greenshoe({ base: v.base, price: v.price, later: v.price - v.down }), more = up.owed;
      return {
        kind: 'grid', prompt: `${name} sells ${mil(v.base)} shares in its IPO at ${ps(v.price)}. The banks sell 15% more than that, so they owe those extra shares. For a month they may buy them from the company at ${ps(v.price)}. Where do they get them if the stock goes up, and where if it goes down?`,
        head: ['', `Stock at ${ps(v.price + v.up)}`, `Stock at ${ps(v.price - v.down)}`],
        rows: [
          { label: 'From the company', cells: [ask(up.fromCompany, 'shares', { decimals: 1, traps: [trap(0, `At ${ps(v.price + v.up)} it is cheaper to buy them from the company.`)] }), ask(down.fromCompany, 'shares', { decimals: 1, traps: [trap(more, `Why pay the company ${ps(v.price)} when the market asks ${ps(v.price - v.down)}?`)] })] },
          { label: 'In the market', cells: [ask(up.fromMarket, 'shares', { decimals: 1 }), ask(down.fromMarket, 'shares', { decimals: 1 })] },
          { label: 'The company raises', cells: [ask(up.raised, 'usdm', { decimals: 1, traps: [trap(down.raised, 'The extra shares are new ones too, so they bring in cash.')] }), ask(down.raised, 'usdm', { decimals: 1, traps: [trap(up.raised, 'The company sold no extra shares in this case.')] })] },
          { label: 'The banks make', cells: [ask(up.banks, 'usdm', { decimals: 1, traps: [trap(more * v.up, 'They sold at the IPO price and buy at the same price from the company.'), trap(-more * v.up, 'That is what they would lose without the right to buy from the company.')] }), ask(down.banks, 'usdm', { decimals: 1, traps: [trap(-down.banks, 'They sold high and buy back lower, so they gain.')] })] },
        ],
        hints: ['The banks buy wherever it is cheaper: from the company at the IPO price, or in the market.', `15% of ${mil(v.base)} is ${mil(more)} shares.`],
        solution: solution('If the stock goes up, the shares come from the company. If it goes down, the banks buy them in the market, which holds the price up.', [
          step('The extra shares.', `${sh(v.base)} * 15% = ${sh(more)}`), step(`At ${ps(v.price + v.up)}, the banks buy them from the company at ${ps(v.price)}. It sells more shares and raises more.`, `(${sh(v.base)} + ${sh(more)}) * ${ps(v.price)} = ${usd(up.raised)}`),
          step(`At ${ps(v.price - v.down)}, they buy them in the market, and the company raises what it planned.`, `${sh(v.base)} * ${ps(v.price)} = ${usd(down.raised)}`), step('They sold those shares at the IPO price and paid less.', `${sh(more)} * (${ps(v.price)} - ${ps(v.price - v.down)}) = ${usd(down.banks)}`),
        ], 'Up: buy from the company. Down: buy in the market, and that buying holds the price up.', `The banks sell ${mil(more)} extra shares. If the stock rises, they buy them from the company at ${ps(v.price)}, so it raises ${usd(up.raised)}, and they gain nothing on them beyond their usual fee. If the stock falls to ${ps(v.price - v.down)}, they buy in the market. That supports the price, and they gain ${usd(down.banks)}. Its name is the greenshoe, after the first company that used it.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => ({ base: r.pick([10, 20, 30, 40, 60]), price: r.step(12, 40, 1), up: r.step(2, 12, 1), extra: r.pick([0.18, 0.2]) }), (v) => v.up / v.price >= 0.1 && v.up / v.price <= 0.5 && v.base * v.price <= 1500 && whole(v.base * v.extra * 10, v.base * (v.extra - 0.15) * v.up * 10, v.base * 1.15 * v.price * 2));
    const beyond = v.base * (v.extra - 0.15), later = v.price + v.up, r = greenshoe({ base: v.base, price: v.price, later, beyond }), fall = v.price - Math.max(1, Math.round(v.price * 0.1)), other = greenshoe({ base: v.base, price: v.price, later: fall, beyond });
    return {
      kind: 'number', prompt: `${name} sells ${mil(v.base)} shares in its IPO at ${ps(v.price)}. The banks sell ${pct(v.extra)} more than that. They may buy 15% from the company at ${ps(v.price)}, and nothing covers the rest. The stock goes to ${ps(later)}, and the banks have to hand over every share they sold. Where do the extra shares come from, and what does it cost the banks? Put a minus in front of a loss.`,
      fields: [
        blank('company', 'From the company', r.fromCompany, 'shares', { decimals: 1, traps: [trap(r.owed, 'The company only promised 15%.')] }),
        blank('market', 'Bought in the market', r.fromMarket, 'shares', { decimals: 1, traps: [trap(r.owed, 'Most of them come from the company, at the lower price.')] }),
        blank('raised', 'The company raises', r.raised, 'usdm', { decimals: 1, traps: [trap(v.base * v.price, 'The company sells the 15% as well.'), trap((v.base + r.owed) * v.price, 'Shares that the banks buy in the market bring the company nothing.')] }),
        blank('banks', 'The banks make on the extra shares', r.banks, 'usdm', { decimals: 1, traps: [trap(-r.banks, 'They sold low and buy back high, so it is a loss.'), trap(-r.owed * v.up, `The 15% cost them only ${ps(v.price)} a share.`)] }),
      ],
      hints: ['Split the extra shares in two: the part the company has to sell them, and the part it does not.', `They owe ${mil(r.owed)} shares and can get ${mil(r.fromCompany)} of them at ${ps(v.price)}.`],
      solution: solution(`${mil(r.fromCompany)} come from the company and ${mil(r.fromMarket)} from the market. The banks lose ${usd(-r.banks)} on those.`, [
        step('All the extra shares.', `${sh(v.base)} * ${pct(v.extra)} = ${sh(r.owed)}`), step('The part the company has to sell them.', `${sh(v.base)} * 15% = ${sh(r.fromCompany)}`), step('The rest comes from the market.', `${sh(r.owed)} - ${sh(r.fromCompany)} = ${sh(r.fromMarket)}`),
        step('What the company raises.', `(${sh(v.base)} + ${sh(r.fromCompany)}) * ${ps(v.price)} = ${usd(r.raised)}`), step('The banks sold these low and buy them back high.', `${sh(r.fromMarket)} * (${ps(v.price)} - ${ps(later)}) = ${usd(r.banks)}`),
      ], 'The option covers 15%. Whatever the banks sell beyond that is their own bet that the stock will not run away.', `They owe ${mil(r.owed)} shares. The company sells them ${mil(r.fromCompany)} at ${ps(v.price)}, and the other ${mil(r.fromMarket)} cost ${ps(later)} in the market, so they lose ${usd(-r.banks)}. Why take that risk? If the stock had fallen to ${ps(fall)}, they could have bought more shares to hold it up, and would have made ${usd(other.banks)}.`),
      seconds: 150,
    };
  }),

  drill('mkts.equity/follow-on', 'A listed company sells more shares', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ old: r.step(40, 240, 10), price: r.step(20, 80, 5), fresh: r.step(4, 40, 2), off: r.pick([0.04, 0.05, 0.06, 0.08, 0.1]) }), (v) => { const offer = v.price * (1 - v.off), part = v.fresh / v.old; return whole(offer * 10, v.fresh * offer, ((v.old * v.price + v.fresh * offer) / (v.old + v.fresh)) * 100) && part >= 0.05 && part <= 0.2 && v.off * v.price * v.fresh / (v.old + v.fresh) >= 0.05; });
      const r = followOn({ existing: v.old, price: v.price, newShares: v.fresh, discount: v.off });
      return {
        kind: 'number', prompt: `${name} is listed, with ${mil(v.old)} shares that trade at ${ps(v.price)}. It sells ${mil(v.fresh)} new ones overnight, ${pct(v.off)} below that price. How much does it raise, and where should the stock trade if the sale tells people nothing new?`,
        fields: [
          blank('offer', 'Price of the new shares', r.offer, 'ps', { decimals: 2 }),
          blank('raised', 'Raised', r.raised, 'usdm', { traps: [trap(v.fresh * v.price, `The new shares are sold ${pct(v.off)} below the market.`)] }),
          blank('fair', 'Stock price afterward', r.fair, 'ps', { decimals: 2, within: { abs: 0.03 }, traps: [trap((v.old * v.price) / (v.old + v.fresh), 'The company also has the new cash. Add it to what it is worth.'), trap((v.price + r.offer) / 2, 'There are many more old shares than new ones, so a plain average is too low.'), trap(r.offer, 'Only the new shares were sold at that price.')] }),
        ],
        hints: ['The company is worth what it was, plus the new cash. How many shares divide that up?', `It was worth ${usd(v.old * v.price)}. Add ${usd(r.raised)}, and divide by ${mil(r.sharesAfter)} shares.`],
        solution: solution(`It raises ${usd(r.raised)}, and the stock should trade at ${ps(r.fair)}.`, [
          step('The price of the new shares.', `${ps(v.price)} * (1 - ${pct(v.off)}) = ${ps(r.offer)}`), step('The cash that comes in.', `${sh(v.fresh)} * ${ps(r.offer)} = ${usd(r.raised)}`), step('What the company is worth now, over all the shares.', `(${sh(v.old)} * ${ps(v.price)} + ${usd(r.raised)}) // (${sh(v.old)} + ${sh(v.fresh)}) = ${ps(r.fair)}`),
          step(`The old holders lose ${ps(r.cost)} a share. That is what the discount costs them.`),
        ], 'New shares at the market price take nothing from the old holders. The discount does, and so does what people read into the sale.', `It sells ${mil(v.fresh)} shares at ${ps(r.offer)} and raises ${usd(r.raised)}. The company was worth ${usd(v.old * v.price)}, so with the cash and ${mil(r.sharesAfter)} shares the stock should be at ${ps(r.fair)}. If it falls further than that, investors are wondering why the company needs the money, or whether it thinks its stock is expensive.`),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => { const old = r.step(40, 200, 10), eps = r.step(1, 6, 0.5), pe = r.pick([8, 10, 12.5, 16, 20, 25]); return { old, eps, pe, price: eps * pe, fresh: r.step(5, 60, 5), rate: r.pick([0.06, 0.07, 0.08, 0.09, 0.1]) }; },
      (v) => { const all = v.old + v.fresh, cash = v.fresh * v.price, more = cash * v.rate * 0.75; return whole(v.price * 2, cash, more * 10, ((v.old * v.eps) / all) * 100, ((v.old * v.eps + more) / all) * 100) && v.fresh / v.old >= 0.1 && v.fresh / v.old <= 0.4 && Math.abs((v.old * v.eps + more) / all / v.eps - 1) >= 0.008; });
    const income = v.old * v.eps, r = followOn({ existing: v.old, price: v.price, newShares: v.fresh, netIncome: income }), cost = v.rate * 0.75, after = (income + r.raised * cost) / r.sharesAfter, up = after > v.eps;
    return {
      kind: 'number', prompt: `${name} earns ${usd(income)} a year after tax and has ${mil(v.old)} shares at ${ps(v.price)}. It sells ${mil(v.fresh)} new ones at that price and repays debt that costs ${pct(v.rate)} a year. The tax rate is 25%. What happens to earnings per share, and what does the new money have to earn after tax to keep them where they are?`,
      fields: [
        blank('before', 'Earnings per share today', r.eps!.before, 'ps', { decimals: 2 }),
        blank('idle', 'If the new cash earned nothing', r.eps!.after, 'ps', { decimals: 2 }),
        blank('need', 'What it has to earn after tax', r.eps!.needed / r.raised, 'pct', { decimals: 1, traps: [trap((r.eps!.before - r.eps!.after) / v.price, 'It has to pay for every new share in full: today’s earnings per share, over the price.')] }),
        blank('after', 'Once the debt is repaid', after, 'ps', { decimals: 2, within: { abs: 0.006 }, traps: [trap((income + r.raised * v.rate) / r.sharesAfter, 'Interest saves tax. Without it, the company pays more tax, so only three quarters of the interest is gained.'), trap(r.eps!.after, 'It no longer pays interest on the debt.')] }),
      ],
      hints: ['Each new share brings in its price. To keep earnings per share where they are, that much money has to earn what a share earns today.', `It raises ${usd(r.raised)}. That saves ${pct(v.rate)} of interest before tax, and ${fine(cost)} after tax.`],
      solution: solution(`The money has to earn ${pct(1 / v.pe)}. Repaying debt earns ${fine(cost)} after tax, so earnings per share go ${up ? 'up' : 'down'}, to ${ps(after)}.`, [
        step('What a share earns today.', `${usd(income)} // ${sh(v.old)} = ${ps(v.eps)}`), step('The same profit over more shares.', `${usd(income)} // (${sh(v.old)} + ${sh(v.fresh)}) = ${ps(r.eps!.after)}`), step('Each new share brings in its price and has to earn what the others earn.', `${ps(v.eps)} // ${ps(v.price)} = ${pct(1 / v.pe)}`),
        step('What repaying the debt saves a year after tax.', `${sh(v.fresh)} * ${ps(v.price)} * ${pct(v.rate)} * (1 - 25%) = ${usd(roundTo(r.raised * cost, 1))}`), step('Profit with that saving, over all the shares.', `(${usd(income)} + ${usd(roundTo(r.raised * cost, 1))}) // ${sh(r.sharesAfter)} = ${ps(after)}`),
      ], 'New shares lift earnings per share when the money earns more after tax than earnings per share over the price.', `A share earns ${ps(v.eps)} and sells for ${ps(v.price)}, so the money has to earn ${pct(1 / v.pe)} after tax. Repaying debt saves ${fine(cost)}, which is ${up ? 'more' : 'less'}, so earnings per share go ${up ? 'up' : 'down'} to ${ps(after)}. Either way the company is safer afterward, and that is worth something too.`),
      seconds: 180,
    };
  }),

  drill('mkts.equity/convertible', 'A bond that can turn into shares', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => { const at = r.pick([20, 25, 40, 50, 80, 100]); return { at, now: at / r.pick([1.25, 1.3, 1.35, 1.4]), low: r.step(5, 95, 5), high: r.step(25, 200, 5), coupon: r.pick([0.01, 0.015, 0.02, 0.025]) }; }, (v) => v.low < v.at * 0.96 && v.low > v.at * 0.4 && v.high > v.at * 1.15 && v.high < v.at * 2.2 && whole((1000 / v.at) * v.low * 2, (1000 / v.at) * v.high * 2));
      const b = convertibleBond({ amount: 100, coupon: v.coupon, years: 5, straight: 0.07, stock: v.now, conversionPrice: v.at }), low = b.atEnd(v.low), high = b.atEnd(v.high);
      return {
        kind: 'grid', prompt: `You own one bond of ${name} for $1,000. It pays ${fine(v.coupon)} a year. On the day it falls due you may take the $1,000, or swap it for shares at ${ps(v.at)} each. What do you do if the stock ends at ${ps(v.low)}, and what if it ends at ${ps(v.high)}?`,
        head: ['For one bond', `Stock at ${ps(v.low)}`, `Stock at ${ps(v.high)}`],
        rows: [
          { label: 'The shares would be worth', cells: [ask(b.ratio * v.low, 'usd', { decimals: 0, traps: [trap(1000, `That is the bond. How many shares is it at ${ps(v.at)}, and what does each one sell for?`)] }), ask(b.ratio * v.high, 'usd', { decimals: 0 })] },
          { label: 'You end up with', cells: [ask(low.holder, 'usd', { decimals: 0, traps: [trap(b.ratio * v.low, 'You do not have to swap. The company owes you $1,000.')] }), ask(high.holder, 'usd', { decimals: 0, traps: [trap(1000, 'The shares are worth more than that, so swap.')] })] },
          { label: 'Gain on the $1,000 without the coupons, in percent', cells: [ask(low.holder / 1000 - 1, 'pct', { decimals: 1 }), ask(high.holder / 1000 - 1, 'pct', { decimals: 1, traps: [trap(v.high / v.at, 'That is what it is worth for each dollar. How much of it is gain?')] })] },
        ],
        hints: ['First, how many shares does one bond turn into?', `$1,000 at ${ps(v.at)} a share is ${n(b.ratio, 1)} shares. Take whichever is worth more.`],
        solution: solution(`At ${ps(v.low)} you take the $1,000. At ${ps(v.high)} you swap, and have ${ps(high.holder)}.`, [
          step('Shares for one bond.', `$1,000 // ${ps(v.at)} = ${n(b.ratio, 1)}`), step(`At ${ps(v.low)} the shares are worth less than the bond, so take the money.`, `${n(b.ratio, 1)} * ${ps(v.low)} = ${ps(b.ratio * v.low)}`), step(`At ${ps(v.high)} they are worth more, so swap.`, `${n(b.ratio, 1)} * ${ps(v.high)} = ${ps(b.ratio * v.high)}`),
          step('The gain on top of the coupons.', `${ps(high.holder)} // $1,000 - 1 = ${pct(high.holder / 1000 - 1)}`),
        ], 'A convertible is a loan with a right to shares. The holder takes the larger of the two.', `One bond turns into ${n(b.ratio, 1)} shares. If the stock ends at ${ps(v.low)} they are worth less than $1,000, so I take my money back. At ${ps(v.high)} they are worth ${ps(high.holder)}, so I swap. I give up some interest for that right. A normal bond of the company would pay more than ${fine(v.coupon)}.`),
        seconds: 95,
      };
    }
    const v = draw(rng, (r) => ({ amount: r.step(100, 500, 50), at: r.pick([20, 25, 40, 50]), years: r.pick([4, 5]), coupon: r.pick([0.01, 0.015, 0.02, 0.025]), less: r.pick([0.03, 0.035, 0.04, 0.045, 0.05]), over: r.step(2, 24, 1) }), (v) => { const count = v.amount / v.at, saved = v.amount * v.less, even = v.at + (saved * v.years) / count; return whole(count * 2, saved * 2, even * 2, count * v.over * 2) && v.over / v.at >= 0.08 && v.over / v.at <= 0.6 && Math.abs(v.at + v.over - even) >= 1; });
    const later = v.at + v.over, straight = roundTo(v.coupon + v.less, 4), b = convertibleBond({ amount: v.amount, coupon: v.coupon, years: v.years, straight, stock: v.at / 1.3, conversionPrice: v.at }), end = b.atEnd(later), even = b.even!;
    return {
      kind: 'number', prompt: `${name} borrows ${usd(v.amount)} for ${n(v.years)} years with a convertible bond. It pays ${fine(v.coupon)}, where a normal bond would cost it ${fine(straight)}. Holders may swap at ${ps(v.at)} a share. The stock ends at ${ps(later)}. Was the convertible cheaper? Leave out taxes, and count a dollar of interest the same in every year.`,
      fields: [
        blank('saved', `Interest saved over ${n(v.years)} years`, end.savedInAll, 'usdm', { decimals: 1, traps: [trap(b.saved, `That is for one year. The bond ran for ${n(v.years)}.`), trap(v.amount * straight * v.years, 'It still paid the coupon. Count the difference.')] }),
        blank('shares', 'Shares it hands over', end.shares, 'shares', { decimals: 1, traps: [trap(v.amount / later, `Holders swap at ${ps(v.at)}, wherever the stock is.`)] }),
        blank('given', 'Given away on those shares', end.given, 'usdm', { decimals: 1, traps: [trap(end.shares * later, `Take off the ${usd(v.amount)} that it no longer has to repay.`)] }),
        blank('even', 'Stock price at which both cost the same', even, 'ps', { decimals: 2, traps: [trap(v.at, 'Up to there the holders do not swap at all, and the company keeps all of the interest it saved.')] }),
      ],
      hints: ['On one side is the interest it did not pay. On the other are shares it sold too cheaply.', `It hands over ${mil(end.shares)} shares at ${ps(v.at)} that are worth ${ps(later)}.`],
      solution: solution(`${end.better ? 'Yes' : 'No'}. It saved ${usd(end.savedInAll)} of interest and gave away ${usd(end.given)}.`, [
        step('Interest saved.', `${usd(v.amount)} * (${fine(straight)} - ${fine(v.coupon)}) * ${n(v.years)} = ${usd(end.savedInAll)}`), step('Shares the holders take.', `${usd(v.amount)} // ${ps(v.at)} = ${sh(end.shares)}`), step('What it gives away on each one.', `${sh(end.shares)} * (${ps(later)} - ${ps(v.at)}) = ${usd(end.given)}`),
        step('The price at which the two are the same.', `${ps(v.at)} + ${usd(end.savedInAll)} // ${sh(end.shares)} = ${ps(even)}`),
      ], 'A convertible saves interest every year and costs shares if the stock does well.', `It saved ${usd(end.savedInAll)} of interest. At ${ps(later)} holders swap, and ${mil(end.shares)} shares go out at ${ps(v.at)}, which gives away ${usd(end.given)}. So the convertible was ${end.better ? 'cheaper' : 'more expensive'}, and the line is at ${ps(even)}. ${end.better ? 'A company likes it when it needs cash now and cannot pay much interest.' : 'The company can live with that, because it only happens when things have gone well.'}`),
      seconds: 170,
    };
  }),
];
