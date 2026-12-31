/**
 * Independent R11 checks for tvm.ts, returns.ts, wacc.ts, and dcf.ts.
 * Re-implements each engine from first principles using plain loops and textbook/handbook
 * definitions, compares over grids of normal and edge cases, and checks prose explanations.
 */
import { describe, expect, it } from 'vitest';
import type { Day } from '~/core/time';
import {
  annuity,
  annuityFuture,
  cagr,
  discountTable,
  effectiveRate,
  futureValue,
  growthFactor,
  irr,
  irrReport,
  loanPayment,
  loanSchedule,
  nominalRate,
  npv,
  perpetuity,
  presentValue,
  rateToDouble,
  working,
  xirr,
  xnpv,
  yearsBetween,
  yearsToDouble,
  yearsToReach,
  type Dated,
  type Loan,
  type Payments,
} from '~/finance/tvm';
import {
  estimateIrr,
  explainIrr,
  irrFrom,
  irrTable,
  judgeGuess,
  multipleFrom,
  returnsDated,
  returnsOf,
  RULES,
  SHORTCUTS,
} from '~/finance/returns';
import {
  afterTax,
  capm,
  costOfEquity,
  peerBeta,
  relever,
  unlever,
  wacc,
  waccCurve,
  type Leverage,
  type Peer,
  type WaccInput,
} from '~/finance/wacc';
import {
  apv,
  breakdown,
  dcfTable,
  flowSteps,
  fromStatements,
  gridChart,
  leveredDcf,
  project,
  runDcf,
  sensitivity,
  stubOf,
  tornado,
  tornadoChart,
  valueDcf,
  warningsOf,
  withVar,
  type ApvInput,
  type Days,
  type DcfDrivers,
  type DcfInput,
  type FlowYear,
  type LeveredInput,
} from '~/finance/dcf';
import type { BalanceSheet, CashFlow, IncomeStatement, Year } from '~/finance/types';

// ================================================================================================
// Independent oracle implementations (plain loops, from definitions only)
// ================================================================================================

function parseDayUtc(d: Day): number {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, day);
}

function oracleDaysBetween(a: Day, b: Day): number {
  return Math.round((parseDayUtc(b) - parseDayUtc(a)) / 86_400_000);
}

function oracleYearsBetween(a: Day, b: Day): number {
  return oracleDaysBetween(a, b) / 365;
}

function oracleGrowthFactor(rate: number, years: number, perYear = 1): number {
  if (perYear === Infinity) return Math.exp(rate * years);
  return Math.pow(1 + rate / perYear, years * perYear);
}

function oracleEffectiveRate(nominal: number, perYear: number): number {
  return oracleGrowthFactor(nominal, 1, perYear) - 1;
}

function oracleNominalRate(effective: number, perYear: number): number {
  if (perYear === Infinity) return Math.log(1 + effective);
  return perYear * (Math.pow(1 + effective, 1 / perYear) - 1);
}

function oracleAnnuityLoop(payment: number, rate: number, count: number, { growth = 0, due = false }: Payments = {}): number {
  let pv = 0;
  for (let k = 1; k <= count; k++) {
    const cf = payment * Math.pow(1 + growth, k - 1);
    const t = due ? k - 1 : k;
    pv += cf / Math.pow(1 + rate, t);
  }
  return pv;
}

function oracleAnnuityFutureLoop(payment: number, rate: number, count: number, { growth = 0, due = false }: Payments = {}): number {
  let fv = 0;
  for (let k = 1; k <= count; k++) {
    const cf = payment * Math.pow(1 + growth, k - 1);
    const periodsToGrow = due ? count - (k - 1) : count - k;
    fv += cf * Math.pow(1 + rate, periodsToGrow);
  }
  return fv;
}

function oraclePerpetuity(payment: number, rate: number, { growth = 0, due = false }: Payments = {}): number {
  const ord = payment / (rate - growth);
  return due ? ord * (1 + rate) : ord;
}

function oracleNpvLoop(rate: number, flows: readonly number[], mid = false): number {
  let total = 0;
  for (let i = 0; i < flows.length; i++) {
    const t = i === 0 ? 0 : mid ? i - 0.5 : i;
    total += flows[i] / Math.pow(1 + rate, t);
  }
  return total;
}

function oracleXnpvLoop(rate: number, flows: readonly Dated[], asOf?: Day): number {
  if (flows.length === 0) return 0;
  const origin = asOf ?? flows[0].on;
  let total = 0;
  for (const f of flows) {
    const t = oracleYearsBetween(origin, f.on);
    total += f.amount / Math.pow(1 + rate, t);
  }
  return total;
}

function oracleLoanPayment(loan: Loan): number {
  const perYear = loan.perYear ?? 12;
  const balloon = loan.balloon ?? 0;
  const n = Math.round(loan.years * perYear);
  const r = loan.rate / perYear;
  if (r === 0) return (loan.amount - balloon) / n;
  const pvBalloon = balloon / Math.pow(1 + r, n);
  const pvFactor = oracleAnnuityLoop(1, r, n);
  return (loan.amount - pvBalloon) / pvFactor;
}

