/**
 * Selling and buying back shares: an IPO, the greenshoe, a follow-on, a rights offering, a convertible bond and an accelerated buyback.
 * Shares are in millions, prices are dollars a share, and amounts are in millions of dollars. Every function takes its own small set of inputs.
 */
import type { Rich } from '~/core/exercise';
import { say } from '~/core/fmt';
import { $, pct } from '../events/words';
import { allFinite, need, num, plus, ps, sh, work, type Working } from '../tvm';
import { priceAt } from './bond';

const above = (x: number, what: string): void => need(Number.isFinite(x) && x > 0, `${what} has to be above zero.`);
const notBelow = (x: number, what: string): void => need(Number.isFinite(x) && x >= 0, `${what} cannot be below zero.`);
const shares = (x: number): string => `${sh(x)} shares`;

// ------------------------------------------------------------------------------------------------ going public

export interface IpoInput {
  /** Shares before the sale. */
  existing: number;
  /** New shares the company sells, and old ones that owners sell. */
  primary: number;
  secondary?: number;
  /** The price the evening before trading. */
  price: number;
  /** What the banks keep, as a share of everything sold. Up to 7% on smaller deals. */
  spread?: number;
  /** Where the first day of trading ends. */
  close?: number;
  /** What each share is thought to be worth once it trades. */
  worth?: number;
}
export interface Ipo {
  preMoney: number;
  postMoney: number;
  sharesAfter: number;
  sold: number;
  /** Before the banks’ part. */
  raised: number;
  toCompany: number;
  toSellers: number;
  /** The banks’ part of all of it. */
  spread: number;
  /** After the banks’ part. */
  netToCompany: number;
  /** What the buyers in the IPO own. */
  newHolders: number;
  /** How far the price is below what a share is worth. Null without `worth`. */
  discount: number | null;
  /** The first day’s jump, what selling at that price would have brought on top, and how many shares would have raised the same. Null without `close`. */
  jump: number | null;
  leftOnTable: number | null;
  sharesNeeded: number | null;
  steps: Working[];
  say: Rich;
}
/** An IPO at one price: who sells, who gets the cash, what the company is worth, and what the first day says about the price. */
export function ipo({ existing, primary, secondary = 0, price, spread = 0.07, close, worth }: IpoInput): Ipo {
  above(existing, 'The number of shares before the sale'); above(price, 'The price'); notBelow(primary, 'The number of new shares'); notBelow(secondary, 'The number of old shares sold');
  need(primary + secondary > 0, 'An IPO has to sell some shares.'); need(secondary <= existing, 'Owners cannot sell more shares than there are.'); need(spread >= 0 && spread < 1, 'The banks’ part lies between 0% and 100%.');
  const sold = primary + secondary, sharesAfter = existing + primary, preMoney = existing * price, postMoney = sharesAfter * price, raised = sold * price, toCompany = primary * price, toSellers = secondary * price, fee = spread * raised, netToCompany = toCompany * (1 - spread);
  const jump = close === undefined ? null : close / price - 1, leftOnTable = close === undefined ? null : sold * (close - price), sharesNeeded = close === undefined ? null : raised / close;
  return {
    preMoney, postMoney, sharesAfter, sold, raised, toCompany, toSellers, spread: fee, netToCompany, newHolders: sold / sharesAfter, discount: worth === undefined ? null : 1 - price / worth, jump, leftOnTable, sharesNeeded,
    steps: [
      work('Pre-money', preMoney, 'usdm', 'The shares there were before, at the price of the sale.', `${sh(existing)} * ${ps(price)} = ${$(preMoney)}`),
      work('Sold', raised, 'usdm', secondary ? `Buyers take ${shares(sold)}: ${sh(primary)} new ones and ${sh(secondary)} from owners.` : `Buyers take ${shares(sold)}, and all of them are new.`, `${sh(sold)} * ${ps(price)} = ${$(raised)}`),
      ...(secondary ? [work('To the company', toCompany, 'usdm', `${primary ? 'Only the new shares bring the company cash. The other' : 'Only new shares would bring the company cash, and there are none. The'} ${$(toSellers)} ${!spread ? 'goes to the owners who sold' : primary ? 'is for the owners who sold, and the banks take their part from that too' : 'is for the owners who sold, less the banks’ part'}.`, `${sh(primary)} * ${ps(price)} = ${$(toCompany)}`)] : []),
      ...(primary ? [work('After the banks’ part', netToCompany, 'usdm', `The banks keep ${pct(spread)}.`, `${$(toCompany)} * (1 - ${pct(spread)}) = ${$(netToCompany)}`)] : []),
      work('Post-money', postMoney, 'usdm', primary ? 'Count the new shares as well. That is what all the shares are worth once the new money is in.' : 'There are no new shares, so all of them together are worth the same after as before.', `${sh(sharesAfter)} * ${ps(price)} = ${$(postMoney)}`),
      work('What the buyers own', sold / sharesAfter, 'pct', 'Their shares out of all the shares there are afterward.', `${sh(sold)} / ${sh(sharesAfter)} = ${pct(sold / sharesAfter)}`),
      ...(worth === undefined ? [] : [work('Discount', 1 - price / worth, 'pct', price < worth ? 'New investors want something for the risk of buying a stock nobody has traded yet.' : price === worth ? 'The price is what a share is thought to be worth, so new investors get nothing for the risk of buying a stock nobody has traded yet.' : 'The price is above what a share is thought to be worth, so buyers may stay away.', `1 - ${ps(price)} / ${ps(worth)} = ${pct(1 - price / worth)}`)]),
      ...(close === undefined ? [] : [work(close >= price ? 'Left on the table' : 'Better than the market', Math.abs(leftOnTable!), 'usdm', close > price ? `People were ready to pay ${ps(close)} a day later. The gain went to whoever got shares.` : close < price ? `The stock closed at ${ps(close)}, so the sellers got more than the market would have paid a day later.` : 'The stock closed where it was sold.', close >= price ? `${sh(sold)} * (${ps(close)} - ${ps(price)}) = ${$(leftOnTable!)}` : `${sh(sold)} * (${ps(price)} - ${ps(close)}) = ${$(-leftOnTable!)}`)]),
    ],
    say: `${primary ? `The company sells ${secondary ? `${sh(primary)} of the ${shares(sold)}` : shares(sold)} at ${ps(price)} and keeps ${$(netToCompany)} after the banks’ part` : `Owners sell ${shares(sold)} at ${ps(price)}, and the company gets no cash`}. All its shares are worth ${$(postMoney)} afterward, and the new holders own ${pct(sold / sharesAfter)}.${jump === null || !jump ? '' : jump > 0 ? ` The stock then rose ${pct(jump)}, which left ${$(leftOnTable!)} on the table.` : ` The stock then fell ${pct(-jump)}.`}`,
  };
}
/** The same IPO at the low end, the middle and the top of its price range. */
export function ipoRange(input: Omit<IpoInput, 'price'>, low: number, high: number): { price: number; result: Ipo }[] {
  need(high >= low, 'The top of a range cannot be below its low end.');
  return [low, (low + high) / 2, high].map((price) => ({ price, result: ipo({ ...input, price }) }));
}

