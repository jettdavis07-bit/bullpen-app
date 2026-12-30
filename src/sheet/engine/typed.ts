/** Reads what a person typed into a cell the way Excel does: "12%", "$1,250", "(5)", "1/31/2027", "'007". And writes it back for the formula bar. */
import { clockOf, dateOf, dayNumber, daysInMonth, MONTHS, nowNumber } from './dates';

export interface Entry {
  /** The value, or the text of a formula with its equals sign. */
  value: string | number | boolean | null;
  formula?: true;
  /** The number format Excel gives the cell when it has none yet. */
  num?: string;
}

/**
 * A number as Excel writes it inside text and in a formula: up to 15 digits, and E notation only when it would run past 20 characters.
 * 0.1 + 0.2 is "0.3".
 */
export function numberText(x: number): string {
  if (Number.isInteger(x) && Math.abs(x) < 1e15) return String(x === 0 ? 0 : x);
  const s = String(Number(x.toPrecision(15)));
  const m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(s);
  if (!m) return s;
  const power = Number(m[4]), digits = m[2] + (m[3] ?? '');
  if (power < 0 && digits.length - power <= 20) return `${m[1]}0.${'0'.repeat(-power - 1)}${digits}`;
  return `${m[1]}${m[2]}${m[3] ? '.' + m[3] : ''}E${power < 0 ? '-' : '+'}${String(Math.abs(power)).padStart(2, '0')}`;
}

/**
 * A number as Excel takes it in: the first 15 digits count, and any after them turn into zeros. 1234567890123456 goes in as 1234567890123450.
 * `shift` moves the point to the left, which is how "7.4%" becomes exactly 0.074 without a division that leaves dust behind.
 */
export function numberFrom(digits: string, shift = 0): number {
  if (shift === 0 && digits.length < 16) return Number(digits);
  const [mantissa, power = '0'] = digits.split(/e/i);
  let kept = 0;
  const cut = mantissa.replace(/\d/g, (d) => (kept > 0 || d !== '0' ? (++kept > 15 ? '0' : d) : d));
  return Number(`${cut}e${Number(power) - shift}`);
}

interface Reading { value: number; num?: string }

const MONEY = ['$#,##0_);[Red]($#,##0)', '$#,##0.00_);[Red]($#,##0.00)'];
const PLAIN = /^(\d+(?:,\d{3})*)?(\.\d*)?(e[+-]?\d+)?$/i;

/** Numbers with a sign, parentheses, a dollar sign, commas or a percent sign around them. */
function readAmount(text: string): Reading | null {
  let s = text, negative = false;
  const wrapped = /^\((.*)\)$/.exec(s);
  if (wrapped) { negative = true; s = wrapped[1].trim(); }
  let money = false, percent = false, signs = 0;
  for (;;) {
    if (!money && s.startsWith('$')) money = true;
    else if (!wrapped && !signs && /^[+-]/.test(s)) { signs++; negative = s[0] === '-'; }
    else if (!percent && s.startsWith('%')) percent = true;
    else break;
    s = s.slice(1).trimStart();
  }
  if (!percent && s.endsWith('%')) { percent = true; s = s.slice(0, -1).trimEnd(); }
  const m = PLAIN.exec(s);
  if (!m || (!m[1] && !/\d/.test(m[2] ?? '')) || (money && percent)) return null;
  const size = numberFrom(s.replace(/,/g, ''), percent ? 2 : 0), value = (negative ? -size : size) || 0;
  if (!Number.isFinite(value)) return null;
  const cents = /\d/.test(m[2] ?? '');
  const num = percent ? (cents ? '0.00%' : '0%') : money ? MONEY[Number(cents)] : m[3] ? '0.00E+00' : m[1]?.includes(',') ? (cents ? '#,##0.00' : '#,##0') : undefined;
  return { value, num };
}

function readFraction(s: string): Reading | null {
  const m = /^([+-]?)(\d+) (\d{1,3})\/(\d{1,3})$/.exec(s);
  if (!m || Number(m[4]) === 0) return null;
  return { value: (m[1] === '-' ? -1 : 1) * (Number(m[2]) + Number(m[3]) / Number(m[4])), num: Math.max(m[3].length, m[4].length) > 1 ? '# ??/??' : '# ?/?' };
}

const monthNamed = (word: string): number => (word.length < 3 ? 0 : MONTHS.findIndex((m) => m.toLowerCase().startsWith(word.toLowerCase())) + 1);
/** Excel's rule for two digits: 00 to 29 are 2000 to 2029, and 30 to 99 are 1930 to 1999. */
const fullYear = (y: string): number => (y.length > 2 ? Number(y) : Number(y) + (Number(y) < 30 ? 2000 : 1900));

