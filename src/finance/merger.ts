/**
 * Mergers: does a deal raise or lower the buyer’s earnings per share, why, and what would have to change. `runMerger` works out every line,
 * the quick rules say the same in one comparison when nothing complicated is going on, and the solvers turn the question around.
 * Money is in millions of dollars, shares in millions, prices in dollars a share. Year 1 is the first full year after the deal.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { list, say, type Unit } from '~/core/fmt';
import { clamp, range, roundTo, same, sum } from '~/core/num';
import { $, pct } from './events/words';
import { apart, some, toMarket } from './lbo/apart';
import { onlyNumbers, taxRates } from './lbo/sound';
import { inYear, type ByYear } from './lbo/types';
import { need, num, ps, sh, times, work, type Working } from './tvm';

export interface Side {
  /** What common shareholders earn, for every year or one for each. */
  netIncome: ByYear;
  /** Diluted. */
  shares: number;
  /** A share, before anybody knew about the deal. A private target has none. */
  price?: number;
  /** 25% unless you say. */
  taxRate?: number;
  cash?: number;
  debt?: number;
  /** For contribution and leverage. */
  revenue?: ByYear;
  ebitda?: ByYear;
}
export interface MergerInput {
  buyer: Side & { price: number };
  target: Side;
  /** For all the shares: a premium on the market price, a price for each, or a total. */
  offer: { premium: number } | { perShare: number } | { total: number };
  /** What the price is paid with, as shares of it that add up to 1. */
  mix: { cash?: number; debt?: number; stock?: number };
  /** What the buyer’s cash was earning, and what new debt costs, before tax. */
  cashRate?: number;
  debtRate?: number;
  /** Paid out of the buyer’s cash. `deal` is dollars for bankers and lawyers. `financing` is a share of the new debt, spread over `term` years. */
  fees?: { deal?: number; financing?: number; term?: number };
  /** Before tax. `reached` is how much of it is there in each year: [0.5, 1] is half in year 1 and all of it from year 2. */
  synergies?: { yearly: number; reached?: readonly number[] };
  /** What the target’s assets are worth above their book value, and how long they last. Goodwill is not amortized, so it never shows up here. */
  writeUps?: { intangibles?: number; years?: number; ppe?: number; ppeYears?: number };
  /** The target’s debt is repaid with new debt. `rate` is what it was costing. Left out: it stays in place. */
  refinance?: { rate: number };
  /** Three unless you say. */
  years?: number;
}

export type MergerLineId = 'buyer' | 'target' | 'synergies' | 'cash' | 'debt' | 'financing' | 'amortization' | 'depreciation' | 'refinance';
/** One thing that goes into the combined net income, after tax. Plus raises it. */
export interface MergerLine { id: MergerLineId; label: string; before: number; after: number }
export interface MergerYear {
  year: number;
  lines: MergerLine[];
  netIncome: number;
  eps: number;
  /** The buyer’s EPS without the deal. */
  alone: number;
  /** In dollars a share, and as a share of EPS without the deal. Null when the buyer makes no money, because a percentage of a loss means nothing. */
  accretion: number;
  percent: number | null;
  /** EPS before the amortization of what was bought, and how much that adds. */
  cashEps: number;
  cashPercent: number | null;
  /** Debt over EBITDA, for both companies together. Null when EBITDA is not given. */
  leverage: number | null;
}
export interface MergerResult {
  input: MergerInput;
  price: { perShare: number; /** Null for a private target. */ premium: number | null; /** For all the shares. */ equity: number; /** With the target’s debt, less its cash. */ ev: number; /** Over the target’s net income in year 1. Null when there is none. */ pe: number | null };
  buyerPe: number | null;
  funding: { cash: number; debt: number; stock: number; newShares: number; /** Buyer shares for each target share, and the cash that goes with them. */ exchangeRatio: number; cashPerShare: number; fees: number; refinanced: number };
  shares: number;
  ownership: { buyer: number; target: number };
  /** Both companies the day after. */
  after: { cash: number; debt: number };
  years: MergerYear[];
}

const rateOf = (s: Side): number => s.taxRate ?? 0.25;
/** A part of the price, or a premium. What is left of 1 - 0.7 - 0.3 in binary is nothing at all. */
const portion = (x = 0): number => (Math.abs(x) < 1e-9 ? 0 : x), isPart = (x: number): boolean => x >= 0 && x <= 1 + 1e-9;
const ratio = (top: number, bottom: number): number | null => (bottom > 0 ? top / bottom : null);
/** An exchange ratio inside a sentence, to four decimals as they are quoted: "0.625 of a buyer share", "1.25 buyer shares". */
export const buyerShares = (exchange: number): string => (roundTo(exchange, 4) === 1 ? 'one buyer share' : `${num(exchange, 4)} ${exchange < 1 ? 'of a buyer share' : 'buyer shares'}`);

/** Money whose cost nobody gave would look free, so ask. Fees are paid from cash too. */
function rated(input: MergerInput, cash: number, debt: number): void {
  need(input.cashRate !== undefined || cash === 0, 'Say what the buyer’s cash was earning, because that is what using it costs.');
  need(input.debtRate !== undefined || debt === 0, 'Say what the new debt costs.');
}
function offered({ target, offer }: MergerInput): number {
  if ('total' in offer) return offer.total / target.shares;
  if ('perShare' in offer) return offer.perShare;
  need(target.price !== undefined, 'A premium needs a market price to go on top of. For a private target, give a price.');
  return target.price * (1 + offer.premium);
}

