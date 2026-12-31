/**
 * The shapes behind a deal: what a mandate has to give, what is known about its company and buyers, and how a deal stands while it is played.
 * A deal is a list of steps. Each one shows a scene and says what a move does to the state. Nothing here has an opinion about what a good move is.
 */
import type { Rich } from '~/core/exercise';
import { list, many } from '~/core/fmt';
import { clamp, roundTo } from '~/core/num';
import { $ } from '~/drills/kit';
import type { Buyer, Worth } from '~/finance/company';
import type { Company } from '~/finance/types';
import type { Ask, Bidder, Effect, EffectKind, Line, Mandate, Move, Paper, Speaker, StageId } from '../types';

/** A line on the seller’s list of add-backs. */
export interface Extra {
  id: string;
  what: string;
  /** The same in the middle of a sentence, where a small first letter is not enough: "what Stan pays himself". */
  short?: string;
  amount: number;
  /** How much of it a careful buyer accepts. */
  accepted: number;
  /** What there is to see before anybody decides: a bill, a contract, three years of the same line. */
  proof: Rich;
  /** What the buyers’ accountants write about it in stage six. */
  verdict: Rich;
}

/** The thing the owner mentions in passing and a buyer will find. */
export interface Snag {
  /** Fits into a sentence: "the rent on the warehouse". */
  name: string;
  /** What it really costs the next owner, in EBITDA every year and once. */
  yearly: number;
  once: number;
  /** When it comes out if nobody says anything. */
  shows: 'meetings' | 'close';
  /** For something a competitor can use, such as what the largest customer is asking for: the share of its price that every buyer holds back once a rival has read it in the book. Then the data room is the place for it. */
  guarded?: number;
  /** One sentence each: how it is told in the book, and who finds it when it is not. */
  told: Rich;
  found: Rich;
}

/** A fair line that the buyers’ accountants attack anyway, or an unfair one they are right about. */
export interface Challenge {
  /** What they want to take off EBITDA, and how much of that is justified. */
  cut: number;
  fair: number;
  /** Fits into a sentence: "the owner’s pay". */
  name: string;
  /** What they say, and what the bank has in its files. */
  claim: Rich;
  file: Rich;
}

/** How a buyer pays. Every form costs the buyer the same; only what the letter says on top differs. */
export type Form =
  | { kind: 'cash' }
  /** Part of the headline is paid later, if a goal is met. `shares`: another part is paid at closing in the buyer’s own shares. */
  | { kind: 'later'; part: number; odds: number; years: number; goal: Rich; shares?: number }
  /** Part of the headline is paid in the buyer’s own shares. */
  | { kind: 'shares'; part: number };

export interface Suit {
  id: string;
  name: string;
  kind: 'strategic' | 'financial';
  /** From the company engine. Null for somebody who only looks. */
  buyer: Buyer | null;
  what: Rich;
  /** What is known about it before anybody calls. */
  notes: { label: string; value: string }[];
  person: { name: string; role: string };
  /** What it opens with and the most it could pay, at the EBITDA the company engine starts from. */
  floor: number;
  limit: number;
  form: Form;
  /** Its first letter gives two numbers, or a price for the shares and not for the business. */
  letter: 'price' | 'range' | 'shares only';
  /** How much one call to it adds to the chance that word gets out. */
  talks: number;
  /** How likely it is to close once it has been chosen, and why not. */
  certain: number;
  risk: Rich;
  /** Days alone with the company that it needs to finish, and that it asks for. */
  needs: number;
  asks: number;
  /** The job on its own plan that ends last, on day `needs`: "Our lenders sign". */
  finish: string;
  /** Whether what the owner wants besides money is safe with it, in half a sentence. */
  keeps: boolean;
  promise: Rich;
  /** Does the same work and sells to the same customers. */
  rival?: boolean;
  /** Says a number once and means it. It leaves when it is asked for more after its final offer. When it comes back two days before signing, it asks for what is true and no more, and a no ends it. */
  proud?: boolean;
  state: Bidder['state'];
  why?: Rich;
  first?: Bid;
  last?: Bid;
}

