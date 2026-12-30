/** Sums, rounding and arithmetic. */
import { Area, Areas, Grid, isBlock, toGrid, type Operand } from '../operand';
import type { Err, Value } from '../types';
import { DIV0, isErr, NUM, power, VALUE } from '../values';
import { fn, volatile, type Fn } from './define';
import { eachNumber, oneNumber, valuesIn, withNumbers } from './gather';
import { average, chosenBeside, commonest, inPairs, least, middle, most, nth, product, quantile, quantileWithin, root, chosen, total, varianceOfAll, varianceOfSample } from './statistics';

/**
 * Rounds at a number of decimals, or left of the point when it is negative. Works on the number as it reads in 15 digits, as Excel does,
 * so that 1.005 becomes 1.01 even though the computer holds it a hair lower. Halves go away from zero.
 */
export function roundAt(x: number, digits: number, how: 'near' | 'up' | 'down'): number {
  if (x === 0) return 0;
  const size = Math.abs(x), d = Math.trunc(digits), sign = x < 0 ? -1 : 1;
  if (d >= 0 && d <= 9 && size < 1e6) {
    const k = 10 ** d, t = size * k, whole = Math.floor(t), part = t - whole;
    if (part > 1e-6 && part < 1 - 1e-6 && Math.abs(part - 0.5) > 1e-6) return (sign * (how === 'down' || (how === 'near' && part < 0.5) ? whole : whole + 1)) / k + 0;
  }
  const [digitsOnly, e] = size.toExponential(14).split('e'), shifted = Number(`${digitsOnly}e${Number(e) + d}`);
  if (shifted >= 1e15) return x;
  const whole = how === 'near' ? Math.floor(shifted + 0.5) : how === 'up' ? Math.ceil(shifted) : Math.floor(shifted);
  return sign * Number(`${whole}e${-d}`) + 0;
}

const clean = (x: number): number => Number(x.toPrecision(15));
/** The multiple of `step` above or below a number. */
const toMultiple = (x: number, step: number, round: (x: number) => number): number => clean(round(clean(x / step)) * step) + 0;

function factorial(x: number): number | Err {
  const n = Math.trunc(x);
  if (n < 0 || n > 170) return NUM;
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}
function combinations(a: number, b: number): number | Err {
  const n = Math.trunc(a), k = Math.trunc(b);
  if (n < 0 || k < 0 || n < k) return NUM;
  let c = 1;
  for (let i = 1; i <= Math.min(k, n - k); i++) c = (c * (n - i + 1)) / i;
  return Math.round(c);
}

/** Multiplies lists together place by place and adds up the results. Anything that is not a number counts as zero. */
function sumProduct(xs: Operand[]): Value {
  const lists: Value[][] = [];
  let rows = 0, cols = 0;
  for (const [i, x] of xs.entries()) {
    if (isErr(x)) return x;
    const block = isBlock(x) ? toGrid(x) : new Grid(1, 1, valuesIn(x));
    if (i === 0) ({ rows, cols } = block);
    else if (block.rows !== rows || block.cols !== cols) return VALUE;
    lists.push([...block.values]);
  }
  let sum = 0;
  for (let i = 0; i < rows * cols; i++) {
    let p = 1;
    for (const list of lists) {
      const v = list[i];
      if (isErr(v)) return v;
      p *= typeof v === 'number' ? v : 0;
    }
    sum += p;
  }
  return Number.isFinite(sum) ? sum : NUM;
}

function matrixProduct(a: Operand, b: Operand): Operand {
  const p = isBlock(a) ? toGrid(a) : new Grid(1, 1, valuesIn(a)), q = isBlock(b) ? toGrid(b) : new Grid(1, 1, valuesIn(b));
  const wrong = [...p.values, ...q.values].find((v) => typeof v !== 'number');
  if (wrong !== undefined || p.cols !== q.rows) return isErr(wrong) ? wrong : VALUE;
  const out: number[] = [];
  for (let r = 0; r < p.rows; r++) for (let c = 0; c < q.cols; c++) {
    let s = 0;
    for (let k = 0; k < p.cols; k++) s += (p.get(r, k) as number) * (q.get(k, c) as number);
    out.push(s);
  }
  return new Grid(p.rows, q.cols, out);
}

