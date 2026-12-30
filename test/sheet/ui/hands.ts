/** Hands on the keyboard: plays a line such as "= Up *1.05 Enter" on a sheet, one key at a time, and says where things ended up. */
import { a1, Book, ref, type BookData, type SheetData } from '~/sheet/engine';
import { charOf, keyOf, press, type Press } from '~/sheet/ui/keys';
import { SheetState } from '~/sheet/ui/state';

export type Cells = Record<string, string | number | boolean | null>;
export const sheetOf = (name: string, cells: Cells, more: Partial<SheetData> = {}): SheetData => ({ name, cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, [v]])), ...more });
export function stateOf(cells: Cells, o: { sheets?: SheetData[]; names?: BookData['names']; layout?: Partial<SheetData>; start?: string; still?: boolean; wanted?: string[] } = {}): SheetState {
  const book = new Book({ v: 1, sheets: [sheetOf('Model', cells, o.layout), ...(o.sheets ?? [])], ...(o.names && { names: o.names }) });
  const s = new SheetState(book, { still: o.still, wanted: o.wanted?.map((w) => ref(w, 'Model')) });
  if (o.start) s.select(ref(o.start, 'Model'));
  return s;
}

const NAMED = /^(?:(?:Ctrl|Alt|Shift|Cmd|Option)\+)*(?:Up|Down|Left|Right|Home|End|PageUp|PageDown|Enter|Tab|Esc|Delete|Backspace|Space|F\d{1,2})$|^(?:(?:Ctrl|Alt|Shift|Cmd|Option)\+)+.$|^Alt$/;
/** What an American keyboard has on each key, without and with Shift. */
const ROWS: [plain: string, shifted: string, codes: string[]][] = [
  ['1234567890', '!@#$%^&*()', [...'1234567890'].map((d) => `Digit${d}`)],
  ["`-=[];',./", '~_+{}:"<>?', ['Backquote', 'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Semicolon', 'Quote', 'Comma', 'Period', 'Slash']],
];
const BROWSER: Record<string, string> = { Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight', Esc: 'Escape', Space: ' ' };
/** The key press a browser would report for "Ctrl+Shift+5", "Up" or "*". */
export function pressOf(word: string): Press {
  const parts = word.split(/\+(?!$)/), key = parts.pop()!, has = (m: string) => parts.includes(m);
  const e: Press = { key: BROWSER[key] ?? key, code: BROWSER[key] ?? key, ctrlKey: has('Ctrl'), altKey: has('Alt') || has('Option'), shiftKey: has('Shift'), metaKey: has('Cmd') };
  if (key === 'Space') e.code = 'Space';
  if (/^[a-z]$/i.test(key)) { e.code = `Key${key.toUpperCase()}`; e.key = e.shiftKey ? key.toUpperCase() : key.length && parts.length ? key.toLowerCase() : key; if (/[A-Z]/.test(e.key)) e.shiftKey = true; }
  for (const [plain, shifted, codes] of ROWS) {
    const i = plain.indexOf(key), j = shifted.indexOf(key);
    if (key.length === 1 && i >= 0) { e.code = codes[i]; e.key = e.shiftKey ? shifted[i] : key; }
    if (key.length === 1 && j >= 0) { e.code = codes[j]; e.shiftKey = true; }
  }
  return e;
}
export function hit(s: SheetState, word: string, mac = false): boolean { const e = pressOf(word), key = keyOf(e); return !!key && press(s, key, { char: charOf(e), text: true, mac }); }
/** Words apart by spaces: a key by its name, and anything else is typed letter by letter. "_" is a space that is typed. */
export function play(s: SheetState, line: string, mac = false): SheetState {
  for (const word of line.split(/\s+/).filter(Boolean)) if (NAMED.test(word)) hit(s, word, mac); else for (const c of word) hit(s, c === '_' ? 'Space' : c, mac);
  return s;
}
export const typed = (s: SheetState, at: string): string => s.book.typed(ref(at, 'Model'));
export const shown = (s: SheetState, at: string): string => s.book.text(ref(at, 'Model')).trim();
export const where = (s: SheetState): string => a1(s.at);
export const chosen = (s: SheetState): string => a1(s.range);
