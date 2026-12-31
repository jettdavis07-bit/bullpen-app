# R10: engine review (bridge, dilution, multiples, structure, sectors)

Independent reference implementations for all five R10 modules were written in `test/finance/review/r10-gemini.test.ts` from the JSDoc contracts and definitions alone, and compared across edge cases and input grids.

No disagreement with the handbook conventions in `docs/handbook.md`. Every convention there matches standard US GAAP and investment banking interview expectations.

## Findings

### 1. `src/finance/multiples.ts`, `applyMultiple` (`perShare`): discontinuity on equity-side multiples with convertibles

- **Certain.**
- **Inputs:** `applyMultiple('netIncome', 100, { low: 21, high: 21 }, { stack: { basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 20 }] } })`.
- **What it says:** `mid.equity` is `2100`, `mid.price` is `19.999999999999588` (`$20.00`), `mid.ev` is `2300`, and `steps[1].math` is `"$2,100m / 100m = $20.00"`. That step fails `badWorking` (`sumProblems`) in `test/finance/valuation/helpers.ts`.
- **What is right:** At `$20.00`, `100m` basic shares are worth `$2,000m` and the `$200m` convertible stays debt (`EV = $2,200m`). Just above `$20.00`, the convertible converts into `10m` shares (`110m` total), so common equity jumps discontinuously from `$2,000m` to `$2,200m`. No share price satisfies `p * countShares(stack, p).shares = $2,100m`. `bisect` inside `perShare` converges onto the jump at `$20.00` without checking the residual, leaving `$100m` unaccounted for and printing false arithmetic (`$2,100m / 100m = $20.00`). Either check for the jump (or treat equity-side multiples as solving over total equity plus convertible claims with `solvePrice`, noting the convention) instead of emitting a price whose `price * shares` does not equal `equity`.

### 2. `src/finance/multiples.ts`, `compsTable` (`reason`): balance-sheet capital metrics described as profit

- **Certain.**
- **Inputs:** `compsTable` on `bookEquity` (or `tangibleBook`, `investedCapital`) where an outlier has a much lower or higher `metric / revenue` ratio than the peer median (for example, Alder with `equity = 3000`, `bookEquity = 100`, `revenue = 2000` against four peers around `bookEquity = 400` to `450` and `revenue = 2000`).
- **What it says:** `"Alder trades at 30x, and the middle half of the group runs from 2.26x to 2.33x. Its book equity is 5% of revenue, and for the group that is 21.5%. Dividing by such a thin profit makes the multiple look big."` For a low outlier, it says `"If this was an unusually good year, that alone makes the multiple look low."`
- **What is right:** `bookEquity`, `tangibleBook`, and `investedCapital` are balance-sheet capital figures, not profit. A low `bookEquity / revenue` ratio reflects asset lightness or higher leverage, not a thin profit margin, and a high `bookEquity / revenue` ratio does not mean an unusually good year. Skip the `metric / revenue` profit-margin explanation in `reason` when `id` is a balance-sheet stock metric (`bookEquity`, `tangibleBook`, `investedCapital`).

### 3. `src/finance/multiples.ts`, `applyPremium`: negative premium formats as `1 + -20%`

- **Certain.**
- **Inputs:** `applyPremium(30, { low: -0.3, mid: -0.2, high: -0.1 }, { stack: { basicShares: 100 } })`.
- **What it says:** `steps[0].math` is `"$30.00 * (1 + -20%) = $24.00"`.
- **What is right:** `"$30.00 * (1 - 20%) = $24.00"`, matching `atOffer` in `src/finance/dilution.ts`.

### 4. `src/finance/dilution.ts`, `dilutionCurve`: duplicate turns and zero-count tranches

- **Matter of taste.**
- **Inputs:** `stack = { basicShares: 100, options: [{ count: 0, strike: 15 }, { count: 10, strike: 20 }, { count: 5, strike: 20 }], convertibles: [{ principal: 100, conversionPrice: 40 }] }`, `from = 10`, `to = 50`.
- **What it says:** `turns` emits `{ price: 15, why: 'Above $15.00, 0m options start to count.' }` and emits two separate entries at `price: 20`.
- **What is right:** Skip zero-count option tranches and zero-principal convertibles, and combine or deduplicate turns that share the same trigger price.

### 5. Minor validation and wording observations

- **Negative discount rates (`src/finance/structure.ts`, `valueEarnout`, `closeGap`, `assetOrStock`):** Unlike `driveMultiple`, `priceToBook`, and `drugValue`, these functions allow negative discount rates down to `-100%`. In `assetOrStock`, a negative `discountRate` such as `-0.2` makes `perDollar > 1` and flips the sign of `buyerMost`.
- **Parentheses in `drivePe` (`src/finance/multiples.ts`):** `steps[0].math` prints `"1 - 4% / 16% = 75%"` without parentheses around `4% / 16%`, which is valid by operator precedence and passes `badWorking`, though `1 - (4% / 16%)` (or showing `reinvested` as `driveMultiple` does) is clearer for a student reading left to right.
- **Multiple shortfall years in `bankDividends` (`src/finance/sectors.ts`):** When more than one forecast year has `dividend < 0`, `steps[0].say` mentions only the first shortfall year (`rows.find`).

