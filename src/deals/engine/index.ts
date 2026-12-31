/**
 * The deals. `play` takes a mandate and the moves so far and works the whole deal out again: the scene to show now, what has happened, and at the end what every choice was worth.
 * How buyers behave is in `market.ts`, the money in `money.ts`, the scenes in `stages/`, and each mandate in a file of its own in `mandates/`.
 */
import { $ } from '~/drills/kit';
import { roundTo } from '~/core/num';
import type { Deal, DealEngine, Mandate, Move, Outcome } from '../types';
import { bestOf, judgments, playMoves } from './judge';
import { MANDATES, fresh, specOf } from './mandates';
import { inWords, type Spec, type State } from './model';
import { has, wireOf } from './money';
import { dealOf, LOST } from './run';

/** Renata, at the end: what it came to, and the one thing to do differently. */
function lastWord(s: State, rows: Outcome['judgments'], best: number): string {
  const { short: who, he } = s.spec.client, left = roundTo(best - has(s), 1), kept = !!s.chosen?.keeps, wish = rows.find((r) => r.scene === 'final.pick');
  const costly = rows.filter((r) => r.money > 0.5 && !(kept && r === wish)).sort((a, b) => b.money - a.money)[0], good = rows.filter((r) => r.money < -0.5).sort((a, b) => a.money - b.money)[0], key = rows.filter((r) => r.saves).sort((a, b) => b.money - a.money)[0];
  // Most of what was lost can be numbers, and then no single decision explains the end.
  if (s.over === 'unsold' && s.trust < LOST && (s.notes.wrong ?? 0) >= (s.spec.trust - s.trust) / 2) return `There is no deal. ${s.end} ${s.marks.right ? `${inWords(s.marks.of - s.marks.right, true)} of the ${inWords(s.marks.of)}` : `All ${inWords(s.marks.of)}`} numbers were wrong the first time, and each one took some of that belief with it. Practice those first${key ?? costly ? `, and then look at “${(key ?? costly).title}”` : ''}.`;
  if (s.over === 'unsold') return `There is no deal. ${s.end} ${key ? `If you play one part of it again, make it “${key.title}”.` : 'No single change would have brought a sale worth having, so play it again from the first call.'}`;
  const other = kept ? '' : s.spec.missed?.(s) ?? ` ${who} asked for more than money on the first day, and that part ${he} did not get. ${he.replace(/^./, (c) => c.toUpperCase())} knew what it cost when ${he} signed. Make sure that you do.`;
  if (left <= Math.max(0.5, best * 0.01)) return `${who} got what there was to get, in money. I went through it twice, looking for something to complain about.${other || ' Good.'} Now tell me why it worked, in three sentences, as if I had not been there.`;
  if (kept && wish && wish.money > 0.5 && !costly) return `It closed, and ${who} got what ${he} had asked for on the first day. That cost about ${$(wish.money)}, and ${he} knew it. A choice with a price on it is a good choice. The rest of it you did well.`;
  if (costly) return `It closed, and many of them do not. ${$(left)} stayed on the table, and the largest single piece of it was “${costly.title}”.${good ? ` What you did well was “${good.title}”.` : ''} Look at ${good ? 'both' : 'it again'}, and tell me why.${other}`;
  return `It closed. About ${$(left)} stayed on the table, in small pieces, and no single one of them would have changed much. Those are the hardest to see.${other}`;
}

function outcomeOf(spec: Spec, s: State, moves: readonly Move[]): Outcome {
  const mine = playMoves(spec, moves), top = bestOf(spec), rows = judgments(spec, moves, mine), sold = s.over === 'sold', wire = sold ? wireOf(s) : null, most = Math.max(has(top.s), has(s)), first = has(top.s) >= has(s) ? top.s : s;
  return {
    sold, ...(sold && s.chosen ? { buyer: s.chosen.name } : {}), price: sold ? s.bid!.headline : 0, toOwner: wire?.toOwner ?? 0, wire: wire?.lines ?? [], ...(sold ? {} : { kept: has(s) }), days: Math.round(s.day),
    best: { toOwner: most, price: first.bid?.headline ?? 0, days: Math.round(first.day) }, judgments: rows, numbers: s.marks,
    say: [lastWord(s, rows, most), ...(spec.last ? [spec.last(s)] : [])].join('\n\n'), line: sold ? `${$(Math.round(s.bid!.headline))} sale to ${s.chosen!.name}` : `${s.base.company.name}, not sold`,
  };
}

function play(m: Mandate, moves: readonly Move[]): Deal {
  const spec = specOf(m), { deal, s, used } = dealOf(spec, moves);
  return s.over ? { ...deal, scene: null, outcome: outcomeOf(spec, s, used) } : deal;
}

export const engine: DealEngine = { mandates: MANDATES, fresh, play };
