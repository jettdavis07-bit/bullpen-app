/** What a lesson is made of. Lessons are data plus small functions; `src/learn` draws them. */
import type { Unit } from './fmt';
import type { Block, CastId, ChartSpec, Draft, Rich } from './exercise';
import type { Rng } from './rng';
import type { SkillId } from './skills';

export interface Dial { id: string; label: string; unit: Unit; value: number; min: number; max: number; step: number; decimals?: number }
export interface Readout { label: string; value: number; unit: Unit; decimals?: number; /** The one to look at. */ strong?: boolean; /** Not calculated: carried over from somewhere else. */ linked?: boolean }

/** Something to play with: sliders on one side, what they do on the other. */
export interface Play {
  title?: string;
  text?: Rich;
  dials: Dial[];
  /** Runs on every change, so keep it quick. `out` keeps the same labels in the same order whatever the values. */
  work(v: Record<string, number>): { out: Readout[]; chart?: ChartSpec; table?: Extract<Block, { type: 'table' }>; /** One sentence on what just happened. */ say?: Rich };
  /** Something to make happen before going on: "Get the return above 20% without touching the price." */
  goal?: { text: Rich; done(v: Record<string, number>): boolean; hint?: Rich; after?: Rich };
}

export type LessonStep =
  | { type: 'text'; text: Rich }
  | { type: 'show'; text?: Rich; block: Block; after?: Rich }
  /** One of the four explains, or two of them talk. */
  | { type: 'scene'; lines: { who: CastId; text: Rich }[] }
  /** Something to answer before going on. Give a function to get fresh numbers each time. */
  | { type: 'try'; task: Draft | ((rng: Rng) => Draft) }
  | { type: 'play'; play: Play }
  /** The same thing worked out slowly, one line revealed at a time. */
  | { type: 'walk'; title: string; lines: { say: Rich; math?: string; show?: Block }[] }
  /** The one or two sentences to keep. */
  | { type: 'keep'; text: Rich };

export interface Lesson {
  /** One lesson per skill, so the skill's id is the lesson's id. */
  id: SkillId;
  /** What it answers, as a person would ask it: "Why does growing eat cash?" */
  title: string;
  /** One sentence under the title. */
  blurb: string;
  minutes: number;
  steps: LessonStep[];
}
