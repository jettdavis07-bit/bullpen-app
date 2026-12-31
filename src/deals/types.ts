/**
 * Selling a company, from the first call to the closing dinner. This file is the agreement between the engine (`src/deals/engine`) and the screens.
 *
 * The engine is plain functions. A mandate and the moves made so far give the whole deal, worked out again from nothing each time: `play(mandate, moves)`.
 * So a deal is saved as its list of moves, going back is dropping the last one, and any judgment can be swapped for another to see what it was worth.
 */
import type { Block, CastId, Draft, Level, Rich } from '~/core/exercise';
import type { Dial, Readout } from '~/core/lesson';
import type { SkillId } from '~/core/skills';
import type { Company } from '~/finance/types';

export type StageId = 'call' | 'pitch' | 'papers' | 'buyers' | 'bids' | 'meetings' | 'final' | 'close';
export interface Stage { id: StageId; name: string; /** One sentence on what happens in it. */ about: string }
export const STAGES: readonly Stage[] = [
  { id: 'call', name: 'The call', about: 'An owner wants to sell. First, what does the company really earn?' },
  { id: 'pitch', name: 'The pitch', about: 'What it could sell for, and what you tell the owner.' },
  { id: 'papers', name: 'The papers', about: 'What buyers get to read, and when.' },
  { id: 'buyers', name: 'The list', about: 'Who gets a call, and who does not.' },
  { id: 'bids', name: 'First bids', about: 'Letters that look alike and are not.' },
  { id: 'meetings', name: 'Meetings', about: 'Buyers meet the managers and open every drawer.' },
  { id: 'final', name: 'Final bids', about: 'One buyer to choose, and the terms to choose them on.' },
  { id: 'close', name: 'Closing', about: 'The contract, the last arguments, and the money.' },
];

/** Somebody who talks: one of the four at the bank, or somebody from outside it. */
export type Speaker = CastId | { name: string; role: string; side: 'client' | 'buyer' | 'other' };
/** `email` is drawn as an email with its subject, the rest as speech. */
export interface Line { who: Speaker; text: Rich; by?: 'room' | 'phone' | 'email'; subject?: string }

/** Something on the desk to read before deciding. */
export interface Paper {
  id: string;
  /** A letter gets a letterhead, a page looks like a page of a pitch book, and a note is a note. */
  kind: 'letter' | 'page' | 'note';
  title: string;
  /** Who it is from, for a letter. */
  from?: string;
  blocks: Block[];
}

export interface Choice {
  id: string;
  label: Rich;
  /** What there is to know about it before choosing. Never a hint about whether it is a good idea. */
  note?: Rich;
  facts?: { label: string; value: string }[];
  /** Cannot be chosen, and why. */
  shut?: Rich;
}

export type Ask =
  /** A question with a right answer, marked on the spot like any other. A wrong number in front of an owner costs trust, and the deal goes on with the right one. */
  | { kind: 'task'; task: Draft; skills: [SkillId, ...SkillId[]]; level: Level }
  /** A judgment. Nobody says at once whether it was right: what it did comes out later. */
  | { kind: 'choose'; prompt: Rich; options: Choice[]; min: number; max: number }
  /** Numbers to settle on: a price range, the least you would take. `work` shows what they mean while the dials move. */
  | { kind: 'set'; prompt: Rich; dials: Dial[]; work(v: Record<string, number>): { out: Readout[]; say?: Rich; /** Not allowed, and why. */ stop?: Rich } }
  /** Nothing to decide, only something to take in. */
  | { kind: 'read'; button: string };

export interface Scene {
  /** The same in every play of the same mandate, so that a saved move finds its scene again. */
  id: string;
  stage: StageId;
  title: string;
  /** Days since the first call. */
  day: number;
  lines: Line[];
  papers: Paper[];
  ask: Ask;
}

/** What somebody did in one scene. This, in a list, is all that is saved. */
export interface Move {
  scene: string;
  picks?: string[];
  values?: Record<string, number>;
  /** For a task: how much of it was right the first time, from 0 to 1. */
  score?: number;
  /** For a task: asked to be shown without trying an answer. */
  shown?: true;
}

export type EffectKind = 'trust' | 'days' | 'money' | 'secret' | 'buyer';
/** Something that changed, with the reason. `money` is what the owner can expect, in $m; `secret` is how likely it is that word gets out. */
export interface Effect { kind: EffectKind; by: number; say: Rich }

export interface Bidder {
  id: string;
  name: string;
  kind: 'strategic' | 'financial';
  what: Rich;
  state: 'on the list' | 'reading' | 'bidding' | 'visiting' | 'final' | 'chosen' | 'out';
  /** The latest number they put in writing, as an enterprise value. */
  bid?: { low: number; high: number };
  /** Why they left. */
  why?: Rich;
}

export interface Mandate {
  /** "ferry-builder". Part of the page address. */
  id: string;
  /** Three to six words, as it would be written on a folder. */
  title: string;
  /** One sentence that makes somebody want to open it. */
  hook: Rich;
  level: Level;
  minutes: number;
  teaches: SkillId[];
  /** Everything the engine needs to make the same company, owner and buyers again. */
  seed: number;
  [more: string]: unknown;
}

/** A deal as it stands. */
export interface Deal {
  mandate: Mandate;
  company: Company;
  /** The owner: who they are and what they want besides the price. `owners` is everybody who is paid for the company, the way a sentence calls them: "the family". */
  client: { name: string; role: string; wants: Rich; owners: string };
  /** The EBITDA in the book for buyers. */
  shown: number;
  day: number;
  /** What to show now. Null once the deal has ended. */
  scene: Scene | null;
  /** What has happened, oldest first. */
  past: { scene: Scene; move: Move; after: Line[]; effects: Effect[] }[];
  /** 0 to 100: how much the owner believes the bank. */
  trust: number;
  /** 0 to 1: how likely it is that word has got out. */
  secret: number;
  bidders: Bidder[];
  /** What the owner was told it could sell for. */
  told?: { low: number; high: number };
  outcome?: Outcome;
}

export interface Outcome {
  sold: boolean;
  buyer?: string;
  /** The enterprise value in the contract, and what reached the owner. */
  price: number;
  toOwner: number;
  /** Without a sale: what the company is still worth to its owner, after what the attempt cost. The judgments are measured against it. */
  kept?: number;
  /** From the price to the wire, line by line. They add up. */
  wire: { label: string; amount: number; say?: Rich }[];
  days: number;
  /** The best this deal could have brought the owner, found by playing it every sensible way. */
  best: { toOwner: number; price: number; days: number };
  /** Every judgment, and how much more or less the owner would have had with the best other choice there, everything else played the same. */
  judgments: { scene: string; stage: StageId; title: string; did: Rich; instead: Rich | null; money: number; days: number; say: Rich; /** Without a sale: with the other choice there would have been one, and with this one not, whoever played on. */ saves?: true; /** Without a sale: from here a sensible person would still have sold it, so it was lost later. */ later?: true }[];
  numbers: { right: number; of: number };
  /** Renata's two or three sentences. */
  say: Rich;
  /** For the glass: "$64m sale to Alder Foods". */
  line: string;
}

export interface DealEngine {
  /** The mandates written by hand, easiest first. */
  mandates: readonly Mandate[];
  /** One more, made up from a number. */
  fresh(seed: number): Mandate;
  play(m: Mandate, moves: readonly Move[]): Deal;
}
