/** Levered and unlevered: from one cash flow to the other, which rate and which value go with which, and what the tax on interest is worth. */
import { roundTo, sum } from '~/core/num';
import { apv, leveredDcf, valueDcf } from '~/finance/dcf';
import { afterTax, wacc } from '~/finance/wacc';
import { companyName, drill, fact, facts, options, solution, step, trap, type Drill, type Rich, type Trap } from '~/drills/kit';
import { $, addsUp, ask, blank, cardSteps, deal, draw, even, oneYear, pct, plus, whole, type Card } from './_kit';

const TAX = 0.25;
const near = (x: number): string => $(Math.round(x));
const cents = (x: number): string => $(roundTo(x, 2));
/** One year of the shareholders' cash, from the cash before lenders and the debt at both ends of the year. */
const toOwners = (flow: number, open: number, close: number, interest: number) => leveredDcf({ forecast: [flow], debt: [open, close], interestRate: interest / open, tax: TAX, growth: 0, costOfEquity: 0.1 }).years[0];

const BELONGS: Card[] = [
  ['Unlevered free cash flow', 'wacc', 'It is cash before lenders are paid, so it belongs to lenders and shareholders together.'], ['EBIT after tax, plus D&A, less capital spending and the increase in working capital', 'wacc', 'That is unlevered free cash flow. No interest has come off.'], ['A value that you still take net debt off', 'wacc', 'It includes the lenders’ part, so it is enterprise value.'], ['A terminal value from an EV/EBITDA multiple', 'wacc', 'EBITDA comes before interest, so this is a value for lenders and shareholders together.'], ['Cash that pays lenders and shareholders alike', 'wacc', 'WACC is the average of what both groups want.'],
  ['Levered free cash flow', 'ke', 'Lenders have been paid already. What is left belongs to shareholders.'], ['Cash left after interest and loan payments', 'ke', 'Only shareholders get this, so use the return that they want.'], ['Dividends', 'ke', 'They are paid to shareholders and to nobody else.'], ['A value that you do not take net debt off', 'ke', 'Lenders were paid out of the cash flows, so this is equity value already.'], ['A terminal value from a price-to-earnings multiple', 'ke', 'Earnings come after interest, so this is a value of the shares.'], ['The cash a bank can pay out to its owners', 'ke', 'A bank borrows to lend, so its cash before interest means little. You value what owners can take out.'],
];

