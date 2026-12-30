/**
 * Made-up companies that hold together: a name, a business you can picture, and three to five years of statements that tie.
 * `makeCompany` gives the numbers, and the rest of this file's functions tell more about the same company. All of them work from the company alone.
 */
import type { Rich } from '~/core/exercise';
import { cap } from '~/core/fmt';
import { clamp, last, roundStep, roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import type { Company, Drivers } from './types';
import { capitalOf } from './company/capital';
import { live, type Past } from './company/history';
import { LAST_YEAR, planFor, planOf, type CompanyOptions } from './company/plan';
import type { Plan } from './company/shape';
import { fill, tell } from './company/turns';

export { LAST_YEAR, type CompanyOptions };
export type { Health, Owner, OwnerKind, Size } from './company/shape';

/** What a company was made from. Working it out again takes about a millisecond, so the last few are kept. */
interface Workings { plan: Plan; past: Past }
const kept = new Map<string, Workings>();
export function workingsOf(id: string, plan = planOf(id)): Workings {
  const have = kept.get(id);
  if (have) return have;
  const w = { plan, past: live(plan) };
  if (kept.size >= 64) kept.delete(kept.keys().next().value!);
  kept.set(id, w);
  return w;
}

/** Picks one of each `{a|b}`, the same one every time for the same company. */
export const choose = (words: string, rng: Rng): string => words.replace(/\{([^{}]*\|[^{}]*)\}/g, (_, options: string) => rng.pick(options.split('|')));

/** A company from a seed. The same seed and options always give the same one. */
export function makeCompany(seed: number, o: CompanyOptions = {}): Company {
  const made = planFor(seed, o), { plan: p, past } = workingsOf(made.id, made), at = new Rng(p.seed), end = last(past.history);
  const drivers = outlook(p, past, at.fork('outlook')), { capital, beta, interestRate } = capitalOf(p, past, drivers);
  const heads = (end.is.revenue * 1000) / at.fork('heads').float(p.money.perHead[0], p.money.perHead[1]);
  return {
    id: p.id, name: p.name, ticker: p.ticker, industry: p.trade.id, what: `${cap(fill(choose(p.business.does, at.fork('does')), { area: p.area, state: p.place.state }))}.`,
    city: `${p.place.city}, ${p.place.state}`, founded: p.founded, employees: Math.max(5, heads < 100 ? Math.round(heads) : roundStep(heads, heads < 1000 ? 10 : 50)), fiscalYearEnd: p.yearEnd,
    history: past.history, drivers: { ...drivers, interestRate }, capital, beta, seed: p.seed,
  };
}

/** Five years ahead as a sensible analyst would first write them down: growth settles toward something the economy can keep up, margins stay close to where they are, and equipment grows with sales. */
function outlook(p: Plan, past: Past, rng: Rng): Omit<Drivers, 'interestRate'> {
  const { money: m, health, trade } = p, h = past.habits, y = last(past.history), five = [0, 1, 2, 3, 4], half = (x: number): number => roundStep(x, 0.005), tenth = (x: number): number => roundTo(x, 3), of = (x: number): number => x / y.is.revenue;
  const middle = (m.growth[0] + m.growth[1]) / 2, usual = middle > 0.05 ? 0.05 + (middle - 0.05) * 0.35 : Math.max(0.015, middle);
  const start = { strong: Math.max(h.growth, usual), steady: h.growth, stretched: Math.min(h.growth, usual), troubled: h.growth * 0.5 }[health], settle = health === 'troubled' ? Math.min(usual, 0.02) : usual;
  const growth = five.map((i) => half(start + (settle - start) * (i / 4) + (i ? 0 : rng.float(-0.004, 0.004))));
  // Troubled companies have the most to win back. The rest gain a little from being larger.
  const better = { strong: 0.001, steady: 0.001, stretched: 0.002, troubled: 0.005 }[health] * clamp(trade.norm.margin / 0.15, 0.7, 2), wear = of(y.is.depreciation), plant = of(y.bs.ppe);
  return {
    growth, grossMargin: five.map((i) => tenth(h.grossMargin + better * 0.6 * (i + 1))), sgaPct: five.map((i) => tenth(Math.max(0.005, h.sga - better * 0.4 * (i + 1)))), rdPct: five.map(() => tenth(h.rd)), stockCompPct: five.map(() => tenth(h.stockComp)),
    capexPct: growth.map((g) => tenth(Math.max(wear * 0.7, wear + (plant * g) / (1 + g)))), depPct: five.map(() => tenth(wear)), amortization: five.map(() => y.is.amortization),
    dso: Math.round(of(y.bs.receivables) * 365), dio: Math.round((y.bs.inventory / y.is.cogs) * 365), dpo: Math.round((y.bs.payables / y.is.cogs) * 365), prepaidPct: tenth(of(y.bs.prepaid)), accruedPct: tenth(of(y.bs.accrued)), deferredRevenuePct: tenth(of(y.bs.deferredRevenue)),
    taxRate: 0.25, cashRate: h.cashRate, minCash: roundStep(h.minCash * y.is.revenue, y.is.revenue > 400 ? 5 : 0.5), dividendPct: roundStep(h.payout, 0.05),
  };
}

/** What happened to the company, year by year: one to three entries, each a sentence or two that the statements bear out. */
export function storyOf(c: Company): { year: string; kind: string; text: Rich }[] {
  const { plan: p, past } = workingsOf(c.id);
  return p.turns.map((t) => ({ year: past.history[t.at].label, kind: t.kind.id, text: tell(t, p, past.history[t.at - 1], past.history[t.at], past.happened[t.at], past.happened[t.at - 1].rate) }));
}
