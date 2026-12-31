/**
 * A blind check of the buyout engine. The model in here was written from the comments on the types, before the source was opened. It keeps a
 * full balance sheet that has to balance every year, and it finds circular interest by halving, where the engine goes round and round.
 * What came out of it is in docs/reviews/r12-claude-lbo.md. The tests at the end are the mistakes that were there on the day of the check. All
 * of them have been put right. Three rules of the engine changed with that, and the model in here changed with them: who is paid when a sale
 * brings in too little, the fee on an undrawn revolver as part of what its lender gets, and old losses as a reason of their own in the pencil
 * version.
 */
import { describe, expect, it } from 'vitest';
import { KNOBS, lenders, paperLbo, runLbo, sensitivity, solveEntry, solveFor, solveLeverage, valueBridge, warnings } from '~/finance/lbo';
import type { AddOn, BridgeId, ByYear, Covenant, DebtKind, KnobId, LboInput, LboResult, Tranche, WarningId } from '~/finance/lbo';

// ------------------------------------------------------------------------------------------------ small helpers

function total(xs: readonly number[]): number { let t = 0; for (const x of xs) t += x; return t; }
/** What a list by year says for one year. The last number carries on. */
function by(x: ByYear | undefined, year: number, other: number): number {
  if (x === undefined) return other;
  if (typeof x === 'number') return x;
  return x.length === 0 ? other : x[Math.min(year, x.length) - 1];
}
/** Equal to a ten-thousandth of a cent, or to one part in a million when the numbers are large. */
function near(a: number | null, b: number | null, tol = 1e-6): boolean { return a === null || b === null ? a === b : Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)); }
/** The same random numbers every time. */
function dice(seed: number) {
  let a = seed >>> 0;
  const next = (): number => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, between: (lo: number, hi: number): number => lo + (hi - lo) * next(), pick: <T,>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)], chance: (p: number): boolean => next() < p };
}
type Dice = ReturnType<typeof dice>;

/** Terms written out here, so that a new default in the engine cannot move an answer in this file. */
const TERMS: Record<DebtKind, Omit<Tranche, 'id' | 'kind'>> = {
  revolver: { name: 'Revolver', rate: { spread: 0.03 }, unusedFee: 0.005, fee: 0.02, term: 5 },
  termA: { name: 'Term loan A', rate: { spread: 0.03 }, repay: [0.05, 0.1, 0.15, 0.2, 0.25, 0.25], sweep: true, fee: 0.02, term: 6 },
  termB: { name: 'Term loan B', rate: { spread: 0.04 }, repay: 0.01, sweep: true, fee: 0.02, term: 7 },
  unitranche: { name: 'Unitranche', rate: { spread: 0.055 }, repay: 0.01, sweep: true, fee: 0.025, term: 6 },
  secondLien: { name: 'Second lien loan', rate: { spread: 0.075 }, call: [0.02, 0.01], fee: 0.025, term: 8 },
  seniorNotes: { name: 'Senior notes', rate: 0.08, call: [0.09, 0.065, 0.04, 0.02], fee: 0.025, term: 8 },
  subNotes: { name: 'Subordinated notes', rate: 0.1, call: [0.14, 0.095, 0.05, 0.025], fee: 0.025, term: 8 },
  mezzanine: { name: 'Mezzanine debt', rate: 0.08, pik: 0.04, call: [0.03, 0.02, 0.01], fee: 0.025, term: 8 },
  sellerNote: { name: 'Seller note', rate: 0.06, term: 6 },
};
const SENIOR: readonly DebtKind[] = ['revolver', 'termA', 'termB', 'unitranche', 'secondLien', 'seniorNotes'];
const lend = (kind: DebtKind, terms: Partial<Tranche> = {}): Tranche => ({ id: kind, kind, ...TERMS[kind], ...terms });

// ------------------------------------------------------------------------------------------------ my own buyout

interface Loan { t: Tranche; /** Everything ever lent on it, except what a revolver draws. */ face: number; owed: number; /** The year at whose end it was taken out. */ since: number; fee: number; oid: number }
interface LoanRow { opening: number; added: number; pik: number; required: number; swept: number; closing: number; interest: number; unused: number; premium: number; /** Drawn on a revolver, topped up for an add-on. */ drawn: number; topUp: number }
const LINES = [
  'revenue', 'ebitda', 'managementFee', 'depreciation', 'amortization', 'ebit', 'interest', 'pik', 'feeCost', 'premium', 'interestIncome', 'preTax', 'tax', 'deferredTax', 'netIncome', 'capex', 'workingCapital', 'freeCash',
  'acquisitions', 'borrowed', 'required', 'swept', 'drawn', 'cash', 'short', 'debt', 'losses', 'putOff', 'deducted',
] as const;
interface Row extends Record<(typeof LINES)[number], number> { year: number; /** Without the add-ons. */ own: { revenue: number; ebitda: number }; recap: { borrowed: number; fees: number; filled: number; dividend: number } | null; loans: LoanRow[]; /** Assets less everything with a claim on them. */ gap: number }

/** The day of the deal. */
function begin(d: LboInput) {
  let shares = 0, oldDebt = 0, oldCash = 0;
  if (typeof d.price === 'number') shares = d.price * d.ebitda;
  else { shares = d.price.share * (1 + d.price.premium) * d.price.shares; oldDebt = d.price.debt; oldCash = d.price.cash; }
  const ev = shares + oldDebt - oldCash, min = d.minCash ?? 0, loans: Loan[] = [];
  let face = 0, fees = 0, oid = 0;
  for (const t of d.debt ?? []) {
    const lent = t.amount ?? (t.turns ?? 0) * d.ebitda;
    const l: Loan = { t, face: lent, owed: lent, since: 0, fee: (t.fee ?? 0) * (t.kind === 'revolver' ? t.limit ?? 0 : lent), oid: (t.discount ?? 0) * lent };
    loans.push(l); face += l.face; fees += l.fee; oid += l.oid;
  }
  const deal = (d.dealFees ?? 0) * ev, uses = shares + oldDebt + min + deal + fees + oid, rollover = d.rollover ?? 0;
  return { ev, shares, oldDebt, oldCash, min, loans, face, fees, oid, deal, uses, rollover, sponsor: uses - face - oldCash - rollover };
}

