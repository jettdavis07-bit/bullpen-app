/**
 * R13: a blind check of the startup engines, the forecast, the tie-out and the made-up companies.
 *
 * "My own version" was written from the rules and from the promises in the types, before the engine was read. It goes another way than the engine on purpose:
 * a round is solved by going round until no price moves, a sale by trying every combination of who converts and keeping the one that nobody wants to leave,
 * a year by building every balance from the one before.
 *
 * `it.fails` marks a mistake that is in the engine today, with a comment that says what is right. Once it is mended the test starts to complain: take `.fails` off.
 * The findings are written out in `docs/reviews/r13-claude-startups.md`, with the same numbers.
 */
import { describe, expect, it } from 'vitest';
import { buyersOf, earningsOf, forecastOf, makeCompany, pastDealsOf, peersOf, segmentsOf, storyOf, tradingOf, usualEbitda, worthOf } from '~/finance/company';
import { sharedBy } from '~/finance/company/alike';
import { workingsOf } from '~/finance/company/make';
import { bridgeEbitda, ratiosOf, warningsOf } from '~/finance/company/reading';
import { checks, driversIn, nextYear, type YearDrivers } from '~/finance/forecast';
import { applyAll, held, total, type CapEvent, type CapTable, type Protection } from '~/finance/startup/captable';
import { breakPoints, compareOffers, holdingsOf, sellCompany, type Holding } from '~/finance/startup/exit';
import { fundPlan, fundResult, returnTheFund, winnersNeeded } from '~/finance/startup/fund';
import { cutNowOrLater, forecast as months, runwayOf, type Plan } from '~/finance/startup/runway';
import { customerValue, retention } from '~/finance/startup/unit';
import { ventureMethod } from '~/finance/startup/valuation';
import { ROLLS, roll } from '~/finance/tieout';
import type { BalanceSheet, Company, Industry, Year } from '~/finance/types';

/** Seeded numbers, the same on every run. */
function rnd(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const between = (r: () => number, lo: number, hi: number): number => lo + (hi - lo) * r();
const pick = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
const near = (a: number, b: number, at: string, within = 1e-6): void => { expect(Math.abs(a - b), `${at}: engine ${a}, mine ${b}`).toBeLessThanOrEqual(within * Math.max(1, Math.abs(b))); };

// ------------------------------------------------------------------------------------------------ my own version: a priced round

interface Lot { holder: string; kind: 'common' | 'options' | 'preferred' | 'pool'; shares: number; paid?: number; sold?: number; converts?: number; protection?: Protection }
interface Paper { from: string; kind: 'safe' | 'note'; amount: number; cap?: number; discount?: number; on: 'post' | 'pre'; rate: number; month: number }
interface Mine { month: number; lots: Lot[]; papers: Paper[]; price: number; before: number }
type Round = Extract<CapEvent, { type: 'round' }>;
const count = (t: Mine): number => sum(t.lots.map((x) => x.shares));
const poolIn = (t: Mine): number => sum(t.lots.filter((x) => x.kind === 'pool').map((x) => x.shares));
const heldIn = (t: Mine, who: string): number => sum(t.lots.filter((x) => x.holder === who).map((x) => x.shares));
function setPool(t: Mine, shares: number): void { const p = t.lots.find((x) => x.kind === 'pool'); if (p) p.shares = shares; else if (shares > 0) t.lots.push({ holder: 'Option pool', kind: 'pool', shares }); }

/** Goes round until the price, the pool, the SAFEs and the protection stop moving. */
function raise(t: Mine, e: Round, month: number): void {
  const base = count(t), pool0 = poolIn(t), pre = e.pre ?? 0, want = e.pool?.size ?? 0, inPre = (e.pool?.when ?? 'before') === 'before', kind = e.protection ?? 'average';
  const owed = t.papers.map((p) => (p.kind === 'note' ? p.amount * (1 + (p.rate * (month - p.month)) / 12) : p.amount));
  let price = pre / base, added = 0, papers = owed.map(() => 0), extra = t.lots.map(() => 0), paid = owed.map(() => 0);
  for (let i = 0; i < 40000; i++) {
    const s = sum(papers), x = sum(extra), next = pre / (base + s + x + (inPre ? added : 0)), sold = e.amount / next;
    const nextAdded = want > 0 ? Math.max(0, (want / (1 - want)) * (base - pool0 + s + x + sold) - pool0) : 0;
    paid = t.papers.map((p) => {
      let best = next;
      if (p.discount !== undefined) best = Math.min(best, next * (1 - p.discount));
      if (p.cap !== undefined) best = Math.min(best, p.on === 'post' ? p.cap / (base + s) : p.cap / (base + (inPre ? added : 0)));
      return best;
    });
    const nextPapers = owed.map((m, k) => m / paid[k]);
    const nextExtra = t.lots.map((l) => {
      if (l.kind !== 'preferred' || l.protection === 'none' || next >= l.converts! - 1e-15) return 0;
      const A = base - pool0, B = e.amount / l.converts!, C = e.amount / next;
      return (l.sold! * l.paid!) / (l.protection === 'ratchet' ? next : (l.converts! * (A + B)) / (A + C)) - l.shares;
    });
    const moved = Math.abs(next - price) / next + Math.abs(nextAdded - added) / base + sum(nextPapers.map((v, k) => Math.abs(v - papers[k]))) / base + sum(nextExtra.map((v, k) => Math.abs(v - extra[k]))) / base;
    const half = (a: number, b: number): number => a + (b - a) / 2;
    price = half(price, next); added = half(added, nextAdded); papers = papers.map((v, k) => half(v, nextPapers[k])); extra = extra.map((v, k) => half(v, nextExtra[k]));
    if (moved < 1e-14 && i > 50) break;
  }
  t.before = base + sum(papers) + sum(extra) + (inPre ? added : 0); t.price = pre / t.before;
  t.lots.forEach((l, k) => { if (extra[k] > 0) { l.shares += extra[k]; l.converts = (l.sold! * l.paid!) / l.shares; } });
  t.papers.forEach((p, k) => t.lots.push({ holder: p.from, kind: 'preferred', shares: papers[k], paid: paid[k], sold: papers[k], converts: paid[k], protection: kind }));
  setPool(t, pool0 + added); t.papers = [];
  t.lots.push({ holder: e.lead ?? e.name, kind: 'preferred', shares: e.amount / t.price, paid: t.price, sold: e.amount / t.price, converts: t.price, protection: kind });
}
function mine(events: readonly CapEvent[]): Mine {
  const t: Mine = { month: 0, lots: [], papers: [], price: 0, before: 0 };
  for (const e of events) {
    t.month = e.month ?? t.month;
    if (e.type === 'found') { for (const h of e.holders) t.lots.push({ holder: h.name, kind: 'common', shares: h.shares }); if (e.pool) setPool(t, e.pool); }
    else if (e.type === 'grant') { const n = e.shares ?? e.share! * count(t); setPool(t, poolIn(t) - n); t.lots.push({ holder: e.to, kind: 'options', shares: n }); }
    else if (e.type === 'safe') t.papers.push({ from: e.from, kind: 'safe', amount: e.amount, cap: e.cap, discount: e.discount, on: e.capOn ?? 'post', rate: 0, month: t.month });
    else if (e.type === 'note') t.papers.push({ from: e.from, kind: 'note', amount: e.amount, cap: e.cap, discount: e.discount, on: e.capOn ?? 'pre', rate: e.rate, month: t.month });
    else if (e.type === 'round') raise(t, e, t.month);
  }
  return t;
}
function randomTable(seed: number): CapEvent[] {
  const r = rnd(seed), two = (x: number): number => Math.round(x * 100) / 100, out: CapEvent[] = [{ type: 'found', holders: [{ name: 'Founders', shares: two(between(r, 5, 9)) }, { name: 'Friend', shares: two(between(r, 0.1, 1)) }], pool: two(between(r, 0.3, 1.2)) }];
  if (r() < 0.6) out.push({ type: 'grant', to: 'Staff', shares: two(between(r, 0.05, 0.25)), strike: 0.05 });
  const n = Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const cap = r() < 0.8 ? Math.round(between(r, 4, 20)) : undefined, discount = cap === undefined || r() < 0.4 ? pick(r, [0.1, 0.15, 0.2, 0.25]) : undefined, amount = two(between(r, 0.1, 0.9)), month = 3 + 2 * i;
    out.push(r() < 0.75 ? { type: 'safe', from: `S${i}`, amount, cap, discount, capOn: r() < 0.8 ? 'post' : 'pre', month } : { type: 'note', from: `N${i}`, amount, cap, discount, rate: pick(r, [0.04, 0.06, 0.08]), month });
  }
  const pre = Math.round(between(r, 6, 40)), poolOf = (): { size: number; when: 'before' | 'after' } | undefined => (r() < 0.7 ? { size: pick(r, [0.1, 0.12, 0.15]), when: r() < 0.75 ? 'before' : 'after' } : undefined);
  out.push({ type: 'round', name: 'Series A', lead: 'Fund A', amount: two(between(r, 0.15, 0.4) * pre), pre, pool: poolOf(), protection: pick(r, ['average', 'ratchet', 'none'] as const), month: 14 });
  const later = Math.round(between(r, 0.5, 2.5) * pre);
  out.push({ type: 'round', name: 'Series B', lead: 'Fund B', amount: two(between(r, 0.15, 0.4) * later), pre: later, pool: poolOf(), month: 30 });
  return out;
}

