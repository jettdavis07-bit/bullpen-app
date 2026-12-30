/**
 * How a function is written down. Its arguments are named the way Excel names them, with a letter for how each is handed over:
 *
 *   fn('ROUND', 'Rounds a number.', ['number:n', 'num_digits:n'], (x, digits) => ...)
 *
 *   n  a number: an empty cell is 0, TRUE is 1, "12%" is 0.12         r  whatever was given: a range, an array or one value
 *   t  text                                                          a  cells on a sheet, and nothing else
 *   b  TRUE or FALSE                                                 z  not worked out until the function asks for it
 *   v  any single value                                              e  any single value, errors included
 *
 * A question mark after the letter means it can be left out. A star means it can be given again and again, and the function gets a list of operands.
 * n, t, b, v and e take one value at a time: given a whole range they are worked out for each cell and make an array, as in SUMPRODUCT(ROUND(B2:B9,0))
 * or SUM(SUMIFS(C2:C9,B2:B9,{"Ohio","Utah"})).
 * An error in any of them but e is the answer before the function is called.
 */
import type { Node } from '../formula';
import type { Area, Operand } from '../operand';
import type { Sheet } from '../store';
import type { Err, Value } from '../types';

export type Lazy = () => Operand;
export interface Kinds { n: number; t: string; b: boolean; v: Exclude<Value, Err>; e: Value; r: Operand; a: Area; z: Lazy }
export type Kind = keyof Kinds;

type Spec = `${string}:${Kind}${'' | '?' | '*'}`;
type One<S> = S extends `${string}:${infer K extends Kind}` ? Kinds[K] : S extends `${string}:${infer K extends Kind}?` ? Kinds[K] | undefined : never;
type Args<A> = A extends readonly [infer Head, ...infer Rest] ? (Head extends `${string}*` ? (Head extends `${string}:z*` ? Lazy[] : Operand[]) : [One<Head>, ...Args<Rest>]) : [];

/** The cell a formula sits in, and how it finds other sheets and names from there. */
export interface Place {
  sheet: Sheet;
  row: number;
  col: number;
  sheetNamed: (name: string) => Sheet | undefined;
  /** What a name stands for, already read. */
  named: (name: string) => Node | undefined;
  /** The cells or value behind a name, for INDIRECT. */
  follow: (name: string) => Operand | undefined;
}

export type FnGroup = 'Math' | 'Statistics' | 'Logic' | 'Lookup' | 'Text' | 'Dates' | 'Finance' | 'Information';

/** What the hint under the formula bar shows. */
export interface FnInfo {
  name: string;
  group: FnGroup;
  /** What it does, in one line. */
  say: string;
  args: { name: string; optional: boolean }[];
  /** How many of the last arguments can be given again: 1 for SUM, 2 for SUMIFS, 0 for most. */
  repeat: number;
}
type Run = (...xs: unknown[]) => Operand;
export interface Fn extends Omit<FnInfo, 'group'> {
  kinds: Kind[];
  /** The fewest and the most arguments it takes. */
  least: number;
  most: number;
  run: Run;
  /** Wants to know which cell it is in, as a first argument. */
  placed: boolean;
  /** Worked out again after every change, because what it reads cannot be told from the formula. */
  volatile: boolean;
}

function make(name: string, say: string, specs: readonly string[], run: Run, placed: boolean): Fn {
  const read = specs.map((s) => /^(\w+):(\w)([?*]?)$/.exec(s)!), repeat = read.filter((m) => m[3] === '*').length;
  return {
    name, say, repeat, run, placed, volatile: false,
    args: read.map((m) => ({ name: m[1], optional: m[3] === '?' })),
    kinds: read.map((m) => m[2] as Kind),
    least: read.filter((m) => m[3] !== '?').length,
    most: repeat ? 255 : read.length,
  };
}

// The types of `run` are checked here against the letters, and forgotten after: calc hands the values over by the same letters.
export const fn = <const A extends readonly Spec[]>(name: string, say: string, args: A, run: (...xs: Args<A>) => Operand): Fn => make(name, say, args, run as unknown as Run, false);
export const fnAt = <const A extends readonly Spec[]>(name: string, say: string, args: A, run: (place: Place, ...xs: Args<A>) => Operand): Fn => make(name, say, args, run as unknown as Run, true);
export const volatile = (f: Fn): Fn => ({ ...f, volatile: true });
/** The same function under a second name: STDEV and STDEV.S. */
export const also = (name: string, f: Fn): Fn => ({ ...f, name });

/** "PMT(rate, nper, pv, [fv], [type])", "SUM(number1, [number2], ...)". */
export function signature(f: Pick<FnInfo, 'name' | 'args' | 'repeat'>): string {
  const fixed = f.args.slice(0, f.args.length - f.repeat).map((a) => (a.optional ? `[${a.name}]` : a.name)), again = f.args.slice(f.args.length - f.repeat);
  const numbered = (n: number) => again.map((a) => a.name + n).join(', ');
  return `${f.name}(${[...fixed, ...(f.repeat ? [numbered(1), `[${numbered(2)}]`, '...'] : [])].join(', ')})`;
}
