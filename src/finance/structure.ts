/**
 * How a deal is put together: a payment that depends on results, shares whose number or value moves with the buyer’s price, assets or stock and who
 * pays the tax, what the sellers are really paid at closing, and what it costs to walk away. Money is in millions of dollars, prices are dollars a share.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { list, say } from '~/core/fmt';
import { bisect, clamp, mean, range, roundTo, same, sum } from '~/core/num';
import { $, a, pct } from './events/words';
import { buyerShares as shareOf } from './merger';
import { TAX_LIFE } from './ppa';
import { annuity, growthFactor, need, num, plus, presentValue, ps, sh, work, type Working } from './tvm';

const nothing = (x: number): string => (Math.abs(x) < 0.0005 ? 'nothing' : $(x));
const isShare = (x: number): boolean => x >= 0 && x <= 1;

// ------------------------------------------------------------------------------------------------ earnouts

export type EarnoutTerms =
  | { /** All of `pay` in a year that reaches the line, and nothing in a year that does not. */ kind: 'all'; over: number; pay: number }
  | { /** A share of everything above the line, and no more than `most` in a year. */ kind: 'share'; over: number; share: number; most?: number };
/** Something that could happen, how likely it is, and what the business then earns in each year the earnout runs. */
export interface Scenario { name: string; chance: number; results: readonly number[] }
export interface EarnoutInput {
  /** Paid on the day, whatever happens afterwards. */
  upfront?: number;
  terms: EarnoutTerms;
  scenarios: readonly Scenario[];
  /** Discount rate for the payments. */
  rate: number;
  /** What the results measure. EBITDA unless you say. */
  measure?: string;
}
export interface EarnoutCase extends Scenario { payments: number[]; total: number; /** Today. */ worth: number }
export interface EarnoutValue {
  cases: EarnoutCase[];
  /** Weighted by the chances: what is paid in all, and what it is worth today. */
  expected: number;
  worth: number;
  /** The most it can ever pay. Null when there is no limit. */
  most: number | null;
  /** What it would be worth if the average result were certain. That is a common shortcut and a wrong one, because a payment that starts at a line is not a straight line. */
  atAverage: number;
  /** What the sellers have, with the money paid on the day. */
  price: number;
  steps: Working[];
  say: Rich;
}
/** What one year pays. */
export const earned = (t: EarnoutTerms, result: number): number => (t.kind === 'all' ? (result >= t.over ? t.pay : 0) : clamp(t.share * (result - t.over), 0, t.most ?? Infinity));
const then = (xs: readonly number[]): string => xs.map(nothing).join(', then ');

/** What a promise to pay more later is worth today, given what could happen. */
export function valueEarnout({ upfront = 0, terms, scenarios, rate, measure = 'EBITDA' }: EarnoutInput): EarnoutValue {
  const years = scenarios[0]?.results.length ?? 0, today = (xs: readonly number[]) => sum(xs.map((x, i) => presentValue(x, rate, i + 1)));
  need(years > 0 && scenarios.every((s) => s.results.length === years), 'Every case needs a result for each year of the earnout.');
  need(scenarios.every((s) => isShare(s.chance)) && same(sum(scenarios.map((s) => s.chance)), 1), 'The chances have to add up to 100%.');
  const cases = scenarios.map((s): EarnoutCase => { const payments = s.results.map((x) => earned(terms, x)); return { ...s, payments, total: sum(payments), worth: today(payments) }; });
  const weigh = (f: (c: EarnoutCase) => number): number => sum(cases.map((c) => c.chance * f(c))), expected = weigh((c) => c.total), worth = weigh((c) => c.worth), yearly = terms.kind === 'all' ? terms.pay : terms.most, most = yearly === undefined ? null : yearly * years;
  const steps = [
    ...cases.map((c) => work(c.name, c.worth, 'usdm', `${measure} comes to ${then(c.results)}, so the earnout pays ${c.total === 0 ? 'nothing' : `${then(c.payments)}. That is worth ${$(c.worth)} today`}.`)),
    work('The earnout today', worth, 'usdm', `Weighted by how likely each case is, the earnout is worth ${nothing(worth)} today.`, `${cases.map((c) => `${pct(c.chance)} * ${$(c.worth)}`).join(' + ')} = ${$(worth)}`),
  ];
  return {
    cases, expected, worth, most, atAverage: today(range(years).map((i) => earned(terms, weigh((c) => c.results[i])))), price: upfront + worth, steps,
    say: `${most === null ? 'There is no limit to what the earnout can pay.' : `The earnout can pay up to ${$(most)}.`} Counting how likely each case is and how long the wait is, it is worth ${nothing(worth)} today.${upfront > 0 ? ` With the ${$(upfront)} paid on the day, the sellers have ${$(upfront + worth)}.` : ''}`,
  };
}

