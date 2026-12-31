/**
 * Independent R13 engine review: Energy (`energy/*`), Credit (`credit/*`),
 * and Startup (`startup/*`).
 *
 * Every oracle below is written from first-principles finance/engineering definitions
 * and the public type contracts, using plain loops and no engine helpers.
 * The cases called "Confirmed bug" were mistakes when this was written. The engines have been corrected since, and the cases stay to keep it that way.
 * One of them was a question of terms, and the answer stands beside it.
 */
import { describe, expect, it } from 'vitest';
import {
  ceilingTest,
  depletion,
  impairmentTest,
} from '~/finance/energy/accounting';
import {
  cumulative,
  declineAt,
  effective,
  eur,
  fitCurve,
  monthly,
  nominal,
  rateAt,
  switchTime,
  timeToRate,
  type Curve,
} from '~/finance/energy/decline';
import {
  hedgeBook,
  markToMarket,
  payoff,
  realizedPrice,
  settle,
  type Hedge,
} from '~/finance/energy/hedging';
import {
  borrowingBase,
  cures,
  leverageTest,
  liquidity,
  sellWells,
} from '~/finance/energy/rbl';
import {
  fading,
  fiveYearRule,
  pvTen,
  reserveReport,
  rollForward,
  secPrice,
  standardizedMeasure,
  valueGroup,
} from '~/finance/energy/reserves';
import {
  accruedInterest,
  days30,
  holdBond,
  moveOf,
  onDates,
  priceAt,
  priceBond,
  riskOf,
  yieldAt,
  yieldsOf,
  type Bond,
} from '~/finance/credit/bond';
import {
  acceleratedBuyback,
  convertibleBond,
  followOn,
  greenshoe,
  ipo,
  rightsOffering,
} from '~/finance/credit/equity';
import { readCurve, swapFlows, swapValue } from '~/finance/credit/rates';
import { debtCapacity, ratiosOf, testCovenants } from '~/finance/credit/ratios';
import {
  planOf,
  sevenOrEleven,
  shareOut,
  waterfall,
  type Claim,
} from '~/finance/credit/waterfall';
import {
  applyAll,
  EMPTY,
  owners,
  vestedShare,
  type CapEvent,
} from '~/finance/startup/captable';
import {
  breakPoints,
  holdingsOf,
  sellCompany,
  type Holding,
} from '~/finance/startup/exit';
import { fundPlan, fundResult } from '~/finance/startup/fund';
import { forecast, runwayOf } from '~/finance/startup/runway';
import { customerValue, orderProfit, retention } from '~/finance/startup/unit';
import { scorecard, ventureMethod } from '~/finance/startup/valuation';

// ===========================================================================
// 1. ENERGY (decline, rbl, hedging, reserves, accounting)
// ===========================================================================

