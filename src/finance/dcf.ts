/**
 * Discounted cash flow: from revenue to a share price, with every line for every year, what the answer rests on, and what looks wrong with it.
 * Also the version that values shareholders’ cash directly, and the one that values the tax savings of debt on their own.
 * Made for forecasts of 1 to 30 years, discount rates from 1% to 60%, and growth forever below the discount rate.
 */
import type { Block, ChartSpec, Rich } from '~/core/exercise';
import { fmt, list, type Unit } from '~/core/fmt';
import { last, sum } from '~/core/num';
import { daysBetween, isDay, type Day } from '~/core/time';
import { belowZero, bridgeBack, claimWords, downSay, land, ownWorth, shareStep, toPrice, wholeOf, type Bridge, type Claims } from './bridge';
import type { Solved, Stack } from './dilution';
import { $, A, pct } from './events/words';
import { allFinite, growthFactor, need, num, outgrows, plus, times, work, type Working } from './tvm';
import type { Year } from './types';

// ------------------------------------------------------------------------------------------------ the forecast

/** One full year, from revenue to unlevered free cash flow. Costs and uses of cash are positive numbers. */
export interface FlowYear {
  revenue: number;
  ebitda: number;
  da: number;
  ebit: number;
  /** Tax on EBIT, as if there were no debt. A loss pays none and gets nothing back. */
  taxes: number;
  capex: number;
  /** The increase in net working capital. */
  workingCapital: number;
  /** EBIT less taxes, plus D&A, less capital spending, less the increase in working capital. */
  flow: number;
}

/** Working capital from days. Cost of goods is a share of revenue. */
export interface Days {
  dso: number; dio: number; dpo: number; cogs: number;
  /** Net working capital today. Left out: the same days applied to today’s revenue. */
  opening?: number;
}
/** What drives a forecast. A list that runs short carries its last value on, so [0.1] is 10% every year. */
export interface DcfDrivers {
  /** Revenue in the last full year. */
  revenue: number;
  years: number;
  growth: readonly number[];
  /** Give the margin on EBIT or the one on EBITDA. */
  ebitMargin?: readonly number[];
  ebitdaMargin?: readonly number[];
  /** Shares of revenue. */
  da: readonly number[];
  capex: readonly number[];
  /** A share of each year’s change in revenue, or days. */
  workingCapital: readonly number[] | Days;
  tax: number;
}

const at = (xs: readonly number[], i: number): number => xs[Math.min(i, xs.length - 1)];
const isDays = (w: DcfDrivers['workingCapital']): w is Days => !Array.isArray(w);
const tiedUp = (d: Days, revenue: number): number => (revenue * (d.dso + d.cogs * (d.dio - d.dpo))) / 365;
/** Lines that cancel out can miss zero by a hair, and a hair below zero would read as a company that uses up cash. */
const settled = (flow: number, revenue: number): number => (Math.abs(flow) <= 1e-9 * Math.max(1, Math.abs(revenue)) ? 0 : flow);

function yearOf(d: DcfDrivers, i: number, before: number, revenue: number, tiedBefore: number): FlowYear {
  const da = revenue * at(d.da, i), ebitda = d.ebitdaMargin ? revenue * at(d.ebitdaMargin, i) : revenue * at(d.ebitMargin!, i) + da, ebit = ebitda - da, taxes = Math.max(0, ebit * d.tax), capex = revenue * at(d.capex, i);
  const workingCapital = isDays(d.workingCapital) ? tiedUp(d.workingCapital, revenue) - tiedBefore : (revenue - before) * at(d.workingCapital, i);
  return { revenue, ebitda, da, ebit, taxes, capex, workingCapital, flow: settled(ebit - taxes + da - capex - workingCapital, revenue) };
}
function checkDrivers(d: DcfDrivers): void {
  const lists = [d.growth, d.ebitdaMargin ?? d.ebitMargin ?? [], d.da, d.capex, ...(isDays(d.workingCapital) ? [] : [d.workingCapital])];
  need(d.revenue > 0 && Number.isFinite(d.revenue), 'A forecast needs some revenue to start from.');
  need(Number.isInteger(d.years) && d.years >= 1 && d.years <= 30, 'A forecast runs for 1 to 30 whole years.');
  need(!d.ebitMargin !== !d.ebitdaMargin, 'Give the EBIT margin or the EBITDA margin, and only one of them.');
  need(lists.every((xs) => xs.length > 0 && allFinite(...xs)), 'Growth, margin, D&A, capital spending and working capital each need at least one number.');
  need(d.growth.every((g) => g > -1), 'Revenue cannot fall by more than all of it.');
  need(d.tax >= 0 && d.tax < 1, 'A tax rate runs from 0% to under 100%.');
}
/** Every line of every year from a handful of drivers. */
export function project(d: DcfDrivers): FlowYear[] {
  checkDrivers(d);
  const w = d.workingCapital, out: FlowYear[] = [];
  let revenue = d.revenue, tied = isDays(w) ? w.opening ?? tiedUp(w, revenue) : 0;
  for (let i = 0; i < d.years; i++) {
    const next = revenue * (1 + at(d.growth, i));
    out.push(yearOf(d, i, revenue, next, tied));
    revenue = next;
    if (isDays(w)) tied = tiedUp(w, next);
  }
  return out;
}
/** The same lines out of full three-statement years. Write-downs are left out: they use no cash and do not come back every year. */
export function fromStatements(years: readonly Year[], tax: number): FlowYear[] {
  return years.map(({ is, cf }) => {
    const da = is.depreciation + is.amortization, ebit = is.ebitda - da, taxes = Math.max(0, ebit * tax), workingCapital = -(cf.receivables + cf.inventory + cf.prepaid + cf.payables + cf.accrued + cf.deferredRevenue);
    return { revenue: is.revenue, ebitda: is.ebitda, da, ebit, taxes, capex: -cf.capex, workingCapital, flow: settled(ebit - taxes + da + cf.capex - workingCapital, is.revenue) };
  });
}
/** How one year’s free cash flow is built from EBITDA down, for a drill to show. */
export function flowSteps({ ebitda, da, ebit, taxes, capex, workingCapital: tied, flow }: FlowYear): Working[] {
  const fits = (x: number, y: number) => Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(ebitda));
  need(fits(ebitda - da, ebit) && fits(ebit - taxes + da - capex - tied, flow), 'The lines of this year do not add up to its EBIT and its free cash flow.');
  const kept = ebit - taxes, parts = [kept, da, -capex, -tied].filter((x, i) => i === 0 || x !== 0), off = [...(capex ? ['capital spending'] : []), ...(tied > 0 ? [`the ${$(tied)} that went into working capital`] : [])];
  return [
    work('EBIT', ebit, 'usdm', 'Take D&A off EBITDA, because it lowers the tax bill.', `${plus([ebitda, -da])} = ${$(ebit)}`),
    work('Profit after tax', kept, 'usdm', taxes ? `Take off ${$(taxes)} of tax, as if the company had no debt. Interest is left out, because the discount rate already counts what lenders want.` : ebit > 0 ? 'No tax is charged here, so all of it is kept.' : 'There is no profit to tax.', taxes ? `${plus([ebit, -taxes])} = ${$(kept)}` : undefined),
    work('Free cash flow', flow, 'usdm', [...(da ? ['Put D&A back, because it used no cash.'] : []), ...(off.length ? [`Take off ${off.join(', and ')}.`] : []), ...(tied < 0 ? [`Add the ${$(-tied)} that came out of working capital.`] : [])].join(' ') || 'Nothing else moves, so that is the cash flow too.', `${plus(parts)} = ${$(flow)}`),
  ];
}

