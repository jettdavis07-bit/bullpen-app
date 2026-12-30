# D2 to D9: drills for the other topics

Accounting and mental math have 101 drills, enterprise value has one. Read `docs/reports/d1.md` first: how to write them, what to avoid, and which mistakes were made. Then read `src/drills/ev/bridge.ts`, `src/drills/acct/wc.ts` and `src/drills/math/mult.ts`.

| Part | Skills | Yours |
|---|---|---|
| D2 | `ev.diluted`, `ev.moves`, `ev.pairs`, `ev.other`, and all of `val` (6) | `src/drills/ev/*` (not `bridge.ts`), `src/drills/val/*`, `test/drills/ev-val.test.ts` |
| D3 | `dcf` (7) | `src/drills/dcf/*`, `test/drills/dcf.test.ts` |
| D4 | `lbo` (7) | `src/drills/lbo/*`, `test/drills/lbo.test.ts` |
| D5 | `ma` (7) | `src/drills/ma/*`, `test/drills/ma.test.ts` |
| D6 | `energy` (9) | `src/drills/energy/*`, `test/drills/energy.test.ts` |
| D7 | `mkts` (6) | `src/drills/mkts/*`, `test/drills/mkts.test.ts` |
| D8 | `founder` (6) | `src/drills/founder/*`, `test/drills/founder.test.ts` |
| D9 | `desk` (5), and two or three for each `fit` skill where a drill makes sense | `src/drills/desk/*`, `src/drills/fit/*`, `test/drills/desk-fit.test.ts` |

Report: `docs/reports/<part>.md`. One file per skill, `export const drills: Drill[]`, three to five drills each, more for the ones asked most. A `_kit.ts` per topic holds what they share.

## What makes a set of drills good

- **Different kinds of question.** Within one skill: a number, a table to fill in, a choice whose wrong answers are what people really say, putting things in order, sorting, matching, one said out loud. A person who does twenty should not be able to guess what comes next.
- **The engines give the answers.** `src/finance/*` covers nearly everything here, and its results often carry `steps` or `say` that go straight into a worked answer. Never write a second formula for the same thing. If a question needs something no engine has, write it in `_kit.ts` and check it by hand.
- **Numbers a person can do in their head or on paper** at levels 1 and 2. Level 3 may need a calculator, and says so.
- **Every wrong answer worth naming is named.** The classic slip for each question is a `trap` with one sentence on why it is wrong: forgetting to tax-effect, counting a convertible twice, adding last year's stub, discounting the terminal value one year too many.
- **Words.** The setting is a real situation at the bank, in one or two sentences. Made-up companies with `companyName(rng)` or `~/finance/company`.

## Ideas for each skill

**`ev.diluted`** count with the treasury method, one group then three (table); in the money or not; a convertible, debt or shares; the offer price moves and so does the count; what was counted twice. **`ev.moves`** one action and both values; two in a row; per share; a colleague's sentence with one mistake. **`ev.pairs`** match values with lines; the broken multiple and its repair; three multiples from one set of statements; two companies that differ only in debt. **`ev.other`** add, subtract or leave alone; a pension after tax; a stake at market value; minority interest; a full messy bridge (table).

**`val.comps`** who belongs and why; median and quartiles; from multiple to price per share; the outlier. **`val.precedents`** multiple paid with debt taken over; premium to one day and thirty days; too old, too different; from a deal to a value. **`val.multiples`** rank by growth, return and risk; what multiple does this earn; same growth, different returns; margin is not growth. **`val.ltm`** build it from three reports; line up a March year end; a business bought mid-year; the next twelve months. **`val.methods`** which method for which company; read a football field; where the ranges meet; what to say when they do not. **`val.sectors`** match sector and measure; a bank's price to book from its return; funds from operations; a cap rate move; a sum of the parts.

