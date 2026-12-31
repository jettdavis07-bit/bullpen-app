/**
 * R13, the upstream part: units, decline, well, reserves, nav, rbl, hedging and metrics, checked blind.
 * Everything here that works a number out was written from the definitions before the engines were opened, in plain loops. Only the function being checked comes from the engine.
 * `it.fails` marks a mistake that is still in the engine, and the comment says what is right. Once the engine is mended the mark has to go.
 */
import { describe, expect, it } from 'vitest';
import * as D from '~/finance/energy/decline';
import * as H from '~/finance/energy/hedging';
import * as M from '~/finance/energy/metrics';
import * as N from '~/finance/energy/nav';
import * as B from '~/finance/energy/rbl';
import * as R from '~/finance/energy/reserves';
import * as U from '~/finance/energy/units';
import * as W from '~/finance/energy/well';

/* Helpers. */

/** Random numbers that are the same every time. */
function seeded(seed: number) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, between: (lo: number, hi: number) => lo + (hi - lo) * next(), int: (lo: number, hi: number) => Math.floor(lo + (hi - lo + 1) * next()), pick: <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)], maybe: <T>(x: T): T | undefined => (next() < 0.5 ? x : undefined) };
}
/** The engine and I agree, or the test says on which numbers we do not. */
function same(engine: number | null, mine: number, on: () => unknown, tol = 1e-6) {
  if (engine === null || !(Math.abs(engine - mine) <= tol * Math.max(1, Math.abs(engine), Math.abs(mine)))) expect.fail(`engine ${engine}, mine ${mine}, on ${JSON.stringify(on())}`);
}
const words = (steps: readonly { say?: unknown; math?: string }[]) => steps.map((s) => JSON.stringify(s.say)).join(' ');
const sums = (steps: readonly { math?: string }[]) => steps.map((s) => s.math ?? '').join(' ; ');
const total = (xs: readonly number[]) => { let s = 0; for (const x of xs) s += x; return s; };
/** Worth today of cash that comes a year from now, two years from now, and so on: walk back from the last year. */
const bank = (cash: readonly number[], rate: number) => { let b = 0; for (let i = cash.length - 1; i >= 0; i--) b = (b + cash[i]) / (1 + rate); return b; };

/* My own wells. */

/** Walks a decline curve forward in small steps: the rate falls by D of itself a year, and D eases by b times its own square until it is down to the terminal decline. */
class Walk {
  q: number; d: number; t = 0; made = 0;
  constructor(readonly c: D.Curve, readonly perMonth = 40) { this.q = c.initial; this.d = c.decline; }
  private slope(q: number, d: number) { const { b, terminal } = this.c; return [-d * q, terminal !== undefined && d <= terminal ? 0 : -b * d * d, 365 * q] as const; }
  private step(h: number) {
    const a = this.slope(this.q, this.d), b = this.slope(this.q + (h / 2) * a[0], this.d + (h / 2) * a[1]), c = this.slope(this.q + (h / 2) * b[0], this.d + (h / 2) * b[1]), e = this.slope(this.q + h * c[0], this.d + h * c[1]);
    this.q += (h / 6) * (a[0] + 2 * b[0] + 2 * c[0] + e[0]); this.d += (h / 6) * (a[1] + 2 * b[1] + 2 * c[1] + e[1]); this.made += (h / 6) * (a[2] + 2 * b[2] + 2 * c[2] + e[2]); this.t += h;
    if (this.c.terminal !== undefined && this.d < this.c.terminal) this.d = this.c.terminal;
  }
  to(t: number) { const span = t - this.t; if (span <= 0) return this; const n = Math.max(1, Math.ceil(span * 12 * this.perMonth)); for (let i = 0; i < n; i++) this.step(span / n); this.t = t; return this; }
}
const byMonth = (c: D.Curve, n: number, perMonth = 40) => { const w = new Walk(c, perMonth), out: number[] = []; let before = 0; for (let m = 1; m <= n; m++) { w.to(m / 12); out.push(w.made - before); before = w.made; } return out; };
/** Stops a walk at a rate or after some years, whichever comes first. */
function until(c: D.Curve, limit: number, years: number) {
  if (c.initial <= limit) return { made: 0, t: 0, by: 'limit' };
  const w = new Walk(c); let t = 0, made = 0, q = c.initial;
  while (t < years - 1e-12) {
    const next = Math.min(years, t + 1 / 365); w.to(next);
    if (w.q <= limit) { const part = (q - limit) / (q - w.q); return { made: made + (w.made - made) * part, t: t + (next - t) * part, by: 'limit' }; }
    t = next; made = w.made; q = w.q;
  }
  return { made, t: years, by: 'years' };
}
interface Month { boe: number; oil: number; sales: number; royalty: number; taxes: number; running: number; moving: number; cash: number }
type Price = (month: number) => number;
/** The company's part of a well, month by month, with no rule yet for when it stops. The mineral owner is paid first, then the state, then the bills. */
function wellMonths(w: W.Well, p: { oil: Price; gas: Price; ngl?: Price }, after = 0): Month[] {
  const n = (w.years ?? 50) * 12, none = Array<number>(n).fill(0), oil = w.oil ? byMonth(w.oil, n, 10) : none, gas = w.gas ? byMonth(w.gas, n, 10) : none, d = w.differential ?? {}, out: Month[] = [];
  for (let i = 0; i < n; i++) {
    const m = after + (w.wait ?? 0) + i + 1, dry = gas[i] * (1 - (w.processing?.shrink ?? 0)), ngl = (gas[i] / 1000) * (w.processing?.yield ?? 0);
    const fromOil = oil[i] * (p.oil(m) + (d.oil ?? 0)), fromGas = dry * (p.gas(m) + (d.gas ?? 0)) + ngl * ((p.ngl ? p.ngl(m) : 0.3 * p.oil(m)) + (d.ngl ?? 0)), sales = fromOil + fromGas, royalty = sales * w.royalty;
    const taxes = (1 - w.royalty) * (fromOil * w.severance.oil + fromGas * w.severance.gas + sales * (w.adValorem ?? 0));
    const running = w.running.monthly + oil[i] * (w.running.oil ?? 0) + gas[i] * (w.running.gas ?? 0), moving = oil[i] * (w.moving?.oil ?? 0) + gas[i] * (w.moving?.gas ?? 0), k = w.working / 1e6;
    out.push({ oil: oil[i], boe: oil[i] + ngl + dry / 6, sales: sales * k, royalty: royalty * k, taxes: taxes * k, running: running * k, moving: moving * k, cash: (sales - royalty - taxes - running - moving) * k });
  }
  return out;
}
/** The company keeps a well running for as long as there is money to come from it. */
const lastMonth = (months: readonly Month[]) => { let best = 0, top = 0, sum = 0; months.forEach((m, i) => { sum += m.cash; if (sum > top) { top = sum; best = i + 1; } }); return best; };
const flowsOf = (w: W.Well, kept: readonly Month[]) => { const f = [-w.cost * w.working, ...Array<number>(w.wait ?? 0).fill(0), ...kept.map((m) => m.cash)]; if (kept.length) f[f.length - 1] -= (w.plugging ?? 0) * w.working; return f; };
const worth = (flows: readonly number[], rate: number) => { const k = Math.pow(1 + rate, 1 / 12); let v = 0; for (let i = flows.length - 1; i >= 0; i--) v = v / k + flows[i]; return v; };
/** Every yearly rate at which monthly flows are worth nothing. A well that has to be sealed at the end can have two. */
function rates(flows: readonly number[]) {
  const f = (k: number) => { let v = 0; for (let i = flows.length - 1; i >= 0; i--) v = v / k + flows[i]; return v; }, out: number[] = [];
  for (let x = Math.log(0.8); x < Math.log(50); x += 0.002) { let a = Math.exp(x), b = Math.exp(x + 0.002); if (f(a) * f(b) < 0) { for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (f(a) * f(m) <= 0) b = m; else a = m; } out.push(Math.pow(a, 12) - 1); } }
  return out;
}
const curve = (r: ReturnType<typeof seeded>, lo: number, hi: number): D.Curve => { const decline = r.between(0.08, 3.2); return { initial: r.between(lo, hi), decline, b: r.pick([0, 1, r.between(0.2, 0.95), r.between(1.02, 1.5)]), terminal: r.next() < 0.7 ? r.between(0.03, Math.min(0.12, decline)) : undefined }; };

