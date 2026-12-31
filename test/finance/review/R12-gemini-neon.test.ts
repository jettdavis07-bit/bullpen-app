/**
 * Independent R12 engine review: LBO (`lbo.ts` & `lbo/*`), Merger (`merger.ts`),
 * Purchase Accounting (`ppa.ts`), and Takeover (`takeover.ts`).
 *
 * Every oracle below is written from first-principles finance rules and the
 * public type contracts, using plain loops and no engine helpers.
 * The bugs it found were `it.fails` until the engines were put right. `docs/reviews/R12-gemini-neon.md` has them in full.
 */
import { describe, expect, it } from 'vitest';
import {
  DEBT_KINDS,
  KNOBS,
  lenders,
  loan,
  paperLbo,
  runLbo,
  sensitivity,
  solveEntry,
  solveFor,
  solveLeverage,
  valueBridge,
  warnings,
  type ByYear,
  type LboInput,
  type Tranche,
} from '~/finance/lbo';
import {
  accretionTable,
  bestMix,
  contribution,
  highestPremium,
  mergerNotes,
  mergerSteps,
  QUICK_RULES,
  RULE_BREAKERS,
  runMerger,
  synergiesToBreakEven,
  valueSplit,
  verdict,
  yields,
  type MergerInput,
} from '~/finance/merger';
import {
  goodwillChart,
  openingBalance,
  purchaseSteps,
  runPurchase,
  TAX_LIFE,
  unwindChart,
  yearsAfter,
  type OpeningInput,
  type PurchaseInput,
} from '~/finance/ppa';
import { totalBs } from '~/finance/statements';
import { pill, readSpread } from '~/finance/takeover';

// ---------------------------------------------------------------------------
// Shared plain helpers (no imports from engines under test)
// ---------------------------------------------------------------------------

function byYear(x: ByYear | undefined, year: number, fallback = 0): number {
  if (x === undefined) return fallback;
  if (typeof x === 'number') return x;
  if (x.length === 0) return fallback;
  return x[Math.min(year, x.length) - 1];
}

function oracleIrr(cashFlows: number[]): number | null {
  let hasPos = false;
  let hasNeg = false;
  for (const cf of cashFlows) {
    if (cf > 1e-12) hasPos = true;
    if (cf < -1e-12) hasNeg = true;
  }
  if (!hasPos || !hasNeg) return null;
  const npv = (r: number) => {
    let s = 0;
    for (let t = 0; t < cashFlows.length; t++) s += cashFlows[t] / Math.pow(1 + r, t);
    return s;
  };
  let lo = -0.9999;
  let hi = 10.0;
  let fLo = npv(lo);
  while (npv(hi) * fLo > 0 && hi < 1e5) hi *= 2;
  if (npv(hi) * fLo > 0) return null;
  for (let i = 0; i < 120; i++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 1e-12) return mid;
    if (fLo * fMid <= 0) hi = mid;
    else {
      lo = mid;
      fLo = fMid;
    }
  }
  return (lo + hi) / 2;
}

// ===========================================================================
// 1. TAKEOVER (takeover.ts)
// ===========================================================================

describe('R12 oracle: takeover.ts', () => {
  it('readSpread matches first-principles merger arb math across a grid', () => {
    const cases = [
      { offer: 100, now: 95, back: 80, years: 0.5 },
      { offer: 50, now: 45, back: 40, years: 1 },
      { offer: 50, now: 40, back: 40, years: 0.25 }, // trading at undisturbed
      { offer: 50, now: 50, back: 40, years: 0.25 }, // trading at offer
      { offer: 120, now: 102, back: 90, years: 2 },
      { offer: 25, now: 22.5, back: 15 }, // default years = 1
      { offer: 10, now: 9.99, back: 5, years: 0.1 },
      { offer: 200, now: 150.5, back: 150, years: 1.5 },
    ];
    for (const c of cases) {
      const r = readSpread(c);
      const yrs = c.years ?? 1;
      const gain = c.offer - c.now;
      const loss = c.now - c.back;
      const chance = (c.now - c.back) / (c.offer - c.back);
      const earned = gain / c.now;
      const yearly = earned / yrs;
      expect(r.gain).toBeCloseTo(gain, 10);
      expect(r.loss).toBeCloseTo(loss, 10);
      expect(r.chance).toBeCloseTo(chance, 10);
      expect(r.earned).toBeCloseTo(earned, 10);
      expect(r.yearly).toBeCloseTo(yearly, 10);
    }
    expect(() => readSpread({ offer: 50, now: 52, back: 40, years: 0.5 })).toThrow();
    expect(() => readSpread({ offer: 50, now: 38, back: 40, years: 0.5 })).toThrow();
    expect(() => readSpread({ offer: 50, now: 45, back: 40, years: 0 })).toThrow();
  });

  it('pill matches first-principles flip-in poison pill math', () => {
    const cases = [
      { shares: 100, price: 50, stake: 0.2, line: 0.2 },
      { shares: 100, price: 50, stake: 0.15, line: 0.2 },
      { shares: 100, price: 50, stake: 0.3, line: 0.15 },
      { shares: 200, price: 25, stake: 0.5, line: 0.2 },
      { shares: 50, price: 10, stake: 0.1, line: 0.1 },
      { shares: 100, price: 40, stake: 0.0, line: 0.15 },
      { shares: 100, price: 40, stake: 0.99, line: 0.15 },
    ];
    for (const c of cases) {
      const r = pill(c);
      if (c.stake < c.line) {
        expect(r.set).toBe(false);
        expect(r.bought).toBeCloseTo(0, 10);
        expect(r.shares).toBeCloseTo(c.shares, 10);
        expect(r.each).toBeCloseTo(c.price, 10);
        expect(r.stake).toBeCloseTo(c.stake, 10);
        expect(r.lost).toBeCloseTo(0, 10);
      } else {
        const acquirerShares = c.shares * c.stake;
        const newShares = c.shares * (1 - c.stake);
        const totalSharesAfter = c.shares + newShares;
        const priceAfter = (c.shares * c.price + newShares * (c.price * 0.5)) / totalSharesAfter;
        const stakeAfter = acquirerShares / totalSharesAfter;
        const lost = acquirerShares * (c.price - priceAfter);
        expect(r.set).toBe(true);
        expect(r.bought).toBeCloseTo(newShares, 10);
        expect(r.shares).toBeCloseTo(totalSharesAfter, 10);
        expect(r.each).toBeCloseTo(priceAfter, 10);
        expect(r.stake).toBeCloseTo(stakeAfter, 10);
        expect(r.lost).toBeCloseTo(lost, 10);
      }
    }
  });
});

// ===========================================================================
// 2. PURCHASE ACCOUNTING (ppa.ts)
// ===========================================================================

