/** Whether one more customer, or one more order, makes or loses money: what a customer is worth and costs, an order of an online shop, groups by the month they joined, what old customers pay a year later, a ratio that looks too good, and what a marketplace keeps. */
import { cohortTable, costToWin, customerValue, marketplace, orderProfit, retention } from '~/finance/startup/unit';
import { drill, options, pct, plain, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { app, ask, blank, cardSteps, deal, dollars, draw, mx, startup, usd, whole, type Card } from './_kit';

/** "25", "12.5" */
const n = (x: number): string => plain(roundTo(x, 2), 2, true);
/** The part of the customers that leaves in a month. One over each of these is a number of months that a person can work with. */
const LEAVES = [0.02, 0.025, 0.04, 0.05, 0.08, 0.1, 0.125];

const COSTS: Card[] = [
  ['Ads on a search site', 'win', 'They are there to find new customers.'],
  ['The salary of the person who calls possible customers', 'win', 'People who sell belong here. Leaving them out is the most common way to make this number look small.'],
  ['A commission for each new contract', 'win', 'It is paid because somebody new signed.'],
  ['A booth at a trade show', 'win', 'It is paid to meet people who are not customers yet.'],
  [(r) => `${dollars(r.step(10, 50, 5))} for every friend that a customer brings`, 'win', 'It is paid only when somebody new comes.'],
  ['An agency that writes the ads', 'win', 'It is a part of what the ads cost.'],
  ['The program in which the sales team keeps its list of possible customers', 'win', 'It is there for the people who sell.'],
  [(r) => `Letters to ${r.pick(['two', 'five', 'ten'])} thousand businesses that have never bought anything`, 'win', 'Most of them never answer. The few who sign up have to carry the cost of all the letters.'],
  ['The card fee on every monthly payment', 'serve', 'It comes back with every payment.'],
  ['Servers, billed by the number of customers who use them', 'serve', 'One more customer makes this bill bigger every month.'],
  ['The people who help customers with their questions', 'serve', 'More customers ask more questions, every month.'],
  ['Text messages that the app sends for its customers', 'serve', 'Each customer causes some of them every month.'],
  ['Maps inside the app, billed for each customer', 'serve', 'The supplier charges for every customer, month after month.'],
  ['Storage for the files that customers upload', 'serve', 'It grows with every customer.'],
  [(r) => `A license that costs ${dollars(r.step(1, 6, 0.5))} a month for each customer`, 'serve', 'It is paid for as long as the customer stays.'],
  ['The rent of the office', 'none', 'It is the same with one customer more or less. All of them together have to cover it.'],
  ['The engineers who build the next version', 'none', 'One more customer does not change what they are paid.'],
  ['The accountant who files the tax return', 'none', 'That is paid once a year, whether customers come or go.'],
  ['The insurance on the office', 'none', 'It does not depend on how many customers there are.'],
  ['The lawyer who set up the company', 'none', 'That was paid once, before there was any customer.'],
  ['The yearly audit of the books', 'none', 'It is the same bill with a hundred customers or a hundred and one.'],
];

/** What a small online shop could sell, and for how much. */
const GOODS = [{ one: 'shirt', many: 'shirts', from: 40, to: 80 }, { one: 'backpack', many: 'backpacks', from: 60, to: 120 }, { one: 'lamp', many: 'lamps', from: 60, to: 140 }, { one: 'rain jacket', many: 'rain jackets', from: 70, to: 140 }, { one: 'blanket', many: 'blankets', from: 50, to: 100 }, { one: 'set of mugs', many: 'sets of mugs', from: 40, to: 70 }, { one: 'cooking pan', many: 'cooking pans', from: 50, to: 110 }];
const MARKETS = ['used bikes', 'handmade furniture', 'music lessons', 'rented cameras', 'dog sitters', 'secondhand textbooks', 'garden tools', 'craft classes', 'parking spots', 'vintage lamps'];
/** The part that leaves in a month, and the months it takes to earn the cost back. Together they give a worth over cost of 4x to 8x in the first list, and of 0.8x to 2.5x in the second. */
const SHOWN: [number, number][] = [[0.01, 20], [0.01, 25], [0.02, 8], [0.02, 10], [0.02, 12.5], [0.025, 5], [0.025, 8], [0.025, 10], [0.04, 4], [0.04, 5]];
const REAL: [number, number][] = [[0.04, 10], [0.04, 12.5], [0.04, 20], [0.05, 8], [0.05, 10], [0.05, 12.5], [0.05, 16], [0.08, 5], [0.08, 10], [0.1, 5], [0.1, 8], [0.1, 12.5]];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August'];

export const drills: Drill[] = [
  drill('founder.unit/worth', 'Is one more customer worth it?', [1, 2, 3], (rng, level) => {
    const what = app(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ pays: r.step(20, 150, 5), serve: r.step(3, 45, 1), leaves: r.pick(LEAVES) }), (v) => { const keep = v.pays - v.serve; return v.serve >= 0.12 * v.pays && v.serve <= 0.4 * v.pays && keep % 5 === 0 && whole(keep / v.leaves / 10) && keep / v.leaves <= 4000; });
      const c = customerValue({ ...v, cost: v.pays });
      return {
        kind: 'number', prompt: `You run ${what}. A customer pays ${dollars(v.pays)} a month and costs ${dollars(v.serve)} a month to serve. ${pct(v.leaves)} of the customers leave every month. What is one customer worth over the time they stay?`,
        fields: [
          blank('keep', 'You keep, each month', c.keep, 'usd', { traps: [trap(v.pays, `It costs ${dollars(v.serve)} a month to serve them, and that comes off.`), trap(v.pays + v.serve, 'The cost of serving them comes off.')] }),
          blank('stay', 'Months they stay, on average', c.stay, 'num', { traps: [trap(v.leaves * 100, 'That is the part that leaves. Divide one by it.'), trap(c.stay / 12, 'That is in years. The question asks for months.')] }),
          blank('worth', 'One customer is worth', c.simple, 'usd', { traps: [trap(v.pays / v.leaves, `That counts everything they pay. The ${dollars(v.serve)} it costs to serve them never reaches you.`), trap(c.keep * 12, `That is one year. The average customer stays ${n(c.stay)} months.`)] }),
        ],
        hints: ['Start with what you keep of each payment.', `If ${pct(v.leaves)} leave every month, the average customer stays one over ${pct(v.leaves)}, counted in months.`],
        solution: solution(`About ${dollars(c.simple)}.`, [step('What you keep of each payment.', `${dollars(v.pays)} - ${dollars(v.serve)} = ${dollars(c.keep)}`), step('One over the part that leaves every month is the average stay, in months.', `1 / ${pct(v.leaves)} = ${n(c.stay)}`), step('Multiply the two.', `${dollars(c.keep)} * ${n(c.stay)} = ${dollars(c.simple)}`)],
          'A customer is worth what you keep each month, divided by the part that leaves every month. This is called [[LTV]], for lifetime value.', `I keep ${dollars(c.keep)} a month. If ${pct(v.leaves)} leave every month, the average customer stays ${n(c.stay)} months, so one is worth about ${dollars(c.simple)}. The number I would check first is the ${pct(v.leaves)}, because it decides how long they stay.`),
        seconds: 50,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ pays: r.step(20, 200, 5), serve: r.step(4, 60, 1), leaves: r.pick(LEAVES), cost: r.step(40, 900, 10) }), (v) => { const keep = v.pays - v.serve, worth = keep / v.leaves, ratio = worth / v.cost; return v.serve >= 0.12 * v.pays && v.serve <= 0.45 * v.pays && whole(worth / 10, ratio * 10, (v.cost / keep) * 2) && ratio >= 1.5 && ratio <= 6 && worth <= 5000; });
      const c = customerValue(v), good = c.ratio >= 3;
      return {
        kind: 'number', prompt: `A friend runs ${what}. A customer pays ${dollars(v.pays)} a month and costs ${dollars(v.serve)} a month to serve. ${pct(v.leaves)} of the customers leave every month, and it costs ${dollars(v.cost)} to win a new one. Is that a good business?`,
        fields: [
          blank('worth', 'One customer is worth', c.simple, 'usd', { traps: [trap(v.pays / v.leaves, `That counts everything they pay. The ${dollars(v.serve)} it costs to serve them never reaches the company.`), trap(c.keep * 12, `That is one year. The average customer stays ${n(c.stay)} months.`), trap(c.simple - v.cost, 'That is what is left after winning them. First work out what they are worth.')] }),
          blank('ratio', 'Worth over cost', c.ratio, 'x', { traps: [trap(v.pays / v.leaves / v.cost, 'That uses what they pay. Use what the company keeps.'), trap(v.cost / c.simple, 'That is the cost over the worth. Turn it around.'), trap((c.simple - v.cost) / v.cost, 'Do not take the cost off first. Divide the worth by the cost.')] }),
          blank('back', 'Months until the cost is earned back', c.payback, 'num', { traps: [trap(v.cost / v.pays, `The company keeps only ${dollars(c.keep)} of each payment.`), trap(c.stay, 'That is how long the average customer stays.')] }),
        ],
        hints: ['Take off what it costs to serve them, before anything else.', `The company keeps ${dollars(c.keep)} a month. Divide that by ${pct(v.leaves)} for the worth, and divide ${dollars(v.cost)} by it for the months.`],
        solution: solution(`${good ? 'Yes, on these numbers' : 'It makes money, and less than many investors want to see'}. A customer is worth ${mx(c.ratio)} what it costs to win one.`, [
          step('What the company keeps of each payment.', `${dollars(v.pays)} - ${dollars(v.serve)} = ${dollars(c.keep)}`), step('Divide by the part that leaves every month.', `${dollars(c.keep)} / ${pct(v.leaves)} = ${dollars(c.simple)}`), step('Compare it with the cost. Many investors want to see at least three times.', `${dollars(c.simple)} / ${dollars(v.cost)} = ${mx(c.ratio)}`), step('How long it takes to earn the cost back.', `${dollars(v.cost)} / ${dollars(c.keep)} = ${n(c.payback)}`),
        ], 'Compare what a customer is worth with what it costs to win one, and look at how many months it takes to earn that back. The two are called [[LTV]] and [[CAC]].', `${good ? 'Yes, on these numbers.' : 'It makes money, but I would want to see more.'} The company keeps ${dollars(c.keep)} a month, and the average customer stays ${n(c.stay)} months, so one is worth ${dollars(c.simple)}. That is ${mx(c.ratio)} the ${dollars(v.cost)} it costs to win one, and many investors want at least three. The cost is back after ${n(c.payback)} months. Until then every new customer uses cash.`),
        seconds: 75,
      };
    }
    const v = draw(rng, (r) => ({ pays: r.step(20, 200, 5), serve: r.step(4, 60, 1), leaves: r.pick([0.01, 0.02, 0.025, 0.03, 0.04, 0.05]), cost: r.step(40, 900, 10) }), (v) => { const keep = v.pays - v.serve, worth = keep / v.leaves, ratio = worth / v.cost; return v.serve >= 0.12 * v.pays && v.serve <= 0.45 * v.pays && whole(worth / 30, ratio * 10, (keep / (3 * v.cost)) * 200) && ratio >= 3.6 && ratio <= 8 && worth <= 6000; });
    const c = customerValue(v), most = c.simple / 3, limit = c.keep / (3 * v.cost);
    return {
      kind: 'number', prompt: `You run ${what}. A customer pays ${dollars(v.pays)} a month, costs ${dollars(v.serve)} a month to serve, and cost ${dollars(v.cost)} to win. ${pct(v.leaves)} of the customers leave every month. An investor wants a customer to be worth at least three times what it costs to win one. How much room do you have? For the last two, change that one number and keep the others as they are.`,
      fields: [
        blank('ratio', 'Worth over cost today', c.ratio, 'x', { traps: [trap(v.pays / v.leaves / v.cost, 'That uses what they pay. Use what you keep.')] }),
        blank('most', 'Most you could pay to win a customer', most, 'usd', { traps: [trap(c.simple, 'At that price a customer is worth only what they cost. The investor wants three times as much.'), trap(v.cost * 3, 'That is three times today’s cost. Start from what a customer is worth, and divide it by three.')] }),
        blank('leave', 'Most that could leave each month', limit, 'pct', { traps: [trap(c.keep / v.cost, 'Then a customer is worth only what it costs to win one. The investor wants three times as much.'), trap(v.leaves * 3, 'Start from what a customer has to be worth: three times the cost.')] }),
      ],
      hints: ['A customer is worth what you keep each month, divided by the part that leaves every month. Keep that as a formula and change one number in it.', `You keep ${dollars(c.keep)} a month. At today’s cost, a customer has to be worth ${dollars(3 * v.cost)}. Which part may leave, so that ${dollars(c.keep)} divided by it gives that?`],
      solution: solution(`You are at ${mx(c.ratio)}. You could pay up to ${dollars(most)} for a customer, or lose up to ${pct(limit)} of them a month.`, [
        step('What a customer is worth today.', `(${dollars(v.pays)} - ${dollars(v.serve)}) / ${pct(v.leaves)} = ${dollars(c.simple)}`), step('Over what it costs to win one.', `${dollars(c.simple)} / ${dollars(v.cost)} = ${mx(c.ratio)}`), step('The most you could pay is a third of what a customer is worth.', `${dollars(c.simple)} / 3 = ${dollars(most)}`), step('At today’s cost, a customer has to be worth three times that.', `3 * ${dollars(v.cost)} = ${dollars(3 * v.cost)}`), step('So this is the most that could leave each month.', `${dollars(c.keep)} / ${dollars(3 * v.cost)} = ${pct(limit)}`),
      ], 'To see how safe a ratio is, ask how far each number behind it could move before the answer changes.', `A customer is worth ${dollars(c.simple)}, which is ${mx(c.ratio)} what I pay for one. To stay at three times, I could pay up to ${dollars(most)}, or let ${pct(limit)} leave each month where ${pct(v.leaves)} leave today. The second one worries me more. New customers who come from ads often leave sooner than the first ones did.`),
      seconds: 120,
    };
  }),

  drill('founder.unit/where', 'Winning a customer, or serving one?', [1, 2], (rng, level) => {
    const name = startup(rng), cards = deal(rng, COSTS, level === 1 ? { win: 3, serve: 3 } : { win: 3, serve: 2, none: 3 });
    return {
      kind: 'sort', prompt: level === 1 ? `${name} sells an app by the month. You want to know what it costs to win a customer, and what it costs to serve one. Where does each of these costs belong?` : `The founder of ${name}, which sells an app by the month, shows you a list of costs. Which ones go into the cost of winning a customer, which into the cost of serving one, and which into neither?`,
      bins: [{ id: 'win', label: 'Winning one' }, { id: 'serve', label: 'Serving one' }, ...(level === 1 ? [] : [{ id: 'none', label: 'Neither' }])], cards,
      hints: ['One of the two is paid before somebody is a customer. The other comes back every month for as long as they stay.', level === 1 ? 'Ask of each cost: if you stopped looking for new customers, would it still be there?' : 'Ask what the money is for. If it does not bring in new customers and does not grow with the ones you have, it belongs to neither.'],
      solution: solution(`Winning a customer is paid for once, at the start. Serving one is paid for every month.${level === 1 ? '' : ' The rest is there with or without one more customer.'}`, cardSteps(cards), level === 1 ? 'Everything spent on finding and signing new customers counts as the cost of winning them, the salaries of the people who sell included.' : 'Rent, engineers and other costs that do not bring in customers and do not grow with them are left out of both. All customers together still have to cover them.',
        `The cost of winning a customer is everything spent on finding and signing new ones, divided by how many came. That includes the people who sell. The cost of serving one comes back each month, such as card fees, servers and support. ${level === 1 ? 'If somebody shows me a low cost of winning customers, I ask first whether the sales team is in it.' : 'Rent and engineers belong to neither, but the company still has to pay them out of what its customers leave.'}`),
      seconds: level === 1 ? 45 : 60,
    };
  }),

  drill('founder.unit/order', 'One order of an online shop', [1, 2, 3], (rng, level) => {
    const g = rng.pick(GOODS);
    if (level === 1) {
      const v = draw(rng, (r) => ({ price: r.step(g.from, g.to, 5), making: r.step(8, 60, 1), shipping: r.step(4, 14, 1), card: r.step(1, 4, 1), returns: r.step(2, 9, 1), ads: r.step(8, 60, 1), fixed: r.step(4000, 40_000, 1000) }), (v) => { const before = v.price - v.making - v.shipping - v.card - v.returns, left = before - v.ads; return v.making >= 0.2 * v.price && v.making <= 0.4 * v.price && v.card === Math.max(1, Math.round(v.price * 0.03)) && left >= 4 && left <= 0.25 * v.price && v.ads >= 0.15 * v.price && whole(v.fixed / left) && v.fixed / left >= 300 && v.fixed / left <= 4000; });
      const o = orderProfit({ price: v.price, making: v.making, shipping: v.shipping, cardFee: v.card, returns: v.returns, ads: v.ads, fixed: v.fixed }), quick = v.price - v.making;
      return {
        kind: 'grid', unit: 'usd', prompt: `A small online shop sells ${g.many} for ${dollars(v.price)}. It has written down what one order costs, on average. What is left of each order, and how many orders a month does it take to cover ${dollars(v.fixed)} of salaries, rent and software?`,
        head: ['', 'One order'],
        rows: [
          { label: 'Price', cells: [v.price] }, { label: 'Making it', cells: [-v.making] }, { label: 'Shipping', cells: [-v.shipping] }, { label: 'Card fee', cells: [-v.card] }, { label: 'Returns, on average', cells: [-v.returns] },
          { label: 'Left before ads', total: true, cells: [ask(o.beforeAds, 'usd', { traps: [trap(quick, 'Shipping, the card fee and returns come off as well.'), trap(o.left, 'That has the ads in it already.')] })] },
          { label: 'Ads to win the order', cells: [-v.ads] },
          { label: 'Left', total: true, cells: [ask(o.left, 'usd', { traps: [trap(quick - v.ads, 'Shipping, the card fee and returns come off as well.'), trap(o.beforeAds + v.ads, 'The ads come off.')] })] },
          { label: 'Orders a month to break even', cells: [ask(o.orders!, 'num', { decimals: 0, traps: [trap(v.fixed / v.price, 'Only what is left of an order can pay for salaries. The rest is spent on the order itself.'), trap(v.fixed / o.beforeAds, 'Each of these orders needs ads, so use what is left after them.')] })] },
        ],
        hints: ['Take off everything that comes with one more order, one line at a time.', `Before ads, ${dollars(o.beforeAds)} is left. Take off the ads, and divide ${dollars(v.fixed)} by the rest.`],
        solution: solution(`Each order leaves ${dollars(o.left)}, so it takes ${plain(o.orders!, 0)} orders a month.`, [
          step('Take off everything that comes with one more order.', `${dollars(v.price)} - ${dollars(v.making)} - ${dollars(v.shipping)} - ${dollars(v.card)} - ${dollars(v.returns)} = ${dollars(o.beforeAds)}`), step('Then the ads it took to get the order.', `${dollars(o.beforeAds)} - ${dollars(v.ads)} = ${dollars(o.left)}`), step('Divide what has to be paid every month by what each order leaves.', `${dollars(v.fixed)} / ${dollars(o.left)} = ${plain(o.orders!, 0)}`),
        ], 'What one more sale leaves, after all the costs that come with it, is called the [[contribution margin]]. Salaries and rent have to be paid out of it.', `Less than it looks. The price less the cost of making it is ${dollars(quick)}. Shipping, the card fee, returns and ads take ${dollars(quick - o.left)} of that, so ${dollars(o.left)} is left. To cover ${dollars(v.fixed)} a month I have to sell ${plain(o.orders!, 0)} ${g.many}.`),
        seconds: 75,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ price: r.step(g.from, g.to, 5), off: r.pick([0.1, 0.2, 0.25, 0.3]), making: r.step(8, 60, 1), shipping: r.step(4, 14, 1), returns: r.step(2, 9, 1), ads: r.step(8, 60, 1) }), (v) => { const at = (p: number) => p * 0.97 - v.making - v.shipping - v.returns - v.ads; return v.making >= 0.18 * v.price && v.making <= 0.4 * v.price && whole(v.price * (1 - v.off) * 0.03 * 20, v.price * 0.03 * 20) && at(v.price) >= 3 && at(v.price) <= 0.3 * v.price && Math.abs(at(v.price * (1 - v.off))) >= 1 && v.ads >= 0.15 * v.price; });
      const base = { price: v.price, making: v.making, shipping: v.shipping, cardFee: { rate: 0.03, fixed: 0 }, returns: v.returns, ads: v.ads }, a = orderProfit(base), b = orderProfit({ ...base, discount: v.off }), fee = [a.pays * 0.03, b.pays * 0.03], loses = b.left < 0, cut = v.price - b.pays;
      return {
        kind: 'grid', unit: 'usd', prompt: `A small online shop sells ${g.many} for ${dollars(v.price)} and thinks about a sale with ${pct(v.off)} off. The card fee is 3% of what the customer pays. All of the other costs stay as they are. What does one order leave, with and without the sale? Write what comes off as a negative number.`,
        head: ['', 'Full price', `${pct(v.off)} off`],
        rows: [
          { label: 'Customer pays', cells: [v.price, ask(b.pays, 'usd', { traps: [trap(cut, 'That is the discount. What does the customer still pay?')] })] }, { label: 'Making it', cells: [-v.making, -v.making] }, { label: 'Shipping', cells: [-v.shipping, -v.shipping] },
          { label: 'Card fee, 3%', cells: [ask(-fee[0], 'usd', { traps: [trap(fee[0], 'It comes off, so it is a negative number.')] }), ask(-fee[1], 'usd', { traps: [trap(fee[1], 'It comes off, so it is a negative number.'), trap(-fee[0], 'The fee is charged on what the customer really pays.')] })] },
          { label: 'Returns, on average', cells: [-v.returns, -v.returns] },
          { label: 'Left before ads', total: true, cells: [ask(a.beforeAds, 'usd'), ask(b.beforeAds, 'usd', { traps: [trap(a.beforeAds * (1 - v.off), 'The discount comes off the price only. The costs do not shrink with it.')] })] }, { label: 'Ads to win the order', cells: [-v.ads, -v.ads] },
          { label: 'Left', total: true, cells: [ask(a.left, 'usd'), ask(b.left, 'usd', { traps: [trap(a.left * (1 - v.off), 'The discount comes off the price only. The costs do not shrink with it.')] })] },
        ],
        hints: ['The price drops, and nearly all of the costs do not.', `In the sale a customer pays ${dollars(b.pays)}, and 3% of that is ${dollars(fee[1])}.`],
        solution: solution(`${dollars(a.left)} at full price. In the sale it ${loses ? 'loses' : 'leaves'} ${dollars(Math.abs(b.left))}.`, [
          step('At full price, before ads.', `${dollars(v.price)} - ${dollars(v.making)} - ${dollars(v.shipping)} - ${dollars(fee[0])} - ${dollars(v.returns)} = ${dollars(a.beforeAds)}`), step('After ads.', `${dollars(a.beforeAds)} - ${dollars(v.ads)} = ${dollars(a.left)}`), step('What a customer pays in the sale.', `${dollars(v.price)} * (1 - ${pct(v.off)}) = ${dollars(b.pays)}`), step('In the sale, before ads.', `${dollars(b.pays)} - ${dollars(v.making)} - ${dollars(v.shipping)} - ${dollars(fee[1])} - ${dollars(v.returns)} = ${dollars(b.beforeAds)}`), step('After ads.', `${dollars(b.beforeAds)} - ${dollars(v.ads)} = ${dollars(b.left)}`),
        ], 'A discount comes off the price, and almost none of the costs move. So it takes a much bigger part of what is left.', `At full price each order leaves ${dollars(a.left)}. With ${pct(v.off)} off, the customer pays ${dollars(cut)} less, and only the card fee shrinks a little. So the shop ${loses ? `loses ${dollars(-b.left)} on every order, and selling more makes it worse` : `still makes ${dollars(b.left)} on every order, where it made ${dollars(a.left)} before`}. ${loses ? 'I would do it only to clear old stock, or for customers I expect to come back at full price.' : 'I would want to know how many more orders the sale brings in.'}`),
        seconds: 130,
      };
    }
    const v = draw(rng, (r) => ({ price: r.step(g.from, g.to, 5), making: r.step(8, 60, 1), shipping: r.step(4, 14, 1), card: r.step(1, 4, 1), returns: r.step(2, 9, 1), ads: r.step(10, 90, 1) }), (v) => { const before = v.price - v.making - v.shipping - v.card - v.returns, short = v.ads - before; return v.making >= 0.2 * v.price && v.making <= 0.4 * v.price && v.card === Math.max(1, Math.round(v.price * 0.03)) && short >= 2 && short / before >= 0.05 && short / before <= 0.6 && whole((short / before) * 100); });
    const o = orderProfit({ price: v.price, making: v.making, shipping: v.shipping, cardFee: v.card, returns: v.returns, ads: v.ads }), part = -o.left / o.beforeAds;
    return {
      kind: 'number', prompt: `A small online shop sells ${g.many} for ${dollars(v.price)}. A ${g.one} costs ${dollars(v.making)} to make, ${dollars(v.shipping)} to ship, ${dollars(v.card)} in card fees and ${dollars(v.returns)} in returns, on average. Winning a new customer takes ${dollars(v.ads)} of ads. A customer who orders again comes back without an ad. What part of the new customers has to order once more, so that the shop does not lose money on them?`,
      fields: [
        blank('first', 'Left of a first order (a loss is negative)', o.left, 'usd', { traps: [trap(o.beforeAds, 'A first order needs ads, and they come off.'), trap(v.price - v.making - v.ads, 'Shipping, the card fee and returns come off as well.')] }), blank('second', 'Left of a second order', o.beforeAds, 'usd', { traps: [trap(o.left, 'A second order needs no ads.'), trap(v.price - v.making, 'Shipping, the card fee and returns come off a second order, too.')] }),
        blank('part', 'Part that has to order once more', part, 'pct', { traps: [trap(-o.left / v.ads, 'Divide the loss by what a second order leaves.'), trap(1 - part, 'That is the part that may stay away.'), trap(o.beforeAds / v.ads, 'That is how much of the ads a first order covers. What has to come from second orders?')] }),
      ],
      hints: ['A second order has every cost of the first, except the ads.', `A first order loses ${dollars(-o.left)}, and a second one leaves ${dollars(o.beforeAds)}. How many second orders cover one hundred first ones?`],
      solution: solution(`${pct(part)} of them.`, [
        step('What an order leaves before ads. This is what a second order brings.', `${dollars(v.price)} - ${dollars(v.making)} - ${dollars(v.shipping)} - ${dollars(v.card)} - ${dollars(v.returns)} = ${dollars(o.beforeAds)}`), step('A first order pays for the ads as well.', `${dollars(o.beforeAds)} - ${dollars(v.ads)} = ${dollars(o.left)}`), step('The second orders have to make up for that loss.', `${dollars(-o.left)} / ${dollars(o.beforeAds)} = ${pct(part)}`),
      ], 'You can lose money on a first order if enough customers come back without an ad. How many is a number you can work out before you spend anything.', `The first order loses ${dollars(-o.left)}, because the ads cost more than the ${dollars(o.beforeAds)} it leaves. A second order needs no ads, so it brings the whole ${dollars(o.beforeAds)}. If ${pct(part)} of new customers order once more, the shop comes out even. So before I spent more on ads, I would look at how many of the first customers have come back.`),
      seconds: 110,
    };
  }),

  drill('founder.unit/groups', 'What the average hides', [2, 3], (rng, level) => {
    const name = startup(rng), way = rng.pick(['worse', 'worse', 'better', 'same'] as const), from = rng.int(0, 4), names = MONTHS.slice(from, from + 4);
    // Part of a group that is left in its second, third and fourth month, for the oldest group and then for each newer one
    const v = draw(rng, (r) => { const by = way === 'same' ? 0 : r.int(4, 7) * (way === 'worse' ? -1 : 1), start = way === 'better' ? r.int(62, 70) : r.int(78, 88), first = [start, start - r.int(7, 11), 0]; first[2] = first[1] - r.int(3, 6); return { by, first, grows: r.pick([1.25, 1.5]), size: r.pick([200, 400, 800]) }; }, (v) => names.every((_, g) => { const p = v.first.map((x) => x + g * v.by); return p[0] <= 91 && p[2] >= 40 && 100 - p[0] > p[0] - p[1] && p[0] - p[1] > p[1] - p[2]; }) && [0, 1, 2, 3].every((g) => whole(v.size * v.grows ** g, ...v.first.slice(0, 3 - g).map((x) => (v.size * v.grows ** g * (x + g * v.by)) / 100))));
    const groups = names.map((m, g) => { const size = Math.round(v.size * v.grows ** g); return { name: m, active: [size, ...v.first.slice(0, 3 - g).map((x) => Math.round((size * (x + g * v.by)) / 100))] }; });
    const t = cohortTable(groups), second = t.rows.slice(0, 3).map((r) => pct(r.stay[1])), read = way === 'same' ? `In month 2 every group has ${second[0]} left.` : `In month 2 the groups have ${second[0]}, ${second[1]} and ${second[2]} left, oldest first.`, average = pct(roundTo(t.average[1], 2));
    const says = { worse: 'Each new group leaves faster than the one before, so the average will get worse', better: 'Each new group stays longer than the one before, so the average will get better', same: 'All of the groups behave the same, so the average is a fair picture' };
    const why = { worse: `${read} ${level === 3 ? 'The newer groups are larger, so more people are left in them, but a smaller part of each group.' : 'Every new group has fewer left at the same age.'}`, better: `${read} Every new group has more left at the same age.`, same: `${read} The end of each line looks different only because some groups are older.` };
    const block = level === 2 ? t.block : { type: 'table' as const, title: 'Customers in each group who are still paying', head: ['Joined', 'Month 1', 'Month 2', 'Month 3', 'Month 4'], rows: groups.map((g) => [g.name, ...[0, 1, 2, 3].map((i) => (g.active[i] === undefined ? '' : plain(g.active[i], 0)))]) };
    return {
      kind: 'choice', prompt: `${name} tells you that, on average, ${average} of its new customers are still paying in their second month. You ask for the groups behind that number, by the month in which people joined. What do they tell you?`, show: [block],
      options: options(says[way], why[way], [...(['worse', 'better', 'same'] as const).filter((x) => x !== way).map((x): [string, string] => [says[x], x === 'better' && level === 3 ? `${read} The newer groups are larger, so more people are left. Divide by how many joined.` : read]), ['Most customers who leave do it late, after their third month', 'In every group the biggest drop comes between the first month and the second.']]),
      hints: [level === 3 ? 'The groups are not the same size, so turn the numbers into parts of the group first.' : 'Compare groups at the same age. That means reading down a column.', `Look only at month 2. In the ${names[0]} group ${level === 3 ? `${plain(groups[0].active[1], 0)} of ${plain(groups[0].active[0], 0)}` : second[0]} were left. How was it in the next two groups?`],
      solution: solution(`${says[way]}.`, [
        ...(level === 3 ? [step(`Turn the numbers for month 2 into parts of each group, starting with ${names[0]}.`, t.rows.slice(0, 3).map((_, i) => `${plain(groups[i].active[1], 0)} / ${plain(groups[i].active[0], 0)} = ${second[i]}`).join(', '))] : [step(`Compare the groups at the same age, and not at the end of each line. ${read}`)]),
        step(way === 'worse' ? 'Each new group has a smaller part left at the same age.' : way === 'better' ? 'Each new group has a larger part left at the same age.' : 'It is the same part every time.'), step(way === 'same' ? `So the ${average} says what will happen to the next group as well, as long as nothing changes.` : `The ${average} mixes all of them, and the larger groups count for more. The next group will probably ${way === 'worse' ? 'do worse' : 'do better'} than that.`),
      ], 'An average mixes old customers with new ones. Look at groups by the month they joined, and compare them at the same age. Such a group is called a [[cohort]].', `The average of ${average} mixes three groups. ${way === 'same' ? `In month 2 each of them had ${second[0]} left.` : `In month 2 the first one had ${second[0]} left, then ${second[1]}, then ${second[2]}.`} ${way === 'worse' ? 'So the newer customers leave faster. I would ask where they came from, because people who come from ads often leave sooner than the first fans did.' : way === 'better' ? 'So the newer customers stay longer. Something got better, and I would ask what they changed.' : 'So nothing has changed, and I can use the average. I would still ask again when the company starts to spend more on ads.'}`),
      seconds: level === 2 ? 60 : 90,
    };
  }),

  drill('founder.unit/claim', 'A ratio that looks too good', [2, 3], (rng, level) => {
    if (level === 2) {
      const what = app(rng), v = draw(rng, (r) => { const [leaves, soon] = r.pick(SHOWN), [really, late] = r.pick(REAL), pays = r.step(30, 150, 5), keep = r.step(15, 125, 5); return { pays, keep, leaves, really, ads: roundTo(pays * soon, 4), full: roundTo(keep * late, 4) }; }, (v) => v.keep >= 0.55 * v.pays && v.keep <= 0.85 * v.pays && v.really >= 1.5 * v.leaves && v.full >= 1.2 * v.ads && v.full <= 1.9 * v.ads && v.ads >= 100 && whole(v.ads / 10, v.full / 10));
      const shown = customerValue({ pays: v.pays, leaves: v.leaves, cost: v.ads }), real = customerValue({ pays: v.keep, leaves: v.really, cost: v.full });
      return {
        kind: 'grid', unit: 'usd', prompt: `“A customer is worth ${mx(shown.ratio)} what it costs us to win one”, says a founder who runs ${what}. You ask three questions. Of the ${dollars(v.pays)} a customer pays each month, only ${dollars(v.keep)} is left after serving them. In the newest groups ${pct(v.really)} leave every month, where the claim says ${pct(v.leaves)}. With the salaries of the sales team it costs ${dollars(v.full)} to win a customer, where the claim says ${dollars(v.ads)}. What is left of it?`,
        head: ['', 'As shown', 'As it is'],
        rows: [
          { label: 'Counted each month', cells: [v.pays, v.keep] }, { label: 'Leave each month', cells: [{ given: v.leaves, unit: 'pct' }, { given: v.really, unit: 'pct' }] }, { label: 'Cost to win one', cells: [v.ads, v.full] },
          { label: 'Worth of a customer', cells: [ask(shown.simple, 'usd', { traps: [trap(v.pays * 12, 'That is one year.')] }), ask(real.simple, 'usd', { traps: [trap(v.pays / v.really, `Use the ${dollars(v.keep)} that is left after serving them.`), trap(v.keep / v.leaves, `Use the ${pct(v.really)} of the newest groups.`)] })] },
          { label: 'Worth over cost', cells: [ask(shown.ratio, 'x', { traps: [trap(shown.simple / v.full, `The claim uses ${dollars(v.ads)}.`)] }), ask(real.ratio, 'x', { decimals: 2, traps: [trap(real.simple / v.ads, `That leaves out the sales team. It costs ${dollars(v.full)} to win one.`)] })] },
          { label: 'Months to earn it back', cells: [ask(shown.payback, 'num'), ask(real.payback, 'num', { traps: [trap(v.full / v.pays, `Only ${dollars(v.keep)} of each payment is left to earn it back.`)] })] },
        ],
        hints: ['Work down each column by itself. The worth is what counts each month, divided by the part that leaves.', `As it is: ${dollars(v.keep)} divided by ${pct(v.really)}, and then divided by ${dollars(v.full)}.`],
        solution: solution(`${mx(shown.ratio)} becomes ${mx(real.ratio)}.`, [
          step('As the founder shows it.', `${dollars(v.pays)} / ${pct(v.leaves)} = ${dollars(shown.simple)}`), step('Over the cost of the ads alone.', `${dollars(shown.simple)} / ${dollars(v.ads)} = ${mx(shown.ratio)}`), step('With what is left after serving them, and with how fast the newest groups leave.', `${dollars(v.keep)} / ${pct(v.really)} = ${dollars(real.simple)}`), step('Over the full cost.', `${dollars(real.simple)} / ${dollars(v.full)} = ${mx(real.ratio)}`), step('And the months to earn it back, as it is.', `${dollars(v.full)} / ${dollars(v.keep)} = ${n(real.payback)}`),
        ], 'Ask three things about this ratio. Does it count profit or sales? How long have you watched customers leave? Is the sales team in the cost?', `I would ask three things. Is it based on sales or on what is left after serving them? How do the newest groups behave? Is the sales team in the cost? Here that turns ${dollars(shown.simple)} into ${dollars(real.simple)} and ${dollars(v.ads)} into ${dollars(v.full)}, so ${mx(shown.ratio)} becomes ${mx(real.ratio)}. ${real.ratio < 1 ? 'At that level each new customer loses money.' : 'Many investors want to see at least three.'} Nobody has to be lying. The first customers are often fans, and they stay.`),
        seconds: 140,
      };
    }
    const name = startup(rng), v = draw(rng, (r) => { const each = r.step(100, 900, 10), bought = r.step(40, 240, 10), free = r.step(20, 200, 10), spent = each * bought, ads = roundTo(spent * r.pick([0.4, 0.5, 0.6, 0.7]), 4); return { ads, team: spent - ads, won: bought + free, free, worth: roundTo(each * r.pick([1.2, 1.5, 1.6, 2, 2.4, 2.5, 3, 3.2]), 4) }; }, (v) => { const shown = v.ads / v.won, all = (v.ads + v.team) / v.won, claimed = v.worth / shown; return v.free >= 0.25 * v.won && v.free <= 0.6 * v.won && whole(v.ads / 100, shown, all, v.worth / 10, claimed * 10) && v.worth / shown >= 4 && v.worth / shown <= 10; });
    const c = costToWin([{ name: 'Ads and sales team', spend: v.ads + v.team, customers: v.won - v.free }, { name: 'Friends', spend: 0, customers: v.free }]), shown = costToWin([{ name: 'Ads', spend: v.ads, customers: v.won }]).blended, ratio = v.worth / c.paid!;
    return {
      kind: 'number', prompt: `Last month ${name} spent ${dollars(v.ads)} on ads and ${dollars(v.team)} on the people who sell. ${v.won} new customers came. ${v.free} of them were sent by a friend, without an ad or a call. A customer is worth ${dollars(v.worth)}. The founder divides the ads by all new customers and gets ${mx(v.worth / shown)}. What does it look like if you want to grow by spending more?`,
      fields: [
        blank('shown', 'Cost to win one, as the founder counts', shown, 'usd', { traps: [trap(c.blended, 'That has the sales team in it. The founder counts the ads alone.')] }),
        blank('all', 'With the sales team, over all new customers', c.blended, 'usd', { traps: [trap(v.team / v.won, 'That is the sales team alone. Add the ads.'), trap(c.paid!, 'That leaves out the ones who came by themselves. That is the next line.')] }),
        blank('paid', 'With the sales team, for each one you paid for', c.paid!, 'usd', { traps: [trap(v.ads / (v.won - v.free), 'Add the sales team.'), trap((v.ads + v.team) / v.free, 'Those are the ones who came for free. Divide by the others.')] }),
        blank('ratio', 'Worth over that last cost', ratio, 'x', { traps: [trap(v.worth / c.blended, 'That uses the average over all of them. More spending buys only the kind you pay for.')] }),
      ],
      hints: ['The friends would have come anyway. More money does not bring more of them.', `${v.won - v.free} customers came because of the ${dollars(v.ads + v.team)}.`],
      solution: solution(`${mx(v.worth / shown)} becomes ${mx(ratio)}.`, [
        step('What the founder shows.', `${dollars(v.ads)} / ${v.won} = ${dollars(shown)}`), step('The people who sell are a cost of winning customers, too.', `(${dollars(v.ads)} + ${dollars(v.team)}) / ${v.won} = ${dollars(c.blended)}`), step('The money brought only the customers who did not come through a friend.', `${dollars(v.ads + v.team)} / (${v.won} - ${v.free}) = ${dollars(c.paid!)}`), step('Set what a customer is worth against that.', `${dollars(v.worth)} / ${dollars(c.paid!)} = ${mx(ratio)}`),
      ], 'Customers who come for free make the average cost look low. What matters for growth is what the next paid customer costs.', `The founder divides ${dollars(v.ads)} of ads by all ${v.won} customers. I add the ${dollars(v.team)} for the sales team, and I take out the ${v.free} who came through friends, because more spending does not bring more of those. Then a customer costs ${dollars(c.paid!)}, and ${mx(v.worth / shown)} becomes ${mx(ratio)}. It is good that so many come on their own. I would just not plan growth with them.`),
      seconds: 140,
    };
  }),

  drill('founder.unit/market', 'How big is the marketplace?', [1, 2, 3], (rng, level) => {
    const goods = rng.pick(MARKETS);
    if (level === 1) {
      const items = draw(rng, (r) => r.shuffle([...r.some(MARKETS, 3).map((m) => ({ m, sales: r.step(10, 200, 5), take: r.step(0.05, 0.3, 0.01), asks: 'keeps' as const })), ...r.some(MARKETS, 2).map((m) => ({ m, sales: r.step(10, 200, 10), take: r.step(0.05, 0.3, 0.01), asks: 'rate' as const }))]), (xs) => new Set(xs.map((i) => i.m)).size === 5 && xs.every((i) => whole(i.sales * i.take * 2)));
      return {
        kind: 'rapid', prompt: `Five marketplaces tell you their sales. One of them is for ${items[0].m}. Most of what buyers pay goes to the sellers. Work out what each one keeps, in dollars or as a part of the sales.`,
        items: items.map((i) => { const m = marketplace({ sales: i.sales, take: i.take }); return i.asks === 'keeps' ? { ask: `${cap(i.m)}: buyers pay ${usd(i.sales)} a year, and it keeps ${pct(i.take)}. It keeps`, answer: roundTo(m.revenue, 6), unit: 'usdm' as const } : { ask: `${cap(i.m)}: buyers pay ${usd(i.sales)} a year, and it keeps ${usd(m.revenue)}. Its part is`, answer: i.take, unit: 'pct' as const }; }),
        hints: ['What it keeps is its revenue. The rest belongs to the sellers.', 'Take 10% first, and go from there.'],
        solution: solution('What buyers pay, times the part it keeps, is what the company takes in.', items.map((i) => step(`**${cap(i.m)}.** ${i.asks === 'keeps' ? 'Multiply.' : 'Divide.'}`, i.asks === 'keeps' ? `${usd(i.sales)} * ${pct(i.take)} = ${usd(i.sales * i.take)}` : `${usd(i.sales * i.take)} / ${usd(i.sales)} = ${pct(i.take)}`)),
          'What buyers pay is called [[gross merchandise value]]. The part the company keeps is the [[take rate]], and that part is its revenue.', 'When a marketplace tells me its sales, I ask what part of them it keeps. That is its revenue, and any multiple goes on that. The rest is only passing through on its way to the sellers.'),
        seconds: 60,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ sales: r.step(20, 200, 10), take: r.pick([0.08, 0.1, 0.12, 0.15, 0.18, 0.2, 0.25]), fee: r.pick([0.02, 0.025, 0.03]), at: r.int(3, 8) }), (v) => whole(v.sales * v.take * 2, v.sales * v.fee * 10) && v.sales * v.take >= 2), m = marketplace({ sales: v.sales, take: v.take, costs: v.fee }), fees = v.sales * v.fee;
      return {
        kind: 'number', prompt: `A marketplace for ${goods} says that it “does ${usd(v.sales)} a year”. That is what buyers pay. It keeps ${pct(v.take)} of it, and out of that it pays the card companies ${pct(v.fee)} of everything buyers pay. Similar companies sell for ${mx(v.at)} their revenue. How big is it?`,
        fields: [
          blank('keeps', 'Its revenue', m.revenue, 'usdm', { traps: [trap(v.sales, 'Most of that belongs to the sellers.'), trap(m.sellers, 'That is what the sellers get.')] }), blank('left', 'Left after card fees', m.left, 'usdm', { traps: [trap(m.revenue * (1 - v.fee), 'The card fees are charged on everything buyers pay, and not only on what it keeps.'), trap(m.revenue, 'Take the card fees off.')] }),
          blank('worth', `Worth at ${mx(v.at)} revenue`, m.revenue * v.at, 'usdm', { traps: [trap(v.sales * v.at, 'That values money that belongs to the sellers.'), trap(m.left * v.at, 'The multiple of similar companies is on their revenue, before card fees.')] }),
        ],
        hints: ['Only the part that it keeps is revenue.', `It keeps ${usd(m.revenue)}. The card fees are ${pct(v.fee)} of ${usd(v.sales)}.`],
        solution: solution(`It is a ${usd(m.revenue)} business. At ${mx(v.at)} that is worth ${usd(m.revenue * v.at)}.`.replace(/a (\$(?:8|1[18](?![\d,]))[\d.]*m)/, 'an $1'), [step('What it keeps.', `${usd(v.sales)} * ${pct(v.take)} = ${usd(m.revenue)}`), step('Card fees follow everything buyers pay.', `${usd(v.sales)} * ${pct(v.fee)} = ${usd(fees)}`), step('What is left after them.', `${usd(m.revenue)} - ${usd(fees)} = ${usd(m.left)}`), step('The multiple goes on revenue.', `${mx(v.at)} * ${usd(m.revenue)} = ${usd(m.revenue * v.at)}`)],
          'A marketplace is as big as what it keeps. Put the multiple on that, and take off the costs that follow what buyers pay.', `Buyers pay ${usd(v.sales)}, and most of that belongs to the sellers. The company keeps ${pct(v.take)}, so its revenue is ${usd(m.revenue)}. Card fees are charged on the whole ${usd(v.sales)}, so they take ${usd(fees)} and leave ${usd(m.left)}. At ${mx(v.at)} revenue it is worth about ${usd(m.revenue * v.at)}. I would also ask whether it could keep a bit more without losing its sellers.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => ({ sales: r.step(20, 200, 10), take: r.pick([0.08, 0.09, 0.1, 0.12, 0.15, 0.16, 0.18, 0.2]), to: r.pick([0.1, 0.12, 0.15, 0.16, 0.18, 0.2, 0.24, 0.25, 0.3]), lose: r.pick([0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4]) }), (v) => { const most = 1 - v.take / v.to; return v.to > v.take && v.to <= 1.7 * v.take && whole(most * 1000, v.sales * v.take * 10, v.sales * (1 - v.lose) * v.to * 10) && Math.abs(v.lose - most) >= 0.045; });
    const now = marketplace({ sales: v.sales, take: v.take }), then = marketplace({ sales: v.sales * (1 - v.lose), take: v.to }), most = 1 - v.take / v.to, up = then.revenue > now.revenue, gap = Math.abs(then.revenue - now.revenue);
    return {
      kind: 'number', prompt: `Buyers pay ${usd(v.sales)} a year on a marketplace for ${goods}, and it keeps ${pct(v.take)}. The founder wants to keep ${pct(v.to)}. Some sellers would leave and take their sales with them, about ${pct(v.lose)} of the total. Is it a good idea?`,
      fields: [
        blank('now', 'Revenue today', now.revenue, 'usdm', { traps: [trap(v.sales, 'Most of that belongs to the sellers.')] }), blank('then', 'Revenue after the change', then.revenue, 'usdm', { traps: [trap(v.sales * v.to, `${pct(v.lose)} of the sales would be gone.`), trap(v.sales * (1 - v.lose) * v.take, `It would keep ${pct(v.to)} of what is left.`)] }),
        blank('most', 'Part of the sales that could leave before it loses', most, 'pct', { traps: [trap(v.to - v.take, 'Those are the extra points. Compare them with the new rate.'), trap(v.to / v.take - 1, 'That is how much more it keeps of each sale. The part it could lose is smaller.'), trap(v.take / v.to, 'That is how much of the sales has to stay.')] }),
      ],
      hints: ['Compare revenue before and after. The sales shrink, and the part it keeps grows.', `Today it takes in ${usd(now.revenue)}. At ${pct(v.to)}, how many sales does it need for the same amount?`],
      solution: solution(`${up ? 'Yes' : 'No'}, if only ${pct(v.lose)} leaves. Revenue goes from ${usd(now.revenue)} to ${usd(then.revenue)}.`.replace('No, if only', 'No, if'), [
        step('Today.', `${usd(v.sales)} * ${pct(v.take)} = ${usd(now.revenue)}`), step('After the change, on fewer sales.', `${usd(v.sales)} * (1 - ${pct(v.lose)}) * ${pct(v.to)} = ${usd(then.revenue)}`), step('The same revenue at the new rate needs only this part of the sales.', `${pct(v.take)} / ${pct(v.to)} = ${pct(1 - most)}`), step('So this part could leave.', `1 - ${pct(1 - most)} = ${pct(most)}`),
      ], 'A higher take rate pays only as long as few enough sellers leave. The old rate over the new one is the part of the sales that has to stay.', `Today it takes in ${usd(now.revenue)}. At ${pct(v.to)} with ${pct(v.lose)} of the sales gone, it would take in ${usd(then.revenue)}, which is ${usd(gap)} ${up ? 'more' : 'less'}. It comes out even if ${pct(most)} leaves. ${up ? 'So there is some room, and I would still try it with a few sellers first.' : 'So I would leave it, or look for something the sellers would gladly pay for.'} Sellers have a choice: they can move to another site, or meet the buyer once and do the rest without you.`),
      seconds: 110,
    };
  }),

  drill('founder.unit/retention', 'What last year’s customers pay now', [1, 2], (rng, level) => {
    const name = startup(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ had: r.pick([50, 80, 100, 200]), left: r.int(4, 40), before: r.pick([4000, 5000, 8000, 10_000, 12_000, 20_000]), after: r.step(4500, 27_000, 500) }), (v) => { const net = ((v.had - v.left) * v.after) / (v.had * v.before), lost = v.left / v.had; return v.after > v.before && v.after <= 1.4 * v.before && whole(net * 200, lost * 100) && lost >= 0.05 && lost <= 0.2 && Math.abs(net - 1) >= 0.02 && net >= 0.88; });
      const stay = v.had - v.left, x = retention([{ name: 'Left', customers: v.left, before: v.before, after: 0 }, { name: 'Stayed', customers: stay, before: v.before, after: v.after }]), up = x.net > 1;
      return {
        kind: 'number', prompt: `A year ago ${name} had ${v.had} customers, and each of them paid ${dollars(v.before)} a year. ${v.left} of them have left. The other ${stay} have added users and now pay ${dollars(v.after)} a year each. How much of last year’s revenue do the same customers pay now?`,
        fields: [
          blank('now', 'They pay now, in all', x.after, 'usd', { traps: [trap(stay * v.before, `The ones who stayed pay ${dollars(v.after)} each now.`), trap(v.had * v.after, `${v.left} of them have left and pay nothing.`)] }),
          blank('gross', 'Gross retention', x.gross, 'pct', { traps: [trap(v.left / v.had, 'That is the part that was lost. Gross retention is what is left.'), trap(x.net, 'That has the extra users in it. Gross retention counts only what was lost.')] }),
          blank('net', 'Net revenue retention', x.net, 'pct', { traps: [trap(v.after / v.before, `That is one customer who stayed. The ${v.left} who left count as well, with nothing.`), trap(x.gross, 'That counts only what was lost. Now add what the others bought on top.'), trap(x.net - 1, 'That is the change. Net revenue retention is this year’s amount over last year’s.')] }),
        ],
        hints: ['Take the same customers at both dates. Leave out anybody who is new.', `A year ago they paid ${v.had} times ${dollars(v.before)}. Now ${stay} of them pay ${dollars(v.after)} each.`],
        solution: solution(`Net revenue retention is ${pct(x.net)}, and gross retention is ${pct(x.gross)}.`, [
          step('What they paid a year ago.', `${v.had} * ${dollars(v.before)} = ${dollars(x.before)}`), step('What the same customers pay now. The ones who left pay nothing.', `${stay} * ${dollars(v.after)} = ${dollars(x.after)}`), step('Gross retention counts only what was lost.', `${stay} * ${dollars(v.before)} / ${dollars(x.before)} = ${pct(x.gross)}`), step('Net revenue retention adds what the others bought on top.', `${dollars(x.after)} / ${dollars(x.before)} = ${pct(x.net)}`),
        ], 'Gross retention shows what was lost. [[Net revenue retention]] adds what the customers who stayed bought on top. New customers count in neither.', `The same customers paid ${dollars(x.before)} a year ago and pay ${dollars(x.after)} now, so net revenue retention is ${pct(x.net)}. ${up ? 'The company grows before it finds a single new customer.' : 'New customers have to fill that hole before the company grows at all.'} Gross retention is ${pct(x.gross)}. I would still ask the ${v.left} who left why they went.`),
        seconds: 75,
      };
    }
    const v = draw(rng, (r) => ({ had: r.pick([50, 100, 200]), left: r.int(3, 30), less: r.int(3, 40), before: r.pick([5000, 10_000, 20_000]), down: r.pick([0.5, 0.6, 0.8]), up: r.pick([1.1, 1.2, 1.25, 1.3, 1.4, 1.5]), fresh: r.int(8, 60), pays: r.pick([4000, 5000, 6000, 8000, 10_000]) }), (v) => { const more = v.had - v.left - v.less, now = v.less * v.down + more * v.up, net = now / v.had, gross = (v.less * v.down + more) / v.had, all = (now * v.before + v.fresh * v.pays) / (v.had * v.before); return more >= 0.5 * v.had && whole(net * 200, gross * 100) && gross >= 0.75 && gross <= 0.95 && net >= 0.9 && net <= 1.3 && Math.abs(net - 1) >= 0.02 && v.less >= 0.05 * v.had && all - net >= 0.05; });
    const more = v.had - v.left - v.less, low = v.before * v.down, high = roundTo(v.before * v.up, 2), x = retention([{ name: 'Left', customers: v.left, before: v.before, after: 0 }, { name: 'Pay less', customers: v.less, before: v.before, after: low }, { name: 'Pay more', customers: more, before: v.before, after: high }]), all = (x.after + v.fresh * v.pays) / x.before, up = x.net > 1, kept = x.gross * x.before;
    return {
      kind: 'grid', prompt: `A year ago ${name} had ${v.had} customers who paid ${dollars(v.before)} a year each, which is ${dollars(x.before)}. Since then ${v.left} have left, ${v.less} have cut back and ${more} have bought more. On top of that, ${v.fresh} new customers have signed up. How well does it keep its customers?`,
      head: ['', 'Customers', 'Each pays now'],
      rows: [
        { label: 'Left', cells: [{ given: v.left, decimals: 0 }, { given: 0, unit: 'usd', decimals: 0 }] }, { label: 'Cut back', cells: [{ given: v.less, decimals: 0 }, { given: low, unit: 'usd', decimals: 0 }] }, { label: 'Bought more', cells: [{ given: more, decimals: 0 }, { given: high, unit: 'usd', decimals: 0 }] }, { label: 'New this year', cells: [{ given: v.fresh, decimals: 0 }, { given: v.pays, unit: 'usd', decimals: 0 }] },
        { label: 'Gross retention', cells: ['', ask(x.gross, 'pct', { traps: [trap((v.had - v.left) / v.had, `That counts heads. The ${v.less} who cut back pay less, and that is lost as well.`), trap(x.net, 'That has the extra buying in it. Gross retention counts only what was lost.')] })] },
        { label: 'Net revenue retention', cells: ['', ask(x.net, 'pct', { traps: [trap(all, 'That counts the new customers. Only the ones who were there a year ago belong in it.'), trap(x.gross, 'That counts only what was lost. Now add what the others bought on top.')] })] },
      ],
      hints: ['Leave the new customers out of both numbers.', `For gross retention, count the ones who bought more at the old ${dollars(v.before)}. For net, count them at ${dollars(high)}.`],
      solution: solution(`Gross retention is ${pct(x.gross)} and net revenue retention ${pct(x.net)}.`, [
        step('For gross retention, nobody counts for more than they paid before.', `${v.less} * ${dollars(low)} + ${more} * ${dollars(v.before)} = ${dollars(kept)}`), step('Over what they paid a year ago.', `${dollars(kept)} / ${dollars(x.before)} = ${pct(x.gross)}`), step('For net, count what each of them really pays now.', `${v.less} * ${dollars(low)} + ${more} * ${dollars(high)} = ${dollars(x.after)}`), step('Over the same amount.', `${dollars(x.after)} / ${dollars(x.before)} = ${pct(x.net)}`), step(`The ${v.fresh} new customers are good news, and they belong in neither number.`),
      ], 'Both numbers look only at customers who were there a year ago. Gross retention stops at what they paid then, and net revenue retention counts what they pay now.', `I leave the ${v.fresh} new customers out. The old ones paid ${dollars(x.before)} and pay ${dollars(x.after)} now, so net revenue retention is ${pct(x.net)}. ${up ? 'The ones who bought more made up for the ones who left or cut back.' : 'The ones who bought more did not make up for the ones who left or cut back.'} Gross retention is ${pct(x.gross)}, and I would look at that one too, because a few large customers can hide a lot of small ones leaving.`),
      seconds: 130,
    };
  }),
];

function cap(s: string): string { return s[0].toUpperCase() + s.slice(1); }
