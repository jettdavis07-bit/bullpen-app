/** Sensitivities: which way a change moves the value, how to read the table, which change matters most, and why once is so different from every year. */
import { roundTo } from '~/core/num';
import type { Rng } from '~/core/rng';
import { sensitivity, valueDcf, withVar, type DcfInput } from '~/finance/dcf';
import { growthFactor, perpetuity, presentValue } from '~/finance/tvm';
import { companyName, drill, fact, facts, options, solution, step, trap, type Drill, type Rich } from '~/drills/kit';
import { $, blank, cardSteps, deal, draw, even, num, pct, ps, whole, type Card } from './_kit';

const near = (x: number): string => $(Math.round(x));
const WORD = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** The first twelve are the plain ones. */
const CHANGES: Card[] = [
  ['Customers pay two weeks sooner', 'up', 'The cash comes in earlier. That helps once, so the gain is small.'], ['The tax rate is cut', 'up', 'More of every year’s profit stays as cash. Interest saves less tax, so WACC goes up a touch, and the value still rises.'], ['Its margin is a point higher every year', 'up', 'That is more cash in every year, and in the terminal value too.'], ['Cash flow grows faster after the forecast', 'up', 'Terminal value is divided by WACC less growth, and that gap gets smaller.'],
  ['WACC goes up by a point', 'down', 'Later cash is worth less today, above all in the far-off years.'], ['It has to spend more on equipment every year', 'down', 'More cash goes out, in every year and in the terminal value.'], ['It builds up inventory', 'down', 'The cash is sitting on the shelves now.'], ['Wages go up and it cannot raise its prices', 'down', 'There is less cash in every year.'],
  ['It pays a larger dividend', 'none', 'The dividend is paid out of cash the business has already made. Free cash flow comes before it.'], ['It splits its stock two for one', 'none', 'There are twice the shares at half the price. No cash moves.'], ['It sells new shares and keeps the cash', 'none', 'The business makes the same cash. Equity value goes up by what came in, and enterprise value stays.'], ['It writes down goodwill', 'none', 'Profit falls on paper. No cash moves and the tax bill is the same.'],
  ['It can take more depreciation on its tax return', 'up', 'Depreciation uses no cash, and it lowers taxable profit. So the tax bill is smaller.'], ['Suppliers let it pay a month later', 'up', 'It holds on to its cash longer. That helps once.'],
  ['Customers take a month longer to pay', 'down', 'Sales are the same, but the cash comes in later.'], ['Investors want a larger premium for owning shares', 'down', 'The cost of equity goes up, and WACC with it.'], ['Its beta goes up', 'down', 'Shareholders want a higher return, so WACC goes up.'],
  ['It buys back shares with spare cash', 'none', 'Cash goes to shareholders. What the business makes does not change.'], ['It depreciates faster in its own books, and its tax return stays the same', 'none', 'EBIT falls and the depreciation is added back. The tax it really pays is the same, so no cash changes.'],
];

/** Five years of cash flow and growth after that, as a table of WACC against growth. */
function table(r: Rng, rows: number, cols: number) {
  const first = r.step(20, 120, 5), pace = r.pick([0.05, 0.06, 0.08, 0.1]), rate = r.pick([0.08, 0.085, 0.09, 0.095, 0.1]), growth = r.pick([0.02, 0.025, 0.03]), flows = Array.from({ length: 5 }, (_, k) => Math.round(first * growthFactor(pace, k)));
  const by = (mid: number, n: number) => Array.from({ length: n }, (_, k) => roundTo(mid + (k - Math.floor((n - 1) / 2)) * 0.005, 4)), rates = by(rate, rows), growths = by(growth, cols), input: DcfInput = { forecast: flows, rate, terminal: { growth } };
  return { input, rates, growths, rate, growth, values: sensitivity(input, 'rate', rates, 'terminalGrowth', growths, 'ev').values.map((x) => x.map((v) => v!)) };
}
const where = (rate: number, growth: number): string => `${pct(rate)} WACC and ${pct(growth)} growth`;
const shown = (title: string, rates: number[], growths: number[], cells: string[][]) => ({ type: 'table' as const, title, head: ['WACC', ...growths.map((g) => `${pct(g)} growth`)], rows: rates.map((r, i) => [pct(r), ...cells[i]]) });

