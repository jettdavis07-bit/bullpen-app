/**
 * Who gets what when a startup is sold. `sellCompany` pays everybody at one price, `breakPoints` lists the prices where somebody changes their mind, and
 * `exitCurve` draws it. Money is in millions of dollars, shares in millions. The rules, in the order in which they are applied:
 * debt and costs come first, then preferences by rank, then what the discount of a SAFE adds to its money. What is left goes to common shares, to options worth
 * using, and to investors who share or convert.
 * Each investor picks whatever pays more, knowing that the others do the same. The unused part of the option pool belongs to nobody and gets nothing.
 * A post-money cap counts what the standard paper counts: not the unused pool, not a SAFE that takes its money back, and not preferred shares whose holders take their preference.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { list } from '~/core/fmt';
import { bisect, sum } from '~/core/num';
import { $, pct } from '../events/words';
import { need, plus, times, work, type Working } from '../tvm';
import { total, vestedShares, type CapTable, type Preference, type Promised } from './captable';
import { cash, count, exact, inMath, many4, price as each } from './words';

export interface Holding {
  holder: string;
  name: string;
  kind: 'common' | 'options' | 'preferred' | 'safe' | 'note';
  /** As common stock. For a SAFE or note this is worked out from its cap. */
  shares: number;
  strike?: number;
  /** What was put in, with interest for a note. */
  money?: number;
  multiple?: number;
  participating?: boolean;
  /** For a participating preference: the most it can take in all, as a multiple of the money, before converting is better. */
  cap?: number;
  /** Lower numbers are paid first. The same number shares in proportion. */
  rank?: number;
  /** For a SAFE or note: the valuation cap, and whether it counts the SAFEs themselves. */
  valuationCap?: number;
  capOn?: 'post' | 'pre';
  /** For a SAFE: what it takes off the price of a share in the sale, such as 0.2. A note’s discount is for a priced round, so in a sale it has none. */
  discount?: number;
}
export type Choice = 'share' | 'preference' | 'both' | 'capped' | 'converts' | 'discount' | 'exercises' | 'nothing';
export interface Payout { holder: string; name: string; kind: Holding['kind']; amount: number; /** Of what the owners share. */ share: number; choice: Choice; /** What the other choice would have paid. Null if there is none. */ otherwise: number | null; /** Times the money put in. */ multiple: number | null; why: Rich }
export interface ExitResult { value: number; toOwners: number; payouts: Payout[]; /** One line for each holder, largest first. */ holders: { holder: string; amount: number; share: number }[]; /** What a common share gets. */ perShare: number; preferences: number; steps: Working[]; say: Rich }

/** Everybody who has a claim on a sale, from a cap table. SAFEs and notes that have not turned into shares are on the list too. */
export function holdingsOf(t: CapTable, o: { month?: number; /** Leave out what has not been earned by then. Normally the buyer takes it over and it is paid out later. */ onlyVested?: boolean } = {}): Holding[] {
  const month = o.month ?? t.month, ranks = new Map<string, number>();
  let top = 0;
  const stakes = t.stakes.filter((s) => s.kind !== 'pool').map((s): Holding => {
    const base = { holder: s.holder, name: s.name, shares: o.onlyVested ? vestedShares(s, month) : s.shares };
    if (s.kind === 'options') return { ...base, kind: 'options', strike: s.price ?? 0 };
    if (s.kind !== 'preferred') return { ...base, kind: 'common' };
    const round = s.name.replace(/ \((SAFE|note)\)$/, ''), p: Preference = s.preference ?? { multiple: 1 };
    if (!ranks.has(round)) ranks.set(round, p.senior ? (top -= 1) : top);
    return { ...base, kind: 'preferred', money: (s.issued ?? s.shares) * (s.price ?? 0), multiple: p.multiple, participating: p.participating, cap: p.cap, rank: ranks.get(round) };
  });
  // An open SAFE may take over the terms of one that came later. The lowest cap is worth the most to it.
  const termsOf = (p: Promised, i: number): Promised => (p.mfn ? t.promised.slice(i + 1).filter((q) => !q.mfn).sort((a, b) => (a.cap ?? 1e12) - (b.cap ?? 1e12) || (b.discount ?? 0) - (a.discount ?? 0))[0] ?? p : p);
  // A note is a loan, so it is paid ahead of preferred stock. In a sale the usual one gives money and interest back, or shares at its cap, and its discount is for the next round.
  // A SAFE stands next to preferred stock, and its discount counts in a sale too.
  return [...stakes, ...t.promised.map((p, i): Holding => { const own = termsOf(p, i); return { holder: p.from, name: p.kind === 'safe' ? 'SAFE' : 'Note', kind: p.kind, shares: 0, money: p.amount * (1 + (p.rate * Math.max(0, month - p.month)) / 12), multiple: 1, rank: p.kind === 'note' ? -99 : 0, valuationCap: own.cap, capOn: own.capOn, discount: p.kind === 'safe' ? own.discount : undefined }; })];
}