const SUMMARIES: ((ns: number[]) => number | Err)[] = [average, (ns) => ns.length, (ns) => ns.length, most, least, product, (ns) => root(varianceOfSample(ns)), (ns) => root(varianceOfAll(ns)), total, varianceOfSample, varianceOfAll, middle, commonest];
const RANKED: ((ns: number[], k: number) => number | Err)[] = [(ns, k) => nth(ns, k, true), (ns, k) => nth(ns, k, false), quantile, (ns, q) => quantile(ns, Math.trunc(q) / 4), quantileWithin, (ns, q) => quantileWithin(ns, Math.trunc(q) / 4)];
const SUBTOTALS = /^(subtotal|aggregate)$/i;

/** The values SUBTOTAL and AGGREGATE look at: other subtotals are passed over so that nothing counts twice, and folded rows when asked. */
function visible(xs: Operand[], skip: { subtotals: boolean; folded: boolean; errors: boolean }): Value[] | Err {
  const out: Value[] = [];
  for (const x of xs.flatMap((o) => (o instanceof Areas ? [...o.parts] : [o]))) {
    if (!(x instanceof Area)) return isErr(x) ? x : VALUE;
    x.each((cell) => {
      if (skip.subtotals && cell.formula?.pieces.some((p) => p.kind === 'function' && SUBTOTALS.test(p.text))) return;
      if (skip.folded && x.sheet.isFolded(cell.row)) return;
      if (!(skip.errors && isErr(cell.value))) out.push(cell.value);
    });
  }
  return out;
}
function summary(which: number, xs: Operand[], skip: { subtotals: boolean; folded: boolean; errors: boolean }): Value {
  const seen = visible(xs, skip);
  if (isErr(seen)) return seen;
  if (which === 3) return seen.filter((v) => v !== null).length;
  const wrong = which === 2 ? undefined : seen.find((v): v is Err => isErr(v));
  return wrong ?? SUMMARIES[which - 1](seen.filter((v) => typeof v === 'number'));
}

