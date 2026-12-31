# R1 accounting review

**The statement arithmetic reconciles under the engine's assumptions. Two lease drills can mark a correct answer wrong.** The most important teaching fixes concern construction revenue, unpaid customer invoices, tax losses and the distinction between EBITDA and adjusted EBITDA.

I worked from the questions and input ranges first, then compared my figures with the engine, including the tax split, cash flow classifications and individual balance sheet lines. I read the questions, line explanations, spoken answers, explanations for unchanged lines and feedback on common mistakes. The full grid covers **87 events, 141 stages and 250,161 combinations of event, stage and inputs**. I reviewed the accounting code at `757ebcf`. No engine files changed in this review.

Stages start at 0 and can appear alone in a [drill](../../src/drills/walks.ts#L31). Findings are in order of likely harm to a student. **Tested** means the [R1 tests](../../test/finance/review/r1-codex.test.ts) reproduce the problem. A correct calculation can still depend on a missing fact.

## Fix first

### 1. Give lease students the precision the grader uses

**High confidence. Both cases tested.** The [grader](../../src/core/check.ts#L37) allows the greater of $0.05m and 0.5% for these lines. It accepts the unrounded answers below. Rounding the answer to one decimal as shown in the exercise can put it outside that tolerance.

- [`finance-lease`](../../src/finance/events/leases.ts#L76), stage 1, seed 43. A four-year $50m lease shows a $14.4m payment, including $3m interest. The tax saving is 25% of ($12.5m amortization + $3m interest), or $3.875m. Cash changes by -$10.525m, which rounds to **-$10.5m**. The engine uses a $14.42957462m payment, gets -$10.55457462m and wants **-$10.6m** on both `cf.change` and `bs.cash`.
- [`operating-lease`](../../src/finance/events/leases.ts#L38), stage 1, seed 391. The opening balance shown is $58.3m. Rent of $15m less 9% of $58.3m gives a $9.753m reduction in both the right-of-use asset and the liability. **-$9.8m** is rejected on `bs.rouAsset` and `bs.leases`. The full present value gives -$9.74897m, displayed as **-$9.7m**.

Use consistent inputs in the question and answer, or accept either rounding path on the affected lines. The underlying split of interest, principal and rent is sound.

### 2. A long contract alone does not establish revenue or a receivable

**High confidence.** [`builder-contract`](../../src/finance/events/revenue.ts#L191), stage 0. The answer takes 40% of $200m as revenue and puts the unpaid $30m in receivables. Specify that the customer controls the work as built, 40% measures progress faithfully and the builder has an unconditional right to the $80m earned. Then $64m of costs and $50m collected give $12m of net income and -$18m of cash.

If further performance is required to claim the $30m, it is a contract asset. If no over-time criterion is met and control has yet to transfer, revenue can be zero. The builder still owes work even if it has no contract liability. [ASC 606-10-25-27 and 45-1 through 45-4][revenue]

### 3. A customer can owe money before paying or receiving service

**High confidence. Tested.** [`contract-signed`](../../src/finance/events/revenue.ts#L165), stage 0. The prompt says no work and no cash. The answer adds that nothing is due, and feedback on `bs.deferredRevenue` requires cash first. If an enforceable, noncancellable contract makes $20m unconditionally due at signing, receivables and the contract liability both rise $20m. Cash and earnings stay flat. Add “nothing is due yet” to justify the empty entry. This feedback is in the event library. The walk generator excludes stages with no movement. [ASC 606-10-45-2 through 45-4][revenue]

### 4. A loss carryforward and its valuation allowance need separate facts

**High confidence.** The test is how much of the tax benefit is more likely than not to be realized, weighing positive and negative evidence and all available sources of taxable income. [ASC 740-10-30-5(e), 17 and 18][taxes]

- [`valuation-allowance`](../../src/finance/events/taxes.ts#L103), stage 0. “No longer expects enough profit” becomes no profit and a full $10m charge. If $4m of the asset is still supportable, the allowance is $6m, net income falls $6m and cash stays flat. Specify that none is expected to be usable to justify $10m. A full allowance does not predict zero future earnings.
- [`net-operating-loss`](../../src/finance/events/taxes.ts#L59), stages 0 and 1. Expecting profit soon is insufficient by itself. State that the full $10m deferred tax asset was recognized net of allowances on the $40m loss. Year two then has $15m current tax, $10m deferred expense, $75m net income and $85m cash inflow. With a full prior allowance released as the loss is used, net deferred expense is zero and income is $85m for the same cash. The largest loss in the inputs covers 75% of profit, within the usual [post-2017 federal limit][nol].

### 5. Label the long-lived asset adjustment

**High confidence.** [`restructuring`](../../src/finance/events/operations.ts#L203), stage 0 **(tested)**, calls the $30m decline “reported EBITDA.” The $30m severance and $20m equipment loss lower plain EBITDA by **$50m**. Neither is depreciation or amortization. Excluding the equipment loss gives the handbook's **adjusted EBITDA** decline of $30m. Excluding genuinely exceptional severance as well would bring the change to zero. In [`ppe-write-down`](../../src/finance/events/writedowns.ts#L64), stage 0, the same distinction gives a $40m decline before adjustment and zero after. The unchanged-line note there explains the convention correctly. Use that label in the spoken answers. [SEC guidance, question 103.01][ebitda]

### 6. The last collection does not reveal the cycle's profit

**High confidence. Tested.** [`trading-cycle`](../../src/finance/events/inventory.ts#L85), stage 3, asks for the whole cycle after disclosing only a $100m collection. At 25% tax, $40m cost leaves $45m cash over the cycle and $60m cost leaves $30m. Both inputs produce the same question. Include cost and tax or ask just about collection. Cash rises $100m, receivables fall $100m and net income stays flat in either case.


## Other answers a student could repeat incorrectly

### 7. Separate the goodwill charge from the value shortfall

**High confidence.** [`goodwill-deductible`](../../src/finance/events/writedowns.ts#L40), stage 0 **(tested)**, says a $100m charge means the business is worth $100m less. The entries themselves make the distinction clear. Goodwill falls $100m, the deferred tax asset rises $25m and net assets fall **$75m**, with no immediate cash effect. For fully deductible goodwill, enough goodwill to absorb the loss and a realizable tax benefit, a $75m reporting-unit shortfall at 25% gives a $100m charge after solving for the tax effect.

In [`goodwill-write-down`](../../src/finance/events/writedowns.ts#L14), stage 0, the test compares the reporting unit's carrying amount with its fair value. The loss is capped at allocated goodwill, so even a nondeductible charge need not measure the fall in the acquired company's value. Use the stated tax treatment. A qualifying stock acquisition can receive asset treatment for tax. [ASC 350-20-35-8 and 8B, example 2][goodwill] and [26 USC 338][election]

### 8. Remeasure a liability earnout at fair value

**High confidence.** [`earnout`](../../src/finance/events/acquisitions.ts#L252), stage 1, treats the change in expected future payment from $20m to $30m as a $10m expense. State that the liability's **current fair value** rose from $20m to $30m due to performance since closing. If expected payout is $30m and fair value is $27m, the expense is $7m. The charge affects earnings, leaves cash unchanged and does not reopen goodwill. New evidence about acquisition-date facts during the measurement period can differ.

I initially put this cost below operating income. The engine uses operating expense. Both presentations can be supported, so I accepted the engine's classification. [ASC 805-30-35-1 and section 12.023][deals]

### 9. A credit loss provision can change before anyone defaults

**High confidence. Tested.** [`bad-debts`](../../src/finance/events/writedowns.ts#L160), stage 1. Writing off $4m against an $8m allowance reduces gross receivables and the allowance equally. Net receivables, cash and income stay flat for that entry. The last sentence says a new charge requires actual losses beyond the allowance. Reassess expected losses at each reporting date. If the remaining receivables now need $6m of coverage, the $4m remaining allowance needs a $2m expense now. [ASC 326-20-35-1 and 35-8][credit]

### 10. Deferred tax can reverse while deductions continue

**High confidence.** [`faster-tax-depreciation`](../../src/finance/events/taxes.ts#L23), stage 0 **(tested)**, says book depreciation continues after tax depreciation runs out. That fits the 100% setting. With 60% deducted on $100m over five years, book depreciation is $20m and the first-year deferred tax liability is $10m at 25%. In each remaining year tax still deducts $10m, book charges $20m and the liability falls $2.5m. Stage 1 computes that correctly. The 80% setting has the same issue.

In [`longer-life`](../../src/finance/events/capital.ts#L272), stage 0, a $12m fall in book depreciation adds $3m of deferred expense at 25%. The prompt fixes neither opening tax basis nor the tax schedule. The difference could shrink a deferred tax asset. Assume equal opening bases and continued tax depreciation on the original five-year schedule to explain the new liability. [ASC 740, temporary differences][taxes]

### 11. The cost difference gives the change in the LIFO reserve

**High confidence.** [`lifo-instead`](../../src/finance/events/inventory.ts#L175), stage 0. A $20m excess of LIFO cost over FIFO cost widens the inventory difference by $20m, holding purchases fixed. If the opening FIFO inventory exceeded LIFO inventory by $30m, the closing difference is $50m. The $15m reduction in current net income and $5m cash tax saving are correct. Label the balance sheet numbers as current-period changes or give equal opening balances. [LIFO reserve reconciliation, example 3][lifo]

### 12. A repurchase can make loss per share worse

**High confidence.** [`buyback`](../../src/finance/events/equity.ts#L51), stage 0. The answer says fewer shares raise earnings per share. With a $10m loss and 10m weighted-average shares, EPS is -$1.00. With 8m shares it is -$1.25. Specify positive unchanged earnings available to common shareholders and a lower weighted-average count. The $50m entry isolates the buyback. The separate 1% excise tax comment needs the covered-corporation, netting and exception qualifications. [Basic EPS, paragraph 8][eps] and [26 USC 4501][excise]

### 13. Distinguish net income from income available to common

**High confidence.** [`preferred-stock`](../../src/finance/events/equity.ts#L193), stage 0, says the security is equity because it is stock. Specify nonredeemable equity-classified preferred. Mandatory redemption can require liability treatment. Stage 1 **(tested)** correctly leaves net income flat and lowers income available to common by $8m, but the [generated note](../../src/finance/events/words.ts#L180) says the whole income statement is unchanged. Limit that note to net income. [ASC 480-10-25-4][debt] and [basic EPS][eps]

### 14. Measure the inventory loss using net realizable value

**High confidence.** [`inventory-write-down`](../../src/finance/events/writedowns.ts#L97), stage 0. The engine uses $30m of gross selling price as the new basis for $50m of inventory. State that this is net realizable value for ordinary FIFO or average-cost inventory. With $2m still needed to complete, dispose of or transport the goods, the new basis would be $28m and the loss $22m. The current code correctly puts the stipulated $20m loss in cost of sales, reduces EBITDA and uses the lower basis at sale in stage 1. [ASC 330-10-35-1B][inventory]

### 15. Separate declaring a dividend from paying it

**High confidence.** [`dividend-paid`](../../src/finance/events/equity.ts#L90), stage 0. The answer reduces retained earnings and cash by $20m. Say the dividend was declared and paid in this period. If already accrued at the last close, payment reduces the payable and cash, with no second charge to retained earnings. [`dividend-declared`](../../src/finance/events/equity.ts#L106), stages 0 and 1, correctly illustrates both dates. Its first explanation could say “liabilities rise and equity falls by the same amount” to make the unchanged total clear. [Cash dividend entries][dividends]

### 16. Size alone does not establish discontinued operations

**High confidence.** [`sell-division`](../../src/finance/events/sales.ts#L74), stage 0. The $120m gain is sound. The final sentence uses the division's size as the test. The disposal needs to represent a strategic shift with a major effect on operations and financial results. When it qualifies, discontinued operations includes the component's results and the disposal gain or loss, net of tax. [ASC 205-20-45-1B][disposal]


## Smaller prompt and explanation fixes

**High confidence in the distinctions below.** The amounts work with the indicated assumptions. Where the wording already suggests an assumption, I would change the explanation before changing the numbers.

| Finding | What to clarify |
| --- | --- |
| 17. [`growth-uses-cash`](../../src/finance/events/operations.ts#L137), stage 0 | The engine derives $90m cost of goods sold from a 10% pretax margin on $100m. Cost of sales of $70m and SG&A of $20m give the same pretax profit and a different gross profit. Say all expenses are cost of sales and there are no noncash charges to support the line answers and -$17.5m cash change. |
| 18. [`financing-fees`](../../src/finance/events/debt.ts#L175), stage 0 | The unchanged prepaid line says the fee used to be an asset. The lender's $5m withheld fee is a discount. The change to net presentation concerned debt issuance costs such as eligible third-party fees. The initial $195m net debt is right. Stage 1 explicitly uses straight-line amortization, so $16m cash interest plus $1m noncash is correct here. The usual method is effective interest unless the difference is immaterial. [ASU 2015-03, BC4][fees] and [debt guidance, section 3.4][debt] |
| 19. [`factoring`](../../src/finance/events/operations.ts#L173), stage 0, and [`marketplace-net`](../../src/finance/events/revenue.ts#L212), stages 0 and 1 | The factoring feedback deduces sale accounting from transfer of default risk. Stipulate a qualifying transfer of control, including legal isolation, the buyer's ability to pledge or exchange and no retained effective control. The marketplace feedback uses ownership as the test. Specify that the marketplace only arranges the sale and never controls the goods before transfer. That supports $15m net revenue and $85m payable. [ASC 860-10-40-5][transfer] and [ASC 606-10-55-36 through 55-40][revenue] |
| 20. [`capitalized-software`](../../src/finance/events/capital.ts#L207), stage 0, and [`capitalize-instead`](../../src/finance/events/capital.ts#L239), stage 0 | Internal use and a three-year life alone do not qualify all software spending. The second answer makes capitalization sound elective. Specify eligible development payroll after recognition criteria are met and exclude training. The capitalization, amortization and cash flow calculations then work. [ASC 350-40 and amendments][software] |
| 21. [`buy-company-debt`](../../src/finance/events/acquisitions.ts#L64), stage 1 | $24m of interest is 34.3% of $70m incremental EBITDA. Keep the interview assumption of full deduction and add the handbook caveat. The actual federal limit depends on the taxpayer's adjusted taxable income, interest income and exceptions. The target figures alone cannot establish disallowance. [Federal interest limitation][interest] |
| 22. [`customers-pay-later`](../../src/finance/events/operations.ts#L99) and [`pays-suppliers-later`](../../src/finance/events/operations.ts#L118), stage 0 | The answers treat annual sales as credit sales and cost of goods sold as purchases on credit, spread evenly. State those assumptions. Supplier credit of $730m over 365 days supports the $10m five-day increase. Inventory growth or a cash component changes that base. |
| 23. [`capitalized-interest`](../../src/finance/events/capital.ts#L168), stage 0 | The answer capitalizes all $20m paid. Say $200m was spent before the year started and construction continued all year. Otherwise average accumulated expenditures may support less than the full interest bill. Investing classification of qualifying capitalized interest is correct. [Interest capitalization, paragraphs 12 through 15][construction] and [ASC 230-10-45-13(c)][cashflows] |
| 24. [`tax-credit`](../../src/finance/events/taxes.ts#L192), stage 0 | The engine takes $5m straight off tax. Use a generic fully usable credit or specify a net $5m benefit after any deduction adjustment. The federal research credit can affect deductible research expenditures depending on the election. [Form 6765, section 280C election][research] |
| 25. [`cash-cost`](../../src/finance/events/operations.ts#L55), stage 0 | The feedback assumes the ads have run. Specify that fact in the question. Paying today for future ad placement can leave a prepaid asset. [ASC 720-35-25-1][ads] |
| 26. [`refinance`](../../src/finance/events/debt.ts#L214), stage 1 | The interest explanation describes a fall from 9% to 6% as a 3% lower rate. Say three percentage points. The $6m savings on $200m and $4.5m after tax are right. |
| 27. [`subscription`](../../src/finance/events/revenue.ts#L63), stage 1 **(tested)** | The same $12m unearned balance can represent six remaining months of a $24m membership or three of a $48m membership. The revenue explanation asserts a duration the question omits. Drop the month count. Both give $9m income and -$3m cash. |

## A separate issue in the statement checker

**28. High confidence. Tested.** Combining [`earnout`](../../src/finance/events/acquisitions.ts#L230), stage 0, and [`dividend-declared`](../../src/finance/events/equity.ts#L106), stage 0, produces a false retained earnings warning in [`audit`](../../src/finance/statements.ts#L63). Each passes alone. Start with $300m cash, $200m paid-in capital and $100m retained earnings. Pay $100m for $70m equipment and $50m goodwill with a $20m earnout liability. Declare a further $20m dividend payable next year.

Closing assets and claims are each $320m. Accruals rise $40m, retained earnings fall $20m and cash dividends are zero. The checker tries either zero or all $40m as the unpaid dividend. Track the dividend payable separately or mark this check indeterminate when the amount cannot be inferred. This is a combined-year checker issue. Both single-event entries are correct.

## Conventions I kept

- I treated the acquisitions as business combinations with only the stated identifiable assets and liabilities and no extra target cash. Make that convention visible, especially when the target's sole listed asset is equipment. A pure asset purchase can require a cost allocation without goodwill. The customer-list example gives $25m deferred tax liability and $125m goodwill. The 80% purchase uses the stated equal per-share value, recognizes $20m noncontrolling interest, and includes the whole subsidiary's $15m of income before assigning $3m to outside owners. [ASC 805, chapters 2 and 5][deals]
- Equity-method income increases the stake by $12m without cash. The $3m distribution from profit reduces the stake and gives an operating inflow, assuming no incremental tax. A return of investment can belong in investing. Apply the chosen cumulative-earnings or nature-of-distribution policy consistently. [ASC 230-10-45-21D][cashflows]
- Payment-in-kind interest compounds on $110m in year two, so the $11m expense adds debt without a second financing inflow. Refinancing at carrying amount with new lenders gives separate $200m proceeds and repayment. An early repayment premium is a financing outflow. Ordinary interest and finance lease principal split between operations and financing. [ASC 230 and ASC 842 cash flow guidance][cashflows]
- I used the stated current deductions and the handbook's cash tax convention. Stock pay is an EBITDA expense with a noncash add-back. The separate exercise raises $20m financing cash without a second compensation expense under the stated no-tax assumption. I found no reason to change these conventions.

