/** Compounding in your head: doublings, triplings, and what they mean per year. The shortcuts come from `~/finance/returns`. */
import { estimateIrr, irrFrom, multipleFrom, SHORTCUTS } from '~/finance/returns';
import { yearsToDouble, yearsToReach } from '~/finance/tvm';
import { $, companyName, companyNames, drill, many, n, options, pct, roundTo, solution, step, trap, x as times, type Drill } from '~/drills/kit';
import { blank, draw, whole } from '../acct/_kit';
import { asked, per, round, tricks, type Maker, type Quick } from './_kit';

const p0 = (x: number): string => pct(x, 0);
const POINT = { abs: 0.01 };
/** Splitting the gain evenly over the years: the usual mistake. */
const even = (multiple: number, years: number): number => (multiple - 1) / years;
const EVEN = 'You split the gain evenly over the years. Each year’s growth also grows in the years after it, so less is enough.';
const evenTrap = (multiple: number, years: number) => trap(even(multiple, years), EVEN, { abs: 0.005 });
const years = (ask: string, answer: number, trick: string): Quick => ({ ask, answer, unit: 'years', within: { abs: 0.35, rel: 0.05 }, trick });
const point = (q: Quick): Quick => ({ ...q, within: POINT });
const TIMES: Record<number, string> = { 2: 'doubles', 3: 'triples', 2.5: 'grows to 2.5 times', 4: 'grows to four times', 5: 'grows to five times' };
const known = (multiple: number) => SHORTCUTS.filter((s) => s.multiple === multiple);

const ROUNDS: Record<1 | 2, Maker[]> = {
  1: [
    ['doublings', (r) => { const s = r.pick(known(2)); return point(per(`Money ${TIMES[2]} in ${s.years} years. Growth a year`, s.exact, `72 over ${s.years} is ${n(72 / s.years)}.${s.years < 4 ? ' That is fast, so add two.' : ''} Say ${p0(s.about)}.`)); }],
    ['triplings', (r) => { const s = r.pick(known(3)); return point(per(`Money ${TIMES[3]} in ${s.years} years. Growth a year`, s.exact, `One to know: ${p0(s.about)}. The rule of 114 gives ${n(114 / s.years)}, and it runs low when growth is fast.`)); }],
    ['years to double', (r) => { const g = r.pick([0.03, 0.04, 0.06, 0.08, 0.09, 0.1, 0.12]); return years(`At ${pct(g)} a year, years to double`, yearsToDouble(g).exact, `72 over ${n(g * 100)} is ${n(72 / (g * 100))}.`); }],
    ['two years of growth', (r) => { const g = r.pick([0.1, 0.2, 0.3, 0.4, 0.5, 0.05]); return per(`${pct(g)} a year for two years, in all`, (1 + g) ** 2 - 1, `Twice ${pct(g)}, and ${pct(g)} of ${pct(g)} on top, which is ${pct(g * g, 2)}.`); }],
    ['growth worked back from two years', (r) => { const g = r.pick([0.1, 0.2, 0.3, 0.4, 0.5]); return per(`Up ${pct((1 + g) ** 2 - 1)} over two years. Growth a year`, g, `${n(1 + g, 1)} times ${n(1 + g, 1)} is ${n((1 + g) ** 2, 2)}.`); }],
  ],
  2: [
    ['doublings and triplings', (r) => { const s = r.pick([...known(2), ...known(3)]); return point(per(`${times(s.multiple)} in ${s.years} years. IRR`, s.exact, `One to know: about ${p0(s.about)}.`)); }],
    ['bigger multiples', (r) => { const s = r.pick([...known(2.5), ...known(4), ...known(5)]); return point(per(`${times(s.multiple)} in ${s.years} years. IRR`, s.exact, `One to know: about ${p0(s.about)}.`)); }],
    ['years to four times', (r) => { const g = r.pick([0.06, 0.08, 0.09, 0.12]); return years(`At ${pct(g)} a year, years to grow to four times`, yearsToReach(4, g), `Four times is two doublings, and each takes ${n(72 / (g * 100))} years.`); }],
    ['years to triple', (r) => { const g = r.pick([0.05, 0.06, 0.08, 0.1, 0.12]); return years(`At ${pct(g)} a year, years to triple`, yearsToReach(3, g), `114 over ${n(g * 100)} is ${n(114 / (g * 100))}.`); }],
    ['three years of growth', (r) => { const g = r.pick([0.1, 0.2, 0.3, 0.5]); return per(`${pct(g)} a year for three years, in all`, (1 + g) ** 3 - 1, `${n(1 + g, 1)} times ${n(1 + g, 1)} is ${n((1 + g) ** 2, 2)}. Once more is ${n((1 + g) ** 3, 3)}.`); }],
    ['multiples from a return', (r) => { const [g, y] = r.pick([[0.2, 3], [0.2, 4], [0.2, 5], [0.25, 3], [0.25, 4], [0.25, 5], [0.15, 5], [0.3, 3]] as const), m = multipleFrom(g, y); return { ask: `${pct(g)} a year for ${y} years, as a multiple of money`, answer: m, unit: 'x', within: { abs: 0.07 }, trick: `${n(1 + g, 2)} squared is ${n((1 + g) ** 2, 2)}.${y > 3 ? ` Square that for four years: ${n((1 + g) ** 4, 2)}.` : ''}${y === 4 ? '' : ` Once more gives ${n(m, 2)}.`}` }; }],
  ],
};

