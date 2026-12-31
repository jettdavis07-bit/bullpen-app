/** How a deal is put together: paying in shares, who owns what afterwards, a payment that depends on results, who asks for which terms, and what tax leaves the sellers with. */
import { contribution } from '~/finance/merger';
import { assetOrStock, closeGap, exchangeAt, valueEarnout, type ExchangeInput } from '~/finance/structure';
import { companyName, companyNames, drill, pct, ps, roundTo, solution, step, trap, type Drill, type Rich } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, fine, mx, run, sh, usd, whole, type Card } from './_kit';

/** Buyer shares for each target share, with as many decimals as it takes. */
const ratio = (x: number): string => String(roundTo(x, 4));
/** "0.75 shares", "one share". */
const handed = (x: number): string => (roundTo(x, 4) === 1 ? 'one share' : `${ratio(x)} shares`);
const RATIO = 'The ratio is the offer divided by the buyer’s price. Fix the ratio and the value moves with the buyer’s stock. Fix the value and the number of shares moves.';

/** Terms that one side asks for, and why. */
const TERMS: Card[] = [
  ['Taking the assets, and leaving the old lawsuits where they are', 'buyer', 'Whoever buys the shares gets everything that is in the company, old trouble too.'],
  ['Paying a part of the price later, and only if sales grow', 'buyer', 'Then growth is paid for only if it comes.'],
  ['Keeping 10% of the price in an account for 18 months', 'buyer', 'If something turns up, the money is still there.'],
  ['Four weeks in which the other side may talk to nobody else', 'buyer', 'Checking a company costs a lot. Nobody wants to pay for that and be outbid in the last week.'],
  ['A promise by the old owner to open no rival shop for five years', 'buyer', 'Otherwise the customers could walk across the street with the old owner.'],
  ['The right to walk away if something very bad happens before the closing', 'buyer', 'Between signing and closing the company still belongs to the other side.'],
  ['The right to match any better offer that comes in', 'buyer', 'It wants one more turn before somebody else gets the company.'],
  ['A long list of written promises about the books, the taxes and the customers', 'buyer', 'If one of them is false, there is somebody to ask for money.'],
  ['The whole price in cash, on the day it closes', 'seller', 'Cash on the day cannot go down, and it does not depend on anybody.'],
  ['Selling the shares, so that the owners are taxed only once', 'seller', 'When a corporation sells its assets, the company pays tax, and then its owners pay again.'],
  ['A fee if the other side’s loan does not come through', 'seller', 'A deal that falls apart does damage, and somebody should pay for it.'],
  ['A low number for the working capital that has to stay behind', 'seller', 'Whatever is above that number is paid for on top of the price.'],
  ['A limit on what has to be paid back if something turns up later', 'seller', 'Without a limit the price is never safe.'],
  ['A contract that does not wait for the other side to find a lender', 'seller', 'Then the other side carries the risk that the banks say no.'],
  ['The right to listen to someone who brings a better offer without being asked', 'seller', 'Its shareholders should be able to get the better price.'],
  ['A set value in dollars, when it is paid in shares that jump around', 'seller', 'Then a fall before the closing is the other side’s problem.'],
];

/** A problem, the tool that fits it, and why. */
const TOOLS: [problem: string, tool: string, why: Rich][] = [
  ['The seller expects growth that the buyer does not believe in', 'Earnout', 'A part of the price is paid later, and only if the growth comes. Whoever is right gets paid.'],
  ['The buyer wants two of the three plants and none of the old lawsuits', 'Asset deal', 'The buyer picks what it takes. Most of the past stays with the seller.'],
  ['There are 400 contracts, and each customer would have to agree before one could be moved', 'Stock deal', 'The company keeps its contracts, and only its owner changes. A few contracts have a clause for that, so somebody still has to read them.'],
  ['The sellers are paid in shares and fear a fall before the closing', 'Collar', 'It can hold the value where it is as long as the buyer’s stock stays between two prices.'],
  ['The buyer fears that something bad turns up in the first year', 'Escrow', 'A part of the price waits in an account, and a claim is paid out of it.'],
  ['Regulators may take a year and then say no', 'Reverse break-up fee', 'The buyer pays the seller if the regulators stop the deal, or if its own money does not come.'],
  ['The buyer wants the founder to stay, and to share the risk', 'Rollover', 'The founder keeps a stake in the new company, and it is worth something only if things go well.'],
  ['The banks lend too little, and the seller trusts the business', 'Seller note', 'The seller lends the buyer a part of the price and is paid back with interest.'],
  ['A company taxed as an S corporation is sold, and the buyer wants the tax deductions without moving every permit', '338(h)(10) election', 'Shares are sold, and tax treats it like a sale of the assets. Both sides have to agree to it.'],
  ['Nobody knows yet how much cash and debt there will be on the last day', 'Closing adjustment', 'The price is agreed for the business alone. Cash, debt and working capital are counted on the day.'],
];