/** What a side thinks the whole business is worth, and how likely it thinks the goal is. */
export interface View { price: number; chance: number }
export interface GapAnswer { upfront: number; pay: number; say: Rich }
/** The smallest earnout with which both sides get what they think is fair, paid once if a goal is reached. Null when an earnout cannot do it: they agree on the future, or the gap is too wide for it. */
export function closeGap(buyer: View, seller: View, { years = 1, rate = 0 }: { years?: number; rate?: number } = {}): GapAnswer | null {
  need([buyer, seller].every((v) => isShare(v.chance) && v.price > 0), 'Each side needs a price above zero and a chance between 0% and 100%.');
  if (seller.price <= buyer.price || seller.chance <= buyer.chance) return null;
  const today = (seller.price - buyer.price) / (seller.chance - buyer.chance), pay = today * growthFactor(rate, years), upfront = buyer.price - buyer.chance * today;
  if (upfront < 0) return null;
  return { upfront, pay, say: `The buyer pays ${nothing(upfront)} now and ${$(pay)} more if the goal is reached. The buyer sees a chance of ${pct(roundTo(buyer.chance, 3))}, which makes that worth ${$(buyer.price)}. The seller sees ${pct(roundTo(seller.chance, 3))}, which makes it worth ${$(seller.price)}.` };
}

// ------------------------------------------------------------------------------------------------ paying in shares

/** `value` is dollars of buyer stock for each target share, `ratio` is buyer shares for each. `low` and `high` are prices of the buyer’s stock. */
export type ExchangeTerms = { kind: 'fixed'; ratio: number } | { kind: 'floating'; value: number } | { kind: 'valueCollar'; value: number; low: number; high: number } | { kind: 'ratioCollar'; ratio: number; low: number; high: number };
export const EXCHANGE_KINDS: Readonly<Record<ExchangeTerms['kind'], { name: string; how: Rich; risk: Rich }>> = {
  fixed: { name: 'Fixed ratio', how: 'Each target share gets a set number of buyer shares, wherever the price goes before closing.', risk: 'The target’s holders gain and lose with the buyer’s stock. The buyer knows how many shares it will issue.' },
  floating: { name: 'Fixed value', how: 'Each target share gets a set value in buyer shares, so the number of shares is worked out at closing.', risk: 'The target’s holders know what they will get. When the buyer’s stock falls it has to issue more shares, so its own holders carry the risk.' },
  valueCollar: { name: 'Fixed value in a collar', how: 'The value is set while the buyer’s price stays between two limits. Beyond a limit the number of shares stops changing, so the value moves again.', risk: 'The buyer’s holders carry small moves and the target’s holders carry the rest of a large one.' },
  ratioCollar: { name: 'Fixed ratio in a collar', how: 'The number of shares is set while the buyer’s price stays between two limits. Beyond a limit the value stops changing, so the number of shares moves.', risk: 'The target’s holders carry small moves and the buyer’s holders carry the rest of a large one.' },
};
export interface ExchangeInput {
  terms: ExchangeTerms;
  targetShares: number;
  buyerShares: number;
  /** The buyer’s share price on the day both sides signed. */
  signed: number;
  /** The target can call the deal off when the buyer’s price is below this at closing. */
  walkBelow?: number;
}
export interface ExchangePoint {
  /** The buyer’s share price at closing. */
  price: number;
  /** Buyer shares for each target share, and what they are worth. */
  ratio: number;
  perShare: number;
  newShares: number;
  /** All the new shares at that price, next to what the buyer’s own holders have. */
  target: number;
  buyer: number;
  /** The part of the company the target’s holders end up with. */
  targetOwns: number;
  /** What a target share gets, compared with the day of signing. */
  change: number;
  walk: boolean;
}

