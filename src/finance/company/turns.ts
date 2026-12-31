/**
 * What happens to a company, and how it is told. Each turn moves the drivers of a year, the statements are worked out from those,
 * and only then is the sentence written, from the statements. So a story can never say something the numbers do not show.
 */
import type { Rich } from '~/core/exercise';
import { cap, millions, plain, say } from '~/core/fmt';
import { roundStep, roundTo } from '~/core/num';
import type { Rng } from '~/core/rng';
import type { Year } from '../types';
import { nameFor } from './names';
import { ratiosOf } from './reading';
import type { Doing, Drawn, Health, Plan, Span, Turn, TurnKind } from './shape';
import { segment, some } from './words';

// ------------------------------------------------------------------------------------------------ what can happen anywhere

/** A producer sells to whoever is at the end of the pipe, at the market's price, so stories about customers and prices are not its own. */
const market = (p: Plan): boolean => p.trade.id === 'upstream';
/** How much of its revenue rests on a few customers. A distributor sells to thousands unless its file says otherwise. */
export const spreadOf = (p: Plan): 'few' | 'some' | 'many' => p.business.spread ?? (p.trade.id === 'distribution' ? 'many' : 'some');
/** Where the largest customer brings in one percent, nobody writes home about winning or losing one. */
const accounts = (p: Plan): boolean => !p.business.through && !market(p) && spreadOf(p) !== 'many';
const setsPrices = (p: Plan): boolean => !market(p) && p.trade.id !== 'midstream';
const goods = (p: Plan): boolean => p.money.days[1] >= 30;
const sick = (p: Plan): boolean => p.health === 'stretched' || p.health === 'troubled';
/** Barrels and pipelines are bought with their own words, in their own files. */
const ordinary = (p: Plan): boolean => p.trade.id !== 'upstream' && p.trade.id !== 'midstream';