export interface Greenshoe {
  /** What the banks sold beyond the deal, and where they get those shares. */
  owed: number;
  fromCompany: number;
  fromMarket: number;
  /** What the company sells in the end, and what it raises before the banks’ part. */
  sold: number;
  raised: number;
  /** Made or lost on the extra shares by buying them at another price. The banks’ usual part of what they sell comes on top, on these shares as on the others. */
  banks: number;
  steps: Working[];
  say: Rich;
}
/**
 * The banks sell more shares than the deal has, and owe the rest. Above the IPO price they buy them from the company, below it in the market.
 * `size` is the option, 15% at most. `beyond` is shares sold on top of the option, which nothing protects.
 */
export function greenshoe({ base, price, later, size = 0.15, beyond = 0 }: { base: number; price: number; later: number; size?: number; beyond?: number }): Greenshoe {
  above(base, 'The number of shares in the deal'); above(price, 'The IPO price'); notBelow(later, 'The later price'); notBelow(beyond, 'What is sold beyond the option');
  need(size >= 0 && size <= 0.15 + 1e-9, 'The option covers at most 15% of the deal.');
  const option = base * size, owed = option + beyond, up = later > price, same = later === price, use = up && option > 0, fromCompany = use ? option : 0, fromMarket = owed - fromCompany, sold = base + fromCompany, raised = sold * price, banks = fromMarket * (price - later) + 0;
  return {
    owed, fromCompany, fromMarket, sold, raised, banks,
    steps: [
      work('Sold by the banks', base + owed, 'shares', !owed ? 'They sell what the company set out to sell, and owe nobody a share.' : !option ? `They sell ${sh(beyond)} more than the company set out to sell, and no option covers that.` : `They sell ${sh(owed)} more than the company set out to sell${beyond ? `, and ${sh(beyond)} of that is not covered by the option` : ''}.`, owed ? `${sh(base)} + ${sh(owed)} = ${sh(base + owed)}` : undefined),
      ...(option ? [work('Taken from the company', fromCompany, 'shares', use ? `The stock is at ${ps(later)}, so the option to buy at ${ps(price)} is worth using.` : same ? `The stock is at ${ps(later)} as well, so the option is worth nothing and is left to run out.` : `The stock is at ${ps(later)}. Nobody pays the company ${ps(price)} for that, so the option is left to run out.`)] : []),
      ...(owed ? [work('Bought in the market', fromMarket, 'shares', fromMarket < 1e-9 ? 'The option covers everything the banks owe.' : use ? 'The option does not cover all of it. The rest has to be bought at the higher price.' : up ? 'There is no option, so all of it has to be bought at the higher price.' : `They buy what they owe in the market.${same ? '' : ' That buying helps to hold the price up in the first weeks.'}`)] : []),
      work('The company raises', raised, 'usdm', use ? 'It sells the extra shares too, so there are more shares and more cash.' : 'It raises what it set out to raise, and no extra shares come on top.', `${sh(sold)} * ${ps(price)} = ${$(raised)}`),
      ...(owed ? [work('The banks make', banks, 'usdm', fromMarket < 1e-9 || same ? 'They buy the extra shares back at the price they sold them for, so nothing comes on top of their usual part of the sale.' : `They sold ${up ? 'low and had to buy back higher' : 'high and bought back lower'}. This is apart from their usual part of the sale.`, fromMarket < 1e-9 || same ? undefined : `${sh(fromMarket)} * (${ps(price)} - ${ps(later)}) = ${$(banks)}`)] : []),
    ],
    say: !owed ? `The banks sold no extra shares, so the company raises ${$(raised)} wherever the stock goes.` : use ? `At ${ps(later)} the banks buy ${shares(fromCompany)} from the company at ${ps(price)}. It raises ${$(raised)}.${banks < -1e-9 ? ` They lose ${$(-banks)} on the shares the option does not cover.` : ''}` : `At ${ps(later)} the banks buy the ${shares(owed)} they owe in the market. The company raises ${$(raised)}${same ? '' : banks > 0 ? `, and the banks make ${$(banks)} on top of their usual part` : `, and the banks lose ${$(-banks)}`}.`,
  };
}

