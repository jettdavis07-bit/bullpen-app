/** Quick keys: something to do is named, and its keys are pressed. What counts as right, and which ones to ask next. */
import { dueAt, recallAt, type Card, type Grade } from '~/core/memory';
import type { Rng } from '~/core/rng';
import { command, type CommandId } from '~/sheet/ui/commands';
import { commandFor, tidyKey } from '~/sheet/ui/keys';
import { shortest, tapsIn } from './ways';

/** What analysts use all day, in the order to learn it. Plain arrows are left out, and so are the keys that the browser keeps for itself. */
export const QUICK: readonly CommandId[] = [
  'edge-down', 'edge-right', 'select-edge-right', 'select-edge-down', 'edit', 'sum', 'undo', 'copy', 'paste', 'fill-right', 'fill-down', 'dollars',
  'select-column', 'select-row', 'insert', 'delete', 'bold', 'percent', 'number', 'more-decimals', 'fewer-decimals', 'fit-column', 'paste-values', 'paste-formats',
  'format-cells', 'go-to', 'go-to-sources', 'go-to-readers', 'sheet-start', 'sheet-end', 'select-edge-up', 'select-all', 'fill-selection', 'repeat', 'redo', 'cut', 'line-above', 'ink',
  'group', 'hide-group', 'show-group', 'ungroup', 'freeze', 'formulas', 'trace-sources', 'trace-readers', 'untrace', 'today', 'currency', 'date', 'paste-special', 'paste-formulas', 'paste-swapped',
  'line-below', 'fill-color', 'column-width', 'note', 'table', 'seek', 'recalculate',
];
export const ROUND = 20, FRESH = 10;

/** In a list the heading above says what a command does with the cells. A card stands alone, so there it is said in full. */
const ASKS: Partial<Record<CommandId, string>> = {
  'edge-down': 'Go down to the edge of the numbers', 'edge-right': 'Go right to the edge of the numbers', 'sheet-start': 'Go to the first cell of the sheet', 'sheet-end': 'Go to the last cell in use',
  'select-edge-right': 'Select everything to the right, up to the edge of the numbers', 'select-edge-down': 'Select everything below, down to the edge of the numbers', 'select-edge-up': 'Select everything above, up to the edge of the numbers',
  'select-column': 'Select the whole column', 'select-row': 'Select the whole row', 'select-all': 'Select the block of numbers you are in',
  bold: 'Make it bold', percent: 'Show it as a percentage', number: 'Show it with commas and two decimals', currency: 'Show it in dollars and cents', date: 'Show it as a date',
  'more-decimals': 'Show one decimal more', 'fewer-decimals': 'Show one decimal fewer', 'line-above': 'Draw a line above it', 'line-below': 'Draw a line below it',
  'trace-sources': 'Draw arrows from the cells this formula reads', 'trace-readers': 'Draw arrows to the formulas that read this cell',
};
export const asks = (id: CommandId): string => ASKS[id] ?? command(id).name;

export type Said = 'right' | 'more' | 'wrong';
/** What has been pressed so far, held against every way there is to give the command. */
export function heard(id: CommandId, taps: readonly string[], mac: boolean): Said {
  const ids: CommandId[] = id === 'select-all' ? [id, 'select-block'] : [id];
  const ways = ids.flatMap((x) => { const c = command(x); return [...c.win, ...(mac ? c.mac : []), ...(c.here ?? [])].map((k) => tapsIn(k).map(tidyKey)); });
  if (ways.some((w) => w.length === taps.length && w.every((t, i) => t === taps[i]))) return 'right';
  return ways.some((w) => w.length > taps.length && taps.every((t, i) => t === w[i])) ? 'more' : 'wrong';
}
/** The name of what somebody pressed instead, when it does something. */
export function instead(taps: readonly string[], mac: boolean): string | null { const c = taps.length === 1 ? commandFor(taps[0], false, mac) : null; return c && asks(c.id as CommandId); }

/** Adds the presses of one event. After Alt only the letter counts, however it was pressed. */
export const added = (taps: readonly string[], now: readonly string[]): string[] => now.reduce<string[]>((all, k) => [...all, all[0] === 'Alt' ? k.replace(/^(Alt\+|Shift\+)+(?=.)/, '') : k], [...taps]);

/** Which ones to ask: what is due, then new ones, the ones from finished missions first, then what is closest to being forgotten. */
export function deal(cards: ReadonlyMap<string, Card>, met: ReadonlySet<string>, at: number, rng: Rng, count = ROUND): CommandId[] {
  const has = (id: CommandId): Card | undefined => cards.get(id), weakest = (a: CommandId, b: CommandId): number => recallAt(has(a)!, at) - recallAt(has(b)!, at);
  const due = QUICK.filter((id) => has(id) && dueAt(has(id)!) <= at).sort(weakest).slice(0, count);
  const fresh = QUICK.filter((id) => !has(id)), now = [...fresh.filter((id) => met.has(id)), ...fresh.filter((id) => !met.has(id))].slice(0, Math.min(FRESH, count - due.length));
  const rest = QUICK.filter((id) => has(id) && !due.includes(id)).sort(weakest).slice(0, count - due.length - now.length);
  return rng.shuffle([...due, ...now, ...rest]);
}

export interface Turn { id: CommandId; /** It was missed a moment ago. */ again: boolean }
/** A missed one comes back after three others, or at the end when fewer are left. */
export const comeBack = (line: readonly Turn[], at: number): Turn[] => { const id = line[at].id, i = Math.min(at + 4, line.length); return line.slice(at + 1).some((t) => t.id === id) ? [...line] : [...line.slice(0, i), { id, again: true }, ...line.slice(i)]; };

/** How well it went, from how long it took. A walk through the ribbon is allowed more time than one key. */
export function gradeOf(id: CommandId, ms: number, mac: boolean): Grade { const n = tapsIn(shortest(id, mac)).length; return ms <= 1500 + 400 * n ? 4 : ms <= 4000 + 700 * n ? 3 : 2; }
/** Known: it has gone right, and most likely would now. */
export const knows = (c: Card | undefined, at: number): boolean => !!c && c.s >= 1 && recallAt(c, at) >= 0.8;
