/** The session under way: what is left, what was answered, and picking it up again after closing the page. */
import { catalog, dates, kit, me, mind, nextDate, remember } from '~/core/app';
import type { Outcome } from '~/core/app';
import type { Readiness, Where } from '~/core/mastery';
import { readiness } from '~/core/mastery';
import { plan, type Planned, type Why } from '~/core/planner';
import { newSeed } from '~/core/rng';
import { go } from '~/core/router';
import type { SkillId, TopicId } from '~/core/skills';
import { daysBetween, now, today } from '~/core/time';
import type { Ask } from './library';

export interface Line extends Ask { why: Why; /** Set once answered. */ score?: number; right?: boolean; ms?: number }
export interface Run {
  id: string;
  title: string;
  lines: Line[];
  at: number;
  where: Where;
  /** The first-ever session, which sets a starting point. */
  look?: boolean;
  /** Where to go afterwards. */
  back?: string;
  /** Readiness when it started, so the end can say what changed. */
  before?: number;
}
const saved = kit.record<{ run: Run | null }>('run', { run: null });
/** Watch with useSource. */
export const running = { get: (): Run | null => saved.get().run, on: saved.on };
export const setRun = (r: Run | null): void => saved.set({ run: r });

export const ready = (): Readiness => readiness(mind(), me.get().also);
const daysLeft = (): number | undefined => { const d = nextDate(['interview']); return d ? daysBetween(today(), d.day) : undefined; };

/** What a session would hold right now. The same seed gives the same plan, so the first screen can say what is coming. */
export function preview(o: { minutes?: number; only?: { skill?: SkillId; topic?: TopicId }; seed: number; skip?: ReadonlySet<string> }): Planned[] {
  const m = me.get();
  return plan({ minutes: o.minutes ?? m.minutes, mind: mind(), catalog: catalog(), now: now(), seed: o.seed, also: m.also, only: o.only, daysLeft: daysLeft(), skip: o.skip, silent: m.silent, start: m.start });
}
const lineOf = (p: Planned): Line => ({ item: p.item.item, seed: p.seed, quick: p.quick, why: p.why });

/** Plans a session and opens it. */
export function startSession(o: { minutes?: number; only?: { skill?: SkillId; topic?: TopicId }; title?: string; seed?: number; back?: string; look?: boolean; skip?: ReadonlySet<string> } = {}): boolean {
  const xs = preview({ minutes: o.minutes, only: o.only, seed: o.seed ?? newSeed(), skip: o.skip });
  if (!xs.length) return false;
  begin({ title: o.title ?? 'Warm-up', lines: xs.map(lineOf), back: o.back, look: o.look });
  return true;
}
/** Opens a session with exactly these questions. */
export function begin(o: { title: string; lines: Line[]; back?: string; look?: boolean; where?: Where }): void {
  setRun({ id: newSeed().toString(36), at: now(), where: o.where ?? 'session', title: o.title, lines: o.lines, back: o.back, look: o.look, before: ready().expect });
  go('session');
}
export const pick = (item: string, o: { quick?: boolean; seed?: number } = {}): Line => ({ item, seed: o.seed ?? newSeed(), quick: o.quick, why: 'pick' });

/** Only a picked three-question drill can be resumed from its level button. */
export function unfinishedDrill(r: Run | null): string | undefined {
  if (!r?.back?.startsWith('skill-') || r.lines.length !== 3 || !r.lines.some(l => l.score == null)) return;
  const item = r.lines[0].item;
  if (item.startsWith('d:') && r.lines.every(l => l.why === 'pick' && l.item === item)) return item;
}

/** Writes down one answer. Returns a way to take it back. */
export function answered(r: Run, i: number, o: Omit<Outcome, 'where' | 'seed'>): () => void {
  const undo = remember({ ...o, seed: r.lines[i].seed, where: r.where });
  setRun({ ...r, lines: r.lines.map((l, j) => (j === i ? { ...l, score: o.verdict.score, right: o.verdict.right, ms: o.ms } : l)) });
  return undo;
}
export { dates };
