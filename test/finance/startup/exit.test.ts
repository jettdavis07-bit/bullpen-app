import { describe, expect, it } from 'vitest';
import { applyAll, type CapEvent, type Preference } from '~/finance/startup/captable';
import { breakPoints, compareOffers, exitCurve, holdingsOf, partInSale, sellCompany, type Holding, type Offer } from '~/finance/startup/exit';
import { complaint, many, near, wrong } from '../credit/helpers';

/** The investor of our questions: $10m for 25%. */
const fund = (more: Partial<Holding> = {}): Holding[] => [{ holder: 'Founders', name: 'Common', kind: 'common', shares: 30 }, { holder: 'Fund', name: 'Series A', kind: 'preferred', shares: 10, money: 10, multiple: 1, ...more }];
const gets = (hs: Holding[], value: number, who = 'Fund'): number => sellCompany({ value, holdings: hs }).holders.find((h) => h.holder === who)!.amount;
const row2 = (hs: Holding[], values: number[], who: string): number[] => values.map((v) => Math.round(gets(hs, v, who) * 1e6) / 1e6);
const row = (hs: Holding[], values: number[]): number[] => values.map((v) => Math.round(gets(hs, v) * 1e6) / 1e6);

describe('one investor, as our questions ask it', () => {
  it('pays a plain 1x', () => {
    // 25% of 8 is 2 and of 30 is 7.5, both less than the 10 put in. 25% of 40 is 10. 25% of 60 is 15. At $8m there is less than 10.
    expect(row(fund(), [8, 30, 40, 60])).toEqual([8, 10, 10, 15]); near(gets(fund(), 30, 'Founders'), 20); near(gets(fund(), 60, 'Founders'), 45); near(gets(fund(), 8, 'Founders'), 0);
    const x = sellCompany({ value: 30, holdings: fund() }).payouts[1]!; expect(x.choice).toBe('preference'); near(x.otherwise!, 7.5);
  });
  it('pays twice when the preference participates', () => {
    // 10 + 25% * (V - 10): 12.5, 15, 22.5, 32.5.
    expect(row(fund({ participating: true }), [20, 30, 60, 100])).toEqual([12.5, 15, 22.5, 32.5]);
  });
  it('stops at a cap, and converts above it', () => {
    // At most 2 * 10 = 20 in all. 25% of the sale beats 20 above 80. At 100 it takes 25.
    const hs = fund({ participating: true, cap: 2 }); expect(row(hs, [20, 30, 60, 80, 100])).toEqual([12.5, 15, 20, 20, 25]);
    // 10 + 25% * (V - 10) = 20 at V = 50.
    expect(breakPoints(hs).map((b) => [b.what, Math.round(b.at * 1e6) / 1e6])).toEqual([['paid', 10], ['capped', 50], ['converts', 80]]);
  });
  it('pays 2x without sharing', () => { expect(row(fund({ multiple: 2 }), [15, 30, 80, 100])).toEqual([15, 20, 20, 25]); });
  it('takes debt and costs off first', () => {
    // 50 - 8 - 2 = 40, which is where the fund does not care: 10 and 30.
    const r = sellCompany({ value: 50, debt: 8, costs: 2, holdings: fund() }); near(r.toOwners, 40); near(r.holders[0]!.amount, 30); expect(sellCompany({ value: 5, debt: 8, holdings: fund() }).toOwners).toBe(0);
  });
  it('compares two offers', () => {
    // $10m at $40m before: 20%. 2x and sharing: others get 80% * (V - 20). $10m at $30m before: 25%, others get V - 10 up to 40 and 75% above.
    const a = { name: 'The first', amount: 10, pre: 40, preference: { multiple: 2, participating: true } }, b = { name: 'The second', amount: 10, pre: 30, preference: { multiple: 1 } }, r = compareOffers(a, b, [50, 100, 300, 500]);
    expect(r.rows.map((x) => [x.a, x.b].map((y) => Math.round(y * 1e6) / 1e6))).toEqual([[24, 37.5], [64, 75], [224, 225], [384, 375]]);
    // 0.8V - 16 = 0.75V at V = 320.
    expect(r.cross).toHaveLength(1); near(r.cross[0]!, 320, 5e-7); expect(r.rows.map((x) => x.better)).toEqual(['The second', 'The second', 'The second', 'The first']);
    // Without the sharing the first is better above V - 20 = 0.75V, so 80.
    const c = compareOffers({ ...a, preference: { multiple: 2 } }, b, []); near(c.cross[0]!, 80, 5e-7); expect(wrong([r, c])).toEqual([]);
  });
});

