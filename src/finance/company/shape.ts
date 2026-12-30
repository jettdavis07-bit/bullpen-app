/** The shapes behind a made-up company: how an industry works, one business in it, what can happen to it, and the plan for one company. */
import type { Rich } from '~/core/exercise';
import type { Industry } from '../types';

export type Size = 'small' | 'mid' | 'large';
export type Health = 'strong' | 'steady' | 'stretched' | 'troubled';
export type Span = readonly [from: number, to: number];

/** How one kind of business works, in numbers. Everything is a share of sales unless it says otherwise. */
export interface Economics {
  /** From a weak company to a strong one, in an ordinary year. A troubled company ends below the lower number. */
  gross: Span;
  ebitda: Span;
  growth: Span;
  rd?: number;
  /** Stock pay at a listed company. Private owners hand out much less. */
  stock?: number;
  /** Equipment and buildings on the balance sheet, and what they lose in a year. */
  ppe: number;
  dep: number;
  /** Operating leases on the balance sheet. */
  lease?: number;
  /** Days of sales customers owe, then days of cost sitting in stock, then days of cost owed to suppliers. */
  days: readonly [owed: number, stock: number, owing: number];
  prepaid?: number;
  accrued?: number;
  deferred?: number;
  /** Sales per employee, in thousands of dollars. */
  perHead: Span;
  /** Goodwill and bought intangible assets at a listed company that has made purchases. */
  goodwill?: number;
  /** How far the price of what it sells moves from year to year, as with oil: 0.1 is about 10% either way. Costs do not follow, so margins move too. */
  swing?: number;
  /** Spending on equipment against what is wearing out: under 1 when it can let its assets run down, as an owner of mineral rights does. */
  renews?: number;
}

/** One specific business. Its words go into the sentences in `turns.ts`, `profile.ts` and the deals, so each has to fit where its comment says. */
export interface Business {
  /** Never changes: it is part of a company's id. */
  id: string;
  /** Which of the industry's kinds it is. */
  kind: string;
  /** Yearly sales that are believable for it, in $m. */
  sales: Span;
  /**
   * "Harlan Flow ...": "makes stainless steel fittings for dairy plants". `{a|b}` is a choice, `{n}` is the first of its `counts`,
   * `{area}` is where it works ("Texas and Oklahoma"), and `{state}` is its home state.
   */
  does: string;
  /** What it sells, in a word or two that takes a plural verb: "fittings". */
  goods: string;
  /** What its name can end in. */
  called: readonly string[];
  /** Its segments: about how much of sales each brings in, and how its margin compares with the rest (1 unless given). */
  parts: readonly (readonly [name: string, weight: number, margin?: number])[];
  /** Kinds of customers with an article: "a dairy cooperative". */
  buyers: readonly string[];
  /** A full sentence about why customers stay, then one about what a careful buyer would worry about. They start with a capital and may say "it". */
  edge: string;
  watch: string;
  /** The cost that moves most: "stainless steel". It has to work in "The cost of ... went up". */
  input: string;
  /** What it would buy, and what such a company's name ends in: ['a maker of tank-cleaning equipment', 'Tank Cleaning']. */
  adds: readonly [what: string, called: string];
  /** Which of its `parts` could be sold and stand on its own, counting from 0. It has to work in "sold its ... business". */
  sheds?: number;
  /** What it would build or open: "a second machine shop". It has to work in "It spent $12m on ...". Left out where equipment hardly matters. */
  site?: string;
  /** What a one-time bill would be for: "replacing valves with bad seals". */
  fault: string;
  /** What it counts besides money: "Clinics", and sales for each one in $m. The first is the `{n}` in `does`. */
  counts?: readonly (readonly [label: string, each: Span])[];
  /** How concentrated its customers are. Accounts, and 'some', unless given. */
  spread?: 'few' | 'some' | 'many';
  /** For a business without accounts, such as a restaurant: where its money comes from, as shares. */
  through?: readonly (readonly [name: string, weight: number])[];
  /** Where its head office can be, by city. Anywhere unless given. */
  homes?: readonly string[];
  /** Where its numbers differ from its kind's. */
  tune?: Partial<Economics>;
  /** When such a company can have been founded, if not in the industry's usual years. */
  founded?: Span;
  /** When it differs from the industry's season. */
  season?: Rich;
  /** What buyers pay for this business compared with the rest of the industry, beyond growth and margin. 1 unless given. */
  worth?: number;
}

/** How a kind of thing that happens moves the numbers. Spans are drawn from. A list starts in the year it happens. */
export interface Doing {
  /** Added to growth. Years past the end of the list get nothing. */
  growth?: readonly Span[];
  /** A price rise: sales go up by this much, and so does gross profit. */
  price?: Span;
  /** Added to the gross margin, to SG&A and to R&D, as a share of what they were: -0.06 takes a gross margin of 40% to 37.6%. The last value stays. */
  gross?: readonly Span[];
  sga?: readonly Span[];
  rd?: readonly Span[];
  /** What it builds or replaces, as a share of the equipment and buildings it has. Years past the end get nothing. */
  builds?: readonly Span[];
  /** Days added to receivables, inventory and payables. The last value stays. */
  owed?: readonly Span[];
  stock?: readonly Span[];
  owing?: readonly Span[];
  /** Added to deferred revenue, as a share of sales. The last value stays. */
  deferred?: readonly Span[];
  /** A cost that does not come back, as a share of that year's EBITDA. */
  oneOff?: Span;
  /** The size of a company it buys, as a share of its own sales. */
  buys?: Span;
  /** Sells its smallest segment. */
  sells?: true;
  /** Shares of what is on the balance sheet. */
  writesDown?: { goodwill?: Span; ppe?: Span; stock?: Span };
  /** New debt, a dividend, shares sold and shares bought back: all in years of EBITDA. */
  borrows?: Span;
  pays?: Span;
  raises?: Span;
  retires?: Span;
  /** Added to the interest rate. The last value stays. */
  rate?: readonly Span[];
}

