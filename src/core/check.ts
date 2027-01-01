/** Checks an answer and says where it went wrong. The marks are what the red pen draws. */
import { DECIMALS, fmt, type Unit } from './fmt';
import type { ChoiceTask, Draft, EstimateTask, FlowTask, GridTask, MatchTask, NumberField, NumberTask, OrderTask, RapidTask, RecallTask, Rich, SortTask, Within, WordTask } from './exercise';
import { roundTo } from './num';
import { readNumber, typedTo } from './parse';

export type Response =
  | { kind: 'number'; values: Record<string, string> }
  | { kind: 'choice'; picked: number[] }
  | { kind: 'flow'; values: Record<string, string> }
  | { kind: 'order'; order: number[] }
  | { kind: 'match'; picks: (number | null)[] }
  | { kind: 'sort'; bins: (string | null)[] }
  | { kind: 'grid'; values: Record<string, string> }
  | { kind: 'recall'; text: string; hit: string[]; /** Set when Claude did the marking. */ by?: 'self' | 'claude'; note?: Rich }
  | { kind: 'estimate'; value: string }
  | { kind: 'rapid'; values: string[]; ms: number[] }
  | { kind: 'word'; value: string };

export interface Mark {
  /** The field, line, option, card or "row:col" this is about. */
  at: string;
  ok: boolean;
  /** What it should have been, as it would be written. On a right answer: how to write it, when it was typed another way. */
  want?: string;
  note?: Rich;
}
export interface Verdict {
  /** 0 to 1. */
  score: number;
  right: boolean;
  headline: string;
  marks: Mark[];
  note?: Rich;
}

/** Is `got` close enough to `want`? */
export function close(got: number, want: number, unit: Unit, within?: Within, decimals = DECIMALS[unit]): boolean {
  const gap = Math.abs(got - want);
  if (within) return gap <= Math.max(within.abs ?? 0, (within.rel ?? 0) * Math.abs(want)) + 1e-9;
  const half = 0.5 * 10 ** -decimals * (unit === 'pct' ? 0.01 : 1);
  return gap <= Math.max(half, 0.005 * Math.abs(want)) * (1 + 1e-6) + 1e-12;
}

/** Whether a mistake can be told apart from the right answer: it fails the marking, or it passes and is still another number on the page. A wide `within` is there for rough answers, and what passes that is right. */
export function apart(value: number, answer: number, unit: Unit, within?: Within, decimals = DECIMALS[unit]): boolean {
  if (!close(value, answer, unit, within, decimals)) return true;
  const size = Math.abs(answer), room = within ? Math.max(within.abs ?? 0, (within.rel ?? 0) * size) : 0, last = 10 ** -decimals * (unit === 'pct' ? 0.01 : 1);
  return room <= 0.02 * size && Math.abs(value - answer) >= Math.max(last * (within ? 1 + 1e-5 : 1), 0.001 * size) * (1 - 1e-9);
}

/** A number that passes because it is close, and is exactly what a known mistake comes to. A rounding of the answer is never one. */
function slip(typed: string, got: number, f: Pick<NumberField, 'answer' | 'unit' | 'within' | 'traps' | 'decimals'>): Rich | undefined {
  const half = typedTo(typed, f.unit) * (1 + 1e-6) + 1e-9;
  if (Math.abs(got - f.answer) <= half) return undefined;
  return f.traps?.some((t) => Math.abs(got - t.value) <= half && (!f.within || Math.abs(t.value - f.answer) > 2 * half)) ? diagnose(got, f) : undefined;
}

