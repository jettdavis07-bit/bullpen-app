/**
 * Answers to a camera, the way many banks begin: a question appears, half a minute to think, a minute and a half to answer, and nobody on the other side.
 * This file holds the set of questions, the two countdowns and what a refused camera means. It never touches the camera itself.
 */
import { kit } from '~/core/app';
import type { Drill } from '~/core/exercise';
import { Rng } from '~/core/rng';
import { topicOf } from '~/core/skills';
import { answered } from './flow';
import type { Reading } from './reply';
import type { Answer } from './room';
import type { Pool } from './script';
import type { Item, Slot, Tape, Turn } from './types';

export interface Rules {
  /** How many questions, 3 to 5. */
  count: 3 | 4 | 5;
  /** Seconds to answer. */
  answer: 90 | 120;
  /** How often each answer may be done again. */
  again: 0 | 1;
}
export const THINK = 30;
export const RULES: Rules = { count: 3, answer: 90, again: 1 };

/** What a bank usually puts in one of these: you and your reasons, stories, and a little finance. Longer sets add to the end. */
const ORDER: Record<Rules['count'], Slot[]> = { 3: ['why', 'story', 'tech'], 4: ['open', 'story', 'tech', 'story'], 5: ['open', 'why', 'story', 'tech', 'story'] };

/** Some questions need somebody in the room, or a page on the table. */
const NEEDS_A_ROOM = /next person|\bon here\b|thanks for calling|\bthis room\b|in front of (you|us|me)/i;
/** Whether it can be read off a screen in half a minute and answered in one go: no sums, no brain teasers, nothing long and nothing hard. */
export const suits = (i: Item): boolean => !i.seed && i.level < 3 && !NEEDS_A_ROOM.test(i.ask) && (i.slot !== 'tech' || (i.ask.split(/\s+/).length <= 32 && topicOf(i.skills[0]) !== 'math'));

/** Picks the questions once, so that a page that reloads in the middle carries on with the same ones. A part the bank does not have is filled with a story. */
export function pickSet(pool: Pool, count: Rules['count'], seed: number, recent: readonly string[] = []): Item[] {
  const rng = new Rng(seed).fork('camera'), out: Item[] = [], old = new Set(recent);
  // Nothing twice, and no two of the same kind.
  const fits = (i: Item): boolean => suits(i) && !out.some((o) => o.id === i.id || (!!i.theme && o.theme === i.theme) || (i.slot === 'tech' && o.slot === 'tech' && topicOf(i.skills[0]) === topicOf(o.skills[0])));
  const take = (slot: Slot): Item | null => {
    const all = slot === 'bye' ? [] : pool[slot].filter(fits).filter((i) => slot !== 'story' || !!i.theme);
    return all.length ? rng.weighted(all, (i) => i.asks ** 1.6 * (old.has(i.id) ? 0.1 : 1)) : null;
  };
  for (const slot of ORDER[count]) { const i = take(slot) ?? take('story'); if (i) out.push({ ...i, lead: '' }); }
  return out;
}

// ------------------------------------------------------------------------------------------------ where someone is in a set

export type Step = 'ready' | 'think' | 'answer' | 'after' | 'marking' | 'over';
/** Kept on every step, because allowing the camera for the first time makes the page load again. */
export interface CameraRun {
  tape: Tape;
  items: Item[];
  rules: Rules;
  /** The question they are on. */
  at: number;
  step: Step;
  /** How often this answer has been done again. */
  redone: number;
  /** They asked for the camera. After a reload it is started again on the next press. */
  camera: boolean;
  /** The question was on the screen before the page went away. */
  asking?: boolean;
}
export const cameraRun = kit.record<{ run: CameraRun | null }>('camera', { run: null });

/** What came back from storage, if it can still be used. Someone who left in the middle of an answer starts that question's thinking time again. */
export function readRun(x: CameraRun | null): CameraRun | null {
  if (!x || !Array.isArray(x.items) || !x.items.length || !x.tape || !Array.isArray(x.tape.turns) || typeof x.at !== 'number' || x.at < 0 || x.at >= x.items.length || !x.rules) return null;
  return x.step === 'over' ? null : x;
}