export const COMMON: readonly TurnKind[] = [
  {
    id: 'lost-customer', mood: 'bad', weight: 1.4, needs: accounts, does: { growth: [[-0.16, -0.075], [-0.02, 0.01]], gross: [[-0.035, -0.01]] },
    say: ['In {year} its largest customer, {buyer}, {left}. {Sales}.', 'In {year} it lost its second-largest customer, {buyer}, which {left}. {Sales}, and {gross}.', 'In {year}, {buyer} that had bought from it for years {left}. {Sales}.'],
  },
  {
    id: 'big-win', mood: 'good', needs: accounts, does: { growth: [[0.05, 0.11], [0.01, 0.03]], owed: [[1, 4], [0, 1]] },
    say: ['It won a three-year contract with {buyer} in {year}. {Sales}.', '{Buyer} moved all of its business to it in {year}. {Sales}.', 'In {year} it won {buyer} from a competitor, its largest new customer in years. {Sales}.'],
  },
  {
    id: 'price-rise', mood: 'good', needs: setsPrices, does: { price: [0.03, 0.055], growth: [[-0.015, 0]] },
    say: ['It raised prices by {price} in {year} and lost few customers. {Gross}.', 'It put prices up by {price} in {year}, its first real rise in some time, and customers stayed. {Gross}.'],
  },
  {
    id: 'price-war', mood: 'bad', needs: setsPrices, does: { price: [-0.05, -0.025] },
    say: ['A competitor cut prices in {year}, and it followed to keep its customers. Its own prices came down by {price}. {Gross}.', 'It cut prices by {price} in {year} after a competitor did the same. {Gross}, and {ebitda}.'],
  },
  {
    id: 'cost-squeeze', mood: 'bad', weight: 1.3, needs: setsPrices, does: { gross: [[-0.1, -0.055], [-0.05, -0.02], [-0.03, 0]] },
    say: ['The cost of {input} went up in {year}, and its own prices did not keep up. {Gross}.', 'Its prices were already set for the year when the cost of {input} jumped in {year}. {Gross}, and {ebitda}.'],
  },
  {
    id: 'bought-company', mood: 'mixed', weight: 1.7, needs: ordinary, does: { buys: [0.06, 0.2] },
    say: ['It bought {target}, {adds}, for {paid} in {year}. The purchase added {brought} of revenue.', 'In {year} it paid {paid} for {target}, {adds} with {brought} of revenue. {Debt}.', 'It bought {target}, {adds}, in {year}. The price was {paid}, for a business with {brought} of revenue.'],
  },
  {
    id: 'new-site', mood: 'good', needs: (p) => ordinary(p) && !!p.business.site && p.money.ppe >= 0.1, does: { builds: [[0.18, 0.42], [0.03, 0.1]], growth: [[0, 0.015], [0.025, 0.06]] },
    say: ['It spent {built} on {site} in {year}. {Capex}.', 'It ran out of room in {year} and spent {built} on {site}. {Capex}.'],
  },
  {
    id: 'one-time-bill', mood: 'bad', does: { oneOff: [0.1, 0.27] },
    say: ['It spent {oneOff} on {fault} in {year}. The cost sits in SG&A, and without it EBITDA margin would have been {without} instead of {margin}.', 'SG&A in {year} includes {oneOff} for {fault}. A seller will add it back, and a careful buyer will ask whether it is really gone.'],
  },
  {
    id: 'recap', mood: 'mixed', needs: (p) => (p.owner.kind === 'sponsor' || p.owner.kind === 'family') && p.health !== 'troubled', does: { borrows: [1, 1.8], pays: [1, 1.8] },
    say: ['In {year} it borrowed {borrowed} and paid all of it to its owners as a dividend. {Debt}.', 'Its owners took out {borrowed} in {year}, paid for with a new loan. {Debt}.'],
  },
  {
    id: 'refinanced', mood: 'bad', needs: sick, does: { rate: [[0.012, 0.025]] },
    say: ['Its main loan came due in {year}, and the new one costs {rate} a year instead of {rateWas}. {Interest}.', 'Lenders gave it more time to repay in {year} and asked for a higher rate in return: {rate}, up from {rateWas}. {Interest}.'],
  },
  {
    id: 'slow-payers', mood: 'bad', needs: (p) => accounts(p) && p.money.days[0] >= 25, does: { owed: [[10, 20], [6, 12], [3, 8]] },
    say: ['{Buyer} and a few other large customers began paying late in {year}. {Days}, which tied up {tied}.', 'It gave customers longer to pay in {year} so that it would keep their orders. {Days}, which tied up {tied}.'],
  },
  {
    id: 'overstock', mood: 'bad', needs: goods, does: { stock: [[18, 42], [8, 22], [0, 12]], growth: [[-0.03, -0.01]] },
    say: ['It ended {year} with more {goods} than it could sell. {Stock}, which tied up {tiedStock}.', 'Customers cut their orders late in {year}, after it had already stocked up on {goods}. {Stock}, which tied up {tiedStock}.'],
  },
  {
    id: 'closed-site', mood: 'mixed', weight: 0.8, needs: (p) => p.health !== 'strong' && ordinary(p), does: { growth: [[-0.045, -0.015]], oneOff: [0.07, 0.15], writesDown: { ppe: [0.06, 0.14] }, gross: [[0, 0.01], [0.02, 0.05]] },
    say: ['It closed its oldest {premises} in {year} to save money. That meant a {written} write-down of the building and equipment, and {oneOff} for severance and moving.', 'In {year} it shut one {premises} and moved the work to the others. Severance and moving cost {oneOff}, and it wrote off {written} of equipment.'],
  },
  {
    id: 'goodwill-loss', mood: 'bad', needs: (p) => sick(p) && ordinary(p) && (p.owner.kind === 'sponsor' || (p.money.goodwill ?? 0) >= 0.15), does: { writesDown: { goodwill: [0.3, 0.7] } },
    say: ['It wrote off {written} of goodwill in {year}. The charge used no cash. It says that a business it bought earlier turned out to be worth less than the price.', 'In {year} its auditors would not carry an old purchase at full value any longer, and it wrote off {written} of goodwill. No cash left the company.'],
  },
  {
    id: 'sold-unit', mood: 'mixed', weight: 0.9, needs: (p) => p.business.sheds != null && p.health !== 'strong', does: { sells: true },
    say: ['It sold its {part} business for {proceeds} in {year} and used the money to pay down debt. {Debt}.', 'In {year} it sold its {part} business, which had {gone} of revenue, for {proceeds}. The money went to its lenders.'],
  },
  {
    id: 'share-sale', mood: 'mixed', needs: (p) => p.owner.kind === 'public' && p.health !== 'strong', does: { raises: [0.5, 1.2] },
    say: ['It sold {raised} of new shares in {year} and used the money to pay down debt. {Debt}.'],
  },
  {
    id: 'buyback', mood: 'good', needs: (p) => p.owner.kind === 'public' && p.health === 'strong', does: { retires: [0.45, 0.9] },
    say: ['It bought back {retired} of its own shares in {year}, after {retiredWas} the year before.', 'With little debt and nothing it wanted to buy, it spent {retired} on its own shares in {year}.'],
  },
  {
    id: 'cost-cuts', mood: 'good', needs: (p) => p.health !== 'strong', does: { sga: [[-0.05, -0.02], [-0.11, -0.07]] },
    say: ['A new chief executive arrived in {year} and cut office costs. {Sga}.', 'It replaced its chief executive in {year}, and the new one started by cutting overhead. {Sga}.'],
  },
];