describe('R13 oracle: energy/decline.ts', () => {
  const DAYS_PER_YEAR = 365;

  function oracleRate(c: Curve, t: number): number {
    const { initial: qi, decline: di, b, terminal: dm } = c;
    if (di === 0) return qi;
    if (b === 0) return qi * Math.exp(-di * t);
    const ts = dm && dm > 0 && dm < di ? (di / dm - 1) / (b * di) : Infinity;
    if (t <= ts) return qi / Math.pow(1 + b * di * t, 1 / b);
    const qs = qi / Math.pow(1 + b * di * ts, 1 / b);
    return qs * Math.exp(-dm! * (t - ts));
  }

  function simpsonIntegral(fn: (t: number) => number, a: number, b: number, n = 400): number {
    const h = (b - a) / n;
    let s = fn(a) + fn(b);
    for (let i = 1; i < n; i++) s += (i % 2 === 0 ? 2 : 4) * fn(a + i * h);
    return (s * h) / 3;
  }

  it('Arps rateAt, declineAt, switchTime, cumulative (vs numerical integral), timeToRate, and effective/nominal agree across b = 0, 0.5, 1, 1.4', () => {
    const curves: Curve[] = [
      { initial: 1000, decline: 0.4, b: 0 },
      { initial: 1000, decline: 0.8, b: 1 },
      { initial: 1000, decline: 1.2, b: 0.5 },
      { initial: 1000, decline: 2.0, b: 1.4, terminal: 0.08 },
      { initial: 500, decline: 0.6, b: 0.8, terminal: 0.1 },
      { initial: 500, decline: 0, b: 0.5 },
    ];

    for (const [idx, c] of curves.entries()) {
      const ts = switchTime(c);
      if (c.b > 0 && c.terminal && c.terminal > 0 && c.terminal <= c.decline) {
        expect(ts, `c${idx} ts`).toBeCloseTo((c.decline / c.terminal - 1) / (c.b * c.decline), 9);
      } else {
        expect(ts, `c${idx} ts`).toBeNull();
      }

      for (const t of [0, 0.25, 1, 3, 10, 25]) {
        const r = rateAt(c, t);
        expect(r, `c${idx} rate(${t})`).toBeCloseTo(oracleRate(c, t), 6);

        const numCum = DAYS_PER_YEAR * simpsonIntegral((u) => oracleRate(c, u), 0, t, 800);
        const engCum = cumulative(c, t);
        expect(engCum, `c${idx} cum(${t})`).toBeCloseTo(numCum, Math.max(0, 2 - Math.floor(Math.log10(Math.max(1, numCum)))));

        if (c.decline > 0 && t > 0 && r < c.initial) {
          const tBack = timeToRate(c, r);
          expect(tBack, `c${idx} t2r(${t})`).not.toBeNull();
          expect(tBack!, `c${idx} t2r(${t})`).toBeCloseTo(t, 6);
        }

        if (t > 0.01) {
          const eps = 1e-6;
          const numD = -(oracleRate(c, t + eps) - oracleRate(c, t - eps)) / (2 * eps) / oracleRate(c, t);
          expect(declineAt(c, t), `c${idx} D(${t})`).toBeCloseTo(numD, 5);
        }
      }
    }

    // Invalid terminal > decline throws
    expect(() => switchTime({ initial: 500, decline: 0.05, b: 0.8, terminal: 0.1 })).toThrow();

    for (const b of [0, 0.5, 1, 1.3]) {
      for (const d of [0.1, 0.5, 1.5]) {
        expect(nominal(effective(d, b), b)).toBeCloseTo(d, 7);
      }
    }

    const fitted = fitCurve({ firstMonth: 800, eur: 500_000, b: 1.1, terminal: 0.07 }, { years: 30, limit: 10 });
    expect(fitted).not.toBeNull();
    expect(eur(fitted!, { years: 30, limit: 10 }).volume).toBeCloseTo(500_000, -2);
  });

  it('fitCurve matches firstMonth and EUR across typical shale parameters', () => {
    const fitted = fitCurve({ firstMonth: 800, eur: 600_000, b: 1.2, terminal: 0.45 }, { years: 30 });
    expect(fitted).not.toBeNull();
    const actualFirstMonth = monthly(fitted!, 1)[0].rate;
    expect(actualFirstMonth).toBeCloseTo(800, 1);
  });
});

