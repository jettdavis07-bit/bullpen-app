# Blind check of the capital markets and restructuring lessons and drills (r8-mkts)

Skills: `mkts.bonds`, `mkts.credit`, `mkts.debt`, `mkts.equity`, `mkts.macro`, `mkts.rx`. I answered every lesson and every printed drill before I opened the answers. No number was wrong. What I found is in the sentences.

The texts to swap are in `.tmp/review/r8-mkts/fixes.json`.

## Certain

### 1. The company is not paid the evening before an IPO starts trading

Where: lesson `mkts.equity`, step 2 (solution) and the card to keep. Question `mkts.equity-03` says it too, in the full answer and in the reply to the second choice.

What it says now: "The company is paid the evening before trading starts."

What is wrong: only the price is settled the evening before. The money arrives at the closing, which is normally one business day after the first day of trading. A student who says "they were paid the night before" to somebody from an equity capital markets desk will be corrected.

What is right: the company sells its shares the evening before, at one fixed price. The cash comes about a day after trading starts, and it is still the same price a share. The point of the step (the jump belongs to the buyers) stays true.

How I know: one large IPO of December 2025 was priced on the evening of December 16, traded on December 17 and closed on December 18 ([press release](https://investor.andersen.com/news-events/investor-press-releases/detail/244/andersen-announces-pricing-of-initial-public-offering)). One of November 2026 was priced on November 12, traded on November 13 and closed on Monday, November 16 ([press release](https://www.morningstar.com/news/business-wire/20261112546569/vvardis-announces-pricing-of-initial-public-offering)). The rule is one business day, or two for deals priced after 4:30 p.m. ([SEC guide](https://www.sec.gov/investment/settlement-cycle-small-entity-compliance-guide-15c6-1-15c6-2-204-2)).

### 2. The judge needs one group that said yes

Where: drill `mkts.rx/vote`, level 2, the sentence to say.

What it says now: "If one group says no, the judge can still approve the plan, but then nobody behind that group may get anything until it is paid in full."

What is wrong: the first condition is missing. At least one group whose rights the plan changes has to have accepted it. Without such a group there is nothing the judge can do. This is the standard follow-up in a restructuring interview, and the word for it, cramdown, does not occur anywhere in the app, not even in the glossary.

How I know: [11 U.S.C. 1129(a)(10) and (b)](https://www.law.cornell.edu/uscode/text/11/1129).

### 3. Costs of the case "before anybody in the line"

Where: lesson `mkts.rx`, the number step, and the rule under the restructuring drills (`LINE` in `src/drills/mkts/rx.ts`).

What is wrong: by law the costs of a case rank behind a lender's claim on its collateral. They are paid first in practice because the lenders agree to a set amount, called a carve-out. Question `mkts.rx-01` says exactly that, so lesson and question contradict each other. Drill `mkts.rx/line` level 3 gets it right: there the costs come out of what the lender has no claim on.

What is right: keep the arithmetic and add one sentence with the reason.

How I know: the US Supreme Court in [Hartford Underwriters v. Union Planters (2000)](https://www.law.cornell.edu/supremecourt/text/99-409) says that administrative expenses do not have priority over secured claims, and calls section 506(c) an exception that only the trustee can use.

### 4. The macro lesson lends up to ten times EBITDA without a word

Where: lesson `mkts.macro`, step 5.

What is wrong: the amount comes from interest cover alone. In 5 of the 16 possible draws the answer before the rise is 8 times EBITDA or more, and the worst is $800m on EBITDA of $80m. No lender to an ordinary company does that, and an interviewer would stop the student there. Question `mkts.macro-01` has the missing sentence: lenders often stop at four to six times.

What is right: use cover of 2.5 or 3 and change the last pair of numbers to $42m at 7% and 10%, or add a step about the second limit. Details are in `fixes.json`. Drill `mkts.macro/buyer` has the same gap: about one draw in five at level 2 lends 8 times or more. There I suggest one more sentence at the end, because changing the condition would shift the random draws that the tests hang on.

How I know: debt divided by EBITDA is 1 / (cover x rate). I counted the draws in code.

### 5. "Every US recession since 1960 came after one"

Where: question `mkts.macro-03` (short and full answer), drill `mkts.macro/curve` level 1 (sentence to say when the curve is upside down), lesson `mkts.macro` (a follow-up at the end).

What it says now: "The three-month yield went above the ten-year yield before every US recession since 1960."

What is wrong: one recession too many. Before the recession that began in April 1960 the two came close and did not cross. The nearest month was December 1959, with 4.49% for three months and 4.69% for ten years.

What is right: "since 1969". The recession that began in December 1969 and the seven after it all came after such a curve, and the false alarm of 1967 lies before it, as the question says.

How I know: monthly yields for [three months](https://fred.stlouisfed.org/graph/fredgraph.csv?id=TB3MS&cosd=1959-06-01&coed=1960-12-01) and [ten years](https://fred.stlouisfed.org/graph/fredgraph.csv?id=GS10&cosd=1959-06-01&coed=1960-12-01), and an article of the [New York Fed](https://www.newyorkfed.org/medialibrary/media/research/current_issues/ci12-5.pdf), which says that the curve was at times almost flat before the recessions of the 1950s and early 1960s and has turned over before every one since 1968. The test that lists the figures of this question needs 1969 as well.

### 6. The step from Baa3 to Ba1 is not the one that costs the most

Where: drill `mkts.credit/grade`, level 2, the sentence to say.

What is wrong: in the middle of December 2026 BBB bonds paid about 1.2 points over Treasuries and BB bonds about 2.1 to 2.3, so the step costs about 1 point. The step from B to CCC costs many times as much. Question `mkts.credit-05` is more careful and says only that the step costs more than its neighbors.

What is right: the step matters most, because many buyers have to stop there.

How I know: [spreads by rating, December 2026](https://www.morningstar.com/news/pr-newswire/20261211ne17369/egan-jones-credit-summary-finds-wider-spreads-steady-coverage) and [investment grade, high yield and CCC](https://aktiencheck.de/en/artikel/unternehmensanleihen-usa-spread-101-basispunkte-ccc-risikoaufschlag-auf).

### 7. "A lender has all of the loss and none of the gain"

Where: drill `mkts.credit/two-sides`, the rule under the solution.

What is wrong: the owners lose first, which is why lenders want them to put money in. A card in the same drill says so.

What is right: a lender can lose its money and never gets more than its interest.

### 8. "I need several good ones to make up for it"

Where: drill `mkts.bonds/spread`, level 3, the sentence to say when the bad year was worse than Treasury bonds.

What it says now: "So one bad year costs more than the spread, and I need several good ones to make up for it."

What is wrong: one good year is usually enough. 21 of 40 draws say this sentence. In them the fund ends the bad year 0.2 to 3.5 points behind Treasury bonds. A year with 2% of defaults brings it 1 to 4 points ahead, so it takes less than two years every time, and half a year or less in 12 of the 21. An example: with bonds at 9.5%, Treasury bonds at 5% and 10% of defaults the fund ends half a point behind, and the next ordinary year brings it 3.5 points ahead.

What is right: "and the good years have to make up for it".

How I know: I worked out each of the 21 draws in code.

### 9. "Many funds and insurers may not own anything below it"

Where: drill `mkts.credit/grade`, level 1, the sentence to say.

What is wrong: too strong. Insurers may own high-yield bonds up to a limit. The debt lesson says "little or nothing" and question `mkts.credit-05` says "limited in how much", so the three do not agree.

### 10. A wrong reply in the credit lesson

Where: lesson `mkts.credit`, step 2 ("How far can sales fall before nothing is left?"), the choice "About 64%".

What it says now: "Then EBITDA would be $9m, which is just the interest. The lanes have to be paid for first."

What is wrong: if sales fell by 64%, EBITDA would be -$26m. It is EBITDA that can fall by 64% before it only just pays the interest (from $25m to $9m). The reply to the choice above it, 32%, gets this right.

How I know: 100 x 0.36 x 0.8 - 55 = -26.2.

### 11. "At eight scheduled meetings a year" is out of date from January

Where: question `mkts.macro-02`, short answer.

What it says now: the Fed sets its target range "at eight scheduled meetings a year".

What is wrong: that was true in 2026. The calendar for 2027 has eight meetings too, but the one in October is set aside for a talk about strategy, and no decision on rates is planned there. Seven are left. At the press conference in October 2026 the Fed's chair said that he expects six in 2028.

What is right: "at up to eight scheduled meetings a year". It is true in every one of these years and keeps the number that an interviewer has in mind. This is a small point, and it is the only fact I found that goes out of date with the new year.

How I know: [press release of November 12, 2026](https://www.federalreserve.gov/newsevents/pressreleases/monetary20261112a.htm) and [a report about it](https://finchannel.com/fed-meeting-schedule-sets-seven-rate-setting-sessions-for-2027/141427/americas/america/2026/11/).

### 12. A sum on the screen that does not add up

Where: drill `mkts.bonds/price`, level 2, the second step of the solution.

What it says now: for example "$2 * 3.39 = $6.77".

What is wrong: 2 times 3.39 is 6.78. The $3.39 is rounded and the $6.77 is not. It happens in 138 of the 390 cases that the drill can draw, always by one cent. Nobody is marked wrong for it, but a student who checks the solution by hand will think that something is off.

What is right: show the number with four decimals ("$2 * 3.3872 = $6.77"). No answer changes.

How I know: I had a script work out every sum that a solution shows, from the numbers as they are printed, for 40 draws of every drill and 8 of every lesson. Of about 9,600 sums these were the only ones that do not add up.

## Likely

### 13. Machines "before" interest

Where: drill `mkts.credit/ratios`, level 1 (a step and the sentence to say), and the sort step of lesson `mkts.credit`.

What it says now: "machines have to be replaced before anybody is paid."

What is wrong: interest is a contract and is paid first. A company short of cash delays equipment, and the lesson's own scene shows that. The useful point is that the cash for machines cannot pay interest as well.

### 14. A company with EBITDA of $50m and debt of four times EBITDA called "a BB"

Where: lesson `mkts.debt`, first text and step 2.

What is wrong: rating agencies also look at size. In Moody's scorecards for [packaging](https://ratings.moodys.com/api/rmc-documents/360650), [chemicals](https://ratings.moodys.com/api/rmc-documents/389870) (no longer in use) and [technology hardware](https://ratings.moodys.com/api/rmc-documents/379525) a Ba needs sales of $1.5bn to $2bn or more. Debt of four times EBITDA is the line between Ba and B in the last two, and still a Ba in the first. A family firm with EBITDA of $50m is far too small for a Ba, so a B plus is the best it could hope for. A [comparison of more than 750 US companies](https://qmlsolutions.substack.com/p/rating-realities-a-data-driven-look) in 2025 fits that: the middle company owed 3.5 times EBITDA at BB, and about one turn more at B.

What is right: "a B plus, because it is a small company". The 8% bond fits that rating, and everything else in the lesson stays as it is.

### 15. The lesson's investment-grade bond is too cheap

Where: lesson `mkts.debt`, the table of offers.

What is wrong: 5.5% for ten years is only half a point over the ten-year Treasury, which paid [5.02% on December 22](https://kalkine.com.au/news/economic-news/why-has-the-10-year-us-yield-held-at-502-after-an-encouraging-20-year-auction). The average spread is about 1 point, and a company at the edge of investment grade pays more. The other three rates fit today's market.

What is right: 6%. It is still the cheapest line.

### 16. A few shares for a group that should get nothing

Where: lesson `mkts.rx`, step 6, after the goal.

What is wrong: junior bondholders get shares while the bondholders above them are not paid in full. Step 1 says that this cannot happen. The missing reason is that the group that gives up value has voted for it.

### 17. Cards that fit two answers

- `mkts.rx/seven-eleven` level 1, "Creditors are paid from selling the assets, and nobody gets shares". It also fits a Chapter 11 case that ends in a sale of the company, which `mkts.rx/line` level 2 and question `mkts.rx-03` describe.
- `mkts.debt/product` level 2, "It buys its stock in summer". In American English that is a share buyback. "Goods" is clear.
- `mkts.debt/product` level 2, commercial paper: "pays its suppliers this week and is paid by its customers in two months". A credit line does exactly that, and it can be among the choices.
- `mkts.credit/two-sides`, "Its owners put in $30m so that it can keep its promise to the bank". It can be read as good for both, and the reply does not say why it is not.
- `mkts.debt/loan-or-bond`, "Its price is quoted every day, and anybody at a large fund can buy some". The answer is a bond, and the reply says that bonds are made to be traded. Loans that banks sell to funds trade every day too, $288bn of them in the first quarter of 2026 ([loan trading](https://www.lsta.org/content/secondary-trading-monthly-1q-2026/)). The answer can stay, because the prompt speaks of a loan from banks. The reply should say it, since "loans do not trade" is a mistake in a leveraged finance interview.

### 18. "Its own money" is money that belongs to customers

Where: drill `mkts.macro/gain-or-lose`, the bank whose customers leave their money in free accounts.

What is wrong: deposits are owed to customers. The reply also leaves out the bonds that the bank already holds, which lose value when rates rise. That is what an interviewer asks next.

### 19. "Which rate did the Fed raise? Only one."

Where: lesson `mkts.macro`, the text after step 5.

What is wrong: drill `mkts.macro/who-sets` has three rates that the Fed sets: the range for overnight loans, what banks pay when they borrow from the Fed, and what the Fed pays banks. "Only the one for a single night" agrees with both.

### 20. "Yields can rise by 2% before the client loses money"

Where: drill `mkts.bonds/year`, level 3, the answer and the sentence to say.

What is wrong: it can be read two ways. A yield of 6% that rises by 2% can be 8% or 6.12%. All the other drills say points, and this one does too in its prompt.

What is right: "by two points".

## Taste

- `mkts.debt/all-in` level 3 has base rates of 0.25% to 1.75%, so that the floor matters. That was the world of 2010 to 2021. The overnight rate is a little above 4% today, so a word such as "in a year when rates were low" would help.
- `mkts.equity/how-many` and `mkts.equity/ipo` charge 6% to 7% on IPOs of $500m and more. Seven percent is what small IPOs pay. Above $100m about half paid less from 2001 to 2016 ([SEC appendix](https://sec.gov/news/speech/2018/ipo-data-appendix.pdf)), and at $1bn and more the middle fee is 4.75% (a yearly table of IPO statistics from a US university).

## How much I checked

- All 6 lessons. I worked out every question, slider goal and sum before I opened the answers, and read each lesson twice after that. Every answer agrees with mine.
- All 46 drills at every level, one printed draw of each, also before I opened the answers. Every number agrees. After that I read more draws with their answers for 18 drills (seeds 40, 60 to 62, 80 to 82 and 90 to 92).
- Every card of the sorting, matching and choosing drills. I decided each one before I looked. The ones that fit two answers are in finding 17.
- All six drill sources (twice) and all six lesson sources to the end: stories, pools of cards, notes on mistakes, rules and sentences to say. Apart from the findings above, each note describes the slip that gives its number.
- At the end I printed 40 draws of every drill at every level and went through them in three ways. A script worked out every sum that is shown. I read each kind of note on a mistake next to its number and the right answer. And I read each kind of sentence to say and asked whether it holds in every draw. That is where findings 8, 12 and 20 come from.
- Every slider of the six lessons over its whole range, with what the page says at each position. All of it holds.
- The interview questions of the six skills and the glossary page on markets, for contradictions with the lessons and drills.
- Facts on the web: market levels and the Fed at the end of December 2026 (the Fed raised its range to 4% to 4.25% on [December 9](https://federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm)), spreads and ratios by rating, IPO fees and first-day gains, how an IPO closes, the 15% limit on the greenshoe, lock-ups, the voting rules and the order of payment in Chapter 11.

## What I did not get to

- No PIPE occurs anywhere in these skills, and a block trade only in the glossary, where it is right. So there was nothing to check about how a PIPE runs. A student who is asked about one finds nothing in the app.
- I ran no tests, as the rules say. The macro lesson (finding 4) needs a hand, because the better fix changes numbers in a prompt. No test holds the other old texts, apart from the year in finding 5.
- I did not look at pictures of the pages on a phone.
