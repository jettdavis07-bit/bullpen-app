/** The app's memory: one store, and the things everyone shares. A feature that needs its own shelf makes it here-style: `kit.shelf('stories')`. */
import type { CatalogItem } from './catalog';
import type { Exercise } from './exercise';
import type { Verdict } from './check';
import { pack, think, unpack, type Mind, type Packed, type Start, type Sure, type Where } from './mastery';
import { framed, use as capability } from './platform';
import { deviceDisk, kit as makeKit, Store, type Source, type SyncState } from './store';
import type { SkillId, TopicId } from './skills';
import { practiceDay, HOUR, MINUTE, moment, now, today, type Day } from './time';

export const store = new Store();
export const kit = makeKit(store);
/** Where the last change is: on this device, on its way to the account, or saved there. */
export const syncState: Source<SyncState> = { get: () => store.state, on: (f) => store.on('$state', f) };
/** Is there an account that may still turn out to hold their work? */
export const looking: Source<boolean> = { get: () => store.isLooking, on: (f) => store.on('$state', f) };

// ------------------------------------------------------------------------------------------------ the person

export interface Me {
  name: string;
  school: string;
  /** "Sophomore", "Junior"... in their own words. */
  year: string;
  /** What they are after, in their own words: "Summer analyst, energy group in Houston". */
  target: string;
  /** Where they say they are starting from. */
  start: Start;
  /** Optional topics they turned on. */
  also: TopicId[];
  /** Minutes in an ordinary session. */
  minutes: number;
  /** Set when the welcome is finished. */
  since: number;
  theme: 'auto' | 'light' | 'dark';
  /** Read questions and interviewers aloud where the browser can. */
  aloud: boolean;
  /** Prefer questions that need no typing or talking. */
  silent: boolean;
  /** Ask "how sure are you?" before checking. */
  askSure: boolean;
  /** Seed for their name plate. */
  plate: number;
}
export const me = kit.record<Me>('me', { name: '', school: '', year: '', target: '', start: 'some', also: [], minutes: 5, since: 0, theme: 'auto', aloud: false, silent: false, askSure: true, plate: 1 });

// ------------------------------------------------------------------------------------------------ answers

const log = kit.journal<Packed>('log');

export interface Outcome { ex: Pick<Exercise, 'item' | 'skills' | 'level'>; seed?: number; verdict: Pick<Verdict, 'score' | 'right'>; ms: number; sure?: Sure; hints?: number; where: Where }
/** Remember one answer. Returns a way to take it back. */
export function remember(o: Outcome): () => void {
  const at = Date.now(), id = log.add(pack({ item: o.ex.item, skills: o.ex.skills, level: o.ex.level, seed: o.seed, score: o.verdict.score, right: o.verdict.right, ms: Math.min(o.ms, 30 * 60_000), sure: o.sure, hints: o.hints ?? 0, where: o.where }), at);
  return () => log.undo(id, today());
}

let catalogNow: readonly CatalogItem[] = [], secondsOf = new Map<string, number>();
/** The list of everything there is to ask. Loaded with the first screen. */
export const catalog = (): readonly CatalogItem[] => catalogNow;
export function setCatalog(c: readonly CatalogItem[]): void { catalogNow = c; secondsOf = new Map(c.map((x) => [x.item, x.seconds])); cachedMind = null; }

let cachedMind: { from: unknown; hour: number; start: Start; mind: Mind } | null = null;
/** What we believe about this person right now. Worked out again only when there is a new answer or an hour has passed. */
export function mind(): Mind {
  const entries = log.get(), hour = Math.floor(now() / HOUR), start = me.get().start;
  if (cachedMind && cachedMind.from === entries && cachedMind.hour === hour && cachedMind.start === start) return cachedMind.mind;
  const m = think(entries.map((e) => unpack(e.x, e.at)).filter((a) => a.skills.length), { at: now(), start, seconds: (i) => secondsOf.get(i) });
  cachedMind = { from: entries, hour, start, mind: m };
  return m;
}
export const mindSource: Source<Mind> = { get: mind, on: (f) => { const a = log.on(f), b = me.on(f); return () => { a(); b(); }; } };

// ------------------------------------------------------------------------------------------------ things finished

