/** Which value goes with which line of the income statement, and what goes wrong when they are mixed. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'ev.pairs-01', skills: ['ev.pairs'], level: 2, asks: 5,
    ask: 'Why does enterprise value go with EBITDA, and equity value with net income?',
    short: 'It comes down to who the money belongs to. EBITDA is counted before interest, so it still has to pay the lenders as well as the shareholders. Enterprise value is what all of them own together, so the two match. Net income is what’s left after the lenders have been paid. It belongs to the shareholders alone, so it goes with equity value. If you mix them, the multiple changes with the amount of debt, even when the business is exactly the same.',
    full: 'Two neighbors rent out identical apartments for $2,000 a month. One owns hers outright. The other pays $1,500 of it to the bank. The $2,000 tells you about the apartments. What each of them keeps tells you about the owners.\n\nCompanies work the same way. These two run the same business.\n\n| | No debt | $600m of debt |\n|---|---|---|\n| [[EBITDA]] | $100m | $100m |\n| Enterprise value | $800m | $800m |\n| Equity value | $800m | $200m |\n| EV / EBITDA | 8.0x | 8.0x |\n| Equity value / EBITDA | 8.0x | 2.0x |\n\nOn the last line, the second company seems to cost a quarter as much. It is the same business. Its shareholders own less of it, because $600m is owed to lenders, while the $100m still belongs to everybody.\n\n> rule: Ask whether interest has been paid yet. Before interest, use [[enterprise value]]. After interest, use [[equity value]].',
    points: [
      { id: 'before', text: 'EBITDA is before interest, so it belongs to lenders and shareholders together, as enterprise value does.', must: true },
      { id: 'after', text: 'Net income is after interest, so it belongs to shareholders alone, as equity value does.', must: true },
      { id: 'mix', text: 'Says what goes wrong if you mix them: the multiple moves with the debt.' },
    ],
    trap: 'Saying that EBITDA goes with enterprise value because it is closer to cash. The test is whether the lenders have been paid yet.',
    follow: [
      { ask: 'Which one does revenue go with? And pre-tax income?', answer: 'Revenue comes in before anybody is paid, so it goes with enterprise value, as EBIT does. Pre-tax income has already paid the interest, so it goes with equity value.' },
      { ask: 'What if none of the companies you’re comparing has any debt or cash?', answer: 'Then equity value and enterprise value are the same number, and either one works. Real companies nearly always have some of one or the other, so I’d match them every time.' },
    ],
    options: [
      { text: 'EBITDA is before interest, so lenders have a claim on it as well', correct: true, why: 'Enterprise value counts both groups too. Net income is after interest, so it is the shareholders’ alone.' },
      { text: 'EBITDA is closer to cash, and enterprise value has the cash in it', why: 'Enterprise value has the cash taken off, and being close to cash is not the test. Interest is.' },
      { text: 'EBITDA is before tax, and enterprise value is a figure before tax', why: 'Tax is not the test. EBIT after tax still goes with enterprise value, because no interest has come out.' },
      { text: 'Net income is on the income statement, and EBITDA usually is not', why: 'True of the statement, and no help here. What matters is who the money belongs to.' },
    ],
  },
  {
    id: 'ev.pairs-02', skills: ['ev.pairs', 'ev.moves'], level: 3, asks: 4,
    ask: 'Two companies are identical, except that one has debt and the other has none. Which one has the higher P/E?',
    short: 'Usually the one with no debt. Say each business is worth $1bn and earns $100m before interest and tax. With no debt and 25% tax, net income is $75m, so the P/E is 13.3 times. Now give the other one $400m of debt at 6%. Net income is $57m and the shares are worth $600m, which is 10.5 times. It turns around when P/Es are high. This debt costs 4.5% after tax, so that happens above about 22 times earnings.',
    full: 'Look at what the debt takes away.\n\n| | No debt | $400m of debt |\n|---|---|---|\n| EBIT | $100m | $100m |\n| Interest at 6% | $0m | ($24m) |\n| Tax at 25% | ($25m) | ($19m) |\n| Net income | $75m | $57m |\n| Equity value | $1,000m | $600m |\n| P/E | 13.3x | 10.5x |\n\nThe debt takes $400m off the value of the shares and $18m a year off [[net income]]. $400m for $18m a year is 22.2 times.\n\nIt works like an average grade. Drop a grade that is above your average, and the average of the rest goes down. Here you take a slice at 22.2 times out of a company at 13.3 times, so what is left has to be lower.\n\n> note: Some people also count the tax saved on the interest as extra value for the shareholders. That lifts the second [[P/E]] to about 12.3 times, and it is still the lower of the two.',
    points: [
      { id: 'which', text: 'Says the one with no debt usually has the higher P/E.', must: true },
      { id: 'both', text: 'Says debt lowers both net income and equity value, and equity value by more.', must: true },
      { id: 'numbers', text: 'Shows it with numbers, such as 13.3 times against 10.5 times.' },
      { id: 'flip', text: 'Says it turns around when the P/E is high compared with the cost of the debt.' },
    ],
    trap: 'Saying the one with debt has the higher P/E because its earnings are lower. Its equity value is lower too, and by a bigger share.',
    follow: [
      { ask: 'Show me a case where it’s the other way round.', answer: 'Say the business is valued at 30 times earnings, so $2,250m with no debt. Take off $400m of debt and divide by $57m, and the shares are at 32.5 times. This time the slice you took out, at 22.2 times, was below the 30, so what’s left is higher.' },
      { ask: 'Say the one with debt trades at 10.5 times earnings and the other at 13.3. Is the first one the better buy?', answer: 'No. Its shares are cheaper for each dollar they earn because they carry more risk. If EBIT falls by half, the company with no debt loses half its net income. The other loses about two thirds, because its interest stays the same.' },
      { ask: 'What about their EV/EBITDA?', answer: 'The same for both. EBITDA is counted before interest, and enterprise value counts the lenders as well as the shareholders.' },
    ],
    options: [
      { text: 'The one with no debt, unless P/Es are high', correct: true, why: 'Debt takes out a slice priced at about 22 times earnings. If the whole company is priced below that, what is left is lower still.' },
      { text: 'The one with debt, because it has lower net income', why: 'It does, and its equity value is lower by even more. $600m over $57m is less than $1bn over $75m.' },
      { text: 'The one with debt, because its shares are riskier', why: 'Riskier shares are worth less for each dollar they earn, and that pulls a P/E down.' },
      { text: 'Neither, because the two businesses are the same', why: 'That is right for EV/EBITDA. P/E is counted after interest, so debt moves it.' },
    ],
  },
  {
    id: 'ev.pairs-03', skills: ['ev.pairs', 'acct.da'], level: 2, asks: 4,
    ask: 'When would you use EV/EBIT instead of EV/EBITDA?',
    short: 'When the companies I’m comparing wear out equipment at very different rates. EBITDA leaves depreciation out, so a trucking company that keeps replacing its fleet can look as cheap as a freight broker that owns a few desks. Say both trade at 8 times EBITDA of $100m. If the broker has $5m of depreciation, it’s at 8.4 times EBIT. If the trucker has $60m, it’s at 20 times. EBIT counts the wear as a real cost, which it is.',
    full: 'Two friends each earn $1,000 a month. One tutors online. The other delivers food, and needs a new car every four years. Before the cost of the car they look equal, and they are not.\n\n[[EBITDA]] is the figure before the car. [[EBIT]] is the figure after it.\n\n| | Freight broker | Trucking company |\n|---|---|---|\n| EBITDA | $100m | $100m |\n| Depreciation | ($5m) | ($60m) |\n| EBIT | $95m | $40m |\n| Enterprise value | $800m | $800m |\n| EV / EBITDA | 8.0x | 8.0x |\n| EV / EBIT | 8.4x | 20.0x |\n\nOn EBITDA, the price is the same. On EBIT, a dollar of the trucker’s profit costs more than twice as much.\n\nEBITDA still has a use. Two companies can own the same trucks and choose to write them off over seven years or over ten. EBIT makes them look different when they are not. So when a group owns similar equipment, EV/EBITDA is fine, and it is the one most people quote.',
    points: [
      { id: 'when', text: 'Use it when the companies use up very different amounts of equipment, so depreciation differs a lot.', must: true },
      { id: 'cost', text: 'Says why: depreciation stands for a real cost, replacing what wears out.', must: true },
      { id: 'example', text: 'Gives two companies, or numbers, where the two multiples disagree.' },
      { id: 'other', text: 'Says when EBITDA is better: similar equipment, and different choices about how fast to write it off.' },
    ],
    trap: 'Saying EBITDA is always better because depreciation uses no cash. The next truck does.',
    follow: [
      { ask: 'Is depreciation a good measure of what they really have to spend?', answer: 'Only roughly. It spreads out what the old trucks cost, and new ones may cost more. A company that’s growing also buys more than it wears out. So I’d look at EBITDA less capital spending as well.' },
      { ask: 'What if one of them has bought a lot of other companies?', answer: 'Then its EBIT is lower because it’s writing off things like customer lists that came with the deals. Nobody has to buy those lists again. I’d add that amortization back, which gives a figure called EBITA.' },
    ],
    options: [
      { text: 'When one uses up far more equipment than the other', correct: true, why: 'EBIT counts depreciation, which stands in for the cost of replacing it. EBITDA leaves it out.' },
      { text: 'When they have very different amounts of debt', why: 'Both multiples are counted before interest, so debt does not help you choose between them.' },
      { text: 'When they pay very different rates of tax', why: 'EBIT and EBITDA are both before tax, so neither one helps with that.' },
      { text: 'When they have no net income to put in a P/E', why: 'That is a reason to leave P/E. EBIT and EBITDA can both work without net income.' },
    ],
  },
  {
    id: 'ev.pairs-04', skills: ['ev.pairs'], level: 2, asks: 4,
    ask: 'The news always quotes P/E. Why do bankers lean on EV/EBITDA?',
    short: 'Because bankers usually deal with whole companies. A buyer pays off the old debt and brings its own money, so how the last owner paid for things shouldn’t change the price. EBITDA is counted before interest, tax and depreciation, so it compares the businesses themselves. P/E comes after all three. The same business can show 15 times earnings or 20, just because one version writes its machines off faster. P/E does make sense for somebody buying a few shares, who takes the debt along with everything else.',
    full: 'Here is one business, reported three ways. In all three it is worth $900m before any debt. The third version owes $250m at 8%.\n\n| | Plain | Faster depreciation | With debt |\n|---|---|---|---|\n| EBITDA | $100m | $100m | $100m |\n| Depreciation | ($20m) | ($40m) | ($20m) |\n| Interest | $0m | $0m | ($20m) |\n| Tax at 25% | ($20m) | ($15m) | ($15m) |\n| Net income | $60m | $45m | $45m |\n| Equity value | $900m | $900m | $650m |\n| EV / EBITDA | 9.0x | 9.0x | 9.0x |\n| P/E | 15.0x | 20.0x | 14.4x |\n\nThe machines, the customers and the work are the same in every column. [[EV/EBITDA]] says so. [[P/E]] gives three answers, and part of what it measures is a choice made by the finance department.\n\nThat matters most in a sale. The buyer will choose its own debt, so it wants a price for the business before anybody’s debt.',
    points: [
      { id: 'whole', text: 'Bankers price whole companies, and a buyer brings its own funding.', must: true },
      { id: 'before', text: 'EBITDA is before interest, tax and depreciation, so debt and accounting choices do not blur the comparison.', must: true },
      { id: 'swing', text: 'Shows that P/E can move while the business stays the same.' },
      { id: 'pe', text: 'Says when P/E fits: somebody buying shares, or a bank or insurer.' },
    ],
    trap: 'Saying EV/EBITDA is simply better. It leaves out the cost of replacing equipment, and it means nothing for a bank.',
    follow: [
      { ask: 'What’s the case against EBITDA?', answer: 'It leaves out bills that really have to be paid. Machines wear out and tax is due. If a company spends $70m of its $100m of EBITDA on new equipment every year, a low multiple of EBITDA doesn’t make it cheap.' },
      { ask: 'When would you start with P/E?', answer: 'For banks and insurers, where interest is the business itself, so a figure before interest means nothing. Also when I’m talking to people who buy shares, because earnings per share is what they follow.' },
    ],
  },
  {
    id: 'ev.pairs-05', skills: ['ev.pairs', 'val.multiples'], level: 2, asks: 3,
    ask: 'When does EV/revenue make sense, and what does it hide?',
    short: 'It makes sense when there’s no profit to use yet, like a young software company that’s spending everything on growth. It hides how much of each dollar of sales the company keeps. Take two companies at 2 times revenue. If one keeps 40 cents of each dollar as EBITDA, it’s at 5 times EBITDA. If the other keeps 10 cents, it’s at 20 times. So I’d only use it across companies that should end up with similar margins.',
    full: 'Two shops each sell $200,000 of goods a year, and each is for sale at $400,000. One is a bakery that keeps $80,000 of it. The other sells phones and keeps $20,000. The price is 2 times sales for both. The bakery earns that price back in five years and the phone shop in twenty.\n\nThe link between the two multiples is the margin:\n\n{{ EV//revenue = EV//EBITDA * EBITDA margin }}\n\nFor a company with no profit yet, you have to ask what the [[EBITDA margin]] will be one day. Say a software company is at 5 times revenue and could keep 30% once it stops spending so hard. On today’s sales, that is 16.7 times the [[EBITDA]] it could make.\n\nNow let it grow 30% a year for three years. Sales are 2.2 times as large, and today’s price is about 7.6 times what it could make by then. Somebody paying 5 times revenue is betting on both the growth and the margin.',
    points: [
      { id: 'when', text: 'Use it when there is no meaningful profit yet.', must: true },
      { id: 'margin', text: 'Says it hides the margin: how much of each dollar of sales is kept.', must: true },
      { id: 'example', text: 'Shows two companies at the same revenue multiple and very different EBITDA multiples.' },
      { id: 'peers', text: 'Says to compare only companies that should end up with similar margins.' },
    ],
    trap: 'Putting a software company’s revenue multiple on a distributor. The distributor may keep only 5 cents of each dollar it sells.',
    follow: [
      { ask: 'Why enterprise value over revenue, and why not market cap?', answer: 'Revenue comes in before the lenders are paid, so it goes with enterprise value. Some people do quote price to sales. It makes a company with a lot of debt look cheap.' },
      { ask: 'A marketplace tells you it handles $100m of sales and takes a 10% fee. What do you use for revenue?', answer: 'Usually $10m, the fee, because the other $90m goes to the sellers. A shop that buys the goods and sells them on would record the full $100m. So I’d check that every company in the group counts its revenue the same way.' },
    ],
  },
  {
    id: 'ev.pairs-06', skills: ['ev.pairs', 'dcf.fcf'], level: 2, asks: 3,
    ask: 'Does free cash flow go with enterprise value or equity value?',
    short: 'It depends which free cash flow you mean. If it’s counted before interest, it belongs to lenders and shareholders together, so it goes with enterprise value. That one is called unlevered. If interest has already been paid, the rest belongs to the shareholders, so it goes with equity value. Say a company makes $60m before interest and $45m after it. I’d put the $60m against its $900m of enterprise value, and the $45m against its $650m of equity.',
    full: 'Both start in the same place. They part at the interest.\n\n| | |\n|---|---|\n| EBIT | $90m |\n| Less tax at 25% | ($22.5m) |\n| Plus depreciation | $30m |\n| Less capital spending | ($30m) |\n| Less increase in working capital | ($7.5m) |\n| **Unlevered free cash flow** | **$60m** |\n| Less interest, after the tax it saves | ($15m) |\n| **Levered free cash flow** | **$45m** |\n\nThis company owes $250m at 8%, so it pays $20m of interest and saves $5m of tax on it.\n\n[[Unlevered free cash flow]] is the same whoever lent the money and however much. That is why a buyer looks at it, and why a DCF of it gives [[enterprise value]].\n\nWhat is left for the shareholders is [[levered free cash flow]]. Some people also take off the debt that has to be repaid that year, so ask which version you are looking at.',
    points: [
      { id: 'depends', text: 'Says it depends on whether interest has come out.', must: true },
      { id: 'pairs', text: 'Unlevered goes with enterprise value; levered goes with equity value.', must: true },
      { id: 'numbers', text: 'Gives an example, or says the gap between the two is the interest after tax.' },
    ],
    trap: 'Matching levered free cash flow with enterprise value. The cash flow has already paid the lenders, and the value still counts them.',
    follow: [
      { ask: 'When a company reports its free cash flow, which one is it?', answer: 'Normally the one after interest. Most companies take cash from operations and subtract capital spending, and under US GAAP the interest they pay has already come out of cash from operations. So compare it with equity value.' },
      { ask: 'What’s a free cash flow yield?', answer: 'The multiple turned upside down: free cash flow divided by value. Here $45m on $650m is 6.9%. People like it because it can sit next to the yield on a bond.' },
    ],
    options: [
      { text: 'Enterprise value before interest, equity value after it', correct: true, why: 'Before interest it belongs to lenders and shareholders. After interest it is the shareholders’ alone.' },
      { text: 'Enterprise value, because it is cash from the whole business', why: 'Only until the lenders are paid. After interest, what is left is the shareholders’.' },
      { text: 'Equity value, because the shareholders own the cash flow', why: 'They own what is left after interest. Before it, part of the cash flow is the lenders’.' },
      { text: 'Neither, because enterprise value leaves the cash out', why: 'The bridge takes off cash already in the bank. This is the cash the business makes each year.' },
    ],
  },
  {
    id: 'ev.pairs-07', skills: ['ev.pairs', 'val.multiples'], level: 3, asks: 3,
    ask: 'A company trades at 9 times EBITDA. It has no debt and no cash, depreciation is a fifth of EBITDA, and it pays 25% tax. What’s its P/E?',
    short: '15 times. I’ll use $100m of EBITDA to make it easy. At 9 times, the business is worth $900m, and with no debt and no cash that’s the equity value too. Take off a fifth for depreciation and there’s $80m left. There’s no interest. Tax at 25% takes $20m, so net income is $60m. $900m over $60m is 15 times.',
    full: 'You are given a multiple and no dollar amounts, so choose your own. $100m is the easiest, because every percentage turns straight into dollars.\n\n| | Amount | $900m is |\n|---|---|---|\n| EBITDA | $100m | 9.0x |\n| Less depreciation | ($20m) | |\n| EBIT | $80m | 11.25x |\n| Less tax at 25% | ($20m) | |\n| Net income | $60m | 15.0x |\n\nThe price stays at $900m the whole way down. The profit you divide by gets smaller, so the multiple gets bigger.\n\nIn one line:\n\n{{ P//E = 9 / (0.8 * 0.75) = 15 }}\n\n> say: Say your $100m out loud before you start. The interviewer can then follow every step, and will usually stop you if you slip.',
    points: [
      { id: 'pick', text: 'Picks an easy number for EBITDA, such as $100m.' },
      { id: 'equity', text: 'Says equity value equals enterprise value here, because there is no debt or cash.', must: true },
      { id: 'steps', text: 'Takes off depreciation first and then tax, to reach net income of $60m.', must: true },
      { id: 'answer', text: 'Gets to 15 times.', must: true },
    ],
    trap: 'Stopping at 11.25 times. That is the multiple of EBIT, and the tax has not been paid yet.',
    follow: [
      { ask: 'Stay with $100m of EBITDA. Suppose it also has $90m of cash in the bank, and it still trades at 9 times EBITDA. What’s the P/E now?', answer: 'Equity value is $990m, so 16.5 times, or slightly less once you count the interest the cash earns. That’s why some people take the cash off the price before they work out a P/E.' },
      { ask: 'P/E came out higher than EV/EBITDA. Is it ever the other way round?', answer: 'Yes, when there’s a lot of debt. Say EBITDA is $100m, enterprise value is $500m, and $300m of that is debt at 8%. After $10m of depreciation, $24m of interest and 25% tax, net income is $49.5m. The shares are worth $200m, so the P/E is about 4 and EV/EBITDA is 5.' },
    ],
    options: [
      { text: '15 times', correct: true, why: '$900m over net income of $60m.' },
      { text: '11.25 times', why: 'That is $900m over EBIT of $80m. Tax still has to come off.' },
      { text: '12 times', why: 'That takes off the tax and forgets the depreciation.' },
      { text: '9 times', why: 'That would need net income to be as big as EBITDA. Depreciation and tax come out first.' },
    ],
  },
];
