/** Capital spending and depreciation: things that are paid for once and used for years. */
import { $, a, by, cr, dr, event, money, pct, rate, TAX, TAXED, years, type EventKind } from './kit';

const group = 'Capital spending and depreciation';

export const CAPITAL: EventKind[] = [
  event({
    id: 'depreciation-up', group, name: 'Depreciation goes up', level: 1, skill: 'acct.link',
    inputs: [money('amount', 'Extra depreciation', 10, 2, 50, 2), TAX],
    stages: [{
      ask: (v) => `Depreciation goes up by ${$(v.amount)}. The tax rate is ${pct(v.tax)}. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('depreciation', v.amount), cr('ppe', v.amount, 'da')], tax: v.tax }),
      why: (v) => ({
        'is.depreciation': `Another ${$(v.amount)} of what the equipment cost is charged to this year.`,
        'cf.da': `Depreciation is an expense that uses no cash, so the full ${$(v.amount)} goes back.`,
        'bs.ppe': `Another ${$(v.amount)} of the equipment has been used up, so PP&E is carried at ${$(v.amount)} less.`,
      }),
      say: (v, c) => `Pre-tax income is down ${$(v.amount)}, and at ${a(pct(v.tax))} tax rate net income is ${by(c.ni)}. On the cash flow statement I start with that and add back the full ${$(v.amount)}, because depreciation uses no cash, so cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)} and PP&E is down ${$(v.amount)}, so assets are ${by(c.assets)}. Retained earnings are ${by(c.ni)} too, and it balances. ${c.cash ? 'Cash is up only because the expense saved tax.' : 'With no tax to save, cash does not move.'}`,
      slips: (v) => [
        { line: 'cf.da', value: -v.amount, note: `You took it off a second time. It already lowered net income, and no cash left, so it goes back as +${$(v.amount)}.` },
        { line: 'is.ebitda', value: -v.amount, note: 'Depreciation comes off below EBITDA. The name says it: earnings before interest, taxes, depreciation and amortization.' },
        { line: 'cf.capex', value: -v.amount, note: 'Capital spending happened when the equipment was bought. Depreciation spreads that cost out later.' },
      ],
      still: () => ({ 'is.ebitda': 'EBITDA is measured before depreciation, so it does not move.', 'cf.capex': 'The equipment was paid for when it was bought. Nothing is bought now.' }),
    }],
  }),

  event({
    id: 'buys-factory', group, name: 'Buys a factory with cash', level: 1, skill: 'acct.da',
    inputs: [money('cost', 'Cost of the factory', 100, 20, 200, 20), years('life', 'Years it lasts', 10, 5, 20, 5), TAX],
    stages: [
      {
        name: 'The day it is bought',
        ask: (v) => `A company buys ${a($(v.cost))} factory with cash today. Walk me through the three statements.`,
        entry: (v) => ({ postings: [dr('ppe', v.cost, 'capex'), cr('cash', v.cost)] }),
        why: (v) => ({ 'cf.capex': `The factory cost ${$(v.cost)} of cash, and it will be used for years, so this is capital spending.`, 'bs.ppe': `The factory goes on the books at the ${$(v.cost)} it cost.` }),
        say: (v) => `Nothing happens on the income statement today, because a factory that will be used for years is an asset. Its cost reaches the income statement later, as depreciation. On the cash flow statement, ${$(v.cost)} goes out under investing as capital spending. On the balance sheet, cash is down ${$(v.cost)} and PP&E is up ${$(v.cost)}. Total assets do not change, and neither does the other side.`,
        slips: (v) => [
          { line: 'is.netIncome', value: -v.cost, note: 'Capital spending is not an expense. The factory goes on the balance sheet, and its cost comes through later as depreciation.' },
          { line: 'cf.cfo', value: -v.cost, note: 'Buying a factory is investing. Cash from operations does not move.' },
        ],
        still: () => ({ 'is.depreciation': 'The factory has only just been bought. Depreciation starts as it is used.', 'is.netIncome': 'Buying an asset is not an expense, so net income does not move today.' }),
      },
      {
        name: 'One year on',
        ask: (v) => `A company paid ${$(v.cost)} in cash for a factory a year ago. It will last ${v.life} years and be worth nothing at the end. The tax rate is ${pct(v.tax)}. What does the first year of using it do to the three statements?`,
        entry: (v) => ({ postings: [dr('depreciation', v.cost / v.life), cr('ppe', v.cost / v.life, 'da')], tax: v.tax }),
        why: (v) => ({
          'is.depreciation': `${$(v.cost)} spread evenly over ${v.life} years is ${$(v.cost / v.life)} a year.`,
          'cf.da': `The cash for the factory went out last year, so this year’s ${$(v.cost / v.life)} of depreciation goes back.`,
          'bs.ppe': `One year of ${v.life} is used up, so the factory is carried at ${$(v.cost / v.life)} less.`,
        }),
        say: (v, c) => `Depreciation is ${$(v.cost)} over ${v.life} years, or ${$(v.cost / v.life)} a year, so net income is ${by(c.ni)}. On the cash flow statement I add back the full ${$(v.cost / v.life)}, because the cash went out when the factory was bought. Cash is ${by(c.cash)}${c.cash ? ', which is the tax saved' : ''}. On the balance sheet, cash is ${by(c.cash)}, PP&E is down ${$(v.cost / v.life)}, and retained earnings are ${by(c.ni)}, so both sides are ${by(c.assets)}.`,
        slips: (v) => [
          { line: 'cf.capex', value: -v.cost, note: 'That happened last year, when the factory was bought. This year only depreciation moves.' },
          { line: 'is.depreciation', value: v.cost, note: `That is the whole factory. It lasts ${v.life} years, so one year is ${$(v.cost / v.life)}.` },
        ],
        still: () => ({ 'cf.capex': 'The factory was paid for last year.', 'is.ebitda': 'EBITDA is measured before depreciation, so it does not move.' }),
      },
    ],
  }),

  event({
    id: 'capex-and-depreciation', group, name: 'Buys equipment and depreciates in the same year', level: 2, skill: 'acct.da',
    inputs: [money('capex', 'Spent on equipment', 30, 20, 80, 5), money('depreciation', 'Depreciation', 12, 4, 16, 4), TAX],
    stages: [{
      ask: (v) => `In one year a company spends ${$(v.capex)} of cash on equipment and records ${$(v.depreciation)} of depreciation on everything it owns. The tax rate is ${pct(v.tax)}. What do those two do to the statements, and where does PP&E end up?`,
      entry: (v) => ({ postings: [dr('ppe', v.capex, 'capex'), cr('cash', v.capex), dr('depreciation', v.depreciation), cr('ppe', v.depreciation, 'da')], tax: v.tax }),
      why: (v) => ({
        'is.depreciation': `The year’s share of what all the equipment cost is ${$(v.depreciation)}.`,
        'cf.da': `Depreciation uses no cash, so the full ${$(v.depreciation)} goes back.`,
        'bs.ppe': `New equipment adds ${$(v.capex)} and depreciation takes off ${$(v.depreciation)}, so PP&E is up ${$(v.capex - v.depreciation)}.`,
      }),
      say: (v, c) => `Only the depreciation touches the income statement, so pre-tax income is down ${$(v.depreciation)} and net income is ${by(c.ni)}. On the cash flow statement I add the ${$(v.depreciation)} back, so operations are ${by(c.of('cf.cfo'))}, and ${$(v.capex)} goes out under investing. Cash is ${by(c.cash)}. On the balance sheet, PP&E goes up by the ${$(v.capex)} spent and down by the ${$(v.depreciation)} used up, so it is up ${$(v.capex - v.depreciation)}. Retained earnings are ${by(c.ni)}.`,
      slips: (v) => [
        { line: 'bs.ppe', value: v.capex, note: `You stopped halfway. Depreciation takes ${$(v.depreciation)} off PP&E in the same year.` },
        { line: 'is.preTax', value: -(v.capex + v.depreciation), note: `The ${$(v.capex)} is capital spending, and that never comes off income directly. Only the ${$(v.depreciation)} of depreciation does.` },
      ],
      still: () => ({ 'is.ebitda': 'Capital spending is not an expense, and depreciation comes off below EBITDA.', 'cf.debtIssued': 'The equipment was bought with the company’s own cash.' }),
    }],
  }),

  event({
    id: 'factory-with-debt', group, name: 'Borrows to buy a factory', level: 2, skill: 'acct.link',
    inputs: [money('cost', 'Cost of the factory', 100, 50, 200, 50), rate('rate', 'Interest rate', 0.1, 0.04, 0.12, 0.01), years('life', 'Years it lasts', 10, 5, 20, 5), TAX],
    stages: [
      {
        name: 'Day one',
        ask: (v) => `A company borrows ${$(v.cost)} at ${pct(v.rate)} and buys a factory with it. What happens on the three statements on day one?`,
        entry: (v) => ({ postings: [dr('ppe', v.cost, 'capex'), cr('debt', v.cost, 'debtIssued')] }),
        why: (v) => ({ 'cf.capex': `The factory cost ${$(v.cost)} of cash.`, 'cf.debtIssued': `The lender handed over ${$(v.cost)}, which paid for the factory.`, 'bs.ppe': `The factory goes on the books at the ${$(v.cost)} it cost.` }),
        say: (v) => `Nothing happens on the income statement on day one. No interest has built up and the factory has not been used. On the cash flow statement, ${$(v.cost)} goes out under investing for the factory and ${$(v.cost)} comes in under financing from the loan, so cash does not change. On the balance sheet, PP&E is up ${$(v.cost)} on one side and debt is up ${$(v.cost)} on the other, so it balances.`,
        slips: (v) => [
          { line: 'is.interestExpense', value: v.cost * v.rate, note: 'That is the first year of interest. On day one none has built up.' },
          { line: 'bs.cash', value: -v.cost, note: 'The loan brought in as much as the factory cost, so cash ends up where it started.' },
        ],
        still: () => ({ 'is.interestExpense': 'The loan was only just taken out, so no interest has built up.', 'is.depreciation': 'The factory has not been used yet.' }),
      },
      {
        name: 'One year on',
        ask: (v) => `A year ago a company borrowed ${$(v.cost)} at ${pct(v.rate)} to buy a factory that lasts ${v.life} years. It has paid the first year of interest in cash and none of the loan. The tax rate is ${pct(v.tax)}. What did the year do to the three statements?`,
        entry: (v) => ({ postings: [dr('depreciation', v.cost / v.life), cr('ppe', v.cost / v.life, 'da'), dr('interestExpense', v.cost * v.rate), cr('cash', v.cost * v.rate)], tax: v.tax }),
        why: (v) => ({
          'is.depreciation': `${$(v.cost)} spread over ${v.life} years is ${$(v.cost / v.life)} a year.`,
          'is.interestExpense': `${pct(v.rate)} of ${$(v.cost)} is ${$(v.cost * v.rate)}.`,
          'cf.da': `Depreciation used no cash, so ${$(v.cost / v.life)} goes back. The interest was paid, so it stays out.`,
          'bs.ppe': `One year of ${v.life} is used up, so the factory is carried at ${$(v.cost / v.life)} less.`,
        }),
        say: (v, c) => `Two costs show up: ${$(v.cost / v.life)} of depreciation and ${$(v.cost * v.rate)} of interest. Pre-tax income is down ${$(-c.pre)} and net income is ${by(c.ni)}. On the cash flow statement I add back the depreciation but not the interest, because the interest was paid in cash. Cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)} and PP&E is down ${$(v.cost / v.life)}. Debt has not moved, and retained earnings are ${by(c.ni)}, so both sides are ${by(c.assets)}.`,
        slips: (v) => [
          { line: 'cf.da', value: v.cost / v.life + v.cost * v.rate, note: `The interest was paid in cash, so it does not go back. Only the ${$(v.cost / v.life)} of depreciation does.` },
          { line: 'bs.debt', value: v.cost * v.rate, note: 'Interest that is paid does not add to the loan. It would only do that if it were left unpaid.' },
        ],
        still: () => ({ 'bs.debt': 'None of the loan was paid back, and the interest was paid in full.', 'cf.debtRepaid': 'Interest is not repayment. The loan itself has not been touched.' }),
      },
      {
        name: 'The factory fails and the loan is due',
        ask: (v) => `A year after a company bought a factory with ${a($(v.cost))} loan, the factory breaks down for good. It is on the books at ${$(v.cost - v.cost / v.life)}. The company writes it off and pays back the whole loan. Say the write-off is deductible now at ${pct(v.tax)}. Walk me through it.`,
        entry: (v) => { const left = v.cost - v.cost / v.life; return { postings: [dr('writeDowns', left), cr('ppe', left, 'writeDowns'), dr('debt', v.cost, 'debtRepaid'), cr('cash', v.cost)], tax: v.tax }; },
        why: (v) => ({
          'is.writeDowns': `The factory is worth nothing now, so the ${$(v.cost - v.cost / v.life)} left on the books is charged at once.`,
          'cf.writeDowns': `Writing the factory off used no cash, so the ${$(v.cost - v.cost / v.life)} goes back.`,
          'cf.debtRepaid': `The lender gets its ${$(v.cost)} back, whatever happened to the factory.`,
          'bs.ppe': `The factory was on the books at ${$(v.cost - v.cost / v.life)}, and now it is at zero.`,
        }),
        say: (v, c) => `The write-off is ${$(-c.pre)}, so net income is ${by(c.ni)}. On the cash flow statement I add back the ${$(-c.pre)}, because it used no cash, so operations are ${by(c.of('cf.cfo'))}. Then the loan takes ${$(v.cost)} out under financing, and cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)} and PP&E is down ${$(-c.pre)}. Debt is down ${$(v.cost)} and retained earnings are ${by(c.ni)}, so both sides are ${by(c.assets)}.`,
        slips: (v) => [
          { line: 'is.writeDowns', value: v.cost, note: `One year of depreciation is already gone, so only ${$(v.cost - v.cost / v.life)} is left to write off.` },
          { line: 'is.netIncome', value: -(v.cost + (v.cost - v.cost / v.life)) * (1 - v.tax), note: 'You charged the loan to the income statement. Paying back what was borrowed is not an expense.' },
        ],
        still: () => ({ 'cf.saleProceeds': 'The factory was written off. Nobody bought it.', 'is.interestExpense': 'Paying back the loan itself is not interest.' }),
      },
    ],
  }),

  event({
    id: 'equipment-unpaid', group, name: 'Equipment arrives before the bill is paid', level: 3, skill: 'acct.cf',
    inputs: [money('amount', 'Equipment', 30, 10, 100, 10)],
    stages: [
      {
        name: 'The equipment arrives',
        ask: (v) => `Equipment costing ${$(v.amount)} is delivered on the last day of the year. The bill is due next month. What do the year-end statements show? Be careful with the cash flow statement.`,
        entry: (v) => ({ postings: [dr('ppe', v.amount, 'none'), cr('payables', v.amount, 'none')] }),
        why: (v) => ({ 'bs.ppe': `The company owns the equipment, so it goes on the books at ${$(v.amount)}.`, 'bs.payables': `The company owes the seller ${$(v.amount)}.` }),
        say: (v) => `On the balance sheet, PP&E is up ${$(v.amount)} and accounts payable are up ${$(v.amount)}. No cash has moved, so the cash flow statement shows nothing at all: no capital spending, and no increase in payables. That is the catch. This bill is for equipment, so it must not make cash from operations look better. A note to the statements lists it instead. The income statement does not move, because the equipment has not been used.`,
        slips: (v) => [
          { line: 'cf.capex', value: -v.amount, note: 'No cash has been paid yet. It becomes capital spending when the bill is paid.' },
          { line: 'cf.payables', value: v.amount, note: 'That line is for bills from running the business. This one is for equipment, so it stays off the cash flow statement until it is paid.' },
        ],
        still: () => ({ 'cf.capex': 'The bill has not been paid, so no cash has gone into equipment.', 'cf.payables': 'This bill is for equipment, so it does not belong in cash from operations.' }),
      },
      {
        name: 'The bill is paid',
        ask: (v) => `In January a company pays ${a($(v.amount))} bill for equipment that was delivered in December. Where does the payment show up?`,
        entry: (v) => ({ postings: [dr('payables', v.amount, 'capex'), cr('cash', v.amount)] }),
        why: (v) => ({ 'cf.capex': `The ${$(v.amount)} is the price of equipment, so it counts as capital spending now that it is paid.`, 'bs.payables': `The company has settled the ${$(v.amount)} it owed for the equipment.` }),
        say: (v) => `Now the cash goes out, and it counts as capital spending under investing, even though it is payables that fall on the balance sheet. Cash from operations does not move, because the bill was for equipment. On the balance sheet, cash is down ${$(v.amount)} and accounts payable are down ${$(v.amount)}. PP&E went up in December, when the equipment came, so it stays where it is. Net income does not change.`,
        slips: (v) => [
          { line: 'cf.payables', value: -v.amount, note: 'The bill was for equipment, so paying it is investing.' },
          { line: 'bs.ppe', value: v.amount, note: 'The equipment went on the books in December, when it arrived.' },
        ],
        still: () => ({ 'cf.payables': 'The bill was for equipment, so paying it is investing.', 'bs.ppe': 'The equipment went on the books in December, when it arrived.' }),
      },
    ],
  }),

  event({
    id: 'capitalized-interest', group, name: 'Pays interest while a plant is being built', level: 3, skill: 'acct.debt',
    inputs: [money('cost', 'Borrowed and spent on the plant', 200, 100, 400, 100), rate('rate', 'Interest rate', 0.1, 0.05, 0.1, 0.01), years('life', 'Years it lasts', 10, 10, 20, 5), TAX],
    stages: [
      {
        name: 'While it is being built',
        ask: (v) => `Before this year began, a company had borrowed ${$(v.cost)} at ${pct(v.rate)} and spent all of it on a plant. Construction continued all year. This year it pays the interest in cash. The tax return treats the interest the way the books do. How does it show up on the three statements?`,
        entry: (v) => ({ postings: [dr('ppe', v.cost * v.rate, 'capex'), cr('cash', v.cost * v.rate)] }),
        why: (v) => ({
          'cf.capex': `The ${$(v.cost * v.rate)} of interest is part of the cost of the plant, so it goes out as capital spending.`,
          'bs.ppe': `The plant now carries ${$(v.cost * v.rate)} of interest as part of its cost.`,
        }),
        say: (v) => `Interest paid while a plant is being built is part of what the plant costs. ${pct(v.rate)} of ${$(v.cost)} is ${$(v.cost * v.rate)}, and it goes into PP&E, so interest expense does not move. On the cash flow statement it counts as capital spending, under investing. On the balance sheet, cash is down ${$(v.cost * v.rate)} and PP&E is up ${$(v.cost * v.rate)}, so total assets stay the same. The income statement sees it later, as slightly higher depreciation every year.`,
        slips: (v) => [
          { line: 'is.interestExpense', value: v.cost * v.rate, note: 'That is right once the plant is running. While it is being built, the interest is part of what it costs.' },
          { line: 'cf.cfo', value: -v.cost * v.rate, note: 'Interest usually runs through operations. This interest is part of the plant, so it goes out under investing.' },
        ],
        still: () => ({ 'is.interestExpense': 'The interest is part of the cost of the plant until the plant is ready to use.', 'is.depreciation': 'The plant is not in use yet, so depreciation has not started.' }),
      },
      {
        name: 'The first year it runs',
        ask: (v) => `The plant is finished and runs for its first year. It is on the books at ${$(v.cost * (1 + v.rate))}, which is ${$(v.cost)} of building work and ${$(v.cost * v.rate)} of interest paid during construction. It lasts ${v.life} years. The company still owes ${$(v.cost)} at ${pct(v.rate)}, and the tax rate is ${pct(v.tax)}. What does the plant do to this year’s statements?`,
        entry: (v) => {
          const used = (v.cost * (1 + v.rate)) / v.life, interest = v.cost * v.rate;
          return { postings: [dr('depreciation', used), cr('ppe', used, 'da'), dr('interestExpense', interest), cr('cash', interest)], tax: v.tax };
        },
        why: (v, c) => ({
          'is.depreciation': `The full ${$(v.cost * (1 + v.rate))}, interest included, is spread over ${v.life} years: ${$(c.of('is.depreciation'))} a year.`,
          'is.interestExpense': `The plant is running, so this year’s ${$(v.cost * v.rate)} of interest is an ordinary expense.`,
          'cf.da': `Depreciation used no cash, so ${$(c.of('is.depreciation'))} goes back. The interest was paid, so it stays out.`,
          'bs.ppe': `One year of ${v.life} is used up, so the plant is carried at ${$(c.of('is.depreciation'))} less.`,
        }),
        say: (v, c) => `Now that the plant is running, interest is an expense again: ${$(v.cost * v.rate)}. Depreciation is ${$(v.cost * (1 + v.rate))} over ${v.life} years, or ${$(c.of('is.depreciation'))}, so the interest from the building year comes through a little at a time. Pre-tax income is down ${$(-c.pre)} and net income is ${by(c.ni)}. I add back the depreciation, so cash is ${by(c.cash)}. On the balance sheet, PP&E is down ${$(c.of('is.depreciation'))} and retained earnings are ${by(c.ni)}.`,
        slips: (v) => [{ line: 'is.depreciation', value: v.cost / v.life, note: `You left out the interest paid during construction. It is part of the plant’s cost, so depreciate all ${$(v.cost * (1 + v.rate))}.` }],
        still: () => ({ 'cf.capex': 'The plant is finished, so nothing more is being built.', 'bs.debt': 'The interest was paid and none of the loan was, so debt stays the same.' }),
      },
    ],
  }),

  event({
    id: 'capitalized-software', group, name: 'Builds software for its own use', level: 2, skill: 'acct.da',
    inputs: [money('amount', 'Cost of building it', 30, 15, 90, 15), years('life', 'Years it lasts', 3, 3, 5, 1), TAX],
    stages: [
      {
        name: 'The year it is built',
        ask: (v) => `A company pays its engineers ${$(v.amount)} of eligible development cost, after the point when US rules require capitalization and with no training included, to build software that it will use itself for ${v.life} years. It puts that cost on the balance sheet, and the tax return follows the books. Walk me through the year it is built.`,
        entry: (v) => ({ postings: [dr('intangibles', v.amount, 'capex'), cr('cash', v.amount)] }),
        why: (v) => ({ 'cf.capex': `The ${$(v.amount)} built something the company will use for ${v.life} years, so it counts as capital spending.`, 'bs.intangibles': `The software is an asset that cannot be touched, carried at the ${$(v.amount)} it cost to build.` }),
        say: (v) => `The software will be used for ${v.life} years, so its cost goes on the balance sheet and is spread over them. The income statement does not move this year, even though engineers were paid. On the cash flow statement, ${$(v.amount)} goes out under investing. On the balance sheet, cash is down ${$(v.amount)} and intangible assets are up ${$(v.amount)}, so total assets stay the same. Research into something new would be different: under US rules that is an expense right away.`,
        slips: (v) => [
          { line: 'is.rd', value: v.amount, note: 'Research is an expense right away. Building software the company will use itself goes on the balance sheet.' },
          { line: 'bs.ppe', value: v.amount, note: 'That is allowed, and many US companies report software they built in PP&E. Our statements keep it with intangible assets.' },
        ],
        still: () => ({ 'is.rd': 'The company is building something it will use itself, so the cost goes on the balance sheet. Research would be an expense.', 'is.amortization': 'The software is still being built. Amortization starts when it is put to use.' }),
      },
      {
        name: 'The first year it is used',
        ask: (v) => `A company built software for ${$(v.amount)} and put the cost on the balance sheet. It is now in use and will last ${v.life} years. The tax return follows the books, at ${pct(v.tax)}. What does the first year of using it do?`,
        entry: (v) => ({ postings: [dr('amortization', v.amount / v.life), cr('intangibles', v.amount / v.life, 'da')], tax: v.tax }),
        why: (v) => ({
          'is.amortization': `${$(v.amount)} spread over ${v.life} years is ${$(v.amount / v.life)} a year.`,
          'cf.da': `The engineers were paid while it was being built, so this year’s ${$(v.amount / v.life)} used no cash and goes back.`,
          'bs.intangibles': `One year of ${v.life} is used up, so the software is carried at ${$(v.amount / v.life)} less.`,
        }),
        say: (v, c) => `Amortization works like depreciation, for assets you cannot touch. ${$(v.amount)} over ${v.life} years is ${$(v.amount / v.life)} a year, so net income is ${by(c.ni)}. The engineers were paid when it was built, so on the cash flow statement I add back the full ${$(v.amount / v.life)}, and cash is ${by(c.cash)}${c.cash ? ' from the tax saved' : ''}. On the balance sheet, cash is ${by(c.cash)}, intangible assets are down ${$(v.amount / v.life)}, and retained earnings are ${by(c.ni)}.`,
        slips: (v) => [{ line: 'is.ebitda', value: -v.amount / v.life, note: 'Amortization comes off below EBITDA, just like depreciation.' }],
        still: () => ({ 'is.ebitda': 'EBITDA is measured before amortization, so it does not move.', 'is.depreciation': 'Depreciation is for things you can touch. Software is amortized.' }),
      },
    ],
  }),

  event({
    id: 'capitalize-instead', group, name: 'Stops expensing a cost and capitalizes it', level: 3, skill: 'acct.qoe',
    inputs: [money('amount', 'Yearly software work', 30, 15, 90, 15), years('life', 'Years it is spread over', 3, 3, 5, 1), TAX],
    stages: [{
      ask: (v) => `A company used to expense ${$(v.amount)} of software work a year as R&D. This year the work is eligible development cost that meets the criteria for capitalization, so it goes on the balance sheet and is spread over ${v.life} years, starting now. It spends the same cash. The tax rate is ${pct(v.tax)} and the tax return follows the books. How do this year’s statements look different?`,
      entry: (v) => ({ postings: [dr('intangibles', v.amount, 'capex'), cr('rd', v.amount), dr('amortization', v.amount / v.life), cr('intangibles', v.amount / v.life, 'da')], tax: v.tax }),
      why: (v) => ({
        'is.rd': `The ${$(v.amount)} of software work is no longer charged to R&D.`,
        'is.amortization': `One of ${v.life} years of the ${$(v.amount)} is charged: ${$(v.amount / v.life)}.`,
        'cf.da': `The ${$(v.amount / v.life)} of amortization uses no cash itself, so it goes back.`,
        'cf.capex': `The same ${$(v.amount)} still goes out. It has moved from operations down to investing.`,
        'bs.intangibles': `The software goes on at ${$(v.amount)} and loses ${$(v.amount / v.life)} in the first year.`,
      }),
      say: (v, c) => `R&D is down ${$(v.amount)} and amortization is up ${$(v.amount / v.life)}, so EBITDA is up ${$(v.amount)} and net income is ${by(c.ni)}. Cash from operations is ${by(c.of('cf.cfo'))}, but capital spending is up ${$(v.amount)}, so cash is ${by(c.cash)}${c.cash ? ', all of it extra tax' : ''}. On the balance sheet, intangible assets are up ${$(c.of('bs.intangibles'))}. Nothing about the business changed. That is why I look at what a company capitalizes before I trust its EBITDA.`,
      slips: (v) => [
        { line: 'is.ebitda', value: v.amount - v.amount / v.life, note: `Amortization comes off below EBITDA, so EBITDA is up by the whole ${$(v.amount)}.` },
        { line: 'cf.change', value: v.amount * (1 - v.tax), note: 'The company spends exactly the same cash as before. The only real change is that it pays more tax.' },
      ],
      still: () => ({ 'bs.ppe': 'Our statements keep software with intangible assets.' }),
    }],
  }),

  event({
    id: 'longer-life', group, name: 'Decides its equipment will last longer', level: 3, skill: 'acct.tax',
    inputs: [money('book', 'Equipment on the books', 120, 60, 240, 60), years('before', 'Years left, old plan', 5, 4, 6, 1), years('after', 'Years left, new plan', 10, 10, 20, 5), TAXED],
    stages: [{
      ask: (v) => `Equipment is on the books at ${$(v.book)}. The company planned to depreciate it over ${v.before} more years and now decides it will last ${v.after}. The tax return does not change: assume its tax basis equals the book value at the start, and it keeps its original schedule. The tax rate is ${pct(v.tax)}. What happens to this year’s statements?`,
      entry: (v) => { const less = v.book / v.before - v.book / v.after; return { postings: [dr('ppe', less, 'da'), cr('depreciation', less)], tax: { rate: v.tax, taxable: 0, gap: 'dtl' } }; },
      why: (v, c) => ({
        'is.depreciation': `The yearly charge drops from ${$(v.book / v.before)} to ${$(v.book / v.after)}.`,
        'is.taxDeferred': `The tax return has not changed, so the ${$(c.tax)} of tax on the extra profit is for a later year.`,
        'cf.da': `Depreciation is ${$(c.pre)} lower, so there is ${$(c.pre)} less to add back.`,
        'cf.deferredTax': `The extra ${$(c.tax)} of tax expense was not paid, so it goes back.`,
        'bs.ppe': `Less has been charged, so the equipment is carried at ${$(c.pre)} more.`,
        'bs.dtl': `The tax return will run out of depreciation before the books do, and the ${$(c.tax)} comes due then.`,
      }),
      say: (v, c) => `Depreciation is down ${$(c.pre)}, so pre-tax income is up ${$(c.pre)} and net income is ${by(c.ni)}. No cash moves. The tax return has not changed, so the extra tax expense is deferred. On the cash flow statement, the higher net income, the smaller add-back and the deferred tax come to zero. On the balance sheet, PP&E is up ${$(c.pre)}, the deferred tax liability is up ${$(c.tax)} and retained earnings are ${by(c.ni)}. Profit is up because somebody changed an estimate.`,
      slips: (v, c) => [
        { line: 'is.taxCurrent', value: c.tax, note: 'The tax return uses its own schedule, and that did not change. The extra tax is deferred.' },
        { line: 'bs.cash', value: -c.tax, note: 'That would be right if the tax return followed the books. It uses its own schedule, so no extra tax is paid now.' },
      ],
      still: () => ({ 'is.taxCurrent': 'The tax return uses its own schedule, and that did not change.', 'bs.cash': 'Changing an estimate moves no money.', 'cf.capex': 'Nothing new was bought.' }),
    }],
  }),
];
