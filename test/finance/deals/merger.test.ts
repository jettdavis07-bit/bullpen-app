/** The merger model: deals worked out by hand, the quick rules against the full model, the solvers put back in, and the words. */
import { describe, expect, it } from 'vitest';
import { range, roundTo, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { pct } from '~/finance/events/words';
import { accretionTable, bestMix, buyerShares, contribution, DIALS, highestPremium, mergerNotes, mergerSteps, QUICK_RULES, RULE_BREAKERS, runMerger, synergiesToBreakEven, valueSplit, verdict, yields, type MergerInput, type RuleId, type Side } from '~/finance/merger';
import { times } from '~/finance/tvm';
import { blockProblems } from '../../helpers/task';
import { badly, badSteps, near, shape } from './helpers';

/** The buyer earns $100m on 50m shares at $40: $2.00 a share, 20 times. The target earns $30m on 20m shares at $20. 25% more is $25, or $500m in all. */
const deal = (more: Partial<MergerInput> = {}, target: Partial<Side> = {}, buyer: Partial<Side> = {}): MergerInput => ({ buyer: { netIncome: 100, shares: 50, price: 40, ...buyer }, target: { netIncome: 30, shares: 20, price: 20, ...target }, offer: { premium: 0.25 }, mix: { stock: 1 }, cashRate: 0.04, debtRate: 0.08, ...more });
const rule = (id: RuleId) => QUICK_RULES.find((r) => r.id === id)!;
const line = (d: MergerInput, id: string, year = 1) => runMerger(d).years[year - 1].lines.find((l) => l.id === id)?.after ?? 0;

describe('one deal, paid for in different ways', () => {
  it('all stock: 12.5m new shares, and 130 over 62.5m is $2.08', () => {
    const r = runMerger(deal()), y = r.years[0];
    expect(r.price).toMatchObject({ perShare: 25, premium: 0.25, equity: 500, ev: 500 }); near(r.price.pe, 500 / 30); near(r.buyerPe, 20);
    expect(r.funding).toMatchObject({ cash: 0, debt: 0, stock: 500, newShares: 12.5, exchangeRatio: 0.625, cashPerShare: 0 }); expect(r.ownership).toEqual({ buyer: 0.8, target: 0.2 });
    near(y.eps, 2.08); near(y.alone, 2); near(y.accretion, 0.08); near(y.percent, 0.04); near(y.cashEps, 2.08);
  });
  it('all cash: 500 at 4% is 20, 15 after tax, so 115 over 50m is $2.30', () => { const y = runMerger(deal({ mix: { cash: 1 } })).years[0]; near(y.eps, 2.3); near(y.percent, 0.15); });
  it('all debt at 8%: 30 after tax, exactly what the target earns, so nothing moves', () => { const r = runMerger(deal({ mix: { debt: 1 } })); near(r.years[0].eps, 2); near(r.years[0].accretion, 0); expect(verdict(r)).toBe('EPS stays at $2.00 in year 1, so the deal breaks even.'); });
  // Cash 100 costs 3, debt 150 costs 9, stock 250 is 6.25m shares: 118 / 56.25
  it('some of each', () => { const r = runMerger(deal({ mix: { cash: 0.2, debt: 0.3, stock: 0.5 } })); near(r.years[0].netIncome, 118); near(r.shares, 56.25); near(r.years[0].eps, 118 / 56.25); near(r.funding.exchangeRatio, 0.3125); near(r.funding.cashPerShare, 12.5); });
  it('takes the offer as a premium, a price or a total', () => { for (const offer of [{ premium: 0.25 }, { perShare: 25 }, { total: 500 }]) near(runMerger(deal({ offer })).years[0].eps, 2.08); expect(runMerger(deal({ offer: { total: 500 } }, { price: undefined })).price.premium).toBeNull(); });
});

describe('everything that changes earnings', () => {
  it('phases synergies in, after tax', () => { const d = deal({ synergies: { yearly: 40, reached: [0.25, 0.5, 1] }, years: 4 }); expect([1, 2, 3, 4].map((y) => line(d, 'synergies', y))).toEqual([7.5, 15, 30, 30]); });
  // 200 over 10 years is 20 and 50 over 5 is 10. After tax 15 and 7.5, so 107.5 over 62.5m. Before the 15 of amortization, 122.5
  it('takes off amortization and depreciation, and puts amortization back for cash EPS', () => {
    const r = runMerger(deal({ writeUps: { intangibles: 200, years: 10, ppe: 50, ppeYears: 5 }, years: 6 })), y = r.years[0];
    near(y.eps, 1.72); near(y.cashEps, 1.96); near(y.percent, -0.14); near(y.cashPercent, -0.02); expect(r.years[5].lines.some((l) => l.id === 'depreciation')).toBe(false); near(r.years[5].cashEps, 2.08);
  });
  // 250 of debt at 2% is 5 of fees, 1 a year for 5 years. That and the bankers’ 10 come out of cash that earned 4%
  it('spreads financing fees, and charges for the cash that fees use', () => { const d = deal({ mix: { debt: 0.5, stock: 0.5 }, fees: { deal: 10, financing: 0.02, term: 5 }, years: 6 }); near(line(d, 'financing'), -0.75); near(line(d, 'cash'), -0.45); near(line(d, 'financing', 6), 0); near(runMerger(d).funding.fees, 15); });
  // An all-stock deal uses cash too when it has fees
  it('asks what cash was earning as soon as any of it is used, and charges nothing when it earned nothing', () => {
    const asks = 'Say what the buyer’s cash was earning, because that is what using it costs.', without = (more: Partial<MergerInput>) => () => runMerger({ ...deal(more), cashRate: undefined }); for (const more of [{ mix: { cash: 1 } }, { fees: { deal: 10 } }, { mix: { debt: 1 }, fees: { financing: 0.02 } }]) expect(without(more)).toThrow(asks); expect(without({})).not.toThrow(); expect(without({ fees: { financing: 0.02 } })).not.toThrow();
    const r = runMerger(deal({ fees: { deal: 10 }, cashRate: 0 })); near(r.years[0].eps, 2.08); expect(r.years[0].lines.map((l) => l.id)).toEqual(['buyer', 'target']); expect(r.after).toEqual({ cash: -10, debt: 0 }); expect(runMerger(deal()).after).toEqual({ cash: 0, debt: 0 });
  });
  it('replaces the target’s debt at the new rate', () => { near(line(deal({ debtRate: 0.07, refinance: { rate: 0.09 } }, { debt: 100 }), 'refinance'), 1.5); near(line(deal({ debtRate: 0.07, refinance: { rate: 0.09 } }, { debt: 100, taxRate: 0.4 }, { taxRate: 0.2 }), 'refinance'), 100 * (0.09 * 0.6 - 0.07 * 0.8)); });
  it('taxes each thing where it happens', () => { const d = deal({ mix: { cash: 1 }, synergies: { yearly: 10 }, writeUps: { intangibles: 200 } }, { taxRate: 0.3 }, { taxRate: 0.2 }); near(line(d, 'amortization'), -14); near(line(d, 'cash'), -16); near(line(d, 'synergies'), 8); });
  it('follows earnings that change by year', () => { const r = runMerger(deal({}, { netIncome: [30, 40] }, { netIncome: [100, 110, 121] })); near(r.years[2].alone, 2.42); near(r.years[2].eps, 161 / 62.5); });
  // New debt of 250 on top of 100 and 40, over 200 + 60 of EBITDA
  it('adds up debt and cash', () => { const r = runMerger(deal({ mix: { debt: 0.5, cash: 0.5 }, fees: { deal: 5 } }, { ebitda: 60, debt: 40, cash: 15 }, { ebitda: 200, debt: 100, cash: 300 })); near(r.after.debt, 390); near(r.after.cash, 60); near(r.years[0].leverage, 1.5); near(r.price.ev, 525); });
  it('still makes sense when the buyer loses money', () => { const y = runMerger(deal({}, { netIncome: 10 }, { netIncome: -50 })).years[0]; near(y.alone, -1); near(y.eps, -0.64); near(y.accretion, 0.36); expect([y.percent, y.cashPercent]).toEqual([null, null]); expect(runMerger(deal({}, {}, { netIncome: 0 })).years[0].percent).toBeNull(); near(runMerger(deal({}, { netIncome: -30 }, { netIncome: 10 })).years[0].percent, (-20 / 62.5 - 0.2) / 0.2); });
});

/**
 * One year by a longer road, sharing nothing with the engine: turn each company’s profit back into profit before tax, change that, and tax each of them again.
 * The buyer earns the synergies and pays for the money. The target carries the write-ups and is rid of its old interest.
 */
function longWay(d: MergerInput, year: number): { eps: number; cashEps: number; owed: number; cash: number; targetOwns: number; changes: number } {
  const of = (x: number | readonly number[] | undefined, otherwise = 0): number => (x === undefined ? otherwise : typeof x === 'number' ? x : x[Math.min(year, x.length) - 1]), over = (amount = 0, years = 10): number => (year <= years ? amount / years : 0);
  const { buyer: b, target: t, fees: f = {}, writeUps: w = {} } = d, [tb, tt] = [b.taxRate ?? 0.25, t.taxRate ?? 0.25], price = 'total' in d.offer ? d.offer.total : t.shares * ('perShare' in d.offer ? d.offer.perShare : t.price! * (1 + d.offer.premium));
  const lenders = d.refinance ? t.debt ?? 0 : 0, borrowed = price * (d.mix.debt ?? 0) + lenders, arranging = borrowed * (f.financing ?? 0), spent = price * (d.mix.cash ?? 0) + (f.deal ?? 0) + arranging, issued = (price * (d.mix.stock ?? 0)) / b.price;
  const mine = of(b.netIncome) / (1 - tb) + (d.synergies?.yearly ?? 0) * of(d.synergies?.reached, 1) - spent * (d.cashRate ?? 0) - borrowed * (d.debtRate ?? 0) - over(arranging, f.term ?? 7), theirs = of(t.netIncome) / (1 - tt) + lenders * (d.refinance?.rate ?? 0) - over(w.ppe, w.ppeYears);
  const each = (extra: number): number => (mine * (1 - tb) + (theirs - extra) * (1 - tt)) / (b.shares + issued);
  return { eps: each(over(w.intangibles, w.years)), cashEps: each(0), changes: mine + theirs - over(w.intangibles, w.years) - of(b.netIncome) / (1 - tb) - of(t.netIncome) / (1 - tt), owed: (b.debt ?? 0) + (t.debt ?? 0) - lenders + borrowed, cash: (b.cash ?? 0) + (t.cash ?? 0) - spent, targetOwns: issued / (b.shares + issued) };
}
/** Everything switched on now and then: losses, two tax rates, every kind of money, and lives that end before the last year. */
function anyDeal(rng: Rng): MergerInput {
  const a = rng.pick([0, rng.next()]), b = rng.pick([0, 1, rng.next()]) * (1 - a), some = (lo: number, hi: number) => (rng.chance(0.5) ? rng.float(lo, hi) : Array.from({ length: rng.int(1, 4) }, () => rng.float(lo, hi)));
  const side = (size: number): Side & { price: number } => ({ netIncome: some(-0.2 * size, size), shares: rng.float(5, 300), price: rng.float(4, 120), taxRate: rng.float(0.1, 0.4), debt: rng.float(0, 2 * size), cash: rng.float(0, size), ebitda: rng.float(size, 3 * size) });
  return {
    buyer: side(400), target: side(100), offer: rng.pick([{ premium: rng.float(-0.1, 0.7) }, { perShare: rng.float(5, 90) }, { total: rng.float(50, 3000) }]), mix: { cash: a, debt: b, stock: 1 - a - b }, cashRate: rng.float(0, 0.06), debtRate: rng.float(0.03, 0.12), years: 5,
    ...(rng.chance(0.6) ? { fees: { deal: rng.float(0, 30), financing: rng.float(0, 0.04), term: rng.int(2, 8) } } : {}), ...(rng.chance(0.6) ? { synergies: { yearly: rng.float(-10, 80), ...(rng.chance(0.7) ? { reached: [0.3, 0.7, 1] } : {}) } } : {}),
    ...(rng.chance(0.6) ? { writeUps: { intangibles: rng.float(0, 400), years: rng.int(2, 12), ppe: rng.float(-50, 150), ppeYears: rng.int(2, 15) } } : {}), ...(rng.chance(0.4) ? { refinance: { rate: rng.float(0.03, 0.12) } } : {}),
  };
}
describe('a second model, written another way', () => {
  it('agrees on 500 random deals, in each of five years', () => {
    for (let i = 0; i < 500; i++) {
      const d = anyDeal(new Rng(`merger ${i}`)), r = runMerger(d);
      for (const y of r.years) { const w = longWay(d, y.year), at = `deal ${i}, year ${y.year}`; for (const [a, b] of [[y.eps, w.eps], [y.cashEps, w.cashEps], [sum(y.lines.slice(2).map((l) => l.before)), w.changes], [r.after.debt, w.owed], [r.after.cash, w.cash], [r.ownership.target, w.targetOwns]]) expect(Math.abs(a - b), at).toBeLessThan(1e-8); }
    }
  });
});

describe('a deal of any size', () => {
  const full = deal({ mix: { cash: 0.2, debt: 0.3, stock: 0.5 }, synergies: { yearly: 20, reached: [0.5, 1] }, writeUps: { intangibles: 100, ppe: 40, ppeYears: 8 }, fees: { deal: 10, financing: 0.02 }, refinance: { rate: 0.09 } }, { debt: 100, cash: 20, ebitda: 60, revenue: 300 }, { debt: 150, cash: 400, ebitda: 200, revenue: 900 });
  const K = 1000, side = (s: Side): Side => ({ ...s, netIncome: (s.netIncome as number) / K, shares: s.shares / K, debt: s.debt! / K, cash: s.cash! / K, ebitda: (s.ebitda as number) / K, revenue: (s.revenue as number) / K });
  const tiny: MergerInput = { ...full, buyer: side(full.buyer) as MergerInput['buyer'], target: side(full.target), synergies: { yearly: 20 / K, reached: [0.5, 1] }, writeUps: { intangibles: 100 / K, ppe: 40 / K, ppeYears: 8 }, fees: { deal: 10 / K, financing: 0.02 } };
  it('gives the same EPS for companies a thousandth of the size, in the same words', () => {
    const a = runMerger(full), b = runMerger(tiny), money = (x: object, y: object) => { for (const [k, v] of Object.entries(x)) if (k !== 'exchangeRatio' && k !== 'cashPerShare') near((y as Record<string, number>)[k] * K, v as number); };
    a.years.forEach((y, i) => { const z = b.years[i]; for (const k of ['eps', 'alone', 'percent', 'cashEps', 'cashPercent', 'leverage'] as const) near(z[k], y[k]!, 1e-9); expect(z.lines.map((l) => l.id)).toEqual(y.lines.map((l) => l.id)); y.lines.forEach((l, k) => { near(z.lines[k].before * K, l.before); near(z.lines[k].after * K, l.after); }); });
    money(a.funding, b.funding); money(a.after, b.after); near(b.funding.exchangeRatio, a.funding.exchangeRatio); near(b.price.pe, a.price.pe!); near(b.ownership.target, a.ownership.target);
    expect(mergerSteps(b).map((s) => [s.label, shape(s.say), shape(s.math ?? '')])).toEqual(mergerSteps(a).map((s) => [s.label, shape(s.say), shape(s.math ?? '')])); expect(contribution(b).map((x) => [x.metric, x.share.toFixed(9), x.fair!.toFixed(9)])).toEqual(contribution(a).map((x) => [x.metric, x.share.toFixed(9), x.fair!.toFixed(9)]));
    const [v, w] = [valueSplit(a, 0.1), valueSplit(b, 0.1)]; near(w.buyer * K, v.buyer); expect(shape(w.say)).toBe(shape(v.say)); expect(accretionTable(tiny)).toMatchObject({ title: accretionTable(full).title, unit: 'pct' }); near(highestPremium(tiny)!.premium, highestPremium(full)!.premium!); near(synergiesToBreakEven(tiny).needed * K, synergiesToBreakEven(full).needed);
  });
  // Together they have 260 of EBITDA and owe 250, so 0.5x is broken already. The buyer has 400 of cash and pays 12 of fees: it cannot keep 410, and keeping 387 leaves 1, which pays the fee on 50 of new debt
  it('finds the same way to pay for them, in the same words', () => {
    for (const [maxLeverage, minCash] of [[3, 50], [3, 0], [3, 410], [2.5, 387], [0.5, 50]]) { const [p, q] = [bestMix(full, { maxLeverage, minCash }), bestMix(tiny, { maxLeverage, minCash: minCash / K })]; for (const k of ['cash', 'debt', 'stock'] as const) near(q.mix[k], p.mix[k]); expect(shape(q.say)).toBe(shape(p.say)); expect(q.tried.length).toBe(p.tried.length); }
  });
  // A hundred shares for each one, at a hundredth of the price: $0.40 and $0.20
  it('does not mind a stock split', () => {
    const split = <T extends Side>(s: T): T => ({ ...s, shares: s.shares * 100, price: s.price! / 100 }), a = runMerger(full), b = runMerger({ ...full, buyer: split(full.buyer), target: split(full.target) });
    a.years.forEach((y, i) => { near(b.years[i].eps * 100, y.eps); near(b.years[i].percent, y.percent!); }); near(b.price.premium, 0.25); near(b.price.equity, 500); near(b.funding.exchangeRatio, a.funding.exchangeRatio); near(b.ownership.target, a.ownership.target);
  });
  it('takes both P/Es, and what each side brings, from the first year', () => { const r = runMerger(deal({}, { netIncome: [30, 90], ebitda: [50, 150] }, { netIncome: [100, 200], ebitda: [200, 400] })); near(r.price.pe, 500 / 30); near(r.buyerPe, 20); expect(contribution(r).map((x) => [x.metric, x.buyer, x.target])).toEqual([['EBITDA', 200, 50], ['Net income', 100, 30], ['Market value', 2000, 400]]); });
  it('keeps the target’s line when it earns nothing, and has no P/E for it', () => { for (const netIncome of [0, -5]) { const r = runMerger(deal({}, { netIncome })); expect(r.price.pe).toBeNull(); expect(r.years[0].lines.map((l) => l.id)).toEqual(['buyer', 'target']); } expect(runMerger(deal({}, {}, { netIncome: 0 })).buyerPe).toBeNull(); });
  // The same 8% before and after, but interest saves 40% of tax at the target and 20% at the buyer: 100 * 0.08 * (0.6 - 0.8)
  // 8 * 80% against 8 * 60%
  it('counts a refinancing that only moves the tax', () => { const d = deal({ refinance: { rate: 0.08 } }, { debt: 100, taxRate: 0.4 }, { taxRate: 0.2 }); near(line(d, 'refinance'), -1.6); expect(mergerSteps(runMerger(d)).find((s) => s.label === 'Target’s debt at a new rate')!.say).toBe('The target’s $100m of debt is replaced at 8%, the rate it had. The target deducted the interest at a tax rate of 40%, and the buyer deducts it at 20%. After tax that costs $1.6m more a year.'); });
  // Interest at 8% that saves 40% of tax costs the target 4.8%, and so does interest at 6% that saves the buyer 20%
  it('says so when a refinancing changes nothing after tax', () => expect(mergerSteps(runMerger(deal({ debtRate: 0.06, refinance: { rate: 0.08 } }, { debt: 100, taxRate: 0.4 }, { taxRate: 0.2 }))).find((x) => x.label === 'Target’s debt at a new rate')!.say).toBe('The target’s $100m of debt is replaced at 6%, after costing 8%. The target deducted the interest at a tax rate of 40%, and the buyer deducts it at 20%. After tax that makes no difference.'));
  // 5 before. 8 * 75% is 6 after. The other way around 5 * 75% is 3.75, and then 8
  it('says so when one of the two pays no tax', () => {
    const told = (target: Partial<Side>, buyer: Partial<Side>) => { const s = mergerSteps(runMerger(deal({ refinance: { rate: 0.05 } }, { debt: 100, ...target }, buyer))).find((x) => x.label === 'Target’s debt at a new rate')!; return [roundTo(s.value, 9), s.say]; };
    expect(told({ taxRate: 0 }, {})).toEqual([-1, 'The target’s $100m of debt is replaced at 8%, after costing 5%. The target paid no tax, so its interest saved it none. The buyer deducts it at 25%. After tax that costs $1m more a year.']);
    expect(told({}, { taxRate: 0 })).toEqual([-4.25, 'The target’s $100m of debt is replaced at 8%, after costing 5%. The target deducted the interest at a tax rate of 25%. The buyer pays no tax, so it has nothing to deduct it from. After tax that costs $4.25m more a year.']);
    expect(told({ taxRate: 0 }, { taxRate: 0 })).toEqual([-3, 'The target’s $100m of debt is replaced at 8%, after costing 5%. That costs $3m more a year.']);
  });
  // $40m that cost 9% now costs 8%: 0.4 before tax, 0.3 after. $10m of cash is $0.50 for each of 20m shares, and the other 490 are 12.25m shares at $40. At 8.1% the 500 cost 30.375 after tax, 0.375 more than the target earns
  it('has words for amounts under a million, and under a dollar', () => {
    expect(mergerSteps(runMerger(deal({ refinance: { rate: 0.09 } }, { debt: 40 }))).find((x) => x.label === 'Target’s debt at a new rate')!.say).toBe('The target’s $40m of debt is replaced at 8%, after costing 9%. After tax that saves $0.3m a year.');
    expect(mergerSteps(runMerger(deal({ mix: { cash: 0.02, stock: 0.98 } })))[3].say).toBe('At the buyer’s price of $40.00, $490m is 12.25m new shares. Each target share gets 0.6125 of a buyer share and $0.50 in cash.'); expect(synergiesToBreakEven(deal({ mix: { debt: 1 }, debtRate: 0.081 })).say).toBe('It takes $0.5m of synergies before tax to keep EPS where it is in year 1.');
  });
  it('refinances nothing when there is nothing to refinance, and knows no leverage without both EBITDAs', () => { expect(runMerger(deal({ refinance: { rate: 0.09 }, fees: { financing: 0.02 } })).funding).toMatchObject({ refinanced: 0, fees: 0 }); expect(runMerger(deal({}, {}, { ebitda: 200 })).years[0].leverage).toBeNull(); expect(runMerger(deal({}, { ebitda: 60 })).years[0].leverage).toBeNull(); });
});

/** Amounts that meet exactly on paper can miss each other by a hair in binary. The answer has to be the one on paper. */
describe('landing exactly on a line', () => {
  const ids = (d: MergerInput) => mergerNotes(runMerger(d)).map((n) => n.id);
  it('counts a part of the price that is worked out as what is left, and is nothing, as nothing', () => {
    for (let c = 0; c <= 10; c++) for (let b = 0; b + c <= 10; b++) {
      const mix = { cash: c / 10, debt: b / 10, stock: 1 - c / 10 - b / 10 }, d = deal({ mix }), r = runMerger(d), used = [c, b, 10 - b - c].map((x) => x > 0), kinds = used.filter(Boolean).length;
      expect([r.funding.cash, r.funding.debt, r.funding.newShares].map((x) => x !== 0)).toEqual(used); expect(mergerSteps(r).some((s) => s.label === 'New shares')).toBe(used[2]); expect(rule('blend').test(d).say.startsWith('The money costs')).toBe(kinds === 1); expect(rule('yield').test(d).against === null).toBe(kinds > 1);
    }
  });
  it('sees the vote at 20%, no control at exactly half, and no warning at 4x', () => {
    for (let n = 10; n <= 200; n += 5) for (let price = 10; price <= 60; price += 5) {
      const pays = (part: number) => deal({ offer: { perShare: price } }, { shares: (n * part * 40) / price }, { shares: n }); expect(ids(pays(0.2)), `${n}m at $${price}`).toEqual(['vote']); expect(ids(pays(0.199))).toEqual([]); expect(ids(pays(1))).toEqual(['vote']); expect(ids(pays(1.001))).toEqual(['control', 'vote']);
      expect(ids(deal({ mix: { debt: 1 }, offer: { total: n * 4.1 } }, { ebitda: n * 0.1 }, { ebitda: n * 0.925, cash: 0 }))).toEqual([]);
    }
  });
  // Bought at the buyer’s own P/E of 20, with synergies that pay for the amortization and not a cent more
  it('knows a deal that breaks even, whatever its size', () => {
    for (let n = 1; n <= 200; n++) {
      const even = deal({ offer: { total: 20 * 0.3 * n }, writeUps: { intangibles: 0.7 * n, years: 7 }, synergies: { yearly: 0.1 * n } }, { netIncome: [0.3 * n, 0.3 * n, 0.4 * n] }, { netIncome: n, shares: n / 2 }), r = runMerger(even); near(r.years[0].accretion, 0, 1e-9); expect(verdict(r)).toBe('EPS stays at $2.00 in year 1, so the deal breaks even.');
      expect(ids(even)).toEqual(['vote']); expect(synergiesToBreakEven({ ...even, synergies: undefined, writeUps: undefined }).say).toBe('The deal breaks even in year 1 without any synergies.'); expect(rule('pe').test(even).accretive).toBeNull();
      // Cash and debt that both cost what the target earns
      expect(rule('yield').test(deal({ mix: { cash: 0.3, debt: 0.7 }, cashRate: 0.08, offer: { total: (0.3 * n) / 0.06 } }, { netIncome: 0.3 * n })).accretive).toBeNull();
    }
  });
  it('has words for no premium at all', () => { expect(valueSplit(runMerger(deal({ offer: { premium: 0 } })), 0.1).say).toBe('There are no synergies, and there is no premium. The buyer’s shareholders end up where they were.'); });
});

describe('the quick rules', () => {
  it('compares two P/Es', () => { expect(rule('pe').test(deal())).toMatchObject({ accretive: true, say: 'The buyer trades at 20x and pays 16.7x, so an all-stock deal is accretive.' }); expect(rule('pe').test(deal({ offer: { premium: 1 } })).accretive).toBe(false); expect(rule('pe').test(deal({ offer: { perShare: 30 } }))).toMatchObject({ accretive: null, say: 'Both P/Es are 20x, so EPS does not move.' }); });
  it('writes close numbers so that they can be told apart', () => { expect(rule('pe').test(deal({ offer: { total: 599.7 } })).say).toBe('The buyer trades at 20x and pays 19.99x, so an all-stock deal is accretive.'); expect(rule('blend').test(deal({ offer: { total: 599.9 } })).say).toBe('The money costs 5%, and the target earns 5.001% on its price. So the deal is accretive.'); expect(rule('pe').test(deal({ offer: { total: 599.99 } })).say).toBe('The buyer trades at 20x and pays 19.9997x, so an all-stock deal is accretive.'); expect(rule('yield').test(deal({ offer: { total: 600.01 } })).say).toBe('The target earns 4.9999% on its price, and stock costs 5% after tax. So the deal is dilutive.'); });
  it('goes by earnings in the first year when they change', () => expect(yields(deal({}, { netIncome: [30, 40] }, { netIncome: [100, 120] }))).toEqual(yields(deal())));
  it('compares a yield of 6% with 3% for cash, 6% for debt and 5% for stock', () => { const y = yields(deal()); near(y.target, 0.06); near(y.cash, 0.03); near(y.debt, 0.06); near(y.stock, 0.05); expect(yields(deal({ cashRate: undefined, debtRate: undefined }))).toMatchObject({ cash: 0, debt: 0, blend: 0.05 }); expect(rule('yield').test(deal({ mix: { cash: 1 } })).accretive).toBe(true); expect(rule('yield').test(deal({ mix: { cash: 0.5, debt: 0.5 }, debtRate: 0.1 }))).toMatchObject({ accretive: null }); });
  it('blends: 20% at 3%, 30% at 6% and 50% at 5% is 4.9%', () => { const a = rule('blend').test(deal({ mix: { cash: 0.2, debt: 0.3, stock: 0.5 } })); near(a.against, 0.049); expect(a.say).toBe('20% cash at 3%, 30% debt at 6%, and 50% stock at 5% average 4.9%, and the target earns 6% on its price. So the deal is accretive.'); });
  /** Anything the rules allow: two companies that make money, any price, any mix, and nothing else going on. */
  const simple = (rng: Rng, mix: MergerInput['mix']): MergerInput => ({ buyer: { netIncome: rng.float(5, 900), shares: rng.float(5, 800), price: rng.float(4, 200), taxRate: rng.float(0.1, 0.4) }, target: { netIncome: rng.float(1, 400), shares: rng.float(1, 300), price: rng.float(2, 150) }, offer: { premium: rng.float(-0.1, 0.8) }, mix, cashRate: rng.float(0.005, 0.06), debtRate: rng.float(0.02, 0.14) });
  it('agrees with the full model every time in 1,000 random deals with any mix', () => {
    const rng = new Rng('blend'), seen = { up: 0, down: 0 };
    for (let i = 0; i < 1000; i++) { const a = rng.next(), b = rng.next() * (1 - a), d = simple(rng, { cash: a, debt: b, stock: 1 - a - b }), up = runMerger(d).years[0].accretion > 0; expect(rule('blend').test(d).accretive).toBe(up); seen[up ? 'up' : 'down']++; const y = rule('yield').test(d).accretive; if (y !== null) expect(y).toBe(up); }
    expect(Math.min(seen.up, seen.down)).toBeGreaterThan(100);
  });
  it('agrees when there is only one kind of money, 900 times', () => { const rng = new Rng('one'); for (let i = 0; i < 900; i++) { const kind = (['cash', 'debt', 'stock'] as const)[i % 3], d = simple(rng, { [kind]: 1 }), up = runMerger(d).years[0].accretion > 0; expect(rule('yield').test(d).accretive).toBe(up); if (kind === 'stock') expect(rule('pe').test(d).accretive).toBe(up); } });
  it('will not judge a company that makes no money by its P/E', () => { const none = { accretive: null, say: 'One of the companies makes no money, so its P/E means nothing. Compare earnings with the price in place of the P/Es.' }; for (const netIncome of [0, -10]) { expect(rule('pe').test(deal({}, { netIncome }))).toMatchObject({ ...none, target: null, against: 20 }); expect(rule('pe').test(deal({}, {}, { netIncome }))).toMatchObject({ ...none, against: null }); } });
  // The target earns 6% on its price. Cash at 4% costs 3%, debt at 10% costs 7.5%
  it('says what each answer is', () => {
    const says = (id: RuleId, d: MergerInput) => { const a = rule(id).test(d); return [a.accretive, a.say]; }, between = deal({ mix: { cash: 0.5, debt: 0.5 }, debtRate: 0.1 });
    expect(says('yield', deal({ mix: { cash: 1 } }))).toEqual([true, 'The target earns 6% on its price, and cash costs 3% after tax. So the deal is accretive.']); expect(says('yield', deal({ mix: { debt: 1 }, debtRate: 0.1 }))).toEqual([false, 'The target earns 6% on its price, and debt costs 7.5% after tax. So the deal is dilutive.']);
    expect(says('yield', deal({ mix: { debt: 1 } }))).toEqual([null, 'The target earns 6% on its price, and debt costs 6% after tax. They are the same, so EPS does not move.']); expect(says('yield', between)).toEqual([null, 'The target earns 6% on its price, and cash costs 3% and debt costs 7.5% after tax. The yield is between the two ends, so it takes the weighted average to tell.']);
    expect(says('yield', deal({ mix: { cash: 0.5, stock: 0.5 } }))).toEqual([true, 'The target earns 6% on its price, and cash costs 3% and stock costs 5% after tax. So the deal is accretive.']); expect(says('yield', { ...between, offer: { premium: 4 } })).toEqual([false, 'The target earns 1.5% on its price, and cash costs 3% and debt costs 7.5% after tax. So the deal is dilutive.']);
    // At one end of the range the average is already on the other side: 3% against 3% and 7.5%, then 7.5% against the same two
    expect(says('yield', { ...between, offer: { premium: 1.5 } })).toEqual([false, 'The target earns 3% on its price, and cash costs 3% and debt costs 7.5% after tax. Their average is higher than what it earns, so the deal is dilutive.']); expect(says('yield', { ...between, offer: { premium: 0 } })).toEqual([true, 'The target earns 7.5% on its price, and cash costs 3% and debt costs 7.5% after tax. Their average is lower than what it earns, so the deal is accretive.']);
    for (const premium of [1.5, 0]) { const d = { ...between, offer: { premium } }; expect(rule('yield').test(d).accretive).toBe(runMerger(d).years[0].accretion > 0); }
    expect(says('yield', deal({ mix: { cash: 0.5, debt: 0.5 }, cashRate: 0.08 }))).toEqual([null, 'The target earns 6% on its price, and cash costs 6% and debt costs 6% after tax. They are the same, so EPS does not move.']); expect(says('yield', deal({ mix: { cash: 0.5, debt: 0.5 }, cashRate: 0.1, debtRate: 0.1 }))[0]).toBe(false);
    // What the buyer was not told costs nothing only as long as the deal does not use it. The first rule is about an all-stock deal, so it never needs a rate
    for (const id of ['yield', 'blend'] as const) { expect(() => says(id, deal({ mix: { cash: 1 }, cashRate: undefined }))).toThrow('Say what the buyer’s cash was earning, because that is what using it costs.'); expect(() => says(id, deal({ mix: { debt: 1 }, debtRate: undefined }))).toThrow('Say what the new debt costs.'); expect(says(id, deal({ cashRate: undefined, debtRate: undefined }))[0]).toBe(true); }
    expect(says('pe', deal({ mix: { cash: 1 }, cashRate: undefined }))[0]).toBe(true);
    expect(says('blend', between)).toEqual([true, '50% cash at 3% and 50% debt at 7.5% average 5.25%, and the target earns 6% on its price. So the deal is accretive.']); expect(says('blend', deal({ mix: { debt: 1 } }))).toEqual([null, 'The money costs 6%, and the target earns 6% on its price. They are the same, so EPS does not move.']); expect(says('blend', deal({ mix: { cash: 1 }, cashRate: 0.12 }))).toEqual([false, 'The money costs 9%, and the target earns 6% on its price. So the deal is dilutive.']);
    expect(says('pe', deal({ offer: { premium: 1 } }))).toEqual([false, 'The buyer trades at 20x and pays 26.7x, so an all-stock deal is dilutive.']);
  });
  it('shows deals where each rule is wrong', () => { for (const b of RULE_BREAKERS) { const r = runMerger({ ...b.input, years: 5 }), says = rule(b.rule).test(b.input).accretive; expect(says, b.name).not.toBe(r.years[b.year - 1].accretion > 0); } });
  // The numbers in these sentences are typed in, so they have to be the ones the model gives
  it('explains them with the numbers of the deal', () => {
    const of = (name: string) => { const b = RULE_BREAKERS.find((x) => x.name === name)!, r = runMerger(b.input); return { say: b.say, trades: `trades at ${times(r.buyerPe!)}`, pays: `pays ${times(roundTo(r.price.pe ?? 0, 1))}`, y: yields(b.input) }; };
    for (const name of ['Amortization', 'Synergies', 'Growth']) { const { say, trades, pays } = of(name); expect(say).toContain(trades); expect(say).toContain(pays); }
    expect(of('Growth').say).toMatch(/in year 1 it is\. .* by year 3 the deal is accretive\.$/); expect(of('A loss').say).toContain('A negative number is below 20'); const fees = of('Fees'); expect(fees.say).toContain(`The debt costs ${pct(fees.y.debt)} after tax and the target earns ${pct(fees.y.target)} on its price`);
  });
  it('names the first year in which the two disagree', () => { for (const b of RULE_BREAKERS) { const says = rule(b.rule).test(b.input).accretive, { years } = runMerger({ ...b.input, years: 5 }); expect(years.find((y) => y.accretion > 0 !== says)?.year, b.name).toBe(b.year); } });
  it('is right again once the thing that broke the rule is gone', () => { for (const b of RULE_BREAKERS.filter((x) => x.name !== 'A loss')) { const { synergies: _s, writeUps: _w, fees: _f, ...rest } = b.input; expect(rule(b.rule).test(rest).accretive, b.name).toBe(runMerger(rest).years[0].accretion > 0); } });
});

describe('turned around', () => {
  // At $40 a share, 130 over 70m shares is short of $2.00 by 10 after tax, which is 13.33 before
  it('finds the synergies that break even', () => { const a = synergiesToBreakEven(deal({ offer: { premium: 1 } })); near(a.needed, 40 / 3); near(a.extra, 40 / 3); const b = synergiesToBreakEven(deal({ offer: { premium: 1 }, synergies: { yearly: 5 } })); near(b.needed, 40 / 3); near(b.extra, 25 / 3); near(synergiesToBreakEven(deal()).needed, -20 / 3); });
  // All stock: 20 times 30 is 600. All debt: 30 over 6% is 500. All cash: 30 over 3% is 1,000
  it.each([['stock', 600, 0.5], ['debt', 500, 0.25], ['cash', 1000, 1.5]] as const)('finds the highest premium paid in %s', (kind, total, premium) => { const a = highestPremium(deal({ mix: { [kind]: 1 } }))!; near(a.total, total, 1e-6); near(a.premium, premium, 1e-8); });
  // In stock the buyer can pay 20 times what the target earns, for 20m shares that trade at $20
  it('says the highest price next to the market price, when there is one', () => {
    const said = (netIncome: number, more: Partial<Side> = {}) => highestPremium(deal({ offer: { total: 500 } }, { netIncome, ...more }))!.say;
    expect([said(30), said(20), said(10), said(30, { price: undefined })]).toEqual(['$30.00 a share, a premium of 50%', '$20.00 a share, the market price', '$10.00 a share, 50% below the market price', '$30.00 a share, $600m in all'].map((x) => `The buyer can pay up to ${x}, before the deal is dilutive in year 1.`));
    // Three shares at $18.10 are 54.300000000000004 in binary, and a third of that is a hair below $18.10
    for (let price = 10; price <= 60; price += 0.1) { const r = runMerger(deal({ offer: { total: 3 * price } }, { shares: 3, price })); expect(r.price.premium).toBe(0); expect(mergerSteps(r)[0].say).toContain(' With a premium of 0%, '); }
  });
  it('puts both answers back into the model', () => {
    const rng = new Rng('back');
    for (let i = 0; i < 300; i++) {
      const a = rng.next(), d = deal({ mix: { cash: a, stock: 1 - a }, offer: { premium: rng.float(0, 0.6) }, writeUps: { intangibles: rng.float(0, 100) }, fees: { deal: 5 }, synergies: { yearly: rng.float(0, 30), reached: [0.5, 1] } }, { netIncome: rng.float(5, 60) }), year = rng.int(1, 3);
      const s = synergiesToBreakEven(d, year), part = year === 1 ? 0.5 : 1; near(runMerger({ ...d, synergies: { yearly: s.needed / part, reached: [0.5, 1] } }).years[year - 1].accretion, 0, 1e-9);
      const p = highestPremium(d, year); if (p) near(p.result.years[year - 1].accretion, 0, 1e-9);
    }
  });
  // By year 5 the target earns 70: 170 on 62.5m shares, where 125 is enough. And 20 times 70 is 1,400, or $70 a share
  it('answers for a year past the third as well', () => { const d = deal({}, { netIncome: [30, 40, 50, 60, 70] }); near(synergiesToBreakEven(d, 5).needed, -60); near(highestPremium(d, 5)!.perShare, 70, 1e-6); });
  it('knows when no price is low enough', () => { expect(highestPremium(deal({}, { netIncome: -5 }))).toBeNull(); expect(highestPremium(deal({ mix: { cash: 1 }, cashRate: 0 }))).toBeNull(); });
  it('pays with the best mix inside the limits, compared with trying every one', () => {
    const rng = new Rng('mix'); let stuck = 0;
    for (let i = 0; i < 90; i++) {
      const year = rng.int(1, 5), grows = rng.float(0.8, 1.6), fee = rng.pick([0, 0.02]), limit = rng.float(1, 4), d = deal({ cashRate: rng.float(0.01, 0.07), debtRate: rng.float(0.03, 0.12), fees: { deal: 10, financing: fee }, refinance: rng.chance(0.5) ? { rate: 0.05 } : undefined }, { ebitda: 60, debt: 40, netIncome: [30, 30 * grows, 30 * grows ** 2] }, { ebitda: 200, debt: rng.float(0, 700), cash: rng.float(0, 700) });
      const best = bestMix(d, { maxLeverage: limit, minCash: 30 }, year), room = Math.max(0, limit * 260 - d.buyer.debt! - 40), spare = Math.max(0, d.buyer.cash! - 10 - (d.refinance ? fee * 40 : 0) - 30), fits = (cash: number, debt: number): boolean => debt <= room + 1e-6 && cash + fee * debt <= spare + 1e-6, at = (mix: MergerInput['mix']) => runMerger({ ...d, mix, years: 5 }).years[year - 1].eps;
      expect(fits(best.result.funding.cash, best.result.funding.debt), `deal ${i}`).toBe(true); near(best.tried[0].eps, at(best.mix), 1e-12); if (room === 0 || spare === 0) stuck++;
      for (const c of range(21)) for (const b of range(21 - c)) if (fits(c * 25, b * 25)) expect(at({ cash: c / 20, debt: b / 20, stock: Math.max(0, 1 - (c + b) / 20) })).toBeLessThanOrEqual(best.tried[0].eps + 1e-9);
      expect(badly(best.say)).toEqual([]);
    }
    expect(stuck).toBeGreaterThan(5); expect(stuck).toBeLessThan(60);
  });
  // 260 of EBITDA together. Debt at 4% costs 3% after tax, the same as cash, and stock costs 5%, so stock is the last thing to pay with
  // There is enough cash for all of it, and room for as much debt. 130 less 7.5 of interest is 122.5 over 50m shares, 130 less 15 is 115, and all stock is $2.08
  // Lenders look at the EBITDA there is, and growth in later years does not help
  // Debt costs 3% after tax and stock 5%, so the buyer borrows all it may: 1x of 260
  it('goes by EBITDA in the first year', () => {
    const at = (target: Side['ebitda'], buyer: Side['ebitda']) => bestMix(deal({ debtRate: 0.04 }, { ebitda: target }, { ebitda: buyer, cash: 0 }), { maxLeverage: 1 }).mix.debt; near(at(60, 200), 260 / 500); near(at([60, 90], [200, 300]), 260 / 500);
    const needs = 'A limit on leverage needs EBITDA for both companies, and more than zero together.'; expect(() => at(60, [-60, 200])).toThrow(needs); expect(() => at([60, 300], -60)).toThrow(needs); near(at([60, -300], 200), 260 / 500); near(at(60, [200, -100]), 260 / 500);
  });
  it('tries each corner once, best first', () => expect(bestMix(deal({ cashRate: 0.02, debtRate: 0.04 }, { ebitda: 60 }, { ebitda: 200, cash: 1000 }), { maxLeverage: 2 }).tried.map(({ mix, eps }) => [mix.cash, mix.debt, mix.stock, roundTo(eps, 9)])).toEqual([[1, 0, 0, 2.45], [0, 1, 0, 2.3], [0, 0, 1, 2.08]]));
  // Cash and debt both cost 5%, 3.75% after tax, so 130 less 18.75 is 111.25 over 50m shares whichever pays
  it('names every way of paying that gives the same', () => {
    const at = (cash: number, limits: { maxLeverage: number; minCash?: number }, cashRate = 0.05) => bestMix(deal({ cashRate, debtRate: 0.05 }, { ebitda: 60, debt: 50 }, { ebitda: 200, debt: 100, cash }), limits), tie = at(600, { maxLeverage: 3, minCash: 50 }); near(tie.result.years[0].eps, 2.225);
    expect(tie.say).toBe('Paying with 100% cash gives the highest EPS, $2.23 in year 1, inside a limit of 3x EBITDA of debt and with at least $50m of cash left. Paying with 100% debt gives the same, and so does anything in between.');
    // 2x of 260 less the 150 that is owed leaves 370 to borrow, and 250 of the 300 may be spent
    expect(at(300, { maxLeverage: 2, minCash: 50 }).say).toMatch(/^Paying with 26% cash and 74% debt gives the highest EPS, \$2\.23 .* Paying with 50% cash and 50% debt gives the same, and so does anything in between\.$/);
    expect(at(50.1, { maxLeverage: 5, minCash: 50 }, 0.02).say).toMatch(/^Paying with 100% debt gives the highest EPS/); // $0.1m of the $500m is cash, too little to name
  });
  it('says which limit is in the way, and never claims to be inside one that is already broken', () => {
    const at = (buyer: Partial<Side>, limits: { maxLeverage: number; minCash?: number }, more: Partial<MergerInput> = {}) => bestMix(deal({ debtRate: 0.04, ...more }, { ebitda: 60 }, { ebitda: 200, ...buyer }), limits).say;
    // 200 at 1.5% and 300 at 3%: 118 over 50m
    expect(at({ cash: 250 }, { maxLeverage: 2, minCash: 50 }, { cashRate: 0.02 })).toBe('Paying with 40% cash and 60% debt gives the highest EPS, $2.36 in year 1, inside a limit of 2x EBITDA of debt and with at least $50m of cash left.');
    // 600 is owed and 2x would be 520. Cash pays 150 of the 500: 125.5 over 58.75m
    expect(at({ debt: 600, cash: 150 }, { maxLeverage: 2 })).toBe('The two companies already owe more than 2x EBITDA, so there is no room for new debt. Paying with 30% cash and 70% stock gives the highest EPS, $2.14 in year 1.');
    // 260 of debt: 122.2 over 56m. Fees of 10 cost another 0.3
    expect(at({ cash: 40 }, { maxLeverage: 1, minCash: 50 })).toBe('The buyer has less than $50m of cash, so none of it can go into the price. Paying with 52% debt and 48% stock gives the highest EPS, $2.18 in year 1, inside a limit of 1x EBITDA of debt.');
    expect(at({ cash: 55 }, { maxLeverage: 1, minCash: 50 }, { fees: { deal: 10 } })).toBe('The buyer has less than $50m of cash once the fees are paid, so none of it can go into the price. Paying with 52% debt and 48% stock gives the highest EPS, $2.18 in year 1, inside a limit of 1x EBITDA of debt.');
    expect(at({ cash: 5 }, { maxLeverage: 1 }, { fees: { deal: 10 } })).toBe('The buyer does not have the cash to pay the fees. Paying with 52% debt and 48% stock gives the highest EPS, $2.18 in year 1, inside a limit of 1x EBITDA of debt.');
    // 2% of 200 is all the cash there is: 130 less 6 of interest, 0.43 of fees and 0.12 on the cash, over 57.5m
    expect(at({ cash: 4 }, { maxLeverage: 2 }, { fees: { financing: 0.02 } })).toBe('There is only enough cash to pay the fees on $200m of new debt. Paying with 40% debt and 60% stock gives the highest EPS, $2.15 in year 1, inside a limit of 2x EBITDA of debt.');
    expect(at({}, { maxLeverage: 1, minCash: 50 })).toBe('The buyer has less than $50m of cash, so none of it can go into the price. Paying with 52% debt and 48% stock gives the highest EPS, $2.18 in year 1, inside a limit of 1x EBITDA of debt.');
    // The target owes nothing, so refinancing costs no fee, and the buyer has exactly what it wants to keep
    expect(at({ cash: 50 }, { maxLeverage: 2, minCash: 50 }, { fees: { financing: 0.02 }, refinance: { rate: 0.05 } })).toBe('There is no cash to pay the fees on new debt. Paying with 100% stock gives the highest EPS, $2.08 in year 1, inside a limit of 2x EBITDA of debt and with at least $50m of cash left.');
    expect(at({}, { maxLeverage: 2 }, { fees: { financing: 0.02 } })).toBe('There is no cash to pay the fees on new debt. Paying with 100% stock gives the highest EPS, $2.08 in year 1, inside a limit of 2x EBITDA of debt.');
  });
  it('asks for what it needs', () => { for (const ebitda of [undefined, -200, -60]) expect(() => bestMix(deal({}, { ebitda: 60 }, { ebitda }), { maxLeverage: 3 })).toThrow('A limit on leverage needs EBITDA for both companies, and more than zero together.'); for (const less of [{ cashRate: undefined }, { debtRate: undefined }]) expect(() => bestMix(deal(less, { ebitda: 60 }, { ebitda: 200 }), { maxLeverage: 3 })).toThrow('Say what the cash was earning and what new debt costs, so that they can be compared.'); });
});

describe('tables', () => {
  it('shows premium against stock, and matches the model', () => { const t = accretionTable(deal()); expect(t.cols).toEqual([0, 0.25, 0.5, 0.75, 1]); expect(t.rows).toEqual([0.05, 0.15, 0.25, 0.35, 0.45]); expect(t.at).toEqual([2, 4]); near(t.values[2][4], 0.04); near(t.values[2][0], 0); expect(blockProblems({ type: 'chart', chart: t }, 'table')).toEqual([]); });
  it('turns each dial to where it is told', () => { for (const dial of Object.values(DIALS)) near(dial.get(dial.set(deal({ mix: { cash: 0.5, debt: 0.5 } }), 0.4)), 0.4); expect(Object.values(DIALS.stock.set(deal({ mix: { cash: 0.3, debt: 0.1, stock: 0.6 } }), 0.2).mix).map((x) => Math.round(x! * 1e9) / 1e9)).toEqual([0.2, 0.6, 0.2]); expect(DIALS.stock.set(deal(), 0.4).mix).toEqual({ stock: 0.4, cash: 0, debt: 0.6 }); });
  it('splits what is not stock the way it was split before', () => { const mix = (m: MergerInput['mix']) => DIALS.stock.set(deal({ mix: m }), 0.4).mix; expect(mix({ cash: 1 })).toEqual({ stock: 0.4, cash: 0.6, debt: 0 }); expect(mix({ debt: 1 })).toEqual({ stock: 0.4, cash: 0, debt: 0.6 }); expect(mix({ stock: 1 })).toEqual({ stock: 0.4, cash: 0, debt: 0.6 }); const third = mix({ cash: 0.25, debt: 0.5, stock: 0.25 }); near(third.cash, 0.2); near(third.debt, 0.4); });
  it('keeps to values that make sense, and marks where the deal is now', () => {
    const t = accretionTable(deal({ offer: { perShare: 10 }, synergies: { yearly: 10 } }), { rows: { dial: 'price' }, cols: { dial: 'synergies' } }); expect(t).toMatchObject({ rows: [5, 10, 15, 20], cols: [0, 10, 20, 30], at: [1, 1] });
    expect(accretionTable(deal(), { rows: { dial: 'premium', values: [0.25, 0.5] }, cols: { dial: 'stock', values: [1, 0] } }).at).toEqual([0, 0]); expect(accretionTable(deal(), { rows: { dial: 'premium', values: [0.3] } }).at).toBeUndefined();
    expect(() => accretionTable(deal({ debtRate: undefined }), { rows: { dial: 'debtRate' } })).toThrow('This deal has no rate on new debt to start from, so say which values to try.');
    // An offer below the market price, and two companies that do worse together: the deal is in its own table, and nothing further down is
    expect(accretionTable(deal({ offer: { premium: -0.1 } }))).toMatchObject({ rows: [-0.1, 0, 0.1], at: [0, 4] }); expect(accretionTable(deal({ synergies: { yearly: -5 } }), { rows: { dial: 'synergies' } })).toMatchObject({ rows: [-5, 5, 15], at: [0, 4] }); expect(accretionTable(deal({ offer: { premium: 0.05 } })).rows).toEqual([0.05, 0.15, 0.25]);
  });
  it('starts from what the deal has when a part of it was left out', () => { const t = accretionTable(deal({ mix: { cash: 1 } })); expect(t.at).toEqual([2, 0]); expect(accretionTable(deal(), { rows: { dial: 'synergies' }, cols: { dial: 'price' } })).toMatchObject({ rows: [0, 10, 20], cols: [15, 20, 25, 30, 35], at: [0, 2] }); });
  it('shows year 1 unless told otherwise, and years beyond the third as well', () => { const d = deal({}, { netIncome: [30, 40, 50, 60, 70] }), at = (year?: number) => accretionTable(d, { rows: { dial: 'premium', values: [0.25] }, cols: { dial: 'stock', values: [1] }, ...(year ? { year } : {}) }); expect([at().title, at(5).title]).toEqual(['Accretion in year 1', 'Accretion in year 5']); near(at().values[0][0], 0.04); near(at(5).values[0][0], 170 / 62.5 / 2 - 1); });
  // The buyer loses $1.00 a share. A percentage of that would mean nothing, and 10 more on 62.5m shares leaves a loss of $0.64
  it('shows dollars when the buyer loses money', () => { const t = accretionTable(deal({}, { netIncome: 10 }, { netIncome: -50 })); expect(t).toMatchObject({ unit: 'ps', title: 'Accretion in year 1, in dollars a share' }); near(t.values[2][4], 0.36); expect(t.values.flat().every(Number.isFinite)).toBe(true); expect(blockProblems({ type: 'chart', chart: t }, 'table')).toEqual([]); expect(accretionTable(deal({}, {}, { netIncome: [0, 50] }), { year: 2 }).unit).toBe('pct'); expect(accretionTable(deal({}, {}, { netIncome: 0 })).unit).toBe('ps'); });
  it('looks at a later year', () => near(accretionTable(deal({ synergies: { yearly: 20, reached: [0, 1] } }), { cols: { dial: 'synergies', values: [20] }, rows: { dial: 'premium', values: [0.25] }, year: 2 }).values[0][0], 145 / 62.5 / 2 - 1));
});

describe('who brings what', () => {
  // Values of 2,000 and 400 with net debt of 100 and 50 are 2,550 of business over 255 of EBITDA, so 10x. The target’s 55 is worth 550, less its 50, which is 500 of 2,400
  it('lets each side pay its own lenders before comparing', () => {
    const rows = contribution(runMerger(deal({}, { ebitda: 55, revenue: 400, debt: 60, cash: 10 }, { ebitda: 200, revenue: 1200, debt: 100 }))), at = (m: string) => rows.find((x) => x.metric === m)!;
    expect(rows.map((x) => x.metric)).toEqual(['Revenue', 'EBITDA', 'Net income', 'Market value']); near(at('EBITDA').share, 55 / 255); near(at('EBITDA').fair, 500 / 2400); near(at('Net income').fair, 30 / 130); near(at('Market value').share, 1 / 6); near(at('Market value').fair, 1 / 6); near(at('Revenue').fair, (400 * 2550 / 1600 - 50) / 2400);
  });
  // The target owes 1,200 and its 60 of EBITDA is worth 60 / 260 of 2,000 + 400 + 1,200, which is 831. The other way round the buyer owes 20,000 and its owners are the ones with nothing
  it('gives nobody less than nothing, or more than all of it', () => { const fair = (target: Partial<Side>, buyer: Partial<Side>) => contribution(runMerger(deal({}, { ebitda: 60, ...target }, { ebitda: 200, ...buyer })))[0].fair; expect(fair({ debt: 1200 }, {})).toBe(0); expect(fair({}, { debt: 20000 })).toBe(1); near(fair({ debt: 400 }, {}), ((60 * 2800) / 260 - 400) / 2400); });
  it('gives the same answer twice when nobody owes anything', () => { const row = contribution(runMerger(deal({}, { ebitda: 55 }, { ebitda: 200 })))[0]; near(row.share, 55 / 255); near(row.fair, 55 / 255); });
  it('gives half to each of two that bring the same', () => { const rows = contribution(runMerger(deal({}, { ebitda: 60, revenue: 100 }, { ebitda: 60, revenue: 100 }))); expect(rows.map((x) => x.metric)).toEqual(['Revenue', 'EBITDA', 'Net income', 'Market value']); expect(rows.slice(0, 2).map((x) => x.share)).toEqual([0.5, 0.5]); });
  // 20 of -5 and 20 together would be 133%
  it('leaves out a line on which one of them loses money', () => { const lines = (buyer: number, target: number) => contribution(runMerger(deal({}, { ebitda: target, revenue: 50 }, { ebitda: buyer, revenue: 100 }))).map((x) => x.metric); for (const [a, b] of [[-5, 20], [20, -5], [0, 0]]) expect(lines(a, b)).toEqual(['Revenue', 'Net income', 'Market value']); for (const [a, b] of [[0, 20], [20, 0]]) expect(lines(a, b)).toEqual(['Revenue', 'EBITDA', 'Net income', 'Market value']); });
  it('says less when it knows less', () => { const rows = contribution(runMerger(deal({ offer: { total: 500 } }, { price: undefined, ebitda: 55, revenue: 0 }, { ebitda: 200, revenue: 0 }))); expect(rows.map((x) => [x.metric, x.fair])).toEqual([['EBITDA', null], ['Net income', 30 / 130]]); expect(contribution(runMerger(deal({}, { netIncome: -100 }))).map((x) => x.metric)).toEqual(['Market value']); });
  // 20 of synergies are 15 after tax, and 15 forever at 10% is 150. The premium is 100
  it('splits the value, and all of it adds up to what the synergies are worth', () => {
    const at = (mix: MergerInput['mix']) => valueSplit(runMerger(deal({ mix, synergies: { yearly: 20 } })), 0.1), cash = at({ cash: 1 }), stock = at({ stock: 1 });
    near(cash.synergies, 150); near(cash.premium, 100); near(cash.buyer, 50); near(cash.target, 100); near(at({ cash: 0.4, debt: 0.6 }).buyer, 50); near(at({ cash: 0.4, debt: 0.6 }).target, 100); near(stock.buyer, 0.8 * 2550 - 2000); near(stock.target, 0.2 * 2550 - 400);
  });
  it('waits for synergies that take time, and lets fees come out of the total', () => { const v = valueSplit(runMerger(deal({ mix: { debt: 0.4, stock: 0.6 }, synergies: { yearly: 20, reached: [0.5, 1] }, fees: { deal: 12 } })), 0.1); near(v.synergies, 7.5 / 1.1 + 150 / 1.1); near(v.buyer + v.target, v.synergies - 12); near(valueSplit(runMerger(deal({ synergies: { yearly: 40, reached: [0.5] } })), 0.1).synergies, 150); });
  it('shows an accretive deal that costs the buyer’s shareholders money', () => { const r = runMerger(deal({ mix: { cash: 1 } })); expect(r.years[0].accretion).toBeGreaterThan(0); near(valueSplit(r, 0.1).buyer, -100); });
  it('needs a rate above zero for something that lasts for good, and a market price for the target', () => { expect(() => valueSplit(runMerger(deal()), 0)).toThrow('Synergies that last for good need a discount rate above zero.'); expect(() => valueSplit(runMerger(deal({ offer: { total: 500 } }, { price: undefined })), 0.1)).toThrow('Without a market price for the target there is no premium to compare with the synergies.'); });
});

describe('what it says', () => {
  it('walks through a deal step by step', () => {
    const steps = mergerSteps(runMerger(deal({ mix: { cash: 0.2, debt: 0.3, stock: 0.5 }, synergies: { yearly: 20, reached: [0.5, 1] }, writeUps: { intangibles: 100, years: 10 } }))), at = (label: string) => steps.find((s) => s.label === label)!;
    expect(steps.map((s) => s.label)).toEqual(['Offer per share', 'Price', 'How it is paid', 'New shares', 'Synergies', 'Interest lost on cash', 'Interest on new debt', 'Amortization of new intangibles', 'Net income together', 'Shares', 'EPS', 'Accretion']);
    expect(at('Offer per share').math).toBe('$20.00 * (1 + 25%) = $25.00'); expect(at('New shares').say).toBe('At the buyer’s price of $40.00, $250m is 6.25m new shares. Each target share gets 0.3125 of a buyer share and $12.50 in cash.');
    expect(at('Synergies').say).toBe('Synergies of $10m, 50% of the full amount, come in this year. After tax at 25% that is $7.5m.'); expect(at('Net income together')).toMatchObject({ value: 118, math: '$100m + $30m + $7.5m - $3m - $9m - $7.5m = $118m' });
    expect(at('Accretion')).toMatchObject({ unit: 'pct', say: 'EPS goes from $2.00 to $2.10 in year 1, up $0.10, so the deal is 4.9% accretive.' }); near(at('Accretion').value, 118 / 56.25 / 2 - 1); expect(at('Shares').math).toBe('50m + 6.25m = 56.25m');
    expect(at('Price').say).toBe('20m shares at $25.00 cost $500m, which is 16.7x earnings.'); expect(mergerSteps(runMerger(deal({}, { netIncome: 60 })))[1].say).toBe('20m shares at $25.00 cost $500m, which is 8.3x earnings.'); expect(mergerSteps(runMerger(deal({ offer: { premium: 0 } })))[0]).toMatchObject({ say: 'The target trades at $20.00. With a premium of 0%, the offer is $20.00.', math: '$20.00 * (1 + 0%) = $20.00' });
    // A buyer with no earnings has nothing to take a percentage of: 30 over 62.5m is $0.48
    const nothing = mergerSteps(runMerger(deal({}, {}, { netIncome: 0 }))).at(-1)!; expect(nothing).toMatchObject({ unit: 'ps', say: 'EPS goes from $0.00 to $0.48 in year 1, up $0.48, so the deal is accretive.' }); near(nothing.value, 0.48);
  });
  it('has a line for everything that can happen', () => {
    // 200 of cash, 10 for bankers and 2% of the 400 borrowed is 218 at 4%. Fees of 8 over 5 years. The target’s 100 goes from 9% to 7%
    const all = mergerSteps(runMerger(deal({ mix: { cash: 0.4, debt: 0.6 }, debtRate: 0.07, fees: { deal: 10, financing: 0.02, term: 5 }, refinance: { rate: 0.09 }, writeUps: { ppe: 40, ppeYears: 8 }, synergies: { yearly: 16 } }, { debt: 100 })));
    expect(all.slice(2).map((s) => s.say)).toEqual([
      'The buyer pays with $200m of cash on hand and $300m of new debt.', 'Synergies of $16m come in this year. After tax at 25% that is $12m.', 'The $218m of cash spent, fees included, was earning 4%, so $8.72m of interest is gone. After tax at 25% that is $6.54m.', '$300m of new debt at 7% costs $21m a year. After tax at 25% that is $15.75m.',
      'Fees for raising the debt are spread over 5 years, $1.6m of them this year. After tax at 25% that is $1.2m.', 'PP&E is written up by $40m. Spread over 8 years, that is $5m more depreciation this year. After tax at 25% that is $3.75m.', 'The target’s $100m of debt is replaced at 7%, after costing 9%. After tax that saves $1.5m a year.',
      'Add the two companies’ net income and everything that changes. That comes to $116.26m.', 'No new shares are issued, so there are still 50m.', 'Spread over 50m shares, that is $2.33 each.', 'EPS goes from $2.00 to $2.33 in year 1, up $0.33, so the deal is 16.3% accretive.',
    ]);
    expect(all.find((s) => s.label === 'Shares')!.math).toBeUndefined();
    expect(mergerSteps(runMerger(deal({ mix: { cash: 1 } }))).find((s) => s.label === 'Interest lost on cash')!.say).toBe('The $500m of cash spent was earning 4%, so $20m of interest is gone. After tax at 25% that is $15m.');
    const below = mergerSteps(runMerger(deal({ offer: { perShare: 18 } }))); expect(below[0]).toMatchObject({ say: 'The target trades at $20.00, and the offer of $18.00 is below that.', math: '$20.00 * (1 - 10%) = $18.00' }); expect(below[3].say).toBe('At the buyer’s price of $40.00, $360m is 9m new shares. Each target share gets 0.45 of a buyer share.'); expect(below[5].say).toBe('The buyer had 50m shares and issues 9m more.');
    const loss = mergerSteps(runMerger(deal({}, { netIncome: -5, taxRate: 0 }))); expect(mergerSteps(runMerger(deal({}, { netIncome: 0 }))).find((s) => s.label === 'Net income together')!.math).toBe('$100m + $0m = $100m'); expect(loss[1].say).toBe('20m shares at $25.00 cost $500m. The target makes no profit, so there is no P/E to compare.'); expect(loss.at(-1)!.say).toBe('EPS goes from $2.00 to $1.52 in year 1, down $0.48, so the deal is 24% dilutive.');
    expect(mergerSteps(runMerger(deal({ refinance: { rate: 0.05 }, writeUps: { intangibles: 20 } }, { debt: 100, taxRate: 0 }))).slice(4, 6).map((s) => s.say)).toEqual(['The deal puts $20m of intangibles on the books. Spread over 10 years, that is $2m of amortization this year. With no tax that is $2m.', 'The target’s $100m of debt is replaced at 8%, after costing 5%. The target paid no tax, so its interest saved it none. The buyer deducts it at 25%. After tax that costs $1m more a year.']);
  });
  // 100 over 2.5 years is 40, 40 and 20. Written down, 30 and 20 over 10 years are 3 and 2 less
  it('has the right words for a cost that runs out, for write-downs, and for companies that do worse together', () => {
    const say = (d: MergerInput, label: string, year = 1) => { const s = mergerSteps(runMerger(d), year).find((x) => x.label === label)!; return [s.value, s.say]; };
    expect(say(deal({ writeUps: { intangibles: 100, years: 2.5 } }), 'Amortization of new intangibles', 3)).toEqual([-15, 'The deal puts $100m of intangibles on the books. Spread over 2.5 years, that is $20m of amortization this year. After tax at 25% that is $15m.']);
    const down = deal({ writeUps: { intangibles: -30, ppe: -20 }, synergies: { yearly: -10, reached: [0.5, 1] } }); expect(say(down, 'Amortization of new intangibles')).toEqual([2.25, 'The target’s intangibles are written down by $30m. Spread over 10 years, that is $3m less amortization this year. After tax at 25% that is $2.25m.']);
    expect(say(down, 'Extra depreciation')).toEqual([1.5, 'PP&E is written down by $20m. Spread over 10 years, that is $2m less depreciation this year. After tax at 25% that is $1.5m.']); expect(say(down, 'Synergies')).toEqual([-3.75, 'Together the two companies make $5m less this year than they would apart. After tax at 25% that is $3.75m.']);
  });
  it('writes an exchange ratio the way it is quoted', () => expect([0.625, 0.99996, 1, 1.25, 0.33333].map(buyerShares)).toEqual(['0.625 of a buyer share', 'one buyer share', 'one buyer share', '1.25 buyer shares', '0.3333 of a buyer share']));
  it('says when a change is tiny', () => { const at = (total: number) => verdict(runMerger(deal({ offer: { total } }))); expect(at(596)).toBe('EPS goes from $2.00 to $2.003 in year 1, up $0.003, so the deal is 0.2% accretive.'); expect(at(600)).toBe('EPS stays at $2.00 in year 1, so the deal breaks even.');
    // 130 over 64.975m is $2.00077, and over 65.025m $1.99923. The quick rules, the steps and the synergies all have to say the same of it
    expect(at(599)).toBe('EPS goes from $2.00 to $2.001 in year 1, up $0.001, so the deal is 0.04% accretive.'); expect(at(601)).toBe('EPS goes from $2.00 to $1.999 in year 1, down $0.001, so the deal is 0.04% dilutive.'); expect(at(599.99)).toBe('EPS goes up from $2.00 by less than a tenth of a cent in year 1, so the deal is less than 0.01% accretive.');
    for (const total of [599, 599.99, 601]) { const d = deal({ offer: { total } }); expect(rule('pe').test(d).accretive).toBe(total < 600); expect(verdict(runMerger(d))).toContain(total < 600 ? 'accretive' : 'dilutive'); }
    expect(verdict(runMerger(deal({}, { netIncome: 0 }, { netIncome: 0 })))).toBe('EPS stays at $0.00 in year 1, so the deal breaks even.'); });
  // 5 earned on 50m shares is $0.10, and 5.02 is $0.1004. A loss of 0.15 is $0.003 a share, and spread over 62.5m it is $0.0024
  it('says so when even a tenth of a cent is too coarse, and never writes minus nothing', () => {
    expect(verdict(runMerger(deal({ offer: { total: 1e-6 } }, { netIncome: 0.02 }, { netIncome: 5 })))).toBe('EPS goes up from $0.10 by less than a tenth of a cent in year 1, so the deal is 0.4% accretive.');
    const r = runMerger(deal({}, { netIncome: 0 }, { netIncome: -0.15 })); expect(verdict(r)).toBe('EPS goes from -$0.003 to -$0.002 in year 1, up $0.001, so the deal is accretive.'); expect(mergerSteps(r).find((s) => s.label === 'EPS')!.say).toBe('Spread over 62.5m shares, that is -$0.002 each.');
    const none = mergerSteps(runMerger(deal({}, { netIncome: 5 }, { netIncome: -5 }))); expect(none.find((s) => s.label === 'Net income together')!.say).toBe('Add the two companies’ net income and everything that changes. That comes to nothing.'); expect(none.at(-1)!.say).toBe('EPS goes from -$0.10 to $0.00 in year 1, up $0.10, so the deal is accretive.');
  });
  // A reader who takes one printed number from the other has to get the third, and dividing has to give about the same percentage. In whole cents that fails about one time in three
  it('prints a change that is the difference between the two numbers it prints, on 600 random deals', () => {
    const rng = new Rng('in print'), cents = (s: string): number => Number(s.replace(/[$,]/g, '')); let three = 0, tiny = 0, read = 0;
    for (let i = 0; i < 600; i++) {
      const r = runMerger(deal({ offer: { total: rng.float(100, 1500) } }, { netIncome: rng.float(-5, 80) }, { netIncome: rng.float(-20, 400), shares: rng.float(20, 400) })), s = verdict(r), m =/^EPS goes from (-?\$[\d.,]+) to (-?\$[\d.,]+) in year 1, (up|down) (\$[\d.]+), so the deal is (?:([\d,.]+)% )?(?:accretive|dilutive)\.$/.exec(s);
      if (!m) { expect(s).toMatch(/^EPS (stays at |goes (up|down) from -?\$[\d.,]+ by less than a tenth of a cent)/); continue; }
      const [, from, to, way, by, percent] = m, moved = cents(to) - cents(from), said = by.startsWith('$') ? cents(by) : 0; near(moved, way === 'up' ? said : -said, 1e-9); near(moved, r.years[0].accretion, 0.005 + 1e-9); expect(way).toBe(r.years[0].accretion > 0 ? 'up' : 'down'); expect(percent !== undefined).toBe(r.years[0].alone > 0); if (percent && cents(from) >= 0.5 && said >= 0.01) { const part = cents(percent) / 100; near(said / cents(from), part, 0.12 * part + 0.0005); read++; } if (/\.\d{3}/.test(s.split(', so')[0])) three++; if (!said) tiny++;
    }
    expect(three).toBeGreaterThan(60); expect(three).toBeLessThan(400); expect(tiny).toBeLessThan(20); expect(read).toBeGreaterThan(300);
  });
  // 500 of cash with 200 in the bank. 12.5m new shares on 50m. Debt of 500 on 100 of EBITDA. And 30 or 48 earned on a price of 800, against the buyer’s 5%
  it('writes each note out in full', () => {
    const note = (d: MergerInput, id: string) => mergerNotes(runMerger(d)).find((n) => n.id === id)!.say, slow = { offer: { premium: 1 } }; expect(note(deal({ mix: { cash: 1 } }, {}, { cash: 200 }), 'cash')).toBe('The deal uses $300m more cash than the buyer has.'); expect(note(deal({ mix: { cash: 1 } }, { cash: 50 }, { cash: 200 }), 'cash')).toBe('The deal uses $250m more cash than the two companies have.');
    // Nobody said how much cash the buyer has, so there is nothing to compare with
    for (const target of [{}, { cash: 50 }]) expect(mergerNotes(runMerger(deal({ mix: { cash: 1 } }, target))).map((n) => n.id)).toEqual([]);
    expect(note(deal(), 'vote')).toBe('The buyer issues new shares equal to 25% of those it has now. At 20% or more, NYSE and Nasdaq rules make a listed buyer ask its own shareholders.'); expect(note(deal({ mix: { debt: 1 } }, { ebitda: 20 }, { ebitda: 80 }), 'leverage')).toBe('Debt comes to 5x EBITDA, more than most companies with a good credit rating carry.'); expect(note(deal({ mix: { debt: 1 } }, { ebitda: 30 }, { ebitda: 80 }), 'leverage')).toMatch(/^Debt comes to 4\.5x EBITDA, /);
    expect(note(deal(slow, { netIncome: [30, 38, 48] }), 'one-year')).toBe('The deal is dilutive in year 1 and accretive by year 3, so say which year you mean.'); expect(note(deal(slow, { netIncome: [48, 38, 30] }), 'one-year')).toBe('The deal is accretive in year 1 and dilutive by year 3, so say which year you mean.');
  });
  // 130 against 2 x 70m needs 10 after tax, and against 2 x 62.5m it has 5 to spare
  it('says what synergies it takes, or how much it can lose', () => { expect(synergiesToBreakEven(deal({ offer: { premium: 1 } })).say).toBe('It takes $13.3m of synergies before tax to keep EPS where it is in year 1.'); expect(synergiesToBreakEven(deal(), 2).say).toBe('The deal needs no synergies in year 2. It could even lose $6.7m before tax and still not be dilutive.'); });
  // 15 a year after tax at 10% is 150. For cash the premium of 100 leaves 50. At $18 a share the price is 40 under the market
  it('says who gains', () => {
    const at = (more: Partial<MergerInput>) => valueSplit(runMerger(deal({ mix: { cash: 1 }, ...more })), 0.1).say, synergies = { yearly: 20 }; expect(at({ synergies })).toBe('At 10% the synergies are worth $150m today after tax, and the premium is $100m. The buyer’s shareholders end up $50m better off.');
    expect(at({ synergies: { yearly: 4 } })).toBe('At 10% the synergies are worth $30m today after tax, and the premium is $100m. The buyer’s shareholders end up $70m worse off.'); expect(at({ offer: { perShare: 18 } })).toBe('There are no synergies, and the price is $40m below the market value. The buyer’s shareholders end up $40m better off.');
    // 13.3384 after tax is 10.0038 a year, worth 100.038 at 10%. Written as $100m it would look the same as the premium
    expect(at({ synergies: { yearly: 13.3384 } })).toBe('At 10% the synergies are worth $100.04m today after tax, and the premium is $100m. The buyer’s shareholders end up $0.038m better off.');
    // $9.2m under the market and $25m of fees is 15.8 lost
    expect(at({ offer: { total: 390.8 }, fees: { deal: 25 } })).toBe('There are no synergies, the price is $9.2m below the market value, and the fees are $25m. The buyer’s shareholders end up $15.8m worse off.');
    // Shares worth 400 next to 2,000 are a sixth of the company, so the old holders carry five sixths of the 10
    expect(at({ mix: { stock: 1 }, offer: { premium: 0 }, fees: { deal: 10 } })).toBe('There are no synergies, there is no premium, and the fees are $10m. The sellers own 16.7% of the company afterwards, so they carry that much of the $10m loss. The buyer’s shareholders end up $8.3m worse off.'); expect(at({ mix: { stock: 1 }, offer: { premium: -0.05 } })).toBe('There are no synergies, and the price is $20m below the market value. The sellers own 16% of the company afterwards, so that much of the $20m gain goes to them. The buyer’s shareholders end up $16.8m better off.');
    // 11.25 / 1.1 + 225 / 1.1 is 214.8. Less 120 and 25 leaves 69.8. The sellers get 6.5m of 56.5m shares, so 50 of every 56.5 stay with the old holders: 61.7
    expect(at({ mix: { cash: 0.5, stock: 0.5 }, offer: { premium: 0.3 }, synergies: { yearly: 30, reached: [0.5, 1] }, fees: { deal: 25 } })).toBe('At 10% the synergies are worth $214.8m today after tax, the premium is $120m, and the fees are $25m. The sellers own 11.5% of the company afterwards, so that much of the $69.8m that is left goes to them. The buyer’s shareholders end up $61.7m better off.');
    // What the synergies are worth is exactly the premium, so there is nothing to share
    expect(at({ mix: { stock: 1 }, synergies: { yearly: 40 / 3 } })).toBe('At 10% the synergies are worth $100m today after tax, and the premium is $100m. The buyer’s shareholders end up where they were.');
  });
  it('brings up what matters', () => {
    const said = (d: MergerInput) => mergerNotes(runMerger(d)).map((n) => n.id);
    expect(said(deal({ mix: { cash: 1 } }, {}, { cash: 200 }))).toEqual(['cash']); expect(said(deal())).toEqual(['vote']); expect(said(deal({ offer: { perShare: 120 } }))).toEqual(['control', 'vote']); expect(said(deal({ mix: { debt: 1 } }, { ebitda: 20 }, { ebitda: 80 }))).toEqual(['leverage']);
    // 11m new shares are 22% of the 50m there are now, and 18% of the 61m afterwards. The rule looks at the first
    expect(said(deal({ offer: { total: 440 } }))).toEqual(['vote']); expect(said(deal({ offer: { total: 396 } }))).toEqual([]);
    expect(mergerNotes(runMerger(deal({ writeUps: { intangibles: 100, years: 10 } }))).at(-1)!.say).toBe('Without the amortization, EPS would rise 4%. Amortization uses no cash, so many buyers quote EPS before it.');
    expect(said(deal({ writeUps: { intangibles: 100, years: 10 } }))).toEqual(['vote', 'amortization']); expect(said(deal({ offer: { premium: 1 } }, { netIncome: [30, 38, 48] }))).toEqual(['vote', 'one-year']); expect(said(deal({ offer: { total: 600 } }, { netIncome: [20, 25, 30] }))).toEqual(['vote']); // from dilutive to breaking even is no turn
    // At a P/E of 20 the deal would break even, and amortization is all that is left
    expect(said(deal({ offer: { total: 600 }, writeUps: { intangibles: 50 } }))).toEqual(['vote', 'amortization']);
    // 50.01m new shares next to 50m old ones, a rise of 0.01% before amortization, and a buyer with no earnings to take a percentage of
    expect(mergerNotes(runMerger(deal({ offer: { total: 2000.4 } })))[0].say).toBe('The target’s shareholders own just over half of the company afterwards, so they are the ones in control.'); expect(mergerNotes(runMerger(deal({ offer: { perShare: 120 } })))[0].say).toBe('The target’s shareholders own 54.5% of the company afterwards, so they are the ones in control.');
    const last = (d: Parameters<typeof runMerger>[0]) => mergerNotes(runMerger(d)).at(-1)!.say;
    expect(last(deal({ offer: { total: 599.7 }, writeUps: { intangibles: 50 } }))).toBe('Without the amortization, EPS would not fall. Amortization uses no cash, so many buyers quote EPS before it.');
    const none = deal({ writeUps: { intangibles: 500 } }, { netIncome: 20 }, { netIncome: 0 }), [first] = runMerger(none).years;
    expect(first.cashEps - first.alone).toBeCloseTo(0.32, 2);
    expect(last(none)).toBe('Without the amortization, EPS would rise by $0.32. Amortization uses no cash, so many buyers quote EPS before it.');
  });
  // Grave: the money is not there, or the buyer’s owners lose the company
  it('is grave about missing cash and lost control, and about nothing else', () => {
    const all = [deal({ mix: { cash: 1 } }, {}, { cash: 200 }), deal({ offer: { perShare: 120 }, writeUps: { intangibles: 100 } }), deal({ mix: { debt: 1 }, offer: { premium: 1 } }, { ebitda: 20, netIncome: [30, 80] }, { ebitda: 80 }), deal({ writeUps: { intangibles: 100 } })].flatMap((d) => mergerNotes(runMerger(d)));
    expect([...new Set(all.map((n) => `${n.id} ${n.grave}`))].sort()).toEqual(['amortization false', 'cash true', 'control true', 'leverage false', 'one-year false', 'vote false']);
  });
  it('writes every sentence by the rules, on 300 random deals', () => {
    const rng = new Rng('words'), bad = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const a = rng.pick([0, 0.25, 1]), b = rng.pick([0, 1]) * (1 - a), side = (): Side & { price: number } => ({ netIncome: rng.chance(0.1) ? -rng.float(1, 50) : rng.float(5, 300), shares: rng.float(5, 200), price: rng.float(5, 100), debt: rng.float(0, 300), cash: rng.float(0, 200), ebitda: rng.float(50, 400) });
      const d: MergerInput = { buyer: side(), target: side(), offer: rng.pick([{ premium: rng.float(-0.05, 0.6) }, { total: rng.float(100, 2000) }]), mix: { cash: a, debt: b, stock: 1 - a - b }, cashRate: 0.035, debtRate: 0.0725, ...(rng.chance(0.5) ? { synergies: { yearly: rng.float(1, 40), reached: [0.5, 1] }, writeUps: { intangibles: rng.float(10, 200), years: rng.int(1, 12), ppe: 18, ppeYears: 8 }, fees: { deal: 8, financing: 0.02 }, refinance: { rate: 0.06 } } : {}) };
      const r = runMerger(d); for (const s of [...badSteps(mergerSteps(r, rng.int(1, 3)), 'steps'), ...[...QUICK_RULES.map((q) => q.test(d).say), ...mergerNotes(r).map((n) => n.say), synergiesToBreakEven(d).say, highestPremium(d)?.say, valueSplit(r, 0.09).say].filter((x) => x !== undefined).flatMap((x) => badly(x))]) bad.add(s);
      near(sum(r.years[0].lines.map((l) => l.after)), r.years[0].netIncome, 1e-9); near(r.ownership.buyer + r.ownership.target, 1, 1e-12);
    }
    for (const s of [...QUICK_RULES.flatMap((q) => [q.rule, q.proof, q.when]), ...RULE_BREAKERS.map((b) => b.say)].flatMap((x) => badly(x))) bad.add(s);
    expect([...bad]).toEqual([]);
  });
  it('works, and finds words, for 300 deals of round numbers', () => {
    const rng = new Rng('round merger'), pick = <T>(...xs: T[]): T => rng.pick(xs), bad = new Set<string>(); let ran = 0;
    for (let i = 0; i < 300; i++) {
      const cash = rng.int(0, 10) / 10, debt = pick(0, 0.5, 1) * (1 - cash), side = (): Side & { price: number } => ({ netIncome: pick(0, 10, 50, 100, 200, -20), shares: pick(10, 50, 100), price: pick(10, 20, 40), taxRate: pick(undefined, 0, 0.25), cash: pick(0, 100, 500), debt: pick(0, 100, 400), ebitda: pick(20, 100, 200) });
      const d: MergerInput = {
        buyer: side(), target: side(), offer: pick<MergerInput['offer']>({ premium: 0 }, { premium: 0.25 }, { perShare: 20 }, { total: 500 }), mix: { cash, debt, stock: 1 - cash - debt }, cashRate: pick(0, 0.04), debtRate: pick(0, 0.08), fees: rng.chance(0.3) ? { deal: pick(0, 10), financing: pick(0, 0.02) } : undefined,
        synergies: rng.chance(0.5) ? { yearly: pick(0, 10, 20, -10), reached: pick(undefined, [0, 0.5, 1]) } : undefined, writeUps: rng.chance(0.4) ? { intangibles: pick(0, 100), ppe: pick(0, 50, -20) } : undefined, refinance: rng.chance(0.3) ? { rate: pick(0, 0.08, 0.1) } : undefined,
      };
      const r = runMerger(d), y = rng.int(1, 3); ran++; expect(r.years.every((x) => [x.eps, x.netIncome, x.cashEps, x.accretion].every(Number.isFinite))).toBe(true);
      for (const s of [...badSteps(mergerSteps(r, y)), ...[verdict(r, y), synergiesToBreakEven(d, y).say, highestPremium(d, y)?.say, valueSplit(r, 0.1).say, bestMix(d, { maxLeverage: pick(0, 2, 4) }).say, ...mergerNotes(r).map((n) => n.say), ...QUICK_RULES.map((q) => q.test(d).say)].flatMap((x) => (x === undefined ? [] : badly(x)))]) bad.add(s);
    }
    expect([...bad]).toEqual([]); expect(ran).toBe(300);
  });
  it('refuses what cannot be a deal, in plain words', () => {
    const says = (d: MergerInput): string => { try { runMerger(d); return 'fine'; } catch (e) { return (e as Error).message; } };
    for (const s of [deal({ mix: { stock: 0.5 } }), deal({ mix: { cash: 1.5, stock: -0.5 } }), deal({ mix: { cash: 1 }, cashRate: undefined }), deal({ mix: { debt: 1 }, debtRate: undefined }), deal({}, { price: undefined }), deal({ offer: { perShare: 0 } }), deal({}, { shares: 0 }), deal({}, {}, { shares: 0 }), deal({}, {}, { price: 0 })].map(says)) { expect(s).not.toBe('fine'); expect(badly(s)).toEqual([]); }
    for (const d of [deal({}, { shares: 0 }), deal({}, {}, { shares: 0 }), deal({}, {}, { price: 0 })]) expect(says(d)).toBe('Both companies need shares, and the buyer needs a share price.'); expect(says(deal({ offer: { perShare: 0 } }))).toBe('The price has to be above zero.');
    for (const more of [{ fees: { deal: -1 } }, { fees: { financing: -0.01 } }, { cashRate: -0.01 }, { debtRate: -0.01 }, { refinance: { rate: -0.01 } }]) expect(says(deal(more))).toBe('Fees and interest rates have to be zero or more.'); expect(says(deal({ fees: { deal: 0, financing: 0 }, cashRate: 0, debtRate: 0, refinance: { rate: 0 } }))).toBe('fine');
    for (const less of [{ cash: -1 }, { debt: -1 }]) for (const d of [deal({}, less), deal({}, {}, less)]) expect(says(d)).toBe('Cash and debt have to be zero or more.'); expect(says(deal({}, { cash: 0, debt: 0 }, { cash: 0, debt: 0 }))).toBe('fine');
    for (const more of [{ fees: { term: 0 } }, { writeUps: { intangibles: 100, years: 0 } }, { writeUps: { ppe: 100, ppeYears: 0 } }]) expect(says(deal(more))).toBe('Say over how many years the fees and the write-ups are spread.'); expect(says(deal({ fees: { financing: 0.02, term: 0.5 }, writeUps: { intangibles: 100, years: 0.5, ppe: 10, ppeYears: 0.5 } }))).toBe('fine');
    // New debt of 500, and the same again to replace what the target owes
    expect(says(deal({ mix: { debt: 1 }, debtRate: undefined, refinance: { rate: 0.09 } }, { debt: 500 }))).toBe('Say what the new debt costs.'); expect(says(deal({ debtRate: undefined, refinance: { rate: 0.09 } }, { debt: 5 }))).toBe('Say what the new debt costs.'); expect(says(deal({ debtRate: undefined, cashRate: undefined }))).toBe('fine');
  });
});
