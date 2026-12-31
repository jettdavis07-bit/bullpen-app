/**
 * What an investor gets back. The multiple of money (MOIC) says how much, the IRR says how fast, and a few pairs of the two are worth
 * knowing by heart, because an interviewer gives one and asks for the other.
 * Flows are seen by the investor: minus is money put in, plus is money taken out, and the first one is today.
 */
import type { ChartSpec, Rich } from '~/core/exercise';
import { say } from '~/core/fmt';
import { lerp, roundTo, sum } from '~/core/num';
import { allFinite, growthFactor, irr, need, ps, times, work, xirr, type Dated, type Working } from './tvm';

const rate = (x: number): string => say(x, 'pct');
const whole = (x: number): string => say(x, 'pct', 0);
const inYears = (years: number): string => `in ${say(years, 'years')}`;

// ------------------------------------------------------------------------------------------------ from flows

export interface Returns {
  /** Everything put in, as a positive number. */
  invested: number;
  returned: number;
  gain: number;
  /** Null when nothing was put in. */
  moic: number | null;
  /** Null when there is no answer: nothing went in, or nothing ever could make it zero. Losing everything is -100%. */
  irr: number | null;
}

function measure(amounts: readonly number[], found: () => number | null): Returns {
  need(allFinite(...amounts), 'Every cash flow has to be a number.');
  const invested = -sum(amounts.filter((x) => x < 0)), returned = sum(amounts.filter((x) => x > 0));
  return { invested, returned, gain: returned - invested, moic: invested > 0 ? returned / invested : null, irr: invested > 0 && returned === 0 ? -1 : found() };
}
/** One flow a year. Dividends on the way count, and count for more the earlier they come. */
export const returnsOf = (flows: readonly number[]): Returns => measure(flows, () => irr(flows));
/** Flows on real dates, counted the way a spreadsheet’s XIRR does. */
export const returnsDated = (flows: readonly Dated[]): Returns => measure(flows.map((f) => f.amount), () => xirr(flows));

// ------------------------------------------------------------------------------------------------ one amount in, one amount out

/** The IRR when money goes in once and comes back once: 2x in 5 years is 14.9%. */
export function irrFrom(multiple: number, years: number): number {
  need(multiple >= 0, 'A multiple of money cannot be below zero.');
  need(years > 0, 'A return needs some time to happen in.');
  return multiple ** (1 / years) - 1;
}
/** What money has to grow to for a yearly return: 25% for 5 years takes 3.05x. */
export function multipleFrom(yearly: number, years: number): number {
  need(years >= 0, 'A return needs some time to happen in.');
  return growthFactor(yearly, years);
}

/** IRR for every pair of multiple and years, ready to draw. */
export const irrTable = (multiples: readonly number[] = [1.5, 2, 2.5, 3, 4, 5], years: readonly number[] = [3, 4, 5, 6, 7]): Extract<ChartSpec, { kind: 'heat' }> => ({
  kind: 'heat', title: 'IRR by multiple and years', rows: [...multiples], cols: [...years], values: multiples.map((m) => years.map((n) => irrFrom(m, n))),
  unit: 'pct', rowUnit: 'x', colUnit: 'int', rowLabel: 'Multiple', colLabel: 'Years',
});

// ------------------------------------------------------------------------------------------------ in your head

export interface Shortcut { multiple: number; years: number; /** The whole percent to say. */ about: number; exact: number; say: Rich }
/** The pairs bankers carry around. */
export const SHORTCUTS: readonly Shortcut[] = ([[2, 3], [2, 4], [2, 5], [2, 7], [2.5, 3], [2.5, 5], [3, 3], [3, 4], [3, 5], [3, 7], [4, 5], [5, 5]] as const).map(([multiple, years]) => {
  const exact = irrFrom(multiple, years), about = roundTo(exact, 2);
  return { multiple, years, about, exact, say: `${times(multiple)} ${inYears(years)} is about ${whole(about)} a year.` };
});

/** Divide by the years to get the yearly percent, or by the percent to get the years. They are truest near 8%, and run low above that. */
export const RULES: readonly { multiple: number; number: number; does: string }[] = [
  { multiple: 2, number: 72, does: 'doubles' }, { multiple: 3, number: 114, does: 'triples' }, { multiple: 4, number: 144, does: 'becomes four times as much' },
];

/** How a multiple turns into a yearly return, line by line, with a rule of thumb to check it when there is one. */
export function explainIrr(multiple: number, years: number): Working[] {
  const exact = irrFrom(multiple, years), rule = RULES.find((r) => r.multiple === multiple), m = times(multiple), n = say(years, 'num'), short = rule ? exact - rule.number / 100 / years : 0;
  return [
    work('What it means', multiple, 'x', `Growing at the same rate for ${say(years, 'years')} has to turn $1 into ${Number.isInteger(multiple) ? `$${multiple}` : ps(multiple)}.`, `(1 + IRR)^${n} = ${m}`),
    work('IRR', exact, 'pct', years === 1 ? 'With only one year, the gain is the return.' : `Undo the ${say(years, 'years')} of growth to get one year of it.`, years === 1 ? `${m} - 1 = ${rate(exact)}` : `${m}^(1//${n}) - 1 = ${rate(exact)}`),
    ...(rule && years > 1 ? [work('Quick check', rule.number / 100 / years, 'pct', `Money ${rule.does} at about ${rule.number}% divided by the years.${short > 0.03 ? ` At a return this high it runs ${say(short * 100, 'num', 0)} points low.` : exact > 0.12 ? ' That runs a little low at high returns.' : ''}`, `${rule.number}% // ${n} = ${rate(rule.number / 100 / years)}`)] : []),
  ];
}

