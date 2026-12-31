/**
 * How wells run down: Arps curves, the barrels they add up to, and turning one way of quoting a decline into another.
 * Rates are barrels (or mcf) a day. Time is in years, and a month is a twelfth of a year.
 * Inside a curve, decline is nominal: how steep the curve is right now, as a share of its height, per year. People quote the effective rate, which is how much is gone a year later. Every function says which one it means.
 */
import type { ChartSpec } from '~/core/exercise';
import { bisect, sum } from '~/core/num';
import { pct } from '../events/words';
import { allFinite, need, num, ps, work, type Working } from '../tvm';
import { DAYS, notBelow, positive, whole, years as span } from './units';

export interface Curve {
  /** Rate on the first day. */
  initial: number;
  /** Nominal decline on the first day, per year. */
  decline: number;
  /** How fast the decline itself eases: 0 never (exponential), 1 quickly (harmonic), in between hyperbolic. Shale wells are often fitted a little above 1. */
  b: number;
  /** Nominal decline at which the curve stops easing and falls by the same share every year from then on. Without it, a curve with a high b makes oil for centuries on paper. */
  terminal?: number;
}
export type Shape = 'exponential' | 'hyperbolic' | 'harmonic';
export const shapeOf = (b: number): Shape => (b === 0 ? 'exponential' : b === 1 ? 'harmonic' : 'hyperbolic');

function check({ initial, decline, b, terminal }: Curve): void {
  need(allFinite(initial, decline, b) && initial > 0, 'A well needs a starting rate above zero.');
  need(decline >= 0 && b >= 0 && b <= 2, 'A curve needs a decline of zero or more and a b between 0 and 2.');
  need(terminal === undefined || (terminal > 0 && terminal <= decline), 'The final decline has to be above zero and no steeper than the decline on the first day.');
}
const checkTime = (t: number): void => notBelow('Time runs from zero up.', t);

/** The decline that has built up by time `t`: the rate is then e to the minus this. Written so that it stays exact as b goes to zero. */
const built = (decline: number, b: number, t: number): number => (b === 0 ? decline * t : Math.log1p(b * decline * t) / b);
/** The area under an Arps curve that starts at 1, in years of the starting rate. One formula for every b. */
function area(decline: number, b: number, t: number): number {
  if (decline === 0) return t;
  const u = built(decline, b, t), x = (b - 1) * u;
  return (u / decline) * (x === 0 ? 1 : Math.expm1(x) / x);
}

/** When the curve reaches its final decline, in years. Null when it never does. */
export function switchTime(c: Curve): number | null {
  check(c);
  return c.terminal === undefined || c.b === 0 ? null : (c.decline / c.terminal - 1) / (c.b * c.decline);
}
/** Barrels a day at time `t`. */
export function rateAt(c: Curve, t: number): number {
  checkTime(t);
  const s = switchTime(c), before = c.initial * Math.exp(-built(c.decline, c.b, Math.min(t, s ?? t)));
  return s !== null && t > s ? before * Math.exp(-c.terminal! * (t - s)) : before;
}
/** Nominal decline at time `t`, per year. */
export function declineAt(c: Curve, t: number): number {
  checkTime(t);
  const s = switchTime(c);
  return s !== null && t > s ? c.terminal! : c.decline / (1 + c.b * c.decline * t);
}
/** Barrels made from the first day to time `t`. */
export function cumulative(c: Curve, t: number): number {
  checkTime(t);
  const s = switchTime(c), before = c.initial * area(c.decline, c.b, Math.min(t, s ?? t));
  return DAYS * (s !== null && t > s ? before + rateAt(c, s) * area(c.terminal!, 0, t - s) : before);
}
/** Years until the well is down to a rate. Zero when it starts there, null when it never gets there. */
export function timeToRate(c: Curve, rate: number): number | null {
  check(c);
  if (rate >= c.initial) return 0;
  if (rate <= 0 || c.decline === 0) return null;
  const drop = Math.log(c.initial / rate), t = c.b === 0 ? drop / c.decline : Math.expm1(c.b * drop) / (c.b * c.decline), s = switchTime(c);
  return s !== null && t > s ? s + Math.log(rateAt(c, s) / rate) / c.terminal! : t;
}

