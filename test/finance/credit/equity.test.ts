/** Selling and buying back shares: the equity questions of this app, sums by hand, and what always has to hold. */
import { describe, expect, it } from 'vitest';
import { roundTo } from '~/core/num';
import { acceleratedBuyback, convertibleBond, followOn, greenshoe, ipo, ipoRange, rightsOffering } from '~/finance/credit/equity';
import { badly } from '../deals/helpers';
import { complaint, many, near, wrong } from './helpers';

describe('an IPO', () => {
  // mkts.equity-01: 40m shares, 10m new ones at $20. Raises 200, 7% is 14, so 186 arrives. 50m shares are worth 1,000 and the new holders have 20%.
  it('raises money for the company', () => { const r = ipo({ existing: 40, primary: 10, price: 20 }); expect([r.raised, r.spread, r.netToCompany, r.preMoney, r.postMoney, r.newHolders].map((x) => roundTo(x, 9))).toEqual([200, 14, 186, 800, 1000, 0.2]); });
  // mkts.equity-02: of 10m sold, 6m are new. The company gets 120 and the owners 80.
  it('tells new shares from old ones', () => { const r = ipo({ existing: 40, primary: 6, secondary: 4, price: 20 }); near(r.toCompany, 120); near(r.toSellers, 80); near(r.sharesAfter, 46); near(r.newHolders, 10 / 46); });
  // mkts.equity-03: a close at $28 leaves 10m * $8 = 80 on the table. 200 / 28 = 7.14m shares would have done, and new holders would own 7.14 / 47.14 = 15%.
  it('sees what the first day left on the table', () => { const r = ipo({ existing: 40, primary: 10, price: 20, close: 28 }); near(r.leftOnTable, 80); near(r.jump, 0.4); near(r.sharesNeeded, 7.142857, 1e-6); expect(roundTo(r.sharesNeeded! / (40 + r.sharesNeeded!), 2)).toBe(0.15); });
  // A share worth $25 sold at $21.25 is 15% off.
  it('measures the discount', () => near(ipo({ existing: 40, primary: 10, price: 21.25, worth: 25 }).discount, 0.15));
  it('runs through a price range', () => expect(ipoRange({ existing: 40, primary: 10 }, 18, 22).map((x) => [x.price, x.result.raised])).toEqual([[18, 180], [20, 200], [22, 220]]));
});

describe('the greenshoe', () => {
  // mkts.equity-04: 10m at $20 and 1.5m owed. At $24 the company raises 230 and the banks make nothing. At $18 it raises 200 and they make 1.5m * $2 = 3.
  it('comes from the company when the stock is up', () => expect(greenshoe({ base: 10, price: 20, later: 24 })).toMatchObject({ owed: 1.5, fromCompany: 1.5, fromMarket: 0, sold: 11.5, raised: 230, banks: 0 }));
  it('comes from the market when it is down', () => expect(greenshoe({ base: 10, price: 20, later: 18 })).toMatchObject({ fromCompany: 0, fromMarket: 1.5, sold: 10, raised: 200, banks: 3 }));
  // Half a million shares beyond the option, at $40: 0.5m * ($20 - $40) = -10.
  it('does not protect what is sold beyond it', () => expect(greenshoe({ base: 10, price: 20, later: 40, beyond: 0.5 })).toMatchObject({ owed: 2, fromCompany: 1.5, fromMarket: 0.5, banks: -10 }));
  it('refuses more than 15%', () => expect(complaint(() => greenshoe({ base: 10, price: 20, later: 24, size: 0.2 }))).toBe('The option covers at most 15% of the deal.'));
});

describe('selling more shares later', () => {
  // mkts.equity-05: 100m at $30 and 10m at $28.50 is 285. (3,000 + 285) / 110 = 29.86, so 14 cents. Earnings of 150 go from $1.50 to $1.36.
  it('agrees with the question about a falling stock', () => {
    const r = followOn({ existing: 100, price: 30, newShares: 10, discount: 0.05, netIncome: 150 });
    near(r.raised, 285); expect(roundTo(r.fair, 2)).toBe(29.86); expect(roundTo(r.cost, 2)).toBe(0.14); near(r.eps!.before, 1.5); expect(roundTo(r.eps!.after, 2)).toBe(1.36); near(r.eps!.needed, 15); near(r.kept, 100 / 110);
  });
  it('takes nothing from old holders at the market price', () => near(followOn({ existing: 80, price: 12, newShares: 25 }).cost, 0, 1e-12));
});

