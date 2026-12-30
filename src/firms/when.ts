/** Days as people write them, and what an hour in one city is in another. The browser knows every time zone and its summer time. */
import { addDays, clockText, daysBetween, isDay, longDay, MINUTE, type Day } from '~/core/time';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const two = (n: number): string => String(n).padStart(2, '0');
const year = (y: string): number => (y.length === 2 ? 2000 + +y : +y);
const real = (y: number, m: number, d: number): Day | null => { const s = `${y}-${two(m)}-${two(d)}`; return y > 1990 && y < 2100 && isDay(s) ? s : null; };

/** Reads "2027-01-15", "1/15/2027", "1/15", "Jan 15, 2027", "Fri 15 January". Null for "Rolling" and anything else that is not a day. */
export function readDay(text: string, today: Day): Day | null {
  const s = text.trim().toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/, '').replace(/(\d)(st|nd|rd|th)\b/g, '$1');
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[t\s].*)?$/.exec(s);
  if (m) return real(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?:\s.*)?$/.exec(s))) return +m[1] > 12 ? real(year(m[3]), +m[2], +m[1]) : real(year(m[3]), +m[1], +m[2]);
  if ((m = /^(\d{1,2})\/(\d{1,2})$/.exec(s))) return soon(+m[1], +m[2], today);
  if ((m = /^([a-z]{3,9})\.?\s+(\d{1,2})(?:,?\s+(\d{4}|\d{2}))?(?:[,\s].*)?$/.exec(s)) && month(m[1])) return m[3] ? real(year(m[3]), month(m[1]), +m[2]) : soon(month(m[1]), +m[2], today);
  if ((m = /^(\d{1,2})[-\s]([a-z]{3,9})\.?(?:[-,\s]+(\d{4}|\d{2}))?(?:[,\s].*)?$/.exec(s)) && month(m[2])) return m[3] ? real(year(m[3]), month(m[2]), +m[1]) : soon(month(m[2]), +m[1], today);
  // A spreadsheet that lost its formatting: days since the end of 1899.
  if (/^[45]\d{4}(\.\d+)?$/.test(s)) return addDays('1899-12-30', Math.floor(+s));
  return null;
}
const month = (w: string): number => MONTHS.indexOf(w.slice(0, 3)) + 1;
/** No year given: the one that puts it closest ahead, or just behind. */
function soon(m: number, d: number, today: Day): Day | null {
  const y = +today.slice(0, 4), here = real(y, m, d) ?? real(y + 1, m, d);
  if (!here) return null;
  return daysBetween(today, here) < -60 ? real(y + 1, m, d) ?? here : daysBetween(today, here) > 305 ? real(y - 1, m, d) ?? here : here;
}

// ------------------------------------------------------------------------------------------------ time zones

export const ZONES: { id: string; name: string }[] = [
  { id: 'America/New_York', name: 'Eastern' }, { id: 'America/Chicago', name: 'Central' }, { id: 'America/Denver', name: 'Mountain' },
  { id: 'America/Phoenix', name: 'Arizona' }, { id: 'America/Los_Angeles', name: 'Pacific' }, { id: 'Europe/London', name: 'London' },
];
const CITIES: [RegExp, string][] = [
  [/\b(new york|nyc|manhattan|boston|charlotte|atlanta|miami|tampa|orlando|philadelphia|washington|d\.?c\.?|baltimore|richmond|raleigh|pittsburgh|cleveland|cincinnati|columbus|detroit|stamford|greenwich|hartford|toronto)\b/, 'America/New_York'],
  [/\b(houston|dallas|fort worth|austin|san antonio|midland|chicago|minneapolis|milwaukee|st\.? louis|kansas city|nashville|memphis|new orleans|tulsa|oklahoma city|birmingham|omaha)\b/, 'America/Chicago'],
  [/\b(denver|boulder|salt lake city)\b/, 'America/Denver'],
  [/\b(phoenix|scottsdale)\b/, 'America/Phoenix'],
  [/\b(los angeles|san francisco|san diego|seattle|portland|palo alto|menlo park|newport beach|irvine|las vegas)\b/, 'America/Los_Angeles'],
  [/\blondon\b/, 'Europe/London'],
];
/** The time zone of a city people recruit in, or null. */
export const zoneOf = (city: string): string | null => CITIES.find(([re]) => re.test(city.toLowerCase()))?.[1] ?? null;
export const deviceZone = (): string => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
export const isZone = (z: unknown): z is string => { try { return typeof z === 'string' && !!z && !!new Intl.DateTimeFormat('en-US', { timeZone: z }); } catch { return false; } };

const clocks = new Map<string, Intl.DateTimeFormat>();
/** What the clock on the wall says in `zone` at this moment, written as if it were UTC. */
function wall(t: number, zone: string): number {
  let f = clocks.get(zone);
  if (!f) clocks.set(zone, (f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })));
  const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
}
/** The moment when the clock in `zone` shows this day and time ("09:30"). */
export function moment(day: Day, time: string, zone: string): number {
  const [y, m, d] = day.split('-').map(Number), [h, min] = time.split(':').map(Number), want = Date.UTC(y, m - 1, d, h, min || 0);
  const first = want - (wall(want, zone) - want);
  // Near a change of clocks the first guess can use the wrong side of it. In the hour that is skipped, the later reading counts.
  const second = want - (wall(first, zone) - first);
  return second === first || wall(second, zone) === want ? second : Math.max(first, second);
}
/** The day and time a clock in `zone` shows at a moment. */
export function inZone(t: number, zone: string): { day: Day; time: string } { const s = new Date(wall(t, zone)).toISOString(); return { day: s.slice(0, 10), time: s.slice(11, 16) }; }

/** "Central", "Eastern", or the browser's own name for anywhere else. */
export function zoneName(zone: string): string {
  const known = ZONES.find((z) => z.id === zone);
  if (known) return known.name;
  try { return (new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'long' }).formatToParts(0).find((p) => p.type === 'timeZoneName')?.value ?? zone).replace(/ Standard Time| Time$/, ''); } catch { return zone; }
}

/** "10:00 AM", and when it is not the same hour here: "10:00 AM Central, 11:00 AM for you". */
export function clockWords(day: Day, time: string, zone: string, here = deviceZone()): string {
  if (!zone || zone === here) return clockText(time);
  const mine = inZone(moment(day, time, zone), here);
  if (mine.day === day && mine.time === time) return clockText(time);
  return `${clockText(time)} ${zoneName(zone)}, ${clockText(mine.time)}${mine.day === day ? '' : ` ${longDay(mine.day).split(',')[0]}`} for you`;
}

/** "in 40 minutes", "in 3 hours", or nothing when it is further away or over. */
export function soonWords(t: number, now: number): string {
  const min = Math.round((t - now) / MINUTE);
  if (min < 0 || min > 12 * 60) return '';
  if (min < 2) return 'now';
  return min < 100 ? `in ${min < 20 ? min : Math.round(min / 5) * 5} minutes` : `in about ${Math.round(min / 60)} hours`;
}
