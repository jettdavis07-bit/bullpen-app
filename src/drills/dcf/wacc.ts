/** WACC: the blend itself, which weights to use, what moves it, and how to tell that one is wrong. */
import { cap } from '~/core/fmt';
import { median, mean, roundTo, sum } from '~/core/num';
import { annuity, growthFactor, perpetuity } from '~/finance/tvm';
import { afterTax, capm, costOfEquity, wacc, type WaccInput } from '~/finance/wacc';
import { companyName, companyNames, drill, fact, facts, options, solution, step, trap, type Drill, type Rich, type Step, type Trap } from '~/drills/kit';
import { $, addsUp, alike, ask, blank, draw, even, num, pct, points, ps, whole } from './_kit';

const TAX = 0.25;
const FORGOT_TAX = 'You used the cost of debt before tax. Interest lowers the tax bill, so a loan costs the company less than its interest rate.';
const SWAPPED = 'You gave the equity’s share to the debt and the debt’s share to the equity.';
/** A rate, asked for with as many decimals as it has. */
const rate = (id: string, label: string, x: number, traps: (Trap | false)[]) => blank(id, label, x, 'pct', { decimals: even(3, x) ? 1 : 2, traps });
const cell = (x: number, ...traps: (Trap | false)[]) => ask(x, 'pct', { decimals: even(3, x) ? 1 : 2, traps });
/** The two parts of WACC, as printed, add up to the WACC that is printed. */
const tidy = (debt: number, ke: number, after: number): boolean => addsUp(4, (1 - debt) * ke + debt * after, (1 - debt) * ke, debt * after);
const works = (i: WaccInput): Step[] => wacc(i).steps.map((s) => step(s.say, s.math));
/** What common slips make of a blend of debt and equity. */
const blendTraps = (d: number, ke: number, kd: number): Trap[] => {
  const after = afterTax(kd, TAX);
  return [
    trap((1 - d) * ke + d * kd, FORGOT_TAX), trap(d * ke + (1 - d) * after, SWAPPED),
    trap((ke + after) / 2, 'That is a plain average. The larger part of the money has to count for more.'),
    trap(((1 - d) * ke + d * kd) * (1 - TAX), 'You took tax off the cost of equity as well. Dividends are paid after tax and save nothing.'),
    trap((1 - d) * ke, 'That is only what the equity adds. The debt has a part too.'), trap(d * after, 'That is only what the debt adds. The equity has a part too.'),
  ];
};
const spoken = (d: number, ke: number, kd: number): string => `Equity is ${pct(1 - d)} of the value at ${pct(ke)}, which is ${pct((1 - d) * ke)}. Debt is ${pct(d)} at ${pct(kd)}, or ${pct(afterTax(kd, TAX))} after tax, which is ${pct(d * afterTax(kd, TAX))}.`;

/** The inputs of a blend, for questions about what moves it. */
interface Inputs { riskFree: number; beta: number; premium: number; lenders: number; debt: number; tax: number }
const blendOf = (i: Inputs): number => wacc({ equity: 1 - i.debt, debt: i.debt, costOfEquity: costOfEquity(i), costOfDebt: i.lenders, tax: i.tax }).value;
/** Lenders ask for more than the government pays, and shareholders for more than lenders. */
const priced = (i: Inputs): boolean => i.lenders >= i.riskFree + 0.01 && costOfEquity(i) >= i.lenders + 0.01;
const from = (a: number, b: number, write: (x: number) => string): string => `from ${write(a)} to ${write(b)}`;

/** One thing that happens, as it is said, and the inputs after it. */
const EVENTS: ((i: Inputs, up: 1 | -1, r: { beta: number; premium: number }) => { says: string; then: Inputs; why: string })[] = [
  (i, up) => ({ says: `Treasury yields ${up > 0 ? 'rise' : 'fall'} by one point, and lenders ${up > 0 ? 'pass it on' : 'follow'}`, then: { ...i, riskFree: i.riskFree + up * 0.01, lenders: i.lenders + up * 0.01 }, why: 'Equity moves by the full point. Debt moves by a point before tax, and less after it.' }),
  (i, up) => ({ says: `Lenders want one point ${up > 0 ? 'more' : 'less'}, and nothing else changes`, then: { ...i, lenders: i.lenders + up * 0.01 }, why: 'Only the debt moves. Take the tax off the point, then take debt’s share of it.' }),
  (i, up, r) => ({ says: `The equity risk premium goes ${from(i.premium, i.premium + up * r.premium, pct)}`, then: { ...i, premium: i.premium + up * r.premium }, why: 'Beta multiplies the change, and then equity’s share does.' }),
  (i, up, r) => ({ says: `Its beta goes ${from(i.beta, i.beta + up * r.beta, num)}`, then: { ...i, beta: i.beta + up * r.beta }, why: 'The premium multiplies the change in beta, and then equity’s share does.' }),
  (i, up) => ({ says: `The tax rate goes ${from(i.tax, i.tax - up * 0.05, pct)}`, then: { ...i, tax: i.tax - up * 0.05 }, why: 'Only the debt is touched, through the tax that its interest saves.' }),
];

