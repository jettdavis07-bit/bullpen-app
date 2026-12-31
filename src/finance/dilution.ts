/**
 * Diluted shares: everyone who owns stock at a given price, and everyone who would.
 * Options use the treasury stock method on all of them that are in the money. A convertible in the money counts as shares and comes out of debt; otherwise it stays debt.
 * Shares are in millions and strikes in dollars. Prices are zero or more, and there is at least some basic stock.
 */
import type { Rich } from '~/core/exercise';
import { list } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from './events/words';
import { allFinite, need, ps, sh, work, type Working } from './tvm';

export interface Tranche { count: number; strike: number }
export interface Convertible { principal: number; conversionPrice: number }
/** Everything that is stock or could become stock. `Capital` in `types.ts` fits as it is. */
export interface Stack { basicShares: number; options?: readonly Tranche[]; rsus?: number; convertibles?: readonly Convertible[] }

// ------------------------------------------------------------------------------------------------ the numbers alone

function used({ count, strike }: Tranche, price: number) {
  need(allFinite(count, strike) && count >= 0 && strike >= 0, 'Options need a count and a strike price of zero or more.');
  const inTheMoney = price > strike, paid = inTheMoney ? count * strike : 0, bought = inTheMoney ? paid / price : 0;
  return { count, strike, inTheMoney, paid, bought, added: inTheMoney ? count - bought : 0 };
}
function turned({ principal, conversionPrice }: Convertible, price: number) {
  need(allFinite(principal, conversionPrice) && principal >= 0 && conversionPrice > 0, 'A convertible needs an amount and a conversion price above zero.');
  const shares = principal / conversionPrice, inTheMoney = price > conversionPrice;
  return { principal, conversionPrice, shares, inTheMoney, added: inTheMoney ? shares : 0, debt: inTheMoney ? 0 : principal };
}
const checkPrice = (price: number): void => need(Number.isFinite(price) && price >= 0, 'A share price has to be zero or more.');
function checkStack(s: Stack): void {
  need(Number.isFinite(s.basicShares) && s.basicShares > 0, 'A company needs at least some basic shares.');
  need((s.rsus ?? 0) >= 0, 'The number of restricted shares cannot be below zero.');
}

export interface ShareCount {
  basic: number;
  options: number;
  rsus: number;
  convertibles: number;
  /** All of the above. */
  shares: number;
  /** Convertible debt that stays debt at this price. */
  convertibleDebt: number;
}
/** Diluted shares at a price, with no words. Quick enough for a table or a slider. */
export function countShares(stack: Stack, price: number): ShareCount {
  checkPrice(price);
  checkStack(stack);
  const basic = stack.basicShares, rsus = stack.rsus ?? 0, options = sum((stack.options ?? []).map((o) => used(o, price).added)), notes = (stack.convertibles ?? []).map((c) => turned(c, price));
  const convertibles = sum(notes.map((c) => c.added));
  return { basic, options, rsus, convertibles, shares: basic + options + rsus + convertibles, convertibleDebt: sum(notes.map((c) => c.debt)) };
}

/** Shares that count at any price, and what convertible holders are owed if they are paid back. */
const floorOf = (stack: Stack) => ({ shares: stack.basicShares + (stack.rsus ?? 0), owed: sum((stack.convertibles ?? []).map((c) => c.principal)) });

/** Everyone who comes in only above a price, the lowest first: what holders of options pay in, and the bond that holders of a convertible give up. */
const waiting = (stack: Stack) => [
  ...(stack.options ?? []).map((o) => ({ at: o.strike, shares: o.count, paid: o.count * o.strike, bond: 0 })),
  ...(stack.convertibles ?? []).map((c) => ({ at: c.conversionPrice, shares: c.principal / c.conversionPrice, paid: 0, bond: c.principal })),
].sort((x, y) => x.at - y.at);

/** The answer of `solvePrice` with no words. */
export function priceFor(stack: Stack, value: number): number {
  countShares(stack, 0); // checks the stack
  need(Number.isFinite(value), 'The value to divide has to be a number.');
  // While the price is above the next one, those holders come in with their money and their shares, and the price moves toward their strike.
  const { shares, owed } = floorOf(stack);
  let count = shares, money = value - owed;
  for (const w of waiting(stack)) {
    if (money / count <= w.at) break;
    count += w.shares;
    money += w.paid + w.bond;
  }
  return Math.max(0, money / count);
}

