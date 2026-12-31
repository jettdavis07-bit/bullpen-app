# R8, part DCF: the discounted cash flow lessons and drills

What was checked: the seven lessons and all drills of `dcf.capm`, `dcf.discount`, `dcf.fcf`, `dcf.levered`, `dcf.sens`, `dcf.tv` and `dcf.wacc`. The exact words to swap are in `.tmp/review/r8-dcf/fixes.json`. The findings are in order of how much they could hurt. "Certain" means that a sum or a source settles it, "likely" means that a careful interviewer would object, and "taste" means that you can leave it.

## Would teach something wrong

### 1. Two cards about beta depend on something the card does not say (certain)

- **Where:** `dcf.capm/what-raises`, level 2, "It buys a water utility" (answer: beta goes down) and "It sells its water business and keeps the rest" (answer: beta goes up).
- **What is wrong:** The card asks where the beta of the company's shares goes. That depends on what the utility is paid with, and on what happens to the money from the sale.
- **How I know:** Take machines worth $1,000m with a beta of 1.4 and a utility worth $200m with a beta of 0.5. Paid with new shares, beta goes from 1.40 to 1.25. Paid with cash that the company already had, beta goes up, from 1.17 to 1.25, because the cash was even safer than the utility. Paid with borrowed money, it goes up as well, from 1.40 to 1.50. The sale works the same way. Machines worth $800m at 1.4 and water worth $200m at 0.5 make 1.22. If the $200m is paid out to shareholders, beta goes up to 1.40. If the company keeps it as cash, beta goes down to 1.12. If it pays back $200m of loans with it, beta also goes down, from 1.53 to 1.40.
- **What is right:** Name the money on the card: "It buys a water utility and pays with new shares" and "It sells its water business and pays the money out to shareholders". Both answers are then right as they stand.

### 2. More debt is said to take half a point off WACC "by itself" (certain)

- **Where:** `dcf.wacc/moves`, level 3. "The share of debt went up" is one of the choices in most draws, with a line such as "by itself it takes WACC down 0.55 points". In 3 of 300 draws it is the right answer.
- **What is wrong:** Lesson `dcf.wacc` and drill `dcf.capm/borrow` teach the opposite: beta goes up with the debt, so WACC hardly moves. A student who tells an interviewer that ten points more debt take half a point off WACC, and stops there, gets the next question wrong.
- **How I know:** In the draw with seed 123 the share of debt goes from 35% to 45%. With beta adjusted for the new debt, from 1.40 to 1.61, WACC is 9.60% against 9.58% before. In the other draw, from 40% to 50%, the drill says 0.65 points, and with beta adjusted WACC goes from 9.12% to 9.08%.
- **What is right:** The method, one change at a time, is right and is how such a bridge is made. It needs one more sentence in the rule: more debt also raises beta and what lenders charge, so by itself it looks better than it is. The sentence to say needs the same when the share of debt is the answer.

### 3. A long government bond pays "say, 4%" (certain)

