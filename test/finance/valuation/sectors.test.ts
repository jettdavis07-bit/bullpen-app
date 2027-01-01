import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { sum } from '~/core/num';
import { drivePe } from '~/finance/multiples';
import * as S from '~/finance/sectors';
import { npv } from '~/finance/tvm';
import { badWorking, broken, complaint, many, near, sentences } from './helpers';

describe('banks', () => {
  const bank: S.BankInput = { interestIncome: 500, interestExpense: 180, earningAssets: 10000, fees: 100, costs: 240, provision: 30, tangibleEquity: 900 };
  it('a year by hand', () => {
    const y = S.bankYear(bank);
    expect(y.netInterestIncome).toBe(320); // 500 - 180
    expect(y.margin).toBeCloseTo(0.032, 12); // 320 / 10,000
    expect(y.efficiency).toBeCloseTo(240 / 420, 12); // 57.1%, before loan losses
    expect(y.netIncome).toBeCloseTo(112.5, 9); // (420 - 240 - 30) * 0.75
    expect(y.returnOnTangible).toBeCloseTo(0.125, 12);
  });
  it('a loss gets no tax back, and loan losses never touch the efficiency ratio', () => {
    const bad = S.bankYear({ ...bank, provision: 400 });
    expect(bad.netIncome).toBe(-220); // 420 - 240 - 400
    expect(bad.efficiency).toBe(S.bankYear(bank).efficiency);
  });
  it('price to tangible book: 15% return, 3% growth, 10% cost of equity is 1.71x', () => {
    const p = S.priceToBook({ returnOnBook: 0.15, growth: 0.03, costOfEquity: 0.1 });
    expect(p.multiple).toBeCloseTo(12 / 7, 12);
    expect(p.multiple).toBeCloseTo(1 + 0.05 / 0.07, 12); // book, plus the excess return over the same spread
    expect(p.pe).toBeCloseTo(80 / 7, 10); // 11.4x
  });
  it('is one times book when the return equals the cost of equity, at any growth', () => {
    for (const growth of [-0.02, 0, 0.03, 0.06]) expect(S.priceToBook({ returnOnBook: 0.1, growth, costOfEquity: 0.1 }).multiple).toBeCloseTo(1, 12);
  });
  it('agrees with paying the dividends out one year at a time, and with the P/E formula', () => {
    expect(many('book', 40, (rng) => {
      const costOfEquity = rng.float(0.07, 0.15), growth = rng.float(-0.03, 0.04), returnOnBook = rng.float(Math.max(growth, 0) + 0.02, 0.3);
      let book = 100, worth = 0;
      for (let year = 1; year <= 1500; year++) { const earned = book * returnOnBook, next = book * (1 + growth); worth += (earned - (next - book)) / (1 + costOfEquity) ** year; book = next; }
      const p = S.priceToBook({ returnOnBook, growth, costOfEquity });
      return [...(near(p.multiple * 100, worth, 1e-6) ? [] : [`${p.multiple * 100} against ${worth}`]), ...(near(p.pe, drivePe({ growth, roe: returnOnBook, costOfEquity }).pe, 1e-9) ? [] : ['the P/E does not match'])];
    })).toEqual([]);
  });
  it('the chart rises in a straight line through 1x at the cost of equity', () => {
    const y = S.bookChart({ growth: 0.03, costOfEquity: 0.1 }, [0.05, 0.1, 0.15, 0.2]).series[0].values as number[];
    expect(y[1]).toBeCloseTo(1, 12);
    expect(y[2] - y[1]).toBeCloseTo(y[3] - y[2], 12);
    expect(y[1]).toBeGreaterThan(y[0]);
  });

  const plan: S.BankDividends = { capital: 1000, years: [{ netIncome: 150, assets: 10500 }, { netIncome: 158, assets: 11000 }, { netIncome: 165, assets: 11500 }], target: 0.1, costOfEquity: 0.1, growth: 0.03 };
  it('dividends that keep enough capital, by hand', () => {
    const v = S.bankDividends(plan);
    // It has to hold 1,050, 1,100 and 1,150, so it can pay 100, 108 and 115.
    expect(v.rows.map((r) => r.dividend)).toEqual([expect.closeTo(100, 9), expect.closeTo(108, 9), expect.closeTo(115, 9)]);
    // The year after: 165 * 1.03 = 169.95, less 3% of 1,150 = 34.5, leaves 135.45. Over 7% that is 1,935.
    expect(v.terminal).toBeCloseTo(1935, 8);
    expect(v.value).toBeCloseTo(100 / 1.1 + 108 / 1.21 + 115 / 1.331 + 1935 / 1.331, 8); // 1,720.36
    expect(v.value).toBeCloseTo(1720.3606, 3);
  });
  it('a bank that grows steadily is worth the same as the price to book formula, however long the forecast', () => {
    const r = 0.15, g = 0.03, formula = S.priceToBook({ returnOnBook: r, growth: g, costOfEquity: 0.1 }).multiple;
    for (const n of [1, 3, 10]) {
      const years = Array.from({ length: n }, (_, i) => ({ netIncome: 1000 * r * (1 + g) ** i, assets: 10000 * (1 + g) ** (i + 1) }));
      expect(S.bankDividends({ capital: 1000, years, target: 0.1, costOfEquity: 0.1, growth: g }).toBook).toBeCloseTo(formula, 9);
    }
  });
  it('no capital goes missing, and a year that falls short says so', () => {
    expect(many('capital', 40, (rng) => {
      const years = Array.from({ length: rng.int(1, 8) }, () => ({ netIncome: rng.float(120, 300), assets: rng.float(9000, 14000) })), target = rng.float(0.08, 0.13), v = S.bankDividends({ capital: 1000, years, target, costOfEquity: 0.1, growth: 0.01 });
      const kept = 1000 + sum(years.map((y) => y.netIncome)) - sum(v.rows.map((r) => r.dividend));
      return near(kept, target * years[years.length - 1].assets) ? [] : [`${kept} is left`];
    })).toEqual([]);
    const tight = S.bankDividends({ ...plan, years: [{ netIncome: 50, assets: 12000 }, { netIncome: 158, assets: 12100 }] });
    expect(tight.rows[0].dividend).toBeCloseTo(-150, 9); // 1,000 + 50 - 1,200
    expect(tight.steps[0].say).toContain('In year 1 it does not earn enough to keep that much, so shareholders have to put $150m in.');
    // 1,000 + 50 - 1,200 = -150, then 1,200 + 40 - 1,300 = -60, then 1,300 + 300 - 1,310 = 290.
    const twice = S.bankDividends({ ...plan, years: [{ netIncome: 50, assets: 12000 }, { netIncome: 40, assets: 13000 }, { netIncome: 300, assets: 13100 }] });
    expect(twice.rows.map((r) => Math.round(r.dividend))).toEqual([-150, -60, 290]);
    const short = (years: S.BankDividends['years']) => S.bankDividends({ ...plan, years }).steps[0].say, bad = [{ netIncome: 50, assets: 12000 }, { netIncome: 40, assets: 13000 }];
    expect(twice.steps[0].say).toContain('In 2 of the 3 years it does not earn enough to keep that much, so shareholders have to put $210m in altogether.');
    expect(short([...bad, { netIncome: 90, assets: 14000 }])).toContain('In all 3 years it does not earn enough to keep that much, so shareholders have to put $220m in altogether.'); // 1,300 + 90 - 1,400 = -10
    expect(short([bad[0], { netIncome: 90, assets: 13000 }])).toContain('In both years it does not earn enough to keep that much, so shareholders have to put $160m in altogether.'); // and 1,200 + 90 - 1,300 = -10
  });
  it('a bank that starts with more capital than it needs pays the rest out too', () => {
    // 800 + 200 - 100 is 900, far more than the 200 it earns
    const spare = S.bankDividends({ capital: 800, years: [{ netIncome: 200, assets: 1000 }], target: 0.1, costOfEquity: 0.2, growth: 0 });
    expect(spare.rows[0].dividend).toBe(900);
    expect(spare.steps[0]).toMatchObject({ value: 750, say: 'The bank keeps 10% of its risk-weighted assets as capital and pays out everything above that. Discount what it pays out at 20%. In year 1 that is more than it earns, because it starts with more capital than it needs.' });
    expect(S.bankDividends(plan).steps[0].say).toBe('The bank keeps 10% of its risk-weighted assets as capital and pays out everything above that. Discount what it pays out at 10%.');
  });
});

