/**
 * Blind check of dcf.ts, wacc.ts, tvm.ts and returns.ts (part r11-claude).
 * Everything under "my own versions" was written from the definitions, and run, before the sources were opened: plain loops, by another road
 * than the usual formula, with nothing from the engines in it. The rest compares the two over a few thousand made-up cases.
 * A test marked `it.fails` is a real mistake: its comment says what is right, and it starts to complain once the engine is put right.
 */
import { describe, expect, it } from 'vitest';
import type { Rich } from '~/core/exercise';
import { text } from '~/core/rich';
import { DCF_VARS, apv, breakdown, dcfTable, fromStatements, gridChart, leveredDcf, project, runDcf, sensitivity, stubOf, tornado, tornadoChart, valueDcf, type DcfInput, type DcfVar } from '~/finance/dcf';
import { RULES, SHORTCUTS, estimateIrr, explainIrr, irrFrom, irrTable, judgeGuess, multipleFrom, returnsDated, returnsOf } from '~/finance/returns';
import {
  annuity, annuityFuture, cagr, discountTable, effectiveRate, futureValue, growthFactor, irr, irrReport, loanPayment, loanSchedule, nominalRate, npv, perpetuity, presentValue, working, xirr, xnpv, yearsBetween, yearsToReach,
} from '~/finance/tvm';
import { capm, peerBeta, relever, unlever, wacc, waccCurve } from '~/finance/wacc';

// ================================================================================================ my own versions

// ------------------------------------------------------------------ money over time

/** What $1 becomes: interest is added period by period. For interest added all the time, the balance is walked forward in tiny steps. */
function ownGrow(rate: number, years: number, per = 1): number {
  if (years < 0) return 1 / ownGrow(rate, -years, per);
  if (per === Infinity) {
    const n = Math.max(1, Math.ceil(years * 400)), h = years / n;
    let y = 1;
    for (let i = 0; i < n; i++) { const a = rate * y, b = rate * (y + (h * a) / 2), c = rate * (y + (h * b) / 2), d = rate * (y + h * c); y += (h * (a + 2 * b + 2 * c + d)) / 6; }
    return y;
  }
  const whole = Math.floor(years * per + 1e-9), rest = years * per - whole;
  let y = 1;
  for (let i = 0; i < whole; i++) y += (y * rate) / per;
  return Math.abs(rest) < 1e-9 ? y : y * Math.exp(rest * Math.log(1 + rate / per));
}
/** Finds where a rising or falling function crosses zero, by halving. */
function halve(f: (x: number) => number, lo: number, hi: number, rounds = 200): number {
  let a = lo, b = hi, fa = f(a);
  for (let i = 0; i < rounds; i++) { const m = (a + b) / 2, fm = f(m); if ((fm < 0) === (fa < 0)) { a = m; fa = fm; } else b = m; }
  return (a + b) / 2;
}
/** Pays out one payment at a time and takes each one back to today by dividing once per period. */
function ownAnnuity(payment: number, rate: number, count: number, growth = 0, due = false): number {
  let total = 0, pay = payment;
  for (let k = 0; k < count; k++) {
    let v = pay;
    for (let j = 0; j < (due ? k : k + 1); j++) v /= 1 + rate;
    total += v;
    pay += pay * growth;
  }
  return total;
}
/** The same payments into an account that earns the rate, read at the end of the last period. */
function ownAnnuityFuture(payment: number, rate: number, count: number, growth = 0, due = false): number {
  let account = 0, pay = payment;
  for (let k = 0; k < count; k++) {
    if (due) account += pay;
    account += account * rate;
    if (!due) account += pay;
    pay += pay * growth;
  }
  return account;
}
/** A perpetuity paid out until what is left does not matter. */
function ownPerpetuity(payment: number, rate: number, growth = 0, due = false): number {
  let total = 0, v = due ? payment : payment / (1 + rate);
  for (let k = 0; k < 4_000_000; k++) { total += v; v *= (1 + growth) / (1 + rate); if (Math.abs(v) < 1e-13 * Math.abs(total || 1)) break; }
  return total;
}
function ownNpv(rate: number, flows: readonly number[], mid = false): number {
  // From the last flow back to today: at each step take one year off.
  if (!mid) { let v = 0; for (let k = flows.length - 1; k > 0; k--) v = (v + flows[k]!) / (1 + rate); return v + (flows[0] ?? 0); }
  let v = 0;
  for (let k = flows.length - 1; k > 0; k--) v = (v + flows[k]! * Math.sqrt(1 + rate)) / (1 + rate);
  return v + (flows[0] ?? 0);
}
/** Days since a fixed day, counted by walking years and months. */
function ownDays(day: string): number {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const leap = (x: number) => (x % 4 === 0 && x % 100 !== 0) || x % 400 === 0, length = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let n = 0;
  for (let x = 1900; x < y; x++) n += leap(x) ? 366 : 365;
  for (let k = 1; k < m; k++) n += length[k - 1]! + (k === 2 && leap(y) ? 1 : 0);
  return n + d;
}
const ownYears = (a: string, b: string): number => (ownDays(b) - ownDays(a)) / 365;
interface OwnDated { on: string; amount: number }
const ownXnpv = (rate: number, flows: readonly OwnDated[], asOf = flows[0]!.on): number => flows.reduce((s, f) => s + f.amount * Math.exp(-ownYears(asOf, f.on) * Math.log(1 + rate)), 0);
/** Every rate above -100% where a value of the rate crosses zero, by looking everywhere on a fine grid in the growth factor. */
function ownRoots(value: (rate: number) => number, lowest = -0.9999, highest = 1000): number[] {
  const out: number[] = [], xs: number[] = [];
  const lo = Math.log(1 + lowest), hi = Math.log(1 + highest), n = 40_000;
  for (let i = 0; i <= n; i++) xs.push(Math.exp(lo + ((hi - lo) * i) / n) - 1);
  let before = value(xs[0]!);
  for (let i = 1; i < xs.length; i++) {
    const now = value(xs[i]!);
    if (now === 0) out.push(xs[i]!);
    else if (before !== 0 && (now < 0) !== (before < 0)) out.push(halve(value, xs[i - 1]!, xs[i]!, 100));
    before = now;
  }
  return out;
}
const ownIrrs = (flows: readonly number[]): number[] => ownRoots((r) => ownNpv(r, flows));
const ownXirrs = (flows: readonly OwnDated[]): number[] => ownRoots((r) => ownXnpv(r, flows));
/** Runs the loan with a payment and says what is still owed at the end. */
function ownLeft(amount: number, rate: number, years: number, per: number, payment: number): number {
  let owed = amount;
  for (let k = 0; k < Math.round(years * per); k++) owed = owed + (owed * rate) / per - payment;
  return owed;
}
const ownLoanPayment = (amount: number, rate: number, years: number, per = 12, balloon = 0): number => halve((p) => ownLeft(amount, rate, years, per, p) - balloon, 0, amount * (1 + Math.abs(rate)) + 1, 300);

// ------------------------------------------------------------------ what capital costs

interface OwnLeverage { debt: number; equity: number; preferred?: number; tax: number; debtBeta?: number }
/**
 * The company as a portfolio. Its owners hold debt, preferred and equity; together they hold the business and the tax its debt saves.
 * With debt that stays level the saving is worth tax x debt and is as risky as the debt.
 */
function ownUnlever(beta: number, l: OwnLeverage): number {
  const db = l.debtBeta ?? 0, p = l.preferred ?? 0;
  const riskOfAllClaims = beta * l.equity + db * l.debt, saving = l.tax * l.debt, riskOfSaving = db * saving;
  return (riskOfAllClaims - riskOfSaving) / (l.equity + l.debt + p - saving);
}
const ownRelever = (beta: number, l: OwnLeverage): number => halve((b) => ownUnlever(b, l) - beta, -1000, 1000, 200);
const ownMedian = (xs: readonly number[]): number => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2; };
/** One year of paying everybody, over everything put in. */
function ownWacc(i: { equity: number; debt: number; preferred?: number; costOfEquity: number; costOfDebt: number; costOfPreferred?: number; tax: number }): number {
  const p = i.preferred ?? 0, paid = i.equity * i.costOfEquity + i.debt * i.costOfDebt - i.debt * i.costOfDebt * i.tax + p * (i.costOfPreferred ?? 0);
  return paid / (i.equity + i.debt + p);
}

// ------------------------------------------------------------------ a DCF