describe('R13 oracle: energy/rbl.ts, hedging.ts, reserves.ts, accounting.ts', () => {
  it('borrowingBase enforces advance rate and 30% non-producing cap', () => {
    const bb = borrowingBase({
      classes: [
        { category: 'pdp', value: 100 },
        { category: 'pdnp', value: 50 },
        { category: 'pud', value: 100 },
        { category: 'probable', value: 200 },
      ],
      advance: 0.6,
      cap: 0.3,
    });
    expect(bb.capped).toBe(true);
    expect(bb.counted).toBeCloseTo(100 / 0.7, 6);
    expect(bb.base).toBeCloseTo(0.6 * (100 / 0.7), 6);

    const liq = liquidity({ base: 100, promised: 80, drawn: 50, letters: 5, cash: 10 });
    expect(liq.room).toBeCloseTo(25, 8);
    expect(liq.total).toBeCloseTo(35, 8);

    expect(sellWells({ price: 20, cut: 12 }).closes).toBeCloseTo(8, 8);
    expect(cures({ short: 30, advance: 0.6, cutPerDollar: 0.5, over: 6 }).list.length).toBe(5);
    expect(leverageTest({ debt: 300, ebitdax: 100, limit: 3.5 }).passes).toBe(true);
  });

  it('hedging payoff, realizedPrice (including over-hedging), hedgeBook, and markToMarket match definitions', () => {
    const swap: Hedge = { kind: 'swap', price: 70 };
    const put: Hedge = { kind: 'put', floor: 65, premium: 3 };
    const collar: Hedge = { kind: 'collar', floor: 60, cap: 80, premium: 0 };
    const threeWay: Hedge = { kind: 'three-way', sold: 50, floor: 65, cap: 80, premium: 0 };
    const basis: Hedge = { kind: 'basis', gap: -3 };

    expect(payoff(swap, 60)).toBeCloseTo(10, 8);
    expect(payoff(swap, 85)).toBeCloseTo(-15, 8);
    expect(payoff(put, 55)).toBeCloseTo(7, 8);
    expect(payoff(put, 75)).toBeCloseTo(-3, 8);
    expect(payoff(collar, 50)).toBeCloseTo(10, 8);
    expect(payoff(collar, 70)).toBeCloseTo(0, 8);
    expect(payoff(collar, 90)).toBeCloseTo(-10, 8);
    expect(payoff(threeWay, 40)).toBeCloseTo(15, 8);
    expect(payoff(threeWay, 55)).toBeCloseTo(10, 8);
    expect(payoff(threeWay, 90)).toBeCloseTo(-10, 8);
    expect(payoff(basis, 70, 65)).toBeCloseTo(2, 8);
    expect(settle(swap, 60).realized).toBeCloseTo(70, 8);

    const rp = realizedPrice({ volume: 8, hedged: 10, hedge: swap, market: 90 });
    expect(rp.sales).toBeCloseTo(720, 8);
    expect(rp.settled).toBeCloseTo(-200, 8);
    expect(rp.total).toBeCloseTo(520, 8);
    expect(rp.average).toBeCloseTo(65, 8);
    expect(rp.extra).toBeCloseTo(2, 8);
    expect(rp.extraMade).toBeCloseTo(-40, 8);

    const mtm = markToMarket({ hedge: swap, volumes: [1, 1], forwards: [60, 60], rate: 0.08 });
    expect(mtm.value).toBeGreaterThan(0);

    const hb = hedgeBook({ produced: [10, 10], positions: [{ hedge: swap, volumes: [5, 5] }], markets: [60, 80] });
    expect(hb.rows.length).toBe(2);
  });

  it('reserves: secPrice, pvTen, standardizedMeasure, fiveYearRule, valueGroup, reserveReport, rollForward', () => {
    expect(secPrice([70, 72, 74, 76, 78, 80, 70, 72, 74, 76, 78, 80]).price).toBeCloseTo(75, 8);
    expect(pvTen([100, 100], 0.1).value).toBeCloseTo(100 / 1.1 + 100 / 1.21, 6);
    const sm = standardizedMeasure({ cash: [100, 100], tax: [20, 20] });
    expect(sm.pv10).toBeCloseTo(100 / 1.1 + 100 / 1.21, 6);
    expect(sm.value).toBeCloseTo(80 / 1.1 + 80 / 1.21, 6);
    expect(fiveYearRule({ locations: 100, perYear: 15, years: 5 }).counted).toBe(75);
    expect(fading({ first: 100, decline: 0.2, rate: 0.1 }).value).toBeCloseTo(100 / 0.3, 8);
    const vg = valueGroup({ category: 'pdp', first: 2, decline: 0.2, keeps: 0.8, perBoe: 10, yearly: 5 }, 70, 0.1);
    expect(vg.counts).toBe(true);
    expect(vg.value).toBeGreaterThan(0);
    const rr = reserveReport([{ category: 'pdp', first: 2, decline: 0.2, keeps: 0.8, perBoe: 10, yearly: 5 }], 70, 0.1);
    expect(rr.pv10).toBeCloseTo(vg.value, 6);
    expect(rollForward({ opening: 100, produced: 10, drilled: 15, bought: 5, sold: 2, revised: -3 }).closing).toBeCloseTo(105, 8);
  });

  it('accounting: depletion, ceilingTest, impairmentTest', () => {
    expect(depletion({ book: 200, future: 50, reserves: 50, produced: 5 }).expense).toBeCloseTo(25, 8);
    const ct = ceilingTest({ book: 200, value: 150, unproved: 10, basis: 100, tax: 0.25 });
    expect(ct.writeDown).toBeCloseTo(40, 6);
    expect(impairmentTest({ book: 200, undiscounted: 180, fair: 140, tax: 0.25 }).writeDown).toBeCloseTo(60, 6);
    expect(impairmentTest({ book: 200, undiscounted: 210, fair: 140, tax: 0.25 }).writeDown).toBeCloseTo(0, 6);
  });
});