/**
 * The price at which the shares that count are worth `equity` together. This is the way in from a multiple of net income, which gives the value of the shares first.
 * A convertible leaves a jump there. At its conversion price the bond is worth as much as its shares, and a cent above that all of them count at once. A value inside the jump means that the price is the conversion price and that only part of the bond counts as shares. `splitAt` says how much.
 */
export function priceOfEquity(stack: Stack, equity: number): number {
  countShares(stack, 0); // checks the stack
  need(Number.isFinite(equity), 'The value of the shares has to be a number.');
  let count = floorOf(stack).shares, money = equity;
  for (const w of waiting(stack)) {
    const over = money - count * w.at; // what is left once everyone who is in already has that price for each share
    if (over <= 0) break;
    if (over <= w.bond) return w.at;
    count += w.shares;
    money += w.paid;
  }
  return Math.max(0, money / count);
}

export interface Split {
  shares: number;
  /** Convertible debt that stays debt. */
  convertibleDebt: number;
  /** Inside the jump of a convertible: how many of its shares count, and how many there are. */
  part: { counted: number; of: number } | null;
}
/** What counts as shares and what stays debt when all of the shares are worth `equity` at this price. The same as `countShares`, except inside the jump of a convertible (see `priceOfEquity`). */
export function splitAt(stack: Stack, price: number, equity: number): Split {
  const { shares, convertibleDebt } = countShares(stack, price), of = sum((stack.convertibles ?? []).map((c) => (c.conversionPrice === price ? c.principal / price : 0)));
  const over = of ? equity - price * shares : 0;
  return over > 1e-9 * equity ? { shares: equity / price, convertibleDebt: Math.max(0, convertibleDebt - over), part: { counted: over / price, of } } : { shares, convertibleDebt, part: null };
}

// ------------------------------------------------------------------------------------------------ with the reasons

export interface OptionRow extends Tranche {
  inTheMoney: boolean;
  /** What holders pay to use them. */
  paid: number;
  /** Shares the company could buy back with that money. */
  bought: number;
  /** New shares that are left. */
  added: number;
  why: Rich;
}
/** The treasury stock method, one line for each strike price. */
export function treasury(options: readonly Tranche[], price: number): { rows: OptionRow[]; added: number } {
  checkPrice(price);
  const rows = options.map((o): OptionRow => {
    const r = used(o, price);
    return { ...r, why: r.inTheMoney
      ? `The price of ${ps(price)} is above the ${ps(r.strike)} strike. Holders of ${sh(r.count)} options pay in ${$(r.paid)}, which buys back ${sh(r.bought)} shares at ${ps(price)}, so ${sh(r.added)} new shares are left.`
      : `The price of ${ps(price)} is no higher than the ${ps(r.strike)} strike, so nobody would use these options today.` };
  });
  return { rows, added: sum(rows.map((r) => r.added)) };
}

export interface ConvertibleRow extends Convertible {
  /** The shares it turns into, whether or not it does today. */
  shares: number;
  inTheMoney: boolean;
  added: number;
  /** What stays in debt. */
  debt: number;
  why: Rich;
}
/** Convertible debt, one line for each issue: shares when the price is above the conversion price, debt when it is not. */
export function converted(convertibles: readonly Convertible[], price: number): { rows: ConvertibleRow[]; added: number; debt: number } {
  checkPrice(price);
  const rows = convertibles.map((c): ConvertibleRow => {
    const r = turned(c, price);
    return { ...r, why: r.inTheMoney
      ? `The price of ${ps(price)} is above the ${ps(r.conversionPrice)} conversion price, so holders would rather have the ${sh(r.shares)} shares. The ${$(r.principal)} comes out of debt.`
      : `The price of ${ps(price)} is no higher than the ${ps(r.conversionPrice)} conversion price, so holders would rather be paid back. The ${$(r.principal)} stays in debt.` };
  });
  return { rows, added: sum(rows.map((r) => r.added)), debt: sum(rows.map((r) => r.debt)) };
}