function oracleLoanSchedule(loan: Loan) {
  const perYear = loan.perYear ?? 12;
  const balloon = loan.balloon ?? 0;
  const n = Math.round(loan.years * perYear);
  const r = loan.rate / perYear;
  const pmt = oracleLoanPayment(loan);
  let bal = loan.amount;
  const rows = [];
  for (let k = 1; k <= n; k++) {
    const interest = bal * r;
    const payment = k === n ? pmt + balloon : pmt;
    const principal = payment - interest;
    const closing = bal - principal;
    rows.push({ n: k, opening: bal, payment, interest, principal, closing });
    bal = closing;
  }
  return rows;
}

function oracleUnlever(beta: number, l: Leverage): number {
  const p = l.preferred ?? 0;
  const bd = l.debtBeta ?? 0;
  const dAfterTax = l.debt * (1 - l.tax);
  return (beta * l.equity + bd * dAfterTax) / (l.equity + dAfterTax + p);
}

function oracleRelever(betaU: number, l: Leverage): number {
  const p = l.preferred ?? 0;
  const bd = l.debtBeta ?? 0;
  const dAfterTax = l.debt * (1 - l.tax);
  return (betaU * (l.equity + dAfterTax + p) - bd * dAfterTax) / l.equity;
}

function oracleWacc(i: WaccInput): number {
  const p = i.preferred ?? 0;
  const cp = i.costOfPreferred ?? 0;
  const total = i.equity + i.debt + p;
  return (i.equity / total) * i.costOfEquity + (i.debt / total) * i.costOfDebt * (1 - i.tax) + (p / total) * cp;
}

function oracleProject(d: DcfDrivers): FlowYear[] {
  const pick = (xs: readonly number[], idx: number) => xs[Math.min(idx, xs.length - 1)];
  const isDays = (w: DcfDrivers['workingCapital']): w is Days => !Array.isArray(w);
  const nwcFromDays = (days: Days, rev: number) => (rev * (days.dso + days.cogs * (days.dio - days.dpo))) / 365;
  const out: FlowYear[] = [];
  let prevRev = d.revenue;
  let prevNwc = isDays(d.workingCapital)
    ? d.workingCapital.opening ?? nwcFromDays(d.workingCapital, d.revenue)
    : 0;

  for (let i = 0; i < d.years; i++) {
    const g = pick(d.growth, i);
    const revenue = prevRev * (1 + g);
    const da = revenue * pick(d.da, i);
    let ebit: number;
    let ebitda: number;
    if (d.ebitMargin) {
      ebit = revenue * pick(d.ebitMargin, i);
      ebitda = ebit + da;
    } else if (d.ebitdaMargin) {
      ebitda = revenue * pick(d.ebitdaMargin, i);
      ebit = ebitda - da;
    } else {
      throw new Error('need ebitMargin or ebitdaMargin');
    }
    const taxes = Math.max(0, ebit) * d.tax;
    const capex = revenue * pick(d.capex, i);
    let workingCapital: number;
    if (isDays(d.workingCapital)) {
      const nextNwc = nwcFromDays(d.workingCapital, revenue);
      workingCapital = nextNwc - prevNwc;
      prevNwc = nextNwc;
    } else {
      workingCapital = (revenue - prevRev) * pick(d.workingCapital, i);
    }
    const flow = ebit - taxes + da - capex - workingCapital;
    out.push({ revenue, ebitda, da, ebit, taxes, capex, workingCapital, flow });
    prevRev = revenue;
  }
  return out;
}

function oracleDcfEv(i: DcfInput) {
  const stub = i.stub ?? 1;
  const mid = i.mid ?? false;
  const flows: number[] = Array.isArray(i.forecast)
    ? typeof i.forecast[0] === 'number'
      ? [...(i.forecast as readonly number[])]
      : (i.forecast as readonly FlowYear[]).map((y) => y.flow)
    : oracleProject(i.forecast as DcfDrivers).map((y) => y.flow);
  const lines: FlowYear[] | null = Array.isArray(i.forecast)
    ? typeof i.forecast[0] === 'number'
      ? null
      : [...(i.forecast as readonly FlowYear[])]
    : oracleProject(i.forecast as DcfDrivers);

  let forecastPresent = 0;
  for (let k = 0; k < flows.length; k++) {
    const part = k === 0 ? stub : 1;
    const end = stub + k;
    const t = mid ? (k === 0 ? stub / 2 : end - 0.5) : end;
    forecastPresent += (flows[k] * part) / Math.pow(1 + i.rate, t);
  }
  const lastEnd = stub + (flows.length - 1);
  const lastFlow = flows[flows.length - 1];

  let pvGrowth: number | null = null;
  if (i.terminal.growth !== undefined) {
    const g = i.terminal.growth;
    const tv = (lastFlow * (1 + g)) / (i.rate - g);
    const tTv = mid ? lastEnd - 0.5 : lastEnd;
    pvGrowth = tv / Math.pow(1 + i.rate, tTv);
  }

  let pvMult: number | null = null;
  if (i.terminal.multiple !== undefined) {
    const of = i.terminal.of ?? 'ebitda';
    const metric = i.terminal.metric ?? (lines ? lines[lines.length - 1][of] : NaN);
    const tv = i.terminal.multiple * metric;
    pvMult = tv / Math.pow(1 + i.rate, lastEnd);
  }

  let terminalPresent: number;
  if (i.terminal.use === 'growth' || (pvGrowth !== null && pvMult === null)) {
    terminalPresent = pvGrowth!;
  } else if (i.terminal.use === 'multiple' || (pvMult !== null && pvGrowth === null)) {
    terminalPresent = pvMult!;
  } else {
    terminalPresent = (pvGrowth! + pvMult!) / 2;
  }

  return { forecastPresent, pvGrowth, pvMult, terminalPresent, ev: forecastPresent + terminalPresent };
}

