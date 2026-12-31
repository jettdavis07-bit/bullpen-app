/** Cases that come up once in a while: two stakes in one hand, options that go back, months that end at zero, groups that leave fast. The sums are done by hand in the comments. */
import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { applyAll, applyEvent, asConverted, type CapEvent, type Stake } from '~/finance/startup/captable';
import { breakPoints, compareOffers, holdingsOf, sellCompany, type Holding } from '~/finance/startup/exit';
import { fundPlan, simulateFund, winnersNeeded } from '~/finance/startup/fund';
import { cutNowOrLater, forecast, runwayOf } from '~/finance/startup/runway';
import { cohortTable, customerValue, marketplace, orderProfit, retention } from '~/finance/startup/unit';
import { ownerRunBusiness, recurringRevenue, scorecard } from '~/finance/startup/valuation';
import { complaint, many, near, wrong } from '../credit/helpers';

type Steps = { steps: { label: unknown; say?: unknown; math?: unknown }[] };
const step = (x: Steps, label: string) => { const s = x.steps.find((y) => y.label === label); expect(s, label).toBeDefined(); return s!; };
const last = (events: CapEvent[]) => { const { outcomes } = applyAll(events); return outcomes[outcomes.length - 1]!; };
const why = (o: ReturnType<typeof last>, holder: string) => { const c = o.changes.find((x) => x.holder === holder); expect(c, holder).toBeDefined(); return c!.why; };
const found = (...holders: [name: string, shares: number][]): CapEvent => ({ type: 'found', holders: holders.map(([name, shares]) => ({ name, shares })) });
const common = (holder: string, shares: number): Holding => ({ holder, name: 'Common', kind: 'common', shares });
const fund = (holder: string, name: string, shares: number, money: number): Holding => ({ holder, name, kind: 'preferred', shares, money });
const safe = (holder: string, money: number, valuationCap?: number, more: Partial<Holding> = {}): Holding => ({ holder, name: 'SAFE', kind: 'safe', shares: 0, money, valuationCap, ...more });
const amounts = (value: number, hs: Holding[]): number[] => sellCompany({ value, holdings: hs }).payouts.map((p) => Math.round(p.amount * 1e6) / 1e6);

