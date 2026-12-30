/** Buyouts worked out at a table, with a pen or without one. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'lbo.paper-01', skills: ['lbo.paper', 'lbo.returns'], level: 2, asks: 4,
    ask: 'Quick one, no paper. EBITDA is $50m and grows 10% a year. You pay eight times, and five times is debt. The company pays off $15m a year, and you sell for eight times after five years. What’s your return?',
    short: 'About 25% a year. I pay eight times $50m, so $400m. Debt is five times, $250m, and I put in $150m. 10% a year for five years is about 1.6 times, so EBITDA ends near $80m. Eight times that is $640m. The company has paid off $75m, so $175m of debt is left. That leaves me about $465m, a bit over three times my $150m. Three times in five years is about 25%.',
    full: 'Say each number out loud as you get it. If you slip, the interviewer can see where, and will often help.\n\n| | In your head | Exact |\n|---|---:|---:|\n| Price | $400m | $400.0m |\n| Your check | $150m | $150.0m |\n| EBITDA in year five | $80m | $80.5m |\n| Sale | $640m | $644.2m |\n| Debt left | $175m | $175.0m |\n| You get | $465m | $469.2m |\n| Times your money | 3.1x | 3.1x |\n| Yearly return | about 25% | 25.6% |\n\nThree things make it possible without paper:\n\n- **Work in multiples when you can.** You pay eight and borrow five, so three times EBITDA is yours.\n- **Know a few growth numbers.** Five years at 10% is 1.6 times.\n- **Know a few returns.** Over five years, three times your money is about 25%.',
    points: [
      { id: 'check', text: 'Gets the check: $400m less $250m is $150m.', must: true },
      { id: 'exit', text: 'Gets the sale: about $80m of EBITDA at eight times, $640m.', must: true },
      { id: 'debt', text: 'Takes off the $175m of debt that is left.', must: true },
      { id: 'return', text: 'Lands near 3x and 25%.', must: true },
    ],
    trap: 'Working out 1.1 to the fifth power to four decimals. Nobody asked for that. Say 1.6, keep the order straight, and land close.',
    follow: [
      { ask: 'What if EBITDA doesn’t grow, and the company still pays off the $15m a year?', answer: 'It sells for $400m again. Less $175m of debt, I get $225m, which is 1.5 times my money, or about 8% a year.' },
      { ask: 'Same growth, but you sell for seven times. What’s your return now?', answer: 'Seven times $80m is $560m. Less $175m, that’s $385m, about 2.6 times. So around 21% a year.' },
    ],
    options: [
      { text: 'About 25%', correct: true, why: '$150m becomes about $465m, a bit over 3 times.' },
      { text: 'About 10%', why: 'That is how fast EBITDA grows. Debt makes your own money grow faster than that.' },
      { text: 'About 34%', why: 'That would be right if there were no debt left to repay at the end.' },
      { text: 'About 8%', why: 'That is the answer if EBITDA never grows.' },
    ],
  },
  {
    id: 'lbo.paper-02', skills: ['lbo.paper', 'lbo.returns'], level: 3, asks: 4,
    ask: 'Here’s a pen. EBITDA is $50m this year and grows by $5m a year. You pay nine times, with $250m of debt at 8%. Depreciation and capital spending are both $10m a year, and tax is 25%. All spare cash pays down debt. You sell after five years at nine times. What’s your return?',
    short: 'About 23% a year. I pay $450m and borrow $250m, so I put in $200m. EBITDA runs from $55m to $75m and adds up to $325m. I keep interest flat at $20m a year, so $100m. Depreciation adds up to $50m. That leaves $175m before tax and $131m after. Depreciation and capital spending cancel, so all $131m pays down debt, and $119m is left. I sell for $675m and keep $556m. That’s 2.8 times my money.',
    full: 'In $ millions:\n\n| Year | 1 | 2 | 3 | 4 | 5 | Total |\n|---|---:|---:|---:|---:|---:|---:|\n| EBITDA | 55 | 60 | 65 | 70 | 75 | 325 |\n| Depreciation | (10) | (10) | (10) | (10) | (10) | (50) |\n| Interest | (20) | (20) | (20) | (20) | (20) | (100) |\n| Before tax | 25 | 30 | 35 | 40 | 45 | 175 |\n| After tax | 18.75 | 22.5 | 26.25 | 30 | 33.75 | 131.25 |\n\nThe trick is to add up the five years first and tax the total once. You need only one line of long arithmetic.\n\n- **Debt left:** 250 less 131 is 119.\n- **Sale:** 9 times 75 is 675.\n- **Yours:** 675 less 119 is 556.\n- **Return:** 556 over 200 is 2.8 times. Over five years 2.5 times is 20% and 3 times is 25%, so say 23%.\n\nBefore you start, ask whether you may keep interest flat. Interviewers nearly always say yes, and asking shows that you know it is a shortcut.',
    points: [
      { id: 'in', text: 'Puts in $200m: $450m less $250m.', must: true },
      { id: 'cash', text: 'Adds up cash for debt, about $131m over five years.', must: true },
      { id: 'out', text: 'Sells for $675m and takes off $119m of debt.', must: true },
      { id: 'return', text: 'Lands near 2.8x and 23%.', must: true },
    ],
    trap: 'Using $50m as the first year’s EBITDA. You pay nine times the $50m the company makes now. Your first year of ownership is the next one, at $55m.',
    follow: [
      { ask: 'How far off are you because you kept interest flat?', answer: 'Not far. If interest falls as the debt is paid down, about $104m of debt is left instead of $119m. The return goes from 22.7% to 23.3%.' },
      { ask: 'What if you can only sell for eight times?', answer: '$600m less $119m is $481m. That’s 2.4 times, or about 19% a year.' },
    ],
  },
  {
    id: 'lbo.paper-03', skills: ['lbo.paper'], level: 1, asks: 3,
    ask: 'What are the steps of a paper LBO, in order?',
    short: 'Price, check, cash, debt, sale, return. First I work out the price and split it into debt and my own money. Say $400m, with $250m of debt and $150m from me. Then I take EBITDA forward to the last year. From it I work out how much cash is left each year after interest, tax and capital spending, and that pays down debt. Then I sell, usually at the multiple I paid, and take off the debt that’s left. Last, I compare what I get with my $150m.',
    full: '1. **Price.** EBITDA times the multiple.\n2. **Your check.** Price, plus fees if they give you any, less debt.\n3. **EBITDA** for each year you own it.\n4. **Cash each year.** EBITDA less interest, tax, capital spending and any working capital.\n5. **Debt left.** What you borrowed less all that cash.\n6. **Sale.** The last year’s EBITDA times the multiple.\n7. **Return.** Sale less debt, over your check. Then turn the multiple into a yearly rate.\n\nStep 3 is much faster if you know what five years of growth does:\n\n| Growth a year | After five years |\n|---:|---:|\n| 5% | 1.28 times |\n| 7% | 1.40 times |\n| 10% | 1.61 times |\n| 15% | 2.01 times |\n\nWrite the steps down the left side of the page before you touch a number. If you get lost in the arithmetic, you will still know what comes next.',
    points: [
      { id: 'start', text: 'Starts with the price, then the debt, then the check.', must: true },
      { id: 'cash', text: 'Works out cash after interest, tax and investment, and uses it to pay debt.', must: true },
      { id: 'sale', text: 'Sells, takes off the remaining debt, and works out the return.', must: true },
    ],
    trap: 'Starting with the cash flow. Interest depends on the debt, and the debt depends on the price, so you would have to stop and go back.',
    follow: [
      { ask: 'They don’t tell you what multiple you sell at. What do you use?', answer: 'The one I paid, and I say so out loud. Then nobody can think I’m counting on a better price.' },
      { ask: 'And if they don’t tell you how long you own it?', answer: 'Five years. It’s the usual assumption, and it’s also the one where I know the returns by heart. In real life it’s often longer now, six years or more.' },
    ],
    options: [
      { text: 'Price, debt and check, yearly cash, debt left, sale, return', correct: true, why: 'Each step uses only numbers you already have.' },
      { text: 'Yearly cash, price, debt and check, sale, debt left, return', why: 'You need the debt before you can work out interest, and interest comes out of the cash.' },
      { text: 'Sale, debt left, return, price, debt and check, yearly cash', why: 'You can work backward from a sale to a price. That answers a different question: how much you can pay.' },
      { text: 'Price, sale, return, yearly cash, debt and check, debt left', why: 'The return needs the check and the debt that is left, so it has to come last.' },
    ],
  },
  {
    id: 'lbo.paper-04', skills: ['lbo.paper', 'lbo.returns'], level: 3, asks: 3,
    ask: 'A paper LBO takes shortcuts. Which way does each one push the answer?',
    short: 'Flat interest makes the return a bit too low, because real interest falls as the debt gets paid. Leaving out fees makes it too high. $15m of fees on a $200m check takes 2.5 times down to 2.3, almost two points a year. Leaving out working capital makes it too high for a growing company, because growth ties up cash. And forgetting the managers’ shares makes it too high. So most shortcuts flatter the deal, and I’d say that when I give my answer.',
    full: 'Sizes for a fund that puts in $200m and gets $500m after five years, which is 20.1% a year. The flat interest line uses a deal with $250m of debt at 8%, all spare cash going to debt.\n\n| Shortcut | The answer is | Return becomes |\n|---|---|---:|\n| Interest on the opening debt every year | too low | 22.7% should be 23.3% |\n| No fees, when they were $15m | too high | 18.4% |\n| No working capital, when it takes $2m a year | too high | 19.6% |\n| Managers own 10% of the gain | too high | 18.6% |\n\nThey do not cancel out. Three of the four push the same way, and those three together take 20.1% down to about 17%.\n\nThat is fine for a table at an interview, where the point is to see whether you know how the pieces fit. It would not be fine in front of an investment committee.',
    points: [
      { id: 'interest', text: 'Flat interest: the return comes out slightly too low.', must: true },
      { id: 'fees', text: 'No fees: too high.', must: true },
      { id: 'wc', text: 'No working capital: too high if the company grows.' },
      { id: 'overall', text: 'Overall, most shortcuts make the deal look better than it is.' },
    ],
    trap: 'Saying the shortcuts even out. Flat interest is the only one that makes the deal look worse than it is, and leaving out the fees is enough to outweigh it.',
    follow: [
      { ask: 'If you had five more minutes, which one would you fix?', answer: 'Fees. They’re one number, they go straight onto my check, and here they cost almost two points of return.' },
      { ask: 'Is selling at the multiple you paid a shortcut too?', answer: 'It’s more of a choice. Nobody knows the real one, and using the same one keeps me from counting on luck. For a deal done at a very high price, I’d use a lower one.' },
    ],
  },
  {
    id: 'lbo.paper-05', skills: ['lbo.paper', 'lbo.debt'], level: 2, asks: 3,
    ask: 'EBITDA is $80m. Interest is $30m, depreciation is $10m, capital spending is $14m, and working capital takes another $1m. Tax is 25%. How much debt can the company pay off this year?',
    short: '$25m. Tax first: $80m less $10m of depreciation less $30m of interest is $40m of profit, so tax is $10m. Then I go back to EBITDA and take off everything that’s paid in cash: $30m of interest, $10m of tax, $14m of capital spending and $1m of working capital. That’s $55m, which leaves $25m. Depreciation only counts once, to work out the tax. It isn’t cash, so I don’t take it off again.',
    full: 'Two short lists are safer than one long one. In $ millions:\n\n| Profit, to get the tax | | Cash, to get the answer | |\n|---|---:|---|---:|\n| EBITDA | 80 | EBITDA | 80 |\n| Depreciation | (10) | Interest | (30) |\n| Interest | (30) | Tax | (10) |\n| Before tax | 40 | Capital spending | (14) |\n| Tax at 25% | 10 | Working capital | (1) |\n| | | **Left for debt** | **25** |\n\nThe other road gets to the same place. Net income is 30. Add back 10 of depreciation, take off 14 and 1, and you have 25. That is how the [[cash flow statement]] does it.\n\nIn a buyout this number is what everything depends on. It is the cash that turns the lenders’ part of the company into the owners’ part, year after year.\n\n> note: This takes all $30m of interest off the profit. In the US a large company can deduct interest only up to about 30% of EBITDA, so $24m here. Then tax is $11.5m and $23.5m is left. Mention it, and use the simple version unless they ask.',
    points: [
      { id: 'tax', text: 'Works out tax on profit after depreciation and interest: $10m.', must: true },
      { id: 'cash', text: 'Takes interest, tax, capital spending and working capital off EBITDA.', must: true },
      { id: 'answer', text: 'Arrives at $25m.', must: true },
    ],
    trap: 'Taking depreciation off as if it were cash, which gives $15m. The cash went out when the machines were bought, and this year’s purchases are already in the $14m.',
    follow: [
      { ask: 'The debt costs 10%. If nothing else changes, how much better is next year?', answer: 'Paying off $25m saves $2.5m of interest. After tax that’s about $1.9m more, and it can go to debt as well. So the paydown speeds up a little every year.' },
      { ask: 'How far could EBITDA fall before there’s nothing left for debt?', answer: 'To about $47m. A dollar less of EBITDA costs 75 cents of cash, because tax falls too. So $25m of spare cash covers a drop of about $33m.' },
    ],
    options: [
      { text: '$25m', correct: true, why: '80 less 30 of interest, 10 of tax, 14 of capital spending and 1 of working capital.' },
      { text: '$15m', why: 'This takes off depreciation as if it were paid in cash.' },
      { text: '$35m', why: 'This forgets the $10m of tax.' },
      { text: '$22.5m', why: 'This works out tax without taking depreciation off first, so the tax is too high.' },
    ],
  },
  {
    id: 'lbo.paper-06', skills: ['lbo.paper', 'lbo.value'], level: 3, asks: 3,
    ask: 'You pay $500m for a company, half of it debt, and none of the debt gets paid down. You sell in five years at the same multiple. How fast does EBITDA have to grow for you to make three times your money?',
    short: 'About 15% a year. I put in $250m, so three times is $750m. The $250m of debt is still there, so the company has to sell for $1bn, twice what I paid. At the same multiple, that means EBITDA has to double. Doubling in five years takes about 15% a year. Very few companies do that without buying others. So if somebody shows me a plan for three times, I’d ask how much of it comes from paying off debt or cutting costs.',
    full: 'Work backward: what do I need, what has to be repaid, so what must the company be worth?\n\n{{ (3 * 250 + 250) / 500 = 2 }}\n\nThe growth you need over five years, at the same multiple:\n\n| You want | No debt paid off | $100m paid off |\n|---|---:|---:|\n| 2x | 8.4% | 5.4% |\n| 2.5x | 11.8% | 9.2% |\n| 3x | 14.9% | 12.5% |\n\nYou can see two things in this table. Doubling your money takes only 8.4% growth, because the debt makes your part grow faster than the company. And paying off $100m along the way saves you two to three points of growth a year.\n\nThis is a good way to test any plan. Skip the model, ask what growth it needs, and then ask when this company last grew that fast.',
    points: [
      { id: 'need', text: 'Three times $250m is $750m.', must: true },
      { id: 'value', text: 'Adds back the $250m of debt: the company must be worth $1bn.', must: true },
      { id: 'double', text: 'So EBITDA has to double, which is about 15% a year.', must: true },
      { id: 'real', text: 'Comments on whether that is realistic.' },
    ],
    trap: 'Saying EBITDA has to triple because you want three times your money. The debt stays the same size, so doubling the company is enough to triple your part.',
    follow: [
      { ask: 'And if the company pays off $100m on the way?', answer: 'Then it only has to sell for $900m. EBITDA has to grow 80%, which is about 12.5% a year.' },
      { ask: 'You only believe in 8% growth. What do you make?', answer: 'After five years the company is worth about $735m. Less $250m of debt, I get $485m, so 1.9 times, or about 14% a year. I’d want a lower price.' },
    ],
    options: [
      { text: 'About 15% a year', correct: true, why: 'The company has to be worth $1bn, twice the price, and doubling in five years is about 15% a year.' },
      { text: 'About 25% a year', why: 'That is how fast your own money grows. The company itself only has to double.' },
      { text: 'About 8% a year', why: 'That is enough to double your money. For three times you need more.' },
      { text: 'About 40% a year', why: 'That is 200% divided by five, for a company that triples. It only has to double.' },
    ],
  },
];