- **Where:** Lesson `dcf.capm`, step 4.
- **What is wrong:** The ten-year Treasury yield was [4.98% on December 18](https://www.advisorperspectives.com/dshort/updates/2026/12/11/treasury-yields-snapshot-december-11-2026) and [5.02% on December 22, 2026](https://kalkine.com/news/economic-news/why-is-the-10-year-treasury-yield-holding-at-502-after-a-strong-20-year-auction). The Congressional Budget Office has [5.0% for 2026 and 4.9% for 2027](https://www.cbo.gov/system/files/2026-12/62934-economy.pdf). Question `dcf.capm-05` says about 5%, so the app disagrees with itself. "Where are Treasuries?" is a question that interviewers do ask.
- **What is right:** Keep 4% for the round sums, tell the student to look it up on the day, and say that a ten-year bond paid about 5% at the end of 2026.

### 4. A lower tax rate changes the cash flows and not WACC (certain that it contradicts, small in size)

- **Where:** `dcf.sens/rank`, level 3, the card "The tax rate is five points lower".
- **What is wrong:** Question `dcf.sens-07` calls it the mistake to change the tax rate in the cash flows and to forget it in WACC. This drill does that and does not say so.
- **How I know:** Over many draws the drill shows a gain of about 7.1% on average. With 25% debt at 8%, WACC goes up when interest saves less tax, and the gain is about 5.4%. That would change the order of about 3 pairs in 100 (87 of 2,719).
- **What is right:** Say in the reason that WACC is held still here, and that in a full model it goes up a touch. Say in the prompt "and leave everything else alone". The card "The tax rate is cut" in `dcf.sens/which-way` gives only half of the reason too (likely). Lesson `dcf.sens` and question `dcf.sens-01` give both halves.

### 5. The rule says that a tax saving is left when the line above says that it is gone (certain)

- **Where:** `dcf.capm/borrow`, level 3, the rule: "What is left is mostly the tax saving."
- **What is wrong:** In 29 of 150 draws WACC goes up. The step above then says that what lenders add has eaten the tax saving, and the rule says that it is what is left.
- **How I know:** Worked out in letters, the change in WACC is the share of debt times this: what lenders add for the risk, after tax, less the tax rate times what equity would cost with no debt. The first part wins in those 29 draws.
- **What is right:** "What is left is the tax saving, less what lenders add for the risk." That is true both ways.

### 6. A lot of interest, and no word about the limit on deducting it (certain)

- **Where:** `dcf.fcf/from-net-income`, level 2.
- **What is wrong:** The handbook asks for a sentence wherever interest is above 30% of EBITDA. Here that is so in 84 of 1,000 draws, up to 50% of EBITDA, and nothing is said. I would leave three other places as they are. `dcf.levered/convert`, level 3, has it in 4 of 1,000 draws, at most 33%. Level 3 of this drill draws its companies the same way, but EBITDA is not on the page there. And in lesson `dcf.capm` a company makes $40m and pays $20m of interest, where the page does not call the $40m EBITDA and the point holds without any tax.
- **How I know:** [The tax office describes the limit](https://www.irs.gov/newsroom/questions-and-answers-about-the-limitation-on-the-deduction-for-business-interest-expense): 30% of an income number that adds back depreciation and amortization again for tax years from 2025 on.
- **What is right:** One more step in the explanation, in those draws only. It is in `fixes.json`, with the 30% in a sum, because the tests want every number in the words to be on the page or in a sum.

### 7. More equipment is counted at its full price, as if it saved no tax (certain)

- **Where:** `dcf.sens/once`, level 2, one of the four stories: "has to spend $10m more on equipment next year than you planned."
- **What is wrong:** The other three stories say "after tax". This one does not, and the answer takes the whole price off the value. Equipment is written off, which lowers the tax bill, and an interviewer will ask about it.
- **How I know:** [A US company can write off new equipment in full in the first year](https://www.irs.gov/newsroom/treasury-irs-issue-guidance-on-the-additional-first-year-depreciation-deduction-amended-as-part-of-the-one-big-beautiful-bill), for good, when it was bought after January 19, 2025. Question `dcf.sens-04` says so too. At 25% tax and a WACC of 9%, $10m next year then takes off $6.9m, and the drill says $9.2m. Written off evenly over ten years it is $7.6m.
- **What is right:** Tell the same story about something that has no tax effect and that can happen to any company: "Customers of Upland Dental take longer to pay, and that ties up $10m more next year than you planned." This changes a prompt. The test reads the first amount in dollars, which stays. Question `dcf.sens-01`, which is outside my part, has the same simplification ("$7m more every year costs $100m of value"), and the words "after the tax it saves" repair it.

## Small mistakes

### 8. A note about "the formula" where no formula is used (certain)

- **Where:** The note for going back a year too many in `dcf.tv/both`, level 3, and in `dcf.tv/share`, level 2.
- **What is wrong:** It says "The formula uses the cash flow of year 6, but its answer is worth that much at the end of year 5." The second column of `dcf.tv/both` takes a multiple of EBITDA, and `dcf.tv/share` just gives the terminal value. There is no cash flow of year 6 in either.
- **What is right:** "You went back 6 years. A terminal value stands at the end of year 5, even when it is worked out from the cash flow of year 6."

### 9. The whole economy "grows about 4% a year" (likely)

- **Where:** `dcf.tv/implied`, level 3 (the step and the sentence to say), and lesson `dcf.tv` in three places.
- **What is wrong:** With inflation counted, the economy grew faster than that in 2026: [at a yearly rate of 6.3% in the third quarter](https://bea.gov/news/2026/gdp-third-estimate-industries-corporate-profits-state-gdp-and-state-personal-income-3rd). The Congressional Budget Office has [6.4% for 2026, 4.7% for 2027 and 4.5% for 2028](https://www.cbo.gov/system/files/2026-12/62934-economy.pdf). The drill says that a 4.5% growth rate is too high "because the whole economy grows less than that", which is not true of the year in which the student says it.
- **What is right:** The conclusion is right, because a terminal value is about the long run, and [the same office has 3.8% a year for the first half of the 2030s](https://www.cbo.gov/system/files/2026-02/61882-Outlook-2026.pdf). It only needs the words "over the long run", which question `dcf.tv-03` already has.

### 10. A goal that cannot be worked out from the page (certain)

- **Where:** Lesson `dcf.fcf`, step 7.
- **What is wrong:** The student chooses how fast sales grow, and the goal is $24m of cash flow. The page never says that EBITDA stays at 20% of sales or that the wear on the freezers is 4% of sales. The walk just before it used $10m of wear for the same company. With $10m, a student gets $22.5m at no growth and cannot see where $24m comes from.
- **What is right:** Say both numbers in the text.

### 11. "Close to equity value" is equity value (certain)

- **Where:** `dcf.levered/shield`, level 2, the note for taking the debt off.
- **What is wrong:** The number is the value without debt, plus the tax saving, less the debt. That is equity value to the dollar, so "close to" makes the student look for a difference that does not exist.
- **What is right:** "That is equity value."

### 12. A note that starts with the half that was right (likely)

- **Where:** `dcf.fcf/growth`, level 3: "You left out the working capital. The part you still have in is the spending on new plants."
- **What is wrong:** The student was asked to take both out and took out the working capital, as asked. The note opens with that as if it were the mistake.
- **What is right:** "You took the working capital out, and that is right. The spending on new plants has to come out as well."

### 13. "Its owners take out a loan" (likely)

- **Where:** `dcf.levered/shield`, level 2, in one of the two wordings of the prompt.
- **What is wrong:** It can be read as the owners borrowing for themselves. Then the interest is theirs, and the company saves no tax, which is what the question is about. The other wording says that the company borrows.
- **What is right:** "It takes out a loan of $400m". This changes a prompt. The test looks for "loan of", which stays.

## Prices that do not fit the end of 2026

### 14. Lenders that charge 4% (likely)

- **Where:** `dcf.wacc/blend`, level 1, in 18 of 60 draws.
- **What is wrong:** The US government itself pays about 5% for ten years, and [the average BBB bond yielded 6.16% on December 16, 2026](https://aktiencheck.de/en/artikel/unternehmensanleihen-usa-spread-101-basispunkte-ccc-risikoaufschlag-auf).
- **What is right:** Leave 4% out of the list. With the change in `fixes.json`, the draws with 4% get new numbers, and so do a few others at this level. The example worked out by hand in the tests is at level 3 and stays.

### 15. Preferred stock that costs less than new debt (likely)

- **Where:** `dcf.wacc/blend`, level 3, in 38 of 200 draws, such as 6.4% for the preferred and 8% for new debt.
- **What is wrong:** Preferred stock is paid after the lenders, so its buyers want more than lenders do. [Preferred shares yielded about 6.6% in May 2026, against about 5.1% for investment-grade bonds, and they rank below bonds](https://www.schwab.com/learn/story/preferreds-might-offer-value-amid-volatility).
- **What is right:** Ask for a preferred yield above the cost of new debt when the numbers are drawn. The hand-worked draw in the tests has debt at 8% and preferred at 10%, so it stays. I call this likely and not certain, because some buyers pay less tax on preferred dividends than on interest and accept a little less.

### 16. A bank that lends to a company at the government's own rate (likely)

- **Where:** Lesson `dcf.wacc`, step 3 and the title.
- **What is wrong:** The bank asks for 5%. The page does say that the prices are made up.
- **What is right:** Keep the round numbers and add one sentence: at the end of 2026 everybody would ask for more, because the US government itself paid about 5% on a ten-year bond.

## Taste

### 17. "Ten-year Treasuries are at 3.5%" as a fact

- **Where:** `dcf.capm/cost`, level 2, the prompt. It uses 3.5%, 4% or 4.5%.
- **What is right:** "Say ten-year Treasuries are at 3.5%." This changes a prompt. The test looks for "Treasuries are at", which stays.

### 18. "A company that grows needs more of it"

- **Where:** `dcf.tv/last-year`, levels 1 and 2, the card about working capital.
- **What is wrong:** Too strong. A company whose customers pay in advance frees up cash as it grows.
- **What is right:** "After that, a company that grows usually needs more of it."

### 19. Drills that keep drawing the same numbers

- **Where:** `dcf.discount/table`, all levels: WACC is 8% in about 220 of 300 draws, so the four factors that level 2 asks for are 0.926, 0.857, 0.794 and 0.735 three times out of four. `dcf.tv/implied`, level 3: the growth inside the multiple is 5.0% in half of the draws, and the multiple is too high in 7 out of 10. `dcf.wacc/moves`, level 3: beta is the right answer in 169 of 300. `dcf.fcf/growth`, level 3: the owner is spending well in 254 of 300.
- **What is wrong:** Nothing in any one of them. A student who comes back to them can guess, and learns that growth inside a multiple is always too much.
- **Why it happens:** All numbers are drawn together until they come out whole, and 8% less 3% comes out whole far more often than the rest.
- **What would help:** Draw the rate, or the verdict, once before the loop, and only the rest inside it. That changes the draws, so the examples worked out by hand in `test/drills/dcf.test.ts` for these drills would have to be worked out again. I left it out of `fixes.json` for that reason.

## How much I checked

- All seven lessons, answered before looking and with the sums built again in code. All answers agree.
- Every card of every drill in which one sorts, matches or chooses, decided before looking. All agree, except for finding 1.
- 33 drills at 78 levels: one draw of each answered from the words alone, all agree, and one more draw of each read for what it tells the student to say.
- All sources to the end: the seven drill files, their helpers and the seven lessons, with every note on a mistake worked out or reasoned through.
- Larger samples where a direction depends on the numbers: `wacc/moves`, `capm/borrow`, `fcf/from-net-income`, `levered/convert`, `wacc/blend` and `sens/rank`.
- The 57 interview questions of these skills, read only for contradictions with the lessons and drills.
- All sources and all seven lessons were read a second time after a break, which gave findings 7 and 13 and nothing else.
- The 28 changes in `fixes.json` were put into a copy of the sources. The house rules for wording and sums (`problems`, `mathProblems` and `lessonProblems` in `test/`) find nothing in 5,280 exercises and seven lessons built from that copy, and the stricter conditions of findings 14 and 15 never run out of tries.

## What I did not get to

- The tests were not run, because the rules of this check forbid it. I read them to see which words and numbers they hang on.
- I did not look at the pages on a phone.
