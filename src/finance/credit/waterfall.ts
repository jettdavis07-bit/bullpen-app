/**
 * When a company cannot pay everybody: who gets what, on whom the money runs out, and who owns the company afterward.
 * Claims are listed first in line first. Claims with the same `rank` share in proportion to what they are owed. Money is in millions of dollars.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { list, say } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { allFinite, need, plus, work, type Working } from '../tvm';

/** What each kind of claim is, in the usual order. The order you list the claims in is the one that counts. */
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
  /** Claims with the same number share alike. Left out: each one in the list comes after the one before it. */
  rank?: number;
  /** For a secured claim: what its assets are worth to it, after any lender ahead of it on the same assets. Whatever they do not cover waits with the unsecured creditors. Left out: every asset of the company stands behind it. */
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
  /** What it would have to share if it stood alone at this point: money left when its turn comes. */
  before: number;
  after: number;
  why: Rich;
}
export interface Waterfall {
  value: number;
  rows: Paid[];
  /** Where the value runs out: the first claim that is not paid in full although something was left for it. Null when every creditor is whole, or nothing is left for anyone. */
  fulcrum: string | null;
  common: number;
  steps: Working[];
  say: Rich;
}

/** One place in the line. Several claims in it share in proportion. */
interface Slot { part: { claim: Claim; owed: number; short: boolean }[]; owed: number; own?: number }
const nameOf = (c: Claim): string => c.name ?? CLAIM_KINDS[c.kind].name;
function lineUp(claims: readonly Claim[], value: number): Slot[] {
  const ids = new Set<string>();
  for (const c of claims) {
    need(allFinite(c.owed) && c.owed >= 0, 'What is owed to a creditor has to be zero or more.');
    need(!ids.has(c.id), 'Two claims need two different names.');
    need(c.collateral === undefined || c.collateral >= 0, 'Collateral cannot be worth less than nothing.');
    ids.add(c.id);
  }
  // A lender whose assets fall short has two claims: one for what the assets bring, and one that stands with the unsecured creditors.
  const short = (c: Claim) => (c.collateral === undefined ? 0 : Math.max(0, c.owed - Math.min(c.collateral, value))), slots: { rank: number; slot: Slot }[] = [];
  const put = (rank: number, claim: Claim, owed: number, isShort: boolean) => {
    if (owed <= 0 && isShort) return;
    let at = slots.find((s) => s.rank === rank);
    if (!at) slots.push((at = { rank, slot: { part: [], owed: 0 } }));
    at.slot.part.push({ claim, owed, short: isShort });
    at.slot.owed += owed;
  };
  const ranks = claims.map((c, i) => c.rank ?? i), general = claims.findIndex((c) => c.kind === 'senior' || c.kind === 'unsecured'), junior = claims.findIndex((c) => c.kind === 'subordinated' || c.kind === 'preferred');
  // With no unsecured creditors in the list, the shortfall comes just before the junior ones, or last.
  const place = general >= 0 ? ranks[general] : junior >= 0 ? ranks[junior] - 0.5 : Math.max(0, ...ranks) + 0.5;
  claims.forEach((c, i) => { put(ranks[i], c, c.owed - short(c), false); });
  claims.forEach((c) => put(place, c, short(c), true));
  return slots.sort((x, y) => x.rank - y.rank).map((s) => s.slot);
}

/** The numbers alone, by claim, with what is left for common stock under `common`. Quick enough for a chart. */
export function shareOut(claims: readonly Claim[], value: number): Record<string, number> {
  need(Number.isFinite(value) && value >= 0, 'The value to share out has to be zero or more.');
  const out: Record<string, number> = Object.fromEntries(claims.map((c) => [c.id, 0]));
  let left = value;
  for (const s of lineUp(claims, value)) {
    const paid = Math.min(left, s.owed);
    for (const p of s.part) out[p.claim.id] += s.owed > 0 ? (paid * p.owed) / s.owed : 0;
    left -= paid;
  }
  return { ...out, common: left };
}

