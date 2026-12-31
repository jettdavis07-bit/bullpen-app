/** Unlevered free cash flow: building it from either end, what belongs in it, what growth does to it, and finding the slip in somebody else’s. */
import { flowSteps, project } from '~/finance/dcf';
import { companyName, drill, fact, facts, options, solution, step, trap, type Block, type Drill, type Rich, type Step } from '~/drills/kit';
import { $, alike, ask, blank, cardSteps, deal, draw, even, maker, num, oneYear, pct, plus, whole, type Card, type Lines } from './_kit';

const TAX = 0.25;
const AS_PLUS = 'Each line says whether it comes off, so write every amount as a plus.';
const steps = (l: Lines): Step[] => flowSteps(oneYear(l)).map((w) => step(w.say, w.math));
/** The whole build in one breath. */
const aloud = (l: Lines): string => { const y = oneYear(l); return `EBITDA of ${num(y.ebitda)} less ${num(y.da)} of D&A is ${num(y.ebit)} of EBIT. Tax at ${pct(l.tax)} leaves ${num(y.ebit - y.taxes)}. I add back the ${num(y.da)}, take off ${num(y.capex)} of capital spending${y.workingCapital ? `, and ${y.workingCapital > 0 ? `take off the ${num(y.workingCapital)} that went into` : `add the ${num(-y.workingCapital)} that came out of`} working capital` : ''}. That is ${num(y.flow)} for lenders and shareholders together.`; };
/** The slips people make on the last line. */
const flowTraps = (l: Lines) => {
  const y = oneYear(l), up = y.workingCapital > 0;
  return [
    trap(y.flow + 2 * y.workingCapital, up ? 'You added the increase in working capital. More cash is tied up, so it comes off.' : 'Working capital went down, so cash came out of it. That adds.'),
    trap(y.flow - y.da, 'You did not put D&A back. It lowered EBIT without using any cash.'),
    trap(y.flow + y.workingCapital, 'You left out working capital.'),
    trap(y.flow + y.capex, 'You left out capital spending. It never touches EBIT, and it is real cash.'),
    trap(y.ebit - y.taxes, 'That is profit after tax. D&A, capital spending and working capital still have to go in.'),
    trap(y.flow + y.taxes, 'You left out the tax.'),
    trap(y.ebitda - y.capex - y.workingCapital, 'You left out the tax.'),
  ];
};

/** Things that happen to a company, for somebody who starts from EBIT after tax. */
const ITEMS: Card[] = [
  [(r) => `${$(r.int(8, 40))} of depreciation`, 'add', 'It lowered EBIT, and no cash went out this year. So it goes back.'],
  [(r) => `Customers owe ${$(r.int(2, 9))} less than a year ago`, 'add', 'They paid old bills, so that cash came in.'],
  [(r) => `Suppliers are owed ${$(r.int(2, 9))} more than a year ago`, 'add', 'The costs are in EBIT, and the cash has not left yet.'],
  [(r) => `${$(r.int(10, 60))} spent on new machines`, 'take', 'Capital spending is cash going out, and EBIT only sees it slowly, as depreciation.'],
  [(r) => `Inventory is up by ${$(r.int(2, 12))}`, 'take', 'The goods are paid for and not sold yet, so cash is sitting in the warehouse.'],
  [(r) => `Customers owe ${$(r.int(2, 12))} more than a year ago`, 'take', 'The sales are in EBIT, and the cash has not come in yet.'],
  [(r) => `${$(r.int(4, 30))} of interest paid to its bank`, 'out', 'The discount rate already counts what lenders want. Taking interest off here would charge for it twice.'],
  [(r) => `${$(r.step(10, 60, 5))} paid back on a loan`, 'out', 'That moves money to a lender. It says nothing about what the business makes.'],
  [(r) => `${$(r.step(5, 40, 5))} of dividends`, 'out', 'This is what owners did with the cash after the business made it.'],
  [(r) => `${$(r.step(20, 90, 10))} raised by selling new shares`, 'out', 'It came from investors. The business did not make it.'],
  // From here on only at level 2.
  [(r) => `${$(r.int(3, 15))} of amortization on customer lists it bought`, 'add', 'It works like depreciation: a cost in EBIT, with no cash behind it this year.'],
  [(r) => `Customers paid ${$(r.int(3, 12))} more in advance than last year`, 'add', 'Deferred revenue went up. The cash is here, and EBIT has not counted it yet.'],
  [(r) => { const a = r.int(30, 60); return `Net working capital goes from ${$(a + r.int(3, 9))} to ${$(a)}`; }, 'add', 'Less cash is tied up than before, so the difference came out.'],
  [(r) => { const a = r.int(30, 60); return `Net working capital goes from ${$(a)} to ${$(a + r.int(3, 9))}`; }, 'take', 'Only the increase counts, and it is cash that went in.'],
  [(r) => `${$(r.int(8, 40))} spent replacing worn-out trucks`, 'take', 'Upkeep or growth, it is capital spending and the cash is gone.'],
  [(r) => `The ${$(r.int(2, 9))} of tax that its interest saves`, 'out', 'That saving is in WACC, through the after-tax cost of debt. Putting it here too would count it twice.'],
  [(r) => `${$(r.int(1, 6))} of interest earned on its cash`, 'out', 'The cash itself is added at the end, at full value. Its interest is already counted there.'],
  [(r) => `${$(r.step(10, 50, 5))} spent buying back its own shares`, 'out', 'That hands cash to shareholders after the business made it.'],
  [(r) => `${$(r.int(3, 12))} of interest added to a loan and not paid`, 'out', 'Paid or added to the loan, interest is the lenders’ business, and the discount rate covers it.'],
];

/** Parts of net working capital. With the whole of it on the table as well, they would count twice. */
const PIECES = /^Customers|^Suppliers|^Inventory/;

