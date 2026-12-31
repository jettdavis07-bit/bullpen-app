/**
 * Who a company is: every choice that comes before its numbers, drawn from the seed. What was asked for goes into the id,
 * so all of it can be worked out again from the id alone, and a company that was saved can still tell its story.
 */
import { clamp } from '~/core/num';
import { Rng } from '~/core/rng';
import type { Industry } from '../types';
import { fundFor, nameFor, tickerFor } from './names';
import { areaFor, placeFor } from './places';
import type { Business, Health, Owner, OwnerKind, Plan, Size, Trade } from './shape';
import { INDUSTRIES, TRADES } from './trades';
import { turnsFor } from './turns';

export interface CompanyOptions {
  industry?: Industry;
  /** By sales, against others in its industry. */
  size?: Size;
  listed?: boolean;
  health?: Health;
  /** One particular business, by its id in the industry's file: 'dairy' is a maker of fittings for dairy plants. */
  business?: string;
  /** The last year of the history. */
  lastYear?: number;
}

/** The last full year that made-up companies have, unless a caller asks for another. */
export const LAST_YEAR = 2026;
const SIZES: readonly Size[] = ['small', 'mid', 'large'], HEALTHS: readonly Health[] = ['strong', 'steady', 'stretched', 'troubled'];

/** Who owns private companies of each size and health, against the industry's usual mix. Buyout funds own more of the large ones, and more of those with too much debt. */
type Private = Exclude<OwnerKind, 'public'>;
const BY_SIZE: Record<Size, Record<Private, number>> = { small: { family: 1.2, founder: 1.4, sponsor: 0.7, employees: 1 }, mid: { family: 1, founder: 0.7, sponsor: 1.3, employees: 1 }, large: { family: 0.6, founder: 0.2, sponsor: 2, employees: 0.6 } };
const BY_HEALTH: Record<Health, Record<Private, number>> = { strong: { family: 1.1, founder: 1.4, sponsor: 0.9, employees: 1 }, steady: { family: 1.1, founder: 1, sponsor: 1, employees: 1.1 }, stretched: { family: 0.6, founder: 0.5, sponsor: 1.8, employees: 0.7 }, troubled: { family: 0.8, founder: 0.6, sponsor: 1.6, employees: 0.6 } };

/** The part of a size band that this business can fill, or null when it is not a business of that size. */
export function band(b: Business, trade: Trade, size: Size): [number, number] | null {
  const lo = Math.max(b.sales[0], trade.sizes[size][0]), hi = Math.min(b.sales[1], trade.sizes[size][1]);
  return hi >= lo * 1.2 ? [lo, hi] : null;
}

function ownerFor(rng: Rng, trade: Trade, size: Size, health: Health): OwnerKind {
  return rng.weighted(['family', 'founder', 'sponsor', 'employees'] as const, (k) => trade.owners[k] * BY_SIZE[size][k] * BY_HEALTH[health][k]);
}
/** A family has had time to hand it down, and a founder is still around to run it. */
function yearFounded(rng: Rng, [from, to]: readonly [number, number], owner: OwnerKind): number {
  const span = to - from;
  return owner === 'family' ? rng.int(from, Math.max(from, Math.min(to, 1995) - Math.round(span * 0.2))) : owner === 'founder' ? rng.int(Math.max(from, to - 25), to) : owner === 'employees' ? rng.int(from, from + Math.round(span * 0.7)) : rng.int(from + Math.round(span * 0.2), to);
}

const code = (o: { industry: Industry; size: Size; listed: boolean; health: Health; seed: number }, asked: CompanyOptions): string =>
  [o.industry, o.size, o.listed ? 'listed' : 'private', o.health, o.seed.toString(36), ...(asked.lastYear && asked.lastYear !== LAST_YEAR ? [`y${asked.lastYear}`] : []), ...(asked.business ? ['is', asked.business] : [])].join('-');

/** Every choice about the company with this seed. Each comes from its own stream, so asking for one thing leaves the others as they were. */
export function planFor(seed: number, asked: CompanyOptions = {}): Plan {
  const at = new Rng(seed), from = (what: string): Rng => at.fork(what);
  const industry = asked.industry ?? from('industry').pick(INDUSTRIES), trade = TRADES[industry];
  const wanted = asked.business ? trade.businesses.find((b) => b.id === asked.business) : undefined;
  if (asked.business && !wanted) throw new Error(`There is no business called "${asked.business}" in ${industry}.`);
  const size = asked.size ?? from('size').weighted(SIZES.filter((s) => !wanted || band(wanted, trade, s)), (s) => ({ small: 0.35, mid: 0.45, large: 0.2 })[s]);
  const listed = asked.listed ?? from('listed').chance({ small: 0.2, mid: 0.45, large: 0.8 }[size]);
  const health = asked.health ?? from('health').weighted(HEALTHS, (h) => ({ strong: 0.27, steady: 0.4, stretched: 0.19, troubled: 0.14 })[h]);
  const business = wanted ?? from('business').pick(trade.businesses.filter((b) => band(b, trade, size)));

  const [lo, hi] = band(business, trade, size) ?? [clamp(trade.sizes[size][0], ...business.sales), clamp(trade.sizes[size][1], ...business.sales)];
  const sales = Math.exp(from('sales').float(Math.log(lo), Math.log(hi)));
  const kind = listed ? 'public' : ownerFor(from('owner'), trade, size, health), place = placeFor(from('place'), business.homes ?? trade.homes);
  const { name, first, family } = nameFor(from('name'), { industry, called: business.called, place, owner: kind, large: size === 'large' });
  const founded = yearFounded(from('founded'), business.founded ?? trade.founded, kind), lastYear = asked.lastYear ?? LAST_YEAR, years = from('years').int(3, 5);
  // The first year of the history opens with the balance sheet the fund put together when it bought the company.
  const owner: Owner = kind === 'sponsor' ? { kind, name: fundFor(from('fund'), industry), since: lastYear - years } : { kind, name: kind === 'family' ? family ?? first : '', since: founded };

  const p: Plan = {
    id: code({ industry, size, listed, health, seed: at.seed }, asked), seed: at.seed, trade, business, money: { ...trade.kinds[business.kind], ...business.tune }, size, health, owner, place, name, founded, lastYear, years, sales,
    ticker: listed ? tickerFor(from('ticker'), name) : null,
    each: (business.counts ?? []).map(([, [a, b]], i) => from(`each/${i}`).float(a, b)), area: areaFor(from('area'), place, size, sales, trade.id),
    yearEnd: from('year end').weighted(['December', 'June', 'September', 'March'], (m) => ({ December: 0.82, June: 0.07, September: 0.07, March: 0.04 })[m]!), turns: [],
  };
  return { ...p, turns: turnsFor(from('turns'), p) };
}

const ID = /^([a-z]+)-(small|mid|large)-(listed|private)-(strong|steady|stretched|troubled)-([0-9a-z]+)(?:-y(\d{4}))?(?:-is-([a-z0-9-]+))?$/;
/** The same plan again, from a company's id. */
export function planOf(id: string): Plan {
  const m = ID.exec(id);
  if (!m || !(m[1] in TRADES)) throw new Error(`"${id}" is not the id of a made-up company.`);
  return planFor(parseInt(m[5], 36), { industry: m[1] as Industry, size: m[2] as Size, listed: m[3] === 'listed', health: m[4] as Health, lastYear: m[6] ? +m[6] : undefined, business: m[7] });
}