describe('a rights offering', () => {
  // A published example: 1 new share at 8.00 for every 4 at 10.00. (4 * 10 + 8) / 5 = 9.60. The right to one new share is worth 1.60, and 0.40 for each old share.
  it('finds the price after the rights come off', () => { const r = rightsOffering({ existing: 100, price: 10, give: 1, for: 4, at: 8 }); near(r.exRights, 9.6); near(r.perNewShare, 1.6); near(r.perOldShare, 0.4); near(r.newShares, 25); near(r.raised, 200); });
  it('leaves a holder no worse off, unless they do nothing', () => { const { holder } = rightsOffering({ existing: 100, price: 10, give: 1, for: 4, at: 8 }); near(holder.use, 10); near(holder.sell, 10); near(holder.nothing, 9.6); });
  it('is worth the company plus its new cash', () => {
    expect(many('rights', 200, (rng) => { const existing = rng.step(20, 300, 10), price = rng.step(5, 60, 1), give = rng.int(1, 4), per = rng.int(1, 9), at = price * rng.step(0.4, 1, 0.1), r = rightsOffering({ existing, price, give, for: per, at }); return Math.abs(r.exRights * (existing + r.newShares) - (existing * price + r.raised)) < 1e-6 && Math.abs(r.holder.use - price) < 1e-9 && Math.abs(r.perNewShare * give - r.perOldShare * per) < 1e-9 ? [] : [`${existing} ${price} ${give} ${per}`]; })).toEqual([]);
  });
});

describe('a convertible bond', () => {
  // mkts.equity-06: 200 at 2% against 7%, five years, $50 when the stock is at $40.
  const bond = convertibleBond({ amount: 200, coupon: 0.02, years: 5, straight: 0.07, stock: 40, conversionPrice: 50 });
  it('agrees with the question', () => { near(bond.ratio, 20); near(bond.shares, 4); near(bond.premium, 0.25); near(bond.parity, 800); near(bond.saved, 10); });
  // The floor: $20 a year at 7% for five years is 20 * 4.1002 = 82.00, and 1,000 / 1.402552 = 712.99. Together 794.99.
  it('has a floor under it', () => { near(bond.floor, 794.99, 0.01); near(bond.least, 800); near(bond.overParity, 0.25); });
  it('is cheap debt or costly stock in the end', () => {
    expect(bond.atEnd(30)).toMatchObject({ converts: false, holder: 1000, given: 0, savedInAll: 50, better: true });
    expect(bond.atEnd(80)).toMatchObject({ converts: true, holder: 1600, shares: 4, given: 120, savedInAll: 50, better: false });
    // 50 saved over 4m shares is $12.50 a share, so $62.50.
    near(bond.even, 62.5); near(bond.atEnd(62.5).given, 50);
  });
  it('explains both ends', () => expect([30, 50, 80].flatMap((x) => badly(bond.atEnd(x).say))).toEqual([]));
});

describe('an accelerated buyback', () => {
  // 500 at $50: 80% first is 400 / 50 = 8m shares. The average is $52 less $2, so 500 / 50 = 10m in all and 2m at the end.
  it('settles on the average price', () => { const r = acceleratedBuyback({ amount: 500, price: 50, average: 52, discount: 2, existing: 200, netIncome: 380 }); expect([r.first, r.total, r.last, r.sharesAfter]).toEqual([8, 10, 2, 190]); near(r.eps!.before, 1.9); near(r.eps!.after, 2); });
  // At an average of $80 only 6.25m in all, so 1.75m go back.
  it('can turn against the company', () => near(acceleratedBuyback({ amount: 500, price: 50, average: 80, existing: 200 }).last, -1.75));
});

describe('words and nonsense', () => {
  it('reads well for 200 random deals, with sums that come out', () => {
    expect(many('equity words', 200, (rng) => {
      const price = rng.step(8, 60, 0.5), existing = rng.step(20, 400, 5), primary = rng.step(0, 40, 2.5), secondary = rng.step(primary ? 0 : 5, 15, 5), later = rng.step(4, 90, 0.5);
      return wrong([ipo({ existing, primary, secondary, price, close: rng.chance(0.7) ? later : undefined, worth: rng.chance(0.5) ? price * 1.15 : undefined }), greenshoe({ base: primary + secondary, price, later: rng.chance(0.1) ? price : later, beyond: rng.chance(0.3) ? 1 : 0 }), followOn({ existing, price, newShares: 12.5, discount: rng.step(0, 0.1, 0.01), netIncome: rng.chance(0.7) ? rng.step(-50, 300, 10) : undefined }), rightsOffering({ existing, price, give: rng.int(1, 3), for: rng.int(1, 8), at: price * 0.7 }), convertibleBond({ amount: rng.step(50, 500, 25), coupon: rng.step(0, 0.04, 0.0025), years: rng.int(3, 7), straight: 0.07, stock: price, conversionPrice: roundTo(price * 1.3, 2) }), acceleratedBuyback({ amount: rng.step(10, 60, 10), price, average: later, discount: rng.chance(0.5) ? 0.5 : 0, existing: 400, netIncome: 200 })], `${price} ${existing} ${primary} ${secondary} ${later}`);
    })).toEqual([]);
  });
  it('stops with a sentence', () => { complaint(() => ipo({ existing: 0, primary: 1, price: 10 })); complaint(() => ipo({ existing: 10, primary: 0, price: 10 })); complaint(() => ipo({ existing: 10, primary: 1, secondary: 11, price: 10 })); complaint(() => rightsOffering({ existing: 10, price: 10, give: 1, for: 4, at: 12 })); complaint(() => acceleratedBuyback({ amount: 1000, price: 10, average: 10, existing: 50 })); complaint(() => convertibleBond({ amount: 100, coupon: 0.02, years: 5, straight: 0.07, stock: NaN, conversionPrice: 50 })); });
});