describe('units', () => {
  it('six mcf are a barrel, and a year has 365 days', () => {
    const r = seeded(1);
    for (let i = 0; i < 100; i++) { const v = { oil: r.maybe(r.between(0, 9e4)), gas: r.maybe(r.between(0, 9e5)), ngl: r.maybe(r.between(0, 3e4)) }; same(U.boe(v), (v.oil ?? 0) + (v.gas ?? 0) / 6 + (v.ngl ?? 0), () => v); }
    expect([U.MCF_PER_BOE, U.GALLONS, U.DAYS, U.HOURS]).toEqual([6, 42, 365, 24 * 365]);
  });
  it('says one year and two years', () => { expect([U.years(0.96), U.years(1.04), U.years(1.1), U.years(2), U.months(1), U.months(0)]).toEqual(['1 year', '1 year', '1.1 years', '2 years', '1 month', '0 months']); });
});

describe('decline', () => {
  const r = seeded(11), curves = Array.from({ length: 120 }, () => curve(r, 5, 30000));
  for (const b of [0, 0.5, 1, 1.05]) for (const decline of [0.05, 1, 3.13]) curves.push({ initial: 1000, decline, b }, { initial: 1000, decline, b, terminal: 0.05 });

  it('rate, decline and volume match a walk in small steps', () => {
    for (const c of curves) { const w = new Walk(c); for (const t of [0.25, 1, 3, 12, 50]) { w.to(t); const on = () => ({ ...c, t }); same(D.rateAt(c, t), w.q, on, 2e-5); same(D.declineAt(c, t), w.d, on, 2e-5); same(D.cumulative(c, t), w.made, on, 2e-5); } }
  });
  it('months are the area under the curve', () => {
    for (const c of curves.slice(0, 40)) { const mine = byMonth(c, 24); D.monthly(c, 24).forEach((m, i) => { same(m.volume, mine[i], () => c, 2e-5); same(m.rate, (mine[i] * 12) / 365, () => c, 2e-5); same(m.cumulative, total(mine.slice(0, i + 1)), () => c, 2e-5); }); }
  });
  it('first-year decline, nominal decline and the tangent rate turn into each other', () => {
    for (const c of curves) { const gone = 1 - new Walk({ initial: 1, decline: c.decline, b: c.b }).to(1).q; same(D.effective(c.decline, c.b), gone, () => c, 1e-5); same(D.nominal(gone, c.b), c.decline, () => c, 1e-4); same(D.tangent(c.decline), 1 - new Walk({ initial: 1, decline: c.decline, b: 0 }).to(1).q, () => c, 1e-5); }
  });
  it('a curve made from the first-year decline loses that much in a year and settles where it should', () => {
    for (let i = 0; i < 100; i++) { const firstYear = r.between(0.2, 0.9), b = r.pick([0, 1, r.between(0.1, 1.6)]), settles = r.maybe(r.between(0.03, 0.12)), c = D.curveFrom({ initial: 1000, firstYear, b, settles }), on = () => ({ firstYear, b, settles }); same(1 - new Walk({ ...c, terminal: undefined }).to(1).q / 1000, firstYear, on, 1e-4); if (settles !== undefined) same(1 - new Walk({ initial: 1, decline: c.terminal!, b: 0 }).to(1).q, settles, on, 1e-5); }
  });
  it('time to a rate and the switch, put back into the walk', () => {
    for (const c of curves) {
      for (const part of [0.6, 0.1, 0.01]) { const t = D.timeToRate(c, c.initial * part); if (t !== null && t < 200) same(new Walk(c).to(t).q, c.initial * part, () => ({ ...c, part }), 1e-4); }
      const s = D.switchTime(c); if (s !== null && s > 0 && s < 200) same(new Walk({ ...c, terminal: undefined }).to(s).d, c.terminal!, () => c, 1e-4);
    }
  });
  it('EUR stops at the limit or at the end of the forecast, whichever comes first', () => {
    for (let i = 0; i < 80; i++) { const c = curve(r, 20, 3000), limit = r.maybe(r.pick([c.initial * r.between(0.005, 0.5), r.between(1, 15)])), years = r.pick([undefined, 30, r.between(2, 45)]), e = D.eur(c, { limit, years }), mine = until(c, limit ?? 0, years ?? 50), on = () => ({ c, limit, years }); same(e.volume, mine.made, on, 1e-3); same(e.years, mine.t, on, 2e-3); expect(e.by).toBe(mine.by); }
  });
  it('a fitted curve gives back the first month and the EUR', () => {
    let fitted = 0;
    for (let i = 0; i < 60; i++) { const a = { firstMonth: r.between(50, 2000), b: r.pick([0, 1, r.between(0.3, 1.4)]), terminal: r.maybe(0.0725) }, target = a.firstMonth * 365 * r.between(0.5, 6), limit = r.maybe(r.between(2, 15)), c = D.fitCurve({ ...a, eur: target }, { limit }); if (!c) continue; fitted++; same(new Walk(c, 200).to(1 / 12).made / (365 / 12), a.firstMonth, () => a, 1e-3); same(until(c, limit ?? 0, 50).made, target, () => ({ a, target, limit }), 3e-3); }
    expect(fitted).toBeGreaterThan(40);
  });
  it('economic limit, a drilling program, and what is left when drilling stops', () => {
    for (let i = 0; i < 40; i++) {
      const fixed = r.between(1000, 60000), margin = r.between(1, 60), e = D.economicLimit({ fixed, margin }); same(e.aMonth * margin, fixed, () => ({ fixed, margin })); same((e.aDay * 365) / 12, e.aMonth, () => ({ fixed, margin }));
      const c = curve(r, 100, 2000), starts = Array.from({ length: r.int(1, 24) }, () => r.pick([0, 1, 2])), one = byMonth(c, 36); D.program(c, starts, 36).forEach((x, t) => same(x, total(starts.map((k, j) => (t >= j ? k * one[t - j] : 0))), () => ({ c, starts, t }), 1e-4));
      const years = r.int(1, 8), left = D.afterDrillingStops({ curve: c, years, watch: 4 }), field = (later: number) => { let s = 0; const w = new Walk(c, 20); for (let k = 0; k < years * 12; k++) s += w.to((k + 0.5) / 12 + later).q; return s; }, now = field(0); left.left.forEach((x, y) => same(x, field(y + 1) / now, () => ({ c, years, y }), 1e-5)); left.lost.forEach((x, y) => same(x, 1 - left.left[y] / (y ? left.left[y - 1] : 1), () => ({ c, years, y })));
    }
  });
  it('refuses a final decline steeper than the first one, and finds no curve for an EUR below the first month', () => { expect(() => D.rateAt({ initial: 100, decline: 0.05, b: 1, terminal: 0.1 }, 1)).toThrow(); expect(D.fitCurve({ firstMonth: 1000, eur: 900, b: 1 })).toBeNull(); });
});

