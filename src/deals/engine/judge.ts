/**
 * What each choice was worth. Nothing here guesses: every judgment is swapped for each of the others that were open, the rest of the deal is played again with the
 * same luck, and the two endings are compared. The person’s own later moves stay for as long as they fit and nobody new is there to choose from. From the first
 * scene where that is not so, a sensible person plays on, and then on both sides, so that a later mistake is never charged to an earlier choice.
 */
import { roundTo } from '~/core/num';
import type { Move, Outcome } from '../types';
import { saved, type Compared, type Spec, type State, type Step } from './model';
import { has } from './money';
import { copy, fits, run, stepsOf, type Chooser, type Fork } from './run';

export interface Play { s: State; moves: Move[]; money: number; /** The first later scene that was not played as the person had played it. */ turned?: string }
type Moves = ReadonlyMap<string, Move>;
/** What the person could choose from in each scene. */
type Seen = ReadonlyMap<string, ReadonlySet<string>>;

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
/** Plays on from one judgment with another move there. What came before is not played again. With `seen`, a sensible person takes over where the person’s own moves were made in front of another choice. */
function branch(spec: Spec, moves: Moves, fork: Fork, move: Move, seen?: Seen): Play {
  const made: Move[] = [], own = chooser(moves, made);
  let turned: string | undefined;
  const choose: Chooser = (step, s) => {
    if (seen && !turned && step.choice) {
      const mine = moves.get(step.id), had = seen.get(step.id);
      if (!mine || !fits(step, s, mine) || (had && step.choice(s).ids.some((id) => !had.has(id)))) turned = step.id;
    }
    if (!turned) return own(step, s);
    const usual = usualOf(step, s);
    made.push(usual);
    return usual;
  };
  const { s } = run(spec, choose, { from: { fork, move } });
  return { s, moves: [move, ...made], money: has(s), ...(turned ? { turned } : {}) };
}
const key = (m: Move): string => (m.picks ? [...m.picks].sort().join(' ') : JSON.stringify(m.values));
const better = (a: Pick<Play, 's' | 'money'>, b: Pick<Play, 's' | 'money'>): boolean => a.money > b.money + 1e-9 || (Math.abs(a.money - b.money) <= 1e-9 && a.s.day < b.s.day - 1e-9);

/** Every judgment of a deal, with the state in front of it, and what was open in each scene. */
function forks(spec: Spec, moves: Moves): { all: Fork[]; seen: Seen } {
  const all: Fork[] = [], seen = new Map<string, Set<string>>();
  run(spec, chooser(moves, []), { look: (step, s, i) => { if (step.choice) seen.set(step.id, new Set(step.choice(s).ids)); if (step.tries) all.push({ s: copy(s), i, step }); } });
  return { all, seen };
}

/** For a verdict, and not for the search: whose moves are played on, what is left out on the other side, and what the sale brought. */
interface Verdict { seen: Seen; less(p: Play): number; sold: number }
interface Other { move: Move; play: Play; s: State; money: number }
/** The best other choice in one scene, with everything else played the same. In a verdict, a way that sells nothing is never better than a sale: the company the owner keeps is worth something, but there would have been no deal. */
function bestOther(spec: Spec, moves: Moves, fork: Fork, verdict?: Verdict): Other | null {
  const mine = moves.get(fork.step.id), was = mine && key(mine);
  let best: Other | null = null;
  for (const move of fork.step.tries!(fork.s)) {
    if (key(move) === was || !fits(fork.step, fork.s, move)) continue;
    const play = branch(spec, moves, fork, move, verdict?.seen), other: Other = { move, play, s: play.s, money: play.money - (verdict?.less(play) ?? 0) };
    if (verdict && play.s.over === 'unsold' && other.money > verdict.sold) continue;
    if (!best || better(other, best)) best = other;
  }
  return best;
}

/** Climbs from where it starts, one judgment at a time, until no single change helps. */
function climb(spec: Spec, from: readonly Move[]): Play {
  let now = playOut(spec, mapped(from)), moves = mapped(now.moves), all = forks(spec, moves).all;
  for (let round = 0; round < 6; round++) {
    const before = now;
    for (const { id } of stepsOf(spec)) {
      const fork = all.find((x) => x.step.id === id), other = fork && bestOther(spec, moves, fork);
      if (!fork || !other || !better(other, now)) continue;
      const early = now.moves.slice(0, now.moves.findIndex((m) => m.scene === id));
      now = { ...other.play, moves: [...early, ...other.play.moves] }; moves = mapped(now.moves); all = forks(spec, moves).all;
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
  const all = mapped(moves), rows: Outcome['judgments'] = [], { all: places, seen } = forks(spec, all), order = stepsOf(spec).map((x) => x.id), after = new Map<string, number>();
  /** What the person’s own play would have gained with a sensible person playing on from the same scene. */
  const less = ({ turned }: Play): number => {
    if (!turned) return 0;
    if (!after.has(turned)) { const from = order.indexOf(turned); after.set(turned, playOut(spec, new Map([...all].filter(([id]) => order.indexOf(id) < from))).money - mine.money); }
    return after.get(turned)!;
  };
  const verdict: Verdict = { seen, less, sold: mine.s.over === 'unsold' ? Infinity : mine.money };
  for (const fork of places) {
    const { step, s } = fork, move = all.get(step.id);
    if (!move) continue;
    const other = bestOther(spec, all, fork, verdict), money = other ? roundTo(other.money - mine.money, 1) : 0, days = other ? Math.round(other.s.day - mine.s.day) : 0;
    const pair: Compared | null = other && { at: s, move, other: other.move, mine: mine.s, theirs: other.s, money, days };
    rows.push({
      scene: step.id, stage: step.stage, title: step.title, did: step.did?.(s, move) ?? '', instead: other && (money || days) ? step.instead?.(s, other.move) ?? null : null, money, days,
      say: pair ? (step.tells ? null : saved(pair)) ?? step.because?.(pair) ?? '' : 'Nothing else would have brought more.',
    });
  }
  return rows;
}
export const playMoves = (spec: Spec, moves: readonly Move[]): Play => playOut(spec, mapped(moves));