describe('two offers, at every price', () => {
  const offer = (name: string, amount: number, pre: number, preference: Preference) => ({ name, amount, pre, preference }), at = (a: Offer, b: Offer) => { const r = compareOffers(a, b, [5, 20, 60]); expect(wrong(r)).toEqual([]); return [r.cross.map((x) => Math.round(x * 1e6) / 1e6), r.say]; };
  // $5m at $15m and sharing: others get 75% * (V - 5). $6m at $18m without: V - 6 up to $24m and 75% above. 0.75V - 3.75 = V - 6 at $9m, far below what either is worth.
  it('finds a crossing at a low price', () => expect(at(offer('Cedar', 5, 15, { multiple: 1, participating: true }), offer('Dogwood', 6, 18, { multiple: 1 }))).toEqual([[9], 'Up to $5m neither leaves anything for the others. Cedar leaves more from there up to a sale at $9m. Dogwood leaves more above that.']));
  // Both sell 20%. $4m that shares up to 2x: 0.8 * (V - 4) up to $24m, V - 8 up to $40m, then 80%. $5m at 1.5x: V - 7.5 up to $37.5m, then 80%. 0.8V - 3.2 = V - 7.5 at $21.5m, and from $40m on both leave 80%.
  it('says when both leave the same', () => {
    expect(at(offer('Alder', 4, 16, { multiple: 1, participating: true, cap: 2 }), offer('Birch', 5, 20, { multiple: 1.5 }))).toEqual([[21.5], 'Up to $4m neither leaves anything for the others. Alder leaves more from there up to a sale at $21.5m. Birch leaves more above that, up to $40m. Both leave the same above that.']);
    // 1x and 2x on the same $10m at $30m: the second one converts at $80m, and then both are 25%.
    expect(at(offer('Alder', 10, 30, { multiple: 1 }), offer('Birch', 10, 30, { multiple: 2 }))).toEqual([[], 'Up to $10m neither leaves anything for the others. Alder leaves more from there up to a sale at $80m. Both leave the same above that.']);
    // The same $10m at $30m, sharing up to 2x or 3x. Others get 75% * (V - 10) from both up to $50m, where 10 + 25% * 40 = 20. The first one converts at $80m and the second at 30 / 25% = $120m, and from there on both leave 75%.
    expect(at(offer('Alder', 10, 30, { multiple: 1, participating: true, cap: 2 }), offer('Birch', 10, 30, { multiple: 1, participating: true, cap: 3 }))).toEqual([[], 'Up to $50m both leave the others the same. Alder leaves more from there up to a sale at $120m. Both leave the same above that.']);
    expect(at(offer('Alder', 10, 30, { multiple: 1 }), offer('Birch', 10, 30, { multiple: 1 }))).toEqual([[], 'Both leave the others the same at every price.']); expect(at(offer('Alder', 10, 40, { multiple: 1 }), offer('Birch', 10, 30, { multiple: 1, participating: true }))).toEqual([[], 'Alder leaves the others at least as much at every price.']);
  });
  it('crosses where the better one changes, on 200 random pairs', () => {
    expect(many('offers', 200, (rng) => {
      const make = (name: string): Offer => { const participating = rng.chance(0.5); return offer(name, rng.step(2, 12, 0.5), rng.step(8, 40, 0.5), { multiple: rng.pick([1, 1, 1.5, 2]), participating, cap: participating && rng.chance(0.5) ? 3 : undefined }); }, a = make('Alder'), b = make('Birch'), r = compareOffers(a, b, [3, 25, 90]);
      // What the others get, straight from the terms: the sale less the better of the preference, with or without a share of the rest, and the part as common stock.
      const others = ({ amount, pre, preference: { multiple, participating, cap } }: Offer, v: number): number => { const part = amount / (pre + amount), first = Math.min(v, amount * multiple), both = first + (participating ? part * (v - first) : 0); return v - Math.max(part * v, cap === undefined ? both : Math.min(both, Math.max(first, cap * amount))); };
      const side = (v: number): number => { const g = others(a, v) - others(b, v); return Math.abs(g) < 1e-7 ? 0 : Math.sign(g); }, flips: number[] = []; let last = 0; for (let v = 0.05; v < 400; v += 0.05) { const w = side(v); if (w && last && w !== last) flips.push(v); if (w) last = w; }
      const found = r.cross.filter((c) => c < 399); return found.length !== flips.length || flips.some((x, i) => found[i]! > x || Math.abs(others(a, found[i]!) - others(b, found[i]!)) > 1e-6) || r.rows.some((x) => Math.abs(x.a - others(a, x.value)) > 1e-7) ? [`${JSON.stringify([a, b])}: ${r.cross.join(', ')} against ${flips.join(', ')}`] : wrong(r);
    })).toEqual([]);
  });
});