/** The whole deal, year by year. One-off costs, such as the bankers’ fee, use up cash and stay out of EPS, which is how accretion is quoted. */
export function runMerger(input: MergerInput): MergerResult {
  const { buyer, target, fees = {}, synergies, writeUps = {}, refinance } = input, mix = { cash: portion(input.mix.cash), debt: portion(input.mix.debt), stock: portion(input.mix.stock) }, perShare = offered(input), equity = perShare * target.shares;
  onlyNumbers(input);
  need(buyer.shares > 0 && target.shares > 0 && buyer.price > 0, 'Both companies need shares, and the buyer needs a share price.');
  need(Number.isFinite(equity) && equity > 0, 'The price has to be above zero.');
  need([mix.cash, mix.debt, mix.stock].every(isPart) && same(mix.cash + mix.debt + mix.stock, 1), 'Cash, debt and stock have to add up to the whole price.');
  const cash = mix.cash * equity, debt = mix.debt * equity, stock = mix.stock * equity, refinanced = refinance ? target.debt ?? 0 : 0, until = input.years ?? 3;
  need(Number.isInteger(until) && until >= 1 && until <= 30, 'A plan can run from 1 to 30 years.');
  taxRates(rateOf(buyer), rateOf(target));
  need([fees.deal, fees.financing, input.cashRate, input.debtRate, refinance?.rate].every((x) => (x ?? 0) >= 0), 'Fees and interest rates have to be zero or more.');
  need([buyer.cash, buyer.debt, target.cash, target.debt].every((x) => (x ?? 0) >= 0), 'Cash and debt have to be zero or more.');
  need([fees.term ?? 7, writeUps.years ?? 10, writeUps.ppeYears ?? 10].every((n) => n > 0), 'Say over how many years the fees and the write-ups are spread.');
  const financing = (fees.financing ?? 0) * (debt + refinanced), paid = (fees.deal ?? 0) + financing;
  rated(input, cash + paid, debt + refinanced);
  const term = fees.term ?? 7, newShares = stock / buyer.price, shares = buyer.shares + newShares, tax = rateOf(buyer), own = rateOf(target);
  const cashRate = input.cashRate ?? 0, debtRate = input.debtRate ?? 0, { intangibles = 0, years: life = 10, ppe = 0, ppeYears = 10 } = writeUps, after = { cash: (buyer.cash ?? 0) + (target.cash ?? 0) - cash - paid, debt: (buyer.debt ?? 0) + (target.debt ?? 0) + debt };
  const spread = (amount: number, over: number, year: number): number => (amount / over) * Math.min(1, Math.max(0, over - year + 1));

  const years = range(until, 1).map((year): MergerYear => {
    const mine = inYear(buyer.netIncome, year), theirs = inYear(target.netIncome, year), all: [MergerLineId, string, number, number][] = [
      ['buyer', 'Buyer’s net income', mine, mine], ['target', 'Target’s net income', theirs, theirs],
      ...([
        ['synergies', 'Synergies', (synergies?.yearly ?? 0) * inYear(synergies?.reached, year, 1), tax], ['cash', 'Interest lost on cash', -(cash + paid) * cashRate, tax], ['debt', 'Interest on new debt', -debt * debtRate, tax],
        ['financing', 'Financing fees', -spread(financing, term, year), tax], ['amortization', 'Amortization of new intangibles', -spread(intangibles, life, year), own], ['depreciation', 'Extra depreciation', -spread(ppe, ppeYears, year), own],
      ] as [MergerLineId, string, number, number][]).map(([id, label, x, t]): [MergerLineId, string, number, number] => [id, label, x, x * (1 - t)]),
      ['refinance', 'Target’s debt at a new rate', refinanced * ((refinance?.rate ?? 0) - debtRate), refinanced * ((refinance?.rate ?? 0) * (1 - own) - debtRate * (1 - tax))],
    ];
    const lines = all.filter(([id, , before, net]) => id === 'buyer' || id === 'target' || before !== 0 || net !== 0).map(([id, label, before, net]) => ({ id, label, before, after: net }));
    const netIncome = sum(lines.map((l) => l.after)), eps = netIncome / shares, alone = mine / buyer.shares, cashEps = eps + (spread(intangibles, life, year) * (1 - own)) / shares, part = (x: number) => (alone > 0 ? (x - alone) / alone : null);
    const ebitda = buyer.ebitda === undefined || target.ebitda === undefined ? null : inYear(buyer.ebitda, year) + inYear(target.ebitda, year);
    return { year, lines, netIncome, eps, alone, accretion: eps - alone, percent: part(eps), cashEps, cashPercent: part(cashEps), leverage: ebitda === null ? null : ratio(after.debt, ebitda) };
  });
  const first = years[0];
  return {
    input, price: { perShare, premium: target.price ? portion(perShare / target.price - 1) : null, equity, ev: equity + (target.debt ?? 0) - (target.cash ?? 0), pe: ratio(equity, first.lines[1].after) }, buyerPe: ratio(buyer.price, first.alone),
    funding: { cash, debt, stock, newShares, exchangeRatio: newShares / target.shares, cashPerShare: (cash + debt) / target.shares, fees: paid, refinanced }, shares, ownership: { buyer: buyer.shares / shares, target: newShares / shares }, after, years,
  };
}

// ------------------------------------------------------------------------------------------------ in words