export interface Bid {
  /** What it costs the buyer, and so what it is worth to the seller if nothing is luck. A range counts at its middle. */
  worth: number;
  headline: number;
  /** Paid on the day, paid later if things go well, and paid in shares. The three add up to the headline. */
  cash: number;
  later: number;
  shares: number;
  /** The lower end, in a letter that gives a range. */
  low?: number;
}

/** Drawn once from the seed. The same whatever anybody does. */
export interface Luck {
  /** Word gets out once the chance of it is higher than this. */
  leak: number;
  /** The buyer closes if it is at least this certain. */
  close: number;
  /** A goal is met if its odds are at least this. */
  goal: number;
  /** What the buyer’s shares do before the seller can sell them. */
  shares: number;
  /** What the buyer claims in the year and a half after closing, for something nobody had known. */
  claim: number;
  /** A buyer in the second round that leaves before the final bids. */
  drops: string | null;
  /** The last buyer leaves the price alone, as long as it has nothing in its hand and somebody is waiting behind it. Where this is false, it calls and tries. */
  calm: boolean;
}

/** Everything about a mandate that never changes while it is played. */
export interface Base {
  company: Company;
  buyers: Buyer[];
  worth: Worth;
  /** Enterprise value for each dollar of EBITDA, as the business stands. */
  multiple: number;
  /** The EBITDA that `worth` and the buyers’ prices start from. */
  ebitda: number;
  books: number;
  extras: Extra[];
  suits: Suit[];
  luck: Luck;
  debt: number;
  cash: number;
  /** Working capital at the end of each of the last twelve months before closing, and on the day itself. */
  months: number[];
  onTheDay: number;
}

export interface Client { name: string; /** How the bank calls them. */ short: string; role: string; wants: Rich; /** "the family", "Amparo": who gets the money. */ who: string; he: string; him: string; his: string }

export interface Spec extends Mandate {
  company(): Company;
  client: Client;
  /** Where trust starts. 60 for somebody who picked the bank on a friend’s word. */
  trust: number;
  /** The seller’s list. Given the lines of the company engine, returns the lines of this deal. */
  extras(found: Extra[], company: Company): Extra[];
  snag: Snag;
  challenge: Challenge;
  suits(found: Suit[], company: Company): Suit[];
  luck?: Partial<Luck>;
  /** What word getting out costs, as a share of the price. */
  leakCost: number;
  /** Our fee against the usual one. A fund sells a company every year and pays less. */
  fee?: number;
  /** What a year of waiting costs this owner, as a share of the money. Only a fund counts like this. */
  hurdle?: number;
  /** What buyers pay for the same business on another day, against the day of the first call. 1 when nothing moves. */
  market?(day: number): number;
  /** Working capital by month, against the yearly average: twelve numbers, the last one the month before closing. Then the day itself. */
  season: readonly number[];
  onTheDay: number;
  /** Lines for a scene ("call.owner"), or for what follows a move ("papers.snag:early"). They take the place of the usual ones. */
  words: Readonly<Record<string, (s: State) => Line[]>>;
  /** What a buyer comes back with after closing, when this deal’s luck has a claim in it: "A batch of steel toes had failed a test in 2024." */
  claim?: Rich;
  /** One thing that costs money once, found by the buyers’ accountants in every play: "The roof over the loading dock needs replacing this summer." */
  repair: { what: Rich; amount: number };
  /** The owner’s own favorite among the final bids, for when advice is not followed. Left out: the best headline that keeps what matters, if it is within a tenth of the best. */
  favorite?(finals: readonly Suit[]): Suit | undefined;
  /** What a sensible person does in a scene where the usual answer does not fit this deal. */
  usual?: Readonly<Record<string, (s: State) => Move>>;
  /** Where the search for the best deal starts from, besides the usual moves. */
  starts?(): Move[][];
  /** Renata at the end, when the usual sentences will not do. */
  last?(s: State): Rich;
  /** What became of the owner’s other wish when the chosen buyer does not keep it. Left out: that the owner did not get it. Starts with a space. */
  missed?(s: State): string;
  /** Scenes this deal leaves out, and scenes of its own, each put before one of the usual ones. */
  skip?: readonly string[];
  more?: readonly { before: string; step: Step }[];
}

