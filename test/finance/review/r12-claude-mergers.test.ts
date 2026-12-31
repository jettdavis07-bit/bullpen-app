/**
 * A blind check of `merger`, `ppa`, `takeover` and `field`. Everything is worked out again here from the rules, by another road than the engines take: both companies’
 * income statements before and after a deal, a set of books next to a tax return, journal entries for the opening balance sheet, and a walk along the line for the football field.
 * The last block has the mistakes that were found, each with what is right. They were `it.fails` until the engines were put right. `docs/reviews/r12-claude-mergers.md` has them in full.
 * This file’s own purchase model was wrong in the same place as the engine: it left out the deductions behind old deferred tax. They were added to both.
 */
import { describe, expect, it } from 'vitest';
import { footballField, type Method } from '~/finance/field';
import { accretionTable, bestMix, contribution, highestPremium, mergerNotes, QUICK_RULES, runMerger, synergiesToBreakEven, valueSplit, yields, type DialId, type MergerInput, type RuleId } from '~/finance/merger';
import { openingBalance, purchaseSteps, runPurchase, yearsAfter, type OpeningInput, type PurchaseInput } from '~/finance/ppa';
import { pill, readSpread } from '~/finance/takeover';
import type { BalanceSheet } from '~/finance/types';

// ------------------------------------------------------------------------------------------------ tools

/** Random numbers that are the same every time. */
function dice(seed: number) {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, pick: <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)] };
}
type Dice = ReturnType<typeof dice>;

/** Leaves out what is undefined, so that an input looks the way a caller writes it. */
const written = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Compares many pairs and keeps the first few that differ, with the input. */
function comparing() {
  const wrong: string[] = [];
  let pairs = 0;
  return {
    wrong,
    pairs: (): number => pairs,
    same(what: string, engine: number | null | undefined, mine: number | null, input: unknown, within = 1e-7): void {
      pairs++;
      const fits = engine === null || engine === undefined || mine === null ? engine === mine : Math.abs(engine - mine) <= within * Math.max(1, Math.abs(engine), Math.abs(mine));
      if (!fits && wrong.length < 6) wrong.push(`${what}: the engine has ${engine}, this file has ${mine}, for ${JSON.stringify(input)}`);
    },
    holds(what: string, fits: boolean, input: unknown): void {
      pairs++;
      if (!fits && wrong.length < 6) wrong.push(`${what}, for ${JSON.stringify(input)}`);
    },
  };
}

const inYear = (x: number | readonly number[] | undefined, year: number, otherwise = 0): number => (x === undefined ? otherwise : typeof x === 'number' ? x : x.length ? x[Math.min(year, x.length) - 1] : otherwise);
/** What a cost spread over `life` years takes from one of them, a month at a time. */
function offInYear(amount: number, life: number, year: number): number {
  const months = Math.round(life * 12);
  let off = 0;
  for (let m = (year - 1) * 12 + 1; m <= year * 12; m++) if (m <= months) off += amount / months;
  return off;
}

// ------------------------------------------------------------------------------------------------ mergers, my way

/** What the buyer’s own loans cost and what the target’s cash earns. Both are there before and after the deal, so they must not matter. */
const OLD_LOANS = 0.0613, THEIR_CASH = 0.0177;

/** Two income statements before the deal, worked back from net income to operating profit, and one after it, with a tax return for each company. */
function together(d: MergerInput) {
  const { offer } = d, mine = d.buyer.taxRate ?? 0.25, theirs = d.target.taxRate ?? 0.25;
  const price = 'total' in offer ? offer.total : 'perShare' in offer ? offer.perShare * d.target.shares : (d.target.price ?? NaN) * (1 + offer.premium) * d.target.shares;
  const cash = price * (d.mix.cash ?? 0), debt = price * (d.mix.debt ?? 0), issued = (price * (d.mix.stock ?? 0)) / d.buyer.price, shares = d.buyer.shares + issued;
  const had = { cash: d.buyer.cash ?? 0, debt: d.buyer.debt ?? 0 }, came = { cash: d.target.cash ?? 0, debt: d.target.debt ?? 0 };
  const replaced = d.refinance ? came.debt : 0, borrowed = debt + replaced, raising = borrowed * (d.fees?.financing ?? 0), advice = d.fees?.deal ?? 0, oldRate = d.refinance?.rate ?? 0.05, cashRate = d.cashRate ?? 0;
  const left = had.cash - cash - raising - advice, owed = had.debt + came.debt - replaced + borrowed;
  const year = (y: number) => {
    const own = inYear(d.buyer.netIncome, y) / (1 - mine), other = inYear(d.target.netIncome, y) / (1 - theirs);
    const operating = own - had.cash * cashRate + had.debt * OLD_LOANS + other - came.cash * THEIR_CASH + came.debt * oldRate;
    const synergies = d.synergies ? d.synergies.yearly * inYear(d.synergies.reached, y, 1) : 0;
    const amortization = offInYear(d.writeUps?.intangibles ?? 0, d.writeUps?.years ?? 10, y), depreciation = offInYear(d.writeUps?.ppe ?? 0, d.writeUps?.ppeYears ?? 10, y);
    const interest = had.debt * OLD_LOANS + (came.debt - replaced) * oldRate + borrowed * (d.debtRate ?? 0) + offInYear(raising, d.fees?.term ?? 7, y);
    const beforeTax = operating + synergies - amortization - depreciation + left * cashRate + came.cash * THEIR_CASH - interest;
    // The target’s return keeps its own profit, without interest on loans that were repaid, and writes off what is new on its assets. Everything else is on the buyer’s
    const onTheirs = other + replaced * oldRate - amortization - depreciation, netIncome = beforeTax - onTheirs * theirs - (beforeTax - onTheirs) * mine;
    const ebitda = d.buyer.ebitda === undefined || d.target.ebitda === undefined ? null : inYear(d.buyer.ebitda, y) + inYear(d.target.ebitda, y), alone = inYear(d.buyer.netIncome, y) / d.buyer.shares;
    return { netIncome, alone, eps: netIncome / shares, beforeAmortization: (netIncome + amortization * (1 - theirs)) / shares, leverage: ebitda === null ? null : owed / ebitda };
  };
  return { price, cash, debt, issued, shares, fees: raising + advice, left, after: { cash: left + came.cash, debt: owed }, year };
}
/** How much EPS moves in one year. */
const change = (d: MergerInput, year = 1): number => { const y = together(d).year(year); return y.eps - y.alone; };