/** "$2.10", or "$2.003" with three decimals. */
const eps = (x: number, digits: number): string => { const r = roundTo(x, digits); return `${r < 0 ? '-' : ''}$${Math.abs(r).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits })}`; };
/** The change in EPS as a reader gets it from the two numbers in print, and the decimals that takes: three when whole cents are off by a cent, or by more than a tenth of the change. */
function inPrint({ eps: now, alone, accretion }: MergerYear): { digits: number; change: number } {
  const between = (digits: number): number => roundTo(roundTo(now, digits) - roundTo(alone, digits), digits), cents = between(2), digits = cents === roundTo(accretion, 2) && Math.abs(cents - accretion) <= 0.1 * Math.abs(accretion) ? 2 : 3;
  return { digits, change: Math.abs(between(digits)) };
}
/** "EPS goes from $2.00 to $2.12 in year 1, up $0.12, so the deal is 6% accretive." */
export function verdict(r: MergerResult, year = 1): Rich {
  const y = r.years[year - 1], up = y.accretion > 0, { digits, change } = inPrint(y);
  if (Math.abs(y.accretion) <= 1e-9 * Math.max(1, Math.abs(y.alone))) return `EPS stays at ${eps(y.alone, 2)} in year ${year}, so the deal breaks even.`;
  const size = Math.abs(y.percent ?? 0), part = y.percent === null ? '' : `${size < 5e-5 ? 'less than 0.01%' : pct(roundTo(size, size < 0.001 ? 4 : 3))} `;
  const moves = change === 0 ? `EPS goes ${up ? 'up' : 'down'} from ${eps(y.alone, 2)} by less than a tenth of a cent in year ${year}` : `EPS goes from ${eps(y.alone, digits)} to ${eps(y.eps, digits)} in year ${year}, ${up ? 'up' : 'down'} ${eps(change, digits)}`;
  return `${moves}, so the deal is ${part}${call(up)}.`;
}

/** Every step from the offer to accretion, for one year. */
export function mergerSteps(r: MergerResult, year = 1): Working[] {
  const { input, price, funding, shares } = r, { buyer, target } = input, y = r.years[year - 1], line = (id: MergerLineId) => y.lines.find((l) => l.id === id), tax = rateOf(buyer), own = rateOf(target), kept = (t: number): string => (t ? ` After tax at ${pct(t)} that is ` : ' With no tax that is ');
  const paidWith = ([[funding.cash, 'cash on hand'], [funding.debt, 'new debt'], [funding.stock, 'new shares']] as [number, string][]).filter(([x]) => x > 0).map(([x, what]) => `${$(x)} of ${what}`);
  /** `up` says whether it raises net income: synergies usually do, and what is written up does not. */
  const one = (id: MergerLineId, words: (before: string, after: string, up: boolean) => Rich): Working[] => { const l = line(id); return l ? [work(l.label, l.after, 'usdm', words($(Math.abs(l.before)), $(Math.abs(l.after)), l.before > 0))] : []; };
  /** Why the same interest costs one company more than the other after tax. */
  const deducts = same(own, tax) ? '' : !own ? ` The target paid no tax, so its interest saved it none. The buyer deducts it at ${pct(tax)}.` : !tax ? ` The target deducted the interest at a tax rate of ${pct(own)}. The buyer pays no tax, so it has nothing to deduct it from.` : ` The target deducted the interest at a tax rate of ${pct(own)}, and the buyer deducts it at ${pct(tax)}.`;
  const { intangibles = 0, years: life = 10, ppe = 0, ppeYears = 10 } = input.writeUps ?? {}, reached = inYear(input.synergies?.reached, year, 1), parts = y.lines.map((l, i) => (i === 0 ? $(l.after) : `${l.after < 0 ? '-' : '+'} ${$(Math.abs(l.after))}`)).join(' ');
  return [
    ...(price.premium !== null && target.price !== undefined ? [work('Offer per share', price.perShare, 'ps', price.premium >= 0 ? `The target trades at ${ps(target.price)}. With a premium of ${pct(roundTo(price.premium, 3))}, the offer is ${ps(price.perShare)}.` : `The target trades at ${ps(target.price)}, and the offer of ${ps(price.perShare)} is below that.`, `${ps(target.price)} * (1 ${price.premium < 0 ? '-' : '+'} ${pct(roundTo(Math.abs(price.premium), 3))}) = ${ps(price.perShare)}`)] : []),
    work('Price', price.equity, 'usdm', `${sh(target.shares)} shares at ${ps(price.perShare)} cost ${$(price.equity)}${price.pe === null ? '. The target makes no profit, so there is no P/E to compare' : `, which is ${times(roundTo(price.pe, 1))} earnings`}.`, `${sh(target.shares)} * ${ps(price.perShare)} = ${$(price.equity)}`),
    work('How it is paid', price.equity, 'usdm', `The buyer pays with ${list(paidWith)}.`),
    ...(funding.newShares > 0 ? [work('New shares', funding.newShares, 'shares', `At the buyer’s price of ${ps(buyer.price)}, ${$(funding.stock)} is ${sh(funding.newShares)} new shares. Each target share gets ${buyerShares(funding.exchangeRatio)}${funding.cashPerShare > 0 ? ` and ${ps(funding.cashPerShare)} in cash` : ''}.`, `${$(funding.stock)} // ${ps(buyer.price)} = ${sh(funding.newShares)}`)] : []),
    ...one('synergies', (b, a, up) => `${up ? `Synergies of ${b}${reached < 1 ? `, ${pct(reached)} of the full amount,` : ''} come in this year.` : `Together the two companies make ${b} less this year than they would apart.`}${kept(tax)}${a}.`),
    ...one('cash', (b, a) => `The ${$(funding.cash + funding.fees)} of cash spent${funding.fees > 0 ? ', fees included,' : ''} was earning ${pct(input.cashRate ?? 0)}, so ${b} of interest is gone.${kept(tax)}${a}.`),
    ...one('debt', (b, a) => `${$(funding.debt)} of new debt at ${pct(input.debtRate ?? 0)} costs ${b} a year.${kept(tax)}${a}.`),
    ...one('financing', (b, a) => `Fees for raising the debt are spread over ${say(input.fees?.term ?? 7, 'years')}, ${b} of them this year.${kept(tax)}${a}.`),
    ...one('amortization', (b, a, up) => `${up ? `The target’s intangibles are written down by ${$(-intangibles)}` : `The deal puts ${$(intangibles)} of intangibles on the books`}. Spread over ${say(life, 'years')}, that is ${b} ${up ? 'less' : 'of'} amortization this year.${kept(own)}${a}.`),
    ...one('depreciation', (b, a, up) => `PP&E is written ${up ? 'down' : 'up'} by ${$(Math.abs(ppe))}. Spread over ${say(ppeYears, 'years')}, that is ${b} ${up ? 'less' : 'more'} depreciation this year.${kept(own)}${a}.`),
    ...one('refinance', (_, a) => `The target’s ${$(funding.refinanced)} of debt is replaced at ${pct(input.debtRate ?? 0)}, ${same(input.debtRate ?? 0, input.refinance?.rate ?? 0) ? 'the rate it had' : `after costing ${pct(input.refinance?.rate ?? 0)}`}.${deducts} ${own || tax ? 'After tax that' : 'That'} ${some(line('refinance')!.after) === 'nothing' ? 'makes no difference' : line('refinance')!.after > 0 ? `saves ${a} a year` : `costs ${a} more a year`}.`),
    work('Net income together', y.netIncome, 'usdm', `Add the two companies’ net income and everything that changes. That comes to ${some(y.netIncome)}.`, `${parts} = ${$(y.netIncome)}`),
    work('Shares', shares, 'shares', funding.newShares > 0 ? `The buyer had ${sh(buyer.shares)} shares and issues ${sh(funding.newShares)} more.` : `No new shares are issued, so there are still ${sh(shares)}.`, funding.newShares > 0 ? `${sh(buyer.shares)} + ${sh(funding.newShares)} = ${sh(shares)}` : undefined),
    work('EPS', y.eps, 'ps', `Spread over ${sh(shares)} shares, that is ${eps(y.eps, inPrint(y).digits)} each.`, `${$(y.netIncome)} // ${sh(shares)} = ${eps(y.eps, inPrint(y).digits)}`),
    work('Accretion', y.percent ?? y.accretion, y.percent === null ? 'ps' : 'pct', verdict(r, year)),
  ];
}

