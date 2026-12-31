/** How producers pay for things and buy each other’s wells: the bank’s limit and what to do when it is cut, the price on closing day, what the land cost, who can carry debt, an investor who pays for wells, and whether a merger is worth its premium. */
import { closing, drillCo } from '~/finance/energy/assetdeal';
import { landPrice } from '~/finance/energy/metrics';
import { borrowingBase, cures, liquidity } from '~/finance/energy/rbl';
import { annuity } from '~/finance/tvm';
import { drill, fact, facts, many, pct, plain, roundTo, solution, step, sum, trap, type Drill } from '~/drills/kit';
import { addsUp, ask, blank, cardSteps, daily, deal, draw, mx, producer, usd, whole, type Card } from './_kit';

const lower = (s: string): string => s[0].toLowerCase() + s.slice(1);
/** "$40,000" */
const cash = (x: number): string => `${x < 0 ? '-' : ''}$${plain(Math.abs(x), 0)}`;
const usdm = (x: number): string => (x < 0 ? `-${usd(-x)}` : usd(x));
/** In millions, to the first decimal. */
const one = (x: number): string => usdm(roundTo(x, 1));

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July'];
/** What a bank counts of wells that are finished and wait, and of wells that nobody has drilled. */
const WAITING = 0.7, UNDRILLED = 0.35;

const CARRY: Card[] = [
  ['A pipeline that customers pay for full or empty, for fifteen more years', 'carry', 'The cash is promised, and the pipe needs little upkeep.'],
  ['Storage tanks that three large refiners rent for the next ten years', 'carry', 'Rent under long contracts pays the interest whatever oil does.'],
  ['A solar farm that has sold its power for twenty years at a fixed price', 'carry', 'The price is fixed, there is no fuel to buy, and lenders know the cash in advance.'],
  ['A utility that a state commission allows a set return', 'carry', 'Customers have to pay for its costs, and that includes the interest.'],
  ['Old wells that fade 6% a year, with most of the oil for the next five years sold ahead', 'carry', 'They need little new drilling, and the price is locked in while the debt is paid down.'],
  ['A shale producer with new wells, no hedges and a price that changes every day', 'light', 'The wells lose more than half in a year, and the cash moves with oil.'],
  ['A company that drills where nobody has ever found oil', 'light', 'It has no cash coming in, and most of its wells may find nothing.'],
  ['A company that rents out drilling rigs by the month', 'light', 'When oil falls, producers send the rigs back, and the rent stops.'],
  ['A gas plant that sells its power at whatever the price is that day', 'light', 'In a mild year it may hardly earn enough for the interest.'],
  ['A producer that has to spend two thirds of its EBITDAX to stay the same size', 'light', 'After new wells there is little left for lenders.'],
];

