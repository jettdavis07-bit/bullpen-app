/**
 * When a company cannot pay everybody: who gets what, on whom the money runs out, and who owns the company afterward.
 * Claims are listed first in line first. Claims with the same `rank` share in proportion to what they are owed. Money is in millions of dollars.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { cap, list, say } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { allFinite, need, plus, work, type Working } from '../tvm';

/**
 * What each kind of claim is, in the usual order. The order you list the claims in is the one that counts.
 * Senior bonds and other unsecured creditors rank alike in law unless somebody agreed to wait. Give them the same `rank` to say so.
 */
export type ClaimKind = 'dip' | 'admin' | 'secured' | 'secondLien' | 'senior' | 'unsecured' | 'subordinated' | 'preferred';
export const CLAIM_KINDS: Readonly<Record<ClaimKind, { name: string; what: Rich }>> = {
  dip: { name: 'Loan made in bankruptcy', what: 'New money lent after the filing. The court can put it ahead of the costs of the case, and ahead of older lenders if they agree or are protected.' },
  admin: { name: 'Costs of the case', what: 'Lawyers, advisers, and goods and work supplied since the filing. A plan has to pay them in full unless they agree to less. Secured lenders usually let a set amount for the lawyers come out ahead of them, which is called a carve-out.' },
  secured: { name: 'Secured lenders', what: 'They have a claim on certain assets, and are paid first from those.' },
  secondLien: { name: 'Second lien lenders', what: 'They have a claim on the same assets, and wait until the first lenders are whole.' },
  senior: { name: 'Senior bonds', what: 'They have no assets of their own to look to, and rank ahead of the junior bonds.' },
  unsecured: { name: 'Unsecured creditors', what: 'Suppliers, landlords and bondholders without a claim on any asset.' },
  subordinated: { name: 'Junior bonds', what: 'They agreed to wait until the senior debt is paid.' },
  preferred: { name: 'Preferred holders', what: 'They own shares that are paid before common stock and after every creditor.' },
};

export interface Claim {
  id: string;
  name?: string;
  kind: ClaimKind;
  /** What is owed, unpaid interest included. */
  owed: number;
  /** Who is ahead of whom: a lower number is paid first, and claims with the same number share alike. Only the order of the numbers counts. Left out: the claim stands right behind the one listed before it. */
  rank?: number;
  /**
   * For a secured claim: what its assets are worth to it, after any lender ahead of it on the same assets. Whatever they do not cover waits with the unsecured creditors.
   * Left out: every asset of the company stands behind it. Two lenders with different assets stand in the same place in the line, so give them the same `rank`.
   */
  collateral?: number;
}
export interface Paid {
  id: string;
  name: string;
  kind: ClaimKind | 'common';
  owed: number;
  paid: number;
  /** Cents on the dollar, as a share: 0.67. Null for common stock, which is not owed anything. */
  recovery: number | null;
  /** What is left when its turn comes, and once it has had it. */
  before: number;
  after: number;
  why: Rich;
}
export interface Waterfall {
  value: number;
  rows: Paid[];
  /** Where the value runs out: the first claim that is not paid in full although something was left for it, and the largest one where several share a place. Null when that happens to nobody: everybody is whole, or the value is used up exactly where one claim ends. */
  fulcrum: string | null;
  common: number;
  steps: Working[];
  say: Rich;
}