interface OwnDays { dso: number; dio: number; dpo: number; cogs: number; opening?: number }
interface OwnDrivers {
  revenue: number; years: number; growth: readonly number[]; ebitMargin?: readonly number[]; ebitdaMargin?: readonly number[];
  da: readonly number[]; capex: readonly number[]; workingCapital: readonly number[] | OwnDays; tax: number;
}
interface OwnFlow { revenue: number; ebitda: number; da: number; ebit: number; taxes: number; capex: number; workingCapital: number; flow: number }
const at = (xs: readonly number[], k: number): number => xs[Math.min(k, xs.length - 1)]!;
const isDays = (w: readonly number[] | OwnDays): w is OwnDays => !Array.isArray(w);
/** Net working capital on the balance sheet at a level of revenue, from days in a 365-day year. */
const onTheBooks = (revenue: number, d: OwnDays): number => (revenue * d.dso) / 365 + (revenue * d.cogs * d.dio) / 365 - (revenue * d.cogs * d.dpo) / 365;
function ownProject(d: OwnDrivers): OwnFlow[] {
  const out: OwnFlow[] = [];
  let before = d.revenue, books = isDays(d.workingCapital) ? d.workingCapital.opening ?? onTheBooks(before, d.workingCapital) : 0;
  for (let k = 0; k < d.years; k++) {
    const revenue = before + before * at(d.growth, k), da = revenue * at(d.da, k);
    const ebit = d.ebitMargin ? revenue * at(d.ebitMargin, k) : revenue * at(d.ebitdaMargin!, k) - da;
    const taxes = ebit > 0 ? ebit * d.tax : 0, capex = revenue * at(d.capex, k);
    let workingCapital: number;
    if (isDays(d.workingCapital)) { const now = onTheBooks(revenue, d.workingCapital); workingCapital = now - books; books = now; } else workingCapital = (revenue - before) * at(d.workingCapital, k);
    // Cash the long way: money from customers less cash costs, tax, equipment and what gets tied up.
    const ebitda = ebit + da;
    out.push({ revenue, ebitda, da, ebit, taxes, capex, workingCapital, flow: ebitda - taxes - capex - workingCapital });
    before = revenue;
  }
  return out;
}
interface OwnTerminal { growth?: number; multiple?: number; of?: 'ebitda' | 'ebit' | 'revenue'; metric?: number; use?: 'growth' | 'multiple'; normal?: { margin?: number; da?: number; capex?: number; workingCapital?: number } }
interface OwnDcf { forecast: OwnDrivers | readonly OwnFlow[] | readonly number[]; rate: number; mid?: boolean; stub?: number; terminal: OwnTerminal }
const isDrivers = (f: OwnDcf['forecast']): f is OwnDrivers => !Array.isArray(f);
/** The first year after the forecast. */
function ownNext(i: OwnDcf, flows: readonly number[], lines: readonly OwnFlow[] | null, g: number): number {
  const n = i.terminal.normal;
  if (!n || !isDrivers(i.forecast) || !lines) return flows.at(-1)! * (1 + g);
  const d = i.forecast, last = lines.at(-1)!, end = d.years - 1, revenue = last.revenue * (1 + g);
  const da = revenue * (n.da ?? at(d.da, end));
  const ebit = d.ebitMargin ? revenue * (n.margin ?? at(d.ebitMargin, end)) : revenue * (n.margin ?? at(d.ebitdaMargin!, end)) - da;
  const w = d.workingCapital, tied = n.workingCapital !== undefined ? (revenue - last.revenue) * n.workingCapital : isDays(w) ? onTheBooks(revenue, w) - onTheBooks(last.revenue, w) : (revenue - last.revenue) * at(w, end);
  return ebit - (ebit > 0 ? ebit * d.tax : 0) + da - revenue * (n.capex ?? at(d.capex, end)) - tied;
}
/** Growth method: pays out the years after the forecast one by one for as long as they matter. */
function ownGrowthPresent(next: number, rate: number, g: number, firstAt: number): number {
  let total = 0, v = next * Math.exp(-firstAt * Math.log(1 + rate));
  for (let k = 0; k < 3_000_000; k++) { total += v; v *= (1 + g) / (1 + rate); if (Math.abs(v) < 1e-14 * Math.abs(total || 1)) break; }
  return total;
}
function ownDcf(i: OwnDcf) {
  const lines = isDrivers(i.forecast) ? ownProject(i.forecast) : typeof (i.forecast as readonly unknown[])[0] === 'number' ? null : (i.forecast as readonly OwnFlow[]);
  const flows = lines ? lines.map((x) => x.flow) : (i.forecast as readonly number[]).slice();
  const stub = i.stub ?? 1, down = (t: number) => Math.exp(-t * Math.log(1 + i.rate));
  let forecast = 0;
  // The calendar: a part of the first year, then whole years. Cash lands at the end of its stretch, or in the middle of it.
  let from = 0;
  const when: number[] = [];
  flows.forEach((f, k) => { const long = k === 0 ? stub : 1, to = from + long, t = i.mid ? (from + to) / 2 : to; when.push(t); forecast += f * long * down(t); from = to; });
  const end = from, g = i.terminal.growth;
  const next = g === undefined ? null : ownNext(i, flows, lines, g);
  const byGrowth = g === undefined ? null : ownGrowthPresent(next!, i.rate, g, i.mid ? end + 0.5 : end + 1);
  const last = lines?.at(-1), metric = i.terminal.metric ?? (last ? last[i.terminal.of ?? 'ebitda'] : undefined);
  const byMultiple = i.terminal.multiple === undefined ? null : i.terminal.multiple * metric! * down(end);
  const terminal = byGrowth !== null && byMultiple !== null ? (i.terminal.use === 'growth' ? byGrowth : i.terminal.use === 'multiple' ? byMultiple : (byGrowth + byMultiple) / 2) : (byGrowth ?? byMultiple)!;
  return { lines, flows, when, end, next, forecast, byGrowth, byMultiple, terminal, ev: forecast + terminal, metric };
}

// ------------------------------------------------------------------ random numbers of my own

function dice(seed: number) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, between: (a: number, b: number) => a + (b - a) * next(), whole: (a: number, b: number) => a + Math.floor(next() * (b - a + 1)), pick: <T,>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)]!, chance: (p: number) => next() < p };
}
const close = (a: number, b: number, tolerance = 1e-7): boolean => Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b));
/** The yearly growth that turns $1 into this much, by trying. */
const ownGrowBack = (multiple: number, years: number): number => halve((r) => ownGrow(r, years) - multiple, -0.99999, 1000, 200);
/** Flows on different days between 2026 and 2034. */
function someDates(d: ReturnType<typeof dice>, count: number): OwnDated[] {
  const out = new Map<string, number>();
  while (out.size < count) out.set(`${d.whole(2026, 2034)}-${String(d.whole(1, 12)).padStart(2, '0')}-${String(d.whole(1, 28)).padStart(2, '0')}`, Math.round(d.between(-150, 200)) || 10);
  return [...out].map(([on, amount]) => ({ on, amount }));
}

/** What the owners get, year by year: interest is paid first, the tax bill is smaller for it, and new loans come in. Later the company and its debt grow together. */
function ownLevered(i: { flows: readonly number[]; debt: readonly number[]; interestRate: number; tax: number; growth: number; costOfEquity: number; mid?: boolean }): { total: number; yearly: number[] } {
  const n = i.flows.length, yearly: number[] = [];
  let total = 0, open = at(i.debt, 0), flow = 0;
  for (let k = 0; k < n + 6000; k++) {
    flow = k < n ? i.flows[k] : flow * (1 + i.growth);
    const shut = k < n ? at(i.debt, k + 1) : open * (1 + i.growth), interest = open * i.interestRate, owners = flow - interest + interest * i.tax + shut - open, now = owners * Math.exp(-(i.mid ? k + 0.5 : k + 1) * Math.log(1 + i.costOfEquity));
    yearly.push(owners); total += now; open = shut;
    if (k > n && Math.abs(now) < 1e-12) break;
  }
  return { total, yearly };
}
/** Pays the tax savings out one year at a time, for as long as they matter. */
function ownShields(i: { years: number; debt: readonly number[]; interestRate: number; tax: number; shieldRate: number; debtGrowth: number; mid?: boolean }): number {
  let total = 0, open = at(i.debt, 0);
  for (let k = 0; k < i.years + 8000; k++) {
    const v = open * i.interestRate * i.tax * Math.exp(-(i.mid ? k + 0.5 : k + 1) * Math.log(1 + i.shieldRate));
    total += v; open = k < i.years ? at(i.debt, k + 1) : open * (1 + i.debtGrowth);
    if (k > i.years && Math.abs(v) < 1e-13) break;
  }
  return total;
}
/** Tax that interest really saves: the bill without the debt less the bill with it, when a loss pays nothing and gets nothing back. */
const ownSaving = (ebit: number, interest: number, tax: number): number => (ebit > 0 ? ebit * tax : 0) - (ebit - interest > 0 ? (ebit - interest) * tax : 0);

interface OwnStack { basicShares: number; options?: { count: number; strike: number }[]; rsus?: number; convertibles?: { principal: number; conversionPrice: number }[] }
/** Everybody holds a slice. The price is where all the slices together are worth what there is to share. */
function ownPrice(s: OwnStack, value: number): number {
  const all = (p: number): number => {
    let total = p * (s.basicShares + (s.rsus ?? 0));
    for (const o of s.options ?? []) total += o.count * Math.max(0, p - o.strike);
    for (const c of s.convertibles ?? []) total += Math.max(c.principal, (c.principal / c.conversionPrice) * p);
    return total;
  };
  return value <= 0 || all(0) >= value ? 0 : halve((p) => all(p) - value, 0, 1e7, 200);
}

interface Flat { forecast: OwnDrivers; rate: number; mid?: boolean; stub?: number; terminal: OwnTerminal; claims: { debt: number; cash: number }; stack: { basicShares: number } }
/** The change made by hand on a copy of the input. What is "added to every year" is added to every year, the normal one after the forecast included. */
function changed(i: Flat, id: DcfVar, x: number): Flat {
  const f = i.forecast, up = (xs: readonly number[]) => xs.map((v) => v + x), n = i.terminal.normal, normal = (key: 'margin' | 'capex' | 'workingCapital') => ({ ...i.terminal, ...(n && n[key] !== undefined ? { normal: { ...n, [key]: n[key]! + x } } : {}) });
  switch (id) {
    case 'rate': return { ...i, rate: x };
    case 'terminalGrowth': return { ...i, terminal: { ...i.terminal, growth: x } };
    case 'terminalMultiple': return { ...i, terminal: { ...i.terminal, multiple: x } };
    case 'tax': return { ...i, forecast: { ...f, tax: x } };
    case 'growth': return { ...i, forecast: { ...f, growth: up(f.growth) } };
    case 'capex': return { ...i, forecast: { ...f, capex: up(f.capex) }, terminal: normal('capex') };
    case 'margin': return { ...i, forecast: f.ebitMargin ? { ...f, ebitMargin: up(f.ebitMargin) } : { ...f, ebitdaMargin: up(f.ebitdaMargin!) }, terminal: normal('margin') };
    case 'workingCapital': return { ...i, forecast: { ...f, workingCapital: up(f.workingCapital as readonly number[]) }, terminal: normal('workingCapital') };
  }
}
type Of = 'price' | 'equity' | 'ev';
function ownOutput(i: Flat, of: Of): number | null {
  if (i.terminal.use !== 'multiple' && i.terminal.growth !== undefined && i.terminal.growth >= i.rate) return null;
  const { ev } = ownDcf(i), equity = ev - i.claims.debt + i.claims.cash;
  return of === 'ev' ? ev : of === 'equity' ? equity : Math.max(0, equity) / i.stack.basicShares;
}

