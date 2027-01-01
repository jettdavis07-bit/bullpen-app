/**
 * Who owns a startup, from the day it is founded. Start with `applyAll` and a list of events, or `applyEvent` one at a time: each gives back the new table,
 * every holder's change with the reason in words, and the working. Tables are fully diluted: options, the pool that nobody has been given yet, and preferred
 * stock as the common shares it turns into. Money is in millions of dollars, shares in millions, prices in dollars, and time in months since the start.
 *
 * SAFEs and notes turn into shares at the next priced round and count in the price of that round, so the new investor gets exactly what they pay for.
 */
import type { Block, Rich } from '~/core/exercise';
import { list, say } from '~/core/fmt';
import { bisect, sum } from '~/core/num';
import { $, pct } from '../events/words';
import { need, plus, work, type Working } from '../tvm';
import { cash, clean, count, exact, fmtMonths, inMath, many4, neat, price as each, prices } from './words';

export interface Vest { /** How long until all of it is earned, and how long before anything is. 48 and 12 unless you say. */ months?: number; cliff?: number }
export type Protection = 'none' | 'average' | 'ratchet';
/** What preferred holders get before common in a sale. `exit.ts` works out who gets what. */
export interface Preference { /** Times the money they put in. */ multiple: number; /** They also share in the rest, up to `cap` times their money in all if there is one. */ participating?: boolean; cap?: number; /** Paid ahead of earlier rounds. */ senior?: boolean }

export type StakeKind = 'common' | 'preferred' | 'options' | 'pool';
export interface Stake {
  holder: string;
  kind: StakeKind;
  /** "Common", "Series A", "Options". */
  name: string;
  /** Counted as common stock. */
  shares: number;
  /** Paid for one share of preferred, or the strike of an option. */
  price?: number;
  /** For preferred: how many were sold, and the price at which they turn into common. It starts at `price` and falls when protection kicks in. */
  issued?: number;
  converts?: number;
  protection?: Protection;
  preference?: Preference;
  vesting?: { start: number; months: number; cliff: number };
}
/** Money that has come in and has no shares yet. */
export interface Promised {
  from: string;
  kind: 'safe' | 'note';
  amount: number;
  cap?: number;
  discount?: number;
  /** Whether the cap counts the SAFEs and notes themselves (post-money, the kind everybody has used since 2018) or leaves them out (pre-money). */
  capOn: 'post' | 'pre';
  /** No terms of its own yet: it may take the terms of any later SAFE or note. */
  mfn?: boolean;
  proRata?: boolean;
  rate: number;
  month: number;
}
export interface CapTable { month: number; stakes: Stake[]; promised: Promised[]; /** The price of the last round. */ price: number | null }

interface At { /** Months since the start. The same as the event before unless you say. */ month?: number }
export type CapEvent =
  | ({ type: 'found'; holders: readonly { name: string; shares: number; vesting?: Vest }[]; /** Shares set aside for employees. */ pool?: number } & At)
  | ({ type: 'pool'; /** The pool as a part of the company once it is there. */ size: number } & At)
  | ({ type: 'grant'; to: string; /** One of the two: a number, or a part of the company. */ shares?: number; share?: number; strike: number; vesting?: Vest } & At)
  | ({ type: 'safe'; from: string; amount: number; cap?: number; discount?: number; capOn?: 'post' | 'pre'; mfn?: boolean; proRata?: boolean } & At)
  | ({ type: 'note'; from: string; amount: number; rate: number; cap?: number; discount?: number; capOn?: 'post' | 'pre' } & At)
  | ({ type: 'round'; name: string; amount: number; /** One of the three. */ pre?: number; post?: number; price?: number; lead?: string; /** Others who put in a part of the amount. */ others?: readonly { name: string; amount: number }[]; /** The unused pool as a part of the company after the round. Made before the money unless you say. */ pool?: { size: number; when?: 'before' | 'after' }; /** Holders who buy the part of the new shares that they had of the company. */ proRata?: readonly string[]; protection?: Protection; preference?: Preference } & At)
  | ({ type: 'sell'; from: string; to: string; shares: number; price: number } & At)
  | ({ type: 'leave'; who: string } & At);
export type RoundEvent = Extract<CapEvent, { type: 'round' }>;

export const POOL = 'Option pool';
export const total = (t: CapTable): number => sum(t.stakes.map((s) => s.shares));
const poolOf = (t: CapTable): number => sum(t.stakes.filter((s) => s.kind === 'pool').map((s) => s.shares));
export const held = (t: CapTable, holder: string): number => sum(t.stakes.filter((s) => s.holder === holder).map((s) => s.shares));