export interface MonthRow { month: number; /** Barrels in the month. */ volume: number; /** Average a day over the month. */ rate: number; cumulative: number }
/** Volumes month by month, from the area under the curve and not from the rate on one day. */
export function monthly(c: Curve, months: number): MonthRow[] {
  need(Number.isInteger(months) && months > 0 && months <= 1200, 'Ask for 1 to 1,200 whole months.');
  let before = 0;
  return Array.from({ length: months }, (_, i) => { const total = cumulative(c, (i + 1) / 12), volume = total - before; before = total; return { month: i + 1, volume, rate: (volume * 12) / DAYS, cumulative: total }; });
}

// ------------------------------------------------------------------------------------------------ ways to quote a decline

/** How much is gone after one year, from the nominal rate at the start. For a curve this is the secant rate: a straight line drawn from the start of the year to its end. */
export function effective(nominal: number, b = 0): number { notBelow('A decline and a b are zero or more.', nominal, b); return -Math.expm1(-built(nominal, b, 1)); }
/** The other way round: the nominal rate at the start of a year that ends with this much gone. */
export function nominal(gone: number, b = 0): number {
  need(gone >= 0 && gone < 1, 'A yearly decline runs from 0% to under 100%.');
  notBelow('A b is zero or more.', b);
  const u = -Math.log1p(-gone);
  return b === 0 ? u : Math.expm1(b * u) / b;
}
/** What would be gone after a year if the well kept falling as steeply as on the first day. For a curve that eases, this is more than the secant rate. */
export const tangent = (nominalRate: number): number => effective(nominalRate, 0);

/** A curve from what people say about a well: where it starts, how much is gone after a year, b, and the yearly decline it settles at. Both declines are effective. */
export function curveFrom({ initial, firstYear, b, settles }: { initial: number; firstYear: number; b: number; settles?: number }): Curve {
  const c: Curve = { initial, decline: nominal(firstYear, b), b, ...(settles === undefined ? {} : { terminal: nominal(settles) }) };
  check(c);
  return c;
}

// ------------------------------------------------------------------------------------------------ when it stops, and what it adds up to

/** The rate at which a well stops paying: what it costs to keep running for a month over what each barrel leaves. */
export function economicLimit({ fixed, margin }: { /** Dollars a month, whatever the well makes. */ fixed: number; /** Dollars left on a barrel after royalty, production tax and costs that move with volume. */ margin: number }): { aMonth: number; aDay: number; steps: Working[] } {
  positive('A well needs a monthly cost and a margin on each barrel above zero.', fixed, margin);
  const aMonth = fixed / margin, aDay = (aMonth * 12) / DAYS;
  return { aMonth, aDay, steps: [
    work('Barrels a month', aMonth, 'int', `The well costs $${whole(fixed)} a month to keep running, and each barrel leaves ${ps(margin)}. Below this many barrels it loses money, so it gets shut.`, `$${whole(fixed)} / ${ps(margin)} = ${num(aMonth)}`),
    work('Barrels a day', aDay, 'num', 'Divide by the days in an average month.', `${num(aMonth)} * 12 / ${DAYS} = ${num(aDay)}`),
  ] };
}

export interface End { /** Stop when the rate falls to this many barrels a day. */ limit?: number; /** And never run longer than this. Fifty years unless you say. */ years?: number }
export interface Recovery { volume: number; years: number; /** What ended it. */ by: 'limit' | 'years'; steps: Working[] }
/** Estimated ultimate recovery: every barrel the well makes until it stops paying. */
export function eur(c: Curve, { limit = 0, years = 50 }: End = {}): Recovery {
  positive('A well has to run for some years.', years);
  notBelow('The rate at which a well stops is zero or more.', limit);
  const t = timeToRate(c, limit), by = t !== null && t <= years ? 'limit' : 'years', end = by === 'limit' ? t! : years, volume = cumulative(c, end);
  return { volume, years: end, by, steps: end === 0 ? [work('EUR', 0, 'int', `A well stops paying at ${num(limit, 1)} barrels a day, and this one starts no higher. So it never pays, and no barrel counts.`)] : [
    work('When it stops', end, 'years', by === 'limit' ? `The well falls to ${num(limit, 1)} barrels a day after ${span(end)}, and stops paying.` : `The forecast stops after ${span(years)}${limit > 0 ? ', before the well falls to the rate at which it stops paying' : ''}.`),
    ...working.volume(c, end).map((s, i, all) => (i === all.length - 1 ? { ...s, label: 'EUR' } : s)),
  ] };
}

