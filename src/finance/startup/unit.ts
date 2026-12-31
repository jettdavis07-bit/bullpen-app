/**
 * What one customer, one order or one group of customers is worth. Everything here is in plain dollars and months, because it is about one customer at a time.
 * The one exception is `marketplace`, which is about a whole company and is in millions of dollars like the rest of the app.
 */
import type { Block, Rich } from '~/core/exercise';
import { list, many, say as fmt } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { growthFactor, need, times, work, type Working } from '../tvm';
import { fmtMonths, none, price as usd } from './words';

const ok = (...xs: number[]): boolean => xs.every((x) => Number.isFinite(x) && x >= 0);
/** Dollars in a sentence or a line of math: "$1,000", "$22.50", "-$2". */
const d = (x: number): string => (Math.abs(x - Math.round(x)) < 1e-6 ? fmt(Math.round(x), 'usd', 0) : usd(x));
/** A count in a line of math: "25", "7.5", "8.74". */
const n1 = (x: number): string => fmt(x, 'num', 2);

export interface Channel { name: string; spend: number; customers: number }
/** What it costs to win a customer, for each way of finding them and for all of them together. Free customers make the average look better than the next dollar spent. */
export function costToWin(channels: readonly Channel[]): { rows: (Channel & { each: number | null })[]; blended: number; paid: number | null; steps: Working[]; say: Rich } {
  const spend = sum(channels.map((c) => c.spend)), won = sum(channels.map((c) => c.customers));
  need(channels.every((c) => ok(c.spend, c.customers)) && won > 0, 'Spending and customers cannot be below zero, and there has to be at least one customer.');
  const rows = channels.map((c) => ({ ...c, each: c.customers > 0 ? c.spend / c.customers : null })), bought = channels.filter((c) => c.spend > 0), wonPaid = sum(bought.map((c) => c.customers)), blended = spend / won, paid = wonPaid > 0 ? spend / wonPaid : null, dear = rows.filter((r) => r.each !== null).sort((a, b) => b.each! - a.each!)[0]!;
  // A way that won nobody has no cost for each customer, so it gets a sentence and no line of math.
  const lost = channels.filter((c) => c.spend > 0 && c.customers === 0).map((c) => c.name), steps = [...rows.flatMap((r) => (r.each === null ? [] : [work(r.name, r.each, 'usd', 'Divide what it cost by the customers it brought.', `${d(r.spend)} / ${fmt(r.customers, 'int')} = ${d(r.each)}`)])), work('All of them together', blended, 'usd', 'Divide everything spent by every customer won.', `${d(spend)} / ${fmt(won, 'int')} = ${d(blended)}`)];
  return { rows, blended, paid, steps, say: `On average a customer costs ${d(blended)} to win.${paid !== null && paid > blended * 1.001 ? ` Some of them came for free. Counting only the ones that were paid for, it is ${d(paid)}.` : ''}${rows.length > 1 && dear.each! > blended * 1.001 ? ` The most expensive way is ${dear.name}, at ${d(dear.each!)} each, and the average hides that.` : ''}${lost.length ? ` Nobody came through ${list(lost)}, and the money spent there is in the average.` : ''}` };
}

/** The part of a group that is still there after some months, when the same part leaves every month. */
export const stillThere = (leaves: number, after: number): number => (1 - leaves) ** after;
/** The monthly rate that adds up to a yearly one. */
export const monthlyFrom = (yearly: number): number => 1 - (1 - yearly) ** (1 / 12);

