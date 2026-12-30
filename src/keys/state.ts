/** What somebody has learned on the keyboard: the missions they have done, and a card for each of the quick keys. */
import { award, done, finish, kit, remember } from '~/core/app';
import { review, dueAt, type Card, type Grade } from '~/core/memory';
import { now } from '~/core/time';
import type { CommandId } from '~/sheet/ui/commands';
import { missions, type Mission } from './missions';
import { knows, QUICK } from './quick';

export const cards = kit.shelf<Card>('keys');

/** The share of the shortest way in the best try: 1 when no key was wasted. Undefined when it has not been done. */
export const bestOf = (id: string): number | undefined => done.one(`mission:${id}`)?.best;
/** The first one after this that has not been done, going round to the start. */
export function nextMission(after?: string): Mission | null {
  const i = missions.findIndex((m) => m.id === after);
  return [...missions.slice(i + 1), ...missions.slice(0, i + 1)].find((m) => m.id !== after && bestOf(m.id) === undefined) ?? null;
}
/** The one below it on the page, done or not. */
export const following = (id: string): Mission | null => missions[missions.findIndex((m) => m.id === id) + 1] ?? null;

/** Counts a mission as done. It is practice for working in Excel, and a full mark takes no more than half as many keys again as the shortest way. The long way round is still right. */
export function finishMission(m: Mission, o: { presses: number; par: number; ms: number; shown: boolean }): void {
  const spare = o.par / Math.max(o.par, o.presses);
  finish('mission', m.id, { score: spare, ms: o.ms });
  remember({ ex: { item: `k:${m.id}`, skills: [m.chapter === 'look' ? 'desk.format' : 'desk.excel'], level: m.chapter === 'whole' ? 2 : 1 }, verdict: { score: o.shown ? 0.4 : spare >= 0.66 ? 1 : 0.8, right: !o.shown }, ms: o.ms, hints: o.shown ? 1 : 0, where: 'sheet' });
  if (missions.every((x) => bestOf(x.id) !== undefined)) award('keys:missions', { shape: 'wedge', title: 'Without the mouse', line: `${missions.length} missions on the keyboard`, note: 'Excel', tint: 1, seed: 7, from: 'keys' });
}

/** What the finished missions have taught. These come first in a round. */
export const met = (): Set<string> => new Set(missions.filter((m) => bestOf(m.id) !== undefined).flatMap((m) => m.keys));
export function answered(id: CommandId, grade: Grade): void { cards.put(id, review(cards.one(id), grade, now())); }
export function finishRound(right: number, asked: number, ms: number): void {
  const score = asked ? right / asked : 0;
  finish('shortcut', 'round', { score, ms });
  remember({ ex: { item: 'k:round', skills: ['desk.excel'], level: 1 }, verdict: { score, right: score >= 0.8 }, ms, where: 'sheet' });
}
export interface Count { known: number; due: number; all: number }
export function counted(at = now()): Count {
  const list = QUICK.map((id) => cards.one(id));
  return { known: list.filter((c) => knows(c, at)).length, due: list.filter((c) => c && dueAt(c) <= at).length, all: QUICK.length };
}
