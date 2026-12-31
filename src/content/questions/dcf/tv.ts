/** Everything after the forecast ends: how to value it, what it assumes, and why it is most of the answer. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'dcf.tv-01', skills: ['dcf.tv'], level: 2, asks: 5,
    ask: 'What’s a terminal value, and how do you get one?',
    short: 'It’s what the company is worth on the last day of the forecast, and it stands in for every year after that. There are two ways to get it: perpetuity growth and exit multiple. The first lets the cash flow grow slowly and steadily forever; the second puts a multiple on the last year’s EBITDA. Say cash flow in year five is $35m, growing 3%, with a 10% discount rate. That gives $515m. Eight times $65m of EBITDA gives $520m. Either way I discount it back five years, so it’s worth about $320m today.',
    full: 'A company does not stop when your spreadsheet does. But nobody can say anything useful about year 23. So you forecast until the business has settled down, and then ask one question: what would it be worth to someone buying it that day?\n\n1. **[[Perpetuity growth method]].** Take the last year’s cash flow, grow it once more, and divide by the gap between the discount rate and the growth rate.\n\n{{ 35 * (1 + 3%) / (10% - 3%) = 515 }}\n\n2. **[[Exit multiple method]].** Suppose companies like this sell for 8 times EBITDA. With $65m in the last year, that is $520m.\n\nBoth are values at the end of year five. To get to today, divide by 1.10 five times.\n\n{{ 515 / 1.10^5 = 320 }}\n\nDo it both ways every time. Two methods that land close together, as here, give you some comfort. If they are far apart, one of your assumptions is wrong.',
    points: [
      { id: 'what', text: 'The value at the end of the forecast of everything that comes after it.', must: true },
      { id: 'two', text: 'Names both ways: steady growth forever, and an exit multiple.', must: true },
      { id: 'discount', text: 'Discounts it back to today.', must: true },
      { id: 'compare', text: 'Works out both and compares them.' },
    ],
    trap: 'Adding it to the forecast years without discounting it. $515m in five years is only $320m today.',
    follow: [
      { ask: 'Why not forecast fifty years and skip it?', answer: 'You’d get almost the same number. At 10%, a dollar that arrives in year fifty is worth less than a cent today. And nobody knows anything about year thirty, so forty-five more columns would only look like knowledge.' },
      { ask: 'If you use a multiple, which year’s EBITDA do you put it on?', answer: 'It has to match where the multiple came from. Say similar companies sell for eight times. If that’s eight times the last twelve months, I use the last year of the forecast. If it’s eight times next year’s EBITDA, I need year six.' },
    ],
    options: [
      { text: 'What the company is worth at the end of the forecast, for all later years', correct: true, why: 'You get it from steady growth or from a multiple, and then discount it to today.' },
      { text: 'What the assets would sell for if the company closed after the last year', why: 'That is a liquidation value. A terminal value assumes the business carries on.' },
      { text: 'The sum of all the cash flows inside the forecast, discounted to today', why: 'That is the other part of the DCF. The terminal value covers the years after it.' },
      { text: 'The highest price the company could reach at any time in the forecast', why: 'It is the value on one date, the last day of the forecast, on ordinary assumptions.' },
    ],
  },
  {
    id: 'dcf.tv-02', skills: ['dcf.tv'], level: 2, asks: 4,
    ask: 'Growth rate or exit multiple: which do you use for the terminal value?',
    short: 'Both, and I compare them. A multiple is easy to explain, because I can point to what similar companies sell for. Its weak point is that today’s prices may be unusually high or low, and I’d be copying them into year five. The growth method doesn’t depend on the market’s mood, but small changes move it a lot. At a 10% discount rate, going from 2% growth to 3% adds 15%. If the two disagree, I find out which assumption is off before I show anyone.',
    full: 'The two methods fail in different ways, which is why it helps to run both.\n\n| | Steady growth | Exit multiple |\n|---|---|---|\n| Built on | the company’s own cash flow | what buyers pay for similar companies |\n| Good at | staying clear of today’s market prices | giving a number people can compare |\n| Goes wrong when | growth is too high, or the last year is unusual | the market is unusually high or low today |\n\nEach one also has the other hidden inside it. A multiple of 8 times EBITDA only makes sense at some rate of growth, and you can work out which. If that turns out to be 6% a year forever, the multiple is too high, however many deals you can point to.\n\nIn practice many bankers lead with the multiple, because clients think in multiples. They keep the growth method next to it as a check. People who teach valuation tend to prefer it the other way round, since a DCF is meant to stand apart from market prices.\n\n> say: I run both, and I look at what growth rate the multiple implies.',
    points: [
      { id: 'both', text: 'Runs both and compares them.', must: true },
      { id: 'multiple', text: 'The multiple is easy to explain but copies today’s market.', must: true },
      { id: 'growth', text: 'The growth method rests on the company’s cash, and is sensitive to small changes.', must: true },
      { id: 'implied', text: 'Checks the growth rate that the multiple implies.' },
    ],
    trap: 'Averaging the two when they are far apart. One of them has a bad assumption in it, and an average keeps half of the mistake.',
    follow: [
      { ask: 'Which one usually comes out higher?', answer: 'It depends on the market. When share prices are high, the multiple gives the bigger number. When prices are low, it’s often the other way round.' },
      { ask: 'Your company trades at 14 times today. Would you use 14 in year five?', answer: 'Probably not. People pay 14 times today because they expect fast growth. By the end of the forecast most of that growth has happened, so the next buyer has less to look forward to. I’d look at what slower, more mature companies in the industry sell for.' },
    ],
  },
  {
    id: 'dcf.tv-03', skills: ['dcf.tv'], level: 2, asks: 4,
    ask: 'Why can’t I grow the cash flow at 5% a year forever?',
    short: 'Because the company would outgrow the economy it sells to. Over the long run the US economy grows about 4% a year, and that already includes inflation. Nothing can grow faster than that forever without becoming the whole economy. Most people use 2% to 3%. And it matters. With $35m in the last year and a 10% discount rate, 3% growth gives a terminal value of $515m and 5% gives $735m. That’s over 40% more, from two points.',
    full: 'The trouble is in the word forever. Suppose the economy grows 4% a year and your company grows 5%. After 100 years its share of the economy is 2.6 times as large. After 500 years it is 120 times as large. A company that started with 1% of the economy would be bigger than the whole of it.\n\nThe formula will not stop you. It gives an answer for any growth rate below the discount rate, and the answers climb faster and faster:\n\n| Growth | Terminal value |\n|---:|---:|\n| 2% | $446m |\n| 3% | $515m |\n| 4% | $607m |\n| 5% | $735m |\n\nThat is because growth sits in the bottom of the fraction. At 5% you divide by 5%, and at 2% you divide by 8%.\n\nA company can grow 15% for a few years. Put those years in the forecast, where you can see them. If it is still growing fast in the last year, add more years.',
    points: [
      { id: 'economy', text: 'It would outgrow the whole economy, which grows about 4% a year with inflation.', must: true },
      { id: 'range', text: 'Gives a sensible rate, such as 2% to 3%.', must: true },
      { id: 'size', text: 'Shows how much it raises the value.' },
      { id: 'forecast', text: 'Fast growth belongs in the forecast years.' },
    ],
    trap: 'Carrying on with the growth rate of the last forecast year. If the company grew 12% in year five, let it slow down inside the forecast first.',
    follow: [
      { ask: 'What does the formula do if growth equals the discount rate?', answer: 'It divides by zero. Above that it gives a negative value, which is nonsense. Cash that grows faster than you discount it adds up to an endless amount, and no company can do that.' },
      { ask: 'Could you use zero, or a negative number?', answer: 'Yes. A printed newspaper or a coal mine may shrink every year, and minus 3% would be fair. Even zero is a gloomy view, because prices go up over time. Flat cash flow means the business is slowly shrinking after inflation.' },
    ],
    options: [
      { text: 'The company would end up larger than the economy it sells to', correct: true, why: 'The US economy grows about 4% a year over the long run, with inflation in it.' },
      { text: 'The formula stops working for growth rates above 4%', why: 'It works for any rate below the discount rate. That is why it will not warn you.' },
      { text: 'The discount rate has to be at least three times the growth rate', why: 'There is no such rule. It only has to be higher than the growth rate.' },
      { text: 'Growth that high would use up all of the cash in the forecast years', why: 'Growth forever starts after the forecast, so the forecast years are not touched by it.' },
    ],
  },
  {
    id: 'dcf.tv-04', skills: ['dcf.tv'], level: 3, asks: 4,
    ask: '72% of your value is the terminal value. Doesn’t that make the whole DCF pointless?',
    short: 'No. It only means that most of the cash comes after year five, and that’s true of almost any company that lasts. Take cash flow growing 3% a year at a 10% discount rate. The years after the fifth are 72% of the value. If I forecast ten years instead, that drops to 52%, and the total doesn’t change at all. What it does tell me is where to spend my time: on the long-term growth rate and on what the last year looks like.',
    full: 'The share depends on where you stop the forecast. It says little about how good the forecast is. Take $35m of cash flow next year, growing 3% forever, at 10%:\n\n| You forecast | Forecast years | Terminal value | Total | Share |\n|---|---:|---:|---:|---:|\n| 5 years | $140m | $360m | $500m | 72% |\n| 10 years | $241m | $259m | $500m | 52% |\n\nSame company, same value. The line between the two parts moved.\n\nIt is also what you would expect. Someone who buys an apartment to rent out gets a few years of rent, and then still owns the apartment. Most of what they paid for is still there.\n\nSo spend your effort on whether the [[terminal value]] is believable. Divide it by the last year’s EBITDA and ask whether anyone would pay that. Ask whether growth of 3% fits a company like this one. Ask whether the last year looks normal.',
    points: [
      { id: 'normal', text: 'A large share is normal, because most of a company’s cash comes after the forecast.', must: true },
      { id: 'length', text: 'The share depends on how many years you forecast. The value does not.' },
      { id: 'effort', text: 'So the growth rate and the last year deserve the most checking.', must: true },
      { id: 'check', text: 'Offers a check, such as terminal value over EBITDA.' },
    ],
    trap: 'Cutting the growth rate until the share looks better. At 1% growth it falls to 65%, and the value falls from $500m to $389m. You changed the answer to improve a statistic.',
    follow: [
      { ask: 'When would the share worry you?', answer: 'With a five-year forecast, somewhere above 85%. Often the company is still growing fast in the last year, so the forecast is too short. Or the early years lose money, and then everything rests on a guess about the end.' },
      { ask: 'How would you check that the terminal value is sensible?', answer: 'I’d divide it by the last year’s EBITDA. If that gives 8 times and similar companies sell for 7 to 9, fine. If it gives 15, my growth rate is too high or my discount rate is too low.' },
    ],
  },
  {
    id: 'dcf.tv-05', skills: ['dcf.tv'], level: 3, asks: 3,
    ask: 'In the last year of your forecast, EBITDA is $100m and free cash flow is $50m. You put a 10x multiple on it, and the discount rate is 10%. What growth rate are you really assuming?',
    short: 'Almost 5% a year, forever. Ten times $100m is $1bn. A buyer who pays $1bn for $50m of cash flow earns about 5% in cash. They want 10%, so the other 5% or so has to come from growth. The exact answer is 4.8%. That’s faster than the whole economy grows, so 10x looks too high for this company. At 3% growth, the right multiple would be about 7.4x.',
    full: 'A buyer’s return comes from two places: the cash they collect and the growth of that cash. If they want 10% and collect about 5%, growth has to supply the rest. That gives you a good answer in your head.\n\nFor the exact number, take the growth formula and solve it for growth, using the value the multiple gave you:\n\n{{ g = (TV * r - FCF) / (TV + FCF) }}\n\nThat is (100 less 50) over (1,000 plus 50), or 4.8%. For this company, at a 10% discount rate:\n\n| Exit multiple | Growth it implies |\n|---:|---:|\n| 7x | 2.7% |\n| 8x | 3.5% |\n| 9x | 4.2% |\n| 10x | 4.8% |\n\nIt does not prove that 10x is wrong. It tells you what you would have to believe. Perhaps the company could turn more of its EBITDA into cash than this forecast shows. If not, bring the multiple down.',
    points: [
      { id: 'value', text: 'Works out the value first: $1bn.' },
      { id: 'growth', text: 'Gets close to 5%, or 4.8% exactly.', must: true },
      { id: 'too', text: 'Says that is too fast to go on forever, so the multiple is too high.', must: true },
      { id: 'fix', text: 'Says what would fix it: a lower multiple, or more cash from the same EBITDA.' },
    ],
    trap: 'Saying that a multiple assumes nothing about growth. Every multiple does. It just doesn’t show you the number.',
    follow: [
      { ask: 'And if it came out at 0.5%?', answer: 'Then the multiple may be too low, or the last year’s cash flow is too high, perhaps because capital spending was unusually small that year. I’d check the cash flow first.' },
      { ask: 'Does it change if you use mid-year discounting?', answer: 'A little. If cash arrives through the year, each year’s cash is worth about half a year more. The same 10x then needs a bit less growth, 4.5% here.' },
    ],
    options: [
      { text: 'Almost 5% a year', correct: true, why: 'The buyer collects about 5% in cash and wants 10%, so growth has to supply the rest.' },
      { text: 'About 3% a year', why: 'At 3% growth the company would be worth about 7.4 times EBITDA.' },
      { text: 'About 10% a year', why: 'If growth were as high as the discount rate, no finite price would be high enough.' },
      { text: 'None, since a multiple has no growth in it', why: 'Buyers pay a higher multiple when they expect more growth, so it is in there.' },
    ],
  },
  {
    id: 'dcf.tv-06', skills: ['dcf.tv', 'dcf.fcf'], level: 3, asks: 3,
    ask: 'What should the last year of a forecast look like before you put a terminal value on it?',
    short: 'Ordinary. Whatever is in that year gets repeated forever, so one odd number becomes a big mistake. Growth should have slowed to near its long-term rate, and margins should be ones the company can hold. Capital spending should be above depreciation if the company is growing. Say depreciation is $40m, and the model lets capital spending fall to $30m when $46m is needed. That’s $16m of cash that isn’t there. At 10% with 3% growth, it adds about $235m to the terminal value.',
    full: 'Go down the last column and ask of every line: could this go on forever?\n\n| Line | Should be | Often is |\n|---|---|---|\n| Growth | close to the long-term rate | 12%, then 3% the day after |\n| Margin | a level it has held before | its best ever |\n| Capital spending | above depreciation if it grows | far below it |\n| Working capital | still growing with sales | flat, or releasing cash |\n| Tax | the full rate | still low from old losses |\n\nThe [[capital expenditures|capital spending]] line does the most damage. [[Depreciation]] is based on what the machines cost years ago. New ones cost more, and a growing company needs more of them. A model that spends less than it depreciates, forever, is running a factory with no machines in it.\n\nIf the last year is not normal, add a separate [[normalized year|normal year]] after it and build the terminal value on that.',
    points: [
      { id: 'forever', text: 'The last year is repeated forever, so it has to be a normal one.', must: true },
      { id: 'growth', text: 'Growth has come down and margins can be held.' },
      { id: 'capex', text: 'Capital spending is above depreciation if the company is growing.', must: true },
      { id: 'one', text: 'Nothing in it is a one-time gain, such as a release of working capital.' },
    ],
    trap: 'Letting capital spending drift down because it makes the cash flow look good. The forecast years hardly change. The terminal value takes that gift and repeats it forever.',
    follow: [
      { ask: 'How far above depreciation should capital spending be?', answer: 'It depends on growth and on how long the assets last. If the company grows 3% a year and its machines last ten years, about 15% above keeps it going. With no growth and no inflation, the two would be equal.' },
      { ask: 'It’s a steel maker, and your last year is a boom. What do you do?', answer: 'I’d replace it with an average year. Steel prices rise and fall, so I’d look at the margin over a full cycle, good years and bad, and build the terminal value on that.' },
    ],
    options: [
      { text: 'Like a normal year: steady growth, and capital spending above depreciation', correct: true, why: 'The terminal value repeats this year forever, so nothing in it can be unusual.' },
      { text: 'Like the best year so far, since the company has reached its full size', why: 'Then you are assuming record margins every year from now on.' },
      { text: 'Like a year after the building is done, with capital spending near zero', why: 'Machines wear out. A company that spends nothing on them does not last.' },
      { text: 'It hardly matters, since year five is a small part of the total value', why: 'Year five by itself is small. The terminal value is built on it, and that is most of the total.' },
    ],
  },
  {
    id: 'dcf.tv-07', skills: ['dcf.tv', 'dcf.discount'], level: 2, asks: 3,
    ask: 'Your forecast ends in year five. The growth formula uses the cash flow of year six. Do you discount the answer by five years or by six?',
    short: 'Five. The formula gives you the value one year before the cash flow you put in. Put in year six, and you get the value at the end of year five. Say year five is $35m and it grows 3%, so year six is $36.05m. Divide by 10% less 3% and you get $515m. At 10%, five years takes that to $320m today. With six years I’d get $291m, which is 9% too low.',
    full: 'Test it with a bank account that pays 10%. Put in $515m at the end of year five and follow one year:\n\n| Year six | $ millions |\n|---|---:|\n| Start | 515.00 |\n| Interest at 10% | 51.50 |\n| Take out the cash flow | (36.05) |\n| End | 530.45 |\n\nThe balance has grown by exactly 3%. So next year it can pay out 3% more, and the year after that 3% more again, forever.\n\nThat shows what the $515m is: the amount you would need at the end of year five to pay for every cash flow from year six on. It is a year-five number, so it comes back five years.\n\nThe same thing happens in the simplest case. $10m a year forever at 10% is worth $100m today, one year before the first payment arrives.',
    points: [
      { id: 'five', text: 'Says five.', must: true },
      { id: 'before', text: 'The formula gives the value one year before the first cash flow in it.', must: true },
      { id: 'size', text: 'Knows the mistake: a year too many makes it 9% too low at a 10% rate.' },
    ],
    trap: 'Six, because the cash arrives in year six. The formula has already taken care of that year.',
    follow: [
      { ask: 'What about an exit multiple?', answer: 'Five as well. You’re assuming someone buys the company on the last day of year five, so that’s when the money arrives.' },
      { ask: 'What if you put year five’s cash flow into the formula by mistake?', answer: 'Then I’d divide $35m by 7% and get $500m. That’s the value at the end of year four. If I treat it as a year-five number, the terminal value is about 3% too low, because one year of growth is missing.' },
    ],
    options: [
      { text: 'Five years', correct: true, why: 'The formula gives the value one year before the cash flow that goes in.' },
      { text: 'Six years', why: 'The formula already covers the wait from year five to year six.' },
      { text: 'Five and a half years', why: 'Half years come up with mid-year discounting. Nothing here says that cash arrives mid-year.' },
      { text: 'None, because it’s already in today’s dollars', why: 'It is what the company would be worth in five years.' },
    ],
  },
  {
    id: 'dcf.tv-08', skills: ['dcf.tv'], level: 3, asks: 3,
    ask: 'You raise long-term growth from 2% to 3%. What else should change in the model?',
    short: 'Spending. To grow faster, a company has to open more stores or buy more machines, so less cash is left over. Say it earns $50m after tax and makes 12.5% on every new dollar it puts in. To grow 2% it puts $8m back into the business, which leaves $42m. To grow 3% it puts back $12m, which leaves $38m. At a 10% discount rate, the value goes from $525m to $543m. If I’d only changed the growth rate, it would have said $600m.',
    full: 'Growth comes from putting money back in:\n\n{{ Growth = "Share of profit put back" * "Return on new money" }}\n\nAt a 12.5% return, 3% growth takes 24% of profit, because 24% times 12.5% is 3%. So when you move one, the other has to move.\n\n| Growth | Put back | Cash left | Value |\n|---:|---:|---:|---:|\n| 2% | $8m | $42m | $525m |\n| 3% | $12m | $38m | $543m |\n\nThe value rises 3%. If you leave spending alone and only change growth, it rises 14%, and most of that is growth nobody paid for.\n\nThe gain depends on how much the company earns on the new money. Here it earns 12.5% and its investors want 10%, so growing adds a little. If it earned exactly 10%, the value would be $500m at either growth rate.',
    points: [
      { id: 'spend', text: 'More growth needs more capital spending and working capital, so less cash is left.', must: true },
      { id: 'size', text: 'The value rises by much less than the formula alone suggests.', must: true },
      { id: 'return', text: 'Growth only adds value if new money earns more than the discount rate.' },
    ],
    trap: 'Changing only the growth rate in the formula. In a sensitivity table that is what happens all along the growth side, so read those numbers with care.',
    follow: [
      { ask: 'What if new projects earn less than the discount rate?', answer: 'Then growth makes the company worth less. If this one earned 8% on new money, going from 2% growth to 3% would take it from $469m to $446m. It would do better to hand the cash to its shareholders.' },
      { ask: 'Where would you look for the mistake in a model?', answer: 'In capital spending and working capital in the last year. If someone raised growth and those lines didn’t move, the extra value came from nowhere.' },
    ],
  },
];