export const drills: Drill[] = [
  drill('dcf.wacc/blend', 'Work out WACC', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const c = draw(rng, (r) => ({ d: r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), ke: r.step(0.09, 0.15, 0.005), kd: r.pick([0.06, 0.06, 0.08, 0.1]) }), (c) => c.ke >= c.kd + 0.02 && even(3, (1 - c.d) * c.ke + c.d * c.kd * 0.75) && tidy(c.d, c.ke, c.kd * 0.75)), after = afterTax(c.kd, TAX), i: WaccInput = { equity: 1 - c.d, debt: c.d, costOfEquity: c.ke, costOfDebt: c.kd, tax: TAX }, w = wacc(i);
      return {
        kind: 'number', prompt: rng.pick([
          `${pct(1 - c.d)} of what ${name} is worth belongs to shareholders, who want ${pct(c.ke)} a year. Lenders hold the other ${pct(c.d)} and charge ${pct(c.kd)}. The tax rate is ${pct(TAX)}. What is WACC?`,
          `“${name} is ${pct(c.d)} debt and ${pct(1 - c.d)} equity. Debt costs ${pct(c.kd)}, equity costs ${pct(c.ke)}, and tax is ${pct(TAX)}. What’s the WACC?”`,
          `Lenders charge ${name} ${pct(c.kd)}, and its shareholders expect ${pct(c.ke)}. By value it is ${pct(c.d)} debt. The tax rate is ${pct(TAX)}. Work out its WACC.`,
        ]),
        fields: [rate('after', 'Cost of debt after tax', after, [trap(c.kd, 'That is before tax. Interest lowers the tax bill.'), trap(c.kd * TAX, 'That is the tax it saves. Take it off the interest rate.')]), rate('wacc', 'WACC', w.value, blendTraps(c.d, c.ke, c.kd))],
        hints: ['Interest is deducted before tax is worked out. So what does a loan really cost?', `Debt costs ${pct(after)} after tax. Take ${pct(c.d)} of that and ${pct(1 - c.d)} of ${pct(c.ke)}.`],
        solution: solution(`WACC is ${pct(w.value)}.`, works(i), 'Each cost times its share of the value, with tax taken off the debt and off nothing else.', `${spoken(c.d, c.ke, c.kd)} Together that is a WACC of ${pct(w.value)}.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const c = draw(rng, (r) => { const price = r.step(10, 60, 5), shares = r.step(20, 100, 5), share = r.pick([0.2, 0.25, 0.3, 0.4]); return { price, shares, share, debt: (price * shares * share) / (1 - share), riskFree: r.pick([0.04, 0.045]), beta: r.step(0.8, 1.6, 0.1), premium: r.pick([0.05, 0.055, 0.06]), kd: r.pick([0.06, 0.07, 0.08]) }; }, (c) => { const ke = costOfEquity(c); return whole(c.debt / 10) && even(3, ke) && even(4, (1 - c.share) * ke + c.share * c.kd * 0.75) && tidy(c.share, ke, c.kd * 0.75) && ke >= c.kd + 0.015; });
      const equity = c.price * c.shares, ke = capm(c), i: WaccInput = { equity, debt: c.debt, costOfEquity: ke.value, costOfDebt: c.kd, tax: TAX }, w = wacc(i), e = equity / (equity + c.debt);
      return {
        kind: 'number', prompt: rng.pick([`Put a WACC together for ${name} from these numbers.`, `Your associate wants a discount rate for ${name}, and this is all there is. What is WACC?`, `You are setting up a DCF of ${name}. Work out the cost of equity first, then the weights, then WACC.`]),
        show: [facts([fact('Share price', c.price, 'ps', 0), fact('Diluted shares', c.shares, 'shares', 0), fact('Debt', c.debt, 'usdm', 0), fact('Risk-free rate', pct(c.riskFree)), fact('Beta', num(c.beta)), fact('Equity risk premium', pct(c.premium)), fact('Interest rate on new debt', pct(c.kd)), fact('Tax rate', pct(TAX))])],
        fields: [
          rate('ke', 'Cost of equity', ke.value, [trap((c.riskFree + c.premium) * c.beta, 'You multiplied beta by the whole return on the market. It only goes on the premium.'), trap(c.riskFree + c.beta * (c.premium - c.riskFree), 'You took the risk-free rate off the premium. The premium is already what shares pay above it.'), trap(c.riskFree + c.premium, 'You left out beta.')]),
          rate('share', 'Equity, share of the value', e, [trap(c.debt / (equity + c.debt), 'That is debt’s share.'), trap(1 - c.debt / equity, 'You divided the debt by the equity. Divide each part by the two together.')]),
          rate('wacc', 'WACC', w.value, blendTraps(c.share, ke.value, c.kd)),
        ],
        hints: ['The weights are market values. For the equity, that is price times shares.', `The shares are worth ${$(equity)}, and with the debt that makes ${$(equity + c.debt)}. The cost of equity is ${pct(ke.value)}.`],
        solution: solution(`WACC is ${pct(w.value)}.`, [...ke.steps.map((s) => step(s.say, s.math)), step('The equity counts at what it is worth in the market.', `${ps(c.price)} * ${c.shares}m = ${$(equity)}`), step('Its share of the two together.', `${$(equity)} / (${$(equity)} + ${$(c.debt)}) = ${pct(e)}`), ...works(i)], 'Cost of equity from CAPM, weights from market values, and tax off the debt.', `CAPM gives a cost of equity of ${pct(ke.value)}: ${pct(c.riskFree)} plus ${num(c.beta)} times ${pct(c.premium)}. ${spoken(c.share, ke.value, c.kd)} WACC is ${pct(w.value)}.`),
        seconds: 120,
      };
    }
    const c = draw(rng, (r) => { const total = r.step(400, 2000, 100), d = r.pick([0.2, 0.25, 0.3, 0.35, 0.4]), p = r.pick([0.05, 0.1, 0.15]), par = 100, paid = r.pick([5, 6, 7, 8]), price = r.pick([80, 100, 125, 62.5, 50]); return { equity: total * (1 - d - p), debt: total * d, preferred: total * p, d, p, par, paid, price, ke: r.step(0.1, 0.15, 0.005), kd: r.pick([0.06, 0.07, 0.08]) }; }, (c) => { const kp = c.paid / c.price; return whole(c.equity, c.debt, c.preferred) && c.price !== c.par && kp > c.kd && kp >= 0.055 && kp <= c.ke - 0.015 && c.ke >= c.kd + 0.02 && even(4, c.d * c.kd * 0.75, c.p * kp, (1 - c.d - c.p) * c.ke, kp); });
    const kp = c.paid / c.price, i: WaccInput = { equity: c.equity, debt: c.debt, preferred: c.preferred, costOfEquity: c.ke, costOfDebt: c.kd, costOfPreferred: kp, tax: TAX }, w = wacc(i), total = c.equity + c.debt + c.preferred, [E, D, P] = w.parts;
    const share = (p: typeof E) => cell(p.weight, p !== E && trap(p.amount / c.equity, 'You divided by the equity. Divide by everything together.'));
    return {
      kind: 'grid', prompt: `${name} is paid for in three ways. Shareholders want ${pct(c.ke)}. New debt would cost ${pct(c.kd)} before tax. Its preferred stock was sold at ${ps(c.par)} a share, pays ${ps(c.paid)} a year, and trades at ${ps(c.price)} today. The tax rate is ${pct(TAX)}. The table says what each part is worth today. Find WACC.`,
      head: ['', 'Share', 'Cost after tax'],
      rows: [
        { label: `Equity, ${$(c.equity)}`, cells: [share(E), { given: c.ke, unit: 'pct', decimals: 1 }] },
        { label: `Debt, ${$(c.debt)}`, cells: [share(D), cell(D.cost, trap(c.kd, 'That is before tax. Interest lowers the tax bill.'))] },
        { label: `Preferred stock, ${$(c.preferred)}`, cells: [share(P), cell(kp, trap(c.paid / c.par, `That is the dividend over the ${ps(c.par)} it was sold for. Somebody who buys it today pays ${ps(c.price)}.`), trap(kp * (1 - TAX), 'You took tax off it. A preferred dividend is paid after tax, so it saves none.'))] },
        { label: 'WACC', cells: ['', cell(w.value, trap(E.adds + D.weight * c.kd + P.adds, FORGOT_TAX), trap(E.adds + D.adds, 'You left out the preferred stock.'), trap(E.adds + D.adds + P.adds * (1 - TAX), 'You took tax off the preferred dividend. It saves none.'), trap((c.ke + D.cost + kp) / 3, 'That is a plain average of the three costs. Weigh them by their shares.'))], total: true },
      ],
      hints: ['Preferred stock costs what a new buyer would earn: the dividend over today’s price.', `Preferred costs ${pct(kp)}, with nothing off for tax. Debt costs ${pct(D.cost)} after tax.`],
      solution: solution(`WACC is ${pct(w.value)}.`, [step('A new buyer of the preferred gets the dividend for today’s price, so that is its cost.', `${ps(c.paid)} / ${ps(c.price)} = ${pct(kp)}`), step('Each share is that part over everything together.', w.parts.map((p) => `${$(p.amount)} / ${$(total)} = ${pct(p.weight)}`).join(', ')), ...works(i)], 'Preferred stock gets its own weight and its own cost, with no tax taken off.', `Preferred gets its own weight, ${pct(P.weight)}, at ${pct(kp)}, which is the dividend over today’s price. There is no tax to take off, because a preferred dividend is not deductible. With equity adding ${pct(E.adds)} and debt ${pct(D.adds)}, WACC is ${pct(w.value)}.`),
      seconds: 190,
    };
  }),

  drill('dcf.wacc/market', 'Market value or book value', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const c = draw(rng, (r) => { const price = r.step(8, 60, 2), shares = r.step(10, 100, 5), d = r.pick([0.2, 0.25, 0.3, 0.4]), booked = r.pick([0.5, 0.6, 0.4, 0.8]); const debt = (price * shares * d) / (1 - d); return { price, shares, d, debt, booked, book: (debt * (1 - booked)) / booked, ke: r.step(0.1, 0.14, 0.005), after: r.pick([0.045, 0.05, 0.06]) }; }, (c) => whole(c.debt, c.book) && c.debt >= 40 && c.book >= 20 && c.booked >= c.d + 0.15 && even(4, (1 - c.d) * c.ke + c.d * c.after));
      const equity = c.price * c.shares, right = wacc({ equity, debt: c.debt, costOfEquity: c.ke, costOfDebt: c.after, tax: 0 }), wrong = wacc({ equity: c.book, debt: c.debt, costOfEquity: c.ke, costOfDebt: c.after, tax: 0 });
      return {
        kind: 'number', prompt: rng.pick([`You need the weights for the WACC of ${name}. You have its balance sheet and its share price. What is WACC?`, `Two numbers claim to be the equity of ${name}. Pick one, and work out WACC.`, `A trainee took the weights for the WACC of ${name} straight off the balance sheet and got ${pct(wrong.value)}. What should it be?`]),
        show: [facts([fact('Debt on the balance sheet', c.debt, 'usdm', 0), fact('Equity on the balance sheet', c.book, 'usdm', 0), fact('Share price', c.price, 'ps', 0), fact('Diluted shares', c.shares, 'shares', 0), fact('Cost of equity', pct(c.ke)), fact('Cost of debt, after tax', pct(c.after))])],
        fields: [
          rate('debt', 'Debt, share of the value', c.d, [trap(c.booked, 'That uses the equity on the balance sheet. Shareholders want their return on what the shares are worth today.'), trap(1 - c.d, 'That is the equity’s share.'), trap(c.debt / equity, 'You divided by the equity alone. Divide by debt and equity together.')]),
          rate('wacc', 'WACC', right.value, [trap(wrong.value, 'That uses the equity on the balance sheet, which puts too much cheap debt into the mix.'), trap(c.d * c.ke + (1 - c.d) * c.after, SWAPPED), trap((c.ke + c.after) / 2, 'That is a plain average. The larger part has to count for more.'), trap((1 - c.d) * c.ke + c.d * c.after * (1 - TAX), 'The cost of debt you were given is after tax already.')]),
        ],
        hints: ['Ask a shareholder what return they want, and they think of what the shares would sell for today.', `The shares are worth ${ps(c.price)} times ${c.shares}m, or ${$(equity)}. The balance sheet says ${$(c.book)}.`],
        solution: solution(`WACC is ${pct(right.value)}.`, [step('Shareholders own what the shares are worth today.', `${ps(c.price)} * ${c.shares}m = ${$(equity)}`), step('A healthy company’s debt is worth about what it owes, so the balance sheet will do for that.', `${$(c.debt)} / (${$(c.debt)} + ${$(equity)}) = ${pct(c.d)}`), step('Weigh the two costs.', `${pct(1 - c.d)} * ${pct(c.ke)} + ${pct(c.d)} * ${pct(c.after)} = ${pct(right.value)}`), step(`With the ${$(c.book)} from the balance sheet, debt would look like ${pct(c.booked)} of the money and WACC would come out at ${pct(wrong.value)}. Every value you work out with that is too high.`)], 'Weights are market values, above all for the equity.', `I use market values. The shares are worth ${$(equity)}, and the ${$(c.book)} on the balance sheet is what was paid in plus the profits that were kept. So debt is ${pct(c.d)} of the total and WACC is ${pct(right.value)}. With book weights it would have been ${pct(wrong.value)}, and the company would have looked worth more than it is.`),
        seconds: 80,
      };
    }
    // The price of a bond has to fit its coupon, its yield and the years it has left.
    const c = draw(rng, (r) => { const coupon = r.pick([0.03, 0.04, 0.05, 0.06]), yields = r.pick([0.07, 0.08, 0.09, 0.1, 0.11, 0.12]), years = r.int(3, 10), exact = annuity(coupon * 100, yields, years) + 100 / growthFactor(yields, years), cents = Math.round(exact), owed = r.step(200, 1000, 50), d = r.pick([0.2, 0.25, 0.3, 0.4]), shares = r.step(20, 120, 10), worth = (owed * cents) / 100; return { coupon, yields, years, exact, cents, owed, d, shares, worth, price: (worth * (1 - d)) / d / shares, ke: yields + r.pick([0.03, 0.035, 0.04, 0.05]) }; }, (c) => Math.abs(c.exact - c.cents) < 0.12 && c.cents >= 68 && c.cents <= 92 && whole(c.worth) && even(1, c.price * 5) && whole(c.price * 2) && c.price >= 5 && c.price <= 90 && even(4, (1 - c.d) * c.ke + c.d * c.yields * 0.75, c.yields * 0.75) && tidy(c.d, c.ke, c.yields * 0.75));
    const equity = c.price * c.shares, i: WaccInput = { equity, debt: c.worth, costOfEquity: c.ke, costOfDebt: c.yields, tax: TAX }, w = wacc(i), at = (debt: number, kd: number) => wacc({ ...i, debt, costOfDebt: kd }).value;
    return {
      kind: 'number', prompt: `Years ago ${name} sold ${$(c.owed)} of bonds with a ${pct(c.coupon)} coupon. They have ${c.years} years left and trade at ${c.cents} cents on the dollar, which is a yield of ${pct(c.yields)}. What is WACC today?`,
      show: [facts([fact('Bonds, amount owed', c.owed, 'usdm', 0), fact('Share price', c.price, 'ps'), fact('Diluted shares', c.shares, 'shares', 0), fact('Cost of equity', pct(c.ke)), fact('Tax rate', pct(TAX))])],
      fields: [
        blank('worth', 'What the bonds are worth today', c.worth, 'usdm', { decimals: 0, traps: [trap(c.owed, `That is what it owes. A buyer of these bonds pays ${c.cents} cents for each dollar.`)] }),
        rate('after', 'Cost of debt after tax', c.yields * (1 - TAX), [trap(c.coupon * (1 - TAX), 'That is the coupon, agreed years ago. Lenders want the yield now.'), trap(c.coupon, 'That is the coupon, and before tax. Use the yield, and take the tax off.'), trap(c.yields, 'That is before tax.')]),
        rate('wacc', 'WACC', w.value, [trap(at(c.owed, c.yields), 'You counted the bonds at what is owed. Their weight is what they are worth today.'), trap(at(c.worth, c.coupon), 'You used the coupon. New lenders would want the yield.'), trap(at(c.owed, c.coupon), 'You used what is owed and the coupon. Both are from years ago. Use today’s price and today’s yield.'), trap(at(c.worth, c.yields / (1 - TAX)), FORGOT_TAX)]),
      ],
      hints: ['WACC is about today: what each part is worth now, and what each group wants now.', `The bonds are worth ${$(c.worth)} and the shares ${$(equity)}.`],
      solution: solution(`WACC is ${pct(w.value)}.`, [step(`The bonds trade at ${c.cents} cents on the dollar.`, `${$(c.owed)} * ${num(c.cents / 100)} = ${$(c.worth)}`), step('The shares count at what they trade for.', `${ps(c.price)} * ${c.shares}m = ${$(equity)}`), step('New lenders would want the yield. Take the tax off it.', `${pct(c.yields)} * (1 - ${pct(TAX)}) = ${pct(c.yields * (1 - TAX))}`), step('Debt’s share of the value.', `${$(c.worth)} / (${$(c.worth)} + ${$(equity)}) = ${pct(c.d)}`), ...works(i)], 'Use today’s price for the weight of the debt and today’s yield for its cost. The coupon is history.', `The coupon tells me what lenders wanted years ago. Today they want ${pct(c.yields)}, which is ${pct(c.yields * (1 - TAX))} after tax. At ${c.cents} cents on the dollar the bonds are worth ${$(c.worth)}, against ${$(equity)} of equity, so debt is ${pct(c.d)}. That makes WACC ${pct(w.value)}.`),
      seconds: 140,
    };
  }),

  drill('dcf.wacc/target', 'Weights from similar companies', [2, 3], (rng, level) => {
    const count = level === 2 ? 3 : 5, [name, ...peers] = alike(rng, count + 1, rng.pick(['industrial', 'consumer', 'health', 'services'] as const));
    const c = draw(rng, (r) => { const shares = level === 2 ? r.some([0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4], 3) : r.shuffle([...r.some([0.1, 0.15, 0.2, 0.25, 0.3, 0.35], 4), r.pick([0.6, 0.65, 0.7])]); return { shares, totals: shares.map(() => r.step(400, 4000, 100)), ke: r.step(0.1, 0.14, 0.005), kd: r.pick([0.06, 0.07, 0.08]), own: r.pick([0.02, 0.05]) }; }, (c) => { const d = median(c.shares); return whole(...c.totals.map((v, i) => v * c.shares[i])) && c.ke >= c.kd + 0.02 && even(4, (1 - d) * c.ke + d * c.kd * 0.75) && tidy(d, c.ke, c.kd * 0.75) && Math.abs(mean(c.shares) - d) > (level === 3 ? 0.03 : -1); });
    const d = roundTo(median(c.shares), 9), avg = mean(c.shares), i: WaccInput = { equity: 1 - d, debt: d, costOfEquity: c.ke, costOfDebt: c.kd, tax: TAX }, w = wacc(i), at = (x: number) => wacc({ ...i, equity: 1 - x, debt: x }).value, odd = c.shares.indexOf(Math.max(...c.shares)), debts = c.totals.map((v, k) => roundTo(v * c.shares[k], 6));
    return {
      kind: 'grid', prompt: `${level === 2 ? `${name} is private, so nobody can see what its equity is worth. Take the weights for its WACC from three listed companies in the same business.` : `${name} has just paid off most of its loans, and debt is only ${pct(c.own)} of its value this month. You want a WACC that fits the years ahead, so you look at five listed companies in the same business.`} Its shareholders would want ${pct(c.ke)}, new debt would cost ${pct(c.kd)} before tax, and the tax rate is ${pct(TAX)}. Use the median.`,
      head: ['', 'Debt', 'Equity', 'Share of debt'],
      rows: [
        ...peers.map((p, k) => ({ label: p, cells: [{ given: debts[k], unit: 'usdm' as const, decimals: 0 }, { given: c.totals[k] - debts[k], unit: 'usdm' as const, decimals: 0 }, cell(c.shares[k], trap(debts[k] / (c.totals[k] - debts[k]), 'That is debt over equity. A weight is debt over the two together.'), trap(1 - c.shares[k], 'That is the equity’s share.'))] })),
        { label: 'Median', cells: ['', '', cell(d, trap(avg, `That is the average. ${level === 3 ? `${peers[odd]} pulls it up all by itself.` : 'The median is the middle one.'}`))], total: true },
        { label: `WACC of ${name}`, cells: ['', '', cell(w.value, ...blendTraps(d, c.ke, c.kd), trap(at(avg), 'You used the average weight. The question asks for the median.'), level === 3 && trap(at(c.own), `You used the debt it has this month. That is an accident of timing, and the WACC has to fit the next ten years.`))], total: true },
      ],
      hints: ['A weight is debt over debt and equity together. Put the weights in order and take the middle one.', `The middle one is ${pct(d)}, so ${pct(1 - d)} is equity.`],
      solution: solution(`At ${pct(d)} debt, WACC is ${pct(w.value)}.`, [
        step('For each company, divide debt by debt and equity together.', peers.map((_, k) => `${$(debts[k])} / ${$(c.totals[k])} = ${pct(c.shares[k])}`).join(', ')), step(`In order they are ${[...c.shares].sort((a, b) => a - b).map((x) => pct(x)).join(', ')}. The middle one is ${pct(d)}.`),
        ...(level === 3 ? [step(`${peers[odd]} has ${pct(c.shares[odd])} debt. The average would be ${pct(avg)}, and that one company did it. The median does not care how far out it is.`)] : []), ...works(i),
      ], 'When a company’s own mix cannot be seen, or is not normal, use what similar companies carry.', `I take the weights from listed companies in the same business. ${level === 3 ? `Its own ${pct(c.own)} debt is this month’s accident, and one of the five carries ${pct(c.shares[odd])}, so I use the median.` : 'I use the median, so no single one decides.'} That is ${pct(d)} debt, and WACC comes out at ${pct(w.value)}.`),
      seconds: level === 2 ? 110 : 160,
    };
  }),

  drill('dcf.wacc/moves', 'What moves WACC, and how much', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const c = draw(rng, (r) => {
        const i: Inputs = { riskFree: r.pick([0.04, 0.045]), beta: r.step(0.8, 1.5, 0.1), premium: r.pick([0.05, 0.06]), lenders: r.pick([0.06, 0.07, 0.08]), debt: r.pick([0.2, 0.25, 0.3, 0.4]), tax: TAX }, size = { beta: r.pick([0.1, 0.2]), premium: r.pick([0.005, 0.01]) };
        const events = r.some(EVENTS, 4).map((e) => { const x = e(i, r.pick([1, -1] as const), size); return { ...x, by: blendOf(x.then) - blendOf(i) }; });
        return { i, events, extra: r.some([0.01, -0.01, i.debt * 0.01, -i.debt * 0.01, i.beta * 0.01, -i.beta * 0.01, size.beta * i.premium, -size.beta * i.premium, i.beta * size.premium, -i.beta * size.premium], 2) };
      }, (c) => { const all = [...c.events.map((e) => e.by), ...c.extra].map((x) => roundTo(x * 100, 2)); return even(4, ...c.events.map((e) => e.by)) && even(4, ...c.extra) && all.every((x, i) => all.every((y, j) => i === j || Math.abs(x - y) >= 0.03)) && c.events.every((e) => Math.abs(e.by) > 1e-5 && priced(e.then)); });
      const says = (x: number) => cap(points(x)), ke = costOfEquity(c.i), now = blendOf(c.i), E = 1 - c.i.debt;
      return {
        kind: 'match', prompt: `The WACC of ${name} is ${pct(now)} today. Match each piece of news with what it does to WACC. Take them one at a time, and leave the weights as they are. One point is one percent, as in from 9% to 10%.`,
        show: [facts([fact('Equity, share of the value', pct(E)), fact('Debt, share of the value', pct(c.i.debt)), fact('Risk-free rate', pct(c.i.riskFree)), fact('Beta', num(c.i.beta)), fact('Equity risk premium', pct(c.i.premium)), fact('Lenders charge', pct(c.i.lenders)), fact('Tax rate', pct(c.i.tax))])],
        pairs: c.events.map((e) => ({ left: e.says, right: says(e.by) })), extra: c.extra.map(says),
        hints: ['For each one, ask which part it touches: the equity, the debt or both. Then take that part’s share.', `A point on the cost of equity is worth ${num(E)} of a point here. A point on the debt is worth ${num(c.i.debt)} before tax, and less after it.`],
        solution: solution('Each change counts for its own share, and changes to the debt count after tax.', c.events.map((e) => step(`**${e.says}: ${points(e.by)}.** ${e.why}`, `${pct(E)} * ${pct(costOfEquity(e.then))} + ${pct(c.i.debt)} * ${pct(e.then.lenders)} * (1 - ${pct(e.then.tax)}) = ${pct(blendOf(e.then))}`)), 'The risk-free rate moves equity one for one. Beta multiplies the premium only. Anything about debt is cut by its share and by tax.', `The cost of equity is ${pct(ke)} and it counts for ${pct(E)}, so anything that moves equity moves WACC most of the way. Debt is ${pct(c.i.debt)}, and tax takes a quarter off it, so a point there is only ${num(c.i.debt * (1 - TAX), 3)} of a point.`),
        seconds: 110,
      };
    }
    type Key = 'riskFree' | 'beta' | 'premium' | 'lenders' | 'debt';
    const NAME: Record<Key, string> = { riskFree: 'risk-free rate', beta: 'beta', premium: 'equity risk premium', lenders: 'rate lenders charge', debt: 'share of debt' }, put = (k: Key, x: number) => (k === 'beta' ? num(x) : pct(x));
    const c = draw(rng, (r) => {
      const a: Inputs = { riskFree: r.step(0.035, 0.045, 0.005), beta: r.step(0.8, 1.4, 0.1), premium: r.pick([0.05, 0.055, 0.06]), lenders: r.pick([0.06, 0.07, 0.08]), debt: r.pick([0.2, 0.25, 0.3, 0.35, 0.4]), tax: TAX }, up = () => r.pick([1, -1]);
      const keys = r.some(['riskFree', 'beta', 'premium', 'lenders', 'debt'] as Key[], 4), by: Record<Key, number> = { riskFree: up() * r.pick([0.005, 0.01, 0.015]), beta: up() * r.pick([0.1, 0.2, 0.3]), premium: up() * r.pick([0.005, 0.01]), lenders: up() * r.pick([0.01, 0.015, 0.02]), debt: up() * r.pick([0.05, 0.1]) };
      const b = { ...a }; for (const k of keys) b[k] = roundTo(a[k] + by[k], 6);
      const alone = keys.map((k) => blendOf({ ...a, [k]: b[k] }) - blendOf(a)), last = keys.map((k) => blendOf(b) - blendOf({ ...b, [k]: a[k] }));
      return { a, b, keys, alone, last };
    }, (c) => { const top = (xs: number[]) => xs.map(Math.abs).indexOf(Math.max(...xs.map(Math.abs))), t = top(c.alone), rest = Math.max(...c.alone.filter((_, i) => i !== t).map(Math.abs)), all = blendOf(c.b) - blendOf(c.a); return t === top(c.last) && Math.abs(c.alone[t]) >= 1.5 * rest && all * c.alone[t] > 0 && Math.abs(all) >= 0.004 && c.b.riskFree >= 0.03 && c.b.debt >= 0.1 && c.b.beta >= 0.7 && priced(c.a) && priced(c.b); });
    const order = c.alone.map((x, i) => ({ i, x: Math.abs(x) })).sort((a, b) => b.x - a.x), top = order[0].i, next = order[1].i, was = blendOf(c.a), is = blendOf(c.b), says = (k: Key) => `The ${NAME[k]}, ${from(c.a[k], c.b[k], (x) => put(k, x))}`, about = (x: number) => points(roundTo(x, 4)), why = (k: Key, x: number): Rich => `By itself it takes WACC ${Math.abs(x) < 5e-5 ? 'nowhere' : about(x)}.`, line = (k: Key): (string | number)[] => [cap(NAME[k]), put(k, c.a[k]), put(k, c.b[k])];
    const single = (k: Key, x: number): Step => { const i = { ...c.a, [k]: c.b[k] }; return step(`**${says(k)}.** By itself: ${about(x)}.`, `${pct(1 - i.debt)} * ${pct(costOfEquity(i))} + ${pct(i.debt)} * ${pct(i.lenders)} * (1 - ${pct(TAX)}) = ${pct(blendOf(i))}`); };
    return {
      kind: 'choice', prompt: `The WACC of ${name} went from ${pct(was)} to ${pct(is)} in a year. The client asks what happened. Four inputs changed. Which one did the most?`,
      show: [{ type: 'table', head: ['', 'Last year', 'This year'], rows: [...(['riskFree', 'beta', 'premium', 'lenders', 'debt'] as Key[]).map(line), ['Tax rate', pct(TAX), pct(TAX)], ['WACC', pct(was), pct(is)]] }],
      options: options(says(c.keys[top]), why(c.keys[top], c.alone[top]), c.keys.flatMap((k, i): [Rich, Rich][] => (i === top ? [] : [[says(k), why(k, c.alone[i])]]))),
      hints: ['Put in one change at a time and keep the rest at last year’s numbers.', `Last year the cost of equity was ${pct(costOfEquity(c.a))}, and equity was ${pct(1 - c.a.debt)} of the value.`],
      solution: solution(`${says(c.keys[top])}.`, [step('Start from last year.', `${pct(1 - c.a.debt)} * ${pct(costOfEquity(c.a))} + ${pct(c.a.debt)} * ${pct(c.a.lenders)} * (1 - ${pct(TAX)}) = ${pct(was)}`), ...c.keys.map((k, i) => single(k, c.alone[i])), ...(Math.abs(sum(c.alone) - (is - was)) < 1e-4 ? [] : [step(`Together, the four single moves would take WACC ${about(sum(c.alone))}. It really went ${about(is - was)}, because the changes also work on each other.`)])], 'To see what moved an answer, change one input at a time. Be careful with the share of debt. More debt also raises beta and what lenders charge, so by itself it looks better than it is.', `I put in one change at a time. The ${NAME[c.keys[top]]} went ${from(c.a[c.keys[top]], c.b[c.keys[top]], (x) => put(c.keys[top], x))}, and by itself that takes WACC ${about(c.alone[top])}. The next largest is the ${NAME[c.keys[next]]}, at ${about(c.alone[next])}.${c.keys[top] === 'debt' ? ' But more debt also raises beta and the rate lenders charge, so I would show the client those three together.' : ''}`),
      seconds: 130,
    };
  }),

  drill('dcf.wacc/check', 'Can this WACC be right?', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const c = draw(rng, (r) => ({ d: r.pick([0.1, 0.15, 0.2, 0.25, 0.3]), ke: r.step(0.1, 0.15, 0.005), kd: r.pick([0.06, 0.08]) }), (c) => c.ke - c.kd * 0.75 >= 0.05 && even(4, (1 - c.d) * c.ke + c.d * c.kd * 0.75)), after = afterTax(c.kd, TAX), w = wacc({ equity: 1 - c.d, debt: c.d, costOfEquity: c.ke, costOfDebt: c.kd, tax: TAX }).value;
      const low = after - rng.pick([0.005, 0.01]), high = c.ke + rng.pick([0.005, 0.01]), swapped = c.d * c.ke + (1 - c.d) * after;
      return {
        kind: 'choice', prompt: rng.pick([`Four people worked out the WACC of ${name}, and only one of them can be right. You have ten seconds. Which one?`, `Do not work it out. Which of these could be the WACC of ${name}?`, `Somebody hands you four versions of the WACC of ${name}. Three cannot be right. Which one is left?`]),
        show: [facts([fact('Equity, share of the value', pct(1 - c.d)), fact('Cost of equity', pct(c.ke)), fact('Interest rate on its debt', pct(c.kd)), fact('Cost of debt after tax', pct(after))])],
        options: options(pct(w), 'It lies between the two costs, and close to the cost of equity, because most of the value is equity.', [
          [pct(low), `That is below the ${pct(after)} that its cheapest money costs. No average can be lower than its smallest part.`], [pct(high), `That is above the ${pct(c.ke)} that its most expensive money costs. No average can be higher than its largest part.`],
          [pct(swapped), 'That lies between the two costs, but close to the debt. It would take a company paid for mostly with debt.'],
        ]),
        hints: ['WACC is an average. Where does an average have to lie?', `It has to be between ${pct(after)} and ${pct(c.ke)}. Now ask which end it should be close to.`],
        solution: solution(`${pct(w)}.`, [step(`An average lies between its parts, so WACC has to be between ${pct(after)} and ${pct(c.ke)}. Two of the four are outside.`), step(`${pct(1 - c.d)} of the value is equity, so WACC has to be much closer to ${pct(c.ke)} than to ${pct(after)}. That leaves one.`), step('Now check it.', `${pct(1 - c.d)} * ${pct(c.ke)} + ${pct(c.d)} * ${pct(after)} = ${pct(w)}`)], 'WACC lies between the after-tax cost of debt and the cost of equity, and closer to whichever there is more of.', `WACC is an average, so it has to be between ${pct(after)} and ${pct(c.ke)}. Most of the value is equity, so it should be close to ${pct(c.ke)}. Only one of these fits.`),
        seconds: 25,
      };
    }
    const c = draw(rng, (r) => { const d = r.pick([0.2, 0.25, 0.3, 0.4]), total = r.step(400, 2000, 100), booked = r.pick([0.5, 0.6]); return { d, total, booked, book: (total * d * (1 - booked)) / booked, ke: r.step(0.1, 0.14, 0.005), kd: r.pick([0.06, 0.07, 0.08, 0.09]), old: r.pick([0.03, 0.04, 0.05]) }; }, (c) => { const v = slips(c).map((s) => s.value); return whole(c.total * c.d, c.book) && tidy(c.d, c.ke, c.kd * 0.75) && c.kd - c.old >= 0.02 && c.ke >= c.kd + 0.02 && v.every((x, i) => v.every((y, j) => i === j || Math.abs(x - y) >= 0.0015)); });
    const all = slips(c), made = rng.pick(all), fine = all[0], others = rng.some(all.filter((s) => s !== made && s !== fine), made === fine ? 3 : 2), got = made.value;
    return {
      kind: 'choice', prompt: `An analyst’s WACC for ${name} comes to ${pct(roundTo(got, 4))}. Before it goes into the model, you work it out yourself. What did the analyst do?`,
      show: [facts([fact('Shares at market value', c.total * (1 - c.d), 'usdm', 0), fact('Equity on the balance sheet', c.book, 'usdm', 0), fact('Debt', c.total * c.d, 'usdm', 0), fact('Cost of equity', pct(c.ke)), fact('Yield on its bonds today', pct(c.kd)), fact('Coupon on those bonds', pct(c.old)), fact('Tax rate', pct(TAX))])],
      options: options(made.says, made.why, [...others, ...(made === fine ? [] : [fine])].map((s): [Rich, Rich] => [s.says, `That would give ${pct(roundTo(s.value, 4))}.`])),
      hints: ['Work out the right one first. Is the analyst’s number higher or lower?', `Done right, it is ${pct(roundTo(fine.value, 4))}. ${made === fine ? 'Compare.' : `The analyst is too ${got > fine.value ? 'high' : 'low'}. Which slip pushes it that way?`}`],
      solution: solution(`${made.says}. ${made === fine ? '' : `Done right, WACC is ${pct(roundTo(fine.value, 4))}.`}`.trim(), [...works({ equity: c.total * (1 - c.d), debt: c.total * c.d, costOfEquity: c.ke, costOfDebt: c.kd, tax: TAX }), ...(made === fine ? [step('That is the analyst’s number, so it holds.')] : [step(`The analyst has ${pct(roundTo(got, 4))}. ${made.why}`, made.math)])], 'Market weights, today’s yield, and tax off the debt only.', made === fine ? `I get the same ${pct(roundTo(got, 4))}: market weights, the yield and not the coupon, and tax off the debt alone.` : `I get ${pct(roundTo(fine.value, 4))}, and this says ${pct(roundTo(got, 4))}. ${made.why}`),
      seconds: 100,
    };
  }),

  drill('dcf.wacc/whose', 'Whose WACC to use', [2, 3], (rng, level) => {
    if (level === 2) {
      const [us, them] = companyNames(rng, 2), c = draw(rng, (r) => ({ ours: r.pick([0.06, 0.07, 0.08]), theirs: r.pick([0.1, 0.11, 0.12]), g: r.pick([0.02, 0.03, 0.04]), flow: r.step(6, 80, 2) }), (c) => whole(c.flow / (c.theirs - c.g), c.flow / (c.ours - c.g)) && c.theirs - c.ours >= 0.03 && c.ours - c.g >= 0.03);
      const at = (r: number) => perpetuity(c.flow, r, { growth: c.g }), right = at(c.theirs), wrong = at(c.ours);
      return {
        kind: 'number', prompt: `${us} is a safe, steady business with a WACC of ${pct(c.ours)}. It wants to buy ${them}, which is riskier and has a WACC of ${pct(c.theirs)}. ${them} will make ${$(c.flow)} of unlevered free cash flow next year, growing ${pct(c.g)} a year forever. Before any savings, what is ${them} worth to ${us}? And by how much would it overpay if it used its own rate?`,
        fields: [
          blank('worth', `What ${them} is worth`, right, 'usdm', { decimals: 0, traps: [trap(wrong, `You used the buyer’s rate. The cash comes from ${them}, and it is as risky as before, whoever owns it.`), trap(at((c.ours + c.theirs) / 2), 'You used an average of the two. You are only valuing the cash of the target, so only its risk counts.'), trap(c.flow / c.theirs, 'You left out the growth. Divide by the rate less the growth.')] }),
          blank('over', 'Overpaid at the buyer’s own rate', wrong - right, 'usdm', { decimals: 0, traps: [trap(wrong, 'That is the whole value at the buyer’s rate. Take off what it is really worth.')] }),
        ],
        hints: ['A discount rate pays for the risk of the cash. Whose cash is this?', `Divide ${$(c.flow)} by ${pct(c.theirs)} less ${pct(c.g)}.`],
        solution: solution(`It is worth ${$(right)}, and at its own rate ${us} would overpay by ${$(wrong - right)}.`, [step(`The cash comes from ${them}, so use the rate that fits its risk.`, `${$(c.flow)} / (${pct(c.theirs)} - ${pct(c.g)}) = ${$(right)}`), step(`At the ${pct(c.ours)} of ${us} the same cash looks worth more.`, `${$(c.flow)} / (${pct(c.ours)} - ${pct(c.g)}) = ${$(wrong)}`), step('The difference is money for risk that did not go away.', `${$(wrong)} - ${$(right)} = ${$(wrong - right)}`)], 'The rate follows the risk of the cash. Who owns it does not matter.', `I would use the target’s ${pct(c.theirs)}, because the rate has to match the risk of the cash. That gives ${$(right)}. The buyer’s ${pct(c.ours)} is low because its own business is safe, and using it here would add ${$(wrong - right)} that is not there. What the buyer can improve goes into the cash flows as savings.`),
        seconds: 70,
      };
    }
    const c = draw(rng, (r) => ({ safe: r.pick([0.06, 0.065, 0.07]), risky: r.pick([0.11, 0.12, 0.13]), one: r.pick([0.08, 0.09, 0.1]), g: r.pick([0.02, 0.03]), a: r.step(10, 80, 2), b: r.step(10, 80, 2) }), (c) => whole(c.a / (c.safe - c.g), c.b / (c.risky - c.g), c.a / (c.one - c.g), c.b / (c.one - c.g)) && c.one - c.safe >= 0.015 && c.risky - c.one >= 0.02);
    const [x, z] = rng.pick([['an electric utility', 'a software business'], ['a water utility', 'a chip maker'], ['a gas pipeline', 'an online travel site'], ['a parking garage business', 'a video game studio']] as const), at = (f: number, r: number) => perpetuity(f, r, { growth: c.g }), the = (s: string) => s.replace(/^an? /, 'the ');
    return {
      kind: 'number', prompt: `One company owns ${x} and ${z}, and it discounts everything at one WACC of ${pct(c.one)}. By themselves, the first would have a WACC of ${pct(c.safe)} and the second ${pct(c.risky)}. Both grow ${pct(c.g)} a year forever. What is each one worth at its own rate, and how much too high does the one rate make the riskier business look?`,
      show: [facts([fact(`Next year’s free cash flow, ${the(x)}`, c.a, 'usdm', 0), fact(`Next year’s free cash flow, ${the(z)}`, c.b, 'usdm', 0)])],
      fields: [
        blank('a', `Worth of ${the(x)}`, at(c.a, c.safe), 'usdm', { decimals: 0, traps: [trap(at(c.a, c.one), 'That is at the one rate for everything. This business is safer than that.'), trap(c.a / c.safe, 'You left out the growth.')] }),
        blank('b', `Worth of ${the(z)}`, at(c.b, c.risky), 'usdm', { decimals: 0, traps: [trap(at(c.b, c.one), 'That is at the one rate for everything. This business is riskier than that.'), trap(c.b / c.risky, 'You left out the growth.')] }),
        blank('over', 'The riskier one looks too high by', at(c.b, c.one) - at(c.b, c.risky), 'usdm', { decimals: 0, traps: [trap(at(c.b, c.one), 'That is its whole value at the one rate. Take off what it is worth at its own.'), trap(at(c.a, c.safe) - at(c.a, c.one), 'That is how much too low the safe one looks.')] }),
      ],
      hints: ['Each business gets the rate that fits its own risk.', `Next year’s cash over the rate less the growth. For the first one, that is ${$(c.a)} over ${pct(c.safe - c.g)}.`],
      solution: solution(`${$(at(c.a, c.safe))} and ${$(at(c.b, c.risky))}. The one rate makes ${the(z)} look ${$(at(c.b, c.one) - at(c.b, c.risky))} too valuable.`, [step(`${cap(the(x))}, at its own rate.`, `${$(c.a)} / (${pct(c.safe)} - ${pct(c.g)}) = ${$(at(c.a, c.safe))}`), step(`${cap(the(z))}, at its own rate.`, `${$(c.b)} / (${pct(c.risky)} - ${pct(c.g)}) = ${$(at(c.b, c.risky))}`), step(`At the one rate, ${the(z)} looks worth more.`, `${$(c.b)} / (${pct(c.one)} - ${pct(c.g)}) = ${$(at(c.b, c.one))}`), step('That is too much by the difference.', `${$(at(c.b, c.one))} - ${$(at(c.b, c.risky))} = ${$(at(c.b, c.one) - at(c.b, c.risky))}`), step(`It works the other way for ${the(x)}, which looks worth only ${$(at(c.a, c.one))}. A company that does this keeps putting money into the wrong one.`)], 'One company, several rates: each business is discounted at the rate for its own risk.', `I would use one rate for each. The safe business is worth ${$(at(c.a, c.safe))} at ${pct(c.safe)} and the risky one ${$(at(c.b, c.risky))} at ${pct(c.risky)}. With a single ${pct(c.one)}, risky projects look better than they are and safe ones look worse.`),
      seconds: 110,
    };
  }),
];

/** What a right blend and five wrong ones come to. The first is right. */
function slips(c: { d: number; total: number; booked: number; ke: number; kd: number; old: number }): { says: Rich; value: number; why: Rich; math?: string }[] {
  const after = afterTax(c.kd, TAX), blend = (d: number, ke: number, kd: number) => wacc({ equity: 1 - d, debt: d, costOfEquity: ke, costOfDebt: kd, tax: 0 }).value, sums = (d: number, ke: number, kd: number) => `${pct(1 - d)} * ${pct(ke)} + ${pct(d)} * ${pct(kd)} = ${pct(blend(d, ke, kd))}`, E = 1 - c.d;
  return [
    { says: 'Nothing wrong. It is right', value: blend(c.d, c.ke, after), why: `${pct(E)} of the value is equity at ${pct(c.ke)}, and the debt costs ${pct(after)} after tax.` },
    { says: 'Forgot that interest saves tax', value: blend(c.d, c.ke, c.kd), why: `The debt went in at ${pct(c.kd)}, before tax. It costs ${pct(after)} after tax.`, math: sums(c.d, c.ke, c.kd) },
    { says: 'Took the weights from the balance sheet', value: blend(c.booked, c.ke, after), why: `On the balance sheet debt is ${pct(c.booked)} of the money. At market values it is ${pct(c.d)}.`, math: sums(c.booked, c.ke, after) },
    { says: 'Used the coupon and not the yield', value: blend(c.d, c.ke, afterTax(c.old, TAX)), why: `The ${pct(c.old)} coupon is what lenders wanted when the bonds were sold. Today they want ${pct(c.kd)}.`, math: sums(c.d, c.ke, afterTax(c.old, TAX)) },
    { says: 'Took tax off the cost of equity as well', value: blend(c.d, c.ke * (1 - TAX), after), why: 'Dividends come out of profit that has been taxed, so they save no tax. Only interest does.', math: sums(c.d, c.ke * (1 - TAX), after) },
    { says: 'Swapped the two weights', value: blend(E, c.ke, after), why: `Equity is ${pct(E)} of the value, and it went in with ${pct(c.d)}.`, math: sums(E, c.ke, after) },
  ];
}