// ------------------------------------------------------------------------------------------------ inputs and results

/** What the years after the forecast are worth. Give a growth rate, a multiple, or both. */
export interface Terminal {
  growth?: number;
  multiple?: number;
  /** What the multiple is of. EBITDA unless you say. */
  of?: 'ebitda' | 'ebit' | 'revenue';
  /** The last year’s figure to multiply, when the forecast is only a list of cash flows. */
  metric?: number;
  /** When both are given: which one counts. Left out: the average of the two. */
  use?: 'growth' | 'multiple';
  /** The first year after the forecast, where it should not look like the last one. Shares of revenue, and for working capital a share of the change in it. Only with drivers. */
  normal?: { margin?: number; da?: number; capex?: number; workingCapital?: number };
}
export type Forecast = DcfDrivers | readonly FlowYear[] | readonly number[];
export interface DcfInput {
  /** Drivers, finished years, or nothing but the unlevered free cash flows. Each one is a full year. */
  forecast: Forecast;
  rate: number;
  /** Cash comes in evenly over each year, so it is discounted from the middle. Year end otherwise. */
  mid?: boolean;
  /** How much of the first year is still ahead, from just above 0 to 1. Only that part of its cash counts. */
  stub?: number;
  terminal: Terminal;
  /** What stands between enterprise value and equity value today. Leave out convertibles that are in the stack. */
  claims?: Claims;
  /** Shares and everything that could become shares. Without it there is no price. */
  stack?: Stack;
}

export interface DcfYear {
  /** 1 for the first forecast year. */
  year: number;
  /** Null when the forecast is only a list of cash flows. */
  lines: FlowYear | null;
  /** Free cash flow for the full year, and the part still ahead. */
  flow: number;
  counted: number;
  /** Years from today to when the cash counts. */
  t: number;
  factor: number;
  present: number;
}
export interface TerminalCase {
  /** Worth at the end of the last year. With mid-year discounting, the growth method’s value sits half a year earlier. */
  value: number;
  t: number;
  factor: number;
  present: number;
  /** The growth rate used, or the one a multiple stands for. Null when no sensible rate fits. */
  growth: number | null;
  /** The multiple used, or the one a growth rate stands for. Null when there is nothing to multiply. */
  multiple: number | null;
  ev: number;
  equity: number;
  price: number | null;
}
/** The numbers with no words. */
export interface DcfValue {
  years: DcfYear[];
  /** What the forecast years are worth today. */
  forecastPresent: number;
  /** The year the growth method starts from, when it was made normal on purpose. */
  normalYear: FlowYear | null;
  byGrowth: TerminalCase | null;
  byMultiple: TerminalCase | null;
  terminalPresent: number;
  /** Terminal value as a share of enterprise value. Null when enterprise value is not above zero. */
  terminalShare: number | null;
  ev: number;
  equity: number;
  /** Null without a share count. Zero when nothing is left for the shares. */
  price: number | null;
}
export interface Warning { id: string; say: Rich }
export interface DcfResult extends DcfValue {
  bridge: Bridge;
  solved: Solved | null;
  warnings: Warning[];
  steps: Working[];
}

// ------------------------------------------------------------------------------------------------ the engine

interface Slot { part: number; end: number; t: number }
/** When each year ends and when its cash counts, in years from today. */
function calendar(count: number, mid: boolean, stub: number): Slot[] {
  need(stub > 0 && stub <= 1, 'The part of the first year still ahead has to be more than 0 and no more than 1.');
  return Array.from({ length: count }, (_, i) => { const end = stub + i; return { part: i ? 1 : stub, end, t: mid ? (i ? end - 0.5 : stub / 2) : end }; });
}
/** The part of a year still ahead on a date, counted in real days. */
export function stubOf(today: Day, yearEnd: Day): number {
  need(isDay(today) && isDay(yearEnd), 'A date has to look like 2027-06-30.');
  const days = daysBetween(today, yearEnd);
  need(days > 0 && days <= 366, 'The year has to end after today and within the next twelve months.');
  return Math.min(1, days / 365);
}

const isDrivers = (f: Forecast): f is DcfDrivers => !Array.isArray(f);
function read(f: Forecast): { flows: number[]; lines: (FlowYear | null)[] } {
  if (isDrivers(f)) { const lines = project(f); return { flows: lines.map((l) => l.flow), lines }; }
  const flows = f.map((x) => (typeof x === 'number' ? x : x.flow));
  need(flows.length >= 1 && flows.length <= 30 && allFinite(...flows), 'A forecast needs 1 to 30 years of cash flows.');
  return { flows, lines: f.map((x) => (typeof x === 'number' ? null : x)) };
}

/** Free cash flow in the first year after the forecast, if it grows by `g`. A straight line in `g` for any normal year that earns a profit. */
function nextYear(i: DcfInput, flows: readonly number[], lines: readonly (FlowYear | null)[], g: number): { flow: number; lines: FlowYear | null } {
  const n = i.terminal.normal, end = last(lines);
  if (!n) return { flow: last(flows) * (1 + g), lines: null };
  need(isDrivers(i.forecast) && end !== null, 'A normal year can only be worked out from drivers, not from a list of cash flows.');
  const d = i.forecast, k = d.years - 1, margin = n.margin ?? at((d.ebitMargin ?? d.ebitdaMargin)!, k), days = d.workingCapital;
  const w = n.workingCapital ?? (isDays(days) ? tiedUp(days, 1) : at(days, k));
  const y = yearOf({ ...d, ...(d.ebitMargin ? { ebitMargin: [margin] } : { ebitdaMargin: [margin] }), da: [n.da ?? at(d.da, k)], capex: [n.capex ?? at(d.capex, k)], workingCapital: [w] }, 0, end.revenue, end.revenue * (1 + g), 0);
  return { flow: y.flow, lines: y };
}