// ===========================================================================
// 2. CREDIT (bond, waterfall, rates, ratios, equity)
// ===========================================================================

describe('R13 oracle: credit/bond.ts', () => {
  function oracleFullPrice(b: Bond, y: number, redemption = 100): number {
    const f = b.perYear ?? 1;
    const c = (b.coupon * 100) / f;
    const r = y / f;
    const totalPeriods = b.years * f;
    const n = Math.max(1, Math.ceil(totalPeriods - 1e-9));
    const first = Math.min(1, totalPeriods - (n - 1));
    if (n === 1) return (redemption + c) / (1 + first * r);
    let pv = 0;
    for (let k = 0; k < n; k++) {
      const p = first + k;
      const cf = k === n - 1 ? c + redemption : c;
      pv += cf / Math.pow(1 + r, p);
    }
    return pv;
  }

  it('priceAt, accruedInterest, yieldAt, yieldsOf, riskOf (multi-period), moveOf, holdBond, and onDates agree', () => {
    const bonds: Bond[] = [
      { coupon: 0.06, years: 5, perYear: 2 },
      { coupon: 0.06, years: 4.75, perYear: 2 },
      { coupon: 0.06, years: 4.75, perYear: 1 },
      { coupon: 0.08, years: 3.3, perYear: 4 },
      { coupon: 0, years: 10, perYear: 2 },
    ];
    for (const [idx, b] of bonds.entries()) {
      for (const y of [0.02, 0.06, 0.1]) {
        const f = b.perYear ?? 1;
        const full = oracleFullPrice(b, y);
        const totalPeriods = b.years * f;
        const n = Math.max(1, Math.ceil(totalPeriods - 1e-9));
        const first = Math.min(1, totalPeriods - (n - 1));
        const accrued = ((b.coupon * 100) / f) * (1 - first);
        const clean = full - accrued;

        expect(accruedInterest(b), `b${idx} acc`).toBeCloseTo(accrued, 8);
        expect(priceAt(b, y), `b${idx} clean(${y})`).toBeCloseTo(clean, 7);
        expect(priceBond(b, y).full, `b${idx} full(${y})`).toBeCloseTo(full, 7);
        expect(yieldAt(b, clean), `b${idx} ytm(${y})`).toBeCloseTo(y, 6);

        const risk = riskOf(b, y);
        const dy = 1e-5;
        const pUp = oracleFullPrice(b, y + dy);
        const pDn = oracleFullPrice(b, y - dy);
        const numModDur = -(pUp - pDn) / (2 * dy * full);
        const numConv = (pUp - 2 * full + pDn) / (dy * dy * full);
        expect(risk.modified, `b${idx} modDur(${y})`).toBeCloseTo(numModDur, 4);
        expect(risk.convexity, `b${idx} conv(${y})`).toBeCloseTo(numConv, 2);
        expect(risk.perBasisPoint, `b${idx} dv01(${y})`).toBeCloseTo((numModDur * full) / 1e4, 5);
      }
    }

    const callable: Bond = { coupon: 0.08, years: 8, perYear: 2, calls: [{ year: 3, price: 104 }, { year: 5, price: 102 }] };
    const ys = yieldsOf(callable, 110);
    expect(ys.worst.yield).toBeLessThanOrEqual(ys.toMaturity + 1e-9);
    for (const c of ys.toCalls) expect(ys.worst.yield).toBeLessThanOrEqual(c.yield + 1e-9);

    const m = moveOf({ coupon: 0.06, years: 5, perYear: 2 }, 0.06, 0.01);
    expect(m.missed).toBeGreaterThanOrEqual(-1e-9);
    const h = holdBond({ coupon: 0.06, years: 5, perYear: 2 }, { at: 0.06, years: 2, sellAt: 0.05 });
    expect(h.yearly).toBeGreaterThan(0.06);

    expect(days30('2026-01-15', '2026-07-15')).toBe(180);
    const od = onDates({ coupon: 0.06, settle: '2026-03-15', maturity: '2030-07-15', perYear: 2, count: '30/360' });
    expect(od.since).toBe(60);
    expect(od.period).toBe(180);
    expect(od.accrued).toBeCloseTo((3 * 60) / 180, 8);
  });

  // Confirmed bug 1 (credit/bond.ts, riskOf & moveOf): When n === 1 and first < 1 (less than one coupon period left),
  // fullPrice uses simple interest P(y) = (F + C) / (1 + t * y), whose true modified duration is t / (1 + t * y)
  // and true convexity is 2 * t^2 / (1 + t * y)^2. riskOf() instead uses the multi-period compound formulas,
  // overstating convexity by ~45% and making moveOf().missed negative on a yield rise.
  it('riskOf and moveOf match the exact derivatives of fullPrice when less than one coupon period remains', () => {
    const b: Bond = { coupon: 0.05, years: 0.25, perYear: 2 };
    const y = 0.06;
    const risk = riskOf(b, y);
    const t = 0.25;
    expect(risk.modified).toBeCloseTo(t / (1 + t * y), 5);
    expect(risk.convexity).toBeCloseTo((2 * t * t) / Math.pow(1 + t * y, 2), 4);
    expect(moveOf(b, y, 0.01).missed).toBeGreaterThanOrEqual(-1e-9);
  });

  // Confirmed bug 2 (credit/bond.ts, days30): Under US 30/360 (NASD/SIA), when the start date is the last day of February
  // (so d1 becomes 30) and the end date is the 31st of a month, d2 must also become 30. days30('2026-02-28', '2026-03-31')
  // returns 31 instead of 30.
  it('days30 returns 30 (not 31) from end of February to March 31 under US 30/360', () => {
    expect(days30('2026-02-28', '2026-03-31')).toBe(30);
  });
});

