/** Prepaid and accrued items: costs that count before or after the cash moves. */
import { $, a, by, count, cr, dr, event, money, pct, TAX, TAXED, type EventKind } from './kit';

const group = 'Prepaid and accrued items';

export const TIMING: EventKind[] = [
  event({
    id: 'prepaid-insurance', group, name: 'Pays a year of insurance up front', level: 1, skill: 'acct.accrual',
    inputs: [money('amount', 'A year of insurance', 12, 12, 60, 12), count('months', 'Months used by year end', 3, 1, 11, 1), TAX],
    stages: [
      {
        name: 'The bill is paid',
        ask: (v) => `A company pays ${$(v.amount)} today for the next twelve months of insurance. Its tax return deducts the cost as the months pass. What happens on the three statements today?`,
        entry: (v) => ({ postings: [dr('prepaid', v.amount), cr('cash', v.amount)] }),
        why: (v) => ({ 'cf.prepaid': `The company paid ${$(v.amount)} for coverage it has not used yet, so the cash is gone before the cost counts.`, 'bs.prepaid': `The company is owed twelve months of coverage, and that is worth ${$(v.amount)}.` }),
        say: (v) => `Nothing happens on the income statement today, because none of the insurance has been used. The company has paid for something it will get later, and that is an asset. On the cash flow statement, prepaid expenses take ${$(v.amount)} out of cash from operations. On the balance sheet, cash is down ${$(v.amount)} and prepaid expenses are up ${$(v.amount)}, so total assets stay the same. The cost reaches the income statement month by month.`,
        slips: (v) => [
          { line: 'is.sga', value: v.amount, note: 'No insurance has been used yet. The cost counts month by month.' },
          { line: 'bs.accrued', value: v.amount, note: 'Accrued expenses are for costs that count before they are paid. This one is paid before it counts.' },
        ],
        still: () => ({ 'is.sga': 'None of the insurance has been used yet.', 'is.taxCurrent': 'The tax return deducts the cost as the months pass, and none have passed yet.', 'bs.accrued': 'That line is for costs that count before they are paid. This is the other way around.' }),
      },
      {
        name: 'Year end',
        ask: (v) => `A company paid ${$(v.amount)} for twelve months of insurance, and by year end ${v.months === 1 ? 'one month has' : `${v.months} months have`} been used. The tax return deducts what has been used, at ${pct(v.tax)}. What does that do to the year’s three statements, leaving out the payment itself?`,
        entry: (v) => { const used = (v.amount * v.months) / 12; return { postings: [dr('sga', used), cr('prepaid', used)], tax: v.tax }; },
        why: (v, c) => ({
          'is.sga': `${v.months} of 12 months ${v.months === 1 ? 'is' : 'are'} used, and ${v.months}/12 of ${$(v.amount)} is ${$(-c.pre)}.`,
          'cf.prepaid': `The cash went out when the bill was paid, so this ${$(-c.pre)} of cost used none now and goes back.`,
          'bs.prepaid': `Coverage worth ${$(-c.pre)} has been used, which leaves ${$(v.amount + c.pre)}.`,
        }),
        say: (v, c) => `The part that has been used is a cost now: ${v.months} of 12 months, or ${$(-c.pre)}. At ${a(pct(v.tax))} tax rate net income is ${by(c.ni)}. No cash leaves for it this time, because the bill was already paid, so I add back the ${$(-c.pre)} drop in prepaid expenses. Cash is ${by(c.cash)}${c.cash ? ', the tax saved' : ''}. On the balance sheet, prepaid expenses are down ${$(-c.pre)}, cash is ${by(c.cash)} and retained earnings are ${by(c.ni)}.`,
        slips: (v) => [{ line: 'is.sga', value: v.amount, note: `Only ${v.months} of the 12 months ${v.months === 1 ? 'has' : 'have'} been used, so only that part counts.` }],
        still: () => ({ 'bs.payables': 'The insurer was paid up front, so nothing is owed.' }),
      },
    ],
  }),

  event({
    id: 'warranty', group, name: 'Promises free repairs', level: 3, skill: 'acct.tax',
    inputs: [money('amount', 'Repairs expected', 10, 5, 50, 5), TAXED],
    stages: [
      {
        name: 'The goods are sold',
        ask: (v) => `A company sells goods with a warranty and expects to spend ${$(v.amount)} on free repairs next year. The tax return deducts repairs only when they are paid for. The tax rate is ${pct(v.tax)}. Leave out the sale itself. What does the promise do to this year’s three statements?`,
        entry: (v) => ({ postings: [dr('cogs', v.amount), cr('accrued', v.amount)], tax: { rate: v.tax, taxable: 0, gap: 'dta' } }),
        why: (v, c) => ({
          'is.cogs': `The repairs come with this year’s sales, so the ${$(v.amount)} counts this year, before anything breaks.`,
          'is.taxDeferred': `The deduction comes next year, and it will save ${$(-c.tax)}. The books count that saving now.`,
          'cf.deferredTax': `The ${$(-c.tax)} tax saving in net income has not come in as cash, so it comes off.`,
          'bs.accrued': `The company expects to owe customers ${$(v.amount)} of repairs.`,
          'bs.dta': `Next year’s deduction will save ${$(-c.tax)} of tax, and that is an asset today.`,
        }),
        say: (v, c) => `The cost of repairs belongs with the sale that caused it, so the company charges the ${$(v.amount)} now, as a liability it has not paid. The tax return waits until the repairs are paid for, so the ${$(-c.tax)} saving is deferred. Net income is ${by(c.ni)}. No cash moves: I add back the ${$(v.amount)} and take off the ${$(-c.tax)} of deferred tax. On the balance sheet, accrued expenses are up ${$(v.amount)}, the deferred tax asset is up ${$(-c.tax)} and retained earnings are ${by(c.ni)}.`,
        slips: (v) => [
          { line: 'is.cogs', value: 0, note: 'You waited for something to break. The repairs belong with this year’s sales, so the cost counts now.' },
          { line: 'bs.cash', value: v.amount * v.tax, note: 'The tax return does not allow the deduction until the repairs are paid for, so no tax is saved yet.' },
        ],
        still: () => ({ 'is.taxCurrent': 'The tax return deducts repairs only when they are paid for.', 'bs.deferredRevenue': 'That line is for orders customers paid for and have not received. This is a cost the company expects.' }),
      },
      {
        name: 'The repairs are made',
        ask: (v) => `Last year a company set aside ${$(v.amount)} in its books for warranty repairs. This year it makes them and pays ${$(v.amount)} in cash, and the tax return deducts it now. The tax rate is ${pct(v.tax)}. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('accrued', v.amount), cr('cash', v.amount)], tax: { rate: v.tax, taxable: -v.amount, gap: 'dta' } }),
        why: (v, c) => ({
          'is.taxCurrent': `The tax return deducts the ${$(v.amount)} now, which cuts this year’s bill by ${$(-c.of('is.taxCurrent'))}.`,
          'is.taxDeferred': `The books counted this ${$(c.of('is.taxDeferred'))} saving last year, so it cannot count again.`,
          'cf.deferredTax': `The ${$(c.of('is.taxDeferred'))} saving comes in as cash this year without being in net income, so it is added.`,
          'cf.accrued': `The company paid the ${$(v.amount)} of repairs it had been expecting.`,
          'bs.accrued': `The promise to customers has been kept, so the ${$(v.amount)} is no longer owed.`,
          'bs.dta': `The deduction has been used, so the ${$(c.of('is.taxDeferred'))} asset is gone.`,
        }),
        say: (v, c) => `The cost was charged last year, so net income does not move. The cash goes out now: ${$(v.amount)} for repairs, less ${$(-c.of('is.taxCurrent'))} of tax saved because the tax return finally deducts it. Cash is ${by(c.cash)}. Inside tax expense, current tax is down ${$(-c.of('is.taxCurrent'))} and deferred tax is up ${$(c.of('is.taxDeferred'))}, so they cancel out. On the balance sheet, the ${$(v.amount)} promise to customers and the ${$(c.of('is.taxDeferred'))} deferred tax asset are both gone.`,
        slips: (v) => [
          { line: 'is.cogs', value: v.amount, note: 'The cost was charged last year, when the goods were sold. Charging it again would count it twice.' },
          { line: 'bs.cash', value: -v.amount, note: `The repairs are deductible now, and that saves ${$(v.amount * v.tax)} of tax in cash.` },
        ],
        still: () => ({ 'is.cogs': 'The cost was charged last year, when the goods were sold.', 'bs.retained': 'Last year’s profit already took the cost.' }),
      },
    ],
  }),

  event({
    id: 'lawsuit', group, name: 'Expects to lose a lawsuit, then settles', level: 2, skill: 'acct.accrual',
    inputs: [money('expected', 'Loss expected', 20, 10, 100, 10), money('extra', 'Settled for this much more', 5, 5, 30, 5), TAX],
    stages: [
      {
        name: 'The loss looks likely',
        ask: (v) => `A company is being sued. Its lawyers say it will probably lose and pay about ${$(v.expected)}. Nothing has been paid. Assume the charge is deductible now at ${pct(v.tax)}. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('sga', v.expected), cr('accrued', v.expected)], tax: v.tax }),
        why: (v) => ({
          'is.sga': `The loss is likely and can be estimated, so US rules charge the ${$(v.expected)} now, before any judge decides.`,
          'is.taxCurrent': `The question says the charge is deductible now, which saves ${$(v.expected * v.tax)}. In practice the tax return waits until the money is paid, and until then the saving is a deferred tax asset.`,
          'cf.accrued': `The ${$(v.expected)} came off net income and has not been paid, so it goes back.`,
          'bs.accrued': `The company expects to owe ${$(v.expected)}, so it goes on the books as a liability.`,
        }),
        say: (v, c) => `A loss counts once it is likely and can be estimated, so ${$(v.expected)} is charged now and net income is ${by(c.ni)}. Nothing has been paid, so on the cash flow statement I add back the ${$(v.expected)} the company expects to owe. Cash is ${by(c.cash)}${c.cash ? ', the tax saved' : ''}. On the balance sheet, cash is ${by(c.cash)}, accrued expenses are up ${$(v.expected)} and retained earnings are ${by(c.ni)}. If the loss were only possible, a note to the statements would mention it and nothing would move.`,
        slips: (v) => [
          { line: 'is.sga', value: 0, note: 'You waited for the verdict. A loss that is likely and can be estimated counts now.' },
          { line: 'bs.cash', value: -v.expected, note: 'Nothing has been paid yet.' },
        ],
        still: () => ({ 'bs.payables': 'That line is for suppliers. A lawsuit goes with accrued expenses.', 'cf.debtIssued': 'The company owes money, but no lender handed over any.' }),
      },
      {
        name: 'The case is settled',
        ask: (v) => `Last year a company put ${a($(v.expected))} lawsuit loss on its books. Now it settles and pays ${$(v.expected + v.extra)} in cash. The tax rate is ${pct(v.tax)}, and what was charged last year was deducted last year. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('accrued', v.expected), dr('sga', v.extra), cr('cash', v.expected + v.extra)], tax: v.tax }),
        why: (v) => ({
          'is.sga': `Of the ${$(v.expected + v.extra)}, ${$(v.expected)} was charged last year. Only the other ${$(v.extra)} is new.`,
          'cf.accrued': `The ${$(v.expected)} the company had been expecting to pay goes out now.`,
          'bs.accrued': `The case is closed, so the ${$(v.expected)} is no longer owed.`,
        }),
        say: (v, c) => `${$(v.expected)} of the cost is already in last year’s numbers. Only the ${$(v.extra)} above what was expected is new, so net income is ${by(c.ni)}. All ${$(v.expected + v.extra)} is paid now, though. On the cash flow statement, net income takes ${$(-c.ni)} and the drop in accrued expenses takes ${$(v.expected)}, so cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, accrued expenses are down ${$(v.expected)} and retained earnings are ${by(c.ni)}.`,
        slips: (v) => [
          { line: 'is.sga', value: v.expected + v.extra, note: `You charged the whole settlement. ${$(v.expected)} of it was already charged last year.` },
          { line: 'is.sga', value: 0, note: `The settlement cost ${$(v.extra)} more than expected, and that part is new.` },
        ],
        still: () => ({ 'is.otherIncome': 'The extra cost goes where the first charge went, in SG&A.', 'cf.gains': 'The settlement is paid in cash, so there is nothing to add back.' }),
      },
    ],
  }),
];