const checkRate = (rate: number): void => need(rate > 0 && rate <= 1, 'The discount rate has to be above 0% and no more than 100%.');
const checkGrowth = (g: number, rate: number): void => {
  need(g > -1, 'Cash flow cannot shrink by more than all of it.');
  need(!outgrows(g, rate), `Growing ${pct(g)} forever needs a discount rate above that, and ${pct(rate)} is not. The value would have no end.`);
};

/** The whole valuation with no words. Quick enough for a table or a slider. */
export function valueDcf(i: DcfInput): DcfValue {
  const { rate, mid = false, stub = 1, terminal: tv, claims = {} } = i, { flows, lines } = read(i.forecast);
  checkRate(rate);
  need(tv.growth !== undefined || tv.multiple !== undefined, 'A DCF needs a value for the years after the forecast: a growth rate, a multiple, or both.');
  const slots = calendar(flows.length, mid, stub);
  const years = slots.map((s, k): DcfYear => { const factor = 1 / growthFactor(rate, s.t), counted = flows[k] * s.part; return { year: k + 1, lines: lines[k], flow: flows[k], counted, t: s.t, factor, present: counted * factor }; });
  const forecastPresent = sum(years.map((y) => y.present)), end = last(slots).end, half = mid ? growthFactor(rate, 0.5) : 1;
  const lastLines = last(lines), metric = tv.metric ?? lastLines?.[tv.of ?? 'ebitda'];
  const close = (value: number, t: number, growth: number | null, multiple: number | null): TerminalCase => {
    const factor = 1 / growthFactor(rate, t), present = value * factor, ev = forecastPresent + present;
    return { value, t, factor, present, growth, multiple, ev, ...land(ev, claims, i.stack) };
  };

  let byGrowth: TerminalCase | null = null, byMultiple: TerminalCase | null = null, normalYear: FlowYear | null = null;
  if (tv.growth !== undefined && !(tv.use === 'multiple' && outgrows(tv.growth, rate))) {
    checkGrowth(tv.growth, rate);
    const next = nextYear(i, flows, lines, tv.growth), value = next.flow / (rate - tv.growth);
    normalYear = next.lines;
    // Cash through the year comes half a year before a sale at the end of it, so the two only compare after half a year of growth.
    byGrowth = close(value, mid ? end - 0.5 : end, tv.growth, metric !== undefined && metric > 0 ? (value * half) / metric : null);
  }
  if (tv.multiple !== undefined) {
    need(tv.multiple >= 0 && Number.isFinite(tv.multiple), 'A multiple has to be zero or more.');
    need(metric !== undefined, 'A multiple needs something to multiply. With plain cash flows, give the last year’s EBITDA as well.');
    const value = tv.multiple * metric, base = nextYear(i, flows, lines, 0).flow * half, slope = nextYear(i, flows, lines, 1).flow * half - base;
    const g = value + slope > 0 && base > 0 ? (value * rate - base) / (value + slope) : null;
    byMultiple = close(value, end, g !== null && g > -1 && g < rate ? g : null, tv.multiple);
  }

  const chosen = tv.use === 'growth' ? [byGrowth] : tv.use === 'multiple' ? [byMultiple] : [byGrowth, byMultiple].filter((c) => c !== null);
  need(chosen.every((c) => c !== null), 'The terminal value to use has to be one of those you gave.');
  const ev = sum(chosen.map((c) => c!.ev)) / chosen.length, terminalPresent = ev - forecastPresent;
  return { years, forecastPresent, normalYear, byGrowth, byMultiple, terminalPresent, terminalShare: ev > 0 ? terminalPresent / ev : null, ev, ...land(ev, claims, i.stack) };
}

const root = (rate: number, t: number): string => `(1 + ${pct(rate)})^${num(t, 2)}`;
const pace = (g: number): string => (g === 0 ? 'stays level' : `${g > 0 ? 'grows' : 'shrinks'} ${pct(Math.abs(g))} a year`);
/** What cash that goes on forever is divided by: "(10% - 3%)", "(10% + 2%)" when it shrinks, and "10%" when it stays level. */
const under = (rate: number, g: number): string => (g ? `(${plus([rate, -g], pct)})` : pct(rate));
/** What the multiple is of, and that figure in the last year. Undefined when nobody gave it. */
const NAMES = { ebitda: 'EBITDA', ebit: 'EBIT', revenue: 'revenue' } as const;
const multiplied = ({ terminal: tv }: DcfInput, end: DcfYear): number | undefined => tv.metric ?? end.lines?.[tv.of ?? 'ebitda'];
/** Why the value by growth is brought back the way it is. In a forecast of part of one year, that value stands half a year before the end, which can be before today. */
function backByGrowth(i: DcfInput, count: number, t: number): string {
  if (!i.mid) return 'Bring it back to today with the last year’s factor.';
  if (count > 1 || (i.stub ?? 1) === 1) return 'Bring it back to today. Cash comes in through the year, so it uses the last year’s mid-year factor.';
  return `Bring it back to today. Cash comes in through the year, so this value stands half a year before the end of year 1.${Math.abs(t) < 0.005 ? ' That is today, so nothing changes.' : t < 0 ? ' That is behind us already, so it grows until today.' : ''}`;
}