export interface Fit { /** Average barrels a day over the first month. */ firstMonth: number; eur: number; b: number; /** Nominal. */ terminal?: number }
/** The curve that starts with this first month and adds up to this EUR. Null when no decline can do both, for example an EUR smaller than the first month. */
export function fitCurve({ firstMonth, eur: target, b, terminal }: Fit, end: End = {}): Curve | null {
  positive('A type curve needs a first-month rate and an EUR above zero.', firstMonth, target);
  const month = firstMonth / 12, make = (decline: number): Curve => ({ initial: month / area(decline, b, 1 / 12), decline, b, terminal });
  const miss = (log: number): number => eur(make(Math.exp(log)), end).volume - target, low = Math.log(terminal ?? 1e-4), found = bisect(miss, low, Math.log(1e4));
  return found === null ? null : make(Math.exp(found));
}

// ------------------------------------------------------------------------------------------------ many wells together

/** Barrels a month from a drilling program: `starts` wells come on in each month, and each one follows the curve. */
export function program(c: Curve, starts: readonly number[], months: number): number[] {
  notBelow('The number of wells in a month is zero or more.', ...starts);
  const one = monthly(c, months).map((m) => m.volume);
  return one.map((_, m) => sum(starts.slice(0, m + 1).map((wells, s) => (wells ? wells * one[m - s] : 0))));
}

export interface BasePath { /** Output each year after drilling stops, as a share of the day it stopped. */ left: number[]; /** What each year lost. */ lost: number[]; steps: Working[] }
/** A company drills at a steady pace for some years and then stops. Its wells are of every age, one batch a month, each counted from the middle of its month. */
export function afterDrillingStops({ curve, years, watch = 3 }: { curve: Curve; /** Of steady drilling first. */ years: number; watch?: number }): BasePath {
  need(Number.isInteger(years) && years > 0 && years <= 40 && Number.isInteger(watch) && watch > 0 && watch <= 40, 'Give whole years of drilling and of watching, from 1 to 40.');
  const output = (later: number): number => sum(Array.from({ length: years * 12 }, (_, k) => rateAt(curve, (k + 0.5) / 12 + later))), start = output(0);
  const left = Array.from({ length: watch }, (_, i) => output(i + 1) / start), lost = left.map((x, i) => 1 - x / (i ? left[i - 1] : 1));
  // Once the youngest wells have reached the final decline, an old well falls as fast as a new one. On a curve that never eases that is so from the start.
  const s = switchTime(curve), settled = (year: number): boolean => curve.b === 0 || curve.decline === 0 || (s !== null && year + 0.5 / 12 >= s);
  return { left, lost, steps: left.map((x, i) => work(`After ${span(i + 1)}`, x, 'pct', i ? `Another ${pct(lost[i])} of what was left is gone.${!settled(i) ? ' The wells still flowing are older, and older wells fall more gently.' : settled(i - 1) ? '' : ' Every well has reached its final decline, so from here they all lose the same share each year.'}` : `The wells already flowing keep going, and ${pct(lost[i])} of the output is gone. ${!settled(0) ? 'The youngest wells lose the most, because they fall fastest.' : 'On this curve every well loses the same share each year, young or old.'}`)) };
}

// ------------------------------------------------------------------------------------------------ the working, and a picture

