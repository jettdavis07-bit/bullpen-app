/**
 * Runs a plan forward from an opening balance sheet, one real forecast step a year, and brings back years that tie.
 * Sales come first, because everything hangs on them. Then margins, then what the business needs in equipment and working capital,
 * then what its owners do with the cash. The opening debt is found by trying, so that it ends up owing about what a company of its health would.
 */
import { clamp, lerp, roundStep, roundTo, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { nextYear, type Extra, type Parcel, type YearDrivers } from '../forecast';
import { totalBs, totalCf, totalIs } from '../statements';
import type { Year } from '../types';
import { countsFor } from './counts';
import type { Health, OwnerKind, Plan, Span } from './shape';
import { NOTHING_HAPPENED, type Happened } from './turns';

export interface Past {
  /** The balance sheet the history starts from. It belongs to the year before the first one shown. */
  opening: Year;
  history: Year[];
  /** What the year's turns came to, one for each year. */
  happened: Happened[];
  /** What it counts besides money: a list for each, with the opening year first. */
  counts: number[][];
  /** The habits the company ends with. The outlook starts from them. */
  habits: { grossMargin: number; sga: number; rd: number; stockComp: number; /** Depreciation as a share of the equipment it opens the year with. */ wear: number; growth: number; rate: number; cashRate: number; payout: number; minCash: number };
}

/** Where a company of each health starts and ends within its kind's range, and how fast it grows. */
const LEVEL: Record<Health, { start: Span; end: Span; growth: Span }> = {
  strong: { start: [0.5, 0.8], end: [0.78, 1], growth: [0.6, 1] },
  steady: { start: [0.35, 0.7], end: [0.4, 0.72], growth: [0.3, 0.68] },
  stretched: { start: [0.35, 0.6], end: [0.1, 0.36], growth: [0.02, 0.4] },
  troubled: { start: [0.2, 0.45], end: [0, 0], growth: [0, 0] },
};
/** Debt to EBITDA at the end of the history. Buyout funds borrow more against the same business. */
const OWES: Record<Health, { own: Span; sponsor: Span }> = {
  strong: { own: [0, 1.4], sponsor: [1.8, 3] }, steady: { own: [1.2, 2.7], sponsor: [2.8, 4.2] }, stretched: { own: [3.9, 5.2], sponsor: [4.6, 5.7] }, troubled: { own: [5.4, 7.3], sponsor: [5.8, 7.8] },
};
const RATE: Record<Health, Span> = { strong: [0.055, 0.065], steady: [0.0625, 0.0775], stretched: [0.085, 0.0975], troubled: [0.095, 0.115] };
/** The share of net income paid out every year. A buyout fund takes nothing until it sells, and a troubled company has nothing to pay. */
const PAYOUT: Record<OwnerKind, Partial<Record<Health, Span>>> = {
  public: { strong: [0.15, 0.4], steady: [0.2, 0.45], stretched: [0, 0.2] }, family: { strong: [0.35, 0.65], steady: [0.3, 0.6], stretched: [0.1, 0.3] },
  founder: { strong: [0.2, 0.5], steady: [0.1, 0.4] }, sponsor: {}, employees: { strong: [0.1, 0.25], steady: [0.1, 0.2] },
};
/**
 * What happens to cash that is left over: the share that pays down debt, and the share that goes to the owners. The rest stays in the bank.
 * A buyout fund pays its lenders. A healthy company with ordinary owners keeps its debt about level and hands most of the rest out.
 */
const SPARE: Record<OwnerKind, readonly [lenders: number, owners: number]> = { public: [0.2, 0.75], family: [0.35, 0.5], founder: [0.3, 0.3], sponsor: [1, 0], employees: [0.5, 0.35] };
/** Stock pay against what a listed company would give out. */
const STOCK_PAY: Record<OwnerKind, number> = { public: 1, sponsor: 0.3, founder: 0.35, family: 0, employees: 0.25 };
const CASH: Record<Health, Span> = { strong: [0.06, 0.13], steady: [0.03, 0.06], stretched: [0.018, 0.032], troubled: [0.01, 0.018] };

/** What a list adds in a given year. Margins and days stay where the last value put them; growth and building do not repeat. */
const stays = (xs: readonly number[], year: number): number => (year < 0 || !xs.length ? 0 : xs[Math.min(year, xs.length - 1)]);
const once = (xs: readonly number[], year: number): number => (year < 0 ? 0 : xs[year] ?? 0);

export function live(p: Plan): Past {
  const at = new Rng(p.seed), draw = (what: string, [a, b]: Span): number => at.fork(what).float(a, b), wobble = (what: string, size: number): number => clamp(at.fork(what).normal(0, size), -2 * size, 2 * size);
  const { money: m, health, trade, turns } = p, T = p.years, years = Array.from({ length: T }, (_, i) => i), sick = health === 'troubled', firm = p.owner.kind;
  /** Adds up what every turn does to one thing in one year. */
  const effect = (year: number, pick: (d: (typeof turns)[number]['does']) => readonly number[], how: typeof stays): number => sum(turns.map((t) => how(pick(t.does), year - t.at)));
  const inYear = (year: number, pick: (d: (typeof turns)[number]['does']) => number): number => sum(turns.filter((t) => t.at === year).map((t) => pick(t.does)));

  // Sales. The last year is where the plan wants it, and the opening year follows from the growth in between.
  const [slow, fast] = m.growth, base = sick ? slow - draw('decline', [0.02, 0.065]) : lerp(slow, fast, draw('pace', LEVEL[health].growth));
  // Where the market sets the price, it moves by itself, with half of last year's move still in it. A story about prices or costs has its year to itself.
  const told = (t: number): boolean => inYear(t, (d) => d.price) !== 0 || effect(t, (d) => d.gross, once) !== 0;
  const market = years.reduce<number[]>((a, t) => [...a, !m.swing || told(t) ? a[t - 1] ?? 1 : Math.exp(0.5 * Math.log(a[t - 1] ?? 1) + wobble(`market ${t}`, m.swing))], []);
  const smallest = p.business.sheds == null ? 0 : p.business.parts[p.business.sheds][1] / sum(p.business.parts.map((x) => x[1]));
  // Whoever loses its largest customer sells less that year, however well the rest is going, and whoever wins a large one sells more.
  const is = (t: number, id: string): boolean => turns.some((x) => x.at === t && x.kind.id === id);
  const own = years.map((t) => clamp(roundTo((1 + base + wobble(`growth ${t}`, 0.012) + effect(t, (d) => d.growth, once) + inYear(t, (d) => d.price)) * (market[t] / (market[t - 1] ?? 1)) - 1, 3), is(t, 'big-win') ? 0.015 : -0.9, is(t, 'lost-customer') ? -0.02 : 9));
  const bought = years.map((t) => inYear(t, (d) => d.buys)), left = years.map((t) => (turns.some((x) => x.at === t && x.does.sells) ? smallest : 0));
  const opening = p.sales / years.reduce((a, t) => a * (1 + own[t] + bought[t] - left[t]), 1);

  // Margins drift from where the company was to where it is, and turns push them off that line.
  const span = (range: Span, end: 'start' | 'end', extra: number): number => lerp(range[0], range[1], clamp(draw(`level ${end}`, LEVEL[health][end]) + extra, 0, 1));
  const lean = wobble('lean', 0.12), fallen = draw('fallen', [0.52, 0.8]);
  const profit0 = span(m.ebitda, 'start', 0), profit1 = sick ? m.ebitda[0] * fallen : span(m.ebitda, 'end', 0);
  const gross0 = span(m.gross, 'start', lean), gross1 = sick ? m.gross[0] - (m.ebitda[0] - profit1) * 0.75 : span(m.gross, 'end', lean);
  // Statements are rounded to $0.1m, which a small company can see in its margins. This keeps the rounding from carrying them out of the industry's range.
  const grain = 0.15 / Math.min(opening, p.sales);
  const rd = (m.rd ?? 0) * draw('research', [0.85, 1.15]), stockPay = (m.stock ?? 0.004) * STOCK_PAY[firm] * draw('stock pay', [0.8, 1.2]);
  const along = (a: number, b: number, t: number): number => lerp(a, b, T > 1 ? t / (T - 1) : 1), least = Math.max(trade.ebitda[0] * 1.15, m.ebitda[0] * 0.3) + grain;
  // A year with a story about margins has them to itself: the slow drift and small moves wait, and so does the way back from an earlier story. Otherwise the numbers could say the opposite of the sentence.
  const calm = years.filter((t) => t > 0 && !told(t)), usual = years.map((t) => calm.filter((x) => x <= t).length / Math.max(1, calm.length)), quiet = years.map((t) => Math.max(0, ...calm.filter((x) => x <= t)));
  const since = (t: number, start: number): number => (t < start ? -1 : t - start - years.filter((x) => x > start && x <= t && told(x)).length), push = (t: number): number => sum(turns.map((x) => stays(x.does.gross, since(t, x.at))));
  const margins: { gross: number; sga: number; rd: number; stockPay: number }[] = [];
  for (const t of years) {
    const g0 = lerp(gross0, gross1, usual[t]) * (1 + wobble(`gross ${quiet[t]}`, 0.006)), sgaBase = Math.max(0.012, g0 - rd - stockPay - along(profit0, profit1, t));
    const price = turns.filter((x) => x.at <= t).reduce((a, x) => a * (1 + x.does.price), market[t]);
    // A price rise adds to sales and to gross profit in dollars, and leaves the cost of goods alone.
    const gross = clamp(1 - (1 - g0 * (1 + push(t))) / price, trade.gross[0] + grain, trade.gross[1] - grain);
    // Overhead moves the way its story says, at least half as far as the story alone would take it.
    const cut = effect(t, (d) => d.sga, once), before = margins[t - 1]?.sga ?? 0, planned = Math.max(0.01, sgaBase * (1 + effect(t, (d) => d.sga, stays)));
    const sga = !cut || !t ? planned : cut < 0 ? Math.min(planned, before * (1 + cut / 2)) : Math.max(planned, before * (1 + cut / 2)), research = rd * (1 + effect(t, (d) => d.rd, stays));
    // Even a bad year has a floor: below it the company would have closed, and there would be no story to tell.
    const over = Math.max(0, least - (gross - sga - research - stockPay)), spare = Math.max(0, gross - sga - research - stockPay - trade.ebitda[1] * 0.985);
    margins.push({ gross, sga: Math.max(0.005, sga - over + spare), rd: research, stockPay });
  }

  // How it runs: equipment, days, leases, cash.
  const plant = m.ppe * draw('plant', [0.86, 1.14]), wear = m.dep / m.ppe, care = { strong: 1.04, steady: 1, stretched: 0.84, troubled: 0.5 }[health];
  const late = sick ? 1 : health === 'stretched' ? 0.45 : 0;
  const days = (i: 0 | 1 | 2, t: number, more: number, pick: (d: (typeof turns)[number]['does']) => readonly number[]): number =>
    m.days[i] === 0 ? 0 : Math.max(1, Math.round(m.days[i] * draw(`days ${i}`, [0.88, 1.12]) * (1 + wobble(`days ${i} ${t}`, 0.02) + late * more * along(0, 1, t)) + effect(t, pick, stays)));
  const cashAim = draw('cash', CASH[health]) * (trade.id === 'software' ? 2 : 1), minCash = cashAim * 0.6, young = firm === 'public' && m.growth[1] > 0.14, payout = young ? 0 : draw('payout', PAYOUT[firm][health] ?? [0, 0]);
  const [cheap, dear] = RATE[health], rate0 = roundStep(lerp(cheap, dear, at.fork('rate').next()) + { small: 0.005, mid: 0, large: -0.005 }[p.size], 0.0025), cashRate = roundStep(draw('cash rate', [0.02, 0.035]), 0.0025);
  const rates = years.map((t) => roundStep(rate0 + effect(t, (d) => d.rate, stays), 0.0025));
  const [toLenders, toOwners] = sick || health === 'stretched' ? [1, 0] : SPARE[firm];
  const owes = (() => { const [a, b] = firm === 'sponsor' ? OWES[health].sponsor : OWES[health].own; return Math.min(8, lerp(a, b, at.fork('owes').next()) * trade.borrows); })();
  const lease = (m.lease ?? 0.02) * draw('leases', [0.8, 1.2]);

  // Wells change hands by themselves: the old owner collects and pays the bills from before the day of the sale. A company comes with its receivables, stock and bills.
  const wells = trade.goodwill === false, bills = (s: number, cogs: number, d: YearDrivers) => (wells ? { receivables: 0, inventory: 0, payables: 0, accrued: 0 } : { receivables: roundTo((s * d.dso) / 365, 1), inventory: roundTo((cogs * d.dio) / 365, 1), payables: roundTo((cogs * d.dpo) / 365, 1), accrued: roundTo(s * d.accruedPct, 1) });

  /** The whole run from one guess at the opening debt. */
  const run = (debt0: number): Past => {
    const first = openingYear(p, { sales: opening, gross: gross0, profit: profit0, rd, stockPay, plant, wear, lease, debt: debt0, cash: cashAim, days: ([0, 1, 2] as const).map((i) => Math.round(m.days[i] * draw(`days ${i}`, [0.88, 1.12]))), draw });
    const history: Year[] = [], happened: Happened[] = [];
    // Wells and land are carried at what was paid for them, so a producer that was bought has more on its books than its kind usually does, and keeps it.
    const steady = wells ? Math.max(plant, first.bs.ppe / first.is.revenue) : plant;
    let prev = first;
    for (const t of years) {
      const x = margins[t], sales = prev.is.revenue * (1 + own[t] + bought[t] - left[t]), h: Happened = { ...NOTHING_HAPPENED, rate: rates[t] }, extra: Extra = {}, r = (v: number): number => roundTo(v, 1);
      const d: YearDrivers = {
        growth: own[t], grossMargin: x.gross, sgaPct: x.sga, rdPct: x.rd, stockCompPct: x.stockPay, capexPct: 0, depPct: 0, amortization: prev.is.amortization, dso: days(0, t, 0.09, (e) => e.owed), dio: days(1, t, 0.12, (e) => e.stock), dpo: days(2, t, 0.34, (e) => e.owing),
        prepaidPct: m.prepaid ?? 0.012, accruedPct: m.accrued ?? 0.05, deferredRevenuePct: (m.deferred ?? 0) + effect(t, (e) => e.deferred, stays), taxRate: 0.25, interestRate: rates[t], cashRate, minCash: minCash * sales, dividendPct: payout,
      };
      const ebitda = sales * (x.gross - x.sga - x.rd - x.stockPay), typical = lerp(m.ebitda[0], m.ebitda[1], 0.45);

      if (bought[t]) {
        const s = bought[t] * prev.is.revenue, cogs = s * (1 - x.gross), price = s * typical * trade.multiple * draw('price paid', [0.55, 0.8]);
        const parcel: Parcel = { price: r(price), revenue: r(s), ...bills(s, cogs, d), deferredRevenue: wells ? 0 : r(s * d.deferredRevenuePct) };
        const inUse = parcel.receivables! + parcel.inventory! - parcel.payables! - parcel.accrued! - parcel.deferredRevenue!, rest = Math.max(0, parcel.price - inUse);
        parcel.ppe = wells ? r(rest) : r(Math.min(rest * 0.75, s * plant)); parcel.intangibles = r((rest - parcel.ppe) * 0.4);
        extra.bought = parcel; h.paid = parcel.price; h.brought = parcel.revenue!; d.amortization += r(parcel.intangibles / 10);
      }
      if (left[t]) {
        const s = left[t] * prev.is.revenue, cogs = s * (1 - x.gross), part = p.business.parts[p.business.sheds!];
        const parcel: Parcel = { price: r(s * typical * (part[2] ?? 1) * trade.multiple * draw('price got', [0.55, 0.8])), revenue: r(s), ...bills(s, cogs, d), ppe: r(prev.bs.ppe * left[t]), goodwill: r(prev.bs.goodwill * left[t]), intangibles: r(prev.bs.intangibles * left[t]) };
        extra.sold = parcel; h.proceeds = parcel.price; h.gone = parcel.revenue!; h.part = part[0]; d.amortization = r(d.amortization * (1 - left[t]));
      }
      const lost = turns.filter((e) => e.at === t).map((e) => e.does.writesDown);
      extra.wroteDown = { goodwill: r(sum(lost.map((e) => e.goodwill)) * prev.bs.goodwill), ppe: r(sum(lost.map((e) => e.ppe)) * prev.bs.ppe), inventory: r(sum(lost.map((e) => e.stock)) * prev.bs.inventory) };
      h.written = sum(Object.values(extra.wroteDown));
      // A one-time cost can take a large part of a year's EBITDA, and never so much that nothing is left.
      const most = Math.max(0, ebitda - trade.ebitda[0] * 1.1 * sales);
      h.oneOff = extra.oneOffCost = r(Math.min(inYear(t, (e) => e.oneOff) * ebitda, most));

      // Equipment wears out at a steady rate, and spending on it keeps up with sales unless money is short.
      const built = effect(t, (e) => e.builds, once), held = prev.bs.ppe + (extra.bought?.ppe ?? 0) - (extra.sold?.ppe ?? 0) - extra.wroteDown.ppe!, worn = wear * held;
      h.built = inYear(t, (e) => e.builds[0] ?? 0) ? r(inYear(t, (e) => e.builds[0] ?? 0) * prev.bs.ppe) : 0;
      const capex = (m.renews ? worn * m.renews * care : Math.max(worn * 0.25, (worn + (steady * sales - held) * 0.75) * care)) + built * prev.bs.ppe;
      d.depPct = worn / sales; d.capexPct = Math.max(capex, h.built * 1.05) / sales;
      extra.newLeases = Math.max(r(lease * sales) - prev.bs.leases, -r(prev.bs.leases * 0.12));
      extra.taxPutOff = trade.putsOff;

      const recap = r(inYear(t, (e) => e.pays) * ebitda), raised = r(inYear(t, (e) => e.raises) * ebitda), retired = r(inYear(t, (e) => e.retires) * ebitda);
      if (recap) { extra.borrowed = extra.specialDividend = h.borrowed = recap; }
      if (raised) { extra.sharesSold = h.raised = raised; extra.repaid = raised; }
      if (retired) extra.sharesBought = h.retired = retired;
      if (extra.sold) extra.repaid = (extra.repaid ?? 0) + extra.sold.price;

      // Try the year, then decide what to do with what is left over, or how to fill the hole.
      const scheduled = r(firm === 'public' ? 0 : prev.bs.debt * 0.03), go = (): Year => nextYear(prev, d, { interest: 'average', decimals: 1, repay: scheduled, extra, label: String(p.lastYear - T + 1 + t) });
      let y = go();
      const extraCash = y.bs.cash - cashAim * y.is.revenue, drawn = y.bs.revolver, drawable = ebitda * (sick ? 0.8 : 0.3);
      if (drawn > drawable) {
        extra.borrowed = (extra.borrowed ?? 0) + r(drawn - drawable * 0.4);
        y = go();
      } else if (extraCash > 0.004 * y.is.revenue && !drawn) {
        const back = r(Math.min(y.bs.debt, extraCash * toLenders)), out = r(Math.max(0, extraCash - back) * toOwners);
        extra.repaid = (extra.repaid ?? 0) + back;
        // Listed companies and employee owners buy shares back. A family or a founder takes a dividend.
        if (firm === 'public' || firm === 'employees') { if (!retired) extra.sharesBought = out; } else extra.specialDividend = (extra.specialDividend ?? 0) + out;
        y = go();
      }
      history.push(y); happened.push(h); prev = y;
    }
    const x = margins[T - 1];
    return { opening: first, history, happened, counts: [], habits: { grossMargin: x.gross, sga: x.sga, rd: x.rd, stockComp: x.stockPay, wear, growth: base, rate: rates[T - 1], cashRate, payout, minCash } };
  };

  // Each round moves the opening debt by however much the last one missed. Interest on the difference is all that is left over, so three rounds are plenty.
  // No bank would have lent more than this at the start, so a company that pays its debt down fast simply ends up owing less than it might.
  const lent = opening * profit0 * trade.borrows * (firm === 'sponsor' ? 6.2 : health === 'strong' ? 3 : health === 'steady' ? 3.8 : 5.5);
  let debt = Math.min(lent, owes * opening * profit0), past = run(debt);
  for (let i = 0; i < 3; i++) {
    const y = past.history[T - 1], aim = owes * (y.is.ebitda + past.happened[T - 1].oneOff), miss = aim - y.bs.debt - y.bs.revolver;
    if (Math.abs(miss) < 0.02 * Math.max(1, aim) || (debt === 0 && miss < 0) || (debt === lent && miss > 0)) break;
    debt = clamp(debt + miss, 0, lent);
    past = run(debt);
  }
  const counts = countsFor(p, past.opening, past.history), [main] = counts;
  return { ...past, counts, happened: main ? past.happened.map((h, t) => ({ ...h, count: main[t + 1], opened: Math.max(0, main[t + 1] - main[t]) })) : past.happened };
}

interface Start { sales: number; gross: number; profit: number; rd: number; stockPay: number; plant: number; wear: number; lease: number; debt: number; cash: number; days: number[]; draw(what: string, span: Span): number }

/** The balance sheet the history starts from, and enough of that year's income for the next one to carry on. */
function openingYear(p: Plan, o: Start): Year {
  const { money: m, trade, owner } = p, r = (x: number): number => roundTo(x, 1), sales = r(o.sales), cogs = r(sales * (1 - o.gross)), ebitda = sales * o.profit, at = new Rng(p.seed);
  const receivables = r((sales * o.days[0]) / 365), inventory = r((cogs * o.days[1]) / 365), payables = r((cogs * o.days[2]) / 365), prepaid = r(sales * (m.prepaid ?? 0.012)), accrued = r(sales * (m.accrued ?? 0.05)), deferredRevenue = r(sales * (m.deferred ?? 0));
  let ppe = r(sales * o.plant);
  const leases = r(sales * o.lease), debt = r(o.debt), cash = r(sales * o.cash), taxesPayable = r(sales * 0.004), dtl = r(ppe * 0.25 * clamp(trade.putsOff * 0.9, 0.05, 0.6));
  const inUse = receivables + inventory + prepaid + ppe - payables - accrued - deferredRevenue;

  // A few larger companies have a partner in a subsidiary, a stake in someone else, or preferred stock.
  const sizable = p.size !== 'small', partner = sizable && at.fork('partner').chance(0.12), stake = sizable && at.fork('stake').chance(0.12), pref = at.fork('preferred').chance(p.health === 'strong' ? 0.02 : owner.kind === 'public' || owner.kind === 'sponsor' ? 0.1 : 0);
  const nci = partner ? r(sales * o.draw('partner size', [0.015, 0.045])) : 0, toNci = r(nci * 0.12), investments = stake ? r(sales * o.draw('stake size', [0.02, 0.07])) : 0, otherIncome = r(investments * 0.08);
  const preferred = pref ? r(ebitda * o.draw('preferred size', [0.35, 0.8])) : 0, preferredDividend = r(preferred * 0.09);

  // Goodwill is what was paid for companies above the value of their assets. A buyout fund paid it for the whole company; a listed one, for the ones it bought.
  const others = debt + leases + taxesPayable + dtl + preferred + nci - cash - investments - leases, dear = { small: 0.68, mid: 0.82, large: 0.95 }[p.size];
  const price = owner.kind === 'sponsor' ? Math.max(ebitda * trade.multiple * dear * o.draw('entry', [0.88, 1.12]), debt / 0.72) : 0;
  const wanted = owner.kind === 'sponsor' ? Math.max(0, price - inUse) : owner.kind === 'public' ? sales * (m.goodwill ?? 0.15) * o.draw('appetite', [0.3, 1.7]) : sales * (m.goodwill ?? 0.15) * o.draw('appetite', [0, 0.35]);
  // Lenders want to see some equity. Where the debt is large it was mostly borrowed to buy things, so there is goodwill to show for it.
  const extra = Math.max(wanted, (others - inUse + 0.14 * inUse) / 0.86), none = trade.goodwill === false, intangibles = none ? 0 : r(extra * 0.38), goodwill = none ? 0 : r(extra - intangibles);
  if (none) ppe = r(ppe + extra);

  const assets = cash + receivables + inventory + prepaid + ppe + leases + intangibles + goodwill + investments, equity = assets - payables - accrued - deferredRevenue - taxesPayable - debt - leases - dtl;
  const common = equity - preferred - nci, paidIn = { public: 0.45, family: 0.06, founder: 0.12, sponsor: 0.94, employees: 0.25 }[owner.kind], commonStock = r(common * paidIn);
  const amortization = r(intangibles / 10), depreciation = r(ppe * o.wear), rest = { sga: r(sales * (o.gross - o.profit - o.rd - o.stockPay)), rd: r(sales * o.rd), stockComp: r(sales * o.stockPay) };
  const before = sales - cogs - rest.sga - rest.rd - rest.stockComp - depreciation - amortization + otherIncome, tax = r(Math.max(0, before) * 0.25);
  return {
    label: String(p.lastYear - p.years),
    is: totalIs({ revenue: sales, cogs, ...rest, depreciation, amortization, otherIncome, taxCurrent: tax, toNci }, preferredDividend),
    bs: totalBs({ cash, receivables, inventory, prepaid, ppe, rouAsset: leases, intangibles, goodwill, investments, payables, accrued, deferredRevenue, taxesPayable, debt, leases, dtl, preferred, commonStock, retained: roundTo(common - commonStock, 10), nci }),
    cf: totalCf({}),
  };
}
