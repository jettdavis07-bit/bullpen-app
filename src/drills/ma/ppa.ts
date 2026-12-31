/** What the price turns into on the buyer's books: goodwill, deferred tax, the bills around a deal, the years after it, and two balance sheets put on one page. */
import { openingBalance, runPurchase, TAX_LIFE, type PurchaseInput } from '~/finance/ppa';
import { totalBs } from '~/finance/statements';
import { companyName, companyNames, drill, fact, facts, pct, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, TAX, usd, whole, type Card } from './_kit';

const KEEP = 1 - TAX;
const LEFT_OVER = 'Goodwill is the price less what the buyer gets for it: everything it can name, at what it is worth, after taking off everything the target owes. Deferred tax on the write-ups is one of the things it owes.';
/** The usual case: shares are bought, the tax return keeps the old values, and tax is 25%. */
const shares = (input: PurchaseInput) => runPurchase({ taxRate: TAX, ...input });

/** What a buyer pays for, and whether it goes on the books by itself. */
const BOUGHT: Card[] = [
  ['A list of 4,000 customers who order every month', 'own', 'Another company would pay for that list, so it can be valued by itself.'],
  ['The brand name, which is a registered trademark', 'own', 'The law protects it, so it counts as a thing of its own.'],
  ['A patent with nine years left', 'own', 'It is a legal right, and somebody else could buy it or rent it.'],
  ['Software that the target wrote for its own stores', 'own', 'It could be sold or licensed without the rest of the company.'],
  ['Orders that are signed and not delivered yet', 'own', 'A signed contract can be valued, even when nothing has been shipped.'],
  ['A state permit that only six companies hold', 'own', 'It is a legal right with a price, even if the target got it for almost nothing.'],
  ['A contract that lets it print a cartoon bear on its cereal until 2034', 'own', 'It is a contract, so it can be named and valued.'],
  ['The secret recipe for its best-selling sauce', 'own', 'Another maker would pay for it, so it could be sold alone.'],
  ['300 trained people who know what they are doing', 'goodwill', 'The buyer does not own people, so the rules do not let it put a trained staff on the books.'],
  ['The costs that the two companies will save together', 'goodwill', 'They come from putting the two together. Nobody could buy them separately.'],
  ['Customers that it hopes to win over the next years', 'goodwill', 'Nobody has signed anything, so there is nothing to name.'],
  ['Talks with a hotel chain that may turn into a contract', 'goodwill', 'Talks are not a contract yet. If it comes, it comes out of the business as a whole.'],
  ['The part of the price that was simply too high', 'goodwill', 'Goodwill is whatever is left over, so what was overpaid ends up there too.'],
  ['A business that already runs, where all the parts work together', 'goodwill', 'The whole earns more than its parts would. That extra has no line of its own.'],
  ['Products that its engineers have not thought of yet', 'goodwill', 'There is nothing to point at. Research that is under way would be another matter.'],
];

/** The bills around a deal, and where each one goes. */
const BILLS: Card[] = [
  ['The bank that advised the buyer on the deal', 'now', 'The advice is used up at the closing, so it is a cost right away. It went into goodwill until 2009.'],
  ['The lawyers who wrote the purchase contract', 'now', 'Their work is done when the deal closes. The sellers got none of that money, so it is no part of the price.'],
  ['The accountants who went through the target’s books', 'now', 'It is advice like any other, and it is a cost right away.'],
  ['The appraiser who valued the customer list', 'now', 'The customer list goes on the books. The bill for valuing it is a cost.'],
  ['Severance for 40 people the buyer lets go after the closing', 'now', 'The buyer decides that after the deal, so it is the buyer’s own cost and no part of what it bought.'],
  ['Moving the target’s records into the buyer’s system', 'now', 'Putting two companies together is a cost of the years in which it happens.'],
  ['The fee to the banks that arranged the loan', 'loan', 'The loan helps for as long as it lasts, so its cost is spread over those years.'],
  ['The 2% that the lenders kept back when they paid out the loan', 'loan', 'It is interest by another name, so it is spread over the life of the loan.'],
  ['The lenders’ lawyers, whom the borrower has to pay', 'loan', 'Without them there would be no loan. It is part of what the loan costs.'],
  ['The agencies that had to rate the new bonds', 'loan', 'The rating was needed to sell the bonds, so it is part of what they cost.'],
  ['The banks that sold the buyer’s new shares', 'equity', 'It comes straight off the money that the shares brought in. The income statement never sees it.'],
  ['Registering the new shares with the SEC', 'equity', 'It is a cost of raising equity, so it comes off the equity raised.'],
  ['A later payment to the sellers if sales reach a goal', 'price', 'What that promise is worth on the first day is part of the price, so it raises goodwill.'],
  ['The buyer’s new shares that go to the sellers', 'price', 'The sellers get them for the company. They count at what they are worth on the day of the closing.'],
  ['The check that the sellers take home', 'price', 'It is what the company cost, and it is what the goodwill is worked out from.'],
];