/** Pairs that would make no sense in one company's few years. */
const CLASH: readonly (readonly [string, string])[] = [['bought-company', 'sold-unit'], ['recap', 'share-sale'], ['recap', 'refinanced'], ['recap', 'buyback'], ['buyback', 'share-sale'], ['price-rise', 'price-war'], ['new-site', 'closed-site'], ['goodwill-loss', 'bought-company']];
const clash = (a: string, b: string): boolean => CLASH.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** How welcome each mood is, by health: how much of what happens to a troubled company is bad. */
const MOOD: Record<Health, Record<TurnKind['mood'], number>> = {
  strong: { good: 1, mixed: 0.4, bad: 0 }, steady: { good: 0.6, mixed: 0.5, bad: 0.4 }, stretched: { good: 0.12, mixed: 0.5, bad: 1 }, troubled: { good: 0.06, mixed: 0.2, bad: 1 },
};
/** Turns that say enough about the business to explain why a company is in trouble. The rest are about its money. */
const MONEY = new Set(['one-time-bill', 'recap', 'refinanced', 'slow-payers', 'overstock', 'goodwill-loss', 'share-sale', 'buyback', 'closed-site', 'sold-unit']);

/** `thin` is under 1 for a business that keeps little of each dollar. A price rise that is ordinary elsewhere would double its earnings. */
function draw(rng: Rng, d: Doing, thin: number): Drawn {
  const one = (s?: Span, decimals = 3): number => (s ? rng.float(s[0], s[1], decimals) : 0), each = (s?: readonly Span[], decimals = 3): number[] => (s ?? []).map((x) => one(x, decimals));
  return {
    growth: each(d.growth), gross: each(d.gross), sga: each(d.sga), rd: each(d.rd), builds: each(d.builds), owed: each(d.owed, 0), stock: each(d.stock, 0), owing: each(d.owing, 0), deferred: each(d.deferred), rate: each(d.rate),
    price: d.price ? roundTo(Math.sign(d.price[0]) * Math.max(0.01, roundStep(Math.abs(rng.step(d.price[0], d.price[1], 0.005)) * thin, 0.005)), 3) : 0, oneOff: one(d.oneOff), buys: one(d.buys), sells: !!d.sells, borrows: one(d.borrows), pays: one(d.pays), raises: one(d.raises), retires: one(d.retires),
    writesDown: { goodwill: one(d.writesDown?.goodwill), ppe: one(d.writesDown?.ppe) },
  };
}

/** Only a chain closes its stores, only a hospital group closes hospitals, and only a maker of things closes a plant. */
const FITS: readonly (readonly [RegExp, RegExp])[] = [[/store|shelf|brand/, /store|chain|retail|grocer|club|market|pharmac|outlet/], [/hospital/, /hospital|health/], [/\bplant\b|parts itself/, /maker|manufactur|plant|factory|mill|builder|producer|contractor/]];
function reasonsFor(buyer: string, leaves: readonly string[]): readonly string[] {
  const fit = leaves.filter((x) => FITS.every(([reason, who]) => !reason.test(x) || who.test(buyer)));
  return fit.length ? fit : ['found a cheaper supplier', 'moved its business to a larger competitor'];
}

