/** Choosing between answers, and testing what a value is. */
import { Grid, isBlock, single, spread, toGrid, type Operand } from '../operand';
import type { Err, ErrCode, Value } from '../types';
import { compare, isErr, NA, toLogical, toNumber, VALUE } from '../values';
import { fn, type Fn, type Lazy } from './define';
import { oneValue } from './gather';

/** Every logical in a list of operands. In cells, text and empties are passed over. */
function logicals(xs: Operand[]): boolean[] | Err {
  const out: boolean[] = [];
  for (const x of xs) {
    const inside = isBlock(x), values = inside ? toGrid(x).values : [oneValue(x)];
    for (const v of values) {
      if (inside && (v === null || typeof v === 'string')) continue;
      const b = toLogical(v);
      if (typeof b !== 'boolean') return b;
      out.push(b);
    }
  }
  return out.length ? out : VALUE;
}
const judge = (xs: Operand[], work: (bs: boolean[]) => boolean): Value => { const bs = logicals(xs); return isErr(bs) ? bs : work(bs); };

const NUMBER_OF: Partial<Record<ErrCode, number>> = { '#DIV/0!': 2, '#VALUE!': 3, '#REF!': 4, '#NAME?': 5, '#NUM!': 6, '#N/A': 7 };

/** Works a choice out for one test, or for each of many when the test is an array, as in SUM(IF(B2:B9>0,B2:B9)). */
function choose(test: Operand, yes: Lazy, no: Lazy): Operand {
  const t = single(test);
  if (t instanceof Grid) return spread([t, single(yes()), single(no())], ([c, a, b]) => { const is = toLogical(c); return typeof is !== 'boolean' ? is : is ? a : b; }, NA);
  const is = toLogical(t);
  return typeof is !== 'boolean' ? is : is ? yes() : no();
}

/** Swaps errors for something else and leaves the rest alone, cell by cell when it is given many. */
function rescue(x: Operand, instead: Lazy, caught: (e: Err) => boolean): Operand {
  const v = single(x);
  if (!(v instanceof Grid)) return isErr(v) && caught(v) ? instead() : x;
  return v.values.some((w) => isErr(w) && caught(w)) ? spread([v, single(instead())], ([w, other]) => (isErr(w) && caught(w) ? other : w), NA) : x;
}

function parity(x: number, odd: boolean): boolean { return Math.abs(Math.trunc(x)) % 2 === (odd ? 1 : 0); }

export const LOGIC: Fn[] = [
  fn('AND', 'TRUE when every test is true.', ['logical:r*'], (...xs) => judge(xs, (bs) => bs.every(Boolean))),
  fn('FALSE', 'The value FALSE.', [], () => false),
  fn('IF', 'One answer when a test is true and another when it is not.', ['logical_test:r', 'value_if_true:z', 'value_if_false:z?'], (test, yes, no = () => false) => choose(test, yes, no)),
  fn('IFERROR', 'Shows something else in place of any error. It hides mistakes too, so use it with care.', ['value:r', 'value_if_error:z'], (x, instead) => rescue(x, instead, () => true)),
  fn('IFNA', 'Shows something else when a lookup finds nothing, and lets other errors show.', ['value:r', 'value_if_na:z'], (x, instead) => rescue(x, instead, (e) => e.err === '#N/A')),
  fn('IFS', 'The answer that goes with the first test that is true.', ['logical_test:z*', 'value_if_true:z*'], (...xs) => {
    for (let i = 0; i < xs.length; i += 2) {
      const is = toLogical(oneValue(xs[i]()));
      if (typeof is !== 'boolean') return is;
      if (is) return xs[i + 1]();
    }
    return NA;
  }),
  fn('NOT', 'Turns TRUE into FALSE and FALSE into TRUE.', ['logical:b'], (x) => !x),
  fn('OR', 'TRUE when at least one test is true.', ['logical:r*'], (...xs) => judge(xs, (bs) => bs.some(Boolean))),
  fn('SWITCH', 'Compares one value with a list and gives the answer that goes with the first match. A last value alone is what to give when nothing matches.', ['expression:v', 'value:z*', 'result:z*'], (x, ...xs) => {
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const v = oneValue(xs[i]());
      if (isErr(v)) return v;
      if (compare(x, v) === 0) return xs[i + 1]();
    }
    return xs.length % 2 ? xs[xs.length - 1]() : NA;
  }),
  fn('TRUE', 'The value TRUE.', [], () => true),
  fn('XOR', 'TRUE when an odd number of tests are true. With two, exactly one of them.', ['logical:r*'], (...xs) => judge(xs, (bs) => bs.filter(Boolean).length % 2 === 1)),
];

export const INFORMATION: Fn[] = [
  fn('ERROR.TYPE', 'Which error a cell holds, as a number: 2 is #DIV/0!, 7 is #N/A.', ['error_val:e'], (v) => (isErr(v) ? (NUMBER_OF[v.err] ?? NA) : NA)),
  fn('ISBLANK', 'TRUE when a cell is empty. A formula that shows nothing does not count as empty.', ['value:e'], (v) => v === null),
  fn('ISERR', 'TRUE for any error but #N/A.', ['value:e'], (v) => isErr(v) && v.err !== '#N/A'),
  fn('ISERROR', 'TRUE for any error.', ['value:e'], (v) => isErr(v)),
  fn('ISEVEN', 'TRUE for an even number.', ['number:n'], (x) => parity(x, false)),
  fn('ISFORMULA', 'TRUE when a cell holds a formula, and FALSE when its number was typed in.', ['reference:a'], (area) => !!area.sheet.at(area.top, area.left)?.formula),
  fn('ISLOGICAL', 'TRUE when a value is TRUE or FALSE.', ['value:e'], (v) => typeof v === 'boolean'),
  fn('ISNA', 'TRUE for #N/A, which is what a lookup gives when it finds nothing.', ['value:e'], (v) => isErr(v) && v.err === '#N/A'),
  fn('ISNUMBER', 'TRUE when a value is a number. A date is a number too.', ['value:e'], (v) => typeof v === 'number'),
  fn('ISODD', 'TRUE for an odd number.', ['number:n'], (x) => parity(x, true)),
  fn('ISTEXT', 'TRUE when a value is text.', ['value:e'], (v) => typeof v === 'string'),
  fn('N', 'A value as a number: TRUE is 1, and text is 0.', ['value:e'], (v) => (isErr(v) ? v : typeof v === 'string' ? 0 : toNumber(v))),
  fn('NA', 'The error #N/A, for a number that is not available.', [], () => NA),
];