describe('who owns what', () => {
  // $9m / 10m = $0.90, and $3m / $0.90 = 3.33m. The money buys 3 / 12 = 25%. A pool of 20% after it: 13.33 / 80% = 16.67m, and 3.33 of those are 20%.
  it('tells what the money buys from what is left after the new pool', () => {
    const o = last([found(['Founders', 10]), { type: 'round', name: 'Seed', amount: 3, pre: 9, lead: 'Investor', pool: { size: 0.2, when: 'after' } }]); near(o.changes.find((c) => c.holder === 'Investor')!.after.share, 0.2);
    expect(o.say).toBe('The company sells 25% of itself for $3m, at $0.90 a share. It is worth $9m before the money and $12m after it. The pool is made after that, so in the end the new shares are 20% of the company.');
    expect(last([found(['Founders', 10]), { type: 'round', name: 'Seed', amount: 3, pre: 9, lead: 'Investor' }]).say).not.toContain('The pool');
  });
  // The first one takes over the $6m cap: 5% and 8.33% of 9 / (1 - 13.33%) = 10.385m shares are 519,231 and 865,385. From the round alone it would be 0.3 / 12 = 2.5% of 9 / (1 - 8.33% - 2.5%) = 10.093m, so 252,336.
  it('does not say that a SAFE depends on the round alone when it can take over terms', () => {
    const start = [found(['Ana', 9]), { type: 'safe', from: 'First', amount: 0.3, mfn: true }] satisfies CapEvent[], next = [{ type: 'safe', from: 'Second', amount: 0.5, cap: 6 }, { type: 'round', name: 'Seed', amount: 2, pre: 12, lead: 'Third' }] satisfies CapEvent[];
    expect(step(last(start), 'Shares today').say).toBe('There is no cap yet, so the number of shares depends on the next round, and on any SAFE or note that comes before it.'); near(last([...start, ...next]).changes.find((c) => c.holder === 'First')!.after.shares, 0.519231, 1e-6);
    const plain = [found(['Ana', 9]), { type: 'safe', from: 'First', amount: 0.3 }] satisfies CapEvent[]; expect(step(last(plain), 'Shares today').say).toBe('There is no cap, so the number of shares depends on the next round alone.'); near(last([...plain, ...next]).changes.find((c) => c.holder === 'First')!.after.shares, 0.252336, 1e-6);
  });
  // A cap of $5m before the money: 5 / 9m = $0.556, and 0.5 / 0.5556 = 900,000. Nobody has put in new money, so there is no round to compare with.
  it('counts promised shares as if it were today', () => {
    const { conversions } = asConverted({ month: 0, price: null, stakes: [{ holder: 'Ana', kind: 'common', name: 'Common', shares: 9 }], promised: [{ from: 'Birch', kind: 'note', amount: 0.5, cap: 5, capOn: 'pre', rate: 0, month: 0 }] });
    expect(conversions[0]!.why).toBe('The $500,000 would be 900,000 shares today, at $0.556 each, the price that its $5m cap gives.');
  });
  // With p for the price: C = 7.72 / p + 0.4 shares before the money and the larger pool, and 0.95 * C = 9.75 + 0.8 / p. So 6.534 / p = 9.37 and p = $0.69733. The cap gives 8 / 11.4708 = $0.69742.
  it('writes two prices so that they can be told apart', () => {
    const o = last([{ type: 'found', holders: [{ name: 'Founders', shares: 9 }], pool: 0.75 }, { type: 'grant', to: 'Promised', shares: 0.35, strike: 0.01 }, { type: 'safe', from: 'A', amount: 0.2, cap: 4 }, { type: 'safe', from: 'B', amount: 0.8, cap: 8 }, { type: 'round', name: 'Seed', amount: 2, pre: 8.8, lead: 'C', pool: { size: 0.1 } }]);
    near(o.round!.price, 0.697332, 1e-6); expect(why(o, 'B')).toMatch(/^The \$800,000 turns into 1\.15m shares at the price of the round, \$0\.6973\. The cap would give a higher price, \$0\.6974, so it does nothing\./);
  });
  // 9 / 9.8 = 91.84%, and 90% of that is 82.65%. The $200,000 has no cap, so nobody can say yet what it takes.
  it('says which SAFEs it could not count', () => {
    const o = last([{ type: 'found', holders: [{ name: 'Founders', shares: 9 }], pool: 0.8 }, { type: 'safe', from: 'A', amount: 0.2 }, { type: 'safe', from: 'B', amount: 0.8, cap: 8 }]);
    expect(why(o, 'Founders')).toBe('Still holds 9m shares. Counting the SAFEs and notes that have a cap, 91.84% is really 82.65%. The ones without a cap will take something as well.');
  });
  // 16 of 48 months are a third.
  it('keeps shares and options apart when somebody leaves', () => {
    const leaves = (month: number, who: string, more: Partial<Stake>) => applyEvent({ month, price: null, promised: [], stakes: [{ holder: 'Ana', kind: 'common', name: 'Common', shares: 5 }, { holder: who, kind: 'common', name: 'Common', shares: 5, vesting: { start: 0, months: 48, cliff: 12 }, ...more }] }, { type: 'leave', who });
    expect(leaves(20, 'First engineer', { kind: 'options', name: 'Options', shares: 0.2, vesting: { start: 4, months: 48, cliff: 12 } }).say).toBe('First engineer leaves with options on 66,667 of 200,000 shares. Options usually have to be used within about 90 days of leaving. The other 133,333 options go back to the pool.');
    // Before anything is earned: the 5m shares are half of the company, so the other half becomes all of it.
    const ben = leaves(0, 'Ben', {}); expect(ben.say).toBe('Ben leaves with nothing. The company buys back all 5m shares, so everybody else owns a larger part.'); expect(why(ben, 'Ana')).toContain('so 50% becomes 100%.');
    expect(last([{ type: 'found', holders: [{ name: 'Ana', shares: 8 }], pool: 2 }, { type: 'grant', to: 'Engineer', shares: 0.2, strike: 0.5 }, { type: 'leave', who: 'Engineer' }]).say).toBe('Engineer leaves with nothing. All 200,000 options go back to the pool.');
    // After 24 of 48 months: half of the 4m shares and half of the options on 400,000. The company buys back 2m, and the pool gets 200,000.
    const both = last([{ type: 'found', holders: [{ name: 'Ana', shares: 5 }, { name: 'Ben', shares: 4, vesting: {} }], pool: 1 }, { type: 'grant', to: 'Ben', shares: 0.4, strike: 0.1 }, { type: 'leave', who: 'Ben', month: 24 }]);
    expect(both.say).toBe('Ben leaves with 2m of 4m shares and options on 200,000 of 400,000 shares. Options usually have to be used within about 90 days of leaving. The company buys back the other 2m shares, so everybody else owns a larger part. The other 200,000 options go back to the pool.'); near(both.changes.find((c) => c.holder === 'Option pool')!.after.shares, 0.8);
  });
  // p * (10 + 2 / p - 2) = 5 gives p = $0.375. Alder gets 2 / 0.375 - 2 = 3.33m for free and buys 20% of the 5.33m new ones for $400,000: 6.4m of 18.67m are 34.29%.
  it('does not call it keeping a part when the ratchet adds far more', () => {
    const o = last([found(['Ana', 8]), { type: 'round', name: 'Seed', lead: 'Alder', amount: 2, pre: 8, protection: 'ratchet' }, { type: 'round', name: 'Series A', lead: 'Birch', amount: 2, pre: 5, proRata: ['Alder'] }]); near(o.round!.price, 0.375); near(o.changes.find((c) => c.holder === 'Alder')!.after.share, 6.4 / (56 / 3));
    expect(why(o, 'Alder')).toBe('A full ratchet lowers the price at which its Seed shares convert from $1.00 to $0.375, which adds 3.33m shares. Puts in $400,000 more and buys 20% of the new shares, the part it had before them. In all, 20% becomes 34.29%.');
  });
});