describe('insurers', () => {
  const insurer: S.InsurerInput = { premiums: 1000, losses: 650, expenses: 300, investmentIncome: 80, equity: 800 };
  it('a year by hand', () => {
    const y = S.insurerYear(insurer);
    expect([y.lossRatio, y.expenseRatio, y.combined]).toEqual([0.65, 0.3, expect.closeTo(0.95, 12)]);
    expect(y.underwriting).toBe(50);
    expect(y.netIncome).toBeCloseTo(97.5, 9); // (50 + 80) * 0.75
    expect(y.roe).toBeCloseTo(0.121875, 12);
  });
  it('over 100% the insurance loses money, and investing can still make the year a good one', () => {
    const y = S.insurerYear({ ...insurer, losses: 750 });
    expect(y.combined).toBeCloseTo(1.05, 12);
    expect(y.underwriting).toBe(-50);
    expect(y.netIncome).toBeCloseTo(22.5, 9); // (-50 + 80) * 0.75
    expect(y.steps.find((s) => s.label === 'Combined ratio')!.say).toContain('loses money');
  });
  it('the profit on insurance is always the premiums times what the combined ratio leaves of 100%', () => {
    expect(many('combined', 40, (rng) => { const i = { ...insurer, premiums: rng.float(100, 5000), losses: rng.float(0, 4000), expenses: rng.float(0, 1500) }, y = S.insurerYear(i); return near(y.underwriting, i.premiums * (1 - y.combined)) ? [] : ['no']; })).toEqual([]);
  });
});

