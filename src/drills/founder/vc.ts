/** How a venture fund thinks: the sale that pays the fund back, what the winners have to bring, the price it can pay, what is left after fees, and when to do without. */
import { sum } from '~/core/num';
import { fundResult, returnTheFund, winnersNeeded } from '~/finance/startup/fund';
import { ventureMethod } from '~/finance/startup/valuation';
import { drill, many, pct, plain, roundTo, spare, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, mx, startup, usd, whole, type Card } from './_kit';

const FITS: Card[] = [
  ['An app for paying friends, where the first one to get big wins the market', 'fund', 'Speed decides who wins, and money buys speed.'],
  ['A new battery that needs three costly years before the first sale', 'fund', 'Nobody pays in the first three years, and a bank will not lend against an idea.'],
  ['A drug that has to go through years of trials', 'fund', 'It costs a great deal before anybody can buy it, and it can be worth a lot if it works.'],
  ['Software that every hospital in the country could use', 'fund', 'The market is very large, and one more customer costs little to serve.'],
  ['Each dollar of ads brings back three within a year, in a huge market', 'fund', 'More cash clearly makes it grow faster, and there is room to grow.'],
  ['A bakery that earns well and wants to open a second shop', 'own', 'It can be a good business without ever being huge. A bank lends for a shop.'],
  ['An agency that sells the hours of its people', 'own', 'It can only grow by hiring, so it will not get big fast.'],
  ['A founder who wants to run the company for the next thirty years', 'own', 'A fund has to sell its shares within about ten years.'],
  ['Software for the 400 harbors of one coast, with $5m of sales at most', 'own', 'Even if all goes well, the company stays too small for a fund.'],
  ['An online shop that pays its owner well and grows 10% a year', 'own', 'The profit pays for the growth, and the owner keeps all of it.'],
  ['A cleaning company that needs $80,000 for two vans', 'own', 'That is a small loan, and the vans stand behind it.'],
];

