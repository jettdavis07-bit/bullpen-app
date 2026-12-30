/** Dates as day numbers, counted the way Excel counts them: 1 is January 1, 1900, and the time of day is the fraction. */
import { now } from '~/core/time';

export interface Day { year: number; month: number; day: number }

/** Days since 1970 for a date. Months past 12 and days past the end of a month run on into the next, so month 14 is February of the year after. */
function daysSince1970(year: number, month: number, day: number): number {
  const y = year + Math.floor((month - 1) / 12), m = ((((month - 1) % 12) + 12) % 12) + 1;
  const shifted = m <= 2 ? y - 1 : y, era = Math.floor(shifted / 400), inEra = shifted - era * 400;
  const dayOfYear = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  return era * 146097 + inEra * 365 + Math.floor(inEra / 4) - Math.floor(inEra / 100) + dayOfYear - 719468;
}

/** Excel believes in February 29, 1900, which never happened. Every day number from March 1, 1900 on is one higher because of it. */
const GHOST = 60;

/** `month` counts from 1. */
export function dayNumber(year: number, month: number, day: number): number {
  const n = daysSince1970(year, month, day) + 25568;
  return n >= GHOST ? n + 1 : n;
}

export function dateOf(serial: number): Day {
  const n = Math.floor(serial);
  if (n === GHOST) return { year: 1900, month: 2, day: 29 };
  if (n === 0) return { year: 1900, month: 1, day: 0 };
  const z = n - (n > GHOST ? 25569 : 25568) + 719468, era = Math.floor(z / 146097), inEra = z - era * 146097;
  const y = Math.floor((inEra - Math.floor(inEra / 1460) + Math.floor(inEra / 36524) - Math.floor(inEra / 146096)) / 365);
  const dayOfYear = inEra - (365 * y + Math.floor(y / 4) - Math.floor(y / 100)), mp = Math.floor((5 * dayOfYear + 2) / 153);
  const month = mp < 10 ? mp + 3 : mp - 9;
  return { year: y + era * 400 + (month <= 2 ? 1 : 0), month, day: dayOfYear - Math.floor((153 * mp + 2) / 5) + 1 };
}

export const isLeap = (year: number): boolean => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
export const daysInMonth = (year: number, month: number): number => (month === 2 ? (isLeap(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31);
export const isMonthEnd = (d: Day): boolean => d.day === daysInMonth(d.year, d.month);

/** The last day Excel can hold: December 31, 9999. */
export const LAST_DAY = 2_958_465;

/** The same day of the month, some months away, or the last day when that month is shorter. */
export function addMonths(serial: number, months: number): number {
  const d = dateOf(serial), n = d.year * 12 + d.month - 1 + months, year = Math.floor(n / 12), month = n - year * 12 + 1;
  return dayNumber(year, month, Math.min(d.day, daysInMonth(year, month)));
}

/** 0 for Sunday to 6 for Saturday. */
export const weekdayOf = (serial: number): number => (((Math.floor(serial) - 1) % 7) + 7) % 7;

export interface Clock { hour: number; minute: number; second: number }
/** The time of day, to the nearest second. */
export function clockOf(serial: number): Clock {
  const s = Math.round((serial - Math.floor(serial)) * 86400) % 86400;
  return { hour: Math.floor(s / 3600), minute: Math.floor(s / 60) % 60, second: s % 60 };
}

/** The day number of this moment, with the time of day as a fraction. Goes through the app's own clock, so tests can move it. */
export function nowNumber(): number {
  const d = new Date(now());
  return dayNumber(d.getFullYear(), d.getMonth() + 1, d.getDate()) + (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000) / 86400;
}
export const todayNumber = (): number => Math.floor(nowNumber());

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