function termsAt(t: ExchangeTerms, price: number): { ratio: number; perShare: number } {
  if (t.kind === 'fixed') return { ratio: t.ratio, perShare: t.ratio * price };
  if (t.kind === 'floating') return { ratio: t.value / price, perShare: t.value };
  const inside = clamp(price, t.low, t.high);
  if (t.kind === 'valueCollar') { const ratio = t.value / inside; return { ratio, perShare: ratio * price }; }
  const perShare = t.ratio * inside; return { ratio: perShare / price, perShare };
}
/** What both sides have when the buyer’s stock is at a price on the day of closing. */
export function exchangeAt({ terms, targetShares, buyerShares, signed, walkBelow }: ExchangeInput, price: number): ExchangePoint {
  need(price > 0 && signed > 0 && targetShares > 0 && buyerShares > 0, 'Prices and shares have to be above zero.');
  need(('ratio' in terms ? terms.ratio : terms.value) > 0, 'The offer has to be above zero.');
  need(!('low' in terms) || (terms.low > 0 && terms.low <= terms.high), 'A collar needs a lower limit that is above zero and not above the upper one.');
  const { ratio, perShare } = termsAt(terms, price), newShares = ratio * targetShares;
  return { price, ratio, perShare, newShares, target: newShares * price, buyer: buyerShares * price, targetOwns: newShares / (buyerShares + newShares), change: perShare / termsAt(terms, signed).perShare - 1, walk: walkBelow !== undefined && price < walkBelow };
}
/** One price, in words. */
export function exchangeSay(p: ExchangePoint): Rich {
  const change = roundTo(p.change, 3);
  return `With the buyer at ${ps(p.price)}, each target share gets ${shareOf(p.ratio)}, worth ${ps(p.perShare)}. That is ${change === 0 ? 'the same as' : `${pct(Math.abs(change))} ${change > 0 ? 'more' : 'less'} than`} on the day of signing. The buyer issues ${sh(p.newShares)} shares, and the target’s holders own ${pct(roundTo(p.targetOwns, 3))} of the company.${p.walk ? ' The price is low enough for the target to call the deal off.' : ''}`;
}
/** Prices from half to one and a half times the price at signing. */
export const exchangePath = (input: ExchangeInput, prices: readonly number[] = range(21).map((i) => roundTo(input.signed * (0.5 + i * 0.05), 4))): ExchangePoint[] => prices.map((p) => exchangeAt(input, p));
const SHOWN = { perShare: ['What each target share gets', 'ps'], ratio: ['Buyer shares for each target share', 'num'], targetOwns: ['The part the target’s holders own', 'pct'] } as const;
/** One thing against the buyer’s price at closing. `also` adds a line for other terms, so they can be compared. */
export function exchangeChart(input: ExchangeInput, { show = 'perShare', also = [], prices }: { show?: keyof typeof SHOWN; also?: readonly ExchangeTerms[]; prices?: readonly number[] } = {}): Extract<ChartSpec, { kind: 'line' }> {
  const paths = [input.terms, ...also].map((terms) => ({ name: EXCHANGE_KINDS[terms.kind].name, points: exchangePath({ ...input, terms }, prices) })), [title, unit] = SHOWN[show];
  return { kind: 'line', title, unit, xLabel: 'Buyer’s share price at closing', x: paths[0].points.map((p) => p.price), series: paths.map(({ name, points }) => ({ name, values: points.map((p) => p[show]) })) };
}

// ------------------------------------------------------------------------------------------------ assets or stock

