/** Turns key presses into commands: single keys, the ribbon letters that come one after another, and the letters of a short list. */
import { commands, run, type Command, type CommandId } from './commands';
import type { SheetState } from './state';

export const onMac = (): boolean => typeof navigator !== 'undefined' && /Mac|iP(hone|ad|od)/.test(navigator.platform || navigator.userAgent);

const ORDER = ['Ctrl', 'Alt', 'Shift', 'Cmd'];
/** One way of writing each key, so that "Shift+Ctrl+Right" and "Ctrl+Shift+Right" are the same. Option is Alt. */
export function tidyKey(keys: string): string {
  const parts = keys.split(/\+(?!$)/).map((p) => p.trim()), key = parts.pop()!, held = parts.map((p) => (p === 'Option' ? 'Alt' : p));
  return [...ORDER.filter((m) => held.includes(m)), key].join('+');
}
export const isSequence = (keys: string): boolean => keys.includes(', ');
export const sequenceOf = (keys: string): string[] => keys.split(', ').slice(1);

export interface Press { key: string; code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }
const NAMES: Record<string, string> = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Escape: 'Esc', ' ': 'Space', Spacebar: 'Space', Del: 'Delete' };
const CODES: Record<string, string> = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', NumpadAdd: '=', NumpadSubtract: '-', NumpadEnter: 'Enter', Space: 'Space' };
/** The name of a key press: "Ctrl+Shift+5". Digits and signs go by where the key is, because Shift changes what it writes. Null for Shift, Ctrl and the like on their own. */
export function keyOf(e: Press): string | null {
  if (/^(Shift|Control|Meta|CapsLock|Dead|Process|Unidentified|AltGraph)$/.test(e.key)) return null;
  if (e.key === 'Alt') return e.ctrlKey || e.shiftKey || e.metaKey ? null : 'Alt';
  const held = `${e.ctrlKey ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}${e.shiftKey ? 'Shift+' : ''}${e.metaKey ? 'Cmd+' : ''}`;
  const named = NAMES[e.key] ?? (e.key.length > 1 ? e.key : null);
  if (named) return held + named;
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1], letter = /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : /^Key([A-Z])$/.exec(e.code)?.[1];
  // Numpad plus means Ctrl and plus, which Excel takes with or without Shift.
  if (e.code === 'NumpadAdd' && e.ctrlKey) return `${held.includes('Shift+') ? held : `${held}Shift+`}=`;
  return held + (digit ?? letter ?? CODES[e.code] ?? e.key);
}
/** The character a key press types, or null when it is a shortcut. */
export function charOf(e: Press): string | null {
  // Ctrl with Alt is how some keyboards write @ and the euro sign. With a plain letter or digit it is a shortcut.
  const shortcut = e.metaKey || (e.ctrlKey && !e.altKey) || (e.altKey && !e.ctrlKey) || (e.ctrlKey && /^[a-z0-9]$/i.test(e.key));
  return !shortcut && [...e.key].length === 1 ? e.key : null;
}

/** The single keys and the sequences that give a command on this kind of computer. The Windows ones work on a Mac too, because that is what they will use at work. */
function tables(mac: boolean): { keys: Map<string, Command[]>; sequences: { path: string; command: Command }[] } {
  const keys = new Map<string, Command[]>(), sequences: { path: string; command: Command }[] = [];
  // The keys of this computer come first. Ctrl+I is italic on Windows and inserts a row on a Mac.
  const all = mac ? [...commands.map((c) => [c, [...c.mac, ...(c.here ?? [])]] as const), ...commands.map((c) => [c, c.win] as const)] : commands.map((c) => [c, [...c.win, ...(c.here ?? [])]] as const);
  for (const [command, own] of all) for (const k of own) {
    if (isSequence(k)) { sequences.push({ path: sequenceOf(k).join(' '), command }); continue; }
    const name = tidyKey(k), list = keys.get(name);
    if (!list) keys.set(name, [command]); else if (!list.includes(command)) list.push(command);
  }
  return { keys, sequences };
}
const made = new Map<boolean, ReturnType<typeof tables>>();
const table = (mac: boolean) => { let t = made.get(mac); if (!t) made.set(mac, (t = tables(mac))); return t; };

export function commandFor(key: string, typing: boolean, mac = false): Command | null {
  return table(mac).keys.get(key)?.find((c) => (c.when ?? 'ready') === 'always' || (c.when === 'typing') === typing) ?? null;
}

