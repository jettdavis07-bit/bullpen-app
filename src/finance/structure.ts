/**
 * How a deal is put together: a payment that depends on results, shares whose number or value moves with the buyer’s price, assets or stock and who
 * pays the tax, what the sellers are really paid at closing, and what it costs to walk away. Money is in millions of dollars, prices are dollars a share.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { cap, list, many, say } from '~/core/fmt';
import { bisect, clamp, mean, range, roundTo, same, sum } from '~/core/num';
import { $, pct } from './events/words';
import { apart, some } from './lbo/apart';
import { onlyNumbers, taxRates } from './lbo/sound';
import { buyerShares as shareOf } from './merger';
import { TAX_LIFE } from './ppa';
import { annuity, growthFactor, need, num, plus, presentValue, ps, sh, work, type Working } from './tvm';

const isShare = (x: number): boolean => x >= 0 && x <= 1;
const discountRateFits = (rate: number): void => need(rate >= 0 && rate < 1, 'A discount rate runs from 0% to under 100%.');
/** Smaller than anything a deal is counted in: a tenth of a cent. */
const HAIR = 1e-9;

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
  /** Discount rate for the payments. A promise that pays only above a goal is riskier than the business itself, so the business’s own rate makes it look worth too much. */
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
/** What one year pays. A result that reaches the line exactly counts, also when binary rounding leaves it a hair short. */
export const earned = (t: EarnoutTerms, result: number): number => (t.kind === 'all' ? (result >= t.over - HAIR ? t.pay : 0) : clamp(t.share * (result - t.over), 0, t.most ?? Infinity));
const then = (xs: readonly number[]): string => xs.map(some).join(', then ');

/** What a promise to pay more later is worth today, given what could happen. */
export function valueEarnout({ upfront = 0, terms, scenarios, rate, measure = 'EBITDA' }: EarnoutInput): EarnoutValue {
  onlyNumbers(upfront, terms, scenarios, rate);
  discountRateFits(rate);
  const years = scenarios[0]?.results.length ?? 0, today = (xs: readonly number[]) => sum(xs.map((x, i) => presentValue(x, rate, i + 1)));
  need(years > 0 && scenarios.every((s) => s.results.length === years), 'Every case needs a result for each year of the earnout.');
  need([upfront, ...(terms.kind === 'all' ? [terms.pay] : [terms.share, terms.most ?? 0])].every((x) => x >= 0), 'What the sellers get, on the day and later, has to be zero or more.');
  need(scenarios.every((s) => isShare(s.chance)) && same(sum(scenarios.map((s) => s.chance)), 1), 'The chances have to add up to 100%.');
  const cases = scenarios.map((s): EarnoutCase => { const payments = s.results.map((x) => earned(terms, x)); return { ...s, payments, total: sum(payments), worth: today(payments) }; });
  const weigh = (f: (c: EarnoutCase) => number): number => sum(cases.map((c) => c.chance * f(c))), expected = weigh((c) => c.total), worth = weigh((c) => c.worth), yearly = terms.kind === 'all' ? terms.pay : terms.share === 0 ? 0 : terms.most, most = yearly === undefined ? null : yearly * years;
  /** A result that misses the line by a hair does not look like one that reaches it. */
  const shown = (x: number): string => (earned(terms, x) === 0 && some(x) === some(terms.over) ? apart(x, terms.over, some, 'usdm')(x) : some(x));
  const steps = [
    ...cases.map((c) => work(c.name, c.worth, 'usdm', `${measure} comes to ${c.results.map(shown).join(', then ')}, so the earnout pays ${c.total === 0 ? 'nothing' : `${then(c.payments)}. That is worth ${$(c.worth)} today`}.`)),
    work('The earnout today', worth, 'usdm', `Weighted by how likely each case is, the earnout is worth ${some(worth)} today.`, `${cases.map((c) => `${pct(c.chance)} * ${$(c.worth)}`).join(' + ')} = ${$(worth)}`),
  ];
  return {
    cases, expected, worth, most, atAverage: today(range(years).map((i) => earned(terms, weigh((c) => c.results[i])))), price: upfront + worth, steps,
    say: `${most === 0 ? 'The earnout can never pay anything, so it is worth nothing.' : `${most === null ? 'There is no limit to what the earnout can pay.' : `The earnout can pay up to ${$(most)}.`} Counting how likely each case is and how long the wait is, it is worth ${some(worth)} today.`}${upfront > 0 ? ` With the ${$(upfront)} paid on the day, the sellers have ${$(upfront + worth)}.` : ''}`,
  };
}