describe('property', () => {
  it('funds from operations, built from net income and from rent', () => {
    // Rent less running costs 200, head office 20, interest 45, depreciation 90, a gain of 20 and a write-down of 5: net income is 60.
    const netIncome = 200 - 20 - 45 - 90 + 20 - 5, f = S.fundsFromOperations({ netIncome, depreciation: 90, gains: 20, impairments: 5, upkeep: 15, unpaidRent: 5, shares: 50, price: 45 });
    expect(netIncome).toBe(60);
    expect(f.ffo).toBe(200 - 20 - 45); // nothing but the rent, head office and interest is left
    expect(f.affo).toBe(115);
    expect(f.perShare).toBeCloseTo(2.7, 12);
    expect(f.adjustedPerShare).toBeCloseTo(2.3, 12);
    expect(f.multiple).toBeCloseTo(45 / 2.7, 10); // 16.7x
  });
  it('a loss on a sale goes back in, and there is no multiple without a price or without earnings', () => {
    expect(S.fundsFromOperations({ netIncome: 60, depreciation: 90, gains: -20, shares: 50 }).ffo).toBe(170);
    expect(S.fundsFromOperations({ netIncome: 60, depreciation: 90, shares: 50 }).multiple).toBeNull();
    expect(S.fundsFromOperations({ netIncome: -100, depreciation: 90, shares: 50, price: 20 }).multiple).toBeNull();
  });
  it('a cap rate going from 5% to 6% takes a sixth off the value', () => {
    const m = S.capRateMove({ noi: 60, from: 0.05, to: 0.06 });
    expect([m.before, m.after]).toEqual([expect.closeTo(1200, 9), expect.closeTo(1000, 9)]);
    expect(m.change).toBeCloseTo(-1 / 6, 12);
    expect(S.capRateMove({ noi: 60, from: 0.06, to: 0.05 }).change).toBeCloseTo(0.2, 12);
    expect(m.steps[2].say).toBe('The cap rate rose 1 point, and the value fell 16.7%.');
  });
  const nav: S.NavInput = { properties: [{ name: 'Warehouses', noi: 60, capRate: 0.05 }, { name: 'Offices', noi: 40, capRate: 0.08 }], claims: { debt: 700, cash: 50 }, stack: { basicShares: 50 }, price: 18 };
  it('net asset value by hand', () => {
    const n = S.propertyNav(nav);
    expect(n.assets).toBeCloseTo(1700, 9); // 1,200 + 500
    expect(n.nav).toBeCloseTo(1050, 9);
    expect(n.perShare).toBeCloseTo(21, 10);
    expect(n.implied).toBeCloseTo(100 / 1550, 12); // 18 * 50 + 700 - 50 = 1,550
    expect(n.steps.find((s) => s.label === 'Per share')!.say).toContain('14.3% below that');
  });
  it('counts options at the price it finds', () => {
    // At $20: 5m options at $10 bring in 50, so (1,050 + 50) / 55 = 20.
    expect(S.propertyNav({ ...nav, stack: { basicShares: 50, options: [{ count: 5, strike: 10 }] } }).perShare).toBeCloseTo(20, 9);
  });
  it('at a price equal to net asset value, the implied cap rate is the one the buildings sell at', () => {
    for (const stack of [{ basicShares: 50 }, { basicShares: 40, options: [{ count: 5, strike: 10 }], convertibles: [{ principal: 100, conversionPrice: 12 }] }, { basicShares: 40, convertibles: [{ principal: 100, conversionPrice: 90 }] }]) {
      const worth = S.propertyNav({ ...nav, stack }).perShare!;
      expect(S.propertyNav({ ...nav, stack, price: worth }).implied).toBeCloseTo(100 / 1700, 9);
    }
  });
  it('more debt than buildings leaves the shares with nothing', () => {
    const n = S.propertyNav({ ...nav, claims: { debt: 2000 } });
    expect(n.nav).toBeCloseTo(-300, 9);
    expect(n.perShare).toBe(0);
  });
});

