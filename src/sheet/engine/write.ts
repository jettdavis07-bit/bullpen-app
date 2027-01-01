/**
 * Writing models in code. A sheet is a list of lines. A line has a short key, a label, and either typed numbers or one formula that is written into every year.
 * Formulas point at other lines by their key and come out as ordinary Excel formulas:
 *
 *   const model = buildBook({
 *     years: { past: [2026], ahead: [2027, 2028, 2029] },
 *     sheets: [
 *       sheet('Inputs', [
 *         cell('tax', 'Tax rate', 0.25, 'percent'),                                  // one cell for the whole model
 *         row('growth', 'Revenue growth', [0.08, 0.07, 0.06], 'percent'),            // one number for each year ahead
 *         row('margin', 'EBITDA margin', [0.2, 0.2, 0.21], 'percent'),
 *       ]),
 *       sheet('Model', [
 *         section('Income statement'),
 *         row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: [1000] }),  // D6: =C6*(1+Inputs!D6)
 *         row('ebitda', 'EBITDA', '=revenue*margin', { past: [195], style: 'total' }),
 *         row('taxes', 'Taxes', '=MAX(0,ebitda)*tax'),                               // D8: =MAX(0,D7)*Inputs!$C$5
 *       ]),
 *     ],
 *   });
 *   model.data                     // for new Book(...)
 *   model.at('revenue', 2028)      // { sheet: 'Model', row: 5, col: 4 }
 *
 * In a formula:
 *   revenue            the same year, on this sheet or on whichever other sheet has it. inputs.revenue says which sheet.
 *   prev(revenue)      the year before. next(revenue) is the year after, and prev(revenue, 2) is two years back.
 *   first(revenue)     the first year ahead. last(revenue) is the final one, and at(revenue, 2028) is the one you name.
 *   ahead(revenue)     all the years ahead, as a range. past(revenue) is the years before them, all(revenue) every year that has something in it.
 *   sofar(revenue)     from the first year ahead up to this one, for running totals.
 *   cogs:sga           every row from cogs to sga, as in =SUM(cogs:sga).
 *   year               the heading of the column.
 *
 * Years in the past get the row's `past` when there is one. Otherwise they get the same formula as the years ahead, wherever everything it reads is there.
 * Colors come by themselves: blue for typed, black for worked out, green for a formula that only reads other sheets.
 */
import { list, many } from '~/core/fmt';
import { sheetNameTrouble } from './editor';
import { isTrouble, readFormula } from './formula';
import { findFn } from './functions';
import { a1, cellAt, colName, quoteSheet } from './refs';
import type { BookData, Look, Range, Ref, SheetData, TableData } from './types';

// ------------------------------------------------------------------------------------------------ what goes in

/** A number, a word or a formula. Text that starts with "=" is a formula. Null leaves the cell empty. */
export type Content = number | string | boolean | null;
/** What a number is. It decides the number format and the word in the units column. A switch is 1 or 0, or the number of a scenario, and shows its zero. */
export type Kind = 'number' | 'whole' | 'switch' | 'percent' | 'multiple' | 'price' | 'shares' | 'days' | 'factor' | 'date' | 'text';
/** How a line stands out. "input", "calc" and "link" only say what you expect, and stop the build when the line turns out to be something else. */
export type Stress = 'total' | 'check' | 'input' | 'calc' | 'link';
export type Style = Kind | Stress | `${Stress} ${Kind}`;
export type Label = string | number;

export interface LineOptions {
  style?: Style;
  /** The word in the units column. It follows from the style unless you give one. */
  unit?: string;
  indent?: 1 | 2 | 3;
  /** A number format of your own. */
  num?: string;
  /** Shows when someone points at the label. */
  note?: string;
}
export interface RowOptions extends LineOptions {
  /** What goes in the years before the forecast: a number for each, or one formula. */
  past?: readonly Content[] | string;
  /** Only in these years. */
  only?: 'past' | 'ahead' | readonly Label[];
}
export interface CellOptions extends LineOptions {
  /** A name Excel knows the cell by. */
  name?: string;
}
export interface Column {
  key: string;
  label: string;
  /** Written into every record that does not bring its own. A column key in it means the same record: "=price*shares". */
  formula?: string;
  style?: Style;
  num?: string;
}
/** A line of a table. `cells` is by column key, or a list in the order of the columns that have no formula. */
export interface Entry { key: string; label: string; cells: readonly Content[] | Readonly<Record<string, Content>>; style?: Style }
/** A line under a table. In its formula `column` means all the records above it: "=MEDIAN(column)". A record's key means that record in the same column. */
export interface Foot { key: string; label: string; formula: string; columns?: readonly string[]; style?: Style }

export type Line =
  | { t: 'row'; key: string; label: string; content: readonly Content[] | string; o: RowOptions }
  | { t: 'cell'; key: string; label: string; content: Content; o: CellOptions }
  | { t: 'section'; label: string }
  | { t: 'words'; label: string }
  | { t: 'gap' }
  | { t: 'table'; key: string; head: string; columns: readonly Column[]; entries: readonly Entry[]; foot: readonly Foot[] }
  | { t: 'sensitivity'; key: string; label: string; o: Sensitivity };

export interface Sensitivity {
  /** The key of the cell to look at. A one-way table can look at several. */
  of: string | readonly string[];
  /** The key of a typed cell on the same sheet, and the values it takes from left to right. */
  across?: readonly [key: string, values: readonly number[]];
  /** The same from top to bottom. */
  down?: readonly [key: string, values: readonly number[]];
}
export interface Years { past?: readonly Label[]; ahead: readonly Label[] }
export interface SheetPlan {
  name: string;
  lines: readonly Line[];
  title?: string;
  subtitle?: string;
  /** When this sheet runs on other years than the rest of the book. */
  years?: Years;
  widths?: Record<string, number>;
}
export interface BookPlan {
  /** Numbers show as 2026A and 2027E. Words are used as they are. */
  years?: Years;
  sheets: readonly SheetPlan[];
  /** Lets loops settle, as in interest on average debt. */
  iterate?: boolean | NonNullable<BookData['iterate']>;
}

const options = <O extends LineOptions>(o: Style | O | undefined): O => (typeof o === 'string' ? { style: o } : (o ?? {})) as O;