/** What a side thinks the whole business is worth, and how likely it thinks the goal is. */
export interface View { price: number; chance: number }
export interface GapAnswer { upfront: number; pay: number; say: Rich }
/** The smallest earnout with which both sides get what they think is fair, paid once if a goal is reached. Null when an earnout cannot do it: they agree on the future, or the gap is too wide for it. */
export function closeGap(buyer: View, seller: View, { years = 1, rate = 0 }: { years?: number; rate?: number } = {}): GapAnswer | null {
  onlyNumbers(buyer, seller, years, rate);
  discountRateFits(rate);
  need([buyer, seller].every((v) => isShare(v.chance) && v.price > 0), 'Each side needs a price above zero and a chance between 0% and 100%.');
  if (seller.price <= buyer.price || seller.chance <= buyer.chance) return null;
  const today = (seller.price - buyer.price) / (seller.chance - buyer.chance), pay = today * growthFactor(rate, years), upfront = buyer.price - buyer.chance * today, waits = rate > 0 && years > 0;
  if (upfront < -HAIR) return null;
  return { upfront: Math.max(0, upfront), pay, say: `The buyer pays ${some(upfront)} now and ${$(pay)} more if the goal is reached. ${waits ? `Counting ${many(years, 'year')} of waiting at ${pct(rate)}, the` : 'The'} buyer sees a chance of ${pct(roundTo(buyer.chance, 3))}, which makes that worth ${$(buyer.price)}${waits ? ' today' : ''}. The seller sees ${pct(roundTo(seller.chance, 3))}, which makes it worth ${$(seller.price)}.` };
}

// ------------------------------------------------------------------------------------------------ paying in shares