export interface Owner { holder: string; shares: number; /** Of the whole company. */ share: number; /** At the price of the last round. Null before there is one. */ worth: number | null }
/** One line for each holder. The shares add up to the company and the parts to 100%. */
export function owners(t: CapTable): Owner[] {
  const all = total(t);
  return [...new Set(t.stakes.map((s) => s.holder))].map((holder) => { const shares = held(t, holder); return { holder, shares, share: all > 0 ? shares / all : 0, worth: t.price === null ? null : shares * t.price }; });
}
/** The table as a drill or a lesson shows it. */
export const capTableBlock = (t: CapTable, title?: string): Block => { const rows = owners(t); return { type: 'table', title, head: ['', 'Shares', 'Owns'], rows: [...rows.map((r) => [r.holder, count(r.shares), pct(r.share)]), ['Total', count(total(t)), '100%']], totals: [rows.length] }; };

/** How much of something is earned after so many months. Nothing before the cliff, then a bit every month. */
export function vestedShare({ months = 48, cliff = 12 }: Vest, after: number): number {
  need(months > 0 && cliff >= 0 && cliff <= months, 'Vesting needs some months, and a cliff inside them.');
  return after < cliff ? 0 : Math.min(1, Math.max(0, Math.floor(after + 1e-9)) / months);
}
export const vestedShares = (s: Stake, month: number): number => (s.vesting ? s.shares * vestedShare(s.vesting, month - s.vesting.start) : s.shares);

// ------------------------------------------------------------------------------------------------ SAFEs and notes into shares

export interface Conversion {
  from: string;
  kind: 'safe' | 'note';
  /** What turns into shares: the money put in, and for a note the interest as well. */
  owed: number;
  interest: number;
  shares: number;
  price: number;
  /** Which of its rights gave the lowest price. */
  by: 'cap' | 'discount' | 'round';
  /** For a SAFE that took somebody else's terms: whose. */
  borrowed?: string;
  why: Rich;
}
interface Offer { by: Conversion['by']; shares: number; part: number; borrowed?: string; cap?: number; discount?: number; capOn?: 'post' | 'pre' }
/**
 * Every SAFE and note at once, because a post-money cap counts the others. `base` is every share there is, `more` what the pool gains in the round: an old
 * pre-money SAFE counts that and leaves out all SAFEs and notes, a post-money one does the reverse. Each holder takes whatever gives the most shares.
 * `extra` is what protection adds for earlier investors. No cap counts it, and only the words need it.
 */