describe('cap tables', () => {
  const start: CapEvent[] = [{ type: 'found', holders: [{ name: 'Founders', shares: 9.25 }], pool: 0.75 }, { type: 'grant', to: 'Staff', shares: 0.3, strike: 0 }];
  it('gives the numbers of the two examples in the Y Combinator user guide', () => {
    const one = applyAll([...start, { type: 'safe', from: 'A', amount: 0.2, cap: 4 }, { type: 'safe', from: 'B', amount: 0.8, cap: 8 }]).table;
    const all = 10 / (1 - 0.05 - 0.1); // 5% and 10% of everything, the SAFEs included
    const done = applyAll([{ type: 'round', name: 'Series A', lead: 'Fund', amount: 5, pre: 15, pool: { size: 0.1 } }], one).outcomes[0].round!;
    near(done.conversions[0].shares, 0.05 * all, 'A', 1e-9); near(done.conversions[1].shares, 0.1 * all, 'B', 1e-9);
    expect(Math.round(done.conversions[0].shares * 1e6)).toBe(588235); expect(Math.round(done.conversions[1].shares * 1e6)).toBe(1176471);
  });
  it('agrees with my own rounds: SAFEs of both kinds, notes with interest, pools before and after, and protection in a down round', () => {
    let rounds = 0, both = 0;
    for (let seed = 1; seed <= 260; seed++) {
      const events = randomTable(seed), my = mine(events), wild = !(my.price > 1e-6) || my.lots.some((l) => !Number.isFinite(l.shares));
      let got: ReturnType<typeof applyAll>;
      try { got = applyAll(events); } catch { both++; if (!wild) { const down = events.at(-1) as Round; expect(down.pre!, `seed ${seed} was refused`).toBeLessThan(40); } continue; }
      if (wild) continue;
      const t = got.table; rounds += 2;
      near(total(t), count(my), `seed ${seed} shares`); near(t.price!, my.price, `seed ${seed} price`);
      for (const who of new Set(my.lots.map((l) => l.holder))) near(held(t, who), heldIn(my, who), `seed ${seed} ${who}`);
      const last = got.outcomes.at(-1)!.round!; near(last.post, last.pre + (events.at(-1) as Round).amount, `seed ${seed} post`, 1e-9);
    }
    expect(rounds).toBeGreaterThan(400); expect(both).toBeLessThan(20);
  });
  it.fails('says what a holder who takes part keeps', () => {
    // Right: taking part keeps the holder's part of the new money. The larger pool still dilutes it, so "to keep its part of the company" is not true at 18%.
    const o = applyAll([{ type: 'found', holders: [{ name: 'Founders', shares: 8 }] }, { type: 'round', name: 'Seed', lead: 'Fund', amount: 2, pre: 8 }, { type: 'round', name: 'Series A', lead: 'New', amount: 5, pre: 15, pool: { size: 0.1 }, proRata: ['Fund'] }]).outcomes.at(-1)!;
    const fund = o.changes.find((c) => c.holder === 'Fund')!;
    expect(fund.after.share).toBeLessThan(fund.before.share - 0.01);
    expect(String(fund.why)).not.toMatch(/to keep its part of the company/);
  });
});