export const begun = (tape: Tape, items: Item[], rules: Rules): CameraRun => ({ tape, items, rules, at: 0, step: 'ready', redone: 0, camera: false });
export const toThink = (r: CameraRun): CameraRun => ({ ...r, step: 'think' });
export const toAnswer = (r: CameraRun): CameraRun => ({ ...r, step: 'answer' });
export const mayRedo = (r: CameraRun): boolean => r.step === 'after' && r.redone < r.rules.again;
/** Puts the answer down. Doing it again replaces it: only the last one is seen, as in the real thing. */
export function putAnswer(r: CameraRun, a: Answer, seconds: number): CameraRun {
  const item = r.items[r.at], said = a.text.trim(), turn: Turn = { item, score: null, seconds: Math.round(seconds), lines: [{ by: 'them', as: 'ask', text: item.ask }, { by: 'you', as: 'answer', text: said, ms: Math.round(a.ms), ...(a.spoken ? { spoken: true } : {}) }] };
  const turns = [...r.tape.turns.slice(0, r.at), turn];
  return { ...r, step: 'after', tape: { ...r.tape, turns, clock: turns.reduce((n, t) => n + t.seconds, 0) } };
}
/** The same question once more, from the thinking. */
export const redo = (r: CameraRun): CameraRun => (mayRedo(r) ? { ...r, step: 'think', redone: r.redone + 1 } : r);
/** On to the next question, or to the marking after the last. */
export const goOn = (r: CameraRun): CameraRun => (r.at + 1 < r.items.length ? { ...r, at: r.at + 1, step: 'think', redone: 0 } : { ...r, step: 'marking' });

/** Marks one answer from Claude’s reading of it, or leaves it for the person when there is none. */
export function markTurn(t: Turn, r: Reading | null, drills: readonly Drill[] = []): Turn {
  const line = t.lines.find((l) => l.by === 'you');
  return line ? answered({ ...t, lines: t.lines.filter((l) => l !== line) }, line, r, drills) : t;
}

// ------------------------------------------------------------------------------------------------ the two countdowns

/** Whole seconds left of `of`, having started at `from`. */
export const left = (from: number, of: number, now: number): number => Math.max(0, Math.ceil(of - (now - from) / 1000));
/** When to say something for someone who cannot see the clock. */
export const worthSaying = (seconds: number, of: number): string => (seconds === of ? '' : seconds === 60 ? 'One minute left' : seconds === 30 && of > 30 ? '30 seconds left' : seconds === 10 ? '10 seconds left' : seconds === 0 ? 'Time' : '');

// ------------------------------------------------------------------------------------------------ the camera

export type Trouble = 'refused' | 'missing' | 'busy';
/** What went wrong, from the name the browser gives it. No error at all means the browser has no camera to offer. */
export function troubleOf(e?: unknown): Trouble {
  const name = (e as { name?: string } | undefined)?.name ?? '';
  return /^(NotAllowedError|PermissionDeniedError|SecurityError)$/.test(name) ? 'refused' : /^(NotReadableError|TrackStartError|AbortError)$/.test(name) ? 'busy' : 'missing';
}
/** One plain line, and nothing else stops. */
export const TROUBLE: Record<Trouble, string> = {
  refused: 'The camera is not allowed on this page, so this goes on without it.',
  missing: 'There is no camera to use here, so this goes on without it.',
  busy: 'Something else is using the camera, so this goes on without it.',
};
/** What the recorder can write that this same browser can play back. Safari writes mp4, the others webm. */
export function recordAs(can: (type: string) => boolean): string { return ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(can) ?? ''; }

// ------------------------------------------------------------------------------------------------ the recordings

/** Addresses of what was recorded, by question. In this page's memory and nowhere else: a new page starts without them. */
const kept = new Map<string, Map<number, string>>();
export function keepClip(tape: string, at: number, url: string): void {
  const m = kept.get(tape) ?? new Map<number, string>(), old = m.get(at);
  if (old) URL.revokeObjectURL(old);
  m.set(at, url); kept.set(tape, m);
}
export const clipsOf = (tape: string): ReadonlyMap<number, string> => kept.get(tape) ?? new Map();
export function dropClips(): void { for (const m of kept.values()) for (const u of m.values()) URL.revokeObjectURL(u); kept.clear(); }
