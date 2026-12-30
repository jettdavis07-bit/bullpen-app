/** Buying a company on the stock market: the premium and where it is measured from, what a share price says about the odds, what it costs to walk away, poison pills, and the road from the first letter to the closing. */
import { breakUp } from '~/finance/structure';
import { pill, readSpread } from '~/finance/takeover';
import { companyName, companyNames, drill, pct, ps, roundTo, solution, step, trap, type Drill, type Rich } from '~/drills/kit';
import { blank, cardSteps, deal, draw, fine, sh, usd, whole, type Card } from './_kit';

/** Words around a public takeover: what it is, its name, and one sentence on why it is there. */
const WORDS: [what: string, name: string, why: Rich][] = [
  ['The buyer goes straight to the shareholders and offers to buy their shares until a set date', 'Tender offer', 'Nobody has to call a meeting, so for cash it is the faster way.'],
  ['Everybody except one large holder may buy new shares at half price', 'Poison pill', 'It makes that holder’s stake smaller and cheaper, so a buyer has to talk to the board.'],
  ['The target promises not to ask around for other buyers', 'No-shop', 'It may still answer somebody who comes by itself with a better offer.'],
  ['What the target pays if it leaves for a better offer', 'Break-up fee', 'It pays the first buyer for months of work, and the next buyer has to cover it.'],
  ['A few weeks after signing in which the target may look for better offers', 'Go-shop', 'Boards ask for it when they signed with one buyer without calling others.'],
  ['A letter from a bank to the board which says the price is fair in money terms', 'Fairness opinion', 'It says the price is inside a range. It does not say that it is the best price.'],
  ['The papers that go to shareholders before they vote', 'Proxy statement', 'It tells the story of the deal and shows how the bank valued the company. Anybody can read it on the SEC’s website.'],
  ['A buyer that the board likes better than the one at the door', 'White knight', 'The board asks it in, so that the company does not end up with the uninvited one.'],
  ['The buyer asks shareholders to elect new directors', 'Proxy fight', 'New directors can cancel a pill and say yes to the deal.'],
  ['What the buyer pays if it cannot close', 'Reverse break-up fee', 'It matters most when the money is borrowed or regulators may say no.'],
];

/** What speaks for a vote, and what for a tender offer. */
const EITHER: Card[] = [
  ['The price is all cash, and everybody wants to be done fast', 'tender', 'An offer straight to the shareholders can close in weeks.'],
  ['The offer has to stay open for at least 20 business days', 'tender', 'That is the usual rule for an offer to shareholders. Some friendly cash offers can now close after 10.'],
  ['Shareholders say yes by handing in their shares', 'tender', 'There is no meeting. Whoever wants the money hands in the shares.'],
  ['Holders who never answered are bought out in a second step at the same price', 'tender', 'Once most of the shares are in, the rest are turned into the same cash.'],
  ['The board has said no, and the buyer goes on without it', 'tender', 'The board has to agree before there can be a vote on a merger. It does not have to agree to this.'],
  ['The first antitrust wait is 15 days, because the offer is in cash', 'tender', 'For other deals the first wait is 30 days.'],
  ['The buyer pays with its own new shares, and there is no rush', 'vote', 'New shares need a long document that the SEC may review, so most of the speed is lost anyway.'],
  ['Regulators will need most of a year', 'vote', 'Shareholders can say yes early, and then the deal only waits for the regulators.'],
  ['A long document goes out, and shareholders come together for a meeting', 'vote', 'The papers, the SEC’s questions and the meeting take two to four months.'],
  ['Once a majority says yes, everybody is bound by it', 'vote', 'Those who said no are bound too, all on the same day.'],
  ['One meeting settles it, and nobody has to hand in shares', 'vote', 'After the closing every share turns into the price, whether its owner voted or not.'],
  ['The board has agreed, and it asks the shareholders to follow at a meeting', 'vote', 'A merger that shareholders vote on has to be approved by the board first.'],
];

/** From the first letter to the last day, told in order. Each has a reason why it cannot come earlier. */
const ROAD: [step: Rich, why: Rich][] = [
  ['A letter with a price reaches the target’s board', 'Nobody outside should know about it yet.'],
  ['The buyer signs a confidentiality agreement and gets to see the numbers', 'The target shows nothing before that is signed.'],
  ['The target’s bank tells the board that the price is fair', 'The board wants that letter in hand when it votes.'],
  ['Both boards say yes, and the contract is signed at night', 'It is signed while the market is closed, so that nobody trades on half of the news.'],
  ['The deal is announced before the market opens', 'The news has to reach everybody at the same time.'],
  ['The papers go to the regulators and to the shareholders', 'They describe a deal that is signed. There is nothing to file before that.'],
  ['The shareholders say yes', 'They need the papers and some weeks to read them.'],
  ['The money is paid, and the stock stops trading', 'That is the last day. Every approval has to be in.'],
];

