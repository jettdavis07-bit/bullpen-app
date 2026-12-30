# F5: markets, credit and startups

**Yours:** `src/finance/credit/*.ts`, `src/finance/startup/*.ts`, `test/finance/credit/*`, `test/finance/startup/*`. Report: `docs/reports/f5.md`.

## Credit and markets (`src/finance/credit/`)

- **bond.ts.** Price from yield and back, any coupon frequency, accrued interest, current yield, yield to call and to worst, spread, zero coupon, Macaulay and modified duration, convexity, the price change a yield move causes and the duration estimate of it, total return over a holding period.
- **ratios.ts.** Leverage (total, senior, net), coverage (EBITDA, EBITDA less capex, fixed charge), free cash flow to debt, a rating-style scorecard that explains each notch in words (made up and labelled as ours), debt capacity from cash flow, covenant tests with headroom and how much EBITDA can fall.
- **waterfall.ts.** Distressed: distributable value through secured, second lien, unsecured, subordinated, preferred and common, with carve-outs (administrative claims, DIP); recovery per class; the fulcrum security; how it moves with value (for a chart); new equity split in a plan; Chapter 7 against Chapter 11 values.
- **equity.ts.** IPO: pre-money and post-money, primary and secondary shares, pricing range, discount, money left on the table, gross spread, greenshoe covered by exercise or by buying in the market and what each does to the share count and the price; follow-on and its dilution; rights offering with the theoretical ex-rights price; convertible bond: conversion premium, parity, bond floor, value to the issuer against straight debt; accelerated buyback.
- **rates.ts.** Yield curve from a set of points: slope, inversion, forwards; what a rate change does to interest cost for floating and fixed debt, to coverage, to a buyer's price in a simple buyout; interest rate swap cash flows.

## Startups (`src/finance/startup/`)

- **captable.ts.** Founders, grants with vesting and cliffs, option pool, priced rounds (pre-money and post-money), pool created before or after the money, SAFEs (post-money and pre-money, cap, discount, both, MFN), convertible notes with interest and caps, several converting in one round, pro rata rights, secondary sales, down rounds with full ratchet and broad-based weighted average protection. Each event returns the new table and each holder's change with reasons in words. Fully diluted shares always add up.
- **exit.ts.** Liquidation waterfall: seniority or equal rank, preference multiples, non-participating (converts when better), participating with and without a cap, common and options with strikes; each holder's take across a range of exit values and the points where each class converts (for a chart).
- **unit.ts.** CAC by channel, contribution margin, LTV three ways (simple, discounted, from a cohort curve) and why they differ, payback in months, churn against retention, revenue churn against customer churn, net revenue retention, cohort tables, marketplace take rate, e-commerce first-order profit with returns, shipping, card fees and ad spend, breakeven return on ad spend.
- **runway.ts.** Monthly cash forecast from revenue, growth, costs and hires; burn gross and net, runway, burn multiple, when to start raising, what a cut or a price rise does; default alive or dead.
- **fund.ts.** Venture arithmetic: fund size, fees, reserves, number of companies, what an exit has to be for one company to return the fund given ownership after dilution, the price a VC can pay for a target multiple, power-law simulation with a seed, gross and net multiples.
- **valuation.ts.** Venture method, scorecard for very early companies, multiples of recurring revenue, what a bootstrapped business sells for (seller's discretionary earnings) and why.

Every function returns the steps or line items as well as the answer.

## Must hold (tests)

- Price at the coupon rate is par. Price from yield from price returns the start. Duration of a zero is its maturity.
- Recoveries add up to distributable value, and no class is paid before one above it is whole.
- Post-money SAFE ownership equals amount ÷ cap before the new money. Ownership always adds to 100%. A pre-money pool dilutes only existing holders.
- Exit proceeds add up to the exit value; a non-participating holder never does better by not converting when conversion pays more.
- At least 60 hand-worked answers in all, including one full cap table from founding to Series A checked by hand.
