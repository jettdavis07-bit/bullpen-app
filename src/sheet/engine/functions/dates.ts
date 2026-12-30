/** Dates: months ahead, days between, working days, and the ways of counting a year. */
import { addMonths, clockOf, dateOf, dayNumber, isLeap, isMonthEnd, LAST_DAY, nowNumber, todayNumber, weekdayOf, type Day } from '../dates';
import { isBlock, type Operand } from '../operand';
import { readPlain } from '../typed';
import type { Err, Value } from '../types';
import { isErr, NUM, toNumber, VALUE } from '../values';
import { fn, volatile, type Fn } from './define';
import { valuesIn } from './gather';

const valid = (n: number): number | Err => (n >= 0 && n <= LAST_DAY ? n : NUM);
/** Runs something on whole day numbers after checking that Excel can hold them. */
function onDays(days: number[], work: (...ds: number[]) => Value): Value {
  const whole = days.map(Math.floor);
  return whole.some((d) => d < 0 || d > LAST_DAY) ? NUM : work(...whole);
}

/** Thirty-day months. In the US way the last day of February counts as the 30th when it comes first, and a 31st as the 30th. */
export function days360(from: Day, to: Day, european: boolean): number {
  let a = from.day, b = to.day;
  if (european) { a = Math.min(a, 30); b = Math.min(b, 30); } else {
    if (from.month === 2 && isMonthEnd(from)) a = 30;
    if (b === 31 && a >= 30) b = 30;
    if (a === 31) a = 30;
  }
  return (to.year - from.year) * 360 + (to.month - from.month) * 30 + b - a;
}

const endsFebruary = (d: Day): boolean => d.month === 2 && isMonthEnd(d);
/** Thirty-day months the way YEARFRAC and the bond functions count them. From the end of February a 31st stays a 31st here, and in DAYS360 it does not: Excel's own functions disagree. */
export function days30(from: Day, to: Day): number {
  if (!endsFebruary(from)) return days360(from, to, false);
  return (to.year - from.year) * 360 + (to.month - from.month) * 30 + (endsFebruary(to) ? 0 : to.day - 30);
}

/** The part of a year between two dates. The bases: 0 is 30/360 US, 1 actual/actual, 2 actual/360, 3 actual/365, 4 is 30/360 European. */
export function yearFraction(start: number, end: number, basis: number): number {
  const [from, to] = start <= end ? [start, end] : [end, start], a = dateOf(from), b = dateOf(to), days = to - from;
  if (basis === 0) return days30(a, b) / 360;
  if (basis === 2) return days / 360;
  if (basis === 3) return days / 365;
  if (basis === 4) return days360(a, b, true) / 360;
  if (days === 0) return 0;
  const later = b.month > a.month || (b.month === a.month && b.day > a.day);
  if (a.year !== b.year && (b.year !== a.year + 1 || later)) {
    // More than a year apart: divide by the average length of all the years the period touches.
    return days / ((dayNumber(b.year + 1, 1, 1) - dayNumber(a.year, 1, 1)) / (b.year - a.year + 1));
  }
  const february29 = (y: number) => isLeap(y) && dayNumber(y, 2, 29) >= from && dayNumber(y, 2, 29) <= to;
  return days / (a.year === b.year ? (isLeap(a.year) ? 366 : 365) : february29(a.year) || february29(b.year) ? 366 : 365);
}

function difference(start: number, end: number, unit: string): number | Err {
  if (start > end) return NUM;
  const a = dateOf(start), b = dateOf(end), months = (b.year - a.year) * 12 + b.month - a.month - (b.day < a.day ? 1 : 0);
  switch (unit.toUpperCase()) {
    case 'D': return end - start;
    case 'M': return months;
    case 'Y': return Math.floor(months / 12);
    case 'YM': return months % 12;
    case 'MD': return b.day >= a.day ? b.day - a.day : end - dayNumber(b.year, b.month - 1, a.day);
    case 'YD': { const ahead = dayNumber(b.year, a.month, a.day); return end >= ahead ? end - ahead : end - dayNumber(b.year - 1, a.month, a.day); }
    default: return NUM;
  }
}

/** The dates in a list of holidays, or the first thing in it that is not a date. */
function holidaysIn(x: Operand | undefined): Set<number> | Err {
  const out = new Set<number>();
  if (x === undefined) return out;
  for (const v of valuesIn(x)) {
    if (v === null) continue;
    const n = isBlock(x) && typeof v === 'boolean' ? VALUE : toNumber(v);
    if (typeof n !== 'number') return n;
    out.add(Math.floor(n));
  }
  return out;
}
const isWorkday = (d: number, off: Set<number>): boolean => { const w = weekdayOf(d); return w > 0 && w < 6 && !off.has(d); };

function workdays(start: number, end: number, holidays: Operand | undefined): Value {
  const off = holidaysIn(holidays);
  if (isErr(off)) return off;
  const [from, to] = start <= end ? [start, end] : [end, start], weeks = Math.floor((to - from + 1) / 7);
  let n = weeks * 5;
  for (let d = from + weeks * 7; d <= to; d++) if (isWorkday(d, new Set())) n++;
  for (const d of off) if (d >= from && d <= to && isWorkday(d, new Set())) n--;
  return (start <= end ? n : -n) + 0;
}
function workday(start: number, days: number, holidays: Operand | undefined): Value {
  const off = holidaysIn(holidays), step = days < 0 ? -1 : 1;
  if (isErr(off)) return off;
  let d = start;
  for (let left = Math.abs(Math.trunc(days)); left > 0; ) {
    d += step;
    if (d < 0 || d > LAST_DAY) return NUM;
    if (isWorkday(d, off)) left--;
  }
  return d;
}

