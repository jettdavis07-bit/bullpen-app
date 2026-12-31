/** Does a deal add to earnings per share? Paid in shares, with cash or a loan, and with all of them on one page; the savings and the price at which it breaks even; and a page with one mistake in it. */
import { highestPremium, synergiesToBreakEven, type MergerInput } from '~/finance/merger';
import { companyNames, drill, fact, facts, options, pct, ps, roundTo, solution, step, trap, type Drill, type Rng } from '~/drills/kit';
import { ask, blank, buyer, draw, each, mx, run, sh, TAX, usd, verdict, way, whole } from './_kit';

const RULE = 'Add the two profits and what the deal changes, divide by all the shares, and compare with what the buyer earns a share by itself.';
const CHANGES = [-0.1, -0.08, -0.06, -0.05, -0.04, -0.025, -0.02, 0.02, 0.025, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12];
const KEEP = 1 - TAX;
/** Cents that are whole, so that nobody has to guess how a price per share was rounded. */
const cents = (...xs: number[]): boolean => whole(...xs.map((x) => x * 100));
const BEFORE = 'That is the buyer without the deal. Add what the target earns, and count the new shares.';
const APART = 'That is the buyer without the deal. Add what the target earns, and take off what the money costs.';

type Buyer = ReturnType<typeof buyer>;
const side = (v: Buyer): MergerInput['buyer'] => ({ netIncome: v.income, shares: v.shares, price: v.price });
/** "one point", "3 points": the distance between two rates. */
const points = (x: number): string => { const n = roundTo(x * 100, 1); return n === 1 ? 'one point' : `${n} points`; };
/** The trap on a change in percent that everybody falls into once. */
const changeTraps = (after: number, before: number) => [trap((after - before) / after, 'You divided by the new number. A change is measured from where it started.')];