function oraclePurchase(input: PurchaseInput) {
  const kind = input.kind ?? 'stock';
  const taxRate = input.taxRate ?? 0.25;
  const earnout = input.earnout ?? 0;
  const paid = input.price + earnout;
  const oldGoodwill = input.oldGoodwill ?? 0;
  const oldDeferredTax = input.oldDeferredTax ?? 0;
  const w = input.writeUps ?? {};
  const inv = w.inventory ?? 0;
  const ppe = w.ppe ?? 0;
  const intang = w.intangibles ?? 0;
  const ppeYears = w.ppeYears ?? 10;
  const intangYears = w.years ?? 10;
  const ppeTaxYears = input.ppeTaxYears ?? ppeYears;

  const writeUps = inv + ppe + intang;
  const oldTaxGone = kind === 'stock' ? 0 : oldDeferredTax;
  const preTaxNetAssets = input.bookEquity - oldGoodwill + oldTaxGone + writeUps;

  let gap = 0;
  let deferredTax = 0;
  let netAssets = 0;
  let goodwill = 0;
  let bargain = 0;
  let deductible = { inventory: 0, ppe: 0, intangibles: 0, goodwill: 0 };

  if (kind === 'stock') {
    gap = writeUps;
    deferredTax = gap * taxRate;
    netAssets = preTaxNetAssets - deferredTax;
    if (paid >= netAssets) goodwill = paid - netAssets;
    else bargain = netAssets - paid;
  } else {
    gap = Math.max(0, preTaxNetAssets - paid);
    deferredTax = gap * taxRate;
    netAssets = preTaxNetAssets - deferredTax;
    const over = paid - netAssets;
    goodwill = Math.max(0, over);
    bargain = Math.max(0, -over);
    // Only what has been paid can be handed out, so an earnout is missing here until it is paid
    const missing = Math.max(0, preTaxNetAssets - input.price);
    const cutIntang = Math.min(missing, Math.max(0, intang));
    deductible = {
      inventory: inv,
      ppe: ppe - (missing - cutIntang),
      intangibles: intang - cutIntang,
      goodwill: Math.max(0, goodwill - earnout),
    };
  }

  // Added after the review: an old deferred tax liability means deductions that the old tax return had used up. A new tax return gets them again
  const regained = taxRate ? oldTaxGone / taxRate : 0;

  const slice = (amount: number, life: number, y: number) => {
    if (amount === 0 || life <= 0) return 0;
    const rem = Math.min(1, Math.max(0, life - (y - 1)));
    return (amount / life) * rem;
  };

  const maxYears = Math.max(
    inv !== 0 ? 1 : 0,
    ppe !== 0 ? Math.ceil(ppeYears) : 0,
    intang !== 0 ? Math.ceil(intangYears) : 0,
    deductible.inventory !== 0 ? 1 : 0,
    deductible.ppe !== 0 ? Math.ceil(ppeTaxYears) : 0,
    deductible.intangibles + deductible.goodwill !== 0 ? TAX_LIFE : 0,
    regained !== 0 ? Math.ceil(ppeTaxYears) : 0,
  );

  const years = [];
  let left = writeUps;
  let dtl = deferredTax;
  for (let y = 1; y <= maxYears; y++) {
    const cogs = y === 1 ? inv : 0;
    const dep = slice(ppe, ppeYears, y);
    const amort = slice(intang, intangYears, y);
    const bookExp = cogs + dep + amort;

    const bought =
      (y === 1 ? deductible.inventory : 0) +
      slice(deductible.ppe, ppeTaxYears, y) +
      slice(deductible.intangibles + deductible.goodwill, TAX_LIFE, y);
    const taxDed = bought + slice(regained, ppeTaxYears, y);

    const saved = taxDed * taxRate;
    const netIncome = -bookExp * (1 - taxRate);
    dtl += (bought - bookExp) * taxRate;
    left -= bookExp;
    years.push({ year: y, cogs, depreciation: dep, amortization: amort, deducted: taxDed, saved, netIncome, deferredTax: dtl, left });
  }

  return { paid, writeUps, oldTaxGone, gap, deferredTax, netAssets, goodwill, bargain, deductible, years };
}