function convertAll(promised: readonly Promised[], month: number, base: number, more: number, price: number, extra = 0): { list: Conversion[]; total: number } {
  const same = (a: number, b: number): boolean => Math.abs(a / b - 1) < 1e-9, later = list(['the new money', ...(more > 0 ? ['the larger pool'] : []), ...(extra > 0 ? ['the shares that protection adds'] : [])]);
  const all = promised.map((p, i) => {
    const interest = p.kind === 'note' ? (p.amount * p.rate * Math.max(0, month - p.month)) / 12 : 0, owed = p.amount + interest;
    const terms = [{ ...p, borrowed: undefined as string | undefined }, ...(p.mfn ? promised.slice(i + 1).filter((q) => !q.mfn).map((q) => ({ ...q, borrowed: q.from })) : [])];
    const offers = terms.flatMap((t): Offer[] => [
      { by: t.discount ? 'discount' : 'round', shares: owed / (price * (1 - (t.discount ?? 0))), part: 0, borrowed: t.discount ? t.borrowed : undefined, discount: t.discount },
      ...(t.cap === undefined ? [] : [t.capOn === 'post' ? { by: 'cap' as const, shares: 0, part: owed / t.cap, borrowed: t.borrowed, cap: t.cap, capOn: t.capOn } : { by: 'cap' as const, shares: (owed * (base + more)) / t.cap, part: 0, borrowed: t.borrowed, cap: t.cap, capOn: t.capOn }]),
    ]);
    const best = (xs: Offer[], size: (o: Offer) => number) => xs.reduce<Offer | null>((a, b) => (size(b) > (a ? size(a) : 0) + 1e-15 ? b : a), null);
    return { p, interest, owed, flat: best(offers, (o) => o.shares), part: best(offers, (o) => o.part), usesPart: false };
  });
  let sharesNow = base;
  // More holders using a post-money cap only ever makes the company bigger, so switching one group after another ends at the answer.
  for (;;) {
    const parts = sum(all.map((x) => (x.usesPart ? x.part!.part : 0)));
    need(parts < 1 - 1e-9, 'These SAFEs promise the whole company or more, so nothing is left for the founders.');
    sharesNow = (base + sum(all.map((x) => (x.usesPart ? 0 : x.flat?.shares ?? 0)))) / (1 - parts);
    const next = all.filter((x) => !x.usesPart && x.part && x.part.part * sharesNow >= (x.flat?.shares ?? 0) - 1e-12 * sharesNow);
    if (!next.length) break;
    next.forEach((x) => { x.usesPart = true; });
  }
  const turned = all.map(({ p, interest, owed, flat, part, usesPart }): Conversion => {
    const used = usesPart ? part! : flat, shares = usesPart ? part!.part * sharesNow : flat?.shares ?? 0, paid = shares > 0 ? owed / shares : Infinity, two = p.kind === 'note' && interest > 0, money = two ? `The ${cash(p.amount)} and ${cash(interest)} of interest` : `The ${cash(p.amount)}`, what = `${money} ${two ? 'turn' : 'turns'}`, whose = used?.borrowed ? ` It took the terms ${used.borrowed} got later.` : '';
    // The price it would have paid at its own cap, for the sentence when something else gave a lower one. A post-money cap leaves cap less money for the shares of everybody else.
    const capped = p.cap === undefined ? NaN : p.capOn === 'post' ? (p.cap - owed) / (sharesNow - shares) : p.cap / (base + more), equal = ' The cap gives the same price.', [low, high] = prices(paid, capped);
    const reason = !used || shares === 0 ? 'It has no cap, so nobody can say yet how many shares it will be.'
      : !Number.isFinite(price) ? `${money} would be ${count(shares)} shares today, at ${each(paid)} each, the price that ${used.borrowed ? `the ${cash(used.cap!)} cap of ${used.borrowed}` : `its ${cash(used.cap!)} cap`} gives.${used.capOn === 'post' ? ` The cap is post-money, so that is ${pct(owed / used.cap!)} of the company as it is today.` : ''}`
      : used.by === 'cap' ? `${what} into ${count(shares)} shares at ${same(paid, price) ? `the price of the round, ${each(paid)}.${equal}` : `${each(paid)}, because the ${cash(used.cap!)} cap gives a lower price than the round.`}${used.capOn === 'post' ? ` The cap is post-money, so that is ${pct(owed / used.cap!)} of the company before ${later}.` : ''}${whose}`
      : used.by === 'discount' ? `${what} into ${count(shares)} shares at ${each(paid)}, which is ${pct(used.discount!)} below the price of the round.${p.cap !== undefined && !used.borrowed ? same(capped, paid) ? equal : ' That is lower than what the cap gives.' : ''}${whose}`
      : p.cap === undefined || same(capped, paid) ? `${what} into ${count(shares)} shares at the price of the round, ${each(paid)}.${p.cap === undefined ? '' : equal}`
      : `${what} into ${count(shares)} shares at the price of the round, ${low}. The cap would give a higher price, ${high}, so it does nothing.`;
    return { from: p.from, kind: p.kind, owed, interest, shares, price: paid, by: used?.by ?? 'round', borrowed: used?.borrowed, why: reason };
  });
  return { list: turned, total: sharesNow };
}
/** The table as if every SAFE and note with a cap turned into shares today, at its cap. This is what a founder really owns. Those without a cap are in `open`. */
export function asConverted(t: CapTable): { table: CapTable; conversions: Conversion[]; open: string[] } {
  const { list } = convertAll(t.promised, t.month, total(t), 0, Infinity), done = list.filter((c) => c.shares > 0);
  return { table: { ...t, stakes: [...t.stakes, ...done.map((c): Stake => ({ holder: c.from, kind: 'preferred', name: c.kind === 'safe' ? 'SAFE' : 'Note', shares: c.shares, issued: c.shares, price: c.price, converts: c.price }))], promised: [] }, conversions: done, open: list.filter((c) => c.shares === 0).map((c) => c.from) };
}

// ------------------------------------------------------------------------------------------------ a priced round

export interface Adjustment {
  holder: string;
  name: string;
  protection: Protection;
  /** The price at which its shares turn into common, before and after. */
  from: number;
  to: number;
  added: number;
  /** What it paid for them, and how many it had as common. */
  paid: number;
  had: number;
  /** A, B and C of the weighted average. */
  counted: number;
  atOld: number;
  atNew: number;
}
/**
 * What earlier investors gain when new shares are sold for less than they paid. A full ratchet gives them the new price. The broad-based weighted average is
 * old price * (A + B) / (A + C): A is every share outstanding, options included and the unused pool left out, B what the new money would have bought at the old price, C what it does buy.
 */
export function protect(t: CapTable, newPrice: number, amount: number): Adjustment[] {
  const outstanding = total(t) - poolOf(t);
  return t.stakes.flatMap((s): Adjustment[] => {
    if (s.kind !== 'preferred' || !s.issued || !s.price || !s.converts || !s.protection || s.protection === 'none' || newPrice >= s.converts - 1e-12) return [];
    const atOld = amount / s.converts, atNew = amount / newPrice, to = s.protection === 'ratchet' ? newPrice : (s.converts * (outstanding + atOld)) / (outstanding + atNew), paid = s.issued * s.price;
    return [{ holder: s.holder, name: s.name, protection: s.protection, from: s.converts, to, added: paid / to - s.shares, paid, had: s.shares, counted: outstanding, atOld, atNew }];
  });
}