function readDate(s: string): Reading | null {
  const date = (year: number, month: number, day: number, num: string): Reading | null =>
    year >= 1900 && year <= 9999 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month) ? { value: dayNumber(year, month, day), num } : null;
  const thisYear = () => dateOf(nowNumber()).year;
  let m = /^(\d{1,2})([/-])(\d{1,2})\2(\d{4}|\d{2})$/.exec(s);
  if (m) return date(fullYear(m[4]), Number(m[1]), Number(m[3]), 'm/d/yyyy');
  m = /^(\d{4})([/-])(\d{1,2})\2(\d{1,2})$/.exec(s);
  if (m) return date(Number(m[1]), Number(m[3]), Number(m[4]), 'm/d/yyyy');
  m = /^(\d{1,2})[/-](\d{4})$/.exec(s);
  if (m) return date(Number(m[2]), Number(m[1]), 1, 'mmm-yy');
  m = /^(\d{1,2})[/-](\d{1,2})$/.exec(s);
  if (m) return date(thisYear(), Number(m[1]), Number(m[2]), 'd-mmm');
  m = /^(\d{1,2})[ -]([A-Za-z]{3,9})(?:[ -](\d{4}|\d{2}))?$/.exec(s);
  if (m) return m[3] ? date(fullYear(m[3]), monthNamed(m[2]), Number(m[1]), 'd-mmm-yy') : date(thisYear(), monthNamed(m[2]), Number(m[1]), 'd-mmm');
  m = /^([A-Za-z]{3,9})[ -](\d{1,2})(?:,? (\d{4}))$/.exec(s);
  if (m) return date(Number(m[3]), monthNamed(m[1]), Number(m[2]), 'd-mmm-yy');
  m = /^([A-Za-z]{3,9})[ -]?(\d{4})$/.exec(s);
  if (m) return date(Number(m[2]), monthNamed(m[1]), 1, 'mmm-yy');
  m = /^([A-Za-z]{3,9})[ -](\d{1,2})$/.exec(s);
  // "Jan-27" is January 27 of this year to Excel, and not January 2027. "Jan-32" cannot be a day, so it is January 1932.
  if (m) return date(thisYear(), monthNamed(m[1]), Number(m[2]), 'd-mmm') ?? date(fullYear(m[2].padStart(2, '0')), monthNamed(m[1]), 1, 'mmm-yy');
  return null;
}

function readClock(s: string): Reading | null {
  const m = /^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?(?: (am|pm|a|p))?$/i.exec(s);
  if (!m || (!m[2] && !m[4])) return null;
  const half = m[4]?.[0].toLowerCase(), hour = Number(m[1]), minute = Number(m[2] ?? 0), second = Number(m[3] ?? 0);
  if (minute > 59 || second > 59 || (half ? hour < 1 || hour > 12 : hour > 23)) return null;
  const h = half ? (hour % 12) + (half === 'p' ? 12 : 0) : hour;
  return { value: (h * 3600 + minute * 60 + second) / 86400, num: `h:mm${m[3] ? ':ss' : ''}${half ? ' AM/PM' : ''}` };
}

function readNumeric(text: string): Reading | null {
  const s = text.trim();
  if (!/\d/.test(s)) return null;
  const quick = readAmount(s) ?? readFraction(s) ?? readDate(s) ?? readClock(s);
  if (quick) return quick;
  const m = /^(\S+)\s+(\d{1,2}:\d{2}.*)$/.exec(s), day = m && readDate(m[1]), clock = m && readClock(m[2]);
  return day && clock ? { value: day.value + clock.value, num: 'm/d/yyyy h:mm' } : null;
}

/** The number in a piece of text, or null. "12%" is 0.12 and "1/31/2027" is a day number. This is how Excel reads text in the middle of a sum. */
export const readPlain = (text: string): number | null => readNumeric(text)?.value ?? null;

/** Whether a number format shows a percentage, or a date or time. Text in quotes and after a backslash does not count. */
const bare = (num: string): string => num.replace(/"[^"]*"|\\.|_.|\*.|\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '');
export const isPercent = (num: string | undefined): boolean => !!num && bare(num).includes('%');
export const isDate = (num: string | undefined): boolean => !!num && !/^general$/i.test(num) && /[dmyhs]/i.test(bare(num).split(';')[0].replace(/general/gi, ''));

/**
 * What a cell should hold after this is typed into it. `num` is the number format the cell already has.
 * In a cell that shows percentages 12 means 12%, and so does 0.12: Excel divides by 100 from 1 up.
 * Bankers start formulas with a plus sign: "+B4*2" goes in as "=+B4*2". `reads` says whether what follows an equals sign makes a formula.
 */
export function readEntry(text: string, num: string | undefined, reads: (formula: string) => boolean): Entry {
  if (text === '') return { value: null };
  if (num === '@') return { value: text };
  if (text[0] === "'") return { value: text.slice(1) };
  const s = text.trim();
  if (s[0] === '=' && s.length > 1) return { value: s, formula: true };
  if (/^true$/i.test(s)) return { value: true };
  if (/^false$/i.test(s)) return { value: false };
  if (/^#(DIV\/0!|N\/A|NAME\?|NUM!|REF!|VALUE!)$/i.test(s)) return { value: '=' + s.toUpperCase(), formula: true };
  const number = readNumeric(s);
  if (number) return isPercent(num) && !s.includes('%') && !isDate(number.num) && Math.abs(number.value) >= 1 ? { value: numberFrom(numberText(number.value), 2) } : number;
  return /^[+-]./s.test(s) && reads('=' + s) ? { value: '=' + s, formula: true } : { value: text };
}

/** What the formula bar shows for a value that was typed: "12.5%" in a cell that shows percentages, "1/31/2027" in one that shows dates, "'007" for text that would read as a number. */
export function entryText(value: string | number | boolean | null, num: string | undefined, reads: (formula: string) => boolean): string {
  if (value === null) return '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'string') {
    const again = readEntry(value, num, reads);
    return again.value === value && !again.formula ? value : `'${value}`;
  }
  if (isPercent(num)) return `${numberText(value * 100)}%`;
  if (isDate(num) && value >= 0) {
    const d = dateOf(value), t = clockOf(value), hour = t.hour % 12 || 12, two = (n: number) => String(n).padStart(2, '0');
    const day = `${d.month}/${d.day}/${d.year}`, clock = `${hour}:${two(t.minute)}:${two(t.second)} ${t.hour < 12 ? 'AM' : 'PM'}`;
    return value < 1 ? clock : Number.isInteger(value) ? day : `${day} ${clock}`;
  }
  return numberText(value);
}
