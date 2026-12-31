/** What money later is worth now: payments forever, half years, and choosing between projects. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'dcf.discount-01', skills: ['dcf.discount'], level: 1, asks: 4,
    ask: 'Would you rather have $100 today or $120 in two years?',
    short: 'It depends on what else I could do with the $100. If I can earn 10% a year somewhere just as safe, then $120 in two years is worth about $99 today, and I’d take the $100. If the best I can get is 8%, it’s worth about $103, and I’d wait. The two are equal at about 9.5% a year. So it comes down to whether I can beat 9.5%, and how sure I am that you’ll pay me.',
    full: 'Put the $100 to work and see where it gets you. At 10% it is $110 after one year and $121 after two. That beats $120, by a little.\n\nGoing backward is the same sum turned around. Instead of multiplying by 1.10 for each year, you divide:\n\n{{ 120 / 1.10^2 = 99.17 }}\n\nThat $99.17 is the [[present value]] of the $120. It is what you would have to put aside today, at 10%, to have $120 in two years.\n\n| If you can earn | $120 in two years is worth |\n|---:|---:|\n| 8% | $102.88 |\n| 9.5% | $100.08 |\n| 10% | $99.17 |\n\nA [[discounted cash flow|DCF]] is this question asked many times over, once for each year of a company’s life.',
    points: [
      { id: 'depends', text: 'Says it depends on what the $100 could earn in the meantime.', must: true },
      { id: 'discount', text: 'Discounts the $120 at that rate, such as $99 at 10%.', must: true },
      { id: 'equal', text: 'Finds the rate where the two are equal, about 9.5%.' },
      { id: 'risk', text: 'Asks how likely it is that the $120 gets paid.' },
    ],
    trap: 'Saying that money today is always better. It’s true for the same amount of money. Here you’re offered more for waiting, so you need a rate to decide.',
    follow: [
      { ask: 'Which rate would you use?', answer: 'What I could earn on something just as risky. If the US government owes me the $120, that’s a Treasury yield, and I’d wait. If it’s a friend’s start-up, I’d want a lot more than 9.5%.' },
      { ask: 'Same question, but the $120 comes in one year?', answer: 'I’d wait. That’s 20% in a year, and I can’t get that anywhere safe. The exception is if I had credit card debt at 25%, because then the best use of $100 today is paying it off.' },
    ],
    options: [
      { text: 'It depends on whether you can earn more than about 9.5% a year', correct: true, why: 'At 9.5% a year, $100 grows to $120 in two years. Above that, take the $100.' },
      { text: '$120, because it is the larger amount and two years is not long', why: 'If you can earn 10% a year, $100 turns into $121 in that time.' },
      { text: '$100, because money today is always worth more than money later', why: 'Only for the same amount. Being paid $20 to wait can be a good offer.' },
      { text: 'They’re equal at 10%, because 20% over two years is 10% a year', why: 'You earn interest on the interest, so 10% a year for two years gives 21%.' },
    ],
  },
  {
    id: 'dcf.discount-02', skills: ['dcf.discount', 'dcf.tv'], level: 1, asks: 3,
    ask: 'What would you pay for $10m a year, forever, if you want to earn 8% a year?',
    short: '$125m. I divide $10m by 8%. Put $125m into something that pays 8%, and it gives you $10m every year without ever touching the $125m. If the payments grew 3% a year, I’d divide by 5% and pay $200m. Forever sounds like it should cost a fortune, but the far-off years hardly count. At 8%, the first thirty years are about 90% of the value.',
    full: 'Each payment is worth less than the one before, because you wait longer for it. At 8%:\n\n| $10m arriving in | Is worth today |\n|---|---:|\n| 1 year | $9.3m |\n| 10 years | $4.6m |\n| 30 years | $1.0m |\n| 60 years | $0.1m |\n\nThe pieces keep shrinking, so the total settles at a number, even though the payments never end:\n\n{{ 10 / 8% = 125 }}\n\nIf the payments grow, take the growth off the rate first. At 3% growth you divide by 5%, which gives $200m. The $10m is always the next payment, one year from now.\n\nYou have now done half of a [[terminal value]]. The same sum prices a [[preferred stock]] that pays a fixed dividend, or a building with a tenant who never leaves.',
    points: [
      { id: 'divide', text: 'Divides $10m by 8% to get $125m.', must: true },
      { id: 'why', text: 'Explains it: $125m at 8% pays $10m a year and never runs down.', must: true },
      { id: 'grow', text: 'If the payments grow, divide by the rate less the growth.' },
    ],
    trap: 'Multiplying by 8 to get $80m. A price of $80m that pays $10m a year is a 12.5% return, more than you asked for.',
    follow: [
      { ask: 'What if the first payment comes today, and not in a year?', answer: '$135m. The formula covers payments that start in a year, so I add the $10m I get right away.' },
      { ask: 'And if you wanted 10%?', answer: '$100m. The more I want to earn, the less I can pay for the same payments.' },
    ],
    options: [
      { text: '$125m', correct: true, why: '$125m at 8% pays $10m a year and never runs down.' },
      { text: '$80m', why: 'At that price $10m a year is a 12.5% return.' },
      { text: '$800m', why: 'At that price $10m a year is only 1.25%.' },
      { text: 'Any price, since it never ends', why: 'Payments far in the future are worth almost nothing today, so the total has a limit.' },
    ],
  },
  {
    id: 'dcf.discount-03', skills: ['dcf.discount'], level: 2, asks: 4,
    ask: 'What’s the mid-year convention?',
    short: 'It’s a way to discount cash that arrives all through the year. If I treat it all as arriving on December 31, I make most of it wait too long. So I act as if each year’s cash arrives in the middle: half a year from now, then one and a half, then two and a half. Take $110m in year one at 10%. Discounted a full year it’s $100m, and discounted half a year it’s about $105m. So the forecast years are worth about 5% more.',
    full: 'A software company gets paid every day. Some of this year’s cash arrives in January and some in December. On average it arrives around the end of June, so discounting it by a full year is half a year too much.\n\nIn $ millions, at 10%:\n\n| | Year 1 | Year 2 | Year 3 |\n|---|---:|---:|---:|\n| Free cash flow | 110.0 | 121.0 | 133.1 |\n| Years, year-end | 1.0 | 2.0 | 3.0 |\n| Worth today | 100.0 | 100.0 | 100.0 |\n| Years, mid-year | 0.5 | 1.5 | 2.5 |\n| Worth today | 104.9 | 104.9 | 104.9 |\n\nEvery year goes up by the same 4.9%, because each one is brought half a year closer.\n\nIn an interview, use full years unless they ask for this. On the job, follow your bank. Many use the [[mid-year convention]] as their standard.',
    points: [
      { id: 'what', text: 'Treats each year’s cash as arriving in the middle of the year.', must: true },
      { id: 'periods', text: 'Discounts by 0.5, 1.5, 2.5 years, and so on.', must: true },
      { id: 'up', text: 'The value goes up, by about 5% at a 10% rate.', must: true },
    ],
    trap: 'Using 1.5 for the first year. Mid-year cash comes sooner than year-end cash, so the count goes down to 0.5.',
    follow: [
      { ask: 'When wouldn’t you use it?', answer: 'When the cash really does arrive late in the year. A toy maker gets most of its money around the holidays, so full years are closer to the truth.' },
      { ask: 'How much does it add to the value of the forecast years? Is that the same for every company?', answer: 'It adds half a year of the discount rate, so about 5% at a 10% rate. At 8% it would be about 4%.' },
    ],
    options: [
      { text: 'Treating each year’s cash as if it arrived halfway through the year', correct: true, why: 'Cash comes in all year long, so the middle is a fair average.' },
      { text: 'Updating the forecast in the middle of each year with new results', why: 'That is good practice, but it has nothing to do with discounting.' },
      { text: 'Counting only half of the first year’s cash flow in the valuation', why: 'You would do that if you valued the company in the middle of a year. It is called a stub period.' },
      { text: 'Using the average of this year’s and next year’s discount rates', why: 'The rate stays the same. Only the number of years changes.' },
    ],
  },
  {
    id: 'dcf.discount-04', skills: ['dcf.discount', 'dcf.tv'], level: 3, asks: 3,
    ask: 'You switch your five-year DCF to mid-year discounting. What happens to the terminal value?',
    short: 'It depends on how I got it. If I used an exit multiple, I’m assuming a sale on the last day of year five, so I still discount it five full years. If I used the growth formula, it rests on cash that also arrives mid-year, so I use four and a half. Take $500m at 10%. Five years makes it $310m, and four and a half makes it $326m. That’s 5% apart. Some people use five years for both, so I’d check what my bank does.',
    full: 'Ask when the money arrives.\n\n**Exit multiple.** Someone buys the company on December 31 of year five and pays that day. Cash arriving through the year does not change that date. Five years.\n\n**Growth formula.** It gives a value one year before the first cash flow you put in. That cash flow is year six, and with mid-year timing it arrives five and a half years from now. One year before that is four and a half.\n\n| Method | Years | $500m is worth |\n|---|---:|---:|\n| [[Exit multiple method|Exit multiple]] | 5.0 | $310m |\n| Growth formula | 4.5 | $326m |\n\nThe rule is easy to rebuild if you forget it. A sale happens on a date. The growth formula is a pile of yearly cash flows, and those all moved up by half a year.',
    points: [
      { id: 'multiple', text: 'With an exit multiple, still discounts the full five years.', must: true },
      { id: 'growth', text: 'With the growth formula, discounts four and a half.', must: true },
      { id: 'why', text: 'Explains it by when the money arrives.' },
      { id: 'practice', text: 'Knows that some people use the full five years for both.' },
    ],
    trap: 'Using 4.5 years on the multiple too. The buyer doesn’t pay you half a year early, and it adds 5% that isn’t there.',
    follow: [
      { ask: 'Some books count the full five years, whichever way you got the terminal value. Who’s right?', answer: 'For the growth formula, four and a half matches the timing of the cash. Five is a little cautious. I’d do it the way my bank does and write down which one it is, so nobody compares two numbers done differently.' },
      { ask: 'How much does the switch change the whole company’s value?', answer: 'With the growth formula everything moves up together, about 5% at a 10% rate. With a multiple only the forecast years move. If they’re 28% of the total, the company’s value goes up only about 1.4%.' },
    ],
  },
  {
    id: 'dcf.discount-05', skills: ['dcf.discount'], level: 2, asks: 4,
    ask: 'What’s the difference between NPV and IRR?',
    short: 'NPV is in dollars and IRR is a percentage. NPV says how much more a project is worth today than it costs, at the return I want. IRR is the yearly return the project itself makes. Say I put in $100m and get back $121m in two years. The IRR is 10%. If I want 8%, the NPV is $3.7m, so I’d do it. If the two disagree about which project is better, I go with NPV, because it counts how many dollars I end up with.',
    full: 'They use the same cash flows and ask different questions.\n\n- **[[Net present value|NPV]]:** you pick the rate, and it tells you the dollars.\n- **[[IRR]]:** it finds the rate at which the NPV is exactly zero.\n\nFor one ordinary project, where money goes out first and comes back later, they agree. If the IRR is above the return you want, the NPV is above zero.\n\nTrouble starts when you can only do one of two. Both of these pay back after a year, and you want 10%:\n\n| | Put in | Get back | IRR | NPV |\n|---|---:|---:|---:|---:|\n| A | $10m | $15m | 50% | $3.6m |\n| B | $100m | $125m | 25% | $13.6m |\n\nA has twice the IRR. B leaves you $10m better off. IRR says how hard each dollar works, and it does not notice that A puts very few dollars to work.',
    points: [
      { id: 'units', text: 'NPV is dollars of value today. IRR is a yearly percentage.', must: true },
      { id: 'zero', text: 'IRR is the discount rate that makes NPV zero.' },
      { id: 'choose', text: 'If they disagree, go with NPV, because IRR ignores size.', must: true },
    ],
    trap: 'Always taking the project with the higher IRR. A 50% return on $10m is worth less than 25% on $100m.',
    follow: [
      { ask: 'Can a project have two IRRs?', answer: 'Yes, if money goes out, comes in and then goes out again. A mine is the usual example, because it costs a lot to clean up at the end. I’d use NPV there.' },
      { ask: 'Then why do private equity firms talk about IRR?', answer: 'Their investors want to compare funds and care how fast the money comes back, and IRR rewards speed. Firms show the multiple of money next to it, because a quick sale can give a high IRR on very few dollars.' },
    ],
    options: [
      { text: 'NPV is value added in today’s dollars, and IRR is a yearly return', correct: true, why: 'IRR is also the discount rate at which NPV comes out at zero.' },
      { text: 'NPV ignores when the money arrives, and IRR takes it into account', why: 'Both do. Discounting for time is the whole point of NPV.' },
      { text: 'NPV is used for whole companies, and IRR is used for single projects', why: 'You can use either on both.' },
      { text: 'They’re the same answer, once in dollars and once as a percentage', why: 'They can disagree about which of two projects is better.' },
    ],
  },
  {
    id: 'dcf.discount-06', skills: ['dcf.discount', 'dcf.sens'], level: 3, asks: 3,
    ask: 'You think management’s forecast is too optimistic. Do you cut the cash flows or raise the discount rate?',
    short: 'I cut the cash flows. If I think sales will grow 4% instead of 8%, I can write that down and people can argue with it. Adding a point to the discount rate hides the same opinion where nobody can check it. It also hits the wrong years. Going from 10% to 11% takes about 1% off next year’s cash and almost 9% off the cash in year ten, even if next year is the part I don’t believe.',
    full: 'Say a company makes $50m a year. $10m of that comes from one customer, and you think there is a 30% chance the customer leaves.\n\nYou can put that in the forecast directly:\n\n{{ 50 - 30% * 10 = 47 }}\n\nAnyone who reads it can ask why 30%, and you can tell them. Compare that with “I added a point for risk”. Nobody can tell what the point was for, or whether one point is about right.\n\nThere is also a reason in theory. The [[discount rate]] pays investors for risk they cannot avoid, such as a recession that hits everything they own. A single customer leaving is not like that. Someone who owns shares in fifty companies will have one that loses a customer and one that wins it.\n\nSo use a forecast you believe in, with bad outcomes in it, and a rate that reflects how much the business moves with the economy.',
    points: [
      { id: 'cash', text: 'Changes the cash flows.', must: true },
      { id: 'visible', text: 'Because then the reason is visible and can be argued with.', must: true },
      { id: 'timing', text: 'A higher rate cuts later years far more than early ones.' },
      { id: 'market', text: 'The rate is for risk that comes with the whole market.' },
    ],
    trap: 'Doing both. If you cut the forecast and then add two points to be safe, you have counted one worry twice, and the company looks cheaper than you believe it is.',
    follow: [
      { ask: 'So which risks do belong in the discount rate?', answer: 'The ones shareholders can’t get rid of by owning other companies too, such as recessions and higher interest rates. A business that suffers more in a recession has a higher beta, and that raises the rate.' },
      { ask: 'Venture investors ask for 30% a year or more. Aren’t they doing it through the rate?', answer: 'Yes, partly. A founder’s plan shows what happens if everything works, and most of the time it doesn’t. The very high rate makes up for that. It’s a shortcut for when nobody can put odds on anything.' },
    ],
    options: [
      { text: 'Cut the cash flows, because then the reason is there for all to see', correct: true, why: 'Anyone can question a growth rate. Nobody can question a point added for risk.' },
      { text: 'Raise the discount rate, because more risk always means a higher rate', why: 'Only risk that comes with the whole market. An optimistic forecast is a mistake in the forecast.' },
      { text: 'Do some of both, so that you are covered whichever one is right', why: 'That counts the same worry twice and makes the value too low.' },
      { text: 'Leave them alone, and use a lower exit multiple at the end of it', why: 'That hides the opinion in a third place, and the years you doubt stay as they were.' },
    ],
  },
  {
    id: 'dcf.discount-07', skills: ['dcf.discount'], level: 3, asks: 2,
    ask: 'Today is June 30, and your forecast runs by calendar year. How do you set up the DCF?',
    short: 'I only count cash that’s still to come, and I measure time from today. Say this year’s free cash flow is $80m and comes in evenly. Half of it is left, so I count $40m. Counting to year-end, that’s half a year away, and at 10% it’s worth $38m. Next year’s $88m is one and a half years away and worth $76m. Then I subtract net debt as of June 30, because the cash earned so far this year is already in there.',
    full: 'The part of the year that is left is called a [[stub period]]. It changes two things: how much of the first year you count, and how far away every year is.\n\nWith free cash flow growing 10% a year, discounted at 10%, using year-end dates:\n\n| | Counted | Years away | Worth today |\n|---|---:|---:|---:|\n| Rest of this year | $40.0m | 0.5 | $38.1m |\n| Next year | $88.0m | 1.5 | $76.3m |\n| The year after | $96.8m | 2.5 | $76.3m |\n\nThe [[terminal value]] moves with the last year. If that is 4.5 years away, so is the sale at the end of it.\n\nThe balance sheet has to be from the same day. The first half’s cash is in the June 30 bank balance, or it has gone to pay down debt. Either way it is in [[net debt]].',
    points: [
      { id: 'part', text: 'Counts only the part of this year’s cash that is still to come.', must: true },
      { id: 'time', text: 'Measures the years from today: 0.5, 1.5, 2.5.', must: true },
      { id: 'balance', text: 'Uses debt and cash as of the same date.' },
    ],
    trap: 'Counting the full $80m. The first half of it is already in the June 30 cash balance, so it would be in your answer twice.',
    follow: [
      { ask: 'And with mid-year discounting on top of that?', answer: 'The cash from the second half arrives three months from now on average, so that’s 0.25. Next year’s arrives in the middle of next year, exactly one year away, then two.' },
      { ask: 'What if most of its cash comes in December?', answer: 'Then half is wrong. I’d take the full-year forecast and subtract what the company reported for the first two quarters. What’s left is what’s still to come.' },
    ],
  },
];