/** The years 1 to `n`. An exit in the year of a recap goes ahead without it, so `recapLast` can leave that one out. */
function live(d: LboInput, n: number, recapLast = true): { rows: Row[]; loans: Loan[] } {
  const day = begin(d), p = d.plan ?? {}, taxRate = p.taxRate ?? 0.25, oldMargin = d.ebitda / d.revenue, loans = day.loans, rows: Row[] = [];
  const line = loans.findIndex((l) => l.t.kind === 'revolver'), room = line < 0 ? 0 : loans[line].t.limit ?? 0, average = p.interestOn === 'average', share = p.sweep ?? 1;
  const stockDeal = p.intangibles !== undefined && !p.intangibles.deductible;
  // Fixed assets and working capital can stand at any amount on day one, because only what changes matters. Goodwill makes the first day balance.
  const books = { cash: day.min, workingCapital: 50, assets: 200, intangibles: p.intangibles?.amount ?? 0, goodwill: 0, costs: day.fees + day.oid, deferredOwed: stockDeal ? taxRate * (p.intangibles?.amount ?? 0) : 0, deferredHeld: 0, equity: day.sponsor + day.rollover - day.deal };
  books.goodwill = day.ev - (books.workingCapital + books.assets + books.intangibles - books.deferredOwed);
  const bought: { revenue: number; ebitda: number }[] = [];
  let own = d.revenue, before = d.revenue, losses = 0, putOff = 0;

  for (let year = 1; year <= n; year += 1) {
    const growth = by(p.growth, year, 0), opening = loans.map((l) => l.owed), topUp = loans.map(() => 0);
    own *= 1 + growth;
    for (const b of bought) { b.revenue *= 1 + growth; b.ebitda *= 1 + growth; }
    let paid = 0, borrowed = 0, newRevenue = 0;
    for (const a of d.addOns ?? []) {
      if (a.year !== year) continue;
      const revenue = a.revenue ?? a.ebitda / oldMargin;
      bought.push({ revenue, ebitda: a.ebitda + (a.synergies ?? 0) });
      newRevenue += revenue; paid += a.multiple * a.ebitda * (1 + (a.fees ?? 0));
      if (a.borrow) { const id = a.borrow.loan, k = loans.findIndex((l) => l.t.id === id), more = a.borrow.turns * a.ebitda; topUp[k] += more; loans[k].face += more; borrowed += more; }
    }
    const ownEbitda = own * by(p.margin, year, oldMargin), revenue = own + total(bought.map((b) => b.revenue)), ebitda = ownEbitda + total(bought.map((b) => b.ebitda));
    const managementFee = by(p.managementFee, year, 0), depreciation = revenue * by(p.depreciation, year, 0), capex = revenue * by(p.capex, year, 0), workingCapital = by(p.workingCapital, year, 0) * (revenue - before - newRevenue);
    const amortization = p.intangibles ? Math.min(p.intangibles.amount / p.intangibles.years, books.intangibles) : 0, base = by(p.baseRate, year, 0.04), cashRate = by(p.cashRate, year, 0);

    // The loans
    const start = loans.map((l, i) => opening[i] + topUp[i]), pik = loans.map((l, i) => (l.t.pik ?? 0) * start[i]), callOf = (l: Loan): number => (l.t.kind === 'revolver' ? 0 : l.t.call?.[year - l.since - 1] ?? 0);
    const rates = loans.map(({ t }) => (typeof t.rate === 'number' ? t.rate : Math.max(base, t.rate.floor ?? 0) + t.rate.spread));
    const required = loans.map((l, i) => (i === line ? 0 : Math.min(by(l.t.repay, year - l.since, 0) * l.face, start[i])));
    let fees = 0, discounts = 0;
    for (const l of loans) { const term = l.t.term ?? 7, part = Math.min(1, Math.max(0, term - (year - l.since) + 1)) / term; fees += l.fee * part; discounts += l.oid * part; }

    /** Everything that follows once somebody says what interest and tax come to, less what cash earns. */
    const follow = (guess: number) => {
      const swept = loans.map(() => 0);
      let drawn = 0, left = books.cash + ebitda - managementFee - capex - workingCapital - guess - paid + borrowed - total(required);
      if (left < day.min) { if (line >= 0) { drawn = Math.min(day.min - left, Math.max(0, room - start[line])); left += drawn; } }
      else {
        let spare = left - day.min;
        if (line >= 0) { swept[line] = Math.min(start[line], spare); spare -= swept[line]; left -= swept[line]; }
        // Lenders who take part of a sweep take part of this year’s cash. What the company was allowed to keep before stays with it.
        let pot = share >= 1 ? spare : share * Math.max(0, spare - Math.max(0, books.cash - day.min));
        for (let i = 0; i < loans.length; i += 1) {
          if (i === line || !loans[i].t.sweep) continue;
          const each = 1 + callOf(loans[i]);
          swept[i] = Math.min(start[i] - required[i], pot / each); pot -= swept[i] * each; left -= swept[i] * each;
        }
      }
      const premium = total(loans.map((l, i) => swept[i] * callOf(l))), end = start.map((x, i) => x - required[i] - swept[i] + (i === line ? drawn : 0)), on = (a: number, b: number): number => (average ? (a + b) / 2 : a);
      const interest = start.map((x, i) => rates[i] * on(x, end[i])), unused = line < 0 ? 0 : (loans[line].t.unusedFee ?? 0) * Math.max(0, room - on(start[line], end[line])), income = cashRate * Math.max(0, on(books.cash, left));
      // The tax return. Fees for a promise and for arranging a loan are not interest. A discount and a premium for paying early are.
      const operating = ebitda - managementFee - unused - fees, off = depreciation + (stockDeal ? 0 : amortization), wants = total(interest) + total(pik) + discounts + premium + putOff;
      const most = p.interestLimit === 'ebitda' || p.interestLimit === 'ebit' ? 0.3 * Math.max(0, p.interestLimit === 'ebit' ? operating - off : operating) + income : Infinity;
      const deducted = Math.min(wants, most), taxable = operating - off + income - deducted, used = taxable > 0 ? Math.min(losses, 0.8 * taxable) : 0;
      return { swept, drawn, left, premium, end, interest, unused, income, wants, deducted, taxable, used, tax: taxRate * Math.max(0, taxable - used) };
    };
    // More interest leaves less cash, less is repaid, and that means more interest again. The answer is where the guess comes out as itself.
    let lo = -1e6, hi = 1e6;
    for (let i = 0; i < 120; i += 1) { const mid = (lo + hi) / 2, f = follow(mid); if (total(f.interest) + f.unused + f.tax - f.income > mid) lo = mid; else hi = mid; }
    const f = follow((lo + hi) / 2), interest = total(f.interest) + f.unused, ebit = ebitda - managementFee - depreciation - amortization, feeCost = fees + discounts, preTax = ebit - interest - total(pik) - feeCost - f.premium + f.income;
    losses += Math.max(0, -f.taxable) - f.used; putOff = f.wants - f.deducted;

    // The books
    const deferredOwed = stockDeal ? taxRate * (books.intangibles - amortization) : 0, deferredHeld = taxRate * (losses + putOff), deferredTax = deferredOwed - books.deferredOwed - (deferredHeld - books.deferredHeld), netIncome = preTax - f.tax - deferredTax;
    books.cash = f.left; books.workingCapital += workingCapital; books.assets += capex - depreciation; books.intangibles -= amortization; books.goodwill += paid; books.costs -= feeCost; books.deferredOwed = deferredOwed; books.deferredHeld = deferredHeld; books.equity += netIncome;
    const row: Row = {
      year, revenue, ebitda, own: { revenue: own, ebitda: ownEbitda }, managementFee, depreciation, amortization, ebit, interest, pik: total(pik), feeCost, premium: f.premium, interestIncome: f.income, preTax, tax: f.tax, deferredTax, netIncome, capex, workingCapital,
      freeCash: ebitda - managementFee - interest + f.income - f.tax - capex - workingCapital, acquisitions: paid, borrowed, required: total(required), swept: total(f.swept), drawn: f.drawn, recap: null, cash: f.left, short: Math.max(0, day.min - f.left), debt: 0, losses, putOff, deducted: f.deducted, gap: 0,
      loans: loans.map((l, i) => ({ opening: opening[i], added: topUp[i] + (i === line ? f.drawn : 0), pik: pik[i], required: required[i], swept: f.swept[i], closing: f.end[i] + pik[i], interest: f.interest[i], unused: i === line ? f.unused : 0, premium: f.swept[i] * callOf(l), drawn: i === line ? f.drawn : 0, topUp: topUp[i] })),
    };
    loans.forEach((l, i) => { l.owed = row.loans[i].closing; });
    if (d.recap && d.recap.year === year && (recapLast || year < n)) {
      const t: Tranche = d.recap.loan, more = Math.max(0, d.recap.leverage * ebitda - total(loans.map((l) => l.owed))), fee = (t.fee ?? 0) * more, oid = (t.discount ?? 0) * more;
      loans.push({ t, face: more, owed: more, since: year, fee, oid });
      // The new money first brings cash back to its minimum, and only the rest goes to the owners
      const kept = Math.min(more - fee - oid, Math.max(0, day.min - books.cash)), out = more - fee - oid - kept;
      row.recap = { borrowed: more, fees: fee + oid, filled: kept, dividend: out };
      books.cash += kept; row.cash = books.cash; row.short = Math.max(0, day.min - books.cash);
      books.costs += fee + oid; books.equity -= out;
    }
    row.debt = total(loans.map((l) => l.owed));
    row.gap = books.cash + books.workingCapital + books.assets + books.intangibles + books.goodwill + books.costs + books.deferredHeld - row.debt - books.deferredOwed - books.equity;
    rows.push(row);
    before = revenue;
  }
  return { rows, loans };
}