const claim = (h: Holding): number => (h.money ?? 0) * (h.multiple ?? 1);
const isPaper = (h: Holding): boolean => h.kind === 'safe' || h.kind === 'note';
const investor = (h: Holding): boolean => h.kind === 'preferred' || isPaper(h);
/** What a SAFE or note gets without its cap. A discount buys shares below the price of the sale, so 20% off is worth 1.25 times the money. */
const uncapped = (h: Holding): number => claim(h) / (1 - (h.discount ?? 0));
/** What one holding takes when a common share gets `p`. SAFEs and notes are worked out in `split`. */
function takes(h: Holding, shares: number, p: number): { amount: number; choice: Choice } {
  const plain = p * shares;
  if (h.kind === 'common') return { amount: plain, choice: plain > 0 ? 'share' : 'nothing' };
  if (h.kind === 'options') return p > (h.strike ?? 0) ? { amount: (p - (h.strike ?? 0)) * shares, choice: 'exercises' } : { amount: 0, choice: 'nothing' };
  if (!h.participating) return plain > claim(h) ? { amount: plain, choice: 'converts' } : { amount: claim(h), choice: 'preference' };
  const most = h.cap === undefined ? Infinity : Math.max(h.cap * (h.money ?? 0), claim(h)), both = claim(h) + plain;
  return plain > most ? { amount: plain, choice: 'converts' } : both > most ? { amount: most, choice: 'capped' } : { amount: both, choice: 'both' };
}
/**
 * Preferred stock that takes either its preference or its part, next to a post-money cap. Whether it converts changes what the cap counts and so what a share gets,
 * so each of them has to look at what the sale would bring once it has converted. The one that needs the lowest price for a share comes first.
 */
const choosers = (hs: readonly Holding[]): number[] => (hs.some((h) => isPaper(h) && h.valuationCap !== undefined && h.capOn !== 'pre') ? hs.flatMap((h, i) => (h.kind === 'preferred' && !h.participating && h.shares > 0 && claim(h) > 0 ? [i] : [])).sort((a, b) => claim(hs[a]!) / hs[a]!.shares - claim(hs[b]!) / hs[b]!.shares) : []);
/**
 * SAFEs and notes into shares, when a common share gets `p`. The ones in `plain` leave their cap unused: they take their money back and are not counted, or
 * buy shares with their discount, and then a post-money cap counts those. It does not count the preferred shares in `out`, which take their preference, and
 * nobody counts the unused pool.
 */