describe('who gets what at a sale', () => {
  // Alder's Seed gets (40 - 10) / 9 = $3.33 a share for its 1m, more than the $1m back. Its Series A would get 40 / 10 = $4 a share, less than its $10m. The founders get 8 * 3.33 = 26.67.
  it('names the round when one investor has two', () => {
    const hs = [common('Ana', 8), fund('Alder', 'Seed', 1, 1), fund('Alder', 'Series A', 1, 10)], x = sellCompany({ value: 40, holdings: hs }); near(x.perShare, 10 / 3); near(x.holders.find((h) => h.holder === 'Alder')!.amount, 40 / 3);
    expect(x.say).toContain('Alder’s Series A takes its preference.'); expect(x.say).toContain('Alder’s Seed does better as common stock.'); expect(x.say).toMatch(/ The other common stock gets \$26\.7m, or 66\.67%\.$/);
    // The Seed at $1 a share, 9 * 1 + 10. The Series A at $10 a share, 10 * 10.
    expect(breakPoints(hs).filter((p) => p.what === 'converts').map((p) => [Math.round(p.at * 1e6) / 1e6, p.say])).toEqual([[19, 'Above $19m, Alder’s Seed does better as common stock.'], [100, 'Above $100m, Alder’s Series A does better as common stock.']]);
  });
  // Both own 5% at the $10m cap, and 5% of $10m is the $500,000 they put in.
  it('lets SAFEs with one cap convert at one price', () => {
    const hs = [common('Ana', 9), safe('Alder', 0.5, 10), safe('Birch', 0.5, 10)], points = breakPoints(hs).filter((p) => p.what === 'converts'); expect(points.map((p) => Math.round(p.at * 1e6) / 1e6)).toEqual([10, 10]); expect(amounts(10, hs)).toEqual([9, 0.5, 0.5]); expect(amounts(12, hs)).toEqual([10.8, 0.6, 0.6]);
    // Four of them for $1.5m in all at a $4m cap: 1.5 / 4 = 37.5%, and at $4m that is what they put in.
    expect(new Set(breakPoints([common('Ana', 5), safe('A', 0.25, 4), safe('B', 0.25, 4), safe('C', 0.5, 4), safe('D', 0.5, 4)]).filter((p) => p.what === 'converts').map((p) => Math.round(p.at * 1e6) / 1e6))).toEqual(new Set([4]));
    // $1m at $5m after the money, next to $1m at $4m before it, and 5m common shares. While the note takes its money the SAFE has 20% of the rest: 20% * (V - 1) = 1 at $6m. The note pays 4 / 5m = $0.80 for 1.25m shares, and 1.25 / 7.8125 = 16% of V is 1 at $6.25m.
    const mixed = breakPoints([common('Ana', 5), safe('Alder', 1, 5), { ...safe('Birch', 1, 4), name: 'Note', capOn: 'pre' }]).filter((p) => p.what === 'converts'); expect(mixed.map((p) => [p.holder, Math.round(p.at * 1e6) / 1e6])).toEqual([['Alder', 6], ['Birch', 6.25]]);
  });
  it('says so when nothing is left', () => {
    // 12 + 0.3 is the whole price. A computer finds a crumb there, and nobody gets a part of a crumb.
    const x = sellCompany({ value: 12.3, debt: 12, costs: 0.3, holdings: [common('Ana', 9)] }); expect(x.toOwners).toBe(0); expect(x.say).toBe('Nothing is left for the owners.'); expect(x.holders.map((h) => h.share)).toEqual([0]);
    expect(step(sellCompany({ value: 1, debt: 2, holdings: [common('Ana', 9)] }), 'Left to share').say).toBe('Nothing is left after debt.');
    // At exactly the $8m that the investor put in, the others get nothing.
    const seed = sellCompany({ value: 8, holdings: holdingsOf(applyAll([found(['Ana', 6]), { type: 'round', name: 'Seed', lead: 'Alder', amount: 8, pre: 9 }]).table) }); expect(seed.say).toBe('The owners share $8m. Alder takes its preference. Common stock gets nothing.'); near(seed.holders.find((h) => h.holder === 'Ana')!.amount, 0);
  });
  it('does not call everybody with common stock a founder', () => {
    // Fund bought 4m of the 8m old shares, so it gets half of the $20m.
    const { table } = applyAll([found(['Ana', 8]), { type: 'sell', from: 'Ana', to: 'Fund', shares: 4, price: 1 }]), x = sellCompany({ value: 20, holdings: holdingsOf(table) }); x.holders.forEach((h) => near(h.amount, 10)); expect(x.say).toBe('The owners share $20m. Common stock gets all of it.');
  });
  it('writes one amount in one way, and rounds half a cent up', () => {
    expect(sellCompany({ value: 1, costs: 0.5, holdings: [common('Founders', 8)] }).say).toBe('After $500,000 of costs, the owners share $500,000. Common stock gets all of it.');
    // 5.5 / 4 = 1.375.
    const x = sellCompany({ value: 6, costs: 0.5, holdings: [common('Ana', 4)] }); near(x.perShare, 1.375); expect(JSON.stringify(x)).toContain('4m shares at $1.38 each'); expect(JSON.stringify(x)).not.toContain('$1.37 ');
  });
  // Up to $8m both investors take everything. A sells 8 / 28 = 28.57%, B 8.1 / 32.1 = 25.23%. A leaves V - 8 and then 71.43% of V, B leaves V - 8.1: the same at 8.1 / 28.57% = 28.35.
  it('says up to which price two offers leave nothing', () => {
    const c = compareOffers({ name: 'A', amount: 8, pre: 20, preference: { multiple: 1 } }, { name: 'B', amount: 8.1, pre: 24, preference: { multiple: 1 } }, [5, 20, 40]); expect(c.rows.map((r) => r.better)).toEqual([null, 'A', 'B']);
    expect(c.say).toContain('Up to $8m neither leaves anything for the others. A leaves more from there up to a sale at $28.35m. B leaves more above that.');
  });
  // The fund takes its $5.5m. Birch has 25% of the rest at its cap: 25% * 4.05 = 1.0125, more than the $1m it put in. Cedar would get 2.5 / 80% = 3.125, and only 3.0375 is left.
  it('never pays out more than comes in', () => {
    const hs = [common('Founders', 8), fund('Fund', 'Seed', 0.5, 5.5), safe('Birch', 1, 4), safe('Cedar', 2.5, undefined, { discount: 0.2 })]; expect(amounts(9.55, hs)).toEqual([0, 5.5, 1.0125, 3.0375]);
    // The founders get something once 75% of the rest is more than 3.125, so above 5.5 + 4.1667 = $9.667m.
    expect(amounts(9.6, hs)[0]).toBe(0); expect(amounts(9.7, hs)[0]).toBeGreaterThan(0); near(amounts(9.7, hs)[0]!, 0.75 * 4.2 - 3.125, 1e-6);
  });
  // The list of prices has to agree with the sale itself: nobody changes between two of them, and somebody does at each.
  const company = (rng: Rng, mixed: boolean): Holding[] => {
    const hs: Holding[] = [common('Founders', rng.step(4, 10, 0.5))], cap = rng.step(4, 16, 1);
    if (rng.chance(0.4)) hs.push({ holder: 'Staff', name: 'Options', kind: 'options', shares: rng.step(0.2, 1.5, 0.1), strike: rng.step(0.25, 3, 0.25) });
    for (let i = 0; i < rng.int(0, 2); i++) { const participating = rng.chance(0.3); hs.push({ ...fund(`Fund ${i + 1}`, `Series ${'ABC'[i]!}`, rng.step(0.5, 4, 0.25), rng.step(1, 12, 0.5)), multiple: rng.pick([1, 1, 1.5]), participating, cap: participating && rng.chance(0.6) ? 3 : undefined, rank: 0 }); }
    for (let i = 0; i < (mixed ? 2 : rng.int(1, 4)); i++) hs.push(safe(`Angel ${i + 1}`, rng.step(0.25, 1.25, 0.25), rng.chance(0.5) ? cap : rng.chance(0.85) ? rng.step(4, 20, 1) : undefined, { capOn: mixed && i === 0 ? 'pre' : 'post', discount: rng.pick([undefined, undefined, 0.2]), rank: 0 }));
    return hs;
  };
  it.each([['only new SAFEs', false], ['an old one next to a new one', true]])('changes nothing between two prices: %s', (_, mixed) => {
    expect(many('break points', 120, (rng) => {
      const hs = company(rng, mixed), points = breakPoints(hs), out: string[] = [], sale = (v: number) => sellCompany({ value: v, holdings: hs }), choice = (v: number) => sale(v).payouts.map((p) => p.choice).join(), at = points.map((p) => p.at), ends = [0, ...at, Math.max(0, ...at) * 1.3 + 5];
      for (const p of points) if (choice(p.at * (1 - 1e-6)) === choice(p.at * (1 + 1e-6))) out.push(`nothing changes at ${p.at}`);
      // Between two prices nothing changes, so one look at each stretch below a point says whether the options were worth using before.
      for (const p of points) if (p.what === 'exercises' && / again\.$/.test(String(p.say)) !== ends.some((x, i) => i > 0 && x <= p.at && sale((x + ends[i - 1]!) / 2).payouts.some((y) => y.holder === p.holder && y.choice === 'exercises'))) out.push(`${p.say} That is not so.`);
      for (let i = 1; i < ends.length; i++) { const lo = ends[i - 1]! * (1 + 1e-6) + 1e-9, hi = ends[i]! * (1 - 1e-6); if (hi - lo < 1e-5) continue; const all = [0.0001, 0.5, 0.9999].map((w) => lo + (hi - lo) * w); if (new Set(all.map(choice)).size > 1) out.push(`somebody changes between ${lo} and ${hi}`); for (const v of all) { const paid = sale(v).payouts.reduce((t, p) => t + p.amount, 0); if (Math.abs(paid - v) > 1e-6 * Math.max(1, v)) out.push(`${paid} paid out of ${v}`); } }
      return out;
    })).toEqual([]);
  });
});

