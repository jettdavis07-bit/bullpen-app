/** Opening a deal where it was left, making a move, and writing down how it ended. The engine works the deal out again from the moves every time, so nothing here knows any finance. */
import { award, done, finish, toys, type Toy } from '~/core/app';
import type { Draft } from '~/core/exercise';
import { hash } from '~/core/rng';
import { now } from '~/core/time';
import { engine } from './open';
import { allKept, keep, keptOf, savedAt, standing, type Came, type Kept } from './shelf';
import type { Deal, Mandate, Move, Scene, StageId } from './types';

// ------------------------------------------------------------------------------------------------ which deal

/** A deal that nobody wrote by hand has its number in the address, "#deal-new-k3x9", so it opens the same everywhere. */
export const newSlug = (seed: number): string => `new-${(seed >>> 0).toString(36)}`;
export function mandateFor(slug: string): Mandate | null {
  const own = engine.mandates.find((m) => m.id === slug);
  if (own) return own;
  const made = /^new-([0-9a-z]{1,7})$/.exec(slug);
  if (!made) return null;
  try { return engine.fresh(parseInt(made[1], 36) >>> 0); } catch { return null; }
}
/** The deals made up on the spot that somebody has begun, the last one touched first. */
export const madeUp = (): { slug: string; mandate: Mandate }[] => allKept().filter((x) => x.slug.startsWith('new-') && x.kept.moves.length + (x.kept.ended ? 1 : 0) > 0).sort((a, b) => b.kept.at - a.kept.at).flatMap(({ slug }) => { const mandate = mandateFor(slug); return mandate ? [{ slug, mandate }] : []; });
/** The one to point at: whatever is open, else the first that has not been done. `on` says that it has been begun. */
export function nextDeal(after?: string): { slug: string; mandate: Mandate; on: boolean } | null {
  const all = [...engine.mandates.map((mandate) => ({ slug: mandate.id, mandate })), ...madeUp()].filter((x) => x.slug !== after), open = all.filter((x) => standing(x.slug).state === 'started').sort((a, b) => keptOf(b.slug)!.at - keptOf(a.slug)!.at);
  const one = open[0] ?? all.find((x) => standing(x.slug).state === 'new');
  return one ? { ...one, on: one === open[0] } : null;
}

// ------------------------------------------------------------------------------------------------ opening it

export interface Open { slug: string; mandate: Mandate; deal: Deal; kept: Kept; /** The mandate has changed since, and this is as far as the old moves still go. */ cut: boolean; /** When the copy that is open here was saved. */ stamp: number }
/** Has it been saved since by somebody else than this page: on another device, or in another tab? */
export const wentOn = (o: Open): boolean => savedAt(o.slug) !== o.stamp;
/** Plays as many of these moves as still work. A mandate that has been rewritten may stop early, or trip over a move it no longer knows. */
function playOn(m: Mandate, moves: readonly Move[]): Deal | null {
  for (let n = moves.length; n >= 0; n--) try { return engine.play(m, moves.slice(0, n)); } catch { /* one move fewer */ }
  return null;
}
export function openDeal(slug: string): Open | null {
  const mandate = mandateFor(slug);
  if (!mandate) return null;
  const was = keptOf(slug), moves = was && was.seed === mandate.seed ? was.moves : [], deal = playOn(mandate, moves);
  if (!deal) return null;
  const fits = deal.past.map((p) => p.move), cut = !!was && was.moves.length > fits.length, blank: Kept = { moves: [], read: 0, seed: mandate.seed, at: 0, ms: 0, stage: 'call', day: deal.day };
  const kept: Kept = !was ? blank : cut ? { ...blank, moves: fits, read: fits.length, ms: was.ms, ...(was.top ? { top: was.top } : {}) } : { ...was, moves: fits };
  return { slug, mandate, deal, kept: { ...kept, ...where(deal, kept.read) }, cut, stamp: savedAt(slug) };
}

/** What is on the page: a decision that was just made with what it changed, the scene that is next, or the end. */
export interface Shown { scene: Scene; n: number; /** Set once it has been decided. */ past?: Deal['past'][number] }
export function shown(deal: Deal, read: number): Shown | null {
  const p = deal.past[read];
  return p ? { scene: p.scene, n: read, past: p } : deal.scene ? { scene: deal.scene, n: deal.past.length } : null;
}
function where(deal: Deal, read: number): { stage: StageId; day: number } { const s = shown(deal, read)?.scene ?? deal.past.at(-1)?.scene; return { stage: s?.stage ?? 'call', day: s?.day ?? deal.day }; }
/** Nothing was said and nothing changed, so there is nothing to stop for. A question stays, because its marks are on the page. */
const quiet = (p: Deal['past'][number]): boolean => p.scene.ask.kind !== 'task' && !p.after.length && !p.effects.length;

/** The deal after one more move, or null when the engine did not take it. */
export function move(o: Open, m: Move): Open | null {
  const moves = [...o.kept.moves, m], deal = engine.play(o.mandate, moves);
  if (deal.past.length !== moves.length) return null;
  const read = quiet(deal.past[moves.length - 1]) ? moves.length : moves.length - 1;
  return settle({ ...o, deal, cut: false, kept: { ...o.kept, moves, read, ...where(deal, read) } });
}
export const goOn = (o: Open): Open => { const read = Math.min(o.deal.past.length, o.kept.read + 1); return settle({ ...o, cut: false, kept: { ...o.kept, read, ...where(o.deal, read) } }); };

// ------------------------------------------------------------------------------------------------ the end

