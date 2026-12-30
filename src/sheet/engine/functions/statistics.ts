/** Averages, spread, ranks and the normal curve, on plain lists of numbers. The functions a formula calls are at the end. */
import { Area, isBlock, type Operand } from '../operand';
import type { Err, Value } from '../types';
import { DIV0, isErr, NA, NUM, sameNumber, toNumber, VALUE } from '../values';
import { also, fn, type Fn } from './define';
import { eachNumber, matching, pairsIn, withNumbers } from './gather';

export const total = (xs: readonly number[]): number => { let s = 0; for (const x of xs) s += x; return s; };
const mean = (xs: readonly number[]): number => total(xs) / xs.length;
const ascending = (xs: readonly number[]): number[] => [...xs].sort((a, b) => a - b);
/** The squares of the distances from the average, added up. */
const scatter = (xs: readonly number[]): number => { const m = mean(xs); let s = 0; for (const x of xs) s += (x - m) ** 2; return s; };

export const average = (xs: readonly number[]): number | Err => (xs.length ? mean(xs) : DIV0);
export const least = (xs: readonly number[]): number => { let m = Infinity; for (const x of xs) if (x < m) m = x; return xs.length ? m : 0; };
export const most = (xs: readonly number[]): number => { let m = -Infinity; for (const x of xs) if (x > m) m = x; return xs.length ? m : 0; };
export const product = (xs: readonly number[]): number => (xs.length ? xs.reduce((a, b) => a * b, 1) : 0);
export const middle = (xs: readonly number[]): number | Err => quantile(xs, 0.5);
export const varianceOfSample = (xs: readonly number[]): number | Err => (xs.length > 1 ? scatter(xs) / (xs.length - 1) : DIV0);
export const varianceOfAll = (xs: readonly number[]): number | Err => (xs.length ? scatter(xs) / xs.length : DIV0);
export const root = (x: number | Err): number | Err => (typeof x === 'number' ? Math.sqrt(x) : x);

/** The value a share `k` of the way up the list, both ends included, with a straight line between neighbors. */
export function quantile(xs: readonly number[], k: number): number | Err {
  return xs.length && k >= 0 && k <= 1 ? between(ascending(xs), k * (xs.length - 1)) : NUM;
}
/** The version that leaves out the ends, for a sample. There has to be enough data on both sides. */
export function quantileWithin(xs: readonly number[], k: number): number | Err {
  const at = k * (xs.length + 1) - 1;
  return xs.length && k > 0 && k < 1 && at >= 0 && at <= xs.length - 1 ? between(ascending(xs), at) : NUM;
}
function between(sorted: readonly number[], at: number): number {
  const i = Math.floor(at + 1e-10), part = Math.max(0, at - i);
  return part > 1e-10 ? sorted[i] + (sorted[i + 1] - sorted[i]) * part : sorted[i];
}
export function nth(xs: readonly number[], k: number, fromTop: boolean): number | Err {
  const n = Math.trunc(k), sorted = ascending(xs);
  return n >= 1 && n <= xs.length ? sorted[fromTop ? xs.length - n : n - 1] : NUM;
}
/** The number that turns up most often, or the first of them when several tie. */
export function commonest(xs: readonly number[]): number | Err {
  const seen = new Map<number, number>();
  for (const x of xs) seen.set(x, (seen.get(x) ?? 0) + 1);
  let best: number | Err = NA, times = 1;
  for (const [x, n] of seen) if (n > times) { best = x; times = n; }
  return best;
}

const quarter = (q: number): number => Math.trunc(q) / 4;