export const sheet = (name: string, lines: readonly Line[], o: Omit<SheetPlan, 'name' | 'lines'> = {}): SheetPlan => ({ name, lines, ...o });
/** One line across the years. A list holds a number for each year ahead, or for every year with the past in front. */
export const row = (key: string, label: string, content: readonly Content[] | string, o?: Style | RowOptions): Line => ({ t: 'row', key, label, content, o: options(o) });
/** One cell for the whole model. */
export const cell = (key: string, label: string, content: Content, o?: Style | CellOptions): Line => ({ t: 'cell', key, label, content, o: options(o) });
/** A heading, with an empty line above it. */
export const section = (label: string): Line => ({ t: 'section', label });
export const gap = (): Line => ({ t: 'gap' });
/** A line of plain text in the sheet. */
export const words = (label: string): Line => ({ t: 'words', label });
/** Records down and columns across, for comparable companies, a cap table, sources and uses, or a loan by month. `head` goes above the names. */
export const table = (key: string, head: string, columns: readonly Column[], entries: readonly Entry[], foot: readonly Foot[] = []): Line => ({ t: 'table', key, head, columns, entries, foot });
export const entry = (key: string, label: string, cells: Entry['cells'] = [], style?: Style): Entry => ({ key, label, cells, style });
/** How an answer moves with one or two inputs. The inputs have to be on the same sheet, as in Excel. */
export const sensitivity = (key: string, label: string, o: Sensitivity): Line => ({ t: 'sensitivity', key, label, o });
/** The same number in every one of `count` years. */
export const every = (count: number, x: number): number[] => new Array<number>(count).fill(x);

// ------------------------------------------------------------------------------------------------ what comes out

export interface Written {
  data: BookData;
  /** Where something is: at('revenue', 2028), at('tax'), at('model.debt', 2028) when two sheets have the key, at('alder', 'ev') in a table. */
  at(key: string, column?: Label): Ref;
  /** Every cell of a line, or of a column in a table, from left to right or top to bottom. Empty ones are left out. */
  cells(key: string): Ref[];
  /** Everything with a key, with its sheet in front: "inputs.tax". */
  keys: readonly string[];
  /** The block of each sensitivity table, by its key: the inputs along the edges and the answers. */
  tables: Readonly<Record<string, Range>>;
  /** What was taken out for a person to fill in. */
  blanks: readonly Ref[];
}

/** The number formats of the styles. Negatives go in parentheses, and a zero amount is a dash. */
export const NUM: Readonly<Record<Kind, string>> = {
  number: '#,##0.0_);(#,##0.0);"-"_)',
  whole: '#,##0_);(#,##0);"-"_)',
  switch: '0_)',
  percent: '0.0%_);(0.0%)',
  multiple: '0.0"x"_);(0.0"x")',
  price: '$#,##0.00_);($#,##0.00)',
  shares: '#,##0.0_);(#,##0.0);"-"_)',
  days: '0_);(0)',
  factor: '0.000_);(0.000)',
  date: 'm/d/yyyy',
  text: 'General',
};
const CHECK = '0.000_);(0.000);0.000_)';
const UNITS: Readonly<Record<Kind, string>> = { number: '$m', whole: '', switch: '', percent: '%', multiple: 'x', price: '$', shares: 'm', days: 'days', factor: '', date: '', text: '' };
const STRESSES: readonly string[] = ['total', 'check', 'input', 'calc', 'link'];

interface Read { kind: Kind; stress: Stress | null }
function readStyle(style: Style | undefined): Read {
  const parts = (style ?? 'number').split(' ');
  return { stress: (parts.find((p) => STRESSES.includes(p)) as Stress | undefined) ?? null, kind: (parts.find((p) => !STRESSES.includes(p)) as Kind | undefined) ?? 'number' };
}

const LABELS = 0, UNIT = 1, FIRST = 2;
const TITLE: Look = { bold: true }, SUBTITLE: Look = { italic: true, ink: 'grey' };
const HEAD: Look = { bold: true, ink: 'white', fill: 'navy' }, SECTION: Look = { bold: true, fill: 'blue' }, QUIET: Look = { ink: 'grey' };

/** The years of one sheet and the columns they sit in. */
interface Timeline { labels: { text: string; past: boolean; value: Label }[]; past: number }
interface TablePlace { columns: Map<string, number>; top: number; bottom: number; rows: Map<string, number> }
type Target = { sheet: number; key: string } & (
  | { t: 'cell'; row: number; col: number }
  | { t: 'row'; row: number }
  | { t: 'column'; col: number; table: TablePlace }
  | { t: 'entry'; row: number; table: TablePlace }
);
/** Which cell a formula is for, and what a bare key means there. */
type Place = { sheet: number; who: string } & ({ t: 'cell' } | { t: 'year'; index: number } | { t: 'entry'; row: number; table: TablePlace } | { t: 'foot'; col: number; row: number; table: TablePlace });
interface Block { sheet: number; top: number; left: number; bottom: number; right: number; $top: boolean; $bottom: boolean; $left: boolean; $right: boolean; /** Written as a range even when it is one cell, so that a running total is the same formula all the way along. */ grows?: true }
interface Job { content: Content; look: Look; place: Place; /** Left out when something it reads is not there. */ optional?: true; /** Already an Excel formula. */ done?: true; stress?: Stress | null }

const isFormula = (x: unknown): x is string => typeof x === 'string' && x.startsWith('=');
const slug = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_');
const spot = (row: number, col: number): string => `${colName(col)}${row + 1}`;
const yearKey = (x: Label): string => String(x).toLowerCase().replace(/^(\d{4})[ae]$/, '$1');

/** How far apart two words are, for "Did you mean". */
function distance(a: string, b: string): number {
  let before = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const now = [i];
    for (let j = 1; j <= b.length; j++) now[j] = Math.min(now[j - 1] + 1, before[j] + 1, before[j - 1] + Number(a[i - 1] !== b[j - 1]));
    before = now;
  }
  return before[b.length];
}
function closest(word: string, all: Iterable<string>): string {
  let best = '', gap = (word.length < 5 ? 1 : Math.max(2, Math.floor(word.length / 3))) + 1;
  for (const w of all) { const d = distance(word, w); if (d < gap) { best = w; gap = d; } }
  return best ? ` Did you mean "${best}"?` : '';
}

const WORD = /[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*/y, NUMBER = /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y, TEXT = /"(?:[^"]|"")*"/y, CALL = /\s*\(/y;
const POINTING = new Set(['prev', 'next', 'first', 'last', 'at', 'all', 'ahead', 'past', 'sofar']);
const found = (re: RegExp, text: string, i: number): string | null => { re.lastIndex = i; return re.exec(text)?.[0] ?? null; };

// Older model fingerprints included the wider label column. Keep its exact width
// with the generated key only. The starting sheets are copies of those sheets.
const originalWidths = new WeakMap<SheetData, number>();
export function originalLabelWidths(data: BookData, key: BookData): BookData {
  return { ...data, sheets: data.sheets.map((sheet, i) => {
    const source = key.sheets[i];
    const width = source?.name === sheet.name ? originalWidths.get(source) : undefined;
    if (width === undefined || sheet.widths?.A !== source.widths?.A) return sheet;
    return { ...sheet, widths: { ...sheet.widths, A: width } };
  }) };
}