export const drills: Drill[] = [
  drill('ma.structure/ratio', 'Paid in the buyer’s shares', [1, 2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2), A = a.split(' ')[0], B = b.split(' ')[0];
    if (level === 1) {
      const v = draw(rng, (r) => { const price = r.step(20, 120, 5), k = r.pick([0.25, 0.4, 0.5, 0.6, 0.75, 0.8, 1.2, 1.5]), prem = r.pick([0.2, 0.25, 0.3, 0.4, 0.5]); return { price, k, prem, was: (price * k) / (1 + prem), shares: r.pick([10, 20, 25, 40, 50, 80, 100]) }; }, (v) => whole(v.price * v.k * 2, v.was * 2, v.shares * v.k * 2) && v.was >= 8);
      const at = exchangeAt({ terms: { kind: 'fixed', ratio: v.k }, targetShares: v.shares, buyerShares: 200, signed: v.price }, v.price);
      return {
        kind: 'number', prompt: `${a} offers ${ratio(v.k)} of its own shares for each share of ${b}. ${A} trades at ${ps(v.price)} and ${B} at ${ps(v.was)}, and ${B} has ${sh(v.shares)} shares. What is the offer worth, and how many new shares does it take?`,
        fields: [
          blank('worth', 'Offer for each share', at.perShare, 'ps', { traps: [trap(v.price / v.k, `You divided. Each share gets ${ratio(v.k)} of ${A}’s own shares, so multiply.`), trap(v.price, `That is one whole ${A} share. They get ${ratio(v.k)} of one.`)] }),
          blank('premium', 'Premium', at.perShare / v.was - 1, 'pct', { decimals: 0, traps: [trap(1 - v.was / at.perShare, 'You divided by the offer. A premium is measured on the price before it.'), trap(v.k - 1, 'The ratio says nothing about the premium by itself. Compare values.')] }),
          blank('issued', 'New shares', at.newShares, 'num', { decimals: 1, traps: [trap(v.shares, `That would be one for one. Each share gets ${ratio(v.k)}.`), trap(v.shares / v.k, 'You divided. Multiply the shares by the ratio.')] }),
        ],
        hints: ['Each share of the target turns into so many shares of the buyer. What are they worth?', `${ratio(v.k)} times ${ps(v.price)} is ${ps(at.perShare)}. It was ${ps(v.was)} before.`],
        solution: solution(`${ps(at.perShare)} a share, a premium of ${pct(v.prem)}, for ${sh(at.newShares)} new shares.`, [
          step('What each share gets.', `${ratio(v.k)} * ${ps(v.price)} = ${ps(at.perShare)}`), step('Compared with the price before.', `${ps(at.perShare)} // ${ps(v.was)} - 1 = ${pct(v.prem)}`), step('Shares the buyer has to issue.', `${sh(v.shares)} * ${ratio(v.k)} = ${sh(at.newShares)}`),
        ], 'Offer per share = exchange ratio times the buyer’s share price.', `Each share gets ${ratio(v.k)} of a share that trades at ${ps(v.price)}, so ${ps(at.perShare)}. That is ${pct(v.prem)} above ${ps(v.was)}. For all ${sh(v.shares)} shares the buyer issues ${sh(at.newShares)} of its own.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const signed = r.pick([20, 25, 40, 50, 60, 80, 100]), k = r.pick([0.3, 0.4, 0.5, 0.6, 0.75, 0.8, 0.9, 1.2]); return { signed, k, low: roundTo(signed * r.pick([0.6, 0.75, 0.8, 0.9]), 2), high: roundTo(signed * r.pick([1.1, 1.2, 1.25, 1.5]), 2) }; }, (v) => { const worth = v.signed * v.k; return whole(worth, v.low, v.high, (worth / v.low) * 1000, (worth / v.high) * 1000, v.k * v.low * 10, v.k * v.high * 10); });
      const worth = v.signed * v.k, base: Omit<ExchangeInput, 'terms'> = { targetShares: 100, buyerShares: 300, signed: v.signed }, at = (p: number) => [exchangeAt({ ...base, terms: { kind: 'fixed', ratio: v.k } }, p), exchangeAt({ ...base, terms: { kind: 'floating', value: worth } }, p)], [rl, vl] = at(v.low), [rh, vh] = at(v.high), num = { unit: 'num' as const, decimals: 3 };
      return {
        kind: 'grid', prompt: `${a} will pay for ${b} in its own shares. ${A} trades at ${ps(v.signed)} on the day of signing, and the offer is ${ps(worth)} for each ${B} share. One draft of the contract fixes the ratio, and the other fixes the value. The closing is months away. What does each ${B} share get if ${A} is at ${ps(v.low)} by then, and what if it is at ${ps(v.high)}?`,
        head: ['For each share', 'Fixed ratio', 'Fixed value'],
        rows: [
          { label: `At ${ps(v.low)}: ${A} shares`, cells: [ask(rl.ratio, 'num', { decimals: 3, traps: [trap(v.signed / worth, 'That is upside down. Divide the offer by the buyer’s price.')] }), ask(vl.ratio, 'num', { decimals: 3, traps: [trap(v.k, 'The value stays the same here, so it takes more shares when each one is worth less.')] })] },
          { label: `At ${ps(v.low)}: worth`, cells: [ask(rl.perShare, 'ps', { traps: [trap(worth, 'The ratio is fixed, so the value moves with the buyer’s stock.')] }), { given: worth, unit: 'ps' }] },
          { label: `At ${ps(v.high)}: ${A} shares`, cells: [{ given: v.k, ...num }, ask(vh.ratio, 'num', { decimals: 3, traps: [trap(v.k, 'Each share is worth more now, so it takes fewer of them.')] })] },
          { label: `At ${ps(v.high)}: worth`, cells: [ask(rh.perShare, 'ps', { traps: [trap(worth, 'The ratio is fixed, so the value moves with the buyer’s stock.')] }), { given: worth, unit: 'ps' }] },
        ],
        hints: ['Start with the ratio on the day of signing: the offer divided by the buyer’s price.', `The ratio is ${ratio(v.k)}. With a fixed value, divide ${ps(worth)} by the new price.`],
        solution: solution(`With a fixed ratio they get ${ps(rl.perShare)} or ${ps(rh.perShare)}. With a fixed value they get ${ps(worth)}, in ${handed(vl.ratio)} or ${handed(vh.ratio)}.`, [
          step('The ratio on the day of signing.', `${ps(worth)} // ${ps(v.signed)} = ${ratio(v.k)}`), step('Fixed ratio: the number of shares stays, and the value moves.', `${ratio(v.k)} * ${ps(v.low)} = ${ps(rl.perShare)}, ${ratio(v.k)} * ${ps(v.high)} = ${ps(rh.perShare)}`),
          step('Fixed value: the value stays, and the number of shares moves.', `${ps(worth)} // ${ps(v.low)} = ${ratio(vl.ratio)}, ${ps(worth)} // ${ps(v.high)} = ${ratio(vh.ratio)}`),
        ], RATIO, `The ratio is ${ratio(v.k)}. If it is fixed and ${A} falls to ${ps(v.low)}, the sellers get ${ps(rl.perShare)}, so they carry the risk. If the value is fixed, they still get ${ps(worth)}, and ${A} has to hand over ${handed(vl.ratio)} for each one. Then its own shareholders carry the risk.`),
        seconds: 120,
      };
    }
    const v = draw(rng, (r) => { const signed = r.pick([40, 50, 60, 80, 100]), k = r.pick([0.4, 0.5, 0.6, 0.75, 0.8]); return { signed, k, low: signed * r.pick([0.8, 0.9]), high: signed * r.pick([1.1, 1.2, 1.25]), inside: signed * r.pick([0.95, 0.96, 1.04, 1.05]), under: signed * r.pick([0.5, 0.6, 0.7]), over: signed * r.pick([1.4, 1.5]) }; },
      (v) => { const w = v.signed * v.k; return whole(w, v.low, v.high, v.inside, v.under, v.over, (w / v.low) * 1000, (w / v.high) * 1000, (w / v.low) * v.under * 10, (w / v.high) * v.over * 10); });
    const worth = v.signed * v.k, x: ExchangeInput = { terms: { kind: 'valueCollar', value: worth, low: v.low, high: v.high }, targetShares: 100, buyerShares: 300, signed: v.signed }, inside = exchangeAt(x, v.inside), under = exchangeAt(x, v.under), over = exchangeAt(x, v.over);
    return {
      kind: 'number', prompt: `${a} pays for ${b} in shares. Each ${B} share gets ${ps(worth)} worth of ${A} stock, as long as ${A} is between ${ps(v.low)} and ${ps(v.high)} at the closing. Below or above that, the number of shares stops changing. It was at ${ps(v.signed)} on the day of signing. What does each ${B} share get if ${A} closes at ${ps(v.inside)}, at ${ps(v.under)}, or at ${ps(v.over)}?`,
      fields: [
        blank('inside', `At ${ps(v.inside)}, in dollars`, inside.perShare, 'ps', { traps: [trap(v.k * v.inside, 'That is what a fixed ratio would give. Between the two prices, the value is what is fixed.')] }),
        blank('under', `At ${ps(v.under)}, in dollars`, under.perShare, 'ps', { traps: [trap(worth, `Below ${ps(v.low)} the value is not protected any more.`), trap(v.k * v.under, `The ratio is not the one from the day of signing. It rose until the price reached ${ps(v.low)}, and stopped there.`)] }),
        blank('over', `At ${ps(v.over)}, in dollars`, over.perShare, 'ps', { traps: [trap(worth, `Above ${ps(v.high)} the value moves again.`), trap(v.k * v.over, `The ratio is not the one from the day of signing. It fell until the price reached ${ps(v.high)}, and stopped there.`)] }),
      ],
      hints: ['Inside the two prices the value is fixed. Outside, the number of shares is.', `Below ${ps(v.low)} it stays at ${ps(worth)} divided by ${ps(v.low)}, which is ${handed(under.ratio)}.`],
      solution: solution(`${ps(inside.perShare)}, ${ps(under.perShare)} and ${ps(over.perShare)}.`, [
        step(`${ps(v.inside)} is between the two prices, so they get the full ${ps(worth)}.`), step(`Below ${ps(v.low)} the ratio stays where it was at ${ps(v.low)}.`, `${ps(worth)} // ${ps(v.low)} = ${ratio(under.ratio)}, ${ratio(under.ratio)} * ${ps(v.under)} = ${ps(under.perShare)}`),
        step(`Above ${ps(v.high)} it stays where it was at ${ps(v.high)}.`, `${ps(worth)} // ${ps(v.high)} = ${ratio(over.ratio)}, ${ratio(over.ratio)} * ${ps(v.over)} = ${ps(over.perShare)}`),
      ], 'A collar splits the risk. In this kind the value is fixed inside it and the number of shares outside it. Another kind does it the other way around.', `Between ${ps(v.low)} and ${ps(v.high)} they always get ${ps(worth)}. Below that the ratio is stuck at ${ratio(under.ratio)}, so at ${ps(v.under)} they get ${ps(under.perShare)}. Above, it is stuck at ${ratio(over.ratio)}, and at ${ps(v.over)} they get ${ps(over.perShare)}. So the buyer covers a small fall, and the sellers carry the rest of a large one.`),
      seconds: 130,
    };
  }),

  drill('ma.structure/who-owns', 'Who owns what after a stock deal?', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2), A = a.split(' ')[0], B = b.split(' ')[0];
    if (level === 2) {
      const v = draw(rng, (r) => { const shares = r.pick([40, 50, 60, 75, 80, 90, 100, 120, 150]), issued = r.pick([10, 20, 25, 30, 40, 50, 60]), price = r.step(20, 100, 5); return { shares, issued, price, mine: r.step(60, 400, 10), theirs: r.step(20, 200, 10) }; },
        (v) => whole((v.issued / (v.shares + v.issued)) * 200, (v.theirs / (v.mine + v.theirs)) * 200) && Math.abs(v.issued / (v.shares + v.issued) - v.theirs / (v.mine + v.theirs)) >= 0.04 && v.issued < v.shares && v.theirs < v.mine);
      const cost = v.issued * v.price, r = run({ buyer: { netIncome: v.mine, shares: v.shares, price: v.price }, target: { netIncome: v.theirs, shares: 10 }, offer: { perShare: cost / 10 }, mix: { stock: 1 } }), owns = r.ownership.target, brings = contribution(r).find((c) => c.metric === 'Net income')!.share, more = owns > brings;
      return {
        kind: 'number', prompt: `${a} buys ${b} for ${usd(cost)}, all in new shares. ${A} has ${sh(v.shares)} shares at ${ps(v.price)} and earns ${usd(v.mine)}. ${B} earns ${usd(v.theirs)}. What part of the company do ${B}’s old owners get, and what part of the earnings do they bring?`,
        fields: [
          blank('issued', 'New shares', r.funding.newShares, 'num', { decimals: 1 }),
          blank('owns', 'Part they own', owns, 'pct', { decimals: 1, traps: [trap(v.issued / v.shares, 'You divided by the old shares. They own a part of all the shares, the new ones too.'), trap(1 - owns, `That is what ${A}’s own holders keep.`)] }),
          blank('brings', 'Part of the earnings they bring', brings, 'pct', { decimals: 1, traps: [trap(v.theirs / v.mine, 'Divide by what the two earn together.')] }),
        ],
        hints: ['First count the shares. Then compare two parts of a whole.', `${usd(cost)} at ${ps(v.price)} a share is ${sh(v.issued)} new shares, next to the ${sh(v.shares)} that are there.`],
        solution: solution(`They own ${pct(owns)} and bring ${pct(brings)} of the earnings.`, [
          step('New shares.', `${usd(cost)} // ${ps(v.price)} = ${sh(v.issued)}`), step('Their part of all the shares.', `${sh(v.issued)} // (${sh(v.shares)} + ${sh(v.issued)}) = ${pct(owns)}`), step('Their part of the earnings.', `${usd(v.theirs)} // (${usd(v.mine)} + ${usd(v.theirs)}) = ${pct(brings)}`),
          step(more ? `They get more of the company than they bring in earnings, so ${A}’s earnings per share fall unless there are savings.` : `They get less of the company than they bring in earnings, so ${A}’s earnings per share rise.`),
        ], 'Compare what the target’s owners get with what they bring. If they get a smaller part than they bring, earnings per share of the buyer go up.', `They get ${sh(v.issued)} new shares, which is ${pct(owns)} of the company, and they bring ${pct(brings)} of the net income. ${more ? `So ${A} pays for more than today’s earnings. There should be faster growth or savings behind that.` : `So the deal adds to ${A}’s earnings per share. Their side will ask why they should accept less than they bring.`}`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => ({ one: r.step(40, 200, 10), two: r.step(40, 200, 10), multiple: r.pick([8, 9, 10, 11, 12]), debtOne: r.step(100, 900, 50), debtTwo: r.step(50, 400, 50) }), (v) => { const e1 = v.one * v.multiple - v.debtOne, e2 = v.two * v.multiple - v.debtTwo; return v.one > v.two && e1 > 100 && e2 > 100 && v.debtOne / v.one <= 6 && v.debtTwo / v.two <= 4 && v.debtOne / v.one >= v.debtTwo / v.two + 1.5 && whole((e1 / (e1 + e2)) * 200, (v.one / (v.one + v.two)) * 200); });
    const eq = [v.one * v.multiple - v.debtOne, v.two * v.multiple - v.debtTwo], r = run({ buyer: { netIncome: v.one / 3, ebitda: v.one, shares: 100, price: eq[0] / 100, debt: v.debtOne }, target: { netIncome: v.two / 3, ebitda: v.two, shares: 100, price: eq[1] / 100, debt: v.debtTwo }, offer: { premium: 0 }, mix: { stock: 1 } });
    const row = contribution(r).find((c) => c.metric === 'EBITDA')!, brings = 1 - row.share, fair = 1 - row.fair!;
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${a} and ${b} want to merge, and all of it is paid in shares. ${A} brings ${pct(brings)} of the EBITDA, and its chairman wants ${pct(brings)} of the new company. Both businesses are worth ${mx(v.multiple)} their EBITDA. How much of it should ${A}’s shareholders own?`,
      head: ['$ in millions', A, B],
      rows: [
        { label: 'EBITDA', cells: [v.one, v.two] },
        { label: `Worth at ${mx(v.multiple)}`, cells: [ask(v.one * v.multiple, 'usdm', { decimals: 0 }), ask(v.two * v.multiple, 'usdm', { decimals: 0 })] }, { label: 'Net debt', cells: [v.debtOne, v.debtTwo] },
        { label: 'Worth to its shareholders', cells: [ask(eq[0], 'usdm', { decimals: 0, traps: [trap(v.one * v.multiple + v.debtOne, 'Lenders are paid first, so debt comes off.')] }), ask(eq[1], 'usdm', { decimals: 0, traps: [trap(v.two * v.multiple + v.debtTwo, 'Lenders are paid first, so debt comes off.')] })] },
        { label: 'Part of the new company', total: true, cells: [ask(fair, 'pct', { decimals: 1, traps: [trap(brings, 'That is the part of the EBITDA. A part of what the business earns belongs to its lenders.')] }), ask(1 - fair, 'pct', { decimals: 1, traps: [trap(1 - brings, 'That is the part of the EBITDA. Take the debt out first.')] })] },
      ],
      hints: ['EBITDA belongs to lenders and shareholders together. Shares are only for the shareholders.', `${A} is worth ${usd(v.one * v.multiple)} as a business, and ${usd(v.debtOne)} of that belongs to lenders.`],
      solution: solution(`${pct(fair)}, and not ${pct(brings)}.`, [
        step('What each business is worth.', `${usd(v.one)} * ${v.multiple} = ${usd(v.one * v.multiple)}, ${usd(v.two)} * ${v.multiple} = ${usd(v.two * v.multiple)}`), step('Less what belongs to the lenders.', `${usd(v.one * v.multiple)} - ${usd(v.debtOne)} = ${usd(eq[0])}, ${usd(v.two * v.multiple)} - ${usd(v.debtTwo)} = ${usd(eq[1])}`),
        step(`${A}’s part of the two.`, `${usd(eq[0])} // (${usd(eq[0])} + ${usd(eq[1])}) = ${pct(fair)}`),
      ], 'Take the debt out before you compare what each side brings. Shares divide what is left for shareholders.', `${A} brings ${pct(brings)} of the EBITDA, but it also brings more debt. After debt its shareholders have ${usd(eq[0])} against ${usd(eq[1])}, so ${pct(fair)} would be fair. Net income is already after interest, so I would use it as a check.`),
      seconds: 150,
    };
  }),

  drill('ma.structure/earnout', 'Paid later, if it goes well', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ now: r.step(40, 300, 10), later: r.step(10, 100, 10), you: r.pick([0.2, 0.3, 0.4, 0.5]), them: r.pick([0.7, 0.75, 0.8, 0.9, 1]) }), (v) => whole(v.later * v.you, v.later * v.them * 2) && v.later <= 0.5 * v.now && v.later >= 0.1 * v.now);
      const worth = (chance: number) => valueEarnout({ upfront: v.now, terms: { kind: 'all', over: 1, pay: v.later }, scenarios: [{ name: 'Reached', chance, results: [1] }, { name: 'Missed', chance: 1 - chance, results: [0] }], rate: 0 }).price, yours = worth(v.you), theirs = worth(v.them);
      return {
        kind: 'number', prompt: `A buyer offers ${usd(v.now)} for ${name} on the day it closes, and ${usd(v.later)} more next year if EBITDA reaches a goal. ${v.them === 1 ? 'The owner is certain that it will.' : `The owner thinks that has a chance of ${pct(v.them)}.`} You think it is ${pct(v.you)}. Leave out the wait. What is the offer worth in each of your heads?`,
        fields: [
          blank('page', 'The number in the newspaper', v.now + v.later, 'usdm', { decimals: 0 }),
          blank('theirs', 'To the owner', theirs, 'usdm', { decimals: 1, traps: [trap(v.now, 'The later part is worth something, as long as there is a chance.')] }),
          blank('yours', 'To you', yours, 'usdm', { decimals: 0, traps: [trap(v.now + v.later, 'You counted the later part as if it were certain.'), trap((v.now + v.later) * v.you, `The ${usd(v.now)} is certain. Only the later part depends on the goal.`), trap(v.now, 'The later part is worth something, as long as there is a chance.')] }),
        ],
        hints: ['The money on the day is certain. Multiply only the rest by its chance.', `To you the later part is worth ${pct(v.you)} of ${usd(v.later)}.`],
        solution: solution(`${usd(v.now + v.later)} in the newspaper, ${usd(theirs)} to the owner, and ${usd(yours)} to you.`, [step('Everything, if the goal is reached.', `${usd(v.now)} + ${usd(v.later)} = ${usd(v.now + v.later)}`), step('What the owner sees.', `${usd(v.now)} + ${pct(v.them)} * ${usd(v.later)} = ${usd(theirs)}`), step('What you see.', `${usd(v.now)} + ${pct(v.you)} * ${usd(v.later)} = ${usd(yours)}`)],
          'Count what is paid on the day in full, and what depends on a goal times its chance.', `The newspaper will say ${usd(v.now + v.later)}. I would count ${pct(v.you)} of the later part, so to me it is ${usd(yours)}. The owner is more hopeful and sees ${usd(theirs)}. That is why an earnout can close a deal: each side thinks the price is close to its own.`),
        seconds: 50,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const line = r.step(20, 80, 5), odds = r.pick([[0.25, 0.5, 0.25], [0.3, 0.5, 0.2], [0.2, 0.5, 0.3], [0.3, 0.4, 0.3], [0.25, 0.25, 0.5]] as const); return { line, odds, part: r.pick([0.2, 0.25, 0.4, 0.5]), bad: line - r.step(4, 20, 2), mid: line + r.step(2, 10, 2), good: line + r.step(12, 40, 2), rate: r.pick([0.2, 0.25]) }; },
        (v) => { const e = v.part * (v.odds[1] * (v.mid - v.line) + v.odds[2] * (v.good - v.line)); return v.bad > 0.4 * v.line && whole(v.part * (v.mid - v.line) * 2, v.part * (v.good - v.line) * 2, e * 20, (e / (1 + v.rate)) * 20) && e >= 1.5; });
      const s = [['Bad year', v.bad], ['Normal year', v.mid], ['Good year', v.good]] as const, e = valueEarnout({ terms: { kind: 'share', over: v.line, share: v.part }, scenarios: s.map(([n, x], i) => ({ name: n, chance: v.odds[i], results: [x] })), rate: v.rate }), [, mid, good] = e.cases, average = v.odds[0] * v.bad + v.odds[1] * v.mid + v.odds[2] * v.good;
      return {
        kind: 'number', prompt: `The sellers of ${name} get ${pct(v.part)} of next year’s EBITDA above ${usd(v.line)}, and nothing if it is below that. The money comes in a year, and you discount it at ${pct(v.rate)}, because it is a risky promise. What is it worth today?`,
        show: [{ type: 'table', head: ['Next year', 'EBITDA', 'Chance'], rows: s.map(([n, x], i) => [n, usd(x), pct(v.odds[i])]) }],
        fields: [
          blank('mid', 'Paid after a normal year', mid.total, 'usdm', { decimals: 1, traps: [trap(v.part * v.mid, `Only what is above ${usd(v.line)} counts.`)] }),
          blank('good', 'Paid after a good year', good.total, 'usdm', { decimals: 1, traps: [trap(v.part * v.good, `Only what is above ${usd(v.line)} counts.`)] }),
          blank('worth', 'Worth today', e.worth, 'usdm', { decimals: 2, traps: [trap(e.expected, 'That is what comes in a year. Bring it back to today.'), trap(e.atAverage, 'You used the average EBITDA. The bad year pays zero and not less than zero, so work out each case first.'), trap(Math.max(0, v.part * (average - v.line)), 'You used the average EBITDA. Work out each case first, and then weigh them.')] }),
        ],
        hints: ['Work out what is paid in each case. Only then weigh the cases.', `A good year pays ${pct(v.part)} of ${usd(v.good - v.line)}. A bad year pays nothing.`],
        solution: solution(`${usd(roundTo(e.worth, 2))}.`, [
          step('A normal year.', `${pct(v.part)} * (${usd(v.mid)} - ${usd(v.line)}) = ${usd(mid.total)}`), step('A good year.', `${pct(v.part)} * (${usd(v.good)} - ${usd(v.line)}) = ${usd(good.total)}`), step('Weighed by their chances. The bad year adds nothing.', `${pct(v.odds[1])} * ${usd(mid.total)} + ${pct(v.odds[2])} * ${usd(good.total)} = ${usd(roundTo(e.expected, 2))}`),
          step('A year of waiting.', `${usd(roundTo(e.expected, 2))} // (1 + ${pct(v.rate)}) = ${usd(roundTo(e.worth, 2))}`),
          step(average > v.line ? `The average EBITDA is ${usd(roundTo(average, 2))}. Using that would give less, because it lets the bad year pull the payment below zero.` : `The average EBITDA is ${usd(roundTo(average, 2))}, which is not above the line. Using that would say the promise is worth nothing, and it is not.`),
        ], 'Work out the payment in each case, and then take the average. The payment at the average result is a different and lower number.', `I look at the three years one by one. A bad one pays nothing, a normal one ${usd(mid.total)} and a good one ${usd(good.total)}. Weighed by their chances that is ${usd(roundTo(e.expected, 2))}, and a year of waiting at ${pct(v.rate)} makes it ${usd(roundTo(e.worth, 2))} today.`),
        seconds: 130,
      };
    }
    const v = draw(rng, (r) => ({ low: r.step(60, 300, 10), gap: r.step(10, 80, 5), you: r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), them: r.pick([0.6, 0.7, 0.75, 0.8, 0.9]) }), (v) => { const pay = v.gap / (v.them - v.you); return whole(pay, pay * v.you * 2) && v.low - pay * v.you >= 0.5 * v.low && v.gap <= 0.4 * v.low; });
    const g = closeGap({ price: v.low, chance: v.you }, { price: v.low + v.gap, chance: v.them })!;
    return {
      kind: 'number', prompt: `The buyer will not pay more than ${usd(v.low)} for ${name}, and the owner wants ${usd(v.low + v.gap)}. They disagree about one thing: whether a new product will reach its goal next year. The buyer gives that a chance of ${pct(v.you)}, and the owner ${pct(v.them)}. Find a price for today and a payment for later, so that each side thinks it gets its own price. Leave out the wait.`,
      fields: [
        blank('later', 'Paid later, if the goal is reached', g.pay, 'usdm', { decimals: 0, traps: [trap(v.gap, `The owner counts only ${pct(v.them)} of it, so ${usd(v.gap)} does not get them to ${usd(v.low + v.gap)}.`), trap(v.gap / v.them, 'That would do for the owner. But the buyer counts a part of it too, and would then pay more than it wants.')] }),
        blank('now', 'Paid today', g.upfront, 'usdm', { decimals: 1, traps: [trap(v.low, `The buyer thinks the later part is worth something as well: ${pct(v.you)} of it. With ${usd(v.low)} today it would pay too much.`), trap(v.low + v.gap - g.pay, `The owner counts ${pct(v.them)} of the later part, and not all of it.`)] }),
      ],
      hints: ['Every dollar that is paid later is worth more to the owner than to the buyer. How much more?', `A dollar paid later is worth ${pct(v.them)} of a dollar to one and ${pct(v.you)} to the other. The difference has to add up to ${usd(v.gap)}.`],
      solution: solution(`${usd(g.upfront)} today, and ${usd(g.pay)} later if the goal is reached.`, [
        step('What a dollar later is worth more to the owner than to the buyer.', `${pct(v.them)} - ${pct(v.you)} = ${pct(v.them - v.you)}`), step(`That has to make up for ${usd(v.gap)}.`, `${usd(v.gap)} // ${pct(v.them - v.you)} = ${usd(g.pay)}`), step('To the buyer the two parts together are its own price.', `${usd(v.low)} - ${pct(v.you)} * ${usd(g.pay)} = ${usd(g.upfront)}`),
        step('To the owner they are the other price.', `${usd(g.upfront)} + ${pct(v.them)} * ${usd(g.pay)} = ${usd(v.low + v.gap)}`),
      ], 'An earnout works when two sides disagree about the chances. Divide the gap by the difference between the two chances.', `They are ${usd(v.gap)} apart on the price, and ${Math.round((v.them - v.you) * 100)} points apart on the chance. So a later payment of ${usd(g.pay)} closes the gap, with ${usd(g.upfront)} today. The buyer thinks it pays ${usd(v.low)}, and the owner thinks the deal is worth ${usd(v.low + v.gap)}. What is really paid depends on next year.`),
      seconds: 130,
    };
  }),

  drill('ma.structure/suits', 'Who asks for this?', [1], (rng) => {
    const name = companyName(rng), cards = deal(rng, TERMS, { buyer: 4, seller: 3 });
    return {
      kind: 'sort', prompt: `The two sides of the sale of ${name} send each other their wishes. Which ones come from the buyer, and which from the seller?`,
      bins: [{ id: 'buyer', label: 'The buyer' }, { id: 'seller', label: 'The seller' }], cards,
      hints: ['For each wish, ask who sleeps better once it is in the contract.', 'The buyer is afraid of what it does not know. The seller is afraid that the money does not come, or has to go back.'],
      solution: solution('The buyer wants protection from what it does not know yet. The seller wants certain money, and wants to keep it.', cardSteps(cards), 'Every term in the contract moves a risk from one side to the other. Ask who would carry it without that line.', 'Buyers ask for things that protect them from surprises: assets instead of shares, money held back, promises in writing. Sellers ask for cash, for certainty that it closes, and for limits on what can be taken back.'),
      seconds: 60,
    };
  }),

  drill('ma.structure/tools', 'Which tool fits the problem?', [2], (rng) => {
    const name = companyName(rng), drawn = rng.some(TOOLS, 6), used = drawn.slice(0, 5);
    return {
      kind: 'match', prompt: `${name} is working on five deals, and each one is stuck on something else. Match each problem with the tool that fits it best.`,
      pairs: used.map(([left, right]) => ({ left, right })), extra: [drawn[5][1]],
      hints: ['Ask what each side is afraid of. Then ask which tool moves that risk to somebody who can carry it.', 'An earnout is for a fight about the future. Escrow is for a fear about the past.'],
      solution: solution('Each tool moves one risk from one side to the other.', used.map(([problem, tool, why]) => step(`**${tool}.** ${problem}. ${why}`)), 'Find out what each side is afraid of. Price is only one of the ways to answer it.', 'When a deal is stuck, I would first ask what each side is afraid of. If they disagree about the future, an earnout. If the fear is about the past, escrow or an asset deal. If it is about the time until closing, a collar or a reverse break-up fee.'),
      seconds: 75,
    };
  }),

  drill('ma.structure/taxed', 'What do the owners keep?', [3], (rng) => {
    const name = companyName(rng), v = draw(rng, (r) => ({ price: r.step(60, 600, 20), assets: r.pick([0, 0, 20, 40, 60, 80, 120]), stock: r.pick([0, 0, 10, 20, 40]) }), (v) => v.assets <= 0.4 * v.price && v.stock <= 0.2 * v.price && whole((v.price - 0.25 * v.assets) / 0.75));
    const above = (x: number): string => (v.stock ? `(${usd(x)} - ${usd(v.stock)})` : usd(x)), t = assetOrStock({ seller: 'cCorp', price: v.price, assetBasis: v.assets, stockBasis: v.stock, discountRate: 0.1 }), company = t.asset.taxes[0].amount, owners = t.asset.taxes[1].amount, once = v.price - company, extra = t.sellerLeast - v.price;
    return {
      kind: 'number', prompt: `The owners of ${name}, an ordinary corporation, have an offer of ${usd(v.price)}. They ${v.stock ? `put ${usd(v.stock)} into it` : 'started it with almost nothing'}, and the tax return carries its assets at ${v.assets ? usd(v.assets) : 'zero'}. The company pays 25% on gains and the owners 20%. What do the owners keep if they sell the shares, and what if the company sells its assets and pays the money out? And which price for the assets would leave them as much as the shares?`,
      fields: [
        blank('shares', 'Kept, if they sell the shares', t.stock.net, 'usdm', { decimals: 1, traps: [trap(v.price * 0.75, 'The company does not pay when its shares are sold. The owners pay 20% on their gain.'), trap(v.price * 0.8, 'They get back what they put in without tax. Only the gain is taxed.')] }),
        blank('assets', 'Kept, if the company sells its assets', t.asset.net, 'usdm', { decimals: 1, traps: [trap(once, 'That is after the company’s tax. The owners pay too when they take the money out.'), trap(t.stock.net - company, 'The owners pay 20% on what reaches them, and not on the whole price.'), trap(t.stock.net, 'The company sells here, so it pays tax first.')] }),
        blank('least', 'Price for the assets that leaves them as much', t.sellerLeast, 'usdm', { decimals: 0, traps: [trap(v.price + company, 'A higher price is taxed too, so adding the tax back is not enough.'), trap(v.price + t.stock.net - t.asset.net, 'Each extra dollar of price is taxed twice before it reaches the owners.')] }),
      ],
      hints: ['Count who pays tax each time: only the owners, or the company and then the owners?', `If the assets are sold, the company pays 25% on ${usd(v.price - v.assets)}. The owners pay 20% on what is left, above what they put in.`],
      solution: solution(`${usd(t.stock.net)} with the shares, ${usd(t.asset.net)} with the assets. The assets would have to bring ${usd(t.sellerLeast)}.`, [
        step('Shares: only the owners pay.', `${usd(v.price)} - 20% * ${above(v.price)} = ${usd(t.stock.net)}`), step('Assets: first the company pays.', `${usd(v.price)} - 25% * ${v.assets ? `(${usd(v.price)} - ${usd(v.assets)})` : usd(v.price)} = ${usd(once)}`), step('Then the owners do.', `${usd(once)} - 20% * ${above(once)} = ${usd(t.asset.net)}`),
        step(`The owners are as well off when ${usd(v.price)} is left after the company’s tax. Which price leaves that?`, `${v.assets ? `(${usd(v.price)} - 25% * ${usd(v.assets)})` : usd(v.price)} // (1 - 25%) = ${usd(t.sellerLeast)}`),
        step(`The buyer would get deductions, over 15 years, for everything it pays above the old tax values. At 10% they are worth about ${usd(roundTo(t.perDollar * (t.sellerLeast - v.assets), 0))} today, ${t.room > 0 ? 'more' : 'less'} than the ${usd(roundTo(extra, 1))} it would have to add.`),
      ], 'When a corporation sells its assets, the gain is taxed twice: in the company, and again when the owners get the money.', `With the shares there is one tax, and the owners keep ${usd(t.stock.net)}. With the assets the company pays first and the owners pay again, so they keep ${usd(t.asset.net)}. To make up for that, the assets would have to bring ${usd(t.sellerLeast)}. That is why the owners of a corporation usually want to sell the shares.`),
      seconds: 170,
    };
  }),
];