describe('R12 oracle: ppa.ts', () => {
  it('runPurchase agrees across stock, asset, 338(h)(10), write-downs, earnouts, bargains, and fractional lives', () => {
    const grid: PurchaseInput[] = [
      { price: 500, bookEquity: 200, oldGoodwill: 50, writeUps: { ppe: 50, intangibles: 100 } },
      { price: 500, bookEquity: 200, oldGoodwill: 50, writeUps: { ppe: 50, intangibles: 100 }, kind: 'asset' },
      { price: 500, bookEquity: 200, oldGoodwill: 50, writeUps: { ppe: 50, intangibles: 100 }, kind: 'election', oldDeferredTax: 20 },
      { price: 500, bookEquity: 200, oldGoodwill: 50, writeUps: { ppe: 50, intangibles: 100, inventory: 15 }, kind: 'asset', earnout: 40, ppeTaxYears: 1 },
      { price: 300, bookEquity: 200, writeUps: { ppe: -40, intangibles: 30, years: 7.5, ppeYears: 4.5 }, taxRate: 0.3 },
      { price: 80, bookEquity: 60, writeUps: { intangibles: 40 }, kind: 'stock' },
      { price: 80, bookEquity: 60, writeUps: { intangibles: 40 }, kind: 'asset' },
      { price: 90, bookEquity: 60, writeUps: { intangibles: 20, ppe: 40 }, kind: 'asset' },
      { price: 230, bookEquity: 290, kind: 'asset' },
      { price: 150, bookEquity: 200, kind: 'stock', taxRate: 0 },
      { price: 400, bookEquity: 100, oldDeferredTax: -15, writeUps: { inventory: 20, ppe: 30, intangibles: 50 }, kind: 'election', taxRate: 0.21 },
      { price: 180, bookEquity: 200, earnout: 50, kind: 'asset' },
    ];

    for (const [idx, inp] of grid.entries()) {
      const got = runPurchase(inp);
      const exp = oraclePurchase(inp);
      const tag = `case ${idx}`;
      expect(got.paid, tag).toBeCloseTo(exp.paid, 9);
      expect(got.writeUps, tag).toBeCloseTo(exp.writeUps, 9);
      expect(got.oldTaxGone, tag).toBeCloseTo(exp.oldTaxGone, 9);
      expect(got.gap, tag).toBeCloseTo(exp.gap, 9);
      expect(got.deferredTax, tag).toBeCloseTo(exp.deferredTax, 9);
      expect(got.netAssets, tag).toBeCloseTo(exp.netAssets, 9);
      expect(got.goodwill, tag).toBeCloseTo(exp.goodwill, 9);
      expect(got.bargain, tag).toBeCloseTo(exp.bargain, 9);
      expect(got.deductible.inventory, tag).toBeCloseTo(exp.deductible.inventory, 9);
      expect(got.deductible.ppe, tag).toBeCloseTo(exp.deductible.ppe, 9);
      expect(got.deductible.intangibles, tag).toBeCloseTo(exp.deductible.intangibles, 9);
      expect(got.deductible.goodwill, tag).toBeCloseTo(exp.deductible.goodwill, 9);
      expect(got.years.length, tag).toBe(exp.years.length);
      for (let i = 0; i < exp.years.length; i++) {
        expect(got.years[i].cogs, `${tag} y${i + 1} cogs`).toBeCloseTo(exp.years[i].cogs, 9);
        expect(got.years[i].depreciation, `${tag} y${i + 1} dep`).toBeCloseTo(exp.years[i].depreciation, 9);
        expect(got.years[i].amortization, `${tag} y${i + 1} amort`).toBeCloseTo(exp.years[i].amortization, 9);
        expect(got.years[i].deducted, `${tag} y${i + 1} ded`).toBeCloseTo(exp.years[i].deducted, 9);
        expect(got.years[i].saved, `${tag} y${i + 1} saved`).toBeCloseTo(exp.years[i].saved, 9);
        expect(got.years[i].netIncome, `${tag} y${i + 1} ni`).toBeCloseTo(exp.years[i].netIncome, 9);
        expect(got.years[i].deferredTax, `${tag} y${i + 1} dtl`).toBeCloseTo(exp.years[i].deferredTax, 9);
        expect(got.years[i].left, `${tag} y${i + 1} left`).toBeCloseTo(exp.years[i].left, 9);
      }
      expect(purchaseSteps(got).length).toBeGreaterThan(0);
      expect(typeof yearsAfter(got)).toBe('string');
      expect(goodwillChart(got).steps.length).toBeGreaterThan(0);
      expect(unwindChart(got).series.length).toBe(2);
    }
  });

  it('openingBalance always balances, equates sources and uses, and handles NCI, preferred, earnout, bargain, and fees', () => {
    const buyer = totalBs({ cash: 300, ppe: 500, debt: 200, commonStock: 100, retained: 500 });
    const target = totalBs({
      cash: 20, receivables: 60, inventory: 40, ppe: 200, goodwill: 30, dta: 10,
      payables: 50, revolver: 10, debt: 90, dtl: 20, preferred: 25, nci: 15, commonStock: 40, retained: 110,
    });
    const cases: OpeningInput[] = [
      { buyer, target, price: 400, debt: 250, stock: 100, refinance: true, fees: { deal: 8, financing: 0.02 }, writeUps: { ppe: 40, intangibles: 80, inventory: 10 } },
      { buyer, target, price: 400, debt: 250, stock: 100, refinance: false, kind: 'election', fees: { deal: 8, financing: 0.02 }, writeUps: { ppe: 40, intangibles: 80 } },
      { buyer, target, price: 100, debt: 0, stock: 100, refinance: false, writeUps: { ppe: 20 } },
      { buyer, target, price: 400, earnout: 50, debt: 200, stock: 100, refinance: true, writeUps: { intangibles: 60 } },
      { buyer: totalBs({}), target, price: 350, debt: 200, stock: 200, refinance: true, fees: { deal: 10, financing: 0.03 } },
      { buyer, target, price: 600, debt: 0, stock: 0, refinance: true }, // cash shortfall
    ];
    for (const [idx, inp] of cases.entries()) {
      const r = openingBalance(inp);
      const tag = `opening ${idx}`;
      expect(r.sheet.assets, tag).toBeCloseTo(r.sheet.claims, 8);
      const sumUses = r.uses.reduce((s, u) => s + u.amount, 0);
      const sumSources = r.sources.reduce((s, u) => s + u.amount, 0);
      expect(sumUses, tag).toBeCloseTo(sumSources, 8);
      expect(r.sheet.nci, tag).toBeCloseTo(buyer.nci + target.nci, 8);
      expect(r.sheet.preferred, tag).toBeCloseTo(buyer.preferred, 8);
      expect(r.sheet.commonStock, tag).toBeCloseTo(inp.buyer.commonStock + (inp.stock ?? 0), 8);
      expect(r.sheet.retained, tag).toBeCloseTo(inp.buyer.retained - (inp.fees?.deal ?? 0) + r.purchase.bargain, 8);
      const finFee = (inp.debt ?? 0) * (inp.fees?.financing ?? 0);
      const expectedDebt = inp.buyer.debt + (inp.refinance ? 0 : target.debt) + (inp.debt ?? 0) - finFee;
      expect(r.sheet.debt, tag).toBeCloseTo(expectedDebt, 8);
      expect(r.purchase.input.bookEquity, tag).toBeCloseTo(target.commonStock + target.retained + target.preferred, 8);
    }
  });

  // The review asked for a $20m gap, a $5m liability and $35m of goodwill here, because the tax return hands out only the $180m
  // that was paid. That is half of it: the deductions do leave the earnout out until it is paid. But for deferred tax on the day,
  // accountants add the recorded earnout to the tax values as if it had been settled (PwC, Income taxes, 10.4.5), and
  // 180 + 50 is more than 200. So there is no gap and no liability, and goodwill is 230 - 200.
  it('counts an earnout as if it had been paid for deferred tax on the day, and leaves it out of the deductions', () => {
    const r = runPurchase({ price: 180, earnout: 50, bookEquity: 200, kind: 'asset', taxRate: 0.25 });
    expect(r.gap).toBe(0);
    expect(r.deferredTax).toBe(0);
    expect(r.goodwill).toBeCloseTo(30, 6);
    expect(r.deductible).toEqual({ inventory: 0, ppe: -20, intangibles: 0, goodwill: 0 });
    // Once everything else is written off, 20 of the earnout is still to be deducted, and that saves 5
    expect(r.years[r.years.length - 1].deferredTax).toBeCloseTo(-5, 6);
  });
});

// ===========================================================================
// 3. MERGER MODEL (merger.ts)
// ===========================================================================

