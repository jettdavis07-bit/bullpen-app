/** Puts a company together: the plan, the history that follows from it, what it owes, and the years ahead as an analyst would first write them down. */
import type { Rich } from '~/core/exercise';
import { cap } from '~/core/fmt';
import { clamp, last, roundStep, roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import type { Company, Drivers } from '../types';
import { capitalOf } from './capital';
import { live, type Past } from './history';
import { planFor, planOf, type CompanyOptions } from './plan';
import type { Plan } from './shape';
import { fill, tell } from './turns';
import { inWords } from './words';

/** What a company was made from. Working it out again takes about a millisecond, so the last few hundred are kept. */
export interface Workings { plan: Plan; past: Past }
const kept = new Map<string, Workings>();
export function workingsOf(id: string, plan = planOf(id)): Workings {
  const have = kept.get(id);
  if (have) return have;
  const w = { plan, past: live(plan) };
  if (kept.size >= 500) kept.delete(kept.keys().next().value!);
  kept.set(id, w);
  return w;
}

/** Picks one of each `{a|b}`, the same one every time for the same company. */
export const choose = (words: string, rng: Rng): string => words.replace(/\{([^{}]*\|[^{}]*)\}/g, (_, options: string) => rng.pick(options.split('|')));

/** What it does, fitting after its name: "makes pumps for city water systems". */
export const doesOf = ({ plan: p, past }: Workings): string => fill(choose(p.business.does, new Rng(p.seed).fork('does')), { area: p.area, state: p.place.state, n: past.counts.length ? inWords(last(past.counts[0])) : '' });

/** A company from a seed. The same seed and options always give the same one. */
export function makeCompany(seed: number, o: CompanyOptions = {}): Company {
  const made = planFor(seed, o), { plan: p, past } = workingsOf(made.id, made), at = new Rng(p.seed), end = last(past.history);
  const drivers = outlook(p, past, at.fork('outlook')), { capital, beta, interestRate } = capitalOf(p, past, drivers);
  const heads = (end.is.revenue * 1000) / at.fork('heads').float(p.money.perHead[0], p.money.perHead[1]);
  return {
    id: p.id, name: p.name, ticker: p.ticker, industry: p.trade.id, what: `${cap(doesOf({ plan: p, past }))}.`,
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
  // Troubled companies have the most to win back. The rest gain a little from being larger. Where little of each dollar is kept, a small step is already a large one.
  const most = { strong: 0.001, steady: 0.001, stretched: 0.002, troubled: 0.005 }[health] * clamp(trade.norm.margin / 0.15, 0.7, 2), now = Math.max(0, y.is.ebitda / y.is.revenue), better = Math.min(most, 0.06 * now), wear = of(y.is.depreciation), plant = of(y.bs.ppe), owesLittle = y.bs.debt + y.bs.revolver < 2 * y.is.ebitda;
  const grossMargin = five.map((i) => tenth(h.grossMargin + better * 0.6 * (i + 1))), sgaPct = five.map((i) => tenth(Math.max(0.005, h.sga - better * 0.4 * (i + 1)))), interest = of(y.is.interestExpense);
  // A company buys equipment from what is left after interest and taxes, even when more than that wears out. One that owes little can borrow a quarter of a year's EBITDA on top.
  const spare = (i: number): number => { const earned = grossMargin[i] - sgaPct[i] - h.rd - interest; return Math.max(wear * 0.3, (earned - 0.25 * Math.max(0, earned - wear)) * 0.9 - Math.max(0, growth[i]) * 0.1 + (owesLittle ? 0.25 * now : 0)); };
  return {
    growth, grossMargin, sgaPct, rdPct: five.map(() => tenth(h.rd)), stockCompPct: five.map(() => tenth(h.stockComp)),
    capexPct: growth.map((g, i) => tenth(Math.min(spare(i), m.renews ? wear * m.renews : Math.max(wear * 0.7, wear + (plant * g) / (1 + g))))), depPct: five.map(() => tenth(wear)), amortization: five.map(() => y.is.amortization),
    dso: Math.round(of(y.bs.receivables) * 365), dio: Math.round((y.bs.inventory / y.is.cogs) * 365), dpo: Math.round((y.bs.payables / y.is.cogs) * 365), prepaidPct: tenth(of(y.bs.prepaid)), accruedPct: tenth(of(y.bs.accrued)), deferredRevenuePct: tenth(of(y.bs.deferredRevenue)),
    taxRate: 0.25, cashRate: h.cashRate, minCash: roundStep(h.minCash * y.is.revenue, y.is.revenue > 400 ? 5 : 0.5), dividendPct: roundStep(h.payout, 0.05),
  };
}

/** What happened to the company, year by year: one to three entries, each a sentence or two that the statements bear out. */
export function storyOf(c: Company): { year: string; kind: string; text: Rich }[] {
  const { plan: p, past } = workingsOf(c.id);
  return p.turns.map((t) => ({ year: past.history[t.at].label, kind: t.kind.id, text: tell(t, p, past.history[t.at - 1], past.history[t.at], past.happened[t.at], past.happened[t.at - 1].rate) }));
}
