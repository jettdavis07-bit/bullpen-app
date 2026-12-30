/** Dragging the corner of a cell: 2026, 2027 goes on to 2028, Jan to Feb, Q1 to Q2, 2026E to 2027E. Everything else is copied. */
import { addMonths, dateOf, isMonthEnd, MONTHS, WEEKDAYS } from './dates';
import type { Content, Typed } from './journal';
import { isDate } from './typed';

/**
 * auto: what dragging the corner does. One plain number is copied, two or more carry on in their steps, and dates, months, quarters and text with a number carry on by themselves.
 * copy: what Ctrl+R and Ctrl+D do. Nothing is counted up.
 * series: what dragging with Ctrl held does. One plain number counts up by 1.
 */
export type FillHow = 'auto' | 'copy' | 'series';

/** Something that can be counted: a place in a list, and how to write another place in the same way. */
interface Counted {
  /** Only cells of the same kind make a series together. */
  kind: string;
  at: number;
  write: (at: number) => Typed;
}

const LISTS: [name: string, words: string[]][] = [
  ['months', MONTHS], ['mon', MONTHS.map((m) => m.slice(0, 3))], ['weekdays', WEEKDAYS], ['wed', WEEKDAYS.map((d) => d.slice(0, 3))],
];
const wrap = (n: number, size: number): number => ((n % size) + size) % size;
/** The new word in the capitals of the old one: JAN goes to FEB, and jan to feb. */
const cased = (like: string, word: string): string => (like === like.toUpperCase() ? word.toUpperCase() : like === like.toLowerCase() ? word.toLowerCase() : word);

function countText(text: string): Counted | null {
  for (const [kind, words] of LISTS) {
    const at = words.findIndex((w) => w.toLowerCase() === text.toLowerCase());
    if (at >= 0) return { kind, at, write: (n) => cased(text, words[wrap(n, words.length)]) };
  }
  const quarter = /^(q|qtr|quarter)(\s?)([1-4])$/i.exec(text);
  if (quarter) return { kind: `quarter ${quarter[1]}${quarter[2]}`, at: Number(quarter[3]) - 1, write: (n) => quarter[1] + quarter[2] + (wrap(n, 4) + 1) };
  // Excel counts up a number at the end of the text or, when there is none, one at the start. A number in the middle, as in FY2026E, stays.
  const end = /^(.*?\D)(\d{1,15})$/s.exec(text), start = end ? null : /^(\d{1,15})(\D.*)$/s.exec(text), m = end ?? start;
  if (!m) return null;
  const digits = end ? m[2] : m[1], rest = end ? m[1] : m[2], number = (n: number) => String(Math.abs(n)).padStart(digits[0] === '0' ? digits.length : 1, '0');
  if (start && /^(st|nd|rd|th)\b/i.test(rest)) return { kind: 'place', at: Number(digits), write: (n) => `${Math.abs(n)}${placeEnd(Math.abs(n))}${rest.slice(2)}` };
  return { kind: `${end ? 'after' : 'before'} ${rest}`, at: Number(digits), write: (n) => (end ? rest + number(n) : number(n) + rest) };
}
const placeEnd = (n: number): string => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'));

function count(c: Content | null): Counted | null {
  if (!c || c.formula) return null;
  if (typeof c.typed === 'number') return { kind: isDate(c.look.num) && c.typed >= 1 ? 'date' : 'number', at: c.typed, write: (n) => n };
  return typeof c.typed === 'string' ? countText(c.typed) : null;
}

/** Fits a straight line, the way Excel carries on 1, 2, 4. For even steps it is just the next step. */
function line(ys: readonly number[]): (i: number) => number {
  const n = ys.length, step = ys[1] - ys[0];
  if (ys.every((y, i) => i === 0 || Math.abs(y - ys[i - 1] - step) <= 1e-9 * Math.max(1, Math.abs(y)))) return (i) => tidy(ys[0] + step * i);
  const x = (n - 1) / 2, y = ys.reduce((a, b) => a + b, 0) / n;
  const slope = ys.reduce((a, b, i) => a + (i - x) * (b - y), 0) / ys.reduce((a, _, i) => a + (i - x) ** 2, 0);
  return (i) => tidy(y + slope * (i - x));
}
const tidy = (x: number): number => Number(x.toPrecision(14));

/** Dates that are whole months apart go on in months: 1/31, 2/28, 3/31. */
function dates(ds: readonly number[]): (i: number) => number {
  const days = ds.map(dateOf), months = days.map((d) => d.year * 12 + d.month), step = months[1] - months[0];
  const ends = days.every(isMonthEnd), even = months.every((m, i) => i === 0 || m - months[i - 1] === step), whole = ds.every(Number.isInteger);
  if (whole && step !== 0 && even && (ends || days.every((d) => d.day === days[0].day))) {
    // Counting from the last day of a long month keeps every one of them at its month's end.
    return (i) => { const d = addMonths(ds[0], step * i); return ends ? monthEnd(d) : d; };
  }
  return line(ds);
}
const monthEnd = (d: number): number => { const { day } = dateOf(d); return addMonths(d - day + 1, 1) - 1; };

/** For any place along the lane, before it or after it: which of its cells is copied there and, when it counts, what goes in instead. */
export function carryOn(lane: readonly (Content | null)[], how: FillHow): (k: number) => { from: number; typed?: Typed } {
  const n = lane.length, counted = lane.map((c) => (how === 'copy' ? null : count(c)));
  const runs: ({ start: number; size: number; at: (i: number) => number; write: (at: number) => Typed } | null)[] = [];
  for (let i = 0; i < n; ) {
    const first = counted[i];
    let end = i + 1;
    while (end < n && first && counted[end]?.kind === first.kind) end++;
    const values = counted.slice(i, end).flatMap((c) => (c ? [c.at] : [])), alone = values.length === 1;
    const steady = !first || (alone && first.kind === 'number' && how === 'auto');
    const at = alone ? (k: number) => values[0] + k : first?.kind === 'date' ? dates(values) : first && /^(months|mon|weekdays|wed|quarter)/.test(first.kind) ? round(values, first.kind) : line(values);
    for (let j = i; j < end; j++) runs.push(steady ? null : { start: i, size: end - i, at, write: first.write });
    i = end;
  }
  return (k) => {
    const from = wrap(k, n), run = runs[from];
    return run ? { from, typed: run.write(run.at(Math.floor(k / n) * run.size + from - run.start)) } : { from };
  };
}
/** Steps on a list that starts over: Nov, Dec, Jan is one step each, and not one forward and eleven back. */
function round(values: readonly number[], kind: string): (i: number) => number {
  const size = kind.startsWith('quarter') ? 4 : kind.startsWith('m') ? 12 : 7, step = wrap(values[1] - values[0], size);
  const even = values.every((v, i) => i === 0 || wrap(v - values[i - 1], size) === step);
  return even ? (i) => values[0] + step * i : (i) => values[wrap(i, values.length)];
}
