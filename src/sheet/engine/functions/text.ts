/** Taking text apart, putting it together, and turning numbers into words. */
import { formatNumber } from '../format';
import { isBlock, toGrid, type Operand } from '../operand';
import { readPlain } from '../typed';
import type { Err } from '../types';
import { NA, toText, VALUE } from '../values';
import { fn, type Fn } from './define';
import { valuesIn, wildcard } from './gather';
import { roundAt } from './math';

/** The longest text a cell can hold. */
const LONGEST = 32_767;
const fits = (s: string): string | Err => (s.length > LONGEST ? VALUE : s);

/** Every value as text, joined up. Errors stop it. */
function joinAll(xs: Operand[], between = '', skipEmpty = false): string | Err {
  const parts: string[] = [];
  for (const x of xs) for (const v of isBlock(x) ? toGrid(x).values : valuesIn(x)) {
    const s = toText(v);
    if (typeof s !== 'string') return s;
    if (s !== '' || !skipEmpty) parts.push(s);
  }
  return fits(parts.join(between));
}

function find(needle: string, text: string, start: number): number | Err {
  const from = Math.trunc(start);
  if (from < 1 || from > text.length + 1) return VALUE;
  const i = text.indexOf(needle, from - 1);
  return i < 0 ? VALUE : i + 1;
}
/** Like FIND, but capitals make no difference and * and ? stand for anything. */
function search(needle: string, text: string, start: number): number | Err {
  const from = Math.trunc(start);
  if (from < 1 || from > text.length + 1) return VALUE;
  const pattern = new RegExp(wildcard(needle).source.slice(1, -1).replace(/\[\\s\\S\]\*/g, '[\\s\\S]*?'), 'gi');
  pattern.lastIndex = from - 1;
  const m = pattern.exec(text);
  return m ? m.index + 1 : VALUE;
}

function substitute(text: string, old: string, fresh: string, which: number | undefined): string | Err {
  if (which !== undefined && which < 1) return VALUE;
  if (old === '') return text;
  if (which === undefined) return fits(text.split(old).join(fresh));
  let i = -1;
  for (let n = Math.trunc(which); n > 0; n--) { i = text.indexOf(old, i < 0 ? 0 : i + old.length); if (i < 0) return text; }
  return text.slice(0, i) + fresh + text.slice(i + old.length);
}

/** The text before or after a marker. A negative count looks from the end. */
function around(text: string, marker: string, count: number, before: boolean): string | Err {
  const n = Math.trunc(count);
  if (n === 0) return VALUE;
  if (marker === '') return before === n > 0 ? '' : text;
  let i = n > 0 ? -marker.length : text.length;
  for (let k = Math.abs(n); k > 0; k--) {
    i = n > 0 ? text.indexOf(marker, i + marker.length) : i === 0 ? -1 : text.lastIndexOf(marker, i - 1);
    if (i < 0) return NA;
  }
  return before ? text.slice(0, i) : text.slice(i + marker.length);
}

/** A number with commas and so many decimals. */
function fixed(x: number, decimals: number, commas: boolean): string {
  const d = Math.min(127, Math.trunc(decimals)), r = roundAt(x, d, 'near');
  return formatNumber(r, (commas ? '#,##0' : '0') + (d > 0 ? '.' + '0'.repeat(d) : ''))!;
}

// Windows gave the numbers 128 to 159 characters of its own, and CHAR and CODE still use them.
const WINDOWS = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const charOf = (n: number): string => (n >= 128 && n < 160 ? WINDOWS[n - 128] : String.fromCharCode(n));
function codeOf(s: string): number { const i = WINDOWS.indexOf(s[0]), c = s.charCodeAt(0); return i >= 0 ? i + 128 : c > 255 ? 63 : c; }

