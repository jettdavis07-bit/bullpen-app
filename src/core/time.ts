/** Dates and times, always local. A day is a string like "2027-01-14". */

let offset = 0;
/** The current time. Tests and the preview can move it. */
export const now = (): number => Date.now() + offset;
export function setClock(at: number | null): void { offset = at == null ? 0 : at - Date.now(); }

export type Day = string;
export const MINUTE = 60_000, HOUR = 3_600_000, DAY = 86_400_000;
const two = (n: number): string => String(n).padStart(2, '0');

export const dayOf = (t: number | Date): Day => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
/** A day runs until 4 in the morning, so a late night belongs to the day it started. */
export const today = (): Day => dayOf(now() - 4 * HOUR);
export const noon = (day: Day): Date => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (day: Day, n: number): Day => { const d = noon(day); d.setDate(d.getDate() + n); return dayOf(d); };
export const daysBetween = (a: Day, b: Day): number => Math.round((noon(b).getTime() - noon(a).getTime()) / DAY);
export const isDay = (s: unknown): s is Day => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dayOf(noon(s)) === s;
/** Monday of the week the day is in. */
export const weekOf = (day: Day): Day => addDays(day, -((noon(day).getDay() + 6) % 7));

const format = (day: Day, o: Intl.DateTimeFormatOptions): string => noon(day).toLocaleDateString('en-US', o);
export const longDay = (day: Day): string => format(day, { weekday: 'long', month: 'long', day: 'numeric' });
export const shortDay = (day: Day): string => format(day, { month: 'short', day: 'numeric' });
export const weekday = (day: Day): string => format(day, { weekday: 'long' });

/** "today", "tomorrow", "on Thursday", "on Jan 14", "3 days ago". */
export function near(day: Day, from: Day = today()): string {
  const n = daysBetween(from, day);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  if (n < 0) return n > -14 ? `${-n} days ago` : `on ${shortDay(day)}`;
  return n < 7 ? `on ${weekday(day)}` : `on ${shortDay(day)}`;
}
/** "today", "tomorrow", "in 6 days", "in 5 weeks". For counting down. */
export function inDays(day: Day, from: Day = today()): string {
  const n = daysBetween(from, day);
  return n <= 0 ? near(day, from) : n === 1 ? 'tomorrow' : n < 21 ? `in ${n} days` : n < 63 ? `in ${Math.round(n / 7)} weeks` : `in ${Math.round(n / 30.4)} months`;
}
export const timeOfDay = (t: number): string => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
/** "09:30" as "9:30 AM". */
export function clockText(hm: string): string { const m = /^(\d{1,2}):(\d{2})/.exec(hm); return m ? timeOfDay(new Date(2026, 0, 5, +m[1], +m[2]).getTime()) : ''; }