/** A claim in one place of the line. A lender whose assets fall short stands in two places, and `short` marks the part that its assets do not cover. */
interface Part { claim: Claim; owed: number; short: boolean }
/** One place in the line. Several claims in it share in proportion. */
interface Slot { part: Part[]; owed: number }
const nameOf = (c: Claim): string => c.name ?? CLAIM_KINDS[c.kind].name;
/** Its name inside a sentence: "Land loan" turns into "the land loan", and a proper name such as "Bond B" stays as it is. */
const the = (c: Claim): string => { const name = nameOf(c); return /^[A-Z][a-z]+( [a-z]+)*$/.test(name) ? `the ${name[0].toLowerCase()}${name.slice(1)}` : name; };
/** "The land loan", and "the secured loan" for a claim that goes by its lenders. */
const loanOf = (c: Claim): string => the(c).replace(/ lenders?(?= \d+$|$)/i, ' loan');
/** "The junior bonds get", and "the land loan gets". */
const severalOf = (cs: readonly Claim[]): boolean => cs.length > 1 || /[^s]s( \d+)?$|^[A-Z][a-z]*[^s]s of /.test(nameOf(cs[0]));
/** The law wants these paid in cash, in full, on the day the plan takes effect, unless the people who are owed agree to something else. They are in no class and have no vote. */
const inCashByLaw = (c: Claim): boolean => c.kind === 'dip' || c.kind === 'admin';
/** Those who hold a claim. Costs cannot give anything away or own shares, so there it is the people who are owed them. */
const holders = (c: Claim): string => (c.kind === 'admin' && !c.name ? 'the people who are owed the costs of the case' : the(c));
/** Several of them after "to" or "from". The costs come last, so that nobody takes the next name for something they are owed as well. */
function together(word: string, cs: readonly string[]): string {
  const long = (s: string): boolean => s.startsWith('the people who'), names = [...cs].sort((x, y) => Number(long(x)) - Number(long(y)));
  return names.length === 2 && long(names[1]) ? `${word} ${names[0]} and ${word} ${names[1]}` : `${word} ${list(names)}`;
}
/** Two claims of one kind that came without a name get a number each, so that nobody mixes them up. */
const named = (claims: readonly Claim[]): Claim[] => claims.map((c, i) => (claims.some((x, k) => k !== i && nameOf(x) === nameOf(c)) ? { ...c, name: `${nameOf(c)} ${claims.slice(0, i + 1).filter((x) => nameOf(x) === nameOf(c)).length}` } : c));
/** What its assets do not cover. */
const uncovered = (c: Claim): number => (c.collateral === undefined ? 0 : Math.max(0, c.owed - c.collateral));

/** The place of every claim: 0 for the first in line, then 1, 2 and so on. */
function placesOf(claims: readonly Claim[]): number[] {
  // Without a rank, a claim is one step behind the claim listed before it, and still ahead of the next higher rank.
  let rank = -Infinity, step = 0;
  const at = claims.map((c) => { if (c.rank === undefined) step++; else { rank = c.rank; step = 0; } return { rank, step }; });
  const ahead = (x: { rank: number; step: number }, y: { rank: number; step: number }) => x.rank < y.rank || (x.rank === y.rank && x.step < y.step);
  return at.map((y) => new Set(at.filter((x) => ahead(x, y)).map((x) => `${x.rank} ${x.step}`)).size);
}
function lineUp(claims: readonly Claim[]): Slot[] {
  const ids = new Set<string>(['common']);
  for (const c of claims) {
    need(allFinite(c.owed) && c.owed >= 0, 'What is owed to a creditor has to be zero or more.');
    need(!ids.has(c.id), 'Two claims need two different names, and “common” is taken by the shareholders.');
    need(c.collateral === undefined || c.collateral >= 0, 'Collateral cannot be worth less than nothing.');
    need(c.rank === undefined || Number.isFinite(c.rank), 'The rank of a claim has to be a number.');
    ids.add(c.id);
  }
  const places = placesOf(claims), first = (...kinds: ClaimKind[]) => Math.min(...places.filter((_, i) => kinds.includes(claims[i].kind)));
  // What a lender’s assets do not cover stands with the first unsecured creditors in line. With none in the list it comes just before the junior ones, or last.
  const general = first('senior', 'unsecured'), junior = first('subordinated', 'preferred'), behind = general < Infinity ? general : junior < Infinity ? junior - 0.5 : claims.length;
  const slots = new Map<number, Slot>();
  const put = (place: number, claim: Claim, owed: number, short: boolean) => {
    const slot = slots.get(place) ?? { part: [], owed: 0 };
    slot.part.push({ claim, owed, short }); slot.owed += owed; slots.set(place, slot);
  };
  claims.forEach((c, i) => { if (c.owed > uncovered(c) || c.owed === 0) put(places[i], c, c.owed - uncovered(c), false); });
  claims.forEach((c) => { if (uncovered(c) > 0) put(behind, c, uncovered(c), true); });
  return [...slots].sort((x, y) => x[0] - y[0]).map(([, slot]) => slot);
}
/** Walks down the line with the value: what is left when the turn of each place comes, what that place gets, and what is left for the shareholders. */
function walk(claims: readonly Claim[], value: number): { line: (Slot & { left: number; got: number })[]; common: number } {
  need(Number.isFinite(value) && value >= 0, 'The value to share out has to be zero or more.');
  let left = value;
  const line = lineUp(claims).map((s) => { const got = Math.min(left, s.owed), at = left; left -= got; return { ...s, left: at, got }; });
  return { line, common: left };
}
/** What one part of a place gets. Everybody in the place gets the same share of its claim. */
const partOf = (s: { owed: number; got: number }, p: Part): number => (s.owed > 0 ? (s.got * p.owed) / s.owed : 0);

