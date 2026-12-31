/** Discounting: a table of cash flows, mid-year and part-year timing, NPV and IRR, and present values that should take a few seconds. */
import { roundTo, sum } from '~/core/num';
import type { Rng } from '~/core/rng';
import { valueDcf } from '~/finance/dcf';
import { annuity, discountTable, futureValue, growthFactor, irr, npv, perpetuity, presentValue } from '~/finance/tvm';
import { companyName, drill, fact, facts, spare, solution, step, trap, type Drill, type Step, type Trap } from '~/drills/kit';
import { $, addsUp, ask, blank, draw, even, num, pct, plus, whole } from './_kit';

const WORD = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const span = (n: number): string => `${WORD[n]} year${n === 1 ? '' : 's'}`;
const near = (x: number): string => $(Math.round(x));
const one = (x: number): string => $(roundTo(x, 1));
const cents = (x: number): string => $(roundTo(x, 2));
/** Not halfway between two tenths, where rounding could go either way. */
const clear = (...xs: number[]): boolean => xs.every((x) => Math.abs((Math.abs(x * 10) % 1) - 0.5) > 0.05);
const f3 = (x: number): string => num(roundTo(x, 3), 3);
const presentTraps = (flow: number, rate: number, t: number): (Trap | false)[] => [
  trap(flow, 'That is the cash itself. It has to come back to today.'), trap(flow * growthFactor(rate, t), 'You multiplied by 1 plus the rate. That takes money forward. To bring it back, divide.'),
  t === 1 && trap(flow * (1 - rate), `You took ${pct(rate)} off. Dividing by ${num(1 + rate)} is not the same: ask what grows to ${$(flow)} at ${pct(rate)}.`),
  t > 1 && trap(flow / (1 + rate), `You went back one year. This cash is ${num(t)} years away.`), t > 1 && trap(flow * (1 - rate * t), `You took ${pct(rate)} off once for each year. Each year’s cut comes off what is left, so divide by 1 plus the rate once a year.`),
];
const factorTraps = (rate: number, t: number): (Trap | false)[] => [
  trap(growthFactor(rate, t), 'That is what a dollar grows to. A dollar later is worth less than a dollar today, so take one over it.'), trap(1 - rate * t, `You took ${pct(rate)} off once for each year. Divide by 1 plus the rate once a year.`),
  spare(1 / growthFactor(rate, t + 1), 'That is one year too many.'),
];

// ------------------------------------------------------------------------------------------------ quick rounds

interface Quick { ask: string; answer: number; unit: 'usdm' | 'pct' | 'num'; how: string; math: string }
type Round = { about: string; rule: string; make: (r: Rng) => Quick };
const RATES = [0.05, 0.08, 0.1, 0.12];
const ROUNDS: Record<1 | 2, Round[]> = {
  1: [
    { about: 'what a payment is worth when it comes every year, forever', rule: 'A payment forever is worth the payment over the rate.', make: (r) => { const rate = r.pick([0.04, 0.05, 0.08, 0.1, 0.12]), pays = r.step(2, 24, 1), v = perpetuity(pays, rate); return { ask: `${$(pays)} a year forever, at ${pct(rate)}`, answer: v, unit: 'usdm', how: 'Divide the payment by the rate.', math: `${$(pays)} / ${pct(rate)} = ${$(v)}` }; } },
    { about: 'what cash in one or two years is worth today', rule: 'Going back, divide by 1 plus the rate, once for each year.', make: (r) => { const rate = r.pick([0.1, 0.2, 0.25]), t = r.int(1, 2), v = r.step(20, 400, 20), later = futureValue(v, rate, t); return { ask: `${$(later)} in ${span(t)}, at ${pct(rate)}`, answer: v, unit: 'usdm', how: `Divide by ${num(1 + rate)} ${t === 1 ? 'once' : 'twice'}.`, math: `${$(later)} / ${num(1 + rate)}${t === 1 ? '' : '^2'} = ${$(v)}` }; } },
    { about: 'what money today grows to', rule: 'Going forward, multiply by 1 plus the rate, once for each year.', make: (r) => { const rate = r.pick([0.05, 0.1, 0.2]), t = r.int(1, 2), now = r.step(20, 600, 20), v = futureValue(now, rate, t); return { ask: `${$(now)} today, after ${span(t)} at ${pct(rate)}`, answer: v, unit: 'usdm', how: `Multiply by ${num(1 + rate)} ${t === 1 ? 'once' : 'twice'}.`, math: `${$(now)} * ${num(1 + rate)}${t === 1 ? '' : '^2'} = ${$(v)}` }; } },
  ],
  2: [
    { about: 'cash that starts next year and then grows forever', rule: 'Next year’s payment, over the rate less the growth.', make: (r) => { const rate = r.pick([0.07, 0.08, 0.09, 0.1, 0.12]), g = r.pick([0.02, 0.03, 0.04]), pays = r.step(2, 40, 1), v = perpetuity(pays, rate, { growth: g }); return { ask: `${$(pays)} next year, growing ${pct(g)} forever, at ${pct(rate)}`, answer: v, unit: 'usdm', how: 'Divide by the rate less the growth.', math: `${$(pays)} / (${pct(rate)} - ${pct(g)}) = ${$(v)}` }; } },
    { about: 'the return in a price', rule: 'A payment forever, over its price, is the return.', make: (r) => { const rate = r.pick([0.04, 0.05, 0.06, 0.08, 0.1, 0.12]), price = r.step(50, 500, 25), pays = price * rate; return { ask: `Costs ${$(price)} and pays ${$(pays)} a year forever. The return`, answer: rate, unit: 'pct', how: 'Divide the payment by the price.', math: `${$(pays)} / ${$(price)} = ${pct(rate)}` }; } },
    { about: 'payments forever, with the first one today', rule: 'The payment over the rate, plus the one that comes today.', make: (r) => { const rate = r.pick(RATES), pays = r.step(2, 20, 1), v = perpetuity(pays, rate, { due: true }); return { ask: `${$(pays)} a year forever, first one today, at ${pct(rate)}`, answer: v, unit: 'usdm', how: 'The formula starts in a year. Add the payment that comes today.', math: `${$(pays)} / ${pct(rate)} + ${$(pays)} = ${$(v)}` }; } },
    { about: 'the growth that a price needs', rule: 'The return you want, less what the payment gives you.', make: (r) => { const rate = r.pick([0.07, 0.08, 0.09, 0.1, 0.12]), g = r.pick([0.01, 0.02, 0.03, 0.04]), price = r.step(100, 600, 50), pays = price * (rate - g); return { ask: `Costs ${$(price)}, pays ${$(pays)} next year, and you want ${pct(rate)}. Growth needed`, answer: g, unit: 'pct', how: 'The payment gives part of the return. Growth has to give the rest.', math: `${pct(rate)} - ${$(pays)} / ${$(price)} = ${pct(g)}` }; } },
  ],
};