## Coverage

All 5 files passed against independent implementations in `test/finance/review/r10-gemini.test.ts` (`17 passed`, `4 expected fail` via `it.fails` for Findings 1 to 4):

- **`src/finance/dilution.ts`:**
  - `treasury`, `converted`, `countShares`, `diluted`: 36 edge grid cases (including `price = 0`, exact strikes, exact conversion prices, zero-strike options) plus 300 random stacks.
  - `solvePrice`, `priceFor`: 11 kink-point cases plus 400 random stacks with multiple option tranches and convertibles.
  - `atOffer`: 1 take-under (negative premium) check across convertible threshold.
  - `dilutionCurve`: 9 grid points plus duplicate-strike and zero-count check.
- **`src/finance/bridge.ts`:**
  - `netClaims`, `bridge`, `bridgeBack`, `bridgeChart`, `land`: 200 random claim mixes with negative and positive equity values.
  - `claimWords`, `shareStep`: 1 case each.
  - `claimsOf`, `marketValue`, `toPrice`, `priceAt`: 200 random capital structures tested below, at, and above conversion prices.
  - `EV_MOVES` (all 53 events), `moveById`, `applyMove`: 13 input points per event (`689` evaluations) checked against independent accounting derivations, bridge identity, `issued`, and share-price direction.
- **`src/finance/multiples.ts`:**
  - `acrossDebt`: 5 debt levels across 2 profit/loss scenarios.
  - `ltm`, `calendarize`, `ntm`: 100 random cases each across all 12 year-end and target months.
  - `statsOf`: 15 sample sizes (1 to 15) against Excel `QUARTILE.INC`.
  - `compsTable`: 1 five-peer multi-column table plus 1 `bookEquity` outlier case.
  - `applyMultiple`: 60 random EV and equity-side cases with options and convertibles, plus 1 conversion-jump case.
  - `dealPremiums`, `precedents`, `controlPremium`: 1 case each; `applyPremium`: 1 positive-premium and 1 negative-premium case.
  - `driveMultiple`, `drivePe`, `twoStage`: 80 random cases each (1 to 30 years); `growthChart`: 1 grid case; `compareMultiples`: 1 four-driver exact 24-permutation Shapley decomposition check.
- **`src/finance/structure.ts`:**
  - `earned`, `valueEarnout`: 60 random 2-year, 2-scenario cases; `closeGap`: 1 multi-year case.
  - `exchangeAt`: 400 cases (100 random setups across `fixed`, `floating`, `valueCollar`, and `ratioCollar`, plus `walkBelow`); `exchangePath`, `exchangeChart`, `exchangeSay`: 1 case each.
  - `assetOrStock`: 150 random cases across `cCorp`, `sCorp` (both matching and mismatched `stockBasis`), and `subsidiary`.
  - `closingPrice`: 60 random cases with bands and `beyondOnly`; `pegChart`, `breakUp`, `compareBids`: 1 case each.
- **`src/finance/sectors.ts`:**
  - `bankYear`, `priceToBook`, `bankDividends`, `insurerYear`, `utilityYear`: 51 cases each (1 hand-worked plus 50 random cases).
  - `bookChart`, `fundsFromOperations`, `capRateMove`, `propertyNav`, `ruleOf40` (pass and fail), `retention`, `growthAdjusted`, `leaseAdjusted`, `ownOrRent`, `drugValue`, `pipeline`, `sumOfParts`, `liquidation`: 1 hand-worked case each.

## What came of it (Claude, December 31)

All four findings were right, and all four are fixed. The four tests that were expected to fail are ordinary tests now, and each fix has its own tests, worked out by hand, in `test/finance/valuation`.

1. **The jump of a convertible.** At exactly the conversion price a holder does as well with shares as with the money back. So the price is that conversion price, and only as much of the bond counts as shares as the value has room for. In the example that is $100m of the $200m bond, or 5m shares: $2,100m / 105m = $20.00, with $100m still debt and $2,200m of enterprise value. Enterprise value stays the same all through the jump, and the way down from it lands on the same $20.00. The two new functions are `priceOfEquity` and `splitAt` in `dilution.ts`, and they are exact, with no search.
2. **Multiples of the books.** `reason` now tells sales, the books and a year's profit apart. For book equity, tangible book and invested capital it looks first at what the company makes on them, then at their size next to revenue. A multiple of revenue is explained by the margin first.
3. **A premium below zero** reads `(1 - 20%)`.
4. **The curve** has one turn for each price, and none for options or bonds of nothing.
5. **The smaller remarks.** Discount rates below zero, or of 100% and more, are refused in `valueEarnout`, `closeGap` and `assetOrStock`. `bankDividends` counts the years that fall short and adds up what shareholders have to put in. The line in `drivePe` stays as it is: the page draws `4% / 16%` as a fraction with a bar, so there is only one way to read it.

Nobody could have met any of the four in the app: no drill, lesson, model or deal goes from the value of the shares to a price with a convertible in the count, none shows the notes about odd multiples or the turns of the curve, and none offers less than the market price.
