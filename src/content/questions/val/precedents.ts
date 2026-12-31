/** Valuing a company from what buyers paid for others like it: finding the deals, choosing them, and reading the price. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'val.precedents-01', skills: ['val.precedents', 'val.comps'], level: 1, asks: 5,
    ask: 'What’s a precedent transactions analysis, and how is it different from comparable companies?',
    short: 'Precedent transactions price a company from what buyers paid for others like it. The math is the same as comps: find similar deals, divide enterprise value by EBITDA, and put that multiple on ours. The difference is what the price is for. Comps use today’s price for a few shares. Precedents use what somebody paid to own the whole company, including a control premium, so they usually come out higher. They’re also older. If similar companies sold for 9 to 11 times, and ours makes $30m of EBITDA, that points to $270m to $330m.',
    full: 'Your town keeps a record of what each house on your street sold for. Past deals are that record for companies: a price somebody really paid, for the whole thing, on a certain day.\n\n| | Comparable companies | Past deals |\n|---|---|---|\n| Price is for | A few shares | The whole company |\n| Date | Today | The day each deal was agreed |\n| Usually comes out | Lower | Higher, because buyers pay a premium |\n| Weak point | The market’s mood today | Old prices, and missing details |\n\nHere is how one deal becomes a [[multiple]]. A buyer paid shareholders $240m and took on $60m of net debt. That is $300m of [[enterprise value]]. The company had made $30m of [[EBITDA]] in the twelve months before, so the buyer paid 10 times.\n\nDo that for five to ten deals, and you have a range to put on your own company.',
    points: [
      { id: 'what', text: 'Uses what buyers paid for similar companies, as a multiple.', must: true },
      { id: 'control', text: 'Says the price is for the whole company, so it usually includes a premium and comes out higher.', must: true },
      { id: 'old', text: 'Says the prices are from the past, when markets may have been different.' },
      { id: 'number', text: 'Gives an example, such as 9 to 11 times $30m.' },
    ],
    trap: 'Using what the target earns now. You need the twelve months before the deal, because that is what the buyer was looking at.',
    follow: [
      { ask: 'Which one would you trust more?', answer: 'It depends what’s being sold. For the whole company, past deals are closer to what will really happen, as long as there are a few recent ones. For a small stake, comps are closer.' },
      { ask: 'If a deal took a year to close, which date do you use?', answer: 'The date it was announced. That’s when the price was agreed, so the EBITDA and the market around it should be from then as well.' },
    ],
    options: [
      { text: 'It uses prices paid for whole companies, so it is often higher', correct: true, why: 'Comps use the price of a few shares today, with no premium for control.' },
      { text: 'It uses what the same peers traded at in earlier years', why: 'Those would still be prices for a few shares. These are prices for whole companies.' },
      { text: 'It uses the company’s own share price over the last few years', why: 'That is a look at its trading history. This uses sales of other companies.' },
      { text: 'It uses offers for the company itself that did not go through', why: 'Those are worth knowing about. The method is built on deals that were agreed for similar companies.' },
    ],
  },
  {
    id: 'val.precedents-02', skills: ['val.precedents', 'ma.synergy'], level: 2, asks: 5,
    ask: 'Why do past deals usually come out higher than trading comps? And when would they not?',
    short: 'Because the buyer is paying a control premium. If you buy a few shares, you live with the plan the company has. If you buy all of it, you can change the managers, cut costs and combine it with your own business. So buyers usually pay 20 to 40% over the share price. It can go the other way. If the deals were done when markets were low, or the sellers were in trouble, they can sit below today’s comps. And when the stock market is very high, comps can pass even a normal premium.',
    full: 'Take a company with $100m of [[EBITDA]]. A competitor pays 30% over its share price.\n\n| | Before | The deal |\n|---|---|---|\n| Market cap | $600m | $780m |\n| Net debt | $200m | $200m |\n| Enterprise value | $800m | $980m |\n| EV / EBITDA | 8.0x | 9.8x |\n\nThat is $180m more than the market said. The buyer is not being generous. It expects to close a head office and share trucks, and save $25m a year. At 8 times, savings of $25m a year are worth $200m. It can pay the $180m and still come out ahead.\n\nThe extra is called the [[control premium]]. It is a percentage of the share price, so the multiple goes up by less. Here the shares cost 30% more and the whole business 22.5% more.\n\n> say: Past deals usually sit on top, because the price includes control and part of the savings.',
    points: [
      { id: 'control', text: 'Buyers pay a premium for control of the whole company.', must: true },
      { id: 'savings', text: 'Says a buyer can cut costs or combine businesses, which is why it can afford to.' },
      { id: 'size', text: 'Gives a rough size, such as 20 to 40% over the share price.' },
      { id: 'not', text: 'Names a time when they come out lower: weak markets at the time, sellers in trouble, or a very high stock market now.', must: true },
    ],
    trap: 'Saying they are always higher. Look at the dates: deals done in a bad year can sit well below today’s trading multiples.',
    follow: [
      { ask: 'Would a buyout fund pay the same premium as a competitor?', answer: 'Often less. A fund usually has no business to combine it with, so there are fewer costs to cut. It still pays something for control, because it needs the whole company to carry out its plan.' },
      { ask: 'Has a company ever been sold for less than its share price?', answer: 'Yes, and it’s called a take-under. It happens when the company is running out of money, or when the stock had already jumped on hopes of a deal and no buyer would go that high.' },
    ],
    options: [
      { text: 'Buyers pay for control, but deals done in bad times can come out lower', correct: true, why: 'The premium is normal. The date and the seller’s situation can cancel it.' },
      { text: 'Every buyer pays a premium, so past deals always come out higher', why: 'Usually, yes. A deal from a weak market can still be below what peers trade at today.' },
      { text: 'Deal prices include the company’s debt, and trading prices leave it out', why: 'Both multiples use enterprise value, so the debt is in both.' },
      { text: 'Old deals were done in cheaper dollars, so inflation makes them higher', why: 'A multiple puts a price over EBITDA from the same year, so inflation is in both and mostly cancels. The gap comes from paying for control.' },
    ],
  },
  {
    id: 'val.precedents-03', skills: ['val.precedents'], level: 2, asks: 4,
    ask: 'How do you decide which past deals to use?',
    short: 'I want a similar business, of a similar size, sold in a market like today’s. That usually means the last three to five years. Then I read about each one. Was the seller healthy? Was the whole company sold? A deal out of a bankruptcy tells me little about a healthy company, and a $2bn deal tells me little about a $150m one. I’d rather show five deals I can explain than twenty that I can’t. And I keep the date next to every multiple, because an old price can mislead.',
    full: 'Say the client distributes plumbing parts and makes $15m of [[EBITDA]]. A search turns up five deals.\n\n| Company sold | Multiple | Use it? |\n|---|---|---|\n| Parts distributor, $120m, last year | 9.5x | Yes |\n| Parts distributor, $150m, three years ago | 10.0x | Yes |\n| National chain, $2bn, last year | 13.0x | No, far bigger |\n| Parts distributor, out of bankruptcy | 4.5x | No, a forced sale |\n| Parts distributor, eight years ago | 7.0x | No, another market |\n\nWith all five, the range is $67.5m to $195m, which tells the client nothing. With the two good ones it is $142.5m to $150m.\n\nTwo is thin, so you would keep looking: other kinds of parts distributor, or deals a little further back. Each time you loosen a rule you gain a deal and lose some likeness. Say which rule you loosened.\n\n> tip: Keep the ones you left out in a second table, with the reason. Someone will ask about them.',
    points: [
      { id: 'similar', text: 'Similar business and similar size.', must: true },
      { id: 'recent', text: 'Recent, or done in a market like today’s.', must: true },
      { id: 'story', text: 'Checks how each deal happened, and drops forced sales.' },
      { id: 'few', text: 'Prefers a few that can be explained to a long list.' },
    ],
    trap: 'Choosing the deals that give the answer you want. Someone will ask why the low one is missing, so write down a reason for each deal you leave out.',
    follow: [
      { ask: 'Borrowing was much cheaper when some of those deals were done. Do they still count?', answer: 'They count, and I’d look at them separately. When debt is cheap, buyers can pay more. If the deals since rates went up are at 8 times and the earlier ones are at 10, buyers today will point to the 8.' },
      { ask: 'You can only find three good ones. Is that enough?', answer: 'Enough to show, and too few to lean on. I’d talk through each deal, leave out the average, and let the trading comps and the DCF carry more of the weight.' },
    ],
    options: [
      { text: 'Similar business and size, a healthy seller, the last few years', correct: true, why: 'Those are deals a buyer today would accept as a comparison.' },
      { text: 'Every deal in the industry, so that the average is reliable', why: 'Mixing in giants, forced sales and old deals gives a range too wide to use.' },
      { text: 'The highest ones, because the client is the seller', why: 'Buyers have the full list too. They will ask where the others went.' },
      { text: 'Only deals from the last twelve months, because prices change', why: 'That usually leaves one or two. Three to five years is normal if the market has not changed much.' },
    ],
  },
  {
    id: 'val.precedents-04', skills: ['val.precedents', 'ma.public', 'ev.bridge'], level: 2, asks: 3,
    ask: 'A buyer offers $52 a share for a company trading at $40. It has 50 million shares, $1bn of net debt and $300m of EBITDA. What’s the premium, and what multiple is it paying?',
    short: 'A 30% premium, and 12 times EBITDA. $52 is $12 more than $40, which is 30%. For the multiple, $52 times 50 million shares is $2.6bn. Add the $1bn of net debt, and enterprise value is $3.6bn. On $300m of EBITDA that’s 12 times. Before the offer it was $3bn, or 10 times. So the shareholders get 30% more, but the price of the whole company goes up by 20%, because the debt stays the same.',
    full: 'Measure the premium on the old share price. Measure the multiple on the whole company.\n\n| | At $40 | At $52 |\n|---|---|---|\n| 50 million shares | $2,000m | $2,600m |\n| Net debt | $1,000m | $1,000m |\n| Enterprise value | $3,000m | $3,600m |\n| EV / EBITDA | 10.0x | 12.0x |\n\nThe premium only goes to the shareholders. The lenders are owed the same $1,000m either way, so [[enterprise value]] rises by a smaller percentage than the share price.\n\nThat is worth remembering when a deal is in the news. With a lot of debt, a premium that sounds huge can be a small step up for the business as a whole.\n\nIn a real deal you would count the shares again at $52. Options are worth more at the higher price, so there are a few more [[diluted shares]] to pay for.',
    points: [
      { id: 'premium', text: '30%: $12 over the old price of $40.', must: true },
      { id: 'ev', text: 'Enterprise value of $3.6bn: $2.6bn of equity plus $1bn of net debt.', must: true },
      { id: 'multiple', text: '12 times EBITDA.', must: true },
      { id: 'before', text: 'Compares it with 10 times before the offer.' },
    ],
    trap: 'Adding 30% to the old multiple and saying 13 times. Only the shares cost more. The debt does not.',
    follow: [
      { ask: 'Why do banks also show the premium over one week, one month and the 52-week high?', answer: 'One day’s price can be a fluke, or can already have a rumor in it. An average over a month is steadier. The 52-week high matters because of how people feel: a shareholder who saw $55 last spring may turn down $52.' },
      { ask: 'How would you judge whether 30% is a good premium?', answer: 'I’d compare it with other deals in the industry, and with what the buyer can save. Then I’d look at the multiple. If the stock has just halved, a 30% premium can still be a low price for the business.' },
    ],
    options: [
      { text: '30%, and 12 times EBITDA', correct: true, why: '$12 over $40, and $3.6bn over $300m.' },
      { text: '30%, and 13 times EBITDA', why: 'That adds 30% to the old multiple of 10. The debt did not go up, so the multiple rises by 20%.' },
      { text: '23%, and 12 times EBITDA', why: '$12 over $52 is 23%. A premium is measured on the old price, $40.' },
      { text: '30%, and 8.7 times EBITDA', why: 'That is $2.6bn over $300m. The $1bn of net debt has to be added first.' },
    ],
  },
  {
    id: 'val.precedents-05', skills: ['val.precedents', 'ma.synergy'], level: 2, asks: 3,
    ask: 'Your client wants to pay $600m for a company with $50m of EBITDA. Similar companies sold for 9 to 10 times. Can you defend that price?',
    short: 'Only with the savings. On its own EBITDA the price is 12 times, which is high next to 9 or 10. But our client expects to save $25m a year by closing a warehouse and sharing trucks. On $75m, the price is 8 times. I wouldn’t count all of that, because some savings never arrive and they cost money to get. If half come through, and it takes $30m to get them, our client is paying $630m for $62.5m. That’s about 10 times, the top of what others paid.',
    full: 'Lay out the four versions, so the board can see what it has to believe.\n\n| | Price | EBITDA | Multiple |\n|---|---|---|---|\n| The company as it is | $600m | $50m | 12.0x |\n| With all the savings | $600m | $75m | 8.0x |\n| With half of them | $600m | $62.5m | 9.6x |\n| Half, after the cost of getting them | $630m | $62.5m | 10.1x |\n\nThe seller is being paid 12 times. The buyer is paying about 10 times, if it can do the work.\n\nThe quality of the savings matters more than the total. Closing a second warehouse is something you can point at. Selling more to each other’s customers is a hope, and I would leave it out of the table.\n\nA banker can say what has to be true for the price to make sense. The client has to decide whether it is.',
    points: [
      { id: 'twelve', text: 'Says it is 12 times the company’s own EBITDA, above the past deals.', must: true },
      { id: 'savings', text: 'Adds the savings to EBITDA to show what the buyer is really paying.', must: true },
      { id: 'cut', text: 'Counts only part of the savings, and the cost of getting them.' },
      { id: 'both', text: 'Shows the client both figures: with the savings and without.' },
    ],
    trap: 'Counting every dollar of savings as if it were certain and free. A board has usually seen that go wrong before.',
    follow: [
      { ask: 'Say $25m a year of savings makes it 8 times. When this deal goes in someone’s table of past deals, is it a 12 or an 8?', answer: 'A 12. People compare deals on what the company earned by itself, because outsiders can’t check the savings. If the buyer announced a figure, the 8 can go in a footnote.' },
      { ask: 'Who ends up with the value of the savings?', answer: 'It gets shared. At 9.5 times, the company alone would be worth $475m. This price hands the seller another $125m on the first day, and the buyer still has to go and make the savings happen.' },
    ],
  },
  {
    id: 'val.precedents-06', skills: ['val.precedents', 'val.multiples'], level: 3, asks: 3,
    ask: 'Two similar companies sold in the same year, one for 7 times EBITDA and one for 12. How can that be?',
    short: 'I’d read about both deals before believing either number. The first thing I’d check is whether the EBITDA was normal. If the second company was bought for $120m in a year when it made $10m, that’s 12 times. If it usually makes $16m, the buyer was thinking 7.5, and the two deals are close. Or the buyers were different, and one could cut a lot of costs. Or part of the price was an earnout that may never be paid. If it’s none of those, one business is simply better.',
    full: 'A multiple is a price over one year’s [[EBITDA]], so either part can be unusual.\n\n| Check | What it does |\n|---|---|\n| A bad year | Low EBITDA makes the multiple look high |\n| Savings | A competitor that can cut costs pays more than a fund |\n| An [[earnout]] | The headline price counts money that may never be paid |\n| How it was sold | Five bidders push a price up. One phone call does not |\n| The business | Faster growth, longer contracts, more customers |\n\nStart with the first, because it is easy to check. Price the deal both ways:\n\n- $120m over last year’s $10m is 12 times.\n- $120m over a normal $16m is 7.5 times.\n\nThe buyer paid for the company it expected to own. The table of past deals shows last year’s figure, because that is what was in the filings.\n\nSo a [[multiple]] is where you start asking about a deal. The article, the filing or the person who worked on it will usually tell you the rest.',
    points: [
      { id: 'normal', text: 'Checks whether EBITDA was normal in the year of the deal.', must: true },
      { id: 'buyer', text: 'Mentions who the buyer was, and the savings it could make.' },
      { id: 'terms', text: 'Mentions how it was paid or sold, such as an earnout, a stock deal or a forced sale.' },
      { id: 'business', text: 'Says that after those checks, the rest is the quality of the business: growth, contracts, customers.', must: true },
    ],
    trap: 'Averaging the two and calling it 9.5. Neither company sold for that, and you still do not know which one yours looks like.',
    follow: [
      { ask: 'A company with $10m of EBITDA sold for $120m, and $30m of that is an earnout. What multiple do you show?', answer: 'Both. $90m was certain, which is 9 times the $10m. It’s 12 times if every dollar of the earnout is paid. The press release will usually lead with the bigger one.' },
      { ask: 'Your client has heard about the 12 and wants it. What do you say?', answer: 'I’d put the two deals side by side, with the reason for each number. If our client looks more like the one at 7, it’s better to hear that from us in the first meeting than from buyers in the third month.' },
    ],
  },
  {
    id: 'val.precedents-07', skills: ['val.precedents', 'ma.public'], level: 2, asks: 2,
    ask: 'Where do you find the numbers for a past deal?',
    short: 'If the target was listed, nearly all of it is public. The press release has the price per share. The merger proxy has the share count, the story of the talks and often the company’s own forecast. Its last 10-K and 10-Q have the debt, the cash and the EBITDA. Say shareholders got $180m, with $45m of debt and $5m of cash. That’s $220m, and on $22m of EBITDA it’s 10 times. If the target was private, you may get nothing but a press release with no price in it.',
    full: 'Work down the list, and write the source next to each figure.\n\n| What you need | Where it is |\n|---|---|\n| Price, and cash or stock | Press release, and the [[8-K]] the target files within four business days |\n| Shares and options | The merger proxy, or the target’s 14D-9 in a [[tender offer]] |\n| Debt and cash | The target’s last 10-Q before the deal |\n| EBITDA, last twelve months | Its 10-K and 10-Qs before the deal |\n| Its own forecast | The proxy, near the [[fairness opinion]] |\n\nWhen the buyer pays in stock, the buyer files an S-4, which has the same information.\n\nA private target files nothing. If the buyer is listed, look in its next [[10-K]]. The notes on acquisitions may give what it paid, and the cash flow statement shows the cash that went out.\n\n> tip: Take EBITDA from the filings that were out before the announcement. Those are the figures the price was agreed on.',
    points: [
      { id: 'release', text: 'Press release or 8-K for the price.', must: true },
      { id: 'proxy', text: 'Merger proxy, tender offer documents or S-4 for shares, the story and the forecast.', must: true },
      { id: 'filings', text: 'The target’s last 10-K and 10-Q for debt, cash and EBITDA.' },
      { id: 'private', text: 'Says private deals often disclose little, and where else to look.' },
    ],
    trap: 'Trusting the headline price. News stories mix up equity value and enterprise value, and it is often unclear whether the debt is included.',
    follow: [
      { ask: 'The press release says terms weren’t disclosed. Now what?', answer: 'If the buyer is listed, I check its next annual report. Then deal databases and the trade press, which sometimes have an estimate. If I can’t find a source I trust, the deal goes on the page without a multiple.' },
      { ask: 'Why would you read the section on how the deal came about?', answer: 'It says who called whom, how many buyers looked, and which offers were turned down. That tells me whether the price came out of a contest or a single conversation, and it often explains the multiple.' },
    ],
  },
];