export interface RoundResult {
  price: number;
  pre: number;
  post: number;
  /** Shares the pre-money value is spread over, and new ones sold. */
  countBefore: number;
  sold: number;
  poolAdded: number;
  conversions: Conversion[];
  adjustments: Adjustment[];
  /** Who bought the new shares. */
  buyers: { name: string; amount: number; shares: number; proRata: boolean }[];
}
interface Settled { conversions: Conversion[]; capital: number; adjustments: Adjustment[]; before: number; sold: number; poolAdded: number }
/** Everything that follows from one price. */
function settle(t: CapTable, e: RoundEvent, month: number, price: number): Settled {
  const base = total(t), pool = poolOf(t), sold = e.amount / price, adjustments = protect(t, price, e.amount), extra = sum(adjustments.map((a) => a.added)), size = e.pool?.size ?? 0, first = e.pool && e.pool.when !== 'after';
  let poolAdded = 0;
  for (let i = 0; ; i++) {
    const { list, total: capital } = convertAll(t.promised, month, base, poolAdded, price, extra);
    // The pool is a part of everything there is after the round, itself included.
    const next = first ? Math.max(0, (size * (capital + extra + sold) - pool) / (1 - size)) : 0;
    if (Math.abs(next - poolAdded) <= 1e-14 * capital || i > 500) return { conversions: list, capital, adjustments, before: capital + extra + poolAdded, sold, poolAdded };
    poolAdded = next;
  }
}
function priceRound(t: CapTable, e: RoundEvent, month: number): { price: number; pre: number; settled: Settled } {
  if (e.price !== undefined) { const settled = settle(t, e, month, e.price); return { price: e.price, pre: e.price * settled.before, settled }; }
  const pre = e.pre ?? e.post! - e.amount, top = pre / total(t);
  // The more it costs, the fewer shares SAFEs take, but never so few that the company is worth less. So the value before the money rises with the price.
  const x = bisect((u) => (u * top * settle(t, e, month, u * top).before) / pre - 1, 1e-7, 1.001);
  need(x !== null, 'Earlier investors would take more than the company is worth before the new money, through their SAFEs, their notes or their protection. Nobody can price this round.');
  const price = clean(x * top); return { price, pre, settled: settle(t, e, month, price) };
}

// ------------------------------------------------------------------------------------------------ one event after another

export interface Change { holder: string; before: { shares: number; share: number }; after: { shares: number; share: number }; why: Rich }
export interface Outcome { event: CapEvent; before: CapTable; after: CapTable; changes: Change[]; /** For a priced round. */ round: RoundResult | null; steps: Working[]; say: Rich }

export const EMPTY: CapTable = { month: 0, stakes: [], promised: [], price: null };
const amountOk = (x: number, what: string): void => need(Number.isFinite(x) && x > 0, `${what} has to be above zero.`);
const vestingOf = (v: Vest, start: number) => { vestedShare(v, 0); return { start, months: v.months ?? 48, cliff: v.cliff ?? 12 }; };
function compare(before: CapTable, after: CapTable, why: (holder: string, b: number, a: number) => Rich): Change[] {
  const all = [total(before), total(after)], names = [...new Set([...before.stakes, ...after.stakes].map((s) => s.holder))];
  return names.map((holder) => { const b = held(before, holder), a = held(after, holder); return { holder, before: { shares: b, share: all[0] > 0 ? b / all[0] : 0 }, after: { shares: a, share: all[1] > 0 ? a / all[1] : 0 }, why: why(holder, b, a) }; });
}
const addPool = (t: CapTable, more: number): Stake[] => (t.stakes.some((s) => s.kind === 'pool') ? t.stakes.map((s) => (s.kind === 'pool' ? { ...s, shares: s.shares + more } : s)) : more > 0 ? [...t.stakes, { holder: POOL, kind: 'pool', name: POOL, shares: more }] : t.stakes);
const keeps = (shares: number, before: number, after: number, all: readonly [number, number]): Rich => `Still holds ${count(shares)} shares. There are ${count(all[1])} in all and there were ${count(all[0])}, so ${pct(before)} becomes ${pct(after)}.`;

