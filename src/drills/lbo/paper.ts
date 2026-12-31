/** The paper LBO: the steps in order, one year's cash, the whole deal on one page, and which change does the most for the return. */
import { range } from '~/core/num';
import { paperLbo, runLbo, type LboInput } from '~/finance/lbo';
import { irrFrom } from '~/finance/returns';
import { companyName, drill, fact, facts, options, pct, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, buyout, draw, mx, POINT, POINTS, toIrr, usd, whole } from './_kit';

const TAX = 0.25;
const RULE = 'Price, debt and check, cash each year, debt left, sale, return. Each step needs only what you already have.';
const FIVE = 'You divided the gain by five years. Each year earns on top of the years before it, so the yearly rate is lower.';
const KEEP = { rel: 0.015 };

interface Plan { e: number; g: number; m: number; t: number; rate: number; da: number; capex: number }
/** The deal the way it is told at a table: fixed amounts of depreciation and capital spending, and interest on the opening debt every year. */
const told = (v: Plan): LboInput => {
  const revenue = (i: number): number => v.e * 5 * (1 + v.g) ** (i + 1);
  return {
    revenue: v.e * 5, ebitda: v.e, price: v.m, debt: [{ id: 'loan', name: 'Loan', kind: 'termB', turns: v.t, rate: v.rate, sweep: true }], exit: { year: 5, multiple: v.m },
    plan: { growth: v.g, margin: 0.2, capex: range(5).map((i) => v.capex / revenue(i)), depreciation: range(5).map((i) => v.da / revenue(i)), taxRate: TAX },
  };
};

