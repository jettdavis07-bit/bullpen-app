/**
 * The walk between equity value and enterprise value, with a reason for every item, and what an event does to each of the two.
 * Amounts are in millions and zero or more. The bridge knows which way each one goes.
 */
import type { ChartSpec, Level, Rich } from '~/core/exercise';
import { cap, list } from '~/core/fmt';
import { roundTo, sum } from '~/core/num';
import type { Rng } from '~/core/rng';
import type { SkillId } from '~/core/skills';
import { countShares, diluted, priceFor, solvePrice, splitAt, type Diluted, type Solved, type Stack } from './dilution';
import { count, money, price as dollars, rate, TAXED, type Input, type Values } from './events/kit';
import { $, A, a, pct } from './events/words';
import { need, num, ps, times, work, type Working } from './tvm';
import type { Capital } from './types';

// ------------------------------------------------------------------------------------------------ the items

export type ClaimId = 'debt' | 'financeLeases' | 'convertibles' | 'preferred' | 'nci' | 'pension' | 'owed' | 'cash' | 'investments';
/** What stands between the two values, in millions. Leave out what a company does not have. */
export type Claims = Partial<Record<ClaimId, number>>;

export interface ClaimInfo {
  name: string;
  /** As it reads inside a sentence. */
  word: string;
  /** 1 when it is added on the way up from equity value to enterprise value, -1 when it comes off. */
  sign: 1 | -1;
  /** Why, on the way up to enterprise value and on the way back down. */
  up(amount: string): Rich;
  down(amount: string): Rich;
  /** Where bankers do not all agree. */
  debate?: Rich;
}
export const CLAIMS: Record<ClaimId, ClaimInfo> = {
  debt: {
    name: 'Debt', word: 'debt', sign: 1,
    up: (x) => `Lenders have a claim on the business too. A buyer takes on the ${x} it owes or pays it off.`,
    down: (x) => `Lenders are paid before shareholders, so the ${x} they are owed comes off.`,
  },
  financeLeases: {
    name: 'Finance leases', word: 'finance leases', sign: 1,
    up: (x) => `A finance lease is a way of borrowing to buy something, so the ${x} still owed counts as debt.`,
    down: (x) => `The ${x} still owed on finance leases is debt under another name, so it comes off.`,
  },
  convertibles: {
    name: 'Convertible debt', word: 'convertible debt', sign: 1,
    up: (x) => `The share price is no higher than the conversion price, so holders want their ${x} back. It counts as debt.`,
    down: (x) => `The share price is no higher than the conversion price, so the ${x} has to be paid back before shareholders get anything.`,
    debate: 'Above the conversion price it counts as shares and leaves the bridge. Counting it both ways is a mistake.',
  },
  preferred: {
    name: 'Preferred stock', word: 'preferred stock', sign: 1,
    up: (x) => `Preferred holders get their ${x} before common shareholders get anything, so a buyer has to deal with them too.`,
    down: (x) => `Preferred holders get their ${x} before common shareholders get anything.`,
  },
  nci: {
    name: 'Noncontrolling interest', word: 'noncontrolling interest', sign: 1,
    up: (x) => `Outside owners hold ${x} of a subsidiary whose whole EBITDA is in the numbers, so their part has to be in the value as well.`,
    down: (x) => `Outside owners of a subsidiary hold ${x} of the value, and shareholders cannot claim it.`,
    debate: 'The balance sheet shows it at an old value. With a big one, value the subsidiary and take the outside owners’ share of that.',
  },
  pension: {
    name: 'Unfunded pension', word: 'the unfunded pension', sign: 1,
    up: (x) => `The company has promised its retirees ${x} more than it has set aside, and that is money it owes.`,
    down: (x) => `The ${x} promised to retirees and never set aside has to be paid first.`,
    debate: 'Many bankers count it after tax, because paying into the plan lowers the tax bill.',
  },
  owed: {
    name: 'Settlements and earnouts owed', word: 'settlements and earnouts owed', sign: 1,
    up: (x) => `The company owes ${x} for something outside its daily business, such as a lawsuit or the last part of the price of a past deal. It works like debt.`,
    down: (x) => `The ${x} owed for a lawsuit or a past deal has to be paid before shareholders get anything.`,
    debate: 'People argue over what belongs here. In a sale the two sides agree a list of debt-like items.',
  },
  cash: {
    name: 'Cash', word: 'cash', sign: -1,
    up: (x) => `A buyer gets the ${x} of cash along with the company, so it lowers what the business itself costs.`,
    down: (x) => `The ${x} of cash belongs to the shareholders on top of the business, so it goes back on.`,
    debate: 'Some bankers leave in the cash the business needs every day and take off only the rest.',
  },
  investments: {
    name: 'Stakes in other companies', word: 'stakes in other companies', sign: -1,
    up: (x) => `The company owns ${x} of other businesses whose EBITDA is not in its numbers, so their value comes out too.`,
    down: (x) => `The ${x} of stakes in other companies belongs to the shareholders on top of the business, so it goes back on.`,
  },
};
const ORDER = Object.keys(CLAIMS) as ClaimId[];

/** Things people try to put in the bridge that do not belong there, each with the reason. */
export const LEFT_OUT: readonly { name: string; why: Rich }[] = [
  { name: 'Operating leases', why: 'Under US rules the rent is already inside EBITDA, so adding the lease as well would count it twice. Under IFRS the rent is below EBITDA, so there the lease goes in.' },
  { name: 'Accounts payable', why: 'Money owed to suppliers is part of running the business every day, so it stays inside working capital.' },
  { name: 'Accrued wages', why: 'Pay that is due next week is an everyday operating cost, so it stays inside working capital.' },
  { name: 'Deferred revenue', why: 'Most of it is an everyday promise to deliver, so it stays inside working capital. A buyer may argue that the cost of delivering it is a debt.' },
  { name: 'Inventory', why: 'The business needs it to earn its EBITDA, so its value is already in there.' },
  { name: 'Accounts receivable', why: 'Customers’ unpaid bills are part of running the business, so they stay inside working capital.' },
  { name: 'PP&E', why: 'Buildings and equipment earn the EBITDA, so their value is already in there.' },
  { name: 'Goodwill', why: 'It is left over from the price of a past deal. Nobody has a claim on it and nobody can spend it.' },
  { name: 'An undrawn credit line', why: 'Nothing has been borrowed yet, so nothing is owed.' },
  { name: 'Stock options in the money', why: 'They are already in the diluted share count, so they are in equity value from the start.' },
  { name: 'Retained earnings', why: 'That is an accounting record of past profit. The market price of the shares already covers what owners have.' },
];

// ------------------------------------------------------------------------------------------------ up and back

/** Everything between the two values as one number: enterprise value less equity value. */
export function netClaims(claims: Claims): number {
  return sum(ORDER.map((id) => {
    const x = claims[id] ?? 0;
    need(Number.isFinite(x) && x >= 0, `${CLAIMS[id].name} has to be an amount of zero or more. The bridge knows which way it goes.`);
    return CLAIMS[id].sign * x;
  }));
}

export interface BridgeStep {
  id: 'equity' | 'ev' | ClaimId;
  label: string;
  amount: number;
  /** What this step does to the running total. */
  change: number;
  total: number;
  why: Rich;
}
export interface Bridge { equity: number; ev: number; steps: BridgeStep[] }

/** Sums of odd numbers miss zero by a hair, and less than half a thousand dollars prints as nothing. */
export const nothing = (x: number): boolean => Math.abs(x) < 0.0005;
const owes = (claims: Claims): boolean => ORDER.some((id) => claims[id] && CLAIMS[id].sign > 0);
/** What shareholders own on top of the business: "its cash", "the stakes in other companies". */
const onTop = (claims: Claims, the: 'the' | 'its'): string[] => [...(claims.cash ? [`${the} cash`] : []), ...(claims.investments ? [`${the} stakes in other companies`] : [])];
/** The same as an amount. */
export const ownWorth = (claims: Claims): number => (claims.cash ?? 0) + (claims.investments ?? 0);
/** What the claims are paid from, with its verb: "the business is", "the business and its cash are". */
export function wholeOf(claims: Claims): string {
  const own = onTop(claims, 'its');
  return own.length ? `${list(['the business', ...own])} are` : 'the business is';
}
/** The end of the way up. */
function business(ev: number, claims: Claims): Rich {
  if (nothing(ev)) return 'The market puts no value on the business itself.';
  if (ev > 0) return `The business itself is worth ${$(ev)}, whoever paid for it.`;
  const own = onTop(claims, 'its');
  return own.length ? `${cap(list(own))} ${claims.investments ? 'are' : 'is'} worth ${$(-ev)} more than the shares and every other claim together, so the market puts a value below zero on the business itself.` : 'The market puts a value below zero on the business itself.';
}
/** The end of the way down. */
function leftFor(ev: number, claims: Claims, left: number): Rich {
  if (left > 0 && !nothing(left)) return `What is left for the common shares is ${$(left)}.`;
  const own = onTop(claims, 'its'), all = wholeOf(claims), pot = ev + ownWorth(claims);
  if (nothing(ev) && !own.length && !owes(claims)) return 'The business itself is worth nothing, so the common shares have nothing.';
  // With enough cash beside it, a business that is worth less than nothing is not the reason. What is owed is.
  if (ev < 0 && !nothing(ev) && (pot < 0 || nothing(pot))) return `The business itself is worth less than nothing, so the common shares have nothing${own.length ? `, even with ${list(own)}` : ''}.`;
  return nothing(left) ? `The claims take all that ${all} worth, so nothing is left for the common shares.` : `The claims come to ${$(-left)} more than ${all} worth, so the common shares have nothing.`;
}

function walk(from: 'equity' | 'ev', start: number, claims: Claims): BridgeStep[] {
  need(Number.isFinite(start), 'The value to start from has to be a number.');
  netClaims(claims); // checks the amounts
  const up = from === 'equity', first = { id: from, label: up ? 'Equity value' : 'Enterprise value', amount: start, change: start, total: start, why: up ? `Start with the ${$(start)} the common shares are worth.` : `Start with the ${$(start)} the whole business is worth.` };
  let total = start;
  // On the way down, what belongs to shareholders goes on last, the way people say it: less debt, plus cash.
  const steps = ORDER.filter((id) => claims[id]).map((id): BridgeStep => {
    const c = CLAIMS[id], amount = claims[id]!, change = (up ? c.sign : -c.sign) * amount;
    total += change;
    return { id, label: c.name, amount, change, total, why: up ? c.up($(amount)) : c.down($(amount)) };
  });
  const end: BridgeStep = { id: up ? 'ev' : 'equity', label: up ? 'Enterprise value' : 'Equity value', amount: total, change: 0, total, why: up ? business(total, claims) : leftFor(start, claims, total) };
  return [first, ...steps, end];
}

/** From equity value up to enterprise value. */
export function bridge({ equity, ...claims }: Claims & { equity: number }): Bridge {
  const steps = walk('equity', equity, claims);
  return { equity, ev: steps[steps.length - 1].total, steps };
}
/** From enterprise value back down to equity value. */
export function bridgeBack(ev: number, claims: Claims): Bridge {
  const steps = walk('ev', ev, claims);
  return { ev, equity: steps[steps.length - 1].total, steps };
}
/** Either walk as a waterfall chart. */
export const bridgeChart = (b: Bridge, title?: string): ChartSpec => ({
  kind: 'waterfall', title, unit: 'usdm',
  steps: b.steps.map((s) => (s.id === 'equity' || s.id === 'ev' ? { label: s.label, value: s.total, total: true } : { label: s.label, value: s.change })),
});

// ------------------------------------------------------------------------------------------------ with a share price

/** What a company owes and owns besides its business, from its capital structure. Its convertibles are debt only while the price is too low to convert. */
export function claimsOf(c: Capital, price: number | null = c.sharePrice): Claims {
  return { debt: sum(c.debt.map((d) => d.amount)), convertibles: countShares(c, price ?? 0).convertibleDebt, preferred: c.preferred, nci: c.nci, cash: c.cash, investments: c.investments };
}
/** A listed company at its share price, or at any other: diluted shares, equity value and enterprise value. */
export function marketValue(c: Capital, price: number | null = c.sharePrice): { diluted: Diluted; bridge: Bridge } {
  need(price !== null, 'A private company has no share price. Give one to value it at.');
  const d = diluted(c, price);
  return { diluted: d, bridge: bridge({ equity: d.equityValue, ...claimsOf(c, price) }) };
}