export const isOver = (o: Open): boolean => !o.deal.scene && o.kept.read >= o.deal.past.length;
export const cameOf = (deal: Deal): Came | null => { const x = deal.outcome; return x ? { sold: x.sold, ...(x.buyer ? { buyer: x.buyer } : {}), price: x.price, toOwner: x.toOwner, best: x.best.toOwner, days: x.days, at: now() } : null; };
/** How much of the best possible sale this was, from 0 to 1. */
export const shareOf = (c: Pick<Came, 'sold' | 'toOwner' | 'best'>): number => (c.sold && c.best > 0 ? Math.max(0, Math.min(1, c.toOwner / c.best)) : 0);
/** Idle minutes on one page do not count as work. */
const LONGEST = 5 * 60_000;

/** Saves it. The first time a run reaches its end, that also goes on the record, and a sale puts a block of glass on the shelf. */
function settle(o: Open): Open {
  const t = now(), k: Kept = { ...o.kept, at: t, ms: o.kept.ms + (o.kept.at ? Math.min(LONGEST, Math.max(0, t - o.kept.at)) : 0) }, came = isOver(o) ? cameOf(o.deal) : null;
  if (came && JSON.stringify(k.ended?.moves) !== JSON.stringify(k.moves)) {
    const { moves: _, ...last } = k.ended ?? { moves: [] };
    if (k.ended) k.before = last as Came; else delete k.before;
    k.ended = { ...came, moves: k.moves };
    record(o, k, came);
    if (!k.top || came.toOwner > k.top.toOwner) k.top = came;
  }
  if (came) delete k.branch;
  keep(o.slug, k);
  return { ...o, kept: k, stamp: savedAt(o.slug) };
}
function record(o: Open, k: Kept, came: Came): void {
  const score = shareOf(came), key = `deal:${o.slug}`, was = done.one(key), toy = `deal:${o.slug}`;
  // Going back to one judgment is the same deal seen again, so it can raise the best score but is not one more deal done.
  if (k.branch && was) done.patch(key, { score, best: Math.max(was.best ?? 0, score) }); else finish('deal', o.slug, { score, ms: k.ms });
  if (!came.sold) return;
  if (!award(toy, glassFor(o.deal)) && k.top && came.toOwner > k.top.toOwner) toys.patch(toy, { line: glassFor(o.deal).line });
}
const SHAPES: readonly Toy['shape'][] = ['block', 'arch', 'wedge', 'hex'];
/** Words are broken after thirteen letters in a block, and it holds three lines of them. A longer name goes on a plate, which has one long line. */
const fitsBlock = (name: string): boolean => { let lines = 1, room = 0; for (const w of name.split(' ')) { if (w.length > 13) return false; if (room && room + 1 + w.length > 13) { lines++; room = w.length; } else room += (room ? 1 : 0) + w.length; } return lines <= 3; };
export function glassFor(d: Deal): Omit<Toy, 'at'> {
  const h = hash(d.company.id);
  return { shape: fitsBlock(d.company.name) ? SHAPES[h % SHAPES.length] : 'plate', title: d.company.name, line: d.outcome?.line ?? '', note: 'Advisor to the seller', tint: h % 4, seed: h % 97, from: 'deal' };
}

// ------------------------------------------------------------------------------------------------ playing on from a judgment

/** Back to one scene, with everything before it as it was. How it ended stays until another end takes its place. */
export function backTo(o: Open, scene: string): Open {
  const n = o.deal.past.findIndex((p) => p.scene.id === scene), moves = o.kept.moves.slice(0, Math.max(0, n)), deal = engine.play(o.mandate, moves);
  return settle({ ...o, deal, cut: false, kept: { ...o.kept, moves, read: moves.length, branch: true, ...where(deal, moves.length) } });
}
/** How much the owner trusted the bank before anything had happened. */
export const trustAtFirst = (o: Open): number => engine.play(o.mandate, []).trust;
export function startOver(o: Open): Open {
  const deal = engine.play(o.mandate, []), { branch: _, ...k } = o.kept;
  return settle({ ...o, deal, cut: false, kept: { ...k, moves: [], read: 0, ms: 0, ...where(deal, 0) } });
}
/** Back to how it ended, for somebody who went back to a judgment and thought better of it. */
export function toTheEnd(o: Open): Open {
  const moves = o.kept.ended?.moves ?? o.kept.moves, deal = engine.play(o.mandate, moves), { branch: _, ...k } = o.kept;
  return settle({ ...o, deal, cut: false, kept: { ...k, moves, read: moves.length, ...where(deal, moves.length) } });
}
/** What they did in a scene the last time through, and the question it asked. Only while there is a last time that is not this one. */
export interface Before { move: Move; task?: Draft }
export function lastTime(o: Open): (scene: Scene) => Before | undefined {
  const old = o.kept.ended?.moves;
  if (!old || isOver(o)) return () => undefined;
  // Without its last move the deal has not ended, and the engine does not work out what everything was worth.
  let past: Deal['past'] = [];
  try { past = engine.play(o.mandate, old.slice(0, -1)).past; } catch { /* then nothing is known about it */ }
  const by = new Map(past.map((p) => [p.scene.id, { move: p.move, ...(p.scene.ask.kind === 'task' ? { task: p.scene.ask.task } : {}) }]));
  return (s) => by.get(s.id) ?? (old.at(-1)?.scene === s.id ? { move: old.at(-1)! } : undefined);
}
export const sameTask = (a: Draft | undefined, b: Draft): boolean => !!a && JSON.stringify(a) === JSON.stringify(b);
