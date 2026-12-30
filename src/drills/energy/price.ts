/** The price of oil and gas, and how a producer protects itself: what moves a price, swaps and collars, hedging a part, a row of futures that slopes, a gap between two places, debt and hedges, a tank, and a view to say out loud. */
import { payoff, protect, realizedPrice, type Hedge } from '~/finance/energy/hedging';
import { drill, pct, plain, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, cardSteps, daily, deal, draw, each, mx, producer, usd, whole, type Card } from './_kit';

const NEWS: Card[] = [
  ['OPEC says it will pump less from next month', 'up', 'Less supply, and the same demand.'],
  ['A hurricane shuts the platforms in the Gulf for two weeks', 'up', 'Barrels that were expected do not come.'],
  ['War breaks out next to a large exporter', 'up', 'Buyers pay more in case the barrels stop coming.'],
  ['Storage tanks turn out to be far emptier than people thought', 'up', 'Demand has been running ahead of supply.'],
  ['Factories in Asia run harder than anybody expected', 'up', 'More demand, and the same supply.'],
  ['A recession starts in several large economies at once', 'down', 'People drive less, ship less and build less.'],
  ['OPEC adds more barrels than it had planned', 'down', 'More supply, and the same demand.'],
  ['Storage tanks fill much faster than people thought', 'down', 'Supply has been running ahead of demand.'],
  ['A country that was cut off for years starts to export again', 'down', 'Its barrels come on top of everybody else’s.'],
  ['Shale companies find a way to get more oil out of every well', 'down', 'More oil at the same cost means more supply.'],
  ['OPEC keeps to its plan, as everybody expected', 'flat', 'What everybody expects is in the price already.'],
  ['One producer’s profit doubles, because it closed its hedges', 'flat', 'That changes who gets the money. There is no more or less oil.'],
  ['A mild winter in the United States', 'flat', 'Few American homes are heated with oil. It hits natural gas far more.'],
  ['Two producers of the same size merge', 'flat', 'The same wells make the same oil the day after.'],
];
const WHICH: Card[] = [
  ['A cold January in the Northeast', 'gas', 'Gas heats homes, and it makes much of the power there.'],
  ['A hot August, with every air conditioner running', 'gas', 'Gas plants make a large part of the power.'],
  ['A new plant in Louisiana starts to export gas by ship', 'gas', 'More buyers for the same gas.'],
  ['A fire closes an export plant for gas in Texas', 'gas', 'Gas that was meant to leave is stuck here.'],
  ['Producers in Pennsylvania cut back their drilling', 'gas', 'That region makes gas and very little oil.'],
  ['A large battery and solar program replaces gas plants in Texas', 'gas', 'Power plants are among the largest buyers of gas.'],
  ['OPEC cuts what it pumps', 'oil', 'OPEC is about crude. US gas mostly stays in North America.'],
  ['Tankers can no longer pass a narrow strait in the Middle East', 'oil', 'Oil has a world price, so trouble at sea reaches everybody.'],
  ['Airlines fly far more than last year', 'oil', 'Jet fuel is made from crude.'],
  ['China buys a hundred million barrels for its reserve', 'oil', 'Those barrels are gone from the market.'],
  ['Half of the new cars sold in Europe are electric', 'oil', 'Cars burn gasoline and diesel, and both come from crude.'],
  ['Traders in Asia rent every empty tanker to store crude', 'oil', 'That happens when there is more crude than anybody can use.'],
];
const SLOPES: Card[] = [
  ['Oil for next month costs more than oil for next year', 'back', 'The row of prices slopes down. That is what the word means.'],
  ['Barrels are scarce, and buyers pay extra not to wait', 'back', 'So oil now is dearer than oil later.'],
  ['A hedge for next year fixes a price below today’s', 'back', 'The hedge is set by the later prices, and they are lower.'],
  ['Whoever has oil in a tank would rather sell it now', 'back', 'Waiting means a lower price, and rent for the tank on top.'],
  ['An owner of futures sells the old ones and buys the next ones for less', 'back', 'The later contract is the cheaper one.'],
  ['Oil for next year costs more than oil for next month', 'cont', 'The row of prices slopes up. That is what the word means.'],
  ['There is more oil than anybody needs, and the tanks are filling', 'cont', 'Nobody pays extra to get it today.'],
  ['The later price has to pay for a tank until then', 'cont', 'Somebody has to keep the barrel, and wants to be paid for it.'],
  ['A trader fills a rented tank and sells the oil for next year', 'cont', 'That works only when the later price is high enough to pay for the tank.'],
  ['A hedge for next year fixes a price above today’s', 'cont', 'The hedge is set by the later prices, and they are higher.'],
];

const got = (h: Hedge, market: number): number => roundTo(market + payoff(h, market), 4);
/** Costs do not fall with the price, so EBITDAX has to fall by more than oil does. */
const moves = (v: { from: number; to: number; before: number; after: number }): boolean => { const oil = 1 - v.to / v.from, cash = 1 - v.after / v.before; return cash >= 1.08 * oil && cash <= 1.7 * oil; };
const sum = (a: number, b: number): string => `${each(a)} ${b < 0 ? '-' : '+'} ${each(Math.abs(b))} = ${each(a + b)}`;

