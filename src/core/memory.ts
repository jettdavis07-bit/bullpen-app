/**
 * When to show something again. This is FSRS-6, the open scheduler used by Anki, with its published default weights.
 * Each item has a stability (days until recall falls to 90%) and a difficulty from 1 to 10.
 */
import { practiceIndex } from './time';
import { clamp } from './num';

export type Grade = 1 | 2 | 3 | 4; // forgot, hard, good, easy
export interface Card { s: number; d: number; /** Last seen, in ms. */ at: number; seen: number; lapses: number }

const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542] as const;
const DECAY = -W[20], FACTOR = 0.9 ** (1 / DECAY) - 1, DAY = 86_400_000, MAX_DAYS = 36_500, MIN_S = 0.001;

/** The chance of getting it right after `days` days. */
export const recall = (days: number, stability: number): number => (1 + (FACTOR * Math.max(0, days)) / stability) ** DECAY;
export const recallAt = (c: Card, t: number): number => recall((t - c.at) / DAY, c.s);
/** Days until the chance falls to `want`. */
export const interval = (stability: number, want = 0.9): number => clamp((stability * (want ** (1 / DECAY) - 1)) / FACTOR, 0.01, MAX_DAYS);
export const dueAt = (c: Card, want = 0.9): number => c.at + Math.max(interval(c.s, want), 0.5) * DAY;

const firstDifficulty = (g: Grade): number => W[4] - Math.exp((g - 1) * W[5]) + 1;
const nextDifficulty = (d: number, g: Grade): number => clamp(W[7] * firstDifficulty(4) + (1 - W[7]) * (d + (-W[6] * (g - 3) * (10 - d)) / 9), 1, 10);

export function review(c: Card | undefined, g: Grade, at: number): Card {
  if (!c) return { s: Math.max(W[g - 1], 0.1), d: clamp(firstDifficulty(g), 1, 10), at, seen: 1, lapses: g === 1 ? 1 : 0 };
  const days = Math.max(0, practiceIndex(at) - practiceIndex(c.at)), d = nextDifficulty(c.d, g);
  let s: number;
  if (days < 1) {
    // Again on the same day: a small push, never a step back for a right answer.
    const k = c.s ** -W[19] * Math.exp(W[17] * (g - 3 + W[18]));
    s = c.s * (g >= 2 ? Math.max(1, k) : k);
  } else {
    const r = recall(days, c.s);
    if (g === 1) s = Math.min(W[11] * c.d ** -W[12] * ((c.s + 1) ** W[13] - 1) * Math.exp((1 - r) * W[14]), c.s / Math.exp(W[17] * W[18]));
    else s = c.s * (1 + Math.exp(W[8]) * (11 - c.d) * c.s ** -W[9] * (Math.exp((1 - r) * W[10]) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1));
  }
  return { s: clamp(s, MIN_S, MAX_DAYS), d, at, seen: c.seen + 1, lapses: c.lapses + (g === 1 ? 1 : 0) };
}