describe('several investors', () => {
  const two = (rankB: number): Holding[] => [{ holder: 'Founders', name: 'Common', kind: 'common', shares: 6 }, { holder: 'A', name: 'Series A', kind: 'preferred', shares: 2, money: 10, multiple: 1, rank: 0 }, { holder: 'B', name: 'Series B', kind: 'preferred', shares: 2, money: 30, multiple: 1, rank: rankB }];
  it('shares a low price in proportion, or by rank', () => {
    // 40 is owed and 25 is there. In proportion: 25 * 10 / 40 = 6.25 and 18.75. If B is first: 25 and nothing.
    near(gets(two(0), 25, 'A'), 6.25); near(gets(two(0), 25, 'B'), 18.75); near(gets(two(-1), 25, 'A'), 0); near(gets(two(-1), 25, 'B'), 25); near(gets(two(0), 25, 'Founders'), 0);
  });
  it('lets one convert while the other does not', () => {
    // At 70: B wants 30 back, because 20% of 70 is 14. The other 40 go to 8m shares at $5: A gets 10 either way. At 90: 60 / 8 = $7.50, so A converts to 15 and founders get 45.
    near(gets(two(0), 70, 'A'), 10); near(gets(two(0), 90, 'A'), 15); near(gets(two(0), 90, 'Founders'), 45); near(gets(two(0), 90, 'B'), 30);
    // B converts when a share is worth 30 / 2 = $15: 10m shares * 15 = 150.
    near(gets(two(0), 150, 'B'), 30); near(gets(two(0), 200, 'B'), 40);
    expect(breakPoints(two(0)).map((b) => [b.holder, Math.round(b.at * 1e6) / 1e6])).toEqual([['', 40], ['A', 70], ['B', 150]]);
  });
  it('lets options be used only when they are worth something', () => {
    // 8m common, 1m options at $2. At $16m a share gets 16 / 8 = $2.00, so nobody uses them. At $25m: (25 + 2) / 9 = $3.00, so the options are worth 1m * $1 = $1m and common 24.
    const hs: Holding[] = [{ holder: 'Founders', name: 'Common', kind: 'common', shares: 8 }, { holder: 'Staff', name: 'Options', kind: 'options', shares: 1, strike: 2 }];
    near(gets(hs, 12, 'Staff'), 0); near(gets(hs, 25, 'Staff'), 1); near(gets(hs, 25, 'Founders'), 24); near(breakPoints(hs)[0]!.at, 16); near(sellCompany({ value: 25, holdings: hs }).perShare, 3);
  });
});