export type SellerKind = 'cCorp' | 'sCorp' | 'subsidiary';
export const SELLERS: Readonly<Record<SellerKind, { name: string; what: Rich }>> = {
  cCorp: { name: 'C corporation', what: 'An asset sale is taxed twice. The company pays tax on the gain, and its owners pay again when they get the money.' },
  sCorp: { name: 'S corporation', what: 'Only the owners pay tax, and only once. An asset sale costs them more when part of the gain is taxed like ordinary income, as past depreciation is. A 338(h)(10) election is taxed the same way.' },
  subsidiary: { name: 'Subsidiary', what: 'The parent company pays the corporate rate once, whichever way it sells. A 338(h)(10) election is taxed like an asset sale.' },
};
export interface AssetOrStockInput {
  seller: SellerKind;
  /** What the buyer would pay for the shares. */
  price: number;
  /** What the tax return still carries the assets at, less what the company owes. */
  assetBasis: number;
  /** What the owners paid for their shares. */
  stockBasis: number;
  /** Depreciation taken in the past, which an S corporation’s owners pay ordinary rates on when the assets are sold. */
  recapture?: number;
  /** 25% unless you say. */
  corporateRate?: number;
  /** The owners’ rate on long-term gains, 20% unless you say, and on ordinary income, 37%. The top federal rates, before any state tax and the 3.8% on investment income. */
  gainsRate?: number;
  ordinaryRate?: number;
  /** The buyer’s tax rate, 25% unless you say, and what it discounts its tax savings at. */
  buyerRate?: number;
  discountRate: number;
}
export interface Sale { price: number; taxes: { label: string; amount: number; say: Rich }[]; tax: number; /** What the sellers keep. */ net: number }
export interface AssetOrStock {
  /** The shares at the price given, and the assets at the same price. */
  stock: Sale;
  asset: Sale;
  /** How much more the buyer’s tax return can deduct at that price, the tax it saves each year, and what the savings are worth today. */
  stepUp: number;
  saved: number;
  worth: number;
  /** Today’s value of the tax saved by one dollar of step-up. */
  perDollar: number;
  /** For the assets: the least that leaves the sellers as well off as selling the shares, and the most the buyer can pay without being worse off. */
  sellerLeast: number;
  buyerMost: number;
  room: number;
  /** Halfway between the two, where both are better off. Null when they do not meet. */
  price: number | null;
  steps: Working[];
  say: Rich;
}

/** Losses save nothing here: an owner can only use them against other gains. */
function sale(d: Required<AssetOrStockInput>, how: 'stock' | 'asset', price: number): Sale {
  const { seller, assetBasis, stockBasis, corporateRate, gainsRate, ordinaryRate } = d, gain = Math.max(0, price - assetBasis), taxes: Sale['taxes'] = [];
  const add = (label: string, base: number, rate: number, words: (tax: string) => Rich): number => { const amount = rate * base; if (base > 0) taxes.push({ label, amount, say: words(nothing(amount)) }); return amount; };
  const company = `The tax return still carries the assets at ${nothing(assetBasis)}, so the company has a gain of ${$(gain)}.`;
  if (how === 'stock') {
    const parent = seller === 'subsidiary', rate = parent ? corporateRate : gainsRate, base = Math.max(0, price - stockBasis);
    add('Tax on the shares', base, rate, (t) => `The ${parent ? 'parent' : 'owners'} paid ${nothing(stockBasis)} for the shares, so the gain is ${$(base)}. Tax at ${pct(rate)} is ${t}.`);
  } else if (seller === 'sCorp') {
    const past = Math.min(d.recapture, gain), rest = Math.max(0, price - stockBasis - past);
    add('Tax on past depreciation', past, ordinaryRate, (t) => `${$(past)} of the gain is depreciation taken in the past, and it is taxed at ${pct(ordinaryRate)} like other income. That is ${t}.`);
    add('Tax on the rest', rest, gainsRate, (t) => `The rest of the owners’ gain, ${$(rest)}, is taxed at ${pct(gainsRate)}. That is ${t}.`);
  } else {
    const first = add(seller === 'cCorp' ? 'Tax on the company' : 'Tax on the subsidiary', gain, corporateRate, (t) => `${company} Tax at ${pct(corporateRate)} is ${t}.`), left = price - first, base = Math.max(0, left - stockBasis);
    if (seller === 'cCorp') add('Tax on its owners', base, gainsRate, (t) => `${$(left)} is left for the owners, who paid ${nothing(stockBasis)} for their shares. Tax at ${pct(gainsRate)} on that gain of ${$(base)} is ${t}.`);
  }
  const tax = sum(taxes.map((t) => t.amount));
  return { price, taxes, tax, net: price - tax };
}