describe('well', () => {
  const r = seeded(21);
  const random = (): W.Well => { const kind = r.pick(['oil', 'gas', 'both']); return { name: 'w', oil: kind === 'gas' ? undefined : curve(r, 40, 1500), gas: kind === 'oil' ? undefined : curve(r, 300, 20000), processing: r.maybe({ yield: r.between(0, 140), shrink: r.between(0, 0.3) }), working: r.pick([1, 0.5, r.between(0.1, 1)]), royalty: r.pick([0, 0.125, 0.25, r.between(0.1, 0.3)]), differential: r.maybe({ oil: r.between(-6, 2), gas: r.between(-1, 0.3), ngl: r.between(-3, 1) }), severance: { oil: r.between(0, 0.1), gas: r.between(0, 0.1) }, adValorem: r.maybe(r.between(0, 0.04)), running: { monthly: r.between(1000, 30000), oil: r.between(0, 10), gas: r.between(0, 0.3) }, moving: r.maybe({ oil: r.between(0, 2), gas: r.between(0, 1) }), cost: r.between(1, 12), wait: r.maybe(r.int(1, 8)), plugging: r.maybe(r.between(0, 0.4)), years: r.pick([5, 20, 50]) }; };

  it('cash, taxes, EUR, NPV, payback and costs for each barrel match my own months', () => {
    for (let i = 0; i < 90; i++) {
      const w = random(), oil = r.between(35, 110), gas = r.between(1.2, 6), ngl = r.maybe(r.between(8, 40)), rate = r.pick([0.1, 0.15]), on = () => ({ w, oil, gas, ngl, rate }), run = W.runWell(w, { oil, gas, ngl }, { rate });
      const all = wellMonths(w, { oil: () => oil, gas: () => gas, ngl: ngl === undefined ? undefined : () => ngl }), kept = all.slice(0, lastMonth(all)), flows = flowsOf(w, kept), spent = w.cost * w.working, sum = (k: keyof Month) => total(kept.map((m) => m[k]));
      expect(run.months.length, JSON.stringify(on())).toBe(kept.length); expect(run.flows.length).toBe(flows.length); run.flows.forEach((x, j) => same(x, flows[j], on, 1e-5));
      same(run.npv, worth(flows, rate), on, 1e-5); same(run.worth, worth(flows, rate) + spent, on, 1e-5); same(run.cash, sum('cash'), on, 1e-5); same(run.eur, sum('boe'), on, 1e-5); same(run.netEur, sum('boe') * w.working * (1 - w.royalty), on, 1e-5); same(run.multiple, sum('cash') / spent, on, 1e-5); same(run.perDollar, worth(flows, rate) / spent, on, 1e-5); same(W.valueWell(w, { oil, gas, ngl }, { rate }).npv, run.npv, on);
      let back = -spent, paid: number | null = null; kept.forEach((m, j) => { back += m.cash; if (paid === null && back >= 0) paid = j + 1; }); expect(run.payback, JSON.stringify(on())).toBe(paid);
      if (!kept.length) continue;
      const each = (k: keyof Month) => (sum(k) * 1e6) / (sum('boe') * w.working); same(run.margin.netback, each('cash'), on, 1e-4); same(run.margin.sales, each('sales'), on, 1e-4); same(run.margin.royalty, each('royalty'), on, 1e-4); same(run.margin.taxes, each('taxes'), on, 1e-4); same(run.margin.running, each('running'), on, 1e-4); same(run.margin.moving, each('moving'), on, 1e-4); same(run.finding.gross, (w.cost * 1e6) / sum('boe'), on, 1e-4); same(run.finding.net, (w.cost * 1e6) / (sum('boe') * (1 - w.royalty)), on, 1e-4); same(run.oilShare, sum('oil') / sum('boe'), on, 1e-4);
    }
  });
  it('the IRR fits the flows for the example wells at the costs they come with', () => {
    let n = 0;
    for (const a of W.AREAS) { if (a.well.cost === 0) continue; for (const oil of [50, 70, 90]) for (const gas of [2.5, 3.5, 5]) { const run = W.runWell(a.well, { oil, gas }), all = rates(run.flows); if (run.irr === null) { expect(total(run.flows)).toBeLessThanOrEqual(0); continue; } n++; same(run.irr, Math.max(...all), () => ({ id: a.id, oil, gas, all }), 1e-4); } }
    expect(n).toBeGreaterThan(30);
  });
  it('a price by year, and a well that waits through a bad year instead of being sealed', () => {
    const w = W.area('midland').well, deck = W.strip([70, 60, 50]); expect([1, 12, 13, 24, 25, 90].map((m) => W.priceIn(deck, m))).toEqual([70, 70, 60, 60, 50, 50]);
    for (const [low, from, to] of [[8, 13, 24], [12, 60, 72]]) { const oil = (m: number) => (m >= from && m <= to ? low : 70), all = wellMonths(w, { oil, gas: () => 3.5, ngl: () => 21 }), kept = all.slice(0, lastMonth(all)), run = W.runWell(w, { oil, gas: 3.5, ngl: 21 }); expect(run.months.length).toBe(kept.length); same(run.npv, worth(flowsOf(w, kept), 0.1), () => [low, from, to], 1e-5); }
  });
  it('a breakeven price put back in leaves nothing', () => {
    for (const a of W.AREAS) { if (a.well.cost === 0) continue; for (const rate of [0, 0.1, 0.2]) { const of = a.well.oil ? 'oil' : 'gas', b = W.breakeven(a.well, W.EXAMPLE_PRICES, { rate, of }); if (b.price === null) continue; const p = { oil: () => (of === 'oil' ? b.price! : 70), gas: () => (of === 'gas' ? b.price! : 3.5) }, all = wellMonths(a.well, p); same(worth(flowsOf(a.well, all.slice(0, lastMonth(all))), rate), 0, () => ({ id: a.id, rate, price: b.price }), 1e-3); } }
  });
  it('net revenue interest is the working interest after royalty', () => { for (const [working, royalty, net] of [[1, 0.25, 0.75], [0.5, 0.2, 0.4], [0.4, 0.125, 0.35]]) same(W.interests({ working, royalty }).net, net, () => [working, royalty]); });

  const quick: W.Well = { ...W.area('midland').well, cost: 1.5, wait: 1 };
  // The well costs $1.5m, is worth $15.9m and pays back in two months. Its flows change sign twice, because sealing it comes last, so two rates fit: -32.7% and about 5,869% a year. The second is the answer, as it is without the $0.1m of plugging. The engine says -32.7%.
  it.fails('IRR of a well that pays back very fast is the positive rate', () => { const run = W.runWell(quick, { oil: 70, gas: 3.5 }); expect(run.npv).toBeGreaterThan(14); expect(run.irr).toBeGreaterThan(50); });
  // The table runs 64%, 316%, 827%, -32.9%, -32.7%. It should go on rising: 1,762% at $50 and 5,869% at $70.
  it.fails('a higher price never lowers the IRR', () => { const t = W.priceTable(quick, { oil: 70, gas: 3.5 }, [20, 30, 40, 50, 70]); for (let i = 1; i < t.length; i++) expect(t[i].irr!).toBeGreaterThan(t[i - 1].irr!); });
  // Texas has no state property tax: counties and school districts set it and collect it (comptroller.texas.gov, property tax basics). The state and the county take a share.
  it.fails('property tax does not go to the state', () => { expect(words(W.monthSteps(W.runWell(W.area('midland').well, { oil: 70, gas: 3.5 })))).not.toMatch(/The state takes a share of what is left, for production tax and property tax/); });
  // A company with half of an $8m well pays $4m, and half of the $0.1m it costs to seal. The sentences say the well costs $4m and sealing it costs $0.05m.
  it.fails('a part interest does not change what the whole well costs', () => { expect(words(W.runWell({ ...W.area('midland').well, working: 0.5 }, { oil: 70, gas: 3.5 }).steps)).not.toMatch(/the \$4m the well costs|\$0\.05m it costs to seal/); });
});