describe('from a cap table', () => {
  const rounds: CapEvent[] = [{ type: 'found', holders: [{ name: 'Founders', shares: 7 }], pool: 1 }, { type: 'grant', to: 'Staff', shares: 0.5, strike: 0 }, { type: 'round', name: 'Series A', amount: 5, pre: 20, lead: 'A' }, { type: 'round', name: 'Series B', amount: 20, pre: 60, lead: 'B', preference: { multiple: 1, senior: true } }];
  it('ranks a senior round first and drops the unused pool', () => {
    const t = applyAll(rounds).table, hs = holdingsOf(t);
    // Before B: 8m + 2m = 10m shares. B pays $6 for 3.3333m. Alive in a sale: 13.3333 - 0.5 = 12.8333m, so the founders' 7m are 54.5% and not 52.5%.
    expect(hs.map((h) => [h.holder, h.rank])).toEqual([['Founders', undefined], ['Staff', undefined], ['A', 0], ['B', -1]]); near(partInSale(t, 'Founders'), 7 / (40 / 3 - 0.5));
    // $22m: B takes 20 first, A the other 2.
    near(gets(hs, 22, 'B'), 20); near(gets(hs, 22, 'A'), 2);
    // $100m: a share gets 100 / 12.8333 = $7.79, above $6, so everybody converts: founders $54.5m.
    near(gets(hs, 100, 'Founders'), 700 / (40 / 3 - 0.5));
  });
  it('leaves out what was not earned if you ask', () => {
    const t = applyAll([{ type: 'found', holders: [{ name: 'Ana', shares: 4, vesting: {} }, { name: 'Ben', shares: 4 }] }]).table;
    near(gets(holdingsOf(t, { month: 24, onlyVested: true }), 9, 'Ana'), 3); near(gets(holdingsOf(t, { month: 24 }), 9, 'Ana'), 4.5);
  });
  const guide = applyAll([{ type: 'found', holders: [{ name: 'Founders', shares: 9.25 }], pool: 0.75 }, { type: 'grant', to: 'Staff', shares: 0.3, strike: 0 }, { type: 'safe', from: 'A', amount: 0.2, cap: 4 }, { type: 'safe', from: 'B', amount: 0.8, cap: 8 }]).table;
  it('agrees with the published example of a sale before a round', () => {
    // 9.55m / (1 - 5% - 10%) = 11,235,294 shares. At $10m a share gets $0.8901: A $500,000 and B $1.0m, and the unused pool is left out.
    const r = sellCompany({ value: 10, holdings: holdingsOf(guide) }); near(r.perShare, 0.89005, 5e-5); near(gets(holdingsOf(guide), 10, 'A'), 0.5, 5e-7); near(gets(holdingsOf(guide), 10, 'B'), 1, 5e-7);
    // At $3m neither cap is reached. Both take their money and the others share $2m.
    near(gets(holdingsOf(guide), 3, 'A'), 0.2); near(gets(holdingsOf(guide), 3, 'B'), 0.8); near(gets(holdingsOf(guide), 3, 'Founders') + gets(holdingsOf(guide), 3, 'Staff'), 2);
  });
  it('lets the SAFE with the lower cap convert alone', () => {
    // At $6m: A has 5% of what is left after B takes $0.8m: 5% * 5.2 = $0.26m, more than $0.2m. B would get 10% of 6 = $0.6m, less than $0.8m.
    near(gets(holdingsOf(guide), 6, 'A'), 0.26); near(gets(holdingsOf(guide), 6, 'B'), 0.8);
    // A changes its mind where 5% of (V - 0.8) is 0.2, at $4.8m, and B where 10% of V is 0.8, at $8m.
    expect(breakPoints(holdingsOf(guide)).map((b) => [b.holder, Math.round(b.at * 1e6) / 1e6])).toEqual([['', 1], ['A', 4.8], ['B', 8]]);
  });
  it('gives $500,000 at a $5m cap about 10% of a $20m sale', () => {
    near(gets(holdingsOf(applyAll([{ type: 'found', holders: [{ name: 'Founders', shares: 9 }] }, { type: 'safe', from: 'Angel', amount: 0.5, cap: 5 }]).table), 20, 'Angel'), 2);
  });
  it('gives the older SAFE a price that leaves itself out', () => {
    // $0.5m at $5m before the money: $5m / 9m shares = $0.5556, so 0.9m shares. 0.9 / 9.9 of $20m is $1.818m.
    near(gets(holdingsOf(applyAll([{ type: 'found', holders: [{ name: 'Founders', shares: 9 }] }, { type: 'safe', from: 'Angel', amount: 0.5, cap: 5, capOn: 'pre' }]).table), 20, 'Angel'), 20 / 11);
  });
  it('pays a note with its interest before a SAFE', () => {
    // $1m at 8% for a year and a half is $1.12m. With $1.5m the note is paid in full and the SAFE gets the other $0.38m.
    const t = applyAll([{ type: 'found', holders: [{ name: 'Founders', shares: 9 }] }, { type: 'note', from: 'Lender', amount: 1, rate: 0.08 }, { type: 'safe', from: 'Angel', amount: 0.5, cap: 5 }]).table;
    near(gets(holdingsOf(t, { month: 18 }), 1.5, 'Lender'), 1.12); near(gets(holdingsOf(t, { month: 18 }), 1.5, 'Angel'), 0.38);
  });
});

