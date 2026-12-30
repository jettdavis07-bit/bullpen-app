/** What the DCF drills share: amounts and rates written with as many decimals as a sum needs, and small ways into the valuation engine. */
import { roundTo } from '~/core/num';
import type { Rng } from '~/core/rng';
import { project, type FlowYear } from '~/finance/dcf';
import { whole } from '../acct/_kit';
import { companyNames, type Sector } from '../kit';

export { ask, blank, cardSteps, deal, draw, gaveUp, low, maker, whole, type Card } from '../acct/_kit';
/** These keep a second decimal when there is one ("$2.25m", "8.75%"), so that every printed sum is true. The ones in `~/drills/kit` round it away. */
export { $, pct } from '~/finance/events/words';
export { num, plus, times } from '~/finance/tvm';
/** "$45", and "$45.50" when there are cents. */
export { ps } from '../kit';

/** Whole when it is written with so many decimals: `even(1, 12.5)`. */
export const even = (decimals: number, ...xs: number[]): boolean => whole(...xs.map((x) => x * 10 ** decimals));

/** The parts still add up to the total after each is rounded to what the page prints. Without this a reader finds "$900m + $2,170m = $3,069m". */
export const addsUp = (decimals: number, total: number, ...parts: number[]): boolean => Math.abs(parts.reduce((a, b) => a + roundTo(b, decimals), 0) - roundTo(total, decimals)) < 1e-9;

export interface Lines { ebitda: number; da: number; capex: number; /** The increase in net working capital. */ tied: number; tax: number }
/** One year of free cash flow from its lines, worked out by the engine. The engine wants shares of revenue, so it gets a revenue that is easy to take shares of. */
export function oneYear({ ebitda, da, capex, tied, tax }: Lines): FlowYear {
  const [y] = project({ revenue: 1000, years: 1, growth: [1], ebitdaMargin: [ebitda / 2000], da: [da / 2000], capex: [capex / 2000], workingCapital: [tied / 1000], tax });
  return Object.fromEntries(Object.entries(y).map(([k, v]) => [k, roundTo(v as number, 9)])) as unknown as FlowYear;
}

/** Companies in one line of business, for questions that say so: "Elgin Dental" and "Brazos Dental". `companyNames` gives each of them a business of its own. */
export function alike(rng: Rng, count: number, sector?: Sector): string[] {
  const names = companyNames(rng, count, sector), first = (n: string) => n.slice(0, n.indexOf(' ')), kind = names[0].slice(names[0].indexOf(' '));
  return names.map((n) => first(n) + kind);
}

/** "Up 0.95 points", "down 1 point": a change in a rate, said out loud. */
export const points = (change: number): string => { const x = roundTo(Math.abs(change) * 100, 2); return `${change < 0 ? 'down' : 'up'} ${x} ${x === 1 ? 'point' : 'points'}`; };
