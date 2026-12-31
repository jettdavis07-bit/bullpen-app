/**
 * The years of a buyout, one after another: what the business earns, what lenders and the tax office take, and what is left to repay debt.
 * Nothing here depends on the price paid, only on the debt. No sentences are made here either, so a slider can run it on every move.
 */
import type { Rich } from '~/core/exercise';
import { sum } from '~/core/num';
import { amountOf, bear, isSenior, rateOf } from './debt';
import { costsOf, horizon, marginIn } from './entry';
import { inYear, type Covenant, type CovenantTest, type InterestLimit, type LboInput, type LoanInfo, type LoanYear, type Stats, type Tranche, type YearRow } from './types';

/** The cap on deducting interest, in a sentence or two each. */
export const LIMITS: Readonly<Record<InterestLimit, { name: string; say: Rich }>> = {
  none: { name: 'No limit', say: 'All interest comes off taxable income. Small companies are free of the limit, and most paper exercises leave it out.' },
  ebitda: { name: '30% of EBITDA', say: 'Section 163(j) lets a company deduct interest up to 30% of a tax version of EBITDA, plus any interest it earns, and the rest waits for later years. This is the rule for tax years that begin after 2024.' },
  ebit: { name: '30% of EBIT', say: 'From 2022 to 2024 the limit was 30% of a tax version of EBIT, which is tighter because depreciation comes off first. Older guides still teach it.' },
};
const LIMIT_SHARE = 0.3;
/** Losses from past years can wipe out at most this much of a year’s taxable income. */
export const LOSS_SHARE = 0.8;
/** Interest on average balances has settled when another pass moves it by less than a hundredth of a cent. */
const SETTLED = 1e-10, PASSES = 200;

interface Running {
  t: Tranche;
  senior: boolean;
  /** Borrowed so far. Required repayments are a share of it. */
  face: number;
  balance: number;
  /** The year at whose end it was taken out. Zero is the day of the deal. */
  since: number;
  fee: number;
  discount: number;
}
const start = (t: Tranche, face: number, since = 0): Running => ({ t, senior: isSenior(t), face, balance: face, since, ...costsOf(t, face) });
/** What repaying a loan costs on top of the loan, once it has run for so many years. */
export const callAt = (t: Pick<Tranche, 'call'>, age: number): number => (age >= 1 ? t.call?.[age - 1] ?? 0 : 0);
/** The part of a cost spread evenly over a loan’s term that falls in the year when it turns `age`. */
const spread = (r: Running, age: number): number => { const term = r.t.term ?? 7; return age < 1 ? 0 : Math.min(1, Math.max(0, term - age + 1)) / term; };

/** Every covenant is a statement about how much EBITDA it takes: to carry the debt, or to pay the bills that count. Headroom compares EBITDA with that. */
function covenant({ kind, limit: by }: Covenant, year: number, ebitda: number, stats: Stats, now: { debt: number; senior: number; interest: number; required: number; before: number }): CovenantTest {
  const limit = inYear(by, year), charges = now.interest + now.required;
  // Without interest or repayments there is nothing to cover, whatever goes into equipment
  const needed = kind === 'leverage' ? now.debt / limit : kind === 'senior' ? now.senior / limit : kind === 'coverage' ? limit * now.interest : charges > 1e-9 ? limit * charges + now.before : 0;
  return { kind, limit, actual: stats[kind], ok: needed <= 1e-9 || ebitda >= needed - 1e-9, headroom: ebitda > 0 ? 1 - needed / ebitda : null };
}

