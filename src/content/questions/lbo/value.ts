/** Where the gain in a buyout comes from: growth, debt paid down, and the multiple. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'lbo.value-01', skills: ['lbo.value', 'lbo.basics'], level: 2, asks: 5,
    ask: 'Where does the return in a buyout come from?',
    short: 'Three places. The company’s profit grows, its debt gets paid down, and sometimes it sells for a higher multiple than the fund paid. Say I pay ten times $50m of EBITDA, with $300m of debt and $200m of my own. If EBITDA grows to $60m, the company is worth $100m more. If it pays off $100m of debt, that’s $100m more for me. If someone pays twelve times instead of ten, that’s another $100m. I’d count on the first two, because nobody controls the third.',
    full: 'Change one thing at a time. The start is a $500m company, ten times $50m of [[EBITDA]], with $300m of debt and $200m from the fund.\n\n| What changes in five years | Company | Debt left | The fund has | Yearly |\n|---|---:|---:|---:|---:|\n| Nothing | $500m | $300m | $200m | 0% |\n| EBITDA grows to $60m | $600m | $300m | $300m | 8.4% |\n| $100m of debt is paid off | $500m | $200m | $300m | 8.4% |\n| It sells at 12 times | $600m | $300m | $300m | 8.4% |\n| All three | $720m | $200m | $520m | 21.1% |\n\nAll three together gain $320m, which is $20m more than the three added up. The higher multiple also applies to the $10m of new EBITDA.\n\nWhere a gain comes from matters as much as its size. Growth lasts, and the next owner will pay for it. Paying off debt needs steady cash and little else. The multiple depends on what buyers are willing to pay in the year of the sale.',
    points: [
      { id: 'growth', text: 'EBITDA grows, so the company is worth more at the same multiple.', must: true },
      { id: 'debt', text: 'The company pays down debt with its own cash.', must: true },
      { id: 'multiple', text: 'It may sell at a higher multiple than it was bought at.', must: true },
      { id: 'trust', text: 'Says which ones to rely on, and that nobody controls the multiple.' },
    ],
    trap: 'Saying that the borrowing itself creates the return. Borrowing makes the fund’s check smaller, so the same gain is a bigger part of it. The gain still has to come from one of these three.',
    follow: [
      { ask: 'Growth, a higher multiple, or paying down debt: which would you most like to see?', answer: 'Growth that comes from the business itself, because it lasts and the next buyer pays for it. Paying down debt is the most predictable. If a plan needs the multiple to go up, I’d want to see it work without that first.' },
      { ask: 'Why does paying down debt count as a gain? The company used its own cash.', answer: 'It’s my company, so it’s my cash. The company is still worth $500m, and lenders are owed $100m less of it. That $100m is now mine.' },
    ],
    options: [
      { text: 'Growth in profit, debt paid down, and a higher multiple at the sale', correct: true, why: 'Each one raises what is left for the owners after the lenders are paid.' },
      { text: 'Yearly dividends, fees from the company, and tax saved on interest', why: 'In most buyouts the spare cash goes to lenders, so there is little to pay out. Fees and tax are small next to the gain at the sale.' },
      { text: 'Buying below the true price, and selling again as soon as possible', why: 'A low price helps. A quick sale only helps if the company is worth more by then, and that has to come from somewhere.' },
      { text: 'The debt, because it costs less than what the stock market returns', why: 'Cheap debt makes a gain bigger on a smaller check. It does not create the gain.' },
    ],
  },
  {
    id: 'lbo.value-02', skills: ['lbo.value', 'lbo.returns'], level: 3, asks: 3,
    ask: 'You paid ten times $50m of EBITDA, with $300m of debt. Five years later you sell for eleven times $70m, with $200m of debt left. Split your gain for me.',
    short: 'I put in $200m. I sell for $770m, repay $200m and get $570m, so the gain is $370m. Growth is $20m of extra EBITDA at the ten times I paid, so $200m. The extra turn on the $70m I sold is another $70m. And $100m of debt was paid off. That adds up to $370m. So a bit more than half is growth, a bit more than a quarter is debt, and the rest is the multiple.',
    full: 'Start with the total, so that you have something to check against. $570m back on $200m is 2.85 times, about 23% a year, and a gain of $370m.\n\n| | The sum | Gain | Share |\n|---|---|---:|---:|\n| Growth | $20m at 10 times | $200m | 54% |\n| Higher multiple | 1 more on $70m | $70m | 19% |\n| Debt paid off | $300m less $200m | $100m | 27% |\n| **Total** | | **$370m** | **100%** |\n\nThere is a choice hidden in there. $20m of the gain is the extra turn on the extra EBITDA, so it needs both. Here it sits with the multiple. You could put it with growth instead: $20m at 11 times is $220m, and one turn on the old $50m is $50m. Some people give it a line of its own. Say which way you did it, and check that the parts add up.\n\nWith fees, there would be one more line, with a minus.',
    points: [
      { id: 'total', text: 'Starts with the total: $570m back on $200m, a gain of $370m.', must: true },
      { id: 'growth', text: 'Growth: $20m of EBITDA at the old ten times, $200m.', must: true },
      { id: 'multiple', text: 'Multiple: one more turn on $70m, $70m.', must: true },
      { id: 'debt', text: 'Debt paid off: $100m.', must: true },
      { id: 'check', text: 'Checks that the parts add up to the total.' },
    ],
    trap: 'Taking growth at eleven times and also the extra turn on all $70m. That counts the same $20m twice, and the parts come to $390m.',
    follow: [
      { ask: 'You’re an investor in this fund. Which part impresses you?', answer: 'The $200m from growth, if it came from the business and wasn’t bought. I’d ask how much was higher prices, how much was new customers, and how much was other companies it took over. The $70m from the multiple may only mean that everything got more expensive.' },
      { ask: 'What would you have made without the extra turn?', answer: 'I’d have had $500m, which is 2.5 times, or about 20% a year. So the extra turn was worth about three points a year.' },
    ],
    options: [
      { text: '$200m from growth, $70m from the multiple, $100m from debt', correct: true, why: '$20m at ten times, one more turn on $70m, and $100m less debt. Together that is $370m.' },
      { text: '$220m from growth, $70m from the multiple, $100m from debt', why: 'This adds up to $390m. The $20m that needs both growth and the extra turn is in there twice.' },
      { text: '$200m from growth, $50m from the multiple, $100m from debt', why: 'This adds up to $350m. The extra turn also applies to the $20m of new EBITDA.' },
      { text: '$270m from growth, none from the multiple, $100m from debt', why: 'The total is right. But one of the eleven turns was not there when you bought, and that is $70m.' },
    ],
  },
  {
    id: 'lbo.value-03', skills: ['lbo.value', 'lbo.exit'], level: 2, asks: 4,
    ask: 'Your model buys at ten times and sells at twelve. Talk me through that.',
    short: 'I’d take it out. Say EBITDA goes from $50m to $70m, and the deal makes 20% a year with ten times at both ends. At twelve times it shows 26%. So six points come from a guess about what buyers will pay in five years, and nobody controls that. I’d run it at ten, and also show nine, which gives 16.5%. If I think twelve is fair because the company has changed, I’d say why and show it on its own line.',
    full: 'The fund puts in $200m, EBITDA is $70m at the end, and $200m of debt is left.\n\n| Sold at | Price | The fund gets | Multiple | IRR |\n|---:|---:|---:|---:|---:|\n| 9x | $630m | $430m | 2.15x | 16.5% |\n| 10x | $700m | $500m | 2.5x | 20.1% |\n| 11x | $770m | $570m | 2.85x | 23.3% |\n| 12x | $840m | $640m | 3.2x | 26.2% |\n\nEach turn is worth about three points of return.\n\n[[Multiple expansion]] does happen, and there can be honest reasons to expect some:\n\n- The company is much larger, and larger companies usually sell for more.\n- What it sells has changed, for example from single projects to yearly contracts.\n- It was cheap because of a problem that has since been fixed.\n\nThere are also reasons to expect less. If you bought when prices were high, or if growth will have slowed by year five, use a lower multiple than you paid.\n\n> say: The deal has to work at the multiple I paid. Anything above that is extra.',
    points: [
      { id: 'same', text: 'The usual assumption is to sell at the multiple you paid.', must: true },
      { id: 'size', text: 'Shows how much of the return depends on it, such as 20% against 26%.', must: true },
      { id: 'lower', text: 'Tests a lower multiple as well.' },
      { id: 'reason', text: 'If a higher one stays in, gives a reason: size, a better mix, a problem fixed.' },
    ],
    trap: 'Defending it by saying that similar companies sell for twelve times. They do on the day you buy as well, and you are paying ten. Something about this company has to change before it sells like them.',
    follow: [
      { ask: 'When would you use a lower one?', answer: 'When I’m paying a high price, or when the company will grow more slowly by the time I sell. The buyer in year five is paying for years six to ten. If the fast growth is behind it, they’ll pay less.' },
      { ask: 'The company will be three times the size by then. Is that a good reason?', answer: 'It’s one of the better ones. A bigger company has more customers, more possible buyers and an easier time borrowing. I’d look at what companies of that size sell for, use part of the difference, and still show the return without it.' },
    ],
    options: [
      { text: 'Run it at ten, and show anything above that separately, with a reason', correct: true, why: 'Nobody controls what buyers will pay in five years, so the deal has to work without it.' },
      { text: 'Keep twelve, because the fund will have improved the company by then', why: 'The improvement is already in the higher EBITDA. Counting it again in the multiple needs a reason of its own.' },
      { text: 'Keep twelve, because multiples rise over time as the economy grows', why: 'A growing economy shows up in profit. Multiples go up and down, with no trend to count on.' },
      { text: 'Keep twelve, because lenders are paid first at any multiple', why: 'Lenders get the same $200m, so the whole extra price goes to the fund. That is why it moves the return so much.' },
    ],
  },
  {
    id: 'lbo.value-04', skills: ['lbo.value', 'lbo.returns'], level: 3, asks: 3,
    ask: 'A company never grows. EBITDA is $50m on the day you buy it and $50m on the day you sell it, at the same multiple. Can you still make money?',
    short: 'Yes, if I don’t pay too much. The whole gain has to come from paying off debt. Say the business makes $30m a year after tax and investment, before any interest. If I pay ten times, with $300m borrowed at 8%, it pays off $68m in five years. My $200m becomes $268m, only 6% a year. If I pay six times, with $200m borrowed, the same cash pays off about half the debt. My $100m doubles, and that’s 15% a year.',
    full: 'Without growth, the price decides everything. Compare the $30m a year that the business makes with what you paid for it.\n\n| | Pay 10x | Pay 6x |\n|---|---:|---:|\n| Price | $500m | $300m |\n| The business earns on that price | 6% | 10% |\n| The debt costs, after tax | 6% | 6% |\n| Debt on the first day | $300m | $200m |\n| Debt after five years | $232m | $99m |\n| The fund puts in | $200m | $100m |\n| The fund gets | $268m | $201m |\n| IRR | 6% | 15% |\n\nAt ten times, the business earns 6% on its price and the debt costs 6% after tax. Borrowing adds nothing, so you end up with 6% too. At six times, it earns 10% and part of the money costs 6%. The difference goes to you.\n\nPeople in this business say that you make your money when you buy. This is what they mean.',
    points: [
      { id: 'yes', text: 'Yes, because the company’s cash pays down debt.', must: true },
      { id: 'price', text: 'It depends on the price: a low multiple can work and a high one does not.', must: true },
      { id: 'numbers', text: 'Shows it, such as 6% a year at ten times and 15% at six.' },
      { id: 'cost', text: 'Compares what the business earns on its price with what the debt costs.' },
    ],
    trap: 'Saying no, because the company is worth the same at the end. The company is. Your part of it isn’t, because the lenders are owed less every year.',
    follow: [
      { ask: 'What if EBITDA shrinks by $2m a year instead?', answer: 'Then even the low price barely works. At six times, my $100m becomes about $117m, around 3% a year. At ten times, I lose money. A flat company and a shrinking one can look alike for a year or two, so I’d work hard to find out which one it is.' },
      { ask: 'Would you buy a company that doesn’t grow?', answer: 'At the right price, yes. I’d want to know why it doesn’t grow. A stable market is fine. If sales only hold up because prices rise every year while customers leave, the next five years could look much worse. And whoever buys it from me will ask the same question.' },
    ],
    options: [
      { text: 'Yes, if the price is low enough for its cash to pay off a lot of debt', correct: true, why: 'The company is worth the same, and lenders are owed less of it. The difference is yours.' },
      { text: 'No, because you sell the company for exactly what you paid for it', why: 'The price is the same. The debt is smaller, and that difference goes to you.' },
      { text: 'Yes, at any price, because borrowing always raises the return', why: 'Borrowing helps only when the business earns more on its price than the debt costs. At ten times here, it earns the same.' },
      { text: 'No, because nobody will lend to a company that does not grow', why: 'Lenders care about steady cash. Plenty of slow companies carry debt well.' },
    ],
  },
  {
    id: 'lbo.value-05', skills: ['lbo.value', 'lbo.exit'], level: 2, asks: 3,
    ask: 'You’re about to sell a company for ten times EBITDA. Which would you rather have: $10m more EBITDA, or $50m less debt?',
    short: 'The EBITDA. At ten times, $10m more of it makes the company worth $100m more, and all of that goes to the owners. $50m less debt is worth $50m. They’d be equal at five times. But I’d want to know where the $10m comes from. If it’s a cost that’s gone for good, I’ll take it. If it’s one lucky quarter, a buyer will see that and won’t pay ten times for it.',
    full: 'Measure both in the same place: what the owners get on the day of the sale.\n\n| Sold at | $10m more EBITDA | $50m less debt |\n|---:|---:|---:|\n| 4x | $40m | $50m |\n| 5x | $50m | $50m |\n| 10x | $100m | $50m |\n| 12x | $120m | $50m |\n\nNow the version a fund meets more often. It is the first year, the company has $50m of spare cash, and it can pay off debt or open new stores. Paying off $50m at 8% also saves interest, so in five years the debt is about $67m lower. The stores raise the sale price, and what they earn on the way pays off debt too. At ten times, stores that make $4.7m a year do as well as paying off the debt. That is less than 10% a year on the $50m.\n\nThe low bar is why funds like to invest in a company they own. The catch is certainty. Debt that is paid off stays paid off, and new stores can fail.',
    points: [
      { id: 'ebitda', text: 'The EBITDA, because at ten times it is worth $100m.', must: true },
      { id: 'debt', text: 'Less debt is worth its own amount, $50m.', must: true },
      { id: 'even', text: 'They are equal at five times.' },
      { id: 'lasting', text: 'The EBITDA has to last, or a buyer will not pay for it.' },
    ],
    trap: 'Choosing the debt because $50m is the bigger number. A buyer pays ten times for a dollar of EBITDA. A dollar of debt is only worth a dollar.',
    follow: [
      { ask: 'A manager finds $3m a year of costs to cut, a month before the sale. What’s that worth?', answer: 'At ten times, $30m on paper. A buyer will ask whether it’s really done. Have the people left, and is the new contract signed? If it’s only a plan, they’ll pay for part of it or none. It’s worth more if it’s done a year earlier, when it shows in the numbers.' },
      { ask: 'What would make you take the $50m?', answer: 'A lower multiple, or doubts about the $10m. A small construction firm might sell for four times. Then the EBITDA is worth $40m, and I’d rather have the debt gone.' },
    ],
    options: [
      { text: '$10m more EBITDA', correct: true, why: 'At ten times it adds $100m to the price. The debt is worth $50m.' },
      { text: '$50m less debt', why: 'It is the bigger number, and it is only worth $50m to the owners.' },
      { text: 'They are worth the same', why: 'That would be right at five times EBITDA. This company sells for ten.' },
      { text: 'It depends on the interest rate', why: 'You are selling now, so the debt is repaid at its own amount. The rate no longer matters.' },
    ],
  },
  {
    id: 'lbo.value-06', skills: ['lbo.value', 'ma.synergy'], level: 2, asks: 3,
    ask: 'A fund buys a company, and then has it buy five small competitors. How does that make money?',
    short: 'Small companies usually sell for less. Say the main company is worth ten times EBITDA, and the small ones cost six. Five of them with $4m of EBITDA each cost $120m. Inside the bigger company, that $20m of EBITDA is worth $200m. So that’s $80m before anybody has improved anything. Then come the savings, such as one accounting team instead of six. But it only works if the next buyer really pays ten times for all of it, and that means turning six companies into one.',
    full: 'Why would the same $4m of profit be worth more inside a bigger company? On its own, a small one may depend on its owner, on two customers and on one town. Few buyers will look at it, and lenders give it less. Inside something larger, each of those problems matters less.\n\n| | EBITDA | Multiple | Value |\n|---|---:|---:|---:|\n| Paid for the five | $20m | 6x | $120m |\n| Worth as part of the whole | $20m | 10x | $200m |\n| **Gain** | | | **$80m** |\n\nSuppose the fund put in $200m and would have got $500m. Another $80m takes its return from about 20% a year to about 24%.\n\nThe first company is called the [[platform company|platform]], and the others are [[add-on acquisition|add-ons]]. It is common where there are thousands of small owners, such as dental offices, vets and car washes.\n\nThe work is the hard part: six sets of books, six ways of paying people, and former owners who have their money and may leave. If a buyer still sees six small companies at the end, it will pay a price for six small companies.',
    points: [
      { id: 'cheap', text: 'Small companies are bought at a lower multiple than the whole is worth.', must: true },
      { id: 'numbers', text: 'Shows it, such as six times in and ten times out.', must: true },
      { id: 'savings', text: 'Combining them can also save costs.' },
      { id: 'risk', text: 'Names what can go wrong: putting them together, or a buyer who will not pay the higher multiple.', must: true },
    ],
    trap: 'Calling it free money. The $80m is only on paper until somebody pays ten times for the whole, and a loose bundle of small companies does not get that.',
    follow: [
      { ask: 'Where does the money to buy the small ones come from?', answer: 'Mostly from new loans, and from the company’s own cash. Lenders often agree to it when the first deal is done. Say the five cost $120m. At 8% the interest is $9.6m a year, and they bring in $20m of EBITDA, so they can carry it.' },
      { ask: 'Say the big one is worth ten times EBITDA and the small ones cost nine. Would you still do it?', answer: 'In my example the gain on paper is then $20m, and one bad purchase wipes it out. I’d only do it if the savings were large and I could name them.' },
    ],
  },
  {
    id: 'lbo.value-07', skills: ['lbo.value', 'acct.is'], level: 2, asks: 3,
    ask: 'The plan takes EBITDA from $50m to $70m in five years. How would a fund get there?',
    short: 'Sell more, keep more of each sale, or buy other companies. Say sales are $250m and the company keeps 20% of them. If sales grow 5% a year, they reach $319m, and EBITDA is about $64m with nothing else changed. If it also keeps 22% instead of 20%, that’s about $70m. So roughly two thirds comes from growth, and one third from better prices and lower costs. Then I’d ask who’s going to do each piece, and by when.',
    full: '| | Today | Year five, growth only | Year five, growth and margin |\n|---|---:|---:|---:|\n| Sales | $250m | $319m | $319m |\n| [[EBITDA margin]] | 20% | 20% | 22% |\n| EBITDA | $50m | $64m | $70m |\n| Value at 10x | $500m | $638m | $702m |\n\nTwo points of margin are worth $64m here. So funds spend a lot of time on things that sound dull:\n\n- **Prices.** Some companies have not raised them in years. 1% more on $250m of sales is $2.5m, and nearly all of it is profit.\n- **Purchasing.** Fewer suppliers and better contracts.\n- **Sales pay.** Paying people for profitable orders instead of large ones.\n- **Mix.** Dropping work that loses money.\n\nGrowth takes longer and uses cash, for staff, stock and new branches. That cash is then missing when it is time to pay down debt, so the plan has to count it.\n\nCuts are quicker, and they run out. A company that stops training people and looking after its machines earns more for two years and less after that.',
    points: [
      { id: 'sales', text: 'Selling more: new customers, new places, higher prices.', must: true },
      { id: 'margin', text: 'Keeping more of each sale: prices, purchasing, lower costs.', must: true },
      { id: 'split', text: 'Puts numbers on it, such as about $14m from growth and $6m from margin.' },
      { id: 'limits', text: 'Knows that growth uses cash and that cuts run out.' },
    ],
    trap: 'Saying that they cut costs, and stopping there. In this plan, growing 5% a year at the same margin does two thirds of the work.',
    follow: [
      { ask: 'Which is easier to believe, the growth or the margin?', answer: 'It depends on the past. If sales have grown 5% a year for ten years, I’ll believe five more. If the margin has been 20% all that time, I want a list: which costs, how much for each, and who does it. The list has to add up to $6.4m a year.' },
      { ask: 'Prices go up 3% and no customer leaves. What’s that worth?', answer: '3% of $250m is $7.5m, and almost all of it is profit. EBITDA goes up 15%, to $57.5m, and at ten times that’s worth $75m. It’s the first thing I’d look at. The risk is that customers leave later, when their contracts are up.' },
    ],
  },
];
