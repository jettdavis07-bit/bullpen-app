/** Linking the statements: two things at once, roll-forwards, a number found on another page, and links that are broken. */
import { list } from '~/core/fmt';
import { $, companyName, drill, fact, facts, n, options, solution, step, trap, type Block, type Drill, type Fact, type Rng, type Step } from '~/drills/kit';
import { walkSteps } from '~/drills/walks';
import type { Line } from '~/finance/accounts';
import { totalBs } from '~/finance/statements';
import type { BalanceSheet, Year } from '~/finance/types';
import { cr, dr, flowLines, walkOf, type Walk } from '~/finance/walk';
import { ask, blank, draw, low, maker, whole } from './_kit';
import { statement, tiedYear, type Happened } from './_year';

const T = 0.25;

// ------------------------------------------------------------------------------------------------ two things at once

interface Pair { id: string; level: 2 | 3; make: (r: Rng) => { ask: string; walk: Walk; still?: Record<Line, string> } }
export const PAIRS: Pair[] = [
  {
    id: 'unpaid-both-ways', level: 2, make: (r) => {
      const price = r.step(20, 100, 4), cost = price * r.pick([0.5, 0.75]), profit = price - cost;
      return {
        ask: `sells goods for ${$(price)} that customers have not paid for yet, and still owes its supplier the ${$(cost)} those goods cost`,
        walk: walkOf({ postings: [dr('receivables', price), cr('revenue', price), dr('cogs', cost), cr('payables', cost)], tax: T }, {
          why: { 'is.revenue': 'The goods were delivered, so the sale counts now.', 'is.cogs': 'The cost of the goods counts with the sale, whoever has been paid.', 'is.taxCurrent': `Profit is ${$(profit)}, and tax is due on it even though no customer has paid.` },
          say: `Revenue is up ${$(price)} and cost of goods sold is up ${$(cost)}, so net income is up ${$(profit * (1 - T))} after tax. No customer has paid and neither has the company, so receivables are up ${$(price)} and payables are up ${$(cost)}. The only cash that moves is the tax, so cash is down ${$(profit * T)}.`,
        }),
      };
    },
  },
  {
    id: 'prepaid-and-bonus', level: 2, make: (r) => {
      const ahead = r.step(20, 90, 5), bonus = r.step(5, 40, 1);
      return {
        ask: `is paid ${$(ahead)} for work it will do next year, and pays ${$(bonus)} of bonuses that its staff earned last year. Tax follows the books, so neither one changes it`,
        walk: walkOf({ postings: [dr('cash', ahead), cr('deferredRevenue', ahead), dr('accrued', bonus), cr('cash', bonus)] }, {
          why: { 'cf.deferredRevenue': `The ${$(ahead)} came in before the work, so there is cash and no revenue yet.`, 'cf.accrued': `The ${$(bonus)} was a cost last year. Paying it now uses cash and is no new cost.` },
          say: `Neither one touches this year’s income statement. The ${$(ahead)} is for next year’s work, so it is deferred revenue, a liability. The bonuses were an expense last year, so paying them only clears what was owed. Cash ${ahead === bonus ? 'ends where it started' : `is ${ahead > bonus ? 'up' : 'down'} ${$(Math.abs(ahead - bonus))}`}, deferred revenue is up ${$(ahead)}, and accrued expenses are down ${$(bonus)}.`,
        }), still: { 'is.revenue': 'The work has not been done, so there is no revenue yet.', 'is.sga': 'The bonuses were a cost last year, when they were earned.' },
      };
    },
  },
  {
    id: 'wages-and-collections', level: 2, make: (r) => {
      const wages = r.step(4, 40, 4), old = r.step(5, 60, 5);
      return {
        ask: `owes its staff ${$(wages)} for the last weeks of the year, to be paid in January, and collects ${$(old)} that customers owed from last year`,
        walk: walkOf({ postings: [dr('sga', wages), cr('accrued', wages), dr('cash', old), cr('receivables', old)], tax: T }, {
          why: { 'is.sga': `The staff did the work this year, so the ${$(wages)} counts this year.`, 'cf.receivables': `The ${$(old)} was revenue last year. This year it only comes in as cash.` },
          say: `The wages are this year’s cost even though they are paid in January, so net income is down ${$(wages * (1 - T))} after tax. The ${$(old)} from customers was last year’s revenue, so it does nothing for profit. Cash is up by the ${$(old)} collected and by the ${$(wages * T)} of tax saved, because the wages have not been paid.`,
        }), still: { 'is.revenue': 'The money is for last year’s sales, which counted last year.' },
      };
    },
  },
  {
    id: 'gain-and-repayment', level: 3, make: (r) => {
      const book = r.step(20, 80, 5), gain = r.step(4, 40, 4), price = book + gain;
      return {
        ask: `sells a warehouse for ${$(price)}, and the books carried it at ${$(book)}. It uses the whole ${$(price)} to pay down debt`,
        walk: walkOf({ postings: [dr('cash', price), cr('ppe', book, 'saleProceeds'), cr('otherIncome', gain, { off: 'gains', on: 'saleProceeds' }), dr('debt', price, 'debtRepaid'), cr('cash', price)], tax: T }, {
          why: { 'is.otherIncome': `It got ${$(price)} for something the books carried at ${$(book)}, so there is a gain of ${$(gain)}.`, 'cf.gains': `The ${$(gain)} is already in the ${$(price)} under investing, so it comes out here.` },
          say: `The gain is ${$(gain)}, so net income is up ${$(gain * (1 - T))} after tax. On the cash flow statement I take the gain back out, put the whole ${$(price)} under investing, and show ${$(price)} of debt repaid. The one thing left over is the ${$(gain * T)} of tax on the gain, so cash is down by that.`,
        }),
      };
    },
  },
  {
    id: 'stock-pay-and-buyback', level: 3, make: (r) => {
      const pay = r.step(8, 60, 4), back = r.pick([pay, pay, pay + r.step(4, 40, 4)]);
      return {
        ask: `pays its staff ${$(pay)} in stock, and spends ${$(back)} in cash on buying back its own shares${back === pay ? ' so that the share count stays flat' : ''}. The stock pay is deductible this year`,
        walk: walkOf({ postings: [dr('stockComp', pay), cr('commonStock', pay, 'stockComp'), dr('commonStock', back, 'buybacks'), cr('cash', back)], tax: T }, {
          why: { 'is.stockComp': 'Pay is pay. The staff earned it this year, so it is a cost this year.', 'cf.buybacks': `Buying the shares back takes ${$(back)} of cash, under financing.`, ...(back === pay ? {} : { 'bs.commonStock': `The stock pay adds ${$(pay)} and the buyback takes off ${$(back)}.` }) },
          say: `Stock pay takes net income down ${$(pay * (1 - T))} and is added back, because no cash was used. The buyback then spends ${$(back)}. So cash is down ${$(back - pay * T)}${back === pay ? ', exactly what it would have been if the staff had been paid in cash' : ''}. That is why I treat stock pay as a real cost: a company that wants a flat share count pays for it in the end.`,
        }), still: { 'bs.commonStock': `The stock pay adds ${$(pay)} and the buyback takes the same ${$(pay)} off, so nothing is left here.` },
      };
    },
  },
  {
    id: 'write-down-and-repayment', level: 3, make: (r) => {
      const down = r.step(8, 80, 4), paid = r.step(10, 60, 5);
      return {
        ask: `writes down old equipment by ${$(down)} and pays back ${$(paid)} of its loan. The write-down cannot be deducted on the tax return yet, so the tax on it is deferred`,
        walk: walkOf({ postings: [dr('writeDowns', down), cr('ppe', down, 'writeDowns'), dr('debt', paid, 'debtRepaid'), cr('cash', paid)], tax: { rate: T, taxable: 0, gap: 'dta' } }, {
          why: { 'is.writeDowns': 'The equipment is worth less than the books say, so the difference is a cost now.', 'is.taxDeferred': `The deduction comes later. The books count the ${$(down * T)} it will save now.`, 'bs.dta': `It will save ${$(down * T)} of tax when the deduction comes. Until then that is an asset.` },
          say: `The write-down takes net income down ${$(down * (1 - T))}. No cash was used, and the tax saving comes later, so cash from operations does not move. The loan repayment takes ${$(paid)} of cash, under financing. On the balance sheet PP&E is down ${$(down)}, a deferred tax asset of ${$(down * T)} appears, debt is down ${$(paid)}, and retained earnings are down ${$(down * (1 - T))}.`,
        }), still: { 'is.taxCurrent': 'The tax return does not allow the write-down yet, so this year’s tax bill does not change.' },
      };
    },
  },
  {
    id: 'shares-for-debt', level: 3, make: (r) => {
      const size = r.step(40, 200, 20), rate = r.pick([0.05, 0.08, 0.1]), saved = size * rate;
      return {
        ask: `sold ${$(size)} of new shares on the first day of the year and used the money to pay off debt that cost ${n(rate * 100)}%. Take it to the end of the year`,
        walk: walkOf({ postings: [dr('cash', size), cr('commonStock', size, 'stockIssued'), dr('debt', size, 'debtRepaid'), cr('cash', size), dr('cash', saved), cr('interestExpense', saved)], tax: T }, {
          why: { 'is.interestExpense': `It no longer pays ${n(rate * 100)}% on ${$(size)}, which saves ${$(saved)} a year.`, 'cf.debtRepaid': `The ${$(size)} from the new shares went straight to the lenders.` },
          say: `The ${$(size)} comes in from shareholders and goes out to lenders, so on day one cash does not change. Over the year the company saves ${$(saved)} of interest, or ${$(saved * (1 - T))} after tax, and that is what net income and cash go up by. Debt is down ${$(size)}, and equity is up by the new shares and the extra profit. The cost is that there are more shares.`,
        }),
      };
    },
  },
  {
    id: 'inventory-and-loan', level: 2, make: (r) => {
      const goods = r.step(20, 100, 10), loan = goods, sold = goods * r.pick([0.2, 0.4, 0.5]), price = sold * r.pick([1.5, 2]);
      return {
        ask: `borrows ${$(loan)} to buy ${$(goods)} of goods, and by the end of the year it has sold goods that cost ${$(sold)} for ${$(price)} in cash. Leave interest aside`,
        walk: walkOf({ postings: [dr('cash', loan), cr('debt', loan, 'debtIssued'), dr('inventory', goods), cr('cash', goods), dr('cash', price), cr('revenue', price), dr('cogs', sold), cr('inventory', sold)], tax: T }, {
          why: { 'is.revenue': `Customers bought goods for ${$(price)}, and the goods were handed over.`, 'is.cogs': `Only the goods that sold are a cost, and those cost ${$(sold)}.`, 'cf.inventory': `It bought ${$(goods)} of goods and ${$(sold)} of them have gone, so ${$(goods - sold)} of cash is still sitting in the warehouse.`, 'bs.inventory': `Goods that cost ${$(goods - sold)} are left.` },
          say: `Revenue is ${$(price)} and only the goods that sold are a cost, ${$(sold)}, so net income is up ${$((price - sold) * (1 - T))}. The other ${$(goods - sold)} sits in inventory, which holds cash from operations down. The loan brings in ${$(loan)} under financing. Cash ends up ${$(price - (price - sold) * T)}, and the company still owes the full ${$(loan)}.`,
        }),
      };
    },
  },
];