describe('software', () => {
  it('rule of 40', () => {
    expect(S.ruleOf40({ growth: 0.3, margin: 0.12 }).score).toBeCloseTo(0.42, 12);
    expect(S.ruleOf40({ growth: 0.5, margin: -0.15 }).passes).toBe(false); // 35%
    for (const growth of [0.1, 0.15, 0.28, 0.33, 0.7]) expect(S.ruleOf40({ growth, margin: 0.4 - growth }).passes).toBe(true); // exactly 40%, however the computer rounds it
  });
  it('retention by hand', () => {
    const r = S.retention({ opening: 200, expansion: 40, contraction: 6, churn: 10 });
    expect(r.closing).toBe(224);
    expect(r.net).toBeCloseTo(1.12, 12);
    expect(r.gross).toBeCloseTo(0.92, 12);
  });
  it('gross retention is never above net retention or above 100%', () => {
    expect(many('retention', 60, (rng) => { const opening = rng.float(10, 500), churn = rng.float(0, opening / 2), r = S.retention({ opening, churn, contraction: rng.float(0, opening / 2), expansion: rng.float(0, opening) }); return r.gross <= r.net && r.gross <= 1 && r.gross >= 0 ? [] : ['no']; })).toEqual([]);
  });
  it('the lowest multiple is not always the cheapest for its growth', () => {
    const g = S.growthAdjusted([{ name: 'Alder Software', evRevenue: 6, growth: 0.15 }, { name: 'Birch Cloud', evRevenue: 9, growth: 0.3 }]);
    expect(g.rows.map((r) => r.perPoint)).toEqual([expect.closeTo(0.4, 12), expect.closeTo(0.3, 12)]);
    expect(g.cheapest).toBe(1);
    expect(g.say).toBe('Alder Software has the lowest multiple. For the growth it brings, Birch Cloud is cheaper.');
    expect(S.growthAdjusted([{ name: 'Alder Software', evRevenue: 6, growth: 0.25 }, { name: 'Birch Cloud', evRevenue: 9, growth: 0.3 }]).say).toContain('with or without');
  });
});

describe('companies that rent a lot', () => {
  it('by hand, with eight times rent', () => {
    const l = S.leaseAdjusted({ ev: 1000, ebitda: 100, rent: 50 });
    expect([l.ebitdar, l.leases, l.adjustedEv, l.plain]).toEqual([150, 400, 1400, 10]);
    expect(l.multiple).toBeCloseTo(28 / 3, 12); // 9.33x
    expect(S.leaseAdjusted({ ev: 1000, ebitda: 100, rent: 50, leases: 260 }).multiple).toBeCloseTo(8.4, 12); // 1,260 / 150
  });
  it('a company with no leases keeps its multiple, and leases pull it toward what a dollar of rent is worth', () => {
    expect(S.leaseAdjusted({ ev: 1000, ebitda: 100, rent: 0 }).multiple).toBe(10);
    expect(many('lease', 60, (rng) => { const i = { ev: rng.float(200, 5000), ebitda: rng.float(50, 400), rent: rng.float(5, 200), leases: rng.float(30, 1500) }, l = S.leaseAdjusted(i), ends = [i.ev / i.ebitda, i.leases / i.rent]; return l.multiple >= Math.min(...ends) - 1e-9 && l.multiple <= Math.max(...ends) + 1e-9 ? [] : ['outside']; })).toEqual([]);
  });
  it('owning or renting changes EV/EBITDA and leaves EV/EBITDAR alone', () => {
    const o = S.ownOrRent({ ebitdar: 200, ev: 2000, rent: 50 });
    expect([o.owns.plain, o.owns.adjusted]).toEqual([10, 10]);
    expect(o.rents.plain).toBeCloseTo(1600 / 150, 12); // 10.7x
    expect(o.rents.adjusted).toBeCloseTo(10, 12);
    expect(o.say).toContain('looks more expensive');
    expect(S.ownOrRent({ ebitdar: 200, ev: 1200, rent: 50 }).say).toContain('looks cheaper'); // 800 / 150 = 5.3x against 6x
  });
});

describe('utilities', () => {
  const utility: S.UtilityInput = { rateBase: 5000, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, operating: 600, depreciation: 200, capex: 500 };
  it('a year by hand, and back down the income statement', () => {
    const u = S.utilityYear(utility);
    expect(u.netIncome).toBeCloseTo(250, 9); // 5,000 * 50% * 10%
    expect(u.revenue).toBeCloseTo(600 + 200 + 125 + 1000 / 3, 8); // 1,258.3
    expect((u.revenue - 600 - 200 - 125) * 0.75).toBeCloseTo(250, 8);
    expect(u.nextRateBase).toBe(5300);
    expect(u.growth).toBeCloseTo(0.06, 12);
  });
  it('spending more raises next year’s profit, and running costs raise bills without raising profit', () => {
    const next = (i: S.UtilityInput) => S.utilityYear({ ...i, rateBase: S.utilityYear(i).nextRateBase }).netIncome;
    expect(next({ ...utility, capex: 700 }) - next(utility)).toBeCloseTo(200 * 0.5 * 0.1, 9);
    const dear = S.utilityYear({ ...utility, operating: 650 }), now = S.utilityYear(utility);
    expect(dear.revenue - now.revenue).toBeCloseTo(50, 9);
    expect(dear.netIncome).toBe(now.netIncome);
  });
});

