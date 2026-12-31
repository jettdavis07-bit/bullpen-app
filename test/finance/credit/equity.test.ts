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
  it('says who sells, and what the stock did next', () => {
    const say = (x: Partial<Parameters<typeof ipo>[0]>) => String(ipo({ existing: 40, primary: 10, price: 20, ...x }).say);
    expect(say({ close: 28 })).toBe('The company sells 10m shares at $20.00 and keeps $186m after the banks’ part. All its shares are worth $1,000m afterward, and the new holders own 20%. The stock then rose 40%, which left $80m on the table.');
    expect(say({ close: 18 })).toMatch(/ The stock then fell 10%\.$/); expect(say({ close: 20 })).toMatch(/own 20%\.$/); expect(say({ primary: 6, secondary: 4 })).toMatch(/^The company sells 6m of the 10m shares at \$20\.00 and keeps \$111\.6m/);
    expect(say({ primary: 0, secondary: 5 })).toBe('Owners sell 5m shares at $20.00, and the company gets no cash. All its shares are worth $800m afterward, and the new holders own 12.5%.');
    const discount = (worth: number) => String(ipo({ existing: 40, primary: 10, price: 20, worth }).steps.find((s) => s.label === 'Discount')!.say); expect(discount(25)).toMatch(/^New investors want something for the risk/); expect(discount(20)).toMatch(/^The price is what a share is thought to be worth/); expect(discount(16)).toMatch(/^The price is above what a share is thought to be worth/);
  });
  it('runs through a price range', () => expect(ipoRange({ existing: 40, primary: 10 }, 18, 22).map((x) => [x.price, x.result.raised])).toEqual([[18, 180], [20, 200], [22, 220]]));
});

describe('the greenshoe', () => {
  // mkts.equity-04: 10m at $20 and 1.5m owed. At $24 the company raises 230 and the banks make nothing. At $18 it raises 200 and they make 1.5m * $2 = 3.
  it('comes from the company when the stock is up', () => expect(greenshoe({ base: 10, price: 20, later: 24 })).toMatchObject({ owed: 1.5, fromCompany: 1.5, fromMarket: 0, sold: 11.5, raised: 230, banks: 0 }));
  it('comes from the market when it is down', () => expect(greenshoe({ base: 10, price: 20, later: 18 })).toMatchObject({ fromCompany: 0, fromMarket: 1.5, sold: 10, raised: 200, banks: 3 }));
  // Half a million shares beyond the option, at $40: 0.5m * ($20 - $40) = -10.
  it('does not protect what is sold beyond it', () => expect(greenshoe({ base: 10, price: 20, later: 40, beyond: 0.5 })).toMatchObject({ owed: 2, fromCompany: 1.5, fromMarket: 0.5, banks: -10 }));
  const words = (o: Parameters<typeof greenshoe>[0]) => { const g = greenshoe(o); return Object.fromEntries([['say', String(g.say)], ...g.steps.map((s) => [s.label, String(s.say)])]) as Record<string, string>; };
  // Buying at the price they sold at brings nothing on top, but the banks keep their part of what they sold: 7% of 3m * $20 is $4.2m.
  it('leaves the banks their usual part', () => {
    const up = words({ base: 20, price: 20, later: 25 }), same = words({ base: 20, price: 20, later: 20 }), down = words({ base: 20, price: 20, later: 18 });
    expect(up['The banks make']).toBe('They buy the extra shares back at the price they sold them for, so nothing comes on top of their usual part of the sale.'); expect(same['The banks make']).toBe(up['The banks make']); expect(down['The banks make']).toBe('They sold high and bought back lower. This is apart from their usual part of the sale.');
    expect(same['Taken from the company']).toBe('The stock is at $20.00 as well, so the option is worth nothing and is left to run out.'); expect(same['Bought in the market']).toBe('They buy what they owe in the market.'); expect(down.say).toBe('At $18.00 the banks buy the 3m shares they owe in the market. The company raises $400m, and the banks make $6m on top of their usual part.');
  });
  it('is not there when nobody asked for it', () => {
    const none = words({ base: 20, price: 20, later: 25, size: 0 }), bare = words({ base: 20, price: 20, later: 25, size: 0, beyond: 1 }); expect(none).toEqual({ say: 'The banks sold no extra shares, so the company raises $400m wherever the stock goes.', 'Sold by the banks': 'They sell what the company set out to sell, and owe nobody a share.', 'The company raises': 'It raises what it set out to raise, and no extra shares come on top.' });
    // 1m shares sold at $20 and bought at $25, with nothing to protect them.
    expect(bare['Bought in the market']).toBe('There is no option, so all of it has to be bought at the higher price.'); expect(bare).not.toHaveProperty('Taken from the company'); expect(bare.say).toBe('At $25.00 the banks buy the 1m shares they owe in the market. The company raises $400m, and the banks lose $5m.');
  });
  it('refuses more than 15%', () => expect(complaint(() => greenshoe({ base: 10, price: 20, later: 24, size: 0.2 }))).toBe('The option covers at most 15% of the deal.'));
});