/** The right number with all its zeros, in a field that is in millions or billions already. */
const FULL: Partial<Record<Unit, [number, Rich]>> = { usdm: [1e6, 'Right digits. The m already stands for millions, so leave the zeros off.'], shares: [1e6, 'Right digits. The m already stands for millions, so leave the zeros off.'], usdb: [1e9, 'Right digits. The bn already stands for billions, so leave the zeros off.'] };
/** Why a number is wrong: the trap it matches, or one of the slips anyone can make. */
export function diagnose(got: number, f: Pick<NumberField, 'answer' | 'unit' | 'within' | 'traps' | 'decimals'>): Rich | undefined {
  // A zero is near every small number, and is the slip behind none of them.
  const near = (v: number, w?: Within) => close(got, v, f.unit, w ?? f.within, f.decimals) && (got !== 0 || v === 0);
  // Two mistakes can lead to numbers this close together. The nearer one is named, and both when nothing tells them apart.
  const hits = (f.traps ?? []).filter((t) => near(t.value, t.within)).map((t) => ({ note: t.note, gap: Math.abs(got - t.value) })).sort((a, b) => a.gap - b.gap);
  const notes = [...new Set(hits.filter((h) => h.gap - hits[0].gap <= 1e-9 * Math.max(1, Math.abs(got))).map((h) => h.note))];
  if (notes.length) return notes.length === 1 ? notes[0] : `Two different slips lead to that number. One: ${notes[0]} The other: ${notes[1]}`;
  if (f.answer === 0 || got === 0) return undefined;
  if (near(-f.answer)) return 'Right size, wrong direction. Check the sign.';
  const units: [number, Rich][] = f.unit === 'pct'
    ? [[100, 'That is a hundred times too big. Is it a percent of a percent?'], [0.01, 'That is a hundred times too small.']]
    : [
        ...(FULL[f.unit] ? [FULL[f.unit]!] : []),
        [1000, 'Right digits, a thousand times too big. Check millions against thousands.'],
        [0.001, 'Right digits, a thousand times too small. Check millions against thousands.'],
        [10, 'Right digits, ten times too big. A decimal point slipped.'],
        [0.1, 'Right digits, ten times too small. A decimal point slipped.'],
      ];
  for (const [k, note] of units) if (near(f.answer * k) && Math.abs(got / (f.answer * k) - 1) < 0.2) return note;
  const full = FULL[f.unit];
  if (full && Math.abs(f.answer) >= 10 && got / full[0] === roundTo(f.answer, 0)) return full[1];
  if (f.unit === 'usdm' && !f.within && Number.isInteger(got) && got !== 0 && got === roundTo(f.answer, 0) && Math.abs(f.answer) < 10) return 'That is the right number, rounded. Below $10m, give one decimal.';
  return undefined;
}

const show = (f: Pick<NumberField, 'answer' | 'unit' | 'decimals'>): string => fmt(f.answer, f.unit, { decimals: f.decimals, trim: f.decimals == null });

function verdict(marks: Mark[], score: number, right = score >= 0.999, note?: Rich): Verdict {
  const wrong = marks.filter((m) => !m.ok).length;
  const headline = right ? 'Right.' : score <= 0 ? 'Not this time.' : wrong === 1 ? 'Close. One thing to fix.' : score > 0.5 ? `Mostly there. ${wrong} things to fix.` : `${wrong} things to fix.`;
  return { score, right, headline, marks, note };
}

/** A whole-number rounding of a one-decimal $m answer counts when no known mistake sits on the same number. */
const wholeRounding = (typed: string, got: number, f: Pick<NumberField, 'answer' | 'unit' | 'within' | 'traps' | 'decimals'>): boolean =>
  !f.within && f.unit === 'usdm' && (f.decimals ?? DECIMALS[f.unit]) === 1 && Math.abs(f.answer) >= 10 && Number.isInteger(got) && !typed.includes('.') && Math.abs(got - roundTo(f.answer, 0)) < 1e-9 && !(f.traps ?? []).some((t) => close(got, t.value, f.unit, t.within, f.decimals));

function field(typed: string | undefined, f: Pick<NumberField, 'answer' | 'unit' | 'within' | 'traps' | 'decimals'> & { also?: number[] }, at: string, blank: Rich = 'Left blank.', allowWhole = false): Mark {
  const got = readNumber(typed ?? '', f.unit);
  if (got == null) return { at, ok: false, want: show(f), note: typed?.trim() ? 'I could not read that as a number.' : blank };
  if (f.also?.some((a) => close(got, a, f.unit, f.within, f.decimals))) return { at, ok: true };
  if (close(got, f.answer, f.unit, f.within, f.decimals)) { const note = slip(typed!, got, f); return note ? { at, ok: false, want: show(f), note } : { at, ok: true }; }
  if (allowWhole && wholeRounding(typed!, got, f)) return { at, ok: true };
  // "0.25" for 25% is the right answer in the way a spreadsheet writes it.
  if (f.unit === 'pct' && f.answer !== 0 && !/%|percent|pct|bps?/i.test(typed!) && close(got * 100, f.answer, f.unit, f.within, f.decimals)) return { at, ok: true, want: show(f) };
  // A slip can be typed as a part of one as well, so "0.5" is looked up as 50% first.
  const part = f.unit === 'pct' && Math.abs(got) < 0.01 && Math.abs(f.answer) > 0.01 && !/%|percent|pct|bps?/i.test(typed!);
  return { at, ok: false, want: show(f), note: part ? diagnose(got * 100, f) ?? diagnose(got, { ...f, answer: 0 }) : diagnose(got, f) };
}
const share = (marks: Mark[]): number => (marks.length ? marks.filter((m) => m.ok).length / marks.length : 0);