/** A sale at the end of year `k`. */
function leave(d: LboInput, k: number, multiple: number) {
  const day = begin(d), { rows, loans } = live(d, k, false), last = rows[k - 1], ev = Math.max(0, multiple * last.ebitda), fees = (d.exit?.fees ?? 0) * ev;
  // A lender is paid out of what is left after tax and spending. In a year when that is too little, whoever is paid last goes without first. When cash comes back, the first in line catches up first
  const isSenior = (l: Loan): boolean => l.t.senior ?? SENIOR.includes(l.t.kind), queue = [...loans.keys()].filter((i) => isSenior(loans[i])).concat([...loans.keys()].filter((i) => !isSenior(loans[i]))), wait = loans.map(() => 0), waits: number[][] = [];
  let dry = 0;
  for (const y of rows) {
    let change = Math.max(0, -y.cash) - dry; dry += change;
    if (change > 0) for (const i of [...queue].reverse()) { const l = y.loans[i], x = l ? Math.min(change, l.interest + l.unused + l.required) : 0; wait[i] += x; change -= x; }
    else for (const i of queue) { const x = Math.min(-change, wait[i]); wait[i] -= x; change += x; }
    waits.push([...wait]);
  }
  const due = loans.map((l, i) => l.owed + wait[i]), call = loans.map((l) => l.owed * (l.t.kind === 'revolver' ? 0 : l.t.call?.[k - l.since - 1] ?? 0)), owed = total(loans.map((l) => l.owed));
  // The loans are paid first, senior ones before the rest and each in the order of the list. The premiums come next in the same order, then the bills of years when cash ran out
  let purse = ev - fees + Math.max(0, last.cash);
  const got = loans.map(() => 0), early = loans.map(() => 0), bills = Math.max(0, -last.cash) - total(wait), gives = loans.map((l) => (l.face > 0 ? l.t.warrants ?? 0 : 0));
  for (const [claims, paid] of [[due, got], [call, early]]) for (const senior of [true, false]) loans.forEach((l, i) => { if ((l.t.senior ?? SENIOR.includes(l.t.kind)) === senior) { paid[i] = Math.min(claims[i], purse); purse -= paid[i]; } });
  const premium = total(early), settled = Math.min(bills, purse), equity = purse - settled;
  const warrantShare = total(gives), warrants = warrantShare * equity, rest = equity - warrants, into = day.sponsor + day.rollover;
  const dividends = rows.map((y) => y.recap?.dividend ?? 0), paid = total(dividends), part = into === 0 ? 0 : day.sponsor / into;
  // Options by counting shares: a thousand for the owners, the options on top, and what their holders would pay buys shares back at the price of the sale
  const o = d.management?.options;
  let options = 0;
  if (o && o.share > 0) {
    const extra = (o.share / (1 - o.share)) * 1000, strike = Math.max(0, (o.strike ?? 1) * into - paid) / 1000;
    let lo = 0, hi = rest / 1000 + 1;
    for (let i = 0; i < 120; i += 1) { const price = (lo + hi) / 2, added = price > strike ? extra * (1 - strike / price) : 0; if (price * (1000 + added) > rest) hi = price; else lo = price; }
    options = Math.max(0, extra * ((lo + hi) / 2 - strike));
  }
  const owners = rest - options, before = owners * part, steps = [...(d.management?.ratchet ?? [])].sort((a, b) => a.above - b.above);
  let ratchet = 0;
  steps.forEach((s, i) => { const from = s.above * day.sponsor, to = i + 1 < steps.length ? steps[i + 1].above * day.sponsor : Infinity; ratchet += s.share * Math.max(0, Math.min(before + paid * part, to) - from); });
  ratchet = Math.min(ratchet, before);
  const flows = [-day.sponsor, ...dividends.map((x) => x * part)];
  flows[k] += before - ratchet;
  const banks = loans.map((l, i) => {
    const f = new Array<number>(k + 1).fill(0);
    let lent = l.since === 0 ? begin(d).loans[i].face - l.oid : l.face - l.oid, back = got[i] + early[i] + gives[i] * equity;
    f[l.since] -= lent; f[k] += back;
    for (const y of rows) {
      if (y.year <= l.since) continue;
      const r = y.loans[i], home = r.interest + r.unused + r.required + r.swept + r.premium - waits[y.year - 1][i] + (waits[y.year - 2]?.[i] ?? 0);
      f[y.year - 1] -= r.topUp; f[y.year] += home - r.drawn; lent += r.topUp + r.drawn; back += home;
    }
    return { id: l.t.id, lent, back, lost: due[i] - got[i], flows: f };
  });
  return { ev, fees, owed, premium, cash: last.cash, equity, lost: total(due) - total(got), unpaid: bills - settled, warrants, options, ratchet, rollover: owners * (1 - part), sponsor: before - ratchet, flows, back: total(flows) + day.sponsor, banks, rows, day };
}
/** What flows are worth today at a rate. */
const worthAt = (flows: readonly number[], rate: number): number => total(flows.map((x, i) => x / (1 + rate) ** i));
/** The one rate at which money put in on day one and never again comes to nothing, by halving. */
function irrOf(flows: readonly number[]): number {
  if (total(flows.slice(1)) <= 1e-9) return -1;
  let lo = -1 + 1e-9, hi = 1e6;
  for (let i = 0; i < 200; i += 1) { const mid = (lo + hi) / 2; if (worthAt(flows, mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

// ------------------------------------------------------------------------------------------------ random deals

interface Mix { limit?: boolean; addOns?: boolean; recap?: boolean; losses?: boolean; managers?: boolean; short?: boolean; long?: boolean }
const grain = (x: number, to: number): number => Math.round(x / to) * to;
function invent(r: Dice, mix: Mix = {}): LboInput {
  const revenue = grain(r.between(100, 2000), 10), ebitda = Math.max(5, grain(revenue * r.between(0.08, 0.4), 1)), margin = ebitda / revenue, debt: Tranche[] = [];
  const term = (): number => (mix.short ? r.pick([2.5, 3, 4, 5, 6]) : 10), turns = (lo: number, hi: number): number => grain(r.between(lo, hi), 0.25);
  if (r.chance(0.5)) debt.push(lend('revolver', { amount: r.chance(0.5) ? 0 : grain(r.between(0, 0.4) * ebitda, 1), limit: grain(r.between(0.5, 1.5) * ebitda, 1), unusedFee: r.pick([0, 0.005]), term: term() }));
  if (r.chance(0.4)) debt.push(lend('termA', { turns: turns(0.5, 2), sweep: r.chance(0.7), term: term() }));
  if (r.chance(0.8)) debt.push(lend('termB', { turns: turns(1, 4), rate: { spread: r.between(0.02, 0.05), floor: r.pick([0, 0.03, 0.05]) }, discount: r.pick([0, 0.01, 0.02]), sweep: r.chance(0.8), term: term(), call: r.pick([[], [0.01], [0.02, 0.01]]) }));
  if (r.chance(0.3)) debt.push(lend('secondLien', { turns: turns(0.5, 1.5), sweep: r.chance(0.5), term: term() }));
  if (r.chance(0.5)) debt.push(lend('seniorNotes', { turns: turns(0.5, 2), sweep: r.chance(0.3), term: term() }));
  if (r.chance(0.4)) debt.push(lend('mezzanine', { turns: turns(0.5, 1.5), pik: r.pick([0.02, 0.04, 0.12]), warrants: mix.managers ? r.pick([0, 0.02, 0.05]) : 0, sweep: r.chance(0.3), term: term() }));
  if (r.chance(0.3)) debt.push(lend('sellerNote', { turns: turns(0.25, 1), pik: r.pick([0, 0.05]), rate: r.pick([0, 0.06]), term: term() }));
  const multiple = r.between(6, 14), many = (lo: number, hi: number): ByYear => (r.chance(0.5) ? r.between(lo, hi) : Array.from({ length: r.pick([1, 3, 5, 8]) }, () => r.between(lo, hi))), addOns: AddOn[] = [];
  const price = r.chance(0.25) ? { share: 20, premium: r.pick([0, 0.2, 0.35, -0.05]), shares: (multiple * ebitda) / 24, debt: grain(r.between(0, 2) * ebitda, 1), cash: grain(r.between(0, 1) * ebitda, 1) } : multiple;
  if (mix.addOns) {
    const first = debt.find((t) => t.kind !== 'revolver'), times = r.pick([1, 2]);
    for (let i = 0; i < times; i += 1) {
      const e = Math.max(1, grain(r.between(0.05, 0.3) * ebitda, 0.5));
      addOns.push({ year: r.pick([1, 2, 3, 4, 5]), ebitda: e, multiple: r.between(4, 9), revenue: r.chance(0.5) ? e / r.between(0.1, 0.3) : undefined, synergies: r.pick([0, e * 0.2]), fees: r.pick([0, 0.02]), borrow: first && r.chance(0.5) ? { loan: first.id, turns: r.between(1, 4) } : undefined });
    }
  }
  const covenants: Covenant[] = r.chance(0.5) ? [{ kind: 'leverage', limit: many(4, 8) }, { kind: 'senior', limit: r.between(3, 6) }, { kind: 'coverage', limit: r.between(1.2, 2.5) }, { kind: 'fixedCharge', limit: r.between(1, 1.4) }] : [];
  return {
    revenue, ebitda, price, debt, covenants, addOns, minCash: r.pick([0, 0, grain(r.between(0, 0.5) * ebitda, 1)]), dealFees: r.pick([0, 0.01, 0.02, 0.035]), rollover: r.chance(0.4) ? grain(r.between(0, 1) * ebitda, 1) : undefined,
    plan: {
      years: mix.long ? 30 : r.pick([5, 7, 10]), growth: mix.long ? r.between(-0.03, 0.06) : many(-0.05, 0.15), margin: mix.losses ? [r.between(-0.1, 0.05), r.between(-0.05, 0.1), r.between(0.1, 0.4)] : r.chance(0.5) ? undefined : many(margin * 0.9, margin * 1.2),
      capex: many(0.01, 0.06), depreciation: many(0.01, 0.06), workingCapital: r.pick([0, 0.1, 0.2]), intangibles: r.chance(0.4) ? { amount: grain(r.between(0.5, 3) * ebitda, 1), years: r.pick([3, 5, 7.5, 15]), deductible: r.chance(0.4) } : undefined,
      managementFee: r.chance(0.3) ? r.between(0, 0.03) * ebitda : undefined, taxRate: r.pick([undefined, 0.21, 0.25, 0.3, 0]), baseRate: many(0.01, 0.07), cashRate: r.pick([undefined, 0.02, 0.04]),
      interestOn: r.pick(['opening', 'average', undefined] as const), interestLimit: mix.limit ? r.pick(['ebitda', 'ebit'] as const) : r.pick(['none', undefined] as const), sweep: r.pick([undefined, 1, 0.5, 0.75, 0]),
    },
    exit: { year: r.pick([1, 2, 3, 4, 5]), multiple: r.chance(0.5) ? undefined : r.between(5, 14), fees: r.pick([undefined, 0, 0.01, 0.02]) },
    recap: mix.recap ? { year: r.pick([2, 3, 4]), leverage: r.between(3, 6), loan: { ...lend(r.pick(['termA', 'termB'] as const)), id: 'recap', name: 'Recap loan', fee: r.pick([0, 0.02]), discount: r.pick([0, 0.01]), sweep: r.chance(0.7), term: 10, call: r.pick([[], [0.02, 0.01]]) } } : undefined,
    management: mix.managers ? { options: r.chance(0.7) ? { share: r.between(0.02, 0.15), strike: r.pick([undefined, 1, 1.5, 0.5]) } : undefined, ratchet: r.chance(0.5) ? r.pick([[{ above: 2, share: 0.1 }], [{ above: 2.5, share: 0.2 }, { above: 1.5, share: 0.1 }]]) : undefined } : undefined,
  };
}
/** Everything that is off, in words. A test shows the first few. */
function book() { const said: string[] = []; return { said, same: (what: string, a: number | null, b: number | null, tol?: number): void => { if (!near(a, b, tol)) said.push(`${what}: engine ${a}, mine ${b}`); }, that: (what: string, ok: boolean): void => { if (!ok) said.push(what); }, few: (): string[] => said.slice(0, 5) }; }

const g: LboInput = { revenue: 500, ebitda: 100, price: 10, plan: { growth: 0.05, capex: 0.03, depreciation: 0.03 } };
const plan = (more: LboInput['plan']): LboInput['plan'] => ({ ...g.plan, ...more });
const told = (r: LboResult, id: WarningId): string => String(warnings(r).find((w) => w.id === id)?.say ?? '');
const partOf = (r: LboResult, id: BridgeId, year?: number) => { const p = valueBridge(r, year).parts.find((x) => x.id === id); if (!p) throw new Error(`The bridge has no part called ${id}.`); return p; };

// ------------------------------------------------------------------------------------------------ by hand

describe('buyouts worked out on paper first', () => {
  const flat: LboInput = { revenue: 500, ebitda: 100, price: 10, debt: [{ id: 'loan', name: 'Loan', kind: 'termB', amount: 500, rate: 0.08, sweep: true }], plan: { capex: 0.03, depreciation: 0.03 } };
  it('a loan of 500 at 8% that takes all the cash of a business that stands still', () => {
    // Before interest: 100 of EBITDA, 15 of capital spending, and tax of a quarter of 100 - 15. That leaves 63.75. Interest costs 8% less a quarter, so 6%.
    // Debt is 1.06 times what it was, less 63.75. That is 1062.5 - 562.5 * 1.06^n after n years.
    const r = runLbo(flat);
    expect(r.years[0]).toMatchObject({ interest: 40, tax: 11.25, freeCash: 33.75, swept: 33.75 });
    r.years.forEach((y) => expect(y.debt).toBeCloseTo(1062.5 - 562.5 * 1.06 ** y.year, 8));
    expect(r.moic).toBeCloseTo((1000 - 309.7481126) / 500, 8);
    expect(r.irr).toBeCloseTo(1.380503775 ** 0.2 - 1, 8);
  });
  it('the same loan with interest on the average, which is circular', () => {
    // Repaid c, so interest is 8% of 500 - c / 2. After tax: c = 63.75 - 0.06 * (500 - c / 2), and that makes c = 33.75 / 0.97.
    const y = runLbo({ ...flat, plan: { ...flat.plan, interestOn: 'average' } }).years[0];
    expect(y.swept).toBeCloseTo(33.75 / 0.97, 8);
    expect(y.interest).toBeCloseTo(0.08 * (500 - 33.75 / 0.97 / 2), 8);
    expect(y.guesses.length).toBeGreaterThan(3);
  });
  it('notes that add 10% to themselves every year', () => {
    // 300 * 1.1^5 = 483.153. Tax is a quarter of 85 less the interest, although none of it is paid in cash.
    const r = runLbo({ ...flat, debt: [{ id: 'notes', name: 'Notes', kind: 'mezzanine', amount: 300, rate: 0, pik: 0.1 }] });
    expect(r.exit.debt).toBeCloseTo(483.153, 8);
    expect(r.years[0]).toMatchObject({ interest: 0, pik: 30, tax: 13.75, freeCash: 71.25, cash: 71.25 });
    expect(r.years[0].stats.coverage).toBeNull();
  });
  it('a pencil page in round numbers', () => {
    // Sales grow 10% from 500, the margin is 20%, both depreciation and capital spending are 4%, half of a price of 10x is borrowed at 8%.
    const p = paperLbo({ revenue: 500, ebitda: 100, price: 10, debt: [{ id: 'loan', name: 'Loan', kind: 'termB', turns: 5, rate: 0.08, sweep: true }], plan: { growth: 0.1, capex: 0.04, depreciation: 0.04 } });
    expect([p.price, p.debt, p.equity]).toEqual([1000, 500, 500]);
    expect(p.years.map((y) => y.revenue)).toEqual([550, 605, 666, 733, 806]);
    expect(p.years.map((y) => y.ebitda)).toEqual([110, 121, 133, 147, 161]);
    expect(p.years.map((y) => y.tax)).toEqual([12, 14, 17, 20, 22]);
    expect(p.years.map((y) => y.cash)).toEqual([36, 43, 49, 58, 67]);
    expect([p.sale, p.owed, p.back, p.moic]).toEqual([1610, 247, 1363, 2.7]);
    expect(p.irr).toBeCloseTo(0.22, 2);
  });
});

// ------------------------------------------------------------------------------------------------ against my own model

describe('the engine against a model of my own', () => {
  it('has the same sources and uses in 600 deals, line by line', () => {
    const r = dice(1), b = book();
    for (let n = 0; n < 600; n += 1) {
      const d = invent(r, { managers: n % 2 === 0 }), o = runLbo(d).opening, m = begin(d), into = m.sponsor + m.rollover;
      const uses: Record<string, number> = { ...(typeof d.price === 'number' ? { business: m.ev } : { shares: m.shares, oldDebt: m.oldDebt }), minCash: m.min, dealFees: m.deal, financing: m.fees, discount: m.oid }, sources: Record<string, number> = { oldCash: m.oldCash, rollover: m.rollover, sponsor: m.sponsor };
      for (const l of m.loans) sources[l.t.id] = l.face;
      for (const [lines, mine] of [[o.uses, uses], [o.sources, sources]] as const) {
        for (const [id, amount] of Object.entries(mine)) b.same(`deal ${n} ${id}`, lines.find((x) => x.id === id)?.amount ?? 0, amount);
        for (const x of lines) { b.that(`deal ${n} has a line of its own: ${x.id}`, x.id in mine); b.same(`deal ${n} ${x.id} in turns`, x.turns, x.amount / d.ebitda); b.same(`deal ${n} ${x.id} as a share`, x.share, x.amount / m.uses); }
        b.same(`deal ${n} adds up`, total(lines.map((x) => x.amount)), m.uses);
      }
      b.same('ev', o.ev, m.ev); b.same('multiple', o.multiple, m.ev / d.ebitda); b.same('fees', o.fees, m.deal + m.fees + m.oid); b.same('debt', o.debt, m.face); b.same('sponsor', o.sponsor, m.sponsor); b.same('equity', o.equity, into); if (m.sponsor > 0) b.same('share', o.sponsorShare, m.sponsor / into);
    }
    expect(b.few()).toEqual([]);
  });

  const mixes: [string, Mix][] = [
    ['plain deals', {}], ['a limit on interest', { limit: true }], ['add-ons', { addOns: true }], ['years of losses', { losses: true }], ['losses and a limit', { losses: true, limit: true }],
    ['a recap', { recap: true }], ['loans that end early', { short: true }], ['everything at once', { limit: true, addOns: true, recap: true, short: true }],
  ];
  it.each(mixes)('has the same 29 lines a year, loan by loan: %s', (_, mix) => {
    const r = dice(100 + mixes.findIndex(([, m]) => m === mix)), b = book();
    let years = 0;
    for (let n = 0; n < 70; n += 1) {
      const d = invent(r, mix), e = runLbo(d), { rows } = live(d, e.years.length);
      e.years.forEach((y, i) => {
        const m = rows[i], at = `deal ${n} year ${y.year}`;
        years += 1;
        b.that(`${at} my own balance sheet is off by ${m.gap}`, Math.abs(m.gap) < 1e-6);
        for (const k of LINES) b.same(`${at} ${k}`, y[k], m[k]);
        for (const k of ['borrowed', 'fees', 'dividend'] as const) b.same(`${at} recap ${k}`, y.recap?.[k] ?? 0, m.recap?.[k] ?? 0);
        m.loans.forEach((l, j) => { for (const k of ['opening', 'added', 'pik', 'required', 'swept', 'interest', 'unused', 'premium'] as const) { const recapped = d.recap?.year === y.year && j === (d.debt ?? []).length; if (!recapped) b.same(`${at} ${e.loans[j].id} ${k}`, y.loans[j][k], l[k]); } });
        y.loans.forEach((l, j) => b.same(`${at} ${e.loans[j].id} rolls forward`, l.closing, l.opening + l.added + l.pik - l.required - l.swept));
        b.same(`${at} loans add up`, total(y.loans.map((l) => l.closing)), y.debt); b.same(`${at} the last guess`, y.guesses[y.guesses.length - 1], y.interest);
      });
    }
    expect(b.few()).toEqual([]);
    expect(years).toBeGreaterThan(400);
  });
  it('still agrees after 30 years', () => {
    const r = dice(7), b = book();
    for (let n = 0; n < 24; n += 1) {
      const d = invent(r, { long: true, limit: n % 2 === 0, addOns: n % 3 === 0, recap: n % 4 === 0 }), e = runLbo(d), { rows } = live(d, 30);
      expect(e.years).toHaveLength(30);
      e.years.forEach((y, i) => { for (const k of LINES) b.same(`deal ${n} year ${y.year} ${k}`, y[k], rows[i][k], 1e-5); });
    }
    expect(b.few()).toEqual([]);
  });

  it('has the same ratios, and the same headroom as taking EBITDA away until a covenant breaks', () => {
    const r = dice(11), b = book();
    let tests = 0;
    for (let n = 0; n < 160; n += 1) {
      const d = invent(r, { limit: n % 2 === 0, addOns: n % 3 === 0, losses: n % 5 === 0 }), e = runLbo(d), { rows } = live(d, e.years.length), first = begin(d).face;
      e.years.forEach((y, i) => {
        const m = rows[i], E = m.ebitda, at = `deal ${n} year ${y.year}`, over = (a: number, c: number): number | null => (c > 1e-9 ? a / c : null), senior = total(m.loans.filter((_, j) => SENIOR.includes(e.loans[j].kind)).map((l) => l.closing)), charges = m.interest + m.required;
        const want = { leverage: over(m.debt, E), senior: over(senior, E), net: over(m.debt - m.cash, E), coverage: over(E, m.interest), afterCapex: over(E - m.capex, m.interest), fixedCharge: over(E - m.capex - m.tax, charges), repaid: first > 0 ? 1 - m.debt / first : 0 };
        for (const [k, x] of Object.entries(want) as [keyof typeof want, number | null][]) b.same(`${at} ${k}`, y.stats[k], x, 1e-5);
        for (const [j, t] of y.tests.entries()) {
          const c = (d.covenants ?? [])[j], limit = by(c.limit, y.year, 0), fine = (left: number): boolean => (c.kind === 'leverage' ? m.debt <= limit * left : c.kind === 'senior' ? senior <= limit * left : c.kind === 'coverage' ? left >= limit * m.interest : left - m.capex - m.tax >= limit * charges);
          if (E <= 0 || (c.kind === 'fixedCharge' && charges < 1e-9)) continue;
          tests += 1;
          let lo = -1000, hi = 1.0001;
          for (let q = 0; q < 80; q += 1) { const mid = (lo + hi) / 2; if (fine(E * (1 - mid))) lo = mid; else hi = mid; }
          b.same(`${at} headroom on ${c.kind}`, t.headroom, lo, 1e-5);
          if (Math.abs(lo) > 1e-9) b.that(`${at} ${c.kind} is ${t.ok ? 'met' : 'broken'}`, t.ok === lo > 0);
        }
      });
    }
    expect(b.few()).toEqual([]);
    expect(tests).toBeGreaterThan(1000);
  });

  it('shares out the money of a sale the same way, for owners and lenders', () => {
    const r = dice(21), b = book();
    let sales = 0, wiped = 0, optioned = 0, cut = 0;
    for (let n = 0; n < 130; n += 1) {
      const d = invent(r, { managers: true, recap: n % 3 === 0, addOns: n % 4 === 0, losses: n % 5 === 0 }), e = runLbo(d);
      if (e.opening.sponsor <= 0) continue;
      for (const x of e.exits.slice(0, 5)) {
        const m = leave(d, x.year, x.multiple), at = `deal ${n} exit ${x.year}`, sponsor = x.holders[0], pool = x.holders.find((h) => h.id === 'warrants');
        sales += 1; wiped += x.equity === 0 ? 1 : 0; optioned += m.options > 0 ? 1 : 0; cut += m.ratchet > 0 ? 1 : 0;
        for (const [k, a, c] of [['ev', x.ev, m.ev], ['fees', x.fees, m.fees], ['debt', x.debt, m.owed], ['premium', x.premium, m.premium], ['cash', x.cash, m.cash], ['equity', x.equity, m.equity], ['options', x.management.options, m.options], ['ratchet', x.management.ratchet, m.ratchet], ['rollover', x.management.rollover, m.rollover], ['warrants', pool?.proceeds ?? 0, m.warrants], ['sponsor', sponsor.proceeds, m.sponsor], ['multiple of money', x.moic, m.back / m.day.sponsor], ['IRR', x.irr, irrOf(m.flows)]] as const) b.same(`${at} ${k}`, a, c, 1e-5);
        b.same(`${at} holders add up`, total(x.holders.map((h) => h.proceeds)), x.equity);
        b.same(`${at} lost`, x.lost, m.lost); b.same(`${at} unpaid`, x.unpaid, m.unpaid);
        const all = lenders(e, x.year);
        for (const l of m.banks) {
          const h = all.find((q) => q.id === l.id);
          if (!h) { b.that(`${at} ${l.id} is missing`, false); continue; }
          b.same(`${at} ${l.id} lent`, h.lent, l.lent); b.same(`${at} ${l.id} back`, h.back, l.back); b.same(`${at} ${l.id} lost`, h.lost, l.lost);
          if (l.lent > 1e-6 && l.back > 1e-6 && h.irr !== null && h.irr > -0.95) b.that(`${at} ${l.id} does not earn ${h.irr}`, Math.abs(worthAt(l.flows, h.irr)) < 1e-4 * l.lent);
        }
      }
    }
    expect(b.few()).toEqual([]);
    expect(sales).toBeGreaterThan(500);
    expect(Math.min(wiped, optioned, cut)).toBeGreaterThan(15);
  });

  it('splits the gain into the same parts, and they add up', () => {
    const r = dice(31), b = book();
    let gains = 0, falls = 0;
    for (let n = 0; n < 220; n += 1) {
      const d = invent(r, { managers: n % 2 === 0, recap: n % 3 === 0, addOns: n % 4 === 0, losses: n % 7 === 0 }), e = runLbo(d), x = e.exit;
      if (e.opening.sponsor <= 0) continue;
      const v = valueBridge(e), m = leave(d, x.year, x.multiple), last = m.rows[x.year - 1], entry = m.day.ev / d.ebitda, old = d.ebitda / d.revenue, sum = (f: (y: Row) => number): number => total(m.rows.map(f)), gain = m.back - m.day.sponsor;
      const owners = m.equity + sum((y) => y.recap?.dividend ?? 0) - m.day.sponsor - m.day.rollover;
      const want: Record<BridgeId, number> = {
        revenue: (last.own.revenue - d.revenue) * old * entry, margin: (last.own.ebitda / last.own.revenue - old) * last.own.revenue * entry, addOns: (last.ebitda - last.own.ebitda) * entry - sum((y) => y.acquisitions), multiple: m.ev - last.ebitda * entry, cash: sum((y) => y.freeCash - y.pik),
        fees: -(m.day.deal + m.day.fees + m.day.oid + m.fees + m.premium + sum((y) => y.premium + (y.recap?.fees ?? 0))), lenders: m.lost, bills: m.unpaid, others: gain - owners,
      };
      if (gain > 0) gains += 1; else falls += 1;
      for (const [id, value] of Object.entries(want) as [BridgeId, number][]) b.same(`deal ${n} ${id}`, v.parts.find((p) => p.id === id)?.value ?? 0, value, 1e-5);
      b.same(`deal ${n} gain`, v.gain, gain, 1e-5); b.same(`deal ${n} adds up`, total(v.parts.map((p) => p.value)), v.gain, 1e-5);
      let at = 0;
      for (const [i, s] of v.chart!.steps.entries()) { if (!s.total) at += s.value; else { if (i > 0) b.same(`deal ${n} the picture ends at`, at, s.value, 1e-5); at = s.value; } }
    }
    expect(b.few()).toEqual([]);
    expect(Math.min(gains, falls)).toBeGreaterThan(20);
  });
});

// ------------------------------------------------------------------------------------------------ turned around

describe('the questions asked backwards', () => {
  /** The same deal with the exit written down, so that paying more does not raise the price at exit. */
  const pin = (d: LboInput): LboInput => ({ ...d, exit: { ...d.exit, year: d.exit?.year ?? 5, multiple: d.exit?.multiple ?? begin(d).ev / d.ebitda } });
  const irrAt = (d: LboInput): number | null => { try { return runLbo(d).irr; } catch { return null; } };

  it('finds the most to pay: my own model makes the target there, and nothing dearer does', () => {
    const r = dice(41), b = book();
    let found = 0, none = 0;
    for (let n = 0; n < 60; n += 1) {
      const d = invent(r, { managers: n % 2 === 0, recap: n % 3 === 0, addOns: n % 4 === 0 }), target = r.pick([0.05, 0.1, 0.15, 0.2, 0.25, 0.3]), a = solveEntry(d, target), fixed = pin(d), at = (x: number): LboInput => KNOBS.entry.set(fixed, x);
      let dearest: number | null = null;
      for (let x = 0.1; x <= 40; x += 0.1) { const irr = irrAt(at(x)); if (irr !== null && irr >= target) dearest = x; }
      if (!a) { none += 1; b.that(`deal ${n}: no price is low enough, it says, and ${dearest}x is`, dearest === null); continue; }
      found += 1;
      b.same(`deal ${n} the IRR at ${a.multiple}x`, irrOf(leave(at(a.multiple), fixed.exit?.year ?? 5, fixed.exit?.multiple ?? 0).flows), target, 1e-5);
      b.that(`deal ${n}: ${a.multiple}x is not the most, ${dearest}x makes it too`, dearest !== null && Math.abs(dearest - a.multiple) < 0.11);
    }
    expect(b.few()).toEqual([]);
    expect(found).toBeGreaterThan(30);
    expect(solveEntry({ ...g, plan: plan({ margin: -0.1 }) }, 0.2)).toBeNull();
    expect(none).toBeGreaterThanOrEqual(0);
  });

  it('finds the first exit, growth, margin, base rate and debt that make the target, or says there is none', () => {
    const r = dice(51), b = book(), STEPS = 160;
    let found = 0, none = 0;
    for (let n = 0; n < 22; n += 1) {
      const d = invent(r, { managers: n % 2 === 0, losses: n % 6 === 5 }), target = r.pick([0.1, 0.2, 0.3]), fixed = pin(d);
      if (!(d.debt ?? []).some((t) => t.kind !== 'revolver')) continue;
      for (const id of ['exit', 'growth', 'margin', 'base', 'leverage'] as const satisfies readonly KnobId[]) {
        const a = solveFor(d, id, target), [from, to] = KNOBS[id].span(fixed), at = (x: number): LboInput => KNOBS[id].set(fixed, x);
        let first: number | null = null, was = irrAt(at(from));
        for (let i = 1; i <= STEPS && first === null; i += 1) { const x = from + ((to - from) * i) / STEPS, now = irrAt(at(x)); if (was !== null && now !== null && was < target !== now < target) first = x; was = now; }
        if (!a) { none += 1; b.that(`deal ${n} ${id}: none, it says, and there is one just before ${first}`, first === null); continue; }
        found += 1;
        b.same(`deal ${n} ${id} the IRR at ${a.value}`, irrOf(leave(at(a.value), fixed.exit?.year ?? 5, id === 'exit' ? a.value : fixed.exit?.multiple ?? 0).flows), target, 1e-5);
        b.that(`deal ${n} ${id}: ${a.value} is not the first, look before ${first}`, first !== null && Math.abs(first - a.value) <= (1.01 * (to - from)) / STEPS);
      }
    }
    expect(b.few()).toEqual([]);
    expect(Math.min(found, none)).toBeGreaterThan(15);
  });

  it('finds the least debt that is enough, and says so when no debt is', () => {
    const r = dice(61), b = book(), STEPS = 240;
    let enough = 0, never = 0;
    for (let n = 0; n < 40; n += 1) {
      const d = invent(r), target = r.pick([0.1, 0.15, 0.2, 0.25]), fixed = pin(d);
      if (!(d.debt ?? []).some((t) => t.kind !== 'revolver')) continue;
      const a = solveLeverage(d, target), [, to] = KNOBS.leverage.span(fixed);
      let least: number | null = null, best = -1;
      for (let i = 0; i <= STEPS; i += 1) { const x = (to * i) / STEPS, irr = irrAt(KNOBS.leverage.set(fixed, x)); if (irr === null) continue; best = Math.max(best, irr); if (least === null && irr >= target - 1e-9) least = x; }
      if (a.reached) { enough += 1; b.that(`deal ${n}: ${a.turns}x is not the least, ${least}x is`, least !== null && Math.abs(least - a.turns) <= (1.01 * to) / STEPS); }
      else { never += 1; b.that(`deal ${n}: it says never, and ${least}x is enough`, least === null); b.that(`deal ${n}: ${a.result.irr} is not the best, ${best} is`, Math.abs((a.result.irr ?? -1) - best) < 0.004); }
    }
    expect(b.few()).toEqual([]);
    expect(Math.min(enough, never)).toBeGreaterThan(8);
  });

  it('fills every cell of a table with what my own model says', () => {
    const r = dice(71), b = book();
    let cells = 0;
    for (let n = 0; n < 12; n += 1) {
      const d = invent(r, { managers: true }), fixed = pin(d), pairs = [['entry', 'exit'], ['exit', 'year'], ['growth', 'margin'], ['base', 'entry']] as const, [rows, cols] = pairs[n % 4], values: Record<string, readonly number[]> = { entry: [7, 9, 11], exit: [6, 8, 10], year: [2, 3, 5], growth: [-0.02, 0, 0.05], margin: [0.1, 0.2], base: [0.02, 0.05] };
      const t = sensitivity(d, { rows: { knob: rows, values: values[rows] }, cols: { knob: cols, values: values[cols] } });
      t.values.forEach((line, i) => line.forEach((cell, j) => {
        const at = KNOBS[cols].set(KNOBS[rows].set(fixed, t.rows[i] as number), t.cols[j] as number), m = leave(at, at.exit?.year ?? 5, at.exit?.multiple ?? 0);
        cells += 1;
        if (m.day.sponsor <= 0) b.that(`deal ${n} a return without equity`, Number.isNaN(cell)); else b.same(`deal ${n} ${rows} ${t.rows[i]} and ${cols} ${t.cols[j]}`, cell, irrOf(m.flows), 1e-5);
      }));
    }
    expect(b.few()).toEqual([]);
    expect(cells).toBeGreaterThan(70);
  });
});

// ------------------------------------------------------------------------------------------------ the pencil

/** "$1,234m", "8.5%", "2.1x" or "$1.2bn" as the number it stands for, and half of its last decimal. */
function read(word: string): { value: number; half: number } {
  const found = /[\d,]+(?:\.(\d+))?/.exec(word);
  if (!found) throw new Error(`There is no number in "${word}".`);
  const scale = word.includes('bn') ? 1000 : word.endsWith('%') ? 0.01 : 1;
  return { value: (word.startsWith('-') ? -1 : 1) * Number(found[0].replace(/,/g, '')) * scale, half: (scale * 10 ** -(found[1]?.length ?? 0)) / 2 + 1e-9 };
}
/** Works out a line such as "8% * $400m + 10% * $200m" the way a person reads it: products first. */
function workOut(line: string): number {
  const words = line.split(' '), terms = [read(words[0]).value];
  for (let i = 1; i < words.length; i += 2) {
    const x = read(words[i + 1]).value, last = terms.length - 1;
    if (words[i] === '+') terms.push(x); else if (words[i] === '-') terms.push(-x); else if (words[i] === '*') terms[last] *= x; else if (words[i] === '//') terms[last] /= x; else throw new Error(`What does "${words[i]}" mean in "${line}"?`);
  }
  return total(terms);
}
/** The pencil without any rounding: interest stays as it was, cash piles up, nothing small counts. */
function exactPencil(d: LboInput): number {
  const p = d.plan ?? {}, year = d.exit?.year ?? 5, day = begin(d), base = by(p.baseRate, 1, 0.04), old = d.ebitda / d.revenue;
  const interest = total(day.loans.map(({ t, face }) => face * ((typeof t.rate === 'number' ? t.rate : Math.max(base, t.rate.floor ?? 0) + t.rate.spread) + (t.pik ?? 0))));
  let sales = d.revenue, owed = day.face, ebitda = 0;
  for (let y = 1; y <= year; y += 1) {
    const was = sales; sales *= 1 + by(p.growth, y, 0); ebitda = sales * by(p.margin, y, old);
    owed -= ebitda - interest - (p.taxRate ?? 0.25) * Math.max(0, ebitda - sales * by(p.depreciation, y, 0) - interest) - sales * by(p.capex, y, 0) - (sales - was) * by(p.workingCapital, y, 0);
  }
  return Math.max(0, Math.max(0, (d.exit?.multiple ?? day.ev / d.ebitda) * ebitda) - owed) / (day.ev - day.face);
}

describe('the pencil version', () => {
  it('writes lines that come out as written, on 400 pages', () => {
    const r = dice(81), b = book();
    let pages = 0, lines = 0;
    for (let n = 0; n < 400; n += 1) {
      const d = invent(r, { managers: n % 2 === 0, recap: n % 4 === 0, addOns: n % 4 === 1, losses: n % 9 === 8 });
      if (begin(d).ev - begin(d).face < 1) continue;
      const p = paperLbo(d), to = d.ebitda >= 50 ? 1 : 0.1, at = `page ${n}`, close = (what: string, a: number, c: number): void => b.that(`${at} ${what}: ${a} and ${c}`, Math.abs(a - c) < 1e-6);
      pages += 1;
      for (const s of p.steps) {
        if (!s.math) continue;
        const cut = s.math.lastIndexOf(' = '), left = workOut(s.math.slice(0, cut)), right = read(s.math.slice(cut + 3));
        lines += 1;
        b.that(`${at} ${s.label}: ${s.math} is ${left}`, Math.abs(left - right.value) <= right.half); b.that(`${at} ${s.label}: ${s.math} against ${s.value}`, Math.abs(right.value - s.value) <= right.half);
      }
      for (const y of p.years) { close(`cash in year ${y.year}`, y.cash, y.ebitda - y.interest - y.tax - y.capex - y.workingCapital); for (const x of [y.revenue, y.ebitda, y.tax, y.cash]) close('a number with more decimals than it shows', x, Math.round(x / to) * to); }
      close('equity', p.equity, p.price - p.debt); close('owed', p.owed, p.debt - total(p.years.map((y) => y.cash))); close('back', p.back, Math.max(0, p.sale - p.owed)); const over = p.back / p.equity, to2 = over >= 0.095 ? 10 : 100; if (over >= 0.0095 || p.back === 0) close('multiple', p.moic, Math.round(over * to2) / to2); else b.that(`${at} a multiple of next to nothing`, p.moic > 0);
      if (p.off !== null && p.gap) { b.same(`${at} the four reasons`, p.gap.rounding + p.gap.losses + p.gap.interest + p.gap.leftOut, p.off); b.same(`${at} rounding`, p.gap.rounding, p.irr - (exactPencil(d) ** (1 / (d.exit?.year ?? 5)) - 1)); }
    }
    expect(b.few()).toEqual([]);
    expect(pages).toBeGreaterThan(350);
    expect(lines).toBeGreaterThan(2000);
  });
});

// ------------------------------------------------------------------------------------------------ warnings

describe('warnings', () => {
  it('name the first year in which something goes wrong, and stay quiet when nothing does', () => {
    const r = dice(91), b = book(), seen = new Map<WarningId, number>();
    for (let n = 0; n < 300; n += 1) {
      const d = invent(r, { limit: n % 2 === 0, losses: n % 6 === 0, short: n % 3 === 0 }), e = runLbo(d), until = e.exit.year, { rows } = live(d, until), all = warnings(e), at = `deal ${n}`;
      const said = (id: WarningId): number | null => { const w = all.find((x) => x.id === id); if (w) seen.set(id, (seen.get(id) ?? 0) + 1); return w ? w.year : null; }, first = (f: (y: Row) => boolean): number | null => rows.find(f)?.year ?? null;
      b.same(`${at} cash-short`, said('cash-short'), first((y) => y.short > 1e-6));
      const lean = (times: number): number | null => first((y) => y.interest > 1e-9 && y.ebitda < (times - 1e-9) * y.interest); b.same(`${at} coverage`, said('coverage'), lean(1) ?? lean(2));
      b.same(`${at} interest-limit`, said('interest-limit'), d.plan?.taxRate === 0 ? null : first((y) => y.putOff > 1e-6));
      b.that(`${at} wiped-out`, (said('wiped-out') !== null) === (leave(d, until, e.exit.multiple).equity <= 0));
      b.that(`${at} higher-exit`, (said('higher-exit') !== null) === (e.exit.multiple > e.opening.multiple + 1e-9 && e.irr !== null && e.exit.equity > 0));
      const same = /the IRR would be (-?[\d.]+)%/.exec(told(e, 'higher-exit'));
      if (same) b.that(`${at} the IRR at the same multiple: ${same[1]}%`, Math.abs(Number(same[1]) / 100 - irrOf(leave(d, until, e.opening.multiple).flows)) < 0.00051);
      const due = (d.debt ?? []).filter((t, j) => { const end = Math.ceil(t.term ?? 7); return end < until && rows[end - 1].loans[j].closing > 1e-6; }).length;
      b.that(`${at} ${due} loans fall due before the sale`, all.filter((w) => w.id === 'refinance').length === due);
    }
    expect(b.few()).toEqual([]);
    for (const id of ['cash-short', 'coverage', 'interest-limit', 'wiped-out', 'higher-exit'] as const) expect(seen.get(id) ?? 0, id).toBeGreaterThan(10);
  });
});

// ------------------------------------------------------------------------------------------------ mistakes that are there today

describe('what is wrong, most serious first, with the numbers of the review', () => {
  // 1. The cash the business made is called debt paid down. It is that only when debt came down by as much.
  const noDebt = runLbo(g), notes = runLbo({ ...g, debt: [lend('mezzanine', { turns: 4 })] }), usedUp = runLbo({ ...g, minCash: 150, plan: plan({ growth: 0, margin: 0.02 }) });
  it('1. sets the scene: no debt at all, debt that only grows, and cash that is used up without borrowing', () => {
    expect(noDebt.years.every((y) => y.debt === 0)).toBe(true);
    expect(partOf(noDebt, 'cash').value).toBeGreaterThan(300);
    expect(notes.exit.debt).toBeGreaterThan(notes.opening.debt + 80);
    expect(partOf(notes, 'cash').value).toBeGreaterThan(150);
    expect([usedUp.exit.debt, partOf(usedUp, 'cash').value]).toEqual([0, expect.closeTo(-25, 6)]);
  });
  // Right: a label such as "Cash made".
  it('1a. valueBridge calls it debt paid down when there never was any debt', () => { expect(partOf(noDebt, 'cash').label).not.toMatch(/debt/i); });
  // Right: the same, since the debt went from 400 to 487.
  it('1b. valueBridge calls it debt paid down when debt has grown', () => { expect(partOf(notes, 'cash').label).not.toMatch(/paid down/i); });
  // Right: the business has 25 less in the bank. It owes nothing.
  it('1c. valueBridge says it owes that much more when it owes nothing', () => { expect(String(partOf(usedUp, 'cash').say)).not.toMatch(/owes/); });

  // 2. A business that earns little today and recovers is worth many times today’s EBITDA. The search stops 60 turns above the lowest price.
  const recovering: LboInput = { ...g, ebitda: 10, price: 30, debt: [lend('termB', { turns: 4 })], plan: plan({ margin: [0.05, 0.1, 0.15, 0.2, 0.2] }), exit: { multiple: 10 } };
  it('2. sets the scene: at 77x my own model still makes 15%, and at 78x it does not', () => {
    const at = (x: number): number => irrOf(leave({ ...recovering, price: x }, 5, 10).flows);
    expect(at(77)).toBeGreaterThan(0.15);
    expect(at(78)).toBeLessThan(0.15);
  });
  // Right: about 77x. Null means that no price is low enough, and here nearly every price is.
  it('2. solveEntry finds no price when the most to pay is above its range', () => { expect(solveEntry(recovering, 0.15)).not.toBeNull(); });

  // 3. Lenders cannot lose more than they are owed: the loan, and the interest and repayments of the years when the company had no cash for them. What it could not pay to others is not theirs.
  const ruined = runLbo({ ...g, minCash: 5, debt: [lend('termB', { turns: 4 })], plan: { years: 5, growth: 0, margin: [-0.05, -0.05, 0.2], capex: 0.03, depreciation: 0.03 }, exit: { year: 2 } });
  it('3. sets the scene: a loan of 392, a business that is worth nothing, and cash below zero', () => {
    expect(ruined.exit).toMatchObject({ debt: 392, ev: 0, premium: 0 });
    expect(ruined.exit.cash).toBeLessThan(-100);
    // Interest of 32 and 31.68 on 400 and 396, and 4 repaid each year
    expect(ruined.exit.overdue).toBeCloseTo(71.68, 8); expect(lenders(ruined)[0].lost).toBeCloseTo(392 + 71.68, 8);
  });
  it('3. the exit says lenders lose 539 on a loan of 392', () => { expect(ruined.exit.lost).toBeLessThanOrEqual(ruined.exit.debt + ruined.exit.overdue + 1e-9); expect(ruined.exit.unpaid).toBeCloseTo(-ruined.exit.cash - ruined.exit.overdue, 8); });

  // 4. The pencil blames interest that moves with the debt, when the debt never moves.
  const floating = paperLbo({ ...g, debt: [lend('termB', { turns: 4, fee: 0, repay: 0, sweep: false })], plan: plan({ baseRate: [0.01, 0.03, 0.05, 0.07, 0.08] }) });
  const lossYears = paperLbo({ ...g, debt: [lend('seniorNotes', { turns: 4, fee: 0, call: [] })], plan: plan({ margin: [-0.05, 0.02, 0.3, 0.32, 0.34], depreciation: 0.05 }) });
  it('4. sets the scene: debt stays at 400 in both, and in the second interest does too', () => {
    for (const p of [floating, lossYears]) expect(p.full.years.every((y) => Math.abs(y.debt - 400) < 1e-9)).toBe(true);
    expect(lossYears.full.years.slice(0, 5).map((y) => y.interest)).toEqual([32, 32, 32, 32, 32]);
    expect(lossYears.full.years[2].losses).toBeLessThan(lossYears.full.years[1].losses);
  });
  // Right: the base rate rises from 1% to 8%, and the pencil keeps the first one.
  it('4a. paperLbo says interest moves with the debt when only the base rate moves', () => { expect(String(floating.say)).not.toMatch(/moves with the debt/); });
  // Right: losses of the first two years save tax in the later ones, and the pencil forgets them.
  it('4b. paperLbo blames interest for the tax that old losses save', () => { expect(String(lossYears.say)).not.toMatch(/reason is interest/); });

  // 5. The list of what the pencil leaves out named things that did nothing. Each test says first that its scene holds.
  const sweeping = { ...g, dealFees: 0.02, debt: [lend('termB', { turns: 4, fee: 0 })] };
  it('5a. paperLbo names a recap that comes after the sale', () => { expect(paperLbo({ ...sweeping, recap: { year: 7, leverage: 5, loan: { ...lend('termB'), id: 'recap', name: 'Recap loan' } } }).leftOut).toEqual(['fees']); });
  it('5b. paperLbo names an add-on that comes after the sale', () => { expect(paperLbo({ ...sweeping, addOns: [{ year: 7, ebitda: 10, multiple: 6 }] }).leftOut).toEqual(['fees']); });
  it('5c. paperLbo names interest on cash when there is no cash', () => { const p = paperLbo({ ...sweeping, plan: plan({ cashRate: 0.03 }) }); expect(p.full.years.slice(0, 5).some((y) => y.interestIncome > 0)).toBe(false); expect(p.leftOut).toEqual(['fees']); });
  it('5d. paperLbo names options that are worth nothing', () => { const p = paperLbo({ ...sweeping, exit: { multiple: 5 }, management: { options: { share: 0.1 } } }); expect(p.full.exit.management.options).toBe(0); expect(p.leftOut).toEqual(['fees']); });
  it('5e. paperLbo names a tax limit that never bites', () => { const p = paperLbo({ ...sweeping, debt: [lend('termB', { turns: 2, fee: 0 })], plan: plan({ interestLimit: 'ebitda' }) }); expect(p.full.years.some((y) => y.putOff > 0)).toBe(false); expect(p.leftOut).toEqual(['fees']); });

  // 6. There is no gain to take a part of.
  const falling = runLbo({ ...g, debt: [lend('mezzanine', { turns: 4, warrants: 0.1 })], management: { options: { share: 0.1 } }, plan: plan({ growth: 0 }), exit: { multiple: 8 } });
  it('6. sets the scene: the sponsor loses, warrants are worth something, options are not', () => {
    const [sponsor, management, warrants] = falling.exit.holders;
    expect(sponsor.proceeds).toBeLessThan(sponsor.invested);
    expect(management.proceeds).toBe(0);
    expect(warrants.proceeds).toBeGreaterThan(10);
  });
  // Right: warrant holders get so much although the deal made nothing, so the sponsor loses that much more.
  it('6a. valueBridge says others take a part of the gain when there is no gain', () => { expect(String(partOf(falling, 'others').say)).not.toMatch(/of the gain/); });
  // Right: name only who got something, and "take" for two of them.
  it('6b. valueBridge says management takes a part when it gets nothing', () => { expect(String(partOf(falling, 'others').say)).not.toMatch(/Management/); });

  // 7. A limit on interest cannot raise the tax of a year in which there is no tax.
  const limited = { ...g, debt: [lend('termB', { turns: 6 })], plan: plan({ margin: [0.04, 0.2], interestLimit: 'ebitda' }) } satisfies LboInput;
  it('7. sets the scene: no tax in year 1, with the limit and without it', () => {
    expect(runLbo(limited).years[0].tax).toBe(0);
    expect(runLbo({ ...limited, plan: { ...limited.plan, interestLimit: 'none' } }).years[0].tax).toBe(0);
    expect(told(runLbo(limited), 'interest-limit')).toMatch(/^In year 1, /);
  });
  // Right: it waits for later years. Only when there is tax to pay does that make the tax higher.
  it('7. the warning says tax is higher in a year without tax', () => { expect(told(runLbo(limited), 'interest-limit')).not.toMatch(/so tax is higher/); });

  // 8. Debt that is drawn on the revolver is debt.
  const drawn: LboInput = { ...g, debt: [lend('revolver', { turns: 1, limit: 150 }), lend('termB', { turns: 4 })], plan: plan({ growth: 0.06 }) };
  // Right: 7.78x, of which 1x on the revolver, or "on top of what the revolver lends".
  it('8a. solveLeverage says how much debt it takes and leaves out the revolver', () => { const a = solveLeverage(drawn, 0.25), x = /debt of ([\d.]+)x/.exec(String(a.say)); expect(x, String(a.say)).not.toBeNull(); expect(Number(x![1])).toBeCloseTo(a.result.opening.debt / 100, 1); });
  it('8b. solveLeverage says there is no debt at all when 100 is drawn', () => { const a = solveLeverage(drawn, 0.05); expect(a.result.opening.debt).toBeCloseTo(100, 6); expect(String(a.say)).not.toMatch(/no debt at all/); });

  // 9. A covenant on fixed charges, in a year without any.
  const repaid = runLbo({ ...g, debt: [lend('termB', { turns: 0.5, fee: 0 })], covenants: [{ kind: 'fixedCharge', limit: 1.1 }], plan: plan({ capex: [0.03, 0.03, 0.25] }) });
  it('9. sets the scene: the loan is gone by year 2, and EBITDA is above 100 in every year', () => { expect(repaid.years.slice(1).every((y) => y.debt === 0 && y.required === 0 && y.ebitda > 100)).toBe(true); });
  // Right: nothing is owed and nothing has to be paid, so there is no promise left to break.
  it('9. the warning says a covenant is broken because there is no EBITDA', () => { expect(told(repaid, 'covenant')).toBe(''); });

  // 10. A shrinking business has a growth rate too.
  // Right: -5%, -4%, -3%, -2% and -1%, with the deal itself in the middle.
  it('10. sensitivity gives an empty table for a business that shrinks by 3% a year', () => { expect(sensitivity({ ...g, plan: plan({ growth: -0.03 }) }, { rows: { knob: 'growth' } }).rows).toHaveLength(5); });

  // 11. A loan that falls due before the sale has to be borrowed again. The warning looks only at the loans of the first day, and only at what is owed when they end.
  // Right: the recap loan of year 1 runs for three years, so 325 falls due in year 4.
  it('11a. nothing warns of a recap loan that falls due before the sale', () => {
    const r = runLbo({ ...g, debt: [lend('seniorNotes', { turns: 2, term: 12, call: [] })], recap: { year: 1, leverage: 5, loan: { ...lend('termB', { term: 3, sweep: false, repay: 0 }), id: 'recap', name: 'Recap loan' } }, exit: { year: 7 } });
    expect(r.years[4].loans[1].closing).toBeGreaterThan(1);
    expect(told(r, 'refinance')).not.toBe('');
  });
  // Right: the revolver ran out in year 3, so the 41 that year 4 draws on it is not there.
  it('11b. nothing warns of a draw on a revolver that has run out', () => {
    const r = runLbo({ ...g, debt: [lend('revolver', { limit: 100, term: 3 }), lend('termB', { turns: 5 })], plan: plan({ margin: [0.2, 0.2, 0.2, 0.02, 0.2] }) });
    expect(r.years[3].drawn).toBeGreaterThan(1);
    expect(told(r, 'refinance') + told(r, 'cash-short')).not.toBe('');
  });

  // 12. The cash that bought an add-on went to its seller.
  const bolted = runLbo({ ...g, debt: [lend('termB', { turns: 4 })], plan: plan({ growth: 0.03 }), addOns: [{ year: 2, ebitda: 10, multiple: 6, synergies: 2, fees: 0.03 }] });
  // Right: say that part of it paid for the add-on. What lenders and owners got, with what is still there, is 61.8 less than the cash.
  it('12. valueBridge says all the cash went to lenders and owners or is still there', () => {
    const { opening, exit } = bolted, cash = partOf(bolted, 'cash');
    expect(cash.value - (opening.debt - exit.debt + exit.cash - opening.cash + exit.holders[0].dividends)).toBeCloseTo(10 * 6 * 1.03, 6);
    expect(String(cash.say)).toMatch(/add-on/); expect(String(cash.say)).not.toMatch(/It repaid lenders, was paid out, or is still there/);
  });

  // 13. Right: the managers’ shares pay for it. There is no debt.
  it('13. the warning says debt pays for a deal that has none', () => { expect(told(runLbo({ ...g, rollover: 1000 }), 'no-equity')).not.toMatch(/^Debt pays for the whole deal/); });
});
