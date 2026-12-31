/** Known answers. Each was worked out on paper from the question as it is asked, for every event in the library, so the engine has to find the same lines and the same amounts, and nothing else may move. */
import { describe, expect, it } from 'vitest';
import { isLine, LINES } from '~/finance/accounts';
import { eventById, EVENTS, runningTotal, type Values } from '~/finance/events';

/**
 * The answer key. An event and its numbers, then one line per stage: net income, cash and each side of the balance sheet, then the other lines that move.
 * The cash flow statement starts with net income, and retained earnings follow it unless the key gives them.
 */
const KEY = `
cash-sale: amount 10, tax 0.25
  7.5  7.5  7.5 | is revenue 10, taxCurrent 2.5
credit-sale: amount 100, tax 0.25
  75  -25  75 | is revenue 100, taxCurrent 25 | cf receivables -100 | bs receivables 100
  0  100  0 | cf receivables 100 | bs receivables -100
cash-cost: amount 10, tax 0.25
  -7.5  -7.5  -7.5 | is sga 10, taxCurrent -2.5
accrued-wages: amount 8, tax 0.25
  -6  2  2 | is sga 8, taxCurrent -2 | cf accrued 8 | bs accrued 8
  0  -8  -8 | cf accrued -8 | bs accrued -8

# 365 / 365 = 1 a day, for 10 days
customers-pay-later: revenue 365, days 10
  0  -10  0 | cf receivables -10 | bs receivables 10
# 730 / 365 = 2 a day, for 5 days
pays-suppliers-later: cogs 730, days 5
  0  10  10 | cf payables 10 | bs payables 10
# profit 10, tax 2.5; working capital takes 20 + 10 - 5 = 25
growth-uses-cash: sales 100, margin 0.1, receivables 0.2, inventory 0.1, payables 0.05, tax 0.25
  7.5  -17.5  12.5 | is revenue 100, cogs 90, taxCurrent 2.5 | cf receivables -20, inventory -10, payables 5 | bs receivables 20, inventory 10, payables 5
# profit 30, tax 7.5; working capital takes 60 + 60 - 10 = 110
growth-uses-cash: sales 200, margin 0.15, receivables 0.3, inventory 0.3, payables 0.05, tax 0.25
  22.5  -87.5  32.5 | is revenue 200, cogs 170, taxCurrent 7.5 | cf receivables -60, inventory -60, payables 10 | bs receivables 60, inventory 60, payables 10
# 97 from the bank and 0.75 of tax saved
factoring: amount 100, discount 0.03, tax 0.25
  -2.25  97.75  -2.25 | is otherIncome -3, taxCurrent -0.75 | cf receivables 100 | bs receivables -100
interest-on-cash: cash 200, rate 0.04, tax 0.25
  6  6  6 | is interestIncome 8, taxCurrent 2
# 50 of charges, 12.5 less tax; only the 30 is paid
restructuring: severance 30, equipment 20, tax 0.25
  -37.5  -17.5  -37.5 | is sga 30, writeDowns 20, taxCurrent -12.5 | cf writeDowns 20 | bs ppe -20
new-business: raise 20, machine 10, beans 4, sales 12, tax 0.25
  0  20  20 | cf stockIssued 20 | bs commonStock 20
  0  -10  0 | cf capex -10 | bs ppe 10
  0  0  4 | cf inventory -4, payables 4 | bs inventory 4, payables 4
  6  10  6 | is revenue 12, cogs 4, taxCurrent 2 | cf inventory 4 | bs inventory -4
  -0.75  -3.75  -4.75 | is depreciation 1, taxCurrent -0.25 | cf da 1, payables -4 | bs ppe -1, payables -4

inventory-cash: cost 100, price 180, tax 0.25
  0  -100  0 | cf inventory -100 | bs inventory 100
  60  160  60 | is revenue 180, cogs 100, taxCurrent 20 | cf inventory 100 | bs inventory -100
inventory-cash: cost 120, price 200, tax 0.4
  0  -120  0 | cf inventory -120 | bs inventory 120
  48  168  48 | is revenue 200, cogs 120, taxCurrent 32 | cf inventory 120 | bs inventory -120
trading-cycle: cost 60, price 100, tax 0.25
  0  0  60 | cf inventory -60, payables 60 | bs inventory 60, payables 60
  0  -60  -60 | cf payables -60 | bs payables -60
  30  -10  30 | is revenue 100, cogs 60, taxCurrent 10 | cf receivables -100, inventory 60 | bs receivables 100, inventory -60
  0  100  0 | cf receivables 100 | bs receivables -100
# three months of 8% on 100 is 2, so 58 before tax
seasonal-build: cost 100, price 160, rate 0.08, tax 0.25
  0  0  100 | cf inventory -100, debtIssued 100 | bs inventory 100, revolver 100
  43.5  43.5  -56.5 | is revenue 160, cogs 100, interestExpense 2, taxCurrent 14.5 | cf inventory 100, debtRepaid -100 | bs inventory -100, revolver -100
# three months of 12% on 150 is 4.5, so 85.5 before tax
seasonal-build: cost 150, price 240, rate 0.12, tax 0.3
  0  0  150 | cf inventory -150, debtIssued 150 | bs inventory 150, revolver 150
  59.85  59.85  -90.15 | is revenue 240, cogs 150, interestExpense 4.5, taxCurrent 25.65 | cf inventory 150, debtRepaid -150 | bs inventory -150, revolver -150
factory-wages: wages 20, value 80, sold 0.5, tax 0.25
  0  -20  0 | cf inventory -20 | bs inventory 20
  22.5  32.5  22.5 | is revenue 40, cogs 10, taxCurrent 7.5 | cf inventory 10 | bs inventory -10
lifo-instead: gap 20, tax 0.25
  -15  5  -15 | is cogs 20, taxCurrent -5 | cf inventory 20 | bs inventory -20
# 30 goes back to customers and the tax bill drops by 3
customer-returns: refund 30, cost 0.6, tax 0.25
  -9  -27  -9 | is revenue -30, cogs -18, taxCurrent -3 | cf inventory -18 | bs inventory 18

customer-prepays: amount 120, cost 40, tax 0.25
  0  120  120 | cf deferredRevenue 120 | bs deferredRevenue 120
  60  -60  -60 | is revenue 120, cogs 40, taxCurrent 20 | cf deferredRevenue -120 | bs deferredRevenue -120
customer-prepays: amount 60, cost 20, tax 0.3
  0  60  60 | cf deferredRevenue 60 | bs deferredRevenue 60
  28  -32  -32 | is revenue 60, cogs 20, taxCurrent 12 | cf deferredRevenue -60 | bs deferredRevenue -60
subscription: amount 24, months 6, tax 0.25
  9  21  21 | is revenue 12, taxCurrent 3 | cf deferredRevenue 12 | bs deferredRevenue 12
  9  -3  -3 | is revenue 12, taxCurrent 3 | cf deferredRevenue -12 | bs deferredRevenue -12
subscription: amount 48, months 3, tax 0.25
  9  45  45 | is revenue 12, taxCurrent 3 | cf deferredRevenue 36 | bs deferredRevenue 36
  27  -9  -9 | is revenue 36, taxCurrent 9 | cf deferredRevenue -36 | bs deferredRevenue -36
gift-cards: amount 100, used 0.9, cost 0.6, tax 0.25
  0  100  100 | cf deferredRevenue 100 | bs deferredRevenue 100
  27  -9  -63 | is revenue 90, cogs 54, taxCurrent 9 | cf inventory 54, deferredRevenue -90 | bs inventory -54, deferredRevenue -90
  7.5  -2.5  -2.5 | is revenue 10, taxCurrent 2.5 | cf deferredRevenue -10 | bs deferredRevenue -10
gift-cards: amount 200, used 0.8, cost 0.5, tax 0.3
  0  200  200 | cf deferredRevenue 200 | bs deferredRevenue 200
  56  -24  -104 | is revenue 160, cogs 80, taxCurrent 24 | cf inventory 80, deferredRevenue -160 | bs inventory -80, deferredRevenue -160
  28  -12  -12 | is revenue 40, taxCurrent 12 | cf deferredRevenue -40 | bs deferredRevenue -40
customer-deposit: price 50, deposit 10, cost 30, tax 0.25
  0  10  10 | cf deferredRevenue 10 | bs deferredRevenue 10
  15  35  5 | is revenue 50, cogs 30, taxCurrent 5 | cf inventory 30, deferredRevenue -10 | bs inventory -30, deferredRevenue -10
customer-deposit: price 80, deposit 20, cost 30, tax 0.4
  0  20  20 | cf deferredRevenue 20 | bs deferredRevenue 20
  30  40  10 | is revenue 80, cogs 30, taxCurrent 20 | cf inventory 30, deferredRevenue -20 | bs inventory -30, deferredRevenue -20
contract-signed: total 60, years 3, tax 0.25
  0  0  0
  15  15  15 | is revenue 20, taxCurrent 5
# 40% of 200 is earned, at a cost of 64; 50 is paid and 30 is still to come
builder-contract: total 200, done 0.4, cost 0.8, paid 50, tax 0.25
  12  -18  12 | is revenue 80, cogs 64, taxCurrent 4 | cf receivables -30 | bs receivables 30
# half of 400 is earned, at a cost of 180; 40 is paid and 160 is still to come
builder-contract: total 400, done 0.5, cost 0.9, paid 40, tax 0.25
  15  -145  15 | is revenue 200, cogs 180, taxCurrent 5 | cf receivables -160 | bs receivables 160
marketplace-net: sales 100, fee 0.15, tax 0.25
  11.25  96.25  96.25 | is revenue 15, taxCurrent 3.75 | cf payables 85 | bs payables 85
  0  -85  -85 | cf payables -85 | bs payables -85

prepaid-insurance: amount 12, months 3, tax 0.25
  0  -12  0 | cf prepaid -12 | bs prepaid 12
  -2.25  0.75  -2.25 | is sga 3, taxCurrent -0.75 | cf prepaid 3 | bs prepaid -3
prepaid-insurance: amount 24, months 7, tax 0.25
  0  -24  0 | cf prepaid -24 | bs prepaid 24
  -10.5  3.5  -10.5 | is sga 14, taxCurrent -3.5 | cf prepaid 14 | bs prepaid -14
# the books take the cost now and the tax return takes it when it is paid
warranty: amount 10, tax 0.25
  -7.5  0  2.5 | is cogs 10, taxDeferred -2.5 | cf deferredTax -2.5, accrued 10 | bs dta 2.5, accrued 10
  0  -7.5  -10 | is taxCurrent -2.5, taxDeferred 2.5 | cf deferredTax 2.5, accrued -10 | bs dta -2.5, accrued -10
lawsuit: expected 20, extra 5, tax 0.25
  -15  5  5 | is sga 20, taxCurrent -5 | cf accrued 20 | bs accrued 20
  -3.75  -23.75  -23.75 | is sga 5, taxCurrent -1.25 | cf accrued -20 | bs accrued -20
lawsuit: expected 50, extra 10, tax 0.3
  -35  15  15 | is sga 50, taxCurrent -15 | cf accrued 50 | bs accrued 50
  -7  -57  -57 | is sga 10, taxCurrent -3 | cf accrued -50 | bs accrued -50

depreciation-up: amount 10, tax 0.25
  -7.5  2.5  -7.5 | is depreciation 10, taxCurrent -2.5 | cf da 10 | bs ppe -10
depreciation-up: amount 10, tax 0.4
  -6  4  -6 | is depreciation 10, taxCurrent -4 | cf da 10 | bs ppe -10
depreciation-up: amount 10, tax 0
  -10  0  -10 | is depreciation 10 | cf da 10 | bs ppe -10
buys-factory: cost 100, life 10, tax 0.25
  0  -100  0 | cf capex -100 | bs ppe 100
  -7.5  2.5  -7.5 | is depreciation 10, taxCurrent -2.5 | cf da 10 | bs ppe -10
capex-and-depreciation: capex 30, depreciation 12, tax 0.25
  -9  -27  -9 | is depreciation 12, taxCurrent -3 | cf da 12, capex -30 | bs ppe 18
factory-with-debt: cost 100, rate 0.1, life 10, tax 0.25
  0  0  100 | cf capex -100, debtIssued 100 | bs ppe 100, debt 100
  -15  -5  -15 | is depreciation 10, interestExpense 10, taxCurrent -5 | cf da 10 | bs ppe -10
  -67.5  -77.5  -167.5 | is writeDowns 90, taxCurrent -22.5 | cf writeDowns 90, debtRepaid -100 | bs ppe -90, debt -100
# 10 of depreciation and 16 of interest; then 190 is written off and 200 paid back, with 57 less tax
factory-with-debt: cost 200, rate 0.08, life 20, tax 0.3
  0  0  200 | cf capex -200, debtIssued 200 | bs ppe 200, debt 200
  -18.2  -8.2  -18.2 | is depreciation 10, interestExpense 16, taxCurrent -7.8 | cf da 10 | bs ppe -10
  -133  -143  -333 | is writeDowns 190, taxCurrent -57 | cf writeDowns 190, debtRepaid -200 | bs ppe -190, debt -200
equipment-unpaid: amount 30
  0  0  30 | bs ppe 30, payables 30
  0  -30  -30 | cf capex -30 | bs payables -30
# 20 of interest joins the cost, so 220 is depreciated over 10 years
capitalized-interest: cost 200, rate 0.1, life 10, tax 0.25
  0  -20  0 | cf capex -20 | bs ppe 20
  -31.5  -9.5  -31.5 | is depreciation 22, interestExpense 20, taxCurrent -10.5 | cf da 22 | bs ppe -22
# 15 of interest joins the cost, so 315 is depreciated over 15 years
capitalized-interest: cost 300, rate 0.05, life 15, tax 0.2
  0  -15  0 | cf capex -15 | bs ppe 15
  -28.8  -7.8  -28.8 | is depreciation 21, interestExpense 15, taxCurrent -7.2 | cf da 21 | bs ppe -21
capitalized-software: amount 30, life 3, tax 0.25
  0  -30  0 | cf capex -30 | bs intangibles 30
  -7.5  2.5  -7.5 | is amortization 10, taxCurrent -2.5 | cf da 10 | bs intangibles -10
# 30 less expense and 10 of amortization, so 20 more profit and 5 more tax
capitalize-instead: amount 30, life 3, tax 0.25
  15  -5  15 | is rd -30, amortization 10, taxCurrent 5 | cf da 10, capex -30 | bs intangibles 20
capitalize-instead: amount 60, life 4, tax 0.25
  33.75  -11.25  33.75 | is rd -60, amortization 15, taxCurrent 11.25 | cf da 15, capex -60 | bs intangibles 45
# 24 a year becomes 12, and the tax return does not notice
longer-life: book 120, before 5, after 10, tax 0.25
  9  0  12 | is depreciation -12, taxDeferred 3 | cf da -12, deferredTax 3 | bs ppe 12, dtl 3
# 30 a year becomes 12
longer-life: book 180, before 6, after 15, tax 0.3
  12.6  0  18 | is depreciation -18, taxDeferred 5.4 | cf da -18, deferredTax 5.4 | bs ppe 18, dtl 5.4

goodwill-write-down: amount 100, tax 0.25
  -100  0  -100 | is writeDowns 100 | cf writeDowns 100 | bs goodwill -100
goodwill-deductible: amount 100, tax 0.25
  -75  0  -75 | is writeDowns 100, taxDeferred -25 | cf writeDowns 100, deferredTax -25 | bs goodwill -100, dta 25
ppe-write-down: amount 40, tax 0.25
  -30  10  -30 | is writeDowns 40, taxCurrent -10 | cf writeDowns 40 | bs ppe -40
intangible-write-down: amount 60, tax 0.25
  -45  0  -60 | is writeDowns 60, taxDeferred -15 | cf writeDowns 60, deferredTax -15 | bs intangibles -60, dtl -15
inventory-write-down: cost 50, loss 20, extra 5, tax 0.25
  -15  5  -15 | is cogs 20, taxCurrent -5 | cf inventory 20 | bs inventory -20
  3.75  33.75  3.75 | is revenue 35, cogs 30, taxCurrent 1.25 | cf inventory 30 | bs inventory -30
inventory-write-down: cost 80, loss 40, extra 10, tax 0.4
  -24  16  -24 | is cogs 40, taxCurrent -16 | cf inventory 40 | bs inventory -40
  6  46  6 | is revenue 50, cogs 40, taxCurrent 4 | cf inventory 40 | bs inventory -40
# using the allowance takes the same amount off what is owed and off the allowance
bad-debts: owed 200, share 0.04, tax 0.25
  -6  2  -6 | is sga 8, taxCurrent -2 | cf receivables 8 | bs receivables -8
  0  0  0

sale-at-gain: book 60, gain 40, tax 0.25
  30  90  30 | is otherIncome 40, taxCurrent 10 | cf gains -40, saleProceeds 100 | bs ppe -60
sale-at-loss: book 60, loss 20, tax 0.25
  -15  45  -15 | is otherIncome -20, taxCurrent -5 | cf gains 20, saleProceeds 40 | bs ppe -60
sale-at-loss: book 100, loss 10, tax 0.2
  -8  92  -8 | is otherIncome -10, taxCurrent -2 | cf gains 10, saleProceeds 90 | bs ppe -100
# 300 for things on the books at 180
sell-division: ppe 100, inventory 30, goodwill 50, gain 120, tax 0.25
  90  270  90 | is otherIncome 120, taxCurrent 30 | cf gains -120, saleProceeds 300 | bs ppe -100, inventory -30, goodwill -50
# 150 for things on the books at 90
sell-division: ppe 60, inventory 10, goodwill 20, gain 60, tax 0.4
  36  126  36 | is otherIncome 60, taxCurrent 24 | cf gains -60, saleProceeds 150 | bs ppe -60, inventory -10, goodwill -20

loan-life: amount 100, rate 0.08, tax 0.25
  0  100  100 | cf debtIssued 100 | bs debt 100
  -6  -6  -6 | is interestExpense 8, taxCurrent -2
  0  -100  -100 | cf debtRepaid -100 | bs debt -100
loan-payment: principal 20, interest 10, tax 0.25
  -7.5  -27.5  -27.5 | is interestExpense 10, taxCurrent -2.5 | cf debtRepaid -20 | bs debt -20
floating-rate-up: debt 200, rise 0.01, tax 0.25
  -1.5  -1.5  -1.5 | is interestExpense 2, taxCurrent -0.5
revolver: amount 50, rate 0.08, tax 0.25
  0  50  50 | cf debtIssued 50 | bs revolver 50
  -3  -53  -53 | is interestExpense 4, taxCurrent -1 | cf debtRepaid -50 | bs revolver -50
# interest on 100, then on 110
pik: amount 100, rate 0.1, tax 0.25
  -7.5  2.5  2.5 | is interestExpense 10, taxCurrent -2.5 | cf gains 10 | bs debt 10
  -8.25  2.75  2.75 | is interestExpense 11, taxCurrent -2.75 | cf gains 11 | bs debt 11
# 24, then 12% of 224
pik: amount 200, rate 0.12, tax 0.25
  -18  6  6 | is interestExpense 24, taxCurrent -6 | cf gains 24 | bs debt 24
  -20.16  6.72  6.72 | is interestExpense 26.88, taxCurrent -6.72 | cf gains 26.88 | bs debt 26.88
# 16 of interest in cash and 1 of the 5 fee
financing-fees: amount 200, fee 0.025, life 5, rate 0.08, tax 0.25
  0  195  195 | cf debtIssued 195 | bs debt 195
  -12.75  -11.75  -11.75 | is interestExpense 17, taxCurrent -4.25 | cf gains 1 | bs debt 1
# 18 of interest in cash and 0.9 of the 9 fee
financing-fees: amount 300, fee 0.03, life 10, rate 0.06, tax 0.25
  0  291  291 | cf debtIssued 291 | bs debt 291
  -14.175  -13.275  -13.275 | is interestExpense 18.9, taxCurrent -4.725 | cf gains 0.9 | bs debt 0.9
refinance: amount 200, before 0.09, after 0.06, tax 0.25
  0  0  0 | cf debtIssued 200, debtRepaid -200
  4.5  4.5  4.5 | is interestExpense -6, taxCurrent 1.5
refinance: amount 500, before 0.1, after 0.05, tax 0.4
  0  0  0 | cf debtIssued 500, debtRepaid -500
  15  15  15 | is interestExpense -25, taxCurrent 10
repay-at-premium: amount 100, premium 0.05, tax 0.25
  -3.75  -103.75  -103.75 | is otherIncome -5, taxCurrent -1.25 | cf gains 5, debtRepaid -105 | bs debt -100
repay-at-premium: amount 200, premium 0.03, tax 0.3
  -4.2  -204.2  -204.2 | is otherIncome -6, taxCurrent -1.8 | cf gains 6, debtRepaid -206 | bs debt -200
buy-debt-at-discount: amount 100, discount 0.2, tax 0.25
  15  -85  -85 | is otherIncome 20, taxCurrent 5 | cf gains -20, debtRepaid -80 | bs debt -100
buy-debt-at-discount: amount 300, discount 0.4, tax 0.2
  96  -204  -204 | is otherIncome 120, taxCurrent 24 | cf gains -120, debtRepaid -180 | bs debt -300
debt-for-equity: amount 200, worth 0.6
  80  0  0 | is otherIncome 80 | cf gains -80 | bs debt -200, commonStock 120
debt-for-equity: amount 500, worth 0.3
  350  0  0 | is otherIncome 350 | cf gains -350 | bs debt -500, commonStock 150
convertible-converts: amount 100, coupon 0.04, tax 0.25
  0  0  0 | bs debt -100, commonStock 100
  3  3  3 | is interestExpense -4, taxCurrent 1
dividend-recap: amount 200, rate 0.09, tax 0.25
  0  0  0 | cf debtIssued 200, dividends -200 | bs debt 200, retained -200
  -13.5  -13.5  -13.5 | is interestExpense 18, taxCurrent -4.5

# Lease books are kept in the amounts the page prints, which is to a tenth unless the amount comes out even.
# 10 a year for 5 years at 6%: 10 x (1 - 1 / 1.06^5) / 0.06 = 42.1236, so 42.1. Then 6% of 42.1 = 2.526, so 2.5 of interest builds up and 10 is paid.
operating-lease: rent 10, years 5, rate 0.06, tax 0.25
  0  0  42.1 | bs rouAsset 42.1, leases 42.1
  -7.5  -7.5  -15 | is sga 10, taxCurrent -2.5 | bs rouAsset -7.5, leases -7.5
# 20 / 1.05 + 20 / 1.1025 + 20 / 1.157625 = 19.0476 + 18.1406 + 17.2768 = 54.46496, so 54.5. Then 5% of 54.5 = 2.725, so 2.7 of interest
operating-lease: rent 20, years 3, rate 0.05, tax 0.25
  0  0  54.5 | bs rouAsset 54.5, leases 54.5
  -15  -15  -32.3 | is sga 20, taxCurrent -5 | bs rouAsset -17.3, leases -17.3
# Five level payments worth 100 today: 100 x 0.05 / (1 - 1 / 1.05^5) = 5 / 0.216474 = 23.0975, so 23.1, of which 5 is interest
finance-lease: value 100, life 5, rate 0.05, tax 0.25
  0  0  100 | bs rouAsset 100, leases 100
  -18.75  -16.85  -36.85 | is amortization 20, interestExpense 5, taxCurrent -6.25 | cf da 20, debtRepaid -18.1 | bs rouAsset -20, leases -18.1
# Ten level payments worth 200 today: 200 x 0.06 / (1 - 1 / 1.06^10) = 12 / 0.441605 = 27.1736, so 27.2, of which 12 is interest
finance-lease: value 200, life 10, rate 0.06, tax 0.25
  0  0  200 | bs rouAsset 200, leases 200
  -24  -19.2  -39.2 | is amortization 20, interestExpense 12, taxCurrent -8 | cf da 20, debtRepaid -15.2 | bs rouAsset -20, leases -15.2
# 50 over 9 years is 5.5556, so 5.6 is used up. The payment is 50 x 0.08 / (1 - 1 / 1.08^9) = 4 / 0.499751 = 8.0040, so 8, of which 4 is interest
finance-lease: value 50, life 9, rate 0.08, tax 0.2
  0  0  50 | bs rouAsset 50, leases 50
  -7.68  -6.08  -11.68 | is amortization 5.6, interestExpense 4, taxCurrent -1.92 | cf da 5.6, debtRepaid -4 | bs rouAsset -5.6, leases -4
sale-leaseback: book 60, gain 40, rent 40, tax 0.25
  30  90  70 | is otherIncome 40, taxCurrent 10 | cf gains -40, saleProceeds 100 | bs ppe -60, rouAsset 40, leases 40
sale-leaseback: book 40, gain 60, rent 30, tax 0.4
  36  76  66 | is otherIncome 60, taxCurrent 24 | cf gains -60, saleProceeds 100 | bs ppe -40, rouAsset 30, leases 30

issue-stock: amount 100
  0  100  100 | cf stockIssued 100 | bs commonStock 100
# only the new shares count, less 7% of 200
ipo: primary 200, secondary 100, fee 0.07
  0  186  186 | cf stockIssued 186 | bs commonStock 186
buyback: amount 50
  0  -50  -50 | cf buybacks -50 | bs commonStock -50
levered-buyback: amount 200, rate 0.06, tax 0.25
  0  0  0 | cf debtIssued 200, buybacks -200 | bs debt 200, commonStock -200
  -9  -9  -9 | is interestExpense 12, taxCurrent -3
dividend-paid: amount 20
  0  -20  -20 | cf dividends -20 | bs retained -20
dividend-declared: amount 20
  0  0  0 | bs accrued 20, retained -20
  0  -20  -20 | cf dividends -20 | bs accrued -20
stock-pay: amount 10, tax 0.25
  -7.5  2.5  2.5 | is stockComp 10, taxCurrent -2.5 | cf stockComp 10 | bs commonStock 10
option-exercise: options 2, strike 10
  0  20  20 | cf stockIssued 20 | bs commonStock 20
preferred-stock: amount 100, rate 0.08
  0  100  100 | cf stockIssued 100 | bs preferred 100
  0  -8  -8 | is toCommon -8 | cf dividends -8 | bs retained -8

# the books charge 20 a year; the tax return takes 100 at once
faster-tax-depreciation: cost 100, life 5, share 1, tax 0.25
  -15  25  5 | is depreciation 20, taxCurrent -25, taxDeferred 20 | cf da 20, deferredTax 20 | bs ppe -20, dtl 20
  -15  0  -20 | is depreciation 20, taxDeferred -5 | cf da 20, deferredTax -5 | bs ppe -20, dtl -5
# the books charge 30 a year; the tax return takes 120, then 7.5 a year for the other four
faster-tax-depreciation: cost 150, life 5, share 0.8, tax 0.4
  -18  48  18 | is depreciation 30, taxCurrent -48, taxDeferred 36 | cf da 30, deferredTax 36 | bs ppe -30, dtl 36
  -18  3  -27 | is depreciation 30, taxCurrent -3, taxDeferred -9 | cf da 30, deferredTax -9 | bs ppe -30, dtl -9
# last year’s 40 comes off this year’s 100, so tax is due on 60
net-operating-loss: loss 40, profit 100, tax 0.25
  -30  -40  -30 | is revenue 60, sga 100, taxDeferred -10 | cf deferredTax -10 | bs dta 10
  75  85  75 | is revenue 200, sga 100, taxCurrent 15, taxDeferred 10 | cf deferredTax 10 | bs dta -10
# last year’s 60 comes off this year’s 80, so tax is due on 20
net-operating-loss: loss 60, profit 80, tax 0.3
  -42  -60  -42 | is revenue 40, sga 100, taxDeferred -18 | cf deferredTax -18 | bs dta 18
  56  74  56 | is revenue 180, sga 100, taxCurrent 6, taxDeferred 18 | cf deferredTax 18 | bs dta -18
valuation-allowance: amount 10
  -10  0  -10 | is taxDeferred 10 | cf deferredTax 10 | bs dta -10
# 200 x 35% = 70 becomes 200 x 21% = 42
tax-rate-cut: gap 200, before 0.35, after 0.21
  28  0  0 | is taxDeferred -28 | cf deferredTax -28 | bs dtl -28
taxes-owed: profit 40, tax 0.25
  30  40  40 | is revenue 40, taxCurrent 10 | cf taxesPayable 10 | bs taxesPayable 10
  0  -10  -10 | cf taxesPayable -10 | bs taxesPayable -10
fine-not-deductible: amount 10, tax 0.25
  -10  -10  -10 | is sga 10
tax-credit: amount 5, tax 0.25
  5  5  5 | is taxCurrent -5

buy-company-cash: price 100, equipment 50, inventory 10
  0  -100  0 | cf acquisitions -100 | bs ppe 50, inventory 10, goodwill 40
buy-company-stock: price 400, equipment 250
  0  0  400 | bs ppe 250, goodwill 150, commonStock 400
# 200 - 130 - 15 of depreciation - 24 of interest = 31 before tax
buy-company-debt: price 300, equipment 150, rate 0.08, revenue 200, costs 130, tax 0.25
  0  0  300 | cf acquisitions -300, debtIssued 300 | bs ppe 150, goodwill 150, debt 300
  23.25  38.25  23.25 | is revenue 200, sga 130, depreciation 15, interestExpense 24, taxCurrent 7.75 | cf da 15 | bs ppe -15
buy-company-with-debt: price 100, debt 40, equipment 100
  0  -100  40 | cf acquisitions -100 | bs ppe 100, goodwill 40, debt 40
# 500 - (300 + 100 - 25) = 125
buy-company-write-ups: price 500, ppe 300, intangibles 100, life 10, tax 0.25
  0  -500  25 | cf acquisitions -500 | bs ppe 300, intangibles 100, goodwill 125, dtl 25
  -7.5  0  -10 | is amortization 10, taxDeferred -2.5 | cf da 10, deferredTax -2.5 | bs intangibles -10, dtl -2.5
# 700 - (150 + 100 - 40) = 490
buy-company-write-ups: price 700, ppe 150, intangibles 100, life 5, tax 0.4
  0  -700  40 | cf acquisitions -700 | bs ppe 150, intangibles 100, goodwill 490, dtl 40
  -12  0  -20 | is amortization 20, taxDeferred -8 | cf da 20, deferredTax -8 | bs intangibles -20, dtl -8
deal-fees: amount 12, tax 0.25
  -12  -12  -12 | is sga 12
bargain-purchase: worth 100, saved 20
  20  -80  20 | is otherIncome 20 | cf gains -20, acquisitions -80 | bs ppe 100
# 100 + 20 - 70 = 50
earnout: cash 100, expected 20, equipment 70, rise 10
  0  -100  20 | cf acquisitions -100 | bs ppe 70, goodwill 50, accrued 20
  -10  0  0 | is sga 10 | cf accrued 10 | bs accrued 10

small-stake: price 20, rise 5, tax 0.25
  0  -20  0 | cf acquisitions -20 | bs investments 20
  3.75  0  5 | is otherIncome 5, taxDeferred 1.25 | cf gains -5, deferredTax 1.25 | bs investments 5, dtl 1.25
  0  23.75  -1.25 | is taxCurrent 1.25, taxDeferred -1.25 | cf deferredTax -1.25, saleProceeds 25 | bs investments -25, dtl -1.25
small-stake: price 50, rise 10, tax 0.3
  0  -50  0 | cf acquisitions -50 | bs investments 50
  7  0  10 | is otherIncome 10, taxDeferred 3 | cf gains -10, deferredTax 3 | bs investments 10, dtl 3
  0  57  -3 | is taxCurrent 3, taxDeferred -3 | cf deferredTax -3, saleProceeds 60 | bs investments -60, dtl -3
# 30% of 40, then 30% of 10
equity-method: price 60, share 0.3, income 40, dividend 10
  0  -60  0 | cf acquisitions -60 | bs investments 60
  12  0  12 | is otherIncome 12 | cf gains -12 | bs investments 12
  0  3  0 | cf gains 3 | bs investments -3
# 80 / 80% = 100 for the whole target, 20 of it the outside owners’; then 20% of 15 is theirs too
buys-80-percent: price 80, assets 70, revenue 60, costs 40, tax 0.25
  0  -80  20 | cf acquisitions -80 | bs ppe 70, goodwill 30, nci 20
  15  15  15 | is revenue 60, sga 40, taxCurrent 5, toNci 3, toCommon 12 | bs nci 3, retained 12
# 200 / 80% = 250 for the whole target, 50 of it the outside owners’; then 20% of 75 is theirs too
buys-80-percent: price 200, assets 40, revenue 120, costs 20, tax 0.25
  0  -200  50 | cf acquisitions -200 | bs ppe 40, goodwill 210, nci 50
  75  75  75 | is revenue 120, sga 20, taxCurrent 25, toNci 15, toCommon 60 | bs nci 15, retained 60
`;