function oracleMerger(d: MergerInput) {
  const yearsCount = d.years ?? 3;
  const tb = d.buyer.taxRate ?? 0.25;
  const tt = d.target.taxRate ?? 0.25;
  const priceEquity =
    'total' in d.offer
      ? d.offer.total
      : 'perShare' in d.offer
        ? d.offer.perShare * d.target.shares
        : d.target.price! * (1 + d.offer.premium) * d.target.shares;
  const perShare = priceEquity / d.target.shares;
  const premium = d.target.price !== undefined ? perShare / d.target.price - 1 : null;
  const ev = priceEquity + (d.target.debt ?? 0) - (d.target.cash ?? 0);

  const cashMix = d.mix.cash ?? 0;
  const debtMix = d.mix.debt ?? 0;
  const stockMix = d.mix.stock ?? 0;

  const refinanced = d.refinance ? (d.target.debt ?? 0) : 0;
  const dealFee = d.fees?.deal ?? 0;
  const newDebt = priceEquity * debtMix + refinanced;
  const finFee = newDebt * (d.fees?.financing ?? 0);
  const finTerm = d.fees?.term ?? 7;
  const cashUsed = priceEquity * cashMix + dealFee + finFee;
  const stockUsed = priceEquity * stockMix;
  const newShares = stockUsed / d.buyer.price;
  const totalShares = d.buyer.shares + newShares;

  const slice = (amount: number, life: number, y: number) =>
    amount === 0 || life <= 0 ? 0 : (amount / life) * Math.min(1, Math.max(0, life - (y - 1)));

  const years = [];
  for (let y = 1; y <= yearsCount; y++) {
    const bNi = byYear(d.buyer.netIncome, y);
    const tNi = byYear(d.target.netIncome, y);
    const synPre = (d.synergies?.yearly ?? 0) * byYear(d.synergies?.reached, y, 1);
    const synAfter = synPre * (1 - tb);
    const cashCostAfter = -cashUsed * (d.cashRate ?? 0) * (1 - tb);
    const debtCostAfter = -(priceEquity * debtMix) * (d.debtRate ?? 0) * (1 - tb);
    const refiAfter = d.refinance ? refinanced * (d.refinance.rate * (1 - tt) - (d.debtRate ?? 0) * (1 - tb)) : 0;
    const finAmortAfter = -slice(finFee, finTerm, y) * (1 - tb);
    const intangAmortAfter = -slice(d.writeUps?.intangibles ?? 0, d.writeUps?.years ?? 10, y) * (1 - tt);
    const ppeDepAfter = -slice(d.writeUps?.ppe ?? 0, d.writeUps?.ppeYears ?? 10, y) * (1 - tt);

    const combinedNi = bNi + tNi + synAfter + cashCostAfter + debtCostAfter + refiAfter + finAmortAfter + intangAmortAfter + ppeDepAfter;
    const eps = combinedNi / totalShares;
    const alone = bNi / d.buyer.shares;
    const accretion = eps - alone;
    const percent = alone > 0 ? accretion / alone : null;
    const cashEps = (combinedNi - intangAmortAfter) / totalShares;
    const cashPercent = alone > 0 ? (cashEps - alone) / alone : null;

    const bEbitda = d.buyer.ebitda !== undefined ? byYear(d.buyer.ebitda, y) : null;
    const tEbitda = d.target.ebitda !== undefined ? byYear(d.target.ebitda, y) : null;
    const afterDebt = (d.buyer.debt ?? 0) + (d.target.debt ?? 0) - refinanced + newDebt;
    // Un-synergized pro forma leverage (standard credit convention used by merger.ts)
    const leverage = bEbitda !== null && tEbitda !== null && bEbitda + tEbitda > 0 ? afterDebt / (bEbitda + tEbitda) : null;

    years.push({ year: y, netIncome: combinedNi, eps, alone, accretion, percent, cashEps, cashPercent, leverage });
  }

  return { priceEquity, perShare, premium, ev, newShares, totalShares, years };
}

