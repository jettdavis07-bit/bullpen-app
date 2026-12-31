/** What a producer is worth, well by well: what goes into a NAV and in which order, a value for one share, cash that fades for good, what a higher rate does, wells that wait their turn, which oil price to use, and working backward from the share price. */
import { closeTheGap, inventory, navFromParts, priceLever } from '~/finance/energy/nav';
import { annuity, perpetuity, presentValue } from '~/finance/tvm';
import { drill, fact, facts, many, pct, plain, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { addsUp, ask, blank, cardSteps, daily, deal, draw, each, mx, producer, usd, whole, type Card } from './_kit';

const RATE = 0.1;
const lower = (s: string): string => s[0].toLowerCase() + s.slice(1);
const field = (s: string): string => s.split(' in ')[1];

const PARTS: Card[] = [
  ['What the flowing wells will bring in until they are empty', 'plus', 'This is the first line of every NAV.'],
  ['Wells nobody has drilled yet, after what they will cost', 'plus', 'They are worth something today, with a haircut for the risk.'],
  ['A pipeline that the company owns', 'plus', 'Somebody would pay for it on its own.'],
  ['Swaps that lock in a price above the futures', 'plus', 'The bank can expect to pay the company, so they are worth something now.'],
  ['Cash in the bank', 'plus', 'It pays back some of the debt, and the rest is left for shareholders.'],
  ['Land next to good wells that is not in the drilling plan', 'plus', 'Add it at what an acre like it sells for.'],
  ['Twenty years of head office', 'minus', 'The wells pay for pumps and crews. Nobody has paid the accountants yet.'],
  ['Plugging the wells once they are finished', 'minus', 'The bill comes later, and it does come.'],
  ['The loan from its banks', 'minus', 'Lenders are paid before shareholders.'],
  ['Bonds that come due in six years', 'minus', 'They are debt today, whenever they come due.'],
  ['Swaps that lock in a price below the futures', 'minus', 'The company can expect to pay the bank.'],
  ['A terminal value', 'out', 'The cash runs until the wells are empty. Then it stops.'],
  ['What the flowing wells once cost to drill', 'out', 'That money is spent. Only what they still bring in counts.'],
  ['The write-down it took last year', 'out', 'That changed the books. The oil is still there.'],
  ['The barrels it sold last year', 'out', 'They are gone. A NAV only looks ahead.'],
  ['Five times this year’s EBITDAX', 'out', 'That is a multiple, which is another way to value the company.'],
];
const STEPS: [text: string, why: string][] = [
  ['Forecast how many barrels the flowing wells still have to give', 'They have a track record, so everybody starts here.'],
  ['Multiply those barrels by an oil price', 'Usually the futures strip for a few years, and then flat.'],
  ['Take off royalties, production taxes and the cost of running the wells', 'What is left is the cash these wells bring in.'],
  ['Discount that cash at about 10%, until the wells are empty', 'So there is no terminal value.'],
  ['Add the wells still to drill, after their cost and a haircut', 'They come on a schedule, and some of them will disappoint.'],
  ['Take off head office, plugging the wells, and net debt', 'All three are paid before shareholders.'],
  ['Divide by the diluted shares', 'That is the value of one share.'],
];

/** A producer whose shares are worth whole or half dollars, with and without the wells still to drill. */
const company = (rng: Parameters<typeof producer>[0]) => draw(rng, (r) => {
  const shares = r.step(40, 150, 10), a = r.step(4, 16, 0.5), b = r.step(4, 20, 1), office = r.step(60, 240, 10), plug = r.step(20, 80, 10), debt = r.step(300, 1400, 50);
  return { shares, office, plug, debt, flowing: a * shares + office + plug + debt, undrilled: b * shares, price: a + b * r.pick([0.25, 0.3, 0.4, 0.5, 0.6]) };
}, (v) => v.undrilled >= 0.3 * v.flowing && v.undrilled <= v.flowing && v.debt >= 0.15 * (v.flowing + v.undrilled) && v.debt <= 0.4 * (v.flowing + v.undrilled) && whole(v.price * 2));

export const drills: Drill[] = [
  drill('energy.nav/parts', 'What goes into a NAV', [1], (rng) => {
    const at = rng.step(56, 88, 1), cards = deal(rng, PARTS, { plus: rng.int(2, 3), minus: 2, out: 2 });
    return {
      kind: 'sort', prompt: `You work out a NAV for ${lower(producer(rng))}, with oil at ${each(at)}. What does each of these do to the value of its shares?`,
      bins: [{ id: 'plus', label: 'Adds' }, { id: 'minus', label: 'Takes off' }, { id: 'out', label: 'Left out' }], cards,
      hints: ['A NAV looks at cash that is still to come, and at who gets it before the shareholders.', 'Money that was spent or earned in the past is left out.'],
      solution: solution('Add what will still bring in cash, take off everybody who is paid first, and leave the past out.', cardSteps(cards), 'What it owns, less what it owes and what it still has to pay for. The wells run until they are empty, so there is no terminal value.', 'I add up what the company owns: flowing wells, wells still to drill, and anything else such as pipelines or good hedges. Then I take off head office, plugging the wells and net debt. There is no terminal value, because the wells run out.'),
      seconds: 55,
    };
  }),

  drill('energy.nav/share', 'From the wells to one share', [1, 2], (rng, level) => {
    const v = company(rng), n = navFromParts({ flowing: v.flowing, undrilled: v.undrilled, overhead: v.office, plugging: v.plug, netDebt: v.debt, shares: v.shares, price: v.price }), off = v.office + v.plug, rest = n.equity - v.undrilled;
    if (level === 1) return {
      kind: 'number', prompt: `These are the parts of a NAV for ${lower(producer(rng))}, all in today’s money. What is one share worth?`,
      show: [facts([fact('Flowing wells', v.flowing, 'usdm'), fact('Undrilled wells, after a haircut', v.undrilled, 'usdm'), fact('Head office', v.office, 'usdm'), fact('Plugging the wells', v.plug, 'usdm'), fact('Net debt', v.debt, 'usdm'), fact('Diluted shares', v.shares, 'shares')])],
      fields: [
        blank('firm', 'For lenders and shareholders', n.firm, 'usdm', { traps: [trap(n.assets, 'Take off head office and plugging. The wells’ own cash has not paid for them.'), trap(n.assets - v.office, 'Plugging the wells comes off as well.'), trap(n.assets - v.plug, 'Head office comes off as well.'), trap(n.assets + off, 'Those are costs. Take them off.')] }),
        blank('equity', 'For shareholders', n.equity, 'usdm', { traps: [trap(n.firm, 'Lenders are paid first. Take off net debt.'), trap(n.assets - v.debt, 'Head office and plugging are missing.'), trap(n.firm + v.debt, 'Net debt comes off here.')] }),
        blank('share', 'For one share', n.perShare, 'ps', { traps: [trap(roundTo(n.assets / v.shares, 2), 'That is the value of the wells. Nobody else has been paid yet.'), trap(roundTo(n.firm / v.shares, 2), 'That stops before the lenders. Take off net debt.'), trap(n.flowingOnly, 'That leaves out the undrilled wells.')] }),
      ],
      hints: ['Everybody who is paid before the shareholders comes off first.', `All the wells together are ${usd(n.assets)}. Head office and plugging take ${usd(off)} of that.`],
      solution: solution(`${each(n.perShare)} for each share.`, [
        step('Add the wells, and take off head office and plugging.', `${usd(v.flowing)} + ${usd(v.undrilled)} - ${usd(v.office)} - ${usd(v.plug)} = ${usd(n.firm)}`), step('Lenders are paid first.', `${usd(n.firm)} - ${usd(v.debt)} = ${usd(n.equity)}`), step('Divide by the diluted shares.', `${usd(n.equity)} / ${plain(v.shares, 0)}m = ${each(n.perShare)}`),
      ], 'Wells, less head office and plugging, less net debt, over diluted shares.', `The wells come to ${usd(n.assets)}. Take off ${usd(off)} for head office and plugging, and then ${usd(v.debt)} of net debt. That leaves ${usd(n.equity)}, or ${each(n.perShare)} for each of ${plain(v.shares, 0)} million shares. I would add that the flowing wells alone are worth only ${each(n.flowingOnly)} a share.`),
      seconds: 70,
    };
    const paid = (v.price - n.flowingOnly) * v.shares;
    return {
      kind: 'grid', unit: 'usdm', prompt: `This is a NAV for ${lower(producer(rng))}, once with all of its wells and once with only the ones that flow today. There are ${plain(v.shares, 0)} million shares, and one trades at ${each(v.price)}. What is a share worth each way? And how much is the market paying for all of the undrilled wells together?`,
      head: ['$ in millions', 'All wells', 'Flowing only'],
      rows: [
        { label: 'Wells', cells: [{ given: n.assets }, { given: v.flowing }] }, { label: 'Head office and plugging', cells: [{ given: -off }, { given: -off }] }, { label: 'Net debt', cells: [{ given: -v.debt }, { given: -v.debt }] },
        { label: 'For shareholders', cells: [ask(n.equity, 'usdm', { traps: [trap(n.firm, 'Take off net debt as well.')] }), ask(rest, 'usdm', { traps: [trap(v.flowing - off, 'Take off net debt as well.')] })] },
        { label: 'One share, in dollars', cells: [ask(n.perShare, 'ps', { traps: [trap(v.price, 'That is what it trades at. What does your NAV say?')] }), ask(n.flowingOnly, 'ps')] },
        { label: 'The market pays for undrilled wells', cells: ['', ask(paid, 'usdm', { traps: [trap(v.price * v.shares, 'That is what all the shares cost. Take off what the flowing wells leave for shareholders.'), trap(v.undrilled, 'That is what your NAV puts on them. What does the market pay?'), trap(n.equity - v.price * v.shares, 'That is the gap between your NAV and the market.')] })] },
      ],
      hints: ['What a share costs above the value of the flowing wells is paid for the undrilled ones.', `Without a new well a share is worth ${each(n.flowingOnly)}. It trades at ${each(v.price)}.`],
      solution: solution(`${each(n.perShare)} with all wells and ${each(n.flowingOnly)} with the flowing ones. The market pays ${usd(paid)} for the undrilled wells.`, [
        step('All wells.', `(${usd(n.assets)} - ${usd(off)} - ${usd(v.debt)}) / ${plain(v.shares, 0)}m = ${each(n.perShare)}`), step('Only the flowing ones.', `(${usd(v.flowing)} - ${usd(off)} - ${usd(v.debt)}) / ${plain(v.shares, 0)}m = ${each(n.flowingOnly)}`), step('What the price has on top of that belongs to the undrilled wells.', `(${each(v.price)} - ${each(n.flowingOnly)}) * ${plain(v.shares, 0)}m = ${usd(paid)}`),
      ], 'Value the flowing wells first. What the share price has on top of that is what the market pays for wells nobody has drilled.', `The flowing wells alone make a share worth ${each(n.flowingOnly)}, and it trades at ${each(v.price)}. So buyers pay ${each(v.price - n.flowingOnly)} a share for the undrilled wells, or ${usd(paid)} in all. My NAV puts ${usd(v.undrilled)} on them. The argument is about how many get drilled, how soon, and at what oil price.`),
      seconds: 110,
    };
  }),

  drill('energy.nav/order', 'A NAV, step by step', [1], (rng) => {
    const without = rng.int(0, STEPS.length - 2), some = STEPS.filter((_, i) => i !== without);
    return {
      kind: 'order', prompt: `“Walk me through a NAV.” You take ${lower(producer(rng))} that makes ${daily(rng.step(20_000, 120_000, 5000), 'boe')} as your example. In which order do you say these?`,
      first: 'Said first', last: 'Said last', items: some.map(([text]) => text),
      hints: ['Start with the wells that flow today, and turn their barrels into cash.', 'Shares come at the very end, after everybody else is paid.'],
      solution: solution('Flowing wells, then undrilled wells, then everybody who is paid before the shareholders, then the shares.', some.map(([text, why]) => step(`**${text}.** ${why}`)), 'Barrels, price, costs, discount. Add the undrilled wells, take off what comes first, divide by shares.', 'I start with the wells flowing today. I forecast the barrels, put a price on them, take off royalties, production taxes and running costs, and discount the cash at about 10% until the wells are empty. Then I add the wells still to drill, after their cost and with a haircut. I take off head office, plugging and net debt, and divide by diluted shares.'),
      seconds: 50,
    };
  }),

  drill('energy.nav/shrink', 'Cash that fades', [1, 2, 3], (rng, level) => {
    const place = field(producer(rng));
    if (level === 1) {
      const v = draw(rng, (r) => ({ cash: r.step(60, 600, 10), fall: r.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4]) }), (v) => whole(v.cash / (RATE + v.fall))), worth = perpetuity(v.cash, RATE, { growth: -v.fall }), times = worth / v.cash;
      return {
        kind: 'number', prompt: `The flowing wells of a producer in ${place} will bring in ${usd(v.cash)} in the next year, after all their costs. From then on that falls ${pct(v.fall)} every year. Each year’s cash comes at its end, and a buyer wants ${pct(RATE)} a year. What are the wells worth today, and how many times next year’s cash is that?`,
        fields: [
          blank('worth', 'Worth today', worth, 'usdm', { traps: [trap(v.cash / RATE, 'That would be right if the cash never fell. Add the decline to the rate.'), trap(v.cash / v.fall, 'That is the decline alone. Add the 10% that the buyer wants.'), trap(v.cash * (1 - v.fall) / (RATE + v.fall), `The ${usd(v.cash)} is next year’s cash already. It does not fall first.`)] }),
          blank('times', 'Times next year’s cash', times, 'x', { decimals: 1, traps: [trap(1 / RATE, 'That is for cash that never falls.')] }),
        ],
        hints: ['Cash that grows forever is worth next year’s cash over the rate less the growth. Here it shrinks.', `The buyer wants ${pct(RATE)}, and the wells lose ${pct(v.fall)} a year. Together that is ${pct(RATE + v.fall)}.`],
        solution: solution(`${usd(worth)}, which is ${mx(roundTo(times, 1))} next year’s cash.`, [step('Divide by the rate and the decline together.', `${usd(v.cash)} / (${pct(RATE)} + ${pct(v.fall)}) = ${usd(worth)}`), step('Over next year’s cash.', `${usd(worth)} / ${usd(v.cash)} = ${mx(roundTo(times, 1))}`)],
          'Cash that falls at a steady rate is worth next year’s cash over the discount rate plus the decline.', `I divide next year’s cash by the discount rate plus the decline. That is ${usd(v.cash)} over ${pct(RATE + v.fall)}, so ${usd(worth)}, or ${mx(roundTo(times, 1))} next year’s cash. It is a quick check on a model that runs for thirty years. Real wells fall faster at first and slower later.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const fall = r.pick([0.1, 0.15, 0.2, 0.25, 0.3]); return { cash: r.step(60, 480, 20), fall, real: roundTo(fall + r.pick([0.05, 0.1, 0.15]), 4) }; }, (v) => whole(v.cash / (RATE + v.fall), v.cash / (RATE + v.real))), asks = perpetuity(v.cash, RATE, { growth: -v.fall }), worth = perpetuity(v.cash, RATE, { growth: -v.real }), both = v.cash / asks;
      return {
        kind: 'number', prompt: `A seller asks ${usd(asks)} for flowing wells in ${place} that will bring in ${usd(v.cash)} in the next year, after all their costs. You want ${pct(RATE)} a year. Say the cash falls by the same percentage every year, and each year’s cash comes at its end. What decline does that price assume? Your engineer expects ${pct(v.real)} a year. What are the wells worth then?`,
        fields: [
          blank('fall', 'Decline in the asking price, in percent', v.fall, 'pct', { traps: [trap(both, `That is the decline and your ${pct(RATE)} together.`), trap(both + RATE, `Take the ${pct(RATE)} off. Do not add it.`)] }),
          blank('worth', 'Worth with your engineer’s number', worth, 'usdm', { traps: [trap(roundTo(v.cash / v.real, 1), `Add your ${pct(RATE)} to the decline.`), trap(asks, 'That is what the seller asks.')] }),
        ],
        hints: ['Next year’s cash over the price is the rate and the decline together.', `${usd(v.cash)} over ${usd(asks)} is ${pct(both)}. ${pct(RATE)} of that is what you want to earn.`],
        solution: solution(`The price assumes ${pct(v.fall)} a year. With ${pct(v.real)} the wells are worth ${usd(worth)}.`, [step('Next year’s cash over the price.', `${usd(v.cash)} / ${usd(asks)} = ${pct(both)}`), step('Take off what you want to earn.', `${pct(both)} - ${pct(RATE)} = ${pct(v.fall)}`), step('Now with the engineer’s decline.', `${usd(v.cash)} / (${pct(RATE)} + ${pct(v.real)}) = ${usd(worth)}`)],
          'Turn a price around and it tells you what decline the seller has in mind.', `At ${usd(asks)} the first year of cash is ${pct(both)} of the price. I want ${pct(RATE)}, so the price only works if the wells fall ${pct(v.fall)} a year. My engineer says ${pct(v.real)}, and then they are worth ${usd(worth)}. That is ${usd(asks - worth)} less. So the talk with the seller is about the decline, and I would ask for the production of each well.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => ({ cash: r.step(100, 600, 50), fall: r.pick([0.12, 0.15, 0.18, 0.2, 0.25, 0.3]), grow: r.pick([0.01, 0.02, 0.03]) }), (v) => whole(v.cash / (RATE + v.fall))), worth = perpetuity(v.cash, RATE, { growth: -v.fall }), five = annuity(v.cash, RATE, 5, { growth: -v.fall }), last = v.cash * (1 - v.fall) ** 4, later = presentValue(perpetuity(last * (1 + v.grow), RATE, { growth: v.grow }), RATE, 5), wrong = five + later, over = wrong / worth - 1;
    return {
      kind: 'number', prompt: `The flowing wells of a producer in ${place} will bring in ${usd(v.cash)} in the next year, and that falls ${pct(v.fall)} every year after. An analyst values them like any other company: five years of that cash, and from then on ${pct(v.grow)} growth for good. Use ${pct(RATE)} a year, with each year’s cash at its end. What are the wells worth, what does the analyst get, and how far off is that? You may need a calculator.`,
      fields: [
        blank('worth', 'Run until they are empty', worth, 'usdm', { traps: [trap(v.cash / RATE, 'That is cash that never falls.')] }),
        blank('five', 'Analyst: the five years', five, 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap(annuity(v.cash, RATE, 5), 'That is the same cash every year. It falls.')] }),
        blank('later', 'Analyst: everything after', later, 'usdm', { decimals: 1, within: { rel: 0.015 }, traps: [trap(roundTo(later * 1.1 ** 5, 1), 'That is its value in five years. Bring it back to today.')] }),
        blank('over', 'Too high by, in percent', over, 'pct', { decimals: 0, within: { abs: 0.015 }, traps: [trap(1 - worth / wrong, 'Measure it against the right value.')] }),
      ],
      hints: ['The right way needs one division: next year’s cash over the rate plus the decline.', `In year five the wells bring in ${usd(roundTo(last, 1))}. The analyst lets that grow ${pct(v.grow)} a year forever.`],
      solution: solution(`The wells are worth ${usd(worth)}. The analyst gets ${usd(roundTo(wrong, 1))}, which is ${pct(roundTo(over, 2))} too high.`, [
        step('The right way.', `${usd(v.cash)} / (${pct(RATE)} + ${pct(v.fall)}) = ${usd(worth)}`), step('The analyst’s five years.', `${usd(worth)} * (1 - (${plain(1 - v.fall, 2)} / 1.1)^5) = ${usd(roundTo(five, 1))}`), step('Cash in year five.', `${usd(v.cash)} * ${plain(1 - v.fall, 2)}^4 = ${usd(roundTo(last, 1))}`), step('With growth from there, brought back to today.', `${usd(roundTo(last, 1))} * ${plain(1 + v.grow, 2)} / (${pct(RATE)} - ${pct(v.grow)}) / 1.1^5 = ${usd(roundTo(later, 1))}`), step('Against the right value.', `${usd(roundTo(wrong, 1))} / ${usd(worth)} - 1 = ${pct(roundTo(over, 2))}`),
      ], 'An oil field runs out. Run the cash until it stops, and never add a terminal value.', `Run to the end, the wells are worth ${usd(worth)}. Five years and a terminal value give ${usd(roundTo(wrong, 1))}. The mistake is all in the ending: it takes a field that loses ${pct(v.fall)} a year and has it grow for good.`),
      seconds: 200,
    };
  }),

  drill('energy.nav/rate', 'What a higher rate takes away', [3], (rng) => {
    const v = draw(rng, (r) => ({ cash: r.step(60, 400, 10), fall: r.pick([0.15, 0.2, 0.25, 0.3]), lump: r.step(100, 800, 50), years: r.pick([6, 7, 8, 9, 10]) }), (v) => whole(v.cash / (0.1 + v.fall)) && 1 - (1.1 / 1.2) ** v.years >= 0.1 / (0.2 + v.fall) + 0.12);
    const flow = [0.1, 0.2].map((r) => perpetuity(v.cash, r, { growth: -v.fall })), late = [0.1, 0.2].map((r) => presentValue(v.lump, r, v.years)), a = 1 - flow[1] / flow[0], b = 1 - late[1] / late[0];
    return {
      kind: 'grid', unit: 'usdm', prompt: `${producer(rng)} has flowing wells that bring in ${usd(v.cash)} in the next year, and that falls ${pct(v.fall)} every year after. It also has land that will bring in one lump of ${usd(v.lump)} in ${v.years} years, once it is drilled. Each year’s cash comes at its end. What is each worth today at 10%, and at 20%? You may need a calculator.`,
      head: ['$ in millions', 'Flowing wells', 'The land'],
      rows: [
        { label: 'At 10%', cells: [ask(flow[0], 'usdm', { decimals: 1, traps: [trap(v.cash / 0.1, 'Add the decline to the rate.')] }), ask(late[0], 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap(roundTo(v.lump / (1 + 0.1 * v.years), 1), 'Interest earns interest. Use 1.1 to the power of the years.')] })] },
        { label: 'At 20%', cells: [ask(flow[1], 'usdm', { decimals: 1, traps: [trap(v.cash / 0.2, 'Add the decline to the rate.'), trap(flow[0] / 2, 'Twice the rate does not halve it. The decline is under the line as well.')] }), ask(late[1], 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap(roundTo(late[0] / 2, 1), 'Work it out again with 1.2 to the power of the years.')] })] },
        { label: 'Fall, in percent', cells: [ask(a, 'pct', { decimals: 0, within: { abs: 0.01 }, traps: [trap(flow[0] / flow[1] - 1, 'Measure the fall against the value at 10%.')] }), ask(b, 'pct', { decimals: 0, within: { abs: 0.01 }, traps: [trap(late[0] / late[1] - 1, 'Measure the fall against the value at 10%.')] })] },
      ],
      hints: ['For the flowing wells, divide next year’s cash by the rate plus the decline.', `For the land, divide by 1.1 to the power of ${v.years}, and then by 1.2 to the power of ${v.years}.`],
      solution: solution(`The higher rate takes ${pct(roundTo(a, 2))} off the flowing wells and ${pct(roundTo(b, 2))} off the land.`, [
        step('Flowing wells at 10%.', `${usd(v.cash)} / (10% + ${pct(v.fall)}) = ${usd(roundTo(flow[0], 1))}`), step('Flowing wells at 20%.', `${usd(v.cash)} / (20% + ${pct(v.fall)}) = ${usd(roundTo(flow[1], 1))}`), step('The land at 10%.', `${usd(v.lump)} / 1.1^${v.years} = ${usd(roundTo(late[0], 1))}`), step('The land at 20%.', `${usd(v.lump)} / 1.2^${v.years} = ${usd(roundTo(late[1], 1))}`),
      ], 'The later the cash comes, the more the rate matters. So buyers agree on flowing wells and argue about the rest.', `Going from 10% to 20% takes ${pct(roundTo(a, 2))} off the flowing wells, because most of their cash comes early. It takes ${pct(roundTo(b, 2))} off the land, because that cash is ${v.years} years away. So buyers mostly agree on flowing wells, and argue about land that nobody has drilled.`),
      seconds: 160,
    };
  }),

  drill('energy.nav/inventory', 'Wells that wait their turn', [2, 3], (rng, level) => {
    const who = producer(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ pace: r.step(20, 120, 10), each: r.pick([1.1, 2.2, 2.75, 3.3, 4.4, 5.5]), keep: r.pick([0.6, 0.7, 0.75, 0.8]) }), (v) => { const a = v.pace * v.each; return a >= 100 && a <= 450 && whole(a / 11); }), i = inventory({ locations: 2 * v.pace, perYear: v.pace, each: v.each, rate: RATE, keep: v.keep }), a = v.pace * v.each, full = roundTo(i.value / v.keep, 1), first = i.rows[0].present, second = i.rows[1].present;
      return {
        kind: 'number', prompt: `${who} has ${2 * v.pace} places left to drill, and drills ${v.pace} of them a year. Each well adds ${usd(v.each)} on the day it is drilled, after its cost. Count each year’s wells at the end of that year, and use ${pct(RATE)} a year. You count only ${pct(v.keep)} of the total, because some wells will disappoint. What are the undrilled wells worth today?`,
        fields: [
          blank('year', 'Added by one year of drilling', a, 'usdm', { traps: [trap(2 * a, 'That is both years together.')] }),
          blank('full', 'Both years, in today’s money', first + second, 'usdm', { decimals: 1, traps: [trap(i.today, 'That is what they would be worth if all of them could be drilled today.'), trap(roundTo((2 * a) / 1.1, 1), 'The second year has to come back two years.'), trap(roundTo((2 * a) / 1.21, 1), 'The first year only has to come back one year.')] }),
          blank('keep', 'After the haircut', i.value, 'usdm', { decimals: 1, traps: [trap(full, `Now count ${pct(v.keep)} of it.`), trap(roundTo(i.today * v.keep, 1), 'The wells have to wait. Bring them back to today first.'), trap(roundTo(full * (1 - v.keep), 1), `That is what the haircut takes away. Keep ${pct(v.keep)}.`)] }),
        ],
        hints: ['One year of wells comes back one year, and the other comes back two.', `Each year of drilling adds ${usd(a)}. Divide it by 1.1 once, and once more for the second year.`],
        solution: solution(`${usd(roundTo(i.value, 1))}, after the haircut.`, [step('One year of drilling.', `${v.pace} * ${usd(v.each)} = ${usd(a)}`), step('Bring both years back to today.', `${usd(a)} / 1.1 + ${usd(a)} / 1.21 = ${usd(full)}`), step('Count part of it.', `${usd(full)} * ${pct(v.keep)} = ${usd(roundTo(i.value, 1))}`)],
          'Undrilled wells come on a schedule. Discount each year of drilling, and then take a haircut for the ones that disappoint.', `Each year of drilling adds ${usd(a)}. In today’s money the first year is ${usd(first)} and the second ${usd(roundTo(second, 1))}, so ${usd(full)} together. I count ${pct(v.keep)} of that, which is ${usd(roundTo(i.value, 1))}. If all of them could be drilled today, it would be ${usd(i.today)}.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const years = r.pick([8, 10, 12]); return { years, slow: r.step(10, 60, 5), each: r.step(1.5, 5, 0.5) }; }, (v) => { const a = v.slow * v.each, slow = annuity(a, RATE, v.years), fast = annuity(2 * a, RATE, v.years / 2); return a >= 40 && a <= 250 && whole(a) && addsUp(1, fast - slow, fast, -slow); }), all = v.years * v.slow, a = inventory({ locations: all, perYear: v.slow, each: v.each, rate: RATE }), b = inventory({ locations: all, perYear: 2 * v.slow, each: v.each, rate: RATE }), ya = v.slow * v.each, yb = 2 * ya, left = roundTo(a.value, 1), right = roundTo(b.value, 1), gain = roundTo(right - left, 1);
    return {
      kind: 'grid', unit: 'usdm', prompt: `${who} has ${all} places left to drill. Each well adds ${usd(v.each)} on the day it is drilled, after its cost. The company can pay for ${v.slow} wells a year. A buyer with more rigs could drill ${2 * v.slow}. Count each year’s wells at the end of that year, at ${pct(RATE)}. What are the same wells worth to each of them today? You may need a calculator.`,
      head: ['$ in millions', `${v.slow} a year`, `${2 * v.slow} a year`],
      rows: [
        { label: 'Years of drilling', cells: [ask(a.years, 'int'), ask(b.years, 'int')] }, { label: 'Added in one year', cells: [ask(ya, 'usdm'), ask(yb, 'usdm')] },
        { label: 'Worth today', cells: [ask(a.value, 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap(a.today, 'They cannot all be drilled today. Discount each year.')] }), ask(b.value, 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap(b.today, 'They cannot all be drilled today. Discount each year.'), trap(roundTo(2 * a.value, 1), 'Twice the pace does not double it. There are still the same wells.')] })] },
        { label: 'Drilling faster adds', cells: ['', ask(b.value - a.value, 'usdm', { decimals: 1, within: { rel: 0.03 } })] },
      ],
      hints: [`The same amount comes in every year for ${a.years} years, or twice that for ${b.years}.`, `Payments of $1 a year for ${a.years} years are worth ${each(roundTo(annuity(1, RATE, a.years), 2))} at ${pct(RATE)}. For ${b.years} years it is ${each(roundTo(annuity(1, RATE, b.years), 2))}.`],
      solution: solution(`${usd(left)} to the company and ${usd(right)} to the buyer. The same wells are worth ${usd(gain)} more to whoever drills them sooner.`, [
        step(`${v.slow} wells a year for ${a.years} years.`, `${usd(ya)} * (1 - 1 / 1.1^${a.years}) / ${pct(RATE)} = ${usd(left)}`), step(`${2 * v.slow} wells a year for ${b.years} years.`, `${usd(yb)} * (1 - 1 / 1.1^${b.years}) / ${pct(RATE)} = ${usd(right)}`), step('Speed alone.', `${usd(right)} - ${usd(left)} = ${usd(gain)}`),
      ], 'An undrilled well is worth more to the owner who can drill it sooner. That is one reason producers merge.', `They are the same ${all} wells, and each adds ${usd(v.each)} on its day. The company needs ${many(a.years, 'year')}, so to the company they are worth ${usd(left)} today. A buyer with twice the pace is done in ${b.years}, and for the buyer it is ${usd(right)}. So the buyer can pay more than the company thinks they are worth and still come out ahead.`),
      seconds: 170,
    };
  }),

  drill('energy.nav/prices', 'Which oil price for which job', [1], (rng) => {
    const now = rng.step(58, 88, 1), low = rng.pick([45, 50, 55]), gap = rng.step(2, 7, 0.5);
    const all = [
      { left: 'The strip, the futures prices for the coming months', right: 'What to pay in a deal this month', why: 'It is a price the buyer could lock in today, so nobody has to trust a forecast.' },
      { left: 'The average of the past twelve months, as the SEC asks', right: 'Holding two companies’ reserve reports side by side', why: 'Everybody has to use it, so the reports compare. It looks backward, so it says little about today.' },
      { left: 'A bank’s own price, usually below the strip', right: 'How much to lend against the wells', why: 'A lender wants its money back even when oil has a bad year.' },
      { left: `Flat cases at $${low}, $${low + 10}, $${low + 20} and $${low + 30}`, right: 'Seeing how much the answer hangs on oil', why: 'The price moves a NAV more than anything else you pick.' },
      { left: `The strip less ${each(gap)} for place and quality`, right: 'What the company itself gets for a barrel', why: 'Nobody at the well gets the price in the newspaper. The gap is called the differential.' },
    ];
    return {
      kind: 'match', prompt: `Oil is at ${each(now)}. You are asked to value ${lower(producer(rng))}, and five different prices are on the table. What is each of them good for?`,
      pairs: all.map(({ left, right }) => ({ left, right })), extra: ['How many barrels are in the ground'],
      hints: ['One of them looks backward, and one is careful on purpose.', 'A buyer wants a price that could be locked in today.'],
      solution: solution('The strip for a deal, the SEC price for comparing, the bank’s price for a loan, flat cases for the risk, and the differential for what really comes in.', all.map((x) => step(`**${x.left}.** ${x.why}`)), 'Use the strip for a few years and then hold it flat, take off the differential, and show flat cases on either side.', `I start with the strip for the next few years and hold it flat after that, because it is a price the company could really lock in. I take off ${each(gap)} for place and quality. Then I show flat cases from $${low} to $${low + 30}, so that everybody sees how much the answer depends on oil.`),
      seconds: 60,
    };
  }),

  drill('energy.nav/gap', 'Your NAV and the share price disagree', [2], (rng) => {
    const v = draw(rng, (r) => { const nav = r.step(20, 70, 5), ratio = r.pick([0.6, 0.7, 0.8]); return { nav, ratio, price: roundTo(nav * ratio, 2), oil: r.step(60, 84, 1), per: r.pick([0.5, 1, 1.25, 1.5, 2, 2.5]), undrilled: r.step(8, 34, 1) }; }, (v) => { const gap = v.nav - v.price, fall = gap / v.per; return whole(v.price * 2, fall * 2) && fall >= 4 && fall <= 18 && v.per * v.oil >= 1.1 * v.nav && v.per * v.oil <= 2.6 * v.nav && v.undrilled >= gap + 2 && v.undrilled <= 0.6 * v.nav; });
    const g = closeTheGap({ nav: v.nav, price: v.price, oil: v.oil, perDollar: v.per, undrilled: v.undrilled }), left = g.undrilled!;
    return {
      kind: 'number', prompt: `Your NAV for ${lower(producer(rng))} is ${each(v.nav)} a share, with oil at ${each(v.oil)} for good. ${each(v.undrilled)} of that is for undrilled wells. The shares trade at ${each(v.price)}. Each dollar on oil moves your NAV by ${each(v.per)} a share. What oil price explains the share price? Or, if the market agrees with you on oil, how much does it count for the undrilled wells?`,
      fields: [
        blank('ratio', 'Price to NAV', g.ratio, 'x', { decimals: 1, traps: [trap(roundTo(1 / g.ratio, 1), 'That is NAV over price. Put the price on top.')] }),
        blank('oil', 'Oil price that explains it', g.oil, 'ps', { traps: [trap(v.oil - g.gap, `The gap is ${each(g.gap)} a share, and each dollar on oil moves the NAV by ${each(v.per)}.`), trap(v.oil + g.gap / v.per, 'The shares are below your NAV, so the market sees a lower price.'), trap(v.oil * g.ratio, 'The NAV does not move in step with oil. Use what one dollar does.')] }),
        blank('left', 'Or counted for undrilled wells, a share', left, 'ps', { traps: [trap(g.gap, 'That is the gap. How much is left of your number after it?')] }),
      ],
      hints: [`The gap is ${each(v.nav)} less ${each(v.price)}. Look for one thing that closes it.`, `Divide the gap of ${each(g.gap)} by ${each(v.per)} to see how many dollars of oil it is.`],
      solution: solution(`The shares trade at ${mx(v.ratio)} NAV. Either the market sees oil at ${each(g.oil)}, or it counts ${each(left)} a share for the undrilled wells.`, [
        step('Price to NAV.', `${each(v.price)} / ${each(v.nav)} = ${mx(v.ratio)}`), step('The gap.', `${each(v.nav)} - ${each(v.price)} = ${each(g.gap)}`), step('In dollars of oil.', `${each(v.oil)} - ${each(g.gap)} / ${plain(v.per, 2, true)} = ${each(g.oil)}`), step('Or take all of it off the undrilled wells.', `${each(v.undrilled)} - ${each(g.gap)} = ${each(left)}`),
      ], 'When your NAV and the market disagree, work out what somebody has to believe to pay the share price. Then argue about that.', `The shares trade at ${mx(v.ratio)} my NAV. Before I call them cheap, I work backward. The gap is ${each(g.gap)}, and a dollar on oil is worth ${each(v.per)}, so the share price fits oil at ${each(g.oil)} where I have ${each(v.oil)}. Or the market agrees on oil and counts ${each(left)} a share for undrilled wells where I count ${each(v.undrilled)}. Now I can say which of the two I would argue with.`),
      seconds: 100,
    };
  }),

  drill('energy.nav/lever', 'A small fall in oil', [2], (rng) => {
    const v = draw(rng, (r) => ({ kept: r.step(40, 72, 2), cost: r.step(20, 50, 1), fall: r.pick([0.05, 0.1, 0.15, 0.2]), wells: r.step(800, 4000, 100), part: r.pick([0.25, 0.3, 0.4, 0.5]) }), (v) => { const margin = v.kept - v.cost, drop = (v.kept * v.fall) / margin; return margin >= 12 && drop >= 0.12 && drop <= 0.4 && whole(v.kept * v.fall * 10, drop * 100, v.wells * v.part, v.wells * (1 - drop)) && (1 - drop - v.part) / (1 - v.part) > 0.3; });
    const debt = v.wells * v.part, l = priceLever({ kept: v.kept, cost: v.cost, wells: v.wells, debt, move: -v.fall }), margin = v.kept - v.cost, equity = v.wells - debt, drop = -l.wells, lost = -l.shares!;
    return {
      kind: 'grid', prompt: `${producer(rng)} keeps ${each(v.kept)} of each barrel after royalty and production tax. To drill for a barrel and bring it up costs ${each(v.cost)}. Its wells are worth ${usd(v.wells)}, and it owes ${usd(debt)}. Then oil falls ${pct(v.fall)} and stays there, and what the company keeps falls ${pct(v.fall)} as well. The cost does not move. Say the value of the wells falls by the same percentage as the margin on a barrel. What happens to the shareholders?`,
      head: ['', 'Before', 'After'],
      rows: [
        { label: 'Kept on a barrel', cells: [{ given: v.kept, unit: 'ps' }, ask(l.after.kept, 'ps')] }, { label: 'Margin on a barrel', cells: [ask(margin, 'ps', { traps: [trap(v.kept, 'Take off what the barrel costs.')] }), ask(l.after.margin, 'ps', { traps: [trap(margin * (1 - v.fall), 'The margin falls by more than oil does, because the cost stays.')] })] },
        { label: 'The wells, $ in millions', cells: [{ given: v.wells, unit: 'usdm' }, ask(l.after.wells, 'usdm', { traps: [trap(v.wells * (1 - v.fall), `That is a fall of ${pct(v.fall)}, like oil. The margin falls by more.`)] })] },
        { label: 'For shareholders, $ in millions', cells: [ask(equity, 'usdm', { traps: [trap(v.wells, 'Take off the debt.')] }), ask(l.after.equity, 'usdm', { traps: [trap(l.after.wells, 'Take off the debt. It has not fallen.'), trap(equity * (1 - drop), 'The debt stays the same, so shareholders lose all of it.')] })] },
        { label: 'Fall for shareholders', cells: ['', ask(lost, 'pct', { decimals: 0, within: { abs: 0.01 }, traps: [trap(drop, 'That is the fall of the wells. Now measure what is left after the debt.'), trap(v.fall, 'That is oil.')] })] },
      ],
      hints: ['The cost stays where it is, so all of the fall comes out of the margin.', `The wells lose ${pct(drop)}. The debt stays at ${usd(debt)}.`],
      solution: solution(`Oil falls ${pct(v.fall)}, the wells ${pct(drop)}, and the shares ${pct(roundTo(lost, 2))}.`, [
        step('What the company keeps on a barrel.', `${each(v.kept)} * (1 - ${pct(v.fall)}) = ${each(l.after.kept)}`), step('The margin falls by more, because the cost stays.', `(${each(l.after.kept)} - ${each(v.cost)}) / (${each(v.kept)} - ${each(v.cost)}) - 1 = -${pct(drop)}`), step('The wells fall with it.', `${usd(v.wells)} * (1 - ${pct(drop)}) = ${usd(l.after.wells)}`), step('The debt stays, so the shareholders lose all of it.', `(${usd(l.after.wells)} - ${usd(debt)}) / ${usd(equity)} - 1 = -${pct(roundTo(lost, 2))}`),
      ], 'Costs that stay and debt that stays each make the fall larger. Oil moves least, the wells more, and the shares most.', `Oil falls ${pct(v.fall)}. The cost of a barrel stays, so the margin falls ${pct(drop)}, from ${each(margin)} to ${each(l.after.margin)}, and the wells go with it. The ${usd(debt)} of debt stays as well, so shareholders go from ${usd(equity)} to ${usd(l.after.equity)}, which is ${pct(roundTo(lost, 2))} less. That is why these shares swing so much more than oil.`),
      seconds: 130,
    };
  }),

  drill('energy.nav/walk', 'Walk me through this NAV', [2], (rng) => {
    const v = company(rng), n = navFromParts({ flowing: v.flowing, undrilled: v.undrilled, overhead: v.office, plugging: v.plug, netDebt: v.debt, shares: v.shares, price: v.price }), off = v.office + v.plug, oil = rng.step(60, 80, 1);
    return {
      kind: 'recall', prompt: `You finished a NAV for ${lower(producer(rng))} last night, with the strip and then ${each(oil)} flat. In the elevator your VP says: “Walk me through it.” Answer out loud, in about a minute.`,
      show: [facts([fact('Flowing wells', v.flowing, 'usdm'), fact('Undrilled wells, after a haircut', v.undrilled, 'usdm'), fact('Head office', v.office, 'usdm'), fact('Plugging the wells', v.plug, 'usdm'), fact('Net debt', v.debt, 'usdm'), fact('Diluted shares', v.shares, 'shares'), fact('Share price', v.price, 'ps')])],
      points: [
        { id: 'flow', text: `Start with the flowing wells, ${usd(v.flowing)}: their cash until they are empty, discounted at about 10%.`, must: true }, { id: 'drill', text: `Then the undrilled wells, ${usd(v.undrilled)}: on a schedule, after their cost, with a haircut.`, must: true }, { id: 'off', text: `Take off ${usd(off)} for head office and plugging, and ${usd(v.debt)} of net debt.`, must: true },
        { id: 'share', text: `Get to ${usd(n.equity)}, or ${each(n.perShare)} a share.`, must: true }, { id: 'price', text: `Say which oil price it rests on: the strip, then ${each(oil)}.`, must: true }, { id: 'rest', text: `Hold it against the share price of ${each(v.price)}, and say how much of the value is not drilled yet.` },
      ],
      talk: 60,
      follow: [
        { ask: 'Why is there no terminal value?', answer: 'Because the oil runs out. The cash is counted until the last well stops paying, and after that there is nothing left to value.' }, { ask: 'Which part would you trust least?', answer: `The ${usd(v.undrilled)} for undrilled wells. The flowing ones have a track record. The others depend on how many there are, how good they are, and how soon they get drilled.` },
        { ask: 'What is a share worth if nobody drills another well?', answer: `${each(n.flowingOnly)}. The flowing wells are ${usd(v.flowing)}. Less ${usd(off)} and ${usd(v.debt)} of net debt that is ${usd(n.equity - v.undrilled)}, over ${plain(v.shares, 0)} million shares.` },
      ],
      hints: ['Go in this order: flowing wells, undrilled wells, what comes off, the shares.', 'End with what the number rests on: the oil price, and wells that nobody has drilled.'],
      solution: solution(`${each(n.perShare)} a share, against a price of ${each(v.price)}.`, [step('All the wells.', `${usd(v.flowing)} + ${usd(v.undrilled)} = ${usd(n.assets)}`), step('Less head office, plugging and net debt.', `${usd(n.assets)} - ${usd(off)} - ${usd(v.debt)} = ${usd(n.equity)}`), step('Over the shares.', `${usd(n.equity)} / ${plain(v.shares, 0)}m = ${each(n.perShare)}`)],
        'Flowing wells, undrilled wells, what comes off, a share, and what it rests on.', `I started with the wells that flow today. Their cash until they are empty, at 10%, is worth ${usd(v.flowing)}. The undrilled wells add ${usd(v.undrilled)}, on the company’s own schedule, after their cost and with a haircut. I took off ${usd(off)} for head office and plugging, and ${usd(v.debt)} of net debt. That leaves ${usd(n.equity)}, or ${each(n.perShare)} a share, against a price of ${each(v.price)}. My number is before income tax, and it uses the strip and then ${each(oil)} flat. ${each(n.perShare - n.flowingOnly)} of the ${each(n.perShare)} is for wells nobody has drilled yet, so that is where I would push.`),
      seconds: 120,
    };
  }),
];