const TABS: Record<string, string> = { H: 'Home', M: 'Formulas', A: 'Data', W: 'View', E: 'The old Edit menu' };
const STEPS: Record<string, string> = {
  'H A': 'Line up', 'H B': 'Lines', 'H D': 'Delete', 'H E': 'Clear', 'H F': 'Color or fill', 'H F I': 'Fill', 'H I': 'Insert', 'H O': 'Size and sheet', 'H V': 'Paste', 'M A': 'Arrows', 'M U': 'Sum',
  'A G': 'Group', 'A U': 'Ungroup', 'A W': 'What if', 'W F': 'Freeze', 'W V': 'Show',
};
/** The letters that can come next, each with what it is or what it leads to. */
export function nextLetters(path: readonly string[]): { letter: string; name: string; command?: CommandId }[] {
  const at = path.join(' '), out = new Map<string, { letter: string; name: string; command?: CommandId }>();
  for (const { path: p, command } of table(false).sequences) {
    if (at && !p.startsWith(`${at} `)) continue;
    const letter = p.slice(at ? at.length + 1 : 0).split(' ')[0], whole = at ? `${at} ${letter}` : letter;
    if (whole === p) out.set(letter, { letter, name: command.name, command: command.id });
    else if (!out.has(letter)) out.set(letter, { letter, name: path.length ? (STEPS[whole] ?? 'More') : TABS[letter] });
  }
  return [...out.values()].sort((a, b) => (a.letter < b.letter ? -1 : 1));
}
/** One key while the letters are open. False when it is no letter: that closes them, and the key does what it always does. */
function ribbon(s: SheetState, key: string): boolean {
  const path = s.ribbon!, letter = key.replace(/^(Alt\+|Shift\+)+/, '');
  if (key === 'Alt') { s.ribbon = null; s.tell(); return true; }
  if (key === 'Esc' || key === 'Backspace') { s.ribbon = path.length ? path.slice(0, -1) : null; s.tell(); return true; }
  if (!/^[A-Z0-9]$/.test(letter)) { s.ribbon = null; s.tell(); return false; }
  const next = [...path, letter], at = next.join(' '), hits = table(false).sequences.filter((q) => q.path === at || q.path.startsWith(`${at} `));
  // A letter that leads nowhere changes nothing, as in Excel.
  if (!hits.length) return true;
  const hit = hits.find((q) => q.path === at);
  s.ribbon = hit ? null : next;
  if (hit) run(s, hit.command.id, 'keys'); else s.tell();
  return true;
}
function letters(s: SheetState, key: string): boolean {
  const a = s.ask;
  if (a?.kind !== 'letters') return false;
  const i = a.options.findIndex((o) => o.letter === key.replace(/^(Alt\+|Shift\+)+/, ''));
  if (i >= 0) { a.pick = i; s.tell(); }
  else if (key === 'Enter') s.choice();
  else if (key === 'Esc') s.shut();
  else if (key === 'Down' || key === 'Up') { a.pick = (a.pick + (key === 'Down' ? 1 : -1) + a.options.length) % a.options.length; s.tell(); }
  return true;
}

/** Keys that a text box deals with by itself while somebody edits. */
const TEXT = /^(?:Ctrl\+|Alt\+)?(?:Shift\+)?(Left|Right|Home|End|Backspace|Delete)$|^(?:Shift\+)?(Up|Down)$/;
/** Whether this key belongs to the text being typed and not to the grid. The screen leaves those to the browser. */
export function isTextKey(s: SheetState, key: string): boolean {
  const t = s.typing;
  if (!t) return false;
  if (/^(Shift\+)?Backspace$|^Ctrl\+Backspace$|^Alt\+Backspace$|^(Ctrl\+)?Delete$/.test(key)) return true;
  if (/^(Ctrl|Cmd)\+(Shift\+)?[AZCXV]$/.test(key)) return true;
  return t.mode === 'edit' && !t.point && TEXT.test(key);
}

/**
 * Deals with one key. `char` is what it would type. Brings back false when the key has nothing to do with the spreadsheet, so that the browser can have it.
 * "Alt" means that Alt was pressed and let go with nothing in between. A keyboard sends it before the other key of Alt and = too, so only the screen can tell.
 * With `text` on, keys that belong to the text are carried out here too, for tests and for when no text box is there to do it.
 */
export function press(s: SheetState, key: string, o: { char?: string | null; mac?: boolean; text?: boolean } = {}): boolean {
  const { typing } = s, offered = s.offered;
  if (s.ribbon && ribbon(s, key)) return true;
  if (s.ask?.kind === 'letters') return letters(s, key);
  if (key === 'Alt') { if (typing) return false; s.ribbon = []; s.say = null; s.tell(); return true; }
  // Alt held down with the first letter opens the ribbon too.
  if (!typing && !o.char && /^Alt\+[HMAWE]$/.test(key)) { s.ribbon = []; return ribbon(s, key); }
  if (offered && (key === 'Down' || key === 'Up')) { s.choose(key === 'Down' ? 1 : -1); return true; }
  if (offered && key === 'Tab') { s.accept(); return true; }
  // The second Enter takes the corrected formula, as Yes does in Excel.
  if (typing?.trouble?.fix && key === 'Enter') { s.repair(); run(s, 'enter', 'keys'); return true; }
  if (typing && isTextKey(s, key)) { if (o.text) { const m = /^((?:Ctrl|Alt|Shift|Cmd)\+)*(.+)$/.exec(key)!; if (/\+A$/.test(key)) s.textKey('All'); else s.textKey(m[2], { extend: key.includes('Shift+'), far: /Ctrl\+|Alt\+/.test(key) }); } return !!o.text; }
  if (o.char && (typing || key !== 'Shift+Space')) { if (!o.text) return false; if (typing) s.textKey(o.char); else s.input(o.char); return true; }
  // In a cell, Backspace empties it and starts typing.
  if (!typing && key === 'Backspace' && !o.mac) { s.begin('enter', ''); return true; }
  if (!typing && key === 'Backspace') { run(s, 'clear', 'keys'); return true; }
  const c = commandFor(key, !!typing, o.mac);
  if (c) { run(s, c.id, 'keys'); return true; }
  // A shortcut that cannot be used in the middle of an entry does nothing, and must not reach the browser either: Ctrl+D would make a bookmark.
  return (!!typing && !!commandFor(key, false, o.mac)) || key === (o.mac ? 'Cmd+S' : 'Ctrl+S');
}