/** The same business sold as shares and as assets: what the sellers keep, what the tax savings are worth to the buyer, and whether there is a price that suits both. */
export function assetOrStock(input: AssetOrStockInput): AssetOrStock {
  const d: Required<AssetOrStockInput> = { recapture: 0, corporateRate: 0.25, gainsRate: 0.2, ordinaryRate: 0.37, buyerRate: 0.25, ...input }, { price, assetBasis, stockBasis, buyerRate, discountRate, corporateRate, gainsRate, ordinaryRate } = d;
  need(price > 0 && assetBasis >= 0 && stockBasis >= 0 && d.recapture >= 0, 'The price has to be above zero, and what was paid before cannot be below it.');
  need([corporateRate, gainsRate, ordinaryRate, buyerRate].every((t) => t >= 0 && t < 1), 'A tax rate has to be between 0% and 100%.');
  const stock = sale(d, 'stock', price), asset = sale(d, 'asset', price), perDollar = (buyerRate * annuity(1, discountRate, TAX_LIFE)) / TAX_LIFE, stepUp = price - assetBasis, saved = (buyerRate * stepUp) / TAX_LIFE, worth = perDollar * stepUp;
  // What the sellers keep always rises with the price, and no tax can take more than this ceiling allows for
  const ceiling = stock.net / ((1 - corporateRate) * (1 - Math.max(gainsRate, ordinaryRate))) + 1, sellerLeast = bisect((p) => sale(d, 'asset', p).net - stock.net, 0, ceiling)!;
  // The buyer pays p for the assets and gets savings that also grow with p: p = price + perDollar * (p - assetBasis)
  const buyerMost = (price - perDollar * assetBasis) / (1 - perDollar), room = buyerMost - sellerLeast, fair = room > 1e-6 ? (buyerMost + sellerLeast) / 2 : null, cents = `${num(perDollar * 100, 1)} cents`;
  const kept = (s: Sale, what: string): Rich => `${s.taxes.length ? s.taxes.map((t) => t.say).join(' ') : `There is no gain, so there is no tax.`} The sellers keep ${$(s.net)} from ${what}.`;
  const steps = [
    work('Kept from a stock deal', stock.net, 'usdm', kept(stock, `selling the shares for ${$(price)}`), `${plus([price, ...stock.taxes.map((t) => -t.amount)])} = ${$(stock.net)}`),
    work('Kept from an asset deal at the same price', asset.net, 'usdm', kept(asset, `selling the assets for ${$(price)}`), `${plus([price, ...asset.taxes.map((t) => -t.amount)])} = ${$(asset.net)}`),
    work('Seller’s least for the assets', sellerLeast, 'usdm', `To keep the same ${$(stock.net)}, the sellers need ${$(sellerLeast)} for the assets.`),
    ...(stepUp > 0 ? [
      work('Step-up', stepUp, 'usdm', `If the buyer buys the assets for ${$(price)}, its tax return starts from there in place of ${nothing(assetBasis)}, so it can deduct ${$(stepUp)} more. Over ${TAX_LIFE} years that saves ${$(saved)} of tax a year.`, `${pct(buyerRate)} * ${$(stepUp)} // ${TAX_LIFE} = ${$(saved)}`),
      work('Worth to the buyer', worth, 'usdm', `Discounted at ${pct(discountRate)}, those savings are worth ${$(worth)} today. That is ${cents} for each dollar of step-up.`),
    ] : [work('Step-up', stepUp, 'usdm', stepUp === 0 ? 'The tax return already carries the assets at the price, so buying them gives the buyer nothing more to deduct.' : `The tax return carries the assets at ${$(-stepUp)} more than the price, so a buyer of the assets would lose deductions.`)]),
    work('Buyer’s most for the assets', buyerMost, 'usdm', `The buyer is as well off paying ${$(buyerMost)} for the assets as ${$(price)} for the shares.`),
  ];
  return {
    stock, asset, stepUp, saved, worth, perDollar, sellerLeast, buyerMost, room, price: fair, steps,
    say: fair === null ? `A stock deal is better. The sellers would need ${$(sellerLeast)} for the assets to keep as much, and the buyer can pay no more than ${$(buyerMost)}.` : `Selling the assets works for both. The sellers need ${$(sellerLeast)}, and the buyer can pay up to ${$(buyerMost)}. At ${$(fair)}, both are better off than with the shares at ${$(price)}.`,
  };
}

