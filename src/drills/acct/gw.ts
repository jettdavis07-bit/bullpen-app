/** Goodwill: where it comes from, when it is written down, and what that changes. The three-statement walks are in `events.ts`. */
import { runPurchase } from '~/finance/ppa';
import { $, companyName, companyNames, drill, fact, facts, fmt, many, n, pct, spare, solution, step, trap, x as times, type Drill } from '~/drills/kit';
import { a, ask, blank, cardSteps, deal, draw, whole, type Card } from './_kit';

const ps = (v: number): string => fmt(v, 'ps');
const TAX = 0.25;

/** What a buyer gets for its money, and where each part goes in its books. */
const PIECES: Card[] = [
  ['A list of customers who order every month', 'own', 'A list like this can be sold by itself, so it gets a value and a life.'],
  ['A patent with eight years left', 'own', 'It is a legal right, so it can be named and valued.'],
  ['A brand name that people ask for', 'own', 'A trademark is a legal right. If it has no end date, it is tested every year and not amortized.'],
  ['Orders that customers have signed and are waiting for', 'own', 'Signed orders are contracts. This is called a backlog.'],
  ['Software the target wrote and sells', 'own', 'It can be sold or licensed by itself.'],
  ['A government license to broadcast', 'own', 'A license is a legal right.'],
  ['A warehouse worth more than the books say', 'own', 'It goes under PP&E at what it is worth today.'],
  ['A skilled team that stays after the deal', 'goodwill', 'A company does not own its people. When one company buys another, US rules do not let it list a trained team as an asset by itself.'],
  ['Savings the buyer expects from closing one head office', 'goodwill', 'The buyer paid for them, but the target never owned them.'],
  ['Customers it hopes to win next year', 'goodwill', 'There is no contract and no name yet, so there is nothing to list.'],
  ['Shoppers who walk in off the street', 'goodwill', 'Nobody knows who they are, so there is no list to put a value on.'],
  ['The extra it took to beat another bidder', 'goodwill', 'The money bought nothing that can be named.'],
  ['A name for being quick and friendly', 'goodwill', 'No contract and no legal right stands behind it.'],
  ['The fee for the buyer’s bankers', 'cost', 'Deal costs are charged when they come up. They do not add to goodwill.'],
  ['The buyer’s lawyers and accountants', 'cost', 'They work on the deal, and the target is worth no more because of it.'],
  ['Severance for people the buyer plans to let go', 'cost', 'The buyer decided that, so it is the buyer’s cost after the deal.'],
  ['A bonus the founder gets only by staying two more years', 'cost', 'It is pay for work that is still to be done.'],
  ['Moving both companies onto one computer system', 'cost', 'The buyer chose to do that, and it comes after the deal.'],
];

/** What a write-down of goodwill does, when the charge is not deductible. */
const AFTER: Card[] = [
  ['Net income this year', 'down', 'The whole charge comes off, and no tax is saved.'],
  ['Total assets', 'down', 'Goodwill is an asset, and there is less of it.'],
  ['Retained earnings', 'down', 'They fall with net income.'],
  ['Shareholders’ equity', 'down', 'The loss belongs to the shareholders.'],
  ['Earnings per share this year', 'down', 'Net income is lower and the share count is the same.'],
  ['EBITDA', 'same', 'Bankers leave write-downs out of EBITDA. A public company that does so has to call it adjusted EBITDA.'],
  ['Cash', 'same', 'The money was spent when the deal was done.'],
  ['Debt', 'same', 'What it owes its lenders does not change.'],
  ['The tax bill', 'same', 'It bought shares, so the tax return never deducts this goodwill.'],
  ['Cash from operations', 'same', 'The charge is in net income and is added straight back.'],
  ['Net income next year', 'same', 'Goodwill was not being amortized, so no yearly cost goes away.'],
  ['Debt divided by EBITDA', 'same', 'Neither of the two moves.'],
  ['Tangible book value', 'same', 'It leaves goodwill out from the start.'],
  ['Enterprise value over EBITDA, at the same share price', 'same', 'Goodwill is in neither number.'],
  ['Book value per share', 'down', 'Equity is lower and the share count is the same.'],
  ['Debt as a share of capital, at book values', 'up', 'The debt is the same and equity is smaller.'],
  ['Return on assets next year', 'up', 'The same profit is measured against fewer assets.'],
  ['Return on equity next year', 'up', 'The same profit is measured against less equity.'],
  ['Price to book, at the same share price', 'up', 'The price is the same and the book value is lower.'],
];
const AFTER_EASY = 10;

