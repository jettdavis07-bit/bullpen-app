/** Pipelines and gas plants: what a fee earns and who feels the oil price, the four kinds of contract, promised volumes, whether the payout is covered, what the company is worth, whether to build a new line, and why some are partnerships. */
import { buildMultiple, cashToOwners, feeLine, plantMargins, promisedVolume, valuePipeline } from '~/finance/energy/midstream';
import { drill, fact, facts, options, pct, plain, roundTo, solution, step, sum, trap, type Drill, type Rng } from '~/drills/kit';
import { ask, blank, cardSteps, daily, DAYS, deal, draw, each, mx, producer, usd, whole, type Card } from './_kit';

const lower = (s: string): string => s[0].toLowerCase() + s.slice(1);
/** "A pipeline company in the Bakken" */
const pipeline = (rng: Rng): string => producer(rng).replace('An oil producer', 'A pipeline company');
/** "$60,000" */
const cash = (x: number): string => `${x < 0 ? '-' : ''}$${plain(Math.abs(x), 0)}`;
const usdm = (x: number): string => (x < 0 ? `-${usd(-x)}` : usd(x));

/** What each contract says, in more than one way, and what it needs to go right. */
const CONTRACTS: { name: string; says: ((r: Rng) => string)[]; needs: string }[] = [
  { name: 'Take-or-pay', says: [(r) => `The customer pays for room for ${plain(10_000 * r.int(5, 30), 0)} mcf a day, used or not`, () => 'A customer that sends nothing all month still pays for its space'], needs: 'The money comes even when no gas does. What can go wrong is the customer.' },
  { name: 'Fixed fee', says: [(r) => `The company gets ${r.int(3, 9) * 10} cents for each mcf that comes in, whatever gas costs`, (r) => `Each barrel that moves pays ${each(r.pick([0.75, 1.25, 1.5, 2]))}, and a barrel that stays away pays nothing`], needs: 'It does not mind the price. It needs the volumes.' },
  { name: 'Percent of proceeds', says: [(r) => `The plant sells the gas and the liquids for the producer and keeps ${pct(r.pick([0.08, 0.1, 0.12, 0.15]))} of the money`, (r) => `The producer gets ${pct(r.pick([0.8, 0.85, 0.9]))} of whatever its gas and liquids sell for, and the plant the rest`], needs: 'It moves with both prices. When they fall by a third, so does what the plant earns.' },
  { name: 'Keep-whole', says: [() => 'The plant keeps the liquids, and buys gas to hand back as much as came in', () => 'The producer gets as much gas back as it sent, and the plant lives off the liquids it took out'], needs: 'It lives off the gap between liquids and gas. When gas gets dearer and liquids cheaper, it can lose money.' },
];

/** Federal income tax of a corporation: until 2017, and since 2018. */
const RATES = [0.35, 0.21];
const PARTNER: Card[] = [
  ['It pays no corporate income tax today', 'stay', 'A corporation would pay 21% of its profit first.'],
  ['Its profit would be taxed twice, in the company and then as dividends', 'stay', 'The profit of a partnership is taxed once, in the hands of its owners.'],
  ['Owners who have held for years could owe tax on the day of the change', 'stay', 'Swapping old units for new shares can count as a sale.'],
  ['It expects a large taxable profit in every year to come', 'stay', 'As a corporation it would owe 21% of that, year after year.'],
  ['Much of its payout is not taxed until the owners sell their units', 'stay', 'Dividends of a corporation are usually taxed in the year they come.'],
  ['The big stock indexes leave partnerships out', 'change', 'Index funds could buy the shares of a corporation.'],
  ['Mutual funds may put at most 25% of their money into such partnerships', 'change', 'With more buyers for its shares it can raise money more easily.'],
  ['Owners complain about the K-1, the tax form they get every spring', 'change', 'Owners of a corporation get a simple form for their dividends.'],
  ['It wants to buy a large software company', 'change', 'A partnership like this has to earn at least 90% from sources such as oil and gas.'],
  ['New pipes give it so much depreciation that it would owe little tax for years', 'change', 'Then it gives up little by becoming a corporation.'],
  ['The corporate tax rate has fallen from 35% to 21%', 'change', 'So a partnership saves less tax than it used to.'],
];

