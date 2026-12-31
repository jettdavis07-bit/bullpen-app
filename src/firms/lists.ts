/**
 * Turns somebody's list of firms into ours, and puts the two together.
 *
 * Every value is compared three ways: what the file said last time, what it says now, and what is here. So the same file twice changes
 * nothing, a new status in the file comes through, and something the person wrote is only replaced when they say so.
 */
import { dates, type DateItem } from '~/core/app';
import { cap, list, many } from '~/core/fmt';
import { hash, newId } from '~/core/rng';
import type { Json } from '~/core/store';
import { noon, now, shortDay, type Day } from '~/core/time';
import { cellsOf, deadlineTitle, far, KINDS, NO_MORE, renameDays, stageName, writeCells, type Firm, type Kind, type Row, type Stage } from './data';
import { https } from './links';
import { readTable, type Table } from './table';
import { readDay } from './when';

export type Field = 'id' | 'found' | 'firm' | 'role' | 'term' | 'city' | 'url' | 'deadline' | 'status' | 'source' | 'kind' | 'group' | 'next' | 'notes' | 'person' | 'skip';
/** `heads` are the headings it goes by, without spaces or capitals. The first ten are the list this page is made to read, in its order. */
export const FIELDS: { id: Field; name: string; heads: string[]; part?: RegExp }[] = [
  { id: 'id', name: 'Its number', heads: ['id', 'firmid', 'rowid', 'key', 'ref', 'no'] },
  { id: 'found', name: 'Day it was found', heads: ['datefound', 'found', 'dateadded', 'added', 'founddate'] },
  { id: 'firm', name: 'Firm', heads: ['firm', 'firmname', 'bank', 'bankname', 'company', 'companyname', 'employer', 'organization', 'organisation', 'firms', 'banks', 'companies', 'name'], part: /firm|bank|company|employer/ },
  { id: 'role', name: 'Role', heads: ['role', 'position', 'title', 'job', 'jobtitle', 'opening'], part: /role|position|jobtitle/ },
  { id: 'term', name: 'Term', heads: ['programterm', 'term', 'season', 'program', 'cycle', 'class'], part: /term|season/ },
  { id: 'city', name: 'City', heads: ['city', 'location', 'office', 'offices', 'where'], part: /city|location|office/ },
  { id: 'url', name: 'Link', heads: ['url', 'link', 'website', 'site', 'web', 'joburl', 'applicationlink'], part: /url|link|website/ },
  { id: 'deadline', name: 'Deadline', heads: ['deadline', 'duedate', 'due', 'closes', 'closingdate', 'applyby'], part: /deadline|due/ },
  { id: 'status', name: 'Status', heads: ['status', 'stage'], part: /status|stage/ },
  { id: 'source', name: 'Where it was found', heads: ['source', 'foundon', 'via'], part: /source/ },
  { id: 'kind', name: 'Kind of bank', heads: ['kind', 'type', 'category', 'tier', 'banktype', 'firmtype'], part: /type|category/ },
  { id: 'group', name: 'Group', heads: ['group', 'division', 'team', 'coverage', 'desk'], part: /group|division|coverage/ },
  { id: 'next', name: 'What happens next', heads: ['next', 'nextstep', 'nextsteps', 'action', 'todo', 'nextaction'], part: /next/ },
  { id: 'person', name: 'Someone there', heads: ['contact', 'person', 'contactname', 'recruiter', 'who', 'people'], part: /contact(?!ed)/ },
  { id: 'notes', name: 'Notes', heads: ['notes', 'note', 'comments', 'comment', 'details'], part: /note|comment/ },
  { id: 'skip', name: 'Leave this out', heads: [] },
];
const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
const exact = new Map<string, Field>(FIELDS.flatMap((f) => f.heads.map((h) => [h, f.id] as const)));
export const isHead = (cell: string): boolean => exact.has(norm(cell));
export const readList = (text: string): Table => readTable(text, isHead);

// ------------------------------------------------------------------------------------------------ statuses, kinds, names