function makeYear(overrides: { is?: Partial<IncomeStatement>; cf?: Partial<CashFlow> }): Year {
  const is: IncomeStatement = {
    revenue: 100, cogs: 40, grossProfit: 60, sga: 20, rd: 5, stockComp: 5,
    ebitda: 30, depreciation: 4, amortization: 1, writeDowns: 10, ebit: 15,
    interestExpense: 3, interestIncome: 0, otherIncome: 0, preTax: 12,
    taxCurrent: 3, taxDeferred: 0, netIncome: 9, toNci: 0, toCommon: 9,
    ...overrides.is,
  };
  const cf: CashFlow = {
    netIncome: 9, da: 5, stockComp: 5, writeDowns: 10, deferredTax: 0, gains: 0,
    receivables: -4, inventory: -2, prepaid: -1, payables: 3, accrued: 1, deferredRevenue: 1, taxesPayable: 2,
    cfo: 29, capex: -8, acquisitions: 0, saleProceeds: 0, cfi: -8,
    debtIssued: 0, debtRepaid: 0, stockIssued: 0, buybacks: 0, dividends: 0, cff: 0, change: 21,
    ...overrides.cf,
  };
  const bs = {} as BalanceSheet;
  return { label: 'Y1', is, bs, cf };
}

// ================================================================================================
// 1. TVM comparisons
// ================================================================================================

