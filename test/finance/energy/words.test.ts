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
import type { Working } from '~/finance/tvm';

const words = (x: { steps: readonly Working[] }): string => x.steps.map((s) => text(s.say)).join(' ');
const swap: H.Hedge = { kind: 'swap', price: 70 }, collar: H.Hedge = { kind: 'collar', floor: 60, cap: 80 }, basis: H.Hedge = { kind: 'basis', gap: -2 };
const utility = { rateBase: 1000, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, operating: 100, depreciation: 40 };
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
  ['shares with a gap to the NAV', M.multiples({ equity: 100, netDebt: 10, ebitdax: 30, production: 1000, proved: 10, price: 8, nav: 10 }), 'less than the NAV', 'at least what the NAV'],
];
it('says the right thing on each side', () => { for (const [what, x, yes, no] of FORKS) { expect(words(x), what).toContain(yes); expect(words(x), what).not.toContain(no); } });