/** Pays each claim in turn until nothing is left. */
export function waterfall(claims: readonly Claim[], value: number): Waterfall {
  const paid = shareOut(claims, value), slots = lineUp(claims, value), steps: Working[] = [], rows: Paid[] = [], cents = (x: number) => say(x, 'pct');
  const before = new Map<string, number>(), after = new Map<string, number>();
  let left = value, fulcrum: string | null = null;
  for (const s of slots) {
    if (s.owed <= 0) { for (const p of s.part) { before.set(p.claim.id, left); after.set(p.claim.id, left); } continue; }
    const got = Math.min(left, s.owed), whole = got >= s.owed - 1e-9, names = list(s.part.map((p) => (p.short ? `the rest of ${lower(nameOf(p.claim))}` : lower(nameOf(p.claim))))), many = s.part.length > 1;
    const label = s.part.map((p) => (p.short ? `${nameOf(p.claim)}, not covered` : nameOf(p.claim))).join(' and ');
    steps.push(work(label, got, 'usdm', left <= 1e-9 ? 'Nothing is left when their turn comes.' : whole ? `${capital(names)} ${many ? 'together are' : 'are'} owed ${$(s.owed)} and get all of it. That leaves ${left - got < 1e-9 ? 'nothing' : $(left - got)}.` : `Only ${$(left)} is left for the ${$(s.owed)} owed to ${names}. ${many ? 'They stand in the same place, so each gets the same part of its claim' : 'The money runs out here'}: ${cents(got / s.owed)}.`, left <= 1e-9 ? undefined : whole ? `${$(left)} - ${$(s.owed)} = ${$(left - got)}` : `${$(left)} / ${$(s.owed)} = ${cents(got / s.owed)}`));
    // The line of math ends on what is left or on the part paid, so the step carries that number.
    if (left > 1e-9) { const last = steps[steps.length - 1]; steps[steps.length - 1] = { ...last, value: whole ? left - got : got / s.owed, unit: whole ? 'usdm' : 'pct' }; }
    for (const p of s.part) { if (!before.has(p.claim.id)) before.set(p.claim.id, left); after.set(p.claim.id, left - got); }
    if (!whole && left > 1e-9) fulcrum = s.part.reduce((x, y) => (y.owed > x.owed ? y : x)).claim.id;
    left -= got;
  }
  for (const c of claims) {
    const got = paid[c.id], full = got >= c.owed - 1e-9, share = c.owed > 0 ? got / c.owed : 1, uncovered = c.collateral === undefined ? 0 : Math.max(0, c.owed - Math.min(c.collateral, value));
    rows.push({
      id: c.id, name: nameOf(c), kind: c.kind, owed: c.owed, paid: got, recovery: share, before: before.get(c.id) ?? 0, after: after.get(c.id) ?? 0,
      why: c.owed === 0 ? 'Nothing is owed here.' : got <= 1e-9 ? 'Everybody ahead of it takes all there is, so it gets nothing.' : uncovered > 1e-9 ? `${c.owed - uncovered > 1e-9 ? `Its assets cover ${$(c.owed - uncovered)}. The other ${$(uncovered)} stands with the unsecured creditors, and in all it gets` : 'Its assets bring nothing, so it stands with the unsecured creditors and gets'} ${$(got)}, or ${cents(share)}.`
        : full ? `There is enough left when its turn comes, so it is paid the full ${$(c.owed)}.` : `It is owed ${$(c.owed)} and there is only enough for ${$(got)}, or ${cents(share)}.`,
    });
  }
  const common = paid.common;
  rows.push({ id: 'common', name: 'Common stock', kind: 'common', owed: 0, paid: common, recovery: null, before: common, after: 0, why: common > 1e-9 ? `Every creditor is paid in full, so the ${$(common)} that is left belongs to the shareholders.` : 'Shareholders are last. Creditors are not paid in full, so nothing is left for them.' });
  const where = rows.find((r) => r.id === fulcrum);
  return {
    value, rows, fulcrum, common, steps,
    say: where ? `The value runs out at ${lower(where.name)}, who get ${say(where.recovery!, 'pct')} of what they are owed. If the company comes through this, they are the ones who end up owning most of it.` : common > 1e-9 ? `Every creditor is paid in full and ${$(common)} is left for the shareholders.` : 'The value is used up exactly where one claim ends, so nobody below that gets anything.',
  };
}
const lower = (s: string): string => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const capital = (s: string): string => s[0].toUpperCase() + s.slice(1);

// ------------------------------------------------------------------------------------------------ as the value changes