describe('R12 oracle: merger.ts', () => {
  const baseMerger = (more: Partial<MergerInput> = {}): MergerInput => ({
    buyer: { netIncome: 100, shares: 50, price: 40, taxRate: 0.25, cash: 300, debt: 100, ebitda: 200, revenue: 800 },
    target: { netIncome: 30, shares: 20, price: 20, taxRate: 0.25, cash: 20, debt: 80, ebitda: 60, revenue: 250 },
    offer: { premium: 0.25 },
    mix: { stock: 1 },
    cashRate: 0.04,
    debtRate: 0.08,
    ...more,
  });

  it('runMerger agrees with first-principles oracle across mixes, tax rates, fees, synergies, write-ups, and refinancing', () => {
    const cases: MergerInput[] = [
      baseMerger(),
      baseMerger({ mix: { cash: 1 } }),
      baseMerger({ mix: { debt: 1 } }),
      baseMerger({ mix: { cash: 0.25, debt: 0.35, stock: 0.4 } }),
      baseMerger({
        mix: { cash: 0.2, debt: 0.3, stock: 0.5 },
        synergies: { yearly: 30, reached: [0.5, 1] },
        writeUps: { intangibles: 120, years: 6, ppe: 40, ppeYears: 4 },
        fees: { deal: 12, financing: 0.025, term: 5 },
        refinance: { rate: 0.09 },
        years: 6,
      }),
      {
        ...baseMerger({
          mix: { cash: 0.3, debt: 0.4, stock: 0.3 },
          synergies: { yearly: 20 },
          writeUps: { intangibles: 100, years: 5, ppe: 50, ppeYears: 5 },
          refinance: { rate: 0.07 },
        }),
        buyer: { ...baseMerger().buyer, taxRate: 0.2 },
        target: { ...baseMerger().target, taxRate: 0.35 },
      },
      { ...baseMerger(), buyer: { ...baseMerger().buyer, netIncome: -40 } },
      { ...baseMerger(), target: { ...baseMerger().target, netIncome: -15 } },
      baseMerger({ writeUps: { intangibles: 75, years: 2.5, ppe: 35, ppeYears: 3.5 }, years: 4 }),
    ];

    for (const [idx, inp] of cases.entries()) {
      const got = runMerger(inp);
      const exp = oracleMerger(inp);
      const tag = `merger ${idx}`;
      expect(got.price.equity, tag).toBeCloseTo(exp.priceEquity, 9);
      expect(got.price.perShare, tag).toBeCloseTo(exp.perShare, 9);
      expect(got.price.ev, tag).toBeCloseTo(exp.ev, 9);
      expect(got.shares, tag).toBeCloseTo(exp.totalShares, 9);
      for (let i = 0; i < exp.years.length; i++) {
        expect(got.years[i].netIncome, `${tag} y${i + 1} ni`).toBeCloseTo(exp.years[i].netIncome, 8);
        expect(got.years[i].eps, `${tag} y${i + 1} eps`).toBeCloseTo(exp.years[i].eps, 8);
        expect(got.years[i].cashEps, `${tag} y${i + 1} cashEps`).toBeCloseTo(exp.years[i].cashEps, 8);
        if (exp.years[i].percent === null) expect(got.years[i].percent, `${tag} y${i + 1} pct`).toBeNull();
        else expect(got.years[i].percent!, `${tag} y${i + 1} pct`).toBeCloseTo(exp.years[i].percent!, 8);
        if (exp.years[i].leverage === null) expect(got.years[i].leverage, `${tag} y${i + 1} lev`).toBeNull();
        else expect(got.years[i].leverage!, `${tag} y${i + 1} lev`).toBeCloseTo(exp.years[i].leverage!, 8);
      }
      expect(typeof verdict(got)).toBe('string');
      expect(mergerSteps(got).length).toBeGreaterThan(0);
      expect(Array.isArray(mergerNotes(got))).toBe(true);
    }
  });

  it('synergiesToBreakEven, highestPremium, and bestMix satisfy their defining identities', () => {
    const cases: MergerInput[] = [
      baseMerger({ mix: { stock: 1 }, offer: { premium: 0.6 } }),
      baseMerger({ mix: { cash: 0.3, debt: 0.4, stock: 0.3 }, writeUps: { intangibles: 100, years: 10 }, fees: { deal: 10, financing: 0.02 } }),
      baseMerger({ mix: { debt: 1 }, synergies: { yearly: 15, reached: [0.5, 1] }, offer: { premium: 0.8 } }),
    ];
    for (const [idx, inp] of cases.entries()) {
      const syn = synergiesToBreakEven(inp, 1);
      const checkSyn = runMerger({ ...inp, synergies: { yearly: syn.needed } });
      expect(checkSyn.years[0].accretion, `syn ${idx}`).toBeCloseTo(0, 7);

      const hp = highestPremium(inp, 1);
      if (hp) {
        const checkHp = runMerger({ ...inp, offer: { total: hp.total } });
        expect(checkHp.years[0].accretion, `hp ${idx}`).toBeCloseTo(0, 6);
      }

      const bm = bestMix(inp, { maxLeverage: 2.5, minCash: 50 }, 1);
      expect(bm.mix.cash + bm.mix.debt + bm.mix.stock, `bm sum ${idx}`).toBeCloseTo(1, 9);
      if (bm.mix.cash > 1e-6) expect(bm.result.after.cash, `bm cash ${idx}`).toBeGreaterThanOrEqual(50 - 1e-6);
      if (bm.mix.debt > 1e-6 && bm.result.years[0].leverage !== null) {
        expect(bm.result.years[0].leverage, `bm lev ${idx}`).toBeLessThanOrEqual(2.5 + 1e-6);
      }
    }
  });

  it('yields, QUICK_RULES, RULE_BREAKERS, contribution, valueSplit, and accretionTable are self-consistent', () => {
    const d = baseMerger({ mix: { cash: 0.2, debt: 0.3, stock: 0.5 } });
    const y = yields(d);
    expect(y.target).toBeCloseTo(30 / 500, 10);
    expect(y.cash).toBeCloseTo(0.04 * 0.75, 10);
    expect(y.debt).toBeCloseTo(0.08 * 0.75, 10);
    expect(y.stock).toBeCloseTo(100 / (50 * 40), 10);
    expect(y.blend).toBeCloseTo(0.2 * y.cash + 0.3 * y.debt + 0.5 * y.stock, 10);

    for (const r of QUICK_RULES) expect(typeof r.test(d).say).toBe('string');
    for (const rb of RULE_BREAKERS) {
      const r = runMerger(rb.input);
      const q = QUICK_RULES.find((x) => x.id === rb.rule)!.test(rb.input);
      const actualAccretive = r.years[rb.year - 1].accretion > 0;
      if (q.accretive !== null) expect(actualAccretive, rb.name).not.toBe(q.accretive);
    }

    const res = runMerger(baseMerger({ synergies: { yearly: 20 }, fees: { deal: 10 }, mix: { stock: 1 } }));
    const vs = valueSplit(res, 0.1);
    expect(vs.synergies).toBeCloseTo(150, 8);
    expect(vs.buyer + vs.target).toBeCloseTo(vs.synergies - 10, 8);

    const contrib = contribution(res);
    expect(contrib.length).toBeGreaterThan(0);
    expect(accretionTable(d).kind).toBe('heat');
  });

  // Confirmed bug: QUICK_RULES.yield returns accretive = null ("between the two ends") when the target's yield
  // equals the highest (or lowest) funding cost in a multi-source mix with strictly lower (or higher) other sources.
  // With 50% cash at 3% after tax and 50% debt at 6% after tax, the blended cost is 4.5% (< 6%), so a 6% target yield
  // is strictly accretive (and a 3% target yield is strictly dilutive) without needing a weighted average.
  it('QUICK_RULES.yield recognizes strict accretion/dilution when target yield equals one end of a multi-source mix', () => {
    const yieldRule = QUICK_RULES.find((r) => r.id === 'yield')!;
    // Target yield = 30 / 500 = 6%; cash costs 3% after tax, debt costs 6% after tax
    const atHigh = baseMerger({ mix: { cash: 0.5, debt: 0.5 }, cashRate: 0.04, debtRate: 0.08 });
    expect(runMerger(atHigh).years[0].accretion).toBeGreaterThan(0);
    expect(yieldRule.test(atHigh).accretive).toBe(true);

    // Target yield = 15 / 500 = 3%; cash costs 3% after tax, debt costs 6% after tax
    const atLow = baseMerger({
      target: { ...baseMerger().target, netIncome: 15 },
      mix: { cash: 0.5, debt: 0.5 },
      cashRate: 0.04,
      debtRate: 0.08,
    });
    expect(runMerger(atLow).years[0].accretion).toBeLessThan(0);
    expect(yieldRule.test(atLow).accretive).toBe(false);
  });
});

// ===========================================================================
// 4. LBO ENGINE (lbo.ts & lbo/*)
// ===========================================================================

