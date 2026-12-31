# R12, mergers and purchase accounting: a blind check

Files: `src/finance/merger.ts`, `src/finance/ppa.ts`, `src/finance/takeover.ts`, `src/finance/field.ts`. I wrote my own version of each from the type files before I opened the sources. My tests are in `test/finance/review/r12-claude-mergers.test.ts`.

None of the choices in "Finance, our way" that these files use would embarrass somebody in an interview.

In short: every number that the app takes from these four files came out right, over thousands of random deals. One set of numbers is wrong (finding 1), and nothing in the app asks for it yet. The other findings are sentences that are false for some inputs, conditions that are missing from a rule of thumb, and answers to deals with something left out. **None of them can be met in the app today**, because the app uses the numbers of these engines and writes its own words. They matter as soon as somebody shows `say`, `when`, `yearsAfter`, `mergerNotes` or the rows of `openingBalance` on a page.

## Findings, most serious first

### 1. `ppa.ts`, `runPurchase`: in an asset deal or an election, the extra tax deductions leave out the old deferred tax

Input: `{ price: 100, bookEquity: 90, oldDeferredTax: 10, kind: 'asset' }`.

It says: `deductible` is 0 on every line, `years` is empty, and `yearsAfter` says "Nothing was written up, and goodwill is not amortized, so the deal adds no costs in the years after."

Right: the assets are worth 100, which is 90 of equity and the 10 that the buyer never has to pay. A deferred tax liability of 10 at 25% means that the old tax return had 40 less left to deduct than the books, so 60. The buyer’s tax return starts again at 100. That is 40 more to deduct than the target had, and $10m less tax. It is the same $10m that `purchaseSteps` adds back with the words "the buyer never gets that bill".

A bigger case: `{ price: 990, bookEquity: 400, oldDeferredTax: 20, writeUps: { intangibles: 200, years: 10, ppe: 100, ppeYears: 5, inventory: 20 }, kind: 'asset' }`. The engine finds 570 to deduct and $142.5m of tax saved over the years. Right is 650 and $162.5m. In year 1 it says that $70m more is deducted, which saves $17.5m. With the missing 80 spread over the same five years as the PP&E, it is $86m and $21.5m.

It also works the other way round: `{ price: 100, bookEquity: 130, oldDeferredTax: -30, kind: 'asset' }` has 120 less to deduct than the target had, which costs $30m of tax. The engine says that nothing changes.

Why it is wrong: the comments promise "what the deal changes in one year, next to the target carrying on as it was", "extra deductions on the tax return, and the cash tax they save" and "what the tax return can deduct over the years because of the deal". What is there now is next to the target’s old books, not next to its old tax return. The two are the same only when there was no deferred tax.

Goodwill, net assets, the deferred tax of the day and the opening balance sheet are all right.

How to fix it: add `oldDeferredTax / taxRate` to what can be deducted, on a line of its own, spread over `ppeTaxYears`. Keep it **out of** `behind`, because the new books and the new tax return start at the same values, so it opens no new gap. Watch for a tax rate of 0%. The other way is to narrow the comments and let `yearsAfter` say that the old gap is left out.

One thing to settle in the same comment: all of the new goodwill counts as extra, so the engine takes it that the target’s old tax return had no goodwill left to deduct. That is right when the old goodwill came from buying shares. When the old return was still writing it off, `oldGoodwill` has to come off the extra deductions too.

Sources: Treasury Regulations 1.338(h)(10)-1(d)(2) and 1.338-6 (the buyer’s tax values are the price, handed out over the assets).

In the app: no. Nobody passes `oldDeferredTax`, and of `openingBalance` the app reads only the sheet, the net assets and the deferred tax of the day. How sure: certain.

### 2. `ppa.ts`, `openingBalance`: three rows give a reason that is false for the deal

**A buyout.** The comment on `buyer` says that a new company set up for a buyout is all zeros, so this is a case the function is made for. With price 500, new debt 300 and stock 420, the row for common stock says "The sellers get new buyer shares worth $420m." They do not. The fund buys those shares with cash, and the sellers are paid in cash. With price 125, debt 100 and stock 600 the row says that the sellers get shares worth $600m, though the whole price is $125m, and the row for cash says that $575m of it stays in cash. Right: "The owners put in $420m for new shares." The function cannot tell a buyout from a merger by the numbers alone, unless the buyer’s sheet is all zeros or the stock is above the price, so either word it for both ("New shares bring in $420m") or let the caller say who gets them.

