/**
 * How long a startup’s money lasts. `forecast` goes month by month, `runwayOf` is the sum on the back of an envelope, and the rest answers the questions
 * that follow: when to start raising, what a cut buys, and what a dollar of growth costs. Money is in millions of dollars and rates are per month.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { say as fmt } from '~/core/fmt';
import { bisect, sum } from '~/core/num';
import { need, plus, times, work, type Working } from '../tvm';
import { cash as $, fmtMonths, inMath, none } from './words';

const ok = (...xs: number[]): boolean => xs.every((x) => Number.isFinite(x) && x >= 0);

export interface Runway { gross: number; net: number; /** Null if the company is not losing money. */ months: number | null; steps: Working[]; say: Rich }
/** Cash divided by what goes missing each month. `spends` is gross burn, and net burn is what is left after the money that comes in. */
export function runwayOf({ cash, spends, earns = 0 }: { cash: number; spends: number; earns?: number }): Runway {
  need(ok(cash, spends, earns), 'Cash, spending and sales cannot be below zero.');
  const net = spends - earns, months = net > 1e-12 ? cash / net : null;
  const steps = [work('Net burn', net, 'usdm', 'What goes out each month, less what comes in.', `${inMath(spends)} - ${inMath(earns)} = ${inMath(net)}`), ...(months !== null ? [work('Runway', months, 'num', 'In months. Divide the cash by the net burn.', `${inMath(cash)} / ${inMath(net)} = ${fmt(months, 'num', 2)}`)] : [])];
  return { gross: spends, net, months, steps, say: months === null ? `The company takes in ${net < 0 ? `${$(-net)} a month more than it spends` : 'as much as it spends'}, so the money does not run out.` : `It loses ${$(net)} a month, and ${$(cash)} lasts ${fmtMonths(months)}.` };
}