export const drills: Drill[] = [
  drill('ma.public/premium', 'How big is the premium?', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ was: r.step(10, 120, 2), prem: r.pick([0.2, 0.25, 0.3, 0.35, 0.4, 0.5]), shares: r.pick([10, 20, 25, 30, 40, 50, 60, 80, 100]) }), (v) => whole(v.was * v.prem * 2)), offer = v.was * (1 + v.prem), extra = offer - v.was;
      return {
        kind: 'number', prompt: `${name} trades at ${ps(v.was)}, and nobody expects a bid. It has ${sh(v.shares)} shares. Your client offers ${ps(offer)} for each one. How big is the premium, in percent and in dollars?`,
        fields: [
          blank('premium', 'Premium', v.prem, 'pct', { decimals: 0, traps: [trap(extra / offer, 'You divided by the offer. A premium is measured on the price before it.'), trap(offer / v.was, 'That is the whole offer as a part of the old price. Take off the first 100%.')] }),
          blank('total', 'Premium on all the shares', extra * v.shares, 'usdm', { decimals: 0, traps: [trap(offer * v.shares, 'That is the whole price. The premium is only what is on top.'), trap(extra, 'That is one share. There are many.')] }),
        ],
        hints: ['How much more than today does one share get? Compare that with today’s price.', `One share gets ${ps(extra)} more than ${ps(v.was)}.`],
        solution: solution(`${pct(v.prem)}, or ${usd(extra * v.shares)}.`, [step('What a share gets on top.', `${ps(offer)} - ${ps(v.was)} = ${ps(extra)}`), step('Compared with the price before.', `${ps(extra)} // ${ps(v.was)} = ${pct(v.prem)}`), step('For all the shares.', `${sh(v.shares)} * ${ps(extra)} = ${usd(extra * v.shares)}`)],
          'A premium is measured on the price that the stock had without you.', `The premium is ${ps(extra)} on ${ps(v.was)}, so ${pct(v.prem)}. On ${sh(v.shares)} shares that is ${usd(extra * v.shares)}, and the buyer has to earn it back with something the target could not do alone.`),
        seconds: 40,
      };
    }
    const v = draw(rng, (r) => { const clean = r.step(20, 100, 5), prem = r.pick([0.2, 0.25, 0.3, 0.4, 0.5]); return { clean, prem, day: roundTo(clean * r.pick([1.08, 1.1, 1.12, 1.15, 1.2]), 2), top: roundTo(clean * r.pick([1.35, 1.5, 1.6, 1.75]), 2) }; }, (v) => { const offer = v.clean * (1 + v.prem); return whole(offer * 2, v.day * 2, v.top * 2, (offer / v.day) * 200, (offer / v.top) * 200) && offer > v.day * 1.03 && Math.abs(offer - v.top) > 0.04 * v.top; });
    const offer = v.clean * (1 + v.prem), day = offer / v.day - 1, top = offer / v.top - 1, below = top < 0;
    return {
      kind: 'number', prompt: `Somebody talked. The stock of ${name} jumped on rumors of a bid, and now your client offers ${ps(offer)} a share. Three people in the room name three premiums. Work them out. Write a price below the starting point with a minus.`,
      show: [{ type: 'table', head: ['Stock price', ''], rows: [['Day before the rumors', ps(v.clean)], ['Yesterday', ps(v.day)], ['Highest price in the last year', ps(v.top)]] }],
      fields: [
        blank('clean', 'On the day before the rumors', v.prem, 'pct', { decimals: 1, traps: [trap(1 - v.clean / offer, 'You divided by the offer. Divide by the price you start from.')] }),
        blank('day', 'On yesterday’s price', day, 'pct', { decimals: 1, traps: [trap(1 - v.day / offer, 'You divided by the offer. Divide by the price you start from.'), trap(v.day / v.clean - 1, 'That is how far the rumors moved it.')] }),
        blank('top', 'On the highest price', top, 'pct', { decimals: 1, traps: [trap(1 - v.top / offer, 'You divided by the offer. Divide by the price you start from.'), trap(-top, `${ps(offer)} is ${below ? 'below' : 'above'} ${ps(v.top)}, so the sign is the other way.`)] }),
      ],
      hints: ['It is the same sum three times: the offer divided by the starting price, less one.', `${ps(offer)} against ${ps(v.clean)}, ${ps(v.day)} and ${ps(v.top)}.`],
      solution: solution(`${pct(v.prem)}, ${pct(day)} and ${pct(top)}. The first is the one to lead with.`, [
        step('From the day before the rumors.', `${ps(offer)} // ${ps(v.clean)} - 1 = ${pct(v.prem)}`), step('From yesterday. A part of the bid is in that price already.', `${ps(offer)} // ${ps(v.day)} - 1 = ${pct(day)}`), step('From the highest price of the year.', `${ps(offer)} // ${ps(v.top)} - 1 = ${pct(top)}`),
      ], 'Ask which day a premium is measured from. The last price before anybody knew is the fair one.', `I would say ${pct(v.prem)}, measured from the last day before the rumors, because after that the price already had a bid in it. From yesterday it looks like only ${pct(day)}. And whoever bought at ${ps(v.top)} gets ${pct(Math.abs(top))} ${below ? 'less' : 'more'} than they paid, so I would have an answer ready for them.`),
      seconds: 90,
    };
  }),

  drill('ma.public/odds', 'What does the stock price say about the deal?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => { const back = r.step(20, 80, 2), offer = back + r.pick([5, 8, 10, 12, 15, 16, 20, 25, 30]), chance = r.pick([0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9]); return { back, offer, chance, now: back + chance * (offer - back) }; }, (v) => whole(v.now * 2) && v.offer <= 1.6 * v.back && v.offer >= 1.15 * v.back), s = readSpread(v);
      return {
        kind: 'number', prompt: `A buyer has signed a contract to pay ${ps(v.offer)} in cash for each share of ${name}. Before the news the stock was at ${ps(v.back)}, and it would go back there if the deal failed. Today it trades at ${ps(v.now)}. What do you gain on a share if it closes, what do you lose if it fails, and which chance does the market see?`,
        fields: [
          blank('gain', 'Gain if it closes', s.gain, 'ps', { traps: [trap(v.offer - v.back, 'That is for somebody who bought before the news. You pay today’s price.')] }),
          blank('loss', 'Loss if it fails', s.loss, 'ps', { traps: [trap(v.offer - v.back, 'You never had the offer price. You paid today’s price, and it falls from there.')] }),
          blank('chance', 'Chance that the market sees', s.chance, 'pct', { decimals: 0, traps: [trap(1 - s.chance, 'That is the chance that it fails.'), trap(v.now / v.offer, 'That compares two prices. The question is where today’s price lies between the two ends.'), trap(s.gain / s.loss, 'That is one part against the other. Divide by both together.')] }),
        ],
        hints: ['The price today lies between two ends: what a share gets if the deal closes, and what it is worth if it fails.', `From ${ps(v.back)} to ${ps(v.offer)} is ${ps(v.offer - v.back)}. How far along is ${ps(v.now)}?`],
        solution: solution(`You gain ${ps(s.gain)} or lose ${ps(s.loss)}. The market sees a chance of ${pct(s.chance)}.`, [
          step('If it closes.', `${ps(v.offer)} - ${ps(v.now)} = ${ps(s.gain)}`), step('If it fails.', `${ps(v.now)} - ${ps(v.back)} = ${ps(s.loss)}`), step('How far today’s price has come from one end to the other.', `${ps(s.loss)} // (${ps(s.gain)} + ${ps(s.loss)}) = ${pct(s.chance)}`),
          step(`With that chance, the two sides weigh the same.`, `${pct(s.chance)} * ${ps(s.gain)} = ${pct(1 - s.chance)} * ${ps(s.loss)}`),
        ], 'Chance = how far the stock has come from the price without a deal, divided by the whole way to the offer.', `The stock is ${ps(s.gain)} below the offer and ${ps(s.loss)} above where it would fall back to. It has come ${pct(s.chance)} of the way, so that is about the chance investors see. They also have to wait for the money, so the real number is a little higher.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => { const back = r.step(20, 90, 5), offer = back + r.pick([10, 15, 20, 25, 30, 40]), now = offer - r.pick([1, 1.5, 2, 2.5, 3, 4, 5, 6]); return { back, offer, now, months: r.pick([3, 4, 6]), mine: r.pick([0.7, 0.75, 0.8, 0.85, 0.9, 0.95]) }; },
      (v) => { const s = readSpread({ ...v, years: v.months / 12 }), edge = v.mine * s.gain - (1 - v.mine) * s.loss; return v.offer <= 1.6 * v.back && whole(s.yearly * 1000, s.chance * 200) && Math.abs(edge) >= 0.3 && whole(edge * 100) && Math.abs(v.mine - s.chance) >= 0.03; });
    const s = readSpread({ ...v, years: v.months / 12 }), edge = v.mine * s.gain - (1 - v.mine) * s.loss, buy = edge > 0;
    return {
      kind: 'number', prompt: `A fund buys shares of companies that are about to be bought. ${name} will be paid out at ${ps(v.offer)} a share in ${v.months} months if its sale closes. It trades at ${ps(v.now)}, and would fall back to ${ps(v.back)} if the sale failed. Your lawyers put the chance of closing at ${pct(v.mine)}. What does the trade look like? Leave out interest on interest in the yearly rate, and write a loss with a minus.`,
      fields: [
        blank('chance', 'Chance that the market sees', s.chance, 'pct', { decimals: 1, traps: [trap(1 - s.chance, 'That is the chance that it fails.'), trap(v.now / v.offer, 'Look at where today’s price lies between the two ends.')] }),
        blank('yearly', 'Return if it closes, at a yearly rate', s.yearly, 'pct', { decimals: 1, traps: [trap(s.earned, `That is for ${v.months} months. A year has 12.`), trap((s.gain / v.offer) * (12 / v.months), 'You pay today’s price, so divide by that.'), trap((1 + s.earned) ** (12 / v.months) - 1, 'That puts the gain to work again each time. Many people quote it that way, and here the question leaves it out.')] }),
        blank('edge', 'What you expect to make on a share', edge, 'ps', { decimals: 2, traps: [trap(v.mine * s.gain, `You left out what happens the other ${pct(1 - v.mine)} of the time.`), trap(s.gain, 'That is only if it closes.'), trap(-edge, 'The amount is right and the sign is the other way.')] }),
      ],
      hints: ['Three separate things: what the price says, what you earn if all goes well, and what you expect with your own odds.', `You make ${ps(s.gain)} if it closes and lose ${ps(s.loss)} if it does not.`],
      solution: solution(`The market sees ${pct(s.chance)}, the return is ${pct(s.yearly)} a year if it closes, and you expect to ${buy ? 'make' : 'lose'} ${ps(Math.abs(edge))} on a share.`, [
        step('If it closes, and if it fails.', `${ps(v.offer)} - ${ps(v.now)} = ${ps(s.gain)}, ${ps(v.now)} - ${ps(v.back)} = ${ps(s.loss)}`), step('The chance in the price.', `${ps(s.loss)} // (${ps(s.gain)} + ${ps(s.loss)}) = ${pct(s.chance)}`),
        step(`The gain on today’s price, for ${v.months} months, and then for twelve.`, `${ps(s.gain)} // ${ps(v.now)} * 12 // ${v.months} = ${pct(s.yearly)}`), step('With your lawyers’ odds.', `${pct(v.mine)} * ${ps(s.gain)} - ${pct(1 - v.mine)} * ${ps(s.loss)} = ${edge < 0 ? '-' : ''}${ps(Math.abs(edge))}`),
      ], 'A small gain most of the time stands against a large loss once in a while. The yearly return looks good only if the deal closes.', `The yearly return of ${pct(s.yearly)} is what everybody quotes, and it holds only if the deal closes. The price says ${pct(s.chance)}. We think it is ${pct(v.mine)}, so on average a share ${buy ? `makes us ${ps(edge)}, and I would buy some` : `loses us ${ps(-edge)}, and I would stay away`}. A good deal brings ${ps(s.gain)}, and a failed one costs ${ps(s.loss)}.`),
      seconds: 150,
    };
  }),

  drill('ma.public/fee', 'What does it cost to walk away?', [2, 3], (rng, level) => {
    const [name, rival] = companyNames(rng, 2);
    if (level === 2) {
      const v = draw(rng, (r) => ({ price: r.step(20, 80, 5), shares: r.pick([20, 25, 40, 50, 60, 80, 100]), part: r.pick([0.02, 0.025, 0.03, 0.035, 0.04, 0.05, 0.06]) }), (v) => whole(v.price * v.shares * v.part, v.price * v.part * 100)), equity = v.price * v.shares, b = breakUp({ perShare: v.price, shares: v.shares, fee: equity * v.part }), fee = equity * v.part, high = b.size === 'high';
      return {
        kind: 'number', prompt: `${name} has agreed to be bought for ${ps(v.price)} a share, and it has ${sh(v.shares)} shares. If it leaves for a better offer, it owes the first buyer ${usd(fee)}. How big is that fee, and what does a second buyer’s offer of the same ${ps(v.price)} really cost that buyer?`,
        fields: [
          blank('part', 'Fee as a part of the price for the shares', b.ofEquity, 'pct', { decimals: 1, traps: [trap(fee / v.price / 100, 'Compare the fee with what all the shares cost.')] }),
          blank('each', 'Fee for each share', b.each, 'ps', { decimals: 2, traps: [trap(v.price * v.part * 10, 'That is ten times too much. Check the decimal point.')] }),
          blank('cost', 'Real cost of a share to the second buyer', v.price + b.each, 'ps', { decimals: 2, traps: [trap(v.price - b.each, 'The company it buys owes the fee, so the fee comes on top.'), trap(v.price, 'It buys a company that owes the fee.')] }),
        ],
        hints: ['All the shares together cost the price times their number.', `All the shares cost ${usd(equity)}. Spread the fee of ${usd(fee)} over ${sh(v.shares)} shares.`],
        solution: solution(`${pct(b.ofEquity)} of the price, or ${ps(b.each)} a share. The second buyer’s ${ps(v.price)} costs it ${ps(v.price + b.each)}.`, [
          step('What all the shares cost.', `${sh(v.shares)} * ${ps(v.price)} = ${usd(equity)}`), step('The fee next to that.', `${usd(fee)} // ${usd(equity)} = ${pct(b.ofEquity)}`), step('For each share.', `${usd(fee)} // ${sh(v.shares)} = ${ps(b.each)}`), step('Whoever buys the company buys a company that owes the fee.', `${ps(v.price)} + ${ps(b.each)} = ${ps(v.price + b.each)}`),
          step(high ? 'Fees of about 2% to 4% are common. This one is above that, and a court could ask whether it keeps other buyers away.' : 'Fees of about 2% to 4% are common, so this one is ordinary.'),
        ], 'A break-up fee is about 2% to 4% of what is paid for the shares. The next buyer pays it, whoever writes the check.', `It is ${pct(b.ofEquity)} of the equity price, ${high ? 'which is above the usual 2% to 4%' : 'inside the usual 2% to 4%'}. That is ${ps(b.each)} a share, and in effect a second buyer pays it. So to match ${ps(v.price)} it has to think the company is worth ${ps(v.price + b.each)}.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => { const shares = r.pick([20, 25, 40, 50, 80, 100]), price = r.step(20, 80, 5), part = r.pick([0.025, 0.03, 0.035, 0.04]), up = r.pick([0.02, 0.03, 0.05, 0.08, 0.1, 0.12, 0.15]); return { shares, price, part, fee: shares * price * part, worth: shares * roundTo(price * (1 + up), 2) }; }, (v) => whole(v.fee, v.worth, ((v.worth - v.fee) / v.shares) * 20, (v.fee / v.shares) * 100) && Math.abs((v.worth - v.fee) / v.shares - v.price) >= 0.25);
    const b = breakUp({ perShare: v.price, shares: v.shares, fee: v.fee, rivalWorth: v.worth }), most = b.rivalMost!, wins = b.beaten!, gap = most - v.price;
    return {
      kind: 'number', prompt: `${name} has signed to be bought for ${ps(v.price)} a share, with ${sh(v.shares)} shares and a break-up fee of ${usd(v.fee)}. Then ${rival} comes along. With the savings it sees, all the shares are worth ${usd(v.worth)} to ${rival.split(' ')[0]}. What is the most it can offer for a share, and how far above the first offer is that? Write an offer that falls short with a minus.`,
      fields: [
        blank('worth', 'What a share is worth to the second buyer', v.worth / v.shares, 'ps', { decimals: 2 }),
        blank('most', 'The most it can offer for a share', most, 'ps', { decimals: 2, traps: [trap(v.worth / v.shares, 'The company it buys will owe the fee. That money has to come from somewhere.'), trap((v.worth + v.fee) / v.shares, 'The fee is a cost, so it leaves less for the shares.')] }),
        blank('gap', 'Above the first offer by', gap, 'ps', { decimals: 2, traps: [trap(v.worth / v.shares - v.price, 'That leaves out the fee.'), trap(-gap, 'The amount is right and the sign is the other way.')] }),
      ],
      hints: ['Whoever buys the company takes on the bill for leaving the first buyer.', `Out of ${usd(v.worth)}, the fee of ${usd(v.fee)} is gone first.`],
      solution: solution(`${ps(most)} a share. That ${wins ? `beats the first offer by ${ps(gap)}` : `is ${ps(-gap)} short of the first offer`}.`, [
        step('What a share is worth to the second buyer.', `${usd(v.worth)} // ${sh(v.shares)} = ${ps(v.worth / v.shares)}`), step('What is left for the shares after the fee.', `(${usd(v.worth)} - ${usd(v.fee)}) // ${sh(v.shares)} = ${ps(most)}`), step('Against the first offer.', wins ? `${ps(most)} - ${ps(v.price)} = ${ps(gap)}` : `${ps(v.price)} - ${ps(most)} = ${ps(-gap)}`),
      ], 'The fee sets the bar. A second buyer has to beat the first price and pay the fee on top.', wins ? `To ${rival.split(' ')[0]} a share is worth ${ps(v.worth / v.shares)}. The fee takes ${ps(b.each)} of that, so it can go to ${ps(most)}, which is still ${ps(gap)} above the first offer. The first buyer usually has a few days to match, so it is not over.` : `To ${rival.split(' ')[0]} a share is worth ${ps(v.worth / v.shares)}, more than the ${ps(v.price)} on the table. But the fee takes ${ps(b.each)}, and then only ${ps(most)} is left. So the fee keeps a buyer away who values the company more.`),
      seconds: 100,
    };
  }),

  drill('ma.public/pill', 'A poison pill goes off', [3], (rng) => {
    const name = companyName(rng), v = draw(rng, (r) => ({ shares: r.pick([50, 100, 150, 200]), price: r.step(20, 80, 4), stake: r.pick([0.15, 0.2, 0.25]), line: r.pick([0.1, 0.15, 0.2]) }), (v) => v.stake >= v.line && whole(v.shares * v.stake, (v.shares * (1 - v.stake) * v.price) / 2)), p = pill(v), held = v.shares * v.stake, before = v.shares * v.price, paid = (p.bought * v.price) / 2;
    return {
      kind: 'number', prompt: `${name} has ${sh(v.shares)} shares at ${ps(v.price)}. It has a poison pill: if somebody gets to ${pct(v.line)}, every other holder may buy one new share for each one they have, at half price. A buyer the board did not invite now has ${pct(v.stake)}, and everybody else uses the right. What happens to the buyer?`,
      fields: [
        blank('bought', 'New shares', p.bought, 'num', { decimals: 1, traps: [trap(v.shares, `The buyer’s own ${sh(held)} shares get nothing.`), trap(held, 'Those are the buyer’s own shares. It is everybody else who may buy.')] }),
        blank('each', 'Worth of a share afterwards', p.each, 'ps', { decimals: 2, traps: [trap(before / p.shares, `The holders pay ${usd(paid)} into the company for the new shares. Add that.`), trap(v.price / 2, 'That is what a new share costs. A share is worth the whole company divided by all the shares.')] }),
        blank('stake', 'Stake the buyer has afterwards', p.stake, 'pct', { decimals: 1, traps: [trap(v.stake, 'There are more shares now, and the buyer got none of them.'), trap(v.stake / 2, 'Not everybody got new shares, so the number of shares did not double.')] }),
        blank('lost', 'What the buyer lost', p.lost, 'usdm', { decimals: 0, traps: [trap(held * v.price, 'That is everything it had put in. The shares are still worth something.')] }),
      ],
      hints: ['Count the new shares and the money they bring. Then divide the whole company by all the shares.', `The others hold ${sh(p.bought)} shares and buy as many again, for ${ps(v.price / 2)} each.`],
      solution: solution(`Its ${pct(v.stake)} becomes ${pct(p.stake)}, and it loses about ${usd(roundTo(p.lost, 0))}.`, [
        step('New shares, for everybody but the buyer.', `${sh(v.shares)} - ${sh(held)} = ${sh(p.bought)}`), step('The money they bring.', `${sh(p.bought)} * ${ps(v.price / 2)} = ${usd(paid)}`), step('The whole company, over all the shares.', `(${usd(before)} + ${usd(paid)}) // (${sh(v.shares)} + ${sh(p.bought)}) = ${ps(p.each)}`),
        step('The buyer’s part.', `${sh(held)} // ${sh(p.shares)} = ${pct(p.stake)}`), step('What it lost on its shares.', `${sh(held)} * (${ps(v.price)} - ${ps(p.each)}) = ${usd(roundTo(p.lost, 0))}`),
      ], 'A pill gives everybody but the buyer cheap shares. The buyer’s stake shrinks and so does its value, so nobody wants to set it off.', `The other holders buy ${sh(p.bought)} new shares at half price. So the buyer’s ${pct(v.stake)} falls to ${pct(p.stake)}, and its shares are worth about ${usd(roundTo(p.lost, 0))} less. It goes to the others. That is why buyers stop just below the line and talk to the board, which can cancel the pill.`),
      seconds: 170,
    };
  }),

  drill('ma.public/words', 'The words around a takeover', [1], (rng) => {
    const name = companyName(rng), drawn = rng.some(WORDS, 6), used = drawn.slice(0, 5);
    return {
      kind: 'match', prompt: `Somebody wants to buy ${name}, which is on the stock market. Match what you read in the news with the word for it.`,
      pairs: used.map(([left, right]) => ({ left, right })), extra: [drawn[5][1]],
      hints: ['First find out who acts: the buyer, the board, or the shareholders.', 'A break-up fee is paid by the target. A reverse one is paid by the buyer.'],
      solution: solution('Each of these protects somebody: the first buyer, the target’s shareholders, or its board.', used.map(([what, word, why]) => step(`**${word}.** ${what}. ${why}`)), 'For each word, ask who is protected by it and from whom.', 'I sort them by whom they protect. A no-shop and a break-up fee protect the first buyer. A go-shop, a fairness opinion and a reverse fee protect the target and its board. A poison pill gives the board time.'),
      seconds: 60,
    };
  }),

  drill('ma.public/vote-or-tender', 'A vote or a tender offer?', [2], (rng) => {
    const name = companyName(rng), cards = deal(rng, EITHER, { tender: 3, vote: 3 });
    return {
      kind: 'sort', prompt: `A buyer wants all of ${name}, which is on the stock market. There are two ways to get a yes from its shareholders. Which one does each line belong to?`,
      bins: [{ id: 'tender', label: 'Tender offer' }, { id: 'vote', label: 'Shareholder vote' }], cards,
      hints: ['One way goes to the shareholders directly. The other needs the board, a document and a meeting.', 'If something else takes months anyway, speed is worth little.'],
      solution: solution('A tender offer is faster and fits cash. A vote fits shares and long waits for regulators.', cardSteps(cards), 'Cash and no trouble with regulators: tender offer. New shares or a long antitrust review: vote.', 'For cash, with no antitrust problem, I would use a tender offer, because it can close in five to seven weeks. If the buyer pays in shares, or regulators need most of a year, I would take the vote. Then the shareholders’ part is finished early.'),
      seconds: 60,
    };
  }),

  drill('ma.public/road', 'From the first letter to the last day', [1], (rng) => {
    const name = companyName(rng), at = rng.some(ROAD.map((_, i) => i), 6).sort((x, y) => x - y), chosen = at.map((i) => ROAD[i]);
    return {
      kind: 'order', prompt: `A buyer wants ${name}, which is on the stock market, and the board is friendly. Put these six steps in order.`, items: chosen.map(([text]) => text), first: 'First', last: 'Last',
      hints: ['Everything before the signing happens in secret. Everything after it happens in public.', 'Nobody sees numbers before signing to keep them secret, and nobody pays before every approval is in.'],
      solution: solution('Letter, secrecy, a look at the numbers, the bank’s letter, both boards, the news, the papers, the vote, the money.', chosen.map(([text, why]) => step(`**${text}.** ${why}`)), 'Secret until it is signed, announced before the market opens, and closed once shareholders and regulators have said yes.', 'It starts with a letter to the board. The buyer signs a confidentiality agreement and looks at the numbers. When the price is agreed, the bank gives its opinion, both boards approve, and they sign and announce before the market opens. Then come the filings and the vote, and at the end the money.'),
      seconds: 55,
    };
  }),
];
