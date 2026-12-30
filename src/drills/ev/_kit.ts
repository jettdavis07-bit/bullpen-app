/** What the enterprise value drills share: an event as a sentence, a change in words, the walk up to enterprise value as one line of math, and shares sold or bought back away from the market price. */
import type { Step, Trap } from '~/core/exercise';
import { list } from '~/core/fmt';
import { CLAIMS, type ClaimId, type Claims, type Move, type MoveKind } from '~/finance/bridge';
import type { Values } from '~/finance/events/kit';
import { $ } from '~/finance/events/words';
import { plus } from '~/finance/tvm';
import { step, trap } from '../kit';

export { $, pct } from '~/finance/events/words';
export { about, plus, sh, times } from '~/finance/tvm';

const IDS = Object.keys(CLAIMS) as ClaimId[];

/** What the company does, without the question that the engine puts after it. */
export const event = (m: MoveKind, v: Values): string => m.ask(v).replace(/ (?:What happens to enterprise value|Walk me through what happens|Does enterprise value change|What does that do to equity value)[^]*$/, '');
/** The same from the verb on, so that it can follow a company's name: "borrows $100m and leaves the cash in the bank." Only for events that start with "A company". */
export const deed = (m: MoveKind, v: Values): string => event(m, v).replace(/^A company /, '');

/** "Equity value falls by $100m", "Cash does not change". */
export const goes = (what: string, x: number): string => `${what} ${x > 0 ? `goes up by ${$(x)}` : x < 0 ? `goes down by ${$(-x)}` : 'does not change'}`;

/** From equity value up to enterprise value in one line: "$900m + $200m - $100m = $1,000m". It works for changes as well. */
export function walkUp(equity: number, claims: Claims): string {
  const parts = IDS.filter((id) => claims[id]).map((id) => CLAIMS[id].sign * claims[id]!);
  return `${plus([equity, ...parts])} = ${$([equity, ...parts].reduce((a, b) => a + b, 0))}`;
}
/** What moves between the two values: "debt goes up by $100m and cash goes up by $100m". Empty when nothing does. */
export const between = (r: Move): string => list(IDS.filter((id) => r.items[id]).map((id) => goes(CLAIMS[id].word, r.items[id]!)));

/** The mistakes the engine knows for one of the two values, as traps. `from` turns a change into the new balance. */
export const slipTraps = (m: MoveKind, v: Values, line: 'ev' | 'equity', from = 0): Trap[] => m.slips(v).filter((s) => s.line === line).map((s) => trap(from + s.value, s.note));

/** The worked answer to any event: shareholders first, then what moves in between, then the business. */
export function moveSteps(r: Move): Step[] {
  const ids = IDS.filter((id) => r.items[id]);
  return [
    step(`**Equity value.** ${r.why.equity}`),
    ...ids.map((id) => step(`**${CLAIMS[id].name}.** ${r.why[id]}`)),
    step(`**Enterprise value.** ${r.why.ev}${ids.length ? '' : ' Nothing in between moves, so it changes by as much as equity value does.'}`, ids.length ? walkUp(r.equity, r.items) : undefined),
    step(r.practice),
  ];
}

/** New shares sold at a price below the market, or old ones bought back above it (a minus amount). The engine only trades at the market price. */
export function shareDeal(equity: number, shares: number, amount: number, price: number): { equity: number; shares: number; price: number } {
  const after = equity + amount, count = shares + amount / price;
  return { equity: after, shares: count, price: after / count };
}
