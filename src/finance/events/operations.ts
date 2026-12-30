/** Everyday operations: selling, paying, and the working capital in between. */
import { $, a, by, cr, days, dr, event, money, pct, rate, TAX, type EventKind } from './kit';

const group = 'Everyday operations';

export const OPERATIONS: EventKind[] = [
  event({
    id: 'cash-sale', group, name: 'Does more work for cash', level: 1, skill: 'acct.is',
    inputs: [money('amount', 'Extra revenue', 10, 5, 100, 5), TAX],
    stages: [{
      ask: (v) => `A consulting firm does ${$(v.amount)} of extra work and is paid on the spot. Its costs do not change. Walk me through the three statements with ${a(pct(v.tax))} tax rate.`,
      entry: (v) => ({ postings: [dr('cash', v.amount), cr('revenue', v.amount)], tax: v.tax }),
      why: (v) => ({ 'is.revenue': `The work is done, so all ${$(v.amount)} counts as revenue now.` }),
      say: (v, c) => `Revenue is up ${$(v.amount)}, and with no extra costs pre-tax income is up ${$(v.amount)} too. At ${a(pct(v.tax))} tax rate, net income is ${by(c.ni)}. The client paid right away, so the cash flow statement has nothing to adjust, and cash is ${by(c.cash)}. On the balance sheet, cash and retained earnings are both ${by(c.ni)}, so it balances.`,
      slips: (v, c) => [{ line: 'bs.cash', value: v.amount, note: `You banked all ${$(v.amount)}. The tax on it is paid in cash too, so ${$(c.cash)} is left.` }],
      still: () => ({ 'bs.receivables': 'The client paid on the spot, so nobody owes anything.', 'bs.deferredRevenue': 'The work is already done, so the firm owes the client nothing.' }),
    }],
  }),

  event({
    id: 'credit-sale', group, name: 'Sells on credit, then collects', level: 1, skill: 'acct.wc',
    inputs: [money('amount', 'Sale', 100, 20, 200, 20), TAX],
    stages: [
      {
        name: 'The sale',
        ask: (v) => `A company sells ${$(v.amount)} of services on credit. Customers will pay next quarter. There are no extra costs, and the tax is due now at ${pct(v.tax)}. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('receivables', v.amount), cr('revenue', v.amount)], tax: v.tax }),
        why: (v) => ({
          'is.revenue': `The service was delivered, so all ${$(v.amount)} counts now, paid or unpaid.`,
          'bs.receivables': `Customers owe the company ${$(v.amount)}.`,
        }),
        say: (v, c) => `Revenue is up ${$(v.amount)} as soon as the work is delivered, so at ${a(pct(v.tax))} tax rate net income is ${by(c.ni)}. On the cash flow statement I take off the ${$(v.amount)} increase in receivables, because nobody has paid yet. That leaves cash ${by(c.cash)}${c.cash ? ', which is the tax' : ''}. On the balance sheet, receivables are up ${$(v.amount)} and cash is ${by(c.cash)}, so assets are ${by(c.assets)}, and retained earnings match.`,
        slips: (v) => [
          { line: 'is.revenue', value: 0, note: `You waited for the cash. Revenue counts when the work is delivered, so all ${$(v.amount)} counts now.` },
          { line: 'bs.cash', value: v.amount, note: `Nobody has paid the ${$(v.amount)} yet. It sits in receivables until they do.` },
        ],
        still: () => ({ 'bs.deferredRevenue': 'That line is for customers who pay before the work. These pay after it.' }),
      },
      {
        name: 'The customers pay',
        ask: (v) => `Last quarter a company sold ${$(v.amount)} of services on credit, counted the revenue and paid the tax on it. Today the customers pay. What moves?`,
        entry: (v) => ({ postings: [dr('cash', v.amount), cr('receivables', v.amount)] }),
        why: (v) => ({ 'bs.receivables': `The ${$(v.amount)} customers owed has been paid.` }),
        say: (v) => `Nothing happens on the income statement, because the revenue was counted when the work was delivered. On the cash flow statement, receivables fall by ${$(v.amount)}, and that adds ${$(v.amount)} to cash from operations. On the balance sheet, cash is up ${$(v.amount)} and receivables are down ${$(v.amount)}. One asset turned into another, so total assets and the other side stay the same.`,
        slips: (v) => [
          { line: 'is.revenue', value: v.amount, note: `You counted the sale twice. The ${$(v.amount)} was revenue when the work was delivered. Today is only the payment.` },
          { line: 'is.netIncome', value: v.amount * (1 - v.tax), note: 'The profit was counted last quarter, when the work was delivered.' },
        ],
        still: () => ({ 'is.revenue': 'The sale was counted last quarter, when the work was delivered.', 'is.taxCurrent': 'The tax was due with the profit, last quarter.' }),
      },
    ],
  }),

  event({
    id: 'cash-cost', group, name: 'Spends more on advertising', level: 1, skill: 'acct.is',
    inputs: [money('amount', 'Extra advertising', 10, 2, 50, 2), TAX],
    stages: [{
      ask: (v) => `A company spends an extra ${$(v.amount)} on advertising that runs this year, and pays in cash. The tax rate is ${pct(v.tax)}. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('sga', v.amount), cr('cash', v.amount)], tax: v.tax }),
      why: (v) => ({ 'is.sga': `Advertising is a cost of the year it runs in, so the whole ${$(v.amount)} counts now.` }),
      say: (v, c) => `SG&A is up ${$(v.amount)}, so pre-tax income is down ${$(v.amount)}. At ${a(pct(v.tax))} tax rate, net income is ${by(c.ni)}. It was paid in cash, so there is nothing to add back, and cash is ${by(c.cash)} as well${c.tax ? `: the ${$(v.amount)} spent, less ${$(-c.tax)} of tax saved` : ''}. On the balance sheet, cash and retained earnings are both ${by(c.ni)}, so it balances.`,
      slips: (v, c) => [{ line: 'bs.cash', value: -v.amount, note: `You left out the tax. The cost lowers the tax bill by ${$(-c.tax)}, so cash is only ${by(c.cash)}.` }],
      still: () => ({ 'bs.intangibles': 'US rules do not let a company put its own advertising on the balance sheet, however much it helps the brand.', 'bs.prepaid': 'The ads have already run, so nothing is left to use.' }),
    }],
  }),

  event({
    id: 'accrued-wages', group, name: 'Wages earned now and paid later', level: 2, skill: 'acct.accrual',
    inputs: [money('amount', 'Unpaid wages', 8, 4, 40, 4), TAX],
    stages: [
      {
        name: 'The work is done',
        ask: (v) => `It is the last day of the year. Staff have earned ${$(v.amount)} of wages that will be paid in January. Say the wages are deductible now, at ${a(pct(v.tax))} tax rate. What do they do to this year’s statements?`,
        entry: (v) => ({ postings: [dr('sga', v.amount), cr('accrued', v.amount)], tax: v.tax }),
        why: (v) => ({
          'is.sga': `The work was done this year, so the ${$(v.amount)} is this year’s cost, whenever it is paid.`,
          'bs.accrued': `The company owes its staff ${$(v.amount)}.`,
        }),
        say: (v, c) => `The work was done this year, so the ${$(v.amount)} of wages is this year’s expense, and net income is ${by(c.ni)}. Nobody has been paid, so on the cash flow statement I add back the ${$(v.amount)} increase in accrued expenses. Cash is ${by(c.cash)}${c.cash ? ', which is the tax saved' : ''}. On the balance sheet, assets are ${by(c.assets)}. On the other side, accrued expenses are up ${$(v.amount)} and retained earnings are ${by(c.ni)}, so it balances.`,
        slips: (v) => [
          { line: 'is.sga', value: 0, note: `You waited for payday. The staff did the work this year, so the ${$(v.amount)} counts this year.` },
          { line: 'cf.accrued', value: -v.amount, note: 'That sign says the wages were paid. They are still owed, so the cash is still here and this line is a plus.' },
        ],
        still: () => ({ 'bs.payables': 'That line is for suppliers. Money owed to staff goes in accrued expenses.' }),
      },
      {
        name: 'Payday',
        ask: (v) => `In January a company pays ${$(v.amount)} of wages. It had already counted them as an expense in December, in its books and on its tax return. What moves in January?`,
        entry: (v) => ({ postings: [dr('accrued', v.amount), cr('cash', v.amount)] }),
        why: (v) => ({ 'bs.accrued': `The ${$(v.amount)} it owed its staff is paid.` }),
        say: (v) => `The income statement does not move, because the expense was recorded in December, when the work was done. On the cash flow statement, accrued expenses fall by ${$(v.amount)}, so cash from operations is down ${$(v.amount)}. On the balance sheet, cash is down ${$(v.amount)} and accrued expenses are down ${$(v.amount)}. Both sides shrink by the same amount.`,
        slips: (v) => [{ line: 'is.sga', value: v.amount, note: 'That counts the same wages twice. They were an expense in December, when the work was done.' }],
        still: () => ({ 'is.sga': 'The wages were an expense in December, when the work was done.', 'is.taxCurrent': 'The tax return deducted the wages in December, so the bill stays the same.' }),
      },
    ],
  }),

  event({
    id: 'customers-pay-later', group, name: 'Customers take longer to pay', level: 2, skill: 'acct.wc',
    inputs: [money('revenue', 'Sales a year', 365, 73, 1460, 73), days('days', 'Extra days to pay', 10, 5, 30, 5)],
    stages: [{
      ask: (v) => `A company has ${$(v.revenue)} of credit sales a year, spread evenly. Its customers start taking ${v.days} days longer to pay. Sales stay the same. What happens on the three statements?`,
      entry: (v) => ({ postings: [dr('receivables', (v.revenue / 365) * v.days), cr('cash', (v.revenue / 365) * v.days)] }),
      why: (v, c) => ({
        'cf.receivables': `Another ${v.days} days of sales, ${$(-c.cash)}, are waiting to be collected, so that cash is missing.`,
        'bs.receivables': `The company sells ${$(v.revenue / 365)} a day, so ${v.days} more days means customers owe ${$(-c.cash)} more.`,
      }),
      say: (v, c) => `Sales have not changed, so nothing moves on the income statement. The company sells ${$(v.revenue / 365)} a day, so waiting ${v.days} more days means receivables are up ${$(-c.cash)}. On the cash flow statement, that takes ${$(-c.cash)} off cash from operations. On the balance sheet, cash is down ${$(-c.cash)} and receivables are up ${$(-c.cash)}, so total assets stay the same. It happens once. After that, receivables hold at the new level.`,
      slips: (v, c) => [
        { line: 'is.revenue', value: c.cash, note: 'The sales still happened. Slow payment changes when the cash comes, and revenue stays the same.' },
        { line: 'cf.receivables', value: -c.cash, note: 'That sign says customers paid faster. When receivables go up, cash goes down.' },
      ],
      still: () => ({ 'is.revenue': 'The same goods were sold at the same prices. Only the payment is late.' }),
    }],
  }),

  event({
    id: 'pays-suppliers-later', group, name: 'Takes longer to pay suppliers', level: 2, skill: 'acct.wc',
    inputs: [money('cogs', 'Cost of goods sold a year', 730, 73, 1460, 73), days('days', 'Extra days to pay', 5, 5, 30, 5)],
    stages: [{
      ask: (v) => `Cost of goods sold runs at ${$(v.cogs)} a year, and that is also what it buys from suppliers on credit, spread evenly. The company starts paying its suppliers ${v.days} days later than it used to. What happens to profit, to cash, and to the balance sheet?`,
      entry: (v) => ({ postings: [dr('cash', (v.cogs / 365) * v.days), cr('payables', (v.cogs / 365) * v.days)] }),
      why: (v, c) => ({
        'cf.payables': `Another ${v.days} days of bills, ${$(c.cash)}, are still unpaid, so that cash is still here.`,
        'bs.payables': `The company buys ${$(v.cogs / 365)} a day, so ${v.days} more days means it owes suppliers ${$(c.cash)} more.`,
      }),
      say: (v, c) => `Profit does not change, because the goods cost the same. The company buys ${$(v.cogs / 365)} a day, so holding the bills ${v.days} days longer means payables are up ${$(c.cash)}. On the cash flow statement, that adds ${$(c.cash)} to cash from operations. On the balance sheet, cash and payables are both up ${$(c.cash)}. It is a one-time gain: next year the company pays a full year of bills again.`,
      slips: (v, c) => [
        { line: 'is.cogs', value: -c.cash, note: 'Paying later does not make the goods cheaper. The cost is the same.' },
        { line: 'cf.payables', value: -c.cash, note: 'That sign says the company paid faster. Bills left unpaid keep cash in the company.' },
      ],
      still: () => ({ 'is.cogs': 'The goods cost the same. Only the payment is later.', 'bs.debt': 'Owing a supplier is part of running the business. It is not a loan.' }),
    }],
  }),

  event({
    id: 'growth-uses-cash', group, name: 'Sales grow and cash falls', level: 3, skill: 'acct.wc',
    inputs: [
      money('sales', 'Extra sales', 100, 50, 300, 10), rate('margin', 'Pre-tax margin', 0.1, 0.05, 0.15, 0.05), rate('receivables', 'Receivables, share of new sales', 0.2, 0.2, 0.4, 0.05),
      rate('inventory', 'Inventory, share of new sales', 0.1, 0.1, 0.3, 0.05), rate('payables', 'Payables, share of new sales', 0.05, 0.05, 0.1, 0.05), TAX,
    ],
    stages: [{
      ask: (v) => `A company adds ${$(v.sales)} of sales and keeps ${pct(v.margin)} of them as pre-tax profit. Receivables grow by ${pct(v.receivables)} of the new sales, inventory by ${pct(v.inventory)}, and payables by ${pct(v.payables)}. All of the expenses on the new sales are cost of sales, and there are no noncash charges. The tax rate is ${pct(v.tax)}. What happens to profit, and what happens to cash?`,
      entry: (v) => {
        const cost = v.sales * (1 - v.margin), owed = v.sales * v.receivables, goods = v.sales * v.inventory, bills = v.sales * v.payables;
        return { postings: [cr('revenue', v.sales), dr('cogs', cost), dr('receivables', owed), dr('inventory', goods), cr('payables', bills), dr('cash', v.sales - cost - owed - goods + bills)], tax: v.tax };
      },
      why: (v, c) => ({
        'is.revenue': `The company sells ${$(v.sales)} more.`,
        'is.cogs': `At ${a(pct(v.margin))} margin, the new sales cost ${$(c.of('is.cogs'))}.`,
        'cf.inventory': `More sales need more goods on the shelf, and buying them takes ${$(-c.of('cf.inventory'))} of cash.`,
        'bs.inventory': `The company holds ${$(c.of('bs.inventory'))} more goods to support the higher sales.`,
        'cf.payables': `Suppliers wait for ${$(c.of('cf.payables'))}, which pays for part of the growth.`,
      }),
      say: (v, c) => `Profit goes up and cash goes down. ${$(v.sales)} of new sales at ${a(pct(v.margin))} margin is ${$(c.pre)} before tax, so net income is ${by(c.ni)}. Then working capital takes its share: receivables are up ${$(c.of('bs.receivables'))} and inventory is up ${$(c.of('bs.inventory'))}, while suppliers cover only ${$(c.of('bs.payables'))}. That is ${$(c.ni - c.cash)} of cash going into working capital, so cash is ${by(c.cash)}. This is why fast-growing companies so often need to raise money.`,
      slips: (v, c) => [{ line: 'cf.payables', value: -c.of('cf.payables'), note: 'Bills the company has not paid yet keep cash in the company, so payables going up is a plus.' }],
      still: () => ({ 'cf.capex': 'The extra cash went into receivables and inventory. None of it bought equipment.' }),
    }],
  }),

  event({
    id: 'factoring', group, name: 'Sells its receivables to a bank', level: 3, skill: 'acct.wc',
    inputs: [money('amount', 'Receivables sold', 100, 20, 200, 20), rate('discount', 'What the bank keeps', 0.03, 0.01, 0.05, 0.01), TAX],
    stages: [{
      ask: (v) => `A company needs cash now, so it sells ${$(v.amount)} of receivables to a bank for ${$(v.amount * (1 - v.discount))}. The bank takes the risk that customers do not pay. The tax rate is ${pct(v.tax)}. Walk me through it.`,
      entry: (v) => ({ postings: [dr('cash', v.amount * (1 - v.discount)), dr('otherIncome', v.amount * v.discount), cr('receivables', v.amount)], tax: v.tax }),
      why: (v) => ({
        'is.otherIncome': `The bank paid ${$(v.amount * v.discount)} less than customers owe, and that is a loss on the sale.`,
        'cf.receivables': `The ${$(v.amount)} of receivables turned into cash. The part the bank kept is already in net income as a loss.`,
        'bs.receivables': `The bank now collects the ${$(v.amount)}, so it leaves the balance sheet.`,
      }),
      say: (v, c) => `The bank keeps ${$(v.amount * v.discount)}, which is a loss on the sale, so net income is ${by(c.ni)}. On the cash flow statement, receivables fall by ${$(v.amount)}, so cash is ${by(c.cash)}. On the balance sheet, receivables are down ${$(v.amount)} and cash is ${by(c.cash)}, so both sides are ${by(c.assets)}. If the bank could come back to the company for every unpaid bill, it would usually count as a loan: debt would go up and the receivables would stay.`,
      slips: (v) => [{ line: 'bs.debt', value: v.amount * (1 - v.discount), note: 'That would usually be right if the bank could ask for its money back. Here the company gives up control of the receivables: they are beyond the reach of its creditors, the bank can pledge or sell them, and the company keeps no control over them. So this is a sale.' }],
      still: () => ({ 'bs.debt': 'The bank bought the receivables and took the risk, so there is nothing to pay back.', 'cf.debtIssued': 'The bank bought the receivables. Collecting on sales is part of operations, whoever pays.', 'cf.gains': 'Selling receivables is already under operations, so the loss stays there.', 'is.revenue': 'The sales were counted when the goods were delivered.' }),
    }],
  }),

  event({
    id: 'interest-on-cash', group, name: 'Earns interest on its cash', level: 1, skill: 'acct.is',
    inputs: [money('cash', 'Cash in the bank', 200, 50, 500, 50), rate('rate', 'Interest rate', 0.04, 0.01, 0.06, 0.01), TAX],
    stages: [{
      ask: (v) => `A company keeps ${$(v.cash)} in the bank and earns ${pct(v.rate)} on it for a year. With ${a(pct(v.tax))} tax rate, what does the interest do to the three statements?`,
      entry: (v) => ({ postings: [dr('cash', v.cash * v.rate), cr('interestIncome', v.cash * v.rate)], tax: v.tax }),
      why: (v) => ({ 'is.interestIncome': `${pct(v.rate)} of ${$(v.cash)} is ${$(v.cash * v.rate)} for the year.` }),
      say: (v, c) => `The bank pays ${$(c.pre)} of interest. It goes in below EBIT, because it comes from how much cash the company holds and says nothing about the business. Pre-tax income is up ${$(c.pre)}, and at ${a(pct(v.tax))} tax rate net income is ${by(c.ni)}. It is all cash, so cash is ${by(c.cash)}, and on the balance sheet cash and retained earnings go up together.`,
      slips: (v, c) => [{ line: 'is.ebitda', value: c.pre, note: 'Interest goes in below EBITDA and EBIT. It comes from the cash pile, and those two lines measure the business.' }],
      still: () => ({ 'is.revenue': 'Revenue is what customers pay for goods and services. Interest from a bank has its own line.' }),
    }],
  }),

  event({
    id: 'restructuring', group, name: 'Closes a plant', level: 2, skill: 'acct.qoe',
    inputs: [money('severance', 'Severance, paid in cash', 30, 10, 60, 10), money('equipment', 'Equipment written off', 20, 10, 60, 10), TAX],
    stages: [{
      ask: (v) => `A company closes a plant. It pays ${$(v.severance)} of severance in cash and writes off ${$(v.equipment)} of equipment. Both are deductible now at ${pct(v.tax)}. What does that do to the statements, and what would you do with it in EBITDA?`,
      entry: (v) => ({ postings: [dr('sga', v.severance), cr('cash', v.severance), dr('writeDowns', v.equipment), cr('ppe', v.equipment, 'writeDowns')], tax: v.tax }),
      why: (v) => ({
        'is.sga': `Severance of ${$(v.severance)} is pay, so it is a cost this year.`,
        'is.writeDowns': `The equipment will not be used again, so its ${$(v.equipment)} is charged now.`,
        'cf.writeDowns': `Only the severance took cash. The ${$(v.equipment)} write-off did not, so it goes back.`,
        'bs.ppe': `The ${$(v.equipment)} of equipment comes off the books.`,
      }),
      say: (v, c) => `That is ${$(-c.pre)} of charges, so net income is ${by(c.ni)}. The write-off used no cash, so I add back ${$(v.equipment)}. Cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, PP&E is down ${$(v.equipment)}, and retained earnings are ${by(c.ni)}. EBITDA is down by the ${$(v.severance)} of severance and the ${$(v.equipment)} write-off, ${$(v.severance + v.equipment)} in all. Leaving the write-off out gives adjusted EBITDA, which is down by the ${$(v.severance)} of severance. A banker would usually add the severance back as a one-time cost.`,
      slips: (v) => [
        { line: 'is.ebitda', value: -(v.severance + v.equipment), note: `Bankers leave write-offs out of EBITDA, and so do our statements. Only the ${$(v.severance)} of severance comes off it here.` },
        { line: 'cf.writeDowns', value: v.severance + v.equipment, note: `The severance was paid in cash, so only the ${$(v.equipment)} write-off goes back.` },
      ],
      still: () => ({ 'cf.saleProceeds': 'The equipment was written off. Nobody bought it.' }),
    }],
  }),

  event({
    id: 'new-business', group, name: 'A new business, from first dollar to first year end', level: 2, skill: 'acct.link',
    inputs: [money('raise', 'Raised from shareholders', 20, 20, 50, 5), money('machine', 'Roasting machine', 10, 5, 15, 5), money('beans', 'Coffee beans', 4, 2, 5, 1), money('sales', 'Sales', 12, 8, 20, 1), TAX],
    stages: [
      {
        name: 'Raises money',
        ask: (v) => `A founder starts a coffee roaster and sells ${$(v.raise)} of shares to investors. What do the first statements look like?`,
        entry: (v) => ({ postings: [dr('cash', v.raise), cr('commonStock', v.raise, 'stockIssued')] }),
        why: (v) => ({ 'bs.commonStock': `Investors own the company in return for the ${$(v.raise)} they put in.` }),
        say: (v) => `Money from shareholders is an investment in the company, so it never touches the income statement. On the cash flow statement, ${$(v.raise)} comes in under financing. On the balance sheet, cash is up ${$(v.raise)} on one side, and common stock and paid-in capital are up ${$(v.raise)} on the other. The company owns some cash, and all of it belongs to the shareholders.`,
        slips: (v) => [{ line: 'is.revenue', value: v.raise, note: 'Revenue comes from customers. This came from owners, so it goes straight to equity.' }],
        still: () => ({ 'is.revenue': 'Nothing has been sold to a customer. This money came from owners.', 'bs.debt': 'Shareholders do not have to be paid back, so this is equity.' }),
      },
      {
        name: 'Buys a machine',
        ask: (v) => `The new coffee roaster pays ${$(v.machine)} in cash for a roasting machine that will last ten years. What changes?`,
        entry: (v) => ({ postings: [dr('ppe', v.machine, 'capex'), cr('cash', v.machine)] }),
        why: (v) => ({ 'bs.ppe': `The machine goes on the books at the ${$(v.machine)} it cost.` }),
        say: (v) => `Nothing happens on the income statement yet, because the machine will be used for ten years and its cost is spread over them. On the cash flow statement, ${$(v.machine)} goes out under investing as capital spending. On the balance sheet, cash is down ${$(v.machine)} and PP&E is up ${$(v.machine)}. One asset was swapped for another, so total assets stay the same.`,
        slips: (v) => [{ line: 'is.netIncome', value: -v.machine, note: 'Buying the machine is not an expense. It becomes one a little at a time, as depreciation.' }],
        still: () => ({ 'is.depreciation': 'The machine has only just arrived. Depreciation starts as it is used.' }),
      },
      {
        name: 'Buys beans on credit',
        ask: (v) => `Next the roaster takes delivery of ${$(v.beans)} of coffee beans and agrees to pay the supplier later. What moves?`,
        entry: (v) => ({ postings: [dr('inventory', v.beans), cr('payables', v.beans)] }),
        why: (v) => ({
          'cf.inventory': `Inventory went up by ${$(v.beans)}, which on its own would use cash.`,
          'cf.payables': `The supplier is waiting for the ${$(v.beans)}, so no cash has left.`,
          'bs.inventory': `The beans are on hand, at their cost of ${$(v.beans)}.`,
          'bs.payables': `The roaster owes its supplier ${$(v.beans)}.`,
        }),
        say: (v) => `Nothing has been sold, so the income statement does not move. On the cash flow statement, inventory takes off ${$(v.beans)} and payables add back ${$(v.beans)}, so no cash moves in total. On the balance sheet, inventory is up ${$(v.beans)} on one side and accounts payable are up ${$(v.beans)} on the other. The roaster owns the beans and owes for them.`,
        slips: (v) => [{ line: 'bs.cash', value: -v.beans, note: 'The supplier has not been paid yet, so the cash is still here. The bill sits in payables.' }],
        still: () => ({ 'is.cogs': 'The beans become a cost when the coffee is sold.' }),
      },
      {
        name: 'Sells the coffee',
        ask: (v) => `The roaster sells all of its coffee for ${$(v.sales)} in cash. The beans had cost ${$(v.beans)}. With ${a(pct(v.tax))} tax rate, walk me through it.`,
        entry: (v) => ({ postings: [dr('cash', v.sales), cr('revenue', v.sales), dr('cogs', v.beans), cr('inventory', v.beans)], tax: v.tax }),
        why: (v) => ({
          'is.revenue': `Customers bought ${$(v.sales)} of coffee.`,
          'is.cogs': `The beans in that coffee cost ${$(v.beans)}, and they count as an expense now that they are sold.`,
          'bs.inventory': `The ${$(v.beans)} of beans is gone.`,
        }),
        say: (v, c) => `Revenue is ${$(v.sales)} and the beans cost ${$(v.beans)}, so pre-tax income is up ${$(c.pre)} and net income is ${by(c.ni)}. On the cash flow statement I start with net income and add back the ${$(v.beans)} fall in inventory, because the beans did not use cash today. Cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, inventory is down ${$(v.beans)}, and retained earnings are ${by(c.ni)}.`,
        still: () => ({ 'bs.receivables': 'Customers paid in cash, so nobody owes anything.', 'bs.payables': 'The supplier is still waiting. Selling the coffee does not pay that bill.' }),
      },
      {
        name: 'Year end',
        ask: (v) => `At year end the roaster pays its supplier the ${$(v.beans)} it owes and records one of ten years of depreciation on the ${$(v.machine)} machine. The tax rate is ${pct(v.tax)}. What moves?`,
        entry: (v) => ({ postings: [dr('payables', v.beans), cr('cash', v.beans), dr('depreciation', v.machine / 10), cr('ppe', v.machine / 10, 'da')], tax: v.tax }),
        why: (v) => ({
          'is.depreciation': `One of the machine’s ten years is used up: a tenth of ${$(v.machine)}.`,
          'cf.payables': `The supplier is paid its ${$(v.beans)}.`,
          'bs.payables': `The ${$(v.beans)} bill for the beans is settled.`,
          'bs.ppe': `The machine is one year older, so it is carried at ${$(v.machine / 10)} less.`,
        }),
        say: (v, c) => `Two things happen. Paying the supplier takes ${$(v.beans)} of cash and clears accounts payable, with nothing on the income statement. Depreciation is ${$(v.machine / 10)}, a tenth of the machine, so net income is ${by(c.ni)}, and I add the ${$(v.machine / 10)} back because it used no cash. Cash is ${by(c.cash)} in all. PP&E is down ${$(v.machine / 10)}, payables are down ${$(v.beans)}, retained earnings are ${by(c.ni)}, and it balances.`,
        slips: (v) => [{ line: 'is.cogs', value: v.beans, note: 'The beans became an expense when the coffee was sold. Paying for them later is only a payment.' }],
        still: () => ({ 'is.cogs': 'The beans were expensed when the coffee was sold.', 'cf.capex': 'The machine was paid for when it was bought.' }),
      },
    ],
  }),
];
