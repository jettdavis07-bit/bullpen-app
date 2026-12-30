/** Counting shares: options, stock units and convertible bonds. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'ev.diluted-01', skills: ['ev.diluted'], level: 1, asks: 4,
    ask: 'Why do we use diluted shares instead of basic?',
    short: 'Because some shares don’t exist yet but are already promised. Employees hold stock options and stock units, and some bonds can turn into shares. Say a company has 100 million basic shares at $30, so $3bn. If 5 million more are on the way, the equity is really worth $3.15bn, and a buyer would have to pay all of it. Using the basic count makes the company look cheaper than it is.',
    full: 'Say ten friends own a food truck in equal parts, and they have promised the cook a free share next year. Ten shares exist today. Anyone who wants the whole truck has to pay eleven people.\n\nCompanies make that kind of promise in three ways:\n\n- **[[Stock options]].** The right to buy a share at a set price. They count only when that price is below today’s, and only in part, because the holder pays something in.\n- **[[Restricted stock units]].** A free share for an employee who stays long enough. They count in full.\n- **[[convertible debt|Convertible bonds]].** They can be swapped for shares, and count as shares when the swap is worth making.\n\nIt matters to an owner too. With 100 million basic shares and 5 million on the way, somebody who holds 1 million shares owns 0.95% of the company. The basic count would tell them 1%.',
    points: [
      { id: 'what', text: 'Options, stock units and convertibles can turn into shares.', must: true },
      { id: 'buyer', text: 'A buyer has to pay their holders too, so the basic count makes the company look too cheap.', must: true },
      { id: 'number', text: 'Shows it with a number, such as 105 million shares against 100 million.' },
    ],
    trap: 'Adding every option as a whole new share. The holder pays the strike price, so only part of each one is really new.',
    follow: [
      { ask: 'Is dilution bad for the shareholders?', answer: 'Each share owns a smaller part, and whether anyone is worse off depends on what the company got for the new ones. Shares sold at a fair price leave everybody even. Shares handed out as pay are a cost, like any other pay.' },
      { ask: 'Does it ever make much difference?', answer: 'At an old industrial company it may change the answer by a percent. At a young technology company that pays its staff in stock it can be far more, so you always check.' },
    ],
    options: [
      { text: 'Options and convertibles can become shares a buyer has to pay for', correct: true, why: 'The basic count leaves them out and makes the company look cheaper than it is.' },
      { text: 'Diluted shares are the ones that trade on the stock exchange', why: 'The shares that trade today are in the basic count. Diluted adds the ones on the way.' },
      { text: 'Basic shares include the stock a company has bought back', why: 'Shares the company bought back are already out of the basic count.' },
      { text: 'Accounting rules require it when you work out enterprise value', why: 'The rules cover earnings per share. Nobody regulates enterprise value. We use diluted because those holders share in the price.' },
    ],
  },
  {
    id: 'ev.diluted-02', skills: ['ev.diluted'], level: 2, asks: 4,
    ask: 'Walk me through the treasury stock method. Say there are 100 million basic shares at $20, and 10 million options with a $12 strike.',
    short: 'I get 104 million diluted shares. The stock is above the strike, so I assume all 10 million options are used. The holders pay $12 each, which is $120m. I assume the company spends that buying back its own stock at $20, which gets it 6 million shares. So 10 million go out, 6 million come back, and the net is 4 million new shares. At $20, the equity is worth $2.08bn.',
    full: 'An option at $12 lets someone pay $12 for a share worth $20. Used today, that is worth $8 to them, so 10 million options are worth $80m.\n\nThe [[treasury stock method]] turns that $80m into shares. At $20 each, it is the same as giving away 4 million of them. The usual way to show it:\n\n| | |\n|---|---|\n| Options used | 10.0m |\n| Cash paid in, at $12 each | $120m |\n| Shares that cash buys back, at $20 | 6.0m |\n| New shares, net | 4.0m |\n| Basic shares | 100.0m |\n| Diluted shares | 104.0m |\n\nThe shortcut is one line:\n\n{{ "New shares" = 10m * (1 - $12 / $20) = 4m }}\n\nNobody expects the company to go out and buy stock. The buyback gives credit for the cash that comes in, so you count only what the holders really gain.',
    points: [
      { id: 'money', text: 'The options count because $20 is above the $12 strike.', must: true },
      { id: 'cash', text: 'The holders pay in $120m.' },
      { id: 'buyback', text: 'That buys back 6 million shares at today’s $20.', must: true },
      { id: 'net', text: 'Net new shares are 4 million, so 104 million diluted.', must: true },
    ],
    trap: 'Buying the shares back at the $12 strike. The company would pay today’s price, so $120m only gets it 6 million shares.',
    follow: [
      { ask: 'There’s a second batch: 10 million options at $25. Can you average the two strikes?', answer: 'No. Test each batch on its own. Nobody would use the $25 options at $20, so the answer is still 4 million. The average strike is $18.50, and using that on all 20 million options gives 1.5 million, which is too few.' },
      { ask: 'Do you count options that haven’t vested yet?', answer: 'I count every option outstanding that’s in the money, because a buyer of the company has to deal with all of them. Some people count only the ones that can be used today, so I’d say which I did.' },
    ],
    options: [
      { text: '104 million', correct: true, why: '10 million go out and $120m buys 6 million back.' },
      { text: '110 million', why: 'That counts every option as a whole new share and forgets the $12 each holder pays in.' },
      { text: '106 million', why: 'That adds the shares that were bought back. They come off.' },
      { text: '100 million', why: 'That would be right with the stock below $12. At $20 the options will be used.' },
    ],
  },
  {
    id: 'ev.diluted-03', skills: ['ev.diluted', 'val.comps'], level: 2, asks: 2,
    ask: 'The income statement already gives a diluted share count. Why not just use that one?',
    short: 'Because it’s an average over a past period, and I need today. Say a company started the year with 100 million shares and bought back 20 million halfway through. Its income statement is based on an average of 90 million, but only 80 million exist now. So I start with the count on the cover of the latest 10-K or 10-Q, which is from a recent date. Then I add options and stock units from the notes, at today’s share price.',
    full: '[[Earnings per share]] needs an average, because the profit was earned all year by a changing number of shares. What the company is worth is a question about today.\n\nSay the stock is at $25. The company began the year with 100 million shares and bought back 20 million on July 1.\n\n| | Shares | Equity value |\n|---|---|---|\n| Average for the year | 90m | $2,250m |\n| What exists today | 80m | $2,000m |\n\nUse the average and you are $250m too high.\n\nThe reported count also tests the options at an average share price for the period. If the stock has jumped since, options that did not count then may count now.\n\nWhere to look instead:\n\n- **Cover of the [[10-K]] or [[10-Q]]:** basic shares on a recent date.\n- **Note on stock pay:** options with their strikes, and stock units not yet handed over.\n- **Note on debt:** what any convertible bond turns into.',
    points: [
      { id: 'average', text: 'The income statement count is an average over a past period.', must: true },
      { id: 'cover', text: 'Starts from the basic count on the cover of the latest 10-K or 10-Q.', must: true },
      { id: 'notes', text: 'Adds options, stock units and convertibles from the notes, at today’s price.' },
      { id: 'example', text: 'Gives a case where it matters, such as a big buyback or a jump in the share price.' },
    ],
    trap: 'Taking the share count off the balance sheet and stopping there. The cover has a later date, and a buyback or a share sale may have happened in between.',
    follow: [
      { ask: 'When is the reported number the right one?', answer: 'For earnings per share in that period. The profit was earned over the whole year, so it’s divided by the average count for the year.' },
      { ask: 'Is there any other difference between the accountants’ method and yours?', answer: 'Yes, two. For stock pay, the accounting rules also treat pay that hasn’t been charged yet as money coming in, so they assume a bigger buyback and add fewer shares. And when a company loses money, its reported count leaves out options and convertibles altogether, so diluted equals basic. A buyer would still pay for the ones in the money.' },
    ],
  },
  {
    id: 'ev.diluted-04', skills: ['ev.diluted', 'ev.bridge'], level: 2, asks: 3,
    ask: 'A company has a $200m convertible bond that converts at $25 a share, and the stock is at $30. When you work out enterprise value, is it debt or equity?',
    short: 'Equity, because the stock is above the conversion price. $200m divided by $25 is 8 million shares, and at $30 those are worth $240m. The holders would rather have that than their $200m back. So I add 8 million shares to the count and take the $200m out of debt. It’s one or the other, never both. If the stock were at $20, the shares would be worth $160m, so it would stay in debt and add no shares.',
    full: 'A [[convertible debt|convertible bond]] is a loan with a choice attached. At the end, the holder can take the money or swap the bond for a set number of shares. They pick whichever is worth more.\n\n| | Stock at $20 | Stock at $30 |\n|---|---|---|\n| 8 million shares are worth | $160m | $240m |\n| The bond pays back | $200m | $200m |\n| The holder takes | the money | the shares |\n| Counts in debt | $200m | $0m |\n| New shares | 0m | 8m |\n\nThis is the [[if-converted method]]. Nobody pays cash in when a bond is swapped, so there is nothing to buy shares back with, and all 8 million count.\n\nSay the company has 100 million other shares and no other debt or cash. At $30, equity value is 108 million times $30, or $3,240m, and enterprise value is the same. Leave the bond in debt as well and you get $3,440m, which counts the bondholders twice.',
    points: [
      { id: 'test', text: 'Compares the $30 stock with the $25 conversion price and treats it as equity.', must: true },
      { id: 'shares', text: 'Works out 8 million new shares.', must: true },
      { id: 'debt', text: 'Takes the $200m out of debt.', must: true },
      { id: 'below', text: 'Says it would stay debt with the stock below $25.' },
    ],
    trap: 'Counting it twice: 8 million more shares, and the $200m still in debt.',
    follow: [
      { ask: 'What if the terms say the $200m is paid back in cash, and only the extra in shares?', answer: 'Then the $200m stays in debt and only the extra $40m counts as equity. At $30 that’s about 1.3 million shares. Many convertibles are written this way, so read the terms.' },
      { ask: 'Why would a company sell one of these?', answer: 'The interest rate is lower than on an ordinary bond, because the holder also gets a chance to gain if the stock goes up. The cost comes later: if the stock does well, the shareholders give some of that gain away.' },
    ],
    options: [
      { text: 'Equity: add 8 million shares and take the $200m out of debt', correct: true, why: 'At $30 the shares are worth $240m, so the holders would convert.' },
      { text: 'Debt: it is a bond until somebody converts it', why: 'The holders have a claim worth $240m today. Leaving it at $200m of debt undercounts them.' },
      { text: 'Both: add 8 million shares and keep the $200m in debt', why: 'That counts the same people twice.' },
      { text: 'Neither, until the bond falls due', why: 'The claim exists today, so it has to go somewhere.' },
    ],
  },
  {
    id: 'ev.diluted-05', skills: ['ev.diluted', 'ma.public'], level: 3, asks: 3,
    ask: 'A target trades at $20 and the offer is $30. It has 100 million basic shares, 10 million options struck at $12 and 5 million struck at $24. How many shares is the buyer paying for?',
    short: '107 million. I have to redo the count at the offer price. At $30, the $12 options bring in $120m, which buys back 4 million shares, so they add 6 million. The $24 options didn’t count at $20, but at $30 they do. They also bring in $120m and buy back 4 million, so they add 1 million. That makes 107 million shares, or $3.21bn. Keep the old count of 104 million and you’re $90m short.',
    full: 'Options are worth more when the share price is higher. So a higher offer does two things: it pays more for each share, and it brings in more shares.\n\n| | At $20 | At $30 |\n|---|---|---|\n| Basic shares | 100m | 100m |\n| From options struck at $12 | 4m | 6m |\n| From options struck at $24 | 0m | 1m |\n| Diluted shares | 104m | 107m |\n| Equity value | $2,080m | $3,210m |\n\nThe offer is 50% above the share price, but the buyer’s bill is 54% higher, because the count grew too.\n\nCheck it another way. In most cash deals, the holder of a $12 option is paid the difference: $30 less $12, or $18. Ten million of those cost $180m, which is the same as 6 million shares at $30.\n\n> rule: [[diluted shares|Diluted shares]] are always counted at a price. Change the price and count again.',
    points: [
      { id: 'redo', text: 'Says the count has to be redone at the offer price.', must: true },
      { id: 'first', text: 'The $12 options now add 6 million shares.' },
      { id: 'second', text: 'The $24 options now count, and add 1 million.', must: true },
      { id: 'total', text: 'Lands on 107 million shares, or $3.21bn.', must: true },
    ],
    trap: 'Using the count from today’s share price. The higher the offer, the more shares the options turn into.',
    follow: [
      { ask: 'Turn it round. You know the equity value and need the price per share. What’s awkward about that?', answer: 'The price depends on the share count, and the count depends on the price. You guess a price, count the shares, divide, and go again with the new price until it stops moving. A spreadsheet settles it in a few rounds.' },
      { ask: 'What happens to options that haven’t vested when the deal closes?', answer: 'The merger agreement decides. Some vest at closing and are paid out. Others turn into a promise of the same cash, paid later if the employee stays. Either way the buyer is paying for them, so count them.' },
    ],
    options: [
      { text: '107 million', correct: true, why: 'At $30 the $12 options add 6 million and the $24 options add 1 million.' },
      { text: '104 million', why: 'That is the count at $20. At $30 the options are worth more, so they add more shares.' },
      { text: '106 million', why: 'That misses the $24 options, which count once the price is $30.' },
      { text: '115 million', why: 'That counts every option in full and forgets the strike the holders pay.' },
    ],
  },
  {
    id: 'ev.diluted-06', skills: ['ev.diluted', 'acct.sbc'], level: 2, asks: 2,
    ask: 'A company has 2 million options with a $30 strike and 2 million restricted stock units. The stock is at $25. How many shares do you add?',
    short: '2 million, all from the stock units. A restricted stock unit is a promise of a share with nothing to pay, so it counts in full at any price. The options let people pay $30 for a share worth $25. Nobody would, so today they add nothing. If the stock went to $40, the units would still add 2 million. The options would bring in $60m, which buys back 1.5 million shares, so they’d add half a million.',
    full: 'These are two ways to pay people in stock.\n\n| | Option at $30 | Stock unit |\n|---|---|---|\n| What the holder pays | $30 | $0 |\n| What the holder gains at $25 | $0 | $25 |\n| What the holder gains at $40 | $10 | $40 |\n| Shares added at $25, for 2 million | 0.0m | 2.0m |\n| Shares added at $40, for 2 million | 0.5m | 2.0m |\n\n[[Stock options]] only pay off when the stock is above the strike. [[Restricted stock units]] are worth something as long as the stock is. That is why the units always count and the options have to pass a test.\n\nOnly add units that have not turned into shares yet. Once they have, those shares are in the basic count already, and adding them again counts them twice.',
    points: [
      { id: 'units', text: 'The stock units add 2 million, in full.', must: true },
      { id: 'options', text: 'The options add nothing, because $25 is below the strike.', must: true },
      { id: 'why', text: 'Explains the difference: people pay to use an option and pay nothing for a unit.' },
    ],
    trap: 'Leaving the stock units out because they have no strike price. No strike means nobody pays anything in, so every one of them counts.',
    follow: [
      { ask: 'Some of the units only pay out if the company hits its targets. Do they count?', answer: 'I’d count what has been earned on results so far, and say so in a footnote. In a takeover I’d read the plan and the merger agreement, because the deal often sets how many pay out.' },
      { ask: 'Which costs the shareholders more: one option or one stock unit?', answer: 'One unit, because its holder gets a whole share for nothing. That’s why a company hands out fewer units than options for the same amount of pay.' },
      { ask: 'Are the $30 options really worth nothing with the stock at $25?', answer: 'Not quite. The stock could still pass $30 before they run out, so somebody would pay for that chance. This method leaves that out, and so do most bankers. In a takeover, options struck above the offer price are usually cancelled for nothing.' },
    ],
    options: [
      { text: '2 million', correct: true, why: 'All from the stock units. Nobody would use the options at $25.' },
      { text: '4 million', why: 'That counts the options, and nobody pays $30 for a $25 share.' },
      { text: '2.5 million', why: 'That is the answer with the stock at $40, when the options add half a million.' },
      { text: 'None', why: 'True of the options. The stock units count at any price.' },
    ],
  },
];
