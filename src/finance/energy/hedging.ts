/**
 * Hedges on oil and gas: what each kind pays for a barrel, the price a producer really gets, a book of them over several quarters, and what a book is worth today.
 * Everything is for one barrel (or one mcf) unless it says millions. A premium counts on the day the hedge pays out.
 */
import type { Block, ChartSpec } from '~/core/exercise';
import { fmt } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { about, allFinite, growthFactor, need, num, plus, ps, times, work, type Working } from '../tvm';
import { at, notBelow, positive, share } from './units';

export type Hedge =
  | { kind: 'swap'; price: number }
  | { kind: 'put'; floor: number; premium?: number }
  | { kind: 'collar'; floor: number; cap: number; premium?: number }
  /** A collar with a second put sold further down, at `sold`. */
  | { kind: 'three-way'; sold: number; floor: number; cap: number; premium?: number }
  /** Fixes the gap between the local price and the benchmark. Below zero when the local price is lower. */
  | { kind: 'basis'; gap: number };
export type HedgeKind = Hedge['kind'];

/** Each kind in words. */
export const HEDGES: Record<HedgeKind, { name: string; what: string; cost: string; when: string }> = {
  swap: { name: 'Swap', what: 'It fixes one price. The other side pays the difference when the market is lower, and the producer pays it when the market is higher.', cost: 'There is nothing to pay up front. The cost is giving up every dollar above the fixed price.', when: 'Use it to protect debt payments or a drilling plan that needs a known price.' },
  put: { name: 'Put', what: 'It sets a lowest price and leaves the upside alone.', cost: 'The producer pays a premium, and the most it can lose on the hedge is that premium.', when: 'Use it when prices may well rise and the company can afford the premium.' },
  collar: { name: 'Collar', what: 'The producer buys a put for a floor and sells a call to pay for it. It gets the market price between the two.', cost: 'A costless collar has no premium. The cost is everything above the cap.', when: 'Use it when a range of prices is good enough.' },
  'three-way': { name: 'Three-way collar', what: 'It is a collar with one more put sold below the floor, which pays for a higher floor or a higher cap.', cost: 'The floor stops working once the market falls below the put that was sold. From there the producer gets the market price plus a fixed amount.', when: 'Use it only if the company can live with a deep fall in prices, because that is when it stops protecting.' },
  basis: { name: 'Basis swap', what: 'It fixes the gap between the local price and the benchmark. It does nothing about the benchmark itself.', cost: 'There is nothing to pay up front. The producer gives up the gain if the local gap gets better.', when: 'Use it when pipelines out of the area are full and the local price could fall away from the benchmark.' },
};

function checkHedge(h: Hedge): void {
  if (h.kind === 'basis') return need(Number.isFinite(h.gap), 'The gap has to be a number.');
  if (h.kind === 'swap') return positive('A swap needs a price above zero.', h.price);
  notBelow('A premium is zero or more.', h.premium ?? 0);
  positive('A floor has to be above zero.', h.floor);
  if (h.kind !== 'put') need(h.cap >= h.floor, 'The cap cannot be below the floor.');
  if (h.kind === 'three-way') need(h.sold > 0 && h.sold <= h.floor, 'The put that is sold cannot be above the floor.');
}
/** What the hedge pays on one barrel when it settles. Below zero, the producer pays. `local` is what the producer’s own barrel sells for, and only a basis swap looks at it. */
export function payoff(h: Hedge, market: number, local = market): number {
  checkHedge(h);
  need(allFinite(market, local), 'The market price has to be a number.');
  if (h.kind === 'swap') return h.price - market;
  if (h.kind === 'basis') return h.gap - (local - market);
  const floor = Math.max(0, h.floor - market), cap = h.kind === 'put' ? 0 : Math.max(0, market - h.cap), below = h.kind === 'three-way' ? Math.max(0, h.sold - market) : 0;
  return floor - cap - below - (h.premium ?? 0);
}