describe('selling more shares later', () => {
  // mkts.equity-05: 100m at $30 and 10m at $28.50 is 285. (3,000 + 285) / 110 = 29.86, so 14 cents. Earnings of 150 go from $1.50 to $1.36.
  it('agrees with the question about a falling stock', () => {
    const r = followOn({ existing: 100, price: 30, newShares: 10, discount: 0.05, netIncome: 150 });
    near(r.raised, 285); expect(roundTo(r.fair, 2)).toBe(29.86); expect(roundTo(r.cost, 2)).toBe(0.14); near(r.eps!.before, 1.5); expect(roundTo(r.eps!.after, 2)).toBe(1.36); near(r.eps!.change!, 100 / 110 - 1); near(r.eps!.needed, 15); near(r.kept, 100 / 110);
  });
  it('takes nothing from old holders at the market price', () => near(followOn({ existing: 80, price: 12, newShares: 25 }).cost, 0, 1e-12));
  // A loss of 50 is $0.50 a share for 100m and $0.45 for 110m. That is no fall in earnings, and new money cannot be asked to earn a loss.
  it('spreads a loss over more shares as well', () => {
    const f = followOn({ existing: 100, price: 50, newShares: 10, discount: 0.04, netIncome: -50 }), g = followOn({ existing: 100, price: 50, newShares: 10, netIncome: 0 }), of = (x: typeof f) => String(x.steps.find((s) => s.label === 'Earnings per share')!.say);
    near(f.eps!.after, -50 / 110); expect([f.eps!.change, f.eps!.needed, g.eps!.change, g.eps!.needed]).toEqual([null, 0, null, 0]); expect(of(f)).toBe('The same loss is spread over more shares, so it is smaller for each of them than the $0.50 before. The company does not lose less.'); expect(of(g)).toBe('There is no profit to spread over the shares, old or new.'); near(followOn({ existing: 100, price: 50, newShares: 10, netIncome: 100 }).eps!.change, -1 / 11);
  });
  it('says where the stock goes, and who pays for a discount', () => {
    const at = (price: number, discount: number) => { const f = followOn({ existing: 100, price, newShares: 10, discount }); return [/new, the (.*?), and/.exec(String(f.say))![1], String(f.steps[2].say).split(' ').slice(0, 5).join(' ')]; };
    expect(at(50, 0)).toEqual(['stock stays at $50.00', 'Selling at the market price']); expect(at(50, 0.04)).toEqual(['stock goes from $50.00 to $49.82', 'The discount is a small']); expect(at(50, 0.2)).toEqual(['stock goes from $50.00 to $49.09', 'The discount is a gift']); expect(at(2, 0.01)).toEqual(['stock stays close to $2.00', 'The discount is a small']);
  });
});

