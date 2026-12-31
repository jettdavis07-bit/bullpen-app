/** Industries that need their own yardstick: banks, buildings, software, things that run out, and chains that rent. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'val.sectors-01', skills: ['val.sectors', 'ev.pairs'], level: 2, asks: 4,
    ask: 'How would you value a bank? Why not use EV/EBITDA?',
    short: 'With price to book, usually tangible book, and P/E. For a bank, borrowed money is the raw material. It takes in deposits and lends them out, so interest is its main cost and its main income. EBITDA leaves interest out, which leaves out the business. So I go straight to the value of the shares, and the thing to look at is return on equity. If a bank earns 10% on its book value and investors want 10%, it’s worth about its book value. If it earns 12%, it might be worth 1.3 times.',
    full: 'A shoe shop buys shoes and sells them for more. A bank pays for deposits and lends the money out for more. Nobody would value the shoe shop before the cost of its shoes. That is what [[EBITDA]] would do to a bank.\n\n[[Enterprise value]] does not work either. You would have to count deposits as debt, and taking deposits is what the bank is for.\n\nSo compare the share price with [[book value]], which is the shareholders’ money in the bank. How much it is worth depends on what the bank earns with it:\n\n{{ P//B = (ROE - g) / (cost of equity - g) }}\n\nWith 3% growth, and investors who want 10%:\n\n| [[Return on equity]] | Price to book |\n|---|---|\n| 8% | 0.7x |\n| 10% | 1.0x |\n| 12% | 1.3x |\n\nInsurance companies are looked at in much the same way.',
    points: [
      { id: 'measure', text: 'Uses price to book, with P/E next to it.', must: true },
      { id: 'interest', text: 'Says why EBITDA fails: interest is the bank’s main business.', must: true },
      { id: 'roe', text: 'Links price to book with return on equity.', must: true },
      { id: 'number', text: 'Gives an example, such as 12% against 10%, for about 1.3 times.' },
    ],
    trap: 'Saying a bank trading below book value must be cheap. If it earns 8% and investors want 10%, it should trade below book value.',
    follow: [
      { ask: 'Why do people use tangible book value?', answer: 'It leaves out goodwill and other things the bank couldn’t sell to cover losses. If it has $5bn of book value and $1bn of that is goodwill from old deals, $4bn is what really stands behind it. Regulators take goodwill out too.' },
      { ask: 'Could you do a DCF on a bank?', answer: 'On its dividends, yes. You forecast what it can pay out after keeping the capital that regulators require, and discount that at the cost of equity. The usual kind starts from cash flow before interest, so it doesn’t fit.' },
    ],
    options: [
      { text: 'Price to book, read next to return on equity', correct: true, why: 'Book value is the shareholders’ money. What the bank earns on it decides what it is worth.' },
      { text: 'EV/EBITDA, with its deposits counted as debt', why: 'Taking deposits is its business, and EBITDA leaves out the interest that is its main cost and income.' },
      { text: 'EV/revenue, because its profits jump around', why: 'Its revenue is mostly interest, and enterprise value has no clear meaning for a bank.' },
      { text: 'Price to cash, because it holds so much of it', why: 'The bank owes most of that cash to depositors, and they can ask for it back tomorrow.' },
    ],
  },
  {
    id: 'val.sectors-02', skills: ['val.sectors'], level: 2, asks: 2,
    ask: 'How would you value an apartment building? And a listed company that owns a hundred of them?',
    short: 'For the building, I take net operating income, the rent less the cost of running it, and divide by a cap rate. That’s the income yield buyers accept on a building like that. If it makes $6m and the cap rate is 6%, it’s worth $100m. For the company, I do that for every building, add them up and take off the debt. That’s net asset value. I’d also look at its share price against funds from operations, which is net income with the depreciation on the buildings added back.',
    full: 'What a building makes after running costs is its [[net operating income]]. A [[cap rate]] works like the yield on a savings account. If $6m a year is a 6% yield, the amount behind it is $100m. It looks at one year of income only, so a buyer who expects rents to rise hopes to earn more than the cap rate in total.\n\nTake a company whose buildings make $30m a year, with $200m of debt and 20 million shares.\n\n| | |\n|---|---|\n| $30m at a 6% cap rate | $500m |\n| Less debt | ($200m) |\n| **Net asset value** | **$300m** |\n| Per share | $15 |\n\nThe other yardstick is [[funds from operations]], or FFO. Net income is after [[depreciation]], as if the buildings were wearing out like trucks. A good building often gains value, so investors add it back.\n\n| | |\n|---|---|\n| Net income | $8m |\n| Plus depreciation on buildings | $14m |\n| Less gain on a building it sold | ($2m) |\n| **FFO** | **$20m** |\n\nThat is $1 a share. If similar companies trade at 15 times FFO, this one is worth $15 a share, the same as before.',
    points: [
      { id: 'cap', text: 'One building: net operating income, the rent less the running costs, divided by a cap rate.', must: true },
      { id: 'number', text: 'Uses a number, such as $6m at 6% is $100m.' },
      { id: 'nav', text: 'The company: add up the buildings and take off the debt.', must: true },
      { id: 'ffo', text: 'Mentions funds from operations, and why depreciation is added back.' },
    ],
    trap: 'Getting the cap rate backward. A higher cap rate means a lower price, because buyers want more income for each dollar they pay.',
    follow: [
      { ask: 'A building makes $6m a year, and cap rates go from 6% to 7%. What happens to its value?', answer: 'It goes from $100m to about $86m, so it falls 14%. If $60m of the price was borrowed, the owner’s $40m has become about $26m.' },
      { ask: 'What does funds from operations leave out?', answer: 'The money it takes to keep a building full: a new roof, new elevators, new kitchens before the next tenants move in. Many analysts take those off as well, and call the result adjusted FFO.' },
    ],
  },
  {
    id: 'val.sectors-03', skills: ['val.sectors', 'val.multiples', 'founder.unit'], level: 3, asks: 2,
    ask: 'Two software companies each have $100m of recurring revenue. One is worth $1.2bn and the other $400m. What could explain that?',
    short: 'Growth, and whether customers stay. Say the first grows 35% a year and the second 8%. In five years that’s about $448m of revenue against $147m. Both prices today are about 2.7 times that, so investors may be treating them the same. Then I’d ask what last year’s customers are paying this year. At 120% of last year, it grows 20% without signing anyone. At 90%, it has to replace a tenth of its sales just to stand still. After that, gross margin.',
    full: 'Two gyms each collect $10,000 a month from members. In one, members bring friends. In the other, one in ten leaves every year. You would not pay the same for both.\n\n| | Worth $1.2bn | Worth $400m |\n|---|---|---|\n| [[Recurring revenue]] | $100m | $100m |\n| Multiple of it | 12.0x | 4.0x |\n| Growth | 35% | 8% |\n| Revenue in five years | $448m | $147m |\n| Today’s value over that | 2.7x | 2.7x |\n| Last year’s customers now pay | 120% | 90% |\n\nThe last line is called [[net revenue retention]]. It counts customers who leave, and customers who buy more.\n\nInvestors often add growth and profit margin together and look for 40 or more, the [[rule of 40]]. With 35% growth and a 5% margin, the first gets there. With 8% growth and a 10% margin, the second is at 18.\n\nIt is a rough test. It says nothing about how long the growth will last. That matters for the first company too: growth usually slows as a company gets larger, so $448m in five years is the hopeful case.',
    points: [
      { id: 'growth', text: 'Growth, with a sense of how fast the two move apart.', must: true },
      { id: 'stay', text: 'Whether customers stay and buy more, such as 120% against 90%.', must: true },
      { id: 'margin', text: 'Gross margin, or the cost of winning a customer.' },
      { id: 'forty', text: 'Weighs growth against profit, such as with the rule of 40.' },
    ],
    trap: 'Saying the one at $400m is a bargain because both have the same revenue. A dollar from customers who are leaving is worth less.',
    follow: [
      { ask: 'Would you rather have 40% growth and no profit, or 10% growth and a 30% margin?', answer: 'Both add up to 40, so the rule can’t choose. It depends on how long the growth lasts and what money costs. When rates are low, investors tend to pay more for the growth. When rates are high, they want the profit now.' },
      { ask: 'Both lose money. How do you know the growth is worth paying for?', answer: 'Look at one customer. Say it costs $1,000 to win one, and $40 a month is left after the cost of serving them. That takes 25 months to earn back. If customers stay six years, growth is worth buying. If they leave after two, each one loses money.' },
    ],
  },
  {
    id: 'val.sectors-04', skills: ['val.sectors', 'dcf.tv', 'energy.nav'], level: 2, asks: 3,
    ask: 'Why would you leave out the terminal value when you value a mine or an oil field?',
    short: 'Because it runs out. A terminal value says the business goes on for good, and a mine ends when the ore is gone. So I forecast every year until it closes, discount those, and stop. Say a field will make $50m, then $40m, $30m, $20m and $10m, and then it’s empty. At 10%, that’s worth about $121m. A normal terminal value on that last $10m would add about $79m for oil that isn’t there. I’d also take off the cost of cleaning up the site.',
    full: 'If you bought a jar of 100 cookies, you would not price it as if a new jar came every year.\n\n| Year | Cash | Worth today at 10% |\n|---|---|---|\n| 1 | $50m | $45m |\n| 2 | $40m | $33m |\n| 3 | $30m | $23m |\n| 4 | $20m | $14m |\n| 5 | $10m | $6m |\n| **Total** | **$150m** | **$121m** |\n\nNow add the mistake. With 2% growth, the usual formula puts the [[terminal value]] at $127.5m, which is $79m today. The answer becomes $200m, about 65% too high.\n\nIn oil and gas this method is called [[net asset value]]. Engineers estimate how much will come out each year, and the forecast ends with the last barrel.\n\nAt the end there is a bill. Wells have to be plugged and mines filled in. It is years away, so it is small today, but it belongs in the forecast.',
    points: [
      { id: 'out', text: 'Says the reserves run out, so the cash stops.', must: true },
      { id: 'every', text: 'Says to forecast every year until it closes, and discount those.', must: true },
      { id: 'number', text: 'Shows how much a terminal value would add by mistake.' },
      { id: 'cleanup', text: 'Mentions the cost of closing and cleaning up.' },
    ],
    trap: 'Putting a multiple of EBITDA on the last year instead. It is the same mistake: somebody would be paying for years when there is nothing left.',
    follow: [
      { ask: 'What if the company keeps finding new fields?', answer: 'I’d value what it has in the same way, field by field. Then I’d add something for land it hasn’t drilled yet, with a bigger discount for the risk. Finding more takes money, so I’d count that too.' },
      { ask: 'Which input matters the most?', answer: 'Usually the price of what it sells. If costs are half of revenue, a 20% drop in the oil price takes 40% off the cash, because the costs don’t fall with it. So I’d show the value at several prices.' },
    ],
    options: [
      { text: 'The reserves run out, so there is no cash after that', correct: true, why: 'A terminal value would count oil or ore that does not exist.' },
      { text: 'Commodity prices are too uncertain to forecast that far', why: 'They are uncertain, and you still need a view on them. The reason is that the cash ends.' },
      { text: 'At a 10% rate, the later years are too small to matter', why: 'Here it would add about 65%. It matters a great deal, which is why it has to stay out.' },
      { text: 'Mines and oil fields are valued on what they cost to build', why: 'What was spent says little about what is left in the ground.' },
    ],
  },
  {
    id: 'val.sectors-05', skills: ['val.sectors', 'ev.other'], level: 3, asks: 2,
    ask: 'Two restaurant chains are alike, except that one owns its buildings and the other rents. How do you compare them?',
    short: 'EV/EBITDA isn’t fair here, so I’d put them on the same footing. The owner pays no rent, so it makes $100m of EBITDA. It’s worth $950m, buildings included, so it’s at 9.5 times. The renter makes $60m after $40m of rent, and at $450m it’s at 7.5. It looks cheaper. But add the rent back, and add what the rented buildings are worth, say $500m. Now it’s $950m over $100m, which is 9.5 times as well. They’re priced the same.',
    full: 'Two people earn the same. One owns a house, the other rents. If you compare what is left after housing, the renter looks poorer. If you compare what they own, the renter looks as if they have no home. You have to do both or neither.\n\n| | Owns | Rents |\n|---|---|---|\n| [[EBITDA]] | $100m | $60m |\n| Plus rent | $0m | $40m |\n| **EBITDA before rent** | **$100m** | **$100m** |\n| [[Enterprise value]] | $950m | $450m |\n| Plus value of rented buildings | $0m | $500m |\n| **Total** | **$950m** | **$950m** |\n| Multiple | 9.5x | 9.5x |\n\nEBITDA before rent is called EBITDAR. You will see it for restaurants, hotels, airlines and stores.\n\nYou can also go the other way. Charge the owner $40m of rent and take its buildings out of its value. That is $450m over $60m, or 7.5 times, for both.',
    points: [
      { id: 'unfair', text: 'Says EV/EBITDA misleads here, because one pays rent and the other does not.', must: true },
      { id: 'both', text: 'Changes the EBITDA and the value together, by adding rent back and adding the buildings or leases.', must: true },
      { id: 'name', text: 'Names EBITDAR, or EBITDA before rent.' },
      { id: 'answer', text: 'Shows that the gap closes: 9.5 times for both.' },
    ],
    trap: 'Adding back the rent and forgetting to add the buildings. The renter then looks very cheap, because its restaurants seem to cost nothing.',
    follow: [
      { ask: 'If you want to treat the one that rents as if it owned its buildings, what are they worth?', answer: 'What they would sell for. $40m of rent on $500m is 8%, about what a landlord might want. Another shortcut is 8 times the rent, which gives only $320m. The lease liability on the balance sheet is a third choice, and usually lower than the buildings, because it only covers the years left on the leases. The answer moves with it, so I’d show which one I used.' },
      { ask: 'Some people add rent back and use EBITDAR. Why not do that for every company?', answer: 'Because rent is a real bill. In most industries it’s small and much the same for everyone, so you gain nothing. And a company that rents everything can look rich before rent and have little left to pay its lenders.' },
    ],
  },
];
