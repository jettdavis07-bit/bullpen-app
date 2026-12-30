/** Short ways to write a lesson. src/content/lessons/acct/link.ts is a finished one; docs/reports/l1.md says how to go about it. */
import type { CastId, Draft, Rich } from '~/core/exercise';
import type { Unit } from '~/core/fmt';
import type { Dial, LessonStep, Play, Readout } from '~/core/lesson';
import type { Rng } from '~/core/rng';

export { $, chain, companyName, fact, facts, field, options, pct, scale, solution, step, trap, x } from '~/drills/kit';
export type { Lesson } from '~/core/lesson';
export type { Block, Draft } from '~/core/exercise';
export type { Rng } from '~/core/rng';

export const text = (words: Rich): LessonStep => ({ type: 'text', text: words });
export const keep = (words: Rich): LessonStep => ({ type: 'keep', text: words });
/** People talking: `scene(['renata', 'Why?'], ['theo', 'Because...'])`. */
export const scene = (...lines: [who: CastId, text: Rich][]): LessonStep => ({ type: 'scene', lines: lines.map(([who, said]) => ({ who, text: said })) });
export const ask = (task: Draft | ((rng: Rng) => Draft)): LessonStep => ({ type: 'try', task });
export const play = (p: Play): LessonStep => ({ type: 'play', play: p });

/** Draws until the numbers come out the way `ok` wants them: `until(rng, (r) => make(r), (x) => whole(x.tax))`. */
export function until<T>(rng: Rng, make: (rng: Rng) => T, ok: (x: T) => boolean): T {
  for (let i = 0; i < 500; i++) { const x = make(rng); if (ok(x)) return x; }
  throw new Error('No draw came out clean in 500 tries. Widen the choices.');
}
export const whole = (...xs: number[]): boolean => xs.every((x) => Math.abs(x - Math.round(x)) < 1e-9);

export const dial = (id: string, label: string, unit: Unit, value: number, [min, max, step]: [min: number, max: number, step: number], decimals?: number): Dial => ({ id, label, unit, value, min, max, step, decimals });
/** One result. In $ millions unless it says otherwise. */
export const out = (label: string, value: number, o: Omit<Partial<Readout>, 'label' | 'value'> = {}): Readout => ({ label, value, unit: 'usdm', ...o });