function randomDeal({ next, pick }: Dice, years: readonly number[] = [1, 2, 3, 5, 12, 30]): MergerInput {
  const shares = pick([10, 50, 100, 250, 1000]) * (0.5 + next()), count = pick([5, 20, 60, 200]) * (0.5 + next()), was = 3 + 60 * next(), listed = next() < 0.8, premium = pick([0, 0.2, 0.35, -0.1, 0.8]), worth = was * count;
  const grows = (x: number): number | number[] => (next() < 0.5 ? x : [x, x * (1 + 0.1 * next()), x * (1.05 + 0.2 * next())]);
  const [cash, debt, stock] = pick([[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0.25, 0.25, 0.5], [0.1, 0.6, 0.3], [0, 0.4, 0.6], [0.7, 0, 0.3]]);
  return written<MergerInput>({
    buyer: { netIncome: grows(pick([1, 1, 1, 1, 1, -0.3]) * shares * (0.5 + 5 * next())), shares, price: 5 + 90 * next(), cash: next() < 0.8 ? worth * 2 * next() : undefined, debt: next() < 0.7 ? shares * 30 * next() : undefined, taxRate: pick([undefined, 0.21, 0.3, 0]), revenue: grows(1000 * next() + 100), ebitda: next() < 0.8 ? grows(100 + 300 * next()) : undefined },
    target: { netIncome: grows(pick([1, 1, 1, 1, -1]) * count * (0.2 + 4 * next())), shares: count, price: listed ? was : undefined, cash: next() < 0.6 ? worth * 0.3 * next() : undefined, debt: next() < 0.6 ? worth * 0.5 * next() : undefined, taxRate: pick([undefined, undefined, 0.35]), revenue: grows(500 * next() + 50), ebitda: next() < 0.8 ? grows(30 + 100 * next()) : undefined },
    offer: listed && next() < 0.4 ? { premium } : next() < 0.5 ? { perShare: was * (1 + premium) } : { total: worth * (1 + premium) },
    mix: { cash, debt, stock }, cashRate: pick([0, 0.02, 0.045]), debtRate: pick([0.05, 0.075, 0.11]), years: pick(years),
    fees: next() < 0.5 ? { deal: pick([0, 5, 25]), financing: pick([0, 0.01, 0.025]), term: pick([undefined, 1, 5, 7]) } : undefined,
    synergies: next() < 0.5 ? { yearly: count * next(), reached: pick([undefined, [1], [0.5, 1], [0.25, 0.6, 1], [0, 1]]) } : undefined,
    writeUps: next() < 0.5 ? { intangibles: pick([0, 0.3]) * worth, years: pick([undefined, 1, 5, 10, 15]), ppe: pick([0, 0.1, -0.05]) * worth, ppeYears: pick([undefined, 2, 8, 20]) } : undefined,
    refinance: next() < 0.4 ? { rate: pick([0.03, 0.06, 0.09]) } : undefined,
  });
}
/** A buyer at 20 times earnings and $2.00 a share, and a target with a market value of $400m. */
const usual = (over: Partial<MergerInput> = {}, target: Partial<MergerInput['target']> = {}): MergerInput => ({ buyer: { netIncome: 100, shares: 50, price: 40 }, target: { netIncome: 30, shares: 20, price: 20, ...target }, offer: { premium: 0.25 }, mix: { stock: 1 }, ...over });
const ruleOf = (id: RuleId) => QUICK_RULES.find((q) => q.id === id)!;

