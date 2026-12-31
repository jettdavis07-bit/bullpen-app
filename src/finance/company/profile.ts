/** Who a company is, the way a profile page or an offering document tells it: a paragraph, its segments, its customers, and the people who run it. */
import type { Rich } from '~/core/exercise';
import { millions, plain, say } from '~/core/fmt';
import { clamp, last, roundTo, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import type { Company } from '../types';
import { doesOf, workingsOf } from './make';
import { personFor } from './names';
import { ratiosOf } from './reading';
import type { Plan, Span } from './shape';
import { spreadOf } from './turns';
import { inWords, midway } from './words';

const pct = (x: number, decimals = 0): string => say(x, 'pct', decimals);
/** Divides a total by weights and rounds, with what the rounding leaves over put on the largest part, so that the parts add up exactly. */
export function split(total: number, weights: readonly number[], decimals = 1): number[] {
  const all = sum(weights), out = weights.map((w) => roundTo((total * w) / all, decimals)), big = out.indexOf(Math.max(...out));
  out[big] = roundTo(total - sum(out.filter((_, i) => i !== big)), 10);
  return out;
}

// ------------------------------------------------------------------------------------------------ segments

export interface Segment {
  name: string;
  /** For each year of the history, oldest first. All segments together make the company's revenue and EBITDA, with the cost of the head office shared out. */
  revenue: number[];
  ebitda: number[];
  /** Of the last year's revenue, and its own EBITDA margin that year. */
  share: number;
  margin: number;
  /** The year it was sold, if it was. */
  sold: string | null;
}

export function segmentsOf(c: Company): Segment[] {
  const { plan: p, past: { history } } = workingsOf(c.id), rng = new Rng(p.seed).fork('segments'), parts = p.business.parts, all = sum(parts.map((x) => x[1])), end = history.length - 1;
  // A segment that was sold keeps the size that the story gives it.
  const left = p.turns.find((t) => t.does.sells)?.at ?? Infinity, shed = left < Infinity ? p.business.sheds! : -1, near = (size: number, most: number): number => clamp(rng.normal(0, size), -most, most);
  const own = parts.map(([, weight, margin = 1], i) => ({ weight: i === shed ? 0 : weight * Math.exp(near(0.15, 0.28)), drift: near(0.03, 0.06), margin: margin * Math.exp(near(0.05, 0.1)) }));
  const years = history.map((y, t) => {
    const raw = own.map((o) => o.weight * Math.exp(o.drift * (t - end))), rest = sum(raw), sold = shed < 0 || t >= left ? 0 : parts[shed][1] / all;
    const revenue = split(y.is.revenue, raw.map((x, i) => (i === shed ? sold : (x / rest) * (1 - sold))));
    return { revenue, ebitda: split(y.is.ebitda, revenue.map((x, i) => x * own[i].margin)) };
  });
  return parts.map(([name], i) => {
    const revenue = years.map((y) => y.revenue[i]), ebitda = years.map((y) => y.ebitda[i]);
    return { name, revenue, ebitda, share: revenue[end] / history[end].is.revenue, margin: revenue[end] ? ebitda[end] / revenue[end] : 0, sold: i === shed ? history[left].label : null };
  });
}

// ------------------------------------------------------------------------------------------------ customers

export interface Customer {
  /** What it is, since documents for a sale never give the names: "a dairy cooperative". */
  what: string;
  share: number;
  revenue: number;
  /** The first year it bought anything. Null for payers. */
  since: number | null;
}
export interface Customers {
  /** Accounts sign for themselves. Payers are where the money comes from when the customers are thousands of people: insurers, or orders by phone and at the counter. */
  kind: 'accounts' | 'payers';
  /** Largest first. */
  top: Customer[];
  /** Everybody else. */
  rest: { share: number; revenue: number };
  largest: number;
  /** What the ones in `top` make up together. */
  together: number;
  say: Rich;
}

/** What the largest customer brings in at a company with $100m of sales. A larger company has more customers, not only larger ones, so the share comes down. */
const LARGEST: Record<'few' | 'some' | 'many', { share: Span; falls: number }> = { few: { share: [0.18, 0.32], falls: 0.12 }, some: { share: [0.08, 0.17], falls: 0.32 }, many: { share: [0.006, 0.024], falls: 0.4 } };

export function customersOf(c: Company): Customers {
  const { plan: p, past } = workingsOf(c.id), rng = new Rng(p.seed).fork('customers'), sales = last(past.history).is.revenue, b = p.business;
  const row = (what: string, share: number, since: number | null): Customer => ({ what, share, revenue: roundTo(sales * share, 1), since });
  if (b.through) {
    // Royalties, tickets or catering can be a segment and a way of paying at once, and then both pages have to show the same share.
    const parts = segmentsOf(c), whole = split(100, parts.map((s) => s.share), 0), weights = b.through.map(([, w]) => w * Math.exp(clamp(rng.normal(0, 0.1), -0.2, 0.2)));
    const set = b.through.map(([name]) => { const i = parts.findIndex((s) => s.name.toLowerCase() === name.toLowerCase()); return i < 0 ? null : whole[i]; }), others = weights.filter((_, i) => set[i] == null), left = others.length ? split(100 - sum(set.map((x) => x ?? 0)), others, 0) : [];
    const shares = set.map((x) => x ?? left.shift()!), top = b.through.map(([name], i) => row(name, shares[i] / 100, null)).sort((x, y) => y.share - x.share), [first, second] = top;
    const more = p.trade.id === 'healthcare' ? (/^Medicare|^Medicaid/.test(first.what) ? ` The government sets what ${first.what} pays, so the company cannot raise it.` : first.what === 'Patients' ? ' They feel every price rise themselves.' : /^Medicare|^Medicaid/.test(second?.what ?? '') ? ` Rates with insurers are negotiated every few years, and the government sets what ${second.what} pays.` : ' Those rates are negotiated every few years.') : '';
    return { kind: 'payers', top, rest: { share: 0, revenue: 0 }, largest: first.share, together: 1, say: (p.trade.id === 'healthcare' || p.trade.id === 'upstream' ? `${first.what} ${/s$/.test(first.what) && !/gas$/.test(first.what) ? 'bring' : 'brings'} in ${pct(first.share)} of revenue${second ? `, and ${midway(second.what)} ${pct(second.share)}` : ''}.`
      : `The largest part of its revenue, ${pct(first.share)}, comes under “${midway(first.what)}”${second ? `, and the next, ${pct(second.share)}, under “${midway(second.what)}”` : ''}.`) + more };
  }
  const turn = (id: string) => p.turns.find((t) => t.kind.id === id), lost = turn('lost-customer')?.words.buyer, won = turn('big-win');
  const names = rng.shuffle(b.buyers.filter((x) => x !== lost)).slice(0, 5), how = spreadOf(p), { share, falls } = LARGEST[how], shares = [Math.min(0.36, rng.float(...share) * (100 / sales) ** falls)];
  while (shares.length < names.length) shares.push(last(shares) * rng.float(0.55, 0.9));
  // Even a company with few customers has some small ones.
  const most = Math.min(1, 0.82 / sum(shares)), fine = how === 'many' ? 3 : 2, whole = shares.map((x) => Math.max(10 ** -fine, roundTo(x * most, fine))), earliest = Math.max(p.founded, p.lastYear - 24);
  const top = names.map((what, i) => row(what, whole[i], won && what === won.words.buyer ? p.lastYear - p.years + 1 + won.at : rng.int(earliest, Math.max(earliest, p.lastYear - p.years - 1))));
  const together = roundTo(sum(whole), fine), [first] = top, rest = { share: roundTo(1 - together, fine), revenue: roundTo(sales - sum(top.map((x) => x.revenue)), 1) };
  const weigh = p.trade.id === 'upstream' ? 'Oil and gas sell at market prices, so another buyer could be found in weeks.' : first.share >= 0.2 ? 'A buyer will want to read that contract, and talk to that customer, before it signs.' : first.share >= 0.1 ? 'Losing the largest would hurt, and the company would survive it.' : 'No single customer could do much damage by leaving.';
  return { kind: 'accounts', top, rest, largest: first.share, together, say: `Its largest customer, ${first.what}, brings in ${pct(first.share, fine - 2)} of revenue, and the ${inWords(top.length)} largest together ${pct(together, fine - 2)}. ${weigh}` };
}

// ------------------------------------------------------------------------------------------------ people

export interface Manager {
  name: string;
  role: string;
  /** The year they came to the company. */
  joined: number;
  /** One sentence, starting with their name. */
  about: Rich;
  /** The part of the company they own. Zero when it is little or nothing. */
  owns: number;
}

const FINANCE = ['was an auditor before moving to a company', 'ran the books at a larger company in the same business', 'joined as controller and was promoted two years later', 'used to be a banker who lent to companies like this one'];
/** How old a founder is by the end of the history. Whoever starts a company like these is about thirty. */
export const founderAge = (p: Plan): number => Math.min(78, p.lastYear - p.founded + new Rng(p.seed).fork('founder age').int(27, 36));

/** Careers that only somebody from the early days can have. */
const PIONEER = /\bfirst (person|location|employee|store|restaurant|clinic|truck|boat|rig|well|version|customer)\b/;
/** Twenty years with the company need twenty years to have passed. */
const VETERAN = /for the company for twenty years/;
/** "kept the company alive through 2016" and "sold it in 2014" name a year that the person has to have been there for, or to have come after. Zero for the rest. */
const stayed = (did: string): number => +(/^kept .*?(20\d\d)/.exec(did)?.[1] ?? 0), left = (did: string): number => +(/\bsold (?:it|both) in (20\d\d)/.exec(did)?.[1] ?? 0);

/** The people a buyer would meet, with the chief executive first. Small companies have fewer of them. */
export function managementOf(c: Company): Manager[] {
  const { plan: p } = workingsOf(c.id), rng = new Rng(p.seed).fork('people'), used = new Set<string>(), { careers } = p.trade, { owner } = p, small = p.size === 'small', from = Math.max(p.founded + 1, p.lastYear - 21);
  const hired = p.turns.find((t) => t.kind.id === 'cost-cuts'), arrived = hired ? p.lastYear - p.years + 1 + hired.at : 0, long = Math.max(from, p.lastYear - 10);
  const person = (role: string, did: string, joined: number, owns = 0, family: string | null = null): Manager => { const name = personFor(rng, used, family); return { name, role, joined, about: `${name} ${did}.`, owns }; };
  // Whoever started at the bottom has been there a while, the first of anything was there near the start, and a career with a year in it has to fit that year.
  const been = (did: string): number => (PIONEER.test(did) ? rng.int(from, from + 2) : VETERAN.test(did) ? p.lastYear - 20 : stayed(did) ? rng.int(from, Math.max(from, stayed(did) - 1)) : left(did) ? rng.int(Math.max(from, left(did) + 1), p.lastYear - 1) : /^(started|came up|built|opened|launched|holds|put together|brought in most|was the chief financial)/.test(did) ? rng.int(from, long) : rng.int(from, Math.max(from, p.lastYear - 2)));
  const pick = (all: readonly string[]): string => rng.pick(all.filter((x) => (p.founded > p.lastYear - 30 || !PIONEER.test(x)) && (p.founded < p.lastYear - 20 || !VETERAN.test(x)) && (!stayed(x) || from < stayed(x))));
  const hire = (role: string, all: readonly string[], owns = 0): Manager => { const did = pick(all); return person(role, did, been(did), owns); };

  const generation = clamp(Math.floor((p.lastYear - p.founded) / 27) + 1, 2, 5), title = small ? 'President' : 'Chief executive', stake = owner.kind === 'sponsor' ? rng.float(0.02, 0.05, 3) : owner.kind === 'public' ? rng.float(0.003, 0.02, 3) : 0;
  const chief = arrived ? person(title, `came from a larger company in the industry in ${arrived} and has cut overhead since`, arrived, stake)
    : owner.kind === 'founder' ? person(`Founder and ${title.toLowerCase()}`, `started the company in ${p.founded} and still decides everything that matters`, p.founded, holds(p))
    : owner.kind === 'family' && rng.chance(0.7) ? person(title, `belongs to the ${['second', 'third', 'fourth', 'fifth'][generation - 2]} generation of the family to run the company`, rng.int(from, long), 0, owner.name)
    : owner.kind === 'family' ? person(title, 'is the first chief executive from outside the family', rng.int(from, long))
    : owner.kind === 'sponsor' && rng.chance(0.5) ? person(title, `was hired by ${owner.name} soon after it bought the company`, Math.min(p.lastYear, owner.since + 1), stake)
    : hire(title, careers.chief, stake);
  const share = (): number => (owner.kind === 'sponsor' ? rng.float(0.005, 0.015, 3) : 0), money = small ? 'Head of finance' : 'Chief financial officer';
  return [
    chief,
    owner.kind === 'sponsor' && rng.chance(0.5) ? person(money, `was hired to get the monthly numbers to ${owner.name} on time`, rng.int(owner.since, p.lastYear - 1), share()) : hire(money, FINANCE, share()),
    hire(small ? 'Head of operations' : 'Chief operating officer', careers.operations, share()),
    ...(small ? [] : [hire('Head of sales', careers.sales, share())]),
    hire(careers.own[0], careers.own[1], share()),
  ];
}
/** The founder's part of a founder's company. */
export const holds = (p: Plan): number => new Rng(p.seed).fork('founder holds').step(0.55, 0.9, 0.05);

// ------------------------------------------------------------------------------------------------ in a paragraph

/** How the business works, for somebody who has never looked at one: the industry, and when in the year the money comes in. */
export function industryOf(c: Company): { name: string; about: Rich; season: Rich } {
  const { plan: { trade, business } } = workingsOf(c.id);
  return { name: trade.name, about: trade.about, season: business.season ?? trade.season };
}

/** What it counts besides money, for each year of the history: "Clinics", 31, 33, 38. */
export function countsOf(c: Company): { label: string; counts: number[] }[] {
  const { plan, past } = workingsOf(c.id);
  return (plan.business.counts ?? []).map(([label], i) => ({ label, counts: past.counts[i].slice(1) }));
}

const words = (s: string): number => s.split(/\s+/).filter(Boolean).length;

/** The paragraph at the top of a profile: what it does, how large it is, why customers stay, who owns it, and what to worry about. 60 to 120 words. */
export function aboutOf(c: Company): Rich {
  const w = workingsOf(c.id), { plan: p, past: { history } } = w, y = last(history), r = ratiosOf(y), first = history[0], { owner } = p;
  const yearly = (y.is.revenue / first.is.revenue) ** (1 / (history.length - 1)) - 1, moved = Math.abs(yearly) < 0.0095 ? `has been about flat since ${first.label}` : `has ${yearly > 0 ? 'grown' : 'fallen'} ${pct(Math.abs(yearly), 1)} a year since ${first.label}`;
  const segments = segmentsOf(c).filter((s) => !s.sold).sort((a, b) => b.share - a.share), big = segments[0], owed = r.debtToEbitda ?? 0;
  const owns = { public: `Its shares are listed under the ticker ${p.ticker}.`, sponsor: `${owner.name}, a private equity fund, has owned it since ${owner.since}.`, family: `The ${owner.name} family has owned it from the start.`, founder: 'Its founder still owns most of it.', employees: 'Its employees own it through a stock ownership plan.' }[owner.kind];
  const must = [
    `**${p.name}** ${doesOf(w)}. It was founded in ${p.founded}, is based in ${p.place.city}, and employs about ${plain(c.employees, 0)} people.`,
    `Revenue was ${millions(y.is.revenue)} in ${y.label} and ${moved}, with an EBITDA margin of ${pct(r.ebitdaMargin, 1)}.`,
    p.business.edge, owns,
  ];
  const may = [`Its largest segment, ${midway(big.name)}, brings in ${pct(big.share)} of revenue.`, p.business.watch, owed < 0.05 ? 'It has no debt.' : `Debt is ${say(owed, 'x')} EBITDA.`];
  // Told in this order whichever sentences there is room for.
  const order = (extra: readonly string[]): string => [must[0], must[1], ...extra.filter((x) => x === may[0]), must[2], must[3], ...extra.filter((x) => x === may[2]), ...extra.filter((x) => x === may[1])].join(' ');
  return order(may.reduce<string[]>((have, x) => (words(order([...have, x])) <= 118 ? [...have, x] : have), []));
}
