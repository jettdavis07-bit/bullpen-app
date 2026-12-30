# L2 to L7: the other seventy lessons

The page, the checks and thirteen accounting lessons are there. Read `docs/reports/l1.md` first: it says how to write a lesson, what worked and what did not. Then read two finished lessons that are nothing alike, `src/content/lessons/acct/link.ts` and `inv.ts`.

| Part | Lessons | Yours |
|---|---|---|
| L2 | Enterprise value (5), valuation (6) | `src/content/lessons/ev/*`, `val/*`, `test/learn/lessons-ev-val.test.ts` |
| L3 | Discounted cash flow (7), buyouts (7) | `src/content/lessons/dcf/*`, `lbo/*`, `test/learn/lessons-dcf-lbo.test.ts` |
| L4 | Mergers (7), markets and credit (6) | `src/content/lessons/ma/*`, `mkts/*`, `test/learn/lessons-ma-mkts.test.ts` |
| L5 | Oil and gas (9) | `src/content/lessons/energy/*`, `test/learn/lessons-energy.test.ts` |
| L6 | Founder finance (6), mental math (5) | `src/content/lessons/founder/*`, `math/*`, `test/learn/lessons-founder-math.test.ts` |
| L7 | Fit (7), life on the desk (5) | `src/content/lessons/fit/*`, `desk/*`, `test/learn/lessons-fit-desk.test.ts` |

Report: `docs/reports/<part>.md`. One file per skill, named after it, exporting `lesson`. A `_kit.ts` beside your lessons holds what they share.

## The order of work

1. Skills with the highest `asks` first. A lesson is finished when it has been written, checked and looked at, and only then comes the next one. Eleven good ones are worth more than fourteen that nobody looked at.
2. For each: decide what the person finds out by moving something, build that on the engine named below, work the main numbers out by hand, write the story around it, read it through as plain words.
3. `npx vitest run test/content/lessons.test.ts` checks every lesson. Your own test holds the numbers worked out by hand: at least three per lesson.
4. Read each one as plain words (`node scripts/read.mjs lesson ev.bridge`) and look at it in a browser on a phone and a desktop, light and dark (`node test/helpers/walk.mjs lesson ev.bridge --phone`).

Never retype what an engine works out. If an engine does not cover something, a small sum in `_kit.ts` with a test is fine.

## A seed for each

A seed is where to start thinking. A better idea wins.

**Enterprise value** (`~/finance/bridge`, `dilution`, `multiples`)
- `ev.bridge` Two bakeries, the same ovens, the same profit. One sold for $60m and one for $20m. Move the debt until the owner's cheque is the same.
- `ev.diluted` You offered $25 a share and forgot the people holding options. Move the offer and watch each group wake up.
- `ev.moves` The company borrowed $100m this morning. What is it worth now? Find the one thing on the list that moves enterprise value.
- `ev.pairs` The P/E halved and nothing happened to the business. Move the debt and watch one multiple run around while the other sits still.
- `ev.other` They own 80% of a factory and count all of its EBITDA. Make the multiple fair again.

**Valuation** (`multiples`, `field`, `sectors`, `company/peers`, `company/deals`)
- `val.comps` Six companies, and one of them does not belong. Taking it out moves the price by a fifth.
- `val.precedents` Why would anyone pay 35% more than the market does? Move what the buyer can save.
- `val.multiples` Two companies earn the same. One is worth 15x and one 8x. Get from one to the other with growth, returns and risk, and find out that growth alone can do nothing.
- `val.ltm` It is September and their year ended in March. Build twelve months out of three reports.
- `val.methods` Four methods, four answers, one page. Decide what to say when they do not overlap.
- `val.sectors` What is the EBITDA of a bank? One stop each at a bank, a landlord, a software company and a mine.

**Discounted cash flow** (`dcf`, `wacc`, `tvm`)
- `dcf.fcf` EBITDA was $50m and the bank account did not move. Follow the dollars.
- `dcf.capm` The company borrowed, and its shares got riskier though the business did not. Take the debt out of a beta and put somebody else's in.
- `dcf.wacc` Debt costs 6% and equity costs 12%. Why not use only debt? Find the lowest point and see what is waiting past it.
- `dcf.tv` Two thirds of the value sits after the last year anybody forecast. Make the two methods agree.
- `dcf.discount` $100 in five years, today. Then the half year everybody forgets.
- `dcf.sens` Guess which input matters most, then find out. Two people disagree by one point on growth and $90m on the answer.
- `dcf.levered` The same company, a different cash flow, a different rate, the same answer. Break it on purpose.

