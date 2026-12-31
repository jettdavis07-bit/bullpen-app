/** What is kept of each deal, and how somebody stands with it. Without the engine, so that any page can show it. */
import { kit } from '~/core/app';
import type { SkillId } from '~/core/skills';
import type { Json } from '~/core/store';
import { dealList } from '~/generated/catalog';
import { STAGES, type Move, type StageId } from './types';

/** What came of a deal once. */
export interface Came { sold: boolean; buyer?: string; price: number; toOwner: number; /** What the owner could have had at best. */ best: number; days: number; at: number }

export interface Kept {
  /** Everything that was decided, in order. The deal is worked out from this again every time. */
  moves: Move[];
  /** How many of them have been followed to what they changed. One less than there are moves while that is still on the page. */
  read: number;
  /** The mandate's own number. When it differs, the mandate is about another company now and the old moves mean nothing. */
  seed: number;
  at: number;
  ms: number;
  stage: StageId;
  day: number;
  /** Begun in the middle of a deal that had ended, to see what another choice would have done. */
  branch?: boolean;
  /** How it ended last, so that going back to a judgment loses nothing. */
  ended?: Came & { moves: Move[] };
  /** How it ended the time before, to compare with. */
  before?: Came;
  /** The most an owner has had from it. */
  top?: Came;
}
const shelf = kit.shelf<Kept>('deals');
export const deals = { get: shelf.get, on: shelf.on };

const words = (x: unknown): x is string => typeof x === 'string';
const number = (x: unknown, or: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : or);
/** Moves as they come out of storage. Whatever does not look like a move ends the list there: the moves after it would hang in the air. */
export function movesFrom(x: unknown): Move[] {
  const out: Move[] = [];
  for (const m of Array.isArray(x) ? (x as unknown[]) : []) {
    const one = m as Partial<Move> | null;
    if (!one || typeof one !== 'object' || !words(one.scene)) break;
    const move: Move = { scene: one.scene };
    if (Array.isArray(one.picks)) move.picks = one.picks.filter(words);
    if (one.values && typeof one.values === 'object') move.values = Object.fromEntries(Object.entries(one.values).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)));
    if (typeof one.score === 'number') move.score = Math.max(0, Math.min(1, number(one.score, 0)));
    out.push(move);
  }
  return out;
}
function cameFrom(x: unknown): Came | undefined {
  const c = x as Partial<Came> | null | undefined;
  return c && typeof c === 'object' && typeof c.toOwner === 'number' ? { sold: !!c.sold, ...(words(c.buyer) ? { buyer: c.buyer } : {}), price: number(c.price, 0), toOwner: number(c.toOwner, 0), best: number(c.best, 0), days: number(c.days, 0), at: number(c.at, 0) } : undefined;
}
/** A saved deal with every field in order, however old it is or whatever happened to it. */
export function read(x: unknown): Kept | null {
  const k = x as Partial<Kept> | null | undefined;
  if (!k || typeof k !== 'object') return null;
  const moves = movesFrom(k.moves), ended = cameFrom(k.ended), before = cameFrom(k.before), top = cameFrom(k.top);
  return {
    moves, read: Math.max(0, Math.min(moves.length, Math.floor(number(k.read, moves.length)))), seed: number(k.seed, 0), at: number(k.at, 0), ms: Math.max(0, number(k.ms, 0)), day: number(k.day, 1),
    stage: STAGES.some((s) => s.id === k.stage) ? k.stage! : 'call', ...(k.branch ? { branch: true } : {}), ...(ended ? { ended: { ...ended, moves: movesFrom(k.ended!.moves) } } : {}), ...(before ? { before } : {}), ...(top ? { top } : {}),
  };
}
export const keptOf = (slug: string): Kept | null => read(shelf.one(slug));
/** Fields that are not there must not be written as `undefined`: the account's storage refuses them. */
export const keep = (slug: string, k: Kept): void => shelf.put(slug, JSON.parse(JSON.stringify(k)) as Kept & Json);
/** When this deal was last saved, here or on another device. */
export const savedAt = (slug: string): number => shelf.time(slug);
export const forget = (slug: string): (() => void) => shelf.remove(slug);
export const allKept = (): { slug: string; kept: Kept }[] => [...shelf.get()].flatMap(([slug, x]) => { const kept = read(x); return kept ? [{ slug, kept }] : []; });

export interface Standing { state: 'new' | 'started' | 'done'; kept: Kept | null; /** Stages behind them, from 0 to 8. */ stages: number }
/** A deal that ended and was opened again in the middle counts as done, and as something to carry on with. */
export function standing(slug: string): Standing {
  const k = keptOf(slug), at = k ? STAGES.findIndex((s) => s.id === k.stage) : 0;
  if (!k || (!k.moves.length && !k.ended)) return { state: 'new', kept: k, stages: 0 };
  const over = !!k.ended && (!k.moves.length || (k.ended.moves.length === k.moves.length && !k.branch));
  return over ? { state: 'done', kept: k, stages: STAGES.length } : { state: 'started', kept: k, stages: Math.max(0, at) };
}

export type Listed = (typeof dealList)[number];
/** The deals in which somebody has to use a skill. */
export const dealsOn = (id: SkillId): Listed[] => dealList.filter((d) => d.teaches.includes(id));
/** The one to point at, for pages that have not loaded the engine: whatever lies open, else the first that has not been done. A deal made up on the spot has no name here. */
export function nextListed(): { slug: string; deal?: Listed; kept: Kept | null; on: boolean } | null {
  const open = allKept().filter((x) => standing(x.slug).state === 'started').sort((a, b) => b.kept.at - a.kept.at)[0];
  if (open) return { slug: open.slug, deal: dealList.find((d) => d.id === open.slug), kept: open.kept, on: true };
  const next = dealList.find((d) => standing(d.id).state === 'new');
  return next ? { slug: next.id, deal: next, kept: null, on: false } : null;
}