/** A draft of the build, with at most one thing wrong. */
interface Year { l: Lines; before: number; now: number; interest: number; repaid: number }
interface Slip { id: string; /** The option. */ says: Rich; /** Why it is what went wrong here. */ yes: (v: Year) => Rich; /** Why it is fine, when something else went wrong. */ no: (v: Year) => Rich; hard?: true }
const y = (v: Year) => oneYear(v.l);
const SLIPS: Slip[] = [
  { id: 'ebitda', says: 'The tax is worked out on EBITDA', yes: (v) => `Tax is ${pct(v.l.tax)} of EBIT, ${$(y(v).taxes)}. The draft takes ${pct(v.l.tax)} of EBITDA, as if D&A could not be deducted.`, no: (v) => `It is not. ${pct(v.l.tax)} of EBITDA would be ${$(v.l.ebitda * v.l.tax)}.` },
  { id: 'sign', says: 'Working capital goes the wrong way', yes: (v) => `Working capital went up by ${$(v.l.tied)}, so that cash is tied up. It has to come off, and the draft adds it.`, no: () => 'The direction is right. Working capital went up, and that takes cash.' },
  { id: 'back', says: 'D&A was never put back', yes: (v) => `D&A of ${$(v.l.da)} was taken off to get to EBIT, and it used no cash. The draft leaves it out for good.`, no: (v) => `It was. The draft adds ${$(v.l.da)} after the tax.` },
  { id: 'capex', says: 'Capital spending is missing', yes: (v) => `The company spent ${$(v.l.capex)} on equipment, and no line of the draft shows it.`, no: (v) => `It is there. ${$(v.l.capex)} comes off.` },
  { id: 'interest', says: 'Interest was taken off', yes: (v) => `The ${$(v.interest)} of interest belongs to the lenders, and the discount rate already pays them. Unlevered means before interest.`, no: () => 'There is no line for interest in the draft, and there should not be one.' },
  { id: 'balance', says: 'It takes off the whole balance of working capital', yes: (v) => `The balance is ${$(v.now)}, and ${$(v.before)} of it was already there last year. Only the increase of ${$(v.l.tied)} took cash this year.`, no: (v) => `It does not. The balance is ${$(v.now)}, and the draft uses the change.`, hard: true },
  { id: 'saved', says: 'The tax bill is too low, because it counts interest', yes: (v) => `Tax on the full EBIT is ${$(y(v).taxes)}. The draft taxes what is left after interest. That saving is already in WACC, so here it would count twice.`, no: (v) => `The tax is not too low. ${pct(v.l.tax)} of EBIT is ${$(y(v).taxes)}.`, hard: true },
  { id: 'loan', says: 'A loan payment was taken off', yes: (v) => `Paying back ${$(v.repaid)} moves money to a lender. The business made the same cash either way.`, no: () => 'There is no loan payment in the draft.', hard: true },
  { id: 'none', says: 'Nothing. The draft is right', yes: () => 'Every line holds: tax on EBIT, D&A back in, capital spending and the increase in working capital off, and no interest.', no: () => 'One line does not hold. Check each of them against the facts above.' },
];
/** Two of these at once would be hard to tell apart. */
const CLOSE: Record<string, string[]> = { ebitda: ['saved'], saved: ['interest', 'ebitda'], interest: ['saved'], balance: ['sign'], sign: ['balance'] };
/** How far each slip moves the last line. All of them differ, so the total alone never fits two stories. */
function apart(v: Year): boolean {
  const moves = SLIPS.map((s) => { const lines = draftOf(v, s.id); return lines[lines.length - 1][1]; });
  return moves.every((a, i) => moves.every((b, j) => i === j || Math.abs(a - b) >= 0.9));
}
function draftOf(v: Year, slip: string): [label: string, value: number][] {
  const { ebitda, da, capex, tied, tax } = v.l, ebit = ebitda - da, base = slip === 'ebitda' ? ebitda : slip === 'saved' || slip === 'interest' ? ebit - v.interest : ebit;
  const lines: [string, number][] = [
    ['EBITDA', ebitda], ['D&A', -da], ['EBIT', ebit], ...(slip === 'interest' ? [['Interest', -v.interest] as [string, number]] : []), [`Tax at ${pct(tax)}`, -base * tax], ...(slip === 'back' ? [] : [['D&A', da] as [string, number]]),
    ...(slip === 'capex' ? [] : [['Capital spending', -capex] as [string, number]]), ['Working capital', slip === 'sign' ? tied : slip === 'balance' ? -v.now : -tied], ...(slip === 'loan' ? [['Loan payment', -v.repaid] as [string, number]] : []),
  ];
  return [...lines, ['Unlevered free cash flow', lines.reduce((s, [label, x]) => (label === 'EBIT' ? s : s + x), 0)]];
}