/** Which day a week starts on for each of Excel's codes, with Sunday as 0. */
const WEEK_START: Record<number, number> = { 1: 0, 2: 1, 3: 1, 11: 1, 12: 2, 13: 3, 14: 4, 15: 5, 16: 6, 17: 0 };
function weekday(d: number, type: number): number | Err {
  const from = WEEK_START[Math.trunc(type)];
  return from === undefined ? NUM : ((weekdayOf(d) - from + 7) % 7) + (Math.trunc(type) === 3 ? 0 : 1);
}
function weekNumber(d: number, type: number): number | Err {
  const t = Math.trunc(type);
  if (t === 21) {
    const thursday = d - ((weekdayOf(d) + 6) % 7) + 3;
    return 1 + Math.floor((thursday - dayNumber(dateOf(thursday).year, 1, 1)) / 7);
  }
  const from = t === 3 ? undefined : WEEK_START[t];
  if (from === undefined) return NUM;
  const newYear = dayNumber(dateOf(d).year, 1, 1);
  return 1 + Math.floor((d - newYear + ((weekdayOf(newYear) - from + 7) % 7)) / 7);
}

function dateFrom(year: number, month: number, day: number): number | Err {
  const y = Math.trunc(year);
  return y < 0 || y > 9999 ? NUM : valid(dayNumber(y < 1900 ? y + 1900 : y, Math.trunc(month), Math.trunc(day)));
}

export const DATES: Fn[] = [
  fn('DATE', 'A date from its year, month and day. Month 13 is January of the next year.', ['year:n', 'month:n', 'day:n'], dateFrom),
  fn('DATEDIF', 'Whole years, months or days between two dates: "Y", "M" or "D".', ['start_date:n', 'end_date:n', 'unit:t'], (a, b, unit) => onDays([a, b], (from, to) => difference(from, to, unit))),
  fn('DATEVALUE', 'Turns text that reads as a date into a date.', ['date_text:t'], (text) => { const n = readPlain(text); return n === null || !/[a-z/-]/i.test(text) ? VALUE : Math.floor(n); }),
  fn('DAY', 'The day of the month, from 1 to 31.', ['serial_number:n'], (d) => onDays([d], (n) => dateOf(n).day)),
  fn('DAYS', 'The number of days between two dates.', ['end_date:n', 'start_date:n'], (b, a) => onDays([b, a], (to, from) => to - from)),
  fn('DAYS360', 'Days between two dates when every month has 30, as corporate bonds count them.', ['start_date:n', 'end_date:n', 'method:b?'], (a, b, european = false) => onDays([a, b], (from, to) => days360(dateOf(from), dateOf(to), european))),
  fn('EDATE', 'The same day some months later, or earlier with a minus.', ['start_date:n', 'months:n'], (d, months) => onDays([d], (n) => valid(addMonths(n, Math.trunc(months))))),
  fn('EOMONTH', 'The last day of the month, some months away. EOMONTH(B4,12) runs a row of year ends.', ['start_date:n', 'months:n'], (d, months) => onDays([d], (n) => { const { year, month } = dateOf(n); return valid(dayNumber(year, month + Math.trunc(months) + 1, 0)); })),
  fn('HOUR', 'The hour of a time, from 0 to 23.', ['serial_number:n'], (d) => (d < 0 ? NUM : clockOf(d).hour)),
  fn('MINUTE', 'The minutes of a time.', ['serial_number:n'], (d) => (d < 0 ? NUM : clockOf(d).minute)),
  fn('MONTH', 'The month of a date, from 1 to 12.', ['serial_number:n'], (d) => onDays([d], (n) => dateOf(n).month)),
  fn('NETWORKDAYS', 'Working days between two dates, both included. Holidays can be listed.', ['start_date:n', 'end_date:n', 'holidays:r?'], (a, b, off) => onDays([a, b], (from, to) => workdays(from, to, off))),
  volatile(fn('NOW', 'The date and time right now.', [], () => nowNumber())),
  fn('SECOND', 'The seconds of a time.', ['serial_number:n'], (d) => (d < 0 ? NUM : clockOf(d).second)),
  fn('TIME', 'A time from its hours, minutes and seconds.', ['hour:n', 'minute:n', 'second:n'], (h, m, s) => { const t = Math.trunc(h) * 3600 + Math.trunc(m) * 60 + Math.trunc(s); return t < 0 ? NUM : (t % 86400) / 86400; }),
  volatile(fn('TODAY', 'Today’s date.', [], () => todayNumber())),
  fn('WEEKDAY', 'The day of the week as a number. With type 2, Monday is 1 and Sunday is 7.', ['serial_number:n', 'return_type:n?'], (d, type = 1) => onDays([d], (n) => weekday(n, type))),
  fn('WEEKNUM', 'The week of the year a date falls in. Type 21 is the ISO week.', ['serial_number:n', 'return_type:n?'], (d, type = 1) => onDays([d], (n) => weekNumber(n, type))),
  fn('WORKDAY', 'The date so many working days away.', ['start_date:n', 'days:n', 'holidays:r?'], (a, days, off) => onDays([a], (from) => workday(from, days, off))),
  fn('YEAR', 'The year of a date.', ['serial_number:n'], (d) => onDays([d], (n) => dateOf(n).year)),
  fn('YEARFRAC', 'The part of a year between two dates, as for a stub period. Basis 0 is 30/360, 1 is actual/actual, 3 is actual/365.', ['start_date:n', 'end_date:n', 'basis:n?'], (a, b, basis = 0) => { const how = Math.trunc(basis); return how < 0 || how > 4 ? NUM : onDays([a, b], (from, to) => yearFraction(from, to, how)); }),
];