function number(t: NumberTask, values: Record<string, string>): Verdict {
  const marks = t.fields.map((f) => field(values[f.id], f, f.id, 'Left blank.', true));
  return verdict(marks, share(marks));
}

function choice(t: ChoiceTask, picked: number[]): Verdict {
  const set = new Set(picked);
  const marks: Mark[] = t.options.map((o, i) => ({ at: String(i), ok: !!o.correct === set.has(i), note: o.why })).filter((m) => set.has(+m.at) || t.options[+m.at].correct || !!m.note);
  const good = t.options.filter((o) => o.correct).length, hits = picked.filter((i) => t.options[i]?.correct).length, bad = picked.length - hits;
  const score = t.many ? Math.max(0, (hits - bad) / Math.max(1, good)) : hits ? 1 : 0;
  const right = hits === good && bad === 0;
  return { score: right ? 1 : Math.min(score, 0.9), right, headline: right ? 'Right.' : t.many && hits ? 'Partly right.' : picked.length ? 'Not this one.' : 'Not this time.', marks };
}

function flow(t: FlowTask, values: Record<string, string>): Verdict {
  const unit = t.unit ?? 'usdm', good = new Map<string, number>(); // what is on the page, line by line, as far as it is right
  /** How many numbers a line is added up from, all the way down. Each can be half a tenth off after rounding, and so can the sum itself. A line where nothing happens has nothing to round. */
  const pieces = (id: string): number => {
    const l = t.lines.find((x) => x.id === id);
    return l?.from ? l.from.reduce((a, [part]) => a + pieces(part), 0) : l && [l.answer, ...(l.also ?? [])].every((x) => Math.abs(x) < 1e-9) ? 0 : 1;
  };
  const marks = t.lines.flatMap((l): Mark[] => {
    if (!l.ask) { good.set(l.id, roundTo(l.answer, 1)); return []; }
    const typed = values[l.id]?.trim() ? values[l.id] : '0'; // a line left alone means "no change", which is often the point
    const f = { answer: l.answer, unit, decimals: 1, also: l.also }, was = field(typed, f, l.id), m = was.want == null ? was : { ...was, want: fmt(l.answer, unit, { trim: true, bare: true }) }, got = readNumber(typed, unit);
    // Lines rounded one by one can add up to a tenth more or less. The sum is right all the same, as long as rounding can explain how far off it is.
    const sums = got != null && !!l.from?.every(([id]) => good.has(id)) && close(got, l.from.reduce((a, [id, sign]) => a + sign * good.get(id)!, 0), unit, { abs: 0.05 });
    // Rounding does not turn an increase into a decrease, unless next to nothing happens. "Up 0.1" and "down 0.1" are two different answers.
    const turned = (x: number): boolean => x * got! < 0 && Math.abs(x) > 0.05, answers = [l.answer, ...(l.also ?? [])];
    const adds = sums && answers.some((x) => close(got, x, unit, { abs: 0.05 * (pieces(l.id) + 1) }) && !turned(x));
    if (got != null && (m.ok || adds)) good.set(l.id, got);
    if (m.ok) return [m];
    if (adds) return [{ at: l.id, ok: true }];
    if (!values[l.id]?.trim()) return [{ ...m, note: l.note ?? 'This line moves.' }];
    if (sums) return [{ ...m, note: answers.every(turned) ? 'This is the sum of your lines, but the right sum goes the other way. Each of them is a little off, so write every line to one decimal.' : 'This is the sum of your lines, and each of them is a little off. Write every line to one decimal.' }];
    return [{ ...m, note: l.answer === 0 ? (l.note ?? 'Nothing happens on this line.') : (m.note ?? l.note) }];
  });
  // Most lines do not move, so leaving everything blank must not earn a good score: lines that do move carry the weight.
  const w = (id: string) => (t.lines.find((l) => l.id === id)!.answer !== 0 ? 1 : 0.35);
  const total = marks.reduce((a, m) => a + w(m.at), 0), got = marks.reduce((a, m) => a + (m.ok ? w(m.at) : 0), 0);
  const moved = marks.some((m) => m.ok && t.lines.find((l) => l.id === m.at)!.answer !== 0) || t.lines.every((l) => !l.ask || l.answer === 0);
  return verdict(marks, moved && total ? got / total : 0, marks.every((m) => m.ok));
}

