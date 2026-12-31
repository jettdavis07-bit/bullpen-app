/** The loans in a buyout: who is paid first, how much a company can carry, and the promises that come with it. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'lbo.debt-01', skills: ['lbo.debt'], level: 2, asks: 4,
    ask: 'What kinds of debt go into an LBO, from the safest to the riskiest?',
    short: 'First the revolver, which works like a credit card for the company, and the term loans. They’re secured on the company’s assets, so they’re paid first and cost the least. Next come notes or bonds, usually with no security. Last is mezzanine, which costs the most and sometimes comes with a small share of the equity. Say a company owes $200m of term loans and $100m of notes, and it’s sold for $240m. The loans get all $200m back. The notes get $40m, and the fund gets nothing.',
    full: '| Kind | Usually from | Secured | Paid back |\n|---|---|---|---|\n| [[Revolver]] | banks | yes | borrowed and repaid as needed |\n| [[Term loan A]] | banks | yes | in steps over about 5 years |\n| [[Term loan B]] | loan funds | yes | nearly all at the end, about 7 years |\n| [[Senior notes]] | bond investors | often not | all at the end, 7 to 10 years |\n| [[Mezzanine debt]] | special funds | no | last of all |\n\nEach step down the table waits longer for its money and has less behind it, so each one charges more.\n\nA company uses several kinds because each lender will only go so far. Banks may stop at three or four times EBITDA. To borrow more, the company has to go to someone who accepts more risk for a higher rate.\n\nThe equity comes after all of them. The fund is paid last, which is why it wants 20% a year.',
    points: [
      { id: 'order', text: 'Gets the order right: revolver and term loans, then notes, then mezzanine.', must: true },
      { id: 'secured', text: 'The top is secured on the company’s assets and paid first.', must: true },
      { id: 'price', text: 'Each step down costs more.', must: true },
      { id: 'example', text: 'Shows what happens when there is not enough for everyone.' },
    ],
    trap: 'Treating the order as a detail about interest rates. It decides who gets their money back when the company is worth less than it owes.',
    follow: [
      { ask: 'Is the revolver used to pay for the company?', answer: 'Usually not, or only a little. It’s kept for the months when cash runs short, such as when a toy company builds up stock before the holidays.' },
      { ask: 'What’s a unitranche?', answer: 'One loan that takes the place of several layers, usually from a private lender. The rate lands in between. If $350m would have cost 9% and another $150m 13%, the average is 10.2%. It’s quicker to arrange, and there’s one lender to talk to if things go wrong.' },
    ],
    options: [
      { text: 'Revolver and term loans, then notes, then mezzanine', correct: true, why: 'The secured loans are paid first. Mezzanine is paid just before the owners.' },
      { text: 'Notes, then revolver and term loans, then mezzanine', why: 'Notes usually have no security, so they rank behind the secured loans.' },
      { text: 'Mezzanine, then notes, then revolver and term loans', why: 'This is the order of the interest rates, from highest to lowest, so it is upside down.' },
      { text: 'They all rank the same, so any order would be right', why: 'The contracts say who is paid first, and it matters a great deal when money runs short.' },
    ],
  },
  {
    id: 'lbo.debt-02', skills: ['lbo.debt'], level: 2, asks: 3,
    ask: 'What’s the difference between a term loan A and a term loan B?',
    short: 'Who lends it and how it’s paid back. A term loan A comes from banks. It runs about five years, and the company pays off a real part of it every year. A term loan B is sold to investors such as loan funds. It runs about seven years, and only about 1% has to be paid each year, with the rest at the end. On $200m, that’s $2m a year. The B investors wait longer and take more risk, so they charge more.',
    full: 'Yearly payments on $200m, with a common pattern for each:\n\n| Year | Term loan A | Term loan B |\n|---:|---:|---:|\n| 1 | $10m | $2m |\n| 2 | $10m | $2m |\n| 3 | $20m | $2m |\n| 4 | $30m | $2m |\n| 5 | $130m | $2m |\n| 6 | | $2m |\n| 7 | | $188m |\n\nA buyout fund usually likes the B better. In the first years the company needs its cash to carry out the plan, and the B leaves it there. It also tends to come with fewer tests. The A usually has a [[maintenance covenant]] or two that the company must pass every quarter.\n\nThe A suits a company with modest debt and steady cash, which wants the lower rate and does not mind paying the loan down.\n\nBoth normally have a [[floating rate]] and sit in the same place in line, secured on the same assets.',
    points: [
      { id: 'who', text: 'A is held by banks, B is sold to loan funds and other investors.', must: true },
      { id: 'pay', text: 'A is paid down in real steps, B about 1% a year with the rest at the end.', must: true },
      { id: 'time', text: 'A runs about five years, B about seven.' },
      { id: 'cost', text: 'B costs more and usually has lighter rules.' },
    ],
    trap: 'Thinking that A is paid before B if the company fails. They usually rank the same. The letter describes how the loan is repaid and who buys it.',
    follow: [
      { ask: 'A term loan B only has to pay back about 1% a year. Does the company sit on the rest of its cash?', answer: 'Usually not. Most of these loans make it hand over part of its spare cash each year. It can also pay early from its own cash, normally for free. There is often a 1% fee in the first six months, but only for swapping the loan for a cheaper one.' },
      { ask: 'What does the lender in a term loan B worry about most?', answer: 'The last payment. Nobody expects the company to have $188m in the bank in year seven. It will have to borrow again, or be sold. So the lender is really betting that someone will want this company, or its debt, seven years from now.' },
    ],
  },
  {
    id: 'lbo.debt-03', skills: ['lbo.debt', 'lbo.basics'], level: 2, asks: 4,
    ask: 'How do you decide how much debt a company can take on?',
    short: 'I start with what lenders give similar companies, say four to six times EBITDA. Then I test it against cash. Take $50m of EBITDA, $10m a year of capital spending, and debt at 10%. At six times, interest is $30m, and after tax only $7.5m is left. At four times, interest is $20m and $15m is left. Now suppose EBITDA drops to $40m. The first company has nothing left, and the second still has $7.5m. I’d choose the amount that survives a bad year.',
    full: 'A multiple of EBITDA is quick, and it hides two things: how much of the EBITDA is cash, and what the debt costs. So work it through. In $ millions, with depreciation equal to capital spending and tax at 25%:\n\n| | 6x, normal | 6x, bad year | 4x, normal | 4x, bad year |\n|---|---:|---:|---:|---:|\n| EBITDA | 50 | 40 | 50 | 40 |\n| Capital spending | (10) | (10) | (10) | (10) |\n| Interest at 10% | (30) | (30) | (20) | (20) |\n| Tax | (2.5) | 0 | (5) | (2.5) |\n| Left over | 7.5 | 0 | 15 | 7.5 |\n\nLenders often look at EBITDA less capital spending, over interest. Here that is 1.3 times at six times debt and 2.0 times at four.\n\nThen adjust for the business. Long contracts, many customers and property to sell all raise what it can carry. Sales that rise and fall with the economy lower it.',
    points: [
      { id: 'market', text: 'Starts from what lenders give similar companies.', must: true },
      { id: 'cash', text: 'Checks that cash covers interest, tax and capital spending.', must: true },
      { id: 'bad', text: 'Tests a bad year, not only the plan.', must: true },
      { id: 'business', text: 'Adjusts for how steady the business is and what assets it has.' },
    ],
    trap: 'Taking the highest amount anyone will lend. More debt makes the return on paper look better, right up to the year when the company cannot pay.',
    follow: [
      { ask: 'How much does the interest rate matter?', answer: 'A lot. $300m at 7% costs $21m a year, and at 10% it costs $30m. For a company with $7.5m to spare, that’s the difference between comfortable and tight. So when rates go up, lenders give fewer times EBITDA.' },
      { ask: 'The company owns $400m of buildings. Does that help?', answer: 'Yes. If things go wrong, the lender can sell them, so it will lend more and charge less. But a building doesn’t pay the interest. The cash still has to be there every year.' },
      { ask: 'A company with $50m of EBITDA pays $30m of interest. Can it deduct all of it?', answer: 'In the US, probably not. A large company can deduct interest up to about 30% of its EBITDA, so $15m here. The rest carries forward to later years. With $10m of depreciation, it pays tax this year on $25m of profit instead of $10m, and the bill goes from $2.5m to $6.25m. In my example that takes half of the $7.5m that was left over.' },
    ],
  },
  {
    id: 'lbo.debt-04', skills: ['lbo.debt'], level: 2, asks: 4,
    ask: 'What’s a covenant, and what happens when a company breaks one?',
    short: 'It’s a promise to the lender in the loan contract. A common one says that debt can’t go above six times EBITDA. Say a company owes $250m and makes $50m, so it’s at five times. If EBITDA falls below about $42m, it’s over six and has broken the promise, even if it has made every payment. The lender could then ask for all its money back. It rarely does. It usually agrees to wait, in return for a fee, a higher rate, or more money from the owners.',
    full: 'A lender cannot see every day what a company is doing. Covenants give it an early warning, and a seat at the table while there is still something to save.\n\n| | [[maintenance covenant|Maintenance]] | [[incurrence covenant|Incurrence]] |\n|---|---|---|\n| Checked | every quarter | only when the company does something |\n| Example | debt stays under 6 times EBITDA | no new debt if it would go over 6 times |\n| Usual in | loans from banks and private lenders | bonds and most term loan Bs |\n\nThe difference is large. If profits simply fall, a company can fail the first kind while sitting still. It can only fail the second kind by acting, for example by borrowing more or paying a dividend.\n\nIn the example, EBITDA can drop 17% before the limit is reached. That room is called the cushion. A fund bargains hard for it, because it is what keeps lenders out of its business in a poor year.',
    points: [
      { id: 'what', text: 'A promise to the lender in the loan contract.', must: true },
      { id: 'example', text: 'Gives an example, such as a limit on debt to EBITDA.', must: true },
      { id: 'kinds', text: 'Some are tested every quarter, others only when the company acts.' },
      { id: 'result', text: 'Breaking one lets the lender act, and it usually ends in a fee, a higher rate or new money.', must: true },
    ],
    trap: 'Thinking a covenant is only broken when a payment is missed. A company can pay every bill on time and still break one.',
    follow: [
      { ask: 'Why doesn’t the lender just take the company?', answer: 'It lends money for a living and has no wish to run a chain of gyms. If the company can still pay, a fee and a higher rate are worth more than a rushed sale.' },
      { ask: 'A company owes $250m and has promised to stay under six times EBITDA. EBITDA falls to $40m. What would the owners have to put in?', answer: 'Six times $40m is $240m, and the company owes $250m, so $10m used to pay down debt would do it. In most US loan contracts it takes much less, because the owners’ money counts as extra EBITDA in the test. Then about $1.7m is enough, since six times $41.7m is $250m. The contract limits how often they can do this.' },
    ],
    options: [
      { text: 'A promise in the loan contract, and breaking it lets the lender step in', correct: true, why: 'For example, debt stays under six times EBITDA. Breaking it usually costs a fee or a higher rate.' },
      { text: 'The assets a lender can take if the company stops making its payments', why: 'That is collateral. A covenant is a promise about how the company is run.' },
      { text: 'A promise by the private equity fund to repay the loan if the company can’t', why: 'That would be a guarantee, and funds almost never give one.' },
      { text: 'A limit on how much interest the lender is allowed to charge the company', why: 'Covenants protect the lender. They limit what the company can do.' },
    ],
  },
  {
    id: 'lbo.debt-05', skills: ['lbo.debt'], level: 3, asks: 3,
    ask: 'A company has a term loan at 9% and notes at 12%. It has $50m of spare cash. Why does it usually pay off the cheaper one?',
    short: 'Because the contracts push it that way. The loan is ahead in line, and its contract usually says that spare cash goes to it first. The notes often can’t be repaid for the first two or three years, or only with a penalty. If I could choose freely, I’d pay the 12% notes, because that saves $1.5m a year more on $50m. But with a 6% penalty, I’d pay $3m up front and need two years to earn it back.',
    full: 'Three rules get in the way of what looks like simple arithmetic.\n\n- **[[Seniority]].** The term loan lenders were promised that they come first. They will not let cash go past them to people further down the line.\n- **The [[cash sweep]].** Many loans require the company to use part of its spare cash each year, often half, to pay down the loan.\n- **[[Call protection]].** Investors in notes were promised their 12% for some years. Paying them early costs a penalty, which gets smaller over time.\n\n| Use of $50m | Interest saved a year | Cost now |\n|---|---:|---:|\n| Term loan at 9% | $4.5m | none |\n| Notes at 12% | $6.0m | $3.0m |\n\nThree years later, with the penalty nearly gone, the answer often changes. The company may then borrow a new, cheaper loan and use it to pay off all of the notes at once.',
    points: [
      { id: 'contract', text: 'The loan contract usually requires spare cash to go to the loan.', must: true },
      { id: 'call', text: 'The notes cannot be repaid early, or only with a penalty.', must: true },
      { id: 'math', text: 'Compares the interest saved with the penalty.' },
    ],
    trap: 'Saying the company should always pay off the most expensive debt first. That is right for your own credit cards. Here the contracts decide.',
    follow: [
      { ask: 'Why would a company agree to notes it can’t repay early?', answer: 'Because investors wouldn’t buy them otherwise. They want the 12% for several years. If the company could hand the money back as soon as rates fell, they’d keep all of the risk and lose the reward.' },
      { ask: 'Is there anything better to do with the $50m?', answer: 'Compare it with what paying off the loan earns: 9%, or 6.75% after tax, with no risk at all. A new store or a small competitor has to beat that by a good margin, because those can go wrong.' },
    ],
  },
  {
    id: 'lbo.debt-06', skills: ['lbo.debt', 'acct.debt'], level: 3, asks: 2,
    ask: 'What’s PIK interest, and when would a company want it?',
    short: 'PIK stands for paid in kind. The company doesn’t pay the interest in cash. It gets added to what the company owes. $100m at 12% becomes $112m after one year and about $176m after five, all due at the end. It helps a company that needs its cash now, for example to open new stores. It’s expensive, because interest builds on interest, and lenders charge more for waiting.',
    full: 'What a $100m loan at 12% becomes when nothing is paid along the way:\n\n| After year | Owed |\n|---:|---:|\n| 1 | $112.0m |\n| 2 | $125.4m |\n| 3 | $140.5m |\n| 4 | $157.4m |\n| 5 | $176.2m |\n\nWith ordinary interest, the company would pay $12m a year and still owe $100m at the end. That is $60m over five years. With [[PIK interest]] it pays $76m, all of it at the end.\n\nThe extra is only worth it if the company does something good with the $12m a year it keeps. If it earns more than 12% on it, the owners come out ahead. If the cash just covers losses, the debt is growing while the business shrinks.\n\nFor the fund, all $176m comes off the sale price before it gets anything. So it suits a company that will be worth much more in five years, and few others.',
    points: [
      { id: 'what', text: 'Interest is added to the loan instead of being paid in cash.', must: true },
      { id: 'grow', text: 'So the debt grows, such as $100m to about $176m in five years at 12%.', must: true },
      { id: 'when', text: 'Useful when cash is short now and has a better use.' },
      { id: 'cost', text: 'Costs more, and it comes off the sale price before the owners are paid.' },
    ],
    trap: 'Thinking it costs nothing because no cash goes out. It is still an expense, and the debt gets bigger every year.',
    follow: [
      { ask: 'How does it go through the three statements?', answer: 'Take the first year’s $12m, at a 25% tax rate. Net income falls by $9m. The cash flow statement adds the $12m back, because nobody was paid, so cash goes up by the $3m of tax it saved. On the balance sheet, cash is up $3m, debt is up $12m and retained earnings are down $9m. Both sides go up by $3m.' },
      { ask: 'What would worry you about a company that uses it?', answer: 'If it chose PIK at the start to pay for growth, not much. If it was paying cash and asks to switch halfway through, I’d worry a lot. It usually means it can’t cover its interest any more.' },
    ],
  },
];