export interface CustomerInput {
  /** A month, for one customer. */
  pays: number;
  serve?: number;
  /** Part of the customers who leave every month. */
  leaves: number;
  /** To win one. */
  cost: number;
  /** Yearly rate at which later money is worth less. */
  rate?: number;
  /** What a real group did: the part of it that paid in month 1, month 2 and so on. It starts at 1. The months after that are counted up to five years. */
  group?: readonly number[];
}
export interface CustomerValue {
  /** Kept each month. */ keep: number;
  /** Average stay in months. */ stay: number;
  /** Three answers to the same question. */ simple: number; discounted: number | null; fromGroup: { seen: number; tail: number; value: number; /** What the same months bring if `leaves` is right. */ against: number } | null;
  ratio: number; payback: number; /** Counting the ones who leave before they have paid it back. Null if it never comes back. */ slowPayback: number | null;
  goneInYear: number; steps: Working[]; say: Rich;
}
/** What a customer is worth against what one costs. */
export function customerValue({ pays, serve = 0, leaves, cost, rate, group }: CustomerInput): CustomerValue {
  need(ok(pays, serve, cost) && pays > serve, 'A customer has to pay more than it costs to serve them.'); need(leaves > 0 && leaves < 1, 'Some customers leave every month, and not all of them at once.'); need(cost > 0, 'Winning a customer costs something.');
  need(!group || (group.length > 1 && Math.abs(group[0]! - 1) < 1e-9 && group.every((x, i) => x >= 0 && x <= (group[i - 1] ?? 1) + 1e-9)), 'A group starts at 100% and can only get smaller.');
  const keep = pays - serve, stay = 1 / leaves, simple = keep / leaves, ratio = simple / cost, payback = cost / keep, back = 1 - (cost * leaves) / keep, slowPayback = back > 1e-9 ? Math.log(back) / Math.log(1 - leaves) : null, goneInYear = 1 - stillThere(leaves, 12);
  // The first payment comes after one month, so each later dollar shrinks for two reasons: some have left, and it is later.
  const monthly = rate === undefined ? 0 : growthFactor(rate, 1 / 12) - 1, discounted = rate === undefined ? null : keep / (leaves + monthly);
  let fromGroup: CustomerValue['fromGroup'] = null;
  // One quiet month says little, so the months nobody has seen follow the pace of the later half of the ones we have. They stop after five years, because a group in which nobody leaves would pay for ever.
  const seenFor = group?.length ?? 0, half = Math.ceil((seenFor - 1) / 2), until = Math.max(60, seenFor);
  let lately = 0, cause = '', verdict = '';
  if (group) {
    const end = group[seenFor - 1]!, more = until - seenFor; lately = end > 0 ? 1 - (end / group[seenFor - 1 - half]!) ** (1 / half) : 1;
    const seen = keep * sum(group), tail = end === 0 ? 0 : keep * end * (lately > 1e-12 ? ((1 - lately) * (1 - (1 - lately) ** more)) / lately : more);
    fromGroup = { seen, tail, value: seen + tail, against: (keep * (1 - stillThere(leaves, until))) / leaves };
    // A group can lose more at first and fewer later on, so look at the months seen and at the ones after them.
    const early = seen - (keep * (1 - stillThere(leaves, seenFor))) / leaves, late = fromGroup.value - fromGroup.against - early;
    cause = early >= 0 && late >= 0 ? ' More of its customers stay.' : early <= 0 && late <= 0 ? ' Fewer of its customers stay.' : early < 0 && lately < leaves ? ' More of them left at first, but the ones who are still there leave more slowly.' : early > 0 && lately > leaves ? ' Fewer of them left at first, but the ones who are still there leave faster.' : '';
    // Five years can be too short for a group in which few people leave, so whether it ever pays is a question of its own.
    const ever = seen + (end === 0 ? 0 : lately > 1e-12 ? (keep * end * (1 - lately)) / lately : Infinity);
    if (fromGroup.value < cost - 0.005 && simple >= cost) verdict = ` That is less than the ${d(cost)} it costs to win a customer, so ${ever < cost - 0.005 ? 'at this pace winning them loses money' : 'the money is not back by then'}.`;
    else if (fromGroup.value > cost + 0.005 && simple < cost) verdict = ` That is more than the ${d(cost)} it costs to win one, so a group like this pays for itself.`;
  }
  // The usual sum counts a customer who stays. Some leave before they have paid it back, so over all of them it takes longer.
  const lasts = payback <= stay * (1 + 1e-9), slowly = slowPayback !== null && fmtMonths(slowPayback) !== fmtMonths(payback) ? ` Counting the ones who leave, it takes ${fmtMonths(slowPayback)}.` : '', steps = [
    work('Kept each month', keep, 'usd', 'Take what it costs to serve a customer off what they pay. Sales are not the same as profit.', `${d(pays)} - ${d(serve)} = ${d(keep)}`),
    work('Average stay', stay, 'num', 'In months. Divide one by the part that leaves every month.', `1 / ${pct(leaves)} = ${n1(stay)}`),
    work('Worth of a customer', simple, 'usd', 'Multiply what you keep each month by the months they stay.', `${d(keep)} / ${pct(leaves)} = ${d(simple)}`),
    ...(discounted === null ? [] : [work('Worth today', discounted, 'usd', `Money that comes later is worth less, at ${pct(rate!)} a year. Add the monthly rate to the part that leaves.`)]),
    ...(fromGroup ? [work('Worth, from a real group', fromGroup.value, 'usd', `You kept ${d(fromGroup.seen)} for each customer the group started with, in the ${fmtMonths(seenFor)} we have seen.${fromGroup.tail > 0 ? ` ${lately > 1e-12 ? `If the rest keep leaving at the pace of the last ${half === 1 ? 'month' : fmtMonths(half)}` : `Nobody left in the last ${half === 1 ? 'month' : fmtMonths(half)}. If that stays so`}, you keep another ${d(fromGroup.tail)} by the end of year five.` : ''}`)] : []),
    work('Worth over cost', ratio, 'x', 'Many investors want to see at least three.', `${d(simple)} / ${d(cost)} = ${times(ratio)}`),
    work('Months to earn it back', payback, 'num', `Divide the cost of winning a customer by what you keep each month.${!lasts ? ' The average customer does not stay that long.' : slowly ? ` That is for one who stays.${slowly}` : ''}`, `${d(cost)} / ${d(keep)} = ${n1(payback)}`),
  ];
  const span = until === 60 ? 'five years' : fmtMonths(until), gap = !fromGroup ? '' : Math.abs(fromGroup.value / fromGroup.against - 1) < 0.02 ? ` Over ${span}, a real group leaves you about what ${pct(leaves)} leaving a month would give, ${d(fromGroup.value)}.${verdict}`
    : ` Over ${span}, a real group leaves you ${fromGroup.value < fromGroup.against ? 'only ' : ''}${d(fromGroup.value)}, where ${pct(leaves)} leaving a month would give ${d(fromGroup.against)}.${cause}${verdict}`;
  const worth = Math.abs(ratio - 1) < 1e-9 ? ' That is exactly what it costs to win one, so nothing is left over.' : ` That is ${times(ratio)} the ${d(cost)} it costs to win one${lasts ? (slowly ? `. A customer who stays has paid it back after ${fmtMonths(payback)}.${slowly}` : `, and the money is back after ${fmtMonths(payback)}.`) : `. It would take ${fmtMonths(payback)} to earn that back, and the average customer does not stay that long, so winning them loses money.`}`;
  return { keep, stay, simple, discounted, fromGroup, ratio, payback, slowPayback, goneInYear, steps, say: `You keep ${d(keep)} a month from a customer who stays ${fmtMonths(stay)}, so one is worth ${d(simple)}.${worth}${discounted === null ? '' : ` Counting that later money is worth less, a customer is worth ${d(discounted)}.`}${gap}` };
}