export type DoneKind = 'lesson' | 'lab' | 'mission' | 'sheet' | 'interview' | 'deal' | 'puzzle' | 'look' | 'shortcut';
export interface Done { kind: DoneKind; at: number; /** 0 to 1 when it was scored. */ score?: number; /** Best score so far. */ best?: number; times: number; ms?: number }
/** Keyed like "lesson:acct.link" or "sheet:dcf-1". */
export const done = kit.shelf<Done>('done');
export function finish(kind: DoneKind, id: string, o: { score?: number; ms?: number } = {}): Done {
  const key = `${kind}:${id}`, was = done.one(key), d: Done = { kind, at: Date.now(), times: (was?.times ?? 0) + 1 };
  if (o.score != null) { d.score = o.score; d.best = Math.max(o.score, was?.best ?? 0); } else if (was?.best != null) d.best = was.best;
  if (o.ms != null) d.ms = o.ms;
  done.put(key, d);
  return d;
}
export const isDone = (kind: DoneKind, id: string): boolean => !!done.one(`${kind}:${id}`);

/** A piece of glass on the shelf: one per real thing finished. */
export interface Toy { shape: 'plate' | 'arch' | 'block' | 'hex' | 'wedge' | 'disc'; title: string; line: string; note?: string; at: number; tint: number; seed: number; from: string }
export const toys = kit.shelf<Toy>('toys');
/** Same id, same toy: finishing twice does not add a second one. */
export function award(id: string, t: Omit<Toy, 'at'>): boolean { if (toys.one(id)) return false; toys.put(id, { ...t, at: Date.now() }); return true; }

// ------------------------------------------------------------------------------------------------ dates

/** Something on a day: an interview, a call, a deadline. Shown on the first screen, and read by the planner. */
export interface DateItem { kind: 'interview' | 'call' | 'deadline' | 'other'; title: string; day: Day; time?: string; /** Whose clock the time is on, and how long it takes. */ zone?: string; minutes?: number; firm?: string; note?: string }
export const dates = kit.shelf<DateItem>('dates');
/** Over for today? With no time it lasts all day. One from before the zone was kept with it may be on a clock three hours further west. */
function over(d: DateItem): boolean {
  if (d.day !== today() || !d.time) return false;
  const [h, m] = d.time.split(':').map(Number), [y, mo, day] = d.day.split('-').map(Number), begins = d.zone ? moment(d.day, d.time, d.zone) : new Date(y, mo - 1, day, h, m || 0).getTime() + 3 * HOUR;
  return now() >= begins + (d.minutes || (d.kind === 'call' ? 30 : 60)) * MINUTE;
}
/** The next thing that is not over yet. */
export function nextDate(kinds?: DateItem['kind'][]): (DateItem & { id: string }) | null {
  const t = today(), xs = dates.all().filter((d) => d.day >= t && (!kinds || kinds.includes(d.kind)) && !over(d)).sort((a, b) => (a.day + (a.time ?? '')).localeCompare(b.day + (b.time ?? '')));
  return xs[0] ?? null;
}

// ------------------------------------------------------------------------------------------------ time spent

/** Minutes of answering, by day, for a quiet record. Nothing in the app ever points at an empty day. */
export function minutesByDay(m: Mind = mind()): Map<Day, number> {
  const by = new Map<Day, number>();
  for (const a of m.attempts) { const d = practiceDay(a.at); by.set(d, (by.get(d) ?? 0) + Math.min(a.ms, 600_000) / 60_000); }
  return by;
}

/** Small per-feature settings that are not worth their own record: "sheet.hints", "session.keys"... */
export const small = kit.record<{ [k: string]: string | number | boolean }>('small', {});

// ------------------------------------------------------------------------------------------------ opening and joining

/** Reads what is on this device, then joins the account in the background. The first screen draws after the first step. */
export async function openStore(): Promise<void> {
  if (framed()) store.expect();
  store.useDisk(await deviceDisk());
  await store.open();
  void (async () => { const [db, user] = await Promise.all([capability('db'), capability('user')]); await store.join(db, user ? await user.id().catch(() => null) : null); })();
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void store.flush(); else store.wake(); });
  if (typeof addEventListener !== 'undefined') { addEventListener('pagehide', () => void store.flush(true)); addEventListener('online', () => store.wake()); }
}
export type { SkillId };