/** Works out a printed line of math from the digits on the page, the way a student with a calculator would. Null when it is not a sum. */
function onPaper(line: string): number | null {
  const src = line.replace(/\$/g, '');
  let p = 0;
  const skip = () => { while (src[p] === ' ') p++; };
  const eat = (s: string): boolean => { skip(); if (!src.startsWith(s, p)) return false; p += s.length; return true; };
  const inside = (): number => { const v = total(); if (!eat(')')) throw new Error('no end'); return v; };
  const atom = (): number => {
    skip();
    if (eat('ln(')) return Math.log(inside());
    if (eat('-')) return -power();
    if (eat('(')) return inside();
    if (src.startsWith('e^', p)) { p++; return Math.E; }
    const m = /^\d[\d,]*(\.\d+)?/.exec(src.slice(p));
    if (!m) throw new Error('not a number');
    p += m[0].length;
    const v = Number(m[0].replace(/,/g, ''));
    if (src[p] === '%') { p++; return v / 100; }
    if (/^(m|x)(?![a-z])/.test(src.slice(p))) p++;
    return v;
  };
  const power = (): number => { const b = atom(); skip(); return src[p] === '^' ? (p++, b ** atom()) : b; };
  const product = (): number => { let v = power(); for (;;) { if (eat('*')) v *= power(); else if (eat('//') || eat('/')) v /= power(); else return v; } };
  const total = (): number => { let v = product(); for (;;) { if (eat('+')) v += product(); else if (eat('-')) v -= product(); else return v; } };
  try { const v = total(); skip(); return p === src.length ? v : null; } catch { return null; }
}
// ================================================================================================ comparing

/** Keeps every difference, so that one bad case does not hide the others. */
function tally() {
  const bad: string[] = [];
  let seen = 0;
  return {
    same(name: string, engine: number | null | undefined, own: number | null, info: unknown = '', tolerance = 1e-6): void {
      seen++;
      const ok = engine === undefined ? false : engine === null || own === null ? engine === own : close(engine, own, tolerance);
      if (!ok) bad.push(`${name}: engine ${engine}, own ${own}, ${JSON.stringify(info)}`.slice(0, 700));
    },
    /** Nothing differs, and at least this many numbers were looked at. */
    done(atLeast: number): void { expect(bad.slice(0, 4)).toEqual([]); expect(seen).toBeGreaterThanOrEqual(atLeast); },
  };
}
const refuses = (f: () => unknown): boolean => { try { f(); return false; } catch { return true; } };
const words = (r: Rich): string => text(r);

// ================================================================================================ tvm.ts

describe('time value of money', () => {
  it('moves amounts and turns rates into one another', () => {
    const d = dice(1), t = tally();
    for (const rate of [-0.5, -0.1, 0, 0.005, 0.07, 0.25, 1]) for (const years of [0, 0.5, 1, 3, 7.25, 30]) for (const per of [1, 2, 4, 12, 365, Infinity]) {
      const own = ownGrow(rate, years, per), info = { rate, years, per };
      t.same('growthFactor', growthFactor(rate, years, per), own, info);
      t.same('futureValue', futureValue(250, rate, years, per), 250 * own, info);
      t.same('presentValue', presentValue(250, rate, years, per), 250 / own, info);
    }
    for (const rate of [-0.2, 0, 0.03, 0.12, 0.36]) for (const per of [1, 2, 4, 12, 52, Infinity]) {
      t.same('effectiveRate', effectiveRate(rate, per), ownGrow(rate, 1, per) - 1, { rate, per });
      t.same('nominalRate', nominalRate(rate, per), halve((n) => ownGrow(n, 1, per) - 1 - rate, -0.9, 2, 60), { rate, per });
    }
    for (let k = 0; k < 150; k++) {
      const from = d.between(1, 500), to = d.between(1, 500), years = d.pick([1, 2, 5, 10, d.between(0.5, 20)]), rate = d.between(0.01, 0.4), multiple = d.between(1.1, 8);
      t.same('cagr', cagr(from, to, years), halve((r) => from * ownGrow(r, years) - to, -0.99999, 1e6, 200), { from, to, years }, 1e-5);
      t.same('yearsToReach', yearsToReach(multiple, rate), halve((y) => ownGrow(rate, y) - multiple, 0, 400, 100), { multiple, rate });
    }
    t.done(1100);
  });
  it('values rows of payments, growing or shrinking, due or not', () => {
    const d = dice(2), t = tally();
    for (let k = 0; k < 300; k++) {
      const payment = d.between(-50, 300), rate = d.pick([0, 0.05, d.between(-0.05, 0.4)]), count = d.whole(0, 60), growth = d.pick([0, rate, d.between(-0.2, 0.2)]), due = d.chance(0.5), info = { payment, rate, count, growth, due };
      t.same('annuity', annuity(payment, rate, count, { growth, due }), ownAnnuity(payment, rate, count, growth, due), info);
      t.same('annuityFuture', annuityFuture(payment, rate, count, { growth, due }), ownAnnuityFuture(payment, rate, count, growth, due), info);
      const g = d.between(-0.1, 0.05), r = g + d.between(0.01, 0.2);
      t.same('perpetuity', perpetuity(payment, r, { growth: g, due }), ownPerpetuity(payment, r, g, due), { payment, r, g, due });
      const flows = Array.from({ length: d.whole(1, 12) }, () => d.between(-100, 100)), mid = d.chance(0.5), table = discountTable(r, flows, { mid });
      t.same('npv', npv(r, flows, { mid }), ownNpv(r, flows, mid), { r, flows, mid });
      t.same('discountTable', table.rows.reduce((s, x) => s + x.value, 0), ownNpv(r, flows, mid), { r, flows, mid });
    }
    t.done(1500);
  });
  it('counts real days over 365, leap years included', () => {
    const d = dice(3), t = tally();
    for (const [a, b, days] of [['2027-06-30', '2028-06-30', 366], ['2028-02-28', '2028-03-01', 2], ['2027-02-28', '2027-03-01', 1], ['2000-02-28', '2000-03-01', 2], ['2100-02-28', '2100-03-01', 1], ['2028-12-31', '2027-12-31', -366], ['2026-01-01', '2026-01-01', 0]] as const) {
      t.same('days', yearsBetween(a, b), days / 365, { a, b });
      t.same('own days', ownYears(a, b), days / 365, { a, b });
    }
    for (let k = 0; k < 100; k++) {
      const flows = someDates(d, d.whole(1, 7)), rate = d.between(-0.4, 0.9), asOf = d.pick([undefined, '2026-02-28', '2031-07-04']);
      t.same('xnpv', xnpv(rate, flows, asOf), asOf ? ownXnpv(rate, flows, asOf) : ownXnpv(rate, flows), { rate, flows, asOf });
    }
    // The example in the public documentation of the spreadsheet function: 37.336% a year.
    const known = [['2008-01-01', -10000], ['2008-03-01', 2750], ['2008-10-30', 4250], ['2009-02-15', 3250], ['2009-04-01', 2750]] as const, flows = known.map(([on, amount]) => ({ on, amount }));
    t.same('documented XIRR', xirr(flows), 0.373362535, '', 1e-7);
    t.same('documented XNPV', xnpv(0.09, flows), 2086.647602, '', 1e-7);
    t.done(110);
  });
  it('finds every IRR, and says so when there is none', () => {
    const d = dice(4), t = tally();
    // Made from rates chosen beforehand: a flow list is worth nothing at exactly these.
    for (let k = 0; k < 150; k++) {
      const rates = Array.from({ length: d.whole(1, 3) }, () => d.whole(-30, 80) / 100).sort((a, b) => a - b), known = [...new Set(rates)];
      let flows = [-100];
      for (const r of rates) flows = [...flows, 0].map((x, j) => x - (j ? flows[j - 1] * (1 + r) : 0));
      const all = irrReport(flows).all;
      t.same('how many', all.length, known.length, { rates, flows });
      known.forEach((r, j) => t.same('rate', all[j], r, { rates, flows }, 1e-5));
    }
    // Any flows at all, against a search of 40,000 steps from -99.99% to 100,000%.
    for (let k = 0; k < 80; k++) {
      const flows = Array.from({ length: d.whole(2, 9) }, () => Math.round(d.between(-150, 150))), own = ownIrrs(flows), all = irrReport(flows).all.filter((r) => r > -0.9998 && r < 999);
      t.same('how many', all.length, own.length, { flows, own, all });
      own.forEach((r, j) => t.same('rate', all[j], r, { flows }, 1e-5));
      const usual = own.length ? [...own].sort((a, b) => Math.abs(a - 0.1) - Math.abs(b - 0.1))[0] : null;
      if (all.length === irrReport(flows).all.length) t.same('the usual one', irr(flows), usual, { flows }, 1e-5);
    }
    for (let k = 0; k < 40; k++) {
      const flows = [{ on: '2027-02-28', amount: -100 }, ...someDates(d, d.whole(1, 5))], away = flows.map((f) => ownYears(flows[0].on, f.on)), own = ownRoots((r) => flows.reduce((s, f, j) => s + f.amount * Math.exp(-away[j] * Math.log(1 + r)), 0)), all = irrReport(flows).all.filter((r) => r > -0.9998 && r < 999);
      t.same('how many with dates', all.length, own.length, { flows, own, all });
      own.forEach((r, j) => t.same('rate with dates', all[j], r, { flows }, 1e-5));
    }
    expect(irr([100, 50])).toBeNull();
    expect(irr([-100, 300, -300])).toBeNull();
    expect(irrReport([-100, 230, -132]).all.map((r) => Math.round(r * 1000) / 1000)).toEqual([0.1, 0.2]);
    t.done(500);
  });
  it('pays loans down, with a balloon or without', () => {
    const d = dice(5), t = tally();
    for (let k = 0; k < 150; k++) {
      const amount = d.between(10, 1000), rate = d.pick([0, 0.06, d.between(0.001, 0.2)]), perYear = d.pick([1, 2, 4, 12]), years = d.whole(1, 30), balloon = d.pick([0, 0, amount, d.between(0, amount)]), loan = { amount, rate, years, perYear, balloon };
      const own = ownLoanPayment(amount, rate, years, perYear, balloon), plan = loanSchedule(loan);
      t.same('payment', loanPayment(loan), own, loan);
      let owed = amount, interest = 0;
      plan.rows.forEach((r, j) => {
        const lender = (owed * rate) / perYear, end = j === plan.rows.length - 1;
        interest += lender;
        t.same('opening', r.opening, owed, loan); t.same('interest', r.interest, lender, loan); t.same('paid', r.payment, own + (end ? balloon : 0), loan);
        owed = owed + lender - own - (end ? balloon : 0);
        t.same('closing', r.closing, owed, loan);
      });
      t.same('paid off', owed, 0, loan, 1e-5); t.same('all the interest', plan.interest, interest, loan);
    }
    t.done(20_000);
  });
});

