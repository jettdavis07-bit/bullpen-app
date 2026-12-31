# r8-ma: the merger lessons and drills, checked blind

Checked on December 30 and 31, 2026: the seven merger lessons and the 48 merger drills, first without their answers and then against the sources. Most serious first. Every place that can be fixed by swapping text is also in `.tmp/review/r8-ma/fixes.json`. These fixes touch a **prompt**: `ma.synergy/who-gains` level 2 (finding 3), `ma.accretion/one-page`, `ma.process/peg` level 2 and step 5 of the lesson `ma.synergy` (finding 14), `ma.process/claim` (finding 15) and `ma.synergy/believe` (finding 26). One more changes the label of an answer: `ma.synergy/worth` (finding 7). One changes a line in the table under a prompt: `ma.process/cut` (finding 16). One leaves out draws of `ma.process/claim` whose loss lands exactly on the limit (finding 6), so a few draws of that drill get other numbers. Four fixes change how exact an answer has to be (finding 1). No other fix changes a number.

No wrong number was found. All of my own answers agreed with the printed ones. Finding 1 is about the marking, which takes some wrong answers for right ones. The others are about sentences: rules that say something else than they mean, and words that are too strong for a room with a skeptical banker in it.

## Certain

**1. Three drills at level 3 say "Right." to the very mistake that they are about.**
The marking accepts anything within half a percent of the answer. On a large number that is more than the amount a student forgets. So the app takes the mistake for the right answer, and it drops the note on it without a word. The mistakes were typed into the app’s own marking, 3,000 draws of each drill:

- `ma.ppa/one-sheet`, the equity. A student who forgets that the bill for advice comes off equity is marked right in 51% of the draws (typed $1,850m, the answer is $1,845m). The two sides of that balance sheet are $5m apart, and the app says "Right."
- `ma.process/cut`, the fair price. A student who leaves out what is paid once is marked right in 47% (typed $210m, the answer is $209.40m).
- `ma.process/peg`, both prices. A student who takes the band off the difference is marked right in 46% (typed $368m, the answer is $369m). One who counts a difference that lies inside the band is marked right in 23% (typed $361m, the answer is $360m).

The fixes give these four answers a narrower margin: half a million in `ma.ppa/one-sheet` and `ma.process/peg`, and $0.06m in `ma.process/cut`. The answers are whole numbers there, or have two decimals at most, in all of 20,000 draws, so a student who is right stays right. With the fixes in memory, none of these mistakes is accepted any more, and every right answer still is. The same thing happens in 5% to 8% of the draws of `ma.synergy/who-gains` level 2, `ma.process/offers` level 3 and `ma.structure/taxed` level 3. That is rare enough to leave alone. All topics share this marking. The last section of this review says where the same thing happens in the others.

**2. `ma.ppa/goodwill`, levels 2 and 3, the rule at the end.**
It says: "Goodwill is the price less everything the buyer can name, at what it is worth, less everything the target owes." Read word by word, that is the price minus the assets minus the debts. A student who follows it takes the deferred tax off goodwill, when it has to go on. That is the very mistake that the notes of the same drill warn about ("Deferred tax is a liability, so it comes off", meaning off what the buyer gets). Right: goodwill is the price less what the buyer gets, and what the buyer gets is everything it can name, after taking off what the target owes. Read literally, the rule comes out too low by twice the debts and the deferred tax.

**3. `ma.synergy/who-gains`, levels 2 and 3, whenever the premium is larger than the gain.**
That is about one draw in five (103 of 500 at level 2 and 111 of 500 at level 3). The numbers are right, but the words around them were written for a buyer who gains. At level 2 the sentence to say becomes "the buyer keeps -$40m, if it arrives", and it ends with "The more sure the buyer is of the gain, the more it should pay in cash." In those draws the buyer loses even if every dollar arrives, and shares only pass a part of the loss to the sellers. So the answer is that the premium is too high. Step 2 says that "the rest of the gain stays with the buyer", and there is no rest. The note on the first mistake says that the sellers got "a part of that", and they got more than all of it. At level 3 the sentence says "-$60m if it works, and a loss of $300m if it does not". Its first step gives the buyer "the rest" too. Level 2 also never tells the student how to write a loss, and level 3 does. The fixes give these draws their own words. One of them adds "Write a loss with a minus." to the **prompt** of level 2.