/** One barrel at one market price: what it sells for, what the hedge pays, and what the producer ends up with. */
export function settle(h: Hedge, market: number, local = market): { hedge: number; realized: number; steps: Working[] } {
  const hedge = payoff(h, market, local), realized = local + hedge, premium = h.kind === 'swap' || h.kind === 'basis' ? 0 : h.premium ?? 0, paid = hedge + premium;
  const says = (): string => {
    const at = `The market is at ${ps(market)}.`;
    if (h.kind === 'swap') return market < h.price ? `${at} The swap fixed ${ps(h.price)}, so the other side pays the difference.` : market > h.price ? `${at} The swap fixed ${ps(h.price)}, so the producer pays the difference.` : `${at} That is the fixed price, so nobody pays anything.`;
    if (h.kind === 'basis') {
      // Less than half a cent is nothing: it is written as $0.00.
      const none = (x: number): boolean => Math.abs(x) < 0.005, gap = local - market, side = (x: number): string => `${ps(Math.abs(x))} ${x < 0 ? 'below' : 'above'}`;
      return `The local price is ${none(gap) ? 'the same as' : side(gap)} the benchmark, and the hedge fixed ${none(h.gap) ? 'the two at the same price' : `${none(gap) ? 'it' : 'that gap'} at ${side(h.gap)}`}. ${none(paid) ? 'Nobody pays anything.' : paid > 0 ? 'The other side pays the difference.' : 'The producer pays the difference.'}`;
    }
    if (h.kind === 'three-way' && market < h.sold) return `${at} That is below both puts. The floor pays ${ps(h.floor - market)} and the put that was sold costs ${ps(h.sold - market)}, so the hedge pays the ${ps(h.floor - h.sold)} between them and no more.`;
    if (market < h.floor) return `${at} That is below the floor of ${ps(h.floor)}, so the hedge pays the difference.`;
    if (h.kind !== 'put' && market > h.cap) return `${at} That is above the cap of ${ps(h.cap)}, so the producer pays the difference.`;
    return `${at} ${h.kind === 'put' ? `That is not below the floor of ${ps(h.floor)}` : `That is between the floor of ${ps(h.floor)} and the cap of ${ps(h.cap)}`}, so nothing is paid.`;
  };
  return { hedge, realized, steps: [
    work('What the hedge pays', paid, 'ps', says()),
    ...(premium ? [work('After the premium', hedge, 'ps', 'Take off what the hedge cost to buy.', `${plus([paid, -premium], ps)} = ${ps(hedge)}`)] : []),
    work('What the barrel brings in', realized, 'ps', `The barrel is sold at the ${local === market ? 'market price' : `local price of ${ps(local)}`} as always. Add what the hedge pays, or take off what it costs.`, `${plus([local, hedge], ps)} = ${ps(realized)}`),
  ] };
}

const label = (h: Hedge): string => (h.kind === 'swap' ? `Swap at ${ps(h.price)}` : h.kind === 'put' ? `Put at ${ps(h.floor)}` : h.kind === 'collar' ? `Collar ${ps(h.floor)} to ${ps(h.cap)}` : h.kind === 'three-way' ? `Three-way ${ps(h.sold)}, ${ps(h.floor)} and ${ps(h.cap)}` : `Basis swap at ${h.gap < 0 ? '-' : ''}${ps(Math.abs(h.gap))}`);
/** What a barrel brings in under each hedge at each market price. */
export const hedgeTable = (hedges: readonly Hedge[], markets: readonly number[]): Extract<Block, { type: 'table' }> => ({ type: 'table', head: ['Market price', ...markets.map(ps)], rows: [['No hedge', ...markets.map((m) => fmt(m, 'ps'))], ...hedges.map((h) => [label(h), ...markets.map((m) => fmt(m + payoff(h, m), 'ps'))])] });
export const payoffChart = (hedges: readonly Hedge[], from: number, to: number, points = 41): Extract<ChartSpec, { kind: 'line' }> => {
  const x = Array.from({ length: points }, (_, i) => from + ((to - from) * i) / (points - 1));
  return { kind: 'line', title: 'What a barrel brings in', unit: 'ps', xLabel: 'Market price', x: x.map((m) => Math.round(m * 100) / 100), series: [{ name: 'No hedge', values: x }, ...hedges.map((h) => ({ name: label(h), values: x.map((m) => m + payoff(h, m)) }))] };
};

