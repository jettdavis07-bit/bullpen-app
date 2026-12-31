/** Equity: money in from owners, money back out to them, and pay handed out as shares. */
import { $, a, by, count, cr, dr, event, money, pct, price, rate, TAX, type EventKind } from './kit';

const group = 'Equity';

export const EQUITY: EventKind[] = [
  event({
    id: 'issue-stock', group, name: 'Sells new shares', level: 1, skill: 'acct.bs',
    inputs: [money('amount', 'Shares sold', 100, 20, 500, 20)],
    stages: [{
      ask: (v) => `A company sells ${$(v.amount)} of new shares to investors for cash. Ignore the fees. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('cash', v.amount), cr('commonStock', v.amount, 'stockIssued')] }),
      why: (v) => ({ 'bs.commonStock': `Shareholders put in ${$(v.amount)} more, and it is recorded as paid-in capital.` }),
      say: (v) => `Nothing happens on the income statement, because money from owners is not revenue. On the cash flow statement, ${$(v.amount)} comes in under financing. On the balance sheet, cash is up ${$(v.amount)} and common stock and paid-in capital are up ${$(v.amount)}, so it balances. Retained earnings do not move, because they only follow profit and dividends. There are more shares now, so each old one owns a little less of the company.`,
      slips: (v) => [
        { line: 'is.revenue', value: v.amount, note: 'Money from owners is not revenue. Revenue comes from customers.' },
        { line: 'bs.retained', value: v.amount, note: 'Retained earnings are past profits that were kept. Money put in by owners goes to common stock and paid-in capital.' },
        { line: 'cf.cfi', value: v.amount, note: 'It is an investment for the buyer of the shares. For the company it is financing.' },
      ],
      still: () => ({ 'bs.retained': 'Retained earnings only follow profit and dividends.', 'is.revenue': 'Money from owners is not revenue.' }),
    }],
  }),

  event({
    id: 'ipo', group, name: 'Goes public', level: 2, skill: 'mkts.equity',
    inputs: [money('primary', 'New shares sold', 200, 100, 500, 100), money('secondary', 'Old shares sold by early investors', 100, 50, 300, 50), rate('fee', 'Banks’ fee', 0.07, 0.03, 0.07, 0.01)],
    stages: [{
      ask: (v) => `A company goes public. It sells ${$(v.primary)} of new shares, and its early investors sell ${$(v.secondary)} of theirs in the same deal. The banks keep ${pct(v.fee)}. What happens on the company’s three statements?`,
      entry: (v) => ({ postings: [dr('cash', v.primary * (1 - v.fee)), cr('commonStock', v.primary * (1 - v.fee), 'stockIssued')] }),
      why: (v) => ({
        'cf.stockIssued': `New shares brought in ${$(v.primary)}, and the banks kept ${$(v.primary * v.fee)} of it. That leaves ${$(v.primary * (1 - v.fee))}.`,
        'bs.commonStock': `Shareholders put in ${$(v.primary)}, and the cost of selling the shares, ${$(v.primary * v.fee)}, comes off that amount.`,
      }),
      say: (v) => `Only the new shares matter to the company. The ${$(v.secondary)} sold by early investors goes to them, so it never touches these statements. From the ${$(v.primary)} of new shares the banks keep ${pct(v.fee)}, or ${$(v.primary * v.fee)}, so ${$(v.primary * (1 - v.fee))} comes in under financing. The fee is not an expense. It comes off the money raised. On the balance sheet, cash and common stock are both up ${$(v.primary * (1 - v.fee))}, and net income does not change.`,
      slips: (v) => [
        { line: 'cf.stockIssued', value: (v.primary + v.secondary) * (1 - v.fee), note: `The ${$(v.secondary)} of old shares was sold by early investors, and they keep that money.` },
        { line: 'cf.stockIssued', value: v.primary, note: `The banks take their fee first, so ${$(v.primary * (1 - v.fee))} reaches the company.` },
        { line: 'is.sga', value: v.primary * v.fee, note: 'The cost of selling shares comes off the money raised. It never goes through the income statement.' },
      ],
      still: () => ({ 'is.sga': 'The banks’ fee comes off the money raised, so it is not an expense.', 'bs.retained': 'Selling shares makes no profit, so retained earnings stay the same.' }),
    }],
  }),

  event({
    id: 'buyback', group, name: 'Buys back shares', level: 1, skill: 'acct.bs',
    inputs: [money('amount', 'Shares bought back', 50, 10, 200, 10)],
    stages: [{
      ask: (v) => `A company spends ${$(v.amount)} of cash buying back its own shares. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('commonStock', v.amount, 'buybacks'), cr('cash', v.amount)] }),
      why: (v) => ({ 'bs.commonStock': `The ${$(v.amount)} of shares comes off equity. Many companies show it on a line of its own, called treasury stock.` }),
      say: (v) => `Nothing happens on the income statement, because a buyback is not an expense. On the cash flow statement, ${$(v.amount)} goes out under financing. On the balance sheet, cash is down ${$(v.amount)} and equity is down ${$(v.amount)}, on a line often called treasury stock. If net income is positive and stays the same while the weighted share count falls, earnings per share go up. If the company is losing money, fewer shares make the loss per share worse. Most listed US companies also owe a 1% excise tax on net buybacks.`,
      slips: (v) => [
        { line: 'cf.cfi', value: -v.amount, note: 'Buying another company’s shares is investing. Buying your own gives money back to owners, so it is financing.' },
        { line: 'bs.investments', value: v.amount, note: 'A company’s own shares are not an asset. They come off equity.' },
        { line: 'is.netIncome', value: -v.amount, note: 'Giving money back to owners is not an expense.' },
      ],
      still: () => ({ 'bs.investments': 'A company’s own shares are not an asset. They come off equity.', 'bs.retained': 'Our statements take buybacks off common stock. Only profit and dividends move retained earnings here.' }),
    }],
  }),

  event({
    id: 'levered-buyback', group, name: 'Borrows to buy back shares', level: 2, skill: 'ev.moves',
    inputs: [money('amount', 'Loan and buyback', 200, 100, 500, 100), rate('rate', 'Interest rate', 0.06, 0.04, 0.1, 0.01), TAX],
    stages: [
      {
        name: 'Day one',
        ask: (v) => `A company borrows ${$(v.amount)} and uses all of it to buy back its own shares the same day. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('commonStock', v.amount, 'buybacks'), cr('debt', v.amount, 'debtIssued')] }),
        why: (v) => ({ 'bs.commonStock': `The company took back ${$(v.amount)} of shares, and they come off equity.` }),
        say: (v) => `The income statement does not move. On the cash flow statement, ${$(v.amount)} comes in from lenders and ${$(v.amount)} goes out for the shares, both under financing, so cash ends up the same. On the balance sheet, debt is up ${$(v.amount)} and equity is down ${$(v.amount)}, so total assets do not change. The business itself is the same, so enterprise value should be too. More of it now belongs to lenders and less to shareholders.`,
        slips: (v) => [
          { line: 'bs.assets', value: v.amount, note: 'The borrowed cash went straight out for the shares, so total assets are where they were.' },
          { line: 'bs.retained', value: -v.amount, note: 'Our statements take buybacks off common stock. Dividends come out of retained earnings.' },
        ],
        still: () => ({ 'bs.cash': 'The cash came in and went out on the same day.', 'bs.retained': 'Our statements take buybacks off common stock.' }),
      },
      {
        name: 'One year on',
        ask: (v) => `A year ago a company borrowed ${$(v.amount)} at ${pct(v.rate)} to buy back shares. The tax rate is ${pct(v.tax)}. What does the loan do to this year’s statements, and what should you check before you call the buyback a success?`,
        entry: (v) => ({ postings: [dr('interestExpense', v.amount * v.rate), cr('cash', v.amount * v.rate)], tax: v.tax }),
        why: (v) => ({ 'is.interestExpense': `${pct(v.rate)} of ${$(v.amount)} is ${$(v.amount * v.rate)} of extra interest.` }),
        say: (v, c) => `Interest is up ${$(v.amount * v.rate)}, so net income is ${by(c.ni)} after tax. It is paid in cash, so cash is ${by(c.cash)} and retained earnings match. EBITDA does not move. What I would check is earnings per share. Net income is lower, but so is the share count, so earnings per share go up only if the shares taken out would have earned more than the ${$(-c.ni)} the loan costs after tax.`,
        slips: (v) => [{ line: 'cf.buybacks', value: -v.amount, note: 'The shares were bought last year. This year only the interest moves.' }],
        still: () => ({ 'cf.buybacks': 'The shares were bought last year.', 'is.ebit': 'Interest comes off below EBIT.' }),
      },
    ],
  }),

  event({
    id: 'dividend-paid', group, name: 'Pays a dividend', level: 1, skill: 'acct.cf',
    inputs: [money('amount', 'Dividend', 20, 5, 100, 5)],
    stages: [{
      ask: (v) => `A company declares ${a($(v.amount))} dividend and pays it in cash in the same period. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('retained', v.amount, 'dividends'), cr('cash', v.amount)] }),
      why: (v) => ({ 'bs.retained': `A dividend is past profit handed to the owners, so retained earnings are down ${$(v.amount)}.` }),
      say: (v) => `Nothing happens on the income statement. A dividend is a share of the profit handed to the owners, and handing it over is not a cost of making it. On the cash flow statement, ${$(v.amount)} goes out under financing. On the balance sheet, cash is down ${$(v.amount)} and retained earnings are down ${$(v.amount)}, so it balances. There is no tax saving either, because dividends are not deductible.`,
      slips: (v) => [
        { line: 'is.netIncome', value: -v.amount, note: 'A dividend is not an expense. It comes straight out of retained earnings.' },
        { line: 'cf.cfo', value: -v.amount, note: 'Dividends go to owners, so they are financing. Interest is the one that sits under operations.' },
      ],
      still: () => ({ 'is.taxCurrent': 'Dividends are not deductible, so they save no tax.', 'bs.commonStock': 'No shares changed hands. A dividend comes out of retained earnings.' }),
    }],
  }),

  event({
    id: 'dividend-declared', group, name: 'Declares a dividend, pays it later', level: 2, skill: 'acct.accrual',
    inputs: [money('amount', 'Dividend', 20, 5, 100, 5)],
    stages: [
      {
        name: 'The board declares it',
        ask: (v) => `In December a company’s board declares ${a($(v.amount))} dividend, to be paid in January. What do the December statements show?`,
        entry: (v) => ({ postings: [dr('retained', v.amount, 'none'), cr('accrued', v.amount, 'none')] }),
        why: (v) => ({
          'bs.accrued': `Once it is declared, the company owes its shareholders ${$(v.amount)}. Many companies show it as dividends payable.`,
          'bs.retained': `A dividend comes out of retained earnings on the day it is declared, before any cash moves. That is ${$(v.amount)}.`,
        }),
        say: (v) => `Declaring a dividend makes it a debt to shareholders. On the balance sheet, retained earnings are down ${$(v.amount)} and dividends payable are up ${$(v.amount)}. Our statements keep those with accrued expenses. Total liabilities and equity stay the same. No cash has moved, so nothing shows on the cash flow statement, and a dividend never touches the income statement. The cash goes out in January.`,
        slips: (v) => [
          { line: 'cf.dividends', value: -v.amount, note: 'Nothing has been paid yet. The cash flow statement shows the dividend in January.' },
          { line: 'bs.cash', value: -v.amount, note: 'Declaring a dividend is a promise. The cash leaves when it is paid.' },
        ],
        still: () => ({ 'cf.dividends': 'Nothing has been paid yet.', 'cf.accrued': 'What the company owes went up because of a dividend, so it stays out of cash from operations.' }),
      },
      {
        name: 'The dividend is paid',
        ask: (v) => `In January a company pays the ${$(v.amount)} dividend it declared in December. What moves now?`,
        entry: (v) => ({ postings: [dr('accrued', v.amount, 'dividends'), cr('cash', v.amount)] }),
        why: (v) => ({ 'bs.accrued': `The company has paid the ${$(v.amount)} it owed its shareholders.` }),
        say: (v) => `Now the cash goes out. On the cash flow statement, ${$(v.amount)} shows under financing as dividends paid. On the balance sheet, cash is down ${$(v.amount)} and the ${$(v.amount)} the company owed its shareholders is gone, so both sides fall together. Retained earnings do not move again, because they already fell in December when the dividend was declared. The income statement was never involved.`,
        slips: (v) => [
          { line: 'bs.retained', value: -v.amount, note: 'Retained earnings already fell in December, when the dividend was declared.' },
          { line: 'cf.cfo', value: -v.amount, note: 'Paying down a bill is usually under operations. This one is owed to shareholders, so it is financing.' },
        ],
        still: () => ({ 'bs.retained': 'Retained earnings already fell when the dividend was declared.', 'cf.accrued': 'This bill was a dividend, so paying it is financing.' }),
      },
    ],
  }),

  event({
    id: 'stock-pay', group, name: 'Pays employees in stock', level: 2, skill: 'acct.sbc',
    inputs: [money('amount', 'Stock earned', 10, 2, 50, 2), TAX],
    stages: [{
      ask: (v) => `Employees earn ${$(v.amount)} of company stock this year as part of their pay. Assume the cost is deductible now at ${pct(v.tax)}. Walk me through the three statements.`,
      entry: (v) => ({ postings: [dr('stockComp', v.amount), cr('commonStock', v.amount, 'stockComp')], tax: v.tax }),
      why: (v) => ({
        'is.stockComp': `Employees did ${$(v.amount)} of work, and paying them in shares is still a cost.`,
        'bs.commonStock': `Employees were paid with ${$(v.amount)} of shares, as if they had put that much in.`,
        'is.taxCurrent': `The question says the cost is deductible now, which saves ${$(v.amount * v.tax)}. In practice the deduction usually waits until employees own the shares, and until then the saving is a deferred tax asset.`,
      }),
      say: (v, c) => `It is a real expense, so pre-tax income is down ${$(v.amount)} and net income is ${by(c.ni)}. On the cash flow statement I add back the full ${$(v.amount)}, because employees got shares and no cash left. Cash is ${by(c.cash)}${c.cash ? ', the tax saved' : ''}. On the balance sheet, cash is ${by(c.cash)}, common stock is up ${$(v.amount)} and retained earnings are ${by(c.ni)}, so both sides are ${by(c.assets)}. The real cost lands on shareholders, who now own a smaller part.`,
      slips: (v) => [
        { line: 'cf.stockIssued', value: v.amount, note: 'Nobody paid cash for these shares, so nothing shows under financing. It goes back under operations.' },
        { line: 'bs.commonStock', value: 0, note: `The shares were given out as pay, so common stock and paid-in capital are up ${$(v.amount)}.` },
        { line: 'is.ebitda', value: 0, note: 'Pay is a running cost, so it comes off EBITDA. Companies that add it back are showing adjusted EBITDA.' },
      ],
      still: () => ({ 'is.sga': 'Our statements give stock pay its own line. Many companies include it in SG&A.', 'cf.stockIssued': 'Nobody paid cash for these shares.', 'bs.accrued': 'The pay was settled in shares, so nothing is owed.' }),
    }],
  }),

  event({
    id: 'option-exercise', group, name: 'Employees exercise their options', level: 2, skill: 'acct.sbc',
    inputs: [count('options', 'Options exercised, in millions', 2, 1, 10, 1), price('strike', 'Exercise price', 10, 5, 30, 5)],
    stages: [{
      ask: (v) => `Employees exercise options on ${v.options} million shares and pay the company $${v.strike} for each one. Leave tax out of it. What happens on the three statements?`,
      entry: (v) => ({ postings: [dr('cash', v.options * v.strike), cr('commonStock', v.options * v.strike, 'stockIssued')] }),
      why: (v) => ({
        'cf.stockIssued': `Employees paid $${v.strike} for each of ${v.options} million shares, which is ${$(v.options * v.strike)}.`,
        'bs.commonStock': `Employees put in ${$(v.options * v.strike)} for new shares, whatever the shares trade at.`,
      }),
      say: (v) => `The company gets ${v.options} million times $${v.strike}, which is ${$(v.options * v.strike)}. There is no expense now, because the cost of the options was charged as stock-based pay while employees were earning them. The cash comes in under financing. On the balance sheet, cash and common stock are both up ${$(v.options * v.strike)}. The market price does not matter to the company’s statements, but the share count is up by ${v.options} million, so the other shareholders own a little less.`,
      slips: (v) => [
        { line: 'is.stockComp', value: v.options * v.strike, note: 'The cost was charged while employees were earning the options. Exercising them adds nothing.' },
        { line: 'cf.cfo', value: v.options * v.strike, note: 'Employees are buying shares, so the cash is financing.' },
      ],
      still: () => ({ 'is.stockComp': 'The cost was charged while employees were earning the options.', 'cf.stockComp': 'There is no new expense, so there is nothing to add back.' }),
    }],
  }),

  event({
    id: 'preferred-stock', group, name: 'Sells preferred stock and pays its dividend', level: 2, skill: 'acct.link',
    inputs: [money('amount', 'Preferred stock', 100, 50, 400, 50), rate('rate', 'Dividend rate', 0.08, 0.05, 0.12, 0.01)],
    stages: [
      {
        name: 'The shares are sold',
        ask: (v) => `A company sells ${$(v.amount)} of preferred stock that pays ${pct(v.rate)} a year and does not have to be redeemed. Walk me through the day it is sold.`,
        entry: (v) => ({ postings: [dr('cash', v.amount), cr('preferred', v.amount, 'stockIssued')] }),
        why: (v) => ({ 'cf.stockIssued': `Investors paid ${$(v.amount)} of cash for the preferred shares.`, 'bs.preferred': `Preferred holders put in ${$(v.amount)}, and it has its own line in equity.` }),
        say: (v) => `Selling stock is not income, so the income statement does not move. On the cash flow statement, ${$(v.amount)} comes in under financing. On the balance sheet, cash is up ${$(v.amount)} and preferred stock is up ${$(v.amount)}. It sits in equity, but its holders get paid before common shareholders. That is why I add preferred stock, like debt, when I go from equity value to enterprise value.`,
        slips: (v) => [
          { line: 'bs.debt', value: v.amount, note: 'It pays a fixed rate like a loan, but the company does not have to pay it back, so it sits in equity.' },
          { line: 'bs.commonStock', value: v.amount, note: 'Preferred stock has its own line, because its holders are paid first.' },
        ],
        still: () => ({ 'bs.debt': 'Preferred stock pays a fixed rate like a loan, but it is stock, so it sits in equity.', 'bs.commonStock': 'Preferred stock has its own line.' }),
      },
      {
        name: 'A year of dividends',
        ask: (v) => `A company has ${$(v.amount)} of preferred stock paying ${pct(v.rate)}. It pays the year’s dividend in cash. What moves, and what does not?`,
        entry: (v) => ({ postings: [dr('retained', v.amount * v.rate, 'dividends'), cr('cash', v.amount * v.rate)], preferredDividend: v.amount * v.rate }),
        why: (v) => ({
          'is.toCommon': `Preferred holders are paid first, so ${$(v.amount * v.rate)} less of net income is left for common shareholders.`,
          'cf.dividends': `${pct(v.rate)} of ${$(v.amount)} is ${$(v.amount * v.rate)}, paid in cash.`,
          'bs.retained': `Like any dividend, the ${$(v.amount * v.rate)} comes out of retained earnings.`,
        }),
        say: (v) => `The dividend is ${pct(v.rate)} of ${$(v.amount)}, or ${$(v.amount * v.rate)}. Net income does not change, because a dividend is not an expense, and it saves no tax. What does fall by ${$(v.amount * v.rate)} is net income to common shareholders, and that is the number behind earnings per share. On the cash flow statement the dividend is financing. On the balance sheet, cash and retained earnings are both down ${$(v.amount * v.rate)}.`,
        slips: (v) => [
          { line: 'is.interestExpense', value: v.amount * v.rate, note: 'A preferred dividend is not interest. It is not deductible, and it comes off after net income.' },
          { line: 'is.netIncome', value: -v.amount * v.rate, note: 'Net income is before any dividend. Net income to common shareholders is the line that falls.' },
        ],
        still: () => ({ 'is.interestExpense': 'A preferred dividend is not interest.', 'is.taxCurrent': 'Dividends are not deductible, so they save no tax.', 'bs.preferred': 'The dividend pays holders for the year. What they put in stays the same.' }),
      },
    ],
  }),
];
