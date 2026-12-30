/** What the accounting and math drills share on top of `~/drills/kit`: blanks in tables, traps that cannot be mistaken for the right answer, and drawing cards for a sort. */
import { close } from '~/core/check';
import type { Cell, NumberField, Rich, SortTask, Step, Trap, Within } from '~/core/exercise';
import type { Unit } from '~/core/fmt';
import { roundTo } from '~/core/num';
import type { Rng } from '~/core/rng';
import { companyName, step } from '../kit';

export { a } from '~/core/fmt';
export { by } from '~/finance/events/words';

/** A company named after what it does: "Elgin Coffee". For questions that say what is sold. */
export const named = (rng: Rng, kind: string): string => `${companyName(rng).split(' ')[0]} ${kind}`;
/** A company that makes or sells things, for questions about goods and inventory. */
export const maker = (rng: Rng): string => companyName(rng, rng.pick(['industrial', 'consumer']));

/** A label inside a sentence: "accounts payable", and still "PP&E". */
export const low = (label: string): string => (/^(PP&E|D&A|SG&A|R&D|EBIT|FIFO|LIFO|NWC|LBO)/.test(label) ? label : label[0].toLowerCase() + label.slice(1));

interface Marking { decimals?: number; within?: Within; traps?: (Trap | false | null | undefined)[] }

/** Leaves out traps that the marking would take for the right answer, and a second trap on the same number. */
function apart(answer: number, unit: Unit, o: Marking): Trap[] | undefined {
  const seen: number[] = [], same = (x: number, y: number) => close(x, y, unit, o.within, o.decimals);
  return o.traps?.filter((t): t is Trap => {
    if (!t || !Number.isFinite(t.value) || same(t.value, answer) || seen.some((v) => Math.abs(v - t.value) < 1e-9)) return false;
    seen.push(t.value);
    return true;
  });
}

/** One number to find. */
export const blank = (id: string, label: string, answer: number, unit: Unit, o: Marking = {}): NumberField => ({ id, label, unit, answer, decimals: o.decimals, within: o.within, traps: apart(answer, unit, o) });
/** A cell of a grid to fill in. */
export const ask = (answer: number, unit: Unit, o: Marking = {}): Cell => ({ ask: true, unit, answer, decimals: o.decimals, within: o.within, traps: apart(answer, unit, o) });

/** Money that is whole gets no decimals; the rest get as many as it takes, up to two. */
export const places = (...xs: number[]): number => [0, 1].find((d) => xs.every((x) => Math.abs(roundTo(x, d) - x) < 1e-9)) ?? 2;

/** A card for a sort: what it says, where it goes, and why. Text can be made fresh each time, with new amounts. */
export type Card = [text: Rich | ((rng: Rng) => Rich), bin: string, why: Rich];

/** Draws so many cards for each bin, and mixes them. */
export function deal(rng: Rng, pool: readonly Card[], counts: Record<string, number>): SortTask['cards'] {
  const drawn = Object.entries(counts).flatMap(([bin, count]) => rng.some(pool.filter((c) => c[1] === bin), count));
  return rng.shuffle(drawn).map(([text, bin, why]) => ({ text: typeof text === 'string' ? text : text(rng), bin, why }));
}

/** One line of explanation per card, for the worked answer. */
export const cardSteps = (cards: SortTask['cards']): Step[] => cards.map((c) => step(`**${c.text}${/[.?!”]$/.test(c.text) ? '' : '.'}** ${c.why}`));

/** How often `draw` ran out of tries. The tests check that this stays at zero. */
export const gaveUp = { times: 0 };
/** Tries fresh numbers until a set works out cleanly. The last try is used if none does, so a drill never comes back empty. */
export function draw<T>(rng: Rng, make: (rng: Rng) => T, ok: (x: T) => boolean, tries = 8000): T {
  for (let i = 1; i < tries; i++) {
    const x = make(rng);
    if (ok(x)) return x;
  }
  const last = make(rng);
  if (!ok(last)) gaveUp.times += 1;
  return last;
}
export const whole = (...xs: number[]): boolean => xs.every((x) => Math.abs(x - Math.round(x)) < 1e-9);
/** The parts still add up to the total after each is rounded to what the page prints. Without this a reader finds "$900m + $2,170m = $3,069m". */
export const addsUp = (decimals: number, total: number, ...parts: number[]): boolean => Math.abs(parts.reduce((a, b) => a + roundTo(b, decimals), 0) - roundTo(total, decimals)) < 1e-9;