// ------------------------------------------------------------------------------------------------ a number from another page

interface Find { id: string; level: 2 | 3; make: (r: Rng) => { ask: string; label: string; shows: [title: string, items: Fact[]][]; answer: number; traps: ReturnType<typeof trap>[]; hints: [string, string]; steps: Step[]; rule: string; say: string } }
const F = (label: string, v: number): Fact => fact(label, v, 'usdm', 0);
export const FINDS: Find[] = [
  { id: 'capex', level: 2, make: (r) => {
    const open = r.step(150, 500, 10), dep = r.step(12, 50, 1), capex = r.step(15, 90, 1), close = open + capex - dep;
    return { ask: 'How much did it spend on new equipment?', label: 'Capital spending', answer: capex, shows: [['Income statement', [F('Depreciation', dep)]], ['Balance sheet', [F('PP&E last year', open), F('PP&E this year', close)]]],
      traps: [trap(close - open, 'That is the change in PP&E. Depreciation pulled it down in the same year, so it bought more than that.'), trap(close - open - dep, 'You took depreciation off again. PP&E is already after it, so put it back.'), trap(dep, 'That is depreciation. It would only match if PP&E had stayed the same.')],
      hints: ['Two things move PP&E in an ordinary year. What are they?', close === open ? `PP&E ended the year where it began, after ${$(dep)} of depreciation.` : `PP&E changed by ${$(close - open)} after ${$(dep)} of depreciation.`], steps: [step('Without any spending, PP&E would have fallen by depreciation.', `${$(open)} - ${$(dep)} = ${$(open - dep)}`), step(`It ended at ${$(close)}. The difference is what it bought.`, `${$(close)} - ${$(open - dep)} = ${$(capex)}`)],
      rule: 'Capital spending is the change in PP&E plus depreciation.', say: `PP&E went from ${n(open)} to ${n(close)} and lost ${n(dep)} to depreciation on the way, so it must have bought ${n(capex)}.` };
  } },
  { id: 'dividends', level: 2, make: (r) => {
    const open = r.step(100, 500, 5), net = r.step(25, 120, 1), paid = r.int(5, 24), close = open + net - paid;
    return { ask: 'How much did it pay out in dividends?', label: 'Dividends', answer: paid, shows: [['Income statement', [F('Net income', net)]], ['Balance sheet', [F('Retained earnings last year', open), F('Retained earnings this year', close)]]],
      traps: [trap(close - open, 'That is what it kept. The dividend is the rest of net income.'), trap(net, 'That is everything it earned. Retained earnings rose by less than that.')],
      hints: ['What moves retained earnings up, and what moves them down?', `They rose by ${$(close - open)}, and it earned ${$(net)}.`], steps: [step('See how much of the profit stayed.', `${$(close)} - ${$(open)} = ${$(close - open)}`), step('The rest of net income was paid out.', `${$(net)} - ${$(close - open)} = ${$(paid)}`)],
      rule: 'Dividends are net income less the change in retained earnings.', say: `It earned ${n(net)} and retained earnings only rose by ${n(close - open)}, so ${n(paid)} went to shareholders.` };
  } },
  { id: 'collected', level: 2, make: (r) => {
    const rev = r.step(200, 900, 10), open = r.step(30, 120, 1), move = r.pick([-1, 1, 1]) * r.int(4, 28), close = open + move;
    return { ask: 'How much cash did customers pay it this year?', label: 'Cash from customers', answer: rev - move, shows: [['Income statement', [F('Revenue', rev)]], ['Balance sheet', [F('Receivables last year', open), F('Receivables this year', close)]]],
      traps: [trap(rev, 'That is what it charged. Customers did not pay exactly that much this year.'), trap(rev + move, move > 0 ? 'You added the rise in receivables. Those bills have not been paid, so they come off.' : 'You took off the fall in receivables. Customers paid old bills on top of this year’s, so it goes on.'), trap(rev - close, 'You took off everything customers owe now. They also paid what they owed at the start of the year.')],
      hints: ['It started the year with some bills unpaid and ended with others.', `Customers owe ${$(Math.abs(move))} ${move > 0 ? 'more' : 'less'} than a year ago.`], steps: [step('See how much more, or less, customers owe.', `${$(close)} - ${$(open)} = ${$(move)}`), step(move > 0 ? 'That part of revenue has not come in.' : 'They paid that much on top of this year’s sales.', `${$(rev)} ${move > 0 ? '-' : '+'} ${$(Math.abs(move))} = ${$(rev - move)}`)],
      rule: 'Cash from customers is revenue less the rise in receivables.', say: `Revenue was ${n(rev)}, and receivables went from ${n(open)} to ${n(close)}, so customers paid ${n(rev - move)}.` };
  } },
  { id: 'repaid', level: 2, make: (r) => {
    const open = r.step(100, 400, 10), borrowed = r.step(20, 90, 5), repaid = r.step(25, 120, 5) + 1, close = open + borrowed - repaid;
    return { ask: 'How much debt did it pay back?', label: 'Debt repaid', answer: repaid, shows: [['Cash flow statement', [F('New debt issued', borrowed)]], ['Balance sheet', [F('Debt last year', open), F('Debt this year', close)]]],
      traps: [trap(Math.abs(close - open), 'That is the change in debt. It also borrowed in the same year, so the change is not what it paid back.'), trap(borrowed, 'That is what it borrowed.'), trap(Math.abs(close - open - borrowed * 2), 'You counted the new debt twice.')],
      hints: ['Debt goes up when it borrows and down when it repays. You know three of the four numbers.', `With the new debt it would have owed ${$(open + borrowed)}.`], steps: [step('With the new debt and no repayment, it would owe this much.', `${$(open)} + ${$(borrowed)} = ${$(open + borrowed)}`), step('It owes less than that. The difference was paid back.', `${$(open + borrowed)} - ${$(close)} = ${$(repaid)}`)],
      rule: 'Opening debt plus what it borrowed, less closing debt, is what it repaid.', say: `It started at ${n(open)}, borrowed ${n(borrowed)}, and ended at ${n(close)}, so it repaid ${n(repaid)}.` };
  } },
  { id: 'suppliers', level: 3, make: (r) => {
    const cogs = r.step(150, 600, 10), inv = r.step(40, 120, 1), dInv = r.pick([-1, 1, 1]) * r.int(4, 25), pay = r.step(30, 90, 1), dPay = r.pick([-1, 1, 1]) * r.int(3, 20), bought = cogs + dInv, answer = bought - dPay;
    return { ask: 'How much cash did it pay its suppliers? Everything it sells is bought from them.', label: 'Paid to suppliers', answer, shows: [['Income statement', [F('Cost of goods sold', cogs)]], ['Balance sheet', [F('Inventory last year', inv), F('Inventory this year', inv + dInv), F('Payables last year', pay), F('Payables this year', pay + dPay)]]],
      traps: [trap(bought, `That is what it bought. Payables ${dPay > 0 ? 'rose, so it has not paid for all of it' : 'fell, so it paid for more than that'}.`), trap(cogs, 'That is the cost of what it sold. It bought a different amount, and paid a different amount again.'), trap(cogs - dPay, 'You left out inventory. It bought more or less than it sold.'), trap(bought + dPay, 'The change in payables went the wrong way. When payables rise, it has paid less.'), trap(cogs - dInv - dPay, 'The change in inventory went the wrong way. When inventory rises, it bought more than it sold.')],
      hints: ['First, how much did it buy? It sold some, and the pile in the warehouse changed.', `It bought ${$(bought)}. Now, how much of that has it paid for?`], steps: [step('It bought what it sold, adjusted for the change in inventory.', `${$(cogs)} + (${$(inv + dInv)} - ${$(inv)}) = ${$(bought)}`), step('It paid what it bought, adjusted for the change in what it owes.', `${$(bought)} - (${$(pay + dPay)} - ${$(pay)}) = ${$(answer)}`)],
      rule: 'Cost of goods sold, plus the rise in inventory, less the rise in payables.', say: `It sold goods that cost ${n(cogs)}. Inventory ${dInv > 0 ? 'rose' : 'fell'} ${n(Math.abs(dInv))}, so it bought ${n(bought)}, and payables ${dPay > 0 ? 'rose' : 'fell'} ${n(Math.abs(dPay))}, so it paid ${n(answer)}.` };
  } },
  { id: 'taxes', level: 3, make: (r) => {
    const tax = r.int(20, 80), deferred = r.int(3, 12), open = r.int(5, 20), move = r.pick([-1, 1]) * r.int(2, 4), dtl = r.step(20, 60, 1), answer = tax - deferred - move;
    return { ask: 'How much tax did it pay in cash?', label: 'Tax paid', answer, shows: [['Income statement', [F('Tax expense', tax)]], ['Balance sheet', [F('Deferred tax liability last year', dtl), F('Deferred tax liability this year', dtl + deferred), F('Taxes payable last year', open), F('Taxes payable this year', open + move)]]],
      traps: [trap(tax, 'That is the expense in the books. Some of it was put off, and what it owed the tax office changed too.'), trap(tax - deferred, `That is this year’s bill. Taxes payable ${move > 0 ? 'rose, so part of it is still unpaid' : 'fell, so it paid some of last year’s bill as well'}.`), trap(tax - move, 'You left out the tax that was put off. It is in the deferred tax liability.'), trap(tax + deferred - move, 'You added the deferred tax. It is part of the expense that it does not pay this year, so it comes off.')],
      hints: ['Part of the expense was put off for years. Another part may be due and not yet paid.', `The deferred tax liability rose by ${$(deferred)}, so this year’s bill is ${$(tax - deferred)}.`], steps: [step('Take off the tax that was put off to later years.', `${$(tax)} - (${$(dtl + deferred)} - ${$(dtl)}) = ${$(tax - deferred)}`), step('Then adjust for what it owes on bills that are already due.', `${$(tax - deferred)} - (${$(open + move)} - ${$(open)}) = ${$(answer)}`)],
      rule: 'Tax paid is tax expense, less the rise in the deferred tax liability, less the rise in taxes payable.', say: `The expense is ${n(tax)}. ${n(deferred)} of it was deferred, and taxes payable ${move > 0 ? 'rose' : 'fell'} by ${n(Math.abs(move))}, so it paid ${n(answer)} in cash.` };
  } },
  { id: 'capex-with-sale', level: 3, make: (r) => {
    const open = r.step(200, 600, 10), dep = r.step(15, 60, 1), book = r.int(6, 40), gain = r.pick([-1, 1]) * r.int(2, 5), price = book + gain, capex = r.step(30, 110, 1), close = open + capex - dep - book;
    return { ask: 'It also sold some old machines this year. How much did it spend on new ones?', label: 'Capital spending', answer: capex, shows: [['Income statement', [F('Depreciation', dep), F(`${gain > 0 ? 'Gain' : 'Loss'} on the machines sold`, Math.abs(gain))]], ['Cash flow statement', [F('Received for the machines sold', price)]], ['Balance sheet', [F('PP&E last year', open), F('PP&E this year', close)]]],
      traps: [trap(close - open + dep, 'You left out the machines it sold. They came out of PP&E as well.'), trap(close - open + dep + price, `You used the ${$(price)} the buyer paid. PP&E went down by what the books carried them at, which is ${$(book)}.`), trap(close - open + book, 'You left out depreciation.'), trap(close - open + dep + price + gain, `The ${gain > 0 ? 'gain' : 'loss'} went the wrong way. The books carried the machines at ${$(book)}.`)],
      hints: [`What did the books carry the old machines at? The buyer paid ${$(price)}, and there was a ${gain > 0 ? 'gain' : 'loss'}.`, `They were carried at ${$(book)}. Three things moved PP&E this year.`], steps: [step(`The buyer paid ${$(price)}, which was ${$(Math.abs(gain))} ${gain > 0 ? 'more' : 'less'} than the books said.`, `${$(price)} ${gain > 0 ? '-' : '+'} ${$(Math.abs(gain))} = ${$(book)}`), step('Without any spending, PP&E would have fallen by depreciation and by those machines.', `${$(open)} - ${$(dep)} - ${$(book)} = ${$(open - dep - book)}`), step(`It ended at ${$(close)}, so it bought the difference.`, `${$(close)} - ${$(open - dep - book)} = ${$(capex)}`)],
      rule: 'Capital spending is the change in PP&E, plus depreciation, plus the book value of anything sold.', say: `The machines it sold were carried at ${n(book)}. PP&E went from ${n(open)} to ${n(close)} after losing ${n(dep)} to depreciation and ${n(book)} to the sale, so it bought ${n(capex)}.` };
  } },
  { id: 'subscriptions', level: 3, make: (r) => {
    const rev = r.step(120, 600, 10), def = r.step(40, 160, 1), dDef = r.int(6, 40), rec = r.step(20, 90, 1), dRec = r.pick([-1, 1, 1]) * r.int(3, 5), billed = rev + dDef, answer = billed - dRec;
    return { ask: 'It sells subscriptions and bills for a year at a time. How much cash did customers pay this year?', label: 'Cash from customers', answer, shows: [['Income statement', [F('Revenue', rev)]], ['Balance sheet', [F('Deferred revenue last year', def), F('Deferred revenue this year', def + dDef), F('Receivables last year', rec), F('Receivables this year', rec + dRec)]]],
      traps: [trap(billed, `That is what it billed. Receivables ${dRec > 0 ? 'rose, so not all of it has been paid' : 'fell, so customers paid some older bills too'}.`), trap(rev, 'That is only the part that was delivered this year.'), trap(rev - dDef - dRec, 'Deferred revenue went the wrong way. When it rises, customers have been billed for more than was delivered.'), trap(rev - dRec, 'You left out deferred revenue. It bills before it delivers.')],
      hints: ['First, how much did it bill? Deferred revenue holds what was billed and not yet delivered.', `It billed ${$(billed)}. How much of that is still unpaid?`], steps: [step('It billed what it delivered, plus the rise in deferred revenue.', `${$(rev)} + (${$(def + dDef)} - ${$(def)}) = ${$(billed)}`), step('It collected what it billed, adjusted for the change in receivables.', `${$(billed)} - (${$(rec + dRec)} - ${$(rec)}) = ${$(answer)}`)],
      rule: 'Revenue plus the rise in deferred revenue is what it billed. Take off the rise in receivables and you have cash.', say: `Revenue is ${n(rev)}, and deferred revenue rose ${n(dDef)}, so it billed ${n(billed)}. Receivables ${dRec > 0 ? 'rose' : 'fell'} ${n(Math.abs(dRec))}, so it collected ${n(answer)}.` };
  } },
];