describe('R11 tvm.ts independent checks', () => {
  it('matches growthFactor, futureValue, presentValue, effectiveRate, nominalRate across grid', () => {
    const rates = [-0.25, -0.05, 0, 0.05, 0.12, 0.5];
    const yearsList = [0, 0.25, 1, 5, 30];
    const freqs = [1, 2, 4, 12, 365, Infinity];
    for (const r of rates) {
      for (const y of yearsList) {
        for (const f of freqs) {
          const gf = oracleGrowthFactor(r, y, f);
          expect(growthFactor(r, y, f)).toBeCloseTo(gf, 9);
          expect(futureValue(100, r, y, f)).toBeCloseTo(100 * gf, 9);
          expect(presentValue(100, r, y, f)).toBeCloseTo(100 / gf, 9);
        }
      }
      for (const f of freqs) {
        const eff = oracleEffectiveRate(r, f);
        expect(effectiveRate(r, f)).toBeCloseTo(eff, 9);
        expect(nominalRate(eff, f)).toBeCloseTo(r, 9);
        expect(nominalRate(eff, f)).toBeCloseTo(oracleNominalRate(eff, f), 9);
      }
    }
  });

  it('matches cagr, yearsToReach, yearsToDouble, rateToDouble', () => {
    const pairs = [
      [100, 200, 5],
      [100, 50, 3],
      [100, 100, 10],
      [50, 400, 0.5],
      [100, 1000, 30],
    ];
    for (const [from, to, y] of pairs) {
      expect(cagr(from, to, y)).toBeCloseTo(Math.pow(to / from, 1 / y) - 1, 10);
    }
    for (const r of [0.01, 0.07, 0.12, 0.25]) {
      expect(yearsToReach(2, r)).toBeCloseTo(Math.log(2) / Math.log(1 + r), 10);
      expect(yearsToDouble(r).exact).toBeCloseTo(Math.log(2) / Math.log(1 + r), 10);
      expect(yearsToDouble(r).quick).toBeCloseTo(0.72 / r, 10);
    }
    for (const y of [1, 3, 6, 10, 30]) {
      expect(rateToDouble(y).exact).toBeCloseTo(Math.pow(2, 1 / y) - 1, 10);
      expect(rateToDouble(y).quick).toBeCloseTo(0.72 / y, 10);
    }
  });

  it('matches annuity, annuityFuture, perpetuity across growth/rate/due edges', () => {
    const rates = [0, 0.05, 0.1, 0.25];
    const growths = [-0.1, 0, 0.05, 0.1, 0.15];
    const counts = [0, 1, 5, 30];
    for (const r of rates) {
      for (const g of growths) {
        for (const due of [false, true]) {
          for (const n of counts) {
            expect(annuity(10, r, n, { growth: g, due })).toBeCloseTo(
              oracleAnnuityLoop(10, r, n, { growth: g, due }),
              7,
            );
            expect(annuityFuture(10, r, n, { growth: g, due })).toBeCloseTo(
              oracleAnnuityFutureLoop(10, r, n, { growth: g, due }),
              5,
            );
          }
          if (r > g) {
            expect(perpetuity(10, r, { growth: g, due })).toBeCloseTo(
              oraclePerpetuity(10, r, { growth: g, due }),
              9,
            );
          }
        }
      }
    }
  });

  it('matches npv, discountTable, yearsBetween, xnpv', () => {
    const flowCases = [
      [-100, 30, 40, 50],
      [-100, 0, 0, 150],
      [50, -20, 30],
      [100],
    ];
    for (const flows of flowCases) {
      for (const r of [0, 0.08, 0.25]) {
        for (const mid of [false, true]) {
          expect(npv(r, flows, { mid })).toBeCloseTo(oracleNpvLoop(r, flows, mid), 9);
          expect(discountTable(r, flows, { mid }).total).toBeCloseTo(oracleNpvLoop(r, flows, mid), 9);
        }
      }
    }

    const dated: Dated[] = [
      { on: '2024-01-01', amount: -100 },
      { on: '2024-07-02', amount: 30 },
      { on: '2025-01-01', amount: 40 },
      { on: '2026-06-15', amount: 60 },
    ];
    expect(yearsBetween('2024-01-01', '2025-01-01')).toBeCloseTo(366 / 365, 10);
    for (const asOf of [undefined, '2024-01-01', '2024-07-02', '2023-01-01', '2027-01-01'] as const) {
      expect(xnpv(0.1, dated, asOf)).toBeCloseTo(oracleXnpvLoop(0.1, dated, asOf), 9);
    }
    const unsorted: Dated[] = [
      { on: '2026-01-01', amount: 150 },
      { on: '2024-01-01', amount: -100 },
    ];
    expect(xnpv(0.1, unsorted)).toBeCloseTo(oracleXnpvLoop(0.1, unsorted), 9);
  });

  it('checks irr, xirr, and irrReport on standard, multi-sign, double/triple root, and odd-date cases', () => {
    // 2 distinct roots: 10% and 20%
    const twoRoots = irrReport([-100, 230, -132]);
    expect(twoRoots.all.length).toBe(2);
    expect(twoRoots.all[0]).toBeCloseTo(0.1, 6);
    expect(twoRoots.all[1]).toBeCloseTo(0.2, 6);
    expect(irr([-100, 230, -132])).toBeCloseTo(0.1, 6);

    // 3 distinct roots: 10%, 20%, 50%
    const threeRoots = irrReport([-1, 3.8, -4.77, 1.98]);
    expect(threeRoots.all.length).toBe(3);
    expect(threeRoots.all[0]).toBeCloseTo(0.1, 5);
    expect(threeRoots.all[1]).toBeCloseTo(0.2, 5);
    expect(threeRoots.all[2]).toBeCloseTo(0.5, 5);

    // Double root (tangent to zero): -100 + 220/(1+r) - 121/(1+r)^2 = -100(1 - 1.1/(1+r))^2 -> r = 10%
    const doubleRoot = irrReport([-100, 220, -121]);
    expect(doubleRoot.all.length).toBe(1);
    expect(doubleRoot.rate).toBeCloseTo(0.1, 6);

    // Triple root: -100 + 330/(1+r) - 363/(1+r)^2 + 133.1/(1+r)^3 -> r = 10%
    const tripleRoot = irrReport([-100, 330, -363, 133.1]);
    expect(tripleRoot.all.length).toBe(1);
    expect(tripleRoot.rate).toBeCloseTo(0.1, 4);

    // Zero root and negative root
    expect(irr([-100, 50, 50])).toBeCloseTo(0, 8);
    expect(irr([-100, 50])).toBeCloseTo(-0.5, 8);

    // No sign change
    expect(irr([100, 50, 50])).toBeNull();
    expect(irr([-100, -50, -50])).toBeNull();

    // XIRR with unsorted & duplicate dates
    const dupDates: Dated[] = [
      { on: '2025-01-01', amount: 60 },
      { on: '2024-01-01', amount: -100 },
      { on: '2025-01-01', amount: 60 },
    ];
    const rDup = xirr(dupDates);
    expect(rDup).not.toBeNull();
    expect(oracleXnpvLoop(rDup!, dupDates)).toBeCloseTo(0, 7);

    // 30-day +5% return
    const shortDated: Dated[] = [
      { on: '2025-01-01', amount: -100 },
      { on: '2025-01-31', amount: 105 },
    ];
    expect(xirr(shortDated)).toBeCloseTo(Math.pow(105 / 100, 365 / 30) - 1, 6);
  });

  it('matches loanPayment and loanSchedule across zero rate, balloon, interest-only, and frequencies', () => {
    const loans: Loan[] = [
      { amount: 100, rate: 0.06, years: 5, perYear: 12 },
      { amount: 100, rate: 0.08, years: 5, perYear: 1 },
      { amount: 100, rate: 0, years: 4, perYear: 4 },
      { amount: 100, rate: 0.06, years: 5, perYear: 12, balloon: 40 },
      { amount: 100, rate: 0.06, years: 5, perYear: 4, balloon: 100 },
      { amount: 100, rate: 0, years: 5, perYear: 2, balloon: 50 },
    ];
    for (const loan of loans) {
      expect(loanPayment(loan)).toBeCloseTo(oracleLoanPayment(loan), 8);
      const sched = loanSchedule(loan);
      const oracle = oracleLoanSchedule(loan);
      expect(sched.rows.length).toBe(oracle.length);
      for (let i = 0; i < oracle.length; i++) {
        expect(sched.rows[i].opening).toBeCloseTo(oracle[i].opening, 7);
        expect(sched.rows[i].payment).toBeCloseTo(oracle[i].payment, 7);
        expect(sched.rows[i].interest).toBeCloseTo(oracle[i].interest, 7);
        expect(sched.rows[i].principal).toBeCloseTo(oracle[i].principal, 7);
        expect(sched.rows[i].closing).toBeCloseTo(oracle[i].closing, 7);
      }
      expect(sched.rows[sched.rows.length - 1].closing).toBeCloseTo(0, 7);
    }
  });

  // --- Real mistakes found in tvm.ts (marked it.fails until fixed) ---

  // Right behavior: xirr should find the annualized IRR for short-dated flows even when |ln(1 + r)| > 25,
  // e.g. scaling the search bound by the time span (end - first) instead of using a fixed EDGE = 25.
  it.fails('xirr finds the exact annualized IRR for short-dated flows beyond fixed EDGE = 25', () => {
    // 7-day 40% loss: exact XIRR = 0.6^(365/7) - 1 ≈ -0.9999999999973
    const weekLoss: Dated[] = [
      { on: '2025-01-01', amount: -100 },
      { on: '2025-01-08', amount: 60 },
    ];
    const rLoss = xirr(weekLoss);
    expect(rLoss).not.toBeNull();
    expect(rLoss!).toBeCloseTo(Math.pow(0.6, 365 / 7) - 1, 9);

    // 10-day 2x return: exact XIRR = 2^(365/10) - 1 ≈ 9.75e10
    const tenDayDouble: Dated[] = [
      { on: '2025-01-01', amount: -100 },
      { on: '2025-01-11', amount: 200 },
    ];
    expect(xirr(tenDayDouble)).not.toBeNull();
  });

  // Right behavior: irrReport should check the net cash flow per date (not raw un-netted amounts).
  // When same-day flows cancel to zero, NPV is zero at every rate, so saying "not worth zero at any rate" is false.
  it.fails('irrReport does not claim flows are never worth zero when same-day dated flows cancel to zero', () => {
    const cancel: Dated[] = [
      { on: '2025-01-01', amount: -100 },
      { on: '2025-01-01', amount: 100 },
    ];
    const rep = irrReport(cancel);
    expect(rep.rate).toBeNull();
    expect(rep.say).not.toMatch(/not worth zero at any rate/i);
  });

  // Right behavior: loanPayment should require years > 0 and perYear > 0, not just years * perYear >= 1.
  it.fails('loanPayment rejects negative years and negative perYear', () => {
    expect(() => loanPayment({ amount: 100, rate: 0.06, years: -1, perYear: -12 })).toThrow(RangeError);
  });
});