export const drills: Drill[] = [
  drill('founder.vc/whole', 'Paying back the whole fund', [1, 2], (rng, level) => {
    if (level === 1) {
      const sizes = [40, 50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500], items = draw(rng, (r) => Array.from({ length: 5 }, () => ({ size: r.pick(sizes), owns: r.pick([0.08, 0.1, 0.125, 0.15, 0.16, 0.2, 0.25]) })), (xs) => xs.every((x) => whole(x.size / x.owns) && x.size / x.owns <= 4000) && new Set(xs.map((x) => Math.round(x.size / x.owns))).size === 5), rows = items.map((x) => ({ ...x, sale: returnTheFund({ size: x.size, owns: x.owns, rounds: [] }).rows[0].sale }));
      return {
        kind: 'rapid', prompt: `Five funds each own a part of one young company, and one of these companies is ${startup(rng)}. What does the company have to be sold for, so that this one sale pays back the whole fund? The fund still owns the same part on that day, and every owner simply gets a part of the price.`,
        items: rows.map((x) => ({ ask: `${/^8/.test(String(x.size)) ? 'An' : 'A'} ${usd(x.size)} fund that owns ${pct(x.owns)}`, answer: x.sale, unit: 'usdm' as const })),
        hints: ['The fund’s part of the price has to be as large as the fund.', `${pct(rows[0].owns)} of the price has to be ${usd(rows[0].size)}.`],
        solution: solution('The size of the fund, over the part that it owns.', rows.map((x) => step(`**${usd(x.size)} and ${pct(x.owns)}.**`, `${usd(x.size)} / ${pct(x.owns)} = ${usd(x.sale)}`)),
          'A fund looks at every company and asks whether this one alone could pay back everything.', 'I divide the size of the fund by the part it owns. That gives the sale they need, and it tells me whether we want the same thing. A large fund needs a very large sale, so it will push me to aim higher, and it will not care much for a small offer.'),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ size: r.pick([40, 50, 60, 80, 100, 120, 150, 200, 250, 300]), owns: r.pick([0.1, 0.125, 0.15, 0.2, 0.25]), a: r.pick([0.1, 0.15, 0.2, 0.25]), b: r.pick([0.1, 0.15, 0.2]), offer: r.step(15, 60, 5), mine: r.pick([0.2, 0.25, 0.3, 0.35, 0.4, 0.5]) }), (v) => { const end = v.owns * (1 - v.a) * (1 - v.b); return whole(end * 1000) && v.offer * end <= 0.12 * v.size && v.size / end <= 3000 && whole(v.offer * v.mine * 2, v.offer * end * 100) && end + v.a * (1 - v.b) + v.b + v.mine <= 1; }), r = returnTheFund({ size: v.size, owns: v.owns, rounds: [v.a, v.b], offer: v.offer }), end = r.rows[r.rows.length - 1].owns, sale = r.rows[r.rows.length - 1].sale, gets = r.fromOffer!;
    return {
      kind: 'number', prompt: `A ${usd(v.size)} fund owns ${pct(v.owns)} of ${startup(rng)}. Two more rounds are coming, and the fund will not put more money in. The first of them sells ${pct(v.a)} of the company and the second ${pct(v.b)}. After both rounds a buyer offers ${usd(v.offer)} for the company. The founder owns ${pct(v.mine)} by then, and every owner simply gets a part of the price. What does the fund think of the offer?`.replace(/^A \$8(?=\d*m)/, 'An $8'),
      fields: [
        blank('end', 'The fund owns, after both rounds', end, 'pct', { traps: [v.owns > v.a + v.b && trap(v.owns - v.a - v.b, 'Each round takes a part of what the fund has.'), trap(v.owns * (1 - v.a - v.b), 'The second round comes on top of the first, so multiply twice.'), trap(v.owns, 'The new rounds make everybody’s part smaller.')] }),
        blank('sale', 'Sale that pays back the whole fund', sale, 'usdm', { within: { rel: 0.01 }, traps: [trap(v.size / v.owns, 'That is with today’s part. The two rounds make it smaller.')] }),
        blank('gets', 'The fund gets from the offer', gets, 'usdm', { decimals: 2, traps: [trap(v.offer * v.owns, 'Use the part it owns after both rounds.')] }),
      ],
      hints: ['After each round, everybody who does not buy keeps the same part of what they had.', `The fund keeps ${pct(1 - v.a)} of its part in the first round, and ${pct(1 - v.b)} of that in the second.`],
      solution: solution(`It needs a sale at about ${usd(roundTo(sale, 0))}, and the offer brings it ${usd(gets)}.`, [
        step('What the fund owns after both rounds.', `${pct(v.owns)} * (1 - ${pct(v.a)}) * (1 - ${pct(v.b)}) = ${pct(end)}`), step('The sale that pays back the whole fund.', `${usd(v.size)} / ${pct(end)} = ${usd(sale)}`), step('What the fund gets from the offer.', `${pct(end)} * ${usd(v.offer)} = ${usd(gets)}`), step('What the founder gets from the same offer.', `${pct(v.mine)} * ${usd(v.offer)} = ${usd(v.mine * v.offer)}`),
      ], 'A fund needs a sale that is large next to its own size. An offer that changes a founder’s life can mean very little to the fund.', `Two more rounds take the fund from ${pct(v.owns)} to ${pct(end)}, so it needs a sale at about ${usd(roundTo(sale, 0))} to get its ${usd(v.size)} back from us alone. At ${usd(v.offer)} it gets ${usd(gets)}, and that does little for a ${usd(v.size)} fund. I would get ${usd(v.mine * v.offer)}. So before I take the money, I ask what they will say if somebody offers ${usd(v.offer)} and I want to take it.`.replace(/for a \$8(?=\d*m)/, 'for an $8')),
      seconds: 100,
    };
  }),

  drill('founder.vc/winners', 'What the winners have to bring', [2], (rng) => {
    const v = draw(rng, (r) => { const check = r.pick([2, 3, 4, 5, 6, 8]), companies = r.pick([15, 20, 25, 30]), winners = r.pick([1, 2, 3]), back = r.int(3, 9); return { check, companies, winners, back, failed: companies - winners - back, target: r.pick([2, 2.5, 3]) }; }, (v) => { const size = v.check * v.companies, need = v.target * size - v.back * v.check; return size >= 40 && size <= 200 && v.failed >= 0.45 * v.companies && whole(v.target * size, (need / v.winners) * 2) && need / v.winners / v.check <= 80; });
    const size = v.check * v.companies, w = winnersNeeded({ size, target: v.target, check: v.check, others: [{ companies: v.failed, multiple: 0 }, { companies: v.back, multiple: 1 }], winners: v.winners }), put = [v.failed, v.back, v.winners].map((c) => c * v.check), an = /^\$8/.test(usd(size)) ? 'An' : 'A';
    return {
      kind: 'grid', prompt: `${an} ${usd(size)} fund puts ${usd(v.check)} into each of ${v.companies} young companies. Leave out its fees. In the end ${v.failed} of them fail and return nothing, ${v.back} give back what was put in, and ${many(v.winners, 'company', 'companies')} did very well. The fund wants to bring back ${mx(v.target)} its size. What do the winners have to bring?`.replace('1 company did very well', '1 did very well').replace(/(\d) companies did very well/, '$1 did very well'),
      head: ['$ in millions', 'Put in', 'Came back'],
      rows: [
        { label: `${v.failed} failed`, cells: [ask(put[0], 'usdm'), { given: 0, unit: 'usdm', decimals: 0 }] },
        { label: `${v.back} gave the money back`, cells: [ask(put[1], 'usdm'), ask(w.fromOthers, 'usdm', { traps: [trap(size, 'Only these companies give their money back.')] })] },
        { label: `${v.winners} did very well`, cells: [ask(put[2], 'usdm'), ask(w.fromWinners, 'usdm', { traps: [trap(v.target * size, 'Some of that comes from the companies that gave the money back.'), trap(v.target * put[2], `The whole fund has to come back ${mx(v.target)}, and most of the others bring nothing.`), v.winners > 1 && trap(w.each, `That is for each of the ${v.winners}. Fill in what they bring together.`)] })] },
        { label: 'Together', total: true, cells: [{ given: size, unit: 'usdm', decimals: 0 }, ask(w.fromOthers + w.fromWinners, 'usdm', { traps: [trap(size, `The fund wants ${mx(v.target)} that.`)] })] },
      ],
      hints: [`Start at the bottom. The fund wants ${mx(v.target)} its ${usd(size)}.`, `The ${v.back} that gave the money back bring ${v.back} times ${usd(v.check)}. The winners have to bring the rest.`],
      solution: solution(`${usd(w.fromWinners)}${v.winners > 1 ? `, or ${usd(w.each)} each` : ''}. That is ${mx(w.multiple)} what was put into ${v.winners > 1 ? 'each of them' : 'it'}.`, [
        step('What the fund wants back.', `${mx(v.target)} * ${usd(size)} = ${usd(v.target * size)}`), step('What the companies in the middle give back.', `${v.back} * ${usd(v.check)} = ${usd(w.fromOthers)}`), step('What is left for the winners.', `${usd(v.target * size)} - ${usd(w.fromOthers)} = ${usd(w.fromWinners)}`), ...(v.winners > 1 ? [step('For each of them.', `${usd(w.fromWinners)} / ${v.winners} = ${usd(w.each)}`)] : []), step('As a multiple of what was put in.', `${usd(w.each)} / ${usd(v.check)} = ${mx(w.multiple)}`),
      ], 'A few companies pay for all the others. So a fund asks whether you could become very large, and passes on a business that will do nicely.', `The fund wants ${usd(v.target * size)} back. ${v.failed} companies bring nothing and ${v.back} bring ${usd(w.fromOthers)}, so ${v.winners > 1 ? `the ${v.winners} winners have` : 'the one winner has'} to bring ${usd(w.fromWinners)}. That is ${mx(w.multiple)} what went into ${v.winners > 1 ? 'each' : 'it'}. So when I pitch to a fund, I do not talk about how safe we are. I show how large this could get.`),
      seconds: 110,
    };
  }),

  drill('founder.vc/price', 'What can they pay today?', [2, 3], (rng, level) => {
    const v = draw(rng, (r) => ({ amount: r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15]), multiple: r.pick([5, 8, 10, 12, 15, 20]), exit: r.pick([100, 150, 200, 250, 300, 400, 500, 600, 750, 800, 1000]), dilution: level === 2 ? 0 : r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), years: r.int(5, 9) }), (v) => { const end = (v.amount * v.multiple) / v.exit, now = end / (1 - v.dilution), post = v.amount / now; return end >= 0.05 && now >= 0.08 && now <= 0.35 && whole(end * 1000, post * 2) && post - v.amount >= 5; }), r = ventureMethod(v), later = v.dilution > 0;
    return {
      kind: 'number', prompt: `An investor puts ${usd(v.amount)} into ${startup(rng)} and wants ${plain(v.multiple, 0)} times the money back in ${v.years} years. The company could then be sold for ${usd(v.exit)}, and every owner would simply get a part of the price. ${later ? `Later rounds will take ${pct(v.dilution)} off everybody’s part before that.` : 'There will be no more rounds until then.'} What can this investor pay today?${later ? ' You may need a calculator.' : ''}`,
      fields: [
        blank('end', 'Has to own on the day of the sale', r.atEnd, 'pct', { traps: [trap(v.amount / v.exit, `That only gets the ${usd(v.amount)} back. It has to be ${plain(v.multiple, 0)} times that.`)] }),
        ...(later ? [blank('now', 'Has to own today', r.now, 'pct', { traps: [trap(r.atEnd, 'Later rounds make this part smaller, so it has to be larger today.'), trap(r.atEnd + v.dilution, 'The rounds take a part of what they have. Divide.'), trap(r.atEnd * (1 + v.dilution), `${pct(v.dilution)} off that is less than ${pct(r.atEnd)}. Divide by ${pct(1 - v.dilution)}.`)] })] : []),
        blank('pre', 'Value today, before the money', r.pre, 'usdm', { traps: [trap(r.post, 'That is after the money. Take the investor’s cash off.'), later && trap(v.amount / r.atEnd - v.amount, 'That leaves out the later rounds.'), spare(v.exit / v.multiple, `The ${usd(v.exit)} over ${plain(v.multiple, 0)} is after the money${later ? ', and it leaves out the later rounds' : ''}.`)] }),
      ],
      hints: [`Work backwards from the sale. The investor needs ${plain(v.multiple, 0)} times ${usd(v.amount)} on that day.`, later ? `After the later rounds only ${pct(1 - v.dilution)} of today’s part is left.` : `If ${usd(v.amount)} buys that part of the company, what is all of it worth?`],
      solution: solution(`${usd(r.pre)} before the money.`, [
        step('What the investor needs back.', `${usd(v.amount)} * ${plain(v.multiple, 0)} = ${usd(r.back)}`), step('What part of the sale that is.', `${usd(r.back)} / ${usd(v.exit)} = ${pct(r.atEnd)}`), ...(later ? [step('What part they need today, because later rounds will shrink it.', `${pct(r.atEnd)} / (1 - ${pct(v.dilution)}) = ${pct(r.now)}`)] : []), step(`What the company is worth if ${usd(v.amount)} buys that.`, `${usd(v.amount)} / ${pct(r.now, 2)} = ${usd(r.post)}`), step('Take the new money off.', `${usd(r.post)} - ${usd(v.amount)} = ${usd(r.pre)}`), step('The years do not change the price. They show how much the investor wants to earn each year.', `${plain(v.multiple, 0)}^(1 / ${v.years}) - 1 = ${pct(r.yearly)}`),
      ], 'A venture investor works backwards from a sale: what they need, what part that is, and what part they need today.', `They need ${usd(r.back)} back, which is ${pct(r.atEnd)} of a ${usd(v.exit)} sale. ${later ? `Later rounds take ${pct(v.dilution)} off, so they need ${pct(r.now)} today.` : 'With no rounds in between, that is also what they need today.'} If ${usd(v.amount)} buys that, the company is worth ${usd(r.post)} after the money and ${usd(r.pre)} before it. Nothing in that depends on what we earn now. If I want a better price, I argue about the ${usd(v.exit)}${later ? ', or about how much more money we will need' : ''}.`.replace(/of a \$8(?=\d*m)/, 'of an $8')),
      seconds: later ? 120 : 80,
    };
  }),

  drill('founder.vc/fees', 'What is left after the managers', [2], (rng) => {
    const v = draw(rng, (r) => ({ size: r.pick([50, 60, 80, 100, 120, 150, 200, 250, 300]), fee: r.pick([0.015, 0.02, 0.025]), carry: r.pick([0.2, 0.2, 0.25]), good: r.pick([2, 2.5, 3, 3.5, 4]), bad: r.pick([0.5, 0.6, 0.7, 0.8, 0.9]) }), (v) => whole(v.size * v.good, v.size * v.bad, v.size * v.fee * 100, (v.good - 1) * v.size * v.carry * 2)), proceeds = [v.good * v.size, v.bad * v.size], fees = v.size * v.fee * 10, r = proceeds.map((p) => fundResult({ size: v.size, fees, proceeds: p, carry: v.carry })), an = /^\$8/.test(usd(v.size)) ? 'An' : 'A';
    return {
      kind: 'grid', prompt: `${an} ${usd(v.size)} fund runs for ten years. Each year its managers take a fee of ${pct(v.fee)} of the ${usd(v.size)}, and the rest is invested. At the end they also get ${pct(v.carry)} of the profit, if there is one. The profit is what comes back, less the ${usd(v.size)} that the investors paid in. What if ${usd(proceeds[0])} comes back? And if it is only ${usd(proceeds[1])}?`,
      head: ['$ in millions', `${usd(proceeds[0])} back`, `${usd(proceeds[1])} back`],
      rows: [
        { label: 'Fees over ten years', cells: r.map((x, i) => ask(fees, 'usdm', { traps: [trap(fees / 10, 'That is one year.'), i === 1 && trap(0, 'The fee is paid every year, whatever happens.')], decimals: x.invested % 1 ? 2 : undefined })) },
        { label: 'Managers’ part of the profit', cells: [ask(r[0].carry, 'usdm', { traps: [trap(v.carry * proceeds[0], `They get ${pct(v.carry)} of the profit only.`), trap(v.carry * (proceeds[0] - r[0].invested), `The investors have to get all of their ${usd(v.size)} back first, fees included.`)] }), ask(r[1].carry, 'usdm', { traps: [trap(v.carry * proceeds[1], 'There is no profit, so there is nothing to share.')] })] },
        { label: 'Goes to the investors', cells: r.map((x, i) => ask(x.toInvestors, 'usdm', { traps: [i === 0 && trap(proceeds[0], 'The managers take their part of the profit first.'), trap(proceeds[i] - x.carry - fees, 'The fees were paid along the way. They are not taken off again.')] })) },
        { label: 'Times what they paid in', cells: r.map((x) => ask(x.net, 'x', { decimals: 2, traps: [trap(x.toInvestors / x.invested, `The investors paid in ${usd(v.size)}, fees included.`)] })) },
      ],
      hints: [`Ten years at ${pct(v.fee)} of ${usd(v.size)} is paid whatever happens.`, `The managers share only in what is above ${usd(v.size)}.`],
      solution: solution(`The investors get ${mx(r[0].net)} their money in the first case and ${mx(r[1].net)} in the second. The managers get ${usd(fees + r[0].carry)} and ${usd(fees + r[1].carry)}.`, [
        step('The fees, in both cases.', `10 * ${pct(v.fee)} * ${usd(v.size)} = ${usd(fees)}`), step('The managers’ part of the profit.', `${pct(v.carry)} * (${usd(proceeds[0])} - ${usd(v.size)}) = ${usd(r[0].carry)}`), step('What goes to the investors.', `${usd(proceeds[0])} - ${usd(r[0].carry)} = ${usd(r[0].toInvestors)}`), step('Next to what they paid in.', `${usd(r[0].toInvestors)} / ${usd(v.size)} = ${mx(r[0].net)}`), step(`If only ${usd(proceeds[1])} comes back, there is no profit to share. The investors get all of it.`, `${usd(proceeds[1])} / ${usd(v.size)} = ${mx(r[1].net)}`),
      ], 'Managers earn a fee every year and a part of the profit, called [[carried interest]]. The fee comes whatever happens, and it leaves less to invest.', `The managers take ${pct(v.fee)} a year, so ${usd(fees)} over ten years, and only ${usd(r[0].invested)} gets invested. If ${usd(proceeds[0])} comes back, they also get ${pct(v.carry)} of the profit, which is ${usd(r[0].carry)}. The investors are left with ${mx(r[0].net)} their money. If only ${usd(proceeds[1])} comes back, there is no profit to share, and the managers still had their ${usd(fees)}. The larger the fund, the larger the fee, so I would ask how a fund’s managers earn most of their money.`),
      seconds: 130,
    };
  }),

  drill('founder.vc/alone', 'All of a small one, or a part of a big one', [2], (rng) => {
    const v = draw(rng, (r) => ({ rounds: [r.pick([0.15, 0.2, 0.25]), r.pick([0.15, 0.2, 0.25]), r.pick([0.1, 0.15, 0.2])], start: r.pick([0.4, 0.5, 0.6, 1]), alone: r.pick([5, 6, 8, 10, 12, 15, 20]) }), (v) => whole(v.start * v.rounds.reduce((a, x) => a * (1 - x), 1) * 1000)), keep = v.rounds.reduce((a, x) => a * (1 - x), 1), end = v.start * keep, mine = v.start * v.alone, need = mine / end, own = returnTheFund({ size: mine, owns: v.start, rounds: v.rounds }).rows, last = own[own.length - 1];
    return {
      kind: 'number', prompt: `You own ${v.start === 1 ? 'all' : pct(v.start)} of ${startup(rng)}. Without any investors it could be sold for ${usd(v.alone)} one day. With venture money it would go through three rounds, which sell ${pct(v.rounds[0])}, ${pct(v.rounds[1])} and ${pct(v.rounds[2])} of the company. In a sale every owner simply gets a part of the price. How large does the sale have to be, so that you end up with the same money?`,
      fields: [
        blank('mine', 'You get without investors', mine, 'usdm'), blank('end', 'You own after the three rounds', last.owns, 'pct', { traps: [v.start > sum(v.rounds) && v.start !== 1 && trap(v.start - sum(v.rounds), 'Each round takes a part of what you have left. Multiply.'), trap(v.start * (1 - sum(v.rounds)), 'Each round takes a part of what is left after the one before. Multiply three times.')] }),
        blank('sale', 'Sale that pays you the same', last.sale, 'usdm', { within: { rel: 0.01 }, traps: [trap(mine * (1 + sum(v.rounds)), 'Divide what you want by the part that you will own.'), v.start !== 1 && trap(v.alone / end, `You do not get all of the ${usd(v.alone)} today either.`)] }),
      ],
      hints: ['After each round you keep the same part of what you had before it.', `You keep ${pct(1 - v.rounds[0])}, then ${pct(1 - v.rounds[1])} of that, and then ${pct(1 - v.rounds[2])} of that.`],
      solution: solution(`About ${usd(last.sale)}, which is ${mx(need / v.alone)} as large.`, [
        step('What you get without investors.', `${pct(v.start)} * ${usd(v.alone)} = ${usd(mine)}`), step('What you own after three rounds.', `${pct(v.start)} * (1 - ${pct(v.rounds[0])}) * (1 - ${pct(v.rounds[1])}) * (1 - ${pct(v.rounds[2])}) = ${pct(last.owns)}`), step('The sale that pays you the same.', `${usd(mine)} / ${pct(last.owns)} = ${usd(last.sale)}`),
      ], `Venture money has to make the company larger by more than it takes from you. These three rounds leave you ${pct(keep)} of what you had, so the sale has to be ${mx(1 / keep)} as large just to come out even.`, `Without investors I would get ${usd(mine)}. After three rounds I own ${pct(last.owns)}, so the company has to be sold for about ${usd(last.sale)} before I do any better. And the investors are usually paid first. If the three rounds brought in more than that, a sale at that price would leave me nothing, so in real life it often has to be a lot more. I would take the money if speed decides who wins the market, or if there are expensive years before anybody pays. Otherwise I would grow out of what customers pay.`),
      seconds: 90,
    };
  }),

  drill('founder.vc/fits', 'Venture money, or not?', [1], (rng) => {
    const cards = deal(rng, FITS, { fund: 3, own: 3 });
    return {
      kind: 'sort', prompt: `The founders of ${startup(rng)} compare notes with friends who have a business of their own. A venture fund needs a few of its companies to become very large, and has to sell its shares within about ten years. Which of these businesses fit a fund, and which are better off with other money?`,
      bins: [{ id: 'fund', label: 'Fits a fund' }, { id: 'own', label: 'Better with other money' }], cards,
      hints: ['Ask whether it could become very large, and whether money would get it there faster.', 'A good business that will stay small is not a bad business. It is just not one for a fund.'],
      solution: solution('A fund fits a company that could become very large, if money gets it there faster.', cardSteps(cards), 'Venture money is for companies that can become huge and cannot wait. Everybody else has other choices: customers who pay early, a loan, or growing out of the profit.', 'I ask two things. Could this be very large, and does money decide how fast it gets there? If both are true, a fund makes sense. If the business can be good without being huge, I would grow out of what customers pay, or borrow, and keep the company.'),
      seconds: 50,
    };
  }),
];
