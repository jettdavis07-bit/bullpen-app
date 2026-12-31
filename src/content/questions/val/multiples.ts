/** What a multiple says, and why one company gets a higher one than another. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'val.multiples-01', skills: ['val.multiples'], level: 1, asks: 3,
    ask: 'What does it mean when a banker says a company trades at 10 times?',
    short: 'It means the whole company is worth 10 times what it makes in a year, and in banking that usually means EBITDA. If it makes $40m, investors are pricing it at $400m, debt included. That lets you compare companies of different sizes. By itself, 10 is neither high nor low. I’d ask 10 times what, for which year, and where similar companies trade. If the rest of the group is at 7, investors expect something better from this one.',
    full: 'Apartments get compared by price per square foot. One costs $300,000 and has 1,000 square feet. Another costs $540,000 and has 1,800. Both are $300 a foot, so you can see they are priced alike even though one costs far more.\n\nA [[multiple]] does that for companies. The price goes on top, and one year of earnings goes underneath.\n\n| | Small company | Large company |\n|---|---|---|\n| Enterprise value | $400m | $5,000m |\n| EBITDA | $40m | $500m |\n| EV / EBITDA | 10.0x | 10.0x |\n\nAsk three things before you react to one:\n\n1. **Times what?** [[EBITDA]], net income and revenue all give different numbers.\n2. **Which year?** Last year or next year.\n3. **Next to whom?** 10 is high for a steel maker and low for a fast-growing software company.',
    points: [
      { id: 'price', text: 'Says the company is worth 10 times one year of EBITDA, or of whatever measure is used.', must: true },
      { id: 'example', text: 'Gives an example in dollars, such as $40m and $400m.' },
      { id: 'compare', text: 'Says it only means something next to similar companies.', must: true },
    ],
    trap: 'Comparing a multiple of EBITDA with a P/E. 10 times net income is a much lower price than 10 times EBITDA, because net income is what is left after interest, tax and depreciation.',
    follow: [
      { ask: 'So do you get your money back in ten years?', answer: 'No, not from EBITDA. This company might pay $7.5m of tax and $10m for new equipment, so it keeps $22.5m of its $40m. At that rate it takes nearly 18 years. Buyers accept it because they expect the cash to grow.' },
      { ask: '10 times last year, or 10 times next year?', answer: 'You have to ask, because it matters. If EBITDA grows 25%, 10 times last year is 8 times next year. A seller will usually quote the one that sounds cheaper.' },
    ],
    options: [
      { text: 'It is worth ten times what it makes in a year', correct: true, why: 'Usually that means enterprise value over EBITDA. Ask which year.' },
      { text: 'A buyer gets the price back in ten years', why: 'EBITDA is before tax and new equipment, so it takes longer, unless the company grows.' },
      { text: 'Its stock has gone up tenfold since it listed', why: 'That is a return on the stock. A multiple compares today’s value with a year of earnings.' },
      { text: 'It has ten times as much debt as cash', why: 'A multiple is about price. Debt is measured against EBITDA on its own.' },
    ],
  },
  {
    id: 'val.multiples-02', skills: ['val.multiples', 'dcf.tv'], level: 2, asks: 5,
    ask: 'Two companies in the same industry. One trades at 15 times EBITDA and the other at 8. Why might that be?',
    short: 'Mostly growth, risk, and how much of the EBITDA turns into cash. Say both make $100m. The first turns $60m of it into cash, grows 4% a year, and investors want 8% to own it. That’s worth $1.5bn, or 15 times. The second turns $56m into cash, grows 2%, and they want 9%. That’s $800m, or 8 times. So small differences in growth and risk make a big difference in price. Before any of that, I’d check that EBITDA means the same thing at both.',
    full: 'A company that pays out steady, growing cash is worth\n\n{{ Value = cash flow next year / (required return - growth) }}\n\n| | At 15 times | At 8 times |\n|---|---|---|\n| [[EBITDA]] | $100m | $100m |\n| Cash after tax and investment | $60m | $56m |\n| What investors want | 8% | 9% |\n| Growth for good | 4% | 2% |\n| The gap between them | 4% | 7% |\n| Value | $1,500m | $800m |\n\nThe cash is almost the same. The gap does the work: $60m over 4%, against $56m over 7%.\n\nIn an interview, put something real behind each word:\n\n- **Growth:** customers it is still winning, prices it can raise.\n- **Risk:** one big customer, sales that vanish in a recession, short contracts.\n- **Cash:** how much equipment and [[working capital]] it needs to keep going.',
    points: [
      { id: 'growth', text: 'Names growth.', must: true },
      { id: 'risk', text: 'Names risk, or how steady the earnings are.', must: true },
      { id: 'cash', text: 'Names how much of EBITDA becomes cash: equipment, tax, working capital.' },
      { id: 'number', text: 'Shows with numbers that small differences make a large gap.' },
      { id: 'clean', text: 'Checks that EBITDA is normal and measured the same way at both.' },
    ],
    trap: 'Saying the one at 15 is overvalued. That is possible, but first look for what investors are paying for.',
    follow: [
      { ask: 'A company turns $100m of EBITDA into $60m of cash, and investors want 8%. Growth slows from 4% to 3%. What happens to its multiple?', answer: '$60m divided by 5% is $1.2bn, so it falls from 15 times to 12. One point of growth takes off three turns, or $300m. In real life, slower growth also needs less new money, so there would be a little more cash and the fall would be smaller.' },
      { ask: 'Could the whole gap be accounting?', answer: 'A good part of it could be. One may add stock pay back to EBITDA while the other doesn’t, or one may be coming off a terrible year. I’d put both on the same basis before explaining anything.' },
    ],
    options: [
      { text: 'It should grow faster, with less risk, and keep more of its EBITDA as cash', correct: true, why: 'Those three explain most gaps between companies in the same industry.' },
      { text: 'It is a much larger company, so its EBITDA and its value are both larger', why: 'A multiple divides by EBITDA, so size is already taken out. Being large can still help a little, by making the company safer.' },
      { text: 'It has borrowed more money, which has raised its enterprise value', why: 'Swapping equity for debt leaves enterprise value about where it was.' },
      { text: 'It has a higher share price, because investors like the stock', why: 'A share price alone says nothing. It depends on how many shares there are.' },
    ],
  },
  {
    id: 'val.multiples-03', skills: ['val.multiples'], level: 2, asks: 4,
    ask: 'One stock has a P/E of 25 and another has a P/E of 12. Which one is cheaper?',
    short: 'You can’t tell from the P/E. It says what you pay for a dollar of this year’s earnings, and nothing about how fast that dollar grows. Say both earn $1 a share. If the one at 25 grows 25% a year, it earns $1.95 in three years, and today’s price is about 13 times that. If the one at 12 grows 3%, it earns $1.09, and today’s price is about 11 times that. The gap has nearly closed. I’d ask about growth, risk and debt before I called either one cheap.',
    full: 'Follow both for five years.\n\n| | Grows 25% | Grows 3% |\n|---|---|---|\n| Share price today | $25.00 | $12.00 |\n| Earnings per share today | $1.00 | $1.00 |\n| In three years | $1.95 | $1.09 |\n| Today’s price over that | 12.8x | 11.0x |\n| In five years | $3.05 | $1.16 |\n| Today’s price over that | 8.2x | 10.4x |\n\nBy the fifth year, the one that looked expensive is cheaper. That is what the buyers at 25 times are counting on, and they are wrong if the growth stops early.\n\nThere is a shortcut called the [[PEG ratio]]: P/E divided by growth. Here it is 25 over 25, or 1, against 12 over 3, or 4. The lower one looks better value. Treat it as rough. It ignores risk, and it assumes the growth lasts.',
    points: [
      { id: 'cannot', text: 'Says the P/E alone does not tell you.', must: true },
      { id: 'growth', text: 'Brings in growth, with an example.', must: true },
      { id: 'risk', text: 'Mentions risk, debt or one-off earnings as other reasons for the gap.' },
    ],
    trap: 'Answering “the one at 12” without a question. Investors may expect its earnings to fall, and then it is not cheap at all.',
    follow: [
      { ask: 'What if the one at 25 only grows 10% a year?', answer: 'If it earns $1 a share now, it earns $1.33 in three years, and today’s price is still nearly 19 times that. The price only makes sense if much faster growth arrives.' },
      { ask: 'How could a P/E of 12 fool you?', answer: 'If earnings are about to drop. Say they halve next year: the same price is then 24 times earnings. It could also be low because the company has a lot of debt, which makes the shares riskier.' },
    ],
    options: [
      { text: 'Neither, until you know their growth, risk and debt', correct: true, why: 'A P/E looks at one year. Two stocks can swap places once growth is counted.' },
      { text: 'The one at 12, because you pay less for each dollar earned', why: 'You pay less for a dollar of this year’s earnings. The other one’s dollar may triple in five years.' },
      { text: 'The one at 25, because investors think it is better', why: 'They do, and it is already in the price. Better and cheaper are different things.' },
      { text: 'The one at 12, because it can rise until it reaches 25', why: 'It would need a reason to. A low P/E often stays low because growth is low.' },
    ],
  },
  {
    id: 'val.multiples-04', skills: ['val.multiples', 'dcf.tv'], level: 3, asks: 3,
    ask: 'One company grows faster than its rival and still trades at a lower multiple. How can that be?',
    short: 'Growth costs money, and it only adds value if the money earns more than it costs. Say investors want 10%. The first company grows 5% a year, but the money it puts in to do that earns only 8%. The rival grows 3% and earns 20%. Both make $75m after tax on $100m of EBIT. The first has to put most of that back in and has $28m left. The rival has $64m left. On those numbers, the fast one is worth 5.6 times EBIT and the slow one 9.1.',
    full: 'A coffee chain opens a new shop for $100,000. The shop earns $8,000 a year. The money cost $10,000 a year. The chain is growing, and each new shop makes its owners poorer.\n\n| | Grows 5% | Grows 3% |\n|---|---|---|\n| Profit after tax | $75m | $75m |\n| Return on new money | 8% | 20% |\n| Put back in to grow | ($47m) | ($11m) |\n| Cash left for investors | $28m | $64m |\n| Value, if they want 10% | $563m | $911m |\n| EV / EBIT, on $100m | 5.6x | 9.1x |\n\nHow much has to go back in is growth divided by [[return on invested capital]]. To grow 5% while earning 8%, that is 5 over 8, or 62.5% of profit. To grow 3% while earning 20%, it is only 15%. The table treats both growth rates as lasting for good. No company outgrows the economy forever, so use it for the direction.\n\n> rule: Growth adds value when new money earns more than investors want for it. When it earns less, growth takes value away.',
    points: [
      { id: 'cost', text: 'Says growth takes money, and the return on that money decides whether it helps.', must: true },
      { id: 'example', text: 'Gives an example of growth that earns less than investors want.' },
      { id: 'cash', text: 'Says the fast one has less cash left, because more has to go back in.' },
      { id: 'other', text: 'Allows for other reasons, such as risk, or growth that is not expected to last.' },
    ],
    trap: 'Assuming that growth always raises a multiple. It does when new money earns a good return, and that is the usual case, so people forget the condition.',
    follow: [
      { ask: 'What if the money a company puts into growing earns exactly what investors want?', answer: 'Then growth makes no difference to the value. If both are 10% and tax is 25%, a company is worth 7.5 times EBIT whether it grows 5% a year or stands still.' },
      { ask: 'Have you seen this happen anywhere?', answer: 'US shale in the 2010s. Producers raised output quickly and spent more on drilling than their wells brought in. In the end investors stopped rewarding the growth and asked for cash back.' },
    ],
    options: [
      { text: 'The money it spends on growing earns less than investors want', correct: true, why: 'Then each step of growth takes value away, and the multiple falls.' },
      { text: 'It has more debt than its rival, and debt lowers EV/EBITDA', why: 'Enterprise value counts the lenders too, so debt does not explain a gap this large.' },
      { text: 'Investors have not noticed how fast it is growing', why: 'Growth is the first thing they look at. Look for what they have noticed that you have not.' },
      { text: 'Fast growth always comes with a lower multiple', why: 'It usually comes with a higher one. The question is what the growth costs.' },
    ],
  },
  {
    id: 'val.multiples-05', skills: ['val.multiples', 'mkts.macro'], level: 2, asks: 4,
    ask: 'Interest rates go up. What happens to multiples, and who gets hurt the most?',
    short: 'Multiples usually fall. Investors can earn more from safe bonds, so they want more from stocks too, and cash that’s years away is worth less today. Fast growers are hurt the most, because most of their cash is still to come. Say a company will make $10m next year and grow 3% a year. If investors go from wanting 10% to wanting 11%, it loses 12.5% of its value. If it was growing 6%, it loses 20%. Companies with a lot of floating-rate debt are hit again through their interest bill.',
    full: 'If a savings account pays 1%, a stock that should return 7% looks good. If the account pays 5%, the same stock looks ordinary. Its price falls until the return is worth the risk again.\n\n| | Grows 3% | Grows 6% |\n|---|---|---|\n| Cash next year | $10m | $10m |\n| Value, if investors want 10% | $143m | $250m |\n| Value, if they want 11% | $125m | $200m |\n| Lost | 12.5% | 20% |\n\nThe faster one falls further because so much of its value sits in later years, and a higher [[discount rate]] takes more off every extra year. These sums treat the growth as lasting for good. No company outgrows the economy forever, so use them for the direction and expect real growth to slow.\n\nBuyers feel it as well. A buyout fund pays more interest and can borrow less, so it bids less. That is one reason fewer companies change hands when rates jump: sellers remember the old price, and buyers cannot pay it.',
    points: [
      { id: 'fall', text: 'Says multiples usually fall.', must: true },
      { id: 'why', text: 'Says why: investors want a higher return, so future cash is worth less today.', must: true },
      { id: 'who', text: 'Says fast growers fall the most, because their cash is further away.' },
      { id: 'debt', text: 'Mentions companies with floating-rate debt, or buyers who can borrow less.' },
    ],
    trap: 'Saying it hurts everyone the same. How far a multiple falls depends on how far away the cash is.',
    follow: [
      { ask: 'Sometimes rates go up and stocks go up with them. How?', answer: 'Rates often rise because the economy is strong, so investors expect more growth at the same time. If growth and the return they want go up by the same amount, the two cancel. If growth goes up by more, prices rise.' },
      { ask: 'Who is hurt the least?', answer: 'Companies that get their cash soon and owe very little. Some banks even gain, because what they charge on loans goes up sooner than what they pay on deposits. That depends on the bank.' },
    ],
    options: [
      { text: 'They fall, and fast growers fall the most', correct: true, why: 'More of a fast grower’s cash is years away, and that is what loses the most value.' },
      { text: 'They fall by about the same for every company', why: 'It depends on how far away the cash is, and on how much floating-rate debt there is.' },
      { text: 'They rise, because companies earn more on their cash', why: 'Most companies owe more than they hold, and investors want a higher return from all of them.' },
      { text: 'They stay put, because EBITDA has not changed', why: 'EBITDA is the bottom of the multiple. What investors will pay for it is the top, and that falls.' },
    ],
  },
  {
    id: 'val.multiples-06', skills: ['val.multiples', 'val.ltm'], level: 3, asks: 3,
    ask: 'A steel company trades at 20 times EBITDA. A good software company trades at 15. Is steel the better business?',
    short: 'Probably not. Steel goes through booms and slumps, so I’d guess its EBITDA is at a low point. Say investors think the company is worth about $1bn over time. In a slump it makes $50m, and that shows as 20 times. In a normal year it makes $125m, and it’s at 8. At the peak it makes $200m, and it’s at 5. The price moves much less than the profit, because investors look past this year. So with steel, 20 times often means a slump, and 5 times can be a warning.',
    full: 'An ice cream shop makes almost nothing in January. Divide its price by twelve Januaries and it looks wildly expensive. Nobody buys it for January.\n\n| | Slump | Normal year | Peak |\n|---|---|---|---|\n| [[EBITDA]] | $50m | $125m | $200m |\n| Enterprise value | $1,000m | $1,000m | $1,000m |\n| EV / EBITDA | 20.0x | 8.0x | 5.0x |\n\nReal prices do move with the cycle, just by less than profits do.\n\nSo do not put a [[multiple]] on whatever year you happen to be in. Bankers use an average over a full cycle, or work out what a normal year looks like. For steel you will also see value per ton the mills can make, which does not depend on the year at all.\n\nThe same goes for chemicals, shipping, homebuilders and oil producers. Ask where they are in the cycle before you say cheap or expensive.',
    points: [
      { id: 'cycle', text: 'Says steel is cyclical, and EBITDA is probably at a low point.', must: true },
      { id: 'number', text: 'Shows the same price over different years, such as 20, 8 and 5 times.', must: true },
      { id: 'normal', text: 'Says to use a normal year, or an average over the cycle.' },
      { id: 'warn', text: 'Says a low multiple at the peak can be a warning.' },
    ],
    trap: 'Reading a high multiple as praise every time. With a cyclical company, it can mean this year’s profit has collapsed.',
    follow: [
      { ask: 'How would you work out a normal year?', answer: 'I’d take the average margin over a full cycle, good years and bad, and put it on today’s sales. Then I’d check that nothing has changed for good, such as a mill that has closed.' },
      { ask: 'So when a steel company trades at 5 times, is it cheap?', answer: 'Often the opposite. The profit under it may be unusually high. If you pay $1bn at the peak and EBITDA goes back to $125m, you have paid 8 times. People who buy these companies because the multiple is low often buy at the top.' },
    ],
  },
  {
    id: 'val.multiples-07', skills: ['val.multiples', 'val.comps'], level: 3, asks: 2,
    ask: 'Two companies have the same industry, the same growth and the same margins. One still trades lower. What would you look for?',
    short: 'A risk that growth and margins don’t show. I’d look at its largest customer, how long its contracts run, and how much of its EBITDA is left after new equipment. Say one customer is 40% of sales. Losing it would take EBITDA from $50m to $20m, and buyers think there’s a one in four chance. On average they expect $42.5m. At 9 times, that’s $383m, or about 7.7 times what it makes today. Nothing in the growth or the margin would have told you.',
    full: 'Growth and margin describe an average year. A price also has to cover the years that go wrong.\n\n| | Chance | EBITDA |\n|---|---|---|\n| The customer stays | 75% | $50m |\n| The customer leaves | 25% | $20m |\n| **What buyers expect** | | **$42.5m** |\n\nWithout that customer problem, the company would be worth 9 times $50m, or $450m. With it, $383m.\n\nOther places to look:\n\n- **Cash.** Two companies can have the same [[EBITDA]], and one spends five times as much on equipment.\n- **What counts as EBITDA.** One may be adding back more than the other.\n- **Bills to come.** A lawsuit, a cleanup, a pension plan that is short.\n- **The shares.** If a family holds 70%, few shares trade, and nobody can bid for the company without the family.',
    points: [
      { id: 'customer', text: 'Names something that growth and margins do not show, such as one large customer, short contracts, or a low return on the money it invests.', must: true },
      { id: 'cash', text: 'Looks at how much of EBITDA becomes cash.' },
      { id: 'number', text: 'Shows how a risk turns into a lower multiple.' },
      { id: 'other', text: 'Names something else worth checking: add-backs, a lawsuit, or who holds the shares.' },
    ],
    trap: 'Concluding that it is undervalued because the averages match. Assume the market knows something, and go and find it.',
    follow: [
      { ask: 'What could the company do to close the gap?', answer: 'Show that the risk is smaller than people think. A signed five-year contract with that customer would do the most. Then win other customers, so that the 40% comes down.' },
      { ask: 'Could it just be that it has more debt?', answer: 'That would explain a lower P/E. EV/EBITDA counts the lenders as well, so ordinary debt barely moves it. If the debt is so heavy that customers start to worry, it hurts the business itself, and then the multiple does fall.' },
    ],
  },
  {
    id: 'val.multiples-08', skills: ['val.multiples', 'ma.process'], level: 2, asks: 2,
    ask: 'The owner of a company with $8m of EBITDA wants to sell in two years. What could she do now to get a better multiple?',
    short: 'Take away the things that make a buyer nervous. In a company this size the owner often does all the selling, so I’d have her hire a sales manager and hand over the customers. I’d get the accounts audited, and put handshake deals into written contracts. None of that needs more sales. Going from 6 times to 7.5 on $8m is worth $12m to her. And two years is about right, because buyers ask for a few years of history, and changes made a month before a sale convince nobody.',
    full: 'If you were selling a car, you would fix the warning light before the first person came to look at it.\n\n| What worries a buyer | What she can do now |\n|---|---|\n| Customers only deal with her | Hire a sales manager, and hand them over one by one |\n| Nobody has checked the accounts | Have the next two years audited |\n| Sales start from zero each January | Sell service contracts that renew |\n| One customer is a third of sales | Win others, and sign that one for longer |\n| Family cars and trips in the costs | Take them out, so [[EBITDA]] is clean |\n\nAt 6 times, the company is worth $48m. At 7.5 times, it is worth $60m. Growing EBITDA from $8m to $10m at 6 times would also get her to $60m, and that takes 25% growth in two years.\n\n> say: Growth raises the EBITDA. Taking away risk raises the [[multiple]]. She has time to work on both.',
    points: [
      { id: 'risk', text: 'Aims at what makes buyers nervous, rather than only at growth.', must: true },
      { id: 'name', text: 'Names at least two fixes: less dependence on her, audited accounts, contracts, more customers.', must: true },
      { id: 'dollars', text: 'Puts it in dollars, such as $12m for one and a half turns.' },
      { id: 'time', text: 'Says to start now, because buyers look at a few years of history.' },
    ],
    trap: 'Only saying “grow faster”. Buyers pay for sales they believe will still be there next year, and that is often easier to improve.',
    follow: [
      { ask: 'What should she not do?', answer: 'Cut things just to lift this year’s EBITDA, such as repairs or the sales team. Buyers look at several years and will see it. They put the cost back in, and start to wonder what else was done for the sale.' },
      { ask: 'If she can only do one thing this year, what’s it?', answer: 'The one that could stop a sale completely. If customers would leave with her, that comes first, because it takes the longest and nothing else makes up for it. The audit and the contracts can run alongside.' },
    ],
  },
];