class Writer {
  private readonly lines: Timeline[];
  private readonly targets: Map<string, Target>[] = [];
  private readonly jobs: Map<string, Job>[] = [];
  private readonly sheets: SheetData[] = [];
  private readonly names: Record<string, string> = {};
  private readonly later: (() => void)[] = [];
  readonly tables: Record<string, Range> = {};

  constructor(private readonly plan: BookPlan) {
    const seen = new Set<string>();
    for (const s of plan.sheets) {
      const trouble = sheetNameTrouble(s.name, []);
      if (trouble) throw new Error(`A sheet cannot be called "${s.name}". ${trouble}`);
      if (seen.has(slug(s.name))) throw new Error(`Two sheets are called "${s.name}". Give each its own name.`);
      seen.add(slug(s.name));
    }
    this.lines = plan.sheets.map((s) => {
      const y = s.years ?? plan.years, past = y?.past ?? [];
      const labels = [...past.map((value) => ({ value, past: true })), ...(y?.ahead ?? []).map((value) => ({ value, past: false }))].map((l) => ({ ...l, text: typeof l.value === 'number' ? `${l.value}${l.past ? 'A' : 'E'}` : l.value }));
      if (new Set(labels.map((l) => yearKey(l.value))).size < labels.length) throw new Error(`A year is there twice on the sheet "${s.name}".`);
      return { labels, past: past.length };
    });
    plan.sheets.forEach((s, i) => this.lay(s, i));
    for (const f of this.later) f();
    this.fill();
  }

  // ---------------------------------------------------------------------------------------------- where everything goes