describe('a SAFE with a discount', () => {
  const founded: CapEvent = { type: 'found', holders: [{ name: 'Founders', shares: 9 }] }, sold = (events: CapEvent[]) => holdingsOf(applyAll([founded, ...events]).table);
  it('buys shares below the price of the sale', () => {
    // $0.5m at 20% off buys shares worth 0.5 / 0.8 = $0.625m. Founders get the other 9.375 of 10, or $1.041667 a share.
    // Check: at 80% of that, $0.83333, $0.5m buys 0.6m shares, and 0.6m * $1.041667 = $0.625m.
    const hs = sold([{ type: 'safe', from: 'Angel', amount: 0.5, discount: 0.2 }]), r = sellCompany({ value: 10, holdings: hs }), angel = r.payouts[1]!;
    near(angel.amount, 0.625); near(r.perShare, 9.375 / 9); expect(angel.choice).toBe('discount'); near(angel.otherwise!, 0.5); near(0.5 / (0.8 * r.perShare), 0.6);
  });
  it('comes before founders when there is little', () => {
    // At $0.4m it gets all of it. At $0.55m it has its $0.5m, and its shares take the other $0.05m. Founders get something from $0.625m on.
    const hs = sold([{ type: 'safe', from: 'Angel', amount: 0.5, discount: 0.2 }]); expect(row2(hs, [0.4, 0.55, 0.625, 1.625], 'Angel')).toEqual([0.4, 0.55, 0.625, 0.625]); expect(row2(hs, [0.55, 1.625], 'Founders')).toEqual([0, 1]);
    // Next to $2m of preferred stock that ranks the same, with $2.2m: 2.2 / 2.4 of what each is owed. With $2.45m the SAFE has 0.4 + 0.05.
    const two: Holding[] = [{ holder: 'Founders', name: 'Common', kind: 'common', shares: 8 }, { holder: 'Fund', name: 'Series A', kind: 'preferred', shares: 2, money: 2, multiple: 1, rank: 0 }, { holder: 'Angel', name: 'SAFE', kind: 'safe', shares: 0, money: 0.4, multiple: 1, rank: 0, discount: 0.2 }];
    near(gets(two, 2.2, 'Fund'), 2.2 / 1.2); near(gets(two, 2.2, 'Angel'), 0.88 / 2.4); near(gets(two, 2.45, 'Fund'), 2); near(gets(two, 2.45, 'Angel'), 0.45);
    // At $12.5m the SAFE takes 0.5, and 12 / 10 = $1.20 a share, so the fund converts for 2.4.
    near(gets(two, 12.5, 'Angel'), 0.5); near(gets(two, 12.5, 'Fund'), 2.4); near(gets(two, 12.5, 'Founders'), 9.6);
  });
  it('takes the better of its cap and its discount', () => {
    // 10% at the $5m cap against $0.625m. At $4m the cap gives 0.4, at $6.25m both give 0.625, at $8m the cap gives 0.8.
    const hs = sold([{ type: 'safe', from: 'Angel', amount: 0.5, cap: 5, discount: 0.2 }]); expect(row2(hs, [4, 6.25, 8], 'Angel')).toEqual([0.625, 0.625, 0.8]);
    expect(breakPoints(hs).map((b) => [b.what, Math.round(b.at * 1e6) / 1e6])).toEqual([['paid', 0.5], ['discount', 0.625], ['converts', 6.25]]); near(sellCompany({ value: 4, holdings: hs }).payouts[1]!.otherwise!, 0.4);
  });
  it('counts in the cap of another one', () => {
    // $0.5m at a $5m post-money cap is 10% of all shares, those bought with a discount included: $1m of $10m. The other gets 0.4 / 0.8 = $0.5m, and founders $8.5m.
    const hs = sold([{ type: 'safe', from: 'Capped', amount: 0.5, cap: 5 }, { type: 'safe', from: 'Cheap', amount: 0.4, discount: 0.2 }]); expect(['Capped', 'Cheap', 'Founders'].map((who) => Math.round(gets(hs, 10, who) * 1e6) / 1e6)).toEqual([1, 0.5, 8.5]);
  });
  it('lets an open one take over later terms', () => {
    // 0.3 / 6 = 5% and 0.6 / 6 = 10% of $12m.
    const hs = sold([{ type: 'safe', from: 'Open', amount: 0.3, mfn: true }, { type: 'safe', from: 'Late', amount: 0.6, cap: 6 }]); near(gets(hs, 12, 'Open'), 0.6); near(gets(hs, 12, 'Late'), 1.2);
  });
});