export const drills: Drill[] = [
  drill('energy.midstream/fee', 'A fee for each barrel', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ moves: 10_000 * r.int(10, 50), fee: r.pick([0.5, 1, 1.5, 2, 2.5]), costs: 5 * r.int(5, 40), slip: r.pick([0.1, 0.15, 0.2, 0.25]) }), (v) => { const fees = (v.moves * v.fee * DAYS) / 1e6, part = v.costs / fees; return part >= 0.25 && part <= 0.45 && whole(fees * 10); });
      const f = feeLine({ daily: v.moves, fee: v.fee, change: -v.slip }), left = f.revenue - v.costs, lost = -f.moved, part = lost / left;
      return {
        kind: 'number', prompt: `${pipeline(rng)} moves ${daily(v.moves)} and charges ${each(v.fee)} for each. Running the pipe costs ${usd(v.costs)} a year, however much it moves. What does it take in, and what is its EBITDA? Then producers drill less, and ${pct(v.slip)} fewer barrels come. How much EBITDA is lost? A year has 365 days.`,
        fields: [
          blank('fees', 'Fees in a year', f.revenue, 'usdm', { decimals: 1, traps: [trap(roundTo((v.moves * v.fee) / 1e6, 3), 'That is one day. Count 365 of them.')] }),
          blank('left', 'EBITDA', left, 'usdm', { decimals: 1, traps: [trap(f.revenue, 'Take off what it costs to run the pipe.')] }),
          blank('lost', 'EBITDA lost with the barrels', lost, 'usdm', { decimals: 1, traps: [trap(left * v.slip, 'The costs stay the same. So every dollar of fees that is lost comes off EBITDA.')] }),
          blank('part', 'That is, of its EBITDA', part, 'pct', { decimals: 0, within: { abs: 0.006 }, traps: [trap(v.slip, 'That is the drop in barrels. The costs stay, so EBITDA falls by more.')] }),
        ],
        hints: ['Barrels a day, times the fee, times 365. The oil price does not come into it.', `The fees are ${usd(f.revenue)} a year. ${pct(v.slip)} of them go away, and the ${usd(v.costs)} of costs stay.`],
        solution: solution(`${usd(f.revenue)} of fees and ${usd(left)} of EBITDA. It loses ${usd(lost)} of that, or ${pct(roundTo(part, 2))}.`, [
          step('Fees in a year.', `${plain(v.moves, 0)} * ${each(v.fee)} * 365 = ${usd(f.revenue)}`), step('Take off the running costs.', `${usd(f.revenue)} - ${usd(v.costs)} = ${usd(left)}`),
          step('The fees fall with the barrels.', `${usd(f.revenue)} * ${pct(v.slip)} = ${usd(lost)}`), step('Over its EBITDA.', `${usd(lost)} / ${usd(left)} = ${pct(roundTo(part, 2))}`),
        ], 'A pipeline company earns a fee on volume. Its costs hardly move, so losing barrels hurts EBITDA by more than the barrels alone.', `It gets ${each(v.fee)} for each barrel, so ${usd(f.revenue)} a year, whatever oil costs. After ${usd(v.costs)} of costs that is ${usd(left)} of EBITDA. What hurts it is fewer barrels. With ${pct(v.slip)} less it loses ${usd(lost)}, and since the costs stay, that is ${pct(roundTo(part, 2))} of its EBITDA.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const oil = r.step(60, 84, 2); return { made: r.int(10, 40), oil, low: oil - r.pick([10, 12, 15, 20]), cost: r.step(26, 40, 2), fee: r.pick([1.5, 2, 2.5, 3]), run: r.int(5, 40), slip: r.pick([0.1, 0.15, 0.2]) }; }, (v) => { const fees = v.made * v.fee; return v.low - v.cost >= 8 && v.run / fees >= 0.25 && v.run / fees <= 0.45 && whole(v.made * (1 - v.slip) * 2, fees * 2, fees * (1 - v.slip) * 4); });
    const less = roundTo(v.made * (1 - v.slip), 4), own = [v.made * (v.oil - v.cost), v.made * (v.low - v.cost), less * (v.low - v.cost)], pipe = [v.made * v.fee - v.run, v.made * v.fee - v.run, less * v.fee - v.run], falls = [own, pipe].map((x) => 1 - x[2] / x[0]);
    return {
      kind: 'grid', prompt: `Wells in ${pipeline(rng).split(' in ')[1]} make ${plain(v.made, 0)} million barrels a year. Their owner sells the oil at $${v.oil}, and each barrel costs it $${v.cost}. The pipeline that carries it away charges ${each(v.fee)} a barrel, and costs ${usd(v.run)} a year to run, however much it moves. Then oil falls to $${v.low}. The owner drills less, so a year later ${pct(v.slip)} fewer barrels come. Costs do not change. What does each of them earn?`,
      head: ['EBITDA, $ in millions', 'Producer', 'Pipeline'],
      rows: [
        { label: 'Before', cells: [{ given: own[0], unit: 'usdm' }, { given: pipe[0], unit: 'usdm' }] },
        { label: `Oil at $${v.low}`, cells: [ask(own[1], 'usdm', { decimals: 1, traps: [trap((own[0] * v.low) / v.oil, 'Its costs do not fall with the price. Work out what is left of each barrel first.')] }), ask(pipe[1], 'usdm', { decimals: 1, traps: [trap((v.made * v.fee * v.low) / v.oil - v.run, 'The fee is the same whatever oil costs.')] })] },
        { label: 'A year later, fewer barrels', cells: [ask(own[2], 'usdm', { decimals: 1, traps: [trap(own[1], 'It sells fewer barrels now.')] }), ask(pipe[2], 'usdm', { decimals: 1, traps: [trap(pipe[0] * (1 - v.slip), 'Its costs stay. Take the drop off the fees, and then take off the costs.'), trap(pipe[1], 'Fewer barrels come now, so it gets fewer fees.')] })] },
        { label: 'Down from before, by', cells: [ask(falls[0], 'pct', { decimals: 0, within: { abs: 0.006 }, traps: [trap(own[2] / own[0], 'That is what is left. How much is gone?')] }), ask(falls[1], 'pct', { decimals: 0, within: { abs: 0.006 }, traps: [trap(pipe[2] / pipe[0], 'That is what is left. How much is gone?')] })] },
      ],
      hints: ['The producer earns the price less its costs, on every barrel. The pipeline earns its fee on every barrel, and pays its costs once a year.', `A barrel leaves the producer $${v.low - v.cost} after the fall, where it was $${v.oil - v.cost}. The pipeline still gets ${each(v.fee)}.`],
      solution: solution(`The producer is down ${pct(roundTo(falls[0], 2))}, most of it on the day oil falls. The pipeline is down ${pct(roundTo(falls[1], 2))}, all of it a year later.`, [
        step('The producer once oil has fallen.', `${plain(v.made, 0)}m * ($${v.low} - $${v.cost}) = ${usd(own[1])}`), step('The pipeline earns what it did before.', `${plain(v.made, 0)}m * ${each(v.fee)} - ${usd(v.run)} = ${usd(pipe[1])}`),
        step(`A year later ${plain(less, 1, true)} million barrels are left. The producer.`, `${plain(less, 1, true)}m * ($${v.low} - $${v.cost}) = ${usd(own[2])}`), step('The pipeline.', `${plain(less, 1, true)}m * ${each(v.fee)} - ${usd(v.run)} = ${usd(pipe[2])}`),
        step('How far the producer is down.', `1 - ${usd(own[2])} / ${usd(own[0])} = ${pct(roundTo(falls[0], 2))}`), step('And the pipeline.', `1 - ${usd(pipe[2])} / ${usd(pipe[0])} = ${pct(roundTo(falls[1], 2))}`),
      ], 'A pipeline company feels the oil price late, and only through the barrels that stop coming.', `The day oil falls, the producer earns ${usd(own[1])} and not ${usd(own[0])}, and the pipeline earns the same as before, because its fee does not move. A year later there are ${pct(v.slip)} fewer barrels, and now it hurts the pipeline too. In the end the producer is down ${pct(roundTo(falls[0], 2))} and the pipeline ${pct(roundTo(falls[1], 2))}. That is why the pipeline can carry more debt.`),
      seconds: 130,
    };
  }),

  drill('energy.midstream/plant', 'Four kinds of contract', [1, 2], (rng, level) => {
    if (level === 1) {
      const all = rng.shuffle([...CONTRACTS]).map((c) => ({ left: rng.pick(c.says)(rng), right: c.name, why: c.needs }));
      return {
        kind: 'match', prompt: `${pipeline(rng)} moves oil and gas, and has a plant that takes the liquids, such as propane, out of the gas. It has four kinds of contract. What is each one called?`,
        pairs: all.map(({ left, right }) => ({ left, right })),
        hints: ['Two of them do not mind what gas costs, and two of them do.', 'With take-or-pay, the money comes even if nothing does. With keep-whole, the producer gets all of its gas back.'],
        solution: solution('From the safest to the riskiest: take-or-pay, fixed fee, percent of proceeds, keep-whole.', CONTRACTS.map((c) => step(`**${c.name}.** ${c.needs}`)), 'A company that calls itself fee-based does not mind prices. It can still lose the volumes, so ask how much of them is promised.',
          'The safest is take-or-pay, where the customer pays for its space even if it sends nothing. Then a fixed fee, which needs the volumes but not the price. With percent of proceeds the plant keeps a share of the sales, so prices start to matter. With keep-whole it owns the liquids and buys gas to replace them, so it can lose money when gas gets dear.'),
        seconds: 45,
      };
    }
    const v = draw(rng, (r) => ({ inlet: 10 * r.int(2, 8), fee: r.pick([0.4, 0.5, 0.6]), gas: 10 * r.int(4, 20), liquids: 10 * r.int(3, 12), back: 5 * r.int(2, 12), keeps: r.pick([0.1, 0.15, 0.2]), cheaper: r.pick([0.2, 0.3, 0.4, 0.5]), dearer: r.pick([0.1, 0.2, 0.3]) }), (v) => {
      const m = [v.inlet * v.fee, v.keeps * (v.gas + v.liquids), v.liquids - v.back], after = v.liquids * (1 - v.cheaper) - v.back * (1 + v.dearer);
      return Math.min(...m) > 0 && Math.max(...m) <= 1.25 * Math.min(...m) && v.back / (v.gas + v.back) >= 0.18 && v.back / (v.gas + v.back) <= 0.3 && Math.abs(after) >= 1 && whole(...m.map((x) => x * 2), after * 10, v.keeps * (v.gas * (1 + v.dearer) + v.liquids * (1 - v.cheaper)) * 100);
    });
    const terms = { fee: v.fee, keeps: v.keeps }, was = plantMargins({ inlet: v.inlet, gas: v.gas, liquids: v.liquids, replaced: v.back }, terms).margins, now = plantMargins({ inlet: v.inlet, gas: v.gas * (1 + v.dearer), liquids: v.liquids * (1 - v.cheaper), replaced: v.back * (1 + v.dearer) }, terms).margins;
    const gas = roundTo(v.gas * (1 + v.dearer), 4), liquids = roundTo(v.liquids * (1 - v.cheaper), 4), back = roundTo(v.back * (1 + v.dearer), 4), loses = now.keepWhole < 0;
    return {
      kind: 'number', prompt: `A gas plant takes in ${v.inlet} million mcf a year and splits it into clean gas and liquids. It could be paid in three ways. A fixed fee: ${each(v.fee)} for each mcf that comes in. Percent of proceeds: ${pct(v.keeps)} of what the gas and the liquids sell for. Keep-whole: it keeps all of the liquids, and buys gas to make up for what they took out. Then liquids get ${pct(v.cheaper)} cheaper and gas ${pct(v.dearer)} dearer. What does the plant earn each way after that, before its own costs? Write a loss as a negative number.`,
      show: [facts([fact('Clean gas, before', usd(v.gas)), fact('Liquids, before', usd(v.liquids)), fact('Gas it buys under keep-whole, before', usd(v.back))])],
      fields: [
        blank('fee', 'Fixed fee, after', now.fee, 'usdm', { decimals: 1, traps: [trap(now.fee * (1 - v.cheaper), 'The fee is for each mcf that comes in. Prices do not touch it.')] }),
        blank('proceeds', 'Percent of proceeds, after', now.proceeds, 'usdm', { decimals: 2, within: { abs: 0.06 }, traps: [Math.abs(was.proceeds - now.proceeds) > 0.1 && trap(was.proceeds, 'That was before prices moved.'), trap(v.keeps * (v.gas + liquids), 'The gas sells for more now.')] }),
        blank('whole', 'Keep-whole, after', now.keepWhole, 'usdm', { decimals: 1, traps: [trap(was.keepWhole, 'That was before prices moved.'), trap(liquids - v.back, 'The gas that it buys costs more now.'), trap(liquids, 'Take off the gas that it has to buy.')] }),
      ],
      hints: ['Work out what the gas, the liquids and the gas to buy are worth after the move.', `After the move the clean gas is worth ${usd(gas)} and the liquids ${usd(liquids)}. The gas to buy costs ${usd(back)}.`],
      solution: solution(`The fee still brings ${usd(now.fee)}. Percent of proceeds brings ${usd(roundTo(now.proceeds, 2))}, and keep-whole ${loses ? `loses ${usd(-now.keepWhole)}` : `only ${usd(now.keepWhole)}`}.`, [
        step('The fee depends on what comes in, and not on prices.', `${v.inlet}m * ${each(v.fee)} = ${usd(now.fee)}`), step(`Percent of proceeds. Gas is up to ${usd(gas)} and liquids are down to ${usd(liquids)}.`, `${pct(v.keeps)} * (${usd(gas)} + ${usd(liquids)}) = ${usd(roundTo(now.proceeds, 2))}`),
        step('Keep-whole: the liquids, less the gas it buys.', `${usd(liquids)} - ${usd(back)} = ${usdm(now.keepWhole)}`), step(`Before the move it was ${usd(was.fee)}, ${usd(roundTo(was.proceeds, 2))} and ${usd(was.keepWhole)}.`),
      ], 'Keep-whole earns the gap between liquids and gas. It swings the most, and it can go below zero.', `Before the move all three earned about the same. The fee does not care about prices, so it still brings ${usd(now.fee)}. Percent of proceeds goes from ${usd(roundTo(was.proceeds, 2))} to ${usd(roundTo(now.proceeds, 2))}, because gas went up while liquids went down. Keep-whole is hit twice: the liquids sell for less and the gas costs more. It ${loses ? `loses ${usd(-now.keepWhole)}` : `is down to ${usd(now.keepWhole)}`}. So I ask what part of a plant is on which contract.`),
      seconds: 130,
    };
  }),

  drill('energy.midstream/promise', 'Paid for barrels that never came', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ promised: 10_000 * r.int(5, 24), fee: r.pick([0.6, 0.75, 0.9, 1, 1.2, 1.5, 1.8, 2]), part: r.pick([0.4, 0.6, 0.75, 0.8]) }), (v) => whole(v.promised * v.part, (v.fee / v.part) * 100)), sent = roundTo(v.promised * v.part, 0), m = promisedVolume({ promised: v.promised, shipped: sent, fee: v.fee }), real = m.total / sent;
      return {
        kind: 'number', prompt: `A pipe is built only if customers sign first. ${producer(rng)} promised to send ${daily(v.promised)} through it at ${each(v.fee)} each, and to pay for them either way. That is a minimum volume commitment. Now it sends only ${plain(sent, 0)}. What does it pay in a day? And what does the pipe cost it for each barrel that it does send?`,
        fields: [
          blank('sent', 'For what it sends, in a day', m.fees, 'usd', { traps: [trap(m.total, 'That is for everything it promised. How much of it is for the barrels it sends?')] }), blank('missing', 'For what it does not send', m.shortfall, 'usd', { traps: [trap(m.fees, 'That is for the barrels it sends.')] }),
          blank('total', 'In all, in a day', m.total, 'usd', { traps: [trap(m.fees, 'It promised more than that, and pays for it.')] }), blank('real', 'For each barrel it does send', real, 'ps', { decimals: 2, traps: [trap(v.fee, 'It pays for the missing barrels too. Spread all of it over the ones it sends.')] }),
        ],
        hints: ['It pays the fee on every barrel that it promised, whether it comes or not.', `${plain(v.promised - sent, 0)} barrels a day are missing, at ${each(v.fee)} each.`],
        solution: solution(`${cash(m.total)} a day, of which ${cash(m.shortfall)} is for barrels that never came. That makes ${each(roundTo(real, 2))} for each barrel it sends.`, [
          step('The barrels it sends.', `${plain(sent, 0)} * ${each(v.fee)} = ${cash(m.fees)}`), step('The barrels it promised and does not send.', `(${plain(v.promised, 0)} - ${plain(sent, 0)}) * ${each(v.fee)} = ${cash(m.shortfall)}`),
          step('Together.', `${cash(m.fees)} + ${cash(m.shortfall)} = ${cash(m.total)}`), step('Spread over the barrels it sends.', `${cash(m.total)} / ${plain(sent, 0)} = ${each(roundTo(real, 2))}`),
        ], 'With a minimum volume commitment the pipe is paid for the promise. The risk of an empty pipe is on the producer.', `It pays for all ${plain(v.promised, 0)} barrels, so ${cash(m.total)} a day, although it sends only ${plain(sent, 0)}. For the producer the pipe now costs ${each(roundTo(real, 2))} a barrel and not ${each(v.fee)}. For the pipeline company the money is safe as long as the producer can pay. So I would ask how strong that customer is.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => { const a = 10_000 * r.int(8, 16), b = 10_000 * r.int(6, 14); return { promised: [a, b, 0], sends: [a + 10_000 * r.int(1, 6), b, 10_000 * r.int(5, 16)], fee: r.pick([0.8, 1, 1.25, 1.5, 2]), drop: r.pick([0.3, 0.4, 0.5]) }; }, (v) => { const after = v.sends.map((x) => x * (1 - v.drop)), pays = after.map((x, i) => Math.max(x, v.promised[i])), all = sum(v.sends); return after[0] < v.promised[0] - 5000 && whole(...after) && 1 - sum(pays) / all <= v.drop - 0.12 && whole((sum(pays) * v.fee * DAYS) / 1e5, (all * v.fee * DAYS) / 1e5); });
    const after = v.sends.map((x) => roundTo(x * (1 - v.drop), 0)), pays = v.promised.map((p, i) => { const m = promisedVolume({ promised: p, shipped: after[i], fee: v.fee }); return roundTo(m.total / v.fee, 4); }), all = sum(v.sends), left = sum(pays), fees = [all, left].map((x) => feeLine({ daily: x, fee: v.fee }).revenue), fall = 1 - fees[1] / fees[0], NAMES = ['First customer', 'Second customer', 'Third customer'];
    return {
      kind: 'grid', prompt: `${pipeline(rng)} has three customers, and each pays ${each(v.fee)} a barrel. The first two promised a certain volume, and pay for it whether they send it or not. The third promised nothing. Then oil crashes, and all three send ${pct(v.drop)} less. How many barrels does each of them pay for now? And how much of the fees is gone? A year has 365 days.`,
      show: [{ type: 'table', unit: 'int', head: ['Barrels a day', 'Promised', 'Sent before'], rows: NAMES.map((n, i) => [n, v.promised[i], v.sends[i]]) }],
      head: ['Barrels a day', 'Sends now', 'Pays for'],
      rows: [
        ...NAMES.map((label, i) => ({ label, cells: [{ given: after[i], unit: 'num' as const, decimals: 0 }, ask(pays[i], 'num', { decimals: 0, traps: [pays[i] > after[i] && trap(after[i], 'It promised more than that, and pays for the promise.'), pays[i] < v.sends[i] && trap(v.sends[i], i === 2 ? 'It promised nothing, so it pays only for what it sends.' : 'Above its promise it pays only for what it sends.')] })] })),
        { label: 'All three', cells: [{ given: sum(after), unit: 'num', decimals: 0 }, ask(left, 'num', { decimals: 0, traps: [trap(sum(after), 'Add what they pay for, and not what they send.')] })], total: true },
        { label: 'Fees in a year, $ in millions', cells: ['', ask(fees[1], 'usdm', { decimals: 1, traps: [trap(fees[0], 'That was before the crash.'), trap(fees[0] * (1 - v.drop), 'Two of the customers pay for more than they send.')] })] },
        { label: 'Fees are down by', cells: ['', ask(fall, 'pct', { decimals: 0, within: { abs: 0.006 }, traps: [trap(v.drop, 'That is the drop in barrels. The promises hold up some of the fees.'), trap(1 - fall, 'That is what is left.')] })] },
      ],
      hints: ['Each customer pays for what it sends, or for what it promised if that is more.', `Before the crash they paid for ${daily(all)}. Now they pay for ${daily(left)}.`],
      solution: solution(`Barrels are down ${pct(v.drop)} and fees only ${pct(roundTo(fall, 2))}, to ${usd(fees[1])} a year.`, [
        ...NAMES.map((n, i) => step(`${n}: it sends ${plain(after[i], 0)} and promised ${v.promised[i] ? plain(v.promised[i], 0) : 'nothing'}, so it pays for ${plain(pays[i], 0)}.`)), step('Barrels paid for in all.', `${pays.map((x) => plain(x, 0)).join(' + ')} = ${plain(left, 0)}`),
        step('Fees in a year.', `${plain(left, 0)} * ${each(v.fee)} * 365 = ${usd(fees[1])}`), step(`Before, they paid for ${plain(all, 0)}. That was ${usd(fees[0])} a year.`, `1 - ${usd(fees[1])} / ${usd(fees[0])} = ${pct(roundTo(fall, 2))}`),
      ], 'Ask what part of the volume is promised, and by whom. A fee with no promise behind it falls with every barrel that stays away.', `All three send ${pct(v.drop)} less, but the fees are down only ${pct(roundTo(fall, 2))}. The first two pay for what they promised, whether it comes or not. The third promised nothing, so its fees fall with its barrels. That is why I ask how much of a pipe is under minimum volumes. And then I ask whether those two customers can still pay, because the crash that emptied the pipe hurts them too.`),
      seconds: 120,
    };
  }),

  drill('energy.midstream/cover', 'Is the payout safe?', [1, 2, 3], (rng, level) => {
    const v = draw(rng, (r) => ({ ebitda: 50 * r.int(6, 20), debt: r.pick([3, 3.5, 4]), rate: r.pick([0.05, 0.06]), upkeep: 10 * r.int(2, 9), cover: r.pick([1.2, 1.25, 1.3, 1.4, 1.5]), real: 10 * r.int(5, 16), share: r.pick([0.3, 0.4]), cut: r.pick([0.25, 0.3, 0.4]) }), (v) => {
      const interest = v.ebitda * v.debt * v.rate, left = v.ebitda - interest - v.upkeep, paid = left / v.cover, checked = v.ebitda - interest - v.real, lost = v.ebitda * v.share * v.cut;
      return whole(interest / 5, paid / 5, lost, v.ebitda * v.debt) && v.upkeep / v.ebitda >= 0.06 && v.upkeep / v.ebitda <= 0.14 && v.real >= v.upkeep * 1.5 && v.real <= v.upkeep * 2.4 && checked / paid <= 1.12 && checked / paid >= 0.85 && Math.abs(checked / paid - 1) >= 0.03 && Math.abs((left - lost) / paid - 1) >= 0.03;
    });
    const interest = roundTo(v.ebitda * v.debt * v.rate, 4), paid = roundTo((v.ebitda - interest - v.upkeep) / v.cover, 4), a = cashToOwners({ ebitda: v.ebitda, interest, upkeep: v.upkeep, paidOut: paid });
    if (level === 1) {
      const room = a.retained / v.ebitda;
      return {
        kind: 'grid', prompt: `${pipeline(rng)} pays out ${usd(paid)} a year to its owners. How many times is that covered by the cash it has for them? And how far could its EBITDA fall before the payout is not covered any more, if the other lines stay the same?`,
        head: ['$ in millions', 'In the year'],
        rows: [
          { label: 'EBITDA', cells: [{ given: v.ebitda, unit: 'usdm' }] }, { label: 'Interest', cells: [{ given: -interest, unit: 'usdm' }] }, { label: 'Upkeep of the pipes', cells: [{ given: -v.upkeep, unit: 'usdm' }] },
          { label: 'Distributable cash flow', cells: [ask(a.distributable, 'usdm', { traps: [trap(v.ebitda - interest, 'Upkeep has to be paid too.')] })], total: true },
          { label: 'Paid out', cells: [{ given: -paid, unit: 'usdm' }] }, { label: 'Kept', cells: [ask(a.retained, 'usdm')], total: true },
          { label: 'Coverage', cells: [ask(a.coverage, 'x', { decimals: 2, traps: [trap(v.ebitda / paid, 'That is EBITDA over the payout. Interest and upkeep come first.'), trap(1 / a.coverage, 'Put the cash on top.')] })] },
          { label: 'EBITDA can fall by', cells: [ask(room, 'pct', { decimals: 0, within: { abs: 0.006 }, traps: [trap(1 - 1 / a.coverage, 'That is how far the distributable cash can fall. Measure the cushion against EBITDA.')] })] },
        ],
        hints: ['Interest and upkeep come before the owners.', `${usd(a.distributable)} is left for the owners, and they get ${usd(paid)}. What is left over can go before the payout is in trouble.`],
        solution: solution(`Covered ${mx(a.coverage)}. EBITDA can fall ${pct(roundTo(room, 2))} first.`, [
          step('What is there for the owners. This is called distributable cash flow.', `${usd(v.ebitda)} - ${usd(interest)} - ${usd(v.upkeep)} = ${usd(a.distributable)}`), step('Over what they get.', `${usd(a.distributable)} / ${usd(paid)} = ${mx(a.coverage)}`),
          step('What it keeps.', `${usd(a.distributable)} - ${usd(paid)} = ${usd(a.retained)}`), step('That cushion, over EBITDA.', `${usd(a.retained)} / ${usd(v.ebitda)} = ${pct(roundTo(room, 2))}`),
        ], 'Coverage is distributable cash flow over the payout. Below one, the company borrows to pay its owners.', `From ${usd(v.ebitda)} of EBITDA I take ${usd(interest)} of interest and ${usd(v.upkeep)} of upkeep, so ${usd(a.distributable)} is there for the owners. They get ${usd(paid)}, so it is covered ${mx(a.coverage)}. EBITDA could fall about ${pct(roundTo(room, 2))} before it is not. Then I would ask whether the upkeep is really enough, and what the contracts look like.`),
        seconds: 80,
      };
    }
    const b = cashToOwners({ ebitda: v.ebitda, interest, upkeep: v.real, paidOut: paid });
    if (level === 2) {
      const TARGET = 1.2, most = b.distributable / TARGET, short = b.retained < 0;
      return {
        kind: 'number', prompt: `${pipeline(rng)} has ${usd(v.ebitda)} of EBITDA and pays ${usd(interest)} of interest. It pays its owners ${usd(paid)} a year. It says that ${usd(v.upkeep)} a year is enough to keep the pipes in shape, and calls the rest of its spending growth. An engineer on your side thinks that upkeep takes ${usd(v.real)}. How well is the payout covered? With the engineer’s number, how much could the company pay out and still be covered ${mx(TARGET)}? Write cash that is missing as a negative number.`,
        fields: [
          blank('says', 'Coverage, as the company shows it', a.coverage, 'x', { decimals: 2, traps: [trap(v.ebitda / paid, 'Interest and upkeep come before the owners.')] }), blank('real', 'Coverage, with the engineer’s number', b.coverage, 'x', { decimals: 2, traps: [trap((a.distributable - v.real) / paid, 'Put the engineer’s number in place of the company’s, and not on top of it.')] }),
          blank('left', 'Left after the payout, then', b.retained, 'usdm', { traps: [trap(a.retained, 'That is with the company’s own number for upkeep.'), trap(-b.retained, short ? 'It pays out more than it has, so this is cash that is missing.' : 'It has more than it pays out, so this is cash left over.')] }), blank('most', `It could pay out, at ${mx(TARGET)}`, most, 'usdm', { decimals: 0, within: { abs: 1 }, traps: [trap(b.distributable * TARGET, 'Then the payout would be larger than the cash. Divide.'), trap(b.distributable, 'That would be covered exactly once.')] }),
        ],
        hints: ['Interest and upkeep come off EBITDA first. Only the upkeep is different in the two cases.', `With the engineer’s number, ${usd(b.distributable)} is there for the owners.`],
        solution: solution(`Covered ${mx(a.coverage)} as the company shows it, and ${mx(roundTo(b.coverage, 2))} with honest upkeep. At ${mx(TARGET)} it could pay about ${usd(roundTo(most, 0))}.`, [
          step('As the company shows it.', `(${usd(v.ebitda)} - ${usd(interest)} - ${usd(v.upkeep)}) / ${usd(paid)} = ${mx(a.coverage)}`), step('What is there with the engineer’s number.', `${usd(v.ebitda)} - ${usd(interest)} - ${usd(v.real)} = ${usd(b.distributable)}`),
          step('Over the payout.', `${usd(b.distributable)} / ${usd(paid)} = ${mx(roundTo(b.coverage, 2))}`), step(short ? 'So it pays out more than it has.' : 'So this much is left.', `${usd(b.distributable)} - ${usd(paid)} = ${usdm(b.retained)}`), step(`What it could pay and still be covered ${mx(TARGET)}.`, `${usd(b.distributable)} / ${plain(TARGET, 1)} = ${usd(roundTo(most, 0))}`),
        ], 'The company decides what counts as upkeep and what counts as growth, and only upkeep comes off here. So check that number first.', `As they show it, the payout is covered ${mx(a.coverage)}. But they call only ${usd(v.upkeep)} upkeep. If the pipes need ${usd(v.real)}, there is ${usd(b.distributable)} for the owners, and coverage is ${mx(roundTo(b.coverage, 2))}. ${short ? `Then they borrow ${usd(-b.retained)} a year to pay the owners.` : `Then only ${usd(b.retained)} is left as a cushion.`} To be covered ${mx(TARGET)} the payout would have to be about ${usd(roundTo(most, 0))}. So I would ask to see what they spend on old pipes.`),
        seconds: 130,
      };
    }
    const customer = roundTo(v.ebitda * v.share, 4), debt = v.ebitda * v.debt, lost = roundTo(customer * v.cut, 4), c = cashToOwners({ ebitda: v.ebitda - lost, interest, upkeep: v.upkeep, paidOut: paid, debt }), gone = debt / (v.ebitda - customer), covered = c.coverage >= 1;
    return {
      kind: 'recall', prompt: `The biggest customer of ${lower(pipeline(rng))}, an oil producer, has filed for bankruptcy this morning. That customer brings in ${usd(customer)} of the company’s ${usd(v.ebitda)} of EBITDA. A lender asks you: “How worried should I be?” Answer out loud, in about a minute, with a number for a case that could really happen: the two settle on a fee that is ${pct(v.cut)} lower. You may need a calculator.`,
      show: [facts([fact('Debt', usd(debt)), fact('Interest', usd(interest)), fact('Upkeep of the pipes', usd(v.upkeep)), fact('Paid out to the owners', usd(paid))])],
      points: [
        { id: 'flow', text: 'Say that the oil usually keeps coming: a bankrupt producer needs the cash, and it needs the pipe to get its oil to a buyer.', must: true }, { id: 'contract', text: 'Name the real danger: the contract. The customer can ask the court to let it drop the contract, or press for a lower fee.', must: true },
        { id: 'numbers', text: `Give the likely case in numbers: EBITDA falls to ${usd(v.ebitda - lost)}, so debt goes from ${mx(v.debt)} to ${mx(roundTo(c.leverage!, 1))} EBITDA.`, must: true }, { id: 'payout', text: `Say what it does to the payout: coverage goes from ${mx(a.coverage)} to ${mx(roundTo(c.coverage, 2))}${covered ? '' : ', so it is not covered any more'}.` },
        { id: 'worst', text: `Give the worst case too: without this customer, debt would be ${mx(roundTo(gone, 1))} EBITDA. That is rare when the wells are good.` }, { id: 'ask', text: 'Say what you would ask: do the wells make money at today’s price, and is there another pipe nearby?', must: true },
      ],
      talk: 60,
      follow: [
        { ask: 'Why would the oil keep coming if the producer is broke?', answer: 'Because bankruptcy is about its debt, and the wells are fine. They bring in cash every day, and somebody will own them when it is over. That owner needs a pipe too.' },
        { ask: 'What could the company have done before?', answer: 'Spread its business over more customers, and ask the weak ones for a deposit or a letter of credit. Above all, build only where the wells make money at low prices.' },
      ],
      hints: ['Do the barrels stop? What can the customer do with the contract? What is that in numbers? What would you ask?', `A fee that is ${pct(v.cut)} lower takes ${usd(lost)} off EBITDA. The debt stays at ${usd(debt)}.`],
      solution: solution(`Worried about the fee, and less about the barrels. With the lower fee, debt goes to ${mx(roundTo(c.leverage!, 1))} EBITDA.`, [
        step('What the lower fee takes away. The same barrels come, so the costs stay.', `${usd(customer)} * ${pct(v.cut)} = ${usd(lost)}`), step('EBITDA after that.', `${usd(v.ebitda)} - ${usd(lost)} = ${usd(v.ebitda - lost)}`), step('Debt over EBITDA.', `${usd(debt)} / ${usd(v.ebitda - lost)} = ${mx(roundTo(c.leverage!, 1))}`),
        step('Coverage of the payout.', `(${usd(v.ebitda - lost)} - ${usd(interest)} - ${usd(v.upkeep)}) / ${usd(paid)} = ${mx(roundTo(c.coverage, 2))}`), step('If the customer were gone for good.', `${usd(debt)} / (${usd(v.ebitda)} - ${usd(customer)}) = ${mx(roundTo(gone, 1))}`),
      ], 'When a customer goes bankrupt, ask about the wells first and the contract second. Good wells keep flowing whoever owns them.', `Less than it sounds. A producer in bankruptcy keeps pumping, because it needs the cash, and it needs this pipe. The danger is the contract. It can ask the court to let it drop it, and often the two settle on a lower fee. If the fee comes down ${pct(v.cut)}, EBITDA falls by ${usd(lost)}, and debt goes from ${mx(v.debt)} to ${mx(roundTo(c.leverage!, 1))}. The payout would then be covered ${mx(roundTo(c.coverage, 2))}. So I would find out two things today: do those wells make money at this price, and is there another pipe?`),
      seconds: 130,
    };
  }),

  drill('energy.midstream/worth', 'Two ways to value a pipe', [2, 3], (rng, level) => {
    if (level === 2) {
      const v = draw(rng, (r) => ({ ebitda: 50 * r.int(6, 20), multiple: r.step(8, 10.5, 0.5), debt: r.pick([3, 3.5, 4]), wanted: r.pick([0.07, 0.08, 0.09, 0.1]), pays: r.pick([0.07, 0.08, 0.09, 0.1, 0.11]) }), (v) => { const equity = v.ebitda * (v.multiple - v.debt), paid = equity * v.pays, by = paid / v.wanted + v.ebitda * v.debt; return v.pays !== v.wanted && whole(paid, paid / v.wanted, v.ebitda * v.debt, v.ebitda * v.multiple) && paid / v.ebitda <= 0.64 && by / v.ebitda >= 7.2 && by / v.ebitda <= 12 && Math.abs(by / v.ebitda - v.multiple) >= 0.4; });
      const debt = v.ebitda * v.debt, paid = roundTo(v.ebitda * (v.multiple - v.debt) * v.pays, 4), w = valuePipeline({ ebitda: v.ebitda, multiple: v.multiple, netDebt: debt, paidOut: paid, wanted: v.wanted }), ev = w.byYield + debt, high = w.yield > v.wanted;
      return {
        kind: 'grid', prompt: `${pipeline(rng)} has ${usd(v.ebitda)} of EBITDA and pays its owners ${usd(paid)} a year. Companies like it trade at ${mx(v.multiple)} EBITDA. And their owners get a payout of ${pct(v.wanted)} a year on what the shares cost. Value this one both ways. In the first column start at the top, and in the second at the bottom.`,
        head: ['$ in millions', 'By EBITDA', 'By payout'],
        rows: [
          { label: 'EV / EBITDA', cells: [{ given: v.multiple, unit: 'x' }, ask(ev / v.ebitda, 'x', { decimals: 1, within: { abs: 0.06 }, traps: [trap(w.byYield / v.ebitda, 'Add the debt before you divide by EBITDA.')] })] },
          { label: 'Enterprise value', cells: [ask(w.ev, 'usdm'), ask(ev, 'usdm', { traps: [trap(w.byYield, 'That is worth to the owners. Enterprise value has the debt in it too.')] })] },
          { label: 'Net debt', cells: [{ given: debt, unit: 'usdm' }, { given: debt, unit: 'usdm' }] },
          { label: 'Worth to its owners', cells: [ask(w.equity, 'usdm', { traps: [trap(w.ev, 'The lenders come first. Take off net debt.')] }), ask(w.byYield, 'usdm', { traps: [trap(paid * v.wanted, 'Divide the payout by the yield.')] })] },
          { label: 'Payout yield', cells: [ask(w.yield, 'pct', { decimals: 1, traps: [trap(paid / w.ev, 'The payout goes to the owners, so divide by what is worth to them.')] }), { given: v.wanted, unit: 'pct' }] },
        ],
        hints: ['A payout yield is the payout over what the shares are worth. Turn it around to get the worth.', `By payout: ${usd(paid)} is ${pct(v.wanted)} of what the shares are worth.`],
        solution: solution(`${usd(w.equity)} by EBITDA and ${usd(w.byYield)} by payout.`, [
          step('By EBITDA, the whole company.', `${plain(v.multiple, 1)} * ${usd(v.ebitda)} = ${usd(w.ev)}`), step('Take off net debt.', `${usd(w.ev)} - ${usd(debt)} = ${usd(w.equity)}`), step('The payout on that.', `${usd(paid)} / ${usd(w.equity)} = ${pct(w.yield)}`),
          step('By payout, what the owners have.', `${usd(paid)} / ${pct(v.wanted)} = ${usd(w.byYield)}`), step('Put the debt back.', `${usd(w.byYield)} + ${usd(debt)} = ${usd(ev)}`), step('Over EBITDA.', `${usd(ev)} / ${usd(v.ebitda)} = ${mx(roundTo(ev / v.ebitda, 1))}`),
        ], 'Value a pipeline company on EBITDA and check it against the payout. If the two disagree, ask whether the payout will last.', `At ${mx(v.multiple)} EBITDA the shares are worth ${usd(w.equity)}. Owners of companies like it get ${pct(v.wanted)} a year, so on that yield this payout is worth ${usd(w.byYield)}. ${high ? 'So on its payout it looks worth more. Either the multiple is too low, or investors would not trust this payout to last, so I would look at coverage.' : 'So on its payout it looks worth less. Either the multiple is too high, or the company keeps a lot of its cash and pays out little, so I would look at coverage.'} I would not build a NAV, because a pipe does not run dry like a well.`),
        seconds: 130,
      };
    }
    const v = draw(rng, (r) => ({ long: 10 * r.int(15, 60), small: 10 * r.int(8, 40), high: r.step(10, 12, 0.5), low: r.step(5, 7, 0.5), debt: r.pick([3, 3.5, 4]), units: 10 * r.int(10, 40), cheap: r.pick([0.8, 0.85, 0.9]) }), (v) => { const ebitda = v.long + v.small, ev = v.long * v.high + v.small * v.low, unit = (ev - ebitda * v.debt) / v.units; return v.long > v.small * 1.1 && v.long < v.small * 2.5 && whole(v.long * v.high, v.small * v.low, ebitda * v.debt, unit * 10, unit * v.cheap * 100) && unit >= 8 && unit <= 45; });
    const ebitda = v.long + v.small, parts = [v.long * v.high, v.small * v.low], ev = sum(parts), debt = ebitda * v.debt, unit = (ev - debt) / v.units, price = roundTo(unit * v.cheap, 4), up = unit / price - 1;
    return {
      kind: 'number', prompt: `${pipeline(rng)} has two businesses. One is a long line to the coast with fifteen years of take-or-pay contracts. It earns ${usd(v.long)} of EBITDA, and lines like that sell for ${mx(v.high)}. The other is a web of small pipes from wells in a field where drilling has stopped. It earns ${usd(v.small)}, and those sell for ${mx(v.low)}. The company has ${usd(debt)} of net debt and ${v.units} million shares, which trade at ${each(price)}. What is it worth in parts? You may need a calculator.`,
      fields: [
        blank('long', 'The long line', parts[0], 'usdm'), blank('small', 'The small pipes', parts[1], 'usdm', { traps: [trap(v.small * v.high, 'Their volumes fade with the wells, so they sell for less. Use their own multiple.')] }),
        blank('blend', 'EV / EBITDA, both together', ev / ebitda, 'x', { decimals: 1, within: { abs: 0.06 }, traps: [Math.abs((v.high + v.low) / 2 - ev / ebitda) > 0.11 && trap((v.high + v.low) / 2, 'The two are not the same size. Add up the values, and divide by all of the EBITDA.')] }),
        blank('unit', 'Worth for each share', unit, 'ps', { decimals: 2, traps: [trap(roundTo(ev / v.units, 2), 'Take off net debt before you divide by the shares.')] }), blank('up', 'Above the share price by', up, 'pct', { decimals: 0, within: { abs: 0.006 }, traps: [trap(1 - v.cheap, 'That is over what it is worth. Divide by the share price.')] }),
      ],
      hints: ['Give each business its own multiple, add them up, and take off the debt once.', `Together the two are worth ${usd(ev)}, on ${usd(ebitda)} of EBITDA.`],
      solution: solution(`${each(roundTo(unit, 2))} a share, which is ${pct(roundTo(up, 2))} above the price.`, [
        step('The long line.', `${plain(v.high, 1)} * ${usd(v.long)} = ${usd(parts[0])}`), step('The small pipes.', `${plain(v.low, 1)} * ${usd(v.small)} = ${usd(parts[1])}`), step('Both, over all of the EBITDA.', `(${usd(parts[0])} + ${usd(parts[1])}) / ${usd(ebitda)} = ${mx(roundTo(ev / ebitda, 1))}`),
        step('Take off net debt, and divide by the shares.', `(${usd(ev)} - ${usd(debt)}) / ${v.units}m = ${each(roundTo(unit, 2))}`), step('Against the share price.', `${each(roundTo(unit, 2))} / ${each(price)} - 1 = ${pct(roundTo(up, 2))}`),
      ], 'Contracts set the multiple. A line that is paid full or empty is worth far more than pipes that empty with the wells.', `I would not use one multiple. The long line is paid whether or not it is full, so ${mx(v.high)} and ${usd(parts[0])}. The small pipes fade with the wells, so ${mx(v.low)} and ${usd(parts[1])}. That is ${usd(ev)} together, or ${mx(roundTo(ev / ebitda, 1))}, and ${each(roundTo(unit, 2))} a share after debt. The shares trade at ${each(price)}. Before I call that cheap, I would ask how fast those wells are fading.`),
      seconds: 140,
    };
  }),

  drill('energy.midstream/build', 'Build the pipe or not', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => { const trades = r.step(8.5, 10, 0.5); return { trades, best: { e: 10 * r.int(8, 14), b: r.step(5.5, 7, 0.5) }, small: { e: 5 * r.int(4, 9), b: r.step(4, 5, 0.5) }, big: { e: 10 * r.int(15, 22), b: trades - 0.5 }, bad: { e: 10 * r.int(6, 14), b: trades + r.pick([0.5, 1, 1.5]) } }; }, (v) => { const adds = (x: { e: number; b: number }): number => x.e * (v.trades - x.b); return adds(v.best) >= 1.35 * adds(v.small) && adds(v.best) >= 1.8 * adds(v.big) && whole(...[v.best, v.small, v.big, v.bad].map((x) => x.e * x.b)) && v.bad.e !== v.best.e; });
      const line = (x: { e: number; b: number }) => ({ text: `Costs ${usd(x.e * x.b)} and earns ${usd(x.e)} a year`, ...buildMultiple({ cost: x.e * x.b, ebitda: x.e, multiple: v.trades }) }), best = line(v.best), small = line(v.small), big = line(v.big), bad = line(v.bad);
      return {
        kind: 'choice', prompt: `${pipeline(rng)} trades at ${mx(v.trades)} EBITDA. It could build one of these four new lines. Customers have signed for all of them, so the EBITDA is as good as certain and would be valued like the rest of the company. Which line adds the most value?`,
        options: options(best.text, `It is built at ${mx(best.built)} and valued at ${mx(v.trades)}, so it adds ${usd(best.created)}.`, [
          [small.text, `It is the cheapest for each dollar it earns, at ${mx(small.built)}. But it is small, and adds only ${usd(small.created)}.`], [big.text, `It earns the most and also costs the most, ${mx(big.built)}. That leaves only ${usd(big.created)} of value.`], [bad.text, `It costs ${mx(bad.built)} what it earns, and the market pays ${mx(v.trades)}. It would destroy ${usd(-bad.created)}.`],
        ]),
        hints: ['What is each line worth once it runs? Take off what it costs.', `The market pays ${mx(v.trades)}. So a line that earns ${usd(v.best.e)} is worth ${usd(best.worth)}.`],
        solution: solution(`The one that costs ${usd(v.best.e * v.best.b)} and earns ${usd(v.best.e)}. It adds ${usd(best.created)}.`, [
          ...([[v.best, best], [v.small, small], [v.big, big], [v.bad, bad]] as const).map(([x, b]) => step(`The one that earns ${usd(x.e)}, built at ${mx(b.built)}.`, `${plain(v.trades, 1)} * ${usd(x.e)} - ${usd(x.e * x.b)} = ${usdm(b.created)}`)),
        ], 'Building at a lower multiple than you trade at adds value. How much depends on the size as well.', `I multiply what each line earns by ${mx(v.trades)}, the multiple of the company, and take off the cost. The best one costs ${usd(v.best.e * v.best.b)}, is worth ${usd(best.worth)}, and so adds ${usd(best.created)}. The one at ${mx(small.built)} is cheaper for each dollar, but it is small. And the one at ${mx(bad.built)} costs more than the market would pay for it.`),
        seconds: 75,
      };
    }
    const v = draw(rng, (r) => ({ fees: 10 * r.int(8, 30), run: 5 * r.int(3, 16), at: r.step(5.5, 7.5, 0.5), trades: r.step(8, 10, 0.5), signed: r.pick([0.5, 0.6, 0.7, 0.75, 0.8]) }), (v) => { const e = v.fees - v.run, cost = e * v.at, then = v.fees * v.signed - v.run; return v.run / v.fees >= 0.18 && v.run / v.fees <= 0.35 && then > 0.3 * e && whole(cost, v.fees * v.signed, then * v.trades * 2) && cost / then <= 16 && Math.abs(then * v.trades - cost) >= 15; });
    const full = v.fees - v.run, cost = full * v.at, then = roundTo(v.fees * v.signed - v.run, 4), a = buildMultiple({ cost, ebitda: full, multiple: v.trades }), b = buildMultiple({ cost, ebitda: then, multiple: v.trades }), good = b.created > 0;
    if (level === 2) return {
      kind: 'number', prompt: `${pipeline(rng)} plans a new pipe for ${usd(cost)}. Full, it would take in ${usd(v.fees)} of fees a year. Running it costs ${usd(v.run)} a year, full or not. So far customers have signed for ${pct(v.signed)} of it. The company trades at ${mx(v.trades)} EBITDA. What does the pipe look like when it is full? And what if nobody else signs? Write a loss of value as a negative number.`,
      fields: [
        blank('full', 'EBITDA when it is full', full, 'usdm', { traps: [trap(v.fees, 'Take off what it costs to run.')] }), blank('built', 'Its cost, over that EBITDA', a.built, 'x', { decimals: 1 }),
        blank('then', 'EBITDA with the signed customers alone', then, 'usdm', { decimals: 1, traps: [trap(full * v.signed, 'The running costs do not shrink when the pipe is half empty. Cut the fees, and then take off the costs.')] }), blank('again', 'Its cost, over that', b.built, 'x', { decimals: 1, within: { abs: 0.06 } }),
        blank('adds', 'It adds, with those customers alone', b.created, 'usdm', { decimals: 1, traps: [trap(a.created, 'That is with a full pipe.'), trap(b.worth, 'Take off what the pipe costs.'), trap(-b.created, good ? 'It is worth more than it costs, so this is a gain.' : 'It is worth less than it costs, so this is a loss.')] }),
      ],
      hints: ['Fees fall with the volume, and the running costs do not.', `With ${pct(v.signed)} of the volume it takes in ${usd(v.fees * v.signed)}, and still costs ${usd(v.run)} to run.`],
      solution: solution(`Full, it is built at ${mx(a.built)}. With the signed customers alone it is ${mx(roundTo(b.built, 1))}, and it ${good ? `adds ${usd(b.created)}` : `loses ${usd(-b.created)}`}.`, [
        step('When it is full.', `${usd(v.fees)} - ${usd(v.run)} = ${usd(full)}`), step('The build multiple is the cost over a full year of EBITDA.', `${usd(cost)} / ${usd(full)} = ${mx(a.built)}`), step('With the signed customers alone.', `${usd(v.fees)} * ${pct(v.signed)} - ${usd(v.run)} = ${usd(then)}`),
        step('The cost over that.', `${usd(cost)} / ${usd(then)} = ${mx(roundTo(b.built, 1))}`), step('What it is worth to the company, less what it costs.', `${plain(v.trades, 1)} * ${usd(then)} - ${usd(cost)} = ${usdm(b.created)}`),
      ], 'A build multiple is only as good as the volumes behind it. Ask who has signed before you believe it.', `They will say it is built at ${mx(a.built)}, while the company trades at ${mx(v.trades)}. That is with a full pipe. Customers have signed for ${pct(v.signed)}, and the running costs stay, so EBITDA would be ${usd(then)} and the multiple ${mx(roundTo(b.built, 1))}. ${good ? `It would still add ${usd(b.created)}, so I could live with it.` : `At that point it is worth ${usd(-b.created)} less than it costs. I would wait until more customers have signed.`}`),
      seconds: 130,
    };
    const needs = cost / v.trades, takes = needs + v.run, share = takes / v.fees, raise = takes / (v.fees * v.signed) - 1, enough = raise <= 0;
    return {
      kind: 'number', prompt: `${pipeline(rng)} plans a new pipe for ${usd(cost)}. Full, it would take in ${usd(v.fees)} of fees a year. Running it costs ${usd(v.run)} a year, full or not. The company trades at ${mx(v.trades)} EBITDA. How full does the pipe have to be before it is worth what it costs? Customers have signed for ${pct(v.signed)}. If nobody else came, how much ${enough ? 'could the fee come down' : 'would the fee have to go up'} for the pipe to be worth its cost exactly? You may need a calculator.`,
      fields: [
        blank('needs', 'EBITDA that is worth the cost', needs, 'usdm', { decimals: 1, within: { abs: 0.15 }, traps: [trap(full, 'That is what it earns when it is full. How little would do?')] }), blank('takes', 'Fees that this takes', takes, 'usdm', { decimals: 1, within: { abs: 0.15 }, traps: [trap(needs, 'The pipe has to pay its running costs as well.')] }),
        blank('share', 'So it has to be this full', share, 'pct', { decimals: 0, within: { abs: 0.006 }, traps: [trap(needs / full, 'That treats the running costs as if they shrank with the volume. Go by the fees.')] }), blank('raise', enough ? 'The fee could come down by' : 'The fee has to go up by', Math.abs(raise), 'pct', { decimals: 0, within: { abs: 0.008 }, traps: [trap(Math.abs(share - v.signed), 'That is over a full pipe. Divide by what the signed customers pay.')] }),
      ],
      hints: [`At ${mx(v.trades)}, how much EBITDA is worth ${usd(cost)}?`, `It needs about ${usd(roundTo(needs, 1))} of EBITDA, and ${usd(v.run)} more for the running costs. The signed customers bring ${usd(v.fees * v.signed)}.`],
      solution: solution(`It has to be ${pct(roundTo(share, 2))} full. Customers have signed for ${pct(v.signed)}.`, [
        step('EBITDA that is worth the cost.', `${usd(cost)} / ${plain(v.trades, 1)} = ${usd(roundTo(needs, 1))}`), step('Fees that this takes.', `${usd(roundTo(needs, 1))} + ${usd(v.run)} = ${usd(roundTo(takes, 1))}`), step('Over the fees of a full pipe.', `${usd(roundTo(takes, 1))} / ${usd(v.fees)} = ${pct(roundTo(share, 2))}`),
        step(enough ? 'What the signed customers bring is more than enough, by this much.' : 'What the signed customers bring falls short, by this much.', enough ? `1 - ${usd(roundTo(takes, 1))} / ${usd(v.fees * v.signed)} = ${pct(roundTo(-raise, 2))}` : `${usd(roundTo(takes, 1))} / ${usd(v.fees * v.signed)} - 1 = ${pct(roundTo(raise, 2))}`),
      ], 'Work out how full a pipe has to be, and compare that with what customers have signed for.', `At ${mx(v.trades)} EBITDA, ${usd(cost)} is what ${usd(roundTo(needs, 1))} of EBITDA is worth. With the running costs, that takes ${usd(roundTo(takes, 1))} of fees, so the pipe has to be ${pct(roundTo(share, 2))} full. Customers have signed for ${pct(v.signed)}. ${enough ? 'So it already pays, and everybody else who signs is extra.' : `So it does not pay yet. Either more customers sign, or the ones it has pay ${pct(roundTo(raise, 2))} more.`} And I would want those contracts to run for as long as the debt does.`),
      seconds: 140,
    };
  }),

  drill('energy.midstream/partner', 'Partnership or corporation', [1, 2], (rng, level) => {
    const who = pipeline(rng);
    if (level === 2) {
      const cards = deal(rng, PARTNER, { stay: 3, change: 3 });
      return {
        kind: 'sort', prompt: `${who} is an MLP, a partnership whose units trade like shares. Its board wonders whether to turn it into an ordinary corporation. What does each of these speak for?`,
        bins: [{ id: 'stay', label: 'A partnership' }, { id: 'change', label: 'A corporation' }], cards,
        hints: ['One side is about tax. The other is mostly about who can buy the shares.', 'Ask of each line whether it makes the tax that a partnership saves larger or smaller, and whether it brings in more buyers.'],
        solution: solution('Tax speaks for the partnership. More buyers and a lower tax rate speak for the corporation.', cardSteps(cards), 'A partnership saves the corporate income tax. A corporation can sell its shares to everybody.', 'A partnership pays no corporate income tax, and that is the reason to be one. But the rate fell from 35% to 21%, so it saves less than it did. Many funds cannot own much of a partnership, and the big indexes leave it out. So a lot of pipeline companies became corporations to reach more buyers.'),
        seconds: 60,
      };
    }
    const profit = 20 * rng.int(10, 60), tax = RATES.map((r) => roundTo(profit * r, 4)), left = tax.map((t) => roundTo(profit - t, 4)), more = left.map((x) => profit / x - 1);
    return {
      kind: 'grid', prompt: `${who} earns ${usd(profit)} before income tax. It is an MLP, a partnership whose units trade like shares, and a partnership pays no corporate income tax. A corporation paid 35% of its profit to the federal government until 2017, and pays 21% now. What would the company have left for its owners as a corporation, and what does it have as a partnership? Leave out state tax, and the tax that the owners pay themselves.`,
      head: ['$ in millions', 'At 35%', 'At 21%'],
      rows: [
        { label: 'Tax of a corporation', cells: tax.map((x, i) => ask(x, 'usdm', { decimals: 1, traps: [trap(tax[1 - i], `That is at ${pct(RATES[1 - i])}.`)] })) }, { label: 'Left, as a corporation', cells: left.map((x, i) => ask(x, 'usdm', { decimals: 1, traps: [trap(tax[i], 'That is the tax. What is left?')] })), total: true },
        { label: 'Left, as a partnership', cells: left.map((x) => ask(profit, 'usdm', { traps: [trap(x, 'A partnership pays no corporate income tax.')] })), total: true },
        { label: 'The partnership has this much more', cells: more.map((x, i) => ask(x, 'pct', { decimals: 0, within: { abs: 0.01 }, traps: [trap(RATES[i], 'That is the tax rate. Compare with what the corporation has left.')] })) },
      ],
      hints: ['Only the corporation pays this tax. What does the partnership have left?', `At 35% a corporation would pay ${usd(tax[0])}, and at 21% ${usd(tax[1])}.`],
      solution: solution(`At 35% the partnership had ${pct(roundTo(more[0], 2))} more for its owners. At 21% it has ${pct(roundTo(more[1], 2))} more.`, [
        step('A corporation at the old rate.', `${usd(profit)} * (1 - 35%) = ${usd(left[0])}`), step('And at the new one.', `${usd(profit)} * (1 - 21%) = ${usd(left[1])}`), step(`The partnership has all ${usd(profit)} either way. The two percentages come out the same for a company of any size.`, `${usd(profit)} / ${usd(left[0])} - 1 = ${pct(roundTo(more[0], 2))}, ${usd(profit)} / ${usd(left[1])} - 1 = ${pct(roundTo(more[1], 2))}`),
      ], 'A partnership saves the corporate income tax, so it saves less when the rate is lower.', `An MLP is a partnership that trades like a stock, and it pays no corporate income tax. At the old rate that saved ${usd(tax[0])} a year here, and now it saves ${usd(tax[1])}. Somebody still pays: the owners are taxed on their share of the profit. The owners of a corporation are taxed as well, on their dividends. Many funds cannot own much of a partnership, so when the rate fell a lot of pipeline companies became corporations to reach more buyers.`),
      seconds: 100,
    };
  }),
];