export const drills: Drill[] = [
  drill('dcf.levered/convert', 'From one cash flow to the other', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level < 3) {
      const c = draw(rng, (r) => ({ flow: r.step(60, 400, 5), debt: r.step(100, 1200, 20), kd: r.pick([0.05, 0.06, 0.08, 0.1]), repaid: r.step(10, 100, 5), fresh: level === 2 ? r.step(10, 120, 5) : 0 }), (c) => { const i = c.debt * c.kd; return whole(i * 0.75) && i * 0.75 + c.repaid < c.flow * 0.8 && c.fresh !== c.repaid && c.repaid < c.debt; }), y = toOwners(c.flow, c.debt, c.debt - c.repaid + c.fresh, c.debt * c.kd), interest = y.interest, after = afterTax(interest, TAX);
      return {
        kind: 'number', prompt: level === 1 ? rng.pick([`${name} made ${$(c.flow)} of unlevered free cash flow. It paid ${$(interest)} of interest and paid back ${$(c.repaid)} of its loans. The tax rate is ${pct(TAX)}. What is left for shareholders?`, `“Unlevered free cash flow at ${name} is ${$(c.flow)}. Interest is ${$(interest)}, and ${$(c.repaid)} of debt comes due this year. Tax is ${pct(TAX)}. What’s the levered number?”`]) : `Turn the unlevered free cash flow of ${name} into levered free cash flow.`,
        show: level === 1 ? undefined : [facts([fact('Unlevered free cash flow', c.flow, 'usdm', 0), fact('Debt at the start of the year', c.debt, 'usdm', 0), fact('Interest rate', pct(c.kd)), fact('Loans paid back', c.repaid, 'usdm', 0), fact('New loans taken', c.fresh, 'usdm', 0), fact('Tax rate', pct(TAX))])],
        fields: [
          blank('after', 'Interest after tax', after, 'usdm', { decimals: 0, traps: [trap(interest, 'That is before tax. Interest lowers the tax bill, and unlevered free cash flow has not counted that.'), trap(interest * TAX, 'That is the tax it saves. Take it off the interest.')] }),
          blank('levered', 'Levered free cash flow', y.flow, 'usdm', { decimals: 0, traps: [
            trap(c.flow - interest - c.repaid + c.fresh, 'You took off all of the interest. It lowers the tax bill, so it costs less than that.'), trap(c.flow - after, level === 1 ? 'You left out the loans it paid back. That cash is gone too.' : 'You left out the loans that came in and went out.'),
            trap(c.flow - after - c.repaid * (1 - TAX) + c.fresh, 'You took tax off the loan payment. Only interest saves tax. Paying back a loan does not.'), level === 2 && trap(c.flow - after - c.repaid, 'You left out the new loans. That is cash coming in.'), level === 2 && trap(c.flow - after + c.repaid - c.fresh, 'You have the loans the wrong way round. New ones bring cash in and payments take it out.'), trap(c.flow + after - c.repaid + c.fresh, 'You added the interest. Going to levered, it comes off.'),
          ] }),
        ],
        hints: ['Go through what lenders take, and what they bring.', `Interest is ${$(interest)}. After the tax it saves, that costs ${$(after)}.`],
        solution: solution(`${$(y.flow)}.`, [
          ...(level === 2 ? [step('Interest for the year.', `${$(c.debt)} * ${pct(c.kd)} = ${$(interest)}`)] : []), step('Unlevered free cash flow was taxed as if there were no interest. So only the interest after tax comes off.', `${$(interest)} * (1 - ${pct(TAX)}) = ${$(after)}`),
          step(level === 1 ? 'Then take off the loans it paid back. That saves no tax.' : 'Then take off the loans it paid back and add the new ones. Neither of them touches tax.', level === 1 ? `${$(c.flow)} - ${$(after)} - ${$(c.repaid)} = ${$(y.flow)}` : `${$(c.flow)} - ${$(after)} - ${$(c.repaid)} + ${$(c.fresh)} = ${$(y.flow)}`),
        ], 'Levered free cash flow is unlevered, less interest after tax, less loans paid back, plus new loans.', `I start from ${$(c.flow)}. Interest after tax is ${$(after)}, because it lowers the tax bill. Then ${$(c.repaid)} goes to paying back loans${level === 2 ? `, and ${$(c.fresh)} of new loans comes in` : ''}. That leaves ${$(y.flow)} for shareholders.`),
        seconds: level === 1 ? 45 : 65,
      };
    }
    const c = draw(rng, (r) => ({ ebit: r.step(60, 400, 4), interest: r.step(8, 60, 4), da: r.step(10, 90, 5), capex: r.step(10, 120, 5), tied: r.step(2, 20, 2), repaid: r.step(10, 60, 5), fresh: r.step(0, 60, 5) }), (c) => { const net = (c.ebit - c.interest) * 0.75, lev = net + c.da - c.capex - c.tied - c.repaid + c.fresh; return whole(net, c.interest * 0.75) && c.interest < 0.4 * c.ebit && lev > 10 && c.capex >= c.da && c.capex <= 1.8 * c.da && c.fresh > 0 && c.fresh !== c.repaid; });
    const net = (c.ebit - c.interest) * (1 - TAX), whole1 = oneYear({ ebitda: c.ebit + c.da, da: c.da, capex: c.capex, tied: c.tied, tax: TAX }).flow, owed = 1000, y = toOwners(whole1, owed, owed - c.repaid + c.fresh, c.interest), flow = roundTo(y.flow, 9);
    return {
      kind: 'number', prompt: rng.pick([`You only have the net income of ${name} and its cash flow statement. Work out both kinds of free cash flow.`, `Start from net income at ${name}. What is levered free cash flow, and what is unlevered?`]),
      show: [facts([fact('Net income', net, 'usdm', 0), fact('Interest expense', c.interest, 'usdm', 0), fact('D&A', c.da, 'usdm', 0), fact('Capital spending', c.capex, 'usdm', 0), fact('Increase in net working capital', c.tied, 'usdm', 0), fact('Loans paid back', c.repaid, 'usdm', 0), fact('New loans taken', c.fresh, 'usdm', 0), fact('Tax rate', pct(TAX))])],
      fields: [
        blank('levered', 'Levered free cash flow', flow, 'usdm', { decimals: 0, traps: [trap(flow - c.interest * 0.75, 'You took interest off again. Net income is after interest already.'), trap(flow + c.repaid - c.fresh, 'You left out the loans. What was paid back is gone, and what was borrowed came in.'), trap(flow + 2 * c.tied, 'An increase in working capital uses cash. Take it off.'), trap(flow - c.da, 'You left out D&A. It lowered profit and used no cash.')] }),
        blank('unlevered', 'Unlevered free cash flow', whole1, 'usdm', { decimals: 0, traps: [trap(flow + c.interest + c.repaid - c.fresh, 'You put back all of the interest. Without it the company would have paid more tax, so only the part after tax comes back.'), trap(flow + c.interest * 0.75, 'You put the interest back and left the loans in. Those are between the company and its lenders too.'), trap(flow, 'That is the levered one.')] }),
      ],
      hints: ['Net income is what is left after interest. So it already belongs to shareholders.', `Before loans, shareholders have ${$(flow + c.repaid - c.fresh)}. For the unlevered number, put back ${$(c.interest)} of interest, less the tax it saved.`],
      solution: solution(`${$(flow)} levered and ${$(whole1)} unlevered.`, [
        step('Net income is after interest, so start there for the shareholders. Put back D&A, take off capital spending and working capital.', `${$(net)} + ${$(c.da)} - ${$(c.capex)} - ${$(c.tied)} = ${$(flow + c.repaid - c.fresh)}`), step('Then the loans.', `${$(flow + c.repaid - c.fresh)} - ${$(c.repaid)} + ${$(c.fresh)} = ${$(flow)}`),
        step('For the unlevered number, leave the loans out and put interest back, after tax.', `${$(flow + c.repaid - c.fresh)} + ${$(c.interest)} * (1 - ${pct(TAX)}) = ${$(whole1)}`),
      ], 'Net income leads to levered free cash flow. For unlevered, take out everything that lenders gave or got.', `Net income is after interest, so with D&A, capital spending, working capital and the loans I get ${$(flow)} for shareholders. To get to the whole company I take the loans out again and put back ${$(c.interest * 0.75)} of interest after tax. That is ${$(whole1)}.`),
      seconds: 110,
    };
  }),

  drill('dcf.levered/route', 'Which cash, which rate, which value', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const cards = draw(rng, (r) => deal(r, BELONGS, { wacc: 3, ke: 3 }), (cs) => cs.filter((x) => /unlevered free|EBIT after tax/i.test(x.text)).length <= 1);
      return {
        kind: 'sort', prompt: rng.pick([`You are valuing ${name}, which has debt. Which rate goes with each of these?`, `Two rates are on your desk for ${name}: WACC and the cost of equity. It has debt, so they are different. Which one does each of these need?`]),
        bins: [{ id: 'wacc', label: 'WACC' }, { id: 'ke', label: 'Cost of equity' }], cards,
        hints: ['Ask who gets the money: everyone, or only the shareholders.', 'If interest has not come off yet, lenders still have a part in it.'],
        solution: solution('Cash for everyone goes with WACC. Cash for shareholders goes with the cost of equity.', cardSteps(cards), 'Match the rate to whoever gets the cash.', 'I ask whose cash it is. Before interest, it belongs to lenders and shareholders, so I use WACC, get enterprise value and take off net debt. After interest and loan payments it belongs to shareholders, so I use the cost of equity and get equity value directly.'),
        seconds: 45,
      };
    }
    // Both routes have to give the same equity, so start from the answer and work back to the cash.
    const c = draw(rng, (r) => { const equity = r.step(200, 2000, 50), debt = r.step(100, 1200, 50), ke = r.pick([0.1, 0.11, 0.12, 0.13, 0.14]), kd = r.pick([0.06, 0.08]), g = level === 2 ? 0 : r.pick([0.02, 0.03]), rate = wacc({ equity, debt, costOfEquity: ke, costOfDebt: kd, tax: TAX }).value; return { equity, debt, ke, kd, g, rate, all: roundTo((equity + debt) * (rate - g), 9) }; }, (c) => c.debt / (c.equity + c.debt) >= 0.2 && c.debt / (c.equity + c.debt) <= 0.5 && c.ke >= c.kd + 0.03 && even(4, c.rate) && whole(c.all, c.debt * c.kd * 0.75, c.debt * c.g) && (level === 3 || Math.min(...gaps(c)) > 0.05 * c.equity));
    const v = valueDcf({ forecast: [c.all], rate: c.rate, terminal: { growth: c.g }, claims: { debt: c.debt } }), o = leveredDcf({ forecast: [c.all], debt: [c.debt, c.debt * (1 + c.g)], interestRate: c.kd, tax: TAX, growth: c.g, costOfEquity: c.ke }), owners = roundTo(o.years[0].flow, 9), int = c.debt * c.kd * (1 - TAX), loans = c.debt * c.g;
    if (level === 2) {
      const all = ways(c), made = rng.pick(all), fine = all[0], others = rng.some(all.filter((x) => x !== made && x !== fine), made === fine ? 3 : 2);
      return {
        kind: 'choice', prompt: `An analyst says the equity of ${name} is worth ${near(made.value)}. The company does not grow, so every value is one year’s cash over a rate. Work it out yourself. How did the analyst get there?`,
        show: [facts([fact('Unlevered free cash flow', c.all, 'usdm', 0), fact('Levered free cash flow', owners, 'usdm', 0), fact('WACC', pct(c.rate)), fact('Cost of equity', pct(c.ke)), fact('Net debt', c.debt, 'usdm', 0)])],
        options: options(made.says, made.why, [...others, ...(made === fine ? [] : [fine])].map((x): [Rich, Rich] => [x.says, `That gives ${near(x.value)}.`])),
        hints: ['Work out the right answer both ways first. They agree.', `Done right it is ${$(c.equity)}. ${made === fine ? 'Compare.' : `The analyst is too ${made.value > c.equity ? 'high' : 'low'}.`}`],
        solution: solution(`${made.says}.${made === fine ? '' : ` Done right, it is ${$(c.equity)}.`}`, [
          step('Everyone’s cash at WACC, less net debt.', `${$(c.all)} / ${pct(c.rate)} - ${$(c.debt)} = ${$(v.equity)}`), step('Shareholders’ cash at the cost of equity. It gives the same.', `${$(owners)} / ${pct(c.ke)} = ${$(o.equity)}`), step(made === fine ? 'That is the analyst’s number, so it holds.' : `The analyst has ${near(made.value)}. ${made.why}`, made === fine ? undefined : made.math),
        ], 'Unlevered cash, WACC, then net debt off. Levered cash, cost of equity, and nothing off.', made === fine ? `I get ${$(c.equity)} both ways: ${$(c.all)} over WACC less net debt, and ${$(owners)} over the cost of equity. So it is right.` : `I get ${$(c.equity)} both ways, and the analyst has ${near(made.value)}. ${made.why}`),
        seconds: 110,
      };
    }
    const given = (x: number) => ({ given: x, unit: 'usdm' as const, decimals: 0 }), money = (x: number, ...traps: (Trap | false)[]) => ask(roundTo(x, 6), 'usdm', { decimals: 0, traps });
    return {
      kind: 'grid', prompt: `Value ${name} twice. It has ${$(c.debt)} of debt at ${pct(c.kd)}. Its cash flow and its debt both grow ${pct(c.g)} a year forever, so each year it borrows a little more. WACC is ${pct(c.rate)}, the cost of equity is ${pct(c.ke)} and the tax rate is ${pct(TAX)}. Do both ways give the same equity value?`,
      head: ['', 'For everyone', 'For shareholders'],
      rows: [
        { label: 'Unlevered free cash flow, next year', cells: [given(c.all), given(c.all)] },
        { label: 'Less: interest after tax', cells: ['', money(int, trap(c.debt * c.kd, 'That is before tax. Interest lowers the tax bill.'))] },
        { label: 'Plus: new loans', cells: ['', money(loans, trap(c.debt, 'That is all of the debt. Only the growth in it is new.'), trap(c.debt * (1 + c.g), 'That is the debt at the end of the year. Only the growth in it is new.'))] },
        { label: 'Cash to value', cells: [given(c.all), money(owners, trap(c.all - int, 'You left out the new loans.'), trap(c.all - int - loans, 'New loans bring cash in. Add them.'))], total: true },
        { label: 'Rate less growth', cells: [ask(c.rate - c.g, 'pct', { decimals: even(3, c.rate - c.g) ? 1 : 2, traps: [trap(c.ke - c.g, 'That is with the cost of equity. Everyone’s cash goes with WACC.'), trap(c.rate, 'Take the growth off.')] }), ask(c.ke - c.g, 'pct', { decimals: 1, traps: [trap(c.rate - c.g, 'That is with WACC. Shareholders’ cash goes with the cost of equity.'), trap(c.ke, 'Take the growth off.')] })] },
        { label: 'Value', cells: [money(v.ev, trap(c.all / c.rate, 'You left out the growth.')), money(o.equity, trap(owners / (c.rate - c.g), 'You used WACC. This cash belongs to shareholders, so use the cost of equity.'), trap(owners / c.ke, 'You left out the growth.'))] },
        { label: 'Less: debt', cells: [given(c.debt), ''] },
        { label: 'Equity value', cells: [money(v.equity, trap(v.ev, 'That is enterprise value. Take off the debt.')), money(o.equity, trap(o.equity - c.debt, 'You took off the debt. Lenders were already paid out of this cash.'))], total: true },
      ],
      hints: ['On the left, lenders are paid at the end, when you take off the debt. On the right, they are paid out of the cash.', `Interest after tax is ${$(int)}, and debt grows by ${$(loans)}.`],
      solution: solution(`Yes. Both give ${$(c.equity)}.`, [
        step('For everyone: cash over WACC less growth, and then the debt comes off.', `${$(c.all)} / (${pct(c.rate)} - ${pct(c.g)}) = ${near(v.ev)}, ${near(v.ev)} - ${$(c.debt)} = ${$(c.equity)}`), step('For shareholders: take off interest after tax.', `${$(c.debt)} * ${pct(c.kd)} * (1 - ${pct(TAX)}) = ${$(int)}`), step('Debt grows with the company, and that brings in cash.', `${$(c.debt)} * ${pct(c.g)} = ${$(loans)}`),
        step('What is left is theirs.', `${$(c.all)} - ${$(int)} + ${$(loans)} = ${$(owners)}`), step('Divide by the cost of equity less growth. Nothing comes off after that.', `${$(owners)} / (${pct(c.ke)} - ${pct(c.g)}) = ${$(c.equity)}`),
      ], 'Both ways give the same equity value when the weights in WACC match the values you end up with.', `They match, at ${$(c.equity)}. Unlevered, I use WACC and take off ${$(c.debt)} of debt at the end. Levered, the lenders are paid along the way, so I use the cost of equity and take nothing off. It only works because the debt in WACC is the debt it really has: ${$(c.debt)} out of ${near(v.ev)}.`),
      seconds: 180,
    };
  }),

  drill('dcf.levered/shield', 'What the tax saving is worth', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const c = draw(rng, (r) => ({ base: r.step(400, 4000, 100), debt: r.step(80, 1600, 40), kd: r.pick([0.05, 0.06, 0.08]) }), (c) => c.debt / c.base >= 0.15 && c.debt / c.base <= 0.5 && whole(c.debt * c.kd * TAX * 10, c.debt * TAX)), a = apv({ forecast: [c.base * 0.1], unleveredCost: 0.1, debt: [c.debt], interestRate: c.kd, tax: TAX, growth: 0 }), saved = a.shields[0].shield;
      return {
        kind: 'number', prompt: rng.pick([`With no debt, ${name} would be worth ${$(c.base)}. It borrows ${$(c.debt)} at ${pct(c.kd)} and keeps that loan forever. The tax rate is ${pct(TAX)}. Interest can be deducted. How much does that add to the value of the whole company?`, `${name} would be worth ${$(c.base)} without debt. Its owners take out a loan of ${$(c.debt)} at ${pct(c.kd)} that is never paid back, and the tax rate is ${pct(TAX)}. What are the tax savings worth, and what is the whole company worth now?`]),
        fields: [
          blank('saved', 'Tax saved each year', saved, 'usdm', { decimals: 1, traps: [trap(c.debt * c.kd, 'That is the interest. It saves only the tax on it.'), trap(c.debt * c.kd * (1 - TAX), 'That is what the interest costs after tax. The question asks what it saves.')] }),
          blank('worth', 'Those savings, worth today', a.shieldValue, 'usdm', { decimals: 0, traps: [trap(c.debt * (1 - TAX), 'You used one less the tax rate. The savings come from the tax rate itself.'), trap(saved * 5, 'That adds up five years. The loan stays forever.'), trap(c.debt, 'That is the loan. Only the tax on its interest is saved.')] }),
          blank('ev', 'Enterprise value with the debt', a.ev, 'usdm', { decimals: 0, traps: [trap(c.base + c.debt, 'You added the loan. Borrowing adds no value by itself. Only the tax it saves does.'), trap(c.base - c.debt + a.shieldValue, 'That is close to equity value. Enterprise value is before the debt comes off.')] }),
        ],
        hints: ['How much less tax does it pay every year because of the interest?', `${$(saved)} a year, forever. It is about as safe as the loan, so divide by the loan’s ${pct(c.kd)}.`],
        solution: solution(`The savings are worth ${$(a.shieldValue)}, and the company ${$(a.ev)}.`, [step('Interest comes off profit before tax, so it saves tax every year.', `${$(c.debt)} * ${pct(c.kd)} * ${pct(TAX)} = ${$(saved)}`), step('The savings last as long as the loan and are about as safe. So divide by its interest rate.', `${$(saved)} / ${pct(c.kd)} = ${$(a.shieldValue)}`), step('The interest rate cancels out, so it is just the tax rate times the debt.', `${pct(TAX)} * ${$(c.debt)} = ${$(a.shieldValue)}`), step('Add that to the value without debt.', `${$(c.base)} + ${$(a.shieldValue)} = ${$(a.ev)}`)], 'For a loan that is never paid back, the tax savings are worth the tax rate times the debt.', `Interest saves ${$(saved)} of tax a year. Forever, that is worth ${$(a.shieldValue)}, or ${pct(TAX)} of the loan. So the company goes from ${$(c.base)} to ${$(a.ev)}. That leaves out the risk that too much debt gets it into trouble.`),
        seconds: 75,
      };
    }
    const c = draw(rng, (r) => { const n = 3, debt = r.step(120, 1200, 60); return { n, debt, kd: r.pick([0.05, 0.06, 0.08, 0.1]), base: r.step(500, 4000, 100) }; }, (c) => c.debt / c.base >= 0.2 && c.debt / c.base <= 0.6 && even(1, (c.debt / 3) * c.kd * TAX) && [[3, 2, 1].map((left, k) => ((c.debt * left) / 3) * c.kd * TAX / (1 + c.kd) ** (k + 1))].every((parts) => addsUp(2, sum(parts), ...parts))), path = [c.debt, (c.debt * 2) / 3, c.debt / 3, 0], a = apv({ forecast: [c.base * 0.1, c.base * 0.1, c.base * 0.1], unleveredCost: 0.1, debt: path, interestRate: c.kd, tax: TAX, growth: 0 }), forever = c.debt * TAX;
    return {
      kind: 'grid', prompt: `With no debt, ${name} would be worth ${$(c.base)}. It borrows ${$(c.debt)} at ${pct(c.kd)} and pays back a third at the end of each year. The tax rate is ${pct(TAX)}. What are the tax savings worth, at the loan’s interest rate, and what is the whole company worth?`,
      head: ['', 'Tax saved', 'Worth today'],
      rows: [
        ...a.shields.map((s) => ({ label: `Year ${s.year}, owing ${$(s.opening)}`, cells: [ask(roundTo(s.shield, 9), 'usdm', { decimals: 1, traps: [trap(s.interest, 'That is the interest. It saves only the tax on it.'), trap(s.interest * (1 - TAX), 'That is what the interest costs after tax. The question asks what it saves.'), s.year > 1 && trap(c.debt * c.kd * TAX, 'That is on the whole loan. Part of it has been paid back.')] }), ask(s.present, 'usdm', { decimals: 1, traps: [trap(s.shield, 'Bring it back to today.')] })] })),
        { label: 'Tax savings', cells: ['', ask(a.shieldValue, 'usdm', { decimals: 1, traps: [trap(sum(a.shields.map((s) => s.shield)), 'You added the savings without discounting them.'), trap(forever, 'That is for a loan that is never paid back. This one is gone in three years.')] })], total: true },
        { label: 'Company, with the debt', cells: ['', ask(a.ev, 'usdm', { decimals: 0, traps: [trap(c.base + c.debt, 'You added the loan. Only the tax it saves adds value.')] })], total: true },
      ],
      hints: ['Interest is charged on what is owed at the start of each year.', `In year one that is ${pct(c.kd)} of ${$(c.debt)}. A quarter of the interest is tax that it does not pay.`],
      solution: solution(`${cents(a.shieldValue)} of tax savings, so the company is worth about ${near(a.ev)}.`, [
        step('Interest is on the debt at the start of each year.', a.shields.map((s) => `${$(s.opening)} * ${pct(c.kd)} = ${$(roundTo(s.interest, 6))}`).join(', ')), step('A quarter of that is tax it does not have to pay.', a.shields.map((s) => `${$(roundTo(s.interest, 6))} * ${pct(TAX)} = ${$(roundTo(s.shield, 6))}`).join(', ')), step(`Discount the savings at the loan’s ${pct(c.kd)}, because they are about as safe as the loan.`, a.shields.map((s) => `${$(roundTo(s.shield, 6))} / (1 + ${pct(c.kd)})^${s.year} = ${cents(s.present)}`).join(', ')),
        step('Add them up.', `${plus(a.shields.map((s) => roundTo(s.present, 2)), cents)} = ${cents(a.shieldValue)}`), step('Put that on top of the value without debt.', `${$(c.base)} + ${cents(a.shieldValue)} = ${cents(a.ev)}`), step(`If the loan stayed forever, the savings would be worth ${pct(TAX)} of ${$(c.debt)}, or ${$(forever)}. It is gone in three years, so they are worth far less.`),
      ], 'Value the company without debt, then add the tax savings year by year. This is adjusted present value, or APV.', `I value the company without debt at ${$(c.base)} and add the tax that interest saves. The loan shrinks every year, so the savings do too, and they come to ${cents(a.shieldValue)} today. That makes about ${near(a.ev)}. This is APV, and it fits when debt is paid down on a schedule, because WACC would have to change every year. It still leaves out the risk that too much debt gets the company into trouble.`),
      seconds: 170,
    };
  }),
];

