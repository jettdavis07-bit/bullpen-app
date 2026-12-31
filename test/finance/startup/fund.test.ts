import { describe, expect, it } from 'vitest';
import { Rng } from '~/core/rng';
import { drawMultiple, fundPlan, fundResult, returnTheFund, simulateFund, winnersNeeded } from '~/finance/startup/fund';
import { recurringRevenue, ownerRunBusiness, scorecard, ventureMethod } from '~/finance/startup/valuation';
import { complaint, many, near, wrong } from '../credit/helpers';

describe('a fund, as our questions ask it', () => {
  it('leaves two companies to do nearly all the work', () => {
    // $100m over 25 companies is $4m each. Three times is $300m. 15 return nothing and 8 their money, 8 * 4 = 32. 300 - 32 = 268, so 134 each, and 134 / 4 = 33.5x.
    const w = winnersNeeded({ size: 100, target: 3, check: 4, others: [{ companies: 15, multiple: 0 }, { companies: 8, multiple: 1 }], winners: 2 }); near(w.fromOthers, 32); near(w.fromWinners, 268); near(w.each, 134); near(w.multiple, 33.5);
    near(fundPlan({ size: 100, fee: 0, companies: 25, reserves: 0 }).check, 4);
  });
  it('splits the money', () => {
    // 300 - 100 = 200 of profit, and 20% of it is 40. 260 goes back on 100, so 2.6x after carry and 3.0x before.
    const r = fundResult({ size: 100, proceeds: 300 }); near(r.carry, 40); near(r.toInvestors, 260); near(r.gross, 3); near(r.net, 2.6);
    // With $20m of fees only 80 went into companies: 300 / 80 = 3.75x before and still 2.6x after.
    const f = fundResult({ size: 100, fees: 20, proceeds: 300 }); near(f.gross, 3.75); near(f.net, 2.6);
    // Below $100m nobody takes carry.
    near(fundResult({ size: 100, proceeds: 90 }).carry, 0); near(fundResult({ size: 100, proceeds: 90 }).net, 0.9);
  });
  it('turns a fund into checks', () => {
    // 100 * 2% * 10 = 20 of fees. 80 is left, half is kept back, and 40 / 25 = $1.6m.
    const p = fundPlan({ size: 100, companies: 25 }); near(p.fees, 20); near(p.toInvest, 80); near(p.reserved, 40); near(p.check, 1.6);
  });
  it('says how big a company has to get', () => {
    // 20%, then 16%, then 12.8%: 100 / 0.2 = 500, 100 / 0.16 = 625, 100 / 0.128 = 781.25. 12.8% of a $30m offer is $3.84m.
    const r = returnTheFund({ size: 100, owns: 0.2, rounds: [0.2, 0.2], offer: 30 }); expect(r.rows.map((x) => Math.round(x.sale * 100) / 100)).toEqual([500, 625, 781.25]); near(r.rows[2]!.owns, 0.128); near(r.fromOffer!, 3.84);
  });
});

describe('luck', () => {
  it('draws companies with the odds it says', () => {
    // 65% lose money. Five times or more: 35% * 5^-0.9 = 8.2%. Ten times: 35% * 10^-0.9 = 4.4%.
    // On average: 65% * 1/4 for the losers, and 35% * (1 + (100^0.1 - 1) / 0.1) = 35% * 6.849 for the rest, so 0.1625 + 2.397 = 2.56.
    const rng = new Rng(7), xs = Array.from({ length: 400000 }, () => drawMultiple(rng)), part = (x: number) => xs.filter((m) => m >= x).length / xs.length;
    near(part(1), 0.35, 5e-3); near(part(5), 0.35 * 5 ** -0.9, 5e-3); near(part(10), 0.35 * 10 ** -0.9, 5e-3); expect(Math.abs(xs.reduce((a, b) => a + b, 0) / xs.length - 2.56)).toBeLessThan(0.08); expect(Math.max(...xs.slice(0, 100000))).toBeLessThanOrEqual(100);
  });
  it('gives the same funds for the same seed, and others for another', () => {
    const a = simulateFund({ companies: 25, seed: 1 }); expect(simulateFund({ companies: 25, seed: 1 })).toEqual(a); expect(simulateFund({ companies: 25, seed: 2 }).middle).not.toBe(a.middle);
    // The best company brings far more than the 4% it would if all were alike.
    expect(a.fromBest).toBeGreaterThan(0.2); expect(a.example).toHaveLength(25); near(a.example.reduce((s, x) => s + x, 0) / 25, a.middle); expect(wrong(a)).toEqual([]);
  });
  it('makes a fund with more companies less of a gamble', () => {
    const few = simulateFund({ companies: 10, seed: 3 }), lots = simulateFund({ companies: 100, seed: 3 }), width = (s: number[]) => s[Math.floor(s.length * 0.9)]! - s[Math.floor(s.length * 0.1)]!;
    expect(lots.aboveOne).toBeGreaterThan(few.aboveOne); expect(width(lots.funds)).toBeLessThan(width(few.funds));
  });
});

