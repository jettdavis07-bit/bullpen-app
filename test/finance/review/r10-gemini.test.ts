/**
 * Independent R10 review tests for bridge, dilution, multiples, structure, and sectors.
 * Reference implementations are written from finance definitions and JSDoc contracts alone,
 * then compared against the engines across edge cases and input grids.
 */
import { describe, expect, it } from 'vitest';
import {
  applyMove,
  bridge,
  bridgeBack,
  bridgeChart,
  CLAIMS,
  claimsOf,
  claimWords,
  EV_MOVES,
  land,
  LEFT_OUT,
  marketValue,
  moveById,
  netClaims,
  priceAt,
  shareStep,
  toPrice,
  type ClaimId,
  type Claims,
} from '~/finance/bridge';
import {
  atOffer,
  converted,
  countShares,
  diluted,
  dilutionCurve,
  priceFor,
  solvePrice,
  splitAt,
  treasury,
  type Convertible,
  type Stack,
  type Tranche,
} from '~/finance/dilution';
import {
  acrossDebt,
  applyMultiple,
  applyPremium,
  calendarize,
  compareMultiples,
  compsTable,
  controlPremium,
  dealPremiums,
  driveMultiple,
  drivePe,
  growthChart,
  ltm,
  MISMATCH,
  ntm,
  PAIRS,
  precedents,
  statsOf,
  twoStage,
  type Growing,
  type MetricId,
  type Peer,
  type Profile,
  type RatioId,
} from '~/finance/multiples';
import {
  assetOrStock,
  breakUp,
  closeGap,
  closingPrice,
  compareBids,
  earned,
  EXCHANGE_KINDS,
  exchangeAt,
  exchangeChart,
  exchangePath,
  exchangeSay,
  pegChart,
  SELLERS,
  valueEarnout,
  type AssetOrStockInput,
  type Bid,
  type EarnoutInput,
  type ExchangeInput,
  type ExchangeTerms,
  type SellerKind,
} from '~/finance/structure';
import {
  bankDividends,
  bankYear,
  bookChart,
  capRateMove,
  drugValue,
  fundsFromOperations,
  growthAdjusted,
  insurerYear,
  leaseAdjusted,
  liquidation,
  ownOrRent,
  pipeline,
  priceToBook,
  propertyNav,
  RENT_TIMES,
  retention,
  ruleOf40,
  sumOfParts,
  utilityYear,
  type Drug,
} from '~/finance/sectors';
import type { Capital } from '~/finance/types';

const near = (a: number, b: number, tol = 1e-7) =>
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

function makeRng(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    float: (lo: number, hi: number) => lo + (hi - lo) * next(),
    int: (lo: number, hi: number) => Math.floor(lo + (hi - lo + 1) * next()),
    chance: (p: number) => next() < p,
    pick: <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)]!,
  };
}

// ================================================================================================
// 1. DILUTION REFERENCE IMPLEMENTATION
// ================================================================================================

function refTreasury(options: readonly Tranche[], price: number) {
  let added = 0;
  const rows = options.map((o) => {
    const inTheMoney = price > o.strike;
    const paid = inTheMoney ? o.count * o.strike : 0;
    const bought = inTheMoney && price > 0 ? paid / price : 0;
    const rowAdded = inTheMoney ? o.count - bought : 0;
    added += rowAdded;
    return { ...o, inTheMoney, paid, bought, added: rowAdded };
  });
  return { rows, added };
}

function refConverted(convertibles: readonly Convertible[], price: number) {
  let added = 0;
  let debt = 0;
  const rows = convertibles.map((c) => {
    const shares = c.principal / c.conversionPrice;
    const inTheMoney = price > c.conversionPrice;
    const rowAdded = inTheMoney ? shares : 0;
    const rowDebt = inTheMoney ? 0 : c.principal;
    added += rowAdded;
    debt += rowDebt;
    return { ...c, shares, inTheMoney, added: rowAdded, debt: rowDebt };
  });
  return { rows, added, debt };
}

function refCountShares(stack: Stack, price: number) {
  const basic = stack.basicShares;
  const rsus = stack.rsus ?? 0;
  const options = refTreasury(stack.options ?? [], price).added;
  const conv = refConverted(stack.convertibles ?? [], price);
  const shares = basic + rsus + options + conv.added;
  return {
    basic,
    options,
    rsus,
    convertibles: conv.added,
    shares,
    convertibleDebt: conv.debt,
  };
}

/**
 * Total value distributed to basic shares, RSUs, options (net intrinsic), and convertibles
 * (max of par principal or converted equity value) as a continuous, strictly increasing function of P > 0.
 */
function claimsAtPrice(stack: Stack, price: number): number {
  const basic = stack.basicShares + (stack.rsus ?? 0);
  let total = basic * price;
  for (const o of stack.options ?? []) {
    if (price > o.strike) total += o.count * (price - o.strike);
  }
  for (const c of stack.convertibles ?? []) {
    const asShares = (c.principal / c.conversionPrice) * price;
    total += Math.max(c.principal, asShares);
  }
  return total;
}