interface Answer { id: string; v: Values; stages: Record<string, number>[] }
const pairs = (s: string, before = ''): [string, number][] => s.split(',').map((x) => { const [name, amount] = x.trim().split(/\s+/); return [before + name, Number(amount)]; });
function readStage(row: string): Record<string, number> {
  const [totals, ...rest] = row.split('|').map((s) => s.trim()), [ni, cash, sides] = totals.split(/\s+/).map(Number);
  const given = Object.fromEntries(rest.flatMap((s) => pairs(s.slice(3), `${s.slice(0, 2)}.`)));
  return { 'is.netIncome': ni, 'cf.netIncome': ni, 'cf.change': cash, 'bs.cash': cash, 'bs.assets': sides, 'bs.claims': sides, 'bs.retained': ni, ...given };
}
const ANSWERS = KEY.split('\n').filter((l) => l.trim() && !l.startsWith('#')).reduce<Answer[]>((all, l) => {
  if (l.startsWith(' ')) all[all.length - 1].stages.push(readStage(l));
  else { const [id, inputs] = l.split(':'); all.push({ id, v: Object.fromEntries(pairs(inputs)), stages: [] }); }
  return all;
}, []);

/** Half of the last decimal in the key. */
const near = (a: number, b: number) => Math.abs(a - b) <= 5.001e-5;

