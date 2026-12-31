/** Debt and interest: borrowing, paying for the money, and the odd ways a loan can end. */
import { many } from '~/core/fmt';
import { $, a, by, cr, dr, event, money, pct, rate, TAX, years, type EventKind, type Values } from './kit';

const group = 'Debt and interest';
/** What the floating loan costs before rates go up. */
const OLD_RATE = 0.06;
/** What the books have not charged yet of the fee for a loan, one year after it was taken. */
const feeLeft = (v: Values): number => v.amount * v.fee * (1 - 1 / v.life);

export const DEBT: EventKind[] = [
  event({
    id: 'loan-life', group, name: 'Borrows, pays interest, repays', level: 1, skill: 'acct.debt',
    inputs: [money('amount', 'Loan', 100, 50, 500, 50), rate('rate', 'Interest rate', 0.08, 0.04, 0.12, 0.01), TAX],
    stages: [
      {
        name: 'Borrows the money',
        ask: (v) => `A company borrows ${$(v.amount)} at ${pct(v.rate)} and keeps the cash for now. Walk me through the three statements on the day it borrows.`,
        entry: (v) => ({ postings: [dr('cash', v.amount), cr('debt', v.amount, 'debtIssued')] }),
        why: (v) => ({ 'bs.debt': `The company now owes its lenders ${$(v.amount)}.` }),
        say: (v) => `Nothing happens on the income statement. Borrowed money is not revenue, because it has to be paid back. On the cash flow statement, ${$(v.amount)} comes in under financing. On the balance sheet, cash is up ${$(v.amount)} and debt is up ${$(v.amount)}, so both sides grow by the same amount. The income statement will see the loan only through interest, as time passes.`,
        slips: (v) => [
          { line: 'is.revenue', value: v.amount, note: 'Money that has to be paid back is not revenue. It goes straight to the balance sheet as debt.' },
          { line: 'cf.cfo', value: v.amount, note: 'Cash from lenders is financing. Operations are only what the business itself brings in.' },
          { line: 'is.interestExpense', value: v.amount * v.rate, note: 'That is a full year of interest. On the first day none has built up.' },
        ],
        still: () => ({ 'is.interestExpense': 'The loan was only just taken out, so no interest has built up.', 'is.revenue': 'Money that has to be paid back is not revenue.' }),
      },
      {
        name: 'Pays a year of interest',
        ask: (v) => `A company owes ${$(v.amount)} at ${pct(v.rate)}. It pays a full year of interest in cash. The tax rate is ${pct(v.tax)}. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('interestExpense', v.amount * v.rate), cr('cash', v.amount * v.rate)], tax: v.tax }),
        why: (v) => ({ 'is.interestExpense': `${pct(v.rate)} of ${$(v.amount)} is ${$(v.amount * v.rate)}.` }),
        say: (v, c) => `Interest is ${pct(v.rate)} of ${$(v.amount)}, or ${$(v.amount * v.rate)}. It sits below EBIT, so EBITDA and EBIT do not move. Pre-tax income is down ${$(v.amount * v.rate)}, and at ${a(pct(v.tax))} tax rate net income is ${by(c.ni)}. The interest was paid in cash, so there is nothing to add back, and cash is ${by(c.cash)}. On the balance sheet, cash and retained earnings are both ${by(c.ni)}. The loan itself is still ${$(v.amount)}.`,
        slips: (v) => [
          { line: 'is.ebit', value: -v.amount * v.rate, note: 'Interest comes off below EBIT. The name says it: earnings before interest and taxes.' },
          { line: 'bs.debt', value: -v.amount * v.rate, note: `Interest pays for the use of the money. The loan is still ${$(v.amount)}.` },
          { line: 'cf.cff', value: -v.amount * v.rate, note: 'US rules put interest paid under operations, because it already came off net income. Only the loan itself is financing.' },
        ],
        still: () => ({ 'cf.debtRepaid': 'Interest is not repayment. None of the loan itself was paid back.', 'bs.debt': 'Interest pays for the use of the money. The loan itself has not changed.' }),
      },
      {
        name: 'Pays the loan back',
        ask: (v) => `A company pays back ${a($(v.amount))} loan in cash. All the interest is already paid. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('debt', v.amount, 'debtRepaid'), cr('cash', v.amount)] }),
        why: (v) => ({ 'bs.debt': `The ${$(v.amount)} loan is gone.` }),
        say: (v) => `Nothing happens on the income statement. The money was never revenue when it came in, so it is not an expense when it goes back. On the cash flow statement, ${$(v.amount)} goes out under financing. On the balance sheet, cash is down ${$(v.amount)} and debt is down ${$(v.amount)}, so both sides shrink by the same amount. From here on, the company saves the interest.`,
        slips: (v) => [
          { line: 'is.netIncome', value: -v.amount, note: 'Paying back what was borrowed is not an expense. Only the interest is.' },
          { line: 'is.interestExpense', value: v.amount, note: 'This is the loan itself. Interest is what it costs to have the loan, and that was already paid.' },
        ],
        still: () => ({ 'is.interestExpense': 'All the interest was already paid. This is the loan itself.', 'bs.retained': 'Paying back a loan is not an expense, so retained earnings stay the same.' }),
      },
    ],
  }),

  event({
    id: 'loan-payment', group, name: 'Makes a loan payment', level: 2, skill: 'acct.debt',
    inputs: [money('principal', 'Part that pays down the loan', 20, 10, 50, 5), money('interest', 'Part that is interest', 10, 2, 20, 2), TAX],
    stages: [{
      ask: (v) => `A company makes ${a($(v.principal + v.interest))} loan payment. ${$(v.interest)} of it is interest and ${$(v.principal)} pays down the loan. The tax rate is ${pct(v.tax)}. Take it through the three statements.`,
      entry: (v) => ({ postings: [dr('interestExpense', v.interest), dr('debt', v.principal, 'debtRepaid'), cr('cash', v.principal + v.interest)], tax: v.tax }),
      why: (v) => ({
        'is.interestExpense': `Only the ${$(v.interest)} of interest is an expense.`,
        'cf.debtRepaid': `The other ${$(v.principal)} gives lenders their own money back, so it is financing.`,
        'bs.debt': `The ${$(v.principal)} part of the payment comes off what the company owes.`,
      }),
      say: (v, c) => `I split the payment first. The ${$(v.interest)} of interest is an expense, so net income is ${by(c.ni)}. The ${$(v.principal)} that pays down the loan never touches the income statement. On the cash flow statement, operations are ${by(c.of('cf.cfo'))} because of the interest, and ${$(v.principal)} goes out under financing. Cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, debt is down ${$(v.principal)} and retained earnings are ${by(c.ni)}.`,
      slips: (v) => [
        { line: 'is.interestExpense', value: v.principal + v.interest, note: `Only ${$(v.interest)} of the payment is interest. The rest pays down the loan, and that is not an expense.` },
        { line: 'bs.debt', value: -(v.principal + v.interest), note: `The ${$(v.interest)} of interest does not reduce the loan. Only the other ${$(v.principal)} does.` },
        { line: 'cf.debtRepaid', value: -(v.principal + v.interest), note: `The interest already went through net income, so only the ${$(v.principal)} that pays down the loan is financing.` },
      ],
      still: () => ({ 'is.ebitda': 'EBITDA is measured before interest, and paying down a loan is not an expense at all.', 'bs.accrued': 'The interest was paid, so none of it is left owing.' }),
    }],
  }),

  event({
    id: 'floating-rate-up', group, name: 'Interest rates go up on a floating loan', level: 1, skill: 'acct.debt',
    inputs: [money('debt', 'Floating-rate debt', 200, 100, 500, 100), rate('rise', 'Rise in rates', 0.01, 0.005, 0.03, 0.005), TAX],
    stages: [{
      ask: (v) => `A company has ${$(v.debt)} of debt with a rate that moves with the market. The rate goes from ${pct(OLD_RATE)} to ${pct(OLD_RATE + v.rise)} and stays there all year. The tax rate is ${pct(v.tax)}. What does that do to this year’s statements?`,
      entry: (v) => ({ postings: [dr('interestExpense', v.debt * v.rise), cr('cash', v.debt * v.rise)], tax: v.tax }),
      why: (v) => ({ 'is.interestExpense': `An extra ${pct(v.rise)} on ${$(v.debt)} is ${$(v.debt * v.rise)} more interest.` }),
      say: (v, c) => `An extra ${pct(v.rise)} on ${$(v.debt)} of debt is ${$(v.debt * v.rise)} more interest a year. EBITDA and EBIT do not move, because interest sits below them. At ${a(pct(v.tax))} tax rate net income is ${by(c.ni)}. The interest is paid in cash, so cash is ${by(c.cash)} too, and retained earnings match on the other side. The company still owes ${$(v.debt)}. If its rate were fixed, nothing would move at all.`,
      slips: (v) => [
        { line: 'is.interestExpense', value: v.debt * (OLD_RATE + v.rise), note: `That is all of the interest for the year. The change is only the extra ${pct(v.rise)}, or ${$(v.debt * v.rise)}.` },
        { line: 'bs.debt', value: v.debt * v.rise, note: 'The extra interest is paid in cash, so the loan does not grow.' },
      ],
      still: () => ({ 'bs.debt': 'The rate went up. What the company owes did not.', 'is.ebit': 'Interest comes off below EBIT.' }),
    }],
  }),

  event({
    id: 'revolver', group, name: 'Uses its credit line and pays it back', level: 2, skill: 'acct.debt',
    inputs: [money('amount', 'Drawn on the credit line', 50, 10, 200, 10), rate('rate', 'Interest rate', 0.08, 0.04, 0.12, 0.01), TAX],
    stages: [
      {
        name: 'Draws the money',
        ask: (v) => `A company is short of cash before its busy season, so it draws ${$(v.amount)} on its revolver, a credit line it can use and repay as it likes. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('cash', v.amount), cr('revolver', v.amount, 'debtIssued')] }),
        why: (v) => ({ 'cf.debtIssued': `The bank handed over ${$(v.amount)} from the credit line, and that is borrowing like any other.`, 'bs.revolver': `The company now owes ${$(v.amount)} on its credit line.` }),
        say: (v) => `Nothing happens on the income statement, because borrowing is not income. On the cash flow statement, ${$(v.amount)} comes in under financing. On the balance sheet, cash is up ${$(v.amount)} on one side and the revolver is up ${$(v.amount)} on the other. In a model, this is the line that fills the gap whenever cash would fall below the least the company needs.`,
        slips: (v) => [{ line: 'cf.cfo', value: v.amount, note: 'The cash came from a bank, so it is financing, even though it will pay everyday bills.' }],
        still: () => ({ 'bs.debt': 'Our statements keep the credit line on its own line, apart from other debt.', 'is.interestExpense': 'The money was only just drawn, so no interest has built up.' }),
      },
      {
        name: 'A year later, pays it all back',
        ask: (v) => `A company drew ${$(v.amount)} on its revolver a year ago. Now it pays the full ${$(v.amount)} back, with a year of interest at ${pct(v.rate)}. The tax rate is ${pct(v.tax)}. What does that do?`,
        entry: (v) => ({ postings: [dr('revolver', v.amount, 'debtRepaid'), dr('interestExpense', v.amount * v.rate), cr('cash', v.amount * (1 + v.rate))], tax: v.tax }),
        why: (v) => ({
          'is.interestExpense': `${pct(v.rate)} of ${$(v.amount)} is ${$(v.amount * v.rate)}.`,
          'cf.debtRepaid': `The ${$(v.amount)} that was drawn goes back to the bank.`,
          'bs.revolver': `The ${$(v.amount)} it had drawn is paid off, so the credit line is ready to be used again.`,
        }),
        say: (v, c) => `Only the interest is an expense. ${pct(v.rate)} of ${$(v.amount)} is ${$(v.amount * v.rate)}, so net income is ${by(c.ni)} after tax. The ${$(v.amount)} itself goes out under financing. Together, cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, the revolver is down ${$(v.amount)}, and retained earnings are ${by(c.ni)}, so both sides fall by ${$(-c.assets)}.`,
        slips: (v) => [
          { line: 'cf.debtRepaid', value: -v.amount * (1 + v.rate), note: `The interest is already in net income. Only the ${$(v.amount)} that was drawn is financing.` },
          { line: 'is.netIncome', value: -v.amount * (1 + v.rate) * (1 - v.tax), note: `Paying back the ${$(v.amount)} is not an expense. Only the interest is.` },
        ],
        still: () => ({ 'bs.debt': 'Our statements keep the credit line on its own line, apart from other debt.', 'is.ebit': 'Interest comes off below EBIT.' }),
      },
    ],
  }),

  event({
    id: 'pik', group, name: 'Pays its interest with more debt', level: 3, skill: 'acct.debt',
    inputs: [money('amount', 'Loan', 100, 50, 400, 50), rate('rate', 'Interest rate', 0.1, 0.08, 0.14, 0.01), TAX],
    stages: [
      {
        name: 'The first year',
        ask: (v) => `A company has ${a($(v.amount))} loan at ${pct(v.rate)}. It pays no interest in cash. Each year the interest is added to the loan, which is called PIK. The interest is deductible at ${pct(v.tax)}. Walk me through the first year.`,
        entry: (v) => ({ postings: [dr('interestExpense', v.amount * v.rate), cr('debt', v.amount * v.rate, 'gains')], tax: v.tax }),
        why: (v) => ({
          'is.interestExpense': `${pct(v.rate)} of ${$(v.amount)} is ${$(v.amount * v.rate)}. It counts even though no cash was paid.`,
          'cf.gains': `The interest came off net income and no cash left, so the whole ${$(v.amount * v.rate)} goes back.`,
          'bs.debt': `The ${$(v.amount * v.rate)} of unpaid interest joins the loan, so the company now owes ${$(v.amount * (1 + v.rate))}.`,
        }),
        say: (v, c) => `The interest is an expense whether or not it is paid in cash. ${pct(v.rate)} of ${$(v.amount)} is ${$(v.amount * v.rate)}, so net income is ${by(c.ni)}. On the cash flow statement I add back all ${$(v.amount * v.rate)}, because it was added to the loan and no cash left. Cash is ${by(c.cash)}${c.cash ? ', the tax saved' : ''}. On the balance sheet, cash is ${by(c.cash)}, debt is up ${$(v.amount * v.rate)} and retained earnings are ${by(c.ni)}, so both sides are ${by(c.assets)}.`,
        slips: (v) => [
          { line: 'cf.debtIssued', value: v.amount * v.rate, note: 'Debt grew, but no lender handed over any cash. The interest goes back under operations.' },
          { line: 'bs.debt', value: 0, note: `Interest that is not paid is still owed. The loan grows by ${$(v.amount * v.rate)}.` },
        ],
        still: () => ({ 'cf.debtIssued': 'Debt grew without any lender handing over cash.', 'bs.accrued': 'The interest was added to the loan, so it is not waiting as an unpaid bill.' }),
      },
      {
        name: 'The second year',
        ask: (v) => `A company took ${a($(v.amount))} PIK loan at ${pct(v.rate)}, so its first year of interest was added to the loan. The tax rate is ${pct(v.tax)}. What does the second year do to the statements?`,
        entry: (v) => { const interest = v.amount * (1 + v.rate) * v.rate; return { postings: [dr('interestExpense', interest), cr('debt', interest, 'gains')], tax: v.tax }; },
        why: (v, c) => ({
          'is.interestExpense': `The loan is now ${$(v.amount * (1 + v.rate))}, and ${pct(v.rate)} of that is ${$(c.of('is.interestExpense'))}.`,
          'cf.gains': `Again no interest was paid in cash, so the whole ${$(c.of('is.interestExpense'))} goes back.`,
          'bs.debt': `This year’s ${$(c.of('is.interestExpense'))} of interest joins the loan as well.`,
        }),
        say: (v, c) => `The loan has grown to ${$(v.amount * (1 + v.rate))}, so interest is ${$(c.of('is.interestExpense'))} this year, a little more than the ${$(v.amount * v.rate)} of the first year. That is interest on interest. Net income is ${by(c.ni)}. I add back all ${$(c.of('is.interestExpense'))}, because none of it was paid in cash, and cash is ${by(c.cash)}. On the balance sheet, debt is up another ${$(c.of('bs.debt'))}. It takes no cash now, but at the end the loan and all of its interest come due at once.`,
        slips: (v) => [{ line: 'is.interestExpense', value: v.amount * v.rate, note: `That is the first year again. Last year’s ${$(v.amount * v.rate)} joined the loan, so interest is now charged on ${$(v.amount * (1 + v.rate))}.` }],
        still: () => ({ 'cf.debtIssued': 'Debt grew without any lender handing over cash.' }),
      },
    ],
  }),

  event({
    id: 'financing-fees', group, name: 'Pays a fee to borrow', level: 3, skill: 'acct.debt',
    inputs: [money('amount', 'Loan', 200, 100, 400, 100), rate('fee', 'Fee', 0.025, 0.01, 0.04, 0.005), years('life', 'Years of the loan', 5, 5, 10, 5), rate('rate', 'Interest rate', 0.08, 0.04, 0.12, 0.01), TAX],
    stages: [
      {
        name: 'The day it borrows',
        ask: (v) => `A company borrows ${$(v.amount)} and the lender keeps ${a(pct(v.fee))} fee out of the money. What happens on the three statements that day?`,
        entry: (v) => ({ postings: [dr('cash', v.amount * (1 - v.fee)), cr('debt', v.amount * (1 - v.fee), 'debtIssued')] }),
        why: (v) => ({
          'cf.debtIssued': `The lender handed over ${$(v.amount)} less its ${$(v.amount * v.fee)} fee, which is ${$(v.amount * (1 - v.fee))}.`,
          'bs.debt': `The company owes ${$(v.amount)}. US rules take the ${$(v.amount * v.fee)} fee off the amount shown, so debt goes on at ${$(v.amount * (1 - v.fee))}.`,
        }),
        say: (v) => `The fee is ${pct(v.fee)} of ${$(v.amount)}, or ${$(v.amount * v.fee)}, so ${$(v.amount * (1 - v.fee))} of cash comes in under financing. Nothing hits the income statement that day, because the fee pays for the whole loan and gets spread over its years. On the balance sheet, cash is up ${$(v.amount * (1 - v.fee))}. Debt is up by the same amount, because the fee is taken off the loan. The company still has to pay back the full ${$(v.amount)}.`,
        slips: (v) => [
          { line: 'is.interestExpense', value: v.amount * v.fee, note: 'The fee is a cost of the whole loan, so it is spread over its years. None of it counts on the first day.' },
          { line: 'bs.debt', value: v.amount, note: `That is what has to be paid back. The balance sheet shows it less the ${$(v.amount * v.fee)} fee.` },
        ],
        still: () => ({ 'bs.prepaid': 'The lender kept the fee out of the money, so it is a discount on the loan, and debt issuance costs are taken off the debt too.', 'is.interestExpense': 'The fee is spread over the years of the loan, starting tomorrow.' }),
      },
      {
        name: 'The first year',
        ask: (v) => `A company borrowed ${$(v.amount)} for ${v.life} years at ${pct(v.rate)} and paid ${a(pct(v.fee))} fee up front. It spreads the fee evenly over the loan. The tax rate is ${pct(v.tax)}. What does the first full year do to the statements?`,
        entry: (v) => { const fee = (v.amount * v.fee) / v.life, interest = v.amount * v.rate; return { postings: [dr('interestExpense', interest + fee), cr('cash', interest), cr('debt', fee, 'gains')], tax: v.tax }; },
        why: (v, c) => ({
          'is.interestExpense': `${$(v.amount * v.rate)} of interest on ${$(v.amount)}, plus ${$(c.of('bs.debt'))} of the fee: one year of ${v.life}.`,
          'cf.gains': `The fee was paid at the start, so this year’s ${$(c.of('bs.debt'))} of it used no cash and goes back.`,
          'bs.debt': `The fee was taken off the loan at the start. As ${$(c.of('bs.debt'))} of it is charged, the loan climbs back toward ${$(v.amount)}.`,
        }),
        say: (v, c) => `Interest expense has two parts: ${$(v.amount * v.rate)} paid in cash, and ${$(c.of('bs.debt'))} of the fee, which is one year of ${v.life}. Net income is ${by(c.ni)}. On the cash flow statement I add back only the ${$(c.of('bs.debt'))}, because the fee was paid when the loan was taken. Cash is ${by(c.cash)}. On the balance sheet, debt goes up ${$(c.of('bs.debt'))} as the fee is charged, and retained earnings are ${by(c.ni)}.`,
        slips: (v) => [
          { line: 'is.interestExpense', value: v.amount * v.rate, note: `You left out the fee. One year of it, ${$((v.amount * v.fee) / v.life)}, counts as interest too.` },
          { line: 'is.amortization', value: (v.amount * v.fee) / v.life, note: 'Spreading a loan fee is part of the cost of borrowing, so it goes in interest expense.' },
        ],
        still: () => ({ 'bs.prepaid': 'The fee was taken off the debt, so spreading it moves the debt.', 'cf.prepaid': 'The fee sits with the debt, so it goes back under other non-cash items.', 'is.amortization': 'Spreading a loan fee is part of the cost of borrowing, so it goes in interest expense.', 'cf.debtRepaid': 'None of the loan itself was paid back.' }),
      },
      {
        name: 'Paid off early',
        ask: (v) => `A company owes ${$(v.amount)} on a loan. ${$(feeLeft(v))} of the fee it paid at the start has not been charged yet. It pays the whole loan off early, in cash and without a penalty. The tax rate is ${pct(v.tax)}. What happens on the three statements that day?`,
        entry: (v) => ({ postings: [dr('debt', v.amount - feeLeft(v), 'debtRepaid'), dr('otherIncome', feeLeft(v), { off: 'gains', on: 'debtRepaid' }), cr('cash', v.amount)], tax: v.tax }),
        why: (v) => ({
          'is.otherIncome': `The loan is gone, so there are no years left to spread the last ${$(feeLeft(v))} of the fee over. All of it counts today, as a loss.`,
          'cf.gains': `The fee was paid when the loan began, so the ${$(feeLeft(v))} used no cash today and goes back.`,
          'cf.debtRepaid': `The lender gets back the full ${$(v.amount)}.`,
          'bs.debt': `The loan was shown at ${$(v.amount - feeLeft(v))}, which is ${$(v.amount)} less the ${$(feeLeft(v))} of fee not charged yet. All of that comes off.`,
        }),
        say: (v, c) => `The lender gets back the full ${$(v.amount)}, under financing. The last ${$(feeLeft(v))} of the fee has no years left to be spread over, so it counts today, as a loss below EBIT. Net income is ${by(c.ni)} after tax. That loss used no cash today, so I add it back, and cash is ${by(c.cash)}. On the balance sheet, debt is down ${$(v.amount - feeLeft(v))}, because the books showed the loan less that fee. Retained earnings are ${by(c.ni)}, and both sides are ${by(c.assets)}.`,
        slips: (v) => [
          { line: 'bs.debt', value: -v.amount, note: `The loan was on the books at ${$(v.amount - feeLeft(v))}, because the fee not charged yet had been taken off it.` },
          { line: 'is.interestExpense', value: feeLeft(v), note: 'What is left of the fee is a cost of ending the loan. It goes on a line of its own, as a loss on paying off debt.' },
          { line: 'cf.debtRepaid', value: -(v.amount - feeLeft(v)), note: `That is what the books showed. The lender is owed the full ${$(v.amount)}, and that is what was paid.` },
        ],
        still: () => ({ 'is.interestExpense': 'What is left of the fee is shown as a loss on paying the debt off early, apart from regular interest.', 'is.ebit': 'The cost of retiring debt comes off below EBIT.' }),
      },
    ],
  }),

  event({
    id: 'refinance', group, name: 'Swaps old debt for cheaper debt', level: 2, skill: 'acct.debt',
    inputs: [money('amount', 'Debt', 200, 100, 500, 100), rate('before', 'Old rate', 0.09, 0.08, 0.12, 0.01), rate('after', 'New rate', 0.06, 0.04, 0.07, 0.01), TAX],
    stages: [
      {
        name: 'The day of the switch',
        ask: (v) => `A company borrows ${$(v.amount)} at ${pct(v.after)} and uses it to pay off ${$(v.amount)} of debt that costs ${pct(v.before)}. There are no fees or penalties. What happens on the three statements that day?`,
        entry: (v) => ({ postings: [dr('debt', v.amount, 'debtRepaid'), cr('debt', v.amount, 'debtIssued')] }),
        why: (v) => ({ 'cf.debtIssued': `The new lenders handed over ${$(v.amount)}.`, 'cf.debtRepaid': `The old lenders got their ${$(v.amount)} back.` }),
        say: (v) => `Almost nothing. The income statement does not move, because paying off a loan for its book value makes no gain or loss. Any fees from the old loan not yet charged would count now, as a loss. On the cash flow statement, ${$(v.amount)} comes in from the new lenders and ${$(v.amount)} goes out to the old ones, both under financing, so the section adds up to zero. On the balance sheet, one loan replaces another, and debt is the same. The benefit comes later, as lower interest.`,
        slips: (v) => [{ line: 'bs.debt', value: v.amount, note: 'The new loan came in and the old one went out on the same day, so the company owes what it did before.' }],
        still: () => ({ 'bs.debt': 'One loan took the place of another of the same size.', 'is.otherIncome': 'The old loan was paid off for exactly what it was on the books for, so there is no gain or loss.', 'is.interestExpense': 'The lower rate shows up as time passes, starting tomorrow.' }),
      },
      {
        name: 'One year on',
        ask: (v) => `A year ago a company replaced ${$(v.amount)} of ${pct(v.before)} debt with the same amount at ${pct(v.after)}. The tax rate is ${pct(v.tax)}. How is this year different from what it would have been?`,
        entry: (v) => { const saved = v.amount * (v.before - v.after); return { postings: [dr('cash', saved), cr('interestExpense', saved)], tax: v.tax }; },
        why: (v, c) => ({ 'is.interestExpense': `The rate is ${many((v.before - v.after) * 100, 'percentage point')} lower on ${$(v.amount)}, which saves ${$(c.pre)} a year.` }),
        say: (v, c) => `Interest is down ${pct(v.before - v.after)} of ${$(v.amount)}, which is ${$(c.pre)}. EBITDA and EBIT stay the same, and pre-tax income is up ${$(c.pre)}. ${c.tax ? `Less interest also means less to deduct, so tax is up ${$(c.tax)} and net income is ${by(c.ni)}.` : `There is no tax on it, so net income is ${by(c.ni)} as well.`} All of it is cash, so cash is ${by(c.cash)} and retained earnings match. What the company owes has not changed.`,
        slips: (v) => [{ line: 'is.interestExpense', value: v.amount * v.after, note: `That is the whole interest bill at the new rate. The change is the gap between the two rates: ${$(v.amount * (v.before - v.after))} less.` }],
        still: () => ({ 'bs.debt': 'The company owes the same amount, only at a lower rate.', 'is.ebit': 'Interest comes off below EBIT.' }),
      },
    ],
  }),

  event({
    id: 'repay-at-premium', group, name: 'Pays extra to retire debt early', level: 3, skill: 'acct.debt',
    inputs: [money('amount', 'Debt retired', 100, 50, 400, 50), rate('premium', 'Premium', 0.05, 0.01, 0.08, 0.01), TAX],
    stages: [{
      ask: (v) => `A company pays off ${$(v.amount)} of bonds early and has to pay ${pct(v.premium)} on top for the right to do it. The premium is deductible at ${pct(v.tax)}. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('debt', v.amount, 'debtRepaid'), dr('otherIncome', v.amount * v.premium, { off: 'gains', on: 'debtRepaid' }), cr('cash', v.amount * (1 + v.premium))], tax: v.tax }),
      why: (v) => ({
        'is.otherIncome': `The company paid ${$(v.amount * (1 + v.premium))} to clear ${$(v.amount)} of debt, so it lost ${$(v.amount * v.premium)}.`,
        'cf.gains': `The ${$(v.amount * v.premium)} was paid to lenders, so it moves out of operations and into financing.`,
        'cf.debtRepaid': `Lenders got all ${$(v.amount * (1 + v.premium))}, premium included, and all of it is financing.`,
        'bs.debt': `Bonds of ${$(v.amount)} are gone. The premium was never on the balance sheet.`,
      }),
      say: (v, c) => `The premium is ${$(v.amount * v.premium)}. It is a loss below EBIT, so net income is ${by(c.ni)} after tax. On the cash flow statement I add the ${$(v.amount * v.premium)} loss back, because the whole ${$(v.amount * (1 + v.premium))} paid to lenders goes under financing. Cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, debt is down ${$(v.amount)} and retained earnings are ${by(c.ni)}, so it balances. Next year the company saves the interest.`,
      slips: (v) => [
        { line: 'bs.debt', value: -v.amount * (1 + v.premium), note: `Only ${$(v.amount)} was on the books. The premium is a loss, so it reaches retained earnings.` },
        { line: 'is.ebit', value: -v.amount * v.premium, note: 'The premium is a cost of financing, so it comes off below EBIT.' },
        { line: 'cf.debtRepaid', value: -v.amount, note: `Lenders got ${$(v.amount * (1 + v.premium))}. US rules count the premium as financing along with the bonds themselves.` },
      ],
      still: () => ({ 'is.interestExpense': 'The premium is shown as a loss on paying the debt off early, apart from regular interest.', 'is.ebit': 'The cost of retiring debt comes off below EBIT.' }),
    }],
  }),

  event({
    id: 'buy-debt-at-discount', group, name: 'Buys back its own debt for less', level: 3, skill: 'acct.debt',
    inputs: [money('amount', 'Debt bought back', 100, 50, 400, 50), rate('discount', 'Discount', 0.2, 0.1, 0.5, 0.05), TAX],
    stages: [{
      ask: (v) => `A company’s bonds have fallen in the market. It buys back ${$(v.amount)} of them for ${$(v.amount * (1 - v.discount))} in cash. The gain is taxed now at ${pct(v.tax)}. What happens on the three statements?`,
      entry: (v) => ({ postings: [dr('debt', v.amount, 'debtRepaid'), cr('cash', v.amount * (1 - v.discount)), cr('otherIncome', v.amount * v.discount, { off: 'gains', on: 'debtRepaid' })], tax: v.tax }),
      why: (v) => ({
        'is.otherIncome': `The company cleared ${$(v.amount)} of debt for ${$(v.amount * (1 - v.discount))}, so it gained ${$(v.amount * v.discount)}.`,
        'cf.gains': `The ${$(v.amount * v.discount)} gain brought in no cash, so it comes off.`,
        'cf.debtRepaid': `Only ${$(v.amount * (1 - v.discount))} of cash went to the bondholders.`,
        'bs.debt': `Bonds of ${$(v.amount)} are gone, whatever was paid for them.`,
      }),
      say: (v, c) => `The company clears ${$(v.amount)} of debt for ${$(v.amount * (1 - v.discount))}, so it has a gain of ${$(v.amount * v.discount)} below EBIT, and net income is ${by(c.ni)}. The gain is not cash, so I take it out of operations. The ${$(v.amount * (1 - v.discount))} paid goes out under financing, and cash is ${by(c.cash)}${c.tax ? ', tax included' : ''}. On the balance sheet, cash is ${by(c.cash)}, debt is down ${$(v.amount)} and retained earnings are ${by(c.ni)}. I would leave this gain out of normal earnings, because it says nothing about the business.`,
      slips: (v) => [
        { line: 'bs.debt', value: -v.amount * (1 - v.discount), note: `That is what was paid. The bonds were on the books at ${$(v.amount)}, and all of that is gone.` },
        { line: 'is.otherIncome', value: -v.amount * v.discount, note: 'The company paid less than it owed, so this is a gain.' },
        { line: 'cf.debtRepaid', value: -v.amount, note: `Only ${$(v.amount * (1 - v.discount))} of cash went out.` },
      ],
      still: () => ({ 'is.interestExpense': 'Lower interest comes later. Today is only the buyback.', 'is.ebit': 'Gains on debt sit below EBIT.' }),
    }],
  }),

  event({
    id: 'debt-for-equity', group, name: 'Lenders take shares in place of debt', level: 3, skill: 'mkts.rx',
    inputs: [money('amount', 'Debt cancelled', 200, 100, 500, 50), rate('worth', 'Value of the shares, per dollar of debt', 0.6, 0.2, 0.9, 0.1)],
    stages: [{
      ask: (v) => `A company cannot pay ${$(v.amount)} of debt. Its lenders cancel it and take new shares worth ${$(v.amount * v.worth)}. Assume the gain is not taxed, as is common for a company that is insolvent. Take me through the statements.`,
      entry: (v) => ({ postings: [dr('debt', v.amount, 'none'), cr('commonStock', v.amount * v.worth, 'none'), cr('otherIncome', v.amount * (1 - v.worth), { off: 'gains', on: 'none' })] }),
      why: (v) => ({
        'is.otherIncome': `Debt of ${$(v.amount)} was settled with shares worth ${$(v.amount * v.worth)}, so the company gained ${$(v.amount * (1 - v.worth))}.`,
        'cf.gains': `The ${$(v.amount * (1 - v.worth))} gain is not cash, so all of it comes off.`,
        'bs.debt': `Lenders gave up the full ${$(v.amount)} they were owed.`,
        'bs.commonStock': `The new shares go on at what they are worth: ${$(v.amount * v.worth)}.`,
      }),
      say: (v) => `Lenders give up ${$(v.amount)} and get shares worth ${$(v.amount * v.worth)}, so the company books a gain of ${$(v.amount * (1 - v.worth))}. With no tax, net income is up by that much. No cash moves at all. The gain comes back out of operations, and nothing shows under financing. On the balance sheet, debt is down ${$(v.amount)}, common stock is up ${$(v.amount * v.worth)} and retained earnings are up ${$(v.amount * (1 - v.worth))}. Total assets stay the same. The old shareholders now own much less of the company.`,
      slips: (v) => [
        { line: 'cf.debtRepaid', value: -v.amount, note: 'No cash went to the lenders. They took shares, so the cash flow statement shows no repayment.' },
        { line: 'cf.stockIssued', value: v.amount * v.worth, note: 'Nobody paid cash for the shares. They were handed over to cancel debt.' },
        { line: 'bs.commonStock', value: v.amount, note: `The shares are worth ${$(v.amount * v.worth)}, so that is what goes on. The other ${$(v.amount * (1 - v.worth))} is a gain.` },
      ],
      still: () => ({ 'cf.debtRepaid': 'The lenders took shares, so no cash went to them.', 'cf.stockIssued': 'The shares were handed over to cancel debt. Nobody paid cash for them.' }),
    }],
  }),

  event({
    id: 'convertible-converts', group, name: 'A convertible bond turns into shares', level: 2, skill: 'mkts.equity',
    inputs: [money('amount', 'Convertible bonds', 100, 50, 400, 50), rate('coupon', 'Coupon', 0.04, 0.01, 0.06, 0.01), TAX],
    stages: [
      {
        name: 'The bonds convert',
        ask: (v) => `Holders of ${$(v.amount)} of convertible bonds swap them for shares, on the terms set when the bonds were sold. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('debt', v.amount, 'none'), cr('commonStock', v.amount, 'none')] }),
        why: (v) => ({ 'bs.debt': `The ${$(v.amount)} of bonds no longer has to be paid back.`, 'bs.commonStock': `The new shares go on at the ${$(v.amount)} the bonds were carried at.` }),
        say: (v) => `No cash moves, so the cash flow statement is empty. There is no gain or loss either, because the bonds are swapped on the terms they were sold with. It all happens on one side of the balance sheet: debt is down ${$(v.amount)} and common stock is up ${$(v.amount)}. Total assets do not change. There are more shares now, so each old share owns a smaller part, but the company owes ${$(v.amount)} less.`,
        slips: (v) => [
          { line: 'cf.stockIssued', value: v.amount, note: 'The cash came in when the bonds were sold. Nobody pays anything today.' },
          { line: 'cf.debtRepaid', value: -v.amount, note: 'Nobody was paid. The bonds turned into shares.' },
        ],
        still: () => ({ 'is.otherIncome': 'The bonds convert on the terms they were sold with, so there is no gain or loss.', 'cf.debtRepaid': 'Nobody was paid. The bonds turned into shares.' }),
      },
      {
        name: 'One year on',
        ask: (v) => `A year ago ${$(v.amount)} of convertible bonds with ${a(pct(v.coupon))} coupon turned into shares. The tax rate is ${pct(v.tax)}. What does the interest it no longer pays do to this year’s three statements?`,
        entry: (v) => ({ postings: [dr('cash', v.amount * v.coupon), cr('interestExpense', v.amount * v.coupon)], tax: v.tax }),
        why: (v) => ({ 'is.interestExpense': `The bonds are gone, and ${pct(v.coupon)} of ${$(v.amount)} is ${$(v.amount * v.coupon)} of interest saved.` }),
        say: (v, c) => `The company no longer pays the coupon, so interest is down ${$(v.amount * v.coupon)}. EBIT does not move. At ${a(pct(v.tax))} tax rate net income is ${by(c.ni)}, and since the interest would have been paid in cash, cash is ${by(c.cash)} too. Retained earnings match. Whether shareholders are better off depends on the share count: earnings per share go up only if ${$(c.ni)} divided by the new shares is more than each share earned before.`,
        slips: (v) => [{ line: 'is.interestExpense', value: v.amount * v.coupon, note: 'The bonds are gone, so interest goes down.' }],
        still: () => ({ 'cf.dividends': 'Turning into a shareholder does not bring a dividend by itself.', 'bs.debt': 'The bonds came off the books last year, when they turned into shares. This year only the interest changes.', 'is.ebit': 'Interest comes off below EBIT.' }),
      },
    ],
  }),

  event({
    id: 'dividend-recap', group, name: 'Borrows to pay a dividend', level: 2, skill: 'lbo.exit',
    inputs: [money('amount', 'Loan and dividend', 200, 100, 500, 100), rate('rate', 'Interest rate', 0.09, 0.06, 0.12, 0.01), TAX],
    stages: [
      {
        name: 'The day of the dividend',
        ask: (v) => `A company borrows ${$(v.amount)} and pays all of it to its owners as a dividend the same day. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('retained', v.amount, 'dividends'), cr('debt', v.amount, 'debtIssued')] }),
        why: (v) => ({ 'cf.dividends': `The ${$(v.amount)} went straight out to the owners.`, 'bs.retained': `A dividend comes out of retained earnings, so they are down ${$(v.amount)}.` }),
        say: (v) => `The income statement does not move, because neither a loan nor a dividend belongs there. On the cash flow statement, ${$(v.amount)} comes in from lenders and ${$(v.amount)} goes out as a dividend, both under financing, so cash ends up the same. On the balance sheet, debt is up ${$(v.amount)} and retained earnings are down ${$(v.amount)}. Total assets have not changed, but lenders now have a bigger claim on them and the owners a smaller one.`,
        slips: (v) => [
          { line: 'is.netIncome', value: -v.amount, note: 'A dividend is not an expense. It comes straight out of retained earnings.' },
          { line: 'bs.assets', value: v.amount, note: 'The borrowed cash went out the same day, so total assets are where they were.' },
        ],
        still: () => ({ 'bs.cash': 'The cash came in and went out on the same day.', 'bs.commonStock': 'A dividend comes out of retained earnings, and no shares were bought back.' }),
      },
      {
        name: 'One year on',
        ask: (v) => `A year ago a company borrowed ${$(v.amount)} at ${pct(v.rate)} to pay its owners a dividend. The tax rate is ${pct(v.tax)}. What does the new debt do to this year’s statements?`,
        entry: (v) => ({ postings: [dr('interestExpense', v.amount * v.rate), cr('cash', v.amount * v.rate)], tax: v.tax }),
        why: (v) => ({ 'is.interestExpense': `${pct(v.rate)} of ${$(v.amount)} is ${$(v.amount * v.rate)} of extra interest.` }),
        say: (v, c) => `The business is the same, so EBITDA and EBIT do not move. The new loan costs ${$(v.amount * v.rate)} of interest, so net income is ${by(c.ni)} after tax. It is paid in cash, so cash is ${by(c.cash)}, and retained earnings match. That is the price of taking the money out early. There is less cash each year to pay down debt, and less room if business turns bad.`,
        slips: (v) => [{ line: 'cf.dividends', value: -v.amount, note: 'The dividend was paid last year. This year only the interest moves.' }],
        still: () => ({ 'cf.dividends': 'The dividend was paid last year.', 'is.ebit': 'Interest comes off below EBIT.' }),
      },
    ],
  }),
];
