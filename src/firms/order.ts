/**
 * What the list of firms shows first, and what it says about each one. Nothing here counts days without contact, and a step whose
 * day has passed is still just a step with a date.
 */
import { dates, type DateItem } from '~/core/app';
import { list } from '~/core/fmt';
import { daysBetween, now, shortDay, today, weekday, type Day } from '~/core/time';
import { datesOf, dayHere, far, firms, isOver, linked, span, STAGES, type Firm, type FirmDate, type Stage } from './data';
import { clockWords, deviceZone, moment } from './when';

export interface Next { /** For sorting. */ at: number; day: Day | ''; text: string; /** "tomorrow, 10:00 AM". Empty without a day. */ when: string; date?: FirmDate }
export interface Entry { firm: Firm; next: Next | null }
export interface Board { soon: Entry[]; groups: { stage: Stage; name: string; rows: Entry[] }[]; closed: Entry[] }

/** "today", "tomorrow", "Thursday", "Jan 14". A day behind us is only its date. */
export function dayWords(day: Day, from: Day = today()): string {
  const n = daysBetween(from, day);
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 && n < 7 ? weekday(day) : shortDay(day);
}
export const whenWords = (d: Pick<FirmDate, 'day' | 'time' | 'zone'>, from: Day = today()): string => dayWords(d.day, from) + (d.time ? `, ${clockWords(d.day, d.time, d.zone)}` : '');

export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? '';
export const peopleOn = (f: Firm, d: Pick<FirmDate, 'people'>): Firm['people'] => f.people.filter((p) => d.people.includes(p.id));
/** What a day is called next to its firm: "Interview", "Call with Marisol", "Application deadline". */
export function dateName(f: Firm, d: FirmDate): string {
  if (d.kind === 'deadline') return d.title.replace(new RegExp(` (for|at|with) ${f.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '') || 'Deadline';
  const who = peopleOn(f, d).map((p) => firstName(p.name)).filter(Boolean);
  return d.kind === 'call' && who.length ? `${d.title || 'Call'} with ${list(who)}` : d.title || 'Interview';
}

const ALL_DAY = '19:00', STEP = '20:00', LATELY = 14, AHEAD = 30;
/** The first thing coming up at a firm: a day in the calendar, or the step they wrote down. */
export function nextOf(f: Firm, all: ReadonlyMap<string, DateItem> = dates.get(), taken: ReadonlySet<string> = linked(), t = now(), day: Day = today()): Next | null {
  const here = deviceZone(), out: Next[] = [];
  const d = datesOf(f, all, taken).find((x) => !isOver(x, t));
  if (d) out.push({ at: d.time ? span(d).from : moment(d.day, ALL_DAY, here), day: dayHere(d), text: dateName(f, d), when: whenWords(d, day), date: d });
  if (f.next || f.nextOn) out.push({ at: f.nextOn ? moment(f.nextOn < day ? day : f.nextOn, STEP, here) : Infinity, day: f.nextOn, text: f.next || 'Next step', when: f.nextOn ? dayWords(f.nextOn, day) : '' });
  return out.sort((a, b) => a.at - b.at)[0] ?? null;
}

const isSoon = (n: Next | null, day: Day): boolean => { if (!n?.day) return false; const away = daysBetween(day, n.day); return away >= -LATELY && away <= AHEAD; };
export function board(fs: readonly Firm[] = firms(), all: ReadonlyMap<string, DateItem> = dates.get(), t = now(), day: Day = today()): Board {
  const taken = linked(fs), rows = fs.map((firm): Entry => ({ firm, next: nextOf(firm, all, taken, t, day) }));
  const by = (a: Entry, b: Entry) => (a.next?.at ?? Infinity) - (b.next?.at ?? Infinity) || Number(!!b.next) - Number(!!a.next) || b.firm.changed - a.firm.changed || a.firm.name.localeCompare(b.firm.name);
  const open = rows.filter((r) => r.firm.stage !== 'closed').sort((a, b) => { const d = by(a, b); return Number.isNaN(d) ? 0 : d; }), soon = open.filter((r) => isSoon(r.next, day)), rest = open.filter((r) => !soon.includes(r));
  return {
    soon,
    groups: STAGES.filter((s) => s.id !== 'closed').sort((a, b) => far(b.id) - far(a.id)).map((s) => ({ stage: s.id, name: s.name, rows: rest.filter((r) => r.firm.stage === s.id) })).filter((g) => g.rows.length),
    closed: rows.filter((r) => r.firm.stage === 'closed').sort((a, b) => a.firm.name.localeCompare(b.firm.name)),
  };
}

/** Firms whose name, city, group or people have these letters in them, the closest first. */
export function find(fs: readonly Firm[], words: string): Firm[] {
  const flat = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), q = flat(words).trim();
  if (!q) return [];
  const score = (f: Firm) => { const n = flat(f.name); return n === q ? 5 : n.startsWith(q) ? 4 : n.split(/[^a-z0-9]+/).some((w) => w.startsWith(q)) ? 3 : n.includes(q) ? 2 : flat([f.city, f.group, f.role, ...f.people.map((p) => p.name)].join(' ')).includes(q) ? 1 : 0; };
  return fs.map((f) => ({ f, s: score(f) })).filter((x) => x.s).sort((a, b) => b.s - a.s || a.f.name.localeCompare(b.f.name)).map((x) => x.f);
}

/** The interview that today is about: the one under way or the next one, and when all are over the last of them, until they have written how it went. */
export function interviewToday(fs: readonly Firm[] = firms(), all: ReadonlyMap<string, DateItem> = dates.get(), t = now(), day: Day = today()): { firm: Firm; date: FirmDate } | null {
  const taken = linked(fs), xs = fs.flatMap((firm) => datesOf(firm, all, taken).filter((d) => d.kind === 'interview' && dayHere(d) === day).map((date) => ({ firm, date }))).sort((a, b) => span(a.date).from - span(b.date).from);
  return xs.find((x) => !isOver(x.date, t)) ?? xs.filter((x) => !x.date.after).at(-1) ?? null;
}
