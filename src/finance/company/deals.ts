/** Past acquisitions in an industry. Each target is a whole made-up company with a history that ends the year before its deal, so its multiple can be explained by its growth and margins. */
import type { Rich } from '~/core/exercise';
import { fmt, millions, say } from '~/core/fmt';
import { clamp, last, mean, roundStep, roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import { addDays, noon, type Day } from '~/core/time';
import type { Company } from '../types';
import { multipleOf } from './capital';
import { doesOf, makeCompany, workingsOf } from './make';
import { fundFor } from './names';
import { band } from './plan';
import { bestPart, listedLike, peersOf, tradingOf, usualEbitda } from './peers';
import { ratiosOf } from './reading';
import type { Health, Plan, Size } from './shape';

const pct = (x: number, decimals?: number): string => say(x, 'pct', decimals);
const times = (x: number): string => say(x, 'x');

export interface PastDeal {
  /** The day it was announced. */
  date: Day;
  target: string;
  /** What the target does, fitting after its name. */
  does: string;
  buyer: string;
  buyerKind: 'strategic' | 'financial';
  /** Of the target, in the last fiscal year before the deal. */
  revenue: number;
  ebitda: number;
  margin: number;
  /** What was expected of it: average sales growth over the next three years. */
  growth: number;
  ev: number;
  evRevenue: number;
  evEbitda: number;
  /** For a listed target: the price per share before the news, the offer, and how much higher it was. Null for a private one. */
  offer: { before: number; perShare: number; premium: number } | null;
  paidIn: 'cash' | 'shares' | 'cash and shares';
  /** Who bought what, and why. */
  say: Rich;
  /** Why it may say little about this company: it is old, it was sold under pressure, or it is far larger or smaller. Null when there is nothing to hold against it. */
  careful: Rich | null;
}

/** The multiple a business earns by its growth, margin, returns and size. For a listed one, with a little luck in it, this is what the market pays. */
export function earnedMultiple(c: Company): number {
  const { plan } = workingsOf(c.id), y = last(c.history), r = ratiosOf(y, c.history[c.history.length - 2]);
  return multipleOf(plan, mean(c.drivers.growth.slice(0, 3)), usualEbitda(c).ebitda / y.is.revenue, r.returnOnCapital ?? 0);
}

/** The day everything is told from when nobody gives one: a spring day after the last year has been reported. */
export const usualDay = (p: Plan): Day => `${p.lastYear + 1}-04-14`;
/** Deals are announced on a working day, most often a Monday, and hardly ever between Christmas and the new year. */
function working(day: Day, rng: Rng): Day {
  let d = rng.chance(0.4) ? addDays(day, -((noon(day).getDay() + 6) % 7)) : day;
  while (noon(d).getDay() % 6 === 0 || /-12-2[2-9]|-12-3|-01-0[1-4]/.test(d)) d = addDays(d, -1);
  return d;
}

/** Where one new site is a large thing. The others have many small ones. */
const MAKERS: ReadonlySet<string> = new Set(['industrial', 'consumer', 'oilfield']);
const SIZES: Record<Size, readonly Size[]> = { small: ['small', 'small', 'mid'], mid: ['mid', 'small', 'mid', 'large'], large: ['large', 'mid', 'large'] };
const HEALTH: readonly Health[] = ['steady', 'strong', 'steady', 'stretched', 'strong', 'steady', 'troubled'];

/** `n` acquisitions in the company's industry over about five years before `today`, the latest first. */
export function pastDealsOf(c: Company, n = 6, today?: Day): PastDeal[] {
  const { plan: p } = workingsOf(c.id), rng = new Rng(p.seed).fork('past deals'), from = today ?? usualDay(p), { trade } = p, taken = new Set([c.name.split(' ')[0], c.ticker ?? '']), trading = new Set(peersOf(c).map((x) => x.company.name)), said = new Set<string>(), mine = last(c.history).is.revenue, out: PastDeal[] = [];
  const kin = trade.businesses.filter((b) => b.kind === p.business.kind), offset = rng.int(0, 6);
  for (let i = 0, k = 0; i < n && k < n * 5; k++) {
    const date = working(addDays(from, -Math.round(50 + ((i + rng.float(0.1, 0.9)) * 1700) / n)), rng), lastYear = +date.slice(0, 4) - 1, size = SIZES[p.size][k % SIZES[p.size].length], health = HEALTH[(offset + k) % 7], listed = rng.chance({ small: 0.15, mid: 0.5, large: 0.85 }[size]);
    const pool = (rng.chance(0.75) ? kin : trade.businesses).filter((b) => band(b, trade, size));
    if (!pool.length) continue;
    const q = makeCompany(rng.int(1, 2 ** 31), { industry: trade.id, size, health, listed, business: rng.pick(pool).id, lastYear }), first = q.name.split(' ')[0];
    // A deal at a price that nobody had ever seen before teaches the wrong lesson, so the dearest ones are left out.
    if (taken.has(first) || trading.has(q.name) || (tradingOf(q)?.evEbitda ?? earnedMultiple(q)) > Math.min(23, trade.multiple * 1.9)) continue;
    taken.add(first);
    // Buyers in the trade come from the same line of work: nobody who makes pet food buys a maker of school uniforms.
    const w = workingsOf(q.id), b = w.plan.business, strategic = rng.chance(health === 'troubled' ? 0.4 : 0.6), buyer = strategic ? listedLike(p, rng, taken, { size: size === 'small' ? 'mid' : 'large', health: 'steady', businesses: trade.businesses.filter((x) => x.kind === b.kind) }) : null, name = buyer?.name ?? fundFor(rng, trade.id);
    if (taken.has(name) || (strategic && !buyer)) continue;
    taken.add(name);

    // A buyer pays a premium for control. For a private company the discount for shares that nobody can trade takes about as much off again.
    const { ebitda } = usualEbitda(q), y = last(q.history), revenue = y.is.revenue, extra = (strategic ? 0.03 : -0.02) + rng.float(-0.05, 0.05), before = q.capital.sharePrice;
    // What is already dear gets a smaller premium.
    const dear = before == null ? 0 : Math.log(tradingOf(q)!.evEbitda / trade.multiple), premium = before == null ? 0 : clamp((health === 'troubled' ? rng.float(0.2, 0.5) : rng.float(0.2, 0.37)) - 0.3 * dear + (strategic ? 0.03 : 0), 0.12, 0.6), perShare = before == null ? 0 : roundTo(before * (1 + premium), before > 20 ? 0 : 1);
    const whole = before == null ? ebitda * earnedMultiple(q) * (1 + extra) : tradingOf(q, perShare)!.ev, ev = roundStep(whole, whole > 400 ? 5 : whole > 60 ? 1 : 0.5), evEbitda = ev / ebitda, margin = ebitda / revenue, growth = mean(q.drivers.growth.slice(0, 3));
    const paidIn = !strategic || size === 'small' ? 'cash' : rng.pick(['cash', 'cash', 'cash and shares', 'shares'] as const);

    const same = buyer && workingsOf(buyer.id).plan.business.id === b.id, lost = y.is.netIncome < 0, reasons = health === 'troubled'
      ? ['The target owed more than it could carry, and its lenders pushed for a sale.', ...(lost ? [`It was losing money, and the buyer ${strategic ? 'thought it could run the business from its own offices' : 'put in new managers'}.`] : [])]
      : strategic && trade.id === 'upstream' ? ['The land lay next to its own, so it could drill longer wells across both.', 'It was running out of good places to drill, and this gave it years more.', 'It could look after the wells with the crews it already had nearby.']
      : strategic && trade.id === 'midstream' ? ['The two systems met, so it could carry the same barrel or the same gas farther.', 'It would have taken years to get the permits to build this itself.', 'It wanted long contracts with customers it did not have yet.']
      : strategic ? [`It wanted the ${bestPart(w.plan)} business, which earns more than the rest.`, same ? 'The two did the same work, so it could close one head office and buy its materials for less.' : `It sold to many of the same customers and had no ${b.goods} to offer them.`, 'It would have taken years to build this itself.', ...(!same || trade.premises === 'office' ? [] : MAKERS.has(trade.id) ? [`It needed another ${trade.premises}, and buying one was quicker than building it.`] : [`It wanted more ${trade.premises}s, and buying them was quicker than opening them one by one.`])]
      : [`It borrowed about ${times(roundStep(Math.min(evEbitda * 0.55, 6.2), 0.5))} EBITDA to pay for it and planned to buy smaller rivals next.`, 'It was the fund’s first company in the industry, bought to add others to.', `The old owners kept ${pct(rng.step(0.1, 0.3, 0.05), 0)} and stayed to run it.`, 'It liked the steady cash and thought the company had never tried hard to sell.'];
    const reason = rng.pick(reasons.filter((x) => !said.has(x.slice(0, 24))).length ? reasons.filter((x) => !said.has(x.slice(0, 24))) : reasons);
    said.add(reason.slice(0, 24));
    const price = before == null ? '' : ` The offer was ${fmt(perShare, 'ps')} a share, ${pct(perShare / before - 1, 0)} above the price before the news.`, days = noon(from).getTime() - noon(date).getTime(), age = days / (365.25 * 86_400_000), apart = revenue / mine;
    const careful = health === 'troubled' ? 'It was a forced sale. A healthy company should get more.' : apart > 6 || apart < 1 / 6 ? `The target was ${apart > 1 ? 'many times larger' : 'much smaller'}, and ${apart > 1 ? 'larger' : 'smaller'} companies sell for ${apart > 1 ? 'higher' : 'lower'} multiples.` : b.kind !== p.business.kind ? 'It is a different line of work in the same industry.' : age > 3.5 ? `It is more than ${age > 4.5 ? 'four' : 'three'} years old, and loans and share prices have changed since.` : null;
    out.push({
      date, target: q.name, does: doesOf(w), buyer: name, buyerKind: strategic ? 'strategic' : 'financial', revenue, ebitda, margin, growth, ev, evRevenue: ev / revenue, evEbitda,
      offer: before == null ? null : { before, perShare, premium: perShare / before - 1 }, paidIn, careful,
      say: `${name} paid ${millions(ev)} for ${q.name}, or ${times(evEbitda)} EBITDA.${price} ${reason}`,
    });
    i++;
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}
