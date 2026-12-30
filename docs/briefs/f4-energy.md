# F4: oil, gas and power

**Yours:** `src/finance/energy/*.ts`, `test/finance/energy/*`. Report: `docs/reports/f4.md`.

Houston is where many of our people want to work, and its interviews go deep on this. The engines have to be right in the way a petroleum engineer and an energy banker would both accept. Look things up with WebSearch when unsure, and note sources (links) in your report for anything that is a rule or convention.

## What to build

- **decline.ts.** Arps curves: exponential, hyperbolic, harmonic, and modified hyperbolic that switches to a terminal decline. Nominal and effective rates (secant and tangent) and converting between them. Monthly volumes by integrating the curve, cumulative, EUR to an economic limit, fitting a simple type curve to a first-month rate and an EUR.
- **well.ts.** One well's economics by month: oil, gas and NGL streams from a type curve, price deck (flat, strip-like list, or function), differentials, shrink and NGL yield, royalty (net revenue interest against working interest), severance and ad valorem tax, lease operating expense (fixed and per barrel), gathering and processing, drilling and completion cost and its timing. Out: revenue to operating cash flow by month and year, NPV at any rate, IRR, payback in months, breakeven price (solved), profit per dollar invested, F&D cost per boe, margins per boe. Presets for a handful of plausible, clearly made-up areas ("Delaware-style oil well", "Haynesville-style gas well"), labelled as illustrative.
- **reserves.ts.** PDP, PDNP, PUD, probable, possible, with cash flows, PV-10 and risking by category; reserve life (R/P), reserve replacement, the SEC price rule and five-year rule for PUDs in words; how a price change moves each category.
- **nav.ts.** Net asset value for a producer: PDP from a declining base, undeveloped locations by area drilled at a rig pace over years, risked, less overhead, plus midstream or other assets and hedges, less net debt, per share; what the market price implies (how many locations or what oil price is being paid for); sensitivity to price and discount rate.
- **metrics.ts.** EBITDAX from net income, EV/EBITDAX, EV per flowing boe, EV per proved boe, price per net acre after taking out the value of production at a chosen price per flowing barrel, netbacks, recycle ratio, all-in costs, leverage, a comps table for made-up producers.
- **accounting.ts.** Successful efforts against full cost with the same drilling program side by side; unit-of-production DD&A; the full cost ceiling test with a write-down; the statement effects.
- **hedging.ts.** Swaps, puts, costless collars, three-way collars, basis swaps: payoff per barrel, realized price with and without physical volumes, a portfolio over quarters, percent hedged, mark-to-market in simple form.
- **rbl.ts.** Borrowing base: PDP and other categories at bank price decks and advance rates, redetermination in spring and fall after a price move, deficiency and the ways to cure it, liquidity, a simple leverage covenant.
- **midstream.ts.** Contract types (fee, percent-of-proceeds, keep-whole) and what a price move does to margin under each; take-or-pay and minimum volume commitments; EBITDA to distributable cash flow, coverage, retained cash, leverage; valuation by EV/EBITDA and by yield; build multiple of a project.
- **downstream.ts.** Crack spreads (3-2-1 and others) with 42 gallons to a barrel, gross margin per barrel, utilization, what helps and hurts a refiner.
- **power.ts.** Regulated utility: rate base, allowed return, revenue requirement, regulatory lag. Merchant plant: spark spread with heat rate, capacity payments, dispatch at a price. Renewable project: capacity factor, PPA revenue, production or investment tax credit (as inputs, with the note that rates depend on current law), levelized cost, levered return.
- **assetdeal.ts.** Asset sale math: effective date against closing date adjustments, value split between production and acreage, per-metric cross-checks, DrillCo structure with a hurdle and reversion.

Every function returns steps or line items as well as answers, so drills and labs can show them.

## Must hold (tests)

- Hyperbolic with b → 0 matches exponential, b = 1 matches harmonic. The integral of the curve matches the sum of months. EUR rises with b.
- NPV at the IRR is zero. At the breakeven price NPV at 10% is zero.
- NAV parts add up. PV-10 falls when price falls.
- Collar payoff is flat outside the band; a put never costs more than its premium.
- 3-2-1 crack worked by hand. Revenue requirement worked by hand. NRI = WI × (1 − royalty).
- At least 50 hand-worked answers in all.