export interface Realized { /** Millions. */ sales: number; settled: number; total: number; /** For each barrel really produced. */ average: number; hedgedShare: number; /** Millions of barrels hedged that were never produced, and what they made or lost. */ extra: number; extraMade: number; steps: Working[] }
/** A period’s barrels, some of them hedged. Volumes are in millions of barrels. */
export function realizedPrice({ volume, hedged, hedge, market, local = market }: { volume: number; hedged: number; hedge: Hedge; market: number; local?: number }): Realized {
  positive('This needs barrels to sell.', volume);
  notBelow('What is hedged is zero or more.', hedged);
  const each = payoff(hedge, market, local), sales = volume * local, settled = hedged * each, total = sales + settled, average = total / volume, extra = Math.max(0, hedged - volume), extraMade = extra * each, hedgedShare = hedged / volume, here = local === market ? 'market' : 'local', premium = 'premium' in hedge ? hedge.premium ?? 0 : 0, gross = each + premium;
  const nothing = Math.abs(gross) < 0.005, perBarrel = !premium ? (nothing ? 'pays nothing on them' : gross > 0 ? `pays ${ps(gross)} on each` : `costs ${ps(-gross)} on each`) + '.'
    : nothing ? `pays nothing on them, and each one cost a premium of ${ps(premium)}.`
    : gross < 0 ? `costs ${ps(-gross)} on each. With the premium of ${ps(premium)} that is ${ps(-each)}.` : `pays ${ps(gross)} on each. After the premium of ${ps(premium)} that ${each < 0 ? `leaves a cost of ${ps(-each)}` : `is ${ps(each)}`}.`;
  return { sales, settled, total, average, hedgedShare, extra, extraMade, steps: [
    work(`Sales at the ${here} price`, sales, 'usdm', `All ${num(volume)}m barrels are sold at the ${here} price of ${ps(local)}. The hedge is a separate contract and no oil moves under it.`, `${num(volume)} * ${ps(local)} = ${$(sales)}`),
    work('Paid by the hedge', settled, 'usdm', !hedged ? 'Nothing was hedged, so nothing is paid.' : `${local === market ? '' : hedge.kind === 'basis' ? `The hedge settles on the gap between that and the benchmark, which is at ${ps(market)}. ` : `The hedge settles on the benchmark, which is at ${ps(market)}. `}${local === market ? 'The hedge' : 'It'} covers ${num(hedged)}m barrels and ${perBarrel}`, hedged ? `${num(hedged)} * ${each < 0 ? `(${ps(each)})` : ps(each)} = ${$(settled)}` : undefined),
    work('Average price', average, 'ps', `Divide what came in by the barrels sold.${hedged ? ` The hedge was for ${about(hedgedShare)} of what it sold.` : ''}`, `${$(total)} / ${num(volume)}m = ${ps(average)}`),
    ...(extra > 1e-12 ? [work(extraMade < 0 ? 'Lost on barrels it never had' : 'Made on barrels it never had', Math.abs(extraMade), 'usdm', `It hedged ${num(extra)}m barrels more than it produced. There is no sale to set against those, so they are a bet on ${hedge.kind === 'basis' ? 'the gap between the local price and the benchmark' : 'the price'}${extraMade < 0 ? ', and this one lost' : ''}.`, `${num(extra)} * ${ps(Math.abs(each))} = ${$(Math.abs(extraMade))}`)] : []),
  ] };
}