describe('what a young company is worth', () => {
  it('works back from the sale, as our question does', () => {
    // 5 * 10 = 50, which is 10% of 500. 10% / 60% = 16.67%. 5 / 16.67% = 30, less 5 is 25. 10^(1/7) = 1.3895.
    const v = ventureMethod({ amount: 5, exit: 500, years: 7, multiple: 10, dilution: 0.4 }); near(v.back, 50); near(v.atEnd, 0.1); near(v.now, 1 / 6); near(v.post, 30); near(v.pre, 25); near(v.yearly, 0.3895, 5e-5);
    // 50 / 800 = 6.25%, / 60% = 10.42%: 48 - 5 = 43. With 20% dilution 12.5%: 40 - 5 = 35. At 15 times 75 / 500 = 15%, / 60% = 25%: 20 - 5 = 15.
    expect(v.say).toMatch(/That comes from the \$500m sale, the 10x they want and later dilution, and from nothing the company earns today\.$/); expect(ventureMethod({ amount: 5, exit: 500, years: 7, multiple: 10 }).say).toMatch(/That comes from the \$500m sale and the 10x they want, and from nothing the company earns today\.$/);
    const pre = (more: object) => ventureMethod({ amount: 5, exit: 500, years: 7, multiple: 10, dilution: 0.4, ...more }).pre; near(pre({ exit: 800 }), 43); near(pre({ dilution: 0.2 }), 35); near(pre({ multiple: 15 }), 15);
  });
  it('scores a company against the average one', () => {
    // 30% * 125% + 25% * 150% + 15% * 100% + 10% * 75% + 10% * 80% + 5% + 5% = 37.5 + 37.5 + 15 + 7.5 + 8 + 5 + 5 = 115.5%. Times $2m = $2.31m.
    const s = scorecard(2, { Team: 1.25, 'Size of the opportunity': 1.5, Competition: 0.75, 'Marketing and sales': 0.8 }); near(s.factor, 1.155); near(s.value, 2.31); near(scorecard(2, {}).value, 2);
  });
  it('puts a multiple on recurring revenue, and shows what it takes', () => {
    // 5 * 10 = 50. 1.6^3 = 4.096, so 20.48. At 6x that is 122.88. 122.88 / 50 = 2.4576, and its cube root is 1.3495.
    const r = recurringRevenue({ arr: 5, multiple: 10, growth: 0.6, years: 3, later: 6 }); near(r.value, 50); near(r.then!.arr, 20.48); near(r.then!.value, 122.88); near(r.then!.yearly, 0.3495, 5e-5);
    // At a steady multiple the buyer earns the growth.
    near(recurringRevenue({ arr: 3, multiple: 8, growth: 0.25 }).then!.yearly, 0.25);
  });
  it('values a business that its owner runs', () => {
    // 120 + 30 + 10 + 20 + 100 + 20 = 300 thousand. A manager costs 90, so 210. Three times 300 is 900, and 900 / 210 = 4.29.
    const b = ownerRunBusiness({ profit: 0.12, tax: 0.03, interest: 0.01, da: 0.02, ownerPay: 0.1, once: 0.02, manager: 0.09, multiple: 3 }); near(b.sde, 0.3); near(b.ebitda, 0.21); near(b.value, 0.9); near(b.asEbitdaMultiple!, 4.2857, 5e-5);
    expect(ownerRunBusiness({ profit: 0.02, ownerPay: 0.05, manager: 0.09, multiple: 2 }).asEbitdaMultiple).toBeNull();
  });
});