/** What happens to the table. The old one is left as it is. */
export function applyEvent(t: CapTable, e: CapEvent): Outcome {
  const month = e.month ?? t.month, base = total(t), before = { ...t, month };
  need(Number.isFinite(month) && month >= t.month, 'Events have to come in order of time.');
  need(e.type === 'found' ? base === 0 : base > 0, e.type === 'found' ? 'The company already has shares.' : 'Start with the founders and their shares.');
  const done = (after: CapTable, changes: Change[], steps: Working[], words: Rich, round: RoundResult | null = null): Outcome => ({ event: e, before, after, changes, steps, say: words, round });
  switch (e.type) {
    case 'found': {
      e.holders.forEach((h) => amountOk(h.shares, 'The number of shares')); need(e.holders.length > 0 && new Set(e.holders.map((h) => h.name)).size === e.holders.length, 'Every founder needs a name of their own.'); need((e.pool ?? 0) >= 0, 'The pool cannot be below zero.');
      const after: CapTable = { ...before, stakes: addPool({ ...before, stakes: e.holders.map((h) => ({ holder: h.name, kind: 'common', name: 'Common', shares: h.shares, ...(h.vesting ? { vesting: vestingOf(h.vesting, month) } : {}) })) }, e.pool ?? 0) }, all = total(after);
      return done(after, compare(before, after, (h, _, a) => (h === POOL ? `Set aside for people who are not here yet: ${count(a)} shares, or ${pct(a / all)}.` : `Gets ${count(a)} of the ${count(all)} shares, which is ${pct(a / all)}.`)), [work('Shares in all', all, 'shares', 'Add them up. Only the parts matter, so the number itself can be anything.', `${after.stakes.map((s) => many4(s.shares)).join(' + ')} = ${many4(all)}`)], `The company starts with ${count(all)} shares, held by ${list(e.holders.map((h) => h.name))}${e.pool ? ' and an option pool' : ''}.`);
    }
    case 'pool': {
      need(e.size > 0 && e.size < 1, 'A pool has to be more than nothing and less than the whole company.');
      const pool = poolOf(t), more = (e.size * base - pool) / (1 - e.size); need(more > 0, 'The pool is already that big.');
      const after = { ...before, stakes: addPool(before, more) }, all = total(after);
      return done(after, compare(before, after, (h, b, a) => (h === POOL ? `Grows by ${count(more)} shares to ${pct(a / all)} of the company.` : keeps(a, b / base, a / all, [base, all]))), [work('New shares for the pool', more, 'shares', 'The pool is a part of a company that already counts it, so divide by what is left for the others.', `(${pct(e.size)} * ${many4(base)} - ${many4(pool)}) / (1 - ${pct(e.size)}) = ${many4(more)}`)], `The pool is now ${pct(e.size)} of the company. Everybody there today gives up a part for it.`);
    }
    case 'grant': {
      const pool = poolOf(t), shares = e.shares ?? (e.share ?? NaN) * base; amountOk(shares, 'The size of the grant'); need(Number.isFinite(e.strike) && e.strike >= 0, 'A strike price cannot be below zero.'); need(shares <= pool + 1e-12, `The pool has only ${count(pool)} shares left. Make it bigger first.`);
      const vesting = vestingOf(e.vesting ?? {}, month), after: CapTable = { ...before, stakes: [...before.stakes.map((s) => (s.kind === 'pool' ? { ...s, shares: s.shares - shares } : s)), { holder: e.to, kind: 'options', name: 'Options', shares, price: e.strike, vesting }] };
      return done(after, compare(before, after, (h, b, a) => (h === POOL ? `Gives options on ${count(shares)} shares to ${e.to} and has ${a > 1e-12 ? count(a) : 'none'} left.` : h === e.to ? `Gets options on ${count(shares)} shares at ${each(e.strike)}, or ${pct(shares / base)} of the company. ${vesting.cliff === vesting.months ? `All of it is earned after ${fmtMonths(vesting.months)}, and nothing before.` : vesting.cliff > 0 ? `Nothing is earned for ${fmtMonths(vesting.cliff)}, and all of it after ${say(vesting.months, 'int')}.` : `A bit is earned every month, and all of it after ${fmtMonths(vesting.months)}.`}` : `Nothing changes. The shares come out of the pool, which was counted already.`)), [work('Part of the company', shares / base, 'pct', 'Count every share, the pool included.', `${many4(shares)} / ${many4(base)} = ${pct(shares / base)}`)], `${e.to} gets options on ${count(shares)} shares, or ${pct(shares / base)} of the company. They come out of the pool, so nobody is diluted today.`);
    }
    case 'safe': case 'note': {
      amountOk(e.amount, 'The amount'); if (e.cap !== undefined) amountOk(e.cap, 'The cap'); need((e.discount ?? 0) >= 0 && (e.discount ?? 0) < 1, 'A discount lies between 0% and 100%.');
      const note = e.type === 'note', p: Promised = { from: e.from, kind: e.type, amount: e.amount, cap: e.cap, discount: e.discount, capOn: e.capOn ?? (note ? 'pre' : 'post'), rate: note ? e.rate : 0, month, ...(e.type === 'safe' ? { mfn: e.mfn, proRata: e.proRata } : {}) }; need(Number.isFinite(p.rate) && p.rate >= 0, 'An interest rate cannot be below zero.');
      const after: CapTable = { ...before, promised: [...before.promised, p] }, now = asConverted(after), fixed = !note && e.cap !== undefined && p.capOn === 'post';
      // The new one comes last on the list. Its holder can have shares or another SAFE already, and those are no part of what this money buys.
      const mine = e.cap === undefined ? '' : pct(now.conversions[now.conversions.length - 1]!.shares / total(now.table)), inAll = pct(held(now.table, e.from) / total(now.table));
      const steps = e.cap === undefined ? [work('Shares today', 0, 'shares', p.mfn ? 'There is no cap yet, so the number of shares depends on the next round, and on any SAFE or note that comes before it.' : 'There is no cap, so the number of shares depends on the next round alone.')] : p.capOn === 'post' ? [work('Promised', e.amount / e.cap, 'pct', 'Divide the amount by the post-money cap. The next round then dilutes it like everybody else.', `${inMath(e.amount)} / ${$(e.cap)} = ${pct(e.amount / e.cap)}`)] : [work('Promised at the cap', e.amount / (e.cap + e.amount), 'pct', 'The cap counts the company before this money, so add the money to it. Other SAFEs and notes make it a little less.', `${inMath(e.amount)} / (${$(e.cap)} + ${inMath(e.amount)}) = ${pct(e.amount / (e.cap + e.amount))}`)];
      return done(after, compare(before, after, (h, b) => { const a = held(now.table, h) / total(now.table); return now.open.length && e.cap === undefined ? 'No shares are made yet, and there is no cap, so nobody can say how many it will be.' : b > 0 ? `Still holds ${count(b)} shares. Counting ${now.open.length ? 'the SAFEs and notes that have a cap' : 'every SAFE and note at its cap'}, ${held(now.table, h) > b + 1e-9 ? `those go from ${pct(b / base)} to ${pct(b / total(now.table))}. With what ${h} gets for the money, it comes to ${pct(a)}` : `${pct(b / base)} is really ${pct(a)}`}.${now.open.length ? ' The ones without a cap will take something as well.' : ''}` : 'Nothing is left in it.'; }), steps, `${e.from} puts in ${cash(e.amount)} and gets no shares yet.${e.cap !== undefined ? ` At the ${cash(e.cap)} cap that ${fixed ? `is ${mine} of the company before the next round` : `would be ${mine} of the company today`}.${inAll === mine ? '' : ` ${held(before, e.from) > 0 ? `The shares ${e.from} has already ${fixed ? 'go' : 'would go'} from ${pct(held(before, e.from) / base)} to ${pct(held(before, e.from) / total(now.table))}, so that ${fixed ? 'makes' : 'would make'} ${inAll} in all.` : `With what ${e.from} has already, that ${fixed ? 'makes' : 'would make'} ${inAll}.`}`}` : p.mfn ? ' It can take over the terms of any SAFE or note that comes later.' : ''}`);
    }
    case 'sell': {
      amountOk(e.shares, 'The number of shares'); amountOk(e.price, 'The price'); need(e.from !== e.to, 'A sale needs two different people.');
      const own = before.stakes.filter((s) => s.holder === e.from && s.kind === 'common'), can = sum(own.map((s) => vestedShares(s, month))); need(e.shares <= can + 1e-12, `${e.from} has only ${count(can)} earned common shares to sell.`);
      let left = e.shares; const stakes = before.stakes.map((s) => { if (s.holder !== e.from || s.kind !== 'common' || left <= 0) return s; const part = Math.min(left, vestedShares(s, month)); left -= part; return { ...s, shares: s.shares - part }; }).filter((s) => s.kind === 'pool' || s.shares > 1e-12);
      const after: CapTable = { ...before, stakes: [...stakes, { holder: e.to, kind: 'common', name: 'Common', shares: e.shares }] }, paid = e.shares * e.price;
      return done(after, compare(before, after, (h, b, a) => (h === e.from ? `Sells ${count(e.shares)} shares and gets ${cash(paid)}. ${pct(b / base)} becomes ${pct(a / base)}.` : h === e.to ? `Pays ${cash(paid)} for ${count(e.shares)} old shares.` : 'Nothing changes, because no new shares are made.')), [work('Paid to the seller', paid, 'usdm', 'The company gets nothing. The money goes to the person who sold.', `${many4(e.shares)} * ${exact(e.price)} = ${$(paid)}`)], `${e.from} sells ${count(e.shares)} old shares to ${e.to} for ${cash(paid)}. The company gets no cash and nobody else is diluted.`);
    }
    case 'leave': {
      need(before.stakes.some((s) => s.holder === e.who), 'Nobody by that name holds shares.');
      let gone = 0, back = 0; const stakes = before.stakes.map((s) => { if (s.holder !== e.who || !s.vesting) return s; const keep = vestedShares(s, month); if (s.kind === 'options') back += s.shares - keep; else gone += s.shares - keep; return { ...s, shares: keep, vesting: undefined }; });
      const after: CapTable = { ...before, stakes: addPool({ ...before, stakes }, back).filter((s) => s.kind === 'pool' || s.shares > 1e-12) }, all = total(after), had = held(before, e.who), keep = held(after, e.who), optioned = (table: CapTable): number => sum(table.stakes.filter((s) => s.holder === e.who && s.kind === 'options').map((s) => s.shares));
      // Options are no shares yet. Most plans give about 90 days to pay the strike, because an incentive stock option keeps its tax treatment only for three months after the job ends (26 U.S.C. 422(a)(2)).
      const may = optioned(after), own = keep - may, some = (x: number): boolean => x > 1e-12, part = (x: number, of: number): string => (x > of - 1e-12 ? `all ${count(of)}` : `${count(x)} of ${count(of)}`), kept = list([...(some(own) ? [`${part(own, had - optioned(before))} shares`] : []), ...(some(may) ? [`options on ${part(may, optioned(before))} shares`] : [])]), soon = some(may) ? ' Options usually have to be used within about 90 days of leaving.' : '';
      const others = before.stakes.some((s) => s.holder !== e.who && s.kind !== 'pool' && s.shares > 1e-12), waits = before.stakes.some((s) => s.holder === e.who && s.vesting && month - s.vesting.start < s.vesting.cliff);
      return done(after, compare(before, after, (h, b, a) => (h === e.who ? some(keep) ? `Keeps ${kept}${keep < had - 1e-12 ? ', which is what has been earned so far' : ''}.${soon}` : `Keeps nothing. None of the ${count(had)} shares had been earned yet.` : h === POOL && back > 0 ? `Gets back ${count(back)} shares that were never earned.` : gone > 0 ? keeps(a, b / base, a / all, [base, all]) : 'Nothing changes.')), [work('Earned', keep, 'shares', keep > 0 ? `That is ${pct(keep / had)} of what they were given.` : waits ? 'They leave before the cliff, so nothing is earned.' : 'They leave before anything is earned.', keep > 0 ? `${many4(had)} * ${pct(keep / had)} = ${many4(keep)}` : undefined)], `${e.who} leaves with ${kept || 'nothing'}.${soon}${gone > 0 ? ` The company buys back ${some(own) ? 'the other' : 'all'} ${count(gone)} shares${others ? ', so everybody else owns a larger part' : ''}.` : ''}${back > 0 ? ` ${some(may) ? 'The other' : 'All'} ${count(back)} options go back to the pool.` : ''}`);
    }
    case 'round': return roundOutcome(before, e, month, done);
  }
}

