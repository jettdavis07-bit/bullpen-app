/** Cuts a formula into pieces: references, numbers, functions, signs. Works on half-typed formulas too, so the screen can color them as they grow. */
import { colIndex, colName, LAST_COL, LAST_ROW, quoteSheet } from './refs';
import { numberFrom } from './typed';

/** A reference as it is written, dollar signs and all. */
export interface Pointer {
  /** The sheet it names, or null for the sheet the formula is on. */
  sheet: string | null;
  top: number;
  left: number;
  bottom: number;
  right: number;
  /** True where a dollar sign holds that side still. */
  $top: boolean;
  $left: boolean;
  $bottom: boolean;
  $right: boolean;
  /** "B4", "B4:F9", "C:C" or "3:3". */
  kind: 'cell' | 'range' | 'cols' | 'rows';
}

export type PieceKind = 'ref' | 'name' | 'function' | 'number' | 'text' | 'logical' | 'error' | 'sign' | 'open' | 'close' | 'comma' | 'semicolon' | 'brace' | 'space' | 'bad';

export interface Piece {
  kind: PieceKind;
  /** Where it sits in the formula, counting the equals sign: text.slice(from, to). */
  from: number;
  to: number;
  text: string;
  /** For a reference. */
  points?: Pointer;
  /** For a number, text, logical or error. */
  value?: number | string | boolean;
  /** For a piece Excel cannot read: what is wrong, and what to put there instead when that is clear. */
  say?: string;
  instead?: string;
}