describe('a post-money SAFE next to preferred stock', () => {
  // Founders 8m shares, a fund 2m for $5m, a SAFE of $0.5m at $10m. While the fund takes its $5m, its shares are not counted: the SAFE is 5% of what is left.
  const three: Holding[] = [{ holder: 'Founders', name: 'Common', kind: 'common', shares: 8 }, { holder: 'Fund', name: 'Series A', kind: 'preferred', shares: 2, money: 5, multiple: 1, rank: 0 }, { holder: 'Angel', name: 'SAFE', kind: 'safe', shares: 0, money: 0.5, multiple: 1, rank: 0, valuationCap: 10, capOn: 'post' }];
  it('does not count shares that take their preference', () => {
    // $20m: 5% * 15 = 0.75, and founders 14.25. $30m: the fund converts, the SAFE has 5% of all of it, and the other 28.5 go to 10m shares at $2.85.
    expect(row2(three, [15, 20, 24, 30], 'Angel')).toEqual([0.5, 0.75, 0.95, 1.5]); expect(row2(three, [20, 30], 'Founders')).toEqual([14.25, 22.8]); expect(row2(three, [20, 30], 'Fund')).toEqual([5, 5.7]);
    const angel = sellCompany({ value: 20, holdings: three }).payouts[2]!; expect(angel.why).toBe('Turning into 421,053 common shares at its cap pays $750,000. Taking its money back would pay $500,000. The cap leaves out preferred shares whose holders take their preference.'); expect(sellCompany({ value: 30, holdings: three }).payouts[2]!.why).not.toContain('leaves out');
  });
  it('lets the fund see what its converting would do', () => {
    // At $26.2m a share gets 95% * 21.2 / 8 = $2.5175, more than the $2.50 the fund needs. But once it converts, the SAFE counts its shares too: 95% * 26.2 / 10 = $2.489, so $4.978m and not $5m. It pays from 5 / (95% * 20%) = $26.316m on.
    const r = sellCompany({ value: 26.2, holdings: three }); near(r.perShare, 2.5175); expect(r.payouts[1]!.choice).toBe('preference'); near(r.payouts[1]!.otherwise!, 4.978); near(r.payouts[2]!.amount, 1.06); near(gets(three, 26.4, 'Fund'), 0.19 * 26.4);
    expect(breakPoints(three).map((b) => [b.holder, b.what, Math.round(b.at * 1e6) / 1e6])).toEqual([['', 'paid', 5.5], ['Angel', 'converts', 15], ['Fund', 'converts', 26.315789]]);
  });
  // The older kind counts them either way: 0.5 / 10 of 10m shares is 0.5m, so 0.5 of 8.5m shares while the fund takes its money.
  it('counts them for a pre-money cap', () => near(gets([three[0]!, three[1]!, { ...three[2]!, capOn: 'pre' }], 20, 'Angel'), (15 * 0.5) / 8.5));

  /**
   * Another road to the same answer: try every set of funds that convert, and for each of them every set of SAFEs at their cap and of options in use, solve for the
   * price of a share, and keep what nobody wants to change. A SAFE pays the greater of two amounts by itself, so a fund that thinks about converting counts on that.
   */
  const settled = (hs: readonly Holding[], value: number): number[][] => {
    const at = (k: Holding['kind']): number[] => hs.flatMap((h, i) => (h.kind === k ? [i] : [])), funds = at('preferred'), safes = at('safe'), options = at('options'), sets = (xs: readonly number[]): number[][] => xs.reduce<number[][]>((all, x) => all.flatMap((s) => [s, [...s, x]]), [[]]);
    const own = (i: number): number => hs[i]!.money! * (hs[i]!.multiple ?? 1), part = (i: number): number => hs[i]!.money! / hs[i]!.valuationCap!;
    const paid = (turned: readonly number[], capped: readonly number[], used: readonly number[]): { pay: number[]; p: number } => {
      const off = [...funds.filter((i) => !turned.includes(i)), ...safes.filter((i) => !capped.includes(i))].reduce((s, i) => s + own(i), 0), strikes = used.reduce((s, i) => s + hs[i]!.shares * hs[i]!.strike!, 0), left = value - off, counted = hs.reduce((s, h, i) => s + (h.kind === 'common' || options.includes(i) || turned.includes(i) ? h.shares : 0), 0), idle = options.filter((i) => !used.includes(i)).reduce((s, i) => s + hs[i]!.shares, 0);
      const all = counted / (1 - capped.reduce((s, i) => s + part(i), 0)), p = (left + strikes) / (all - idle);
      return { p, pay: hs.map((h, i) => (h.kind === 'common' || turned.includes(i) ? p * h.shares : used.includes(i) ? (p - h.strike!) * h.shares : options.includes(i) ? 0 : capped.includes(i) ? p * part(i) * all : own(i))) };
    };
    const answer = (turned: readonly number[]): number[] | null => {
      const ok = sets(safes).sort((a, b) => b.length - a.length).flatMap((capped) => sets(options).flatMap((used) => { const { pay, p } = paid(turned, capped, used); return p > 0 && options.every((i) => used.includes(i) === p > hs[i]!.strike!) && capped.every((i) => pay[i]! >= own(i) - 1e-9) ? [pay] : []; }));
      return ok[0] ?? null;
    };
    return sets(funds).flatMap((turned) => { const now = answer(turned); return now && turned.every((i) => now[i]! >= own(i) - 1e-9) && funds.every((i) => turned.includes(i) || (answer([...turned, i])?.[i] ?? 0) <= own(i) + 1e-9) ? [now] : []; });
  };
  it('agrees with trying every combination, 300 times', () => {
    let far = 0;
    expect(many('SAFEs next to funds', 300, (rng) => {
      const hs: Holding[] = [{ holder: 'Founders', name: 'Common', kind: 'common', shares: rng.step(4, 10, 0.5) }]; if (rng.chance(0.5)) hs.push({ holder: 'Staff', name: 'Options', kind: 'options', shares: rng.step(0.2, 1.5, 0.1), strike: rng.step(0.25, 3, 0.25) });
      for (let i = 0; i < rng.int(1, 3); i++) hs.push({ holder: `Fund ${i + 1}`, name: `Series ${'ABC'[i]!}`, kind: 'preferred', shares: rng.step(0.5, 4, 0.25), money: rng.step(1, 12, 0.5), multiple: rng.pick([1, 1, 1.5]), rank: 0 });
      for (let i = 0; i < rng.int(1, 2); i++) hs.push({ holder: `Angel ${i + 1}`, name: 'SAFE', kind: 'safe', shares: 0, money: rng.step(0.25, 2, 0.25), multiple: 1, rank: 0, valuationCap: rng.step(6, 20, 1), capOn: 'post' });
      const owed = hs.reduce((s, h) => s + (h.money ?? 0) * (h.multiple ?? 1), 0), value = owed * rng.pick([1.1, 1.5, 2, 3, 4, 6]) + rng.step(0, 5, 0.1), got = sellCompany({ value, holdings: hs }).payouts.map((x) => x.amount), all = settled(hs, value), gap = Math.min(...all.map((m) => Math.max(...m.map((x, i) => Math.abs(x - got[i]!)))));
      if (got.some((x, i) => hs[i]!.kind === 'preferred' && Math.abs(x - hs[i]!.money! * (hs[i]!.multiple ?? 1)) < 1e-9)) far++;
      return gap < 1e-6 ? [] : [`${JSON.stringify(hs)} at ${value}: ${got.join(', ')} against ${all.map((m) => m.join(', ')).join(' or ')}`];
    })).toEqual([]);
    expect(far).toBeGreaterThan(100);
  });
});

