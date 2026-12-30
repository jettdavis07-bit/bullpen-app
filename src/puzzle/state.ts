/** Which puzzle belongs to which day, and how far somebody got with it. One day has one puzzle, the same one however often it is opened. */
import { finish, kit, remember } from '~/core/app';
import { hash, newSeed } from '~/core/rng';
import type { SkillId } from '~/core/skills';
import { addDays, daysBetween, isDay, now, today, type Day } from '~/core/time';

export type PuzzleKind = 'who' | 'foot' | 'fill';
export interface KindInfo { title: string; about: string; skills: [SkillId, ...SkillId[]]; minutes: number }
export const KINDS: Record<PuzzleKind, KindInfo> = {
  who: { title: 'Which business is this?', about: 'Six companies, and lines from the books of one of them. Say which as soon as you can.', skills: ['val.sectors', 'acct.is'], minutes: 2 },
  foot: { title: 'One of these numbers is wrong', about: 'The table should add up across and down. Find the number that does not belong, and say what it should be.', skills: ['math.mult', 'desk.format'], minutes: 2 },
  fill: { title: 'Fill in the statements', about: 'Eight numbers are missing. All of them follow from the rest, some only once you have another.', skills: ['acct.link'], minutes: 4 },
};
/** Monday to Sunday. */
const WEEK: readonly PuzzleKind[] = ['who', 'foot', 'fill', 'who', 'foot', 'fill', 'who'];
const MONDAY: Day = '2026-01-05';
/** The first day that has one, so the list of earlier puzzles has a beginning. */
export const FIRST: Day = '2026-12-28';
export const kindOn = (day: Day): PuzzleKind => WEEK[((daysBetween(MONDAY, day) % 7) + 7) % 7];
export const seedOn = (day: Day): number => hash(`puzzle ${day}`);

/** What is kept of one puzzle: enough to draw it again exactly as it was left. */
export interface Kept {
  kind: PuzzleKind;
  seed: number;
  /** Wrong guesses so far: a company, a cell like "2:3", or nothing for the statements. */
  wrong: (string | number)[];
  /** Lines on the page, wrong corrections, or hints asked for. */
  count: number;
  /** Numbers typed in. */
  typed: Record<string, string>;
  /** The wrong number has been found and only its correction is missing. */
  found?: boolean;
  ms: number;
  score?: number;
  doneAt?: number;
}
export const kept = kit.shelf<Kept>('puzzles');

/** The one extra puzzle that is open besides the daily ones. */
export const MORE = 'more';
export const idFor = (arg: string | undefined): string => (arg === MORE ? MORE : arg && isDay(arg) && arg >= FIRST && arg <= today() ? arg : today());

export function open(id: string): Kept {
  const was = kept.one(id);
  if (was) return was;
  const kind = id === MORE ? 'who' : kindOn(id);
  return { kind, seed: id === MORE ? newSeed() : seedOn(id), wrong: [], count: kind === 'who' ? 2 : 0, typed: {}, ms: 0 };
}
/** Puts a fresh extra one on the table. */
export function another(kind: PuzzleKind): void { kept.put(MORE, { kind, seed: newSeed(), wrong: [], count: kind === 'who' ? 2 : 0, typed: {}, ms: 0 }); }

export const isDaily = (id: string): boolean => id !== MORE;
/** Keeps the score, counts it as practice for its skills, and closes the puzzle. */
export function close(id: string, k: Kept, score: number): void {
  if (k.doneAt) return;
  kept.put(id, { ...k, score, doneAt: now() });
  if (isDaily(id)) finish('puzzle', id, { score, ms: k.ms });
  remember({ ex: { item: `p:${k.kind}`, skills: [...KINDS[k.kind].skills], level: 2 }, seed: k.seed, verdict: { score, right: score >= 0.8 }, ms: k.ms, where: 'puzzle' });
}

/** The days before `day` that have a puzzle, newest first. */
export const earlier = (day: Day, count: number): Day[] => Array.from({ length: count }, (_, i) => addDays(day, -1 - i)).filter((d) => d >= FIRST);