// ------------------------------------------------------------------------------------------------ what is paid at closing

export interface ClosingInput {
  /** Agreed for the business with no cash, no debt and a normal amount of working capital in it. */
  headline: number;
  cash?: number;
  debt?: number;
  /** The peg, which is the normal amount: one number both sides agreed on, or working capital at the end of each month to take the average of, usually the last twelve. */
  peg: number | readonly number[];
  /** Working capital on the day. */
  workingCapital: number;
  /** A difference up to this size is ignored. */
  band?: number;
  /** Past the band only the part beyond it counts. Otherwise all of the difference does. */
  beyondOnly?: boolean;
}
export interface ClosingResult { peg: number; difference: number; /** What working capital does to the price. */ adjustment: number; /** For the shares. */ paid: number; steps: Working[]; say: Rich }

const pegOf = (peg: ClosingInput['peg']): number => (typeof peg === 'number' ? peg : mean(peg));
const adjust = (difference: number, band: number, beyondOnly: boolean): number => (Math.abs(difference) <= band + 1e-9 ? 0 : beyondOnly ? difference - Math.sign(difference) * band : difference);

/** From the headline price to what the sellers are paid. */
export function closingPrice({ headline, cash = 0, debt = 0, peg: given, workingCapital, band = 0, beyondOnly = false }: ClosingInput): ClosingResult {
  need(typeof given === 'number' || given.length > 0, 'A peg needs at least one month to take the average of.');
  need(band >= 0 && cash >= 0 && debt >= 0, 'Cash, debt and the band have to be zero or more.');
  const peg = pegOf(given), difference = roundTo(workingCapital - peg, 9), adjustment = adjust(difference, band, beyondOnly), paid = headline + cash - debt + adjustment, more = difference > 0;
  const gap = `On the day there is ${$(workingCapital)}, ${$(Math.abs(difference))} ${more ? 'more' : 'less'} than normal.`;
  const words: Rich = difference === 0 ? 'On the day there is exactly that much, so the price does not change.' : adjustment === 0 ? `${gap} That is inside the ${$(band)} both sides agreed to ignore, so the price does not change.`
    : `${gap} ${band > 0 ? (beyondOnly ? `Only what is beyond the band of ${$(band)} counts, so the price goes ${more ? 'up' : 'down'} by ${$(Math.abs(adjustment))}.` : `That is past the band of ${$(band)}, so all of it counts and the price goes ${more ? 'up' : 'down'} by ${$(Math.abs(adjustment))}.`) : more ? `The buyer pays for the extra, dollar for dollar.` : `The buyer will have to put that in, so the price goes down by the same amount.`}`;
  const steps = [
    work('Headline price', headline, 'usdm', `Both sides agreed on ${$(headline)} for the business without cash or debt, and with a normal amount of working capital in it.`),
    ...(cash > 0 ? [work('Cash', cash, 'usdm', `The company has ${$(cash)} of cash. The buyer gets it, so the buyer pays for it.`)] : []),
    ...(debt > 0 ? [work('Debt', -debt, 'usdm', `The company owes ${$(debt)}. That is repaid out of the price, so the sellers get that much less.`)] : []),
    work('Normal working capital', peg, 'usdm', typeof given === 'number' ? `Both sides agreed that ${$(peg)} of working capital is normal. That is the peg.` : `Working capital averaged ${$(peg)} over the last ${given.length === 1 ? 'month' : `${given.length} months`}. That is the peg.`),
    work('Working capital adjustment', adjustment, 'usdm', words, difference === 0 ? undefined : `${plus([workingCapital, -peg])} = ${$(difference)}`),
    work('Paid for the shares', paid, 'usdm', `The sellers get ${$(paid)} at closing.`, `${plus([headline, ...[cash, -debt, adjustment].filter((x) => x !== 0)])} = ${$(paid)}`),
  ];
  return { peg, difference, adjustment, paid, steps, say: `The sellers get ${$(paid)} at closing. The headline price was ${$(headline)}${cash || debt || adjustment ? `, and ${list([...(cash ? [`cash adds ${$(cash)}`] : []), ...(debt ? [`debt takes off ${$(debt)}`] : []), ...(adjustment ? [`working capital ${adjustment > 0 ? 'adds' : 'takes off'} ${$(Math.abs(adjustment))}`] : [])])}` : ', and nothing changes it'}.` };
}
/** Working capital by month against its average. A business that closes in its busy season has more than normal, and the price goes up for no reason but the date. */
export const pegChart = (months: readonly number[], names: readonly string[] = months.map((_, i) => String(i + 1))): Extract<ChartSpec, { kind: 'line' }> => ({
  kind: 'line', title: 'Working capital and the peg', unit: 'usdm', xLabel: 'Month', x: [...names], series: [{ name: 'Working capital', values: [...months] }, { name: 'Peg', values: months.map(() => mean(months)) }],
});

