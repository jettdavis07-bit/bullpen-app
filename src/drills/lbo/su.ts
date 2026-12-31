/** Sources and uses: what has to be paid on the day a deal closes, who pays it, what the seller takes home, and an owner who stays in. */
import { runLbo, type LboInput } from '~/finance/lbo';
import { chain, companyName, drill, fact, facts, pct, spare, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, mx, usd, whole, type Card } from './_kit';

const RULE = 'Add up everything that has to be paid. Take off the debt and everybody else’s money. The rest is the fund’s check.';
/** The parts of the table that these drills ask about, from the engine. */
function closing(input: LboInput) {
  const o = runLbo(input).opening, use = (id: string) => o.uses.find((l) => l.id === id)?.amount ?? 0;
  return { price: o.ev, shares: o.equityPrice ?? 0, uses: o.total, debt: o.debt, check: o.sponsor, equity: o.equity, use };
}
const loans = (...xs: [name: string, turns: number, fee?: number][]): LboInput['debt'] => xs.map(([name, turns, fee = 0], i) => ({ id: `loan${i}`, name, kind: i ? ('seniorNotes' as const) : ('termB' as const), turns, rate: 0.08, fee }));

const SIDES: Card[] = [
  ['A loan from a group of banks', 'source', 'Lenders bring this money on the day the deal closes.'],
  ['Notes sold to investors to pay for the deal', 'source', 'It is new debt, and the money goes to the seller.'],
  ['The fund’s own check', 'source', 'It is what is left to pay after everybody else’s money.'],
  ['The part of the company that the founder keeps instead of cash', 'source', 'The founder pays for a piece of the new company with a piece of the old one. It means less cash is needed.'],
  ['A part of the price that the seller lends to the buyer', 'source', 'It is a seller note. The seller waits for that money, so nobody has to bring it today.'],
  ['Cash in the target’s bank account that the buyer may use', 'source', 'It helps to pay for the deal, so it is a source.'],
  ['Money that managers put into the new company', 'source', 'They buy shares next to the fund, so it pays for part of the deal.'],
  ['The price of the company', 'use', 'It is the biggest thing to pay.'],
  ['Paying off the loans the target already has', 'use', 'The old lenders want their money back when the company changes hands. If the price is debt-free, the money comes out of the price and has no line of its own.'],
  ['The bankers and lawyers who worked on the deal', 'use', 'They are paid on closing day.'],
  ['What the lenders charge for arranging the loan', 'use', 'It is a fee, paid on closing day.'],
  ['Cash put into the company so that it can pay its bills', 'use', 'Somebody has to bring it, just like the price.'],
  ['The company’s EBITDA in the last twelve months', 'none', 'The price is based on it, but nobody brings it to the closing.'],
  ['Interest on the new loan in the first year', 'none', 'The company pays it later, out of its own cash.'],
  ['A credit line that nobody has drawn yet', 'none', 'No money moves until it is drawn. It is there for later.'],
  ['Goodwill', 'none', 'It is a line on the balance sheet after the deal. No cash moves for it.'],
  ['New machines the company will buy next year', 'none', 'That comes out of next year’s cash.'],
  ['The price the fund hopes to sell at in five years', 'none', 'That is the other end of the deal. The table is about the first day.'],
];