describe('reserves', () => {
  const r = seeded(41);
  const mine = (g: R.Group, price: number) => { const s = g.starts ?? 0, flows = Array<number>(s + 1).fill(0); flows[s] -= g.cost ?? 0; let v = g.first, volume = 0; for (let k = 1; k < 400; k++) { const cash = v * (price * g.keeps - g.perBoe) - g.yearly; if (cash <= 0) break; flows[s + k] = cash; volume += v; v *= 1 - g.decline; } return { volume, cash: total(flows), value: flows[0] + bank(flows.slice(1), 0.1) }; };

  it('SEC price, five-year rule, PV-10, standardized measure, fading cash, haircuts', () => {
    for (let i = 0; i < 120; i++) {
      const ps = Array.from({ length: 12 }, () => r.between(20, 120)); same(R.secPrice(ps).price, total(ps) / 12, () => ps);
      const a = { locations: r.int(1, 900), perYear: r.int(1, 120), years: r.maybe(r.int(1, 8)) }; let left = a.locations; for (let y = 0; y < (a.years ?? 5); y++) left -= Math.min(left, a.perYear); const f = R.fiveYearRule(a); expect([f.counted, f.left], JSON.stringify(a)).toEqual([a.locations - left, left]);
      const cash = Array.from({ length: r.int(1, 30) }, () => r.between(1, 400)), tax = cash.map((x) => x * r.between(0, 0.3)), rate = r.pick([undefined, 0.08]), pv = R.pvTen(cash, rate), s = R.standardizedMeasure({ cash, tax }); same(pv.value, bank(cash, rate ?? 0.1), () => cash); same(pv.total, total(cash), () => cash); same(s.pv10, bank(cash, 0.1), () => cash); same(s.value, bank(cash.map((x, k) => x - tax[k]), 0.1), () => ({ cash, tax }));
      const g = { first: r.between(1, 900), decline: r.between(0, 0.6), rate: r.maybe(r.between(0.05, 0.2)) }; same(R.fading(g).value, bank(Array.from({ length: 2000 }, (_, k) => g.first * Math.pow(1 - g.decline, k)), g.rate ?? 0.1), () => g);
      const parts = R.CATEGORIES.map((c) => ({ category: c.id, value: r.between(0, 500), keep: r.maybe(r.between(0, 1)) })), h = R.haircut(parts); same(h.value, total(parts.map((p) => p.value)), () => parts); same(h.counted, total(parts.map((p, k) => p.value * (p.keep ?? R.CATEGORIES[k].keep))), () => parts);
    }
  });
  it('a class counts only if it earns back its cost, and stops in the year it stops paying', () => {
    let counted = 0;
    for (let i = 0; i < 300; i++) { const category = r.pick(['pdp', 'pdnp', 'pud', 'probable'] as const), g: R.Group = { category, first: r.between(0.5, 20), decline: r.between(0.05, 0.6), keeps: r.between(0.4, 0.9), perBoe: r.between(5, 25), yearly: r.between(0, 40), starts: category === 'pdp' ? undefined : r.int(1, 7), cost: category === 'pdp' ? undefined : r.between(0, 500) }, price = r.between(15, 110), e = R.valueGroup(g, price), m = mine(g, price), on = () => ({ g, price }); expect(e.counts, JSON.stringify(on())).toBe(m.cash > 0); if (!e.counts) continue; counted++; same(e.volume, m.volume, on); same(e.cash, m.cash, on); same(e.value, m.value, on); }
    expect(counted).toBeGreaterThan(80);
    for (const price of [20, 40, 45, 55, 70, 100]) { const e = R.reserveReport(R.EXAMPLE_GROUPS, price); let volume = 0, value = 0; for (const g of R.EXAMPLE_GROUPS) { const m = mine(g, price); if (['pdp', 'pdnp', 'pud'].includes(g.category) && m.cash > 0) { volume += m.volume; value += m.value; } } same(e.proved, volume, () => price); same(e.pv10, value, () => price); }
  });
  it('the roll-forward, reserve life, the recycle ratio, and the rate that takes as much as a haircut', () => {
    for (let i = 0; i < 100; i++) {
      const a = { opening: r.between(200, 900), produced: r.between(10, 90), drilled: r.between(1, 120), bought: r.maybe(r.between(1, 100)), sold: r.maybe(r.between(0, 60)), revised: r.maybe(r.between(-60, 60)), spent: r.maybe(r.between(100, 2000)), paid: r.maybe(r.between(50, 1500)) }, e = R.rollForward(a), closing = a.opening - a.produced + a.drilled + (a.bought ?? 0) - (a.sold ?? 0) + (a.revised ?? 0), on = () => a;
      same(e.closing, closing, on); same(e.change, closing / a.opening - 1, on); same(e.byDrilling, a.drilled / a.produced, on); same(e.all, (a.drilled + (a.bought ?? 0) + (a.revised ?? 0)) / a.produced, on); if (a.spent !== undefined) same(e.finding, a.spent / a.drilled, on); if (e.allIn !== null) same(e.allIn, ((a.spent ?? 0) + (a.paid ?? 0)) / (a.drilled + (a.bought ?? 0)), on);
      same(R.reserveLife({ reserves: a.opening, production: a.produced }).years, a.opening / a.produced, on); const netback = r.between(5, 50), finding = r.between(4, 30); same(R.recycleRatio({ netback, finding }).ratio, netback / finding, () => ({ netback, finding }));
      const flows = Array.from({ length: r.int(2, 20) }, () => r.between(1, 100)), keep = r.between(0.4, 0.98), y = R.rateLikeHaircut(flows, keep); if (y !== null) same(flows[0] + bank(flows.slice(1), y), keep * (flows[0] + bank(flows.slice(1), 0.1)), () => ({ flows, keep }), 1e-5);
    }
  });

  // From $15 to $70 every class comes onto the list and proved reserves go from nothing to 106.2m boe. The engine says "There is no change to compare."
  it.fails('a price that brings all of the reserves back is a change', () => { const m = R.priceMove(R.EXAMPLE_GROUPS, 15, 70); expect(m.after.proved).toBeGreaterThan(100); expect(JSON.stringify(m.say)).not.toMatch(/no change/i); });
  // The undrilled wells go from -$50.2m at $45 to +$244.0m at $70. The engine calls that -5.86, a fall of 586%. A value below zero is no base for a percentage, so the answer is null.
  it.fails('a class that gains value never shows a fall', () => { for (const m of R.priceMove(R.EXAMPLE_GROUPS, 45, 70).rows) if (m.after.value > m.before.value) expect(m.value === null || m.value > 0, m.category.short).toBe(true); });
  // With `keep: 1` for undrilled wells the engine says "These are flowing or as good as flowing". They are not drilled. Say that the buyer counts them in full.
  it.fails('undrilled wells are not flowing, whatever a buyer counts', () => { expect(words(R.haircut([{ category: 'pud', value: 200, keep: 1 }]).steps)).not.toMatch(/flowing/); });
  // Undrilled wells worth -$50m take $30m off what a buyer would pay. Nobody has to drill them, so they count for nothing, as they do in rbl.ts.
  it.fails('wells nobody would drill do not lower the price', () => { expect(R.haircut([{ category: 'pdp', value: 300 }, { category: 'pud', value: -50 }]).counted).toBeCloseTo(300, 6); });
});