/** Finding, choosing, reading up and drafting a message all come before anyone at the firm has heard from them. */
const EXACT: Record<string, Stage> = { new: 'looking', target: 'looking', researched: 'looking', drafted: 'looking', approved: 'looking', contacted: 'talking', closed: 'closed' };
const STATUS: [RegExp, Stage][] = [
  [/not (yet )?appl|to apply|will apply|apply (by|soon|next)|^apply$/, 'looking'], [/\boffer|\baccepted\b/, 'offer'], [/reject|declin|withdr|\bdead\b|^pass(ed)?$|\bclosed\b|not moving|no longer|turned down/, 'closed'],
  [/interview|superday|first round|second round|final round|phone screen|hirevue/, 'interviewing'], [/applied|submitted|application sent/, 'applied'], [/contacted|emailed|reached out|network|talking|coffee|called|in touch|replied|met with|spoke/, 'talking'],
  [/\bnew\b|target|research|draft|approved|interested|wish|saved|looking|\bopen\b|to ?do\b|watch/, 'looking'],
];
export function stageOf(status: string): Stage | '' { const s = status.trim().toLowerCase(); return EXACT[s] ?? STATUS.find(([re]) => re.test(s))?.[1] ?? ''; }

const KIND: [RegExp, Kind][] = [
  [/energy|\boil\b|\bgas\b|\bpower\b/, 'energy'], [/restructur|credit|distress/, 'credit'], [/private equity|\bpe\b|\bfund|venture|hedge/, 'fund'], [/middle|mid.?market|\bmm\b/, 'middle'],
  [/bulge|\blarge|global|universal|\bbb\b/, 'large'], [/boutique|independent|regional|small/, 'boutique'], [/sector|industry|health|\btech|\bfig\b|real estate|consumer/, 'sector'],
];
export const kindOf = (s: string): Kind | '' => { const t = s.trim().toLowerCase(); return t ? (KINDS.find((k) => k.name.toLowerCase() === t)?.id ?? KIND.find(([re]) => re.test(t))?.[1] ?? '') : ''; };