interface Case { equity: number; debt: number; ke: number; g: number; rate: number; all: number }
/** The right way to an equity value and four wrong ones, for a company that does not grow. The first is right. */
function ways(c: Case): { says: Rich; value: number; why: Rich; math?: string }[] {
  const owners = c.equity * c.ke, w = pct(c.rate), k = pct(c.ke);
  return [
    { says: 'Nothing wrong. It is right', value: c.equity, why: 'Unlevered cash at WACC less net debt gives this, and so does levered cash at the cost of equity.' },
    { says: 'Levered cash at the cost of equity, and then took off net debt', value: c.equity - c.debt, why: 'Lenders were already paid out of levered cash. Taking off net debt pays them twice, so the value is too low.', math: `${$(owners)} / ${k} - ${$(c.debt)} = ${near(c.equity - c.debt)}` },
    { says: 'Levered cash at WACC, and then took off net debt', value: owners / c.rate - c.debt, why: 'There are two mistakes. Levered cash needs the cost of equity, and WACC is lower, which makes the value too high. Taking off net debt then pays the lenders twice, which makes it too low.', math: `${$(owners)} / ${w} - ${$(c.debt)} = ${near(owners / c.rate - c.debt)}` },
    { says: 'Unlevered cash at the cost of equity, and then took off net debt', value: c.all / c.ke - c.debt, why: 'Part of this cash belongs to lenders, who want less than shareholders do. The rate is too high, so the value is too low.', math: `${$(c.all)} / ${k} - ${$(c.debt)} = ${near(c.all / c.ke - c.debt)}` },
    { says: 'Unlevered cash at WACC, and forgot to take off net debt', value: c.all / c.rate, why: 'That is enterprise value. Lenders still have to get their part, so as an equity value it is too high.', math: `${$(c.all)} / ${w} = ${near(c.all / c.rate)}` },
  ];
}
/** How far apart those five are. */
function gaps(c: Case): number[] {
  const v = ways(c).map((x) => x.value);
  return v.flatMap((x, i) => v.slice(i + 1).map((y) => Math.abs(x - y)));
}