const SHEET = /(?:'((?:[^']|'')+)'|([\p{L}_][\p{L}\p{N}_.]*))!/uy;
const CELL = /(\$?)([A-Za-z]{1,3})(\$?)([1-9]\d{0,6})(?![\p{L}\p{N}_.!])(?!\s*\()/uy;
const COLS = /(\$?)([A-Za-z]{1,3}):(\$?)([A-Za-z]{1,3})(?![\p{L}\p{N}_.!(])/uy;
const ROWS = /(\$?)([1-9]\d{0,6}):(\$?)([1-9]\d{0,6})(?![\p{L}\p{N}_.!])/uy;
const WORD = /[\p{L}_\\][\p{L}\p{N}_.\\]*/uy;
const NUMBER = /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
const TEXT = /"((?:[^"]|"")*)"/y;
const SPACE = /[ \t\r\n\u00a0]+/y;
const ERROR = /#(?:DIV\/0!|N\/A|NAME\?|NUM!|REF!|VALUE!)/iy;
const FOLLOWED_BY_BRACKET = /\s*\(/y;
const STARTS_SHEET = /['\p{L}_]/u;

const at = (re: RegExp, text: string, i: number): RegExpExecArray | null => { re.lastIndex = i; return re.exec(text); };

/** Signs people type that Excel spells another way. Phones put several of them in by themselves. */
const SPELLED: Record<string, [say: string, instead: string]> = {
  '×': ['Excel writes multiply as *.', '*'],
  '÷': ['Excel writes divide as /.', '/'],
  '−': ['This minus sign is not the one Excel knows. Use the one on the keyboard.', '-'],
  '–': ['This dash is not a minus sign. Use the one on the keyboard.', '-'],
  '—': ['This dash is not a minus sign. Use the one on the keyboard.', '-'],
  '“': ['These are curly quote marks. Excel needs straight ones.', '"'],
  '”': ['These are curly quote marks. Excel needs straight ones.', '"'],
  '≤': ['Excel writes "less than or equal to" as <=.', '<='],
  '≥': ['Excel writes "greater than or equal to" as >=.', '>='],
  '≠': ['Excel writes "not equal to" as <>.', '<>'],
  '@': ['The @ sign is not needed here. Take it out.', ''],
};

/** Whether a cell or a number followed by this character is over, with nothing else to think about: one of ) * + , - / : ; < = > ^ & % } */
const ends = (c: number): boolean => c === 41 || c === 42 || c === 43 || c === 44 || c === 45 || c === 47 || (c > 57 && c < 63) || c === 94 || c === 38 || c === 37 || c === 125;
/** What the last call to `quickCell` read. Formulas are mostly made of cells, and this saves an object for each. */
const read = { row: 0, col: 0, $row: false, $col: false };
/**
 * Reads B4 or $B$4 without a regular expression, and brings back where it ends. Minus one means it is something else, or something that needs a closer look:
 * a letter, a space or a bracket right after it can change what it is.
 */
function quickCell(text: string, i: number): number {
  let k = i, c = text.charCodeAt(k), col = 0, row = 0;
  const $col = c === 36;
  if ($col) c = text.charCodeAt(++k);
  const letters = k;
  for (let d = (c | 32) - 96; d > 0 && d < 27; d = (c | 32) - 96) { col = col * 26 + d; c = text.charCodeAt(++k); if (k - letters > 3) return -1; }
  if (k === letters) return -1;
  const $row = c === 36;
  if ($row) c = text.charCodeAt(++k);
  const digits = k;
  if (c === 48) return -1;
  while (c > 47 && c < 58) { row = row * 10 + c - 48; c = text.charCodeAt(++k); if (k - digits > 7) return -1; }
  if (k === digits || col > LAST_COL + 1 || row > LAST_ROW + 1) return -1;
  if (k < text.length && !ends(c)) return -1;
  read.row = row - 1;
  read.col = col - 1;
  read.$row = $row;
  read.$col = $col;
  return k;
}
function quickPointer(text: string, i: number): [Pointer, end: number] | null {
  const end = quickCell(text, i);
  if (end < 0) return null;
  const { row, col, $row, $col } = read;
  if (text.charCodeAt(end) !== 58) return [{ sheet: null, top: row, left: col, bottom: row, right: col, $top: $row, $left: $col, $bottom: $row, $right: $col, kind: 'cell' }, end];
  const last = quickCell(text, end + 1);
  return last < 0 ? null : [{ sheet: null, top: row, left: col, bottom: read.row, right: read.col, $top: $row, $left: $col, $bottom: read.$row, $right: read.$col, kind: 'range' }, last];
}
/** The end of a word of plain letters, digits, dots and underscores with a bracket right after it, or minus one. */
function quickFunction(text: string, i: number): number {
  let k = i;
  for (let c = text.charCodeAt(k); (c > 64 && c < 91) || (c > 96 && c < 123) || (k > i && ((c > 47 && c < 58) || c === 46 || c === 95)); c = text.charCodeAt(k)) k++;
  return k > i && text.charCodeAt(k) === 40 ? k : -1;
}

const ALONE = new Map<number, PieceKind>([...'+-*/^&%=:'].map((c) => [c.charCodeAt(0), 'sign' as PieceKind]));
for (const [c, kind] of [['(', 'open'], [')', 'close'], [',', 'comma'], [';', 'semicolon'], ['{', 'brace'], ['}', 'brace']] as const) ALONE.set(c.charCodeAt(0), kind);
/** Cells, functions, signs and plain numbers, which is nearly all there is in a formula. Null sends anything else to `readPiece`, which gives the same for these and takes longer. */
function quickPiece(text: string, i: number): Piece | null {
  const code = text.charCodeAt(i);
  if (code > 64 || code === 36) {
    const quick = quickPointer(text, i);
    if (quick) return { kind: 'ref', from: i, to: quick[1], text: text.slice(i, quick[1]), points: quick[0].kind === 'cell' ? quick[0] : straighten(quick[0]) };
    const end = quickFunction(text, i);
    if (end > 0) return { kind: 'function', from: i, to: end, text: text.slice(i, end) };
  }
  const alone = ALONE.get(code);
  if (alone) return { kind: alone, from: i, to: i + 1, text: text[i] };
  let k = i, dots = 0;
  for (let c = code; (c > 47 && c < 58) || (c === 46 && dots++ === 0); c = text.charCodeAt(k)) k++;
  // 3:3 is a row, 1E5 goes on, and 2x is something else again.
  if (k - i - Math.min(dots, 1) < 1 || (k < text.length && (!ends(text.charCodeAt(k)) || text.charCodeAt(k) === 58))) return null;
  const digits = text.slice(i, k), value = numberFrom(digits);
  return Number.isFinite(value) ? { kind: 'number', from: i, to: k, text: digits, value } : null;
}

function cellPointer(text: string, i: number): [Pointer, end: number] | null {
  const a = at(CELL, text, i);
  if (!a) return null;
  const col = colIndex(a[2]), row = Number(a[4]) - 1;
  if (col < 0 || row > LAST_ROW) return null;
  const p: Pointer = { sheet: null, top: row, left: col, bottom: row, right: col, $top: !!a[3], $left: !!a[1], $bottom: !!a[3], $right: !!a[1], kind: 'cell' };
  const end = i + a[0].length;
  if (text[end] !== ':') return [p, end];
  const b = at(CELL, text, end + 1);
  if (!b) return [p, end];
  const col2 = colIndex(b[2]), row2 = Number(b[4]) - 1;
  if (col2 < 0 || row2 > LAST_ROW) return [p, end];
  return [{ ...p, bottom: row2, right: col2, $bottom: !!b[3], $right: !!b[1], kind: 'range' }, end + 1 + b[0].length];
}
function wholePointer(text: string, i: number): [Pointer, end: number] | null {
  const c = at(COLS, text, i);
  if (c) {
    const left = colIndex(c[2]), right = colIndex(c[4]);
    return left < 0 || right < 0 ? null : [{ sheet: null, top: 0, left, bottom: LAST_ROW, right, $top: true, $left: !!c[1], $bottom: true, $right: !!c[3], kind: 'cols' }, i + c[0].length];
  }
  const r = at(ROWS, text, i);
  if (!r) return null;
  const top = Number(r[2]) - 1, bottom = Number(r[4]) - 1;
  return top > LAST_ROW || bottom > LAST_ROW ? null : [{ sheet: null, top, left: 0, bottom, right: LAST_COL, $top: !!r[1], $left: true, $bottom: !!r[3], $right: true, kind: 'rows' }, i + r[0].length];
}

/** Turns "B9:B2" into "B2:B9", as Excel does when a formula is entered. The dollar signs stay with their row or column. */
export function straighten(p: Pointer): Pointer {
  let q = p;
  if (q.top > q.bottom) q = { ...q, top: q.bottom, bottom: q.top, $top: q.$bottom, $bottom: q.$top };
  if (q.left > q.right) q = { ...q, left: q.right, right: q.left, $left: q.$right, $right: q.$left };
  return q;
}

const corner = (row: number, col: number, $row: boolean, $col: boolean): string => `${$col ? '$' : ''}${colName(col)}${$row ? '$' : ''}${row + 1}`;
/** A reference written out: "$B$4", "Inputs!B4:F9". */
export function pointerText(p: Pointer): string {
  const sheet = p.sheet == null ? '' : quoteSheet(p.sheet) + '!';
  if (p.kind === 'cell') return sheet + corner(p.top, p.left, p.$top, p.$left);
  if (p.kind === 'cols') return `${sheet}${p.$left ? '$' : ''}${colName(p.left)}:${p.$right ? '$' : ''}${colName(p.right)}`;
  if (p.kind === 'rows') return `${sheet}${p.$top ? '$' : ''}${p.top + 1}:${p.$bottom ? '$' : ''}${p.bottom + 1}`;
  return `${sheet}${corner(p.top, p.left, p.$top, p.$left)}:${corner(p.bottom, p.right, p.$bottom, p.$right)}`;
}

function readPiece(text: string, i: number): Piece {
  const piece = (kind: PieceKind, to: number, more?: Partial<Piece>): Piece => { const p: Piece = { kind, from: i, to, text: text.slice(i, to) }; return more ? Object.assign(p, more) : p; };
  const bad = (to: number, say: string, instead?: string): Piece => piece('bad', to, { say, instead });
  const c = text[i], code = text.charCodeAt(i);

  const space = code <= 32 || code === 160 ? at(SPACE, text, i) : null;
  if (space) return piece('space', i + space[0].length);

  if (c === '(') return piece('open', i + 1);
  if (c === ')') return piece('close', i + 1);
  if (c === ',') return piece('comma', i + 1);
  if (c === ';') return piece('semicolon', i + 1);
  if (c === '{' || c === '}') return piece('brace', i + 1);
  const two = text.slice(i, i + 2);
  if (two === '<>' || two === '<=' || two === '>=') return piece('sign', i + 2);
  if ('+-*/^&%=<>:'.includes(c)) return piece('sign', i + 1);

  if (c === '"') {
    const t = at(TEXT, text, i);
    return t ? piece('text', i + t[0].length, { value: t[1].replace(/""/g, '"') }) : bad(text.length, 'This text is missing its closing quote mark.', text.slice(i) + '"');
  }
  if (c === '#') {
    const e = at(ERROR, text, i);
    return e ? piece('error', i + e[0].length, { value: e[0].toUpperCase() }) : bad(i + 1, 'Excel does not use # by itself in a formula.');
  }

  const sheet = STARTS_SHEET.test(c) ? at(SHEET, text, i) : null;
  if (sheet) {
    const name = sheet[1] ? sheet[1].replace(/''/g, "'") : sheet[2], j = i + sheet[0].length;
    if (name.includes('[')) return bad(j, 'This points at another file. Everything has to be in this workbook.');
    if (name.includes(':')) return bad(j, 'A range that runs through several sheets does not work here. Add the sheets one at a time.');
    const found = cellPointer(text, j) ?? wholePointer(text, j);
    if (found) return piece('ref', found[1], { points: straighten({ ...found[0], sheet: name }) });
    const lost = at(ERROR, text, j);
    if (lost && lost[0].toUpperCase() === '#REF!') return piece('error', j + lost[0].length, { value: '#REF!' });
    return bad(j, `${text.slice(i, j)} needs a cell after it, as in ${text.slice(i, j)}B4.`);
  }
  const found = cellPointer(text, i) ?? wholePointer(text, i);
  if (found) return piece('ref', found[1], { points: straighten(found[0]) });

  const word = at(WORD, text, i);
  if (word) {
    const to = i + word[0].length;
    if (at(FOLLOWED_BY_BRACKET, text, to)) return piece('function', to);
    if (/^(true|false)$/i.test(word[0])) return piece('logical', to, { value: word[0].toLowerCase() === 'true' });
    return piece('name', to);
  }
  const number = code < 58 ? at(NUMBER, text, i) : null;
  if (number) {
    const value = numberFrom(number[0]);
    return Number.isFinite(value) ? piece('number', i + number[0].length, { value }) : bad(i + number[0].length, 'This number is too big for Excel. The largest it can hold has 308 digits.');
  }

  if (c === "'") return bad(text.length, 'A sheet name in apostrophes has to be closed, with an exclamation mark after it, as in \'Debt schedule\'!C4.');
  if (c === '$') return /[\d.]/.test(text[i + 1] ?? '') ? bad(i + 1, 'Leave the dollar sign off numbers in a formula.', '') : bad(i + 1, 'This dollar sign has no column or row after it, as in $B$4.');
  if (c === '[') return bad(i + 1, 'Square brackets point at another file or at a table. Point at the cells themselves.');
  if (c === '!') return bad(i + 1, 'There is no sheet name in front of this exclamation mark.');
  const spelled = SPELLED[c];
  return spelled ? bad(i + 1, ...spelled) : bad(i + (text.codePointAt(i)! > 0xffff ? 2 : 1), `Excel does not use ${String.fromCodePoint(text.codePointAt(i)!)} in formulas.`);
}

/** Every piece of a formula, in order, spaces included. Joined up again they give back exactly what was typed. The equals sign at the front is left out. */
export function piecesOf(text: string): Piece[] {
  const out: Piece[] = [];
  for (let i = text[0] === '=' ? 1 : 0; i < text.length; ) {
    const p = quickPiece(text, i) ?? readPiece(text, i);
    out.push(p);
    i = p.to;
  }
  return out;
}