describe('how long the money lasts', () => {
  it('does not promise more than the months show', () => {
    // Losses of 0.2, 0.19, 0.179 and 0.1669 are 0.7359.
    const a = forecast({ cash: 1, sales: 0.1, growth: 0.1, costs: 0.3, months: 4 }); expect(a.say).toBe('After 4 months it still loses money, and $264,100 is left.'); expect(step(a, 'Left after 4 months').say).toBe('The last month shown still has a loss. If it goes on like this, the money is gone in month 6.'); expect(a.steps.map((s) => s.label)).not.toContain('To spare');
    // 0.4 + 0.39 + 0.379 + 0.3669 = 1.5359. After two months 0.21 is left, and the third takes 0.379.
    const b = forecast({ cash: 1, sales: 0.1, growth: 0.1, costs: 0.5, months: 4 }); expect(b.say).toBe('The money runs out in month 3.'); expect(step(b, 'Losses in the months shown').say).toBe('It loses money in every one of the 4 months. Add them up.'); expect(step(b, 'Left after 4 months').say).toMatch(/^The money is gone in month 3, .* so at least this much is missing\.$/);
    // 36 * 0.05 = 1.8.
    expect(forecast({ cash: 1.8, sales: 0.6, growth: 0, costs: 0.65 }).say).toBe('After 36 months it still loses money, and nothing is left.');
  });
  it('counts the cash at the start', () => {
    // Five good months make 0.625. Ten people cost 0.2 more from month 6, and 0.035 + 0.020 + 0.005 is lost before month 9. So it never falls below the $2m.
    const x = forecast({ cash: 2, sales: 0.3, growth: 0.04, costs: 0.2, hires: [{ month: 6, people: 10, each: 0.02 }] }); expect(x.say).toBe('It makes money at first, but starts to lose money in month 6. From month 9 on it makes money, and it never has less than the $2m it starts with.');
    // 0.2 * 1.05^9 = 0.310 passes 0.3 in month 10. With 0.5 of costs from month 12 it takes 1.05^19 = 2.527, so month 20. Sales of 6.108 less costs of 7.3 by then leave 3.4 - 1.192 = 2.208.
    const y = forecast({ cash: 3.4, sales: 0.2, growth: 0.05, costs: 0.3, hires: [{ month: 12, people: 10, each: 0.02 }], months: 24 }); expect(y.say).toBe('It makes money from month 10 on, but starts to lose money again in month 12. From month 20 on it makes money, and the least it ever has is $2.2m.');
  });
  it('knows a month that ends at zero', () => {
    const x = forecast({ cash: 1, sales: 0.2, growth: 0, costs: 0.2 }); expect(x.say).toBe('Sales cover all costs from the first month, and nothing is left over.'); expect(step(x, 'Month 1').say).toBe('Sales less all costs. They are the same, so nothing is left over.');
    expect(runwayOf({ cash: 1, spends: 0.1, earns: 0.2 }).say).toBe('The company takes in $100,000 a month more than it spends, so the money does not run out.');
  });
  it('counts both ways to cut from today', () => {
    // 3 / 0.2 = 15. After four months 1.8 is left, and 1.8 / 0.2 = 9, so 13 in all.
    expect(cutNowOrLater({ cash: 3, burn: 0.3, less: 0.1, wait: [0, 4] }).say).toBe('Cut $100,000 a month now and the money lasts 15 months. Wait 4 months with the cut and it lasts 13 months in all.');
    // $1m at $0.5m a month is gone after two months, so a cut in month 4 comes too late.
    expect(cutNowOrLater({ cash: 1, burn: 0.5, less: 0.5, wait: [0, 4] }).say).toBe('Cut $500,000 a month now and the company stops losing money. Wait 4 months and the money is gone by then.'); expect(cutNowOrLater({ cash: 1, burn: 0.5, less: 0.5, wait: [4] }).say).toBe('The money is gone before the cut comes in 4 months.');
  });
});