// ------------------------------------------------------------------------------------------------ my own version: a sale

const invests = (h: Holding): boolean => h.kind === 'preferred' || h.kind === 'safe' || h.kind === 'note';
/** What everybody gets when it is settled who converts. Preferences by rank, then one price per share that uses up the rest. No SAFEs in here. */
function payFor(value: number, hs: readonly Holding[], converts: readonly boolean[]): number[] {
  const pay = hs.map(() => 0); let left = value;
  for (const rank of [...new Set(hs.filter(invests).map((h) => h.rank ?? 0))].sort((a, b) => a - b)) {
    const due = hs.map((h, i) => (invests(h) && (h.rank ?? 0) === rank && !converts[i] ? h.money! * (h.multiple ?? 1) : 0)), all = sum(due), part = all > 0 ? Math.min(1, left / all) : 0;
    due.forEach((d, i) => { pay[i] += d * part; }); left -= Math.min(left, all);
  }
  const at = (p: number, h: Holding, i: number): number => {
    if (h.kind === 'common' || converts[i]) return h.shares * p;
    if (h.kind === 'options') return h.shares * Math.max(0, p - (h.strike ?? 0));
    if (!h.participating) return 0;
    return h.cap === undefined ? h.shares * p : Math.max(0, Math.min(h.shares * p, (h.cap - (h.multiple ?? 1)) * h.money!));
  };
  const spent = (p: number): number => sum(hs.map((h, i) => at(p, h, i)));
  if (left < 1e-12) return pay;
  let lo = 0, hi = 1; while (spent(hi) < left) hi *= 2;
  for (let k = 0; k < 90; k++) { const mid = (lo + hi) / 2; if (spent(mid) < left) lo = mid; else hi = mid; }
  return pay.map((x, i) => x + at((lo + hi) / 2, hs[i], i));
}
/** Every combination of who converts, and the ones in which nobody does better by changing alone. */
function settled(value: number, hs: readonly Holding[]): number[][] {
  const can = hs.map((_, i) => i).filter((i) => invests(hs[i]) && !(hs[i].participating && hs[i].cap === undefined)), memo = new Map<number, number[]>();
  const at = (m: number): number[] => { let x = memo.get(m); if (!x) { const c = hs.map(() => false); can.forEach((i, k) => { c[i] = (m >> k) % 2 === 1; }); x = payFor(value, hs, c); memo.set(m, x); } return x; };
  const out: number[][] = [];
  for (let m = 0; m < 1 << can.length; m++) if (can.every((i, k) => at(m ^ (1 << k))[i] <= at(m)[i] + 1e-9)) out.push(at(m));
  return out;
}
function randomHoldings(seed: number): Holding[] {
  const r = rnd(seed), two = (x: number): number => Math.round(x * 100) / 100, hs: Holding[] = [{ holder: 'Founders', name: 'Common', kind: 'common', shares: two(between(r, 3, 9)) }];
  if (r() < 0.6) hs.push({ holder: 'Staff', name: 'Options', kind: 'options', shares: two(between(r, 0.2, 1.5)), strike: two(between(r, 0.1, 2)) });
  const n = 1 + Math.floor(r() * 3), stacked = r() < 0.5;
  for (let i = 0; i < n; i++) {
    const participating = r() < 0.4, multiple = pick(r, [1, 1, 1, 1.5, 2]);
    hs.push({ holder: `Fund ${i}`, name: `Series ${i}`, kind: 'preferred', shares: two(between(r, 0.8, 3)), money: two(between(r, 1, 12)), multiple, participating, cap: participating && r() < 0.6 ? multiple + pick(r, [1, 1.5, 2]) : undefined, rank: stacked ? n - i : 1 });
  }
  return hs;
}