function oracleLbo(input: LboInput) {
  const isListed = typeof input.price !== 'number';
  const ev = isListed
    ? (input.price as Exclude<LboInput['price'], number>).share *
        (1 + (input.price as Exclude<LboInput['price'], number>).premium) *
        (input.price as Exclude<LboInput['price'], number>).shares +
      (input.price as Exclude<LboInput['price'], number>).debt -
      (input.price as Exclude<LboInput['price'], number>).cash
    : (input.price as number) * input.ebitda;
  const minCash = input.minCash ?? 0;
  const dealFees = ev * (input.dealFees ?? 0);
  const tranches = input.debt ?? [];

  let totalDebt = 0;
  let finFees = 0;
  let totalDiscount = 0;
  for (const t of tranches) {
    const face = t.amount ?? (t.turns ?? 0) * input.ebitda;
    totalDebt += face;
    finFees += (t.fee ?? 0) * (t.kind === 'revolver' ? (t.limit ?? 0) : face);
    totalDiscount += (t.discount ?? 0) * face;
  }
  const rollover = input.rollover ?? 0;
  const sponsor = ev + minCash + dealFees + finFees + totalDiscount - totalDebt - rollover;
  const equity = sponsor + rollover;

  const plan = input.plan ?? {};
  const exitYear = input.exit?.year ?? 5;
  const exitMult = input.exit?.multiple ?? ev / input.ebitda;
  const exitFeeRate = input.exit?.fees ?? 0;
  const numYears = Math.max(plan.years ?? 7, exitYear);
  const taxRate = plan.taxRate ?? 0.25;
  const interestOn = plan.interestOn ?? 'opening';
  const interestLimit = plan.interestLimit ?? 'none';
  const sweepPct = plan.sweep ?? 1;

  interface LoanState {
    t: Tranche;
    face: number;
    bal: number;
    since: number;
    fee: number;
    discount: number;
  }
  const loans: LoanState[] = tranches.map((t) => {
    const face = t.amount ?? (t.turns ?? 0) * input.ebitda;
    return {
      t,
      face,
      bal: face,
      since: 0,
      fee: (t.fee ?? 0) * (t.kind === 'revolver' ? (t.limit ?? 0) : face),
      discount: (t.discount ?? 0) * face,
    };
  });

  let rev = input.revenue;
  let cash = minCash;
  let nols = 0;
  let putOff = 0;

  const years = [];
  for (let y = 1; y <= numYears; y++) {
    const g = byYear(plan.growth, y, 0);
    const m = byYear(plan.margin, y, input.ebitda / input.revenue);
    const prevRev = rev;
    let curRev = prevRev * (1 + g);
    let curEbitda = curRev * m;

    let acqSpend = 0;
    let acqBorrowed = 0;
    let acqRev = 0;
    for (const a of (input.addOns ?? []).filter((x) => x.year === y)) {
      const aRev = a.revenue ?? a.ebitda / (input.ebitda / input.revenue);
      acqRev += aRev;
      curRev += aRev;
      curEbitda += a.ebitda + (a.synergies ?? 0);
      acqSpend += a.ebitda * a.multiple * (1 + (a.fees ?? 0));
      if (a.borrow) {
        const amt = a.ebitda * a.borrow.turns;
        acqBorrowed += amt;
        const targetLoan = loans.find((l) => l.t.id === a.borrow!.loan);
        if (targetLoan) {
          targetLoan.face += amt;
          targetLoan.bal += amt;
        }
      }
    }

    const dep = curRev * byYear(plan.depreciation, y, 0);
    const intang = plan.intangibles;
    const amort = intang && y <= intang.years ? intang.amount / intang.years : 0;
    const taxAmort = intang?.deductible ? amort : 0;
    const mgmtFee = byYear(plan.managementFee, y, 0);
    const ebit = curEbitda - mgmtFee - dep - amort;
    const capex = curRev * byYear(plan.capex, y, 0);
    const nwc = (curRev - prevRev - acqRev) * byYear(plan.workingCapital, y, 0);
    const baseRate = byYear(plan.baseRate, y, 0.04);
    const cashRate = byYear(plan.cashRate, y, 0);

    let feePart = 0;
    let discountPart = 0;
    for (const l of loans) {
      const age = y - l.since;
      const term = l.t.term ?? 7;
      const share = age >= 1 ? Math.min(1, Math.max(0, term - age + 1)) / term : 0;
      feePart += l.fee * share;
      discountPart += l.discount * share;
    }

    const openBals = loans.map((l) => l.bal);
    const openCash = cash;
    const revIdx = loans.findIndex((l) => l.t.kind === 'revolver');

    let closeBals = [...openBals];
    let closeCash = openCash;
    let cashInt = 0;
    let pikInt = 0;
    let intInc = 0;
    let tax = 0;
    let fcf = 0;
    let totalReq = 0;
    let totalSwept = 0;
    let totalDrawn = 0;
    let totalPrem = 0;
    let short = 0;
    let endNols = nols;
    let endPutOff = putOff;
    let prevCashInt = Infinity;
    let prevIntInc = 0;
    let prevPrem = 0;

    const maxIter = interestOn === 'average' ? 120 : 1;
    for (let iter = 0; iter < maxIter; iter++) {
      let loanInt = 0;
      let unusedFee = 0;
      pikInt = 0;
      for (let i = 0; i < loans.length; i++) {
        const l = loans[i];
        const avgBal = interestOn === 'average' ? (openBals[i] + closeBals[i]) / 2 : openBals[i];
        const r = typeof l.t.rate === 'number' ? l.t.rate : Math.max(baseRate, l.t.rate.floor ?? 0) + l.t.rate.spread;
        loanInt += avgBal * r;
        if (l.t.kind === 'revolver' && l.t.limit !== undefined && l.t.unusedFee) {
          unusedFee += Math.max(0, l.t.limit - avgBal) * l.t.unusedFee;
        }
        pikInt += openBals[i] * (l.t.pik ?? 0);
      }
      cashInt = loanInt + unusedFee;
      const avgCash = interestOn === 'average' ? (openCash + closeCash) / 2 : openCash;
      intInc = Math.max(0, avgCash) * cashRate;

      if (Math.abs(cashInt - prevCashInt) + Math.abs(intInc - prevIntInc) + Math.abs(totalPrem - prevPrem) < 1e-10) break;
      prevCashInt = cashInt;
      prevIntInc = intInc;
      prevPrem = totalPrem;

      const beforeInt = curEbitda - mgmtFee - dep - taxAmort - unusedFee - feePart;
      const subject = loanInt + pikInt + discountPart + totalPrem;
      const cap =
        interestLimit === 'none'
          ? Infinity
          : 0.3 * Math.max(0, beforeInt + (interestLimit === 'ebitda' ? dep + taxAmort : 0)) + intInc;
      const allowedInt = Math.min(subject + putOff, cap);
      endPutOff = subject + putOff - allowedInt;
      const taxable = beforeInt + intInc - allowedInt;
      if (taxable < 0) {
        tax = 0;
        endNols = nols - taxable;
      } else {
        const nolUsed = Math.min(nols, taxable * 0.8);
        tax = (taxable - nolUsed) * taxRate;
        endNols = nols - nolUsed;
      }

      fcf = curEbitda - mgmtFee - cashInt + intInc - tax - capex - nwc;

      const nextBals = [...openBals];
      totalReq = 0;
      for (let i = 0; i < loans.length; i++) {
        if (i === revIdx) continue;
        const l = loans[i];
        const age = y - l.since;
        const reqRate = byYear(l.t.repay, age, 0);
        const req = Math.min(nextBals[i], l.face * reqRate);
        nextBals[i] -= req;
        totalReq += req;
      }

      const spareBefore = openCash - minCash;
      const left = spareBefore + fcf - acqSpend + acqBorrowed - totalReq;
      totalSwept = 0;
      totalDrawn = 0;
      totalPrem = 0;
      short = 0;

      if (left < 0) {
        if (revIdx >= 0) {
          const room = Math.max(0, (loans[revIdx].t.limit ?? 0) - openBals[revIdx]);
          totalDrawn = Math.min(-left, room);
          nextBals[revIdx] += totalDrawn;
        }
        short = Math.max(0, -left - totalDrawn);
      } else {
        let revPay = 0;
        if (revIdx >= 0 && openBals[revIdx] > 0) {
          revPay = Math.min(left, openBals[revIdx]);
          nextBals[revIdx] -= revPay;
          totalSwept += revPay;
        }
        const afterRev = Math.max(0, left - revPay);
        let sweepable = sweepPct >= 1 ? afterRev : sweepPct * Math.max(0, afterRev - Math.max(0, spareBefore));
        for (let i = 0; i < loans.length; i++) {
          if (i === revIdx) continue;
          const l = loans[i];
          if (!l.t.sweep || nextBals[i] <= 0 || sweepable <= 0) continue;
          const age = y - l.since;
          const callRate = age >= 1 ? (l.t.call?.[age - 1] ?? 0) : 0;
          const pay = Math.min(nextBals[i], sweepable / (1 + callRate));
          const prem = pay * callRate;
          nextBals[i] -= pay;
          sweepable -= pay + prem;
          totalSwept += pay;
          totalPrem += prem;
        }
      }

      closeBals = nextBals;
      closeCash = openCash + fcf - acqSpend + acqBorrowed - totalReq + totalDrawn - totalSwept - totalPrem;
    }

    for (let i = 0; i < loans.length; i++) {
      loans[i].bal = closeBals[i] + openBals[i] * (loans[i].t.pik ?? 0);
    }
    cash = closeCash;
    nols = endNols;
    putOff = endPutOff;
    rev = curRev;

    years.push({
      year: y,
      revenue: curRev,
      ebitda: curEbitda,
      ebit,
      interest: cashInt,
      pik: pikInt,
      tax,
      freeCash: fcf,
      cash,
      debt: loans.reduce((s, l) => s + l.bal, 0),
    });
  }

  const exRow = years[exitYear - 1];
  const exitEv = Math.max(0, exRow.ebitda * exitMult);
  const exitFees = exitEv * exitFeeRate;
  let exitPrem = 0;
  for (const l of loans) {
    const age = exitYear - l.since;
    const callRate = age >= 1 ? (l.t.call?.[age - 1] ?? 0) : 0;
    exitPrem += l.bal * callRate;
  }
  const exitEquity = Math.max(0, exitEv - exitFees + exRow.cash - exRow.debt - exitPrem);

  return { ev, sponsor, equity, totalDebt, years, exitEv, exitFees, exitPrem, exitEquity };
}