// ------------------------------------------------------------------------------------------------ selling more later

export interface FollowOn {
  offer: number;
  raised: number;
  sharesAfter: number;
  /** What a share should be worth if the sale tells people nothing new. */
  fair: number;
  /** What the discount costs each old share. */
  cost: number;
  /** The part of the company the old holders keep. */
  kept: number;
  /** `change` is null when there was no profit to begin with. `needed` is what the new money has to earn after tax to make up for the new shares, and zero for a loss. */
  eps: { before: number; after: number; change: number | null; needed: number } | null;
  steps: Working[];
  say: Rich;
}
/** A listed company sells new shares a little below the market. */
export function followOn({ existing, price, newShares, discount = 0, netIncome }: { existing: number; price: number; newShares: number; discount?: number; netIncome?: number }): FollowOn {
  above(existing, 'The number of shares'); above(price, 'The share price'); above(newShares, 'The number of new shares'); need(discount >= 0 && discount < 1, 'A discount lies between 0% and 100%.');
  const offer = price * (1 - discount), raised = offer * newShares, sharesAfter = existing + newShares, fair = (existing * price + raised) / sharesAfter, cost = price - fair, kept = existing / sharesAfter;
  const before = (netIncome ?? 0) / existing, after = (netIncome ?? 0) / sharesAfter, eps = netIncome === undefined ? null : { before, after, change: before > 0 ? after / before - 1 : null, needed: Math.max(0, before) * newShares };
  return {
    offer, raised, sharesAfter, fair, cost, kept, eps,
    steps: [
      work('Raised', raised, 'usdm', discount ? `To sell this many shares at once the company goes ${pct(discount)} below the market.` : 'The new shares are sold at the market price.', `${sh(newShares)} * ${ps(offer)} = ${$(raised)}`),
      work('Price afterward', fair, 'ps', 'Add the cash to what the company was worth, and divide by all the shares.', `(${sh(existing)} * ${ps(price)} + ${$(raised)}) / ${sh(sharesAfter)} = ${ps(fair)}`),
      work('Cost to old holders', cost, 'ps', !discount ? 'Selling at the market price takes nothing from them. They own a smaller part of a company with more cash.' : `The discount is a ${discount < 0.1 ? 'small ' : ''}gift to the buyers, and the old holders pay for it.`, `${ps(price)} - ${ps(fair)} = ${ps(cost)}`),
      ...(eps ? [work('Earnings per share', after, 'ps', before > 0 ? `The same profit is spread over more shares, so it falls from ${ps(before)}. The new money has to earn ${$(eps.needed)} a year after tax to make up for it.` : before < 0 ? `The same loss is spread over more shares, so it is smaller for each of them than the ${ps(-before)} before. The company does not lose less.` : 'There is no profit to spread over the shares, old or new.', `${$(netIncome!)} / ${sh(sharesAfter)} = ${ps(after)}`)] : []),
    ],
    say: `The company raises ${$(raised)}. If the sale tells people nothing new, the stock ${ps(price) === ps(fair) ? `stays ${discount ? 'close to' : 'at'} ${ps(price)}` : `goes from ${ps(price)} to ${ps(fair)}`}, and the old holders own ${pct(kept)} of the company.`,
  };
}

