/** What moves the answer, which way, and by how much. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'dcf.sens-01', skills: ['dcf.sens'], level: 2, asks: 5,
    ask: 'Four changes. Tell me which way a DCF value goes for each: a higher discount rate, more capital spending, customers paying faster, and a lower tax rate.',
    short: 'Down, down, up, up. Take a company worth $500m, with $35m of cash next year growing 3%, at 10%. A higher rate makes later cash worth less, so at 11% it’s $438m. More capital spending is cash going out, and $7m more every year, after the tax it saves, costs $100m of value. Customers paying faster brings cash in sooner, but only once, so the gain is small. A lower tax rate leaves more cash every year. It also raises WACC a touch, and the value still goes up.',
    full: 'You can work out any question like this by asking two things. Does cash go up or down? And does it happen once, or every year?\n\nFor the company worth $500m:\n\n| Change | How often | New value |\n|---|---|---:|\n| Discount rate from 10% to 11% | touches every year | $438m |\n| $7m more capital spending, after tax | every year | $400m |\n| $10m collected sooner | once | $509m |\n| Tax rate from 25% to 20% | every year | about $530m |\n\nThe second question matters more than people expect. $10m once is worth about $10m. $10m every year, growing with the company, is worth $143m.\n\nThe tax line has a small twist. When the tax rate falls, interest saves less tax, so the [[cost of debt]] after tax goes up and [[WACC]] rises a little. The extra cash is worth far more than that.',
    points: [
      { id: 'ways', text: 'Gets all four: down, down, up, up.', must: true },
      { id: 'why', text: 'Gives a reason in cash for each one.', must: true },
      { id: 'once', text: 'Says that faster collection helps once, and the others last.' },
      { id: 'tax', text: 'Knows that a lower tax rate also raises WACC slightly.' },
    ],
    trap: 'Giving directions with no sizes. The next question is always how much, and the answer turns on whether the change happens once or every year.',
    follow: [
      { ask: 'What if the company builds up inventory?', answer: 'Down. Cash is now sitting on the shelves. If it happens once, value falls by about that amount. If inventory has to grow every year with sales, it’s a cost every year.' },
      { ask: 'What if it sells $100m of new shares and keeps the cash?', answer: 'The business is worth the same, so enterprise value doesn’t change. Equity value goes up by the $100m of cash, and there are more shares. If they were sold at a fair price, the value of each share stays where it was.' },
    ],
    options: [
      { text: 'Down, down, up, up', correct: true, why: 'Later cash is worth less, more goes out, some comes in sooner, and less goes to tax.' },
      { text: 'Down, up, up, up', why: 'Capital spending is cash going out. It may pay off later, but by itself it lowers the value.' },
      { text: 'Down, down, down, up', why: 'If customers pay faster, the company gets its cash sooner, which helps.' },
      { text: 'Down, down, up, down', why: 'A lower tax rate raises WACC slightly, but the extra cash every year is worth much more.' },
    ],
  },
  {
    id: 'dcf.sens-02', skills: ['dcf.sens'], level: 3, asks: 4,
    ask: 'Would you rather have 10% more growth or 1% less WACC?',
    short: 'I’d ask what 10% more growth means. If the company grows 15% a year for five years instead of 5%, I’d take the growth. If it means going from 5% to 5.5%, I’d take the WACC. Say the company is worth $320m. The big version of growth adds about 50%, and a point off WACC adds 17%. The small version adds 2%. If you mean sales that are 10% higher, that adds about 10%, so WACC wins there too.',
    full: 'The question is loose on purpose. Say which version you are answering, then answer it.\n\nTake a company with $20m of free cash flow this year, growing 5% for five years and 3% after that, at a 10% WACC.\n\n| Change | Value | Gain |\n|---|---:|---:|\n| None | $320m | |\n| Growth of 15% for five years | $482m | 50% |\n| WACC of 9% | $374m | 17% |\n| Sales 10% higher, same margins | $352m | 10% |\n| Growth of 5.5% for five years | $327m | 2% |\n\n[[WACC]] is strong because it touches every year, and above all the [[terminal value]]. Growth for five years only makes the starting point of the terminal value bigger.\n\nThe growth lines also flatter growth. A company that grows 15% has to buy equipment and stock to do it, so real cash flow would lag behind. The lower WACC costs nothing.',
    points: [
      { id: 'ask', text: 'Asks what 10% more growth means before choosing.', must: true },
      { id: 'big', text: 'Ten more points of growth a year beats one point of WACC.', must: true },
      { id: 'small', text: 'A tenth more growth, or 10% more sales, does not.' },
      { id: 'why', text: 'WACC touches every year, including everything after the forecast.' },
    ],
    trap: 'Answering in one word. The interviewer left the question open to see whether you notice, and either word can be right.',
    follow: [
      { ask: 'Make it fair: one point more growth for five years, or one point less WACC?', answer: 'WACC, clearly. One more point of growth makes year five’s cash flow about 5% bigger, and the company worth 4% more. The point of WACC adds 17%.' },
      { ask: 'And one more point of growth in the terminal value?', answer: 'Then it’s closer: 13% against 17%. The terminal value divides by the gap between WACC and growth, and a point on either side closes that gap by the same amount. WACC still wins, because it also helps the forecast years. If growth is a point higher in the forecast years as well, it’s about even: 18% against 17%.' },
    ],
    options: [
      { text: 'It depends. Ten more points, or a tenth more?', correct: true, why: 'Going from 5% to 15% beats a point of WACC. Going from 5% to 5.5% does not come close.' },
      { text: 'The growth, because 10% is ten times as much as 1%', why: 'The two percentages measure different things, so you cannot compare them like that.' },
      { text: 'The WACC, because a lower discount rate always wins', why: 'Often, but five years of growth at 15% instead of 5% adds about three times as much.' },
      { text: 'Neither, because the two changes cancel each other out', why: 'Both raise the value. The question is which one raises it more.' },
    ],
  },
  {
    id: 'dcf.sens-03', skills: ['dcf.sens', 'dcf.tv'], level: 2, asks: 4,
    ask: 'You can show the client one sensitivity table with your DCF. What goes on it?',
    short: 'WACC down the side and the long-term growth rate across the top. Those two move the answer most, and nobody can know them exactly. I’d go half a point at a time around my best guess. If the company is worth $500m at 10% and 3%, then at 9.5% it’s $538m and at 10.5% it’s $467m. Then I look for what stays true everywhere. If the price on offer is below every number in the table, the client has their answer.',
    full: 'A DCF gives one number, and that number looks far more certain than it is. The table shows how much of it depends on two guesses.\n\nFor $35m of cash flow next year:\n\n| WACC | 2.5% growth | 3.0% growth | 3.5% growth |\n|---:|---:|---:|---:|\n| 9.5% | $500m | $538m | $583m |\n| 10.0% | $467m | $500m | $538m |\n| 10.5% | $438m | $467m | $500m |\n\nTwo half-point moves take the value from $438m to $583m. That is why bankers give a range and not a point.\n\nIf you used a multiple for the [[terminal value]], put the multiple across the top in place of growth.\n\nAlso check the table itself. The middle cell has to equal the value on your main page. If it does not, the [[sensitivity table]] is reading an old number or the wrong cell.',
    points: [
      { id: 'axes', text: 'WACC against long-term growth, or against the exit multiple.', must: true },
      { id: 'why', text: 'Because they move the value most and are the least certain.', must: true },
      { id: 'steps', text: 'Small steps, such as half a point, around the best guess.' },
      { id: 'read', text: 'Says what the client should take from it.' },
    ],
    trap: 'Making the steps too wide. From 8% to 12% the value runs from $700m down to $389m, and a client learns nothing from that.',
    follow: [
      { ask: 'And if you could show a second one?', answer: 'Sales growth against profit margin for the forecast years. The first table tests the discounting. The second tests the business, and the client knows more about that than I do.' },
      { ask: 'Half a point less WACC adds $38m. Half a point more takes off $33m. Why aren’t they the same?', answer: 'Because you divide by the gap between WACC and growth. Going from 7 points to 6.5 changes the answer more than going from 7 to 7.5.' },
    ],
  },
  {
    id: 'dcf.sens-04', skills: ['dcf.sens', 'dcf.fcf'], level: 2, asks: 4,
    ask: 'Depreciation goes up by $10m a year. What happens to the value in your DCF?',
    short: 'It goes up a little, as long as the extra depreciation counts for tax. Depreciation isn’t cash, but it lowers taxable profit. EBIT falls by $10m, so at a 25% rate tax falls by $2.5m. Then I add the $10m back, and free cash flow is $2.5m higher. Five years of that is worth about $9.5m at 10%. If the company only changed its own books and the tax bill is the same, the value doesn’t move.',
    full: 'In $ millions, for one year:\n\n| | Before | After |\n|---|---:|---:|\n| EBITDA | 100.0 | 100.0 |\n| Depreciation | (20.0) | (30.0) |\n| EBIT | 80.0 | 70.0 |\n| Tax at 25% | (20.0) | (17.5) |\n| Add back depreciation | 20.0 | 30.0 |\n| Capital spending | (20.0) | (20.0) |\n| Free cash flow | 60.0 | 62.5 |\n\nEverything about the [[depreciation]] itself cancels: it comes off, and it goes back on. Only the tax is left.\n\nTwo things to add if they give you time:\n\n- **It is mostly timing.** A machine can be written off only once. More depreciation now usually means less in later years, so the gain is from paying tax later.\n- **Ask why it went up.** If the company bought more machines, the cash it paid for them matters far more than the tax it saves.',
    points: [
      { id: 'up', text: 'Up, slightly.', must: true },
      { id: 'tax', text: 'Because taxable profit falls and the company pays $2.5m less tax.', must: true },
      { id: 'noncash', text: 'The depreciation itself is not cash and is added back.' },
      { id: 'books', text: 'If tax does not change, neither does the value.' },
    ],
    trap: 'Saying the value falls because profit falls. A DCF counts cash, and the only cash that changed is tax.',
    follow: [
      { ask: 'Earnings per share go down, though. Should the share price fall?', answer: 'On cash, no, because there’s slightly more of it. But some investors look at price to earnings and stop there. A good company explains why earnings fell, so nobody mistakes it for bad business.' },
      { ask: 'Why would a company want to depreciate faster for tax?', answer: 'To pay less tax now and more later. The total is the same over the life of the machine, and in the meantime the company has the use of the money. US law now lets companies deduct the full cost of most equipment right away.' },
    ],
    options: [
      { text: 'It goes up a little, because the company pays less tax', correct: true, why: 'Tax falls by $2.5m a year, and nothing else about cash changes.' },
      { text: 'It goes down, because EBIT and net income are both lower', why: 'Profit is lower, but the depreciation that lowered it is not cash.' },
      { text: 'It stays the same, because depreciation is never cash', why: 'The depreciation is not cash. The tax it saves is.' },
      { text: 'It goes up by the full $10m a year, once it’s added back', why: 'The add-back only cancels what was taken off EBIT. What is left is the tax, $2.5m.' },
    ],
  },
  {
    id: 'dcf.sens-05', skills: ['dcf.sens', 'dcf.discount'], level: 2, asks: 3,
    ask: 'A company finds a way to run with $50m less inventory. What is that worth in your DCF?',
    short: 'Close to $50m, because it happens once. The company sells off the extra stock and doesn’t replace it. If the cash comes in next year, it’s worth $45m at 10%. The mistake would be to treat it like a yearly saving. $50m every year forever would be worth $500m, eleven times as much. So with any change I ask first: is this once, or every year?',
    full: 'Sell the spare bike in your garage, and you have $300. You do not get $300 every year after that.\n\n| What happens | Worth today, at 10% |\n|---|---:|\n| $50m less inventory, next year | $45m |\n| $5m less rent every year | $50m |\n| $50m less rent every year | $500m |\n\nLook at the first two lines. A yearly saving of only $5m is worth as much as freeing up $50m of inventory. That is why buyers care so much about costs that come back every year.\n\nThere can be a yearly part here as well. If the company now needs less inventory for every dollar of sales, it also has to add less as it grows. That is real, and much smaller than the $50m.\n\nIn the model it goes in the change in [[net working capital]], in one year only.',
    points: [
      { id: 'once', text: 'Says it happens once, so it is worth close to $50m.', must: true },
      { id: 'compare', text: 'Contrasts it with a saving that comes back every year.', must: true },
      { id: 'growth', text: 'Notes a small yearly gain if the company needs less stock as it grows.' },
    ],
    trap: 'Letting it land in the last year of the forecast. The growth formula then repeats it forever. At 10% with 3% growth, that adds over $450m of value that doesn’t exist.',
    follow: [
      { ask: 'Customers start paying ten days sooner, and sales are $365m a year. What’s that worth?', answer: '$1m of sales a day, so ten days is $10m of cash, once.' },
      { ask: 'Now it spends $50m once on a restructuring. Is that just the same with a minus sign?', answer: 'Nearly, but tax makes a difference. If the cost is deductible, the company saves $12.5m of tax at 25%, so it really costs $37.5m.' },
    ],
    options: [
      { text: 'Close to $50m, because the cash comes in once', correct: true, why: 'Next year’s $50m is worth about $45m today at 10%.' },
      { text: 'About $500m, because it goes on forever', why: 'That is what a saving of $50m every year would be worth.' },
      { text: 'Nothing, because inventory isn’t an expense', why: 'The company paid cash for that stock, and now it gets the cash back.' },
      { text: 'About $37.5m, because it gets taxed at 25%', why: 'Tax is on profit. Selling down stock at what it cost makes no profit to tax.' },
    ],
  },
  {
    id: 'dcf.sens-06', skills: ['dcf.sens'], level: 3, asks: 3,
    ask: 'Your DCF says $30 a share. The stock trades at $15. What do you do?',
    short: 'I start by assuming the mistake is mine. I check net debt and the share count, then WACC, the growth rate and the last forecast year. Then I ask what the market must believe. Say the company has 10m shares and $200m of net debt. At $15, the market values the business at $350m. With my cash flows and discount rate, that means no growth at all, ever. So the real question is why investors expect none. Either they know something, or I have a case to make.',
    full: 'Suppose you have $35m of cash flow next year, 3% growth and a 10% discount rate. That is $500m. Less $200m of [[net debt]], it is $300m, or $30 for each of 10m shares.\n\n**First, the plain mistakes.** They are common and large. If you had forgotten the debt, you would have said $50.\n\n**Then turn the DCF around.** Put in the market’s price and solve for the assumption:\n\n- $15 a share is $150m of equity. Add the debt, and the business is priced at $350m.\n- $35m divided by $350m is 10%. That is the whole discount rate, so there is no room left for growth.\n\nNow you have something to look into. A patent may run out in three years. The biggest customer may be leaving. Or people may have given up on the company too early.\n\n> say: The market is pricing in zero growth. I have 3%, and this is why.',
    points: [
      { id: 'self', text: 'Checks their own work first: debt, share count, WACC, growth, last year.', must: true },
      { id: 'reverse', text: 'Works out what the $15 price assumes.', must: true },
      { id: 'why', text: 'Looks for what investors know that the model does not.' },
    ],
    trap: 'Saying the stock is undervalued and stopping there. Many people with money at stake settled on $15. You need to say what they have wrong.',
    follow: [
      { ask: 'You’ve checked everything and still get $30. Would you buy it?', answer: 'I’d want to know what would change people’s minds, such as a new product or a possible buyer. A cheap stock can stay cheap for years. And I’d buy an amount I could afford to be wrong about.' },
      { ask: 'What if your DCF had said $15.10?', answer: 'I’d be just as careful. It’s easy to adjust a DCF until it agrees with the share price. I’d ask myself whether I chose the inputs before or after I looked at the price.' },
    ],
  },
  {
    id: 'dcf.sens-07', skills: ['dcf.sens', 'dcf.wacc'], level: 3, asks: 3,
    ask: 'The government cuts the corporate tax rate from 25% to 20%. What happens to your DCF?',
    short: 'The value goes up, a little less than you’d first think. Say a company has $100m of EBIT, and depreciation and capital spending are equal. It used to keep $75m after tax and now keeps $80m, almost 7% more every year. But interest saves less tax now, so WACC goes from 10% to 10.08%. With 3% growth, the value goes from $1.07bn to $1.13bn. That’s 5.5% more.',
    full: 'The tax rate is in a DCF twice, and the two places pull in opposite directions.\n\n| | Tax at 25% | Tax at 20% |\n|---|---:|---:|\n| EBIT after tax | $75m | $80m |\n| Debt at 8%, after tax | 6.0% | 6.4% |\n| WACC, 20% debt, equity at 11% | 10.00% | 10.08% |\n| Value at 3% growth | $1.07bn | $1.13bn |\n\nThe first row wins easily. Relevering beta at the new tax rate raises WACC by a little more, and it does not change the conclusion.\n\nSome things you only see if you look for them:\n\n- **Past losses are worth less.** Each $100m of losses used to save $25m of tax and now saves $20m.\n- **Competition takes some of it back.** If every company in the industry pays less tax, some of them will cut prices.',
    points: [
      { id: 'up', text: 'Up, because more of each year’s profit is left.', must: true },
      { id: 'wacc', text: 'WACC rises slightly, because interest saves less tax.', must: true },
      { id: 'losses', text: 'Past losses lose some of their value.' },
      { id: 'prices', text: 'Competitors may pass part of the gain on in lower prices.' },
    ],
    trap: 'Changing the tax rate in the cash flows and forgetting it in WACC. Here that would show a 6.7% gain instead of 5.5%.',
    follow: [
      { ask: 'Which companies gain the most?', answer: 'The ones that pay the full rate now and earn their money in this country. A company that earns most of its profit abroad gains little. So does one that pays no tax yet because of old losses.' },
      { ask: 'Does it make debt more attractive or less?', answer: 'Less. A dollar of interest now saves 20 cents of tax and not 25, so one of the reasons to borrow is weaker.' },
    ],
  },
  {
    id: 'dcf.sens-08', skills: ['dcf.sens', 'dcf.discount'], level: 2, asks: 3,
    ask: 'Interest rates go up by a point. Whose value falls more: a grocery chain that makes steady money today, or a young company whose profits are ten years away?',
    short: 'The young company. The longer you wait for cash, the more a higher rate takes off it. If the discount rate goes from 10% to 11%, cash that arrives in two years loses about 2% of its value. Cash that arrives in twelve years loses about 10%. The grocery chain brings in a lot of its cash soon, and the young company brings in none of it soon. It’s the same reason a thirty-year bond falls more than a two-year bond when rates go up.',
    full: 'Compare two companies that are both worth $100m at a 10% discount rate.\n\n- **Steady** pays $10m a year, starting next year, forever.\n- **Later** pays nothing for ten years. After that it pays $25.9m a year, forever.\n\n| Discount rate | Steady | Later |\n|---:|---:|---:|\n| 10% | $100m | $100m |\n| 11% | $91m | $83m |\n\nThe same extra point costs Later almost twice as much. Every dollar it will ever pay is at least eleven years away, so the higher rate has eleven or more years to work on it.\n\nThis is why shares of companies with no profits yet can fall hard when rates rise, even though nothing about the companies has changed.\n\nBe careful with one thing. Rates seldom move alone. If they go up because the economy is strong, a growing company may also sell more.',
    points: [
      { id: 'young', text: 'The young company falls more.', must: true },
      { id: 'why', text: 'Because its cash is further away, and each year of waiting adds to the effect.', must: true },
      { id: 'bond', text: 'Compares it with long and short bonds, or uses the word duration.' },
    ],
    trap: 'Saying both fall by the same amount because the rate went up by the same point. The point is applied once for every year you wait.',
    follow: [
      { ask: 'Could the grocery chain still be hurt?', answer: 'Yes, through its debt. If it has a lot of loans with floating rates, its interest bill goes up right away. The young company may have no debt at all.' },
      { ask: 'What’s the word for this with bonds?', answer: 'Duration. It tells you how much the price falls when rates go up a point. A bond with a duration of 8 loses about 8%.' },
    ],
    options: [
      { text: 'The young company, because its cash is further away', correct: true, why: 'Each extra year of waiting gives the higher rate one more year to work.' },
      { text: 'The grocery chain, because its profit margin is thin', why: 'A thin margin matters for other reasons. What counts here is when the cash arrives.' },
      { text: 'Both the same, because the rate rose by one point for both', why: 'The point is applied once for every year you wait, and one waits much longer.' },
      { text: 'Neither, because interest rates only matter to lenders', why: 'Discount rates start from interest rates, so every valuation moves.' },
    ],
  },
];