describe('the reserve-based loan', () => {
  const r = seeded(51), ids = ['pdp', 'pdnp', 'pud', 'probable', 'possible'] as const, keeps = [1, 0.7, 0.35, 0, 0];
  /** Lets the wells that are not flowing in little by little, until they are at the most the bank allows. */
  const allowed = (flowing: number, other: number, most: number) => { let lo = 0, hi = other; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (m <= most * (flowing + m)) lo = m; else hi = m; } return other <= most * (flowing + other) ? other : lo; };
  const base = (values: readonly number[], keep = keeps, advance = 0.6, most = 0.3) => { const c = values.map((v, i) => Math.max(0, v) * keep[i]), other = total(c.slice(1)); return (c[0] + allowed(c[0], other, most)) * advance; };

  it('the base counts each class, caps the wells that are not flowing, and lends a part of the rest', () => {
    for (let i = 0; i < 250; i++) { const values = ids.map(() => r.pick([0, r.between(1, 900)])), keep = keeps.map((k) => (r.next() < 0.2 ? r.between(0, 1) : k)), advance = r.pick([undefined, r.between(0.4, 0.7)]), cap = r.pick([undefined, r.between(0, 0.9)]), e = B.borrowingBase({ classes: ids.map((category, k) => ({ category, value: values[k], keep: keep[k] })), advance, cap }); same(e.base, base(values, keep, advance, cap), () => ({ values, keep, advance, cap }), 1e-5); }
  });
  it('the base in spring and in fall, at the prices the bank uses', () => {
    for (let i = 0; i < 40; i++) { const spring = r.between(50, 90), fall = r.between(35, 90), drawn = r.between(100, 1100), e = B.redetermine({ groups: R.EXAMPLE_GROUPS, spring, fall, drawn }), at = (p: number) => base(R.EXAMPLE_GROUPS.map((g) => R.valueGroup(g, p * 0.9).value)), on = () => ({ spring, fall, drawn }); same(e.before.base, at(spring), on); same(e.after.base, at(fall), on); same(e.change, at(fall) / at(spring) - 1, on); same(e.line.short, Math.max(0, drawn - at(fall)), on); same(e.line.room, Math.max(0, at(fall) - drawn), on); }
  });
  it('liquidity, the ways out, selling wells and the debt test', () => {
    for (let i = 0; i < 120; i++) {
      const a = { base: r.between(100, 900), promised: r.maybe(r.between(80, 1000)), drawn: r.between(0, 900), letters: r.maybe(r.between(0, 60)), cash: r.maybe(r.between(0, 200)) }, e = B.liquidity(a), left = Math.min(a.base, a.promised ?? a.base) - a.drawn - (a.letters ?? 0); same(e.room, Math.max(0, left), () => a); same(e.short, Math.max(0, -left), () => a); same(e.total, Math.max(0, left) + (a.cash ?? 0), () => a);
      const c = { short: r.between(10, 300), advance: r.between(0.4, 0.7), cutPerDollar: r.between(0, 0.8), over: r.int(1, 12) }, by = new Map(B.cures(c).list.map((x) => [x.id, x.amount])), sold = by.get('sell')!; same(sold - sold * c.cutPerDollar, c.short, () => c); same(by.get('pledge')! * c.advance, c.short, () => c); same(by.get('months')! * c.over, c.short, () => c); same(by.get('pay')!, c.short, () => c); same(by.get('raise')!, c.short, () => c);
      const s = { price: r.between(10, 300), cut: r.between(0, 200) }; same(B.sellWells(s).closes, s.price - s.cut, () => s); const l = { debt: r.between(100, 900), ebitdax: r.between(50, 400), limit: r.maybe(r.between(2.5, 4)) }, q = B.leverageTest(l), most = (l.limit ?? 3.5) * l.ebitdax; same(q.ratio, l.debt / l.ebitdax, () => l); same(q.room, most - l.debt, () => l); expect(q.passes).toBe(l.debt <= most); same((1 - q.fall) * most, l.debt, () => l);
    }
  });
});

describe('hedging', () => {
  const r = seeded(61), long = (kind: 'put' | 'call', strike: number, market: number) => Math.max(0, kind === 'put' ? strike - market : market - strike);
  /** One leg at a time: a bought option pays its owner, a sold one is paid by the producer. */
  const pays = (h: H.Hedge, market: number, local = market): number => { switch (h.kind) { case 'swap': return h.price - market; case 'put': return long('put', h.floor, market) - (h.premium ?? 0); case 'collar': return long('put', h.floor, market) - long('call', h.cap, market) - (h.premium ?? 0); case 'three-way': return long('put', h.floor, market) - long('put', h.sold, market) - long('call', h.cap, market) - (h.premium ?? 0); case 'basis': return h.gap - (local - market); } };
  const all: H.Hedge[] = []; for (let i = 0; i < 40; i++) { const sold = r.between(20, 50), floor = sold + r.between(1, 25), cap = floor + r.between(0.5, 30), premium = r.maybe(r.between(0.2, 6)); all.push({ kind: 'swap', price: floor }, { kind: 'put', floor, premium }, { kind: 'collar', floor, cap, premium }, { kind: 'three-way', sold, floor, cap, premium }, { kind: 'basis', gap: r.between(-10, 3) }); }

  it('every hedge pays what its legs pay, on both sides of every strike', () => {
    let n = 0;
    for (const h of all) { const strikes = h.kind === 'swap' ? [h.price] : h.kind === 'put' ? [h.floor] : h.kind === 'collar' ? [h.floor, h.cap] : h.kind === 'three-way' ? [h.sold, h.floor, h.cap] : [70]; for (const s of strikes) for (const market of [0, s - 10, s - 0.01, s, s + 0.01, s + 10, 150]) for (const local of [undefined, market - 3]) { n++; const e = H.settle(h, market, local); same(H.payoff(h, market, local), pays(h, market, local), () => ({ h, market, local })); same(e.realized, (local ?? market) + pays(h, market, local), () => ({ h, market, local })); } }
    expect(n).toBeGreaterThan(3000);
  });
  it('a quarter partly hedged, a book of hedges, and what they are worth today', () => {
    for (let i = 0; i < 200; i++) {
      const hedge = r.pick(all), market = r.between(30, 110), local = r.maybe(market - r.between(0, 6)), volume = r.between(1, 20), hedged = volume * r.pick([0, 1, r.between(0, 1), r.between(1, 1.5)]), e = H.realizedPrice({ volume, hedged, hedge, market, local }), on = () => ({ hedge, market, local, volume, hedged }); same(e.total, volume * (local ?? market) + hedged * pays(hedge, market, local), on); same(e.average, e.total / volume, on); same(e.extraMade, Math.max(0, hedged - volume) * pays(hedge, market, local), on);
      const n = r.int(1, 6), produced = Array.from({ length: n }, () => r.between(1, 5)), markets = Array.from({ length: n }, () => r.between(30, 100)), positions = [0, 1].map(() => ({ hedge: r.pick(all), volumes: Array.from({ length: n }, () => r.pick([0, r.between(0, 4)])) })), b = H.hedgeBook({ produced, positions, markets }), each = markets.map((m, q) => total(positions.map((p) => p.volumes[q] * pays(p.hedge, m)))), covered = markets.map((_, q) => total(positions.map((p) => (p.hedge.kind === 'basis' ? 0 : p.volumes[q])))); same(b.settled, total(each), () => ({ produced, positions, markets })); same(b.share, total(covered) / total(produced), () => ({ produced, positions })); expect(b.over).toEqual(covered.flatMap((c, q) => (c > produced[q] + 1e-9 ? [q + 1] : [])));
      if (hedge.kind === 'basis' || ('premium' in hedge && hedge.premium)) continue; const rate = r.pick([0, 0.05, 0.1]); let v = 0; for (let q = 0; q < n; q++) v += (produced[q] * pays(hedge, markets[q])) / Math.pow(1 + rate, (q + 1) / 4); same(H.markToMarket({ hedge, volumes: produced, forwards: markets, rate }).value, v, () => ({ hedge, produced, markets, rate }));
    }
  });
  it('the chart and the table show the price after the hedge, with the barrel that has no hedge first', () => {
    const some = all.filter((h) => h.kind !== 'basis').slice(0, 8), chart = H.payoffChart(some, 30, 120, 19), rows = H.hedgeTable(some, [40, 60, 90]).rows; expect(chart.x.length).toBe(19);
    chart.series.forEach((line, i) => line.values.forEach((v, k) => { const market = 30 + 5 * k; same(v, market + (i ? pays(some[i - 1], market) : 0), () => ({ hedge: some[i - 1], market })); })); some.forEach((h, i) => expect(rows[i + 1].slice(1)).toEqual([40, 60, 90].map((m) => `$${(m + pays(h, m)).toFixed(2)}`)));
  });
  it('what a hedge saves in a bad year', () => { for (let i = 0; i < 60; i++) { const a = { before: r.between(400, 900), after: r.between(50, 400), share: r.between(0, 1), debt: r.between(100, 1500) }, e = H.protect(a), x = a.after * (1 - a.share) + a.before * a.share; same(e.ebitdax, x, () => a); same(e.leverage!.open, a.debt / a.after, () => a); same(e.leverage!.hedged, a.debt / x, () => a); } });

  const put: H.Hedge = { kind: 'put', floor: 60, premium: 3 };
  // The file says a premium counts on the day the hedge pays out. A $60 put for $3, on 1m barrels a quarter, pays -$3m at $70 and +$2m at $55, so -$1m, and that is what hedgeBook says. markToMarket says +$5m and never mentions the premium. Take it off, or say it has been paid already.
  it.fails('a hedge that is worth something today counts its premium, or says that it does not', () => { const e = H.markToMarket({ hedge: put, volumes: [1, 1], forwards: [70, 55], rate: 0 }); expect(Math.abs(e.value + 1) < 1e-9 || /premium/i.test(words(e.steps))).toBe(true); });
  // A bought put never makes its owner pay more than the premium. The sentence belongs to swaps and to calls that were sold.
  it.fails('a company with too many puts owes nothing when prices rise', () => { const e = H.hedgeBook({ produced: [1, 1], positions: [{ hedge: { kind: 'put', floor: 60 }, volumes: [1.5, 1.5] }], markets: [70, 72] }); expect(e.settled).toBe(0); expect(words(e.steps)).not.toMatch(/If prices rise it owes money/); });
  // At $59 and $58 the $60 put pays $1 and $2, less than its premium of $3. The hedges cost money while the barrels sold for less than the floor, so nothing made up for it.
  it.fails('a premium that is lost just under the floor is not made up by better sales', () => { const e = H.hedgeBook({ produced: [2, 2], positions: [{ hedge: put, volumes: [1, 1] }], markets: [59, 58] }); expect(e.settled).toBeLessThan(0); expect(words(e.steps)).not.toMatch(/sold for more to make up for it/); });
  // Twice as many barrels hedged as produced: the swaps lose $52m, and the barrels bring in $26m more than at $68. Only half is made up.
  it.fails('barrels that were never produced make up for nothing', () => { const e = H.hedgeBook({ produced: [1, 1], positions: [{ hedge: { kind: 'swap', price: 68 }, volumes: [2, 2] }], markets: [80, 82] }); expect(e.settled).toBeCloseTo(-52, 6); expect(words(e.steps)).not.toMatch(/sold for more to make up for it/); });
  // The market is at $90 and the company's own barrel brings $86. The engine calls $86 "the market price", and the $90 that explains the $12 loss at a $78 cap is never named.
  it.fails('the price of the local barrel is not called the market price', () => { expect(words(H.realizedPrice({ volume: 10, hedged: 6, hedge: { kind: 'collar', floor: 60, cap: 78 }, market: 90, local: 86 }).steps)).not.toMatch(/market price of \$86/); });
});

