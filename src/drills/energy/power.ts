/** Power: what a regulated utility may earn and what waiting costs it, when a gas plant runs and what a year of it brings in, how large a loan a solar or wind farm can carry, and who is hurt when interest rates go up. */
import { debtFor, marginalPrice, outputOf, plantYear, regulatoryLag, revenueRequirement, sparkSpread } from '~/finance/energy/power';
import { annuity } from '~/finance/tvm';
import { drill, many, options, pct, plain, roundTo, solution, step, trap, type Drill, type Rng } from '~/drills/kit';
import { addsUp, ask, blank, cardSteps, deal, draw, each, HOURS, mx, usd, whole, type Card } from './_kit';

/** In millions, to the first decimal. */
const one = (x: number): string => (x < 0 ? `-${usd(roundTo(-x, 1))}` : usd(roundTo(x, 1)));
/** Dollars for one megawatt-hour, below zero too. */
const ps = (x: number): string => (x < 0 ? `-${each(-x)}` : each(x));
/** What a dollar a year is worth today, the way a table of factors prints it. */
const factor = (rate: number, years: number): number => roundTo(annuity(1, rate, years), 2);
const TAX = 0.25;

const GROWS: Card[] = [
  ['It builds a $500m line that the commission has approved', 'up', 'The line goes into the rate base, and shareholders earn the allowed return on their part of it.'],
  ['It puts up new poles and wires in place of old ones, with approval', 'up', 'New equipment adds to the rate base, and that is what it earns a return on.'],
  ['The commission lifts its allowed return from 9.5% to 10%', 'up', 'The same rate base earns more.'],
  ['The commission lets it use more equity and less debt', 'up', 'The allowed return is on the equity part. Interest is only passed on.'],
  ['Gas for its plants gets dearer', 'no', 'Fuel is passed on to customers at cost, with no profit on top.'],
  ['It hires 200 more people to repair the wires', 'no', 'Wages are a running cost. Customers pay them, and nothing is added for shareholders.'],
  ['It buys more power from the utility next door', 'no', 'Bought power is passed on at cost, like fuel.'],
  ['It builds nothing for a year, and its plants get older', 'no', 'Depreciation comes off the rate base, so there is less to earn a return on.'],
  ['It has to pay a fine for breaking a safety rule', 'no', 'Commissions do not let customers pay for that, so shareholders do.'],
];

/** A farm that runs on sun or wind, with a share of full output that is normal for it. */
const farm = (r: Rng) => { const wind = r.chance(0.5); return { name: wind ? 'wind farm' : 'solar farm', less: wind ? 'wind' : 'sun', size: 10 * r.int(8, 30), runs: wind ? r.pick([0.35, 0.4, 0.45]) : r.pick([0.2, 0.25, 0.3]), price: r.int(28, 55) }; };
/** What it sells in a year, in millions, to the first decimal. */
const sold = (v: { size: number; runs: number; price: number }): number => roundTo(outputOf(v.size, v.runs) * v.price, 1);

