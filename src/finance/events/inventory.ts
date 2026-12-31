/** Inventory: when goods become an expense, and what that does to cash. */
import { $, by, cr, dr, event, money, pct, rate, TAX, TAXED, type EventKind } from './kit';

const group = 'Inventory';

export const INVENTORY: EventKind[] = [
  event({
    id: 'inventory-cash', group, name: 'Buys inventory, then sells it', level: 1, skill: 'acct.inv',
    inputs: [money('cost', 'What the goods cost', 100, 20, 150, 10), money('price', 'What they sell for', 180, 160, 300, 10), TAX],
    stages: [
      {
        name: 'Buys the goods',
        ask: (v) => `A company buys ${$(v.cost)} of inventory with cash. Walk me through the three statements.`,
        entry: (v) => ({ postings: [dr('inventory', v.cost), cr('cash', v.cost)] }),
        why: (v) => ({ 'bs.inventory': `The goods are on hand, at the ${$(v.cost)} they cost.` }),
        say: (v) => `Nothing happens on the income statement, because the goods have not been sold. Inventory becomes an expense when it is sold. On the cash flow statement, the ${$(v.cost)} increase in inventory comes off cash from operations. On the balance sheet, cash is down ${$(v.cost)} and inventory is up ${$(v.cost)}. One asset was swapped for another, so total assets do not change.`,
        slips: (v) => [
          { line: 'is.cogs', value: v.cost, note: 'You expensed the goods on the day they were bought. They become cost of goods sold when a customer buys them.' },
          { line: 'cf.inventory', value: v.cost, note: 'More inventory means cash went out to buy it, so this line is a minus.' },
        ],
        still: () => ({ 'is.cogs': 'The goods are still on the shelf. They become an expense when they are sold.', 'cf.capex': 'Inventory is bought to be sold again, so it runs through operations. Capital spending is for things the company keeps and uses.' }),
      },
      {
        name: 'Sells them for cash',
        ask: (v) => `A company has inventory that it bought for ${$(v.cost)}. It sells all of it for ${$(v.price)} in cash. The tax rate is ${pct(v.tax)}. Walk me through the three statements.`,
        entry: (v) => ({ postings: [dr('cash', v.price), cr('revenue', v.price), dr('cogs', v.cost), cr('inventory', v.cost)], tax: v.tax }),
        why: (v) => ({
          'is.revenue': `Customers paid ${$(v.price)} for the goods.`,
          'is.cogs': `The goods that were sold had cost ${$(v.cost)}, and that becomes an expense now.`,
          'bs.inventory': `The goods that cost ${$(v.cost)} have been sold.`,
        }),
        say: (v, c) => `Revenue is up ${$(v.price)} and cost of goods sold is up ${$(v.cost)}, so pre-tax income is up ${$(c.pre)} and net income is ${by(c.ni)}. On the cash flow statement I add back the ${$(v.cost)} fall in inventory, because that cash was spent when the goods were bought. Cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, inventory is down ${$(v.cost)}, and retained earnings are ${by(c.ni)}, so it balances.`,
        slips: (v) => [
          { line: 'is.revenue', value: v.price - v.cost, note: `That is the profit before tax. Revenue is the whole price customers paid, ${$(v.price)}.` },
          { line: 'cf.inventory', value: -v.cost, note: `Inventory went down, and that is a plus on the cash flow statement: the ${$(v.cost)} is in net income as a cost, but it was paid for earlier.` },
        ],
        still: () => ({ 'bs.receivables': 'Customers paid in cash, so nobody owes anything.', 'bs.payables': 'The goods were paid for when they were bought.' }),
      },
    ],
  }),

  event({
    id: 'trading-cycle', group, name: 'From delivery to payment, one batch of goods', level: 2, skill: 'acct.wc',
    inputs: [money('cost', 'What the goods cost', 60, 20, 80, 10), money('price', 'What they sell for', 100, 90, 200, 10), TAX],
    stages: [
      {
        name: 'The goods arrive',
        ask: (v) => `A wholesaler receives ${$(v.cost)} of goods and has 30 days to pay the supplier. What moves on the day they arrive?`,
        entry: (v) => ({ postings: [dr('inventory', v.cost), cr('payables', v.cost)] }),
        why: (v) => ({
          'cf.inventory': `Inventory is up ${$(v.cost)}, which on its own would use cash.`,
          'cf.payables': `The supplier has not been paid the ${$(v.cost)}, so the cash is still here.`,
          'bs.inventory': `The goods are on hand, at their cost of ${$(v.cost)}.`,
          'bs.payables': `The wholesaler owes its supplier ${$(v.cost)}.`,
        }),
        say: (v) => `Nothing has been sold, so the income statement does not move. On the cash flow statement, inventory takes off ${$(v.cost)} and payables add ${$(v.cost)} back, so cash does not move either. On the balance sheet, inventory is up ${$(v.cost)} and accounts payable are up ${$(v.cost)}, so both sides grow by the same amount. For the next 30 days, it is as if the supplier had lent it the goods.`,
        slips: (v) => [{ line: 'bs.cash', value: -v.cost, note: 'The supplier has not been paid yet. Cash leaves in 30 days, and until then the bill sits in payables.' }],
        still: () => ({ 'is.cogs': 'The goods are still on the shelf. They become an expense when they are sold.', 'bs.debt': 'A supplier’s bill is part of running the business, so it goes in payables.' }),
      },
      {
        name: 'Pays the supplier',
        ask: (v) => `Thirty days later the wholesaler pays the ${$(v.cost)} it owes its supplier. The goods are still in the warehouse. What moves?`,
        entry: (v) => ({ postings: [dr('payables', v.cost), cr('cash', v.cost)] }),
        why: (v) => ({ 'bs.payables': `The ${$(v.cost)} bill is settled.` }),
        say: (v) => `The income statement still does not move, because the goods have not been sold. Paying a bill is only a payment. On the cash flow statement, payables fall by ${$(v.cost)}, so cash from operations is down ${$(v.cost)}. On the balance sheet, cash is down ${$(v.cost)} and accounts payable are down ${$(v.cost)}, so both sides shrink together. Inventory stays where it was.`,
        slips: (v) => [{ line: 'is.cogs', value: v.cost, note: 'Paying the supplier does not make it an expense. The goods are still in the warehouse, and they count when they are sold.' }],
        still: () => ({ 'is.cogs': 'The goods are still in the warehouse, so there is no expense yet.', 'bs.inventory': 'The goods came in 30 days ago. Paying for them does not change what is on the shelf.' }),
      },
      {
        name: 'Sells them on credit',
        ask: (v) => `The wholesaler sells goods that cost ${$(v.cost)} for ${$(v.price)} and gives the customer time to pay. The tax is due now at ${pct(v.tax)}. Walk me through it.`,
        entry: (v) => ({ postings: [dr('receivables', v.price), cr('revenue', v.price), dr('cogs', v.cost), cr('inventory', v.cost)], tax: v.tax }),
        why: (v) => ({
          'is.revenue': `The goods were delivered, so the ${$(v.price)} counts now, paid or unpaid.`,
          'is.cogs': `The goods that went out had cost ${$(v.cost)}.`,
          'bs.receivables': `The customer owes ${$(v.price)}.`,
          'bs.inventory': `The ${$(v.cost)} of goods has left the warehouse.`,
        }),
        say: (v, c) => `Revenue is up ${$(v.price)} and cost of goods sold is up ${$(v.cost)}, so pre-tax income is up ${$(c.pre)} and net income is ${by(c.ni)}. On the cash flow statement I take off the ${$(v.price)} the customer has not paid and add back the ${$(v.cost)} fall in inventory. Cash is ${by(c.cash)}${c.cash ? ', which is the tax' : ''}. On the balance sheet, receivables replace inventory at a higher number, and the difference after tax is in retained earnings.`,
        slips: (v) => [{ line: 'bs.receivables', value: v.price - v.cost, note: `That is the profit. The customer owes the whole price, ${$(v.price)}.` }],
        still: () => ({ 'bs.payables': 'The supplier was paid earlier, so this bill is already settled.', 'bs.deferredRevenue': 'The goods have been delivered, so nothing is owed to the customer.' }),
      },
      {
        name: 'The customer pays',
        ask: (v) => `The customer pays the wholesaler the ${$(v.price)} it owes. The goods cost ${$(v.cost)}, and the tax rate is ${pct(v.tax)}. What moves, and what does the whole cycle add up to?`,
        entry: (v) => ({ postings: [dr('cash', v.price), cr('receivables', v.price)] }),
        why: (v) => ({ 'bs.receivables': `The customer’s ${$(v.price)} has come in.` }),
        say: (v) => `The profit was counted at the sale, so the income statement does not move. Receivables are down ${$(v.price)} and cash is up ${$(v.price)}, so total assets stay the same. Over the whole cycle, the wholesaler paid ${$(v.cost)}${v.tax ? `, collected ${$(v.price)} and paid ${$((v.price - v.cost) * v.tax)} of tax` : ` and collected ${$(v.price)}`}, so it ends with ${$((v.price - v.cost) * (1 - v.tax))} more cash. That is exactly its net income. Profit and cash differ along the way and meet at the end.`,
        slips: (v) => [{ line: 'is.revenue', value: v.price, note: 'The sale was counted when the goods were delivered. This is only the payment.' }],
        still: () => ({ 'is.revenue': 'The sale was counted when the goods were delivered.' }),
      },
    ],
  }),

  event({
    id: 'seasonal-build', group, name: 'Borrows to stock up for the holidays', level: 2, skill: 'acct.debt',
    inputs: [money('cost', 'What the toys cost', 100, 50, 150, 50), money('price', 'What they sell for', 160, 160, 300, 20), rate('rate', 'Interest rate on the credit line', 0.08, 0.04, 0.12, 0.02), TAX],
    stages: [
      {
        name: 'Stocks up in September',
        ask: (v) => `In September a toy store draws ${$(v.cost)} on its credit line, called a revolver, and spends all of it on toys for the holidays. What moves?`,
        entry: (v) => ({ postings: [dr('inventory', v.cost), cr('revolver', v.cost, 'debtIssued')] }),
        why: (v) => ({
          'cf.debtIssued': `The bank lent ${$(v.cost)} on the credit line.`,
          'bs.inventory': `The toys are in the store room, at the ${$(v.cost)} they cost.`,
        }),
        say: (v) => `Nothing has been sold and no interest is due yet, so the income statement does not move. On the cash flow statement, buying the toys takes ${$(v.cost)} out of operations and drawing the revolver brings ${$(v.cost)} in under financing, so cash does not change. On the balance sheet, inventory is up ${$(v.cost)} on one side and the revolver is up ${$(v.cost)} on the other.`,
        slips: (v) => [
          { line: 'cf.cfo', value: 0, note: `The two do not cancel inside operations. Buying toys is operations, -${$(v.cost)}. Borrowing is financing, +${$(v.cost)}.` },
          { line: 'is.cogs', value: v.cost, note: 'The toys become an expense when they are sold.' },
        ],
        still: () => ({ 'is.cogs': 'The toys are in the store room. They become an expense when they are sold.', 'bs.debt': 'The credit line has its own row, the revolver. The long-term debt is untouched.', 'is.interestExpense': 'The money was only just borrowed. Interest builds up from here.' }),
      },
      {
        name: 'Sells out in December',
        ask: (v) => `In December the store sells all of the toys, which cost ${$(v.cost)}, for ${$(v.price)} in cash. It pays back the ${$(v.cost)} it had drawn on its revolver, plus three months of interest at ${pct(v.rate)} a year. The tax rate is ${pct(v.tax)}. Walk me through it.`,
        entry: (v) => ({
          postings: [dr('cash', v.price), cr('revenue', v.price), dr('cogs', v.cost), cr('inventory', v.cost), dr('interestExpense', (v.cost * v.rate) / 4), cr('cash', (v.cost * v.rate) / 4), dr('revolver', v.cost, 'debtRepaid'), cr('cash', v.cost)],
          tax: v.tax,
        }),
        why: (v) => ({
          'is.revenue': `Customers paid ${$(v.price)} for the toys.`,
          'is.cogs': `The toys that were sold had cost ${$(v.cost)}.`,
          'is.interestExpense': `Three months at ${pct(v.rate)} a year on ${$(v.cost)} is ${$((v.cost * v.rate) / 4)}.`,
          'cf.debtRepaid': `The store pays the ${$(v.cost)} back to the bank.`,
          'bs.inventory': `The ${$(v.cost)} of toys is gone.`,
        }),
        say: (v, c) => `Revenue is ${$(v.price)}, the toys cost ${$(v.cost)} and interest is ${$(c.of('is.interestExpense'))}, so pre-tax income is up ${$(c.pre)} and net income is ${by(c.ni)}. On the cash flow statement I add back the ${$(v.cost)} fall in inventory, and paying off the revolver takes the same ${$(v.cost)} out under financing. Cash is ${by(c.cash)}. On the balance sheet, inventory and the revolver are both down ${$(v.cost)}, and cash and retained earnings are both ${by(c.ni)}.`,
        slips: (v) => [
          { line: 'is.interestExpense', value: v.cost * v.rate, note: `That is a full year of interest. The money was out for three months, so it is ${$((v.cost * v.rate) / 4)}.` },
          { line: 'is.interestExpense', value: v.cost * (1 + v.rate / 4), note: 'Paying back what was borrowed is not an expense. Only the interest is.' },
        ],
        still: () => ({ 'bs.debt': 'The credit line has its own row, the revolver. The long-term debt is untouched.', 'bs.receivables': 'Shoppers paid in cash.' }),
      },
    ],
  }),

  event({
    id: 'factory-wages', group, name: 'Pays factory workers for goods not yet sold', level: 3, skill: 'acct.inv',
    inputs: [money('wages', 'Factory wages', 20, 10, 60, 10), money('value', 'What all the goods will sell for', 80, 70, 160, 10), rate('sold', 'Share sold', 0.5, 0.25, 0.75, 0.25), TAX],
    stages: [
      {
        name: 'Makes the goods',
        ask: (v) => `A furniture maker pays its factory workers ${$(v.wages)} in cash. Everything they made is still in the warehouse. What does the ${$(v.wages)} do to the three statements?`,
        entry: (v) => ({ postings: [dr('inventory', v.wages), cr('cash', v.wages)] }),
        why: (v) => ({
          'cf.inventory': `The ${$(v.wages)} of wages went into goods that have not been sold.`,
          'bs.inventory': `The cost of making the furniture, ${$(v.wages)} of wages, is part of what it is worth on the books.`,
        }),
        say: (v) => `Wages paid to make a product are part of what the product costs. They go into inventory and wait there until it is sold, so the income statement does not move. On the cash flow statement, the ${$(v.wages)} increase in inventory comes off cash from operations. On the balance sheet, cash is down ${$(v.wages)} and inventory is up ${$(v.wages)}. Wages at head office are different: those are an expense right away.`,
        slips: (v) => [
          { line: 'is.sga', value: v.wages, note: 'That is where office wages go. Wages in the factory are part of the cost of the goods, so they wait in inventory.' },
          { line: 'is.cogs', value: v.wages, note: 'They will get there, but only when the furniture is sold. For now they are in inventory.' },
        ],
        still: () => ({ 'is.sga': 'These workers made the product, so their pay is part of its cost. SG&A is for the office and the sales team.', 'is.cogs': 'Nothing has been sold, so the wages are still waiting in inventory.' }),
      },
      {
        name: 'Sells some of them',
        ask: (v) => `The furniture in the warehouse took ${$(v.wages)} of factory wages to make. Ignore materials. The company sells ${pct(v.sold)} of it for ${$(v.value * v.sold)} in cash. The tax rate is ${pct(v.tax)}. What happens?`,
        entry: (v) => ({ postings: [dr('cash', v.value * v.sold), cr('revenue', v.value * v.sold), dr('cogs', v.wages * v.sold), cr('inventory', v.wages * v.sold)], tax: v.tax }),
        why: (v) => ({
          'is.revenue': `Customers paid ${$(v.value * v.sold)}.`,
          'is.cogs': `${pct(v.sold)} of the furniture was sold, so ${pct(v.sold)} of the ${$(v.wages)} of wages becomes an expense.`,
          'cf.inventory': `The ${$(v.wages * v.sold)} of wages was paid when the furniture was made, so it goes back.`,
          'bs.inventory': `The furniture that was sold had ${$(v.wages * v.sold)} of wages in it.`,
        }),
        say: (v, c) => `Only the cost of what was sold becomes an expense. ${pct(v.sold)} of the ${$(v.wages)} is ${$(c.of('is.cogs'))}, so with ${$(v.value * v.sold)} of revenue, pre-tax income is up ${$(c.pre)} and net income is ${by(c.ni)}. On the cash flow statement I add the ${$(c.of('is.cogs'))} back, because those wages were paid earlier, so cash is ${by(c.cash)}. On the balance sheet, inventory is down ${$(c.of('is.cogs'))}. The rest of the wages stay in inventory until the rest is sold.`,
        slips: (v) => [{ line: 'is.cogs', value: v.wages, note: `Only ${pct(v.sold)} of the furniture was sold, so only ${pct(v.sold)} of the wages count. The rest stays in inventory.` }],
        still: () => ({ 'is.sga': 'The factory wages come through cost of goods sold, as the furniture is sold.' }),
      },
    ],
  }),

  event({
    id: 'lifo-instead', group, name: 'Uses LIFO while costs are rising', level: 3, skill: 'acct.inv',
    inputs: [money('gap', 'Extra cost of goods sold under LIFO', 20, 10, 60, 10), TAXED],
    stages: [{
      ask: (v) => `Costs are rising. In its first year on LIFO, a company reports ${$(v.gap)} more cost of goods sold than it would with FIFO. It uses LIFO on its tax return too, at ${pct(v.tax)}. How are its three statements different?`,
      entry: (v) => ({ postings: [dr('cogs', v.gap), cr('inventory', v.gap)], tax: v.tax }),
      why: (v) => ({
        'is.cogs': `LIFO charges the newest goods first, and those cost the most, so cost of goods sold is ${$(v.gap)} higher.`,
        'cf.inventory': `The extra ${$(v.gap)} of cost came out of inventory and took no cash with it, so it goes back.`,
        'bs.inventory': `The older, cheaper goods are the ones left on the books, so this year’s inventory is ${$(v.gap)} lower than it would be under FIFO.`,
      }),
      say: (v, c) => `LIFO charges the newest goods first, and when costs are rising those are the most expensive ones. Cost of goods sold is up ${$(v.gap)}, so net income is ${by(c.ni)}. On the cash flow statement, the ${$(v.gap)} lower inventory goes back, so cash is ${by(c.cash)}, all of it tax saved. On the balance sheet, inventory is down ${$(v.gap)} and retained earnings are ${by(c.ni)}. The profit looks worse and the cash is better. IFRS does not allow LIFO.`,
      slips: (v) => [
        { line: 'bs.inventory', value: v.gap, note: 'LIFO leaves the oldest, cheapest goods on the books, so when costs rise its inventory is lower.' },
        { line: 'is.cogs', value: -v.gap, note: 'That is FIFO. It charges the oldest, cheapest goods first. LIFO charges the newest.' },
      ],
      still: () => ({ 'is.revenue': 'Customers pay the same price whichever goods are charged first.', 'bs.payables': 'The company bought the same goods at the same prices, so it owes the same.' }),
    }],
  }),

  event({
    id: 'customer-returns', group, name: 'Customers send goods back', level: 2, skill: 'acct.inv',
    inputs: [money('refund', 'Refunds', 30, 10, 100, 10), rate('cost', 'What the goods cost, share of price', 0.6, 0.4, 0.8, 0.1), TAX],
    stages: [{
      ask: (v) => `Customers send back goods they had paid ${$(v.refund)} for, and the company refunds them in cash. It had not set anything aside for returns. The goods had cost ${$(v.refund * v.cost)} and can be sold again. The tax rate is ${pct(v.tax)}. Walk me through it.`,
      entry: (v) => ({ postings: [dr('revenue', v.refund), cr('cash', v.refund), dr('inventory', v.refund * v.cost), cr('cogs', v.refund * v.cost)], tax: v.tax }),
      why: (v) => ({
        'is.revenue': `Those sales are undone, so ${$(v.refund)} comes back out of revenue.`,
        'is.cogs': `The goods came back, so their ${$(v.refund * v.cost)} of cost comes back out too.`,
        'cf.inventory': `Net income only shows the lost profit. The other ${$(v.refund * v.cost)} of the refund is now sitting in inventory again, so it comes off here.`,
        'bs.inventory': `The goods are back on the shelf, at the ${$(v.refund * v.cost)} they cost.`,
      }),
      say: (v, c) => `It is the sale run in reverse. Revenue is down ${$(v.refund)} and cost of goods sold is down ${$(v.refund * v.cost)}, so pre-tax income is down ${$(-c.pre)} and net income is ${by(c.ni)}. On the cash flow statement, the ${$(v.refund * v.cost)} of goods back in inventory comes off, so cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, inventory is up ${$(v.refund * v.cost)}, and retained earnings are ${by(c.ni)}. If the goods could not be sold again, the full ${$(v.refund)} would hit profit.`,
      slips: (v) => [
        { line: 'is.preTax', value: -v.refund, note: `You forgot the goods. They came back and can be sold again, so ${$(v.refund * v.cost)} of cost is undone as well.` },
        { line: 'is.sga', value: v.refund, note: 'SG&A is for running costs. A refund takes the sale back out of revenue.' },
      ],
      still: () => ({ 'is.sga': 'SG&A is for running costs. A refund comes back out of revenue.', 'bs.receivables': 'These customers had already paid, so they get cash back.' }),
    }],
  }),
];