function refSolvePrice(stack: Stack, value: number): number {
  const minClaim = claimsAtPrice(stack, 0);
  if (value <= minClaim) return 0;
  let lo = 0;
  let hi = Math.max(1, value / stack.basicShares + 1);
  while (claimsAtPrice(stack, hi) < value) hi *= 2;
  for (let i = 0; i < 120; i++) {
    const mid = (lo + hi) / 2;
    if (claimsAtPrice(stack, mid) < value) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ================================================================================================
// 2. BRIDGE REFERENCE IMPLEMENTATION
// ================================================================================================

const CLAIM_SIGNS: Record<ClaimId, 1 | -1> = {
  debt: 1,
  financeLeases: 1,
  convertibles: 1,
  preferred: 1,
  nci: 1,
  pension: 1,
  owed: 1,
  cash: -1,
  investments: -1,
};

function refNetClaims(claims: Claims): number {
  let total = 0;
  for (const [k, s] of Object.entries(CLAIM_SIGNS) as [ClaimId, 1 | -1][]) {
    total += s * (claims[k] ?? 0);
  }
  return total;
}

function refClaimsOf(c: Capital, price: number | null = c.sharePrice): Claims {
  const debt = c.debt.reduce((a, d) => a + d.amount, 0);
  let convertibles = 0;
  for (const conv of c.convertibles) {
    if (price === null || price <= conv.conversionPrice) {
      convertibles += conv.principal;
    }
  }
  return {
    ...(debt ? { debt } : {}),
    ...(convertibles ? { convertibles } : {}),
    ...(c.preferred ? { preferred: c.preferred } : {}),
    ...(c.nci ? { nci: c.nci } : {}),
    ...(c.cash ? { cash: c.cash } : {}),
    ...(c.investments ? { investments: c.investments } : {}),
  };
}

/** Independent expectation for each of the 53 EV_MOVES from financial accounting first principles. */
const REF_MOVES: Record<string, (v: Record<string, number>) => { equity: number; ev: number; items: Claims; issued?: number }> = {
  'borrow-hold': (v) => ({ equity: 0, ev: 0, items: { debt: v.amount, cash: v.amount }, issued: 0 }),
  'borrow-buyback': (v) => ({ equity: -v.amount, ev: 0, items: { debt: v.amount }, issued: -v.amount }),
  'borrow-dividend': (v) => ({ equity: -v.amount, ev: 0, items: { debt: v.amount }, issued: 0 }),
  'borrow-factory': (v) => ({ equity: 0, ev: v.amount, items: { debt: v.amount }, issued: 0 }),
  'repay-debt': (v) => ({ equity: 0, ev: 0, items: { debt: -v.amount, cash: -v.amount }, issued: 0 }),
  'convert-debt': (v) => ({ equity: v.amount, ev: 0, items: { convertibles: -v.amount }, issued: v.amount }),
  'revolver-suppliers': (v) => ({ equity: 0, ev: v.amount, items: { debt: v.amount }, issued: 0 }),
  'issue-hold': (v) => ({ equity: v.amount, ev: 0, items: { cash: v.amount }, issued: v.amount }),
  'issue-repay': (v) => ({ equity: v.amount, ev: 0, items: { debt: -v.amount }, issued: v.amount }),
  'issue-factory': (v) => ({ equity: v.amount, ev: v.amount, items: {}, issued: v.amount }),
  'buyback-cash': (v) => ({ equity: -v.amount, ev: 0, items: { cash: -v.amount }, issued: -v.amount }),
  'dividend-cash': (v) => ({ equity: -v.amount, ev: 0, items: { cash: -v.amount }, issued: 0 }),
  'preferred-hold': (v) => ({ equity: 0, ev: 0, items: { preferred: v.amount, cash: v.amount }, issued: 0 }),
  'preferred-buyback': (v) => ({ equity: -v.amount, ev: 0, items: { preferred: v.amount }, issued: -v.amount }),
  split: () => ({ equity: 0, ev: 0, items: {}, issued: 0 }),
  'issue-dividend': (v) => ({ equity: 0, ev: 0, items: {}, issued: v.amount }),
  'options-exercised': (v) => ({ equity: v.options * v.strike, ev: 0, items: { cash: v.options * v.strike }, issued: v.options * v.strike }),
  'issue-with-fee': (v) => ({ equity: v.amount * (1 - v.fee), ev: 0, items: { cash: v.amount * (1 - v.fee) }, issued: v.amount }),
  'factory-cash': (v) => ({ equity: 0, ev: v.amount, items: { cash: -v.amount }, issued: 0 }),
  'project-npv': (v) => ({ equity: v.gain, ev: v.amount + v.gain, items: { cash: -v.amount }, issued: 0 }),
  'inventory-cash': (v) => ({ equity: 0, ev: v.amount, items: { cash: -v.amount }, issued: 0 }),
  'collect-receivables': (v) => ({ equity: 0, ev: -v.amount, items: { cash: v.amount }, issued: 0 }),
  'customers-prepay': (v) => ({ equity: 0, ev: -v.amount, items: { cash: v.amount }, issued: 0 }),
  'sale-leaseback': (v) => ({ equity: 0, ev: -v.amount, items: { cash: v.amount }, issued: 0 }),
  'finance-lease': (v) => ({ equity: 0, ev: v.amount, items: { financeLeases: v.amount }, issued: 0 }),
  'operating-lease': () => ({ equity: 0, ev: 0, items: {}, issued: 0 }),
  'buy-cash': (v) => ({ equity: 0, ev: v.amount, items: { cash: -v.amount }, issued: 0 }),
  'buy-debt': (v) => ({ equity: 0, ev: v.amount, items: { debt: v.amount }, issued: 0 }),
  'buy-stock': (v) => ({ equity: v.amount, ev: v.amount, items: {}, issued: v.amount }),
  'buy-indebted': (v) => ({ equity: v.amount, ev: v.amount + v.debt, items: { debt: v.debt }, issued: v.amount }),
  overpay: (v) => ({ equity: -v.extra, ev: v.worth, items: { cash: -(v.worth + v.extra) }, issued: 0 }),
  synergies: (v) => {
    const paid = v.worth * (1 + v.premium);
    return { equity: v.worth + v.savings - paid, ev: v.worth + v.savings, items: { cash: -paid }, issued: 0 };
  },
  'sell-division': (v) => ({ equity: 0, ev: -v.amount, items: { cash: v.amount }, issued: 0 }),
  'sell-division-above': (v) => ({ equity: v.extra, ev: -v.worth, items: { cash: v.worth + v.extra }, issued: 0 }),
  'sell-pay-dividend': (v) => ({ equity: -v.amount, ev: -v.amount, items: {}, issued: 0 }),
  'spin-off': (v) => ({ equity: -v.amount, ev: -v.amount, items: {}, issued: 0 }),
  'buy-stake': (v) => ({ equity: 0, ev: 0, items: { cash: -v.amount, investments: v.amount }, issued: 0 }),
  'stake-rises': (v) => ({ equity: v.amount, ev: 0, items: { investments: v.amount }, issued: 0 }),
  'buy-control': (v) => ({ equity: 0, ev: v.worth, items: { cash: -v.worth * v.share, nci: v.worth * (1 - v.share) }, issued: 0 }),
  'buy-out-owners': (v) => ({ equity: 0, ev: 0, items: { cash: -v.amount, nci: -v.amount }, issued: 0 }),
  'sell-part': (v) => ({ equity: 0, ev: 0, items: { cash: v.amount, nci: v.amount }, issued: 0 }),
  'cross-half': (v) => ({ equity: 0, ev: v.worth, items: { cash: -0.2 * v.worth, investments: -0.4 * v.worth, nci: 0.4 * v.worth }, issued: 0 }),
  'beats-earnings': (v) => ({ equity: v.equity * v.jump, ev: v.equity * v.jump, items: {}, issued: 0 }),
  'market-falls': (v) => ({ equity: -v.equity * v.fall, ev: -v.equity * v.fall, items: {}, issued: 0 }),
  'takeover-bid': (v) => ({ equity: v.equity * v.premium, ev: v.equity * v.premium, items: {}, issued: 0 }),
  'cuts-costs': (v) => ({ equity: v.saved * v.multiple, ev: v.saved * v.multiple, items: {}, issued: 0 }),
  goodwill: () => ({ equity: 0, ev: 0, items: {}, issued: 0 }),
  'depreciation-change': () => ({ equity: 0, ev: 0, items: {}, issued: 0 }),
  lawsuit: (v) => ({ equity: -v.amount * (1 - v.tax), ev: 0, items: { cash: -v.amount * (1 - v.tax) }, issued: 0 }),
  'fine-owed': (v) => ({ equity: -v.amount, ev: 0, items: { owed: v.amount }, issued: 0 }),
  'tax-refund': (v) => ({ equity: v.amount, ev: 0, items: { cash: v.amount }, issued: 0 }),
  fire: (v) => ({ equity: -v.amount, ev: -v.amount, items: {}, issued: 0 }),
  'pension-gap': (v) => ({ equity: -v.amount, ev: 0, items: { pension: v.amount }, issued: 0 }),
};

describe('R10 dilution independent checks', () => {
  it('matches TSM and convertible counting across edge cases and grids', () => {
    const rng = makeRng(101);
    const edgePrices = [0, 0.001, 10, 19.999, 20, 20.001, 40, 40.001, 100];
    const stacks: Stack[] = [
      { basicShares: 100 },
      { basicShares: 100, options: [{ count: 10, strike: 0 }], rsus: 3 },
      { basicShares: 100, options: [{ count: 10, strike: 20 }, { count: 5, strike: 40 }], rsus: 2, convertibles: [{ principal: 200, conversionPrice: 40 }] },
      { basicShares: 50, options: [{ count: 0, strike: 10 }, { count: 8, strike: 20 }], convertibles: [{ principal: 0, conversionPrice: 25 }, { principal: 150, conversionPrice: 20 }] },
    ];
    for (const s of stacks) {
      for (const p of edgePrices) {
        const got = countShares(s, p);
        const want = refCountShares(s, p);
        expect(near(got.options, want.options, 1e-12), `options at p=${p}`).toBe(true);
        expect(near(got.convertibles, want.convertibles, 1e-12), `conv at p=${p}`).toBe(true);
        expect(near(got.shares, want.shares, 1e-12), `shares at p=${p}`).toBe(true);
        expect(near(got.convertibleDebt, want.convertibleDebt, 1e-12), `debt at p=${p}`).toBe(true);

        const d = diluted(s, p);
        expect(near(d.shares, want.shares, 1e-12)).toBe(true);
        expect(near(d.equityValue, want.shares * p, 1e-12)).toBe(true);
        expect(near(d.dilution, (want.shares - s.basicShares) / s.basicShares, 1e-12)).toBe(true);
      }
    }

    // Random grid with zero strikes, duplicate strikes, multiple convertibles
    for (let i = 0; i < 300; i++) {
      const s: Stack = {
        basicShares: rng.float(5, 500),
        rsus: rng.chance(0.5) ? rng.float(0, 20) : 0,
        options: Array.from({ length: rng.int(0, 4) }, () => ({
          count: rng.float(0, 25),
          strike: rng.chance(0.15) ? 0 : rng.float(1, 80),
        })),
        convertibles: Array.from({ length: rng.int(0, 3) }, () => ({
          principal: rng.float(0, 500),
          conversionPrice: rng.float(5, 90),
        })),
      };
      const p = rng.chance(0.1) ? 0 : rng.float(0.01, 120);
      const t = treasury(s.options!, p);
      const rt = refTreasury(s.options!, p);
      expect(near(t.added, rt.added, 1e-10)).toBe(true);
      const c = converted(s.convertibles!, p);
      const rc = refConverted(s.convertibles!, p);
      expect(near(c.added, rc.added, 1e-10)).toBe(true);
      expect(near(c.debt, rc.debt, 1e-10)).toBe(true);
      const d = diluted(s, p);
      const want = refCountShares(s, p);
      expect(near(d.shares, want.shares, 1e-10)).toBe(true);
    }
  });

  it('matches solvePrice and priceFor across kinked convertible/option regimes', () => {
    const rng = makeRng(202);
    // Test exact kinks: right below, at, and above option strikes and convertible conversion prices
    const s: Stack = {
      basicShares: 100,
      rsus: 5,
      options: [{ count: 10, strike: 20 }, { count: 15, strike: 40 }],
      convertibles: [{ principal: 200, conversionPrice: 40 }, { principal: 150, conversionPrice: 60 }],
    };
    const kinkValues = [-100, 0, 200, 349.99, 350, 350.01, 2450, 4600, 4750, 7400, 15000];
    for (const v of kinkValues) {
      const got = solvePrice(s, v);
      const want = refSolvePrice(s, v);
      expect(near(got.price, want, 1e-8), `solvePrice at v=${v}`).toBe(true);
      expect(near(priceFor(s, v), want, 1e-8), `priceFor at v=${v}`).toBe(true);
    }

    // Check 400 random stacks, including large convertibles near conversion price (potential fixed-point oscillation)
    for (let i = 0; i < 400; i++) {
      const stack: Stack = {
        basicShares: rng.float(10, 300),
        rsus: rng.chance(0.5) ? rng.float(0, 15) : 0,
        options: Array.from({ length: rng.int(0, 4) }, () => ({
          count: rng.float(0, 40),
          strike: rng.float(0, 80),
        })),
        convertibles: Array.from({ length: rng.int(0, 3) }, () => ({
          principal: rng.float(10, 600),
          conversionPrice: rng.float(10, 80),
        })),
      };
      const value = rng.chance(0.1) ? -50 : rng.float(0, 30000);
      const want = refSolvePrice(stack, value);
      const got = solvePrice(stack, value);
      expect(near(got.price, want, 1e-7), `random solvePrice i=${i}`).toBe(true);
      expect(near(priceFor(stack, value), want, 1e-7), `random priceFor i=${i}`).toBe(true);
    }
  });

  it('checks atOffer with negative premiums (take-under) and zero market price', () => {
    const s: Stack = {
      basicShares: 100,
      options: [{ count: 10, strike: 25 }],
      convertibles: [{ principal: 100, conversionPrice: 30 }],
    };
    const offer = atOffer(s, 35, -0.2); // offer at $28 (below conversion price $30!)
    const before = refCountShares(s, 35);
    const at = refCountShares(s, 28);
    expect(near(offer.price, 28, 1e-10)).toBe(true);
    expect(near(offer.extraShares, at.shares - before.shares, 1e-10)).toBe(true);
    expect(near(offer.premiumPaid, at.shares * 28 - before.shares * 35, 1e-10)).toBe(true);
  });

  it('checks dilutionCurve turns and monotonicity', () => {
    const s: Stack = {
      basicShares: 100,
      options: [{ count: 10, strike: 20 }, { count: 5, strike: 20 }], // duplicate strike!
      convertibles: [{ principal: 100, conversionPrice: 40 }],
    };
    const curve = dilutionCurve(s, 10, 50, 9);
    expect(curve.points.map((p) => p.price)).toEqual([10, 15, 20, 25, 30, 35, 40, 45, 50]);
    for (const p of curve.points) {
      expect(near(p.shares, refCountShares(s, p.price).shares, 1e-10)).toBe(true);
    }
  });

  // Found in this review, and fixed since: two turns at one price for tranches with the same strike, and a turn for a tranche with nothing in it.
  it('deduplicates turns at the same strike and skips zero-count tranches', () => {
    const s: Stack = {
      basicShares: 100,
      options: [{ count: 0, strike: 15 }, { count: 10, strike: 20 }, { count: 5, strike: 20 }],
      convertibles: [{ principal: 100, conversionPrice: 40 }],
    };
    const curve = dilutionCurve(s, 10, 50, 9);
    expect(curve.turns.map((t) => t.price)).toEqual([20, 40]);
  });
});

// ================================================================================================
// 3. BRIDGE INDEPENDENT CHECKS
// ================================================================================================

describe('R10 bridge independent checks', () => {
  it('checks netClaims, bridge, bridgeBack, bridgeChart, land, claimWords, shareStep', () => {
    const rng = makeRng(303);
    const keys = Object.keys(CLAIMS) as ClaimId[];
    for (let i = 0; i < 200; i++) {
      const claims: Claims = {};
      for (const k of keys) if (rng.chance(0.5)) claims[k] = rng.float(0, 500);
      const equity = rng.float(-500, 5000);
      const nc = refNetClaims(claims);
      expect(near(netClaims(claims), nc, 1e-10)).toBe(true);
      const up = bridge({ equity, ...claims });
      expect(near(up.ev, equity + nc, 1e-10)).toBe(true);
      const down = bridgeBack(up.ev, claims);
      expect(near(down.equity, equity, 1e-10)).toBe(true);
      const chart = bridgeChart(up);
      expect(chart.kind).toBe('waterfall');
      const landed = land(up.ev, claims, { basicShares: 100 });
      expect(near(landed.equity, equity, 1e-10)).toBe(true);
    }
    expect(claimWords({ debt: 100, cash: 40 })).toContain('- $100m + $40m');
    expect(shareStep(500, 5, { basicShares: 100 }).value).toBe(5);
  });

  it('checks claimsOf, marketValue, toPrice, priceAt with convertibles near conversion', () => {
    const rng = makeRng(404);
    for (let i = 0; i < 200; i++) {
      const convPrice = rng.float(10, 60);
      const cap: Capital = {
        sharePrice: rng.pick([convPrice - 5, convPrice, convPrice + 5, 0.5, 100]),
        basicShares: rng.float(20, 200),
        options: [{ count: rng.float(0, 20), strike: rng.float(5, 50) }],
        rsus: rng.float(0, 10),
        convertibles: [{ principal: rng.float(50, 400), conversionPrice: convPrice, coupon: 0.03 }],
        debt: [{ name: 'Term Loan', amount: rng.float(0, 500), rate: 0.06 }],
        cash: rng.float(0, 300),
        preferred: rng.float(0, 100),
        nci: rng.float(0, 100),
        investments: rng.float(0, 100),
      };
      const gotClaims = claimsOf(cap);
      const wantClaims = refClaimsOf(cap);
      expect(near(netClaims(gotClaims), netClaims(wantClaims), 1e-10)).toBe(true);

      const mv = marketValue(cap);
      const wantShares = refCountShares(cap, cap.sharePrice!);
      const wantEq = wantShares.shares * cap.sharePrice!;
      const wantEv = wantEq + netClaims(wantClaims);
      expect(near(mv.diluted.equityValue, wantEq, 1e-8)).toBe(true);
      expect(near(mv.bridge.ev, wantEv, 1e-8)).toBe(true);

      const { convertibles: _, ...baseClaims } = wantClaims;
      const back = toPrice(wantEv, baseClaims, cap);
      expect(near(back.price, cap.sharePrice!, 1e-7)).toBe(true);
      expect(near(priceAt(wantEv, baseClaims, cap), cap.sharePrice!, 1e-7)).toBe(true);
    }
  });

  it('checks all 53 EV_MOVES across dials and applyMove share-price direction', () => {
    expect(EV_MOVES.map((m) => m.id).sort()).toEqual(Object.keys(REF_MOVES).sort());
    const company = { equity: 5000, debt: 1600, convertibles: 600, preferred: 100, nci: 300, cash: 1800, investments: 400 };
    const rng = makeRng(505);

    for (const m of EV_MOVES) {
      const refFn = REF_MOVES[m.id]!;
      const cases = [
        Object.fromEntries(m.inputs.map((d) => [d.id, d.value])),
        Object.fromEntries(m.inputs.map((d) => [d.id, d.min])),
        Object.fromEntries(m.inputs.map((d) => [d.id, d.max])),
        ...Array.from({ length: 10 }, () =>
          Object.fromEntries(
            m.inputs.map((d) => {
              const steps = Math.round((d.max - d.min) / d.step);
              return [d.id, d.min + rng.int(0, steps) * d.step];
            }),
          ),
        ),
      ];

      for (const v of cases) {
        const got = m.result(v);
        const want = refFn(v);
        expect(near(got.equity, want.equity, 1e-8), `${m.id} equity`).toBe(true);
        expect(near(got.ev, want.ev, 1e-8), `${m.id} ev`).toBe(true);
        expect(near(got.issued, want.issued ?? 0, 1e-8), `${m.id} issued`).toBe(true);

        // Verify bridge identity for items
        expect(near(got.equity + refNetClaims(got.items), got.ev, 1e-8), `${m.id} tie`).toBe(true);
        for (const k of new Set([...Object.keys(got.items), ...Object.keys(want.items)]) as Set<ClaimId>) {
          expect(near(got.items[k] ?? 0, want.items[k] ?? 0, 1e-8), `${m.id} item ${k}`).toBe(true);
        }

        // Verify applyMove share price
        const applied = applyMove(company, got, 100);
        const expectedPriceAfter = (applied.after.equity - got.issued) / (100 * got.split);
        expect(near(applied.price!.after, expectedPriceAfter, 1e-8), `${m.id} price.after`).toBe(true);
        const way = near(applied.price!.after, applied.price!.before, 1e-9)
          ? 'same'
          : applied.price!.after > applied.price!.before
            ? 'up'
            : 'down';
        expect(got.price.way, `${m.id} price.way`).toBe(way);
      }
      expect(moveById(m.id).id).toBe(m.id);
    }
    expect(LEFT_OUT.length).toBeGreaterThan(5);
  });
});

// ================================================================================================
// 4. MULTIPLES REFERENCE & CHECKS
// ================================================================================================

function refQuartileInc(sorted: readonly number[], p: number): number {
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo]! + (idx - lo) * (sorted[hi]! - sorted[lo]!);
}

function refStats(xs: readonly number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0);
  return {
    count: s.length,
    mean: sum / s.length,
    median: refQuartileInc(s, 0.5),
    high: s[s.length - 1]!,
    low: s[0]!,
    q1: refQuartileInc(s, 0.25),
    q3: refQuartileInc(s, 0.75),
  };
}

