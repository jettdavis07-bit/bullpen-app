/**
 * What each choice was worth. Nothing here guesses: every judgment is swapped for each of the others that were open, the rest of the deal is played again with the
 * same moves and the same luck, and the two endings are compared. A later move that no longer fits is replaced by what a sensible person would do there.
 */
import { roundTo } from '~/core/num';
import type { Move, Outcome } from '../types';
import { saved, type Compared, type Spec, type State, type Step } from './model';
import { has } from './money';
import { copy, fits, run, stepsOf, type Chooser, type Fork } from './run';

export interface Play { s: State; moves: Move[]; money: number }
type Moves = ReadonlyMap<string, Move>;

const usualOf = (step: Step, s: State): Move => s.spec.usual?.[step.id]?.(s) ?? step.usual?.(s) ?? { scene: step.id, score: 1 };
/** The person’s own move where it still fits, and a sensible one where it does not. */
const chooser = (moves: Moves, made: Move[]): Chooser => (step, s) => {
  const mine = moves.get(step.id), move = mine && fits(step, s, mine) ? mine : usualOf(step, s);
  made.push(move);
  return move;
};
export const mapped = (moves: readonly Move[]): Map<string, Move> => new Map(moves.map((m) => [m.scene, m]));

/** Plays the whole deal. */
export function playOut(spec: Spec, moves: Moves): Play {
  const made: Move[] = [], { s } = run(spec, chooser(moves, made));
  return { s, moves: made, money: has(s) };
}
/** Plays on from one judgment with another move there. What came before is not played again. */
function branch(spec: Spec, moves: Moves, fork: Fork, move: Move): Play {
  const made: Move[] = [], { s } = run(spec, chooser(moves, made), { from: { fork, move } });
  return { s, moves: [move, ...made], money: has(s) };
}
const key = (m: Move): string => (m.picks ? [...m.picks].sort().join(' ') : JSON.stringify(m.values));
const better = (a: Play, b: Play): boolean => a.money > b.money + 1e-9 || (Math.abs(a.money - b.money) <= 1e-9 && a.s.day < b.s.day - 1e-9);

/** Every judgment of a deal, with the state in front of it. */
function forks(spec: Spec, moves: Moves): Fork[] {
  const out: Fork[] = [];
  run(spec, chooser(moves, []), { look: (step, s, i) => { if (step.tries) out.push({ s: copy(s), i, step }); } });
  return out;
}

/** The best other choice in one scene, with everything else played the same. */
function bestOther(spec: Spec, moves: Moves, fork: Fork): { move: Move; play: Play } | null {
  const mine = moves.get(fork.step.id), was = mine && key(mine);
  let best: { move: Move; play: Play } | null = null;
  for (const move of fork.step.tries!(fork.s)) {
    if (key(move) === was || !fits(fork.step, fork.s, move)) continue;
    const play = branch(spec, moves, fork, move);
    if (!best || better(play, best.play)) best = { move, play };
  }
  return best;
}

/** Climbs from where it starts, one judgment at a time, until no single change helps. */
function climb(spec: Spec, from: readonly Move[]): Play {
  let now = playOut(spec, mapped(from)), moves = mapped(now.moves), all = forks(spec, moves);
  for (let round = 0; round < 6; round++) {
    const before = now;
    for (const { id } of stepsOf(spec)) {
      const fork = all.find((x) => x.step.id === id), other = fork && bestOther(spec, moves, fork);
      if (!fork || !other || !better(other.play, now)) continue;
      const early = now.moves.slice(0, now.moves.findIndex((m) => m.scene === id));
      now = { ...other.play, moves: [...early, ...other.play.moves] }; moves = mapped(now.moves); all = forks(spec, moves);
    }
    if (!better(now, before)) break;
  }
  return now;
}

const best = new Map<string, Play>();
/** The best this deal can bring, found by climbing from several starting points: what a sensible person does, and each way of handling the largest questions. */
export function bestOf(spec: Spec): Play {
  const id = `${spec.id}|${spec.seed}`, found = best.get(id);
  if (found) return found;
  const starts = [[], ...spec.starts?.() ?? []] as Move[][], top = starts.map((x) => climb(spec, x)).reduce((a, b) => (better(b, a) ? b : a));
  best.set(id, top);
  return top;
}

export function judgments(spec: Spec, moves: readonly Move[], mine: Play): Outcome['judgments'] {
  const all = mapped(moves), rows: Outcome['judgments'] = [];
  for (const fork of forks(spec, all)) {
    const { step, s } = fork, move = all.get(step.id);
    if (!move) continue;
    const other = bestOther(spec, all, fork), money = other ? roundTo(other.play.money - mine.money, 1) : 0, days = other ? Math.round(other.play.s.day - mine.s.day) : 0;
    const pair: Compared | null = other && { at: s, move, other: other.move, mine: mine.s, theirs: other.play.s, money, days };
    rows.push({
      scene: step.id, stage: step.stage, title: step.title, did: step.did?.(s, move) ?? '', instead: other && (money || days) ? step.instead?.(s, other.move) ?? null : null, money, days,
      say: pair ? (step.tells ? null : saved(pair)) ?? step.because?.(pair) ?? '' : 'There was nothing else to do here.',
    });
  }
  return rows;
}
export const playMoves = (spec: Spec, moves: readonly Move[]): Play => playOut(spec, mapped(moves));