export const TEXT: Fn[] = [
  fn('CHAR', 'A character by its number. CHAR(10) starts a new line.', ['number:n'], (n) => { const c = Math.trunc(n); return c >= 1 && c <= 255 ? charOf(c) : VALUE; }),
  fn('CLEAN', 'Takes out characters that do not print, such as line breaks.', ['text:t'], (s) => s.replace(/[\u0000-\u001f]/g, '')),
  fn('CODE', 'The number of the first character.', ['text:t'], (s) => (s ? codeOf(s) : VALUE)),
  fn('CONCAT', 'Joins text together. It takes whole ranges.', ['text:r*'], (...xs) => joinAll(xs)),
  fn('CONCATENATE', 'Joins text together, the same as &.', ['text:r*'], (...xs) => joinAll(xs)),
  fn('DOLLAR', 'A number as text in dollars, with brackets for a negative.', ['number:n', 'decimals:n?'], (x, decimals = 2) => { const s = fixed(Math.abs(x), decimals, true); return roundAt(x, decimals, 'near') < 0 ? `($${s})` : `$${s}`; }),
  fn('EXACT', 'TRUE when two pieces of text are the same, capitals included.', ['text1:t', 'text2:t'], (a, b) => a === b),
  fn('FIND', 'Where one text starts inside another. Capitals matter.', ['find_text:t', 'within_text:t', 'start_num:n?'], (needle, text, start = 1) => find(needle, text, start)),
  fn('FIXED', 'A number as text with a set number of decimals.', ['number:n', 'decimals:n?', 'no_commas:b?'], (x, decimals = 2, bare = false) => fixed(x, decimals, !bare)),
  fn('LEFT', 'The first characters of a text.', ['text:t', 'num_chars:n?'], (s, n = 1) => (n < 0 ? VALUE : s.slice(0, Math.trunc(n)))),
  fn('LEN', 'How many characters a text has.', ['text:t'], (s) => s.length),
  fn('LOWER', 'Text in small letters.', ['text:t'], (s) => s.toLowerCase()),
  fn('MID', 'Characters from the middle of a text.', ['text:t', 'start_num:n', 'num_chars:n'], (s, start, n) => (start < 1 || n < 0 ? VALUE : s.slice(Math.trunc(start) - 1, Math.trunc(start) - 1 + Math.trunc(n)))),
  fn('PROPER', 'Text With A Capital On Each Word.', ['text:t'], (s) => s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase())),
  fn('REPLACE', 'Puts new text over characters at a given place.', ['old_text:t', 'start_num:n', 'num_chars:n', 'new_text:t'], (s, start, n, fresh) => (start < 1 || n < 0 ? VALUE : s.slice(0, Math.trunc(start) - 1) + fresh + s.slice(Math.trunc(start) - 1 + Math.trunc(n)))),
  fn('REPT', 'Repeats a text.', ['text:t', 'number_times:n'], (s, n) => (n < 0 || s.length * Math.trunc(n) > LONGEST ? VALUE : s.repeat(Math.trunc(n)))),
  fn('RIGHT', 'The last characters of a text.', ['text:t', 'num_chars:n?'], (s, n = 1) => (n < 0 ? VALUE : Math.trunc(n) === 0 ? '' : s.slice(-Math.trunc(n)))),
  fn('SEARCH', 'Where one text starts inside another. Capitals do not matter, and * and ? stand for anything.', ['find_text:t', 'within_text:t', 'start_num:n?'], (needle, text, start = 1) => search(needle, text, start)),
  fn('SUBSTITUTE', 'Swaps one piece of text for another wherever it appears.', ['text:t', 'old_text:t', 'new_text:t', 'instance_num:n?'], substitute),
  fn('TEXT', 'A number written out in a number format, as in TEXT(B4,"0.0x").', ['value:v', 'format_text:t'], (v, code) => (typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : formatNumber(typeof v === 'string' ? (readPlain(v) ?? v) : (v ?? 0), code) ?? VALUE)),
  fn('TEXTAFTER', 'The text after a marker.', ['text:t', 'delimiter:t', 'instance_num:n?'], (s, marker, n = 1) => around(s, marker, n, false)),
  fn('TEXTBEFORE', 'The text before a marker.', ['text:t', 'delimiter:t', 'instance_num:n?'], (s, marker, n = 1) => around(s, marker, n, true)),
  fn('TEXTJOIN', 'Joins text with something in between, such as a comma.', ['delimiter:t', 'ignore_empty:b', 'text:r*'], (between, skipEmpty, ...xs) => joinAll(xs, between, skipEmpty)),
  fn('TRIM', 'Takes out spaces at the ends and doubled spaces in the middle.', ['text:t'], (s) => s.replace(/ +/g, ' ').replace(/^ | $/g, '')),
  fn('UPPER', 'Text in capitals.', ['text:t'], (s) => s.toUpperCase()),
  fn('VALUE', 'Turns text that reads as a number into a number.', ['text:v'], (v) => (typeof v === 'number' ? v : typeof v === 'string' ? (readPlain(v) ?? VALUE) : v === null ? 0 : VALUE)),
];