// ------------------------------------------------------------------------------------------------ what it costs to walk away

/** Break-up fees of about 2% to 4% of what is paid for the shares are common. Delaware courts look harder at higher ones. */
const COMMON = { low: 0.02, high: 0.04 };
export interface BreakUpInput {
  /** The agreed price for each target share, and how many there are, diluted. */
  perShare: number;
  shares: number;
  /** The target’s debt less its cash. */
  netDebt?: number;
  /** What the target owes the buyer if it leaves for a better offer. */
  fee: number;
  /** What another buyer thinks all the shares are worth. */
  rivalWorth?: number;
}
export interface BreakUp {
  equity: number;
  ev: number;
  /** The fee as a share of what is paid for the shares, as a share of the whole business, and for each share. */
  ofEquity: number;
  ofEv: number;
  each: number;
  size: 'low' | 'common' | 'high';
  /** The most another buyer can offer for each share, when the company it buys owes the fee. */
  rivalMost: number | null;
  beaten: boolean | null;
  steps: Working[];
  say: Rich;
}
/** How big a break-up fee is, and how high it sets the bar for another buyer. */
export function breakUp({ perShare, shares, netDebt = 0, fee, rivalWorth }: BreakUpInput): BreakUp {
  need(perShare > 0 && shares > 0 && fee >= 0, 'A break-up fee needs a price, shares, and an amount that is zero or more.');
  const equity = perShare * shares, ev = equity + netDebt, ofEquity = fee / equity, each = fee / shares, size = ofEquity < COMMON.low - 1e-12 ? 'low' : ofEquity > COMMON.high + 1e-12 ? 'high' : 'common', rivalMost = rivalWorth === undefined ? null : (rivalWorth - fee) / shares, beaten = rivalMost === null ? null : rivalMost > perShare + 1e-9;
  const share = pct(roundTo(ofEquity, 4)), range = `${pct(COMMON.low)} to ${pct(COMMON.high)}`;
  const judged = size === 'common' ? `That is inside the ${range} that is common.` : size === 'low' ? `That is below the ${range} that is common, so it does little to hold off other buyers.` : `That is above the ${range} that is common, and a court could find that it keeps other buyers away.`;
  const steps = [
    work('Price for the shares', equity, 'usdm', `${sh(shares)} shares at ${ps(perShare)} come to ${$(equity)}.`, `${sh(shares)} * ${ps(perShare)} = ${$(equity)}`),
    work('Fee as a share of that', ofEquity, 'pct', `A fee of ${$(fee)} is ${share} of what is paid for the shares. ${judged}`, `${$(fee)} // ${$(equity)} = ${share}`),
    ...(netDebt !== 0 && ev > 0 ? [work('Fee as a share of the whole business', fee / ev, 'pct', `With ${netDebt > 0 ? `${$(netDebt)} of net debt` : `${$(-netDebt)} more cash than debt`}, the business costs ${$(ev)}, and the fee is ${pct(roundTo(fee / ev, 4))} of that.`, `${$(fee)} // ${$(ev)} = ${pct(roundTo(fee / ev, 4))}`)] : []),
    work('Fee for each share', each, 'ps', `The fee is ${ps(each)} for each target share. The company pays it, so another buyer has to beat ${ps(perShare)} and take that bill on as well.`, `${$(fee)} // ${sh(shares)} = ${ps(each)}`),
    ...(rivalMost !== null ? [work('Most another buyer can offer', rivalMost, 'ps', `A buyer that thinks the shares are worth ${$(rivalWorth!)} has ${$(rivalWorth! - fee)} left for them after the fee, which is ${ps(rivalMost)} each. ${beaten ? 'It can still make a better offer.' : `That does not beat ${ps(perShare)}.`}`, `(${$(rivalWorth!)} - ${$(fee)}) // ${sh(shares)} = ${ps(rivalMost)}`)] : []),
  ];
  return { equity, ev, ofEquity, ofEv: fee / ev, each, size, rivalMost, beaten, steps, say: `The fee of ${$(fee)} is ${share} of what is paid for the shares, or ${ps(each)} for each one. ${judged}` };
}

