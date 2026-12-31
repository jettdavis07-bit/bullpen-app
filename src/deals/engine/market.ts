/**
 * How buyers behave. Every buyer has a floor, which is about what the company is worth to anybody, and a limit, which is what it is worth to this buyer.
 * It writes down `floor + (limit - floor) * n / (n + 1)`, where n is how many serious others it thinks there are. That is the known answer for sealed bids
 * by buyers who each know only their own value, when those values are spread evenly. So one more serious buyer can never lower a price.
 * Floor and limit move with the EBITDA the buyers believe, a dollar of it for a year being worth the multiple of the business.
 */
import { clamp, roundStep, roundTo, sum } from '~/core/num';
import { inState, type Base, type Bid, type Form, type State, type Suit } from './model';

/** A buyer with the book in its hands expects one in two of those who were called to write a letter. */
export const WRITES_BACK = 0.5;
/** A buyer who is told nothing in the second round takes it that there are two others. Three or four in that round is what bankers aim for. */
export const USUAL_OTHERS = 2;
/** What a seller takes off shares that cannot be sold for half a year. */
export const SHARES_CUT = 0.1;
/** The yearly rate for a payment that depends on a goal. Higher than for the business itself, because the promise pays only above a line. */
export const LATER_RATE = 0.12;
/** What the buyers’ own accountants find costs its price, and this much of it again, because a buyer that has found one thing wonders what else there is. */
export const WONDER = 0.5;
/** The same after the buyer is alone with the company, and a little of the whole price on top. There is nobody left to hold it to its number. */
export const WONDER_LATE = 0.6;
/** What even a firm seller pays on top when something is found that late: the buyer’s lawyers, and a promise in the contract that covers the next surprise. */
export const LATE = 0.25;
/** When prices fall between the bid and the signing, a buyer asks for this much of the fall back. The rest it had expected, because deals take months. */
export const PASSED_ON = 0.5;
/** What a buyer that is alone asks for with nothing in its hand, as a share of the price, for each 30 days it has been alone. */
export const TRIES = 0.02;
/** When the two best offers are this close, both know it and both still have room. */
export const CLOSE = 0.07;

export const discount = (years: number): number => (1 + LATER_RATE) ** -years;
/** What one dollar of headline is worth in each form. */
function worthOfOne(f: Form): number {
  if (f.kind === 'cash') return 1;
  if (f.kind === 'shares') return 1 - f.part * SHARES_CUT;
  return 1 - f.part - (f.shares ?? 0) * SHARES_CUT + f.part * f.odds * discount(f.years);
}
/** First letters come in round numbers. Final ones are worked out to the last hundred thousand. */
const step = (x: number, last: boolean): number => (last ? 0.1 : x > 200 ? 1 : 0.5);
/** What a letter comes to, before luck. */
export const worthOfBid = (b: Pick<Bid, 'cash' | 'later' | 'shares'>, f: Form): number => b.cash + b.shares * (1 - SHARES_CUT) + (f.kind === 'later' ? b.later * f.odds * discount(f.years) : 0);

/** Turns what a buyer is ready to spend into the letter it writes. Nobody pays the top of a range, so a range counts at its middle until there is a final number. */
export function bidFrom(x: Suit, worth: number, last: boolean, low?: number): Bid {
  const f = x.form, raw = worth / worthOfOne(f), headline = roundTo(roundStep(raw, step(raw, last)), 1), part = f.kind === 'cash' ? 0 : roundStep(headline * f.part, 0.5), own = f.kind === 'shares' ? part : f.kind === 'later' ? roundStep(headline * (f.shares ?? 0), 0.5) : 0, later = f.kind === 'later' ? part : 0, bid = { headline, cash: roundTo(headline - later - own, 1), later, shares: own };
  const from = low === undefined ? headline : roundTo(roundStep(low, step(low, last)), 1);
  return { ...bid, worth: worthOfBid(bid, f) - Math.max(0, headline - from) / 2, ...(from < headline ? { low: from } : {}) };
}

// ------------------------------------------------------------------------------------------------ what buyers believe

const kept = (s: State): Base['extras'] => s.base.extras.filter((e) => s.kept.includes(e.id));
/** What was let through and will not stand, in EBITDA. */
export const overOf = (s: State): number => roundTo(sum(kept(s).map((e) => e.amount - e.accepted)), 10);
/** Fair lines that were left out, in EBITDA. Nobody will ever pay for them. */
export const underOf = (s: State): number => roundTo(sum(s.base.extras.filter((e) => !s.kept.includes(e.id)).map((e) => e.accepted)), 10);
/** Whether buyers know about the snag by the second round. */
export const snagKnown = (s: State): boolean => s.spoke === 'early' || s.spoke === 'asked' || (s.spoke === 'never' && s.spec.snag.shows === 'meetings');
/** What the snag takes off a price, once somebody who reads files for a living has seen it. */
export const snagCost = (s: State): number => roundTo(s.spec.snag.yearly * s.base.multiple + s.spec.snag.once, 1);
/** An offer as the owner holds it against what the bank had promised. What a snag took off counts back in once everybody has been told about it, because the owner agreed to that. */
export const heldAgainst = (s: State, worth: number, first: boolean): number => worth + ((first ? s.spoke === 'early' : snagKnown(s)) ? snagCost(s) : 0);
/** In the first round buyers take the book as it is. */
export const inLetters = (s: State): number => roundTo(s.shown - (s.spoke === 'early' ? s.spec.snag.yearly : 0), 10);
/** By the second round only what stands is left. */
export const inFinals = (s: State): number => roundTo(s.base.books + sum(kept(s).map((e) => e.accepted)) - s.conceded - (snagKnown(s) ? s.spec.snag.yearly : 0), 10);