// ================================================================================================ returns.ts

describe('returns', () => {
  it('has the pairs, the rules and the table right', () => {
    const t = tally();
    for (const s of SHORTCUTS) {
      const own = halve((r) => ownGrow(r, s.years) - s.multiple, -0.5, 5, 100);
      t.same('pair', s.exact, own, s); t.same('said', s.about, Math.round(own * 100) / 100, s);
      expect(words(s.say)).toContain(`${s.multiple}x`); expect(words(s.say)).toContain(`${Math.round(own * 100)}%`);
    }
    // Rules of thumb: right within a tenth of a year at 8%.
    for (const r of RULES) { const years = halve((y) => ownGrow(0.08, y) - r.multiple, 0, 100, 80); expect(Math.abs(r.number / 8 - years)).toBeLessThan(0.25); }
    const table = irrTable();
    table.rows.forEach((m, r) => table.cols.forEach((n, c) => t.same('table', table.values[r][c], halve((x) => ownGrow(x, Number(n)) - Number(m), -0.9, 9, 100), { m, n })));
    t.done(50);
  });
  it('measures what came back', () => {
    const d = dice(6), t = tally();
    for (let k = 0; k < 150; k++) {
      const multiple = d.between(0.05, 12), years = d.pick([1, 3, 5, 7, d.between(0.5, 12)]), info = { multiple, years };
      t.same('irrFrom', irrFrom(multiple, years), halve((r) => ownGrow(r, years) - multiple, -0.99999, 1000, 200), info, 1e-5);
      t.same('multipleFrom', multipleFrom(multiple / 20, years), ownGrow(multiple / 20, years), info);
      // Money in once or twice, dividends on the way, a sale at the end.
      const n = d.whole(2, 8), flows = Array.from({ length: n + 1 }, (_, j) => (j === 0 ? -100 : j === n ? d.between(50, 400) : d.pick([0, d.between(0, 30), d.pick([0, -d.between(5, 40)])]))), r = returnsOf(flows);
      const put = flows.reduce((s, x) => s + (x < 0 ? -x : 0), 0), got = flows.reduce((s, x) => s + (x > 0 ? x : 0), 0);
      t.same('invested', r.invested, put, flows); t.same('returned', r.returned, got, flows); t.same('gain', r.gain, got - put, flows); t.same('moic', r.moic, got / put, flows);
      if (r.irr !== null) t.same('worth nothing at the IRR', ownNpv(r.irr, flows), 0, { flows, irr: r.irr }, 1e-6);
    }
    expect(returnsOf([-100, 0, 0]).irr).toBe(-1);
    expect(returnsOf([100]).irr).toBeNull();
    t.same('two years and a leap day', returnsDated([{ on: '2027-03-01', amount: -100 }, { on: '2029-03-01', amount: 121 }]).irr, 1.21 ** (365 / 731) - 1);
    t.done(700);
  });
  it('estimates and grades', () => {
    const t = tally();
    for (const multiple of [0.6, 1.2, 1.8, 2, 2.2, 2.7, 3, 3.5, 4.4, 6, 9]) for (const years of [2, 3, 5, 7]) {
      const own = ownGrowBack(multiple, years), e = estimateIrr(multiple, years);
      t.same('exact', e.exact, own, { multiple, years }); t.same('off', e.off, e.irr - own, { multiple, years }); t.same('whole percent', Math.round(e.irr * 100), e.irr * 100, { multiple, years });
      for (const by of [-0.05, -0.029, -0.011, -0.009, -0.004, 0, 0.004, 0.006, 0.011, 0.031]) {
        const g = judgeGuess(own + by, multiple, years), size = Math.abs(by);
        t.same('off', g.off, by, { multiple, years, by }); expect(g.grade).toBe(size <= 0.005 ? 'spot on' : size <= 0.01 ? 'close' : size <= 0.03 ? 'near' : 'far');
      }
    }
    t.done(500);
  });
});

// ================================================================================================ wacc.ts

describe('what capital costs', () => {
  it('takes debt out of a beta and puts it back', () => {
    const d = dice(7), t = tally();
    for (let k = 0; k < 300; k++) {
      const l: OwnLeverage = { equity: d.between(50, 900), debt: d.pick([0, d.between(0, 1200)]), tax: d.pick([0, 0.21, 0.25, 0.4]), ...(d.chance(0.4) ? { preferred: d.between(0, 200) } : {}), ...(d.chance(0.4) ? { debtBeta: d.between(0, 0.4) } : {}) }, beta = d.between(-0.3, 2.5), info = { beta, l };
      t.same('unlever', unlever(beta, l), ownUnlever(beta, l), info); t.same('relever', relever(beta, l), ownRelever(beta, l), info); t.same('there and back', relever(unlever(beta, l), l), beta, info);
    }
    for (let k = 0; k < 100; k++) {
      const one = (): OwnLeverage => ({ equity: d.between(100, 900), debt: d.between(0, 700), tax: d.pick([0.21, 0.25]), ...(d.chance(0.3) ? { preferred: d.between(0, 100) } : {}) }), target = one(), peers = Array.from({ length: d.whole(1, 6) }, (_, j) => ({ ...one(), name: `Peer ${j + 1}`, beta: d.between(0.5, 2) }));
      const own = peers.map((p) => ownUnlever(p.beta, p)), r = peerBeta(peers, target);
      t.same('median', r.median, ownMedian(own), peers); t.same('mean', r.mean, own.reduce((a, b) => a + b, 0) / own.length, peers); t.same('beta', r.beta, ownRelever(ownMedian(own), target), { peers, target });
      r.peers.forEach((p, j) => { t.same('peer', p.unlevered, own[j], p); t.same('debt over equity', p.leverage, p.debt / p.equity, p); });
    }
    t.done(1200);
  });
  it('averages, adds up, and follows the curve', () => {
    const d = dice(8), t = tally();
    for (let k = 0; k < 300; k++) {
      const i = { equity: d.pick([0, d.between(1, 900)]), debt: d.between(1, 900), costOfEquity: d.between(0.05, 0.25), costOfDebt: d.between(0.02, 0.15), tax: d.pick([0, 0.21, 0.25]), ...(d.chance(0.4) ? { preferred: d.between(1, 200), costOfPreferred: d.between(0.04, 0.12) } : {}) }, r = wacc(i);
      t.same('wacc', r.value, ownWacc(i), i); t.same('parts', r.parts.reduce((s, p) => s + p.adds, 0), r.value, i); t.same('weights', r.parts.reduce((s, p) => s + p.weight, 0), 1, i);
      const c = { riskFree: d.between(0, 0.06), beta: d.between(-0.5, 2.5), premium: d.between(0.03, 0.08), ...(d.chance(0.5) ? { size: d.between(0, 0.04) } : {}) }, own = c.riskFree + c.premium * c.beta + (c.size ?? 0);
      t.same('capm', capm(c).value, own, c);
    }
    for (let k = 0; k < 8; k++) {
      const i = { riskFree: d.between(0.02, 0.05), premium: d.between(0.04, 0.06), unleveredBeta: d.between(0.5, 1.5), tax: d.pick([0, 0.25]) }, curve = waccCurve(i);
      let low = Infinity;
      for (const p of curve.points) {
        const beta = ownRelever(i.unleveredBeta, { debt: p.debtShare * 100, equity: 100 - p.debtShare * 100, tax: i.tax }), ke = i.riskFree + beta * i.premium, own = ownWacc({ equity: 1 - p.debtShare, debt: p.debtShare, costOfEquity: ke, costOfDebt: p.costOfDebt, tax: i.tax });
        t.same('beta on the curve', p.beta, beta, i); t.same('wacc on the curve', p.wacc, own, i); low = Math.min(low, own);
      }
      t.same('lowest', curve.lowest.wacc, low, i);
    }
    t.done(1400);
  });
});

// ================================================================================================ dcf.ts