**Buyouts** (`lbo`, `returns`)
- `lbo.basics` Buy it, change nothing, sell it for the same price, and double your money. How? Then make it go wrong.
- `lbo.su` Two columns that always match. Fill the hole with the only thing that can fill it.
- `lbo.returns` 2.5 times in five years. Say what that is a year before somebody finishes their coffee.
- `lbo.paper` A whole buyout with a pencil, one line at a time, and where people lose the thread.
- `lbo.debt` Who gets paid first, and what the last one charges for waiting.
- `lbo.value` They tripled their money. Were they good, or was the market? Take the return apart.
- `lbo.exit` Paid themselves $40m in year three. The yearly return went up and the total went down.

**Mergers** (`merger`, `ppa`, `structure`)
- `ma.accretion` The price was fair and earnings per share fell anyway. Find the mix of cash and shares where they stop falling.
- `ma.rules` Call it in five seconds from two P/Es. Then meet the case where the rule is wrong.
- `ma.ppa` You paid $300m for $120m of things. Put the rest somewhere.
- `ma.synergy` The buyer paid $80m too much, on purpose. Work out what it has to save, and who gets it.
- `ma.structure` The seller says 100 and the buyer says 80. Close the gap without anybody changing their mind.
- `ma.process` Forty calls, twelve letters, four visits, one buyer. Put a sale in order and see what each step is for.
- `ma.public` The board said no. Read the odds of a deal off the share price.

**Markets and credit** (`credit/*`)
- `mkts.bonds` Rates went up one point and the bond lost seven. Work out which bond you own.
- `mkts.credit` Would you lend to this company? Take sales down until it cannot pay, and see how little it takes.
- `mkts.debt` Four ways to borrow $200m. What each one costs and what each one forbids.
- `mkts.equity` It popped 30% on the first day. Who is happy?
- `mkts.rx` The company is worth less than it owes. Find the layer that ends up with the keys.
- `mkts.macro` The Fed moved. Follow it into a deal you know.

**Oil and gas** (`energy/*`: `AREAS`, `PRODUCERS`, `EXAMPLE_*`, and say that the numbers are made up, `MADE_UP`)
- `energy.basics` Oil fell 20% this month. Four companies in Houston: who had a bad one?
- `energy.reserves` Four kinds of barrel, four prices. Move the oil price and watch barrels disappear that nobody touched.
- `energy.decline` This well loses two thirds in its first year. How many new ones to stand still?
- `energy.nav` Why does nobody put a terminal value on an oil field? Run it to the last barrel.
- `energy.metrics` The X in EBITDAX is a hole with nothing in it. Two producers that look alike until you add it.
- `energy.price` They sold next year's oil at $70 and then it went to $90. Were they wrong?
- `energy.midstream` A toll road that does not care about the oil price. Mostly.
- `energy.finance` The bank changed its mind in October. Get back under the line.
- `energy.power` Power was free at noon. Who still got paid?

**Founder finance** (`startup/*`)
- `founder.captable` You owned all of it. Two rounds later, what is yours, and what is it worth?
- `founder.safe` The $500,000 you forgot about arrives on the day of the round.
- `founder.terms` It sold for $30m and the founders got $4m. Read the line that did it.
- `founder.unit` A customer costs $48 to win. Is that a lot? Use a small online shop.
- `founder.runway` Fourteen months of money is not fourteen months. When does the next raise have to start?
- `founder.vc` They loved it and said no. Do the sum they did.

**Mental math** (`tvm`, `returns`)
- `math.pct` Up 20%, down 20%, and poorer.
- `math.mult` 14 times 37 while somebody looks at you. Split it, say it, check the last digit.
- `math.cagr` It doubled in six years. The one number to know, and two to know beside it.
- `math.est` How many car washes are there in Houston? Nobody wants the number. (Look up anything you state.)
- `math.teasers` How to be wrong out loud and still get the job. One puzzle, slowly.

**Fit** (no engine: the person writes and speaks. A `recall` question lets them say it and mark themselves. Point to the stories page, `#stories`, the camera, `#camera`, and practice interviews)
- `fit.story` Ninety seconds, four parts. Cut a two-minute answer down with them.
- `fit.why` Could a stranger say this sentence? Then it goes.
- `fit.behav` The story with no ending. Fix one, then outline your own.
- `fit.deals` One deal you can defend for five minutes.
- `fit.markets` A pitch in four sentences, and the first three things they will throw at it.
- `fit.curve` The question you hope they skip. Answer it in twenty seconds and stop.
- `fit.ask` The last two minutes. Three questions that could only be yours.

**Life on the desk**
- `desk.role` Tuesday, 11:40 p.m. Four people want something. Whose goes first?
- `desk.docs` One company, four documents, and who is allowed to see which.
- `desk.excel` Three keys that save an hour. (The real trainer is at `#keys`.)
- `desk.format` Somebody else has to check it by seven. Read a page of a model and find what makes it hard.
- `desk.email` Four sentences to a stranger who gets fifty of these. Cut one down with them.

Nothing about what "most banks" or "most interviewers" do unless you can point to where it is known. Nothing that depends on this year's market: say how to look it up.