/** The whole valuation with its working, its bridge and its warnings. */
export function runDcf(i: DcfInput): DcfResult {
  const v = valueDcf(i), { claims = {}, terminal: tv, rate } = i, n = v.years.length, end = last(v.years), name = NAMES[tv.of ?? 'ebitda'];
  const landed = i.stack ? toPrice(v.ev, claims, i.stack) : null, bridge = landed?.bridge ?? bridgeBack(v.ev, claims);
  const metric = multiplied(i, end), g = v.byGrowth, m = v.byMultiple, start = v.normalYear ? v.normalYear.flow : end.flow * (1 + (tv.growth ?? 0)), loses = start < 0;
  const used = tv.use === 'growth' ? [g!] : tv.use === 'multiple' ? [m!] : [g, m].filter((c) => c !== null);
  const steps: Working[] = [
    { ...work('Forecast years', v.forecastPresent, 'usdm', `${n === 1 ? `Discount the free cash flow of year 1 at ${pct(rate)}.` : `Discount each year’s free cash flow at ${pct(rate)} and add up the results.`}${i.stub !== undefined && i.stub < 1 ? ` Only ${pct(i.stub)} of the first year is still ahead, so only that part of its cash counts.` : ''}`, `${n <= 6 ? plus(v.years.map((y) => y.present)) : `"${n} years of cash flow, discounted"`}${n === 1 ? '' : ` = ${$(v.forecastPresent)}`}`), show: dcfTable(v) },
    ...(g && used.includes(g) ? [
      work('Terminal value, by growth', g.value, 'usdm', start === 0 ? `${v.normalYear ? `The normal year after year ${n} brings in no cash` : `Year ${n} brings in no cash`}. Growth on nothing is nothing, so this gives the later years no value.` : `${loses ? `After year ${n} the company uses up cash every year. That starts at ${$(-start)} and ${pace(tv.growth!)} forever` : `After year ${n}, cash flow ${pace(tv.growth!)} forever`}${v.normalYear ? `. The first of those years was made a normal one on purpose, so its ${$(start)} does not follow from year ${n}` : loses ? '' : `, and the first one is ${$(start)}`}. Divide it by the discount rate${tv.growth ? ` ${tv.growth > 0 ? 'less the growth' : 'plus the pace at which it shrinks'}` : ''}.`, `${$(start)} / ${under(rate, tv.growth!)} = ${$(g.value)}`),
      work('Its value today', g.present, 'usdm', backByGrowth(i, n, g.t), `${$(g.value)} / ${root(rate, g.t)} = ${$(g.present)}`),
    ] : []),
    ...(m && used.includes(m) ? [
      work('Terminal value, by multiple', m.value, 'usdm', `Suppose the business is sold at the end of year ${n} for ${times(tv.multiple!)} that year’s ${name}.`, `${times(tv.multiple!)} * ${$(metric!)} = ${$(m.value)}`),
      work('Its value today', m.present, 'usdm', i.mid ? 'Bring it back to today. A sale happens on one day at the end of the year, so it is discounted from there even with mid-year cash flows.' : 'Bring it back to today with the last year’s factor.', `${$(m.value)} / ${root(rate, m.t)} = ${$(m.present)}`),
    ] : []),
    work('Enterprise value', v.ev, 'usdm', used.length > 1 ? 'Average the two terminal values and add the forecast years.' : 'Add the two parts. This is what the business is worth to everyone who paid for it.', used.length > 1 ? `${$(v.forecastPresent)} + (${plus([g!.present, m!.present])}) / 2 = ${$(v.ev)}` : `${$(v.forecastPresent)} ${v.terminalPresent < 0 ? '-' : '+'} ${$(Math.abs(v.terminalPresent))} = ${$(v.ev)}`),
    ...(bridge.steps.length > 2 ? [work('Equity value', v.equity, 'usdm', downSay(v.equity, claims, i.stack, v.price), `${$(v.ev)} ${claimWords(claims, i.stack, v.price)} = ${$(v.equity)}`)] : []),
    ...(landed ? [shareStep(v.equity, landed.price, i.stack!)] : []),
  ];
  return { ...v, bridge, solved: landed?.solved ?? null, warnings: warningsOf(i, v), steps };
}

// ------------------------------------------------------------------------------------------------ what looks wrong

/** Nothing can outgrow the economy forever. Above this, growth forever is hard to defend in dollars that include inflation. */
export const ECONOMY = 0.04;
const HEAVY = 0.85, THIN = 0.03, STILL_FAST = 0.05, APART = 0.25;

/** What a careful reader would question, most serious first. */
export function warningsOf(i: DcfInput, v: DcfValue): Warning[] {
  const { terminal: tv, rate } = i, end = last(v.years), l = v.normalYear ?? end.lines, first = v.years[0].lines, g = v.byGrowth, m = v.byMultiple, n = v.years.length, metric = multiplied(i, end), loss = metric !== undefined && metric <= 0, out: Warning[] = [];
  const say = (id: string, when: boolean, words: () => Rich) => { if (when) out.push({ id, say: words() }); };
  const none = 1e-9 * Math.max(1, Math.abs(v.ev)); // a computer can leave a hair of a dollar where there is nothing
  // A method that is only there to compare with decides nothing, so nothing is said about it here.
  const grown = tv.use !== 'multiple', sold = tv.use !== 'growth', forever = tv.growth ?? 0;
  say('no-equity', v.equity <= none, () => (v.ev <= none && v.ev + ownWorth(i.claims ?? {}) <= none ? `On these numbers the business itself is worth ${v.ev < -none ? 'less than ' : ''}nothing, before anybody with a claim on it is paid. The shares are worth nothing.`
    : `The claims ahead of the shareholders ${v.equity < -none ? 'come to more than' : 'take all that'} ${wholeOf(i.claims ?? {})} worth. On these numbers the shares are worth nothing.`));
  say('last-flow', grown && !!g && g.value <= 0, () => `${v.normalYear ? `The normal year after the forecast ${g!.value < 0 ? 'loses' : 'brings in no'} cash` : g!.value < 0 ? `Free cash flow is ${v.years.every((y) => y.flow <= 0) ? 'still ' : ''}below zero when the forecast ends` : 'The last year of the forecast brings in no cash'}, so a growth rate cannot give it a value. ${v.normalYear ? 'Look again at what a normal year is.' : `Forecast further out${loss ? '' : ', or use a multiple'}.`}`);
  say('multiple-of-a-loss', sold && !!m && loss, () => `The last year’s ${NAMES[tv.of ?? 'ebitda']} is ${$(metric!)}, ${tv.of === 'revenue' ? 'so there is nothing to multiply. Forecast further out, until there are sales.' : 'and a multiple only says something about a profit. Bankers write NM there, for not meaningful. Forecast further out, until there is a profit to multiply.'}`);
  say('growth-above-economy', grown && forever > ECONOMY, () => `Growing ${pct(tv.growth!)} a year forever is faster than the economy can be expected to grow. In the end the company would be bigger than the economy.`);
  say('multiple-means-growth', sold && !!m && m.growth !== null && m.growth > ECONOMY, () => `Selling at ${times(tv.multiple!)} only makes sense if cash flow then grows ${pct(m!.growth!)} a year forever. That is faster than the economy can be expected to grow.`);
  say('multiple-means-shrinking', sold && !!m && m.growth !== null && m.growth < 0, () => `Selling at ${times(tv.multiple!)} means cash flow then ${pct(m!.growth!) === '0%' ? 'never grows again' : `shrinks ${pct(-m!.growth!)} a year forever`}. That is a low multiple for a healthy business.`);
  say('methods-apart', !!g && !!m && g.value > 0 && g.multiple !== null && m.ev > 0 && Math.abs(g.ev / m.ev - 1) > APART, () => `The two terminal values do not agree. ${forever > 0 ? `Growing ${pct(forever)} a year` : forever < 0 ? `Shrinking ${pct(-forever)} a year` : 'Staying level'} forever is like selling at ${times(g!.multiple!)}, and ${tv.use === 'growth' ? 'the multiple to compare it with is' : 'you used'} ${times(tv.multiple!)}. At least one of them needs another look.`);
  say('terminal-heavy', v.terminalShare !== null && v.terminalShare > HEAVY && v.terminalShare <= 1, () => `The terminal value is ${v.terminalShare! > 0.995 ? 'more than 99%' : pct(Math.round(v.terminalShare! * 100) / 100)} of the total. Nearly all of the answer rests on what happens after year ${n}.`);
  say('terminal-everything', v.terminalShare !== null && v.terminalShare > 1, () => `The terminal value is more than all of the total, because the forecast years lose cash. The whole answer rests on what happens after year ${n}.`);
  say('thin-gap', tv.growth !== undefined && tv.use !== 'multiple' && rate - tv.growth < THIN, () => { const points = num((rate - tv.growth!) * 100, 1); return `The discount rate is ${points === '0' ? 'less than a tenth of a point' : `only ${points} ${points === '1' ? 'point' : 'points'}`} above the growth rate. A small change in either one moves the value a lot.`; });
  // A company that shrinks forever does spend less than it uses up. That is how it shrinks.
  say('capex-below-da', !!l && l.capex < l.da * 0.999 && !(tv.use !== 'multiple' && (tv.growth ?? 0) < 0), () => `In ${v.normalYear ? 'the normal year' : 'the last year'} the company spends ${$(l!.capex)} on equipment and counts ${$(l!.da)} of D&A. It cannot use things up faster than it replaces them forever. The exception is amortization from past deals, which never needs replacing.`);
  const now = n > 1 && end.lines ? end.lines.revenue / v.years[n - 2].lines!.revenue - 1 : null, level = now !== null && pct(now) === pct(0);
  say('still-growing-fast', grown && tv.growth !== undefined && now !== null && now - forever > STILL_FAST, () => (now! > 0 && !level ? `Revenue still grows ${pct(now!)} in the last year, and ${forever > 0 ? `that growth then drops to ${pct(forever)} forever` : `then it ${pace(forever)} forever`}. A longer forecast would let it slow down on the way.`
    : `Revenue ${level ? 'is level' : `shrinks ${pct(-now!)}`} in the last year, and then it ${pace(forever)} forever. Be ready to say why the fall ${level ? 'starts' : 'gets faster'}, or forecast further out, so that it comes step by step.`));
  say('margin-climbs', !!first && !!end.lines && end.lines.ebit / end.lines.revenue - first.ebit / first.revenue > 0.08, () => `The EBIT margin climbs from ${pct(first!.ebit / first!.revenue)} to ${pct(end.lines!.ebit / end.lines!.revenue)}. Be ready to say what makes that happen.`);
  return out;
}

