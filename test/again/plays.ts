/** Plays a deal with fixed moves, and keeps what every row of the last page was worked out from: the sentence, and the two plays it compares. */
import { text as plain } from '~/core/rich';
import { judgments, playOut } from '~/deals/engine/judge';
import type { Compared, Fell, Spec, State, Step } from '~/deals/engine/model';
import { stepsOf } from '~/deals/engine/run';
import type { Move, Outcome } from '~/deals/types';

export interface Seen { scene: string; say: string; x: Compared | Fell; lost: boolean }
let log: Seen[] | null = null;
const wrapped = new WeakSet<Step>();
/** Scenes whose other choices are left out of the comparison, because they take long and are not asked about. */
export const LONG = new Set(['buyers.list', 'bids.invite', 'call.addbacks', 'pitch.number', 'papers.snag', 'meet.found', 'meet.asked', 'buyers.pace', 'papers.report', 'buyers.renew', 'pitch.table', 'meet.window', 'meet.talker']);
let short = true;
export function wrap(spec: Spec): void {
  for (const step of stepsOf(spec)) {
    if (wrapped.has(step)) continue;
    wrapped.add(step);
    const { because, lost, tries } = step;
    if (because) step.because = (x) => { const say = because(x); log?.push({ scene: step.id, say: plain(say), x, lost: false }); return say; };
    if (lost) step.lost = (x, other) => { const say = lost(x, other); log?.push({ scene: step.id, say: plain(say), x, lost: true }); return say; };
    if (tries) step.tries = (s) => (short && LONG.has(step.id) ? [] : tries(s));
  }
}
export function end(spec: Spec, fixed: ReadonlyMap<string, Move>, full = false): { s: State; rows: Outcome['judgments']; seen: Seen[]; moves: Move[] } {
  wrap(spec); short = !full;
  const play = playOut(spec, fixed);
  log = [];
  const rows = judgments(spec, play.moves, play), seen = log;
  log = null;
  return { s: play.s, rows, seen, moves: play.moves };
}
export type Fate = 'bought' | 'could not finish' | 'left after a no' | 'left when asked again' | 'switched' | 'other';
export function fate(s: State | undefined, id: string): Fate {
  const x = s?.suits.find((y) => y.id === id), why = String(x?.why ?? '');
  if (!s || !x) return 'other';
  if (/^It could not finish/.test(why)) return 'could not finish';
  if (/The answer was no, so it left/.test(why)) return 'left after a no';
  if (/When it was asked again, it left/.test(why)) return 'left when asked again';
  if (/went back to somebody else/.test(why)) return 'switched';
  return s.over === 'sold' && s.chosen?.id === id ? 'bought' : 'other';
}
/** What a sentence says of a buyer that did not happen like that. */
export function lies(spec: Spec, e: Seen): string[] {
  const out: string[] = [], { at, mine } = e.x, theirs = e.x.theirs, who = spec.client.short, t = e.say, move = e.x.move;
  const say = (ok: boolean, what: string): void => { if (!ok) out.push(what); };
  for (const b of at.suits) {
    const n = b.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), has = (re: string): RegExpExecArray | null => new RegExp(re).exec(t), named = (x: string): string | undefined => at.suits.find((y) => y.name === x)?.id;
    let m: RegExpExecArray | null;
    if (has(`${n} left when ${who} said no to its price`)) say(fate(mine, b.id) === 'left after a no', `says ${b.id} left after a no, and it ${fate(mine, b.id)}`);
    if (has(`${n} fell through`)) say(fate(mine, b.id) === 'could not finish', `says ${b.id} fell through, and it ${fate(mine, b.id)}`);
    if (has(`${n} could not finish`)) say(fate(mine, b.id) === 'could not finish', `says ${b.id} could not finish, and it ${fate(mine, b.id)}`);
    if ((m = has(`${n} would have left when ${who} said no to its price, and it would have ended with (.+?) after all, for less`))) { say(fate(theirs, b.id) === 'left after a no', `says ${b.id} would have left after a no, and it ${fate(theirs, b.id)}`); say(fate(theirs, named(m[1]) ?? '') === 'bought', `says it would have ended with ${named(m[1])}, and that one ${fate(theirs, named(m[1]) ?? '')}; sale ${theirs?.over}`); }
    if ((m = has(`${n} could not have finished, and it would have ended with (.+?) after all, for less`))) { say(fate(theirs, b.id) === 'could not finish', `says ${b.id} could not have finished, and it ${fate(theirs, b.id)}`); say(fate(theirs, named(m[1]) ?? '') === 'bought', `says it would have ended with ${named(m[1])}, and that one ${fate(theirs, named(m[1]) ?? '')}; sale ${theirs?.over}`); }
    if ((m = has(`${n} would have left ${who} with \\$[\\d.]+m more(, even though it could not have finished|, even though it would have left after a no)?`))) {
      const f = fate(theirs, b.id), want = !m[1] ? 'bought' : /finished/.test(m[1]) ? 'could not finish' : 'left after a no';
      say(f === want, `says ${b.id} would have brought more${m[1] ?? ''}, and it ${f}, the company went to ${theirs?.over === 'sold' ? theirs.chosen?.id : 'nobody'}`);
    }
    if (has(`${n} would have paid about`)) say(fate(theirs, b.id) === 'bought', `says ${b.id} would have paid more, and it ${fate(theirs, b.id)}, the company went to ${theirs?.over === 'sold' ? theirs.chosen?.id : 'nobody'}`);
    const chosen = `b${mine.notes.chosen}`;
    if (has(`did not follow (?:it|you),? and chose ${n}`)) say(chosen === b.id, `says ${who} chose ${b.id}, and it was ${chosen} (advised ${move.picks?.[0]})`);
    if (has(`what ${n} would do with the company`)) say(fate(mine, b.id) === 'bought', `tells what ${b.id} would do with the company, and it ${fate(mine, b.id)}`);
    if (has(`would have ended in a sale, to ${n} for`)) say(fate(theirs, b.id) === 'bought', `says a sale to ${b.id}, and it ${fate(theirs, b.id)}`);
    if (has(`${n} had planned to be done by day \\d+, and it was done after`)) say(fate(mine, b.id) !== 'could not finish', `says ${b.id} was done, and it ${fate(mine, b.id)}`);
    if (has(`${n} had planned to be done by day .*had the company to itself for \\d+ days in the end`)) say(fate(mine, b.id) !== 'could not finish', `says ${b.id} had it to itself to the end, and it ${fate(mine, b.id)}`);
    if (has(`(?:You left out|You did not call) ${n}\\. It would have ended up with the company`)) say(fate(theirs, b.id) === 'bought', `says ${b.id} would have ended up with it, and it ${fate(theirs, b.id)}`);
    if (has(`${n} (?:met the managers|was on the list), and in the end it got the company`)) say(fate(mine, b.id) === 'bought', `says ${b.id} got the company, and it ${fate(mine, b.id)}`);
    if (has(`${n} says a number once\\. Asked again, it left`)) say(fate(mine, b.id) === 'left when asked again', `says ${b.id} left when asked again, and it ${fate(mine, b.id)}`);
    if (has(`${n} says a number once\\. It asked for what was true and nothing on top, and a no ended it`)) say(fate(mine, b.id) === 'left after a no', `says a no ended it for ${b.id}, and it ${fate(mine, b.id)}`);
    if (has(`${n} dropped out (?:on the way|before the final bids)`)) say(/dropped out/.test(String(mine.suits.find((x) => x.id === b.id)?.why ?? '')), `says ${b.id} dropped out, and it ${fate(mine, b.id)}: ${mine.suits.find((x) => x.id === b.id)?.why}`);
    if (has(`the deal went to ${n}`)) say(theirs?.chosen?.id === b.id && theirs.over === 'sold', `says the deal went to ${b.id}, and it ${fate(theirs, b.id)}`);
  }
  if (new RegExp(`${who} did not follow you\\.`).test(t)) say(`b${mine.notes.chosen}` === move.picks?.[0], `says ${who} did not follow, and names nobody, though ${who} chose b${mine.notes.chosen} and not ${move.picks?.[0]}`);
  return out;
}
export const moved = (x: Record<string, string>): Map<string, Move> => new Map(Object.entries(x).filter(([, p]) => p).map(([scene, p]) => [scene, { scene, picks: p.split('+') }]));