export interface CustomerGroup { name: string; customers: number; /** What each of them paid before, and what each pays now. */ before: number; after: number }
export interface Retention { customersLost: number; revenueLost: number; gross: number; net: number; before: number; after: number; steps: Working[]; say: Rich }
/** What last year’s customers pay this year. New customers do not belong in here. */
export function retention(groups: readonly CustomerGroup[]): Retention {
  const customers = sum(groups.map((g) => g.customers)), before = sum(groups.map((g) => g.customers * g.before)), after = sum(groups.map((g) => g.customers * g.after));
  need(groups.every((g) => ok(g.customers, g.before, g.after)) && before > 0, 'Start with customers who paid something.'); need(groups.every((g) => g.before > 0 || g.customers === 0), 'Customers who paid nothing before are new, so leave them out.');
  const left = sum(groups.map((g) => (g.after === 0 ? g.customers : 0))), kept = sum(groups.map((g) => g.customers * Math.min(g.before, g.after))), gone = sum(groups.map((g) => (g.after === 0 ? g.customers * g.before : 0))), gross = kept / before, net = after / before, customersLost = left / customers, revenueLost = gone / before;
  const steps = [work('Customers who left', customersLost, 'pct', 'Count heads.', `${fmt(left, 'int')} / ${fmt(customers, 'int')} = ${pct(customersLost)}`), work('Gross retention', gross, 'pct', 'Count only what was lost, from people who left and people who pay less.', `${d(kept)} / ${d(before)} = ${pct(gross)}`), work('Net revenue retention', net, 'pct', 'Now add what the others bought on top.', `${d(after)} / ${d(before)} = ${pct(net)}`)];
  return { customersLost, revenueLost, gross, net, before, after, steps, say: `The same customers pay ${pct(net)} of what they paid a year ago.${net > 1.0001 ? ' The company grows before it finds a single new one.' : net < 0.9999 ? ' New customers have to fill that hole before the company grows at all.' : ''}${Math.abs(customersLost - revenueLost) > 0.005 ? ` ${pct(customersLost)} of the customers left with ${pct(revenueLost)} of the revenue, so the ${customersLost > revenueLost ? 'small' : 'big'} ones are leaving.` : ''}` };
}