function refCalendarize(yearEnd: number, first: number, second: number, target = 12) {
  const m1 = ((yearEnd - target + 11) % 12) + 1;
  const m2 = 12 - m1;
  return { value: (m1 * first + m2 * second) / 12, months: [m1, m2] as const };
}

function refTwoStage(first: Growing, years: number, then: Growing, rate: number, tax = 0.25, da = 0) {
  let ebit = 1;
  let early = 0;
  for (let t = 1; t <= years; t++) {
    const fcf = ebit * (1 - tax) * (1 - first.growth / first.returns);
    early += fcf / (1 + rate) ** t;
    ebit *= 1 + first.growth;
  }
  const tvFcf = ebit * (1 - tax) * (1 - then.growth / then.returns);
  const tv = tvFcf / (rate - then.growth);
  const pvTv = tv / (1 + rate) ** years;
  const evEbit = early + pvTv;
  return { evEbit, evEbitda: evEbit * (1 - da), early: early / evEbit };
}

function refShapley(high: Profile, low: Profile, years: number, then: Growing, tax: number) {
  const drivers = ['growth', 'returns', 'rate', 'da'] as const;
  const perms: (typeof drivers[number])[][] = [];
  const build = (cur: (typeof drivers[number])[], rem: readonly (typeof drivers[number])[]) => {
    if (rem.length === 0) {
      perms.push(cur);
      return;
    }
    for (let i = 0; i < rem.length; i++) {
      build([...cur, rem[i]!], [...rem.slice(0, i), ...rem.slice(i + 1)]);
    }
  };
  build([], drivers);
  const val = (p: Profile) => refTwoStage({ growth: p.growth, returns: p.returns }, years, then, p.rate, tax, p.da).evEbitda;
  const contrib: Record<typeof drivers[number], number> = { growth: 0, returns: 0, rate: 0, da: 0 };
  for (const perm of perms) {
    let cur: Profile = { ...low };
    let curV = val(cur);
    for (const d of perm) {
      cur = { ...cur, [d]: high[d] };
      const nextV = val(cur);
      contrib[d] += (nextV - curV) / perms.length;
      curV = nextV;
    }
  }
  return contrib;
}

