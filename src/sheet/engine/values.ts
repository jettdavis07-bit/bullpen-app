/** Turning one kind of value into another, and comparing two, the way Excel does it. */
import { numberText, readPlain } from './typed';
import type { Err, ErrCode, Value } from './types';

const make = (err: ErrCode): Err => Object.freeze({ err });
/** One shared object for each error, so nothing is allocated when a thousand cells fail together. */
export const DIV0 = make('#DIV/0!'), NA = make('#N/A'), NAME = make('#NAME?'), NUM = make('#NUM!'), REF = make('#REF!'), VALUE = make('#VALUE!'), CIRC = make('#CIRC!');
const BY_CODE: Record<ErrCode, Err> = { '#DIV/0!': DIV0, '#N/A': NA, '#NAME?': NAME, '#NUM!': NUM, '#REF!': REF, '#VALUE!': VALUE, '#CIRC!': CIRC };
export const errorOf = (code: ErrCode): Err => BY_CODE[code];

export const isErr = (v: unknown): v is Err => typeof v === 'object' && v !== null && 'err' in v;

/** Whether two values are the same thing. Errors are compared by code. */
export const sameValue = (a: Value, b: Value): boolean => a === b || (isErr(a) && isErr(b) && a.err === b.err);

/** A sum that came out as infinity or not a number is #NUM! in Excel. */
export const finite = (x: number): number | Err => (x - x === 0 ? x : NUM);
export function power(x: number, y: number): number | Err {
  if (x === 0 && y <= 0) return y === 0 ? NUM : DIV0;
  return finite(x ** y);
}

/** Empty is 0, TRUE is 1, and text counts when it reads as a number, a percentage or a date. */
export function toNumber(v: Value): number | Err {
  if (typeof v === 'number') return v;
  if (v === null) return 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') return readPlain(v) ?? VALUE;
  return v;
}
export function toText(v: Value): string | Err {
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return numberText(v);
  if (v === null) return '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return v;
}
/** Any number but zero is TRUE. Text only counts when it says TRUE or FALSE. */
export function toLogical(v: Value): boolean | Err {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (v === null) return false;
  if (typeof v === 'string') return /^true$/i.test(v) ? true : /^false$/i.test(v) ? false : VALUE;
  return v;
}

/** Excel compares numbers on 15 digits, so that 0.1 + 0.2 = 0.3 is TRUE. */
export function sameNumber(a: number, b: number): boolean {
  if (a === b) return true;
  const gap = Math.abs(a - b);
  return gap <= Math.abs(a) * 1e-14 && Number(a.toPrecision(15)) === Number(b.toPrecision(15));
}

const words = new Intl.Collator('en', { sensitivity: 'accent' });
const rank = (v: number | string | boolean): number => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2);

/**
 * Less than zero when a comes first. Every number comes before every text, and every text before FALSE and TRUE. Capitals make no difference.
 * An empty cell takes the side of whatever it is compared with: it equals 0, "" and FALSE.
 */
export function compare(a: Exclude<Value, Err>, b: Exclude<Value, Err>): number {
  const x = a ?? (typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0), y = b ?? (typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0);
  if (typeof x === 'number' && typeof y === 'number') return sameNumber(x, y) ? 0 : x - y;
  if (typeof x === 'string' && typeof y === 'string') return x === y || x.toLowerCase() === y.toLowerCase() ? 0 : words.compare(x, y) || (x < y ? -1 : 1);
  return rank(x) - rank(y) || Number(x) - Number(y);
}