export interface CohortInput { name: string; /** How many of the group paid in month 1, month 2 and so on. */ active: readonly number[] }
/** Groups of customers by the month they joined. The average hides whether the newer groups are better or worse. */
export function cohortTable(groups: readonly CohortInput[]): { rows: { name: string; stay: number[] }[]; average: number[]; /** Last group less first group, at the latest age both have reached. */ change: number | null; block: Block; say: Rich } {
  need(groups.length > 0 && groups.every((g) => (g.active[0] ?? 0) > 0 && g.active.every((x) => ok(x))), 'Every group has to start with some customers.'); need(groups.every((g) => g.active.every((x) => x <= g.active[0]! + 1e-9)), 'A group cannot get larger than it was at the start.');
  const rows = groups.map((g) => ({ name: g.name, stay: g.active.map((x) => x / g.active[0]!) })), longest = Math.max(...groups.map((g) => g.active.length));
  // Only the groups that are old enough count for a given month, each by its size.
  const average = Array.from({ length: longest }, (_, i) => { const old = groups.filter((g) => g.active.length > i); return sum(old.map((g) => g.active[i]!)) / sum(old.map((g) => g.active[0]!)); });
  const first = rows[0]!, last = rows.filter((r) => r.stay.length > 1).at(-1), age = last ? Math.min(first.stay.length, last.stay.length) : 0, change = last && last !== first && age > 1 ? last.stay[age - 1]! - first.stay[age - 1]! : null;
  const block: Block = { type: 'table', title: 'Part of each group still paying', head: ['Joined', ...average.map((_, i) => `Month ${i + 1}`)], rows: rows.map((r) => [r.name, ...average.map((_, i) => (r.stay[i] === undefined ? '' : pct(r.stay[i]!)))]) };
  if (change === null) return { rows, average, change, block, say: groups.length === 1 ? 'There is only one group to look at so far.' : 'No two groups have a second month yet, so there is nothing to compare.' };
  // The groups in between can tell another story than the first and the last. Two groups are no trend, and neither are three with two alike.
  const same = rows.filter((r) => r.stay.length >= age).map((r) => r.stay[age - 1]!), like = (x: number, y: number): boolean => Math.abs(x - y) < 0.005, up = change > 0, trend = same.length > 2 && same.every((x, i) => i === 0 || (up ? x > same[i - 1]! : x < same[i - 1]!) && !like(x, same[i - 1]!)), newest = same[same.length - 1]!, between = same.slice(1, -1), usual = average[age - 1]!, now = pct(newest), who = last === rows[rows.length - 1] ? 'the newest group' : `${last!.name}, the newest group with a second month`;
  // Where the averages go depends on how the newest group compares with them, and not on how it compares with the first.
  const next = trend ? `Each group ${up ? 'stays longer' : 'leaves faster'} than the one before. If that goes on, the averages will get ${up ? 'better' : 'worse'}.`
    : `The newest one ${up ? 'stays longer' : 'leaves faster'}${!like(newest, usual) && newest > usual === up ? `. If the next ones do too, the averages will get ${up ? 'better' : 'worse'}.` : ` than the first. ${like(newest, usual) ? 'That is about' : `It is still ${up ? 'worse' : 'better'} than`} the average so far, ${pct(usual)}.`}`;
  const say: Rich = Math.abs(change) < 0.005 ? (same.every((x) => like(x, same[0]!)) ? `The newer groups stay as long as the older ones. In month ${age}, ${now} are left.` : `In month ${age}, ${now} of ${who} are left, about the same as in the first one. ${between.length === 1 ? 'The group in between did not do' : between.some((x) => like(x, same[0]!)) ? 'Not every group in between did' : 'The groups in between did not do'} the same.`)
    : `In month ${age}, ${pct(same[0]!)} of the first group were still paying, against ${now} of ${who}. ${next}`;
  return { rows, average, change, block, say };
}