describe('a rights offering', () => {
  // A published example: 1 new share at 8.00 for every 4 at 10.00. (4 * 10 + 8) / 5 = 9.60. The right to one new share is worth 1.60, and 0.40 for each old share.
  it('finds the price after the rights come off', () => { const r = rightsOffering({ existing: 100, price: 10, give: 1, for: 4, at: 8 }); near(r.exRights, 9.6); near(r.perNewShare, 1.6); near(r.perOldShare, 0.4); near(r.newShares, 25); near(r.raised, 200); });
  it('leaves a holder no worse off, unless they do nothing', () => { const { holder } = rightsOffering({ existing: 100, price: 10, give: 1, for: 4, at: 8 }); near(holder.use, 10); near(holder.sell, 10); near(holder.nothing, 9.6); });
  it('is worth nothing at the market price', () => { const r = rightsOffering({ existing: 70, price: 50, give: 2, for: 7, at: 50 }); expect([r.exRights, r.perOldShare, r.perNewShare]).toEqual([50, 0, 0]); expect(r.say).toBe('The new shares cost what the old ones do, so the stock should stay at $50.00 and the rights are worth nothing.'); expect(r.steps.at(-1)!.say).toMatch(/nobody loses anything\.$/); });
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
  const other = (x: Partial<Parameters<typeof convertibleBond>[0]>) => convertibleBond({ amount: 200, coupon: 0.02, years: 5, straight: 0.07, stock: 40, conversionPrice: 50, ...x }), premium = (x: Parameters<typeof other>[0]) => String(other(x).steps[1].say);
  // A bond that trades at $1,100 is matched by the shares at $55, up 37.5%. The 25% is the way to the conversion price, where they are worth the $1,000 that was lent.
  it('means the way to the conversion price by its premium', () => { near(other({ trades: 1100 }).premium, 0.25); near(other({ trades: 1100 }).overParity, 0.375); expect(premium({ trades: 1100 })).toBe('How far the stock has to rise to reach the conversion price. From there on the shares are worth more than the money that was lent.'); expect(premium({ stock: 60 })).toMatch(/^The stock is above the conversion price already/); expect(premium({ stock: 50 })).toMatch(/^The stock is at the conversion price/); });
  // At 9.5% against 7% it costs 5 a year and 25 in all, and at $80 the 120 on top. No stock price makes up for that.
  it('is no bargain with a coupon as high as a normal bond has', () => {
    const dear = other({ coupon: 0.095 }), flat = other({ coupon: 0.07 }); near(dear.saved, -5); expect(dear.even).toBeNull(); expect([30, 80].map((x) => dear.atEnd(x).better)).toEqual([false, false]); expect(dear.steps.map((s) => s.label)).toContain('More interest a year'); expect(dear.say).toMatch(/That costs it \$5m a year, so it should not sell this bond\.$/);
    expect(dear.atEnd(30).say).toMatch(/The company paid \$25m more interest than on a normal bond, and got nothing for it\.$/); expect(dear.atEnd(80).say).toMatch(/costs the old shareholders \$120m, and interest cost \$25m more on top\.$/);
    near(flat.even, 50); expect(flat.say).toMatch(/so it gives them away for nothing\.$/); expect(flat.atEnd(30).say).toMatch(/what it would have paid on a normal bond\.$/); expect(flat.atEnd(80).say).toMatch(/and the interest saved nothing\.$/); expect(wrong([dear, flat, other({ stock: 60 }), other({ stock: 50 })])).toEqual([]);
  });
  it('explains both ends', () => expect([30, 50, 80].flatMap((x) => badly(bond.atEnd(x).say))).toEqual([]));
});