// ------------------------------------------------------------------------------------------------ the quick rules

export type RuleId = 'pe' | 'yield' | 'blend';
export interface RuleAnswer {
  /** The two numbers being compared. */
  target: number | null;
  against: number | null;
  /** Null when the rule cannot tell. */
  accretive: boolean | null;
  say: Rich;
}
export interface QuickRule { id: RuleId; name: string; rule: Rich; /** Why it is true. */ proof: Rich; /** When it holds. */ when: Rich; test(input: MergerInput): RuleAnswer }

/** The target’s earnings for each dollar paid, and what a dollar of each kind of money costs in earnings, all after tax. A kind that the deal does not use costs nothing when nobody gave its rate. */
export function yields(input: MergerInput): { target: number; cash: number; debt: number; stock: number; blend: number } {
  onlyNumbers(input); rated(input, portion(input.mix.cash), portion(input.mix.debt));
  const price = offered(input) * input.target.shares, keep = 1 - rateOf(input.buyer), { cash: wc = 0, debt: wd = 0, stock: ws = 0 } = input.mix;
  const cash = (input.cashRate ?? 0) * keep, debt = (input.debtRate ?? 0) * keep, stock = inYear(input.buyer.netIncome, 1) / input.buyer.shares / input.buyer.price;
  return { target: inYear(input.target.netIncome, 1) / price, cash, debt, stock, blend: wc * cash + wd * debt + ws * stock };
}
const KINDS = ['cash', 'debt', 'stock'] as const, usedIn = (input: MergerInput) => KINDS.filter((k) => portion(input.mix[k]) > 0);
const call = (up: boolean): string => (up ? 'accretive' : 'dilutive'), compare = (a: number, b: number): boolean | null => (same(a, b, 1e-12) ? null : a > b);
const fine = (x: number): string => pct(roundTo(x, 4));