/** Slope and intercept of the straight line that fits best. */
function line(xs: number[], ys: number[]): { slope: number; intercept: number } | Err {
  if (!xs.length) return DIV0;
  const mx = mean(xs), my = mean(ys);
  let sxy = 0, sxx = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
  return sxx === 0 ? DIV0 : { slope: sxy / sxx, intercept: my - (sxy / sxx) * mx };
}
function correlation(xs: number[], ys: number[]): number | Err {
  if (!xs.length) return DIV0;
  const bottom = Math.sqrt(scatter(xs) * scatter(ys));
  return bottom === 0 ? DIV0 : (togetherness(xs, ys)) / bottom;
}
const togetherness = (xs: number[], ys: number[]): number => { const mx = mean(xs), my = mean(ys); return total(xs.map((x, i) => (x - mx) * (ys[i] - my))); };

const density = (z: number): number => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
/** The share of a normal curve that lies below z. A series near the middle and a continued fraction in the tails, good to about 15 digits. */
export function below(z: number): number {
  const a = Math.abs(z);
  if (a > 38) return z < 0 ? 0 : 1;
  if (a < 3) {
    let term = z, sum = z;
    for (let k = 3; Math.abs(term) > 1e-17 * Math.abs(sum); k += 2) { term *= (z * z) / k; sum += term; }
    return 0.5 + sum * density(z);
  }
  let tail = a;
  for (let k = 120; k > 0; k--) tail = a + k / tail;
  return z < 0 ? density(a) / tail : 1 - density(a) / tail;
}
/** The z with a share p of the curve below it. */
export function belowInverse(p: number): number | Err {
  if (!(p > 0 && p < 1)) return NUM;
  if (p > 0.5) return -(belowInverse(1 - p) as number);
  if (p === 0.5) return 0;
  const t = Math.sqrt(-2 * Math.log(p));
  let z = -(t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t ** 3));
  for (let i = 0; i < 4; i++) { const e = (below(z) - p) / density(z); z -= e / (1 + (z * e) / 2); }
  return z;
}

function rank(x: number, block: Operand, order: number, ties: 'first' | 'middle'): Value {
  return withNumbers([block], (ns) => {
    const ahead = ns.filter((n) => (order ? n < x : n > x) && !sameNumber(n, x)).length, same = ns.filter((n) => sameNumber(n, x)).length;
    return same ? ahead + (ties === 'first' ? 1 : (same + 1) / 2) : NA;
  });
}

/** How far up a list a value sits, from 0 to 1, cut to so many digits. */
function standing(xs: number[], x: number, digits: number): number | Err {
  const sorted = ascending(xs), n = sorted.length;
  if (!n || digits < 1) return NUM;
  if (x < sorted[0] || x > sorted[n - 1]) return NA;
  if (n === 1) return 1;
  const under = sorted.filter((v) => v < x).length;
  const at = sorted[under] === x ? under : under - 1 + (x - sorted[under - 1]) / (sorted[under] - sorted[under - 1]);
  const k = 10 ** Math.trunc(digits);
  return Math.floor((at / (n - 1)) * k + 1e-9) / k;
}

function trimmed(xs: number[], share: number): number | Err {
  if (!(share >= 0 && share < 1) || !xs.length) return NUM;
  const off = Math.floor((xs.length * share) / 2 + 1e-9);
  return average(ascending(xs).slice(off, xs.length - off));
}

/** How many cells hold a number. Errors and text are passed over, unless the text was typed straight into the function and reads as a number. */
function countNumbers(xs: Operand[]): number {
  let n = 0;
  for (const x of xs) {
    if (x instanceof Area) x.each(({ value }) => { if (typeof value === 'number') n++; });
    else if (isBlock(x)) for (const v of x.values) { if (typeof v === 'number') n++; }
    else if (x !== null && typeof x === 'object' && 'parts' in x) n += countNumbers([...x.parts]);
    else if (typeof toNumber(x) === 'number') n++;
  }
  return n;
}
function countFilled(xs: Operand[]): number {
  let n = 0;
  for (const x of xs) {
    if (x instanceof Area) x.each(({ value }) => { if (value !== null) n++; });
    else if (isBlock(x)) for (const v of x.values) { if (v !== null) n++; }
    else if (x !== null && typeof x === 'object' && 'parts' in x) n += countFilled([...x.parts]);
    else n++;
  }
  return n;
}