export const drills: Drill[] = [
  drill('energy.finance/base', 'What the bank will lend', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ spring: 50 * r.int(8, 40), lends: r.pick([0.5, 0.55, 0.6, 0.65]), falls: r.pick([0.2, 0.25, 0.3, 0.35]), drawn: 10 * r.int(15, 120) }), (v) => { const a = v.spring * v.lends, b = a * (1 - v.falls); return whole(a, b, v.spring * (1 - v.falls)) && v.drawn >= b + 20 && v.drawn <= a - 20; });
      const fall = v.spring * (1 - v.falls), base = (value: number): number => borrowingBase({ classes: [{ category: 'pdp', value }], advance: v.lends }).base, a = base(v.spring), b = base(fall), room = liquidity({ base: a, drawn: v.drawn }).room, gap = liquidity({ base: b, drawn: v.drawn }).short;
      return {
        kind: 'number', prompt: `In spring a bank values the wells of ${lower(producer(rng))} at ${usd(v.spring)}, with a cautious oil price of its own. It lends at most ${pct(v.lends)} of that. The company has borrowed ${usd(v.drawn)}. Then oil falls. In the fall the bank does the same sum again and gets ${usd(fall)} for the wells. What was the limit, and how much of it was left? What is the limit now, and how much does the company have to find?`,
        fields: [
          blank('spring', 'Borrowing base in spring', a, 'usdm', { traps: [trap(v.spring, `That is what the wells are worth. The bank lends only ${pct(v.lends)} of it.`)] }), blank('room', 'Left to borrow in spring', room, 'usdm', { traps: [trap(v.spring - v.drawn, 'Measure against the limit, and not against the value of the wells.')] }),
          blank('fall', 'Borrowing base in the fall', b, 'usdm', { traps: [trap(fall, `The bank lends only ${pct(v.lends)} of that.`)] }), blank('gap', 'It has to find', gap, 'usdm', { traps: [trap(a - b, `That is how far the limit fell. ${usd(room)} of the old limit was not used.`)] }),
        ],
        hints: ['The limit is a share of what the wells are worth to the bank. What the company owes does not change.', `In the fall the limit is ${pct(v.lends)} of ${usd(fall)}. The company still owes ${usd(v.drawn)}.`],
        solution: solution(`The limit goes from ${usd(a)} to ${usd(b)}. The company owes ${usd(gap)} more than that.`, [
          step('The limit in spring.', `${usd(v.spring)} * ${pct(v.lends)} = ${usd(a)}`), step('What was left of it.', `${usd(a)} - ${usd(v.drawn)} = ${usd(room)}`), step('The limit in the fall.', `${usd(fall)} * ${pct(v.lends)} = ${usd(b)}`), step('What it owes above that.', `${usd(v.drawn)} - ${usd(b)} = ${usd(gap)}`),
        ], 'A borrowing base is a credit limit that moves with the oil price. The bank sets it again about twice a year.', `The borrowing base is the most the bank will lend against the wells. In spring it was ${usd(a)}, so with ${usd(v.drawn)} drawn there was ${usd(room)} left. Then oil fell, and the bank got only ${usd(fall)} for the same wells. ${pct(v.lends)} of that is ${usd(b)}. So the company owes ${usd(gap)} too much, and it has to pay that back, pledge more wells or sell something. The limit shrinks just when money is hard to find.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => { const flow = 50 * r.int(10, 36), wait = 20 * r.int(3, 14), dig = 20 * r.int(6, 40); return { spring: [flow, wait, dig], fall: [roundTo(flow * r.pick([0.75, 0.8, 0.85]), 4), roundTo(wait * r.pick([0.7, 0.75]), 4), roundTo(dig * r.pick([0.4, 0.5, 0.6]), 4)], lends: r.pick([0.5, 0.6]), drawn: 10 * r.int(20, 120) }; }, (v) => { const counts = ([f, w, d]: number[]): number => f + WAITING * w + UNDRILLED * d, a = counts(v.spring) * v.lends, b = counts(v.fall) * v.lends; return whole(...v.fall, counts(v.spring), counts(v.fall), a * 2, b * 2) && (a - v.spring[0] * v.lends) / a <= 0.29 && (b - v.fall[0] * v.lends) / b <= 0.29 && v.spring[2] >= 0.35 * v.spring[0] && v.drawn <= a - 20 && Math.abs(v.drawn - b) >= 10 && v.drawn >= b - 60; });
    const run = (xs: number[]) => borrowingBase({ classes: [{ category: 'pdp', value: xs[0] }, { category: 'pdnp', value: xs[1], keep: WAITING }, { category: 'pud', value: xs[2], keep: UNDRILLED }], advance: v.lends }), a = run(v.spring), b = run(v.fall), left = [a.base - v.drawn, b.base - v.drawn], over = left[1] < 0, all = sum(v.spring), worst = 1 - v.fall[2] / v.spring[2];
    return {
      kind: 'grid', prompt: `A bank values the reserves of ${lower(producer(rng))} in spring, and again in the fall after oil has dropped. It counts wells that flow in full. Wells that are finished and wait count at ${pct(WAITING)}, and places not drilled yet at ${pct(UNDRILLED)}. It lends ${pct(v.lends)} of what counts. The company has drawn ${usd(v.drawn)}. What is the borrowing base each time, and how much of it is left? Write it as a negative number if the company owes too much.`,
      head: ['$ in millions', 'Spring', 'Fall'],
      rows: [
        ...['Wells that flow', 'Finished, and waiting', 'Not drilled yet'].map((label, i) => ({ label, cells: [{ given: v.spring[i], unit: 'usdm' as const }, { given: v.fall[i], unit: 'usdm' as const }] })),
        { label: 'What counts', cells: [ask(a.counted, 'usdm', { decimals: 1, traps: [trap(all, 'The bank counts less of what is not flowing.')] }), ask(b.counted, 'usdm', { decimals: 1, traps: [trap(sum(v.fall), 'The bank counts less of what is not flowing.')] })], total: true },
        { label: 'Borrowing base', cells: [ask(a.base, 'usdm', { decimals: 1, traps: [trap(all * v.lends, 'Take less of the wells that do not flow before you do this.')] }), ask(b.base, 'usdm', { decimals: 1, traps: [trap(sum(v.fall) * v.lends, 'Take less of the wells that do not flow before you do this.')] })] },
        { label: 'Drawn', cells: [{ given: v.drawn, unit: 'usdm' }, { given: v.drawn, unit: 'usdm' }] },
        { label: 'Left to borrow', cells: [ask(left[0], 'usdm', { decimals: 1 }), ask(left[1], 'usdm', { decimals: 1, traps: [trap(-left[1], over ? 'The company owes more than the limit, so this is below zero.' : 'The limit is still above what it owes.')] })] },
      ],
      hints: [`Take each line times what it counts for: all, ${pct(WAITING)}, and ${pct(UNDRILLED)}.`, `In spring, ${usd(a.counted)} counts, and the bank lends ${pct(v.lends)} of that. The same again for the fall.`],
      solution: solution(`${usd(a.base)} in spring and ${usd(b.base)} in the fall, with ${usd(v.drawn)} drawn. ${over ? `The company is ${usd(-left[1])} over.` : `Only ${usd(left[1])} is left.`}`, [
        step('What counts in spring.', `${usd(v.spring[0])} + ${pct(WAITING)} * ${usd(v.spring[1])} + ${pct(UNDRILLED)} * ${usd(v.spring[2])} = ${usd(a.counted)}`), step('The bank lends a part of that.', `${usd(a.counted)} * ${pct(v.lends)} = ${usd(a.base)}`),
        step('What counts in the fall.', `${usd(v.fall[0])} + ${pct(WAITING)} * ${usd(v.fall[1])} + ${pct(UNDRILLED)} * ${usd(v.fall[2])} = ${usd(b.counted)}`), step('And the limit.', `${usd(b.counted)} * ${pct(v.lends)} = ${usd(b.base)}`), step('Take off what is drawn.', `${usd(b.base)} - ${usd(v.drawn)} = ${usdm(left[1])}`),
      ], 'A bank lends on wells that flow. It counts much less of the places that nobody has drilled.', `In spring the reserves are worth ${usd(all)} to the bank, but only ${usd(a.counted)} counts, because it gives little credit for wells that do not flow yet. ${pct(v.lends)} of that is a limit of ${usd(a.base)}. After oil drops, the undrilled places lose ${pct(roundTo(worst, 2))} of their value and the flowing wells ${pct(roundTo(1 - v.fall[0] / v.spring[0], 2))}. The limit is ${usd(b.base)}, and with ${usd(v.drawn)} drawn the company ${over ? `owes ${usd(-left[1])} too much` : `has only ${usd(left[1])} left`}. So I would never count an unused bank line as cash.`),
      seconds: 120,
    };
  }),

  drill('energy.finance/cure', 'Over the limit', [2, 3], (rng, level) => {
    if (level === 2) {
      const v = draw(rng, (r) => ({ short: 30 * r.int(1, 10), lends: r.pick([0.5, 0.6]), cut: r.pick([0.4, 0.5, 0.6]) }), (v) => whole(v.short / v.lends, (v.short / (1 - v.cut)) * 2) && Math.abs(v.lends + v.cut - 1) > 0.05), c = cures({ short: v.short, advance: v.lends, cutPerDollar: v.cut }), get = (id: string): number => c.list.find((x) => x.id === id)!.amount, sell = get('sell'), pledge = get('pledge'), month = get('months'), still = v.short * v.cut;
      return {
        kind: 'number', prompt: `A bank has cut the borrowing base of ${lower(producer(rng))}, and now the company owes ${usd(v.short)} more than the limit. It can pay that back in six equal monthly parts. It can pledge flowing wells that the bank does not hold yet, and the bank lends ${pct(v.lends)} of what those are worth. Or it can sell some of the wells that back the loan. For every dollar of wells sold, the bank takes ${Math.round(v.cut * 100)} cents off the limit. What does each way take? And if it sold wells for only ${usd(v.short)}, how much would still be missing?`,
        fields: [
          blank('month', 'Paid back, each month', month, 'usdm'), blank('pledge', 'Wells to pledge', pledge, 'usdm', { traps: [trap(v.short, `The bank lends only ${pct(v.lends)} of what they are worth, so it takes more.`), trap(v.short * v.lends, 'Divide by that share. It takes more wells than the gap, and not fewer.')] }),
          blank('sell', 'Wells to sell', sell, 'usdm', { traps: [trap(v.short, 'The limit falls when the wells are gone, so it takes more than the gap.'), v.cut !== 0.5 && trap(v.short / v.cut, `Of each dollar, ${Math.round((1 - v.cut) * 100)} cents help. Divide by that.`)] }), blank('still', `Still missing after selling ${usd(v.short)}`, still, 'usdm', { traps: [trap(0, 'The bank lowers the limit when those wells are gone.'), v.cut !== 0.5 && trap(v.short * (1 - v.cut), 'That is how much the sale helps. What is left?')] }),
        ],
        hints: ['Ask for each way what one dollar of it does to the gap.', `A dollar of wells sold pays back a dollar and takes ${Math.round(v.cut * 100)} cents off the limit. So it closes ${Math.round((1 - v.cut) * 100)} cents of the gap.`],
        solution: solution(`${usd(month)} a month, or ${usd(pledge)} of wells to pledge, or ${usd(sell)} of wells to sell.`, [
          step('Six equal parts.', `${usd(v.short)} / 6 = ${usd(month)}`), step(`Wells to pledge. Each dollar of them adds ${Math.round(v.lends * 100)} cents to the limit.`, `${usd(v.short)} / ${pct(v.lends)} = ${usd(pledge)}`),
          step(`Wells to sell. Each dollar closes ${Math.round((1 - v.cut) * 100)} cents of the gap.`, `${usd(v.short)} / (1 - ${pct(v.cut)}) = ${usd(sell)}`), step(`If it sold only ${usd(v.short)}, the limit would fall by this much, and that is still missing.`, `${usd(v.short)} * ${pct(v.cut)} = ${usd(still)}`),
        ], 'Wells that back a loan are never sold for free. The bank lowers the limit as soon as they are gone.', `The gap is ${usd(v.short)}. Paying it back takes ${usd(month)} a month for six months, and that money would have drilled wells. Pledging takes ${usd(pledge)} of wells, because the bank lends only ${pct(v.lends)}. Selling takes ${usd(sell)}, since the limit falls by ${Math.round(v.cut * 100)} cents for each dollar sold. Every producer nearby has the same problem that month, so prices for wells are low. That is why I would ask for time first.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => ({ spring: 50 * r.int(12, 40), lends: 0.6, falls: r.pick([0.2, 0.25, 0.3]), drawn: 30 * r.int(8, 40), cut: 0.5 }), (v) => { const b = v.spring * v.lends * (1 - v.falls), gap = v.drawn - b; return whole(b / 6, gap / 6, gap / v.lends) && gap >= 30 && v.drawn <= v.spring * v.lends - 20; });
    const fall = v.spring * (1 - v.falls), base = fall * v.lends, gap = v.drawn - base, c = cures({ short: gap, advance: v.lends, cutPerDollar: v.cut }), get = (id: string): number => c.list.find((x) => x.id === id)!.amount;
    return {
      kind: 'recall', prompt: `Oil has dropped, and the bank of ${lower(producer(rng))} has valued its wells again. The company calls you: “We have ${usd(v.drawn)} drawn, and the bank says that our wells are worth ${usd(fall)} now. What does that mean, and what can we do?” The bank lends ${pct(v.lends)} of the value. When wells are sold, it takes 50 cents off the limit for each dollar. Answer out loud, in about a minute.`,
      points: [
        { id: 'what', text: 'Say what a borrowing base is: the most the bank will lend against the wells, set again about twice a year at its own price.', must: true }, { id: 'gap', text: `Work out the gap: the limit is ${usd(base)}, so the company owes ${usd(gap)} too much.`, must: true },
        { id: 'pay', text: `First way: pay it back in parts. Over six months that is ${usd(get('months'))} a month, and less drilling.`, must: true }, { id: 'pledge', text: `Second way: pledge more flowing wells. That takes ${usd(get('pledge'))} of them.` },
        { id: 'sell', text: `Third way: sell something. If it is wells that back the loan, it takes ${usd(get('sell'))}, because the limit falls with every sale.`, must: true }, { id: 'land', text: 'Name something that does not lower the limit much, such as land it will not drill for years, or new bonds or shares.' },
      ],
      talk: 60,
      follow: [
        { ask: 'Could the company just refuse to pay?', answer: 'Then it is in default, and the wells are the collateral. In practice the two talk. A bank does not want to run oil wells, so it usually accepts a plan: sell some land, drill less, hedge more.' },
        { ask: 'What should it have done before?', answer: 'Hedge more, because banks count hedges when they set the limit. And keep the line half empty, because it shrinks on the day you need it.' },
      ],
      hints: ['What the limit is, how far over they are, and three ways out with a number for each.', `${pct(v.lends)} of ${usd(fall)} is ${usd(base)}. Then ask what one dollar of each way does to the gap.`],
      solution: solution(`They are ${usd(gap)} over the limit. They can pay it back, pledge wells or sell something.`, [
        step('The new limit.', `${usd(fall)} * ${pct(v.lends)} = ${usd(base)}`), step('What the company owes above it.', `${usd(v.drawn)} - ${usd(base)} = ${usd(gap)}`), step('Paid back over six months.', `${usd(gap)} / 6 = ${usd(get('months'))}`),
        step('Wells to pledge.', `${usd(gap)} / ${pct(v.lends)} = ${usd(get('pledge'))}`), step('Wells to sell, when each sale takes half of itself off the limit.', `${usd(gap)} / (1 - ${pct(v.cut)}) = ${usd(get('sell'))}`),
      ], 'Say how large the gap is before you talk about ways to close it. And sell the things that do not back the loan first.', `The bank will lend you ${pct(v.lends)} of what the wells are worth at its own price. That is ${usd(base)} now, and you owe ${usd(v.drawn)}, so you have to find ${usd(gap)}. You can pay it back over six months, about ${usd(get('months'))} a month, and drill less. You can pledge ${usd(get('pledge'))} of other wells, if you have any. Or you sell. If you sell wells that back the loan, you need ${usd(get('sell'))}, because the limit falls too. So I would first try to sell land that you will not drill for years.`),
      seconds: 120,
    };
  }),

  drill('energy.finance/closing', 'The price on closing day', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ price: 50 * r.int(4, 24), monthly: r.int(3, 24), months: r.int(2, 6) }), (v) => v.monthly / v.price >= 0.012 && v.monthly / v.price <= 0.03), c = closing({ price: v.price, collected: Array(v.months).fill(v.monthly), deposit: v.price * 0.1 });
      return {
        kind: 'grid', prompt: `${producer(rng)} sells some of its wells for ${usd(v.price)}. The contract says that they belong to the buyer from January 1. But the papers take time, and the deal closes on ${MONTHS[v.months]} 1. Until then the seller runs the wells and collects ${usd(v.monthly)} a month after costs. The buyer paid a deposit of 10% when it signed. What does it pay on closing day? Write what comes off as a negative number.`,
        head: ['$ in millions', 'Closing'],
        rows: [
          { label: 'Price on January 1', cells: [{ given: v.price, unit: 'usdm' }] }, { label: 'Cash the wells brought in since', cells: [ask(-c.collected, 'usdm', { traps: [trap(c.collected, 'The seller has it, and it belongs to the buyer. So it comes off the price.'), trap(-v.monthly * (v.months + 1), `From January 1 to ${MONTHS[v.months]} 1 it is ${many(v.months, 'month')}.`)] })] },
          { label: 'Price at closing', cells: [ask(c.adjusted, 'usdm', { traps: [trap(v.price + c.collected, 'That cash belongs to the buyer, so the price goes down.')] })], total: true }, { label: 'Deposit already paid', cells: [ask(-v.price * 0.1, 'usdm', { traps: [trap(v.price * 0.1, 'The seller has this money already, so it comes off.')] })] },
          { label: 'To pay on closing day', cells: [ask(c.due, 'usdm', { traps: [trap(c.adjusted, 'The deposit counts toward the price.')] })], total: true },
        ],
        hints: ['Whose cash is it that the wells made since January 1?', `The seller kept ${usd(v.monthly)} for each of ${many(v.months, 'month')}. That belongs to the buyer.`],
        solution: solution(`${usd(c.due)} on the day, after a deposit of ${usd(v.price * 0.1)}.`, [
          step(`What the wells made in ${many(v.months, 'month')}.`, `${v.months} * ${usd(v.monthly)} = ${usd(c.collected)}`), step('It belongs to the buyer, so it comes off the price.', `${usd(v.price)} - ${usd(c.collected)} = ${usd(c.adjusted)}`), step('The deposit is paid already.', `${usd(c.adjusted)} - ${usd(v.price * 0.1)} = ${usd(c.due)}`),
        ], 'Oil and gas deals have an effective date. From that day the wells and their cash are the buyer’s, whenever the deal closes.', `The price is ${usd(v.price)} as of January 1. From that day the cash from the wells is the buyer’s, but the seller has collected ${usd(c.collected)} of it. So the price at closing is ${usd(c.adjusted)}. The buyer has already paid ${usd(v.price * 0.1)}, and hands over ${usd(c.due)}. It is no discount. The buyer gets the same wells with ${many(v.months, 'month')} less oil in them.`),
        seconds: 75,
      };
    }
    const v = draw(rng, (r) => { const first = r.int(6, 26); return { price: 50 * r.int(6, 30), made: [first, first - r.int(0, 2), first - r.int(2, 4)], spent: r.int(6, 24), lease: 10 * r.int(2, 9), owns: r.pick([0.5, 0.6, 0.75, 0.8]) }; }, (v) => v.made[2] <= v.made[1] && v.made[2] > 2 && v.made[0] / v.price >= 0.014 && v.made[0] / v.price <= 0.03 && whole(v.lease * (1 - v.owns), v.price * 0.1) && v.lease <= 0.2 * v.price);
    const title = roundTo(v.lease * (1 - v.owns), 4), c = closing({ price: v.price, collected: v.made, spent: v.spent, title, deposit: v.price * 0.1 });
    return {
      kind: 'number', prompt: `A buyer pays ${usd(v.price)} for wells of ${lower(producer(rng))}, as of January 1. The deal closes on April 1. The wells made ${usd(v.made[0])} in January, ${usd(v.made[1])} in February and ${usd(v.made[2])} in March, after costs, and the seller collected it. In February the seller also paid ${usd(v.spent)} for a new well that the buyer now owns. Then a lawyer finds that the seller owns only ${pct(v.owns)} of a lease that the price counted in full, at ${usd(v.lease)}. The buyer has paid a deposit of 10% of the price. What changes hands on April 1?`,
      fields: [
        blank('cash', 'Cash the wells made, January to March', c.collected, 'usdm'), blank('lease', 'Off for the lease', title, 'usdm', { traps: [v.owns !== 0.5 && trap(v.lease * v.owns, 'That is the part it does own. What is missing?'), trap(v.lease, `It owns ${pct(v.owns)} of the lease, so only the rest comes off.`)] }),
        blank('price', 'Price at closing', c.adjusted, 'usdm', { traps: [trap(v.price - c.collected - v.spent - title, 'The new well is the buyer’s now, so the buyer pays the seller back for it.'), trap(v.price - c.collected - title, 'The seller also paid for a well that the buyer now owns.'), trap(v.price - c.collected + v.spent, 'The seller does not own all of the lease. Take that off too.')] }),
        blank('due', 'To pay on April 1', c.due, 'usdm', { traps: [trap(c.adjusted, 'The deposit counts toward the price.')] }),
      ],
      hints: ['From January 1 everything is the buyer’s: the cash that comes in, and the bills.', `${usd(c.collected)} and ${usd(title)} come off the price. The ${usd(v.spent)} goes on.`],
      solution: solution(`The price at closing is ${usd(c.adjusted)}, and ${usd(c.due)} is still to pay.`, [
        step('What the seller collected for the buyer.', `${v.made.map(usd).join(' + ')} = ${usd(c.collected)}`), step('The part of the lease that it does not own.', `${usd(v.lease)} * (1 - ${pct(v.owns)}) = ${usd(title)}`),
        step('The price at closing. The new well goes on top.', `${usd(v.price)} - ${usd(c.collected)} + ${usd(v.spent)} - ${usd(title)} = ${usd(c.adjusted)}`), step('Less the deposit.', `${usd(c.adjusted)} - ${usd(v.price * 0.1)} = ${usd(c.due)}`),
      ], 'Settle everything from the effective date: cash that came in goes off the price, bills the seller paid go on, and what it does not own comes off.', `I start from ${usd(v.price)}. The wells have been the buyer’s since January 1, so the ${usd(c.collected)} they made comes off. The seller paid ${usd(v.spent)} for a new well, and the buyer pays that back. The seller owns only ${pct(v.owns)} of one lease, so ${usd(title)} comes off. That makes ${usd(c.adjusted)}, and after the deposit ${usd(c.due)} on the day. I would also ask how many old wells come with it, because the buyer has to plug them one day.`),
      seconds: 120,
    };
  }),

  drill('energy.finance/land', 'What did the land cost?', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ price: 50 * r.int(6, 50), makes: 1000 * r.int(3, 30), flowing: 5000 * r.int(5, 10), acres: 1000 * r.int(8, 50) }), (v) => { const left = v.price - (v.makes * v.flowing) / 1e6, each = (left * 1e6) / v.acres; return each >= 5000 && each <= 45_000 && whole(each / 500) && left / v.price >= 0.3 && left / v.price <= 0.75; }), l = landPrice({ price: v.price, production: v.makes, perFlowing: v.flowing, acres: v.acres });
      return {
        kind: 'number', prompt: `A buyer pays ${usd(v.price)} for ${plain(v.acres, 0)} net acres in ${producer(rng).split(' in ')[1]}. Wells on the land already make ${daily(v.makes, 'boe')}. Wells like that sell for ${cash(v.flowing)} for each flowing barrel, which means for each boe a day. How much of the price was for the land, and what is that for each acre?`,
        fields: [
          blank('wells', 'For the flowing wells', l.flowing, 'usdm'), blank('land', 'For the land', l.land, 'usdm', { traps: [Math.abs(l.land - l.flowing) > 0.5 && trap(l.flowing, 'That is for the wells. The rest is for the land.')] }),
          blank('acre', 'For each acre, in dollars', l.perAcre, 'usd', { traps: [trap(l.headline, 'That counts the flowing wells as land. Take them out first.')] }),
        ],
        hints: ['The buyer got two things: wells that flow today, and land to drill.', `The wells are worth ${plain(v.makes, 0)} times ${cash(v.flowing)}. Take that off the price before you count acres.`],
        solution: solution(`${cash(l.perAcre)} an acre, once the wells are out.`, [
          step('The flowing wells.', `${plain(v.makes, 0)} * ${cash(v.flowing)} = ${usd(l.flowing)}`), step('The rest is for the land.', `${usd(v.price)} - ${usd(l.flowing)} = ${usd(l.land)}`), step('Over the acres.', `${usd(l.land)} / ${plain(v.acres, 0)} = ${cash(l.perAcre)}`),
        ], 'Take the flowing wells out before you divide by acres. Otherwise a deal with a lot of production always looks expensive.', `The wells that already flow have a value of their own. ${plain(v.makes, 0)} boe a day at ${cash(v.flowing)} is ${usd(l.flowing)}. That leaves ${usd(l.land)} for the land, or ${cash(l.perAcre)} an acre. If you divide the whole price by the acres you get ${cash(roundTo(l.headline, 0))}, and that is too high. The weak spot is the ${cash(v.flowing)}, so I would show a range.`),
        seconds: 75,
      };
    }
    const v = draw(rng, (r) => ({ price: 50 * r.int(8, 50), makes: 1000 * r.int(4, 30), low: 5000 * r.int(5, 7), acres: 1000 * r.int(8, 50), wells: 20 * r.int(5, 25) }), (v) => { const at = [v.low, v.low + 20_000].map((x) => v.price - (v.makes * x) / 1e6); return at.every((left) => left > 0.2 * v.price && whole(left, (left * 1e6) / v.acres / 100, (left / v.wells) * 100)) && at[1] / v.price <= 0.6 && (at[0] * 1e6) / v.acres <= 45_000 && (at[1] * 1e6) / v.acres >= 4000 && at[0] / v.wells <= 5 && at[1] / v.wells >= 0.8 && v.acres / v.wells >= 60 && v.acres / v.wells <= 200; });
    const rates = [v.low, v.low + 20_000], l = rates.map((x) => landPrice({ price: v.price, production: v.makes, perFlowing: x, acres: v.acres, locations: v.wells }));
    return {
      kind: 'grid', prompt: `A buyer pays ${usd(v.price)} for ${plain(v.acres, 0)} net acres in ${producer(rng).split(' in ')[1]}. The land already makes ${daily(v.makes, 'boe')}, and has room for ${v.wells} more wells. Nobody agrees on what a flowing barrel is worth there. Some say ${cash(rates[0])}, and some ${cash(rates[1])}. What did the buyer pay for the land in each case? And for the right to drill each new well?`,
      head: ['A flowing barrel is worth', cash(rates[0]), cash(rates[1])],
      rows: [
        { label: 'Flowing wells, $ in millions', cells: l.map((x) => ask(x.flowing, 'usdm')) }, { label: 'Land, $ in millions', cells: l.map((x) => ask(x.land, 'usdm', { traps: [Math.abs(x.flowing - x.land) > 0.5 && trap(x.flowing, 'That is for the wells. The rest is for the land.')] })) },
        { label: 'For each acre, in dollars', cells: l.map((x) => ask(x.perAcre, 'usd', { decimals: 0, traps: [trap(x.headline, 'Take the flowing wells out first.')] })) }, { label: 'For each new well, $ in millions', cells: l.map((x) => ask(x.perLocation!, 'usdm', { decimals: 2, traps: [trap(v.price / v.wells, 'Take the flowing wells out first.')] })) },
      ],
      hints: ['Start with the wells that flow, once at each price. What is left was paid for the land.', `At ${cash(rates[0])} the flowing wells are worth ${usd(l[0].flowing)}, and at ${cash(rates[1])} they are worth ${usd(l[1].flowing)}.`],
      solution: solution(`${cash(l[0].perAcre)} an acre or ${cash(l[1].perAcre)}, and ${usd(roundTo(l[0].perLocation!, 2))} or ${usd(roundTo(l[1].perLocation!, 2))} for each new well.`, [
        step(`The flowing wells at ${cash(rates[0])}.`, `${plain(v.makes, 0)} * ${cash(rates[0])} = ${usd(l[0].flowing)}`), step('So for the land.', `${usd(v.price)} - ${usd(l[0].flowing)} = ${usd(l[0].land)}`), step('For each acre.', `${usd(l[0].land)} / ${plain(v.acres, 0)} = ${cash(l[0].perAcre)}`), step('For each new well.', `${usd(l[0].land)} / ${v.wells} = ${usd(roundTo(l[0].perLocation!, 2))}`),
        step(`The same at ${cash(rates[1])}. The wells are worth ${usd(l[1].flowing)}, and ${usd(l[1].land)} is for the land.`, `${usd(l[1].land)} / ${plain(v.acres, 0)} = ${cash(l[1].perAcre)}`), step('For each new well.', `${usd(l[1].land)} / ${v.wells} = ${usd(roundTo(l[1].perLocation!, 2))}`),
      ], 'A price for land rests on what you say the flowing wells are worth. Show both, and check it against the wells that fit.', `It depends on the flowing wells. At ${cash(rates[0])} a barrel a day they are worth ${usd(l[0].flowing)}, which leaves ${cash(l[0].perAcre)} an acre. At ${cash(rates[1])} it is only ${cash(l[1].perAcre)}. I trust the price for each new well more than the one for each acre, because it asks what the buyer will do with the land. It paid between ${usd(roundTo(l[1].perLocation!, 2))} and ${usd(roundTo(l[0].perLocation!, 2))} for each. So each well has to be worth more than that on top of what it costs to drill.`),
      seconds: 130,
    };
  }),

  drill('energy.finance/debt', 'Who can carry debt?', [1, 2], (rng, level) => {
    if (level === 1) {
      const cards = deal(rng, CARRY, { carry: 3, light: 3 });
      return {
        kind: 'sort', prompt: `A fund buys companies with borrowed money. It is looking at six of them in energy. In which ones could a lender count on the cash to pay for the debt?`,
        bins: [{ id: 'carry', label: 'Lenders can count on it' }, { id: 'light', label: 'They cannot' }], cards,
        hints: ['Two questions for each one. Is the cash promised? And how much of it has to be spent to stand still?', 'A long contract at a fixed price is worth more to a lender than a high margin.'],
        solution: solution('Steady cash that needs little spending can carry debt. Cash that moves with the price, or that has to pay for new wells, cannot.', cardSteps(cards), 'Lenders want cash that is promised and that does not have to be spent again on new wells.', 'I ask two things. Is the cash promised, by a contract, a regulator or a hedge? And how much of it has to go back into the ground? A pipeline or a solar farm with a long contract does well on both. A shale producer does badly on both. Its cash moves with oil, and its wells fade, so it keeps paying for new ones.'),
        seconds: 45,
      };
    }
    const v = draw(rng, (r) => ({ ebitda: 20 * r.int(5, 30), debt: r.pick([4.5, 5, 5.5]), rate: r.pick([0.08, 0.09, 0.1]), keep: [r.pick([0.1, 0.15, 0.2]), r.pick([0.5, 0.55, 0.6])], bad: [0.1, r.pick([0.3, 0.35, 0.4])] }), (v) => { const i = v.ebitda * v.debt * v.rate, left = v.keep.map((k) => v.ebitda * (1 - k) - i); return whole(i, ...v.keep.map((k) => v.ebitda * k), ...v.bad.map((b) => v.ebitda * b)) && left[0] >= 0.2 * v.ebitda && Math.abs(left[1]) >= 2; });
    const interest = v.ebitda * v.debt * v.rate, keeps = v.keep.map((k) => roundTo(v.ebitda * k, 4)), left = keeps.map((k) => roundTo(v.ebitda - interest - k, 4)), low = v.bad.map((b) => roundTo(v.ebitda * (1 - b), 4)), then = low.map((e, i) => roundTo(e - interest - keeps[i], 4)), fine = left[1] > 0;
    return {
      kind: 'grid', prompt: `A fund could buy one of two companies, each with ${usd(v.ebitda)} of EBITDA. It would put debt of ${mx(v.debt)} EBITDA on either one, at ${pct(v.rate)} interest. The first makes something that people need every year. The second is ${lower(producer(rng))}, and its wells fade. What is left to pay down debt in a normal year? And in a bad one, when EBITDA of the first falls ${pct(v.bad[0])} and of the second ${pct(v.bad[1])}, and the other lines stay the same? Leave out tax. Write what goes out, and any shortfall, as a negative number.`,
      head: ['$ in millions', 'Steady', 'Producer'],
      rows: [
        { label: 'EBITDA', cells: [{ given: v.ebitda, unit: 'usdm' }, { given: v.ebitda, unit: 'usdm' }] }, { label: 'Interest', cells: [ask(-interest, 'usdm', { traps: [trap(interest, 'This is cash that goes out. Write it as a negative number.')] }), ask(-interest, 'usdm', { traps: [trap(interest, 'This is cash that goes out. Write it as a negative number.')] })] },
        { label: 'To stay the same size', cells: [{ given: -keeps[0], unit: 'usdm' }, { given: -keeps[1], unit: 'usdm' }] },
        { label: 'Left in a normal year', cells: [ask(left[0], 'usdm', { traps: [trap(v.ebitda - interest, 'It has to spend on staying the same size too.')] }), ask(left[1], 'usdm', { traps: [trap(v.ebitda - interest, 'It has to pay for new wells too.'), trap(-left[1], fine ? 'It has more than it spends.' : 'It spends more than it has, so this is below zero.')] })], total: true },
        { label: 'Left in a bad year', cells: [ask(then[0], 'usdm', { traps: [trap(left[0] * (1 - v.bad[0]), 'The interest does not fall with EBITDA. Start again from the lower EBITDA.')] }), ask(then[1], 'usdm', { traps: [trap(left[1] * (1 - v.bad[1]), 'The interest does not fall with EBITDA. Start again from the lower EBITDA.'), trap(-then[1], 'It spends more than it has, so this is below zero.')] })], total: true },
      ],
      hints: ['Interest is the same for both. What differs is what each has to spend to stand still.', `The debt is ${usd(v.ebitda * v.debt)}, so the interest is ${usd(interest)}. In a bad year EBITDA is ${usd(low[0])} for the first and ${usd(low[1])} for the producer.`],
      solution: solution(`In a normal year ${usd(left[0])} against ${usdm(left[1])}. In a bad one ${usdm(then[0])} against ${usdm(then[1])}.`, [
        step('Interest, the same for both.', `${usd(v.ebitda)} * ${plain(v.debt, 1)} * ${pct(v.rate)} = ${usd(interest)}`), step('Left for the steady company.', `${usd(v.ebitda)} - ${usd(interest)} - ${usd(keeps[0])} = ${usdm(left[0])}`), step('Left for the producer.', `${usd(v.ebitda)} - ${usd(interest)} - ${usd(keeps[1])} = ${usdm(left[1])}`),
        step('The steady company in a bad year.', `${usd(low[0])} - ${usd(interest)} - ${usd(keeps[0])} = ${usdm(then[0])}`), step('The producer in a bad year.', `${usd(low[1])} - ${usd(interest)} - ${usd(keeps[1])} = ${usdm(then[1])}`),
      ], 'A buyout needs cash left over every year. A producer spends much of its cash on new wells, and the rest moves with the oil price.', `On EBITDA the two look the same, and so does the ${usd(interest)} of interest. But the steady company needs only ${usd(keeps[0])} to stay the same size, and the producer ${usd(keeps[1])} for new wells. So one has ${usd(left[0])} to pay down debt and the other ${fine ? `only ${usd(left[1])}` : `is ${usd(-left[1])} short`}. In a bad year the producer is ${usd(-then[1])} short. That is why private equity mostly uses its own money in oil. It backs a team and sells to a larger producer.`),
      seconds: 130,
    };
  }),

  drill('energy.finance/drillco', 'Somebody else pays for the wells', [2, 3], (rng, level) => {
    const v = draw(rng, (r) => ({ wells: 5 * r.int(2, 8), each: r.step(7, 11, 0.5), pays: r.pick([0.8, 0.85, 0.9]), before: r.pick([0.75, 0.8]), hurdle: r.pick([0.1, 0.12, 0.15]), first: 5 * r.int(6, 50), second: 5 * r.int(4, 36) }), (v) => { const cost = v.wells * v.each, mine = cost * (1 - v.pays), paid = cost - mine, a = paid * (1 + v.hurdle) - v.before * v.first, b = a * (1 + v.hurdle) - v.before * v.second; return whole(cost, mine * 2, v.before * v.first * 4, (mine / v.wells) * 1000) && v.first / cost >= 0.42 && v.first / cost <= 0.6 && v.second / v.first >= 0.5 && v.second / v.first <= 0.68 && b >= 0.12 * paid && ((b * (1 + v.hurdle)) / v.before) <= 0.95 * v.second; });
    const cost = v.wells * v.each, d = drillCo({ wells: v.wells, each: v.each, pays: v.pays, before: v.before, after: 0.1, hurdle: v.hurdle, cash: [v.first, v.second], perYear: 1 }), who = producer(rng), mine = d.companyPays, year = d.rows[0];
    if (level === 2) return {
      kind: 'number', prompt: `${who} has good places for ${v.wells} new wells at ${usd(v.each)} each, and not enough money to drill them all. An investor offers to pay ${pct(v.pays)} of the cost. In return it takes ${pct(v.before)} of the cash from those wells until it has earned ${pct(v.hurdle)} a year on its money. After that its share drops to 10%. This is called a DrillCo. In the first year the wells bring in ${usd(v.first)} after costs. Who pays what, and what does the company get?`,
      fields: [
        blank('investor', 'The investor pays', d.investorPays, 'usdm', { traps: [trap(cost, `That is for all of it. The investor pays ${pct(v.pays)}.`)] }), blank('company', 'The company pays', mine, 'usdm', { decimals: 1 }), blank('each', 'So a well costs the company, $ in millions', mine / v.wells, 'usdm', { decimals: 2, traps: [trap(v.each, 'That is the full cost. The investor pays most of it.')] }),
        blank('cash', 'Cash to the company in the first year', year.company, 'usdm', { decimals: 1, traps: [trap(year.investor, 'That is what the investor gets.'), trap(v.first * 0.9, 'Its share goes up to 90% only once the investor has earned its return.')] }), blank('back', 'That is, of what it paid', year.company / mine, 'pct', { decimals: 0, within: { abs: 0.006 } }),
      ],
      hints: ['Split the cost one way and the cash another way.', `All of the wells cost ${usd(cost)}. The company pays ${pct(1 - v.pays)} of that, and gets ${pct(1 - v.before)} of the cash for now.`],
      solution: solution(`The company gets ${v.wells} wells drilled for ${usd(mine)}, and ${usd(year.company)} of cash in the first year.`, [
        step('What the wells cost.', `${v.wells} * ${usd(v.each)} = ${usd(cost)}`), step('The investor’s part.', `${usd(cost)} * ${pct(v.pays)} = ${usd(d.investorPays)}`), step('The company’s part.', `${usd(cost)} - ${usd(d.investorPays)} = ${usd(mine)}`), step('For each well.', `${usd(mine)} / ${v.wells} = ${usd(roundTo(mine / v.wells, 3))}`),
        step('Its share of the first year’s cash.', `${usd(v.first)} * (1 - ${pct(v.before)}) = ${usd(year.company)}`), step('Over what it paid.', `${usd(year.company)} / ${usd(mine)} = ${pct(roundTo(year.company / mine, 2))}`),
      ], 'In a DrillCo an investor pays for most of the drilling and takes most of the early cash. The company keeps the land and most of what comes later.', `The wells cost ${usd(cost)}. The investor pays ${usd(d.investorPays)} and the company ${usd(mine)}, so each well costs the company ${usd(roundTo(mine / v.wells, 3))} and not ${usd(v.each)}. For that it gives up ${pct(v.before)} of the cash until the investor has earned ${pct(v.hurdle)} a year. In the first year it gets ${usd(year.company)}. The price is that a shale well makes most of its oil early, and most of the early cash goes to somebody else.`),
      seconds: 110,
    };
    const [a, b] = [d.rows[0].owed, d.rows[1].owed], needs = (b * (1 + v.hurdle)) / v.before, up = plain(1 + v.hurdle, 2);
    return {
      kind: 'number', prompt: `An investor has paid ${usd(d.investorPays)} for new wells of ${lower(who)}. It takes ${pct(v.before)} of their cash until it has earned ${pct(v.hurdle)} a year on its money. Then its share drops, and most of the wells go back to the company. They bring in ${usd(v.first)} in the first year and ${usd(v.second)} in the second. Say that the cash comes at the end of each year. How much is the investor still owed after each? And how much cash would the wells have to make in the third year to pay it off? You may need a calculator.`,
      fields: [
        blank('first', 'Owed after the first year', a, 'usdm', { decimals: 1, traps: [trap(d.investorPays - v.before * v.first, `Its money has to earn ${pct(v.hurdle)} first. Add that before you take off the cash.`), trap(d.investorPays * (1 + v.hurdle) - v.first, `It gets only ${pct(v.before)} of the cash.`)] }),
        blank('second', 'Owed after the second year', b, 'usdm', { decimals: 1, within: { abs: 0.15 }, traps: [trap(a - v.before * v.second, `What it was still owed earns ${pct(v.hurdle)} in the second year too.`)] }),
        blank('needs', 'Cash the wells need in the third year', needs, 'usdm', { decimals: 1, within: { abs: 0.2 }, traps: [trap(b * (1 + v.hurdle), `That is what the investor has to get. It takes only ${pct(v.before)} of the cash.`), trap(b / v.before, `What it is owed earns ${pct(v.hurdle)} for one more year.`)] }),
      ],
      hints: [`Treat it like a loan at ${pct(v.hurdle)}. Every year the balance grows, and then the investor’s share of the cash comes off.`, `After one year its ${usd(d.investorPays)} has grown to ${one(d.investorPays * (1 + v.hurdle))}, and it gets ${pct(v.before)} of ${usd(v.first)}.`],
      solution: solution(`${one(a)} after one year and ${one(b)} after two. The wells need ${one(needs)} in the third year.`, [
        step('The first year: the money earns its return, and the cash comes off.', `${usd(d.investorPays)} * ${up} - ${pct(v.before)} * ${usd(v.first)} = ${one(a)}`), step('The second year, the same way.', `${one(a)} * ${up} - ${pct(v.before)} * ${usd(v.second)} = ${one(b)}`),
        step(`By the end of the third year it is owed this, and it gets ${pct(v.before)} of the cash.`, `${one(b)} * ${up} / ${pct(v.before)} = ${one(needs)}`), step(`The wells made ${usd(v.second)} in the second year, and they fade. So look at the forecast before you count on ${one(needs)}.`),
      ], 'The investor’s return works like a loan that the wells pay back. The faster they pay, the sooner the company gets them back.', `I treat it like a loan at ${pct(v.hurdle)}. ${usd(d.investorPays)} grows for a year, then ${pct(v.before)} of ${usd(v.first)} comes off, and ${one(a)} is left. After the second year it is ${one(b)}. To be done in the third year, the investor needs ${one(b * (1 + v.hurdle))}, and at ${pct(v.before)} of the cash the wells have to bring in ${one(needs)}. If oil falls, it takes longer, and the company waits. So I would run it again at a lower oil price before anybody signs.`),
      seconds: 140,
    };
  }),

  drill('energy.finance/neighbor', 'Buying the neighbor', [3], (rng) => {
    const FACTOR = roundTo(annuity(1, 0.1, 10), 2);
    const v = draw(rng, (r) => ({ target: 100 * r.int(10, 60), premium: r.pick([0.1, 0.15, 0.2, 0.25]), saves: 5 * r.int(6, 40), trades: r.step(4, 6, 0.5), short: r.step(5.5, 8, 0.5), long: r.step(8.5, 13, 0.5), places: 50 * r.int(2, 10) }), (v) => { const well = 2 * v.short - v.long, a = v.saves * v.trades, b = (well * v.places) / 10, pays = v.target * v.premium, all = a + b * FACTOR; return well >= 1.5 && well <= 4 && well / (2 * v.short) <= 0.32 && whole(a, b * 2, pays) && v.saves / v.target <= 0.05 && pays >= 0.5 * a && Math.abs(all - pays) >= 0.08 * pays && all <= 1.8 * pays && all >= 0.55 * pays && a < pays * 1.05 && addsUp(1, all - pays, a, b * FACTOR, -pays); });
    const well = roundTo(2 * v.short - v.long, 4), office = v.saves * v.trades, yearly = (well * v.places) / 10, wells = yearly * FACTOR, pays = v.target * v.premium, extra = office + wells - pays, good = extra > 0;
    return {
      kind: 'number', prompt: `${producer(rng)} wants to buy its neighbor, whose shares are worth ${usd(v.target)}. It would pay ${pct(v.premium)} on top. One head office is enough for both, and that saves ${usd(v.saves)} a year. Companies like these trade at ${mx(v.trades)} EBITDAX. And wells could run on across the old fence. In ${v.places} places, two short wells at ${usd(v.short)} each become one long well at ${usd(v.long)} that gets the same oil. They would drill a tenth of those a year, for ten years. At 10%, a dollar a year for ten years is worth $${FACTOR.toFixed(2)} today. Are the savings worth the premium? Leave out tax, and write a shortfall as a negative number. You may need a calculator.`,
      fields: [
        blank('office', 'Head office savings, worth today', office, 'usdm', { traps: [trap(v.saves, `That is one year. The market would pay ${mx(v.trades)} for it.`)] }), blank('yearly', 'Saved on wells, each year', yearly, 'usdm', { decimals: 1, traps: [trap(well * v.places, 'That is over ten years.')] }),
        blank('wells', 'Those savings, worth today', wells, 'usdm', { decimals: 1, within: { abs: 0.6 }, traps: [trap(well * v.places, 'Some of that is ten years away. Use what a dollar a year is worth today.')] }),
        blank('extra', 'Both together, above the premium', extra, 'usdm', { decimals: 1, within: { abs: 0.6 }, traps: [trap(office + wells, `Take off the premium of ${usd(pays)}.`), trap(office - pays, 'The longer wells count too.'), trap(-extra, good ? 'The savings are worth more than the premium, so this is above zero.' : 'The premium is larger than the savings, so this is below zero.')] }),
      ],
      hints: ['Put a value today on each kind of saving. Then compare the two with the premium in dollars.', `One long well saves ${usd(well)}. In ${v.places / 10} places a year that is ${usd(yearly)}. The premium is ${usd(pays)}.`],
      solution: solution(good ? `Yes. The savings are worth ${one(office + wells)}, and the premium is ${usd(pays)}.` : `No. The savings are worth ${one(office + wells)}, and the premium is ${usd(pays)}.`, [
        step('The head office, at the multiple of the company.', `${usd(v.saves)} * ${plain(v.trades, 1)} = ${usd(office)}`), step('One long well in place of two short ones.', `2 * ${usd(v.short)} - ${usd(v.long)} = ${usd(well)}`), step('A tenth of the places each year.', `${v.places / 10} * ${usd(well)} = ${usd(yearly)}`),
        step('Ten years of that, today.', `${usd(yearly)} * ${FACTOR.toFixed(2)} = ${one(wells)}`), step('The premium.', `${usd(v.target)} * ${pct(v.premium)} = ${usd(pays)}`), step('What is above it.', `${usd(office)} + ${one(wells)} - ${usd(pays)} = ${one(extra)}`),
      ], 'Two oil producers sell the same thing at the same price. So all of the gain from a merger is in lower costs and better wells.', `There is no extra revenue here, because oil sells for the same whoever owns it. One head office fewer saves ${usd(v.saves)} a year, which is worth ${usd(office)} at ${mx(v.trades)}. Longer wells save ${usd(yearly)} a year for ten years, or ${one(wells)} today. Together that is ${one(office + wells)}, against a premium of ${usd(pays)}. ${good ? `So the buyer comes out ${one(extra)} ahead, if it really gets those savings. The ones on wells are the harder half to trust.` : `So the buyer pays ${one(-extra)} too much, unless it needs the neighbor’s land because its own is running out.`}`),
      seconds: 160,
    };
  }),
];