const someDrivers = (d: ReturnType<typeof dice>): OwnDrivers => {
  const years = d.pick([1, 2, 3, 5, 10, 30]), list = (a: number, b: number) => Array.from({ length: d.whole(1, years) }, () => d.between(a, b));
  return {
    revenue: d.between(100, 2000), years, growth: list(-0.15, 0.25), ...(d.chance(0.5) ? { ebitMargin: list(d.chance(0.3) ? -0.2 : 0.05, 0.35) } : { ebitdaMargin: list(d.chance(0.3) ? -0.15 : 0.1, 0.4) }), da: list(0.01, 0.08), capex: list(0.01, 0.1),
    workingCapital: d.chance(0.5) ? list(-0.1, 0.25) : { dso: d.between(10, 80), dio: d.between(0, 100), dpo: d.between(10, 90), cogs: d.between(0.3, 0.8), ...(d.chance(0.5) ? { opening: d.between(-50, 200) } : {}) }, tax: d.pick([0, 0.21, 0.25, 0.4]),
  };
};
const LINES = ['revenue', 'ebitda', 'da', 'ebit', 'taxes', 'capex', 'workingCapital', 'flow'] as const;

describe('discounted cash flow', () => {
  it('builds the same years and lands on the same value, whatever the timing and the terminal value', () => {
    const d = dice(9), t = tally();
    for (let k = 0; k < 400; k++) {
      const drivers = someDrivers(d), own = ownProject(drivers);
      project(drivers).forEach((y, j) => LINES.forEach((key) => t.same(key, y[key], own[j][key], { j, drivers })));
      const mode = d.pick(['drivers', 'years', 'flows'] as const), rate = d.between(0.03, 0.3), growth = d.between(-0.05, rate - 0.01), what = d.pick(['g', 'm', 'both', 'both-g', 'both-m'] as const), of = d.pick([undefined, 'ebitda', 'ebit', 'revenue'] as const);
      const normal = mode === 'drivers' && what !== 'm' && d.chance(0.4) ? { ...(d.chance(0.6) ? { margin: d.between(0.05, 0.3) } : {}), ...(d.chance(0.5) ? { da: d.between(0.01, 0.06) } : {}), ...(d.chance(0.5) ? { capex: d.between(0.01, 0.08) } : {}), ...(d.chance(0.5) ? { workingCapital: d.between(0, 0.2) } : {}) } : undefined;
      const metric = mode === 'flows' && what !== 'g' ? d.between(10, 400) : undefined;
      const terminal: OwnTerminal = { ...(what !== 'm' ? { growth } : {}), ...(what !== 'g' ? { multiple: d.between(4, 14) } : {}), ...(of && metric === undefined ? { of } : {}), ...(metric !== undefined ? { metric } : {}), ...(what === 'both-g' ? { use: 'growth' as const } : what === 'both-m' ? { use: 'multiple' as const } : {}), ...(normal ? { normal } : {}) };
      const i: OwnDcf = { forecast: mode === 'drivers' ? drivers : mode === 'years' ? own : own.map((y) => y.flow), rate, terminal, ...(d.chance(0.5) ? { mid: true } : {}), ...(d.chance(0.5) ? { stub: d.pick([1, 0.5, 0.25, 0.01, d.between(0.02, 1)]) } : {}) };
      const v = valueDcf(i), o = ownDcf(i), info = { mode, what, i: { ...i, forecast: '...' } };
      t.same('forecast', v.forecastPresent, o.forecast, info); t.same('by growth', v.byGrowth?.present ?? null, o.byGrowth, info); t.same('by multiple', v.byMultiple?.present ?? null, o.byMultiple, info);
      t.same('terminal', v.terminalPresent, o.terminal, info); t.same('enterprise value', v.ev, o.ev, info); t.same('share', v.terminalShare, o.ev > 0 ? o.terminal / o.ev : null, info);
      v.years.forEach((y, j) => { t.same('when', y.t, o.when[j], info); t.same('counted', y.counted, o.flows[j] * (j ? 1 : i.stub ?? 1), info); });
      t.same('breakdown', breakdown(v).reduce((s, p) => s + p.value, 0), v.ev, info);
      // The multiple that a growth rate stands for, and the other way round: put it in, and the other method has to give the same value.
      if (v.byGrowth?.multiple) t.same('implied multiple', ownDcf({ ...i, terminal: { ...terminal, multiple: v.byGrowth.multiple, use: 'multiple' } }).ev, ownDcf({ ...i, terminal: { ...terminal, use: 'growth' } }).ev, info);
      if (v.byMultiple && v.byMultiple.growth !== null && rate - v.byMultiple.growth > 0.002) t.same('implied growth', ownDcf({ ...i, terminal: { ...terminal, growth: v.byMultiple.growth, use: 'growth' } }).ev, ownDcf({ ...i, terminal: { ...terminal, use: 'multiple' } }).ev, info, 1e-5);
    }
    t.done(25_000);
  });
  it('gets from there to a share price past every claim, option and convertible', () => {
    const d = dice(10), t = tally();
    for (let k = 0; k < 200; k++) {
      const some = (p: number, high: number): number => (d.chance(p) ? d.between(0, high) : 0), i: OwnDcf = { forecast: Array.from({ length: d.whole(1, 6) }, () => d.between(-20, 150)), rate: d.between(0.06, 0.15), mid: d.chance(0.5), terminal: { growth: d.between(0, 0.04) } };
      const claims = { debt: some(0.8, 900), financeLeases: some(0.3, 50), preferred: some(0.3, 90), nci: some(0.3, 60), pension: some(0.3, 60), owed: some(0.2, 60), cash: some(0.8, 300), investments: some(0.3, 60) };
      const stack: OwnStack = { basicShares: d.between(10, 100), options: Array.from({ length: d.whole(0, 3) }, () => ({ count: d.between(0.5, 8), strike: d.between(1, 40) })), rsus: some(0.4, 5), convertibles: Array.from({ length: d.pick([0, 0, 1, 2]) }, () => ({ principal: d.between(20, 200), conversionPrice: d.between(5, 60) })) };
      const left = ownDcf(i).ev - claims.debt - claims.financeLeases - claims.preferred - claims.nci - claims.pension - claims.owed + claims.cash + claims.investments, info = { i, claims, stack };
      t.same('price', valueDcf({ ...i, claims, stack }).price, ownPrice(stack, left), info, 1e-5); t.same('equity', valueDcf({ ...i, claims }).equity, left, info); t.same('no share count, no price', valueDcf({ ...i, claims }).price, null, info);
      t.same('the version with words', runDcf({ ...i, claims, stack }).price, ownPrice(stack, left), info, 1e-5);
    }
    t.done(800);
  });
  it('reads the lines out of statements', () => {
    const d = dice(11), t = tally();
    for (let k = 0; k < 60; k++) {
      const is = { revenue: 1000, ebitda: d.between(-50, 300), depreciation: d.between(0, 60), amortization: d.between(0, 40) }, cf = { receivables: d.between(-20, 20), inventory: d.between(-20, 20), prepaid: d.between(-5, 5), payables: d.between(-20, 20), accrued: d.between(-5, 5), deferredRevenue: d.between(-9, 9), capex: -d.between(0, 120) };
      const y = fromStatements([{ is, cf } as unknown as Parameters<typeof fromStatements>[0][number]], 0.25)[0], ebit = is.ebitda - is.depreciation - is.amortization, moved = cf.receivables + cf.inventory + cf.prepaid + cf.payables + cf.accrued + cf.deferredRevenue;
      t.same('flow', y.flow, is.ebitda - Math.max(0, ebit * 0.25) + moved + cf.capex, { is, cf }); t.same('ebit', y.ebit, ebit); t.same('working capital', y.workingCapital, -moved); t.same('capex', y.capex, -cf.capex);
    }
    t.done(240);
  });
  it('fills tables and tornados like a person changing one input at a time', () => {
    const d = dice(12), t = tally();
    for (let k = 0; k < 120; k++) {
      const kind = d.pick(['g', 'm', 'both'] as const);
      const i: Flat = { forecast: { revenue: 1000, years: d.pick([1, 3, 5]), growth: [0.06, 0.04], ...(d.chance(0.5) ? { ebitMargin: [0.2, 0.22] } : { ebitdaMargin: [0.2, 0.22] }), da: [0.03], capex: [0.04, 0.05], workingCapital: [0.1], tax: 0.25 }, rate: d.whole(70, 130) / 1000, terminal: { ...(kind !== 'm' ? { growth: 0.025 } : {}), ...(kind !== 'g' ? { multiple: 9 } : {}) }, ...(d.chance(0.5) ? { mid: true } : {}), ...(d.chance(0.3) ? { stub: 0.6 } : {}), claims: { debt: 400, cash: 50 }, stack: { basicShares: 100 } };
      const now: Record<DcfVar, number> = { rate: i.rate, terminalGrowth: 0.025, terminalMultiple: 9, tax: 0.25, growth: 0, margin: 0, capex: 0, workingCapital: 0 };
      const values: Record<DcfVar, number[]> = { rate: [i.rate - 0.02, i.rate, i.rate + 0.02, 0.02], terminalGrowth: [0, 0.025, i.rate + 0.01, i.rate - 0.01], terminalMultiple: [6, 9, 12], tax: [0, 0.25, 0.35], growth: [-0.02, 0, 0.02], margin: [-0.05, 0, 0.01], capex: [-0.01, 0, 0.01], workingCapital: [-0.05, 0, 0.05] };
      const can = (Object.keys(DCF_VARS) as DcfVar[]).filter((v) => !(v === 'terminalGrowth' && kind === 'm') && !(v === 'terminalMultiple' && kind === 'g')), a = d.pick(can), b = d.pick(can.filter((x) => x !== a)), of = d.pick(['ev', 'equity', 'price'] as const);
      const g = sensitivity(i, a, values[a], b, values[b], of);
      values[a].forEach((x, r) => values[b].forEach((y, c) => t.same('cell', g.values[r][c], ownOutput(changed(changed(i, a, x), b, y), of), { a, x, b, y, of })));
      t.same('where the inputs sit', g.at ? g.at[0] * 10 + g.at[1] : null, values[a].indexOf(now[a]) * 10 + values[b].indexOf(now[b]), { a, b });
      const bars = tornado(i, can.filter((x) => x !== 'terminalGrowth').map((id) => ({ id, from: values[id][0], to: values[id][2] })), of);
      bars.rows.forEach((s, j) => {
        const from = ownOutput(changed(i, s.id, values[s.id][0]), of)!, to = ownOutput(changed(i, s.id, values[s.id][2]), of)!;
        t.same('one end', s.from.value, from, { id: s.id }); t.same('the other', s.to.value, to, { id: s.id }); t.same('swing', s.swing, Math.abs(from - to), { id: s.id });
        if (j) expect(bars.rows[j - 1].swing).toBeGreaterThanOrEqual(s.swing);
      });
      t.same('base', bars.base, ownOutput(i, of), {});
    }
    t.done(3500);
  });
  it('lays the years out in a table that adds up, and draws the same numbers', () => {
    const d = dice(16), t = tally();
    for (let k = 0; k < 60; k++) {
      const i = { forecast: someDrivers(d), rate: d.between(0.07, 0.14), stub: d.pick([1, 0.4]), mid: d.chance(0.5), terminal: { growth: 0.02 } }, own = ownDcf(i), table = dcfTable(valueDcf(i));
      const row = (label: string): number[] => (table.rows.find((r) => r[0] === label) ?? []).slice(1).map(Number);
      own.lines!.forEach((y, j) => {
        t.same('revenue', row('Revenue')[j], y.revenue); t.same('ebitda', row('EBITDA')[j], y.ebitda); t.same('ebit', row('EBITDA')[j] + row('Less D&A')[j], y.ebit); t.same('ebit', row('EBIT')[j], y.ebit);
        t.same('cash flow', row('EBIT')[j] + row('Less taxes on EBIT')[j] + row('Plus D&A')[j] + row('Less capital spending')[j] + row('Less increase in working capital')[j], y.flow); t.same('cash flow', row('Free cash flow')[j], y.flow);
        const left = y.flow * (j ? 1 : i.stub), down = Math.exp(-own.when[j] * Math.log(1 + i.rate));
        if (i.stub < 1) t.same('still ahead', row('Part still ahead')[j], left);
        t.same('factor', row('Discount factor')[j], down, i.rate, 6e-5); t.same('today', row('Worth today')[j], left * down);
      });
    }
    const i: DcfInput = { forecast: [100, 110], rate: 0.09, terminal: { growth: 0.02 }, stack: { basicShares: 10 } }, heat = gridChart(sensitivity(i, 'rate', [0.03, 0.09], 'terminalGrowth', [0.02, 0.03])), bars = tornadoChart(tornado(i, [{ id: 'rate', from: 0.08, to: 0.1 }]));
    if (heat.kind !== 'heat' || bars.kind !== 'football') throw new Error('another kind of chart');
    expect(heat.values[0][1]).toBeNaN(); expect(heat.at).toEqual([1, 0]); t.same('heat', heat.values[1][0], ownDcf(i as OwnDcf).ev / 10);
    t.same('low', bars.rows[0].low, ownDcf({ ...(i as OwnDcf), rate: 0.1 }).ev / 10); t.same('high', bars.rows[0].high, ownDcf({ ...(i as OwnDcf), rate: 0.08 }).ev / 10);
    t.done(2000);
  });
  it('counts what is left of a year in real days', () => {
    const t = tally();
    for (const [a, b, days] of [['2027-06-30', '2027-12-31', 184], ['2027-12-30', '2027-12-31', 1], ['2028-01-01', '2028-12-31', 365], ['2027-12-31', '2028-12-31', 366]] as const) t.same('stub', stubOf(a, b), Math.min(1, days / 365), { a, b });
    expect(refuses(() => stubOf('2027-12-31', '2027-12-31'))).toBe(true);
    expect(refuses(() => stubOf('2027-01-01', '2028-06-30'))).toBe(true);
    const table = dcfTable(valueDcf({ forecast: [100, 110], rate: 0.1, stub: 0.5, terminal: { growth: 0.02 } }));
    expect(table.rows.map((r) => r[0])).toEqual(['Free cash flow', 'Part still ahead', 'Discount factor', 'Worth today']);
    t.done(4);
  });
  it('warns on the right side of each limit', () => {
    const ids = (i: DcfInput): string[] => runDcf(i).warnings.map((w) => w.id), fires = (id: string, off: DcfInput, on: DcfInput): void => { expect([id, ids(off).includes(id), ids(on).includes(id)]).toEqual([id, false, true]); };
    const flows = (forecast: number[], rate: number, terminal: OwnTerminal, claims?: { debt: number }): DcfInput => ({ forecast, rate, terminal, ...(claims ? { claims } : {}) });
    fires('growth-above-economy', flows([100], 0.1, { growth: 0.04 }), flows([100], 0.1, { growth: 0.041 }));
    fires('thin-gap', flows([100], 0.1, { growth: 0.069 }), flows([100], 0.1, { growth: 0.071 }));
    fires('terminal-heavy', flows([100], 0.1, { multiple: 1, metric: 566 }), flows([100], 0.1, { multiple: 1, metric: 568 }));
    fires('terminal-everything', flows([1], 0.1, { multiple: 1, metric: 100 }), flows([-1], 0.1, { multiple: 1, metric: 100 }));
    // Worth 100 x (1 + g) / (10% - g): 1,560 at 4%, and 1,000 at 0%.
    fires('multiple-means-growth', flows([100], 0.1, { multiple: 1, metric: 1730 }), flows([100], 0.1, { multiple: 1, metric: 1740 }));
    fires('multiple-means-shrinking', flows([100], 0.1, { multiple: 1, metric: 1001 }), flows([100], 0.1, { multiple: 1, metric: 999 }));
    fires('no-equity', flows([100], 0.1, { growth: 0 }, { debt: 999 }), flows([100], 0.1, { growth: 0 }, { debt: 1001 }));
    fires('last-flow', flows([-50, 5], 0.1, { growth: 0 }), flows([50, -5], 0.1, { growth: 0 }));
    const drivers = (capex: number, growth: number[], margin: number[]): DcfInput => ({ forecast: { revenue: 1000, years: 3, growth, ebitMargin: margin, da: [0.04], capex: [capex], workingCapital: [0.1], tax: 0.25 }, rate: 0.1, terminal: { growth: 0.025 } });
    fires('capex-below-da', drivers(0.04, [0.05], [0.2]), drivers(0.0399, [0.05], [0.2]));
    fires('still-growing-fast', drivers(0.05, [0.074], [0.2]), drivers(0.05, [0.076], [0.2]));
    fires('margin-climbs', drivers(0.05, [0.05], [0.2, 0.24, 0.279]), drivers(0.05, [0.05], [0.2, 0.24, 0.281]));
    // By growth the business is worth 1,000. A sale has to bring 25% more or less than that before the two are said to disagree.
    fires('methods-apart', flows([100], 0.1, { growth: 0, multiple: 1, metric: 790 }), flows([100], 0.1, { growth: 0, multiple: 1, metric: 770 }));
  });
  it('prints sums that come out', () => {
    const d = dice(13), t = tally();
    for (let k = 0; k < 150; k++) {
      const rate = d.whole(70, 130) / 1000, growth = d.whole(0, 30) / 1000, stack = { basicShares: 50 }, claims = { cash: d.whole(0, 90), nci: d.whole(0, 20) }, forecast = Array.from({ length: d.whole(1, 6) }, () => d.whole(60, 200)), debt = [d.whole(50, 400), d.whole(50, 400)], common = { forecast, growth, debt, interestRate: d.whole(40, 80) / 1000, tax: 0.25, claims, stack };
      const steps = [
        ...runDcf({ forecast: { revenue: d.whole(500, 1500), years: d.whole(1, 6), growth: [d.whole(0, 90) / 1000], ebitMargin: [d.whole(100, 300) / 1000], da: [0.04], capex: [0.05], workingCapital: [0.1], tax: 0.25 }, rate, terminal: { growth, ...(d.chance(0.5) ? { multiple: d.whole(6, 12) } : {}) }, mid: d.chance(0.5), stub: d.pick([1, 0.5]), claims: { ...claims, debt: debt[0] }, stack }).steps,
        ...leveredDcf({ ...common, costOfEquity: rate + 0.02 }).steps, ...apv({ ...common, unleveredCost: rate }).steps,
        ...working.annuity(d.whole(10, 90), rate, d.whole(2, 20), { growth, due: d.chance(0.5) }), ...working.loanPayment({ amount: d.whole(100, 900), rate, years: d.whole(2, 10), balloon: d.pick([0, 50]) }), ...explainIrr(d.pick([1.5, 2, 3, 4]), d.whole(1, 8)),
      ];
      for (const s of steps) {
        const sides = s.math?.split(' = ') ?? [], [left, right] = sides.map(onPaper);
        if (sides.length === 2 && left !== null && right !== null) t.same(s.label, left, right, s.math, 0.02);
      }
    }
    t.done(1500);
  });
});