/** What happens to this company, in order: one to three turns, never two in a year, and none in the first year. */
export function turnsFor(rng: Rng, p: Plan): Turn[] {
  const count = p.years === 3 ? rng.int(1, 2) : p.years === 4 ? rng.int(1, 3) : rng.int(2, 3), all = [...COMMON.filter((k) => !p.trade.skips?.includes(k.id)), ...p.trade.turns].filter((k) => !k.needs || k.needs(p));
  const buyers = rng.shuffle(p.business.buyers), out: Turn[] = [], free = new Set(Array.from({ length: p.years - 1 }, (_, i) => i + 1));
  for (let i = 0; i < count; i++) {
    const first = i === 0, explain = first && sick(p);
    const inTime = (k: TurnKind): number[] => [...free].filter((t) => !k.when || k.when(p.lastYear - p.years + 1 + t));
    const can = all.filter((k) => inTime(k).length > 0 && !out.some((t) => t.kind.id === k.id || clash(t.kind.id, k.id) || (p.health === 'steady' && k.mood === 'bad' && t.kind.mood === 'bad'))), wanting = can.filter((k) => (!explain || (k.mood === 'bad' && !MONEY.has(k.id))) && (!first || p.health !== 'strong' || k.mood === 'good'));
    // An industry may have nothing of the kind that can happen in these years. Anything that fits the company's health is better than a year with no story.
    const fits = wanting.length ? wanting : can.filter((k) => MOOD[p.health][k.mood] > 0);
    if (!fits.length) break;
    const kind = rng.weighted(fits, (k) => (k.weight ?? 1) * MOOD[p.health][k.mood]);
    // What put a company in trouble happened lately. Everything else can have happened at any time.
    const open = inTime(kind), lately = open.filter((t) => t >= p.years - 2), at = rng.pick(explain && p.health === 'troubled' && lately.length ? lately : open);
    free.delete(at);
    const [adds, called] = p.business.adds, wanted = kind.does.buys != null;
    const target = wanted ? nameFor(rng.fork('target'), { industry: p.trade.id, called: [called], place: p.place, owner: 'public' }, new Set(p.name.split(' '))).name : '';
    out.push({ kind, at, does: draw(rng, kind.does, COMMON.includes(kind) ? Math.min(1, (p.money.ebitda[0] + p.money.ebitda[1]) / 0.18) : 1), words: { buyer: buyers[i % buyers.length], left: rng.pick(reasonsFor(buyers[i % buyers.length], p.trade.leaves)), target, adds, weeks: rng.pick(['five', 'six', 'eight', 'nine', '11']), say: String(rng.int(0, 99)) } });
  }
  return out.sort((a, b) => a.at - b.at);
}

// ------------------------------------------------------------------------------------------------ telling it

/** What a year's turns came to in money, in $m, as the statements were made. */
export interface Happened {
  oneOff: number; built: number; paid: number; brought: number; proceeds: number; gone: number; part: string; written: number;
  borrowed: number; raised: number; retired: number; rate: number;
  /** For a company that counts clinics or restaurants: how many it had at the end of the year, and how many more than a year before. */
  count: number; opened: number;
}
export const NOTHING_HAPPENED: Happened = { oneOff: 0, built: 0, paid: 0, brought: 0, proceeds: 0, gone: 0, part: '', written: 0, borrowed: 0, raised: 0, retired: 0, rate: 0, count: 0, opened: 0 };

const pct = (x: number): string => say(x, 'pct');
/** "went up from 31.2% to 34.1%", with the verb the numbers call for. */
function went(a: number, b: number, write: (x: number) => string): string {
  return write(a) === write(b) ? `stayed at ${write(b)}` : `went ${b > a ? 'up' : 'down'} from ${write(a)} to ${write(b)}`;
}
/** "Revenue fell 8.2% to $142.3m". */
export function salesMove(before: Year, year: Year): string {
  const g = year.is.revenue / before.is.revenue - 1, to = millions(year.is.revenue);
  return pct(Math.abs(g)) === '0%' ? `Revenue stayed at ${to}` : g < 0 ? `Revenue fell ${pct(-g)} to ${to}` : `Revenue ${g < 0.015 ? 'grew only' : 'grew'} ${pct(g)} to ${to}`;
}