/** The numbers of one range, taken where conditions on other ranges hold. */
export function chosen(numbers: Operand, tests: [Operand, Operand][]): number[] | Err {
  const out: number[] = [];
  let error: Err | null = null;
  if (!isBlock(numbers)) return isErr(numbers) ? numbers : VALUE;
  const first = tests[0][0];
  if (isBlock(first) && (first.rows !== numbers.rows || first.cols !== numbers.cols)) return VALUE;
  const found = matching(tests, (r, c) => { const v = numbers.get(r, c); if (typeof v === 'number') out.push(v); else if (isErr(v)) error ??= v; });
  return isErr(found) ? found : (error ?? out);
}
export const inPairs = (xs: Operand[]): [Operand, Operand][] => xs.flatMap((_, i): [Operand, Operand][] => (i % 2 ? [] : [[xs[i], xs[i + 1]]]));

/** SUMIF and AVERAGEIF look at one range and add up another, which takes the shape of the first whatever size it was given. */
export function chosenBeside(range: Operand, given: Operand, beside: Operand | undefined): number[] | Err {
  if (!isBlock(range)) return isErr(range) ? range : VALUE;
  const numbers = beside === undefined ? range : beside instanceof Area ? beside.part(0, 0, range.rows, range.cols) : beside;
  return chosen(numbers, [[range, given]]);
}
const work = (xs: number[] | Err, f: (ns: number[]) => Value): Value => (isErr(xs) ? xs : f(xs));

const STDEV_S = fn('STDEV.S', 'Standard deviation of a sample.', ['number:r*'], (...xs) => withNumbers(xs, (ns) => root(varianceOfSample(ns))));
const STDEV_P = fn('STDEV.P', 'Standard deviation when you have all of the data.', ['number:r*'], (...xs) => withNumbers(xs, (ns) => root(varianceOfAll(ns))));
const VAR_S = fn('VAR.S', 'Variance of a sample.', ['number:r*'], (...xs) => withNumbers(xs, varianceOfSample));
const PERCENTILE = fn('PERCENTILE.INC', 'The value a given share of the way up a list. 0.5 is the median.', ['array:r', 'k:n'], (a, k) => withNumbers([a], (ns) => quantile(ns, k)));
const QUARTILE = fn('QUARTILE.INC', 'A quartile: 1 is the 25th percentile, 2 the median, 3 the 75th.', ['array:r', 'quart:n'], (a, q) => withNumbers([a], (ns) => quantile(ns, quarter(q))));
const PERCENTRANK = fn('PERCENTRANK.INC', 'Where a value stands in a list, from 0 for the lowest to 1 for the highest.', ['array:r', 'x:n', 'significance:n?'], (a, x, digits = 3) => withNumbers([a], (ns) => standing(ns, x, digits)));
const RANK = fn('RANK.EQ', 'The place of a number in a list. 1 is the highest, or the lowest with order set to 1.', ['number:n', 'ref:r', 'order:n?'], (x, block, order = 0) => rank(x, block, order, 'first'));
const MODE = fn('MODE.SNGL', 'The number that turns up most often.', ['number:r*'], (...xs) => withNumbers(xs, commonest));
const FORECAST = fn('FORECAST.LINEAR', 'Reads a value off the straight line that best fits the data.', ['x:n', 'known_ys:r', 'known_xs:r'], (x, ys, xs) => pairsIn(xs, ys, (a, b) => { const l = line(a, b); return isErr(l) ? l : l.intercept + l.slope * x; }));
const NORM_DIST = fn('NORM.DIST', 'The normal curve: the share below x, or its height at x with cumulative set to FALSE.', ['x:n', 'mean:n', 'standard_dev:n', 'cumulative:b'], (x, m, sd, share) => (sd <= 0 ? NUM : share ? below((x - m) / sd) : density((x - m) / sd) / sd));
const NORM_INV = fn('NORM.INV', 'The value with a given share of a normal curve below it.', ['probability:n', 'mean:n', 'standard_dev:n'], (p, m, sd) => { const z = belowInverse(p); return isErr(z) ? z : sd <= 0 ? NUM : m + sd * z; });
const NORM_S_INV = fn('NORM.S.INV', 'The number of standard deviations from the average with a given share of the curve below it.', ['probability:n'], (p) => belowInverse(p));