describe('mergers: both income statements before and after', () => {
  it('agrees with a deal worked out by hand', () => {
    // Price 20 * 1.25 * 20 = 500: 100 in cash, 200 borrowed, 200 in 5 new shares. Year 1: 100 + 30 + 7.5 of synergies - 3 of lost interest - 12 of new interest - 4.5 of amortization = 118, on 55 shares
    const r = runMerger(usual({ mix: { cash: 0.2, debt: 0.4, stock: 0.4 }, cashRate: 0.04, debtRate: 0.08, synergies: { yearly: 20, reached: [0.5, 1] }, writeUps: { intangibles: 60, years: 10 } }));
    expect(r.funding.newShares).toBeCloseTo(5, 9);
    expect(r.years[0].eps).toBeCloseTo(118 / 55, 9);
    expect(r.years[0].percent).toBeCloseTo(118 / 110 - 1, 9);
    expect(r.years[1].eps).toBeCloseTo(125.5 / 55, 9);
    expect(r.years[0].cashEps).toBeCloseTo(122.5 / 55, 9);
  });

  it('gives the same EPS, ownership, cash and debt for 900 random deals', () => {
    const r = dice(12), c = comparing();
    for (let i = 0; i < 900; i++) {
      const d = randomDeal(r), e = runMerger(d), w = together(d);
      c.same('price', e.price.equity, w.price, d); c.same('enterprise value', e.price.ev, w.price + (d.target.debt ?? 0) - (d.target.cash ?? 0), d);
      c.same('new shares', e.funding.newShares, w.issued, d); c.same('fees', e.funding.fees, w.fees, d); c.same('ownership', e.ownership.target, w.issued / w.shares, d);
      c.same('cash after', e.after.cash, w.after.cash, d); c.same('debt after', e.after.debt, w.after.debt, d); c.same('years', e.years.length, d.years ?? 3, d);
      for (const y of e.years) {
        const x = w.year(y.year);
        c.same(`EPS in year ${y.year}`, y.eps, x.eps, d); c.same('EPS alone', y.alone, x.alone, d); c.same('net income', y.netIncome, x.netIncome, d); c.same('accretion', y.accretion, x.eps - x.alone, d);
        c.same('percent', y.percent, x.alone > 0 ? x.eps / x.alone - 1 : null, d); c.same('EPS before amortization', y.cashEps, x.beforeAmortization, d); c.same('leverage', y.leverage, x.leverage, d);
        c.same('the lines add up', y.lines.reduce((s, l) => s + l.after, 0), x.netIncome, d);
      }
    }
    expect(c.wrong).toEqual([]);
    expect(c.pairs()).toBeGreaterThan(30000);
  });

  it('finds synergies and a highest price that leave EPS where it was, for 900 deals', () => {
    const r = dice(77), c = comparing();
    let none = 0;
    for (let i = 0; i < 900; i++) {
      const d = randomDeal(r, [1, 2, 3, 5]), year = 1 + Math.floor(r.next() * (d.years ?? 3));
      const s = synergiesToBreakEven(d, year), has = d.synergies ? d.synergies.yearly * inYear(d.synergies.reached, year, 1) : 0;
      c.same('needed', change({ ...d, synergies: { yearly: s.needed } }, year), 0, { d, year, s }); c.same('extra', s.extra, s.needed - has, { d, year, s });
      const p = highestPremium(d, year), at = (total: number): number => change({ ...d, offer: { total } }, year);
      if (p) { c.same('highest price', at(p.total), 0, { d, year, total: p.total }); c.holds('dilutive just above it and accretive just below', at(1.05 * p.total) < 0 && at(0.95 * p.total) > 0, { d, year, total: p.total }); }
      else { none++; c.holds('no price where it turns', !(at(1e-9) > 0 && at(1e9) < 0), { d, year }); }
    }
    expect(c.wrong).toEqual([]);
    expect(none).toBeGreaterThan(50);
  });

  it('has quick rules that are right when nothing else changes, for 900 deals', () => {
    const r = dice(5), c = comparing();
    let told = 0;
    for (let i = 0; i < 900; i++) {
      const d: MergerInput = { ...randomDeal(r, [1]), fees: undefined, synergies: undefined, writeUps: undefined, refinance: undefined }, moves = change(d);
      for (const q of QUICK_RULES) {
        const { accretive } = q.test(d);
        if (accretive === null || Math.abs(moves) < 1e-9 || (q.id === 'pe' && d.mix.stock !== 1)) continue;
        told++; c.holds(`the rule ${q.id} says ${accretive ? 'accretive' : 'dilutive'}`, accretive === moves > 0, d);
      }
      // What a dollar of each kind of money costs in earnings: pay $1 more with it and see what is needed to keep EPS where it is
      const y = yields(d), base = together(d).year(1), more = (kind: 'cash' | 'debt' | 'stock'): number => {
        const e: MergerInput = { ...d, offer: { total: 1 }, mix: { [kind]: 1 }, target: { ...d.target, netIncome: 0 } }, x = together(e);
        return x.shares * base.alone - x.year(1).netIncome;
      };
      c.same('cost of cash', y.cash, more('cash'), d, 1e-6); c.same('cost of debt', y.debt, more('debt'), d, 1e-6); c.same('cost of stock', y.stock, more('stock'), d, 1e-6);
    }
    expect(c.wrong).toEqual([]);
    expect(told).toBeGreaterThan(1200);
  });

  it('finds no better way to pay than the best mix, trying every split in steps of 2%', () => {
    const r = dice(8), c = comparing();
    let tried = 0;
    for (let i = 0; i < 220; i++) {
      const d = randomDeal(r, [1]);
      if (d.buyer.ebitda === undefined || d.target.ebitda === undefined) continue;
      const maxLeverage = r.pick([1, 2, 3, 5]), minCash = r.pick([0, 0, 50]);
      const fits = (mix: { cash: number; debt: number; stock: number }): number | null => { const w = together({ ...d, mix }), y = w.year(1); return y.leverage! <= maxLeverage + 1e-9 && w.left >= minCash - 1e-6 ? y.eps : null; };
      const best = bestMix(d, { maxLeverage, minCash }), found = fits(best.mix);
      if (found === null) { c.holds('nothing fits', fits({ cash: 0, debt: 0, stock: 1 }) === null, { d, maxLeverage, minCash, best: best.mix }); continue; }
      tried++;
      let top = -Infinity;
      for (let cash = 0; cash <= 50; cash++) for (let debt = 0; cash + debt <= 50; debt++) top = Math.max(top, fits({ cash: cash / 50, debt: debt / 50, stock: (50 - cash - debt) / 50 }) ?? -Infinity);
      c.holds('nothing is better', top <= found + 1e-9 * Math.max(1, Math.abs(found)), { d, maxLeverage, minCash, best: best.mix, found, top });
    }
    expect(c.wrong).toEqual([]);
    expect(tried).toBeGreaterThan(40);
  });

  it('splits the value the way 1,500 years of synergies do, and says what each side brings', () => {
    const r = dice(6), c = comparing();
    for (let i = 0; i < 400; i++) {
      const d = randomDeal(r, [1]), e = runMerger(d), w = together(d), rate = r.pick([0.08, 0.1, 0.12]), tax = d.buyer.taxRate ?? 0.25, mine = d.buyer.price * d.buyer.shares;
      if (d.target.price !== undefined) {
        const theirs = d.target.price * d.target.shares, v = valueSplit(e, rate);
        let synergies = 0;
        for (let y = 1500; y >= 1; y--) synergies += ((d.synergies?.yearly ?? 0) * inYear(d.synergies?.reached, y, 1) * (1 - tax)) / (1 + rate) ** y;
        const whole = mine + theirs + synergies - w.cash - w.debt - w.fees, part = w.issued / w.shares;
        c.same('synergies', v.synergies, synergies, d); c.same('buyer', v.buyer, whole * (1 - part) - mine, d); c.same('target', v.target, w.cash + w.debt + whole * part - theirs, d); c.same('premium', v.premium, w.price - theirs, d);
        c.same('the two gains are the synergies less the fees', v.buyer + v.target, synergies - w.fees, d);
      }
      for (const row of contribution(e)) {
        const levered = row.metric === 'Net income' || row.metric === 'Market value', share = row.target / (row.buyer + row.target);
        c.same(`share of ${row.metric}`, row.share, share, d);
        if (d.target.price === undefined) { c.same('no market value, no fair share', row.fair, levered ? share : null, d); continue; }
        const theirs = d.target.price * d.target.shares, owes = (s: MergerInput['target']): number => (s.debt ?? 0) - (s.cash ?? 0), fair = levered ? share : (share * (mine + theirs + owes(d.buyer) + owes(d.target)) - owes(d.target)) / (mine + theirs);
        c.same(`fair part by ${row.metric}`, row.fair, Math.min(1, Math.max(0, fair)), d); // nobody gets less than nothing
      }
    }
    expect(c.wrong).toEqual([]);
    expect(c.pairs()).toBeGreaterThan(2500);
  });

  it('draws tables with the right number in every cell', () => {
    const turn: Record<DialId, (d: MergerInput, to: number) => MergerInput> = {
      premium: (d, premium) => ({ ...d, offer: { premium } }), price: (d, perShare) => ({ ...d, offer: { perShare } }), synergies: (d, yearly) => ({ ...d, synergies: { yearly, reached: d.synergies?.reached } }),
      debtRate: (d, debtRate) => ({ ...d, debtRate }), buyerPrice: (d, price) => ({ ...d, buyer: { ...d.buyer, price } }),
      stock: (d, stock) => { const { cash = 0, debt = 0 } = d.mix, rest = cash + debt; return { ...d, mix: { stock, cash: rest ? (cash / rest) * (1 - stock) : 0, debt: rest ? (debt / rest) * (1 - stock) : 1 - stock } }; },
    };
    const r = dice(9), c = comparing();
    for (let i = 0; i < 250; i++) {
      const d = randomDeal(r, [1, 2, 3]), [down, across] = r.pick<[DialId, DialId]>([['premium', 'stock'], ['synergies', 'premium'], ['debtRate', 'stock'], ['price', 'synergies'], ['buyerPrice', 'price']]), year = 1 + Math.floor(r.next() * (d.years ?? 3));
      if (d.target.price === undefined && (down === 'premium' || across === 'premium')) continue;
      const t = accretionTable(d, { rows: { dial: down }, cols: { dial: across }, year });
      t.rows.forEach((a, j) => t.cols.forEach((b, k) => { const y = together(turn[across](turn[down](d, a), b)).year(year); c.same(`${down} ${a}, ${across} ${b}`, t.values[j][k], y.alone > 0 ? y.eps / y.alone - 1 : y.eps - y.alone, { d, year }); }));
    }
    expect(c.wrong).toEqual([]);
    expect(c.pairs()).toBeGreaterThan(3000);
  });
});