// ------------------------------------------------------------------------------------------------ broken links

const PLACES: [left: string, right: string][] = [
  ['Net income', 'Retained earnings go up by it'], ['Depreciation', 'PP&E goes down by it'], ['Capital spending', 'PP&E goes up by it'], ['Dividends paid', 'Retained earnings go down by it'], ['The change in cash', 'It takes last year’s cash to this year’s'],
  ['Debt repaid', 'Debt goes down by it'], ['Stock-based pay', 'Paid-in capital goes up by it, and no cash moves'], ['Sales that customers have not paid for', 'Accounts receivable go up'], ['Cash from customers for next year’s service', 'Deferred revenue goes up'],
  ['Goods bought and not sold yet', 'Inventory goes up'], ['A gain on selling a building', 'Net income has it, and operating cash takes it back out'], ['Wages owed at the year end', 'Accrued expenses go up'], ['Tax put off to later years', 'The deferred tax liability goes up'],
];

/** Pieces of three statements: each check compares two pages. */
interface Link { id: string; name: string; bend: (p: Pieces, by: number) => Partial<Pieces>; wrong: (p: Pieces, q: Pieces) => string; right: (p: Pieces) => string }
interface Pieces { net: number; dep: number; cfNet: number; cfDep: number; capex: number; repaid: number; paid: number; change: number; cash0: number; cash1: number; ppe0: number; ppe1: number; debt0: number; debt1: number; re0: number; re1: number }
/** `p` is the page as printed. */
const LINKS: Link[] = [
  { id: 'net', name: 'Net income, from the income statement to the cash flow statement', bend: (p, by) => ({ cfNet: p.net + by }), wrong: (p) => `The income statement ends at ${$(p.net)}, and the cash flow statement starts from ${$(p.cfNet)}.`, right: (p) => `Both pages say ${$(p.net)}.` },
  { id: 'dep', name: 'Depreciation, from the income statement to the cash flow statement', bend: (p, by) => ({ cfDep: p.dep + by }), wrong: (p) => `The income statement charges ${$(p.dep)}, and the cash flow statement adds back ${$(p.cfDep)}.`, right: (p) => `Both pages say ${$(p.dep)}.` },
  { id: 'cash', name: 'The change in cash, from the cash flow statement to the balance sheet', bend: (p, by) => ({ cash1: p.cash1 + by }), wrong: (p) => `${$(p.cash0)} and a change of ${$(p.change)} make ${$(p.cash0 + p.change)}. The balance sheet says ${$(p.cash1)}.`, right: (p) => `Cash started at ${$(p.cash0)}, changed by ${$(p.change)}, and is ${$(p.cash1)}.` },
  { id: 'ppe', name: 'Capital spending and depreciation, into PP&E', bend: (p, by) => ({ ppe1: p.ppe1 + by }), wrong: (p) => `${$(p.ppe0)} plus ${$(p.capex)} of spending less ${$(p.dep)} of depreciation is ${$(p.ppe0 + p.capex - p.dep)}. The balance sheet says ${$(p.ppe1)}.`, right: (p) => `PP&E started at ${$(p.ppe0)}. Add ${$(p.capex)}, take off ${$(p.dep)}, and it is ${$(p.ppe1)}.` },
  { id: 'debt', name: 'The loan repayment, into debt', bend: (p, by) => ({ debt1: p.debt1 + by }), wrong: (p) => `${$(p.debt0)} less ${$(p.repaid)} repaid is ${$(p.debt0 - p.repaid)}. The balance sheet says ${$(p.debt1)}.`, right: (p) => `Debt started at ${$(p.debt0)}, less ${$(p.repaid)} repaid, and is ${$(p.debt1)}.` },
  { id: 'retained', name: 'Net income and dividends, into retained earnings', bend: (p, by) => ({ re1: p.re1 + by }), wrong: (p) => `${$(p.re0)} plus ${$(p.net)} less ${$(p.paid)} of dividends is ${$(p.re0 + p.net - p.paid)}. The balance sheet says ${$(p.re1)}.`, right: (p) => `Retained earnings started at ${$(p.re0)}. Add ${$(p.net)}, take off ${$(p.paid)}, and they are ${$(p.re1)}.` },
];