**`dcf.fcf`** from EBIT down (table); starting from net income instead; what does not belong; the sign of working capital; growth that eats cash. **`dcf.capm`** the plain sum; take debt out, put it in; an average from peers; what borrowing does to beta. **`dcf.wacc`** market weights; three kinds of capital; book value as the trap; target weights; which input moved it. **`dcf.tv`** both methods; the growth an exit multiple assumes; its share of the total; growth above the economy; the wrong year. **`dcf.discount`** factor by factor (table); mid-year; a first year that is five months long; which is worth more today. **`dcf.sens`** which way; which input matters most; read a table; the cell that cannot be right. **`dcf.levered`** from one cash flow to the other; which rate; what you have at the end, a company or its shares; the tax shield on its own.

**`lbo.basics`** good target, bad target (sort, with reasons); same company, more debt; what breaks it. **`lbo.su`** fill the table; the missing piece; costs and cash left in; an owner who keeps 20%. **`lbo.returns`** quick rounds from the shortcuts; extra years; a dividend on the way; the exit you need for 20%; two deals side by side. **`lbo.paper`** all of it (table); half of it, against time; change one thing and say what happens. **`lbo.debt`** rank by price; match by feature; a sweep; how close to the covenant; interest that is not paid in cash. **`lbo.value`** split a return three ways; growth alone; a better multiple alone; what the seller would say. **`lbo.exit`** sell, list or borrow; a dividend and both measures; one more year or not.

**`ma.accretion`** all shares, all debt, a mix (table); synergies to break even; the highest premium; interest on cash you no longer have. **`ma.rules`** two P/Es; the yield against the cost of money; the case that breaks the rule. **`ma.ppa`** goodwill with write-ups and deferred tax; its own line or goodwill (sort); the extra expense each year; assets or shares. **`ma.synergy`** what they are worth after tax and after the cost of getting them; premium against savings; cost or sales; who keeps it. **`ma.structure`** an exchange ratio; fixed ratio or fixed value when the price moves; who owns what after; an earnout's worth; the price at closing. **`ma.process`** put a sale in order; who sends it and who sees it; compare three letters; what comes next. **`ma.public`** premium and price; tender or vote; which defense; the odds in the spread; a break fee.

**Oil and gas**: who makes money when; a barrel from the well to the owner (netback table); proved, probable, possible; years of reserves; replacing what was sold; a well after one, two and three years; wells to stand still; NAV from its parts (table) and per share; EBITDAX; price per flowing barrel, per acre; swap, collar and three-way at four prices; what price they really got; a pipeline's coverage; promised volumes; a borrowing base; after a price cut; spark spread; a utility's allowed return.

**Markets and credit**: which way and how much; price from yield; yield from price; a premium or a discount; ratios from statements; how far EBITDA can fall; near a covenant; loan or bond (sort); a fee turned into yield; an IPO's money; the extra 15%; a convertible at three prices; who gets paid (table); the layer that ends up owning it; which curve is this; a quarter point on a floating loan.

**Founder finance**: a round (table); the pool before or after; two SAFEs with different caps; who gets what at three prices; is a customer worth it; months to pay back; months of money; what growth fixes it; the price a fund can pay; how many winners it needs.

**Desk and fit**: whose request first; teaser, CIM or neither (sort); the key for it (quick round, from `src/sheet/ui/commands.ts`); blue, black or green; what is wrong with this formula; fix the email; put a story in order; which sentence goes; what is missing from this deal summary; a better question to ask them.

## Must hold (tests)

- `DRILLS=<topic> npx vitest run test/drills/all.test.ts` passes.
- Your own test reads each question back from the page and works the answer out again without the drill's own numbers, for 40 seeds of each. `test/helpers/drillbook.ts` has all of it: `same` for numbers, `chosen` for choices, `sorted`, `matched` and `ordered` with a key you write by hand, and `everyDrill()` for the rules that hold everywhere, true sums among them. `test/drills/ma.test.ts` shows how it is used.
- **At least one answer per drill worked out by hand**, written in the test with `hand(...)`. Print the questions without their answers first and solve them blind. For mergers this found a question that left out a number it needs, which no other test had noticed.
- `gaveUp.times` stays at 0.
- Print three of each level and read them out loud (`node scripts/read.mjs drill ev.diluted --each 3`). Then look at them on a phone and a desktop (`node test/helpers/walk.mjs drill ev.diluted --phone`).