const NOTHING_ELSE = 'no synergies, no write-ups and no fees, and the target’s debt stays as it is';
/** What people do in their heads. Each one is exact as long as nothing else changes: no synergies, no write-ups, no fees, the target’s debt left alone, and no loss at either company. */
export const QUICK_RULES: readonly QuickRule[] = [
  {
    id: 'pe', name: 'Compare the P/Es', rule: 'An all-stock deal is accretive when the buyer’s P/E is higher than the P/E it pays.',
    proof: 'At a P/E of 20, each dollar of the buyer’s stock earns 5 cents, so new holders need 5 cents a dollar to get the same EPS as the old ones. A target bought at 10 times earnings brings in 10 cents for each dollar of stock issued. The other 5 cents are extra for everybody, so EPS goes up.',
    when: `All stock, both companies make money, and nothing else changes: ${NOTHING_ELSE}.`,
    test: (input) => {
      onlyNumbers(input);
      const { target, stock } = yields({ ...input, mix: { stock: 1 } }), paid = target > 0 ? 1 / target : null, mine = stock > 0 ? 1 / stock : null;
      if (paid === null || mine === null) return { target: paid, against: mine, accretive: null, say: 'One of the companies makes no money, so its P/E means nothing. Compare earnings with the price in place of the P/Es.' };
      const accretive = compare(mine, paid), show = apart(mine, paid, (x) => times(roundTo(x, 2)), 'x');
      return { target: paid, against: mine, accretive, say: accretive === null ? `Both P/Es are ${show(paid)}, so EPS does not move.` : `The buyer trades at ${show(mine)} and pays ${show(paid)}, so an all-stock deal is ${call(accretive)}.` };
    },
  },
  {
    id: 'yield', name: 'Compare the yield with the cost', rule: 'A deal is accretive when the target earns more on its price than the money costs after tax.',
    proof: 'Turn the P/E paid upside down and you have what the target earns on each dollar of the price. Cash costs the interest it was earning, debt costs its interest, both after tax, and stock costs the buyer’s own earnings yield. If the target earns more than that, something is left over for the buyer’s shareholders.',
    when: `It settles the question when one kind of money is used, or when the target’s yield is not between the costs of the kinds that are. Nothing else may change: ${NOTHING_ELSE}.`,
    test: (input) => {
      const y = yields(input), used = usedIn(input), costs = used.map((k) => y[k]), highest = Math.max(...costs), lowest = Math.min(...costs), one = same(highest, lowest, 1e-12), top = compare(y.target, highest), bottom = compare(y.target, lowest);
      // Kinds of money that cost different amounts have an average strictly between the two ends, so a yield at one end settles it as well
      const accretive = one ? top : top !== false ? true : bottom !== true ? false : null, end = !one && (top === null || bottom === null), show = one ? apart(y.target, highest, fine, 'pct') : fine, each = list(used.map((k) => `${k} costs ${show(y[k])}`));
      return { target: y.target, against: one ? highest : null, accretive, say: `The target earns ${show(y.target)} on its price, and ${each} after tax. ${accretive === null ? (one ? 'They are the same, so EPS does not move.' : 'The yield is between the two ends, so it takes the weighted average to tell.') : end ? `Their average is ${accretive ? 'lower' : 'higher'} than what it earns, so the deal is ${call(accretive)}.` : `So the deal is ${call(accretive)}.`}` };
    },
  },
  {
    id: 'blend', name: 'Blend the costs', rule: 'With more than one kind of money, compare the target’s yield with the weighted average of their costs after tax.',
    proof: 'The target’s earnings first have to pay for the money: interest lost on cash, interest on debt, and for each new share as much as an old share earns. The weighted average is exactly that bill for one dollar of the price. If the target earns that much, old shareholders are where they started. Anything above it is extra for everybody.',
    when: `Any mix, as long as nothing else changes: ${NOTHING_ELSE}.`,
    test: (input) => {
      const y = yields(input), accretive = compare(y.target, y.blend), used = usedIn(input), show = apart(y.target, y.blend, fine, 'pct');
      return { target: y.target, against: y.blend, accretive, say: `${used.length > 1 ? `${list(used.map((k) => `${pct(roundTo(input.mix[k]!, 3))} ${k} at ${fine(y[k])}`))} average ${show(y.blend)}` : `The money costs ${show(y.blend)}`}, and the target earns ${show(y.target)} on its price. ${accretive === null ? 'They are the same, so EPS does not move.' : `So the deal is ${call(accretive)}.`}` };
    },
  },
];

/** A buyer at 20 times earnings, $2.00 a share, and a target it can have for 25% over its price. Every example below changes one thing about this. */
const usual = (over: Partial<MergerInput> = {}, target: Partial<Side> = {}): MergerInput => ({ buyer: { netIncome: 100, shares: 50, price: 40 }, target: { netIncome: 30, shares: 20, price: 20, ...target }, offer: { premium: 0.25 }, mix: { stock: 1 }, ...over });
export interface RuleBreaker { name: string; rule: RuleId; input: MergerInput; /** The year in which the model disagrees with the rule. */ year: number; say: Rich }
/** Deals where a quick rule says one thing and the full model another. Each one breaks an assumption the rule makes. */
export const RULE_BREAKERS: readonly RuleBreaker[] = [
  { name: 'Amortization', rule: 'pe', year: 1, input: usual({ writeUps: { intangibles: 100, years: 10 } }), say: 'The buyer trades at 20x and pays 16.7x, so the rule says accretive. The deal also puts $100m of customer lists on the books, and writing them off takes more from earnings than the lower P/E brings in.' },
  { name: 'Synergies', rule: 'pe', year: 1, input: usual({ offer: { premium: 1 }, synergies: { yearly: 20 } }), say: 'The buyer pays 26.7x and trades at 20x, so the rule says dilutive. It leaves out $20m a year of synergies, which more than make up for the high price.' },
  { name: 'Growth', rule: 'pe', year: 3, input: usual({ offer: { premium: 1 } }, { netIncome: [30, 38, 48] }), say: 'The buyer pays 26.7x and trades at 20x, so the rule says dilutive, and in year 1 it is. The target’s earnings grow fast while the price stays paid, so by year 3 the deal is accretive.' },
  { name: 'A loss', rule: 'pe', year: 1, input: usual({}, { netIncome: -10 }), say: 'The target loses money, so its P/E is negative. A negative number is below 20, and somebody in a hurry would call that accretive. A company that loses money only lowers EPS.' },
  { name: 'Fees', rule: 'blend', year: 1, input: usual({ mix: { debt: 1 }, debtRate: 0.078, cashRate: 0.03, fees: { financing: 0.025, term: 5 } }), say: 'The debt costs 5.85% after tax and the target earns 6% on its price, so the rule says accretive. The fees for raising the debt, spread over five years, cost more than that difference.' },
];

// ------------------------------------------------------------------------------------------------ turned around

export interface SynergyAnswer { /** Before tax, in that year. Below zero: how much the deal can lose and still break even. */ needed: number; /** On top of what the plan already has. */ extra: number; say: Rich }
/** The synergies at which EPS does not move. */
export function synergiesToBreakEven(input: MergerInput, year = 1): SynergyAnswer {
  const r = runMerger({ ...input, years: Math.max(year, input.years ?? 3) }), y = r.years[year - 1], extra = (y.alone * r.shares - y.netIncome) / (1 - rateOf(input.buyer)), needed = extra + (y.lines.find((l) => l.id === 'synergies')?.before ?? 0);
  return { needed, extra, say: Math.abs(needed) < 0.0005 ? `The deal breaks even in year ${year} without any synergies.` : needed > 0 ? `It takes ${$(needed)} of synergies before tax to keep EPS where it is in year ${year}.` : `The deal needs no synergies in year ${year}. It could even lose ${$(-needed)} before tax and still not be dilutive.` };
}