describe('biotech', () => {
  const small: S.Drug = { name: 'Drug A', stages: [{ name: 'Review', years: 1, cost: 10, chance: 0.5 }], profits: [100, 100] };
  it('one stage by hand', () => {
    const v = S.drugValue(small, 0.1);
    expect(v.chance).toBe(0.5);
    expect(v.value).toBeCloseTo(-10 / 1.1 + 50 / 1.21 + 50 / 1.331, 10); // 69.80
    expect(v.value).toBeCloseTo(69.7971, 3);
    expect(v.certain).toBeCloseTo(-10 / 1.1 + 100 / 1.21 + 100 / 1.331, 10);
    expect(v.rows.map((r) => r.chance)).toEqual([1, 0.5, 0.5]); // the review is paid for whether or not it works
  });
  /** The same value by playing out every way it can end: failing at each stage, or getting to market. */
  function playedOut(d: S.Drug, rate: number): number {
    let alive = 1, worth = 0;
    const flows = [0];
    for (const s of d.stages) { for (let k = 0; k < s.years; k++) flows.push(-s.cost / s.years); worth += alive * (1 - s.chance) * npv(rate, flows); alive *= s.chance; }
    return worth + alive * npv(rate, [...flows, ...d.profits]);
  }
  const drug = (rng: Rng, i: number): S.Drug => ({ name: `Drug ${i}`, stages: Array.from({ length: rng.int(0, 4) }, (_, k) => ({ name: `Phase ${k + 1}`, years: rng.int(1, 4), cost: rng.float(0, 200), chance: rng.float(0, 1) })), profits: Array.from({ length: rng.int(1, 12) }, () => rng.float(20, 600)) });
  it('agrees with playing out every way the trials can end', () => {
    expect(many('drug', 60, (rng, i) => { const d = drug(rng, i), rate = rng.float(0.05, 0.2), v = S.drugValue(d, rate); return near(v.value, playedOut(d, rate), 1e-9) ? [] : [`${v.value} against ${playedOut(d, rate)}`]; })).toEqual([]);
  });
  it('a company adds its drugs, takes off head office, and adds its cash', () => {
    const p = S.pipeline({ drugs: [small, { name: 'Drug B', stages: [], profits: [110] }], rate: 0.1, overhead: 20, claims: { cash: 60 }, stack: { basicShares: 20 } }), one = S.drugValue(small, 0.1).value;
    expect(p.ev).toBeCloseTo(one + 100 - 20, 9);
    expect(p.equity).toBeCloseTo(one + 140, 9);
    expect(p.price).toBeCloseTo((one + 140) / 20, 9);
  });
});

describe('groups of businesses', () => {
  const group: S.PartsInput = { parts: [{ name: 'Tools', ebitda: 100, multiple: 9 }, { name: 'Software', ebitda: 40, multiple: 15 }, { name: 'Pipes', ebitda: 50, multiple: 6, owned: 0.8 }], overhead: { cost: 10, multiple: 8 }, claims: { debt: 400, cash: 60 }, stack: { basicShares: 60 }, marketEv: 1411 };
  it('by hand, with head office at its own multiple', () => {
    const s = S.sumOfParts(group);
    expect(s.rows.map((r) => r.value)).toEqual([900, 600, expect.closeTo(240, 9)]); // 80% of 300
    expect(s.ev).toBeCloseTo(1660, 9); // 1,740 less 10 * 8
    expect(s.equity).toBeCloseTo(1320, 9);
    expect(s.price).toBeCloseTo(22, 10);
    expect(s.blended).toBeCloseTo(1660 / 170, 10); // 9.8x on what the company owns, after head office
    expect(s.steps.find((x) => x.label === 'Enterprise value')!.say).toContain('trades 15% below that'); // 1,411 / 1,660
  });
  it('head office at the average multiple leaves the average where it was', () => {
    const s = S.sumOfParts({ ...group, overhead: { cost: 10 } });
    expect(s.blended).toBeCloseTo(1740 / 180, 10);
    expect(s.ev).toBeCloseTo(1740 - 10 * (1740 / 180), 9);
  });
  it('the chart adds up', () => {
    const c = S.sumOfParts(group).chart as { steps: { value: number; total?: boolean }[] };
    expect(sum(c.steps.filter((x) => !x.total).map((x) => x.value))).toBeCloseTo(c.steps[c.steps.length - 1].value, 9);
  });
});