describe('R10 multiples independent checks', () => {
  it('checks acrossDebt, ltm, calendarize, ntm, statsOf', () => {
    const rng = makeRng(601);
    const ad = acrossDebt({ ebitda: 100, da: 20, ev: 1000, interestRate: 0.06 }, [0, 400, 990]);
    expect(ad.rows[0]!.evEbitda).toBe(10);
    expect(near(ad.rows[1]!.netIncome, (80 - 24) * 0.75)).toBe(true);
    expect(near(ad.rows[2]!.netIncome, (80 - 59.4) * 0.75)).toBe(true);

    // Loss case: no tax benefit
    const adLoss = acrossDebt({ ebitda: 100, da: 80, ev: 1000, interestRate: 0.06, tax: 0.25 }, [0, 500]);
    expect(adLoss.rows[1]!.netIncome).toBe(-10);
    expect(adLoss.rows[1]!.pe).toBeNull();

    for (let i = 0; i < 100; i++) {
      const fy = rng.float(-50, 500), ty = rng.float(-20, 300), ly = rng.float(-20, 300);
      expect(near(ltm({ fiscalYear: fy, thisYear: ty, lastYear: ly }).value, fy + ty - ly, 1e-12)).toBe(true);
      const ye = rng.int(1, 12), tgt = rng.int(1, 12), f1 = rng.float(-50, 500), f2 = rng.float(-50, 500);
      const cal = calendarize({ yearEnd: ye, first: f1, second: f2, target: tgt });
      const rcal = refCalendarize(ye, f1, f2, tgt);
      expect(cal.months).toEqual(rcal.months);
      expect(near(cal.value, rcal.value, 1e-11)).toBe(true);

      const passed = rng.int(0, 12);
      const ntmGot = ntm({ passed, thisYear: f1, nextYear: f2 });
      expect(near(ntmGot.value, ((12 - passed) * f1 + passed * f2) / 12, 1e-11)).toBe(true);
    }

    // statsOf for sizes 1..15
    for (let n = 1; n <= 15; n++) {
      const xs = Array.from({ length: n }, () => rng.float(-10, 100));
      const got = statsOf(xs);
      const want = refStats(xs);
      expect(got.count).toBe(want.count);
      expect(near(got.mean, want.mean, 1e-11)).toBe(true);
      expect(near(got.median, want.median, 1e-11)).toBe(true);
      expect(near(got.q1, want.q1, 1e-11)).toBe(true);
      expect(near(got.q3, want.q3, 1e-11)).toBe(true);
      expect(got.low).toBe(want.low);
      expect(got.high).toBe(want.high);
    }
    expect(Object.keys(PAIRS).length).toBeGreaterThan(10);
    expect(MISMATCH.ev.length).toBeGreaterThan(10);
  });

  it('checks compsTable, applyMultiple, dealPremiums, precedents, applyPremium, controlPremium', () => {
    const rng = makeRng(602);
    const evIds: RatioId[] = ['revenue', 'ebitda', 'ebit', 'unleveredCash', 'investedCapital'];
    const eqIds: RatioId[] = ['preTaxIncome', 'netIncome', 'leveredCash', 'bookEquity', 'tangibleBook', 'ffo'];

    const peers: Peer[] = [
      { name: 'A', ev: 1000, equity: 800, metrics: { revenue: 500, ebitda: 100, netIncome: 40, bookEquity: 400 } },
      { name: 'B', ev: 1100, equity: 900, metrics: { revenue: 500, ebitda: 100, netIncome: 45, bookEquity: 450 } },
      { name: 'C', ev: -10, equity: 200, metrics: { revenue: 500, ebitda: 100, netIncome: 20, bookEquity: 100 } },
      { name: 'D', ev: 900, equity: -20, metrics: { revenue: 500, ebitda: -5, netIncome: 30, bookEquity: 100 } },
      { name: 'E', ev: 5000, equity: 4000, metrics: { revenue: 500, ebitda: 100, netIncome: 40, bookEquity: 200 } },
    ];
    const ct = compsTable(peers, [...evIds.slice(0, 2), ...eqIds.slice(1, 2), 'bookEquity']);
    expect(ct.columns[1]!.values).toEqual([10, 11, null, null, 50]);
    expect(ct.columns[2]!.values).toEqual([20, 20, 10, null, 100]);

    // applyMultiple with EV and equity metrics + convertibles
    for (let i = 0; i < 60; i++) {
      const id = rng.pick([...evIds, ...eqIds]);
      const isEv = evIds.includes(id);
      const amount = rng.float(20, 200);
      const mult = rng.float(4, 25);
      const claims: Claims = { debt: rng.float(0, 400), cash: rng.float(0, 150) };
      const stack: Stack = {
        basicShares: rng.float(20, 100),
        options: [{ count: rng.float(0, 10), strike: rng.float(5, 40) }],
        convertibles: rng.chance(0.5) ? [{ principal: rng.float(20, 150), conversionPrice: rng.float(10, 50) }] : [],
      };
      const got = applyMultiple(id, amount, { low: mult * 0.8, mid: mult, high: mult * 1.2 }, { claims, stack });
      if (isEv) {
        const wantEv = mult * amount;
        const valLeft = wantEv - refNetClaims(claims);
        const wantPrice = refSolvePrice(stack, valLeft);
        const wantDebt = refConverted(stack.convertibles ?? [], wantPrice).debt;
        const wantEq = valLeft - wantDebt;
        expect(near(got.mid.ev, wantEv, 1e-8)).toBe(true);
        expect(near(got.mid.price!, wantPrice, 1e-7), `applyMultiple EV price i=${i}`).toBe(true);
        expect(near(got.mid.equity, wantEq, 1e-7), `applyMultiple EV eq i=${i}`).toBe(true);
      } else {
        // Outside the conversion jump (where equity lies in (K*basic, K*(basic+convShares)]),
        // p * countShares(stack, p).shares = equity has an exact solution.
        const equity = mult * amount;
        const atJump = (stack.convertibles ?? []).some((c) => {
          const lo = c.conversionPrice * countShares({ ...stack, convertibles: [] }, c.conversionPrice).shares;
          const hi = c.conversionPrice * (countShares({ ...stack, convertibles: [] }, c.conversionPrice).shares + c.principal / c.conversionPrice);
          return equity > lo && equity <= hi;
        });
        if (!atJump) {
          expect(near(got.mid.equity, equity, 1e-8)).toBe(true);
          expect(near(got.mid.price! * countShares(stack, got.mid.price!).shares, equity, 1e-5), `applyMultiple Eq price i=${i}`).toBe(true);
        }
      }
    }

    const dp = dealPremiums({ offer: 55, day: 44, week: 40, month: 35 });
    expect(near(dp.day, 55 / 44 - 1)).toBe(true);
    expect(near(dp.week, 55 / 40 - 1)).toBe(true);
    expect(near(dp.month, 55 / 35 - 1)).toBe(true);
    expect(near(dp.runUp, 44 / 35 - 1)).toBe(true);

    const prec = precedents(
      [
        { name: 'P1', ev: 1000, equity: 800, metrics: { ebitda: 100 }, prices: { offer: 55, day: 44, week: 40, month: 35 } },
        { name: 'P2', ev: 1200, equity: 900, metrics: { ebitda: 100 } },
      ],
      ['ebitda'],
    );
    expect(prec.premiums!.day.count).toBe(1);

    const ap = applyPremium(20, { low: 0.1, mid: 0.25, high: 0.4 }, {
      claims: { debt: 200, cash: 50 },
      stack: { basicShares: 50, options: [{ count: 10, strike: 22 }] },
    });
    // at +25% = $25: 50*25 + 10*(25-22) = 1280
    expect(near(ap.mid.equity, 1280)).toBe(true);
    expect(near(ap.mid.ev, 1430)).toBe(true);

    const cp = controlPremium({ equity: 1000, claims: { debt: 500, cash: 100 }, premium: 0.3, ebitda: 200 });
    expect(near(cp.paid, 300)).toBe(true);
    expect(near(cp.onEv, 300 / 1400)).toBe(true);
    expect(near(cp.before, 7)).toBe(true);
    expect(near(cp.after, 8.5)).toBe(true);
    expect(near(cp.savings, 300 / 7)).toBe(true);
  });

  // Found in this review, and fixed since: when equity = multiple * netIncome lies inside the convertible conversion jump
  // ($2,000m to $2,200m for 100m shares + $200m conv at $20), the price was $20.00 with 100m shares and the false equation "$2,100m / 100m = $20.00".
  // At $20.00 holders are as well off either way, so $100m of the bond now counts as 5m shares and $100m stays debt.
  it('does not emit false share math when an equity multiple lands in a convertible conversion jump', () => {
    const stack: Stack = { basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 20 }] };
    const r = applyMultiple('netIncome', 100, { low: 21, high: 21 }, { stack });
    const priceStep = r.steps.find((s) => s.label === 'Price per share')!;
    const { shares, convertibleDebt } = splitAt(stack, r.mid.price!, r.mid.equity);
    expect(near(r.mid.price! * shares, r.mid.equity, 1e-10)).toBe(true);
    expect(near(r.mid.ev, r.mid.equity + convertibleDebt, 1e-10)).toBe(true);
    expect(priceStep.math).toBe('$2,100m / 105m = $20.00');
  });

  // Found in this review, and fixed since: compsTable called balance-sheet capital metrics (bookEquity, tangibleBook, investedCapital)
  // "such a thin profit" or attributed low multiples to "an unusually good year".
  it('does not describe bookEquity or investedCapital outliers as profit margins', () => {
    const peers: Peer[] = [
      { name: 'Alder', ev: 3000, equity: 3000, metrics: { bookEquity: 100, revenue: 2000 } },
      { name: 'Birch', ev: 900, equity: 900, metrics: { bookEquity: 400, revenue: 2000 } },
      { name: 'Cedar', ev: 950, equity: 950, metrics: { bookEquity: 420, revenue: 2000 } },
      { name: 'Dogwood', ev: 1000, equity: 1000, metrics: { bookEquity: 440, revenue: 2000 } },
      { name: 'Elm', ev: 1050, equity: 1050, metrics: { bookEquity: 450, revenue: 2000 } },
    ];
    const ct = compsTable(peers, ['bookEquity']);
    expect(ct.columns[0]!.notes[0]!.say).not.toContain('smaller profit');
  });

  // Found in this review, and fixed since: applyPremium formatted negative premiums as "(1 + -20%)" instead of "(1 - 20%)".
  it('formats negative premiums in applyPremium without "+ -"', () => {
    const r = applyPremium(30, { low: -0.3, mid: -0.2, high: -0.1 }, { stack: { basicShares: 100 } });
    expect(r.steps[0]!.math).toBe('$30.00 * (1 - 20%) = $24.00');
  });

  it('checks driveMultiple, drivePe, twoStage, growthChart, compareMultiples', () => {
    const rng = makeRng(603);
    for (let i = 0; i < 80; i++) {
      const g = rng.float(-0.04, 0.04);
      const r = rng.float(Math.max(g + 0.01, 0.04), 0.35);
      const rate = rng.float(Math.max(g + 0.02, 0.05), 0.2);
      const tax = rng.float(0, 0.4);
      const da = rng.float(0, 0.6);
      const dm = driveMultiple({ growth: g, returns: r, rate, tax, da });
      const wantEbit = ((1 - tax) * (1 - g / r)) / (rate - g);
      expect(near(dm.reinvested, g / r, 1e-11)).toBe(true);
      expect(near(dm.evEbit, wantEbit, 1e-10)).toBe(true);
      expect(near(dm.evEbitda, wantEbit * (1 - da), 1e-10)).toBe(true);

      const dp = drivePe({ growth: g, roe: r, costOfEquity: rate });
      expect(near(dp.payout, 1 - g / r, 1e-11)).toBe(true);
      expect(near(dp.pe, (1 - g / r) / (rate - g), 1e-10)).toBe(true);

      const first: Growing = { growth: rng.float(-0.05, 0.25), returns: rng.float(0.1, 0.4) };
      const years = rng.int(1, 30);
      const rts = refTwoStage(first, years, { growth: g, returns: r }, rate, tax, da);
      if (rts.evEbit <= 0) {
        expect(() => twoStage({ first, years, then: { growth: g, returns: r }, rate, tax, da })).toThrow();
      } else {
        const ts = twoStage({ first, years, then: { growth: g, returns: r }, rate, tax, da });
        expect(near(ts.evEbit, rts.evEbit, 1e-8), `twoStage evEbit i=${i}`).toBe(true);
        expect(near(ts.evEbitda, rts.evEbitda, 1e-8), `twoStage evEbitda i=${i}`).toBe(true);
        expect(near(ts.early, rts.early, 1e-8), `twoStage early i=${i}`).toBe(true);
      }
    }

    const then = { growth: 0.03, returns: 0.12 };
    const pHigh: Profile = { name: 'High', growth: 0.12, returns: 0.25, rate: 0.08, da: 0.15 };
    const pLow: Profile = { name: 'Low', growth: 0.03, returns: 0.1, rate: 0.11, da: 0.3 };
    const cmp = compareMultiples(pHigh, pLow, { years: 10, then, tax: 0.25 });
    const shap = refShapley(pHigh, pLow, 10, then, 0.25);
    for (const r of cmp.reasons) {
      expect(near(r.change, shap[r.driver], 1e-7), `Shapley ${r.driver}`).toBe(true);
    }
    const gc = growthChart({ growths: [0, 0.05, 0.1], returns: [0.1, 0.2], years: 5, then, rate: 0.1 });
    expect(gc.kind).toBe('line');
  });
});