function sharesIn(hs: readonly Holding[], plain: ReadonlySet<number>, p: number, out: ReadonlySet<number>): number[] {
  const base = sum(hs.filter((h) => !isPaper(h)).map((h) => h.shares)), bought = hs.map((h, i) => (plain.has(i) && h.discount ? uncapped(h) / p : 0));
  const pre = hs.map((h, i) => (isPaper(h) && !plain.has(i) && h.capOn === 'pre' ? (claim(h) * base) / h.valuationCap! : 0)), parts = hs.map((h, i) => (isPaper(h) && !plain.has(i) && h.capOn !== 'pre' ? claim(h) / h.valuationCap! : 0));
  need(sum(parts) < 1 - 1e-9, 'These SAFEs promise the whole company or more.');
  const all = (base - sum([...out].map((i) => hs[i]!.shares)) + sum(pre) + sum(bought)) / (1 - sum(parts));
  return hs.map((h, i) => (isPaper(h) ? bought[i]! + pre[i]! + parts[i]! * all : h.shares));
}
interface Split { p: number; shares: number[]; paid: { amount: number; choice: Choice }[]; /** Preferred stock that takes its preference and that no post-money cap counts. */ out: ReadonlySet<number> }
/** Shares out a sale. `stuck` is a SAFE or note that has to use its cap even when something else pays more, to see what that would bring. */
function split(hs: readonly Holding[], value: number, stuck = -1): Split {
  const picks = choosers(hs);
  let now = settle(hs, value, stuck, picks, new Set(picks));
  // At first they all take their preference. Then whoever gets more as common stock converts, one after another. A price that suits one more makes nobody go back.
  for (let i = 0; i < picks.length; i++) {
    if (!now.out.has(picks[i]!)) continue;
    const then = settle(hs, value, stuck, picks, new Set([...now.out].filter((j) => j !== picks[i])));
    if (then.paid[picks[i]!]!.amount > claim(hs[picks[i]!]!) * (1 + 1e-9)) { now = then; i = -1; }
  }
  return now;
}
function settle(hs: readonly Holding[], value: number, stuck: number, picks: readonly number[], out: ReadonlySet<number>): Split {
  const plain = new Set(hs.flatMap((h, i) => (isPaper(h) && h.valuationCap === undefined ? [i] : [])));
  for (;;) {
    const onCap = (i: number): boolean => isPaper(hs[i]!) && !plain.has(i), turned = (i: number): boolean => picks.includes(i) && !out.has(i), first = hs.map((h, i) => (investor(h) && !onCap(i) && !turned(i) ? claim(h) : 0)), more = hs.map((h, i) => (plain.has(i) ? uncapped(h) - claim(h) : 0)), left = value - sum(first);
    let p = 0, shares = hs.map((h) => (isPaper(h) ? 0 : h.shares)), paid: Split['paid'];
    if (left < 0) {
      let rest = value;
      const got = hs.map(() => 0);
      for (const rank of [...new Set(hs.filter(investor).map((h) => h.rank ?? 0))].sort((a, b) => a - b)) {
        const group = hs.map((h, i) => ({ h, i })).filter(({ h }) => investor(h) && (h.rank ?? 0) === rank), want = sum(group.map(({ i }) => first[i]!)), part = want > 0 ? Math.min(1, rest / want) : 0;
        group.forEach(({ i }) => { got[i] = first[i]! * part; }); rest -= want * part;
      }
      paid = got.map((amount) => ({ amount, choice: amount > 0 ? 'preference' : 'nothing' }));
    } else if (left < sum(more)) {
      // Everybody has their money back. A discount buys common stock, and here that is all of it, so founders get nothing yet.
      paid = hs.map((_, i) => ({ amount: first[i]! + (more[i]! * left) / sum(more), choice: more[i]! > 0 ? 'discount' : first[i]! > 0 ? 'preference' : 'nothing' }));
    } else {
      const base = sum(shares.filter((_, i) => !out.has(i))), at = (x: number): Omit<Split, 'out'> => { const n = x > 0 ? sharesIn(hs, plain, x, out) : shares; return { p: x, shares: n, paid: hs.map((h, i) => (out.has(i) ? { amount: claim(h), choice: 'preference' } : turned(i) ? { amount: x * h.shares, choice: 'converts' } : onCap(i) ? { amount: x * n[i]!, choice: 'converts' } : isPaper(h) ? { amount: uncapped(h), choice: more[i]! > 0 ? 'discount' : 'preference' } : takes(h, h.shares, x))) }; };
      if (base > 0) p = bisect((x) => sum(at(x).paid.map((y) => y.amount)) - value, 0, (value + sum(hs.map((h) => (h.strike ?? 0) * h.shares))) / base + 1e-9) ?? 0;
      ({ shares, paid } = at(p));
    }
    // A SAFE that would do better without its cap leaves it unused, and the shares of the others are counted again.
    const worst = hs.map((h, i) => ({ i, short: onCap(i) && i !== stuck && claim(h) > 0 ? 1 - paid[i]!.amount / uncapped(h) : 0 })).sort((a, b) => b.short - a.short)[0];
    if (!worst || worst.short <= 1e-9) return { p, shares, paid, out };
    plain.add(worst.i);
  }
}
/** What this investor would get by picking the other way. Null if there is no other way. */
function other(hs: readonly Holding[], i: number, now: Split, value: number): number | null {
  const h = hs[i]!, { choice, amount } = now.paid[i]!;
  if (!investor(h)) return null;
  if (isPaper(h)) return choice === 'converts' ? Math.min(value, uncapped(h)) : h.valuationCap !== undefined ? split(hs, value, i).paid[i]!.amount : choice === 'discount' ? Math.min(amount, claim(h)) : null;
  if (choice === 'converts') return Math.min(value, h.participating && h.cap !== undefined ? h.cap * h.money! : claim(h));
  return split(hs.map((x, j): Holding => (j === i ? { holder: x.holder, name: x.name, kind: 'common', shares: x.shares } : x)), value).paid[i]!.amount;
}