/** From enterprise value to a share price, counting shares at that same price. `claims` leaves out the convertibles in the stack. */
export function toPrice(ev: number, claims: Claims, stack: Stack): { bridge: Bridge; solved: Solved; price: number } {
  const solved = solvePrice(stack, ev - netClaims(claims)), still = solved.diluted.convertibleDebt;
  return { bridge: bridgeBack(ev, still ? { ...claims, convertibles: (claims.convertibles ?? 0) + still } : claims), solved, price: solved.price };
}
/** The same price with no words, for tables and sliders. */
export const priceAt = (ev: number, claims: Claims, stack: Stack): number => priceFor(stack, ev - netClaims(claims));
/** Equity value and price from enterprise value, with no words. No price without a share count. */
export function land(ev: number, claims: Claims = {}, stack?: Stack): { equity: number; price: number | null } {
  if (!stack) return { equity: ev - netClaims(claims), price: null };
  const price = priceAt(ev, claims, stack);
  return { equity: ev - netClaims(claims) - countShares(stack, price).convertibleDebt, price };
}
/** The way down in one line of math: "- $500m + $100m". Give the shares and the price too, so that a convertible bond which stays a bond at that price comes off as well. */
export function claimWords(claims: Claims, stack?: Stack, price?: number | null): string {
  const still = stack ? countShares(stack, price ?? 0).convertibleDebt : 0, all = still ? { ...claims, convertibles: (claims.convertibles ?? 0) + still } : claims;
  return ORDER.filter((id) => all[id]).map((id) => `${CLAIMS[id].sign > 0 ? '-' : '+'} ${$(all[id]!)}`).join(' ');
}
const someoneFirst = (claims: Claims, stack?: Stack, price?: number | null): boolean => owes(claims) || (!!stack && countShares(stack, price ?? 0).convertibleDebt > 0);
/** The same way down in words, naming only what is there. */
export function claimSay(claims: Claims, stack?: Stack, price?: number | null): string {
  const own = onTop(claims, 'the');
  if (someoneFirst(claims, stack, price)) return `Take off what is owed to everyone who is paid before shareholders${own.length ? `, and add ${list(own)}` : ''}.`;
  return own.length ? `Nobody is paid before the shareholders, so just add ${list(own)}.` : 'Nobody is paid before the shareholders, so all of it is theirs.';
}
/** What an equity value below zero means: holders of shares can walk away, so nobody ends up with less than nothing. Said after `claimSay`. */
export function belowZero(equity: number, claims: Claims = {}, stack?: Stack, price?: number | null): string {
  if (equity >= 0 || nothing(equity)) return '';
  const owed = sum(ORDER.map((id) => (CLAIMS[id].sign > 0 ? claims[id] ?? 0 : 0))) + (stack ? countShares(stack, price ?? 0).convertibleDebt : 0);
  return ` That is below zero, so the shares are worth nothing${owed ? `, and those ahead of them are ${$(Math.min(owed, -equity))} short` : ''}.`;
}
/** The way down and what it means when it ends below zero, in one go. Where nobody stands in between, nobody owns a value below zero either. */
export function downSay(equity: number, claims: Claims = {}, stack?: Stack, price?: number | null): string {
  const below = belowZero(equity, claims, stack, price);
  if (below && !someoneFirst(claims, stack, price) && !onTop(claims, 'the').length) return 'Nobody is paid before the shareholders, but the business itself is worth less than nothing, so the shares are worth nothing.';
  return claimSay(claims, stack, price) + below;
}
/** The last step of any valuation, from equity value to one share. `more` is said after it. */
export function shareStep(equity: number, price: number, stack: Stack, more: Rich = '', label = 'Price per share'): Working {
  if (price === 0) return work(label, 0, 'ps', 'Nothing is left for the shares.');
  const { shares: count, part } = splitAt(stack, price, equity), shares = `${num(count, 2)}m`, all = part && num(part.of, 2) === num(part.counted, 2);
  const jump = part ? `That is exactly the conversion price of a convertible, where its holders do as well with shares as with their money back. So ${all ? `all ${num(part.of, 2)}m of its shares count.` : `${num(part.counted, 2)}m of its ${num(part.of, 2)}m shares count, and the rest of it stays debt.`} ` : '';
  return work(label, price, 'ps', `Divide by the ${shares} diluted shares that count at this price. ${jump}${more}`.trim(), `${$(equity)} / ${shares} = ${ps(price)}`);
}

// ------------------------------------------------------------------------------------------------ what an event does to each value

export interface MoveSlip { line: 'ev' | 'equity'; value: number; note: Rich }
/** What changes on the day, in millions. Plus is up. */
export interface Move {
  ev: number;
  equity: number;
  /** What changes in between. Enterprise value moves by equity value plus these, each with its sign from the bridge. */
  items: Claims;
  /** Worth of the new shares given out, less the worth of shares bought back. */
  issued: number;
  why: { ev: Rich; equity: Rich } & Partial<Record<ClaimId, Rich>>;
  /** Items people expect to move here and that stay put, each with the reason. Good decoys. */
  still: Partial<Record<ClaimId, Rich>>;
  /** What one share does, which is often the next question. */
  price: { way: 'up' | 'down' | 'same'; why: Rich };
  /** How many shares each old one turns into. 1 unless the stock is split. */
  split: number;
  /** "Equity value falls by $100m and enterprise value does not change." */
  summary: Rich;
  /** What to tell an interviewer, 40 to 90 words. This is the theory: fair prices, no fees and no surprises unless the question has them. */
  say: Rich;
  /** What an interviewer may add, or like to hear: how real markets differ. */
  practice: Rich;
}
export interface MoveKind {
  /** "borrow-hold". Never change one once it is out. */
  id: string;
  group: string;
  /** "Borrows and keeps the cash" */
  name: string;
  level: Level;
  skill: SkillId;
  inputs: Input[];
  /** Only who pays for the business changes. The business does not, so enterprise value cannot. */
  financing: boolean;
  /** The interviewer’s question for these inputs. */
  ask(v: Values): Rich;
  result(v: Values): Move;
  /** The mistakes people make, what they come to, and what to tell them. None of them is right. */
  slips(v: Values): MoveSlip[];
}

/** An event as it is written below. Equity value is never given: it is what the bridge leaves once the business and the items are known. */
interface Told {
  /** What the business itself is worth more or less. Left out: nothing. */
  business?: number;
  items?: Claims;
  issued?: number;
  split?: number;
  ev: Rich;
  equity: Rich;
  still?: Move['still'];
  price: Rich;
  say: Rich;
  practice: Rich;
  slips?: MoveSlip[];
}
interface MoveSpec extends Pick<MoveKind, 'id' | 'name' | 'level' | 'inputs'> { skill?: SkillId; financing?: true; ask(v: Values): Rich; tell(v: Values): Told }

/** Why an item matters, for the way up to enterprise value and the way down to equity value. `more` is "more" or "less". */
const MOVED: Record<ClaimId, [up: (x: string, more: string) => Rich, down: (x: string, more: string) => Rich]> = {
  debt: [(x, more) => `Lenders are owed ${x} ${more}, so there is ${more} debt to add on the way up to enterprise value.`, (x, more) => `Lenders are owed ${x} ${more}, and they are paid before shareholders.`],
  financeLeases: [(x, more) => `The company owes ${x} ${more} on finance leases, so there is ${more} to add, as with any debt.`, (x, more) => `The company owes ${x} ${more} on them, and that is paid before shareholders get anything.`],
  convertibles: [(x, more) => `There is ${x} ${more} convertible debt to add on the way up to enterprise value.`, (x, more) => `There is ${x} ${more} of it to pay back before shareholders get anything.`],
  preferred: [(x, more) => `There is ${x} ${more} preferred stock to add on the way up to enterprise value.`, (x, more) => `There is ${x} ${more} of it, and its holders come before the common shareholders.`],
  nci: [(x, more) => `Other owners hold ${x} ${more} of a subsidiary that is counted in full, so there is ${more} of their part to add.`, (x, more) => `Other owners hold ${x} ${more} of a subsidiary, and shareholders cannot claim that part.`],
  pension: [(x, more) => `The company owes its pension plan ${x} ${more}, so there is ${more} to add, as with any debt.`, (x, more) => `The company owes its pension plan ${x} ${more}, and that comes before shareholders.`],
  owed: [(x, more) => `The company owes ${x} ${more} outside its daily business, so there is ${more} to add, as with any debt.`, (x, more) => `The company owes ${x} ${more} outside its daily business, and that comes before shareholders.`],
  cash: [(x, more) => `There is ${x} ${more} cash, so there is ${more} to take off on the way up to enterprise value.`, (x, more) => `There is ${x} ${more} cash for shareholders.`],
  investments: [(x, more) => `What the company owns of other businesses is worth ${x} ${more}, so there is ${more} to take off on the way up to enterprise value.`, (x, more) => `What the company owns of other businesses is worth ${x} ${more}, and it belongs to shareholders.`],
};
const tidy = (x: number): number => roundTo(x, 8) + 0;
const moreOrLess = (x: number): string => (x > 0 ? 'more' : 'less');
const changed = (items: Claims): [ClaimId, number][] => ORDER.filter((id) => items[id]).map((id) => [id, items[id]!]);

function summaryOf(ev: number, equity: number): Rich {
  const goes = (x: number) => (x > 0 ? `rises by ${$(x)}` : x < 0 ? `falls by ${$(-x)}` : 'does not change');
  if (ev === equity) return ev ? `Both ${ev > 0 ? 'rise' : 'fall'} by ${$(Math.abs(ev))}.` : 'Neither value changes.';
  return equity ? `Equity value ${goes(equity)} and enterprise value ${goes(ev)}.` : `Enterprise value ${goes(ev)} and equity value ${goes(equity)}.`;
}
function moveOf(t: Told): Move {
  const items = Object.fromEntries(changed(t.items ?? {}).map(([id, x]) => [id, tidy(x)])) as Claims, between = sum(changed(items).map(([id, x]) => CLAIMS[id].sign * x));
  const equity = tidy((t.business ?? 0) - between), ev = tidy(equity + between), issued = t.issued ?? 0, split = t.split ?? 1, gain = tidy(equity - issued);
  const why: Move['why'] = { ev: t.ev, equity: t.equity };
  for (const [id, x] of changed(items)) why[id] = MOVED[id][0]($(Math.abs(x)), moreOrLess(x));
  return { ev, equity, items, issued, why, still: t.still ?? {}, price: { way: split > 1 || gain < 0 ? 'down' : gain > 0 ? 'up' : 'same', why: t.price }, split, summary: summaryOf(ev, equity), say: t.say, practice: t.practice };
}
/** The event’s own mistakes first, then the ones anybody can make: leaving an item out, and taking cash the wrong way. */
function slipsOf(t: Told, m: Move): MoveSlip[] {
  const all = [...(t.slips ?? []), ...changed(m.items).flatMap(([id, x]): MoveSlip[] => {
    const effect = CLAIMS[id].sign * x, amount = $(Math.abs(x)), more = moreOrLess(x), { word } = CLAIMS[id];
    return [
      { line: 'ev', value: m.ev - effect, note: `You left out ${word}. ${MOVED[id][0](amount, more)}` },
      { line: 'equity', value: m.equity + effect, note: `You left out ${word} on the way down to equity value. ${MOVED[id][1](amount, more)}` },
      ...(id === 'cash' ? [{ line: 'ev' as const, value: m.ev - 2 * effect, note: x > 0 ? 'You added the cash. A buyer gets it along with the company, so it comes off.' : 'You took enterprise value down with the cash. There is less cash to take off, and that pushes enterprise value up.' }] : []),
    ];
  })];
  const seen = new Set<string>();
  return all.map((s) => ({ ...s, value: tidy(s.value) })).filter((s) => {
    const key = `${s.line} ${s.value}`, fresh = !seen.has(key) && s.value !== m[s.line];
    seen.add(key);
    return fresh;
  });
}

const TAILS = [
  'What happens to enterprise value and equity value?', 'Walk me through what happens to equity value and enterprise value.',
  'Does enterprise value change? Does equity value?', 'What does that do to equity value, and to enterprise value?',
];
/** A dial for a multiple. The rest come from the kit. */
const turns = (id: string, label: string, value: number, min: number, max: number, step: number): Input => ({ id, label, unit: 'x', value, min, max, step, decimals: 0 });
const amount = (label: string, value = 100, min = 10, max = 500, step = 10): Input => money('amount', label, value, min, max, step);
const FAIR = 'Nobody gained or lost, so each share is worth the same.';