**An asset deal.** The same three rows are written for a purchase of shares. With `kind: 'asset'` the row for common stock says "The target’s own stock goes, because the buyer holds all of it." In an asset deal the buyer holds none of it. The sellers keep their company, their shares and its past profits, and the buyer’s sheet never had them. "The target’s past profits are part of what the buyer paid for, so they go" and "The price pays the target’s preferred holders too" do not fit either: the money goes to the company that sold, and that company pays its own holders. Right for all three: "The buyer takes over assets and debts. The sellers keep the shares of the old company, so its equity does not come along."

The numbers on every row are right. In the app: no, the drills read only `sheet` and `purchase`. How sure: certain.

### 3. `merger.ts`, `QUICK_RULES`: two of the three rules leave out a condition in `when`

The comment above the rules has it right ("exact as long as nothing else changes"), and so does the P/E rule. The other two do not, and `when` is the text a student would read.

**Yield against cost.** `when` says "It settles the question when one kind of money is used, or when the target’s yield is above or below all of the kinds that are." It leaves out that nothing else may change. Buyer: net income 100, 50 shares, $40. Target: net income 30, 20 shares, $20. Premium 25%, all paid with new debt.

- At 6%, with $150m of new intangibles over 10 years, the rule says "The target earns 6% on its price, and debt costs 4.5% after tax. So the deal is accretive." The model has EPS going from $2.00 to $1.925, which is 3.8% dilutive.
- At 9%, with $20m of synergies, the rule says "So the deal is dilutive." The model is 11.3% accretive.

**Blend the costs.** `when` says "Any mix, as long as there are no synergies, write-ups or fees." It leaves out the target’s own debt being replaced at another rate, which `runMerger` can do. Same two companies, all debt at 6%, and $400m of the target’s debt that moves from 3% to 6%: the rule says accretive, and the model has EPS going from $2.00 to $1.97, which is 1.5% dilutive.

Right: end both with "and nothing else changes: no synergies, no write-ups, no fees, and the target’s debt stays as it is". In the app: no. How sure: certain.

### 4. `merger.ts`, `valueSplit`: `say` gives reasons that do not lead to its result

The three numbers are right. The sentence names the synergies and the premium, and leaves out the fees and the part of the gain that goes to the sellers through their new shares.

- Usual two companies, total price 390.8, all cash, fee for advice 25: "There are no synergies, and the price is $9.2m below the market value. The buyer’s shareholders end up $15.8m worse off." Paying less than the market value cannot make them worse off. The $25m fee does.
- Price at the market value, all stock, fee 10: "There are no synergies, and there is no premium. The buyer’s shareholders end up $8.3m worse off." No reason at all is given.
- Premium 30%, half cash and half stock, $30m of synergies with half in year 1, fee 25, at 10%: "the synergies are worth $214.8m today, and the premium is $120m. The buyer’s shareholders end up $61.7m better off." A reader takes one from the other and gets $94.8m. The fee takes $25m, and the sellers’ new shares take about $8m.

Right: name the fees when there are any, and say what part of what is left goes to the sellers when some of the price is paid in stock. In the app: no, the lesson `ma.synergy` and the drills use only the numbers. How sure: certain.

### 5. `merger.ts`, `yields`, the quick rules and `runMerger`: an answer when a rate was left out

`runMerger` refuses a cash deal without `cashRate`, for a good reason: "Say what the buyer’s cash was earning, because that is what using it costs." `yields` and the yield and blend rules take 0% for the same deal and say "The target earns 6% on its price, and cash costs 0% after tax. So the deal is accretive." It is the same with new debt and no `debtRate`: "debt costs 0% after tax. So the deal is accretive." Right: refuse, with the same words, but only for a kind of money that the deal uses. The drills in `drills/ma/rules.ts` call `yields` with the rate on debt alone, and they are right to.

`runMerger` has a small hole of the same kind. An all-stock deal with `fees: { deal: 40 }` and no `cashRate` runs, though the fee is paid from cash, and leaves out the interest lost on it: 4% accretive, against 2.8% with cash that earned 5%. Right: ask for the rate when cash or fees are above zero. No caller in the app would be refused by that.

In the app: no. How sure: certain about what it does, likely that you want it to refuse.