export interface Position { hedge: Hedge; /** Millions of barrels in each quarter. */ volumes: readonly number[] }
export interface BookQuarter { quarter: number; market: number; produced: number; /** Barrels under a hedge on the price itself. Basis swaps do not count. */ covered: number; share: number; settled: number; realized: number }
/** A book of hedges over several quarters. Prices and local prices carry their last value on. */
export function hedgeBook({ produced, positions, markets, locals }: { produced: readonly number[]; positions: readonly Position[]; markets: readonly number[]; locals?: readonly number[] }): { rows: BookQuarter[]; /** Millions over the whole book. */ settled: number; share: number; /** Quarters with more hedged than produced. */ over: number[]; table: Block; steps: Working[] } {
  need(produced.length > 0 && markets.length > 0, 'A book needs production and a price for at least one quarter.');
  positive('Production has to be above zero in every quarter.', ...produced);
  notBelow('Hedged barrels are zero or more.', ...positions.flatMap((p) => p.volumes));
  const rows = produced.map((q, i): BookQuarter => {
    const market = at(markets, i), local = locals ? at(locals, i) : market, settled = sum(positions.map((p) => (p.volumes[i] ?? 0) * payoff(p.hedge, market, local))), covered = sum(positions.filter((p) => p.hedge.kind !== 'basis').map((p) => p.volumes[i] ?? 0));
    return { quarter: i + 1, market, produced: q, covered, share: covered / q, settled, realized: local + settled / q };
  });
  const settled = sum(rows.map((r) => r.settled)), all = sum(rows.map((r) => r.produced)), covered = sum(rows.map((r) => r.covered)), over = rows.filter((r) => r.share > 1 + 1e-9).map((r) => r.quarter), first = rows[0], end = rows[rows.length - 1];
  const under = (r: BookQuarter, which: (h: Hedge) => boolean): number => sum(positions.filter((p) => which(p.hedge)).map((p) => p.volumes[r.quarter - 1] ?? 0)), beyond = (r: BookQuarter, which: (h: Hedge) => boolean): boolean => under(r, which) > r.produced * (1 + 1e-9), gapOf = (h: Hedge): boolean => h.kind === 'basis', gaps = positions.some((p) => gapOf(p.hedge)), wide = rows.filter((r) => beyond(r, gapOf));
  // A put that was bought never costs more than its premium. A swap costs money on barrels that were never produced as soon as the price rises, and a collar or a three-way only above its cap.
  const bare = rows.filter((r) => beyond(r, (h) => h.kind !== 'basis' && h.kind !== 'put')), swaps = bare.some((r) => beyond(r, (h) => h.kind === 'swap')), caps = new Set(positions.flatMap((p) => ('cap' in p.hedge ? [p.hedge.cap] : []))).size;
  const premiumOf = (h: Hedge): number => ('premium' in h ? h.premium ?? 0 : 0), premiums = sum(rows.map((r) => sum(positions.map((p) => (p.volumes[r.quarter - 1] ?? 0) * premiumOf(p.hedge))))), moved = settled + premiums;
  const cost = (): string => {
    if (moved > 5e-4) return 'What the hedges paid does not cover their premiums. That is what the protection cost.';
    if (moved > -5e-4) return 'The hedges paid nothing, so the premiums are what the protection cost.';
    // Quarter by quarter: the hedges that cost money, whether the company had the barrels, and whether its own price rose with the benchmark. A basis swap closes that gap for the barrels under it.
    let missing = false, apart = false, above = false;
    for (const r of rows) {
      const local = locals ? at(locals, r.quarter - 1) : r.market, loses = (h: Hedge): boolean => payoff(h, r.market, local) + premiumOf(h) < -1e-9, price = under(r, (h) => !gapOf(h) && loses(h));
      if (beyond(r, (h) => !gapOf(h) && loses(h)) || beyond(r, (h) => gapOf(h) && loses(h))) missing = true;
      if (price > 0 && local < r.market - 0.005 && under(r, gapOf) < Math.min(price, r.produced) - 1e-9) apart = true;
      if (positions.some((p) => !gapOf(p.hedge) && (p.volumes[r.quarter - 1] ?? 0) > 0 && loses(p.hedge) && local > (p.hedge.kind === 'swap' ? p.hedge.price : 'cap' in p.hedge ? p.hedge.cap : 0) + 0.005)) above = true;
    }
    const why = !apart ? `The hedges cost the company money, and its barrels sold for more ${missing ? 'too. That does not make up for all of it, because some of the hedged barrels were never produced' : 'to make up for it'}`
      : `The hedges settle on the benchmark, and they cost the company money. Its barrels sell at the local price, ${above ? 'which was lower, so they do not make up for all of it' : `and that did not rise above ${positions.some((p) => p.hedge.kind === 'swap') ? 'the fixed price' : 'the cap'}, so nothing makes up for it`}${missing ? '. Some of the hedged barrels were never produced as well' : ''}`;
    return `${why}${premiums > 0 ? '. The premiums come on top' : ''}.`;
  };
  const less = rows.length > 1 && first.share > end.share + 0.005, through = rows.every((r) => r.share > 1 - 1e-9);
  return { rows, settled, share: covered / all, over, table: { type: 'table', head: ['', ...rows.map((r) => `Quarter ${r.quarter}`)], rows: [['Market price', ...rows.map((r) => fmt(r.market, 'ps'))], ['Produced (m bbl)', ...rows.map((r) => fmt(r.produced, 'num'))], ['Hedged', ...rows.map((r) => fmt(r.share, 'pct'))], ['Paid by hedges', ...rows.map((r) => fmt(r.settled, 'usdm'))], ['Price after hedges', ...rows.map((r) => fmt(r.realized, 'ps'))]], totals: [4] }, steps: [
    work('Share hedged', covered / all, 'pct', `${gaps ? 'Compare barrels with a hedge on the price itself with barrels produced. Basis swaps are not in here, because they only fix the local gap.' : 'Compare barrels under a hedge with barrels produced.'}${less ? ` It goes from ${about(first.share)} in the first quarter to ${about(end.share)} in the last${through ? ', so every barrel is covered all the way through' : end.share < 1 - 1e-9 ? ', so the protection runs out over time' : ''}.` : ''}`, `${num(covered)} / ${num(all)} = ${about(covered / all)}`),
    ...(over.length ? [work('Quarters with too much hedged', over.length, 'int', `In ${over.length === 1 ? `quarter ${over[0]}` : 'these quarters'} the company hedged more than it produced. ${bare.length ? `If prices rise ${swaps ? '' : caps > 1 ? 'above the caps ' : 'above the cap '}it owes money on barrels it never had to sell.` : 'Puts cost no more than their premium when prices rise. Without barrels to sell they are still a bet that prices fall.'}`)] : []),
    ...(wide.length ? [work('Quarters with too many basis swaps', wide.length, 'int', `In ${wide.length === 1 ? `quarter ${wide[0].quarter}` : 'these quarters'} the basis swaps cover more barrels than the company produced. The extra ones are a bet that the local price falls further behind the benchmark.`)] : []),
    work('Paid by the hedges', settled, 'usdm', `${rows.length > 1 ? 'Add up every quarter. ' : ''}${settled > 0 ? 'This is cash on top of what the barrels sold for.' : settled < 0 ? cost() : 'In the end the hedges neither paid nor cost anything.'}`, rows.length > 1 && rows.length <= 8 ? `${plus(rows.map((r) => r.settled))} = ${$(settled)}` : undefined),
  ] };
}