describe('R12 oracle: lbo.ts & lbo/*', () => {
  const baseLbo = (more: Partial<LboInput> = {}): LboInput => ({
    revenue: 500,
    ebitda: 100,
    price: 10,
    debt: [loan('termB', { turns: 4, rate: 0.08, fee: 0, repay: 0, sweep: true })],
    plan: { growth: 0.05, margin: 0.2, depreciation: 0.03, capex: 0.04, workingCapital: 0.1, taxRate: 0.25 },
    exit: { year: 5, multiple: 10 },
    ...more,
  });

  it('agrees with first-principles LBO oracle on opening, operating years, sweep, PIK, fees, average interest, and exit', () => {
    const cases: LboInput[] = [
      baseLbo(),
      baseLbo({ plan: { growth: 0.05, depreciation: 0.03, capex: 0.04, workingCapital: 0.1, interestOn: 'average' } }),
      baseLbo({
        minCash: 20,
        dealFees: 0.02,
        rollover: 50,
        debt: [
          loan('revolver', { turns: 0, limit: 50, rate: { spread: 0.03, floor: 0.02 }, unusedFee: 0.005, fee: 0.01 }),
          loan('termA', { turns: 2, rate: { spread: 0.035 }, repay: 0.1, sweep: true, fee: 0.02, discount: 0.01, term: 5 }),
          loan('mezzanine', { turns: 2, rate: 0.08, pik: 0.04, sweep: false, fee: 0.025, term: 7, call: [0.03, 0.02, 0.01] }),
        ],
        plan: { growth: 0.06, margin: 0.22, depreciation: 0.04, capex: 0.04, workingCapital: 0.05, baseRate: 0.04, cashRate: 0.02, interestOn: 'average' },
        exit: { year: 5, multiple: 10, fees: 0.015 },
      }),
      baseLbo({ plan: { growth: 0.02, depreciation: 0.06, capex: 0.04, interestLimit: 'ebitda' }, debt: [loan('termB', { turns: 6, rate: 0.1, fee: 0, repay: 0, sweep: true })] }),
      baseLbo({ plan: { growth: 0.02, depreciation: 0.06, capex: 0.04, interestLimit: 'ebit' }, debt: [loan('termB', { turns: 6, rate: 0.1, fee: 0, repay: 0, sweep: true })] }),
      baseLbo({ plan: { growth: 0.05, sweep: 0.5, managementFee: 2, intangibles: { amount: 100, years: 10, deductible: false } } }),
      baseLbo({ plan: { growth: 0.05, sweep: 0.5, managementFee: 2, intangibles: { amount: 100, years: 10, deductible: true } } }),
      baseLbo({ ebitda: 145, price: { share: 50, premium: 0.3, shares: 20, debt: 200, cash: 50 }, minCash: 30, dealFees: 0.02 }),
    ];

    for (const [idx, inp] of cases.entries()) {
      const got = runLbo(inp);
      const exp = oracleLbo(inp);
      const tag = `lbo ${idx}`;
      expect(got.opening.ev, tag).toBeCloseTo(exp.ev, 7);
      expect(got.opening.sponsor, tag).toBeCloseTo(exp.sponsor, 7);
      expect(got.opening.debt, tag).toBeCloseTo(exp.totalDebt, 7);
      for (let y = 0; y < 5; y++) {
        expect(got.years[y].revenue, `${tag} y${y + 1} rev`).toBeCloseTo(exp.years[y].revenue, 6);
        expect(got.years[y].ebitda, `${tag} y${y + 1} ebitda`).toBeCloseTo(exp.years[y].ebitda, 6);
        expect(got.years[y].interest, `${tag} y${y + 1} int`).toBeCloseTo(exp.years[y].interest, 5);
        expect(got.years[y].pik, `${tag} y${y + 1} pik`).toBeCloseTo(exp.years[y].pik, 6);
        expect(got.years[y].tax, `${tag} y${y + 1} tax`).toBeCloseTo(exp.years[y].tax, 5);
        expect(got.years[y].freeCash, `${tag} y${y + 1} fcf`).toBeCloseTo(exp.years[y].freeCash, 5);
        expect(got.years[y].debt, `${tag} y${y + 1} debt`).toBeCloseTo(exp.years[y].debt, 5);
        expect(got.years[y].cash, `${tag} y${y + 1} cash`).toBeCloseTo(exp.years[y].cash, 5);
      }
      expect(got.exit.ev, `${tag} exit ev`).toBeCloseTo(exp.exitEv, 5);
      expect(got.exit.equity, `${tag} exit eq`).toBeCloseTo(exp.exitEquity, 5);
    }
  });

  it('checks management options, ratchet, rollover, warrants, recap, lender returns, valueBridge, solvers, and paperLbo', () => {
    const d1 = baseLbo({
      rollover: 100,
      debt: [loan('mezzanine', { turns: 4, rate: 0.08, pik: 0, fee: 0, call: [], warrants: 0.05 })],
      management: { options: { share: 0.1, strike: 1 } },
      exit: { year: 5, multiple: 12 },
    });
    const r1 = runLbo(d1);
    expect(r1.exit.holders.reduce((s, h) => s + h.proceeds, 0)).toBeCloseTo(r1.exit.equity, 7);

    // Exact TSM check on options: 10% of (equity - warrants - strike * opening.equity)
    const warrants1 = 0.05 * r1.exit.equity;
    const expectedOptions1 = 0.1 * Math.max(0, r1.exit.equity - warrants1 - r1.opening.equity);
    expect(r1.exit.management.options).toBeCloseTo(expectedOptions1, 7);

    const d2 = baseLbo({
      management: { ratchet: [{ above: 2.0, share: 0.1 }, { above: 3.0, share: 0.2 }] },
      exit: { year: 5, multiple: 14 },
    });
    const r2 = runLbo(d2);
    expect(r2.exit.holders.reduce((s, h) => s + h.proceeds, 0)).toBeCloseTo(r2.exit.equity, 7);

    const d3 = baseLbo({
      recap: { year: 3, leverage: 5, loan: { id: 'recap', name: 'Recap loan', kind: 'termB', rate: 0.09, fee: 0.02, term: 5 } },
      exit: { year: 5, multiple: 10 },
    });
    const r3 = runLbo(d3);
    const sp = r3.exit.holders.find((h) => h.id === 'sponsor')!;
    const cfs = Array.from({ length: 6 }, () => 0);
    cfs[0] = -sp.invested;
    cfs[3] += r3.years[2].recap!.dividend * r3.opening.sponsorShare;
    cfs[5] += sp.proceeds;
    expect(sp.irr!).toBeCloseTo(oracleIrr(cfs)!, 6);
    expect(sp.moic!).toBeCloseTo((sp.dividends + sp.proceeds) / sp.invested, 6);

    const d4 = baseLbo({
      debt: [
        loan('termB', { turns: 4, rate: 0.08, fee: 0.02, discount: 0.02, repay: 0, sweep: false, call: [] }),
        loan('subNotes', { turns: 3, rate: 0.12, fee: 0.02, discount: 0, repay: 0, sweep: false, call: [] }),
      ],
      exit: { year: 5, multiple: 4 },
    });
    const r4 = runLbo(d4);
    const lr = lenders(r4);
    expect(lr.reduce((s, l) => s + l.lost, 0)).toBeCloseTo(r4.exit.lost, 7);
    if (lr[0].lost > 0) expect(lr[1].lost).toBeCloseTo(r4.years[4].loans[1].closing, 7);

    // Value bridge must sum to sponsor gain across complex deals (add-ons, recaps, options, warrants, fees)
    for (const res of [r1, r2, r3, r4]) {
      const vb = valueBridge(res);
      expect(vb.parts.reduce((s, p) => s + p.value, 0)).toBeCloseTo(vb.gain, 6);
    }

    const se = solveEntry(baseLbo(), 0.2);
    expect(se).not.toBeNull();
    expect(se!.result.irr!).toBeCloseTo(0.2, 4);

    const sl = solveLeverage(baseLbo(), 0.2);
    if (sl.reached) expect(sl.result.irr!).toBeCloseTo(0.2, 4);

    const sf = solveFor(baseLbo(), 'exit', 0.2);
    expect(sf).not.toBeNull();
    expect(sf!.result.irr!).toBeCloseTo(0.2, 4);

    expect(sensitivity(baseLbo()).kind).toBe('heat');
    expect(Array.isArray(warnings(r4))).toBe(true);
    expect(paperLbo(baseLbo()).moic).toBeGreaterThan(0);
    expect(Object.keys(DEBT_KINDS).length).toBeGreaterThan(0);
    expect(Object.keys(KNOBS).length).toBeGreaterThan(0);
  });

  // Confirmed bug 1 (lbo/exit.ts, lenders): Revolver unused commitment fees are paid in cash by the company
  // (included in YearRow.interest) but omitted from LoanYear.interest and therefore omitted from lenders().back/moic/irr.
  it('lenders() includes revolver unused commitment fees in lender cash flows', () => {
    const r = runLbo({
      revenue: 500,
      ebitda: 100,
      price: 10,
      debt: [
        loan('revolver', { turns: 0, amount: 40, limit: 100, rate: 0.08, unusedFee: 0.005, fee: 0, term: 5 }),
      ],
      plan: { growth: 0, margin: 0.2, sweep: 0, taxRate: 0.25 },
      exit: { year: 1, multiple: 10 },
    });
    // Drawn interest = 40 * 8% = 3.2; unused fee = 60 * 0.5% = 0.3; total paid to revolver lender = 40 + 3.5 = 43.5
    const rev = lenders(r)[0];
    expect(rev.back).toBeCloseTo(43.5, 6);
  });

  // Confirmed bug 2 (lbo/exit.ts & lbo/explain.ts): When a company has an unfunded cash shortfall (cash < 0)
  // and exits for less than the cash deficit, sell() puts the deficit into exit.lost ("Lost by lenders") even when
  // there is zero debt (or exceeds total lender claims), causing lenders().lost !== exit.lost and misleading warnings.
  it('sell() caps exit.lost at total lender claims and does not blame lenders when there is no debt', () => {
    const r = runLbo({
      revenue: 500,
      ebitda: 100,
      price: 10,
      debt: [],
      plan: { growth: 0, margin: 0.2, capex: 0.5, taxRate: 0.25 }, // FCF = 100 - 25 - 250 = -175/yr
      exit: { year: 2, multiple: 0 },
    });
    // There are no lenders at all; lender loss must be 0
    expect(r.exit.lost).toBe(0);
    const w = warnings(r).find((x) => x.id === 'wiped-out');
    expect(w?.say).not.toContain('repay the lenders');
  });

  // Confirmed bug 3 (lbo/run.ts & lbo/explain.ts): Fixed charge coverage covenant fails (ok = false) when
  // fixed charges (interest + required) are 0 and capex + tax > ebitda; warnings() then misreports
  // "because there is no EBITDA to test" even though EBITDA is positive.
  it('fixedCharge covenant does not fail or report missing EBITDA when fixed charges are zero and EBITDA is positive', () => {
    const r = runLbo({
      revenue: 500,
      ebitda: 100,
      price: 10,
      debt: [],
      plan: { growth: 0, margin: 0.2, capex: 0.25, taxRate: 0.25 }, // EBITDA 100, capex 125, fixed charges 0
      covenants: [{ kind: 'fixedCharge', limit: 1.2 }],
      exit: { year: 1, multiple: 10 },
    });
    expect(r.years[0].tests[0].ok).toBe(true);
    const w = warnings(r).find((x) => x.id === 'covenant');
    expect(w).toBeUndefined();
  });

  // Confirmed bug 4 (lbo/paper.ts): paperLbo does not model NOL carryforwards, so the NOL tax difference lands in
  // gap.interest, causing paperLbo.say to blame "interest, which the pencil keeps the same while in the model it moves
  // with the debt" even in an all-equity deal with zero debt.
  it('paperLbo does not blame interest for NOL carryforward differences in a zero-debt deal', () => {
    const p = paperLbo({
      revenue: 500,
      ebitda: 100,
      price: 10,
      debt: [],
      plan: { growth: 0, margin: [-0.4, 0.4, 0.4, 0.4, 0.4], taxRate: 0.25 },
      exit: { year: 5, multiple: 10 },
    });
    expect(p.say).not.toContain('interest');
  });
});