describe('things that always hold', () => {
  it('writes sentences and sums that are right', () => {
    expect(many('funds', 200, (rng) => {
      const size = rng.step(20, 900, 10), fees = size * rng.pick([0, 0.1, 0.2]), proceeds = rng.step(0, 4, 0.1) * size, r = fundResult({ size, fees, proceeds }), out: string[] = [], failed = rng.int(0, 15), back = rng.int(1, 9), winners = rng.int(1, 3);
      if (Math.abs(r.toInvestors + r.carry - proceeds) > 1e-9) out.push('money is missing'); if (r.net > r.gross + 1e-9) out.push('net above gross');
      const amount = rng.step(0.5, 15, 0.5), exit = rng.step(100, 1500, 50), multiple = rng.pick([5, 10, 20]), dilution = rng.pick([0, 0.2, 0.35, 0.5]), v = amount * multiple < exit * (1 - dilution) * 0.9 && amount * multiple / exit / (1 - dilution) < 1 ? ventureMethod({ amount, exit, years: rng.int(3, 10), multiple, dilution }) : null;
      // Put the answer back in: the share they buy, after dilution, of the sale, is what they wanted.
      if (v && Math.abs((amount / v.post) * (1 - dilution) * exit - amount * multiple) > 1e-6) out.push('the price does not give them what they want');
      return [...out, ...wrong([r, v, fundPlan({ size, companies: rng.int(5, 40), reserves: rng.pick([0, 0.3, 0.5]) }), returnTheFund({ size, owns: rng.step(0.05, 0.3, 0.01), rounds: Array.from({ length: rng.int(0, 3) }, () => rng.step(0.1, 0.25, 0.05)), offer: rng.pick([undefined, 30, 120]) }), winnersNeeded({ size, target: 3, check: Math.min(rng.step(1, 10, 0.5), size / (failed + back + winners)), others: [{ companies: failed, multiple: 0 }, { companies: back, multiple: rng.pick([1, 1.5]) }], winners }), scorecard(rng.step(1, 9, 0.5), { Team: rng.step(0.5, 1.5, 0.05), Product: rng.step(0.5, 1.5, 0.05), Other: rng.pick([1, 1.2]) }), recurringRevenue({ arr: rng.step(0.5, 40, 0.5), multiple: rng.step(3, 20, 0.5), growth: rng.pick([undefined, 0, 0.2, 0.55]), years: rng.int(1, 7), later: rng.step(2, 9, 0.5) }), ownerRunBusiness({ profit: rng.step(0.05, 0.6, 0.01), tax: rng.pick([0, 0.04]), interest: rng.pick([0, 0.01]), da: 0.02, ownerPay: rng.step(0.05, 0.3, 0.01), once: rng.pick([0, 0.015]), manager: rng.step(0.05, 0.2, 0.01), multiple: rng.step(1.5, 4, 0.25) })])];
    })).toEqual([]);
  });
  it('says what is wrong', () => {
    expect(complaint(() => ventureMethod({ amount: 50, exit: 100, years: 5, multiple: 10 }))).toMatch(/whole company/); expect(complaint(() => scorecard(2, { Luck: 1 }))).toMatch(/names on the list/); expect(complaint(() => ownerRunBusiness({ profit: -1, ownerPay: 0.1, manager: 0.1, multiple: 2 }))).toMatch(/no money for its owner/);
    expect(complaint(() => fundPlan({ size: 0, companies: 1 }))).toMatch(/some money/); expect(complaint(() => returnTheFund({ size: 100, owns: 0, rounds: [] }))).toMatch(/own a part/); expect(complaint(() => simulateFund({ companies: 0, seed: 1 }))).toMatch(/whole numbers/); expect(complaint(() => fundResult({ size: 10, fees: 10, proceeds: 5 }))).toMatch(/larger than its fees/);
  });
});