describe('an accelerated buyback', () => {
  // 500 at $50: 80% first is 400 / 50 = 8m shares. The average is $52 less $2, so 500 / 50 = 10m in all and 2m at the end.
  it('settles on the average price', () => { const r = acceleratedBuyback({ amount: 500, price: 50, average: 52, discount: 2, existing: 200, netIncome: 380 }); expect([r.first, r.total, r.last, r.sharesAfter]).toEqual([8, 10, 2, 190]); near(r.eps!.before, 1.9); near(r.eps!.after, 2); });
  // At an average of $80 only 6.25m in all, so 1.75m go back.
  it('can turn against the company', () => near(acceleratedBuyback({ amount: 500, price: 50, average: 80, existing: 200 }).last, -1.75));
  it('says when the shares come', () => {
    const say = (average: number, upfront = 0.8) => String(acceleratedBuyback({ amount: 500, price: 50, average, upfront, existing: 200 }).say).replace(/^.*? each\. /, '');
    expect(say(50)).toBe('80% of them come on the first day, so the share count falls at once. Had the average price been higher, it would have got fewer.'); expect(say(80)).toBe('It had 8m on the first day, so it gives 1.75m back or pays for them.'); expect(say(62.5)).toMatch(/^All of them come on the first day/); expect(say(50, 0)).toMatch(/^All of them come at the end\./);
    const eps = (netIncome: number) => String(acceleratedBuyback({ amount: 500, price: 50, average: 50, existing: 200, netIncome }).steps.at(-1)!.say); expect(eps(380)).toMatch(/^The same profit/); expect(eps(-100)).toBe('The same loss is spread over fewer shares, so it is bigger for each of them than the $0.50 before. This leaves out what the $500m would have earned.'); expect(eps(0)).toMatch(/^There is no profit/);
  });
});

describe('words and nonsense', () => {
  it('reads well for 200 random deals, with sums that come out', () => {
    expect(many('equity words', 200, (rng) => {
      const price = rng.step(8, 60, 0.5), existing = rng.step(20, 400, 5), primary = rng.step(0, 40, 2.5), secondary = rng.step(primary ? 0 : 5, 15, 5), later = rng.step(4, 90, 0.5);
      return wrong([ipo({ existing, primary, secondary, price, close: rng.chance(0.7) ? later : undefined, worth: rng.chance(0.5) ? price * 1.15 : undefined }), greenshoe({ base: primary + secondary, price, later: rng.chance(0.1) ? price : later, size: rng.pick([0, 0.1, 0.15]), beyond: rng.chance(0.3) ? 1 : 0 }), followOn({ existing, price, newShares: 12.5, discount: rng.step(0, 0.1, 0.01), netIncome: rng.chance(0.7) ? rng.step(-50, 300, 10) : undefined }), rightsOffering({ existing, price, give: rng.int(1, 3), for: rng.int(1, 8), at: price * rng.pick([0.7, 1]) }), convertibleBond({ amount: rng.step(50, 500, 25), coupon: rng.step(0, 0.09, 0.0025), years: rng.int(1, 7), straight: 0.07, stock: price, conversionPrice: roundTo(price * rng.pick([0.9, 1, 1.3]), 2) }), acceleratedBuyback({ amount: rng.step(10, 60, 10), price, average: later, discount: rng.chance(0.5) ? 0.5 : 0, existing: 400, netIncome: 200 })], `${price} ${existing} ${primary} ${secondary} ${later}`);
    })).toEqual([]);
  });
  it('stops with a sentence', () => { complaint(() => ipo({ existing: 0, primary: 1, price: 10 })); complaint(() => ipo({ existing: 10, primary: 0, price: 10 })); complaint(() => ipo({ existing: 10, primary: 1, secondary: 11, price: 10 })); complaint(() => rightsOffering({ existing: 10, price: 10, give: 1, for: 4, at: 12 })); complaint(() => acceleratedBuyback({ amount: 1000, price: 10, average: 10, existing: 50 })); complaint(() => convertibleBond({ amount: 100, coupon: 0.02, years: 5, straight: 0.07, stock: NaN, conversionPrice: 50 })); });
});