describe('sales', () => {
  it('agrees with trying every combination of who converts', () => {
    let n = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const hs = randomHoldings(seed), r = rnd(seed + 9000), all = sum(hs.map((h) => (h.money ?? 0) * (h.multiple ?? 1)));
      for (const value of [between(r, 0.3, 1) * all, between(r, 1, 2.5) * all, between(r, 2.5, 8) * all]) {
        const got = sellCompany({ value, holdings: hs }), mineOf = settled(value, hs);
        const mapped = hs.map((h) => got.payouts.find((p) => p.holder === h.holder)!.amount);
        expect(mineOf.length, `seed ${seed} at ${value}: nobody is content`).toBeGreaterThan(0);
        const gap = Math.min(...mineOf.map((m) => Math.max(...m.map((x, i) => Math.abs(x - mapped[i])))));
        expect(gap, `seed ${seed} at ${value}: engine ${mapped.join(', ')}, mine ${mineOf[0].join(', ')}`).toBeLessThan(1e-5); near(sum(mapped), value, `seed ${seed} adds up`, 1e-9); n++;
      }
    }
    expect(n).toBe(450);
  });
  const three: Holding[] = [{ holder: 'Founders', name: 'Common', kind: 'common', shares: 8 }, { holder: 'Fund', name: 'Series A', kind: 'preferred', shares: 2, money: 5, multiple: 1, rank: 1 }, { holder: 'Angel', name: 'SAFE', kind: 'safe', shares: 0, money: 0.5, valuationCap: 10, capOn: 'post', rank: 1 }];
  /** From the paper: preferred shares whose holder takes the preference are left out of the count, so the SAFE is 0.5 / 10 = 5% of the common stock and gets 5% of what the preference leaves. */
  const angel = (value: number): number => (0.95 * 0.2 * value > 5 ? 0.05 * value : Math.max(0.5, 0.05 * (value - 5)));
  const paid = (value: number, holder: string): number => sellCompany({ value, holdings: three }).payouts.find((p) => p.holder === holder)!.amount;
  it('pays a SAFE its part once everybody converts', () => { for (const v of [30, 45, 80]) { near(paid(v, 'Angel'), angel(v), `SAFE at ${v}`, 1e-9); near(paid(v, 'Fund'), 0.95 * 0.2 * v, `fund at ${v}`, 1e-9); } });
  it.fails('pays a SAFE its part when preferred stock takes its money back', () => { for (const v of [15, 20, 24, 26]) near(paid(v, 'Angel'), angel(v), `SAFE at ${v}`, 1e-6); }); // Right: $0.50m, $0.75m, $0.95m and $1.05m. The engine pays $0.617m, $0.926m, $1.173m and $1.296m.
  it.fails('finds the price from which that SAFE converts', () => near(breakPoints(three).find((b) => b.holder === 'Angel' && b.what === 'converts')!.at, 15, 'break point', 1e-6)); // Right: 5% of ($15m - $5m) is its $0.5m. The engine says $13.1m.
  it.fails('does the same from a cap table', () => {
    const t: CapTable = applyAll([{ type: 'found', holders: [{ name: 'Founders', shares: 8 }] }, { type: 'round', name: 'Series A', lead: 'Fund', amount: 5, pre: 20 }, { type: 'safe', from: 'Angel', amount: 0.5, cap: 10 }]).table;
    near(sellCompany({ value: 20, holdings: holdingsOf(t) }).payouts.find((p) => p.holder === 'Angel')!.amount, 0.75, 'SAFE', 1e-6); // Right: $0.75m.
  });

  const a = { name: 'A', amount: 7.536932880524546, pre: 16.911079147830606, preference: { multiple: 1, participating: true, cap: 3 } }, b = { name: 'B', amount: 8.139465126674622, pre: 23.83411193266511, preference: { multiple: 1 } };
  const leaves = (o: { amount: number; pre: number; preference: { multiple: number; participating?: boolean; cap?: number } }, v: number): number => {
    const part = o.amount / (o.pre + o.amount), first = Math.min(v, o.amount * o.preference.multiple), more = o.preference.participating ? part * (v - first) : 0, kept = first + (o.preference.cap === undefined ? more : Math.min(more, (o.preference.cap - o.preference.multiple) * o.amount));
    return v - Math.max(kept, part * v);
  };
  it('compares two offers with the right numbers', () => { const at = [4, 8, 9, 12, 20, 40, 90]; compareOffers(a, b, at).rows.forEach((row, i) => { near(row.a, leaves(a, at[i]), `A at ${at[i]}`, 1e-9); near(row.b, leaves(b, at[i]), `B at ${at[i]}`, 1e-9); }); });
  it.fails('finds where one offer overtakes the other below the preferences', () => { // Right: A leaves more at $8m ($0.32m against nothing), and they cross at $9.495m. The engine says that B leaves at least as much at every price.
    expect(leaves(a, 8)).toBeGreaterThan(leaves(b, 8)); expect(leaves(a, 12)).toBeLessThan(leaves(b, 12));
    expect(compareOffers(a, b, [5, 10, 20]).cross.some((x) => x > 8 && x < 12)).toBe(true);
  });
});

// ------------------------------------------------------------------------------------------------ funds, customers and runway