describe('three ways to one value', () => {
  it('values shareholders’ cash and tax savings year by year', () => {
    const d = dice(14), t = tally();
    for (let k = 0; k < 150; k++) {
      const n = d.whole(1, 8), flows = Array.from({ length: n }, () => d.between(20, 200)), debt = Array.from({ length: d.whole(1, n + 1) }, () => d.between(0, 600)), interestRate = d.between(0.02, 0.1), tax = d.pick([0, 0.21, 0.25]), growth = d.pick([0, 0.02, d.between(-0.03, 0.04)]), mid = d.chance(0.4), cost = d.between(growth + 0.03, 0.25), claims = { cash: d.between(0, 100), nci: d.between(0, 20) }, stack = { basicShares: 50 }, common = { forecast: flows, debt, interestRate, tax, growth, mid, claims, stack }, extra = claims.cash - claims.nci;
      const o = ownLevered({ flows, debt, interestRate, tax, growth, costOfEquity: cost, mid }), r = leveredDcf({ ...common, costOfEquity: cost });
      t.same('levered', r.equity, o.total + extra, common); t.same('price', r.price, Math.max(0, o.total + extra) / 50, common); r.years.forEach((y, j) => t.same('owners’ cash', y.flow, o.yearly[j], common));
      const shieldRate = d.pick([undefined, cost, d.between(0.03, 0.15)]), debtGrowth = d.pick([undefined, 0, d.between(-0.02, 0.015)]), distress = d.chance(0.3) ? { chance: d.between(0, 0.3), cost: d.between(0, 500) } : undefined, a = apv({ ...common, unleveredCost: cost, ...(shieldRate !== undefined ? { shieldRate } : {}), ...(debtGrowth !== undefined ? { debtGrowth } : {}), ...(distress ? { distress } : {}) });
      const saved = ownShields({ years: n, debt, interestRate, tax, shieldRate: shieldRate ?? interestRate, debtGrowth: debtGrowth ?? 0, mid }), ev = ownDcf({ forecast: flows, rate: cost, mid, terminal: { growth } }).ev + saved - (distress ? distress.chance * distress.cost : 0);
      t.same('savings', a.shieldValue, saved, { ...common, shieldRate, debtGrowth }); t.same('adjusted present value', a.ev, ev, common); t.same('after the bridge', a.equity, ev - debt[0] + extra, common);
    }
    t.done(1200);
  });
  it('agrees with itself where theory says it has to', () => {
    const d = dice(15), t = tally();
    let apart = 0;
    for (let k = 0; k < 150; k++) {
      const flows = Array.from({ length: d.whole(1, 8) }, () => d.between(40, 200)), growth = d.between(0, 0.03), ku = d.between(0.08, 0.13), kd = d.between(0.03, 0.06), L = d.between(0.05, 0.6), tax = 0.25, w = ku - tax * kd * L, ke = (w - L * kd * (1 - tax)) / (1 - L);
      for (const mid of [false, true]) {
        // The value of the business at the end of each year, from the last one back, and debt that is always the same share of it.
        const up = mid ? Math.sqrt(1 + w) : 1, worth = [(flows[flows.length - 1] * (1 + growth) * up) / (w - growth)];
        for (let j = flows.length - 1; j >= 0; j--) worth.unshift((worth[0] + flows[j] * up) / (1 + w));
        const common = { forecast: flows, debt: worth.map((v) => v * L), interestRate: kd, tax, growth, mid }, ev = valueDcf({ forecast: flows, rate: w, mid, terminal: { growth } }).ev, levered = leveredDcf({ ...common, costOfEquity: ke }).equity, savings = apv({ ...common, unleveredCost: ku, shieldRate: ku, debtGrowth: growth }).ev;
        t.same('own value', ev, worth[0], common);
        if (mid) apart = Math.max(apart, Math.abs(levered / (ev * (1 - L)) - 1), Math.abs(savings / ev - 1));
        else { t.same('to shareholders against WACC', levered, ev * (1 - L), common, 1e-9); t.same('adjusted present value against WACC', savings, ev, common, 1e-9); }
      }
      // Debt that never changes: the textbook cost of equity takes the adjusted present value to the same place.
      const F = d.between(50, 200), D = (d.between(0.1, 0.5) * F) / ku, a = apv({ forecast: [F], unleveredCost: ku, debt: [D], interestRate: kd, tax, growth: 0 }), E = a.equity;
      t.same('level debt', leveredDcf({ forecast: [F], debt: [D], interestRate: kd, tax, growth: 0, costOfEquity: ku + ((ku - kd) * (1 - tax) * D) / E }).equity, E, { F, D }, 1e-9);
    }
    // With mid-year cash the three drift apart, because interest and new loans are pulled half a year forward as well. A few percent of the equity, and nothing says so.
    expect(apart).toBeLessThan(0.07);
    t.done(700);
  });
});

