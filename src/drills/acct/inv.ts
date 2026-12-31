/** Inventory: which goods were sold, what is left, and what that does to margin. */
import { list } from '~/core/fmt';
import { $, drill, fact, facts, n, pct, ps, solution, step, trap, x as times, type Block, type Drill } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, low, maker, named, whole, type Card } from './_kit';

export interface Lot { units: number; cost: number }
/** What the first so many units of these lots cost, in $ millions. Units are in millions. */
export const taken = (lots: Lot[], want: number): number => { let left = want, total = 0; for (const l of lots) { const k = Math.min(left, l.units); total += k * l.cost; left -= k; } return total; };
const units = (lots: Lot[]): number => lots.reduce((s, l) => s + l.units, 0), value = (lots: Lot[]): number => lots.reduce((s, l) => s + l.units * l.cost, 0);
/** "4m * $10 + 6m * $12", for the lots a sale of this size uses up. */
const used = (lots: Lot[], want: number): string => { let left = want; const out: string[] = []; for (const l of lots) { const k = Math.min(left, l.units); if (k > 0) out.push(`${n(k)}m * ${ps(l.cost)}`); left -= k; } return out.join(' + '); };
const lotTable = (lots: Lot[], names: string[]): Block => ({ type: 'table', head: ['Goods', 'Units', 'Cost each'], rows: lots.map((l, i) => [names[i], `${n(l.units)}m`, `${ps(l.cost)}`]) });

/** Which method gives the higher number. `rise` is for rising prices; falling prices turn every answer round except "same". */
const EFFECTS: { text: string; rise: 'fifo' | 'lifo' | 'same'; easy?: boolean; why: [rise: string, fall: string] }[] = [
  { text: 'Cost of goods sold', rise: 'lifo', easy: true, why: ['LIFO sells the newest goods first, and those cost the most.', 'FIFO sells the oldest goods first, and those cost the most.'] },
  { text: 'Gross profit', rise: 'fifo', easy: true, why: ['FIFO sells the old cheap goods first, so cost is lower and profit is higher.', 'LIFO sells the new cheap goods first, so cost is lower and profit is higher.'] },
  { text: 'Inventory on the balance sheet', rise: 'fifo', easy: true, why: ['FIFO leaves the newest goods on the shelf, and those cost the most.', 'LIFO leaves the oldest goods on the shelf, and those cost the most.'] },
  { text: 'Tax paid this year', rise: 'fifo', easy: true, why: ['More profit means more tax. That is why some US companies choose LIFO.', 'More profit means more tax, and here LIFO shows more profit.'] },
  { text: 'Cash at the end of the year', rise: 'lifo', easy: true, why: ['Everything about the goods is the same, and LIFO pays less tax.', 'Everything about the goods is the same, and FIFO pays less tax.'] },
  { text: 'Cash paid to suppliers', rise: 'same', easy: true, why: ['The method only decides which cost goes with which sale. The bills are what they are.', 'The method only decides which cost goes with which sale. The bills are what they are.'] },
  { text: 'Revenue', rise: 'same', easy: true, why: ['Customers pay the same price either way.', 'Customers pay the same price either way.'] },
  { text: 'EBITDA', rise: 'fifo', easy: true, why: ['Cost of goods sold sits above EBITDA, so a lower cost lifts it.', 'Cost of goods sold sits above EBITDA, so a lower cost lifts it, and here LIFO has the lower cost.'] },
  { text: 'Net working capital', rise: 'fifo', why: ['It includes inventory, and FIFO shows more of that.', 'It includes inventory, and LIFO shows more of that.'] },
  { text: 'How many times a year inventory turns over', rise: 'lifo', why: ['LIFO has a higher cost of goods sold and a smaller inventory, so the ratio is higher.', 'FIFO has a higher cost of goods sold and a smaller inventory, so the ratio is higher.'] },
  { text: 'Retained earnings', rise: 'fifo', why: ['More profit has built up.', 'LIFO shows more profit when prices fall, so more has built up.'] },
  { text: 'Units left in the warehouse', rise: 'same', easy: true, why: ['The method is only about cost. The same goods are on the shelf.', 'The method is only about cost. The same goods are on the shelf.'] },
];

interface Line { name: string; cost: number; price: number; finish: number }
const GOODS = ['Winter coats', 'Phone cases', 'Garden chairs', 'Space heaters', 'Running shoes', 'Air fryers', 'Desk lamps', 'Snow boots', 'Speakers', 'Patio umbrellas'];
const net = (l: Line) => l.price - l.finish, carry = (l: Line) => Math.min(l.cost, net(l));