export interface Hire { month: number; people: number; /** What each costs a month, with taxes and benefits. */ each: number }
export interface Plan {
  cash: number;
  sales: number;
  /** Growth each month, and by how much that changes from one month to the next: -0.01 is one point less every month, until there is no growth left. */
  growth: number;
  growthChange?: number;
  /** Everything that does not depend on sales. */
  costs: number;
  /** Part of sales that goes to serving them. A higher price later on does not raise that cost. */
  serving?: number;
  hires?: readonly Hire[];
  /** From this month on, costs are lower by `less` and prices higher by `price`. `lose` is the part of sales that leaves because of it. */
  change?: { month: number; less?: number; price?: number; lose?: number };
  raise?: { month: number; amount: number };
  months?: number;
}
export interface Month { month: number; sales: number; serving: number; costs: number; /** What comes in less what goes out. */ net: number; cash: number }
export interface Forecast {
  rows: Month[];
  /** First month without a loss, first one after it with a loss again, and first in which the cash is gone. Null if not in the months shown. */
  profitIn: number | null; againIn: number | null; outIn: number | null;
  /** The most it is ever down since the start, money raised left out: the cash it needs in all. With one good month and no bad one after it, that is all the losses before it. */
  needs: number; /** The least cash there ever is. Month 0 is the start. */ lowest: { month: number; cash: number };
  /** Gets to profit on the money it has, and still makes money in the last month shown. */
  alive: boolean; chart: ChartSpec; steps: Working[]; say: Rich;
}
/** Month by month. Month 1 has the sales you give, and growth starts in month 2. */
export function forecast(p: Plan): Forecast {
  const { cash, sales, growth, growthChange = 0, costs, serving = 0, hires = [], change, raise, months = 36 } = p;
  need(ok(cash, sales, costs, serving) && serving < 1 && growth > -1 && Number.isInteger(months) && months > 0 && months <= 240, 'Cash, sales and costs cannot be below zero, and a plan runs for 1 to 240 months.');
  const rows: Month[] = [];
  let now = sales, g = growth, left = cash, dearer = 1;
  const live = (month: number): Month => {
    if (month > 1) { now *= 1 + g; g = Math.max(growthChange < 0 ? Math.min(0, growth) : -0.99, g + growthChange); }
    if (change && month === change.month) { dearer = 1 + (change.price ?? 0); now *= dearer * (1 - (change.lose ?? 0)); }
    const team = sum(hires.filter((h) => h.month <= month).map((h) => h.people * h.each)), out = Math.max(0, costs + team - (change && month >= change.month ? change.less ?? 0 : 0)), serve = (now / dearer) * serving, net = now - serve - out;
    left += net + (raise && raise.month === month ? raise.amount : 0);
    return { month, sales: now, serving: serve, costs: out, net, cash: left };
  };
  while (rows.length < months) rows.push(live(rows.length + 1));
  const good = (r: Month) => r.net >= -1e-12, first = rows[0]!, last = rows[rows.length - 1]!, profitIn = rows.find(good)?.month ?? null, againIn = profitIn === null ? null : rows.find((r) => r.month > profitIn && !good(r))?.month ?? null, outIn = rows.find((r) => r.cash < -1e-12)?.month ?? null;
  const bad = rows.filter((r) => profitIn === null || r.month < profitIn), lowest = rows.reduce((a, b) => (b.cash < a.cash - 1e-12 ? { month: b.month, cash: b.cash } : a), { month: 0, cash }), alive = outIn === null && good(last), raised = raise && raise.month <= months ? raise.amount : 0, spare = cash + raised;
  let down = 0, needs = 0, deepest = 0;
  for (const r of rows) { down -= r.net; if (down > needs + 1e-12) { needs = down; deepest = r.month; } }
  const still = !good(last), int = (x: number): string => fmt(x, 'int'), over = none(last.cash) ? 'nothing' : $(last.cash);
  // Sales that just cover the costs are no profit yet. So a stretch without losses starts, in words, with the first month that leaves something over, unless a later one leaves nothing again.
  const stretch = (from: number, to = months + 1): { month: number; does: string; did: string } => {
    const some = rows.filter((r) => r.month >= from && r.month < to), first = some.find((r) => !none(r.net));
    return !first ? { month: from, does: 'breaks even', did: 'broken even' } : some.some((r) => r.month > first.month && none(r.net)) ? { month: from, does: 'makes money or breaks even', did: 'made money or broken even' } : { month: first.month, does: 'makes money', did: 'made money' };
  };
  // What comes after the months shown, if nothing changes: the first month without a loss, or the one in which the money is gone.
  const onward = (): string => {
    let r: Month | null = null; for (let month = months + 1; month <= months + 240 && !(r && (good(r) || r.cash < -1e-12)); month++) r = live(month);
    return r!.cash < -1e-12 ? (none(last.cash) ? 'Nothing is left to pay for the next one, so this is not enough.' : `If it goes on like this, the money is gone in month ${r!.month}.`) : good(r!) ? `If it goes on like this, month ${r!.month} has no loss any more, and the money lasts until then.` : 'If it goes on like this, it loses money for another 20 years, and the money lasts that long.';
  };
  const late = outIn !== null && raise ? `the cash is gone in month ${outIn}, before the new money comes in month ${raise.month}.` : '', sums = none(last.cash - (spare - needs)) || !still ? `${plus([cash, ...(raised ? [raised] : []), -needs], inMath)} = ${inMath(spare - needs)}` : undefined;
  const steps = [
    work('Month 1', first.net, 'usdm', `Sales less all costs. ${none(first.net) ? 'They are the same, so nothing is left over.' : first.net < 0 ? 'This is the net burn.' : 'It makes money from the start.'}`, `${plus([first.sales, ...(first.serving > 0 ? [-first.serving] : []), -first.costs], inMath)} = ${inMath(first.net)}`),
    ...(againIn !== null && needs > 0 ? [work(still ? 'The most it is down in these months' : 'Cash it needs in all', needs, 'usdm', `Add up what every month brings in or loses. The total is lowest after month ${deepest}${still && deepest === months ? ', and it still loses money then' : ''}.`)]
      : profitIn === null && months > 1 ? [work('Losses in the months shown', needs, 'usdm', `It loses money in every one of the ${int(months)} months. Add them up.`)]
      : againIn === null && bad.length > 1 ? [work(`Losses until it ${stretch(profitIn!).does}`, needs, 'usdm', `Add up the losses of the first ${int(bad.length)} months. This is what it needs in all.`)] : []),
    ...(needs <= 0 ? [] : still ? [work(`Left after ${fmtMonths(months)}`, last.cash, 'usdm', last.cash < 0 && !none(last.cash) ? `The money is gone in month ${outIn}, and the last month shown still has a loss, so at least this much is missing.` : `The last month shown still has a loss. ${late ? `And ${late}` : onward()}`, sums)]
      : [work('To spare', spare - needs, 'usdm', `The cash it has, less what it needs.${spare < needs - 1e-12 ? ' It is short by this much.' : late ? ` But ${late}` : ''}`, sums)]),
  ];
  // Hiring, or sales that shrink, can turn a company that makes money back into one that does not.
  const lastBad = rows.reduce((m, r) => (good(r) ? m : r.month), 0), least = lowest.month === 0 ? (none(cash) ? 'it never needs any cash of its own' : `it never has less than the ${$(cash)} it starts with`) : none(lowest.cash) ? `nothing is left after month ${lowest.month}` : `the least it ever has is ${$(lowest.cash)}`;
  const run = profitIn === null ? null : stretch(profitIn, againIn ?? undefined), gains = rows.filter((r) => r.net > 0 && !none(r.net)).length;
  const say: Rich = againIn !== null && outIn !== null && outIn < profitIn! ? `The money runs out in month ${outIn}. It would have ${run!.did} ${againIn - run!.month === 1 ? 'in' : 'from'} month ${run!.month}, and lost money again from month ${againIn}.`
    : againIn !== null ? `It ${run!.does} ${run!.month === 1 ? 'at first' : againIn - run!.month === 1 ? `in month ${run!.month}` : `from month ${run!.month} on`}, but starts to lose money${profitIn === 1 ? '' : ' again'} in month ${againIn}. ${outIn !== null ? `The money runs out in month ${outIn}.` : alive ? `From month ${stretch(lastBad + 1).month} on it ${stretch(lastBad + 1).does}, and ${least}.` : `After ${fmtMonths(months)} it still does, and ${over} is left.`}`
    : profitIn === 1 ? (gains === 0 ? 'Sales cover all costs from the first month, and nothing is left over.' : run!.month > 1 ? `It breaks even at first and makes money from month ${run!.month} on.` : gains === months ? 'It makes money from the first month.'
      : rows.slice(0, gains).every((r) => !none(r.net)) ? `It makes money in the first ${gains === 1 ? 'month' : fmtMonths(gains)} and breaks even after that.` : 'It makes money or breaks even in every month.')
    : alive ? `It ${run!.does} from month ${run!.month} on. Until then it loses ${$(needs)} in all, and ${least}.`
    : outIn !== null ? `The money runs out in month ${outIn}.${profitIn !== null ? ` It would have ${run!.did} from month ${run!.month} on, and needs ${$(needs)} to get there.` : ''}` : `After ${fmtMonths(months)} it still loses money, and ${over} is left.`;
  return { rows, profitIn, againIn, outIn, needs, lowest, alive, steps, say, chart: { kind: 'line', title: 'Cash left', x: rows.map((r) => r.month), unit: 'usdm', xLabel: 'Month', series: [{ name: 'Cash', values: rows.map((r) => r.cash) }] } };
}
/** The slowest growth at which it still gets to profit on the money it has. Null if no growth up to 100% a month does it. */
export function growthNeeded(p: Plan): number | null {
  const works = (growth: number) => (forecast({ ...p, growth, months: 240 }).alive ? 1 : -1);
  return works(0) > 0 ? 0 : works(1) < 0 ? null : bisect(works, 0, 1);
}