/** An amount put on the wrong line of the same side, or on two lines that cancel out, so the page still balances. */
interface Misplaced { id: string; says: string; move: (h: Happened) => Partial<Record<keyof BalanceSheet, number>>; lines: [keyof BalanceSheet, keyof BalanceSheet]; why: (h: Happened) => string }
const MISPLACED: Misplaced[] = [
  { id: 'dividend-stock', says: 'The dividend came out of common stock. It should come out of retained earnings', move: (h) => ({ retained: h.dividends, commonStock: -h.dividends }), lines: ['retained', 'commonStock'], why: (h) => `The ${$(h.dividends)} dividend was taken from the wrong part of equity.` },
  { id: 'capex-inventory', says: 'The new equipment went into inventory. It should go into PP&E', move: (h) => ({ ppe: -h.capex, inventory: h.capex }), lines: ['ppe', 'inventory'], why: (h) => `The ${$(h.capex)} of capital spending is sitting in inventory.` },
  { id: 'repaid-payables', says: 'The loan repayment came off payables. It should come off debt', move: (h) => ({ debt: h.repaid, payables: -h.repaid }), lines: ['debt', 'payables'], why: (h) => `The ${$(h.repaid)} paid to the bank was taken off what suppliers are owed.` },
  { id: 'receivables-inventory', says: 'The rise in receivables was added to inventory', move: (h) => ({ receivables: -h.receivables, inventory: h.receivables }), lines: ['receivables', 'inventory'], why: (h) => `Customers owe ${$(h.receivables)} more, and it was put on the inventory line.` },
  { id: 'profit-stock', says: 'Net income was added to common stock. It should go into retained earnings', move: () => ({}), lines: ['retained', 'commonStock'], why: () => 'The profit for the year was put in with the money shareholders paid in.' },
  { id: 'payables-debt', says: 'The rise in payables was added to debt', move: (h) => ({ payables: -h.payables, debt: h.payables }), lines: ['payables', 'debt'], why: (h) => `Suppliers are owed ${$(h.payables)} more, and it was put on the debt line.` },
  { id: 'depreciation-inventory', says: 'Depreciation came off inventory. It should come off PP&E', move: (h) => ({ ppe: h.depreciation, inventory: -h.depreciation }), lines: ['ppe', 'inventory'], why: (h) => `The ${$(h.depreciation)} of wear on the equipment was taken off the goods.` },
];
const moved = (m: Misplaced, h: Happened, y: Year): Partial<Record<keyof BalanceSheet, number>> => (m.id === 'profit-stock' ? { retained: -y.is.netIncome, commonStock: y.is.netIncome } : m.move(h));
const NAMES: Partial<Record<keyof BalanceSheet, string>> = { receivables: 'Receivables', inventory: 'Inventory', ppe: 'PP&E', payables: 'Payables', debt: 'Debt', commonStock: 'Common stock', retained: 'Retained earnings' };