export interface Turn { value: number; id: string; why: Rich }
export interface Curve {
  values: number[];
  /** What each claim gets at each value, common stock last. */
  series: { id: string; name: string; paid: number[]; recovery: (number | null)[] }[];
  /** The value at which each claim starts to get something, and the value at which it is whole. */
  turns: { id: string; name: string; from: number; whole: number }[];
  /** Two pictures: dollars on top of each other, and cents on the dollar. */
  dollars: ChartSpec;
  cents: ChartSpec;
}
/** Who gets what at every value from nothing to `most`. */
export function recoveryCurve(claims: readonly Claim[], most: number, count = 41): Curve {
  need(most > 0 && count >= 2, 'A curve needs a highest value and at least two points.');
  const values = Array.from({ length: count }, (_, i) => (most * i) / (count - 1)), at = values.map((v) => shareOut(claims, v)), all = [...claims.map((c) => ({ id: c.id, name: nameOf(c), owed: c.owed })), { id: 'common', name: 'Common stock', owed: 0 }];
  const series = all.map(({ id, name, owed }) => ({ id, name, paid: at.map((x) => x[id]), recovery: at.map((x) => (id === 'common' ? null : owed > 0 ? x[id] / owed : 1)) }));
  const total = sum(claims.map((c) => c.owed)), plain = claims.map((c) => ({ ...c, collateral: undefined }));
  let gone = 0;
  const turns = lineUp(plain, total).flatMap((s) => { const from = gone; gone += s.owed; return s.part.map((p) => ({ id: p.claim.id, name: nameOf(p.claim), from, whole: from + s.owed })); });
  turns.push({ id: 'common', name: 'Common stock', from: total, whole: Infinity });
  return {
    values, series, turns: turns.map((t) => (t.whole === Infinity ? { ...t, whole: total } : t)),
    dollars: { kind: 'stack', title: 'Who gets the value', labels: values.map($), unit: 'usdm', series: series.map((s) => ({ name: s.name, values: s.paid })) },
    cents: { kind: 'line', title: 'Paid of each dollar owed', x: values.map($), xLabel: 'Value of the company', unit: 'pct', series: series.filter((s) => s.id !== 'common').map((s) => ({ name: s.name, values: s.recovery.map((r) => r ?? 0) })) },
  };
}

// ------------------------------------------------------------------------------------------------ the plan