describe('metrics', () => {
  const r = seeded(71);
  it('EBITDAX, the multiples, the flowing barrel and the price of land', () => {
    for (let i = 0; i < 200; i++) {
      const a = { netIncome: r.between(-300, 600), interest: r.between(0, 150), tax: r.between(-80, 200), dda: r.between(50, 600), exploration: r.maybe(r.between(0, 90)), impairment: r.maybe(r.between(0, 400)), paperHedgeLoss: r.maybe(r.between(-200, 200)), stockPay: r.maybe(r.between(0, 60)) }, x = M.ebitdax(a), up = a.netIncome + a.tax + a.interest + a.dda; same(x.ebitda, up, () => a); same(x.ebitdax, up + (a.exploration ?? 0) + (a.impairment ?? 0) + (a.paperHedgeLoss ?? 0), () => a);
      const t = { equity: r.between(500, 9000), netDebt: r.between(1, 3000), ebitdax: r.between(100, 2500), production: r.between(5000, 500000), proved: r.between(50, 3000), price: r.between(5, 90), nav: r.between(5, 90), freeCash: r.between(-300, 900) }, got = new Map(M.multiples(t).measures.map((m) => [m.id, m.value])), ev = t.equity + t.netDebt; same(got.get('evEbitdax')!, ev / t.ebitdax, () => t); same(got.get('evFlowing')!, (ev * 1e6) / t.production, () => t); same(got.get('evProved')!, ev / t.proved, () => t); same(got.get('priceNav')!, t.price / t.nav, () => t); same(got.get('freeCashYield')!, t.freeCash / t.equity, () => t); same(got.get('debtEbitdax')!, t.netDebt / t.ebitdax, () => t);
      const f = { paid: r.between(8000, 90000), production: r.between(3000, 90000), margin: r.between(8, 45), decline: r.between(0.05, 0.6), rate: r.maybe(r.between(0.05, 0.2)) }, e = M.flowingBarrel(f), cash = (f.margin * 365 * f.production) / 1e6; same(e.price, (f.paid * f.production) / 1e6, () => f); same(e.multiple, (f.paid * f.production) / 1e6 / cash, () => f); same(e.worth, bank(Array.from({ length: 1500 }, (_, y) => cash * Math.pow(1 - f.decline, y)), f.rate ?? 0.1), () => f);
      const l = { price: r.between(900, 3000), production: r.between(0, 20000), perFlowing: r.between(20000, 45000), acres: r.between(5000, 90000), locations: r.int(20, 600) }, d = M.landPrice(l), land = l.price - (l.production * l.perFlowing) / 1e6; same(d.land, land, () => l); same(d.perAcre, (land * 1e6) / l.acres, () => l); same(d.headline, (l.price * 1e6) / l.acres, () => l); same(d.perLocation, land / l.locations, () => l);
    }
  });
  it('netback and its breakeven, all-in cost, standing still, new barrels, upkeep and a day of sales', () => {
    for (let i = 0; i < 200; i++) {
      const a = { benchmark: r.between(30, 100), discount: r.maybe(r.between(-1, 8)), royalty: r.pick([0, 0.125, 0.25]), tax: r.between(0, 0.1), running: r.between(4, 20), moving: r.maybe(r.between(0, 5)) }, keeps = (b: number) => { const own = (b - (a.discount ?? 0)) * (1 - a.royalty); return own - own * a.tax - a.running - (a.moving ?? 0); }, e = M.netback(a); same(e.netback, keeps(a.benchmark), () => a); same(e.perNet, keeps(a.benchmark) / (1 - a.royalty), () => a); same(keeps(e.breakeven), 0, () => a);
      const c = { running: r.between(4, 15), moving: r.maybe(r.between(0, 5)), taxes: r.between(1, 7), overhead: r.between(1, 4), interest: r.between(0, 6), finding: r.between(5, 20) }, price = r.between(20, 90), cash = c.running + (c.moving ?? 0) + c.taxes + c.overhead + c.interest, all = M.allInCost(price, c); same(all.cash, cash, () => c); same(all.allIn, cash + c.finding, () => c); same(all.margin, price - cash - c.finding, () => c);
      const s = { production: r.between(5000, 300000), decline: r.between(0.05, 0.6), perFlowing: r.between(15000, 60000), ebitdax: r.between(100, 3000) }, u = M.standStill(s), cost = (s.production * s.decline * s.perFlowing) / 1e6; same(u.capital, cost, () => s); same(u.left, s.ebitdax - cost, () => s); const k = { spent: r.between(50, 3000), start: s.production, decline: r.between(0.2, 0.5), end: s.production * r.between(0.85, 1.4) }, n = M.capitalEfficiency(k), added = k.end - k.start * (1 - k.decline); same(n.added, added, () => k); same(n.perFlowing, (k.spent * 1e6) / added, () => k);
      const m = { multiple: r.between(3, 14), ebitda: 500, upkeep: r.between(0, 450) }; same(M.afterUpkeep(m).multiple * (500 - m.upkeep), m.multiple * 500, () => m); const made = { oil: r.between(1, 90000), gas: r.between(1, 900000), ngl: r.between(1, 30000) }, p = { oil: r.between(30, 100), gas: r.between(1, 7), ngl: r.maybe(r.between(8, 40)) }, day = M.dailySales(made, p), parts = [made.oil * p.oil, made.gas * p.gas, made.ngl * (p.ngl ?? 0.3 * p.oil)]; same(day.total, total(parts), () => ({ made, p })); same(total(day.rows.map((x) => x.ofVolume)), 1, () => made); same(total(day.rows.map((x) => x.ofSales ?? 0)), 1, () => made);
    }
  });
  it('the middle of a group of producers, and a target valued on it', () => {
    const middle = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
    for (const n of [3, 4, 5]) { const peers = M.PEERS.slice(0, n), c = M.energyComps(peers).median, ev = (p: M.EnergyPeer) => p.equity + p.netDebt; same(c.evEbitdax, middle(peers.map((p) => ev(p) / p.ebitdax)), () => n); same(c.evFlowing, middle(peers.map((p) => (ev(p) * 1e6) / p.production)), () => n); same(c.evProved, middle(peers.map((p) => ev(p) / p.proved)), () => n); const t = { netDebt: 500, ebitdax: 400, production: 40000, proved: 150, shares: 60, oil: 0.5, decline: 0.3 }, v = M.valueAt(t, c); same(v.rows[0].perShare, (c.evEbitdax! * 400 - 500) / 60, () => n); same(v.rows[1].perShare, (c.evFlowing! * 0.04 - 500) / 60, () => n); same(v.rows[2].perShare, (c.evProved! * 150 - 500) / 60, () => n); }
  });

  // -$20m of EBITDA and $480m of EBITDAX, with "A company on full cost has none on its income statement, so its EBITDA and EBITDAX are the same on this line." They differ by $500m, and "none" now points at the write-down, which is what full cost companies take when they fail the ceiling test (Regulation S-X 4-10(c)(4)). Say it only when nothing else is put back, and name the exploration cost.
  for (const [name, more] of [['a write-down', { impairment: 500 }], ['a paper loss on hedges', { paperHedgeLoss: 40 }], ['a paper gain on hedges', { paperHedgeLoss: -40 }]] as const) it.fails(`EBITDA and EBITDAX are not called the same after ${name}`, () => { const e = M.ebitdax({ netIncome: 200, interest: 60, tax: 70, dda: 300, ...more }); expect(e.ebitda).not.toBeCloseTo(e.ebitdax, 6); expect(words(e.steps)).not.toMatch(/EBITDA and EBITDAX are the same/); });
  // Production falls from 70,000 to 60,000. The old wells lost 24,500 and the new ones brought 14,500, so they made up for part of it.
  it.fails('new wells do not make up for the decline when production falls', () => { expect(words(M.capitalEfficiency({ spent: 700, start: 70000, end: 60000, decline: 0.35 }).steps)).not.toMatch(/new ones made up for that too/); });
  // Net cash above the market value gives an EV of -$400m and "-1.0x EBITDAX". The engine leaves debt to EBITDAX out when there is net cash, and should leave these out as well.
  it.fails('a multiple of a value below zero is left out', () => { for (const m of M.multiples({ equity: 100, netDebt: -500, ebitdax: 400, production: 40000, proved: 150 }).measures) expect(m.value, m.id).toBeGreaterThanOrEqual(0); });
  // The comment on PEERS says Cinder Mesa Energy is the producer with a full NAV in nav.ts. Everything else about the two agrees.
  it.fails('Cinder Mesa Energy makes the same share of oil in both files', () => { const peer = M.PEERS.find((p) => p.name === 'Cinder Mesa Energy')!, full = N.PRODUCERS.find((p) => p.name === 'Cinder Mesa Energy')!; expect(peer.oil).toBeCloseTo(full.base.mix.oil, 6); });
});