// ================================================================================================
// 2. Returns comparisons
// ================================================================================================

describe('R11 returns.ts independent checks', () => {
  it('matches irrFrom, multipleFrom, returnsOf, returnsDated', () => {
    for (const m of [0.5, 1, 2, 2.5, 3, 5, 10]) {
      for (const y of [1, 3, 5, 7, 10]) {
        const r = Math.pow(m, 1 / y) - 1;
        expect(irrFrom(m, y)).toBeCloseTo(r, 10);
        expect(multipleFrom(r, y)).toBeCloseTo(m, 10);
      }
    }
    const wiped = returnsOf([-100, 0, 0]);
    expect(wiped).toMatchObject({ invested: 100, returned: 0, gain: -100, moic: 0, irr: -1 });

    const wipedDated = returnsDated([
      { on: '2024-01-01', amount: -100 },
      { on: '2026-01-01', amount: 0 },
    ]);
    expect(wipedDated).toMatchObject({ invested: 100, returned: 0, gain: -100, moic: 0, irr: -1 });

    const free = returnsOf([0, 50]);
    expect(free.moic).toBeNull();
    expect(free.irr).toBeNull();
  });

  it('checks estimateIrr, judgeGuess, SHORTCUTS, RULES, explainIrr, irrTable', () => {
    for (const s of SHORTCUTS) {
      expect(s.exact).toBeCloseTo(Math.pow(s.multiple, 1 / s.years) - 1, 10);
    }
    expect(RULES.length).toBe(3);
    for (const m of [0.5, 1.25, 2.5, 3.5, 7, 10]) {
      const est = estimateIrr(m, 5);
      expect(est.exact).toBeCloseTo(irrFrom(m, 5), 10);
      expect(est.off).toBeCloseTo(est.irr - est.exact, 10);
    }
    expect(explainIrr(2, 5).length).toBe(3);
    expect(explainIrr(2, 1).length).toBe(2);
    expect(judgeGuess(0.15, 2, 5).grade).toBe('spot on');
    expect(judgeGuess(0.2, 2, 5).say).toMatch(/split the gain evenly/i);
    expect(judgeGuess(-0.1, 0.5, 5).say).toMatch(/split the loss evenly/i);
    expect(irrTable().values.length).toBe(6);
  });
});

