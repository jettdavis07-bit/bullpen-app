/**
 * What one customer, one order or one group of customers is worth. Everything here is in plain dollars and months, because it is about one customer at a time.
 * The one exception is `marketplace`, which is about a whole company and is in millions of dollars like the rest of the app.
 */
import type { Block, Rich } from '~/core/exercise';
import { list, say as fmt } from '~/core/fmt';
import { sum } from '~/core/num';
import { $, pct } from '../events/words';
import { growthFactor, need, times, work, type Working } from '../tvm';
import { fmtMonths, price as usd } from './words';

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
  let lately = 0;
  if (group) {
    const end = group[seenFor - 1]!, more = until - seenFor; lately = end > 0 ? 1 - (end / group[seenFor - 1 - half]!) ** (1 / half) : 1;
    const seen = keep * sum(group), tail = end === 0 ? 0 : keep * end * (lately > 1e-12 ? ((1 - lately) * (1 - (1 - lately) ** more)) / lately : more);
    fromGroup = { seen, tail, value: seen + tail, against: (keep * (1 - stillThere(leaves, until))) / leaves };
  }
  const lasts = payback <= stay * (1 + 1e-9), steps = [
    work('Kept each month', keep, 'usd', 'Take what it costs to serve a customer off what they pay. Sales are not the same as profit.', `${d(pays)} - ${d(serve)} = ${d(keep)}`),
    work('Average stay', stay, 'num', 'In months. Divide one by the part that leaves every month.', `1 / ${pct(leaves)} = ${n1(stay)}`),
    work('Worth of a customer', simple, 'usd', 'Multiply what you keep each month by the months they stay.', `${d(keep)} / ${pct(leaves)} = ${d(simple)}`),
    ...(discounted === null ? [] : [work('Worth today', discounted, 'usd', `Money that comes later is worth less, at ${pct(rate!)} a year. Add the monthly rate to the part that leaves.`)]),
    ...(fromGroup ? [work('Worth, from a real group', fromGroup.value, 'usd', `The group paid ${d(fromGroup.seen)} for each customer it started with, in the ${fmtMonths(seenFor)} we have seen.${fromGroup.tail > 0 ? ` ${lately > 1e-12 ? `If the rest keep leaving at the pace of the last ${half === 1 ? 'month' : fmtMonths(half)}` : `Nobody left in the last ${half === 1 ? 'month' : fmtMonths(half)}. If that stays so`}, they pay another ${d(fromGroup.tail)} by the end of year five.` : ''}`)] : []),
    work('Worth over cost', ratio, 'x', 'Many investors want to see at least three.', `${d(simple)} / ${d(cost)} = ${times(ratio)}`),
    work('Months to earn it back', payback, 'num', `Divide the cost of winning a customer by what you keep each month.${lasts ? '' : ' The average customer does not stay that long.'}`, `${d(cost)} / ${d(keep)} = ${n1(payback)}`),
  ];
  const span = until === 60 ? 'five years' : fmtMonths(until), gap = !fromGroup ? '' : Math.abs(fromGroup.value / fromGroup.against - 1) < 0.02 ? ` Over ${span}, a real group pays about what ${pct(leaves)} leaving a month would give.`
    : ` Over ${span}, a real group pays ${fromGroup.value < fromGroup.against ? 'only ' : ''}${d(fromGroup.value)}, where ${pct(leaves)} leaving a month would give ${d(fromGroup.against)}. ${fromGroup.value < fromGroup.against ? 'Fewer' : 'More'} of its customers stay.`;
  const worth = Math.abs(ratio - 1) < 1e-9 ? ' That is exactly what it costs to win one, so nothing is left over.' : ` That is ${times(ratio)} the ${d(cost)} it costs to win one${lasts ? `, and the money is back after ${fmtMonths(payback)}.` : `. It would take ${fmtMonths(payback)} to earn that back, and the average customer does not stay that long, so winning them loses money.`}`;
  return { keep, stay, simple, discounted, fromGroup, ratio, payback, slowPayback, goneInYear, steps, say: `You keep ${d(keep)} a month from a customer who stays ${fmtMonths(stay)}, so one is worth ${d(simple)}.${worth}${discounted === null ? '' : ` Counting that later money is worth less, a customer is worth ${d(discounted)}.`}${gap}` };
}

export interface CustomerGroup { name: string; customers: number; /** What each of them paid before, and what each pays now. */ before: number; after: number }
export interface Retention { customersLost: number; revenueLost: number; gross: number; net: number; before: number; after: number; steps: Working[]; say: Rich }
/** What last year’s customers pay this year. New customers do not belong in here. */
export function retention(groups: readonly CustomerGroup[]): Retention {
  const customers = sum(groups.map((g) => g.customers)), before = sum(groups.map((g) => g.customers * g.before)), after = sum(groups.map((g) => g.customers * g.after));
  need(groups.every((g) => ok(g.customers, g.before, g.after)) && before > 0, 'Start with customers who paid something.');
  const left = sum(groups.map((g) => (g.after === 0 ? g.customers : 0))), kept = sum(groups.map((g) => g.customers * Math.min(g.before, g.after))), gone = sum(groups.map((g) => (g.after === 0 ? g.customers * g.before : 0))), gross = kept / before, net = after / before, customersLost = left / customers, revenueLost = gone / before;
  const steps = [work('Customers who left', customersLost, 'pct', 'Count heads.', `${fmt(left, 'int')} / ${fmt(customers, 'int')} = ${pct(customersLost)}`), work('Gross retention', gross, 'pct', 'Count only what was lost, from people who left and people who pay less.', `${d(kept)} / ${d(before)} = ${pct(gross)}`), work('Net revenue retention', net, 'pct', 'Now add what the others bought on top.', `${d(after)} / ${d(before)} = ${pct(net)}`)];
  return { customersLost, revenueLost, gross, net, before, after, steps, say: `The same customers pay ${pct(net)} of what they paid a year ago.${net > 1.0001 ? ' The company grows before it finds a single new one.' : net < 0.9999 ? ' New customers have to fill that hole before the company grows at all.' : ''}${Math.abs(customersLost - revenueLost) > 0.005 ? ` ${pct(customersLost)} of the customers left with ${pct(revenueLost)} of the revenue, so the ${customersLost > revenueLost ? 'small' : 'big'} ones are leaving.` : ''}` };
}