describe('net asset value', () => {
  const r = seeded(81), wells = W.AREAS.filter((a) => a.well.cost > 0).map((a) => a.well), yr = (d: N.ByYear, y: number) => (typeof d === 'number' ? d : d[Math.min(y, d.length) - 1]);
  const producer = (): N.Producer => { const a = r.between(0, 1), b = r.between(0, 1 - a); return { name: 'p', base: { rate: r.between(2000, 90000), mix: { oil: a, gas: b, ngl: 1 - a - b }, decline: Array.from({ length: r.int(1, 6) }, () => r.between(0.05, 0.45)), taxes: r.between(0, 0.1), perBoe: r.between(3, 14), yearly: r.maybe(r.between(0, 30)), differential: r.maybe({ oil: r.between(-4, 0), gas: r.between(-1, 0), ngl: r.between(-2, 0) }) }, areas: Array.from({ length: r.int(0, 2) }, () => ({ name: 'a', well: r.pick(wells), locations: r.int(1, 60), perYear: r.int(5, 30), keep: r.between(0.3, 1), begins: r.maybe(r.int(0, 3)), rate: r.maybe(0.15) })), other: r.maybe([{ name: 'pipes', value: r.between(0, 200) }]), hedges: r.maybe(r.between(-80, 80)), overhead: { yearly: r.between(0, 60), years: r.int(1, 25) }, plugging: r.maybe(r.between(0, 80)), debt: r.between(0, 900), cash: r.between(0, 200), shares: r.between(20, 200), price: r.between(2, 60) }; };

  it('the whole NAV, and what the share price pays for, match my own year by year', () => {
    for (let i = 0; i < 14; i++) {
      const p = producer(), deck = (lo: number, hi: number): N.ByYear => (r.next() < 0.5 ? r.between(lo, hi) : [r.between(lo, hi), r.between(lo, hi)]), pr: N.YearPrices = { oil: deck(45, 100), gas: deck(2, 6) }, mid = r.next() < 0.5, half = mid ? 0.5 : 0, e = N.runNav(p, pr, { mid }), on = () => ({ pr, mid, base: p.base, areas: p.areas.map((x) => [x.well.name, x.locations, x.perYear, x.begins, x.rate]) }), dif = p.base.differential ?? {};
      const cash: number[] = []; let q = p.base.rate; for (let y = 1; y <= 60; y++) { const k = Math.pow(1 - p.base.decline[Math.min(y, p.base.decline.length) - 1], 1 / 365); let made = 0; for (let d = 0; d < 365; d++) { made += (q + q * k) / 2; q *= k; } const each = p.base.mix.oil * (yr(pr.oil, y) + (dif.oil ?? 0)) + p.base.mix.gas * 6 * (yr(pr.gas, y) + (dif.gas ?? 0)) + p.base.mix.ngl * (0.3 * yr(pr.oil, y) + (dif.ngl ?? 0)); cash.push((made / 1e6) * (each * (1 - p.base.taxes) - p.base.perBoe) - (p.base.yearly ?? 0)); }
      let last = 0, top = 0, run = 0; cash.forEach((c, y) => { run += c; if (run > top) { top = run; last = y + 1; } }); let flowing = 0; for (let y = 0; y < last; y++) flowing += cash[y] / Math.pow(1.1, y + 1 - half); same(e.base.value, flowing, on, 3e-4);
      let undrilled = 0; for (const x of p.areas) { let left = x.locations, y = (x.begins ?? 0) + 1; const rate = x.rate ?? 0.1; while (left > 0) { const n = Math.min(left, x.perYear), t = y - half, after = Math.round(12 * t), at = (d: N.ByYear) => (m: number) => yr(d, Math.max(1, Math.ceil(m / 12))), all = wellMonths(x.well, { oil: at(pr.oil), gas: at(pr.gas) }, after); undrilled += (n * x.keep * Math.max(0, worth(flowsOf(x.well, all.slice(0, lastMonth(all))), rate))) / Math.pow(1 + rate, t); left -= n; y++; } } same(e.undrilled, undrilled, on, 1e-3);
      let office = 0; for (let y = 1; y <= p.overhead.years; y++) office += p.overhead.yearly / Math.pow(1.1, y - half); const rest = flowing + total((p.other ?? []).map((o) => o.value)) + (p.hedges ?? 0) - office - (p.plugging ?? 0), equity = rest + undrilled - p.debt + p.cash; same(e.equity, equity, on, 1e-3); same(e.perShare, equity / p.shares, on, 1e-3); same(e.flowingOnly, (equity - undrilled) / p.shares, on, 1e-3);
      const im = N.impliedByPrice(p, pr, { mid }), ev = p.price! * p.shares + p.debt - p.cash; same(im.ev, ev, on); same(im.paid, ev - rest, on, 1e-3); if (im.price !== null) same(N.runNav(p, { ...pr, [im.priced]: im.price }, { mid }).perShare, p.price!, on, 1e-4);
    }
  });
  it('the last page, the grid, the wait for undrilled wells, the gap to the share price, and the lever', () => {
    const c = N.PRODUCERS[0], grid = N.navGrid(c, { oil: 70, gas: 3.5 }, [60, 80], [0.08, 0.12]).values; [60, 80].forEach((oil, i) => [0.08, 0.12].forEach((rate, j) => same(grid[i][j], N.runNav(c, { oil, gas: 3.5 }, { rate }).perShare, () => ({ oil, rate }))));
    for (let i = 0; i < 200; i++) {
      const p = { flowing: r.between(100, 5000), undrilled: r.between(0, 4000), hedges: r.maybe(r.between(-300, 300)), overhead: r.between(0, 700), plugging: r.maybe(r.between(0, 200)), netDebt: r.between(-300, 3000), shares: r.between(10, 400), price: r.between(1, 80) }, e = N.navFromParts(p), equity = p.flowing + p.undrilled + (p.hedges ?? 0) - p.overhead - (p.plugging ?? 0) - p.netDebt; same(e.equity, equity, () => p); same(e.perShare, equity / p.shares, () => p); if (equity > 0) same(e.priceToNav, (p.price * p.shares) / equity, () => p); else expect(e.priceToNav).toBeNull();
      const v = { locations: r.int(1, 400), perYear: r.int(1, 80), each: r.between(0.5, 12), rate: r.between(0.01, 0.25), keep: r.between(0.1, 1) }, yearly: number[] = []; for (let left = v.locations; left > 0; left -= v.perYear) yearly.push(Math.min(left, v.perYear) * v.each); const n = N.inventory(v); same(n.value, bank(yearly, v.rate) * v.keep, () => v); expect(n.years).toBe(yearly.length);
      const g = { nav: r.between(2, 90), price: r.between(1, 90), oil: r.between(40, 110), perDollar: r.between(0.1, 4), undrilled: r.between(0, 60) }, q = N.closeTheGap(g); same(g.nav + (q.oil - g.oil) * g.perDollar, g.price, () => g); same(g.nav - g.undrilled + q.undrilled!, g.price, () => g);
      const l = { kept: r.between(30, 90), cost: r.between(0, 25), wells: 3000, debt: r.between(0, 2500), move: r.between(-0.15, 0.4) }, k = N.priceLever(l), after = (3000 * (l.kept * (1 + l.move) - l.cost)) / (l.kept - l.cost); same(k.after.wells, after, () => l); same(k.shares, (after - l.debt) / (3000 - l.debt) - 1, () => l);
    }
  });

  // At $38 oil a new Delaware well brings back 1.05 times its cost and earns 1.3% a year. It fails the test at 10%, and it does earn back its cost. reserves.ts says it right: "It still earns back its cost, but not 10% a year on top".
  it.fails('a well that earns back its cost, but not ten percent, is not said to lose it', () => { const c = N.PRODUCERS[0], p = { oil: 38, gas: 3.5 }; expect(W.runWell(c.areas[0].well, p).multiple).toBeGreaterThan(1); expect(words(N.runNav(c, p).steps)).not.toMatch(/does not earn back its cost/); });
  // Oil is at $25 for four years and then at $70. In the first year a well loses money, so none is drilled, and yet 40 of the 320 places are used up: "The first ones are worth $0m each on the day they are drilled." A place that is not drilled is still there. With the 40 waiting a year the land is worth $1,482m before the haircut, and the engine says $1,309m.
  it.fails('places that are not drilled in a bad year are still there', () => { const c = N.PRODUCERS[0], a = N.runArea(c.areas[0], { oil: [25, 25, 25, 25, 70], gas: 3.5 }); expect(total(a.rows.filter((x) => x.each > 0).map((x) => x.wells))).toBe(320); });
  // Debt of $2,700m on wells worth $3,000m. A 20% fall in price takes a third off the wells, so nothing is left for the shares, and the lenders are $700m short. The engine says the shares fall by 333%. Shares cannot lose more than all of their value.
  it.fails('shares never lose more than everything', () => { expect(N.priceLever({ kept: 50, cost: 20, wells: 3000, debt: 2700, move: -0.2 }).shares).toBeGreaterThanOrEqual(-1); });
});