// ================================================================================================
// 5. STRUCTURE REFERENCE & CHECKS
// ================================================================================================

function refEarned(t: EarnoutInput['terms'], result: number): number {
  if (t.kind === 'all') return result + 1e-9 >= t.over ? t.pay : 0;
  if (result <= t.over) return 0;
  const raw = (result - t.over) * t.share;
  return t.most !== undefined ? Math.min(t.most, raw) : raw;
}

function refAssetOrStock(i: AssetOrStockInput) {
  const c = i.corporateRate ?? 0.25;
  const g = i.gainsRate ?? 0.2;
  const o = i.ordinaryRate ?? 0.37;
  const b = i.buyerRate ?? 0.25;
  const rec = i.recapture ?? 0;

  // Tax per dollar of step-up over 15 years
  let perDollar = 0;
  for (let y = 1; y <= 15; y++) perDollar += (b / 15) / (1 + i.discountRate) ** y;
  const stepUp = i.price - i.assetBasis;
  const worth = stepUp * perDollar;
  const buyerMost = (i.price - i.assetBasis * perDollar) / (1 - perDollar);

  const stockNetAt = (p: number) => {
    if (i.seller === 'subsidiary') {
      return p - c * Math.max(0, p - i.stockBasis);
    }
    return p - g * Math.max(0, p - i.stockBasis);
  };

  const assetNetAt = (p: number) => {
    if (i.seller === 'cCorp') {
      const corpTax = c * Math.max(0, p - i.assetBasis);
      const dist = p - corpTax;
      const ownerTax = g * Math.max(0, dist - i.stockBasis);
      return dist - ownerTax;
    }
    if (i.seller === 'sCorp') {
      const gain = Math.max(0, p - i.assetBasis);
      const recPart = Math.min(rec, gain);
      // Inside gain increases stock basis by (p - assetBasis); on liquidation, capital gain is
      // (p - assetBasis - recPart) + (assetBasis - stockBasis) = p - stockBasis - recPart.
      const capPart = Math.max(0, p - i.stockBasis - recPart);
      return p - o * recPart - g * capPart;
    }
    // subsidiary
    return p - c * Math.max(0, p - i.assetBasis);
  };

  const targetNet = stockNetAt(i.price);
  // Solve monotonic assetNetAt(p) = targetNet by bisection
  let lo = 0;
  let hi = Math.max(100, i.price * 3 + 100);
  while (assetNetAt(hi) < targetNet) hi *= 2;
  for (let k = 0; k < 120; k++) {
    const mid = (lo + hi) / 2;
    if (assetNetAt(mid) < targetNet) lo = mid;
    else hi = mid;
  }
  const sellerLeast = (lo + hi) / 2;
  return {
    stockNet: stockNetAt(i.price),
    assetNet: assetNetAt(i.price),
    perDollar,
    worth,
    buyerMost,
    sellerLeast,
  };
}