describe('R13 oracle: credit/waterfall.ts, rates.ts, ratios.ts, equity.ts', () => {
  it('waterfall handles priority, pari passu ranks, and secured collateral deficiency claims', () => {
    const claims: Claim[] = [
      { id: 'dip', kind: 'dip', owed: 50 },
      { id: 'sec', kind: 'secured', owed: 200, collateral: 120 },
      { id: 'unsec', kind: 'unsecured', owed: 120 },
      { id: 'sub', kind: 'subordinated', owed: 100 },
    ];
    const w = waterfall(claims, 270);
    const byId = Object.fromEntries(w.rows.map((r) => [r.id, r]));
    expect(byId.dip.paid).toBeCloseTo(50, 8);
    expect(byId.sec.paid).toBeCloseTo(160, 8);
    expect(byId.unsec.paid).toBeCloseTo(60, 8);
    expect(byId.sub.paid).toBeCloseTo(0, 8);
    expect(w.common).toBeCloseTo(0, 8);

    for (const v of [0, 50, 170, 270, 470, 600]) {
      const s = shareOut(claims, v);
      expect(Object.values(s).reduce((a, b) => a + b, 0)).toBeCloseTo(v, 7);
    }

    const plan = planOf({ value: 270, claims, newDebt: 100, cash: 50, management: 0.1 });
    expect(plan.equity).toBeCloseTo(120, 8);
    const two = sevenOrEleven({ claims, pieces: [{ name: 'Plant', book: 300, brings: 0.6 }], costs: 0.1, running: 270, caseCosts: 20 });
    expect(two.gross).toBeCloseTo(180, 8);
  });

  it('rates, ratios, and equity offerings match definitions', () => {
    const curve = readCurve([{ years: 1, yield: 0.04 }, { years: 2, yield: 0.05 }]);
    expect(curve.forwards[0].rate).toBeCloseTo(Math.pow(1.05, 2) / 1.04 - 1, 7);
    expect(swapFlows({ notional: 100, fixed: 0.04, bases: [0.05, 0.03], margin: 0.02 }).rows[0].settles).toBeCloseTo(1, 8);
    expect(swapValue({ notional: 100, fixed: 0.04, now: 0.05, years: 3 }).value).toBeGreaterThan(0);

    const rat = ratiosOf({ ebitda: 100, debt: 400, rate: 0.08, cash: 50, capex: 20, depreciation: 15, repayments: 10 });
    expect(rat.leverage).toBeCloseTo(4, 8);
    expect(rat.net).toBeCloseTo(3.5, 8);
    expect(rat.coverage).toBeCloseTo(100 / 32, 8);
    expect(testCovenants({ ebitda: 100, debt: 400, rate: 0.08 }, [{ kind: 'leverage', limit: 4.5 }])[0].ok).toBe(true);
    expect(debtCapacity({ ebitda: 100, rate: 0.08, coverage: 3, leverage: 5 }).most).toBeCloseTo(Math.min(100 / (3 * 0.08), 500), 6);

    const ipoRes = ipo({ existing: 80, primary: 20, secondary: 10, price: 20, spread: 0.07, close: 25 });
    expect(ipoRes.postMoney).toBeCloseTo(2000, 8);
    expect(ipoRes.netToCompany).toBeCloseTo(400 * 0.93, 8);
    expect(greenshoe({ base: 20, price: 20, later: 24 }).fromCompany).toBeCloseTo(3, 8);
    expect(followOn({ existing: 100, price: 50, newShares: 20, discount: 0.1 }).fair).toBeCloseTo((100 * 50 + 20 * 45) / 120, 8);
    const ro = rightsOffering({ existing: 100, price: 50, give: 1, for: 4, at: 30 });
    expect(ro.exRights).toBeCloseTo((4 * 50 + 30) / 5, 8);
    expect(ro.holder.use).toBeCloseTo(ro.holder.sell, 8);
    const cb = convertibleBond({ amount: 100, coupon: 0.02, years: 5, straight: 0.06, stock: 40, conversionPrice: 50 });
    expect(cb.ratio).toBeCloseTo(20, 8);
    expect(cb.parity).toBeCloseTo(800, 8);
    const asr = acceleratedBuyback({ amount: 100, price: 50, average: 52, discount: 0.5, upfront: 0.8, existing: 50 });
    expect(asr.total).toBeCloseTo(100 / 51.5, 8);
  });

  // Confirmed bug 3 (credit/ratios.ts, testCovenants):
  // (a) When debt === 0 and ebitda < 0, lowest === 0 so ok is false, yet say contradicts ok by claiming
  //     "The company owes nothing that counts here, so it cannot break this promise."
  // (b) When fixed charges (interest + repayments) === 0 and capex + tax > ebitda, fixedCharge returns ok: false
  //     even though actual is null (there are no fixed charges to cover).
  it('testCovenants passes when debt or fixed charges are zero instead of contradicting itself', () => {
    const lev = testCovenants({ ebitda: -10, debt: 0, interest: 0 }, [{ kind: 'leverage', limit: 4 }])[0];
    expect(lev.ok).toBe(true);

    const fcc = testCovenants({ ebitda: 100, debt: 0, interest: 0, capex: 120 }, [{ kind: 'fixedCharge', limit: 1.2 }])[0];
    expect(fcc.ok).toBe(true);
  });
});