describe('closing down', () => {
  const sale: Parameters<typeof S.liquidation>[0] = {
    assets: [{ name: 'Cash', book: 20, recovery: 1 }, { name: 'Receivables', book: 80, recovery: 0.75 }, { name: 'Inventory', book: 100, recovery: 0.5 }, { name: 'Equipment', book: 200, recovery: 0.4 }], costs: 0.05,
    creditors: [{ name: 'Junior notes', amount: 60, rank: 3 }, { name: 'Bank loan', amount: 120, rank: 1 }, { name: 'Bonds', amount: 100, rank: 2 }, { name: 'Suppliers', amount: 50, rank: 2 }],
  };
  it('by hand', () => {
    const l = S.liquidation(sale);
    expect(l.sales.map((s) => s.value)).toEqual([20, 60, 50, 80]);
    expect(l.proceeds).toBeCloseTo(199.5, 9); // 210 less 5%
    // The bank gets its 120. The other 79.5 covers 53% of the 150 owed to bonds and suppliers. Nothing is left for the junior notes.
    expect(l.paid.map((p) => [p.name, Math.round(p.paid * 10) / 10])).toEqual([['Bank loan', 120], ['Bonds', 53], ['Suppliers', 26.5], ['Junior notes', 0]]);
    expect(l.breaks).toBe('Bonds and Suppliers');
    expect(l.left).toBe(0);
  });
  it('shareholders get the rest once everyone is whole', () => {
    const l = S.liquidation({ ...sale, creditors: [{ name: 'Bank loan', amount: 120, rank: 1 }] });
    expect(l.left).toBeCloseTo(79.5, 9);
    expect(l.breaks).toBeNull();
    expect(S.liquidation({ ...sale, creditors: [] }).left).toBeCloseTo(199.5, 9);
  });
  it('every dollar goes somewhere, and nobody is paid before the group above is whole', () => {
    expect(many('liquidation', 80, (rng) => {
      const creditors = Array.from({ length: rng.int(1, 6) }, (_, i) => ({ name: `Lender ${i + 1}`, amount: rng.float(0, 200), rank: rng.int(1, 4) })), l = S.liquidation({ assets: [{ name: 'Plant', book: rng.float(0, 900), recovery: rng.float(0, 1) }], costs: rng.float(0, 0.2), creditors }), out: string[] = [];
      if (!near(sum(l.paid.map((p) => p.paid)) + l.left, l.proceeds)) out.push('money went missing');
      for (const p of l.paid) for (const q of l.paid) if (q.rank > p.rank && q.paid > 1e-9 && p.recovered < 1 - 1e-9) out.push(`${q.name} was paid before ${p.name}`);
      return out;
    })).toEqual([]);
  });
});

