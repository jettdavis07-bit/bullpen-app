/**
 * What is kept about each firm. One document for each firm, and one cell in it for each thing: a stage changed on the phone and a note
 * typed on the laptop both survive, and no single document grows too big to save. The days themselves live in `dates`
 * (src/core/app.ts), because the first screen shows them as well; what this part adds to a day is kept with the firm.
 */
import { dates, kit, store, type DateItem } from '~/core/app';
import { newId } from '~/core/rng';
import type { Cells, Json, Source } from '~/core/store';
import { DAY, isDay, now, today, type Day } from '~/core/time';
import { deviceZone, inZone, isZone, moment } from './when';

export type Stage = 'looking' | 'applied' | 'talking' | 'interviewing' | 'offer' | 'closed';
export const STAGES: { id: Stage; name: string }[] = [
  { id: 'looking', name: 'Looking' }, { id: 'applied', name: 'Applied' }, { id: 'talking', name: 'Talking' },
  { id: 'interviewing', name: 'Interviewing' }, { id: 'offer', name: 'Offer' }, { id: 'closed', name: 'Closed' },
];
export const stageName = (s: Stage): string => STAGES.find((x) => x.id === s)!.name;
/** How far along, for sorting. A closed door is behind all the others. */
export const far = (s: Stage): number => (s === 'closed' ? -1 : STAGES.findIndex((x) => x.id === s));

export type Kind = 'boutique' | 'middle' | 'large' | 'energy' | 'sector' | 'credit' | 'fund' | 'other';
export const KINDS: { id: Kind; name: string }[] = [
  { id: 'boutique', name: 'Small independent bank' }, { id: 'middle', name: 'Middle-market bank' }, { id: 'large', name: 'Large bank' },
  { id: 'energy', name: 'Energy bank or group' }, { id: 'sector', name: 'Bank for one industry' }, { id: 'credit', name: 'Restructuring or credit' },
  { id: 'fund', name: 'Private equity or fund' }, { id: 'other', name: 'Something else' },
];
export const kindName = (k: Kind | ''): string => KINDS.find((x) => x.id === k)?.name ?? '';

/** Who someone is at the firm. It decides which questions are worth asking them. */
export type Who = 'analyst' | 'associate' | 'vp' | 'md' | 'recruiter' | 'other';
export interface Person { id: string; name: string; role: string; /** Set by hand when the role does not say. */ who: Who | ''; /** Went to the same school. */ alum: boolean; met: string; ask: string }
/** One conversation: what was said, and which of the questions were asked. */
export interface Talk { id: string; person: string; day: Day; notes: string; asked: string[]; thanked: Day | '' }
/** What this part knows about a day beyond what the first screen needs. */
export interface DateMore { zone: string; minutes: number; place: string; link: string; people: string[]; /** Goes up with each change, for calendars. */ version: number; after: string }
export type Slot = 'what' | 'deal1' | 'deal2' | 'deal3' | 'news';
export const SLOTS: readonly Slot[] = ['what', 'deal1', 'deal2', 'deal3', 'news'];
export interface Fact { text: string; url: string; from: 'you' | 'claude'; /** They looked, and it is right. */ checked: boolean }
/** One row of an imported list, as it stood in the file. */
export type Row = Readonly<Record<string, string>>;

export interface Firm {
  id: string; name: string; city: string; kind: Kind | ''; group: string; role: string; term: string; url: string; source: string;
  stage: Stage; /** Somebody chose the stage. Until then it only starts out as "looking". */ staged: boolean;
  /** What happens next, in their words, and by when. */
  next: string; nextOn: Day | '';
  why: string;
  added: number;
  /** When anything about it last changed. */
  changed: number;
  people: Person[]; talks: Talk[];
  more: ReadonlyMap<string, DateMore>;
  facts: Partial<Record<Slot, Fact>>;
  /** Which firm the lookup says it found. */
  found: string;
  /** Their own list of questions to ask, once they have changed ours. */
  asks: string[] | null;
  rows: ReadonlyMap<string, Row>;
}

// ------------------------------------------------------------------------------------------------ reading

const words = (x: unknown): string => (typeof x === 'string' ? x : '');
const list = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []);
const thing = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const day = (x: unknown): Day | '' => (isDay(x) ? x : '');
const oneOf = <T extends string>(x: unknown, xs: readonly { id: T }[]): T | '' => xs.find((y) => y.id === x)?.id ?? '';
const WHO: readonly Who[] = ['analyst', 'associate', 'vp', 'md', 'recruiter', 'other'];