/** The day to start raising: count back from the day the money is gone. A round often takes three to six months, and nobody bargains well with an empty bank. */
export function whenToRaise({ months, takes = 6, spare = 6 }: { months: number; takes?: number; spare?: number }): { start: number; late: number; steps: Working[]; say: Rich } {
  need(ok(months, takes, spare), 'Months cannot be below zero.');
  const gap = months - takes - spare, start = Math.max(0, gap);
  return { start, late: Math.max(0, -gap), steps: [work('Start in month', start, 'num', gap >= 0 ? 'Count back from the month the money is gone.' : 'Counting back gives a month that has passed already, so start today.', gap >= 0 ? `${fmt(months, 'num', 1)} - ${fmt(takes, 'num', 1)} - ${fmt(spare, 'num', 1)} = ${fmt(start, 'num', 1)}` : undefined)], say: gap >= 1 ? `The money is gone in ${fmtMonths(months)}. To have the new money with ${fmtMonths(spare)} to spare, start raising in ${fmtMonths(start)}.` : gap >= 0 ? `Start raising now. The round takes about ${fmtMonths(takes)}, and that leaves ${fmtMonths(spare)} to spare.` : months > takes ? `Start today. The new money arrives with only ${fmtMonths(months - takes)} to spare.` : `Start today, and cut costs as well. A round that takes about ${fmtMonths(takes)} comes too late on its own.` };
}