export interface OrderInput {
  price: number;
  /** Taken off the price, such as 20%. */
  discount?: number;
  making: number;
  shipping?: number;
  /** Dollars, or a part of the price plus a fixed amount. */
  cardFee?: number | { rate: number; fixed: number };
  /** Average cost for each order sold, or how many come back and what one of those costs. */
  returns?: number | { rate: number; each: number };
  /** Ads for each order. */
  ads?: number;
  /** Salaries, software and the like, a month. */
  fixed?: number;
}
export interface OrderResult { lines: { label: string; value: number; total?: boolean }[]; pays: number; beforeAds: number; left: number; margin: number; /** Sales that each dollar of ads brings in, and what it has to bring in so that nothing is lost. */ perAdDollar: number | null; breakEvenPerAdDollar: number | null; /** Orders a month to cover the fixed costs. Null if every order loses money. */ orders: number | null; steps: Working[]; say: Rich }
/** What is left of one order. If it is below zero, selling more makes things worse. */
export function orderProfit(o: OrderInput): OrderResult {
  const { price, discount = 0, making, shipping = 0, ads = 0, fixed } = o; need(ok(price, making, shipping, ads, fixed ?? 0) && price > 0 && discount >= 0 && discount < 1, 'The price has to be above zero, the discount below 100%, and no cost can be negative.');
  const pays = price * (1 - discount), card = typeof o.cardFee === 'object' ? pays * o.cardFee.rate + o.cardFee.fixed : o.cardFee ?? 0, back = typeof o.returns === 'object' ? o.returns.rate * o.returns.each : o.returns ?? 0, beforeAds = pays - making - shipping - card - back, left = beforeAds - ads;
  const lines = [{ label: discount > 0 ? `Price after ${pct(discount)} off` : 'Price', value: pays }, { label: 'Making it', value: -making }, ...(shipping ? [{ label: 'Shipping', value: -shipping }] : []), ...(card ? [{ label: 'Card fee', value: -card }] : []), ...(back ? [{ label: 'Returns, on average', value: -back }] : []), { label: 'Left before ads', value: beforeAds, total: true }, ...(ads ? [{ label: 'Ads', value: -ads }] : []), { label: 'Left', value: left, total: true }];
  const perAdDollar = ads > 0 ? pays / ads : null, breakEvenPerAdDollar = beforeAds > 1e-9 ? pays / beforeAds : null, orders = fixed !== undefined && left > 1e-9 ? fixed / left : null, minus = (xs: number[]) => xs.filter((x) => x > 0).map((x) => ` - ${d(x)}`).join('');
  const steps = [
    ...(discount > 0 ? [work('Price they pay', pays, 'usd', 'Take the discount off the price.', `${d(price)} * (1 - ${pct(discount)}) = ${d(pays)}`)] : []),
    work('Left before ads', beforeAds, 'usd', `Take off everything that comes with one more order. ${beforeAds > 0.005 ? 'This is also the most you can pay for ads.' : 'Nothing is left to pay for ads.'}`, `${d(pays)}${minus([making, shipping, card, back])} = ${d(beforeAds)}`),
    ...(ads > 0 ? [work('Left', left, 'usd', 'Take off the ads it took to get the order.', `${d(beforeAds)} - ${d(ads)} = ${d(left)}`)] : []),
    ...(breakEvenPerAdDollar !== null ? [work('Sales each dollar of ads has to bring', breakEvenPerAdDollar, 'usd', `Divide ${discount > 0 ? 'what they pay' : 'the price'} by what is left before ads.`, `${d(pays)} / ${d(beforeAds)} = ${d(breakEvenPerAdDollar)}`)] : []),
    ...(orders !== null && fixed! > 0 ? [work('Orders a month to break even', orders, 'num', 'Divide the fixed costs by what each order leaves.', `${d(fixed!)} / ${d(left)} = ${n1(orders)}`)] : []),
  ];
  return { lines, pays, beforeAds, left, margin: left / pays, perAdDollar, breakEvenPerAdDollar, orders, steps, say: `${Math.abs(left) < 0.005 ? 'Each order leaves nothing.' : left > 0 ? `Each order leaves ${d(left)}, which is ${pct(left / pays)} of ${discount > 0 ? 'what the customer pays' : 'the price'}.` : `Each order loses ${d(-left)}, so selling more makes things worse.`}${orders !== null && fixed! > 0 ? ` It takes ${many(Math.ceil(orders - 1e-9), 'order')} a month to cover ${d(fixed!)} of fixed costs.` : ''}${perAdDollar !== null && breakEvenPerAdDollar !== null ? ` A dollar of ads brings in ${d(perAdDollar)} of sales and has to bring in ${d(breakEvenPerAdDollar)}.` : ''}` };
}

