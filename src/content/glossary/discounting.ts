/** Discounted cash flow: the cash, the rate, and the years after the forecast. */
import type { Entry } from './types';

export const discounting: Entry[] = [
  // ---------------------------------------------------------------- the cash
  {
    name: 'Discounted cash flow', aka: ['DCF', 'DCF analysis'], skill: 'dcf.fcf', see: ['unlevered-free-cash-flow', 'wacc', 'terminal-value', 'present-value'],
    def: 'Valuing a business as all the cash it will produce, brought back to what that cash is worth today.',
    example: 'A business pays you $10m in a year and can then be sold for $110m. At 10%, that $120m is worth $109m today.',
    watch: 'Most of the answer usually comes from the terminal value, so test growth and the discount rate first.',
  },
  {
    name: 'Unlevered free cash flow', aka: ['UFCF', 'free cash flow to the firm', 'FCFF'], skill: 'dcf.fcf', see: ['levered-free-cash-flow', 'wacc', 'net-working-capital'],
    def: 'Cash the business makes for all its investors, before any interest or loan repayment. A normal DCF discounts it.',
    formula: 'NOPAT + D&A - capex - ΔNWC',
    example: 'EBIT of $80m less 25% tax is $60m of NOPAT. Plus $20m of D&A, less $30m of capex and $5m of new working capital, is $45m.',
    watch: 'Leave interest out, because WACC covers it.',
  },
  {
    name: 'Levered free cash flow', aka: ['LFCF', 'free cash flow to equity', 'FCFE'], skill: 'dcf.levered', see: ['unlevered-free-cash-flow', 'cost-of-equity', 'equity-value'],
    def: 'Cash left for shareholders once interest and loan repayments have been paid, on top of tax, capital spending and working capital.',
    example: 'Start with $45m of unlevered cash flow. Take off $10m of interest, which saves $2.5m of tax, and $8m of debt repaid. That leaves $29.5m.',
    watch: 'Discount it at the cost of equity and you get equity value straight away, with no net debt to take off.',
  },
  // ---------------------------------------------------------------- bringing it back to today
  {
    name: 'Discount rate', skill: 'dcf.discount', see: ['wacc', 'cost-of-equity', 'present-value'],
    def: 'The yearly return investors want for taking the risk. It turns cash in the future into a value today.',
    example: '$110m due in a year is worth $100m today at 10%, and about $96m at 15%.',
    watch: 'Match it to the cash: WACC for cash that belongs to everyone, cost of equity for cash that belongs to shareholders.',
  },
  {
    name: 'Present value', aka: ['PV'], skill: 'dcf.discount', see: ['net-present-value', 'discount-rate', 'time-value-of-money'],
    def: 'What money due later is worth today, given what you could earn if you had it now.',
    formula: 'PV = cash / (1 + r)^n',
    example: '$121 due in two years is worth $100 today at 10%.',
    watch: 'The later and the riskier the money, the less it is worth now.',
  },
  {
    name: 'Net present value', aka: ['NPV'], skill: 'dcf.discount', see: ['present-value', 'irr', 'discount-rate'],
    def: 'What everything a project brings in is worth today, less what it costs. Above zero, it earns more than investors ask for.',
    example: 'Pay $100m now and get $60m a year for two years. At 10% that is worth $104m today, so the net present value is $4m.',
    watch: 'When it disagrees with IRR, trust this one, because it counts dollars.',
  },
  {
    name: 'Time value of money', aka: ['time value'], skill: 'dcf.discount', see: ['present-value', 'discount-rate', 'compounding'],
    def: 'A dollar today is worth more than a dollar later, because you can put today’s dollar to work in the meantime.',
    example: 'At 8%, $100 today grows to $108 in a year. So $108 in a year is worth $100 today.',
    watch: 'Give the reasons: you could earn a return, prices rise, and money promised for later may never come.',
  },
  // ---------------------------------------------------------------- the years after the forecast
  {
    name: 'Terminal value', aka: ['TV', 'continuing value'], skill: 'dcf.tv', see: ['perpetuity-growth-method', 'exit-multiple-method', 'normalized-year', 'implied-multiple'],
    def: 'What the business is worth at the end of the forecast, for all the years that come after it.',
    example: 'The last forecast year has $50m of free cash flow. With 2% growth and a 10% discount rate, the later years are worth $637.5m at that point.',
    watch: 'It is a value at the end of the last year, so it still has to be brought back to today.',
  },
  {
    name: 'Perpetuity growth method', aka: ['Gordon growth', 'Gordon growth method', 'growing perpetuity', 'perpetual growth'], skill: 'dcf.tv', see: ['terminal-value', 'exit-multiple-method', 'gdp', 'normalized-year'],
    def: 'Working out the terminal value as if cash flow grew at one small, steady rate forever.',
    formula: 'TV = (FCF_n * (1 + g)) / (r - g)',
    example: '$100m of cash flow, 2% growth and a 10.5% rate: next year’s $102m divided by 8.5% is $1.2bn.',
    watch: 'Keep growth at or below that of the economy, or the company would outgrow it one day.',
  },
  {
    name: 'Exit multiple method', aka: ['terminal multiple method'], skill: 'dcf.tv', see: ['terminal-value', 'perpetuity-growth-method', 'implied-multiple', 'ev-ebitda'],
    def: 'Working out the terminal value as if the business were sold at the end of the forecast for a multiple of its EBITDA.',
    formula: 'TV = EBITDA_n * multiple',
    example: 'EBITDA of $80m in the last year at 9x is a terminal value of $720m.',
    watch: 'Check the growth it implies, because a multiple from a hot market can hide a forecast nobody would believe.',
  },
  // ---------------------------------------------------------------- the rate
  {
    name: 'WACC', aka: ['weighted average cost of capital', 'cost of capital'], skill: 'dcf.wacc', see: ['cost-of-equity', 'cost-of-debt', 'capital-structure', 'tax-shield'],
    def: 'Weighted average cost of capital: the return that lenders and shareholders want, blended by how much of the money each puts in.',
    formula: 'E//V * r_e + D//V * r_d * (1 - t)',
    example: '70% equity at 12% is 8.4%. 30% debt at 8%, after 25% tax, is 1.8%. Together that is 10.2%.',
    watch: 'Use market values for the weights, and take the tax saving off the debt part only.',
  },
  {
    name: 'Cost of equity', aka: ['required return on equity'], skill: 'dcf.capm', see: ['capm', 'beta', 'wacc', 'cost-of-debt'],
    def: 'The return shareholders want for owning the stock. Nobody sends a bill for it, so it has to be estimated, usually with CAPM.',
    example: 'A 4% risk-free rate, a beta of 1.2 and a 5% equity risk premium give 10%.',
    watch: 'It is higher than the cost of debt, because shareholders are paid last and nobody promises them anything.',
  },
  {
    name: 'Cost of debt', skill: 'dcf.wacc', see: ['yield-to-maturity', 'wacc', 'tax-shield', 'credit-spread'],
    def: 'The interest rate a company would pay if it borrowed for the long term today. For a company with traded bonds, that is their yield.',
    example: 'The company’s bonds yield 8%. At a 25% tax rate, its debt costs 6% after tax.',
    watch: 'Use today’s yield instead of the old coupon, which shows what money cost on the day the bond was sold.',
  },
  {
    name: 'CAPM', aka: ['capital asset pricing model'], skill: 'dcf.capm', see: ['beta', 'risk-free-rate', 'equity-risk-premium', 'cost-of-equity'],
    def: 'Capital asset pricing model: the usual way to estimate the cost of equity. Start from a safe rate and add extra for how risky the stock is.',
    formula: 'r_e = r_f + beta * premium',
    example: 'With a 4% risk-free rate, a beta of 1.5 and a 6% equity risk premium, the cost of equity is 13%.',
    watch: 'It pays only for risk you cannot get rid of by owning many stocks, so bad luck at one company is left out.',
  },
  {
    name: 'Beta', aka: ['levered beta', 'equity beta'], skill: 'dcf.capm', see: ['unlevered-beta', 'capm', 'equity-risk-premium'],
    def: 'How much a stock tends to move when the whole market moves. The market itself is 1.0.',
    example: 'With a beta of 1.3, a 10% rise in the market tends to go with a 13% rise in the stock.',
    watch: 'Debt raises it, so take out the effect of debt before you use one company’s beta for another.',
  },
  {
    name: 'Unlevered beta', aka: ['asset beta'], skill: 'dcf.capm', see: ['beta', 'capital-structure', 'peer-group'],
    def: 'Beta with the effect of debt taken out, so that it shows only how risky the business is.',
    formula: 'beta_u = beta_L // (1 + (1 - t) * D//E)',
    example: 'A stock has a beta of 1.3, debt at 40% of its equity and a 25% tax rate. Divide 1.3 by 1.3 to get 1.0.',
    watch: 'Unlever each peer, take the middle one, then add debt back at your own company’s mix.',
  },
  {
    name: 'Risk-free rate', skill: 'dcf.capm', see: ['treasury-bond', 'capm', 'equity-risk-premium'],
    def: 'What you earn with no risk of losing your money. In the US it is the yield on a long government bond, such as the 10-year or 20-year.',
    example: 'A business runs for decades, so a DCF uses the 10-year yield and leaves the three-month one alone.',
    watch: 'Use today’s yield, on a bond that lasts about as long as the cash flows do.',
  },
  {
    name: 'Equity risk premium', aka: ['ERP', 'market risk premium'], skill: 'dcf.capm', see: ['capm', 'risk-free-rate', 'beta', 'size-premium'],
    def: 'The extra return investors want for owning stocks instead of safe government bonds.',
    example: 'If investors expect 9% a year from stocks and government bonds pay 4%, the premium is 5%.',
    watch: 'Nobody can look it up exactly, so give a number and say where it comes from.',
  },
  {
    name: 'Size premium', aka: ['small-company premium', 'small cap premium'], skill: 'dcf.capm', see: ['cost-of-equity', 'capm', 'liquidity-discount'],
    def: 'Extra return added to the cost of equity of a small company, because small companies fail more often and their shares are harder to sell.',
    example: 'CAPM gives 10%. With a size premium of 2%, the cost of equity is 12%.',
    watch: 'People argue about whether it is real, so say that you added it and by how much.',
  },
  {
    name: 'Tax shield', aka: ['interest tax shield'], skill: 'dcf.wacc', see: ['cost-of-debt', 'adjusted-present-value', 'depreciation'],
    def: 'Tax a company does not have to pay because an expense, such as interest or depreciation, lowers its taxable profit.',
    formula: 'Tax shield = expense * tax rate',
    example: '$40m of interest at a 25% tax rate saves $10m of tax.',
    watch: 'WACC already counts it through the after-tax cost of debt, so do not add it to the cash flows as well.',
  },
  // ---------------------------------------------------------------- timing
  {
    name: 'Mid-year convention', aka: ['mid-year discounting'], skill: 'dcf.discount', see: ['present-value', 'stub-period', 'terminal-value'],
    def: 'Discounting each year’s cash as if it came in the middle of the year, because a business earns money all year long.',
    example: '$110m for the first year at 10% is worth $100m if it comes at the end of the year, and $105m if it comes halfway.',
    watch: 'A terminal value from an exit multiple is still discounted from the end of the last year.',
  },
  {
    name: 'Stub period', aka: ['stub', 'partial year'], skill: 'dcf.discount', see: ['mid-year-convention', 'present-value', 'fiscal-year'],
    def: 'The part of a year that is left when a valuation falls in the middle of one.',
    example: 'A valuation on September 30 has three months of the year left. Count a quarter of that year’s cash, and discount the next year’s by 1.25 years.',
    watch: 'Every later year moves by the same part of a year, which people forget.',
  },
  // ---------------------------------------------------------------- checking the answer
  {
    name: 'Sensitivity table', aka: ['data table', 'sensitivity analysis'], skill: 'dcf.sens', see: ['wacc', 'terminal-value', 'model'],
    def: 'A grid that shows how the answer changes when two inputs change, such as the discount rate and long-term growth.',
    example: 'Rows run from 9% to 11% for the discount rate, and columns from 1% to 3% for growth. The middle cell is the answer in the model.',
    watch: 'Pick the two inputs that matter most and that nobody is sure about, then say which part of the grid you believe.',
  },
  {
    name: 'Adjusted present value', aka: ['APV'], skill: 'dcf.levered', see: ['tax-shield', 'wacc', 'unlevered-free-cash-flow'],
    def: 'Valuing a business as if it had no debt, then adding what the tax saved by its debt is worth.',
    example: 'The business is worth $500m with no debt. The tax its interest will save is worth $60m today. Together that is $560m.',
    watch: 'It helps when debt changes a lot from year to year, because one WACC assumes that the mix stays the same.',
  },
  {
    name: 'IRR', aka: ['internal rate of return'], skill: 'lbo.returns', see: ['moic', 'net-present-value', 'holding-period', 'hurdle-rate'],
    def: 'Internal rate of return: the yearly return an investment earns. At that rate, what comes back is worth exactly what went in.',
    formula: 'IRR = MOIC^(1//n) - 1',
    example: 'Put in $100m and get back $200m after five years. That is about 15% a year.',
    watch: 'The formula needs one payment in and one out, so a dividend on the way breaks it.',
  },
  {
    name: 'Implied multiple', aka: ['implied exit multiple'], skill: 'dcf.tv', see: ['terminal-value', 'exit-multiple-method', 'ev-ebitda'],
    def: 'The multiple you get by dividing a value you already have by EBITDA. It checks one method against another.',
    example: 'A terminal value of $720m from the growth method, on $80m of EBITDA, implies 9x. If similar companies trade at 6x, growth is set too high.',
    watch: 'Check the other way too, because an exit multiple implies a growth rate.',
  },
  {
    name: 'Normalized year', aka: ['steady state', 'normalized terminal year'], skill: 'dcf.tv', see: ['terminal-value', 'perpetuity-growth-method', 'capital-expenditures'],
    def: 'The last year of a forecast, adjusted to look like an ordinary year, because the terminal value repeats it forever.',
    example: 'A company is finishing a big plant and spends $50m on it, with $30m of depreciation. In the last year you might use $32m and $30m.',
    watch: 'Capital spending cannot stay below depreciation forever, or the company would run out of equipment.',
  },
];