export const drills: Drill[] = [
  drill('ma.accretion/all-stock', 'Paid in new shares', [1, 2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 1) {
      const v = draw(rng, (r) => { const m = buyer(r), fresh = r.pick([2, 4, 5, 8, 10, 12, 15, 20, 25, 30, 40]), change = r.pick(CHANGES); return { ...m, fresh, change, cost: fresh * m.price, earns: m.eps * (1 + change) * (m.shares + fresh) - m.income }; },
        (v) => whole(v.price, v.earns, v.cost) && cents(v.eps * (1 + v.change)) && v.earns > 0 && v.cost / v.earns > 6 && v.cost / v.earns < 32 && v.fresh / v.shares > 0.08 && v.fresh / v.shares < 0.6);
      const r = run({ buyer: side(v), target: { netIncome: v.earns, shares: 10 }, offer: { total: v.cost }, mix: { stock: 1 } }), { eps, alone, percent, netIncome } = r.y;
      return {
        kind: 'number', prompt: `${rng.pick([`${a} buys ${b} for ${usd(v.cost)} and pays with new shares.`, `${b} costs ${usd(v.cost)}, and ${a} pays all of it in its own new shares.`])} What happens to earnings per share? Write a fall with a minus.`,
        show: [facts([fact('What the buyer earns', v.income, 'usdm', 0), fact('The buyer’s shares', v.shares, 'shares', 0), fact('The buyer’s share price', v.price, 'ps', 0), fact('What the target earns', v.earns, 'usdm', 0)])],
        fields: [
          blank('new', 'New shares', r.funding.newShares, 'shares', { decimals: 0, traps: [trap(v.cost / v.earns, 'That is the P/E it pays. To count new shares, divide the price by what one buyer share is worth.'), trap(r.shares, 'That is all the shares after the deal. How many of them are new?')] }),
          blank('eps', 'EPS with the deal', eps, 'ps', { traps: [trap(netIncome / v.shares, 'You left out the new shares. Their owners get a part of the profit too.'), trap(v.income / r.shares, 'You left out what the target earns.'), trap(alone, BEFORE)] }),
          blank('change', 'Change in EPS', percent!, 'pct', { traps: [...changeTraps(eps, alone), trap(v.earns / v.income, 'That is how much profit grows. It is shared by more shares now.')] }),
        ],
        hints: ['How many shares does the buyer have to print to pay for it?', `${usd(netIncome)} of profit is shared by ${sh(r.shares)} shares. Before the deal it was ${usd(v.income)} and ${sh(v.shares)}.`],
        solution: solution(`EPS goes from ${each(alone)} to ${each(eps)}, ${way(percent!)}.`, [
          step('What a share earns without the deal.', `${usd(v.income)} // ${sh(v.shares)} = ${each(alone)}`), step('The new shares it takes to pay.', `${usd(v.cost)} // ${ps(v.price)} = ${sh(v.fresh)}`),
          step('All the profit over all the shares.', `(${usd(v.income)} + ${usd(v.earns)}) // (${sh(v.shares)} + ${sh(v.fresh)}) = ${each(eps)}`), step('Compare the two.', `${each(eps)} // ${each(alone)} - 1 = ${pct(percent!)}`),
          step(`You can check the direction with the two P/Es. The buyer trades at ${mx(v.pe)} earnings and pays ${mx(roundTo(r.price.pe!, 1))}. ${percent! > 0 ? 'It gets more profit for a dollar of stock than it gives, so EPS goes up.' : 'It gives more profit for a dollar of stock than it gets, so EPS goes down.'}`),
        ], RULE, `I issue ${sh(v.fresh)} new shares. Together the two earn ${usd(netIncome)} on ${sh(r.shares)} shares, which is ${each(eps)}. The buyer earns ${each(alone)} by itself, so the deal is ${pct(Math.abs(percent!))} ${verdict(percent!)}.`),
        seconds: 75,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const m = buyer(r), fresh = r.pick([4, 5, 6, 8, 10, 12, 15, 20, 24, 25, 30, 40]), change = r.pick(CHANGES), count = r.pick([5, 8, 10, 12, 15, 20, 25, 30, 40]), prem = r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), cost = fresh * m.price; return { ...m, fresh, change, count, prem, cost, was: cost / count / (1 + prem), earns: m.eps * (1 + change) * (m.shares + fresh) - m.income }; },
        (v) => whole(v.price, v.earns, v.cost, v.was, (v.cost / v.count) * 2) && cents(v.eps * (1 + v.change)) && v.was >= 8 && v.was <= 120 && v.earns > 0 && v.cost / v.earns > 7 && v.cost / v.earns < 34 && v.fresh / v.shares > 0.08 && v.fresh / v.shares < 0.6);
      const r = run({ buyer: side(v), target: { netIncome: v.earns, shares: v.count, price: v.was }, offer: { premium: v.prem }, mix: { stock: 1 } }), { eps, alone, percent, netIncome } = r.y;
      return {
        kind: 'number', prompt: `${a} offers ${b}’s shareholders ${pct(v.prem)} more than their stock trades at, ${rng.pick(['paid in new shares', 'all of it in its own new shares'])}. What does the deal do to its earnings per share? Write a fall with a minus.`,
        show: [{ type: 'table', head: ['', 'Buyer', 'Target'], rows: [['Net income', usd(v.income), usd(v.earns)], ['Shares', sh(v.shares), sh(v.count)], ['Share price', ps(v.price), ps(v.was)]] }],
        fields: [
          blank('cost', 'Price for all the target’s shares', r.price.equity, 'usdm', { decimals: 0, traps: [trap(v.was * v.count, `That is at today’s price. The holders get ${pct(v.prem)} on top.`)] }),
          blank('new', 'New shares', v.fresh, 'shares', { decimals: 0, traps: [trap(v.count, 'That is one for one. A buyer share and a target share are not worth the same.'), trap((v.was * v.count) / v.price, 'You left out the premium. The buyer has to print shares for that as well.'), trap(v.cost / v.was, 'The new shares are the buyer’s, so divide by the buyer’s share price.')] }),
          blank('eps', 'EPS with the deal', eps, 'ps', { traps: [trap(netIncome / v.shares, 'You left out the new shares. Their owners get a part of the profit too.'), trap(netIncome / (v.shares + v.count), 'The target’s old shares disappear. What counts is how many new ones the buyer prints.'), trap(alone, BEFORE)] }),
          blank('change', 'Change in EPS', percent!, 'pct', { traps: changeTraps(eps, alone) }),
        ],
        hints: ['Start with what the target costs, premium included. Then ask how many buyer shares that is.', `It costs ${usd(v.cost)}, and one buyer share is worth ${ps(v.price)}.`],
        solution: solution(`EPS goes from ${each(alone)} to ${each(eps)}, ${way(percent!)}.`, [
          step('What each target share gets, and what all of them cost.', `${ps(v.was)} * (1 + ${pct(v.prem)}) = ${ps(r.price.perShare)}, ${ps(r.price.perShare)} * ${sh(v.count)} = ${usd(v.cost)}`), step('The new shares it takes to pay.', `${usd(v.cost)} // ${ps(v.price)} = ${sh(v.fresh)}`),
          step('All the profit over all the shares.', `(${usd(v.income)} + ${usd(v.earns)}) // (${sh(v.shares)} + ${sh(v.fresh)}) = ${each(eps)}`), step('Alone the buyer earns this.', `${usd(v.income)} // ${sh(v.shares)} = ${each(alone)}`), step('Compare the two.', `${each(eps)} // ${each(alone)} - 1 = ${pct(percent!)}`),
        ], 'The premium is a part of the price. A higher price takes more new shares, and that is how a premium pulls EPS down.', `At a ${pct(v.prem)} premium it costs ${usd(v.cost)}, so ${sh(v.fresh)} new shares. The two earn ${usd(netIncome)} on ${sh(r.shares)} shares, so EPS goes from ${each(alone)} to ${each(eps)}. That is ${pct(Math.abs(percent!))} ${verdict(percent!)}.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => { const m = buyer(r), fresh = r.pick([5, 8, 10, 12, 15, 20, 25, 30, 40]), first = r.pick([-0.06, -0.05, -0.04, -0.03, -0.025, -0.02, -0.01]), later = r.pick([0.01, 0.02, 0.025, 0.03, 0.04, 0.05, 0.06, 0.08]), part = r.pick([0.25, 0.4, 0.5]), all = m.shares + fresh, save = ((later - first) * m.eps * all) / KEEP / (1 - part); return { ...m, fresh, first, later, part, save, cost: fresh * m.price, earns: m.eps * (1 + later) * all - m.income - save * KEEP }; },
      (v) => whole(v.price, v.earns, v.cost, v.save, v.save * v.part) && cents(v.eps * (1 + v.first), v.eps * (1 + v.later)) && v.earns > 0 && v.save < 0.7 * v.earns && v.cost / v.earns > 9 && v.cost / v.earns < 36 && v.fresh / v.shares > 0.08 && v.fresh / v.shares < 0.6);
    const input: MergerInput = { buyer: side(v), target: { netIncome: v.earns, shares: 10 }, offer: { total: v.cost }, mix: { stock: 1 }, synergies: { yearly: v.save, reached: [v.part, 1] }, years: 2 }, r = run(input, 1), z = run(input, 2), all = r.shares;
    return {
      kind: 'number', prompt: `${a} buys ${b} for ${usd(v.cost)}, all in new shares. The two should save ${usd(v.save)} a year before tax. ${pct(v.part)} of that is there in the first year and all of it from the second. The boss wants to say that the deal adds to earnings. What happens to EPS in each year? Both companies earn the same every year by themselves, and the tax rate is 25%. Write a fall with a minus.`,
      show: [facts([fact('What the buyer earns', v.income, 'usdm', 0), fact('The buyer’s shares', v.shares, 'shares', 0), fact('The buyer’s share price', v.price, 'ps', 0), fact('What the target earns', v.earns, 'usdm', 0)])],
      fields: [
        blank('one', 'Change in EPS, year 1', r.y.percent!, 'pct', { traps: [trap(z.y.percent!, `Only ${pct(v.part)} of the savings are there in the first year.`), trap(((v.income + v.earns) / all) / v.eps - 1, 'You left out the savings.'), trap(((v.income + v.earns + v.save * v.part) / all) / v.eps - 1, 'Savings are extra profit, so tax comes off them too.')] }),
        blank('two', 'Change in EPS, year 2', z.y.percent!, 'pct', { traps: [trap(((v.income + v.earns + v.save) / all) / v.eps - 1, 'Savings are extra profit, so tax comes off them too.'), trap(r.y.percent!, 'That is the first year. From the second year all of the savings are there.')] }),
      ],
      hints: [`The deal takes ${sh(v.fresh)} new shares. Tax takes a quarter of the savings.`, `In year 1, ${usd(r.cost('synergies'))} of savings are left after tax. In year 2 it is ${usd(z.cost('synergies'))}.`],
      solution: solution(`${way(r.y.percent!)} in year 1 and ${way(z.y.percent!)} in year 2.`, [
        step('The shares.', `${usd(v.cost)} // ${ps(v.price)} = ${sh(v.fresh)}, ${sh(v.shares)} + ${sh(v.fresh)} = ${sh(all)}`), step('Without the deal.', `${usd(v.income)} // ${sh(v.shares)} = ${each(v.eps)}`),
        step(`Year 1, with ${pct(v.part)} of the savings after tax.`, `${usd(v.save)} * ${pct(v.part)} * (1 - 25%) = ${usd(r.cost('synergies'))}, (${usd(v.income)} + ${usd(v.earns)} + ${usd(r.cost('synergies'))}) // ${sh(all)} = ${each(r.y.eps)}`),
        step('Year 2, with all of them.', `${usd(v.save)} * (1 - 25%) = ${usd(z.cost('synergies'))}, (${usd(v.income)} + ${usd(v.earns)} + ${usd(z.cost('synergies'))}) // ${sh(all)} = ${each(z.y.eps)}`),
        step(`Against ${each(v.eps)} that is ${way(r.y.percent!)}, and then ${way(z.y.percent!)}. So the boss can say it adds to earnings from the second year on, and only if the savings arrive.`),
      ], 'Always say which year. Savings take time, so a deal can lower EPS in the first year and raise it in the second.', `It is ${pct(Math.abs(r.y.percent!))} dilutive in the first year and ${pct(z.y.percent!)} accretive in the second, once all of the ${usd(v.save)} of savings are there. I would show both years, because the second one depends on savings we do not have yet.`),
      seconds: 140,
    };
  }),

  drill('ma.accretion/cash-or-loan', 'Paid with cash or a loan', [1, 2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 1) {
      const loan = rng.pick([true, false]), v = draw(rng, (r) => { const m = buyer(r), rate = loan ? r.pick([0.06, 0.07, 0.08, 0.09, 0.1]) : r.pick([0.02, 0.03, 0.04, 0.05]), cost = r.step(80, 1200, 20), change = r.pick(CHANGES); return { ...m, rate, cost, change, earns: m.income * change + cost * rate * KEEP }; },
        (v) => whole(v.earns, v.cost * v.rate * KEEP) && cents(v.eps * (1 + v.change)) && v.earns >= 4 && v.cost / v.earns > 7 && v.cost / v.earns < 32 && v.cost < 0.6 * v.income * v.pe);
      const r = run({ buyer: side(v), target: { netIncome: v.earns, shares: 10 }, offer: { total: v.cost }, mix: loan ? { debt: 1 } : { cash: 1 }, cashRate: v.rate, debtRate: v.rate }), after = -r.cost(loan ? 'debt' : 'cash'), { eps, alone, percent } = r.y;
      return {
        kind: 'number', prompt: `${a} buys ${b} for ${usd(v.cost)}. ${loan ? `It borrows all of that at ${pct(v.rate)}.` : `It pays from its own bank account, where the money was earning ${pct(v.rate)}.`} The tax rate is 25%. What does the money cost a year after tax, and what happens to EPS? Write a fall with a minus.`,
        show: [facts([fact('What the buyer earns', v.income, 'usdm', 0), fact('The buyer’s shares', v.shares, 'shares', 0), fact('What the target earns', v.earns, 'usdm', 0)])],
        fields: [
          blank('cost', loan ? 'Interest a year, after tax' : 'Interest lost a year, after tax', after, 'usdm', { traps: [trap(v.cost * v.rate, loan ? 'That is before tax. Interest lowers the tax bill, so a quarter of it comes back.' : 'That is before tax. The buyer was paying tax on that interest, so it loses only three quarters of it.'), trap(v.cost * v.rate * TAX, 'That is the tax. What it costs is the other 75%.')] }),
          blank('eps', 'EPS with the deal', eps, 'ps', { traps: [trap((v.income + v.earns) / v.shares, loan ? 'You left out the interest.' : 'You left out the interest that the cash was earning.'), trap((v.income + v.earns - v.cost * v.rate) / v.shares, 'You took off the interest before tax.'), trap(alone, APART)] }),
          blank('change', 'Change in EPS', percent!, 'pct', { traps: [...changeTraps(eps, alone), trap(v.earns / v.income, 'That is what the target adds. The money costs something too.')] }),
        ],
        hints: ['No new shares this time. What does the money cost every year?', `${usd(v.cost)} at ${pct(v.rate)} is ${usd(v.cost * v.rate)} a year. Tax takes a quarter of that.`],
        solution: solution(`EPS goes from ${each(alone)} to ${each(eps)}, ${way(percent!)}.`, [
          step(loan ? 'The interest, and what is left of it after the tax it saves.' : 'The interest that is gone, and what it was after tax.', `${usd(v.cost)} * ${pct(v.rate)} = ${usd(v.cost * v.rate)}, ${usd(v.cost * v.rate)} * (1 - 25%) = ${usd(after)}`),
          step('The target’s profit comes in and the interest goes out.', `${usd(v.income)} + ${usd(v.earns)} - ${usd(after)} = ${usd(r.y.netIncome)}`), step('There are no new shares.', `${usd(r.y.netIncome)} // ${sh(v.shares)} = ${each(eps)}`), step('Compare with the buyer alone.', `${each(eps)} // ${each(alone)} - 1 = ${pct(percent!)}`),
        ], `${loan ? 'A loan' : 'Cash'} costs its interest after tax. If the target earns more than that, EPS goes up.`, `The ${loan ? 'loan costs' : 'cash was earning'} ${usd(after)} a year after tax, and the target earns ${usd(v.earns)}. ${percent! > 0 ? `The difference, ${usd(v.earns - after)}, is extra` : `So the buyer is ${usd(after - v.earns)} short`}, and EPS goes from ${each(alone)} to ${each(eps)}, ${way(percent!)}.`),
        seconds: 75,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const m = buyer(r), cash = r.step(50, 400, 25), debt = r.step(100, 800, 25), low = r.pick([0.02, 0.03, 0.04]), high = r.pick([0.06, 0.07, 0.08, 0.09, 0.1]), change = r.pick(CHANGES); return { ...m, cash, debt, low, high, change, earns: m.income * change + (cash * low + debt * high) * KEEP }; },
        (v) => whole(v.earns, v.cash * v.low * KEEP * 2, v.debt * v.high * KEEP * 2) && cents(v.eps * (1 + v.change)) && v.earns >= 6 && (v.cash + v.debt) / v.earns > 7 && (v.cash + v.debt) / v.earns < 32 && v.cash !== v.debt && v.cash + v.debt < 0.7 * v.income * v.pe);
      const cost = v.cash + v.debt, r = run({ buyer: side(v), target: { netIncome: v.earns, shares: 10 }, offer: { total: cost }, mix: { cash: v.cash / cost, debt: v.debt / cost }, cashRate: v.low, debtRate: v.high }), lost = -r.cost('cash'), paid = -r.cost('debt'), { eps, alone, percent } = r.y;
      return {
        kind: 'number', prompt: `${a} pays ${usd(cost)} for ${b}: ${usd(v.cash)} from its own account, which was earning ${pct(v.low)}, and ${usd(v.debt)} from a loan at ${pct(v.high)}. The tax rate is 25%. What does each cost a year after tax, and what happens to EPS? Write a fall with a minus.`,
        show: [facts([fact('What the buyer earns', v.income, 'usdm', 0), fact('The buyer’s shares', v.shares, 'shares', 0), fact('What the target earns', v.earns, 'usdm', 0)])],
        fields: [
          blank('cash', 'The cash, after tax', lost, 'usdm', { traps: [trap(v.cash * v.low, 'That is before tax. Tax was paid on that interest, so less is lost.'), trap(0, 'It was earning interest. That stops when the money is spent.')] }),
          blank('loan', 'The loan, after tax', paid, 'usdm', { traps: [trap(v.debt * v.high, 'That is before tax. Interest lowers the tax bill, so a quarter of it comes back.')] }),
          blank('eps', 'EPS with the deal', eps, 'ps', { traps: [trap((v.income + v.earns - paid) / v.shares, 'You left out the interest that the cash was earning.'), trap((v.income + v.earns - v.cash * v.low - v.debt * v.high) / v.shares, 'You took off the interest before tax.'), trap((v.income + v.earns) / v.shares, 'You left out what the money costs.'), trap(alone, APART)] }),
          blank('change', 'Change in EPS', percent!, 'pct', { traps: changeTraps(eps, alone) }),
        ],
        hints: ['Both kinds of money cost interest: one stops coming in, the other has to be paid.', `Before tax that is ${usd(v.cash * v.low)} and ${usd(v.debt * v.high)}.`],
        solution: solution(`EPS goes from ${each(alone)} to ${each(eps)}, ${way(percent!)}.`, [
          step('The cash stops earning.', `${usd(v.cash)} * ${pct(v.low)} * (1 - 25%) = ${usd(lost)}`), step('The loan has to be paid for.', `${usd(v.debt)} * ${pct(v.high)} * (1 - 25%) = ${usd(paid)}`),
          step('Put it together.', `${usd(v.income)} + ${usd(v.earns)} - ${usd(lost)} - ${usd(paid)} = ${usd(r.y.netIncome)}`), step('The number of shares has not changed.', `${usd(r.y.netIncome)} // ${sh(v.shares)} = ${each(eps)}`), step('Compare with the buyer alone.', `${each(eps)} // ${each(alone)} - 1 = ${pct(percent!)}`),
        ], 'Cash is not free. It costs the interest it was earning, after tax.', `The cash costs ${usd(lost)} a year and the loan ${usd(paid)}, both after tax. The target earns ${usd(v.earns)}. So net income goes from ${usd(v.income)} to ${usd(r.y.netIncome)}, and with the same number of shares EPS is ${way(percent!)}.`),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => { const m = buyer(r), cost = r.step(100, 1200, 50), rate = r.pick([0.06, 0.07, 0.08, 0.09, 0.1]), most = r.pick([0.05, 0.06, 0.07, 0.08, 0.09, 0.1, 0.11, 0.12, 0.13, 0.14]); return { ...m, cost, rate, most, earns: cost * most * KEEP }; },
      (v) => Math.abs(v.most - v.rate) > 0.009 && whole(v.earns, v.cost * v.rate * KEEP * 2) && cents(v.earns / v.shares, (v.cost * v.rate * KEEP) / v.shares) && whole(((v.earns - v.cost * v.rate * KEEP) / v.income) * 200) && v.cost < 0.7 * v.income * v.pe && Math.abs(v.earns - v.cost * v.rate * KEEP) / v.income < 0.2);
    const at = (rate: number) => run({ buyer: side(v), target: { netIncome: v.earns, shares: 10 }, offer: { total: v.cost }, mix: { debt: 1 }, debtRate: rate }), r = at(v.rate), paid = -r.cost('debt'), { eps, alone, percent } = r.y, plus = percent! > 0;
    return {
      kind: 'number', prompt: `${a} wants to borrow ${usd(v.cost)} and buy ${b} with it. ${rng.pick([`The bank talks about a rate of ${pct(v.rate)}, but nothing is signed.`, `The rate is not fixed yet. ${pct(v.rate)} is what the bank said on the phone.`])} The tax rate is 25%. What happens to EPS at ${pct(v.rate)}, and at which rate does the deal do nothing for EPS? Write a fall with a minus.`,
      show: [facts([fact('What the buyer earns', v.income, 'usdm', 0), fact('The buyer’s shares', v.shares, 'shares', 0), fact('What the target earns', v.earns, 'usdm', 0)])],
      fields: [
        blank('change', `Change in EPS at ${pct(v.rate)}`, percent!, 'pct', { traps: [trap((v.earns - v.cost * v.rate) / v.income, 'You took off the interest before tax.'), trap(v.earns / v.income, 'You left out the interest.')] }),
        blank('rate', 'The rate that changes nothing', v.most, 'pct', { traps: [trap(v.earns / v.cost, 'That is what the target earns on the price, after tax. A loan’s rate is before tax, so divide by 75% as well.'), trap((v.earns / v.cost) * KEEP, 'What the target earns is after tax already. Divide by 75% to get to a rate before tax.')] }),
      ],
      hints: ['At that rate, the interest after tax is exactly what the target earns.', `The target earns ${usd(v.earns)}. How much interest before tax is that?`],
      solution: solution(`${pct(percent!)} at ${pct(v.rate)}, and nothing at ${pct(v.most)}.`, [
        step(`The interest after tax at ${pct(v.rate)}.`, `${usd(v.cost)} * ${pct(v.rate)} * (1 - 25%) = ${usd(paid)}`), step('EPS with the deal.', `(${usd(v.income)} + ${usd(v.earns)} - ${usd(paid)}) // ${sh(v.shares)} = ${each(eps)}`), step('Compare with the buyer alone.', `${each(eps)} // ${each(alone)} - 1 = ${pct(percent!)}`),
        step(`Now turn it around. Interest after tax may be ${usd(v.earns)} at most, so before tax it may be this.`, `${usd(v.earns)} // (1 - 25%) = ${usd(v.earns / KEEP)}`), step('As a rate on the loan.', `${usd(v.earns / KEEP)} // ${usd(v.cost)} = ${pct(v.most)}`),
      ], 'A loan stops helping EPS when its rate after tax is what the target earns on the price.', `At ${pct(v.rate)} the loan costs ${usd(paid)} a year after tax and the target earns ${usd(v.earns)}, so EPS is ${way(percent!)}. It breaks even at ${pct(v.most)}, so there ${plus ? `is room for ${points(v.most - v.rate)} more before the deal stops adding to earnings` : `has to be a cheaper loan or a lower price`}.`),
      seconds: 110,
    };
  }),

  drill('ma.accretion/one-page', 'The whole deal on one page', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 2) {
      const v = draw(rng, (r) => { const m = buyer(r), part = r.pick([0.4, 0.5, 0.6]), fresh = r.pick([4, 5, 6, 8, 10, 12, 15, 20, 25]), rate = r.pick([0.06, 0.08, 0.1]), save = r.step(4, 60, 4), change = r.pick(CHANGES), cost = (fresh * m.price) / (1 - part); return { ...m, part, fresh, rate, save, change, cost, earns: m.eps * (1 + change) * (m.shares + fresh) - m.income - save * KEEP + cost * part * rate * KEEP }; },
        (v) => whole(v.price, v.cost, v.cost * v.part, v.earns, v.save * KEEP, v.cost * v.part * v.rate * KEEP) && cents(v.eps * (1 + v.change)) && v.earns > 5 && v.save < 0.6 * v.earns && v.cost / v.earns > 8 && v.cost / v.earns < 30 && v.fresh / v.shares < 0.5);
      const loan = v.cost * v.part, r = run({ buyer: side(v), target: { netIncome: v.earns, shares: 10 }, offer: { total: v.cost }, mix: { debt: v.part, stock: 1 - v.part }, debtRate: v.rate, synergies: { yearly: v.save } }), saved = r.cost('synergies'), paid = -r.cost('debt'), { eps, alone, percent, netIncome } = r.y;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${a} buys ${b} for ${usd(v.cost)}: ${pct(v.part)} with a loan at ${pct(v.rate)} and the rest in new shares. Its stock trades at ${ps(v.price)}. The two should save ${usd(v.save)} a year before tax, and the tax rate is 25%. Fill in the first year. Write a fall in EPS with a minus.`,
        head: ['$ in millions', 'Year 1'],
        rows: [
          { label: 'Buyer’s net income', cells: [v.income] }, { label: 'Target’s net income', cells: [v.earns] },
          { label: 'Savings, after tax', cells: [ask(saved, 'usdm', { decimals: 0, traps: [trap(v.save, 'Savings are extra profit, so tax comes off them.'), trap(v.save * TAX, 'That is the tax. What is left is the other 75%.')] })] },
          { label: 'Interest to take off, after tax', cells: [ask(paid, 'usdm', { decimals: 0, traps: [trap(loan * v.rate, 'That is before tax. Interest lowers the tax bill, so a quarter of it comes back.'), trap(v.cost * v.rate * KEEP, `Only ${pct(v.part)} of the price is a loan.`)] })] },
          { label: 'Net income together', total: true, cells: [ask(netIncome, 'usdm', { decimals: 0, traps: [trap(netIncome + 2 * paid, 'Interest is a cost, so it comes off.'), trap(netIncome - v.earns, 'You left out what the target earns.'), trap(v.income + v.earns, 'The savings and the interest change it.')] })] },
          { label: 'Buyer’s shares', cells: [{ given: v.shares, unit: 'shares', decimals: 0 }] },
          { label: 'New shares', cells: [ask(v.fresh, 'shares', { decimals: 0, traps: [trap(v.cost / v.price, 'You paid the whole price in shares. Part of it is the loan.')] })] },
          { label: 'EPS with the deal', cells: [ask(eps, 'ps', { traps: [trap(netIncome / v.shares, 'You left out the new shares.')] })] }, { label: 'EPS without it', cells: [ask(alone, 'ps')] },
          { label: 'Change in EPS', total: true, cells: [ask(percent!, 'pct', { traps: changeTraps(eps, alone) })] },
        ],
        hints: ['Take tax off the savings and off the interest. Only the part paid in stock needs new shares.', `The loan is ${usd(loan)}, and ${usd(v.cost - loan)} is paid in shares.`],
        solution: solution(`EPS goes from ${each(alone)} to ${each(eps)}, ${way(percent!)}.`, [
          step('The savings after tax.', `${usd(v.save)} * (1 - 25%) = ${usd(saved)}`), step('The loan, and its interest after tax.', `${pct(v.part)} * ${usd(v.cost)} = ${usd(loan)}, ${usd(loan)} * ${pct(v.rate)} * (1 - 25%) = ${usd(paid)}`),
          step('Net income together.', `${usd(v.income)} + ${usd(v.earns)} + ${usd(saved)} - ${usd(paid)} = ${usd(netIncome)}`), step('The rest is paid in shares.', `(${usd(v.cost)} - ${usd(loan)}) // ${ps(v.price)} = ${sh(v.fresh)}`),
          step('EPS with the deal, and without it.', `${usd(netIncome)} // ${sh(r.shares)} = ${each(eps)}, ${usd(v.income)} // ${sh(v.shares)} = ${each(alone)}`), step('Compare the two.', `${each(eps)} // ${each(alone)} - 1 = ${pct(percent!)}`),
        ], RULE, `The loan costs ${usd(paid)} a year after tax and the savings bring ${usd(saved)}. Together they earn ${usd(netIncome)} on ${sh(r.shares)} shares, which is ${each(eps)} against ${each(alone)} alone. So it is ${pct(Math.abs(percent!))} ${verdict(percent!)}.`),
        seconds: 170,
      };
    }
    const v = draw(rng, (r) => { const m = buyer(r), cash = r.pick([0.2, 0.25]), debt = r.pick([0.3, 0.4, 0.5]), fresh = r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15, 20]), cost = (fresh * m.price) / (1 - cash - debt), low = r.pick([0.02, 0.04]), high = r.pick([0.06, 0.08, 0.1]), save = r.step(4, 60, 4), life = r.pick([5, 8, 10]), list = life * r.step(4, 40, 4), change = r.pick(CHANGES); return { ...m, cost, cash, debt, low, high, save, list, life, change, fresh, earns: m.eps * (1 + change) * (m.shares + fresh) - m.income - (save - cost * cash * low - cost * debt * high - list / life) * KEEP }; },
      (v) => v.cost >= 200 && v.cost <= 3000 && whole(v.price, v.fresh, v.cost / 10, v.cost * v.cash, v.cost * v.debt, v.earns, (v.save * KEEP), v.cost * v.cash * v.low * KEEP * 2, v.cost * v.debt * v.high * KEEP * 2, (v.list / v.life) * KEEP * 2) && cents(v.eps * (1 + v.change), (v.eps * (1 + v.change) * (v.shares + v.fresh) + (v.list / v.life) * KEEP) / (v.shares + v.fresh)) && v.fresh >= 2 && v.earns > 5 && v.save < 0.6 * v.earns && v.cost / v.earns > 8 && v.cost / v.earns < 30 && v.fresh / v.shares < 0.5 && v.list < 0.35 * v.cost && v.list > 0.05 * v.cost);
    const r = run({ buyer: side(v), target: { netIncome: v.earns, shares: 10 }, offer: { total: v.cost }, mix: { cash: v.cash, debt: v.debt, stock: 1 - v.cash - v.debt }, cashRate: v.low, debtRate: v.high, synergies: { yearly: v.save }, writeUps: { intangibles: v.list, years: v.life } }), saved = r.cost('synergies'), lost = -r.cost('cash'), paid = -r.cost('debt'), off = -r.cost('amortization'), { eps, alone, percent, netIncome, cashEps } = r.y, own = v.cost * v.cash, loan = v.cost * v.debt, stock = v.cost - own - loan;
    return {
      kind: 'grid', unit: 'usdm', decimals: 1, prompt: `${a} buys ${b} for ${usd(v.cost)}: ${pct(v.cash)} from its own cash, which was earning ${pct(v.low)}, ${pct(v.debt)} with a loan at ${pct(v.high)}, and the rest in new shares at ${ps(v.price)}. It expects savings of ${usd(v.save)} a year before tax. A customer list worth ${usd(v.list)} goes on the books and is written off over ${v.life} years. The tax rate is 25%. Write the costs as a plus, and a fall in EPS with a minus. You may need a calculator.`,
      head: ['$ in millions', 'Year 1'],
      rows: [
        { label: 'Buyer’s net income', cells: [v.income] }, { label: 'Target’s net income', cells: [v.earns] },
        { label: 'Savings, after tax', cells: [ask(saved, 'usdm', { decimals: 1, traps: [trap(v.save, 'Savings are extra profit, so tax comes off them.')] })] },
        { label: 'Interest lost on the cash, after tax', cells: [ask(lost, 'usdm', { decimals: 1, traps: [trap(own * v.low, 'That is before tax.')] })] },
        { label: 'Interest on the loan, after tax', cells: [ask(paid, 'usdm', { decimals: 1, traps: [trap(loan * v.high, 'That is before tax.')] })] },
        { label: 'Writing off the list, after tax', cells: [ask(off, 'usdm', { decimals: 1, traps: [trap(v.list / v.life, 'That is before tax.'), trap(v.list, `It is spread over ${v.life} years, and tax comes off it.`), trap(v.list * KEEP, `Only one of the ${v.life} years counts here.`)] })] },
        { label: 'Net income together', total: true, cells: [ask(netIncome, 'usdm', { decimals: 1, traps: [trap(netIncome + off, 'You left out writing off the list. It costs no cash, and it still lowers net income.')] })] },
        { label: 'Buyer’s shares before the deal', cells: [{ given: v.shares, unit: 'shares', decimals: 0 }] },
        { label: 'All the shares', cells: [ask(r.shares, 'shares', { decimals: 0, traps: [trap(v.fresh, 'Those are the new ones. Add the shares the buyer already had.'), trap(v.shares + v.cost / v.price, 'Only part of the price is paid in shares.')] })] },
        { label: 'EPS with the deal', cells: [ask(eps, 'ps', { traps: [trap(netIncome / v.shares, 'You left out the new shares.')] })] },
        { label: 'Change in EPS', total: true, cells: [ask(percent!, 'pct', { traps: changeTraps(eps, alone) })] },
        { label: 'EPS before writing off the list', cells: [ask(cashEps, 'ps', { traps: [trap((netIncome + v.list / v.life) / r.shares, 'Add it back after tax. The books had taken a tax saving on it as well.'), trap(eps, 'Add back what was written off this year, after tax.')] })] },
      ],
      hints: ['Four things change net income: the savings, the interest on the cash, the interest on the loan, and the list. Take tax off each.', `The cash is ${usd(own)}, the loan is ${usd(loan)}, and ${usd(stock)} is paid in shares.`],
      solution: solution(`EPS goes from ${each(alone)} to ${each(eps)}, ${way(percent!)}. Before the write-off it is ${each(cashEps)}.`, [
        step('The savings after tax.', `${usd(v.save)} * (1 - 25%) = ${usd(saved)}`), step('The cash stops earning.', `${usd(own)} * ${pct(v.low)} * (1 - 25%) = ${usd(lost)}`), step('The loan has to be paid for.', `${usd(loan)} * ${pct(v.high)} * (1 - 25%) = ${usd(paid)}`),
        step(`One of ${v.life} years of the customer list.`, `${usd(v.list)} // ${v.life} * (1 - 25%) = ${usd(off)}`), step('Net income together.', `${usd(v.income)} + ${usd(v.earns)} + ${usd(saved)} - ${usd(lost)} - ${usd(paid)} - ${usd(off)} = ${usd(netIncome)}`),
        step('The shares.', `${usd(stock)} // ${ps(v.price)} = ${sh(v.fresh)}, ${sh(v.shares)} + ${sh(v.fresh)} = ${sh(r.shares)}`), step(`EPS, against ${each(alone)} without the deal.`, `${usd(netIncome)} // ${sh(r.shares)} = ${each(eps)}, ${each(eps)} // ${each(alone)} - 1 = ${pct(percent!)}`),
        step('Writing off the list uses no cash. Many companies show EPS without it as well.', `(${usd(netIncome)} + ${usd(off)}) // ${sh(r.shares)} = ${each(cashEps)}`),
      ], RULE, `After tax the savings bring ${usd(saved)}. The cash costs ${usd(lost)}, the loan ${usd(paid)}, and writing off the customer list ${usd(off)}. That leaves ${usd(netIncome)} on ${sh(r.shares)} shares, so EPS is ${each(eps)}, ${way(percent!)}. Without the write-off, which uses no cash, it is ${each(cashEps)}.`),
      seconds: 260,
    };
  }),

  drill('ma.accretion/break-even', 'How much has to be saved?', [1, 2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 1) {
      const v = draw(rng, (r) => { const m = buyer(r), fresh = r.pick([5, 8, 10, 12, 15, 20, 25, 30]), need = r.step(2, 60, 2), all = m.shares + fresh; return { ...m, fresh, need, all, together: m.eps * all - need * KEEP }; }, (v) => whole(v.need * KEEP, v.together, v.price) && v.need * KEEP < 0.12 * v.together && v.need * KEEP > 0.015 * v.together && v.together > v.income && v.fresh / v.shares < 0.5);
      const input: MergerInput = { buyer: side(v), target: { netIncome: v.together - v.income, shares: 10 }, offer: { total: v.fresh * v.price }, mix: { stock: 1 } }, needed = synergiesToBreakEven(input).needed, missing = v.eps * v.all - v.together;
      return {
        kind: 'number', prompt: `${rng.pick([`Your model says that ${a} and ${b} together earn ${usd(v.together)} on ${sh(v.all)} shares.`, `After ${a} buys ${b}, there are ${sh(v.all)} shares and net income of ${usd(v.together)}.`])} Without the deal ${a} would earn ${each(v.eps)} a share. The tax rate is 25%. How much does the deal have to save, before tax, so that EPS does not fall?`,
        fields: [
          blank('missing', 'Net income that is missing', missing, 'usdm', { traps: [trap(v.eps * v.all, 'That is what they would have to earn. How much of it is missing?'), trap(needed, 'That is before tax. Net income is after tax.')] }),
          blank('needed', 'Savings needed, before tax', needed, 'usdm', { traps: [trap(missing, 'That is after tax. Savings are taxed, so it takes more than that.'), trap(missing * KEEP, 'You took tax off. Go the other way: which amount leaves this much after tax?'), trap(missing * (1 + TAX), 'Adding 25% is not enough. Divide by 75%.')] }),
        ],
        hints: [`${sh(v.all)} shares at ${each(v.eps)} each. How much net income is that?`, `${usd(missing)} is missing after tax. Which amount before tax leaves that?`],
        solution: solution(`${usd(needed)} a year before tax.`, [step('What they would have to earn to keep EPS where it is.', `${sh(v.all)} * ${each(v.eps)} = ${usd(v.eps * v.all)}`), step('What is missing.', `${usd(v.eps * v.all)} - ${usd(v.together)} = ${usd(missing)}`), step('Tax takes a quarter of every dollar saved, so divide by 75%.', `${usd(missing)} // (1 - 25%) = ${usd(needed)}`)],
          'Work out the missing net income, then divide by one less the tax rate.', `To keep ${each(v.eps)} on ${sh(v.all)} shares they need ${usd(v.eps * v.all)}. They have ${usd(v.together)}, so ${usd(missing)} is missing after tax. That is ${usd(needed)} of savings before tax.`),
        seconds: 55,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const m = buyer(r), fresh = r.pick([5, 8, 10, 12, 15, 20, 25, 30, 40]), need = r.step(4, 80, 2), all = m.shares + fresh; return { ...m, fresh, need, all, cost: fresh * m.price, earns: m.eps * fresh - need * KEEP }; }, (v) => whole(v.price, v.cost, v.earns, v.need * KEEP) && v.earns > 4 && v.need < 0.8 * v.earns && v.need > 0.1 * v.earns && v.cost / v.earns < 40 && v.fresh / v.shares < 0.6);
      const input: MergerInput = { buyer: side(v), target: { netIncome: v.earns, shares: 10 }, offer: { total: v.cost }, mix: { stock: 1 } }, r = run(input), needed = synergiesToBreakEven(input).needed, missing = v.eps * r.shares - r.y.netIncome;
      return {
        kind: 'number', prompt: `${a} wants to buy ${b} for ${usd(v.cost)} in new shares, and its boss will not accept a fall in earnings per share. How much do the two have to save a year, before tax? The tax rate is 25%.`,
        show: [facts([fact('What the buyer earns', v.income, 'usdm', 0), fact('The buyer’s shares', v.shares, 'shares', 0), fact('The buyer’s share price', v.price, 'ps', 0), fact('What the target earns', v.earns, 'usdm', 0)])],
        fields: [
          blank('eps', 'EPS with no savings', r.y.eps, 'ps', { traps: [trap(v.eps, BEFORE), trap(r.y.netIncome / v.shares, 'You left out the new shares.')] }),
          blank('needed', 'Savings needed, before tax', needed, 'usdm', { traps: [trap(missing, 'That is after tax. Savings are taxed, so it takes more than that.'), trap(missing * KEEP, 'You took tax off. Go the other way: which amount leaves this much after tax?'), trap((v.eps - r.y.eps) * v.shares / KEEP, 'Every share has to be made whole, the new ones too.')] }),
        ],
        hints: [`It takes ${sh(v.fresh)} new shares. How much would all the shares have to earn to keep EPS at ${each(v.eps)}?`, `They need ${usd(v.eps * r.shares)} and have ${usd(r.y.netIncome)}.`],
        solution: solution(`${usd(needed)} a year before tax.`, [
          step('The new shares.', `${usd(v.cost)} // ${ps(v.price)} = ${sh(v.fresh)}`), step('EPS with no savings, against what the buyer earns alone.', `${usd(r.y.netIncome)} // ${sh(r.shares)} = ${each(r.y.eps)}, ${usd(v.income)} // ${sh(v.shares)} = ${each(v.eps)}`),
          step('What all the shares together have to earn.', `${sh(r.shares)} * ${each(v.eps)} = ${usd(v.eps * r.shares)}`), step('What is missing after tax.', `${usd(v.eps * r.shares)} - ${usd(r.y.netIncome)} = ${usd(missing)}`), step('And before tax.', `${usd(missing)} // (1 - 25%) = ${usd(needed)}`),
          step(`There is a shorter way. The new holders need ${sh(v.fresh)} times ${each(v.eps)}, which is ${usd(v.fresh * v.eps)}, and the target brings ${usd(v.earns)}.`),
        ], 'The target has to earn for the new shares what the old shares earn. Savings fill the gap, and they are taxed.', `At ${each(v.eps)} a share, ${sh(r.shares)} shares need ${usd(v.eps * r.shares)}. The two earn ${usd(r.y.netIncome)}, so ${usd(missing)} is missing after tax, or ${usd(needed)} before tax.`),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => { const m = buyer(r), fresh = r.pick([5, 8, 10, 12, 15, 20, 25]), rate = r.pick([0.06, 0.08, 0.1]), part = r.pick([0.4, 0.5, 0.6]), first = r.pick([0.25, 0.4, 0.5]), need = r.step(4, 60, 2), stock = fresh * m.price, loan = (stock * part) / (1 - part); return { ...m, fresh, rate, part, first, need, stock, loan, cost: stock + loan, earns: m.eps * fresh + loan * rate * KEEP - need * KEEP }; },
      (v) => whole(v.price, v.cost, v.loan, v.earns, v.need * KEEP, v.loan * v.rate * KEEP * 2, v.need / v.first) && v.earns > 5 && v.need / v.first < 0.9 * v.earns && v.need > 0.08 * v.earns && v.cost / v.earns < 36 && v.cost / v.earns > 10 && v.fresh / v.shares < 0.5);
    const input: MergerInput = { buyer: side(v), target: { netIncome: v.earns, shares: 10 }, offer: { total: v.cost }, mix: { debt: v.part, stock: 1 - v.part }, debtRate: v.rate }, r = run(input), needed = synergiesToBreakEven(input).needed, full = needed / v.first, paid = -r.cost('debt'), missing = v.eps * r.shares - r.y.netIncome;
    return {
      kind: 'number', prompt: `${a} buys ${b} for ${usd(v.cost)}: ${usd(v.loan)} with a loan at ${pct(v.rate)}, and ${usd(v.stock)} in new shares. Savings take time. Only ${pct(v.first)} of the yearly amount will be there in the first year. How much has to be saved in that year before tax so that EPS holds, and how big a yearly amount does the plan have to reach? The tax rate is 25%.`,
      show: [facts([fact('What the buyer earns', v.income, 'usdm', 0), fact('The buyer’s shares', v.shares, 'shares', 0), fact('The buyer’s share price', v.price, 'ps', 0), fact('What the target earns', v.earns, 'usdm', 0)])],
      fields: [
        blank('needed', 'Saved in the first year, before tax', needed, 'usdm', { traps: [trap(missing, 'That is after tax. Savings are taxed, so it takes more than that.'), trap((missing - paid) / KEEP, 'You left out the interest on the loan.'), trap((missing + v.loan * v.rate - paid) / KEEP, 'You took off the interest before tax.')] }),
        blank('full', 'The yearly amount in the plan', full, 'usdm', { traps: [trap(needed * v.first, `Only ${pct(v.first)} arrives in the first year, so the plan has to be bigger than that and not smaller.`), trap(needed, `That has to be there in the first year already. It is only ${pct(v.first)} of the plan.`), trap(needed / (1 - v.first), `What arrives in the first year is ${pct(v.first)} of the plan. Divide by that.`)] }),
      ],
      hints: [`The loan costs ${usd(paid)} a year after tax, and there are ${sh(v.fresh)} new shares.`, `To keep ${each(v.eps)} a share they need ${usd(v.eps * r.shares)}. They have ${usd(r.y.netIncome)}.`],
      solution: solution(`${usd(needed)} in the first year, so a plan of ${usd(full)} a year.`, [
        step('The loan after tax, and the new shares.', `${usd(v.loan)} * ${pct(v.rate)} * (1 - 25%) = ${usd(paid)}, ${usd(v.stock)} // ${ps(v.price)} = ${sh(v.fresh)}`), step('Net income with no savings.', `${usd(v.income)} + ${usd(v.earns)} - ${usd(paid)} = ${usd(r.y.netIncome)}`),
        step(`What ${sh(r.shares)} shares have to earn to keep EPS.`, `${sh(r.shares)} * ${each(v.eps)} = ${usd(v.eps * r.shares)}`), step('What is missing, after tax and before.', `${usd(v.eps * r.shares)} - ${usd(r.y.netIncome)} = ${usd(missing)}, ${usd(missing)} // (1 - 25%) = ${usd(needed)}`), step(`That has to be ${pct(v.first)} of the plan.`, `${usd(needed)} // ${pct(v.first)} = ${usd(full)}`),
      ], 'Break-even savings are for one year. If only part of them has arrived by then, the plan has to be bigger.', `The first year needs ${usd(needed)} of savings before tax. Only ${pct(v.first)} arrives by then, so the plan has to reach ${usd(full)} a year. I would compare that with the target’s costs before I believed it.`),
      seconds: 150,
    };
  }),

  drill('ma.accretion/most', 'The most it can pay', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 2) {
      const v = draw(rng, (r) => { const m = buyer(r), rate = r.pick([0.06, 0.08, 0.1, 0.12]), earns = r.step(6, 90, 3), count = r.pick([5, 8, 10, 12, 15, 20, 25, 30, 40]), most = earns / (rate * KEEP), prem = r.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6]); return { ...m, rate, earns, count, most, prem, was: most / count / (1 + prem) }; }, (v) => whole(v.most, v.was) && cents(v.most / v.count) && v.was >= 6 && v.was <= 120 && (v.was * v.count) / v.earns >= 7 && v.most < 0.7 * v.income * v.pe);
      const best = highestPremium({ buyer: side(v), target: { netIncome: v.earns, shares: v.count, price: v.was }, offer: { premium: 0.05 }, mix: { debt: 1 }, debtRate: v.rate })!, now = v.was * v.count;
      return {
        kind: 'number', prompt: `${a} can borrow as much as it needs at ${pct(v.rate)}, and the tax rate is 25%. ${b} earns ${usd(v.earns)}. It has ${sh(v.count)} shares that trade at ${ps(v.was)}. How much can ${a} pay for all of them before its earnings per share fall, and what premium is that?`,
        fields: [
          blank('total', 'The most it can pay', best.total, 'usdm', { decimals: 0, traps: [trap(v.earns / v.rate, 'The rate is before tax, and what the target earns is after tax. Use the rate after tax.'), trap(now, 'That is what the target is worth on the market today.')] }),
          blank('premium', 'As a premium', best.premium!, 'pct', { traps: [trap(1 - now / best.total, 'You divided by the price paid. A premium is measured from the market price.'), trap(best.total / now, 'That is the price as a part of the market value. Take off the whole you started with.')] }),
        ],
        hints: ['EPS holds as long as the interest after tax is no more than what the target earns.', `After tax the loan costs ${pct(v.rate * KEEP)}. On which amount is that ${usd(v.earns)}?`],
        solution: solution(`${usd(best.total)}, a premium of ${pct(best.premium!)}.`, [
          step('What a borrowed dollar costs after tax.', `${pct(v.rate)} * (1 - 25%) = ${pct(v.rate * KEEP)}`), step(`The target’s profit can pay for this much.`, `${usd(v.earns)} // ${pct(v.rate * KEEP)} = ${usd(best.total)}`), step('What the market says it is worth.', `${sh(v.count)} * ${ps(v.was)} = ${usd(now)}`), step('The premium.', `${usd(best.total)} // ${usd(now)} - 1 = ${pct(best.premium!)}`),
          step(`As a multiple of earnings it is one divided by the cost: ${mx(roundTo(best.pe!, 1))}. That multiple only depends on the rate and the tax.`),
        ], 'With a loan, the highest P/E you can pay without hurting EPS is one divided by the rate after tax.', `The loan costs ${pct(v.rate * KEEP)} after tax, so ${usd(v.earns)} of profit pays for ${usd(best.total)}. That is ${mx(roundTo(best.pe!, 1))} earnings and a ${pct(best.premium!)} premium. It tells me what EPS can take. What the company is worth is another question.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const m = buyer(r), rate = r.pick([0.06, 0.08, 0.1, 0.12]), part = r.pick([0.25, 0.4, 0.5, 0.6, 0.75]), earns = r.step(6, 90, 3), count = r.pick([5, 8, 10, 12, 15, 20, 25, 30, 40]), blend = part * rate * KEEP + (1 - part) / m.pe, most = earns / blend, prem = r.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6]); return { ...m, rate, part, earns, count, blend, most, prem, was: most / count / (1 + prem) }; },
      (v) => whole(v.most, v.was, v.blend * 2000) && cents(v.most / v.count) && v.was >= 6 && v.was <= 120 && (v.was * v.count) / v.earns >= 7 && v.most < 0.8 * v.income * v.pe && Math.abs(v.rate * KEEP - 1 / v.pe) > 0.004);
    const best = highestPremium({ buyer: side(v), target: { netIncome: v.earns, shares: v.count, price: v.was }, offer: { premium: 0.05 }, mix: { debt: v.part, stock: 1 - v.part }, debtRate: v.rate })!, now = v.was * v.count, loan = v.rate * KEEP, own = 1 / v.pe;
    return {
      kind: 'number', prompt: `${a} trades at ${mx(v.pe)} earnings and can borrow at ${pct(v.rate)}. It wants to pay ${pct(v.part)} of the price for ${b} with a loan and the rest in new shares. ${b} earns ${usd(v.earns)}, and its ${sh(v.count)} shares trade at ${ps(v.was)}. The tax rate is 25%. What is the most it can pay before EPS falls?`,
      fields: [
        blank('blend', 'What a dollar of the price costs', v.blend, 'pct', { decimals: 2, traps: [trap(loan, 'That is the loan alone. Part of the price is paid in shares.'), trap(own, 'That is the shares alone. Part of the price is a loan.'), trap((loan + own) / 2, 'That is the plain average. Weight each by how much of the price it pays.'), trap(v.part * v.rate + (1 - v.part) * own, 'The interest is after tax here.')] }),
        blank('total', 'The most it can pay', best.total, 'usdm', { decimals: 0, traps: [trap(v.earns / loan, 'That is with a loan alone.'), trap(v.earns / own, 'That is with shares alone.')] }),
        blank('premium', 'As a premium', best.premium!, 'pct', { traps: [trap(1 - now / best.total, 'You divided by the price paid. A premium is measured from the market price.')] }),
      ],
      hints: ['A dollar of loan costs its rate after tax. A dollar of new shares costs what a dollar of the buyer’s stock earns, which is one divided by its P/E.', `The loan costs ${pct(loan)} and the shares cost ${pct(own, 2)}. Now weight them.`],
      solution: solution(`${usd(best.total)}, a premium of ${pct(best.premium!)}.`, [
        step('A dollar of loan, after tax.', `${pct(v.rate)} * (1 - 25%) = ${pct(loan)}`), step('A dollar of new shares has to earn what the old ones earn.', `1 // ${v.pe} = ${pct(own, 2)}`), step('The two together.', `${pct(v.part)} * ${pct(loan)} + ${pct(1 - v.part)} * ${pct(own, 2)} = ${pct(v.blend, 2)}`),
        step('The target’s profit pays for this much.', `${usd(v.earns)} // ${pct(v.blend, 2)} = ${usd(best.total)}`), step('Against the market value.', `${usd(best.total)} // (${sh(v.count)} * ${ps(v.was)}) - 1 = ${pct(best.premium!)}`),
      ], 'Weight what each kind of money costs after tax. The target has to earn at least that on the price.', `The loan costs ${pct(loan)} after tax and the stock ${pct(own, 2)}, so the mix costs ${pct(v.blend, 2)}. ${usd(v.earns)} of profit then pays for ${usd(best.total)}, a ${pct(best.premium!)} premium. Savings would let it pay more.`),
      seconds: 120,
    };
  }),

  drill('ma.accretion/walk', 'Walk through the model, in order', [1, 2], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 1) {
      const all: [string, string][] = [
        [rng.pick(['Work out the price: what one target share gets, times all of the target’s shares.', 'Decide on a premium, and multiply the offer for one share by all of the target’s shares.']), 'Everything else depends on what is paid.'],
        [rng.pick(['Decide how much of the price is cash, how much is a loan and how much is new shares.', 'Split the price into cash, new debt and new shares.']), 'You can only do this once you know the price.'],
        [rng.pick(['Work out what that money costs: the interest after tax, and how many new shares it takes.', 'Turn each kind of money into its cost: interest after tax, and a number of new shares.']), 'It follows from how the price is split.'],
        [rng.pick(['Add the two net incomes and the savings, and take off that interest.', 'Put the two net incomes together, with the savings and the interest you have just worked out.']), 'You need the interest first.'],
        [rng.pick(['Divide by all the shares, old and new.', 'Spread it over the buyer’s old shares and the new ones.']), 'Net income comes first, and then what each share gets.'],
        [rng.pick(['Compare with what the buyer would have earned a share by itself.', 'Hold it against the EPS the buyer would have had without the deal.']), 'Now you can say accretive or dilutive.'],
        [rng.pick(['Change the price, the mix and the savings, and see when the answer turns.', 'Try other prices and other mixes, and find the point where it stops working.']), 'A model is there to be changed. One answer is not enough for a board.'],
      ], out = rng.pick([1, 2, 6, 6, 7]), kept = all.filter((_, i) => i !== out);
      return {
        kind: 'order', prompt: `${rng.pick([`${a} is thinking about buying ${b}.`, `You build the first model of ${a} buying ${b}.`])} The interviewer says: “Walk me through a merger model.” Put the steps in the order in which you can do them.`,
        items: kept.map(([text]) => text), first: 'First', last: 'Last',
        hints: ['Ask of each step which numbers it needs. They have to come from a step above it.', 'It starts with the price and ends with a comparison.'],
        solution: solution('Price, how it is paid, what that costs, net income together, all the shares, compare.', kept.map(([text, why]) => step(`**${text}** ${why}`)), RULE, 'First the price, and how it is paid. Then what the money costs: interest after tax, and new shares. I add the two net incomes and the savings, and take off the interest and the yearly write-off of new intangibles. Then I divide by all the shares, and compare with the buyer’s own EPS.'),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => { const m = buyer(r), fresh = r.pick([4, 5, 8, 10, 12, 15, 20, 25]), rate = r.pick([0.06, 0.08, 0.1]), change = r.pick(CHANGES), count = r.pick([5, 8, 10, 15, 20, 25, 30, 40]), cost = 2 * fresh * m.price; return { ...m, fresh, rate, change, count, cost, earns: m.eps * (1 + change) * (m.shares + fresh) - m.income + (cost / 2) * rate * KEEP }; },
      (v) => whole(v.price, v.cost, v.cost / 2, v.earns, (v.cost / 2) * v.rate * KEEP) && cents(v.eps * (1 + v.change), v.cost / v.count) && v.cost / v.count >= 8 && v.cost / v.count <= 150 && v.earns > 5 && v.cost / v.earns > 8 && v.cost / v.earns < 30 && v.fresh / v.shares < 0.5);
    const r = run({ buyer: side(v), target: { netIncome: v.earns, shares: v.count }, offer: { total: v.cost }, mix: { debt: 0.5, stock: 0.5 }, debtRate: v.rate }), paid = -r.cost('debt'), { eps, alone, percent, netIncome } = r.y;
    const lines = [
      `The offer is ${ps(v.cost / v.count)} for each of the ${sh(v.count)} target shares, so the price is ${usd(v.cost)}.`, `Half of that is a loan of ${usd(v.cost / 2)}, and half is paid in new shares.`,
      `The loan costs ${usd(paid)} a year after tax, and the other half takes ${sh(v.fresh)} new shares.`, `The two companies earn ${usd(netIncome)} together once that interest is paid.`, `Spread over ${sh(r.shares)} shares, that is ${each(eps)} each.`,
      `Alone the buyer earns ${each(alone)} a share, so the deal is ${pct(Math.abs(percent!))} ${verdict(percent!)}.`,
    ];
    return {
      kind: 'order', prompt: `A colleague’s notes on ${a} buying ${b} have come apart. Every line is right, but they are out of order. Put them in the order in which one leads to the next.`,
      items: lines, first: 'First', last: 'Last',
      hints: ['Look for a number that turns up in two lines. The line that works it out comes first.', 'It starts with the price and ends with the word that answers the question.'],
      solution: solution(`The price comes first. The answer, ${pct(Math.abs(percent!))} ${verdict(percent!)}, comes last.`, lines.map((l) => step(l)), RULE, `The price is ${usd(v.cost)}, half loan and half stock. After ${usd(paid)} of interest the two earn ${usd(netIncome)} on ${sh(r.shares)} shares. That is ${each(eps)} against ${each(alone)}, so ${pct(Math.abs(percent!))} ${verdict(percent!)}.`),
      seconds: 70,
    };
  }),

  drill('ma.accretion/slip', 'One line is wrong', [2, 3], (rng, level) => slip(rng, level)),
];