### 6. `ppa.ts`, `yearsAfter`: the sentence about deferred tax is false when it does not go one way

**It has a peak.** `{ price: 500, bookEquity: 100, kind: 'asset', writeUps: { intangibles: 300, years: 20 } }`: "a deferred tax liability builds up, to $25m by year 20." It builds up to $43.75m in year 15 and then falls to $25m, because the tax return has finished with the intangibles and the books have not.

**It is an asset first.** The same deal with a life of 5 years: "a deferred tax liability builds up, to $25m by year 15." The books write the intangibles off faster than the tax return, so there is a deferred tax asset for eleven years, $41.7m at its highest in year 5, and a liability only from year 12. Books that write intangibles off in less than 15 years are the usual case. Whether it shows depends on how large the intangibles are next to goodwill.

**It is gone, and comes back.** A stock deal, `{ price: 300, bookEquity: 200, writeUps: { intangibles: 40, years: 5, ppe: -20, ppeYears: 10 } }`: "The deferred tax liability shrinks by $1.5m in year 1 and is gone after 10 years." It is gone during year 4. From then on there is a deferred tax asset, which is gone after 10 years. The code looks for the first year that ends at exactly zero.

Right: say what happens at the end of year 1 and at the end, or walk through the years and name the highest point and the change of sign. The numbers and `unwindChart` are right. In the app: no. How sure: certain.

### 7. `merger.ts`, `mergerNotes`: two notes that say too much

"Only amortization makes this deal dilutive" also appears when extra depreciation does just as much. Usual two companies, all debt at 6%, intangibles 60 over 10 years and PP&E 60 over 10 years: the deal is 1.5% dilutive. Without the amortization it is 3% accretive, and without the depreciation it is 3% accretive too. Right: "Without the amortization it would be accretive." The same holds for fees and lost interest.

"The deal uses $500m more cash than the two companies have" appears, marked as grave, when no cash balance was given for either company. Right: leave it out, or ask for the balances. In the app: no. How sure: certain about the first, a matter of taste about the second.

### 8. `ppa.ts`, `runPurchase`: an earnout in an asset deal with a price below the net assets

`{ price: 380, bookEquity: 400, earnout: 100, kind: 'asset', writeUps: { intangibles: 50 } }` lets the tax return deduct all $50m of intangibles, $3.33m a year. A comment in the code says that an earnout can only be deducted once it is paid. Until then the tax return has the $380m that was paid to hand out, and the other assets alone are worth $400m, so nothing is left for the intangibles. The code takes the earnout off goodwill only, and there is just 30 of that. For the same reason the step "The tax return starts again at the same values as the books, so there is no gap between the two" is not true when an earnout is part of the price, though no deferred tax is right.

Source: Treasury Regulations 1.338-6 (goodwill last, and before it the intangibles). In the app: no, it uses earnouts only in stock deals. How sure: certain, and small.

### 9. `merger.ts`, `contribution`: `fair` can be below 0% or above 100%

`fair` is "what part of the combined equity that would earn its owners". Give the usual target (revenue 300, EBITDA 60, against 1,000 and 200) a debt of 1,200 and it is -15% on both lines. Give the buyer a debt of 20,000 and it is 215%. An owner cannot have less than nothing. Right: hold it between 0 and 1, or return null, which already means that there is no answer. In the app: no, the drill `ma.structure/who-owns` keeps both equity values above $100m. How sure: likely.

### 10. `ppa.ts`, `purchaseSteps`: "over the years" when it is one year

A write-up of inventory alone, or of intangibles that last one year, gets "The books will write these off over the years, and the tax return will not." Inventory is sold in year 1. Right: "in year 1". In the app: no. How sure: certain, and very small.

### Very small, one line each

- `accretionTable` promises five values around the deal. For an offer 10% below the market price it shows a premium of 0% and 10% only, so the deal itself is not in the table and nothing is marked.
- `mergerNotes`, the 20% vote: the exchanges count shares outstanding before the issue, and the note divides by diluted shares, so a buyer can be over the line a little before the note says so. The rule itself is right (SEC release 34-107158 of 14 December 2026 describes both exchanges’ rules).
- `footballField` without `of` refuses rows that are all marked as enterprise value with "Every method has to be in the same terms", which they are. It is `of` that is missing.
- `footballField` says "Every method counts the same here, so take the average" when a bar with a weight of 0 is on the chart next to them.