function order(t: OrderTask, o: number[]): Verdict {
  const n = t.items.length;
  const marks: Mark[] = o.map((item, i) => ({ at: String(item), ok: item === i, want: item === i ? undefined : `number ${item + 1}` }));
  let good = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (o.indexOf(i) < o.indexOf(j)) good++;
  const pairs = (n * (n - 1)) / 2, right = marks.every((m) => m.ok) && o.length === n;
  return { score: right ? 1 : Math.max(0, 2 * (good / pairs) - 1) * 0.95, right, headline: right ? 'Right order.' : 'Some of these swap places.', marks };
}

function match(t: MatchTask, picks: (number | null)[]): Verdict {
  const marks: Mark[] = t.pairs.map((p, i) => ({ at: String(i), ok: picks[i] === i || (picks[i] != null && picks[i]! < t.pairs.length && t.pairs[picks[i]!].right === p.right), want: p.right }));
  return verdict(marks.map((m) => (m.ok ? { at: m.at, ok: true } : m)), share(marks));
}

function sort(t: SortTask, bins: (string | null)[]): Verdict {
  const name = (id: string) => t.bins.find((b) => b.id === id)?.label ?? id;
  const marks: Mark[] = t.cards.map((c, i) => (bins[i] === c.bin ? { at: String(i), ok: true, note: c.why } : { at: String(i), ok: false, want: name(c.bin), note: c.why }));
  return verdict(marks, share(marks));
}

export const gridKey = (r: number, c: number): string => `${r}:${c}`;
function grid(t: GridTask, values: Record<string, string>): Verdict {
  const marks: Mark[] = [];
  t.rows.forEach((row, r) => row.cells.forEach((cell, c) => { if (typeof cell === 'object' && 'ask' in cell) marks.push(field(values[gridKey(r, c)], cell, gridKey(r, c))); }));
  return verdict(marks, share(marks));
}

/** Points that must be there count double. Missing one caps the score just under a pass. */
export function recallScore(t: Pick<RecallTask, 'points'>, hit: readonly string[]): number {
  const w = (p: { must?: boolean }) => (p.must ? 2 : 1), total = t.points.reduce((a, p) => a + w(p), 0);
  const got = t.points.reduce((a, p) => a + (hit.includes(p.id) ? w(p) : 0), 0), missed = t.points.some((p) => p.must && !hit.includes(p.id));
  return total ? Math.min(got / total, missed ? 0.79 : 1) : 0;
}
function recall(t: RecallTask, hit: string[], note?: Rich): Verdict {
  const score = recallScore(t, hit), right = score >= 0.8;
  const marks = t.points.map((p) => ({ at: p.id, ok: hit.includes(p.id), note: hit.includes(p.id) ? undefined : p.text }));
  return { score, right, headline: score >= 0.999 ? 'You had all of it.' : right ? 'That answer works.' : score >= 0.4 ? 'Half an answer. Here is the rest.' : 'Worth another look.', marks, note };
}

function estimate(t: EstimateTask, typed: string): Verdict {
  const got = readNumber(typed, t.unit);
  if (got == null || got <= 0) return { score: 0, right: false, headline: 'I could not read that as a number.', marks: [{ at: 'value', ok: false, want: show(t) }] };
  const off = Math.max(got / t.answer, t.answer / got), right = off <= t.factor * 1.0001;
  // From 0.8 on an answer counts as right everywhere else, and a wrong one never does
  const score = right ? 1 : Math.min(0.75, Math.max(0, 1 - Math.log(off / t.factor) / Math.log(10)));
  const ratio = off < 9.95 ? (Math.round(off * 10) / 10).toString() : fmt(Math.round(off), 'int');
  const full = FULL[t.unit], scaled = full ? got / full[0] : 0, million = scaled > 0 && Math.max(scaled / t.answer, t.answer / scaled) <= t.factor * 1.0001;
  const by = off < 1.005 ? 'Exactly.' : off < 1.15 && right ? 'Almost exactly.' : million ? full![1] : `You were ${ratio} times too ${got > t.answer ? 'high' : 'low'}.`;
  return { score, right, headline: right ? (off < 1.15 ? by : `Close enough. ${by}`) : by, marks: [{ at: 'value', ok: right, want: right ? undefined : show({ ...t, decimals: Math.abs(t.answer) < 1 ? 2 : undefined }) }] };
}