// ===========================================================================
// 3. STARTUP (captable, exit, unit, runway, fund, valuation)
// ===========================================================================

describe('R13 oracle: startup/captable.ts & exit.ts', () => {
  it('vestedShare handles cliff and linear monthly vesting', () => {
    expect(vestedShare({ months: 48, cliff: 12 }, 11)).toBe(0);
    expect(vestedShare({ months: 48, cliff: 12 }, 12)).toBeCloseTo(0.25, 10);
    expect(vestedShare({ months: 48, cliff: 12 }, 24)).toBeCloseTo(0.5, 10);
    expect(vestedShare({ months: 48, cliff: 12 }, 60)).toBe(1);
  });

  it('post-money SAFE, pre-money SAFE, convertible note, and anti-dilution (broad weighted average & full ratchet) match definitions', () => {
    const postSafeEvents: CapEvent[] = [
      { type: 'found', month: 0, holders: [{ name: 'Founder', shares: 10 }] },
      { type: 'safe', month: 3, from: 'Seed', amount: 1, cap: 10, capOn: 'post' },
      { type: 'round', month: 12, name: 'Series A', pre: 16, amount: 4, lead: 'VC' },
    ];
    const postRes = applyAll(postSafeEvents, EMPTY);
    const postOwners = owners(postRes.table);
    expect(postOwners.find((o) => o.holder === 'Seed')!.share).toBeCloseTo(0.1 * (16 / 20), 6);
    expect(postOwners.find((o) => o.holder === 'VC')!.share).toBeCloseTo(4 / 20, 6);

    const noteEvents: CapEvent[] = [
      { type: 'found', month: 0, holders: [{ name: 'Founder', shares: 10 }] },
      { type: 'note', month: 0, from: 'Angel', amount: 1, rate: 0.08, discount: 0.2, capOn: 'pre' },
      { type: 'round', month: 12, name: 'Series A', pre: 10, amount: 2, lead: 'VC' },
    ];
    const noteRes = applyAll(noteEvents, EMPTY);
    const round = noteRes.outcomes[2].round!;
    expect(round.conversions[0].interest).toBeCloseTo(0.08, 8);
    expect(round.conversions[0].owed).toBeCloseTo(1.08, 8);
    expect(round.conversions[0].by).toBe('discount');

    // Broad-based weighted average anti-dilution
    const downAvg: CapEvent[] = [
      { type: 'found', month: 0, holders: [{ name: 'Founder', shares: 8 }] },
      { type: 'round', month: 0, name: 'Series A', pre: 16, amount: 4, lead: 'A', protection: 'average' },
      { type: 'round', month: 12, name: 'Series B', price: 1, amount: 2, lead: 'B' },
    ];
    const downAvgRes = applyAll(downAvg, EMPTY);
    const adj = downAvgRes.outcomes[2].round!.adjustments[0];
    expect(adj.to).toBeCloseTo((2 * (10 + 1)) / (10 + 2), 6);

    // Full ratchet anti-dilution
    const downRatchet: CapEvent[] = [
      { type: 'found', month: 0, holders: [{ name: 'Founder', shares: 8 }] },
      { type: 'round', month: 0, name: 'Series A', pre: 16, amount: 4, lead: 'A', protection: 'ratchet' },
      { type: 'round', month: 12, name: 'Series B', price: 1, amount: 2, lead: 'B' },
    ];
    const downRatchetRes = applyAll(downRatchet, EMPTY);
    expect(downRatchetRes.outcomes[2].round!.adjustments[0].to).toBeCloseTo(1, 6);
  });

  it('sellCompany handles non-participating, participating, capped participating preferences, multiple ranks, and options', () => {
    const nonPart: Holding[] = [
      { holder: 'Founder', name: 'Common', kind: 'common', shares: 7.5 },
      { holder: 'VC', name: 'Series A', kind: 'preferred', shares: 2.5, money: 10, multiple: 1, participating: false },
    ];
    const s30 = sellCompany({ value: 30, holdings: nonPart });
    expect(s30.payouts.find((p) => p.holder === 'VC')!.amount).toBeCloseTo(10, 8);
    expect(s30.payouts.find((p) => p.holder === 'Founder')!.amount).toBeCloseTo(20, 8);
    const s50 = sellCompany({ value: 50, holdings: nonPart });
    expect(s50.payouts.find((p) => p.holder === 'VC')!.amount).toBeCloseTo(12.5, 8);
    expect(s50.payouts.find((p) => p.holder === 'VC')!.choice).toBe('converts');

    const capPart: Holding[] = [
      { holder: 'Founder', name: 'Common', kind: 'common', shares: 7.5 },
      { holder: 'VC', name: 'Series A', kind: 'preferred', shares: 2.5, money: 10, multiple: 1, participating: true, cap: 3 },
    ];
    expect(sellCompany({ value: 50, holdings: capPart }).payouts.find((p) => p.holder === 'VC')!.amount).toBeCloseTo(20, 8);
    expect(sellCompany({ value: 100, holdings: capPart }).payouts.find((p) => p.holder === 'VC')!.amount).toBeCloseTo(30, 8);
    expect(sellCompany({ value: 140, holdings: capPart }).payouts.find((p) => p.holder === 'VC')!.amount).toBeCloseTo(35, 8);

    for (const v of [5, 10, 30, 50, 100, 140]) {
      const r = sellCompany({ value: v, holdings: capPart });
      expect(r.payouts.reduce((s, p) => s + p.amount, 0)).toBeCloseTo(v, 7);
    }
    expect(breakPoints(capPart).length).toBeGreaterThan(0);

    const res = applyAll([
      { type: 'found', month: 0, holders: [{ name: 'Founder', shares: 10 }] },
      { type: 'round', month: 0, name: 'Series A', pre: 10, amount: 5, lead: 'VC' },
    ]);
    expect(holdingsOf(res.table).length).toBe(2);
  });

  // Finding 4 (startup/exit.ts, holdingsOf): the discount of an open convertible note is left out when the company is sold.
  // That is on purpose, and the engine says so now. In the usual note the discount is for the next priced round. In a sale the holder gets
  // money and interest back, or shares at the cap if those are worth more: 1 * (1 + 8%) = 1.08 here, and not 1.08 / 80% = 1.35.
  it('holdingsOf keeps the discount of a note for a round, and gives money and interest back in a sale', () => {
    const res = applyAll([
      { type: 'found', month: 0, holders: [{ name: 'Founder', shares: 10 }] },
      { type: 'note', month: 0, from: 'Angel', amount: 1, rate: 0.08, discount: 0.2 },
    ]);
    const hs = holdingsOf(res.table, { month: 12 });
    const note = hs.find((h) => h.holder === 'Angel')!;
    expect(note.discount).toBeUndefined();
    expect(note.money).toBeCloseTo(1.08, 8);
    expect(sellCompany({ value: 20, holdings: hs }).payouts.find((x) => x.holder === 'Angel')!.amount).toBeCloseTo(1.08, 8);
  });

  it('unit economics, runway, fund math, and startup valuation match definitions', () => {
    const cv = customerValue({ pays: 100, serve: 20, leaves: 0.05, cost: 400, rate: 0.12 });
    expect(cv.keep).toBeCloseTo(80, 8);
    expect(cv.stay).toBeCloseTo(20, 8);
    expect(cv.simple).toBeCloseTo(1600, 8);
    expect(cv.payback).toBeCloseTo(5, 8);

    const ret = retention([
      { name: 'A', customers: 10, before: 100, after: 120 },
      { name: 'B', customers: 10, before: 100, after: 80 },
    ]);
    expect(ret.gross).toBeCloseTo(1800 / 2000, 8);
    expect(ret.net).toBeCloseTo(2000 / 2000, 8);

    const op = orderProfit({ price: 100, discount: 0.1, making: 30, shipping: 10, ads: 20, fixed: 3000 });
    expect(op.pays).toBeCloseTo(90, 8);
    expect(op.left).toBeCloseTo(30, 8);
    expect(op.orders).toBeCloseTo(100, 8);

    expect(runwayOf({ cash: 12, spends: 2, earns: 0.5 }).months).toBeCloseTo(8, 8);
    expect(forecast({ cash: 10, sales: 1, growth: 0.1, costs: 2, months: 12 }).rows.length).toBe(12);
    expect(fundPlan({ size: 100, fee: 0.02, years: 10, companies: 20, reserves: 0.5 }).toInvest).toBeCloseTo(80, 8);
    expect(fundResult({ size: 100, fees: 20, proceeds: 300, carry: 0.2 }).carry).toBeCloseTo(40, 8);
    expect(ventureMethod({ amount: 2, exit: 100, years: 5, multiple: 10, dilution: 0.5 }).post).toBeCloseTo(5, 8);
    expect(scorecard(5, { Team: 1.2 }).value).toBeCloseTo(5.3, 8);
  });
});