/** The numbers alone, by claim, with what is left for common stock under `common`. Quick enough for a chart. */
export function shareOut(claims: readonly Claim[], value: number): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(claims.map((c) => [c.id, 0])), { line, common } = walk(claims, value);
  for (const s of line) for (const p of s.part) out[p.claim.id] += partOf(s, p);
  return { ...out, common };
}

const cents = (x: number): string => say(x, 'pct');
const rest = (p: Part): string => (p.short || fromAssets(p) ? `the part of ${loanOf(p.claim)} that its assets ${p.short ? 'do not ' : ''}cover` : the(p.claim));
/** "$320m is owed here, $240m of it for the trade creditors and $80m for the part of the land loan that its assets do not cover" */
const owedHere = (s: Slot, short = false): string => s.part.length > 1 ? `${$(s.owed)} is owed here, ${list(s.part.map((p, i) => `${$(p.owed)} ${i ? '' : 'of it '}for ${rest(p)}`))}` : fromAssets(s.part[0]) ? `Its assets ${short ? 'should bring' : 'cover'} ${$(s.owed)} of the ${$(s.part[0].claim.owed)} owed` : `${$(s.owed)} is owed here`;
/** The part of a claim that its assets do cover, when they do not cover all of it. */
const fromAssets = (p: Part): boolean => !p.short && uncovered(p.claim) > 0;
/** Costs of the case or a loan made in bankruptcy that get nothing, and why a plan cannot leave it at that. */
const passedOver = (cs: readonly Claim[]): string => `That leaves nothing for ${list(cs.map(the))}. A plan has to pay ${severalOf(cs) ? 'them' : 'it'} in full unless the people who are owed agree to less. If they do not, there is no plan, and the case ends in a sale or in Chapter 7.`;
/**
 * What the place where the value runs out means for the end of the case. `share` is the part of the whole claim that gets paid when one stands there, and of each claim in the place when there are several.
 * `most` says whether what it gets is a third of the value or more. With less, those ahead of it hold most of the shares unless nearly everything they are owed is paid with cash and new debt.
 * In a sale of the pieces there is no plan, and nobody ends up with shares.
 */
function runsOut(stop: readonly Part[], share: number, { ahead, most, sold, none }: { ahead: boolean; most: boolean; sold: boolean; none: readonly Claim[] }): string {
  const has = (kind: ClaimKind): boolean => stop.some((p) => p.claim.kind === kind), one = stop.length === 1, where = `The value runs out at ${one ? the(stop[0].claim) : `${list(stop.map(rest))}, which stand in the same place`}: ${cents(share)} of ${one ? 'that claim' : 'each'} gets paid.`;
  if (sold) return where;
  if (has('admin')) return `${where} A plan has to pay the costs of the case in full unless the people who are owed agree to less. If they do not, there is no plan, and the case ends in a sale or in Chapter 7.`;
  if (has('dip')) return `${where} A plan has to pay a loan made in bankruptcy in full unless its lenders agree to something else, such as shares.`;
  if (none.length) return `${where} ${passedOver(none)}`;
  return `${where} If the company comes through this, ${ahead ? 'the claims ahead are usually paid with cash and new debt, and ' : ''}whoever holds ${one ? 'this one' : 'these'} ${most ? 'ends up with most of the shares' : 'is usually paid in shares'}.`;
}