function roundOutcome(t: CapTable, e: RoundEvent, month: number, done: (after: CapTable, changes: Change[], steps: Working[], words: Rich, round: RoundResult) => Outcome): Outcome {
  amountOk(e.amount, 'The amount raised'); need([e.pre, e.post, e.price].filter((x) => x !== undefined).length === 1, 'Give one of the three: a value before the money, a value after it, or a price.');
  amountOk(e.pre ?? (e.post !== undefined ? e.post - e.amount : e.price!), e.price === undefined ? 'The value before the money' : 'The price'); need(!e.pool || (e.pool.size >= 0 && e.pool.size < 1), 'A pool has to be less than the whole company.');
  const { price, pre, settled } = priceRound(t, e, month), { conversions, capital, adjustments, before: countBefore, sold, poolAdded: early } = settled, base = total(t), post = pre + e.amount, lead = e.lead ?? `${e.name} investor`;
  const safePart = (name: string) => (held(t, name) + sum(conversions.filter((c) => c.from === name).map((c) => c.shares))) / capital, rights = [...new Set([...(e.proRata ?? []), ...t.promised.filter((p) => p.proRata).map((p) => p.from)])];
  const buyers: RoundResult['buyers'] = [...rights.map((name) => { need(safePart(name) > 0, `${name} owns nothing yet, so there is no share to keep.`); const shares = safePart(name) * sold; return { name, shares, amount: shares * price, proRata: true }; }), ...(e.others ?? []).map((o) => { amountOk(o.amount, 'What an investor puts in'); return { name: o.name, amount: o.amount, shares: o.amount / price, proRata: false }; })], rest = e.amount - sum(buyers.map((b) => b.amount));
  need(rest > -1e-9, 'The others put in more than the whole round.'); if (rest > 1e-9) buyers.unshift({ name: lead, amount: rest, shares: rest / price, proRata: false });
  const terms = { protection: e.protection ?? 'average', preference: e.preference ?? { multiple: 1 } } as const, changed = new Map(adjustments.map((a) => [`${a.holder}/${a.name}`, a]));
  let stakes: Stake[] = t.stakes.map((s) => { const a = s.kind === 'preferred' ? changed.get(`${s.holder}/${s.name}`) : undefined; return a ? { ...s, shares: s.shares + a.added, converts: a.to } : s; });
  stakes.push(...conversions.map((c): Stake => ({ holder: c.from, kind: 'preferred', name: `${e.name} (${c.kind === 'safe' ? 'SAFE' : 'note'})`, shares: c.shares, issued: c.shares, price: c.price, converts: c.price, ...terms })), ...buyers.map((b): Stake => ({ holder: b.name, kind: 'preferred', name: e.name, shares: b.shares, issued: b.shares, price, converts: price, ...terms })));
  const late = e.pool?.when === 'after' ? Math.max(0, (e.pool.size * sum(stakes.map((s) => s.shares)) - poolOf(t)) / (1 - e.pool.size)) : 0, poolAdded = early + late;
  stakes = addPool({ ...t, stakes }, poolAdded);
  const after: CapTable = { month, stakes, promised: [], price }, all = total(after), round: RoundResult = { price, pre, post, countBefore, sold, poolAdded, conversions, adjustments, buyers };
  const changes = compare(t, after, (h, b, a) => {
    const parts: string[] = [], c = conversions.filter((x) => x.from === h), buy = buyers.filter((x) => x.name === h), adj = adjustments.filter((x) => x.holder === h);
    if (h === POOL) return poolAdded > 0 ? `Grows by ${count(poolAdded)} shares, so that ${pct(a / all)} of the company is still to be given out after the round. ${late > 0 ? 'It is made after the money, so the new investor pays for a part of it too.' : 'It counts in the price, so it comes out of those who were there before.'}` : b > 0 ? keeps(a, b / base, a / all, [base, all]) : 'It is used up, and nobody has asked for a new one.';
    adj.forEach((x) => parts.push(`${x.protection === 'ratchet' ? 'A full ratchet' : 'Weighted-average protection'} lowers the price at which its ${x.name} shares convert from ${each(x.from)} to ${each(x.to)}, which adds ${count(x.added)} shares.`));
    c.forEach((x) => parts.push(x.why)); buy.forEach((x) => parts.push(x.proRata ? `Puts in ${cash(x.amount)} more ${Math.abs(a / all - safePart(h)) < 1e-9 ? 'to keep its part of the company.' : `and buys ${pct(safePart(h))} of the new shares, the part it had before them.${a / all > safePart(h) ? '' : ` The ${poolAdded > 0 ? 'larger pool' : 'shares that protection adds'} still dilute${poolAdded > 0 ? 's' : ''} it.`}`}` : `Puts in ${cash(x.amount)} for ${count(x.shares)} new shares at ${each(price)}, which is ${pct(x.shares / all)} of the company.`));
    if (!parts.length) return keeps(a, b / base, a / all, [base, all]);
    return `${parts.join(' ')}${b > 0 ? ` In all, ${pct(b / base) === pct(a / all) ? `it stays at ${pct(a / all)}` : `${pct(b / base)} becomes ${pct(a / all)}`}.` : c.length ? ` After the round it owns ${pct(a / all)}.` : ''}`;
  });
  const parts = [base, ...conversions.map((c) => c.shares), ...(early > 0 ? [early] : []), ...(adjustments.length ? [sum(adjustments.map((a) => a.added))] : [])];
  const steps = [
    work('Shares today', base, 'shares', 'Count everything: founders, options, the pool, and earlier investors.'),
    ...conversions.map((c) => work(`${c.from} converts`, c.shares, 'shares', c.why, `${inMath(c.owed)} / ${exact(c.price)} = ${many4(c.shares)}`)),
    ...(early > 0 ? [work('Added to the pool', early, 'shares', `The new investor wants ${pct(e.pool!.size)} of the company set aside after the round.`)] : []),
    ...adjustments.flatMap((a) => [
      work(`${a.holder}: price at which it converts`, neat(a.to), 'ps', a.protection === 'ratchet' ? 'A full ratchet treats them as if they had paid the new price.' : 'Take the old price. Multiply by the shares there would be if the new money had paid that old price, and divide by the shares there really are. The unused pool is left out.', a.protection === 'ratchet' ? undefined : `${exact(a.from)} * (${many4(a.counted)} + ${many4(a.atOld)}) / (${many4(a.counted)} + ${many4(a.atNew)}) = ${exact(a.to)}`),
      work(`${a.holder}: shares added`, a.added, 'shares', 'Divide what they paid by that price, and take off the shares they had.', `${inMath(a.paid)} / ${exact(a.to)} - ${many4(a.had)} = ${many4(a.added)}`),
    ]),
    ...(parts.length > 1 ? [work('Shares before the money', countBefore, 'shares', 'Add them up. The value before the money is spread over all of these.', `${parts.map(many4).join(' + ')} = ${many4(countBefore)}`)] : []),
    e.price === undefined ? work('Price of a share', neat(price), 'ps', e.pre !== undefined ? 'Divide the value before the money by those shares.' : `Take the new money off the value after it, and divide by those shares.`, `${e.pre !== undefined ? $(pre) : `(${$(post)} - ${$(e.amount)})`} / ${many4(countBefore)} = ${exact(price)}`) : work('Value before the money', pre, 'usdm', 'Multiply those shares by the price of the round.', `${many4(countBefore)} * ${exact(price)} = ${$(pre)}`),
    work('New shares', sold, 'shares', 'Divide the money by the price.', `${inMath(e.amount)} / ${exact(price)} = ${many4(sold)}`),
    work('What the new money buys', e.amount / post, 'pct', 'Divide the money by the value after it.', `${$(e.amount)} / (${plus([pre, e.amount])}) = ${pct(e.amount / post)}`),
    ...(late > 0 ? [work('Pool made after the money', late, 'shares', `Everybody gives up a part for it, the new investor too, so that the pool is ${pct(e.pool!.size)} at the end.`)] : []),
  ];
  return done(after, changes, steps, `The company sells ${pct(e.amount / post)} of itself for ${cash(e.amount)}, at ${each(price)} a share. It is worth ${cash(pre)} before the money and ${cash(post)} after it.${late > 0 ? ` The pool is made after that, so in the end the new shares are ${pct(sold / all)} of the company.` : ''}`, round);
}

/** Runs a list of events from the first day. The last outcome holds the table as it is now. */
export function applyAll(events: readonly CapEvent[], from: CapTable = EMPTY): { table: CapTable; outcomes: Outcome[] } {
  let table = from;
  const outcomes = events.map((e) => { const o = applyEvent(table, e); table = o.after; return o; });
  return { table, outcomes };
}