// ------------------------------------------------------------------------------------------------ purchase accounting, my way

/** The books and the tax return for 60 years, both counted from the target’s old books, and goodwill found by trying until the two sides are the same. */
function kept(p: PurchaseInput) {
  const t = p.taxRate ?? 0.25, shares = (p.kind ?? 'stock') === 'stock', { inventory = 0, ppe = 0, ppeYears = 10, intangibles = 0, years = 10 } = p.writeUps ?? {}, up = inventory + ppe + intangibles, paid = p.price + (p.earnout ?? 0);
  const named = p.bookEquity - (p.oldGoodwill ?? 0) + (shares ? 0 : p.oldDeferredTax ?? 0) + up;
  // When the tax return starts again, the price is handed out in the order of the rules: first everything else, then PP&E, then intangibles, then goodwill
  const tax = { inventory: 0, ppe: 0, intangibles: 0, goodwill: 0 };
  let missing = up;
  if (!shares) {
    let left = p.price - (named - ppe - intangibles), full = paid - (named - ppe - intangibles);
    tax.inventory = inventory; tax.ppe = Math.min(left, ppe); left -= tax.ppe; tax.intangibles = Math.min(left, intangibles); left -= tax.intangibles; tax.goodwill = left;
    full -= Math.min(full, ppe); full -= Math.min(full, intangibles); missing = Math.max(0, named - paid);
  }
  const deferred = t * missing;
  let low = -1e6, high = 1e6;
  for (let i = 0; i < 90; i++) { const guess = (low + high) / 2; if (named - deferred + guess > paid) high = guess; else low = guess; }
  let books = up, onReturn = up - missing, goodwillGone = 0;
  // What the old tax return had used up already, or still had: the deductions behind old deferred tax that goes
  const again = shares || !t ? 0 : (p.oldDeferredTax ?? 0) / t;
  const after = Array.from({ length: 60 }, (_, i) => {
    const y = i + 1, cogs = offInYear(inventory, 1, y), depreciation = offInYear(ppe, ppeYears, y), amortization = offInYear(intangibles, years, y);
    const things = shares ? 0 : offInYear(tax.inventory, 1, y) + offInYear(tax.ppe, p.ppeTaxYears ?? ppeYears, y) + offInYear(tax.intangibles, 15, y), goodwill = shares ? 0 : offInYear(tax.goodwill, 15, y);
    books -= cogs + depreciation + amortization; onReturn -= things; goodwillGone += goodwill;
    return { cogs, depreciation, amortization, deducted: things + goodwill + offInYear(again, p.ppeTaxYears ?? ppeYears, y), netIncome: -(cogs + depreciation + amortization) * (1 - t), deferredTax: t * (books - onReturn + goodwillGone), left: books };
  });
  return { paid, up, deferred, named, net: named - deferred, over: (low + high) / 2, tax, after };
}

const OWNS = ['cash', 'receivables', 'inventory', 'prepaid', 'ppe', 'rouAsset', 'intangibles', 'goodwill', 'investments', 'dta'] as const;
const OWES = ['payables', 'accrued', 'deferredRevenue', 'taxesPayable', 'revolver', 'debt', 'leases', 'dtl'] as const;
const OWNERS = ['preferred', 'commonStock', 'retained', 'nci'] as const;
const LINES = [...OWNS, ...OWES, ...OWNERS], TOTALS = ['assets', 'liabilities', 'equity', 'claims'] as const;
const EMPTY = Object.fromEntries([...LINES, ...TOTALS].map((id) => [id, 0])) as unknown as BalanceSheet;
const addUp = (b: BalanceSheet, ids: readonly (keyof BalanceSheet)[]): number => ids.reduce((s, id) => s + b[id], 0);
/** A balance sheet with its totals. */
const sheet = (p: Partial<BalanceSheet>): BalanceSheet => { const b = { ...EMPTY, ...p }, assets = addUp(b, OWNS), liabilities = addUp(b, OWES), equity = addUp(b, OWNERS); return { ...b, assets, liabilities, equity, claims: liabilities + equity }; };
/** One that balances, because retained earnings are whatever is left. */
function randomSheet({ next, pick }: Dice, size: number): BalanceSheet {
  const b: Partial<BalanceSheet> = {};
  for (const id of OWNS) b[id] = pick([0, 1, 1]) * size * next();
  for (const id of OWES) b[id] = pick([0, 1, 1]) * size * 0.6 * next();
  b.preferred = pick([0, 0, 1]) * size * 0.2 * next(); b.nci = pick([0, 0, 1]) * size * 0.1 * next(); b.commonStock = size * next();
  const s = sheet(b);
  return sheet({ ...b, retained: s.assets - s.claims });
}

