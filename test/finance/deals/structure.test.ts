/** How deals are put together: earnouts, exchange ratios, assets against stock, closing prices and break-up fees, worked out by hand and then checked a second way. */
import { describe, expect, it } from 'vitest';
import { mean, range, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { runMerger } from '~/finance/merger';
import { runPurchase } from '~/finance/ppa';
import {
  assetOrStock, breakUp, closeGap, closingPrice, compareBids, earned, EXCHANGE_KINDS, exchangeAt, exchangeChart, exchangePath, exchangeSay, pegChart, SELLERS, valueEarnout,
  type AssetOrStockInput, type ClosingInput, type EarnoutInput, type ExchangeInput, type ExchangeTerms, type SellerKind,
} from '~/finance/structure';
import { blockProblems } from '../../helpers/task';
import { badly, badSteps, near, shape } from './helpers';

describe('earnouts', () => {
  /** $10m in each of two years with EBITDA of $25m or more. */
  const plan: EarnoutInput = { upfront: 80, rate: 0.1, terms: { kind: 'all', over: 25, pay: 10 }, scenarios: [{ name: 'On plan', chance: 0.5, results: [26, 30] }, { name: 'A year late', chance: 0.3, results: [22, 25] }, { name: 'Short', chance: 0.2, results: [20, 21] }] };
  // On plan: 10/1.1 + 10/1.21 = 17.3554. A year late: 8.2645. Half of one and 30% of the other is 11.1570
  it('weighs what could happen, and brings it back to today', () => { const r = valueEarnout(plan); near(r.cases[0].worth, 17.355372, 1e-6); near(r.cases[1].worth, 8.264463, 1e-6); expect(r.cases.map((c) => c.payments)).toEqual([[10, 10], [0, 10], [0, 0]]); near(r.expected, 13); near(r.worth, 11.157025, 1e-6); expect(r.most).toBe(20); near(r.price, 91.157025, 1e-6); });
  // The average is 23.6 and then 26.7, so only year 2 would pay: 8.26, and not 11.16
  it('is not worth what the average result would pay', () => near(valueEarnout(plan).atAverage, 8.264463, 1e-6));
  it('pays a share above a line, up to a limit', () => { const t = { kind: 'share', over: 20, share: 0.4, most: 6 } as const; expect([15, 20, 30, 35, 40].map((x) => earned(t, x))).toEqual([0, 0, 4, 6, 6]); const r = valueEarnout({ rate: 0, terms: t, scenarios: [{ name: 'A', chance: 0.5, results: [30] }, { name: 'B', chance: 0.25, results: [40] }, { name: 'C', chance: 0.25, results: [15] }] }); near(r.worth, 3.5); expect(valueEarnout({ rate: 0, terms: { kind: 'share', over: 20, share: 0.4 }, scenarios: [{ name: 'A', chance: 1, results: [120] }] })).toMatchObject({ worth: 40, most: null }); });
  it('says what is missing when there are no cases', () => expect(() => valueEarnout({ ...plan, scenarios: [] })).toThrow('Every case needs a result for each year of the earnout.'));
  it('takes no discount rate below zero or of 100% and more', () => {
    for (const rate of [-0.2, -0.0001, 1]) {
      expect(() => valueEarnout({ ...plan, rate })).toThrow('A discount rate runs from 0% to under 100%.');
      expect(() => closeGap({ price: 100, chance: 0.4 }, { price: 120, chance: 0.8 }, { rate })).toThrow('A discount rate runs from 0% to under 100%.');
      expect(() => assetOrStock({ seller: 'cCorp', price: 500, assetBasis: 100, stockBasis: 100, discountRate: rate })).toThrow('A discount rate runs from 0% to under 100%.');
    }
    expect(valueEarnout({ ...plan, rate: 0 }).worth).toBeCloseTo(valueEarnout({ ...plan, rate: 0 }).expected, 9);
  });
  it('pays when the line is reached exactly', () => { expect(earned(plan.terms, 25)).toBe(10); expect(earned(plan.terms, 24.99)).toBe(0); });
  // The gap of 10 over a difference of 40 points is 25. 90 - 40% of 25 is 80, and 80 + 80% of 25 is 100
  it('closes a gap between two views of the future', () => { expect(closeGap({ price: 90, chance: 0.4 }, { price: 100, chance: 0.8 })).toMatchObject({ upfront: 80, pay: 25 }); const later = closeGap({ price: 90, chance: 0.4 }, { price: 100, chance: 0.8 }, { years: 2, rate: 0.1 })!; near(later.pay, 30.25); near(later.upfront, 80); near(closeGap({ price: 90, chance: 0.4 }, { price: 100, chance: 0.8 }, { rate: 0.1 })!.pay, 27.5); });
  it('cannot close a gap when the buyer is the hopeful one, or when the gap is too wide', () => { expect(closeGap({ price: 90, chance: 0.8 }, { price: 100, chance: 0.4 })).toBeNull(); expect(closeGap({ price: 100, chance: 0.4 }, { price: 90, chance: 0.8 })).toBeNull(); expect(closeGap({ price: 50, chance: 0.45 }, { price: 100, chance: 0.5 })).toBeNull(); for (const chance of [0, 0.5, 1]) expect(closeGap({ price: 90, chance }, { price: 100, chance })).toBeNull(); });
  it('gives both sides their own price, 300 times', () => {
    const rng = new Rng('gap'); let done = 0;
    for (let i = 0; i < 300; i++) {
      const buyer = { price: rng.float(50, 200), chance: rng.float(0, 0.6) }, seller = { price: buyer.price * rng.float(1.01, 1.3), chance: rng.float(0.3, 1) }, rate = rng.float(0, 0.2), years = rng.int(1, 4), a = closeGap(buyer, seller, { rate, years }); if (!a) continue; done++;
      const view = (chance: number) => valueEarnout({ upfront: a.upfront, rate, terms: { kind: 'all', over: 1, pay: a.pay }, scenarios: [{ name: 'Yes', chance, results: [...range(years - 1).map(() => 0), 1] }, { name: 'No', chance: 1 - chance, results: range(years).map(() => 0) }] }).price;
      near(view(buyer.chance), buyer.price, 1e-8); near(view(seller.chance), seller.price, 1e-8);
    }
    expect(done).toBeGreaterThan(100);
  });
});

describe('paying in shares', () => {
  /** 30m target shares at half a buyer share each. The buyer has 60m at $40, so each target share gets $20. */
  const base = (terms: ExchangeTerms = { kind: 'fixed', ratio: 0.5 }): ExchangeInput => ({ terms, targetShares: 30, buyerShares: 60, signed: 40, walkBelow: 30 });
  const VALUE: ExchangeTerms = { kind: 'valueCollar', value: 20, low: 36, high: 44 }, RATIO: ExchangeTerms = { kind: 'ratioCollar', ratio: 0.5, low: 36, high: 44 };
  // At $32: 15m shares worth 480 in all, a fifth of 75m
  it('with a fixed ratio, the value moves', () => { const p = exchangeAt(base(), 32); expect(p).toMatchObject({ ratio: 0.5, perShare: 16, newShares: 15, target: 480, buyer: 1920, targetOwns: 0.2, walk: false }); near(p.change, -0.2); });
  // At $32: 20/32 = 0.625, so 18.75m shares worth 600 in all, out of 78.75m
  it('with a fixed value, the number of shares moves', () => { const p = exchangeAt(base({ kind: 'floating', value: 20 }), 32); expect(p).toMatchObject({ ratio: 0.625, perShare: 20, newShares: 18.75, target: 600, change: 0 }); near(p.targetOwns, 18.75 / 78.75); });
  it.each([[32, 20 / 36, 32 * 20 / 36], [36, 20 / 36, 20], [38, 20 / 38, 20], [44, 20 / 44, 20], [50, 20 / 44, 50 * 20 / 44]])('fixed value in a collar, buyer at $%s', (price, ratio, value) => { const p = exchangeAt(base(VALUE), price); near(p.ratio, ratio); near(p.perShare, value); });
  it.each([[32, 18 / 32, 18], [36, 0.5, 18], [40, 0.5, 20], [44, 0.5, 22], [50, 0.44, 22]])('fixed ratio in a collar, buyer at $%s', (price, ratio, value) => { const p = exchangeAt(base(RATIO), price); near(p.ratio, ratio); near(p.perShare, value); });
  // Two shares at 40 cents is 80 cents, against a dollar on the day of signing
  it('works for a stock that trades under a dollar', () => { const p = exchangeAt({ terms: { kind: 'ratioCollar', ratio: 2, low: 0.4, high: 0.6 }, targetShares: 50, buyerShares: 100, signed: 0.5 }, 0.3); near(p.perShare, 0.8); near(p.ratio, 0.8 / 0.3); near(p.change, -0.2); });
  it('lets the target walk below the price both sides agreed on', () => { expect(exchangeAt(base(), 29.99).walk).toBe(true); expect(exchangeAt(base(), 30).walk).toBe(false); expect(exchangeAt({ ...base(), walkBelow: undefined }, 1).walk).toBe(false); });
  it('starts where the merger model does', () => { for (const terms of [{ kind: 'fixed', ratio: 0.625 }, { kind: 'floating', value: 25 }] as const) { const m = runMerger({ buyer: { netIncome: 100, shares: 50, price: 40 }, target: { netIncome: 30, shares: 20, price: 20 }, offer: { perShare: 25 }, mix: { stock: 1 } }), p = exchangeAt({ terms, targetShares: 20, buyerShares: 50, signed: 40 }, 40); near(p.ratio, m.funding.exchangeRatio); near(p.newShares, m.funding.newShares); near(p.targetOwns, m.ownership.target); near(p.target, m.price.equity); } });
  it('holds together at every price, for 400 random offers', () => {
    const rng = new Rng('collar');
    for (let i = 0; i < 400; i++) {
      const signed = rng.float(5, 200), low = signed * rng.float(0.6, 1), high = signed * rng.float(1, 1.5), ratio = rng.float(0.05, 3), value = ratio * signed, input = (terms: ExchangeTerms): ExchangeInput => ({ terms, targetShares: rng.float(1, 300), buyerShares: rng.float(1, 900), signed });
      for (const terms of [{ kind: 'fixed', ratio }, { kind: 'floating', value }, { kind: 'valueCollar', value, low, high }, { kind: 'ratioCollar', ratio, low, high }] as ExchangeTerms[]) {
        const d = input(terms), path = exchangePath(d), at = (p: number) => exchangeAt(d, p);
        path.forEach((p, k) => { near(p.ratio * p.price, p.perShare, 1e-9); near(p.target / (p.target + p.buyer), p.targetOwns, 1e-9); if (k) { expect(p.perShare).toBeGreaterThanOrEqual(path[k - 1].perShare - 1e-9); expect(p.ratio).toBeLessThanOrEqual(path[k - 1].ratio + 1e-9); } });
        near(at(signed).change, 0, 1e-12); for (const edge of [low, high]) near(at(edge * (1 - 1e-10)).perShare, at(edge * (1 + 1e-10)).perShare, 1e-6);
      }
      // Inside its limits a collar is the simple offer. Beyond them it has turned into the other one
      for (const p of [low, signed, high, low * 0.7, high * 1.4]) { const inside = p >= low && p <= high, v = exchangeAt(input({ kind: 'valueCollar', value, low, high }), p), r = exchangeAt(input({ kind: 'ratioCollar', ratio, low, high }), p); if (inside) { near(v.perShare, value, 1e-9); near(r.ratio, ratio, 1e-9); } else { const edge = p < low ? low : high; near(v.ratio, value / edge, 1e-9); near(r.perShare, ratio * edge, 1e-9); } }
    }
  });
  it('draws the offers next to each other', () => { const c = exchangeChart(base(), { also: [{ kind: 'floating', value: 20 }, VALUE, RATIO] }); expect(c.x).toHaveLength(21); expect(c.x[0]).toBe(20); expect(c.x[20]).toBe(60); expect(c.series.map((s) => s.name)).toEqual(['Fixed ratio', 'Fixed value', 'Fixed value in a collar', 'Fixed ratio in a collar']); expect(c.series.map((s) => s.values[10])).toEqual([20, 20, 20, 20]); expect(c.series[0].values[0]).toBe(10); expect(blockProblems({ type: 'chart', chart: c }, 'lines')).toEqual([]); near(exchangeChart(base(), { show: 'targetOwns', prices: [40] }).series[0].values[0], 0.2); });
});

/** Shares worth $100m. The tax return carries the assets at $40m. */
const sale = (seller: SellerKind, more: Partial<AssetOrStockInput> = {}): AssetOrStockInput => ({ seller, price: 100, assetBasis: 40, stockBasis: 40, discountRate: 0.1, ...more });
/** What a dollar of deductions over 15 years is worth at 10%, added up one year at a time. */
const DOLLAR = sum(range(15, 1).map((y) => 0.25 / 15 / 1.1 ** y));

describe('assets or stock', () => {
  // Shares: 20% of 80 is 16. Assets: 25% of 60 is 15, then 20% of (85 - 20) is 13. For the same 84 the owners need 84 + .2(x - 20) ... which comes to (100 - 10) / .75 = 120
  it('taxes a C corporation twice', () => { const r = assetOrStock(sale('cCorp', { stockBasis: 20 })); near(r.stock.net, 84); expect(r.asset.taxes.map((t) => t.amount)).toEqual([15, 13]); near(r.asset.net, 72); near(r.sellerLeast, 120, 1e-9); near(r.buyerMost, (100 - 40 * DOLLAR) / (1 - DOLLAR), 1e-9); near(r.buyerMost, 108.71, 0.005); expect(r.price).toBeNull(); });
  // Shares: 20% of 60 is 12. Assets: 37% of 10 is 3.7 and 20% of 50 is 10. The extra 1.7 takes 1.7 / .8 = 2.125 more to make up for
  it('costs an S corporation’s owners only the higher rate on past depreciation', () => { const r = assetOrStock(sale('sCorp', { recapture: 10 })); near(r.stock.net, 88); near(r.asset.net, 86.3); near(r.sellerLeast, 102.125, 1e-9); near(r.room, r.buyerMost - 102.125, 1e-9); near(r.price, (r.buyerMost + 102.125) / 2, 1e-9); near(assetOrStock(sale('sCorp')).sellerLeast, 100, 1e-9); });
  // A gain of 20 is all the depreciation there is to catch, whatever was taken in the past: 37% of 20 is 7.4
  it('taxes no more past depreciation than there is gain', () => { const r = assetOrStock(sale('sCorp', { price: 60, recapture: 30 })); expect(r.asset.taxes.map((t) => t.label)).toEqual(['Tax on past depreciation']); near(r.asset.net, 52.6); near(r.stock.net, 56); });
  // Shares: 25% of 30 is 7.5. Assets: 25% of 60 is 15. 7.5 / .75 = 10 more
  // Shares sold for 100 leave 80. The assets are all past depreciation: above 100, a price of p leaves p - 37 - 20% of (p - 100), which is 80 when p is 121.25. The company itself pays nothing, whatever rate is given for it
  it('finds what the sellers need when all of the gain is past depreciation', () => { for (const corporateRate of [0, 0.25]) near(assetOrStock(sale('sCorp', { assetBasis: 0, stockBasis: 0, recapture: 100, corporateRate })).sellerLeast, 121.25, 1e-9); });
  it('taxes a parent once, on whichever gain it has', () => { const r = assetOrStock(sale('subsidiary', { stockBasis: 70 })); near(r.stock.net, 92.5); near(r.asset.net, 85); near(r.sellerLeast, 110, 1e-9); near(assetOrStock(sale('subsidiary')).sellerLeast, 100, 1e-9); });
  // 60 over 15 years is 4 a year, and 25% of that is 1
  it('values the step-up', () => { const r = assetOrStock(sale('sCorp')); near(r.stepUp, 60); near(r.saved, 1); near(r.perDollar, DOLLAR, 1e-12); near(r.worth, 60 * DOLLAR, 1e-9); });
  it('takes no tax on a loss, and sees that the buyer would lose deductions', () => { const r = assetOrStock(sale('cCorp', { price: 50, assetBasis: 80, stockBasis: 60 })); near(r.stock.net, 50); near(r.asset.net, 50); near(r.sellerLeast, 50, 1e-9); near(r.stepUp, -30); expect(r.buyerMost).toBeLessThan(50); expect(r.price).toBeNull(); });
  const anySale = (rng: Rng): AssetOrStockInput => ({ seller: rng.pick(['cCorp', 'sCorp', 'subsidiary']), price: rng.float(20, 500), assetBasis: rng.float(0, 300), stockBasis: rng.float(0, 300), recapture: rng.chance(0.5) ? rng.float(0, 60) : 0, corporateRate: rng.float(0.15, 0.35), gainsRate: rng.float(0.1, 0.3), ordinaryRate: rng.float(0.3, 0.5), buyerRate: rng.float(0.1, 0.35), discountRate: rng.float(0.04, 0.2) });
  it('gives the seller the same money at its lowest price, and the buyer the same value at its highest, 500 times', () => {
    const rng = new Rng('sale'); let works = 0;
    for (let i = 0; i < 500; i++) {
      const d = anySale(rng), r = assetOrStock(d); near(assetOrStock({ ...d, price: r.sellerLeast }).asset.net, r.stock.net, 1e-7);
      // The buyer’s side comes from the purchase accounting: the tax saved in each year, brought back to today
      const saved = runPurchase({ price: Math.max(d.assetBasis, r.buyerMost), bookEquity: d.assetBasis, kind: 'asset', taxRate: d.buyerRate }).years.map((y) => y.saved / (1 + d.discountRate) ** y.year); if (r.buyerMost >= d.assetBasis) near(r.buyerMost - sum(saved), d.price, 1e-7);
      if (r.price !== null) { works++; const there = assetOrStock({ ...d, price: r.price }); expect(there.asset.net).toBeGreaterThan(r.stock.net); expect(r.price - there.worth).toBeLessThan(d.price); } else expect(r.buyerMost).toBeLessThanOrEqual(r.sellerLeast + 1e-6);
    }
    expect(works).toBeGreaterThan(50);
  });
  it('agrees with the seller’s price worked out as a formula, whenever everything sells at a gain', () => {
    const rng = new Rng('formula');
    for (let i = 0; i < 400; i++) {
      const { corporateRate: c = 0, gainsRate: g = 0, ordinaryRate: o = 0, recapture = 0, ...d } = { ...anySale(rng), price: 700 }, r = assetOrStock({ ...d, corporateRate: c, gainsRate: g, ordinaryRate: o, recapture });
      near(r.sellerLeast, d.seller === 'cCorp' ? (700 - c * d.assetBasis) / (1 - c) : d.seller === 'sCorp' ? 700 + ((o - g) * recapture) / (1 - g) : 700 + (c * (d.stockBasis - d.assetBasis)) / (1 - c), 1e-7);
    }
  });
});

/** Working capital that averages 20.5 over a year, with a busy summer. */
const MONTHS = [18, 19, 20, 21, 22, 23, 24, 23, 21, 19, 18, 18];
describe('what is paid at closing', () => {
  const close = (more: Partial<ClosingInput> = {}) => closingPrice({ headline: 200, cash: 12, debt: 50, peg: MONTHS, workingCapital: 22.5, ...more });
  // 200 + 12 - 50 is 162
  it.each([[22.5, 2, 164], [18.5, -2, 160], [20.5, 0, 162]])('with $%sm of working capital on the day', (workingCapital, adjustment, paid) => { const r = close({ workingCapital }); near(r.peg, 20.5); near(r.adjustment, adjustment); near(r.paid, paid); });
  it('ignores a small difference, and counts a large one in full or in part', () => { near(close({ band: 2.5 }).adjustment, 0); near(close({ band: 2 }).adjustment, 0); near(close({ band: 1 }).adjustment, 2); near(close({ band: 1, beyondOnly: true }).adjustment, 1); near(close({ band: 0.5, beyondOnly: true, workingCapital: 18.5 }).adjustment, -1.5); });
  it('takes a peg both sides agreed on', () => near(close({ peg: 25 }).paid, 159.5));
  it('gives nobody anything over a whole year, whatever the season', () => { near(sum(MONTHS.map((workingCapital) => close({ workingCapital }).adjustment)), 0, 1e-9); near(close({ workingCapital: 24 }).adjustment, 3.5); });
  it('draws the months against the peg', () => { const c = pegChart(MONTHS); expect(c.series[1].values.every((x) => x === mean(MONTHS))).toBe(true); expect(blockProblems({ type: 'chart', chart: c }, 'months')).toEqual([]); expect(pegChart([1, 2, 3]).x).toEqual(['1', '2', '3']); });
});

describe('walking away', () => {
  // $50 for 10m shares is 500, and 100 of net debt makes 600
  it('measures a fee', () => { const r = breakUp({ perShare: 50, shares: 10, netDebt: 100, fee: 15 }); expect(r).toMatchObject({ equity: 500, ev: 600, ofEquity: 0.03, ofEv: 0.025, each: 1.5, size: 'common', rivalMost: null, beaten: null }); });
  it.each([[9.9, 'low'], [10, 'common'], [20, 'common'], [20.1, 'high']])('calls $%sm on $500m %s', (fee, size) => expect(breakUp({ perShare: 50, shares: 10, fee }).size).toBe(size));
  // 10 is less than the fee of 15, and a buyer cannot offer less than nothing
  it('has words for a buyer that cannot offer anything', () => {
    const last = (rivalWorth: number, fee = 15) => { const b = breakUp({ perShare: 50, shares: 10, fee, rivalWorth }), s = b.steps.at(-1)!; return [b.rivalMost, b.beaten, s.label, s.value, s.say, s.math]; }, row = (say: string) => [0, false, 'Most another buyer can offer', 0, say, undefined];
    expect(last(10)).toEqual(row('To a buyer that thinks the shares are worth $10m, the fee of $15m leaves nothing to offer.')); expect(last(15)).toEqual(row('To a buyer that thinks the shares are worth $15m, the fee of $15m leaves nothing to offer.')); expect(last(0)).toEqual(row('To a buyer that thinks the shares are worth nothing, the fee of $15m leaves nothing to offer.')); expect(last(0, 0)).toEqual(row('A buyer that thinks the shares are worth nothing has nothing to offer.')); expect(last(0.5, 0.8)).toEqual(row('To a buyer that thinks the shares are worth $0.5m, the fee of $0.8m leaves nothing to offer.'));
  });
  it('raises the bar for another buyer', () => { const at = (rivalWorth: number) => breakUp({ perShare: 50, shares: 10, fee: 15, rivalWorth }); expect(at(560)).toMatchObject({ rivalMost: 54.5, beaten: true }); expect(at(510)).toMatchObject({ rivalMost: 49.5, beaten: false }); expect(at(515).beaten).toBe(false); });
  // Safe: 95% of 50 and 5% of 40. Bold: 70% of 53 and 30% of 42, or of 40 without the fee
  it('weighs a safe bid against a higher one', () => {
    const safe = { name: 'Alder', perShare: 50, chance: 0.95, fallback: 40 }, bold = { name: 'Birch', perShare: 53, chance: 0.7, fallback: 40 };
    const without = compareBids([bold, safe], 10); near(without.bids[0].worth, 49.5); near(without.bids[1].worth, 49.1); expect(without.say).toBe('Alder comes first, at $49.50 a share, once the chance that a deal falls through is counted. Birch offers more, $53.00, and that is worth $49.10.');
    const covered = compareBids([bold, safe].map((b) => ({ ...b, ...(b === bold ? { reverseFee: 20 } : {}) })), 10); near(covered.bids[0].ifNot, 42); near(covered.bids[0].worth, 49.7); expect(covered.bids[0].bid.name).toBe('Birch');
    near(compareBids([{ ...safe, years: 1 }], 10, 0.1).bids[0].worth, 45); near(compareBids([{ ...safe, years: 1 }], 10).bids[0].worth, 49.5); near(compareBids([{ ...safe, perShare: 0.8, chance: 0.5, fallback: 0.4 }], 10).bids[0].worth, 0.6);
  });
  // $500m of shares and $500m more cash than debt: there is no business left to take a share of
  it('has nothing to say about the whole business when cash is worth as much as the price', () => { expect(breakUp({ perShare: 50, shares: 10, netDebt: -500, fee: 15 }).steps.map((s) => s.label)).toEqual(['Price for the shares', 'Fee as a share of that', 'Fee for each share']); expect(breakUp({ perShare: 50, shares: 10, netDebt: -499, fee: 15 }).steps).toHaveLength(4); expect([-499, -500, -501].map((netDebt) => breakUp({ perShare: 50, shares: 10, netDebt, fee: 15 }).ofEv)).toEqual([15, null, null]); });
});

/** Amounts that meet exactly on paper can miss each other by a hair in binary. The answer has to be the one on paper. */
describe('landing exactly on a line', () => {
  // Worth 100 if a goal is reached and nothing if it is not. Someone who gives it 40% would pay 40, someone who gives it 80% wants 80, and 100 when it happens suits both
  it('closes the gap when the whole price hangs on the goal', () => {
    for (let a = 1; a < 20; a++) for (let b = a + 1; b <= 20; b++) for (const full of [60, 75, 100, 250]) { const g = closeGap({ price: (a / 20) * full, chance: a / 20 }, { price: (b / 20) * full, chance: b / 20 }), at = `${a} ${b} ${full}`; expect(g, at).not.toBeNull(); expect(g!.upfront, at).toBeGreaterThanOrEqual(0); near(g!.upfront, 0, 1e-9); near(g!.pay, full, 1e-6); expect(g!.say).toContain(`The buyer pays nothing now and $${full}m more if the goal is reached.`); }
    expect(closeGap({ price: 39.99, chance: 0.4 }, { price: 80, chance: 0.8 })).toBeNull();
  });
  it('pays an earnout when results grow to the line and no further', () => { for (let x = 20; x <= 60; x++) for (const g of [5, 10, 15, 20, 25]) expect(earned({ kind: 'all', over: (x * (100 + g)) / 100, pay: 10 }, x * (1 + g / 100)), `${x} ${g}`).toBe(10); });
  it('lets the target walk below the price both sides agreed on, and not at it', () => { for (let signed = 10; signed <= 90; signed++) { const walks = (price: number) => exchangeAt({ terms: { kind: 'fixed', ratio: 1 }, targetShares: 30, buyerShares: 60, signed, walkBelow: signed * 0.7 }, price).walk; expect([walks((signed * 7) / 10), walks((signed * 7) / 10 - 0.01)], `$${signed}`).toEqual([false, true]); } });
  // $60 half of the time and $40 the other half is $50 as well. $70 a fifth of the time is $46, and $53 with a chance of 70% is $49.10
  it('puts bids that are worth the same side by side', () => {
    const [alder, birch, cedar] = [{ name: 'Alder', perShare: 50, chance: 1, fallback: 40 }, { name: 'Birch', perShare: 60, chance: 0.5, fallback: 40 }, { name: 'Cedar', perShare: 70, chance: 0.2, fallback: 40 }];
    expect(compareBids([alder, birch], 10).say).toBe('Alder and Birch come out the same, at $50.00 a share, once the chance that a deal falls through is counted.'); expect(compareBids([cedar, alder, birch], 10).say).toBe('Alder and Birch come out the same, at $50.00 a share, once the chance that a deal falls through is counted. Cedar offers more, $70.00, and that is worth $46.00.');
    expect(compareBids([{ ...alder, perShare: 49.1 }, { ...birch, perShare: 53, chance: 0.7 }], 10).say).toMatch(/ come out the same, at \$49\.10 a share/);
    // The same price, or one that only looks the same, is no higher offer
    for (const perShare of [50, 50.004]) expect(compareBids([alder, { ...birch, perShare }], 10).say).toBe('Alder comes first, at $50.00 a share, once the chance that a deal falls through is counted.');
  });
  // $33 in a year and a half at 10% is 33 / 1.1^1.5. At 90% a bid is worth nine tenths of its price and $2 more, and two years at 10% divide that by 1.21
  it('counts the wait, the chance, both or neither, and says which', () => {
    const [a, b] = [{ name: 'Alder', perShare: 30, chance: 1, fallback: 20 }, { name: 'Birch', perShare: 33, chance: 1, fallback: 20 }], wait = compareBids([a, { ...b, years: 1.5 }], 40, 0.1), both = compareBids([{ ...a, chance: 0.9 }, { ...b, perShare: 32, chance: 0.9, years: 2 }], 40, 0.1);
    near(wait.bids[1].worth, 28.603878, 1e-6); expect(wait.say).toBe('Alder comes first, at $30.00 a share, once the wait is counted. Birch offers more, $33.00, and that is worth $28.60.'); expect(wait.bids.map((x) => x.say)).toEqual(['Alder pays $30.00 for certain.', 'Birch pays $33.00 for certain, worth $28.60 today.']);
    near(both.bids[1].worth, 30.8 / 1.21, 1e-9); expect(both.say).toBe('Alder comes first, at $29.00 a share, once the wait and the chance that a deal falls through are counted. Birch offers more, $32.00, and that is worth $25.45.');
    expect(compareBids([a, b], 40).say).toBe('Birch comes first, at $33.00 a share.'); expect(compareBids([a, { ...b, years: 1.5 }], 40).say).toBe('Birch comes first, at $33.00 a share.'); // no discount rate, so waiting costs nothing
  });
  // Nobody bids in fractions of a cent. 515.04 less the fee of 15 is $50.004 a share, and 515.06 is $50.006
  it('does not tell two numbers apart that are written the same', () => {
    expect(compareBids([{ name: 'Alder', perShare: 50.002, chance: 1, fallback: 40 }, { name: 'Birch', perShare: 60, chance: 0.5, fallback: 40 }], 10).say).toMatch(/^Alder and Birch come out the same, at \$50\.00 a share/); expect([515.04, 515.06].map((rivalWorth) => breakUp({ perShare: 50, shares: 10, fee: 15, rivalWorth }).beaten)).toEqual([false, true]);
    // An average of 20.1667 that both sides wrote down as 20.1667, and a sale of the assets that leaves $20,000 between the two sides
    expect(closingPrice({ headline: 200, peg: [20, 20.2, 20.3], workingCapital: 20.1667 })).toMatchObject({ difference: 0, adjustment: 0, paid: 200 }); expect(closingPrice({ headline: 200, peg: 20, workingCapital: 20.001 }).adjustment).toBe(0.001);
    const r = assetOrStock(sale('sCorp', { recapture: 40.89 })); near(r.room, 0.02, 0.005); expect(r.say).toBe('It makes no difference. The sellers need $108.7m for the assets, and that is also the most the buyer can pay.');
  });
});

describe('a deal of any size', () => {
  const K = 1000, words = (r: { say: string; steps: { label: string; say: string; math?: string }[] }) => [shape(r.say), ...r.steps.map((s) => [shape(s.label), shape(s.say), shape(s.math ?? '')])];
  it('gives a thousandth of an earnout, in the same words', () => {
    const at = (k: number, terms: EarnoutInput['terms']) => valueEarnout({ upfront: 80 / k, rate: 0.1, terms, scenarios: [{ name: 'Good', chance: 0.6, results: [26 / k, 38 / k] }, { name: 'Bad', chance: 0.4, results: [20 / k, 15 / k] }] });
    for (const [a, b] of [[at(1, { kind: 'all', over: 25, pay: 10 }), at(K, { kind: 'all', over: 25 / K, pay: 10 / K })], [at(1, { kind: 'share', over: 20, share: 0.4, most: 6 }), at(K, { kind: 'share', over: 20 / K, share: 0.4, most: 6 / K })]]) { expect(words(b)).toEqual(words(a)); for (const k of ['worth', 'expected', 'most', 'atAverage', 'price'] as const) near(b[k]! * K, a[k]!); }
    const [a, b] = [1, K].map((k) => closeGap({ price: 90 / k, chance: 0.4 }, { price: 100 / k, chance: 0.8 })!); expect(shape(b.say)).toBe(shape(a.say)); near(b.pay * K, a.pay); near(b.upfront * K, a.upfront);
  });
  it.each([['cCorp', { stockBasis: 20 }], ['sCorp', { recapture: 10 }], ['subsidiary', { stockBasis: 70 }], ['cCorp', { price: 50, assetBasis: 80, stockBasis: 60 }]] as const)('sells a thousandth of a business the same way: %s, %o', (seller, more) => {
    const d = sale(seller, more), a = assetOrStock(d), b = assetOrStock({ ...d, price: d.price / K, assetBasis: d.assetBasis / K, stockBasis: d.stockBasis / K, recapture: (d.recapture ?? 0) / K });
    expect(words(b)).toEqual(words(a)); for (const k of ['stepUp', 'saved', 'worth', 'sellerLeast', 'buyerMost', 'room'] as const) near(b[k] * K, a[k], 1e-5); near(b.perDollar, a.perDollar, 1e-12); near((b.price ?? 0) * K, a.price ?? 0, 1e-5); near(b.asset.net * K, a.asset.net); near(b.stock.net * K, a.stock.net);
  });
  it('counts shares, working capital and fees the same way', () => {
    const offer = (k: number) => exchangeAt({ terms: { kind: 'valueCollar', value: 20, low: 36, high: 44 }, targetShares: 30 / k, buyerShares: 60 / k, signed: 40, walkBelow: 33 }, 32), [a, b] = [offer(1), offer(K)]; expect(shape(exchangeSay(b))).toBe(shape(exchangeSay(a))); for (const k of ['ratio', 'perShare', 'targetOwns', 'change'] as const) near(b[k], a[k], 1e-12); near(b.newShares * K, a.newShares); near(b.target * K, a.target);
    for (const more of [{}, { band: 2 }, { band: 2, beyondOnly: true }, { workingCapital: 18 }, { band: 5 }]) { const at = (k: number) => { const { band = 0, workingCapital = 23, beyondOnly } = more as Partial<ClosingInput>; return closingPrice({ headline: 200 / k, cash: 12 / k, debt: 50 / k, peg: 20 / k, workingCapital: workingCapital / k, band: band / k, beyondOnly }); }; expect(words(at(K))).toEqual(words(at(1))); near(at(K).paid * K, at(1).paid); near(at(K).adjustment * K, at(1).adjustment); }
    const fee = (k: number) => breakUp({ perShare: 50, shares: 10 / k, netDebt: 100 / k, fee: 15 / k, rivalWorth: 560 / k }), [f, g] = [fee(1), fee(K)]; expect(words(g)).toEqual(words(f)); near(g.ofEquity, f.ofEquity, 1e-12); near(g.ofEv, f.ofEv!, 1e-12); near(g.each, f.each, 1e-9); near(g.rivalMost, f.rivalMost!, 1e-9);
    const bids = (k: number) => compareBids([{ name: 'Alder', perShare: 50, chance: 0.95, fallback: 40 }, { name: 'Birch', perShare: 53, chance: 0.7, fallback: 40, reverseFee: 20 / k }], 10 / k); expect(bids(K).bids.map((x) => x.say)).toEqual(bids(1).bids.map((x) => x.say));
  });
});

describe('what it says', () => {
  it('explains an earnout', () => {
    const r = valueEarnout({ upfront: 80, rate: 0.1, terms: { kind: 'all', over: 25, pay: 10 }, scenarios: [{ name: 'On plan', chance: 0.6, results: [26, 30] }, { name: 'Short', chance: 0.4, results: [20, 21] }] });
    expect(r.steps.map((s) => s.say)).toEqual(['EBITDA comes to $26m, then $30m, so the earnout pays $10m, then $10m. That is worth $17.4m today.', 'EBITDA comes to $20m, then $21m, so the earnout pays nothing.', 'Weighted by how likely each case is, the earnout is worth $10.4m today.']);
    expect(r.say).toBe('The earnout can pay up to $20m. Counting how likely each case is and how long the wait is, it is worth $10.4m today. With the $80m paid on the day, the sellers have $90.4m.');
  });
  it('explains an offer in shares', () => { expect(exchangeSay(exchangeAt({ terms: { kind: 'ratioCollar', ratio: 0.5, low: 36, high: 44 }, targetShares: 30, buyerShares: 60, signed: 40, walkBelow: 33 }, 32))).toBe('With the buyer at $32.00, each target share gets 0.5625 of a buyer share, worth $18.00. That is 10% less than on the day of signing. The buyer issues 16.88m shares, and the target’s holders own 22% of the company. The price is low enough for the target to call the deal off.'); });
  it('explains who needs what', () => {
    expect(assetOrStock(sale('cCorp', { stockBasis: 20 })).say).toBe('A stock deal is better. The sellers would need $120m for the assets to keep as much, and the buyer can pay no more than $108.7m.');
    const r = assetOrStock(sale('sCorp', { recapture: 10 })), at = (label: string) => r.steps.find((s) => s.label === label)!; expect(r.say).toBe('Selling the assets works for both. The sellers need $102.1m, and the buyer can pay up to $108.7m. At $105.4m, both are better off than with the shares at $100m.');
    expect(at('Kept from selling the assets for $100m')).toMatchObject({ value: 86.3, math: '$100m - $3.7m - $10m = $86.3m' }); expect(at('Step-up').math).toBe('$100m - $40m = $60m'); expect(at('Worth to the buyer').say).toBe('Discounted at 10%, those savings are worth $7.6m today. That is 12.7% of the step-up.');
    expect(at('Seller’s least for the assets').math).toBe('$100m + (37% - 20%) * $10m // (1 - 20%) = $102.1m'); expect(assetOrStock(sale('subsidiary', { stockBasis: 70 })).steps[2]).toMatchObject({ say: 'To keep the same $92.5m, the parent needs $110m for the assets.', math: '$100m + 25% * ($70m - $40m) // (1 - 25%) = $110m' }); expect(assetOrStock(sale('cCorp', { stockBasis: 20 })).steps[2].math).toBe('($100m - 25% * $40m) // (1 - 25%) = $120m');
    // Assets with no tax value left: all of the price is a step-up, so there is nothing to take off it
    const bare = assetOrStock(sale('sCorp', { assetBasis: 0 })); expect(bare.steps.find((s) => s.label === 'Step-up')).toMatchObject({ value: 100, math: undefined }); expect(bare.steps.at(-1)!.math).toBe('$100m // (1 - 12.7%) = $114.5m'); near(bare.buyerMost, 100 / (1 - DOLLAR), 1e-9);
    // At a loss the formula does not hold, so it is left out
    expect(assetOrStock(sale('cCorp', { price: 50, assetBasis: 80 })).steps[2].math).toBeUndefined();
  });
  it('tells each seller its own story', () => {
    const steps = (d: AssetOrStockInput) => assetOrStock(d).steps.map((s) => s.say), c = steps(sale('cCorp', { stockBasis: 20 })), parent = steps(sale('subsidiary', { stockBasis: 70 })), none = steps(sale('sCorp', { assetBasis: 0, stockBasis: 0 }));
    expect(c).toEqual([
      'The owners paid $20m for the shares, so the gain is $80m. Tax at 20% is $16m. The sellers keep $84m.', 'The tax return still carries the assets at $40m, so the company has a gain of $60m. Tax at 25% is $15m. $85m is left for the owners, who paid $20m for their shares. Tax at 20% on their gain of $65m is $13m. The sellers keep $72m.',
      'To keep the same $84m, the sellers need $120m for the assets.', 'If the buyer buys the assets for $100m, its tax return starts from there in place of $40m, so it can deduct $60m more.', 'The deductions are spread over 15 years. At a tax rate of 25% they save $1m a year.', 'Discounted at 10%, those savings are worth $7.6m today. That is 12.7% of the step-up.', 'The buyer is as well off paying $108.7m for the assets as $100m for the shares.',
    ]);
    expect(parent.slice(0, 2)).toEqual(['The parent paid $70m for the shares, so the gain is $30m. Tax at 25% is $7.5m. The parent keeps $92.5m.', 'The tax return still carries the assets at $40m, so the subsidiary has a gain of $60m. Tax at 25% is $15m. The parent keeps $85m.']);
    expect(none.slice(0, 4)).toEqual(['The owners paid nothing for the shares, so the gain is $100m. Tax at 20% is $20m. The sellers keep $80m.', 'The owners have a gain of $100m, the same as from selling the shares. Tax at 20% is $20m. The sellers keep $80m.', 'Selling the assets costs no extra tax, so the sellers need no more than $100m for them.', 'If the buyer buys the assets for $100m, its tax return starts from there in place of nothing, so it can deduct $100m more.']);
    expect(steps(sale('sCorp', { recapture: 10 }))[1]).toBe('$10m of the gain is depreciation taken on equipment in the past. It is taxed like other income, and 37% of it is $3.7m. The rest of the owners’ gain is $50m. Tax at 20% is $10m. The sellers keep $86.3m.');
    const loss = assetOrStock(sale('cCorp', { price: 50, assetBasis: 80, stockBasis: 60 })), even = assetOrStock(sale('sCorp', { price: 40 }));
    expect([loss.steps[0].say, loss.steps[3].say]).toEqual(['There is no gain, so there is no tax. The sellers keep $50m.', 'The tax return carries the assets at $30m more than the price, so a buyer of the assets would lose deductions.']); expect(loss.say).toMatch(/^A stock deal is better\./);
    expect(even.steps[3].say).toBe('The tax return already carries the assets at the price, so buying them gives the buyer nothing more to deduct.'); expect(even.say).toBe('It makes no difference. The sellers need $40m for the assets, and that is also the most the buyer can pay.');
  });
  it('judges a break-up fee, and says what is left for another buyer', () => {
    const at = (d: { fee: number; netDebt?: number; rivalWorth?: number }) => { const r = breakUp({ perShare: 50, shares: 10, ...d }); return { say: r.say, steps: r.steps.map((s) => s.say) }; }, low = at({ fee: 5, netDebt: 100 }), common = at({ fee: 15, netDebt: -20, rivalWorth: 560 }), high = at({ fee: 30, rivalWorth: 520 });
    expect(low.say).toBe('The fee of $5m is 1% of what is paid for the shares, or $0.50 for each one. That is below the 2% to 4% that is common, so it does little to hold off other buyers.'); expect(low.steps[2]).toBe('With $100m of net debt, the business costs $600m, and the fee is 0.83% of that.');
    expect(common.steps).toEqual(['10m shares at $50.00 come to $500m.', 'A fee of $15m is 3% of what is paid for the shares. That is inside the 2% to 4% that is common.', 'With $20m more cash than debt, the business costs $480m, and the fee is 3.13% of that.', 'The fee is $1.50 for each target share. The company pays it, so another buyer has to beat $50.00 and take that bill on as well.', 'A buyer that thinks the shares are worth $560m has $545m left for them after the fee, which is $54.50 each. It can still make a better offer.']);
    expect(high.steps).toHaveLength(4); expect(high.steps[1]).toBe('A fee of $30m is 6% of what is paid for the shares. That is above the 2% to 4% that is common, and a court could find that it keeps other buyers away.'); expect(high.steps[3]).toBe('A buyer that thinks the shares are worth $520m has $490m left for them after the fee, which is $49.00 each. That does not beat $50.00.');
  });
  it('says what working capital does to the price, and why', () => {
    const at = (more: Partial<ClosingInput>) => { const s = closingPrice({ headline: 200, peg: 20, workingCapital: 20, ...more }).steps.find((x) => x.label === 'Working capital adjustment')!; return [s.value, s.say, s.math]; };
    expect(at({})).toEqual([0, 'On the day there is exactly that much, so the price does not change.', undefined]); expect(at({ workingCapital: 23 })).toEqual([3, 'On the day there is $23m, $3m more than normal. The buyer pays for the extra, dollar for dollar.', '$23m - $20m = $3m']); expect(at({ workingCapital: 18 })).toEqual([-2, 'On the day there is $18m, $2m less than normal. The buyer will have to put that in, so the price goes down by the same amount.', '$18m - $20m = -$2m']);
    expect(at({ workingCapital: 21.5, band: 2 })).toEqual([0, 'On the day there is $21.5m, $1.5m more than normal. That is inside the $2m both sides agreed to ignore, so the price does not change.', undefined]); expect(at({ workingCapital: 25, band: 2 })).toEqual([5, 'On the day there is $25m, $5m more than normal. That is past the band of $2m, so all of it counts and the price goes up by $5m.', '$25m - $20m = $5m']);
    expect(at({ workingCapital: 15, band: 2, beyondOnly: true })).toEqual([-3, 'On the day there is $15m, $5m less than normal. Only what is beyond the band of $2m counts, so the price goes down by $3m.', '$15m - $20m + $2m = -$3m']); expect(at({ workingCapital: 25, band: 2, beyondOnly: true })[2]).toBe('$25m - $20m - $2m = $3m'); expect(at({ workingCapital: 23, beyondOnly: true })[2]).toBe('$23m - $20m = $3m');
    expect([{ cash: 12 }, { debt: 50 }, { workingCapital: 23 }, {}].map((more) => closingPrice({ headline: 200, peg: 20, workingCapital: 20, ...more }).steps.at(-1)!.math)).toEqual(['$200m + $12m = $212m', '$200m - $50m = $150m', '$200m + $3m = $203m', undefined]);
    expect(closingPrice({ headline: 200, peg: [18, 22], workingCapital: 20 }).steps[1].say).toBe('Working capital averaged $20m over the last 2 months. That is the peg.'); expect(closingPrice({ headline: 200, peg: 20, workingCapital: 20 }).say).toBe('The sellers get $200m at closing. The headline price was $200m, and nothing changes it.');
  });
  it('writes out a result that misses the goal by a hair', () => {
    const at = (first: number) => valueEarnout({ terms: { kind: 'all', over: 30, pay: 20 }, scenarios: [{ name: 'Plan', chance: 1, results: [first, 30] }], rate: 0.1 }).steps[0].say; // 20 / 1.21 is 16.5
    expect(at(29.999)).toBe('EBITDA comes to $29.999m, then $30m, so the earnout pays nothing, then $20m. That is worth $16.5m today.'); expect(at(29.4)).toBe('EBITDA comes to $29.4m, then $30m, so the earnout pays nothing, then $20m. That is worth $16.5m today.');
  });
  it('says less when there is less to say', () => {
    expect(valueEarnout({ rate: 0.1, terms: { kind: 'share', over: 20, share: 0.4 }, measure: 'Revenue', scenarios: [{ name: 'Good', chance: 0.5, results: [30] }, { name: 'Bad', chance: 0.5, results: [15] }] }).say).toBe('There is no limit to what the earnout can pay. Counting how likely each case is and how long the wait is, it is worth $1.8m today.');
    const at = (terms: ExchangeTerms) => exchangeSay(exchangeAt({ terms, targetShares: 30, buyerShares: 60, signed: 40 }, 44)); expect(at({ kind: 'fixed', ratio: 0.5 })).toBe('With the buyer at $44.00, each target share gets 0.5 of a buyer share, worth $22.00. That is 10% more than on the day of signing. The buyer issues 15m shares, and the target’s holders own 20% of the company.'); expect(at({ kind: 'floating', value: 20 })).toContain('That is the same as on the day of signing.');
    const { bids, say } = compareBids([{ name: 'Alder', perShare: 50, chance: 1, fallback: 40, years: 1 }, { name: 'Birch', perShare: 53, chance: 0.7, fallback: 40, reverseFee: 20 }], 10, 0.05); expect(bids.map((b) => b.say)).toEqual(['Birch offers $53.00 with a chance of 70% of closing. If it falls through, a share is worth $42.00, with $2.00 of that from the fee the bidder owes. Together that is worth $49.70 today.', 'Alder pays $50.00 for certain, worth $47.62 today.']); expect(say).toBe('Birch comes first, at $49.70 a share, once the wait and the chance that a deal falls through are counted.');
  });
  it('finds words when an amount is nothing, or less', () => {
    const promise = (terms: EarnoutInput['terms'], upfront = 0) => valueEarnout({ upfront, rate: 0.1, terms, scenarios: [{ name: 'A', chance: 1, results: [60] }] }).say;
    for (const terms of [{ kind: 'all', over: 50, pay: 0 }, { kind: 'share', over: 50, share: 0.2, most: 0 }] as const) expect(promise(terms)).toBe('The earnout can never pay anything, so it is worth nothing.'); expect(promise({ kind: 'all', over: 50, pay: 0 }, 100)).toBe('The earnout can never pay anything, so it is worth nothing. With the $100m paid on the day, the sellers have $100m.');
    const paid = (more: Partial<ClosingInput>) => { const r = closingPrice({ headline: 100, peg: 20, workingCapital: 20, ...more }); return [r.paid, r.say, ...r.steps.slice(-3).map((s) => s.say)]; };
    expect(paid({ cash: 20, debt: 100, workingCapital: 0 })).toEqual([0, 'The sellers get nothing at closing. The headline price was $100m, and cash adds $20m, debt takes off $100m, and working capital takes off $20m.', 'Both sides agreed that $20m of working capital is normal. That is the peg.', 'On the day there is none, $20m less than normal. The buyer will have to put that in, so the price goes down by the same amount.', 'The sellers get nothing at closing.']);
    expect(paid({ debt: 130 }).slice(0, 2)).toEqual([-30, 'What comes off is $30m more than the price, so there is nothing for the sellers. The headline price was $100m, and debt takes off $130m.']); expect(paid({ peg: 0, workingCapital: 0 })[2]).toBe('Both sides agreed that no working capital at all is normal. That is the peg.'); expect(paid({ peg: [-10, 10], workingCapital: 0 })[2]).toBe('Working capital averaged zero over the last 2 months. That is the peg.');
    const free = breakUp({ perShare: 50, shares: 10, netDebt: 100, fee: 0, rivalWorth: 560 }); expect(free.say).toBe('There is no fee, so another buyer only has to beat $50.00 a share.'); expect(free.steps.map((s) => s.label)).toEqual(['Price for the shares', 'Most another buyer can offer']); expect(free.steps[1]).toMatchObject({ value: 56, say: 'A buyer that thinks the shares are worth $560m can pay $56.00 for each. It can still make a better offer.', math: '$560m // 10m = $56.00' });
    // Without tax there is nothing to save. With assets on the tax return at four times the price, a buyer that never discounts would lose 25% of 200, all that the shares cost
    const exempt = assetOrStock(sale('sCorp', { buyerRate: 0 })); expect(exempt.steps.map((s) => s.label)).not.toContain('Tax saved each year'); expect(exempt.steps.at(-2)).toMatchObject({ label: 'Worth to the buyer', value: 0, say: 'The buyer pays no tax, so the deductions save it nothing.' });
    for (const assetBasis of [200, 300]) { const r = assetOrStock(sale('sCorp', { price: 50, assetBasis, discountRate: 0 })); near(r.buyerMost, assetBasis === 200 ? 0 : -100 / 3); expect(r.steps.at(-1)!.say).toBe('The deductions a buyer of the assets would lose are worth at least as much as the shares cost, so it would pay nothing for the assets.'); expect(r.say).toBe('A stock deal is better. The sellers would need $50m for the assets to keep as much, and the buyer would pay nothing for them.'); }
  });
  it('says what the numbers are about', () => {
    // 150 of debt comes off 100 and the 20 of cash, so 30 is missing
    const paid = (more: Partial<ClosingInput>) => closingPrice({ headline: 100, peg: 10, workingCapital: 10, ...more }).say.split('. ')[0];
    expect(paid({ cash: 20, debt: 150 })).toBe('What comes off is $30m more than the price and what is added to it, so there is nothing for the sellers'); expect(paid({ debt: 110, workingCapital: 15 })).toBe('What comes off is $5m more than the price and what is added to it, so there is nothing for the sellers');
    // A share of nothing is nothing, with a limit and without one
    for (const most of [undefined, 10]) expect(valueEarnout({ rate: 0.1, terms: { kind: 'share', over: 1, share: 0, most }, scenarios: [{ name: 'A', chance: 1, results: [5, 6] }] })).toMatchObject({ most: 0, say: 'The earnout can never pay anything, so it is worth nothing.' });
    // 60 + 40% of 121 / 1.21 is 100, and 60 + 80% of it is 140
    const gap = closeGap({ price: 100, chance: 0.4 }, { price: 140, chance: 0.8 }, { years: 2, rate: 0.1 })!; near(gap.upfront, 60); near(gap.pay, 121);
    expect(gap.say).toBe('The buyer pays $60m now and $121m more if the goal is reached. Counting 2 years of waiting at 10%, the buyer sees a chance of 40%, which makes that worth $100m today. The seller sees 80%, which makes it worth $140m.');
  });
  it('works, and finds words, for 200 of each with round numbers', () => {
    const rng = new Rng('round structure'), pick = <T>(...xs: T[]): T => rng.pick(xs), bad = new Set<string>(), note = (...said: (string | undefined)[]) => { for (const s of said) if (s !== undefined) for (const x of badly(s)) bad.add(x); }, steps = (all: Parameters<typeof badSteps>[0]) => { for (const x of badSteps(all)) bad.add(x); };
    for (let i = 0; i < 200; i++) {
      const high = pick(0, 0.25, 0.5, 1), e = valueEarnout({ upfront: pick(0, 100), rate: pick(0, 0.1), terms: pick<EarnoutInput['terms']>({ kind: 'all', over: pick(0, 50, 60), pay: pick(0, 10) }, { kind: 'share', over: pick(0, 50), share: pick(0, 0.2), most: pick(undefined, 0, 10) }), scenarios: [{ name: 'High', chance: high, results: [60, 80] }, { name: 'Low', chance: 1 - high, results: [pick(0, 50, -10), pick(0, 60)] }] }); steps(e.steps); note(e.say, closeGap({ price: pick(100, 200), chance: pick(0, 0.2, 0.5) }, { price: pick(100, 200, 300), chance: pick(0.5, 1) }, { years: pick(1, 2), rate: pick(0, 0.1) })?.say);
      const a = assetOrStock({ seller: pick<SellerKind>('cCorp', 'sCorp', 'subsidiary'), price: pick(50, 100, 500), assetBasis: pick(0, 40, 100, 200), stockBasis: pick(0, 40, 200), recapture: pick(0, 20, 100), corporateRate: pick(0, 0.25), gainsRate: pick(0, 0.2), ordinaryRate: pick(0, 0.37), buyerRate: pick(0, 0.25), discountRate: pick(0, 0.1) }); steps(a.steps); note(a.say, ...a.stock.taxes.map((t) => t.say), ...a.asset.taxes.map((t) => t.say));
      const c = closingPrice({ headline: pick(100, 500), cash: pick(0, 20, 100), debt: pick(0, 80, 500, 600), peg: pick<number | number[]>(0, 50, [40, 50, 60]), workingCapital: pick(0, 40, 50, -10), band: pick(0, 5, 10), beyondOnly: rng.chance(0.5) }), b = breakUp({ perShare: pick(10, 25, 50), shares: pick(10, 100), netDebt: pick(0, 100, -100, -2000), fee: pick(0, 5, 15, 100), rivalWorth: pick(undefined, 200, 500, 5000) }); steps(c.steps); steps(b.steps); note(c.say, b.say);
      const bids = compareBids(['Alder', 'Birch'].map((name) => ({ name, perShare: pick(20, 25, 30), chance: pick(0, 0.5, 1), years: pick(0, 1), fallback: pick(0, 10, 20), reverseFee: pick(0, 50) })), pick(10, 50), pick(0, 0.1)); note(bids.say, ...bids.bids.map((x) => x.say)); note(exchangeSay(exchangeAt({ terms: pick<ExchangeTerms>({ kind: 'fixed', ratio: pick(0.5, 1) }, { kind: 'floating', value: 25 }, { kind: 'valueCollar', value: 25, low: 36, high: 44 }), targetShares: 20, buyerShares: 50, signed: 40, walkBelow: pick(undefined, 30, 40) }, pick(1, 30, 36, 40, 44, 80))));
    }
    expect([...bad]).toEqual([]);
  });
  it('takes a rate that is there but undefined as left out', () => expect(assetOrStock(sale('sCorp', { recapture: undefined, corporateRate: undefined, gainsRate: undefined, ordinaryRate: undefined, buyerRate: undefined }))).toEqual(assetOrStock(sale('sCorp'))));
  it('walks from the headline to what is paid', () => { const r = closingPrice({ headline: 200, cash: 12, debt: 50, peg: MONTHS, workingCapital: 18.5 }); expect(r.steps.map((s) => s.label)).toEqual(['Headline price', 'Cash', 'Debt', 'Normal working capital', 'Working capital adjustment', 'Paid for the shares']); expect(r.steps.at(-1)!.math).toBe('$200m + $12m - $50m - $2m = $160m'); expect(r.say).toBe('The sellers get $160m at closing. The headline price was $200m, and cash adds $12m, debt takes off $50m, and working capital takes off $2m.'); });
  it('writes every sentence by the rules, on random deals', () => {
    const rng = new Rng('structure words'), bad = new Set<string>(), add = (xs: string[]) => xs.forEach((x) => bad.add(x));
    for (let i = 0; i < 300; i++) {
      const neat = rng.chance(0.6), n = (lo: number, hi: number, step = 1) => (neat ? rng.step(Math.ceil(lo / step) * step, hi, step) : rng.float(lo, hi)), years = rng.int(1, 3), p = rng.pick([0.2, 0.5, 0.75]);
      const e = valueEarnout({ upfront: rng.chance(0.5) ? n(10, 200) : 0, rate: rng.pick([0, 0.08, 0.125]), terms: rng.chance(0.5) ? { kind: 'all', over: 25, pay: n(1, 20) } : { kind: 'share', over: 20, share: 0.3, ...(rng.chance(0.5) ? { most: 5 } : {}) }, scenarios: [{ name: 'Good', chance: p, results: range(years).map(() => n(20, 60)) }, { name: 'Bad', chance: 1 - p, results: range(years).map(() => n(-5, 30)) }] }); add([...badSteps(e.steps, 'earnout'), ...badly(e.say)]);
      const g = closeGap({ price: n(50, 90), chance: rng.pick([0, 0.25, 1 / 3]) }, { price: n(91, 120), chance: rng.pick([0.5, 0.85, 1]) }, { years, rate: 0.1 }); if (g) add(badly(g.say, 'gap'));
      const signed = n(8, 90), ratio = rng.pick([0.25, 0.6667, 1, 1.25, rng.float(0.1, 3)]), terms = rng.pick([{ kind: 'fixed', ratio }, { kind: 'floating', value: n(5, 80) }, { kind: 'valueCollar', value: n(5, 80), low: signed * 0.9, high: signed * 1.1 }, { kind: 'ratioCollar', ratio, low: signed * 0.85, high: signed * 1.15 }] as ExchangeTerms[]); for (const point of exchangePath({ terms, targetShares: n(5, 200), buyerShares: n(20, 500), signed, walkBelow: signed * 0.8 }, [signed, signed * rng.float(0.5, 1.5)])) add(badly(exchangeSay(point), 'exchange'));
      const s = assetOrStock({ seller: rng.pick(['cCorp', 'sCorp', 'subsidiary']), price: n(20, 300), assetBasis: rng.pick([0, 50, n(1, 200)]), stockBasis: rng.pick([0, n(1, 200)]), recapture: rng.pick([0, 11, n(1, 60)]), discountRate: 0.09 }); add([...badSteps(s.steps, 'sale'), ...badly(s.say), ...[...s.stock.taxes, ...s.asset.taxes].flatMap((t) => badly(t.say, t.label))]);
      const c = closingPrice({ headline: n(50, 500), cash: rng.pick([0, n(1, 30)]), debt: rng.pick([0, n(1, 90)]), peg: rng.chance(0.5) ? n(5, 40) : range(rng.pick([1, 12])).map(() => n(5, 40)), workingCapital: n(5, 40), band: rng.pick([0, 0, 2]), beyondOnly: rng.chance(0.5) }); add([...badSteps(c.steps, 'closing'), ...badly(c.say)]);
      const b = breakUp({ perShare: n(8, 120), shares: n(5, 200), netDebt: rng.pick([0, n(1, 500), -11]), fee: n(1, 80), ...(rng.chance(0.6) ? { rivalWorth: n(3000, 9000, 50) } : {}) }); add([...badSteps(b.steps, 'fee'), ...badly(b.say)]);
      const bids = compareBids([{ name: 'Alder', perShare: n(20, 80), chance: rng.pick([1, 0.9, 0.35]), fallback: n(10, 60), years: 0.5 }, { name: 'Birch', perShare: n(20, 80), chance: 0.8, fallback: 18, reverseFee: n(5, 90) }], n(10, 90), 0.08); add([...bids.bids.flatMap((x) => badly(x.say, 'bid')), ...badly(bids.say)]);
    }
    for (const k of Object.values(EXCHANGE_KINDS)) add([...badly(k.how), ...badly(k.risk)]); for (const k of Object.values(SELLERS)) add(badly(k.what));
    expect([...bad].slice(0, 40)).toEqual([]);
  });
  const says = (f: () => unknown): string => { try { f(); return 'fine'; } catch (e) { return (e as Error).message; } }, flat: ExchangeInput = { terms: { kind: 'fixed', ratio: 1 }, targetShares: 1, buyerShares: 1, signed: 10 };
  it('stops exactly at its limits, and gives the right reason', () => {
    const offer = (terms: ExchangeTerms) => () => exchangeAt({ ...flat, terms }, 10), gap = (price: number, chance: number) => () => closeGap({ price, chance }, { price: 90, chance: 1 }), earnout = (chance: number) => () => valueEarnout({ rate: 0, terms: { kind: 'all', over: 1, pay: 1 }, scenarios: [{ name: 'A', chance, results: [1] }, { name: 'B', chance: 1 - chance, results: [0] }] }), bid = (perShare: number, chance: number, shares = 10) => () => compareBids([{ name: 'Alder', perShare, chance, fallback: 0 }], shares);
    for (const f of [offer({ kind: 'ratioCollar', ratio: 1, low: 10, high: 10 }), gap(80, 0), gap(1, 0.5), earnout(0), earnout(1), bid(50, 0), bid(50, 1), () => assetOrStock(sale('sCorp', { assetBasis: 0, stockBasis: 0, recapture: 0 })), () => assetOrStock(sale('cCorp', { corporateRate: 0, gainsRate: 0, ordinaryRate: 0, buyerRate: 0 })), () => closingPrice({ headline: 100, peg: 1, workingCapital: 1, cash: 0, debt: 0, band: 0 }), () => breakUp({ perShare: 1, shares: 1, fee: 0 })]) expect(says(f)).toBe('fine');
    for (const more of [{ signed: 0 }, { targetShares: 0 }, { buyerShares: 0 }]) expect(says(() => exchangeAt({ ...flat, ...more }, 10))).toBe('Prices and shares have to be above zero.'); expect(says(() => exchangeAt(flat, 0))).toBe('Prices and shares have to be above zero.');
    for (const terms of [{ kind: 'fixed', ratio: 0 }, { kind: 'floating', value: 0 }] as const) expect(says(offer(terms))).toBe('The offer has to be above zero.'); for (const [low, high] of [[0, 9], [12, 9]]) expect(says(offer({ kind: 'valueCollar', value: 5, low, high }))).toBe('A collar needs a lower limit that is above zero and not above the upper one.');
    for (const more of [{ price: 0 }, { assetBasis: -1 }, { stockBasis: -1 }, { recapture: -1 }]) expect(says(() => assetOrStock(sale('cCorp', more)))).toBe('The price has to be above zero, and what was paid before cannot be below it.');
    for (const rate of ['corporateRate', 'gainsRate', 'ordinaryRate', 'buyerRate']) for (const x of [-0.01, 1]) expect(says(() => assetOrStock(sale('cCorp', { [rate]: x })))).toBe('A tax rate has to be between 0% and 100%.');
    for (const more of [{ cash: -1 }, { debt: -1 }, { band: -1 }]) expect(says(() => closingPrice({ headline: 100, peg: 1, workingCapital: 1, ...more }))).toBe('Cash, debt and the band have to be zero or more.');
    for (const more of [{ perShare: 0 }, { shares: 0 }, { fee: -1 }]) expect(says(() => breakUp({ perShare: 50, shares: 10, fee: 15, ...more }))).toBe('A break-up fee needs a price, shares, and an amount that is zero or more.'); expect([0, -1].map((rivalWorth) => says(() => breakUp({ perShare: 50, shares: 10, fee: 15, rivalWorth })))).toEqual(['fine', 'What another buyer thinks the shares are worth has to be zero or more.']);
    const promise = (more: object, upfront = 0) => () => valueEarnout({ upfront, rate: 0, terms: { kind: 'share', over: 1, share: 0.5, ...more }, scenarios: [{ name: 'A', chance: 1, results: [1] }] }); for (const f of [promise({}, -1), promise({ share: -0.1 }), promise({ most: -1 }), promise({ kind: 'all', pay: -1 })]) expect(says(f)).toBe('What the sellers get, on the day and later, has to be zero or more.'); for (const f of [promise({}), promise({ share: 0 }), promise({ most: 0 }), promise({ kind: 'all', pay: 0 })]) expect(says(f)).toBe('fine');
    for (const headline of [0, -1]) expect(says(() => closingPrice({ headline, peg: 1, workingCapital: 1 }))).toBe('The headline price has to be above zero.');
    for (const less of [{ fallback: -1 }, { reverseFee: -1 }, { years: -1 }]) expect(says(() => compareBids([{ name: 'Alder', perShare: 50, chance: 1, fallback: 0, reverseFee: 0, years: 0, ...less }], 10))).toBe('What a share is worth without the deal, the fee and the years have to be zero or more.');
    for (const f of [gap(0, 0.5), gap(80, -0.01), gap(80, 1.01)]) expect(says(f)).toBe('Each side needs a price above zero and a chance between 0% and 100%.'); for (const f of [earnout(-0.01), earnout(1.01)]) expect(says(f)).toBe('The chances have to add up to 100%.'); for (const f of [bid(0, 0.5), bid(50, -0.01), bid(50, 1.01), bid(50, 0.5, 0)]) expect(says(f)).toBe('Every bid needs a price above zero and a chance between 0% and 100%.');
  });
  it('refuses what makes no sense, in plain words', () => {
    for (const s of [
      () => valueEarnout({ upfront: -1, rate: 0.1, terms: { kind: 'all', over: 1, pay: 1 }, scenarios: [{ name: 'A', chance: 1, results: [1] }] }), () => closingPrice({ headline: 0, peg: 1, workingCapital: 1 }), () => breakUp({ perShare: 1, shares: 1, fee: 1, rivalWorth: -1 }), () => compareBids([{ name: 'Alder', perShare: 1, chance: 1, fallback: -1 }], 1),
      () => valueEarnout({ rate: 0.1, terms: { kind: 'all', over: 1, pay: 1 }, scenarios: [] }), () => valueEarnout({ rate: 0.1, terms: { kind: 'all', over: 1, pay: 1 }, scenarios: [{ name: 'A', chance: 1, results: [] }] }), () => valueEarnout({ rate: 0.1, terms: { kind: 'all', over: 1, pay: 1 }, scenarios: [{ name: 'A', chance: 0.4, results: [1] }] }), () => valueEarnout({ rate: 0.1, terms: { kind: 'all', over: 1, pay: 1 }, scenarios: [{ name: 'A', chance: 0.4, results: [1] }, { name: 'B', chance: 0.6, results: [1, 2] }] }),
      () => closeGap({ price: 0, chance: 0.5 }, { price: 1, chance: 0.6 }), () => exchangeAt(flat, 0), () => exchangeAt({ ...flat, terms: { kind: 'valueCollar', value: 5, low: 12, high: 9 } }, 10), () => exchangeAt({ ...flat, terms: { kind: 'floating', value: 0 } }, 10),
      () => assetOrStock(sale('cCorp', { price: 0 })), () => assetOrStock(sale('cCorp', { gainsRate: 1 })), () => closingPrice({ headline: 100, peg: [], workingCapital: 1 }), () => closingPrice({ headline: 100, peg: 1, workingCapital: 1, band: -1 }), () => breakUp({ perShare: 0, shares: 1, fee: 1 }), () => compareBids([], 1),
    ].map(says)) { expect(s).not.toBe('fine'); expect(badly(s)).toEqual([]); }
  });
});