  private register(key: string, target: Target): void {
    const all = this.targets[target.sheet], name = this.plan.sheets[target.sheet].name;
    if (!/^[a-z][a-z0-9_]*$/.test(key)) throw new Error(`"${key}" on the sheet "${name}" cannot be a key. Use small letters, digits and _, and start with a letter.`);
    if (POINTING.has(key) || key === 'column' || key === 'true' || key === 'false') throw new Error(`"${key}" on the sheet "${name}" cannot be a key, because it means something else in a formula.`);
    if (all.has(key)) throw new Error(`Two lines on the sheet "${name}" have the key "${key}". A key can be used once on a sheet.`);
    all.set(key, target);
  }
  private put(sheetAt: number, r: number, c: number, job: Job): void { this.jobs[sheetAt].set(`${r},${c}`, job); }
  private text(sheetAt: number, r: number, c: number, text: string, look: Look): void {
    this.put(sheetAt, r, c, { content: text === '' ? null : /^[='=]/.test(text) ? `'${text}` : text, look, place: { sheet: sheetAt, who: text, t: 'cell' }, done: true });
  }

  private lay(plan: SheetPlan, s: number): void {
    const { labels, past } = this.lines[s], hasYears = plan.lines.some((l) => l.t === 'row');
    this.targets.push(new Map());
    this.jobs.push(new Map());
    const data: SheetData = { name: plan.name, cells: {} };
    this.sheets.push(data);
    if (hasYears && !labels.length) throw new Error(`The sheet "${plan.name}" has rows that run across the years, and the book has no years.`);
    // As wide as the widest thing on the sheet, so that headings run across all of it.
    const widest = Math.max(FIRST + (hasYears ? labels.length : 1), ...plan.lines.map((l) => FIRST + (l.t === 'table' ? l.columns.length : l.t === 'sensitivity' ? (l.o.across?.[1].length ?? [l.o.of].flat().length) : 1)));
    let longest = 22, at = 0;
    const label = (text: string, r: number, look: Look, indent = 0) => { longest = Math.max(longest, text.length + indent * 2 + 2); this.text(s, r, LABELS, text, look); };

    this.text(s, 0, LABELS, plan.title ?? plan.name, TITLE);
    this.text(s, 1, LABELS, plan.subtitle ?? '$ in millions unless the units say otherwise', SUBTITLE);
    at = 3;
    if (hasYears) {
      this.header(s, at, widest);
      data.freeze = spot(at + 1, FIRST);
      at++;
    } else if (widest - FIRST >= 5) data.freeze = spot(0, FIRST); // A wide table without years: at least the labels stay.
    const start = at;
    for (const l of plan.lines) {
      if (l.t === 'gap') { at++; continue; }
      if (l.t === 'section') {
        if (at > start) at++;
        for (let c = 0; c < widest; c++) if (c === LABELS) label(l.label, at, SECTION); else this.put(s, at, c, { content: null, look: SECTION, place: { sheet: s, who: l.label, t: 'cell' } });
        at++;
        continue;
      }
      if (l.t === 'words') { this.text(s, at++, LABELS, l.label, QUIET); continue; }
      if (l.t === 'table') { at = this.table(s, at, l, label); continue; }
      if (l.t === 'sensitivity') { at = this.sensitivity(s, at, l, widest, label); continue; }

      const { kind, stress } = readStyle(l.o.style), edge: Look = stress === 'total' ? { bold: true, top: 'thin' } : stress === 'check' ? { italic: true } : {};
      const look: Look = { num: l.o.num ?? (stress === 'check' ? CHECK : NUM[kind]), ...edge, ...(kind === 'text' ? { align: 'right' } : {}) };
      label(l.label, at, { ...edge, ...(l.o.indent ? { indent: l.o.indent } : {}) }, l.o.indent);
      const unit = l.o.unit ?? (stress === 'check' ? '' : UNITS[kind]);
      if (unit || edge.top) this.text(s, at, UNIT, unit, unit ? { ...edge, ink: 'grey', align: 'center' } : edge);
      if (l.o.note) (data.notes ??= {})[spot(at, LABELS)] = l.o.note;
      if (l.t === 'cell') {
        this.register(l.key, { t: 'cell', sheet: s, key: l.key, row: at, col: FIRST });
        if (l.o.name) this.name(l.o.name, l.key, s, at);
        this.put(s, at, FIRST, { content: l.content, look, place: { sheet: s, who: l.key, t: 'cell' }, stress });
      } else {
        this.register(l.key, { t: 'row', sheet: s, key: l.key, row: at });
        this.across(s, at, l, look, stress, labels, past);
      }
      at++;
    }
    data.widths = { A: Math.min(46, Math.max(12, Math.ceil(longest * 0.85))), B: 8 };
    for (let c = FIRST; c < widest; c++) data.widths[colName(c)] = Math.max(11, data.widths[colName(c)] ?? 0);
    for (const l of plan.lines) if (l.t === 'table') l.columns.forEach((c, i) => { const name = colName(FIRST + i); data.widths![name] = Math.max(data.widths![name], ...c.label.split(' ').map((w) => w.length + 2)); });
    Object.assign(data.widths, plan.widths);
    if (plan.widths?.A === undefined) originalWidths.set(data, Math.min(46, longest));
  }

  private name(name: string, key: string, s: number, r: number): void {
    if (!/^[A-Za-z_][A-Za-z0-9_.]*$/.test(name) || cellAt(name) || /^[rc]$/i.test(name)) throw new Error(`"${name}" cannot be the name of the cell "${key}", because Excel would not take it. Start with a letter and use words such as tax_rate.`);
    if (Object.keys(this.names).some((n) => n.toLowerCase() === name.toLowerCase())) throw new Error(`Two cells have the name "${name}".`);
    this.names[name] = `${quoteSheet(this.plan.sheets[s].name)}!$${colName(FIRST)}$${r + 1}`;
  }

  /** The years. Typed once, on the first sheet that has them, and brought over by a link on every other one. */
  private header(s: number, at: number, widest: number): void {
    const { labels } = this.lines[s], place: Place = { sheet: s, who: 'year', t: 'cell' };
    const same = this.lines.findIndex((l, i) => i < s && this.targets[i].has('year') && l.labels.map((x) => x.text).join() === labels.map((x) => x.text).join());
    this.register('year', { t: 'row', sheet: s, key: 'year', row: at });
    this.text(s, at, LABELS, labels.some((l) => typeof l.value === 'number') ? 'Year ending in' : '', HEAD);
    for (let c = UNIT; c < widest; c++) if (c < FIRST || c >= FIRST + labels.length) this.put(s, at, c, { content: null, look: HEAD, place });
    labels.forEach((l, i) => {
      const before = labels[i - 1]?.value, num = typeof l.value === 'number' ? { num: l.past ? '0"A"_)' : '0"E"_)' } : {}, from = same < 0 ? -1 : (this.targets[same].get('year') as { row: number }).row;
      const content = same >= 0 ? `=${quoteSheet(this.plan.sheets[same].name)}!${spot(from, FIRST + i)}` : typeof l.value === 'number' && l.value - 1 === before ? `=${spot(at, FIRST + i - 1)}+1` : l.value;
      this.put(s, at, FIRST + i, { content, look: { ...HEAD, ...num, align: 'right' }, place, done: true });
    });
  }

  /** The rule above a total runs on over a year that stays empty. */
  private line(s: number, r: number, c: number, look: Look, place: Place): void { if (look.top) this.put(s, r, c, { content: null, look: { top: look.top }, place }); else this.jobs[s].delete(`${r},${c}`); }

  private across(s: number, r: number, l: Extract<Line, { t: 'row' }>, look: Look, stress: Stress | null, labels: Timeline['labels'], past: number): void {
    const { content, o } = l, ahead = labels.length - past, only = o.only, sheetName = this.plan.sheets[s].name;
    if (Array.isArray(only)) for (const y of only) if (!labels.some((x) => yearKey(x.value) === yearKey(y as Label))) throw new Error(`"${l.key}" on the sheet "${sheetName}" is only for ${y as Label}, and there is no such year.`);
    const wanted = (i: number) => !only || (only === 'past' ? i < past : only === 'ahead' ? i >= past : (only as readonly Label[]).some((y) => yearKey(y) === yearKey(labels[i].value)));
    const typed = typeof content === 'string' ? null : content, whole = typed !== null && typed.length === labels.length && !o.past;
    const list1 = (xs: readonly Content[], count: number, which: string) => { if (xs.length !== count) throw new Error(`"${l.key}" on the sheet "${sheetName}" has ${many(xs.length, 'number')} for ${many(count, 'year')} ${which}.`); };
    if (typed && !whole) list1(typed, ahead, 'ahead');
    if (o.past && typeof o.past !== 'string') list1(o.past, past, 'in the past');
    if (typeof content === 'string' && !isFormula(content)) throw new Error(`The formula of "${l.key}" on the sheet "${sheetName}" has to start with an equals sign.`);
    labels.forEach((_, i) => {
      const place: Place = { sheet: s, who: l.key, t: 'year', index: i }, before = i < past;
      this.line(s, r, FIRST + i, look, place);
      if (!wanted(i)) return;
      const mine = before && o.past !== undefined ? (typeof o.past === 'string' ? o.past : o.past[i]) : typed ? (whole ? typed[i] : before ? null : typed[i - past]) : (content as string);
      if (mine === null || mine === undefined) return;
      this.put(s, r, FIRST + i, { content: mine, look, place, stress, ...(before && (o.past === undefined || typeof o.past === 'string') ? { optional: true as const } : {}) });
    });
  }

  private table(s: number, at: number, l: Extract<Line, { t: 'table' }>, label: (text: string, r: number, look: Look) => void): number {
    const head: Look = { bold: true, bottom: 'thin' }, name = this.plan.sheets[s].name, top = at + 1, place: TablePlace = { columns: new Map(), rows: new Map(), top, bottom: top + l.entries.length - 1 };
    if (!l.entries.length || !l.columns.length) throw new Error(`The table "${l.key}" on the sheet "${name}" needs at least one column and one record.`);
    label(l.head, at, { ...head, wrap: true });
    this.put(s, at, UNIT, { content: null, look: head, place: { sheet: s, who: l.key, t: 'cell' } });
    l.columns.forEach((c, i) => {
      place.columns.set(c.key, FIRST + i);
      this.register(c.key, { t: 'column', sheet: s, key: c.key, col: FIRST + i, table: place });
      this.text(s, at, FIRST + i, c.label, { ...head, wrap: true, align: readStyle(c.style).kind === 'text' ? 'left' : 'right' });
    });
    const plain = l.columns.filter((c) => c.formula === undefined);
    const lookOf = (c: Column, style: Style | undefined): Look => {
      const own = readStyle(c.style), over = readStyle(style), kind = style && style.split(' ').some((p) => !STRESSES.includes(p)) ? over.kind : own.kind, strong = over.stress ?? own.stress;
      return { num: c.num ?? NUM[kind], ...(strong === 'total' ? { bold: true } : {}), ...(over.stress === 'total' ? { top: 'thin' as const } : {}), ...(kind === 'text' ? { align: 'left' as const } : {}) };
    };
    const edgeOf = (style: Style | undefined): Look => (readStyle(style).stress === 'total' ? { bold: true, top: 'thin' } : {});
    l.entries.forEach((e, k) => {
      const r = top + k, cells = Array.isArray(e.cells) ? null : (e.cells as Readonly<Record<string, Content>>), given = cells ? null : (e.cells as readonly Content[]);
      this.register(e.key, { t: 'entry', sheet: s, key: e.key, row: r, table: place });
      place.rows.set(e.key, r);
      label(e.label, r, edgeOf(e.style));
      if (readStyle(e.style).stress === 'total') this.put(s, r, UNIT, { content: null, look: edgeOf(e.style), place: { sheet: s, who: e.key, t: 'cell' } });
      if (given && given.length > plain.length) throw new Error(`"${e.key}" in the table "${l.key}" has ${many(given.length, 'value')}, and only ${many(plain.length, 'column')} without a formula. Give them by column key.`);
      if (cells) for (const key of Object.keys(cells)) if (!place.columns.has(key)) throw new Error(`"${e.key}" in the table "${l.key}" has something for the column "${key}", and there is no such column.${closest(key, place.columns.keys())}`);
      l.columns.forEach((c, i) => {
        const own = cells ? cells[c.key] : given![plain.indexOf(c)], content = own !== undefined ? own : (c.formula ?? null), look = lookOf(c, e.style);
        this.put(s, r, FIRST + i, { content, look, place: { sheet: s, who: `${e.key}, ${c.key}`, t: 'entry', row: r, table: place } });
      });
    });
    l.foot.forEach((f, k) => {
      const r = place.bottom + 1 + k, edge = edgeOf(f.style);
      this.register(f.key, { t: 'entry', sheet: s, key: f.key, row: r, table: place });
      place.rows.set(f.key, r);
      label(f.label, r, edge);
      if (edge.bold) this.put(s, r, UNIT, { content: null, look: edge, place: { sheet: s, who: f.key, t: 'cell' } });
      for (const key of f.columns ?? []) if (!place.columns.has(key)) throw new Error(`"${f.key}" under the table "${l.key}" is for the column "${key}", and there is no such column.${closest(key, place.columns.keys())}`);
      l.columns.forEach((c, i) => {
        const here = f.columns ? f.columns.includes(c.key) : readStyle(c.style).kind !== 'text';
        if (here || edge.bold) this.put(s, r, FIRST + i, { content: here ? f.formula : null, look: lookOf(c, f.style), place: { sheet: s, who: `${f.key}, ${c.key}`, t: 'foot', col: FIRST + i, row: r, table: place } });
      });
    });
    return place.bottom + l.foot.length + 1;
  }

  /** Laid out as Excel does it: the formula in the corner, one input along the top, the other down the side, and the answers in between. */
  private sensitivity(s: number, at: number, l: Extract<Line, { t: 'sensitivity' }>, widest: number, label: (text: string, r: number, look: Look) => void): number {
    const { across, down } = l.o, of = [l.o.of].flat() as string[], name = this.plan.sheets[s].name, place: Place = { sheet: s, who: l.key, t: 'cell' };
    if (!across && !down) throw new Error(`The sensitivity table "${l.key}" needs an input across the top or down the side.`);
    if (across && down && of.length > 1) throw new Error(`The sensitivity table "${l.key}" has two inputs, so it can only look at one answer.`);
    if (across && !down) throw new Error(`The sensitivity table "${l.key}" has one input. Put it down the side, so that the answers can stand next to each other.`);
    if (at > (this.lines[s].labels.length ? 4 : 3)) at++;
    for (let c = 0; c < widest; c++) if (c === LABELS) label(l.label, at, SECTION); else this.put(s, at, c, { content: null, look: SECTION, place });
    const top = at + 2, width = across ? across[1].length : of.length, height = down![1].length, corner = top;
    this.later.push(() => {
      const input = (key: string): string => {
        const t = this.find(key, place);
        if (t.t !== 'cell') throw new Error(`The sensitivity table "${l.key}" can only change a single cell, and "${key}" is not one.`);
        if (t.sheet !== s) throw new Error(`The sensitivity table "${l.key}" is on "${name}" and changes "${key}" on "${this.plan.sheets[t.sheet].name}". Excel needs both on the same sheet.`);
        return spot(t.row, t.col);
      };
      const formats = of.map((key) => { const t = this.find(key, place); if (t.t !== 'cell') throw new Error(`The sensitivity table "${l.key}" looks at "${key}", which is not a single cell.`); return this.jobs[t.sheet].get(`${t.row},${t.col}`)?.look.num; });
      const axis = (key: string): { num?: string; now: Content } => { const t = this.find(key, place) as Extract<Target, { t: 'cell' }>, j = this.jobs[t.sheet].get(`${t.row},${t.col}`); return { num: j?.look.num, now: j?.content ?? null }; };
      const words1 = (key: string): string => String(this.jobs[s].get(`${(this.find(key, place) as Extract<Target, { t: 'cell' }>).row},${LABELS}`)?.content ?? key);
      const downInput = input(down![0]), acrossInput = across && input(across[0]), left = axis(down![0]), over = across && axis(across[0]);
      if (across) {
        this.text(s, top - 1, FIRST, words1(across[0]), { italic: true });
        this.put(s, corner, UNIT, { content: `=${of[0]}`, look: { num: formats[0], bold: true, bottom: 'thin' }, place });
        across[1].forEach((x, i) => this.put(s, top, FIRST + i, { content: x, look: { num: over!.num, ink: 'blue', bottom: 'thin', bold: true }, place, done: true }));
      } else of.forEach((key, i) => {
        this.text(s, top - 1, FIRST + i, words1(key), { italic: true, align: 'right', wrap: true });
        this.put(s, top, FIRST + i, { content: `=${key}`, look: { num: formats[i], bold: true, bottom: 'thin' }, place });
      });
      label(words1(down![0]), top + 1, { italic: true });
      down![1].forEach((x, k) => {
        this.put(s, top + 1 + k, UNIT, { content: x, look: { num: left.num, ink: 'blue', bold: true }, place, done: true });
        for (let i = 0; i < width; i++) this.put(s, top + 1 + k, FIRST + i, { content: null, look: { num: formats[across ? 0 : i], ...(x === left.now && (!across || across[1][i] === over!.now) ? { bold: true, fill: 'grey' as const } : {}) }, place });
      });
      const block: Range = { sheet: name, top, left: UNIT, bottom: top + height, right: UNIT + width }, t: TableData = { at: a1(block), ...(acrossInput ? { rowInput: acrossInput } : {}), colInput: downInput };
      (this.sheets[s].tables ??= []).push(t);
      this.tables[l.key] = block;
    });
    return top + height + 1;
  }

  // ---------------------------------------------------------------------------------------------- from keys to cells

  private fail(p: Place, say: string): never {
    const when = p.t === 'year' ? ` in ${this.lines[p.sheet].labels[p.index].text}` : '';
    throw new Error(`"${p.who}"${when} on the sheet "${this.plan.sheets[p.sheet].name}" ${say}`);
  }
  /** What a key stands for: something in the same table, on the same sheet, or on the one other sheet that has it. */
  private find(word: string, p: Place): Target {
    const dot = word.indexOf('.');
    if (dot > 0) {
      const s = this.plan.sheets.findIndex((x) => slug(x.name) === word.slice(0, dot).toLowerCase()), key = word.slice(dot + 1);
      if (s < 0) this.fail(p, `points at "${word}", and there is no sheet called "${word.slice(0, dot)}".${closest(word.slice(0, dot), this.plan.sheets.map((x) => slug(x.name)))}`);
      return this.targets[s].get(key) ?? this.fail(p, `points at "${word}", and nothing on that sheet has the key "${key}".${closest(key, this.targets[s].keys())}`);
    }
    const here = this.targets[p.sheet].get(word);
    if (here) return here;
    const others = this.targets.flatMap((t, i) => (i !== p.sheet && t.has(word) ? [t.get(word)!] : []));
    if (others.length === 1) return others[0];
    if (others.length) this.fail(p, `points at "${word}", which is on the sheets ${list(others.map((t) => `"${this.plan.sheets[t.sheet].name}"`))}. Say which one, as in ${slug(this.plan.sheets[others[0].sheet].name)}.${word}.`);
    if (cellAt(word)) this.fail(p, `points at ${word} by its place. Point at a line by its key, so that the formula still works when lines move.`);
    return this.fail(p, `points at "${word}", and nothing has that key.${closest(word, new Set(this.targets.flatMap((t) => [...t.keys()])))}`);
  }

  /** The column of a year on another line's sheet, or -1. Years are matched by name, so sheets may start in different years. */
  private column(target: Target, label: Label): number { const i = this.lines[target.sheet].labels.findIndex((l) => yearKey(l.value) === yearKey(label)); return i < 0 ? -1 : FIRST + i; }
  private has(s: number, r: number, c: number): boolean { const j = this.jobs[s].get(`${r},${c}`); return !!j && j.content !== null; }

  /** One key, by itself or inside prev(...), first(...) and the others. Null when that cell is off the edge. */
  private point(how: string, args: string[], p: Place): Block | null {
    const word = args[0] ?? '';
    if (!found(WORD, word, 0) || found(WORD, word, 0) !== word) this.fail(p, `has ${how}(${args.join(', ')}). There has to be one key inside, as in ${how}(revenue).`);
    const t = this.find(word, p), loose = p.t === 'cell', one = (r: number, c: number, $row: boolean, $col: boolean): Block => ({ sheet: t.sheet, top: r, bottom: r, left: c, right: c, $top: $row, $bottom: $row, $left: $col, $right: $col });
    if (how === 'at') {
      if (args.length !== 2) this.fail(p, `has at(${args.join(', ')}). It needs a key and a column, as in at(revenue, 2028).`);
      if (t.t === 'row') { const c = this.column(t, args[1]); return c < 0 ? this.fail(p, `points at ${args[1]} of "${word}", and there is no such year.`) : one(t.row, c, false, !loose); }
      if (t.t === 'entry') { const c = t.table.columns.get(args[1]); return c === undefined ? this.fail(p, `points at the column "${args[1]}" of "${word}", and there is no such column.${closest(args[1], t.table.columns.keys())}`) : one(t.row, c, !loose, !loose); }
      return this.fail(p, `has at(${args.join(', ')}), and "${word}" is ${t.t === 'cell' ? 'a single cell, so its key is enough' : 'a column. Put the record first'}.`);
    }
    if (t.t === 'cell') return how ? this.fail(p, `has ${how}(${word}), and "${word}" is a single cell, so its key is enough.`) : one(t.row, t.col, !loose, !loose);
    const by = args[1] === undefined ? 1 : Number(args[1]);
    if (args.length > (how === 'prev' || how === 'next' ? 2 : 1) || !Number.isInteger(by) || by < 1) this.fail(p, `has ${how}(${args.join(', ')}), which has something in it that does not belong there.`);

    if (t.t === 'column') {
      const { top, bottom } = t.table, inside = (p.t === 'entry' || p.t === 'foot') && p.table === t.table, down = (a: number, b: number, $: boolean): Block => ({ ...one(a, t.col, $, false), bottom: b });
      if (how === 'all' || how === 'ahead') return down(top, bottom, !loose && p.t !== 'foot');
      if (how === 'first' || how === 'last') { const r = how === 'first' ? top : bottom; return one(r, t.col, !loose, false); }
      if (how === 'sofar' && p.t === 'entry' && inside) return { ...down(top, p.row, true), $bottom: false, grows: true };
      if (!inside) return this.fail(p, `points at "${word}", which is a column of a table. Say which record with at(record, ${word}), or take them all with all(${word}).`);
      if (!how) return one(p.row, t.col, false, false);
      if (how === 'past' || p.t !== 'entry') return this.fail(p, `has ${how}(${word}), which has no meaning in a table.`);
      const r = p.row + (how === 'prev' ? -by : by);
      return r < top || r > bottom ? null : one(r, t.col, false, false);
    }
    if (t.t === 'entry') {
      if (p.t === 'foot' && p.table === t.table && !how) return one(t.row, p.col, false, false);
      return this.fail(p, `points at "${word}", which is a record in a table. Say which column, as in at(${word}, ${[...t.table.columns.keys()][0]}).`);
    }

    // A line across the years.
    const { labels, past } = this.lines[t.sheet], held = !loose, stretch = (a: number, b: number): Block | null => (a > b ? null : { ...one(t.row, FIRST + a, false, held), right: FIRST + b });
    if (how === 'first' || how === 'last') return one(t.row, FIRST + (how === 'first' ? past : labels.length - 1), false, held);
    if (how === 'ahead') return stretch(past, labels.length - 1);
    if (how === 'past') return stretch(0, past - 1);
    if (how === 'all') { const there = labels.flatMap((_, i) => (this.has(t.sheet, t.row, FIRST + i) ? [i] : [])); return there.length ? stretch(there[0], there[there.length - 1]) : null; }
    if (p.t !== 'year') return this.fail(p, `points at "${word}", which has a number for every year. Say which one: first(${word}), last(${word}), at(${word}, ${labels[past]?.value ?? labels[0].value}), or ahead(${word}) for all of them.`);
    const now = this.lines[p.sheet].labels[p.index], here = this.column(t, now.value);
    if (here < 0) return this.fail(p, `points at "${word}" on the sheet "${this.plan.sheets[t.sheet].name}", which has no column for ${now.text}.`);
    if (how === 'sofar') return here < FIRST + past ? null : { ...one(t.row, FIRST + past, false, true), right: here, $right: false, grows: true };
    const c = here + (how === 'prev' ? -by : how === 'next' ? by : 0);
    return c < FIRST || c >= FIRST + labels.length ? null : one(t.row, c, false, false);
  }

  /** Turns a formula written with keys into an Excel one. Null when it reaches past the edge of the years. */
  private translate(formula: string, p: Place): { text: string; reads: Block[]; lost: string | null } {
    const parts: (string | Block)[] = [];
    let lost: string | null = null;
    for (let i = 1; i < formula.length; ) {
      const quick = found(TEXT, formula, i) ?? found(NUMBER, formula, i);
      if (quick) { parts.push(quick); i += quick.length; continue; }
      const word = found(WORD, formula, i);
      if (!word) {
        if (formula[i] === '$') this.fail(p, 'has a dollar sign in its formula. Leave it out: the writer puts dollar signs where they belong.');
        if (!/\s/.test(formula[i])) parts.push(formula[i]);
        i++;
        continue;
      }
      const from = i;
      i += word.length;
      const bracket = found(CALL, formula, i);
      let block: Block | null;
      if (bracket && POINTING.has(word)) {
        const end = formula.indexOf(')', i);
        if (end < 0) this.fail(p, `is missing the bracket that closes ${word}(.`);
        const args = formula.slice(i + bracket.length, end).split(',').map((x) => x.trim());
        block = this.point(word, args, p);
        i = end + 1;
      } else if (bracket) {
        if (!findFn(word)) this.fail(p, `uses the function ${word.toUpperCase()}, which does not exist here.`);
        parts.push(word.toUpperCase());
        continue;
      } else if (/^(true|false)$/i.test(word)) { parts.push(word.toUpperCase()); continue; }
      else if (word === 'column' && p.t === 'foot') block = { sheet: p.sheet, top: p.table.top, bottom: p.table.bottom, left: p.col, right: p.col, $top: false, $bottom: false, $left: false, $right: false };
      else block = this.point('', [word], p);
      if (!block) lost ??= formula.slice(from, i);
      parts.push(block ?? '0');
    }

    let text = '=';
    const reads: Block[] = [], corner = (b: Block, end: boolean) => `${(end ? b.$right : b.$left) ? '$' : ''}${colName(end ? b.right : b.left)}${(end ? b.$bottom : b.$top) ? '$' : ''}${(end ? b.bottom : b.top) + 1}`;
    for (let i = 0; i < parts.length; i++) {
      const a = parts[i];
      if (typeof a === 'string') { text += a; continue; }
      const b = parts[i + 1] === ':' ? parts[i + 2] : undefined, prefix = a.sheet === p.sheet ? '' : quoteSheet(this.plan.sheets[a.sheet].name) + '!';
      reads.push(a);
      if (b && typeof b !== 'string') {
        if (b.sheet !== a.sheet) this.fail(p, 'has a range that starts on one sheet and ends on another.');
        reads.push(b);
        text += `${prefix}${corner(a, false)}:${corner(b, true)}`;
        i += 2;
      } else text += prefix + corner(a, false) + (a.top === a.bottom && a.left === a.right && !a.grows ? '' : ':' + corner(a, true));
    }
    return { text, reads, lost };
  }

  /** The first thing a formula reads that has nothing in it. In a column or a stretch of years one number is enough, because a company may have no EBITDA to show. */
  private missing(reads: readonly Block[]): Block | null {
    const some = (b: Block): boolean => { for (let r = b.top; r <= b.bottom; r++) for (let c = b.left; c <= b.right; c++) if (this.has(b.sheet, r, c)) return true; return false; };
    return reads.find((b) => !some(b)) ?? null;
  }

  private fill(): void {
    // Formulas in past years go where everything they read is there. Taking one out can empty another, so go round until nothing changes.
    for (let changed = true; changed; ) {
      changed = false;
      this.jobs.forEach((jobs, s) => jobs.forEach((j, at) => {
        if (!j.optional || !isFormula(j.content)) return;
        const t = this.translate(j.content, j.place), [r, c] = at.split(',').map(Number);
        if (t.lost || this.missing(t.reads)) { this.line(s, r, c, j.look, j.place); changed = true; }
      }));
    }
    this.jobs.forEach((jobs, s) => {
      const data = this.sheets[s], looks: Look[] = [], known = new Map<string, number>();
      const lookAt = (look: Look): number => { const key = JSON.stringify(look); let i = known.get(key); if (i === undefined) { i = looks.push(look) - 1; known.set(key, i); } return i; };
      for (const [at, j] of [...jobs].sort(byPlace)) {
        const [r, c] = at.split(',').map(Number), made = this.finish(j), look = Object.fromEntries(Object.entries({ ...j.look, ...made.ink }).filter(([, v]) => v !== undefined)) as Look;
        if (made.content === null && !Object.keys(look).length) continue;
        data.cells[spot(r, c)] = Object.keys(look).length ? [made.content, lookAt(look)] : [made.content];
      }
      if (looks.length) data.looks = looks;
    });
  }
  private finish(j: Job): { content: Content; ink: Look } {
    const { content, place: p } = j, formula = isFormula(content);
    if (j.stress === 'input' && formula) this.fail(p, 'says it is an input, and it has a formula.');
    if ((j.stress === 'calc' || j.stress === 'link') && !formula && p.t !== 'year') this.fail(p, `says it is a ${j.stress === 'link' ? 'link' : 'calculation'}, and it has no formula.`);
    if (j.done) return { content, ink: {} };
    if (!formula) return { content: typeof content === 'string' && /^['=]/.test(content) ? `'${content}` : content, ink: content === null ? {} : { ink: 'blue' } };
    const t = this.translate(content, p);
    if (t.lost) this.fail(p, `reads ${t.lost}, and there is no column for that. Give the book a year before the forecast, or start the row with a number of its own.`);
    const empty = this.missing(t.reads);
    if (empty) {
      const all = [...this.targets[empty.sheet].values()], who = all.find((x) => x.t === 'column' && x.col === empty.left && empty.top >= x.table.top && empty.top <= x.table.bottom) ?? all.find((x) => 'row' in x && x.row === empty.top), label = this.lines[empty.sheet].labels[empty.left - FIRST]?.text;
      this.fail(p, `reads ${who ? `"${who.key}"` : spot(empty.top, empty.left)}${who?.t === 'row' && label ? ` in ${label}` : ''}, and there is nothing there.`);
    }
    const f = readFormula(t.text);
    if (isTrouble(f)) this.fail(p, `has a formula Excel cannot read. ${f.say} It came out as ${t.text}.`);
    const away = t.reads.length > 0 && t.reads.every((b) => b.sheet !== p.sheet);
    if (j.stress === 'link' && !away) this.fail(p, 'says it is a link, and it reads its own sheet.');
    return { content: t.text, ink: away ? { ink: 'green' } : {} };
  }

  // ---------------------------------------------------------------------------------------------- handing it over

  result(): Written {
    const { iterate } = this.plan, data: BookData = { v: 1, sheets: this.sheets };
    if (Object.keys(this.names).length) data.names = this.names;
    if (iterate) data.iterate = iterate === true ? { max: 100, change: 0.001 } : iterate;
    const sheetOf = (t: Target) => this.plan.sheets[t.sheet].name, seek = (key: string): Target => {
      const dot = key.indexOf('.'), s = dot > 0 ? this.plan.sheets.findIndex((x) => slug(x.name) === key.slice(0, dot).toLowerCase()) : -1, word = dot > 0 ? key.slice(dot + 1) : key;
      const all = this.targets.flatMap((t, i) => ((dot < 0 || i === s) && t.has(word) ? [t.get(word)!] : []));
      if (!all.length) throw new Error(`Nothing in this book has the key "${key}".${closest(word, new Set(this.targets.flatMap((t) => [...t.keys()])))}`);
      if (all.length > 1 && word !== 'year') throw new Error(`"${key}" is on the sheets ${list(all.map((t) => `"${sheetOf(t)}"`))}. Say which one, as in ${slug(sheetOf(all[0]))}.${key}.`);
      return all[0];
    };
    return {
      data, blanks: [], tables: this.tables,
      keys: this.targets.flatMap((t, s) => [...t.keys()].map((k) => `${slug(this.plan.sheets[s].name)}.${k}`)),
      at: (key, column) => {
        const t = seek(key), sheetName = sheetOf(t);
        if (t.t === 'cell') return { sheet: sheetName, row: t.row, col: t.col };
        if (column === undefined) throw new Error(`"${key}" has more than one cell. Say which one, as in at('${key}', ${t.t === 'row' ? this.lines[t.sheet].labels[this.lines[t.sheet].past]?.value : t.t === 'entry' ? `'${[...t.table.columns.keys()][0]}'` : `'${[...t.table.rows.keys()][0]}'`}).`);
        const c = t.t === 'row' ? this.column(t, column) : t.t === 'entry' ? (t.table.columns.get(String(column)) ?? -1) : t.col, r = t.t === 'column' ? (t.table.rows.get(String(column)) ?? -1) : t.row;
        if (c < 0 || r < 0) throw new Error(`"${key}" has nothing called ${column}.`);
        return { sheet: sheetName, row: r, col: c };
      },
      cells: (key) => {
        const t = seek(key), out: Ref[] = [], add = (r: number, c: number) => { if (this.has(t.sheet, r, c)) out.push({ sheet: sheetOf(t), row: r, col: c }); };
        if (t.t === 'cell') add(t.row, t.col);
        else if (t.t === 'row') this.lines[t.sheet].labels.forEach((_, i) => add(t.row, FIRST + i));
        else if (t.t === 'entry') for (const c of t.table.columns.values()) add(t.row, c);
        else for (const r of t.table.rows.values()) add(r, t.col);
        return out;
      },
    };
  }
}
const byPlace = ([a]: [string, Job], [b]: [string, Job]): number => { const [r, c] = a.split(',').map(Number), [q, d] = b.split(',').map(Number); return r - q || c - d; };

/** Turns a plan into a book, or stops with a sentence that says which line is wrong and why. */
export const buildBook = (plan: BookPlan): Written => new Writer(plan).result();

// ------------------------------------------------------------------------------------------------ taking parts out

/**
 * The same book with some answers taken out for a person to fill in. Those cells keep their number format and turn yellow.
 * A key takes out every formula of its line, and [key, year] a single cell. With `lock` on, everything else that is filled in cannot be changed.
 */
export function blanked(book: Written, keys: readonly (string | readonly [key: string, column: Label])[], o: { lock?: boolean } = {}): Written {
  const data: BookData = structuredClone(book.data), blanks: Ref[] = [...book.blanks], sheetOf = (name: string): SheetData => data.sheets.find((s) => s.name === name)!;
  for (const k of keys) {
    const all = typeof k === 'string' ? book.cells(k) : [book.at(k[0], k[1])], typedIn = (r: Ref) => sheetOf(r.sheet).cells[spot(r.row, r.col)]?.[0];
    const formulas = all.filter((r) => isFormula(typedIn(r)));
    for (const r of formulas.length ? formulas : all) {
      const s = sheetOf(r.sheet), at = spot(r.row, r.col), { ink: _, ...look } = s.looks?.[s.cells[at]?.[1] ?? -1] ?? {}, marked: Look = { ...look, fill: 'yellow' }, looks = (s.looks ??= []), key = JSON.stringify(marked);
      const known = looks.findIndex((l) => JSON.stringify(l) === key);
      s.cells[at] = [null, known >= 0 ? known : looks.push(marked) - 1];
      if (!blanks.some((b) => b.sheet === r.sheet && b.row === r.row && b.col === r.col)) blanks.push(r);
    }
  }
  if (o.lock) for (const s of data.sheets) s.locked = filledRanges(s);
  return { ...book, data, blanks };
}
/** The cells of a sheet that hold something, as ranges: runs along each row, joined with the same run in the row below. */
function filledRanges(s: SheetData): string[] {
  const rows = new Map<number, number[]>();
  for (const [at, [typed]] of Object.entries(s.cells)) if (typed !== null) { const c = cellAt(at)!; const list1 = rows.get(c.row); if (list1) list1.push(c.col); else rows.set(c.row, [c.col]); }
  const open: Range[] = [], done: Range[] = [];
  for (const r of [...rows.keys()].sort((a, b) => a - b)) {
    const cols = rows.get(r)!.sort((a, b) => a - b), runs: [number, number][] = [];
    for (const c of cols) { const last = runs[runs.length - 1]; if (last && last[1] === c - 1) last[1] = c; else runs.push([c, c]); }
    for (const [left, right] of runs) {
      const above = open.find((x) => x.bottom === r - 1 && x.left === left && x.right === right);
      if (above) above.bottom = r;
      else { const x = { sheet: s.name, top: r, left, bottom: r, right }; open.push(x); done.push(x); }
    }
  }
  return done.map((x) => a1(x));
}

/** The same book with one cell changed, for a model with a mistake to find. `typed` is what a person would have typed: a number, or an Excel formula. */
export function changed(book: Written, at: Ref, typed: Content): Written {
  const data: BookData = structuredClone(book.data), s = data.sheets.find((x) => x.name === at.sheet);
  if (!s) throw new Error(`There is no sheet called "${at.sheet}".`);
  const key = spot(at.row, at.col), look = s.cells[key]?.[1];
  s.cells[key] = look === undefined ? [typed] : [typed, look];
  return { ...book, data };
}