describe('every sector function', () => {
  /** One random call to each function, inside its documented range. */
  const calls = (rng: Rng, i: number): { steps?: Parameters<typeof badWorking>[0]; say?: string }[] => {
    const money = (hi: number) => rng.step(0, hi, hi / 100), some = (hi: number) => rng.step(hi / 100, hi, hi / 100), claims = { debt: money(900), cash: money(300) }, stack = { basicShares: some(100), options: [{ count: some(5), strike: some(40) }], convertibles: rng.chance(0.4) ? [{ principal: some(200), conversionPrice: some(80) }] : undefined };
    const ke = rng.step(0.06, 0.2, 0.005), growth = rng.step(-0.05, 0.05, 0.005), names = ['Alder', 'Birch', 'Cedar', 'Elm'];
    return [
      S.bankYear({ interestIncome: 400 + money(400), interestExpense: money(300), earningAssets: some(20000), fees: money(300), costs: money(500), provision: money(400), tangibleEquity: some(2000), tax: rng.pick([0, 0.21, 0.25]) }),
      S.priceToBook({ returnOnBook: Math.max(growth, 0) + rng.step(0.005, 0.3, 0.005), growth, costOfEquity: ke }),
      S.bankDividends({ capital: some(2000), years: Array.from({ length: rng.int(1, 6) }, () => ({ netIncome: 100 + money(300), assets: 500 + some(1000) })), target: 0.1, costOfEquity: ke, growth }),
      S.insurerYear({ premiums: some(2000), losses: money(1500), expenses: money(600), investmentIncome: money(200), equity: some(1500) }),
      S.fundsFromOperations({ netIncome: rng.step(-200, 200, 5), depreciation: money(200), gains: rng.step(-50, 50, 5), impairments: money(40), upkeep: money(40), unpaidRent: rng.step(-10, 10, 1), shares: some(200), price: some(80) }),
      S.capRateMove({ noi: some(200), from: rng.step(0.03, 0.12, 0.0025), to: rng.step(0.03, 0.12, 0.0025) }),
      S.propertyNav({ properties: names.slice(0, rng.int(1, 4)).map((name) => ({ name, noi: some(100), capRate: rng.step(0.03, 0.12, 0.0025) })), claims: rng.chance(0.8) ? claims : {}, stack: rng.chance(0.8) ? stack : undefined, price: some(60) }),
      S.ruleOf40({ growth: rng.step(-0.2, 1, 0.01), margin: rng.step(-0.6, 0.5, 0.01) }),
      S.retention({ opening: 100 + some(400), expansion: money(200), contraction: money(50), churn: money(50) }),
      S.growthAdjusted(names.slice(0, rng.int(2, 4)).map((name) => ({ name, evRevenue: some(20), growth: rng.step(0.01, 0.8, 0.01) }))),
      S.leaseAdjusted({ ev: some(4000), ebitda: some(400), rent: money(200), leases: rng.chance(0.5) ? money(1500) : undefined }),
      S.ownOrRent({ ebitdar: 200, ev: 1000 + some(2000), rent: some(100) }),
      S.utilityYear({ rateBase: 1000 + some(9000), equityShare: rng.step(0.3, 1, 0.05), allowedReturn: rng.step(0.07, 0.12, 0.005), debtCost: rng.step(0, 0.08, 0.005), operating: money(900), depreciation: money(400), capex: money(900) }),
      S.pipeline({ rate: rng.step(0.05, 0.2, 0.01), overhead: money(50), claims: rng.chance(0.7) ? claims : {}, stack: rng.chance(0.7) ? stack : undefined, drugs: names.slice(0, rng.int(1, 3)).map((n) => ({ name: `Drug ${n}`, stages: Array.from({ length: rng.int(0, 3) }, (_, k) => ({ name: `Phase ${k + 1}`, years: rng.int(1, 3), cost: money(100), chance: rng.step(0, 1, 0.05) })), profits: Array.from({ length: rng.int(1, 6) }, () => money(300)) })) }),
      S.drugValue({ name: `Drug ${i}`, stages: Array.from({ length: rng.int(0, 3) }, (_, k) => ({ name: `Phase ${k + 1}`, years: rng.int(1, 3), cost: money(100), chance: rng.step(0, 1, 0.05) })), profits: [money(300)] }, 0.1),
      S.sumOfParts({ parts: names.slice(0, rng.int(2, 4)).map((name) => ({ name, ebitda: rng.step(-20, 200, 5), multiple: rng.step(0, 20, 0.5), owned: rng.chance(0.3) ? 0.6 : undefined })), overhead: rng.chance(0.6) ? { cost: money(30) } : undefined, claims: rng.chance(0.8) ? claims : {}, stack: rng.chance(0.8) ? stack : undefined, marketEv: some(3000) }),
      S.liquidation({ assets: names.slice(0, rng.int(1, 4)).map((name) => ({ name, book: money(300), recovery: rng.step(0, 1, 0.05) })), costs: rng.pick([0, 0.03, 0.1]), creditors: Array.from({ length: rng.int(0, 4) }, (_, k) => ({ name: `Lender ${k + 1}`, amount: money(200), rank: rng.int(1, 3) })) }),
    ];
  };
  it('writes clean sentences with no broken numbers, whatever the inputs', () => {
    expect(many('sectors', 150, (rng, i) => calls(rng, i).flatMap((r, k) => [...badWorking(r.steps ?? [], `call ${k}`), ...sentences(r.say ? [r.say] : [], `call ${k}`), ...broken(r, `call ${k}`)]))).toEqual([]);
  }, 60_000);
  it('says in plain words what it cannot do', () => {
    const bank: S.BankInput = { interestIncome: 500, interestExpense: 180, earningAssets: 10000, fees: 100, costs: 240, provision: 30, tangibleEquity: 900 };
    const bad: (() => unknown)[] = [
      () => S.bankYear({ ...bank, earningAssets: 0 }), () => S.bankYear({ ...bank, costs: -1 }), () => S.bankYear({ ...bank, interestExpense: 900 }), () => S.bankYear({ ...bank, tax: 1 }), () => S.bankYear({ ...bank, tangibleEquity: NaN }),
      () => S.priceToBook({ returnOnBook: 0.15, growth: 0.1, costOfEquity: 0.1 }), () => S.priceToBook({ returnOnBook: 0.02, growth: 0.03, costOfEquity: 0.1 }), () => S.priceToBook({ returnOnBook: 0, growth: 0, costOfEquity: 0.1 }),
      () => S.bankDividends({ capital: 100, years: [], target: 0.1, costOfEquity: 0.1, growth: 0.02 }), () => S.bankDividends({ capital: 100, years: [{ netIncome: 1, assets: 1000 }], target: 0.1, costOfEquity: 0.1, growth: 0.05 }), () => S.bankDividends({ capital: 100, years: [{ netIncome: 10, assets: 1000 }], target: 10, costOfEquity: 0.1, growth: 0.02 }), () => S.bankDividends({ capital: 100, years: [{ netIncome: 10, assets: 1000 }], target: 0.1, costOfEquity: 0.1, growth: 0.1 }),
      () => S.insurerYear({ premiums: 0, losses: 1, expenses: 1, investmentIncome: 1, equity: 1 }), () => S.insurerYear({ premiums: 100, losses: -1, expenses: 1, investmentIncome: 1, equity: 1 }),
      () => S.fundsFromOperations({ netIncome: 1, depreciation: -1, shares: 1 }), () => S.fundsFromOperations({ netIncome: 1, depreciation: 1, shares: 0 }), () => S.fundsFromOperations({ netIncome: 1, depreciation: 1, shares: 1, price: 0 }),
      () => S.capRateMove({ noi: 10, from: 0, to: 0.05 }), () => S.propertyNav({ properties: [] }), () => S.propertyNav({ properties: [{ name: 'Offices', noi: 10, capRate: 0 }] }),
      () => S.ruleOf40({ growth: -1, margin: 0 }), () => S.retention({ opening: 0, expansion: 0, contraction: 0, churn: 0 }), () => S.retention({ opening: 10, expansion: 0, contraction: 6, churn: 6 }), () => S.growthAdjusted([{ name: 'Alder', evRevenue: 5, growth: 0.1 }]), () => S.growthAdjusted([{ name: 'Alder', evRevenue: 5, growth: 0.1 }, { name: 'Birch', evRevenue: 5, growth: 0 }]),
      () => S.leaseAdjusted({ ev: 100, ebitda: -50, rent: 20 }), () => S.leaseAdjusted({ ev: 100, ebitda: 50, rent: -1 }), () => S.ownOrRent({ ebitdar: 100, ev: 1000, rent: 100 }), () => S.ownOrRent({ ebitdar: 100, ev: 300, rent: 50 }),
      () => S.utilityYear({ rateBase: 0, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, operating: 0, depreciation: 0, capex: 0 }), () => S.utilityYear({ rateBase: 100, equityShare: 0, allowedReturn: 0.1, debtCost: 0.05, operating: 0, depreciation: 0, capex: 0 }), () => S.utilityYear({ rateBase: 100, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, operating: 0, depreciation: 200, capex: 0 }),
      () => S.drugValue({ name: 'Drug A', stages: [], profits: [] }, 0.1), () => S.drugValue({ name: 'Drug A', stages: [{ name: 'Phase 1', years: 1.5, cost: 1, chance: 0.5 }], profits: [1] }, 0.1), () => S.drugValue({ name: 'Drug A', stages: [{ name: 'Phase 1', years: 1, cost: 1, chance: 1.5 }], profits: [1] }, 0.1), () => S.drugValue({ name: 'Drug A', stages: [], profits: [1] }, 0), () => S.pipeline({ drugs: [], rate: 0.1 }), () => S.pipeline({ drugs: [{ name: 'Drug A', stages: [], profits: [1] }], rate: 0.1, overhead: -1 }),
      () => S.sumOfParts({ parts: [{ name: 'Tools', ebitda: 1, multiple: 1 }] }), () => S.sumOfParts({ parts: [{ name: 'Tools', ebitda: 1, multiple: 1 }, { name: 'Pipes', ebitda: 1, multiple: 1, owned: 1.2 }] }), () => S.sumOfParts({ parts: [{ name: 'Tools', ebitda: 1, multiple: 1 }, { name: 'Pipes', ebitda: 1, multiple: -1 }] }),
      () => S.liquidation({ assets: [], creditors: [] }), () => S.liquidation({ assets: [{ name: 'Plant', book: 10, recovery: -0.1 }], creditors: [] }), () => S.liquidation({ assets: [{ name: 'Plant', book: 10, recovery: 1 }], costs: 1, creditors: [] }), () => S.liquidation({ assets: [{ name: 'Plant', book: 10, recovery: 1 }], creditors: [{ name: 'Bank', amount: -5, rank: 1 }] }),
    ];
    for (const f of bad) complaint(f);
  });
  it('calls a tie a tie once growth is taken into account', () => {
    const r = S.growthAdjusted([{ name: 'Alder', evRevenue: 10, growth: 0.2 }, { name: 'Birch', evRevenue: 5, growth: 0.1 }]);
    expect(r.say).toBe('With growth taken into account, Alder and Birch cost the same.');
    expect(r.cheapest).toBe(1);
  });
});