**4. `ma.structure/taxed`, level 3, the last step.**
It says: "The buyer would get deductions for the extra price. At 10% they are worth about $61m today, less than the $120m it would have to add." The $61m is the worth of deductions on the whole price above the old tax value of the assets ($480m over 15 years, at 25% tax and 10%). Deductions on the extra $120m alone would be worth about $15m. The number is the right one to compare with. The sentence names the wrong base and does not say over how many years, so a student who works it out again gets another answer. The interview question `ma.structure-05` says it correctly ("Deducted over 15 years, the $133m saves about $2.2m of tax a year").

**5. `ma.ppa/named`, level 3, the answer and the sentence to say.**
The appraiser and the finance team split the same price in two ways, and the drill answers: "The finance team’s version shows $36m more net income each year". That holds only while both lists are being written off. The finance team's list always lasts longer in this drill, here 15 years against 5. From year 6 on the appraiser's version has nothing left to write off, and the finance team's version shows $9m less a year for the next ten years. So "each year" is wrong for the later years in every draw, and the sentence to say has the same words ("net income is $36m a year higher"). The next question in the room is "For how long?". The fixes say for how many years it is higher, and that it is lower after that.

**6. `ma.process/claim`, levels 2 and 3, when the loss lands exactly on the limit.**
In about one draw in fifteen at level 2 (1,310 of 20,000) the part of the loss that counts is exactly the most that the seller can owe. The numbers in the cells are right and the words are not: "$19.8m - $2.2m = $17.6m", and then "That is below $17.6m, so the seller pays all of it." In some of these draws the computer carries a tiny rounding error, and the same step says "more than $15.2m" about $15.2m. At level 3 one of the two versions lands on the limit in about one draw in twelve (1,717 of 20,000). Then it says "Both are below $13m" about a loss of $13m, or that only version two reaches the limit when both do, and now and then "that one line is worth $0m in this case". The simplest cure is to leave those draws out, and the fix does that in the two lines that choose the numbers. Tried in memory: no draw lands on the limit any more, the drill never runs out of numbers, and the two draws that the tests check by hand stay the same.

**7. `ma.synergy/worth`, level 1, the label of the last answer.**
The label is "Less the cost of getting them", and the answer it wants is what is left after the cost: $505m in the first draw. A line that begins with "Less" is usually the amount that comes off. The DCF drills of this app use it that way ("Less: tax on EBIT" wants the tax), and the interview question `ma.synergy-03` has the very same words in its table, next to ($25m), which is the cost. A student who reads the label like that types the cost, $45m, and is marked wrong without a note. The fix calls it "What is left after the cost of getting them".