export interface PremiumAnswer { total: number; perShare: number; premium: number | null; pe: number | null; result: MergerResult; say: Rich }
/** The most the buyer can pay before EPS falls. Null when the deal is dilutive at any price, or accretive at every price because the money costs nothing. */
export function highestPremium(input: MergerInput, year = 1): PremiumAnswer | null {
  const at = (total: number): MergerResult => runMerger({ ...input, offer: { total }, years: Math.max(year, input.years ?? 3) }), room = (total: number): number => { const r = at(total), y = r.years[year - 1]; return y.netIncome - y.alone * r.shares; };
  // Every cost of paying more is a straight line in the price, so two points are enough to find where it crosses zero
  const one = offered(input) * input.target.shares, a = room(one), slope = (room(2 * one) - a) / one;
  if (slope >= 0) return null;
  const total = one - a / slope;
  if (total <= 0) return null;
  const result = at(total), { perShare, premium, pe } = result.price;
  return { total, perShare, premium, pe, result, say: `The buyer can pay up to ${ps(perShare)} a share, ${premium === null ? `${$(total)} in all` : toMarket(premium)}, before the deal is dilutive in year ${year}.` };
}

export interface MixAnswer { mix: { cash: number; debt: number; stock: number }; result: MergerResult; /** Every corner that was tried, best first. */ tried: { mix: { cash: number; debt: number; stock: number }; eps: number }[]; say: Rich }
/**
 * The way of paying that gives the highest EPS without more debt or less cash than allowed. Leverage counts both companies’ debt and EBITDA, and `minCash` is what
 * the buyer has to keep once the fees are paid too. Swapping one kind of money for another always helps or always hurts, all the way to a limit, so only the corners
 * need trying. Limits that are broken before the deal starts leave stock, and `say` tells.
 */
export function bestMix(input: MergerInput, { maxLeverage, minCash = 0 }: { maxLeverage: number; minCash?: number }, year = 1): MixAnswer {
  onlyNumbers(input, maxLeverage, minCash);
  const { buyer, target, fees = {} } = input, price = offered(input) * target.shares;
  need(buyer.ebitda !== undefined && target.ebitda !== undefined && inYear(buyer.ebitda, 1) + inYear(target.ebitda, 1) > 0, 'A limit on leverage needs EBITDA for both companies, and more than zero together.');
  need(input.cashRate !== undefined && input.debtRate !== undefined, 'Say what the cash was earning and what new debt costs, so that they can be compared.');
  const fee = fees.financing ?? 0, refinanced = input.refinance ? target.debt ?? 0 : 0, spendable = (buyer.cash ?? 0) - (fees.deal ?? 0) - fee * refinanced - minCash, spare = Math.max(0, spendable);
  const room = maxLeverage * (inYear(buyer.ebitda, 1) + inYear(target.ebitda, 1)) - (buyer.debt ?? 0) - (target.debt ?? 0), wanted = Math.min(price, Math.max(0, room)), debt = fee > 0 ? Math.min(wanted, spare / fee) : wanted, cashWith = (d: number): number => Math.min(price - d, spare - fee * d);
  // With no stock at all, the least debt that covers what cash cannot
  const least = Math.max(0, (price - spare) / (1 - fee));
  const corners = [[0, 0], [cashWith(0), 0], [0, debt], [cashWith(debt), debt], ...(least <= debt ? [[price - least, least]] : [])].map(([c, d]) => ({ cash: c / price, debt: d / price, stock: Math.max(0, 1 - (c + d) / price) }));
  const tried = corners.filter((m, i) => corners.findIndex((k) => same(k.cash, m.cash) && same(k.debt, m.debt)) === i).map((mix) => { const result = runMerger({ ...input, mix, years: Math.max(year, input.years ?? 3) }); return { mix, result, eps: result.years[year - 1].eps }; }).sort((a, b) => b.eps - a.eps), best = tried[0];
  const over = room < -1e-9, short = spendable < -1e-9, words = ({ mix }: { mix: MixAnswer['mix'] }): string => list(KINDS.filter((k) => roundTo(mix[k], 3) > 0).map((k) => `${pct(roundTo(mix[k], 3))} ${k}`)), level = tried.slice(1).filter((t) => same(t.eps, best.eps, 1e-9)).map(words);
  const before = [
    ...(over ? [`The two companies already owe more than ${times(maxLeverage)} EBITDA, so there is no room for new debt.`] : []),
    ...(short ? [minCash > 0 ? `The buyer has less than ${$(minCash)} of cash${spendable + minCash < (buyer.cash ?? 0) ? ' once the fees are paid' : ''}, so none of it can go into the price.` : 'The buyer does not have the cash to pay the fees.'] : []),
    ...(!short && debt < wanted - 1e-9 ? [debt > 0 ? `There is only enough cash to pay the fees on ${$(debt)} of new debt.` : 'There is no cash to pay the fees on new debt.'] : []),
  ], inside = [...(over ? [] : [`inside a limit of ${times(maxLeverage)} EBITDA of debt`]), ...(minCash > 0 && !short ? [`with at least ${$(minCash)} of cash left`] : [])];
  return { mix: best.mix, result: best.result, tried: tried.map(({ mix, eps }) => ({ mix, eps })), say: [...before, `Paying with ${words(best)} gives the highest EPS, ${eps(best.eps, 2)} in year ${year}${inside.length ? `, ${inside.join(' and ')}` : ''}.`, ...(level.length ? [`Paying with ${list(level, 'or')} gives the same, and so does anything in between.`] : [])].join(' ') };
}