export const drills: Drill[] = [
  drill('dcf.sens/which-way', 'Which way does value go?', [1, 2], (rng, level) => {
    const name = companyName(rng), cards = deal(rng, level === 1 ? CHANGES.slice(0, 12) : CHANGES, level === 1 ? { up: 2, down: 2, none: 2 } : { up: 3, down: 3, none: 2 });
    return {
      kind: 'sort', prompt: rng.pick([`You have a DCF of ${name}. Take these changes one at a time and leave everything else alone. What does each one do to enterprise value?`, `“Tell me which way your DCF of ${name} goes.” Each of these happens by itself. Where does enterprise value go?`, `Each of these happens at ${name}, one at a time. What does it do to the enterprise value in your DCF?`]),
      bins: [{ id: 'up', label: 'Up' }, { id: 'down', label: 'Down' }, { id: 'none', label: 'No change' }], cards,
      hints: ['Ask two things. Does the cash the business makes change? Does the rate change?', 'Money that only moves between the company and its shareholders changes neither one.'],
      solution: solution('More cash, sooner cash or a lower rate raises the value. Moving money between the company and its owners does nothing to it.', cardSteps(cards), 'Ask whether free cash flow or WACC changes. If neither does, enterprise value stays.', 'I ask whether the change touches free cash flow or WACC. More cash, or cash that comes sooner, raises the value, and a higher rate lowers it. Dividends, buybacks and stock splits touch neither one, so enterprise value stays where it is.'),
      seconds: level === 1 ? 45 : 65,
    };
  }),

  drill('dcf.sens/read', 'Read a sensitivity table', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const t = table(rng, 3, 3), v = t.values.map((x) => x.map(Math.round)), [i, j] = rng.pick([[0, 0], [0, 2], [2, 0], [2, 2]] as const), base = v[1][1];
      return {
        kind: 'number', prompt: `Your DCF of ${name} uses ${where(t.rate, t.growth)}. Read the table for the client.`, show: [shown('Enterprise value, $ in millions', t.rates, t.growths, v.map((x) => x.map((y) => $(y))))],
        fields: [
          blank('cell', `Value at ${where(t.rates[i], t.growths[j])}`, v[i][j], 'usdm', { decimals: 0, traps: [trap(v[j][i], 'You mixed up rows and columns. WACC runs down the side and growth runs across the top.'), trap(base, 'That is the middle of the table, your own case.')] }),
          blank('down', 'Lost if WACC is half a point higher', base - v[2][1], 'usdm', { decimals: 0, traps: [trap(v[0][1] - base, 'That is what a lower WACC would add. Go one row down.'), trap(v[2][1], 'That is what is left. Take it off your own case.'), trap(base - v[1][0], 'That is half a point less growth. WACC runs down the side.')] }),
          blank('up', 'Gained if growth is half a point higher', v[1][2] - base, 'usdm', { decimals: 0, traps: [trap(base - v[1][0], 'That is what lower growth would cost. Go one column to the right.'), trap(v[1][2], 'That is the new value. Take your own case off it.'), trap(v[0][1] - base, 'That is half a point less WACC. Growth runs across the top.')] }),
        ],
        hints: ['Find your own case first. It is in the middle.', `Your case is ${$(base)}. One row down, WACC is higher. One column to the right, growth is higher.`],
        solution: solution(`${$(v[i][j])}, then ${$(base - v[2][1])} lost and ${$(v[1][2] - base)} gained.`, [step(`Go down to ${pct(t.rates[i])} and across to ${pct(t.growths[j])}.`, undefined), step('Your own case is in the middle. One row down, WACC is half a point higher.', `${$(base)} - ${$(v[2][1])} = ${$(base - v[2][1])}`), step('Go back to the middle. One column to the right, growth is half a point higher.', `${$(v[1][2])} - ${$(base)} = ${$(v[1][2] - base)}`), step(`The other way, half a point less WACC would add ${$(v[0][1] - base)}. That is more than the ${$(base - v[2][1])} that half a point more takes off, because the value is divided by a smaller gap.`)], 'Start in the middle, and move one thing at a time.', `At my own numbers it is worth ${$(base)}. Half a point more WACC takes off ${$(base - v[2][1])}, and half a point more growth adds ${$(v[1][2] - base)}. So the answer depends a lot on two guesses, and I would show the client the range.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const c = draw(rng, (r) => { const t = table(r, 3, 3), debt = r.step(50, 400, 50), shares = r.step(10, 80, 5), price = sensitivity({ ...t.input, claims: { debt } }, 'rate', t.rates, 'terminalGrowth', t.growths, 'equity').values.map((x) => x.map((v) => Math.round(v! / shares))); return { t, price, trades: r.int(12, 90) }; }, (c) => { const all = c.price.flat(), above = all.filter((x) => x > c.trades).length; return new Set(all).size === 9 && Math.min(...all) >= 10 && above >= 4 && above <= 8 && c.price[1][1] > c.trades && !all.includes(c.trades); });
      const { t, price: v, trades } = c, all = v.flat(), base = v[1][1], above = all.filter((x) => x > trades).length, low = Math.min(...all);
      return {
        kind: 'number', prompt: `Shares of ${name} trade at ${ps(trades)}. This is your DCF, per share, and your own case is ${where(t.rate, t.growth)}. What does the table tell the client?`, show: [shown('Value per share', t.rates, t.growths, v.map((x) => x.map((y) => ps(y))))],
        fields: [
          blank('up', 'Above the market price, your own case', base / trades - 1, 'pct', { decimals: 0, traps: [trap((base - trades) / base, 'You divided by your own value. Somebody who buys pays the market price, so divide by that.'), trap(base / trades, 'That is the whole ratio. Take off one.')] }),
          blank('cells', 'Cells above the market price, out of nine', above, 'num', { decimals: 0, traps: [trap(9 - above, 'Those are the ones below it.')] }),
          blank('low', 'Lowest cell, against the market price', low / trades - 1, 'pct', { decimals: 0, traps: [trap(1 - low / trades, 'It is below the market price, so put a minus sign.'), trap((low - trades) / low, 'You divided by the lowest cell. Divide by the market price.')] }),
        ],
        hints: ['Compare every cell with the market price.', `Your own case is ${ps(base)}. The lowest cell is at the highest WACC and the lowest growth.`],
        solution: solution(`${pct(roundTo(base / trades - 1, 2))} above the market in your own case, and ${WORD[above]} of the nine cells are above it.`, [step('Your own case against the price.', `${ps(base)} / ${ps(trades)} - 1 = ${pct(roundTo(base / trades - 1, 2))}`), step(`These are above ${ps(trades)}: ${all.filter((x) => x > trades).sort((a, b) => b - a).map((x) => ps(x)).join(', ')}. That is ${WORD[above]} of nine.`), step('The lowest is in the corner with the highest WACC and the lowest growth.', `${ps(low)} / ${ps(trades)} - 1 = ${pct(roundTo(low / trades - 1, 2))}`)], 'Read a table for what stays true in most of it.', `My own case is ${ps(base)}, or ${pct(roundTo(base / trades - 1, 2))} above the market. ${WORD[above][0].toUpperCase()}${WORD[above].slice(1)} of the nine cells are above the price, and the worst one is ${pct(roundTo(1 - low / trades, 2))} below it. ${above >= 7 ? 'So the shares look cheap in nearly all of the table.' : 'So it depends on the assumptions, and I would not call the shares cheap on this alone.'}`),
        seconds: 80,
      };
    }
    const c = draw(rng, (r) => { const t = table(r, 4, 3), v = t.values.map((x) => x.map(Math.round)), low = r.chance(0.5), i = low ? r.int(0, 2) : r.int(1, 3), j = low ? r.int(1, 2) : r.int(0, 1), side = low ? v[i][j - 1] : v[i][j + 1], next = low ? v[i + 1][j] : v[i - 1][j], bad = Math.round((low ? Math.min(side, next) : Math.max(side, next)) * r.pick(low ? [0.9, 0.93, 0.96] : [1.04, 1.07, 1.1])); return { t, v, low, i, j, side, next, bad }; }, (c) => new Set(c.v.flat()).size === 12);
    const { t, v, low, i, j, side, next, bad } = c, drawn = v.map((x, a) => x.map((y, b) => (a === i && b === j ? bad : y))), name4 = (a: number, b: number) => where(t.rates[a], t.growths[b]), others = v.flatMap((x, a) => x.map((_, b) => [a, b] as const)).filter(([a, b]) => a !== i || b !== j);
    // Its neighbors look wrong at first, so two of them are always among the options.
    const beside = [low ? [i, j - 1] : [i, j + 1], low ? [i + 1, j] : [i - 1, j]] as const, far = rng.pick(others.filter(([a, b]) => !beside.some(([x, y]) => x === a && y === b)));
    return {
      kind: 'choice', prompt: `Somebody typed over one cell in the sensitivity table for ${name}. You have no model, only this printout. Which cell cannot be right?`, show: [shown('Enterprise value, $ in millions', t.rates, t.growths, drawn.map((x) => x.map((y) => $(y))))],
      options: options(name4(i, j), low ? `It says ${$(bad)}. That is less than at lower growth beside it, and less than at a higher WACC below it.` : `It says ${$(bad)}. That is more than at higher growth beside it, and more than at a lower WACC above it.`, [...beside, far].map(([a, b]): [Rich, Rich] => [name4(a, b), `${$(drawn[a][b])} fits with every cell around it once the wrong one is out.`])),
      hints: ['Down each column WACC goes up. Across each row growth goes up. Which way should the value move?', 'Values should fall as you go down and rise as you go right. One cell breaks both.'],
      solution: solution(`${name4(i, j)[0].toUpperCase()}${name4(i, j).slice(1)}.`, [step('Down a column WACC goes up, so the value has to fall. Across a row growth goes up, so the value has to rise.'), step(low ? `At ${name4(i, j)} the table says ${$(bad)}. It should be more than the ${$(side)} to its left and more than the ${$(next)} below it.` : `At ${name4(i, j)} the table says ${$(bad)}. It should be less than the ${$(side)} to its right and less than the ${$(next)} above it.`), step(`Every other cell fits. The right number is ${$(v[i][j])}.`)], 'Before you show a table, check that every row and column runs one way.', `The value should fall down each column and rise across each row. The cell at ${name4(i, j)} breaks both, so somebody typed over it. I would check that the table is still linked to the model.`),
      seconds: 60,
    };
  }),

  drill('dcf.sens/rank', 'Which change matters most?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const c = draw(rng, (r) => ({ flow: r.step(12, 160, 2), g: r.pick([0.02, 0.03]), rate: r.pick([0.07, 0.08, 0.09, 0.1, 0.11]) }), (c) => whole(c.flow / (c.rate - c.g), c.flow / (c.rate - 0.01 - c.g), (c.flow * 1.1) / (c.rate - c.g)) && even(1, c.flow * 1.1)), v = perpetuity(c.flow, c.rate, { growth: c.g }), less = perpetuity(c.flow, c.rate - 0.01, { growth: c.g }), more = perpetuity(c.flow * 1.1, c.rate, { growth: c.g });
      return {
        kind: 'number', prompt: rng.pick([`“What would you rather have for ${name}: one point less WACC, or 10% more cash flow in every year?” Next year it makes ${$(c.flow)} of free cash flow, growing ${pct(c.g)} forever, and WACC is ${pct(c.rate)}.`, `${name} makes ${$(c.flow)} of free cash flow next year. It grows ${pct(c.g)} a year forever, and WACC is ${pct(c.rate)}. Which helps more: one point off WACC, or 10% more cash flow in every year?`]),
        fields: [
          blank('now', 'Value today', v, 'usdm', { decimals: 0, traps: [trap(c.flow / c.rate, 'You left out the growth. Divide by WACC less growth.')] }),
          blank('wacc', 'With WACC one point lower', less, 'usdm', { decimals: 0, traps: [trap(v * 1.01, 'You added 1%. A point off WACC takes a point off the gap you divide by.'), trap(perpetuity(c.flow, c.rate + 0.01, { growth: c.g }), 'You made WACC a point higher.')] }),
          blank('cash', 'With 10% more cash flow', more, 'usdm', { decimals: 0, traps: [trap(perpetuity(c.flow, c.rate, { growth: c.g }) * 1.01, 'That is 1% more. The question says 10%.')] }),
        ],
        hints: ['The value is next year’s cash over WACC less growth. Which part does each change touch?', `Today you divide by ${pct(c.rate - c.g)}. With one point less WACC you divide by ${pct(c.rate - 0.01 - c.g)}.`],
        solution: solution(`The point of WACC. It adds ${$(less - v)}, and 10% more cash adds ${$(more - v)}.`, [step('Start with today.', `${$(c.flow)} / (${pct(c.rate)} - ${pct(c.g)}) = ${$(v)}`), step('One point less WACC.', `${$(c.flow)} / (${pct(c.rate - 0.01)} - ${pct(c.g)}) = ${$(less)}`), step('Ten percent more cash in every year.', `${$(c.flow * 1.1)} / (${pct(c.rate)} - ${pct(c.g)}) = ${$(more)}`), step(`One more point of growth forever would do the same as one point less WACC, because only the gap between the two counts. The gap is ${pct(c.rate - c.g)} today, so one point is about ${pct(roundTo(0.01 / (c.rate - c.g), 2))} of it.`)], 'The smaller the gap between WACC and growth, the more one point of either one matters.', `I’d take the point of WACC. The gap between WACC and growth goes from ${pct(c.rate - c.g)} to ${pct(c.rate - 0.01 - c.g)}, which makes the value ${pct(roundTo(less / v - 1, 3))} higher. Ten percent more cash makes it 10% higher.`),
        seconds: 80,
      };
    }
    const c = draw(rng, (r) => {
      const sales = r.step(400, 2000, 100), growth = r.pick([0.04, 0.05, 0.06, 0.08]), margin = r.pick([0.15, 0.2, 0.25, 0.3]), da = r.pick([0.03, 0.04, 0.05]), capex = roundTo(da + r.pick([0.005, 0.01]), 4), rate = r.pick([0.08, 0.09, 0.1]), g = r.pick([0.02, 0.025, 0.03]), once = r.pick([5, 10, 15, 20]);
      const input: DcfInput = { forecast: { revenue: sales, years: 5, growth: [growth], ebitdaMargin: [margin], da: [da], capex: [capex], workingCapital: [0], tax: 0.25 }, rate, terminal: { growth: g } }, base = valueDcf(input).ev, to = (id: Parameters<typeof withVar>[1], x: number) => valueDcf(withVar(input, id, x)).ev - base;
      const all = [
        { says: 'WACC is one point lower', noun: 'a point off WACC', adds: to('rate', rate - 0.01), why: 'Every year is discounted less, and the terminal value is divided by a smaller gap.' }, { says: 'Growth after the forecast is half a point higher', noun: 'half a point more growth after the forecast', adds: to('terminalGrowth', g + 0.005), why: 'Only the terminal value moves, but that is most of the total.' },
        { says: 'The EBITDA margin is one point higher in every year', noun: 'the better margin', adds: to('margin', 0.01), why: `One point of sales is more EBITDA every year. On a ${pct(margin)} margin that is ${margin >= 0.25 ? 'a small step' : 'quite a lot'}.` }, { says: 'Sales grow one point faster in each of the five years', noun: 'the faster sales growth', adds: to('growth', 0.01), why: 'By year five sales are about 5% higher, and so is the terminal value.' },
        { says: 'The tax rate is five points lower', noun: 'the lower tax rate', adds: to('tax', 0.2), why: 'Tax is only paid on EBIT, and the lower rate counts in every year. WACC is held still here. In a full model it goes up a touch, because interest saves less tax, and that takes back part of the gain.' }, { says: `Customers pay sooner, and that frees up $${once}m next year, once`, noun: 'the cash that customers pay sooner', adds: presentValue(once, rate, 1), why: 'It happens once. Nothing comes back in year two or in the terminal value.' },
      ];
      return { sales, growth, margin, da, capex, rate, g, base, picked: r.some(all, 4) };
    }, (c) => { const v = [...c.picked].sort((a, b) => b.adds - a.adds).map((x) => x.adds); return v.every((x, i) => i === 0 || v[i - 1] > 1.2 * x) && v[3] > 0; });
    const sorted = [...c.picked].sort((a, b) => b.adds - a.adds);
    return {
      kind: 'order', prompt: `Four things could go better for ${name} than in your DCF, which says ${near(c.base)}. Take them one at a time and leave everything else alone. Which adds the most value, and which the least?`,
      show: [facts([fact('Sales this year', c.sales, 'usdm', 0), fact('Sales growth, five years', pct(c.growth)), fact('EBITDA margin', pct(c.margin)), fact('D&A, share of sales', pct(c.da)), fact('Capital spending, share of sales', pct(c.capex)), fact('Tax rate', '25%'), fact('Growth after that', pct(c.g)), fact('WACC', pct(c.rate))])],
      items: sorted.map((x) => x.says), first: 'Adds the most', last: 'Adds the least',
      hints: ['For each one, ask whether it happens once or in every year. Then ask whether it reaches the terminal value.', `WACC less growth is ${pct(c.rate - c.g)}. Half a point is about ${num(roundTo(0.5 / ((c.rate - c.g) * 100) * 100, 0))}% of that gap.`],
      solution: solution(`The most comes from ${sorted[0].noun}, about ${near(sorted[0].adds)}.`, sorted.map((x) => step(`**${x.says}: about ${near(x.adds)} more, or ${pct(roundTo(x.adds / c.base, 3))}.** ${x.why}`)), 'Changes that reach the terminal value are large. Changes that happen once are small.', `I ask how often each one counts, and whether it reaches the terminal value. The most comes from ${sorted[0].noun}, which adds about ${pct(roundTo(sorted[0].adds / c.base, 2))}. The least comes from ${sorted[3].noun}, ${sorted[3].adds / c.base < 0.015 ? 'which hardly shows' : `about ${pct(roundTo(sorted[3].adds / c.base, 2))}`}.`),
      seconds: 110,
    };
  }),

  drill('dcf.sens/once', 'Once, or every year?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const [happens, sign] = rng.pick<[(x: string) => string, 1 | -1]>([[(x) => `A supplier raises its prices, and that costs ${name} ${x} after tax next year.`, -1], [(x) => `A new rule costs ${name} ${x} after tax next year.`, -1], [(x) => `${name} finds a way to save ${x} after tax next year.`, 1], [(x) => `Customers of ${name} take longer to pay, and that ties up ${x} more next year than you planned.`, -1]]);
      const c = draw(rng, (r) => ({ x: r.step(2, 40, 1), rate: r.pick([0.08, 0.09, 0.1, 0.12]), g: r.pick([0.02, 0.03]) }), (c) => whole(c.x / (c.rate - c.g))), once = presentValue(c.x, c.rate, 1), always = perpetuity(c.x, c.rate, { growth: c.g });
      const word = sign < 0 ? 'takes off' : 'adds';
      return {
        kind: 'number', prompt: `${happens($(c.x))} WACC is ${pct(c.rate)}. How much value does that ${sign < 0 ? 'take off' : 'add'} if it happens once? And if it comes back every year, growing ${pct(c.g)} a year with the company?`,
        fields: [
          blank('once', 'If it happens once', once, 'usdm', { decimals: 1, traps: [trap(c.x, 'It comes in a year, so bring it back to today.'), trap(always, 'That is for every year.')] }),
          blank('always', 'If it comes back every year', always, 'usdm', { decimals: 0, traps: [trap(c.x / c.rate, 'You left out the growth. It grows with the company.'), trap(once, 'That is for one year.'), trap(c.x * 5, 'That adds up five years. It never stops, and later years are worth less.')] }),
        ],
        hints: ['One of them is a single payment in a year. The other goes on forever.', `Forever is the payment over WACC less growth, so divide by ${pct(c.rate - c.g)}.`],
        solution: solution(`${$(roundTo(once, 1))} if it happens once, and ${$(always)} if it comes back every year.`, [step('Once: one payment, a year away.', `${$(c.x)} / ${num(1 + c.rate)} = ${$(roundTo(once, 1))}`), step('Every year: a payment that grows forever.', `${$(c.x)} / (${pct(c.rate)} - ${pct(c.g)}) = ${$(always)}`), step(`The same ${$(c.x)} matters about ${num(Math.round(always / once))} times as much when it comes back.`)], 'Before you size a change, ask whether it happens once or every year.', `I’d ask whether it comes back. Once, it ${word} about ${near(once)}. Every year, it ${word} ${$(always)}, which is about ${num(Math.round(always / once))} times as much.`),
        seconds: 55,
      };
    }
    const c = draw(rng, (r) => ({ flow: r.step(40, 200, 10), x: r.step(5, 40, 5), rate: r.pick([0.08, 0.09, 0.1, 0.11, 0.12]), g: r.pick([0.02, 0.025, 0.03]) }), (c) => c.x <= 0.35 * c.flow && c.x >= 0.1 * c.flow && whole((c.flow * (1 + c.g)) / (c.rate - c.g), (c.x * (1 + c.g)) / (c.rate - c.g))), after = c.flow + c.x, tv = (f: number) => valueDcf({ forecast: [0, 0, 0, 0, f], rate: c.rate, terminal: { growth: c.g } }).byGrowth!, low = tv(c.flow), good = tv(after);
    return {
      kind: 'number', prompt: `In year five, the last year of your forecast, ${name} pays ${$(c.x)} after tax to settle a lawsuit. It will not happen again. The model takes that year’s free cash flow, ${$(c.flow)}, and builds the terminal value on it. Growth after that is ${pct(c.g)} and WACC is ${pct(c.rate)}. How much too low is the value?`,
      fields: [
        blank('normal', 'Free cash flow to build on', after, 'usdm', { decimals: 0, traps: [trap(c.flow, 'The settlement is still in there. It will not come back, so take it out.'), trap(c.flow - c.x, 'You took it off a second time. Put it back in.')] }),
        blank('tv', 'Terminal value on that', good.value, 'usdm', { decimals: 0, traps: [trap(low.value, 'That is the model’s, with the settlement repeated forever.'), trap(after / (c.rate - c.g), 'Grow the cash flow once first. The formula starts in year six.')] }),
        blank('off', 'Value today is too low by', good.present - low.present, 'usdm', { decimals: 0, traps: [trap(good.value - low.value, 'That is at the end of year five. Bring it back to today.'), trap(presentValue(c.x, c.rate, 5), 'That is the settlement itself, and it belongs in the forecast. The mistake is in the years after it.')] }),
      ],
      hints: ['The formula takes year five and repeats it forever. What in that year should not be repeated?', `Without the settlement, year five makes ${$(after)}.`],
      solution: solution(`${near(good.present - low.present)} too low.`, [step('Take the settlement out of the year that gets repeated.', `${$(c.flow)} + ${$(c.x)} = ${$(after)}`), step('Terminal value on a normal year.', `${$(after)} * ${num(1 + c.g, 3)} / (${pct(c.rate)} - ${pct(c.g)}) = ${$(good.value)}`), step('The model had this.', `${$(c.flow)} * ${num(1 + c.g, 3)} / (${pct(c.rate)} - ${pct(c.g)}) = ${$(low.value)}`), step('Bring the difference back five years.', `(${$(good.value)} - ${$(low.value)}) / ${num(1 + c.rate)}^5 = ${near(good.present - low.present)}`), step(`The settlement stays in the forecast, where it costs ${$(roundTo(presentValue(c.x, c.rate, 5), 1))} today. It only has to stay out of the terminal value.`)], 'One odd item in the last year turns into an odd item in every year after it.', `The settlement is a real cost in year five, so it stays in the forecast. But the terminal value would charge it again every year forever. On a normal year of ${$(after)} the terminal value is ${$(good.value)}, and the model was ${near(good.present - low.present)} too low today.`),
      seconds: 120,
    };
  }),
];