describe('answers worked out on paper', () => {
  it('cover every stage of every event, with numbers its dials can show', () => {
    expect(new Set(ANSWERS.map((a) => a.id))).toEqual(new Set(EVENTS.map((e) => e.id)));
    for (const { id, v, stages } of ANSWERS) {
      const e = eventById(id);
      expect(stages.length, id).toBe(e.stages.length);
      expect(Object.keys(v), id).toEqual(e.inputs.map((d) => d.id));
      for (const d of e.inputs) expect(v[d.id] >= d.min && v[d.id] <= d.max, `${id} ${d.id}`).toBe(true);
      for (const s of stages) for (const [line, x] of Object.entries(s)) expect(isLine(line) && Number.isFinite(x), `${id} ${line}`).toBe(true);
    }
  });
  it.each(ANSWERS.map((a) => [`${a.id} ${JSON.stringify(a.v)}`, a] as const))('%s', (_, { id, v, stages }) => {
    const e = eventById(id);
    stages.forEach((want, i) => {
      const got = e.walk(v, i).moves;
      const lines = LINES.filter((l) => !l.total || l.id in want).map((l) => l.id);
      expect(lines.filter((l) => !near(got[l] ?? 0, want[l] ?? 0)).map((l) => `stage ${i}, ${l}: the engine says ${got[l] ?? 0}, on paper it is ${want[l] ?? 0}`)).toEqual([]);
    });
  });
});