export function sellCompany(o: { value: number; debt?: number; /** Bankers, lawyers, and anything promised to the team out of the price. */ costs?: number; holdings: readonly Holding[] }): ExitResult {
  const { value, debt = 0, costs = 0, holdings: hs } = o, ok = (h: Holding) => h.shares >= 0 && (h.money ?? 0) >= 0 && (h.multiple ?? 1) >= 0 && (h.valuationCap ?? 1) > 0 && (h.discount ?? 0) >= 0 && (h.discount ?? 0) < 1;
  need(Number.isFinite(value) && value >= 0 && debt >= 0 && costs >= 0, 'The price, the debt and the costs cannot be below zero.'); need(hs.length > 0 && hs.every(ok), 'Every holding needs shares, and money that is not below zero.');
  const toOwners = Math.max(0, value - debt - costs), now = split(hs, toOwners), { p } = now, owed = sum(hs.filter(investor).map(claim)), short = owed > toOwners;
  const payouts = hs.map((h, i): Payout => {
    const { amount, choice } = now.paid[i]!, alt = other(hs, i, now, toOwners), money = h.money ?? 0;
    const why: Rich = h.kind === 'common' ? (p > 0 ? `${count(h.shares)} shares at ${each(p)} each.` : 'Common stock is last in line, and nothing is left.')
      : h.kind === 'options' ? (choice === 'exercises' ? `${count(h.shares)} options, each worth ${each(p)} less the ${each(h.strike ?? 0)} it costs to use one.` : `A share gets ${each(p)} and using an option costs ${each(h.strike ?? 0)}, so nobody uses them.`)
      : short ? (amount > 0 ? `There is less than all the investors are owed. This one is owed ${cash(claim(h))} and gets ${cash(amount)}.` : amount === 0 && claim(h) === 0 ? 'Nothing is owed to it.' : 'Others are paid first, and nothing is left for this one.')
      : choice === 'converts' ? `Turning into ${count(now.shares[i]!)} common shares${isPaper(h) ? ' at its cap' : ''} pays ${cash(amount)}. ${isPaper(h) ? (h.discount ? 'Its discount' : 'Taking its money back') : 'Keeping the preference'} would pay ${cash(alt ?? 0)}.${isPaper(h) && h.capOn !== 'pre' && now.out.size ? ' The cap leaves out preferred shares whose holders take their preference.' : ''}`
      : choice === 'discount' ? `Its ${pct(h.discount!)} discount buys shares worth ${cash(uncapped(h))}${amount < uncapped(h) - 1e-9 ? `, and only ${cash(amount)} is there for it` : ''}. Its money back would be ${cash(claim(h))}.${h.valuationCap !== undefined ? ` At its cap it would get ${cash(alt ?? 0)}.` : ''}`
      : choice === 'both' ? `Takes its ${cash(claim(h))} first${p > 0 && now.shares[i]! > 0 ? `, and then ${cash(p * now.shares[i]!)} more as if it held common stock` : ''}.`
      : choice === 'capped' ? `Takes its ${cash(claim(h))} first and shares in the rest, but stops at ${times(amount / money)} its money, which is ${cash(amount)}.`
      : `Takes ${h.multiple === undefined || h.multiple === 1 ? 'its money back' : `${times(h.multiple)} its money`}, ${cash(amount)}.${alt !== null ? ` As common stock it would get ${cash(alt)}.` : ''}`;
    return { holder: h.holder, name: h.name, kind: h.kind, amount, share: toOwners > 0 ? amount / toOwners : 0, choice, otherwise: alt, multiple: money > 0 ? amount / money : null, why };
  });
  const names = [...new Set(hs.map((h) => h.holder))], holders = names.map((holder) => { const amount = sum(payouts.filter((x) => x.holder === holder).map((x) => x.amount)); return { holder, amount, share: toOwners > 0 ? amount / toOwners : 0 }; }).sort((a, b) => b.amount - a.amount);
  const first = payouts.map((x, i) => ({ x, h: hs[i]! })).filter(({ x }) => x.choice === 'preference' || x.choice === 'both' || x.choice === 'capped' || x.choice === 'discount'), off = sum(first.map(({ x, h }) => (x.choice === 'both' ? claim(h) : x.amount))), rest = toOwners - off, none = short || rest < 1e-9;
  const sharing = hs.map((h, i) => ({ h, n: now.shares[i]!, c: now.paid[i]!.choice })).filter(({ c }) => c === 'share' || c === 'converts' || c === 'both' || c === 'exercises'), n = sum(sharing.map((x) => x.n)), strikes = sum(sharing.map((x) => (x.c === 'exercises' ? x.n * (x.h.strike ?? 0) : 0)));
  const common = sum(payouts.filter((x) => x.kind === 'common' || x.kind === 'options').map((x) => x.amount));
  const steps = [
    ...(debt + costs > 0 ? [work('For the owners', toOwners, 'usdm', value >= debt + costs ? 'Lenders and advisers are paid before any owner.' : 'Debt and costs take all of it.', value >= debt + costs ? `${plus([value, -debt, -costs], inMath)} = ${inMath(toOwners)}` : undefined)] : []),
    ...first.map(({ x, h }) => work(`${x.holder}, off the top`, x.choice === 'both' ? claim(h) : x.amount, 'usdm', x.why, x.choice === 'discount' ? (x.amount < uncapped(h) - 1e-9 ? undefined : `${inMath(h.money ?? 0)} / (1 - ${pct(h.discount!)}) = ${inMath(x.amount)}`) : !short && x.choice !== 'capped' && claim(h) > 0 ? `${times(h.multiple ?? 1)} * ${inMath(h.money ?? 0)} = ${inMath(claim(h))}` : undefined)),
    work('Left to share', none ? 0 : rest, 'usdm', none ? 'The investors take everything.' : first.length ? 'Take those amounts off what the owners share.' : 'Nobody takes a preference, so all of it is shared.', !none && first.length ? `${plus([toOwners, ...first.map(({ x, h }) => -(x.choice === 'both' ? claim(h) : x.amount))], inMath)} = ${inMath(rest)}` : undefined),
    ...(p > 0 && n > 0 ? [work('For each share', p, 'ps', strikes > 0 ? 'Add what the option holders pay in, and divide by every share that takes part.' : 'Divide by every share that takes part.', `${strikes > 1e-4 ? `(${inMath(rest)} + ${inMath(strikes)})` : inMath(rest)} / ${many4(n)} = ${exact(p)}`)] : []),
  ];
  const took = first.filter(({ x }) => x.choice !== 'discount').map(({ x }) => x.holder), cheap = first.filter(({ x }) => x.choice === 'discount').map(({ x }) => x.holder), turned = payouts.filter((x) => x.choice === 'converts').map((x) => x.holder);
  const words: Rich = toOwners === 0 ? `Nothing is left for the owners.` : `${debt + costs > 0 ? `After ${$(debt + costs)} of debt and costs, the owners share ${$(toOwners)}.` : `The owners share ${$(toOwners)}.`}${short ? ' That is less than the investors are owed, so common stock gets nothing.' : ''}${took.length && !short ? ` ${list([...new Set(took)])} ${new Set(took).size > 1 ? 'take their' : 'takes its'} preference.` : ''}${cheap.length ? ` ${list([...new Set(cheap)])} ${new Set(cheap).size > 1 ? 'use their' : 'uses its'} discount.` : ''}${turned.length ? ` ${list([...new Set(turned)])} ${new Set(turned).size > 1 ? 'do' : 'does'} better as common stock.` : ''}${!short ? ` Founders and employees get ${common > 0 ? `${cash(common)}, or ${pct(common / toOwners)}` : 'nothing'}.` : ''}`;
  return { value, toOwners, payouts, holders, perShare: p, preferences: owed, steps, say: words };
}