/** Something that can happen to a company in a year. */
export interface TurnKind {
  /** Never changes: `storyOf` gives it out. */
  id: string;
  mood: 'good' | 'bad' | 'mixed';
  /** How likely it is compared with the others. 1 unless given. */
  weight?: number;
  needs?: (p: Plan) => boolean;
  /** The years it can happen in, such as election years. Any year unless given. */
  when?: (year: number) => boolean;
  does: Doing;
  /** Ways to tell it, one or two sentences each. The names in braces are filled in from the statements: see `slots` in `turns.ts`. */
  say: readonly string[];
}

/** What people who run companies in an industry did before. Each fits after "...": "started on the shop floor". */
export interface Careers {
  chief: readonly string[];
  operations: readonly string[];
  sales: readonly string[];
  /** The role this industry has and others do not, and what they did. */
  own: readonly [role: string, careers: readonly string[]];
}

/** An industry: what is generally true of it, its kinds of business, and what happens to them. */
export interface Trade {
  id: Industry;
  /** "Restaurants" */
  name: string;
  /** How these companies make money and what moves it. Two or three sentences. */
  about: Rich;
  /** When in the year the money comes in. */
  season: Rich;
  /** The margins any of them can have, troubled years included. */
  gross: Span;
  ebitda: Span;
  sizes: Record<Size, Span>;
  /** Debt compared with a typical company of the same health. Cyclical businesses carry less, and pipelines more. */
  borrows: number;
  /** EV/EBITDA for an ordinary listed company of middling size, and the growth and margin that goes with it. */
  multiple: number;
  norm: { growth: number; margin: number };
  /** How much buyers pay for more: 3 means that a point of growth or margin adds about 3% to the multiple. */
  pays: { growth: number; margin: number };
  /** Beta without debt. */
  beta: number;
  /** The share of tax that can be put off, because equipment is deducted faster than it wears out. */
  putsOff: number;
  /** Who tends to own the private ones, when these companies were founded, and the cities they are in if not just anywhere. */
  owners: Record<Exclude<OwnerKind, 'public'>, number>;
  founded: Span;
  homes?: readonly string[];
  kinds: Record<string, Economics>;
  businesses: readonly Business[];
  turns: readonly TurnKind[];
  careers: Careers;
  /** Why a customer goes: fits after "Its largest customer, a dairy cooperative, ...". */
  leaves: readonly string[];
  /** What it works out of: "plant", "branch", "clinic". */
  premises: string;
  /** Turns from the common list in `turns.ts` that make no sense here. */
  skips?: readonly string[];
  /** False when what it buys is wells and land, which are equipment on the balance sheet and leave no goodwill. */
  goodwill?: false;
}

export type OwnerKind = 'public' | 'family' | 'founder' | 'sponsor' | 'employees';
export interface Owner {
  kind: OwnerKind;
  /** The fund, or the family's name. Empty for the rest. */
  name: string;
  /** When they took it over. For a family or a founder that is when it was founded. */
  since: number;
}

export interface Place { city: string; state: string; /** Neighbouring states, nearest first. */ near: readonly string[]; region: string }

/** One thing that happens in one year, with its numbers drawn. */
export interface Turn {
  kind: TurnKind;
  /** Which year of the history, counting from 0. Never 0, because there would be nothing to compare it with. */
  at: number;
  does: Drawn;
  /** Words it needs, such as the name of the company it bought. */
  words: Record<string, string>;
}
/** `Doing` with every span turned into a number. */
export interface Drawn {
  growth: number[]; gross: number[]; sga: number[]; rd: number[]; builds: number[]; owed: number[]; stock: number[]; owing: number[]; deferred: number[]; rate: number[];
  price: number; oneOff: number; buys: number; sells: boolean; borrows: number; pays: number; raises: number; retires: number;
  writesDown: { goodwill: number; ppe: number; stock: number };
}

/** Every choice behind one company, before any statement exists. It can be worked out again from the company's id. */
export interface Plan {
  id: string;
  seed: number;
  trade: Trade;
  business: Business;
  /** The kind's economics with the business's own numbers put in. */
  money: Economics;
  size: Size;
  health: Health;
  owner: Owner;
  place: Place;
  name: string;
  ticker: string | null;
  founded: number;
  /** The last year of the history, and how many years there are. */
  lastYear: number;
  years: number;
  /** Sales in the last year, to aim for. */
  sales: number;
  /** Sales for each thing it counts, in the last year. */
  each: readonly number[];
  /** Where it works: "Texas and Oklahoma". */
  area: string;
  /** "December" */
  yearEnd: string;
  turns: readonly Turn[];
}