/** `value` is dollars of buyer stock for each target share, `ratio` is buyer shares for each. `low` and `high` are prices of the buyer’s stock. */
export type ExchangeTerms = { kind: 'fixed'; ratio: number } | { kind: 'floating'; value: number } | { kind: 'valueCollar'; value: number; low: number; high: number } | { kind: 'ratioCollar'; ratio: number; low: number; high: number };
export const EXCHANGE_KINDS: Readonly<Record<ExchangeTerms['kind'], { name: string; how: Rich; risk: Rich }>> = {
  fixed: { name: 'Fixed ratio', how: 'Each target share gets a set number of buyer shares, wherever the price goes before closing.', risk: 'The target’s holders gain and lose with the buyer’s stock. The buyer knows how many shares it will issue.' },
  floating: { name: 'Fixed value', how: 'Each target share gets a set value in buyer shares, so the number of shares is worked out at closing. It is also called a floating exchange ratio.', risk: 'The target’s holders know what they will get. When the buyer’s stock falls it has to issue more shares, so its own holders carry the risk.' },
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
  onlyNumbers(walkBelow);
  need(price > 0 && signed > 0 && targetShares > 0 && buyerShares > 0, 'Prices and shares have to be above zero.');
  need(('ratio' in terms ? terms.ratio : terms.value) > 0, 'The offer has to be above zero.');
  need(!('low' in terms) || (terms.low > 0 && terms.low <= terms.high), 'A collar needs a lower limit that is above zero and not above the upper one.');
  const { ratio, perShare } = termsAt(terms, price), newShares = ratio * targetShares;
  return { price, ratio, perShare, newShares, target: newShares * price, buyer: buyerShares * price, targetOwns: newShares / (buyerShares + newShares), change: perShare / termsAt(terms, signed).perShare - 1, walk: walkBelow !== undefined && price < walkBelow - HAIR };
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
  sCorp: { name: 'S corporation', what: 'Only the owners pay tax, and only once. An asset sale costs them more when part of the gain is taxed like ordinary income, as past depreciation on equipment is. A 338(h)(10) election is taxed the same way.' },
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
  /** Depreciation taken on equipment in the past, which an S corporation’s owners pay ordinary rates on when the assets are sold. Leave buildings out: there the rate stops at 25%. */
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

type Terms = Required<AssetOrStockInput>;
type TaxLine = 'shares' | 'past' | 'rest' | 'company' | 'owners';
/** What each tax falls on, and its rate. Losses save nothing here: an owner can only use them against other gains. */
function taxed({ seller, assetBasis, stockBasis, recapture, corporateRate, gainsRate, ordinaryRate }: Terms, how: 'stock' | 'asset', price: number): [line: TaxLine, base: number, rate: number][] {
  const over = (basis: number): number => Math.max(0, price - basis), gain = over(assetBasis), past = Math.min(recapture, gain);
  if (how === 'stock') return [['shares', over(stockBasis), seller === 'subsidiary' ? corporateRate : gainsRate]];
  if (seller === 'sCorp') return [['past', past, ordinaryRate], ['rest', over(stockBasis + past), gainsRate]];
  return [['company', gain, corporateRate], ...(seller === 'cCorp' ? [['owners', over(corporateRate * gain + stockBasis), gainsRate] as [TaxLine, number, number]] : [])];
}
const keeps = (d: Terms, how: 'stock' | 'asset', price: number): number => price - sum(taxed(d, how, price).map(([, base, rate]) => base * rate));

function sale(d: Terms, how: 'stock' | 'asset', price: number): Sale {
  const all = taxed(d, how, price).filter(([, base]) => base > 0), parent = d.seller === 'subsidiary', cost = some(d.stockBasis), past = all.some(([line]) => line === 'past');
  const words: Record<TaxLine, [label: string, say: (base: string, rate: string) => Rich]> = {
    shares: ['Tax on the shares', (base, rate) => `The ${parent ? 'parent' : 'owners'} paid ${cost} for the shares, so the gain is ${base}. Tax at ${rate} is`],
    past: ['Tax on past depreciation', (base, rate) => `${base} of the gain is depreciation taken on equipment in the past. It is taxed like other income, and ${rate} of it is`],
    rest: [past ? 'Tax on the rest' : 'Tax on the gain', (base, rate) => `${past ? `The rest of the owners’ gain is ${base}` : `The owners have a gain of ${base}, the same as from selling the shares`}. Tax at ${rate} is`],
    company: [parent ? 'Tax on the subsidiary' : 'Tax on the company', (base, rate) => `The tax return still carries the assets at ${some(d.assetBasis)}, so the ${parent ? 'subsidiary' : 'company'} has a gain of ${base}. Tax at ${rate} is`],
    owners: ['Tax on its owners', (base, rate) => `${$(price - d.corporateRate * Math.max(0, price - d.assetBasis))} is left for the owners, who paid ${cost} for their shares. Tax at ${rate} on their gain of ${base} is`],
  };
  const taxes = all.map(([line, base, rate]) => { const [label, before] = words[line], amount = base * rate; return { label, amount, say: `${before($(base), pct(rate))} ${some(amount)}.` }; }), tax = sum(taxes.map((t) => t.amount));
  return { price, taxes, tax, net: price - tax };
}

/** The same business sold as shares and as assets: what the sellers keep, what the tax savings are worth to the buyer, and whether there is a price that suits both. */
export function assetOrStock({ seller, price, assetBasis, stockBasis, recapture = 0, corporateRate = 0.25, gainsRate = 0.2, ordinaryRate = 0.37, buyerRate = 0.25, discountRate }: AssetOrStockInput): AssetOrStock {
  const d: Terms = { seller, price, assetBasis, stockBasis, recapture, corporateRate, gainsRate, ordinaryRate, buyerRate, discountRate };
  need(price > 0 && assetBasis >= 0 && stockBasis >= 0 && recapture >= 0, 'The price has to be above zero, and what was paid before cannot be below it.');
  taxRates(corporateRate, gainsRate, ordinaryRate, buyerRate);
  discountRateFits(discountRate);
  const stock = sale(d, 'stock', price), asset = sale(d, 'asset', price), perDollar = (buyerRate * annuity(1, discountRate, TAX_LIFE)) / TAX_LIFE, stepUp = price - assetBasis, saved = (buyerRate * stepUp) / TAX_LIFE, worth = perDollar * stepUp;
  // What the sellers keep always rises with the price, and no tax can take more than this ceiling allows for
  const ceiling = stock.net / ((1 - corporateRate) * (1 - Math.max(gainsRate, ordinaryRate))) + 1, sellerLeast = bisect((p) => keeps(d, 'asset', p) - stock.net, 0, ceiling)!;
  // The buyer pays p for the assets and gets savings that also grow with p: p = price + perDollar * (p - assetBasis)
  const buyerMost = (price - perDollar * assetBasis) / (1 - perDollar), room = buyerMost - sellerLeast, fair = room > 1e-6 ? (buyerMost + sellerLeast) / 2 : null, cents = pct(roundTo(perDollar, 3));
  // The same answer as a formula. It holds as long as everything sells at a gain, so it is shown only when it gives the number that was found
  const [formula, exact] = seller === 'cCorp' ? [`(${$(price)} - ${pct(corporateRate)} * ${$(assetBasis)}) // (1 - ${pct(corporateRate)})`, (price - corporateRate * assetBasis) / (1 - corporateRate)]
    : seller === 'sCorp' ? [`${$(price)} + (${pct(ordinaryRate)} - ${pct(gainsRate)}) * ${$(recapture)} // (1 - ${pct(gainsRate)})`, price + ((ordinaryRate - gainsRate) * recapture) / (1 - gainsRate)]
    : [`${$(price)} + ${pct(corporateRate)} * (${$(stockBasis)} - ${$(assetBasis)}) // (1 - ${pct(corporateRate)})`, price + (corporateRate * (stockBasis - assetBasis)) / (1 - corporateRate)];
  const [who, keep, needs] = seller === 'subsidiary' ? ['the parent', 'keeps', 'needs'] : ['the sellers', 'keep', 'need'], extra = sellerLeast - price;
  const kept = (s: Sale, what: string): Working => work(what, s.net, 'usdm', `${s.taxes.length ? s.taxes.map((t) => t.say).join(' ') : 'There is no gain, so there is no tax.'} ${cap(who)} ${keep} ${$(s.net)}.`, s.taxes.length ? `${plus([s.price, ...s.taxes.map((t) => -t.amount)])} = ${$(s.net)}` : undefined);
  const steps = [
    kept(stock, `Kept from selling the shares for ${$(price)}`), kept(asset, `Kept from selling the assets for ${$(price)}`),
    work('Seller’s least for the assets', sellerLeast, 'usdm', Math.abs(extra) < 0.0005 ? `Selling the assets costs no extra tax, so ${who} ${needs} no more than ${$(price)} for them.` : `To keep the same ${$(stock.net)}, ${who} ${needs} ${$(sellerLeast)} for the assets.`, Math.abs(extra) >= 0.0005 && same(exact, sellerLeast) ? `${formula} = ${$(sellerLeast)}` : undefined),
    ...(stepUp > 0 ? [
      work('Step-up', stepUp, 'usdm', `If the buyer buys the assets for ${$(price)}, its tax return starts from there in place of ${some(assetBasis)}, so it can deduct ${$(stepUp)} more.`, assetBasis > 0 ? `${plus([price, -assetBasis])} = ${$(stepUp)}` : undefined),
      ...(saved > 0 ? [
        work('Tax saved each year', saved, 'usdm', `The deductions are spread over ${TAX_LIFE} years. At a tax rate of ${pct(buyerRate)} they save ${$(saved)} a year.`, `${pct(buyerRate)} * ${$(stepUp)} // ${TAX_LIFE} = ${$(saved)}`),
        work('Worth to the buyer', worth, 'usdm', `Discounted at ${pct(discountRate)}, those savings are worth ${$(worth)} today. That is ${cents} of the step-up.`),
      ] : [work('Worth to the buyer', 0, 'usdm', 'The buyer pays no tax, so the deductions save it nothing.')]),
    ] : [work('Step-up', stepUp, 'usdm', stepUp === 0 ? 'The tax return already carries the assets at the price, so buying them gives the buyer nothing more to deduct.' : `The tax return carries the assets at ${$(-stepUp)} more than the price, so a buyer of the assets would lose deductions.`)]),
    work('Buyer’s most for the assets', buyerMost, 'usdm', buyerMost >= 0.0005 ? `The buyer is as well off paying ${$(buyerMost)} for the assets as ${$(price)} for the shares.` : 'The deductions a buyer of the assets would lose are worth at least as much as the shares cost, so it would pay nothing for the assets.', assetBasis > 0 ? `(${$(price)} - ${cents} * ${$(assetBasis)}) // (1 - ${cents}) = ${$(buyerMost)}` : `${$(price)} // (1 - ${cents}) = ${$(buyerMost)}`),
  ];
  return {
    stock, asset, stepUp, saved, worth, perDollar, sellerLeast, buyerMost, room, price: fair, steps,
    say: $(sellerLeast) === $(buyerMost) ? `It makes no difference. ${cap(who)} ${needs} ${$(sellerLeast)} for the assets, and that is also the most the buyer can pay.`
      : fair === null ? `A stock deal is better. ${cap(who)} would need ${$(sellerLeast)} for the assets to keep as much, and the buyer ${buyerMost >= 0.0005 ? `can pay no more than ${$(buyerMost)}` : 'would pay nothing for them'}.` : `Selling the assets works for both. ${cap(who)} ${needs} ${$(sellerLeast)}, and the buyer can pay up to ${$(buyerMost)}. At ${$(fair)}, both are better off than with the shares at ${$(price)}.`,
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
export interface ClosingResult { peg: number; difference: number; /** What working capital does to the price. */ adjustment: number; /** For the shares. Below zero when more comes off the price than there is. */ paid: number; steps: Working[]; say: Rich }

const pegOf = (peg: ClosingInput['peg']): number => (typeof peg === 'number' ? peg : mean(peg));
const adjust = (difference: number, band: number, beyondOnly: boolean): number => (Math.abs(difference) <= band + 1e-9 ? 0 : beyondOnly ? difference - Math.sign(difference) * band : difference);

/** From the headline price to what the sellers are paid. */
export function closingPrice({ headline, cash = 0, debt = 0, peg: given, workingCapital, band = 0, beyondOnly = false }: ClosingInput): ClosingResult {
  onlyNumbers(headline, cash, debt, given, workingCapital, band);
  need(headline > 0, 'The headline price has to be above zero.');
  need(typeof given === 'number' || given.length > 0, 'A peg needs at least one month to take the average of.');
  need(band >= 0 && cash >= 0 && debt >= 0, 'Cash, debt and the band have to be zero or more.');
  const peg = pegOf(given), off = workingCapital - peg, difference = Math.abs(off) < 0.0005 ? 0 : roundTo(off, 9), adjustment = adjust(difference, band, beyondOnly), paid = headline + cash - debt + adjustment, more = difference > 0, zero = (x: number): boolean => Math.abs(x) < 0.0005;
  const gap = `On the day there is ${zero(workingCapital) ? 'none' : $(workingCapital)}, ${$(Math.abs(difference))} ${more ? 'more' : 'less'} than normal.`, end = paid <= -0.0005 ? `What comes off is ${$(-paid)} more than the price${cash > 0 || adjustment > 0 ? ' and what is added to it' : ''}, so there is nothing for the sellers.` : `The sellers get ${some(paid)} at closing.`;
  const words: Rich = difference === 0 ? 'On the day there is exactly that much, so the price does not change.' : adjustment === 0 ? `${gap} That is inside the ${$(band)} both sides agreed to ignore, so the price does not change.`
    : `${gap} ${band > 0 ? (beyondOnly ? `Only what is beyond the band of ${$(band)} counts, so the price goes ${more ? 'up' : 'down'} by ${$(Math.abs(adjustment))}.` : `That is past the band of ${$(band)}, so all of it counts and the price goes ${more ? 'up' : 'down'} by ${$(Math.abs(adjustment))}.`) : more ? `The buyer pays for the extra, dollar for dollar.` : `The buyer will have to put that in, so the price goes down by the same amount.`}`;
  const steps = [
    work('Headline price', headline, 'usdm', `Both sides agreed on ${$(headline)} for the business without cash or debt, and with a normal amount of working capital in it.`),
    ...(cash > 0 ? [work('Cash', cash, 'usdm', `The company has ${$(cash)} of cash. The buyer gets it, so the buyer pays for it.`)] : []),
    ...(debt > 0 ? [work('Debt', -debt, 'usdm', `The company owes ${$(debt)}. That is repaid out of the price, so the sellers get that much less.`)] : []),
    work('Normal working capital', peg, 'usdm', typeof given === 'number' ? `Both sides agreed that ${zero(peg) ? 'no working capital at all' : `${$(peg)} of working capital`} is normal. That is the peg.` : `Working capital averaged ${zero(peg) ? 'zero' : $(peg)} over the last ${given.length === 1 ? 'month' : `${given.length} months`}. That is the peg.`),
    work('Working capital adjustment', adjustment, 'usdm', words, adjustment === 0 ? undefined : `${plus([workingCapital, -peg, ...(beyondOnly && band > 0 ? [more ? -band : band] : [])])} = ${$(adjustment)}`),
    work('Paid for the shares', paid, 'usdm', end, cash || debt || adjustment ? `${plus([headline, ...[cash, -debt, adjustment].filter((x) => x !== 0)])} = ${$(paid)}` : undefined),
  ];
  return { peg, difference, adjustment, paid, steps, say: `${end} The headline price was ${$(headline)}${cash || debt || adjustment ? `, and ${list([...(cash ? [`cash adds ${$(cash)}`] : []), ...(debt ? [`debt takes off ${$(debt)}`] : []), ...(adjustment ? [`working capital ${adjustment > 0 ? 'adds' : 'takes off'} ${$(Math.abs(adjustment))}`] : [])])}` : ', and nothing changes it'}.` };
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
  /** The fee as a share of what is paid for the shares, as a share of the whole business, and for each share. No share of a business that costs nothing, because its cash is worth as much as the price. */
  ofEquity: number;
  ofEv: number | null;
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
  onlyNumbers(perShare, shares, netDebt, fee, rivalWorth);
  need(perShare > 0 && shares > 0 && fee >= 0, 'A break-up fee needs a price, shares, and an amount that is zero or more.');
  need((rivalWorth ?? 0) >= 0, 'What another buyer thinks the shares are worth has to be zero or more.');
  const equity = perShare * shares, ev = equity + netDebt, ofEquity = fee / equity, each = fee / shares, size = ofEquity < COMMON.low - 1e-12 ? 'low' : ofEquity > COMMON.high + 1e-12 ? 'high' : 'common', rivalMost = rivalWorth === undefined ? null : Math.max(0, rivalWorth - fee) / shares, beaten = rivalMost === null ? null : roundTo(rivalMost, 2) > roundTo(perShare, 2);
  const share = pct(roundTo(ofEquity, 4)), range = `${pct(COMMON.low)} to ${pct(COMMON.high)}`;
  const judged = size === 'common' ? `That is inside the ${range} that is common.` : size === 'low' ? `That is below the ${range} that is common, so it does little to hold off other buyers.` : `That is above the ${range} that is common, and a court could find that it keeps other buyers away.`;
  const steps = [
    work('Price for the shares', equity, 'usdm', `${sh(shares)} shares at ${ps(perShare)} come to ${$(equity)}.`, `${sh(shares)} * ${ps(perShare)} = ${$(equity)}`),
    ...(fee > 0 ? [
      work('Fee as a share of that', ofEquity, 'pct', `A fee of ${$(fee)} is ${share} of what is paid for the shares. ${judged}`, `${$(fee)} // ${$(equity)} = ${share}`),
      ...(netDebt !== 0 && ev > 0 ? [work('Fee as a share of the whole business', fee / ev, 'pct', `With ${netDebt > 0 ? `${$(netDebt)} of net debt` : `${$(-netDebt)} more cash than debt`}, the business costs ${$(ev)}, and the fee is ${pct(roundTo(fee / ev, 4))} of that.`, `${$(fee)} // ${$(ev)} = ${pct(roundTo(fee / ev, 4))}`)] : []),
      work('Fee for each share', each, 'ps', `The fee is ${ps(each)} for each target share. The company pays it, so another buyer has to beat ${ps(perShare)} and take that bill on as well.`, `${$(fee)} // ${sh(shares)} = ${ps(each)}`),
    ] : []),
    ...(rivalMost === 0 ? [work('Most another buyer can offer', 0, 'ps', fee > 0 ? `To a buyer that thinks the shares are worth ${some(rivalWorth!)}, the fee of ${$(fee)} leaves nothing to offer.` : 'A buyer that thinks the shares are worth nothing has nothing to offer.')] : []),
    ...(rivalMost ? [work('Most another buyer can offer', rivalMost, 'ps', `A buyer that thinks the shares are worth ${$(rivalWorth!)} ${fee > 0 ? `has ${$(rivalWorth! - fee)} left for them after the fee, which is ${ps(rivalMost)} each` : `can pay ${ps(rivalMost)} for each`}. ${beaten ? 'It can still make a better offer.' : `That does not beat ${ps(perShare)}.`}`, `${fee > 0 ? `(${$(rivalWorth!)} - ${$(fee)})` : $(rivalWorth!)} // ${sh(shares)} = ${ps(rivalMost)}`)] : []),
  ];
  return { equity, ev, ofEquity, ofEv: ev > 0 ? fee / ev : null, each, size, rivalMost, beaten, steps, say: fee > 0 ? `The fee of ${$(fee)} is ${share} of what is paid for the shares, or ${ps(each)} for each one. ${judged}` : `There is no fee, so another buyer only has to beat ${ps(perShare)} a share.` };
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
  onlyNumbers(bids, shares, rate);
  need(bids.length > 0 && shares > 0 && bids.every((b) => isShare(b.chance) && b.perShare > 0), 'Every bid needs a price above zero and a chance between 0% and 100%.');
  need(bids.every((b) => b.fallback >= 0 && (b.reverseFee ?? 0) >= 0 && (b.years ?? 0) >= 0), 'What a share is worth without the deal, the fee and the years have to be zero or more.');
  const all = bids.map((bid): BidWorth => {
    const ifNot = bid.fallback + (bid.reverseFee ?? 0) / shares, worth = presentValue(bid.chance * bid.perShare + (1 - bid.chance) * ifNot, rate, bid.years ?? 0);
    return { bid, ifNot, worth, say: bid.chance === 1 ? `${bid.name} pays ${ps(bid.perShare)} for certain${ps(worth) === ps(bid.perShare) ? '' : `, worth ${ps(worth)} today`}.` : `${bid.name} offers ${ps(bid.perShare)} with a chance of ${pct(bid.chance)} of closing. If it falls through, a share is worth ${ps(ifNot)}${bid.reverseFee ? `, with ${ps(bid.reverseFee / shares)} of that from the fee the bidder owes` : ''}. Together that is worth ${ps(worth)} today.` };
  }).sort((x, y) => y.worth - x.worth), best = all[0], top = all.reduce((x, y) => (roundTo(y.bid.perShare, 2) > roundTo(x.bid.perShare, 2) ? y : x)), level = all.filter((x) => ps(x.worth) === ps(best.worth));
  const counted = [...(rate > 0 && bids.some((b) => (b.years ?? 0) > 0) ? ['the wait'] : []), ...(bids.some((b) => b.chance < 1) ? ['the chance that a deal falls through'] : [])];
  return { bids: all, say: `${level.length > 1 ? `${list(level.map((x) => x.bid.name))} come out the same` : `${best.bid.name} comes first`}, at ${ps(best.worth)} a share${counted.length ? `, once ${list(counted)} ${counted.length > 1 ? 'are' : 'is'} counted` : ''}.${level.includes(top) ? '' : ` ${top.bid.name} offers more, ${ps(top.bid.perShare)}, and that is worth ${ps(top.worth)}.`}` };
}