describe('funds, customers and runway', () => {
  it('plans a fund, finds what the winners have to bring and splits the money', () => {
    for (const [size, fee, years, companies, reserves] of [[100, 0.02, 10, 25, 0.4], [50, 0.025, 8, 30, 0.5], [300, 0.02, 10, 40, 0]] as const) {
      const p = fundPlan({ size, fee, years, companies, reserves }); near(p.toInvest, size * (1 - fee * years), 'to invest'); near(p.check, (size * (1 - fee * years) * (1 - reserves)) / companies, 'check');
    }
    const w = winnersNeeded({ size: 100, target: 3, check: 4, others: [{ companies: 10, multiple: 0 }, { companies: 8, multiple: 1 }, { companies: 5, multiple: 3 }], winners: 2 }); near(w.fromWinners, 300 - 32 - 60, 'from the winners'); near(w.multiple, 208 / 2 / 4, 'each');
    const f = returnTheFund({ size: 100, owns: 0.2, rounds: [0.2, 0.15], offer: 400 }); near(f.rows.at(-1)!.sale, 100 / (0.2 * 0.8 * 0.85), 'sale'); near(f.fromOffer!, 400 * 0.2 * 0.8 * 0.85, 'from the offer');
    for (const proceeds of [0, 90, 100, 300]) { const x = fundResult({ size: 100, fees: 20, proceeds }), carry = 0.2 * Math.max(0, proceeds - 100); near(x.carry, carry, `carry at ${proceeds}`); near(x.net, (proceeds - carry) / 100, 'net'); near(x.gross, proceeds / 80, 'gross'); }
    const v = ventureMethod({ amount: 5, exit: 200, years: 6, multiple: 10, dilution: 0.4 }); near(v.atEnd, 0.25, 'needs at the end'); near(v.now, 0.25 / 0.6, 'needs now'); near(v.post, 12, 'post-money'); near(v.pre, 7, 'pre-money');
  });
  it('adds up what a customer brings, month by month', () => {
    for (const [pays, serve, leaves, cost, rate] of [[20, 5, 0.05, 90, 0.1], [99, 30, 0.02, 700, 0.12], [15, 3, 0.1, 40, 0.08]] as const) {
      const v = customerValue({ pays, serve, leaves, cost, rate }); let there = 1, simple = 0; for (let m = 0; m < 6000; m++) { simple += there * (pays - serve); there *= 1 - leaves; }
      near(v.simple, simple, 'value', 1e-6); near(v.ratio, simple / cost, 'ratio', 1e-6); near(v.payback, cost / (pays - serve), 'payback'); near(v.goneInYear, 1 - (1 - leaves) ** 12, 'gone in a year');
    }
    const r = retention([{ name: 'Stayed', customers: 80, before: 100, after: 100 }, { name: 'Grew', customers: 10, before: 100, after: 180 }, { name: 'Shrank', customers: 4, before: 100, after: 50 }, { name: 'Left', customers: 6, before: 100, after: 0 }]); near(r.gross, 0.92, 'gross'); near(r.net, 1, 'net');
  });
  it.fails('does not promise the money back from a customer who never pays it', () => { const v = customerValue({ pays: 20, serve: 10, leaves: 0.1, cost: 200 }); expect(v.slowPayback).toBeNull(); expect(String(v.say)).not.toMatch(/money is back/); }); // Right: a customer is worth $100 in all and costs $200, so the money never comes back.
  it.fails('explains the months after the last one by what the group did', () => { // Right: 45% of the group left in three months, which is not "more slowly than 4% a month", and the value should not jump 23 times when half a point leaves.
    const flat = customerValue({ pays: 20, serve: 10, leaves: 0.04, cost: 100, group: [1, 0.6, 0.55, 0.55] }), falls = customerValue({ pays: 20, serve: 10, leaves: 0.04, cost: 100, group: [1, 0.6, 0.55, 0.545] });
    expect(flat.fromGroup!.value).toBeGreaterThan(falls.fromGroup!.value / 2);
  });
  const run = (p: Plan): { cash: number[]; net: number[] } => {
    const cash: number[] = [], net: number[] = []; let c = p.cash, sales = p.sales, g = p.growth;
    for (let m = 1; m <= (p.months ?? 36); m++) { if (m > 1) { g = Math.max(0, p.growth + (p.growthChange ?? 0) * (m - 2)); sales *= 1 + g; } const team = sum((p.hires ?? []).filter((h) => m >= h.month).map((h) => h.people * h.each)), n = sales * (1 - (p.serving ?? 0)) - p.costs - team; c += n + (p.raise?.month === m ? p.raise.amount : 0); net.push(n); cash.push(c); }
    return { cash, net };
  };
  it('runs a company month by month', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const r = rnd(seed), p: Plan = { cash: between(r, 1, 8), sales: between(r, 0.01, 0.3), growth: between(r, 0, 0.15), growthChange: r() < 0.5 ? -0.005 : 0, costs: between(r, 0.1, 0.6), serving: between(r, 0, 0.5) }, my = run(p), got = months(p);
      got.rows.forEach((row, i) => { near(row.cash, my.cash[i], `seed ${seed} cash in month ${i + 1}`); near(row.net, my.net[i], `seed ${seed} net in month ${i + 1}`); });
      const good = my.net.findIndex((x) => x >= 0); expect(got.profitIn).toBe(good < 0 ? null : good + 1);
    }
    near(runwayOf({ cash: 6, spends: 0.7, earns: 0.3 }).months!, 15, 'runway'); near(cutNowOrLater({ cash: 3, burn: 0.3, less: 0.1, wait: [0, 4] }).rows[1].months!, (3 - 4 * 0.3) / 0.2, 'left after a cut in month 4');
  });
  it.fails('does not call a company alive that runs out of money', () => { // Right: ten people join in month 6, it loses money from then on, and the cash is gone in month 19.
    const p: Plan = { cash: 2, sales: 0.3, growth: 0, costs: 0.2, serving: 0.2, hires: [{ month: 6, people: 10, each: 0.02 }] }, f = months(p);
    expect(run(p).cash.some((c) => c < 0)).toBe(true); expect(f.outIn).toBe(19); expect(f.alive).toBe(false);
  });
});

// ------------------------------------------------------------------------------------------------ my own version: three statements

