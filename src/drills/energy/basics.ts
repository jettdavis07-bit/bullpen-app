/** Who does what in oil and gas and how each gets paid: the four parts of the business, who a lower price hurts, a barrel of oil against a barrel of gas, sales and bills of one well, a refinery, a driller, a first month, and where it all comes from. */
import { crackSpread, refineryYear } from '~/finance/energy/downstream';
import { dailySales, netback } from '~/finance/energy/metrics';
import { interests } from '~/finance/energy/well';
import { drill, pct, plain, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { addsUp, ask, blank, cardSteps, daily, deal, draw, each, GALLONS, lowTax, MCF_PER_BOE, producer, usd, whole, type Card } from './_kit';

const PARTS: Card[] = [
  ['Leases land from the people who own the minerals', 'up', 'It wants the right to drill there, and pays a bonus and a royalty for it.'],
  ['Sells crude for whatever the market pays that day', 'up', 'The oil it brings up is its own, so it lives on the price.'],
  ['Has to keep drilling just to make as much as last year', 'up', 'Its wells fade, the new ones fastest of all.'],
  ['Reports how many barrels it still has in the ground', 'up', 'Those are its reserves, and they are most of what it is worth.'],
  ['Charges a fee for every barrel it moves', 'mid', 'It lives on volume. Most of the oil in its pipe belongs to somebody else.'],
  ['Takes propane and butane out of raw gas', 'mid', 'That is gas processing, a step between the well and the long pipeline.'],
  ['Gathers gas from hundreds of wells through small pipes', 'mid', 'Gathering is the first step on the way to market.'],
  ['Sells space in its pipe under ten-year contracts', 'mid', 'It is paid for moving things, and often for keeping space free.'],
  ['Buys crude and sells gasoline and diesel', 'down', 'It lives on the gap between the two.'],
  ['Hopes that crude gets cheaper and fuel does not', 'down', 'Crude is its raw material, so a high oil price is a cost.'],
  ['Owns gas stations along the highway', 'down', 'Selling fuel to drivers is the last step.'],
  ['Makes jet fuel and asphalt out of the same barrel', 'down', 'That is refining. The light part becomes fuel, and the heavy part asphalt.'],
  ['Rents out drilling rigs with their crews, by the day', 'work', 'It is paid for the work, whether or not the well finds oil.'],
  ['Pumps water and sand down a well that belongs to somebody else', 'work', 'That is fracking, and most producers hire somebody to do it.'],
  ['Worries most about how much others will spend on new wells', 'work', 'When its customers drill less, it has less to do and has to charge less.'],
  ['Sells drill bits and steel pipe to whoever is drilling', 'work', 'Its customers are the companies that own the wells.'],
];
const FALLS: Card[] = [
  ['A producer that has fixed no prices in advance', 'hurt', 'Every barrel sells for less, and most of its costs stay.'],
  ['A family that lives on the royalty from its land', 'hurt', 'A royalty is a share of the sales, so it falls with the price.'],
  ['A fund that owns part of forty wells and pays part of their bills', 'hurt', 'Its share of the sales falls, and its share of the bills does not.'],
  ['A producer with old wells that cost a lot to run', 'hurt', 'When costs are high, there is little between the price and nothing.'],
  ['A pipeline that is full and gets a fixed fee for each barrel', 'same', 'It is paid for volume. It would be hurt only if less oil came through.'],
  ['A producer that has already sold the next twelve months of its oil at a fixed price', 'same', 'Its price was fixed before oil fell.'],
  ['A driller whose rigs are all under contract until next year', 'same', 'Its rate is fixed until the contracts run out. After that it will hurt.'],
  ['A wind farm that sells its power under a twenty-year contract', 'same', 'Its price is fixed, and it burns nothing.'],
  ['An airline that buys its fuel as it goes', 'up', 'Fuel is one of its largest costs, and jet fuel follows crude.'],
  ['A refinery, while gasoline has not come down yet', 'up', 'It pays less for crude at once, and fuel prices take time to follow.'],
  ['A trucking company that has fixed prices with its customers', 'up', 'Diesel gets cheaper, and what it charges stays.'],
  ['A road builder that has signed its prices and still has to buy asphalt', 'up', 'Asphalt is made from crude, so its material gets cheaper.'],
];

const REGIONS: { name: string; clue: string; why: string }[] = [
  { name: 'Permian Basin', clue: 'The largest oil region in the country, in West Texas and New Mexico', why: 'Several layers of oil rock lie on top of each other, and a lot of gas comes up as well.' },
  { name: 'Bakken', clue: 'Oil in North Dakota, a long way from any large refinery', why: 'Moving the oil costs more, so producers there get a little less for it.' },
  { name: 'Eagle Ford', clue: 'South Texas, with oil inland and gas closer to the coast', why: 'It is close to refineries and ports, which helps the price.' },
  { name: 'Marcellus', clue: 'The largest gas region, under Pennsylvania and its neighbors', why: 'The gas is cheap to produce. Pipelines out of the region are often full.' },
  { name: 'Haynesville', clue: 'Deep, expensive gas wells in East Texas and Louisiana, near the export plants', why: 'It is nearly all gas. When gas is dear, rigs come here first.' },
  { name: 'DJ Basin', clue: 'Oil and gas in northeastern Colorado', why: 'The DJ is the Denver-Julesburg Basin.' },
  { name: 'Anadarko Basin', clue: 'Gas and some oil in western Oklahoma', why: 'It was a gas region long before anybody drilled for shale.' },
  { name: 'The deep Gulf', clue: 'Few wells, each of them far more expensive than any on land', why: 'Offshore it takes years from finding oil to selling it, and then the wells last long.' },
];
const CITIES = ['Dallas', 'Phoenix', 'Denver', 'Atlanta', 'Chicago', 'Nashville', 'Tampa', 'Columbus'];

export const drills: Drill[] = [
  drill('energy.basics/who', 'Which part of the business?', [1, 2], (rng, level) => {
    if (level === 1) {
      const cards = deal(rng, PARTS, { up: rng.int(1, 2), mid: 2, down: rng.int(1, 2), work: 2 });
      return {
        kind: 'sort', prompt: 'A barrel of oil passes through many hands before it ends up in somebody’s car. Which part of the business does each line describe?',
        bins: [{ id: 'up', label: 'Upstream' }, { id: 'mid', label: 'Midstream' }, { id: 'down', label: 'Downstream' }, { id: 'work', label: 'Services' }], cards,
        hints: ['Ask what each one sells: oil, transport, fuel, or work.', 'Upstream owns the wells. Midstream moves things. Downstream makes and sells fuel. Services work for the owner of the well.'],
        solution: solution('Upstream sells oil and gas. Midstream sells transport. Downstream sells fuel. Services sell work.', cardSteps(cards), 'Upstream lives on the price, midstream on volume, downstream on the gap between crude and fuel, and services on what producers spend.', 'Producers drill and sell the oil, so they live on the price. Pipelines and processing plants charge a fee, so they live on volume. Refiners buy crude and sell fuel, so they live on the gap. Service companies are hired by producers, so they live on how much producers spend.'),
        seconds: 45,
      };
    }
    const from = rng.step(70, 95, 5), to = roundTo(from * (1 - rng.pick([0.2, 0.25, 0.3])), 0), cards = deal(rng, FALLS, { hurt: 2, same: 2, up: 2 });
    return {
      kind: 'sort', prompt: `Oil falls from ${each(from)} to ${each(to)} a barrel in a few weeks. What does that do to the profit of each of these over the next few months?`,
      bins: [{ id: 'hurt', label: 'Hurts it' }, { id: 'same', label: 'Hardly' }, { id: 'up', label: 'Helps it' }], cards,
      hints: ['Does it sell oil, buy oil, or neither?', 'Then ask whether its price was fixed before oil fell.'],
      solution: solution('It hurts whoever sells oil at the market price, and helps whoever buys it. A fixed price or a fixed fee protects both.', cardSteps(cards), 'Ask three things: does it sell oil or buy it, was the price fixed in advance, and what happens when the contracts run out.', 'Producers without hedges and royalty owners are hurt first. Pipelines on fees and producers with fixed prices hardly notice for now. Airlines, truckers and, for a while, refiners are better off, because crude, or fuel made from it, is what they buy.'),
      seconds: 50,
    };
  }),

  drill('energy.basics/barrel', 'A barrel of oil, and a barrel of gas', [1, 2], (rng, level) => {
    if (level === 1) {
      const makes = rng.pick(['oil', 'gas'] as const), oily = makes === 'oil' ? rng.step(0.6, 0.9, 0.05) : rng.step(0.05, 0.3, 0.05), oil = rng.step(55, 85, 5), gas = rng.step(2, 5, 0.5), asOil = roundTo(gas * MCF_PER_BOE, 4), mean = dailySales({ oil: oily, gas: (1 - oily) * MCF_PER_BOE }, { oil, gas }).total;
      return {
        kind: 'number', prompt: `${makes === 'oil' ? producer(rng) : `A gas producer in ${rng.pick(['the Anadarko Basin', 'the Eagle Ford', 'the Utica'])}`} counts its output in boe. ${pct(oily)} of it is oil, and the rest is gas. Oil sells for ${each(oil)} a barrel and gas for ${each(gas)} for each mcf. Six mcf count as one boe. What does a boe of gas sell for, and what does an average boe bring in?`,
        fields: [
          blank('gas', 'A boe of gas', asOil, 'ps', { traps: [trap(gas, 'That is one mcf. It takes six to make a boe.'), trap(oil, 'A boe of gas gives as much heat as a barrel of oil. It does not sell for as much.')] }),
          blank('mean', 'An average boe', mean, 'ps', { traps: [trap((oil + asOil) / 2, `Weigh the two. ${pct(oily)} of it is oil.`), trap(oily * oil + (1 - oily) * gas, 'A boe of gas is six mcf, so it brings in six times the price.'), trap(oily * asOil + (1 - oily) * oil, 'You have the two shares the wrong way around.'), trap(oil + asOil, 'You added two prices. An average lies between them.')] }),
        ],
        hints: ['Turn the price of gas into a price for six mcf.', `Then weigh the two prices: ${pct(oily)} at ${each(oil)}, and ${pct(1 - oily)} at ${each(asOil)}.`],
        solution: solution(`A boe of gas sells for ${each(asOil)}, and an average boe for ${each(mean)}.`, [
          step('Six mcf make one boe.', `${MCF_PER_BOE} * ${each(gas)} = ${each(asOil)}`), step('Weigh the two prices by how much there is of each.', `${pct(oily)} * ${each(oil)} + ${pct(1 - oily)} * ${each(asOil)} = ${each(mean)}`),
        ], 'A boe counts heat, not dollars. Ask for the mix before you compare anything per boe.', `Six mcf of gas give about as much heat as a barrel of oil, so they count as one boe. But they sell for ${each(asOil)}, against ${each(oil)} for the oil. With ${pct(oily)} oil the average is ${each(mean)}. That is why I ask for the mix before I compare two producers.`),
        seconds: 55,
      };
    }
    const place = rng.pick(['the Delaware Basin', 'the Eagle Ford', 'the DJ Basin', 'the Anadarko Basin']), v = draw(rng, (r) => ({ made: r.step(20_000, 120_000, 10_000), a: r.step(0.65, 0.9, 0.05), b: r.step(0.1, 0.3, 0.05), oil: r.step(60, 85, 5), gas: r.step(2, 4, 0.5) }), (v) => [v.a, v.b].every((s) => whole(v.made * s, 6 * v.made * (1 - s), (v.made * (s * v.oil + (1 - s) * 6 * v.gas)) / 10_000)));
    const day = (oily: number) => { const s = dailySales({ oil: v.made * oily, gas: roundTo(v.made * (1 - oily) * MCF_PER_BOE, 4) }, v); return { gas: roundTo(v.made * (1 - oily) * MCF_PER_BOE, 4), sales: s.total / 1e6, each: s.total / v.made }; }, A = day(v.a), B = day(v.b), sales = (oily: number, s: typeof A) => ask(s.sales, 'usdm', { decimals: 2, traps: [trap((v.made * v.oil) / 1e6, 'That is as if all of it were oil.'), trap((v.made * (oily * v.oil + (1 - oily) * v.gas)) / 1e6, 'You counted one mcf for each boe of gas. There are six.'), trap((v.made * oily * v.oil) / 1e6, 'You left out the gas.')] });
    return {
      kind: 'grid', prompt: `Two producers in ${place} each make ${daily(v.made, 'boe')}. For one of them ${pct(v.a)} of that is oil, and for the other ${pct(v.b)}. The rest is gas. Oil sells for ${each(v.oil)} a barrel and gas for ${each(v.gas)} for each mcf. How much does each one sell in a day, and for each boe?`,
      head: ['', `${pct(v.a)} oil`, `${pct(v.b)} oil`],
      rows: [
        { label: 'Oil, barrels a day', cells: [{ given: roundTo(v.made * v.a, 4), unit: 'int' }, { given: roundTo(v.made * v.b, 4), unit: 'int' }] },
        { label: 'Gas, mcf a day', cells: [ask(A.gas, 'int', { traps: [trap(v.made * (1 - v.a), 'Those are boe. Each one is six mcf.')] }), ask(B.gas, 'int', { traps: [trap(v.made * (1 - v.b), 'Those are boe. Each one is six mcf.')] })] },
        { label: 'Sales a day', cells: [sales(v.a, A), sales(v.b, B)] },
        { label: 'Sales for each boe', cells: [ask(A.each, 'ps'), ask(B.each, 'ps')] },
      ],
      hints: ['Turn the boe of gas back into mcf: six for each.', `The first one makes ${plain(v.made * v.a, 0)} barrels of oil and ${plain(A.gas, 0)} mcf of gas a day. Multiply each by its own price.`],
      solution: solution(`${usd(roundTo(A.sales, 2))} a day against ${usd(roundTo(B.sales, 2))}, from the same number of boe.`, [
        step(`The first one, with ${pct(v.a)} oil. Its gas comes to six mcf for each boe.`, `${plain(v.made * (1 - v.a), 0)} * ${MCF_PER_BOE} = ${plain(A.gas, 0)}`), step('Multiply each product by its own price.', `${plain(v.made * v.a, 0)} * ${each(v.oil)} + ${plain(A.gas, 0)} * ${each(v.gas)} = ${usd(roundTo(A.sales, 2))}`), step('Spread that over all of its boe.', `${usd(roundTo(A.sales, 2))} / ${plain(v.made, 0)} = ${each(A.each)}`),
        step('The second one the same way.', `${plain(v.made * v.b, 0)} * ${each(v.oil)} + ${plain(B.gas, 0)} * ${each(v.gas)} = ${usd(roundTo(B.sales, 2))}`), step('And for each boe.', `${usd(roundTo(B.sales, 2))} / ${plain(v.made, 0)} = ${each(B.each)}`),
      ], 'The same number of boe can be very different amounts of money. The mix decides.', `In energy they are the same size. In dollars, the one with more oil sells ${usd(roundTo(A.sales, 2))} a day and the other ${usd(roundTo(B.sales, 2))}, because six mcf of gas bring in ${each(6 * v.gas)} and a barrel of oil ${each(v.oil)}.`),
      seconds: 110,
    };
  }),

  drill('energy.basics/interest', 'Your part of the sales, and of the bills', [1, 2, 3], (rng, level) => {
    const place = producer(rng).split(' in ')[1];
    if (level === 1) {
      const v = draw(rng, (r) => ({ working: r.pick([1, 0.8, 0.75, 0.6, 0.5, 0.4, 0.25, 0.2]), royalty: r.pick([0.125, 0.2, 0.25]) }), (v) => whole(v.working * (1 - v.royalty) * 200)), net = interests(v).net;
      return {
        kind: 'number', prompt: `You hold ${pct(v.working)} of the working interest in a well in ${place}. The owner of the minerals gets a royalty of ${pct(v.royalty)}. What part of the sales is yours, and what part of the bills?`,
        fields: [
          blank('sales', 'Your part of the sales', net, 'pct', { decimals: 1, traps: [trap(v.working, 'The mineral owner’s royalty comes off the sales first.'), v.working < 1 && trap(v.working - v.royalty, `The royalty comes off everybody’s sales. You lose ${pct(v.royalty)} of your ${pct(v.working)}.`), v.working < 1 && trap(1 - v.royalty, 'That is what all the holders of the working interest get together.')] }),
          blank('bills', 'Your part of the bills', v.working, 'pct', { decimals: 1, traps: [trap(net, 'The mineral owner pays none of the bills, so there is nobody to take a part of yours.')] }),
        ],
        hints: ['Who pays to drill and run the well? And who only gets a share of what is sold?', `The bills are split by working interest. Of the sales, ${pct(v.royalty)} goes to the mineral owner before anybody else.`],
        solution: solution(`${pct(net)} of the sales and ${pct(v.working)} of the bills.`, [step('The mineral owner takes the royalty off the top, and you get your part of the rest.', `${pct(v.working)} * (1 - ${pct(v.royalty)}) = ${pct(net)}`), step(`The mineral owner pays nothing to drill or run the well, so you pay your full ${pct(v.working)}.`)],
          'Working interest says what you pay. Net revenue interest, which is working interest times one minus the royalty, says what you get.', `I pay ${pct(v.working)} of the bills and get ${pct(net)} of the sales. The royalty of ${pct(v.royalty)} comes off the top, and its owner pays none of the costs.`),
        seconds: 40,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ sales: r.step(4, 24, 1), bills: r.step(1, 6, 0.5), working: r.pick([0.8, 0.75, 0.6, 0.4, 0.25, 0.2]), royalty: r.pick([0.2, 0.25]) }), (v) => v.bills <= 0.35 * v.sales && v.bills >= 0.12 * v.sales && whole(v.sales * v.royalty * 10, v.sales * (1 - v.royalty) * v.working * 10, v.bills * v.working * 10)), net = interests(v).net, theirs = 1 - v.royalty - net;
      const row = (label: string, gets: number, pays: number) => ({ label, cells: [ask(gets, 'usdm', { decimals: 1, traps: pays ? [trap(v.sales * (label === 'You' ? v.working : 1 - v.working), 'The royalty comes off the sales first.')] : [trap((v.sales - v.bills) * v.royalty, 'A royalty is a share of the sales. The bills are not its owner’s problem.')] }), ask(gets - pays, 'usdm', { decimals: 1, traps: pays ? [trap(gets - v.bills, 'You two share the bills.'), trap(gets - pays * (1 - v.royalty), 'The mineral owner pays none of the bills.'), trap(gets, 'Take off this part of the bills.')] : [trap(gets - v.bills * v.royalty, 'The mineral owner pays none of the bills.')] })] });
      return {
        kind: 'grid', unit: 'usdm', prompt: `A well in ${place} sells ${usd(v.sales)} of oil in a year and costs ${usd(v.bills)} to run. The owner of the minerals gets a royalty of ${pct(v.royalty)}. You hold ${pct(v.working)} of the working interest, and a partner holds the other ${pct(1 - v.working)}. Who gets how much of the sales, and what does each have left after the bills?`,
        head: ['$ in millions', 'Of the sales', 'After the bills'], rows: [row('Mineral owner', v.sales * v.royalty, 0), row('You', v.sales * net, v.bills * v.working), row('Your partner', v.sales * theirs, v.bills * (1 - v.working))],
        hints: ['Start with the mineral owner, who gets a part of the sales and pays nothing.', `${usd(v.sales * (1 - v.royalty))} of the sales is left for you and your partner. You split that, and the bills, ${pct(v.working)} to ${pct(1 - v.working)}.`],
        solution: solution(`You have ${usd(v.sales * net - v.bills * v.working)} left, your partner ${usd(v.sales * theirs - v.bills * (1 - v.working))}, and the mineral owner ${usd(v.sales * v.royalty)}.`, [
          step('The royalty comes off the top.', `${pct(v.royalty)} * ${usd(v.sales)} = ${usd(v.sales * v.royalty)}`), step('You get your part of the rest.', `${pct(v.working)} * (${usd(v.sales)} - ${usd(v.sales * v.royalty)}) = ${usd(v.sales * net)}`), step('You pay your part of the bills.', `${usd(v.sales * net)} - ${pct(v.working)} * ${usd(v.bills)} = ${usd(v.sales * net - v.bills * v.working)}`),
          step('Your partner does the same with the other part.', `${pct(1 - v.working)} * (${usd(v.sales)} - ${usd(v.sales * v.royalty)} - ${usd(v.bills)}) = ${usd(v.sales * theirs - v.bills * (1 - v.working))}`), step('All three together have what the well sold, less the bills.', `${usd(v.sales * v.royalty)} + ${usd(v.sales * net - v.bills * v.working)} + ${usd(v.sales * theirs - v.bills * (1 - v.working))} = ${usd(v.sales - v.bills)}`),
        ], 'A royalty is a share of the sales. It gets paid even in a month when the well loses money.', `The mineral owner takes ${usd(v.sales * v.royalty)} off the top and pays nothing. We split the other ${usd(v.sales * (1 - v.royalty))} and all of the bills. My ${pct(v.working)} brings in ${usd(v.sales * net)} and costs ${usd(v.bills * v.working)}, so I keep ${usd(v.sales * net - v.bills * v.working)}.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => ({ price: r.step(60, 85, 5), running: r.step(8, 16, 0.5), working: r.pick([0.25, 0.4, 0.5, 0.6, 0.75, 0.8]), royalty: r.pick([0.2, 0.25]), cost: r.step(6, 12, 0.5) }), (v) => { const left = v.price * (1 - v.royalty) - v.running; return whole((v.cost * 1e6) / left / 5000, v.working * left * 100, v.working * v.cost * 100); });
    const net = interests(v).net, mine = v.price * net - v.running * v.working, paid = v.cost * v.working, barrels = roundTo((paid * 1e6) / mine, 4), left = v.price * (1 - v.royalty) - v.running;
    return {
      kind: 'number', prompt: `You hold ${pct(v.working)} of the working interest in a new well in ${place}. The whole well costs ${usd(v.cost)} to drill. Oil sells for ${each(v.price)}, the royalty is ${pct(v.royalty)}, and running the well costs ${each(v.running)} for each barrel it makes. Leave out taxes. How many barrels does the well have to make before you have your money back? You may need a calculator.`,
      fields: [
        blank('each', 'A barrel from the well leaves you', mine, 'ps', { traps: [trap(left, 'That is for all the holders of the working interest together. You get your part of it.'), trap(v.price * net - v.running, `You pay ${pct(v.working)} of the cost of running it, not all of it.`), trap(v.price * v.working - v.running * v.working, 'The royalty comes off the sales first.')] }),
        blank('paid', 'You pay for the well', paid, 'usdm', { decimals: 2, traps: [trap(v.cost * net, 'The mineral owner pays none of it. You pay your part of the working interest.'), trap(v.cost, 'That is the whole well.')] }),
        blank('barrels', 'Barrels the well has to make', barrels, 'int', { within: { rel: 0.01 }, traps: [trap((v.cost * 1e6) / mine, 'That is as if you had paid for all of it.'), trap((paid * 1e6) / left, 'You paid for a part of the well. You get only a part of each barrel, too.')] }),
      ],
      hints: [`Your part of the sales is ${pct(net)}, and your part of the bills is ${pct(v.working)}.`, `Each barrel the well makes leaves you ${each(mine)}. You paid ${usd(roundTo(paid, 4))}.`],
      solution: solution(`After ${plain(barrels, 0)} barrels.`, [
        step('What you get for one barrel, less your part of running the well.', `${each(v.price)} * (1 - ${pct(v.royalty)}) * ${pct(v.working)} - ${pct(v.working)} * ${each(v.running)} = ${each(mine)}`), step('What you paid for the well.', `${pct(v.working)} * ${usd(v.cost)} = ${usd(roundTo(paid, 4))}`), step('Divide the two.', `${usd(roundTo(paid, 4))} / ${each(mine)} = ${plain(barrels, 0)}`),
        step(`Your ${pct(v.working)} is in both numbers, so it drops out. A partner with a tenth of the well waits for the same barrel.`, `${usd(v.cost)} / (${each(v.price)} * (1 - ${pct(v.royalty)}) - ${each(v.running)}) = ${plain(barrels, 0)}`),
      ], 'The size of your part changes how much money is at stake. It does not change when you get it back.', `A barrel sells for ${each(v.price)}. The royalty takes ${pct(v.royalty)}, and running the well ${each(v.running)}, so ${each(left)} is left for those who paid for the well. The well cost ${usd(v.cost)}, so it has to make ${plain(barrels, 0)} barrels. How big my part is does not matter for that.`),
      seconds: 150,
    };
  }),

  drill('energy.basics/crack', 'What a refinery keeps', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const fuel = rng.pick(['gasoline', 'diesel'] as const), v = draw(rng, (r) => ({ gallon: r.step(1.8, 3, 0.05), crude: r.step(55, 90, 1) }), (v) => { const gap = v.gallon * GALLONS - v.crude; return gap >= 10 && gap <= 35; }), c = crackSpread({ crude: v.crude, gasoline: v.gallon, diesel: v.gallon }, fuel === 'gasoline' ? [1, 1, 0] : [1, 0, 1]), barrel = fuel === 'gasoline' ? c.gasolineBarrel : c.dieselBarrel;
      return {
        kind: 'number', prompt: `A refinery on the Gulf Coast buys crude for ${each(v.crude)} a barrel and sells ${fuel} for ${each(v.gallon)} a gallon. What does a barrel of ${fuel} sell for, and how much more is that than a barrel of crude?`,
        fields: [
          blank('barrel', `A barrel of ${fuel}`, barrel, 'ps', { traps: [trap(v.gallon * 55, 'A steel drum holds 55 gallons. A barrel of oil has 42.'), trap(v.gallon * 40, 'A barrel has 42 gallons.'), trap(v.gallon, 'That is one gallon. A barrel has 42.')] }),
          blank('gap', 'More than the crude', c.spread, 'ps', { traps: [trap(v.gallon * 55 - v.crude, 'A steel drum holds 55 gallons. A barrel of oil has 42.'), trap(v.gallon * 40 - v.crude, 'A barrel has 42 gallons.')] }),
        ],
        hints: ['Crude is priced by the barrel and fuel by the gallon. Bring them to the same unit first.', 'There are 42 gallons in a barrel.'],
        solution: solution(`${each(barrel)} a barrel, which is ${each(c.spread)} more than the crude.`, [step('There are 42 gallons in a barrel.', `${GALLONS} * ${each(v.gallon)} = ${each(barrel)}`), step('Take off the crude.', `${each(barrel)} - ${each(v.crude)} = ${each(c.spread)}`)],
          'Fuel is priced by the gallon and crude by the barrel. Multiply by 42 before you compare.', `${each(v.gallon)} a gallon is ${each(barrel)} a barrel. The crude cost ${each(v.crude)}, so the gap is ${each(c.spread)}. The refinery lives on that gap, whatever the price of oil is.`),
        seconds: 40,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ crude: r.step(55, 90, 1), gasoline: r.step(1.7, 2.8, 0.05), diesel: r.step(1.9, 3.2, 0.05) }), (v) => { const c = crackSpread(v); return v.diesel > v.gasoline && c.spread >= 12 && c.spread <= 36 && whole(c.spread * 10) && c.gasolineBarrel - v.crude > 3; }), c = crackSpread(v), g = c.gasolineBarrel, d = c.dieselBarrel;
      return {
        kind: 'number', prompt: `Crude costs ${each(v.crude)} a barrel. Gasoline sells for ${each(v.gasoline)} a gallon and diesel for ${each(v.diesel)}. Use the 3-2-1: three barrels of crude make two of gasoline and one of diesel. What does a refinery make on each barrel of crude, before the cost of running it?`,
        fields: [
          blank('gasoline', 'A barrel of gasoline', g, 'ps', { traps: [trap(v.gasoline * 55, 'A steel drum holds 55 gallons. A barrel of oil has 42.')] }), blank('diesel', 'A barrel of diesel', d, 'ps', { traps: [trap(v.diesel * 55, 'A steel drum holds 55 gallons. A barrel of oil has 42.')] }),
          blank('spread', 'Made on each barrel of crude', c.spread, 'ps', { traps: [trap(c.total, 'That is on three barrels of crude. Divide by three.'), trap(g + d - v.crude, 'One barrel of crude does not make a barrel of each. Three in give about three out.'), trap(g - v.crude, 'That is gasoline alone.'), trap((g + 2 * d) / 3 - v.crude, 'You have it the wrong way around. It is two of gasoline and one of diesel.'), trap((g + d) / 2 - v.crude, 'There is twice as much gasoline as diesel, so they do not count the same.')] }),
        ],
        hints: ['Turn both fuels into dollars for a barrel first. A barrel has 42 gallons.', `Two barrels at ${each(g)} and one at ${each(d)}, less three barrels of crude. Then divide by three.`],
        solution: solution(`${each(c.spread)} on each barrel.`, [
          step('Gasoline for a barrel.', `${GALLONS} * ${each(v.gasoline)} = ${each(g)}`), step('Diesel for a barrel.', `${GALLONS} * ${each(v.diesel)} = ${each(d)}`), step('Two barrels of gasoline and one of diesel, less three of crude.', `2 * ${each(g)} + ${each(d)} - 3 * ${each(v.crude)} = ${each(c.total)}`), step('That was on three barrels.', `${each(c.total)} / 3 = ${each(c.spread)}`),
        ], 'The 3-2-1 crack spread: two of gasoline and one of diesel, less three of crude, all divided by three.', `Gasoline is ${each(g)} a barrel and diesel ${each(d)}. Two and one make ${each(2 * g + d)}. Three barrels of crude cost ${each(3 * v.crude)}. That leaves ${each(c.total)}, or ${each(c.spread)} a barrel, and the refinery still has to pay its running costs out of that.`),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => ({ capacity: r.step(80_000, 300_000, 10_000), runs: r.pick([0.8, 0.85, 0.9, 0.95]), margin: r.step(14, 30, 1), running: r.step(5, 10, 0.5) }), (v) => { const y = refineryYear(v); return y.left >= 6 && whole(y.daily / 1000) && whole(y.year * 10, y.perDollar * 100); }), y = refineryYear(v);
    return {
      kind: 'number', prompt: `A refinery can run ${daily(v.capacity)}, and does ${pct(v.runs)} of that. It makes ${each(v.margin)} on each barrel before its running costs, which are ${each(v.running)} a barrel. It runs 365 days a year. What does it earn in a year, and what is one more dollar of margin worth to it? You may need a calculator.`,
      fields: [
        blank('daily', 'Barrels a day', y.daily, 'int', { traps: [trap(v.capacity, `It runs only ${pct(v.runs)} of that.`)] }), blank('left', 'Left on each barrel', y.left, 'ps', { traps: [trap(v.margin, 'Take off what it costs to run.'), trap(v.margin + v.running, 'The running costs come out of the margin.')] }),
        blank('year', 'Earned in a year', y.year, 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap(y.perDay, 'That is one day.'), trap((v.capacity * y.left * 365) / 1e6, `It runs only ${pct(v.runs)} of what it could.`), trap((y.daily * v.margin * 365) / 1e6, 'Take off the running costs.')] }),
        blank('dollar', 'One more dollar of margin adds, a year', y.perDollar, 'usdm', { decimals: 1, within: { rel: 0.01 }, traps: [trap(y.daily / 1e6, 'That is one day.')] }),
      ],
      hints: ['How many barrels does it run, and what is left on each?', `${daily(y.daily)}, with ${each(y.left)} left on each. Then multiply by 365 days.`],
      solution: solution(`${usd(roundTo(y.year, 1))} a year. One more dollar of margin adds ${usd(roundTo(y.perDollar, 2))}.`, [
        step('What it runs in a day.', `${pct(v.runs)} * ${plain(v.capacity, 0)} = ${plain(y.daily, 0)}`), step('What is left on a barrel.', `${each(v.margin)} - ${each(v.running)} = ${each(y.left)}`), step('In a year.', `${plain(y.daily, 0)} * ${each(y.left)} * 365 = ${usd(roundTo(y.year, 1))}`), step('One dollar more on every barrel.', `${plain(y.daily, 0)} * $1 * 365 = ${usd(roundTo(y.perDollar, 2))}`),
      ], 'A refinery’s costs hardly move. Nearly every extra dollar of margin is profit, and so is nearly every dollar lost.', `It runs ${daily(y.daily)} and keeps ${each(y.left)} on each, so about ${usd(roundTo(y.year, 0))} a year. One dollar on the crack spread is worth ${usd(roundTo(y.perDollar, 0))}, which is ${pct(roundTo(y.perDollar / y.year, 2))} of that. That is why refining profits swing so much.`),
      seconds: 150,
    };
  }),

  drill('energy.basics/drop', 'Oil falls. What happens to the profit?', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ price: r.step(60, 90, 5), cost: r.step(22, 48, 1), fall: r.pick([0.1, 0.15, 0.2, 0.25, 0.3]) }), (v) => { const now = v.price - v.cost, then = v.price * (1 - v.fall) - v.cost; return then >= 5 && whole(v.price * v.fall * 2, ((now - then) / now) * 100) && (now - then) / now <= 0.75; }), now = v.price - v.cost, next = v.price * (1 - v.fall), then = next - v.cost, part = (now - then) / now;
      return {
        kind: 'number', prompt: `${producer(rng)} gets ${each(v.price)} for a barrel. It costs ${each(v.cost)} to produce, and that does not move with the price. Oil falls ${pct(v.fall)}. What is its profit on a barrel before and after, and by what percentage does it fall?`,
        fields: [
          blank('now', 'Profit on a barrel, before', now, 'ps'), blank('then', 'Profit on a barrel, after', then, 'ps', { traps: [trap(now * (1 - v.fall), `The price fell ${pct(v.fall)}. The cost did not, so the profit falls by more.`), trap(next, 'That is the new price. Take off the cost.')] }),
          blank('part', 'Fall in the profit, in percent', part, 'pct', { decimals: 0, traps: [trap(v.fall, 'That is the fall in the price. All of it comes out of the profit, because the cost stays.'), trap((now - then) / then, 'Compare with the profit before.'), trap(then / now, 'That is how much is left.')] }),
        ],
        hints: ['Work out the new price first. The cost is the same as before.', `The price falls by ${each(v.price * v.fall)}, and so does the profit. What part of ${each(now)} is that?`],
        solution: solution(`From ${each(now)} to ${each(then)}, a fall of ${pct(part)}.`, [step('Before.', `${each(v.price)} - ${each(v.cost)} = ${each(now)}`), step(`The price falls ${pct(v.fall)}.`, `${each(v.price)} * (1 - ${pct(v.fall)}) = ${each(next)}`), step('After, with the same cost.', `${each(next)} - ${each(v.cost)} = ${each(then)}`), step('Compare the fall with where it started.', `(${each(now)} - ${each(then)}) / ${each(now)} = ${pct(part)}`)],
          'The price moves and the cost stays, so the profit moves by more than the price.', `At ${each(v.price)} it keeps ${each(now)}. At ${each(next)} it keeps ${each(then)}. Oil fell ${pct(v.fall)} and the profit fell ${pct(part)}, because the costs stay where they are.`),
        seconds: 55,
      };
    }
    const place = producer(rng).split(' in ')[1], v = draw(rng, (r) => ({ price: r.step(60, 90, 5), low: r.step(18, 32, 1), high: r.step(36, 58, 1), fall: r.pick([0.1, 0.15, 0.2, 0.25]) }), (v) => [v.low, v.high].every((c) => { const now = v.price - c, part = (v.price * v.fall) / now; return part < 0.9 && whole(part * 100, (now / v.price) * 100, v.price * v.fall * 2); }) && v.high - v.low >= 10);
    const side = (cost: number) => { const now = v.price - cost, then = now - v.price * v.fall; return { now, then, part: 1 - then / now, room: now / v.price }; }, A = side(v.low), B = side(v.high), next = v.price * (1 - v.fall);
    const cells = (f: (s: typeof A, cost: number) => ReturnType<typeof ask>) => [f(A, v.low), f(B, v.high)];
    return {
      kind: 'grid', prompt: `Two producers in ${place} sell oil for ${each(v.price)} a barrel. One spends ${each(v.low)} on each barrel and the other ${each(v.high)}, and neither cost moves with the price. Oil falls ${pct(v.fall)}. What does that do to each of them? And how far could oil fall from ${each(v.price)} before nothing is left?`,
      head: ['', 'Low cost', 'High cost'],
      rows: [
        { label: 'Cost of a barrel', cells: [{ given: v.low, unit: 'ps' }, { given: v.high, unit: 'ps' }] },
        { label: 'Profit before', cells: cells((s) => ask(s.now, 'ps')) }, { label: 'Profit after', cells: cells((s, cost) => ask(s.then, 'ps', { traps: [trap(s.now * (1 - v.fall), 'The cost stays, so the whole fall in the price comes out of the profit.'), trap(next, 'That is the new price. Take off the cost.'), trap(next - (cost === v.low ? v.high : v.low), 'That is the other producer’s cost.')] })) },
        { label: 'Fall in profit', cells: cells((s) => ask(s.part, 'pct', { decimals: 0, traps: [trap(v.fall, 'That is the fall in the price.'), trap(1 - s.part, 'That is how much is left.')] })) },
        { label: 'Oil could fall by', cells: cells((s) => ask(s.room, 'pct', { decimals: 0, traps: [trap(1 - s.room, 'That is the cost as a part of the price. The rest is how far the price can fall.')] })) },
      ],
      hints: [`Oil falls to ${each(next)}. Take each producer’s own cost off both prices.`, 'For the last row: nothing is left when the price is down to the cost.'],
      solution: solution(`The profit of the low-cost producer falls ${pct(A.part)}, and that of the other one ${pct(B.part)}.`, [
        step('The new price.', `${each(v.price)} * (1 - ${pct(v.fall)}) = ${each(next)}`), step('Low cost: the profit before, after, and the fall.', `(${each(A.now)} - ${each(A.then)}) / ${each(A.now)} = ${pct(A.part)}`), step('High cost, the same way.', `(${each(B.now)} - ${each(B.then)}) / ${each(B.now)} = ${pct(B.part)}`),
        step('Nothing is left when the price reaches the cost. For the low-cost producer that is a long way down.', `(${each(v.price)} - ${each(v.low)}) / ${each(v.price)} = ${pct(A.room)}`), step('For the other one it is closer.', `(${each(v.price)} - ${each(v.high)}) / ${each(v.price)} = ${pct(B.room)}`),
      ], 'The same fall in the price hurts the producer with high costs the most. That cuts both ways: when oil goes up, its profit grows the fastest.', `Both lose ${each(v.price * v.fall)} on every barrel. For the low-cost one that is ${pct(A.part)} of its profit, and for the other ${pct(B.part)}. When oil falls, I ask first what a barrel costs, and then about debt and hedges.`),
      seconds: 120,
    };
  }),

  drill('energy.basics/rigs', 'A driller gets hit twice', [2, 3], (rng, level) => {
    const v = draw(rng, (r) => ({ before: r.step(50, 200, 10), after: r.step(30, 160, 10), rate: r.step(22_000, 34_000, 1000), next: r.step(17_000, 29_000, 1000), cost: r.step(13_000, 20_000, 1000) }), (v) => { const m0 = v.rate - v.cost, m1 = v.next - v.cost, kept = v.after / v.before; return kept >= 0.5 && kept <= 0.8 && kept !== m1 / m0 && kept + m1 / m0 > 1 && m0 >= 7000 && m1 >= 2000 && v.rate - v.next >= 3000 && v.next >= 0.7 * v.rate && whole(kept * 100, (m1 / m0) * 100, ((kept * m1) / m0) * 100); });
    const m0 = v.rate - v.cost, m1 = v.next - v.cost, t0 = (v.before * m0) / 1e6, t1 = (v.after * m1) / 1e6, kept = v.after / v.before, each1 = m1 / m0, fall = 1 - kept * each1, k = (x: number) => `$${plain(x, 0)}`;
    const setting = `A driller has ${v.before} rigs at work across the US, at ${k(v.rate)} a day each. Then oil falls. Its customers send ${v.before - v.after} rigs back, and to keep the others busy it lowers its rate to ${k(v.next)}. A working rig costs ${k(v.cost)} a day, mostly for its crew. A rig that stands still costs nothing here.`;
    if (level === 2) return {
      kind: 'grid', prompt: `${setting} What does it have left in a day, before and after, and by what percentage does that fall?`,
      head: ['', 'Before', 'After'],
      rows: [
        { label: 'Rigs at work', cells: [{ given: v.before, unit: 'int' }, ask(v.after, 'int', { traps: [trap(v.before - v.after, 'Those are the ones that came back.')] })] },
        { label: 'Left on each rig', cells: [ask(m0, 'usd', { decimals: 0, traps: [trap(v.rate, 'Take off what the rig costs to run.')] }), ask(m1, 'usd', { decimals: 0, traps: [trap(v.next, 'Take off what the rig costs to run.')] })] },
        { label: 'Left on all of them', cells: [ask(t0, 'usdm', { decimals: 2, traps: [trap((v.before * v.rate) / 1e6, 'Those are its sales. Take off what the rigs cost to run.')] }), ask(t1, 'usdm', { decimals: 2, traps: [trap((v.before * m1) / 1e6, 'Fewer rigs are at work now.'), trap((v.after * m0) / 1e6, 'The rate is lower now, too.'), trap((v.after * v.next) / 1e6, 'Those are its sales. Take off what the rigs cost to run.')] })] },
        { label: 'Fall, in percent', cells: ['', ask(fall, 'pct', { decimals: 0, traps: [trap(1 - (v.after * v.next) / (v.before * v.rate), 'That is the fall in sales. What is left falls by more, because a rig costs the same as before.'), trap(1 - kept, 'That is the fall in the number of rigs. Each one earns less, too.'), trap(1 - fall, 'That is how much is left.')] })] },
      ],
      hints: ['What does one rig leave after its own costs, at each of the two rates?', `${k(m0)} before and ${k(m1)} after. Multiply each by the rigs that are at work.`],
      solution: solution(`From ${usd(roundTo(t0, 3))} a day to ${usd(roundTo(t1, 3))}, a fall of ${pct(fall)}.`, [
        step('Before: what one rig leaves, times the rigs.', `${v.before} * (${k(v.rate)} - ${k(v.cost)}) = ${usd(roundTo(t0, 3))}`), step('After: fewer rigs, and each leaves less.', `${v.after} * (${k(v.next)} - ${k(v.cost)}) = ${usd(roundTo(t1, 3))}`), step('Compare.', `1 - ${usd(roundTo(t1, 3))} / ${usd(roundTo(t0, 3))} = ${pct(fall)}`),
      ], 'A producer loses on price. A service company loses on price and on volume.', `It had ${usd(roundTo(t0, 3))} a day left and now has ${usd(roundTo(t1, 3))}. ${pct(1 - kept)} fewer rigs are out, and each leaves ${pct(1 - each1)} less, because the crew costs the same as before. Together that is a fall of ${pct(fall)}.`),
      seconds: 120,
    };
    return {
      kind: 'number', prompt: `${setting} By what percentage does the money it has left fall? Look at each cause on its own first. You may need a calculator.`,
      fields: [
        blank('rigs', 'If only the number of rigs had fallen', 1 - kept, 'pct', { decimals: 0, traps: [trap(kept, 'That is how much is left.')] }),
        blank('rate', 'If only the rate had fallen', 1 - each1, 'pct', { decimals: 0, traps: [trap(1 - v.next / v.rate, 'That is the fall in the rate. The cost of a rig stays, so what is left of it falls by more.'), trap(each1, 'That is how much is left.')] }),
        blank('both', 'Both together', fall, 'pct', { decimals: 0, traps: [trap(2 - kept - each1, 'You added the two. The lower rate is earned on fewer rigs, so the two multiply.'), trap((1 - kept) * (1 - each1), 'Multiply what is left after each of them, and take that off 100%.'), trap(1 - fall, 'That is how much is left.')] }),
      ],
      hints: [`What does one rig leave after its cost, at ${k(v.rate)} and at ${k(v.next)}?`, `${pct(kept)} of the rigs are still out, and each leaves ${pct(each1)} of what it did.`],
      solution: solution(`${pct(1 - kept)} from fewer rigs, ${pct(1 - each1)} from the lower rate, and ${pct(fall)} together.`, [
        step('Fewer rigs at the old rate.', `1 - ${v.after} / ${v.before} = ${pct(1 - kept)}`), step('The same rigs at the new rate. The cost of a rig stays.', `1 - (${k(v.next)} - ${k(v.cost)}) / (${k(v.rate)} - ${k(v.cost)}) = ${pct(1 - each1)}`), step('Together: multiply what is left after each.', `1 - ${pct(kept)} * ${pct(each1)} = ${pct(fall)}`),
      ], 'Two falls at the same time multiply. Work with what is left after each of them.', `${pct(kept)} of the rigs are still working, and each leaves ${pct(each1)} of what it did. ${pct(kept)} of ${pct(each1)} is ${pct(1 - fall)}, so ${pct(fall)} is gone. That is why drillers often fall harder than the producers who hire them.`),
      seconds: 130,
    };
  }),

  drill('energy.basics/first-month', 'The first month of a well', [2], (rng) => {
    const v = draw(rng, (r) => ({ barrels: r.step(16_000, 36_000, 1000), price: r.step(60, 85, 5), royalty: r.pick([0.2, 0.25]), tax: 0.05, running: r.step(5, 12, 1), cost: r.step(7, 12, 1) }), (v) => { const s = (v.barrels * v.price) / 1e6, roy = s * v.royalty, tax = (s - roy) * v.tax, run = (v.barrels * v.running) / 1e6; return addsUp(2, s - roy - tax - run, s, -roy, -tax, -run) && whole(s * 100, roy * 100); });
    const n = netback({ benchmark: v.price, royalty: v.royalty, tax: v.tax, running: v.running }), m = (x: number) => (v.barrels * x) / 1e6, sales = m(v.price), owner = sales * v.royalty, tax = (sales - owner) * v.tax, run = m(v.running), left = m(n.netback), show = (x: number) => usd(roundTo(x, 2));
    return {
      kind: 'number', prompt: `A new well in ${lowTax(producer(rng)).split(' in ')[1]} cost ${usd(v.cost)}. In its first month it makes ${plain(v.barrels, 0)} barrels, and oil sells for ${each(v.price)}. The owner of the minerals gets ${pct(v.royalty)} of the sales. The state takes ${pct(v.tax)} of the company’s own part. Running the well costs ${each(v.running)} for each barrel it makes. How much of the month is left for the company? Answer in millions, with two decimals.`,
      fields: [
        blank('sales', 'Sales', sales, 'usdm', { decimals: 2 }), blank('owner', 'To the owner of the minerals', owner, 'usdm', { decimals: 2 }),
        blank('tax', 'To the state', tax, 'usdm', { decimals: 2, traps: [trap(sales * v.tax, 'The state taxes the company’s own part of the sales here. Take the royalty off first.')] }),
        blank('left', 'Left for the company', left, 'usdm', { decimals: 2, within: { abs: 0.011 }, traps: [trap(sales - owner - tax, 'Take off the cost of running the well.'), trap(sales - tax - run, 'The mineral owner’s part comes off as well.'), trap(sales - owner - run, 'The state takes its part, too.'), trap(sales - owner - tax - run * (1 - v.royalty), 'The mineral owner pays none of the running costs.')] }),
      ],
      hints: ['Go from the top: sales, then the royalty, then the state, then the bills.', `Sales are ${show(sales)}. After the royalty the company has ${show(sales - owner)}.`],
      solution: solution(`${show(left)} is left. The well cost ${usd(v.cost)}, and it will make less in the second month.`, [
        step('Sales.', `${plain(v.barrels, 0)} * ${each(v.price)} = ${usd(roundTo(sales, 4))}`), step('The mineral owner takes a part of the sales.', `${pct(v.royalty)} * ${usd(roundTo(sales, 4))} = ${usd(roundTo(owner, 4))}`), step('The state takes a part of what the company sells.', `${pct(v.tax)} * (${usd(roundTo(sales, 4))} - ${usd(roundTo(owner, 4))}) = ${show(tax)}`), step('Running the well, on every barrel it makes.', `${plain(v.barrels, 0)} * ${each(v.running)} = ${show(run)}`),
        step('What is left.', `${show(sales)} - ${show(owner)} - ${show(tax)} - ${show(run)} = ${show(left)}`),
      ], 'Sales, less the royalty, less production tax, less running costs. Most of the money was spent before the first barrel.', `The well sold ${show(sales)}. The mineral owner took ${show(owner)}, the state ${show(tax)}, and running it cost ${show(run)}. So about ${show(left)} came back in the first month, on a well that cost ${usd(v.cost)}. The next question is how fast it fades.`),
      seconds: 120,
    };
  }),

  drill('energy.basics/regions', 'Where is that, and what comes out?', [1], (rng) => {
    const chosen = rng.some(REGIONS, 5), extra = rng.pick(REGIONS.filter((r) => !chosen.includes(r)));
    return {
      kind: 'match', prompt: `A client in ${rng.pick(CITIES)} wants to buy wells and asks where. Which region fits each line?`,
      pairs: chosen.map((r) => ({ left: r.clue, right: r.name })), extra: [extra.name],
      hints: ['Start with the state, if the line names one.', 'The Permian is the largest for oil, and the Marcellus for gas.'],
      solution: solution('Each region has a place on the map and a product.', chosen.map((r) => step(`**${r.name}.** ${r.why}`)), 'Two to know by heart: the Permian for oil, the Marcellus for gas.', 'The Permian in West Texas and New Mexico is the largest for oil. For gas it is the Marcellus, under Pennsylvania and its neighbors. The Haynesville is gas close to the export plants, the Bakken is oil in North Dakota, and the Eagle Ford is South Texas.'),
      seconds: 45,
    };
  }),
];