export type Spoke = 'early' | 'asked' | 'never';

/** A deal while it is played. */
export interface State {
  spec: Spec;
  base: Base;
  luck: Luck;
  /** No words are made, only numbers. For the search at the end. */
  quiet: boolean;
  day: number;
  trust: number;
  secret: number;
  leaked: boolean;
  /** The add-backs let through, and the EBITDA on the first page of the book. */
  kept: string[];
  shown: number;
  told: { low: number; high: number } | null;
  spoke: Spoke | null;
  /** Taken off EBITDA by the buyers’ accountants, over and above what never stood. */
  conceded: number;
  /** The part of its price that each buyer holds back, because it wonders what else there is. */
  doubt: number;
  suits: Suit[];
  /** How many others each buyer thinks there are. Null until somebody says. */
  guess: number | null;
  chosen: Suit | null;
  second: Suit | null;
  /** What stands in the contract, and the part of it that was taken off at the end. */
  bid: Bid | null;
  off: number;
  alone: number;
  peg: number;
  guard: 'escrow' | 'insurance';
  /** Anything a mandate wants to remember. */
  notes: Record<string, number>;
  over: 'sold' | 'unsold' | null;
  end: Rich;
  marks: { right: number; of: number };
  /** What the last move brought about. */
  after: Line[];
  effects: Effect[];
}

export interface Step {
  id: string;
  stage: StageId;
  title: string;
  /** Left out of a deal in which this is not so. */
  when?(s: State): boolean;
  /** What happens on the way here: days pass, letters arrive. */
  arrive?(s: State): void;
  lines(s: State): Line[];
  papers?(s: State): Paper[];
  ask(s: State): Ask;
  /** What can be picked, without the words. Only for a choice. */
  choice?(s: State): { ids: string[]; min: number; max: number };
  /** The moves worth comparing, and what a sensible person does when nobody says. Only for a judgment. */
  tries?(s: State): Move[];
  usual?(s: State): Move;
  /** Does it. */
  then(s: State, m: Move): void;
  /** What a move was, said after "You". And the same thing said as advice. */
  did?(s: State, m: Move): Rich;
  instead?(s: State, m: Move): Rich;
  /** Why it was worth what it was worth, when there was a sale. `money` is what the other choice would have added for the owner. */
  because?(x: Compared): Rich;
  /** The same for a deal that fell apart. `other` is what `without` says about the best other choice, and it stands alone where this is left out. */
  lost?(x: Fell, other: string): Rich;
}

/** Two plays of the same deal that differ in one move. */
export interface Compared {
  /** Before the move. */
  at: State;
  move: Move;
  other: Move;
  mine: State;
  theirs: State;
  /** How much more the owner would have had with the other one. */
  money: number;
  days: number;
}
/** One choice in a deal that fell apart, next to the best other one. There may be no other one. */
export interface Fell {
  at: State;
  move: Move;
  mine: State;
  /** The person’s own side as it was compared: `mine`, or how it ends when a sensible person plays on from the scene where one had to on the other side. */
  own: State;
  theirs?: State;
  money: number;
  /** Some other choice here would have ended in a sale, at whatever price. */
  sells: boolean;
}

