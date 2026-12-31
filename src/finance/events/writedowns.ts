/** Write-downs: assets that turn out to be worth less than the books say. */
import { $, a, by, cr, dr, event, money, pct, rate, TAX, TAXED, type EventKind } from './kit';

const group = 'Write-downs';

export const WRITEDOWNS: EventKind[] = [
  event({
    id: 'goodwill-write-down', group, name: 'Writes down goodwill that is not deductible', level: 2, skill: 'acct.gw',
    inputs: [money('amount', 'Goodwill written down', 100, 20, 500, 20), TAX],
    stages: [{
      ask: (v) => `A company once bought all the shares of another. Now it writes down ${$(v.amount)} of the goodwill from that deal. The charge is not deductible. The tax rate is ${pct(v.tax)}. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('writeDowns', v.amount), cr('goodwill', v.amount, 'writeDowns')], tax: { rate: v.tax, taxable: 0 } }),
      why: (v) => ({
        'is.writeDowns': `The reporting unit is worth less than its carrying amount on the books, and the loss is limited to its goodwill. The ${$(v.amount)} charge counts all at once.`,
        'is.netIncome': `The charge is not deductible, so no tax is saved and net income is down the full ${$(v.amount)}.`,
        'cf.writeDowns': `The money was spent when the company was bought, so the whole ${$(v.amount)} goes back.`,
        'bs.goodwill': `Goodwill is carried at ${$(v.amount)} less from now on. US rules never let it go back up.`,
      }),
      say: (v) => `Pre-tax income is down ${$(v.amount)}. The charge is not deductible, so there is no tax effect and net income is down the full ${$(v.amount)} as well. On the cash flow statement I add it all back, because no cash left, so cash does not change. On the balance sheet, goodwill and retained earnings are both down ${$(v.amount)}.${v.tax ? ' If the goodwill had come from buying assets, it would be deductible over time, and there would be a deferred tax effect too.' : ''}`,
      slips: (v) => [
        { line: 'is.netIncome', value: -v.amount * (1 - v.tax), note: 'You took a tax saving. This goodwill came from buying shares, so it was never deductible.' },
        { line: 'bs.cash', value: v.amount * v.tax, note: 'No tax is saved, so there is no cash effect at all.' },
        { line: 'is.ebitda', value: -v.amount, note: 'Bankers leave write-downs out of EBITDA, and so do our statements. A public company that does this has to call it adjusted EBITDA.' },
      ],
      still: () => ({ 'is.taxCurrent': 'The tax return ignores the charge, so the bill stays where it was.', 'is.ebitda': 'Bankers leave write-downs out of EBITDA, and so do our statements. A public company that does this has to call it adjusted EBITDA.', 'is.amortization': 'Public companies do not amortize goodwill. They test it and write it down when it is worth less.' }),
    }],
  }),

  event({
    id: 'goodwill-deductible', group, name: 'Writes down goodwill that is deductible', level: 3, skill: 'acct.gw',
    inputs: [money('amount', 'Goodwill written down', 100, 20, 500, 20), TAXED],
    stages: [{
      ask: (v) => `A company buys the assets of a business, so its tax return can deduct the goodwill evenly over 15 years. Soon after the deal it writes ${$(v.amount)} of that goodwill off in its books. The tax return keeps to its schedule. The tax rate is ${pct(v.tax)}. What happens on the three statements?`,
      entry: (v) => ({ postings: [dr('writeDowns', v.amount), cr('goodwill', v.amount, 'writeDowns')], tax: { rate: v.tax, taxable: 0, gap: 'dta' } }),
      why: (v, c) => ({
        'is.writeDowns': `The books charge the whole ${$(v.amount)} at once.`,
        'is.taxDeferred': `The ${$(v.amount)} will still be deducted in later years, and at ${pct(v.tax)} that saves ${$(-c.tax)}. The books count it now.`,
        'cf.writeDowns': `The money was spent when the business was bought, so the whole ${$(v.amount)} goes back.`,
        'cf.deferredTax': `The ${$(-c.tax)} tax saving in net income has not come in as cash, so it comes off.`,
        'bs.goodwill': `The goodwill failed its impairment test and is written down by ${$(v.amount)}. With the deferred tax asset up ${$(-c.tax)}, net assets fall by ${$(v.amount + c.tax)}.`,
        'bs.dta': `Deductions the company has yet to take are worth ${$(-c.tax)}, and that is an asset.`,
      }),
      say: (v, c) => `The books take the whole ${$(v.amount)} loss now, but the tax return keeps deducting the goodwill over 15 years, so this year’s tax bill does not move. The saving is real and comes later, so it shows up as deferred tax: ${pct(v.tax)} of ${$(v.amount)}, or ${$(-c.tax)}. Net income is ${by(c.ni)}. On the cash flow statement I add back the ${$(v.amount)} and take off the ${$(-c.tax)}, so cash does not change. On the balance sheet, goodwill is down ${$(v.amount)} and the deferred tax asset is up ${$(-c.tax)}.`,
      slips: (v) => [
        { line: 'bs.cash', value: v.amount * v.tax, note: 'The tax return did not change, so nothing is saved this year. The saving comes as the goodwill is deducted over 15 years.' },
        { line: 'is.netIncome', value: -v.amount, note: 'That is the answer when goodwill can never be deducted. This goodwill can, so there is a deferred tax saving.' },
        { line: 'is.taxCurrent', value: -v.amount * v.tax, note: 'The tax return keeps to its 15-year schedule, so the saving is deferred.' },
      ],
      still: () => ({ 'is.taxCurrent': 'The tax return keeps to its 15-year schedule, so this year’s bill stays the same.', 'bs.cash': 'No cash moves. The tax saving comes in later years.' }),
    }],
  }),

  event({
    id: 'ppe-write-down', group, name: 'Writes down a plant', level: 2, skill: 'acct.link',
    inputs: [money('amount', 'Written off PP&E', 40, 10, 200, 10), TAX],
    stages: [{
      ask: (v) => `A company decides that one of its plants will never earn back what its books say, and writes it down by ${$(v.amount)}. Assume the loss is deductible now at ${pct(v.tax)}. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('writeDowns', v.amount), cr('ppe', v.amount, 'writeDowns')], tax: v.tax }),
      why: (v) => ({
        'is.writeDowns': `The plant will not earn back what the books say it is worth, so the ${$(v.amount)} loss counts now.`,
        'cf.writeDowns': `The plant was paid for years ago, so the whole ${$(v.amount)} goes back.`,
        'bs.ppe': `The plant is carried at ${$(v.amount)} less, and future depreciation will be lower.`,
      }),
      say: (v, c) => `Pre-tax income is down ${$(v.amount)}, and net income is ${by(c.ni)}. Adjusted EBITDA does not move, because bankers leave this write-down out. No cash left, so on the cash flow statement I add back the full ${$(v.amount)}, and cash is ${by(c.cash)}${c.cash ? ' from the tax saved' : ''}. On the balance sheet, cash is ${by(c.cash)}, PP&E is down ${$(v.amount)} and retained earnings are ${by(c.ni)}.${c.cash ? ' In practice the deduction often waits until the plant is sold or scrapped. Then the tax saving would be deferred and cash would not move.' : ''}`,
      slips: (v) => [
        { line: 'is.depreciation', value: v.amount, note: 'Depreciation spreads a cost over the years the plant is used, as planned from the start. This is a sudden loss, so it goes under write-downs.' },
        { line: 'cf.capex', value: v.amount, note: 'Nothing was bought or sold. The add-back belongs under operations.' },
      ],
      still: () => ({ 'is.ebitda': 'Bankers leave write-downs out of EBITDA, and so do our statements. A public company that does this has to call it adjusted EBITDA.', 'cf.saleProceeds': 'The plant was not sold, so no buyer paid anything.' }),
    }],
  }),

  event({
    id: 'intangible-write-down', group, name: 'Writes down a customer list it bought', level: 3, skill: 'acct.tax',
    inputs: [money('amount', 'Written off the customer list', 60, 20, 200, 20), TAXED],
    stages: [{
      ask: (v) => `A company bought another company’s shares and put its customer list on the books. The tax return cannot deduct the list, so the buyer also recorded a deferred tax liability on it. Now ${$(v.amount)} of the list is written off. The tax rate is ${pct(v.tax)}. What happens on the three statements?`,
      entry: (v) => ({ postings: [dr('writeDowns', v.amount), cr('intangibles', v.amount, 'writeDowns')], tax: { rate: v.tax, taxable: 0, gap: 'dtl' } }),
      why: (v, c) => ({
        'is.writeDowns': `Customers have left, so ${$(v.amount)} of the list is worth nothing now.`,
        'is.taxDeferred': `The liability set up for the list shrinks with it, by ${pct(v.tax)} of ${$(v.amount)}, and that lowers tax expense by ${$(-c.tax)}.`,
        'cf.writeDowns': `The list was paid for when the company was bought, so the whole ${$(v.amount)} goes back.`,
        'cf.deferredTax': `The ${$(-c.tax)} drop in tax expense saved no cash, so it comes off.`,
        'bs.intangibles': `The customer list is carried at ${$(v.amount)} less.`,
        'bs.dtl': `The liability was there because the list could not be deducted. With ${$(v.amount)} of the list gone, ${$(-c.tax)} of the liability goes too.`,
      }),
      say: (v, c) => `Pre-tax income is down ${$(v.amount)}. The tax return never deducted the list, so the tax bill stays the same. But when the list was bought, a deferred tax liability went on with it, and ${$(-c.tax)} of that comes off now. That lowers tax expense, so net income is ${by(c.ni)}. No cash moves: I add back ${$(v.amount)} and take off ${$(-c.tax)} of deferred tax. On the balance sheet, intangible assets are down ${$(v.amount)}, the deferred tax liability is down ${$(-c.tax)} and retained earnings are ${by(c.ni)}.`,
      slips: (v) => [
        { line: 'bs.cash', value: v.amount * v.tax, note: 'The tax return cannot deduct the list, so no cash is saved. Only the deferred tax liability shrinks.' },
        { line: 'bs.dta', value: v.amount * v.tax, note: 'There is already a liability tied to this list, so that shrinks first. No new asset is needed.' },
      ],
      still: () => ({ 'is.taxCurrent': 'The tax return cannot deduct the list, so the bill stays the same.', 'bs.goodwill': 'The customer list has its own line, apart from goodwill.' }),
    }],
  }),

  event({
    id: 'inventory-write-down', group, name: 'Writes down goods, then sells them', level: 2, skill: 'acct.inv',
    inputs: [money('cost', 'What the goods cost', 50, 50, 100, 10), money('loss', 'Written off', 20, 15, 40, 5), money('extra', 'Sold for this much more in the end', 5, 5, 10, 5), TAX],
    stages: [
      {
        name: 'The goods are written down',
        ask: (v) => `A company has ${$(v.cost)} of goods, carried at cost under FIFO or average cost, and their net realizable value is now only ${$(v.cost - v.loss)}, so it writes them down. Assume the loss is deductible now at ${pct(v.tax)}. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('cogs', v.loss), cr('inventory', v.loss)], tax: v.tax }),
        why: (v) => ({
          'is.cogs': `Goods that cost ${$(v.cost)} will bring in only ${$(v.cost - v.loss)}, so the ${$(v.loss)} loss counts now. It goes in cost of goods sold, where the goods would have gone.`,
          'cf.inventory': `The goods were already paid for, so the whole ${$(v.loss)} goes back. Many companies give this add-back a line of its own.`,
          'bs.inventory': `The goods are carried at the ${$(v.cost - v.loss)} they can be sold for.`,
        }),
        say: (v, c) => `The loss counts as soon as the goods are worth less, without waiting for a sale. It goes in cost of goods sold, so gross profit and EBITDA are both down ${$(v.loss)}, and net income is ${by(c.ni)}. No cash left, so I add back the ${$(v.loss)}, and cash is ${by(c.cash)}${c.cash ? ', the tax saved' : ''}. On the balance sheet, cash is ${by(c.cash)}, inventory is down ${$(v.loss)} and retained earnings are ${by(c.ni)}. If it is large and will not come again, a banker adds it back to EBITDA.`,
        slips: (v) => [
          { line: 'is.cogs', value: 0, note: 'You waited for the sale. When goods are worth less than they cost, the loss counts right away.' },
          { line: 'is.writeDowns', value: v.loss, note: 'That line is for plants, goodwill and other things the company keeps. A loss on goods it sells goes in cost of goods sold.' },
          { line: 'bs.inventory', value: -(v.cost - v.loss), note: `That is what is left. The goods went from ${$(v.cost)} to ${$(v.cost - v.loss)}, so inventory is down ${$(v.loss)}.` },
        ],
        still: () => ({ 'is.revenue': 'Nothing has been sold yet.', 'is.writeDowns': 'That line is for plants, goodwill and other things the company keeps. A loss on goods it sells goes in cost of goods sold.' }),
      },
      {
        name: 'The goods are sold',
        ask: (v) => `Goods that cost ${$(v.cost)} were written down to ${$(v.cost - v.loss)} last year, and the loss was deducted then. The company now sells all of them for ${$(v.cost - v.loss + v.extra)} in cash. The tax rate is ${pct(v.tax)}. What happens on the three statements?`,
        entry: (v) => { const left = v.cost - v.loss; return { postings: [dr('cash', left + v.extra), cr('revenue', left + v.extra), dr('cogs', left), cr('inventory', left)], tax: v.tax }; },
        why: (v) => ({
          'is.revenue': `Customers paid ${$(v.cost - v.loss + v.extra)} for the goods.`,
          'is.cogs': `The goods were on the books at ${$(v.cost - v.loss)} after the write-down, so that is their cost now.`,
          'cf.inventory': `The goods were paid for long ago, so the ${$(v.cost - v.loss)} of cost used no cash now and goes back.`,
          'bs.inventory': `The goods are gone, so the ${$(v.cost - v.loss)} they were carried at comes off.`,
        }),
        say: (v, c) => `Revenue is ${$(v.cost - v.loss + v.extra)} and the cost of the goods is ${$(v.cost - v.loss)}, what they were on the books for after the write-down. That makes a profit of ${$(v.extra)}, and net income is ${by(c.ni)}. On the cash flow statement I add back the ${$(v.cost - v.loss)} drop in inventory, so cash is ${by(c.cash)}. US rules do not let a company write goods back up, so a recovery only shows once they are sold. Look at both years together: the company still lost ${$(v.loss - v.extra)} before tax.`,
        slips: (v) => [
          { line: 'is.cogs', value: v.cost, note: `The goods were written down to ${$(v.cost - v.loss)}. The other ${$(v.loss)} was already charged last year.` },
          { line: 'cf.writeDowns', value: v.loss, note: 'The write-down was last year. This year is an ordinary sale.' },
        ],
        still: () => ({ 'is.writeDowns': 'The write-down was charged last year.', 'cf.writeDowns': 'The write-down was added back last year.' }),
      },
    ],
  }),

  event({
    id: 'bad-debts', group, name: 'Some customers will not pay', level: 2, skill: 'acct.wc',
    inputs: [money('owed', 'Owed by customers', 200, 100, 500, 100), rate('share', 'Not expected to be paid', 0.04, 0.01, 0.06, 0.01), TAX],
    stages: [
      {
        name: 'The allowance is set up',
        ask: (v) => `Customers owe a company ${$(v.owed)}. It does not know which ones will fail to pay, but it expects to lose ${pct(v.share)} of the total, so it records an allowance for bad debts. Assume the charge is deductible now at ${pct(v.tax)}. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('sga', v.owed * v.share), cr('receivables', v.owed * v.share)], tax: v.tax }),
        why: (v) => ({
          'is.sga': `${pct(v.share)} of ${$(v.owed)} is ${$(v.owed * v.share)}. The loss belongs with the sales it came from, so it counts now.`,
          'cf.receivables': `Receivables fell without anyone paying, and the charge used no cash, so the ${$(v.owed * v.share)} goes back. Many companies give this add-back a line of its own.`,
          'bs.receivables': `The allowance of ${$(v.owed * v.share)} comes off what customers owe, so receivables show only what the company expects to collect.`,
        }),
        say: (v, c) => `The company expects to lose ${pct(v.share)} of ${$(v.owed)}, or ${$(v.owed * v.share)}, and it charges that now, in the period of the sales. Net income is ${by(c.ni)}. No cash left, so the ${$(v.owed * v.share)} goes back on the cash flow statement, and cash is ${by(c.cash)}${c.cash ? ', the tax saved' : ''}. On the balance sheet, receivables are down ${$(v.owed * v.share)}, because they are shown less the allowance. Retained earnings are ${by(c.ni)}, and it balances. In practice the tax return waits until a customer really fails to pay, so the saving is usually deferred.`,
        slips: (v) => [
          { line: 'is.revenue', value: -v.owed * v.share, note: 'The sales still happened. Not being paid for them is a cost, so it goes in expenses.' },
          { line: 'bs.cash', value: -v.owed * v.share, note: 'The company never had this cash, so none of it left.' },
        ],
        still: () => ({ 'is.revenue': 'The sales still happened. Not being paid for them is a cost.', 'is.writeDowns': 'Some customers not paying is a cost of selling on credit, so it goes in SG&A.', 'cf.writeDowns': 'This charge is part of receivables, so it goes back on that line.' }),
      },
      {
        name: 'One of them goes under',
        ask: (v) => `A company set up ${a($(v.owed * v.share))} allowance for bad debts last year and deducted it then. Now a customer who owes ${$((v.owed * v.share) / 2)} goes under and will never pay. The company takes that customer off its books. What happens on the three statements?`,
        entry: () => ({ postings: [] }),
        say: (v) => `Nothing moves. The loss was charged last year, when the company set up the ${$(v.owed * v.share)} allowance. Now it uses ${$((v.owed * v.share) / 2)} of it. What customers owe falls by ${$((v.owed * v.share) / 2)}, and the allowance taken off it falls by the same ${$((v.owed * v.share) / 2)}, so receivables on the balance sheet stay where they were. There is no new expense, no cash moves, and both sides match. A second charge comes if the company now expects losses bigger than the allowance that is left, even before another customer fails to pay.`,
        slips: (v) => [
          { line: 'is.sga', value: (v.owed * v.share) / 2, note: 'The loss was charged when the allowance was set up. Charging it again would count it twice.' },
          { line: 'bs.receivables', value: -(v.owed * v.share) / 2, note: 'Receivables are shown less the allowance, and both fell by the same amount.' },
        ],
        still: () => ({ 'is.sga': 'The loss was charged when the allowance was set up.', 'is.taxCurrent': 'The tax return deducted the whole allowance last year, so there is nothing new to deduct.', 'bs.receivables': 'Receivables are shown less the allowance, and both fell by the same amount.' }),
      },
    ],
  }),
];