export interface PlanInput {
  /** What the business is worth once it has been fixed, as a going concern. */
  value: number;
  claims: readonly Claim[];
  /** Debt the company leaves bankruptcy with. It goes to the claims at the top of the line. */
  newDebt: number;
  /** Cash that can be paid out on the way. */
  cash?: number;
  /** Shares set aside for managers, as a part of the new stock. */
  management?: number;
  /** A small gift of stock to a class that is owed nothing under the strict order, by its id, to get its vote. */
  gift?: { to: string; share: number };
}
export interface PlanRow { id: string; name: string; owed: number; cash: number; debt: number; stock: number; /** Part of the new company. */ share: number; total: number; recovery: number | null; why: Rich }
export interface Plan { /** The value less the new debt and the cash paid out. */ equity: number; rows: PlanRow[]; owner: string | null; steps: Working[]; say: Rich }
/** Who holds what when the company comes out: cash first, then new debt, then shares, each handed out from the top of the line down. */
export function planOf({ value, claims, newDebt, cash = 0, management = 0, gift }: PlanInput): Plan {
  need(allFinite(value, newDebt, cash, management) && value >= 0 && newDebt >= 0 && cash >= 0, 'A plan needs a value, new debt and cash of zero or more.');
  need(newDebt + cash <= value + 1e-9, 'The company cannot hand out more debt and cash than it is worth.');
  need(management >= 0 && management < 1 && (gift?.share ?? 0) >= 0 && management + (gift?.share ?? 0) < 1, 'What goes to managers and as a gift has to leave some of the stock for creditors.');
  const equity = value - newDebt - cash, due = shareOut(claims, value), rows: PlanRow[] = [];
  let cashLeft = cash, debtLeft = newDebt;
  // Everybody’s claim on the value is settled first. How it is paid follows from the place in the line.
  for (const c of [...claims.map((x) => ({ id: x.id, name: nameOf(x), owed: x.owed })), { id: 'common', name: 'Old common stock', owed: 0 }]) {
    const total = due[c.id], inCash = Math.min(cashLeft, total), inDebt = Math.min(debtLeft, total - inCash), stock = total - inCash - inDebt;
    cashLeft -= inCash; debtLeft -= inDebt;
    rows.push({ id: c.id, name: c.name, owed: c.owed, cash: inCash, debt: inDebt, stock, share: equity > 0 ? stock / equity : 0, total, recovery: null, why: '' });
  }
  const setAside = management + (gift?.share ?? 0);
  for (const r of rows) {
    r.share *= 1 - setAside; if (gift && r.id === gift.to) r.share += gift.share;
    r.stock = r.share * equity; r.total = r.cash + r.debt + r.stock; r.recovery = r.owed > 0 ? r.total / r.owed : null;
    const parts = [...(r.cash > 1e-9 ? [`${$(r.cash)} in cash`] : []), ...(r.debt > 1e-9 ? [`${$(r.debt)} of new debt`] : []), ...(r.stock > 1e-9 ? [`shares worth ${$(r.stock)}, which are ${pct(r.share)} of the new company`] : [])];
    r.why = parts.length ? `It gets ${list(parts)}.${gift?.to === r.id && gift.share > 0 ? ' Part of that is a gift from those ahead of it, so that it votes for the plan.' : ''}` : 'Nothing is left when its turn comes.';
  }
  if (management) rows.push({ id: 'management', name: 'Managers', owed: 0, cash: 0, debt: 0, stock: management * equity, share: management, total: management * equity, recovery: null, why: `Managers get ${pct(management)} of the new stock, so that they gain if the company recovers.` });
  const top = rows.reduce((x, y) => (y.share > x.share ? y : x)), owner = top.share > 1e-9 ? top.id : null;
  return {
    equity, rows, owner,
    steps: [
      work('New equity', equity, 'usdm', cash ? 'Take the new debt and the cash paid out off the value.' : 'Take the new debt off the value.', `${plus([value, -newDebt, ...(cash ? [-cash] : [])])} = ${$(equity)}`),
      ...rows.filter((r) => r.share > 1e-9).map((r) => work(`${r.name}: share`, r.share, 'pct', r.why, `${$(r.stock)} / ${$(equity)} = ${pct(r.share)}`)),
    ],
    say: owner === null ? 'No stock is left to hand out, because debt and cash use up all of the value.' : `The company comes out with ${newDebt ? `${$(newDebt)} of debt` : 'no debt'} and stock worth ${$(equity)}. ${top.name} ${owner === 'common' ? 'still hold' : 'now hold'} ${pct(top.share)} of it.`,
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
/** Chapter 7 next to Chapter 11 for every class. A plan has to give each holder who votes no at least what Chapter 7 would. */
export function sevenOrEleven(o: { claims: readonly Claim[]; pieces: readonly Piece[]; /** Costs of selling, as a share of what the pieces bring. */ costs?: number; running: number; /** What the longer case costs. */ caseCosts?: number }): TwoWays {
  const { claims, costs = 0.05, running, caseCosts = 0 } = o;
  need(o.pieces.every((p) => allFinite(p.book, p.brings) && p.book >= 0 && p.brings >= 0) && costs >= 0 && costs < 1 && caseCosts >= 0, 'Every asset needs a book value and the part of it that a sale brings.');
  const gross = sum(o.pieces.map((p) => p.book * p.brings)), net = gross * (1 - costs), seven = waterfall(claims, net), eleven = waterfall(claims, Math.max(0, running - caseCosts));
  const rows = eleven.rows.map((r, i) => { const other = seven.rows[i].paid; return { id: r.id, name: r.name, pieces: other, running: r.paid, better: Math.abs(r.paid - other) < 1e-9 ? 'same' as const : r.paid > other ? 'running' as const : 'pieces' as const }; });
  const gain = Math.max(0, running - caseCosts) - net;
  return {
    pieces: seven, gross, running: eleven, rows,
    steps: [
      { ...work('What the pieces bring', gross, 'usdm', 'Each asset brings a part of what the books say.'), show: { type: 'table', head: ['', 'Books', 'Brings', 'Cash'], rows: o.pieces.map((p) => [p.name, $(p.book), pct(p.brings), $(p.book * p.brings)]) } },
      work('After the costs of selling', net, 'usdm', `A trustee and the sellers take ${pct(costs)}.`, `${$(gross)} * (1 - ${pct(costs)}) = ${$(net)}`),
      work('Kept running', Math.max(0, running - caseCosts), 'usdm', caseCosts ? 'The business is worth more alive, and the longer case costs more.' : 'What the business is worth alive.', caseCosts && running >= caseCosts ? `${$(running)} - ${$(caseCosts)} = ${$(running - caseCosts)}` : undefined),
    ],
    say: gain > 1e-9 ? `Keeping it running is worth ${$(gain)} more to the creditors as a group. ${rows.some((r) => r.better === 'running') ? `${list(rows.filter((r) => r.better === 'running').map((r) => r.name))} gain from it.` : ''}`.trim() : gain < -1e-9 ? `Selling the pieces brings ${$(-gain)} more, so there is no case for keeping it running.` : 'Both ways bring the same.',
  };
}