// ------------------------------------------------------------------------------------------------ looking at the answer

/** The forecast as a table, the way it sits in a model: years across, lines down. */
export function dcfTable(v: DcfValue): Extract<Block, { type: 'table' }> {
  const has = v.years.every((y) => y.lines), row = (label: string, of: (l: FlowYear, y: DcfYear) => number) => [label, ...v.years.map((y) => of(y.lines!, y))], partial = v.years[0].counted !== v.years[0].flow;
  const lines = has ? [
    row('Revenue', (l) => l.revenue), row('EBITDA', (l) => l.ebitda), row('Less D&A', (l) => -l.da), row('EBIT', (l) => l.ebit), row('Less taxes on EBIT', (l) => -l.taxes),
    row('Plus D&A', (l) => l.da), row('Less capital spending', (l) => -l.capex), row('Less increase in working capital', (l) => -l.workingCapital),
  ] : [];
  const rows = [
    ...lines, ['Free cash flow', ...v.years.map((y) => y.flow)], ...(partial ? [['Part still ahead', ...v.years.map((y) => y.counted)]] : []),
    ['Discount factor', ...v.years.map((y) => fmt(y.factor, 'num', { decimals: 4 }))], ['Worth today', ...v.years.map((y) => y.present)],
  ];
  return { type: 'table', head: ['', ...v.years.map((y) => `Year ${y.year}`)], rows, unit: 'usdm', totals: [lines.length, rows.length - 1] };
}

/** Where the value comes from: each forecast year, and everything after. The parts add up to enterprise value. */
export function breakdown(v: DcfValue): { label: string; value: number; /** Null when enterprise value is not above zero. */ share: number | null }[] {
  const part = (label: string, value: number) => ({ label, value, share: v.ev > 0 ? value / v.ev : null });
  return [...v.years.map((y) => part(`Year ${y.year}`, y.present)), part(`After year ${v.years.length}`, v.terminalPresent)];
}

export type DcfVar = 'rate' | 'terminalGrowth' | 'terminalMultiple' | 'tax' | 'growth' | 'margin' | 'capex' | 'workingCapital';
/** What can be changed in a table. The first four take the new value. The others are added to every year: 0.01 is one point more each year. */
export const DCF_VARS: Record<DcfVar, { name: string; unit: Unit; adds: boolean }> = {
  rate: { name: 'Discount rate', unit: 'pct', adds: false },
  terminalGrowth: { name: 'Growth forever', unit: 'pct', adds: false },
  terminalMultiple: { name: 'Exit multiple', unit: 'x', adds: false },
  tax: { name: 'Tax rate', unit: 'pct', adds: false },
  growth: { name: 'Revenue growth, change each year', unit: 'pct', adds: true },
  margin: { name: 'Margin, change each year', unit: 'pct', adds: true },
  capex: { name: 'Capital spending, change each year', unit: 'pct', adds: true },
  workingCapital: { name: 'Working capital, change each year', unit: 'pct', adds: true },
};
/** The same valuation with one thing changed. What is added to every year is added to the normal year too, because that one stands for all the years after the forecast. */
export function withVar(i: DcfInput, id: DcfVar, x: number): DcfInput {
  const { name } = DCF_VARS[id], tv = i.terminal, more = (xs: readonly number[]) => xs.map((y) => y + x);
  const after = (key: 'margin' | 'capex' | 'workingCapital'): Terminal => { const now = tv.normal?.[key]; return now === undefined ? tv : { ...tv, normal: { ...tv.normal, [key]: now + x } }; };
  if (id === 'rate') return { ...i, rate: x };
  if (id === 'terminalGrowth') { need(tv.growth !== undefined, 'This valuation has no growth forever to change.'); return { ...i, terminal: { ...tv, growth: x } }; }
  if (id === 'terminalMultiple') { need(tv.multiple !== undefined, 'This valuation has no exit multiple to change.'); return { ...i, terminal: { ...tv, multiple: x } }; }
  need(isDrivers(i.forecast), `${name.split(',')[0]} can only be changed when the forecast is built from drivers.`);
  const f = i.forecast;
  if (id === 'tax') return { ...i, forecast: { ...f, tax: x } };
  if (id === 'growth') return { ...i, forecast: { ...f, growth: more(f.growth) } };
  if (id === 'capex') return { ...i, terminal: after('capex'), forecast: { ...f, capex: more(f.capex) } };
  if (id === 'margin') return { ...i, terminal: after('margin'), forecast: f.ebitMargin ? { ...f, ebitMargin: more(f.ebitMargin) } : { ...f, ebitdaMargin: more(f.ebitdaMargin!) } };
  need(!isDays(f.workingCapital), 'Working capital is worked out from days here, so change the days.');
  return { ...i, terminal: after('workingCapital'), forecast: { ...f, workingCapital: more(f.workingCapital) } };
}