export const NO_MORE: DateMore = { zone: '', minutes: 0, place: '', link: '', people: [], version: 0, after: '' };
const moreOf = (v: unknown): DateMore => { const x = thing(v); return { zone: isZone(x.zone) ? x.zone : '', minutes: typeof x.minutes === 'number' && x.minutes > 0 ? Math.min(x.minutes, 1440) : 0, place: words(x.place), link: words(x.link), people: list(x.people), version: typeof x.version === 'number' ? x.version : 0, after: words(x.after) }; };

/** Each part of a talk is a cell of its own, and two devices can each begin one on the same day. Whoever reads it sees one conversation. */
function whole(parts: Talk[]): Talk[] {
  const one = new Map<string, Talk>();
  for (const t of parts.sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const k = `${t.person} ${t.day}`, was = one.get(k);
    one.set(k, was ? { ...was, notes: [was.notes, t.notes].filter((x) => x.trim()).join('\n'), asked: [...new Set([...was.asked, ...t.asked])], thanked: was.thanked > t.thanked ? was.thanked : t.thanked } : t);
  }
  return [...one.values()].sort((a, b) => b.day.localeCompare(a.day) || (a.id < b.id ? 1 : -1));
}
/** A firm from its cells. Returns null when it has been removed. */
export function readFirm(id: string, cells: Cells): Firm | null {
  const at = (k: string): Json => cells[k]?.[1] ?? null, people: Person[] = [], talks: Talk[] = [], more = new Map<string, DateMore>(), rows = new Map<string, Row>(), facts: Firm['facts'] = {};
  let any = false, changed = 0;
  for (const k in cells) {
    const v = cells[k][1];
    if (v === null) continue;
    any = true; changed = Math.max(changed, cells[k][0]);
    const i = k.indexOf(':');
    if (i < 0) continue;
    const key = k.slice(i + 1), x = thing(v);
    switch (k.slice(0, i)) {
      case 'p': people.push({ id: key, name: words(x.name), role: words(x.role), who: WHO.includes(x.who as Who) ? (x.who as Who) : '', alum: x.alum === true, met: words(x.met), ask: words(x.ask) }); break;
      case 't': talks.push({ id: key, person: words(x.person), day: day(x.day) || today(), notes: words(x.notes), asked: list(x.asked), thanked: day(x.thanked) }); break;
      case 'd': more.set(key, moreOf(v)); break;
      case 'f': if (SLOTS.includes(key as Slot) && words(x.text)) facts[key as Slot] = { text: words(x.text), url: words(x.url), from: x.from === 'claude' ? 'claude' : 'you', checked: x.checked === true }; break;
      case 'in': rows.set(key, Object.fromEntries(Object.entries(x).filter((e): e is [string, string] => typeof e[1] === 'string'))); break;
    }
  }
  if (!any) return null;
  people.sort((a, b) => (a.id < b.id ? -1 : 1));
  const asks = at('asks');
  return {
    id, name: words(at('name')) || 'Unnamed firm', city: words(at('city')), kind: oneOf(at('kind'), KINDS), group: words(at('group')), role: words(at('role')), term: words(at('term')), url: words(at('url')), source: words(at('source')),
    stage: oneOf(at('stage'), STAGES) || 'looking', staged: !!oneOf(at('stage'), STAGES), next: words(at('next')), nextOn: day(at('nextOn')), why: words(at('why')), added: typeof at('added') === 'number' ? (at('added') as number) : changed, changed,
    people, talks: whole(talks), more, facts, found: words(at('found')), asks: Array.isArray(asks) ? list(asks) : null, rows,
  };
}

const PREFIX = 'firm-', kept = new WeakMap<Cells, Firm | null>();
export const cellsOf = (id: string): Cells => store.cells(PREFIX + id);
export function firm(id: string): Firm | null {
  const cells = cellsOf(id);
  let f = kept.get(cells);
  // An untouched document hands back the same cells, so a redraw with nothing new costs nothing.
  if (f === undefined) kept.set(cells, (f = readFirm(id, cells)));
  return f;
}
let last: readonly Firm[] = [];
/** Every firm. The same array until something changes. */
export function firms(): readonly Firm[] {
  const all = store.names(PREFIX).flatMap((n) => firm(n.slice(PREFIX.length)) ?? []);
  if (all.length !== last.length || all.some((f, i) => f !== last[i])) last = all;
  return last;
}
export const firmsSource: Source<readonly Firm[]> = { get: firms, on: (f) => store.on(PREFIX + '*', f) };
let claimed: { by: readonly Firm[]; ids: ReadonlySet<string> } = { by: last, ids: new Set() };
/** The days that some firm has as its own. */
export function linked(fs: readonly Firm[] = firms()): ReadonlySet<string> {
  if (claimed.by !== fs) claimed = { by: fs, ids: new Set(fs.flatMap((f) => [...f.more.keys()])) };
  return claimed.ids;
}