export const drills: Drill[] = [
  drill('acct.inv/layers', 'FIFO, LIFO and average', [1, 2, 3], (rng, level) => {
    const name = maker(rng);
    if (level === 3) {
      const v = draw(rng, (r) => { const old = { units: r.int(2, 8), cost: r.int(4, 14) }, buy = { units: r.int(4, 12), cost: old.cost + r.int(3, 12) }, dip = r.int(1, Math.max(1, old.units - 1)); return { old, buy, dip, sold: buy.units + dip, price: buy.cost + r.int(4, 20) }; }, (v) => v.dip < v.old.units && v.buy.cost >= 1.3 * v.old.cost), cogs = v.buy.units * v.buy.cost + v.dip * v.old.cost, revenue = v.sold * v.price, normal = v.sold * v.buy.cost, extra = normal - cogs;
      return {
        kind: 'number', prompt: `${name} uses LIFO. For years it bought as much as it sold, so an old layer of cheap goods stayed on its books. This year it bought ${v.buy.units}m units and sold ${v.sold}m, at $${v.price} each. What is gross profit, and how much of it is only there because the old goods were used up?`,
        show: [lotTable([v.old, v.buy], ['Old layer', 'Bought this year'])],
        fields: [
          blank('gp', 'Gross profit', revenue - cogs, 'usdm', { decimals: 0, traps: [trap(revenue - normal, 'You used this year’s cost for every unit. It bought fewer than it sold, so the rest came from the old layer.'), trap(revenue - taken([v.old, v.buy], v.sold), 'That is FIFO, with the oldest goods sold first. LIFO starts with the newest.'), trap(cogs, 'That is cost of goods sold. Take it off revenue.')] }),
          blank('extra', 'Part that will not come back', extra, 'usdm', { decimals: 0, traps: [trap(v.dip * (v.price - v.old.cost), 'That is all the profit on those units. Compare with what they would cost to buy today.'), trap(v.dip * v.old.cost, 'That is what the old units cost. What counts is how much less that is than today’s cost.')] }),
        ],
        hints: ['LIFO uses this year’s goods first. How many units have to come from the old layer?', `${v.dip}m units come from the old layer, at $${v.old.cost} each. Today they cost $${v.buy.cost}.`],
        solution: solution(`Gross profit is ${$(revenue - cogs)}, and ${$(extra)} of it comes from using up old goods.`, [
          step('The newest goods go first, and the rest comes from the old layer.', `${v.buy.units}m * $${v.buy.cost} + ${v.dip}m * $${v.old.cost} = ${$(cogs)}`), step('Take that off revenue.', `${v.sold}m * $${v.price} - ${$(cogs)} = ${$(revenue - cogs)}`), step('The old units went out below today’s cost.', `${v.dip}m * ($${v.buy.cost} - $${v.old.cost}) = ${$(extra)}`),
        ], 'When a LIFO company sells more than it buys, old cheap costs come out and margin jumps. Each old unit can do that only once.', `Under LIFO the newest costs go out first. It sold ${v.dip}m more than it bought, so it dipped into an old layer that cost $${v.old.cost} against $${v.buy.cost} today. That adds ${$(extra)} to profit without the business getting any better, and it lasts only as long as the old goods do, so I would take it out of EBITDA before putting a multiple on it.`),
        seconds: 110,
      };
    }
    const three = level === 2, v = draw(rng, (r) => { const a = r.int(5, 30), b = a + r.int(1, 6), c = b + r.int(1, 6), lots: Lot[] = [{ units: r.int(2, 8), cost: a }, { units: r.int(2, 8), cost: b }, ...(three ? [{ units: r.int(2, 8), cost: c }] : [])], sold = r.pick([4, 5, 6, 8, 10, 12]), revenue = r.pick([100, 200, 250, 400, 500]); return { lots, sold, revenue, price: revenue / sold }; }, (v) => { const left = units(v.lots) - v.sold, low_ = taken(v.lots, v.sold), high = taken([...v.lots].reverse(), v.sold), avg = (value(v.lots) * v.sold) / units(v.lots); return left >= 2 && v.sold > v.lots[0].units && v.sold > v.lots[v.lots.length - 1].units && whole(v.price, avg) && high <= 0.9 * v.revenue && low_ >= 0.35 * v.revenue && high - low_ >= 4; });
    const all = value(v.lots), back = [...v.lots].reverse(), first = taken(v.lots, v.sold), last = taken(back, v.sold), avg = (all * v.sold) / units(v.lots), mid = all / units(v.lots), names = ['Left from last year', 'Bought in March', 'Bought in September'], margin = (c: number) => 1 - c / v.revenue;
    const row = (label: string, cost: number, other: number, what: string) => ({ label, cells: [
      ask(cost, 'usdm', { decimals: 0, traps: [trap(other, `That is the other way round. ${what}`), trap(all - cost, 'That is what is left. Cost of goods sold is for the units that were sold.'), trap(v.sold * v.lots[v.lots.length - 1].cost, 'You used the latest cost for every unit. It did not buy that many at that price.'), trap(v.sold * v.lots[0].cost, 'You used the first cost for every unit. There were not that many at that price.')] }),
      ask(all - cost, 'usdm', { decimals: 0, traps: [trap(cost, 'That is what was sold. Inventory is what is left.'), trap(all, 'That is all the goods. Take off the ones that were sold.')] }),
      ask(margin(cost), 'pct', { traps: [trap(cost / v.revenue, 'That is cost as a share of revenue. Margin is what is left.'), trap((v.revenue - cost) / cost, 'You divided by cost. Margin is a share of revenue.')] }),
    ] });
    return {
      kind: 'grid', prompt: `${name} sells ${v.sold}m units this year at $${v.price} each. Its suppliers keep raising their prices. Fill in what ${three ? 'each method gives' : 'FIFO and LIFO give'}.`, show: [lotTable(v.lots, names)],
      head: ['$ in millions', 'Cost of goods sold', 'Inventory left', 'Gross margin'],
      rows: [row('FIFO', first, last, 'FIFO sells the oldest goods first.'), row('LIFO', last, first, 'LIFO sells the newest goods first.'), ...(three ? [row('Average cost', avg, avg, '')] : [])],
      hints: [`All the goods cost ${$(all)}. That is split between what was sold and what is left.`, `Under FIFO, the ${v.sold}m units sold start with the ${v.lots[0].units}m that cost $${v.lots[0].cost}.`],
      solution: solution(`Cost is ${$(first)} under FIFO${three ? `, ${$(last)} under LIFO and ${$(avg)} at average cost` : ` and ${$(last)} under LIFO`}. Margins are ${three ? list([first, last, avg].map((c) => pct(margin(c)))) : `${pct(margin(first))} and ${pct(margin(last))}`}.`, [
        step('FIFO: the oldest goods go first.', `${used(v.lots, v.sold)} = ${$(first)}`), step('LIFO: the newest goods go first.', `${used(back, v.sold)} = ${$(last)}`),
        ...(three ? [step(`Average cost: ${$(all)} over ${units(v.lots)}m units is ${ps(mid)} each.`, `${v.sold}m * ${ps(mid)} = ${$(avg)}`)] : []), step('What was not sold is still in inventory. For FIFO:', `${$(all)} - ${$(first)} = ${$(all - first)}`), step(`Revenue is ${$(v.revenue)}. For FIFO:`, `1 - ${$(first)} / ${$(v.revenue)} = ${pct(margin(first))}`),
      ], 'When costs rise, FIFO shows a lower cost, a higher margin and more inventory. LIFO shows the opposite. Average cost falls in between.', `The goods cost ${$(all)} in all, and the method only decides how that splits between cost and inventory. With rising prices FIFO sends the cheap goods out first, so its margin is ${pct(margin(first))} against ${pct(margin(last))} under LIFO.`),
      seconds: three ? 170 : 120,
    };
  }),

  drill('acct.inv/which-method', 'Which one is higher?', [1, 2], (rng, level) => {
    const rise = level === 1 || rng.chance(0.4), flip = { fifo: 'lifo', lifo: 'fifo', same: 'same' } as const, at = (e: (typeof EFFECTS)[number]) => (rise ? e.rise : flip[e.rise]);
    const pool: Card[] = EFFECTS.filter((e) => level === 2 || e.easy).map((e) => [e.text, at(e), e.why[rise ? 0 : 1]]), cards = deal(rng, pool, level === 1 ? { [at(EFFECTS[1])]: 2, [at(EFFECTS[0])]: 2, same: 1 } : { [at(EFFECTS[1])]: 4, [at(EFFECTS[0])]: 2, same: 2 }), name = maker(rng);
    return {
      kind: 'sort', prompt: `${rise ? `What ${name} pays for its goods goes up all year.` : `What ${name} pays for its goods goes down all year, as with electronics.`} It buys at least as much as it sells, and uses the same method for its tax return. Which method gives the higher number?`,
      bins: [{ id: 'fifo', label: 'FIFO is higher' }, { id: 'lifo', label: 'LIFO is higher' }, { id: 'same', label: 'The same' }], cards,
      hints: ['Which method sends the cheap goods out first?', `When prices ${rise ? 'rise, the old goods are the cheap ones, and FIFO sells those first' : 'fall, the new goods are the cheap ones, and LIFO sells those first'}.`],
      solution: solution(`When prices ${rise ? 'rise, FIFO' : 'fall, LIFO'} shows the lower cost and the higher profit, and pays more tax.`, cardSteps(cards), 'Find who sends the cheap goods out first. That method shows more profit and more inventory, and pays more tax.', `${rise ? 'With rising prices FIFO sells the old cheap goods first' : 'With falling prices LIFO sells the new cheap goods first'}, so it shows a lower cost, more profit and more inventory. It also pays more tax, so the other method ends up with more cash.`),
      seconds: level === 1 ? 50 : 80,
    };
  }),

  drill('acct.inv/reserve', 'From LIFO to FIFO', [2, 3], (rng, level) => {
    if (level === 2) {
      const name = maker(rng), v = draw(rng, (r) => ({ inv0: r.step(60, 200, 5), move: r.step(-10, 25, 5), start: r.step(12, 60, 2), up: r.pick([-8, -6, -4, 4, 6, 8, 10, 12, 14, 16]), cogs: r.step(300, 900, 10) }), (v) => (v.start + v.up) % 4 === 0 && v.start + v.up >= 8), end = v.start + v.up, inv1 = v.inv0 + v.move, cogs = v.cogs - v.up, tax = end * 0.25;
      return {
        kind: 'number', prompt: `${name} uses LIFO. The notes to its accounts say how much higher inventory would be under FIFO. They call that the LIFO reserve. What would FIFO show? The tax rate is 25%.`,
        show: [{ type: 'table', title: name, head: ['$ in millions', 'Last year', 'This year'], rows: [['Inventory, on LIFO', v.inv0, inv1], ['LIFO reserve', v.start, end], ['Cost of goods sold, on LIFO', '', v.cogs]], decimals: 0 }],
        fields: [
          blank('inv', 'Inventory on FIFO, this year', inv1 + end, 'usdm', { decimals: 0, traps: [trap(inv1 - end, 'The reserve is how much higher FIFO would be, so add it.'), trap(inv1 + v.up, 'That adds only the change. The balance sheet needs the whole reserve.')] }),
          blank('cogs', 'Cost of goods sold on FIFO', cogs, 'usdm', { decimals: 0, traps: [trap(v.cogs + v.up, 'The change went the wrong way. When the reserve grows, LIFO charged more than FIFO would have.'), trap(v.cogs - end, 'That takes off the whole reserve, which has built up since the company started to use LIFO. Only this year’s change belongs in this year’s cost.')] }),
          blank('tax', 'Tax put off so far by using LIFO', tax, 'usdm', { traps: [trap(v.up * 0.25, 'That is this year’s part. The reserve has built up over all the years.'), trap(end, 'That is the profit it has not shown yet. The tax is 25% of it.')] }),
        ],
        hints: ['A balance needs the whole reserve. One year’s cost needs only the change in it.', `The reserve went from ${$(v.start)} to ${$(end)}.`],
        solution: solution(`FIFO would show inventory of ${$(inv1 + end)} and cost of goods sold of ${$(cogs)}. LIFO has put off ${$(tax)} of tax.`, [step('Add the reserve to inventory.', `${$(inv1)} + ${$(end)} = ${$(inv1 + end)}`), step(`The reserve ${v.up > 0 ? 'grew, so LIFO charged more than FIFO this year' : 'shrank, so LIFO charged less than FIFO this year'}.`, `${$(v.cogs)} ${v.up > 0 ? '-' : '+'} ${$(Math.abs(v.up))} = ${$(cogs)}`), step('The reserve is all the profit LIFO has not shown yet. Tax on that has not been paid.', `${$(end)} * 25% = ${$(tax)}`)], 'Inventory on FIFO is LIFO inventory plus the reserve. Cost on FIFO is LIFO cost less the rise in the reserve.', `I add the reserve of ${n(end)} to inventory. For cost I only use this year’s change, a ${v.up > 0 ? 'rise' : 'fall'} of ${n(Math.abs(v.up))}, so FIFO cost is ${n(cogs)}. And the reserve times the tax rate, ${$(tax)}, is tax the company has kept in the business so far.`),
        seconds: 90,
      };
    }
    const [a, b] = [named(rng, 'Hardware'), 'its rival'], v = draw(rng, (r) => { const revenue = r.step(400, 1000, 50), margin = r.pick([0.08, 0.1, 0.12, 0.14, 0.15]), up = r.step(6, 24, 2), start = r.step(20, 80, 5), fifo = revenue * margin, multiple = r.step(7, 11, 0.5), rival = r.step(400, 1000, 50), rivalMargin = r.pick([0.08, 0.1, 0.11, 0.12, 0.13, 0.15]), rivalMultiple = r.step(7, 12, 0.5); return { revenue, margin, up, start, fifo, lifo: fifo - up, ev: fifo * multiple, multiple, rival, rivalMargin, rivalEbitda: rival * rivalMargin, rivalMultiple, rivalEv: rival * rivalMargin * rivalMultiple, cogs: 0 }; }, (v) => whole(v.fifo, v.ev, v.rivalEbitda, v.rivalEv) && v.up <= 0.3 * v.fifo && v.up >= 0.08 * v.fifo && v.rivalMultiple > v.multiple && v.rivalMultiple < v.ev / v.lifo - 0.1);
    const cogs = v.revenue * 0.7, other = v.revenue - cogs - v.lifo, cogsB = v.rival * 0.7, otherB = v.rival - cogsB - v.rivalEbitda, seen = v.ev / v.lifo;
    return {
      kind: 'number', prompt: `${a} uses LIFO, and ${b} uses FIFO. Both are for sale. On reported numbers ${a} costs ${times(seen)} EBITDA and ${b} ${times(v.rivalMultiple)}. Put ${a} on FIFO and look again.`,
      show: [{ type: 'table', head: ['$ in millions', a, 'Its rival'], rows: [['Revenue', v.revenue, v.rival], ['Cost of goods sold', cogs, cogsB], ['Other costs, before D&A', other, otherB], ['LIFO reserve, last year', v.start, 'none'], ['LIFO reserve, this year', v.start + v.up, 'none'], ['Enterprise value', v.ev, v.rivalEv]], decimals: 0 }],
      fields: [
        blank('ebitda', 'EBITDA on FIFO', v.fifo, 'usdm', { decimals: 0, traps: [trap(v.lifo, 'That is on LIFO. Its cost includes the rise in the reserve.'), trap(v.lifo - v.up, 'The change went the wrong way. When the reserve grows, LIFO charged more, so FIFO profit is higher.'), trap(v.lifo + v.start + v.up, 'That adds the whole reserve. Only this year’s change belongs in this year’s profit.')] }),
        blank('margin', 'EBITDA margin on FIFO', v.margin, 'pct', { traps: [trap(v.lifo / v.revenue, 'That is the margin on LIFO.')] }),
        blank('multiple', 'Enterprise value over EBITDA, on FIFO', v.multiple, 'x', { traps: [trap(seen, 'That is the multiple on LIFO numbers.')] }),
      ],
      hints: ['How much did the reserve grow this year? That is how much more LIFO charged.', `EBITDA as reported is ${$(v.lifo)}, and the reserve grew by ${$(v.up)}.`],
      solution: solution(`On FIFO, EBITDA is ${$(v.fifo)}, the margin ${pct(v.margin)} and the multiple ${times(v.multiple)}. On the same basis it is cheaper than ${b}.`, [step('EBITDA as reported.', `${$(v.revenue)} - ${$(cogs)} - ${$(other)} = ${$(v.lifo)}`), step('Add the rise in the reserve.', `${$(v.lifo)} + ${$(v.up)} = ${$(v.fifo)}`), step('Margin.', `${$(v.fifo)} / ${$(v.revenue)} = ${pct(v.margin)}`), step('Multiple.', `${$(v.ev)} / ${$(v.fifo)} = ${times(v.multiple)}`)], 'Put both companies on the same inventory method before you compare margins or multiples.', `Part of the gap is accounting. LIFO charged ${n(v.up)} more this year than FIFO would have. Adding that back takes EBITDA from ${n(v.lifo)} to ${n(v.fifo)} and the multiple from ${times(seen)} to ${times(v.multiple)}. Against ${times(v.rivalMultiple)} for the rival, it is the cheaper one.`),
      seconds: 130,
    };
  }),

  drill('acct.inv/cogs-roll', 'Goods in, goods out', [1, 2], (rng, level) => {
    const name = maker(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ open: r.int(20, 120), bought: r.step(100, 500, 5), close: r.int(20, 120) }), (v) => Math.abs(v.open - v.close) >= 4 && Math.abs(v.open - v.close) <= 40), cost = v.open + v.bought - v.close, find = rng.pick(['cost', 'bought', 'close'] as const), up = v.close > v.open, answer = { cost, bought: v.bought, close: v.close }[find];
      return {
        kind: 'number', prompt: `${name} started the year with ${$(v.open)} of goods. ${{ cost: `It bought ${$(v.bought)} more, and ${$(v.close)} was left at the end. What is cost of goods sold?`, bought: `Cost of goods sold was ${$(cost)}, and ${$(v.close)} was left at the end. How much did it buy?`, close: `It bought ${$(v.bought)} more, and cost of goods sold was ${$(cost)}. What was left at the end?` }[find]}`,
        fields: [blank('x', { cost: 'Cost of goods sold', bought: 'Goods bought', close: 'Inventory at year end' }[find], answer, 'usdm', { decimals: 0, traps: find === 'cost' ? [trap(v.bought, 'That is what it bought. Inventory changed too.'), trap(v.bought + v.close - v.open, 'The change went the wrong way. If more is left at the end, less was sold.'), trap(v.open + v.bought, 'Take off what was left at the end.')] : find === 'bought' ? [trap(cost, 'That is what it sold. Inventory changed too.'), trap(cost - v.close + v.open, 'The change went the wrong way. If more is left at the end, it bought more than it sold.')] : [trap(v.open + cost - v.bought, 'Buying adds to inventory and selling takes it away.'), trap(v.bought - cost, 'That is the change. Add what was there at the start.')] })],
        hints: ['Goods come in when it buys and go out when it sells.', 'What it started with, plus what it bought, less cost of goods sold, is what is left.'],
        solution: solution(`${$(answer)}.`, [step('Goods in, goods out.', 'start + bought - sold = end'), find === 'cost' ? step('Solve for what was sold.', `${$(v.open)} + ${$(v.bought)} - ${$(v.close)} = ${$(cost)}`) : find === 'bought' ? step('Solve for what it bought.', `${$(cost)} + ${$(v.close)} - ${$(v.open)} = ${$(v.bought)}`) : step('Put in the numbers.', `${$(v.open)} + ${$(v.bought)} - ${$(cost)} = ${$(v.close)}`)], 'Start, plus what was bought, less what was sold, is the end.', `Inventory went ${up ? 'up' : 'down'} by ${n(Math.abs(v.close - v.open))}, so it bought ${n(Math.abs(v.close - v.open))} ${up ? 'more' : 'less'} than it sold. ${{ cost: `Cost of goods sold is ${n(cost)}.`, bought: `It bought ${n(v.bought)}.`, close: `That leaves ${n(v.close)}.` }[find]}`),
        seconds: 45,
      };
    }
    const fire = rng.chance(0.5), v = draw(rng, (r) => ({ open: r.step(20, 90, 5), bought: r.step(80, 300, 5), sales: r.step(100, 500, 10), margin: r.pick([0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5]), count: r.int(5, 90) }), (v) => { const left = v.open + v.bought - v.sales * (1 - v.margin); return whole(left) && left >= 15 && left <= 90 && (fire || (v.count < left && v.count >= 0.85 * left)); }), cost = v.sales * (1 - v.margin), left = v.open + v.bought - cost;
    const told = `${name} started the quarter with ${$(v.open)} of goods and bought ${$(v.bought)} more. It has sold ${$(v.sales)} since then, and it always makes a gross margin of ${pct(v.margin)}.`;
    return {
      kind: 'number', prompt: fire ? `${told} Last night the warehouse burned down with everything in it. What were the goods worth, at cost?` : `${told} When staff count the shelves, they find ${$(v.count)}. How much is missing?`,
      fields: [
        blank('left', 'Goods that should be there, at cost', left, 'usdm', { decimals: 0, traps: [trap(v.open + v.bought - v.sales, 'You took off sales at the selling price. Goods leave the warehouse at cost.'), trap(v.open + v.bought - v.sales * v.margin, 'You took off the gross profit. Cost is the other part of sales.'), trap(v.open + v.bought, 'Take off what has been sold.')] }),
        ...(fire ? [] : [blank('gone', 'Missing', left - v.count, 'usdm', { decimals: 0, traps: [trap(v.open + v.bought - v.count, 'Most of that was sold. Take off cost of goods sold first.')] })]),
      ],
      hints: ['Sales are at the selling price and goods are at cost. What did the goods it sold cost?', `At a ${pct(v.margin)} margin, ${pct(1 - v.margin)} of sales is cost, so ${$(cost)}.`],
      solution: solution(fire ? `${$(left)}.` : `${$(left)} should be there, so ${$(left - v.count)} is missing.`, [step('Turn sales into cost.', `${$(v.sales)} * ${pct(1 - v.margin)} = ${$(cost)}`), step('What should be left.', `${$(v.open)} + ${$(v.bought)} - ${$(cost)} = ${$(left)}`), ...(fire ? [] : [step('Compare with the count.', `${$(left)} - ${$(v.count)} = ${$(left - v.count)}`)])], 'One less the gross margin is the share of sales that is cost. Use that to find what left the warehouse.', `Sales of ${n(v.sales)} at a ${pct(v.margin)} margin used up ${n(cost)} of goods. It had ${n(v.open + v.bought)} in all, so ${n(left)} should be there. ${fire ? 'That is the number for the insurance claim, at cost.' : `The count says ${n(v.count)}, so ${n(left - v.count)} was stolen, broken or never arrived. It becomes a cost this quarter.`}`),
      seconds: 75,
    };
  }),

  drill('acct.inv/write-down', 'Worth less than it cost', [2, 3], (rng, level) => {
    if (level === 2) {
      const lines = draw(rng, (r) => r.some(GOODS, 4).map((name): Line => { const cost = r.int(10, 60), finish = r.int(1, 6), gap = r.pick([-1, -1, 1]) * r.int(3, 14); return { name, cost, finish, price: cost + finish + gap }; }), (ls) => ls.filter((l) => net(l) < l.cost).length === 2 && ls.every((l) => net(l) >= 0.5 * l.cost && l.price !== l.cost) && ls.some((l) => net(l) < l.cost && l.price > l.cost)), down = lines.map((l) => l.cost - carry(l)), total = down.reduce((s, x) => s + x, 0), netted = lines.reduce((s, l) => s + l.cost - net(l), 0), name = named(rng, 'Stores');
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} uses FIFO. It is year end, and some goods have to be cleared. What value goes on the balance sheet for each line, and what is the write-down?`,
        show: [{ type: 'table', head: ['$ in millions', 'What it cost', 'What it will sell for', 'Cost to finish and sell it'], rows: lines.map((l) => [l.name, l.cost, l.price, l.finish]), decimals: 0 }], head: ['$ in millions', 'On the balance sheet', 'Write-down'],
        rows: [
          ...lines.map((l, i) => ({ label: l.name, cells: [ask(carry(l), 'usdm', { decimals: 0, traps: [net(l) > l.cost && trap(net(l), 'It is worth more than it cost, and you cannot write it up. It stays at cost.'), net(l) < l.cost && trap(l.cost, 'After the cost of selling it, it brings in less than it cost. Write it down.'), trap(l.price, 'Take off what it costs to finish and sell the goods.')] }), ask(down[i], 'usdm', { decimals: 0, traps: [net(l) < l.cost && l.price < l.cost && trap(l.cost - l.price, 'You left out what it costs to finish and sell the goods.'), net(l) > l.cost && trap(l.cost - net(l), 'You cannot write goods up. The gain counts when they are sold.'), l.price > l.cost && net(l) < l.cost && trap(0, 'The price is above cost, but selling the goods costs money too. That takes it below.')] })] })),
          { label: 'Total', cells: [ask(lines.reduce((s, l) => s + carry(l), 0), 'usdm', { decimals: 0 }), ask(total, 'usdm', { decimals: 0, traps: [trap(netted, 'You let good lines make up for bad ones. Look at each line by itself.')] })], total: true },
        ],
        hints: ['For each line, compare what it cost with what it will bring in after selling costs. Use the lower one.', `${lines[0].name} will bring in ${$(lines[0].price)} less ${$(lines[0].finish)}, which is ${$(net(lines[0]))}.`],
        solution: solution(`The write-down is ${$(total)}, on ${list(lines.filter((l) => net(l) < l.cost).map((l) => low(l.name)))}.`, lines.map((l) => (net(l) < l.cost ? step(`${l.name} will bring in ${$(net(l))} and cost ${$(l.cost)}. Write it down.`, `${$(l.cost)} - ${$(net(l))} = ${$(l.cost - net(l))}`) : step(`${l.name} will bring in ${$(net(l))} and cost ${$(l.cost)}. It stays at cost.`))), 'Inventory sits at cost, or at what it will bring in after selling costs if that is lower. It never goes above cost.', `I go line by line. Each one is carried at the lower of cost and what it will bring in after selling costs. That gives a write-down of ${$(total)}, which goes through cost of goods sold. The lines worth more than cost stay at cost, so they do not make up for it.`),
        seconds: 130,
      };
    }
    const what = rng.pick(['last year’s phones', 'winter coats', 'old game consoles', 'bikes', 'garden chairs']), name = named(rng, 'Stores'), v = draw(rng, (r) => { const cost = r.step(30, 100, 5), down = r.step(5, 40, 5), sold = r.step(20, 120, 5); return { cost, down, sold }; }, (v) => v.down < 0.6 * v.cost && v.sold > v.cost - v.down && v.sold <= 1.15 * v.cost && v.sold - v.cost !== 0), book = v.cost - v.down, profit = v.sold - book;
    return {
      kind: 'number', prompt: `${name} has ${what} that cost ${$(v.cost)}. This year it writes them down by ${$(v.down)}. Next year it sells them all for ${$(v.sold)}. What gross profit do they show next year? And over the two years together?`,
      fields: [
        blank('next', 'Gross profit next year', profit, 'usdm', { decimals: 0, traps: [trap(v.sold - v.cost, 'You used what they cost at first. After the write-down they are on the books for less.'), trap(v.sold, 'Take off what they are on the books for.'), trap(v.sold - v.cost - v.down, 'The write-down was charged this year already. Next year’s cost is lower because of it.')] }),
        blank('both', 'Gross profit over both years', v.sold - v.cost, 'usdm', { decimals: 0, traps: [trap(profit, 'You left out the write-down this year.'), trap(profit + v.down, 'The write-down is a cost, so it comes off.')] }),
      ],
      hints: ['What are the goods on the books for after the write-down?', `They are on the books for ${$(book)}. That is their cost when they sell.`],
      solution: solution(`Gross profit is ${$(profit)} next year and ${$(v.sold - v.cost)} over both.`, [step('After the write-down:', `${$(v.cost)} - ${$(v.down)} = ${$(book)}`), step('That is the cost when they sell next year.', `${$(v.sold)} - ${$(book)} = ${$(profit)}`), step('This year takes the write-down.', `${$(profit)} - ${$(v.down)} = ${$(v.sold - v.cost)}`)], 'A write-down moves profit from this year to next year. The total over both years is the same with or without it.', `They sit at ${n(book)} after the write-down, so selling for ${n(v.sold)} shows ${n(profit)} of gross profit next year. Over the two years it is still ${n(v.sold - v.cost)}. That is why I would check for a big write-down the year before when a margin suddenly improves.`),
      seconds: 70,
    };
  }),

  drill('acct.inv/overproduce', 'Making more than it sells', [3], (rng) => {
    const name = named(rng, rng.pick(['Tile', 'Glass', 'Steel', 'Paper', 'Furniture', 'Brick'])), v = draw(rng, (r) => { const sold = r.int(4, 12), more = r.int(1, 6), rate = r.int(3, 15); return { sold, more, made: sold + more, fixed: rate * (sold + more), rate, material: r.int(3, 20) }; }, (v) => v.more <= 0.6 * v.sold && whole(v.fixed / v.sold) && v.fixed >= 20 && v.fixed <= 200), before = v.fixed / v.sold, parked = v.more * v.rate, cash = v.more * v.material;
    return {
      kind: 'number', prompt: `${name} sells ${v.sold}m units a year. Its factory costs ${$(v.fixed)} a year to run, however much it makes, and materials cost $${v.material} a unit. Last year it made what it sold. This year it sold ${v.sold}m again, at the same price, and made ${v.made}m. What happens to profit and to cash, before tax?`,
      show: [facts([fact('Made last year', `${v.sold}m units`), fact('Made this year', `${v.made}m units`), fact('Sold each year', `${v.sold}m units`), fact('Inventory before this year', 'none')])],
      fields: [
        blank('profit', 'Change in operating profit', parked, 'usdm', { decimals: 0, traps: [trap(0, 'Sales are the same, but each unit now carries less of the factory’s cost. The rest is on the shelf.'), trap(-parked, `The size is right. Some of the factory’s cost moves to the balance sheet, so profit goes up.`), trap(-cash, 'That is what happens to cash. Materials for unsold units go into inventory, and so does their share of the factory.')] }),
        blank('cash', 'Change in cash flow', -cash, 'usdm', { decimals: 0, traps: [trap(cash, 'It bought more materials, so cash goes down.'), trap(parked, 'Profit goes up by that much, but no customer paid it. Look at what the company spent.'), trap(-(cash + parked), 'The factory costs the same as last year, so only the extra materials use cash.')] }),
      ],
      hints: ['The cost of running the factory is spread over every unit made. The units that are not sold keep their share on the balance sheet.', `Last year each unit carried ${ps(before)} of factory cost. This year it is $${v.rate}.`],
      solution: solution(`Profit goes up by ${$(parked)}, and cash goes down by ${$(cash)}.`, [step('Factory cost for each unit made this year.', `${$(v.fixed)} / ${v.made}m = $${v.rate}`), step(`The ${v.more}m unsold units keep their share on the balance sheet, so it is not a cost this year.`, `${v.more}m * $${v.rate} = ${$(parked)}`), step('Cash only changes by the extra materials.', `${v.more}m * $${v.material} = ${$(cash)}`)], 'Making more than you sell moves factory costs into inventory. Profit goes up and cash goes down.', `Sales are the same, but the factory’s ${$(v.fixed)} is now spread over ${v.made}m units instead of ${v.sold}m. The ${v.more}m in the warehouse carry ${$(parked)} of it, so profit is up by that much and nobody has paid for it. Cash is down ${$(cash)} for materials. When inventory grows faster than sales, I ask about this.`),
      seconds: 110,
    };
  }),
];