export const drills: Drill[] = [
  drill('ma.ppa/goodwill', 'How much is goodwill?', [1, 2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 1) {
      const v = draw(rng, (r) => ({ price: r.step(200, 1500, 20), equity: r.step(100, 900, 20), old: r.step(20, 200, 10) }), (v) => v.old <= 0.6 * v.equity && v.price >= 1.25 * v.equity && v.price <= 3 * v.equity);
      const r = shares({ price: v.price, bookEquity: v.equity, oldGoodwill: v.old });
      return {
        kind: 'number', prompt: `${a} buys all the shares of ${b} for ${usd(v.price)}. ${b}’s own books show equity of ${usd(v.equity)}. Of that, ${usd(v.old)} is goodwill from a smaller company it once bought. Everything else is worth what the books say. How much goodwill does ${a} put on its books?`,
        fields: [
          blank('net', 'What it gets, without the old goodwill', r.netAssets, 'usdm', { decimals: 0, traps: [trap(v.equity, 'The old goodwill is still in there. It came from the target’s own deal, and it is worked out again from this price.'), trap(v.equity + v.old, 'The old goodwill is part of the equity already. Take it out.')] }),
          blank('goodwill', 'New goodwill', r.goodwill, 'usdm', { decimals: 0, traps: [trap(v.price - v.equity, 'You left the old goodwill in what the buyer gets. Take it out first.'), trap(v.price - v.equity - v.old, 'The old goodwill comes out of what the buyer gets. That makes the new goodwill larger.'), trap(r.netAssets, 'That is what it gets. Goodwill is what it paid on top.')] }),
        ],
        hints: ['Goodwill is the price less what the buyer can point at. Can it point at the old goodwill?', `Without the old goodwill it gets ${usd(r.netAssets)}. It pays ${usd(v.price)}.`],
        solution: solution(`${usd(r.goodwill)}.`, [step('Old goodwill is not a thing that anybody can use or sell. It comes out.', `${usd(v.equity)} - ${usd(v.old)} = ${usd(r.netAssets)}`), step('The rest of the price is new goodwill.', `${usd(v.price)} - ${usd(r.netAssets)} = ${usd(r.goodwill)}`)],
          'Take the target’s old goodwill out first. Then goodwill is the price less what is left.', `I take the target’s own goodwill out, because it came from an earlier deal. That leaves ${usd(r.netAssets)} of net assets. The price is ${usd(v.price)}, so the new goodwill is ${usd(r.goodwill)}.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ price: r.step(300, 1500, 20), equity: r.step(100, 800, 20), land: r.step(20, 160, 20), list: r.step(40, 320, 20) }), (v) => { const net = v.equity + (v.land + v.list) * KEEP; return whole((v.land + v.list) / 4) && v.price >= net + 60 && v.price <= 2.6 * net && v.land !== v.list; });
      const r = shares({ price: v.price, bookEquity: v.equity, writeUps: { ppe: v.land, intangibles: v.list } }), ups = v.land + v.list;
      return {
        kind: 'number', prompt: `${a} buys all the shares of ${b} for ${usd(v.price)}. The books show equity of ${usd(v.equity)} and no goodwill. An appraiser finds that the buildings are worth ${usd(v.land)} more than the books say, and that a customer list, which is not on the books at all, is worth ${usd(v.list)}. The tax return keeps the old values, and the tax rate is 25%. How much is goodwill?`,
        fields: [
          blank('tax', 'Deferred tax liability', r.deferredTax, 'usdm', { decimals: 0, traps: [trap(ups * KEEP, 'That is what is left after tax. The liability is the other 25%.'), trap(v.list * TAX, 'The buildings were written up too.'), trap(v.land * TAX, 'The customer list counts too. The tax return ignores all of it.')] }),
          blank('net', 'What the buyer gets, all in all', r.netAssets, 'usdm', { decimals: 0, traps: [trap(v.equity + ups, 'You left out the deferred tax. It is something the company will owe.'), trap(v.equity + ups + r.deferredTax, 'Deferred tax is a liability, so it comes off.'), trap(v.equity, 'That is what the books said before the appraiser came.')] }),
          blank('goodwill', 'Goodwill', r.goodwill, 'usdm', { decimals: 0, traps: [trap(v.price - v.equity - ups, 'You left out the deferred tax. It lowers what the buyer gets, so it raises goodwill.'), trap(v.price - v.equity, 'First take out what the buyer can name: the buildings and the customer list.')] }),
        ],
        hints: ['Write everything to what it is worth. Then ask what the tax return thinks of it.', `The write-ups come to ${usd(ups)}. The company will pay 25% of that in tax which its books do not expect.`],
        solution: solution(`${usd(r.goodwill)}.`, [
          step('What is worth more than the books say.', `${usd(v.land)} + ${usd(v.list)} = ${usd(ups)}`), step('The tax return will not deduct any of that, so the tax on it goes down as a liability.', `${usd(ups)} * 25% = ${usd(r.deferredTax)}`),
          step('What the buyer gets.', `${usd(v.equity)} + ${usd(ups)} - ${usd(r.deferredTax)} = ${usd(r.netAssets)}`), step('What is left of the price.', `${usd(v.price)} - ${usd(r.netAssets)} = ${usd(r.goodwill)}`),
        ], LEFT_OVER, `The equity is ${usd(v.equity)}. I add ${usd(ups)} for what is worth more than the books say, and take off ${usd(r.deferredTax)} of deferred tax, because shares were bought and the tax return keeps the old values. So the buyer gets ${usd(r.netAssets)}, and the other ${usd(r.goodwill)} is goodwill.`),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => ({ cash: r.step(400, 1500, 20), later: r.step(20, 120, 10), equity: r.step(200, 900, 20), old: r.step(20, 200, 20), goods: r.step(4, 40, 4), list: r.step(80, 400, 20), plant: -r.step(20, 100, 20) }),
      (v) => { const ups = v.goods + v.list + v.plant, net = v.equity - v.old + ups * KEEP; return whole(ups / 4) && ups > 40 && v.old <= 0.5 * v.equity && v.cash + v.later >= net + 80 && v.cash + v.later <= 2.5 * net; });
    const r = shares({ price: v.cash, earnout: v.later, bookEquity: v.equity, oldGoodwill: v.old, writeUps: { inventory: v.goods, intangibles: v.list, ppe: v.plant } });
    return {
      kind: 'number', prompt: `The accountants for ${a} send over what they found at ${b}, which it bought for ${usd(v.cash)} in cash, and a promise to pay more if sales reach a goal. The promise is worth ${usd(v.later)} today. Shares were bought, and the tax rate is 25%. Work out goodwill.`,
      show: [facts([
        fact('Equity on the target’s books', v.equity, 'usdm'), fact('Of that, goodwill from old deals', v.old, 'usdm'), fact('Goods, worth more than the books say', v.goods, 'usdm'),
        fact('Customer list and brand, not on the books', v.list, 'usdm'), fact('Plant, worth less than the books say', -v.plant, 'usdm'),
      ])],
      fields: [
        blank('paid', 'Price, with the promise', r.paid, 'usdm', { decimals: 0, traps: [trap(v.cash, 'The promise is part of the price from the first day, at what it is worth.')] }),
        blank('ups', 'Changes in value, added up', r.writeUps, 'usdm', { decimals: 0, traps: [trap(v.goods + v.list - v.plant, 'The plant is worth less than the books say, so it comes off.'), trap(v.goods + v.list, 'You left out the plant.')] }),
        blank('net', 'What the buyer gets, all in all', r.netAssets, 'usdm', { decimals: 0, traps: [trap(v.equity + r.writeUps * KEEP, 'The old goodwill is still in there. Take it out.'), trap(v.equity - v.old + r.writeUps, 'You left out the deferred tax on the changes in value.')] }),
        blank('goodwill', 'Goodwill', r.goodwill, 'usdm', { decimals: 0, traps: [trap(r.paid - (v.equity + r.writeUps * KEEP), 'The old goodwill is still in what the buyer gets.'), trap(r.paid - (v.equity - v.old + r.writeUps), 'You left out the deferred tax.'), trap(v.cash - r.netAssets, `You left out the promise, which is worth ${usd(v.later)}.`)] }),
      ],
      hints: ['Three things: what was paid, what the buyer gets, and the tax that comes with the changes in value.', `The changes come to ${usd(r.writeUps)}, and 25% of that is ${usd(r.deferredTax)} of deferred tax. The old goodwill comes out.`],
      solution: solution(`${usd(r.goodwill)}.`, [
        step('What was paid.', `${usd(v.cash)} + ${usd(v.later)} = ${usd(r.paid)}`), step('What is worth more or less than the books say.', `${usd(v.goods)} + ${usd(v.list)} - ${usd(-v.plant)} = ${usd(r.writeUps)}`), step('Tax on it that the books have to expect.', `${usd(r.writeUps)} * 25% = ${usd(r.deferredTax)}`),
        step('What the buyer gets, without the old goodwill.', `${usd(v.equity)} - ${usd(v.old)} + ${usd(r.writeUps)} - ${usd(r.deferredTax)} = ${usd(r.netAssets)}`), step('What is left of the price.', `${usd(r.paid)} - ${usd(r.netAssets)} = ${usd(r.goodwill)}`),
      ], LEFT_OVER, `The price is ${usd(r.paid)} with the promise in it. I take ${usd(v.old)} of old goodwill out of the equity, add ${usd(r.writeUps)} for what is worth more or less than the books say, and take off ${usd(r.deferredTax)} of deferred tax. The buyer gets ${usd(r.netAssets)}, so goodwill is ${usd(r.goodwill)}.`),
      seconds: 150,
    };
  }),

  drill('ma.ppa/named', 'One more thing gets a name', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 2) {
      const v = draw(rng, (r) => ({ found: r.step(20, 240, 4), years: r.pick([4, 5, 8, 10, 12]), goodwill: r.step(150, 600, 10), what: r.pick(['a brand', 'some software', 'a franchise contract', 'a secret recipe']) }), (v) => whole(v.found / 4, (v.found / v.years) * 4 * KEEP) && v.found <= 0.6 * v.goodwill);
      const base = { price: 1000, bookEquity: 1000 - v.goodwill }, before = shares(base), after = shares({ ...base, writeUps: { intangibles: v.found, years: v.years } }), y = after.years[0];
      return {
        kind: 'number', prompt: `${a} has bought all the shares of ${b}, and you have worked out goodwill of ${usd(before.goodwill)}. Now the appraiser calls: ${v.what} worth ${usd(v.found)} was missing on your list. It will be written off over ${v.years} years. The tax return keeps the old values, and the tax rate is 25%. What changes? Write what goes down with a minus.`,
        fields: [
          blank('dtl', 'Deferred tax liability', after.deferredTax, 'usdm', { decimals: 1, traps: [trap(-after.deferredTax, 'The company will pay more tax later than its books suggest, so it owes more.')] }),
          blank('goodwill', 'Goodwill', after.goodwill - before.goodwill, 'usdm', { decimals: 1, traps: [trap(-v.found, 'The deferred tax is new too, and it pushes goodwill back up by a quarter of that.'), trap(v.found * KEEP, 'More of the price has a name now, so less is left over.'), trap(-v.found * (1 + TAX), 'Deferred tax is something the company owes. It makes what the buyer got smaller, so it adds to goodwill.')] }),
          blank('profit', 'Net income in each of the years', y.netIncome, 'usdm', { decimals: 2, traps: [trap(-y.amortization, 'That is before tax. The books show less tax too.'), trap(-y.netIncome, 'The write-off is a cost, so net income goes down.'), trap(0, 'A public company does not write off goodwill year by year, but it does write this off. It is a cost now.')] }),
        ],
        hints: ['The price does not change. Something gets a name, and what is left over gets smaller.', `A quarter of ${usd(v.found)} goes down as deferred tax. The rest comes out of goodwill.`],
        solution: solution(`Deferred tax goes up by ${usd(after.deferredTax)}, goodwill goes down by ${usd(before.goodwill - after.goodwill)}, and net income is ${usd(-y.netIncome)} lower in each of the ${v.years} years.`, [
          step('The tax return ignores it, so there is a new deferred tax liability.', `${usd(v.found)} * 25% = ${usd(after.deferredTax)}`), step('The buyer got that much more, less the tax. Goodwill shrinks by the difference.', `${usd(v.found)} - ${usd(after.deferredTax)} = ${usd(before.goodwill - after.goodwill)}`),
          step('What is written off each year.', `${usd(v.found)} // ${v.years} = ${usd(y.amortization)}`), step('After tax.', `${usd(y.amortization)} * (1 - 25%) = ${usd(-y.netIncome)}`),
        ], 'A dollar that moves from goodwill to a name takes 75 cents out of goodwill and puts 25 cents into deferred tax. It also becomes a cost.', `Goodwill falls by ${usd(before.goodwill - after.goodwill)} and not by all ${usd(v.found)}, because ${usd(after.deferredTax)} of deferred tax comes with it. And it hurts earnings: goodwill is only tested for a fall in value, but this is written off, which is ${usd(-y.netIncome)} a year after tax.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => ({ price: r.step(500, 1500, 50), equity: r.step(100, 700, 50), listA: r.step(160, 600, 20), yearsA: r.pick([5, 8, 10]), listB: r.step(80, 400, 20), yearsB: r.pick([10, 12, 15, 20]) }),
      (v) => v.listB < v.listA && v.yearsB > v.yearsA && whole(v.listA / 4, v.listB / 4, (v.listA / v.yearsA) * KEEP * 2, (v.listB / v.yearsB) * KEEP * 2) && v.price - v.equity - v.listA * KEEP >= 80 && v.equity >= 0.2 * v.price && v.listA <= 0.5 * v.price);
    const one = (list: number, years: number) => shares({ price: v.price, bookEquity: v.equity, writeUps: { intangibles: list, years } }), A = one(v.listA, v.yearsA), B = one(v.listB, v.yearsB), diff = B.years[0].netIncome - A.years[0].netIncome;
    return {
      kind: 'grid', unit: 'usdm', decimals: 1, prompt: `${a} paid ${usd(v.price)} for the shares of ${b}, whose net assets are ${usd(v.equity)} before anybody looks at the customer list. The appraiser and the finance team do not agree on what that list is worth and how long it will last. The tax rate is 25%. Work out both versions. Write what goes down with a minus.`,
      head: ['$ in millions', 'Appraiser', 'Finance team'],
      rows: [
        { label: 'Customer list', cells: [v.listA, v.listB] }, { label: 'Years', cells: [{ given: v.yearsA, unit: 'num', decimals: 0 }, { given: v.yearsB, unit: 'num', decimals: 0 }] },
        { label: 'Deferred tax liability', cells: [ask(A.deferredTax, 'usdm', { decimals: 1, traps: [trap(v.listA * KEEP, 'That is what is left after tax. The liability is the other 25%.')] }), ask(B.deferredTax, 'usdm', { decimals: 1 })] },
        { label: 'Goodwill', cells: [ask(A.goodwill, 'usdm', { decimals: 1, traps: [trap(v.price - v.equity - v.listA, 'You left out the deferred tax. It adds to goodwill.')] }), ask(B.goodwill, 'usdm', { decimals: 1, traps: [trap(v.price - v.equity - v.listB, 'You left out the deferred tax. It adds to goodwill.')] })] },
        { label: 'Change in net income, each year', cells: [ask(A.years[0].netIncome, 'usdm', { decimals: 1, traps: [trap(-A.years[0].amortization, 'That is before tax.'), trap(-A.years[0].netIncome, 'It is a cost, so net income goes down.')] }), ask(B.years[0].netIncome, 'usdm', { decimals: 1, traps: [trap(-B.years[0].amortization, 'That is before tax.')] })] },
      ],
      hints: ['The price is the same in both. What has a name is written off, and what is left over is not.', `Appraiser: ${usd(v.listA)} over ${v.yearsA} years is ${usd(A.years[0].amortization)} a year before tax.`],
      solution: solution(`The finance team’s version shows ${usd(diff)} more net income in each of the first ${v.yearsA} years, and ${usd(B.goodwill - A.goodwill)} more goodwill.`, [
        step('Deferred tax in both.', `${usd(v.listA)} * 25% = ${usd(A.deferredTax)}, ${usd(v.listB)} * 25% = ${usd(B.deferredTax)}`),
        step('Goodwill is the price, less the net assets, less the list, plus the deferred tax.', `${usd(v.price)} - ${usd(v.equity)} - ${usd(v.listA)} + ${usd(A.deferredTax)} = ${usd(A.goodwill)}, ${usd(v.price)} - ${usd(v.equity)} - ${usd(v.listB)} + ${usd(B.deferredTax)} = ${usd(B.goodwill)}`),
        step('What each version writes off in a year, after tax.', `${usd(v.listA)} // ${v.yearsA} * (1 - 25%) = ${usd(-A.years[0].netIncome)}, ${usd(v.listB)} // ${v.yearsB} * (1 - 25%) = ${usd(-B.years[0].netIncome)}`),
        step('Cash is the same in both, because the tax return ignores the list.'),
      ], 'How the price is split changes reported earnings for years, and it changes no cash when shares were bought.', `It is the same company, the same price and the same cash. But with less in the list and more in goodwill, net income is ${usd(diff)} a year higher for the first ${v.yearsA} years, and lower after that. That is why the auditors look at the split, and why I would compare deals on cash.`),
      seconds: 170,
    };
  }),

  drill('ma.ppa/own-line', 'A line of its own, or goodwill?', [1], (rng) => {
    const b = companyName(rng), cards = deal(rng, BOUGHT, { own: 4, goodwill: 3 });
    return {
      kind: 'sort', prompt: `You split up the price that was paid for ${b}. Which of these gets a line of its own on the buyer’s books, and which ends up in goodwill?`,
      bins: [{ id: 'own', label: 'A line of its own' }, { id: 'goodwill', label: 'Goodwill' }], cards,
      hints: ['Ask whether a contract or a law stands behind it, or whether somebody else could buy it alone.', 'People, hopes and savings cannot be bought one at a time.'],
      solution: solution('What is backed by a law or a contract, or could be sold by itself, gets a line of its own. The rest is goodwill.', cardSteps(cards), 'It gets its own line if a contract or a law stands behind it, or if it could be sold without the rest.', 'I ask two things: is there a contract or a legal right, and could you sell it alone? Customer lists, brands, patents and signed orders pass. A trained staff, savings and future customers do not, so they stay in goodwill.'),
      seconds: 60,
    };
  }),

  drill('ma.ppa/bills', 'Where does each bill go?', [2], (rng) => {
    const b = companyName(rng), cards = deal(rng, BILLS, { now: 3, loan: 2, equity: 1, price: 1 });
    return {
      kind: 'sort', prompt: `The purchase of ${b} has closed, and here is a part of what it cost. Where does each line go on the buyer’s books?`,
      bins: [{ id: 'now', label: 'A cost right away' }, { id: 'loan', label: 'Spread over the life of the debt' }, { id: 'equity', label: 'Off the money from new shares' }, { id: 'price', label: 'Part of the price' }], cards,
      hints: ['Ask what each payment bought, and how long that lasts.', 'Only what the sellers get is part of the price. Everybody else was paid for a service.'],
      solution: solution('Advice is a cost right away, what a loan costs is spread over its life, and what new shares cost comes off the money they bring.', cardSteps(cards), 'Only what the sellers get is part of the price. Costs of advice are expensed at once, costs of a loan over its life, and costs of selling shares come off equity.', 'I ask who got the money and for what. The sellers’ part is the price. Bankers and lawyers for the deal are an expense right away, and that has been the rule since 2009. The lenders’ fees are spread over the loan, and the cost of selling new shares comes off the money they raise.'),
      seconds: 75,
    };
  }),

  drill('ma.ppa/years', 'What the deal does to later years', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2);
    if (level === 2) {
      const v = draw(rng, (r) => ({ list: r.step(40, 480, 20), years: r.pick([5, 8, 10, 12, 15]) }), (v) => whole((v.list / v.years) / 2) && v.list / v.years >= 8);
      const y = shares({ price: 2000, bookEquity: 500, writeUps: { intangibles: v.list, years: v.years } }).years[0];
      return {
        kind: 'number', prompt: `${a} bought all the shares of ${b} and put a customer list of ${usd(v.list)} on its books, to be written off over ${v.years} years. The tax rate is 25%, and the tax return knows nothing about the list. What does the list do to one of those years? Write what goes down with a minus.`,
        fields: [
          blank('pretax', 'Profit before tax', -y.amortization, 'usdm', { decimals: 1, traps: [trap(y.amortization, 'It is a cost, so profit goes down.'), trap(-v.list, `That is the whole list. It is spread over ${v.years} years.`)] }),
          blank('net', 'Net income', y.netIncome, 'usdm', { decimals: 1, traps: [trap(-y.amortization, 'The books show less tax too.'), trap(-y.amortization * TAX, 'That is the tax. What is left is the other 75%.')] }),
          blank('cash', 'Cash', 0, 'usdm', { decimals: 1, traps: [trap(y.amortization * TAX, 'That would be right if the tax return took the deduction too. It keeps the old values, so the tax bill stays the same.'), trap(-y.amortization, 'Nobody is paid. The list was paid for on the day of the deal.'), trap(y.netIncome, 'Nobody is paid, and the tax bill stays the same.')] }),
          blank('dtl', 'Deferred tax liability', -y.amortization * TAX, 'usdm', { decimals: 1, traps: [trap(y.amortization * TAX, 'It was set up on the day of the deal, and each year uses up a part of it.')] }),
        ],
        hints: ['Write off one year of the list. Then ask which of the two sees it, the books or the tax return.', `One year is ${usd(y.amortization)}. The books show ${usd(y.amortization * TAX)} less tax, and the tax bill does not change.`],
        solution: solution(`Net income is ${usd(-y.netIncome)} lower, and cash stays where it is.`, [
          step('One year of the list.', `${usd(v.list)} // ${v.years} = ${usd(y.amortization)}`), step('The books show less tax, so net income falls by less.', `${usd(y.amortization)} * (1 - 25%) = ${usd(-y.netIncome)}`), step('The tax return ignores the list, so the tax bill is the same and no cash moves.'),
          step('The difference comes out of the deferred tax liability from the day of the deal.', `${usd(y.amortization)} * 25% = ${usd(y.amortization * TAX)}`),
        ], 'When shares were bought, writing off what was found lowers earnings and leaves cash alone. The deferred tax liability pays for the tax that the books save.', `The write-off is ${usd(y.amortization)} a year, so net income is ${usd(-y.netIncome)} lower. No cash moves, because the tax return keeps the old values. The ${usd(y.amortization * TAX)} of tax that the books save comes out of the deferred tax liability.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => ({ goods: r.step(8, 48, 4), plant: r.step(40, 240, 20), plantYears: r.pick([5, 10, 20]), list: r.step(60, 480, 20), years: r.pick([5, 6, 8, 10, 12]) }), (v) => whole(v.plant / v.plantYears / 2, v.list / v.years / 2) && whole((v.goods + v.plant / v.plantYears + v.list / v.years) / 4, (v.plant / v.plantYears + v.list / v.years) / 4, (v.goods + v.plant + v.list) / 4) && v.plantYears !== v.years);
    const r = shares({ price: 3000, bookEquity: 500, writeUps: { inventory: v.goods, ppe: v.plant, ppeYears: v.plantYears, intangibles: v.list, years: v.years } }), [one, two] = r.years, spread = one.depreciation + one.amortization;
    return {
      kind: 'grid', unit: 'usdm', decimals: 1, prompt: `When ${a} bought all the shares of ${b}, it wrote up three things. The goods in the warehouse went up by ${usd(v.goods)}, and all of them will be sold in the first year. The plant went up by ${usd(v.plant)} and lasts ${v.plantYears} more years. A customer list of ${usd(v.list)} is written off over ${v.years} years. The tax rate is 25%. What does that do to the first two years? Write what goes down with a minus.`,
      head: ['$ in millions', 'Year 1', 'Year 2'],
      rows: [
        { label: 'Extra cost of the goods sold', cells: [ask(one.cogs, 'usdm', { decimals: 1 }), ask(two.cogs, 'usdm', { decimals: 1, traps: [trap(v.goods, 'Those goods are gone. Whatever is sold in the second year was bought or made later, at normal cost.')] })] },
        { label: 'Extra D&A', cells: [ask(spread, 'usdm', { decimals: 1, traps: [trap(one.amortization, 'You left out the plant.'), trap(one.depreciation, 'You left out the customer list.')] }), ask(two.depreciation + two.amortization, 'usdm', { decimals: 1 })] },
        { label: 'Change in net income', cells: [ask(one.netIncome, 'usdm', { decimals: 1, traps: [trap(-(one.cogs + spread), 'That is before tax.'), trap(-one.netIncome, 'These are costs, so net income goes down.')] }), ask(two.netIncome, 'usdm', { decimals: 1, traps: [trap(-spread, 'That is before tax.')] })] },
        { label: 'Deferred tax liability at the end', cells: [ask(one.deferredTax, 'usdm', { decimals: 1, traps: [trap(r.deferredTax, 'That is the first day. Take off a quarter of what was written off in the year.')] }), ask(two.deferredTax, 'usdm', { decimals: 1 })] },
      ],
      hints: ['Goods are sold once. The plant and the list are used up a little each year.', `On the first day the deferred tax is 25% of ${usd(r.writeUps)}, which is ${usd(r.deferredTax)}.`],
      solution: solution(`Net income is ${usd(-one.netIncome)} lower in the first year and ${usd(-two.netIncome)} lower in the second.`, [
        step('The plant and the list, each year.', `${usd(v.plant)} // ${v.plantYears} + ${usd(v.list)} // ${v.years} = ${usd(spread)}`), step('The first year also has the goods in it.', `(${usd(v.goods)} + ${usd(spread)}) * (1 - 25%) = ${usd(-one.netIncome)}`), step('The second year does not.', `${usd(spread)} * (1 - 25%) = ${usd(-two.netIncome)}`),
        step('Deferred tax on the first day.', `(${usd(v.goods)} + ${usd(v.plant)} + ${usd(v.list)}) * 25% = ${usd(r.deferredTax)}`), step('Each year takes off a quarter of what was written off.', `${usd(r.deferredTax)} - (${usd(v.goods)} + ${usd(spread)}) * 25% = ${usd(one.deferredTax)}, ${usd(one.deferredTax)} - ${usd(spread)} * 25% = ${usd(two.deferredTax)}`),
      ], 'Goods that were written up hit the first year all at once. The plant and the list come back every year.', `The first year looks worse than it is, because ${usd(v.goods)} of the write-up runs through cost of goods sold as the goods are sold. That is over after a year. The ${usd(spread)} of extra D&A stays. None of it is cash, so analysts take it out.`),
      seconds: 190,
    };
  }),

  drill('ma.ppa/assets-or-shares', 'The same price, for shares or for assets', [3], (rng) => {
    const [a, b] = companyNames(rng, 2);
    const v = draw(rng, (r) => ({ over: r.step(60, 900, 60), book: r.step(100, 800, 20), list: r.step(40, 400, 20) }), (v) => v.list < 0.8 * v.over && whole(v.list / 4) && v.over <= 2 * v.book && v.over >= 0.25 * v.book), price = v.book + v.over;
    const input: PurchaseInput = { price, bookEquity: v.book, writeUps: { intangibles: v.list } }, S = shares(input), A = shares({ ...input, kind: 'asset' }), y = A.years[0];
    return {
      kind: 'grid', unit: 'usdm', decimals: 1, prompt: `${a} will pay ${usd(price)} for ${b}. The books show net assets of ${usd(v.book)}, and the tax return has the same number. A customer list worth ${usd(v.list)} is on neither. The tax rate is 25%. The lawyers ask whether to buy the shares or the assets. What does each way do on the day, and in the first year for tax?`,
      head: ['$ in millions', 'Shares', 'Assets'],
      rows: [
        { label: 'Price', cells: [price, price] }, { label: 'Customer list', cells: [v.list, v.list] },
        { label: 'Deferred tax liability', cells: [ask(S.deferredTax, 'usdm', { decimals: 1 }), ask(A.deferredTax, 'usdm', { decimals: 1, traps: [trap(S.deferredTax, 'The tax return starts again at the price here, so it agrees with the books. There is nothing to put off.')] })] },
        { label: 'Goodwill', cells: [ask(S.goodwill, 'usdm', { decimals: 1, traps: [trap(A.goodwill, 'You left out the deferred tax. It adds to goodwill.')] }), ask(A.goodwill, 'usdm', { decimals: 1, traps: [trap(S.goodwill, 'There is no deferred tax when the assets are bought.')] })] },
        { label: `New deductions a year, for ${TAX_LIFE} years`, cells: [ask(0, 'usdm', { decimals: 1, traps: [trap(y.deducted, 'The tax return keeps the old values when shares are bought, so there is nothing new to deduct.')] }), ask(y.deducted, 'usdm', { decimals: 1, traps: [trap(v.list / TAX_LIFE, 'Goodwill can be deducted too when the assets are bought.'), trap(A.goodwill / TAX_LIFE, 'The customer list can be deducted too.'), trap(price / TAX_LIFE, 'The old values were being deducted already. Only what is above them is new.')] })] },
        { label: 'Tax saved in cash a year', cells: [ask(0, 'usdm', { decimals: 1 }), ask(y.saved, 'usdm', { decimals: 1, traps: [trap(y.deducted, 'That is the deduction. What it saves is 25% of it.')] })] },
      ],
      hints: ['Ask what the tax return thinks the company is worth: the old values, or the price?', `With the assets, the ${usd(v.over)} above the old values can be deducted over ${TAX_LIFE} years.`],
      solution: solution(`The assets save ${usd(y.saved)} of cash tax a year for ${TAX_LIFE} years. The shares save nothing.`, [
        step('Shares: the tax return keeps the old values, so the list brings deferred tax.', `${usd(v.list)} * 25% = ${usd(S.deferredTax)}`), step('Goodwill with the shares.', `${usd(price)} - ${usd(v.book)} - ${usd(v.list)} + ${usd(S.deferredTax)} = ${usd(S.goodwill)}`), step('Goodwill with the assets, where there is no deferred tax.', `${usd(price)} - ${usd(v.book)} - ${usd(v.list)} = ${usd(A.goodwill)}`),
        step(`With the assets, the list and the goodwill can both be deducted over ${TAX_LIFE} years.`, `(${usd(v.list)} + ${usd(A.goodwill)}) // ${TAX_LIFE} = ${usd(y.deducted)}`), step('What that saves.', `${usd(y.deducted)} * 25% = ${usd(y.saved)}`),
      ], 'Buy the shares and the tax return keeps the old values. Buy the assets and it starts again at the price, and the buyer can deduct the difference.', `At the same price the buyer wants the assets, because it can deduct ${usd(v.over)} over ${TAX_LIFE} years, and that saves ${usd(y.saved)} a year in cash. The seller usually wants to sell shares, because its tax is lower. So the price of the two should not be the same.`),
      seconds: 190,
    };
  }),

  drill('ma.ppa/one-sheet', 'Two balance sheets on one page', [2, 3], (rng, level) => {
    const [a, b] = companyNames(rng, 2), A = a.split(' ')[0], B = b.split(' ')[0];
    if (level === 2) {
      const v = draw(rng, (r) => { const cashA = r.step(100, 600, 50), otherA = r.step(600, 2000, 100), debtA = r.step(100, 800, 100), cashB = r.step(20, 100, 10), otherB = r.step(200, 900, 50), debtB = r.step(50, 300, 50), price = r.step(300, 1200, 50), loan = r.step(100, 800, 50); return { cashA, otherA, debtA, cashB, otherB, debtB, price, loan }; },
        (v) => { const eqB = v.cashB + v.otherB - v.debtB, eqA = v.cashA + v.otherA - v.debtA; return v.price >= eqB + 50 && v.price <= 2.2 * eqB && v.loan < v.price && v.cashA + v.cashB + v.loan - v.price >= 30 && v.price - v.loan >= 50 && eqA >= 0.4 * (v.cashA + v.otherA) && eqB >= 100; });
      const sheet = (cash: number, other: number, debt: number) => totalBs({ cash, ppe: other, debt, commonStock: cash + other - debt }), bA = sheet(v.cashA, v.otherA, v.debtA), bB = sheet(v.cashB, v.otherB, v.debtB), o = openingBalance({ buyer: bA, target: bB, price: v.price, debt: v.loan }), s = o.sheet, own = v.price - v.loan;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${a} buys all of ${b} for ${usd(v.price)} in cash. It borrows ${usd(v.loan)} of that and takes the rest out of its own cash. ${B}’s assets are worth what the books say, and its debt stays. Here are both companies just before the deal. What does the balance sheet look like right after it?`,
        show: [{ type: 'table', unit: 'usdm', decimals: 0, head: ['$ in millions', A, B], rows: [['Cash', bA.cash, bB.cash], ['Other assets', bA.ppe, bB.ppe], ['Debt', bA.debt, bB.debt], ['Equity', bA.equity, bB.equity]] }],
        head: ['$ in millions', 'Added up', 'After the deal'],
        rows: [
          { label: 'Cash', cells: [bA.cash + bB.cash, ask(s.cash, 'usdm', { decimals: 0, traps: [trap(bA.cash + bB.cash - v.price, `It borrowed ${usd(v.loan)}, so only the rest comes out of cash.`), trap(bA.cash + bB.cash, `The part that was not borrowed, ${usd(own)}, comes out of cash.`)] })] },
          { label: 'Other assets', cells: [bA.ppe + bB.ppe, bA.ppe + bB.ppe] },
          { label: 'Goodwill', cells: [0, ask(s.goodwill, 'usdm', { decimals: 0, traps: [trap(v.price, `Part of the price paid for ${B}’s net assets. Take off its equity.`), trap(v.price - v.otherB, `${B} has cash and debt too. Use its equity.`)] })] },
          { label: 'Total assets', total: true, cells: [bA.assets + bB.assets, ask(s.assets, 'usdm', { decimals: 0 })] },
          { label: 'Debt', cells: [bA.debt + bB.debt, ask(s.debt, 'usdm', { decimals: 0, traps: [trap(bA.debt + bB.debt, 'The new loan is missing.'), trap(bA.debt + v.loan, `${B}’s debt stays, so it comes along.`)] })] },
          { label: 'Equity', cells: [bA.equity + bB.equity, ask(s.equity, 'usdm', { decimals: 0, traps: [trap(bA.equity + bB.equity, `${B}’s old owners were paid, so their equity is gone.`)] })] },
        ],
        hints: [`Go line by line. What did the deal use up, what did it bring in, and who still owns something?`, `Cash pays ${usd(own)}. ${B}’s equity of ${usd(bB.equity)} goes, because its owners were bought out.`],
        solution: solution(`Goodwill of ${usd(s.goodwill)}, debt of ${usd(s.debt)}, and equity of ${usd(s.equity)}, which is ${A}’s own.`, [
          step('Cash pays what was not borrowed.', `${usd(bA.cash)} + ${usd(bB.cash)} - (${usd(v.price)} - ${usd(v.loan)}) = ${usd(s.cash)}`), step(`Goodwill is the price less ${B}’s equity.`, `${usd(v.price)} - ${usd(bB.equity)} = ${usd(s.goodwill)}`),
          step('Assets in all.', `${usd(s.cash)} + ${usd(s.ppe)} + ${usd(s.goodwill)} = ${usd(s.assets)}`), step('Both debts and the new loan.', `${usd(bA.debt)} + ${usd(bB.debt)} + ${usd(v.loan)} = ${usd(s.debt)}`), step(`Only ${A}’s owners are left. The two sides match.`, `${usd(s.debt)} + ${usd(s.equity)} = ${usd(s.assets)}`),
        ], 'Add the two together, take out how it was paid for, wipe out the target’s equity, and let goodwill make up the difference.', `I add the two sheets. Cash goes down by the ${usd(own)} that was not borrowed, and debt goes up by the ${usd(v.loan)} that was. ${B}’s equity of ${usd(bB.equity)} is gone, because its owners were paid, and goodwill is the price less that equity, ${usd(s.goodwill)}. Then both sides come to ${usd(s.assets)}.`),
        seconds: 170,
      };
    }
    const v = draw(rng, (r) => ({ cashA: r.step(200, 800, 50), otherA: r.step(1000, 3000, 100), debtA: r.step(100, 1000, 100), cashB: r.step(20, 100, 20), otherB: r.step(300, 1000, 50), debtB: r.step(50, 400, 50), old: r.step(20, 100, 20), list: r.step(80, 400, 40), price: r.step(500, 1500, 50), stock: r.step(200, 800, 50), loan: r.step(100, 800, 50), advice: r.step(5, 20, 5) }),
      (v) => { const eqB = v.cashB + v.otherB + v.old - v.debtB, eqA = v.cashA + v.otherA - v.debtA, need = v.price + v.debtB + v.advice - v.stock - v.loan, good = v.price - (eqB - v.old + v.list * KEEP); return good >= 60 && good <= 1.2 * eqB && v.stock < v.price * 0.8 && need >= 50 && v.cashA + v.cashB - need >= 40 && eqA >= 0.4 * (v.cashA + v.otherA) && eqB >= 150; });
    const bA = totalBs({ cash: v.cashA, ppe: v.otherA, debt: v.debtA, commonStock: v.cashA + v.otherA - v.debtA }), bB = totalBs({ cash: v.cashB, ppe: v.otherB, goodwill: v.old, debt: v.debtB, commonStock: v.cashB + v.otherB + v.old - v.debtB });
    const o = openingBalance({ buyer: bA, target: bB, price: v.price, debt: v.loan, stock: v.stock, refinance: true, fees: { deal: v.advice }, writeUps: { intangibles: v.list }, taxRate: TAX }), s = o.sheet, paid = v.price + v.debtB + v.advice - v.stock - v.loan, dtl = o.purchase.deferredTax;
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${a} buys all the shares of ${b} for ${usd(v.price)}. It gives the sellers new shares worth ${usd(v.stock)} and pays the rest in cash. It also pays back ${B}’s debt and ${usd(v.advice)} for advice. A new loan of ${usd(v.loan)} covers a part, and the rest comes out of cash. A customer list worth ${usd(v.list)} was on nobody’s books, and the tax rate is 25%. What does the balance sheet look like right after the deal?`,
      show: [{ type: 'table', unit: 'usdm', decimals: 0, head: ['$ in millions', A, B], rows: [['Cash', bA.cash, bB.cash], ['Other assets', bA.ppe, bB.ppe], ['Goodwill', 0, bB.goodwill], ['Debt', bA.debt, bB.debt], ['Equity', bA.equity, bB.equity]] }],
      head: ['$ in millions', 'Added up', 'After the deal'],
      rows: [
        { label: 'Cash', cells: [bA.cash + bB.cash, ask(s.cash, 'usdm', { decimals: 0, traps: [trap(bA.cash + bB.cash - (v.price - v.stock - v.loan), `${B}’s old debt and the advice were paid in cash too.`), trap(bA.cash + bB.cash - (paid - v.advice), `You left out the ${usd(v.advice)} for advice.`), trap(bA.cash + bB.cash - (paid - v.debtB), `You left out ${B}’s debt, which is paid back.`)] })] },
        { label: 'Other assets', cells: [bA.ppe + bB.ppe, bA.ppe + bB.ppe] }, { label: 'Customer list', cells: [0, v.list] },
        { label: 'Goodwill', cells: [bB.goodwill, ask(s.goodwill, 'usdm', { decimals: 0, traps: [trap(s.goodwill + v.old, 'That still has the old goodwill in it. It goes, and the new amount takes its place.'), trap(s.goodwill - v.old, `Take ${B}’s old goodwill out of its equity first.`), trap(s.goodwill - dtl, 'You left out the deferred tax on the customer list. It adds to goodwill.')] })] },
        { label: 'Total assets', total: true, cells: [bA.assets + bB.assets, ask(s.assets, 'usdm', { decimals: 0 })] },
        { label: 'Debt', cells: [bA.debt + bB.debt, ask(s.debt, 'usdm', { decimals: 0, traps: [trap(bA.debt + bB.debt + v.loan, `${B}’s old debt was paid back.`)] })] },
        { label: 'Deferred tax liability', cells: [0, ask(s.dtl, 'usdm', { decimals: 0 })] },
        { label: 'Equity', cells: [bA.equity + bB.equity, ask(s.equity, 'usdm', { decimals: 0, within: { abs: 0.5 }, traps: [trap(bA.equity + v.stock, `The ${usd(v.advice)} for advice is a cost right away, so it comes off equity.`), trap(bA.equity - v.advice, `The new shares are missing. They add ${usd(v.stock)}.`), trap(bA.equity + bB.equity + v.stock - v.advice, `${B}’s old equity is gone.`)] })] },
      ],
      hints: ['Add up what has to be paid in cash: the price without the new shares, the old debt, the advice. Then take off the loan.', `Deferred tax is 25% of the list, ${usd(dtl)}. ${B} brings ${usd(bB.equity - v.old)} without its old goodwill.`],
      solution: solution(`Goodwill of ${usd(s.goodwill)}, and ${usd(s.assets)} on both sides.`, [
        step('What cash has to cover.', `${usd(v.price)} - ${usd(v.stock)} + ${usd(v.debtB)} + ${usd(v.advice)} - ${usd(v.loan)} = ${usd(paid)}`), step('Cash that is left.', `${usd(bA.cash + bB.cash)} - ${usd(paid)} = ${usd(s.cash)}`), step('Deferred tax on the customer list.', `${usd(v.list)} * 25% = ${usd(dtl)}`),
        step(`What ${A} gets, without the old goodwill.`, `${usd(bB.equity)} - ${usd(v.old)} + ${usd(v.list)} - ${usd(dtl)} = ${usd(o.purchase.netAssets)}`), step('Goodwill.', `${usd(v.price)} - ${usd(o.purchase.netAssets)} = ${usd(s.goodwill)}`), step(`Debt: ${A}’s own and the new loan.`, `${usd(bA.debt)} + ${usd(v.loan)} = ${usd(s.debt)}`),
        step(`Equity: ${A}’s own and the new shares, less the advice.`, `${usd(bA.equity)} + ${usd(v.stock)} - ${usd(v.advice)} = ${usd(s.equity)}`), step('Both sides match.', `${usd(s.debt)} + ${usd(dtl)} + ${usd(s.equity)} = ${usd(s.assets)}`),
      ], 'Add the two together, take out how it was paid for, wipe out the target’s equity and old goodwill, and add the write-ups, their deferred tax and the new goodwill.', `Cash pays ${usd(paid)}: the price without the new shares, the old debt and the advice, less the loan. ${B}’s equity goes and the new shares come in. The advice comes off equity, because it is an expense that day. With the customer list and its deferred tax on the page, goodwill is ${usd(s.goodwill)}, and both sides come to ${usd(s.assets)}.`),
      seconds: 260,
    };
  }),
];