/** What the same cut buys now and later. */
export function cutNowOrLater({ cash, burn, less, wait }: { cash: number; burn: number; less: number; wait: readonly number[] }): { rows: { wait: number; cash: number; months: number | null }[]; steps: Working[]; say: Rich } {
  need(ok(cash, burn, less, ...wait) && less > 0 && burn > 0 && wait.length > 0, 'A cut needs some burn, and has to be above zero.'); need(wait.every((w, i) => i === 0 || w > wait[i - 1]!), 'Give the waits from the shortest to the longest.');
  const after = burn - less, rows = wait.map((w) => { const left = Math.max(0, cash - w * burn); return { wait: w, cash: left, months: after > 1e-12 ? left / after : null }; }), a = rows[0]!, b = rows[rows.length - 1]!;
  const steps = rows.flatMap((r) => [work(r.wait === 0 ? 'Cash now' : `Cash after waiting ${fmtMonths(r.wait)}`, r.cash, 'usdm', r.wait === 0 ? 'Nothing is lost yet.' : 'Every month of waiting costs a full month of burn.', r.wait === 0 || r.cash === 0 ? undefined : `${inMath(cash)} - ${fmt(r.wait, 'num', r.wait % 1 ? 1 : 0)} * ${inMath(burn)} = ${inMath(r.cash)}`), ...(r.months === null ? [] : [work('Months it lasts after the cut', r.months, 'num', 'Divide by the smaller burn.', `${inMath(r.cash)} / (${inMath(burn)} - ${inMath(less)}) = ${fmt(r.months, 'num', 2)}`)])]);
  // Count both from today, because the months after a later cut start later. And the money can be gone before the cut comes.
  const gone = (r: typeof a): boolean => r.wait > 0 && none(r.cash), all = (r: typeof a): string => `${fmtMonths(r.wait + r.months!)}${r.wait > 0 ? ' in all' : ''}`;
  const early = gone(a) ? `The money is gone before the cut comes in ${fmtMonths(a.wait)}.` : `${a.wait === 0 ? `Cut ${$(less)} a month now` : `Wait ${fmtMonths(a.wait)}, then cut ${$(less)} a month,`} and ${a.months !== null ? `the money lasts ${all(a)}` : less > burn + 1e-12 ? 'the company starts to make money' : 'the company stops losing money'}.`;
  // Every month of waiting costs the whole cut, and that can be more than the burn.
  return { rows, steps, say: rows.length === 1 || gone(a) ? early : `${early} Wait ${fmtMonths(b.wait)} ${gone(b) ? 'and the money is gone by then' : b.months === null ? `${a.wait > 0 ? 'instead ' : ''}and that costs ${a.wait > 0 ? 'another ' : ''}${$(less * (b.wait - a.wait))}` : `with the cut and it lasts ${all(b)}`}.` };
}

/** Dollars lost for each new dollar of yearly recurring revenue. It is hard to flatter, because it counts every cost wherever it is filed. */
export function burnMultiple({ burned, added }: { burned: number; added: number }): { multiple: number | null; steps: Working[]; say: Rich } {
  need(ok(burned) && Number.isFinite(added), 'Cash burned cannot be below zero.');
  if (added <= 0) return { multiple: null, steps: [], say: 'Recurring revenue did not grow, so there is nothing to divide by. Whatever was burned bought no growth.' };
  const multiple = burned / added;
  return { multiple, steps: [work('Burn multiple', multiple, 'x', 'Divide the cash burned by the recurring revenue added in the same time.', `${inMath(burned)} / ${inMath(added)} = ${times(multiple)}`)], say: `Each new dollar of yearly revenue cost ${fmt(multiple, 'usd', 2)}.${multiple < 1 ? ' That is very good.' : multiple <= 1.5 ? ' Many investors are happy with that.' : multiple <= 2 ? ' That is all right for a young company.' : ' Investors will ask hard questions.'}` };
}
