/** Multiples of money, yearly returns, and what moves them. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'lbo.returns-01', skills: ['lbo.returns'], level: 1, asks: 4,
    ask: 'What’s the difference between IRR and the multiple of money?',
    short: 'The multiple says how many times you got your money back. IRR says how fast, as a yearly rate. Put in $200m, get back $500m, and the multiple is 2.5 times. If it took five years, the IRR is about 20%. If it took three, it’s 36%. If it took ten, it’s under 10%. The multiple was the same all three times. You want both, because a high IRR on a quick sale can still be a small number of dollars.',
    full: 'Bankers call the multiple [[MOIC]], for multiple of invested capital. It ignores time completely, and [[IRR]] is all about time.\n\nTurning $200m into $500m:\n\n| Years | Multiple | IRR |\n|---:|---:|---:|\n| 3 | 2.5x | 36% |\n| 5 | 2.5x | 20% |\n| 7 | 2.5x | 14% |\n| 10 | 2.5x | 9.6% |\n\nTo get from one to the other when the money goes in once and comes back once:\n\n{{ IRR = MOIC^(1/years) - 1 }}\n\nNow a case where IRR misleads. A fund puts in $200m and sells after one year for $280m. The IRR is 40%, the best number on this page. The profit is $80m, against $300m in the table. A pension fund that needs dollars to pay pensions would take the slower deal, unless it has something else just as good to do with the money.',
    points: [
      { id: 'moic', text: 'The multiple is how many times the money came back.', must: true },
      { id: 'irr', text: 'IRR is the yearly rate, so it depends on how long it took.', must: true },
      { id: 'example', text: 'Shows one multiple giving different IRRs over different times.' },
      { id: 'both', text: 'Says why both are needed.' },
    ],
    trap: 'Dividing the gain by the years. A gain of 150% over five years looks like 30% a year. It’s 20%, because each year earns on top of what the earlier years made.',
    follow: [
      { ask: 'The fund gets some of its money back early, but the total is the same. Which number changes?', answer: 'IRR goes up, because some of the money came back sooner. The multiple stays where it is.' },
      { ask: 'Which one do a fund’s investors care about more?', answer: 'Both. IRR lets them compare the fund with other places for their money. The multiple tells them how many dollars they’ll have in the end. A fund that shows only one of them usually has a reason.' },
    ],
    options: [
      { text: 'The multiple says how much came back, and IRR says how fast', correct: true, why: '2.5 times in five years is about 20% a year. In ten years it is about 10%.' },
      { text: 'The multiple is before fees, and IRR is what is left after them', why: 'Either one can be shown before or after fees. The difference between them is time.' },
      { text: 'The multiple is for one deal, and IRR is only for a whole fund', why: 'Both are used for single deals and for funds.' },
      { text: 'They are the same thing, one as a number and one as a percentage', why: 'The same multiple gives a different IRR for every length of time.' },
    ],
  },
  {
    id: 'lbo.returns-02', skills: ['lbo.returns'], level: 2, asks: 5,
    ask: 'You double your money in five years. What’s your yearly return? And if you triple it?',
    short: 'About 15% for double and about 25% for triple. For double I use the rule of 72. 72 divided by five years is a bit over 14, and the exact answer is 14.9%. For triple you use 114 instead, which gives about 23, and the exact answer is 24.6%. It’s easier to learn a few for five years: two times is 15%, two and a half is 20%, three is 25% and four is 32%.',
    full: 'Learn this table and you can answer most buyout questions without a calculator. Yearly return:\n\n| Money back | 3 years | 5 years | 7 years |\n|---|---:|---:|---:|\n| 2x | 26% | 15% | 10% |\n| 2.5x | 36% | 20% | 14% |\n| 3x | 44% | 25% | 17% |\n\nThe exact sum is {{ 2^(1/5) - 1 = 14.9% }} for double in five years. Nobody expects you to do that in your head.\n\nThe [[rule of 72]] comes close because of how growth builds on itself. It is nearly exact for returns around 8% and a little low for returns as high as these. So round up.\n\nYou can also check yourself forward. Does 15% double your money in five years? 1.15 becomes 1.32, 1.52, 1.75 and then 2.01. Yes.',
    points: [
      { id: 'double', text: 'About 15% for double.', must: true },
      { id: 'triple', text: 'About 25% for triple.', must: true },
      { id: 'method', text: 'Has a method, such as the rule of 72, or knows the table.' },
    ],
    trap: 'Saying 20% for double, because 100% over five years is 20% a year. At 20% you’d have two and a half times your money.',
    follow: [
      { ask: 'Double in three years?', answer: 'About 26%. 72 divided by three is 24, and the real answer is a little higher.' },
      { ask: 'You need 20% a year. What multiple is that over five years?', answer: 'About two and a half. 1.2 times itself five times is 2.49.' },
    ],
    options: [
      { text: 'About 15% and about 25%', correct: true, why: 'The exact answers are 14.9% and 24.6%.' },
      { text: 'About 20% and about 40%', why: 'This divides the gain by five and forgets that each year earns on the one before.' },
      { text: 'About 15% and about 20%', why: '20% a year for five years is about 2.5 times.' },
      { text: 'About 10% and about 15%', why: '10% a year takes a bit over seven years to double your money.' },
    ],
  },
  {
    id: 'lbo.returns-03', skills: ['lbo.returns', 'lbo.exit'], level: 2, asks: 4,
    ask: 'Would you rather have two times your money in three years or three times in six?',
    short: 'It depends on what I can do with the money after year three. Two times in three years is 26% a year. Three times in six years is 20%. But if I take the money out in year three, I have to earn 14.5% a year for three more years to end up at three times. If I’m confident I can do that, I take the fast one. If the money would sit in the bank, I take the slow one, because I end up with more.',
    full: 'Put $100m into each and look at year six.\n\nThe slow deal has $300m. The fast one has $200m in year three, and then it depends:\n\n| You earn after year three | In year six you have |\n|---:|---:|\n| 5% a year | $232m |\n| 10% a year | $266m |\n| 14.5% a year | $300m |\n| 20% a year | $346m |\n\nAn [[IRR]] of 26% says nothing about years four to six. If you call the fast deal better, you expect to earn more than 14.5% on the money after that. Returns like that are hard to find, so IRR often makes a fast deal look better than it is.\n\nFunds lean toward the fast one for another reason. They hand the cash back to their investors, and a quick success is the best thing to have when they ask those investors for money for the next fund.',
    points: [
      { id: 'irrs', text: 'Gives both returns: about 26% and 20%.', must: true },
      { id: 'after', text: 'Says it depends on what the money earns after year three.', must: true },
      { id: 'even', text: 'Finds the rate that makes them equal, about 14.5%.' },
    ],
    trap: 'Choosing the higher IRR without a second thought. A higher rate for half the time can leave you with less money.',
    follow: [
      { ask: 'You expected to sell for $500m in year five, on $200m invested. The sale slips to year seven at the same price. What happens to your return?', answer: 'The multiple stays at 2.5 times. The yearly return drops from 20% to 14%.' },
      { ask: 'So why doesn’t a fund sell everything after a year?', answer: 'Buying and selling a company costs a few percent of the price each time. The improvements take years to show up in EBITDA. And a buyer will wonder why it’s for sale again so soon.' },
    ],
  },
  {
    id: 'lbo.returns-04', skills: ['lbo.returns'], level: 2, asks: 3,
    ask: 'What return does a private equity fund look for on a deal?',
    short: 'Usually 20% to 25% a year before its own fees. Over five years that is two and a half to three times its money. It aims that high because the equity is risky. Lenders are paid first, the money is tied up for years, and some deals fail. The investors also get less than that after fees. A deal that makes 22% can leave them with about 17%. For a very safe business, such as a pipeline with long contracts, some funds accept less.',
    full: 'Suppose a fund buys five companies with the same amount in each. One goes to zero, and four return 3 times the money in five years. Those four made 25% a year. The fund as a whole made 2.4 times, or 19%. That is why a fund wants to see 25% on paper: some deals will not get there.\n\nThen come the fees. Take $100m that earns 22% a year for five years and becomes $270m. The investors also paid 2% a year in fees, so $110m went out of their pockets in total. The firm keeps 20% of the $160m of profit, which is $32m. The investors get $238m back, and their own return is about 17% a year.\n\nThey could own a stock index fund, sell it any day and pay almost nothing. So they need to be paid well for giving that up.\n\n> tip: If you are asked for one number, say 20%, and add that it is about 2.5 times the money in five years.',
    points: [
      { id: 'number', text: 'About 20% to 25% a year, or two and a half to three times the money in five years.', must: true },
      { id: 'why', text: 'Gives a reason: debt ahead of it, money tied up for years, some deals fail.', must: true },
      { id: 'net', text: 'Knows that investors get less after fees.' },
      { id: 'safe', text: 'Safer businesses are bought for lower returns.' },
    ],
    trap: 'Saying that funds earn 20% a year. That’s what they aim for when they buy. Plenty of deals end up below it.',
    follow: [
      { ask: 'Why would a very large fund accept 15%?', answer: 'It has billions to invest, and only so many companies are big enough. Those get bid up, and big, stable companies are also less risky. 15% on a very large check is still a lot of dollars.' },
      { ask: 'Why not just say 2.5 times and leave out the yearly rate?', answer: 'Because time matters. 2.5 times in five years is 20% a year. In eight years it’s about 12%, which isn’t much for this much risk.' },
    ],
  },
  {
    id: 'lbo.returns-05', skills: ['lbo.returns', 'lbo.basics'], level: 3, asks: 4,
    ask: 'You expect to sell a company for $700m in five years, with $200m of debt left on it. Lenders will give you $300m today. You want 20% a year. What’s the most you can pay?',
    short: 'About $500m. I work backward from the end. In five years I get $700m less $200m of debt, so $500m. 20% a year for five years is about two and a half times my money. $500m divided by 2.5 is $200m, so that’s what I can put in. Add the $300m from the lenders, and I can pay $500m. If I wanted 25%, I could only put in $164m, and the most I could pay would be $464m.',
    full: 'A seller will ask you this in some form in every deal: how high can you go? The method never changes.\n\n1. What the company sells for later, less the debt left then: $500m.\n2. Divide by the multiple your return needs. For 20% over five years that is 2.49.\n3. Add the debt you can borrow today.\n\n| You want | You can put in | You can pay | Times $50m of EBITDA |\n|---:|---:|---:|---:|\n| 15% | $249m | $549m | 11.0x |\n| 20% | $201m | $501m | 10.0x |\n| 25% | $164m | $464m | 9.3x |\n\nGiving up five points of return lets you pay $48m more. That is often how auctions are won.\n\nFees come out of the same money. With $15m of them, the most you can pay for 20% is about $486m.',
    points: [
      { id: 'back', text: 'Works backward: $700m less $200m is $500m at the end.', must: true },
      { id: 'divide', text: 'Divides by about 2.5 to get $200m of equity.', must: true },
      { id: 'add', text: 'Adds the $300m of debt to get about $500m.', must: true },
      { id: 'fees', text: 'Remembers that fees come out of it.' },
    ],
    trap: 'Discounting the whole $700m at 20%. That gives $281m, because it asks the lenders’ money to earn 20% as well.',
    follow: [
      { ask: 'The seller wants $550m. What would have to be true for you to pay it?', answer: 'Either I accept about 15% a year, or the company has to be worth more when I sell it. At 20% I’d need $622m at the end, and I expect $500m. I’d ask where another $120m could come from.' },
      { ask: 'What if lenders offer $350m instead of $300m?', answer: 'I could pay about $23m more, and not the full $50m. The company also has more interest to pay, so less of the debt is gone when I sell, and that comes out of my $500m.' },
    ],
    options: [
      { text: 'About $500m', correct: true, why: '$500m at the end divided by 2.5 is $200m, plus $300m of debt.' },
      { text: 'About $280m', why: 'This discounts the whole $700m at 20%, as if the lenders wanted 20% too.' },
      { text: 'About $200m', why: 'That is how much you can put in yourself. The lenders’ $300m comes on top.' },
      { text: 'About $700m', why: 'That is the sale price. Paying it today would earn you nothing.' },
    ],
  },
  {
    id: 'lbo.returns-06', skills: ['lbo.returns', 'lbo.value'], level: 3, asks: 4,
    ask: 'Which assumptions move the return of an LBO the most?',
    short: 'What you pay, what you sell for, and when. In my example the fund puts in $200m and gets $500m in five years, about 20% a year. If it pays eleven times EBITDA instead of ten, the extra $50m is all its own money, and the return falls to 15%. If it sells at nine times instead of ten, it’s 16.5%, and the same if EBITDA ends 10% lower. If the sale takes two more years, it’s 14%. Two more points of interest only take it to 19%.',
    full: 'The base case pays $500m for $50m of EBITDA with $300m of debt, and sells for $700m in five years.\n\n| Change | Put in | Get back | Multiple | IRR |\n|---|---:|---:|---:|---:|\n| None | $200m | $500m | 2.5x | 20.1% |\n| Two years later, same price | $200m | $500m | 2.5x | 14.0% |\n| Pay 11x | $250m | $500m | 2.0x | 14.9% |\n| Sell at 9x | $200m | $430m | 2.15x | 16.5% |\n| EBITDA 10% lower at the end | $200m | $430m | 2.15x | 16.5% |\n| Interest 2 points higher | $200m | $477m | 2.4x | 19.0% |\n\nThe debt is the same size in every row, so each change lands on the fund’s own money. One turn on the price is 10% of the company and 25% of the fund’s check.\n\nThis tells you where to spend your time. Work hardest on the price and on whether $70m of EBITDA is believable.',
    points: [
      { id: 'price', text: 'The price paid.', must: true },
      { id: 'exit', text: 'The sale: its multiple, and EBITDA at that time.', must: true },
      { id: 'time', text: 'How long it takes to sell.' },
      { id: 'rate', text: 'The interest rate matters much less.' },
    ],
    trap: 'Naming the interest rate first. It feels important in a deal built on debt. Here two whole points of it cost only one point of return.',
    follow: [
      { ask: 'Which of those can the fund control?', answer: 'The price, on the day it signs. EBITDA, partly, over five years. It can’t control what multiple buyers will pay later, so it shouldn’t count on a good one.' },
      { ask: 'And if it borrows $50m more and puts in $50m less?', answer: 'The return goes up to about 24%. The company also has less room for a bad year, so the 24% is less likely to happen than the 20% was.' },
    ],
  },
  {
    id: 'lbo.returns-07', skills: ['lbo.returns', 'lbo.exit'], level: 2, asks: 3,
    ask: 'You sell a company for $700m. It owes $200m and has $20m of cash. Selling it costs $10m, and the managers own 10%. How much reaches the fund?',
    short: '$459m. I start with $700m and take off $200m of debt. The company’s $20m of cash belongs to the owners, so I add it. Then I take off $10m for the bankers and lawyers. That leaves $510m. The managers get 10%, which is $51m, and the fund gets the other $459m. If the fund put in $180m, that’s 2.55 times its money. Leaving out the managers would have made it look like 2.8.',
    full: '| $ millions | |\n|---|---:|\n| Price of the company | 700 |\n| Debt repaid | (200) |\n| Cash in the company | 20 |\n| Costs of the sale | (10) |\n| **For all the owners** | **510** |\n| Managers, 10% | (51) |\n| **The fund** | **459** |\n\nThe order matters. Lenders come first, whatever the owners agreed among themselves. Only what is left is shared.\n\nThe managers’ part is easy to forget, because it is not a cost anyone sends a bill for. In most buyouts the managers own a tenth or more by the end, partly from money they put in and partly from shares they were given for reaching targets. A return that leaves it out is too high, and the people in the room will know it.',
    points: [
      { id: 'debt', text: 'Takes off the debt first.', must: true },
      { id: 'cash', text: 'Adds the cash and takes off the costs: $510m.' },
      { id: 'managers', text: 'Takes the managers’ 10% from what is left.', must: true },
      { id: 'answer', text: 'Arrives at $459m.', must: true },
    ],
    trap: 'Taking the managers’ 10% off the $700m. They own a tenth of the equity, so they get a tenth of what’s left after the lenders.',
    follow: [
      { ask: 'The buyer holds back $30m for a year in case something turns out to be wrong. What does that do to the return?', answer: 'If all of it is paid in the end, the multiple is the same. The IRR drops a little, because some of the money comes a year later.' },
      { ask: 'Does the fund keep all of that?', answer: 'No, it goes to the people who invested in the fund. The firm that runs it takes its share of the profit, usually 20%, once those investors have their money back and about 8% a year.' },
    ],
    options: [
      { text: '$459m', correct: true, why: '90% of the $510m left after debt, cash and costs.' },
      { text: '$510m', why: 'That is for all the owners. The managers own a tenth of it.' },
      { text: '$430m', why: 'This takes 10% of the full $700m for the managers and leaves out the cash and the costs.' },
      { text: '$468m', why: 'This forgets the $10m that the sale costs.' },
    ],
  },
];