export interface Bid {
  name: string;
  perShare: number;
  /** How likely it is to close, and how many years that takes. */
  chance: number;
  years?: number;
  /** What a target share is worth if it falls through. */
  fallback: number;
  /** What the bidder then owes the target, in all. A reverse break-up fee. */
  reverseFee?: number;
}
export interface BidWorth { bid: Bid; /** For each share if the deal falls through, fee included. */ ifNot: number; /** For each share today. */ worth: number; say: Rich }
/** Offers side by side, once the chance that each falls through is counted. Best first. `shares` spreads the reverse fee, and `rate` is for the wait. */
export function compareBids(bids: readonly Bid[], shares: number, rate = 0): { bids: BidWorth[]; say: Rich } {
  need(bids.length > 0 && shares > 0 && bids.every((b) => isShare(b.chance) && b.perShare > 0), 'Every bid needs a price above zero and a chance between 0% and 100%.');
  const all = bids.map((bid): BidWorth => {
    const ifNot = bid.fallback + (bid.reverseFee ?? 0) / shares, worth = presentValue(bid.chance * bid.perShare + (1 - bid.chance) * ifNot, rate, bid.years ?? 0);
    return { bid, ifNot, worth, say: bid.chance === 1 ? `${bid.name} pays ${ps(bid.perShare)} for certain, worth ${ps(worth)} today.` : `${bid.name} offers ${ps(bid.perShare)} with a chance of ${pct(bid.chance)} of closing. If it falls through, a share is worth ${ps(ifNot)}${bid.reverseFee ? `, with ${ps(bid.reverseFee / shares)} of that from the fee the bidder owes` : ''}. Together that is worth ${ps(worth)} today.` };
  }).sort((x, y) => y.worth - x.worth), best = all[0], top = all.reduce((x, y) => (y.bid.perShare > x.bid.perShare ? y : x));
  return { bids: all, say: `${best.bid.name} is worth the most, ${ps(best.worth)} a share, once the chance that it falls through is counted.${top.bid === best.bid ? '' : ` ${top.bid.name} offers more, ${ps(top.bid.perShare)}, and that is worth ${ps(top.worth)}.`}` };
}
