/**
 * What happens to a company, and how it is told. Each turn moves the drivers of a year, the statements are worked out from those,
 * and only then is the sentence written, from the statements. So a story can never say something the numbers do not show.
 */
import type { Rich } from '~/core/exercise';
import { cap, millions, say } from '~/core/fmt';
import type { Rng } from '~/core/rng';
import type { Year } from '../types';
import { nameFor } from './names';
import { ratiosOf } from './reading';
import type { Doing, Drawn, Health, Plan, Span, Turn, TurnKind } from './shape';

// ------------------------------------------------------------------------------------------------ what can happen anywhere

/** A producer sells to whoever is at the end of the pipe, at the market's price, so stories about customers and prices are not its own. */
const market = (p: Plan): boolean => p.trade.id === 'upstream';
const accounts = (p: Plan): boolean => !p.business.through && !market(p);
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
    id: 'new-site', mood: 'good', needs: (p) => ordinary(p) && p.money.ppe >= 0.1, does: { builds: [[0.18, 0.42], [0.03, 0.1]], growth: [[0, 0.015], [0.025, 0.06]] },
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
    say: ['It bought back {retired} of its own shares in {year}, far more than in the years before.', 'With little debt and nothing it wanted to buy, it spent {retired} on its own shares in {year}.'],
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
const MONEY = new Set(['recap', 'refinanced', 'slow-payers', 'overstock', 'goodwill-loss', 'share-sale', 'buyback', 'closed-site', 'sold-unit']);

function draw(rng: Rng, d: Doing): Drawn {
  const one = (s?: Span, decimals = 3): number => (s ? rng.float(s[0], s[1], decimals) : 0), each = (s?: readonly Span[], decimals = 3): number[] => (s ?? []).map((x) => one(x, decimals));
  return {
    growth: each(d.growth), gross: each(d.gross), sga: each(d.sga), rd: each(d.rd), builds: each(d.builds), owed: each(d.owed, 0), stock: each(d.stock, 0), owing: each(d.owing, 0), deferred: each(d.deferred), rate: each(d.rate),
    price: d.price ? rng.step(d.price[0], d.price[1], 0.005) : 0, oneOff: one(d.oneOff), buys: one(d.buys), sells: !!d.sells, borrows: one(d.borrows), pays: one(d.pays), raises: one(d.raises), retires: one(d.retires),
    writesDown: { goodwill: one(d.writesDown?.goodwill), ppe: one(d.writesDown?.ppe), stock: one(d.writesDown?.stock) },
  };
}

/** What happens to this company, in order: one to three turns, never two in a year, and none in the first year. */
export function turnsFor(rng: Rng, p: Plan): Turn[] {
  const count = p.years === 3 ? rng.int(1, 2) : p.years === 4 ? rng.int(1, 3) : rng.int(2, 3), all = [...COMMON, ...p.trade.turns].filter((k) => !k.needs || k.needs(p));
  const buyers = rng.shuffle(p.business.buyers), out: Turn[] = [], free = new Set(Array.from({ length: p.years - 1 }, (_, i) => i + 1));
  for (let i = 0; i < count; i++) {
    const first = i === 0, explain = first && sick(p);
    const fits = all.filter((k) => !out.some((t) => t.kind.id === k.id || clash(t.kind.id, k.id)) && (!explain || (k.mood === 'bad' && !MONEY.has(k.id))) && (!first || p.health !== 'strong' || k.mood === 'good'));
    const kind = rng.weighted(fits, (k) => (k.weight ?? 1) * MOOD[p.health][k.mood]);
    // What put a company in trouble happened lately. Everything else can have happened at any time.
    const at = explain && p.health === 'troubled' ? rng.int(Math.max(1, p.years - 2), p.years - 1) : rng.pick([...free]);
    free.delete(at);
    const [adds, called] = p.business.adds, wanted = kind.does.buys != null;
    const target = wanted ? nameFor(rng.fork('target'), { industry: p.trade.id, called: [called], place: p.place, owner: 'public' }, new Set(p.name.split(' '))).name : '';
    out.push({ kind, at, does: draw(rng, kind.does), words: { buyer: buyers[i % buyers.length], left: rng.pick(p.trade.leaves), target, adds, weeks: rng.pick(['five', 'six', 'eight', 'nine', '11']), say: String(rng.int(0, 99)) } });
  }
  return out.sort((a, b) => a.at - b.at);
}

