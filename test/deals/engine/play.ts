/** Plays deals for the tests: at random, sensibly, or with a few moves fixed. */
import { Rng } from '~/core/rng';
import { engine } from '~/deals/engine';
import type { Spec, State } from '~/deals/engine/model';
import { run, sceneOf, type Chooser } from '~/deals/engine/run';
import type { Ask, Deal, Mandate, Move, Scene } from '~/deals/types';

export const MANDATES = engine.mandates;
export const byId = (id: string): Mandate => { const m = MANDATES.find((x) => x.id === id); if (!m) throw new Error(`no mandate ${id}`); return m; };

/** Any move that the screen would allow. */
export function anyMove(scene: Scene, rng: Rng): Move {
  const a: Ask = scene.ask;
  if (a.kind === 'read') return { scene: scene.id };
  if (a.kind === 'task') return { scene: scene.id, score: rng.pick([1, 1, 1, 0.5, 0]) };
  if (a.kind === 'choose') { const free = a.options.filter((o) => !o.shut), n = rng.int(a.min, Math.min(a.max, free.length)); return { scene: scene.id, picks: rng.shuffle([...free]).slice(0, n).map((o) => o.id) }; }
  for (let i = 0; i < 200; i++) {
    const values = Object.fromEntries(a.dials.map((d) => [d.id, Math.min(d.max, d.min + Math.round(rng.float(0, 1) * ((d.max - d.min) / d.step)) * d.step)]));
    if (!a.work(values).stop) return { scene: scene.id, values };
  }
  return { scene: scene.id, values: Object.fromEntries(a.dials.map((d) => [d.id, d.value])) };
}

/** Goes through a deal once, deciding at random, and then hands the moves to the engine as the screen would. */
export function playRandom(m: Mandate, seed: number): { deal: Deal; moves: Move[] } {
  const rng = new Rng(seed), moves: Move[] = [];
  run(m as Spec, (step, s) => { const move = anyMove(sceneOf(step, s), rng); moves.push(move); return move; }, { quiet: false });
  const deal = engine.play(m, moves);
  if (deal.scene) throw new Error(`It stopped at ${deal.scene.id} after ${moves.length} moves.`);
  return { deal, moves };
}

/** Plays with some moves fixed, right numbers, and chance for the rest. `look` sees each scene and the state in front of it. */
export function through(spec: Spec, seed: number, fixed: Record<string, string[] | ((s: State) => string[])>, look: (scene: Scene, s: State) => void, moves: Move[] = []): State {
  const rng = new Rng(seed), choose: Chooser = (step, s) => {
    const scene = sceneOf(step, s), set = fixed[step.id], move: Move = anyMove(scene, rng);
    look(scene, s);
    if (scene.ask.kind === 'task') move.score = 1;
    const made: Move = set ? { scene: step.id, picks: typeof set === 'function' ? set(s) : set } : move;
    moves.push(made);
    return made;
  };
  return run(spec, choose, { quiet: false }).s;
}
