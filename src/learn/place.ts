/**
 * How far someone has got in a lesson, and how to find the spot again after closing the page.
 * Lessons get edited while people are halfway through them, so a place is kept as what the steps said, never as a bare number.
 */
import type { Lesson, LessonStep } from '~/core/lesson';
import { hash, Rng } from '~/core/rng';

type Steps = Lesson['steps'];

/** One time through a lesson. */
export interface Visit {
  /** The furthest step on the page. The first one is 0. */
  at: number;
  /** Chooses the numbers in the questions, so they are the same ones when the page is opened again. */
  seed: number;
  /** Questions answered this time through. */
  answered: readonly number[];
  /** Opened again after it was finished, with everything on the page. */
  whole: boolean;
}

/** What is kept between visits: a mark for every step reached so far, the last one being where they stopped. */
export interface Bookmark { steps: string[]; answered: number[]; seed: number; /** When, in milliseconds. */ at: number }

/** A few letters that stay the same for as long as the step says the same thing. */
export function markOf(s: LessonStep): string {
  const said = (): unknown => {
    switch (s.type) {
      case 'text': case 'keep': return s.text;
      case 'show': return [s.text, s.block, s.after];
      case 'scene': return s.lines;
      case 'walk': return [s.title, s.lines.map((l) => l.say)];
      case 'try': { const t = taskFor(s, new Rng('mark')); return [t.kind, t.prompt]; }
      case 'play': return [s.play.title, s.play.text, s.play.goal?.text, s.play.dials.map((d) => d.id)];
    }
  };
  return hash(JSON.stringify([s.type, said()])).toString(36);
}
export const taskFor = (s: Extract<LessonStep, { type: 'try' }>, rng: Rng) => (typeof s.task === 'function' ? s.task(rng) : s.task);

export const begin = (seed: number): Visit => ({ at: 0, seed, answered: [], whole: false });

/** Where a lesson opens: at the bookmark if there is one, with everything showing if it was finished, or at the start. */
export function openAt(steps: Steps, saved: Bookmark | undefined, finished: boolean, seed: number): Visit {
  if (saved && Array.isArray(saved.steps) && saved.steps.length) return find(steps, saved);
  return finished ? { at: steps.length - 1, seed, answered: [], whole: true } : begin(seed);
}

function find(steps: Steps, saved: Bookmark): Visit {
  const marks = steps.map(markOf), last = saved.steps.length - 1;
  // The step they stopped at, wherever it is now. If it is gone or reworded, the one after the last step they saw that is still here.
  let at = marks.indexOf(saved.steps[last]);
  for (let i = last - 1; at < 0 && i >= 0; i--) { const j = marks.indexOf(saved.steps[i]); if (j >= 0) at = j + 1; }
  // Opening a lesson never finishes it: the last step is only reached by moving on to it.
  at = Math.max(0, Math.min(at, steps.length - 2));
  const answered = (saved.answered ?? []).map((i) => marks.indexOf(saved.steps[i])).filter((i) => i >= 0);
  return { at, seed: saved.seed, answered, whole: false };
}

export const bookmark = (steps: Steps, v: Visit, at: number): Bookmark => ({ steps: steps.slice(0, v.at + 1).map(markOf), answered: [...v.answered], seed: v.seed, at });

export const atEnd = (steps: Steps, v: Visit): boolean => v.at >= steps.length - 1;
export const moveOn = (steps: Steps, v: Visit): Visit => (atEnd(steps, v) ? v : { ...v, at: v.at + 1 });
export const answer = (v: Visit, step: number): Visit => (v.answered.includes(step) ? v : { ...v, answered: [...v.answered, step] });

/** The name an answer is remembered under. Steps are counted from 1, as they are on the page. */
export const itemFor = (l: Pick<Lesson, 'id'>, step: number): string => `l:${l.id}:${step + 1}`;
