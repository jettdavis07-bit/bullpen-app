/** The shapes an interview is made of: the plan, one question and all that was said about it, and the whole tape. */
import type { CastId, KeyPoint, Level } from '~/core/exercise';
import type { SkillId, TopicId } from '~/core/skills';
import type { Day } from '~/core/time';

export type Kind = 'first' | 'tech' | 'fit' | 'energy';
/** The parts of an interview, in the order they come. */
export type Slot = 'open' | 'why' | 'tech' | 'judge' | 'story' | 'ask' | 'bye';
export const SLOTS: readonly Slot[] = ['open', 'why', 'tech', 'judge', 'story', 'ask', 'bye'];

export interface Plan {
  who: CastId;
  kind: Kind;
  minutes: number;
  seed: number;
  /** What we believed about each skill when it started, 0 to 1. Kept, so that coming back later gives the same interview. */
  levels: Partial<Record<SkillId, number>>;
  /** Optional topics the person turned on. */
  also: TopicId[];
  /** Never ask these: a colleague already did. */
  skip?: string[];
  /** Asked not long ago, so only if there is little else. */
  recent?: string[];
  /** In a superday each person keeps to their own subjects. */
  ground?: TopicId[];
  /** In a superday, one later interviewer asks for the resume walkthrough a second time. */
  repeatOpen?: boolean;
  /** Skills a colleague was not sure about. Worth one more question. */
  worry?: SkillId[];
  /** Kinds of story the person has one ready for, so they get to use it. */
  told?: string[];
  /** The real interview this is practice for. */
  setting?: { title: string; day: Day; firm?: string };
}

/** A figure to say out loud, for questions that end in a number. */
export interface Figure { label: string; unit: string; answer: number; shown: string }

/** One thing to ask, whatever it came from. */
export interface Item {
  /** "q:acct.link-07" and "d:ev.bridge/basic:2" are from the bank. "i:..." are written for interviews. */
  id: string;
  slot: Slot;
  /** What comes just before it: "Let me turn to accounting." */
  lead: string;
  ask: string;
  skills: SkillId[];
  level: Level;
  /** How often it comes up, 1 to 5. */
  asks: number;
  points: KeyPoint[];
  /** What a strong answer says. */
  good: string;
  /** The mistake people really make. */
  trap?: string;
  follow: { ask: string; answer: string }[];
  /** A nudge for someone who is stuck. */
  hints: string[];
  /** Seconds a good answer runs. */
  expect: number;
  /** For a drill, the seed its numbers came from. */
  seed?: number;
  figures?: Figure[];
  /** What a story question is really asking for. */
  theme?: string;
  /** The real firm this question is about, as the person typed it. */
  firm?: string;
}

/** Something for the margin. `words` are the person's own, exactly as they were said. */
export interface Note { text: string; words?: string }
export interface Marks {
  /** Points of the question this answer covered. */
  hit: string[];
  /** 0 to 1, for this answer alone. */
  score: number;
  good?: Note;
  fix?: Note;
  by: 'claude' | 'code' | 'self';
}

export type Said = 'hello' | 'ask' | 'react' | 'follow' | 'hint' | 'nudge' | 'cut' | 'bye' | 'answer';
export interface Line {
  by: 'them' | 'you';
  as: Said;
  text: string;
  /** Milliseconds it took to say or type. */
  ms?: number;
  /** Said out loud, so its pace means something. */
  spoken?: boolean;
  marks?: Marks;
  /** For a follow-up from the bank: what a good answer to it says. */
  want?: string;
}

/** One question and everything said about it. */
export interface Turn {
  item: Item;
  lines: Line[];
  /** 0 to 1, or null while nobody has marked it. */
  score: number | null;
  /** They had nothing, or said they did not know. */
  blank?: boolean;
  /** Seconds of the clock it used. */
  seconds: number;
  /** Already part of what we know about the person. */
  counted?: boolean;
}

export type Ending = 'finished' | 'cut';
export interface Tape {
  id: string;
  at: number;
  mode: 'talk' | 'camera' | 'superday';
  plan: Plan;
  turns: Turn[];
  /** Seconds on the clock. Waiting for Claude and pauses do not count. */
  clock: number;
  ended?: Ending;
  /** Had Claude on the other side. */
  live: boolean;
  /** What the interviewer said about the decision, once it was put into words. */
  words?: string;
  /** The superday this is part of. When it ends, the room goes back to that day instead of to the report. */
  day?: string;
}