/** Pays each claim in turn until nothing is left. `sold` is for Chapter 7, where the business closes and its pieces are sold. */
export function waterfall(all: readonly Claim[], value: number, sold = false): Waterfall {
  const claims = named(all), { line, common } = walk(claims, value), paid = shareOut(claims, value), steps: Working[] = [];
  // By law the assets behind a loan pay that loan before the costs of the case, and before a newer loan. Whoever lists those first counts on the lender’s consent, or for the new loan on the court
  const consent = (p: Part, at: number): string => {
    if (p.short || p.owed <= 0 || (p.claim.kind !== 'secured' && p.claim.kind !== 'secondLien') || partOf(line[at], p) >= p.owed - 1e-9) return '';
    const first = line.slice(0, at).filter((s) => s.got > 1e-9).flatMap((s) => s.part).filter((q) => q.owed > 0 && inCashByLaw(q.claim)).map((q) => q.claim), costs = first.some((c) => c.kind === 'admin');
    return first.length ? ` That counts on the lender letting ${list(first.map((c) => (c.kind === 'admin' ? 'the costs of the case' : the(c))))} go ahead of it${costs ? '' : ', or on the court finding that it is protected'}.` : '';
  };
  const before = new Map<string, number>(), after = new Map<string, number>();
  for (const [at, place] of line.entries()) {
    for (const p of place.part) { if (!before.has(p.claim.id)) before.set(p.claim.id, place.left); after.set(p.claim.id, place.left - place.got); }
    if (place.owed <= 0) continue;
    const s = { ...place, part: place.part.filter((p) => p.owed > 0) }, { left, got } = s, whole = got >= s.owed - 1e-9, none = left <= 1e-9, many = s.part.length > 1, label = list(s.part.map((p) => `${nameOf(p.claim)}${p.short ? ' (not covered by assets)' : fromAssets(p) ? ' (covered by assets)' : ''}`)), owed = owedHere(s, !none && !whole), agreed = many ? '' : consent(s.part[0], at);
    // The line of math ends on what is left, or on the part of the claim that is paid, and the step carries that number.
    steps.push(none ? work(label, 0, 'usdm', `${owed}. Nothing is left at this point in the line.${agreed}`)
      : whole ? work(label, left - got, 'usdm', `${owed}${many ? '. All of it gets paid' : fromAssets(s.part[0]) ? ', and that part gets paid in full' : ', and all of it gets paid'}. That leaves ${left - got < 1e-9 ? 'nothing' : $(left - got)}.`, `${$(left)} - ${$(s.owed)} = ${$(left - got)}`)
      : work(label, got / s.owed, 'pct', `${owed}${many ? `. Only ${$(left)} is left, so each gets the same part of its claim` : `, ${fromAssets(s.part[0]) ? 'but' : 'and'} only ${$(left)} is left. The money runs out here`}: ${cents(got / s.owed)}.${agreed}`, `${$(left)} / ${$(s.owed)} = ${cents(got / s.owed)}`));
  }
  const whole = (c: Claim) => paid[c.id] >= c.owed - 1e-9, some = (c: Claim) => paid[c.id] > 1e-9;
  // The place that gets less than it is owed. Without one, a lender may still be short: its assets took the last of the value, and nothing is left for the rest of its claim.
  const place = line.find((s) => s.left > 1e-9 && s.got < s.owed - 1e-9), last = place ? undefined : line.flatMap((s) => s.part).find((p) => some(p.claim) && !whole(p.claim));
  const passed = sold ? [] : claims.filter((c) => inCashByLaw(c) && c.owed > 1e-9 && !some(c));
  const stop = (place?.part ?? (last ? [last] : [])).filter((p) => p.owed > 0), most = stop.length ? stop.reduce((x, y) => (y.owed > x.owed ? y : x)).claim : null;
  const rows = claims.map((c): Paid => {
    const got = paid[c.id], share = c.owed > 0 ? got / c.owed : 1, covers = c.owed - uncovered(c), agreed = line.map((s, at) => s.part.map((p) => (p.claim.id === c.id ? consent(p, at) : '')).join('')).join('');
    return {
      id: c.id, name: nameOf(c), kind: c.kind, owed: c.owed, paid: got, recovery: share, before: before.get(c.id) ?? 0, after: after.get(c.id) ?? 0,
      why: c.owed === 0 ? 'Nothing is owed here.' : value <= 1e-9 ? 'There is nothing to share out.' : !some(c) ? `Everybody ahead of it takes all there is, so it gets nothing.${agreed}`
        : uncovered(c) > 1e-9 && got >= covers - 1e-9 ? `${covers > 1e-9 ? `Its assets cover ${$(covers)}. The other ${$(uncovered(c))} stands with the unsecured creditors, and in all it gets` : 'Its assets bring nothing, so it stands with the unsecured creditors and gets'} ${$(got)}, or ${cents(share)}.`
        : whole(c) ? `There is enough left when its turn comes, so it is paid the full ${$(c.owed)}.` : `It is owed ${$(c.owed)} and there is only enough for ${$(got)}, or ${cents(share)}.${agreed}`,
    };
  }), everybody = claims.every(whole);
  rows.push({
    id: 'common', name: 'Common stock', kind: 'common', owed: 0, paid: common, recovery: null, before: common, after: 0,
    why: common > 1e-9 ? `Everybody ahead of the shareholders is paid in full, so the ${$(common)} that is left belongs to them.` : value <= 1e-9 ? 'There is nothing to share out.' : everybody ? 'Everybody ahead of the shareholders is paid to the dollar, and nothing is left over for them.' : 'Shareholders are last. The money runs out before their turn comes, so nothing is left for them.',
  });
  return {
    value, rows, fulcrum: most?.id ?? null, common, steps,
    say: most ? runsOut(stop, place && stop.length > 1 ? place.got / place.owed : paid[most.id] / most.owed, { ahead: line.some((s) => s.got > 1e-9 && s !== place && !s.part.some((p) => stop.some((q) => q.claim.id === p.claim.id))), most: sum(stop.map((p) => paid[p.claim.id])) >= value / 3 - 1e-9, sold, none: passed })
      : value <= 1e-9 ? 'There is nothing to share out, so nobody gets anything.' : common > 1e-9 ? `Everybody ahead of the shareholders is paid in full, and ${$(common)} is left for them.`
      : everybody ? 'Everybody ahead of the shareholders is paid to the dollar, and nothing is left over for them.' : `The value is used up exactly where one claim ends, so nobody below that gets anything.${passed.length ? ` ${passedOver(passed)}` : ''}`,
  };
}