// ------------------------------------------------------------------------------------------------ tables

interface Dial { name: string; unit: Unit; step: number; get(d: MergerInput): number; set(d: MergerInput, to: number): MergerInput }
/** What a table or a slider can turn. */
export const DIALS = {
  premium: { name: 'Premium', unit: 'pct', step: 0.1, get: (d) => (d.target.price ? offered(d) / d.target.price - 1 : NaN), set: (d, premium) => ({ ...d, offer: { premium } }) },
  price: { name: 'Offer per share', unit: 'ps', step: 5, get: offered, set: (d, perShare) => ({ ...d, offer: { perShare } }) },
  /** The rest is split between cash and debt as before, or all borrowed when there was neither. */
  stock: {
    name: 'Paid in stock', unit: 'pct', step: 0.25, get: (d) => d.mix.stock ?? 0,
    set: (d, stock) => { const { cash = 0, debt = 0 } = d.mix, other = cash + debt; return { ...d, mix: { stock, cash: other ? ((1 - stock) * cash) / other : 0, debt: other ? ((1 - stock) * debt) / other : 1 - stock } }; },
  },
  synergies: { name: 'Synergies', unit: 'usdm', step: 10, get: (d) => d.synergies?.yearly ?? 0, set: (d, yearly) => ({ ...d, synergies: { ...d.synergies, yearly } }) },
  debtRate: { name: 'Rate on new debt', unit: 'pct', step: 0.01, get: (d) => d.debtRate ?? NaN, set: (d, debtRate) => ({ ...d, debtRate }) },
  buyerPrice: { name: 'Buyer’s share price', unit: 'ps', step: 5, get: (d) => d.buyer.price, set: (d, price) => ({ ...d, buyer: { ...d.buyer, price } }) },
} satisfies Record<string, Dial>;
export type DialId = keyof typeof DIALS;

/** Accretion for every pair of two things, ready to draw: as a percentage, or in dollars a share when the buyer loses money. Up to five values around the deal unless you give them, and none below zero unless the deal is there itself. */
export function accretionTable(input: MergerInput, { rows = { dial: 'premium' }, cols = { dial: 'stock' }, year = 1 }: { rows?: { dial: DialId; values?: readonly number[] }; cols?: { dial: DialId; values?: readonly number[] }; year?: number } = {}): Extract<ChartSpec, { kind: 'heat' }> {
  need(rows.dial !== cols.dial, 'A table needs two different things to change.');
  const loses = inYear(input.buyer.netIncome, year) <= 0;
  const [down, across] = [rows, cols].map(({ dial: id, values }) => {
    const dial: Dial = DIALS[id], now = dial.get(input);
    need(values !== undefined || Number.isFinite(now), `This deal has no ${dial.name.toLowerCase()} to start from, so say which values to try.`);
    const all = values ?? (id === 'stock' ? [0, 0.25, 0.5, 0.75, 1] : range(5, -2).map((i) => roundTo(now + i * dial.step, 6)).filter((x) => x > 0 || (dial.unit !== 'ps' && x >= Math.min(0, roundTo(now, 6)))));
    return { dial, all: [...all], at: all.findIndex((x) => same(x, now)) };
  });
  return {
    kind: 'heat', title: `Accretion in year ${year}${loses ? ', in dollars a share' : ''}`, unit: loses ? 'ps' : 'pct', rows: down.all, cols: across.all, rowLabel: down.dial.name, colLabel: across.dial.name, rowUnit: down.dial.unit, colUnit: across.dial.unit,
    values: down.all.map((a) => across.all.map((b) => { const y = runMerger({ ...across.dial.set(down.dial.set(input, a), b), years: Math.max(year, input.years ?? 3) }).years[year - 1]; return y.percent ?? y.accretion; })), ...(down.at >= 0 && across.at >= 0 ? { at: [down.at, across.at] as [number, number] } : {}),
  };
}

// ------------------------------------------------------------------------------------------------ who brings what

export interface ContributionRow {
  metric: string;
  buyer: number;
  target: number;
  /** The target’s part of the two together. */
  share: number;
  /** What part of the combined equity that would earn its owners, once each side carries its own net debt. The same as `share` for lines below interest. Never below 0 or above 1: a side that owes more than its business is worth leaves its owners nothing. */
  fair: number | null;
}
/** What each company brings, next to what its owners get. Used to argue about the exchange ratio when both sides are paid in stock. A line on which one of them loses money is left out: a part of it would mean nothing. */
export function contribution({ input: { buyer, target } }: MergerResult): ContributionRow[] {
  const value = (s: Side): number | null => (s.price === undefined ? null : s.price * s.shares), debt = (s: Side): number => (s.debt ?? 0) - (s.cash ?? 0), mine = value(buyer), theirs = value(target);
  const row = (metric: string, a: number | undefined, b: number | undefined, levered: boolean): ContributionRow[] => {
    if (a === undefined || b === undefined || a < 0 || b < 0 || a + b === 0) return [];
    // Value both businesses at the multiple they have together, then let each pay its own lenders
    const together = mine === null || theirs === null ? null : mine + theirs, each = together === null ? null : (together + debt(buyer) + debt(target)) / (a + b);
    return [{ metric, buyer: a, target: b, share: b / (a + b), fair: levered ? b / (a + b) : each === null ? null : clamp((b * each - debt(target)) / together!, 0, 1) }];
  };
  const first = (x: ByYear | undefined): number | undefined => (x === undefined ? undefined : inYear(x, 1));
  return [...row('Revenue', first(buyer.revenue), first(target.revenue), false), ...row('EBITDA', first(buyer.ebitda), first(target.ebitda), false), ...row('Net income', first(buyer.netIncome), first(target.netIncome), true), ...row('Market value', mine ?? undefined, theirs ?? undefined, true)];
}

