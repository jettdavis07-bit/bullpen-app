/** What listed companies trade at, and which of them to compare a company with. Every peer is a whole company with statements of its own, so any number here can be looked up in them. */
import type { Rich } from '~/core/exercise';
import { fmt, millions, say } from '~/core/fmt';
import { last, mean, roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import { countShares } from '../dilution';
import type { Company } from '../types';
import { sharedBy } from './alike';
import { doesOf, makeCompany, workingsOf } from './make';
import { band } from './plan';
import { ratiosOf } from './reading';
import type { Business, Health, Plan, Size } from './shape';
import { segment } from './words';

const pct = (x: number, decimals?: number): string => say(x, 'pct', decimals);
const times = (x: number): string => say(x, 'x');

export interface Listing {
  company: Company;
  price: number;
  /** Diluted, in millions, at that price. */
  shares: number;
  equity: number;
  /** Debt that is not about to become shares, preferred stock and outside owners, less cash and stakes in other companies. */
  netClaims: number;
  ev: number;
  /** The last fiscal year. EBITDA leaves out a one-time cost, and `oneTime` says how much that was. */
  revenue: number;
  ebitda: number;
  oneTime: number;
  margin: number;
  /** Sales growth in the last year, and what analysts expect on average for the next three. */
  grew: number;
  growth: number;
  evRevenue: number;
  evEbitda: number;
  /** Null when there are no earnings to speak of. */
  pe: number | null;
  debtToEbitda: number;
}

/** EBITDA of the last year without what will not come back. */
export const usualEbitda = (c: Company): { ebitda: number; oneTime: number } => {
  const { past } = workingsOf(c.id), oneTime = last(past.happened).oneOff;
  return { ebitda: roundTo(last(c.history).is.ebitda + oneTime, 10), oneTime };
};

/** What a listed company trades at, or would at another price. Null for a private one, unless a price is given. */
export function tradingOf(c: Company, at = c.capital.sharePrice): Listing | null {
  if (at == null) return null;
  const { capital: k, history } = c, y = last(history), count = countShares(k, at), equity = at * count.shares, { ebitda, oneTime } = usualEbitda(c);
  const netClaims = k.debt.reduce((a, d) => a + d.amount, 0) + count.convertibleDebt + k.preferred + k.nci - k.cash - k.investments, ev = equity + netClaims, pe = equity / y.is.toCommon;
  return {
    company: c, price: at, shares: count.shares, equity, netClaims, ev, revenue: y.is.revenue, ebitda, oneTime, margin: ebitda / y.is.revenue,
    grew: y.is.revenue / history[history.length - 2].is.revenue - 1, growth: mean(c.drivers.growth.slice(0, 3)), evRevenue: ev / y.is.revenue, evEbitda: ev / ebitda,
    pe: y.is.toCommon > 0 && pe < 80 ? pe : null, debtToEbitda: (y.bs.debt + y.bs.revolver) / ebitda,
  };
}

export interface PeerCompany extends Listing {
  /** What it does, fitting after its name: "pours iron castings for tractors". */
  does: string;
  /** False for one that a careful analyst would take out. `why` then says what is wrong with it. */
  belongs: boolean;
  /** How close it is, among those that belong: the same business, another one that earns its money the same way, or only the same industry. */
  fit?: 'same' | 'alike' | 'loose';
  why: Rich;
}

const AROUND: Record<Size, readonly Size[]> = { small: ['small', 'mid', 'small', 'mid', 'small', 'large'], mid: ['mid', 'small', 'mid', 'large', 'mid', 'small'], large: ['large', 'mid', 'large', 'mid', 'large', 'small'] };
const FIT: readonly Health[] = ['strong', 'steady', 'steady', 'stretched', 'strong', 'steady'];

/** Listed companies in the same industry, all with different names. */
export function listedLike(p: Plan, rng: Rng, taken: Set<string>, o: { size: Size; health: Health; businesses: readonly Business[]; lastYear?: number }): Company | null {
  const fits = o.businesses.filter((b) => band(b, p.trade, o.size));
  if (!fits.length) return null;
  for (let i = 0; i < 12; i++) {
    const c = makeCompany(rng.int(1, 2 ** 31), { industry: p.trade.id, size: o.size, health: o.health, listed: true, business: rng.pick(fits).id, lastYear: o.lastYear ?? p.lastYear }), first = c.name.split(' ')[0];
    if (taken.has(first) || taken.has(c.ticker!)) continue;
    taken.add(first).add(c.ticker!);
    return c;
  }
  return null;
}

/** Why a peer is a fair one, and which way its multiple should differ. */
function fair(p: Plan, q: Plan, t: Listing, own: { growth: number; margin: number }): { fit: NonNullable<PeerCompany['fit']>; why: Rich } {
  const twin = p.business.id === q.business.id, both = twin ? null : sharedBy(p.trade.id, p.business, q.business), fit = twin ? 'same' : both ? 'alike' : 'loose';
  const same = twin ? 'It is in the same business, so this is the closest match.' : both ? `It earns its money the same way. ${both}` : 'It is in the same industry and a different line of work, so give it less weight.';
  const faster = t.growth - own.growth, better = t.margin - own.margin, line = `expected growth of ${pct(t.growth)} and EBITDA margin of ${pct(t.margin)}`, close = Math.abs(faster) < 0.005 && Math.abs(better) < 0.01;
  return { fit, why: `${same} ${close ? `With ${line.replace('and EBITDA', 'and an EBITDA')}, it is much like this company, so ${times(t.evEbitda)} is a good place to start.`
    : faster >= 0 && better >= 0 ? `Its ${line} are better than here, so shares of a company like this one would usually trade below ${times(t.evEbitda)}.`
    : faster <= 0 && better <= 0 ? `Its ${line} are below what this company has, so ${times(t.evEbitda)} is on the low side.`
    : faster > 0 ? `It grows faster and keeps less of each dollar: ${line.replace('and EBITDA', 'and an EBITDA')}. It trades at ${times(t.evEbitda)}.`
    : `It grows more slowly and keeps more of each dollar: ${line.replace('and EBITDA', 'and an EBITDA')}. It trades at ${times(t.evEbitda)}.`}` };
}

type Odd = (p: Plan, rng: Rng, taken: Set<string>, c: Company) => PeerCompany | null;
const listing = (q: Company, why: (t: Listing, w: Plan) => Rich, price = q.capital.sharePrice): PeerCompany => { const t = tradingOf(q, price)!, w = workingsOf(q.id); return { ...t, does: doesOf(w), belongs: false, why: why(t, w.plan) }; };

/** Collecting gas and separating what is in it are one business in practice, and large companies report them as one. */
const GAS = ['gathering', 'processing'];

/** From this much debt on, in years of EBITDA, a share price says more about the lenders than about the business. */
const TOO_MUCH = 5;

/** Companies that show up on a screen for the same industry code and do not belong. */
const ODD: Record<'other' | 'size' | 'bid' | 'debt', Odd> = {
  other: (p, rng, taken, c) => {
    // The kind whose numbers are furthest from this company's.
    const far = (k: string): number => { const e = p.trade.kinds[k]; return Math.abs(mean(e.gross) - mean(p.money.gross)) * 2 + Math.abs(e.ppe - p.money.ppe) + Math.abs(mean(e.ebitda) - mean(p.money.ebitda)) * 3; };
    const kind = Object.keys(p.trade.kinds).filter((k) => k !== p.business.kind && !(GAS.includes(k) && GAS.includes(p.business.kind))).reduce((a, k) => (far(k) > far(a) ? k : a)), q = far(kind) < 0.15 ? null : listedLike(p, rng, taken, { size: p.size, health: 'steady', businesses: p.trade.businesses.filter((b) => b.kind === kind) });
    if (!q) return null;
    const a = ratiosOf(last(c.history)), b = ratiosOf(last(q.history)), plant = (x: Company): number => last(x.history).bs.ppe / last(x.history).is.revenue;
    // The first difference that is large enough to change what a buyer of shares would pay. A student should see at once that the two do not compare.
    const differs = Math.abs(a.grossMargin - b.grossMargin) > 0.06 ? `Its gross margin is ${pct(b.grossMargin, 0)}, against ${pct(a.grossMargin, 0)} here`
      : Math.abs(plant(q) - plant(c)) > 0.15 ? `It has ${say(plant(q), 'usd')} of equipment and buildings for each dollar of sales, against ${say(plant(c), 'usd')} here`
      : Math.abs(a.ebitdaMargin - b.ebitdaMargin) > 0.04 ? `Its EBITDA margin is ${pct(b.ebitdaMargin, 0)}, against ${pct(a.ebitdaMargin, 0)} here` : null;
    if (!differs) return null;
    return listing(q, () => `It is filed under the same industry and runs a different business: it ${doesOf(workingsOf(q.id))}. ${differs}, so buyers of its shares are paying for something else.`);
  },
  size: (p, rng, taken, c) => {
    const size: Size = p.size === 'large' ? 'small' : 'large', q = listedLike(p, rng, taken, { size, health: 'steady', businesses: p.trade.businesses }), mine = last(c.history).is.revenue;
    if (!q) return null;
    const ratio = last(q.history).is.revenue / mine, apart = ratio > 1 ? ratio : 1 / ratio;
    return apart < 8 ? null : listing(q, (t) => `Its revenue is ${millions(t.revenue)}, ${ratio > 1 ? `${say(apart, 'num', 0)} times what this company has` : `and this company has ${say(apart, 'num', 0)} times as much`}. Large companies trade at higher multiples because they are safer and their shares are easy to sell, so its multiple does not carry over.`);
  },
  bid: (p, rng, taken) => {
    const q = listedLike(p, rng, taken, { size: p.size === 'large' ? 'mid' : p.size, health: 'steady', businesses: p.trade.businesses }), premium = rng.step(0.25, 0.45, 0.01);
    return q && listing(q, (t) => `It has agreed to be bought at ${fmt(t.price, 'ps')} a share, ${pct(premium, 0)} above where it traded before. Its price now follows the offer, so ${times(t.evEbitda)} includes a premium for control. Put it with the past deals.`, roundTo(q.capital.sharePrice! * (1 + premium), 2));
  },
  debt: (p, rng, taken) => {
    const q = listedLike(p, rng, taken, { size: p.size, health: 'troubled', businesses: p.trade.businesses.filter((b) => b.kind === p.business.kind) });
    if (!q || tradingOf(q)!.debtToEbitda < TOO_MUCH) return null;
    return listing(q, (t) => `Debt is ${times(t.debtToEbitda)} EBITDA, and EBITDA itself is well below what it used to be. ${times(t.evEbitda)} says more about its lenders than about what a healthy business like this is worth.`);
  },
};

/**
 * `n` listed companies to compare it with, and one or two more that do not belong, in no particular order. Among the ones that belong,
 * faster growth and better margins come with higher multiples, because that is how `makeCompany` prices its shares.
 */
export function peersOf(c: Company, n = 6): PeerCompany[] {
  const { plan: p } = workingsOf(c.id), rng = new Rng(p.seed).fork('peers'), taken = new Set([c.name.split(' ')[0], c.ticker ?? '']), { businesses } = p.trade, own = { growth: mean(c.drivers.growth.slice(0, 3)), margin: usualEbitda(c).ebitda / last(c.history).is.revenue }, out: PeerCompany[] = [];
  const same = businesses.filter((b) => b.id === p.business.id), kin = businesses.filter((b) => b.kind === p.business.kind && b.id !== p.business.id);
  for (let i = 0, k = 0; i < n && k < n * 4; k++) {
    const from = i === 0 ? same : i < Math.max(3, Math.ceil(n * 0.7)) && kin.length > 1 ? kin : businesses, q = listedLike(p, rng, taken, { size: AROUND[p.size][k % 6], health: FIT[(k + rng.int(0, 1)) % 6], businesses: from });
    // A peer with a one-time cost in its last year would need explaining before it could be compared, and one with too much debt does not belong.
    if (!q || ((last(workingsOf(q.id).past.happened).oneOff > 0 || tradingOf(q)!.debtToEbitda >= TOO_MUCH) && k < n * 2)) continue;
    const t = tradingOf(q)!, w = workingsOf(q.id);
    out.push({ ...t, does: doesOf(w), belongs: true, ...fair(p, w.plan, t, own) });
    i++;
  }
  const odd = rng.shuffle(['other', 'size', 'bid', 'debt'] as const), many = n >= 5 ? 2 : 1, strange: PeerCompany[] = [];
  for (const id of odd) { if (strange.length === many) break; const q = ODD[id](p, rng, taken, c); if (q) strange.push(q); }
  return rng.shuffle([...out, ...strange]);
}

/** The middle multiple of the peers that belong. */
export function peerMultiple(peers: readonly PeerCompany[]): number {
  const xs = peers.filter((x) => x.belongs).map((x) => x.evEbitda).sort((a, b) => a - b), m = xs.length >> 1;
  return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2;
}
/** What it is about a company that peers would notice, for a sentence: "the repair business". */
export const bestPart = (p: Plan): string => segment(p.business.parts.reduce((a, x) => ((x[2] ?? 1) > (a[2] ?? 1) ? x : a))[0]);