/** `drop` lets EBITDA come in lower in one year, by a part of it, with everything that follows from that. */
export function project(input: LboInput, drop?: { year: number; part: number }): { loans: LoanInfo[]; years: YearRow[] } {
  const { plan = {}, debt = [], minCash = 0, addOns = [], recap, covenants = [] } = input;
  const running = debt.map((t) => start(t, amountOf(t, input.ebitda))), extra = recap ? start(recap.loan, 0, recap.year) : null;
  if (extra) running.push(extra);
  const n = running.length, line = running.findIndex((r) => r.t.kind === 'revolver'), lineLimit = line < 0 ? 0 : running[line].t.limit ?? 0, first = sum(running.map((r) => r.balance));
  const loans: LoanInfo[] = running.map((r) => ({ id: r.t.id, name: r.t.name, kind: r.t.kind, senior: r.senior, face: r.face })), years: YearRow[] = [];
  const average = plan.interestOn === 'average', taxRate = plan.taxRate ?? 0.25, limit = plan.interestLimit ?? 'none', sweepShare = plan.sweep ?? 1, intangibles = plan.intangibles;
  /** What interest is charged on: the balance as the year opens, or halfway between that and how it ends. */
  const chargedOn = (opening: number, end: number): number => (average ? (opening + end) / 2 : opening);
  let own = input.revenue, lastRevenue = input.revenue, boughtRevenue = 0, boughtEbitda = 0, cash = minCash, putOff = 0, losses = 0, hole = 0;
  /** What each lender was due and has not been paid. */
  const late: number[] = new Array(n).fill(0);

  for (let year = 1; year <= horizon(input); year++) {
    // The business
    const growth = inYear(plan.growth, year), margin = marginIn(input, year), topUp: number[] = new Array(n).fill(0);
    let acquired = 0, acquisitions = 0;
    own *= 1 + growth; boughtRevenue *= 1 + growth; boughtEbitda *= 1 + growth;
    for (const a of addOns) {
      if (a.year !== year) continue;
      const revenue = a.revenue ?? (a.ebitda * input.revenue) / input.ebitda;
      acquired += revenue; boughtRevenue += revenue; boughtEbitda += a.ebitda + (a.synergies ?? 0);
      acquisitions += a.multiple * a.ebitda * (1 + (a.fees ?? 0));
      if (a.borrow) { const i = running.findIndex((r) => r.t.id === a.borrow!.loan), more = a.borrow.turns * a.ebitda; topUp[i] += more; running[i].face += more; }
    }
    const revenue = own + boughtRevenue, ebitda = (own * margin + boughtEbitda) * (drop?.year === year ? 1 - drop.part : 1), managementFee = inYear(plan.managementFee, year);
    const depreciation = inYear(plan.depreciation, year) * revenue, capex = inYear(plan.capex, year) * revenue, workingCapital = inYear(plan.workingCapital, year) * (revenue - lastRevenue - acquired);
    const amortization = intangibles ? (intangibles.amount / intangibles.years) * Math.min(1, Math.max(0, intangibles.years - year + 1)) : 0, taxAmortization = intangibles?.deductible ? amortization : 0;

    // The loans, before anybody knows how much spare cash there is
    const base = inYear(plan.baseRate, year, 0.04), cashRate = inYear(plan.cashRate, year), borrowed = sum(topUp);
    const opening = running.map((r, i) => r.balance + topUp[i]), rates = running.map((r) => rateOf(r.t.rate, base)), calls = running.map((r) => callAt(r.t, year - r.since)), pik = running.map((r, i) => (r.t.pik ?? 0) * opening[i]);
    const required = running.map((r, i) => (i === line || year <= r.since ? 0 : Math.min(opening[i], inYear(r.t.repay, year - r.since) * r.face)));
    const pikTotal = sum(pik), requiredTotal = sum(required), feePart = sum(running.map((r) => r.fee * spread(r, year - r.since))), discountPart = sum(running.map((r) => r.discount * spread(r, year - r.since)));
    const spareBefore = cash - minCash, others = borrowed - acquisitions - requiredTotal;

    // Interest decides how much cash there is to repay debt. On average balances the repayment also decides the interest, so go round until neither moves.
    const circular = average || running.some((r, i) => r.t.sweep && calls[i] > 0), guesses: number[] = [], swept: number[] = new Array(n).fill(0);
    let end = opening, endCash = cash, drawn = 0, short = 0, premium = 0, settling = { interest: Infinity, income: 0, premium: 0 };
    let onLoans: number[], unused: number, interest: number, income: number, subject = 0, deducted = 0, taxable = 0, usedLosses = 0, tax = 0, freeCash = 0;
    for (;;) {
      onLoans = opening.map((x, i) => rates[i] * chargedOn(x, end[i]));
      unused = line < 0 ? 0 : (running[line].t.unusedFee ?? 0) * Math.max(0, lineLimit - chargedOn(opening[line], end[line]));
      interest = sum(onLoans) + unused; income = cashRate * Math.max(0, chargedOn(cash, endCash));
      guesses.push(interest);
      if (Math.abs(interest - settling.interest) + Math.abs(income - settling.income) + Math.abs(premium - settling.premium) < SETTLED || guesses.length > PASSES) break;
      settling = { interest, income, premium };

      const beforeInterest = ebitda - managementFee - depreciation - taxAmortization - unused - feePart;
      subject = sum(onLoans) + pikTotal + discountPart + premium;
      const cap = limit === 'none' ? Infinity : LIMIT_SHARE * Math.max(0, beforeInterest + (limit === 'ebitda' ? depreciation + taxAmortization : 0)) + income;
      deducted = Math.min(subject + putOff, cap); taxable = beforeInterest + income - deducted;
      usedLosses = taxable > 0 ? Math.min(losses, LOSS_SHARE * taxable) : 0; tax = taxRate * Math.max(0, taxable - usedLosses);
      freeCash = ebitda - managementFee - interest + income - tax - capex - workingCapital;

      const left = spareBefore + freeCash + others;
      swept.fill(0); premium = 0;
      drawn = left < 0 && line >= 0 ? Math.min(-left, Math.max(0, lineLimit - opening[line])) : 0; short = Math.max(0, -left - drawn);
      if (left > 0 && line >= 0) swept[line] = Math.min(left, opening[line]);
      // Part of a sweep counts this year’s spare cash only: what lenders let the company keep last year stays kept
      const after = Math.max(0, left - sum(swept));
      let spare = sweepShare >= 1 ? after : sweepShare * Math.max(0, after - Math.max(0, spareBefore));
      for (let i = 0; i < n; i++) {
        if (i === line || !running[i].t.sweep) continue;
        swept[i] = Math.min(opening[i] - required[i], spare / (1 + calls[i]));
        premium += swept[i] * calls[i]; spare -= swept[i] * (1 + calls[i]);
      }
      end = opening.map((x, i) => x - required[i] - swept[i] + (i === line ? drawn : 0)); endCash = cash + freeCash + others + drawn - sum(swept) - premium;
      if (!circular) break;
    }

    // The books
    putOff += subject - deducted; losses += Math.max(0, -taxable) - usedLosses;
    const ebit = ebitda - managementFee - depreciation - amortization, feeCost = feePart + discountPart, preTax = ebit - interest - pikTotal - feeCost - premium + income, bookTax = taxRate * preTax;
    const rows: LoanYear[] = running.map((r, i) => {
      const closing = end[i] + pik[i], row: LoanYear = { opening: r.balance, added: topUp[i] + (i === line ? drawn : 0), pik: pik[i], required: required[i], swept: swept[i], closing: closing < 1e-9 ? 0 : closing, interest: onLoans[i], unused: i === line ? unused : 0, premium: swept[i] * calls[i], late: 0 };
      r.balance = row.closing;
      return row;
    });
    cash = endCash;
    let total = sum(running.map((r) => r.balance)), paidOut: YearRow['recap'] = null;
    if (extra && year === extra.since) {
      const more = Math.max(0, recap!.leverage * ebitda - total), { fee, discount } = costsOf(extra.t, more), filled = Math.min(short, Math.max(0, more - fee - discount));
      Object.assign(extra, { face: more, balance: more, fee, discount });
      rows[n - 1] = { ...rows[n - 1], added: more, closing: more };
      // No lender pays for a dividend while the bills of the year are still open
      paidOut = { borrowed: more, fees: fee + discount, filled, dividend: more - fee - discount - filled };
      total += more; cash += filled; short -= filled;
    }

    // When the cash is gone, the people the business cannot run without are paid first, and lenders wait, whoever is last in line longest. When cash comes back, lenders are the first to be paid what is late
    const deeper = Math.max(0, -cash) - hole; hole += deeper;
    if (deeper > 0) bear(deeper, rows.map((r) => r.interest + r.unused + r.required), running.map((r) => r.t)).forEach((x, i) => { late[i] += x; });
    else if (deeper < 0) { const still = bear(sum(late) + deeper, late, running.map((r) => r.t)); still.forEach((x, i) => { late[i] = x; }); }
    rows.forEach((r, i) => { r.late = late[i]; });

    // What lenders look at
    const senior = sum(running.map((r) => (r.senior ? r.balance : 0))), over = (top: number, bottom: number): number | null => (bottom > 1e-9 ? top / bottom : null);
    const stats: Stats = {
      leverage: over(total, ebitda), senior: over(senior, ebitda), net: over(total - cash, ebitda), coverage: over(ebitda, interest), afterCapex: over(ebitda - capex, interest),
      fixedCharge: over(ebitda - capex - tax, interest + requiredTotal), repaid: first > 0 ? 1 - total / first : 0,
    };
    years.push({
      year, revenue, growth: revenue / lastRevenue - 1, ebitda, margin: ebitda / revenue, bought: { revenue: boughtRevenue, ebitda: boughtEbitda }, managementFee, depreciation, amortization, ebit,
      interest, pik: pikTotal, feeCost, premium, interestIncome: income, preTax, tax, deferredTax: bookTax - tax, netIncome: preTax - bookTax,
      capex, workingCapital, freeCash, acquisitions, borrowed, required: requiredTotal, swept: sum(swept), drawn, recap: paidOut, cash, short, debt: total, loans: rows, stats,
      tests: covenants.map((c) => covenant(c, year, ebitda, stats, { debt: total, senior, interest, required: requiredTotal, before: capex + tax })), deducted, putOff, losses, guesses,
    });
    lastRevenue = revenue;
  }
  return { loans, years };
}
