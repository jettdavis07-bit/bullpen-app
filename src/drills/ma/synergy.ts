/** What two companies can do together that they cannot do apart: what savings are worth, whether they pay for the premium, who gets them, which promises are hard to believe, and why extra sales count for less. */
import { valueSplit, type MergerInput } from '~/finance/merger';
import { npv, perpetuity } from '~/finance/tvm';
import { a as an, companyName, companyNames, drill, fact, facts, options, pct, ps, roundTo, solution, step, trap, type Drill, type Rich } from '~/drills/kit';
import { ask, blank, cardSteps, deal, dollars, draw, run, sh, TAX, usd, whole, type Card } from './_kit';

const KEEP = 1 - TAX;
/** What money at the end of year 1, year 2 and so on is worth today. */
const today = (rate: number, ends: number[]): number => npv(rate, [0, ...ends]);
const FOREVER = 'Savings that last are worth one year of them after tax, divided by the return the buyer wants. Then take off what it costs to get them.';
const PAID = 'The premium is paid once, on the first day. The savings have to be worth at least that much, or the buyer’s shareholders lose.';

/** What could be said about a deal, and which kind of gain it is. "Neither" is a gain that the two would have had apart, or no gain at all. */
const SAID: Card[] = [
  ['One of the two finance teams is no longer needed', 'cost', 'One team can do the books for both. That is a cost that goes away.'],
  ['The two order steel together and pay less a ton', 'cost', 'The same goods come in for less money.'],
  ['Two warehouses stand in the same street, and one of them closes', 'cost', 'One lease and one crew are gone.'],
  ['One audit is enough where there were two', 'cost', 'Somebody sends one bill where two used to come.'],
  ['The target moves off its own payroll system and onto the buyer’s', 'cost', 'One system less to pay for.'],
  ['Trucks that came back empty now carry the other company’s goods', 'cost', 'The same trips move more, so moving a box costs less.'],
  ['The target can stop paying to be listed on an exchange', 'cost', 'Its own filings, board and investor calls end when it is bought.'],
  ['The buyer’s stores start to carry the target’s sauces', 'sales', 'More is sold than before. Only the profit on those sales counts, and customers have to want them.'],
  ['The target’s product can be sold in 12 countries where the buyer has offices', 'sales', 'New customers may buy. The buyer cannot make them do it.'],
  ['Customers can now buy the pump and the service contract in one place, and more of them do', 'sales', 'It is extra revenue, and it depends on the customers.'],
  ['The buyer’s salespeople add the target’s software to every offer', 'sales', 'If it works, revenue goes up. It takes training and time.'],
  ['The combined company can bid for jobs that were too big for either one', 'sales', 'It may win work that neither could get by itself.'],
  ['The target’s sales keep growing at 6%, as they did before', 'none', 'It would have done that by itself. The price already pays for it.'],
  ['Revenue of the new company is as big as that of the two together', 'none', 'Adding two numbers makes nothing new.'],
  ['Earnings per share go up because the target trades at a lower P/E', 'none', 'That is arithmetic with multiples. No dollar of profit is made by it.'],
  ['The buyer becomes the second largest company in its business', 'none', 'Being bigger is worth something only if it makes costs go down or prices go up.'],
  ['The target’s profit now shows up in the buyer’s income statement', 'none', 'The profit was there before the deal. It has only moved to another page.'],
  ['The target’s loan is paid back with money from the buyer', 'none', 'The debt moves from one place to another. The price takes it into account.'],
];

/** Lines of a savings plan: what the target spends, how much of it a sober plan saves, and what somebody in a hurry writes down. */
interface Place { name: string; spend: number[]; part: number[]; fine: (save: string, part: string) => Rich; bad: number[]; why: (save: string, part: string, spend: string) => Rich }
const PLACES: Place[] = [
  { name: 'Head office', spend: [30, 40, 50, 60], part: [0.3, 0.4, 0.5], fine: (s, p) => `${s} is ${p} of the head office. One finance team, one board and one audit can do that.`, bad: [0.9, 0.95], why: (s, p, a) => `It would take away ${p} of a head office that costs ${a}. Somebody still has to keep the books, pay the staff and file the taxes for what was bought.` },
  { name: 'Materials', spend: [150, 200, 250, 300], part: [0.02, 0.03, 0.04], fine: (s, p) => `${s} is ${p} of what it buys. Two companies that order together can get that.`, bad: [0.25, 0.3], why: (s, p) => `Ordering together brings prices down by a few percent. ${s} is ${p}, and no supplier has that much to give away.` },
  { name: 'Warehouses', spend: [20, 24, 30, 40], part: [0.25, 0.3, 0.4], fine: (s, p) => `${s} is ${p} of the warehouses. Where two stand close together, one can close.`, bad: [1], why: (s) => `${s} is everything it spends on warehouses. The goods still have to leave from somewhere.` },
  { name: 'Computer systems', spend: [15, 20, 25], part: [0.2, 0.3], fine: (s, p) => `${s} is ${p} of what the systems cost. Moving to one of them saves about that, once the move is done.`, bad: [1.2, 1.4], why: (s, _, a) => `It spends ${a} on systems, so ${s} cannot be saved there.` },
  { name: 'Sales team', spend: [40, 50, 60], part: [0.05, 0.1], fine: (s, p) => `${s} is ${p} of the sales team. Some of the managers overlap.`, bad: [0.6, 0.7], why: (s, p) => `${p} of the salespeople would go, and they bring in the orders. The sales that leave with them cost more than ${s}.` },
];