/** How big a marketplace really is. In millions of dollars. `costs` are the ones that follow what buyers pay, such as card fees, as a part of it. */
export function marketplace({ sales, take, costs = 0 }: { sales: number; take: number; costs?: number }): { sellers: number; revenue: number; left: number; steps: Working[]; say: Rich } {
  need(ok(sales, take, costs) && take <= 1 && sales > 0, 'The part it keeps lies between 0% and 100%, and buyers have to spend something.');
  const revenue = sales * take, off = sales * costs, left = revenue - off, sellers = sales - revenue;
  const all = none(sellers), steps = [work('What it keeps', revenue, 'usdm', all ? 'It keeps everything buyers pay, so all of it is revenue.' : take < 0.5 ? 'Most of what buyers pay belongs to the sellers. This part is its revenue.' : 'This part is its revenue. The rest belongs to the sellers.', `${$(sales)} * ${pct(take)} = ${$(revenue)}`), ...(costs > 0 ? [work('After costs that follow the sales', left, 'usdm', left < 0 && !none(left) ? 'Card fees are charged on everything buyers pay, and here they are more than the part it keeps.' : `Card fees are charged on everything buyers pay${all ? '' : `, and not only on the part it keeps, so they take ${none(left) ? 'all' : pct(costs / take)} of that part`}.`, `${$(revenue)} - ${$(sales)} * ${pct(costs)} = ${$(left)}`)] : [])];
  return { sellers, revenue, left, steps, say: `Buyers spend ${$(sales)}, and the company keeps ${none(revenue) ? 'none' : all ? 'all' : $(revenue)} of it.${costs <= 0 ? '' : left < 0 && !none(left) ? ` The costs that follow those sales are ${$(off)}${none(revenue) ? '' : `, ${$(-left)} more than it keeps`}, so every sale loses money.` : ` After costs that follow those sales there is ${none(left) ? 'nothing' : $(left)} for everything else.`}${none(revenue) ? '' : ` Put a multiple on what it keeps.${all ? '' : ' The rest belongs to the sellers.'}`}` };
}
