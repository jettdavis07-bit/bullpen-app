/**
 * What a company would be worth in a sale, and to whom. A company in the same trade can pay for the costs it would take out.
 * A fund can pay what its lenders and its target return allow, which is worked out with the buyout engine from the base case.
 */
import type { Rich } from '~/core/exercise';
import { fmt, list, millions, say } from '~/core/fmt';
import { clamp, last, mean, median, percentile, roundStep, roundTo, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import type { Day } from '~/core/time';
import { priceFor } from '../dilution';
import { loan, solveEntry, type LboInput } from '../lbo';
import type { Company } from '../types';
import { sharedBy } from './alike';
import { PLACE } from './counts';
import { pastDealsOf } from './deals';
import { forecastOf } from './cases';
import { doesOf, makeCompany, workingsOf } from './make';
import { fundFor } from './names';
import { band } from './plan';
import { bestPart, earnedMultiple, listedLike, peersOf, tradingOf, usualEbitda } from './peers';
import { ratiosOf } from './reading';
import type { Business, Health, Plan, Size } from './shape';
import { midway } from './words';

const pct = (x: number, decimals = 0): string => say(x, 'pct', decimals);
const times = (x: number): string => say(x, 'x');
/** Nobody offers $183.27m. Where shareholders own only a thin slice below the debt, a coarse step would move the price per share a lot, so the step follows the smaller of the two. */
const tidy = (ev: number, equity = ev): number => roundStep(ev, Math.min(ev, equity) > 1000 ? 10 : Math.min(ev, equity) > 200 ? 5 : Math.min(ev, equity) > 40 ? 1 : Math.min(ev, equity) > 10 ? 0.5 : 0.1);

export interface Offer {
  ev: number;
  /** Of the last year's EBITDA without one-time costs. */
  multiple: number;
  /** For a listed company: the price per share that this comes to, and how far above today's it is. */
  perShare: number | null;
  premium: number | null;
}
/** What an enterprise value comes to per share, for a listed company. */
export function offerAt(c: Company, ev: number): Offer {
  const { capital: k } = c, multiple = ev / usualEbitda(c).ebitda;
  if (k.sharePrice == null) return { ev, multiple, perShare: null, premium: null };
  const left = ev - sum(k.debt.map((d) => d.amount)) - k.preferred - k.nci + k.cash + k.investments, perShare = roundTo(Math.max(0, priceFor(k, Math.max(left, 0.01))), 2);
  return { ev, multiple, perShare, premium: perShare / k.sharePrice - 1 };
}

// ------------------------------------------------------------------------------------------------ what it is worth

export interface Way { id: 'market' | 'peers' | 'deals' | 'buyout'; label: string; low: number; high: number; say: Rich }
export interface Worth {
  /** The last year's EBITDA without one-time costs. Every multiple here is of this. */
  ebitda: number;
  /** What the business is worth to an owner who changes nothing: today's price for a listed company, and for a private one the multiple its growth and margins earn. */
  ev: number;
  multiple: number;
  /** Enterprise values by each method, as on a [[football field]]. */
  ways: Way[];
  say: Rich;
}

/** What a whole company like this sells for, in years of EBITDA: a listed one goes for about a fifth more than its shares trade at. */
function controlled(c: Company): number {
  const { ebitda } = usualEbitda(c), t = tradingOf(c);
  return (t ? tradingOf(c, t.price * 1.2)!.ev : standalone(c)) / ebitda;
}

/** The buyout behind what a fund could pay, for whoever wants to open it up. The fund sells at the multiple that whole companies like this one go for now. `extra` is EBITDA that the books do not show and the next owner would have, such as pay above the going rate. It grows with sales. */
export function buyoutOf(c: Company, o: { debt?: number; better?: number; multiple?: number; extra?: number } = {}): LboInput {
  const { plan: p } = workingsOf(c.id), y = last(c.history), ebitda = usualEbitda(c).ebitda + (o.extra ?? 0), more = (o.extra ?? 0) / y.is.revenue, multiple = o.multiple ?? controlled(c), base = forecastOf(c, 5).years, at = (f: (i: number) => number): number[] => base.map((_, i) => f(i));
  const turns = roundStep(o.debt ?? clamp({ strong: 5.5, steady: 5, stretched: 4.25, troubled: 3.25 }[p.health] * p.trade.borrows, 1.5, Math.min(6.5, multiple * 0.62)), 0.25);
  return {
    revenue: y.is.revenue, ebitda, price: roundTo(multiple, 1), minCash: roundTo(c.drivers.minCash, 1), dealFees: 0.02,
    debt: p.size === 'small' ? [loan('unitranche', { turns })] : [loan('termB', { turns: roundTo(turns * 0.7, 2) }), loan('seniorNotes', { turns: roundTo(turns * 0.3, 2) })],
    plan: {
      years: 5, growth: at((i) => base[i].is.revenue / (base[i - 1] ?? y).is.revenue - 1), margin: at((i) => base[i].is.ebitda / base[i].is.revenue + more + (o.better ?? 0.003) * (i + 1)),
      capex: at((i) => -base[i].cf.capex / base[i].is.revenue), depreciation: at((i) => base[i].is.depreciation / base[i].is.revenue), workingCapital: Math.max(0, ratiosOf(y).workingCapitalPct),
    },
    exit: { year: 5, multiple: roundTo(multiple, 1), fees: 0.01 },
  };
}
/** The most a fund can pay and still make its return, or null when no price works. */
const canPay = (input: LboInput, target: number): number | null => solveEntry(input, target)?.ev ?? null;
/** The same for a company with add-backs in its book. */
export const fundPays = (c: Company, target: number, extra: number): number | null => canPay(buyoutOf(c, { extra }), target);

/** What the business is worth as it is, before anybody pays for control. */
export function standalone(c: Company): number {
  const t = tradingOf(c);
  return t ? t.ev : usualEbitda(c).ebitda * earnedMultiple(c);
}

export function worthOf(c: Company, today?: Day): Worth {
  const { plan: { business } } = workingsOf(c.id), { ebitda, oneTime } = usualEbitda(c), once = millions(ebitda) !== millions(ebitda - oneTime), ev = standalone(c), multiple = ev / ebitda, listed = tradingOf(c), peers = peersOf(c).filter((x) => x.belongs).map((x) => x.evEbitda), deals = pastDealsOf(c, 6, today).filter((d) => !/forced/.test(d.careful ?? '')).map((d) => d.evEbitda);
  const spread = (xs: readonly number[]): [number, number] => [tidy(percentile(xs, 0.25) * ebitda), tidy(percentile(xs, 0.75) * ebitda)], between = (xs: readonly number[]): string => `${times(percentile(xs, 0.25))} to ${times(percentile(xs, 0.75))}`;
  const input = buyoutOf(c), low = canPay(input, 0.25), high = canPay(input, 0.2), ways: Way[] = [];
  if (listed) { const a = offerAt(c, ev), up = (x: number): number => { const t = tradingOf(c, listed.price * (1 + x))!; return tidy(t.ev); }; ways.push({ id: 'market', label: 'Share price plus 20% to 40%', low: up(0.2), high: up(0.4), say: `The shares trade at ${fmt(a.perShare!, 'ps')}, or ${times(multiple)} EBITDA. Buyers of listed companies mostly pay 20% to 40% more than that.` }); }
  ways.push({ id: 'peers', label: 'Listed peers', low: spread(peers)[0], high: spread(peers)[1], say: `The middle half of its peers trades at ${between(peers)} EBITDA, and the median is ${times(median(peers))}.${multiple < percentile(peers, 0.25) ? ' This company is weaker than most of them, so look at the low end or below it.' : multiple > percentile(peers, 0.75) ? ' This company is better than most of them, so look at the high end.' : ''}` });
  if (deals.length > 2) ways.push({ id: 'deals', label: 'Past deals', low: spread(deals)[0], high: spread(deals)[1], say: `Buyers paid ${between(deals)} EBITDA in the middle half of past deals. Those prices include control of the company.` });
  if (low && high) ways.push({ id: 'buyout', label: 'What a fund could pay', low: tidy(low), high: tidy(high), say: `A fund that wants 25% a year can pay ${millions(tidy(low))}, and one that settles for 20% can pay ${millions(tidy(high))}. It borrows ${times(sum((input.debt ?? []).map((d) => d.turns ?? 0)))} EBITDA and sells after five years at ${times(input.exit!.multiple!)}, the multiple of ${listed ? 'today’s share price plus 20%' : 'the business today'}.` });
  const rows = peersOf(c).filter((x) => x.belongs), mid = median(peers), above = multiple > mid, y = last(c.history).is, growth = mean(c.drivers.growth.slice(0, 3)) - median(rows.map((x) => x.growth)), margin = ebitda / y.revenue - median(rows.map((x) => x.margin)), size = y.revenue / median(rows.map((x) => x.revenue));
  const because = above ? [growth > 0.004 && 'it grows faster', margin > 0.008 && 'it keeps more of each dollar', size > 1.6 && 'it is larger', (business.worth ?? 1) > 1.04 && 'buyers pay more for this line of work'] : [growth < -0.004 && 'it grows more slowly', margin < -0.008 && 'it keeps less of each dollar', size < 0.6 && 'it is smaller', (business.worth ?? 1) < 0.96 && 'buyers pay less for this line of work'], reasons = because.filter((x): x is string => !!x), owed = ratiosOf(last(c.history)).netDebt;
  const place = Math.abs(multiple / mid - 1) < 0.06 ? 'close to the middle of its peers' : `${above ? 'above' : 'below'} the middle of its peers, at ${times(mid)}${reasons.length ? `, because ${list(reasons)}` : ', and its growth and margins do not explain why. Ask about it'}`;
  return { ebitda, ev, multiple, ways, say: `As it is, the business is worth about ${millions(tidy(ev))}, or ${times(multiple)} EBITDA${once ? `, once its one-time costs are added back to make ${millions(ebitda)}` : ''}. That is ${place}.${owed > ev ? ` It owes ${millions(owed)}, more than that, so its lenders would have to agree to any sale.` : ''}` };
}

// ------------------------------------------------------------------------------------------------ who would buy it

export interface Buyer {
  kind: 'strategic' | 'financial';
  name: string;
  /** A listed buyer is a whole company, so its own statements and share price can be used for a merger model. */
  company: Company | null;
  /** For a fund that already owns something in the industry. */
  owns: Company | null;
  what: Rich;
  /** Why it would want this company, and what could stop it. */
  why: Rich;
  worry: Rich;
  /** What it would likely open with, and the most it could pay. */
  opens: Offer;
  most: Offer;
  /** EBITDA it could add every year by putting the two together, in $m. */
  synergies: number;
  /** How it would pay, and what sets its limit. */
  how: Rich;
}

/** The most debt that lenders let a healthy listed buyer carry after a deal, in years of EBITDA. */
const BUYER_DEBT = 3.75;
/** The most new shares a buyer hands over, against the ones it has. Beyond this it would be giving up control itself. */
const SHARES = 0.75;
/** Under the rules of the New York Stock Exchange and Nasdaq, a company that issues this much needs a vote of its own shareholders. */
const VOTE = 0.2;

/** What two companies in the same work can do together besides sharing a head office. Where people are the cost, there is nothing to buy in bulk. */
const PEOPLE = /nurse|staff|doctor|surgeon|dentist|therapist|counselor|labor|driver|technician|engineer|people|crew|guard|cook|worker|wages|pay\b|teacher|developer|journalist|consultant/i;
const jointly = (p: Plan): string => (p.trade.id === 'upstream' || /\brent\b/.test(p.business.input) ? '' : p.trade.id === 'restaurants' ? ' and buy food and packaging together' : PEOPLE.test(p.business.input) ? ' and hire and send bills together' : ` and ${p.trade.id === 'software' ? 'pay for' : 'buy'} ${p.business.input} together`);

/** Whether two companies have a state in common. One that works in "17 states" or across a whole region meets everybody. */
function meet(a: string, b: string): boolean {
  const states = (x: string): string[] => x.split(/, and |, | and /);
  return /\bstates\b/.test(a + b) || states(a).some((x) => states(b).includes(x));
}

/** Savings from one head office, from one team of developers where there are two, and from buying together: large next to a rival, small next to a neighbour. Producers of oil and gas save in the field instead, with fewer crews and longer wells. */
function savings(c: Company, same: boolean, rng: Rng): number {
  const { is } = last(c.history);
  if (c.industry === 'upstream') return roundTo(Math.max(0.1, is.ebitda * (same ? rng.float(0.06, 0.1) : rng.float(0.035, 0.06))), 1);
  return roundTo((is.sga + is.rd) * (same ? rng.float(0.12, 0.2) : rng.float(0.06, 0.11)) + (same ? is.cogs * rng.float(0.004, 0.01) : 0), 1);
}

function strategic(c: Company, p: Plan, rng: Rng, taken: Set<string>, sizes: readonly Size[], health: Health, businesses: readonly Business[]): Buyer | null {
  const b = sizes.reduce<Company | null>((found, size) => found ?? listedLike(p, rng, taken, { size, health, businesses }), null), t = b && tradingOf(b);
  if (!b || !t) return null;
  const q = workingsOf(b.id), { ebitda } = usualEbitda(c), value = standalone(c), same = q.plan.business.id === p.business.id, synergies = savings(c, same, rng), worth = synergies * Math.min(value / ebitda, 12) - synergies;
  // Paying for every saving would leave nothing for its own shareholders. So that is the ceiling, if it can find the money.
  const ceiling = value + worth, together = t.ebitda + ebitda + synergies, owes = t.debtToEbitda * t.ebitda, room = Math.max(0, BUYER_DEBT * together - owes), money = room + SHARES * t.equity, slice = tradingOf(c)?.equity, most = tidy(Math.min(ceiling, money), slice), inShares = Math.max(0, most - room);
  const listed = c.capital.sharePrice != null, opens = tidy(Math.min(most, value * (listed ? 1 : 0.95) + (listed ? clamp(worth * 0.3, 0.17 * slice!, 0.4 * slice!) : worth * 0.25)), slice);
  // Oil and gas companies often merge for shares at a small premium. Elsewhere shareholders expect more before they listen.
  if (most < value * (!listed ? 0.85 : p.trade.id === 'upstream' || p.trade.id === 'midstream' ? 1.02 : 1.07)) return null;
  const { buyers, counts } = p.business, counted = counts?.[0], mine = last(c.history).is.revenue, away = same && !!p.business.through && !meet(p.area, q.plan.area), big = mine > 250 && same && !away;
  return {
    kind: 'strategic', name: b.name, company: b, owns: null, synergies, opens: offerAt(c, opens), most: offerAt(c, most),
    what: `${b.name} ${doesOf(q)}. It has ${millions(t.revenue)} of revenue, and its shares trade at ${times(t.evEbitda)} EBITDA.`,
    why: same ? `It does the same work${away ? ' in other states, so it would gain ground it does not have, and it' : ', so it'} could run both from one head office${jointly(p)}. That should save about ${millions(synergies)} a year.`
      : `${p.trade.id === 'upstream' ? 'Its own land is elsewhere, and it would like more places to drill.' : p.trade.id === 'midstream' ? 'Its own system is elsewhere, and this one would take it to customers it does not reach.' : `${sharedBy(p.trade.id, p.business, q.plan.business) ? `It is in a similar line of work and has ${counted && counted[1][0] >= PLACE ? `no ${midway(counted[0])} like these` : 'nothing quite like this company'}.` : 'It is in the same industry and a different line of work, and it would like a second one.'} The ${bestPart(p)} business is the part it would like most.`} It could save about ${millions(synergies)} a year, mostly ${p.trade.id === 'upstream' ? 'in the field' : 'in the head office'}.`,
    worry: big ? `The two compete${p.business.through ? ' in some of the same places' : ` for customers such as ${rng.pick(buyers)}`}, so an [[antitrust review]] could take months and might force it to sell something.` : same ? (p.business.through ? 'Good people may leave when two teams become one.' : 'Customers who like to have two suppliers may move some of their orders to a third.') : 'It has never run a business quite like this one, so it would need the managers to stay.',
    how: `${inShares > 0.02 * most ? `It would have to pay about ${pct(inShares / most)} in its own shares, because its lenders would stop at ${times(BUYER_DEBT)} EBITDA.${inShares > VOTE * t.equity ? ' That is so many new shares that its own shareholders have to vote on it.' : ''}` : `It could pay in cash and owe ${times((owes + most) / together)} EBITDA afterwards.`} ${most < tidy(ceiling) ? 'What it can raise sets its limit, and the savings would justify more.' : 'Its limit is the value of the business plus everything it would save. At that price its own shareholders gain nothing.'}`,
  };
}

function financial(c: Company, p: Plan, rng: Rng, taken: Set<string>, type: 'platform' | 'addOn' | 'patient'): Buyer | null {
  let name = fundFor(rng, p.trade.id);
  for (let i = 0; i < 20 && (taken.has(name) || name === p.owner.name); i++) name = fundFor(rng, p.trade.id);
  if (taken.has(name) || name === p.owner.name) return null;
  if (type === 'platform') {
    // It is said to be new to the industry, so it cannot be a buyer on the page of past deals. Its other name is drawn apart, and the buyers after it stay as they are.
    const met = new Set(pastDealsOf(c).map((d) => d.buyer)), other = rng.fork('new to the industry');
    for (let i = 0; i < 40 && (met.has(name) || taken.has(name) || name === p.owner.name); i++) name = fundFor(other, p.trade.id);
  }
  const { ebitda } = usualEbitda(c), kin = p.trade.businesses.filter((b) => b.kind === p.business.kind && band(b, p.trade, 'mid')), listed = c.capital.sharePrice != null, value = standalone(c);
  const owned = type === 'addOn' && kin.length ? makeCompany(rng.int(1, 2 ** 31), { industry: p.trade.id, size: 'mid', health: 'steady', listed: false, business: rng.pick(kin).id, lastYear: p.lastYear }) : null;
  if ((type === 'addOn' && !owned) || (owned && taken.has(owned.name.split(' ')[0]))) return null;
  // The two are run apart for longer than two companies in the trade, so less is saved, and half of that when they do different work.
  const synergies = owned ? roundTo(savings(c, true, rng) * (workingsOf(owned.id).plan.business.id === p.business.id ? 0.8 : 0.4), 1) : 0, goal = type === 'patient' ? 0.15 : 0.2, usual = sum((buyoutOf(c).debt ?? []).map((d) => d.turns ?? 0)), input = type === 'patient' ? buyoutOf(c, { debt: clamp(usual * 0.55, 1, 2.5) }) : buyoutOf(c), sales = forecastOf(c, 5).years.map((y) => y.is.revenue);
  // Savings come in over two years, and the next owner pays for them too.
  const margin = input.plan!.margin as number[], plan = { ...input, plan: { ...input.plan, margin: margin.map((m, i) => m + (synergies * Math.min(1, (i + 1) / 2)) / sales[i]) } }, top = canPay(plan, goal), start = canPay(plan, goal + 0.05);
  if (top == null || start == null) return null;
  // It opens below what the arithmetic allows. Shareholders of a listed company would not look at less than a tenth above the price.
  const floor = listed ? tradingOf(c, c.capital.sharePrice! * 1.1)!.ev : 0, slice = tradingOf(c)?.equity, most = tidy(top, slice), opens = tidy(Math.min(most, Math.max(floor, Math.min(start, value * 0.97))), slice), turns = sum((input.debt ?? []).map((d) => d.turns ?? 0));
  if (listed && most < floor) return null;
  taken.add(name);
  if (owned) taken.add(owned.name.split(' ')[0]);
  const { adds } = p.business, limit = `At ${millions(most)} it makes ${pct(goal)} a year by selling in year five at ${times(input.exit!.multiple!)} EBITDA.`;
  return {
    kind: 'financial', name, company: null, owns: owned, synergies, opens: offerAt(c, opens), most: offerAt(c, most),
    what: owned ? `${name} is a private equity fund. It already owns ${owned.name}, which ${doesOf(workingsOf(owned.id))}.` : type === 'patient' ? `${name} invests the money of a few families. It borrows less than other funds and has no date by which it must sell.` : `${name} is a private equity fund that has not owned a company in this industry yet.`,
    why: owned ? `It would join the two and save about ${millions(synergies)} a year, which lets it pay more than it could for this company alone.` : type === 'patient' ? 'It likes companies that will still be needed in twenty years, and it would keep the managers and the name.' : `It would build on this company by buying smaller ones, starting with ${adds[0]}.`,
    worry: owned ? 'It has to run two companies through one change at the same time, and its lenders will want to see that they fit.' : type === 'patient' ? 'It moves slowly, and it will not be hurried by an auction.' : p.health === 'troubled' || p.health === 'stretched' ? 'Lenders will be careful after the last two years, so it may find less debt than it wants.' : 'It has no savings to pay with, so a competitor who wants the company can outbid it.',
    how: `It would borrow ${times(turns)} EBITDA and put in the rest itself. ${limit}`,
  };
}

/**
 * Who would buy it: companies in the trade and funds, the one that could pay the most first. Up to six; fewer when some could not pay a price worth talking about.
 * For a very few listed companies that already trade at a high multiple the list is empty, because nobody could pay a premium and come out ahead.
 */
export function buyersOf(c: Company): Buyer[] {
  const { plan: p } = workingsOf(c.id), rng = new Rng(p.seed).fork('buyers'), taken = new Set([c.name.split(' ')[0], c.ticker ?? '', p.owner.name]), { businesses } = p.trade, above: Size = p.size === 'small' ? 'mid' : 'large';
  const same = businesses.filter((b) => b.id === p.business.id), kin = businesses.filter((b) => b.kind === p.business.kind && b.id !== p.business.id), more: readonly Size[] = above === 'mid' ? ['mid', 'large'] : ['large', 'mid'];
  const found = [
    strategic(c, p, rng, taken, more, 'strong', same) ?? strategic(c, p, rng, taken, more, 'strong', kin), strategic(c, p, rng, taken, ['large', 'mid'], 'steady', kin), strategic(c, p, rng, taken, more, 'strong', kin),
    financial(c, p, rng, taken, 'platform'), financial(c, p, rng, taken, 'addOn'), financial(c, p, rng, taken, 'patient'),
  ].filter((x) => x != null);
  return found.sort((a, b) => b.most.ev - a.most.ev);
}
