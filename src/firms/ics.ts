/**
 * A calendar file, the way RFC 5545 asks for it.
 *
 * Times are written in UTC. Every calendar program turns that into the hour on its own clock, while a named time zone is read
 * differently by Outlook, Google and Apple, and a time with no zone at all moves when the person travels.
 */
import { addDays, type Day } from '~/core/time';
import { moment } from './when';

export interface CalendarEvent {
  /** The same id again replaces the event and does not add a second one. */
  id: string;
  title: string;
  day: Day;
  /** "09:30". Left out: it takes the whole day. */
  time?: string;
  zone?: string;
  minutes?: number;
  place?: string;
  url?: string;
  about?: string;
  /** Minutes before the start, or before midnight for a whole day. */
  remind?: number;
  /** Goes up each time the event changes, so that a calendar takes the newer one. */
  version?: number;
}

const bytes = new TextEncoder();
/** No line may be longer than 75 bytes. A longer one goes on after a line break and a space, and never in the middle of a letter. */
export function fold(line: string): string {
  let out = '', used = 0;
  for (const c of line) {
    const n = bytes.encode(c).length;
    if (used + n > 75) { out += '\r\n '; used = 1; }
    out += c; used += n;
  }
  return out;
}
/** Commas, semicolons and backslashes mean something in this format, so in words they need a backslash. */
export const escaped = (s: string): string => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n?|\n/g, '\\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
export const utc = (t: number): string => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
const date = (d: Day): string => d.replace(/-/g, '');

function one(e: CalendarEvent, stamp: number): string[] {
  const start = e.time && e.zone ? moment(e.day, e.time, e.zone) : null, web = e.url && /^https:\/\//.test(e.url) ? e.url.replace(/\s/g, '') : null;
  return [
    'BEGIN:VEVENT', `UID:${e.id}@bullpen`, `DTSTAMP:${utc(stamp)}`, `SEQUENCE:${e.version ?? 0}`,
    ...(start == null ? [`DTSTART;VALUE=DATE:${date(e.day)}`, `DTEND;VALUE=DATE:${date(addDays(e.day, 1))}`, 'TRANSP:TRANSPARENT'] : [`DTSTART:${utc(start)}`, `DTEND:${utc(start + (e.minutes ?? 60) * 60_000)}`]),
    `SUMMARY:${escaped(e.title)}`, ...(e.place ? [`LOCATION:${escaped(e.place)}`] : []), ...(web ? [`URL:${web}`] : []), ...(e.about ? [`DESCRIPTION:${escaped(e.about)}`] : []),
    ...(e.remind != null ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escaped(e.title)}`, `TRIGGER:-PT${e.remind}M`, 'END:VALARM'] : []),
    'END:VEVENT',
  ];
}

export function calendarFile(events: readonly CalendarEvent[], stamp: number): string {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bullpen//Interview dates//EN', 'CALSCALE:GREGORIAN', ...events.flatMap((e) => one(e, stamp)), 'END:VCALENDAR'].map((l) => fold(l) + '\r\n').join('');
}