// ------------------------------------------------------------------------------------------------ as the value changes

export interface Turn { value: number; id: string; why: Rich }
export interface Curve {
  values: number[];
  /** What each claim gets at each value, common stock last. */
  series: { id: string; name: string; paid: number[]; recovery: (number | null)[] }[];
  /** The value at which each claim starts to get something, and the value at which it is whole. Both are the same for common stock, which is never whole. */
  turns: { id: string; name: string; from: number; whole: number }[];
  /** Two pictures: dollars on top of each other, and cents on the dollar. */
  dollars: ChartSpec;
  cents: ChartSpec;
}
/** Who gets what at every value from nothing to `most`. */
export function recoveryCurve(input: readonly Claim[], most: number, count = 41): Curve {
  need(most > 0 && count >= 2, 'A curve needs a highest value and at least two points.');
  const claims = named(input), values = Array.from({ length: count }, (_, i) => (most * i) / (count - 1)), at = values.map((v) => shareOut(claims, v)), all = [...claims.map((c) => ({ id: c.id, name: nameOf(c), owed: c.owed })), { id: 'common', name: 'Common stock', owed: 0 }];
  const series = all.map(({ id, name, owed }) => ({ id, name, paid: at.map((x) => x[id]), recovery: at.map((x) => (id === 'common' ? null : owed > 0 ? x[id] / owed : 1)) }));
  // A lender whose assets fall short starts where its assets do, and is whole only once the unsecured creditors are.
  const total = sum(claims.map((c) => c.owed)), turns = new Map<string, Curve['turns'][number]>();
  let gone = 0;
  for (const s of lineUp(claims)) { for (const p of s.part) turns.set(p.claim.id, { id: p.claim.id, name: nameOf(p.claim), from: turns.get(p.claim.id)?.from ?? gone, whole: gone + s.owed }); gone += s.owed; }
  return {
    values, series, turns: [...turns.values(), { id: 'common', name: 'Common stock', from: total, whole: total }],
    dollars: { kind: 'stack', title: 'Who gets the value', labels: values.map($), unit: 'usdm', series: series.map((s) => ({ name: s.name, values: s.paid })) },
    cents: { kind: 'line', title: 'Paid of each dollar owed', x: values.map($), xLabel: 'Value of the company', unit: 'pct', series: series.filter((s) => s.id !== 'common').map((s) => ({ name: s.name, values: s.recovery.map((r) => r ?? 0) })) },
  };
}

// ------------------------------------------------------------------------------------------------ the plan

export interface PlanInput {
  /** What there is to share out: the business once it has been fixed, as a going concern, with the cash that is paid out counted in. */
  value: number;
  claims: readonly Claim[];
  /** Debt the company leaves bankruptcy with. It goes to the claims at the top of the line. */
  newDebt: number;
  /** The part of the value that is paid out in cash on the way. */
  cash?: number;
  /** Shares set aside for managers, as a part of the new stock. They come off before anything is shared out, so nobody is short while somebody behind them holds stock. */
  management?: number;
  /** A small gift of stock, as a part of the new stock, to a class that would not be paid in full, by its id (`common` for the old shareholders), to get its vote. It comes out of the shares of those ahead of it, last in line first. */
  gift?: { to: string; share: number };
}
export interface PlanRow { id: string; name: string; owed: number; cash: number; debt: number; stock: number; /** Part of the new company. */ share: number; total: number; recovery: number | null; why: Rich }
export interface Plan { /** The value less the new debt and the cash paid out. */ equity: number; rows: PlanRow[]; /** Who holds the most of it. */ owner: string | null; steps: Working[]; say: Rich }
/**
 * Who holds what when the company comes out: cash first, then new debt, then shares, each handed out from the top of the line down. Cash goes to the
 * costs of the case and the loan made in bankruptcy before anybody else. Apart from them, everybody in the same place gets the same mix.
 */
