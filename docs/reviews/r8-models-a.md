# R8, part MODELS-A: the 14 spreadsheet models of `acct`, `val` and `ev`

What was checked: `acct.days`, `acct.waterfall`, `acct.add-backs`, `acct.one-year`, `acct.sweep`, `acct.old-loss`, `acct.five-years`, `acct.unbalanced`, `val.comps`, `val.comps-mistakes`, `val.last-twelve`, `val.cross-check`, `val.football` and `ev.share-price`. I built each one in Python from its page and its steps alone and wrote my numbers down before I opened the answers. **Every cell agrees, in all 14.** I found the nine planted mistakes in the two broken models before looking, and no others. So nothing below is about a wrong formula. It is about sentences that do not fit the numbers of another draw, stories that could not be real, and places where the page does not say which number it wants.

The exact words to swap are in `.tmp/review/r8-models-a/fixes.json` (42 swaps). Only three of them move numbers, all in `acct.one-year`. "Certain" means that a sum, a source or our own code settles it. "Likely" means that a careful interviewer would object. Matters of taste are left out.

## Would teach something wrong

### 1. A rumor that doubles a stock (certain)

- **Where:** `val.comps`, the note, step 2 and the answer to say aloud. One of the seven peers stands far above the rest, because "there is talk that somebody is about to buy it, and its stock already knows".
- **What is wrong:** That company stands 6 to 8 turns above the middle of the group. For that its stock has to rise by 72% to 225% on talk alone, and by 113% in the middle case (600 draws). Even if it was the most expensive of the group before, the rise is 43% to 112%.
- **How I know:** [Research on merger rumors](https://conference.nber.org/conf_papers/f72667/f72667.pdf) finds a rise of about 4% on average on the day. Our own `ma.public-01` has a stock that rises 20% on rumors, and quotes a study of 5,646 US deals in which the average premium of a real bid was 36%. In our own `val.comps-10` an offer of 35% takes a peer from 10x to 12.6x. Review R3 took the same claim out of `val.comps-03` (finding 7).
- **What is right:** A company that is really in another business can stand that high. The swaps say that most of its profit comes from software. Every number stays as it is, and the lesson about averages and medians does too. The other way is a smaller gap, which moves numbers, two limits in `test/content/models/value.test.ts` and the words "by a full turn".

### 2. A partial cash sweep that takes the same dollars twice (certain)

- **Where:** `acct.sweep`, whenever the lenders' share is 75% or 50%, which is in 73% of the draws. Also the answer to say aloud: "A share of it is swept to the lenders."
- **What is wrong:** The page takes a share of all cash above the minimum, every year. So the cash that the lenders left to the company in 2027 is swept again in 2028, 2029 and 2030. Loan contracts take a share of one fiscal year's cash flow. What the company was allowed to keep stays its own.
- **How I know:** Our own buyout engine does it the contract's way on purpose: `src/finance/lbo/run.ts`, line 104, and `docs/reports/f3.md`, "a share of this year's spare cash only". Two contracts on file with the SEC define excess cash flow for a period, as EBITDA less charges, taxes and capital spending ([one](https://www.sec.gov/Archives/edgar/data/785557/000162828019007957/creditagreement-dlhhol.htm)), and fiscal year by fiscal year ([the other](https://www.sec.gov/Archives/edgar/data/1354327/000119312519285942/d797222dex101.htm)). I ran both rules over the 1,099 draws with a partial sweep. The loan in 2030 is higher under the contract's rule in every one, by $22m or 15% in the middle case.
- **What is right:** The swaps add two sentences after step 5 that say what this page does and what contracts do, and correct the spoken answer. The deeper repair is the formula: with a share below 100%, spare cash is this year's cash flow less the required payment, without the opening cash. That moves numbers, the words of step 3 and the test in `acct.test.ts`.

### 3. A lot of interest, and no word about the limit on deducting it (certain)

- **Where:** `acct.sweep`, step 1.
- **What is wrong:** Interest is above 30% of EBITDA in 674 of 1,500 draws (45%), up to 38.6%. The page deducts all of it and says nothing. The handbook asks for a sentence in that case.
- **What is right:** The sentence that `src/drills/lbo/paper.ts` already uses, in those draws only. The other models of my part stay below 30%, apart from about one draw in 10,000 of `acct.one-year`.

### 4. An offer near the bottom, praised as beyond reproach (certain)

- **Where:** `val.football`, after step 5: "Past deals were done at 9.5x to 12x, so nobody can say that the client is stealing it."
- **What is wrong:** The offer stands at 10x on that page. In all 600 draws it sits in the lowest quarter of the range of past deals, 12% to 24% of the way up. That is the first thing the other board would hold against it.
- **What is right:** "The offer is inside that range and near the bottom of it. Larkmoor's board will point that out."

### 5. The rumor's effect on the average is not the number we print (certain)

- **Where:** `val.comps`, after step 3: "One rumor moved the average by 0.9 turns and hardly touched the median."
- **What is wrong:** The number is the average less the median. What one company does to the average is the average with it less the average without it, which is 1.0 on that page. Over 600 draws the real effect is 0.9 to 1.2 turns and we print 0.4 to 1.1. It is off by 0.3 or more in 44% of the draws. The median moves by up to 0.5 turns, which is more than "hardly".
- **What is right:** The swap works out both effects and prints both.

### 6. What we say about the receivables mistake is untrue in most draws (certain)

- **Where:** `acct.unbalanced`, the text when the wrong sign on receivables is found: "Cash was too high by twice the increase, and it stayed too high in every later year."
- **What is wrong:** While the revolver is drawn, extra cash flow pays it down and cash stays at the minimum. In 167 of 297 draws with this mistake the cash of that year does not move at all. On the first page cash is $25m before and after, and the revolver is $28.1m too low.
- **What is right:** Cash flow was too high by twice the increase, so the revolver looked smaller or cash larger, and the check stayed off by that amount.

### 7. Hints that point to a year that is not there (certain)

- **Where:** `acct.unbalanced`, the hints for payables ("come down in the next") and for total assets ("a year later the jump is gone again"), and what is said when payables are found.
- **What is wrong:** The mistake can sit in 2031, the last column. That is so in 100 of 402 draws for payables and in 66 of 291 for total assets. The student then looks for something that the page does not have.
- **What is right:** Both hints and the sentence change when the year is 2031.

### 8. Two numbers that argue against their own sentence (certain)

- **Where:** `val.football`, after step 1: "Past deals start at $1,710m, and the peers end at $1,881m. […] so deals sit higher."
- **What is wrong:** The peers end 7% to 10% above where the deals start, in all 600 draws. Read alone, the two numbers say the opposite.
- **What is right:** Compare the two upper ends: "Past deals go up to $2,160m, and the peers only to $1,881m."

### 9. "The accounts never show it" (certain)

- **Where:** `acct.old-loss`, the last sentence, about the tax that the old loss saves.
- **What is wrong:** Step 5 of the same model tells the student to put deferred tax on the cash flow statement. That line is where the accounts show it, and so does the deferred tax asset. Only net income does not.
- **What is right:** "Net income shows none of it. The cash flow statement does, as deferred tax, and the deferred tax asset shrinks as the loss is used."

### 10. The empty account (certain)

- **Where:** `acct.sweep`, after step 3: without the minimum "the company would open the next year with an empty account".
- **What is wrong:** That is true only when the lenders take 100%. In three of four draws a part of the cash stays, as step 5 says itself.
- **What is right:** The swap keeps the sentence for 100% and has another one for the rest.

### 11. Depreciation that does not add up in the sentence (certain)

- **Where:** `acct.waterfall`, after step 4: the old equipment "takes $7m with it, so depreciation is $16m after $20m the year before".
- **What is wrong:** 20 less 7 is 13. The new purchases of that year add 3, and the sentence leaves them out. In 524 of 600 draws the sum does not come out as told. In 17 the two offset each other, and the student reads "depreciation is $24m after $24m the year before. A percentage of sales would have missed that."
- **What is right:** The swap names every part that moves. It adds up for all 405 combinations that the model can draw.

### 12. A reason that argues against its own answer (certain)

- **Where:** `acct.add-backs`, the "brand refresh" every other year: "half of it belongs in every year. It is not a one-off."
- **What is wrong:** The answer is 0. If half belongs in every year, the other half should be added back, because 2026 carries all of it. The sentence also begins with "It" right after the reason for another item, so nobody can tell what comes back.
- **What is right:** A cost that comes back every other year is a cost of running the business, and half is the most that anybody could argue for.

## The page does not say which number it wants

### 13. 365 days (certain)

- **Where:** `acct.five-years`, which has no hints, and `acct.days`, step 1, where only a hint says it.
- **What is wrong:** Banks use both 360 and 365 days. With 360 every balance that runs on days comes out 1.4% off, and the marking allows 0.5% at most.
- **What is right:** Say it in the note of the test and in the step of the lab.

### 14. A minus that only a hint asks for (certain)

- **Where:** `acct.waterfall`, step 4. The page has two rows called "Depreciation". The first wants 11.0 and the second -11.0.
- **What is wrong:** Somebody who writes 11.0 in the second row and takes it off gets every balance right, and all five cells of the row are marked wrong.
- **What is right:** "Write what wore out as a minus."

### 15. Two ways to work out a percentile (certain)

- **Where:** `val.comps`, step 3.
- **What is wrong:** Our sheet also knows QUARTILE.EXC, which gives 12.4x where we want 12.0x. Only a hint names the function we mean. The note of `val.cross-check` does say it.
- **What is right:** Name QUARTILE in the step.

### 16. Which EBITDA (likely)

- **Where:** `val.last-twelve`, the lines "Value to EBITDA of 2025" and "Value to EBITDA, last twelve months".
- **What is wrong:** The page has two EBITDA numbers for these months, as reported and adjusted. With the reported one the answer is 9.7x and not 9.0x. The two lines on margins above say "adjusted", and these do not.
- **What is right:** Put "adjusted" into both labels.

### 17. A lawsuit with no year of payment (likely)

- **Where:** `acct.add-backs`, "One lawsuit from 2019, settled and paid".
- **What is wrong:** The list corrects the accounts of 2026. A case from 2019 may have been paid years ago, and then there is nothing in 2026 to add back. A careful student would type 0 and be marked wrong.
- **What is right:** "A lawsuit from 2019, settled and paid in 2026".

### 18. Net income next to preferred stock (likely)

- **Where:** `ev.share-price`, "Net income, last twelve months".
- **What is wrong:** The company has preferred stock and a minority interest. Equity value belongs to the common shareholders, so the profit under it has to be what is left after the other two are paid. The label does not say so.
- **What is right:** "Net income to common shareholders, last twelve months". No number changes.

## Numbers that could not be real

### 19. A bakery that ends the year with less than no cash (certain, rare)

- **Where:** `acct.one-year`. At seed 237 the answer says that Pell Street "ends 2027 with -$2.5m of cash".
- **How I know:** It happens in about one draw of 800. The test looks at 40 seeds and misses it.
- **What is right:** $10m more cash at the start. After that it is about three in a million. This moves cash, retained earnings and both totals.

### 20. Seven weeks of bread on the shelf (likely)

- **Where:** `acct.one-year`, 44 to 60 days of inventory for a company that bakes bread for schools and hospitals.
- **How I know:** The largest listed bread baker in the US had [$171.9m of inventories at the end of 2024](https://www.sec.gov/Archives/edgar/data/1128928/000119312525269546/flo-20251004.htm) on [$2,577m of production costs](https://www.sec.gov/Archives/edgar/data/1128928/000095017025015852/flo-ex99_1.htm). That is 24 days, with the flour and the packaging.
- **What is right:** 16 to 32 days, together with a little more equipment so that opening retained earnings stay above zero. Both move numbers. I ran the model with the three changes in a scratch copy, and the limits in `acct.test.ts` hold on its 40 seeds.
- **Left alone:** The bakery earns 15% to 25% of revenue as EBITDA. The same large baker reports 10.6%. The test allows 12% to 27%, so somebody chose this on purpose.

## Small things in the words

- **"The DCF say it is too little" (certain).** `val.football`, step 4. In 140 of 600 draws the DCF is one of the two ends, and the verb is wrong.
- **"Last year's EBITDA" (certain).** `val.football`, the answer. The multiple is on the last twelve months, and `val.last-twelve` is there to teach that the two are different.
- **"Restricted stock has no exercise price" (certain).** `ev.share-price`, step 3, first hint. The page has restricted stock units. Restricted stock itself is issued already and is in the share count on the cover of a filing.
- **The whole rent or the missing part (likely).** `acct.add-backs`, "Rent the owner's building should be charging". The founder charges some rent already, so only the shortfall comes off, just as only the difference counts for the founder's pay. The label sounds like the whole rent. "Rent below the market on the owner's building" is what the spoken answer says.
- **The old price is missing (likely).** `val.comps-mistakes`. Dana asks what the mistakes do to the price per share, because she has to call the client. The answer gives the new price and not the old one. The swap says both ($52.28 and $35.75 on the first page), as `acct.unbalanced` does.
- **The money the owner cannot find (likely).** `acct.days`, after step 3. The owner complains today, and the sum in the sentence leaves in 2027 to 2029. The cell for 2026 has the part that is already gone.
- **The same twelve months for everybody (likely).** `val.last-twelve`, after step 5. The rivals are brought to December 2026, and the company we value stays at September. One sentence should say so.
- **Three spoken answers that go too far (likely).** `acct.old-loss`: an unused loss is an asset only if the company will probably earn enough to use it, and our own `acct.tax-02` asks for that condition. `acct.waterfall`: a company that spends more than it depreciates may be paying higher prices for the same equipment and not growing. `acct.days`: a growing company does not always use cash, and our own questions on `acct.wc` have one that gets cash from growth.

## How the swaps were tried

I put all 42 swaps into the models in memory, without touching a file under `src`, and drew each of the 14 models 400 times. The rules on wording find nothing. The longest text has 72 words (75 are allowed), the spoken answers have 78 to 91 (95 are allowed), every finished model is marked right, and every planted mistake still shows. A patched scratch copy passes the type check. No other test or script holds on to a sentence or a number that changes. I did not run the test suite.

## How much was checked, and what was not

- Checked: every cell of the first page of all 14 models, all hints, the sentences after each step, both spoken and written answers, and the sources to the end. Sentences that depend on the numbers were compared with 400 to 3,000 other draws of each model, by a program.
- Looked for and found in order: the links between the three statements, interest on the opening balance everywhere, the 80% limit on old losses, the order of repayments, the treasury stock method today and at the offer, the bridge, and the weights for odd year ends.
- Not found: a source for the usual share in a cash sweep. The budget for reading web pages ran out several times. Neither contract showed me the clause with the percentage, only the definitions.
- Not checked: how the pages look on a phone or a laptop, and the marking of half-right answers beyond the signs and the percentiles named above.