// ------------------------------------------------------------------------------------------------ offers to put in order

interface Offer { text: string; face: number; value: number; math: string }
/** Something to be paid later that is worth about `aim` today. */
const OFFERS: ((r: Rng, rate: number, aim: number) => Offer)[] = [
  (_, __, aim) => { const x = Math.round(aim); return { text: `${$(x)} today`, face: x, value: x, math: '' }; },
  ...[1, 2, 3, 5].map((t) => (_: Rng, rate: number, aim: number): Offer => { const x = Math.round(futureValue(aim, rate, t)), v = presentValue(x, rate, t); return { text: `${$(x)} in ${span(t)}`, face: x, value: v, math: `${$(x)} / ${num(1 + rate)}${t > 1 ? `^${t}` : ''} = ${one(v)}` }; }),
  (_, rate, aim) => { const x = Math.round(aim * rate * 2) / 2, v = perpetuity(x, rate); return { text: `${$(x)} a year forever, starting in a year`, face: x, value: v, math: `${$(x)} / ${pct(rate)} = ${one(v)}` }; },
  (r, rate, aim) => { const g = r.pick([0.02, 0.03]), x = Math.round(aim * (rate - g) * 2) / 2, v = perpetuity(x, rate, { growth: g }); return { text: `${$(x)} next year, growing ${pct(g)} a year forever`, face: x, value: v, math: `${$(x)} / (${pct(rate)} - ${pct(g)}) = ${one(v)}` }; },
  (r, rate, aim) => { const n = r.pick([3, 5, 10]), x = Math.round(aim / annuity(1, rate, n)), v = annuity(x, rate, n); return { text: `${$(x)} a year for ${span(n)}, starting in a year`, face: x * n, value: v, math: `${$(x)} * (1 - 1 / ${num(1 + rate)}^${n}) / ${pct(rate)} = ${one(v)}` }; },
];

