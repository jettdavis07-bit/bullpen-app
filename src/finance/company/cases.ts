/**
 * The years ahead three ways. The base case is what an analyst would write down, management's plan is always a little too hopeful,
 * and the downside is the bad year that a lender wants to see. Each says where it differs from the base case and what the difference is worth.
 */
import type { Rich } from '~/core/exercise';
import { millions, say } from '~/core/fmt';
import { clamp, last, range, roundTo, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { forecast } from '../forecast';
import type { Company, Drivers, Year } from '../types';
import { workingsOf } from './make';
import { customersOf } from './profile';
import { ratiosOf } from './reading';
import type { Plan } from './shape';

export type Case = 'management' | 'base' | 'downside';
export type DifferenceId = 'growth' | 'gross' | 'overhead' | 'capex' | 'stock' | 'collecting';
export interface Difference {
  id: DifferenceId;
  /** What this case assumes and why that is hopeful, or what goes wrong. */
  say: Rich;
  /** What it does to EBITDA in the last year, against the base case with the differences before it already in. */
  ebitda: number;
  /** What it does to cash, all years together: cash from operations less capital spending. */
  cash: number;
}
export interface Outlook { case: Case; drivers: Drivers; years: Year[]; /** Empty for the base case. The largest in EBITDA comes first when it is management's. */ differs: Difference[]; say: Rich }

const pct = (x: number, decimals = 1): string => say(x, 'pct', decimals);
const times = (x: number): string => say(x, 'x');
/** Adds to each year of a list, making it as long as the forecast first. */
const add = (xs: readonly number[], n: number, more: (i: number) => number, least = -Infinity): number[] => range(n).map((i) => roundTo(Math.max(least, (xs[Math.min(i, xs.length - 1)] ?? 0) + more(i)), 4));
const cashOf = (ys: readonly Year[]): number => sum(ys.map((y) => y.cf.cfo + y.cf.capex));
const yearly = (from: Year, to: Year, years: number): number => (to.is.revenue / from.is.revenue) ** (1 / years) - 1;

type Change = { id: DifferenceId; apply(d: Drivers): Drivers; say(d: Drivers, years: Year[]): Rich };

/** Applies changes one at a time, so that what each is worth adds up to the whole difference. */
function build(c: Company, n: number, which: Case, changes: readonly Change[], words: (years: Year[], base: Year[]) => Rich): Outlook {
  const from = last(c.history), run = (d: Drivers): Year[] => forecast(from, d, n), base = run(c.drivers);
  let drivers = c.drivers, years = base;
  const steps = changes.map((x) => {
    const next = x.apply(drivers), after = run(next), step = { id: x.id, ebitda: last(after).is.ebitda - last(years).is.ebitda, cash: cashOf(after) - cashOf(years) };
    drivers = next; years = after;
    return { ...step, tell: x.say };
  });
  return { case: which, drivers, years, differs: steps.map(({ tell, ...s }) => ({ ...s, say: tell(drivers, years) })), say: words(years, base) };
}

/** Where management's plan is too hopeful: always the growth, and one or two more that fit the business. */
function hopes(c: Company, p: Plan, n: number): Change[] {
  const rng = new Rng(p.seed).fork('management'), h = c.history, now = ratiosOf(last(h)), past = h.map((y) => ratiosOf(y)), weak = p.health === 'troubled' || p.health === 'stretched', d0 = c.drivers;
  const turn = (id: string) => p.turns.find((t) => t.kind.id === id), when = (t: { at: number }): string => h[t.at].label, lost = turn('lost-customer'), site = turn('new-site') ?? turn('new-clinics'), faster = weak ? rng.float(0.02, 0.035, 3) : rng.float(0.01, 0.022, 3);
  const have = new Set(customersOf(c).top.map((x) => x.what)), fresh = p.business.buyers.filter((x) => !have.has(x));
  const because = lost ? `It counts on winning back what it lost in ${when(lost)}, and nobody has signed anything.`
    : site ? `It counts on what it built in ${when(site)} being full within two years.`
    : p.trade.id === 'upstream' ? 'It counts on every new well doing as well as the best ones so far.'
    : p.trade.id === 'midstream' ? 'It counts on producers drilling through the whole plan, and their contracts do not oblige them to.'
    : p.business.through ? 'It counts on new customers coming in faster than they ever have.'
    : `It counts on ${fresh.length ? `${rng.pick(fresh)} coming over from a competitor` : 'two large customers coming over from competitors'}, and there is no contract yet.`;
  const growth: Change = {
    id: 'growth', apply: (d) => ({ ...d, growth: add(d.growth, n, (i) => faster * Math.min(1, 0.4 + 0.3 * i)) }),
    say: (_, ys) => `It has revenue growing ${pct(yearly(last(h), last(ys), n))} a year, against ${pct(yearly(last(h), last(forecast(last(h), d0, n)), n))} in the base case. ${because}`,
  };
  const most = 0.3 * ratiosOf(last(forecast(last(h), d0, n))).ebitdaMargin, more = Math.min(most, rng.float(0.018, 0.034, 3) * clamp(p.trade.norm.margin / 0.15, 0.6, 1.6)), lowest = Math.min(...past.map((r) => r.sgaPct)), highest = Math.max(...past.map((r) => r.grossMargin));
  const gross: Change = {
    id: 'gross', apply: (d) => ({ ...d, grossMargin: add(d.grossMargin, n, (i) => (more * (i + 1)) / n) }),
    say: (d) => { const to = last(d.grossMargin); return `Gross margin goes from ${pct(now.grossMargin)} to ${pct(to)}. ${to > highest + 0.002 ? `The best it has done in these years is ${pct(highest)}.` : 'It has been there before, in better times.'} It needs the cost of ${p.business.input} to hold still while its own prices go up.`; },
  };
  const less = Math.min(now.sgaPct * 0.2, more), overhead: Change = {
    id: 'overhead', apply: (d) => ({ ...d, sgaPct: add(d.sgaPct, n, (i) => (-less * (i + 1)) / n, 0.004) }),
    say: (d) => { const to = last(d.sgaPct); return `SG&A comes down from ${pct(now.sgaPct)} of revenue to ${pct(to)}. ${to < lowest - 0.002 ? `It has never been below ${pct(lowest)} in these years` : 'It has been that low before, when the company was simpler'}, and the plan does not say which jobs or offices go.`; },
  };
  const capex: Change = {
    id: 'capex', apply: (d) => ({ ...d, capexPct: add(d.capexPct, n, (i) => -0.26 * (d.capexPct[Math.min(i, d.capexPct.length - 1)] ?? 0)) }),
    say: (d, ys) => `Capital spending is ${pct(last(d.capexPct))} of revenue at the end, against ${pct(d0.capexPct[Math.min(n, d0.capexPct.length) - 1])} in the base case${last(d.capexPct) < last(d.depPct) ? ', and less than what wears out' : ''}. It plans to grow ${pct(yearly(last(h), last(ys), n))} a year with the equipment it has.`,
  };
  const stock: Change = { id: 'stock', apply: (d) => ({ ...d, dio: Math.round(d.dio * 0.85) }), say: (d) => `Goods sit for ${say(d.dio, 'days')} before they sell, down from ${say(d0.dio, 'num', 0)}. That would free cash in the first year, and it has not managed it so far.` };
  const collecting: Change = { id: 'collecting', apply: (d) => ({ ...d, dso: Math.round(d.dso * 0.88) }), say: (d) => `Customers pay in ${say(d.dso, 'days')}, down from ${say(d0.dso, 'num', 0)}. Customers have a say in that too.` };
  const margins = rng.shuffle([...(p.trade.id === 'upstream' ? [] : [gross]), ...(now.sgaPct > 0.06 ? [overhead] : [])]), cash = rng.shuffle([...(p.money.ppe >= 0.1 && !p.money.renews ? [capex] : []), ...(d0.dio >= 40 && last(h).bs.inventory > 0.04 * last(h).is.revenue ? [stock] : []), ...(d0.dso >= 40 ? [collecting] : [])]);
  return [growth, ...margins.slice(0, 1), ...(rng.chance(0.65) || !margins.length ? cash.slice(0, 1) : [])];
}

/** One bad year, a flat one, and a slow way back. How bad depends on how much the industry moves with the economy. */
function trouble(c: Company, p: Plan, n: number): Change[] {
  const rng = new Rng(p.seed).fork('downside'), d0 = c.drivers, { swing = 0 } = p.money, now = ratiosOf(last(c.history));
  // Where little of each dollar is kept, prices are passed on faster. Otherwise a small drop would wipe out a healthy distributor.
  const drop = Math.min(0.3, swing * 1.3, 1 - 1 / (1 + (0.6 * Math.max(0, now.ebitdaMargin)) / (1 - now.grossMargin))), fewer = clamp(0.02 + 0.11 * (p.trade.beta - 0.4), 0.025, 0.1) * rng.float(0.9, 1.2) + (p.business.spread === 'few' ? 0.02 : 0), falls = swing ? Math.max(drop, fewer) : fewer;
  const shape = [1, 0.35, 0, -0.1, 0], gone = [1, 1, 0.75, 0.55, 0.5], at = (xs: readonly number[], i: number): number => xs[Math.min(i, xs.length - 1)];
  const squeeze = swing ? 0 : Math.min(clamp(now.grossMargin * 0.07, 0.008, 0.032), 0.45 * Math.max(0.01, now.ebitdaMargin));
  const growth: Change = {
    id: 'growth', apply: (d) => ({ ...d, growth: range(n).map((i) => { const g = at(d.growth, i); return roundTo(i === 0 ? -falls : i === 1 ? Math.min(g, 0) : g - Math.max(0, falls * at(shape, i)), 4); }) }),
    // Where the base case still shrinks in the second year, the bad case does too.
    say: (d) => { const then = -at(d.growth, 1); return `${swing ? 'Prices drop, and revenue' : 'Revenue'} falls ${pct(falls)} in the first year${n < 2 || swing ? '' : then > 0.0005 ? ` and another ${pct(then)} in the second` : ' and stays flat in the second'}. ${p.business.watch}`; },
  };
  const gross: Change = {
    id: 'gross', apply: (d) => ({ ...d, grossMargin: add(d.grossMargin, n, (i) => (swing ? -(1 - at(d.grossMargin, i)) * (1 / (1 - drop * at(gone, i)) - 1) : -squeeze * at(gone, i)), 0.02) }),
    say: (d) => `Gross margin drops from ${pct(now.grossMargin)} to ${pct(Math.min(...d.grossMargin))}. ${swing ? 'What it costs to run does not fall with the price it is paid.' : p.trade.id === 'healthcare' && p.business.through ? 'Insurers pay less for the same care, and the staff cost what they did.' : p.business.through ? 'It runs more discounts to keep people coming, and rent and pay stay the same.' : 'It cuts prices to keep its customers, and some of its costs stay the same however little it sells.'}`,
  };
  const overhead: Change = {
    id: 'overhead', apply: (d) => ({ ...d, sgaPct: add(d.sgaPct, n, (i) => at(d.sgaPct, i) * falls * 0.6 * at(gone, i)) }),
    say: (d) => `Overhead can be cut only so fast, so SG&A goes up to ${pct(Math.max(...d.sgaPct))} of revenue.`,
  };
  const capex: Change = {
    id: 'capex', apply: (d) => ({ ...d, capexPct: add(d.capexPct, n, (i) => -at(d.capexPct, i) * at([0.35, 0.3, 0.1, 0], i)) }),
    say: () => 'It puts off what it can. Capital spending is cut by about a third for two years, which helps cash and cannot go on for long.',
  };
  const collecting: Change = { id: 'collecting', apply: (d) => ({ ...d, dso: d.dso + (d.dso >= 25 ? Math.max(2, Math.round(d.dso * 0.08)) : 0) }), say: (d) => `Customers pay more slowly: ${say(d.dso, 'days')}, against ${say(d0.dso, 'num', 0)} now.` };
  return [growth, gross, overhead, capex, ...(d0.dso >= 25 && !p.business.through ? [collecting] : [])];
}

/** `years` years ahead, as management, an analyst or a worried lender would have them. */
export function forecastOf(c: Company, years = 5, which: Case = 'base'): Outlook {
  const { plan: p } = workingsOf(c.id), from = last(c.history), line = (ys: Year[]): string => `Revenue goes from ${millions(from.is.revenue)} to ${millions(last(ys).is.revenue)} in ${last(ys).label}, and EBITDA from ${millions(from.is.ebitda)} to ${millions(last(ys).is.ebitda)}.`;
  if (which === 'management') {
    const o = build(c, years, which, hopes(c, p, years), (ys, base) => { const over = last(ys).is.ebitda / last(base).is.ebitda - 1; return `${line(ys)} By then EBITDA is ${pct(over, 0)} above the base case, and a buyer should pay for that only once it happens.`; });
    return { ...o, differs: [...o.differs].sort((a, b) => b.ebitda - a.ebitda) };
  }
  if (which === 'downside') return build(c, years, which, trouble(c, p, years), (ys) => {
    const r = ys.map((y) => ratiosOf(y)), worst = r.reduce((a, x) => ((x.debtToEbitda ?? 99) > (a.debtToEbitda ?? 99) ? x : a)), i = r.indexOf(worst), drawn = Math.max(...ys.map((y) => y.bs.revolver)) - from.bs.revolver, short = ys.find((y) => y.is.ebitda <= 0);
    const debts = worst.debt < 0.05 ? 'It has no debt, so it can wait for better times.' : short ? `EBITDA is gone by ${short.label}, and the lenders are not covered.` : `At the worst point, in ${ys[i].label}, debt is ${times(worst.debtToEbitda!)} EBITDA${worst.ebitdaCover == null ? '' : `, and EBITDA covers interest ${say(worst.ebitdaCover, 'num')} times`}.`;
    return `${line(ys)} ${debts}${drawn > 0.05 ? ` It has to draw ${millions(roundTo(drawn, 1))} on its revolver on the way.` : ''}`;
  });
  return build(c, years, which, [], (ys) => `${line(ys)} Growth settles toward what the industry can keep up, and margins stay close to where they are.`);
}
