/** The words have to be true on both sides of every fork, because a student repeats them. */
import { expect, it } from 'vitest';
import { text } from '~/core/rich';
import * as A from '~/finance/energy/accounting';
import * as D from '~/finance/energy/assetdeal';
import * as R from '~/finance/energy/downstream';
import * as H from '~/finance/energy/hedging';
import * as M from '~/finance/energy/metrics';
import * as P from '~/finance/energy/midstream';
import * as N from '~/finance/energy/nav';
import * as W from '~/finance/energy/power';
import * as L from '~/finance/energy/rbl';
import * as V from '~/finance/energy/reserves';
import * as C from '~/finance/energy/decline';
import type { Working } from '~/finance/tvm';

const words = (x: { steps: readonly Working[] }): string => x.steps.map((s) => text(s.say)).join(' ');
const swap: H.Hedge = { kind: 'swap', price: 70 }, collar: H.Hedge = { kind: 'collar', floor: 60, cap: 80 }, basis: H.Hedge = { kind: 'basis', gap: -2 };
const utility = { rateBase: 1000, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, operating: 100, depreciation: 40 };
const put: H.Hedge = { kind: 'put', floor: 60, premium: 3 }, book = (hedge: H.Hedge, produced: number, hedged: number, market: number) => H.hedgeBook({ produced: [produced], positions: [{ hedge, volumes: [hedged] }], markets: [market] });
const still = { production: 70_000, decline: 0.35, perFlowing: 25_000 }, costs = { running: 10, taxes: 4, overhead: 3, interest: 2, finding: 11 }, year = { spent: 700, start: 70_000, decline: 0.35 }, income = { netIncome: 200, interest: 60, tax: 70, dda: 300 }, gapTo = { nav: 30, oil: 70, perDollar: 1.2, undrilled: 20 };
const pipe = { ebitda: 500, interest: 100, upkeep: 50, projects: 60 }, value = { ebitda: 500, multiple: 9, netDebt: 1700, wanted: 0.08 };
const wells = { wells: 10, each: 10, pays: 0.9, before: 0.8, after: 0.1, hurdle: 0.15, perYear: 1 };
/** What is worked out, a phrase that has to be there, and one that must not be. */
const FORKS: [what: string, x: { steps: readonly Working[] }, yes: string, no: string][] = [
  ['a swap below its price', H.settle(swap, 60), 'the other side pays', 'the producer pays'],
  ['a swap above its price', H.settle(swap, 80), 'the producer pays', 'the other side pays'],
  ['a collar below its floor', H.settle(collar, 50), 'below the floor', 'above the cap'],
  ['a collar above its cap', H.settle(collar, 90), 'above the cap', 'below the floor'],
  ['a collar in between', H.settle(collar, 70), 'nothing is paid', 'the producer pays'],
  ['a basis swap when the gap is wide', H.settle(basis, 70, 64), 'The other side pays', 'The producer pays'],
  ['a basis swap when the gap closes', H.settle(basis, 70, 69), 'The producer pays', 'The other side pays'],
  ['hedges that paid', H.hedgeBook({ produced: [1], positions: [{ hedge: swap, volumes: [1] }], markets: [60] }), 'cash on top', 'cost the company'],
  ['hedges that cost', H.hedgeBook({ produced: [1], positions: [{ hedge: swap, volumes: [1] }], markets: [80] }), 'cost the company', 'cash on top'],
  ['a swap worth something', H.markToMarket({ hedge: swap, volumes: [1], forwards: [60] }), 'an asset', 'company owes'],
  ['a swap that is owed', H.markToMarket({ hedge: swap, volumes: [1], forwards: [80] }), 'company owes', 'an asset'],
  ['a price that sets power high', W.marginalPrice({ gas: 3, setter: 10, own: 7 }), 'keeps the difference', 'nothing is left'],
  ['a plant that sets the price', W.marginalPrice({ gas: 3, setter: 7, own: 7 }), 'nothing is left', 'keeps the difference'],
  ['a plant that runs', W.sparkSpread({ power: 40, gas: 3, heatRate: 7 }), 'so the plant runs', 'stays off'],
  ['a plant that does not', W.sparkSpread({ power: 20, gas: 3, heatRate: 7 }), 'stays off', 'so the plant runs'],
  ['rates that rise', W.contractValue({ cash: 10, years: 20, rate: 0.07, to: 0.08 }), 'takes off', 'adds to'],
  ['rates that fall', W.contractValue({ cash: 10, years: 20, rate: 0.08, to: 0.07 }), 'adds to', 'takes off'],
  ['a cheap loan', W.renewable({ capacity: 100, factor: 0.3, price: 50, running: 2, cost: 100, years: 20, loan: { rate: 0.04, years: 12, coverage: 1.4 } }), 'borrowing lifts', 'borrowing lowers'],
  ['a dear loan', W.renewable({ capacity: 100, factor: 0.3, price: 50, running: 2, cost: 100, years: 20, loan: { rate: 0.13, years: 12, coverage: 1.4 } }), 'borrowing lowers', 'borrowing lifts'],
  ['a utility', W.revenueRequirement(utility), 'passed on at cost', 'stays off'],
  ['a payout that is covered', P.cashToOwners({ ...pipe, paidOut: 280 }), 'is covered', 'pays out more than it brings in'],
  ['a payout that is not', P.cashToOwners({ ...pipe, paidOut: 400 }), 'pays out more than it brings in', 'is covered'],
  ['projects it can pay for', P.cashToOwners({ ...pipe, paidOut: 280 }), 'pays for the new projects', 'does not pay for'],
  ['projects it cannot', P.cashToOwners({ ...pipe, projects: 200, paidOut: 280 }), 'does not pay for', 'is not covered'],
  ['a high yield', P.valuePipeline({ ...value, paidOut: 280 }), 'the multiple is low', 'accept less'],
  ['a low yield', P.valuePipeline({ ...value, paidOut: 180 }), 'accept less', 'the multiple is low'],
  ['a line worth building', P.buildMultiple({ cost: 600, ebitda: 100, multiple: 9 }), 'worth more than it costs', 'should not build'],
  ['a line that is not', P.buildMultiple({ cost: 1000, ebitda: 100, multiple: 9 }), 'should not build', 'worth more than it costs'],
  ['a field that passes', A.impairmentTest({ book: 100, undiscounted: 120, fair: 70 }), 'nothing is written down', 'so it fails'],
  ['a field that fails', A.impairmentTest({ book: 100, undiscounted: 90, fair: 70 }), 'so it fails', 'nothing is written down'],
  ['a pool under its ceiling', A.ceilingTest({ book: 100, value: 120 }), 'nothing is written down', 'more than the rule allows'],
  ['a pool over it', A.ceilingTest({ book: 100, value: 80 }), 'more than the rule allows', 'nothing is written down'],
  ['oil that falls', A.priceEffects({ barrels: 10, change: -10, productionTax: 0.05, hedged: 0.5 }), 'pay the difference', 'the company pays'],
  ['oil that rises', A.priceEffects({ barrels: 10, change: 10, productionTax: 0.05, hedged: 0.5 }), 'the company pays the difference', 'bring a write-down'],
  ['a loan inside its limit', L.leverageTest({ debt: 300, ebitdax: 100 }), 'passes', 'broken'],
  ['a loan outside it', L.leverageTest({ debt: 400, ebitdax: 100 }), 'broken', 'passes'],
  ['room on the line', L.liquidity({ base: 100, drawn: 60 }), 'Take off what is drawn', 'owes more'],
  ['over the line', L.liquidity({ base: 50, drawn: 60 }), 'owes more', 'Take off what is drawn'],
  ['shares below NAV', N.navFromParts({ flowing: 100, undrilled: 0, overhead: 0, netDebt: 0, shares: 10, price: 8 }), 'pays less', 'pays more'],
  ['shares above NAV', N.navFromParts({ flowing: 100, undrilled: 0, overhead: 0, netDebt: 0, shares: 10, price: 12 }), 'pays more', 'pays less'],
  ['a gap to explain', N.closeTheGap({ nav: 40, price: 28, oil: 65, perDollar: 1.5 }), 'something worse', 'something better'],
  ['shares above it', N.closeTheGap({ nav: 40, price: 45, oil: 65, perDollar: 1.5 }), 'something better', 'something worse'],
  ['wells worth the price', D.crossCheck({ price: 300, production: 10_000, perFlowing: 25_000, acres: 5000, flowingValue: 320 }), 'the land is a bonus', 'only comes back if'],
  ['wells that are not', D.crossCheck({ price: 300, production: 10_000, perFlowing: 25_000, acres: 5000, flowingValue: 200 }), 'only comes back if', 'the land is a bonus'],
  ['an investor that gets there', D.drillCo({ ...wells, cash: [60, 50, 40, 30, 20] }), 'until it has earned', 'never earns'],
  ['an investor that does not', D.drillCo({ ...wells, cash: [20, 15, 10] }), 'never earns', 'until it has earned'],
  ['a capture below one', R.grossMargin({ crude: 70, products: [{ name: 'Fuel', yield: 1, price: 85 }], benchmark: 20 }), 'keeps less than the benchmark', 'beats the benchmark'],
  ['a capture above one', R.grossMargin({ crude: 70, products: [{ name: 'Fuel', yield: 1, price: 95 }], benchmark: 20 }), 'beats the benchmark', 'keeps less than the benchmark'],
  ['more fuel than crude', R.grossMargin({ crude: 70, products: [{ name: 'Fuel', yield: 1.06, price: 85 }] }), 'More than one barrel comes out', 'loses money'],
  ['no more fuel than crude', R.grossMargin({ crude: 70, products: [{ name: 'Fuel', yield: 0.95, price: 85 }] }), 'Multiply each product', 'More than one barrel comes out'],
  ['a barrel that pays', M.netback({ benchmark: 70, royalty: 0.2, tax: 0.05, running: 10 }), 'the cash one barrel leaves', 'loses money'],
  ['a barrel that does not', M.netback({ benchmark: 10, royalty: 0.2, tax: 0.05, running: 10 }), 'loses money', 'the cash one barrel leaves'],
  ['a barrel sold at a local price', H.settle(swap, 80, 76), 'the local price of $76.00', 'market price'],
  ['a barrel sold at the benchmark', H.settle(swap, 80), 'sold at the market price', 'local price'],
  ['barrels sold at a local price', H.realizedPrice({ volume: 10, hedged: 6, hedge: collar, market: 90, local: 86 }), 'the benchmark, which is at $90.00', 'market price'],
  ['a basis swap over a period', H.realizedPrice({ volume: 10, hedged: 6, hedge: basis, market: 90, local: 86 }), 'the gap between that and the benchmark', 'market price'],
  ['too many swaps', book(swap, 1, 2, 80), 'If prices rise it owes money', 'Puts cost'],
  ['too many collars', book(collar, 1, 2, 90), 'If prices rise above the cap it owes money', 'Puts cost'],
  ['too many puts', book(put, 1, 2, 70), 'Puts cost no more than their premium', 'it owes money'],
  ['swaps on barrels it has, and puts on more', H.hedgeBook({ produced: [2], positions: [{ hedge: swap, volumes: [2] }, { hedge: put, volumes: [1] }], markets: [80] }), 'Puts cost no more than their premium', 'it owes money'],
  ['swaps that cost, on barrels that were sold', book(swap, 2, 1, 80), 'to make up for it', 'never produced'],
  ['swaps that cost, on more barrels than there were', book(swap, 1, 2, 80), 'some of the hedged barrels were never produced', 'to make up for it'],
  ['a premium that is lost', book(put, 2, 1, 59), 'does not cover their premiums', 'to make up for it'],
  ['a book that comes to nothing', book(collar, 2, 1, 70), 'neither paid nor cost', 'cash on top'],
  ['a swap and a premium that both cost', H.hedgeBook({ produced: [2], positions: [{ hedge: swap, volumes: [1] }, { hedge: put, volumes: [1] }], markets: [80] }), 'The premiums come on top', 'never produced'],
  ['a premium still to be paid', H.markToMarket({ hedge: put, volumes: [1], forwards: [55] }), 'The premium of $3.00', 'no premium'],
  ['a premium that has been paid', H.markToMarket({ hedge: { ...put, premium: 0 }, volumes: [1], forwards: [55] }), 'an asset', 'The premium of'],
  ['standing still for less than it earns', M.standStill({ ...still, ebitdax: 700 }), 'What is left pays interest', 'takes everything'],
  ['standing still for all it earns', M.standStill({ ...still, ebitdax: 612.5 }), 'takes everything the company earns', 'costs more than'],
  ['standing still for more than it earns', M.standStill({ ...still, ebitdax: 500 }), 'costs more than the company earns', 'takes everything'],
  ['a price above the all-in cost', M.allInCost(31, costs), 'can grow the company', 'leaves nothing over'],
  ['a price at the all-in cost', M.allInCost(30, costs), 'leaves nothing over', 'cannot replace'],
  ['a price below it', M.allInCost(29, costs), 'cannot replace', 'leaves nothing over'],
  ['a year that grew', M.capitalEfficiency({ ...year, end: 80_000 }), 'made up for that too', 'only'],
  ['a year that stood still', M.capitalEfficiency({ ...year, end: 70_000 }), 'made up for exactly that', 'too'],
  ['a year that shrank', M.capitalEfficiency({ ...year, end: 60_000 }), 'made up for only 14,500 of that', 'too'],
  ['EBITDAX with nothing put back', M.ebitdax(income), 'EBITDA and EBITDAX are the same', 'never shows one'],
  ['EBITDAX with a write-down', M.ebitdax({ ...income, impairment: 500 }), 'never shows one', 'are the same'],
  ['EBITDAX with a paper gain', M.ebitdax({ ...income, paperHedgeLoss: -40 }), 'Take out the paper gain', 'are the same'],
  ['EBITDAX with a dry hole', M.ebitdax({ ...income, exploration: 40 }), 'one company charges a dry hole right away', 'no exploration cost'],
  ['wells worth what they cost', M.flowingBarrel({ paid: 36_500, production: 1000, margin: 30, decline: 0.2 }), 'worth what they cost', 'short of the price'],
  ['land with wells on it', M.landPrice({ price: 480, production: 4000, perFlowing: 30_000, acres: 10_000 }), 'the mistake to avoid', 'No flowing wells'],
  ['land without any', M.landPrice({ price: 480, production: 0, perFlowing: 30_000, acres: 10_000 }), 'No flowing wells are taken out', 'mistake to avoid'],
  ['a company worth less than its cash', M.multiples({ equity: 100, netDebt: -500, ebitdax: 400, production: 40_000, proved: 150 }), 'no multiple of this means anything', 'the price of a year of cash earnings'],
  ['a company with a little net cash', M.multiples({ equity: 1000, netDebt: -50, ebitdax: 400, production: 40_000, proved: 150 }), 'the price of a year of cash earnings', 'no multiple of this'],
  ['a business with little upkeep', M.afterUpkeep({ multiple: 5, ebitda: 100, upkeep: 20 }), 'Little has to go back in', 'this is the multiple to compare'],
  ['a business with some', M.afterUpkeep({ multiple: 5, ebitda: 100, upkeep: 40 }), 'this is the multiple to compare', 'Little has to go back in'],
  ['a business with a lot', M.afterUpkeep({ multiple: 5, ebitda: 100, upkeep: 50 }), 'never as cheap as it looked', 'Little has to go back in'],
  ['a price at the NAV', N.closeTheGap({ ...gapTo, price: 30 }), 'nothing to explain', 'something'],
  ['a gap as large as the undrilled wells', N.closeTheGap({ ...gapTo, price: 10 }), 'closes the gap exactly', 'would not close'],
  ['a gap larger than that', N.closeTheGap({ ...gapTo, price: 8 }), 'would not close the gap', 'closes the gap exactly'],
  ['a gap no oil price explains', N.closeTheGap({ ...gapTo, price: 10, perDollar: 0.2 }), 'oil alone cannot explain the gap', 'explains the whole gap'],
  ['lenders who are covered', N.priceLever({ kept: 50, cost: 20, wells: 3000, debt: 1500, move: -0.2 }), 'goes from $1,500m to $500m', 'short'],
  ['lenders who are not', N.priceLever({ kept: 50, cost: 20, wells: 3000, debt: 2700, move: -0.2 }), 'the lenders are short', 'goes from $300m'],
  ['places with no discounting', N.inventory({ locations: 50, perYear: 10, each: 10, rate: 0 }), 'waiting costs nothing', 'Discounted at'],
  ['classes counted in part', V.haircut([{ category: 'pud', value: 100 }]), 'Count 60%', 'Count all of it'],
  ['a class counted in full that does not flow', V.haircut([{ category: 'pud', value: 100, keep: 1 }]), 'Count all of it', 'These are flowing'],
  ['wells that flow', V.haircut([{ category: 'pdp', value: 100 }]), 'These are flowing', 'Count all of it'],
  ['a class nobody would drill', V.haircut([{ category: 'pdp', value: 100 }, { category: 'pud', value: -50 }]), 'would lose $50m', 'Count 60%'],
  ['one well left out', V.fiveYearRule({ locations: 6, perYear: 1 }), 'The other one stays out', 'stay out'],
  ['many wells left out', V.fiveYearRule({ locations: 300, perYear: 40 }), 'The other 100 stay out', 'stays out'],
  ['a year with wells sold', V.rollForward({ opening: 300, produced: 40, drilled: 30, bought: 20, sold: 60 }), 'produced and sold, and add what was drilled and bought', 'revised'],
  ['a year without', V.rollForward({ opening: 300, produced: 40, drilled: 30, revised: 5 }), 'produced, and add what was drilled and revised', 'sold'],
  ['a well that never pays', C.eur({ initial: 5, decline: 0.1, b: 0 }, { limit: 10 }), 'it never pays', 'falls to'],
  ['a well that pays for a while', C.eur({ initial: 50, decline: 0.1, b: 0 }, { limit: 10 }), 'falls to 10 barrels a day after 16.1 years', 'never pays'],
  ['drilling that stops, on a curve that eases', C.afterDrillingStops({ curve: { initial: 100, decline: 1.4, b: 1 }, years: 5 }), 'older wells fall more gently', 'young or old'],
  ['drilling that stops, on one that does not', C.afterDrillingStops({ curve: { initial: 100, decline: 0.4, b: 0 }, years: 5 }), 'young or old', 'older wells fall more gently'],
  ['shares with a gap to the NAV', M.multiples({ equity: 100, netDebt: 10, ebitdax: 30, production: 1000, proved: 10, price: 8, nav: 10 }), 'less than the NAV', 'at least what the NAV'],
];
it('says the right thing on each side', () => { for (const [what, x, yes, no] of FORKS) { expect(words(x), what).toContain(yes); expect(words(x), what).not.toContain(no); } });