describe('whole stories, added up on paper', () => {
  it.each<[id: string, v: Values, moves: Record<string, number>]>([
    // 20 raised, 10 for the machine, 12 from customers, 2 of tax, 4 to the supplier, and 0.25 of tax saved by the depreciation.
    ['new-business', { raise: 20, machine: 10, beans: 4, sales: 12, tax: 0.25 }, { 'is.netIncome': 5.25, 'bs.cash': 16.25, 'bs.ppe': 9, 'bs.commonStock': 20, 'bs.retained': 5.25, 'bs.assets': 25.25 }],
    ['trading-cycle', { cost: 60, price: 100, tax: 0.25 }, { 'is.netIncome': 30, 'bs.cash': 30, 'bs.retained': 30, 'bs.assets': 30 }],
    // A factory that cost 100, less 25 of tax saved on it, and 7.5 of interest after tax.
    ['factory-with-debt', { cost: 100, rate: 0.1, life: 10, tax: 0.25 }, { 'is.netIncome': -82.5, 'bs.cash': -82.5, 'bs.retained': -82.5, 'bs.assets': -82.5 }],
    ['customer-prepays', { amount: 120, cost: 40, tax: 0.25 }, { 'is.netIncome': 60, 'bs.cash': 60, 'bs.retained': 60, 'bs.assets': 60 }],
    // 100 of revenue less 54 of goods is 46 before tax and 34.5 after it. The goods were paid for before the story starts.
    ['gift-cards', { amount: 100, used: 0.9, cost: 0.6, tax: 0.25 }, { 'is.netIncome': 34.5, 'bs.cash': 88.5, 'bs.inventory': -54, 'bs.retained': 34.5, 'bs.assets': 34.5 }],
    ['warranty', { amount: 10, tax: 0.25 }, { 'is.netIncome': -7.5, 'bs.cash': -7.5, 'bs.retained': -7.5, 'bs.assets': -7.5 }],
    // Two of five years in the books, all of it on the tax return: tax on the 60 between them is still to come.
    ['faster-tax-depreciation', { cost: 100, life: 5, share: 1, tax: 0.25 }, { 'is.netIncome': -30, 'bs.cash': 25, 'bs.ppe': -40, 'bs.dtl': 15, 'bs.retained': -30, 'bs.assets': -15 }],
    // 60 earned over two years, taxed at 25%.
    ['net-operating-loss', { loss: 40, profit: 100, tax: 0.25 }, { 'is.netIncome': 45, 'bs.cash': 45, 'bs.retained': 45, 'bs.assets': 45 }],
    ['small-stake', { price: 20, rise: 5, tax: 0.25 }, { 'is.netIncome': 3.75, 'bs.cash': 3.75, 'bs.retained': 3.75, 'bs.assets': 3.75 }],
  ])('%s', (id, v, moves) => {
    const got = runningTotal(eventById(id), v).moves, shown = LINES.filter((l) => l.part === 'bs' && !l.total && got[l.id]).map((l) => l.id);
    for (const [line, x] of Object.entries(moves)) expect(got[line], line).toBeCloseTo(x, 9);
    expect(shown.sort()).toEqual(Object.keys(moves).filter((l) => l.startsWith('bs.') && l !== 'bs.assets').sort());
  });
});

it('sums a walk up the way an interviewer would hear it', () => {
  const says = (id: string, v: Values, stage = 0) => eventById(id).walk(v, stage).summary;
  expect(says('depreciation-up', { amount: 10, tax: 0.25 })).toBe('Net income falls by $7.5m, cash rises by $2.5m, and both sides fall by $7.5m.');
  expect(says('inventory-cash', { cost: 100, price: 180, tax: 0.25 })).toBe('Net income does not change, cash falls by $100m, and total assets stay the same.');
  expect(says('trading-cycle', { cost: 60, price: 100, tax: 0.25 })).toBe('Net income and cash do not change, and both sides rise by $60m.');
  expect(says('contract-signed', { total: 60, years: 3, tax: 0.25 })).toBe('Nothing moves on any of the three statements.');
});