/** Multiples whose return a person can remember for any number of years. Anything else lies between two of them. */
const PEGS = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 10];

export interface Estimate {
  /** What you would say, to a whole percent. */
  irr: number;
  exact: number;
  /** The estimate less the truth: 0.01 is one point too high. */
  off: number;
  steps: Working[];
}
/**
 * The IRR the way someone does it at a table: take the two pairs you know on either side and go part of the way between them. For 0.5x to 10x.
 * Over more than a year the real curve runs above that straight line, so where the line ends up low, the estimate is the next whole percent.
 */
export function estimateIrr(multiple: number, years: number): Estimate {
  need(multiple >= PEGS[0] && multiple <= PEGS[PEGS.length - 1], `The shortcuts run from ${times(PEGS[0])} to ${times(PEGS[PEGS.length - 1])}.`);
  const exact = irrFrom(multiple, years), known = (m: number) => roundTo(irrFrom(m, years), 2);
  const hi = PEGS.find((m) => m >= multiple)!, lo = PEGS[Math.max(0, PEGS.indexOf(hi) - 1)], end = work('Exactly', exact, 'pct', `A calculator says ${rate(exact)}.`);
  // Money back is no return in any number of years, and over one year the gain is the return
  const about = (m: number): string => (m === 1 || years === 1 ? 'is' : 'is about'), over = (m: number): string => (m === 1 ? `${times(m)} is 0%, however long it takes` : `${times(m)} ${inYears(years)} ${about(m)} ${whole(known(m))}`);
  if (hi === multiple) return { irr: known(hi), exact, off: known(hi) - exact, steps: [work('Know it', known(hi), 'pct', hi === 1 ? `${over(hi)}.` : `${times(hi)} ${inYears(years)} is one to know: ${years === 1 ? '' : 'about '}${whole(known(hi))}.`), end] };
  const part = (multiple - lo) / (hi - lo), line = lerp(known(lo), known(hi), part), near = roundTo(line, 2), up = near < line - 1e-9 && years > 1 && near + 0.01 - exact < exact - near, guess = up ? roundTo(near + 0.01, 2) : near;
  return {
    irr: guess, exact, off: guess - exact,
    steps: [
      work('Below', known(lo), 'pct', `${over(lo)}.`),
      work('Above', known(hi), 'pct', lo === 1 ? `${over(hi)}.` : `${times(hi)} ${about(hi)} ${whole(known(hi))}.`),
      work('Between', guess, 'pct', `${times(multiple)} is ${whole(part)} of the way from one to the other, ${up ? `which makes ${say(line, 'pct', 1)}. The real curve runs a little above that straight line, so say ${whole(guess)}` : `so ${years === 1 ? '' : 'about '}${whole(guess)}`}.`),
      end,
    ],
  };
}

export type Grade = 'spot on' | 'close' | 'near' | 'far';
/** How good someone’s guess is. Within one point is good enough to say out loud. `say` tells them, and names the usual mistake when they made it. */
export function judgeGuess(guess: number, multiple: number, years: number): { exact: number; off: number; grade: Grade; say: Rich } {
  need(Number.isFinite(guess), 'A guess has to be a number.');
  const exact = irrFrom(multiple, years), off = guess - exact, gap = roundTo(Math.abs(off), 9), even = (multiple - 1) / years, points = roundTo(gap * 100, 1);
  const grade: Grade = gap <= 0.005 ? 'spot on' : gap <= 0.01 ? 'close' : gap <= 0.03 ? 'near' : 'far', truth = `${times(multiple)} ${inYears(years)} is ${rate(exact)} a year.`;
  if (grade === 'spot on') return { exact, off, grade, say: `Spot on. ${truth}` };
  if (grade === 'close') return { exact, off, grade, say: `Close enough to say out loud. ${truth}` };
  const split = `You split the ${multiple < 1 ? 'loss' : 'gain'} evenly over ${say(years, 'years')}, which is ${rate(even)} a year.`;
  if (roundTo(Math.abs(guess - even), 9) <= 0.005) return { exact, off, grade, say: years < 1 ? `${split} But what you ${multiple < 1 ? 'lose' : 'earn'} in part of a year ${multiple < 1 ? 'leaves less to lose' : 'earns more'} in the rest of it, so over a whole year it comes to ${rate(exact)}.` : multiple < 1 ? `${split} The same percent takes less away every year as the money shrinks, so it has to be ${rate(exact)}.` : `${split} Each year’s gain earns more in the years after it, so ${rate(exact)} is enough.` };
  return { exact, off, grade, say: `You are ${say(points, 'num')} ${points === 1 ? 'point' : 'points'} too ${off > 0 ? 'high' : 'low'}. ${truth}` };
}