// ------------------------------------------------------------------------------------------------ writing

type Plain = { -readonly [K in 'name' | 'city' | 'kind' | 'group' | 'role' | 'term' | 'url' | 'source' | 'stage' | 'next' | 'nextOn' | 'why' | 'added' | 'found']: Firm[K] };
/** Writes some fields. An empty one is cleared. */
export const setFirm = (id: string, p: Partial<Plain>): void => writeCells(id, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v === '' ? null : v])));
export const writeCells = (id: string, p: Record<string, Json>): void => store.write(PREFIX + id, p);
export function addFirm(p: Partial<Plain> & { name: string }): string {
  const id = newId('f');
  setFirm(id, { added: now(), ...p });
  return id;
}
/** Takes a firm out, with its days. Returns a way to put everything back. */
export function removeFirm(id: string): () => void {
  const was = Object.fromEntries(Object.entries(cellsOf(id)).filter(([, c]) => c[1] !== null).map(([k, c]) => [k, c[1]])), days = [...(firm(id)?.more.keys() ?? [])].map((d) => dates.remove(d));
  writeCells(id, Object.fromEntries(Object.keys(was).map((k) => [k, null])));
  return () => { writeCells(id, was); days.forEach((back) => back()); };
}
/** Puts a new name on the firm's days, so that the first screen says it too. Returns a way back. */
export function renameDays(f: Firm, name: string): () => void {
  const old = datesOf(f).map(({ id }) => ({ id, was: dates.one(id)! }));
  for (const { id, was } of old) dates.patch(id, was.kind === 'deadline' ? { title: was.title === deadlineTitle(f.name) ? deadlineTitle(name) : was.title } : { firm: name });
  return () => old.forEach(({ id, was }) => dates.put(id, was));
}
export function rename(f: Firm, name: string): void { renameDays(f, name); setFirm(f.id, { name }); }

export function savePerson(firmId: string, p: Omit<Person, 'id'>, id = newId('p')): string { writeCells(firmId, { [`p:${id}`]: { ...p } }); return id; }
export function removePerson(f: Firm, id: string): () => void {
  const was = cellsOf(f.id), mine = Object.keys(was).filter((k) => k === `p:${id}` || (k.startsWith('t:') && thing(was[k][1]).person === id)), old = Object.fromEntries(mine.map((k) => [k, was[k][1]]));
  writeCells(f.id, Object.fromEntries(mine.map((k) => [k, null])));
  return () => writeCells(f.id, old);
}
const NO_TALK: Pick<Talk, 'notes' | 'asked' | 'thanked'> = { notes: '', asked: [], thanked: '' };
/** Writes the parts that are given, each in a cell of its own: notes typed on one device and a question ticked on another both stay. */
export function saveTalk(firmId: string, { person, day, ...parts }: Pick<Talk, 'person' | 'day'> & Partial<Talk>): void {
  const mine = Object.entries(cellsOf(firmId)).map(([k, c]) => [k, thing(c[1])] as const).filter(([k, x]) => k.startsWith('t:') && x.person === person && x.day === day), out: Record<string, Record<string, unknown>> = {};
  for (const part of ['notes', 'asked', 'thanked'] as const) {
    if (parts[part] === undefined) continue;
    const own = mine.find(([k]) => k.startsWith(`t:${part}.`))?.[0] ?? `t:${newId(`${part}.`)}`;
    for (const [k, x] of mine) if (k !== own && (x[part] as string | string[] | undefined)?.length) out[k] = { ...(out[k] ?? x), [part]: NO_TALK[part] };
    out[own] = { person, day, ...NO_TALK, [part]: parts[part] };
  }
  writeCells(firmId, out as Record<string, Json>);
}
export const removeTalk = (firmId: string, id: string): void => writeCells(firmId, { [`t:${id}`]: null });
export const saveFact = (firmId: string, slot: Slot, x: Fact | null): void => writeCells(firmId, { [`f:${slot}`]: x && x.text.trim() ? { ...x, text: x.text.trim() } : null });
export const saveAsks = (firmId: string, asks: string[] | null): void => writeCells(firmId, { asks });

