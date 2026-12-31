/** The EBITDA a seller shows and the EBITDA a careful buyer accepts. Every add-back is money the company really spent, so each one needs a reason why the next owner will not. */
import type { Rich } from '~/core/exercise';
import { cap, list, millions, say } from '~/core/fmt';
import { clamp, last, roundTo, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import type { Company } from '../types';
import { standalone } from './buyers';
import { workingsOf } from './make';
import { usualEbitda } from './peers';

export interface AddBack {
  what: string;
  amount: number;
  /** How much of it a careful buyer accepts. */
  accepted: number;
  why: Rich;
  /** Earlier years that had a one-time cost too, when this is one. */
  before?: string[];
}
export interface Earnings {
  /** EBITDA as the last year's statements have it. */
  reported: number;
  addBacks: AddBack[];
  /** With everything the seller adds back, and with only what holds up. */
  sellers: number;
  buyers: number;
  say: Rich;
}

/** Trades with a plant or a yard, where people work in shifts. */
const SHIFTS: ReadonlySet<string> = new Set(['industrial', 'consumer', 'oilfield']);

/** From the EBITDA in the books to the one the seller puts on the first page, and back down to what a buyer would believe. */
export function earningsOf(c: Company): Earnings {
  const { plan: p, past } = workingsOf(c.id), rng = new Rng(p.seed).fork('earnings'), { is } = last(c.history), reported = is.ebitda, happened = last(past.happened), turn = p.turns.find((t) => t.at === p.years - 1), kind = p.owner.kind, tenth = (x: number): number => Math.max(0.1, roundTo(x, 1));
  const items: AddBack[] = [], add = (what: string, amount: number, accepted: number, why: Rich): void => { items.push({ what, amount, accepted, why }); };

  if (happened.oneOff > 0) {
    const before = c.history.slice(0, -1).filter((_, i) => past.happened[i].oneOff > 0).map((y) => y.label);
    items.push({ what: turn?.kind.id === 'one-time-bill' ? cap(p.business.fault) : `One-time costs in ${last(c.history).label}`, amount: happened.oneOff, accepted: happened.oneOff, ...(before.length ? { before } : {}),
      why: before.length ? `It is over, and there are bills for it. ${list(before)} had a one-time cost of ${before.length === 1 ? 'its' : 'their'} own, so a careful buyer asks whether something like this comes up every few years.` : 'It happened once, there are bills for it, and the years before had nothing like it.' });
  }
  if (kind === 'family' || kind === 'founder') { const pay = tenth(Math.min(reported * 0.3, { small: rng.float(0.3, 0.8), mid: rng.float(0.7, 1.8), large: rng.float(1.5, 4) }[p.size])); add('Pay of the owners above the going rate', pay, pay, 'The owners pay themselves more than a hired manager would get. The next owner will not.'); }
  if (kind === 'sponsor') { const fee = tenth(clamp(reported * rng.float(0.015, 0.03), 0.2, 5)); add('Yearly fee to the fund', fee, fee, `${p.owner.name} charges the company for advice every year. That ends on the day it sells.`); }
  if (kind === 'public') { const cost = tenth(Math.min(reported * 0.4, { small: rng.float(1, 1.8), mid: rng.float(1.5, 3), large: rng.float(3, 6) }[p.size])); add('Costs of being listed', cost, cost, 'Reports, filings and a stock exchange cost money. A buyer who takes all of the shares stops paying for them.'); }
  if (is.stockComp >= 0.02 * reported) add('Stock-based compensation', is.stockComp, 0, 'It takes no cash, and many companies add it back. It is still pay: without it, people would ask for more salary.');
  const doubtful = rng.shuffle([
    () => add('Savings that are planned', tenth(reported * rng.float(0.03, 0.08)), 0, `The plan is to ${rng.pick([SHIFTS.has(p.trade.id) ? 'run two shifts with fewer people' : 'do the same work with fewer people', 'move the back office into one place', 'switch to one computer system'])} next year. Nothing has been saved yet, so a buyer should not pay for it as if it had.`),
    () => add('Recruiting and severance', tenth(reported * rng.float(0.01, 0.03)), 0, `The seller calls it one-time. There were costs like these in each of the last ${p.years} years, so they are part of running the business.`),
    () => { const cost = tenth(reported * rng.float(0.01, 0.025)), once = Math.floor(cost * 5) / 10; add('Lawyers and advisers', cost, once, once > 0 ? 'Part of it was for this sale and will not come back. The rest looks like the usual yearly bill.' : 'Every company pays lawyers and accountants something each year, and a bill this small looks like that.'); },
  ]);
  for (const f of doubtful.slice(0, p.health === 'strong' ? 1 : 2)) f();

  const sellers = roundTo(reported + sum(items.map((x) => x.amount)), 10), buyers = roundTo(reported + sum(items.map((x) => x.accepted)), 10), multiple = standalone(c) / usualEbitda(c).ebitda;
  return { reported, addBacks: items, sellers, buyers, say: `The books say EBITDA was ${millions(reported)}. The seller says ${millions(sellers)}, and ${millions(buyers)} of that holds up. At ${say(multiple, 'x')} EBITDA the ${millions(sellers - buyers)} in between would cost a buyer ${millions(roundTo((sellers - buyers) * multiple, 1))}.` };
}
