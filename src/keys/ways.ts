/** From commands to key presses: how many a way takes on this computer, and how to write them down. */
import type { Rich } from '~/core/exercise';
import { command, type CommandId } from '~/sheet/ui/commands';
import { isSequence, keyOf, sequenceOf, type Press } from '~/sheet/ui/keys';
import { keyWords } from '~/sheet/ui/says';
import type { Mission, Step } from './missions';

/** One press: a key by its name, and the character when it is typed. */
export interface Tap { key: string; char?: string }
/** One line of a way: some keys, or something to type, what it does, and how many times. */
export interface Line { keys?: string; text?: string; /** Enter comes after the typing. */ enter?: true; says: string; times: number }

/** Every key that gives a command on this computer and that the browser lets through, in Excel's order. */
export function keysOf(id: CommandId, mac: boolean): string[] {
  const c = command(id), win = c.taken ? c.win.slice(1) : c.win, own = c.takenMac ? c.mac.slice(1) : c.mac;
  // What works on Windows works on a Mac here too, because that is what they will use at work.
  return [...new Set(mac ? [...own, ...(c.here ?? []), ...win.filter((k) => !own.length || isSequence(k))] : [...win, ...(c.here ?? [])])];
}
export const tapsIn = (keys: string): string[] => (isSequence(keys) ? ['Alt', ...sequenceOf(keys)] : [keys]);
/** The one with the fewest presses. The better known one wins when two are as short. */
export const shortest = (id: CommandId, mac: boolean): string => keysOf(id, mac).reduce((a, b) => (tapsIn(b).length < tapsIn(a).length ? b : a));

export function tapsOf(step: Step, mac: boolean): Tap[] {
  if (typeof step === 'string') return tapsIn(shortest(step, mac)).map((key) => ({ key }));
  if ('pick' in step) return [{ key: step.pick }, { key: 'Enter' }];
  const text = 'type' in step ? step.type : step.window, typed = [...text].map((char) => ({ key: char, char }));
  return 'type' in step ? typed : [...typed, { key: 'Enter' }];
}
export const par = (m: Pick<Mission, 'way'>, mac: boolean): number => m.way.reduce((n, step) => n + tapsOf(step, mac).length, 0);

/** Puts this computer's keys into a text: "{fill-right}" becomes "Ctrl+R". */
export const withKeys = (text: Rich, mac: boolean): Rich => text.replace(/\{([a-z-]+)\}/g, (_, id: string) => `\`${keyWords(shortest(id as CommandId, mac), mac)}\``);

/** The way as lines to read, with the same key pressed several times in a row on one line. */
export function linesOf(m: Pick<Mission, 'way'>, mac: boolean): Line[] {
  const out: Line[] = [];
  for (const step of m.way) {
    const last = out.at(-1);
    if (typeof step === 'string') { const keys = shortest(step, mac); if (last?.keys === keys) last.times++; else out.push({ keys, says: command(step).name, times: 1 }); }
    else if ('type' in step) out.push({ text: step.type, says: 'Type this', times: 1 });
    else out.push({ text: 'pick' in step ? step.pick : step.window, enter: true, says: 'pick' in step ? 'Pick it from the list' : 'Type it into the box', times: 1 });
  }
  return out;
}

/**
 * Counts what is pressed. Alt on its own counts when it is let go, because Alt is also held down for other keys, and Alt with the first letter of a walk
 * through the ribbon is the two keys that it is on the page of keys. Brings back the presses that this event finishes.
 */
export function counter(): { down(e: Press & { repeat: boolean }): string[]; up(e: { key: string }): string[] } {
  let alone = false;
  return {
    down(e) {
      const key = keyOf(e);
      if (key === 'Alt') { if (!e.repeat) alone = true; return []; }
      if (!e.repeat) alone = false;
      return !key ? [] : /^Alt\+[HMAWE]$/.test(key) ? ['Alt', key.slice(4)] : [key];
    },
    up(e) { const was = alone && e.key === 'Alt'; if (e.key === 'Alt') alone = false; return was ? ['Alt'] : []; },
  };
}
