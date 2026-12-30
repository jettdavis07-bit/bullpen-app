# F6: companies and forecasts

**Yours:** `src/finance/company.ts`, `src/finance/company/*.ts`, `src/finance/forecast.ts`, `src/finance/tieout.ts`, `test/finance/company/*`. Report: `docs/reports/f6.md`.
**Shapes:** `src/finance/types.ts` (fixed). Another person is writing `src/finance/statements.ts` with `totalIs`, `totalBs`, `totalCf` and `audit`. Write what you need yourself in `tieout.ts`; do not wait for them.

Labs, the deal simulator, spreadsheet tests, practice cases and the daily puzzle all need companies that feel real: a name, a business you can picture, and statements that make sense for that kind of business.

## What to build

**company.ts.** `makeCompany(seed, o?: { industry?, size?: 'small' | 'mid' | 'large', listed?: boolean, health?: 'strong' | 'steady' | 'stretched' | 'troubled' }): Company`.
- Eleven industries (see `Industry`), each with a profile: margin structure, growth, capital intensity, working capital days, leverage, acquisitions and goodwill, typical size, beta, seasonality in words. The profiles should reflect what is generally true of such businesses. Write down the reasoning and any sources in your report.
- At least 15 different specific businesses per industry ("makes stainless fittings for dairy plants", "runs 41 urgent-care clinics in Texas and Oklahoma"), with parts that vary, so that two companies in the same industry are clearly different businesses. Names that sound real, checked so that they are not well-known companies. Tickers for listed ones that are not the ticker of a large real company.
- Three to five years of history that ties: built forward from an opening balance sheet by a real forecast step, with a story (a lost customer, a price rise, an acquisition, a new plant) that shows in the numbers and is told in one or two sentences. Expose the story: `storyOf(company): { year: string; text: Rich }[]`.
- `aboutOf(company): Rich`: a paragraph such as a banker would write in a profile, 60 to 120 words.
- `segmentsOf`, `customersOf` (concentration), `managementOf` (invented people with roles), for deal documents.
- `peersOf(company, n)`: a set of listed peers with a spread of size, growth, margin and multiples, where better growth and returns really do earn higher multiples, plus one or two that do not belong and why.
- `pastDealsOf(company, n)`: past acquisitions in its industry with dates relative to a given day, buyers, multiples, premiums and a sentence each.
- Round numbers where a person will read them; exact ties underneath.

**forecast.ts.** A three-statement forecast. `forecast(last: Year, drivers: Drivers, years: number, o?): Year[]` with a revolver that draws when cash falls short and repays when there is spare, scheduled debt payments, minimum cash, dividends, and interest on opening or average balances (circular, solved by iteration). Plus `checks(years)`: balance, cash, retained earnings roll, debt roll, PP&E roll, each with its size. Plus `bridgeEbitda(from, to)` splitting the change into volume or growth, margin and costs; `ratiosOf(year)` for margins, days, returns, leverage and coverage; and `warningsOf(years)` in plain words.

## Must hold (tests)

- For 400 seeds across every industry, size and health: every year balances to a tenth of a cent, cash ties, subtotals add up, no negative cash, receivables, inventory or PP&E, margins inside the industry's range, and `makeCompany` with the same seed gives the same company.
- `strong` companies look better than `troubled` ones on leverage, coverage and margin.
- Text passes `problems()` in `test/helpers/text.ts`. In 300 companies there are at least 200 different names and 100 different descriptions.
- Forecast: average-balance interest converges; with zero growth and capital spending equal to depreciation, nothing drifts; a cash shortfall draws the revolver by exactly the shortfall.
- `peersOf` in 100 sets: the correlation between growth plus margin and the EV/EBITDA multiple is clearly positive.