export const drills: Drill[] = [
  drill('ma.synergy/worth', 'What are the savings worth?', [1, 2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 1) {
      const v = draw(rng, (r) => ({ save: r.step(8, 96, 4), rate: r.pick([0.08, 0.1, 0.12, 0.125]), once: r.step(5, 90, 5) }), (v) => whole(v.save * KEEP, (v.save * KEEP) / v.rate) && v.once <= v.save * KEEP * 1.5 && v.once >= v.save * KEEP * 0.4);
      const after = v.save * KEEP, gross = perpetuity(after, v.rate), net = gross - v.once;
      return {
        kind: 'number', prompt: `${a} is about to buy ${b} and expects to save ${usd(v.save)} a year before tax, ${rng.pick(['for good', 'every year from then on'])}. Getting there costs ${usd(v.once)} once, after tax. The tax rate is 25%, and ${a.split(' ')[0]} wants a return of ${pct(v.rate)}. What are the savings worth today?`,
        fields: [
          blank('after', 'Savings a year, after tax', after, 'usdm', { traps: [trap(v.save * TAX, 'That is the tax. What is left is the other 75%.')] }),
          blank('gross', 'What they are worth', gross, 'usdm', { decimals: 0, traps: [trap(v.save / v.rate, 'Take the tax off first. Savings are extra profit, and profit is taxed.'), trap(after * 10, 'You multiplied by ten. That is only right for a return of 10%.')] }),
          blank('net', 'What is left after the cost of getting them', net, 'usdm', { decimals: 0, traps: [trap(gross + v.once, 'It is a cost, so it comes off.'), trap(gross - v.once * KEEP, `The ${usd(v.once)} is after tax already.`)] }),
        ],
        hints: ['Turn a yearly amount that goes on for good into one value: divide by the return.', `${usd(after)} a year is left after tax. Divide by ${pct(v.rate)}.`],
        solution: solution(`${usd(net)}.`, [step('A quarter goes to tax.', `${usd(v.save)} * (1 - 25%) = ${usd(after)}`), step('A yearly amount that lasts is worth itself divided by the return.', `${usd(after)} // ${pct(v.rate)} = ${usd(gross)}`), step('Moving, severance and new systems have to be paid for once.', `${usd(gross)} - ${usd(v.once)} = ${usd(net)}`)],
          FOREVER, `After tax the savings are ${usd(after)} a year. At a ${pct(v.rate)} return that is worth ${usd(gross)}. Less ${usd(v.once)} for getting there, ${usd(net)}.`.replace('a 8%', 'an 8%')),
        seconds: 60,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ save: r.step(12, 120, 4), rate: r.pick([0.08, 0.1, 0.125]), first: r.pick([0.25, 0.5]) }), (v) => { const s = v.save * KEEP; return whole((s / v.rate) * 2, (s * (1 - v.first)) / (1 + v.rate) * 2); });
      const after = v.save * KEEP, full = perpetuity(after, v.rate), late = today(v.rate, [after * (1 - v.first)]), worth = today(v.rate, [after * v.first]) + perpetuity(after, v.rate) / (1 + v.rate);
      return {
        kind: 'number', prompt: `The two companies will save ${usd(v.save)} a year before tax, and it takes time to get there. In the first year ${pct(v.first)} of it arrives, and from the second year all of it, for good. The tax rate is 25% and the buyer wants a return of ${pct(v.rate)}. Savings come at the end of each year. What are they worth today, and how much of the value does the slow start cost?`,
        fields: [
          blank('full', 'Worth if all of it came from the first year', full, 'usdm', { decimals: 1, traps: [trap(v.save / v.rate, 'Take the tax off first.')] }),
          blank('late', 'What the slow start costs today', late, 'usdm', { decimals: 1, traps: [trap(after * (1 - v.first), 'That is missing at the end of the first year. What is it worth today?'), trap((v.save * (1 - v.first)) / (1 + v.rate), 'You forgot the tax. What is missing is after tax too.'), trap(full * (1 - v.first), 'It is missing in one year only, and not for good.')] }),
          blank('worth', 'Worth with the slow start', worth, 'usdm', { decimals: 1, traps: [trap(full * v.first, 'You cut every year. Only the first one is short.')] }),
        ],
        hints: ['Value it as if nothing were late. Then take off what is missing in the first year.', `${usd(after * (1 - v.first))} after tax is missing at the end of year 1. Bring it back one year at ${pct(v.rate)}.`],
        solution: solution(`${usd(worth)}. The slow start costs ${usd(late)}.`, [
          step('One year of savings, after tax.', `${usd(v.save)} * (1 - 25%) = ${usd(after)}`), step('Worth, if all of it came at once.', `${usd(after)} // ${pct(v.rate)} = ${usd(full)}`),
          step('What is missing in the first year.', `${usd(after)} * (1 - ${pct(v.first)}) = ${usd(after * (1 - v.first))}`), step('That is a year away, so today it is this.', `${usd(after * (1 - v.first))} // (1 + ${pct(v.rate)}) = ${usd(late)}`), step('What is left.', `${usd(full)} - ${usd(late)} = ${usd(worth)}`),
        ], 'Value the savings as if they were all there, and take off what is missing in the early years, brought back to today.', `If everything came at once the savings would be worth ${usd(full)}. The first year is ${usd(after * (1 - v.first))} short, which is ${usd(late)} today. So they are worth ${usd(worth)}.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => ({ save: r.step(20, 100, 4), one: r.pick([0.2, 0.25, 0.3]), two: r.pick([0.5, 0.6, 0.75]), once: r.step(10, 90, 5), rate: r.pick([0.08, 0.09, 0.1, 0.12]) }), (v) => whole(v.save * v.one * KEEP * 2, v.save * v.two * KEEP * 2, v.once * KEEP * 4, v.save * KEEP) && v.once > v.save * v.one && v.once <= 1.3 * v.save && whole((v.save * v.one - v.once) * KEEP * 4));
    const first = (v.save * v.one - v.once) * KEEP, second = v.save * v.two * KEEP, later = v.save * KEEP, end = perpetuity(later, v.rate), worth = today(v.rate, [first, second + end]);
    return {
      kind: 'number', prompt: `Here is a savings plan the way it is really written: slow at first, and with the bill at the start. The tax rate is 25%, and the cost of getting there lowers taxes too. The buyer wants a return of ${pct(v.rate)}. What is the plan worth today? You will need a calculator. Write a year that costs money with a minus.`,
      show: [{ type: 'table', head: ['Before tax', ''], rows: [['Saved in year 1', usd(v.save * v.one)], ['Cost of getting there, in year 1', usd(v.once)], ['Saved in year 2', usd(v.save * v.two)], ['Saved every year from year 3', usd(v.save)]] }],
      fields: [
        blank('one', 'Year 1, after tax', first, 'usdm', { decimals: 2, traps: [trap(v.save * v.one * KEEP, 'You left out the cost of getting there.'), trap(v.save * v.one - v.once, 'That is before tax. A loss lowers the tax bill too.'), trap(-first, 'That year costs money, so it needs a minus.')] }),
        blank('two', 'Year 2, after tax', second, 'usdm', { decimals: 1, traps: [trap(v.save * v.two, 'That is before tax.')] }),
        blank('worth', 'Worth today', worth, 'usdm', { decimals: 0, traps: [trap(perpetuity(later, v.rate), 'That is the plan without the slow start and without the bill.'), trap(today(v.rate, [first, second, end]), 'Dividing by the return gives a value one year before the first payment. The savings from year 3 on are worth that at the end of year 2, so bring it back two years.'), trap(first + second + end, 'You added amounts from different years. Bring each one back to today first.')] }),
      ],
      hints: [`From year 3 on it is ${usd(later)} a year after tax. What is that worth at the end of year 2?`, `At the end of year 2, everything after that is worth ${usd(roundTo(end, 1))}. Bring it back together with the second year.`],
      solution: solution(`About ${usd(Math.round(worth))}.`, [
        step('The first year costs more than it saves.', `(${usd(v.save * v.one)} - ${usd(v.once)}) * (1 - 25%) = ${usd(first)}`), step('The second year.', `${usd(v.save * v.two)} * (1 - 25%) = ${usd(second)}`), step('From year 3 on, valued at the end of year 2.', `${usd(v.save)} * (1 - 25%) = ${usd(later)}, ${usd(later)} // ${pct(v.rate)} = ${usd(roundTo(end, 1))}`),
        step('Bring all of it back to today.', `${usd(first)} // ${(1 + v.rate).toFixed(2)} + (${usd(second)} + ${usd(roundTo(end, 1))}) // ${(1 + v.rate).toFixed(2)}^2 = ${usd(Math.round(worth))}`),
      ], 'Write down each year until nothing changes any more, value the rest with one division, and bring everything back to today.', `The first year costs ${usd(-first)} after tax, because the bill comes before the savings. Then ${usd(second)}, and ${usd(later)} a year from the third year on. At ${pct(v.rate)} that is worth about ${usd(Math.round(worth))} today. A plan that skips the first two years would say ${usd(roundTo(perpetuity(later, v.rate), 0))}.`),
      seconds: 200,
    };
  }),

  drill('ma.synergy/enough', 'Do the savings pay for the premium?', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 2) {
      const v = draw(rng, (r) => { const market = r.step(200, 2000, 50), prem = r.pick([0.2, 0.25, 0.3, 0.35, 0.4]), rate = r.pick([0.08, 0.1, 0.12, 0.125]), need = (market * prem * rate) / KEEP, part = r.pick([0.03, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.15]); return { market, prem, rate, need, part, costs: need / part }; }, (v) => whole(v.market * v.prem, v.need, v.market * v.prem * v.rate * 2, v.costs / 10) && v.costs > 0.3 * v.market && v.costs < 1.8 * v.market);
      const premium = v.market * v.prem, after = premium * v.rate;
      return {
        kind: 'number', prompt: `${b} is worth ${usd(v.market)} on the market, and ${a} pays ${pct(v.prem)} more in cash. How much do the two have to save every year, for good, so that ${a}’s shareholders do not lose? The tax rate is 25%, and they want a return of ${pct(v.rate)}. ${b} has costs of ${usd(v.costs)} a year.`,
        fields: [
          blank('premium', 'The premium', premium, 'usdm', { decimals: 0, traps: [trap(v.market + premium, 'That is the whole price. How much of it is on top of the market value?')] }),
          blank('need', 'Savings needed a year, before tax', v.need, 'usdm', { traps: [trap(after, 'That is after tax. Savings are taxed, so it takes more than that.'), trap(after * KEEP, 'You took tax off. Go the other way: which amount leaves this much after tax?')] }),
          blank('part', 'As a part of the target’s costs', v.part, 'pct', { traps: [trap(after / v.costs, 'Compare the savings before tax with the costs. Both are before tax then.')] }),
        ],
        hints: ['The savings have to be worth the premium. Which yearly amount is worth that much?', `${usd(premium)} at ${pct(v.rate)} is ${usd(after)} a year after tax. Which amount before tax leaves that?`],
        solution: solution(`${usd(v.need)} a year, ${pct(v.part)} of the target’s costs.`, [
          step('What is paid on top of the market value.', `${usd(v.market)} * ${pct(v.prem)} = ${usd(premium)}`), step(`To be worth that at ${pct(v.rate)}, the savings have to leave this much a year.`, `${usd(premium)} * ${pct(v.rate)} = ${usd(after)}`),
          step('Before tax it has to be more.', `${usd(after)} // (1 - 25%) = ${usd(v.need)}`), step('Savings come out of costs, so compare them with the costs.', `${usd(v.need)} // ${usd(v.costs)} = ${pct(v.part)}`),
        ], PAID, `The premium is ${usd(premium)}. At a ${pct(v.rate)} return that takes ${usd(after)} a year after tax, or ${usd(v.need)} before. That is ${pct(v.part)} of the target’s costs, and most of those make the product. So I would ask which offices and contracts it comes from.`.replace('a 8%', 'an 8%')),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const market = r.step(200, 1500, 50), prem = r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), rate = r.pick([0.08, 0.1, 0.125]), save = r.step(12, 100, 4), once = r.step(5, 80, 5); return { market, prem, rate, save, once, gross: (save * KEEP) / rate, premium: market * prem, part: (market * prem + once) / ((save * KEEP) / rate) }; },
      (v) => whole(v.save * KEEP, v.gross, v.premium) && whole(v.part * 100) && v.part >= 0.6 && v.part <= 1.3 && Math.abs(v.part - 1) > 0.03 && v.once >= 0.4 * v.save * KEEP && v.once <= 1.6 * v.save * KEEP);
    const input: MergerInput = { buyer: { netIncome: 1000, shares: 100, price: 150 }, target: { netIncome: v.market / 16, shares: 10, price: v.market / 10 }, offer: { premium: v.prem }, mix: { cash: 1 }, cashRate: 0.03, synergies: { yearly: v.save }, fees: { deal: v.once } }, split = valueSplit(run(input), v.rate), net = split.synergies - v.once, good = split.buyer > 0;
    return {
      kind: 'number', prompt: `${a} pays ${usd(v.market + v.premium)} in cash for ${b}, which was worth ${usd(v.market)} the day before. It says the two will save ${usd(v.save)} a year before tax, for good. Getting there costs ${usd(v.once)} once, after tax. The tax rate is 25%, and the shareholders want a return of ${pct(v.rate)}. What do ${a}’s shareholders gain, and how much of the plan has to arrive before they are even? Write a loss with a minus.`,
      fields: [
        blank('net', 'Worth of the savings, less the cost of getting them', net, 'usdm', { decimals: 0, traps: [trap(split.synergies, `You left out the ${usd(v.once)} it costs to get them.`), trap(v.save / v.rate - v.once, 'Take the tax off the savings first.')] }),
        blank('gain', 'What the buyer’s shareholders gain', split.buyer, 'usdm', { decimals: 0, traps: [trap(net, `The sellers get ${usd(v.premium)} on top of the market value. Take that off.`), trap(split.synergies - v.premium, `You left out the ${usd(v.once)} it costs to get them.`), trap(-split.buyer, 'The amount is right and the sign is the other way.')] }),
        blank('part', 'Part of the savings that has to arrive', v.part, 'pct', { decimals: 0, traps: [trap(v.premium / split.synergies, 'The cost of getting there has to be earned back too.'), trap(v.premium / net, 'The cost of getting there does not shrink with the savings. Add it to the premium.')] }),
      ],
      hints: ['The sellers get the premium for certain. The buyer gets the savings, if they come.', `All of the savings are worth ${usd(split.synergies)}. The premium and the cost of getting there come to ${usd(v.premium + v.once)}.`],
      solution: solution(`${good ? `They gain ${usd(split.buyer)}, and it takes ${pct(v.part)} of the savings to be even.` : `They lose ${usd(-split.buyer)}. Even if everything arrives, it takes ${pct(v.part)} of the plan to be even.`}`, [
        step('What the savings are worth.', `${usd(v.save)} * (1 - 25%) // ${pct(v.rate)} = ${usd(split.synergies)}`), step('Less the cost of getting them.', `${usd(split.synergies)} - ${usd(v.once)} = ${usd(net)}`), step('The premium.', `${usd(v.market + v.premium)} - ${usd(v.market)} = ${usd(v.premium)}`), step('What is left for the buyer’s side.', `${usd(net)} - ${usd(v.premium)} = ${usd(split.buyer)}`),
        step('To be even, the savings have to pay for the premium and for the work.', `(${usd(v.premium)} + ${usd(v.once)}) // ${usd(split.synergies)} = ${pct(v.part)}`),
      ], PAID, `The savings are worth ${usd(split.synergies)}, and it costs ${usd(v.once)} to get them. The premium is ${usd(v.premium)}. So the buyer’s shareholders ${good ? `gain ${usd(split.buyer)} if everything arrives, and nothing if only ${pct(v.part)} of it does.` : `lose ${usd(-split.buyer)} even if everything arrives.`} The sellers have their premium either way.`),
      seconds: 140,
    };
  }),

  drill('ma.synergy/kind', 'Lower costs, more sales, or neither?', [1], (rng) => {
    const cards = deal(rng, SAID, { cost: rng.pick([2, 3]), sales: 2, none: 2 });
    return {
      kind: 'sort', prompt: `${rng.pick([`The boss of ${companyName(rng)} explains to investors why the deal is worth it.`, `These lines come from a press release about ${companyName(rng)}’s new deal.`])} Which of them is about lower costs, which about extra sales, and which is no gain from being together?`,
      bins: [{ id: 'cost', label: 'Costs go down' }, { id: 'sales', label: 'Sales go up' }, { id: 'none', label: 'Neither' }], cards,
      hints: ['Ask what the two can do together that neither could do alone.', 'Then ask who decides: the company itself, or its customers?'],
      solution: solution('A synergy is profit that the two could not make apart. Lower costs are up to the buyer, and extra sales are up to the customers.', cardSteps(cards), 'Lower costs are in the buyer’s own hands, so people count most of them. Extra sales need customers, so people count less.', 'I ask whether the two could have done it apart. If they could, it is no synergy. If it lowers costs, I would count most of it, because the buyer decides. If it needs customers to buy more, I would count the profit on part of it.'),
      seconds: 60,
    };
  }),

  drill('ma.synergy/sales', 'How much are extra sales worth?', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 2) {
      const v = draw(rng, (r) => ({ sales: r.step(20, 160, 10), margin: r.pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6]), odds: r.pick([0.25, 0.4, 0.5, 0.6]) }), (v) => whole(v.sales * v.margin, v.sales * v.margin * v.odds, v.sales * v.margin * v.odds * KEEP * 2));
      const profit = v.sales * v.margin, sure = profit * v.odds, after = sure * KEEP;
      return {
        kind: 'number', prompt: `The boss of ${a} says that the deal with ${b} brings ${usd(v.sales)} a year of extra sales. ${pct(v.margin)} of a dollar of sales is left after making and delivering the product. You believe ${v.odds === 0.5 ? 'half' : pct(v.odds)} of it. The tax rate is 25%. How much goes into the model?`,
        fields: [
          blank('profit', 'Profit on the extra sales, before tax', profit, 'usdm', { traps: [trap(v.sales, 'That is revenue. Most of it goes out again as costs.'), trap(v.sales * (1 - v.margin), 'Those are the costs. The profit is the rest.')] }),
          blank('sure', 'The part you believe', sure, 'usdm', { traps: [trap(v.sales * v.odds, 'That is still revenue. Take the profit on it.')] }),
          blank('after', 'After tax', after, 'usdm', { traps: [trap(sure * TAX, 'That is the tax. What is left is the other 75%.'), trap(profit * KEEP, 'That is after tax if all of the sales come. You only believe a part.')] }),
        ],
        hints: ['Go from sales to profit first. Then ask how sure you are.', `${pct(v.margin)} of ${usd(v.sales)} is ${usd(profit)}.`],
        solution: solution(`${usd(after)} a year after tax, out of ${usd(v.sales)} of sales.`, [step('Only the profit on the sales counts.', `${usd(v.sales)} * ${pct(v.margin)} = ${usd(profit)}`), step('Count the part you believe.', `${usd(profit)} * ${pct(v.odds)} = ${usd(sure)}`), step('Then tax.', `${usd(sure)} * (1 - 25%) = ${usd(after)}`)],
          'Extra sales bring extra costs, and customers have to agree. Take the margin, then the odds, then the tax.', `${usd(v.sales)} of sales at a ${pct(v.margin)} margin is ${usd(profit)} of profit. I believe ${pct(v.odds)} of it, so ${usd(sure)}, or ${usd(after)} after tax. I would also show the deal without any of it.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ customers: r.pick([400, 500, 800, 1000, 1200, 1500, 2000, 2500, 4000]), each: r.pick([0.02, 0.025, 0.04, 0.05, 0.08, 0.1, 0.2]), need: r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), past: r.pick([0.05, 0.08, 0.1, 0.15]), margin: r.pick([0.3, 0.4, 0.5, 0.6]) }), (v) => { const s = v.customers * v.each * v.need; return whole(s, v.customers * v.each * v.past * 2, v.customers * v.each * v.past * v.margin * 4) && s >= 5 && s <= 90 && v.past <= v.need / 2; });
    const sales = v.customers * v.each * v.need, real = v.customers * v.each * v.past, profit = real * v.margin, after = profit * KEEP;
    return {
      kind: 'number', prompt: `${a} has ${v.customers.toLocaleString('en-US')} customers. None of them buys what ${b} makes, and a typical order would be ${dollars(v.each)} a year. The boss promises ${usd(sales)} a year of extra sales. The last time the sales team had something new to offer, ${pct(v.past)} of the customers took it. The margin is ${pct(v.margin)} and the tax rate is 25%. What does the promise need, and what would you put in the model?`,
      fields: [
        blank('need', 'Part of the customers that has to say yes', v.need, 'pct', { traps: [trap(v.past, 'That is what happened the last time. What does the promise need?')] }),
        blank('sales', 'Sales, if it goes like the last time', real, 'usdm', { traps: [trap(sales * v.past, 'Take that part of the customers, and not of the promise.')] }),
        blank('after', 'Profit on those, after tax', after, 'usdm', { decimals: 2, traps: [trap(profit, 'That is before tax.'), trap(real * KEEP, 'You taxed the sales. Take the profit on them first.')] }),
      ],
      hints: ['How many orders of that size does it take to reach the promise?', `${usd(sales)} is ${(v.customers * v.need).toLocaleString('en-US')} orders. How does that compare with ${v.customers.toLocaleString('en-US')} customers?`],
      solution: solution(`It needs ${pct(v.need)} of the customers. At ${pct(v.past)} it is ${usd(real)} of sales, and ${usd(after)} of profit after tax.`, [
        step('What the promise needs.', `${usd(sales)} // ${dollars(v.each)} = ${(v.customers * v.need).toLocaleString('en-US')}, ${(v.customers * v.need).toLocaleString('en-US')} // ${v.customers.toLocaleString('en-US')} = ${pct(v.need)}`),
        step('What happened the last time.', `${pct(v.past)} * ${v.customers.toLocaleString('en-US')} = ${(v.customers * v.past).toLocaleString('en-US')}, ${(v.customers * v.past).toLocaleString('en-US')} * ${dollars(v.each)} = ${usd(real)}`),
        step('The profit on that, after tax.', `${usd(real)} * ${pct(v.margin)} * (1 - 25%) = ${usd(after)}`),
      ], 'Break a promise about sales into customers, orders and prices. Then ask whether that has ever happened.', `For ${usd(sales)}, ${pct(v.need)} of the customers have to say yes. The last time it was ${pct(v.past)}. So I would model ${usd(real)} of sales, which is about ${usd(roundTo(after, 1))} after tax, and show the boss’s number next to it.`),
      seconds: 130,
    };
  }),

  drill('ma.synergy/who-gains', 'Cash or shares: who gets the gain?', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    const v = draw(rng, (r) => { const own = r.pick([0.1, 0.2, 0.25, 0.4]), price = r.step(60, 900, 20), prem = r.pick([0.2, 0.25, 0.4, 0.5]), worth = r.step(20, 400, 10), share = r.pick([10, 15, 20, 25, 30, 40, 50]); return { own, price, prem, worth, share, theirs: price / (1 + prem), mine: (price * (1 - own)) / own }; },
      (v) => whole(v.theirs, v.mine, v.price / v.share, v.mine / v.share, v.own * (v.mine + v.theirs + v.worth), v.own * (v.mine + v.theirs)) && v.worth > 0.6 * (v.price - v.theirs) && v.worth < 3 * (v.price - v.theirs) && Math.abs(v.worth - (v.price - v.theirs)) >= 10 && v.mine >= v.price);
    const split = (kind: 'cash' | 'stock', worth: number) => valueSplit(run({ buyer: { netIncome: v.mine / 15, shares: v.mine / v.share, price: v.share }, target: { netIncome: v.theirs / 15, shares: 10, price: v.theirs / 10 }, offer: { total: v.price }, mix: { [kind]: 1 }, cashRate: 0.03, synergies: { yearly: (worth * 0.1) / KEEP } }), 0.1);
    const c = split('cash', v.worth), s = split('stock', v.worth), c0 = split('cash', 0), s0 = split('stock', 0), premium = v.price - v.theirs, fresh = v.price / v.share, all = v.mine / v.share + fresh, both = v.mine + v.theirs + v.worth, money = (x: number, traps: Parameters<typeof ask>[2] = {}) => ask(x, 'usdm', { decimals: 0, ...traps });
    const intro = `${a} is worth ${usd(v.mine)}, which is ${sh(v.mine / v.share)} shares at ${ps(v.share)}. It pays ${usd(v.price)} for ${b}, which was worth ${usd(v.theirs)}. Together they would be worth ${usd(v.worth)} more than apart.`;
    if (level === 2) return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${intro} Who gets that gain if it pays in cash, and who if it pays in new shares? Write a loss with a minus.`,
      head: ['$ in millions', 'In cash', 'In shares'],
      rows: [
        { label: 'What the target’s holders get', cells: [v.price, money(v.price + s.target - premium, { traps: [trap(v.price, 'That is what the shares are worth on the first day. Once the gain is there, their part of the company is worth more.'), trap(v.own * (v.mine + v.price + v.worth), 'Add up what the two are really worth: the target counts at its own value, and not at the price.')] })] },
        { label: 'Their gain', cells: [money(c.target), money(s.target, { traps: [trap(premium, 'That is the gain in cash. With shares they also own a part of what comes later.')] })] },
        { label: 'Gain of the buyer’s holders', cells: [money(c.buyer, { traps: [trap(v.worth, 'The sellers got the premium, so take that off.')] }), money(s.buyer, { traps: [trap(v.worth, 'The target’s holders own a part of the company now.'), trap(c.buyer, 'That is in cash. In shares the target’s holders own a part of the result, good or bad.')] })] },
        { label: 'Both together', total: true, cells: [v.worth, v.worth] },
      ],
      hints: ['In cash the sellers take their money and leave. In shares they own a part of the new company.', `It takes ${sh(fresh)} new shares, so the sellers own ${pct(v.own)} of a company worth ${usd(both)}.`],
      solution: solution(`In cash the sellers gain ${usd(c.target)} and the buyer’s holders ${usd(c.buyer)}. In shares it is ${usd(s.target)} and ${usd(s.buyer)}.`, [
        step('In cash, the sellers gain the premium.', `${usd(v.price)} - ${usd(v.theirs)} = ${usd(premium)}`), step(c.buyer > 0 ? 'The rest of the gain stays with the buyer.' : 'The premium is larger than the whole gain, so the buyer loses the difference.', `${usd(v.worth)} - ${usd(premium)} = ${usd(c.buyer)}`), step('In shares, the sellers own a part of the company.', `${usd(v.price)} // ${ps(v.share)} = ${sh(fresh)}, ${sh(fresh)} // ${sh(all)} = ${pct(v.own)}`),
        step('What that part is worth once the gain is there.', `${usd(v.mine)} + ${usd(v.theirs)} + ${usd(v.worth)} = ${usd(both)}, ${pct(v.own)} * ${usd(both)} = ${usd(v.own * both)}`), step('Their gain, and what is left for the buyer’s holders.', `${usd(v.own * both)} - ${usd(v.theirs)} = ${usd(s.target)}, ${usd(v.worth)} - ${usd(s.target)} = ${usd(s.buyer)}`),
      ], 'Cash pays the sellers a fixed amount. Shares give them a part of whatever happens next, good or bad.', `In cash the sellers take ${usd(c.target)} ${c.buyer > 0 ? `and the buyer keeps ${usd(c.buyer)}, if it arrives. In shares the sellers own ${pct(v.own)} of everything, so they gain ${usd(s.target)} and the buyer’s side ${usd(s.buyer)}. The more sure the buyer is of the gain, the more it should pay in cash.` : `and the whole gain is only ${usd(v.worth)}, so the buyer’s side loses ${usd(-c.buyer)} even if all of it arrives. In shares the sellers own ${pct(v.own)} of everything, so they gain ${usd(s.target)} and the buyer’s side loses ${usd(-s.buyer)}. Paying in shares only splits the loss. The premium is too high.`}`),
      seconds: 150,
    };
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${intro} But that is only a plan. What does each side gain if the plan works, and what if none of it arrives? Write a loss with a minus.`,
      head: ['$ in millions', 'In cash', 'In shares'],
      rows: [
        { label: 'If it works', head: true, cells: ['', ''] },
        { label: 'Target’s holders', cells: [money(c.target), money(s.target, { traps: [trap(premium, 'With shares they also own a part of what comes later.')] })] }, { label: 'Buyer’s holders', cells: [money(c.buyer), money(s.buyer, { traps: [trap(c.buyer, 'That is the gain in cash.')] })] },
        { label: 'If nothing arrives', head: true, cells: ['', ''] },
        { label: 'Target’s holders', cells: [money(c0.target, { traps: [trap(0, 'They were paid in cash on the first day. Nobody takes that back.')] }), money(s0.target, { traps: [trap(premium, 'Their shares are worth less than on paper, because the premium was paid out of nothing.')] })] },
        { label: 'Buyer’s holders', cells: [money(c0.buyer, { traps: [trap(-c0.buyer, 'They paid it, so it is a loss.'), trap(0, 'They paid more than the target was worth.')] }), money(s0.buyer, { traps: [trap(-s0.buyer, 'It is a loss, so it needs a minus.'), trap(c0.buyer, 'In shares, the target’s holders carry a part of the loss.')] })] },
      ],
      hints: ['In cash the sellers have their money whatever happens. In shares they are owners, so they gain and lose with everybody else.', `The sellers own ${pct(v.own)}. That is ${pct(v.own)} of ${usd(both)} if it works, and of ${usd(both - v.worth)} if it does not.`],
      solution: solution(`If nothing arrives, the buyer’s holders lose ${usd(-c0.buyer)} in cash and ${usd(-s0.buyer)} in shares.`, [
        step('It works, in cash: the sellers gain the premium, and the buyer gets the whole gain less that premium.', `${usd(v.price)} - ${usd(v.theirs)} = ${usd(premium)}, ${usd(v.worth)} - ${usd(premium)} = ${usd(c.buyer)}`), step(`It works, in shares: the sellers own ${pct(v.own)} of everything.`, `${pct(v.own)} * ${usd(both)} - ${usd(v.theirs)} = ${usd(s.target)}, ${usd(v.worth)} - ${usd(s.target)} = ${usd(s.buyer)}`),
        step(`Nothing arrives, in cash: the sellers keep their premium of ${usd(premium)}, and the buyer’s holders have lost it.`), step('Nothing arrives, in shares: the sellers own a part of less. What they still gain, the buyer’s holders lose.', `${pct(v.own)} * ${usd(both - v.worth)} - ${usd(v.theirs)} = ${usd(s0.target)}`),
      ], 'Cash pays the sellers a fixed amount. Shares give them a part of whatever happens next, good or bad.', `In cash the buyer’s side carries all of the risk: ${c.buyer > 0 ? usd(c.buyer) : `a loss of ${usd(-c.buyer)} even`} if it works, and a loss of ${usd(-c0.buyer)} if it does not. In shares the sellers carry ${pct(v.own)} of it. So when a buyer insists on paying in stock, sellers ask how sure it is of its plan.`),
      seconds: 190,
    };
  }),

  drill('ma.synergy/believe', 'Which saving is hard to believe?', [2], (rng) => {
    const [a, b] = companyNames(rng, 2), places = rng.some(PLACES, 4), odd = rng.int(0, 3);
    const lines = places.map((p, i) => { const spend = rng.pick(p.spend), part = i === odd ? rng.pick(p.bad) : rng.pick(p.part), save = roundTo(spend * part, 1), real = save / spend; return { p, spend, save, why: i === odd ? p.why(usd(save), pct(roundTo(real, 2)), usd(spend)) : p.fine(usd(save), pct(roundTo(real, 3))) }; });
    const order = [...lines].sort((x, y) => y.spend - x.spend), total = lines.reduce((s, l) => s + l.save, 0), bad = lines[odd];
    return {
      kind: 'choice', prompt: `${a} wants to buy ${b} and has written down what it will save there every year. One line is hard to believe. Which one would you ask about first?`,
      show: [{ type: 'table', head: ['', 'Spent today', 'To be saved'], rows: [...order.map((l) => [l.p.name, usd(l.spend), usd(l.save)]), ['Together', usd(order.reduce((s, l) => s + l.spend, 0)), usd(total)]], totals: [order.length] }],
      options: options(bad.p.name, bad.why, order.filter((l) => l !== bad).map((l) => [l.p.name, l.why])),
      hints: ['Divide each saving by what is spent there today.', 'Then ask who would do the work, or where the goods would come from, if that much were gone.'],
      solution: solution(`${bad.p.name}.`, order.map((l) => step(`**${l.p.name}.** ${l.why}`, l.save <= l.spend ? `${usd(l.save)} // ${usd(l.spend)} = ${pct(roundTo(l.save / l.spend, 3))}` : undefined)), 'Savings come out of costs. Hold each one against what is spent there, and ask who does the work afterward.', `I would hold each line against what is spent there today. ${bad.why} Without that line the plan saves ${usd(roundTo(total - bad.save, 1))} instead of ${usd(total)}.`),
      seconds: 70,
    };
  }),

  drill('ma.synergy/out-loud', 'Say it: is that enough?', [2, 3], (rng, level) => {
    const v = draw(rng, (r) => { const save = r.step(12, 80, 4), rate = r.pick([0.08, 0.1, 0.125]), once = r.step(5, 60, 5), premium = r.step(40, 500, 10), sales = r.pick([20, 30, 40, 50, 60]), margin = r.pick([0.3, 0.4, 0.5]); return { save, rate, once, premium, sales, margin, worth: (save * KEEP) / rate }; },
      (v) => whole(v.save * KEEP, v.worth, v.sales * v.margin, v.sales * v.margin * 0.5 * KEEP * 2, (v.sales * v.margin * 0.5 * KEEP) / v.rate) && v.once >= 0.4 * v.save * KEEP && v.once <= 1.6 * v.save * KEEP && Math.abs(v.worth - v.once - v.premium) >= 10 && (v.worth - v.once) / v.premium > 0.6 && (v.worth - v.once) / v.premium < 1.6);
    const name = companyName(rng), after = v.save * KEEP, net = v.worth - v.once, good = net > v.premium, gap = Math.abs(net - v.premium), extra = v.sales * v.margin, half = extra * 0.5 * KEEP, more = half / v.rate, then = net + more > v.premium;
    const points = [
      { id: 'tax', text: `Takes the tax off: ${usd(v.save)} a year is ${usd(after)} after tax.`, must: true }, { id: 'value', text: `Turns the yearly amount into one value: ${usd(after)} at ${pct(v.rate)} is ${usd(v.worth)}.`, must: true },
      { id: 'cost', text: `Takes off the ${usd(v.once)} it costs to get there, which leaves ${usd(net)}.` }, { id: 'compare', text: `Compares that with the premium of ${usd(v.premium)} and says ${good ? 'yes' : 'no'}, by ${usd(gap)}.`, must: true },
    ];
    if (level === 2) return {
      kind: 'recall', prompt: `The interviewer says: “${name} pays a premium of ${usd(v.premium)} and expects to save ${usd(v.save)} a year. Getting there costs ${usd(v.once)} after tax. Is that enough?” Take a tax rate of 25% and a return of ${pct(v.rate)}. Say your answer out loud, then check it.`,
      points: [...points, { id: 'risk', text: 'Says that the premium is certain and the savings are a plan.' }], talk: 40,
      follow: [{ ask: 'What if only two thirds of the savings arrive?', answer: `Then they are worth ${usd(roundTo((v.worth * 2) / 3, 0))} before the cost of getting there. Take off ${usd(v.once)} and compare again with ${usd(v.premium)}. The cost of getting there stays the same.` }, { ask: 'Is there a quicker way?', answer: 'People multiply the savings by an EBITDA multiple. At 8 times you take the savings before tax and multiply by 8. It is rough, and it still needs the cost of getting there taken off.' }],
      hints: ['The premium is paid once and the savings come every year. Turn the savings into one value first.', `After tax it is ${usd(after)} a year. Divide by ${pct(v.rate)}.`],
      solution: solution(`${good ? 'Yes' : 'No'}. The savings are worth ${usd(net)} after what it costs to get them, against a premium of ${usd(v.premium)}.`, [step('After tax.', `${usd(v.save)} * (1 - 25%) = ${usd(after)}`), step('As one value.', `${usd(after)} // ${pct(v.rate)} = ${usd(v.worth)}`), step('Less the cost of getting there.', `${usd(v.worth)} - ${usd(v.once)} = ${usd(net)}`), step('Against the premium.', `${usd(net)} - ${usd(v.premium)} = ${usd(net - v.premium)}`)],
        PAID, `${good ? 'Yes, if all of it arrives' : 'No'}. ${usd(v.save)} a year is ${usd(after)} after tax. At ${an(pct(v.rate))} return that is worth ${usd(v.worth)}, and ${usd(net)} after paying for the work. The premium is ${usd(v.premium)}, so the buyer’s shareholders ${good ? `are ${usd(gap)} ahead` : `are ${usd(gap)} behind`}. The sellers have their money either way.`),
      seconds: 90,
    };
    return {
      kind: 'recall', prompt: `The interviewer says: “${name} pays a premium of ${usd(v.premium)}. It expects to save ${usd(v.save)} a year, and to sell ${usd(v.sales)} a year more at a margin of ${pct(v.margin)}. Getting there costs ${usd(v.once)} after tax. Is it worth it?” Take a tax rate of 25% and a return of ${pct(v.rate)}. Say your answer out loud, then check it.`,
      points: [...points.slice(0, 3), { id: 'compare', text: `Says where the deal stands on the savings alone: ${good ? `${usd(gap)} ahead` : `${usd(gap)} short`} against the premium of ${usd(v.premium)}.`, must: true }, { id: 'margin', text: `Counts only the profit on the extra sales: ${usd(extra)} before tax.`, must: true }, { id: 'odds', text: `Counts only a part of it, because customers have to say yes. Half would add about ${usd(more)}.` }], talk: 60,
      follow: [{ ask: 'Which of the two numbers would you defend in front of a board?', answer: 'The savings, because the buyer decides whether they happen. I would show the extra sales on a separate line, so that anybody can take them out.' }, { ask: 'The boss wants all of the extra sales in the model. What do you do?', answer: 'I would show two cases next to each other, one with them and one without, and write down what has to be true for each.' }],
      hints: ['Do the savings first, the way you would without the sales. Then add a careful amount for the sales.', `The savings are worth ${usd(net)} after what they cost. ${usd(v.sales)} of sales is ${usd(extra)} of profit before tax.`],
      solution: solution(`On the savings alone it is ${usd(gap)} ${good ? 'ahead' : 'short'}. Half of the extra sales would add about ${usd(more)}${good ? '' : then ? ', which is enough' : ', which is not enough'}.`, [
        step('The savings, after tax and as one value.', `${usd(v.save)} * (1 - 25%) // ${pct(v.rate)} = ${usd(v.worth)}`), step('Less the cost of getting there, against the premium.', `${usd(v.worth)} - ${usd(v.once)} - ${usd(v.premium)} = ${usd(net - v.premium)}`),
        step('The profit on the extra sales, and half of it after tax.', `${usd(v.sales)} * ${pct(v.margin)} = ${usd(extra)}, ${usd(extra)} * 50% * (1 - 25%) = ${usd(half)}`), step('As one value.', `${usd(half)} // ${pct(v.rate)} = ${usd(more)}`),
      ], 'Judge a deal on the savings first. Extra sales are a bonus that you show on its own line.', `On the savings alone: ${usd(after)} a year after tax is worth ${usd(v.worth)}, less ${usd(v.once)} to get there, against a premium of ${usd(v.premium)}. That is ${usd(gap)} ${good ? 'ahead' : 'short'}. The extra sales are only ${usd(extra)} of profit, and I would count half of that, about ${usd(more)} of value. ${good ? 'So it works without them, and they are a bonus.' : then ? 'So the deal only works if customers buy more, and the client should know that.' : 'So it is too expensive even with them.'}`),
      seconds: 120,
    };
  }),
];