const zero = (): BalanceSheet => ({ cash: 0, receivables: 0, inventory: 0, prepaid: 0, ppe: 0, rouAsset: 0, intangibles: 0, goodwill: 0, investments: 0, dta: 0, assets: 0, payables: 0, accrued: 0, deferredRevenue: 0, taxesPayable: 0, revolver: 0, debt: 0, leases: 0, dtl: 0, liabilities: 0, preferred: 0, commonStock: 0, retained: 0, nci: 0, equity: 0, claims: 0 });
function add(b: BalanceSheet): BalanceSheet {
  b.assets = b.cash + b.receivables + b.inventory + b.prepaid + b.ppe + b.rouAsset + b.intangibles + b.goodwill + b.investments + b.dta;
  b.liabilities = b.payables + b.accrued + b.deferredRevenue + b.taxesPayable + b.revolver + b.debt + b.leases + b.dtl; b.equity = b.preferred + b.commonStock + b.retained + b.nci; b.claims = b.liabilities + b.equity;
  return b;
}
/** One year on, with interest on what was owed when the year opened. Cash is whatever is left, so nothing makes it balance except the bookkeeping. */
function yearOn(prev: Year, d: YearDrivers, repay: number): { ebitda: number; netIncome: number; cfo: number; bs: BalanceSheet } {
  const p = prev.bs, revenue = prev.is.revenue * (1 + d.growth), cogs = revenue * (1 - d.grossMargin), stock = revenue * d.stockCompPct, ebitda = revenue - cogs - revenue * (d.sgaPct + d.rdPct) - stock;
  const amortization = Math.min(d.amortization, p.intangibles), depreciation = Math.min(revenue * d.depPct, p.ppe + revenue * d.capexPct), preTax = ebitda - depreciation - amortization - (p.debt + p.revolver) * d.interestRate + p.cash * d.cashRate;
  // A loss is worth its tax later. Past losses cover at most 80% of a later profit.
  const covered = preTax > 0 ? Math.min(p.dta / d.taxRate, 0.8 * preTax) : preTax, current = d.taxRate * Math.max(0, preTax - Math.max(0, covered)), deferred = d.taxRate * covered, netIncome = preTax - current - deferred;
  const b: BalanceSheet = { ...zero(), receivables: (revenue * d.dso) / 365, inventory: (cogs * d.dio) / 365, prepaid: revenue * d.prepaidPct, payables: (cogs * d.dpo) / 365, accrued: revenue * d.accruedPct, deferredRevenue: revenue * d.deferredRevenuePct, ppe: p.ppe + revenue * d.capexPct - depreciation, intangibles: p.intangibles - amortization, goodwill: p.goodwill, dta: p.dta - deferred, commonStock: p.commonStock + stock };
  const dividends = Math.max(0, netIncome) * d.dividendPct, tied = (x: BalanceSheet): number => x.receivables + x.inventory + x.prepaid - x.payables - x.accrued - x.deferredRevenue, cfo = netIncome + depreciation + amortization + stock + deferred + tied(p) - tied(b);
  b.retained = p.retained + netIncome - dividends; b.debt = p.debt - Math.min(repay, p.debt);
  const before = p.cash + cfo - revenue * d.capexPct - dividends - (p.debt - b.debt) - p.revolver; // with the revolver paid back in full
  b.revolver = Math.max(0, d.minCash - before); b.cash = before + b.revolver;
  return { ebitda, netIncome, cfo, bs: add(b) };
}
function randomYear(r: () => number): { year: Year; d: YearDrivers; repay: number } {
  const rev = between(r, 20, 900), bs = zero();
  Object.assign(bs, { cash: rev * between(r, 0, 0.2), receivables: rev * between(r, 0, 0.2), inventory: rev * between(r, 0, 0.15), prepaid: rev * between(r, 0, 0.03), ppe: rev * between(r, 0.1, 1), intangibles: rev * between(r, 0, 0.3), goodwill: rev * between(r, 0, 0.4), dta: r() < 0.3 ? rev * between(r, 0, 0.05) : 0, payables: rev * between(r, 0, 0.12), accrued: rev * between(r, 0, 0.06), deferredRevenue: rev * between(r, 0, 0.1), debt: rev * between(r, 0, 0.8), revolver: r() < 0.3 ? rev * between(r, 0, 0.1) : 0, commonStock: rev * 0.1 });
  add(bs); bs.retained = bs.assets - bs.liabilities - bs.commonStock; add(bs);
  const from = makeCompany(7).history.at(-1)!, blank = <T extends object>(x: T): T => Object.fromEntries(Object.keys(x).map((k) => [k, 0])) as T;
  const year: Year = { label: '2026', is: { ...blank(from.is), revenue: rev, cogs: rev * 0.6, grossProfit: rev * 0.4 }, bs, cf: blank(from.cf) };
  const d: YearDrivers = { growth: between(r, -0.2, 0.3), grossMargin: between(r, 0.2, 0.7), sgaPct: between(r, 0.1, 0.35), rdPct: between(r, 0, 0.1), stockCompPct: between(r, 0, 0.03), capexPct: between(r, 0, 0.12), depPct: between(r, 0, 0.08), amortization: rev * between(r, 0, 0.03), dso: between(r, 10, 90), dio: between(r, 0, 100), dpo: between(r, 5, 90), prepaidPct: between(r, 0, 0.03), accruedPct: between(r, 0, 0.06), deferredRevenuePct: between(r, 0, 0.15), taxRate: 0.25, interestRate: between(r, 0.03, 0.12), cashRate: between(r, 0, 0.04), minCash: rev * between(r, 0, 0.06), dividendPct: pick(r, [0, 0, 0.3, 0.6]) };
  return { year, d, repay: pick(r, [0, bs.debt * 0.1, bs.debt * 0.4]) };
}

describe('statements', () => {
  it('agrees with my own year, line by line, and ties', () => {
    for (let seed = 1; seed <= 250; seed++) {
      const { year, d, repay } = randomYear(rnd(seed)), got = nextYear(year, d, { repay }), my = yearOn(year, d, repay), rev = got.is.revenue;
      near(got.is.ebitda / rev, my.ebitda / rev, `seed ${seed} EBITDA`); near(got.is.netIncome / rev, my.netIncome / rev, `seed ${seed} net income`); near(got.cf.cfo / rev, my.cfo / rev, `seed ${seed} cash from operations`);
      for (const k of Object.keys(my.bs) as (keyof BalanceSheet)[]) near(got.bs[k] / rev, my.bs[k] / rev, `seed ${seed} ${k}`);
      for (const c of checks([year, got])) expect(c.ok, `seed ${seed} ${c.id}`).toBe(true);
      for (const id of ROLLS) near(roll(id, year, got).gap, 0, `seed ${seed} ${id} carried forward`);
    }
  });
  it('stays balanced when something unusual happens', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const r = rnd(seed + 500), { year, d, repay } = randomYear(r), b = year.bs;
      const got = nextYear(year, d, { repay, decimals: r() < 0.5 ? 1 : undefined, extra: { oneOffCost: between(r, 0, 5), wroteDown: { goodwill: b.goodwill * between(r, 0, 0.5), ppe: b.ppe * between(r, 0, 0.2), inventory: b.inventory * between(r, 0, 0.3) }, bought: r() < 0.5 ? { price: 30, revenue: 15, ppe: 8, receivables: 3, intangibles: 6 } : undefined, borrowed: 12, sharesSold: between(r, 0, 9), sharesBought: between(r, 0, 4), specialDividend: between(r, 0, 3), newLeases: 2 } });
      near(got.bs.assets, got.bs.claims, `seed ${seed} balances`, 1e-9); near(got.bs.cash - year.bs.cash, got.cf.change, `seed ${seed} cash`, 1e-7);
      for (const id of ROLLS) near(roll(id, year, got).gap, 0, `seed ${seed} ${id} carried forward`, 1e-6);
    }
  });
  it.fails('puts a write-down of goods for sale in the cost of goods sold', () => { // Right, by the handbook: cost of goods sold is 5 higher and EBITDA 5 lower. The engine puts it below EBITDA.
    const { year, d } = randomYear(rnd(3)), plain = nextYear(year, d), hit = nextYear(year, d, { extra: { wroteDown: { inventory: 5 } } });
    near(hit.is.preTax, plain.is.preTax - 5, 'pre-tax income'); near(hit.is.ebitda, plain.is.ebitda - 5, 'EBITDA');
  });
});