describe('what a customer is worth', () => {
  const tail = (x: ReturnType<typeof customerValue>): string => String(x.say).slice(String(x.say).indexOf('Over five years'));
  it('says what you keep of a group, and why it is more or less', () => {
    // 60 * 1.9 = 114. Then 54 * 9 * (1 - 0.9^58) = 484.92. At 5% it would be 1,200 * (1 - 0.95^60) = 1,144.72.
    const a = customerValue({ pays: 100, serve: 40, leaves: 0.05, cost: 300, group: [1, 0.9] }); near(a.fromGroup!.value, 598.92, 0.005); expect(step(a, 'Worth, from a real group').say).toBe('You kept $114 for each customer the group started with, in the 2 months we have seen. If the rest keep leaving at the pace of the last month, you keep another $484.92 by the end of year five.');
    expect(tail(a)).toBe('Over five years, a real group leaves you only $598.92, where 5% leaving a month would give $1,144.72. Fewer of its customers stay.');
    // 400 * 2.15 = 860, then 220 * 11 * (1 - (11 / 12)^57) = 2,403.02. At 13%: 3,076.92 * (1 - 0.87^60) = 3,076.20. Fewer are left in the months seen, and still the group brings more.
    expect(tail(customerValue({ pays: 400, leaves: 0.13, cost: 70, group: [1, 0.6, 0.55] }))).toBe('Over five years, a real group leaves you $3,263.02, where 13% leaving a month would give $3,076.20. More of them left at first, but the ones who are still there leave more slowly.');
    // The other way round: 28 in three months, against 27.1 at 10%. Then 20% leave every month: 8 * 4 = 32, less a crumb for the time after year five. Against 100 * (1 - 0.9^60) = 99.82.
    expect(tail(customerValue({ pays: 10, leaves: 0.1, cost: 5, group: [1, 1, 0.8] }))).toBe('Over five years, a real group leaves you only $60.00, where 10% leaving a month would give $99.82. Fewer of them left at first, but the ones who are still there leave faster.');
  });
  it('says whether a real group pays for itself', () => {
    // 50 * 1.5 = 75, and half of the rest leaves every month, so 25 more. Nobody ever brings the $300 back.
    expect(tail(customerValue({ pays: 50, leaves: 0.04, cost: 300, group: [1, 0.5] }))).toBe('Over five years, a real group leaves you only $100, where 4% leaving a month would give $1,142.06. Fewer of its customers stay. That is less than the $300 it costs to win a customer, so at this pace winning them loses money.');
    // 10 / 50% = $20 is less than the $30. The group keeps 80% every month: 18 + 32 = 50.
    expect(tail(customerValue({ pays: 10, leaves: 0.5, cost: 30, group: [1, 0.8] }))).toBe('Over five years, a real group leaves you $50.00, where 50% leaving a month would give $20. More of its customers stay. That is more than the $30 it costs to win one, so a group like this pays for itself.');
    // 1.2% leave: 10 / 1.2% = $833 in the end, more than the $700. In five years it is 833.33 * (1 - 0.988^60) = 833.33 * 0.51536 = $429.47.
    expect(tail(customerValue({ pays: 10, leaves: 0.01, cost: 700, group: [1, 0.988] }))).toMatch(/^Over five years, a real group leaves you only \$429\.47, where 1% .* That is less than the \$700 it costs to win a customer, so the money is not back by then\.$/);
  });
  it('compares groups only as far as they go', () => {
    const say = (...groups: [string, ...number[]][]) => cohortTable(groups.map(([name, ...active]) => ({ name, active }))).say;
    expect(say(['Jan', 100, 80, 60], ['Feb', 100, 70], ['Mar', 100])).toBe('In month 2, 80% of the first group were still paying, against 70% of Feb, the newest group with a second month. The newest one leaves faster. If the next ones do too, the averages will get worse.');
    // February kept far less than January, so there is no trend.
    expect(say(['Jan', 100, 70], ['Feb', 100, 50], ['Mar', 100, 72])).toBe('In month 2, 70% of the first group were still paying, against 72% of the newest group. The newest one stays longer. If the next ones do too, the averages will get better.');
    expect(say(['Jan', 100, 60], ['Feb', 100, 70], ['Mar', 100, 80])).toBe('In month 2, 60% of the first group were still paying, against 80% of the newest group. Each group stays longer than the one before. If that goes on, the averages will get better.');
    expect(say(['Jan', 100, 60], ['Feb', 100, 80], ['Mar', 100, 60])).toBe('In month 2, 60% of the newest group are left, about the same as in the first one. The group in between did not do the same.'); expect(say(['Jan', 100, 60], ['Feb', 100, 60])).toMatch(/^The newer groups stay as long as the older ones\./);
    expect(say(['Jan', 100], ['Feb', 95])).toBe('No two groups have a second month yet, so there is nothing to compare.'); expect(say(['Jan', 100, 80])).toBe('There is only one group to look at so far.');
    expect(complaint(() => say(['Jan', 180, 200, 100]))).toBe('A group cannot get larger than it was at the start.');
  });
  it('says who loses money on every sale', () => {
    // 2% of 50 is 1, and 3% is 1.5.
    expect(marketplace({ sales: 50, take: 0.02, costs: 0.03 }).say).toContain('The costs that follow those sales are $1.5m, $0.5m more than it keeps, so every sale loses money.'); expect(marketplace({ sales: 50, take: 0.03, costs: 0.03 }).say).toContain('After costs that follow those sales there is nothing for everything else.');
    // 105 less 10% is 94.50, less 7 is 87.50, and that is 92.59% of what they pay.
    expect(orderProfit({ price: 105, discount: 0.1, making: 7 }).say).toBe('Each order leaves $87.50, which is 92.59% of what the customer pays.'); expect(orderProfit({ price: 100, making: 40 }).say).toBe('Each order leaves $60, which is 60% of the price.');
    const old = { name: 'Old', customers: 10, before: 100, after: 100 }; near(retention([old]).net, 1); expect(complaint(() => retention([old, { name: 'Free', customers: 10, before: 0, after: 100 }]))).toBe('Customers who paid nothing before are new, so leave them out.');
  });
});