/** Somebody's page with one mistake in it. Every line below the mistake follows from it, so only one line is worked out the wrong way. */
function slip(rng: Rng, level: number): ReturnType<Drill['make']> {
  const [a, b] = companyNames(rng, 2), deep = level === 3;
  const v = draw(rng, (r) => { const m = buyer(r), part = r.pick([0.4, 0.5, 0.6]), fresh = r.pick([5, 6, 8, 10, 12, 15, 20, 25]), rate = r.pick([0.06, 0.08, 0.1]), save = r.step(8, 60, 4), earns = r.step(10, 200, 2), list = r.step(40, 200, 20), stock = fresh * m.price; return { ...m, part, fresh, rate, save, earns, list, stock, cost: stock / (1 - part) }; },
    (v) => { const loan = v.cost * v.part; return whole(v.price, v.cost, loan, v.cost / v.price, v.save * KEEP, v.save * KEEP * 0.5, loan * v.rate, loan * v.rate * KEEP, (v.list / 10) * KEEP * 2) && v.save < 0.6 * v.earns && v.cost / v.earns > 9 && v.cost / v.earns < 26 && v.fresh / v.shares < 0.4 && v.fresh / v.shares > 0.08 && v.list < 0.3 * v.cost && v.list > 0.08 * v.cost; });
  const loan = v.cost * v.part, input: MergerInput = { buyer: side(v), target: { netIncome: v.earns, shares: 10 }, offer: { total: v.cost }, mix: { debt: v.part, stock: 1 - v.part }, debtRate: v.rate, synergies: { yearly: v.save, reached: deep ? [0.5, 1] : [1] }, writeUps: deep ? { intangibles: v.list, years: 10 } : undefined };
  const r = run(input), good = { saved: r.cost('synergies'), paid: -r.cost('debt'), off: -r.cost('amortization') || 0, fresh: v.fresh };
  type Line = 'saved' | 'paid' | 'off' | 'income' | 'fresh' | 'eps';
  const wrong = rng.pick<Line>(deep ? ['saved', 'paid', 'off', 'income', 'fresh', 'eps'] : ['saved', 'paid', 'income', 'fresh', 'eps']), half = deep && rng.pick([true, false]);
  const saved = wrong === 'saved' ? (half ? v.save * KEEP : v.save * (deep ? 0.5 : 1)) : good.saved, paid = wrong === 'paid' ? loan * v.rate : good.paid, off = wrong === 'off' ? v.list / 10 : good.off, fresh = wrong === 'fresh' ? v.cost / v.price : good.fresh;
  const total = v.income + v.earns + saved - off - paid, income = wrong === 'income' ? total + 2 * paid : total, eps = income / (v.shares + (wrong === 'eps' ? 0 : fresh)), change = eps / v.eps - 1, whole1 = v.shares + fresh;
  const says: Record<Line, { name: string; good: string; bad: string }> = {
    saved: { name: 'Savings, after tax', good: `${deep ? 'Half of ' : ''}${usd(v.save)}${deep ? ' in the first year' : ''}, less a quarter for tax, is ${usd(good.saved)}. This line is right.`, bad: half ? `${usd(v.save * KEEP)} is the full amount after tax. Only half of the savings arrive in the first year, so it should be ${usd(good.saved)}.` : `${usd(saved)} is before tax. Savings are extra profit, so tax comes off, and it should be ${usd(good.saved)}.` },
    paid: { name: 'Interest on the loan, after tax', good: `${usd(loan)} at ${pct(v.rate)} is ${usd(loan * v.rate)}, and ${usd(good.paid)} after tax. This line is right.`, bad: `${usd(loan * v.rate)} is before tax. Interest lowers the tax bill, so it costs ${usd(good.paid)}.` },
    off: { name: 'Writing off the customer list, after tax', good: `A tenth of ${usd(v.list)} is ${usd(v.list / 10)}, and ${usd(good.off)} after tax. This line is right.`, bad: `${usd(v.list / 10)} is before tax. The books take a tax saving on it, so it should be ${usd(good.off)}.` },
    income: { name: 'Net income together', good: 'It adds up the lines above it. This line is right.', bad: `The interest was added. It is a cost, so it comes off, and the total should be ${usd(total)}.` },
    fresh: { name: 'New shares', good: `Only the part paid in stock needs new shares: ${usd(v.stock)} at ${ps(v.price)} each is ${sh(good.fresh)}. This line is right.`, bad: `${sh(fresh)} is the whole price in shares. ${usd(loan)} of it is a loan, so it takes only ${sh(good.fresh)}.` },
    eps: { name: 'EPS with the deal', good: `It is the net income above over the ${sh(whole1)} shares there are now. This line is right.`, bad: `It divides by the ${sh(v.shares)} shares the buyer had before. With the ${sh(good.fresh)} new ones there are ${sh(r.shares)}, so it should be ${each(r.y.eps)}.` },
  };
  const order: Line[] = deep ? ['saved', 'off', 'paid', 'income', 'fresh', 'eps'] : ['saved', 'paid', 'income', 'fresh', 'eps'];
  const shown: Record<Line, string> = { saved: usd(saved), paid: `-${usd(paid)}`, off: `-${usd(off)}`, income: usd(income), fresh: sh(fresh), eps: each(eps) };
  return {
    kind: 'choice', prompt: `An intern has worked out what happens to ${a}’s earnings per share when it buys ${b} for ${usd(v.cost)}. ${pct(v.part)} of the price is a loan at ${pct(v.rate)} and the rest is new shares. ${deep ? `Savings are ${usd(v.save)} a year before tax, and half of that arrives in the first year. A customer list worth ${usd(v.list)} is written off over 10 years.` : `Savings are ${usd(v.save)} a year before tax.`} The tax rate is 25%. One line is worked out wrongly, and the lines below it carry the mistake along. Which one is it?`,
    show: [
      facts([fact('The buyer’s shares', v.shares, 'shares', 0), fact('The buyer’s share price', v.price, 'ps', 0)]),
      { type: 'table', title: 'Year 1', head: ['', 'The intern’s page'], rows: [['Buyer’s net income', usd(v.income)], ['Target’s net income', usd(v.earns)], ...order.map((l) => [says[l].name, shown[l]]), ['EPS without the deal', each(v.eps)], ['Change in EPS', pct(change)]] },
    ],
    options: options(says[wrong].name, says[wrong].bad, order.filter((l) => l !== wrong).map((l) => [says[l].name, says[l].good])),
    hints: ['Work each line out yourself, from the top. Stop at the first one that does not agree.', 'Ask three things: is it after tax, is it only for the part it belongs to, and does it go the right way?'],
    solution: solution(`${says[wrong].name}.`, [...order.map((l) => step(`**${says[l].name}.** ${l === wrong ? says[l].bad : says[l].good}`)), step(`Put right, EPS is ${each(r.y.eps)} and the change is ${pct(r.y.percent!)}. The page says ${pct(change)}.`)], 'Check a page from the top. For each line ask whether it is after tax, whether it uses the right base, and whether the sign is right.', `The mistake is in the line “${says[wrong].name}”. ${says[wrong].bad} That changes the result from ${pct(change)} to ${pct(r.y.percent!)}.`),
    seconds: deep ? 130 : 100,
  };
}