/** "The Alder & Co., LLC" and "Alder" are the same firm. */
export const firmKey = (s: string): string => s.normalize('NFKD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^the /, '').replace(/( (inc|incorporated|llc|llp|lp|ltd|limited|co|corp|corporation|company|plc))+$/, '').replace(/ and$/, '').trim() || s.trim().toLowerCase();
const cityKey = (s: string): string => { const c = s.split(/[,/;(]/)[0].toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim(); return c === 'nyc' || c === 'new york city' || c === 'manhattan' ? 'new york' : c; };
const sameCity = (a: string, b: string): boolean => !a || !b || cityKey(a) === cityKey(b);

// ------------------------------------------------------------------------------------------------ which column is which

const share = (xs: readonly string[], ok: (s: string) => boolean): number => { const some = xs.filter(Boolean); return some.length ? some.filter(ok).length / some.length : 0; };
const TERM = /\b(summer|fall|autumn|spring|winter|off.?cycle)\b/i, JOB = /analyst|intern|associate|program/i;
const place = (s: string): boolean => /^[\p{L} .'-]+,\s*[A-Z]{2}$/u.test(s) || /^(new york|houston|dallas|austin|chicago|boston|charlotte|atlanta|san francisco|los angeles|denver|miami|london)$/i.test(s), web = (s: string): boolean => /^(https?:\/\/|www\.)/i.test(s);

export function guessColumns(rows: readonly (readonly string[])[], today: Day): { head: boolean; columns: Field[] } {
  const wide = Math.max(0, ...rows.map((r) => r.length)), top = rows[0] ?? [], columns = new Array<Field>(wide).fill('skip'), used = new Set<Field>();
  const take = (i: number, f: Field) => { if (i >= 0 && columns[i] === 'skip' && !used.has(f)) { columns[i] = f; used.add(f); } };
  const hits = top.filter(isHead).length, head = hits >= 2 || (hits === 1 && wide <= 2 && rows.length > 1);
  if (head) {
    const heads = top.map(norm);
    // The surest word first: in a table with "Name" and "Company", the company is the firm and the name is a person.
    for (const f of FIELDS) for (const h of f.heads) take(heads.indexOf(h), f.id);
    heads.forEach((h, i) => { if (h === 'name') take(i, 'person'); });
    heads.forEach((h, i) => { const f = FIELDS.find((x) => x.part?.test(h) && !used.has(x.id)); if (f) take(i, f.id); });
    if (used.has('firm')) return { head, columns };
  }
  // No heading to go by: look at what is in each column.
  const body = rows.slice(head ? 1 : 0, 200), column = (i: number) => body.map((r) => r[i] ?? ''), free = () => columns.flatMap((c, i) => (c === 'skip' ? [i] : []));
  const best = (f: Field, ok: (s: string) => boolean, least = 0.6) => { const [i, n] = free().map((c) => [c, share(column(c), ok)] as const).sort((a, b) => b[1] - a[1])[0] ?? [0, 0]; if (n >= least) take(i, f); };
  if (!head) {
    best('url', web);
    best('status', (s) => s.length < 24 && !!stageOf(s) && !JOB.test(s));
    best('deadline', (s) => { const d = readDay(s, today); return !!d && d >= today; });
    best('found', (s) => !!readDay(s, today));
    best('term', (s) => TERM.test(s) && s.length < 30);
    best('role', (s) => JOB.test(s), 0.5);
    best('city', place, 0.5);
    if (free().length > 1) best('id', (s) => /^[a-z]{0,4}[-_]?\d+$/i.test(s));
  }
  const name = free().find((i) => share(column(i), (s) => /\p{L}{2}/u.test(s)) >= 0.7);
  if (name != null) take(name, 'firm');
  return { head, columns };
}

// ------------------------------------------------------------------------------------------------ what each row says

export interface Line { /** The line of the file. */ n: number; key: string; raw: Row; name: string }
export interface Understood { lines: Line[]; /** Rows that were left out, and why. */ left: string[]; /** Things that came in a little differently from how they were written. */ notes: string[] }

/** Whether a cell looks like it belongs in its column. */
const FITS: Partial<Record<Field, (s: string, today: Day) => boolean>> = { found: (s, t) => !!readDay(s, t), deadline: (s, t) => !!readDay(s, t), url: web, status: (s) => s.length < 24 && !!stageOf(s), role: (s) => JOB.test(s), term: (s) => TERM.test(s), city: place, id: (s) => /\d/.test(s) };
/**
 * A row with too many cells has a comma in a name and no quotation marks around it. Joining the right two cells puts everything after
 * them back under its own heading, which is how the right two are found. Null when joining them makes nothing better.
 */
function joined(r: readonly string[], columns: readonly Field[], wide: number, today: Day): { row: string[]; at: string } | null {
  const extra = r.length - wide, fit = (row: readonly string[]) => columns.reduce((n, f, i) => n + (row[i] && FITS[f] ? (FITS[f](row[i], today) ? 1 : -1) : 0), 0);
  const ways = Array.from({ length: wide }, (_, i) => { const at = r.slice(i, i + extra + 1).join(', '), row = [...r.slice(0, i), at, ...r.slice(i + extra + 1)]; return { row, at, score: fit(row) + (columns[i] === 'firm' ? 0.5 : 0) }; }).sort((a, b) => b.score - a.score);
  return ways[0].score > 0.5 && ways[0].score > fit(r) ? ways[0] : null;
}

export function understand(t: Table, columns: readonly Field[], head: boolean, today: Day): Understood {
  const from = head ? 1 : 0, wide = head ? t.rows[0].length : columns.length, by = new Map<string, Line>(), left: string[] = [], notes: string[] = [];
  const long = t.rows.slice(from).filter((r) => r.slice(wide).some(Boolean)).length, few = long === 1 || long < (t.rows.length - from) * 0.4;
  for (let i = from; i < t.rows.length; i++) {
    let r = t.rows[i];
    const n = t.lines[i], extra = r.slice(wide).filter(Boolean).length;
    if (extra) {
      const way = joined(r, columns, wide, today);
      if (way) { r = way.row; if (notes.length < 3) notes.push(`Line ${n} has a comma with no quotation marks around it. It was read as “${way.at}”.`); }
      // When most rows are longer than the headings, it is the headings that are short.
      else if (few) { left.push(`Line ${n} has ${extra === 1 ? 'one piece' : `${extra} pieces`} too many. That usually means a comma inside a name, with no quotation marks around the name.`); continue; }
    }
    const raw: Record<string, string> = {};
    columns.forEach((f, c) => { const v = r[c]?.replace(/\n/g, f === 'notes' ? '\n' : ' ').trim(); if (f !== 'skip' && v) raw[f] = v.slice(0, f === 'notes' ? 2000 : 300); });
    const name = (raw.firm ?? '').replace(/^["']+|["']+$/g, '').slice(0, 120).trim();
    if (!/\p{L}/u.test(name) || /^https?:/i.test(name)) { left.push(`Line ${n} has no firm name.`); continue; }
    const key = raw.id ? `#${raw.id}` : hash([firmKey(name), raw.role, raw.term, cityKey(raw.city ?? '')].join('|').toLowerCase()).toString(36);
    by.set(key, { n, key, raw: { ...raw, firm: name }, name }); // the same row twice: the later one counts
  }
  const lines = [...by.values()], count = (xs: Line[], f: string) => { const m = new Map<string, number>(); for (const l of xs) m.set(l.raw[f], (m.get(l.raw[f]) ?? 0) + 1); return [...m]; };
  for (const [s, n] of count(lines.filter((l) => l.raw.status && !stageOf(l.raw.status)), 'status').slice(0, 4)) notes.push(`“${s}” is not a status this page knows, so ${n === 1 ? 'one firm comes' : `${n} firms come`} in without one.`);
  const links = lines.filter((l) => l.raw.url && !https(l.raw.url)).length, days = lines.map((l) => (l.raw.deadline ? readDay(l.raw.deadline, today) : null)), past = days.filter((d) => d && d < today).length;
  for (const field of ['deadline', 'found']) {
    const values = lines.map(l => /^(\d{1,2})[/.\-](\d{1,2})[/.\-]\d{2,4}$/.exec(l.raw[field] ?? ''));
    if (values.some(x => x && +x[1] > 12) && values.some(x => x && +x[1] <= 12 && +x[2] <= 12 && x[1] !== x[2])) {
      notes.unshift('Check the dates before bringing them in. Some start with the day. Where both orders work, the month comes first. Use a written month to make the order clear.');
    }
  }
  if (left.length) notes.unshift(left.length === 1 ? 'One line was left out. Check it below.' : `${left.length} lines were left out. Check them below.`);
  if (links) notes.push(`${links === 1 ? 'One link does' : `${links} links do`} not start with https://, so ${links === 1 ? 'it is' : 'they are'} left out.`);
  for (const l of lines.filter((x) => /\d/.test(x.raw.deadline ?? '') && !readDay(x.raw.deadline, today)).slice(0, 3)) notes.push(`The deadline “${l.raw.deadline}” on line ${l.n} is not a day this page can read, so it is kept as words.`);
  if (past) notes.push(`${past === 1 ? 'One deadline has' : `${past} deadlines have`} passed, so ${past === 1 ? 'it stays' : 'they stay'} off your dates.`);
  return { lines, left, notes };
}

// ------------------------------------------------------------------------------------------------ putting the two together

const PLAIN = ['name', 'city', 'kind', 'group', 'role', 'term', 'url', 'source', 'stage', 'next'] as const;
type Name = (typeof PLAIN)[number];
type Given = Record<Name, string>;
const LABEL: Record<Name, string> = { name: 'Name', city: 'City', kind: 'Kind of bank', group: 'Group', role: 'Role', term: 'Term', url: 'Link', source: 'Found on', stage: 'Where it stands', next: 'What happens next' };

/** What a firm's rows say about it, taken together. A firm with two openings is still one firm. */
function given(rows: readonly Row[]): Given {
  const first = (f: string, clean: (s: string) => string = (s) => s) => { for (const r of rows) { const v = r[f] ? clean(r[f]) : ''; if (v) return v; } return ''; };
  const each = (f: string) => { const seen = new Map<string, string>(); for (const r of rows) if (r[f] && !seen.has(r[f].toLowerCase())) seen.set(r[f].toLowerCase(), r[f]); return [...seen.values()].join(', '); };
  const stages = rows.flatMap((r) => (r.status ? stageOf(r.status) || [] : []));
  return { name: first('firm'), city: first('city'), kind: first('kind', kindOf), group: first('group'), role: each('role'), term: each('term'), url: first('url', (s) => https(s) ?? ''), source: first('source'), stage: stages.length ? stages.reduce((a, b) => (far(b) > far(a) ? b : a)) : '', next: first('next') };
}
const alike = (f: Name, a: string, b: string): boolean => (f === 'name' ? firmKey(a) === firmKey(b) : f === 'city' ? cityKey(a) === cityKey(b) : f === 'url' ? a.replace(/\/$/, '') === b.replace(/\/$/, '') : a.trim().toLowerCase() === b.trim().toLowerCase());
const shown = (f: Name, v: string): string => (f === 'stage' ? stageName(v as Stage) : f === 'kind' ? KINDS.find((k) => k.id === v)!.name : v);

/** The person wrote one thing and the file says another. Theirs stays unless they choose the file's. */
export interface Ask { id: string; firm: string; label: string; yours: string; file: string; cells: Record<string, Json>; day?: DayPut }
interface DayPut { id: string; day: Day; row: string }
export interface Step { /** Null for a firm that is not here yet. */ firm: Firm | null; name: string; city: string; cells: Record<string, Json>; days: DayPut[]; /** What changes, in words. */ said: string[]; asks: Ask[] }
export interface Plan { add: Step[]; change: Step[]; same: number }

/** A deadline from a list keeps the same id, so the next time the list comes in it can be found again. */
const dayId = (firm: string, row: string): string => `d${hash(`${firm}|${row}`).toString(36)}`;

export function planList(lines: readonly Line[], here: readonly Firm[], all: ReadonlyMap<string, DateItem>, today: Day): Plan {
  const byRow = new Map<string, Firm[]>(), byName = new Map<string, Firm[]>(), put = (m: Map<string, Firm[]>, k: string, f: Firm) => { const xs = m.get(k); if (xs) xs.push(f); else m.set(k, [f]); };
  for (const f of here) { put(byName, firmKey(f.name), f); for (const k of f.rows.keys()) put(byRow, k, f); }
  // A firm added by name alone takes the city of the first row that matches it, so that its second office does not land on top.
  const city = new Map<Firm, string>();
  // Two files can both have a row 7. It is the same row only if something besides the number agrees.
  const known = (l: Line): Firm | undefined => byRow.get(l.key)?.find((f) => { const r = f.rows.get(l.key)!; return [r.firm, f.name].some((n) => n && firmKey(n) === firmKey(l.name)) || (!!r.url && r.url === l.raw.url) || (!!r.found && r.found === l.raw.found && r.role === l.raw.role && r.city === l.raw.city); })
    ?? byName.get(firmKey(l.name))?.find((f) => sameCity(f.city || city.get(f) || '', l.raw.city ?? ''));
  const groups = new Map<Firm, Line[]>(), fresh: { key: string; city: string; lines: Line[] }[] = [];
  for (const l of lines) {
    const f = known(l);
    if (f) { const xs = groups.get(f); if (xs) xs.push(l); else groups.set(f, [l]); if (l.raw.city && !city.has(f)) city.set(f, l.raw.city); continue; }
    const key = firmKey(l.name), g = fresh.find((x) => x.key === key && sameCity(x.city, l.raw.city ?? ''));
    if (g) { g.lines.push(l); g.city ||= l.raw.city ?? ''; } else fresh.push({ key, city: l.raw.city ?? '', lines: [l] });
  }
  const steps = [...groups].map(([f, xs]) => stepFor(f, xs, all, today)), change = steps.filter((s) => Object.keys(s.cells).length || s.days.length || s.asks.length);
  return { add: fresh.map((g) => stepFor(null, g.lines, all, today)), change, same: steps.length - change.length };
}

function stepFor(f: Firm | null, lines: readonly Line[], all: ReadonlyMap<string, DateItem>, today: Day): Step {
  const old = f?.rows ?? new Map<string, Row>(), rows = new Map(old), cells: Record<string, Json> = {}, days: DayPut[] = [], said: string[] = [], asks: Ask[] = [];
  for (const l of lines) { const was = old.get(l.key), next = { ...was, ...l.raw }; rows.set(l.key, next); if (!was || Object.entries(l.raw).some(([k, v]) => was[k] !== v)) cells[`in:${l.key}`] = next; }
  const before = given([...old.values()]), after = given([...rows.values()]), name = f?.name ?? after.name;
  for (const k of PLAIN) {
    const file = after[k], mine = f ? (k === 'stage' && !f.staged ? '' : f[k]) : '';
    if (!file || (mine && alike(k, file, mine)) || (old.size && before[k] && alike(k, file, before[k]))) continue;
    if (!mine || (before[k] && alike(k, mine, before[k]))) { cells[k] = file; if (f) said.push(k === 'stage' ? `${shown(k, file)}${mine ? `, was ${shown(k, mine).toLowerCase()}` : ''}` : `${LABEL[k]}: ${shown(k, file)}`); } else asks.push({ id: `${f!.id}.${k}`, firm: name, label: LABEL[k], yours: shown(k, mine), file: shown(k, file), cells: { [k]: file } });
  }
  for (const l of lines) {
    const was = old.get(l.key), day = l.raw.deadline ? readDay(l.raw.deadline, today) : null, had = was?.deadline ? readDay(was.deadline, today) : null, row = l.key;
    if (day && day !== had) {
      const id = f ? dayId(f.id, row) : '', now = id ? all.get(id)?.day : undefined;
      if (now && now !== had && now !== day) asks.push({ id: `${f!.id}.${row}`, firm: name, label: 'Deadline', yours: shortDay(now), file: shortDay(day), cells: {}, day: { id, day, row } });
      else if (now ? now !== day : day >= today) { days.push({ id, day, row }); if (f) said.push(`Deadline ${shortDay(day)}`); }
    }
    const who = l.raw.person;
    if (who && who !== was?.person && !f?.people.some((p) => p.name.toLowerCase() === who.toLowerCase())) { cells[`p:${newId('p')}`] = { name: who, role: '', who: '', alum: false, met: '', ask: '' }; if (f) said.push(who); }
    if (f && was && l.raw.status && l.raw.status !== was.status && !said.length && !asks.length) said.push(`${cap(l.raw.status)} in your list${was.status ? `, was ${was.status}` : ''}`);
  }
  if (!f) { const found = lines.map((l) => (l.raw.found ? readDay(l.raw.found, today) : null)).filter((d): d is Day => !!d && d <= today).sort()[0]; cells.added = found ? noon(found).getTime() : now(); }
  return { firm: f, name, city: f?.city || after.city, cells, days, said, asks };
}

/** Writes a plan. `file` holds the ids of the questions answered with "what the file says". Returns a way to take all of it back. */
export function bringIn(p: Plan, o: { file?: ReadonlySet<string>; /** Names left out by hand. */ without?: ReadonlySet<Step> } = {}): () => void {
  const back: (() => void)[] = [];
  for (const s of [...p.add, ...p.change]) {
    if (o.without?.has(s)) continue;
    const id = s.firm?.id ?? newId('f'), yes = s.asks.filter((a) => o.file?.has(a.id)), cells = Object.assign({}, s.cells, ...yes.map((a) => a.cells)) as Record<string, Json>, name = typeof cells.name === 'string' ? cells.name : s.name;
    for (const d of [...s.days, ...yes.flatMap((a) => a.day ?? [])]) {
      const at = d.id || dayId(id, d.row), was = dates.one(at);
      if (!s.firm?.more.has(at)) cells[`d:${at}`] = { ...NO_MORE };
      dates.put(at, { kind: 'deadline', title: deadlineTitle(name), day: d.day });
      back.push(() => { if (was) dates.put(at, was); else dates.remove(at); });
    }
    if (s.firm && typeof cells.name === 'string') back.push(renameDays(s.firm, name));
    const had = cellsOf(id), was = Object.fromEntries(Object.keys(cells).map((k) => [k, had[k]?.[1] ?? null]));
    writeCells(id, cells);
    back.push(() => writeCells(id, was));
  }
  return () => back.forEach((f) => f());
}

/** "9 firms are new. 2 have something new, and 1 is here already." */
export function planWords(p: Plan): string {
  const add = p.add.length, change = p.change.length, parts = [change ? `${change} ${change === 1 ? 'has' : 'have'} something new` : '', p.same ? `${p.same} ${p.same === 1 ? 'is' : 'are'} here already, just the same` : ''].filter(Boolean);
  if (!add && !change) return p.same ? `${p.same === 1 ? 'This firm is' : `All ${p.same} firms are`} here already, just the same. There is nothing to bring in.` : 'There is no firm in this list yet.';
  const rest = parts.length ? ` ${cap(list(parts))}.` : '';
  return add ? `${many(add, 'firm')} ${add === 1 ? 'is' : 'are'} new.${rest}` : rest.trim();
}
