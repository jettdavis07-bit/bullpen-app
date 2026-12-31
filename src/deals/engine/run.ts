/** Takes a deal from the first call as far as its moves go. The same moves always give the same deal, because it starts from nothing every time. */
import { clamp, roundTo } from '~/core/num';
import type { Bidder, Deal, Move, Scene } from '../types';
import { begin } from './base';
import { clone, effect, type Bid, type Spec, type State, type Step } from './model';
import { STEPS } from './stages';

/** What one wrong number in front of an owner costs, and one right one brings. */
const WRONG = 5;
const RIGHT = 1;
/** Below this the owner takes the company off the market. */
export const LOST = 15;

const known = new Map<string, readonly Step[]>();
/** The scenes of a mandate in order: the usual ones without those it skips, and its own in between. */
export function stepsOf(spec: Spec): readonly Step[] {
  const found = known.get(spec.id);
  if (found) return found;
  const steps = STEPS.filter((x) => !spec.skip?.includes(x.id)).flatMap((x) => [...(spec.more ?? []).filter((m) => m.before === x.id).map((m) => m.step), x]);
  known.set(spec.id, steps);
  return steps;
}

/** Whether a move can be made in this scene as it is now. */
export function fits(step: Step, s: State, m: Move): boolean {
  if (m.scene !== step.id) return false;
  if (step.choice) {
    const { ids, min, max } = step.choice(s), picks = m.picks ?? [];
    return picks.length >= min && picks.length <= max && new Set(picks).size === picks.length && picks.every((p) => ids.includes(p));
  }
  const ask = step.usual ? step.ask(s) : null;
  if (ask?.kind === 'set') {
    const v = m.values;
    return !!v && ask.dials.every((d) => Number.isFinite(v[d.id]) && v[d.id] >= d.min - 1e-9 && v[d.id] <= d.max + 1e-9) && !ask.work(v).stop;
  }
  return true;
}
export const isTask = (step: Step): boolean => !step.usual;

/** Does a move: marks a task, or lets a judgment do what it does. */
function make(step: Step, s: State, m: Move): void {
  if (m.score !== undefined && isTask(step)) {
    const score = clamp(Number.isFinite(m.score) ? m.score : 0, 0, 1);
    s.marks = { right: s.marks.right + (score >= 0.999 ? 1 : 0), of: s.marks.of + 1 };
    if (m.shown) effect(s, 'trust', -1, () => 'Dana stayed late to redo the numbers before anything went out.');
    else if (score >= 0.999) effect(s, 'trust', RIGHT, () => 'The numbers were right the first time.');
    else { const lost = roundTo((1 - score) * WRONG, 1); s.notes.wrong = (s.notes.wrong ?? 0) + lost; effect(s, 'trust', -lost, () => 'A wrong number was on the page before Dana caught it.'); }
  }
  step.then(s, m);
  if (s.trust < LOST && !s.over) {
    s.over = 'unsold';
    s.end = `${s.spec.client.short} no longer believed what the bank said, and took the company off the market.`;
  }
}

export type Chooser = (step: Step, s: State) => Move | null;
export interface Past { scene: Scene | null; move: Move; step: Step; after: State['after']; effects: State['effects'] }

/** A state of its own, so that one branch of a deal cannot touch another. */
export function copy(s: State): State {
  const suits = s.suits.map(clone), same = (x: State['chosen']): State['chosen'] => (x ? suits.find((y) => y.id === x.id) ?? null : null);
  return { ...s, suits, chosen: same(s.chosen), second: same(s.second), bid: s.bid && { ...s.bid }, notes: { ...s.notes }, after: [], effects: [] };
}
/** A place in a deal from which it can be played on: the state in front of a judgment, and where that judgment stands in the order. */
export interface Fork { s: State; i: number; step: Step }

/** Plays until the deal is over or nobody has a move. `look` is called with the state before every move. With `from`, it starts in the middle, with the given move. */
export function run(spec: Spec, choose: Chooser, { quiet = true, look, from }: { quiet?: boolean; look?: (step: Step, s: State, i: number) => void; from?: { fork: Fork; move: Move } } = {}): { s: State; at: Step | null; past: Past[] } {
  const s = from ? copy(from.fork.s) : begin(spec, quiet), past: Past[] = [], steps = stepsOf(spec);
  if (from) { make(from.fork.step, s, from.move); s.after = []; s.effects = []; }
  for (let i = from ? from.fork.i + 1 : 0; i < steps.length; i++) {
    const step = steps[i];
    if (s.over) break;
    if (step.when && !step.when(s)) continue;
    // What happens on the way belongs to the move before it.
    step.arrive?.(s);
    if (past.length) { const p = past[past.length - 1]; p.after = [...p.after, ...s.after]; p.effects = [...p.effects, ...s.effects]; s.after = []; s.effects = []; }
    if (s.over) break;
    look?.(step, s, i);
    const move = choose(step, s);
    if (!move || !fits(step, s, move)) return { s, at: step, past };
    const scene = quiet ? null : sceneOf(step, s);
    make(step, s, move);
    past.push({ scene, move, step, after: s.after, effects: s.effects });
    s.after = []; s.effects = [];
  }
  return { s, at: null, past };
}

export function sceneOf(step: Step, s: State): Scene {
  return { id: step.id, stage: step.stage, title: step.title, day: Math.round(s.day), lines: step.lines(s), papers: step.papers?.(s) ?? [], ask: step.ask(s) };
}

const shown = (b: Bid | undefined): { low: number; high: number } | undefined => (b ? { low: b.low ?? b.headline, high: b.headline } : undefined);
export const biddersOf = (s: State): Bidder[] => s.suits.map((x) => ({ id: x.id, name: x.name, kind: x.kind, what: x.what, state: x.state, ...(shown(s.chosen?.id === x.id && s.bid ? s.bid : x.last ?? x.first) ? { bid: shown(s.chosen?.id === x.id && s.bid ? s.bid : x.last ?? x.first) } : {}), ...(x.why ? { why: x.why } : {}) }));

/** The deal as the screens see it, without its outcome. */
export function dealOf(spec: Spec, moves: readonly Move[]): { deal: Deal; s: State; used: Move[] } {
  let i = 0;
  // The first move that does not fit ends the list: what came after it belonged to another deal.
  const { s, at, past } = run(spec, () => moves[i++] ?? null, { quiet: false }), { client } = spec;
  const deal: Deal = {
    mandate: spec, company: s.base.company, client: { name: client.name, role: client.role, wants: client.wants, owners: client.who }, shown: s.shown, day: Math.round(s.day), scene: at ? sceneOf(at, s) : null,
    past: past.map((p) => ({ scene: p.scene!, move: p.move, after: p.after, effects: p.effects })), trust: Math.round(s.trust), secret: s.secret, bidders: biddersOf(s), ...(s.told ? { told: s.told } : {}),
  };
  return { deal, s, used: past.map((p) => p.move) };
}
