/** Taxes: what happens when the tax return and the books disagree about the year. */
import { $, A, a, by, cr, dr, event, money, pct, rate, TAX, TAXED, years, type EventKind } from './kit';

const group = 'Taxes';
/** What the young company in the loss story spends each year. */
const COSTS = 100;

export const TAXES: EventKind[] = [
  event({
    id: 'faster-tax-depreciation', group, name: 'Tax return depreciates faster than the books', level: 3, skill: 'acct.tax',
    inputs: [money('cost', 'Cost of the equipment', 100, 50, 200, 50), years('life', 'Years in the books', 5, 5, 10, 5), rate('share', 'Deducted for tax in year one', 1, 0.6, 1, 0.2), TAXED],
    stages: [
      {
        name: 'Year one',
        ask: (v) => `A company has just bought ${$(v.cost)} of equipment. Its books spread the cost over ${v.life} years. Its tax return deducts ${pct(v.share)} of it in the first year. The tax rate is ${pct(v.tax)}. Leave out the purchase itself. What does the first year of depreciation do to the statements?`,
        entry: (v) => ({ postings: [dr('depreciation', v.cost / v.life), cr('ppe', v.cost / v.life, 'da')], tax: { rate: v.tax, taxable: -v.share * v.cost, gap: 'dtl' } }),
        why: (v, c) => ({
          'is.depreciation': `The books charge ${$(v.cost)} over ${v.life} years, or ${$(v.cost / v.life)} a year.`,
          'is.taxCurrent': `The tax return deducts ${$(v.share * v.cost)} this year, and at ${pct(v.tax)} that cuts the tax bill by ${$(-c.of('is.taxCurrent'))}.`,
          'is.taxDeferred': `The tax return deducted ${$(v.share * v.cost - v.cost / v.life)} more than the books did. Tax on that gap, ${$(c.of('is.taxDeferred'))}, is only put off.`,
          'cf.deferredTax': `The company paid ${$(c.of('cf.deferredTax'))} less tax than its income statement shows, so that goes back.`,
          'bs.ppe': `The books have used up ${$(v.cost / v.life)} of the equipment, whatever the tax return says.`,
          'bs.dtl': `The tax return has deducted more than the books so far, so ${$(c.of('bs.dtl'))} of tax is put off until later years, when the books deduct more than the tax return.`,
        }),
        say: (v, c) => `The books charge ${$(v.cost / v.life)}, so tax expense is ${by(c.tax)} and net income is ${by(c.ni)}. The tax return deducts ${$(v.share * v.cost)}, so the company really pays ${$(-c.of('is.taxCurrent'))} less this year. The ${$(c.of('is.taxDeferred'))} between the two is deferred tax. On the cash flow statement I add back the depreciation and the deferred tax, so cash is ${by(c.cash)}. On the balance sheet, PP&E is down ${$(v.cost / v.life)}, and the deferred tax liability is up ${$(c.of('bs.dtl'))}, because that tax comes due later.`,
        slips: (v) => [
          { line: 'is.taxCurrent', value: -v.tax * (v.cost / v.life), note: `That is the tax on the books’ depreciation. The tax return deducts ${$(v.share * v.cost)}, so the bill falls by ${$(v.tax * v.share * v.cost)}.` },
          { line: 'is.netIncome', value: -(v.cost / v.life) + v.tax * v.share * v.cost, note: 'You counted the whole tax saving as profit. Most of it is only put off, so deferred tax takes it back out of net income.' },
          { line: 'bs.ppe', value: -v.share * v.cost, note: 'PP&E follows the books. Only the tax return uses the fast schedule.' },
        ],
        still: () => ({ 'bs.dta': 'The company paid less tax now and will pay more later, so this is a liability.', 'bs.taxesPayable': 'This year’s bill is paid. What is left belongs to later years, and that is deferred tax.' }),
      },
      {
        name: 'Year two',
        ask: (v) => `A company bought ${$(v.cost)} of equipment a year ago. Its books spread the cost over ${v.life} years. Its tax return deducted ${pct(v.share)} in the first year${v.share < 1 ? ' and spreads the rest evenly over the years left' : ''}. The tax rate is ${pct(v.tax)}. What does the second year of depreciation do?`,
        entry: (v) => ({ postings: [dr('depreciation', v.cost / v.life), cr('ppe', v.cost / v.life, 'da')], tax: { rate: v.tax, taxable: -((1 - v.share) * v.cost) / (v.life - 1), gap: 'dtl' } }),
        why: (v, c) => {
          const left = ((1 - v.share) * v.cost) / (v.life - 1), due = $(-c.of('is.taxDeferred'));
          return {
            'is.depreciation': `The books charge the same ${$(v.cost / v.life)} every year for ${v.life} years.`,
            'is.taxCurrent': `The tax return has only ${$(left)} left to deduct this year, which cuts the bill by ${$(-c.of('is.taxCurrent'))}.`,
            'is.taxDeferred': left ? `The books charge ${$(v.cost / v.life)} and the tax return only ${$(left)}, so ${due} of the tax put off last year comes due.` : `The tax return has nothing left to deduct, so ${due} of the tax put off last year comes due.`,
            'cf.deferredTax': `Net income counts ${a(due)} tax saving that came in as cash last year, so it comes off.`,
            'bs.ppe': `Another year of ${v.life} is used up, which is ${$(v.cost / v.life)}.`,
            'bs.dtl': `The gap between the books and the tax return starts to close, and ${due} of the tax put off is settled.`,
          };
        },
        say: (v, c) => `Net income is ${by(c.ni)}, the same as last year, because the books have not changed. The tax return is different. ${c.of('is.taxCurrent') ? `It has less left to deduct than the books do, so the bill falls by only ${$(-c.of('is.taxCurrent'))}` : 'It used up the whole cost in year one, so the bill does not fall at all'}. On the cash flow statement I add back the depreciation and take off ${$(-c.of('cf.deferredTax'))} of deferred tax, so cash is ${by(c.cash)}. On the balance sheet, PP&E is down ${$(v.cost / v.life)} and the deferred tax liability is down ${$(-c.of('bs.dtl'))}. The company paid less last year and pays it back over time.`,
        slips: (v) => [
          { line: 'bs.dtl', value: v.tax * (v.share * v.cost - v.cost / v.life), note: 'That was last year, when the tax return was ahead. This year the books catch up, so the liability shrinks.' },
          { line: 'is.taxCurrent', value: -v.tax * (v.cost / v.life), note: v.share < 1 ? 'The tax return used up most of the cost in the first year, so this year’s bill does not fall by that much.' : 'The tax return used up the whole cost in the first year, so this year’s bill does not fall at all.' },
        ],
        still: () => ({ 'bs.dta': 'The company is paying back tax it put off. It has no extra tax to get back.', 'is.taxCurrent': 'The tax return deducted the whole cost in year one, so nothing is left to lower this year’s bill.' }),
      },
    ],
  }),

  event({
    id: 'net-operating-loss', group, name: 'Loses money, then uses the loss', level: 3, skill: 'acct.tax',
    inputs: [money('loss', 'Loss in the first year', 40, 20, 60, 10), money('profit', 'Profit in the second year', 100, 80, 200, 20), TAXED],
    stages: [
      {
        name: 'The year of the loss',
        ask: (v) => `In its first year a company sells ${$(COSTS - v.loss)} for cash and spends ${$(COSTS)} on running costs, so it loses ${$(v.loss)} before tax. The tax rate is ${pct(v.tax)}, and it expects enough future profit to use the whole loss, so it records the full deferred tax asset with no allowance. What goes on the three statements?`,
        entry: (v) => ({ postings: [dr('cash', COSTS - v.loss), cr('revenue', COSTS - v.loss), dr('sga', COSTS), cr('cash', COSTS)], tax: { rate: v.tax, taxable: 0, gap: 'dta' } }),
        why: (v, c) => ({
          'is.revenue': `Customers bought and paid for ${$(COSTS - v.loss)}.`,
          'is.sga': `Running the company cost ${$(COSTS)}.`,
          'is.taxDeferred': `The ${$(v.loss)} loss will save ${$(-c.tax)} of tax in a later year, and the books count that now.`,
          'cf.deferredTax': `Net income counts ${$(-c.tax)} of tax savings that have not arrived as cash, so it comes off.`,
          'bs.dta': `The loss can be taken off future profit, which is worth ${$(-c.tax)} at ${a(pct(v.tax))} rate.`,
        }),
        say: (v, c) => `The company loses ${$(v.loss)} before tax. There is no profit to tax, so it pays nothing, and the tax office does not send money back. The loss can be used against later profit, though, and that is worth ${pct(v.tax)} of it, or ${$(-c.tax)}. The books count that now as a deferred tax asset, so net income is ${by(c.ni)}. On the cash flow statement I take the ${$(-c.tax)} back off, because it is not cash. Cash is ${by(c.cash)}, the whole loss.`,
        slips: (v) => [
          { line: 'bs.cash', value: -v.loss * (1 - v.tax), note: 'The tax office does not pay you for losing money. The saving comes later, when there is profit to use the loss against.' },
          { line: 'is.taxCurrent', value: -v.loss * v.tax, note: 'With no profit there is no tax to save this year. The saving is deferred to a year with profit.' },
        ],
        still: () => ({ 'is.cogs': 'The question calls all of its costs running costs, so they are in SG&A.', 'is.taxCurrent': 'There is no profit, so there is no tax bill to pay or to cut.', 'bs.dtl': 'The company will pay less tax later, so this is an asset.' }),
      },
      {
        name: 'The first profit',
        ask: (v) => `Last year a company lost ${$(v.loss)} and paid no tax. This year it sells ${$(COSTS + v.profit)} for cash and spends ${$(COSTS)} on running costs. The tax rate is ${pct(v.tax)}. Last year it recorded the full deferred tax asset on that loss, with no allowance. Walk me through this year, using last year’s loss.`,
        entry: (v) => ({ postings: [dr('cash', COSTS + v.profit), cr('revenue', COSTS + v.profit), dr('sga', COSTS), cr('cash', COSTS)], tax: { rate: v.tax, taxable: v.profit - v.loss, gap: 'dta' } }),
        why: (v, c) => ({
          'is.revenue': `Customers bought and paid for ${$(COSTS + v.profit)}.`,
          'is.sga': `Running the company cost ${$(COSTS)}.`,
          'is.taxCurrent': `Last year’s ${$(v.loss)} loss comes off the ${$(v.profit)} profit, so tax is due on ${$(v.profit - v.loss)}. At ${pct(v.tax)} that is ${$(c.of('is.taxCurrent'))}.`,
          'is.taxDeferred': `The ${$(c.of('is.taxDeferred'))} saved by the old loss was already counted last year, so it cannot count twice.`,
          'cf.deferredTax': `The company paid ${$(c.of('cf.deferredTax'))} less tax than its income statement shows, so that goes back.`,
          'bs.dta': `The old loss has been used, so the ${$(-c.of('bs.dta'))} asset is gone.`,
        }),
        say: (v, c) => `Pre-tax income is ${$(v.profit)}, so tax expense is ${$(c.tax)} and net income is ${$(c.ni)}. The tax bill is smaller, because the old loss wipes out ${$(v.loss)} of profit. Tax is due on ${$(v.profit - v.loss)}, and ${pct(v.tax)} of that is ${$(c.of('is.taxCurrent'))}. The other ${$(c.of('is.taxDeferred'))} is deferred tax, and I add it back, so cash is ${by(c.cash)}. The deferred tax asset goes to zero. US rules let a loss cover at most 80% of a year’s taxable income, and here it covers less than that.`,
        slips: (v) => [
          { line: 'is.netIncome', value: v.profit - v.tax * (v.profit - v.loss), note: `The saving from the old loss was counted in last year’s net income. This year tax expense is on the full ${$(v.profit)}.` },
          { line: 'bs.cash', value: v.profit * (1 - v.tax), note: `You forgot last year’s loss. It cuts this year’s tax bill by ${$(v.loss * v.tax)}.` },
        ],
        still: () => ({ 'is.cogs': 'The question calls all of its costs running costs, so they are in SG&A.', 'bs.taxesPayable': 'This year’s bill is paid in full.' }),
      },
    ],
  }),

  event({
    id: 'valuation-allowance', group, name: 'Gives up on using its old losses', level: 3, skill: 'acct.tax',
    inputs: [money('amount', 'Deferred tax asset', 10, 5, 50, 5)],
    stages: [{
      ask: (v) => `A company carries ${a($(v.amount))} deferred tax asset from old losses. Its outlook gets worse, and it no longer expects to use any of them, so the whole asset needs an allowance. What happens on the three statements?`,
      entry: (v) => ({ postings: [dr('taxDeferred', v.amount), cr('dta', v.amount)] }),
      why: (v) => ({
        'is.taxDeferred': `The ${$(v.amount)} of future tax savings was counted as profit when it was booked. Now that it looks lost, it comes back out through tax expense.`,
        'cf.deferredTax': `The ${$(v.amount)} of extra tax expense is not paid to anyone, so it goes back.`,
        'bs.dta': `The company no longer expects to use the ${$(v.amount)}, so an allowance takes the asset down to zero.`,
      }),
      say: (v) => `The asset was a promise of lower tax later. With no profit to tax, it is worth nothing, so the company sets up a valuation allowance against it. Pre-tax income does not move. Deferred tax expense is up ${$(v.amount)}, and net income is down ${$(v.amount)}. No cash moves, so I add it back on the cash flow statement. On the balance sheet, the deferred tax asset and retained earnings are both down ${$(v.amount)}. It is a warning, because management is saying it does not expect profit.`,
      slips: (v) => [
        { line: 'is.writeDowns', value: v.amount, note: 'It feels like a write-down, but it is about tax, so it goes through deferred tax expense.' },
        { line: 'bs.cash', value: -v.amount, note: 'Nobody is paid. The company only stops expecting a saving.' },
      ],
      still: () => ({ 'is.writeDowns': 'This asset is about tax, so losing it goes through tax expense.', 'is.taxCurrent': 'This year’s tax bill is the same as before.' }),
    }],
  }),

  event({
    id: 'tax-rate-cut', group, name: 'Congress cuts the tax rate', level: 3, skill: 'acct.tax',
    inputs: [money('gap', 'Extra deductions already taken', 200, 100, 400, 100), rate('before', 'Old tax rate', 0.35, 0.3, 0.4, 0.05), rate('after', 'New tax rate', 0.21, 0.15, 0.25, 0.01)],
    stages: [{
      ask: (v) => `Over the years a company has deducted ${$(v.gap)} more depreciation on its tax return than in its books. Congress cuts the tax rate from ${pct(v.before)} to ${pct(v.after)}. What happens to the statements when the law is signed?`,
      entry: (v) => ({ postings: [dr('dtl', v.gap * (v.before - v.after)), cr('taxDeferred', v.gap * (v.before - v.after))] }),
      why: (v, c) => ({
        'is.taxDeferred': `The tax it put off will be ${$(c.ni)} smaller than the books said, and the whole correction counts this year.`,
        'cf.deferredTax': `The ${$(c.ni)} of extra profit brought in no cash, so it comes off.`,
        'bs.dtl': `The tax put off was ${pct(v.before)} of ${$(v.gap)}, or ${$(v.gap * v.before)}. At ${pct(v.after)} it is ${$(v.gap * v.after)}.`,
      }),
      say: (v, c) => `The company has put off tax on ${$(v.gap)}. At ${pct(v.before)} it expected to pay ${$(v.gap * v.before)} one day. At ${pct(v.after)} it will pay ${$(v.gap * v.after)}. US rules say to correct the liability when the law is signed, so it falls by ${$(c.ni)}, and the difference goes through tax expense. Net income is ${by(c.ni)}, and none of it is cash, so I take it back off on the cash flow statement. On the balance sheet, the liability is down and retained earnings are up, both by ${$(c.ni)}.`,
      slips: (v) => [
        { line: 'bs.cash', value: v.gap * (v.before - v.after), note: 'No tax is refunded. The company will pay less in later years, as the gap closes.' },
        { line: 'is.taxDeferred', value: v.gap * (v.before - v.after), note: 'The company owes less than it thought, so tax expense goes down.' },
      ],
      still: () => ({ 'is.taxCurrent': 'This is about tax already put off. This year’s bill is a separate matter.', 'bs.cash': 'Nothing is refunded. The company will pay less later.' }),
    }],
  }),

  event({
    id: 'taxes-owed', group, name: 'Owes tax at year end, pays it later', level: 2, skill: 'acct.accrual',
    inputs: [money('profit', 'December profit', 40, 20, 100, 10), TAXED],
    stages: [
      {
        name: 'Year end',
        ask: (v) => `In December a consulting firm earns ${$(v.profit)} of extra revenue, paid on the spot, with no extra costs. The tax on it, at ${pct(v.tax)}, is due in April. What do the December statements show?`,
        entry: (v) => ({ postings: [dr('cash', v.profit), cr('revenue', v.profit)], tax: { rate: v.tax, owed: true } }),
        why: (v, c) => ({
          'is.revenue': `The work was done in December, so all ${$(v.profit)} counts this year.`,
          'is.taxCurrent': `The tax belongs to the year the profit was made: ${pct(v.tax)} of ${$(v.profit)} is ${$(c.tax)}, even though it is paid in April.`,
          'cf.taxesPayable': `The ${$(c.tax)} of tax came off net income and has not been paid, so it goes back.`,
          'bs.taxesPayable': `The company owes the tax office ${$(c.tax)} until April.`,
        }),
        say: (v, c) => `Revenue is up ${$(v.profit)}, and the tax on it belongs to the same year, so net income is ${by(c.ni)}. The tax has not been paid yet. On the cash flow statement I add back the ${$(c.tax)} the company still owes, so cash is up the full ${$(c.cash)}. On the balance sheet, cash is ${by(c.cash)}. On the other side, taxes payable are up ${$(c.tax)} and retained earnings are ${by(c.ni)}, so it balances. In April that ${$(c.tax)} goes out.`,
        slips: (v) => [
          { line: 'bs.cash', value: v.profit * (1 - v.tax), note: 'The tax is not due until April, so all the cash is still there in December.' },
          { line: 'bs.dtl', value: v.profit * v.tax, note: 'Tax that is due in a few months is taxes payable. Deferred tax is for gaps between the books and the tax return.' },
        ],
        still: () => ({ 'bs.dtl': 'The books and the tax return agree on this year’s profit. The bill just has not been paid yet.', 'is.taxDeferred': 'The books and the tax return agree, so nothing is deferred.' }),
      },
      {
        name: 'The tax is paid',
        ask: (v) => `In April a firm pays the ${$(v.profit * v.tax)} of tax it owed on last December’s profit. What moves?`,
        entry: (v) => ({ postings: [dr('taxesPayable', v.profit * v.tax), cr('cash', v.profit * v.tax)] }),
        why: (v) => ({ 'cf.taxesPayable': `The tax came off last year’s profit, so it is not in this year’s net income. Paying it now uses ${$(v.profit * v.tax)} of cash.` }),
        say: (v) => `Nothing happens on the income statement, because the tax was charged in December with the profit it came from. On the cash flow statement, taxes payable fall by ${$(v.profit * v.tax)}, and that takes ${$(v.profit * v.tax)} out of cash from operations. On the balance sheet, cash is down ${$(v.profit * v.tax)} and taxes payable are down ${$(v.profit * v.tax)}, so both sides shrink by the same amount.`,
        slips: (v) => [{ line: 'is.taxCurrent', value: v.profit * v.tax, note: 'That tax was charged in December. Paying it later is not a second expense.' }],
        still: () => ({ 'is.taxDeferred': 'The books and the tax return agreed on this bill, so none of it was deferred.', 'bs.dtl': 'This was an ordinary bill that came due. Deferred tax is for years when the books and the tax return disagree.', 'is.taxCurrent': 'The tax was charged in December, with the profit it came from.', 'bs.retained': 'The tax came off profit in December.' }),
      },
    ],
  }),

  event({
    id: 'fine-not-deductible', group, name: 'Pays a fine that is not deductible', level: 2, skill: 'acct.tax',
    inputs: [money('amount', 'Fine', 10, 2, 50, 2), TAX],
    stages: [{
      ask: (v) => `A company pays ${a($(v.amount))} government fine in cash. Fines are not deductible. The tax rate is ${pct(v.tax)}. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('sga', v.amount), cr('cash', v.amount)], tax: { rate: v.tax, taxable: 0 } }),
      why: (v) => ({ 'is.sga': `A fine is a cost of the year, so the whole ${$(v.amount)} comes off now.`, 'is.netIncome': `The fine is not deductible, so no tax is saved and net income is down the full ${$(v.amount)}.` }),
      say: (v) => `Pre-tax income is down ${$(v.amount)}. The tax return ignores the fine, so there is no tax saving, and net income is down the full ${$(v.amount)} too. It was paid in cash, so there is nothing to add back, and cash is down ${$(v.amount)}. On the balance sheet, cash and retained earnings are both down ${$(v.amount)}. Nothing is deferred either, because the company will never get to deduct it. Tax now takes a larger share of a smaller profit.`,
      slips: (v) => [
        { line: 'is.netIncome', value: -v.amount * (1 - v.tax), note: 'You took a tax saving. Fines are not deductible, so the tax bill stays where it was.' },
        { line: 'bs.dta', value: v.amount * v.tax, note: 'A deferred tax asset is for a deduction that comes later. This one never comes.' },
      ],
      still: () => ({ 'is.taxCurrent': 'The tax return ignores the fine, so the bill stays where it was.', 'bs.dta': 'The deduction never comes, now or later, so there is nothing to store.' }),
    }],
  }),

  event({
    id: 'tax-credit', group, name: 'Earns a tax credit', level: 2, skill: 'acct.tax',
    inputs: [money('amount', 'Tax credit', 5, 1, 20, 1), TAXED],
    stages: [{
      ask: (v) => `A company earns ${a($(v.amount))} tax credit for its research, fully usable this year and worth its full amount, and uses it on this year’s tax bill. The tax rate is ${pct(v.tax)}. What does the credit do to the three statements, and how is it different from ${a($(v.amount))} deduction?`,
      entry: (v) => ({ postings: [dr('cash', v.amount), cr('taxCurrent', v.amount)] }),
      why: (v) => ({ 'is.taxCurrent': `A credit comes straight off the tax bill, so the company pays ${$(v.amount)} less.`, 'is.netIncome': `Pre-tax income is the same and tax is down ${$(v.amount)}, so net income is up ${$(v.amount)}.` }),
      say: (v) => `A credit comes off the tax bill itself, dollar for dollar. Pre-tax income does not change. Tax is down ${$(v.amount)}, so net income is up ${$(v.amount)}, and since the company pays that much less, cash is up ${$(v.amount)} as well. On the balance sheet, cash and retained earnings are both up ${$(v.amount)}. ${A($(v.amount))} deduction is worth less. It only lowers taxable income, so at ${a(pct(v.tax))} tax rate it would save ${$(v.amount * v.tax)}.`,
      slips: (v) => [
        { line: 'is.netIncome', value: v.amount * v.tax, note: 'That is what a deduction would save. A credit comes off the bill in full.' },
        { line: 'is.preTax', value: v.amount, note: 'The credit lowers tax. Income before tax is the same.' },
      ],
      still: () => ({ 'is.rd': 'The research was already in the numbers. This is only the credit for it.', 'is.otherIncome': 'The credit lowers the tax bill, so it shows up in tax expense.', 'bs.dta': 'The credit is used right away, so none is left for later.' }),
    }],
  }),
];