## What I compared

| What | How my version works | Cases | Differences |
| --- | --- | --- | --- |
| `runMerger`, every line and every year | both companies’ income statements before and after, two tax returns, EPS from there | 2,535 deals | none |
| `synergiesToBreakEven`, `highestPremium` | the answer put back into my model, then 5% above and below | 2,500 deals | none |
| `yields`, `QUICK_RULES` on clean deals | against EPS from my model | 1,200 deals | none |
| `bestMix` | every split of the price in steps of 2% | 747 deals | none |
| `valueSplit` | synergies added up over 1,500 years | 1,207 deals | none |
| `contribution` | from the definition | 1,500 deals | none, apart from finding 9 |
| `accretionTable` | cell by cell | 1,179 tables | none, apart from the first of the very small ones |
| `verdict` | direction and rounding | 476 pairs of EPS | none |
| `runPurchase`, 60 years each | books and tax return side by side, month by month, goodwill found by search | 4,000 purchases | finding 8 |
| `openingBalance` | journal entries on the two sheets added together | 3,000 pairs of balance sheets | none |
| `readSpread`, `pill` | odds by halving, holders one at a time | 2,000 of each | none |
| `footballField`, `fromRange`, `fromGrid` | a walk along the line | 6,000 sets | none |
| The three engines on one deal | same cash, same debt and same yearly charges from `runMerger`, `openingBalance` and `runPurchase` | 300 deals | none |
| Every sum in print | worked out as printed | 1,500 deals, 1,500 purchases, 1,500 fields | rounding only |

I read about 400 differently worded sentences with their numbers in them.

Finding 1 did not come out of the comparison. My own version counted from the target’s old books as well, so it had the same hole. I found it by holding a small example against what the comments promise.

Three differences were mine, and I changed my version once I had worked out that the engine was right: which tax rate goes with what, the 7 years for financing fees when nobody says, and an earnout that is not deducted before it is paid.

Facts I looked up: the 20% vote of both exchanges, who can make a 338(h)(10) election, the order in which a price is handed out for tax, 15 years for goodwill and other intangibles (section 197), and an earnout that counts at fair value from the first day. What the engines say about them is right. Outside owners are in the list below.

## Choices I noted and do not call mistakes

- Charges on written-up assets and interest on the target’s old debt are taxed at the target’s rate, and everything else at the buyer’s.
- Financing fees are spread over 7 years and write-ups over 10 unless the caller says.
- In a stock deal the old deferred tax stays. That is right: the whole gap is the old one plus the write-up. The one part that would go is deferred tax on the target’s old goodwill, and a balance sheet does not show how much that is.
- Outside owners of the target’s subsidiaries stay at their book amount. US rules want them at fair value on the day (ASC 805-20-30-1), and goodwill would move by the difference.

## The tests

34 tests, about a second and a half, the same every time. 16 pass, and most of those compare an engine with my version on hundreds of random inputs. 18 are `it.fails`, one or more for each finding, and I checked that each one fails for the reason in its comment. I also put 20 mistakes into a scratch copy of the engines, one at a time, such as a fee left out of the lost interest or goodwill deducted over 10 years. The tests noticed all 20.

## What I did not get to

`accretionTable`, `goodwillChart`, `unwindChart` and `DIALS` were checked as numbers, not as pictures on a page. There is no function in these files for goodwill impairment after the deal, tender offers, waiting periods or shareholder votes, so there was nothing to check there.

## What came of it (Claude, December 31)

All ten findings were right, and all of them are in, with the four very small ones. The tests that failed pass now.

1. **An asset deal or an election** deducts again what the target's old tax return had used up already, or loses what it still had.
2. **The opening balance sheet** has true reasons for a buyout and for an asset deal.
3. and 5. **The quick rules** say what may not change, settle a deal when the yield is at one end of a mix, and ask for a rate that was left out. So does the full model when only the fees come out of cash.
4. **Who gains** names the fees, and what the sellers carry when they hold shares afterwards.
6. and 7. What is said about deferred tax follows the years: it can peak, change sides, or start as an asset.
8. **An earnout** stays out of the deductions until it is paid, through intangibles and equipment too.
9. and 10. A fair part of the company is between nothing and all of it, and one year is not "over the years".

The choices at the end stay as they are.