export const drills: Drill[] = [
  drill('acct.gw/left-over', 'What is left over', [1, 2, 3], (rng, level) => {
    const [buyer, target] = companyNames(rng, 2);
    if (level === 1) {
      const v = draw(rng, (r) => ({ receivables: r.step(10, 60, 5), inventory: r.step(10, 60, 5), ppe: r.step(30, 160, 5), payables: r.step(5, 40, 5), debt: r.pick([0, 20, 30, 40, 50, 60, 80]), extra: r.step(20, 180, 5) }), (v) => v.receivables + v.inventory + v.ppe - v.payables - v.debt >= 40);
      const owns = v.receivables + v.inventory + v.ppe, owes = v.payables + v.debt, net = owns - owes, r = runPurchase({ price: net + v.extra, bookEquity: net }), price = r.paid;
      return {
        kind: 'number', prompt: `${buyer} buys all of ${target} for ${$(price)}. What ${target} owns is on its books at what it is worth. How much goodwill does ${buyer} record?`,
        show: [facts([fact('Receivables', v.receivables, 'usdm', 0), fact('Inventory', v.inventory, 'usdm', 0), fact('PP&E', v.ppe, 'usdm', 0), fact('Accounts payable', v.payables, 'usdm', 0), v.debt > 0 && fact('Debt that stays with the company', v.debt, 'usdm', 0)], target)],
        fields: [blank('gw', 'Goodwill', r.goodwill, 'usdm', { decimals: 0, traps: [
          trap(price - owns, 'You took off what it owns and forgot what it owes. The buyer takes on those bills too, so it got less for its money.'),
          trap(price, 'That is the whole price. The buyer got real things for part of it.'), trap(net, 'That is what the buyer got. Goodwill is what it paid above that.'), trap(price - owns - owes, 'What the target owes makes it worth less, so it raises goodwill.'),
        ] })],
        hints: ['What did the buyer get that you can name? Count what comes with it on both sides.', `It got ${$(owns)} of assets and took on ${$(owes)} of bills${v.debt ? ' and debt' : ''}.`],
        solution: solution(`${$(r.goodwill)} of goodwill.`, [step('What the target owns, less what it owes.', `${$(owns)} - ${$(owes)} = ${$(net)}`), step('The rest of the price is goodwill.', `${$(price)} - ${$(net)} = ${$(r.goodwill)}`)], 'Goodwill is the price less what you can name: assets at what they are worth, less debts.', `The buyer paid ${$(price)} for things worth ${$(net)} after debts. The other ${$(r.goodwill)} has no name, so it goes on the balance sheet as goodwill.`),
        seconds: 50,
      };
    }
    const stock = level === 3, v = draw(rng, (r) => ({ book: r.step(80, 300, 10), old: r.step(10, 70, 10), ppe: r.step(12, 60, stock ? 4 : 6), list: r.step(20, 100, stock ? 4 : 5), extra: r.step(60, 260, 10) }), (v) => v.book - v.old >= 50 && (!stock || whole((v.ppe + v.list) * TAX)));
    const plain = v.book - v.old + v.ppe + v.list, price = plain - (stock ? (v.ppe + v.list) * TAX : 0) + v.extra, r = runPurchase({ price, bookEquity: v.book, oldGoodwill: v.old, writeUps: { ppe: v.ppe, intangibles: v.list }, kind: stock ? 'stock' : 'asset', taxRate: TAX });
    return {
      kind: 'number',
      prompt: `${buyer} pays ${$(price)} for ${target}. ${stock ? `It buys the shares, so the tax return keeps the old values and write-ups cannot be deducted. The tax rate is ${pct(TAX)}.` : 'For tax it counts as a purchase of assets, so the tax return uses the same new values as the books and there is no deferred tax.'} What are the assets less the debts worth, and how much goodwill is there?`,
      show: [facts([fact('Equity on the target’s books', v.book, 'usdm', 0), fact('Goodwill in that, from an old deal', v.old, 'usdm', 0), fact('PP&E is worth more than the books say by', v.ppe, 'usdm', 0), fact('Customer list, on nobody’s books yet', v.list, 'usdm', 0)], target)],
      fields: [
        ...(stock ? [blank('dtl', 'Deferred tax liability from the write-ups', r.deferredTax, 'usdm', { decimals: 0, traps: [trap(v.ppe * TAX, 'The customer list counts too. The books will amortize it and the tax return never will.'), trap(v.ppe + v.list, 'Those are the write-ups. The debt to the tax office is 25% of them.')] })] : []),
        blank('net', 'Net assets at what they are worth', r.netAssets, 'usdm', { decimals: 0, traps: [stock && trap(plain, 'You left out the deferred tax. It is something the buyer takes on, so it comes off.'), trap(r.netAssets + v.old, 'Leave out the old goodwill. It is what the target once paid for another business above the things it could name, and nobody can sell it by itself.'), trap(v.book, 'That is what the books say. Bring everything to what it is worth today.')] }),
        blank('gw', 'Goodwill', r.goodwill, 'usdm', { decimals: 0, traps: [stock && trap(price - plain, 'You left out the deferred tax liability. It lowers net assets, so goodwill is higher.'), trap(price - r.netAssets - v.old, 'You left the old goodwill in. It goes first, and new goodwill takes its place.'), trap(price - v.book, 'You took the books as they were. Write assets up to what they are worth, and take the old goodwill out.')] }),
      ],
      hints: ['Start from the equity on the books. What in there is not worth anything by itself, and what is missing?', stock ? `Without the old goodwill it is ${$(v.book - v.old)}. Add the write-ups, then take off 25% of them.` : `Without the old goodwill it is ${$(v.book - v.old)}. Then add what the books miss.`],
      solution: solution(`Net assets of ${$(r.netAssets)}, so goodwill is ${$(r.goodwill)}.`, [
        step('Take the old goodwill out.', `${$(v.book)} - ${$(v.old)} = ${$(v.book - v.old)}`), step('Bring everything to what it is worth.', `${$(v.book - v.old)} + ${$(v.ppe)} + ${$(v.list)} = ${$(plain)}`),
        ...(stock ? [step('The books will charge the write-ups over the years, and the tax return never will. So more tax is coming than the books show, and that is a debt.', `(${$(v.ppe)} + ${$(v.list)}) * ${pct(TAX)} = ${$(r.deferredTax)}`), step('Take that debt off.', `${$(plain)} - ${$(r.deferredTax)} = ${$(r.netAssets)}`)] : []),
        step('What is left of the price is goodwill.', `${$(price)} - ${$(r.netAssets)} = ${$(r.goodwill)}`),
      ], stock ? 'In a stock deal, write-ups bring a deferred tax liability, and that makes goodwill bigger.' : 'Old goodwill out, write-ups in, and then compare with the price.', stock ? `I take the ${$(v.book)} of book equity, take out ${$(v.old)} of old goodwill, and add ${$(v.ppe + v.list)} of write-ups. Because it is a stock deal, those write-ups come with ${$(r.deferredTax)} of deferred tax. That leaves ${$(r.netAssets)} of net assets, and the rest of the price, ${$(r.goodwill)}, is goodwill.` : `I take the ${$(v.book)} of book equity, take out ${$(v.old)} of old goodwill, and add ${$(v.ppe + v.list)} of write-ups. That is ${$(r.netAssets)}. The rest of the price, ${$(r.goodwill)}, is goodwill.`),
      seconds: stock ? 120 : 90,
    };
  }, ['ma.ppa']),

  drill('acct.gw/own-line', 'Its own line, or goodwill?', [1, 2], (rng, level) => {
    const [buyer, target] = companyNames(rng, 2), cards = deal(rng, PIECES, level === 1 ? { own: 3, goodwill: 3 } : { own: 3, goodwill: 3, cost: 2 });
    return {
      kind: 'sort', prompt: `${buyer} buys ${target}. Its accountants go through ${level === 1 ? 'what it got for the price' : 'everything the deal costs and brings'}. Where does each thing go?`,
      bins: [{ id: 'own', label: 'Its own line' }, { id: 'goodwill', label: 'Inside goodwill' }, ...(level === 1 ? [] : [{ id: 'cost', label: 'An expense' }])], cards,
      hints: ['Could you sell it by itself, or is there a contract or a legal right behind it? Then it gets its own line.', ...(level === 1 ? [] : ['Ask who caused the cost. What the buyer spends on the deal, or decides to do after it, is the buyer’s expense.'])],
      solution: solution(`What can be sold alone, or rests on a contract or a legal right, gets its own line. The rest of the price is goodwill.${level === 1 ? '' : ' What the buyer spends on the deal is an expense.'}`, cardSteps(cards), `An asset needs a contract, a legal right, or a buyer of its own.${level === 1 ? ' Everything else ends up in goodwill.' : ' Deal costs are charged as they come up.'}`, 'I ask whether it could be sold separately or rests on a legal right. Customer lists, patents and brands pass, so they get their own line, and most are amortized. A good team and expected savings do not, so they stay in goodwill.'),
      seconds: level === 1 ? 45 : 65,
    };
  }, ['ma.ppa']),

  drill('acct.gw/test', 'Is it still worth that?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const units = draw(rng, (r) => [['North', 'below'], ['South', 'above'], ['Services', 'gone']].map(([unit, how]) => { const goodwill = r.step(30, 160, 10), carrying = goodwill + r.step(60, 260, 10), gap = how === 'above' ? -r.step(20, 90, 10) : how === 'below' ? r.step(10, goodwill - 10, 10) : goodwill + r.step(10, 40, 10); return { unit, goodwill, carrying, worth: carrying - gap, loss: Math.min(goodwill, Math.max(0, gap)) }; }), (u) => u.every((x) => x.worth >= 20)), mixed = rng.shuffle(units), total = mixed.reduce((s, u) => s + u.loss, 0), net = mixed.reduce((s, u) => s + u.carrying - u.worth, 0), low = units[0], high = units[1], gone = units[2];
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} tests its goodwill once a year, one business at a time. The amount on the books is what each business owns, goodwill included, less what it owes. How much goodwill does it write off?`,
        head: ['$ in millions', 'On the books', 'Goodwill in that', 'Worth today', 'Written off'],
        rows: [...mixed.map((u) => ({ label: u.unit, cells: [u.carrying, u.goodwill, u.worth, ask(u.loss, 'usdm', { decimals: 0, traps: [trap(u.carrying - u.worth, u === high ? 'This business is worth more than the books say. Goodwill is never written up, so nothing happens.' : 'The write-down stops when the goodwill is used up. The business has no more than that to lose.'), trap(u.goodwill, 'Only as much goes as the books are too high.'), spare(u.goodwill - u.loss, 'That is the goodwill that stays.')] })] })), { label: 'Total', total: true, cells: ['', '', '', ask(total, 'usdm', { decimals: 0, traps: [trap(net, 'You let one business make up for another. Each one is tested alone.'), trap(low.loss + gone.carrying - gone.worth, 'One write-down is larger than the goodwill that business has.')] })] }],
        hints: ['Compare what each business is worth with what the books say. Do not mix them.', 'A gain in one cannot hide a loss in another, and no business can lose more goodwill than it has.'],
        solution: solution(`${$(total)} in all.`, [step(`${low.unit} is worth less than the books say.`, `${$(low.carrying)} - ${$(low.worth)} = ${$(low.loss)}`), step(`${high.unit} is worth ${$(high.worth)}, more than the ${$(high.carrying)} on the books. Nothing is written off, and nothing is written up.`), step(`${gone.unit} is ${$(gone.carrying - gone.worth)} too high, and it only has ${$(gone.goodwill)} of goodwill. All of that goes.`), step('Add them up.', `${$(low.loss)} + ${$(gone.loss)} = ${$(total)}`)], 'Each business is tested alone. The write-down is the gap between the books and what it is worth, and it stops at the goodwill that business has.', `I test each business by itself. ${low.unit} is short by ${$(low.loss)}. ${gone.unit} is short by more than its goodwill, so it loses all ${$(gone.goodwill)}. ${high.unit} is worth more than its books, and that does not help the others. The total is ${$(total)}.`),
        seconds: 110,
      };
    }
    if (level === 3) {
      const v = draw(rng, (r) => ({ goodwill: r.step(60, 240, 10), list: r.step(40, 120, 10), rest: r.step(80, 260, 10), keep: r.pick([0.25, 0.4, 0.5, 0.6]), gap: r.step(20, 200, 10) }), (v) => whole(v.list * v.keep) && v.gap < v.goodwill && v.goodwill + v.rest > v.gap + v.list), carrying = v.goodwill + v.list + v.rest, listNow = v.list * v.keep, first = v.list - listNow, worth = carrying - first - v.gap;
      return {
        kind: 'number', prompt: `One business of ${name} is on the books at ${$(carrying)}, after what it owes. That includes ${$(v.goodwill)} of goodwill and a customer list at ${$(v.list)}. Its biggest customer leaves. The list has failed its own test and is worth ${$(listNow)} now, and the whole business is worth ${$(worth)}. Ignore tax. How much comes off the list, and how much off goodwill?`,
        fields: [
          blank('list', 'Written off the customer list', first, 'usdm', { decimals: 0, traps: [trap(listNow, 'That is what stays on the books.'), trap(v.list, 'The list is still worth something.')] }),
          blank('gw', 'Written off goodwill', v.gap, 'usdm', { decimals: 0, traps: [trap(carrying - worth, 'You counted part of the loss twice. The list goes first, and that has already brought the books down.'), trap(v.goodwill, 'Only as much goes as the books are still too high.'), spare(v.goodwill - v.gap, 'That is the goodwill that stays.')] }),
        ],
        hints: ['Other assets are tested before goodwill. What do the books say after the list is written down?', `After the list, the books say ${$(carrying - first)}.`],
        solution: solution(`${$(first)} off the list and ${$(v.gap)} off goodwill.`, [step('The list goes first, down to what it is worth.', `${$(v.list)} - ${$(listNow)} = ${$(first)}`), step('That brings the business down on the books.', `${$(carrying)} - ${$(first)} = ${$(carrying - first)}`), step('Goodwill takes the rest of the gap.', `${$(carrying - first)} - ${$(worth)} = ${$(v.gap)}`)], 'Goodwill is tested last, after every other asset has been brought down to what it is worth.', `The other assets go first. The list loses ${$(first)}, which takes the business to ${$(carrying - first)} on the books. It is worth ${$(worth)}, so goodwill takes the other ${$(v.gap)}. In all it is ${$(first + v.gap)}, the whole gap between the books and what the business is worth.`),
        seconds: 100,
      };
    }
    const safe = rng.chance(0.3), byMultiple = rng.chance(0.5), v = draw(rng, (r) => ({ goodwill: r.step(40, 200, 10), rest: r.step(60, 300, 10), ebitda: r.step(10, 40, 2), multiple: r.pick([6, 7, 7.5, 8, 9, 10, 11]) }), (v) => { const gap = v.goodwill + v.rest - v.ebitda * v.multiple; return whole(v.ebitda * v.multiple) && (safe ? gap <= -10 && gap >= -120 : gap >= 10 && gap < v.goodwill); }), carrying = v.goodwill + v.rest, worth = v.ebitda * v.multiple, loss = safe ? 0 : carrying - worth;
    return {
      kind: 'number', prompt: `${name} bought a business a few years ago. It is on the books at ${$(carrying)}, and ${$(v.goodwill)} of that is goodwill. It has no debt. ${byMultiple ? `Today it makes ${$(v.ebitda)} of EBITDA, and businesses like it sell for ${times(v.multiple)}.` : `Today a buyer would pay ${$(worth)} for it.`} How much goodwill is written off, and how much is left?`,
      fields: [
        blank('loss', 'Written off', loss, 'usdm', { decimals: 0, traps: safe ? [trap(carrying - worth, 'It is worth more than the books say, so there is nothing to write off.'), trap(worth - carrying, 'It is worth more than the books say. Goodwill is never written up, so nothing happens.')] : [trap(v.goodwill, 'Only as much goes as the books are too high.'), trap(worth - v.goodwill, 'Compare the whole business with the whole amount on the books.')] }),
        blank('left', 'Goodwill left', v.goodwill - loss, 'usdm', { decimals: 0, traps: [safe ? trap(v.goodwill + worth - carrying, 'Goodwill never goes back up, whatever the business is worth.') : trap(loss, 'That is what was written off.'), !safe && trap(v.goodwill, 'Take off what was written down.')] }),
      ],
      hints: ['Compare two numbers for the whole business: what the books say and what it is worth.', byMultiple ? `It is worth ${$(v.ebitda)} times ${n(v.multiple)}, which is ${$(worth)}.` : `The books say ${$(carrying)}.`],
      solution: solution(safe ? 'Nothing is written off.' : `${$(loss)} is written off, and ${$(v.goodwill - loss)} is left.`, [...(byMultiple ? [step('What it is worth today.', `${$(v.ebitda)} * ${times(v.multiple)} = ${$(worth)}`)] : []), safe ? step(`It is worth ${$(worth)}, and the books say ${$(carrying)}. The books are not too high, so goodwill stays at ${$(v.goodwill)}.`) : step('How much the books are too high.', `${$(carrying)} - ${$(worth)} = ${$(loss)}`), ...(safe ? [] : [step('That comes off goodwill.', `${$(v.goodwill)} - ${$(loss)} = ${$(v.goodwill - loss)}`)])], 'Goodwill is written down when a business is worth less than its books say. It is never written back up.', safe ? `The business is worth ${$(worth)}, more than the ${$(carrying)} on the books, so there is no write-down. There is no write-up either. US rules only let goodwill go down.` : `The books say ${$(carrying)} and the business is worth ${$(worth)}, so ${$(loss)} of goodwill goes. It is a charge on the income statement, and no cash moves.`),
      seconds: 60,
    };
  }),

  drill('acct.gw/after', 'After the write-down', [1, 2], (rng, level) => {
    const name = companyName(rng), amount = rng.step(40, 600, 20), cards = deal(rng, level === 1 ? AFTER.slice(0, AFTER_EASY) : AFTER, level === 1 ? { down: 3, same: 3 } : { up: 3, down: 2, same: 3 });
    return {
      kind: 'sort', prompt: `${name} writes off ${$(amount)} of goodwill from a deal in which it bought all of a competitor’s shares. The charge is not deductible. ${level === 1 ? 'What goes down, and what does not move?' : 'What goes up, what goes down, and what does not move?'}`,
      bins: [...(level === 1 ? [] : [{ id: 'up', label: 'Goes up' }]), { id: 'down', label: 'Goes down' }, { id: 'same', label: 'Does not move' }], cards,
      hints: ['Two things happen: a charge below EBITDA, and a smaller asset. No cash and no tax.', ...(level === 1 ? [] : ['For a ratio, ask which half moves. If only the bottom gets smaller, the ratio goes up.'])],
      solution: solution(`Net income, assets and equity go down. EBITDA, cash, debt and tax do not move.${level === 1 ? '' : ' Ratios measured against assets or equity go up.'}`, cardSteps(cards), 'A goodwill write-down is an admission about the past. It changes profit and equity, and it leaves cash and EBITDA alone.', `Net income is down the full ${$(amount)}, because the charge saves no tax. Goodwill and equity fall by the same amount. Cash, EBITDA and debt do not change. But it tells you that the company paid too much, that the business has got worse, or that the market now pays less for businesses like it, so I would ask which.`),
      seconds: level === 1 ? 45 : 75,
    };
  }, ['acct.link']),

  drill('acct.gw/clean', 'What did it really earn?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 3) {
      const v = draw(rng, (r) => ({ taxable: r.step(40, 400, 20), loss: r.step(20, 200, 10) }), (v) => whole(v.taxable * TAX)), charge = v.taxable + v.loss, tax = v.taxable * TAX;
      return {
        kind: 'number', prompt: `${name} shows a loss of ${$(v.loss)} before tax, and still has a tax bill of ${$(tax)}. The tax rate is ${pct(TAX)}. The only thing the tax return leaves out is a goodwill write-down. How big was the write-down, and what is net income?`,
        fields: [
          blank('charge', 'Goodwill write-down', charge, 'usdm', { decimals: 0, traps: [trap(v.taxable, `That is the income the tax return sees. The books start from a loss of ${$(v.loss)}, so the gap is bigger.`), trap(v.taxable - v.loss, 'The books show a loss. Going from below zero to above it, the two add up.'), trap(v.loss + tax, 'Turn the tax bill back into taxable income first.')] }),
          blank('ni', 'Net income', -v.loss - tax, 'usdm', { decimals: 0, traps: [trap(-v.loss, 'It still owes the tax, so that comes off too.'), trap(-v.loss + tax, 'The company pays tax here, so the loss gets bigger.'), trap(-v.loss * (1 - TAX), 'It saves no tax on this loss. It pays.')] }),
        ],
        hints: ['The tax office sees income. How much, if the bill is 25% of it?', `The tax return shows ${$(v.taxable)} of income. The books show ${$(-v.loss)}.`],
        solution: solution(`A write-down of ${$(charge)}, and net income of ${$(-v.loss - tax)}.`, [step('Work back from the tax bill to the income on the tax return.', `${$(tax)} / ${pct(TAX)} = ${$(v.taxable)}`), step(`The books show a loss of ${$(v.loss)} for the same year. The write-down is the whole gap.`, `${$(v.taxable)} + ${$(v.loss)} = ${$(charge)}`), step('Take the tax off the loss.', `-${$(v.loss)} - ${$(tax)} = ${$(-v.loss - tax)}`)], 'A company can lose money and still owe tax when the loss comes from a charge the tax return ignores.', `The tax bill says the business made ${$(v.taxable)} that the tax office counts. The books say it lost ${$(v.loss)}. The only difference is goodwill, so the write-down was ${$(charge)}. Before that charge, this was a profitable year.`),
        seconds: 90,
      };
    }
    const both = level === 2, v = draw(rng, (r) => ({ clean: r.step(40, 300, 10), charge: r.step(60, 400, 20), plant: both ? r.step(20, 120, 4) : 0, shares: r.pick([20, 25, 40, 50, 80, 100]), pe: r.pick([12, 14, 15, 16, 18, 20]) }), (v) => whole((v.clean / v.shares) * 20, v.plant * TAX) && v.clean / v.shares >= 0.8), after = v.plant * (1 - TAX), reported = v.clean - v.charge - after, eps = v.clean / v.shares, price = eps * v.pe;
    return {
      kind: 'number', prompt: `${name} reports net income of ${$(reported)}. That is after ${$(v.charge)} of goodwill written off, which cannot be deducted${both ? `, and ${a($(v.plant))} charge for closing a plant, which can be deducted now. The tax rate is ${pct(TAX)}` : ''}. It has ${v.shares}m shares at ${ps(price)} each. What did each share earn without ${both ? 'the two charges' : 'the write-down'}, and what is the P/E on that?`,
      fields: [
        blank('ni', `Net income without ${both ? 'them' : 'it'}`, v.clean, 'usdm', { decimals: 0, traps: [trap(reported + v.charge * (1 - TAX) + after, 'You took tax off the write-down. It was never deductible, so no tax was saved and all of it goes back.'), both && trap(reported + v.charge + v.plant, 'The plant charge saved tax. Only the part after tax goes back.'), trap(reported, 'That is still after the charge.')] }),
        blank('eps', 'Earnings per share', eps, 'ps', { traps: [trap(reported / v.shares, 'That is on the reported number.')] }),
        blank('pe', 'P/E', v.pe, 'x', { traps: [trap(price / (reported / v.shares), 'That is on the reported number, which says little here.')] }),
      ],
      hints: ['Add back what the charge really took off net income. Did it save any tax?', both ? `The write-down took off all ${$(v.charge)}. The plant charge took off ${$(after)} after tax.` : `No tax was saved, so all ${$(v.charge)} goes back.`],
      solution: solution(`${ps(eps)} a share, so the P/E is ${times(v.pe)}.`, [step('Goodwill from buying shares is not deductible. All of the charge goes back.', `${$(reported)} + ${$(v.charge)} = ${$(reported + v.charge)}`), ...(both ? [step('The plant charge saved tax, so less of it goes back.', `${$(v.plant)} * (1 - ${pct(TAX)}) = ${$(after)}`), step('Add that.', `${$(reported + v.charge)} + ${$(after)} = ${$(v.clean)}`)] : []), step('Per share.', `${$(v.clean)} / ${v.shares}m = ${ps(eps)}`), step('Price over earnings.', `${ps(price)} / ${ps(eps)} = ${times(v.pe)}`)], 'Add back what a charge did after tax. A charge that saved no tax goes back in full.', `Reported net income is ${$(reported)}, but ${$(v.charge)} of that is a write-down with no tax effect, so I add it all back${both ? `. The plant closing saved tax, so I add back ${$(after)} of it` : ''}. That gives ${$(v.clean)}, or ${ps(eps)} a share, and the stock trades at ${times(v.pe)} that.`),
      seconds: both ? 100 : 75,
    };
  }, ['acct.qoe']),

  drill('acct.gw/tax-life', 'Deducted, and still on the books', [2, 3], (rng, level) => {
    const name = companyName(rng), years = rng.int(2, 9), goodwill = rng.step(60, 600, level === 2 ? 30 : 60), rate = TAX, r = runPurchase({ price: goodwill + 50, bookEquity: 50, kind: 'asset', taxRate: rate }), yearly = goodwill / 15;
    if (level === 2) return {
      kind: 'number', prompt: `${name} buys the assets of a business, and ${$(goodwill)} of the price is goodwill. The books keep it as it is and test it every year. The tax return deducts it evenly over 15 years. The tax rate is ${pct(rate)}, and nothing is written down. How much tax does that save each year, and what is the deferred tax liability after ${years} years?`,
      fields: [
        blank('saved', 'Tax saved each year', r.years[0].saved, 'usdm', { traps: [trap(yearly, 'That is the deduction. The tax saved is 25% of it.'), trap((goodwill / 10) * rate, 'You spread it over ten years. The tax return takes 15.')] }),
        blank('dtl', `Deferred tax liability after ${years} years`, r.years[years - 1].deferredTax, 'usdm', { traps: [trap(r.years[0].saved, 'That is one year. It adds up every year.'), trap(yearly * years, 'That is all the deductions so far. The liability is the tax on them.'), trap(goodwill * rate - r.years[years - 1].deferredTax, 'That is what is still to be saved. The liability is what has been saved so far and not shown in the books.')] }),
      ],
      hints: ['What does the tax return deduct in one year?', `It deducts ${$(yearly)} a year, and the books show nothing.`],
      solution: solution(`${$(r.years[0].saved)} a year, and ${$(r.years[years - 1].deferredTax)} after ${years} years.`, [step('The deduction for one year.', `${$(goodwill)} / 15 = ${$(yearly)}`), step('The tax it saves.', `${$(yearly)} * ${pct(rate)} = ${$(r.years[0].saved)}`), step(`The books show none of this, so the gap grows for ${years} years.`, `${years} * ${$(r.years[0].saved)} = ${$(r.years[years - 1].deferredTax)}`)], 'Goodwill from buying assets saves tax for 15 years. The books do not amortize it, so a deferred tax liability builds up.', `The tax return deducts ${$(yearly)} a year, which saves ${$(r.years[0].saved)}. The books show no expense, so book tax is higher than the tax paid, and the difference builds up as a deferred tax liability. After ${years} years it is ${$(r.years[years - 1].deferredTax)}.`),
      seconds: 90,
    };
    const book = goodwill / 10, gap = book - yearly, asset = gap * rate * years;
    return {
      kind: 'number', prompt: `${name} is owned by a family, and it uses the simpler rules for private companies: goodwill is amortized in the books over 10 years. It bought the assets of a business with ${$(goodwill)} of goodwill, so the tax return deducts that over 15 years. The tax rate is ${pct(rate)}. By how much is net income lower each year because of the goodwill, and what does deferred tax look like after ${years} years?`,
      fields: [
        blank('ni', 'Change in net income each year', -book * (1 - rate), 'usdm', { traps: [trap(-book, 'That is before tax. The books count the tax saving as well.'), trap(-(book - yearly * rate), 'You only counted the tax saved now. The books also count the saving that comes later.'), trap(-yearly * (1 - rate), 'The books use 10 years. The 15 years are for the tax return.')] }),
        blank('dta', `Deferred tax asset after ${years} years`, asset, 'usdm', { traps: [trap(-asset, 'The books are ahead of the tax return here, so deductions are still to come. That is an asset.'), trap(gap * rate, 'That is one year. It adds up every year.'), trap(yearly * rate * years, 'That is the tax saved so far. Deferred tax is only about the gap between the books and the tax return.'), trap(gap * years, 'That is the gap in deductions. Take 25% of it.')] }),
      ],
      hints: ['Which one is faster, the books or the tax return?', `The books charge ${$(book)} a year, and the tax return deducts ${$(yearly)}.`],
      solution: solution(`Net income is ${$(book * (1 - rate))} lower each year, and there is a deferred tax asset of ${$(asset)}.`, [step('What the books charge.', `${$(goodwill)} / 10 = ${$(book)}`), step('After tax, counting the tax saving in full.', `${$(book)} * (1 - ${pct(rate)}) = ${$(book * (1 - rate))}`), step('What the tax return deducts.', `${$(goodwill)} / 15 = ${$(yearly)}`), step(`The books are ahead by the difference each year, for ${many(years, 'year')}.`, `(${$(book)} - ${$(yearly)}) * ${years} * ${pct(rate)} = ${$(asset)}`)], 'When the books charge a cost faster than the tax return, deductions are still to come. That is a deferred tax asset.', `A private company can choose to amortize goodwill over ten years, so the books charge ${$(book)} a year while the tax return deducts ${$(yearly)}. The books are ahead, so tax savings are still to come, and that is a deferred tax asset. For a public company it is the other way round: no charge in the books, so a deferred tax liability.`),
      seconds: 120,
    };
  }, ['acct.tax']),
];