// ================================================================================================
// 3. WACC comparisons
// ================================================================================================

describe('R11 wacc.ts independent checks', () => {
  it('matches costOfEquity, capm, afterTax, wacc across grid', () => {
    expect(costOfEquity({ riskFree: 0.04, beta: 1.2, premium: 0.05, size: 0.02 })).toBeCloseTo(0.12, 10);
    expect(capm({ riskFree: 0.04, beta: 1.2, premium: 0.05 }).value).toBeCloseTo(0.1, 10);
    expect(afterTax(0.08, 0.25)).toBeCloseTo(0.06, 10);

    const waccCases: WaccInput[] = [
      { equity: 100, debt: 0, costOfEquity: 0.1, costOfDebt: 0.06, tax: 0.25 },
      { equity: 100, debt: 100, costOfEquity: 0.12, costOfDebt: 0.06, tax: 0.25 },
      { equity: 60, debt: 30, preferred: 10, costOfEquity: 0.12, costOfDebt: 0.06, costOfPreferred: 0.08, tax: 0.25 },
      { equity: 100, debt: 50, costOfEquity: 0.1, costOfDebt: 0.05, tax: 0 },
    ];
    for (const c of waccCases) {
      expect(wacc(c).value).toBeCloseTo(oracleWacc(c), 10);
    }
  });

  it('matches unlever/relever with debt, preferred stock, and debtBeta, and round-trips', () => {
    const cases: Leverage[] = [
      { debt: 0, equity: 100, tax: 0.25 },
      { debt: 50, equity: 100, tax: 0.25 },
      { debt: 50, equity: 100, preferred: 20, tax: 0.25 },
      { debt: 0, equity: 100, preferred: 50, tax: 0.25 },
      { debt: 50, equity: 100, tax: 0.25, debtBeta: 0.2 },
      { debt: 50, equity: 100, preferred: 20, tax: 0.25, debtBeta: 0.2 },
      { debt: 100, equity: 100, tax: 0, debtBeta: 0.15 },
    ];
    for (const l of cases) {
      const bu = unlever(1.4, l);
      expect(bu).toBeCloseTo(oracleUnlever(1.4, l), 9);
      expect(relever(bu, l)).toBeCloseTo(1.4, 9);
      expect(relever(0.9, l)).toBeCloseTo(oracleRelever(0.9, l), 9);
    }
  });

  it('checks peerBeta and waccCurve', () => {
    const peers: Peer[] = [
      { name: 'A', beta: 1.2, debt: 40, equity: 100, tax: 0.25 },
      { name: 'B', beta: 1.5, debt: 80, equity: 100, tax: 0.25 },
      { name: 'C', beta: 1.1, debt: 0, equity: 100, tax: 0.25 },
    ];
    const target: Leverage = { debt: 50, equity: 100, tax: 0.25 };
    const pb = peerBeta(peers, target);
    const us = peers.map((p) => oracleUnlever(p.beta, p)).sort((a, b) => a - b);
    expect(pb.median).toBeCloseTo(us[1], 9);
    expect(pb.beta).toBeCloseTo(oracleRelever(us[1], target), 9);

    const curve = waccCurve({ riskFree: 0.04, premium: 0.05, unleveredBeta: 1.0, tax: 0.25 });
    expect(curve.points.length).toBe(19);
    expect(curve.lowest.wacc).toBeLessThan(curve.points[0].wacc);
  });

  // --- Real mistakes found in wacc.ts (marked it.fails until fixed) ---

  // Right behavior: when a peer or target has preferred stock and zero debt, peerBeta adjusts the beta for
  // preferred stock, so its explanation must not say the beta is already unlevered or that nothing is put back in.
  it.fails('peerBeta prose acknowledges preferred stock when debt is zero', () => {
    const pb = peerBeta(
      [{ name: 'Peer A', beta: 1.5, debt: 0, equity: 100, preferred: 50, tax: 0.25 }],
      { debt: 0, equity: 100, preferred: 50, tax: 0.25 },
    );
    expect(pb.peers[0].unlevered).toBeCloseTo(1.0, 9);
    expect(pb.beta).toBeCloseTo(1.5, 9);
    expect(pb.steps[0].say).not.toMatch(/already the risk of the business/i);
    expect(pb.steps[2].say).not.toMatch(/nothing has to be put back in/i);
  });

  // Right behavior: when preferred > 0, wacc should require costOfPreferred instead of silently defaulting it to 0%.
  it.fails('wacc rejects preferred > 0 when costOfPreferred is omitted', () => {
    expect(() =>
      wacc({ equity: 100, debt: 50, preferred: 50, costOfEquity: 0.12, costOfDebt: 0.06, tax: 0.25 }),
    ).toThrow(RangeError);
  });
});

// ================================================================================================
// 4. DCF, Levered DCF, APV comparisons
// ================================================================================================