export interface Rights {
  newShares: number;
  raised: number;
  /** The theoretical ex-rights price: what a share should trade at once the right has come off it. */
  exRights: number;
  /** Worth of the right that comes with one old share, and of the right to buy one new share. */
  perOldShare: number;
  perNewShare: number;
  /** One old holding after using the rights, selling them, or doing nothing, in dollars for each old share. */
  holder: { use: number; sell: number; nothing: number };
  steps: Working[];
  say: Rich;
}
/** The company offers its own shareholders `give` new shares for every `for` they have, at a price below the market. */
export function rightsOffering(o: { existing: number; price: number; give: number; for: number; at: number }): Rights {
  const { existing, price, give, at } = o, per = o.for;
  above(existing, 'The number of shares'); above(price, 'The share price'); above(give, 'The number of new shares'); above(per, 'The number of old shares'); notBelow(at, 'The price of the new shares');
  need(at <= price, 'Nobody uses a right to pay more than the market price.');
  const newShares = (existing * give) / per, raised = newShares * at, exRights = at === price ? price : (per * price + give * at) / (per + give), perOldShare = price - exRights, perNewShare = exRights - at, worthless = at === price;
  return {
    newShares, raised, exRights, perOldShare, perNewShare, holder: { use: ((per + give) * exRights - give * at) / per, sell: exRights + perOldShare, nothing: exRights },
    steps: [
      work('Raised', raised, 'usdm', `Every ${per === 1 ? 'old share' : `${num(per)} old shares`} may buy ${num(give)}, so there are ${sh(newShares)} new ones.`, `${sh(newShares)} * ${ps(at)} = ${$(raised)}`),
      work('Price after the rights come off', exRights, 'ps', `Take ${per === 1 ? '1 old share' : `${num(per)} old shares`} at the market price and ${num(give)} new ${give === 1 ? 'one' : 'ones'} at ${worthless ? 'the same price' : 'the lower price'}, and average them.`, `(${num(per)} * ${ps(price)} + ${num(give)} * ${ps(at)}) / (${num(per)} + ${num(give)}) = ${ps(exRights)}`),
      work('Worth of the right to one new share', perNewShare, 'ps', 'What the share is worth, less what the holder pays for it.', `${ps(exRights)} - ${ps(at)} = ${ps(perNewShare)}`),
      work('For each old share', perOldShare, 'ps', worthless ? 'The new shares cost what the old ones do, so the right is worth nothing and nobody loses anything.' : 'What an old share loses when the right comes off it. A holder who does nothing loses this, and one who uses or sells the right is no worse off.', `${ps(price)} - ${ps(exRights)} = ${ps(perOldShare)}`),
    ],
    say: worthless ? `The new shares cost what the old ones do, so the stock should stay at ${ps(price)} and the rights are worth nothing.` : `The stock should trade at ${ps(exRights)} once the rights come off, down from ${ps(price)}. The right that comes with each old share is worth ${ps(perOldShare)}, so nobody loses who uses it or sells it.`,
  };
}

