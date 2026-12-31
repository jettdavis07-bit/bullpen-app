/**
 * What a model to build is made of. The spreadsheet engine works it out and marks it, `src/content/models` holds the models and `src/models` draws the screens.
 * A lab is guided and has blanks to fill in. A test is what an interviewer hands over, with a clock. A fix is somebody else's model with mistakes in it.
 */
import type { BookData, Check, Ref } from '~/sheet/engine';
import type { CastId, Level, Rich } from './exercise';
import type { Rng } from './rng';
import type { SkillId } from './skills';

export type ModelKind = 'lab' | 'test' | 'fix';

/** One thing to do in a lab. They come one after another, and the grid goes to the first cell of each. */
export interface ModelStep {
  /** What to do and why, in one to three sentences. */
  say: Rich;
  /** The cells it fills in. */
  cells: Ref[];
  /** From a nudge to nearly there. Two is usually right. The formula itself is not a hint: the screen can show that by itself. */
  hints: Rich[];
  /** Shown once the cells are right: what to notice in the numbers. */
  after?: Rich;
}

/** One mistake somebody put in on purpose. */
export interface Planted {
  at: Ref;
  /** What it was before, as it would be typed. */
  was: string;
  /** What is wrong and what it did to the answer, once it has been found. */
  say: Rich;
  /** Without giving it away: where to look, or what looks odd. */
  hint: Rich;
}

/** One version of a model, with its own numbers. */
export interface ModelRun {
  /** The finished model. */
  key: BookData;
  /** What the person opens. */
  start: BookData;
  /** What gets marked. For a test from an empty page these are the answer cells only, at the same place in both. */
  checks: Check[];
  /** For a lab. Between them they cover every blank. */
  steps?: ModelStep[];
  /** For a fix. */
  planted?: Planted[];
  /** A test where the person builds their own layout below the answers, so grading only compares shared cells. */
  free?: boolean;
  /** The one number the model is there to find, in a sentence: "The buyer earns 21.4% a year." */
  answer: Rich;
}

export interface ModelTask {
  /** "dcf.five-years": the topic it belongs to, a dot, a short name. Never change one once it is out: people's work is kept under it. */
  id: string;
  kind: ModelKind;
  title: string;
  /** One sentence on what gets built. */
  blurb: string;
  skills: [SkillId, ...SkillId[]];
  level: Level;
  /** About how long a lab or a fix takes. For a test, the time an interviewer gives. */
  minutes: number;
  from: CastId;
  /** What that person writes when they hand it over, in 30 to 120 words. For a test, everything somebody needs to know to start. */
  note: Rich;
  /** Fresh numbers from `rng`: the same seed gives the same model. */
  make(rng: Rng): ModelRun;
  /** Once it is finished: how to talk about it in an interview, in 40 to 95 words. */
  say: Rich;
}
