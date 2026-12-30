/** Number formats: turns 1234.5 and "#,##0.0_);(#,##0.0)" into "1,234.5 ", the way Excel does. */
import { clockOf, dateOf, LAST_DAY, MONTHS, WEEKDAYS, weekdayOf } from './dates';
import type { Ink, Value } from './types';
import { isErr } from './values';

type Token =
  | { t: 'text'; s: string }
  /** "*x": repeats x until the cell is full. */
  | { t: 'fill'; s: string }
  | { t: 'digit'; c: '0' | '#' | '?' }
  | { t: 'point' | 'comma' | 'slash' | 'at' | 'general' }
  | { t: 'power'; plus: boolean }
  /** Letters of a date: y, m, d, h, s, or n for minutes. In brackets they count on past 24 or 60. */
  | { t: 'date'; c: string; n: number; total?: true }
  /** Parts of a second: ss.00 */
  | { t: 'fraction'; n: number }
  | { t: 'half'; s: string };

interface Section {
  tokens: Token[];
  kind: 'number' | 'date' | 'text' | 'general' | 'fraction' | 'power';
  ink?: Ink;
  when?: { sign: string; limit: number };
  percents: number;
  /** What Excel would refuse to take, in words. */
  bad?: string;
}

const LETTERS = 'Put letters in quotes inside a number format, as in 0" bps". Excel reads some of them as parts of a date.';
const INKS: Record<string, Ink> = { red: 'red', blue: 'blue', black: 'black', white: 'white', green: 'green', color1: 'black', color2: 'white', color3: 'red', color5: 'blue', color10: 'green' };
/** What may stand in square brackets apart from tests, running time and currency: the eight named colors, the 56 numbered ones and the four digit shapes. */
const NAMED = /^(black|blue|cyan|green|magenta|red|white|yellow|color ?([1-9]|[1-4]\d|5[0-6])|dbnum[1-4])$/i;
const unknownBracket = (bracket: string): string =>
  `Excel does not know ${bracket}. Square brackets in a number format hold a color such as [Red], a test such as [>=1000], or hours that run past 24 as in [h]:mm.`;

/** Cuts a format at its semicolons, leaving the ones in quotes and after a backslash alone. */
function sectionsOf(code: string): string[] {
  const out = [''];
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === ';') { out.push(''); continue; }
    let part = c;
    if (c === '"') part = code.slice(i, (code.indexOf('"', i + 1) + 1 || code.length));
    else if (c === '\\' || c === '_' || c === '*') part = code.slice(i, i + 2);
    out[out.length - 1] += part;
    i += part.length - 1;
  }
  return out;
}