export const drills: Drill[] = [
  drill('acct.link/match', 'Where does it show up next?', [1], (rng) => {
    const name = companyName(rng), taken = draw(rng, (r) => r.some(PLACES, 5), (ps) => ps.filter(([l]) => /earnings|Net income|Dividends/.test(l)).length <= 2);
    return {
      kind: 'match', prompt: rng.pick([`Each of these is on one page of the ${name} accounts and changes something on the balance sheet or the cash flow statement. What does it change?`, `You are checking that the statements of ${name} hang together. Match each item with the place it leads to.`, `Theo changed five numbers in the model of ${name}. For each one, what should move on another page?`]),
      pairs: taken.map(([left, right]) => ({ left, right })), extra: rng.some(PLACES.filter((p) => !taken.includes(p)).map(([, right]) => right), 1),
      hints: ['Think of the balance sheet line that the item adds to or takes from.', 'Net income and dividends both end up in retained earnings. Capital spending and depreciation both end up in PP&E.'],
      solution: solution('Every flow on the income statement or the cash flow statement moves a line on the balance sheet.', taken.map(([left, right]) => step(`**${left}.** ${right}.`)), 'The balance sheet at the end of the year is the one at the start plus the flows in between.', 'Net income leads the cash flow statement and goes into retained earnings. Depreciation takes PP&E down and capital spending takes it up. Working capital changes run through operating cash, and the change in cash takes last year’s balance to this year’s.'),
      seconds: 60,
    };
  }),

  drill('acct.link/two-things', 'Two things at once', [2, 3], (rng, level) => {
    const name = maker(rng), { ask: what, walk, still } = rng.pick(PAIRS.filter((p) => p.level === level)).make(rng), taxed = !!walk.moves['is.preTax'], [first, ...rest] = what.split('. ');
    return {
      kind: 'flow', prompt: `Two things happen at ${name}. It ${first}.${rest.length ? ` ${rest.join('. ')}.` : ''}${taxed ? ` The tax rate is 25%.` : ''} Take both through the three statements together.`,
      lines: flowLines(walk, { ask: 'movers', decoys: 2, rng, still }),
      hints: ['Do one at a time on scratch paper, then add the two up line by line.', 'Ask of each one: is it a cost or a sale this year? Did cash move? What does the company own or owe afterward?'],
      solution: solution(walk.summary, walkSteps(walk), 'Take each change through on its own and add them up. A line can move for one and move back for the other.', walk.say),
      seconds: level === 2 ? 130 : 160,
    };
  }),

  drill('acct.link/roll', 'Roll the balances forward', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), years = level === 1 ? 3 : 2;
    const v = draw(rng, (r) => {
      const ppe = [r.step(100, 400, 10)], debt = [r.step(120, 400, 10)], re = [r.step(60, 300, 10)], capex: number[] = [], dep: number[] = [], borrowed: number[] = [], repaid: number[] = [], net: number[] = [], paid: number[] = [];
      for (let i = 0; i < years; i++) {
        capex.push(r.step(15, 80, 1)); dep.push(level === 3 ? ppe[i] * 0.1 : r.step(10, 50, 1)); ppe.push(ppe[i] + capex[i] - dep[i]);
        borrowed.push(r.pick([0, r.step(10, 60, 5)])); repaid.push(r.step(10, 50, 5)); debt.push(debt[i] + borrowed[i] - repaid[i]);
        net.push(r.step(20, 90, 1)); paid.push(level === 3 ? net[i] * 0.4 : r.step(4, 18, 1)); re.push(re[i] + net[i] - paid[i]);
      }
      return { ppe, debt, re, capex, dep, borrowed, repaid, net, paid };
    }, (v) => whole(...v.dep, ...v.paid) && v.borrowed.some((b) => b > 0) && v.borrowed.some((b) => b === 0));
    const cell = (x: number, ...traps: (ReturnType<typeof trap> | false)[]) => ask(x, 'usdm', { decimals: 0, traps }), cols = Array.from({ length: years }, (_, i) => i);
    /** Start, plus, minus, end. Level 3 gives some of the ends and asks for what is in between. */
    const block = (title: string, at: number[], plus: [label: string, by: number[], said: string], minus: [label: string, by: number[], said: string], hide: 'ends' | 'plus' | 'minus', nudge: string) => [
      { label: title, cells: [], head: true as const },
      { label: 'At the start', cells: cols.map((i) => (i === 0 ? at[0] : cell(at[i], trap(at[0], 'That is where the first year started. Each year starts where the last one ended.')))) },
      { label: plus[0], cells: cols.map((i) => (hide === 'plus' ? cell(plus[1][i], trap(at[i + 1] - at[i], `That is the change over the year. ${nudge}`)) : plus[1][i])) },
      { label: minus[0], cells: cols.map((i) => (hide === 'minus' ? cell(-minus[1][i], trap(minus[1][i], 'The size is right. It takes the balance down, so it needs a minus.'), trap(at[i + 1] - at[i], `That is the change over the year. ${nudge}`)) : -minus[1][i])) },
      { label: 'At the end', cells: cols.map((i) => (hide === 'ends' ? cell(at[i + 1], trap(at[i] + plus[1][i] + minus[1][i], `You added ${minus[2]}. That takes the balance down.`), trap(at[i] - minus[1][i], `You left out ${plus[2]}.`)) : at[i + 1])), total: true },
    ];
    const line = (what: string, at: number[], plus: number[], minus: number[], solve: 'ends' | 'plus' | 'minus') => cols.map((i) => step(`${what}, year ${i + 1}.`, solve === 'ends' ? `${$(at[i])} + ${$(plus[i])} - ${$(minus[i])} = ${$(at[i + 1])}` : solve === 'plus' ? `${$(at[i + 1])} - ${$(at[i])} + ${$(minus[i])} = ${$(plus[i])}` : `${$(at[i])} + ${$(plus[i])} - ${$(at[i + 1])} = ${$(minus[i])}`));
    const back = level === 3, PP = block('PP&E', v.ppe, ['Capital spending', v.capex, 'capital spending'], ['Depreciation', v.dep, 'depreciation'], back ? 'plus' : 'ends', 'Depreciation pulled the balance down in the same year.'), D = block('Debt', v.debt, ['Borrowed', v.borrowed, 'the new borrowing'], ['Repaid', v.repaid, 'the repayment'], back ? 'minus' : 'ends', 'It borrowed in the same year.'), R = block('Retained earnings', v.re, ['Net income', v.net, 'net income'], ['Dividends', v.paid, 'the dividends'], back ? 'minus' : 'ends', 'Net income pushed the balance up in the same year.');
    const rows = level === 1 ? PP : [...PP, ...D, ...R], heads = cols.map((i) => `Year ${i + 1}`);
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, head: ['$ in millions', ...heads], rows,
      prompt: level === 1 ? `Roll PP&E forward for ${name} over three years. Each year starts where the last one ended.` : level === 2 ? `Roll three lines of the balance sheet of ${name} forward two years.` : `You have the balances of ${name} at both ends of each year. Work out what happened in between. Use a minus for anything that takes a balance down.`,
      hints: ['Start, plus what adds to it, less what takes from it, gives the end. The end is next year’s start.', back ? 'Three of the four numbers in each block are there. The fourth is whatever makes it add up.' : 'Do a whole year before you go on to the next one.'],
      solution: solution(level === 1 ? `PP&E ends at ${$(v.ppe[years])}.` : back ? `Capital spending was ${list(v.capex.map((c) => $(c)))}, debt repaid was ${list(v.repaid.map((c) => $(c)))}, and dividends were ${list(v.paid.map((c) => $(c)))}.` : `PP&E ends at ${$(v.ppe[years])}, debt at ${$(v.debt[years])} and retained earnings at ${$(v.re[years])}.`,
        [...line('PP&E', v.ppe, v.capex, v.dep, back ? 'plus' : 'ends'), ...(level === 1 ? [] : [...line('Debt', v.debt, v.borrowed, v.repaid, back ? 'minus' : 'ends'), ...line('Retained earnings', v.re, v.net, v.paid, back ? 'minus' : 'ends')])],
        'Start, plus additions, less reductions, gives the end. Know any three and you have the fourth.', back ? 'If I have both ends of a balance and one of the flows, I can always find the other. That is how you get capital spending, repayments or dividends when a company does not show them.' : 'PP&E goes up by capital spending and down by depreciation. Debt goes up by borrowing and down by repayment. Retained earnings go up by net income and down by dividends.'),
      seconds: [70, 130, 150][level - 1],
    };
  }),

  drill('acct.link/find-the-flow', 'Find it on another page', [2, 3], (rng, level) => {
    const f = rng.pick(FINDS.filter((x) => x.level === level)).make(rng), name = companyName(rng, /subscription/.test(f.ask) ? 'software' : /supplier|machines|equipment/.test(f.ask) ? rng.pick(['industrial', 'consumer']) : undefined);
    return {
      kind: 'number', prompt: `${rng.pick([`You have only these lines from the accounts of ${name}.`, `${name} sent parts of its statements and left out the one you need.`, `Two pages of the ${name} accounts are here, and the number you want is on neither.`])} ${f.ask}`,
      show: f.shows.map(([title, items]) => facts(items, title)),
      fields: [blank('answer', f.label, f.answer, 'usdm', { decimals: 0, traps: f.traps })],
      hints: f.hints, solution: solution(`${f.label}: ${$(f.answer)}.`, f.steps, f.rule, f.say),
      seconds: level === 2 ? 60 : 100,
    };
  }),

  drill('acct.link/broken', 'One link is broken', [2, 3], (rng, level) => {
    const name = maker(rng);
    if (level === 2) {
      const t = tiedYear(rng, { with: () => ({ receivables: 0, inventory: 0, payables: 0 }), ok: (y) => Math.abs(y.year.cf.change) >= 5 }), h = t.happened, y = t.year, b = t.before;
      const p: Pieces = { net: y.is.netIncome, dep: h.depreciation, cfNet: y.is.netIncome, cfDep: h.depreciation, capex: h.capex, repaid: h.repaid, paid: h.dividends, change: y.cf.change, cash0: b.cash, cash1: y.bs.cash, ppe0: b.ppe, ppe1: y.bs.ppe, debt0: b.debt, debt1: y.bs.debt, re0: b.retained, re1: y.bs.retained };
      const bad = rng.pick(LINKS);
      // The slips a person makes: pre-tax income in place of net income, a dividend or some depreciation left out, last year's number typed again.
      const by = ({ net: y.is.taxCurrent, dep: rng.pick([-1, 1]) * rng.int(3, 9), cash: rng.pick([-1, 1]) * rng.int(3, 12), ppe: rng.pick([h.depreciation, -h.capex]), debt: h.repaid, retained: h.dividends } as Record<string, number>)[bad.id];
      const q: Pieces = { ...p, ...bad.bend(p, by) }, rest = rng.some(LINKS.filter((l) => l !== bad), 4);
      const page = (title: string, rows: (string | number)[][], head: string[]): Block => ({ type: 'table', title, head, rows, decimals: 0 });
      return {
        kind: 'choice', prompt: rng.pick([`These lines come from the three statements of ${name}. There were no other changes this year. One link between the pages is broken. Which one?`, `Before you send the model of ${name}, you check that the pages agree. One of these links does not hold. Which?`, `Dana says one number at ${name} “does not follow from the other pages”. Find the link that is broken.`]),
        show: [
          page('Income statement', [['Net income', q.net], ['Depreciation', q.dep]], ['$ in millions', 'This year']), page('Cash flow statement', [['Net income', q.cfNet], ['Depreciation', q.cfDep], ['Capital spending', -q.capex], ['Debt repaid', -q.repaid], ['Dividends', -q.paid], ['Change in cash', q.change]], ['$ in millions', 'This year']),
          page('Balance sheet', [['Cash', q.cash0, q.cash1], ['PP&E', q.ppe0, q.ppe1], ['Debt', q.debt0, q.debt1], ['Retained earnings', q.re0, q.re1]], ['$ in millions', 'Last year', 'This year']),
        ],
        options: options(bad.name, bad.wrong(q, p), rest.map((l) => [l.name, l.right(q)])),
        hints: ['Take one balance sheet line at a time. Last year, plus and minus what the other pages say, should give this year.', 'Net income and depreciation should be the same number on both of the pages they are on.'],
        solution: solution(`${bad.name}. ${bad.wrong(q, p)}`, [step('Check every link the same way.', undefined, { type: 'table', head: ['The link', 'What the pages say'], rows: LINKS.map((l) => [l.name, l === bad ? `Broken. ${l.wrong(q, p)}` : l.right(q)]) })], 'Six links hold a model together: net income, depreciation, cash, PP&E, debt and retained earnings. Check all six.', `I roll each balance forward from last year with the flows on the other pages. Five of the links hold, and this one does not. ${bad.wrong(q, p)}`),
        seconds: 110,
      };
    }
    const t = tiedYear(rng, { with: (h, r) => ({ depreciation: r.int(14, 24), repaid: r.int(8, 20) }), ok: (y, h) => new Set([h.receivables, h.inventory, h.payables, h.depreciation, h.capex, h.dividends, h.repaid]).size === 7 && y.year.bs.inventory > h.depreciation + 10 && y.year.bs.payables > h.repaid + 6 && y.year.bs.commonStock > h.dividends + 10 }), h = t.happened, y = t.year, b = t.before, bad = rng.pick(MISPLACED), shift = moved(bad, h, y);
    const off = totalBs({ ...y.bs, ...Object.fromEntries(Object.entries(shift).map(([k, v]) => [k, (y.bs[k as keyof BalanceSheet] ?? 0) + v])) }), size = Math.abs(Object.values(shift)[0] ?? 0);
    const amountOf = (m: Misplaced) => Math.abs(Object.values(moved(m, h, y))[0] ?? 0), rest = rng.some(MISPLACED.filter((x) => x !== bad), 3), [one, two] = bad.lines;
    const check = (k: keyof BalanceSheet) => `${NAMES[k]} should be ${$(y.bs[k] ?? 0)}, and the page says ${$(off[k] ?? 0)}.`, fine = (m: Misplaced) => { const good = m.lines.find((k) => !bad.lines.includes(k)); return good ? `${NAMES[good]} went from ${$(b[good] ?? 0)} to ${$(off[good] ?? 0)}, which matches the other pages, so that line is right.` : `That would move ${low(NAMES[m.lines[0]]!)} and ${low(NAMES[m.lines[1]]!)} by ${$(amountOf(m))}. They are off by ${$(size)}.`; };
    return {
      kind: 'choice', prompt: rng.pick([`This balance sheet balances, and it is still wrong. One amount at ${name} went to the wrong line. Which?`, `The check row for ${name} says zero, so the model looks fine. Two lines are wrong by the same amount. What happened?`, `“It balances, so it’s right.” Not at ${name}: one amount was put on the wrong line. Find it.`]),
      show: [statement('cf', [['This year', y.cf]], 'Cash flow statement'), statement('bs', [['Last year', b], ['This year', off]], 'Balance sheet')],
      options: options(bad.says, `${check(one)} ${check(two)}`, rest.map((m) => [m.says, fine(m)])),
      hints: ['Take each line of the balance sheet. Does its change match what the cash flow statement says?', 'Two lines on the same side are off by the same amount, one too high and one too low.'],
      solution: solution(`${bad.says}. ${bad.why(h)}`, [step('Work out where each line should be, from last year and the cash flow statement.', undefined, { type: 'table', head: ['$ in millions', 'Should be', 'The page says'], rows: (['receivables', 'inventory', 'ppe', 'payables', 'debt', 'commonStock', 'retained'] as const).map((k) => [NAMES[k]!, y.bs[k] ?? 0, off[k] ?? 0]), decimals: 0 }), step(`Two lines are off, both by ${$(size)}: ${low(NAMES[one]!)} and ${low(NAMES[two]!)}. ${bad.why(h)}`)], 'A balance check only proves that the two sides match. It says nothing about whether each line is right.', `It balances because the mistake is on one side. ${check(one)} ${check(two)} ${bad.why(h)}`),
      seconds: 140,
    };
  }),
];