/**
 * What a hedge is worth today, in simple form: what it would pay if every forward price came true, discounted.
 * An option is worth more than this, because prices may move before it settles. That part is left out, and the working says so.
 * A premium is still to be paid here, on the day the hedge settles, as everywhere in this file. Leave it out of the hedge once it has been paid.
 */
export function markToMarket({ hedge, volumes, forwards, rate = 0.05 }: { hedge: Exclude<Hedge, { kind: 'basis' }>; /** Millions of barrels a quarter. */ volumes: readonly number[]; forwards: readonly number[]; /** Per year. */ rate?: number }): { value: number; rows: { quarter: number; forward: number; each: number; cash: number; present: number }[]; steps: Working[] } {
  need(volumes.length > 0 && forwards.length > 0, 'This needs barrels and a forward price for at least one quarter.');
  notBelow('Hedged barrels are zero or more.', ...volumes);
  const premium = hedge.kind === 'swap' ? 0 : hedge.premium ?? 0, rows = volumes.map((v, i) => { const forward = at(forwards, i), each = payoff(hedge, forward), cash = v * each; return { quarter: i + 1, forward, each, cash, present: cash / growthFactor(rate, (i + 1) / 4) }; }), cash = sum(rows.map((r) => r.cash)), value = sum(rows.map((r) => r.present));
  return { value, rows, steps: [
    { ...work('If forward prices come true', cash, 'usdm', `Each quarter, take what the hedge would pay at the forward price and multiply by the barrels. ${hedge.kind === 'swap' ? 'A swap is worth something when forward prices are below its fixed price.' : `This is only what the options would pay if prices went exactly there.${premium ? ` The premium of ${ps(premium)} on each barrel is still to be paid, so it comes off.` : ''}`}`, rows.length <= 8 ? `${plus(rows.map((r) => r.cash))} = ${$(cash)}` : undefined), show: { type: 'table', head: ['', ...rows.map((r) => `Quarter ${r.quarter}`)], rows: [['Forward price', ...rows.map((r) => fmt(r.forward, 'ps'))], ['Pays for each barrel', ...rows.map((r) => fmt(r.each, 'ps'))], ['Pays in all', ...rows.map((r) => fmt(r.cash, 'usdm'))], ['Worth today', ...rows.map((r) => fmt(r.present, 'usdm'))]], totals: [3] } },
    work('Worth today', value, 'usdm', `Discount each quarter at ${pct(rate)} a year. ${value > 0 ? 'This is an asset, and it goes into a net asset value on its own line.' : value < 0 ? 'This is something the company owes, and it comes off a net asset value.' : 'It is worth nothing at these prices.'}${hedge.kind === 'swap' ? '' : hedge.kind === 'put' ? ' A bank would pay more for these options, because prices can still move.' : ' A bank would pay more for the options the company owns, and ask more for the ones it sold, because prices can still move.'}`),
  ] };
}