export const drills: Drill[] = [
  drill('lbo.su/sides', 'Source, use or neither?', [1], (rng) => {
    const cards = deal(rng, SIDES, { source: 3, use: 2, none: 2 });
    return {
      kind: 'sort', prompt: `A fund buys ${companyName(rng)}. Think of the day the deal closes. Which of these bring money in, which are paid out of it, and which are not in the table at all?`,
      bins: [{ id: 'source', label: 'Source' }, { id: 'use', label: 'Use' }, { id: 'none', label: 'Neither' }], cards,
      hints: ['A use is something that has to be paid on the day the deal closes. A source is what pays for it.', 'A source need not be cash. An owner who keeps shares, or who waits for part of the price, pays for a part of the deal too.'],
      solution: solution('Ask of each one: does it have to be paid on closing day, or does it help to pay?', cardSteps(cards), 'Uses are what has to be paid on closing day. Sources are everything that covers it, in cash or not. The two sides are always equal.', 'Sources and uses is about one day only. What has to be paid that day is a use, what covers it is a source, and everything that happens later is left out. An owner who keeps shares or lends us part of the price is a source too, although no cash comes in.'),
      seconds: 50,
    };
  }),

  drill('lbo.su/table', 'Fill in the sources and uses', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ e: r.step(20, 120, 10), m: r.int(7, 12), t: r.pick([4, 4.5, 5, 5.5, 6]), fees: r.step(5, 30, 5), cash: r.step(5, 30, 5) }), (v) => v.fees < 0.03 * v.e * v.m && v.fees > 0.01 * v.e * v.m && v.cash !== v.fees && whole(v.e * v.t) && v.t / v.m > 0.4 && v.t / v.m < 0.62);
      const c = closing({ revenue: v.e * 5, ebitda: v.e, price: v.m, minCash: v.cash, dealFees: v.fees / (v.e * v.m), debt: loans(['Loan', v.t]) }), price = c.price;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${rng.pick([`A fund buys ${name} for ${mx(v.m)} its EBITDA of ${usd(v.e)}. Lenders give ${mx(v.t)} EBITDA.`, `${name} has EBITDA of ${usd(v.e)}. A fund pays ${mx(v.m)} for it, and lenders put up ${mx(v.t)}.`])} Fees are ${usd(v.fees)}, and the company needs ${usd(v.cash)} of cash to start with. How big is the fund’s check?`,
        head: ['$ in millions', 'Amount'],
        rows: [
          { label: 'Uses', cells: [], head: true }, { label: 'Price', cells: [ask(price, 'usdm', { decimals: 0, traps: [trap(c.debt, 'That is what the lenders give. The price is EBITDA times the multiple paid.')] })] }, { label: 'Fees', cells: [v.fees] }, { label: 'Cash for the company', cells: [v.cash] },
          { label: 'Total uses', total: true, cells: [ask(c.uses, 'usdm', { decimals: 0, traps: [trap(price, 'The fees and the cash have to be paid too.'), trap(price + v.fees, 'You left out the cash for the company. Somebody has to bring it.'), trap(price + v.fees - v.cash, 'The company needs that cash, so somebody has to bring it. Add it.')] })] },
          { label: 'Sources', cells: [], head: true }, { label: 'Debt', cells: [ask(c.debt, 'usdm', { decimals: 0, traps: [trap(price * v.t, 'Lenders count in EBITDA. Multiply EBITDA by what they give.')] })] },
          { label: 'The fund’s check', cells: [ask(c.check, 'usdm', { decimals: 0, traps: [trap(price - c.debt, `That leaves ${usd(v.fees + v.cash)} of fees and cash that nobody pays.`), trap(price + v.fees - c.debt, `You forgot the ${usd(v.cash)} of cash for the company.`), trap(price + v.cash - c.debt, `You forgot the ${usd(v.fees)} of fees.`)] })] },
          { label: 'Total sources', total: true, cells: [ask(c.uses, 'usdm', { decimals: 0, traps: [trap(price, 'Both sides of the table have the same total.')] })] },
        ],
        hints: ['Fill in the uses first. Then the debt. The check comes last.', `Everything that has to be paid comes to ${usd(c.uses)}. How much of that do lenders bring?`],
        solution: solution(`The fund pays ${usd(c.check)}.`, [step('The price is EBITDA times the multiple.', `${v.m} * ${usd(v.e)} = ${usd(price)}`), step('Fees and cash have to be paid as well.', `${usd(price)} + ${usd(v.fees)} + ${usd(v.cash)} = ${usd(c.uses)}`), step('Lenders count in EBITDA too.', `${v.t} * ${usd(v.e)} = ${usd(c.debt)}`), step('The fund brings what is missing.', `${usd(c.uses)} - ${usd(c.debt)} = ${usd(c.check)}`)], RULE, `The price is ${usd(price)}. With fees and cash I need ${usd(c.uses)}. Lenders give me ${usd(c.debt)}, so my check is ${usd(c.check)}, about ${pct(c.check / c.uses, 0)} of the total.`),
        seconds: 75,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ e: r.step(40, 160, 10), m: r.int(8, 13), a: r.pick([3, 3.5, 4]), b: r.pick([1, 1.5, 2]), deal: r.pick([0.01, 0.015, 0.02]), fin: r.pick([0.02, 0.025, 0.03]), cash: r.step(5, 30, 5), roll: r.step(10, 80, 10) }), (v) => { const p = v.e * v.m, d = v.e * (v.a + v.b); return whole(v.e * v.a, v.e * v.b, p * v.deal, d * v.fin) && d / p < 0.62 && d / p > 0.4 && v.roll < 0.3 * (p - d) && v.roll > 0.06 * (p - d); });
      const c = closing({ revenue: v.e * 5, ebitda: v.e, price: v.m, minCash: v.cash, dealFees: v.deal, rollover: v.roll, debt: loans(['Term loan', v.a, v.fin], ['Notes', v.b, v.fin]) }), price = c.price, dealFee = price * v.deal, finFee = c.debt * v.fin, term = v.e * v.a, notes = v.e * v.b;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `A fund buys ${name} for ${mx(v.m)} its EBITDA of ${usd(v.e)}. It takes a term loan of ${mx(v.a)} EBITDA and notes of ${mx(v.b)}. Advisers cost ${pct(v.deal)} of the price, and lenders charge ${pct(v.fin)} of what they lend. ${usd(v.cash)} of cash stays in the company, and the managers put in ${usd(v.roll)}. Fill in the table.`,
        head: ['$ in millions', 'Amount'],
        rows: [
          { label: 'Uses', cells: [], head: true }, { label: 'Price', cells: [ask(price, 'usdm', { decimals: 0 })] },
          { label: 'Advisers', cells: [ask(dealFee, 'usdm', { decimals: 0, traps: [trap(c.debt * v.deal, 'Advisers charge on the price of the company. You took the debt.')] })] },
          { label: 'Fees to lenders', cells: [ask(finFee, 'usdm', { decimals: 0, traps: [trap(price * v.fin, 'Lenders charge on what they lend. You took the price.'), trap(term * v.fin, 'You left out the fee on the notes.')] })] },
          { label: 'Cash for the company', cells: [v.cash] },
          { label: 'Total uses', total: true, cells: [ask(c.uses, 'usdm', { decimals: 0, traps: [trap(price, 'The fees and the cash have to be paid too.'), trap(price + dealFee + finFee, 'You left out the cash that stays in the company.')] })] },
          { label: 'Sources', cells: [], head: true }, { label: 'Term loan', cells: [ask(term, 'usdm', { decimals: 0 })] }, { label: 'Notes', cells: [ask(notes, 'usdm', { decimals: 0 })] }, { label: 'Managers', cells: [v.roll] },
          { label: 'The fund’s check', cells: [ask(c.check, 'usdm', { decimals: 0, traps: [trap(c.uses - c.debt, `The managers bring ${usd(v.roll)} of that. The fund pays the rest.`), trap(price - c.debt - v.roll, 'That leaves the fees and the cash for the company unpaid.')] })] },
          { label: 'The fund’s share of the equity', cells: [ask(c.check / c.equity, 'pct', { traps: [trap(c.check / c.uses, 'That is its share of all the money. Equity is only what the fund and the managers put in.')] })] },
        ],
        hints: ['Go down the uses first. Each fee has its own base: one is on the price, the other on the debt.', `The uses come to ${usd(c.uses)}, and lenders bring ${usd(c.debt)} of that.`],
        solution: solution(`The fund pays ${usd(c.check)} and owns ${pct(c.check / c.equity)}.`, [
          step('The price.', `${v.m} * ${usd(v.e)} = ${usd(price)}`), step('Advisers charge on the price.', `${pct(v.deal)} * ${usd(price)} = ${usd(dealFee)}`), step('Lenders charge on the debt, which is both loans together.', `${pct(v.fin)} * (${usd(term)} + ${usd(notes)}) = ${usd(finFee)}`),
          step('Everything that has to be paid.', `${chain([['Price', price], ['Advisers', dealFee], ['Lenders', finFee], ['Cash', v.cash]])} = ${usd(c.uses)}`), step('Take off the loans and the managers’ money.', `${usd(c.uses)} - ${usd(c.debt)} - ${usd(v.roll)} = ${usd(c.check)}`), step('The fund and the managers share the equity.', `${usd(c.check)} / (${usd(c.check)} + ${usd(v.roll)}) = ${pct(c.check / c.equity)}`),
        ], RULE, `The uses are ${usd(price)} for the company, ${usd(dealFee + finFee)} of fees and ${usd(v.cash)} of cash, so ${usd(c.uses)}. Lenders bring ${usd(c.debt)} and the managers ${usd(v.roll)}. The rest is my check, ${usd(c.check)}.`),
        seconds: 150,
      };
    }
    const v = draw(rng, (r) => ({ share: r.step(12, 60, 4), prem: r.pick([0.2, 0.25, 0.3, 0.35, 0.4]), shares: r.step(10, 40, 2), old: r.step(40, 300, 20), own: r.step(10, 80, 10), e: r.step(40, 160, 5), t: r.pick([4.5, 5, 5.5, 6]), fees: r.step(10, 40, 5) }), (v) => {
      const eq = v.share * (1 + v.prem) * v.shares, ev = eq + v.old - v.own, m = ev / v.e, d = v.e * v.t;
      return whole(eq, v.share * (1 + v.prem) * 10, d, v.share * v.shares) && eq > 250 && m > 8 && m < 13 && v.old / v.e < 2.6 && v.old > v.own + 20 && d / ev < 0.62 && d / ev > 0.4 && v.fees > 0.015 * ev && v.fees < 0.035 * ev;
    });
    const ev = v.share * (1 + v.prem) * v.shares + v.old - v.own, c = closing({ revenue: v.e * 5, ebitda: v.e, price: { share: v.share, premium: v.prem, shares: v.shares, debt: v.old, cash: v.own }, dealFees: v.fees / ev, debt: loans(['Loan', v.t]) }), offer = v.share * (1 + v.prem);
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} is on the stock market. A fund offers a premium of ${pct(v.prem)} for all of the shares. Its old debt has to be repaid, and all of its cash can help to pay for the deal. Lenders give ${mx(v.t)} EBITDA. How big is the fund’s check?`,
      show: [facts([fact('Share price today', v.share, 'ps', 0), fact('Diluted shares at the offer, in millions', v.shares, 'num', 0), fact('Old debt', v.old, 'usdm', 0), fact('Cash', v.own, 'usdm', 0), fact('EBITDA', v.e, 'usdm', 0), fact('Fees', v.fees, 'usdm', 0)])],
      head: ['$ in millions', 'Amount'],
      rows: [
        { label: 'Uses', cells: [], head: true },
        { label: 'Price of the shares', cells: [ask(c.shares, 'usdm', { decimals: 0, traps: [trap(v.share * v.shares, 'That is at today’s price. Holders get the premium on top.'), trap(c.shares + v.old - v.own, 'That is the price of the business. The next line repays the debt, so here you need the shares only.'), trap(v.share * v.prem * v.shares, 'That is only the premium.')] })] },
        { label: 'Repay the old debt', cells: [ask(v.old, 'usdm', { decimals: 0, traps: [trap(v.old - v.own, 'Put the whole debt here. The cash goes under the sources.')] })] }, { label: 'Fees', cells: [v.fees] },
        { label: 'Total uses', total: true, cells: [ask(c.uses, 'usdm', { decimals: 0, traps: [trap(c.uses - v.old, 'You left out the old debt. Its lenders are repaid on closing day.'), trap(c.uses - v.fees, 'You left out the fees.')] })] },
        { label: 'Sources', cells: [], head: true }, { label: 'New debt', cells: [ask(c.debt, 'usdm', { decimals: 0 })] }, { label: 'The company’s own cash', cells: [v.own] },
        { label: 'The fund’s check', cells: [ask(c.check, 'usdm', { decimals: 0, traps: [trap(c.uses - c.debt, `The company’s ${usd(v.own)} of cash pays for part of it.`), trap(c.uses - v.old - c.debt - v.own, 'You left out the old debt. Its lenders are repaid on closing day.'), trap(c.shares - c.debt, 'The old debt and the fees have to be paid as well.')] })] },
      ],
      hints: [`Each share costs ${v.share} dollars plus ${pct(v.prem)}. How many are there?`, `The shares cost ${usd(c.shares)}. The old lenders and the advisers have to be paid too.`],
      solution: solution(`The fund pays ${usd(c.check)}.`, [
        step('What one share costs with the premium, times all of them, in millions.', `$${v.share} * (1 + ${pct(v.prem)}) * ${v.shares} = ${Math.round(c.shares)}`), step('The old lenders and the fees are paid the same day.', `${usd(c.shares)} + ${usd(v.old)} + ${usd(v.fees)} = ${usd(c.uses)}`), step('The new lenders.', `${v.t} * ${usd(v.e)} = ${usd(c.debt)}`),
        step('The company’s own cash helps, and the fund pays the rest.', `${usd(c.uses)} - ${usd(c.debt)} - ${usd(v.own)} = ${usd(c.check)}`), step(`Check the price as a multiple. Shares plus old debt less cash is the price of the business.`, `(${usd(c.shares)} + ${usd(v.old)} - ${usd(v.own)}) / ${usd(v.e)} = ${mx(ev / v.e)}`),
      ], 'With a listed company you buy the shares and repay the debt, in two lines. Its cash is a source.', `At a ${pct(v.prem)} premium each share costs ${offer % 1 ? `$${offer.toFixed(2)}` : `$${offer}`}, so ${usd(c.shares)} for all of them. I repay ${usd(v.old)} of old debt and pay ${usd(v.fees)} of fees, ${usd(c.uses)} in all. New debt is ${usd(c.debt)} and the company’s own cash is ${usd(v.own)}, so my check is ${usd(c.check)}.`),
      seconds: 150,
    };
  }),

  drill('lbo.su/gap', 'When lenders give less', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    const v = draw(rng, (r) => ({ e: r.step(20, 140, 10), m: r.int(7, 12), t: r.pick([5, 5.5, 6]), less: r.pick([0.5, 1, 1.5]), extra: r.step(10, 40, 5), note: r.pick([0.4, 0.5, 0.6]), roll: r.step(10, 60, 5) }), (v) => { const p = v.e * v.m, d = v.e * v.t, gap = v.e * v.less; return whole(d, gap, gap * v.note, (d - gap) / 5) && gap >= 20 && d / p < 0.68 && d / p > 0.48 && v.extra > 0.012 * p && v.extra < 0.05 * p && (level < 3 || (v.roll < 0.35 * (p + v.extra - d) && v.roll > 0.08 * (p + v.extra - d))); });
    const of = (turns: number, rollover = 0, seller = 0) => closing({ revenue: v.e * 5, ebitda: v.e, price: v.m, dealFees: v.extra / (v.e * v.m), rollover, debt: [...loans(['Loan', turns])!, ...(seller ? [{ id: 'seller', name: 'Seller note', kind: 'sellerNote' as const, amount: seller, rate: 0.08 }] : [])] });
    const plan = of(v.t), now = of(v.t - v.less), gap = plan.debt - now.debt, price = plan.price;
    if (level < 3) return {
      kind: 'number', prompt: `${level === 1 ? `${name} has EBITDA of ${usd(v.e)}, and you are about to buy it. ` : `You buy ${name} for ${mx(v.m)} its EBITDA of ${usd(v.e)}, and fees are ${usd(v.extra)}. `}Lenders promised ${mx(v.t)}, but nothing is signed yet. ${rng.pick(['The market turns, and now they give', 'A week before you sign they come back with', 'Now they are nervous and only give'])} ${mx(v.t - v.less)}.${level === 1 ? ` Your check was going to be ${usd(plan.check)}. If you fill the whole gap yourself, how big is it now?` : ' If you fill the whole gap yourself, how big is your check, and what part of the money is it?'}`,
      fields: [
        blank('gap', 'Missing', gap, 'usdm', { decimals: 0, traps: [trap(now.debt, 'That is what they still give. How much less is it than before?'), trap(price * v.less, 'Lenders count in EBITDA.')] }),
        blank('check', 'Your check now', now.check, 'usdm', { decimals: 0, traps: [trap(plan.check, 'That was your check in the plan. The gap comes on top.'), trap(plan.check - gap, 'Less debt means a bigger check. Add what is missing.'), level === 2 && trap(price - now.debt, `You left out the ${usd(v.extra)} of fees.`)] }),
        ...(level === 2 ? [blank('share', 'Your part of all the money', now.check / now.uses, 'pct', { within: { abs: 0.006 }, traps: [trap(plan.check / plan.uses, 'That was your part in the plan.'), trap(now.check / price, 'Divide by everything that has to be paid, fees included.'), trap(now.debt / now.uses, 'That is the lenders’ part.')] })] : [blank('up', 'Bigger by', gap / plan.check, 'pct', { within: { abs: 0.006 }, traps: [trap(gap / now.check, 'You divided by the new check. Growth is measured from the old one.'), trap(v.less / v.t, 'That is how much the debt falls. Your check is a different size.')] })]),
      ],
      hints: [`They give ${mx(v.less)} less, and EBITDA is ${usd(v.e)}.`, level === 1 ? `Your check was ${usd(plan.check)}, and ${usd(gap)} is missing.` : `You have to pay ${usd(now.uses)} in all. How much of that do lenders still bring?`],
      solution: solution(level === 1 ? `${usd(now.check)}, which is ${pct(gap / plan.check)} more.` : `${usd(now.check)}, or ${pct(now.check / now.uses)} of the money.`, [
        step('What the lenders take back.', `${v.less} * ${usd(v.e)} = ${usd(gap)}`),
        ...(level === 1 ? [step('Nothing else has changed, so your check grows by that.', `${usd(plan.check)} + ${usd(gap)} = ${usd(now.check)}`), step('Compared with the check in the plan.', `${usd(gap)} / ${usd(plan.check)} = ${pct(gap / plan.check)}`)]
          : [step('Everything that has to be paid. This does not change.', `${v.m} * ${usd(v.e)} + ${usd(v.extra)} = ${usd(now.uses)}`), step('Less what lenders still give.', `${usd(now.uses)} - ${usd(now.debt)} = ${usd(now.check)}`), step(`As part of all the money. In the plan it was ${pct(plan.check / plan.uses)}.`, `${usd(now.check)} / ${usd(now.uses)} = ${pct(now.check / now.uses)}`)]),
      ], 'Every dollar that lenders take back lands on your check, unless somebody else pays it.', `They took back ${usd(gap)}, so my check goes from ${usd(plan.check)} to ${usd(now.check)}. It is the same company at the same price, and I put more into it, so my return falls. Before I pay all of it, I would ask the seller to lend us part. And I sign nothing until the lenders have signed.`),
      seconds: level === 1 ? 45 : 70,
    };
    const seller = gap * v.note, done = of(v.t - v.less, v.roll, seller), equity = done.equity;
    return {
      kind: 'number', prompt: `You buy ${name} for ${mx(v.m)} its EBITDA of ${usd(v.e)}, and fees are ${usd(v.extra)}. Lenders promised ${mx(v.t)} and now give ${mx(v.t - v.less)}. Nothing is signed yet. The seller agrees to lend you ${pct(v.note)} of what is missing, and the managers put in ${usd(v.roll)}. How big is your check, and how much of the equity do you own?`,
      fields: [
        blank('note', 'The seller lends', seller, 'usdm', { decimals: 0, traps: [trap(gap, `That is everything that is missing. The seller lends ${pct(v.note)} of it.`), trap(gap - seller, 'That is the part the seller does not lend.')] }),
        blank('check', 'Your check', done.check, 'usdm', { decimals: 0, traps: [trap(now.check, 'That is with nobody’s help. The seller and the managers pay part.'), trap(done.check + v.roll, 'The managers’ money is in there too. It is not yours.'), trap(done.check + seller, 'You left out what the seller lends.'), trap(done.check - v.extra, 'You left out the fees.')] }),
        blank('share', 'Your share of the equity', done.check / equity, 'pct', { within: { abs: 0.006 }, traps: [trap(done.check / done.uses, 'That is your part of all the money. Lenders do not own shares, so leave them out.'), trap(done.check / (equity + seller), 'The seller’s money is a loan here. It does not own shares.')] }),
      ],
      hints: [`Lenders give ${usd(gap)} less than before.`, `You have to pay ${usd(done.uses)} in all. Take off the bank loan, the seller’s loan and the managers’ money.`],
      solution: solution(`You pay ${usd(done.check)} and own ${pct(done.check / equity)}.`, [
        step('What is missing.', `${v.less} * ${usd(v.e)} = ${usd(gap)}`), step('The seller waits for part of the price.', `${pct(v.note)} * ${usd(gap)} = ${usd(seller)}`), step('Everything that has to be paid.', `${v.m} * ${usd(v.e)} + ${usd(v.extra)} = ${usd(done.uses)}`),
        step('Less the lenders, the seller’s loan and the managers.', `${usd(done.uses)} - ${usd(now.debt)} - ${usd(seller)} - ${usd(v.roll)} = ${usd(done.check)}`), step('Only you and the managers own shares.', `${usd(done.check)} / (${usd(done.check)} + ${usd(v.roll)}) = ${pct(done.check / equity)}`),
      ], 'A loan from the seller fills a gap without giving away shares. It has to be paid back before the owners get anything.', `${usd(gap)} is missing. The seller lends ${usd(seller)} of it, and the managers put in ${usd(v.roll)}, so my check is ${usd(done.check)}. I own ${pct(done.check / equity, 0)} of the equity. The seller’s loan is debt: it is paid back with interest before we get anything.`),
      seconds: 110,
    };
  }),

  drill('lbo.su/seller', 'What the seller takes home', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    const v = draw(rng, (r) => ({ price: r.step(200, 900, 20), debt: r.step(40, 300, 10), cash: r.step(10, 60, 5), normal: r.step(30, 90, 5), short: r.step(4, 16, 2), adv: r.step(4, 16, 2), like: r.step(4, 20, 2), own: r.pick([0.1, 0.2, 0.25, 0.4, 0.6]) }), (v) => { const s = v.price - v.debt + v.cash - (level > 1 ? v.short : 0) - (level > 1 ? v.adv : 0) - (level > 2 ? v.like : 0); return v.debt < 0.4 * v.price && v.debt > 0.1 * v.price && v.short !== v.adv && v.like !== v.adv && v.like !== v.short && v.cash !== v.short && v.cash !== v.adv && v.cash !== v.like && whole(s * v.own); });
    if (level === 1) {
      const got = v.price - v.debt + v.cash;
      return {
        kind: 'number', prompt: `${rng.pick([`A fund and the owner of ${name} agree on ${usd(v.price)}, cash-free and debt-free.`, `The paper says ${name} was sold for ${usd(v.price)}. The price is cash-free and debt-free.`])} The company has ${usd(v.debt)} of debt and ${usd(v.cash)} of cash. What does the owner take home, before tax and costs?`,
        fields: [blank('got', 'The owner gets', got, 'usdm', { decimals: 0, traps: [trap(v.price, 'That is the price of the business. The debt has to be paid off from it.'), trap(v.price - v.debt, 'You left out the cash. In a cash-free deal the owner keeps it.'), trap(v.price - v.debt - v.cash, 'The cash belongs to the owner, so it is added.'), trap(v.price + v.debt - v.cash, 'You went the other way. The owner pays off the debt and keeps the cash.')] })],
        hints: ['Think of selling a house with a mortgage on it.', 'The owner pays off the debt out of the price, and keeps the cash.'],
        solution: solution(usd(got), [step('The debt is paid off out of the price.', `${usd(v.price)} - ${usd(v.debt)} = ${usd(v.price - v.debt)}`), step('The cash was the owner’s and stays so.', `${usd(v.price - v.debt)} + ${usd(v.cash)} = ${usd(got)}`)], 'Cash-free and debt-free: the seller pays off the debt and keeps the cash.', `The ${usd(v.price)} is for the business by itself. The owner pays off ${usd(v.debt)} and keeps ${usd(v.cash)} of cash, so ${usd(got)}, before tax and costs.`),
        seconds: 30,
      };
    }
    const like = level === 3 ? v.like : 0, equity = v.price - v.debt + v.cash - v.short - like - v.adv, mine = equity * v.own, lines: [string, number][] = [['Price', v.price], ['Debt', -v.debt], ['Cash', v.cash], ['Working capital', -v.short], ...(like ? [['Bonuses', -like] as [string, number]] : []), ['Advisers', -v.adv]];
    return {
      kind: 'number', prompt: `A fund buys ${name} for ${usd(v.price)}, cash-free and debt-free, with a normal level of working capital. The founder owns ${pct(v.own)} of the company. What do all the owners get together, and what does the founder get? Leave out tax.`,
      show: [facts([fact('Debt', v.debt, 'usdm', 0), fact('Cash', v.cash, 'usdm', 0), fact('Normal working capital in the contract', v.normal, 'usdm', 0), fact('Working capital on closing day', v.normal - v.short, 'usdm', 0), level === 3 && fact('Bonuses promised to staff if the company is sold', v.like, 'usdm', 0), fact('The sellers’ bankers and lawyers', v.adv, 'usdm', 0)])],
      fields: [
        blank('all', 'All the owners', equity, 'usdm', { decimals: 0, traps: [trap(equity + v.short, 'Working capital is below what was agreed. The price goes down by the difference.'), trap(equity + 2 * v.short, 'Working capital is below what was agreed, so the price goes down and not up.'), trap(equity + v.adv, 'You left out the sellers’ own bankers and lawyers.'), trap(equity - v.cash, 'You left out the cash. In a cash-free deal the owners keep it.'), like > 0 && trap(equity + like, 'The buyer will not pay the bonuses for them. They count like debt.')].filter((t) => !!t) }),
        blank('founder', 'The founder', mine, 'usdm', { traps: [trap(v.price * v.own, 'That is a part of the headline price. The founder gets a part of what is left for the owners.'), trap((v.price - v.debt) * v.own, 'Go down the whole list first. Then take the founder’s part.')] }),
      ],
      hints: ['Start with the price and go down the list. For each line ask: is it owed, or is it theirs?', `Working capital is ${usd(v.short)} below the normal level. The buyer has to put that in, so the price falls by it.`],
      solution: solution(`${usd(equity)} for all of them, and ${usd(mine)} for the founder.`, [
        step(`Working capital is short, so the price goes down by the difference.`, `${usd(v.normal)} - ${usd(v.normal - v.short)} = ${usd(v.short)}`), ...(like ? [step(`The company owes its staff ${usd(like)} because of the sale. The buyer treats it like debt.`)] : []),
        step(`From the price: less debt, plus cash, less the shortfall${like ? ', less the bonuses' : ''}, less their own advisers.`, `${chain(lines)} = ${usd(equity)}`), step('The founder’s part of that.', `${pct(v.own)} * ${usd(equity)} = ${usd(mine)}`),
      ], 'From the headline price, take off everything that is owed and add the cash. Only then do the owners divide it.', `The headline is ${usd(v.price)}. They pay off ${usd(v.debt)} and keep ${usd(v.cash)} of cash. Working capital is ${usd(v.short)} short, ${like ? `the bonuses are ${usd(like)}, ` : ''}and their advisers cost ${usd(v.adv)}. That leaves ${usd(equity)}, and the founder has ${pct(v.own)} of it, ${usd(mine)}.`),
      seconds: level === 2 ? 75 : 95,
    };
  }),

  drill('lbo.su/rollover', 'An owner who stays in', [2, 3], (rng, level) => {
    const name = companyName(rng);
    const v = draw(rng, (r) => ({ price: r.step(200, 800, 20), old: r.pick([0, 0, 40, 60, 100]), own: r.pick([0.2, 0.25, 0.4, 0.5, 1]), stay: r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), debt: r.pick([0.4, 0.5, 0.6]), end: r.step(200, 1200, 50) }), (v) => {
      const gets = (v.price - v.old) * v.own, rolls = gets * v.stay, equity = v.price * (1 - v.debt), share = rolls / equity;
      return whole(gets, rolls, equity, share * 100) && share <= 0.45 && share >= 0.05 && Math.abs(share - v.own) > 0.015 && v.old < 0.3 * v.price && (level === 2 || (whole(v.end * share) && v.end / equity >= 1.6 && v.end / equity <= 3.4));
    });
    const gets = (v.price - v.old) * v.own, rolls = gets * v.stay, c = closing({ revenue: v.price, ebitda: v.price / 10, price: 10, rollover: rolls, debt: loans(['Loan', v.debt * 10]) }), share = rolls / c.equity;
    const story = `A fund buys ${name} for ${usd(v.price)}, with ${usd(c.debt)} of new debt and no fees. ${v.old ? `The company owes ${usd(v.old)}, which is paid off out of the price. ` : 'The company had no debt before. '}The founder owns ${v.own === 1 ? 'all of it' : `${pct(v.own)} of it`} and puts ${pct(v.stay)} of their money from the sale into the new company.`;
    const first = [step(v.old ? 'What the old owners get, once the old debt is paid off, times the founder’s part.' : 'What the founder’s part of the old company is worth.', v.old ? `(${usd(v.price)} - ${usd(v.old)}) * ${pct(v.own)} = ${usd(gets)}` : `${usd(v.price)} * ${pct(v.own)} = ${usd(gets)}`), step('The part that goes back in.', `${pct(v.stay)} * ${usd(gets)} = ${usd(rolls)}`), step('The new company has more debt, so its equity is smaller than the price.', `${usd(v.price)} - ${usd(c.debt)} = ${usd(c.equity)}`), step('The founder’s share of the new equity.', `${usd(rolls)} / ${usd(c.equity)} = ${pct(share)}`)];
    const shareField = blank('share', 'The founder’s share of the new company', share, 'pct', { within: { abs: 0.006 }, traps: [trap(rolls / v.price, `That is the founder’s money as a part of the whole price. Debt pays for much of that price now. The equity is only ${usd(c.equity)}, so the same dollars buy a larger share.`), spare(v.own * v.stay, 'That would be right if nothing else changed. The new company has more debt, so the same dollars buy a larger share.'), trap(v.own, 'That is the founder’s share of the old company. How much of the new equity does the money buy?'), trap(v.stay, 'That is the part of the founder’s money that goes back in. How much of the new equity does it buy?'), trap(rolls / c.check, 'You divided by the fund’s money alone. The founder’s money is equity too.')] });
    if (level === 2) return {
      kind: 'number', prompt: `${story} How much is that, and what share of the new company does it buy?`,
      fields: [blank('rolls', 'The founder puts back', rolls, 'usdm', { traps: [trap(v.price * v.stay, 'Start from what the founder gets.'), trap(gets - rolls, 'That is what the founder keeps in cash.'), v.old ? trap(v.price * v.own * v.stay, 'The old debt is paid off before the owners get anything.') : null] }), shareField],
      hints: ['First, what does the founder get for the old company?', `The founder puts ${usd(rolls)} in. All of the new equity is the price less the new debt.`],
      solution: solution(`${usd(rolls)}, which buys ${pct(share)}.`, first, 'Your share is your money over all of the new equity. Debt pays for the rest of the price and owns nothing.', `The founder gets ${usd(gets)} and puts ${usd(rolls)} back. The new company has ${usd(c.equity)} of equity, because debt pays for the rest. So ${usd(rolls)} buys ${pct(share)} of it. ${pct(v.stay)} of the old ${pct(v.own)} would only be ${pct(v.own * v.stay)}. It buys more because the new company has more debt.`),
      seconds: 80,
    };
    const second = v.end * share, cash = gets - rolls;
    return {
      kind: 'number', prompt: `${story} Five years later the fund sells, and ${usd(v.end)} is left for the owners after the lenders are paid. What does the founder get in the two sales together?`,
      fields: [shareField, blank('second', 'From the second sale', second, 'usdm', { traps: [trap(v.end * v.own, 'That is the founder’s old share. How much of the new company did the money buy?'), trap(v.end * v.own * v.stay, 'The same dollars buy a larger share of the new company, because it has more debt.')] }), blank('all', 'Both sales together', second + cash, 'usdm', { traps: [trap(second + gets, `The ${usd(rolls)} went back into the company. Count only what the founder kept.`), trap(second, 'Add the cash from the first sale.')] })],
      hints: [`The founder gets ${usd(gets)} in the first sale, puts ${usd(rolls)} back and keeps the rest.`, `The new equity is ${usd(c.equity)}, so the founder owns ${pct(share)} of the new company.`],
      solution: solution(`${usd(second + cash)} in all.`, [...first, step('In the second sale the founder gets that share.', `${pct(share)} * ${usd(v.end)} = ${usd(second)}`), step('Plus what was kept the first time.', `(${usd(gets)} - ${usd(rolls)}) + ${usd(second)} = ${usd(second + cash)}`)], 'An owner who keeps a stake is paid twice. The second time can be worth a lot, because the new company has more debt.', `At closing the founder takes ${usd(cash)} home and puts ${usd(rolls)} into the new company, which is ${pct(share)} of it. When we sell, that is worth ${usd(second)}. So ${usd(second + cash)} in all, against ${usd(gets)} for selling everything on day one. It is also why a fund likes it: the founder still cares.`),
      seconds: 120,
    };
  }),
];
