/** Who owns a company, why they might sell it, and what they care about besides the price. A buyer who knows this writes a better offer. */
import type { Rich } from '~/core/exercise';
import { list, say } from '~/core/fmt';
import { last, roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import type { Company } from '../types';
import { workingsOf } from './make';
import { peerMultiple, peersOf, tradingOf } from './peers';
import { founderAge, holds, split } from './profile';
import { ratiosOf } from './reading';
import type { OwnerKind } from './shape';
import { inWords } from './words';

/** `selling` has decided to, `listening` would at the right price, and `not looking` would have to be talked into it. */
export type Mood = 'selling' | 'listening' | 'not looking';
export interface Ownership {
  kind: OwnerKind;
  /** "The Halvorsen family", "Larch Street Capital", "Public shareholders". */
  who: string;
  since: number;
  /** Largest first. The shares add up to 1. */
  holders: { name: string; share: number }[];
  mood: Mood;
  say: Rich;
  /** Why they might sell now, or what would have to change before they do. */
  why: Rich;
  /** What matters to them besides the price. */
  wants: Rich;
}

const times = (x: number): string => say(x, 'x');
interface Reason { mood: Mood; why: Rich; weight: number }

export function ownerOf(c: Company): Ownership {
  const { plan: p } = workingsOf(c.id), rng = new Rng(p.seed).fork('owner'), { owner, health } = p, end = last(c.history), debt = ratiosOf(end).debtToEbitda ?? 0, years = p.lastYear - owner.since, weak = health === 'troubled' || health === 'stretched', heavy = debt >= 2.5;
  const whole = (names: readonly string[], weights: readonly number[]): Ownership['holders'] => { const shares = split(100, weights, 0); return names.map((name, i) => ({ name, share: roundTo(shares[i] / 100, 2) })).filter((x) => x.share > 0).sort((a, b) => b.share - a.share); };
  const pick = (all: readonly Reason[]): Reason => rng.weighted(all, (x) => x.weight), when = (test: boolean, weight = 1): number => (test ? weight : 0), base = { kind: owner.kind, since: owner.since };
  // Whoever owns it, lenders have a say when debt is this high. A few weak companies owe little, and their owners have other reasons.
  const pressed: Reason = { mood: 'selling', weight: when(health === 'troubled' && heavy, 4), why: `Debt is ${times(debt)} EBITDA, and the lenders have asked for a plan. Selling is the one that pays them back soonest.` };

  if (owner.kind === 'public') {
    const active = weak || (health === 'steady' && rng.chance(0.4)), own = tradingOf(c)!, peers = peerMultiple(peersOf(c)), behind = own.evEbitda < peers * 0.96, gap = `Its shares trade at ${times(own.evEbitda)} EBITDA, and the middle of its peers is ${times(peers)}.`;
    const names = ['Index funds', 'Mutual funds and pension funds', 'Individuals', 'Hedge funds', 'Directors and managers', ...(active ? ['An activist fund'] : [])], holders = whole(names, [rng.float(17, 25), rng.float(36, 48), rng.float(10, 20), rng.float(4, 10), rng.float(1, 5), ...(active ? [rng.float(5, 9)] : [])]);
    const r = pick([
      pressed,
      { mood: 'listening', weight: when(active && behind, 3), why: `${gap} An activist fund has bought ${say(holders.find((h) => h.name === 'An activist fund')?.share ?? 0, 'pct', 0)} of the company and wants the board to look for a buyer.` },
      { mood: 'listening', weight: when(behind && !active, 2), why: `${gap} The directors know that a buyer could pay a good premium and still not pay more than others are worth.` },
      { mood: 'listening', weight: when(p.size === 'small' && !weak, 2), why: 'It is small for a listed company. Few analysts write about it, the shares hardly trade, and being public costs it a few million dollars a year.' },
      { mood: 'not looking', weight: when(health === 'strong' || (health === 'steady' && !behind), 2), why: `The business is doing well, and the board has said it is worth more on its own. It would still have to look hard at an offer far above the share price.` },
      // A chief executive who has just arrived is not about to retire.
      { mood: 'listening', weight: when(!p.turns.some((t) => t.kind.id === 'cost-cuts'), 0.2), why: 'The chief executive plans to retire within two years, and the board has no obvious successor.' },
      { mood: 'not looking', weight: 0.02, why: 'Nobody on the board has asked for a sale. The directors would still have to read a serious offer and answer it.' },
    ]);
    return { ...base, who: 'Public shareholders', holders, mood: r.mood, say: `Its shares are listed under the ticker ${p.ticker}. The largest holders are ${list(holders.slice(0, 2).map((h) => `${h.name.toLowerCase()} (${say(h.share, 'pct', 0)})`))}.`, why: r.why, wants: 'The directors have to be able to show that the price is fair. They will want a [[fairness opinion]], a [[go-shop]] or a small [[break-up fee]], and most of the shares have to be voted or handed over in favor.' };
  }
  if (owner.kind === 'sponsor') {
    const managers = rng.float(7, 16), r = pick([
      pressed,
      { mood: 'selling', weight: when(years >= 4, 3), why: `It bought the company in ${owner.since}. Funds like this one usually sell after five to seven years, because their own investors want their money back, and it has started to ask around.` },
      { mood: 'selling', weight: when(years >= 4 && !weak, 1.5), why: 'It is raising its next fund, and a good sale now would help it show results to investors.' },
      { mood: 'listening', weight: when(years < 4 && !weak, 3), why: `It has owned the company for only ${inWords(years)} years and has a longer plan for it. A price that gives it the full return early would change its mind.` },
      { mood: 'listening', weight: when(health === 'stretched' || (weak && !heavy), 3), why: heavy ? `Debt is ${times(debt)} EBITDA, and the plan it made in ${owner.since} has slipped. It has to put in more money or find a buyer who will.` : `The plan it made in ${owner.since} has slipped, and a sale would let it spend its time on companies that are doing better.` },
    ]);
    return { ...base, who: owner.name, holders: whole([owner.name, 'Managers'], [100 - managers, managers]), mood: r.mood, say: `${owner.name} bought it in ${owner.since} with borrowed money, and its managers own a small part.`, why: r.why, wants: 'It wants the highest price and a sure closing, and it wants to be finished on the day. It will offer little in the way of promises that last after the sale, so buyers often insure against surprises.' };
  }
  if (owner.kind === 'family') {
    const cousins = rng.int(5, 19), outside = rng.chance(0.3) ? rng.int(5, 15) : 0, r = pick([
      pressed,
      { mood: 'selling', weight: when(true, 1.5), why: 'Nobody in the next generation wants to run it.' },
      { mood: 'listening', weight: when(p.lastYear - p.founded > 55, 1.5), why: `The shares are spread over ${inWords(cousins)} relatives by now. The ones who work there want to keep it, and the others would like cash.` },
      { mood: 'listening', weight: when(!weak), why: 'Nearly everything the family has is in this one company. Selling part of it would let them sleep better.' },
      { mood: 'listening', weight: when(weak, 2), why: heavy ? `Money is tight, with debt at ${times(debt)} EBITDA, and the family does not want to put in more of its own.` : 'The last two years have been hard, and the family does not want to put in money of its own.' },
      { mood: 'not looking', weight: when(health === 'strong', 1.5), why: 'It has turned down buyers before. Somebody it knows and trusts would have to ask at the right moment, such as when the estate has to be settled.' },
    ]);
    return { ...base, who: `The ${owner.name} family`, holders: whole([`The ${owner.name} family`, 'Managers and employees'], [100 - outside, outside]), mood: r.mood, say: `The ${owner.name} family has owned it since ${owner.since}.`, why: r.why, wants: `They care about the name, the town and the ${say(c.employees, 'int')} people who work there. A buyer who would close the ${/^(plant|yard)$/.test(p.trade.premises) ? p.trade.premises : 'head office'} in ${p.place.city} starts behind, even with a higher price.` };
  }
  if (owner.kind === 'founder') {
    const age = founderAge(p), own = holds(p), r = pick([
      pressed,
      { mood: 'selling', weight: when(age >= 60, 3), why: `The founder is ${age} and has nobody lined up to take over.` },
      { mood: 'listening', weight: when(!weak, 1.5), why: 'Almost everything the founder owns is in this company. Selling a majority and keeping the rest would take some money off the table and leave a share of what comes next.' },
      { mood: 'listening', weight: when(health === 'strong' || health === 'steady', 1.5), why: 'It has grown past what the founder can pay for and manage alone. A partner with money and experience could take it further.' },
      { mood: 'selling', weight: when(weak, 2), why: heavy ? `The last two years have been hard, debt is ${times(debt)} EBITDA, and the founder is tired of worrying about the bank.` : 'The last two years have been hard, and the founder would rather hand it to somebody with the money to turn it around.' },
    ]);
    return { ...base, who: 'Its founder', holders: whole(['The founder', 'Early employees and relatives'], [own * 100, 100 - own * 100]), mood: r.mood, say: `The founder started it in ${p.founded} and still owns ${say(own, 'pct', 0)}.`, why: r.why, wants: 'The founder wants to know what happens to the people who built it, and what their own job will be. Keeping a stake of 20% to 30% and a seat on the board often matters as much as the last dollar.' };
  }
  const plan = rng.int(70, 100), r = pick([
    pressed,
    { mood: 'listening', weight: 2, why: 'Employees who retire have to be paid for their shares, and many are about to. That cash would otherwise go into the business.' },
    { mood: 'not looking', weight: when(!weak, 1.2), why: 'Employees like owning it. An offer has to be clearly better for them than waiting.' },
    { mood: 'listening', weight: when(weak, 2), why: `The value of everybody’s shares has come down${heavy ? `, and debt of ${times(debt)} EBITDA leaves nothing for equipment` : ', and the ones who retire soon would rather have the money now'}.` },
  ]);
  return { ...base, who: 'Its employees', holders: whole(['The employee stock ownership plan', 'Managers'], [plan, 100 - plan]), mood: r.mood, say: `A stock ownership plan holds ${say(plan / 100, 'pct', 0)} of it for the employees.`, why: r.why, wants: 'The trustee of the plan has to show that employees are paid at least fair value, so a buyer should expect an independent valuation and more time.' };
}