/** What hedges save in a bad year, and what that does for debt to EBITDAX. */
export function protect({ before, after, share: part, debt }: { /** EBITDAX at the old price and at the new one, with no hedges. */ before: number; after: number; /** The part of production swapped at the old price. */ share: number; debt?: number }): { ebitdax: number; leverage: { before: number; open: number; hedged: number } | null; steps: Working[] } {
  positive('EBITDAX has to be above zero at both prices.', before, after);
  share('What is hedged is a share between 0% and 100%.', part);
  const saved = (before - after) * part, ebitdax = after + saved, leverage = debt === undefined ? null : { before: debt / before, open: debt / after, hedged: debt / ebitdax }, still = before === after;
  return { ebitdax, leverage, steps: [
    work(saved >= 0 ? 'Paid back by the hedges' : 'Given up to the hedges', Math.abs(saved), 'usdm', still ? `EBITDAX stays at ${$(before)}, so there is nothing for the hedges to pay.` : `EBITDAX without hedges goes from ${$(before)} to ${$(after)}. ${part ? `Swaps at the old price cover ${pct(part)} of that move.` : 'Nothing is hedged, so nothing comes back.'}`, `${pct(part)} * (${plus(before >= after ? [before, -after] : [after, -before])}) = ${$(Math.abs(saved))}`),
    work('EBITDAX with hedges', ebitdax, 'usdm', Math.abs(saved) < 5e-4 ? 'The hedges change nothing here.' : saved > 0 ? 'Add it to the lower EBITDAX.' : 'Take it off the higher EBITDAX.', `${plus([after, saved])} = ${$(ebitdax)}`),
    ...(leverage ? [work('Debt to EBITDAX', leverage.hedged, 'x', still ? 'Neither the debt nor EBITDAX moved, so this is what it was.' : `The debt did not move. Without hedges this would be ${times(leverage.open)}, and it was ${times(leverage.before)} before the price moved. Next year’s barrels are only protected if they are hedged as well.`, `${$(debt!)} / ${$(ebitdax)} = ${times(leverage.hedged)}`)] : []),
  ] };
}