/** Every name a sentence can use in braces, worked out from two years of statements. A capital first letter starts a sentence. Each is a function, so that only the ones a sentence uses are worked out. */
function slots(t: Turn, p: Plan, before: Year, year: Year, h: Happened, rateWas: number): Record<string, () => string> {
  const a = ratiosOf(before), b = ratiosOf(year), $ = millions, low = (s: string): string => s[0].toLowerCase() + s.slice(1), days = (x: number): string => say(x, 'days'), times = (x: number | null): string => (x == null ? 'no' : say(x, 'x'));
  // Good news in a bad year is told as such, because a reader would otherwise stop and wonder.
  const sales = (): string => (t.kind.mood === 'bad' ? salesMove(before, year).replace('Revenue grew ', 'Revenue still grew ').replace('still grew only', 'grew only') : salesMove(before, year));
  // A margin that does not follow the price has a reason, and arithmetic says which: the cost of what it sells moved the same way.
  const beside = t.does.price < 0 && b.grossMargin > a.grossMargin - 0.0005 ? 'Its costs came down as well, so gross margin' : t.does.price > 0 && b.grossMargin < a.grossMargin + 0.0005 ? 'Its costs went up as well, so gross margin' : 'Gross margin';
  // The same goes for a year in which a cost jumped and the margin looks the same: something else came down.
  const held = (t.does.gross[0] ?? 0) < 0 && !t.does.growth.length && t.does.price === 0 && pct(a.grossMargin) === pct(b.grossMargin);
  const gross = (): string => `${held ? 'It saved nearly as much in other places, so gross margin' : beside} ${went(a.grossMargin, b.grossMargin, pct)}`, debt = (): string => {
    const more = b.debt - a.debt, was = times(a.debtToEbitda), is = times(b.debtToEbitda), heavier = (b.debtToEbitda ?? 0) - (a.debtToEbitda ?? 0);
    return a.debt < 0.05 ? `Debt went from nothing to ${is} EBITDA`
      : more > 0.05 && (heavier <= 0 || was === is) ? `Debt went up by ${$(more)}, and at ${is} EBITDA it weighs ${heavier <= 0 ? 'no more than' : 'about as much as'} before, because EBITDA grew too`
      : more < -0.05 && heavier >= 0 ? `Debt came down by ${$(-more)}, and because EBITDA fell faster it still ${was === is ? `stayed at ${is}` : `went from ${was} to ${is}`} EBITDA`
      : `Debt ${went(a.debtToEbitda ?? 0, b.debtToEbitda ?? 0, times)} EBITDA`;
  };
  const words = Object.fromEntries(Object.entries(t.words).map(([k, v]) => [k, () => v]));
  return {
    ...words, year: () => year.label, Buyer: () => cap(t.words.buyer), Sales: sales, sales: () => low(sales()), Gross: gross, gross: () => low(gross()),
    ebitda: () => `EBITDA ${went(before.is.ebitda, year.is.ebitda, (x) => $(x))}`, margin: () => pct(b.ebitdaMargin), without: () => pct((year.is.ebitda + h.oneOff) / year.is.revenue),
    price: () => pct(Math.abs(t.does.price)), input: () => p.business.input, site: () => p.business.site ?? '', fault: () => p.business.fault, goods: () => p.business.goods, premises: () => p.trade.premises, part: () => (h.part ? segment(h.part) : ''),
    paid: () => $(h.paid), brought: () => $(h.brought), built: () => $(h.built), proceeds: () => $(h.proceeds), gone: () => $(h.gone), written: () => $(h.written), oneOff: () => $(h.oneOff), borrowed: () => $(h.borrowed), raised: () => $(h.raised), retired: () => $(h.retired), retiredWas: () => (before.cf.buybacks < -0.05 ? $(-before.cf.buybacks) : 'none'),
    capex: () => $(-year.cf.capex), capexPct: () => pct(b.capexPct), Capex: () => (b.capexPct > a.capexPct ? `Capital spending ${went(a.capexPct, b.capexPct, pct)} of revenue` : `Capital spending came to ${pct(b.capexPct)} of revenue, after ${pct(a.capexPct)} the year before`),
    Debt: debt, debt: () => low(debt()), rate: () => say(h.rate, 'pct', 2), rateWas: () => say(rateWas, 'pct', 2),
    Interest: () => (year.is.interestExpense > before.is.interestExpense + 0.05 || h.rate <= rateWas ? `Interest ${went(before.is.interestExpense, year.is.interestExpense, (x) => $(x))}` : $(year.is.interestExpense) === $(before.is.interestExpense) ? `Interest stayed at ${$(year.is.interestExpense)}, only because it owed less` : `Interest came to ${$(year.is.interestExpense)}, against ${$(before.is.interestExpense)} the year before, only because it owed less`),
    Days: () => `Customers took ${days(b.dso)} to pay, ${b.dso > a.dso ? 'up' : 'down'} from ${say(a.dso, 'num', 0)}`, tied: () => $(roundTo(year.bs.receivables - (a.dso / 365) * year.is.revenue, 1)),
    Stock: () => `Goods sat for ${days(b.dio ?? 0)} before they sold, ${(b.dio ?? 0) > (a.dio ?? 0) ? 'up' : 'down'} from ${say(a.dio ?? 0, 'num', 0)}`, tiedStock: () => $(roundTo(year.bs.inventory - ((a.dio ?? 0) / 365) * year.is.cogs, 1)),
    opened: () => some(h.opened, p.business.counts?.[0][0] ?? p.trade.premises), count: () => plain(h.count, 0),
    Sga: () => `SG&A ${went(a.sgaPct, b.sgaPct, pct)} of revenue`, Deferred: () => `Money customers paid in advance ${went(before.bs.deferredRevenue, year.bs.deferredRevenue, (x) => $(x))}`,
  };
}

