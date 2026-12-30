/** A Sunday when power was free at noon. Three companies that are paid in three ways: at the market price, under a contract, and at a rate that a regulator sets. What each one lives on, and what makes it worth more. */
import { millions } from '~/core/fmt';
import { same, sum } from '~/core/num';
import { contractValue, debtFor, marginalPrice, plantYear, revenueRequirement, sparkSpread } from '~/finance/energy/power';
import { $, ask, dial, each, field, keep, MADE_UP, n, options, out, pct, play, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

/** The gas plant: megawatt-hours it makes in an hour, MMBtu of gas for each, and what one MMBtu costs. */
const SIZE = 500, BURNS = 7, GAS = 3;
/** That Sunday in April, in blocks of three hours: when each starts, and what a megawatt-hour sells for. */
const HOURS = 3, DAY: [string, number][] = [['12 a.m.', 22], ['3 a.m.', 19], ['6 a.m.', 29], ['9 a.m.', 8], ['Noon', 0], ['3 p.m.', 12], ['6 p.m.', 70], ['9 p.m.', 34]];
const FUEL = sparkSpread({ power: 0, gas: GAS, heatRate: BURNS }).fuel, EVENING = DAY[6][1];
/** The plant runs in every block that pays at least `rule`. */
function run(rule: number) {
  const on = DAY.filter(([, p]) => p >= rule), hours = on.length * HOURS, power = sum(on.map(([, p]) => p)) * HOURS * SIZE, gas = hours * SIZE * FUEL;
  return { power, gas, keeps: power - gas, least: Math.min(...on.map(([, p]) => p)), missed: Math.max(...DAY.map(([, p]) => (p < rule ? p : -1))) };
}
const BEST = plantYear({ plant: { capacity: SIZE, heatRate: BURNS }, gas: GAS, blocks: DAY.map(([name, power]) => ({ name, hours: HOURS, power })) }), MOST = BEST.margin * 1e6;

/** What the solar farm is paid for a megawatt-hour, the cash it brings in, in millions, and for how long. */
const FIXED = 35, CASH = 6.5, YEARS = 20, RATE = 0.07;
/** The utility: what it has built, in millions, the part that shareholders paid for, and what the state allows them on it. */
const BUILT = 10_000, HALF = 0.5, ALLOWED = 0.1;
/** The old gas plant that sets the price of power burns this much. */
const OLD = 10;
const three = ({ lines, gas, rate }: Record<string, number>) => ({
  utility: revenueRequirement({ rateBase: BUILT + lines, equityShare: HALF, allowedReturn: ALLOWED, debtCost: 0.05, operating: 1500, depreciation: 400 }).profit,
  plant: marginalPrice({ gas, setter: OLD, own: BURNS }),
  solar: contractValue({ cash: CASH, years: YEARS, rate: RATE, to: rate }).after,
});
const TODAY = three({ lines: 0, gas: GAS, rate: RATE });
const LOAN = debtFor({ cash: CASH, coverage: 1.3, rate: 0.06, years: 15 });

export const lesson: Lesson = {
  id: 'energy.power',
  title: 'Power was free at noon. Who still got paid?',
  blurb: 'Run a gas plant for a day, and see why three power companies live on three different things.',
  minutes: 7,
  steps: [
    text(`It is a bright, windy Sunday in April in Texas. At noon there is so much sun and wind that a megawatt-hour (MWh) of electricity, about what a home uses in a month, sells for nothing.\n\nThree companies are watching. A gas plant sells its power at the market price. A solar farm has sold all of its power for the next ${YEARS} years, at ${each(FIXED)} for each megawatt-hour. And a utility owns the poles and wires.\n\n> note: ${MADE_UP}`),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'Which of them earns something in that hour?',
      options: options('The solar farm and the utility.', 'One has a buyer who agreed to a price years ago. The other charges for the use of its wires, at a rate the state has set.', [
        ['Nobody, because the power is free.', 'That is what the market pays. But two of the three do not live on the market price.'],
        ['All three, because people still use the power.', 'They do. But the gas plant gets the market price, and that is zero. If it runs, it has to pay for the gas as well.'],
        ['Only the utility, because it owns the wires.', 'It is paid for its wires. But the solar farm is paid too, because its buyer owes the price in the contract.'],
      ]),
      solution: solution('The solar farm and the utility.', [
        step('What matters is who sets the price that a company gets.', undefined, { type: 'table', head: ['', 'Who sets its price', 'At noon it gets'], rows: [['Solar farm', 'A contract', `${each(FIXED)}`], ['Utility', 'A regulator', 'Its usual rate'], ['Gas plant', 'The market', 'Nothing']] }),
        step('The contract of the solar farm is called a [[power purchase agreement]], or PPA.'),
      ]),
    }),
    play({
      title: 'Run the gas plant for a day',
      text: `It burns ${BURNS} [[MMBtu]] of gas for each megawatt-hour, at ${each(GAS)} each, and makes ${SIZE} megawatt-hours in an hour. Give it one rule for the day: the lowest price at which it runs.`,
      dials: [dial('rule', 'Lowest price it runs at', 'ps', 0, [0, 36, 3], 0)],
      work: ({ rule }) => {
        const r = run(rule);
        return {
          out: [out('Power sold', r.power, { unit: 'usd', decimals: 0 }), out('Gas burned', r.gas, { unit: 'usd', decimals: 0 }), out('Left after the gas', r.keeps, { unit: 'usd', decimals: 0, strong: true })],
          chart: { kind: 'stack', title: 'Price of a megawatt-hour, by time of day', labels: DAY.map(([at]) => at), series: [{ name: 'The plant runs', values: DAY.map(([, p]) => (p >= rule ? p : 0)) }, { name: 'It is off', values: DAY.map(([, p]) => (p >= rule ? 0 : p)) }], unit: 'ps' },
          say: r.missed < 0 ? `It never stops. At noon it burns ${each(FUEL * SIZE)} of gas an hour, and the power sells for nothing.` : `The cheapest hours it runs in pay ${each(r.least)}. The best hours it misses pay ${each(r.missed)}.`,
        };
      },
      goal: {
        text: 'Make as much money as you can in this one day.',
        done: ({ rule }) => same(run(rule).keeps, MOST),
        hint: 'What does the gas for one megawatt-hour cost?',
        after: `The best rule is the cost of its gas: ${BURNS} times ${each(GAS)} is ${each(FUEL)}. What power pays above that is the [[spark spread]]. The three hours after 6 p.m. brought in ${each(BEST.rows[6].made * 1e6)} of the ${each(MOST)}, because the sun goes down just as people cook and turn on the lights.`,
      },
    }),
    scene(
      ['renata', 'The solar farm was paid at noon. So is it the best business of the three?'],
      ['theo', `It is a safe one. The price is fixed and sunshine costs nothing, so a bank will lend it a lot. But when power costs ${each(EVENING)}, it still gets ${each(FIXED)}. And by then it is dark.`],
      ['dana', 'The utility is safe too. Nobody else may serve its area, so the state decides what it can charge: its costs, plus a fair profit on what it has built.'],
      ['hollis', 'So it always wants to build more. I have never met a utility that thought it had enough poles.'],
    ),
    ask({
      kind: 'sort', seconds: 45,
      prompt: 'Who sets the price that each of these gets?',
      bins: [{ id: 'state', label: 'Regulator' }, { id: 'contract', label: 'Contract' }, { id: 'market', label: 'Market' }],
      cards: [
        { text: 'The company that owns the gas pipes under a city', bin: 'state', why: 'Nobody would lay a second set of pipes. So it has no competitor, and a regulator sets what it may charge.' },
        { text: 'A battery that fills up at noon and sells at 8 p.m.', bin: 'market', why: 'It lives on the gap between two market prices of the same day.' },
        { text: 'A wind farm that has promised its power to a software company for fifteen years', bin: 'contract', why: 'The software company pays the agreed price, whatever the market does.' },
        { text: 'A coal plant that sells its power one day at a time', bin: 'market', why: 'Like the gas plant, it takes what the market pays that day.' },
        { text: 'The only water company in a town', bin: 'state', why: 'Its customers cannot go anywhere else, so it may not choose its own price.' },
        { text: 'A nuclear plant with a data center as its only buyer for twenty years', bin: 'contract', why: 'Its one buyer pays the agreed price for twenty years. So it earns no more when power gets expensive.' },
      ],
      solution: solution('A regulator for the pipes and the water, a contract for the wind farm and the nuclear plant, and the market for the battery and the coal plant.', [step('The same kind of plant can be in two groups. What counts is how it sells its power, more than how it makes it.')]),
    }),
    play({
      title: 'What makes each of them worth more?',
      text: `The utility’s [[rate base]], what it has built less depreciation, is ${millions(BUILT)}. The state allows shareholders ${pct(ALLOWED)} a year on their half of it. The solar farm brings in ${$(CASH)} a year for ${YEARS} years. And the price of power is set by an old gas plant that burns ${OLD} MMBtu where yours burns ${BURNS}.`,
      dials: [dial('lines', 'New lines built', 'usdm', 0, [0, 2000, 500], 0), dial('gas', 'Price of gas', 'ps', GAS, [2, 8, 0.5], 2), dial('rate', 'Interest rates', 'pct', RATE, [0.05, 0.09, 0.005], 1)],
      work: ({ lines, gas, rate }) => {
        const t = three({ lines, gas, rate }), said = [
          lines > 0 && `Shareholders paid for ${$(lines * HALF)} of the new lines, and earn ${pct(ALLOWED)} on that.`,
          !same(gas, GAS) && `Power costs ${each(t.plant.power)} now, and your plant burns ${each(BURNS * gas)} of gas to make it.`,
          !same(rate, RATE) && `At ${pct(rate)}, the solar farm’s fixed cash is worth ${rate < RATE ? 'more' : 'less'}.`,
        ].filter(Boolean);
        return {
          out: [out('Utility: profit in a year', t.utility), out('Gas plant: left per MWh', t.plant.spread, { unit: 'ps' }), out('Solar farm: worth today', t.solar)],
          say: said.length ? said.join(' ') : 'This is where the three of them stand today.',
        };
      },
      goal: {
        text: 'Make all three better off than they are today.',
        done: (v) => { const t = three(v as Record<string, number>); return t.utility > TODAY.utility + 1e-6 && t.plant.spread > TODAY.plant.spread + 1e-6 && t.solar > TODAY.solar + 1e-6; },
        hint: 'Try the price of gas both ways, and watch the gas plant.',
        after: 'More expensive gas is good for this gas plant. The old plant’s fuel sets the price of power, and yours needs less of it. The utility earns more when it builds more. And the solar farm is like a bond: its cash is fixed, so it is worth more when rates fall.',
      },
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const heat = r.pick([6.5, 7, 7.5, 8]), gas = r.pick([2.5, 3, 3.5, 4, 5]), power = r.step(30, 80, 1), size = r.pick([400, 500, 600, 800, 1000]), hours = r.step(3000, 6000, 500); return { heat, gas, power, size, hours, s: sparkSpread({ power, gas, heatRate: heat }) }; }, (v) => whole(v.s.spread, (v.s.spread * v.size * v.hours) / 1e6) && v.s.spread >= 8 && v.s.spread <= 35), year = (d.s.spread * d.size * d.hours) / 1e6;
      return {
        kind: 'number', seconds: 60,
        prompt: `Another gas plant burns ${n(d.heat)} MMBtu for each megawatt-hour. Gas costs ${each(d.gas)} and power sells for ${each(d.power)}. It makes ${n(d.size, 0)} megawatt-hours in an hour, and runs for ${n(d.hours, 0)} hours a year at these prices. What is its spark spread, and what does that come to in a year?`,
        fields: [
          field('spread', 'Spark spread', d.s.spread, 'ps', { traps: [trap(d.power - d.gas, `That takes off one MMBtu of gas. The plant burns ${n(d.heat)} for each megawatt-hour.`), trap(d.s.fuel, 'That is what the gas costs. Take it off the price of power.')] }),
          field('year', 'In a year', year, 'usdm', { traps: [trap((d.power * d.size * d.hours) / 1e6, 'That is what the power sells for. The gas has to be paid out of it.')] }),
        ],
        hints: ['Start with the gas that goes into one megawatt-hour.'],
        solution: solution(`${each(d.s.spread)} for each megawatt-hour, and ${$(year)} in a year.`, [
          step('The gas for one megawatt-hour costs this much.', `${n(d.heat)} * ${each(d.gas)} = ${each(d.s.fuel)}`),
          step('Take it off the price of power.', `${each(d.power)} - ${each(d.s.fuel)} = ${each(d.s.spread)}`),
          step('Then multiply by everything it makes in a year. Wages, repairs and starting it up still have to come out of this.', `${each(d.s.spread)} * ${n(d.size, 0)} * ${n(d.hours, 0)} = ${$(year)}`),
        ]),
      };
    }),
    ask((rng) => {
      const years = rng.pick([15, 20, 25]), rate = rng.pick([0.06, 0.07, 0.08]), to = rate + 0.01, long = -contractValue({ cash: 10, years, rate, to }).change, short = -contractValue({ cash: 10, years: 5, rate, to }).change;
      return {
        kind: 'recall', talk: 40, seconds: 75,
        prompt: `Your turn, out loud. “Interest rates go up from ${pct(rate)} to ${pct(to)}. Who is hurt the most: a solar farm with a ${years}-year contract, a utility, or a gas plant that sells at the daily price?”`,
        points: [
          { id: 'solar', must: true, text: `The solar farm. Its cash is fixed for ${years} years, and it is worth less at a higher rate.` },
          { id: 'utility', must: true, text: 'The utility comes next. It can ask the regulator for a higher return, and that takes a while.' },
          { id: 'plant', must: true, text: 'The gas plant is hurt the least. It lives on the next few years of power and gas prices.' },
          { id: 'size', text: `Puts a size on it: ${years} years of fixed cash lose about ${pct(long, 0)}, and five years lose about ${pct(short, 0)}.` },
          { id: 'debt', text: 'Asks about debt, because a loan with a floating rate hurts any of them at once.' },
        ],
        solution: solution(`The solar farm. Its price is fixed for ${years} years, so its cash cannot rise, and that cash is worth about ${pct(long, 0)} less when rates go from ${pct(rate)} to ${pct(to)}. The utility comes next. It pays more on new debt, but it can ask its regulator for a higher return, and that takes a while. The gas plant is hurt the least. Most of its value is in the next few years, and five years of cash lose only about ${pct(short, 0)}. Power and gas prices matter far more to it. Then I would ask who has debt with a floating rate, because that hurts at once.`, [step('Who is hurt the most, why, who can do something about it, and what else to ask.')]),
        follow: [
          { ask: 'Who pays for a solar farm, and why will a bank lend it so much?', answer: `A bank, the owner, and sometimes an investor who wants the tax credits, which is called [[tax equity]]. The bank lends a lot because it can count on the cash. The price is agreed before the farm is built, and sunshine costs nothing. Say it brings in ${$(CASH)} a year. The bank wants that to cover each payment 1.3 times, so the farm can pay ${$(LOAN.payment)} a year. Over fifteen years at 6%, that carries a loan of about ${$(LOAN.debt, 0)}, more than seven times the yearly cash. The rules for the tax credits keep changing, so look them up before you name one.` },
          { ask: 'How would you value each of the three?', answer: 'The utility on its earnings, with a P/E, because they are steady. Then I would ask how fast it may build. The solar farm like a bond: discount the cash in the contract, and be careful with what the power sells for afterwards. The gas plant on a few years of cash at a low multiple, after checking which power and gas prices it assumes.' },
          { ask: 'Why would anybody buy an old gas plant that hardly ever runs?', answer: 'For a few hours a year. On the hottest and coldest days power can cost a hundred times what it does on a normal one, and an old plant is cheap to buy. In some markets it is also paid just for being ready, which is called a capacity payment. Most of Texas has no such payment.' },
        ],
      };
    }),
    keep('Power was free at noon, and only the company that lives on the market price went without. So before you value a power company, ask who sets its price: a regulator, a contract or the market.'),
  ],
};