export const clone = (s: Suit): Suit => ({ ...s });
/** What the best other choice would have done for a deal that fell apart. */
export function without({ mine, own, theirs, money, sells }: Fell): string {
  const { short: who } = mine.spec.client, same = Math.abs(money) <= 0.05, by = `about ${$(Math.abs(money))} ${money > 0 ? 'more' : 'less'}`;
  // A sensible person would still have sold it from there. So the sale was lost later, and the choice is worth what it changes between two sales.
  if (own.over === 'sold') return `The sale was lost later. Had the rest gone well, ${theirs?.over !== 'sold' ? 'this choice would still have led to one, and the other one would not' : same ? 'this would have made no difference' : `the ${money > 0 ? 'better' : 'other'} choice here would have brought ${who} ${by}`}.`;
  if (theirs?.over === 'sold') return `The ${money > 0 && !same ? 'better' : 'other'} choice would have ended in a sale, to ${called(theirs.chosen!)} for ${$(theirs.bid!.headline)}${same ? `, and left ${who} with as much as a company that nobody bought is worth` : `. ${who} would have had ${by} than a company that nobody bought is worth`}.`;
  const n = theirs ? Math.round(theirs.day - own.day) : 0, clock = !!mine.spec.hurdle && n !== 0 && n < 0 === money > 0;
  return `${sells ? 'Another choice here would have ended in a sale, for less than the company is worth unsold.' : 'No other choice here would have saved the sale.'}${same ? '' : clock ? ` The best other one would have ${n < 0 ? 'been over' : 'taken'} ${many(Math.abs(n), 'day')} ${n < 0 ? 'sooner' : 'longer'}. A fund counts every day, so ${who} would have had ${by}.` : ` The best other one would have left ${who} with ${by}.`}`;
}

/** Something changed, and why. */
export function effect(s: State, kind: EffectKind, by: number, say: () => Rich): void {
  if (kind === 'trust') { const was = s.trust; s.trust = clamp(roundTo(s.trust + by, 1), 0, 100); by = roundTo(s.trust, 0) - roundTo(was, 0); }
  if (kind === 'days') s.day += by;
  if (kind === 'secret') { const was = s.secret; s.secret = clamp(s.secret + by, 0, 0.95); by = roundTo(s.secret - was, 4); }
  if (!s.quiet && (by !== 0 || kind === 'buyer')) s.effects.push({ kind, by, say: say() });
}
/** What people say after a move. A mandate’s own words come first. */
export function after(s: State, key: string, usual: () => Line[]): void {
  if (!s.quiet) s.after.push(...(s.spec.words[key] ?? usual)(s));
}
export const wordsFor = (s: State, key: string, usual: () => Line[]): Line[] => (s.spec.words[key] ?? usual)(s);

export const line = (who: Speaker, text: Rich, by?: Line['by'], subject?: string): Line => ({ who, text, ...(by ? { by } : {}), ...(subject ? { subject } : {}) });
/** The owner talks. */
export const owner = (s: { spec: Spec }, text: Rich, by?: Line['by'], subject?: string): Line => line({ name: s.spec.client.name, role: s.spec.client.role, side: 'client' }, text, by, subject);
/** Somebody at a buyer talks. */
export const them = (x: Suit, text: Rich, by?: Line['by'], subject?: string): Line => line({ name: x.person.name, role: `${x.person.role}, ${x.name}`, side: 'buyer' }, text, by, subject);
export const suit = (s: { suits: Suit[] }, id: string): Suit => { const found = s.suits.find((x) => x.id === id); if (!found) throw new Error(`There is no buyer ${id}.`); return found; };
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** "four", or "14" when it gets long. With `Big`, "Four". */
export const inWords = (n: number, big = false): string => { const w = WORDS[n] ?? String(n); return big ? w.replace(/^./, (c) => c.toUpperCase()) : w; };
/** A buyer without a proper name keeps its article small inside a sentence: "You called a search fund in Dallas". */
export const called = (x: Suit): string => x.name.replace(/^An? (?=[a-z])/, (a) => a.toLowerCase());
export const names = (xs: readonly Suit[]): string => list(xs.map(called));
/** A number that is taken away. Below zero it goes in brackets, so that two minus signs never stand together. */
export const less = (x: number): string => (x < 0 ? `(${$(x)})` : $(x));
export const inState = (s: { suits: Suit[] }, ...states: Bidder['state'][]): Suit[] => s.suits.filter((x) => states.includes(x.state));