export type DcfOutput = 'price' | 'equity' | 'ev';
const OUTPUT_UNIT: Record<DcfOutput, Unit> = { price: 'ps', equity: 'usdm', ev: 'usdm' };
const outputOf = (i: DcfInput, of?: DcfOutput): DcfOutput => { const o = of ?? (i.stack ? 'price' : 'ev'); need(o !== 'price' || !!i.stack, 'A price needs a share count.'); return o; };
/** One cell. Null where growth forever is at or above the discount rate, so there is no answer. */
const cell = (i: DcfInput, of: DcfOutput): number | null => (i.terminal.use !== 'multiple' && i.terminal.growth !== undefined && outgrows(i.terminal.growth, i.rate) ? null : valueDcf(i)[of]);
const nowAt = (i: DcfInput, id: DcfVar): number => (id === 'rate' ? i.rate : id === 'terminalGrowth' ? i.terminal.growth! : id === 'terminalMultiple' ? i.terminal.multiple! : id === 'tax' && isDrivers(i.forecast) ? i.forecast.tax : 0);

export interface Grid {
  of: DcfOutput;
  rowVar: DcfVar; rows: readonly number[];
  colVar: DcfVar; cols: readonly number[];
  /** Null where growth forever is at or above the discount rate. */
  values: (number | null)[][];
  /** The cell that holds the inputs as given, when there is one. */
  at: [row: number, col: number] | null;
}
/** The two-way table every DCF ends with. */
export function sensitivity(i: DcfInput, rowVar: DcfVar, rows: readonly number[], colVar: DcfVar, cols: readonly number[], of?: DcfOutput): Grid {
  need(rowVar !== colVar, 'A table needs two different things to change.');
  const o = outputOf(i, of), find = (id: DcfVar, xs: readonly number[]) => xs.findIndex((x) => Math.abs(x - nowAt(i, id)) < 1e-9);
  const values = rows.map((r) => { const one = withVar(i, rowVar, r); return cols.map((c) => cell(withVar(one, colVar, c), o)); }), r = find(rowVar, rows), c = find(colVar, cols);
  return { of: o, rowVar, rows, colVar, cols, values, at: r >= 0 && c >= 0 ? [r, c] : null };
}
/** The table as a heat map, which writes n/a where a cell has no answer. */
export const gridChart = (g: Grid, title?: string): ChartSpec => ({
  kind: 'heat', title, rows: [...g.rows], cols: [...g.cols], values: g.values.map((r) => r.map((x) => x ?? NaN)), unit: OUTPUT_UNIT[g.of], at: g.at ?? undefined,
  rowUnit: DCF_VARS[g.rowVar].unit, colUnit: DCF_VARS[g.colVar].unit, rowLabel: DCF_VARS[g.rowVar].name, colLabel: DCF_VARS[g.colVar].name,
});

export interface Swing {
  id: DcfVar;
  label: string;
  /** The input at each end of its range, and what the answer becomes. */
  from: { input: number; value: number };
  to: { input: number; value: number };
  low: number;
  high: number;
  swing: number;
}
/** One input at a time over its own range, the biggest mover first. */
export function tornado(i: DcfInput, ranges: readonly { id: DcfVar; from: number; to: number }[], of?: DcfOutput): { of: DcfOutput; base: number; rows: Swing[] } {
  const o = outputOf(i, of), value = (id: DcfVar, input: number) => { const v = cell(withVar(i, id, input), o); need(v !== null, `${DCF_VARS[id].name} cannot reach ${fmt(input, DCF_VARS[id].unit, { trim: true })} here, because growth forever has to stay below the discount rate.`); return { input, value: v }; };
  const rows = ranges.map((r): Swing => { const from = value(r.id, r.from), to = value(r.id, r.to), low = Math.min(from.value, to.value), high = Math.max(from.value, to.value); return { id: r.id, label: DCF_VARS[r.id].name, from, to, low, high, swing: high - low }; });
  return { of: o, base: valueDcf(i)[o]!, rows: rows.sort((x, y) => y.swing - x.swing) };
}
/** The same as bars around the answer. */
export const tornadoChart = (t: ReturnType<typeof tornado>, title?: string): ChartSpec => ({
  kind: 'football', title, unit: OUTPUT_UNIT[t.of], rows: t.rows.map((r) => ({ label: r.label, low: r.low, high: r.high })), line: { value: t.base, label: 'Your answer' },
});

// ------------------------------------------------------------------------------------------------ to shareholders directly