describe('R10 structure independent checks', () => {
  it('checks valueEarnout, earned, and closeGap across edge cases', () => {
    const rng = makeRng(701);
    for (let i = 0; i < 60; i++) {
      const upfront = rng.float(0, 100);
      const rate = rng.float(0, 0.2);
      const p1 = rng.float(0.1, 0.9);
      const s1 = [rng.float(10, 50), rng.float(10, 50)];
      const s2 = [rng.float(10, 50), rng.float(10, 50)];
      const terms = rng.chance(0.5)
        ? ({ kind: 'all', over: 25, pay: 10 } as const)
        : ({ kind: 'share', over: 20, share: 0.4, most: 8 } as const);
      const got = valueEarnout({
        upfront,
        rate,
        terms,
        scenarios: [
          { name: 'A', chance: p1, results: s1 },
          { name: 'B', chance: 1 - p1, results: s2 },
        ],
      });
      const pv = (res: number[]) => res.reduce((a, r, idx) => a + refEarned(terms, r) / (1 + rate) ** (idx + 1), 0);
      const wantWorth = p1 * pv(s1) + (1 - p1) * pv(s2);
      expect(near(got.worth, wantWorth, 1e-9)).toBe(true);
      expect(near(got.price, upfront + wantWorth, 1e-9)).toBe(true);
      const avgRes = [p1 * s1[0]! + (1 - p1) * s2[0]!, p1 * s1[1]! + (1 - p1) * s2[1]!];
      expect(near(got.atAverage, pv(avgRes), 1e-9)).toBe(true);
    }

    // closeGap
    const cg = closeGap({ price: 90, chance: 0.4 }, { price: 100, chance: 0.8 }, { years: 2, rate: 0.1 });
    expect(cg).not.toBeNull();
    expect(near(cg!.upfront, 80, 1e-9)).toBe(true);
    expect(near(cg!.pay, 25 * 1.21, 1e-9)).toBe(true);
  });

  it('checks exchangeAt across all 4 collar/ratio modes, including signed outside collar', () => {
    const rng = makeRng(702);
    for (let i = 0; i < 100; i++) {
      const signed = rng.float(10, 100);
      const low = signed * rng.float(0.6, 0.95);
      const high = signed * rng.float(1.05, 1.5);
      const ratio = rng.float(0.1, 2);
      const value = ratio * signed;
      const targetShares = rng.float(5, 100);
      const buyerShares = rng.float(20, 300);
      const price = rng.float(2, 200);
      const walkBelow = signed * 0.7;

      const modes: ExchangeTerms[] = [
        { kind: 'fixed', ratio },
        { kind: 'floating', value },
        { kind: 'valueCollar', value, low, high },
        { kind: 'ratioCollar', ratio, low, high },
      ];
      for (const terms of modes) {
        const input: ExchangeInput = { terms, targetShares, buyerShares, signed, walkBelow };
        const got = exchangeAt(input, price);
        let wantPerShare = 0;
        if (terms.kind === 'fixed') wantPerShare = terms.ratio * price;
        else if (terms.kind === 'floating') wantPerShare = terms.value;
        else if (terms.kind === 'valueCollar') {
          if (price < terms.low) wantPerShare = (terms.value / terms.low) * price;
          else if (price > terms.high) wantPerShare = (terms.value / terms.high) * price;
          else wantPerShare = terms.value;
        } else {
          if (price < terms.low) wantPerShare = terms.ratio * terms.low;
          else if (price > terms.high) wantPerShare = terms.ratio * terms.high;
          else wantPerShare = terms.ratio * price;
        }
        const wantRatio = wantPerShare / price;
        const wantNew = targetShares * wantRatio;
        expect(near(got.perShare, wantPerShare, 1e-10)).toBe(true);
        expect(near(got.ratio, wantRatio, 1e-10)).toBe(true);
        expect(near(got.newShares, wantNew, 1e-10)).toBe(true);
        expect(near(got.targetOwns, wantNew / (wantNew + buyerShares), 1e-10)).toBe(true);
        expect(got.walk).toBe(price < walkBelow);
      }
    }
    expect(exchangePath({ terms: { kind: 'fixed', ratio: 0.5 }, targetShares: 10, buyerShares: 20, signed: 40 }).length).toBeGreaterThan(5);
    expect(exchangeChart({ terms: { kind: 'fixed', ratio: 0.5 }, targetShares: 10, buyerShares: 20, signed: 40 }).kind).toBe('line');
    expect(exchangeSay(exchangeAt({ terms: { kind: 'fixed', ratio: 0.5 }, targetShares: 10, buyerShares: 20, signed: 40 }, 40))).toContain('$20.00');
    expect(Object.keys(EXCHANGE_KINDS)).toHaveLength(4);
  });

  it('checks assetOrStock across C-corp, S-corp (including mismatched stockBasis!), and subsidiary', () => {
    const rng = makeRng(703);
    expect(Object.keys(SELLERS)).toHaveLength(3);
    // Test normal cases and loss/edge cases
    for (let i = 0; i < 150; i++) {
      const seller = rng.pick<SellerKind>(['cCorp', 'sCorp', 'subsidiary']);
      const price = rng.float(20, 300);
      const assetBasis = rng.float(0, 200);
      // Note: for sCorp, test BOTH stockBasis === assetBasis and stockBasis !== assetBasis!
      const stockBasis = seller === 'sCorp' && rng.chance(0.5) ? assetBasis : rng.float(0, 200);
      const input: AssetOrStockInput = {
        seller,
        price,
        assetBasis,
        stockBasis,
        recapture: rng.float(0, 60),
        corporateRate: rng.float(0.1, 0.35),
        gainsRate: rng.float(0.1, 0.3),
        ordinaryRate: rng.float(0.25, 0.45),
        buyerRate: rng.float(0, 0.35),
        discountRate: rng.float(0, 0.2),
      };
      const got = assetOrStock(input);
      const want = refAssetOrStock(input);
      expect(near(got.stock.net, want.stockNet, 1e-8), `${seller} stockNet i=${i}`).toBe(true);
      expect(near(got.asset.net, want.assetNet, 1e-8), `${seller} assetNet i=${i}`).toBe(true);
      expect(near(got.perDollar, want.perDollar, 1e-10), `perDollar i=${i}`).toBe(true);
      expect(near(got.worth, want.worth, 1e-8), `worth i=${i}`).toBe(true);
      expect(near(got.buyerMost, want.buyerMost, 1e-7), `buyerMost i=${i}`).toBe(true);
      expect(near(got.sellerLeast, want.sellerLeast, 1e-6), `${seller} sellerLeast i=${i} (stockBasis=${stockBasis}, assetBasis=${assetBasis}, price=${price})`).toBe(true);
    }
  });

  it('checks closingPrice, breakUp, compareBids', () => {
    const rng = makeRng(704);
    for (let i = 0; i < 60; i++) {
      const headline = rng.float(50, 500);
      const cash = rng.float(0, 50);
      const debt = rng.float(0, 100);
      const peg = rng.float(10, 40);
      const wc = rng.float(0, 60);
      const band = rng.float(0, 10);
      const beyondOnly = rng.chance(0.5);
      const diff = wc - peg;
      let adj = 0;
      if (Math.abs(diff) > band + 1e-9) {
        adj = beyondOnly ? Math.sign(diff) * (Math.abs(diff) - band) : diff;
      }
      const got = closingPrice({ headline, cash, debt, peg, workingCapital: wc, band, beyondOnly });
      expect(near(got.adjustment, adj, 1e-9)).toBe(true);
      expect(near(got.paid, headline + cash - debt + adj, 1e-9)).toBe(true);
    }
    expect(pegChart([10, 20, 30]).kind).toBe('line');

    const bu = breakUp({ perShare: 40, shares: 10, netDebt: 100, fee: 15, rivalWorth: 460 });
    expect(bu.equity).toBe(400);
    expect(bu.ev).toBe(500);
    expect(near(bu.ofEquity, 15 / 400)).toBe(true);
    expect(near(bu.ofEv!, 15 / 500)).toBe(true);
    expect(near(bu.rivalMost!, 44.5)).toBe(true);
    expect(bu.beaten).toBe(true);

    const bids: Bid[] = [
      { name: 'Safe', perShare: 50, chance: 0.9, years: 1, fallback: 40 },
      { name: 'Risky', perShare: 55, chance: 0.6, years: 1, fallback: 40, reverseFee: 20 },
    ];
    const cb = compareBids(bids, 10, 0.1);
    const safeW = (0.9 * 50 + 0.1 * 40) / 1.1;
    const riskyW = (0.6 * 55 + 0.4 * 42) / 1.1;
    expect(cb.bids[0]!.bid.name).toBe('Risky');
    expect(near(cb.bids[0]!.worth, riskyW, 1e-9)).toBe(true);
    expect(near(cb.bids[1]!.worth, safeW, 1e-9)).toBe(true);
  });
});

