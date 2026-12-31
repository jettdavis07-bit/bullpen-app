/** What listed companies trade at, and which of them to compare a company with. Every peer is a whole company with statements of its own, so any number here can be looked up in them. */
import type { Rich } from '~/core/exercise';
import { fmt, millions, say } from '~/core/fmt';
import { last, mean, roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import { countShares } from '../dilution';
import type { Company } from '../types';
import { sharedBy } from './alike';
import { multipleOf } from './capital';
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

/** The multiple a business earns by its growth, margin, returns and size. For a listed one, with a little luck in it, this is what the market pays. */
export function earnedMultiple(c: Company): number {
  const { plan } = workingsOf(c.id), y = last(c.history), r = ratiosOf(y, c.history[c.history.length - 2]);
  return multipleOf(plan, mean(c.drivers.growth.slice(0, 3)), usualEbitda(c).ebitda / y.is.revenue, r.returnOnCapital ?? 0);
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
const NEXT: Record<Size, Size> = { small: 'mid', mid: 'large', large: 'mid' };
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

/** What the peers are held against: the company itself, with the multiple it trades at or would earn. */
interface Own { growth: number; margin: number; multiple: number }
const BANDS: readonly Size[] = ['small', 'mid', 'large'];

/**
 * Why a peer is a fair one, and which way its multiple should differ. Two numbers that read the same on the page count as the same.
 * Growth and margin are said to make a multiple high or low only when the company's own multiple, which the student sees on the next page, bears that out.
 */
function fair(p: Plan, q: Plan, t: Listing, own: Own): { fit: NonNullable<PeerCompany['fit']>; why: Rich } {
  const twin = p.business.id === q.business.id, both = twin ? null : sharedBy(p.trade.id, p.business, q.business), fit = twin ? 'same' : both ? 'alike' : 'loose';
  const same = twin ? 'It is in the same business, so this is the closest match.' : both ? `It earns its money the same way. ${both}` : 'It is in the same industry and a different line of work, so give it less weight.';
  const side = (a: number, b: number): number => (pct(a) === pct(b) ? 0 : Math.sign(a - b)), grows = side(t.growth, own.growth), keeps = side(t.margin, own.margin), way = grows * keeps < 0 ? 0 : Math.sign(grows + keeps), agree = grows * keeps > 0;
  const line = `expected growth of ${pct(t.growth)} and EBITDA margin of ${pct(t.margin)}`, an = line.replace('and EBITDA', 'and an EBITDA'), at = times(t.evEbitda), close = Math.abs(t.growth - own.growth) < 0.005 && Math.abs(t.margin - own.margin) < 0.01;
  if (close) return { fit, why: `${same} With ${an}, it is much like this company, so ${at} is a good place to start.` };
  const seen = agree ? `Its ${line} are ${way > 0 ? 'better than here' : 'below what this company has'}` : `It grows ${grows > 0 ? 'faster' : grows < 0 ? 'more slowly' : 'as fast'} and keeps ${keeps > 0 ? 'more' : keeps < 0 ? 'less' : 'as much'} of each dollar: ${an}`;
  if (way * (roundTo(t.evEbitda, 1) - roundTo(own.multiple, 1)) > 0) return { fit, why: `${same} ${seen}${agree ? ', so' : '. That is why'} ${way > 0 ? `shares of a company like this one would usually trade below ${at}` : `${at} is on the low side`}.` };
  // Growth and margin say one thing and the price says another. Size and the line of work are what is left to explain it.
  const larger = Math.sign(BANDS.indexOf(q.size) - BANDS.indexOf(p.size)), dearer = Math.sign(roundTo((q.business.worth ?? 1) - (p.business.worth ?? 1), 2)), more = way < 0;
  const why = way ? [larger === -way && (more ? 'It is larger, and size pulls a multiple up.' : 'It is smaller, and that pulls a multiple down.'), dearer === -way && `Buyers pay ${more ? 'more' : 'less'} for its line of work.`].filter((x): x is string => !!x) : [];
  return { fit, why: `${same} ${[`${seen}.`, ...why, `It trades at ${at}.`].join(' ')}` };
}

type Odd = (p: Plan, rng: Rng, taken: Set<string>, c: Company, kept: readonly PeerCompany[]) => PeerCompany | null;
const listing = (q: Company, why: (t: Listing, w: Plan) => Rich, price = q.capital.sharePrice): PeerCompany => { const t = tradingOf(q, price)!, w = workingsOf(q.id); return { ...t, does: doesOf(w), belongs: false, why: why(t, w.plan) }; };

/** Collecting gas and separating what is in it are one business in practice, and large companies report them as one. */
const GAS = ['gathering', 'processing'], akin = (a: string, b: string): boolean => a === b || (GAS.includes(a) && GAS.includes(b));

/** From this much debt on, in years of EBITDA, a share price says more about the lenders than about the business. */
const TOO_MUCH = 5;
/** From this many times the sales on, in either direction, a multiple says more about the size of a company than about its business. It holds for every company on the list. */
const TOO_FAR = 8;
const apart = (a: Company, b: Company): number => { const r = last(a.history).is.revenue / last(b.history).is.revenue; return Math.max(r, 1 / r); };

/** Companies that show up on a screen for the same industry code and do not belong. */
const ODD: Record<'other' | 'size' | 'bid' | 'debt', Odd> = {
  other: (p, rng, taken, c, kept) => {
    // The kind whose numbers are furthest from this company's, and that nobody on the list is in. A second maker of the same things cannot be out while the first is in.
    const far = (k: string): number => { const e = p.trade.kinds[k]; return Math.abs(mean(e.gross) - mean(p.money.gross)) * 2 + Math.abs(e.ppe - p.money.ppe) + Math.abs(mean(e.ebitda) - mean(p.money.ebitda)) * 3; };
    const here = [p.business.kind, ...kept.map((x) => workingsOf(x.company.id).plan.business.kind)], kinds = Object.keys(p.trade.kinds).filter((k) => !here.some((h) => akin(h, k)));
    if (!kinds.length) return null;
    const kind = kinds.reduce((a, k) => (far(k) > far(a) ? k : a)), q = far(kind) < 0.15 ? null : listedLike(p, rng, taken, { size: p.size, health: 'steady', businesses: p.trade.businesses.filter((b) => b.kind === kind) });
    if (!q) return null;
    const gross = (x: Company): number => ratiosOf(last(x.history)).grossMargin, keeps = (x: Company): number => ratiosOf(last(x.history)).ebitdaMargin, plant = (x: Company): number => last(x.history).bs.ppe / last(x.history).is.revenue;
    // The first difference that is large enough to change what a buyer of shares would pay, and larger than for anybody who stays on the list. A student should see at once that the two do not compare.
    const apartBy = (of: (x: Company) => number, least: number): boolean => { const gap = Math.abs(of(q) - of(c)); return gap > least && kept.every((x) => Math.abs(of(x.company) - of(c)) < gap); };
    const differs = apartBy(gross, 0.06) ? `Its gross margin is ${pct(gross(q), 0)}, against ${pct(gross(c), 0)} here`
      : apartBy(plant, 0.15) ? `It has ${say(plant(q), 'usd')} of equipment and buildings for each dollar of sales, against ${say(plant(c), 'usd')} here`
      : apartBy(keeps, 0.04) ? `Its EBITDA margin is ${pct(keeps(q), 0)}, against ${pct(keeps(c), 0)} here` : null;
    if (!differs) return null;
    return listing(q, () => `It is filed under the same industry and runs a different business: it ${doesOf(workingsOf(q.id))}. ${differs}, so buyers of its shares are paying for something else.`);
  },
  size: (p, rng, taken, c) => {
    const size: Size = p.size === 'large' ? 'small' : 'large', q = listedLike(p, rng, taken, { size, health: 'steady', businesses: p.trade.businesses }), mine = last(c.history).is.revenue;
    if (!q) return null;
    const many = apart(q, c);
    return many < TOO_FAR ? null : listing(q, (t) => `Its revenue is ${millions(t.revenue)}, ${t.revenue > mine ? `${say(many, 'num', 0)} times what this company has` : `and this company has ${say(many, 'num', 0)} times as much`}. Large companies trade at higher multiples because they are safer and their shares are easy to sell, so its multiple does not carry over.`);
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
  const { plan: p } = workingsOf(c.id), rng = new Rng(p.seed).fork('peers'), taken = new Set([c.name.split(' ')[0], c.ticker ?? '']), { businesses } = p.trade, out: PeerCompany[] = [];
  const own: Own = { growth: mean(c.drivers.growth.slice(0, 3)), margin: usualEbitda(c).ebitda / last(c.history).is.revenue, multiple: tradingOf(c)?.evEbitda ?? earnedMultiple(c) };
  const same = businesses.filter((b) => b.id === p.business.id), kin = businesses.filter((b) => b.kind === p.business.kind && b.id !== p.business.id);
  // A peer with a one-time cost in its last year would need explaining before it could be compared. One with too much debt, as the page shows it, and one that is far larger or smaller do not belong.
  const costly = (q: Company): boolean => last(workingsOf(q.id).past.happened).oneOff > 0, wrong = (q: Company): boolean => costly(q) || roundTo(tradingOf(q)!.debtToEbitda, 1) >= TOO_MUCH || apart(q, c) >= TOO_FAR;
  for (let i = 0, k = 0; i < n && k < n * 6; k++) {
    const from = i === 0 ? same : i < Math.max(3, Math.ceil(n * 0.7)) && kin.length > 1 ? kin : businesses, health = FIT[(k + rng.int(0, 1)) % 6];
    let q = listedLike(p, rng, taken, { size: AROUND[p.size][k % 6], health, businesses: from });
    if (!q || ((costly(q) || tradingOf(q)!.debtToEbitda >= TOO_MUCH) && k < n * 2)) continue;
    // Another one near the company's own size takes its place, from the whole industry when its own line of work has nobody. It is drawn apart, so the peers after it stay as they are.
    for (let j = 1; wrong(q) && j <= 14; j++) q = listedLike(p, rng.fork(`nearer ${k}/${j}`), taken, { size: j % 3 ? p.size : NEXT[p.size], health, businesses: j > 8 ? businesses : from }) ?? q;
    if (wrong(q)) continue;
    const t = tradingOf(q)!, w = workingsOf(q.id);
    out.push({ ...t, does: doesOf(w), belongs: true, ...fair(p, w.plan, t, own) });
    i++;
  }
  const odd = rng.shuffle(['other', 'size', 'bid', 'debt'] as const), many = n >= 5 ? 2 : 1, strange: PeerCompany[] = [];
  for (const id of odd) { if (strange.length === many) break; const q = ODD[id](p, rng, taken, c, out); if (q) strange.push(q); }
  return rng.shuffle([...out, ...strange]);
}

/** The middle multiple of the peers that belong. */
export function peerMultiple(peers: readonly PeerCompany[]): number {
  const xs = peers.filter((x) => x.belongs).map((x) => x.evEbitda).sort((a, b) => a - b), m = xs.length >> 1;
  return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2;
}
/** What it is about a company that peers would notice, for a sentence: "the repair business". */
export const bestPart = (p: Plan): string => segment(p.business.parts.reduce((a, x) => ((x[2] ?? 1) > (a[2] ?? 1) ? x : a))[0]);