export const STATISTICS: Fn[] = [
  fn('AVERAGE', 'The average. Empty cells and text are left out.', ['number:r*'], (...xs) => withNumbers(xs, average)),
  fn('AVERAGEIF', 'The average of the cells that meet a condition.', ['range:r', 'criteria:e', 'average_range:r?'], (range, given, beside) => work(chosenBeside(range, given, beside), average)),
  fn('AVERAGEIFS', 'The average of the cells that meet several conditions at once.', ['average_range:r', 'criteria_range:r*', 'criteria:e*'], (numbers, ...tests) => work(chosen(numbers, inPairs(tests)), average)),
  fn('CORREL', 'How closely two lists move together, from -1 to 1.', ['array1:r', 'array2:r'], (a, b) => pairsIn(a, b, correlation)),
  fn('COUNT', 'How many cells hold a number.', ['value:r*'], (...xs) => countNumbers(xs)),
  fn('COUNTA', 'How many cells are not empty.', ['value:r*'], (...xs) => countFilled(xs)),
  fn('COUNTBLANK', 'How many cells are empty.', ['range:a'], (area) => { let filled = 0; area.each(({ value }) => { if (value !== null && value !== '') filled++; }); return area.rows * area.cols - filled; }),
  fn('COUNTIF', 'How many cells meet a condition, such as ">100" or "Texas".', ['range:r', 'criteria:e'], (range, given) => { let n = 0; const found = matching([[range, given]], () => { n++; }); return isErr(found) ? found : n + found.rest; }),
  fn('COUNTIFS', 'How many rows meet several conditions at once.', ['criteria_range:r*', 'criteria:e*'], (...tests) => { let n = 0; const found = matching(inPairs(tests), () => { n++; }); return isErr(found) ? found : n + found.rest; }),
  fn('COVARIANCE.P', 'How two lists vary together, when you have all of the data.', ['array1:r', 'array2:r'], (a, b) => pairsIn(a, b, (xs, ys) => (xs.length ? togetherness(xs, ys) / xs.length : DIV0))),
  fn('COVARIANCE.S', 'How two lists vary together, from a sample. Divided by the variance of the market it is beta.', ['array1:r', 'array2:r'], (a, b) => pairsIn(a, b, (xs, ys) => (xs.length > 1 ? togetherness(xs, ys) / (xs.length - 1) : DIV0))),
  FORECAST, also('FORECAST', FORECAST),
  fn('GEOMEAN', 'The geometric average: the right one for growth rates, once 1 is added to each.', ['number:r*'], (...xs) => withNumbers(xs, (ns) => (!ns.length || ns.some((n) => n <= 0) ? NUM : Math.exp(mean(ns.map(Math.log)))))),
  fn('HARMEAN', 'The harmonic average, which some people prefer for multiples such as P/E.', ['number:r*'], (...xs) => withNumbers(xs, (ns) => (!ns.length || ns.some((n) => n <= 0) ? NUM : ns.length / total(ns.map((n) => 1 / n))))),
  fn('INTERCEPT', 'Where the best-fitting straight line crosses zero.', ['known_ys:r', 'known_xs:r'], (ys, xs) => pairsIn(xs, ys, (a, b) => { const l = line(a, b); return isErr(l) ? l : l.intercept; })),
  fn('LARGE', 'The k-th largest number in a list.', ['array:r', 'k:n'], (a, k) => withNumbers([a], (ns) => nth(ns, k, true))),
  fn('MAX', 'The largest number.', ['number:r*'], (...xs) => { let m = -Infinity; return eachNumber(xs, (x) => { if (x > m) m = x; }) ?? (m === -Infinity ? 0 : m); }),
  fn('MAXIFS', 'The largest number among the cells that meet every condition.', ['max_range:r', 'criteria_range:r*', 'criteria:e*'], (numbers, ...tests) => work(chosen(numbers, inPairs(tests)), most)),
  fn('MEDIAN', 'The number in the middle. Half are above it and half below.', ['number:r*'], (...xs) => withNumbers(xs, middle)),
  fn('MIN', 'The smallest number.', ['number:r*'], (...xs) => { let m = Infinity; return eachNumber(xs, (x) => { if (x < m) m = x; }) ?? (m === Infinity ? 0 : m); }),
  fn('MINIFS', 'The smallest number among the cells that meet every condition.', ['min_range:r', 'criteria_range:r*', 'criteria:e*'], (numbers, ...tests) => work(chosen(numbers, inPairs(tests)), least)),
  MODE, also('MODE', MODE),
  NORM_DIST, also('NORMDIST', NORM_DIST),
  NORM_INV, also('NORMINV', NORM_INV),
  fn('NORM.S.DIST', 'The share of a normal curve that lies below z standard deviations. N(d1) in Black-Scholes.', ['z:n', 'cumulative:b'], (z, share) => (share ? below(z) : density(z))),
  fn('NORMSDIST', 'The share of a normal curve that lies below z standard deviations.', ['z:n'], (z) => below(z)),
  NORM_S_INV, also('NORMSINV', NORM_S_INV),
  PERCENTILE, also('PERCENTILE', PERCENTILE),
  fn('PERCENTILE.EXC', 'A percentile for a sample, with the two ends left out.', ['array:r', 'k:n'], (a, k) => withNumbers([a], (ns) => quantileWithin(ns, k))),
  PERCENTRANK, also('PERCENTRANK', PERCENTRANK),
  QUARTILE, also('QUARTILE', QUARTILE),
  fn('QUARTILE.EXC', 'A quartile for a sample, with the two ends left out.', ['array:r', 'quart:n'], (a, q) => withNumbers([a], (ns) => quantileWithin(ns, quarter(q)))),
  RANK, also('RANK', RANK),
  fn('RANK.AVG', 'The place of a number in a list, with ties sharing the average place.', ['number:n', 'ref:r', 'order:n?'], (x, block, order = 0) => rank(x, block, order, 'middle')),
  fn('RSQ', 'How much of the movement in y a straight line in x explains, from 0 to 1.', ['known_ys:r', 'known_xs:r'], (ys, xs) => pairsIn(xs, ys, (a, b) => { const r = correlation(a, b); return isErr(r) ? r : r * r; })),
  fn('SLOPE', 'How much y goes up for each 1 of x. A share’s returns against the market’s give its beta.', ['known_ys:r', 'known_xs:r'], (ys, xs) => pairsIn(xs, ys, (a, b) => { const l = line(a, b); return isErr(l) ? l : l.slope; })),
  fn('SMALL', 'The k-th smallest number in a list.', ['array:r', 'k:n'], (a, k) => withNumbers([a], (ns) => nth(ns, k, false))),
  STDEV_S, also('STDEV', STDEV_S),
  STDEV_P,
  fn('TRIMMEAN', 'The average after the highest and lowest are cut off. A percent of 0.2 cuts a tenth at each end.', ['array:r', 'percent:n'], (a, share) => withNumbers([a], (ns) => trimmed(ns, share))),
  VAR_S, also('VAR', VAR_S),
  fn('VAR.P', 'Variance when you have all of the data.', ['number:r*'], (...xs) => withNumbers(xs, varianceOfAll)),
];