export interface BreakPoint { /** What the owners share at that point. */ at: number; holder: string; what: 'paid' | 'discount' | 'converts' | 'capped' | 'exercises'; say: Rich }
/** Every price at which somebody changes what they do, lowest first. Between two of these, everybody gets a fixed part of each extra dollar. */
export function breakPoints(hs: readonly Holding[]): BreakPoint[] {
  const papers = hs.flatMap((h, i) => (isPaper(h) ? [i] : [])), base = sum(hs.filter((h) => !isPaper(h)).map((h) => h.shares)), owed = sum(hs.filter(investor).map(claim)), extra = sum(papers.map((i) => uncapped(hs[i]!) - claim(hs[i]!))), points: BreakPoint[] = [], picks = choosers(hs), turnedOnce = new Set<number>();
  let out = new Set(picks), from = 0, to = Infinity;
  // Which SAFEs and notes leave their cap unused when a common share gets p, while the preferred shares in `out` take their preference.
  const plainAt = (p: number): Set<number> => {
    const plain = new Set(papers);
    for (;;) {
      const next = papers.filter((i) => plain.has(i) && hs[i]!.valuationCap !== undefined && p * sharesIn(hs, new Set([...plain].filter((j) => j !== i)), p, out)[i]! >= uncapped(hs[i]!) * (1 - 1e-12)).sort((a, b) => hs[a]!.valuationCap! - hs[b]!.valuationCap!)[0];
      if (next === undefined) return plain;
      plain.delete(next);
    }
  };
  const valueAt = (p: number): number => { const plain = plainAt(p), n = sharesIn(hs, plain, p, out); return sum(hs.map((h, i) => (out.has(i) ? claim(h) : picks.includes(i) ? p * h.shares : !isPaper(h) ? takes(h, h.shares, p).amount : plain.has(i) ? uncapped(h) : p * n[i]!))); };
  // Only what happens between the last time a chooser converted and the next.
  const add = (x: BreakPoint): void => { if (x.at >= from * (1 - 1e-12) && x.at < to * (1 - 1e-12)) points.push(x); };
  if (owed > 0) points.push({ at: owed, holder: '', what: 'paid', say: extra > 0 ? `Up to ${inMath(owed)} the investors are getting their money back.` : `Up to ${inMath(owed)} everything goes to the investors. Above that, common stock starts to get something.` });
  if (extra > 0) points.push({ at: owed + extra, holder: '', what: 'discount', say: `Up to ${inMath(owed + extra)} the rest goes to SAFEs with a discount. Above that, common stock starts to get something.` });
  const stretch = (): void => hs.forEach((h, i) => {
    if (isPaper(h)) {
      const counted = base - sum([...out].map((j) => hs[j]!.shares));
      if (h.valuationCap === undefined || claim(h) <= 0 || counted <= 0) return;
      // At this price for a share the cap is better for sure, whatever the others do. The switch lies below it.
      const sure = h.valuationCap / (1 - (h.discount ?? 0)) / counted, flip = bisect((p) => (plainAt(p).has(i) ? -1 : 1), 1e-9, sure * 1.001);
      if (flip === null) return;
      // When somebody converts, a cap can become the better choice at one stroke. Then the switch is where that happens.
      const exact = valueAt(flip * (1 + 1e-9)), at = turnedOnce.has(i) ? exact : Math.max(from, exact);
      if (at < to * (1 - 1e-12)) turnedOnce.add(i);
      add({ at, holder: h.holder, what: 'converts', say: `Above ${$(at)}, ${h.holder} does better as common stock, at its cap.` });
      return;
    }
    const own = h.shares;
    if (h.kind === 'options' && (h.strike ?? 0) > 0) { const at = valueAt(h.strike!); add({ at, holder: h.holder, what: 'exercises', say: `Above ${$(at)} a share gets more than ${each(h.strike!)}, so ${h.holder} will use the options.` }); }
    if (!investor(h) || own <= 0 || claim(h) <= 0 || picks.includes(i)) return;
    if (h.participating && h.cap === undefined) return;
    if (h.participating) { const most = Math.max(h.cap! * h.money!, claim(h)), a = valueAt((most - claim(h)) / own), b = valueAt(most / own); add({ at: a, holder: h.holder, what: 'capped', say: `From ${$(a)} on, ${h.holder} has all its cap allows, ${cash(most)}.` }); add({ at: b, holder: h.holder, what: 'converts', say: `Above ${$(b)}, ${h.holder} does better as common stock.` }); return; }
    const at = valueAt(claim(h) / own); add({ at, holder: h.holder, what: 'converts', say: `Above ${$(at)}, ${h.holder} does better as common stock.` });
  });
  for (;;) {
    // Where the next chooser gets as much as common stock as its preference pays, with everything that follows from its converting.
    const stay = out, next = [...stay].map((i) => { out = new Set([...stay].filter((j) => j !== i)); return { i, at: valueAt(claim(hs[i]!) / hs[i]!.shares), out }; }).sort((a, b) => a.at - b.at)[0];
    out = stay; to = next?.at ?? Infinity; stretch();
    if (!next) break;
    points.push({ at: next.at, holder: hs[next.i]!.holder, what: 'converts', say: `Above ${$(next.at)}, ${hs[next.i]!.holder} does better as common stock.` }); out = next.out; from = next.at;
  }
  return points.sort((a, b) => a.at - b.at);
}