// ------------------------------------------------------------------------------------------------ prices

/** What moves every price: the market on that day, doubt, and whether customers have heard. */
const mood = (s: State): number => (s.spec.market?.(s.day) ?? 1) * (1 - s.doubt) * (s.leaked ? 1 - s.spec.leakCost : 1);
/** What comes off once: a snag that is paid a single time when it is known, and by the final bids the repair that the accountants found. */
const once = (s: State, first: boolean): number => ((first ? s.spoke === 'early' : snagKnown(s)) ? s.spec.snag.once : 0) + (first ? 0 : s.spec.repair.amount);

/** The least and the most a buyer would pay for a company with this EBITDA today. */
export function spanOf(s: State, x: Suit, ebitda: number, first = false): { floor: number; limit: number } {
  const shift = (ebitda - s.base.ebitda) * s.base.multiple, at = (v: number): number => Math.max(0, (v + shift) * mood(s) - once(s, first)), floor = at(Math.min(s.base.worth.ev, x.floor));
  return { floor, limit: Math.max(floor, at(x.limit)) };
}
/** The price a buyer writes down when it thinks there are `others` serious buyers besides itself. */
export function priceWith(s: State, x: Suit, ebitda: number, others: number, first = false): number {
  const { floor, limit } = spanOf(s, x, ebitda, first), n = Math.max(0, others);
  return floor + ((limit - floor) * n) / (n + 1);
}

/** First letters, from everybody who has read the book and could buy. */
export function writeLetters(s: State): void {
  const reading = inState(s, 'reading'), serious = reading.filter((x) => x.limit > 0), others = (serious.length - 1) * WRITES_BACK, ebitda = inLetters(s);
  for (const x of serious) { const top = priceWith(s, x, ebitda, others, true); x.first = bidFrom(x, top, false, x.letter === 'range' ? spanOf(s, x, ebitda, true).floor : undefined); x.state = 'bidding'; }
}
/** How many others a buyer in the second round reckons with, when nobody has told it. */
export const reckons = (visiting: number): number => clamp(visiting, 1, USUAL_OTHERS);
/** Final bids, from everybody who has met the managers. */
export function writeFinals(s: State): void {
  const visiting = inState(s, 'visiting'), others = s.guess ?? reckons(visiting.length), ebitda = inFinals(s);
  for (const x of visiting) { x.last = bidFrom(x, priceWith(s, x, ebitda, others), true); x.state = 'final'; }
}
/** Offers that are still there, best first by what they are worth. */
export const ranked = (s: State): Suit[] => inState(s, 'final').filter((x) => x.last).sort((a, b) => b.last!.worth - a.last!.worth || b.last!.cash - a.last!.cash);
/** The offers the owner can still take. When one buyer has been promised the company for a better number, the others have been told that it is over. They can still be called if that one falls through, but nobody chooses between them any more. */
export const onTable = (s: State): Suit[] => (s.notes.cold ? ranked(s).slice(0, 1) : ranked(s));
/** A buyer moves part of the way from where it is to its limit. */
export function raise(s: State, x: Suit, part: number): number {
  const was = x.last!.worth, { limit } = spanOf(s, x, inFinals(s));
  x.last = bidFrom(x, was + Math.max(0, limit - was) * part, true);
  return x.last.worth - was;
}
/** Whether the two best offers are so close that both buyers would feel it. */
export const isClose = (s: State): boolean => { const [a, b] = ranked(s); return !!a && !!b && b.last!.worth >= a.last!.worth * (1 - CLOSE); };

/** Takes money off what stands in the contract. The part paid in cash goes first. */
export function takeOff(s: State, amount: number): void {
  // Where the cash is only enough for the lenders and the lawyers, it comes off the shares.
  const b = s.bid!, paper = b.later > 0 && b.shares > 0, off = Math.min(roundTo(amount, 1), paper ? b.shares : b.cash);
  s.off = roundTo(s.off + off, 1);
  s.bid = { ...b, headline: roundTo(b.headline - off, 1), cash: roundTo(b.cash - (paper ? 0 : off), 1), shares: roundTo(b.shares - (paper ? off : 0), 1), worth: b.worth - off * (paper ? 1 - SHARES_CUT : 1) };
}
