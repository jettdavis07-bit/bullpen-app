/** Where the gain in a buyout comes from: growth, a better multiple, and debt that was paid off. And two ways to add to it: savings, and small companies bought for less. */
import { runLbo, valueBridge, type BridgeId } from '~/finance/lbo';
import { companyName, companyNames, drill, many, options, pct, roundTo, solution, step, sum, trap, type Drill, type Rng } from '~/drills/kit';
import { ask, blank, buyout, draw, mx, usd, whole } from './_kit';

const RULE = 'Growth at the multiple you paid. The change in the multiple on the EBITDA you sell. Debt paid off, dollar for dollar.';
interface Deal { e0: number; e1: number; m0: number; m1: number; d0: number; d1: number }
/** The three parts of the gain, from the engine. */
function parts(v: Deal) {
  const r = buyout({ ebitda: [v.e0, v.e1], multiple: [v.m0, v.m1], debt: [v.d0, v.d1] }), b = valueBridge(r), of = (...ids: BridgeId[]) => sum(b.parts.filter((p) => ids.includes(p.id)).map((p) => p.value));
  return { put: b.put, back: b.back, gain: b.gain, growth: of('revenue', 'margin'), multiple: of('multiple'), debt: of('cash') };
}
const SOURCES = ['growth', 'multiple', 'debt'] as const;
type Source = (typeof SOURCES)[number];
/** A deal in which one of the three did most of the work. */
const led = (rng: Rng, by: Source) => draw(rng, (r) => { const e0 = r.step(40, 120, 10), m0 = r.int(7, 11), d0 = Math.round((e0 * m0 * r.pick([0.45, 0.5, 0.55])) / 10) * 10; return { e0, e1: e0 + r.step(0, 60, 5), m0, m1: m0 + r.pick([0, 0, 1, 2, 3]), d0, d1: d0 - r.step(0, 260, 10) }; }, (v) => {
  const g = (v.e1 - v.e0) * v.m0, m = (v.m1 - v.m0) * v.e1, d = v.d0 - v.d1, all = g + m + d, main = { growth: g, multiple: m, debt: d }[by];
  return v.d1 >= 0.2 * v.d0 && d < 2.3 * v.e0 && all > 0.8 * (v.e0 * v.m0 - v.d0) && all < 2.4 * (v.e0 * v.m0 - v.d0) && main > 0.6 * all && main < 0.92 * all && (by !== 'debt' || d > 0);
});