export interface ValueSplit { /** What the synergies are worth today, after tax. */ synergies: number; /** What each side’s owners have after the deal, less what they had. */ buyer: number; target: number; premium: number; say: Rich }
/**
 * Who gains, in dollars. Accretion does not answer that: borrowed money can make EPS rise in a deal that hands the sellers more than the
 * synergies are worth. Synergies are taken to stay at their full amount for good, and fees come out of the total.
 */
export function valueSplit({ input, price, funding, ownership }: MergerResult, rate: number): ValueSplit {
  const { buyer, target, synergies } = input;
  need(rate > 0, 'Synergies that last for good need a discount rate above zero.');
  need(target.price !== undefined, 'Without a market price for the target there is no premium to compare with the synergies.');
  const steps = synergies?.reached?.length ?? 1, yearly = (synergies?.yearly ?? 0) * (1 - rateOf(buyer)), worth = sum(range(steps, 1).map((y) => (yearly * inYear(synergies?.reached, y, 1)) / (1 + rate) ** y)) + (yearly * inYear(synergies?.reached, steps, 1)) / rate / (1 + rate) ** steps;
  const mine = buyer.price * buyer.shares, theirs = target.price * target.shares, paid = funding.cash + funding.debt, together = mine + theirs + worth - paid - funding.fees, gain = ownership.buyer * together - mine, premium = price.equity - theirs;
  const none = (x: number): boolean => Math.abs(x) < 0.0005, show = apart(worth, premium, $, 'usdm'), against = none(premium) ? 'there is no premium' : premium > 0 ? `the premium is ${show(premium)}` : `the price is ${$(-premium)} below the market value`;
  const all = [none(worth) ? 'There are no synergies' : `At ${pct(rate)} the synergies are worth ${show(worth)} today${rateOf(buyer) > 0 ? ' after tax' : ''}`, against, ...(none(funding.fees) ? [] : [`the fees are ${$(funding.fees)}`])];
  // Whoever holds shares afterwards takes part in what the synergies leave over the premium and the fees, the sellers too
  const left = worth - premium - funding.fees, shared = none(left) || ownership.target < 0.0005 ? '' : ` The sellers own ${pct(roundTo(ownership.target, 3))} of the company afterwards, so ${left > 0 ? `that much of the ${$(left)} ${none(worth) ? 'gain' : 'that is left'} goes to them` : `they carry that much of the ${$(-left)} loss`}.`;
  return { synergies: worth, buyer: gain, target: paid + ownership.target * together - theirs, premium, say: `${all.slice(0, -1).join(', ')}, and ${all[all.length - 1]}.${shared} The buyer’s shareholders ${none(gain) ? 'end up where they were' : `end up ${$(Math.abs(gain))} ${gain > 0 ? 'better' : 'worse'} off`}.` };
}

// ------------------------------------------------------------------------------------------------ what to bring up

export interface MergerNote { id: 'cash' | 'control' | 'vote' | 'leverage' | 'amortization' | 'one-year'; grave: boolean; say: Rich }
/** What a careful person would bring up about a deal, gravest first. */
export function mergerNotes(r: MergerResult): MergerNote[] {
  const { input: { buyer, target }, funding, ownership, after, years } = r, out: MergerNote[] = [], first = years[0], last = years[years.length - 1], issued = funding.newShares / buyer.shares;
  /** Up, down, or neither, with binary rounding out of the way. */
  const way = (x: number): number => (Math.abs(x) < 1e-9 ? 0 : Math.sign(x));
  if (buyer.cash !== undefined && after.cash < -1e-9) out.push({ id: 'cash', grave: true, say: `The deal uses ${$(-after.cash)} more cash than ${target.cash === undefined ? 'the buyer has' : 'the two companies have'}.` });
  if (ownership.target > 0.5 + 1e-9) out.push({ id: 'control', grave: true, say: `The target’s shareholders own ${roundTo(ownership.target, 3) === 0.5 ? 'just over half' : pct(roundTo(ownership.target, 3))} of the company afterwards, so they are the ones in control.` });
  // The exchanges count the shares outstanding before the issue. `shares` has options in it, so the real percentage is a little higher
  if (issued >= 0.2 - 1e-9) out.push({ id: 'vote', grave: false, say: `The buyer issues new shares equal to ${pct(roundTo(issued, 3))} of those it has now. At 20% or more, NYSE and Nasdaq rules make a listed buyer ask its own shareholders.` });
  if ((first.leverage ?? 0) > 4 + 1e-9) out.push({ id: 'leverage', grave: false, say: `Debt comes to ${times(roundTo(first.leverage!, 1))} EBITDA, more than most companies with a good credit rating carry.` });
  if (way(first.accretion) < 0 && way(first.cashEps - first.alone) >= 0) out.push({ id: 'amortization', grave: false, say: `Without the amortization, EPS would ${first.cashPercent === null && first.cashEps - first.alone >= 0.005 ? `rise by ${ps(first.cashEps - first.alone)}` : (first.cashPercent ?? 0) < 0.0005 ? 'not fall' : `rise ${pct(roundTo(first.cashPercent!, 3))}`}. Amortization uses no cash, so many buyers quote EPS before it.` });
  if (way(first.accretion) * way(last.accretion) < 0) out.push({ id: 'one-year', grave: false, say: `The deal is ${call(first.accretion > 0)} in year 1 and ${call(last.accretion > 0)} by year ${last.year}, so say which year you mean.` });
  return out;
}