export function planOf({ value, claims: input, newDebt, cash = 0, management = 0, gift }: PlanInput): Plan {
  const claims = named(input);
  need(allFinite(value, newDebt, cash, management) && value >= 0 && newDebt >= 0 && cash >= 0, 'A plan needs a value, new debt and cash of zero or more.');
  need(newDebt + cash <= value + 1e-9, 'The company cannot hand out more debt and cash than it is worth.');
  need(management >= 0 && management < 1 && (gift?.share ?? 0) >= 0 && management + (gift?.share ?? 0) < 1, 'What goes to managers and as a gift has to leave some of the stock for creditors.');
  need(!gift || gift.to === 'common' || claims.some((c) => c.id === gift.to), 'The gift goes to somebody who is not in the list.');
  const equity = Math.max(0, value - newDebt - cash), pool = value - management * equity, { line, common } = walk(claims, pool), old: Claim = { id: 'common', name: 'Old common stock', kind: 'preferred', owed: 0 };
  // Everybody’s claim on the value is settled first. How it is paid follows from the place in the line.
  const slots = [...line.map((s) => s.part.map((p) => ({ claim: p.claim, got: partOf(s, p) }))), [{ claim: old, got: common }]].map((part) => ({ part: part.map((p) => ({ ...p, cash: 0, debt: 0, stock: p.got })) }));
  /** Hands out `amount` as cash or as debt, from the top down, in proportion to what each in a place still has to get. What is left after both is shares. */
  const hand = (as: 'cash' | 'debt', amount: number, to: (c: Claim) => boolean): number => {
    for (const s of slots) { const mine = s.part.filter((p) => to(p.claim)), open = sum(mine.map((p) => p.stock)), now = Math.min(amount, open); if (open > 0) for (const p of mine) { const x = (now * p.stock) / open; p[as] += x; p.stock = Math.max(0, p.stock - x); } amount -= now; }
    return amount;
  };
  hand('cash', hand('cash', cash, inCashByLaw), () => true); hand('debt', newDebt, () => true);
  // The gift: the last in line ahead of the class that gets it gives first.
  const to = gift ? slots.findIndex((s) => s.part.some((p) => p.claim.id === gift.to)) : -1, given = new Map<string, number>(), size = gift ? gift.share * equity : 0;
  if (gift && size > 1e-9) {
    const owed = claims.find((c) => c.id === gift.to)?.owed ?? null, due = sum(slots.flatMap((s) => s.part).filter((p) => p.claim.id === gift.to).map((p) => p.got));
    need(owed !== null || common <= 1e-9, 'Every creditor is paid in full, so what is left belongs to the old shareholders already, and they need no gift.');
    need(owed === null || due < owed - 1e-9, 'This class is already paid in full, so it needs no gift.');
    need(owed === null || due + size <= owed + 1e-9, 'With a gift of that size the class would get more than it is owed.');
  }
  let asked = size;
  for (let i = to - 1; i >= 0 && asked > 1e-9; i--) {
    const s = slots[i], held = sum(s.part.map((p) => p.stock)), take = Math.min(held, asked);
    if (take > 0) for (const p of s.part) { const x = (take * p.stock) / held; p.stock -= x; given.set(p.claim.id, (given.get(p.claim.id) ?? 0) + x); }
    asked -= take;
  }
  need(asked <= 1e-9, 'Those ahead of it do not hold enough shares to give that many away.');
  const gave = claims.filter((c) => (given.get(c.id) ?? 0) > 1e-9), got = gave.length ? size : 0;
  // Whoever is ahead of the gift and ends up with nothing, because the value ran out before or because all of it was given away
  const empty = got > 0 ? claims.filter((c) => c.owed > 1e-9 && slots.slice(0, to).some((s) => s.part.some((p) => p.claim.id === c.id)) && sum(slots.flatMap((s) => s.part).filter((p) => p.claim.id === c.id).map((p) => p.cash + p.debt + p.stock)) <= 1e-9) : [];
  const taker = claims.find((c) => c.id === gift?.to), whom = taker ? holders(taker) : 'the old shareholders', mute = empty.filter(inCashByLaw), voters = empty.filter((c) => !inCashByLaw(c));
  // Whoever stands in the same place as the gift gives nothing and gets a smaller part of its claim
  const mates = got > 0 && taker ? line.filter((s) => s.part.some((p) => p.claim.id === taker.id)).flatMap((s) => s.part).filter((p) => p.claim.id !== taker.id && p.owed > 1e-9 && uncovered(p.claim) <= 1e-9 && !given.has(p.claim.id)) : [];
  const many = (cs: readonly Claim[]): string => cap(list(cs.map(the))), verb = (cs: readonly Claim[], one: string, more: string): string => (severalOf(cs) ? more : one);
  const objections = [
    voters.length ? ` ${many(voters)} ${verb(voters, 'gets', 'get')} nothing, and the law counts that as voting no. Then nobody behind ${verb(voters, 'it', 'them')} may get anything for an old claim or old shares, so a court can refuse this plan.` : '',
    mute.length ? ` ${many(mute)} ${verb(mute, 'gets nothing. It has', 'get nothing. They have')} no vote, but the law wants ${verb(mute, 'it', 'them')} paid in full in cash unless the people who are owed agree to less. So a court cannot approve this plan without their consent.` : '',
    mates.length ? ((cs: readonly Claim[]) => ` ${many(cs)} ${verb(cs, 'stands', 'stand')} in the same place and ${verb(cs, 'gets', 'get')} ${mates.some((p) => sum(slots.flatMap((s) => s.part).filter((q) => q.claim.id === p.claim.id).map((q) => q.got)) > 1e-9) ? `a smaller part of what ${verb(cs, 'it is', 'they are')} owed` : 'nothing'}, so ${verb(cs, 'it', 'they')} can object that the plan treats ${verb(cs, 'it', 'them')} unfairly.`)(mates.map((p) => p.claim)) : '',
  ].join('');
  const rows = [...claims, old].map((c): PlanRow => {
    const parts = slots.flatMap((s) => s.part).filter((p) => p.claim.id === c.id), isTo = got > 0 && c.id === gift?.to, own = sum(parts.map((p) => p.stock)), inCash = sum(parts.map((p) => p.cash)), debt = sum(parts.map((p) => p.debt)), stock = own + (isTo ? got : 0), total = inCash + debt + stock, away = given.get(c.id) ?? 0;
    const things = [...(inCash > 1e-9 ? [`${$(inCash)} in cash`] : []), ...(debt > 1e-9 ? [`${$(debt)} of new debt`] : []), ...(stock > 1e-9 ? [`shares worth ${$(stock)}, which are ${stock > equity - 1e-9 ? 'all' : pct(stock / equity)} of the new company`] : [])];
    const about = isTo ? ` ${total - got > 1e-9 ? `${cap($(got))} of that` : 'All of it'} ${inCashByLaw(c) ? `comes ${together('from', gave.map(holders))}.` : `is a gift ${together('from', gave.map(holders))}, so that this class votes for the plan.`}${objections}` : away > 1e-9 ? ` That is after giving shares worth ${$(away)} to ${whom}.` : '';
    const law = !inCashByLaw(c) || c.owed <= 1e-9 ? '' : total < c.owed - 1e-9 ? ` ${total > 1e-9 ? 'That is less than it is owed, and a' : 'A'} court can approve the plan only if the people who are owed agree to that.` : inCash < c.owed - 1e-9 ? ' The law asks for cash in full here, unless the people who are owed agree to something else.' : '';
    return { id: c.id, name: nameOf(c), owed: c.owed, cash: inCash, debt, stock, share: equity > 0 ? stock / equity : 0, total, recovery: c.owed > 0 ? total / c.owed : null, why: things.length ? `It gets ${list(things)}.${about}${law}` : away > 1e-9 ? `Its shares, worth ${$(away)}, all go to ${whom} as a gift.` : c.owed <= 0 && c !== old ? 'Nothing is owed here.' : `Nothing is left when its turn comes.${law}` };
  });
  if (management) rows.push({ id: 'management', name: 'Managers', owed: 0, cash: 0, debt: 0, stock: management * equity, share: equity > 0 ? management : 0, total: management * equity, recovery: null, why: equity > 1e-9 ? `Managers get ${pct(management)} of the new stock, so that they gain if the company recovers.` : 'There is no new stock, so managers get nothing.' });
  const most = Math.max(...rows.map((r) => r.share)), top = rows.filter((r) => most > 1e-9 && r.share > most - 1e-9), who = (r: PlanRow) => { const c = claims.find((x) => x.id === r.id); return c ? holders(c) : r.id === 'common' ? 'the old shareholders' : 'the managers'; };
  const gone = newDebt && cash ? 'debt and cash use' : newDebt ? 'the new debt uses' : 'the cash paid out uses';
  return {
    equity, rows, owner: top[0]?.id ?? null,
    steps: [
      work('New equity', equity, 'usdm', newDebt || cash ? `Take ${list([...(newDebt ? ['the new debt'] : []), ...(cash ? ['the cash paid out'] : [])])} off the value.` : 'With no new debt and no cash paid out, the stock is worth all of the value.', newDebt || cash ? `${plus([value, ...(newDebt ? [-newDebt] : []), ...(cash ? [-cash] : [])])} = ${$(equity)}` : undefined),
      ...(management && equity > 0 ? [work('To share out down the line', pool, 'usdm', 'The shares for the managers come off first.', `${$(value)} - ${pct(management)} * ${$(equity)} = ${$(pool)}`)] : []),
      ...rows.filter((r) => r.share > 1e-9).map((r) => work(`${r.name}: share`, r.share, 'pct', r.why, `${$(r.stock)} / ${$(equity)} = ${pct(r.share)}`)),
    ],
    say: value <= 1e-9 ? 'There is nothing to share out.' : !top.length ? `No stock is left to hand out, because ${gone} up all of the value.` : `The company comes out with ${newDebt ? `${$(newDebt)} of debt` : 'no debt'} and stock worth ${$(equity)}. ${top.length > 1 ? `The largest parts of the stock go ${together('to', top.map(who))}, with ${pct(most)} each.` : most > 1 - 1e-9 ? `All of the stock ${top[0].id === 'common' ? 'stays with' : 'goes to'} ${who(top[0])}.` : `The largest part of the stock, ${pct(most)}, ${top[0].id === 'common' ? 'stays with' : 'goes to'} ${who(top[0])}.`}`,
  };
}