**8. `ma.structure/ratio`, level 3, the rule at the end.**
It says of collars in general: "Inside it the value is fixed, and outside it the number of shares is." That is one of two common kinds, the one this drill uses. In the other, the number of shares is fixed inside the two prices, and the value is held outside them. A student who gives this rule for "What is a collar?" and is then shown the other kind has no reply. The card for "Collar" in `ma.structure/tools` says the same thing ("The value stays set as long as the buyer’s stock stays between two prices"). The glossary has it right: limits on "how far the price or the number of shares may change". Sources: [a law firm on exchange ratios](https://www.freshfields.com/en/our-thinking/blogs/a-fresh-take/acquiror-stock-as-consideration-approaches-to-exchange-ratios-102mi50), which describes both, and [a training site that shows both with numbers](https://breakingintowallstreet.com/kb/ma-and-merger-models/exchange-ratios-in-ma-deals-fixed-floating-and-collars).

**9. Lesson `ma.public`, step 6, the text after the goal.**
"No buyer does that on purpose, so it stops below the line and talks to the board." One did. In December 2008 a holder bought through a line of 4.99% on purpose, the pill went off, and the Delaware courts upheld it. It is the best known case there is about pills going off, so it is what a banker would say back. "Hardly any buyer" is right and just as short. Sources: [the ruling](https://law.justia.com/cases/delaware/supreme-court/2010/144650.html) and [a summary that says it was intentional](https://corpgov.law.harvard.edu/2010/04/11/delaware-ruling-reinforces-validity-of-the-poison-pill/). The glossary says "almost never goes off", which is right. The interview question `ma.public-04` has the same sentence as the lesson in its long answer ("No buyer sets one off on purpose"), so the list of fixes changes both.

**10. `ma.public/road`, level 1, the card "The papers go to the regulators and to the shareholders".**
Its reason is: "They describe a deal that is signed. There is nothing to file before that." The antitrust filing may be made on a signed letter of intent or an agreement in principle, before there is a contract, and some buyers do it to start the clock. Source: [16 CFR 803.5(b)](https://www.law.cornell.edu/cfr/text/16/803.5). The order of the drill is still the usual one, so only the sentence has to change.

**11. `ma.ppa/named`, level 2, the note on answering 0.**
It says: "Goodwill is never written off year by year, but this is." Private companies in the US may choose to write goodwill off in equal parts over ten years or less. The lesson of the same skill is careful about it ("A public company does not write off goodwill this way"), and so are the interview questions. Source: [FASB on the private company alternative](https://storage.fasb.org/FASB%20in%20Focus_PCC-Goodwill_Interest%20Rate%20swaps%201-14.pdf).

**12. `ma.accretion/walk`, level 1, the sentence to say.**
This is the answer to "Walk me through a merger model", and it says: "I add the two net incomes, the savings and those costs, divide by all the shares". Costs are taken off. Adding the interest is one of the mistakes that `ma.accretion/slip` has the student find. The answer also leaves out the yearly write-off of new intangibles, which the interview question `ma.accretion-02` has in its answer to the same question, and which an interviewer asks for next.

**13. Glossary, "Break-up fee", the example.** (Found on the way. It is linked from the lessons.)
"On a $1bn deal the fee is 3%, or $30m. A rival has to beat the price by more than that, because it ends up bearing the fee." The first half of the second sentence is wrong. The shareholders get all of what the rival offers, so an offer of $1.01bn beats $1bn. The fee makes the company cost the rival $30m more than what it offers. The drill `ma.public/fee` and the interview question `ma.public-05` have it right ("so its $54 costs it $55.50").

## Likely

**14. Four places where the page does not say how to write a loss.**
They are `ma.accretion/one-page`, levels 2 and 3 ("Change in EPS"), `ma.process/peg`, level 2 ("Change for working capital"), and step 5 of the lesson `ma.synergy` ("What the buyer’s owners gain or lose"). The answer is below zero in 35% and 41% of the draws of the first two, and in half of the draws of the other two. Apart from these and `ma.synergy/who-gains` (finding 3), every merger drill whose answer can be below zero says how to write it, for example "Write a fall with a minus." Here a student who writes "2%" for a fall of 2% is told "Right size, wrong direction" and does not get the point. At level 3 of `ma.accretion/one-page` there is one thing more. The two interest lines and the write-off of the list are costs in a column that adds up to net income, and nothing says that they want a plus. The DCF drills have a sentence for that ("write every amount as a plus"). The fixes add one short sentence to each **prompt**.

**15. `ma.process/claim`, levels 2 and 3, when the buyer finds "a tax bill from before the sale".**
That is one of the four things that can turn up, so it comes in about one draw in four. The drill then takes off the deductible and holds the rest against the cap. In real US contracts a tax bill from before the sale is the usual exception. The seller covers it from the first dollar, and often up to the whole price. A banker or a lawyer would stop the student right there. The other three losses in the list fit the two limits. The fix puts an expired permit in the place of the tax bill, which changes the **prompt** in those draws and no number. The glossary has the same example under "Indemnification" ("A $2m tax bill from before the sale turns up. The seller covers losses above $0.5m"), and there is a fix for it too. Sources: [a law firm on tax protection](https://www.weil.com/~/media/files/pdfs/feature-tax-protections-with-copy.pdf), which says that such a promise is "almost never" under a deductible, and [another one, with a study of private deals](https://www.goulstonstorrs.com/content/uploads/2020/10/Stand-Alone-Indemnities.pdf), in which 78% of the contracts had a separate promise about taxes.

**16. `ma.process/cut`, levels 2 and 3, the finding "Bonuses of $0.6m for last year have been promised and not paid".**
It can be read two ways, and it comes up in four of ten draws at level 2 and in one of four at level 3. The drill counts it as a bill that is paid once. That is right if last year's costs have the bonuses in them already. But many private companies book a bonus only when they pay it. Then last year's EBITDA is too high by that amount, bonuses come back every year, and the finding belongs with the ones that are multiplied. The line does not say which it is, so a careful student can be marked wrong. The fix says that the cost is booked and that the bill is still open. Source: [an accounting firm on the usual corrections](https://www.bonadio.com/article/common-qoe-adjustments/), which names bonuses among the costs that companies record when they pay them.

**17. Lesson `ma.structure`, step 8, the model answer.**
The seller wants $90m and the buyer will not go above $70m, and the answer says: "The buyer pays about $70m now and up to $20m more." Step 3 of the same lesson has just shown why that does not work when the two disagree about the chances: with the whole limit paid today, the later part takes the buyer above its limit, and the owner counts only a part of the $20m, so the owner does not get to $90m either. The drill `ma.structure/earnout`, level 3, marks exactly these two numbers as mistakes. Better: $70m or a bit less today, and $20m or more later. The marking point of the lesson already says "or a bit less". The interview question `ma.structure-04` uses the simple version too, and there it is fine, because the buyer's limit is explained by what the business earns today.

**18. `ma.process/peg`, level 3, the rule at the end.**
It says: "An average of the year is wrong on almost any day for a business with seasons." A banker who sells companies has a ready reply. Cash and debt are counted on the same day as working capital, and the seller's own cash went into the full shelves. With a yearly average the two cancel, so the seller gets the same total whatever month the deal closes in. With a peg for the month, a seller who closes at the peak has paid for the shelves and gets nothing for them. That is why many contracts use an average of twelve months on purpose, and why advisers disagree. The answer of the drill can stay, because it says who argues for which. The rule should give the student the other side's argument. Sources: [an accounting firm that uses a twelve month average to deal with seasons](https://www.forvismazars.com/ie/en/insights/news-opinions/impact-of-working-capital-on-equity-value-in-m-a) and [an investment bank on which side pushes for which](https://www.lincolninternational.com/private/bridging-the-gap-between-target-and-closing-net-working-capital-in-ma-deals/). The first follow-up of the interview question `ma.process-07` has the same words, so the list of fixes changes both.

**19. Lesson `ma.public`, step 5, what a tender offer is.**
Dana introduces it as the way around a board that said no, and the lesson never says that friendly buyers use it too. The interview question `ma.public-03` is about a friendly buyer who picks one for its speed, and it names "Thinking that a tender offer means a hostile deal" as the mistake to avoid. A student who has only done the lesson walks into it. One short sentence fixes it.

**20. `ma.rules/two-pes`, level 1, the sentence to say.**
"Anything we can buy with stock for less than that adds to earnings per share, and anything above it takes away." The first question back is "Always?". The rule holds before savings and before the write-off of new intangibles, and the drill `ma.rules/breaker` of the same skill is about exactly those cases. Four words in front and the student is safe.

**21. Lesson `ma.public`, the last line.**
"After an offer, a stock trades between its price with the deal and its price without it, and that shows the odds." Step 2 of the same lesson says that the stock trades above the offer when investors expect a better one. "Usually" is missing.

**22. `ma.ppa/named`, level 2, the sentence to say.**
"Goodwill just sits there, but this is written off." Said to an interviewer, "just sits there" invites the question whether goodwill is really never touched. It is tested for a fall in value at least once a year. One word more and the student is ahead of the question.

**23. `ma.structure/taxed`, level 3, the sentence to say.**
"That is why corporations usually sell shares." The corporation is what is being sold. Its owners sell the shares, and that is the whole point of the drill.

**24. Glossary, "White knight", the last line.** (Found on the way, like finding 13.)
"The company still gets sold, so it changes who the new owner is and nothing more." The example right above it says that the second buyer pays $53 a share in place of $50 and keeps the managers. The point worth making is the first half: a board that wants to stay independent needs another defense.

## Taste

**25. `ma.structure/tools`, the card "Regulators may take a year and then say no".**
The reason for the reverse break-up fee is "if the deal fails for a reason on the buyer’s side". A regulator who says no is not plainly on the buyer's side, and that is the case on the card. It is clearer to name the two usual cases: the regulators stop the deal, or the buyer's money does not come.

**26. `ma.synergy/believe`, level 2, the prompt.**
"One line cannot be right." That is strictly true only when the odd line is the computer systems, which would save more than they cost. A large buyer does sometimes close nearly all of a small target's head office. The title of the drill says "hard to believe", and the reasons are written for that. The fix changes the **prompt**.

**27. `ma.process/claim`, level 2, the sentence to say, when the loss is below the deductible.**
It says "so it pays, inside the limits" and then "so the seller owes nothing", in about one draw in 45. One small word makes the two fit.

**28. `ma.structure/ratio`, level 1, the note on dividing.**
About one draw in six prints "of a Ibis share", "of a Elgin share" or the like. The words of the prompt ("of its own shares") are right for every name.

## What was checked

All seven lessons, every step, and all 48 drills at every level were answered before looking (seed 7). Every answer agreed with the printed one. After that:

- 3,720 more draws, which is 40 of every drill and level. Their 12,912 printed sums were worked out again in code, and all are right. 93,000 draws were searched for odd signs, zeros and wrong plurals.
- Each lesson with 30 sets of numbers. All 1,140 printed sums are right, and the sentences that change with the numbers fit them.
- All 1,487 positions of the sliders in the lessons. The sentences, goals and hints fit every position.
- 366 notes on mistakes, from one draw of every drill with numbers. The mistake that each note describes was written out as a sum, and it gives the printed number every time. The notes that show up only in other draws were read and fit too.
- The sentences that say one number is above or below another (19 kinds of them), over 186,000 draws, and the wording that depends on which side is larger, over 5,000 draws each of 34 drills and levels. This is how finding 6 turned up, and nothing else did.
- A student who works with the numbers as they are printed, rounded, over 27,900 draws of the drills and 11,200 of the questions in the lessons. The app accepts every answer that this gives. All 219 labels next to the answers were read once more, and wherever an answer can be below zero, the page was searched for how to write it. This gave findings 7 and 14.
- Every known mistake, typed into the app’s own marking over 3,000 draws of every drill and level, to see whether it is taken for the right answer. This gave finding 1.
- Every card and its reason, every rule and hint, and every version of the spoken lines. The 51 interview questions of the same skills were read next to them.

Looked up and found right: the first wait for an antitrust filing (30 days, 15 for a cash tender offer), the 20 business days of a tender offer and the 10 that are allowed for some friendly cash offers since April 2026, the 15 years for deducting what a buyer paid above the old tax values, the usual size of a break-up fee, and that both sides have to agree before a purchase of shares is taxed like a purchase of assets.

Not in these lessons and drills, so not checked: the dollar threshold and the fees of the antitrust filing, the deadlines for 8-K, 13D and 13G, the limit on using a target's old tax losses, and section 336(e). Appraisal rights are only in the interview question `ma.public-03`.

How the fixes were tried: all of them were put in place in memory only, and the repository's own checks of wording and sums were run over 5,580 draws, the seven lessons, the merger glossary and the two question files that change. They reported nothing, and they did report the mistakes that were planted to test them. No test looks for words that a fix takes away, and the draws of `ma.process/claim` that a test checks by hand stay the same. The test suite itself was not run, because this review is not allowed to, so run it after the fixes go in.

Not done: `cards-answers.txt` was not opened, because the cards were compared through the sources, where the bin and the reason stand next to each other.

## Outside this part

The marking test of finding 1 was also run over the drills of all other topics, 600 draws of every drill and level. In 17 places a known mistake is marked right in one draw of ten or more.

- With the usual margin of half a percent: `acct.debt/table` level 2 (the part of a payment that goes to the loan, 83% of the draws), `acct.debt/pik` level 2 (52%), `ev.diluted/offer` level 2 (44%), `acct.debt/average` level 3 (24%) and `lbo.exit/recap` level 3 (21%).
- With a wider margin that the drill sets itself, probably because the student works it out in the head: `lbo.returns/late` level 1 (87%), `lbo.paper/cash` level 3 (49%), `lbo.paper/whole` level 2 (44%), `lbo.debt/pik` level 1 (39%) and `math.cagr/doubling` level 2 (36%).

These drills were not looked at one by one, and there are no fixes for them in the list. The first group is the one to look at first. The whole list, with an example for each, is in `.tmp/blind/ma/swallowed-all-600.txt`.