const about = (c: Curve): string => (c.b === 0 ? `It falls by the same share every year, ${pct(effective(c.decline))}` : `The fall gets gentler as the well gets older`);
/** The working behind the numbers above, for a drill to show. The last line is the answer. */
export const working = {
  rate: (c: Curve, t: number): Working[] => {
    const s = switchTime(c), late = s !== null && t > s, first = late ? s : t, q = rateAt(c, first), T = num(first, 2), D = num(c.decline, 3), b = num(c.b, 2), start = whole(c.initial);
    const line = c.b === 0 ? `${start} * e^(-${D} * ${T}) = ${num(q)}` : c.b === 1 ? `${start} / (1 + ${D} * ${T}) = ${num(q)}` : `${start} / (1 + ${b} * ${D} * ${T})^(1 / ${b}) = ${num(q)}`;
    return [
      work(late ? 'When the decline settles' : 'Barrels a day', q, 'num', late ? first >= 0.005 ? `The decline eases until it reaches ${pct(effective(c.terminal!))} a year, after ${span(first, 2)}.` : 'The curve starts at its final decline, so nothing eases.' : `${about(c)}. Work out how far down the curve the well is after ${span(t, 2)}.`, line),
      ...(late ? [work('Barrels a day', rateAt(c, t), 'num', 'From there it falls by the same share every year.', `${num(q)} * e^(-${num(c.terminal!, 4)} * ${num(t - s, 2)}) = ${num(rateAt(c, t))}`)] : []),
    ];
  },
  volume: (c: Curve, t: number): Working[] => {
    const s = switchTime(c), late = s !== null && t > s, first = late ? s : t, made = cumulative(c, first), q = rateAt(c, first), D = num(c.decline, 4), start = whole(c.initial), rest = cumulative(c, t) - made;
    const line = c.decline === 0 ? `${start} * ${DAYS} * ${num(first, 2)} = ${whole(made)}` : c.b === 0 ? `(${start} - ${num(q)}) * ${DAYS} / ${D} = ${whole(made)}` : c.b === 1 ? `${start} * ${DAYS} / ${D} * ln(${start} / ${num(q)}) = ${whole(made)}` : `${start} * ${DAYS} / ((1 - ${num(c.b, 2)}) * ${D}) * (1 - (${num(q)} / ${start})^(1 - ${num(c.b, 2)})) = ${whole(made)}`;
    return [
      work(late ? 'Before the decline settles' : 'Barrels made', made, 'int', `Add up every day, which is the area under the curve. The well goes from ${start} barrels a day to ${num(q)}.`, line),
      ...(late ? [
        work('After that', rest, 'int', `It falls ${pct(effective(c.terminal!))} a year from ${num(q)} barrels a day to ${num(rateAt(c, t))}.`, `(${num(q)} - ${num(rateAt(c, t))}) * ${DAYS} / ${num(c.terminal!, 5)} = ${whole(rest)}`),
        work('Barrels made', made + rest, 'int', 'Add the two parts.', `${whole(made)} + ${whole(Math.round(made + rest) - Math.round(made))} = ${whole(made + rest)}`),
      ] : []),
    ];
  },
  /** One decline said three ways. */
  rates: (decline: number, b: number): Working[] => {
    const secant = effective(decline, b), gone = tangent(decline), D = num(decline, 4);
    return [
      work('Nominal', decline, 'pct', 'This is how steep the curve is on the first day, as a yearly rate. It can be above 100%, because the well does not keep falling that fast.'),
      work('Gone after a year', secant, 'pct', 'This is what people mean by the first-year decline. It compares the rate on the first day with the rate a year later, and is called the secant rate.', b === 0 ? `1 - e^(-${D}) = ${pct(secant)}` : `1 - (1 + ${num(b, 2)} * ${D})^(-1 / ${num(b, 2)}) = ${pct(secant)}`),
      work('If it never eased', gone, 'pct', b === 0 ? 'This curve falls by the same share every year, so the tangent rate and the secant rate are the same.' : 'This is what a year would take if the well kept falling as steeply as on the first day. It is called the tangent rate. Always ask which one somebody means.', `1 - e^(-${D}) = ${pct(gone)}`),
    ];
  },
};

/** One curve, or several to compare, as barrels a day at the end of each month. */
export const curveChart = (curves: readonly { name: string; curve: Curve }[], months = 60, title?: string): ChartSpec => ({
  kind: 'line', title, unit: 'int', xLabel: 'Months', x: Array.from({ length: months + 1 }, (_, i) => i), series: curves.map(({ name, curve }) => ({ name, values: Array.from({ length: months + 1 }, (_, i) => rateAt(curve, i / 12)) })),
});