export const drills: Drill[] = [
  drill('energy.power/grows', 'What lifts a utility’s profit?', [1], (rng) => {
    const cards = deal(rng, GROWS, { up: 3, no: 3 });
    return {
      kind: 'sort', prompt: `A state commission sets what a utility in ${rng.pick(['Indiana', 'Georgia', 'Arizona', 'Colorado', 'Florida', 'Michigan'])} may charge. Its shareholders ask what will lift its profit over the next few years, once rates have been set again. Which of these do?`,
      bins: [{ id: 'up', label: 'Lifts its profit' }, { id: 'no', label: 'Does not' }], cards,
      hints: ['It earns a return on what it has built, and only on the part that shareholders paid for.', 'Costs such as fuel and wages go to customers one for one. Ask whether the rate base, the equity part or the allowed return goes up.'],
      solution: solution('Its profit is the rate base, times the part paid for with equity, times the allowed return.', cardSteps(cards), 'A utility grows by building, with approval. It earns nothing on fuel, wages or bought power.', 'A utility’s profit is three numbers multiplied: the rate base, the share of it paid for with equity, and the return that the commission allows. So new lines and wires lift it, and so does a higher allowed return. Fuel and wages are passed on at cost. And if it builds nothing, the rate base shrinks every year with depreciation.'),
      seconds: 45,
    };
  }),

  drill('energy.power/utility', 'What a utility may earn', [1, 2, 3], (rng, level) => {
    const v = draw(rng, (r) => ({ base: 500 * r.int(8, 40), equity: r.pick([0.45, 0.5, 0.55]), allowed: r.pick([0.09, 0.095, 0.1, 0.105]), debt: r.pick([0.04, 0.045, 0.05]), adds: 100 * r.int(5, 20), run: 100 * r.int(8, 40), wears: r.pick([0.03, 0.035, 0.04]), cents: r.step(9, 16, 0.5), life: r.pick([30, 40, 50]), months: r.pick([12, 18, 24]) }), (v) => {
      const profit = v.base * v.equity * v.allowed, interest = v.base * (1 - v.equity) * v.debt, extra = v.adds * v.equity * v.allowed;
      if (level === 1) return whole(profit * 2, extra * 4) && v.adds <= 0.2 * v.base;
      if (level === 2) return whole(profit / 3, interest, v.base * v.wears) && v.run / v.base >= 0.12 && v.run / v.base <= 0.22;
      const costs = (v.adds * (1 - v.equity) * v.debt + v.adds / v.life) * (1 - TAX);
      return whole(profit * 2, extra * 4, costs * 10) && v.adds >= 0.08 * v.base && v.adds <= 0.2 * v.base;
    });
    const profit = roundTo(v.base * v.equity * v.allowed, 4), own = roundTo(v.base * v.equity, 4);
    if (level === 1) {
      const more = roundTo(v.adds * v.equity * v.allowed, 4);
      return {
        kind: 'number', prompt: `A utility has built plants, poles and wires that come to ${usd(v.base)} after depreciation. That is its rate base. Shareholders paid for ${pct(v.equity)} of it, and lenders for the rest. A state commission lets it earn ${pct(v.allowed)} a year on the shareholders’ part. How much profit is that? Now the commission approves ${usd(v.adds)} of new lines, paid for in the same way. How much more profit is that a year?`,
        fields: [
          blank('own', 'The shareholders’ part', own, 'usdm', { traps: [trap(v.base, `Lenders paid for ${pct(1 - v.equity)} of that.`)] }), blank('profit', 'Profit it may earn in a year', profit, 'usdm', { decimals: 1, traps: [trap(v.base * v.allowed, 'The allowed return is on the shareholders’ part only.')] }),
          blank('more', 'More profit from the new lines', more, 'usdm', { decimals: 1, traps: [trap(v.adds * v.allowed, 'Shareholders pay for only a part of the new lines too.'), trap(v.adds, 'That is what the lines cost.')] }),
        ],
        hints: ['Which part of the rate base did shareholders pay for? The allowed return is on that.', `Shareholders have ${usd(own)} in it. For the new lines it is ${pct(v.equity)} of ${usd(v.adds)}.`],
        solution: solution(`${usd(profit)} a year, and ${usd(more)} more with the new lines.`, [
          step('The shareholders’ part.', `${usd(v.base)} * ${pct(v.equity)} = ${usd(own)}`), step('What it may earn on that.', `${usd(own)} * ${pct(v.allowed)} = ${usd(profit)}`), step('The same for the new lines.', `${usd(v.adds)} * ${pct(v.equity)} * ${pct(v.allowed)} = ${usd(more)}`),
        ], 'A utility earns an allowed return on the equity part of its rate base. It grows by building more, with approval.', `A utility earns a return on what it has built. Its rate base is ${usd(v.base)}, and shareholders paid for ${pct(v.equity)} of it. The commission allows ${pct(v.allowed)} on that part, so ${usd(profit)} a year. Selling more power does little for it, because rates are set again. Building does more: ${usd(v.adds)} of approved lines add ${usd(more)} a year.`),
        seconds: 75,
      };
    }
    if (level === 2) {
      const sales = Math.max(1, Math.round((v.run + v.base * v.wears + (v.base - own) * v.debt + profit * (4 / 3)) / (10 * v.cents))), q = revenueRequirement({ rateBase: v.base, equityShare: v.equity, allowedReturn: v.allowed, debtCost: v.debt, operating: v.run, depreciation: v.base * v.wears, tax: TAX, sales }), debt = v.base - own;
      return {
        kind: 'grid', prompt: `A commission adds up what a year of service costs a utility, and that is what customers pay. The rate base is ${usd(v.base)}. Shareholders paid for ${pct(v.equity)} of it and may earn ${pct(v.allowed)} on that, after tax of ${pct(TAX)}. Lenders paid for the rest, and get ${pct(v.debt)}. Customers will use ${many(sales, 'million MWh', 'million MWh')} of power. What do they pay in all, and for each kilowatt-hour? A megawatt-hour, or MWh, is 1,000 kilowatt-hours.`,
        head: ['$ in millions', 'In the year'],
        rows: [
          { label: 'Fuel and running costs', cells: [{ given: v.run, unit: 'usdm' }] }, { label: 'Depreciation', cells: [{ given: v.base * v.wears, unit: 'usdm' }] },
          { label: 'Interest', cells: [ask(q.interest, 'usdm', { traps: [trap(v.base * v.debt, 'Lenders paid for only a part of the rate base.')] })] }, { label: 'Profit', cells: [ask(q.profit, 'usdm', { traps: [trap(v.base * v.allowed, 'The allowed return is on the shareholders’ part only.')] })] },
          { label: 'Income tax on that profit', cells: [ask(q.incomeTax, 'usdm', { traps: [trap(q.profit * TAX, 'The profit is what is left after tax. Divide it by one minus the tax rate to get the profit before tax.')] })] },
          { label: 'What customers pay', cells: [ask(q.total, 'usdm', { traps: [trap(q.total - q.incomeTax, 'Customers pay the tax on the profit too.')] })], total: true },
          { label: 'For each kilowatt-hour, in cents', cells: [ask(q.cents!, 'num', { decimals: 1, within: { abs: 0.06 }, traps: [trap(roundTo(q.total / sales, 1), 'That is dollars for a megawatt-hour. It has 1,000 kilowatt-hours, and a dollar has 100 cents.')] })] },
        ],
        hints: ['Interest is on the lenders’ part and profit on the shareholders’ part. Customers also pay the tax on that profit.', `Shareholders have ${usd(own)} in it, and lenders ${usd(debt)}. Before tax the profit has to be ${usd(q.profit)} over ${pct(1 - TAX)}.`],
        solution: solution(`${usd(q.total)} a year, or ${plain(q.cents!, 1)} cents for each kilowatt-hour.`, [
          step('Interest on the lenders’ part.', `${usd(debt)} * ${pct(v.debt)} = ${usd(q.interest)}`), step('Profit on the shareholders’ part.', `${usd(own)} * ${pct(v.allowed)} = ${usd(q.profit)}`), step('The tax that comes on top of that profit.', `${usd(q.profit)} / (1 - ${pct(TAX)}) - ${usd(q.profit)} = ${usd(q.incomeTax)}`),
          step('Add it all up.', `${usd(v.run)} + ${usd(v.base * v.wears)} + ${usd(q.interest)} + ${usd(q.profit)} + ${usd(q.incomeTax)} = ${usd(q.total)}`), step('Dollars for each megawatt-hour.', `${usd(q.total)} / ${sales}m = ${each(roundTo(q.total / sales, 2))}`), step('In cents for each kilowatt-hour.', `${each(roundTo(q.total / sales, 2))} * 100 / 1,000 = ${plain(q.cents!, 1)}`),
        ], 'What customers pay is called the revenue requirement: running costs, depreciation, interest, the allowed profit and the tax on it.', `The commission adds up five things. Running costs and depreciation come to ${usd(v.run + v.base * v.wears)}. Interest is ${usd(q.interest)}, and the allowed profit ${usd(q.profit)}. That profit is after tax, so customers pay another ${usd(q.incomeTax)} for the tax. In all it is ${usd(q.total)}, or about ${plain(q.cents!, 1)} cents for each kilowatt-hour. If people use less power than expected, the utility collects less until rates are set again.`),
        seconds: 130,
      };
    }
    const g = regulatoryLag({ rateBase: v.base, equityShare: v.equity, allowedReturn: v.allowed, debtCost: v.debt, spent: v.adds, life: v.life, months: v.months, tax: TAX }), interest = roundTo(v.adds * (1 - v.equity) * v.debt, 4), worn = v.adds / v.life, costs = profit - g.earned, all = (v.base + v.adds) * v.equity, years = v.months / 12, wait = v.months === 18 ? 'a year and a half' : many(years, 'year');
    return {
      kind: 'number', prompt: `A utility has a rate base of ${usd(v.base)}. Shareholders paid for ${pct(v.equity)} of it, and the commission allows them ${pct(v.allowed)} on that. It has just finished ${usd(v.adds)} of new lines, paid for in the same way, with debt at ${pct(v.debt)}. The lines wear out over ${v.life} years. But it will take ${wait} until rates include them. Until then the utility pays the interest and the depreciation itself, and saves tax of ${pct(TAX)} on both. What does it really earn while it waits? You may need a calculator.`,
      fields: [
        blank('old', 'Profit from the old rates', profit, 'usdm', { decimals: 1, traps: [trap(g.allowed, 'Rates do not include the new lines yet.')] }), blank('costs', 'The new lines cost, in a year after tax', costs, 'usdm', { decimals: 1, traps: [trap(interest + worn, `That is before tax. It saves ${pct(TAX)} of it.`)] }),
        blank('return', 'Return it really earns', g.return, 'pct', { decimals: 1, traps: [Math.abs((profit - costs) / own - g.return) > 0.0012 && trap((profit - costs) / own, 'Shareholders have paid for a part of the new lines too. Count that.')] }), blank('missed', 'Missed by the time rates go up', g.missed, 'usdm', { decimals: 1, within: { abs: 0.15 }, traps: [v.months !== 12 && trap(g.allowed - g.earned, `That is for one year. It waits ${wait}.`)] }),
      ],
      hints: ['The old rates pay for the old rate base only. The new lines already cost interest and depreciation.', `Interest is ${usd(interest)} and depreciation ${usd(roundTo(worn, 2))} a year, before tax. Shareholders now have ${usd(all)} in it.`],
      solution: solution(`It earns ${pct(roundTo(g.return, 3))} where ${pct(v.allowed)} is allowed, and misses ${usd(roundTo(g.missed, 1))}.`, [
        step('Profit from the old rates.', `${usd(v.base)} * ${pct(v.equity)} * ${pct(v.allowed)} = ${usd(profit)}`), step('Interest and depreciation on the new lines, after tax.', `(${usd(interest)} + ${usd(roundTo(worn, 4))}) * (1 - ${pct(TAX)}) = ${usd(roundTo(costs, 2))}`),
        step('What is left, over all that shareholders have in it now.', `(${usd(profit)} - ${usd(roundTo(costs, 2))}) / ${usd(all)} = ${pct(roundTo(g.return, 3))}`), step(`Allowed would be ${usd(roundTo(g.allowed, 2))} a year. It falls short of that for ${wait}.`, `(${usd(roundTo(g.allowed, 2))} - ${usd(roundTo(g.earned, 2))}) * ${plain(years, 1, true)} = ${usd(roundTo(g.missed, 1))}`),
      ], 'The wait between spending the money and being allowed to charge for it is called regulatory lag. It makes a utility earn less than it is allowed.', `The commission allows ${pct(v.allowed)}, but the new lines are not in the rates yet. So the utility still earns ${usd(profit)} from the old rate base, and pays about ${usd(roundTo(costs, 1))} a year after tax for the new lines. That leaves ${pct(roundTo(g.return, 3))} on what shareholders have in it. After ${wait} it has missed about ${usd(roundTo(g.missed, 0))}, and that is usually gone for good. That is why utilities like states where rates adjust every year.`),
      seconds: 150,
    };
  }),

  drill('energy.power/spark', 'Does the plant run?', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ young: r.step(6.5, 7.5, 0.5), old: r.step(9.5, 11, 0.5), gas: r.step(2, 5, 0.5), high: r.int(30, 80), low: r.int(14, 50) }), (v) => { const a = v.young * v.gas, b = v.old * v.gas; return v.high >= b + 5 && v.high <= b + 25 && v.low >= a + 2 && v.low <= b - 2; }), at = (heatRate: number, power: number) => sparkSpread({ power, gas: v.gas, heatRate }), HEAT = [v.young, v.old], fuel = HEAT.map((h) => at(h, v.high).fuel);
      return {
        kind: 'grid', prompt: `Two gas plants sell their power on the open market. The new one burns ${plain(v.young, 1, true)} MMBtu of gas for each megawatt-hour, and the old one ${plain(v.old, 1, true)}. Gas costs ${each(v.gas)} for each MMBtu. On a hot evening power sells for $${v.high}. At noon there is a lot of solar power, and it sells for $${v.low}. What is left of each megawatt-hour after the gas? Write a loss as a negative number.`,
        head: ['For one megawatt-hour', 'New plant', 'Old plant'],
        rows: [
          { label: 'Gas it burns, MMBtu', cells: HEAT.map((h) => ({ given: h, unit: 'num' as const, decimals: 1 })) }, { label: 'Fuel', cells: fuel.map((f) => ask(f, 'ps', { decimals: 2, traps: [trap(v.gas, 'That is one MMBtu. How many does it burn?')] })) },
          { label: `Left in the evening, at $${v.high}`, cells: HEAT.map((h) => ask(at(h, v.high).spread, 'ps', { decimals: 2, traps: [trap(v.high - v.gas, 'It burns more than one MMBtu.')] })) },
          { label: `Left at noon, at $${v.low}`, cells: HEAT.map((h, i) => ask(at(h, v.low).spread, 'ps', { decimals: 2, traps: [i === 1 && trap(-at(h, v.low).spread, 'The gas costs more than the power sells for, so this is below zero.')] })) },
        ],
        hints: ['First the fuel: what it burns, times the price of gas. Then take that off the price of power.', `The new plant burns ${each(fuel[0])} of gas for each megawatt-hour, and the old one ${each(fuel[1])}.`],
        solution: solution(`In the evening both run. At noon only the new one does.`, [
          step('Fuel for the new plant.', `${plain(v.young, 1)} * ${each(v.gas)} = ${each(fuel[0])}`), step('Fuel for the old one.', `${plain(v.old, 1)} * ${each(v.gas)} = ${each(fuel[1])}`), step('In the evening, new and old.', `$${v.high} - ${each(fuel[0])} = ${each(v.high - fuel[0])}, $${v.high} - ${each(fuel[1])} = ${each(v.high - fuel[1])}`),
          step('At noon, new and old. The old one would lose money, so it stays off.', `$${v.low} - ${each(fuel[0])} = ${each(v.low - fuel[0])}, $${v.low} - ${each(fuel[1])} = ${ps(v.low - fuel[1])}`),
        ], 'The gap between the price of power and the cost of the gas is called the spark spread. A plant runs when there is one.', `It lives on the spark spread, the price of power less the gas it burns. The new plant needs ${plain(v.young, 1, true)} MMBtu for each megawatt-hour, so ${each(fuel[0])}. With power at $${v.high} it keeps ${each(v.high - fuel[0])}, and the old one ${each(v.high - fuel[1])}. At noon power is only $${v.low}. The new plant still keeps ${each(v.low - fuel[0])}, and the old one switches off, because its gas alone costs ${each(fuel[1])}. Nobody promises these plants a return.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => ({ young: r.step(6.5, 7.5, 0.5), old: r.step(9.5, 11, 0.5), from: r.step(2, 4, 0.5), to: r.step(3, 8, 0.5) }), (v) => v.to >= v.from * 1.5 && v.to <= v.from * 2.5), at = [v.from, v.to].map((gas) => ({ gas, fuel: v.young * gas, ...marginalPrice({ gas, setter: v.old, own: v.young }) })), wider = at[1].spread / at[0].spread;
    return {
      kind: 'grid', prompt: `In one region the last plant that is needed is an old gas plant. It burns ${plain(v.old, 1, true)} MMBtu for each megawatt-hour, and its fuel cost sets the price of power for everybody. You own a new plant that burns only ${plain(v.young, 1, true)}. Then gas goes from ${each(v.from)} to ${each(v.to)} for each MMBtu. Is that bad for you?`,
      head: ['For one megawatt-hour', `Gas at ${each(v.from)}`, `Gas at ${each(v.to)}`],
      rows: [
        { label: 'Price of power', cells: at.map((x) => ask(x.power, 'ps', { decimals: 2, traps: [trap(x.fuel, 'That is the fuel of your plant. The old plant sets the price.')] })) }, { label: 'Fuel of your plant', cells: at.map((x) => ask(x.fuel, 'ps', { decimals: 2, traps: [trap(x.power, 'That is the fuel of the old plant.')] })) },
        { label: 'Left for you', cells: at.map((x, i) => ask(x.spread, 'ps', { decimals: 2, traps: [i === 1 && trap(at[0].power - x.fuel, 'The price of power goes up too, because the old plant burns gas as well.')] })) },
      ],
      hints: ['The price of power is what the old plant spends on gas.', `With gas at ${each(v.from)}, power sells for ${plain(v.old, 1, true)} times that. Your plant burns ${plain(v.young, 1, true)}.`],
      solution: solution(`It is good for you. What is left goes from ${each(at[0].spread)} to ${each(at[1].spread)}.`, [
        step(`The price of power with gas at ${each(v.from)}, and what is left for you.`, `${plain(v.old, 1)} * ${each(v.from)} = ${each(at[0].power)}, ${each(at[0].power)} - ${plain(v.young, 1)} * ${each(v.from)} = ${each(at[0].spread)}`), step(`The same with gas at ${each(v.to)}.`, `${plain(v.old, 1)} * ${each(v.to)} = ${each(at[1].power)}, ${each(at[1].power)} - ${plain(v.young, 1)} * ${each(v.to)} = ${each(at[1].spread)}`),
        step('What is left has grown by as much as gas.', `${each(at[1].spread)} / ${each(at[0].spread)} = ${mx(roundTo(wider, 2))}`),
      ], 'When a worse plant sets the price, dearer gas widens the gap for a better one.', `It sounds bad, because I burn gas. But the old plant sets the price of power, and it burns more gas than I do. At ${each(v.from)} power sells for ${each(at[0].power)}, my fuel costs ${each(at[0].fuel)}, and I keep ${each(at[0].spread)}. At ${each(v.to)} power sells for ${each(at[1].power)}, and I keep ${each(at[1].spread)}. It only works in the hours when gas sets the price. When sun and wind are enough for everybody, dear gas does me no good.`),
      seconds: 90,
    };
  }),

  drill('energy.power/year', 'A year of a gas plant', [2], (rng) => {
    const v = draw(rng, (r) => ({ size: 100 * r.int(3, 10), heat: r.pick([6.5, 7, 7.5]), gas: r.step(2.5, 4, 0.5), hours: [100 * r.int(38, 50), 100 * r.int(30, 44), 10 * r.int(4, 12)], price: [r.int(10, 24), r.int(30, 55), 50 * r.int(12, 30)], fixed: 5 * r.int(2, 10) }), (v) => { const fuel = v.heat * v.gas, busy = (v.size * v.hours[1] * (v.price[1] - fuel)) / 1e6, worst = (v.size * v.hours[2] * (v.price[2] - fuel)) / 1e6; return v.hours[0] + v.hours[1] + v.hours[2] <= HOURS && v.hours[0] + v.hours[1] + v.hours[2] >= 8300 && v.price[0] < fuel - 1 && v.price[1] >= fuel + 6 && worst >= 0.25 * busy && worst <= 1.2 * busy && whole(busy * 10) && addsUp(1, busy + worst, busy, worst) && addsUp(1, busy + worst - v.fixed, busy + worst, -v.fixed) && v.fixed >= 0.2 * (busy + worst) && v.fixed <= 0.6 * (busy + worst); });
    const NAMES = ['Quiet hours', 'Busy hours', 'The worst hours'], fuel = v.heat * v.gas, y = plantYear({ plant: { capacity: v.size, heatRate: v.heat }, gas: v.gas, blocks: NAMES.map((name, i) => ({ name, hours: v.hours[i], power: v.price[i] })), fixed: v.fixed }), made = y.rows.map((r) => r.made), part = made[2] / y.margin;
    return {
      kind: 'grid', prompt: `A gas plant can make ${v.size} megawatts, so ${v.size} megawatt-hours in every hour that it runs. It burns ${plain(v.heat, 1, true)} MMBtu for each of them, and gas costs ${each(v.gas)}. It runs only when power sells for more than the gas. In a few hours a year, on the hottest and coldest days, power is extremely expensive. Wages and repairs cost ${usd(v.fixed)} a year, whether it runs or not. What does the plant earn in a year? Write a loss as a negative number.`,
      show: [{ type: 'table', head: ['', 'Hours in the year', 'Power sells for'], rows: NAMES.map((n, i) => [n, plain(v.hours[i], 0), `$${plain(v.price[i], 0)}`]) }],
      head: ['', 'Left for a MWh', '$m in the year'],
      rows: [
        ...NAMES.map((label, i) => ({ label, cells: [ask(y.rows[i].spread, 'ps', { decimals: 2, traps: [trap(v.price[i] - v.gas, `That takes off one MMBtu of gas. It burns ${plain(v.heat, 1, true)}.`)] }), ask(made[i], 'usdm', { decimals: 1, traps: [i === 0 && trap((v.size * v.hours[0] * y.rows[0].spread) / 1e6, 'It stays off in those hours, so it loses nothing.')] })] })),
        { label: 'Together', cells: ['', ask(y.margin, 'usdm', { decimals: 1 })], total: true }, { label: 'Wages and repairs', cells: ['', { given: -v.fixed, unit: 'usdm' }] }, { label: 'EBITDA', cells: ['', ask(y.ebitda, 'usdm', { decimals: 1 })], total: true },
      ],
      hints: ['First the gas for one megawatt-hour. If power sells for less than that, the plant stays off.', `The gas costs ${each(fuel)}. In the busy hours ${v.size} MW run for ${plain(v.hours[1], 0)} hours, and each megawatt-hour leaves ${each(v.price[1] - fuel)}.`],
      solution: solution(`${one(y.ebitda)} of EBITDA. ${plain(v.hours[2], 0)} hours bring in ${pct(roundTo(part, 2))} of what it earns on power.`, [
        step('Gas for one megawatt-hour.', `${plain(v.heat, 1)} * ${each(v.gas)} = ${each(fuel)}`), step(`In the quiet hours power sells for $${v.price[0]}, which does not pay for the gas. The plant stays off.`, `$${v.price[0]} - ${each(fuel)} = ${ps(y.rows[0].spread)}`),
        step('The busy hours.', `${v.size} * ${plain(v.hours[1], 0)} * ($${v.price[1]} - ${each(fuel)}) = ${one(made[1])}`), step('The worst hours.', `${v.size} * ${plain(v.hours[2], 0)} * ($${plain(v.price[2], 0)} - ${each(fuel)}) = ${one(made[2])}`),
        step('Together, less wages and repairs.', `${one(made[1])} + ${one(made[2])} - ${usd(v.fixed)} = ${one(y.ebitda)}`),
      ], 'In the hours it stays off, a plant without a regulator earns nothing from selling power, though some markets also pay it for being ready. A few very expensive hours can make its year.', `The gas for a megawatt-hour costs ${each(fuel)}. In the quiet hours power sells for less, so the plant is off. The busy hours bring in ${one(made[1])}. And ${plain(v.hours[2], 0)} hours at $${plain(v.price[2], 0)} bring in ${one(made[2])}, or ${pct(roundTo(part, 2))} of the total. After ${usd(v.fixed)} of wages and repairs, EBITDA is ${one(y.ebitda)}. So a mild year can take a large part of it away. That is why lenders are careful with these plants.`),
      seconds: 140,
    };
  }),

  drill('energy.power/loan', 'A loan on sun or wind', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, farm, (v) => whole((v.size * HOURS * v.runs * v.price) / 1e4)), full = v.size * HOURS, made = outputOf(v.size, v.runs) * 1e6, sales = (made * v.price) / 1e6;
      return {
        kind: 'number', prompt: `A ${v.name} can make ${v.size} megawatts. ${v.less === 'sun' ? 'The sun does not always shine' : 'The wind does not always blow'}, so over a year it makes ${pct(v.runs)} of what it could if it ran flat out. A large company has agreed to buy all of its power for $${v.price} a megawatt-hour, for many years. How much power does it make in a year, and what does it sell that for? A year has 8,760 hours.`,
        fields: [
          blank('full', 'If it ran flat out, MWh a year', full, 'int', { traps: [trap(v.size * 365, 'A day has 24 hours.')] }), blank('made', 'What it makes, MWh a year', made, 'int', { traps: [trap(full, `It makes only ${pct(v.runs)} of that.`)] }), blank('sales', 'Sales in a year', sales, 'usdm', { decimals: 2, within: { abs: 0.06 }, traps: [trap((full * v.price) / 1e6, `It makes only ${pct(v.runs)} of what it could.`)] }),
        ],
        hints: ['Megawatts times hours are megawatt-hours.', `Flat out it would make ${plain(full, 0)} MWh. It makes ${pct(v.runs)} of that.`],
        solution: solution(`${plain(made, 0)} MWh a year, for ${usd(roundTo(sales, 2))}.`, [
          step('Flat out, all year.', `${v.size} * 8,760 = ${plain(full, 0)}`), step(`With as much ${v.less} as there is. That share is called the capacity factor.`, `${plain(full, 0)} * ${pct(v.runs)} = ${plain(made, 0)}`), step('At the price in the contract.', `${plain(made, 0)} * $${v.price} = ${usd(roundTo(sales, 2))}`),
        ], 'Megawatts say how much a plant can make at one moment. Megawatt-hours say how much it made, and that is what it sells.', `With ${v.size} megawatts the farm would make ${plain(full, 0)} megawatt-hours if it never stopped. ${v.less === 'sun' ? 'The sun shines for part of the day' : 'The wind comes and goes'}, so its capacity factor is ${pct(v.runs)}, and it makes ${plain(made, 0)}. At $${v.price} that is ${usd(roundTo(sales, 1))} a year. The price is fixed for years, and there is no fuel to buy. That is why lenders like it.`),
        seconds: 70,
      };
    }
    const v = draw(rng, (r) => { const f = farm(r); return { ...f, run: r.step(1, 6, 0.5), cover: r.pick([1.25, 1.3, 1.4]), years: r.pick([12, 15, 18]), rate: r.pick([0.05, 0.06, 0.07]), perMw: r.pick([1.3, 1.4, 1.5, 1.6, 1.7, 1.8]), less: f.less, worse: r.pick(f.less === 'sun' ? [0.05, 0.08, 0.1] : [0.08, 0.1, 0.12, 0.15, 0.2]) }; }, (v) => { const sales = sold(v), share = v.run / sales, pay = (sales - v.run) / v.cover, loan = pay * factor(v.rate, v.years), cost = v.size * v.perMw; return whole(cost) && Math.abs(roundTo(roundTo(pay, 2) * factor(v.rate, v.years), 1) - roundTo(loan, 1)) < 1e-9 && share >= 0.14 && share <= 0.26 && Math.abs((1 - share) * (1 - 1 / v.cover) - v.worse) >= 0.02 && (v.name === 'wind farm' ? v.perMw >= 1.5 : v.perMw <= 1.6) && loan / cost >= 0.5 && loan / cost <= 0.7; });
    const sales = sold(v), left = roundTo(sales - v.run, 4), f = factor(v.rate, v.years);
    if (level === 2) {
      const pay = debtFor({ cash: left, coverage: v.cover, rate: v.rate, years: v.years }).payment, loan = pay * f, cost = v.size * v.perMw, part = loan / cost;
      return {
        kind: 'number', prompt: `A ${v.name} has sold its power for twenty years at a fixed price. It sells ${usd(sales)} of power a year, and costs ${usd(v.run)} a year to run. A bank wants the cash to cover the loan payments ${mx(v.cover)}, and to be paid back in ${v.years} equal yearly payments at ${pct(v.rate)}. A dollar a year for ${v.years} years at that rate is worth $${f.toFixed(2)} today. The farm costs ${usd(cost)} to build. How large a loan can it carry? You may need a calculator.`,
        fields: [
          blank('cash', 'Cash in a year, before the loan', left, 'usdm', { decimals: 1, traps: [trap(sales, 'Take off what it costs to run.')] }), blank('pay', 'Largest payment in a year', pay, 'usdm', { decimals: 2, within: { abs: 0.03 }, traps: [trap(left, `The bank wants ${mx(v.cover)} of cover, so the payment has to be smaller.`), trap(left * v.cover, 'Then the payment would be larger than the cash. Divide.')] }),
          blank('loan', 'Loan that this carries', loan, 'usdm', { decimals: 1, within: { abs: 0.3 }, traps: [trap(pay * v.years, 'Some of the payment is interest. Use what a dollar a year is worth today.'), trap(left * f, `That loan would take all of the cash. The bank wants ${mx(v.cover)} of cover.`)] }), blank('part', 'That is, of the cost to build', part, 'pct', { decimals: 0, within: { abs: 0.008 } }),
        ],
        hints: ['What can it pay in a year and still have cash to spare? A loan is worth its payments.', `It has ${usd(left)} a year. Over ${mx(v.cover)} that is a payment of about ${usd(roundTo(pay, 2))}.`],
        solution: solution(`About ${usd(roundTo(loan, 1))}, or ${pct(roundTo(part, 2))} of what it costs.`, [
          step('Cash before the loan.', `${usd(sales)} - ${usd(v.run)} = ${usd(left)}`), step('The payment that leaves enough cover.', `${usd(left)} / ${plain(v.cover, 2, true)} = ${usd(roundTo(pay, 2))}`), step('What those payments are worth today.', `${usd(roundTo(pay, 2))} * ${f.toFixed(2)} = ${usd(roundTo(loan, 1))}`), step('Over the cost.', `${usd(roundTo(loan, 1))} / ${usd(cost)} = ${pct(roundTo(part, 2))}`),
        ], 'Lenders size the loan so that the cash covers the payments with room to spare, and so that it is paid back before the contract ends.', `The price is fixed for twenty years and there is no fuel to buy, so the cash is easy to predict. It is ${usd(left)} a year. The bank wants ${mx(v.cover)} of cover, so the payment can be ${usd(roundTo(pay, 2))}. Over ${v.years} years at ${pct(v.rate)} that carries a loan of about ${usd(roundTo(loan, 0))}, which is ${mx(roundTo(loan / left, 1))} its yearly cash. Few companies could borrow that much. The rest comes from the owner, and from investors who want tax credits if the project still gets any. I would look that rule up, because it has changed often.`),
        seconds: 130,
      };
    }
    const pay = roundTo(left / v.cover, 2), low = roundTo(sales * (1 - v.worse), 4), then = low - v.run, cover = then / pay, room = (left - pay) / sales;
    return {
      kind: 'number', prompt: `A ${v.name} sells ${usd(sales)} of power in a normal year, all of it at a fixed price. It costs ${usd(v.run)} a year to run, however much it makes. Its loan takes ${usd(pay)} a year. Now comes a year with less ${v.less}, and it makes ${pct(v.worse)} less power. How well are the payments covered in a normal year, and in this one? And how much less power could it make before the cash does not cover the payment? You may need a calculator.`,
      fields: [
        blank('normal', 'Coverage in a normal year', left / pay, 'x', { decimals: 2, traps: [trap(sales / pay, 'Take off what it costs to run first.')] }), blank('then', 'Cash in the bad year', then, 'usdm', { decimals: 2, within: { abs: 0.06 }, traps: [trap(left * (1 - v.worse), 'The running costs do not fall with the power. Cut the sales, and then take off the costs.')] }),
        blank('cover', 'Coverage in the bad year', cover, 'x', { decimals: 2, traps: [trap((left * (1 - v.worse)) / pay, 'The running costs stay the same, so the cash falls by more than the power.')] }), blank('room', 'Power could fall by', room, 'pct', { decimals: 0, within: { abs: 0.006 }, traps: [trap(1 - pay / left, 'That is how far the cash can fall. The running costs stay, so the power can fall by less.')] }),
      ],
      hints: ['Sales fall with the power, and the running costs do not.', `In the bad year it sells ${usd(roundTo(low, 2))} and still pays ${usd(v.run)} to run.`],
      solution: solution(`${mx(roundTo(left / pay, 2))} in a normal year and ${mx(roundTo(cover, 2))} in the bad one. It could make ${pct(roundTo(room, 2))} less power.`, [
        step('A normal year.', `(${usd(sales)} - ${usd(v.run)}) / ${usd(pay)} = ${mx(roundTo(left / pay, 2))}`), step('Cash in the bad year.', `${usd(sales)} * (1 - ${pct(v.worse)}) - ${usd(v.run)} = ${usd(roundTo(then, 2))}`), step('Coverage in the bad year.', `${usd(roundTo(then, 2))} / ${usd(pay)} = ${mx(roundTo(cover, 2))}`),
        step('Cash above the payment in a normal year, over sales.', `(${usd(left)} - ${usd(pay)}) / ${usd(sales)} = ${pct(roundTo(room, 2))}`),
      ], 'Coverage above one is there for the bad years. Running costs stay the same, so the cash falls by more than the power does.', `In a normal year ${usd(left)} covers a payment of ${usd(pay)}, so ${mx(roundTo(left / pay, 2))}. With ${pct(v.worse)} less power it is ${mx(roundTo(cover, 2))}, because the running costs stay. ${cover > 1 ? 'The payments are still covered. That is what the extra cover is for.' : 'So the payments are not covered, and cash that was set aside earlier has to help.'} It takes about ${pct(roundTo(room, 2))} less power before it cannot pay from its own cash. The price is fixed, so the weather is most of the risk, and I would ask how many years of ${v.less === 'sun' ? 'sunshine' : 'wind'} records there are.`),
      seconds: 130,
    };
  }),

  drill('energy.power/rates', 'Rates go up', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const long = rng.pick([15, 18, 20, 25]), short = rng.pick([2, 3, 4]), solar = rng.chance(0.5), worth = 50 * rng.int(2, 10), up = rng.pick(['one point', 'one and a half points', 'two points']), right = `A ${solar ? 'solar' : 'wind'} farm that has sold its power for ${long} years at a fixed price`;
      const rest: [string, string][] = [
        [`A utility whose prices are set by a state commission`, 'It is hurt too, because it borrows a lot. But it can ask the commission for a higher return, and that takes a year or two.'], ['A gas plant with little debt that sells its power at the price of the day', 'Its cash depends on power and gas prices over the next few years. Those matter far more to it than interest rates.'],
        [`A ${solar ? 'wind' : 'solar'} farm whose fixed price ends in ${many(short, 'year')}`, 'Its price is fixed as well, but only for a short time. Cash that is close to today loses little.'],
      ];
      return {
        kind: 'choice', prompt: `An investor owns four things, each worth about ${usd(worth)}. Interest rates go up by ${up}. Which one loses the most value?`, options: options(right, `Its cash cannot rise for ${long} years, and all of it is worth less at a higher rate. It behaves like a long bond.`, rest),
        hints: ['Whose cash is fixed for the longest time?', 'If the price can be set again soon, or moves with the market, a higher rate does less harm.'],
        solution: solution(right + '.', [step(`**${right}.** Its cash is fixed for ${long} years, and a higher rate takes more off cash that is far away.`), ...rest.map(([name, why]) => step(`**${name}.** ${why}`))], 'The longer the cash is fixed, the more a higher rate takes off its value.', `The one with the ${long}-year contract. Its price cannot go up, so the same dollars are discounted at a higher rate, like a long bond. The utility is next. It can ask its commission for a higher return, but that takes time. The farm whose contract ends soon can sell at a new price before long. And the gas plant cares about the price of power and gas far more than about interest rates.`),
        seconds: 45,
      };
    }
    const v = draw(rng, (r) => ({ cash: r.int(5, 30), long: r.pick([15, 20, 25]), short: r.pick([3, 4, 5]), from: r.pick([0.05, 0.06, 0.07, 0.08]), up: r.pick([0.01, 0.02]) }), () => true), to = roundTo(v.from + v.up, 4), f = [v.long, v.short].map((n) => [factor(v.from, n), factor(to, n)]), worth = f.map((x) => x.map((y) => roundTo(v.cash * y, 4))), falls = worth.map(([a, b]) => b / a - 1), points = v.up === 0.01 ? 'one point' : 'two points', fall = one(roundTo(worth[0][0], 1) - roundTo(worth[0][1], 1));
    if (level === 2) return {
      kind: 'grid', prompt: `Two power projects each bring in ${usd(v.cash)} a year. A ${rng.pick(['solar', 'wind'])} farm has a contract that pays this for ${v.long} years. For a gas plant that sells at the price of the day, investors count on it for only ${v.short} years. Rates go up, and investors want ${pct(to)} a year where they wanted ${pct(v.from)}. What is the cash from each worth before and after? Write a loss as a negative number. You may need a calculator.`,
      show: [{ type: 'table', head: ['A dollar a year, worth today', `At ${pct(v.from)}`, `At ${pct(to)}`], rows: [v.long, v.short].map((n, i) => [`For ${n} years`, ...f[i].map((x) => `$${x.toFixed(2)}`)]) }],
      head: ['$ in millions', `${v.long} years`, `${v.short} years`],
      rows: [
        { label: `Worth at ${pct(v.from)}`, cells: worth.map((x, i) => ask(x[0], 'usdm', { decimals: 1, traps: [trap(v.cash * [v.long, v.short][i], 'That adds up the years without discounting them.')] })) }, { label: `Worth at ${pct(to)}`, cells: worth.map((x) => ask(x[1], 'usdm', { decimals: 1, traps: [trap(x[0], 'That is at the old rate.')] })) },
        { label: 'Change', cells: falls.map((x) => ask(x, 'pct', { decimals: 1, traps: [trap(-x, 'It is worth less now, so this is below zero.')] })) },
      ],
      hints: [`Multiply ${usd(v.cash)} by what a dollar a year is worth.`, `At ${pct(v.from)}, the ${v.long} years are worth ${plain(f[0][0], 2)} times ${usd(v.cash)}. At ${pct(to)} it is ${plain(f[0][1], 2)} times.`],
      solution: solution(`The long contract loses ${pct(roundTo(-falls[0], 3))}, and the short one ${pct(roundTo(-falls[1], 3))}.`, [
        step(`${v.long} years, before and after.`, `${usd(v.cash)} * ${f[0][0].toFixed(2)} = ${one(worth[0][0])}, ${usd(v.cash)} * ${f[0][1].toFixed(2)} = ${one(worth[0][1])}`), step('What that takes off.', `${f[0][1].toFixed(2)} / ${f[0][0].toFixed(2)} - 1 = -${pct(roundTo(-falls[0], 3))}`),
        step(`${v.short} years, before and after.`, `${usd(v.cash)} * ${f[1][0].toFixed(2)} = ${one(worth[1][0])}, ${usd(v.cash)} * ${f[1][1].toFixed(2)} = ${one(worth[1][1])}`), step('What that takes off.', `${f[1][1].toFixed(2)} / ${f[1][0].toFixed(2)} - 1 = -${pct(roundTo(-falls[1], 3))}`),
      ], 'A long contract at a fixed price behaves like a long bond. The further away the cash is, the more a higher rate takes off it.', `Both bring in ${usd(v.cash)} a year, and rates went up ${points} for both. But the farm has ${v.long} years of cash that cannot rise, so it loses ${pct(roundTo(-falls[0], 3))}, about ${fall}. The gas plant’s ${v.short} years lose only ${pct(roundTo(-falls[1], 3))}. Its owner worries about the price of power and gas, and about the weather. Interest rates come after that.`),
      seconds: 120,
    };
    return {
      kind: 'recall', prompt: `Interest rates have just gone up ${points}. Your MD asks: “We have three clients: a solar farm with ${v.long} years left on its contract, a utility, and a gas plant that sells at the daily price. Who is hurt the most?” The solar farm brings in ${usd(v.cash)} a year. A dollar a year for ${v.long} years was worth $${f[0][0].toFixed(2)}, and is worth $${f[0][1].toFixed(2)} now. Answer out loud, in under a minute.`,
      points: [
        { id: 'solar', text: `Say that it is the solar farm, because its price is fixed for ${v.long} years and its cash cannot rise.`, must: true }, { id: 'number', text: `Put a number on it: its cash was worth ${one(worth[0][0])} and is worth ${one(worth[0][1])} now, so ${pct(roundTo(-falls[0], 3))} less.`, must: true },
        { id: 'utility', text: 'Put the utility second: its debt costs more too, but it can ask its commission for a higher return, after a delay.', must: true }, { id: 'gas', text: 'Put the gas plant last: its cash depends on power and gas prices over the next few years.', must: true },
        { id: 'why', text: 'Give the rule behind it: the longer the cash is fixed, the more a higher rate takes off it, as with a long bond.' }, { id: 'debt', text: 'Say what could change the order: a gas plant with a lot of debt at a floating rate would pay more at once.' },
      ],
      talk: 45,
      follow: [
        { ask: 'The solar farm has a loan with a fixed rate. Does that help?', answer: 'It helps the owner keep the cash coming, because the payments stay the same. What drops is the price at which they could sell it. A new buyer has to borrow at today’s rate and will pay less.' },
        { ask: 'Utility shares always fall when rates go up. So why is the utility not first?', answer: 'They do fall, because people own them for the dividend. But the utility can have its prices set again in a year or two, and a fixed contract cannot be changed.' },
      ],
      hints: ['Ask whose price is fixed, and for how long. Then ask who can have it set again.', `Multiply ${usd(v.cash)} by each of the two factors and compare.`],
      solution: solution(`The solar farm. Its cash loses ${pct(roundTo(-falls[0], 3))} of its value. Then the utility, then the gas plant.`, [
        step('Worth before.', `${usd(v.cash)} * ${f[0][0].toFixed(2)} = ${one(worth[0][0])}`), step('Worth now.', `${usd(v.cash)} * ${f[0][1].toFixed(2)} = ${one(worth[0][1])}`), step('What the higher rate takes off.', `${f[0][1].toFixed(2)} / ${f[0][0].toFixed(2)} - 1 = -${pct(roundTo(-falls[0], 3))}`), step('The utility can have its price set again. The gas plant’s price is new every day.'),
      ], 'Ask whose price is fixed, and for how long. That one is hurt the most when rates go up.', `The solar farm. Its price is fixed for ${v.long} years, so its cash cannot rise, and it is discounted at a higher rate now. It was worth ${one(worth[0][0])} and is worth ${one(worth[0][1])}, so it lost about ${fall}. The utility comes next. It borrows a lot, but it can go to its commission and ask for a higher return, which takes a year or two. The gas plant is hurt the least, unless it has a lot of floating debt. It cares about the price of power and gas.`),
      seconds: 100,
    };
  }),
];
