/** What has been done: weeks with answers in them, and things finished. Weeks with nothing are not here at all. */
import type { Done, DoneKind } from '~/core/app';
import type { Attempt } from '~/core/mastery';
import { weekOf, type Day } from '~/core/time';
import { dayAt } from './stand';

export interface Week { from: Day; minutes: number; answers: number; right: number }
/** Newest first. A question left open over lunch counts as ten minutes at most, the same as everywhere else. */
export function weeks(attempts: readonly Attempt[]): Week[] {
  const by = new Map<Day, Week>(), start = new Map<Day, Day>();
  for (const a of attempts) {
    const day = dayAt(a.at);
    let from = start.get(day);
    if (!from) start.set(day, (from = weekOf(day)));
    const w = by.get(from) ?? { from, minutes: 0, answers: 0, right: 0 };
    w.minutes += Math.min(a.ms, 600_000) / 60_000; w.answers++; w.right += a.right ? 1 : 0;
    by.set(from, w);
  }
  return [...by.values()].sort((a, b) => (a.from < b.from ? 1 : -1));
}

export interface Did { kind: DoneKind; /** "3 lessons" needs both. */ one: string; more: string; n: number; last: number; /** The id of the last one, without its kind. */ lastId: string; best?: number }
const NAMES: Partial<Record<DoneKind, [one: string, more: string]>> = { lesson: ['lesson', 'lessons'], sheet: ['model', 'models'], interview: ['interview', 'interviews'], deal: ['deal', 'deals'], lab: ['lab', 'labs'], mission: ['keyboard mission', 'keyboard missions'], puzzle: ['puzzle', 'puzzles'], shortcut: ['round of quick keys', 'rounds of quick keys'] };
/** Interviews and deals count every time they were done. A lesson read twice is still one lesson. */
const EACH = new Set<DoneKind>(['interview', 'deal', 'shortcut']);
export function did(done: readonly (Done & { id: string })[]): Did[] {
  return (Object.keys(NAMES) as DoneKind[]).flatMap((kind) => {
    const xs = done.filter((d) => d.kind === kind);
    if (!xs.length) return [];
    const last = xs.reduce((a, b) => (b.at > a.at ? b : a)), best = xs.flatMap((x) => x.best ?? x.score ?? []);
    return [{ kind, one: NAMES[kind]![0], more: NAMES[kind]![1], n: EACH.has(kind) ? xs.reduce((a, x) => a + Math.max(1, x.times), 0) : xs.length, last: last.at, lastId: last.id.slice(kind.length + 1), ...(best.length ? { best: Math.max(...best) } : {}) }];
  });
}