export const drills: Drill[] = [
  drill('dcf.fcf/build', 'EBITDA down to free cash flow', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const l = draw(rng, (r): Lines => ({ ebitda: r.step(50, 240, 5), da: r.step(5, 50, 5), capex: r.step(10, 80, 5), tied: r.int(2, 14), tax: TAX }), (l) => l.ebitda >= 2.5 * l.da && whole(oneYear(l).taxes) && oneYear(l).flow >= 10), v = oneYear(l);
      return {
        kind: 'grid', unit: 'usdm', decimals: 0,
        prompt: `${rng.pick([`Next year ${name} should make ${$(l.ebitda)} of EBITDA. How much of that is unlevered free cash flow?`, `${name} is selling itself on ${$(l.ebitda)} of EBITDA. Work down to the cash it makes for everyone who paid for it.`, `Your associate wants the unlevered free cash flow of ${name} for next year, starting from EBITDA.`])} The tax rate is ${pct(TAX)}. ${AS_PLUS}`,
        head: ['$ in millions', 'Next year'],
        rows: [
          { label: 'EBITDA', cells: [l.ebitda] }, { label: 'Less: D&A', cells: [l.da] },
          { label: 'EBIT', cells: [ask(v.ebit, 'usdm', { decimals: 0, traps: [trap(l.ebitda + l.da, 'D&A is a cost that EBITDA leaves out. Going down to EBIT, it comes off.')] })], total: true },
          { label: 'Less: tax on EBIT', cells: [ask(v.taxes, 'usdm', { decimals: 0, traps: [trap(l.ebitda * TAX, 'That is a quarter of EBITDA. D&A can be deducted, so the tax is on EBIT.'), trap(-v.taxes, 'The size is right. The line already says less, so write it as a plus.')] })] },
          { label: 'Plus: D&A', cells: [ask(l.da, 'usdm', { decimals: 0, traps: [trap(-l.da, 'It goes back in, so it is a plus.'), trap(l.da * TAX, 'That is the tax it saves. The tax line has counted that already, so all of the D&A goes back.')] })] },
          { label: 'Less: capital spending', cells: [l.capex] }, { label: 'Less: increase in working capital', cells: [l.tied] },
          { label: 'Unlevered free cash flow', cells: [ask(v.flow, 'usdm', { decimals: 0, traps: flowTraps(l) })], total: true },
        ],
        hints: ['There are two jobs. First find the profit after tax, as if there were no debt. Then fix the places where profit and cash are different.', `EBIT is ${$(v.ebit)}. D&A comes off to work out the tax, and goes back in after it.`],
        solution: solution(`Unlevered free cash flow is ${$(v.flow)}.`, steps(l), 'EBIT less tax, plus D&A, less capital spending, less the increase in working capital.', aloud(l)),
        seconds: 80,
      };
    }
    if (level === 2) {
      const d = draw(rng, (r) => ({ sales: r.step(200, 900, 20), growth: r.pick([0.04, 0.05, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25]), margin: r.pick([0.15, 0.18, 0.2, 0.22, 0.25, 0.3]), da: r.pick([0.03, 0.04, 0.05, 0.06]), capex: r.pick([0.04, 0.05, 0.06, 0.07, 0.08, 0.1]), nwc: r.pick([0.08, 0.1, 0.12, 0.15, 0.2, 0.25]) }), (d) => {
        const [f] = project({ revenue: d.sales, years: 1, growth: [d.growth], ebitdaMargin: [d.margin], da: [d.da], capex: [d.capex], workingCapital: [d.nwc], tax: TAX });
        return d.capex >= d.da && whole(f.revenue, f.ebitda, f.da, f.taxes, f.capex, f.workingCapital) && f.flow >= 8 && f.workingCapital >= 2;
      });
      const next = Math.round(d.sales * (1 + d.growth)), l: Lines = { ebitda: next * d.margin, da: next * d.da, capex: next * d.capex, tied: (next - d.sales) * d.nwc, tax: TAX }, v = oneYear(l), one = (x: number, ...traps: ReturnType<typeof trap>[]) => [ask(x, 'usdm', { decimals: 0, traps: [...traps, trap(-x, 'The size is right. Write it as a plus.')] })];
      return {
        kind: 'grid', unit: 'usdm', decimals: 0,
        prompt: `${rng.pick([`Here is what you assume about ${name}. Forecast next year, from sales to unlevered free cash flow.`, `The management of ${name} gave you percentages. Turn them into next year’s unlevered free cash flow.`, `You have ten minutes to put a first year of cash flow for ${name} on paper. These are your assumptions.`])} ${AS_PLUS}`,
        show: [facts([fact('Sales this year', d.sales, 'usdm', 0), fact('Sales growth', pct(d.growth)), fact('EBITDA margin', pct(d.margin)), fact('D&A', `${pct(d.da)} of sales`), fact('Capital spending', `${pct(d.capex)} of sales`), fact('Net working capital', `${pct(d.nwc)} of sales, always`), fact('Tax rate', pct(TAX))])],
        head: ['$ in millions', 'Next year'],
        rows: [
          { label: 'Sales', cells: one(next, trap(d.sales, 'That is this year. Let it grow first.')) },
          { label: 'EBITDA', cells: one(v.ebitda, trap(d.sales * d.margin, 'That is this year’s sales. Use next year’s.')) },
          { label: 'Less: D&A', cells: one(v.da, trap(d.sales * d.da, 'That is a share of this year’s sales. Use next year’s.')) },
          { label: 'EBIT', cells: one(v.ebit), total: true },
          { label: 'Less: tax on EBIT', cells: one(v.taxes, trap(v.ebitda * TAX, 'That is a quarter of EBITDA. D&A can be deducted, so the tax is on EBIT.')) },
          { label: 'Plus: D&A', cells: [v.da] },
          { label: 'Less: capital spending', cells: one(v.capex, trap(d.sales * d.capex, 'That is a share of this year’s sales. Use next year’s.')) },
          { label: 'Less: increase in working capital', cells: one(v.workingCapital, trap(next * d.nwc, `That is all of next year’s working capital. Most of it is there already. Only the extra sales need more.`), trap(d.sales * d.nwc, 'That is all of the working capital it has today. Only the increase takes new cash.')) },
          { label: 'Unlevered free cash flow', cells: [ask(v.flow, 'usdm', { decimals: 0, traps: flowTraps(l) })], total: true },
        ],
        hints: ['Sales first. Every other line but one is a share of next year’s sales.', `Working capital is ${pct(d.nwc)} of sales, and sales go up by ${$(next - d.sales)}. Only that increase needs new cash.`],
        solution: solution(`Unlevered free cash flow is ${$(v.flow)}.`, [
          step('Sales grow first, and EBITDA is a share of the new sales.', `${$(d.sales)} * ${num(1 + d.growth)} = ${$(next)}, ${$(next)} * ${pct(d.margin)} = ${$(v.ebitda)}`), step('D&A and capital spending are shares of the new sales too.', `${$(next)} * ${pct(d.da)} = ${$(v.da)}, ${$(next)} * ${pct(d.capex)} = ${$(v.capex)}`),
          step('Working capital only takes cash for the sales that are new.', `(${$(next)} - ${$(d.sales)}) * ${pct(d.nwc)} = ${$(v.workingCapital)}`), ...steps(l),
        ], 'Only the increase in working capital takes cash, so multiply its share by the change in sales.', `Sales grow to ${num(next)}. ${aloud(l)}`),
        seconds: 170,
      };
    }
    const c = draw(rng, (r) => { const e = r.step(80, 220, 5), start = r.step(30, 80, 2); return { ebitda: [e, e + r.step(5, 25, 5)], pay: [r.int(4, 16), r.int(4, 18)], da: [r.int(10, 30), r.int(10, 32)], capex: [r.int(15, 50), r.int(15, 55)], interest: [r.int(6, 24), r.int(5, 20)], repaid: r.step(10, 40, 5), nwc: [start, start + r.int(3, 12), start + r.int(-4, 16)] }; }, (c) => {
      const ls = [0, 1].map((i) => oneYear({ ebitda: c.ebitda[i] - c.pay[i], da: c.da[i], capex: c.capex[i], tied: c.nwc[i + 1] - c.nwc[i], tax: TAX }));
      return ls.every((l) => whole(l.taxes) && l.flow >= 5 && l.workingCapital !== 0) && c.pay[1] >= c.pay[0] && c.da[1] >= c.da[0];
    });
    const ls = [0, 1].map((i): Lines => ({ ebitda: c.ebitda[i] - c.pay[i], da: c.da[i], capex: c.capex[i], tied: c.nwc[i + 1] - c.nwc[i], tax: TAX })), vs = ls.map(oneYear), two = (of: (i: number) => ReturnType<typeof ask>) => [of(0), of(1)];
    return {
      kind: 'grid', unit: 'usdm', decimals: 0,
      prompt: `This is what ${name} sent over for the next two years. Its EBITDA leaves out pay in stock, which you count as a real cost. Work out unlevered free cash flow. Some lines do not belong in it. The tax rate is ${pct(TAX)}.`,
      show: [{ type: 'table', title: 'From the company', head: ['$ in millions', 'This year', 'Year 1', 'Year 2'], rows: [['EBITDA before stock pay', '', ...c.ebitda], ['Pay in stock', '', ...c.pay], ['D&A', '', ...c.da], ['Interest', '', ...c.interest], ['Capital spending', '', ...c.capex], ['Paid back on its loan', '', c.repaid, c.repaid], ['Net working capital, year end', ...c.nwc]], decimals: 0 }],
      head: ['$ in millions', 'Year 1', 'Year 2'],
      rows: [
        { label: 'EBITDA with stock pay as a cost', cells: two((i) => ask(vs[i].ebitda, 'usdm', { decimals: 0, traps: [trap(c.ebitda[i], 'That leaves out the stock pay. Owners pay for it by owning less, so it comes off.'), trap(c.ebitda[i] + c.pay[i], 'The company has already left it out as a cost. You added it a second time.')] })) },
        { label: 'EBIT', cells: two((i) => ask(vs[i].ebit, 'usdm', { decimals: 0, traps: [trap(c.ebitda[i] - c.da[i], 'The stock pay is still missing.'), trap(vs[i].ebit - c.interest[i], 'You took off the interest. EBIT is before interest.')] })), total: true },
        { label: 'Less: tax on EBIT', cells: two((i) => ask(vs[i].taxes, 'usdm', { decimals: 0, traps: [trap((vs[i].ebit - c.interest[i]) * TAX, 'That is the tax after interest. In a DCF the saving from interest is counted in WACC, so tax the full EBIT here.'), trap(-vs[i].taxes, 'The size is right. The line already says less, so write it as a plus.')] })) },
        { label: 'Less: increase in working capital', cells: two((i) => ask(vs[i].workingCapital, 'usdm', { decimals: 0, traps: [trap(c.nwc[i + 1], 'That is the whole balance. Only the change since the year before moves cash.'), trap(-vs[i].workingCapital, `The size is right. The balance goes ${vs[i].workingCapital > 0 ? 'up, so the increase is a plus' : 'down, so the increase is a minus'}.`)] })) },
        { label: 'Unlevered free cash flow', cells: two((i) => ask(vs[i].flow, 'usdm', { decimals: 0, traps: [...flowTraps(ls[i]), trap(vs[i].flow + c.pay[i] * (1 - TAX), 'You left out the stock pay.'), trap(vs[i].flow - c.interest[i], 'You took off the interest. The discount rate covers it.'), trap(vs[i].flow - c.repaid, 'You took off the loan payment. That is between the company and its lender.')] })), total: true },
      ],
      hints: ['Interest and the loan payment go to lenders. Unlevered free cash flow is measured before anybody is paid.', `Net working capital is ${$(c.nwc[0])} today and ${$(c.nwc[1])} a year later. The change is what counts.${vs.some((v) => v.workingCapital < 0) ? ' Where it goes down, the increase is a minus.' : ''}`],
      solution: solution(`Unlevered free cash flow is ${$(vs[0].flow)} in year 1 and ${$(vs[1].flow)} in year 2.`, [0, 1].flatMap((i) => [step(`**Year ${i + 1}.** Take off the pay in stock.`, `${$(c.ebitda[i])} - ${$(c.pay[i])} = ${$(vs[i].ebitda)}`), step('Work out the change in working capital.', `${$(c.nwc[i + 1])} - ${$(c.nwc[i])} = ${$(vs[i].workingCapital)}`), ...steps(ls[i])]), 'Interest and loan payments stay out. Stock pay stays in as a cost. Only the change in working capital counts.', `I treat stock pay as a real cost, so year 1 EBITDA is ${num(vs[0].ebitda)}. I tax EBIT and ignore the interest, because WACC covers it. That gives ${num(vs[0].flow)} in year 1 and ${num(vs[1].flow)} in year 2. Many banks would add the stock pay back, so I would say which way I did it.`),
      seconds: 220,
    };
  }),

  drill('dcf.fcf/from-net-income', 'Net income up to free cash flow', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), c = draw(rng, (r) => { const ebit = r.step(40, 240, 4), interest = level === 1 ? 0 : r.step(4, 40, 4); return { ebit, interest, net: (ebit - interest) * (1 - TAX), da: r.int(8, 45), capex: r.int(10, 60), tied: r.int(2, 14), pay: r.int(4, 16), repaid: r.step(10, 50, 5) }; }, (c) => whole(c.net, c.interest * TAX) && c.net >= 15 && oneYear({ ebitda: c.ebit + c.da, da: c.da, capex: c.capex, tied: c.tied, tax: TAX }).flow >= 10 + (level === 3 ? c.pay : 0));
    const l: Lines = { ebitda: c.ebit + c.da, da: c.da, capex: c.capex, tied: c.tied, tax: TAX }, v = oneYear(l), kept = v.ebit - v.taxes, back = c.interest * (1 - TAX), saved = c.interest * TAX;
    if (level === 1) return {
      kind: 'number', prompt: `${rng.pick([`${name} has no debt and earned ${$(c.net)} after tax this year. What was its unlevered free cash flow?`, `An owner tells you that ${name} made ${$(c.net)} of net income and owes nobody anything. How much unlevered free cash flow is that?`, `Start from the ${$(c.net)} of net income at ${name}, which has never borrowed. Get to unlevered free cash flow.`])}`,
      show: [facts([fact('Net income', c.net, 'usdm', 0), fact('D&A', c.da, 'usdm', 0), fact('Capital spending', c.capex, 'usdm', 0), fact('Increase in net working capital', c.tied, 'usdm', 0)])],
      fields: [blank('fcf', 'Unlevered free cash flow', v.flow, 'usdm', { decimals: 0, traps: [...flowTraps(l).slice(0, 4), trap(kept * (1 - TAX) + c.da - c.capex - c.tied, 'You took tax off again. Net income is after tax already.')] })],
      hints: ['With no debt there is no interest, so net income is already the profit after tax that a DCF starts from.', 'Put back what used no cash. Take off what used cash and never touched profit.'],
      solution: solution(`${$(v.flow)}.`, [step(`With no debt, the ${$(kept)} of net income is already EBIT after tax. There is nothing to undo.`), step('Put D&A back, then take off capital spending and the increase in working capital.', `${plus([kept, c.da, -c.capex, -c.tied])} = ${$(v.flow)}`)], 'When there is no debt, net income and EBIT after tax are the same number.', `With no debt there is no interest to put back. So I take net income of ${num(c.net)}, add ${num(c.da)} of D&A, and take off ${num(c.capex)} of capital spending and ${num(c.tied)} of working capital. That is ${num(v.flow)}.`),
      seconds: 45,
    };
    if (level === 2) return {
      kind: 'number', prompt: rng.pick([`“I’ll give you net income of ${$(c.net)} at ${name}. Get me to unlevered free cash flow.”`, `The only profit number you have for ${name} is net income of ${$(c.net)}. Turn it into unlevered free cash flow.`, `${name} reported ${$(c.net)} of net income. Undo its debt first, then get to unlevered free cash flow.`]),
      show: [facts([fact('Net income', c.net, 'usdm', 0), fact('Interest', c.interest, 'usdm', 0), fact('Tax rate', pct(TAX)), fact('D&A', c.da, 'usdm', 0), fact('Capital spending', c.capex, 'usdm', 0), fact('Increase in net working capital', c.tied, 'usdm', 0)])],
      fields: [
        blank('kept', 'Profit with no debt', kept, 'usdm', { decimals: 0, traps: [trap(c.net + c.interest, `You put back all of the interest. It also saved ${$(saved)} of tax, and without the debt that saving is gone.`), trap(c.net, 'That is after interest. Put the interest back, after tax.'), trap(c.net - back, 'Net income has already paid the interest. It goes back in.'), trap(c.net + saved, 'That is only the tax the interest saved. Put back the interest less that saving.'), trap(v.ebit, 'That is EBIT, before tax. Take the tax off it.')] }),
        blank('fcf', 'Unlevered free cash flow', v.flow, 'usdm', { decimals: 0, traps: [trap(v.flow + saved, `You put back all of the interest. ${$(saved)} of it was tax the company saved.`), trap(v.flow - back, 'You left the interest out. This is cash for shareholders, after the lenders have been paid.'), ...flowTraps(l).slice(0, 4)] }),
      ],
      hints: ['Net income is after interest. What would it have been if the company had never borrowed?', `Without the debt it would have kept ${$(c.interest)} of interest and paid ${$(saved)} more tax.`],
      solution: solution(`${$(v.flow)}.`, [step(`Put the interest back, after the tax it saved.`, `${$(c.interest)} * (1 - ${pct(TAX)}) = ${$(back)}, ${$(c.net)} + ${$(back)} = ${$(kept)}`), step('Then the usual steps: D&A back in, capital spending and the increase in working capital off.', `${plus([kept, c.da, -c.capex, -c.tied])} = ${$(v.flow)}`), step(`Check the ${$(kept)} from the top. Net income before tax, plus the interest, is EBIT. Tax that.`, `${$(c.net)} / (1 - ${pct(TAX)}) + ${$(c.interest)} = ${$(v.ebit)}, ${$(v.ebit)} * (1 - ${pct(TAX)}) = ${$(kept)}`), ...(c.interest > 0.3 * l.ebitda ? [step(`In the US a large company can deduct interest only up to about 30% of its EBITDA, so ${$(0.3 * l.ebitda)} of the ${$(c.interest)} here. Most interviewers leave that limit out, and so does this answer.`, `30% * (${$(v.ebit)} + ${$(c.da)}) = ${$(0.3 * l.ebitda)}`)] : [])], 'Put interest back after tax, because without the debt the tax saving would be gone too.', `Net income is after interest, so I add the interest back after tax: ${num(c.interest)} less the ${num(saved)} of tax it saved is ${num(back)}. That takes me to ${num(kept)}. Then I add ${num(c.da)} of D&A and take off ${num(c.capex)} of capital spending and ${num(c.tied)} of working capital. That is ${num(v.flow)}.`),
      seconds: 80,
    };
    const cfo = c.net + c.da + c.pay - c.tied, shown = v.flow + c.pay;
    return {
      kind: 'number', prompt: `You only have the cash flow statement of ${name}, and it starts you at ${$(cfo)} of cash flow from operations. Get to unlevered free cash flow in two ways: with stock pay as a real cost, and the way many companies show it, with stock pay added back.`,
      show: [facts([fact('Cash flow from operations', cfo, 'usdm', 0), fact('Stock pay added back in it', c.pay, 'usdm', 0), fact('Interest paid', c.interest, 'usdm', 0), fact('Tax rate', pct(TAX)), fact('Capital spending', c.capex, 'usdm', 0), fact('Paid back on its loans', c.repaid, 'usdm', 0)])],
      fields: [
        blank('cost', 'With stock pay as a real cost', v.flow, 'usdm', { decimals: 0, traps: [trap(shown, `That still has the stock pay added back. Take the ${$(c.pay)} off.`), trap(v.flow + saved, `You put back all of the interest. ${$(saved)} of it was tax the company saved.`), trap(v.flow - back, 'Cash flow from operations is after interest. Put the interest back, after tax.'), trap(v.flow - c.repaid, 'You took off the loan payments. Those go to lenders, and unlevered cash flow is measured before them.'), trap(v.flow - c.pay, 'You took the stock pay off twice.')] }),
        blank('shown', 'With stock pay added back', shown, 'usdm', { decimals: 0, traps: [trap(v.flow, 'That is with stock pay as a cost.'), trap(shown + saved, `You put back all of the interest. ${$(saved)} of it was tax the company saved.`), trap(shown - back, 'Cash flow from operations is after interest. Put the interest back, after tax.'), trap(shown + c.pay, 'It has been added back once already, inside cash flow from operations.'), trap(shown - c.repaid, 'You took off the loan payments. Those go to lenders.')] }),
      ],
      hints: ['Cash flow from operations starts from net income. So interest has been taken off, and D&A, stock pay and working capital have been dealt with.', `Put back ${$(back)} of interest after tax, and take off capital spending. That is the second answer.`],
      solution: solution(`${$(v.flow)} with stock pay as a cost, and ${$(shown)} with it added back.`, [step('Put the interest back, after the tax it saved.', `${$(cfo)} + ${$(c.interest)} * (1 - ${pct(TAX)}) = ${$(cfo + back)}`), step('Take off capital spending. Working capital and D&A are already in there. The loan payments stay out.', `${$(cfo + back)} - ${$(c.capex)} = ${$(shown)}`), step('That number still has the stock pay added back. To count it as a cost, take it off.', `${$(shown)} - ${$(c.pay)} = ${$(v.flow)}`)], 'From cash flow from operations: put back interest after tax, take off capital spending, and decide what to do with stock pay.', `Cash flow from operations is after interest, so I add back ${num(back)} after tax and take off ${num(c.capex)} of capital spending. That gives ${num(shown)}. It still has ${num(c.pay)} of stock pay added back. I count that as a real cost, so I use ${num(v.flow)}, and I say so, because many banks would use the higher number.`),
      seconds: 100,
    };
  }),

  drill('dcf.fcf/what-counts', 'What goes into free cash flow', [1, 2], (rng, level) => {
    const name = companyName(rng), cards = draw(rng, (r) => deal(r, level === 1 ? ITEMS.slice(0, 10) : ITEMS, level === 1 ? { add: 2, take: 2, out: 2 } : { add: 3, take: 3, out: 3 }), (cs) => {
      const say = (re: RegExp) => cs.filter((c) => re.test(c.text)).length;
      return say(/^Customers owe/) <= 1 && say(/^Net working/) + (say(PIECES) ? 1 : 0) <= 1; // customers cannot owe more and less in the same year
    });
    return {
      kind: 'sort',
      prompt: rng.pick([`You have EBIT after tax for ${name} and want unlevered free cash flow. What do you do with each of these?`, `Start from EBIT after tax at ${name}. Which of these go into unlevered free cash flow, and which way?`, `This all happened at ${name} in one year. Sort it for somebody who is turning EBIT after tax into unlevered free cash flow.`]),
      bins: [{ id: 'add', label: 'Add it' }, { id: 'take', label: 'Take it off' }, { id: 'out', label: 'Leave it out' }], cards,
      hints: ['Ask first who it is about. Money that goes to or comes from lenders and shareholders stays out.', 'For the rest, ask what the cash did that EBIT did not see.'],
      solution: solution('Add costs that used no cash and cash that came out of working capital. Take off capital spending and cash that went in. Leave out everything between the company and its lenders and owners.', cardSteps(cards), 'Free cash flow is what the business makes before anyone who funded it is paid.', 'I go from profit to cash. D&A comes back because it used no cash. Capital spending and increases in working capital come off. Interest, loans, dividends and buybacks stay out, because those are about how the company is paid for.'),
      seconds: level === 1 ? 45 : 70,
    };
  }),

  drill('dcf.fcf/growth', 'What growth does to free cash flow', [2, 3], (rng, level) => {
    if (level === 2) {
      const [slow, fast] = alike(rng, 2, rng.pick(['industrial', 'consumer', 'services'] as const));
      const c = draw(rng, (r) => { const next = r.step(200, 600, 20), da = r.step(8, 40, 2); return { next, now: [next - r.step(0, 20, 10), next - r.step(40, 120, 10)], ebitda: r.step(40, 160, 2), da, kit: r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), nwc: r.pick([0.1, 0.15, 0.2]) }; }, (c) => {
        const f = [0, 1].map((i) => oneYear({ ebitda: c.ebitda, da: c.da, capex: c.da + c.kit * (c.next - c.now[i]), tied: c.nwc * (c.next - c.now[i]), tax: TAX }));
        return c.ebitda / c.next >= 0.12 && c.ebitda / c.next <= 0.3 && c.da <= c.ebitda * 0.4 && whole(f[0].taxes, ...f.flatMap((x) => [x.capex, x.workingCapital])) && f[1].flow >= 4 && c.now[1] >= c.next * 0.7;
      });
      const more = c.now.map((x) => c.next - x), ls = more.map((g): Lines => ({ ebitda: c.ebitda, da: c.da, capex: c.da + c.kit * g, tied: c.nwc * g, tax: TAX })), vs = ls.map(oneYear), kept = vs[0].ebit - vs[0].taxes, cents = (x: number) => `${num(x * 100)} cents`;
      const one = (i: number) => blank(`f${i}`, [slow, fast][i], vs[i].flow, 'usdm', { decimals: 0, traps: [more[i] > 0 && trap(kept, 'That leaves out what the new sales take: equipment and working capital.'), more[i] > 0 && trap(kept - c.kit * more[i], 'You left out the working capital that new sales tie up.'), more[i] > 0 && trap(kept - c.nwc * more[i], 'You left out the equipment that new sales need.'), trap(kept - c.kit * more[i] - c.nwc * c.next, 'You put working capital on all of the sales. Only the new ones need more.'), trap(vs[i].flow - c.da, 'You did not put D&A back.'), trap(vs[i].flow + c.da, 'You left out replacing what wears out. That costs as much as D&A.')] });
      return {
        kind: 'number', prompt: `${slow} and ${fast} are in the same business, and next year they will look alike: the same sales, the same EBITDA, the same D&A. How much unlevered free cash flow does each one make next year? Each new dollar of sales needs ${cents(c.kit)} of new equipment and ${cents(c.nwc)} of working capital. On top of that, both spend as much as their D&A to replace what wears out. The tax rate is ${pct(TAX)}.`,
        show: [{ type: 'table', head: ['$ in millions', slow, fast], rows: [['Sales this year', ...c.now], ['Sales next year', c.next, c.next], ['EBITDA next year', c.ebitda, c.ebitda], ['D&A next year', c.da, c.da]], decimals: 0 }],
        fields: [one(0), one(1)],
        hints: ['Without growth, capital spending and D&A cancel, and both would make EBIT after tax.', `EBIT after tax is ${$(kept)} for both. Now take off what the new sales need: ${$(more[0])} of them at one, ${$(more[1])} at the other.`],
        solution: solution(`${slow} makes ${$(vs[0].flow)} and ${fast} makes ${$(vs[1].flow)}.`, [
          step('Both earn the same after tax.', `(${$(c.ebitda)} - ${$(c.da)}) * (1 - ${pct(TAX)}) = ${$(kept)}`), step('Replacing what wears out costs as much as D&A, so those two cancel. What is left to take off is the price of growing.'),
          ...[0, 1].map((i) => (more[i] > 0 ? step(`**${[slow, fast][i]}** adds ${$(more[i])} of sales.`, `${$(more[i])} * (${num(c.kit)} + ${num(c.nwc)}) = ${$(more[i] * (c.kit + c.nwc))}, ${$(kept)} - ${$(more[i] * (c.kit + c.nwc))} = ${$(vs[i].flow)}`) : step(`**${[slow, fast][i]}** does not grow, so nothing more comes off. It keeps ${$(kept)}.`))),
        ], 'Growth has to be paid for in equipment and working capital before it brings in anything.', `They have the same EBITDA, but ${fast} is adding ${num(more[1])} of sales and ${more[0] ? `${slow} only ${num(more[0])}` : `${slow} none`}. Each new dollar takes ${num((c.kit + c.nwc) * 100)} cents. So one makes ${num(vs[0].flow)} of free cash flow and the other ${num(vs[1].flow)}. That does not make ${fast} the worse business. I would ask what the new sales will earn.`),
        seconds: 130,
      };
    }
    const name = maker(rng), WACC = 0.1;
    const c = draw(rng, (r) => { const da = r.step(10, 60, 5), extra = r.step(10, 80, 5), tied = r.int(2, 14), ret = r.pick([0.04, 0.05, 0.06, 0.15, 0.18, 0.2, 0.25]); return { ebitda: r.step(60, 240, 5), da, extra, tied, ret, adds: (ret * (extra + tied)) / (1 - TAX) }; }, (c) => {
      const f = oneYear({ ebitda: c.ebitda, da: c.da, capex: c.da + c.extra, tied: c.tied, tax: TAX });
      return whole(f.taxes, c.adds) && c.adds >= 2 && f.flow >= 0 && f.flow <= 0.15 * c.ebitda;
    });
    const l: Lines = { ebitda: c.ebitda, da: c.da, capex: c.da + c.extra, tied: c.tied, tax: TAX }, v = oneYear(l), still = oneYear({ ...l, capex: c.da, tied: 0 }), put = c.extra + c.tied, good = c.ret > WACC;
    return {
      kind: 'number', prompt: `${name} makes ${$(c.ebitda)} of EBITDA and not much free cash flow. The owner says that is because it is growing. To stand still, it would spend as much as its D&A and add no working capital. The rest goes into new plants, and those will add ${$(c.adds)} of EBIT every year. Is the owner spending well?`,
      show: [facts([fact('EBITDA', c.ebitda, 'usdm', 0), fact('D&A', c.da, 'usdm', 0), fact('Capital spending', c.da + c.extra, 'usdm', 0), fact('Increase in net working capital', c.tied, 'usdm', 0), fact('Tax rate', pct(TAX)), fact('WACC', pct(WACC))])],
      fields: [
        blank('now', 'Unlevered free cash flow today', v.flow, 'usdm', { decimals: 0, traps: flowTraps(l) }),
        blank('still', 'If it stood still', still.flow, 'usdm', { decimals: 0, traps: [trap(still.flow - c.tied, 'Standing still needs no new working capital, so leave that out as well.'), trap(still.flow - c.da, 'Capital spending as large as D&A takes off what D&A puts back. So they cancel.'), trap(still.flow - c.extra, 'You took the working capital out, and that is right. The spending on new plants has to come out as well.')] }),
        blank('return', 'Yearly return on the growth money, after tax', c.ret, 'pct', { traps: [trap(c.adds / put, 'That is before tax. The new EBIT is taxed like the rest.'), trap((c.adds * (1 - TAX)) / c.extra, 'The new plants also tie up working capital. Count that as part of what went in.'), trap((c.adds * (1 - TAX)) / (c.da + c.extra), 'Part of the capital spending only keeps today’s plants running. Leave that part out.')] }),
      ],
      hints: [`Of the ${$(c.da + c.extra)} of capital spending, ${$(c.da)} is upkeep. The rest is growth.`, `The growth money is ${$(c.extra)} of plants and ${$(c.tied)} of working capital. What does it bring in after tax?`],
      solution: solution(`It makes ${$(v.flow)} today and would make ${$(still.flow)} standing still. The growth money earns ${pct(c.ret)}, which is ${good ? 'well above' : 'below'} its WACC.`, [
        ...steps(l), step('Standing still, capital spending equals D&A and working capital stays put. All that is left is profit after tax.', `${$(v.ebit)} - ${$(v.taxes)} = ${$(still.flow)}`), step('What went into growth is the rest of the capital spending, and the working capital.', `${$(c.extra)} + ${$(c.tied)} = ${$(put)}`), step(`What comes back each year is the new EBIT after tax.`, `${$(c.adds)} * (1 - ${pct(TAX)}) / ${$(put)} = ${pct(c.ret)}`),
        step(good ? `Investors want ${pct(WACC)} and the new plants earn ${pct(c.ret)}. Each dollar that goes in is worth more than a dollar, so low free cash flow is a good sign here.` : `Investors want ${pct(WACC)} and the new plants earn ${pct(c.ret)}. Each dollar that goes in is worth less than a dollar. The company would be worth more if it stopped building.`),
      ], 'Low free cash flow is fine when the growth it pays for earns more than WACC, and a warning when it does not.', `I would split the ${num(c.da + c.extra)} of capital spending into ${num(c.da)} of upkeep and ${num(c.extra)} of growth. Without growth it would make ${num(still.flow)} a year. The ${num(put)} that goes into growth brings in ${num(c.adds * (1 - TAX))} a year after tax, which is ${pct(c.ret)}. ${good ? `That beats a WACC of ${pct(WACC)}, so I would let it keep building.` : `That is under a WACC of ${pct(WACC)}, so I would ask why it is building at all.`}`),
      seconds: 150,
    };
  }),

  drill('dcf.fcf/find-the-slip', 'Find the mistake in a draft', [2, 3], (rng, level) => {
    const name = companyName(rng), pool = SLIPS.filter((s) => (level === 2 ? !s.hard && s.id !== 'none' : s.id !== 'back')), made = rng.pick(pool);
    const v = draw(rng, (r): Year => { const before = r.int(25, 90), tied = r.int(3, 14); return { l: { ebitda: r.step(60, 240, 4), da: r.step(8, 48, 4), capex: r.int(12, 60), tied, tax: TAX }, before, now: before + tied, interest: r.step(8, 32, 4), repaid: r.step(10, 40, 5) }; }, (v) => even(0, y(v).taxes, v.l.ebitda * TAX) && v.l.ebitda >= 3 * v.l.da && y(v).flow >= 12 && v.l.capex !== v.l.da && y(v).flow > v.now && apart(v));
    const right = y(v), rows = draftOf(v, made.id), got = rows[rows.length - 1][1], table: Block = { type: 'table', title: 'The draft', head: ['$ in millions', 'This year'], rows, decimals: 0, totals: [rows.length - 1] };
    const none = SLIPS[SLIPS.length - 1], others = rng.some(SLIPS.filter((s) => s !== made && s !== none && !(level === 2 && s.hard) && !(CLOSE[made.id] ?? []).includes(s.id)), made === none ? 3 : 2);
    return {
      kind: 'choice', prompt: rng.pick([`A trainee worked out unlevered free cash flow for ${name}. You are checking it before it goes to the associate. What is wrong with it?`, `This draft of unlevered free cash flow for ${name} is about to go into a DCF. What would you mark in red?`, `You wrote this for ${name} at two in the morning. Check it against the facts. What is wrong?`]),
      show: [facts([fact('EBITDA', v.l.ebitda, 'usdm', 0), fact('D&A', v.l.da, 'usdm', 0), fact('Interest', v.interest, 'usdm', 0), fact('Capital spending', v.l.capex, 'usdm', 0), fact('Net working capital', `${$(v.before)} last year, ${$(v.now)} now`), fact('Paid back on a loan', v.repaid, 'usdm', 0), fact('Tax rate', pct(TAX))], 'The facts'), table],
      options: options(made.says, made.yes(v), [...others, ...(made === none ? [] : [none])].map((s): [Rich, Rich] => [s.says, s.no(v)])),
      hints: ['Go down line by line. For each one, find the fact it came from.', `The right answer is ${$(right.flow)}. ${made === none ? 'What does the draft say?' : `The draft is ${$(Math.abs(got - right.flow))} too ${got > right.flow ? 'high' : 'low'}.`}`],
      solution: solution(made === none ? `Nothing is wrong. Free cash flow is ${$(right.flow)}.` : `${made.says}. Free cash flow should be ${$(right.flow)}, and the draft says ${$(got)}.`, [step(made.yes(v)), ...steps(v.l)], 'Check a build against five things: tax on EBIT, D&A back in, capital spending off, only the change in working capital, and no interest or loans.', made === none ? 'I checked the tax, the D&A, the capital spending, the working capital and whether any interest got in. It holds.' : `The draft says ${num(got)} and it should be ${num(right.flow)}. ${made.yes(v)}`),
      seconds: level === 2 ? 60 : 80,
    };
  }),
];