/** The first words of every interview are the same ones, so they are kept once and not for each firm. */
export const opening = kit.record<{ text: string }>('opening', { text: '' });

// ------------------------------------------------------------------------------------------------ dates

export interface FirmDate extends Omit<DateItem, 'zone' | 'minutes'>, DateMore { id: string }
/** Today calls it "Interview with Alder Foods", so a deadline carries the firm in its own title instead. */
export const deadlineTitle = (name: string): string => `Application deadline for ${name}`;

/** Every day that belongs to this firm, soonest first: the ones saved here, and any that another part of the app put under its name. */
export function datesOf(f: Firm, all: ReadonlyMap<string, DateItem> = dates.get(), taken: ReadonlySet<string> = linked()): FirmDate[] {
  const out: FirmDate[] = [];
  for (const [id, m] of f.more) { const d = all.get(id); if (d && isDay(d.day)) out.push({ ...m, ...d, id }); }
  for (const [id, d] of all) if (d.firm && !taken.has(id) && same(d.firm, f.name) && isDay(d.day)) out.push({ ...NO_MORE, ...d, id });
  return out.sort((a, b) => (a.day + (a.time ?? '~')).localeCompare(b.day + (b.time ?? '~')));
}
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Days that belong to no firm yet, like the interview named on the first visit. */
export function looseDates(fs: readonly Firm[], all: ReadonlyMap<string, DateItem> = dates.get()): (DateItem & { id: string })[] {
  const names = new Set(fs.map((f) => f.name.trim().toLowerCase())), taken = linked(fs);
  return [...all].filter(([id, d]) => isDay(d.day) && d.day >= today() && !taken.has(id) && !(d.firm && names.has(d.firm.trim().toLowerCase()))).map(([id, d]) => ({ ...d, id })).sort((a, b) => a.day.localeCompare(b.day));
}

export function saveDate(f: Firm, item: Omit<DateItem, 'firm'>, more: Partial<DateMore>, id = newId('d')): string {
  const had = f.more.get(id) ?? NO_MORE, d: DateItem = item.kind === 'deadline' ? { ...item, title: item.title || deadlineTitle(f.name) } : { ...item, firm: f.name };
  if (!d.time) delete d.time;
  delete d.zone; delete d.minutes;
  if (d.time) { d.zone = more.zone || had.zone || deviceZone(); if (more.minutes || had.minutes) d.minutes = more.minutes || had.minutes; }
  if (!d.note) delete d.note;
  dates.put(id, d);
  writeCells(f.id, { [`d:${id}`]: { ...had, zone: d.time ? had.zone || deviceZone() : '', ...more, version: f.more.has(id) ? had.version + 1 : 0 } });
  return id;
}
export const patchMore = (f: Firm, id: string, p: Partial<DateMore>): void => writeCells(f.id, { [`d:${id}`]: { ...(f.more.get(id) ?? NO_MORE), ...p } });
export function removeDate(f: Firm, id: string): () => void {
  const back = dates.remove(id), was = f.more.get(id);
  writeCells(f.id, { [`d:${id}`]: null });
  return () => { back(); if (was) writeCells(f.id, { [`d:${id}`]: { ...was } }); };
}
/** A day that belonged to nobody gets a firm. */
export function giveDate(f: Firm, id: string): void { dates.patch(id, { firm: f.name }); writeCells(f.id, { [`d:${id}`]: { ...NO_MORE, zone: dates.one(id)?.time ? deviceZone() : '' } }); }

/** When it starts and when it is over, as moments. With no time, it is the whole day. */
export function span(d: Pick<FirmDate, 'day' | 'time' | 'zone' | 'minutes' | 'kind'>): { from: number; to: number; whole: boolean } {
  const zone = d.zone || deviceZone();
  if (!d.time) { const from = moment(d.day, '00:00', zone); return { from, to: from + DAY, whole: true }; }
  const from = moment(d.day, d.time, zone);
  return { from, to: from + lengthOf(d) * 60_000, whole: false };
}
export const lengthOf = (d: Pick<FirmDate, 'minutes' | 'kind'>): number => d.minutes || (d.kind === 'call' ? 30 : 60);
export const isOver = (d: FirmDate, at = now()): boolean => span(d).to <= at;
/** The day it falls on here, which can differ from the day it was written down for. */
export const dayHere = (d: FirmDate): Day => (d.time && d.zone ? inZone(moment(d.day, d.time, d.zone), deviceZone()).day : d.day);