function rapid(t: RapidTask, values: string[]): Verdict {
  const marks = t.items.map((q, i) => field(values[i], q, String(i), 'Skipped.')), score = share(marks);
  return { score, right: score >= 0.8, headline: `${marks.filter((m) => m.ok).length} of ${marks.length}.`, marks };
}

export const tidy = (s: string): string => s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9%/ ]+/g, ' ').replace(/\b(the|a|an|its|of|to)\b/g, ' ').replace(/\s+/g, ' ').trim();
function word(t: WordTask, value: string): Verdict {
  const v = tidy(value), right = !!v && t.accept.some((a) => tidy(a) === v || (v.length > 5 && distance(tidy(a), v) <= (v.length > 9 ? 2 : 1)));
  const exact = t.accept.some((a) => tidy(a) === v);
  return { score: right ? 1 : 0, right, headline: !right ? 'Not that word.' : exact ? 'Right.' : `Right. It is written “${t.accept[0]}”.`, marks: [{ at: 'value', ok: right, want: right ? undefined : t.accept[0] }] };
}
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}

export function check(t: Draft, r: Response): Verdict {
  if (t.kind !== r.kind) throw new Error(`A ${r.kind} answer cannot be checked against a ${t.kind} question`);
  switch (t.kind) {
    case 'number': return number(t, (r as Extract<Response, { kind: 'number' }>).values);
    case 'choice': return choice(t, (r as Extract<Response, { kind: 'choice' }>).picked);
    case 'flow': return flow(t, (r as Extract<Response, { kind: 'flow' }>).values);
    case 'order': return order(t, (r as Extract<Response, { kind: 'order' }>).order);
    case 'match': return match(t, (r as Extract<Response, { kind: 'match' }>).picks);
    case 'sort': return sort(t, (r as Extract<Response, { kind: 'sort' }>).bins);
    case 'grid': return grid(t, (r as Extract<Response, { kind: 'grid' }>).values);
    case 'recall': { const a = r as Extract<Response, { kind: 'recall' }>; return recall(t, a.hit, a.note); }
    case 'estimate': return estimate(t, (r as Extract<Response, { kind: 'estimate' }>).value);
    case 'rapid': return rapid(t, (r as Extract<Response, { kind: 'rapid' }>).values);
    case 'word': return word(t, (r as Extract<Response, { kind: 'word' }>).value);
  }
}

/** The response that would get full marks. Used by tests, and by "show me". */
export function perfect(t: Draft): Response {
  const put = (f: Pick<NumberField, 'answer' | 'unit'>): string => (f.unit === 'pct' ? `${f.answer * 100}%` : String(f.answer));
  switch (t.kind) {
    case 'number': return { kind: 'number', values: Object.fromEntries(t.fields.map((f) => [f.id, put(f)])) };
    case 'choice': return { kind: 'choice', picked: t.options.flatMap((o, i) => (o.correct ? [i] : [])) };
    case 'flow': return { kind: 'flow', values: Object.fromEntries(t.lines.filter((l) => l.ask).map((l) => [l.id, put({ answer: l.answer, unit: t.unit ?? 'usdm' })])) };
    case 'order': return { kind: 'order', order: t.items.map((_, i) => i) };
    case 'match': return { kind: 'match', picks: t.pairs.map((_, i) => i) };
    case 'sort': return { kind: 'sort', bins: t.cards.map((c) => c.bin) };
    case 'grid': return { kind: 'grid', values: Object.fromEntries(t.rows.flatMap((row, r) => row.cells.flatMap((cell, c) => (typeof cell === 'object' && 'ask' in cell ? [[gridKey(r, c), put(cell)] as const] : [])))) };
    case 'recall': return { kind: 'recall', text: '', hit: t.points.map((p) => p.id) };
    case 'estimate': return { kind: 'estimate', value: put(t) };
    case 'rapid': return { kind: 'rapid', values: t.items.map(put), ms: t.items.map(() => 1000) };
    case 'word': return { kind: 'word', value: t.accept[0] };
  }
}