export interface CohortInput { name: string; /** How many of the group paid in month 1, month 2 and so on. */ active: readonly number[] }
/** Groups of customers by the month they joined. The average hides whether the newer groups are better or worse. */
export function cohortTable(groups: readonly CohortInput[]): { rows: { name: string; stay: number[] }[]; average: number[]; /** Last group less first group, at the latest age both have reached. */ change: number | null; block: Block; say: Rich } {
  need(groups.length > 0 && groups.every((g) => (g.active[0] ?? 0) > 0 && g.active.every((x) => ok(x))), 'Every group has to start with some customers.');
  const rows = groups.map((g) => ({ name: g.name, stay: g.active.map((x) => x / g.active[0]!) })), longest = Math.max(...groups.map((g) => g.active.length));
  // Only the groups that are old enough count for a given month, each by its size.
  const average = Array.from({ length: longest }, (_, i) => { const old = groups.filter((g) => g.active.length > i); return sum(old.map((g) => g.active[i]!)) / sum(old.map((g) => g.active[0]!)); });
  const first = rows[0]!, last = rows.filter((r) => r.stay.length > 1).at(-1), age = last ? Math.min(first.stay.length, last.stay.length) : 0, change = last && last !== first && age > 1 ? last.stay[age - 1]! - first.stay[age - 1]! : null;
  const block: Block = { type: 'table', title: 'Part of each group still paying', head: ['Joined', ...average.map((_, i) => `Month ${i + 1}`)], rows: rows.map((r) => [r.name, ...average.map((_, i) => (r.stay[i] === undefined ? '' : pct(r.stay[i]!)))]) };
  return { rows, average, change, block, say: change === null ? 'There is only one group to look at so far.' : Math.abs(change) < 0.005 ? `The newer groups stay as long as the older ones. In month ${age}, ${pct(last!.stay[age - 1]!)} are left.` : `In month ${age}, ${pct(first.stay[age - 1]!)} of the first group were still paying, against ${pct(last!.stay[age - 1]!)} of the newest group. The newer groups ${change > 0 ? 'stay longer, so the averages will get better' : 'leave faster, so the averages will get worse'}.` };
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
    ...(breakEvenPerAdDollar !== null ? [work('Sales each dollar of ads has to bring', breakEvenPerAdDollar, 'usd', 'Divide the price by what is left before ads.', `${d(pays)} / ${d(beforeAds)} = ${d(breakEvenPerAdDollar)}`)] : []),
    ...(orders !== null && fixed! > 0 ? [work('Orders a month to break even', orders, 'num', 'Divide the fixed costs by what each order leaves.', `${d(fixed!)} / ${d(left)} = ${n1(orders)}`)] : []),
  ];
  return { lines, pays, beforeAds, left, margin: left / pays, perAdDollar, breakEvenPerAdDollar, orders, steps, say: `${Math.abs(left) < 0.005 ? 'Each order leaves nothing.' : left > 0 ? `Each order leaves ${d(left)}, which is ${pct(left / pays)} of the price.` : `Each order loses ${d(-left)}, so selling more makes things worse.`}${orders !== null && fixed! > 0 ? ` It takes ${fmt(Math.ceil(orders - 1e-9), 'int')} orders a month to cover ${d(fixed!)} of fixed costs.` : ''}${perAdDollar !== null && breakEvenPerAdDollar !== null ? ` A dollar of ads brings in ${d(perAdDollar)} of sales and has to bring in ${d(breakEvenPerAdDollar)}.` : ''}` };
}

/** How big a marketplace really is. In millions of dollars. `costs` are the ones that follow what buyers pay, such as card fees, as a part of it. */
export function marketplace({ sales, take, costs = 0 }: { sales: number; take: number; costs?: number }): { sellers: number; revenue: number; left: number; steps: Working[]; say: Rich } {
  need(ok(sales, take, costs) && take <= 1 && sales > 0, 'The part it keeps lies between 0% and 100%, and buyers have to spend something.');
  const revenue = sales * take, off = sales * costs, left = revenue - off, sellers = sales - revenue;
  const steps = [work('What it keeps', revenue, 'usdm', 'Most of what buyers pay belongs to the sellers. This part is its revenue.', `${$(sales)} * ${pct(take)} = ${$(revenue)}`), ...(costs > 0 ? [work('After costs that follow the sales', left, 'usdm', 'Card fees are charged on everything buyers pay, so they take a big part of a small slice.', `${$(revenue)} - ${$(sales)} * ${pct(costs)} = ${$(left)}`)] : [])];
  return { sellers, revenue, left, steps, say: `Buyers spend ${$(sales)}, and the company keeps ${$(revenue)} of it.${costs > 0 ? ` After costs that follow those sales there is ${left > 0 ? $(left) : 'nothing'} for everything else.` : ''} Put a multiple on what it keeps. The rest belongs to the sellers.` };
}
