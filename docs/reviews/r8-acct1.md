# R8, part ACCT1: lessons and drills on accruals, the three statements, the links between them, depreciation and working capital

What was checked: the seven lessons and all drills of `acct.accrual`, `acct.bs`, `acct.is`, `acct.cf`, `acct.link`, `acct.da` and `acct.wc`. I answered every question and sorted every card before I looked at the answers. Every number I worked out matched. What follows is about cards, reasons, notes and made-up companies.

The exact words to swap are in `.tmp/review/r8-acct1/fixes.json` (45 swaps). "Certain" means that a sum or a source settles it, and "likely" means that a careful interviewer would object. Matters of taste are left out.

## Would teach something wrong

### 1. A lot of interest, and no word about the limit on deducting it (certain)

- **Where:** `acct.cf/fcf`, level 3, and `acct.is/up-and-down`, all levels.
- **What is wrong:** The handbook asks for a sentence wherever interest is above 30% of EBITDA. In `cf/fcf` that is so in 226 of 600 draws, up to 50% of EBITDA, and nothing is said. In `is/up-and-down` it is so in 26, 34 and 54 of 600 draws at levels 1, 2 and 3, up to 75%. That drill goes back and forth between EBITDA and net income with all the interest deducted, and a real US company with that much interest would usually pay more tax than the drill says.
- **How I know:** [The tax office describes the limit](https://www.irs.gov/newsroom/questions-and-answers-about-the-limitation-on-the-deduction-for-business-interest-expense): 30% of an income number that adds back depreciation and amortization again for tax years from 2025 on. Companies with sales of $32m or less in 2026 are left out, and these are far bigger.
- **What is right:** `cf/fcf` gets the sentence that `src/drills/lbo/paper.ts` already uses, in those draws only. `is/up-and-down` gets one more condition, so that such draws no longer come up. Four other drills have it in 0.3% to 3% of the draws (`is/build`, `is/margins`, `cf/build`, `cf/why-differ`). The swap in finding 15 covers `is/build`, and I would leave the other three.

### 2. The rule for interest under IFRS changes on January 1, 2027 (certain)

- **Where:** Lesson `acct.cf`, step 7: "Under IFRS a company may show interest paid under financing."
- **What is wrong:** It was a free choice until the end of 2026. For years that begin on or after January 1, 2027, interest and dividends paid go under financing at most companies. Banks and companies like them have rules of their own.
- **How I know:** [KPMG on IFRS 18 and the cash flow statement](https://kpmg.com/us/en/articles/2026/ifrs-18-changes-statement-cash-flows.html). Our own question `acct.cf-06` says it already, so the lesson and the question disagree.
- **What is right:** "Under IFRS, most companies have to show interest paid under financing from 2027, so check before you compare two companies."

### 3. Signing a lease does not put it on the balance sheet (certain)

- **Where:** `acct.bs/both-sides`, level 3, the card "Signs a ten-year lease on an office" (answer: both sides grow), with the reason "Both appear on day one". `acct.cf/section` has the same thought in the reason of its lease card.
- **What is wrong:** The asset and the liability are recorded on the day the landlord makes the office available. That can be months after the signature, and until then a big lease is only mentioned in the notes. A student who knows this finds no bin for the card, because on the day of the signature nothing moves.
- **How I know:** [ASC 842-20-25-1](https://dart.deloitte.com/USDART/home/codification/broad-transactions/asc842-10/roadmap-leasing/chapter-8-lessee-accounting/8-4-recognition-measurement) records both "at the commencement date", and [that is the date on which the landlord makes the space available](https://dart.deloitte.com/USDART/home/codification/broad-transactions/asc842-10/roadmap-leasing/chapter-5-commencement-date-lease-term/5-1-commencement-date-a-lease).
- **What is right:** "Moves into an office on a new ten-year lease". Question `acct.link-09`, which is outside my part, also says that signing a long lease changes the balance sheet.

### 4. Rent paid ahead is called a prepaid expense (certain for one drill, likely for four cards)

- **Where:** `acct.accrual/prepaid`, level 1, in one draw out of four: a company pays for 12, 18 or 24 months of "rent on its stores", and the second blank asks for the "Prepaid expense at year end". The cards on rent in `acct.accrual/four-boxes`, `acct.bs/sort` level 3 and `acct.is/which-statement`, and one pair in lesson `acct.accrual`, step 5, give the same reason.
- **What is wrong:** Under US GAAP, rent paid early on a lease of more than a year is part of the right-of-use asset. No prepaid line is left for it. Only leases of a year or less can keep one, and rent for 18 or 24 months cannot come from such a lease.
- **How I know:** ASC 842-20-30-5 and 842-20-35-3, at the [same page](https://dart.deloitte.com/USDART/home/codification/broad-transactions/asc842-10/roadmap-leasing/chapter-8-lessee-accounting/8-4-recognition-measurement). [A short explanation](https://visuallease.com/understanding-prepaid-rent-for-asc-842-what-you-need-to-know/).
- **What is right:** Use things that are not leased: cloud computing, insurance, cleaning, a trade show. The cards are in the right bin either way, so for them only the reason is off. Many people still say "prepaid rent", so for the cards this is a small point.

### 5. The note says that it paid back more, when it paid back less (certain)

- **Where:** `acct.link/find-the-flow`, level 2, the question on debt repaid. The note for the change in debt says "It borrowed in the same year, so it paid back more than that."
- **What is wrong:** That holds only when debt fell, or rose by a little. In 55 of 763 draws debt rose by more than was paid back. At seed 94 debt went up by $64m and the company paid back $26m.
- **What is right:** "It also borrowed in the same year, so the change is not what it paid back."

### 6. A note that is false in the very draws where it shows (certain)

- **Where:** `acct.accrual/cash-or-accrual`, level 3. Whoever enters the cash reads "That is the cash. What customers owe changed too." The costs have the same note.
- **What is wrong:** In 72 of 1,000 draws what customers owe did not change in one of the years, and in 69 what the company owes did not. The table shows it. In those draws the student also sees the note about what was paid ahead, because both slips give the same number, so one of the two is plainly untrue.
- **What is right:** Let the note name the balance that did change. The swap does that, and no number moves.

### 7. "Every entry moves two lines by the same amount" (certain)

- **Where:** The rule of `acct.bs/both-sides`, at every level.
- **What is wrong:** Many entries move three lines, each by a different amount. A machine on the books at $20m that is sold for $26m moves cash by 26, equipment by 20 and equity by 6. `acct.da/sale` and `acct.link` ask for exactly that.
- **What is right:** "Every entry moves at least two lines and changes both sides by the same amount."

### 8. Stock pay goes back into free cash flow without a word (likely)

- **Where:** `acct.cf/fcf`, level 2, in about a third of the draws.
- **What is wrong:** The house rule is that stock pay is a real cost, that we do not add it back in free cash flow, and that we say that many do. Here it is added back in silence. The sum is right for cash from operations less capital spending, so the number can stay.
- **What is right:** Two sentences in the first step: it goes back because it used no cash, and it is still a cost to shareholders, so a valuation does not add it back.

### 9. Two sentences that say "only" and "always" too soon (likely)

- **Where:** Lesson `acct.accrual`, step 4: "There are only four places it can wait." Lesson `acct.cf`, step 5: "The gap between profit and cash is always one of four things", with "bills not settled yet" as the one for working capital.
- **What is wrong:** Goods wait in inventory, machines in PP&E and supplier bills in accounts payable. Those are none of the four places. And goods that were bought, paid for and not sold yet are in none of the four reasons, although they are among the first examples that an interviewer brings up.
- **What is right:** "For work and services there are four places it can wait", and "nearly always one of four things: costs nobody was paid for, money waiting in stock or in unpaid bills, ...".

## Cards and sentences that read wrong, or can be read two ways

### 10. "It put -5 into equipment" (certain)

- **Where:** `acct.cf/build`, level 3, the sentence for the student to say out loud.
- **What is wrong:** When the old machines bring in more than the new ones cost, the sentence comes out as "It put -5 into equipment, net of what it sold, and raised 19 from lenders" (seed 2). That is so in 132 of 300 draws. One of the steps has a similar slip: "Debt only went from $180m to $180m, so it paid some back" (seed 7). Debt did not rise at all in 118 of 1,000 draws. All the numbers are right.
- **What is right:** "Selling old machines paid for all of the new equipment, with 5 left over, and the company raised 19 from lenders", and "It borrowed $30m, and debt did not go up by that much, so it paid some back."

### 11. "January to June of a software contract" (certain)

- **Where:** `acct.accrual/when-revenue`, level 2. The answer is "Revenue later".
- **What is wrong:** The card says "The customer paid all $24m in July", and not which January to June it means. Read plainly it is the first half of this year, paid for in July, and that is revenue this year. This is the one card that I sorted into another bin than the answer.
- **What is right:** "Next January to June of a one-year software contract. The customer paid all $24m when it started this July."

### 12. "December's wages are paid in January" (certain)

- **Where:** Lesson `acct.wc`, step 6. The card is meant to go under "More cash".
- **What is wrong:** Paying wages takes cash out of the bank, so the card as it stands also fits "Less cash". What helps cash is that payday comes later. The other cards all name a change, and this one does not.
- **What is right:** "Payday for December moves from December 31 to January 5". The reason on the card then fits as it is.

### 13. Three smaller ones (certain)

- `acct.bs/sort`, levels 1 and 2: "A bond that comes due in one payment, seven years from now" (long-term liability). A company can also own a bond, and the same pool has Treasury bills among the assets. The new text says who has to pay it back.
- `acct.bs/sort`, level 3, the solution: "things it built itself are not on the page". A factory, a machine or goods that a company makes itself are on the page, at cost. A brand and a team are not.
- Lesson `acct.wc`, step 2: "If they keep paying after 44 days, the $14m stays out there and does not grow." It does grow when sales grow, and that is what the rest of the lesson is about.

## Numbers that no such company has

### 14. An MRI scanner for $800m, and a $15m gain on an old truck (certain)

- **Where:** `acct.da/schedule` and `acct.da/sale`, all levels, and one card in `acct.accrual/when-revenue`, level 2.
- **What is wrong:** Eight things are bought for $9m to $800m, about $125m in the middle, by any kind of company. So we print "Norwood Staffing buys an MRI scanner for $800m" (level 3, seed 4), "Fairmont Cloud buys a set of ovens for $800m" (seed 140) and "Bluebonnet Security buys a cooling system for $800m" (seed 194). The card in `when-revenue` says "gain on an old truck, at a company that makes shoes", and the gain is $2m to $15m.
- **How I know:** New scanners [start at about $1m](https://www.blockimaging.com/bid/92623/MRI-Machine-Cost-and-Price-Guide). Only the fleet of trucks and the warehouse robots can cost what we say.
- **What is right:** Things that any company can buy and that can cost this much, such as fleets of vans, trucks and cars, servers and computer systems. The list in the swap has eight entries again, so no other draw changes. The card gets an old factory in place of the truck.

### 15. A bicycle maker that keeps half of its sales (likely)

- **Where:** `acct.is/build`, all levels.
- **What is wrong:** EBITDA is above 35% of sales in 634 of 1,800 draws, and goes up to 53%. At seed 7 Montrose Brands has 48% and Dover Machine Works 50%. Most companies that make machines, haul freight or roast coffee are well below 30%. At level 3 the six kinds of company do not differ: about a third of the draws of each are above 35%, the bikes and the truckloads included.
- **What is right:** Keep draws above 30% out. I tried that condition in a copy on 1,800 draws, and none runs out of tries.

### 16. Goods that cost a sixth of the price (likely)

- **Where:** `acct.wc/days`, all levels.
- **What is wrong:** The company always makes or sells goods. In 751 of 3,000 draws those goods cost less than 40% of sales, and the lowest is 17% (Norwood Pet Supply sells $2,190m of goods that cost $365m).
- **What is right:** Let goods cost 50% to 92% of sales. The answers in days stay the same. At level 3 the cash changes, so the hand-worked line for `wc/days` level 3 in `test/drills/acct.test.ts` goes from 89 to 103: 14 days at $3.5m is $49m, and 9 days at $6m is $54m.

### 17. Four companies of the wrong size or kind (likely)

- `acct.wc/timeline`, level 2: "A shoe shop" buys $0.1m to $0.8m of shoes every day. That is $36m to $292m a year at cost, so it has to be a chain.
- `acct.is/sales-fall`, level 3: a food wholesaler with EBITDA of 8% to 12% of sales. At [one of the largest](https://s22.q4cdn.com/140600076/files/doc_financials/2026/q4/Performance-Food-Group-Company-Reports-Fourth-Quarter-and-Full-Year-Fiscal-2026-Results.pdf) the goods alone take 88% of sales, and EBITDA is 2.8%.
- `acct.accrual/this-year`, level 3: one scanner for $10m to $80m. The service is also out of line: one year of it costs more than the elevators or the press themselves in 177 of 2,000 draws, and up to 2.4 times as much. The swap keeps it at a fifth of the price or less. Level 1: pest control for $6m to $60m a year from one customer.

## Small mistakes

- **"January to January" (certain).** `acct.accrual/prepaid`, level 2, in 103 of 1,000 draws, when the insurance year starts in February. It is in one note and one hint. The solution handles that case already.
- **"In year 2" on a chart with calendar years (certain).** `acct.da/read-capex`, in one draw out of four. The chart has 2017 to 2022 under it, and the reason says that capital spending jumped "in year 2". The new text says "in the second year".
- **"Cash is up $0m" (certain).** `acct.link/two-things`, level 2, when the customer pays exactly what the bonuses cost (seed 86, 4 of 300 draws). The new text says "Cash ends where it started".
- **"It was paid for, or will be, before it sells" (certain).** `acct.wc/in-or-out`, the reason for goods in the warehouse. Our own lesson has the supermarket that sells its milk in two days and pays the dairy in thirty.
- **"Only net income and dividends go through retained earnings" (likely).** `acct.bs/retained`, level 2, the rule and a hint. Shares that are bought back and canceled can come off retained earnings too. The question says that these are kept as treasury stock, so the answer is right, and only the general rule is too wide.
- **"If nobody has delivered or paid yet, it stays off the balance sheet" (likely).** `acct.bs/sort`, level 3, the sentence to say. Two cards of the same pool break it: a declared dividend, and a lawsuit that the company expects to lose, are liabilities before anybody is paid. The new text says it only about things that the company has agreed to.
- **Pensions (likely).** `acct.bs/sort`, level 2. The balance sheet shows the promise less what the pension fund already holds, and the card says nothing about the fund.
- **"Unfinished goods are inventory too" (likely).** `acct.wc/in-or-out`, on parts that wait to be built into machines. Those are raw materials. Unfinished goods are the next kind, and interviewers ask for the three kinds by name.
- **Before or after tax (likely).** Lesson `acct.wc`, step 5. The text says that Montrose earns 6% before tax, and the line "Profit in the fifth year" shows the number after tax.

## Worth adding, and no mistake

- Lesson `acct.link`: the follow-up that comes next in a real interview, "What if only the books change and the tax return does not?" Cash does not move, and the deferred tax liability takes the difference. Question `acct.da-04` has it.
- Lesson `acct.is`, step 3, says that depreciation is hidden inside other lines. For years that begin after December 15, 2026, a note has to show how much depreciation is inside each cost line of a public company ([ASU 2024-03](https://dart.deloitte.com/USDART/home/publications/deloitte/accounting-spotlight/2025/asu-2024-03-faq-disaggregation-income-statement-expense)). For most companies the first such report comes out in early 2028.

## How the swaps were tried

I built a copy of the drills and lessons with all 45 swaps in my scratch folder and drew every drill of my part 200 times at every level. The general checks on wording, sums and notes (`test/helpers/task.ts` and `test/learn/lesson-check.ts`) find nothing, no drill runs out of tries, and at least 38 of 40 draws are different. Answers change only in `is/up-and-down`, `is/build`, `wc/days` level 3 and `accrual/this-year` level 3. I also replayed the table "worked out on paper" and the sorting keys from `test/drills/acct.test.ts` on the copy. One line of my part changes, `wc/days` level 3, from 89 to 103. I did not run the test suite.

## How much was checked, and what was not

- Checked: all seven lessons with every question, every drill at every level at seed 7, level 3 of nearly all number drills at further seeds, every card in the pools, both kinds of notes, all sources of the seven skills to the end, and the interview questions of the same skills where a lesson or drill says the same thing.
- Also checked: the "Walk me through the three statements" drills that are filed under these skills. I worked out net income, the three parts of the cash flow statement, the change in cash and total assets for all 63 stages before I looked. All of them match, and I found nothing wrong in their reasons and notes. They come from `src/finance/events`, which review R1 covered.
- Looked for by a program, over at least 250 draws of every drill: minus signs and zeros inside sentences, one and many, "a" and "an", double words, and sentences that compare two numbers which can come out the other way round.
- From memory, because the budget for reading web pages ran out: the rules on canceled shares (ASC 505-30-30) and on the funded status of pensions (ASC 715-30-25). I am sure of both, and both findings are marked "likely". Search shows where to check them, and I have not opened these pages: Deloitte on [retired shares](https://dart.deloitte.com/USDART/home/codification/liabilities/asc480-10/roadmap-distinguishing-liabilities-from-equity/chapter-10-equity-transactions-disclosures/10-4-repurchases-reissuances-retirements-common) and on the [funded status](https://dart.deloitte.com/USDART/home/codification/expenses/71x/asc715-30/deloitte-guidance/715-30-25-recognition-deloitte-guidance/recognition-a-plan-s-funded-status).
- Not checked: how the screens look on a phone, and the test suite, which I was asked not to run.