/** Puts values into a sentence. A name that nobody fills in stays visible, so a test can see it. */
export const fill = (words: string, values: Record<string, string>): string => words.replace(/\{(\w+)\}/g, (all, k: string) => values[k] ?? all);

/** One turn, told in a sentence or two from the statements it left behind. */
export function tell(t: Turn, p: Plan, before: Year, year: Year, h: Happened, rateWas: number): Rich {
  const all = slots(t, p, before, year, h, rateWas), words = t.kind.say[+t.words.say % t.kind.say.length];
  const told = fill(words, Object.fromEntries([...words.matchAll(/\{(\w+)\}/g)].flatMap(([, k]) => (k in all ? [[k, all[k]()]] : []))));
  return `${told}${/EBITDA (went|stayed)|margin went down/.test(told) ? '' : fellFar(before, year, /Revenue fell/.test(told))}`;
}

/** A year in which EBITDA fell by a fifth or more needs a reason. When the story is about something else, this names the line that did most of it, or the two largest where none did. */
function fellFar(before: Year, year: Year, saidSales: boolean): string {
  const a = ratiosOf(before), b = ratiosOf(year), sales = year.is.revenue, was = before.is.ebitda, is = year.is.ebitda;
  if (is > was * 0.8) return '';
  const lines = [
    { cost: (a.grossMargin - b.grossMargin) * sales, words: `gross margin ${went(a.grossMargin, b.grossMargin, pct)}` },
    { cost: (b.sgaPct - a.sgaPct) * sales, words: `SG&A ${went(a.sgaPct, b.sgaPct, pct)} of revenue` },
    { cost: (b.rdPct - a.rdPct) * sales, words: `R&D ${went(a.rdPct, b.rdPct, pct)} of revenue` },
    { cost: (before.is.revenue - sales) * a.ebitdaMargin, words: saidSales ? 'of the sales it lost' : `revenue fell ${pct(1 - sales / before.is.revenue)}` },
  ].sort((x, y) => y.cost - x.cost);
  return ` EBITDA fell from ${millions(was)} to ${millions(is)}, ${lines[0].cost >= (was - is) / 2 ? `mostly because ${lines[0].words}` : `partly because ${lines[0].words} and partly because ${lines[1].words}`}.`;
}