// ------------------------------------------------------------------------------------------------ made-up companies

const INDUSTRIES: Industry[] = ['industrial', 'consumer', 'healthcare', 'software', 'services', 'distribution', 'restaurants', 'media', 'upstream', 'midstream', 'oilfield'];
const small = (seed: number): Company => makeCompany(seed, { listed: false, size: 'small' });
const business = (c: Company): Parameters<typeof sharedBy>[1] => workingsOf(c.id).plan.business;
const last = (c: Company): Year => c.history.at(-1)!;
const middle = (xs: readonly number[]): number => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

describe('made-up companies', () => {
  const all = INDUSTRIES.flatMap((industry) => Array.from({ length: 12 }, (_, i) => makeCompany(i * 101 + 7, { industry })));
  it('have accounts that balance and carry forward, and ratios that follow from them', () => {
    for (const c of all) c.history.forEach((y, i) => {
      near(y.bs.assets, add({ ...y.bs }).assets, `${c.id} ${y.label} assets`, 1e-9); near(y.bs.assets, add({ ...y.bs }).claims, `${c.id} ${y.label} balances`, 1e-9); near(y.is.ebitda, y.is.revenue - y.is.cogs - y.is.sga - y.is.rd - y.is.stockComp, `${c.id} EBITDA`, 1e-9);
      const p = c.history[i - 1], x = ratiosOf(y, p ?? null); near(x.ebitdaMargin, y.is.ebitda / y.is.revenue, 'margin'); near(x.dso, (365 * y.bs.receivables) / y.is.revenue, 'days'); near(x.freeCashFlow, y.cf.cfo + y.cf.capex, 'free cash flow');
      if (!p) return;
      near(y.bs.cash, p.bs.cash + y.cf.change, `${c.id} ${y.label} cash`, 1e-7); for (const id of ROLLS) near(roll(id, p, y).gap, 0, `${c.id} ${y.label} ${id}`, 1e-6);
      const b = bridgeEbitda(p, y); near(sum(b.steps.map((s) => s.amount)), y.is.ebitda - p.is.ebitda, `${c.id} ${y.label} bridge`, 1e-6);
      const common = (z: Year): number => z.bs.commonStock + z.bs.retained; if (x.returnOnEquity !== null) near(x.returnOnEquity, y.is.toCommon / ((common(y) + common(p)) / 2), `${c.id} return on equity`);
    });
  });
  it('have segments that add up, and a base case that follows from the drivers', () => {
    for (const c of all) {
      const parts = segmentsOf(c); c.history.forEach((y, i) => near(sum(parts.map((s) => s.revenue[i])), y.is.revenue, `${c.id} segments ${y.label}`, 1e-6));
      const f = forecastOf(c, 5, 'base'); let prev = last(c); f.years.forEach((y, i) => { const d = driversIn(f.drivers, i); near(y.is.revenue, prev.is.revenue * (1 + d.growth), `${c.id} sales in year ${i + 1}`); near(y.is.ebitda, y.is.revenue * (d.grossMargin - d.sgaPct - d.rdPct - d.stockCompPct), `${c.id} EBITDA in year ${i + 1}`); near(y.bs.assets, y.bs.claims, `${c.id} balances in year ${i + 1}`); prev = y; });
    }
  });
  it('trade at multiples that follow from the price and the balance sheet', () => {
    for (const industry of INDUSTRIES) for (let i = 1; i <= 8; i++) {
      const c = makeCompany(i * 113 + 9, { industry, listed: true }), t = tradingOf(c)!, k = c.capital, P = t.price, turned = k.convertibles.filter((x) => P > x.conversionPrice);
      const shares = k.basicShares + k.rsus + sum(k.options.map((o) => (P > o.strike ? o.count * (1 - o.strike / P) : 0))) + sum(turned.map((x) => x.principal / x.conversionPrice)), b = last(c).bs;
      near(t.shares, shares, `${c.id} diluted shares`); near(t.ev, shares * P + b.debt + b.revolver - sum(turned.map((x) => x.principal)) + b.preferred + b.nci - b.cash - b.investments, `${c.id} EV`, 1e-4); near(t.evEbitda, t.ev / usualEbitda(c).ebitda, `${c.id} multiple`, 1e-6);
    }
  });
  it('are valued by sums that add up', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const c = small(seed * 211 + 3), w = worthOf(c), e = earningsOf(c), peers = peersOf(c).filter((p) => p.belongs), deals = pastDealsOf(c);
      near(e.sellers, e.reported + sum(e.addBacks.map((a) => a.amount)), `${c.id} seller`); near(e.buyers, e.reported + sum(e.addBacks.map((a) => a.accepted)), `${c.id} buyer`); near(w.ev, w.multiple * w.ebitda, `${c.id} worth`, 0.03);
      const way = w.ways.find((x) => x.id === 'peers'); if (way) { const mid = middle(peers.map((p) => p.evEbitda)) * w.ebitda; expect(way.low, `${c.id} peers low`).toBeLessThanOrEqual(mid * 1.02); expect(way.high, `${c.id} peers high`).toBeGreaterThanOrEqual(mid * 0.98); }
      for (const d of deals) near(d.evEbitda, d.ev / d.ebitda, `${c.id} ${d.target}`, 0.02);
    }
  });
});