// ------------------------------------------------------------------------------------------------ keep it running, or sell the pieces

export interface Piece { name: string; book: number; /** What a quick sale brings, as a share of book value. */ brings: number }
export interface TwoWays {
  /** Chapter 7: what the pieces bring, less what selling them costs. */
  pieces: Waterfall;
  gross: number;
  running: Waterfall;
  rows: { id: string; name: string; pieces: number; running: number; better: 'running' | 'pieces' | 'same' }[];
  steps: Working[];
  say: Rich;
}
/**
 * Chapter 7 next to Chapter 11 for every class. A plan has to give each holder who votes no at least what Chapter 7 would.
 * A lender’s `collateral` counts the same in both, although a quick sale brings less for its assets too.
 */
export function sevenOrEleven(o: { claims: readonly Claim[]; pieces: readonly Piece[]; /** Costs of selling, as a share of what the pieces bring. Left out: 5%. */ costs?: number; running: number; /** What the longer case costs. */ caseCosts?: number }): TwoWays {
  const { costs = 0.05, running, caseCosts = 0 } = o, claims = named(o.claims);
  need(o.pieces.every((p) => allFinite(p.book, p.brings) && p.book >= 0 && p.brings >= 0) && costs >= 0 && costs < 1 && caseCosts >= 0, 'Every asset needs a book value and the part of it that a sale brings.');
  const gross = sum(o.pieces.map((p) => p.book * p.brings)), net = gross * (1 - costs), seven = waterfall(claims, net, true), eleven = waterfall(claims, Math.max(0, running - caseCosts));
  const rows = eleven.rows.map((r, i) => { const other = seven.rows[i].paid; return { id: r.id, name: r.name, pieces: other, running: r.paid, better: Math.abs(r.paid - other) < 1e-9 ? 'same' as const : r.paid > other ? 'running' as const : 'pieces' as const }; });
  const gain = Math.max(0, running - caseCosts) - net, gainers = rows.filter((r) => r.better === 'running'), who = (id: string) => { const c = claims.find((x) => x.id === id); return c ? the(c) : 'the shareholders'; };
  return {
    pieces: seven, gross, running: eleven, rows,
    steps: [
      { ...work('What the pieces bring', gross, 'usdm', 'What each asset brings in a quick sale, next to what the books say.'), show: { type: 'table', head: ['', 'Books', 'Brings', 'Cash'], rows: o.pieces.map((p) => [p.name, $(p.book), pct(p.brings), $(p.book * p.brings)]) } },
      work('After the costs of selling', net, 'usdm', costs ? `A trustee and the people who run the sale take ${pct(costs)}.` : 'Nothing comes off for selling here.', costs ? `${$(gross)} * (1 - ${pct(costs)}) = ${$(net)}` : undefined),
      work('Kept running', Math.max(0, running - caseCosts), 'usdm', caseCosts ? `What the business is worth alive, less what the longer case costs.${running < caseCosts ? ' The case would cost more than that, so nothing is left.' : ''}` : 'What the business is worth alive.', caseCosts && running >= caseCosts ? `${$(running)} - ${$(caseCosts)} = ${$(running - caseCosts)}` : undefined),
    ],
    say: gain > 1e-9 ? `Keeping it running brings ${$(gain)} more. ${gainers.length === 1 && gainers[0].id === 'common' ? 'All of that goes to the shareholders, because every creditor is whole either way.' : `It goes to ${list(gainers.map((r) => who(r.id)))}.`}` : gain < -1e-9 ? `Selling the pieces brings ${$(-gain)} more, so there is no case for keeping it running.` : 'Both ways bring the same.',
  };
}