/** What everybody gets at a range of prices. */
export function exitCurve(hs: readonly Holding[], upTo: number, title = 'Who gets what at each price'): { chart: ChartSpec; values: number[]; rows: Record<string, number>[] } {
  need(upTo > 0, 'The highest price has to be above zero.');
  const values = Array.from({ length: 21 }, (_, i) => (upTo * i) / 20), rows = values.map((value) => Object.fromEntries(sellCompany({ value, holdings: hs }).holders.map((h) => [h.holder, h.amount]))), names = [...new Set(hs.map((h) => h.holder))];
  return { values, rows, chart: { kind: 'line', title, x: values.map((v) => $(v)), unit: 'usdm', xLabel: 'What the owners share', series: names.map((name) => ({ name, values: rows.map((r) => r[name] ?? 0) })) } };
}

export interface Offer { name: string; amount: number; pre: number; preference: Preference }
/** Two offers side by side: what is left for everybody except the new investor, and the prices at which one overtakes the other. */
export function compareOffers(a: Offer, b: Offer, at: readonly number[]): { rows: { value: number; a: number; b: number; better: string | null }[]; cross: number[]; steps: Working[]; say: Rich } {
  [a, b].forEach((o) => need(o.amount > 0 && o.pre > 0, 'An offer needs an amount and a value before the money.'));
  const left = (o: Offer) => { const hs: Holding[] = [{ holder: 'Others', name: 'Common', kind: 'common', shares: o.pre }, { holder: 'Investor', name: 'Preferred', kind: 'preferred', shares: o.amount, money: o.amount, multiple: o.preference.multiple, participating: o.preference.participating, cap: o.preference.cap }]; return { gets: (value: number): number => split(hs, value).paid[0]!.amount, bends: breakPoints(hs).map((x) => x.at) }; };
  const A = left(a), B = left(b), fa = A.gets, fb = B.gets, gap = (v: number) => fa(v) - fb(v), side = (g: number): -1 | 0 | 1 => (Math.abs(g) < 1e-9 ? 0 : g > 0 ? 1 : -1), nameOf = (s: number): string => (s > 0 ? a.name : b.name);
  // Between two prices at which somebody changes their mind both lines are straight, so where they cross follows from their ends. Above the last one they stay straight for good.
  const ends = [0, ...new Set([...A.bends, ...B.bends])].sort((x, y) => x - y), runs: { from: number; who: -1 | 0 | 1 }[] = [], run = (from: number, who: -1 | 0 | 1): void => { if (runs[runs.length - 1]?.who !== who) runs.push({ from, who }); };
  ends.forEach((lo, i) => {
    const last = i === ends.length - 1, hi = last ? lo + 1 : ends[i + 1]!, g = [gap(lo), gap(hi)] as const, slope = (g[1] - g[0]) / (hi - lo), at = Math.abs(slope) < 1e-9 ? NaN : lo - g[0] / slope, inside = at > lo + 1e-9 && (last || at < hi - 1e-9);
    if (inside) { run(lo, side(g[0])); run(at, side(slope)); } else run(lo, side(gap((lo + hi) / 2)));
  });
  // Low down the investor takes everything in both, so nothing is left to compare
  while (runs[0]?.who === 0 && runs.length > 1) runs.shift();
  const cross = runs.flatMap((r, i) => { const next = runs.slice(i + 1).find((x) => x.who !== 0); return r.who !== 0 && next && next.who !== r.who ? [runs[i + 1]!.from] : []; }), sides = new Set(runs.map((r) => r.who).filter((x) => x !== 0));
  const better = (v: number): string | null => (side(gap(v)) === 0 ? null : nameOf(gap(v))), part = (o: Offer) => o.amount / (o.pre + o.amount), last = runs[runs.length - 1]!;
  const steps = [a, b].map((o) => work(`${o.name}: part sold`, part(o), 'pct', 'Divide the money by the value after it.', `${$(o.amount)} / (${plus([o.pre, o.amount])}) = ${pct(part(o))}`));
  return { rows: at.map((value) => ({ value, a: fa(value), b: fb(value), better: better(value) })), cross, steps, say: !sides.size ? 'Both leave the others the same at every price.' : runs.length === 1 || (sides.size === 1 && last.who !== 0) ? `${nameOf([...sides][0]!)} leaves the others at least as much at every price.`
    : `${nameOf(runs[0]!.who)} leaves more for the others up to a sale at ${$(runs[1]!.from)}.${runs.slice(1).map((r, i) => ` ${r.who === 0 ? 'Both leave the same' : `${nameOf(r.who)} leaves more`} above that${runs[i + 2] ? `, up to ${$(runs[i + 2]!.from)}` : ''}.`).join('')}` };
}
/** The pool that nobody got disappears in a sale, so everybody owns a bit more than the table says. */
export const partInSale = (t: CapTable, holder: string): number => { const live = t.stakes.filter((s) => s.kind !== 'pool'), all = sum(live.map((s) => s.shares)); need(total(t) > 0 && all > 0, 'Nobody holds any shares.'); return sum(live.filter((s) => s.holder === holder).map((s) => s.shares)) / all; };