describe('what is said about made-up companies', () => {
  it('counts the size of every peer the same way', () => { // Right: Loomgate Data Systems (16.6 times the revenue) cannot count when Backstay Data Protection (13.1 times) is left out for being too large.
    const c = small(525589), rev = last(c).is.revenue, peers = peersOf(c), out = peers.filter((p) => /Its revenue is/.test(String(p.why))).map((p) => p.revenue / rev);
    expect(out.length).toBe(1); for (const p of peers.filter((x) => x.belongs)) expect(p.revenue / rev, p.company.name).toBeLessThan(Math.min(...out));
  });
  for (const [name, c] of [['the rival deal', small(4)], ['a maker of pumps', small(543630)], ['a maker of legal software', small(232541)], ['a testing laboratory', small(328279)]] as const)
    it(`does not say of a buyer that it lacks what it sells: ${name}`, () => { // Right: compare with the buyer's own segments first. Evenrow Systems has $459m of subscriptions, Kestrel Bluff Process Fittings $79m of pumps, Ledgerwell Field Systems $230m of subscriptions, and Eastbrook Safety Labs $963m of tests.
      for (const b of buyersOf(c)) { const lacks = /has no (\w+) of its own/.exec(String(b.why))?.[1]; if (lacks && b.company) expect(segmentsOf(b.company).filter((s) => s.name.toLowerCase().includes(lacks)).map((s) => s.name), `${b.name}: ${String(b.why)}`).toEqual([]); }
    });
  it('calls a line of work similar only when it is', () => { // Right: the peers page asks `sharedBy`, which finds nothing in common between scented candles and mattresses, or between steel and fertilizer.
    for (const c of [small(23), small(446646)]) for (const b of buyersOf(c)) if (b.company && /similar line of work/.test(String(b.why))) expect(sharedBy(c.industry, business(c), business(b.company)), `${c.name} and ${b.name}`).not.toBeNull();
  });
  it('holds another line of work against a past deal', () => { // Right: three dealers in solvents and acids say little about a company that cuts steel, and the page has to say so.
    for (const d of pastDealsOf(small(446646))) if (/solvents|acids/.test(d.does)) expect(d.careful, `${d.target} ${d.does}`).not.toBeNull();
  });
  it('calls a cost one-time only when the years before had none', () => { // Right: this company had one-time costs of $1.8m the year before as well.
    const c = small(846572), before = workingsOf(c.id).past.happened.slice(0, -1).filter((h) => h.oneOff > 0);
    expect(before.length).toBeGreaterThan(0); for (const a of earningsOf(c).addBacks) expect(String(a.why), a.what).not.toMatch(/the years before had nothing like it/);
  });
  it('calls a multiple low only when it is below what the business earns', () => { // Right: 12.5x is not "on the low side" for a business that the next page puts at 11.2x.
    const c = small(382715), w = worthOf(c); for (const p of peersOf(c)) if (/on the low side/.test(String(p.why))) expect(p.evEbitda, p.company.name).toBeLessThanOrEqual(w.multiple * 1.05);
  });
  it('says what a fund gains from the company it owns, and nothing about the other funds', () => { // Lantern Rock Capital can pay $92m, and the fund that joins two companies $90m.
    const funds = buyersOf(small(321285)).filter((b) => b.kind === 'financial'), joins = funds.find((b) => b.owns)!;
    expect(String(joins.why)).toMatch(/pay more than it could for this company alone/); expect(funds.some((b) => b.most.ev > joins.most.ev)).toBe(true); expect(funds.map((b) => String(b.why)).join(' ')).not.toMatch(/than other funds/);
  });
  it('keeps no peer whose debt is shown as 5x', () => { for (const p of peersOf(small(795738)).filter((x) => x.belongs)) expect(Math.round(p.debtToEbitda * 10) / 10, p.company.name).toBeLessThan(5); }); // Right: the page tells the student to leave out debt of five times EBITDA or more. Plover Harbor Concrete has 4.99x.
  it.fails('says that sales stay flat only when they do', () => { // Right: "and falls again in the second".
    for (const industry of INDUSTRIES) for (let i = 1; i <= 4; i++) { const f = forecastOf(makeCompany(i * 57 + 3, { industry, health: 'troubled' }), 5, 'downside'); for (const d of f.differs) if (/stays flat in the second/.test(String(d.say))) expect(f.years[1].is.revenue / f.years[0].is.revenue).toBeGreaterThan(0.996); }
  });
  it.fails('names a reason with "mostly" only when it is most of it', () => { // Right: sales explain 40% of this fall, overhead 37% and the gross margin 23%.
    const c = makeCompany(Number.parseInt('i', 36), { industry: 'industrial', size: 'mid', listed: true, health: 'troubled' }), h = c.history, b = bridgeEbitda(h.at(-2)!, h.at(-1)!), biggest = Math.max(...b.steps.map((s) => s.amount / (b.to - b.from)));
    const said = storyOf(c).filter((s) => s.year === last(c).label).map((s) => String(s.text)).join(' '); expect(biggest).toBeLessThan(0.5); expect(said).not.toMatch(/mostly/);
  });
  it.fails('does not call a year of no profit and no loss a loss', () => { for (const w of warningsOf(makeCompany(Number.parseInt('215', 36), { industry: 'industrial', size: 'large', listed: false, health: 'troubled' }).history)) expect(String(w.say)).not.toMatch(/loses money in 2024/); }); // Net income in 2024 is minus 0.00000000000002.
});