const BORROWING: MoveSpec[] = [
  {
    id: 'borrow-hold', name: 'Borrows and keeps the cash', level: 1, financing: true, inputs: [amount('Amount borrowed')],
    ask: (v) => `A company borrows ${$(v.amount)} and leaves the cash in the bank.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { debt: n, cash: n },
        ev: 'The business is the same as it was yesterday. The new debt goes on, the new cash comes off, and they cancel.',
        equity: `The company owes ${x} more and holds ${x} more cash, so what is left for shareholders is the same.`,
        price: FAIR,
        say: `Neither one changes. Debt goes up by ${x} and cash goes up by ${x}. On the way from equity value to enterprise value you add the debt and take off the cash, so the two cancel. The business did not change, and shareholders own exactly what they owned yesterday. Only the two lines in between are bigger.`,
        practice: 'In practice cash usually earns less than debt costs, so holding on to it slowly costs shareholders money. Investors will ask what it is for.',
        slips: [{ line: 'equity', value: n, note: `Borrowed cash does not make shareholders richer. The ${x} has to be paid back.` }],
      };
    },
  },
  {
    id: 'borrow-buyback', name: 'Borrows to buy back stock', level: 2, financing: true, inputs: [amount('Amount borrowed')],
    ask: (v) => `A company borrows ${$(v.amount)} and uses all of it to buy back its own stock.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { debt: n }, issued: -n, still: { cash: `The ${x} comes in from lenders and goes straight out to the shareholders who sell.` },
        ev: 'The business did not change. Lenders now pay for a bigger part of it and shareholders for a smaller part.',
        equity: `The shareholders who sold took ${x} with them, so the shares that remain are worth that much less in total.`,
        price: 'Equity value and the number of shares fall by the same proportion, so each share is worth the same.',
        say: `Equity value falls by ${x} and enterprise value stays the same. The cash comes in from lenders and goes straight out to the shareholders who sell, so cash ends where it started and debt is up ${x}. The business is the same. Only who pays for it changed: more from lenders, less from shareholders. The price per share should hold, because fewer shares split what is left.`,
        practice: 'In practice the price often rises. Buying back stock tells people that management thinks it is cheap, and interest on the new debt lowers the tax bill. Too much debt works the other way.',
        slips: [{ line: 'equity', value: 0, note: `The ${x} left the company for good. It went to the shareholders who sold, so the remaining shares are worth ${x} less in total.` }],
      };
    },
  },
  {
    id: 'borrow-dividend', name: 'Borrows to pay a dividend', level: 2, financing: true, inputs: [amount('Amount borrowed')],
    ask: (v) => `A company borrows ${$(v.amount)} and pays all of it out as a one-off dividend.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { debt: n }, still: { cash: `The ${x} comes in from lenders and goes straight out to shareholders.` },
        ev: 'The business earns what it earned before. Only who has a claim on it changed.',
        equity: `The ${x} has left the company, and the company now owes it to lenders, so the shares are worth that much less.`,
        price: `The number of shares is the same and equity value is ${x} lower, so the price falls by the dividend per share.`,
        say: `Equity value falls by ${x} and enterprise value stays the same. The borrowed cash passes straight through to shareholders, so cash ends where it began and debt is up ${x}. The business is worth what it was, and lenders now have a bigger claim on it. Shareholders are no poorer overall, because they hold the ${x} themselves. When private equity owners do this, it is called a dividend recap.`,
        practice: 'In practice lenders and investors watch how much debt the company can carry. If it looks stretched, both values can fall.',
        slips: [{ line: 'equity', value: 0, note: `Shareholders are no poorer overall, because they have the cash. The shares themselves are worth ${x} less.` }],
      };
    },
  },
  {
    id: 'borrow-factory', name: 'Borrows to build a factory', level: 2, inputs: [amount('Cost of the factory')],
    ask: (v) => `A company borrows ${$(v.amount)} and spends all of it on a new factory.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: n, items: { debt: n }, still: { cash: `The ${x} comes in from lenders and goes straight out to pay for the factory.` },
        ev: `The business now includes a factory worth ${x} that it did not have before.`,
        equity: `Shareholders have a factory worth ${x} and owe ${x} more, so what is left for them is the same.`,
        price: FAIR,
        say: `Enterprise value goes up by ${x} and equity value stays the same. The cash came in and went out again, so all that is left in the bridge is ${x} more debt. The business has grown by a factory worth ${x}. Lenders paid for it, so nothing is left over for shareholders on day one. This assumes the factory is worth what it cost.`,
        practice: 'In practice the question is what the factory will earn. If it is worth more than it cost, the extra goes to shareholders. If it is worth less, they bear the loss.',
        slips: [
          { line: 'ev', value: 0, note: 'That is the answer when the company keeps the cash. Here the cash is gone and a factory stands in its place, and a factory is part of the business.' },
          { line: 'equity', value: -n, note: 'You took off the new debt and left out the factory it paid for.' },
        ],
      };
    },
  },
  {
    id: 'repay-debt', name: 'Pays down debt with cash', level: 1, financing: true, inputs: [amount('Amount repaid')],
    ask: (v) => `A company uses ${$(v.amount)} of its cash to pay down debt.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { debt: -n, cash: -n },
        ev: 'The business is the same. Less debt goes on and less cash comes off, by the same amount.',
        equity: `The company has ${x} less cash and owes ${x} less, so shareholders own the same.`,
        price: FAIR,
        say: `Neither one changes. Cash falls by ${x} and debt falls by ${x}, so net debt is the same. On the way up to enterprise value there is ${x} less debt to add and ${x} less cash to take off. The business did not change, and what belongs to shareholders did not change either.`,
        practice: 'In practice the company pays less interest from now on and loses the tax savings that came with it. Shareholders carry less risk, so they may ask for a lower return.',
        slips: [{ line: 'equity', value: n, note: `Owing ${x} less helps shareholders. Having ${x} less cash costs them just as much.` }],
      };
    },
  },
  {
    id: 'convert-debt', name: 'Convertible debt, counted as debt so far, turns into stock', level: 2, financing: true, inputs: [amount('Convertible debt')],
    ask: (v) => `A company has ${$(v.amount)} of convertible debt that you have been counting as debt. The stock reaches the conversion price and the holders take shares instead.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { convertibles: -n }, issued: n, still: { cash: 'Nobody pays anybody. The debt is settled in shares.' },
        ev: 'The business did not change. People who were its lenders are now its shareholders.',
        equity: `The holders now own shares worth ${x}, so all the shares together are worth that much more.`,
        price: `New shares worth ${x} went out and ${x} of debt went away, so each share is worth the same.`,
        say: `Equity value goes up by ${x} and enterprise value stays the same. The debt disappears and shares worth ${x} take its place. People who were lenders to the business are now shareholders in the same business. No cash moves. The price per share should hold, because the company gave out ${x} of stock and got rid of ${x} of debt.`,
        practice: 'In practice bankers move a convertible from debt to shares as soon as the stock is above the conversion price, before anyone converts. On the day of the real conversion nothing changes.',
        slips: [
          { line: 'ev', value: -n, note: `You took away the debt and left out the shares that replaced it. The holders now own stock worth ${x}.` },
          { line: 'equity', value: 0, note: `The holders own shares now, and all shares count in equity value.` },
        ],
      };
    },
  },
  {
    id: 'revolver-suppliers', name: 'Draws on its credit line to pay suppliers', level: 3, inputs: [amount('Amount drawn', 20, 5, 100, 5)],
    ask: (v) => `A company draws ${$(v.amount)} on its credit line to pay suppliers it already owed.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: n, items: { debt: n }, still: { cash: `The ${x} comes in from the bank and goes straight out to suppliers.` },
        ev: `Unpaid supplier bills lower the working capital inside the business. With the bills paid, the business has ${x} more tied up in it.`,
        equity: `The company owes its bank ${x} more and its suppliers ${x} less, so shareholders own the same.`,
        price: 'The company owes the same amount in total, so each share is worth the same.',
        say: `Equity value stays the same and enterprise value goes up by ${x}. The company swaps money owed to suppliers for money owed to a bank. It owes the same in total, so shareholders are where they were. Bank debt is in the bridge, though, and supplier bills are in working capital. Net debt rises by ${x}, and enterprise value rises with it.`,
        practice: 'In practice this is why every deal sets a normal level of working capital. A seller who pays suppliers late shows less debt on closing day, and the buyer has to catch up on the bills.',
        slips: [{ line: 'ev', value: 0, note: 'The company owes the same in total, so this is tempting. The difference is where each part sits: the bank loan is in the bridge and supplier bills are in working capital.' }],
      };
    },
  },
];

const SHARES: MoveSpec[] = [
  {
    id: 'issue-hold', name: 'Sells new stock and keeps the cash', level: 1, financing: true, inputs: [amount('New stock sold')],
    ask: (v) => `A company sells ${$(v.amount)} of new stock and leaves the cash in the bank.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { cash: n }, issued: n,
        ev: `The business did not change. Equity value is ${x} higher, the new cash comes off, and you are back where you started.`,
        equity: `Investors put in ${x}, and the company now holds that cash for all its shareholders.`,
        price: `The company gave out shares worth ${x} and got ${x} of cash, so each share is worth the same.`,
        say: `Equity value goes up by ${x} and enterprise value stays the same. The new shares are worth what investors paid for them, so all the shares together are worth ${x} more. The company also has ${x} more cash, and cash comes off on the way to enterprise value. That makes sense, because the business itself did not change.`,
        practice: 'In practice the price often slips on the news. New shares are usually sold a little below the market, and investors wonder why the company needs the money. Then both values fall.',
        slips: [{ line: 'equity', value: 0, note: `The number of shares went up and the price did not fall, so all the shares together are worth ${x} more.` }],
      };
    },
  },
  {
    id: 'issue-repay', name: 'Sells new stock to pay down debt', level: 2, financing: true, inputs: [amount('New stock sold')],
    ask: (v) => `A company sells ${$(v.amount)} of new stock and uses the money to pay down debt.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { debt: -n }, issued: n, still: { cash: `The ${x} comes in from new shareholders and goes straight out to lenders.` },
        ev: 'The business did not change. Shareholders now pay for a bigger part of it and lenders for a smaller part.',
        equity: `Investors put in ${x}, and the company owes ${x} less because of it.`,
        price: `The company gave out shares worth ${x} and owes ${x} less, so each share is worth the same.`,
        say: `Equity value goes up by ${x} and enterprise value stays the same. Cash comes in from new shareholders and goes straight out to lenders, so cash ends where it started and debt is down ${x}. The business did not change. Only the split changed: shareholders now pay for ${x} more of it and lenders for ${x} less.`,
        practice: 'In practice companies do this when their debt has become a worry. The news can hurt the price at first, and the lower risk can help it later.',
        slips: [{ line: 'ev', value: -n, note: `You lowered the debt and left out the new shares. They raise equity value by the same ${x}.` }],
      };
    },
  },
  {
    id: 'issue-factory', name: 'Sells new stock to build a factory', level: 2, inputs: [amount('New stock sold')],
    ask: (v) => `A company sells ${$(v.amount)} of new stock and spends all of the money on a new factory.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: n, issued: n, still: { cash: `The ${x} comes in from investors and goes straight out to pay for the factory.`, debt: 'Nobody lent the company anything.' },
        ev: `The business now includes a factory worth ${x} that it did not have before.`,
        equity: `Investors put in ${x}, and the money became a factory worth ${x}.`,
        price: `The company gave out shares worth ${x} and got a factory worth ${x}, so each share is worth the same.`,
        say: `Both go up by ${x}. The cash comes in from new shareholders and goes out to pay for the factory, so cash and debt do not change, and nothing moves between the two values. The business has grown by a factory worth ${x}, and shareholders paid for all of it. This assumes the factory is worth what it cost.`,
        practice: 'In practice investors decide on the day whether they believe in the factory. If they think it is worth more than it cost, both values rise by more than the money spent.',
        slips: [{ line: 'ev', value: 0, note: 'That is the answer when the company keeps the cash. Here the cash became a factory, and a factory is part of the business.' }, { line: 'equity', value: 0, note: `New shares went out, and they are worth the ${x} that investors paid.` }],
      };
    },
  },
  {
    id: 'buyback-cash', name: 'Buys back stock with cash', level: 1, financing: true, inputs: [amount('Amount spent')],
    ask: (v) => `A company spends ${$(v.amount)} of its cash on buying back its own stock.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { cash: -n }, issued: -n,
        ev: `The business did not change. Equity value is ${x} lower, and there is ${x} less cash to take off.`,
        equity: `The ${x} has left the company and gone to the shareholders who sold.`,
        price: 'Equity value and the number of shares fall by the same proportion, so each share is worth the same.',
        say: `Equity value falls by ${x} and enterprise value stays the same. The shareholders who sold now have ${x} that used to belong to the company. On the way to enterprise value there is also ${x} less cash to take off, which makes up for the lower equity value exactly. The price per share should hold, because the company paid the market price for the shares it got.`,
        practice: 'In practice the price often rises a little, because buying shares tells people that management thinks they are cheap. Earnings per share usually rise as well, since there are fewer shares.',
        slips: [{ line: 'equity', value: 0, note: `The price per share holds, but there are fewer shares. Together they are worth ${x} less.` }],
      };
    },
  },
  {
    id: 'dividend-cash', name: 'Pays a dividend', level: 1, financing: true, inputs: [amount('Dividend')],
    ask: (v) => `A company pays ${a($(v.amount))} dividend out of its cash.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { cash: -n },
        ev: `The business did not change. Equity value is ${x} lower, and there is ${x} less cash to take off.`,
        equity: `Shareholders now hold the ${x} themselves, so their shares are worth that much less.`,
        price: `The number of shares is the same and equity value is ${x} lower, so the price falls by the dividend per share.`,
        say: `Equity value falls by ${x} and enterprise value stays the same. The cash leaves the company, so the shares are worth ${x} less in total. On the way to enterprise value there is also ${x} less cash to take off, so the two cancel. The business did not change. Shareholders are no poorer, because they now hold the money themselves.`,
        practice: 'In practice the price drops by about the dividend on the ex-dividend date, the first day a buyer no longer gets it. A surprise dividend can also change what people think of the company.',
        slips: [{ line: 'equity', value: 0, note: `Shareholders are no poorer overall, because they have the cash. The shares themselves are worth ${x} less.` }],
      };
    },
  },
  {
    id: 'preferred-hold', name: 'Issues preferred stock and keeps the cash', level: 2, financing: true, inputs: [amount('Preferred stock issued')],
    ask: (v) => `A company issues ${$(v.amount)} of preferred stock and leaves the cash in the bank.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { preferred: n, cash: n },
        ev: 'The business did not change. The preferred stock goes on, the cash comes off, and they cancel.',
        equity: `Equity value means the common shares. The company has ${x} more cash, and its new preferred holders have the first claim on ${x}.`,
        price: 'Nothing was gained or lost, so each common share is worth the same.',
        say: `Neither one changes. The company has ${x} more cash and ${x} more preferred stock. On the way to enterprise value the preferred goes on and the cash comes off, so they cancel. The trap is the word equity. Preferred stock sits in shareholders’ equity on the balance sheet, while equity value counts only the common shares.`,
        practice: 'In practice preferred dividends are paid before common shareholders get anything. If the cash sits idle, common shareholders slowly lose out.',
        slips: [{ line: 'equity', value: n, note: 'Preferred stock sits in shareholders’ equity on the balance sheet. Equity value counts only the common shares, so preferred belongs in the bridge.' }],
      };
    },
  },
  {
    id: 'preferred-buyback', name: 'Issues preferred stock to buy back common', level: 3, financing: true, inputs: [amount('Preferred stock issued')],
    ask: (v) => `A company issues ${$(v.amount)} of preferred stock and uses the money to buy back common stock.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { preferred: n }, issued: -n, still: { cash: `The ${x} comes in from preferred holders and goes straight out to the common shareholders who sell.` },
        ev: 'The business did not change. Preferred holders now pay for more of it and common shareholders for less.',
        equity: `The common shareholders who sold took ${x} with them.`,
        price: 'Equity value and the number of common shares fall by the same proportion, so each share is worth the same.',
        say: `Equity value falls by ${x} and enterprise value stays the same. Equity value counts only the common shares, and ${x} of those are gone. Preferred stock is up ${x}, and it goes on top on the way to enterprise value. Cash came in and went out again. One kind of owner replaced another, and the business did not change.`,
        practice: 'In practice the common shares become riskier, because preferred holders are paid first. Rating agencies may count part of the preferred as equity, which can be why a company chooses it over debt.',
        slips: [{ line: 'equity', value: 0, note: 'Both are called stock, but equity value counts only the common shares.' }],
      };
    },
  },
  {
    id: 'split', name: 'Splits its stock', level: 1, financing: true, inputs: [money('equity', 'Equity value before', 600, 100, 2000, 100), count('ratio', 'New shares for each old one', 2, 2, 10, 1)],
    ask: (v) => `A company with ${$(v.equity)} of equity value splits its stock ${v.ratio} for 1.`,
    tell: ({ equity: e, ratio: k }) => ({
      split: k,
      ev: 'Nothing about the business, the debt or the cash changed.',
      equity: `There are ${k} times as many shares at the old price divided by ${k}, so together they are still worth ${$(e)}.`,
      price: `Each old share is now ${k} new ones, so the price is divided by ${k}.`,
      say: `Neither one changes. A split cuts each share into ${k} smaller ones, so there are ${k} times as many shares and the price is divided by ${k}. The number of shares times the price still comes to ${$(e)}. No cash moves, the business is the same, and everybody owns the same part of the company as before.`,
      practice: 'In practice a lower price can make the shares easier to buy in small amounts, and some stocks rise a little on the news. Option exercise prices and conversion prices are adjusted for the split.',
      slips: [{ line: 'equity', value: e * (k - 1), note: `You multiplied the shares by ${k} and left the price alone. The price is divided by ${k} at the same moment.` }, { line: 'ev', value: e * (k - 1), note: 'Equity value did not change, and neither did anything in the bridge, so enterprise value cannot.' }],
    }),
  },
  {
    id: 'issue-dividend', name: 'Sells new stock to pay a dividend', level: 3, financing: true, inputs: [amount('New stock sold')],
    ask: (v) => `A company sells ${$(v.amount)} of new stock and pays all of it out as a dividend to the shareholders it had before.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        issued: n, still: { cash: `The ${x} comes in from new shareholders and goes straight out to the old ones.` },
        ev: 'The business, the debt and the cash are all what they were.',
        equity: `New shareholders put ${x} in and the dividend took ${x} out.`,
        price: 'More shares split the same total, so each one is worth less. The price falls by the dividend per old share.',
        say: `Neither one changes. New shareholders put in ${x} and the dividend takes ${x} out, so cash, debt and the business are what they were. All the shares together are worth the same as before. There are more of them now, so each one is worth less. In effect the old shareholders sold part of the company to the new ones and were paid for it.`,
        practice: 'In practice this is rare, because selling shares costs fees and the dividend is taxed. When a company does it, people ask whether it can afford its dividend.',
        slips: [{ line: 'equity', value: n, note: `The new shares brought in ${x}, and the dividend took it out again.` }, { line: 'equity', value: -n, note: `You took off the dividend and left out the ${x} that new shareholders put in.` }],
      };
    },
  },
  {
    id: 'options-exercised', name: 'Employees exercise their options', level: 3, skill: 'ev.diluted', financing: true, inputs: [count('options', 'Options, in millions', 5, 1, 20, 1), dollars('strike', 'Exercise price', 20, 5, 50, 5)],
    ask: (v) => `Employees exercise ${v.options} million options at ${ps(v.strike)} each. The stock trades above that, and you were already counting the options with the treasury stock method.`,
    tell: ({ options: n, strike: k }) => {
      const paid = n * k, x = $(paid);
      return {
        items: { cash: paid }, issued: paid,
        ev: 'The business did not change. Equity value and cash rise by the same amount, and cash comes off.',
        equity: `The company gets ${x} of cash. What the options were worth on top of that was already in equity value.`,
        price: 'The treasury stock method had already spread the cost of these options over every share, so the price holds.',
        say: `Equity value goes up by ${x} and enterprise value stays the same. Employees pay ${n} million times ${ps(k)}, so cash goes up by ${x}. The treasury stock method had already counted what the options were worth above that. It pretends the company spends the ${x} on buying back stock. In real life the company keeps the cash, and more shares stay outstanding.`,
        practice: 'In practice the company often gets a tax deduction for what employees gained, which is worth a little to every shareholder.',
        slips: [{ line: 'equity', value: 0, note: `The treasury stock method pretends the ${x} was spent on buying back stock. The company kept it, so equity value and cash are both ${x} higher.` }],
      };
    },
  },
  {
    id: 'issue-with-fee', name: 'Sells new stock and pays its bankers', level: 3, financing: true, inputs: [amount('New stock sold', 100, 50, 500, 50), rate('fee', 'Bankers’ fee', 0.05, 0.02, 0.07, 0.01)],
    ask: (v) => `A company sells ${$(v.amount)} of new stock, pays its bankers ${pct(v.fee)} of that, and keeps the rest in cash.`,
    tell: ({ amount: n, fee }) => {
      const x = $(n), cost = $(n * fee), net = $(n * (1 - fee));
      return {
        items: { cash: n * (1 - fee) }, issued: n,
        ev: 'The business did not change. Equity value and cash rise by the same amount, and cash comes off.',
        equity: `Investors put in ${x}, and ${cost} of it went to the bankers.`,
        price: `The company gave out shares worth ${x} and kept ${net}, so each share is worth a little less.`,
        say: `Equity value goes up by ${net} and enterprise value stays the same. Investors put in ${x} and ${cost} goes to the bankers, so cash is up ${net}. Cash comes off on the way to enterprise value, and the business did not change. The fee is a real cost. All shareholders bear it together through a slightly lower price per share.`,
        practice: 'In practice the new shares are also sold a little below the market price. That discount is a second cost for the shareholders who were there before.',
        slips: [{ line: 'equity', value: n, note: `You left out the ${cost} fee. The bankers have that money, so shareholders do not.` }, { line: 'ev', value: -n * fee, note: `The fee was paid out of cash, and cash is outside the business. It lowers equity value and leaves enterprise value alone.` }],
      };
    },
  },
];

const SPENDING: MoveSpec[] = [
  {
    id: 'factory-cash', name: 'Buys a factory with cash', level: 1, inputs: [amount('Cost of the factory')],
    ask: (v) => `A company spends ${$(v.amount)} of its cash on a new factory.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: n, items: { cash: -n },
        ev: `The business now includes a factory worth ${x} that it did not have before.`,
        equity: `Shareholders have ${x} less cash and a factory worth ${x}, so they own the same amount.`,
        price: FAIR,
        say: `Enterprise value goes up by ${x} and equity value stays the same. Shareholders gave up ${x} of cash and got a factory worth ${x}, so they own the same amount in total. Cash sits outside the business and a factory is part of it, so there is less to take off on the way to enterprise value. This assumes the factory is worth what it cost.`,
        practice: 'In practice the market judges the plan. A project that earns more than investors ask for is worth more than it cost, and equity value rises by the difference.',
        slips: [{ line: 'ev', value: 0, note: 'Equity value did not change and there is less cash to take off, so enterprise value has to go up.' }, { line: 'equity', value: -n, note: 'You counted the cash that left and missed the factory that came.' }],
      };
    },
  },
  {
    id: 'project-npv', name: 'Spends on a project worth more than it costs', level: 2, inputs: [amount('Cost of the project'), money('gain', 'Worth more than it costs by', 30, 10, 200, 10)],
    ask: (v) => `A company spends ${$(v.amount)} of its cash on a project. The project’s future cash flows are worth ${$(v.amount + v.gain)} today, and investors agree.`,
    tell: ({ amount: n, gain: g }) => {
      const x = $(n), worth = $(n + g), more = $(g);
      return {
        business: n + g, items: { cash: -n },
        ev: `The business gains cash flows that are worth ${worth} today.`,
        equity: `Shareholders gave up ${x} and got something worth ${worth}, so they are ${more} better off.`,
        price: `Shareholders gained ${more} and there are no new shares, so each share is worth more.`,
        say: `Enterprise value goes up by ${worth} and equity value by ${more}. The business gains future cash flows worth ${worth}, and all of that counts in enterprise value. The company has ${x} less cash to show for it, so shareholders end up ahead by the difference. That ${more} is the net present value of the project.`,
        practice: 'In practice the values move when investors hear about the project and believe in it, which can be long before the money is spent.',
        slips: [
          { line: 'equity', value: 0, note: `That is the answer when a project is worth exactly what it costs. This one is worth ${more} more, and that goes to shareholders.` },
          { line: 'equity', value: n + g, note: `You counted what the project is worth and left out the ${x} it cost.` },
          { line: 'ev', value: n, note: `You counted what was spent. Investors value the project at what it will bring in, and that is ${worth}.` },
        ],
      };
    },
  },
  {
    id: 'inventory-cash', name: 'Stocks up on goods and pays cash', level: 2, inputs: [amount('Goods bought', 50, 10, 300, 10)],
    ask: (v) => `A company spends ${$(v.amount)} of its cash on extra inventory before its busy season.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: n, items: { cash: -n },
        ev: `The goods are part of working capital, so the business has ${x} more tied up in it.`,
        equity: `Shareholders have ${x} less cash and ${x} more goods, so they own the same amount.`,
        price: FAIR,
        say: `Equity value stays the same and enterprise value goes up by ${x}. Shareholders own goods where they used to own cash, and the two are worth the same. Cash is in the bridge and inventory is not, so there is ${x} less to take off on the way to enterprise value. When the goods are sold and the cash is back, enterprise value comes down again.`,
        practice: 'In practice nobody would say the business got better. It is one reason bankers compare companies at the same point in the year, and why deals set a normal level of working capital.',
        slips: [{ line: 'ev', value: 0, note: 'Nothing about the business feels different, so this is tempting. Cash is in the bridge and inventory is not, so swapping one for the other moves enterprise value.' }, { line: 'equity', value: -n, note: 'You counted the cash that left and missed the goods that came.' }],
      };
    },
  },
  {
    id: 'collect-receivables', name: 'Collects what customers owe', level: 2, inputs: [amount('Amount collected', 50, 10, 300, 10)],
    ask: (v) => `Customers pay ${$(v.amount)} of bills that a company sent them last quarter.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: -n, items: { cash: n },
        ev: `Unpaid bills are part of working capital, so the business has ${x} less tied up in it. The cash that replaced them comes off.`,
        equity: `The company was owed ${x} and now has it, so shareholders own the same amount.`,
        price: FAIR,
        say: `Equity value stays the same and enterprise value falls by ${x}. The revenue was counted when the bills went out, so nobody is richer today. The company was owed ${x} and now has it in cash. Cash comes off on the way to enterprise value and unpaid bills do not, so the same equity value now leads to a lower enterprise value.`,
        practice: 'In practice a seller who chases customers hard just before a deal closes ends up with more cash and less working capital. The working capital target in the contract takes that gain away again.',
        slips: [{ line: 'ev', value: 0, note: `Equity value is the same and there is ${x} more cash to take off, so enterprise value has to fall.` }, { line: 'equity', value: n, note: 'The company was already owed this money, so it was in equity value before.' }],
      };
    },
  },
  {
    id: 'customers-prepay', name: 'Customers pay a year ahead', level: 3, inputs: [amount('Amount paid ahead', 50, 10, 300, 10)],
    ask: (v) => `Customers who used to pay a software company month by month pay ${$(v.amount)} up front for the year ahead.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: -n, items: { cash: n },
        ev: `The business now owes ${x} of service it has already been paid for. That promise sits in working capital, and the cash comes off.`,
        equity: `The company has ${x} more cash and owes its customers ${x} of service. It would have been paid the same over the year anyway.`,
        price: FAIR,
        say: `Equity value stays the same and enterprise value falls by ${x}. The company has ${x} more cash, and it owes customers the same amount of service, so shareholders are where they were. That promise is deferred revenue, which counts as working capital and stays out of the bridge. So there is more cash to take off and nothing to add, and enterprise value comes out lower.`,
        practice: 'In practice a buyer may argue that deferred revenue is like debt, since someone still has to deliver the service. If all of it goes in the bridge, enterprise value does not move.',
        slips: [{ line: 'equity', value: n, note: `The cash came with a promise. The company still owes ${x} of service.` }, { line: 'ev', value: 0, note: 'You may have counted the promise like debt. Some buyers argue for that. The usual rule leaves deferred revenue in working capital.' }],
      };
    },
  },
  {
    id: 'sale-leaseback', name: 'Sells its headquarters and rents it back', level: 3, inputs: [amount('Price of the building')],
    ask: (v) => `A company sells its headquarters for ${$(v.amount)} in cash and rents it back under an operating lease. The price and the rent are both fair.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: -n, items: { cash: n }, still: { debt: 'Under US rules an operating lease is not debt. The rent is already taken off EBITDA.' },
        ev: `The business now pays rent for a building it used to own, so it is worth ${x} less.`,
        equity: `The company gave up a building worth ${x} for ${x} of cash, and it will pay a fair rent from now on.`,
        price: FAIR,
        say: `Equity value stays the same and enterprise value falls by ${x}. The company traded a building for cash at a fair price, so shareholders own the same amount. The business now pays rent, so its EBITDA is lower and it is worth less. The new cash comes off in the bridge. Under US rules an operating lease stays out of debt, so nothing goes on to replace it.`,
        practice: 'In practice this can make a company look less indebted than it is. To compare companies that own with companies that rent, people count the leases as debt and use EBITDAR. Seen that way, little has changed.',
        slips: [{ line: 'ev', value: 0, note: 'You may have counted the lease as debt. Under US rules an operating lease stays out, because the rent is already taken off EBITDA.' }, { line: 'equity', value: n, note: `Shareholders got ${x} of cash and gave up a building worth the same.` }],
      };
    },
  },
  {
    id: 'finance-lease', name: 'Takes trucks on a finance lease', level: 3, skill: 'ev.other', inputs: [amount('Worth of the trucks', 50, 10, 200, 10)],
    ask: (v) => `A company takes on trucks worth ${$(v.amount)} under a finance lease.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: n, items: { financeLeases: n }, still: { cash: 'The payments come later, a bit at a time.' },
        ev: `The business now includes ${x} of trucks that it did not have before.`,
        equity: `The company has trucks worth ${x} and owes ${x} on them.`,
        price: FAIR,
        say: `Enterprise value goes up by ${x} and equity value stays the same. A finance lease is a way of borrowing to buy something, so treat it that way. Trucks worth ${x} join the business, and ${x} of lease debt goes in the bridge. The cost shows up as depreciation and interest, both below EBITDA, so leaving the debt out would make the company look cheaper than it is.`,
        practice: 'In practice the line between a finance lease and an operating lease is thin. The notes to the accounts say which one a company has, and under US rules only the finance lease counts as debt.',
        slips: [{ line: 'ev', value: 0, note: 'No cash moved, so this is tempting. The company still has new trucks and a new debt for them.' }, { line: 'equity', value: -n, note: 'You took off the lease and left out the trucks that came with it.' }],
      };
    },
  },
  {
    id: 'operating-lease', name: 'Signs an operating lease', level: 3, skill: 'ev.other', inputs: [amount('Lease liability', 50, 10, 200, 10)],
    ask: (v) => `A retailer that reports under US rules signs a ten-year operating lease on a new store. A lease liability of ${$(v.amount)} goes on its balance sheet.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        still: { financeLeases: 'This is an operating lease, so its cost is already in EBITDA as rent.', debt: 'The company did not borrow anything.' },
        ev: 'The rent comes out of EBITDA every year, so the business already carries the cost. Adding the lease as debt would count it twice.',
        equity: 'The company pays a fair rent for a store it gets to use, so signing makes shareholders neither richer nor poorer.',
        price: FAIR,
        say: 'Neither one changes. Under US rules the rent on an operating lease is an operating cost, so it is already taken off EBITDA. The lease liability on the balance sheet stays out of enterprise value, because adding it would count the same cost twice. The store should earn its rent, so signing a fair lease makes nobody richer or poorer that day.',
        practice: `In practice the answer depends on the accounting. Under IFRS nearly every lease is treated like a finance lease. EBITDA leaves out the rent, the ${x} counts as debt, and enterprise value rises by ${x}.`,
        slips: [{ line: 'ev', value: n, note: 'That is the answer under IFRS, where the rent is below EBITDA. Under US rules the rent is already taken off EBITDA.' }, { line: 'equity', value: -n, note: `The company owes ${x} of rent and gets a store to use for it.` }],
      };
    },
  },
];