export const drills: Drill[] = [
  drill('dcf.discount/table', 'Bring each year back to today', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), n = level === 3 ? 3 : 4;
    const priced = (c: { flows: number[]; rate: number; way: 'growth' | 'multiple'; g: number; multiple: number; ebitda: number }) => { const v = valueDcf({ forecast: c.flows, rate: c.rate, mid: level === 3, terminal: c.way === 'growth' ? { growth: c.g } : { multiple: c.multiple, metric: c.ebitda } }); return { v, end: (c.way === 'growth' ? v.byGrowth : v.byMultiple)! }; };
    const c = draw(rng, (r) => { const first = r.step(40, 300, 10), pace = r.pick([0.04, 0.06, 0.08, 0.1, 0.12]); return { rate: r.pick([0.08, 0.09, 0.1, 0.11, 0.12]), g: r.pick([0.02, 0.03]), flows: Array.from({ length: n }, (_, k) => Math.round((first * growthFactor(pace, k)) / 5) * 5), way: r.pick(['growth', 'multiple'] as const), ebitda: r.step(80, 600, 10), multiple: r.step(7, 13, 0.5) }; }, (c) => { const end = c.flows[n - 1], grown = (end * (1 + c.g)) / (c.rate - c.g), sold = c.ebitda * c.multiple; return new Set(c.flows).size === n && whole(grown, sold) && end / c.ebitda > 0.4 && end / c.ebitda < 0.65 && sold / grown > 0.8 && sold / grown < 1.3 && [priced(c)].every(({ v, end }) => { const parts = [...v.years.map((y) => y.present), ...(level === 1 ? [] : [end.present])]; return addsUp(1, sum(parts), ...parts); }); });
    const given = (x: number, decimals = 0) => ({ given: x, unit: 'usdm' as const, decimals });
    if (level === 1) {
      const t = discountTable(c.rate, [0, ...c.flows]), rows = t.rows.slice(1);
      return {
        kind: 'grid', prompt: rng.pick([`Here are the next four years of free cash flow at ${name}. WACC is ${pct(c.rate)}, and cash comes in at the end of each year. What are they worth today?`, `Bring four years of free cash flow at ${name} back to today. WACC is ${pct(c.rate)}. The factor is what $1 in that year is worth now.`]),
        head: ['', 'Cash flow', 'Factor', 'Worth today'],
        rows: [...rows.map((x, k) => ({ label: `Year ${k + 1}`, cells: [given(x.flow), { given: roundTo(x.factor, 3), unit: 'num' as const, decimals: 3 }, ask(x.value, 'usdm', { decimals: 1, traps: [trap(x.flow, 'That is the cash itself. Multiply it by the factor.'), trap(x.flow / x.factor, 'You divided by the factor. It says what a dollar in that year is worth today, so multiply.')] })] })), { label: 'All four', cells: ['', '', ask(t.total, 'usdm', { decimals: 1, traps: [trap(sum(c.flows), 'You added the cash itself. Add what each year is worth today.')] })], total: true }],
        hints: [`A factor of ${f3(rows[0].factor)} says that $1 in a year is worth about ${Math.round(rows[0].factor * 100)} cents today.`, 'Multiply across. Then add up the last column.'],
        solution: solution(`${one(t.total)}.`, [...rows.map((x, k) => step(k === 0 ? 'Multiply each year’s cash by its factor.' : `Year ${WORD[k + 1]}.`, `${$(x.flow)} * ${f3(x.factor)} = ${one(x.value)}`)), step('Add them up.', `${plus(rows.map((x) => roundTo(x.value, 1)), one)} = ${one(t.total)}`)], 'Cash later is worth less than cash now. The factor says how much less.', `Each year’s cash gets multiplied by its factor, and the factor falls because we wait longer. ${near(sum(c.flows))} over four years comes to ${near(t.total)} today.`),
        seconds: 80,
      };
    }
    const tv = c.way === 'growth' ? perpetuity(c.flows[n - 1] * (1 + c.g), c.rate, { growth: c.g }) : c.ebitda * c.multiple, mid = level === 3, { v, end } = priced(c), half = 1 / growthFactor(c.rate, 0.5);
    const lines = [...v.years.map((y) => ({ label: `Year ${y.year}`, flow: y.flow, t: y.t, factor: y.factor, present: y.present, last: false })), { label: mid ? 'Terminal value' : `Terminal value, end of year ${n}`, flow: tv, t: end.t, factor: end.factor, present: end.present, last: true }];
    const factor = (x: (typeof lines)[number]) => ask(x.factor, 'num', { decimals: 3, traps: [...factorTraps(c.rate, x.t), x.last && trap(1 / growthFactor(c.rate, n + 1), `A terminal value stands at the end of year ${n}, so it gets the factor of year ${n}.`)] }), present = (x: (typeof lines)[number]) => ask(x.present, 'usdm', { decimals: 1, traps: [...presentTraps(x.flow, c.rate, x.t), mid && trap(x.present * half, 'You went back half a year too far.')] });
    const total = ask(v.ev, 'usdm', { decimals: 1, traps: [trap(sum(c.flows) + tv, 'You added the cash itself. Add what each line is worth today.'), trap(v.forecastPresent, 'You left out the terminal value.')] });
    const from = c.way === 'growth' ? 'the growth formula' : 'an exit multiple';
    return {
      kind: 'grid', prompt: mid ? `Finish the DCF of ${name}. Cash comes in evenly through each year, so it counts from the middle of the year. The terminal value comes from ${from}. WACC is ${pct(c.rate)}. How many years away is each line, and what is it all worth?` : rng.pick([`Work out the factors and finish the DCF of ${name}. WACC is ${pct(c.rate)}, and cash comes in at the end of each year.`, `Nobody has filled in the factors in the DCF of ${name}. WACC is ${pct(c.rate)}, and every cash flow comes at the end of its year. What is the company worth?`]),
      head: ['', mid ? 'Years away' : 'Factor', 'Worth today'],
      rows: [...lines.map((x) => ({ label: `${x.label}, ${$(x.flow)}`, cells: [mid ? ask(x.t, 'num', { decimals: 1, traps: [x.last ? trap(c.way === 'growth' ? n : n - 0.5, c.way === 'growth' ? 'The formula starts from cash that comes mid-year too, so its answer stands half a year earlier.' : 'A sale happens at the end of the last year. Mid-year does not move it.') : trap(x.t + 0.5, 'That is the end of the year. Count to the middle.'), !x.last && trap(x.t + 1, 'Mid-year cash comes sooner than year-end cash. The first year is half a year away.')] }) : factor(x), present(x)] })), { label: 'Enterprise value', cells: ['', total], total: true }],
      hints: [mid ? 'The first year’s cash is half a year away. The next one is a year after that.' : `One over 1 plus the rate, once for each year. For year one that is 1 over ${num(1 + c.rate)}.`, mid ? (c.way === 'growth' ? `The growth formula carries on with mid-year cash, so its answer stands ${num(end.t)} years away.` : `A sale happens at the end of year ${n}, so an exit multiple goes back the full ${WORD[n]} years.`) : `The terminal value stands at the end of year ${n}, so it gets the same factor as year ${n}.`],
      solution: solution(`${near(v.ev)}.`, [
        step(mid ? 'Count the years to the middle of each year, and divide by 1 plus the rate that many times.' : 'Divide 1 by 1 plus the rate, once for each year.', v.years.map((y) => `1 / ${num(1 + c.rate)}^${num(y.t, 1)} = ${f3(y.factor)}`).join(', ')),
        step(mid ? (c.way === 'growth' ? `The terminal value comes from a formula that starts with mid-year cash, so it stands at ${num(end.t)} years.` : `The terminal value is a sale on the last day of year ${WORD[n]}, so it stands at ${num(end.t)} years.`) : `The terminal value is worth that much at the end of year ${WORD[n]}, so it gets the factor of year ${WORD[n]}.`, mid ? `1 / ${num(1 + c.rate)}^${num(end.t, 1)} = ${f3(end.factor)}` : undefined),
        step('Multiply each line by its factor.', lines.map((x) => `${$(x.flow)} * ${f3(x.factor)} = ${one(x.present)}`).join(', ')), step('Add them up.', `${plus(lines.map((x) => roundTo(x.present, 1)), one)} = ${one(v.ev)}`),
      ], mid ? 'Mid-year: 0.5, 1.5, 2.5. A terminal value from growth stands half a year before the end, and one from a multiple stands at the end.' : 'A terminal value gets the factor of the last forecast year.', mid ? `The cash counts from the middle of each year: 0.5, 1.5 and 2.5 years. The terminal value comes from ${from}, so it goes back ${num(end.t)} years. Together that is ${near(v.ev)}.` : `I discount four years of cash and a terminal value that stands at the end of year four. The forecast is worth ${near(v.forecastPresent)} today and the terminal value ${near(end.present)}, so the company is worth ${near(v.ev)}.`),
      seconds: mid ? 200 : 150,
    };
  }),

  drill('dcf.discount/mid-year', 'Mid-year, and a short first year', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const c = draw(rng, (r) => ({ first: r.step(200, 1500, 10), tv: r.step(400, 4000, 10), rate: r.pick([0.08, 0.09, 0.1, 0.11, 0.12]), way: r.pick(['growth', 'multiple'] as const) }), (c) => { const half = growthFactor(c.rate, 0.5), later = c.tv * (c.way === 'growth' ? half : 1); return c.tv / (c.tv + c.first) > 0.55 && c.tv / (c.tv + c.first) < 0.8 && addsUp(0, c.first * half + later, c.first * half, later); }), up = growthFactor(c.rate, 0.5), first = c.first * up, tv = c.way === 'growth' ? c.tv * up : c.tv, was = c.first + c.tv, now = first + tv;
      return {
        kind: 'number', prompt: rng.pick([`Your DCF of ${name} discounts every cash flow from the end of its year. The cash really comes in all year long, so you switch to mid-year. The terminal value comes from ${c.way === 'growth' ? 'the growth formula' : 'an exit multiple'}, and WACC is ${pct(c.rate)}. What do you get?`, `“Put the model for ${name} on mid-year discounting.” WACC is ${pct(c.rate)}, and the terminal value comes from ${c.way === 'growth' ? 'the growth formula' : 'an exit multiple'}. What happens to each part?`]),
        show: [facts([fact('Forecast years, worth today', c.first, 'usdm', 0), fact('Terminal value, worth today', c.tv, 'usdm', 0), fact('Enterprise value', was, 'usdm', 0)], 'Discounted from year end')],
        fields: [
          blank('first', 'Forecast years, mid-year', first, 'usdm', { decimals: 0, traps: [trap(c.first / up, 'You made it smaller. Cash that comes sooner is worth more.'), trap(c.first * (1 + c.rate), 'You moved the cash by a full year. It moves by half a year.'), trap(c.first, 'Every forecast year comes half a year sooner, so this has to change.')] }),
          blank('tv', 'Terminal value, mid-year', tv, 'usdm', { decimals: 0, traps: [c.way === 'growth' ? trap(c.tv, 'The growth formula rests on cash that comes mid-year too. So it also moves by half a year.') : trap(c.tv * up, 'An exit multiple is a sale at the end of the last year. That date does not move.')] }),
          blank('ev', 'Enterprise value, mid-year', now, 'usdm', { decimals: 0, traps: [trap(was, 'That is the old value.'), c.way === 'growth' ? trap(first + c.tv, 'The terminal value moves too, because it comes from the growth formula.') : trap(was * up, 'You moved the terminal value too. With an exit multiple it stays.')] }),
        ],
        hints: ['Cash that comes half a year sooner is worth half a year’s return more.', `Half a year at ${pct(c.rate)} is a factor of ${num(roundTo(up, 4), 4)}. ${c.way === 'growth' ? 'Ask when the cash behind the terminal value comes in.' : 'Ask when the buyer in your exit multiple pays.'}`],
        solution: solution(`${near(now)}, up ${pct(roundTo(now / was - 1, 3))}.`, [
          step('Half a year at this rate.', `(1 + ${pct(c.rate)})^0.5 = ${num(roundTo(up, 4), 4)}`), step('Every forecast year comes half a year sooner.', `${$(c.first)} * ${num(roundTo(up, 4), 4)} = ${near(first)}`),
          c.way === 'growth' ? step('The growth formula carries on with the same mid-year cash, so it moves as well.', `${$(c.tv)} * ${num(roundTo(up, 4), 4)} = ${near(tv)}`) : step(`An exit multiple is a sale on the last day of the forecast. That day stays where it is, and so does the ${$(c.tv)}.`), step('Add them up.', `${near(first)} + ${near(tv)} = ${near(now)}`),
        ], 'Mid-year moves the forecast by half a year. It moves a terminal value from growth too, and leaves one from a multiple alone.', c.way === 'growth' ? `Everything moves up by half a year’s return, about ${pct(roundTo(up - 1, 3))}. That includes the terminal value, because the growth formula rests on cash that also comes mid-year. So I get ${near(now)}.` : `Only the forecast years move, by about ${pct(roundTo(up - 1, 3))}. The terminal value is a sale at the end of the last year, so it stays. The total goes up ${pct(roundTo(now / was - 1, 3))}, to ${near(now)}.`),
        seconds: 90,
      };
    }
    const c = draw(rng, (r) => ({ day: r.pick([['March 31', 0.75], ['June 30', 0.5], ['September 30', 0.25]] as const), now: r.step(40, 400, 20), next: r.step(40, 480, 20), rate: r.pick([0.08, 0.09, 0.1, 0.11, 0.12]) }), (c) => { const left = c.day[1], parts = [presentValue(c.now * left, c.rate, left / 2), presentValue(c.next, c.rate, left + 0.5)]; return c.next / c.now > 1.02 && c.next / c.now < 1.3 && addsUp(1, sum(parts), ...parts); }), [day, left] = c.day, part = left === 0.75 ? 'three quarters' : left === 0.5 ? 'half' : 'a quarter', Part = part[0].toUpperCase() + part.slice(1), v = valueDcf({ forecast: [c.now, c.next], rate: c.rate, mid: true, stub: left, terminal: { multiple: 0, metric: 1 } }), [a, b] = v.years;
    return {
      kind: 'number', prompt: `Today is ${day}. ${name} closes its year on December 31. It will make ${$(c.now)} of free cash flow in this whole year and ${$(c.next)} in the next one, evenly from day to day. WACC is ${pct(c.rate)}. A buyer gets the cash from today on. What are the two years worth to them, with mid-year discounting?`,
      fields: [
        blank('counted', 'Cash of this year that still counts', a.counted, 'usdm', { decimals: 0, traps: [trap(c.now, 'Part of that has come in already, and the seller had it. Take what is still ahead.'), trap(c.now * (1 - left), 'That is the part that has gone by.')] }),
        blank('t1', 'Years from today to the middle of it', a.t, 'num', { decimals: 3, traps: [trap(left, 'That is the end of this year. Go to the middle of the time that is left.'), trap(0.5, 'That is the middle of a full year. Only part of the year is left.')] }),
        blank('t2', 'Years from today to the middle of next year', b.t, 'num', { decimals: 2, traps: [trap(1.5, 'That counts this year as a full one. Only part of it is left.'), trap(left + 1, 'That is the end of next year. Go to the middle.'), trap(a.t + 1, `You went one year on from the first one. Count from today: ${num(left)} to the end of this year, then half a year.`)] }),
        blank('worth', 'Both, worth today', v.ev, 'usdm', { decimals: 1, traps: [trap(presentValue(c.now, c.rate, 0.5) + presentValue(c.next, c.rate, 1.5), 'You counted this year in full, as if today were January 1.'), trap(a.counted + b.counted, 'That is the cash itself. Bring it back to today.'), trap(presentValue(a.counted, c.rate, left) + presentValue(c.next, c.rate, left + 1), 'You discounted from the end of each year. The question asks for the middle.')] }),
      ],
      hints: [`From ${day} to December 31 is ${num(left)} of a year.`, `The cash that is left this year comes, on average, halfway through that: ${num(a.t, 3)} years from now. Next year starts in ${num(left)} years, and its middle is half a year later.`],
      solution: solution(`${one(v.ev)}.`, [step(`${Part} of the year is left, and so is ${part} of its cash.`, `${$(c.now)} * ${num(left)} = ${$(a.counted)}`), step('On average it comes halfway through the time that is left.', `${num(left)} / 2 = ${num(a.t, 3)}`), step('Next year starts when this one ends. Its middle is half a year after that.', `${num(left)} + 0.5 = ${num(b.t)}`), step('Bring both back.', `${$(a.counted)} / ${num(1 + c.rate)}^${num(a.t, 3)} = ${one(a.present)}, ${$(c.next)} / ${num(1 + c.rate)}^${num(b.t)} = ${one(b.present)}`), step('Add them up.', `${one(a.present)} + ${one(b.present)} = ${one(v.ev)}`)], 'With a short first year, only the cash still to come counts, and every later year moves closer by the time that has gone.', `${Part} of this year is left, so ${$(a.counted)} of its cash counts, ${num(a.t, 3)} years out on average. The middle of next year is ${b.t === 1 ? 'one year' : `${num(b.t)} years`} away. Together they are worth ${one(v.ev)} today.`),
      seconds: 130,
    };
  }),

  drill('dcf.discount/npv', 'NPV and IRR of a project', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level < 3) {
      const c = draw(rng, (r) => ({ cost: r.step(40, 500, 20), t: level === 1 ? r.int(1, 2) : r.int(2, 3), own: r.pick([0.05, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25]), want: r.pick([0.06, 0.08, 0.1, 0.12]) }), (c) => even(2, futureValue(c.cost, c.own, c.t)) && Math.abs(c.own - c.want) >= 0.02 && clear(presentValue(futureValue(c.cost, c.own, c.t), c.want, c.t)) && Math.abs(((presentValue(futureValue(c.cost, c.own, c.t), c.want, c.t) * 100) % 1) - 0.5) > 0.01), gets = futureValue(c.cost, c.own, c.t), flows = [-c.cost, ...Array.from({ length: c.t }, (_, k) => (k === c.t - 1 ? gets : 0))], value = npv(c.want, flows), back = presentValue(gets, c.want, c.t), rate = irr(flows)!, yes = value > 0;
      const says = `${name} can put ${$(c.cost)} into a project today and get ${$(gets)} back in ${span(c.t)}`;
      return {
        kind: 'number', prompt: level === 1 ? rng.pick([`${says}. It wants to earn ${pct(c.want)} a year on money at this risk. What is the NPV?`, `“${$(c.cost)} now, ${$(gets)} in ${span(c.t)}. We want ${pct(c.want)}. Is that a good deal for ${name}?” Work out the NPV.`]) : rng.pick([`${says}, with nothing in between. It wants ${pct(c.want)} a year. Work out the IRR and the NPV.`, `A project at ${name} costs ${$(c.cost)} today and pays ${$(gets)} once, after ${span(c.t)}. Money at this risk should earn ${pct(c.want)}. What are its IRR and its NPV?`]),
        fields: [
          level === 1 ? blank('back', 'What comes back, worth today', back, 'usdm', { decimals: 1, traps: presentTraps(gets, c.want, c.t) }) : blank('irr', 'IRR', rate, 'pct', { decimals: 1, traps: [trap(gets / c.cost - 1, `That is the gain over all ${WORD[c.t]} years. IRR is per year.`), trap((gets / c.cost - 1) / c.t, 'You split the gain evenly over the years. The money earns a return on its return, so the rate per year is lower.')] }),
          blank('npv', 'NPV', value, 'usdm', { decimals: 1, traps: [trap(gets - c.cost, 'That is the profit without any waiting. Discount what comes back first.'), trap(back, 'That is what comes back, worth today. Take off what it costs.'), trap(-value, 'You have the sign the wrong way round. It is what comes back, less what goes out.')] }),
        ],
        hints: ['Put both amounts in today’s money.', level === 1 ? `Divide ${$(gets)} by ${num(1 + c.want)}${c.t === 2 ? ' twice' : ''}. Then take off the ${$(c.cost)}.` : `The money grows ${num(roundTo(gets / c.cost, 4), 4)} times in ${span(c.t)}. What does it have to grow by each year?`],
        solution: solution(`${level === 1 ? '' : `An IRR of ${pct(roundTo(rate, 4))} and an `}NPV of ${cents(value)}. ${yes ? 'Do it.' : 'Leave it.'}`.replace(/^NPV/, 'An NPV'), [
          ...(level === 1 ? [] : [step(`IRR is the yearly return that turns one into the other over ${span(c.t)}.`, `(${$(gets)} / ${$(c.cost)})^(1/${c.t}) - 1 = ${pct(roundTo(rate, 4))}`)]), step(`Bring what comes back to today at ${pct(c.want)}.`, `${$(gets)} / ${num(1 + c.want)}${c.t > 1 ? `^${c.t}` : ''} = ${cents(back)}`), step('Take off the cost.', `${cents(back)} - ${$(c.cost)} = ${cents(value)}`),
          step(yes ? `The project is worth more than it costs. It earns ${pct(roundTo(rate, 4))} a year, and ${pct(c.want)} would have been enough.` : `The project is worth less than it costs. It earns ${pct(roundTo(rate, 4))} a year, and the same money can earn ${pct(c.want)} elsewhere.`),
        ], 'When money goes out first and comes back later, [[net present value]] (NPV) is above zero exactly when the [[IRR]] is above the rate you want.', `At ${pct(c.want)}, ${$(gets)} in ${span(c.t)} is worth ${cents(back)} today. It costs ${$(c.cost)}, so the NPV is ${cents(value)}. ${yes ? `I would do it. The project itself earns ${pct(roundTo(rate, 4))} a year.` : `I would leave it. The project earns only ${pct(roundTo(rate, 4))} a year.`}`),
        seconds: level === 1 ? 50 : 75,
      };
    }
    const c = draw(rng, (r) => ({ small: r.step(10, 60, 10), large: r.step(200, 800, 50), fast: r.pick([0.25, 0.3, 0.4, 0.5]), slow: r.pick([0.15, 0.18, 0.2]), want: r.pick([0.08, 0.1, 0.12]) }), (c) => { const at = (x: number, g: number) => (x * (1 + g)) / (1 + c.want) - x; return at(c.large, c.slow) > 1.4 * at(c.small, c.fast) && whole(c.small * c.fast, c.large * c.slow) && clear(at(c.small, c.fast), at(c.large, c.slow)); }), one1 = [-c.small, c.small * (1 + c.fast)], two = [-c.large, c.large * (1 + c.slow)], A = npv(c.want, one1), B = npv(c.want, two);
    return {
      kind: 'number', prompt: `${name} has room for one of two projects. The small one costs ${$(c.small)} and pays ${$(one1[1])} after a year. The large one costs ${$(c.large)} and pays ${$(two[1])} after a year. Both are equally risky, and money at that risk should earn ${pct(c.want)}. Work out the IRR and the NPV of both. Which one would you pick?`,
      fields: [
        blank('irr1', 'IRR, small project', irr(one1)!, 'pct', { decimals: 1, traps: [trap(c.slow, 'That is the large project.')] }), blank('npv1', 'NPV, small project', A, 'usdm', { decimals: 1, traps: [trap(c.small * c.fast, 'That is the profit. Discount what comes back before you take off the cost.')] }),
        blank('irr2', 'IRR, large project', irr(two)!, 'pct', { decimals: 1, traps: [trap(c.fast, 'That is the small project.')] }), blank('npv2', 'NPV, large project', B, 'usdm', { decimals: 1, traps: [trap(c.large * c.slow, 'That is the profit. Discount what comes back before you take off the cost.')] }),
      ],
      hints: ['Over one year, the IRR is the profit over the cost.', `For the NPV, divide what comes back by ${num(1 + c.want)} and take off the cost.`],
      solution: solution(`The large one. It earns a lower rate, but it adds ${cents(B)} and the small one adds ${cents(A)}.`, [
        step('IRR is the profit over the cost, because it is one year.', `(${$(one1[1])} - ${$(c.small)}) / ${$(c.small)} = ${pct(c.fast)}, (${$(two[1])} - ${$(c.large)}) / ${$(c.large)} = ${pct(c.slow)}`), step('NPV of the small one.', `${$(one1[1])} / ${num(1 + c.want)} - ${$(c.small)} = ${cents(A)}`), step('NPV of the large one.', `${$(two[1])} / ${num(1 + c.want)} - ${$(c.large)} = ${cents(B)}`),
        step(`Both earn more than ${pct(c.want)}, and there is only room for one. Dollars decide. ${pct(c.fast)} on ${$(c.small)} is less money than ${pct(c.slow)} on ${$(c.large)}.`),
      ], 'When you can only do one, take the higher NPV. IRR says nothing about how much money is at work.', `The small one has the higher IRR, ${pct(c.fast)} against ${pct(c.slow)}. But the large one adds ${cents(B)} and the small one only ${cents(A)}. Owners can spend dollars and cannot spend a percentage, so I take the large one.`),
      seconds: 120,
    };
  }),

  drill('dcf.discount/order', 'Worth most to least today', [1, 2], (rng, level) => {
    const c = draw(rng, (r) => { const rate = r.pick([0.06, 0.08, 0.1, 0.12, 0.15]), pool = level === 1 ? r.shuffle(OFFERS.slice(0, 5)).slice(0, 4) : [...r.some(OFFERS.slice(0, 5), 2), ...r.shuffle(OFFERS.slice(5))]; return { rate, offers: pool.map((f) => f(r, rate, r.step(80, 150, 5))) }; }, (c) => { const v = c.offers.map((o) => o.value), byFace = [...c.offers].sort((a, b) => b.face - a.face), byValue = [...c.offers].sort((a, b) => b.value - a.value); return v.every((x, i) => v.every((y, j) => i === j || Math.abs(x / y - 1) > 0.05)) && (level === 2 || (byFace[0].face > byFace[1].face && byFace[0] !== byValue[0])); });
    const sorted = [...c.offers].sort((a, b) => b.value - a.value), top = [...c.offers].sort((a, b) => b.face - a.face)[0], endless = c.offers.filter((o) => /forever/.test(o.text)), name = companyName(rng);
    return {
      kind: 'order', prompt: rng.pick([`${name} may pay you in one of these ways. You can earn ${pct(c.rate)} a year on money at the same risk. Put them in order by what they are worth today.`, `Money at this risk earns ${pct(c.rate)} a year. Which of these would you want most, and which least?`, `A court lets you pick how ${name} pays what it owes you. You could earn ${pct(c.rate)} a year elsewhere at the same risk. Put the offers in order.`]),
      items: sorted.map((o) => o.text), first: 'Worth most today', last: 'Worth least today',
      hints: ['Put every one of them in today’s money before you compare.', level === 1 ? `Divide by ${num(1 + c.rate)} once for every year of waiting.` : `Forever is the payment over ${pct(c.rate)}, or over ${pct(c.rate)} less the growth.`],
      solution: solution(`${sorted[0].text} is worth the most, about ${near(sorted[0].value)}.`, sorted.map((o): Step => (o.math ? step(`**${o.text}.**`, o.math) : step(`**${o.text}.** That is today’s money already.`))), 'Compare money only at the same date.', `I put them all in today’s money at ${pct(c.rate)}. ${endless.length ? `Payments that go on forever sound like a fortune, but the far-off ones are worth almost nothing now, so these two come to about ${near(endless[0].value)} and ${near(endless[1].value)}.` : `${top.text} is the most cash, but we wait for it, so it is worth about ${near(top.value)}.`} The best is ${sorted[0].text}, at about ${near(sorted[0].value)}.`),
      seconds: level === 1 ? 70 : 120,
    };
  }),

  drill('dcf.discount/quick', 'Quick present values', [1, 2], (rng, level) => {
    const round = rng.pick(ROUNDS[level as 1 | 2]), seen = new Set<string>(), items: Quick[] = [];
    while (items.length < 6) { const q = draw(rng, round.make, (q) => (q.unit === 'pct' ? even(3, q.answer) : whole(q.answer)) && !seen.has(q.ask) && items.filter((x) => x.answer === q.answer).length < (q.unit === 'pct' ? 2 : 1)); seen.add(q.ask); items.push(q); }
    return {
      kind: 'rapid', prompt: `In your head. This round: ${round.about}. ${rng.pick(['Six of them.', 'Go.', 'No calculator.'])}`, items: items.map(({ ask, answer, unit }) => ({ ask, answer: roundTo(answer, 9), unit })),
      hints: [round.rule], solution: solution('Here is each one.', items.map((q) => step(`**${q.ask}.** ${q.how}`, q.math)), round.rule),
      seconds: level === 1 ? 60 : 80,
    };
  }),
];