describe('sentences that are wrong when two numbers are equal, or one is zero', () => {
  const wrong: [string, () => string, RegExp][] = [
    // $612.5m of upkeep against $612.5m of EBITDAX. It costs all that the company earns, not more.
    ['standing still costs exactly what the company earns', () => words(M.standStill({ production: 70000, decline: 0.35, perFlowing: 25000, ebitdax: 612.5 }).steps), /costs more than the company earns/],
    // A price of $30 against an all-in cost of $30. It covers everything and leaves nothing.
    ['the price is exactly the all-in cost', () => words(M.allInCost(30, { running: 10, taxes: 4, overhead: 3, interest: 2, finding: 11 }).steps), /cannot replace what it sells/],
    // The wells are worth the price. They do not fall "$0m short", and nothing has to come from wells still to be drilled.
    ['flowing barrels are worth exactly what they cost', () => words(M.flowingBarrel({ paid: 36500, production: 1000, margin: 30, decline: 0.2 }).steps), /fall \$0m short/],
    // Land with no production. $48,000 an acre is the right answer here, and the sentence calls it the mistake to avoid.
    ['land that comes with no production', () => words(M.landPrice({ price: 480, production: 0, perFlowing: 30000, acres: 10000 }).steps), /mistake to avoid/],
    // The shares trade at NAV, so nobody believes anything better or worse.
    ['the shares trade exactly at NAV', () => words(N.closeTheGap({ nav: 30, price: 30, oil: 70, perDollar: 1.2, undrilled: 20 }).steps), /believes something better/],
    // The share price is the NAV, so the market pays for all of the wells and not for more.
    ['the market pays for exactly the undrilled wells', () => { const c = N.PRODUCERS[0], p = { oil: 70, gas: 3.5 }; return words(N.impliedByPrice({ ...c, price: N.runNav(c, p).perShare }, p).steps); }, /pays more than that/],
    // $20 of undrilled wells and a gap of $20. Giving them no value closes the gap exactly.
    ['the gap is exactly the undrilled wells', () => words(N.closeTheGap({ nav: 30, price: 10, oil: 70, perDollar: 1.2, undrilled: 20 }).steps), /would not close the gap/],
    // The well starts at 5 barrels a day with a limit of 10. It never pays, so it does not "fall to 10".
    ['a well that starts below its limit', () => words(D.eur({ initial: 5, decline: 0.1, b: 0 }, { limit: 10 }).steps), /falls to 10 barrels a day after 0 years/],
    // On an exponential curve every well falls by the same share, old or young. The engine's own numbers say 32.97% in each year.
    ['drilling stops and the curve never eases', () => words(D.afterDrillingStops({ curve: { initial: 100, decline: 0.4, b: 0 }, years: 5, watch: 3 }).steps), /young wells, which fall fastest|older wells fall more gently/],
  ];
  for (const [name, said, not] of wrong) it.fails(name, () => { expect(said()).not.toMatch(not); });

  // Taking nothing off should print "- $0m". It prints "+ $0m" wherever a zero is taken off: here, in the standardized measure with no tax, and in a sale of wells the bank counts for nothing.
  it.fails('taking off nothing is not printed as adding', () => { expect(sums(B.liquidity({ base: 500, drawn: 0 }).steps)).not.toMatch(/\+ \$0m/); });
  // 1.5 wells a year for five years are 7.5 wells. The sum on the screen reads "2 * 5 = 8". Refuse a pace that is not whole, or print it.
  it.fails('the sum under the five-year rule can be done by hand', () => { let shown = ''; try { shown = sums(R.fiveYearRule({ locations: 12, perYear: 1.5 }).steps); } catch { return; } expect(shown).not.toMatch(/2 \* 5 = 8/); });
  // With no discounting the sum divides by 0%.
  it.fails('no sum divides by zero', () => { expect(sums(N.inventory({ locations: 50, perYear: 10, each: 10, rate: 0 }).steps)).not.toMatch(/\/ 0%/); });
});