export interface Diluted {
  price: number;
  count: ShareCount;
  shares: number;
  /** New shares as a part of basic ones. */
  dilution: number;
  equityValue: number;
  /** Convertible debt that stays debt at this price. It belongs in the bridge. */
  convertibleDebt: number;
  options: OptionRow[];
  convertibles: ConvertibleRow[];
  steps: Working[];
}
/** Everyone together at one price, explained. */
export function diluted(stack: Stack, price: number): Diluted {
  const count = countShares(stack, price), { basic, rsus, shares } = count, options = treasury(stack.options ?? [], price).rows, notes = converted(stack.convertibles ?? [], price).rows;
  const equityValue = shares * price, parts = [basic, count.options, rsus, count.convertibles].filter((x, i) => i === 0 || x > 0);
  const steps = [
    work('Basic shares', basic, 'shares', `Start with the ${sh(basic)} shares that exist today.`),
    ...options.map((r) => work(`Options at ${ps(r.strike)}`, r.added, 'shares', r.why, r.inTheMoney ? `${sh(r.count)} - ${sh(r.count)} * ${ps(r.strike)} / ${ps(price)} = ${sh(r.added)}` : undefined)),
    ...(rsus ? [work('Restricted stock', rsus, 'shares', `Restricted stock costs its holders nothing, so all ${sh(rsus)} shares count.`)] : []),
    ...notes.map((r) => work(`Convertible at ${ps(r.conversionPrice)}`, r.added, 'shares', r.why, r.inTheMoney ? `${$(r.principal)} / ${ps(r.conversionPrice)} = ${sh(r.shares)}` : undefined)),
    work('Diluted shares', shares, 'shares', parts.length > 1 ? 'Add them up.' : 'Nothing else counts at this price.', parts.length > 1 ? `${parts.map(sh).join(' + ')} = ${sh(shares)}` : undefined),
    work('Equity value', equityValue, 'usdm', 'Multiply by the price.', `${sh(shares)} * ${ps(price)} = ${$(equityValue)}`),
  ];
  return { price, count, shares, dilution: shares / basic - 1, equityValue, convertibleDebt: count.convertibleDebt, options, convertibles: notes, steps };
}

export interface Offer {
  price: number;
  /** At the market price, and at the offer. */
  before: Diluted;
  at: Diluted;
  /** Shares that only count because the offer is higher. */
  extraShares: number;
  /** How much more all of the stock costs than it did in the market. */
  premiumPaid: number;
  steps: Working[];
}
/** What a buyer pays for all of the stock at a premium. More options and convertibles count at the higher price. */
export function atOffer(stack: Stack, marketPrice: number, premium: number): Offer {
  need(marketPrice > 0, 'A premium needs a market price above zero to start from.');
  need(premium > -1, 'An offer cannot be for less than nothing.');
  const price = marketPrice * (1 + premium), before = diluted(stack, marketPrice), at = diluted(stack, price), extraShares = at.shares - before.shares;
  const options = at.options.filter((o, i) => o.inTheMoney && !before.options[i].inTheMoney), notes = at.convertibles.filter((c, i) => c.inTheMoney && !before.convertibles[i].inTheMoney);
  // Two groups at one price are named once
  const newly = [...new Set([...options.map((o) => `the options at ${ps(o.strike)}`), ...notes.map((c) => `the ${notes.filter((d) => d.conversionPrice === c.conversionPrice).length > 1 ? 'convertibles' : 'convertible'} at ${ps(c.conversionPrice)}`)])];
  const steps = [
    work('Offer price', price, 'ps', premium === 0 ? 'The offer is the market price.' : `The offer is ${pct(Math.abs(premium))} ${premium > 0 ? 'above' : 'below'} ${ps(marketPrice)}.`, `${ps(marketPrice)} * (1 ${premium < 0 ? '-' : '+'} ${pct(Math.abs(premium))}) = ${ps(price)}`),
    work('Shares at the offer', at.shares, 'shares', extraShares > 1e-9
      ? `Count the shares again at the offer. There are ${sh(extraShares)} more than at the market price, because ${newly.length ? `${list(newly)} ${options.length || notes.length > 1 ? 'are' : 'is'} now in the money${before.options.some((o) => o.bought > 0) ? ', and the money from the other options buys back fewer shares' : ''}` : 'the option money buys back fewer shares'}.`
      : `Count the shares again at the offer. There are ${extraShares < -1e-9 ? `${sh(-extraShares)} fewer than` : 'as many as'} at the market price.`),
    work('Price for all the stock', at.equityValue, 'usdm', 'Multiply the offer by every share that counts at the offer.', `${ps(price)} * ${sh(at.shares)} = ${$(at.equityValue)}`),
  ];
  return { price, before, at, extraShares, premiumPaid: at.equityValue - before.equityValue, steps };
}