const DEALS: MoveSpec[] = [
  {
    id: 'buy-cash', name: 'Buys a competitor with cash', level: 1, inputs: [amount('Price')],
    ask: (v) => `A company buys a competitor for ${$(v.amount)} in cash. The price is fair, and the competitor has no debt and no cash.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: n, items: { cash: -n },
        ev: `The business now includes a competitor worth ${x}.`,
        equity: `Shareholders have ${x} less cash and own a competitor worth ${x}.`,
        price: FAIR,
        say: `Enterprise value goes up by ${x} and equity value stays the same. The company now runs a bigger business, worth ${x} more. It paid with cash that already belonged to its shareholders, so they own the same amount in a different form. There is ${x} less cash to take off on the way to enterprise value. This assumes a fair price and no synergies.`,
        practice: 'In practice buyers usually pay more than the market price. Unless combining saves more than that premium, the buyer’s equity value falls on the day.',
        slips: [{ line: 'ev', value: 0, note: 'Cash was outside the business and the competitor is part of it, so the business is bigger.' }, { line: 'equity', value: n, note: `The competitor is worth ${x}, and it cost ${x} of the shareholders’ cash.` }],
      };
    },
  },
  {
    id: 'buy-debt', name: 'Buys a competitor with debt', level: 2, inputs: [amount('Price')],
    ask: (v) => `A company borrows ${$(v.amount)} and buys a competitor with it. The price is fair, and the competitor has no debt and no cash.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: n, items: { debt: n }, still: { cash: `The ${x} comes in from lenders and goes straight out to the competitor’s owners.` },
        ev: `The business now includes a competitor worth ${x}.`,
        equity: `Shareholders own a competitor worth ${x} and owe ${x} more.`,
        price: FAIR,
        say: `Enterprise value goes up by ${x} and equity value stays the same. The business now includes a competitor worth ${x}, and lenders paid for it. Debt is up ${x} and goes on top of equity value on the way up. Shareholders own more and owe more, by the same amount. This assumes a fair price and no synergies.`,
        practice: 'In practice the extra debt makes the shares riskier, and lenders charge more as debt grows. The interest also lowers the tax bill, which helps a little.',
        slips: [{ line: 'ev', value: 0, note: 'Borrowing on its own leaves enterprise value alone. Here the money bought a business.' }, { line: 'equity', value: n, note: `The competitor is worth ${x}, and shareholders owe ${x} for it.` }],
      };
    },
  },
  {
    id: 'buy-stock', name: 'Buys a competitor with stock', level: 2, inputs: [amount('Price')],
    ask: (v) => `A company buys a competitor for ${$(v.amount)} and pays with its own stock. The price is fair, and the competitor has no debt and no cash.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: n, issued: n, still: { cash: 'The company paid with shares.', debt: 'Neither company borrowed anything.' },
        ev: `The business now includes a competitor worth ${x}.`,
        equity: `New shares worth ${x} went out, and the company got a competitor worth ${x} for them.`,
        price: `The company gave out shares worth ${x} and got a competitor worth ${x}, so each share is worth the same.`,
        say: `Both go up by ${x}. The company gives new shares worth ${x} to the competitor’s owners, so equity value is up ${x}. No cash or debt moves, so nothing changes in the bridge, and enterprise value goes up by the same amount. The business is bigger, and shareholders, old and new, own all of the new part. This assumes a fair price and no synergies.`,
        practice: 'In practice paying with stock can tell investors that the buyer thinks its own shares are expensive, so the buyer’s price often falls on the news.',
        slips: [{ line: 'equity', value: 0, note: 'That is the answer when it pays with cash or debt. New shares went out here, and they count in equity value.' }, { line: 'ev', value: 0, note: 'Nothing changed in the bridge, so whatever equity value does, enterprise value does as well.' }],
      };
    },
  },
  {
    id: 'buy-indebted', name: 'Buys a company with debt, paying in stock', level: 3, inputs: [amount('Paid for the shares'), money('debt', 'Debt it takes on', 40, 10, 200, 10)],
    ask: (v) => `A company pays ${$(v.amount)} in its own stock for all the shares of a competitor. The competitor also has ${$(v.debt)} of debt, which the buyer takes on.`,
    tell: ({ amount: n, debt: d }) => {
      const x = $(n), owed = $(d), all = $(n + d);
      return {
        business: n + d, items: { debt: d }, issued: n, still: { cash: 'The company paid with shares.' },
        ev: `The competitor’s business is worth ${x} to its shareholders and ${owed} to its lenders, ${all} in all.`,
        equity: `New shares worth ${x} went out.`,
        price: `The company gave out shares worth ${x} and got shares worth ${x}, so each share is worth the same.`,
        say: `Equity value goes up by ${x} and enterprise value goes up by ${all}. The buyer gives out ${x} of new stock, and that is the rise in equity value. It also takes on ${owed} of debt, which goes on top on the way to enterprise value. The competitor’s business was worth ${all} all along: ${x} to its shareholders and ${owed} to its lenders.`,
        practice: 'In practice the competitor’s lenders can often ask for their money back when the company changes hands, so the buyer has to have new debt ready.',
        slips: [{ line: 'equity', value: n + d, note: `You added the debt to equity value. Lenders are owed that ${owed}, so it only shows up in enterprise value.` }],
      };
    },
  },
  {
    id: 'overpay', name: 'Pays too much for a competitor', level: 2, inputs: [money('worth', 'What it is worth', 100, 50, 500, 50), money('extra', 'Overpaid by', 20, 10, 50, 10)],
    ask: (v) => `A company pays ${$(v.worth + v.extra)} in cash for a competitor that is worth only ${$(v.worth)}. There are no synergies.`,
    tell: ({ worth: w, extra: e }) => {
      const worth = $(w), paid = $(w + e), lost = $(e);
      return {
        business: w, items: { cash: -(w + e) },
        ev: `The business now includes a competitor worth ${worth}. The price does not change what it is worth.`,
        equity: `Shareholders gave up ${paid} and got something worth ${worth}, so they lost ${lost}.`,
        price: `Shareholders lost ${lost} and the number of shares is the same, so each share is worth less.`,
        say: `Enterprise value goes up by ${worth} and equity value falls by ${lost}. The business gained a competitor worth ${worth}, and that is all enterprise value can rise by. The company gave up ${paid} of cash for it, so its shareholders are ${lost} poorer. That ${lost} now belongs to the people who sold.`,
        practice: 'In practice the loss shows up on the day the price is announced, long before any money moves.',
        slips: [{ line: 'ev', value: w + e, note: `You used the price. The business is worth what it will earn, and that is ${worth}.` }, { line: 'equity', value: 0, note: `That is the answer at a fair price. The company paid ${lost} more than the competitor is worth.` }],
      };
    },
  },
  {
    id: 'synergies', name: 'Pays a premium and expects savings', level: 3, inputs: [money('worth', 'What the target is worth', 200, 100, 1000, 100), rate('premium', 'Premium paid', 0.3, 0.1, 0.5, 0.1), money('savings', 'What the savings are worth', 100, 20, 300, 20)],
    ask: (v) => `A company buys a competitor that has no debt and is worth ${$(v.worth)} on its own. It pays ${a(pct(v.premium))} premium in cash. The savings from combining are worth ${$(v.savings)} today.`,
    tell: ({ worth: w, premium: p, savings: s }) => {
      const worth = $(w), extra = tidy(w * p), saved = $(s), gain = tidy(s - extra), size = $(Math.abs(gain)), all = $(w + s);
      const end = gain > 0 ? `Equity value goes up by ${size}, because the savings are worth more than the ${$(extra)} premium.` : gain < 0 ? `Equity value falls by ${size}, because the ${$(extra)} premium is more than the savings are worth.` : `Equity value stays the same, because the ${$(extra)} premium uses up all of the savings.`;
      return {
        business: w + s, items: { cash: -(w + extra) },
        ev: `The business gains the competitor, worth ${worth}, and savings worth ${saved}.`,
        equity: `Shareholders got ${all} of value for ${$(w + extra)} of cash${gain ? `, so they are ${size} ${gain > 0 ? 'better' : 'worse'} off` : ', so they come out even'}.`,
        price: `${gain ? `Shareholders ${gain > 0 ? 'gained' : 'lost'} ${size}` : 'Nothing was gained or lost'} and the number of shares is the same, so each share is worth ${gain > 0 ? 'more' : gain < 0 ? 'less' : 'the same'}.`,
        say: `Enterprise value goes up by ${all}: ${worth} for the competitor and ${saved} for the savings. ${end} The company gave up ${$(w + extra)} of cash for all that. This is the test for any deal: the savings have to be worth more than the premium, or the buyer’s shareholders lose.`,
        practice: 'In practice savings take years to arrive and cost money to get. Investors count only the part they believe, so the buyer’s price often falls even when the plan looks good on paper.',
        slips: [
          { line: 'equity', value: s, note: `You counted the savings and left out the ${$(extra)} premium that paid for them.` },
          { line: 'equity', value: -extra, note: `You counted the premium and left out the ${saved} of savings.` },
          { line: 'ev', value: w + extra, note: `You used the price. Enterprise value rises by what the business gains: the competitor and the savings.` },
          { line: 'ev', value: w, note: `You left out the savings. They are future cash flows of the combined business, so they count.` },
        ],
      };
    },
  },
  {
    id: 'sell-division', name: 'Sells a division for cash', level: 2, inputs: [amount('Price')],
    ask: (v) => `A company sells a division for ${$(v.amount)} in cash, which is what it is worth, and keeps the money.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: -n, items: { cash: n },
        ev: `The business no longer includes a division worth ${x}.`,
        equity: `Shareholders gave up a division worth ${x} and got ${x} of cash.`,
        price: FAIR,
        say: `Enterprise value falls by ${x} and equity value stays the same. The business is smaller by a division worth ${x}. Shareholders have ${x} of cash in its place, so they own the same amount. The new cash comes off on the way to enterprise value, so enterprise value falls while equity value holds. This assumes a fair price and no tax on the sale.`,
        practice: 'In practice there is tax to pay on any gain, which lowers equity value. If the buyer pays more than investors thought the division was worth, equity value rises.',
        slips: [{ line: 'equity', value: -n, note: 'You took out the division and left out the cash that came in for it.' }, { line: 'ev', value: 0, note: 'The division was part of the business and the cash is not, so enterprise value has to fall.' }],
      };
    },
  },
  {
    id: 'sell-division-above', name: 'Sells a division for more than investors expected', level: 3, inputs: [money('worth', 'What investors thought it was worth', 100, 50, 500, 50), money('extra', 'Sold for more by', 30, 10, 100, 10)],
    ask: (v) => `Investors value one of a company’s divisions at ${$(v.worth)}. The company sells it for ${$(v.worth + v.extra)} in cash after tax.`,
    tell: ({ worth: w, extra: e }) => {
      const worth = $(w), paid = $(w + e), more = $(e);
      return {
        business: -w, items: { cash: w + e },
        ev: `The business loses a division that was counted at ${worth}.`,
        equity: `Shareholders gave up a division they valued at ${worth} and got ${paid} of cash.`,
        price: `Shareholders gained ${more} and the number of shares is the same, so each share is worth more.`,
        say: `Equity value goes up by ${more} and enterprise value falls by ${worth}. The business was counted with a division worth ${worth}, and that is gone. The company has ${paid} of cash in its place, so shareholders are ${more} better off. Enterprise value falls by what the division was worth to investors, whatever the buyer paid for it.`,
        practice: 'In practice the values move when the sale is announced. A good price for one division can also make investors think again about what the rest is worth.',
        slips: [{ line: 'ev', value: -(w + e), note: `You used the price. Investors had counted the division at ${worth}, so that is what leaves the business.` }, { line: 'equity', value: 0, note: `That is the answer when a division is sold for what investors think it is worth. This buyer paid ${more} more.` }, { line: 'equity', value: w + e, note: `You counted the cash and left out the division that went for it.` }],
      };
    },
  },
  {
    id: 'sell-pay-dividend', name: 'Sells a division and pays out the money', level: 3, inputs: [amount('Price')],
    ask: (v) => `A company sells a division for ${$(v.amount)}, which is what it is worth, and pays all of it out as a dividend.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: -n, still: { cash: `The ${x} comes in from the buyer and goes straight out to shareholders.` },
        ev: `The business no longer includes a division worth ${x}.`,
        equity: `The division is gone, and shareholders hold the ${x} themselves.`,
        price: `The number of shares is the same and equity value is ${x} lower, so the price falls by the dividend per share.`,
        say: `Both fall by ${x}. Selling the division takes ${x} out of the business. The cash comes in and goes straight out to shareholders, so cash, debt and everything else in the bridge are what they were. With nothing moving in between, the two values fall together. Shareholders are no poorer, because they now hold the ${x} themselves.`,
        practice: 'In practice investors who push a company to change often ask for this, when they think it is worth more in pieces than as a whole.',
        slips: [{ line: 'equity', value: 0, note: 'That is the answer when the company keeps the cash. Here the cash went out as a dividend.' }, { line: 'ev', value: 0, note: 'The dividend leaves enterprise value alone, but the sale does not. The business is smaller.' }],
      };
    },
  },
  {
    id: 'spin-off', name: 'Spins off a division to its shareholders', level: 2, inputs: [amount('What the division is worth')],
    ask: (v) => `A company turns a division worth ${$(v.amount)} into a company of its own and gives all of its stock to the shareholders. The division has no debt.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: -n, still: { cash: 'Nobody pays for the division, so no cash comes in.', debt: 'The parent keeps all of its debt.' },
        ev: `The business no longer includes a division worth ${x}.`,
        equity: `Shareholders hold the division directly now, so the parent’s shares are worth ${x} less.`,
        price: 'The price falls by what the new company is worth per share.',
        say: `Both fall by ${x}. The division is no longer part of the business, and no cash came in for it, so nothing changes in the bridge between the two. Shareholders are no poorer. They now hold shares in two companies, and together those are worth what the one was worth before.`,
        practice: 'In practice the two can be worth more apart than together, because each is easier to understand and to run. The parent often moves some of its debt to the new company as well.',
        slips: [{ line: 'equity', value: 0, note: `Shareholders are no poorer, because they hold the new company’s shares too. The parent’s own shares are worth ${x} less.` }, { line: 'ev', value: 0, note: 'The division was part of the business, and it is gone.' }],
      };
    },
  },
];