const GROWS = [{ what: 'Revenue at', ask: 'How fast did it grow a year?' }, { what: 'EBITDA at', ask: 'What was the growth a year?' }, { what: 'The market value of', ask: 'What is that a year?' }, { what: 'A fund’s stake in', ask: 'What is the IRR, with nothing paid out on the way?' }, { what: 'Production at', ask: 'What was the growth a year?' }];

export const drills: Drill[] = [
  drill('math.cagr/rapid', 'Doublings and triplings', [1, 2], (rng, level) => {
    const r = round(rng, ROUNDS[level === 1 ? 1 : 2], level === 1 ? 7 : 8);
    return {
      kind: 'rapid', prompt: `In your head. This round: ${r.about}. A return within one point counts, and so does a time within 5%.`, items: asked(r),
      hints: ['72 over the years is the growth that doubles money. When growth is fast the rule runs low, so add a point or two. 72 over the growth is the years.'],
      solution: solution('Here is a short way for each one.', tricks(r), level === 1 ? 'Doubling: 72 over the years, or 72 over the growth.' : 'Know 2x, 3x and 4x by heart for three and five years. The rest lie in between.'),
      seconds: level === 1 ? 70 : 90,
    };
  }, ['lbo.returns']),

  drill('math.cagr/doubling', 'How long will it take?', [1, 2, 3], (rng, level) => {
    if (level === 3) {
      const [big, small] = companyNames(rng, 2), v = draw(rng, (r) => ({ slow: r.pick([0.02, 0.03, 0.04, 0.05, 0.06]), fast: r.pick([0.1, 0.12, 0.14, 0.15, 0.16, 0.18]), base: r.step(20, 150, 5), k: r.pick([2, 4]) }), (v) => [6, 8, 9, 12].includes(Math.round((v.fast - v.slow) * 100))), gap = v.fast - v.slow, exact = yearsToReach(v.k, (1 + v.fast) / (1 + v.slow) - 1), quick = ((v.k === 4 ? 2 : 1) * 0.72) / gap;
      return {
        kind: 'number', prompt: `${big} has revenue of ${$(v.base * v.k)} and grows ${pct(v.slow)} a year. ${small} has ${$(v.base)} and grows ${pct(v.fast)}. If both keep going, in how many years does ${small} catch up? Within 12% counts.`,
        fields: [blank('years', 'Years', exact, 'years', { within: { rel: 0.12 }, traps: [trap(yearsToReach(v.k, v.fast), `That is how long it takes to reach ${$(v.base * v.k)}. By then ${big} has grown too.`), trap((v.k - 1) / gap, 'You left out compounding. The lead shrinks by a percentage every year.')] })],
        hints: ['Think about the ratio between the two. How fast does it close?', `The ratio closes by about ${n(gap * 100)}% a year, and it has to ${v.k === 4 ? 'halve twice' : 'halve'}.`],
        solution: solution(`About ${n(quick)} years by the rule. A calculator says ${n(exact)}.`, [step(`${big} is ${v.k} times as big, so the ratio has to ${v.k === 4 ? 'halve twice' : 'halve once'}.`, `${$(v.base * v.k)} / ${$(v.base)} = ${v.k}`), step('It closes by about the gap in growth.', `${pct(v.fast)} - ${pct(v.slow)} = ${pct(gap)}`), step(`The rule of 72${v.k === 4 ? ', twice' : ''}.`, `${v.k === 4 ? '2 * ' : ''}72 / ${n(gap * 100)} = ${n(quick)}`)], 'For a race, use the gap between the two growth rates in the rule of 72.', `${small} closes the gap by about ${n(gap * 100)}% a year. At that pace the ratio halves every ${n(72 / (gap * 100))} years, so it takes about ${n(quick)} years. Growth of ${pct(v.fast)} for that long is a lot to believe.`),
        seconds: 60,
      };
    }
    const g = level === 1 ? rng.pick([0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08, 0.09, 0.1, 0.12]) : rng.pick([0.04, 0.06, 0.08, 0.09, 0.12]), k = level === 1 ? 1 : rng.pick([2, 3]), m = 2 ** k, base = rng.step(5, 60, 5), one = 72 / (g * 100), exact = yearsToReach(m, g);
    const [what, unit] = rng.pick([['Rent', 'k'], ['Revenue', 'm'], ['The cost of college', 'k'], ['A retirement account', 'k'], ['Net debt', 'm'], ['Production cost for a well', 'm']] as const), money = (x: number) => (unit === 'm' ? $(x) : `$${n(x)},000`);
    return {
      kind: 'number', prompt: `${what} is ${money(base)} and goes up ${pct(g)} a year. About how many years until it is ${money(base * m)}? Within 6% counts.`,
      fields: [blank('years', 'Years', exact, 'years', { within: { rel: 0.06 }, traps: [trap((m - 1) / g, 'You left out compounding. Each year grows from a higher number.'), k > 1 && trap(exact / k, `That is one doubling. It has to double ${many(k, 'time')}.`), k > 1 && trap((one * m) / 2, `Four times is two doublings, and eight times is three. Count the doublings.`)] })],
      hints: [`How many times does it double from ${money(base)} to ${money(base * m)}?`, `Each doubling takes 72 over ${n(g * 100)}, or ${n(one)} years.`],
      solution: solution(`About ${n(k * one)} years. A calculator says ${n(exact)}.`, [step(k === 1 ? 'It has to double once.' : `It has to double ${many(k, 'time')}: ${Array.from({ length: k + 1 }, (_, i) => money(base * 2 ** i)).join(', ')}.`, `${money(base * m)} / ${money(base)} = ${m}`), step('Each doubling takes 72 over the growth.', `72 / ${n(g * 100)} = ${n(one)}`), ...(k > 1 ? [step('Count them.', `${k} * ${n(one)} = ${n(k * one)}`)] : [])], 'Count the doublings, and give each one 72 over the growth rate.'),
      seconds: level === 1 ? 25 : 40,
    };
  }),

  drill('math.cagr/endpoints', 'Growth from two numbers', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), t = rng.pick(GROWS);
    if (level === 1) {
      const v = draw(rng, (r) => ({ g: r.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.05, -0.1, -0.2]), from: r.step(20, 800, 20) }), (v) => whole(v.from * (1 + v.g) ** 2)), to = v.from * (1 + v.g) ** 2, all = to / v.from - 1;
      return {
        kind: 'number', prompt: `${t.what} ${name} went from ${$(v.from)} to ${$(to)} in two years. ${t.ask.replace('How fast did it grow', 'What was the change')}`,
        fields: [blank('g', 'A year', v.g, 'pct', { traps: [trap(all / 2, 'You split the change in two. The second year works on a different number, so it is not half each.'), trap(all, 'That is both years together.')] })],
        hints: ['Divide the end by the start. What times itself gives that?', `The end is ${n(1 + all, 4)} times the start.`],
        solution: solution(`${pct(v.g)} a year.`, [step('The end over the start.', `${$(to)} / ${$(v.from)} = ${n(1 + all, 4)}`), step('Two years, so find the number that gives this when multiplied by itself.', `${n(1 + v.g, 2)} * ${n(1 + v.g, 2)} = ${n(1 + all, 4)}`)], 'Over two years, look for the square: 1.21 is 10% a year, 1.44 is 20%, 1.69 is 30%.'),
        seconds: 35,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ s: r.pick(SHORTCUTS), from: r.step(20, 400, 10) }), (v) => whole(v.from * v.s.multiple)), { multiple: m, years: y, exact, about } = v.s;
      return {
        kind: 'number', prompt: `${t.what} ${name} went from ${$(v.from)} to ${$(v.from * m)} in ${y} years. ${t.ask} Within one point counts.`,
        fields: [blank('g', 'A year', exact, 'pct', { within: POINT, traps: [evenTrap(m, y), trap(m - 1, 'That is all the years together.')] })],
        hints: ['How many times the start is the end?', `It is ${times(m)}. That pair, ${times(m)} in ${y} years, is one to know.`],
        solution: solution(`About ${p0(about)} a year.`, [step('The end over the start.', `${$(v.from * m)} / ${$(v.from)} = ${times(m)}`), step(`${times(m)} in ${y} years is one to know.${m === 2 ? ` The rule of 72 gives ${n(72 / y)}%.` : m === 3 ? ` The rule of 114 gives ${n(114 / y)}%, and it runs low when growth is fast.` : ''} With a calculator:`, `${n(m)}^(1/${y}) - 1 = ${pct(exact)}`)], 'Turn two numbers into a multiple first. Then use the pairs you know.', `That is ${times(m)} in ${y} years, so about ${p0(about)} a year.`),
        seconds: 30,
      };
    }
    const v = draw(rng, (r) => ({ from: r.step(20, 400, 10), m: r.pick([1.6, 1.7, 1.75, 1.8, 2.2, 2.25, 2.3, 2.75, 2.8, 3.25, 3.5, 3.6]), y: r.pick([3, 4, 5, 6, 7]) }), (v) => whole(v.from * v.m) && Math.abs(estimateIrr(v.m, v.y).off) <= 0.012), guess = estimateIrr(v.m, v.y), [lo, hi, mid] = guess.steps;
    return {
      kind: 'number', prompt: `A fund put ${$(v.from)} into ${name} and got ${$(v.from * v.m)} back ${v.y} years later. What is the IRR? Within 1.5 points counts.`,
      fields: [blank('g', 'IRR', guess.exact, 'pct', { within: { abs: 0.015 }, traps: [evenTrap(v.m, v.y), trap(v.m - 1, 'That is all the years together.')] })],
      hints: ['How many times its money did it make? Which two pairs that you know are on either side?', `${lo.say} ${hi.say}`],
      solution: solution(`About ${p0(guess.irr)}. A calculator says ${pct(guess.exact)}.`, [step('Money back over money in.', `${$(v.from * v.m)} / ${$(v.from)} = ${times(v.m, 2)}`), step(lo.say), step(hi.say), step(mid.say)], 'When you do not know a pair, take the two on either side and go part of the way.', `It is ${times(v.m, 2)} in ${v.y} years. ${lo.say} ${hi.say} So I would say about ${p0(guess.irr)}.`),
      seconds: 50,
    };
  }, ['lbo.returns']),

  drill('math.cagr/faster', 'Which one did better?', [1, 2, 3], (rng, level) => {
    const count = level === 1 ? 2 : level === 2 ? 3 : 4, names = companyNames(rng, count), pool = level === 3 ? [...SHORTCUTS.map((s) => ({ m: s.multiple, y: s.years })), { m: 1.5, y: 2 }, { m: 1.5, y: 3 }, { m: 1.2, y: 1 }, { m: 1.25, y: 1 }, { m: 1.3, y: 1 }] : SHORTCUTS.map((s) => ({ m: s.multiple, y: s.years }));
    const v = draw(rng, (r) => r.some(pool, count).map((d, i) => ({ ...d, name: names[i], put: r.step(20, 200, 10), rate: irrFrom(d.m, d.y) })), (v) => { const by = [...v].sort((a, b) => b.rate - a.rate), most = Math.max(...v.map((d) => d.m)); return by.every((d, i) => i === 0 || by[i - 1].rate - d.rate >= (level === 1 ? 0.03 : 0.012)) && by[0].m < most && v.every((d) => whole(d.put * d.m)); }), best = [...v].sort((a, b) => b.rate - a.rate)[0], most = [...v].sort((a, b) => b.m - a.m)[0];
    return {
      kind: 'choice', prompt: `${rng.pick(['A fund sold', 'An investor sold'])} ${['two', 'three', 'four'][count - 2]} companies this year. Which one had the ${count === 2 ? 'higher' : 'highest'} return a year?`,
      show: [{ type: 'table', head: ['', 'Put in', 'Got back', 'Years'], rows: v.map((d) => [d.name, $(d.put), $(d.put * d.m), String(d.y)]) }],
      options: options(best.name, `${times(best.m)} in ${many(best.y, 'year')} is about ${p0(best.rate)} a year.`, v.filter((d) => d !== best).map((d) => [d.name, `${times(d.m)} in ${many(d.y, 'year')} is about ${p0(d.rate)} a year.${d === most ? ' It made the most of its money, and it took longer.' : ''}`])),
      hints: ['Turn each one into a multiple and a number of years.', 'Then use the pairs you know. The biggest multiple is not always the best return.'],
      solution: solution(`${best.name}, at about ${p0(best.rate)} a year.`, v.map((d) => step(`${d.name}: ${times(d.m)} in ${many(d.y, 'year')} is about ${p0(d.rate)}.`, `${$(d.put * d.m)} / ${$(d.put)} = ${times(d.m)}`)), 'The multiple says how much, and the IRR says how fast. Time is what separates them.', `${best.name} made ${times(best.m)} in ${many(best.y, 'year')}, about ${p0(best.rate)} a year. ${most.name} made more, ${times(most.m)}, but took ${many(most.y, 'year')}, so its return is about ${p0(most.rate)}. If I could not reinvest the money, I might still prefer the bigger multiple.`),
      seconds: [35, 50, 65][level - 1],
    };
  }, ['lbo.returns']),

  drill('math.cagr/simple', 'Simple against compound', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ p: r.step(100, 1000, 100), g: r.pick([0.05, 0.1, 0.2, 0.3, 0.08, 0.12]), y: r.pick([2, 3]) }), (v) => whole(v.p * (1 + v.g) ** v.y * 10)), paid = v.p * v.g * v.y, grown = v.p * ((1 + v.g) ** v.y - 1);
      return {
        kind: 'number', prompt: `A company borrows ${$(v.p)} at ${pct(v.g)} for ${v.y} years. With one lender it pays the interest every year. With the other, the interest is added to the loan and everything is paid at the end. How much interest is that in all, with each?`,
        fields: [blank('simple', 'Paid every year', paid, 'usdm', { traps: [trap(v.p * v.g, 'That is one year.'), trap(grown, 'That is with the interest added to the loan.')] }), blank('compound', 'Added to the loan', grown, 'usdm', { traps: [trap(paid, 'The added interest earns interest too, so it is more than that.'), trap(v.p + grown, 'That is everything paid back. Take off what was borrowed.')] })],
        hints: [`${pct(v.g)} of the loan is ${$(v.p * v.g)}.`, `In the second year, interest is on ${$(v.p * (1 + v.g))}.`],
        solution: solution(`${$(paid)} and ${$(grown)}. The second lender gets ${$(grown - paid)} more.`, [step('Paid every year, the loan stays the same size.', `${v.y} * ${$(v.p * v.g)} = ${$(paid)}`), step('Added to the loan, it grows.', `${$(v.p)} * ${n(1 + v.g, 2)}^${v.y} = ${$(v.p + grown)}`), step('Take off what was borrowed.', `${$(v.p + grown)} - ${$(v.p)} = ${$(grown)}`)], 'Compound interest is simple interest, plus interest on the interest.'),
        seconds: 60,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ from: r.step(100, 1000, 100), g: r.pick([0.1, 0.2, 0.3, 0.05]), y: r.pick([2, 3]) }), (v) => whole(v.from * (1 - v.g) ** v.y * 10)), left = (1 - v.g) ** v.y, what = rng.pick(['A gas well makes $X of cash this year, and that falls', 'A newspaper has $X of revenue, and it falls', 'A machine is worth $X, and that falls', 'A brand sells $X a year, and that falls']).replace('$X', () => $(v.from));
      return {
        kind: 'number', prompt: `${what} ${pct(v.g)} a year. What is it after ${v.y} years, and how much has it fallen in all?`,
        fields: [blank('left', `After ${v.y} years`, v.from * left, 'usdm', { traps: [trap(v.from * (1 - v.g * v.y), 'You took the same amount off every year. Each fall is a percentage of a smaller number.'), trap(v.from * (1 - v.g), 'That is after one year.')] }), blank('fall', 'Fallen in all', 1 - left, 'pct', { traps: [trap(v.g * v.y, 'You added the percentages. Each fall is on a smaller number, so in all it is less.'), trap(left, 'That is what is left.')] })],
        hints: [`Each year keeps ${pct(1 - v.g)} of the year before.`],
        solution: solution(`${$(v.from * left)}, down ${pct(1 - left)}.`, [step('Each year keeps the rest.', `${n(1 - v.g, 2)}^${v.y} = ${n(left, 4)}`), step('Of the start.', `${$(v.from)} * ${n(left, 4)} = ${$(v.from * left)}`), step('What is gone.', `1 - ${n(left, 4)} = ${n((1 - left) * 100, 2)}%`)], `Falling compounds too. ${pct(v.g)} a year for ${v.y} years takes less than ${pct(v.g * v.y)}.`),
        seconds: 50,
      };
    }
    const v = draw(rng, (r) => ({ a: r.step(0.1, 1.5, 0.05), b: r.pick([-0.1, -0.15, -0.2, -0.25, -0.3, -0.4, -0.5]), from: r.step(40, 400, 20), up: r.chance(0.5) }), (v) => { const g = Math.sqrt((1 + v.a) * (1 + v.b)); return whole(roundTo(g * 100, 6), v.from * (1 + v.a), v.from * (1 + v.a) * (1 + v.b)) && Math.abs((v.a + v.b) / 2 - (g - 1)) > 0.008; }), [first, second] = v.up ? [v.a, v.b] : [v.b, v.a], end = v.from * (1 + v.a) * (1 + v.b), g = Math.sqrt((1 + v.a) * (1 + v.b)) - 1, mean = (v.a + v.b) / 2, went = (c: number) => `${c < 0 ? 'fell' : 'rose'} ${pct(Math.abs(c))}`;
    return {
      kind: 'number', prompt: `A fund with ${$(v.from)} in it ${went(first)} in its first year and ${went(second)} in its second. Its brochure shows the average of the two. What is that average, and what did investors really earn a year?`,
      fields: [blank('mean', 'Average of the two years', mean, 'pct'), blank('real', 'What they really earned a year', g, 'pct', { traps: [trap(mean, 'That is the brochure’s number. Work out what the money became.'), trap((1 + v.a) * (1 + v.b) - 1, 'That is both years together.')] })],
      hints: ['Follow the money. How much is there at the end?', Math.abs(end - v.from) < 1e-9 ? `It ends with ${$(end)}, the same as it started with. What did it grow by?` : `It ends with ${$(end)}, which is ${n(end / v.from, 4)} times the start. What times itself gives that?`],
      solution: solution(`The average is ${pct(mean)}, and investors earned ${pct(g)} a year.`, [step('The brochure adds them and halves.', `(${pct(first)} ${second < 0 ? '-' : '+'} ${pct(Math.abs(second))}) / 2 = ${pct(mean)}`), step('Follow the money.', `${$(v.from)} * ${n(1 + first, 2)} * ${n(1 + second, 2)} = ${$(end)}`), step('Find the yearly growth that gets there.', `sqrt(${n(end / v.from, 4)}) - 1 = ${pct(g)}`)], 'An average of yearly returns is higher than what investors earn, unless every year is the same.', `The average is ${pct(mean)}. But ${$(v.from)} turned into ${$(end)}, and that is ${pct(g)} a year. Ups and downs cost money, so I always ask for the compound number.`),
      seconds: 75,
    };
  }),
];