export const drills: Drill[] = [
  drill('lbo.paper/steps', 'Put the steps in order', [1], (rng) => {
    const name = companyName(rng);
    const v = draw(rng, (r) => ({ e: r.step(40, 100, 10), m: r.int(7, 11), t: r.pick([4, 5, 6]), up: r.int(2, 8), pay: r.step(6, 30, 2) }), (v) => { const d = v.e * v.t, back = (v.e + 5 * v.up) * v.m - d + 5 * v.pay, k = back / (v.e * v.m - d); return v.t / v.m > 0.4 && v.t / v.m < 0.62 && 5 * v.pay < 0.7 * d && k > 1.8 && k < 3.4 && v.pay < 0.35 * v.e; });
    const r = buyout({ ebitda: [v.e, v.e + 5 * v.up], multiple: [v.m, v.m], debt: [v.e * v.t, v.e * v.t - 5 * v.pay] }), end = v.e + 5 * v.up, o = r.opening, x = r.exit;
    return {
      kind: 'order', prompt: `Someone worked out a buyout of ${name} on one sheet of paper. EBITDA today is ${usd(v.e)}. The lines got mixed up. Put them in the order in which you can work them out.`, first: 'First', last: 'Last',
      items: [
        `Price: ${mx(v.m)} EBITDA of ${usd(v.e)} is ${usd(o.ev)}.`, `Lenders give ${usd(o.debt)}, so the fund’s check is ${usd(o.sponsor)}.`, `After interest on that debt, tax and capital spending, ${usd(v.pay)} is left each year.`,
        `Five years of that takes the debt to ${usd(x.debt)}.`, `EBITDA is ${usd(end)} by then. At ${mx(v.m)}, less that debt, the fund gets ${usd(x.equity)}.`, `That is ${mx(roundTo(r.moic!, 1))} the check, or about ${pct(r.irr!, 0)} a year.`,
      ],
      hints: ['You cannot work out interest before you know how much debt there is.', 'The return comes last. It needs the check from the start and the money from the end.'],
      solution: solution('Price, check, cash, debt left, sale, return.', [step('The price comes first, because the check is the price less the debt.', `${usd(o.ev)} - ${usd(o.debt)} = ${usd(o.sponsor)}`), step('Interest depends on the debt, so the cash comes after it. Five years of cash say how much debt is left.', `${usd(o.debt)} - 5 * ${usd(v.pay)} = ${usd(x.debt)}`), step('Then sell, and pay off that debt.', `${v.m} * ${usd(end)} - ${usd(x.debt)} = ${usd(x.equity)}`), step('Compare the end with the start.', `${usd(x.equity)} / ${usd(o.sponsor)} = ${mx(roundTo(r.moic!, 1))}`)], RULE, 'Price, check, cash, debt left, sale, return. I write those six lines down the side of the page before I touch a number.'),
      seconds: 60,
    };
  }),

  drill('lbo.paper/cash', 'One year of cash for the lenders', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    const v = draw(rng, (r) => {
      const da = r.step(4, 40, 2);
      return { e: r.step(50, 200, 5), debt: r.step(150, 900, 50), rate: r.pick([0.06, 0.07, 0.08, 0.09, 0.1]), da, capex: level === 1 ? da : r.step(4, 44, 2), wc: level === 1 ? 0 : r.pick(level === 3 ? [-6, -4, 3, 4, 5, 6, 8] : [2, 3, 4, 5, 6, 8]) };
    }, (v) => { const i = v.debt * v.rate, tax = (v.e - v.da - i) * TAX, cash = v.e - i - tax - v.capex - v.wc; return whole(i, tax) && v.debt / v.e > 2.5 && v.debt / v.e < 6.2 && v.da < 0.3 * v.e && v.da > 0.05 * v.e && v.capex < 0.35 * v.e && (level === 1 || Math.abs(v.capex - v.da) >= 4) && tax > 2 && cash > 5 && (level < 3 || whole((v.debt - cash) * v.rate * 10, (v.e - v.da - (v.debt - cash) * v.rate) * TAX * 100)); });
    // One year of the full model: sales grow by a tenth, and working capital takes its share of that
    const sales = v.e * 5, before = sales / 1.1, year = runLbo({
      revenue: before, ebitda: before / 5, price: 12, debt: [{ id: 'loan', name: 'Loan', kind: 'termB', amount: v.debt, rate: v.rate, sweep: true }], exit: { year: 1 },
      plan: { growth: 0.1, margin: 0.2, capex: v.capex / sales, depreciation: v.da / sales, workingCapital: v.wc / (sales - before), taxRate: TAX, interestOn: 'opening' },
    }).years[0];
    const i = year.interest, tax = year.tax, cash = year.freeCash, pre = v.e - v.da - i, left = v.debt - cash;
    const sheet = facts([fact('EBITDA', v.e, 'usdm', 0), fact('Depreciation', v.da, 'usdm', 0), fact('Debt', v.debt, 'usdm', 0), fact('Interest rate', v.rate, 'pct'), fact('Capital spending', v.capex, 'usdm', 0), v.wc !== 0 && fact(v.wc > 0 ? 'Extra money tied up in working capital' : 'Working capital sets free', Math.abs(v.wc), 'usdm', 0), fact('Tax rate', TAX, 'pct')]);
    const taxField = blank('tax', 'Tax', tax, 'usdm', { decimals: 1, traps: [trap((v.e - i) * TAX, 'You taxed it before taking off depreciation. Depreciation lowers taxable profit.'), trap((v.e - v.da) * TAX, 'Interest lowers taxable profit too. Take it off first.'), trap(v.e * TAX, 'You taxed EBITDA. Depreciation and interest come off first.')] });
    const cashTraps = [trap(v.e - i - tax, `You left out what the company spends${v.wc > 0 ? ' on equipment and working capital' : ' on equipment'}.`), v.capex !== v.da && trap(pre - tax - v.capex - v.wc, 'Depreciation is not paid in cash. Start from EBITDA, or add it back.'), v.capex !== v.da && trap(pre - tax, 'That is net income. Depreciation is not cash and has to be added back, and the spending has to come off.'), v.wc !== 0 && trap(cash + v.wc, v.wc > 0 ? 'You left out working capital. A growing company ties up cash in it.' : 'You left out working capital. It sets cash free here, so it helps.'), v.wc !== 0 && trap(cash + 2 * v.wc, v.wc > 0 ? 'More working capital uses cash, so it comes off.' : 'Working capital sets cash free here, so add it.'), trap(cash + tax, 'You left out tax.'), trap(cash + i, 'You left out the interest.')];
    const steps = [
      step('Interest on the debt.', `${pct(v.rate)} * ${usd(v.debt)} = ${usd(i)}`), step(`Tax is on what is left after depreciation and interest.${i > 0.3 * v.e ? ' Interest is more than 30% of EBITDA here, and US law lets a large company deduct only about that much in a year. So the real tax bill would be higher.' : ''}`, `(${usd(v.e)} - ${usd(v.da)} - ${usd(i)}) * ${pct(TAX)} = ${usd(tax)}`),
      step(`Now count the cash. Start from EBITDA, because depreciation is not paid to anybody.${v.wc < 0 ? ' Working capital sets cash free, so it is added.' : ''}`, `${usd(v.e)} - ${usd(i)} - ${usd(tax)} - ${usd(v.capex)}${v.wc ? ` ${v.wc > 0 ? '-' : '+'} ${usd(Math.abs(v.wc))}` : ''} = ${usd(cash)}`),
    ];
    if (level === 3) {
      const next = left * v.rate, nextTax = (v.e - v.da - next) * TAX, second = v.e - next - nextTax - v.capex;
      return {
        kind: 'number', prompt: `All the spare cash of ${name} goes to its lenders. How much debt is left after a year? The second year looks the same, except that working capital does not move. How much cash is there then, with interest on the smaller debt? Within 2% counts.`, show: [sheet],
        fields: [
          blank('cash', 'Cash in year one', cash, 'usdm', { decimals: 1, traps: cashTraps }), blank('left', 'Debt after year one', left, 'usdm', { decimals: 1, traps: [trap(v.debt + cash, 'The cash pays debt off, so the debt goes down.')] }),
          blank('second', 'Cash in year two', second, 'usdm', { decimals: 1, within: { rel: 0.02 }, traps: [trap(cash + v.wc, 'The debt is smaller now, so there is less interest to pay.'), trap(second + nextTax, 'You left out tax.'), trap(cash + v.wc + i - next, 'Less interest also means less tax saved. Work out the tax again.')] }),
        ],
        hints: [`Interest in the first year is ${usd(i)}, and tax is ${usd(tax)}.`, `In year two the debt is ${usd(left)}. Work out interest and tax again.`],
        solution: solution(`${usd(cash)}, then ${usd(left)} of debt, then ${usd(roundTo(second, 1))}.`, [...steps, step('It all goes to the debt.', `${usd(v.debt)} - ${usd(cash)} = ${usd(left)}`), step('Year two: less interest.', `${pct(v.rate)} * ${usd(left)} = ${usd(roundTo(next, 2))}`), step('Tax again.', `(${usd(v.e)} - ${usd(v.da)} - ${usd(roundTo(next, 2))}) * ${pct(TAX)} = ${usd(roundTo(nextTax, 2))}`), step('Cash in year two.', `${usd(v.e)} - ${usd(roundTo(next, 2))} - ${usd(roundTo(nextTax, 2))} - ${usd(v.capex)} = ${usd(roundTo(second, 2))}`)], 'Paying off debt lowers the interest of the next year. Part of that saving goes to tax.', `In year one ${usd(cash)} is left, so the debt falls to ${usd(left)}. Interest then falls from ${usd(i)} to ${usd(roundTo(next, 1))}, and after tax I get ${usd(roundTo(second, 1))} in year two. On paper most people keep interest flat, which makes the return a little too low.`),
        seconds: 150,
      };
    }
    return {
      kind: 'number', prompt: `${rng.pick([`How much cash does ${name} have left this year to pay down its debt?`, `${name} was bought by a fund. How much of this year’s EBITDA is left for paying off debt?`])}`, show: [sheet],
      fields: [blank('interest', 'Interest', i, 'usdm', { decimals: 1 }), taxField, blank('cash', 'Cash for the debt', cash, 'usdm', { decimals: 1, traps: cashTraps })],
      hints: ['Interest first. Then tax, which is on profit after depreciation and interest.', `Tax is ${usd(tax)}. Now go from EBITDA and take off everything that is paid in cash.`],
      solution: solution(usd(cash), level === 1 ? [...steps, step('There is a short way. Depreciation and capital spending are the same here, so the cash is just the profit after tax.', `(${usd(v.e)} - ${usd(v.da)} - ${usd(i)}) * (1 - ${pct(TAX)}) = ${usd(cash)}`)] : steps,
        level === 1 ? 'When depreciation and capital spending are equal, the cash for debt is the profit after tax.' : 'EBITDA, less interest, tax, capital spending and working capital. Depreciation only matters for the tax.', `EBITDA is ${usd(v.e)} and interest takes ${usd(i)}. Tax is ${pct(TAX)} of what is left after depreciation, ${usd(tax)}. After ${usd(v.capex)} of capital spending${v.wc ? ` and ${usd(v.wc)} of working capital` : ''}, ${usd(cash)} can go to the lenders.`),
      seconds: level === 1 ? 70 : 90,
    };
  }),

  drill('lbo.paper/whole', 'A whole buyout on one page', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ e: r.step(40, 120, 10), m: r.int(7, 11), t: r.pick([4, 4.5, 5, 5.5, 6]), up: r.int(2, 10), pay: r.step(6, 36, 2) }), (v) => { const d = v.e * v.t, k = ((v.e + 5 * v.up) * v.m - d + 5 * v.pay) / (v.e * v.m - d); return v.t / v.m > 0.4 && v.t / v.m < 0.62 && 5 * v.pay < 0.6 * d && k > 1.9 && k < 3.8 && v.pay < 0.3 * v.e; });
      const end = v.e + 5 * v.up, r = buyout({ ebitda: [v.e, end], multiple: [v.m, v.m], debt: [v.e * v.t, v.e * v.t - 5 * v.pay] }), o = r.opening, x = r.exit, moic = r.moic!, irr = r.irr!;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} has EBITDA of ${usd(v.e)}, and it grows by ${usd(v.up)} a year. You pay ${mx(v.m)}, and ${mx(v.t)} of that is debt. The company pays off ${usd(v.pay)} of debt a year. After five years you sell at ${mx(v.m)}. What do you make? ${POINTS}`,
        head: ['$ in millions', 'Amount'],
        rows: [
          { label: 'Price', cells: [ask(o.ev, 'usdm', { decimals: 0 })] }, { label: 'Debt', cells: [ask(o.debt, 'usdm', { decimals: 0 })] }, { label: 'Your check', total: true, cells: [ask(o.sponsor, 'usdm', { decimals: 0, traps: [trap(o.ev, 'Lenders pay for part of it.')] })] },
          { label: 'EBITDA in year five', cells: [ask(end, 'usdm', { decimals: 0, traps: [trap(v.e, 'That is today’s EBITDA. It grows for five years.'), trap(v.e + 4 * v.up, 'That is four years of growth. Your first year already has more than today’s EBITDA.')] })] },
          { label: 'Sale price', cells: [ask(x.ev, 'usdm', { decimals: 0, traps: [trap(o.ev, 'You used today’s EBITDA. The buyer pays for the EBITDA of year five.')] })] },
          { label: 'Debt left', cells: [ask(x.debt, 'usdm', { decimals: 0, traps: [trap(o.debt - v.pay, 'That is after one year. It is paid down for five.'), trap(5 * v.pay, 'That is what has been paid off. The question is what is left.')] })] },
          { label: 'What you get', total: true, cells: [ask(x.equity, 'usdm', { decimals: 0, traps: [trap(x.ev - o.debt, `The debt has gone down by ${usd(5 * v.pay)} since the first day.`), trap(x.ev, 'The lenders are paid first.')] })] },
          { label: 'Multiple of money', cells: [ask(moic, 'x', { decimals: 2, within: { abs: 0.06 }, traps: [trap(x.ev / o.ev, 'That is the price at the end over the price at the start. Compare your own money.'), trap(moic - 1, 'That is the gain for each dollar.')] })] },
          { label: 'IRR', cells: [ask(irr, 'pct', { within: POINT, traps: [trap((moic - 1) / 5, FIVE)] })] },
        ],
        hints: ['Go down the page. Each line needs only the lines above it.', `Your check is ${usd(o.sponsor)}. In year five the company sells for ${usd(x.ev)}.`],
        solution: solution(`${usd(o.sponsor)} becomes ${usd(x.equity)}: ${mx(moic)}, or ${pct(irr)} a year.`, [
          step('The price, and who pays it.', `${v.m} * ${usd(v.e)} - ${v.t} * ${usd(v.e)} = ${usd(o.sponsor)}`), step('EBITDA after five years of growth.', `${usd(v.e)} + 5 * ${usd(v.up)} = ${usd(end)}`), step('The sale.', `${v.m} * ${usd(end)} = ${usd(x.ev)}`),
          step('The debt after five years.', `${usd(o.debt)} - 5 * ${usd(v.pay)} = ${usd(x.debt)}`), step('What is yours.', `${usd(x.ev)} - ${usd(x.debt)} = ${usd(x.equity)}`), step('Over your check.', `${usd(x.equity)} / ${usd(o.sponsor)} = ${mx(moic)}`), ...toIrr(moic, 5),
        ], RULE, `I pay ${usd(o.ev)} and borrow ${usd(o.debt)}, so I put in ${usd(o.sponsor)}. EBITDA ends at ${usd(end)}, and I sell for ${usd(x.ev)}. ${usd(x.debt)} of debt is left, so I get ${usd(x.equity)}. That is about ${mx(roundTo(moic, 1))}, or roughly ${pct(irr, 0)} a year.`),
        seconds: 150,
      };
    }
    const v = draw(rng, (r): Plan => { const da = r.step(4, 24, 2); return { e: r.step(50, 160, 10), g: level === 2 ? 0 : r.pick([0.05, 0.06, 0.08, 0.1]), m: r.int(7, 11), t: r.pick([4, 4.5, 5, 5.5, 6]), rate: r.pick([0.06, 0.07, 0.08, 0.09, 0.1]), da, capex: da }; }, (v) => {
      const d = v.e * v.t, i = d * v.rate, tax = (v.e - v.da - i) * TAX, cash = v.e - i - tax - v.capex;
      return whole(d, i) && (level === 3 || whole(tax)) && v.t / v.m > 0.42 && v.t / v.m < 0.62 && v.da < 0.18 * v.e && v.da > 0.05 * v.e && tax > 3 && cash > 0.12 * v.e && 5 * cash < 0.8 * d && 5 * cash > 0.35 * (v.e * v.m - d) && (level === 3 || (d - 5 * cash) / 5 >= 1);
    });
    const p = paperLbo(told(v)), y = p.years, one = y[0], last = y[4], paid = p.debt - p.owed, moic = p.back / p.equity, irr = irrFrom(moic, 5), i = one.interest;
    const terms = `You pay ${mx(v.m)}, and ${mx(v.t)} of that is debt at ${pct(v.rate)}. Depreciation and capital spending are both ${usd(v.da)} a year, and tax is ${pct(TAX)}. All spare cash pays off debt. Keep interest the same every year.`;
    const pre = one.ebitda - v.da - i, end = [
      { label: 'Sale price', cells: [ask(p.sale, 'usdm', { decimals: 0, within: KEEP, traps: [v.g > 0 && trap(p.price, 'You used today’s EBITDA. The buyer pays for the EBITDA of year five.')] })] },
      { label: 'Debt left', cells: [ask(p.owed, 'usdm', { decimals: 0, within: { rel: 0.025 }, traps: [trap(paid, 'That is what has been paid off. The question is what is left.'), trap(p.debt - one.cash, 'That is after one year. It is paid down for five.'), trap(p.debt, 'All that cash has been paying off debt.')] })] },
      { label: 'What you get', total: true, cells: [ask(p.back, 'usdm', { decimals: 0, within: { rel: 0.02 }, traps: [trap(p.sale - p.debt, `The debt has gone down by ${usd(paid)} since the first day.`), trap(p.sale, 'The lenders are paid first.')] })] },
      { label: 'Multiple of money', cells: [ask(moic, 'x', { decimals: 2, within: { abs: 0.08 }, traps: [trap(p.sale / p.price, 'That is the price at the end over the price at the start. Compare your own money.'), trap(moic - 1, 'That is the gain for each dollar.')] })] },
      { label: 'IRR', cells: [ask(irr, 'pct', { within: { abs: 0.0125 }, traps: [trap((moic - 1) / 5, FIVE)] })] },
    ];
    const opening = step('The price, and who pays it.', `${v.m} * ${usd(v.e)} - ${v.t} * ${usd(v.e)} = ${usd(p.equity)}`), interest = step('Interest, the same every year.', `${pct(v.rate)} * ${usd(p.debt)} = ${usd(i)}`);
    const close = [step('What is yours after the lenders.', `${usd(p.sale)} - ${usd(p.owed)} = ${usd(p.back)}`), step('Over your check.', `${usd(p.back)} / ${usd(p.equity)} = ${mx(moic)}`), ...toIrr(moic, 5)];
    const taxTraps = (e: number) => [trap((e - i) * TAX, 'Depreciation lowers taxable profit too. Take it off first.'), trap((e - v.da) * TAX, 'Interest lowers taxable profit too. Take it off first.'), trap(e * TAX, 'You taxed EBITDA. Depreciation and interest come off first.')];
    const cashTraps = (e: number, tax: number) => [trap(e - i - tax, 'You left out capital spending.'), trap(e - i - v.capex, 'You left out tax.'), trap(e - v.da - i - tax - v.capex, 'Depreciation is not paid in cash. It only lowers the tax.')];
    if (level === 2) return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} has EBITDA of ${usd(v.e)}, and it does not grow. ${terms} After five years you sell at ${mx(v.m)}. What do you make? ${POINTS}`,
      head: ['$ in millions', 'Amount'],
      rows: [
        { label: 'Price', cells: [ask(p.price, 'usdm', { decimals: 0 })] }, { label: 'Debt', cells: [ask(p.debt, 'usdm', { decimals: 0 })] }, { label: 'Your check', total: true, cells: [ask(p.equity, 'usdm', { decimals: 0, traps: [trap(p.price, 'Lenders pay for part of it.')] })] },
        { label: 'Interest in a year', cells: [ask(i, 'usdm', { decimals: 1, traps: [trap(p.price * v.rate, 'Interest is on the debt. You took the whole price.')] })] },
        { label: 'Tax in a year', cells: [ask(one.tax, 'usdm', { decimals: 1, traps: taxTraps(v.e) })] },
        { label: 'Cash for debt in a year', cells: [ask(one.cash, 'usdm', { decimals: 1, traps: cashTraps(v.e, one.tax) })] },
        ...end,
      ],
      hints: ['Do one year first. The other four are the same.', `Before tax, ${usd(pre)} is left after depreciation and interest. How much of that is cash for the lenders?`],
      solution: solution(`${usd(p.equity)} becomes ${usd(p.back)}: ${mx(moic)}, or ${pct(irr)} a year.`, [
        opening, interest, step(`Tax is on what is left after depreciation and interest.${i > 0.3 * v.e ? ' Interest is more than 30% of EBITDA here, and US law lets a large company deduct only about that much in a year. So the real tax bill would be higher.' : ''}`, `(${usd(v.e)} - ${usd(v.da)} - ${usd(i)}) * ${pct(TAX)} = ${usd(one.tax)}`), step('Cash for the debt. Depreciation is not paid to anybody, so start from EBITDA.', `${usd(v.e)} - ${usd(i)} - ${usd(one.tax)} - ${usd(v.capex)} = ${usd(one.cash)}`),
        step('Five years of that come off the debt.', `${usd(p.debt)} - 5 * ${usd(one.cash)} = ${usd(p.owed)}`), step('EBITDA and the multiple are the same, so the company sells for what you paid.', `${v.m} * ${usd(v.e)} = ${usd(p.sale)}`), ...close,
      ], 'With no growth, everything you make comes from paying off debt.', `I put in ${usd(p.equity)}. Each year ${usd(one.cash)} goes to the debt, so ${usd(paid)} over five years. The company sells for what I paid, so I get ${usd(p.back)}. That is ${mx(moic)}, or about ${pct(irr, 0)} a year. With no growth, all of my gain is debt that was paid off.`),
      seconds: 210,
    };
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} has EBITDA of ${usd(v.e)}, and it grows ${pct(v.g)} a year. ${terms} You sell after five years at ${mx(v.m)}. The cash of years two to four is filled in. Round to whole millions as you go, and use a calculator if you like. An answer close to ours counts.`,
      head: ['$ in millions', 'Amount'],
      rows: [
        { label: 'Price', cells: [ask(p.price, 'usdm', { decimals: 0 })] }, { label: 'Your check', total: true, cells: [ask(p.equity, 'usdm', { decimals: 0, traps: [trap(p.price, 'Lenders pay for part of it.')] })] }, { label: 'Interest in a year', cells: [ask(i, 'usdm', { decimals: 1, traps: [trap(p.price * v.rate, 'Interest is on the debt. You took the whole price.')] })] },
        { label: 'EBITDA in year one', cells: [ask(one.ebitda, 'usdm', { decimals: 0, within: KEEP, traps: [trap(v.e, 'That is what it makes today. Your first year of ownership is the next one.')] })] },
        { label: 'Tax in year one', cells: [ask(one.tax, 'usdm', { decimals: 1, within: { abs: 0.75 }, traps: taxTraps(one.ebitda) })] },
        { label: 'Cash for debt in year one', cells: [ask(one.cash, 'usdm', { decimals: 1, within: { abs: 1 }, traps: cashTraps(one.ebitda, one.tax) })] },
        { label: 'Cash for debt in years two to four', cells: [y[1].cash + y[2].cash + y[3].cash] },
        { label: 'EBITDA in year five', cells: [ask(last.ebitda, 'usdm', { decimals: 0, within: { rel: 0.02 }, traps: [trap(v.e * (1 + v.g) ** 4, 'That is four years of growth. Your first year already has more than today’s EBITDA.'), trap(v.e * (1 + 5 * v.g), 'You added the percent up five times. Each year grows from the year before.')] })] },
        { label: 'Cash for debt in year five', cells: [ask(last.cash, 'usdm', { decimals: 1, within: { abs: 1.5 }, traps: cashTraps(last.ebitda, last.tax) })] },
        ...end,
      ],
      hints: ['Do year one first: EBITDA, interest, tax, cash. Then do the same for year five.', `Year one leaves ${usd(one.cash)} for the debt. Year five starts from EBITDA of ${usd(last.ebitda)}.`],
      solution: solution(`${usd(p.equity)} becomes ${usd(p.back)}: about ${mx(roundTo(moic, 1))}, or ${pct(irr, 0)} a year.`, [
        opening, interest, step('EBITDA in year one, which is the first year you own it.', `${usd(v.e)} * (1 + ${pct(v.g)}) = ${usd(one.ebitda)}`), step(`Tax in year one.${i > 0.3 * one.ebitda ? ' Interest is more than 30% of EBITDA here, and US law lets a large company deduct only about that much in a year. So the real tax bill would be higher.' : ''}`, `(${usd(one.ebitda)} - ${usd(v.da)} - ${usd(i)}) * ${pct(TAX)} = ${usd(one.tax)}`), step('Cash in year one. Depreciation is not paid to anybody, so start from EBITDA.', `${usd(one.ebitda)} - ${usd(i)} - ${usd(one.tax)} - ${usd(v.capex)} = ${usd(one.cash)}`),
        step(`Year five the same way. EBITDA has grown to ${usd(last.ebitda)}, and tax is ${usd(last.tax)}.`, `${usd(last.ebitda)} - ${usd(i)} - ${usd(last.tax)} - ${usd(v.capex)} = ${usd(last.cash)}`), step('All five years together.', `${y.map((q) => usd(q.cash)).join(' + ')} = ${usd(paid)}`), step('The debt that is left.', `${usd(p.debt)} - ${usd(paid)} = ${usd(p.owed)}`),
        step('The sale.', `${v.m} * ${usd(last.ebitda)} = ${usd(p.sale)}`), ...close,
      ], RULE, `I put in ${usd(p.equity)} and borrow ${usd(p.debt)}. EBITDA goes from ${usd(v.e)} to about ${usd(last.ebitda)}, and about ${usd(paid)} of debt gets paid off. I sell for ${usd(p.sale)}, less ${usd(p.owed)} of debt, so I get ${usd(p.back)}. That is about ${mx(roundTo(moic, 1))}, or roughly ${pct(irr, 0)} a year. Interest really falls as debt is paid off, which would add a little. Fees would take about as much away again, or more.`),
      seconds: 360,
    };
  }),

  drill('lbo.paper/change', 'Which change helps the return most?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    // Which one wins is drawn first, so that each of them is right about as often as the others
    const wins = rng.pick(level === 2 ? (['turn', 'ebitda', 'debt'] as const) : (['turn', 'ebitda', 'debt', 'sooner'] as const));
    const v = draw(rng, (r) => ({ e: r.step(40, 120, 10), m: r.int(7, 12), t: r.pick([4, 4.5, 5, 5.5, 6]), up: r.step(10, 60, 5), paid: r.step(20, 240, 10), more: r.step(5, 20, 5), extra: r.step(20, 150, 10) }), (v) => {
      const d = v.e * v.t, check = v.e * v.m - d, back = (v.e + v.up) * v.m - d + v.paid, k = back / check, after = (gain: number) => irrFrom((back + gain) / check, 5);
      const all = [['turn', after(v.e + v.up)], ['ebitda', after(v.more * v.m)], ['debt', after(v.extra)], ...(level === 3 ? [['sooner', irrFrom(k, 4)]] : [])] as [string, number][];
      all.sort((p, q) => q[1] - p[1]);
      return whole(d) && v.t / v.m > 0.4 && v.t / v.m < 0.62 && v.paid + v.extra < 0.85 * d && v.paid + v.extra < 2.6 * (v.e + v.up / 2) && k > 1.5 && k < 3 && all[0][0] === wins && all[0][1] - all[1][1] > 0.007;
    });
    const d = v.e * v.t, base = { ebitda: [v.e, v.e + v.up] as const, multiple: [v.m, v.m] as const, debt: [d, d - v.paid] as const }, now = buyout(base), end = v.e + v.up;
    const ways = [
      { text: `A buyer who pays ${mx(v.m + 1)} in place of ${mx(v.m)}`, r: buyout({ ...base, multiple: [v.m, v.m + 1] }), why: `One turn more on ${usd(end)} of EBITDA is ${usd(end)} more for you.` },
      { text: `${usd(v.more)} more EBITDA in year five`, r: buyout({ ...base, ebitda: [v.e, end + v.more] }), why: `At ${mx(v.m)} that is ${usd(v.more * v.m)} more for you.` },
      { text: `${usd(v.extra)} more debt paid off by then`, r: buyout({ ...base, debt: [d, d - v.paid - v.extra] }), why: `That is ${usd(v.extra)} more for you, dollar for dollar.` },
      ...(level === 3 ? [{ text: 'The same sale one year sooner', r: buyout({ ...base, years: 4 }), why: `You get the same ${usd(now.exit.equity)}, after four years and not five.` }] : []),
    ].map((w) => ({ ...w, irr: w.r.irr! })).sort((a, b) => b.irr - a.irr);
    const best = ways[0], to = (w: (typeof ways)[number]) => `${w.why} The IRR goes from ${pct(now.irr!)} to ${pct(w.irr)}.`;
    return {
      kind: 'choice', prompt: `${rng.pick([`A fund owns ${name}, and this is the plan.`, `This is a fund’s plan for ${name}.`])} You may change one thing. Which one raises the fund’s IRR the most?`,
      show: [facts([fact('The fund’s check', now.opening.sponsor, 'usdm', 0), fact('EBITDA in year five', end, 'usdm', 0), fact('Multiple at the sale', mx(v.m)), fact('Debt left in year five', d - v.paid, 'usdm', 0), fact('What the fund gets', roundTo(now.exit.equity), 'usdm', 0)])],
      options: options(best.text, to(best), ways.slice(1).map((w): [string, string] => [w.text, `${to(w)} That is less than ${pct(best.irr)}.`])),
      hints: ['Turn each change into dollars for the fund at the sale.', level === 2 ? `More EBITDA is sold at ${mx(v.m)}. A turn more is paid on all ${usd(end)} of EBITDA. Debt counts dollar for dollar.` : 'A sooner sale gives the same dollars. Work out the yearly rate over four years and compare.'],
      solution: solution(`${best.text}.`, [...ways.map((w) => step(`**${w.text}.** ${w.why}`, w.r.exit.year === 4 ? `(${usd(w.r.exit.equity)} / ${usd(now.opening.sponsor)})^(1//4) - 1 = ${pct(w.irr)}` : `(${usd(w.r.exit.equity)} / ${usd(now.opening.sponsor)})^(1//5) - 1 = ${pct(w.irr)}`))],
        'A dollar of EBITDA is worth the multiple. A turn of multiple is worth all of EBITDA. A dollar of debt paid off is worth a dollar.', `I turn each one into dollars at the sale, and then into a return. The best is ${best.text.charAt(0).toLowerCase()}${best.text.slice(1)}. ${best.why.replace('for you', 'for us').replace('You get', 'We get')} That takes the return from ${pct(now.irr!, 0)} to about ${pct(best.irr, 0)}, the most of the ${level === 2 ? 'three' : 'four'}.`),
      seconds: level === 2 ? 60 : 90,
    };
  }, ['lbo.value']),
];