const OWNERS: MoveSpec[] = [
  {
    id: 'buy-stake', name: 'Buys a small stake in another company with cash', level: 2, skill: 'ev.other', inputs: [amount('Price of the stake', 50, 10, 300, 10)],
    ask: (v) => `A company buys 20% of another company for ${$(v.amount)} in cash.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { cash: -n, investments: n },
        ev: 'The business it runs is the same. A 20% stake is not consolidated, so none of the other company’s EBITDA comes in.',
        equity: `Shareholders have ${x} less cash and a stake worth ${x}.`,
        price: FAIR,
        say: `Neither one changes. The company swapped ${x} of cash for a stake worth ${x}. Both of those come off on the way to enterprise value, so less of one and more of the other cancel. The stake comes off because a 20% holding is not consolidated: none of the other company’s EBITDA is in the numbers, so its value should stay out too.`,
        practice: 'In practice the balance sheet carries the stake at what it cost, adjusted for its share of profit and dividends since. If the other company is listed, use the market value of the stake.',
        slips: [{ line: 'equity', value: -n, note: 'You counted the cash that left and missed the stake that came.' }],
      };
    },
  },
  {
    id: 'stake-rises', name: 'A stake in another company gains value', level: 2, skill: 'ev.other', inputs: [amount('Gain on the stake', 50, 10, 300, 10)],
    ask: (v) => `A company owns 30% of a listed business. The shares of that business rise, and the stake is worth ${$(v.amount)} more.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { investments: n },
        ev: 'The business the company runs is the same.',
        equity: `The stake belongs to shareholders, so the gain of ${x} is theirs.`,
        price: `Shareholders gained ${x} and the number of shares is the same, so each share is worth more.`,
        say: `Equity value goes up by ${x} and enterprise value stays the same. The stake belongs to shareholders, so a gain on it is theirs. The company does not run that business, so the stake comes off on the way to enterprise value. Equity value is ${x} higher, what comes off is ${x} higher, and the business the company does run is worth what it was.`,
        practice: 'In practice the balance sheet may not show the gain at all, because a 30% stake is carried at cost plus a share of profit. Use the market value, or enterprise value comes out too high.',
        slips: [{ line: 'equity', value: 0, note: 'No cash moved, but shareholders own something that is worth more.' }],
      };
    },
  },
  {
    id: 'buy-control', name: 'Buys most of a company', level: 3, skill: 'ev.other', inputs: [money('worth', 'What the whole company is worth', 100, 50, 500, 50), rate('share', 'Share bought', 0.8, 0.6, 0.9, 0.1)],
    ask: (v) => `A company pays ${$(v.worth * v.share)} in cash for ${pct(v.share)} of a business that is worth ${$(v.worth)} in all and has no debt.`,
    tell: ({ worth: w, share: s }) => {
      const worth = $(w), paid = $(w * s), rest = $(w * (1 - s));
      return {
        business: w, items: { nci: w * (1 - s), cash: -w * s },
        ev: `All of the new company’s EBITDA is now in the numbers, so all ${worth} of its value has to be as well.`,
        equity: `Shareholders gave up ${paid} of cash for a part worth ${paid}.`,
        price: FAIR,
        say: `Enterprise value goes up by ${worth}, the whole of it, and equity value stays the same. With control, the buyer adds in all of the new company’s EBITDA, including the part it does not own. So enterprise value has to cover all of it. Cash falls by ${paid}, and a noncontrolling interest of ${rest} goes in the bridge for the other owners.`,
        practice: 'In practice the noncontrolling interest on the balance sheet goes out of date as the business grows. With a big one, value the subsidiary and take the other owners’ share of that.',
        slips: [{ line: 'ev', value: w * s, note: `You counted only the part it bought. All of the EBITDA is in the numbers, so the other owners’ ${rest} has to go on as noncontrolling interest.` }, { line: 'ev', value: 0, note: 'Cash was outside the business and the new company is part of it, so the business is bigger.' }, { line: 'equity', value: -w * s, note: 'You counted the cash that left and missed what it bought.' }],
      };
    },
  },
  {
    id: 'buy-out-owners', name: 'Buys out the other owners of a subsidiary with cash', level: 3, skill: 'ev.other', inputs: [amount('Price for the last 20%', 50, 10, 300, 10)],
    ask: (v) => `A company owns 80% of a subsidiary. It buys the other 20% for ${$(v.amount)} in cash, which is what that part is worth.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { nci: -n, cash: -n },
        ev: 'All of the subsidiary’s EBITDA was in the numbers already, so the business is the same size as before.',
        equity: `Shareholders have ${x} less cash and own a part of the subsidiary worth ${x} more.`,
        price: FAIR,
        say: `Neither one changes. The company has ${x} less cash, and the noncontrolling interest of ${x} is gone. In the bridge there is less to take off and less to add, by the same amount. The subsidiary’s EBITDA was already counted in full, so the business is the same size as before. Shareholders own more of it and have less cash.`,
        practice: 'In practice the noncontrolling interest was often on the balance sheet for less than the price. Enterprise value worked out from the balance sheet then goes up, which shows that it was too low before.',
        slips: [{ line: 'equity', value: n, note: `Shareholders own more of the subsidiary, and they paid ${x} for it.` }],
      };
    },
  },
  {
    id: 'sell-part', name: 'Sells part of a subsidiary and keeps control', level: 3, skill: 'ev.other', inputs: [amount('Price for 20%', 50, 10, 300, 10)],
    ask: (v) => `A company sells 20% of a subsidiary to the public for ${$(v.amount)}. It keeps the cash, and it keeps control.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { nci: n, cash: n },
        ev: 'The company still controls the subsidiary, so all of its EBITDA stays in the numbers and the business is the same size.',
        equity: `Shareholders gave up a part of the subsidiary worth ${x} and got ${x} of cash.`,
        price: FAIR,
        say: `Neither one changes. The company still controls the subsidiary, so all of its EBITDA stays in the numbers. It has ${x} more cash, which comes off on the way to enterprise value, and a new noncontrolling interest of ${x}, which goes on. Shareholders gave up part of the subsidiary for exactly what that part was worth.`,
        practice: 'In practice a listed price for the subsidiary can show investors that it is worth more than they thought, and then both values rise. This kind of sale is called a carve-out.',
        slips: [{ line: 'ev', value: -n, note: `You treated it like selling a whole division. The subsidiary is still consolidated, and the new owners’ ${x} goes on as noncontrolling interest.` }, { line: 'equity', value: n, note: `Shareholders got ${x} of cash and gave up a part worth the same.` }],
      };
    },
  },
  {
    id: 'cross-half', name: 'Goes from 40% to 60% of a company', level: 3, skill: 'ev.other', inputs: [money('worth', 'What the whole company is worth', 100, 50, 500, 50)],
    ask: (v) => `A company owns 40% of a business that is worth ${$(v.worth)} in all and has no debt. It buys another 20% for ${$(v.worth * 0.2)} in cash and now has control.`,
    tell: ({ worth: w }) => {
      const worth = $(w), paid = $(w * 0.2), stake = $(w * 0.4);
      return {
        business: w, items: { nci: w * 0.4, cash: -w * 0.2, investments: -w * 0.4 },
        ev: `With control, all of the other business’s EBITDA comes into the numbers, and all ${worth} of its value comes with it.`,
        equity: `Shareholders gave up ${paid} of cash for shares worth ${paid}. The 40% they had is still theirs.`,
        price: FAIR,
        say: `Enterprise value goes up by ${worth} and equity value stays the same. With control, the company counts all of the other business’s EBITDA, where before it counted none. The ${stake} stake leaves the bridge, cash falls by ${paid}, and a noncontrolling interest of ${stake} goes in for the owners of the last 40%. A small purchase can move enterprise value a lot.`,
        practice: 'In practice the accounting also marks the old stake up to today’s value and books a gain. That changes net income for the year and leaves both of these values alone.',
        slips: [{ line: 'ev', value: w * 0.2, note: `You counted only what was spent today. The business went from outside the numbers to inside, all ${worth} of it.` }, { line: 'ev', value: w * 0.6, note: 'You counted only the part it owns. All of the EBITDA is in the numbers, so the last 40% goes on as noncontrolling interest.' }],
      };
    },
  },
];