export interface Solved {
  /** Zero when nothing is left for the shares. */
  price: number;
  diluted: Diluted;
  /** The way a spreadsheet gets there: guess a price, count the shares, divide, and use the answer as the next guess. */
  rounds: { price: number; shares: number }[];
  steps: Working[];
}
/**
 * The share price when the number of shares depends on the price.
 * `value` is everything left for common shareholders and for holders of the convertibles in the stack: enterprise value plus cash, less every other claim.
 * With no convertibles that is simply equity value.
 */
export function solvePrice(stack: Stack, value: number): Solved {
  const price = priceFor(stack, value), at = diluted(stack, price), start = floorOf(stack), still = at.convertibleDebt, left = value - still;
  const rounds: Solved['rounds'] = [];
  for (let guess = Math.max(0, (value - start.owed) / start.shares), i = 0; i < 25; i++) {
    const c = countShares(stack, guess), next = Math.max(0, (value - c.convertibleDebt) / c.shares);
    rounds.push({ price: guess, shares: c.shares });
    if (Math.abs(next - guess) < 0.005) break;
    guess = next;
  }
  const more = at.shares > start.shares;
  const steps = price === 0 ? [work('Price per share', 0, 'ps', 'Nothing is left for the shares once everyone ahead of them has been paid.')] : [
    ...(still ? [work('Left for the shares', left, 'usdm', `At the final price, holders of ${$(still)} of convertible debt would rather be paid back, so it comes off like any other debt.`, `${$(value)} - ${$(still)} = ${$(left)}`)] : []),
    ...(more ? [
      work('First guess', rounds[0].price, 'ps', `Start with only the shares that count at any price${start.owed ? `, and take off all ${$(start.owed)} of convertible debt` : ''}.`, `${$(value - start.owed)} / ${sh(start.shares)} = ${ps(rounds[0].price)}`),
      work('Diluted shares', at.shares, 'shares', `More shares count at that price, which lowers it, which changes the count again. It settles at ${ps(price)}, where ${sh(at.shares)} shares count.`),
    ] : []),
    work('Price per share', price, 'ps', more ? 'Divide what is left by those shares.' : stack.rsus ? 'Only the basic and the restricted shares count at this price, so divide by those.' : 'Nothing dilutes at this price, so divide by the shares there are.', `${$(left)} / ${sh(at.shares)} = ${ps(price)}`),
  ];
  return { price, diluted: at, rounds, steps };
}

/** How the share count grows with the price, for a chart, and the prices where something new starts to count. */
export function dilutionCurve(stack: Stack, from: number, to: number, points = 41): { points: (ShareCount & { price: number })[]; turns: { price: number; why: Rich }[] } {
  need(from >= 0 && to > from && points >= 2, 'A curve needs a low price, a higher one, and at least two points.');
  // One turn for each price, whoever comes in there. Nobody comes in with nothing.
  const options = (stack.options ?? []).filter((o) => o.count > 0), notes = (stack.convertibles ?? []).filter((c) => c.principal > 0), prices = [...new Set([...options.map((o) => o.strike), ...notes.map((c) => c.conversionPrice)])];
  const turns = prices.filter((price) => price >= from && price <= to).sort((x, y) => x - y).map((price) => {
    const count = sum(options.map((o) => (o.strike === price ? o.count : 0))), here = notes.filter((c) => c.conversionPrice === price), owed = sum(here.map((c) => c.principal));
    const what = [...(count ? [`${sh(count)} options start to count`] : []), ...(owed ? [`the ${here.length > 1 ? 'convertibles turn' : 'convertible turns'} from ${$(owed)} of debt into ${sh(owed / price)} shares`] : [])];
    return { price, why: `Above ${ps(price)}, ${what.join(', and ')}.` };
  });
  return { points: Array.from({ length: points }, (_, i) => { const price = from + ((to - from) * i) / (points - 1); return { price, ...countShares(stack, price) }; }), turns };
}