// ------------------------------------------------------------------------------------------------ convertible bonds

export interface ConvertibleInput {
  /** The whole issue. */
  amount: number;
  coupon: number;
  years: number;
  perYear?: number;
  /** What a normal bond of this company would pay. */
  straight: number;
  /** The stock today, and the price at which the bond turns into shares. */
  stock: number;
  conversionPrice: number;
  /** What the bond trades at for each $1,000. At face value unless you say. */
  trades?: number;
}
export interface ConvertibleBond {
  /** Shares for each $1,000, and for the whole issue. */
  ratio: number;
  shares: number;
  /** How far the stock is below the conversion price, which is what a new issue is sold on. Below zero when it is above it. */
  premium: number;
  /** For each $1,000: the shares today, and the bond with no right to convert. */
  parity: number;
  floor: number;
  /** The most of the two. It should not trade below this. */
  least: number;
  /** What the holder pays above the shares, and above the bond. */
  overParity: number;
  overFloor: number;
  /** Interest the company saves in a year against a normal bond. */
  saved: number;
  /** On the last day, at a stock price. */
  atEnd(stock: number): { converts: boolean; /** For each $1,000. */ holder: number; /** Shares handed over, what they are worth above the debt they replace, and the interest saved by then. No time value. */ shares: number; given: number; savedInAll: number; better: boolean; say: Rich };
  /** The stock price at the end where the shares given up cost as much as the interest saved. Null when this bond pays more than a normal one: then that one is cheaper at any price. */
  even: number | null;
  steps: Working[];
  say: Rich;
}
/** A bond the holder can swap for shares: what each side gets, and what the company saves and risks against a normal bond. */
export function convertibleBond({ amount, coupon, years, perYear = 1, straight, stock, conversionPrice, trades = 1000 }: ConvertibleInput): ConvertibleBond {
  above(amount, 'The amount'); above(years, 'The number of years'); above(stock, 'The stock price'); above(conversionPrice, 'The conversion price'); above(trades, 'The price of the bond'); notBelow(coupon, 'The coupon'); need(allFinite(straight) && straight > -1, 'The yield of a normal bond has to be a number.');
  const ratio = 1000 / conversionPrice, all = amount / conversionPrice, premium = conversionPrice / stock - 1, cheaper = coupon < straight - 1e-12, dearer = coupon > straight + 1e-12, parity = ratio * stock, floor = priceAt({ coupon, years, perYear }, straight) * 10, least = Math.max(parity, floor), saved = amount * (straight - coupon), even = dearer ? null : conversionPrice + (saved * years) / all;
  return {
    ratio, shares: all, premium, parity, floor, least, overParity: trades / parity - 1, overFloor: trades / floor - 1, saved, even,
    atEnd(later) {
      notBelow(later, 'The later stock price');
      const converts = later > conversionPrice, given = converts ? all * (later - conversionPrice) : 0, savedInAll = saved * years, better = savedInAll >= given;
      return { converts, holder: converts ? ratio * later : 1000, shares: converts ? all : 0, given, savedInAll, better, say: converts ? `At ${ps(later)} holders take ${shares(all)} worth ${$(all * later)} for the ${$(amount)} they lent. That costs the old shareholders ${$(given)}, and ${cheaper ? `lower interest saved ${$(savedInAll)}` : dearer ? `interest cost ${$(-savedInAll)} more on top` : 'the interest saved nothing'}.` : `At ${ps(later)} the shares are worth no more than the ${$(amount)} that was lent, so holders want their money back. ${cheaper ? `The company had cheap debt and saved ${$(savedInAll)} of interest.` : dearer ? `The company paid ${$(-savedInAll)} more interest than on a normal bond, and got nothing for it.` : 'The company paid what it would have paid on a normal bond.'}` };
    },
    steps: [
      work('Shares for each $1,000', ratio, 'num', 'Divide by the price at which it converts.', `1000 / ${ps(conversionPrice)} = ${num(ratio, 4)}`),
      work('Conversion premium', premium, 'pct', premium > 1e-9 ? 'How far the stock has to rise to reach the conversion price. From there on the shares are worth more than the money that was lent.' : premium < -1e-9 ? 'The stock is above the conversion price already, so the shares are worth more than the money that was lent.' : 'The stock is at the conversion price, so the shares are worth just the money that was lent.', `${ps(conversionPrice)} / ${ps(stock)} - 1 = ${pct(premium)}`),
      work('Parity', parity, 'usd', 'What the shares would fetch today.', `${num(ratio, 4)} * ${ps(stock)} = ${ps(parity)}`),
      work('Bond floor', floor, 'usd', `What it would be worth with no right to convert: its payments at the ${pct(straight)} a normal bond pays.`),
      work(dearer ? 'More interest a year' : 'Interest saved a year', Math.abs(saved), 'usdm', dearer ? 'What this bond costs, less what a normal one would.' : 'What a normal bond would cost, less what this one does.', dearer ? `${$(amount)} * (${pct(coupon)} - ${pct(straight)}) = ${$(-saved)}` : `${$(amount)} * (${pct(straight)} - ${pct(coupon)}) = ${$(saved)}`),
      ...(cheaper && even !== null ? [work('Even at the end', even, 'ps', `Add the interest saved over ${say(years, 'years')}, for each share. Above this price a normal bond would have been the cheaper one, before tax.`, `${ps(conversionPrice)} + ${$(saved * years)} / ${sh(all)} = ${ps(even)}`)] : []),
    ],
    say: `Each $1,000 can become ${num(ratio)} shares, so holders are agreeing to ${ps(conversionPrice)} a share when the stock is at ${ps(stock)}. ${cheaper ? `For the right to swap, holders accept ${pct(coupon)} and not ${pct(straight)}, which saves the company ${$(saved)} a year.` : dearer ? `The company still pays ${pct(coupon)}, and ${pct(straight)} would do without the shares. That costs it ${$(-saved)} a year, so it should not sell this bond.` : `The company still pays the ${pct(straight)} it would pay without the shares, so it gives them away for nothing.`}`,
  };
}