export const drills: Drill[] = [
  drill('lbo.value/split', 'Split the gain into its parts', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level < 3) {
      const v = draw(rng, (r): Deal => { const e0 = r.step(30, 120, 5), m0 = r.int(6, 12), d0 = r.step(100, 700, 20); return { e0, e1: e0 + r.step(5, 60, 5), m0, m1: level === 1 ? m0 : m0 + r.pick([-1, 1, 1, 1.5, 2]), d0, d1: d0 - r.step(40, 240, 10) }; }, (v) => { const put = v.e0 * v.m0 - v.d0, back = v.e1 * v.m1 - v.d1, k = back / put; return v.d1 > 0.25 * v.d0 && v.d0 / (v.e0 * v.m0) > 0.42 && v.d0 / (v.e0 * v.m0) < 0.63 && v.d0 - v.d1 < 2.3 * v.e0 && k > 1.6 && k < 4 && whole(back); });
      const p = parts(v), more = v.e1 - v.e0, turn = v.m1 - v.m0, share = p.growth / p.gain;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `A fund buys ${name} for ${mx(v.m0)} EBITDA and sells it five years later for ${mx(v.m1)}. EBITDA goes from ${usd(v.e0)} to ${usd(v.e1)}, and debt from ${usd(v.d0)} to ${usd(v.d1)}. Where does the gain come from?${level === 2 ? ' Count the growth at the multiple the fund paid.' : ''}`,
        head: ['$ in millions', 'Amount'],
        rows: [
          { label: 'The fund puts in', cells: [ask(p.put, 'usdm', { decimals: 0, traps: [trap(v.e0 * v.m0, 'That is the price. Lenders pay for part of it.')] })] }, { label: 'The fund gets back', cells: [ask(p.back, 'usdm', { decimals: 0, traps: [trap(v.e1 * v.m1, 'Lenders are paid out of that first.'), trap(v.e1 * v.m1 - v.d0, 'Part of the debt has been paid off by then.')] })] },
          { label: 'Gain', total: true, cells: [ask(p.gain, 'usdm', { decimals: 0, traps: [trap(v.e1 * v.m1 - v.e0 * v.m0, 'That is how much the price of the company went up. The fund also gains from the debt that was paid off.')] })] },
          { label: 'From growth in EBITDA', cells: [ask(p.growth, 'usdm', { decimals: 0, traps: [trap(more, 'That is the extra EBITDA. A buyer pays a multiple of it.'), trap(more * v.m1, 'That is at the multiple it was sold for. Count growth at the multiple the fund paid, or you count part of it twice.')] })] },
          ...(level === 2 ? [{ label: turn > 0 ? 'From a higher multiple' : 'From a lower multiple', cells: [ask(p.multiple, 'usdm', { decimals: 0, traps: [trap(turn * v.e0, 'The buyer pays the new multiple on all of the EBITDA it gets, and not only on the old one.'), trap(-p.multiple, turn < 0 ? 'The multiple went down, so this part is negative.' : 'The multiple went up, so this part adds to the gain.')] })] }] : []),
          { label: 'From paying off debt', cells: [ask(p.debt, 'usdm', { decimals: 0, traps: [trap(v.d1, 'That is what is still owed. The gain is what was paid off.'), trap(-p.debt, 'Less debt means more for the fund, so it counts as a plus.')] })] },
          ...(level === 2 ? [{ label: 'Growth as a part of the gain', cells: [ask(share, 'pct', { within: { abs: 0.006 }, traps: [trap(p.growth / p.back, 'You divided by everything that came back. Compare it with the gain.')] })] }] : []),
        ],
        hints: ['Get the total first, so that you can check the parts against it.', `The gain is ${usd(p.gain)}. ${usd(more)} more EBITDA at ${mx(v.m0)} is the first part.`],
        solution: solution(`${usd(p.gain)}: ${usd(p.growth)} from growth${level === 2 ? `, ${usd(p.multiple)} from the multiple` : ''}, ${usd(p.debt)} from debt.`, [
          step('What goes in.', `${v.m0} * ${usd(v.e0)} - ${usd(v.d0)} = ${usd(p.put)}`), step('What comes back.', `${v.m1} * ${usd(v.e1)} - ${usd(v.d1)} = ${usd(p.back)}`), step('The gain.', `${usd(p.back)} - ${usd(p.put)} = ${usd(p.gain)}`),
          step('Growth, at the multiple the fund paid.', `(${usd(v.e1)} - ${usd(v.e0)}) * ${v.m0} = ${usd(p.growth)}`), ...(level === 2 ? [step('The change in the multiple, on all of the EBITDA that is sold.', `(${v.m1} - ${v.m0}) * ${usd(v.e1)} = ${usd(p.multiple)}`)] : []),
          step('Debt that was paid off.', `${usd(v.d0)} - ${usd(v.d1)} = ${usd(p.debt)}`), step('The parts have to add up to the gain.', `${usd(p.growth)}${level === 2 ? ` ${p.multiple < 0 ? '-' : '+'} ${usd(Math.abs(p.multiple))}` : ''} + ${usd(p.debt)} = ${usd(p.gain)}`),
        ], RULE, `I put in ${usd(p.put)} and get ${usd(p.back)}, so I gain ${usd(p.gain)}. Growth is ${usd(more)} of EBITDA at ${mx(v.m0)}, ${usd(p.growth)}. ${level === 2 ? `The multiple ${turn > 0 ? 'adds' : 'costs'} ${usd(Math.abs(p.multiple))}. ` : ''}Paying off debt is ${usd(p.debt)}. ${level === 2 ? `So growth is ${pct(share, 0)} of the gain. ${turn > 0 ? 'I would not count on the part from the multiple, because nobody controls it.' : 'The deal made money although the multiple went down.'}` : 'Both of those come from the company itself.'}`),
        seconds: level === 1 ? 90 : 130,
      };
    }
    const v = draw(rng, (r) => ({ r0: r.step(200, 800, 50), up: r.step(50, 400, 50), g0: r.pick([0.1, 0.12, 0.15, 0.2]), g1: r.pick([0.12, 0.14, 0.15, 0.16, 0.18, 0.2, 0.22, 0.25]), m0: r.int(7, 12), turn: r.pick([-1, 0, 1, 1]), d0: r.step(100, 700, 20), cut: r.step(40, 240, 10) }), (v) => {
      const r1 = v.r0 + v.up, e0 = v.r0 * v.g0, e1 = r1 * v.g1, put = e0 * v.m0 - v.d0, k = (e1 * (v.m0 + v.turn) - v.d0 + v.cut) / put;
      return v.g1 > v.g0 && v.g1 - v.g0 <= 0.051 && whole(e0, e1, v.up * v.g0, (v.g1 - v.g0) * r1) && v.up < 0.9 * v.r0 && v.d0 / (e0 * v.m0) > 0.42 && v.d0 / (e0 * v.m0) < 0.63 && v.cut < 2.3 * e0 && v.d0 - v.cut > 0.25 * v.d0 && k > 1.6 && k < 5;
    });
    const r1 = v.r0 + v.up, e0 = v.r0 * v.g0, e1 = r1 * v.g1, m1 = v.m0 + v.turn, d1 = v.d0 - v.cut, b = valueBridge(buyout({ ebitda: [e0, e1], multiple: [v.m0, m1], debt: [v.d0, d1], revenue: [v.r0, r1] })), of = (id: BridgeId) => b.parts.find((p) => p.id === id)!.value, [sales, better, multiple, debt] = [of('revenue'), of('margin'), of('multiple'), of('cash')];
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `A fund bought ${name} and sold it five years later. How much of its gain came from more sales, and how much from a better margin? Count the extra sales at the old margin, the better margin on the new sales, and both at the multiple the fund paid.`,
      show: [{ type: 'table', head: ['', 'Bought', 'Sold'], rows: [['Revenue', usd(v.r0), usd(r1)], ['EBITDA margin', pct(v.g0), pct(v.g1)], ['Multiple of EBITDA', mx(v.m0), mx(m1)], ['Debt', usd(v.d0), usd(d1)]] }],
      head: ['$ in millions', 'Amount'],
      rows: [
        { label: 'Gain', total: true, cells: [ask(b.gain, 'usdm', { decimals: 0, traps: [trap(e1 * m1 - e0 * v.m0, 'That is how much the price went up. The debt has gone down as well.'), trap(b.back, 'That is what came back. Take off what went in.')] })] },
        { label: 'From more sales', cells: [ask(sales, 'usdm', { decimals: 0, traps: [trap(v.up * v.g1 * v.m0, 'That is at the new margin. The question asks for the old one here.'), trap(v.up * v.g0, 'That is the extra EBITDA. A buyer pays a multiple of it.'), trap(v.up * v.m0, 'The multiple is on EBITDA, and not on sales.'), trap(sales + better, 'That is all of the growth in EBITDA. Split it into sales and margin.')] })] },
        { label: 'From a better margin', cells: [ask(better, 'usdm', { decimals: 0, traps: [trap((v.g1 - v.g0) * v.r0 * v.m0, 'That is on the old sales. The better margin is earned on all of the new ones.'), trap((v.g1 - v.g0) * r1, 'That is the extra EBITDA. A buyer pays a multiple of it.')] })] },
        { label: 'From the multiple', cells: [ask(multiple, 'usdm', { decimals: 0, traps: [trap(v.turn * e0, 'The new multiple is paid on the EBITDA that is sold.'), trap(-multiple, 'Look at which way the multiple went.')] })] },
        { label: 'From paying off debt', cells: [ask(debt, 'usdm', { decimals: 0, traps: [trap(d1, 'That is what is still owed. The gain is what was paid off.')] })] },
      ],
      hints: [`EBITDA goes from ${usd(e0)} to ${usd(e1)}.`, `${usd(v.up)} more sales at a margin of ${pct(v.g0)} is ${usd(v.up * v.g0)} of EBITDA. The rest of the growth is the margin.`],
      solution: solution(`${usd(b.gain)}: ${usd(sales)} from sales, ${usd(better)} from the margin, ${usd(multiple)} from the multiple, ${usd(debt)} from debt.`, [
        step('EBITDA when it was bought.', `${pct(v.g0)} * ${usd(v.r0)} = ${usd(e0)}`), step('EBITDA when it was sold.', `${pct(v.g1)} * ${usd(r1)} = ${usd(e1)}`), step('What the fund put in, and what it got back.', `${v.m0} * ${usd(e0)} - ${usd(v.d0)} = ${usd(b.put)}, ${m1} * ${usd(e1)} - ${usd(d1)} = ${usd(b.back)}`), step('The gain.', `${usd(b.back)} - ${usd(b.put)} = ${usd(b.gain)}`),
        step('More sales, at the old margin.', `${usd(v.up)} * ${pct(v.g0)} * ${v.m0} = ${usd(sales)}`), step('A better margin, on the new sales.', `(${pct(v.g1)} - ${pct(v.g0)}) * ${usd(r1)} * ${v.m0} = ${usd(better)}`),
        step(v.turn ? 'The change in the multiple, on the EBITDA that is sold.' : 'It was sold at the multiple it was bought for, so this part is nothing.', v.turn ? `(${m1} - ${v.m0}) * ${usd(e1)} = ${usd(multiple)}` : undefined), step('Debt that was paid off.', `${usd(v.d0)} - ${usd(d1)} = ${usd(debt)}`),
      ], 'Split growth again: extra sales at the old margin, and the better margin on the new sales. The parts have to add up to the gain.', `The gain is ${usd(b.gain)}. ${usd(sales)} is more sales and ${usd(better)} is a better margin, both at the ${mx(v.m0)} we paid. ${v.turn ? `The multiple ${v.turn > 0 ? 'added' : 'cost'} ${usd(Math.abs(multiple))}` : 'The multiple did not change'}, and paying off debt gave us ${usd(debt)}.`),
      seconds: 200,
    };
  }),

  drill('lbo.value/where-from', 'Which deal made its money how?', [2], (rng) => {
    const names = companyNames(rng, 3), order = rng.shuffle([...SOURCES]), deals = order.map((s, i) => ({ by: s, name: names[i], v: led(rng, s) })).map((d) => ({ ...d, p: parts(d.v) })), asked = rng.pick(SOURCES), right = deals.find((d) => d.by === asked)!;
    const words: Record<Source, string> = { growth: 'growth in EBITDA', multiple: 'a higher multiple', debt: 'paying off debt' }, split = (d: (typeof deals)[number]) => SOURCES.filter((s) => d.p[s] > 0).map((s) => `${usd(d.p[s])} from ${words[s]}`), told = (d: (typeof deals)[number]) => { const s = split(d); return s.length > 1 ? `${s.slice(0, -1).join(', ')} and ${s[s.length - 1]}` : s[0]; };
    const row = (label: string, f: (v: Deal) => string): string[] => [label, ...deals.map((d) => f(d.v))];
    return {
      kind: 'choice', prompt: `A fund sold three companies, each after five years. In which one did most of the gain come from ${words[asked]}?`,
      show: [{ type: 'table', head: ['', ...names], rows: [row('EBITDA when bought', (v) => usd(v.e0)), row('EBITDA when sold', (v) => usd(v.e1)), row('Multiple paid', (v) => mx(v.m0)), row('Multiple when sold', (v) => mx(v.m1)), row('Debt when bought', (v) => usd(v.d0)), row('Debt when sold', (v) => usd(v.d1))] }],
      options: options(right.name, `Its gain is ${usd(right.p.gain)}: ${told(right)}.`, deals.filter((d) => d !== right).map((d): [string, string] => [d.name, `Its gain is ${usd(d.p.gain)}: ${told(d)}.`])),
      hints: ['For each company work out three amounts: extra EBITDA at the multiple paid, the extra multiple on the EBITDA sold, and the debt paid off.', `Start with ${deals[0].name}. The extra EBITDA is worth ${usd(deals[0].p.growth)}, and the debt goes from ${usd(deals[0].v.d0)} to ${usd(deals[0].v.d1)}.`],
      solution: solution(right.name, deals.map((d) => step(`**${d.name}.** Growth, then the multiple, then debt.`, `(${usd(d.v.e1)} - ${usd(d.v.e0)}) * ${d.v.m0} + (${d.v.m1} - ${d.v.m0}) * ${usd(d.v.e1)} + (${usd(d.v.d0)} - ${usd(d.v.d1)}) = ${usd(d.p.growth)} + ${usd(d.p.multiple)} + ${usd(d.p.debt)}`)), RULE,
        `At ${right.name}, ${usd(right.p[asked])} of the ${usd(right.p.gain)} came from ${words[asked]}. ${asked === 'growth' ? 'That is the part I trust most, because the next owner pays for it too.' : asked === 'multiple' ? 'I would not count on that happening again. Nobody controls what buyers will pay.' : 'That takes steady cash and not much else.'}`),
      seconds: 100,
    };
  }),

  drill('lbo.value/savings', 'What a cost cut is worth', [1, 2], (rng, level) => {
    const name = companyName(rng), v = draw(rng, (r) => ({ s: r.step(2, 20, 1), m: r.int(7, 12), c: r.step(4, 40, 4), years: r.int(2, 4), e: r.step(60, 200, 10) }), (v) => v.c > v.s && v.c < 3 * v.s && v.s < 0.15 * v.e && (level === 1 || (whole(v.s * 0.75 * v.years) && v.s * v.years - v.c >= 2)));
    if (level === 1) return {
      kind: 'number', prompt: `The managers of ${name} can save ${usd(v.s)} a year, for good. It costs ${usd(v.c)} once to do it. The fund will sell the company soon, at ${mx(v.m)} EBITDA. How much is the saving worth at the sale, and how much is that after the cost? Leave out tax.`,
      fields: [blank('sale', 'More at the sale', v.s * v.m, 'usdm', { decimals: 0, traps: [trap(v.s, 'That is one year of savings. The buyer pays a multiple of it.'), trap((v.s - v.c) * v.m, 'The cost comes once, so it is not in the EBITDA the buyer pays for.')] }), blank('net', 'After the cost', v.s * v.m - v.c, 'usdm', { decimals: 0, traps: [trap(v.s * v.m, 'Take off what it costs.'), trap(v.s - v.c, 'That is the first year alone. The buyer pays a multiple of the saving.'), trap(v.s * v.m - v.c * v.m, 'The cost comes once. Only the saving comes every year.')] })],
      hints: ['The saving comes back every year, so it is part of EBITDA.', 'What does a buyer pay for each dollar of EBITDA?'],
      solution: solution(`${usd(v.s * v.m)}, or ${usd(v.s * v.m - v.c)} after the cost.`, [step('The saving comes every year, so the buyer pays the multiple on it.', `${v.m} * ${usd(v.s)} = ${usd(v.s * v.m)}`), step('The cost comes only once, so it counts once.', `${usd(v.s * v.m)} - ${usd(v.c)} = ${usd(v.s * v.m - v.c)}`)], 'Something that comes back every year is worth the multiple. Something that happens once is worth itself.', `${usd(v.s)} a year at ${mx(v.m)} is ${usd(v.s * v.m)} more at the sale, for ${usd(v.c)} of cost. That is why funds work so hard on costs. The buyer will ask for proof that the saving lasts.`),
      seconds: 40,
    };
    // The same company twice through the engine, with and without the programme. The cost falls in the first year.
    const sales = v.e * 5, run = (margin: (year: number) => number) => runLbo({ revenue: sales, ebitda: v.e, price: v.m, debt: [{ id: 'loan', name: 'Loan', kind: 'termB', turns: 5, rate: 0, sweep: true }], plan: { margin: [1, 2, 3, 4].slice(0, v.years).map(margin), capex: 0.05, taxRate: 0.25 }, exit: { year: v.years, multiple: v.m } });
    const all = run((y) => (v.e + v.s - (y === 1 ? v.c : 0)) / sales).exit.equity - run(() => v.e / sales).exit.equity, atSale = v.s * v.m, cash = all - atSale;
    return {
      kind: 'number', prompt: `The managers of ${name} can save ${usd(v.s)} a year from now on. It costs ${usd(v.c)} once, this year. The fund sells the company at the end of year ${v.years}, at ${mx(v.m)} EBITDA. Tax is 25%, and spare cash pays off debt. How much more does the fund get at the sale? Leave out the interest saved.`,
      fields: [
        blank('sale', 'From a higher price', atSale, 'usdm', { decimals: 1, traps: [trap(v.s, 'That is one year of savings. The buyer pays a multiple of it.'), trap(atSale * 0.75, 'The multiple is on EBITDA, which is before tax.')] }),
        blank('cash', 'From less debt', cash, 'usdm', { decimals: 1, traps: [trap(v.s * v.years - v.c, 'You left out tax. Lower costs mean more profit, and the company pays tax on it.'), trap(v.s * 0.75 * v.years, 'The one-time cost comes off as well, after tax.'), trap(v.s * 0.75 * v.years - v.c, 'The one-time cost lowers tax too, so it costs three quarters of what is paid.')] }),
        blank('all', 'Altogether', all, 'usdm', { decimals: 1, traps: [trap(atSale - v.c, 'The savings of the years before the sale also pay off debt.')] }),
      ],
      hints: ['Two things happen: the buyer pays for more EBITDA, and every year until then there is more cash to pay off debt.', `After tax the saving is ${usd(v.s * 0.75)} a year, and the cost is ${usd(v.c * 0.75)}.`],
      solution: solution(usd(all), [step('The buyer pays the multiple on the saving.', `${v.m} * ${usd(v.s)} = ${usd(atSale)}`), step(`Until then there are ${many(v.years, 'year')} of savings, after tax.`, `${v.years} * ${usd(v.s)} * (1 - 25%) = ${usd(v.years * v.s * 0.75)}`), step('Less the one-time cost, after tax too.', `${usd(v.years * v.s * 0.75)} - ${usd(v.c)} * (1 - 25%) = ${usd(cash)}`), step('Together.', `${usd(atSale)} + ${usd(cash)} = ${usd(all)}`)], 'Something that comes back every year is worth the multiple. Something that happens once is worth itself.', `The price goes up by ${usd(atSale)}. The savings before the sale, after tax and after the one-time cost, pay off another ${usd(cash)} of debt. So the fund gets about ${usd(roundTo(all))} more, and ${pct(atSale / all, 0)} of that is the multiple on the saving.`),
      seconds: 90,
    };
  }),

  drill('lbo.value/add-ons', 'Buying small companies for less', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), v = draw(rng, (r) => ({ e: r.step(40, 150, 10), m: r.int(8, 13), a: r.step(5, 40, 5), p: r.pick([4, 5, 6, 7]), s: r.step(1, 8, 1), t: r.pick([2, 3, 4]) }), (v) => v.m - v.p >= 2 && v.a <= 0.4 * v.e && v.s <= 0.4 * v.a && v.s >= 0.1 * v.a && v.t < v.p && (level !== 3 || ((v.a + v.s) * v.m - v.a * v.t) / (v.a * (v.p - v.t)) < 7));
    const s = level === 3 ? v.s : 0, borrow = level === 3 ? v.a * v.t : 0;
    // A company that stands still, so that everything it gains comes from what it buys
    const r = runLbo({ revenue: v.e * 5, ebitda: v.e, price: v.m, debt: [{ id: 'loan', name: 'Loan', kind: 'termB', turns: 4, rate: 0, sweep: true }], plan: { taxRate: 0, capex: 0 }, exit: { year: 3, multiple: v.m }, addOns: [{ year: 1, ebitda: v.a, multiple: v.p, synergies: s }] }), paid = r.years[0].acquisitions, gain = valueBridge(r).parts.find((q) => q.id === 'addOns')!.value, worth = gain + paid;
    if (level === 1) return {
      kind: 'number', prompt: `A fund owns ${name} and paid ${mx(v.m)} EBITDA for it. The company buys a few small competitors with ${usd(v.a)} of EBITDA, for ${mx(v.p)}. Later the whole group sells for ${mx(v.m)}. How much did the small ones cost, and how much more did they bring?`,
      fields: [blank('paid', 'They cost', paid, 'usdm', { decimals: 0, traps: [trap(worth, 'That is what they are worth inside the group.')] }), blank('gain', 'Gain at the sale', gain, 'usdm', { decimals: 0, traps: [trap(worth, 'That is what they sell for. Take off what they cost.'), trap(v.m - v.p, 'That is the difference in turns. It is earned on all of their EBITDA.')] })],
      hints: [`They were bought at ${mx(v.p)} and are sold at ${mx(v.m)}.`, `Each dollar of their EBITDA gains ${v.m - v.p} dollars.`],
      solution: solution(`They cost ${usd(paid)} and bring ${usd(gain)} more.`, [step('What they cost.', `${v.p} * ${usd(v.a)} = ${usd(paid)}`), step('What they sell for as part of the group.', `${v.m} * ${usd(v.a)} = ${usd(worth)}`), step('The gain.', `${usd(worth)} - ${usd(paid)} = ${usd(gain)}`)], 'Small companies usually sell for lower multiples than large ones. Buying them and selling them as part of a large one earns the difference. Bankers call that multiple arbitrage.', `They cost ${usd(paid)} at ${mx(v.p)} and sell at ${mx(v.m)} as part of the group, so ${usd(gain)} is gained without selling one more product. It only works if the buyer really pays ${mx(v.m)} for the whole group.`),
      seconds: 40,
    };
    if (level === 2) {
      const total = v.e + v.a, all = v.e * v.m + paid, blend = all / total;
      return {
        kind: 'number', prompt: `A fund buys ${name} with ${usd(v.e)} of EBITDA for ${mx(v.m)}. Then the company buys smaller ones with ${usd(v.a)} of EBITDA for ${mx(v.p)}. What multiple did the group cost on average, and what is the gain if all of it sells for ${mx(v.m)}?`,
        fields: [
          blank('all', 'Paid in all', all, 'usdm', { decimals: 0, traps: [trap(v.e * v.m, 'Add what the smaller ones cost.')] }), blank('blend', 'Average multiple', blend, 'x', { decimals: 2, within: { abs: 0.06 }, traps: [trap((v.m + v.p) / 2, 'You took the middle of the two multiples. The large company counts for more, because it has more EBITDA.'), trap(all / v.e, 'Divide by the EBITDA of the whole group.')] }),
          blank('gain', 'Gain at the sale', gain, 'usdm', { decimals: 0, traps: [trap(worth, 'That is what the smaller ones sell for. Take off what they cost.')] }),
        ],
        hints: ['Add up what was paid and add up the EBITDA. Then divide.', `The group has ${usd(total)} of EBITDA.`],
        solution: solution(`${mx(blend)} on average, and ${usd(gain)} of gain.`, [step('What everything cost.', `${v.m} * ${usd(v.e)} + ${v.p} * ${usd(v.a)} = ${usd(all)}`), step('Over all the EBITDA.', `${usd(all)} / (${usd(v.e)} + ${usd(v.a)}) = ${mx(blend)}`), step(`All of it sells for ${mx(v.m)}.`, `${v.m} * ${usd(total)} - ${usd(all)} = ${usd(gain)}`)], 'The average multiple is everything paid over all the EBITDA. Cheap add-ons pull it down.', `We paid ${usd(all)} for ${usd(total)} of EBITDA, so ${mx(blend)} on average. If the group sells for the ${mx(v.m)} we paid at the start, that is ${usd(gain)} of gain. I would show it apart from real growth.`),
        seconds: 60,
      };
    }
    const check = paid - borrow, end = worth - borrow, k = end / check;
    return {
      kind: 'number', prompt: `${name} is worth ${mx(v.m)} EBITDA. It buys a small competitor with ${usd(v.a)} of EBITDA for ${mx(v.p)}, and saves ${usd(s)} a year by closing that company’s head office. Lenders pay for ${mx(v.t)} of the EBITDA it buys, and the fund pays the rest. What has the fund made on that check if the group sells for ${mx(v.m)}? Leave out interest and the cash made along the way.`,
      fields: [
        blank('check', 'The fund’s check', check, 'usdm', { decimals: 0, traps: [trap(paid, 'Lenders pay for part of it.')] }),
        blank('end', 'Worth to the fund at the sale', end, 'usdm', { decimals: 0, traps: [trap(worth, 'The loan has to be repaid out of that.'), trap(v.a * v.m - borrow, `The ${usd(s)} of savings is EBITDA too, and the buyer pays for it.`)] }),
        blank('k', 'Multiple of money', k, 'x', { decimals: 2, within: { abs: 0.06 }, traps: [trap(worth / paid, 'That leaves out the loan. Compare the fund’s own money.'), trap(k - 1, 'That is the gain for each dollar.')] }),
      ],
      hints: [`The competitor costs ${usd(paid)}, and lenders pay ${usd(borrow)} of that.`, `With the savings it adds ${usd(v.a + s)} of EBITDA to the group.`],
      solution: solution(`${usd(check)} becomes ${usd(end)}, or ${mx(k)}.`, [step('What it costs, less the loan.', `${v.p} * ${usd(v.a)} - ${v.t} * ${usd(v.a)} = ${usd(check)}`), step('What it adds to the price of the group, savings included.', `${v.m} * (${usd(v.a)} + ${usd(s)}) = ${usd(worth)}`), step('Less the loan.', `${usd(worth)} - ${usd(borrow)} = ${usd(end)}`), step('Over the check.', `${usd(end)} / ${usd(check)} = ${mx(k)}`)], 'An add-on can gain three times over: a lower multiple, savings, and borrowed money.', `It costs ${usd(paid)}, and we put in ${usd(check)}. Inside the group ${usd(v.a + s)} of EBITDA is worth ${usd(worth)}, so after the loan we have ${usd(end)}, ${mx(roundTo(k, 1))} our money. On paper this always looks good. The savings and the ${mx(v.m)} still have to happen.`),
      seconds: 100,
    };
  }),
];