// ================================================================================================
// 6. SECTORS REFERENCE & CHECKS
// ================================================================================================

describe('R10 sectors independent checks', () => {
  it('checks bankYear, priceToBook, bookChart, bankDividends, insurerYear', () => {
    const by = bankYear({
      interestIncome: 600,
      interestExpense: 200,
      earningAssets: 10000,
      fees: 150,
      costs: 300,
      provision: 50,
      tax: 0.25,
      tangibleEquity: 1000,
    });
    expect(by.netInterestIncome).toBe(400);
    expect(near(by.margin, 0.04)).toBe(true);
    expect(near(by.efficiency, 300 / 550)).toBe(true);
    expect(near(by.netIncome, 200 * 0.75)).toBe(true);
    expect(near(by.returnOnTangible, 0.15)).toBe(true);

    const pb = priceToBook({ returnOnBook: 0.16, growth: 0.04, costOfEquity: 0.1 });
    expect(near(pb.multiple, 0.12 / 0.06)).toBe(true);
    expect(near(pb.pe, 2 / 0.16)).toBe(true);
    expect(bookChart({ growth: 0.04, costOfEquity: 0.1 }, [0.05, 0.1, 0.15]).kind).toBe('line');

    const bd = bankDividends({
      capital: 1000,
      years: [
        { netIncome: 150, assets: 10500 },
        { netIncome: 160, assets: 11000 },
      ],
      target: 0.1,
      costOfEquity: 0.1,
      growth: 0.02,
    });
    // Y1: 1000 + 150 - 1050 = 100; Y2: 1050 + 160 - 1100 = 110; TV at Y2: (160*1.02 - 0.02*1100)/0.08 = 141.2/0.08 = 1765
    expect(near(bd.rows[0]!.dividend, 100)).toBe(true);
    expect(near(bd.rows[1]!.dividend, 110)).toBe(true);
    expect(near(bd.terminal, 1765)).toBe(true);
    expect(near(bd.value, 100 / 1.1 + (110 + 1765) / 1.21)).toBe(true);

    const ins = insurerYear({ premiums: 1000, losses: 620, expenses: 280, investmentIncome: 50, equity: 800 });
    expect(near(ins.lossRatio, 0.62)).toBe(true);
    expect(near(ins.expenseRatio, 0.28)).toBe(true);
    expect(near(ins.combined, 0.9)).toBe(true);
    expect(near(ins.underwriting, 100)).toBe(true);
    expect(near(ins.netIncome, 150 * 0.75)).toBe(true);
    expect(near(ins.roe, (150 * 0.75) / 800)).toBe(true);
  });

  it('checks property, software, lease-adjusted, utilities, biotech, sum-of-parts, liquidation', () => {
    const ffo = fundsFromOperations({
      netIncome: 80,
      depreciation: 50,
      gains: 10,
      impairments: 5,
      upkeep: 12,
      unpaidRent: 3,
      shares: 40,
      price: 30,
    });
    expect(ffo.ffo).toBe(125); // 80 + 50 - 10 + 5
    expect(ffo.affo).toBe(110); // 125 - 12 - 3
    expect(near(ffo.perShare, 125 / 40)).toBe(true);
    expect(near(ffo.adjustedPerShare, 110 / 40)).toBe(true);
    expect(near(ffo.multiple!, 30 / (125 / 40))).toBe(true);

    const crm = capRateMove({ noi: 50, from: 0.05, to: 0.0625 });
    expect(near(crm.before, 1000)).toBe(true);
    expect(near(crm.after, 800)).toBe(true);
    expect(near(crm.change, -0.2)).toBe(true);

    const nav = propertyNav({
      properties: [{ name: 'A', noi: 60, capRate: 0.06 }, { name: 'B', noi: 40, capRate: 0.05 }],
      claims: { debt: 700, cash: 100 },
      stack: { basicShares: 50, options: [{ count: 10, strike: 14 }] },
      price: 20,
    });
    // Assets = 1000 + 800 = 1800. NAV = 1800 - 600 = 1200.
    // Options ITM: 50P + 10(P - 14) = 1200 -> 60P = 1340 -> P = 22.333333...
    expect(near(nav.assets, 1800)).toBe(true);
    expect(near(nav.nav, 1200)).toBe(true);
    expect(near(nav.perShare!, 1340 / 60)).toBe(true);
    // Implied cap rate at price = 20: diluted shares = 50 + 10*(20-14)/20 = 53, eq = 1060, ev = 1660, implied = 100/1660
    expect(near(nav.implied!, 100 / 1660)).toBe(true);

    expect(ruleOf40({ growth: 0.25, margin: 0.15 }).passes).toBe(true);
    expect(ruleOf40({ growth: 0.25, margin: 0.14 }).passes).toBe(false);

    const ret = retention({ opening: 100, expansion: 30, contraction: 5, churn: 10 });
    expect(ret.closing).toBe(115);
    expect(near(ret.net, 1.15)).toBe(true);
    expect(near(ret.gross, 0.85)).toBe(true);

    const ga = growthAdjusted([{ name: 'X', evRevenue: 10, growth: 0.25 }, { name: 'Y', evRevenue: 8, growth: 0.1 }]);
    expect(ga.cheapest).toBe(0);
    expect(near(ga.rows[0]!.perPoint, 0.4)).toBe(true);

    expect(RENT_TIMES).toBe(8);
    const la = leaseAdjusted({ ev: 800, ebitda: 100, rent: 25 });
    expect(la.leases).toBe(200);
    expect(la.ebitdar).toBe(125);
    expect(la.adjustedEv).toBe(1000);
    expect(near(la.multiple, 8)).toBe(true);

    const or = ownOrRent({ ebitdar: 150, ev: 1500, rent: 30 });
    expect(or.owns.plain).toBe(10);
    expect(near(or.rents.ev, 1500 - 240)).toBe(true);
    expect(near(or.rents.adjusted, 10)).toBe(true);

    const ut = utilityYear({
      rateBase: 4000,
      equityShare: 0.5,
      allowedReturn: 0.1,
      debtCost: 0.05,
      operating: 500,
      depreciation: 150,
      capex: 350,
      tax: 0.25,
    });
    // equity = 2000 -> NI = 200, EBT = 200/0.75 = 266.6667, interest = 2000*0.05 = 100 -> rev = 500 + 150 + 100 + 266.6667
    expect(near(ut.netIncome, 200)).toBe(true);
    expect(near(ut.revenue, 750 + 200 / 0.75)).toBe(true);
    expect(ut.nextRateBase).toBe(4200);
    expect(near(ut.growth, 0.05)).toBe(true);

    const drug: Drug = {
      name: 'D1',
      stages: [
        { name: 'P1', years: 2, cost: 20, chance: 0.5 },
        { name: 'P2', years: 1, cost: 30, chance: 0.4 },
      ],
      profits: [200, 300],
    };
    const dv = drugValue(drug, 0.1);
    const wantDrug =
      -10 / 1.1 -
      10 / 1.1 ** 2 -
      (0.5 * 30) / 1.1 ** 3 +
      (0.2 * 200) / 1.1 ** 4 +
      (0.2 * 300) / 1.1 ** 5;
    expect(near(dv.chance, 0.2)).toBe(true);
    expect(near(dv.value, wantDrug, 1e-9)).toBe(true);

    const pipe = pipeline({ drugs: [drug], rate: 0.1, overhead: 10, claims: { cash: 50 }, stack: { basicShares: 10 } });
    expect(near(pipe.ev, wantDrug - 10, 1e-9)).toBe(true);
    expect(near(pipe.equity, wantDrug + 40, 1e-9)).toBe(true);

    const sop = sumOfParts({
      parts: [{ name: 'A', ebitda: 100, multiple: 10 }, { name: 'B', ebitda: 50, multiple: 8, owned: 0.6 }],
      overhead: { cost: 10 },
      claims: { debt: 200, cash: 50 },
      stack: { basicShares: 50 },
    });
    // Parts = 1000 + 240 = 1240 on owned EBITDA 100 + 30 = 130 -> blended = 1240 / 130
    const blended = 1240 / 130;
    expect(near(sop.blended!, blended, 1e-9)).toBe(true);
    expect(near(sop.ev, 1240 - 10 * blended, 1e-9)).toBe(true);

    const liq = liquidation({
      assets: [{ name: 'Cash', book: 50, recovery: 1 }, { name: 'PPE', book: 200, recovery: 0.5 }],
      costs: 0.1,
      creditors: [
        { name: 'Senior', amount: 100, rank: 1 },
        { name: 'Mezz A', amount: 40, rank: 2 },
        { name: 'Mezz B', amount: 30, rank: 2 },
        { name: 'Zero', amount: 0, rank: 2 },
      ],
    });
    // Sales = 150, proceeds = 135. Senior gets 100. 35 left for rank 2 (total 70) -> 50% recovery.
    expect(near(liq.proceeds, 135)).toBe(true);
    expect(near(liq.paid[0]!.paid, 100)).toBe(true);
    expect(near(liq.paid[1]!.paid, 20)).toBe(true);
    expect(near(liq.paid[2]!.paid, 15)).toBe(true);
    expect(liq.left).toBe(0);
  });

  it('checks all sector functions over a 50-case random grid', () => {
    const rng = makeRng(808);
    for (let i = 0; i < 50; i++) {
      // Bank + Price-to-book + Bank dividends
      const ii = rng.float(300, 900), ie = rng.float(50, 250), ea = rng.float(5000, 15000);
      const fees = rng.float(20, 200), costs = rng.float(50, 300), prov = rng.float(0, 200);
      const te = rng.float(500, 2000), tax = rng.float(0, 0.35);
      const by = bankYear({ interestIncome: ii, interestExpense: ie, earningAssets: ea, fees, costs, provision: prov, tax, tangibleEquity: te });
      const nii = ii - ie, preTax = nii + fees - costs - prov;
      const ni = preTax > 0 ? preTax * (1 - tax) : preTax;
      expect(near(by.netIncome, ni, 1e-9)).toBe(true);
      expect(near(by.efficiency, costs / (nii + fees), 1e-9)).toBe(true);

      const ke = rng.float(0.07, 0.16), g = rng.float(-0.02, 0.04), rob = rng.float(Math.max(g, 0) + 0.02, 0.3);
      const pb = priceToBook({ returnOnBook: rob, growth: g, costOfEquity: ke });
      expect(near(pb.multiple, (rob - g) / (ke - g), 1e-10)).toBe(true);
      expect(near(pb.pe, pb.multiple / rob, 1e-10)).toBe(true);

      const target = rng.float(0.08, 0.14), cap = rng.float(800, 1500);
      const yrs = Array.from({ length: rng.int(1, 5) }, () => ({ netIncome: rng.float(150, 300), assets: rng.float(8000, 12000) }));
      const bd = bankDividends({ capital: cap, years: yrs, target, costOfEquity: ke, growth: g });
      let held = cap, pvDivs = 0;
      for (let t = 0; t < yrs.length; t++) {
        const needCap = target * yrs[t]!.assets;
        const div = held + yrs[t]!.netIncome - needCap;
        held = needCap;
        pvDivs += div / (1 + ke) ** (t + 1);
      }
      const term = (yrs.at(-1)!.netIncome * (1 + g) - g * held) / (ke - g);
      expect(near(bd.value, pvDivs + term / (1 + ke) ** yrs.length, 1e-8)).toBe(true);

      // Insurer
      const prem = rng.float(500, 2000), loss = rng.float(200, 1500), exp = rng.float(100, 600), inv = rng.float(10, 200);
      const ins = insurerYear({ premiums: prem, losses: loss, expenses: exp, investmentIncome: inv, tax, equity: te });
      const uw = prem - loss - exp;
      const insNi = uw + inv > 0 ? (uw + inv) * (1 - tax) : uw + inv;
      expect(near(ins.netIncome, insNi, 1e-9)).toBe(true);
      expect(near(ins.combined, (loss + exp) / prem, 1e-9)).toBe(true);

      // Utility
      const rb = rng.float(1000, 8000), eqSh = rng.float(0.4, 0.7), ar = rng.float(0.08, 0.12), dc = rng.float(0.03, 0.07);
      const op = rng.float(200, 600), dep = rng.float(100, 300), capex = rng.float(100, 500);
      const ut = utilityYear({ rateBase: rb, equityShare: eqSh, allowedReturn: ar, debtCost: dc, operating: op, depreciation: dep, capex, tax });
      const utNi = rb * eqSh * ar;
      expect(near(ut.netIncome, utNi, 1e-9)).toBe(true);
      expect(near(ut.revenue, op + dep + rb * (1 - eqSh) * dc + utNi / (1 - tax), 1e-8)).toBe(true);
    }
  });
});