export const drills: Drill[] = [
  drill('energy.price/moves', 'What moves the price', [1, 2], (rng, level) => {
    if (level === 1) {
      const at = rng.step(58, 88, 1), cards = deal(rng, NEWS, { up: rng.int(2, 3), down: 2, flat: 2 });
      return {
        kind: 'sort', prompt: `Oil is at ${each(at)}. What does each piece of news usually do to that price?`,
        bins: [{ id: 'up', label: 'Pushes it up' }, { id: 'down', label: 'Pushes it down' }, { id: 'flat', label: 'Hardly moves it' }], cards,
        hints: ['Does it change how much oil there is, or how much people need?', 'What everybody expected is in the price already.'],
        solution: solution('Less supply or more demand pushes the price up. More supply or less demand pushes it down.', cardSteps(cards), 'Ask what it does to supply and to demand, and whether people knew it already.', 'I sort news into supply, demand and what was expected. OPEC cuts, storms and wars take barrels away, so the price rises. A recession takes demand away, so it falls. News that everybody expected does little.'),
        seconds: 45,
      };
    }
    const oil = rng.step(58, 88, 1), gas = rng.step(2.4, 4.6, 0.1), cards = deal(rng, WHICH, { gas: 3, oil: 3 });
    return {
      kind: 'sort', prompt: `Oil is at ${each(oil)} a barrel, and natural gas in the United States at ${each(gas)}. Which of the two prices does each piece of news move most?`,
      bins: [{ id: 'oil', label: 'Oil' }, { id: 'gas', label: 'US natural gas' }], cards,
      hints: ['Oil travels the world by ship. Most US gas stays in pipes in North America.', 'Gas heats homes and runs power plants. Oil moves cars, trucks, ships and planes.'],
      solution: solution('Oil follows the world. US gas follows the weather, power plants, storage and what can leave by ship.', cardSteps(cards), 'Oil has a price for the whole world. US gas has a price for North America, and often one for each region.', 'They do not move together much. Oil goes by ship, so OPEC, wars and Asia all matter. Most US gas goes by pipe, so it depends on the weather here, on storage, and on how much can leave as LNG.'),
      seconds: 45,
    };
  }),

  drill('energy.price/hedge', 'Swap, collar or floor', [1, 2, 3], (rng, level) => {
    const who = producer(rng);
    if (level === 1) {
      const at = rng.step(60, 80, 5), floor = at - rng.pick([8, 10, 12]), cap = at + rng.pick([8, 10, 12, 15]), where = rng.pick(['low', 'mid', 'high'] as const), market = where === 'low' ? floor - rng.int(4, 14) : where === 'high' ? cap + rng.int(4, 14) : rng.pick([floor + 3, floor + 5, cap - 4, cap - 2]);
      const swap: Hedge = { kind: 'swap', price: at }, collar: Hedge = { kind: 'collar', floor, cap }, a = payoff(swap, market), b = payoff(collar, market), end = got(collar, market), inside = where === 'mid';
      return {
        kind: 'number', prompt: `${who} wants to protect itself for a year. Its bank offers a swap at ${each(at)}, or a collar with a floor at ${each(floor)} and a cap at ${each(cap)}. Neither costs anything up front. Suppose oil averages ${each(market)}. What does the producer end up with for each barrel under each of them?`,
        fields: [
          blank('swap', 'With the swap', at, 'ps', { traps: [trap(market, a > 0 ? `The bank pays the difference up to ${each(at)}.` : `The producer pays the bank everything above ${each(at)}.`), trap(market - a, 'You have the payment going the wrong way.')] }),
          blank('collar', 'With the collar', end, 'ps', { traps: [!inside && trap(market, b > 0 ? `Oil is below the floor, so the bank pays the difference up to ${each(floor)}.` : `Oil is above the cap, so the producer pays the bank everything above ${each(cap)}.`), trap(at, 'That is the swap. A collar has a floor and a cap, and no single price.'), inside && trap(floor, 'Oil is above the floor, so the floor does not matter.'), inside && trap(cap, 'Oil is below the cap, so the cap does not matter.'), !inside && trap(b > 0 ? cap : floor, `Oil is ${b > 0 ? 'low, so look at the floor' : 'high, so look at the cap'}.`)] }),
        ],
        hints: ['A swap ends at one price, wherever the market goes.', `Is ${each(market)} below the floor, above the cap, or in between?`],
        solution: solution(`${each(at)} with the swap, and ${each(end)} with the collar.`, [
          step(`The barrel is sold at the market price. Under the swap the ${a > 0 ? 'bank pays the producer' : 'producer pays the bank'} the difference.`, sum(market, a)),
          inside ? step(`The market is between the floor and the cap, so nobody pays anything under the collar, and the producer gets ${each(market)}.`) : step(`The market is ${b > 0 ? 'below the floor, so the bank pays the producer' : 'above the cap, so the producer pays the bank'} the difference.`, sum(market, b)),
        ], 'A swap fixes one price. A collar gives the market price, but never less than the floor or more than the cap.', `The swap ends at ${each(at)} whatever happens. The collar gives a range. At ${each(market)} oil is ${inside ? `inside it, so the producer simply gets ${each(market)}` : b > 0 ? `below the floor, so the bank pays and the producer ends at ${each(floor)}` : `above the cap, so the producer pays the bank and ends at ${each(cap)}`}.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const floor = rng.step(50, 65, 5), cap = floor + rng.pick([15, 18, 20, 25]), premium = rng.pick([2, 2.5, 3, 4]), low = floor - rng.pick([5, 10, 15]), mid = floor + rng.pick([5, 8, 10]), high = cap + rng.pick([5, 10, 15]), collar: Hedge = { kind: 'collar', floor, cap }, put: Hedge = { kind: 'put', floor, premium };
      const line = (market: number) => ({ label: `Oil at ${each(market)}`, cells: [
        ask(got(collar, market), 'ps', { traps: [trap(market, market < floor ? 'The bank pays the difference up to the floor.' : 'Above the cap the producer pays the bank the difference.'), trap(got(collar, market) - premium, 'The collar costs nothing up front. Only the floor on its own has a price.')] }),
        ask(got(put, market), 'ps', { traps: [trap(got(put, market) + premium, `Take off the ${each(premium)} that the floor costs. It is paid in every case.`), trap(market - premium, 'The bank pays the difference up to the floor.'), trap(got(collar, market), 'There is no cap here, so the producer keeps everything above the floor.')] }),
      ] });
      return {
        kind: 'grid', prompt: `${who} wants a floor of ${each(floor)} under its price. It can pay for that by selling a cap at ${each(cap)}, which makes a costless collar. Or it buys the floor alone, for ${each(premium)} a barrel. What does it end up with for each barrel, after the cost of the floor? And above what oil price does the floor alone do better?`,
        head: ['', 'Collar', 'Floor alone'], rows: [line(low), line(mid), line(high), { label: 'Floor alone is better above', cells: ['', ask(cap + premium, 'ps', { traps: [trap(cap, `At ${each(cap)} the floor alone leaves only ${each(cap - premium)}, because it had to be paid for.`), trap(cap - premium, 'Oil has to go above the cap by enough to pay for the floor.')] })] }],
        hints: ['Find the market price first: below the floor, in between, or above the cap?', `The collar stops at ${each(cap)}. The floor alone gives the market price less ${each(premium)}. When are the two the same?`],
        solution: solution(`The collar ends between ${each(floor)} and ${each(cap)}. The floor alone never ends below ${each(floor - premium)}, and does better once oil is above ${each(cap + premium)}.`, [
          step(`Oil at ${each(low)} is below the floor. Both are lifted to ${each(floor)}, and the floor alone had to be paid for.`, `${each(floor)} - ${each(premium)} = ${each(floor - premium)}`), step(`Oil at ${each(mid)} is in between. The collar gives ${each(mid)}, and the floor alone that less its price.`, `${each(mid)} - ${each(premium)} = ${each(mid - premium)}`),
          step(`Oil at ${each(high)} is above the cap. The collar stops at ${each(cap)}. The floor alone keeps going.`, `${each(high)} - ${each(premium)} = ${each(high - premium)}`), step('The two are the same where the market price, less the price of the floor, is just the cap.', `${each(cap)} + ${each(premium)} = ${each(cap + premium)}`),
        ], 'A collar costs nothing in cash. It is paid for with everything above the cap.', `The collar gives me ${each(floor)} to ${each(cap)} and costs nothing up front. The floor alone costs ${each(premium)} a barrel, every time, and leaves all of the upside with me. It only does better once oil is above ${each(cap + premium)}. So I would buy it if I thought oil could go up a lot.`),
        seconds: 120,
      };
    }
    const floor = rng.step(55, 65, 5), sold = floor - rng.pick([10, 15]), cap = floor + rng.pick([15, 18, 20]), higher = cap + rng.pick([6, 8, 10, 12]), deep = sold - rng.pick([5, 8, 10, 15]), near = floor - rng.pick([2, 3, 4, 5]), high = rng.chance(0.5) ? higher + rng.pick([5, 8, 10]) : higher - rng.pick([1, 2, 3]);
    const collar: Hedge = { kind: 'collar', floor, cap }, three: Hedge = { kind: 'three-way', sold, floor, cap: higher }, top = got(three, high);
    const line = (market: number) => ({ label: `Oil at ${each(market)}`, cells: [
      ask(got(collar, market), 'ps', { traps: [trap(market, market < floor ? 'The bank pays the difference up to the floor.' : 'Above the cap the producer pays the bank the difference.')] }),
      ask(got(three, market), 'ps', { traps: [market < sold && trap(floor, `Below ${each(sold)} the producer owes the bank the difference on the floor it sold, so the full floor is gone.`), market < sold && trap(sold, `The bank still pays the ${each(floor - sold)} between the two floors, on top of the market price.`), trap(market, market < floor ? 'The bank still pays something here.' : `Above ${each(higher)} the producer pays the bank the difference.`), market > cap && trap(cap, `Its cap is at ${each(higher)}.`)] }),
    ] });
    return {
      kind: 'grid', prompt: `A bank offers ${who[0].toLowerCase()}${who.slice(1)} two hedges that cost nothing up front. One is a collar with a floor at ${each(floor)} and a cap at ${each(cap)}. The other has the same floor and a higher cap, at ${each(higher)}. In return the producer sells the bank a floor of its own at ${each(sold)}: when oil is below that, the producer owes the bank the difference. This one is called a three-way collar. What does the producer end up with for each barrel?`,
      head: ['', 'Collar', 'Three-way'], rows: [line(deep), line(near), line(high)],
      hints: ['Do the plain collar first. The three-way is the same collar with a higher cap and one more line.', `At ${each(deep)} the bank owes the producer ${each(floor - deep)}, and the producer owes the bank ${each(sold - deep)}.`],
      solution: solution(`The three-way does better when oil is high. At ${each(deep)} it leaves ${each(got(three, deep))}, against ${each(floor)} with the plain collar.`, [
        step(`At ${each(deep)} the plain collar lifts the price to its floor. The three-way pays the difference to ${each(floor)} and gives back the difference to ${each(sold)}.`, `${each(deep)} + ${each(floor - deep)} - ${each(sold - deep)} = ${each(got(three, deep))}`), step(`At ${each(near)} oil is below the floor and above ${each(sold)}, so both end at ${each(floor)}.`, sum(near, floor - near)),
        step(`At ${each(high)} the plain collar stops at ${each(cap)}. The three-way ${high > higher ? `stops at ${each(higher)}` : 'has not reached its cap yet'}, so it gives ${each(top)}.`, `${each(top)} - ${each(cap)} = ${each(top - cap)}`),
      ], `Below the floor that was sold, a three-way gives the market price plus the gap between the two floors, here ${each(floor - sold)}.`, `The higher cap looks like a gift. It is paid for in the worst year. Down to ${each(sold)} I am protected at ${each(floor)}. Below that I only get the market price plus ${each(floor - sold)}, so at ${each(deep)} I end at ${each(got(three, deep))}. A company with a lot of debt should think hard about that.`),
      seconds: 130,
    };
  }),

  drill('energy.price/strip', 'Which way does it slope?', [1, 2], (rng, level) => {
    if (level === 1) {
      const cards = deal(rng, SLOPES, { back: 3, cont: 3 });
      return {
        kind: 'sort', prompt: `A client in ${rng.pick(['Dallas', 'Denver', 'Tulsa', 'Oklahoma City', 'Midland', 'New Orleans'])} asks how to read the strip, which is the row of futures prices for the coming months. When it slopes down, that is backwardation. When it slopes up, it is contango. Which of the two does each line belong to?`,
        bins: [{ id: 'back', label: 'Backwardation' }, { id: 'cont', label: 'Contango' }], cards,
        hints: ['Turn each line into one question: which costs more, oil now or oil later?', 'Scarce oil now means a high price now. Full tanks mean a low price now.'],
        solution: solution('In backwardation oil costs more now than later, because it is scarce now. In contango it costs more later, because there is plenty now and somebody has to store it.', cardSteps(cards), 'Down is backwardation and means scarce now. Up is contango and means plenty now.', 'If oil today costs more than oil next year, the strip slopes down, and that is backwardation. It usually means barrels are short right now. If it slopes up, that is contango: there is plenty, and the later price has to pay for keeping it.'),
        seconds: 45,
      };
    }
    const v = draw(rng, (r) => ({ now: r.step(66, 88, 1), a: r.step(60, 82, 1), b: r.step(55, 78, 1), va: r.int(3, 9), vb: r.int(2, 6) }), (v) => v.now - v.a >= 2 && v.now - v.a <= 7 && v.a - v.b >= 2 && v.a - v.b <= 6 && v.va > v.vb && whole(((v.a * v.va + v.b * v.vb) / (v.va + v.vb)) * 2)), all = v.a * v.va + v.b * v.vb, one = all / (v.va + v.vb);
    return {
      kind: 'number', prompt: `Oil sells for ${each(v.now)} today. Futures are at ${each(v.a)} for next year and ${each(v.b)} for the year after. ${producer(rng)} wants to swap ${v.va} million barrels next year and ${v.vb} million the year after, all at one price. What price is fair to both sides? Leave out interest.`,
      fields: [
        blank('all', 'All of that oil at the futures prices', all, 'usdm', { traps: [trap(v.now * (v.va + v.vb), 'That is at today’s price. This oil is delivered later, so use the futures.')] }),
        blank('one', 'One price for all of it', one, 'ps', { traps: [trap((v.a + v.b) / 2, 'More oil is sold in the first year, so its price counts for more.'), trap(v.now, 'That is oil for delivery now.'), trap((v.a * v.vb + v.b * v.va) / (v.va + v.vb), 'You have the two years’ barrels the wrong way around.')] }),
        blank('below', 'Below today’s price by', v.now - one, 'ps', { traps: [trap(v.now - v.a, 'That is next year alone.')] }),
      ],
      hints: ['The bank can sell that oil today at the futures prices. What would it get for all of it?', `${v.va} million barrels at ${each(v.a)} and ${v.vb} million at ${each(v.b)}. Divide by all ${v.va + v.vb} million.`],
      solution: solution(`${each(one)}, which is ${each(v.now - one)} below today’s price.`, [
        step('Value each year’s oil at its own futures price.', `${v.va} * ${each(v.a)} + ${v.vb} * ${each(v.b)} = ${plain(all, 0)}`), step('Spread that over all the barrels.', `${plain(all, 0)} / (${v.va} + ${v.vb}) = ${each(one)}`), step('Compare with today.', `${each(v.now)} - ${each(one)} = ${each(v.now - one)}`),
      ], 'A swap is priced off the futures for the months it covers. Today’s price is for oil today.', `At the futures prices that oil is worth ${usd(all)}, so one price for all ${v.va + v.vb} million barrels is ${each(one)}. People see ${each(v.now)} on the news and ask why the company hedged so low. The strip slopes down, and ${each(one)} is what the market pays for oil over the next two years.`),
      seconds: 100,
    };
  }),

  drill('energy.price/half', 'Half of it hedged', [1, 2, 3], (rng, level) => {
    const who = producer(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ part: r.pick([0.25, 0.4, 0.5, 0.6, 0.75, 0.8]), at: r.step(60, 80, 5), low: r.step(40, 60, 1), high: r.step(75, 105, 1) }), (v) => v.at - v.low >= 8 && v.at - v.low <= 26 && v.high - v.at >= 8 && v.high - v.at <= 26 && [v.low, v.high].every((m) => whole((v.part * v.at + (1 - v.part) * m) * 2))), mean = (m: number): number => realizedPrice({ volume: 1, hedged: v.part, hedge: { kind: 'swap', price: v.at }, market: m }).average, a = mean(v.low), b = mean(v.high);
      const line = (id: string, m: number, x: number) => blank(id, `If oil averages ${each(m)}`, x, 'ps', { traps: [trap(v.at, `Only ${pct(v.part)} of the oil is fixed at that price.`), trap(m, m > v.at ? 'A swap works both ways. Above the fixed price the producer pays the bank on the oil it swapped.' : `That is right for the ${pct(1 - v.part)} that is not swapped.`), trap(v.part * m + (1 - v.part) * v.at, `You have the shares the wrong way around. ${pct(v.part)} is swapped.`)] });
      return {
        kind: 'number', prompt: `${who} has swapped ${pct(v.part)} of its oil at ${each(v.at)}. What does it get for a barrel, on average, if oil averages ${each(v.low)}? And if it averages ${each(v.high)}?`, fields: [line('low', v.low, a), line('high', v.high, b)],
        hints: [`${pct(v.part)} of the oil brings in ${each(v.at)} whatever happens. What about the rest?`, 'Weigh the two prices by how much oil each one covers.'],
        solution: solution(`${each(a)} and ${each(b)}.`, [step(`With oil at ${each(v.low)}.`, `${pct(v.part)} * ${each(v.at)} + ${pct(1 - v.part)} * ${each(v.low)} = ${each(a)}`), step(`With oil at ${each(v.high)}.`, `${pct(v.part)} * ${each(v.at)} + ${pct(1 - v.part)} * ${each(v.high)} = ${each(b)}`)],
          `With ${pct(v.part)} swapped, only ${pct(1 - v.part)} of a move in the market reaches the producer.`, `${pct(v.part)} is fixed at ${each(v.at)} and the rest gets the market price. So it is ${each(a)} when oil is at ${each(v.low)}, and ${each(b)} when it is at ${each(v.high)}. The swap helps in the bad year and costs in the good one.`),
        seconds: 55,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ made: r.int(5, 20), part: r.pick([0.4, 0.5, 0.6, 0.75]), at: r.step(60, 80, 5), low: r.step(40, 60, 1), high: r.step(75, 100, 1) }), (v) => v.at - v.low >= 8 && v.at - v.low <= 26 && v.high - v.at >= 8 && v.high - v.at <= 26 && whole(v.made * v.part) && [v.low, v.high].every((m) => whole((v.part * v.at + (1 - v.part) * m) * 2))), sold = v.made * v.part, year = (m: number) => realizedPrice({ volume: v.made, hedged: sold, hedge: { kind: 'swap', price: v.at }, market: m }), A = year(v.low), B = year(v.high);
      return {
        kind: 'grid', unit: 'usdm', prompt: `${who} makes ${v.made} million barrels in a year and has swapped ${sold} million of them at ${each(v.at)}. It sells all of its oil at the market price, and settles the swap with a bank in cash. What comes in if oil averages ${each(v.low)}, and if it averages ${each(v.high)}? When the producer pays the bank, write that line as a negative number.`,
        head: ['$ in millions', `Oil at ${each(v.low)}`, `Oil at ${each(v.high)}`],
        rows: [
          { label: 'Oil sold', cells: [ask(A.sales, 'usdm', { traps: [trap((v.made - sold) * v.low, 'All of the oil is sold at the market price. The swap is a separate deal, and no oil goes to the bank.')] }), ask(B.sales, 'usdm', { traps: [trap((v.made - sold) * v.high, 'All of the oil is sold at the market price. The swap is a separate deal, and no oil goes to the bank.')] })] },
          { label: 'The swap', cells: [ask(A.settled, 'usdm', { traps: [trap(-A.settled, 'Oil is below the fixed price, so the bank pays the producer.'), trap(v.made * (v.at - v.low), `Only ${sold} million barrels are swapped.`), trap(sold * v.at, 'The bank pays only the difference between the two prices.')] }), ask(B.settled, 'usdm', { traps: [trap(-B.settled, 'Oil is above the fixed price, so the producer pays the bank. That is a negative number.'), trap(v.made * (v.at - v.high), `Only ${sold} million barrels are swapped.`), trap(0, 'A swap works both ways. Above the fixed price the producer pays.')] })] },
          { label: 'Together', cells: [ask(A.total, 'usdm'), ask(B.total, 'usdm')] }, { label: 'For each barrel', cells: [ask(A.average, 'ps', { traps: [trap(v.at, `Only ${sold} of the ${v.made} million barrels are fixed at that price.`)] }), ask(B.average, 'ps', { traps: [trap(v.at, `Only ${sold} of the ${v.made} million barrels are fixed at that price.`)] })] },
        ],
        hints: ['All of the oil is sold at the market price first. Then the swap is settled on its own barrels.', `The swap pays the difference between ${each(v.at)} and the market, on ${sold} million barrels, one way or the other.`],
        solution: solution(`${usd(A.total)} and ${usd(B.total)}, which is ${each(A.average)} and ${each(B.average)} for each barrel.`, [
          step(`Oil at ${each(v.low)}: sell all of it, and the bank pays the difference on what is swapped.`, `${v.made} * ${each(v.low)} + ${sold} * (${each(v.at)} - ${each(v.low)}) = ${plain(A.total, 0)}`), step('For each barrel.', `${plain(A.total, 0)} / ${v.made} = ${each(A.average)}`),
          step(`Oil at ${each(v.high)}: sell all of it, and pay the bank the difference on what is swapped.`, `${v.made} * ${each(v.high)} - ${sold} * (${each(v.high)} - ${each(v.at)}) = ${plain(B.total, 0)}`), step('For each barrel.', `${plain(B.total, 0)} / ${v.made} = ${each(B.average)}`),
        ], 'The oil and the swap are two separate deals. Sell everything at the market price, then settle the swap.', `At ${each(v.low)} it sells ${usd(A.sales)} of oil and the bank pays ${usd(A.settled)}. At ${each(v.high)} it sells ${usd(B.sales)} and pays the bank ${usd(-B.settled)}. I would not call the second one a loss, because the company still took in ${usd(B.total)}. It is what the protection costs in a good year.`),
        seconds: 130,
      };
    }
    const v = draw(rng, (r) => ({ made: r.int(6, 14), more: r.int(1, 4), at: r.step(60, 75, 5), high: r.step(76, 100, 1) }), (v) => v.high - v.at >= 8 && v.more <= 0.35 * v.made && whole(((v.made * v.high - (v.made + v.more) * (v.high - v.at)) / v.made) * 10)), hedged = v.made + v.more, y = realizedPrice({ volume: v.made, hedged, hedge: { kind: 'swap', price: v.at }, market: v.high }), gap = v.high - v.at;
    return {
      kind: 'number', prompt: `${who} expected ${hedged} million barrels this year and swapped all of them at ${each(v.at)}. The new wells came late, and it made only ${v.made} million. Oil averaged ${each(v.high)}. What did it get for each barrel it made? You may need a calculator.`,
      fields: [
        blank('sales', 'Oil sold at the market price', y.sales, 'usdm', { traps: [trap(hedged * v.high, 'It made fewer barrels than it had hoped, and can sell only those.')] }), blank('paid', 'Paid to the bank', -y.settled, 'usdm', { traps: [trap(v.made * gap, `The swap covers ${hedged} million barrels, whether it makes them or not.`), trap(v.more * gap, 'That is only the part on the barrels it never made.')] }),
        blank('extra', 'Of that, for oil it never made', -y.extraMade, 'usdm', { traps: [trap(v.more * v.high, 'It pays the difference between the two prices, not the whole price.')] }), blank('average', 'For each barrel it made', y.average, 'ps', { within: { abs: 0.051 }, traps: [trap(v.at, 'It would be that if it had made every barrel it swapped.'), trap(y.total / hedged, `Divide by the barrels it really made, which is ${v.made} million.`)] }),
      ],
      hints: ['Sell what it made at the market price. Then settle the swap on every barrel that was swapped.', `The swap costs ${each(gap)} on each of ${hedged} million barrels.`],
      solution: solution(`${each(y.average)}, which is less than the ${each(v.at)} it thought it had fixed.`, [
        step('It sells what it made.', `${v.made} * ${each(v.high)} = ${plain(y.sales, 0)}`), step(`The swap covers all ${hedged} million barrels, and oil is above the fixed price.`, `${hedged} * (${each(v.high)} - ${each(v.at)}) = ${plain(-y.settled, 0)}`), step(`On ${v.more} million of those there was no oil to sell.`, `${v.more} * ${each(gap)} = ${plain(-y.extraMade, 0)}`),
        step('What is left, over the barrels it made.', `(${plain(y.sales, 0)} - ${plain(-y.settled, 0)}) / ${v.made} = ${each(y.average)}`),
      ], 'A swap on oil you do not have is a bet on the price. That is one reason why companies hedge only a part.', `It sold ${usd(y.sales)} of oil and owed the bank ${usd(-y.settled)}. ${usd(-y.extraMade)} of that was for barrels it never made, with nothing to sell against them. So it ended at ${each(y.average)}, below its own swap price. Nobody knows exactly what next year’s wells will make, so you leave some room.`),
      seconds: 140,
    };
  }),

  drill('energy.price/basis', 'Gas that is stuck', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ hub: r.step(2.4, 4.6, 0.1), local: r.step(0.3, 2.4, 0.1), made: r.step(10_000, 90_000, 5000) }), (v) => v.hub - v.local >= 0.7 && v.hub - v.local <= 3 && whole(((v.hub - v.local) * v.made) / 500)), gap = roundTo(v.local - v.hub, 4), lost = roundTo(-gap * v.made, 2);
      return {
        kind: 'number', prompt: `Gas sells for ${each(v.hub)} at Henry Hub in Louisiana and for ${each(v.local)} at Waha in West Texas. A producer sells ${daily(v.made, 'mcf')} at Waha. What is the basis there? And how much more would it get in a day at the Louisiana price? Treat one mcf as one MMBtu.`,
        fields: [
          blank('basis', 'Basis at Waha', gap, 'ps', { traps: [trap(-gap, 'The basis is the local price less Henry Hub. The local price is lower, so the basis is below zero.')] }),
          blank('more', 'More in a day at the Louisiana price', lost, 'usd', { decimals: 0, traps: [trap(v.hub * v.made, 'That is all of its sales at the Louisiana price. How much more is it than now?'), trap(v.local * v.made, 'That is what it sells for now.')] }),
        ],
        hints: ['The basis is the local price less the price at Henry Hub.', `Each mcf brings in ${each(-gap)} less at Waha. Multiply by the gas.`],
        solution: solution(`The basis is ${each(gap)}. That costs $${plain(lost, 0)} a day.`, [step('The local price less Henry Hub.', `${each(v.local)} - ${each(v.hub)} = ${each(gap)}`), step('On every mcf it sells.', `${plain(v.made, 0)} * ${each(-gap)} = $${plain(lost, 0)}`)],
          'The basis is the local price less the benchmark. It is what being in the wrong place costs.', `The basis is ${gap < 0 ? 'minus ' : ''}${each(-gap)}. The gas comes up along with the oil, and there are not always enough pipes to carry it to the coast, so sellers take less. On ${daily(v.made, 'mcf')} that is $${plain(lost, 0)} a day.`),
        seconds: 45,
      };
    }
    const place = rng.pick(['the Midland Basin', 'the Delaware Basin']);
    if (level === 2) {
      const barrels = rng.step(400, 1500, 100), v = { oil: barrels, gas: barrels * rng.pick([2, 3, 4]), price: rng.step(60, 85, 5), good: rng.step(1.5, 3.5, 0.5), bad: -rng.pick([0.5, 1, 1.5, 2]), running: rng.step(8000, 16_000, 1000) }, oil = v.oil * v.price, day = (gas: number): number => roundTo(oil + v.gas * gas - v.running, 2), dollars = (x: number): string => `${x < 0 ? '-' : ''}$${plain(Math.abs(x), 0)}`, stop = (oil - v.running) / v.gas;
      return {
        kind: 'grid', unit: 'usd', prompt: `A well in ${place} makes ${plain(v.oil, 0)} barrels of oil and ${plain(v.gas, 0)} mcf of gas a day. Oil sells for ${each(v.price)}. Running the well costs ${dollars(v.running)} a day. In March there is room in the pipelines and gas sells for ${each(v.good)}. In April they are full, and the producer has to pay ${each(-v.bad)} for each mcf that somebody takes away. Leave out the royalty and taxes. What does the well leave in a day? A cost is a negative number.`,
        head: ['$ a day', 'March', 'April'],
        rows: [
          { label: 'Oil', cells: [ask(oil, 'usd', { decimals: 0 }), ask(oil, 'usd', { decimals: 0 })] },
          { label: 'Gas', cells: [ask(v.gas * v.good, 'usd', { decimals: 0 }), ask(v.gas * v.bad, 'usd', { decimals: 0, traps: [trap(-v.gas * v.bad, 'The producer pays here, so this is a negative number.'), trap(0, 'The gas still comes up with the oil, and somebody has to be paid to take it.')] })] },
          { label: 'Running it', cells: [{ given: -v.running, unit: 'usd' }, { given: -v.running, unit: 'usd' }] },
          { label: 'Left', cells: [ask(day(v.good), 'usd', { decimals: 0, traps: [trap(day(v.good) + v.running, 'Take off what it costs to run.')] }), ask(day(v.bad), 'usd', { decimals: 0, traps: [trap(day(v.bad) + v.running, 'Take off what it costs to run.'), trap(day(-v.bad), 'The gas costs money in April. Take it off.')] })] },
        ],
        hints: ['Oil brings in the same in both months. Only the gas changes.', `In April the gas costs ${plain(v.gas, 0)} times ${each(-v.bad)}.`],
        solution: solution(`${dollars(day(v.good))} a day in March and ${dollars(day(v.bad))} in April. Nobody shuts that well.`, [
          step('The oil, in both months.', `${plain(v.oil, 0)} * ${each(v.price)} = ${dollars(oil)}`), step('March: the gas adds something.', `${dollars(oil)} + ${plain(v.gas, 0)} * ${each(v.good)} - ${dollars(v.running)} = ${dollars(day(v.good))}`), step('April: the gas has to be paid for.', `${dollars(oil)} - ${plain(v.gas, 0)} * ${each(-v.bad)} - ${dollars(v.running)} = ${dollars(day(v.bad))}`),
          step(`It would pay to shut the well only if getting rid of the gas cost more than ${each(roundTo(stop, 2))} for each mcf.`, `(${dollars(oil)} - ${dollars(v.running)}) / ${plain(v.gas, 0)} = ${each(roundTo(stop, 2))}`),
        ], 'The oil pays for the well, and the gas comes along. That is how gas can sell for less than nothing.', `The oil brings in ${dollars(oil)} a day. In April the gas costs ${dollars(-v.gas * v.bad)} to get rid of, and the well still leaves ${dollars(day(v.bad))}. Nobody turns that off, so the gas keeps coming and the local price stays low until a new pipeline opens.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => ({ at: r.step(3, 4.4, 0.1), fixed: r.step(0.8, 1.6, 0.1), hub: r.step(2.2, 4.8, 0.1), local: r.step(0.2, 1.8, 0.1) }), (v) => Math.abs(v.at - v.hub) >= 0.4 && v.hub - v.local >= v.fixed + 0.5 && v.local + v.at - v.hub >= 0.25), first = payoff({ kind: 'swap', price: v.at }, v.hub), open = roundTo(v.local + first, 4), second = payoff({ kind: 'basis', gap: -v.fixed }, v.hub, v.local), both = roundTo(open + second, 4);
    return {
      kind: 'number', prompt: `A producer in ${place} sells its gas at Waha. It has swapped all of that gas at ${each(v.at)}, and that swap is settled against the price at Henry Hub. Then Henry Hub averages ${each(v.hub)} and Waha ${each(v.local)}. What does the producer end up with for each mcf? And what would it be if it had also fixed the gap, with a basis swap at ${each(v.fixed)} below Henry Hub?`,
      fields: [
        blank('open', 'With the first swap alone', open, 'ps', { traps: [trap(v.at, 'It would be that if its gas sold at Henry Hub. It sells at Waha.'), trap(v.local, 'The swap still settles, against the price at Henry Hub.'), trap(v.local - first, 'You have the payment going the wrong way.'), trap(v.local + v.at - v.local, 'The swap is settled against Henry Hub, and knows nothing about Waha.')] }),
        blank('both', 'With both swaps', both, 'ps', { traps: [trap(v.at, `The gap is fixed at ${each(v.fixed)}. It is not gone.`), trap(v.at + v.fixed, 'The local price is below Henry Hub, so take the gap off.'), trap(v.local + v.fixed, 'Fix the price first, and then take off the fixed gap.')] }),
      ],
      hints: [`The gas is sold at Waha, for ${each(v.local)}. What does the first swap pay on top, or cost?`, 'With both swaps, the benchmark price is fixed and so is the gap. The market prices no longer matter.'],
      solution: solution(`${each(open)} with the first swap alone, and ${each(both)} with both.`, [
        step(`The first swap compares ${each(v.at)} with Henry Hub, so the ${first > 0 ? 'bank pays' : 'producer pays'} ${each(Math.abs(first))}.`, sum(v.local, first)), step('With both, the price is fixed and the gap is fixed.', `${each(v.at)} - ${each(v.fixed)} = ${each(both)}`), step(`What the wider gap cost: it was ${each(v.hub - v.local)} in the end, and the basis swap had it at ${each(v.fixed)}.`, `${each(v.hub - v.local)} - ${each(v.fixed)} = ${each(both - open)}`),
      ], 'A swap on the benchmark protects against the benchmark. The gap to your own market needs a hedge of its own, or space on a pipeline.', `It thought it had locked in ${each(v.at)}. But the gas sells at Waha for ${each(v.local)}, and the swap only looks at Henry Hub, so it ends at ${each(open)}. With a basis swap at ${each(v.fixed)} it would have had ${each(both)}, whatever either price did.`),
      seconds: 110,
    };
  }),

  drill('energy.price/limit', 'Hedges and a lender’s limit', [2, 3], (rng, level) => {
    if (level === 2) {
      const v = draw(rng, (r) => ({ from: r.step(65, 80, 5), to: r.step(45, 60, 5), before: r.step(600, 1500, 100), after: r.step(300, 1000, 50), debt: r.step(1200, 4500, 100), part: r.pick([0.4, 0.5, 0.6, 0.7]), limit: r.pick([3, 3.5, 4]) }), (v) => { const a = v.before - v.after, now = v.debt / v.after, held = v.debt / (v.after + v.part * a); return v.from - v.to >= 15 && moves(v) && v.debt / v.before <= v.limit - 0.5 && now >= v.limit + 0.25 && held <= v.limit - 0.15 && whole(v.part * a); }), p = protect({ before: v.before, after: v.after, share: v.part, debt: v.debt }), saved = v.part * (v.before - v.after);
      return {
        kind: 'grid', prompt: `${producer(rng)} earns ${usd(v.before)} of EBITDAX with oil at ${each(v.from)}. At ${each(v.to)} it would earn ${usd(v.after)}. It owes ${usd(v.debt)}, and its loan allows debt of ${mx(v.limit)} EBITDAX at most. Oil falls to ${each(v.to)}. Where does the company stand with no hedges, and where if it had swapped ${pct(v.part)} of its oil at ${each(v.from)}? Give the last line with one decimal.`,
        head: ['', 'No hedges', `${pct(v.part)} swapped`],
        rows: [
          { label: 'From the swaps', cells: [{ given: 0, unit: 'usdm' }, ask(saved, 'usdm', { traps: [trap(v.before - v.after, `Only ${pct(v.part)} of the oil is swapped.`)] })] }, { label: 'EBITDAX', cells: [{ given: v.after, unit: 'usdm' }, ask(p.ebitdax, 'usdm', { traps: [trap(v.before, 'That is as if all of the oil had been swapped.'), trap(v.part * v.before, 'The rest of the oil still sells, for less.')] })] },
          { label: 'Debt / EBITDAX', cells: [ask(p.leverage!.open, 'x', { decimals: 1, traps: [trap(p.leverage!.before, `That is at ${each(v.from)}.`)] }), ask(p.leverage!.hedged, 'x', { decimals: 1, traps: [trap(p.leverage!.before, `That is at ${each(v.from)}.`)] })] },
        ],
        hints: [`EBITDAX falls by ${usd(v.before - v.after)} when oil falls. The swaps pay back their part of that.`, 'Then divide the debt by each EBITDAX and compare with the limit.'],
        solution: solution(`${mx(roundTo(p.leverage!.open, 1))} without hedges, which breaks the limit of ${mx(v.limit)}, and ${mx(roundTo(p.leverage!.hedged, 1))} with them, which does not.`, [
          step('What the swaps pay back.', `${pct(v.part)} * (${usd(v.before)} - ${usd(v.after)}) = ${usd(saved)}`), step('EBITDAX with the swaps.', `${usd(v.after)} + ${usd(saved)} = ${usd(p.ebitdax)}`), step('Debt with no hedges.', `${usd(v.debt)} / ${usd(v.after)} = ${mx(roundTo(p.leverage!.open, 1))}`), step('Debt with the swaps.', `${usd(v.debt)} / ${usd(p.ebitdax)} = ${mx(roundTo(p.leverage!.hedged, 1))}`),
        ], 'Look at the debt first, and then at the hedges. A lot of debt with no hedges is the pair to worry about.', `At ${each(v.to)} EBITDAX falls to ${usd(v.after)}, and the debt is ${mx(roundTo(p.leverage!.open, 1))} of that, above the limit. With ${pct(v.part)} swapped, the bank pays ${usd(saved)}, so it is ${mx(roundTo(p.leverage!.hedged, 1))}. The swaps run out, though, so I would ask about the year after.`),
        seconds: 120,
      };
    }
    const v = draw(rng, (r) => ({ from: r.step(65, 80, 5), to: r.step(45, 60, 5), before: r.step(600, 1500, 50), after: r.step(300, 1000, 25), limit: r.pick([3, 3.5, 4]), need: r.step(350, 1300, 25) }), (v) => { const a = v.before - v.after, part = (v.need - v.after) / a; return v.from - v.to >= 15 && moves(v) && part >= 0.15 && part <= 0.8 && whole(part * 20, v.need * v.limit); }), debt = roundTo(v.need * v.limit, 4), short = v.need - v.after, part = short / (v.before - v.after);
    return {
      kind: 'number', prompt: `${producer(rng)} earns ${usd(v.before)} of EBITDAX with oil at ${each(v.from)}, and would earn ${usd(v.after)} at ${each(v.to)}. It owes ${usd(debt)}, and its loan allows debt of ${mx(v.limit)} EBITDAX at most. It can swap oil at ${each(v.from)}. How much of its oil does it have to swap so that it still meets the limit at ${each(v.to)}?`,
      fields: [
        blank('need', 'EBITDAX the limit asks for', v.need, 'usdm', { traps: [trap(debt * v.limit, 'Divide the debt by the limit.')] }), blank('short', 'Missing at the lower price', short, 'usdm', { traps: [trap(v.before - v.after, 'That is the whole fall. It only has to get back up to the limit.')] }),
        blank('part', 'Part of its oil to swap, in percent', part, 'pct', { decimals: 0, traps: [trap(short / v.before, 'Swapping all of its oil would bring back the whole fall in EBITDAX. What part of that fall does it need?'), trap(1 - part, 'That is what it can leave open.'), trap(v.need / v.before, 'Start from what it earns with no swaps. They only have to fill the rest.')] }),
      ],
      hints: [`How much EBITDAX does it take to carry ${usd(debt)} at ${mx(v.limit)}?`, `If all of the oil were swapped, the bank would pay back the whole fall of ${usd(v.before - v.after)}. It needs ${usd(short)} of that.`],
      solution: solution(`${pct(part)} of its oil.`, [step('What the limit asks for.', `${usd(debt)} / ${plain(v.limit, v.limit % 1 ? 1 : 0)} = ${usd(v.need)}`), step('What is missing at the lower price.', `${usd(v.need)} - ${usd(v.after)} = ${usd(short)}`), step('What swapping all of the oil would pay back.', `${usd(v.before)} - ${usd(v.after)} = ${usd(v.before - v.after)}`), step('The part it needs.', `${usd(short)} / ${usd(v.before - v.after)} = ${pct(part)}`)],
        'Start from the limit, and work back to the hedge. How much to hedge depends mostly on the debt.', `${usd(debt)} at ${mx(v.limit)} takes ${usd(v.need)} of EBITDAX. At ${each(v.to)} it only has ${usd(v.after)}, so ${usd(short)} is missing. Swapping everything would bring back ${usd(v.before - v.after)}, so it has to swap ${pct(part)}. I would add some room on top, because the wells may make less than planned.`),
      seconds: 130,
    };
  }),

  drill('energy.price/tank', 'Does it pay to store a barrel?', [2], (rng) => {
    const v = draw(rng, (r) => ({ now: r.step(50, 80, 5), months: r.pick([6, 12]), rent: r.pick([0.3, 0.35, 0.4, 0.45, 0.5]), rate: r.pick([0.04, 0.05, 0.06]), more: r.step(2, 14, 0.5) }), (v) => { const cost = v.rent * v.months + (v.now * v.rate * v.months) / 12; return whole(((v.now * v.rate * v.months) / 12) * 20) && Math.abs(v.more - cost) >= 0.8 && Math.abs(v.more - cost) <= 4; }), rent = roundTo(v.rent * v.months, 4), interest = roundTo((v.now * v.rate * v.months) / 12, 4), even = roundTo(v.now + rent + interest, 4), later = v.now + v.more, left = roundTo(later - even, 4), pays = left > 0, when = v.months === 12 ? 'in a year' : 'in six months';
    return {
      kind: 'number', prompt: `There is more oil than anybody needs. A trader can buy a barrel today for ${each(v.now)} and sell it now for delivery ${when} at ${each(later)}. A tank costs ${Math.round(v.rent * 100)} cents a barrel for each month, and the money for the oil costs ${pct(v.rate)} a year. What does the trader have to get for the barrel to come out even? And what is left on each barrel? Write a loss as a negative number.`,
      fields: [
        blank('rent', 'The tank', rent, 'ps', { traps: [trap(v.rent, 'That is one month.')] }), blank('interest', 'Interest', interest, 'ps', { traps: [v.months === 6 && trap(v.now * v.rate, 'That is a whole year. It keeps the oil for six months.')] }),
        blank('even', 'Price to come out even', even, 'ps', { traps: [trap(v.now + rent, 'The money for the oil costs something, too.'), trap(rent + interest, 'It has to get back what it paid for the oil as well.')] }), blank('left', 'Left on each barrel', left, 'ps', { traps: [trap(v.more, 'Take off the tank and the interest.'), trap(-left, pays ? 'It sells for more than it needs, so something is left.' : 'It sells for less than it needs, so this is a loss.')] }),
      ],
      hints: ['It has to earn back three things: the oil, the tank and the interest.', `The tank costs ${v.months} times ${each(v.rent)}, and the interest is ${v.months === 12 ? 'a year' : 'half a year'} on ${each(v.now)}.`],
      solution: solution(`It needs ${each(even)}, so ${pays ? `${each(left)} is left on each barrel` : `it would lose ${each(-left)} on each barrel`}.`, [
        step('The tank.', `${v.months} * ${each(v.rent)} = ${each(rent)}`), step(v.months === 12 ? 'A year of interest on the price of the barrel.' : 'Half a year of interest on the price of the barrel.', v.months === 12 ? `${pct(v.rate)} * ${each(v.now)} = ${each(interest)}` : `${pct(v.rate)} * ${each(v.now)} / 2 = ${each(interest)}`), step('What it needs to come out even.', `${each(v.now)} + ${each(rent)} + ${each(interest)} = ${each(even)}`), step('Compare with the price for later delivery.', `${each(later)} - ${each(even)} = ${each(left)}`),
      ], 'When there is plenty of oil, the later price is today’s price plus a tank and interest. If it is more, traders fill tanks until it is not.', `The tank costs ${each(rent)} and the money ${each(interest)}, so it needs ${each(even)}. The later price is ${each(later)}, so ${pays ? `it makes ${each(left)} without any risk on the price. Others see that too, and rent every tank there is, until the gap shrinks` : `it does not pay to store oil. That is normal, because if it did pay, others would have filled the tanks already`}.`),
      seconds: 110,
    };
  }),

  drill('energy.price/view', 'Where does oil go from here?', [2], (rng) => {
    const now = rng.step(58, 84, 1), low = rng.chance(0.5), later = now + (low ? rng.pick([1, 2, 3]) : -rng.pick([2, 3, 4])), weeks = rng.int(5, 11), rigs = rng.int(20, 60), side = low ? 'down' : 'up', stock = low ? 'filled' : 'emptied';
    return {
      kind: 'recall', prompt: `It is a made-up morning. Oil is at ${each(now)}, and futures for a year from now are at ${each(later)}. Storage tanks have ${stock} for ${weeks} weeks in a row. US companies have ${low ? 'added' : 'let go'} ${rigs} rigs since the summer. OPEC meets next week. The interviewer says: “Where does oil go from here?” Answer out loud, in under a minute.`,
      points: [
        { id: 'price', text: `Start with the price today, ${each(now)}, and what the futures say, ${each(later)} in a year.`, must: true }, { id: 'supply', text: low ? 'Say what supply is doing. More rigs mean more shale oil within months.' : 'Say what supply is doing. Fewer rigs mean less shale oil within months.', must: true }, { id: 'demand', text: `Read the tanks. They ${low ? 'fill when supply runs ahead of demand' : 'empty when demand runs ahead of supply'}.`, must: true },
        { id: 'side', text: `Take a side. These facts lean ${side}.`, must: true }, { id: 'wrong', text: `Say what would change your mind, such as OPEC ${low ? 'cutting' : 'adding a lot'} next week.`, must: true }, { id: 'honest', text: 'Say that nobody knows. You are asked whether you follow it and can argue from facts.' },
      ],
      talk: 45,
      follow: [
        { ask: 'What is the difference between WTI and Brent?', answer: 'WTI is the US benchmark, priced at Cushing, Oklahoma. Brent started as oil from the North Sea and sets the price for much of the oil that moves by ship. Brent usually trades a few dollars higher.' },
        { ask: 'The futures are different from today’s price. Is that a forecast?', answer: low ? 'It is a price you can lock in now. When there is plenty of oil, the later price has to pay for storing it, so it is higher. As a forecast it has a poor record.' : 'It is a price you can lock in now. When oil is scarce, buyers pay extra to have it today, so the later price is lower. As a forecast it has a poor record.' },
      ],
      hints: ['Go in this order: the price, supply, demand, your side, and what would change it.', `Tanks that ${low ? 'fill' : 'empty'} tell you which of the two is larger, supply or demand.`],
      solution: solution(`The facts lean ${side}, and OPEC could prove that wrong next week.`, [step('Start from the price and the futures, so that they hear you know both.'), step(`The tanks have ${stock}, and there are ${low ? 'more' : 'fewer'} rigs. Both point ${side}.`), step('Take that side in one sentence, and name the thing that would change it.')],
        'Price, supply, demand, a side, and what would change it. Look up the real numbers on the morning of the interview.', `Oil is at ${each(now)} and the market has it at ${each(later)} in a year. I would lean ${side}. Tanks have ${stock} for ${weeks} weeks, so ${low ? 'supply is running ahead of demand' : 'demand is running ahead of supply'}, and with ${rigs} ${low ? 'more rigs at work, more shale oil comes within months' : 'fewer rigs at work, less shale oil comes within months'}. What could prove me wrong is OPEC. If it ${low ? 'cuts next week' : 'adds a lot of barrels next week'}, or the tanks start to ${low ? 'empty' : 'fill'}, I would change my mind.`),
      seconds: 90,
    };
  }),
];