describe('things that always hold', () => {
  it('pays out exactly the price, lets nobody regret a choice, and never pays less at a higher price', () => {
    expect(many('sales', 250, (rng) => {
      const n = rng.int(0, 3), hs: Holding[] = [{ holder: 'Founders', name: 'Common', kind: 'common', shares: rng.step(4, 10, 0.5) }];
      if (rng.chance(0.5)) hs.push({ holder: 'Staff', name: 'Options', kind: 'options', shares: rng.step(0.2, 1.5, 0.1), strike: rng.pick([0, 0.25, 1, 2.5]) });
      for (let i = 0; i < n; i++) { const participating = rng.chance(0.4); hs.push({ holder: `Fund ${i + 1}`, name: `Series ${'ABC'[i]!}`, kind: 'preferred', shares: rng.step(0.5, 4, 0.25), money: rng.step(1, 20, 0.5), multiple: rng.pick([1, 1, 1.5, 2]), participating, cap: participating && rng.chance(0.5) ? 3 : undefined, rank: rng.pick([0, 0, -1]) }); }
      const paper = rng.chance(0.4); if (paper) hs.push({ holder: 'Angel', name: 'SAFE', kind: 'safe', shares: 0, money: 0.5, multiple: 1, rank: 0, valuationCap: rng.chance(0.8) ? rng.step(4, 12, 1) : undefined, capOn: rng.pick(['post', 'pre']), discount: rng.pick([undefined, 0.2]) });
      if (paper && rng.chance(0.4)) hs.push({ holder: 'Second angel', name: 'SAFE', kind: 'safe', shares: 0, money: 0.8, multiple: 1, rank: 0, valuationCap: rng.pick([undefined, 7]), capOn: 'post', discount: 0.15 });
      const value = rng.pick([0, rng.step(0.5, 10, 0.5), rng.step(10, 150, 1)]), r = sellCompany({ value, debt: rng.pick([0, 0, 2]), costs: rng.pick([0, 0.5]), holdings: hs }), out: string[] = [];
      if (Math.abs(r.payouts.reduce((s, x) => s + x.amount, 0) - r.toOwners) > 1e-8) out.push('money is missing');
      r.payouts.forEach((x) => { if (x.otherwise !== null && x.otherwise > x.amount + 1e-7) out.push(`${x.holder} chose badly at ${value}: ${x.amount} against ${x.otherwise}`); if (x.amount < -1e-12) out.push('negative payout'); });
      // The unlucky case with post-money SAFEs aside, a better price never hurts anybody.
      if (!paper) { const more = sellCompany({ value: value + 1, holdings: hs }), less = sellCompany({ value, holdings: hs }); more.payouts.forEach((x, i) => { if (x.amount < less.payouts[i]!.amount - 1e-9) out.push(`${x.holder} is worse off at a higher price`); }); }
      out.push(...wrong(r), ...wrong(breakPoints(hs)), ...wrong(exitCurve(hs, 100)));
      return out;
    })).toEqual([]);
  });
  it('bends only at its break points', () => {
    expect(many('bends', 100, (rng) => {
      const hs: Holding[] = [{ holder: 'Founders', name: 'Common', kind: 'common', shares: rng.step(4, 10, 0.5) }, { holder: 'Staff', name: 'Options', kind: 'options', shares: 1, strike: rng.step(0.5, 3, 0.25) }, { holder: 'A', name: 'Series A', kind: 'preferred', shares: rng.step(1, 3, 0.25), money: rng.step(2, 8, 0.5), multiple: 1 }, { holder: 'B', name: 'Series B', kind: 'preferred', shares: rng.step(1, 3, 0.25), money: rng.step(5, 20, 0.5), multiple: 1, participating: true, cap: 2 }];
      if (rng.chance(0.6)) hs.push({ holder: 'Angel', name: 'SAFE', kind: 'safe', shares: 0, money: 0.5, multiple: 1, rank: 0, valuationCap: rng.step(4, 12, 1), capOn: rng.pick(['post', 'pre']), discount: rng.pick([undefined, 0.2]) });
      if (rng.chance(0.4)) hs.push({ holder: 'Second angel', name: 'SAFE', kind: 'safe', shares: 0, money: 0.8, multiple: 1, rank: 0, valuationCap: rng.pick([undefined, 7]), capOn: 'post', discount: 0.15 });
      const at = [0, ...breakPoints(hs).map((b) => b.at), 400], out: string[] = [];
      for (let i = 1; i < at.length; i++) { const [lo, hi] = [at[i - 1]! + 1e-6, at[i]! - 1e-6]; if (hi - lo < 0.01) continue; for (const who of hs.map((h) => h.holder)) { const mid = gets(hs, (lo + hi) / 2, who), line = (gets(hs, lo, who) + gets(hs, hi, who)) / 2; if (Math.abs(mid - line) > 1e-5) out.push(`${who} bends between ${lo} and ${hi}`); } }
      return out;
    })).toEqual([]);
  });
  it('says what is wrong', () => {
    expect(complaint(() => sellCompany({ value: -1, holdings: fund() }))).toMatch(/below zero/); expect(complaint(() => sellCompany({ value: 1, holdings: [] }))).toMatch(/holding/);
  });
});