export const MATH: Fn[] = [
  fn('ABS', 'The size of a number, without its sign.', ['number:n'], (x) => Math.abs(x)),
  volatile(fn('AGGREGATE', 'A sum, average or rank that can pass over errors. Option 6 ignores errors.', ['function_num:n', 'options:n', 'ref:r', 'k:r?'], (f, option, ref, k) => {
    const which = Math.trunc(f), o = Math.trunc(option);
    if (which < 1 || which > 19 || o < 0 || o > 7) return VALUE;
    const skip = { subtotals: o < 4, folded: o % 2 === 1, errors: [2, 3, 6, 7].includes(o) };
    if (which <= 13) return summary(which, k === undefined ? [ref] : [ref, k], skip);
    const at = oneNumber(k, NaN);
    if (typeof at !== 'number' || Number.isNaN(at)) return isErr(at) ? at : VALUE;
    const seen = ref instanceof Area ? visible([ref], skip) : valuesIn(ref).filter((v) => !(skip.errors && isErr(v)));
    if (isErr(seen)) return seen;
    return seen.find((v): v is Err => isErr(v)) ?? RANKED[which - 14](seen.filter((v) => typeof v === 'number'), at);
  })),
  fn('CEILING', 'Rounds up to the next multiple of a number.', ['number:n', 'significance:n'], (x, step) => (step === 0 || x === 0 ? 0 : x > 0 && step < 0 ? NUM : toMultiple(x, step, Math.ceil))),
  fn('CEILING.MATH', 'Rounds up to the next whole number, or to a multiple you choose.', ['number:n', 'significance:n?', 'mode:n?'], (x, step = 1, mode = 0) => (step === 0 ? 0 : x < 0 && mode ? -toMultiple(-x, Math.abs(step), Math.ceil) + 0 : toMultiple(x, Math.abs(step), Math.ceil))),
  fn('COMBIN', 'How many ways there are to pick some out of a group, when order does not matter.', ['number:n', 'number_chosen:n'], combinations),
  fn('EXP', 'e raised to a power. EXP(rate) - 1 turns a continuous rate into a yearly one.', ['number:n'], (x) => power(Math.E, x)),
  fn('FACT', 'A number times every whole number below it: FACT(4) is 24.', ['number:n'], factorial),
  fn('FLOOR', 'Rounds down to a multiple of a number.', ['number:n', 'significance:n'], (x, step) => (x === 0 ? 0 : step === 0 ? DIV0 : x > 0 && step < 0 ? NUM : toMultiple(x, step, Math.floor))),
  fn('FLOOR.MATH', 'Rounds down to a whole number, or to a multiple you choose.', ['number:n', 'significance:n?', 'mode:n?'], (x, step = 1, mode = 0) => (step === 0 ? 0 : x < 0 && mode ? -toMultiple(-x, Math.abs(step), Math.floor) + 0 : toMultiple(x, Math.abs(step), Math.floor))),
  fn('INT', 'Rounds down to a whole number: 2.7 is 2, and -2.7 is -3.', ['number:n'], (x) => Math.floor(x)),
  fn('LN', 'The natural logarithm. LN(2)/LN(1.1) is how many years money takes to double at 10%.', ['number:n'], (x) => (x > 0 ? Math.log(x) : NUM)),
  fn('LOG', 'The logarithm in any base, or base 10 when none is given.', ['number:n', 'base:n?'], (x, base = 10) => (x <= 0 || base <= 0 ? NUM : base === 1 ? DIV0 : base === 10 ? Math.log10(x) : base === 2 ? Math.log2(x) : Math.log(x) / Math.log(base))),
  fn('LOG10', 'The logarithm in base 10.', ['number:n'], (x) => (x > 0 ? Math.log10(x) : NUM)),
  fn('MMULT', 'Multiplies two tables as matrices, as for the variance of a portfolio.', ['array1:r', 'array2:r'], matrixProduct),
  fn('MOD', 'What is left after dividing. MOD(year,4)=0 finds every fourth year.', ['number:n', 'divisor:n'], (x, by) => (by === 0 ? DIV0 : x - by * Math.floor(x / by))),
  fn('MROUND', 'Rounds to the nearest multiple of a number.', ['number:n', 'multiple:n'], (x, step) => (step === 0 || x === 0 ? 0 : x > 0 !== step > 0 ? NUM : toMultiple(x, step, Math.round))),
  fn('PI', 'The number pi, 3.14159.', [], () => Math.PI),
  fn('POWER', 'One number raised to the power of another, the same as ^.', ['number:n', 'power:n'], power),
  fn('PRODUCT', 'Multiplies numbers together.', ['number:r*'], (...xs) => withNumbers(xs, product)),
  fn('QUOTIENT', 'The whole part of a division.', ['numerator:n', 'denominator:n'], (x, by) => (by === 0 ? DIV0 : Math.trunc(x / by) + 0)),
  fn('ROUND', 'Rounds to a number of decimals. Halves go away from zero.', ['number:n', 'num_digits:n'], (x, digits) => roundAt(x, digits, 'near')),
  fn('ROUNDDOWN', 'Rounds towards zero.', ['number:n', 'num_digits:n'], (x, digits) => roundAt(x, digits, 'down')),
  fn('ROUNDUP', 'Rounds away from zero.', ['number:n', 'num_digits:n'], (x, digits) => roundAt(x, digits, 'up')),
  fn('SIGN', '1 for a positive number, -1 for a negative one, 0 for zero.', ['number:n'], (x) => Math.sign(x)),
  fn('SQRT', 'The square root.', ['number:n'], (x) => (x < 0 ? NUM : Math.sqrt(x))),
  volatile(fn('SUBTOTAL', 'A sum or average that passes over other subtotals. 9 is a sum, 1 an average, and 109 leaves out folded rows as well.', ['function_num:n', 'ref:r*'], (f, ...refs) => {
    const which = Math.trunc(f), base = which > 100 ? which - 100 : which;
    return base < 1 || base > 11 ? VALUE : summary(base, refs, { subtotals: true, folded: which > 100, errors: false });
  })),
  fn('SUM', 'Adds numbers up. Empty cells and text are left out.', ['number:r*'], (...xs) => { let s = 0; return eachNumber(xs, (x) => { s += x; }) ?? (Number.isFinite(s) ? s : NUM); }),
  fn('SUMIF', 'Adds up the cells that meet a condition, such as ">100" or "Texas".', ['range:r', 'criteria:e', 'sum_range:r?'], (range, given, beside) => { const ns = chosenBeside(range, given, beside); return isErr(ns) ? ns : total(ns); }),
  fn('SUMIFS', 'Adds up the cells that meet several conditions at once.', ['sum_range:r', 'criteria_range:r*', 'criteria:e*'], (numbers, ...tests) => { const ns = chosen(numbers, inPairs(tests)); return isErr(ns) ? ns : total(ns); }),
  fn('SUMPRODUCT', 'Multiplies lists together line by line and adds up the results, as in shares times price.', ['array:r*'], (...xs) => sumProduct(xs)),
  fn('SUMSQ', 'Adds up the squares of numbers.', ['number:r*'], (...xs) => withNumbers(xs, (ns) => total(ns.map((n) => n * n)))),
  fn('TRUNC', 'Cuts off the decimals without rounding.', ['number:n', 'num_digits:n?'], (x, digits = 0) => (digits ? roundAt(x, digits, 'down') : Math.trunc(x) + 0)),
];