// ------------------------------------------------------------------------------------------------ telling it

/** What a year's turns came to in money, in $m, as the statements were made. */
export interface Happened {
  oneOff: number; built: number; paid: number; brought: number; proceeds: number; gone: number; part: string; written: number;
  borrowed: number; raised: number; retired: number; rate: number;
}
export const NOTHING_HAPPENED: Happened = { oneOff: 0, built: 0, paid: 0, brought: 0, proceeds: 0, gone: 0, part: '', written: 0, borrowed: 0, raised: 0, retired: 0, rate: 0 };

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

/** Every name a sentence can use in braces, worked out from two years of statements. A capital first letter starts a sentence. */
function slots(t: Turn, p: Plan, before: Year, year: Year, h: Happened, rateWas: number): Record<string, string> {
  const a = ratiosOf(before), b = ratiosOf(year), $ = millions, low = (s: string): string => s[0].toLowerCase() + s.slice(1);
  const sales = salesMove(before, year), gross = `Gross margin ${went(a.grossMargin, b.grossMargin, pct)}`, times = (x: number | null): string => (x == null ? 'no' : say(x, 'x'));
  const debt = a.debt < 0.05 ? `Debt went from nothing to ${times(b.debtToEbitda)} EBITDA` : `Debt ${went(a.debtToEbitda ?? 0, b.debtToEbitda ?? 0, (x) => say(x, 'x'))} EBITDA`;
  const days = (x: number): string => say(x, 'days');
  return {
    ...t.words, year: year.label, Buyer: cap(t.words.buyer), Sales: sales, sales: low(sales), Gross: gross, gross: low(gross),
    ebitda: `EBITDA ${went(before.is.ebitda, year.is.ebitda, (x) => $(x))}`, margin: pct(b.ebitdaMargin), without: pct((year.is.ebitda + h.oneOff) / year.is.revenue),
    price: pct(Math.abs(t.does.price)), input: p.business.input, site: p.business.site, fault: p.business.fault, goods: p.business.goods, premises: p.trade.premises, part: h.part ? low(h.part) : '',
    paid: $(h.paid), brought: $(h.brought), built: $(h.built), proceeds: $(h.proceeds), gone: $(h.gone), written: $(h.written), oneOff: $(h.oneOff), borrowed: $(h.borrowed), raised: $(h.raised), retired: $(h.retired),
    capex: $(-year.cf.capex), capexPct: pct(b.capexPct), Capex: `Capital spending ${went(a.capexPct, b.capexPct, pct)} of revenue`,
    Debt: debt, debt: low(debt), rate: say(h.rate, 'pct', 2), rateWas: say(rateWas, 'pct', 2), Interest: `Interest ${went(before.is.interestExpense, year.is.interestExpense, (x) => $(x))}`,
    Days: `Customers took ${days(b.dso)} to pay, ${b.dso > a.dso ? 'up' : 'down'} from ${say(a.dso, 'num', 0)}`, tied: $(year.bs.receivables - (a.dso / 365) * year.is.revenue, 1),
    Stock: `Goods sat for ${days(b.dio ?? 0)} before they sold, ${(b.dio ?? 0) > (a.dio ?? 0) ? 'up' : 'down'} from ${say(a.dio ?? 0, 'num', 0)}`, tiedStock: $(year.bs.inventory - ((a.dio ?? 0) / 365) * year.is.cogs, 1),
    Sga: `SG&A ${went(a.sgaPct, b.sgaPct, pct)} of revenue`, Deferred: `Money customers paid in advance ${went(before.bs.deferredRevenue, year.bs.deferredRevenue, (x) => $(x))}`,
  };
}

/** Puts values into a sentence. A name that nobody fills in stays visible, so a test can see it. */
export const fill = (words: string, values: Record<string, string>): string => words.replace(/\{(\w+)\}/g, (all, k: string) => values[k] ?? all);

/** One turn, told in a sentence or two from the statements it left behind. */
export function tell(t: Turn, p: Plan, before: Year, year: Year, h: Happened, rateWas: number): Rich {
  return fill(t.kind.say[+t.words.say % t.kind.say.length], slots(t, p, before, year, h, rateWas));
}