/** Debt today and then at the end of each forecast year. A list that runs short carries its last value on. */
type DebtPath = readonly number[];
interface WithDebt extends Pick<DcfInput, 'forecast' | 'mid' | 'stack'> {
  /** Left out: the tax rate in the drivers. */
  tax?: number;
  debt: DebtPath;
  interestRate: number;
  /** Growth of free cash flow after the forecast. */
  growth: number;
  /** Everything in the bridge except the debt in `debt`. */
  claims?: Omit<Claims, 'debt'>;
}
export interface DebtYear { year: number; opening: number; closing: number; interest: number; /** Tax saved, because interest is deductible. Never more than there was to pay. */ shield: number; /** Borrowed, less repaid. */ borrowed: number }
function taxOf(i: WithDebt): number {
  const tax = i.tax ?? (isDrivers(i.forecast) ? i.forecast.tax : NaN);
  need(tax >= 0 && tax < 1, 'Give a tax rate, from 0% to under 100%.');
  return tax;
}
type Lines = readonly (FlowYear | null)[];
/** The tax that interest saves in a year with this EBIT. A year without a profit has no tax to save. Plain cash flows do not say what EBIT is, so there all of the interest counts. */
const saved = (interest: number, ebit: number | undefined, tax: number): number => tax * (ebit === undefined ? interest : Math.max(0, Math.min(interest, ebit)));
/** What interest does to the tax bill in one year. */
interface TaxYear { interest: number; shield: number; line: Pick<FlowYear, 'ebit' | 'ebitda'> | null }
/** Every forecast year, and then the year after, which stands for all the later ones. */
function taxYears(i: WithDebt, debts: readonly DebtYear[], lines: Lines, tax: number): TaxYear[] {
  const end = last(lines), line = end && { ebit: end.ebit * (1 + i.growth), ebitda: end.ebitda * (1 + i.growth) }, interest = last(debts).closing * i.interestRate;
  return [...debts.map((d, k): TaxYear => ({ interest: d.interest, shield: d.shield, line: lines[k] })), { interest, shield: saved(interest, line?.ebit, tax), line }];
}
/** Interest saves less than its share of the tax, because there was less tax to pay than that. */
const falls = (y: TaxYear, tax: number): boolean => y.shield < y.interest * tax - 1e-9;
/** "year 2", "years 1 and 3", "years 1 to 4 and the years after the forecast". Counted from zero, and the last one is the year after. */
function yearsSaid(ks: readonly number[], count: number): string {
  if (ks.length === count) return 'every year';
  const inside = ks.filter((k) => k < count - 1).map((k) => k + 1), run = inside.length > 2 && last(inside) - inside[0] === inside.length - 1;
  return list([...(inside.length ? [`${inside.length === 1 ? 'year' : 'years'} ${run ? `${inside[0]} to ${last(inside)}` : list(inside.map(String))}`] : []), ...(ks.includes(count - 1) ? ['the years after the forecast'] : [])]);
}
/** What has to be said when interest saves less than its share of the tax, or would in real life. The limit in the law only costs something where it is below the profit too. */
function shieldNote(all: readonly TaxYear[], tax: number, named = true): string {
  const short = all.flatMap((y, k) => (falls(y, tax) ? [k] : [])), over = all.some((y) => y.line !== null && y.shield > 0 && Math.min(y.interest, y.line.ebit) > 0.3 * y.line.ebitda);
  return `${named && short.length ? ` In ${yearsSaid(short, all.length)} profit is smaller than interest, so interest saves only the tax there was to pay.` : ''}${over ? ' In at least one year interest is above 30% of EBITDA. US law lets a large company deduct only about that much, so the real saving would be smaller.' : ''}`;
}
function debtYears(i: WithDebt, lines: Lines): DebtYear[] {
  need(i.debt.length > 0 && allFinite(...i.debt) && i.debt.every((d) => d >= 0), 'Give the debt today, and at the end of each year if it changes.');
  need(i.interestRate >= 0 && i.interestRate < 1, 'An interest rate runs from 0% to under 100%.');
  const tax = taxOf(i);
  return lines.map((l, k) => { const opening = at(i.debt, k), closing = at(i.debt, k + 1), interest = opening * i.interestRate; return { year: k + 1, opening, closing, interest, shield: saved(interest, l?.ebit, tax), borrowed: closing - opening }; });
}

export interface LeveredInput extends WithDebt { costOfEquity: number }
export interface LeveredYear extends DebtYear { unlevered: number; /** What is left for shareholders: free cash flow, less interest after tax, plus new borrowing. */ flow: number; t: number; factor: number; present: number }
export interface LeveredResult { years: LeveredYear[]; forecastPresent: number; terminal: { flow: number; value: number; present: number }; equity: number; price: number | null; steps: Working[] }

/**
 * Values the cash that reaches shareholders, at the cost of equity, with no bridge for the debt because lenders have already been paid.
 * After the forecast, debt grows as fast as the business does.
 */
export function leveredDcf(i: LeveredInput): LeveredResult {
  const { flows, lines } = read(i.forecast), { costOfEquity: ke, growth: g, mid = false } = i, slots = calendar(flows.length, mid, 1), debts = debtYears(i, lines), tax = taxOf(i), taxed = taxYears(i, debts, lines, tax), after = last(taxed);
  checkRate(ke);
  checkGrowth(g, ke);
  const years = slots.map((s, k): LeveredYear => { const d = debts[k], factor = 1 / growthFactor(ke, s.t), flow = flows[k] - d.interest + d.shield + d.borrowed; return { ...d, unlevered: flows[k], flow, t: s.t, factor, present: flow * factor }; });
  const owed = last(debts).closing, next = last(flows) * (1 + g) - (after.interest - after.shield) + g * owed, value = next / (ke - g), present = value * last(years).factor, forecastPresent = sum(years.map((y) => y.present));
  const rest = i.claims ?? {}, ours = forecastPresent + present, { equity, price } = land(ours, rest, i.stack), shown = claimWords(rest, i.stack, price), bond = shown !== claimWords(rest), lent = i.debt.some((d) => d > 0);
  return { years, forecastPresent, terminal: { flow: next, value, present }, equity, price, steps: [
    work('Cash to shareholders', forecastPresent, 'usdm', lent ? `Start each year from free cash flow. Take off interest after tax and add what was borrowed, less what was repaid.${shieldNote(taxed, tax)} Discount at the ${pct(ke)} cost of equity.` : `There is no debt, so all of the free cash flow is for shareholders. Discount it at the ${pct(ke)} cost of equity.`, years.length <= 6 ? `${plus(years.map((y) => y.present))}${years.length > 1 ? ` = ${$(forecastPresent)}` : ''}` : undefined),
    work('Terminal value', value, 'usdm', Math.abs(next) < 0.0005 ? 'The year after, nothing reaches shareholders, and it stays that way.' : `The year after, ${next < 0 ? `shareholders have to put in ${$(-next)}, and that` : `${$(next)} reaches shareholders, and it`} ${pace(g)} from there.${owed ? ' Debt moves with it.' : ''}${next < 0 ? ' Shareholders cannot go on putting in cash forever, so this says little about the later years. Forecast further out, until cash reaches them.' : ''}`, `${$(next)} / ${under(ke, g)} = ${$(value)}`),
    work('Its value today', present, 'usdm', 'Bring it back to today with the last year’s factor.', `${$(value)} / ${root(ke, last(years).t)} = ${$(present)}`),
    work('Equity value', equity, 'usdm', (!shown ? `Add the two parts. ${lent ? 'Lenders have already been paid out of the cash flows, so no debt comes off.' : 'There is no debt, so nothing comes off.'}` : `Add the two parts, then the items that never went through the cash flows.${bond ? ' The convertible bond is one of them, because nobody would convert it at this price.' : ''}${!lent ? '' : bond ? ' The other lenders have already been paid, so their debt does not come off.' : ' Lenders have already been paid, so no debt comes off.'}`) + belowZero(equity, rest, i.stack, price), `${$(forecastPresent)} ${present < 0 ? '-' : '+'} ${$(Math.abs(present))}${shown ? ` ${shown}` : ''} = ${$(equity)}`),
    ...(i.stack ? [shareStep(equity, price!, i.stack)] : []),
  ] };
}