function readSection(code: string): Section {
  const tokens: Token[] = [];
  const s: Section = { tokens, kind: 'number', percents: 0 };
  const text = (x: string) => { const last = tokens[tokens.length - 1]; if (last?.t === 'text') last.s += x; else tokens.push({ t: 'text', s: x }); };
  for (let i = 0; i < code.length; ) {
    const c = code[i], rest = code.slice(i);
    let m: RegExpExecArray | null;
    if (c === '"') {
      const end = code.indexOf('"', i + 1);
      if (end < 0) s.bad = 'There is a quote mark missing in this number format.';
      text(code.slice(i + 1, end < 0 ? undefined : end));
      i = end < 0 ? code.length : end + 1;
      continue;
    }
    if (c === '\\') { text(code[i + 1] ?? ''); i += 2; continue; }
    if (c === '_') { text(' '); i += 2; continue; }
    if (c === '*') { tokens.push({ t: 'fill', s: code[i + 1] ?? ' ' }); i += 2; continue; }
    if ((m = /^\[(h+|m+|s+)\]/i.exec(rest))) { tokens.push({ t: 'date', c: m[1][0].toLowerCase(), n: m[1].length, total: true }); i += m[0].length; continue; }
    if ((m = /^\[(<=|>=|<>|<|>|=)(-?(?:\d+(?:\.\d+)?|\.\d+))\]/.exec(rest))) { s.when = { sign: m[1], limit: Number(m[2]) }; i += m[0].length; continue; }
    if ((m = /^\[\$([^\]-]*)[^\]]*\]/.exec(rest))) { text(m[1]); i += m[0].length; continue; }
    if ((m = /^\[([^\]]*)\]/.exec(rest))) {
      if (NAMED.test(m[1])) s.ink = INKS[m[1].toLowerCase().replace(' ', '')] ?? s.ink;
      else s.bad ??= unknownBracket(m[0]);
      i += m[0].length;
      continue;
    }
    if ((m = /^general/i.exec(rest))) { tokens.push({ t: 'general' }); i += 7; continue; }
    if ((m = /^(am\/pm|a\/p)/i.exec(rest))) { tokens.push({ t: 'half', s: m[0] }); i += m[0].length; continue; }
    if ((m = /^e([+-])(?=[0#?])/i.exec(rest))) { tokens.push({ t: 'power', plus: m[1] === '+' }); i += 2; continue; }
    if ((m = /^(y+|m+|d+|h+|s+)/i.exec(rest))) { tokens.push({ t: 'date', c: m[0][0].toLowerCase(), n: m[0].length }); i += m[0].length; continue; }
    const before = tokens[tokens.length - 1];
    if (before?.t === 'date' && before.c === 's' && (m = /^\.(0+)/.exec(rest))) { tokens.push({ t: 'fraction', n: m[1].length }); i += m[0].length; continue; }
    if (c === '0' || c === '#' || c === '?') tokens.push({ t: 'digit', c });
    else if (c === '.') tokens.push({ t: 'point' });
    else if (c === ',') tokens.push({ t: 'comma' });
    else if (c === '@') tokens.push({ t: 'at' });
    else if (c === '/' && before?.t === 'digit' && /^\/[0#?1-9]/.test(rest)) tokens.push({ t: 'slash' });
    else {
      if (c === '%') s.percents++;
      // These three stand for years and eras in other calendars, so Excel will not show them as letters.
      if (/[beg]/i.test(c)) s.bad ??= LETTERS;
      if (c === '[') s.bad ??= 'There is a square bracket missing in this number format.';
      text(c);
    }
    i++;
  }
  const has = (t: Token['t']) => tokens.some((x) => x.t === t);
  if (has('date') && (has('digit') || has('general'))) s.bad ??= LETTERS;
  s.kind = has('date') || has('half') ? 'date' : has('at') ? 'text' : has('general') ? 'general' : has('slash') ? 'fraction' : has('power') ? 'power' : 'number';
  if (s.kind === 'date') nameMinutes(tokens);
  return s;
}

/** An m right after hours or right before seconds means minutes. Anywhere else it is a month. */
function nameMinutes(tokens: Token[]): void {
  const parts = tokens.filter((x): x is Extract<Token, { t: 'date' }> => x.t === 'date');
  parts.forEach((p, i) => { if (p.c === 'm' && p.n <= 2 && !p.total && (parts[i - 1]?.c === 'h' || parts[i + 1]?.c === 's')) p.c = 'n'; });
}

const cache = new Map<string, Section[]>();
function sections(code: string): Section[] {
  let s = cache.get(code);
  if (!s) cache.set(code, (s = sectionsOf(code).map(readSection)));
  return s;
}

/** Why Excel would not take a number format, in words, or null when it is fine. Ask before putting one that a person typed on a cell. */
export function formatTrouble(code: string): string | null {
  if (sectionsOf(code).length > 4) return 'A number format has at most four parts: positive; negative; zero; text.';
  return sections(code).find((s) => s.bad)?.bad ?? null;
}

// ---------------------------------------------------------------------------------------------- numbers

/** The digits of a positive number rounded to so many decimals, before and after the point. Past 15 digits Excel has only zeros to show. */
function digitsOf(x: number, decimals: number): [whole: string, part: string] {
  const [m, e] = x.toExponential(14).split('e'), at = Number(e) + 1;
  let all = m.replace('.', '').slice(0, 15), point = at;
  const keep = point + decimals;
  if (keep < all.length) {
    // Rounded on the digits themselves, so that 1.005 goes to 1.01. Halves go up.
    const up = keep >= 0 && all.charCodeAt(keep) >= 53, kept = all.slice(0, Math.max(0, keep));
    all = up ? String(BigInt(kept || '0') + 1n).padStart(kept.length, '0') : kept;
    if (up && all.length > kept.length) point++;
  }
  const whole = point > 0 ? all.slice(0, point).padEnd(point, '0') : '';
  const part = (point > 0 ? all.slice(point) : '0'.repeat(-point) + all).padEnd(decimals, '0').slice(0, decimals);
  return [whole.replace(/^0+/, ''), part];
}

/** Lays digits onto the 0, # and ? of a format from the right, with the text in between staying where it is. */
function lay(tokens: Token[], digits: string, commas: boolean): string[] {
  const slots = tokens.flatMap((t, i) => (t.t === 'digit' ? [i] : [])), out = tokens.map((t) => (t.t === 'text' ? t.s : ''));
  let left = digits, placed = 0;
  const comma = (s: string): string => (commas && placed > 0 && placed % 3 === 0 && /\d/.test(s) ? s + ',' : s);
  for (let k = slots.length - 1; k >= 0; k--) {
    const i = slots[k], { c } = tokens[i] as { c: string };
    let s = left ? left[left.length - 1] : c === '0' ? '0' : c === '?' ? ' ' : '';
    left = left.slice(0, -1);
    s = comma(s);
    placed++;
    if (k === 0) while (left) { s = comma(left[left.length - 1]) + s; left = left.slice(0, -1); placed++; }
    out[i] = s;
  }
  return out;
}
/** Decimals are filled from the left. A # at the end drops its zeros, a ? leaves a space. */
function layDecimals(tokens: Token[], digits: string): string[] {
  const end = digits.replace(/0+$/, '').length;
  let i = 0;
  return tokens.map((t) => {
    if (t.t !== 'digit') return t.t === 'text' ? t.s : '';
    const d = digits[i] ?? '0', gone = i++ >= end;
    return gone ? (t.c === '0' ? '0' : t.c === '?' ? ' ' : '') : d;
  });
}

const isDigit = (t: Token): boolean => t.t === 'digit';
const count = (tokens: Token[]): number => tokens.filter(isDigit).length;

/** Commas after the last digit divide by a thousand each. A comma between digits asks for commas in the number. */
function commasIn(tokens: Token[]): { grouped: boolean; thousands: number } {
  const point = tokens.findIndex((t) => t.t === 'point'), whole = point < 0 ? tokens.length : point;
  let grouped = false, thousands = 0;
  tokens.forEach((t, i) => {
    if (t.t !== 'comma') return;
    const before = tokens.slice(0, i).some(isDigit), after = tokens.slice(i + 1, i < whole ? whole : undefined).some(isDigit);
    if (before && after) grouped = true;
    else if (before) thousands++;
  });
  return { grouped, thousands };
}

function writeNumber(x: number, s: Section): string[] {
  const point = s.tokens.findIndex((t) => t.t === 'point'), whole = point < 0 ? s.tokens : s.tokens.slice(0, point), part = point < 0 ? [] : s.tokens.slice(point + 1);
  const { grouped, thousands } = commasIn(s.tokens), [a, b] = digitsOf((x * 100 ** s.percents) / 1000 ** thousands, count(part));
  const front = lay(whole, a, grouped);
  if (!count(whole) && a && point >= 0) front.push(a);
  return point < 0 ? front : [...front, '.', ...layDecimals(part, b)];
}

/** 1.23E+04. With several places in front, as in ##0.0E+0, the power goes up in steps of that many. */
function writePower(x: number, s: Section): string[] {
  const at = s.tokens.findIndex((t) => t.t === 'power'), power = s.tokens[at] as Extract<Token, { t: 'power' }>, front = s.tokens.slice(0, at), back = s.tokens.slice(at + 1);
  const point = front.findIndex((t) => t.t === 'point'), whole = point < 0 ? front : front.slice(0, point), decimals = point < 0 ? 0 : count(front.slice(point + 1)), step = Math.max(1, count(whole));
  let e = x === 0 ? 0 : Math.floor(Number(x.toExponential(14).split('e')[1]) / step) * step;
  if (x !== 0 && digitsOf(x / 10 ** e, decimals)[0].length > step) e += step;
  const mantissa = writeNumber(x / 10 ** e, { ...s, tokens: front, percents: 0 });
  return [...mantissa, 'E', e < 0 ? '-' : power.plus ? '+' : '', ...lay(back, String(Math.abs(e)).replace(/^0$/, ''), false)];
}

/** 1 1/2, or 99 16/32 when the format fixes the bottom number. */
function writeFraction(x: number, s: Section): string[] {
  const at = s.tokens.findIndex((t) => t.t === 'slash'), after = s.tokens.slice(at + 1);
  let start = at;
  while (start > 0 && isDigit(s.tokens[start - 1])) start--;
  const top = s.tokens.slice(start, at), front = s.tokens.slice(0, start), mixed = count(front) > 0;
  const fixed = after[0]?.t === 'text' ? Number(/^\d+/.exec(after[0].s)?.[0] ?? 0) : 0, places = fixed ? String(fixed).length : after.findIndex((t) => !isDigit(t)) < 0 ? after.length : after.findIndex((t) => !isDigit(t));
  const whole = mixed ? Math.floor(x + 1e-12) : 0, rest = x - whole;
  let best = [0, 1], gap = Infinity;
  for (let d = fixed || 1; d <= (fixed || 10 ** places - 1); d++) {
    const n = Math.round(rest * d), off = Math.abs(rest - n / d);
    if (off < gap - 1e-12) { best = [n, d]; gap = off; }
  }
  const [n, d] = best, carried = mixed && n === d ? 1 : 0, shown = n - carried * d;
  const head = lay(front, String(whole + carried).replace(/^0$/, mixed && shown ? '' : '0'), false);
  const tail = fixed ? [(after[0] as { s: string }).s.replace(/^\d+/, ''), ...after.slice(1).map((t) => (t.t === 'text' ? t.s : ''))] : after.slice(places).map((t) => (t.t === 'text' ? t.s : ''));
  if (mixed && shown === 0) return [...head, ' '.repeat(top.length + 1 + places), ...tail];
  return [...head, String(shown).padStart(top.length, top.some((t) => t.t === 'digit' && t.c === '0') ? '0' : ' '), '/', String(d).padEnd(places, ' '), ...tail];
}

function writeDate(x: number, s: Section): string[] | null {
  if (x < 0 || x >= LAST_DAY + 1) return null;
  const parts = s.tokens.find((t): t is Extract<Token, { t: 'fraction' }> => t.t === 'fraction')?.n ?? 0, unit = 10 ** parts;
  const ticks = Math.round(x * 86400 * unit), seconds = Math.floor(ticks / unit), day = Math.floor(seconds / 86400), d = dateOf(day), t = clockOf((seconds % 86400) / 86400);
  const half = s.tokens.some((k) => k.t === 'half'), hour = half ? t.hour % 12 || 12 : t.hour, two = (n: number, wide: boolean) => String(n).padStart(wide ? 2 : 1, '0');
  return s.tokens.map((k) => {
    if (k.t === 'text') return k.s;
    if (k.t === 'half') { const mark = k.s.length > 3 ? (t.hour < 12 ? 'AM' : 'PM') : t.hour < 12 ? 'A' : 'P'; return k.s[0] === 'a' ? mark.toLowerCase() : mark; }
    if (k.t === 'fraction') return '.' + String(ticks % unit).padStart(parts, '0');
    if (k.t !== 'date') return k.t === 'point' ? '.' : k.t === 'comma' ? ',' : k.t === 'slash' ? '/' : k.t === 'digit' ? k.c : '';
    const wide = k.n > 1;
    if (k.total) return String(k.c === 'h' ? Math.floor(seconds / 3600) : k.c === 'm' ? Math.floor(seconds / 60) : seconds).padStart(k.n, '0');
    switch (k.c) {
      case 'y': return k.n > 2 ? String(d.year) : two(d.year % 100, true);
      case 'm': return k.n > 4 ? MONTHS[d.month - 1][0] : k.n === 4 ? MONTHS[d.month - 1] : k.n === 3 ? MONTHS[d.month - 1].slice(0, 3) : two(d.month, wide);
      case 'd': return k.n > 3 ? WEEKDAYS[weekdayOf(day)] : k.n === 3 ? WEEKDAYS[weekdayOf(day)].slice(0, 3) : two(d.day, wide);
      case 'h': return two(hour, wide);
      case 'n': return two(t.minute, wide);
      default: return two(t.second, wide);
    }
  });
}

// ---------------------------------------------------------------------------------------------- General

const trimZeros = (s: string): string => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);
function scientific(x: number, room: number): string | null {
  for (let decimals = 5; decimals >= 0; decimals--) {
    const [m, e] = x.toExponential(decimals).split('e'), s = `${trimZeros(m)}E${e[0]}${e.slice(1).padStart(2, '0')}`;
    if (s.length <= room) return s;
  }
  return null;
}
/**
 * General shows as many decimals as fit, and never more than 11 characters without the sign. Whole numbers past 11 digits, and small ones that would
 * lose their digits, go into E notation. `width` is how many characters the cell has room for; null means it has to be filled with # signs.
 */
export function generalText(x: number, width = 255): string | null {
  if (x === 0) return width < 1 ? null : '0';
  const sign = x < 0 ? 1 : 0, room = Math.min(11 + sign, Math.floor(width)), size = Math.abs(x);
  if (size >= 1e11 - 0.5 || size < 1e-9) return scientific(x, room);
  const whole = size < 1 ? 1 : Math.floor(Math.log10(size) + 1e-12) + 1, decimals = Math.min(9, room - sign - whole - 1);
  const plain = trimZeros(digitsText(size, Math.max(0, decimals)));
  if (plain.length + sign > room) return scientific(x, room);
  // 0.00001234 would show as 0.000012, so it goes to 1.234E-05 as soon as digits are lost.
  if (size < 1e-4 && Math.abs(Number(plain) - size) > size * 1e-9) return scientific(x, room) ?? '0';
  return plain === '0' ? '0' : (sign ? '-' : '') + plain;
}
const digitsText = (x: number, decimals: number): string => { const [a, b] = digitsOf(x, decimals); return (a || '0') + (b ? '.' + b : ''); };

// ---------------------------------------------------------------------------------------------- putting it together

const passes = (x: number, w: NonNullable<Section['when']>): boolean =>
  w.sign === '<' ? x < w.limit : w.sign === '>' ? x > w.limit : w.sign === '<=' ? x <= w.limit : w.sign === '>=' ? x >= w.limit : w.sign === '<>' ? x !== w.limit : x === w.limit;

/** The section a number uses, and whether it has to bring its own minus sign. */
function sectionFor(x: number, all: Section[]): [Section | null, minus: boolean] {
  const last = all[all.length - 1], usable = last.kind === 'text' && all.length < 4 ? all.slice(0, -1) : all.slice(0, 3);
  if (!usable.length) return [null, x < 0];
  if (usable.some((s) => s.when)) {
    const [a, b, c] = usable, first = a.when ?? { sign: '>', limit: 0 }, second = b?.when ?? (a.when ? undefined : { sign: '<', limit: 0 });
    const s = passes(x, first) ? a : b && (!second || passes(x, second)) ? b : (c ?? b ?? null), w = s === a ? first : second;
    // A section that only negative numbers can reach is expected to show them its own way.
    return [s, x < 0 && !(s && w && s !== c && ((w.sign === '<' && w.limit <= 0) || (w.sign === '<=' && w.limit < 0) || (w.sign === '=' && w.limit < 0)))];
  }
  if (x > 0 || usable.length === 1) return [usable[0], x < 0];
  return x < 0 ? [usable[1], false] : [usable[2] ?? usable[0], false];
}

/** How a value looks in a cell. */
export interface Shown {
  text: string;
  /** The color the number format asks for, as in [Red]. */
  ink?: Ink;
  /** Where a * in the format stretches: the text before this index sits at the left edge of the cell, and the rest at the right. */
  split?: number;
}

function assemble(parts: string[], tokens: Token[], minus: boolean): { text: string; split?: number } {
  const at = tokens.findIndex((t) => t.t === 'fill'), text = (minus ? '-' : '') + parts.join('');
  return at < 0 ? { text } : { text, split: (minus ? 1 : 0) + parts.slice(0, at).join('').length };
}

function shownNumber(x: number, code: string, width?: number): Shown | null {
  const all = sections(code), [s, minus] = sectionFor(x, all), size = Math.abs(x);
  if (!s || s.bad) { const g = generalText(x, width); return g === null ? null : { text: g }; }
  const ink = s.ink ? { ink: s.ink } : {};
  if (s.kind === 'text' || s.kind === 'general') {
    const g = generalText(minus && s.tokens.length === 1 ? x : size, width);
    if (g === null) return null;
    return { ...assemble(s.tokens.map((t) => (t.t === 'text' ? t.s : t.t === 'general' || t.t === 'at' ? g : '')), s.tokens, minus && s.tokens.length > 1), ...ink };
  }
  const parts = s.kind === 'date' ? writeDate(x, s) : s.kind === 'fraction' ? writeFraction(size, s) : s.kind === 'power' ? writePower(size, s) : writeNumber(size, s);
  return parts && { ...assemble(parts, s.tokens, minus && s.kind !== 'date' && s.tokens.length > 0), ...ink };
}

/**
 * A value as its cell shows it. `width` is the room in characters, as in a column width: a number that does not fit turns into # signs, as in Excel.
 * General numbers lose decimals first.
 */
export function show(value: Value, num = 'General', width?: number): Shown {
  if (value === null) return { text: '' };
  if (typeof value === 'boolean') return { text: value ? 'TRUE' : 'FALSE' };
  if (isErr(value)) return { text: value.err };
  if (typeof value === 'string') return { text: textThrough(value, num) };
  const s = shownNumber(value, num || 'General', width), full = Math.max(1, Math.floor(width ?? 8));
  // The space a _) leaves may hang over the edge.
  return s && (width === undefined || s.text.trimEnd().length <= Math.max(1, Math.floor(width))) ? s : { text: '#'.repeat(full) };
}
function textThrough(value: string, code: string): string {
  const all = sections(code), s = all.length > 3 ? all[3] : all[all.length - 1];
  return s.kind === 'text' ? s.tokens.map((t) => (t.t === 'at' ? value : t.t === 'text' ? t.s : '')).join('') : all.length > 3 ? s.tokens.map((t) => (t.t === 'text' ? t.s : '')).join('') : value;
}

/** What the TEXT function gives: the whole number whatever the width, or null when Excel refuses the format or it cannot hold the number, as with a date before 1900. */
export function formatNumber(x: number | string, code: string): string | null {
  if (formatTrouble(code)) return null;
  return typeof x === 'string' ? textThrough(x, code) : code === '' ? '' : (shownNumber(x, code)?.text ?? null);
}
