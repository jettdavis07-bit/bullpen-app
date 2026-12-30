/** Getting twelve months of earnings that are recent, complete and comparable. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'val.ltm-01', skills: ['val.ltm'], level: 1, asks: 4,
    ask: 'A company made $120m of EBITDA last year. From January to June this year it made $70m, against $60m in the same months last year. What is its LTM EBITDA?',
    short: '$130m. I take last year, add this year so far, and take off the same months of last year. So $120m plus $70m is $190m, and minus $60m is $130m. The $60m comes off because those months are now more than a year old. LTM means last twelve months, and we use it so that every company on the page is measured over its latest full year of trading, whenever its own year ends.',
    full: 'Picture a window that is twelve months wide. Every time the company reports, the window slides forward. The newest months come in and the oldest drop out.\n\n| Months | EBITDA | In the window? |\n|---|---|---|\n| January to June last year | $60m | Dropped out |\n| July to December last year | $60m | Yes |\n| January to June this year | $70m | Yes |\n| **Last twelve months** | **$130m** | |\n\nLast year’s $120m was the first two rows. Taking off the first row and adding the third gives you the window you want:\n\n{{ LTM = last year + this year so far - same months last year }}\n\nThe two pieces come from different places. The full year is in the [[10-K]]. The latest [[10-Q]] has this year so far, with the same months of last year printed next to it.',
    points: [
      { id: 'answer', text: 'Gets to $130m.', must: true },
      { id: 'formula', text: 'Last year, plus this year so far, minus the same months last year.', must: true },
      { id: 'why', text: 'Says why the old months come off: they are more than twelve months ago.' },
      { id: 'use', text: 'Says what it is for: the latest full year, on the same footing for every company.' },
    ],
    trap: 'Forgetting to take off the old months. $190m is eighteen months of EBITDA.',
    follow: [
      { ask: 'Why not add up the last four quarters?', answer: 'You can, and it is a good check, because it gives the same answer. It takes more work. Companies do not file a 10-Q for the fourth quarter, so you have to work that one out from the annual report.' },
      { ask: 'Do you do the same for debt and cash?', answer: 'No. Those are amounts on one date, so you take the latest balance sheet. You only need this for things that build up over a period, such as revenue, EBITDA and capital spending.' },
    ],
    options: [
      { text: '$130m', correct: true, why: '$120m plus $70m, minus the $60m that is now too old.' },
      { text: '$190m', why: 'That is eighteen months. The first six months of last year still have to come off.' },
      { text: '$140m', why: 'That doubles this year so far. It guesses the second half, and you have real figures to use.' },
      { text: '$110m', why: 'That takes off this year’s months and adds last year’s. The new ones go in and the old ones come out.' },
    ],
  },
  {
    id: 'val.ltm-02', skills: ['val.ltm', 'val.comps'], level: 2, asks: 3,
    ask: 'Do you value a company on last year’s EBITDA or next year’s?',
    short: 'I would show both and be clear which is which. The last twelve months really happened, so nobody can argue with them. Next year is what the buyer will own, so for a growing company it is the fairer one. Say a company is worth $500m. It made $40m last year and should make $50m next year. That is 12.5 times one and 10 times the other. What I must not do is mix them. 12.5 times next year’s $50m is $625m, which is $125m too much.',
    full: 'Someone wants to buy your lawn-mowing business. They ask what it earned last year, and then how many customers have signed up for next year. The first question is about proof. The second is about what they get for their money.\n\n| | Last twelve months | Next twelve months |\n|---|---|---|\n| [[Enterprise value]] today | $500m | $500m |\n| EBITDA | $40m | $50m |\n| Multiple | 12.5x | 10.0x |\n\n**Last twelve months** suits steady businesses, private companies with no public forecast, and lenders, who want to lend against something that has happened. Past deals are nearly always quoted this way.\n\n**Next twelve months** suits companies that are growing or have just changed. Listed peers have forecasts from research analysts, so you can use the same year for all of them.\n\n> rule: Whatever year the peers’ multiple is on, use that same year for your own company.',
    points: [
      { id: 'both', text: 'Shows both, or says it depends on how fast the company is changing.', must: true },
      { id: 'past', text: 'Last twelve months: real, so it cannot be argued with.' },
      { id: 'next', text: 'Next year: what the buyer is paying for, but only a forecast.' },
      { id: 'mix', text: 'Says never to mix them: the multiple and the EBITDA have to be for the same period.', must: true },
    ],
    trap: 'Putting a multiple of last year’s EBITDA on next year’s. For a growing company it counts the growth twice.',
    follow: [
      { ask: 'If you use next year’s EBITDA, do you use next year’s enterprise value?', answer: 'No, today’s. The multiple says what someone pays now for earnings that are still to come. Only the EBITDA looks ahead.' },
      { ask: 'When would you refuse to use the forecast?', answer: 'When nothing supports it. If EBITDA has been $40m for three years and the plan says $70m, I would price it on the $40m. If the owner is sure of the rest, an earnout lets the buyer pay for it when it arrives.' },
    ],
  },
  {
    id: 'val.ltm-03', skills: ['val.ltm'], level: 2, asks: 2,
    ask: 'Your client’s year ends in December. A peer’s ends in June. It made $100m of EBITDA in the year to this June and should make $120m in the year to next June. What do you use for this calendar year?',
    short: '$110m. This calendar year is half in the peer’s last fiscal year and half in its next one, so I take half of each: $50m plus $60m. That puts it on the same twelve months as our client. If the peer has an enterprise value of $1.1bn, it is at 10 times. With the $100m as printed, it would look like 11 times, only because its figures stop six months earlier than everyone else’s.',
    full: 'This is called [[calendarization]]. Ask how many of the twelve months you want fall in each fiscal year, and take that share of each.\n\n| Year ends in | From the year ending this year | From the next one |\n|---|---|---|\n| March | 3 months of 12 | 9 months of 12 |\n| June | 6 months of 12 | 6 months of 12 |\n| September | 9 months of 12 | 3 months of 12 |\n\nHere, with a June year end:\n\n{{ 6//12 * $100m + 6//12 * $120m = $110m }}\n\nIt matters most for companies that are growing fast. If [[EBITDA]] were flat at $100m, the year end would make no difference.\n\nMany retailers end their year in January or early February, to get the holidays and the returns that follow into one year. That is close enough to December that most people leave it alone.',
    points: [
      { id: 'answer', text: 'Gets to $110m, half of each year.', must: true },
      { id: 'why', text: 'Says why: every company has to be measured over the same twelve months.', must: true },
      { id: 'effect', text: 'Shows what happens if you skip it: 11 times instead of 10.' },
    ],
    trap: 'Using each company’s fiscal year as printed. Two columns can both say the same year and be six months apart.',
    follow: [
      { ask: 'And if its year ended in March, with the same two figures?', answer: '$115m. Three of the twelve months come from the year that has ended and nine from the next, so a quarter of $100m plus three quarters of $120m.' },
      { ask: 'What does this method get wrong?', answer: 'It treats every month as the same. A toy maker earns most of its money in the fall, so half a year is not half the profit. Once the quarterly figures are out, I would add up the right four quarters instead.' },
    ],
    options: [
      { text: '$110m', correct: true, why: 'Half of the calendar year falls in each fiscal year: $50m plus $60m.' },
      { text: '$100m', why: 'That year ended in June, so it is six months behind your client.' },
      { text: '$120m', why: 'That year runs to next June, so it is six months ahead of your client.' },
      { text: '$115m', why: 'That would be right for a year that ends in March, when nine months come from the next one.' },
    ],
  },
  {
    id: 'val.ltm-04', skills: ['val.ltm', 'ev.pairs'], level: 3, asks: 2,
    ask: 'One of your peers bought a competitor three months ago, using debt. Is its LTM EBITDA still the right number?',
    short: 'No, it is too low. The debt for the deal is already on the balance sheet, so enterprise value has the whole competitor in it. EBITDA has only three months of it. I would add the other nine, as if the peer had owned it all year. Say reported EBITDA is $88m, and the competitor makes $16m a year. $4m of that is already in, so I add $12m and get $100m. With enterprise value at $1bn, that is 10 times. Without the fix it looks like 11.4.',
    full: 'A roommate moved in three months ago, and you took a bigger apartment together. If you compare a year of rent with a year of pay, you have to count a full year of the roommate’s pay as well.\n\n| | As reported | As if owned all year |\n|---|---|---|\n| The company itself | $84m | $84m |\n| The competitor | $4m | $16m |\n| EBITDA | $88m | $100m |\n| Enterprise value | $1,000m | $1,000m |\n| EV / EBITDA | 11.4x | 10.0x |\n\nThe second column is called [[pro forma]]. It answers the question the [[multiple]] is asking: what does the business you see today earn in a year?\n\nThe competitor’s figures may be in the press release or on the investor call. After a large deal, the buyer also has to file the target’s accounts with the SEC, usually within a few months.\n\nIt works in reverse too. If the company sold a division, take its EBITDA out.',
    points: [
      { id: 'low', text: 'Says EBITDA has only three months of the competitor, while enterprise value has all of its cost.', must: true },
      { id: 'add', text: 'Adds the missing nine months.', must: true },
      { id: 'number', text: 'Shows the effect: 10 times instead of 11.4.' },
      { id: 'sold', text: 'Says the same goes the other way for a business it has sold.' },
    ],
    trap: 'Adding the full $16m. Three months of it are in the reported figure already, so that counts them twice.',
    follow: [
      { ask: 'What if the deal has been announced and has not closed?', answer: 'Then neither the debt nor the EBITDA is in the accounts yet, and the two match. I would leave both out and note the deal on the page. The mistake is to count one without the other.' },
      { ask: 'The company says the deal will save $10m a year. Do you add that?', answer: 'Not to this number. The $100m is what the two businesses really earned. The savings are a plan, so they go on a separate line where people can see them.' },
    ],
  },
  {
    id: 'val.ltm-05', skills: ['val.ltm', 'math.pct'], level: 2, asks: 2,
    ask: 'A toy retailer made $60m last quarter. Someone on your team says that is $240m a year. What do you say?',
    short: 'I would ask which quarter it was. If it had the holidays in it, times four is far too high. Say it makes $60m in that quarter and $20m in each of the other three. The year is $120m, half of what my teammate said. Multiplying a quarter by four only works when every quarter is about the same, or when the business has really moved to a new level, such as a software company that has added subscribers. For a retailer I would use the last twelve months.',
    full: 'If you earned $900 in the week before Christmas, you would not tell a landlord that you make $46,800 a year.\n\nHere are two companies, quarter by quarter.\n\n| | Toy retailer | Software company |\n|---|---|---|\n| First quarter | $20m | $10m |\n| Second | $20m | $12m |\n| Third | $20m | $15m |\n| Fourth | $60m | $18m |\n| Last twelve months | $120m | $55m |\n| Last quarter times four | $240m | $72m |\n\nFor the retailer, $120m is right and $240m is nonsense.\n\nFor the software company it is the other way round. Its customers pay every month, and there are more of them now than in the spring. The $55m is out of date already, and $72m is closer to what it earns today, as long as those customers stay.\n\nTimes four is called a run rate. Before you use one, ask what makes this quarter a fair picture of the next three.',
    points: [
      { id: 'which', text: 'Asks which quarter it was, or says retail has one big quarter.', must: true },
      { id: 'number', text: 'Shows what the year might really be, such as $120m.' },
      { id: 'ltm', text: 'Says to use the last twelve months instead.', must: true },
      { id: 'fair', text: 'Says when times four is fair: steady or subscription businesses.' },
    ],
    trap: 'Saying you can never do it. For a business whose customers pay every month, the last quarter can tell you more than the last year.',
    follow: [
      { ask: 'How would you tell whether that last quarter was a good one?', answer: 'I would compare it with the same quarter a year earlier. If it made $50m then and $60m now, that is 20% growth, with the holidays in both.' },
      { ask: 'What does a seller mean by “run-rate EBITDA”?', answer: 'Usually the last few months multiplied up, often with savings and new contracts added that have not shown up yet. It can be fair if the change has really happened. I would ask to see every piece of it.' },
    ],
  },
];
