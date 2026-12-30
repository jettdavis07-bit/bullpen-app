/** Picking values out of what a function is given: every number, every cell that meets a condition, text with wildcards. */
import { Area, Areas, Grid, isBlock, single, toGrid, type Operand } from '../operand';
import { readPlain } from '../typed';
import type { Err, Value } from '../types';
import { compare, isErr, NA, sameNumber, toLogical, toNumber, VALUE } from '../values';

/**
 * Calls `see` with every number. In cells and arrays, text and TRUE are passed over; given straight to the function they count, so SUM("3",TRUE) is 4.
 * Brings back the first error it meets.
 */
export function eachNumber(xs: readonly Operand[], see: (x: number) => void): Err | null {
  for (const x of xs) {
    if (typeof x === 'number') see(x);
    else if (x instanceof Area) {
      let error: Err | null = null;
      x.each(({ value }) => {
        if (typeof value === 'number') see(value);
        else if (isErr(value)) { error = value; return true; }
      });
      if (error) return error;
    } else if (x instanceof Areas) {
      const error = eachNumber(x.parts, see);
      if (error) return error;
    } else if (x instanceof Grid) {
      for (const v of x.values) if (typeof v === 'number') see(v); else if (isErr(v)) return v;
    } else {
      const n = toNumber(x);
      if (typeof n !== 'number') return n;
      see(n);
    }
  }
  return null;
}

/** Every number as a list, or the first error. */
export function numbersIn(...xs: Operand[]): number[] | Err {
  const out: number[] = [];
  return eachNumber(xs, (x) => { out.push(x); }) ?? out;
}

/** Works on the numbers unless one of them is an error. */
export const withNumbers = (xs: readonly Operand[], work: (ns: number[]) => Value): Value => {
  const ns = numbersIn(...xs);
  return isErr(ns) ? ns : work(ns);
};

/** Two lists of numbers that belong together, such as x and y. A pair where either one is not a number is left out. */
export function pairsIn(a: Operand, b: Operand, work: (xs: number[], ys: number[]) => Value): Value {
  const p = valuesIn(a), q = valuesIn(b), xs: number[] = [], ys: number[] = [];
  if (p.length !== q.length) return errorIn(p) ?? errorIn(q) ?? NA;
  for (let i = 0; i < p.length; i++) {
    const x = p[i], y = q[i];
    if (isErr(x)) return x;
    if (isErr(y)) return y;
    if (typeof x === 'number' && typeof y === 'number') { xs.push(x); ys.push(y); }
  }
  return work(xs, ys);
}
const errorIn = (vs: readonly Value[]): Err | undefined => vs.find((v): v is Err => isErr(v));

/** Everything in an operand, row by row, empties included. Whole columns stop at the last row in use. */
export function valuesIn(x: Operand): Value[] {
  if (x instanceof Areas) return x.parts.flatMap(valuesIn);
  return isBlock(x) ? [...toGrid(x).values] : [x];
}

/** One number out of an operand that should hold one. */
export function oneNumber(x: Operand | undefined, otherwise: number): number | Err {
  if (x === undefined) return otherwise;
  const v = single(x);
  return v instanceof Grid ? toNumber(v.values[0]) : toNumber(v);
}
export function oneLogical(x: Operand | undefined, otherwise: boolean): boolean | Err {
  if (x === undefined) return otherwise;
  const v = single(x);
  return v instanceof Grid ? toLogical(v.values[0]) : toLogical(v);
}
/** One value out of an operand that should hold one. */
export function oneValue(x: Operand): Value {
  const v = single(x);
  return v instanceof Grid ? v.values[0] : v;
}

/** "Rev*" and "20??" as a test on text. A tilde in front takes * and ? as they are. Capitals make no difference. */
export function wildcard(pattern: string): RegExp {
  let out = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '~' && /[*?~]/.test(pattern[i + 1] ?? '')) out += '\\' + pattern[++i];
    else out += c === '*' ? '[\\s\\S]*' : c === '?' ? '[\\s\\S]' : c.replace(/[\\^$.|+()[\]{}/-]/g, '\\$&');
  }
  return new RegExp(`^${out}$`, 'i');
}
export const hasWildcard = (s: string): boolean => /[*?~]/.test(s);

/**
 * A condition as SUMIFS and COUNTIFS read it: 10, "Texas", ">=100", "<>", "A*".
 * An equals test on a number also finds the same number stored as text. "" finds empty cells and empty text, "=" only empty cells, "<>" everything else.
 */
export function condition(given: Value): (v: Value) => boolean {
  if (given === null) return equals(0);
  if (typeof given !== 'string') return isErr(given) ? (v) => isErr(v) && v.err === given.err : equals(given);
  if (given === '') return (v) => v === null || v === '';
  const [, sign, rest] = /^(>=|<=|<>|>|<|=|)([\s\S]*)$/.exec(given)!;
  if (rest === '') return sign === '=' ? (v) => v === null : sign === '<>' ? (v) => v !== null : () => false;
  const number = readPlain(rest), logical = /^true$/i.test(rest) ? true : /^false$/i.test(rest) ? false : null, target = number ?? logical ?? rest;
  if (/^#(DIV\/0!|N\/A|NAME\?|NUM!|REF!|VALUE!)$/i.test(rest) && (sign === '' || sign === '=' || sign === '<>')) {
    const is = (v: Value) => isErr(v) && v.err === rest.toUpperCase();
    return sign === '<>' ? (v) => !is(v) : is;
  }
  if (sign === '' || sign === '=') return equals(target);
  if (sign === '<>') { const same = equals(target); return (v) => !same(v); }
  return (v) => {
    if (v === null || isErr(v) || typeof v !== typeof target) return false;
    const order = compare(v, target);
    return sign === '>' ? order > 0 : sign === '<' ? order < 0 : sign === '>=' ? order >= 0 : order <= 0;
  };
}
function equals(target: number | string | boolean): (v: Value) => boolean {
  if (typeof target === 'number') return (v) => (typeof v === 'number' ? sameNumber(v, target) : typeof v === 'string' && readPlain(v) === target);
  if (typeof target === 'boolean') return (v) => v === target;
  const test = wildcard(target);
  return (v) => typeof v === 'string' && test.test(v);
}

/**
 * Walks ranges that lie side by side and calls `see` with the row and column of each place where every condition holds.
 * Whole columns stop at the last cell in use; `rest` is how many places below that were not walked and would have passed, being empty.
 */
export function matching(tests: [Operand, Operand][], see: (row: number, col: number) => void): { rest: number } | Err {
  const areas: (Area | Grid)[] = [], conditions: ((v: Value) => boolean)[] = [];
  for (const [block, given] of tests) {
    const b = block instanceof Areas ? block.parts[0] : block;
    if (isErr(b)) return b;
    if (!isBlock(b)) return VALUE;
    areas.push(b);
    conditions.push(condition(oneValue(given)));
  }
  const { rows, cols } = areas[0];
  if (areas.some((a) => a.rows !== rows || a.cols !== cols)) return VALUE;
  const deep = Math.max(...areas.map((a) => (a instanceof Area ? a.usedRows : a.rows))), wide = Math.max(...areas.map((a) => (a instanceof Area ? a.usedCols : a.cols)));
  for (let r = 0; r < deep; r++) for (let c = 0; c < wide; c++) if (areas.every((a, i) => conditions[i](a.get(r, c)))) see(r, c);
  return { rest: conditions.every((passes) => passes(null)) ? rows * cols - deep * wide : 0 };
}