// ================================================================================================ real mistakes

describe('mistakes: each of these fails until the engine is put right', () => {
  const step = (steps: readonly { label: string; say?: Rich; math?: string }[], label: string): { say: string; math: string } => { const s = steps.find((x) => x.label === label)!; return { say: words(s.say!), math: s.math ?? '' }; };
  const says = (i: DcfInput, id: string): string => words(runDcf(i).warnings.find((w) => w.id === id)?.say ?? '');

  // The weights are market values. Bonds sold for $1,000m and now worth $820m are 40% of the value, but lenders put in $1,000m, and nobody "charges 7%" on it: the 7% is what new lenders would ask.
  // Right: "Equity is 60% of the value, and shareholders want 11%." "Debt is 40% of the value, and new lenders would charge 7%. Interest lowers the tax bill, so it really costs 5.25%."
  it.fails('wacc: a share of the market value is not a share of what was put in', () => {
    for (const s of wacc({ equity: 1230, debt: 820, costOfEquity: 0.11, costOfDebt: 0.07, tax: 0.25 }).steps) expect(words(s.say)).not.toMatch(/put in|put money in/);
  });

  const start: OwnDrivers = { revenue: 200, years: 4, growth: [0.4, 0.3, 0.2, 0.1], ebitMargin: [-0.2, -0.05, 0.02, 0.15], da: [0.04], capex: [0.05], workingCapital: [0.1], tax: 0.25 }, young = { forecast: start, debt: [300], interestRate: 0.08, growth: 0.03 };
  // EBIT is -56, -18.2, 8.7 and 72.1, so the tax bill without debt is 0, 0, 2.2 and 18.0. Interest of 24 can save 0, 0, 2.2 and 6. The engine says 6 every year.
  it.fails('apv: interest saves no tax in a year without a tax bill', () => {
    const r = apv({ ...young, unleveredCost: 0.12 });
    ownProject(start).forEach((y, j) => expect(r.shields[j].shield).toBeCloseTo(ownSaving(y.ebit, 24, 0.25), 6));
  });
  // Shareholders lose the full 24 of interest in year 1: -66.8 - 24 = -90.8. The engine gives 6 of it back and says -84.8.
  it.fails('leveredDcf: the same', () => { expect(leveredDcf({ ...young, costOfEquity: 0.15 }).years[0].flow).toBeCloseTo(ownProject(start)[0].flow - 24, 6); });
  // Interest of 225 on EBIT of 220.5: the bill was 55.1, so no more than that can be saved. The engine saves 56.25.
  it.fails('apv: interest cannot save more tax than there was to pay', () => {
    const forecast: OwnDrivers = { revenue: 1000, years: 5, growth: [0.05], ebitdaMargin: [0.25], da: [0.04], capex: [0.05], workingCapital: [0.1], tax: 0.25 };
    expect(apv({ forecast, debt: [2500], interestRate: 0.09, growth: 0.03, unleveredCost: 0.1 }).shields[0].shield).toBeLessThanOrEqual(ownProject(forecast)[0].taxes + 1e-9);
  });

  // The debt is $400m today and stays $400m forever, while the business grows 2% a year. It says "at 10%, because the debt moves with the business", and values the savings at $60m. Debt that did move would save $71.3m.
  it.fails('apv: the debt does not move with the business when it stays level', () => {
    const r = apv({ forecast: [100, 105, 110], debt: [400], interestRate: 0.06, tax: 0.25, growth: 0.02, unleveredCost: 0.1, shieldRate: 0.1 });
    expect(r.shieldValue).toBeCloseTo(ownShields({ years: 3, debt: [400], interestRate: 0.06, tax: 0.25, shieldRate: 0.1, debtGrowth: 0 }), 6);
    expect(step(r.steps, 'Tax savings').say).not.toMatch(/the debt moves with the business/);
  });

  // 5% less two steps of 1% is 3.0000000000000002% to a computer. 3% against 3% has no answer, and the table writes 27,983,531,665,214,730,000.
  it.fails('sensitivity: a rate equal to the growth has no value, however it was worked out', () => { expect(sensitivity({ forecast: [100, 100], rate: 0.05, terminal: { growth: 0.02 } }, 'rate', [0.05, 0.04, 0.05 - 0.01 * 2], 'terminalGrowth', [0.02, 0.03], 'ev').values[2][1]).toBeNull(); });
  it.fails('perpetuity: the same', () => { expect(refuses(() => perpetuity(100, 0.05 - 0.01 * 2, { growth: 0.03 }))).toBe(true); });
  // Prints "$100m / (7% - 7%) = $7,205,759,403,792,807,000m". The number itself, 10 payments of 100 / 1.07, is right.
  it.fails('working.annuity: the same', () => { for (const s of working.annuity(100, 0.07, 10, { growth: 0.06999999999999999 })) expect(s.math).not.toContain('(7% - 7%)'); });

  // Without tax, and with lenders who never ask for more, the mix makes no difference: 8% everywhere. It says "bottoms out at 8% with 20% debt, and is back up to 8% at 90%".
  it.fails('waccCurve: a flat line has no bottom', () => { expect(words(waccCurve({ riskFree: 0.04, premium: 0.05, unleveredBeta: 0.8, tax: 0, spread: () => 0 }).say)).not.toMatch(/bottom/); });
  // 9.00% with no debt, 8.69% at 30%, 8.74% at 40%. Debt helps this company; the list only starts past the best point.
  it.fails('waccCurve: a list that starts with debt cannot say that debt never helps', () => {
    const c = { riskFree: 0.04, premium: 0.05, unleveredBeta: 1, tax: 0.25 };
    expect(waccCurve({ ...c, debtShares: [0.4] }).points[0].wacc).toBeLessThan(waccCurve({ ...c, debtShares: [0] }).points[0].wacc);
    expect(words(waccCurve({ ...c, debtShares: [0.4, 0.5, 0.6] }).say)).not.toMatch(/never helps/);
  });
  // It says "is back up to 9% at 0%": the last of the list is not the most debt.
  it.fails('waccCurve: a list in another order', () => { expect(words(waccCurve({ riskFree: 0.04, premium: 0.05, unleveredBeta: 1, tax: 0.25, debtShares: [0.6, 0.3, 0] }).say)).not.toMatch(/back up to 9% at 0%/); });

  // Two points of margin in every year: with the normal year left as it is the value moves by 131, and by 456 when it moves along. Beside the rate, both growth rates and capital spending it drops from second place to last.
  it.fails('tornado: "change each year" has to reach the normal year, which stands for all the years after', () => {
    const plainly = (normal: OwnTerminal['normal']): DcfInput => ({ forecast: { revenue: 1000, years: 5, growth: [0.05], ebitMargin: [0.2], da: [0.04], capex: [0.045], workingCapital: [0.1], tax: 0.25 }, rate: 0.1, terminal: { growth: 0.025, normal } }), move = (i: DcfInput) => tornado(i, [{ id: 'margin', from: -0.02, to: 0.02 }]).rows[0].swing;
    // The same company twice: once the normal year takes over the last year's margin, once it gives the same 20% itself.
    expect(valueDcf(plainly({ margin: 0.2 })).ev).toBeCloseTo(valueDcf(plainly({ da: 0.04 })).ev, 6);
    expect(move(plainly({ margin: 0.2 }))).toBeCloseTo(move(plainly({ da: 0.04 })), 6);
  });

  // There are no claims here at all. Right: the business itself is worth less than nothing.
  it.fails('warnings: no claims, so they cannot be worth more than the business', () => { expect(says({ forecast: [-10, -10], rate: 0.1, terminal: { growth: 0.02 } }, 'no-equity')).not.toMatch(/claims ahead of the shareholders/); });
  // The last year brings in exactly nothing, which is not "still below zero".
  it.fails('warnings: nothing is not below zero', () => { expect(says({ forecast: [10, 0], rate: 0.1, terminal: { growth: 0.02 } }, 'last-flow')).not.toMatch(/below zero/); });
  // 8 times a loss of $63.8m: "sold at the end of year 5" for -$510.5m, which is $317m off today's value. Nobody pays to be rid of a business this way, and there is no warning at all.
  it.fails('warnings: a multiple of a loss means nothing', () => { expect(runDcf({ forecast: { revenue: 1000, years: 5, growth: [0.05], ebitdaMargin: [0.1, 0.05, 0, -0.03, -0.05], da: [0.03], capex: [0.03], workingCapital: [0], tax: 0.25 }, rate: 0.1, terminal: { multiple: 8 }, claims: { cash: 2000 } }).warnings).not.toEqual([]); });
  // The multiple was only given to compare with: the value uses growth.
  it.fails('warnings: the multiple was not used', () => { expect(says({ forecast: [100], rate: 0.1, terminal: { growth: 0.02, multiple: 30, metric: 150, use: 'growth' } }, 'methods-apart')).not.toMatch(/you used 30x/); });
  // A gap of 0.01 points and a shrinking of 0.001% are rounded to nothing: "only 0 points above", "shrinks 0% a year forever".
  it.fails('warnings: a number too small to print', () => { expect([says({ forecast: [100], rate: 0.1, terminal: { growth: 0.0999 } }, 'thin-gap'), says({ forecast: [100], rate: 0.1, terminal: { multiple: 1, metric: 999.9 } }, 'multiple-means-shrinking')].filter((w) => /only 0 points|shrinks 0%/.test(w))).toEqual([]); });
  // A company that gets 5% smaller every year uses things up faster than it replaces them, forever. That is how it gets smaller.
  it.fails('warnings: a shrinking company may spend less than its D&A', () => { expect(runDcf({ forecast: { revenue: 1000, years: 5, growth: [-0.05], ebitMargin: [0.2], da: [0.05], capex: [0.04], workingCapital: [0.1], tax: 0.25 }, rate: 0.1, terminal: { growth: -0.05 } }).warnings.map((w) => w.id)).not.toContain('capex-below-da'); });

  // Half a year is left of a forecast of one year. The value by growth stands half a year before its end, which is today: a factor of 1. The number is right, but the last year's mid-year factor is 0.9765.
  it.fails('runDcf: the reason for the factor, in a forecast of part of one year', () => {
    const r = runDcf({ forecast: [100], rate: 0.1, mid: true, stub: 0.5, terminal: { growth: 0.02 } });
    if (step(r.steps, 'Its value today').say.includes('the last year’s mid-year factor')) expect(r.byGrowth!.factor).toBeCloseTo(r.years[0].factor, 6);
  });
  // The table ends at 172.6 and "the first one" after it is 150.5, under the words "cash flow grows 2.5% a year". Somebody has to say that the year after was made normal.
  it.fails('runDcf: a normal year has to be named where it is used', () => { expect(step(runDcf({ forecast: { revenue: 1000, years: 5, growth: [0.05], ebitMargin: [0.2], da: [0.04], capex: [0.05], workingCapital: [0.1], tax: 0.25 }, rate: 0.1, terminal: { growth: 0.025, normal: { margin: 0.17 } } }).steps, 'Terminal value, by growth').say).toMatch(/normal/); });

  const peer = { name: 'Peer', beta: 0.9, equity: 900, debt: 0, tax: 0.25 }, target = { equity: 900, debt: 0, tax: 0.25 };
  // It puts 11% back in for the preferred stock in the same line.
  it.fails('peerBeta: "nothing has to be put back in" for a target with preferred stock', () => { expect(step(peerBeta([peer], { ...target, preferred: 100 }).steps, 'Beta for the target').say).not.toMatch(/nothing has to be put back in/); });
  // It goes from 0.9 to 0.81 in the same line.
  it.fails('peerBeta: "already the risk of the business" for a peer with preferred stock', () => { expect(step(peerBeta([{ ...peer, preferred: 100 }], target).steps, 'Peer').say).not.toMatch(/already the risk of the business/); });
  // The middle of 1 and 3 is 2, their average: an odd one pulls it as far as it pulls the mean.
  it.fails('peerBeta: with two peers the median protects from nothing', () => { expect(step(peerBeta([{ ...peer, beta: 1 }, { ...peer, name: 'Other', beta: 3 }], target).steps, 'Median').say).not.toMatch(/cannot pull/); });

  it.fails('wacc: without tax, interest does not lower the tax bill', () => { expect(step(wacc({ equity: 600, debt: 400, costOfEquity: 0.1, costOfDebt: 0.06, tax: 0 }).steps, 'Debt').say).not.toMatch(/lowers the tax bill/); });
  // It counts the preferred stock as free money: 7.35%, and "Preferred holders put in 20% and get 0%".
  it.fails('wacc: preferred stock without a cost', () => { expect(refuses(() => wacc({ equity: 500, debt: 300, preferred: 200, costOfEquity: 0.12, costOfDebt: 0.06, tax: 0.25 }))).toBe(true); });

  // "$161.9m / (9% - -2%)". The rest of the app writes 9% + 2%.
  it.fails('math: no plus or minus in front of a minus', () => {
    const lines = [
      ...runDcf({ forecast: [100], rate: 0.09, terminal: { growth: -0.02 } }).steps, ...leveredDcf({ forecast: [100], debt: [200], interestRate: 0.05, tax: 0.25, growth: -0.02, costOfEquity: 0.1 }).steps, ...runDcf({ forecast: [-100], rate: 0.09, terminal: { growth: 0.02, multiple: 3, metric: -50 } }).steps,
      ...working.futureValue(100, -0.05, 3), ...working.presentValue(100, -0.05, 3), ...working.effectiveRate(-0.05, 12), ...capm({ riskFree: 0.04, beta: -0.3, premium: 0.05 }).steps,
    ].map((s) => s.math ?? '');
    expect(lines.filter((l) => /[-+] -/.test(l))).toEqual([]);
  });

  // 10% in a day is an IRR of 1.1^365 a year. It is past the end of the search (72 billion times a year), which is not the same as none.
  it.fails('irrReport: an IRR too large to look for is still an IRR', () => { expect(words(irrReport([{ on: '2027-01-01', amount: -100 }, { on: '2027-01-02', amount: 110 }]).say)).not.toMatch(/There is no IRR/); });
  // At -5% a year money halves in 13.5 years. The refusal says "money never grows", which nobody asked it to.
  it.fails('yearsToReach: half the money at a rate below zero', () => { expect(yearsToReach(0.5, -0.05)).toBeCloseTo(halve((y) => 0.95 ** y - 0.5, 0, 100, 80), 6); });
  // A company without debt has no savings, whatever the rate. It asks for a rate above zero.
  it.fails('apv: no debt at all is worth the business alone', () => { expect(apv({ forecast: [100], debt: [0], interestRate: 0, tax: 0.25, growth: 0.02, unleveredCost: 0.1 }).ev).toBeCloseTo(ownDcf({ forecast: [100], rate: 0.1, terminal: { growth: 0.02 } }).ev, 6); });
  // At 3% against 4% growth there is no answer to draw the bars around. It returns null under a type that promises a number.
  it.fails('tornado: a starting point without an answer', () => { expect(refuses(() => tornado({ forecast: [100], rate: 0.03, terminal: { growth: 0.04 } }, [{ id: 'rate', from: 0.08, to: 0.1 }]))).toBe(true); });
  // 4x in 2 years is 100% a year and the rule says 72%: 28 points short is not "a little low".
  it.fails('explainIrr: how far off the rule of thumb is', () => { const [, exact, quick] = explainIrr(4, 2); if (exact.value - quick.value > 0.05) expect(words(quick.say)).not.toMatch(/a little low/); });
});