// ------------------------------------------------------------------------------------------------ buying back all at once

export interface Accelerated {
  /** Shares handed over on the first day, in all, and at the end. The last is below zero when the company has to give some back. */
  first: number;
  total: number;
  last: number;
  /** What each share cost in the end. */
  paid: number;
  /** Shares left, and earnings per share if you gave net income. */
  sharesAfter: number;
  eps: { before: number; after: number } | null;
  steps: Working[];
  say: Rich;
}
/**
 * An accelerated buyback: the company pays a bank everything on day one and gets most of the shares at once. The bank buys them back in the market over
 * the next weeks or months, and the average price on the way, less a small discount, decides how many there are in all.
 */
export function acceleratedBuyback({ amount, price, average, discount = 0, upfront = 0.8, existing, netIncome }: { amount: number; price: number; average: number; /** Dollars a share off the average. */ discount?: number; upfront?: number; existing: number; netIncome?: number }): Accelerated {
  above(amount, 'The amount'); above(price, 'The share price'); above(average - discount, 'The average price less the discount'); above(existing, 'The number of shares'); notBelow(discount, 'The discount'); need(upfront >= 0 && upfront <= 1, 'The part that comes first lies between 0% and 100%.');
  const first = (amount * upfront) / price, paid = average - discount, total = amount / paid, last = total - first, sharesAfter = existing - total;
  need(sharesAfter > 0, 'A company cannot buy back all of its shares.');
  const eps = netIncome === undefined ? null : { before: netIncome / existing, after: netIncome / sharesAfter };
  return {
    first, total, last, paid, sharesAfter, eps,
    steps: [
      work('First day', first, 'shares', upfront ? `The company pays all ${$(amount)}. The bank borrows shares and hands over ${upfront === 1 ? 'all' : pct(upfront)} of the money’s worth at today’s price.` : `The company pays all ${$(amount)}, and the bank hands over nothing yet.`, `${$(amount)} * ${pct(upfront)} / ${ps(price)} = ${sh(first)}`),
      work('In all', total, 'shares', `The stock averages ${ps(average)} while the bank buys${discount ? `, and the company gets ${ps(discount)} a share off` : ''}.`, `${$(amount)} / ${discount ? `(${ps(average)} - ${ps(discount)})` : ps(average)} = ${sh(total)}`),
      work('At the end', last, 'shares', Math.abs(last) < 1e-9 ? 'The company got all of them on the first day, so nobody owes anything.' : last > 0 ? 'The bank hands over the rest.' : 'The stock rose so much that the company got too many on the first day. It gives some back, or pays the bank.', `${sh(total)} - ${sh(first)} = ${sh(last)}`),
      ...(eps ? [work('Earnings per share', eps.after, 'ps', eps.before > 0 ? `The same profit is spread over fewer shares. It was ${ps(eps.before)}. This leaves out what the ${$(amount)} would have earned.` : eps.before < 0 ? `The same loss is spread over fewer shares, so it is bigger for each of them than the ${ps(-eps.before)} before. This leaves out what the ${$(amount)} would have earned.` : 'There is no profit to spread over the shares.', `${$(netIncome!)} / ${sh(sharesAfter)} = ${ps(eps.after)}`)] : []),
    ],
    say: `The company pays ${$(amount)} and gets ${shares(total)} at ${ps(paid)} each. ${last < -1e-9 ? `It had ${sh(first)} on the first day, so it gives ${sh(-last)} back or pays for them.` : `${!first ? 'All of them come at the end.' : last < 1e-9 ? 'All of them come on the first day, so the share count falls at once.' : `${pct(first / total)} of them come on the first day, so the share count falls at once.`} Had the average price been higher, it would have got fewer.`}`,
  };
}