/** The deal as journal entries on the two balance sheets added together. */
function journal(d: OpeningInput) {
  const { buyer: a, target: b, price, earnout = 0, debt = 0, stock = 0 } = d, t = d.taxRate ?? 0.25, shares = (d.kind ?? 'stock') === 'stock', { inventory = 0, ppe = 0, intangibles = 0 } = d.writeUps ?? {}, advice = d.fees?.deal ?? 0, raising = debt * (d.fees?.financing ?? 0);
  const s: BalanceSheet = { ...EMPTY };
  for (const id of LINES) s[id] = a[id] + b[id];
  // The money comes in, less what it cost to borrow
  s.cash += debt - raising + stock; s.debt += debt - raising; s.commonStock += stock;
  // The sellers, the advisers and, if need be, the target’s lenders are paid
  s.cash -= price + advice; s.accrued += earnout; s.retained -= advice;
  if (d.refinance) { s.cash -= b.debt + b.revolver; s.debt -= b.debt; s.revolver -= b.revolver; }
  // The target’s owners are gone, its old goodwill too, and everything goes to what it is worth
  s.preferred -= b.preferred; s.commonStock -= b.commonStock; s.retained -= b.retained; s.goodwill -= b.goodwill; s.inventory += inventory; s.ppe += ppe; s.intangibles += intangibles;
  if (!shares) { s.dta -= b.dta; s.dtl -= b.dtl; }
  const got = b.assets - b.goodwill - (shares ? 0 : b.dta) + inventory + ppe + intangibles - b.liabilities + (shares ? 0 : b.dtl) - b.nci, later = shares ? t * (inventory + ppe + intangibles) : t * Math.max(0, got - price - earnout);
  if (later > 0) s.dtl += later; else s.dta -= later;
  const over = price + earnout - (got - later);
  if (over > 0) s.goodwill += over; else s.retained -= over;
  return sheet(s);
}

