/** Getting the money out: a sale, a listing, or a dividend paid with new debt. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'lbo.exit-01', skills: ['lbo.exit', 'lbo.basics'], level: 1, asks: 4,
    ask: 'How does a private equity fund get its money out of a company?',
    short: 'Usually it sells the whole company, either to a business in the same industry or to another private equity fund. Say the company is worth $700m and owes $200m. The fund gets its $500m on one day. The other way is an IPO, where it sells its shares to the public in steps, often over two or three years. And it can take some money out without selling anything, if the company borrows and pays it out as a dividend.',
    full: '| Way out | How fast | What the fund gets |\n|---|---|---|\n| Sale to a company in the industry | all at once, sometimes after a long [[antitrust review]] | often the best price, because that buyer can save costs |\n| Sale to another fund | all at once, and usually quickly | what another buyout can support |\n| [[IPO]] | in steps, often over two or three years | the market price on each day it sells |\n| [[Dividend recap]] | within weeks | part of its money, and it keeps the company |\n\nMost buyouts end in one of the first two. An IPO suits the largest companies, where few buyers could pay the whole price.\n\nThere is also an end that nobody plans. If the company cannot pay its debt, the lenders take it over and the fund’s money is gone.\n\nFunds work against a clock. Most are set up for about ten years, and their investors want cash back by then. So a company bought in year five has to be sold by about year ten, whether or not that is the best moment.',
    points: [
      { id: 'company', text: 'A sale to a company in the same industry.', must: true },
      { id: 'fund', text: 'A sale to another fund.', must: true },
      { id: 'ipo', text: 'An IPO, where the money comes out in steps.', must: true },
      { id: 'recap', text: 'A dividend paid with new debt, which takes out some money without a sale.' },
    ],
    trap: 'Naming the IPO first, because it is the one in the news. Most buyouts are sold to another company or another fund, which pays in full on one day.',
    follow: [
      { ask: 'Two buyers offer you the same price. How do you choose?', answer: 'By how likely each one is to close, and how soon. Is the money there? Does it need a vote, or approval from the antitrust authorities? What do I have to promise in the contract? The same price with fewer ways to fall apart is the better offer.' },
      { ask: 'The fund is ten years old, and nobody will pay a fair price for its last company. What can it do?', answer: 'It can ask its investors for another year or two, which they often allow. Or it can move the company into a new fund, called a continuation fund, where each investor chooses between cash and staying in. The same firm is then on both sides, so somebody independent should check the price.' },
    ],
    options: [
      { text: 'It sells the company, lists it, or borrows against it to pay a dividend', correct: true, why: 'Most of the time it is a sale of the whole company.' },
      { text: 'It collects interest every year on the money that it lent to the company', why: 'The lenders do that. The fund owns the company and is paid last.' },
      { text: 'It takes most of the company’s yearly profit out as a regular dividend', why: 'The spare cash usually goes to lenders. Most of the fund’s money comes at the end.' },
      { text: 'It sells the company’s buildings and equipment, one by one, at the end', why: 'A working company is nearly always worth more whole. That happens when one has failed.' },
    ],
  },
  {
    id: 'lbo.exit-02', skills: ['lbo.exit', 'lbo.returns', 'lbo.debt'], level: 3, asks: 4,
    ask: 'What’s a dividend recap, and what does it do to the fund’s return?',
    short: 'The company borrows more and pays the money out to its owners. Say I put in $200m. After three years EBITDA is $60m and debt is $240m, so four times. The company borrows up to six times again and pays me the extra $120m. Two years later I sell, and I get $365m instead of $500m. IRR goes up from 20% to about 22%, because part of the money came early. The multiple goes down from 2.5 to 2.4, because of the extra interest. And the company is riskier now.',
    full: '| | No recap | Recap in year three |\n|---|---:|---:|\n| Put in | $200m | $200m |\n| Paid out in year three | | $120m |\n| Sold for, in year five | $700m | $700m |\n| Debt left | $200m | $335m |\n| The fund gets in year five | $500m | $365m |\n| Total back | $500m | $485m |\n| [[MOIC]] | 2.5x | 2.4x |\n| [[IRR]] | 20.1% | 22.2% |\n\nThe extra $120m costs about $15m after tax over two years, and that is the $15m missing from the total.\n\nThen why do it? The fund can hand cash to its investors now and still own the whole company. And it has 60% of its money back, whatever happens next.\n\nThe company pays for that with less room for error. Its lenders have to agree, or be repaid. Its directors have to believe that it can still pay its bills.\n\n> note: If the company fails soon after, its creditors can go to court and try to get the dividend back.',
    points: [
      { id: 'what', text: 'The company borrows and pays the owners a dividend.', must: true },
      { id: 'irr', text: 'IRR goes up, because money comes back sooner.', must: true },
      { id: 'moic', text: 'The multiple goes down a little, because of the extra interest.', must: true },
      { id: 'risk', text: 'The company has more debt, so it is riskier.' },
    ],
    trap: 'Treating the $120m as profit. On the day it is paid, the fund has $120m more and its company is worth $120m less to it, because of the new debt.',
    follow: [
      { ask: 'Why would lenders agree to it?', answer: 'Because the company has done well. It goes back to the six times they accepted on the first day, with more EBITDA behind it, and they earn fees and interest. When business is bad, nobody lends for this.' },
      { ask: 'Does the IRR always go up?', answer: 'It goes up when the deal earns more than the new debt costs, which here is about 6% after tax. If the fund was only making 5% a year, taking money out early would push its IRR down.' },
      { ask: 'You put in $200m and took out $120m in a recap, and the company now owes $335m. EBITDA falls, and you can only sell for $400m. How do you look?', answer: '$400m less $335m is $65m, on top of the $120m. That’s $185m on $200m, a small loss. Without the recap I’d have had $200m, so just my money back.' },
    ],
    options: [
      { text: 'IRR goes up, and the multiple of money goes down a little', correct: true, why: 'Money comes back sooner, and the extra interest comes out of the total.' },
      { text: 'Both go up, because the fund gets a dividend on top of the sale', why: 'The dividend was borrowed. It comes off what the fund gets at the sale, with interest.' },
      { text: 'Both go down, because the company has more interest to pay', why: 'The multiple does fall a little. IRR rises, because 60% of the money is back two years early.' },
      { text: 'Neither changes, because it is the same money paid out earlier', why: 'IRR measures time, so it moves. And the new debt costs interest, so the total is lower.' },
    ],
  },
  {
    id: 'lbo.exit-03', skills: ['lbo.exit', 'mkts.equity'], level: 2, asks: 3,
    ask: 'Why don’t private equity funds take every good company public?',
    short: 'Because an IPO is a slow way out. In a sale, the fund gets all its money on one day. In an IPO it sells only part of its shares, if any, and has to keep the rest for about six months. Then it sells in pieces. Say its shares are worth $500m in year five, and it needs two more years to sell them at the same price. On the $200m it put in, that’s 16.5% a year instead of 20%. And all that time the price can fall.',
    full: 'The same $500m, paid out three ways:\n\n| | Sale | IPO, flat price | IPO, up 10% a year |\n|---|---:|---:|---:|\n| Year five | $500m | $150m | $150m |\n| Year six | | $175m | $193m |\n| Year seven | | $175m | $212m |\n| IRR on $200m | 20.1% | 16.5% | 18.3% |\n\nEven shares that rise 10% a year do not keep up with the sale. And it often takes longer than this. In a study of US buyouts that listed between 1995 and 2014, the funds needed three years on average to sell everything.\n\nThere are other costs. The first price is usually set below what the shares seem to be worth, so that investors come in. Banks charge a much higher percentage than they do for selling a company. And from then on the company has to publish its results, where competitors can read them.\n\nAn [[IPO]] wins when the company is too large for any one buyer, when the stock market pays a much higher multiple than buyers do, or when the fund expects a lot more growth and wants to keep a share of it.',
    points: [
      { id: 'part', text: 'The fund sells only part of its shares on the day, and the rest later.', must: true },
      { id: 'lockup', text: 'It has to hold the rest for a while, usually about 180 days.' },
      { id: 'irr', text: 'Money that comes later lowers IRR, such as 20% to 16.5%.', must: true },
      { id: 'when', text: 'Says when an IPO is the better choice, such as a company too large for one buyer.' },
    ],
    trap: 'Thinking the fund walks away with cash on the day of the IPO. A lot of what is sold that day is often new shares, and that money goes to the company.',
    follow: [
      { ask: 'If the company sells new shares in the IPO, what does it do with the money?', answer: 'Very often it pays off debt. A company coming out of a buyout may owe five times EBITDA, and stock market investors usually want to see much less than that.' },
      { ask: 'Once the company is listed, who decides when the fund’s other shares get sold?', answer: 'The fund does, once the lock-up of about 180 days is over. It usually sells in a few large blocks, because a steady trickle would hang over the price. Each block tends to go a little below the market price.' },
    ],
    options: [
      { text: 'It takes years to sell all the shares, and the price can fall meanwhile', correct: true, why: 'In a sale the fund is paid in full on one day.' },
      { text: 'Stock markets always pay less for a company than another fund would', why: 'Sometimes they pay more. Even then, the fund gets the money later and in pieces.' },
      { text: 'A company with any debt on it is not allowed to list its shares', why: 'Many listed companies have debt. Investors want less of it than a buyout has.' },
      { text: 'The fund has to give up all of its shares on the day of the listing', why: 'It is the other way around. The fund usually has to keep most of them for a while.' },
    ],
  },
  {
    id: 'lbo.exit-04', skills: ['lbo.exit', 'lbo.returns'], level: 3, asks: 3,
    ask: 'You put $200m into a company and planned to sell it in year five for $500m. It’s year three, and somebody offers you $390m for your stake. Do you take it?',
    short: 'Probably. $390m is 1.95 times my money, or 25% a year so far. But that’s already earned, so I look at what waiting adds. Going from $390m to $500m in two years is about 13% a year, and only if the plan works. A fund aims for 20% or more on new money. So unless I now expect a lot more than $500m, I’d sell. Before I sign, I’d call a few other buyers to see if anyone goes higher.',
    full: '| | You get | Multiple | IRR |\n|---|---:|---:|---:|\n| Sell now, in year three | $390m | 1.95x | 24.9% |\n| Wait until year five | $500m | 2.5x | 20.1% |\n| Only the wait, $390m to $500m | $110m more | 1.28x | 13.2% |\n\nThe last line decides it. Imagine you had $390m in cash today. Would you put it into this company to get $500m in two years? If not, sell.\n\nWhat could change the answer:\n\n- **A better plan.** If waiting gets you $560m, the wait earns about 20% a year, and it is close.\n- **What the money does next.** A fund usually hands it back to its investors. If they have nothing better to do with it, 13% looks fine.\n- **The moment.** If buyers are paying unusually high multiples this year, they may not in year five.\n- **The next fund.** A firm that is about to ask investors for money likes to show them a sale.',
    points: [
      { id: 'ahead', text: 'Looks at what waiting adds: from $390m to $500m.', must: true },
      { id: 'rate', text: 'Turns that into about 13% a year.', must: true },
      { id: 'compare', text: 'Compares it with what the money could earn elsewhere, and with the risk of the plan.', must: true },
      { id: 'past', text: 'Knows that the 25% so far is already earned.' },
    ],
    trap: 'Selling because 25% beats 20%. Suppose waiting led to $600m. Your IRR over the five years would still be a bit under 25%, and waiting would earn 24% a year on the $390m. That is hard to beat.',
    follow: [
      { ask: 'Is there something in between?', answer: 'Yes. I could sell most of it and keep 20% or 30%, so that I share in what the next owner does. Or the company could borrow and pay me a dividend. Then part of the money is safe while I wait.' },
      { ask: 'The buyer says the offer ends on Friday. Does that change your mind?', answer: 'It changes how fast I work. I’d spend the days calling the two or three others most likely to pay that much. If nobody is close, that tells me it’s a good offer, and I’d take it.' },
    ],
    options: [
      { text: 'Probably yes, because waiting only adds about 13% a year', correct: true, why: '$390m to $500m in two years is 13.2% a year, less than a fund wants for the risk.' },
      { text: 'Yes, because 25% a year is more than the 20% in the plan', why: 'The 25% is already earned either way. The question is what the next two years add.' },
      { text: 'No, because 2.5 times your money is more than 1.95 times', why: 'It also takes two more years, and the plan has to work. The extra is about 13% a year.' },
      { text: 'No, because a fund has to hold each company for five years', why: 'Five years is only a habit. A fund can sell whenever it makes sense.' },
    ],
  },
  {
    id: 'lbo.exit-05', skills: ['lbo.exit', 'lbo.value'], level: 2, asks: 3,
    ask: 'Why would one private equity fund buy a company from another? What’s left to do?',
    short: 'Sometimes a lot. The first fund may be selling because its investors want their money back, and the new one may have a plan of its own, such as buying competitors. But I’d test it. The first owner took EBITDA from $50m to $70m. If I pay ten times that and want 2.5 times my money, EBITDA has to reach about $100m. That’s 7% a year, the same growth all over again, after the easy things have been done. I’d want to know where it comes from.',
    full: 'Put the two deals next to each other. Both pay ten times, borrow six times, and want 2.5 times their money in five years.\n\n| | First fund | Second fund |\n|---|---:|---:|\n| EBITDA at the start | $50m | $70m |\n| Price | $500m | $700m |\n| Debt | $300m | $420m |\n| Puts in | $200m | $280m |\n| Wants back | $500m | $700m |\n| Debt left at the end | $200m | $300m |\n| So the company must be worth | $700m | $1bn |\n| EBITDA that takes | $70m | $100m |\n| Growth a year | 7.0% | 7.4% |\n\nIt can still make sense. The first fund may have repaired the business, and the second one can grow it. A larger fund can pay for acquisitions that the old one could not. Lenders and managers have been through it before, so there are fewer surprises.\n\nThe doubt is a fair one, though. If the first owner already raised the prices and cut the costs, the second one needs a new idea.',
    points: [
      { id: 'clock', text: 'The first fund has to sell at some point, even if the company still has room to grow.', must: true },
      { id: 'plan', text: 'The new owner needs its own plan, such as acquisitions or new markets.', must: true },
      { id: 'doubt', text: 'Raises the doubt that the easy improvements are done.', must: true },
      { id: 'numbers', text: 'Tests it with numbers: about the same growth is needed again.' },
    ],
    trap: 'Saying that a fund would never sell if there were more to gain. Funds are set up to end, and their investors want cash back. Good companies get sold because of the calendar.',
    follow: [
      { ask: 'What would you check in the books of a company that a fund is selling?', answer: 'Costs that were cut too far, such as maintenance, training and marketing. They make EBITDA look good in the year of the sale, and I’d have to spend that money later. I’d also go through every cost the seller calls one-time.' },
      { ask: 'Who might not like this kind of deal?', answer: 'An investor with money in both funds. It owned the company before and it owns it after, and it paid for two sets of bankers and lawyers on the way.' },
    ],
  },
  {
    id: 'lbo.exit-06', skills: ['lbo.exit', 'ma.process'], level: 2, asks: 3,
    ask: 'We haven’t even bought this company. Why is everyone talking about who we’ll sell it to?',
    short: 'Because almost all of the return comes on the day we sell. Say we put in $200m and plan to get $500m in year five, and nothing before that. If nobody wants the company then, there’s no return. So before we buy, I’d write down who could pay $700m for it: a few competitors by name, and funds that can put in about $300m of their own. Then I’d ask what would put them off, such as one customer with half the sales, and plan to fix it.',
    full: 'A short test before any purchase is to name the buyers and what each will complain about.\n\n| Likely buyer | What it needs | What could stop it |\n|---|---|---|\n| A competitor | the money, and approval if the two together are too large | trouble in its own business |\n| Another fund | a loan of about $420m and about $300m of its own | high interest rates, or nothing left to improve |\n| The stock market | a company of some size, with a few good years behind it | a year when few companies can list |\n\nSize changes the list. Many funds can put $300m into a $700m company. For a $7bn company a fund needs about $3bn of its own, and few have that. Then an [[IPO]] or a sale in parts may be all there is.\n\nIt also tells you what to pay now. If the next buyer will worry about a founder who decides everything or a lawsuit that drags on, then so should you, and the price should show it.',
    points: [
      { id: 'when', text: 'Most or all of the money comes back at the sale.', must: true },
      { id: 'who', text: 'Names the likely buyers and asks whether they could pay.', must: true },
      { id: 'fix', text: 'Asks what would put them off, and plans to fix it.', must: true },
      { id: 'price', text: 'If the exit looks hard, pays less now.' },
    ],
    trap: 'Answering that we’ll see in five years. The model already assumes that somebody pays $700m on a certain day. If you can’t say who, that number is a guess.',
    follow: [
      { ask: 'What would you do in the last year before the sale?', answer: 'Have an outside firm check the accounts, renew the big contracts, and make sure the managers will stay. I’d also finish what we started. Buyers pay for results they can see in the last twelve months.' },
      { ask: 'Your best buyer is a direct competitor. What do you show them?', answer: 'Enough to bid on, without customer names or prices. If they don’t buy, they’d still know them, and sharing prices with a competitor can break antitrust law. Late in the process, a few of their outside advisers can see the details.' },
    ],
  },
];
