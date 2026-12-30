/** Sentences and short labels the spreadsheet says: keys the way a person reads them, what the active cell is, and what is worth telling about it. */
import { a1, isErr, labelOf, show, type Book, type Look, type Ref, type Value } from '~/sheet/engine';
import { command, type CommandId } from './commands';
import { isSequence } from './keys';

/** The key to show for a command on this computer: one that really works here. On Windows, where the browser keeps Excel's key, that is the other one. */
export function keysShown(id: CommandId, mac: boolean): string {
  const c = command(id), own = mac ? (c.takenMac ? c.mac.slice(1) : c.mac) : c.taken ? c.win.slice(1) : c.win, k = own[0] ?? c.here?.[0] ?? (mac ? c.win[0] : undefined);
  return k ? keyWords(k, mac) : '';
}
const MAC: Record<string, string> = { Cmd: '⌘', Option: '⌥', Shift: '⇧', Ctrl: '⌃', Alt: '⌥' }, WORDS: Record<string, string> = { Up: 'Up arrow', Down: 'Down arrow', Left: 'Left arrow', Right: 'Right arrow', PageUp: 'Page Up', PageDown: 'Page Down' };
/** "Alt, H, O, I" stays as it is. "Cmd+Shift+K" is written with the signs on a Mac's keys. */
export function keyWords(keys: string, mac = false): string {
  if (isSequence(keys)) return keys;
  const parts = keys.split(/\+(?!$)/), key = parts.pop()!;
  return [...parts.map((p) => (mac ? MAC[p] : p)), WORDS[key] ?? key].join(mac && parts.length ? ' ' : '+');
}

/** What a screen reader hears when the active cell moves: "D7, EBITDA, 2027E, 108.0, formula". */
export function spoken(book: Book, at: Ref, o: { wanted?: boolean; mark?: string } = {}): string {
  const name = labelOf(book, at), v = book.value(at), text = book.text(at).trim(), typed = book.typed(at);
  const parts = [a1(at)];
  if (!name.startsWith('cell ') && name !== text) parts.push(name);
  parts.push(v === null && !typed ? 'empty' : text || 'empty');
  if (book.formula(at)) parts.push('formula');
  if (o.wanted && !typed) parts.push('to fill in');
  if (book.isLocked(at)) parts.push('fixed');
  const note = book.layout(at.sheet).notes?.[a1(at)];
  if (note) parts.push(`note: ${note}`);
  if (o.mark) parts.push(o.mark);
  return parts.join(', ');
}

/** A sum or an average written in the format of the cells it came from, as Excel does it. */
export const inFormat = (v: Value, look: Look): string => (v === null ? '' : isErr(v) ? v.err : (/[dmyhs]/i.test((look.num ?? '').replace(/"[^"]*"|\[[^\]]*\]/g, '')) ? show(v) : show(v, look.num === '@' ? undefined : look.num)).text.trim());