describe('purchase accounting: books and tax return side by side', () => {
  it('agrees with two deals worked out by hand', () => {
    // Shares: 100 of write-ups open a gap of 100, and tax on it is 25. Net assets 200 - 20 + 100 - 25 = 255, so 245 of the 500 is goodwill
    const shares = runPurchase({ price: 500, bookEquity: 200, oldGoodwill: 20, writeUps: { intangibles: 60, ppe: 40 } });
    expect([shares.deferredTax, shares.netAssets, shares.goodwill]).toEqual([25, 255, 245]);
    // Assets: no gap, so 280 and 220. The tax return writes off 40 over 10 years, and 60 + 220 over 15
    const assets = runPurchase({ price: 500, bookEquity: 200, oldGoodwill: 20, writeUps: { intangibles: 60, ppe: 40 }, kind: 'asset' });
    expect([assets.deferredTax, assets.netAssets, assets.goodwill]).toEqual([0, 280, 220]);
    expect(assets.years[0].deducted).toBeCloseTo(4 + 280 / 15, 9);
  });

  it('gives the same goodwill, charges, deductions and deferred tax for 900 purchases over 60 years', () => {
    const { next, pick } = dice(99), c = comparing();
    let corners = 0;
    for (let i = 0; i < 900; i++) {
      const equity = pick([100, 400, 900]) * (0.5 + next()) * pick([1, 1, 1, 1, -0.3]);
      const p = written<PurchaseInput>({
        price: Math.max(1, Math.abs(equity) * pick([0.3, 0.9, 1, 1.5, 3])), bookEquity: equity, oldGoodwill: pick([undefined, 0, 30]), oldDeferredTax: pick([undefined, 0, 25, -10]), taxRate: pick([undefined, 0.21, 0.3, 0]), kind: pick([undefined, 'stock', 'asset', 'election']), ppeTaxYears: pick([undefined, undefined, 1, 5, 20]), earnout: pick([undefined, undefined, 0, 40]),
        writeUps: pick([undefined, {}, { intangibles: 100 * next(), years: pick([undefined, 1, 5, 15, 20, 2.5]), ppe: pick([0, 50, -40]) * next(), ppeYears: pick([undefined, 3, 12, 30]), inventory: pick([0, 0, 15, -5]) }, { intangibles: 80 }, { ppe: 60 }]),
      });
      const e = runPurchase(p), w = kept(p), starts = (p.kind ?? 'stock') !== 'stock';
      c.same('paid', e.paid, w.paid, p); c.same('write-ups', e.writeUps, w.up, p); c.same('deferred tax', e.deferredTax, w.deferred, p); c.same('net assets', e.netAssets, w.net, p); c.same('goodwill or gain', e.goodwill - e.bargain, w.over, p, 1e-6); c.holds('never both', e.goodwill === 0 || e.bargain === 0, p);
      // Two corners were wrong at first, and the last block has them: old deferred tax when the tax return starts again, and an earnout on top of a price below what the buyer gets
      if (starts && ((p.oldDeferredTax ?? 0) !== 0 || ((p.earnout ?? 0) > 0 && p.price < w.named))) corners++;
      for (const id of ['inventory', 'ppe', 'intangibles', 'goodwill'] as const) c.same(`${id} for tax`, e.deductible[id], w.tax[id], p, 1e-6);
      w.after.forEach((x, k) => {
        const y = e.years[k];
        if (!y) { c.same('nothing after the last year', 0, Math.abs(x.cogs) + Math.abs(x.depreciation) + Math.abs(x.amortization) + Math.abs(x.deducted), p); return; }
        c.same(`goods in year ${k + 1}`, y.cogs, x.cogs, p); c.same('depreciation', y.depreciation, x.depreciation, p); c.same('amortization', y.amortization, x.amortization, p); c.same('net income', y.netIncome, x.netIncome, p); c.same('left', y.left, x.left, p, 1e-6);
        c.same('deducted', y.deducted, x.deducted, p, 1e-6); c.same('deferred tax', y.deferredTax, x.deferredTax, p, 1e-6);
      });
    }
    expect(c.wrong).toEqual([]);
    expect(c.pairs()).toBeGreaterThan(60000);
    expect(corners).toBeGreaterThan(100);
  });

  it('puts two balance sheets together the way the journal entries do, 900 times, and it always balances', () => {
    const r = dice(4242), { next, pick } = r, c = comparing(), met = new Set<string>();
    for (let i = 0; i < 900; i++) {
      const d = written<OpeningInput>({
        buyer: next() < 0.1 ? sheet({}) : randomSheet(r, 1000), target: randomSheet(r, 300), price: pick([50, 200, 500, 900]) * (0.5 + next()), kind: pick([undefined, 'stock', 'asset', 'election']), refinance: pick([true, false, undefined]), debt: pick([undefined, 0, 100, 400]), stock: pick([undefined, 0, 100, 600]), taxRate: pick([undefined, 0.21, 0.3]), earnout: pick([undefined, undefined, 40]),
        fees: pick([undefined, { deal: 10 }, { financing: 0.02 }, { deal: 5, financing: 0.03 }]), writeUps: pick([undefined, { intangibles: 80, years: 8, ppe: 30, ppeYears: 5 }, { inventory: 9 }, { ppe: -25, ppeYears: 5 }, { ppe: -30, intangibles: 30 }]),
      });
      const e = openingBalance(d), w = journal(d), of = (xs: readonly { amount: number }[]): number => xs.reduce((s, x) => s + x.amount, 0);
      for (const id of [...LINES, ...TOTALS]) c.same(id, e.sheet[id], w[id], d, 1e-6);
      c.same('balances', e.sheet.assets, e.sheet.claims, d); c.same('uses are sources', of(e.uses), of(e.sources), d); c.same('short', e.short, Math.max(0, -w.cash), d, 1e-6);
      for (const row of e.rows) { c.same(`row ${row.id}`, row.buyer + row.target + row.change, w[row.id], d, 1e-6); c.holds(`a reason for ${row.id}`, row.total || Math.abs(row.change) < 1e-6 || !!row.say, d); }
      met.add(`${e.purchase.kind} with ${e.purchase.bargain > 0 ? 'a gain' : 'goodwill'}`);
    }
    expect(c.wrong).toEqual([]);
    expect(met.size).toBe(6);
  });

  it('agrees with the merger model about cash, debt and what is written off, for 300 deals', () => {
    const r = dice(300), { next, pick } = r, c = comparing();
    for (let i = 0; i < 300; i++) {
      const buyer = randomSheet(r, 2000), target = randomSheet(r, 300), price = 100 + 900 * next(), taxRate = pick([0.21, 0.25, 0.3]), [cash, debt, stock] = pick([[1, 0, 0], [0.3, 0.7, 0], [0.2, 0.3, 0.5], [0, 0, 1]]), refinance = next() < 0.5, fees = { deal: pick([0, 12]), financing: pick([0, 0.02]) }, writeUps = { intangibles: 90 * next(), years: pick([5, 10]), ppe: 60 * next(), ppeYears: pick([4, 8]) }, owed = target.debt + target.revolver;
      const m = runMerger({ buyer: { netIncome: 200, shares: 100, price: 30, taxRate, cash: buyer.cash, debt: buyer.debt + buyer.revolver }, target: { netIncome: 20, shares: 10, taxRate, cash: target.cash, debt: owed }, offer: { total: price }, mix: { cash, debt, stock }, cashRate: 0.03, debtRate: 0.07, fees, writeUps, refinance: refinance ? { rate: 0.05 } : undefined, years: 10 });
      const borrowed = debt * price + (refinance ? owed : 0), o = openingBalance({ buyer, target, price, debt: borrowed, stock: stock * price, refinance, fees, writeUps, taxRate }), on = { price, cash, debt, stock, refinance, fees };
      c.same('cash', o.sheet.cash, m.after.cash, on, 1e-6); c.same('debt before the fees come off it', o.sheet.debt + o.sheet.revolver + fees.financing * borrowed, m.after.debt, on, 1e-6);
      for (const y of m.years) c.same(`written off in year ${y.year}`, o.purchase.years[y.year - 1]?.netIncome ?? 0, y.lines.filter((l) => l.id === 'amortization' || l.id === 'depreciation').reduce((s, l) => s + l.after, 0), on, 1e-6);
    }
    expect(c.wrong).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------ takeovers and the football field

describe('takeovers', () => {
  it('reads the odds out of a share price, and adds up a poison pill one holder at a time', () => {
    const { next } = dice(3), c = comparing();
    for (let i = 0; i < 600; i++) {
      const back = 5 + 60 * next(), offer = back * (1.02 + next()), now = back + (offer - back) * next(), years = 0.05 + 2 * next(), s = readSpread({ offer, now, back, years }), at = { offer, now, back, years };
      let low = 0, high = 1;
      for (let k = 0; k < 60; k++) { const p = (low + high) / 2; if (p * offer + (1 - p) * back > now) high = p; else low = p; }
      c.same('odds', s.chance, low, at); c.same('gain', s.gain, offer - now, at); c.same('loss', s.loss, now - back, at); c.same('earned', now * (1 + s.earned), offer, at); c.same('a year', now * (1 + s.yearly * years), offer, at);
      const shares = 10 + 500 * next(), price = 5 + 100 * next(), line = 0.1 + 0.1 * next(), stake = Math.min(0.95, line * (0.8 + 1.5 * next())), q = pill({ shares, price, stake, line }), of = { shares, price, stake, line };
      let count = shares, worth = shares * price;
      if (stake >= line) for (let h = 0; h < 200; h++) { const has = (shares * (1 - stake)) / 200; count += has; worth += (has * price) / 2; }
      c.same('shares', q.shares, count, of); c.same('each', q.each, worth / count, of); c.same('stake', q.stake, (stake * shares) / count, of); c.same('lost', q.lost, stake * shares * (price - worth / count), of); c.holds('set off at the line', q.set === stake >= line, of);
    }
    expect(c.wrong).toEqual([]);
  });
});

it('a poison pill needs a company and a stake in it', () => {
  const usual = { shares: 100, price: 40, stake: 0.2, line: 0.15 };
  for (const less of [{ shares: 0 }, { price: 0 }, { price: NaN }, { shares: Infinity }]) expect(() => pill({ ...usual, ...less })).toThrow('The company needs shares and a share price.');
  for (const odd of [{ stake: 1 }, { stake: -0.1 }, { line: 0 }, { line: 1 }, { stake: 20 }]) expect(() => pill({ ...usual, ...odd })).toThrow('The stake and the line are parts of the company, so each is between 0% and 100%.');
  expect(pill({ ...usual, stake: 0 }).set).toBe(false);
});

describe('the football field', () => {
  it('finds what a walk along the line finds, for 1,500 sets of bars', () => {
    const { next, pick } = dice(31), c = comparing();
    let ties = 0;
    for (let i = 0; i < 1500; i++) {
      const round = next() < 0.5, bars = Array.from({ length: 1 + Math.floor(6 * next()) }, (_, k): Method & { weight: number } => { const low = round ? 5 * Math.floor(20 * next()) : 100 * next(), high = low + (round ? 5 * Math.floor(8 * next()) : 40 * next()); return { label: 'ABCDEF'[k], low, high, weight: pick([0, 1, 1, 2, 3]), ...(next() < 0.3 ? { mid: low + (high - low) * next() } : {}) }; });
      const counted = bars.filter((b) => b.weight > 0), value = round ? 5 * (1 + Math.floor(25 * next())) : 1 + 130 * next();
      if (!counted.length) { expect(() => footballField(bars)).toThrow(); continue; }
      const f = footballField(bars, { against: { value, label: 'The offer' } });
      // Every bar votes as often as it weighs
      const votes = counted.flatMap((b) => Array.from({ length: b.weight }, () => b)), average = (of: (b: Method) => number): number => votes.reduce((s, b) => s + of(b), 0) / votes.length;
      const point = average((b) => b.mid ?? (b.low + b.high) / 2);
      c.same('point', f.point, point, bars); c.same('low', f.low, average((b) => b.low), bars); c.same('high', f.high, average((b) => b.high), bars); c.same('premium', f.premium, point / value - 1, bars);
      c.holds('in the same order', f.rows.map((x) => x.label).join() === bars.map((b) => b.label).join(), bars);
      f.rows.forEach((x, k) => c.holds('where the offer falls', x.sits === (value < bars[k].low ? 'below' : value > bars[k].high ? 'above' : 'inside'), { value, bars }));
      // Stop at every end and halfway between two, and count the bars there
      const ends = [...new Set(counted.flatMap((b) => [b.low, b.high]))].sort((x, y) => x - y), stops = ends.flatMap((e, k) => (k + 1 < ends.length ? [e, (e + ends[k + 1]) / 2] : [e])), at = (p: number) => counted.filter((b) => b.low <= p && p <= b.high), most = Math.max(...stops.map((p) => at(p).length));
      if (most < 2) { c.holds('nothing overlaps', f.overlap === null, bars); continue; }
      const groups = [...new Map(stops.map((p) => at(p)).filter((g) => g.length === most).map((g) => [g.map((b) => b.label).join(), g])).values()].map((g) => ({ names: g.map((b) => b.label), low: Math.max(...g.map((b) => b.low)), high: Math.min(...g.map((b) => b.high)), weight: g.reduce((s, b) => s + b.weight, 0) }));
      if (groups.length > 1) ties++;
      const heavy = groups.filter((g) => g.weight === Math.max(...groups.map((x) => x.weight))), wide = Math.max(...heavy.map((g) => g.high - g.low)), best = heavy.filter((g) => g.high - g.low > wide - 1e-9).find((g) => g.names.join() === f.overlap?.by.join());
      // When two are as heavy and as wide as each other, either will do
      c.holds('the busiest range, then the heaviest, then the widest', best !== undefined, bars);
      if (!best) continue;
      c.same('overlap from', f.overlap?.low, best.low, bars); c.same('overlap to', f.overlap?.high, best.high, bars);
      c.holds('the bars that miss it', f.overlap?.apart.join() === counted.filter((b) => !best.names.includes(b.label)).map((b) => b.label).join(), bars);
    }
    expect(c.wrong).toEqual([]);
    expect(ties).toBeGreaterThan(20);
  });
});

// ------------------------------------------------------------------------------------------------ what is wrong

describe('mistakes, each with what is right', () => {
  const inAll = (p: PurchaseInput, of: 'deducted' | 'saved'): number => runPurchase(p).years.reduce((s, y) => s + y[of], 0);

  // The assets are worth 100, and the old return had 100 - 10 / 25% = 60 left to deduct. The buyer’s return starts at 100, so it deducts 40 more and saves 10, which is the old deferred tax that went away. The engine says nothing changes
  it('an asset deal deducts what the old tax return was behind', () => { expect(inAll({ price: 100, bookEquity: 90, oldDeferredTax: 10, kind: 'asset' }, 'saved')).toBeCloseTo(10, 6); });
  // 570 for the write-ups and new goodwill, and another 20 / 25% = 80 that the old return no longer had. The engine stops at 570
  it('and it does so on top of write-ups and goodwill', () => { expect(inAll({ price: 990, bookEquity: 400, oldDeferredTax: 20, writeUps: { intangibles: 200, years: 10, ppe: 100, ppeYears: 5, inventory: 20 }, kind: 'asset' }, 'deducted')).toBeCloseTo(650, 6); });
  // The other way round: the old return could deduct 120 more than the books, and the buyer’s cannot
  it('an old deferred tax asset is a deduction that is lost', () => { expect(inAll({ price: 100, bookEquity: 130, oldDeferredTax: -30, kind: 'election' }, 'saved')).toBeCloseTo(-30, 6); });
  it('the deferred tax liability of the day is right in those cases, and so is goodwill', () => {
    const r = runPurchase({ price: 990, bookEquity: 400, oldDeferredTax: 20, writeUps: { intangibles: 200, years: 10, ppe: 100, ppeYears: 5, inventory: 20 }, kind: 'asset' });
    expect([r.netAssets, r.goodwill, r.deferredTax]).toEqual([740, 250, 0]);
  });

  const target = sheet({ cash: 20, receivables: 60, inventory: 40, ppe: 200, goodwill: 30, payables: 40, debt: 100, dtl: 10, preferred: 15, commonStock: 50, retained: 135 }), words = (d: OpeningInput, id: string): string => openingBalance(d).rows.find((x) => x.id === id)?.say ?? '';
  // The fund pays for those shares in cash, and the sellers get cash
  it('a fund that buys a company does not pay the sellers with shares', () => { expect(words({ buyer: sheet({}), target, price: 500, debt: 300, stock: 420, refinance: true }, 'commonStock')).not.toMatch(/sellers get new buyer shares/); });
  // The sellers keep the old company, its shares and its past. The buyer never holds them
  it('in an asset deal the buyer does not end up with the target’s stock', () => { expect(words({ buyer: sheet({ cash: 600, commonStock: 600 }), target, price: 500, kind: 'asset' }, 'commonStock')).not.toMatch(/the buyer holds all of it/); });

  const breaks = (id: RuleId, d: MergerInput): boolean => ruleOf(id).test(d).accretive !== change(d) > 0;
  it('a rule of thumb can be wrong when something else changes', () => {
    expect(breaks('yield', usual({ mix: { debt: 1 }, debtRate: 0.06, writeUps: { intangibles: 150, years: 10 } }))).toBe(true);
    expect(breaks('yield', usual({ mix: { debt: 1 }, debtRate: 0.09, synergies: { yearly: 20 } }))).toBe(true);
    expect(breaks('blend', usual({ mix: { debt: 1 }, debtRate: 0.06, refinance: { rate: 0.03 } }, { debt: 400 }))).toBe(true);
  });
  // One kind of money is used in the first two deals above, so by its own words the rule should settle them. It has to add that nothing else changes
  it('the yield rule says that nothing else may change', () => { expect(ruleOf('yield').when).toMatch(/nothing else|no synergies/); });
  // The third deal has no synergies, write-ups or fees. It has to add that the target’s debt stays as it is
  it('the blend rule says that the target’s debt may not change either', () => { expect(ruleOf('blend').when).toMatch(/nothing else|debt/); });

  // Paying $9.2m less than the market value does not make the buyer worse off. The $25m of fees do, and the sentence does not name them
  it('who gains names the fees', () => { expect(valueSplit(runMerger(usual({ offer: { total: 390.8 }, mix: { cash: 1 }, cashRate: 0.04, fees: { deal: 25 } })), 0.1).say).toMatch(/fee/); });

  // `runMerger` refuses this deal, because lost interest is what using cash costs. The rule calls it accretive at a cost of 0%
  it('a rule does not take a rate that was left out for zero', () => { expect(() => ruleOf('yield').test(usual({ mix: { cash: 1 } }))).toThrow(); });
  it('but a rule needs only the rates of the money that is used', () => {
    expect(yields(usual({ mix: { debt: 1 }, debtRate: 0.06 })).debt).toBeCloseTo(0.045, 9);
    expect(ruleOf('yield').test(usual()).accretive).toBe(true);
  });
  // The fee is paid from cash too: 4% accretive without a rate, 2.8% at 5%
  it('a fee paid from cash needs the rate as well', () => { expect(() => runMerger(usual({ fees: { deal: 40 } }))).toThrow(); });

  // $43.75m in year 15, then down to $25m
  it('a deferred tax liability that peaks does not build up to its last value', () => { expect(yearsAfter(runPurchase({ price: 500, bookEquity: 100, kind: 'asset', writeUps: { intangibles: 300, years: 20 } }))).not.toMatch(/builds up, to \$25m by year 20/); });
  // An asset for eleven years, $41.7m at its highest, and a liability only from year 12
  it('nor does one that starts as an asset', () => { expect(yearsAfter(runPurchase({ price: 500, bookEquity: 100, kind: 'asset', writeUps: { intangibles: 300, years: 5 } }))).not.toMatch(/a deferred tax liability builds up, to \$25m by year 15/); });
  // It is gone during year 4, and an asset from then until year 10
  it('a liability is gone when it first reaches zero', () => { expect(yearsAfter(runPurchase({ price: 300, bookEquity: 200, writeUps: { intangibles: 40, years: 5, ppe: -20, ppeYears: 10 } }))).toMatch(/liability shrinks by \$1\.5m in year 1\. In year 4 it turns into an asset, \$2\.5m at its largest, and that is gone after 10 years\.$/); });

  // Without the amortization the deal is 3% accretive, and without the depreciation it is too
  it('amortization is not the only reason when depreciation does as much', () => { expect(mergerNotes(runMerger(usual({ mix: { debt: 1 }, debtRate: 0.06, writeUps: { intangibles: 60, years: 10, ppe: 60, ppeYears: 10 } }))).find((n) => n.id === 'amortization')?.say ?? '').not.toMatch(/^Only amortization/); });

  // Only the 380 that was paid can be handed out until the earnout is, and everything but the intangibles is worth 400
  it('an earnout is not deducted before it is paid, through the intangibles either', () => { expect(runPurchase({ price: 380, bookEquity: 400, earnout: 100, kind: 'asset', writeUps: { intangibles: 50 } }).deductible.intangibles).toBe(0); });

  // -15%. Owners cannot have less than nothing
  it('a fair part of the company is between nothing and all of it', () => {
    const rows = contribution(runMerger({ ...usual({}, { debt: 1200, revenue: 300 }), buyer: { netIncome: 100, shares: 50, price: 40, revenue: 1000 } }));
    expect(rows.every((x) => x.fair === null || (x.fair >= 0 && x.fair <= 1))).toBe(true);
  });

  // Goods are sold in year 1
  it('an inventory write-up is not written off over the years', () => { expect(purchaseSteps(runPurchase({ price: 300, bookEquity: 200, writeUps: { inventory: 20 } })).map((s) => s.say).join(' ')).not.toMatch(/over the years/); });

  // It shows premiums of 0% and 10%, and the offer is 10% below the market price
  it('a table around a deal has the deal in it', () => { expect(accretionTable(usual({ offer: { premium: -0.1 }, debtRate: 0.06 })).at).toBeDefined(); });
});