describe('what it is worth, and what a fund gets', () => {
  it('has no multiple of nothing', () => {
    // 10,000 + 50,000 is exactly what the manager costs.
    const a = ownerRunBusiness({ profit: 0.01, ownerPay: 0.05, manager: 0.06, multiple: 2 }); expect([a.ebitda, a.asEbitdaMultiple]).toEqual([0, null]); expect(a.say).toMatch(/ A buyer who has to hire a manager would keep nothing, so only somebody who wants the job will buy it\.$/);
    expect(ownerRunBusiness({ profit: 0.02, ownerPay: 0.05, manager: 0.09, multiple: 2 }).say).toMatch(/ A buyer who has to hire a manager would lose \$20,000 a year, so/);
    // The step names what is added back here, and nothing else.
    const label = 'Seller’s discretionary earnings'; expect(step(a, label).say).toBe('Start with profit after tax and add back what the owner is paid. That is all the money the business makes for one owner who works in it.'); expect(step(ownerRunBusiness({ profit: 0.1, tax: 0.02, da: 0.01, ownerPay: 0.05, once: 0.03, manager: 0.06, multiple: 2 }), label).say).toMatch(/^Start with profit after tax and add back tax, depreciation, what the owner is paid, and costs that will not come back\./);
  });
  it('lets revenue grow, shrink or stay', () => {
    // 1.3^5 = 3.713 and 0.9^5 = 0.5905. With the same multiple the buyer earns what revenue does.
    const say = (growth: number) => { const x = recurringRevenue({ arr: 10, multiple: 5, growth }); return { say: String(x.say).split('$50m. ')[1], grow: step(x, 'Recurring revenue in 5 years').say, then: x.then!.arr }; };
    expect(say(0.3)).toMatchObject({ say: 'If revenue grows 30% a year for 5 years and the company then sells at 5x, a buyer earns 30% a year.', grow: 'Let it grow 30% a year.' }); near(say(0.3).then, 37.1293);
    expect(say(-0.1)).toMatchObject({ say: 'If revenue shrinks 10% a year for 5 years and the company then sells at 5x, a buyer loses 10% a year.', grow: 'Let it shrink 10% a year.' }); near(say(-0.1).then, 5.9049);
    expect(say(0)).toMatchObject({ say: 'If revenue stays the same for 5 years and the company then sells at 5x, a buyer gets the money back and earns nothing.', grow: 'It stays the same.' });
  });
  it('scores against the average', () => {
    // 30% * 120% and 70% * 100%.
    expect(scorecard(5, { Team: 1.2 }).say).toMatch(/^Similar companies were worth \$5m on average\. This one scores 106% of that average, so it is worth \$5\.3m\./);
  });
  it('keeps a fund within its size', () => {
    expect(complaint(() => winnersNeeded({ size: 20, target: 3, check: 8, others: [{ companies: 8, multiple: 2 }], winners: 3 }))).toBe('A $20m fund cannot write 11 checks of $8m.'); near(winnersNeeded({ size: 88, target: 3, check: 8, others: [{ companies: 8, multiple: 2 }], winners: 3 }).fromOthers, 128);
    // 200 less 2% for ten years is 160, and half of that is kept.
    expect(fundPlan({ size: 200, companies: 1 }).say).toBe('Out of a $200m fund there is $160m to invest after $40m of fees. With 50% kept for later rounds, the one company gets a first check of $80m.'); expect(fundPlan({ size: 200, companies: 1, reserves: 0 }).say).toMatch(/ The one company gets \$160m\.$/);
    const s = simulateFund({ companies: 30, seed: 1 }); expect(s.say).toMatch(/^In this simulation, before fees and carry, the fund in the middle returns [\d.]+x with 30 companies, and its best company brings [\d.]+% of that\. [\d.]+% of the funds return three times or more\.$/); near(s.middle, [...s.funds].sort((x, y) => x - y)[Math.floor(s.funds.length / 2)]!, 0.02);
  });
  it('writes sentences and sums that are right', () => {
    expect(wrong([forecast({ cash: 1, sales: 0.2, growth: 0, costs: 0.2 }), cutNowOrLater({ cash: 1, burn: 0.5, less: 0.5, wait: [0, 4] }), marketplace({ sales: 50, take: 0.02, costs: 0.03 }), recurringRevenue({ arr: 10, multiple: 5, growth: -0.1 }), ownerRunBusiness({ profit: 0.02, ownerPay: 0.05, manager: 0.09, multiple: 2 }), fundPlan({ size: 200, companies: 1 }), customerValue({ pays: 10, leaves: 0.5, cost: 30, group: [1, 0.8] })])).toEqual([]);
  });
});