// ------------------------------------------------------------------------------------------------ the tax savings on their own

export interface ApvInput extends WithDebt {
  /** What shareholders would want if there were no debt. */
  unleveredCost: number;
  /** What the tax savings are discounted at. The interest rate unless you say, because they are about as safe as the debt is. Use the unlevered cost when debt rises and falls with the value of the business. */
  shieldRate?: number;
  /** How fast debt grows after the forecast. It stays level unless you say. */
  debtGrowth?: number;
  /** The chance that the debt brings the company down, and what that would destroy. */
  distress?: { chance: number; cost: number };
}
export interface ShieldYear extends DebtYear { t: number; factor: number; present: number }
export interface ApvResult { unlevered: DcfValue; shields: ShieldYear[]; /** Savings after the forecast, today. */ shieldAfter: number; shieldValue: number; distress: number; ev: number; equity: number; price: number | null; steps: Working[] }

/** Whether debt grows as fast as the business does, through the forecast and after it. Plain cash flows stand in for revenue where there is none. */
function keepsPace({ forecast, growth }: ApvInput, debts: readonly DebtYear[], years: readonly DcfYear[], debtGrowth: number): boolean {
  const owed = [debts[0].opening, ...debts.map((d) => d.closing)], size = [isDrivers(forecast) ? forecast.revenue : NaN, ...years.map((y) => y.lines?.revenue ?? y.flow)];
  return Math.abs(debtGrowth - growth) < 1e-9 && debts.every((_, k) => { const paced = (owed[k] * size[k + 1]) / size[k]; return Number.isNaN(size[k]) || Math.abs(owed[k + 1] - paced) <= 0.005 * Math.abs(paced); });
}
/** Adjusted present value: the business as if it had no debt, plus the tax that debt saves, less the harm it might do. */
export function apv(i: ApvInput): ApvResult {
  const { unleveredCost: ru, interestRate, shieldRate = interestRate, debtGrowth = 0, distress, claims = {} } = i, unlevered = valueDcf({ forecast: i.forecast, rate: ru, mid: i.mid, terminal: { growth: i.growth } });
  const { years } = unlevered, lines = years.map((y) => y.lines), tax = taxOf(i), debts = debtYears(i, lines), end = last(debts), saves = tax > 0 && interestRate > 0 && i.debt.some((d) => d > 0);
  need(!saves || shieldRate > 0, 'The tax savings need a discount rate above zero.');
  need(!saves || (debtGrowth > -1 && !outgrows(debtGrowth, shieldRate)), `Debt that grows ${pct(debtGrowth)} forever needs a rate above that to value its tax savings, and ${pct(shieldRate)} is not.`);
  need(!distress || (distress.chance >= 0 && distress.chance <= 1 && distress.cost >= 0), 'Trouble needs a chance between 0% and 100% and a cost of zero or more.');
  const shields = debts.map((d, k): ShieldYear => { const { t } = years[k], factor = 1 / growthFactor(shieldRate, t); return { ...d, t, factor, present: d.shield * factor }; });
  const taxed = taxYears(i, debts, lines, tax), after = last(taxed), shieldAfter = saves ? (after.shield / (shieldRate - debtGrowth)) * last(shields).factor : 0, shieldValue = sum(shields.map((s) => s.present)) + shieldAfter, harm = distress ? distress.chance * distress.cost : 0;
  const ev = unlevered.ev + shieldValue - harm, all: Claims = { ...claims, debt: at(i.debt, 0) }, { equity, price } = land(ev, all, i.stack), shown = claimWords(all, i.stack, price);
  // How the savings behave: like the debt while profit covers the interest, and like the profit where it never does.
  const short = taxed.filter((y) => falls(y, tax)).length, never = short === (after.interest ? taxed.length : debts.length), like = (x: number, y: number) => Math.abs(x - y) < 1e-9;
  const why = never ? (like(shieldRate, ru) ? ', because they rise and fall with the profit' : `. They rise and fall with the profit, so the ${pct(ru)} for the business would suit them better`)
    : i.shieldRate !== undefined && like(i.shieldRate, ru) ? (keepsPace(i, debts, years, debtGrowth) ? ', because the debt moves with the business' : ', as if they were as risky as the business')
    : like(shieldRate, interestRate) && !short ? ', because they are about as safe as the debt' : '';
  const idle = taxed.every((y) => !y.shield), rule = never ? 'Interest is deductible, but in every year here it is larger than the profit. So it saves only the tax there was to pay.' : short ? `Interest is deductible, so in a year with enough profit it saves ${pct(tax)} of itself in tax.` : `Interest is deductible, so it saves ${pct(tax)} of itself in tax every year.`;
  return { unlevered, shields, shieldAfter, shieldValue, distress: harm, ev, equity, price, steps: [
    work('With no debt', unlevered.ev, 'usdm', `Value the business as if it had no debt, at the ${pct(ru)} its owners would want then.`, `${$(unlevered.forecastPresent)} ${unlevered.terminalPresent < 0 ? '-' : '+'} ${$(Math.abs(unlevered.terminalPresent))} = ${$(unlevered.ev)}`),
    work('Tax savings', shieldValue, 'usdm', !saves ? (i.debt.some((d) => d > 0) ? 'Interest saves no tax here.' : 'There is no debt, so there is no interest and no tax to save.')
      : idle ? 'Interest is deductible, but there is no profit in any year with debt, so there is no tax to save.'
      : `${rule}${shieldNote(taxed, tax, !never)}${end.closing ? ` After the forecast the debt ${pace(debtGrowth)}.` : ''} Discount those savings at ${pct(shieldRate)}${why}.`, saves && !idle ? `${$(sum(shields.map((s) => s.present)))} + ${$(shieldAfter)} = ${$(shieldValue)}` : undefined),
    ...(distress ? [work('Risk of trouble', -harm, 'usdm', `${A(pct(distress.chance))} chance of losing ${$(distress.cost)} costs ${$(harm)} today.`, `${pct(distress.chance)} * ${$(distress.cost)} = ${$(harm)}`)] : []),
    work('Enterprise value', ev, 'usdm', `Add ${distress ? 'the first two and take off the third' : 'the two together'}.`, `${$(unlevered.ev)} + ${$(shieldValue)}${distress ? ` - ${$(harm)}` : ''} = ${$(ev)}`),
    work('Equity value', equity, 'usdm', i.debt[0] && shown === claimWords({ debt: i.debt[0] }) ? `Now the debt comes off.${belowZero(equity, all, i.stack, price)}` : downSay(equity, all, i.stack, price), shown ? `${$(ev)} ${shown} = ${$(equity)}` : undefined),
    ...(i.stack ? [shareStep(equity, price!, i.stack)] : []),
  ] };
}