const NEWS: MoveSpec[] = [
  {
    id: 'beats-earnings', name: 'Beats its earnings forecast', level: 1, inputs: [money('equity', 'Equity value before', 1000, 200, 5000, 200), rate('jump', 'The stock jumps', 0.1, 0.05, 0.3, 0.05)],
    ask: (v) => `A company with ${$(v.equity)} of equity value beats its earnings forecast, and the stock jumps ${pct(v.jump)}.`,
    tell: ({ equity: e, jump: j }) => {
      const n = tidy(e * j), x = $(n);
      return {
        business: n, still: { debt: 'Lenders are owed what they were owed this morning.', cash: 'The company has the same cash as this morning.' },
        ev: 'Investors now expect the business to earn more, and nothing changed in the bridge.',
        equity: `Every share is worth ${pct(j)} more, and ${pct(j)} of ${$(e)} is ${x}.`,
        price: `The stock itself jumped ${pct(j)}.`,
        say: `Both go up by ${x}. The stock rises ${pct(j)} on ${$(e)} of equity value. Debt and cash are the same as this morning, so the whole gain carries through to enterprise value. In dollars the two move together. In percent, a company with net debt sees its enterprise value move less, because the same ${x} is measured against a bigger number.`,
        practice: 'In practice the jump depends on the forecast for the coming year more than on the quarter itself. A company can beat this quarter and still fall if it lowers that forecast.',
        slips: [{ line: 'ev', value: 0, note: 'Enterprise value stays put when a company only changes how it is paid for. This is news about the business itself.' }, { line: 'equity', value: 0, note: 'You may be thinking of book equity, which waits for the next balance sheet. Equity value is the share price times the shares, so it moves with the price.' }],
      };
    },
  },
  {
    id: 'market-falls', name: 'The whole market drops', level: 2, inputs: [money('equity', 'Equity value before', 600, 200, 5000, 200), money('debt', 'Net debt', 400, 100, 2000, 100), rate('fall', 'The shares fall', 0.1, 0.05, 0.3, 0.05)],
    ask: (v) => `The stock market drops, and a company’s shares fall ${pct(v.fall)} with it. The company had ${$(v.equity)} of equity value and ${$(v.debt)} of net debt.`,
    tell: ({ equity: e, debt: d, fall: f }) => {
      const n = tidy(e * f), x = $(n), part = pct(n / (e + d));
      return {
        business: -n, still: { debt: 'Lenders are owed what they were owed yesterday.', cash: 'The company has the same cash as yesterday.' },
        ev: `Investors pay ${x} less for the same business, and nothing changed in the bridge.`,
        equity: `${pct(f)} of ${$(e)} is ${x}.`,
        price: `The shares themselves fell ${pct(f)}.`,
        say: `Both fall by ${x}. The shares lose ${pct(f)} of ${$(e)}. Net debt is what it was, so enterprise value loses the same ${x}. That is only ${part} of enterprise value, because lenders pay for part of the business and what they are owed did not move. The more debt a company has, the harder a change in the business hits its shares.`,
        practice: 'In practice the company’s bonds may be worth less too. Bankers still count debt at face value unless the company is in trouble, so all of the fall shows up in the shares.',
        slips: [{ line: 'ev', value: -(e + d) * f, note: `You took ${pct(f)} off all of enterprise value. Only the shares fell, and net debt is still ${$(d)}.` }, { line: 'ev', value: 0, note: 'The company did nothing, and investors still pay less for the same business. That is a lower enterprise value.' }],
      };
    },
  },
  {
    id: 'takeover-bid', name: 'Gets a takeover offer', level: 2, inputs: [money('equity', 'Equity value before', 1000, 200, 5000, 200), rate('premium', 'Premium offered', 0.3, 0.1, 0.5, 0.1)],
    ask: (v) => `Someone offers to buy a company for ${pct(v.premium)} more than its share price, and the stock jumps all the way to the offer. Its equity value was ${$(v.equity)}.`,
    tell: ({ equity: e, premium: p }) => {
      const n = tidy(e * p), x = $(n);
      return {
        business: n, still: { debt: 'Lenders are owed the same whoever owns the company.', cash: 'The buyer has not paid anybody yet.' },
        ev: `Someone is ready to pay ${x} more for the same business.`,
        equity: `${A(pct(p))} premium on ${$(e)} is ${x}, and all of it goes to shareholders.`,
        price: `The stock itself jumped ${pct(p)}.`,
        say: `Both go up by ${x}. ${A(pct(p))} premium on ${$(e)} of equity value is ${x}, and all of it goes to shareholders. Lenders are owed what they were owed, so nothing moves in the bridge and enterprise value goes up by the same ${x}. That is why the premium on enterprise value is smaller than ${pct(p)} when a company has net debt.`,
        practice: 'In practice the stock usually stops a little short of the offer, because the deal may fall through and the money comes months later.',
        slips: [{ line: 'ev', value: 0, note: 'Nothing changed inside the company, so this is tempting. Enterprise value is what people will pay for the business, and that just went up.' }, { line: 'equity', value: 0, note: 'Nobody has been paid yet, but equity value is what the shares trade at today, and they trade higher.' }],
      };
    },
  },
  {
    id: 'cuts-costs', name: 'Cuts costs for good', level: 2, inputs: [money('saved', 'Saved each year', 10, 5, 50, 5), turns('multiple', 'EV/EBITDA', 8, 5, 15, 1)],
    ask: (v) => `A company trades at ${times(v.multiple)} EBITDA. It finds a way to cut ${$(v.saved)} a year of costs for good, and investors believe it.`,
    tell: ({ saved: s, multiple: m }) => {
      const n = s * m, x = $(n);
      return {
        business: n, still: { debt: 'Lenders are owed what they were owed.', cash: 'The savings arrive over the years to come.' },
        ev: `EBITDA is ${$(s)} a year higher, and investors pay ${times(m)} for it.`,
        equity: 'Lenders are owed the same, so the whole gain goes to shareholders.',
        price: `Shareholders gained ${x} and the number of shares is the same, so each share is worth more.`,
        say: `Both go up by ${x}. EBITDA is ${$(s)} higher every year, and at ${times(m)} that makes the business worth ${x} more. Debt and cash do not change, so all of it goes to shareholders. This is why buyers look so hard for costs to cut: every $1 saved each year adds $${m} of value at this multiple.`,
        practice: 'In practice it costs money to cut costs, for severance or closing sites, and that one-off cash comes out of equity value. Investors also wait to see the savings before they pay for them.',
        slips: [{ line: 'ev', value: s, note: `You counted one year of savings. They come back every year, and investors pay ${times(m)} for that.` }, { line: 'equity', value: s, note: `You counted one year of savings. They come back every year, and investors pay ${times(m)} for that.` }, { line: 'equity', value: 0, note: 'Lenders are owed a fixed amount, so everything the business gains goes to shareholders.' }],
      };
    },
  },
  {
    id: 'goodwill', name: 'Writes down goodwill', level: 2, inputs: [amount('Write-down')],
    ask: (v) => `A company writes down ${$(v.amount)} of goodwill from a deal it did years ago.`,
    tell: ({ amount: n }) => ({
      still: { cash: 'A write-down is an accounting entry. Nobody pays anybody.' },
      ev: 'No cash moves, and the business will earn what it was going to earn.',
      equity: 'Equity value is what the shares are worth in the market. Book equity falls, and that is a different number.',
      price: 'The cash the business will make has not changed, so each share is worth the same.',
      say: 'Neither one changes. A write-down is an accounting entry. It lowers goodwill and shareholders’ equity on the balance sheet, and no cash moves. Equity value and enterprise value are market values, set by the cash the business will make. What the write-down says is that a past deal was worth less than its price, and investors usually knew that already.',
      practice: 'In practice the shares can fall if the write-down is news, because management is admitting that a business it bought is doing worse than people thought.',
      slips: [{ line: 'equity', value: -n, note: 'That is what happens to book equity on the balance sheet. Equity value is what the shares are worth in the market.' }, { line: 'ev', value: -n, note: 'Goodwill is left over from the price of a past deal. The business still earns the same cash.' }],
    }),
  },
  {
    id: 'depreciation-change', name: 'Depreciates its equipment faster in its accounts', level: 3, inputs: [amount('Extra depreciation a year', 10, 5, 100, 5)],
    ask: (v) => `A company decides to depreciate its equipment faster in its financial statements, which adds ${$(v.amount)} of depreciation a year. Its tax return stays the same.`,
    tell: ({ amount: n }) => ({
      still: { cash: 'Depreciation uses no cash, and the tax bill is the same.' },
      ev: 'Every future cash flow is the same as before.',
      equity: 'The cash that will reach shareholders is the same as before.',
      price: 'Net income is lower and cash flow is not, so each share is worth the same.',
      say: 'Neither one changes. Depreciation uses no cash and the tax return is the same, so every future cash flow is the same. EBITDA does not move either, because depreciation comes below it. Net income falls while the price holds, so the P/E goes up. If someone values the company on its earnings, remind them that only the accounting changed.',
      practice: 'In practice, if the tax return changed too, the company would pay less tax now and more later. Having the cash sooner is worth a little, and both values would rise by that.',
      slips: [{ line: 'ev', value: -n, note: 'You took off a year of extra depreciation. No cash leaves, so the business is worth the same.' }, { line: 'equity', value: -n, note: 'Net income is lower and the cash is the same. Investors pay for the cash.' }],
    }),
  },
  {
    id: 'lawsuit', name: 'Loses a lawsuit and pays up', level: 2, inputs: [amount('Amount paid', 40, 10, 200, 10), TAXED],
    ask: (v) => `A company loses a lawsuit that nobody saw coming and pays ${$(v.amount)} in cash. It can deduct the payment, and its tax rate is ${pct(v.tax)}.`,
    tell: ({ amount: n, tax: t }) => {
      const x = $(n), saved = $(n * t), net = $(n * (1 - t));
      return {
        items: { cash: -n * (1 - t) },
        ev: 'The bill comes once. The business will earn what it was going to earn.',
        equity: `The company pays ${x} and saves ${saved} of tax, so shareholders are ${net} poorer.`,
        price: `Shareholders lost ${net} and the number of shares is the same, so each share is worth less.`,
        say: `Equity value falls by ${net} and enterprise value stays the same. The company pays ${x} and the deduction saves ${saved} of tax, so cash falls by ${net}. It happens once, and the business will earn what it was going to earn. Equity value is lower and there is less cash to take off, so you arrive at the same enterprise value.`,
        practice: 'In practice a case can say something about the business, like a product that has to be pulled. Then future cash flows fall and enterprise value falls too. If investors expected the bill, the price already had it.',
        slips: [{ line: 'equity', value: -n, note: `You left out the tax. The payment is deductible, so it saves ${saved}.` }, { line: 'ev', value: -n * (1 - t), note: 'You treated it as a change in the business. It is paid once, out of cash, and cash is outside the business.' }],
      };
    },
  },
  {
    id: 'fine-owed', name: 'Agrees to a fine it will pay later', level: 3, skill: 'ev.other', inputs: [amount('Fine', 40, 10, 200, 10)],
    ask: (v) => `A company agrees to pay ${a($(v.amount))} fine next year. It cannot deduct the fine, and investors did not expect it.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { owed: n }, still: { cash: 'The fine is due next year, so no cash has left yet.' },
        ev: 'The fine comes once. The business will earn what it was going to earn.',
        equity: `The company owes ${x} that it did not owe yesterday, and that comes before shareholders.`,
        price: `Shareholders lost ${x} and the number of shares is the same, so each share is worth less.`,
        say: `Equity value falls by ${x} and enterprise value stays the same. No cash has moved yet, but the company owes ${x} and shareholders will bear it. Treat the fine like debt: it goes on top on the way to enterprise value, which makes up for the lower equity value. The business itself will earn what it was going to earn.`,
        practice: 'In practice people call this a debt-like item. In a sale the buyer takes it off the price, and the two sides argue over what else belongs on that list.',
        slips: [{ line: 'equity', value: 0, note: `No cash has moved, so this is tempting. The company still owes ${x}, and investors know it.` }],
      };
    },
  },
  {
    id: 'tax-refund', name: 'Gets a one-off tax refund', level: 2, inputs: [amount('Refund', 30, 10, 200, 10)],
    ask: (v) => `A company gets a one-off tax refund of ${$(v.amount)} that nobody expected.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { cash: n },
        ev: 'The refund comes once. The business will earn what it was going to earn.',
        equity: `The company has ${x} more cash, and it belongs to shareholders.`,
        price: `Shareholders gained ${x} and the number of shares is the same, so each share is worth more.`,
        say: `Equity value goes up by ${x} and enterprise value stays the same. The cash belongs to shareholders, so the shares are worth ${x} more in total. It comes once and says nothing about what the business will earn, so it comes off with the rest of the cash on the way to enterprise value. Savings that came back every year would be different, because those are part of the business.`,
        practice: 'In practice ask what the refund was for. If it means a lower tax bill every year, future cash flows rise and both values go up.',
        slips: [{ line: 'equity', value: 0, note: 'The company has more cash and owes nothing for it, so shareholders are richer.' }],
      };
    },
  },
  {
    id: 'fire', name: 'Loses an uninsured building in a fire', level: 2, inputs: [amount('What the building was worth', 50, 10, 300, 10)],
    ask: (v) => `A fire destroys a warehouse worth ${$(v.amount)}. It was not insured.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        business: -n, still: { cash: 'Nobody has been paid anything yet.', debt: 'Lenders are owed what they were owed.' },
        ev: `The business has lost something worth ${x} that it was using.`,
        equity: 'Lenders are owed the same, so shareholders bear the whole loss.',
        price: `Shareholders lost ${x} and the number of shares is the same, so each share is worth less.`,
        say: `Both fall by ${x}. The business has lost something it was using, so it is worth less. Cash and debt are the same, so nothing changes in the bridge, and shareholders bear the whole loss. Compare it with a lawsuit bill. That is paid in cash, which is outside the business, so in that case only equity value falls.`,
        practice: 'In practice most companies are insured. The insurer’s cash makes up for the loss and equity value comes back. Enterprise value stays lower until the warehouse is rebuilt.',
        slips: [{ line: 'ev', value: 0, note: 'The building was part of the business, so the loss is in enterprise value too.' }, { line: 'equity', value: 0, note: 'Somebody has to bear the loss. Lenders are owed the same, so it is the shareholders.' }],
      };
    },
  },
  {
    id: 'pension-gap', name: 'The gap in its pension plan grows', level: 3, skill: 'ev.other', inputs: [amount('Bigger gap', 40, 10, 200, 10)],
    ask: (v) => `Markets fall, and a company’s pension plan is now ${$(v.amount)} further short of what it has promised its retirees.`,
    tell: ({ amount: n }) => {
      const x = $(n);
      return {
        items: { pension: n }, still: { cash: 'The company will pay into the plan over the coming years.' },
        ev: 'The business will earn what it was going to earn. Only what is owed changed.',
        equity: `The company owes its retirees ${x} more, and that comes before shareholders.`,
        price: `Shareholders lost ${x} and the number of shares is the same, so each share is worth less.`,
        say: `Equity value falls by ${x} and enterprise value stays the same. The company has promised retirees money it has not set aside, and the gap is ${x} bigger than before. That works like ${x} more debt. It goes on top on the way to enterprise value, which makes up for the lower equity value. The business itself has not changed.`,
        practice: `In practice many bankers count the gap after tax, because paying into the plan is deductible. At a 25% tax rate ${a(x)} gap costs shareholders ${$(n * 0.75)}.`,
        slips: [{ line: 'equity', value: 0, note: `The company owes ${x} more than it did, even though no cash has moved.` }, { line: 'ev', value: -n, note: `You lowered equity value and left out the bigger pension gap. It goes on top like debt.` }],
      };
    },
  },
];

/** "What happens to enterprise value and equity value when..." On the day, at fair prices, and with nothing else going on. */
export const EV_MOVES: readonly MoveKind[] = ([
  ['Borrowing and repaying', BORROWING], ['Shares and payouts', SHARES], ['Spending and working capital', SPENDING],
  ['Buying and selling companies', DEALS], ['Stakes and other owners', OWNERS], ['News and bookkeeping', NEWS],
] as const).flatMap(([group, specs]) => specs.map((s) => ({ group, ...s }))).map(({ tell, ask, skill = 'ev.moves', financing = false, ...s }, i) => ({
  ...s, skill, financing, ask: (v) => `${ask(v)} ${TAILS[i % TAILS.length]}`, result: (v) => moveOf(tell(v)), slips: (v) => { const t = tell(v); return slipsOf(t, moveOf(t)); },
}));

const byId = new Map(EV_MOVES.map((m) => [m.id, m]));
export function moveById(id: string): MoveKind {
  const m = byId.get(id);
  need(m !== undefined, `There is no move called "${id}".`);
  return m;
}
/** Fresh numbers for a question, always on the dials’ steps, with a tax rate people really use. */
export const sampleMove = (m: MoveKind, rng: Rng): Values => Object.fromEntries(m.inputs.map((d) => [d.id, d.id === 'tax' ? rng.pick([0.2, 0.25, 0.3, 0.4]) : rng.step(d.min, d.max, d.step)]));

/** A company before and after, for a picture with dials. Give its shares, in millions, to see the price move too. */
export function applyMove({ equity, ...claims }: Claims & { equity: number }, m: Move, shares?: number): { before: Bridge; after: Bridge; price: { before: number; after: number } | null } {
  const then: Claims = { ...claims };
  for (const [id, x] of changed(m.items)) {
    const left = tidy((claims[id] ?? 0) + x);
    need(left >= 0, `This needs ${$(-x)} of ${CLAIMS[id].word}, and the company has ${$(claims[id] ?? 0)}.`);
    then[id] = left;
  }
  need(equity + m.equity >= 0, `This costs shareholders ${$(-m.equity)}, and the shares are worth ${$(equity)}.`);
  need(shares === undefined || shares > 0, 'The number of shares has to be above zero.');
  // New shares go out and old ones come back at the price after the news, so whoever holds one share keeps or loses the same as everyone else.
  return { before: bridge({ equity, ...claims }), after: bridge({ equity: equity + m.equity, ...then }), price: shares === undefined ? null : { before: equity / shares, after: (equity + m.equity - m.issued) / shares / m.split } };
}
