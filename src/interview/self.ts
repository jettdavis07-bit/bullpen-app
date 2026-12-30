/** Marking yourself, where there was no Claude to do it: which answers are still open, and what ticking the points does to them. */
import { nothingThere, selfMarks, turnScore } from './marks';
import type { Line, Turn } from './types';

/** Words, or a stretch of talking with nothing listening. "I do not know" already counts as nothing. */
const real = (l: Line): boolean => l.by === 'you' && (l.text ? !nothingThere(l.text) : !!l.ms);
/** The questions nobody has marked yet, by their place in the interview. */
export const unmarked = (turns: readonly Turn[]): number[] => turns.flatMap((t, i) => (t.score == null && t.lines.some(real) ? [i] : []));
/** Puts down what the person says they covered. The first real answer carries the marks, so a hint that came before it still counts. */
export function markMyself(t: Turn, hit: string[]): Turn {
  const at = t.lines.findIndex(real), done: Turn = { ...t, lines: t.lines.map((l, i) => (i === at ? { ...l, marks: selfMarks(t.item, hit) } : l)) };
  return { ...done, score: turnScore(done) };
}