describe('R11 dcf.ts independent checks', () => {
  const baseDrivers: DcfDrivers = {
    revenue: 100,
    years: 5,
    growth: [0.1, 0.08, 0.06, 0.05, 0.04],
    ebitMargin: [0.2],
    da: [0.05],
    capex: [0.06],
    workingCapital: [0.1],
    tax: 0.25,
  };

  it('matches project and fromStatements across percentage NWC, days NWC, EBITDA margin, write-downs, and losses', () => {
    const driverCases: DcfDrivers[] = [
      baseDrivers,
      { ...baseDrivers, ebitMargin: undefined, ebitdaMargin: [0.25] },
      { ...baseDrivers, workingCapital: { dso: 45, dio: 30, dpo: 40, cogs: 0.6 } },
      { ...baseDrivers, workingCapital: { dso: 45, dio: 30, dpo: 40, cogs: 0.6, opening: 10 } },
      { ...baseDrivers, ebitMargin: [-0.1, -0.05, 0.05, 0.1, 0.15] },
    ];
    for (const d of driverCases) {
      const got = project(d);
      const exp = oracleProject(d);
      expect(got.length).toBe(exp.length);
      for (let k = 0; k < exp.length; k++) {
        expect(got[k].revenue).toBeCloseTo(exp[k].revenue, 8);
        expect(got[k].ebitda).toBeCloseTo(exp[k].ebitda, 8);
        expect(got[k].ebit).toBeCloseTo(exp[k].ebit, 8);
        expect(got[k].taxes).toBeCloseTo(exp[k].taxes, 8);
        expect(got[k].workingCapital).toBeCloseTo(exp[k].workingCapital, 8);
        expect(got[k].flow).toBeCloseTo(exp[k].flow, 8);
      }
    }

    // fromStatements: excludes writeDowns (10) from EBIT (30 - 5 = 25), excludes taxesPayable from NWC
    const stmt = fromStatements([makeYear({})], 0.25)[0];
    expect(stmt.ebit).toBe(25);
    expect(stmt.taxes).toBe(6.25);
    expect(stmt.workingCapital).toBe(2); // -(-4 -2 -1 +3 +1 +1) = +2
    expect(stmt.capex).toBe(8);
    expect(stmt.flow).toBeCloseTo(25 - 6.25 + 5 - 8 - 2, 10);
    expect(flowSteps(stmt).length).toBe(3);
  });

  it('matches valueDcf across stub periods, mid-year, growth TV, multiple TV, and blended TV', () => {
    const stubs = [1, 0.75, 0.5, 0.25];
    const mids = [false, true];
    const terminals = [
      { growth: 0.03 },
      { multiple: 10 },
      { growth: 0.03, multiple: 10 },
      { growth: 0.03, multiple: 10, use: 'growth' as const },
      { growth: 0.03, multiple: 10, use: 'multiple' as const },
    ];
    for (const stub of stubs) {
      for (const mid of mids) {
        for (const terminal of terminals) {
          const input: DcfInput = { forecast: baseDrivers, rate: 0.1, stub, mid, terminal };
          const got = valueDcf(input);
          const exp = oracleDcfEv(input);
          expect(got.forecastPresent).toBeCloseTo(exp.forecastPresent, 7);
          expect(got.terminalPresent).toBeCloseTo(exp.terminalPresent, 7);
          expect(got.ev).toBeCloseTo(exp.ev, 7);
        }
      }
    }

    const oneYearStub: DcfInput = {
      forecast: [100],
      rate: 0.1,
      stub: 0.25,
      mid: true,
      terminal: { growth: 0.02 },
    };
    const got1 = valueDcf(oneYearStub);
    const exp1 = oracleDcfEv(oneYearStub);
    expect(got1.forecastPresent).toBeCloseTo(exp1.forecastPresent, 7);
    expect(got1.terminalPresent).toBeCloseTo(exp1.terminalPresent, 7);
    expect(got1.ev).toBeCloseTo(exp1.ev, 7);
  });

  it('checks implied growth and implied multiple consistency under mid-year discounting and normalYear', () => {
    for (const mid of [false, true]) {
      for (const normal of [undefined, { margin: 0.22, da: 0.05, capex: 0.05, workingCapital: 0.08 }]) {
        const res = valueDcf({
          forecast: baseDrivers,
          rate: 0.1,
          mid,
          terminal: { growth: 0.03, multiple: 10, normal },
        });
        const gFromMult = res.byMultiple!.growth!;
        const recheckGrowth = valueDcf({
          forecast: baseDrivers,
          rate: 0.1,
          mid,
          terminal: { growth: gFromMult, normal },
        });
        expect(recheckGrowth.terminalPresent).toBeCloseTo(res.byMultiple!.present, 6);

        const mFromGrowth = res.byGrowth!.multiple!;
        const recheckMult = valueDcf({
          forecast: baseDrivers,
          rate: 0.1,
          mid,
          terminal: { multiple: mFromGrowth },
        });
        expect(recheckMult.terminalPresent).toBeCloseTo(res.byGrowth!.present, 6);
      }
    }
  });

  it('checks levered DCF, unlevered DCF (WACC), and APV agreement in steady state and with constant debt', () => {
    // 1. Constant-leverage steady state (Harris-Pringle: debt grows at g, shieldRate = ru)
    const g = 0.03, ru = 0.1, kd = 0.05, tax = 0.25, L = 0.4, fcf1 = 100;
    const vu = fcf1 / (ru - g);
    const vl = vu / (1 - (L * tax * kd) / (ru - g));
    const d0 = L * vl;
    const e0 = vl - d0;
    const ke = ru + (ru - kd) * (d0 / e0);
    const w = (e0 / vl) * ke + (d0 / vl) * kd * (1 - tax);

    const flows = [0, 1, 2, 3, 4].map((k) => fcf1 * Math.pow(1 + g, k));
    const debt = [0, 1, 2, 3, 4, 5].map((k) => d0 * Math.pow(1 + g, k));

    const uRes = valueDcf({ forecast: flows, rate: w, terminal: { growth: g }, claims: { debt: d0 } });
    const lRes = leveredDcf({ forecast: flows, tax, debt, interestRate: kd, growth: g, costOfEquity: ke });
    const aRes = apv({ forecast: flows, tax, debt, interestRate: kd, growth: g, unleveredCost: ru, shieldRate: ru, debtGrowth: g });

    expect(uRes.ev).toBeCloseTo(vl, 5);
    expect(aRes.ev).toBeCloseTo(vl, 5);
    expect(uRes.equity).toBeCloseTo(e0, 5);
    expect(aRes.equity).toBeCloseTo(e0, 5);
    expect(lRes.equity).toBeCloseTo(e0, 5);

    // 2. Constant perpetual debt (MM with taxes: PV(tax shield) = t * D)
    const mmApv = apv({
      forecast: [100, 100, 100, 100, 100],
      tax: 0.25,
      debt: [200],
      interestRate: 0.06,
      growth: 0,
      unleveredCost: 0.1,
    });
    expect(mmApv.unlevered.ev).toBeCloseTo(1000, 6);
    expect(mmApv.shieldValue).toBeCloseTo(50, 6); // 0.25 * 200
    expect(mmApv.ev).toBeCloseTo(1050, 6);
    expect(mmApv.equity).toBeCloseTo(850, 6);
  });

  it('checks stubOf, runDcf, warningsOf, dcfTable, breakdown, withVar, sensitivity, gridChart, tornado, tornadoChart', () => {
    expect(stubOf('2025-07-01', '2025-12-31')).toBeCloseTo(oracleDaysBetween('2025-07-01', '2025-12-31') / 365, 6);
    const input: DcfInput = { forecast: baseDrivers, rate: 0.1, terminal: { growth: 0.03, multiple: 10 } };
    const full = runDcf(input);
    expect(warningsOf(input, full)).toBeInstanceOf(Array);
    expect(dcfTable(full).type).toBe('table');
    const parts = breakdown(full);
    expect(parts.reduce((s, p) => s + p.value, 0)).toBeCloseTo(full.ev, 8);
    expect(withVar(input, 'rate', 0.12).rate).toBe(0.12);
    const g = sensitivity(input, 'rate', [0.09, 0.1, 0.11], 'terminalGrowth', [0.02, 0.03]);
    expect(g.at).toEqual([1, 1]);
    expect(gridChart(g).kind).toBe('heat');
    const t = tornado(input, [{ id: 'rate', from: 0.09, to: 0.11 }, { id: 'terminalGrowth', from: 0.02, to: 0.04 }]);
    expect(t.rows.length).toBe(2);
    expect(tornadoChart(t).kind).toBe('football');
    expect(working.futureValue(100, 0.1, 2).length).toBe(1);
  });

  // --- Real mistakes found in dcf.ts (marked it.fails until fixed) ---

  // Right behavior: for a 1-year forecast with stub < 1 and mid = true, Year 1 is discounted at t = stub / 2,
  // while perpetuity-growth terminal value is discounted at t = stub - 0.5. The prose must not claim they use the same factor.
  it.fails('runDcf prose does not say growth TV uses the last year mid-year factor when n = 1, stub < 1, mid = true', () => {
    const res = runDcf({ forecast: [100], rate: 0.1, stub: 0.5, mid: true, terminal: { growth: 0.03 } });
    // Year 1 mid-year t is 0.25, whereas growth TV t is 0.0 (different factors!)
    expect(res.years[0].t).toBeCloseTo(0.25, 9);
    expect(res.byGrowth!.t).toBeCloseTo(0, 9);
    const tvPvStep = res.steps.find((s) => s.label === 'Its value today')!;
    expect(tvPvStep.say).not.toMatch(/last year’s mid-year factor/i);
  });

  // Right behavior: negative terminal growth should format as "10% + 2%" (via plus([rate, -g], pct)), not "10% - -2%".
  it.fails('runDcf and leveredDcf do not print double-minus math when terminal growth is negative', () => {
    const r = runDcf({ forecast: [100, 100], rate: 0.1, terminal: { growth: -0.02 } });
    const tvStep = r.steps.find((s) => s.label === 'Terminal value, by growth')!;
    expect(tvStep.math).not.toContain('- -');

    const lr = leveredDcf({
      forecast: [100, 100],
      tax: 0.25,
      debt: [50],
      interestRate: 0.05,
      growth: -0.02,
      costOfEquity: 0.12,
    });
    const lTvStep = lr.steps.find((s) => s.label === 'Terminal value')!;
    expect(lTvStep.math).not.toContain('- -');
  });
});
