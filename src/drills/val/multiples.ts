/** What makes a multiple high or low: growth and what it costs, risk, and which year you put underneath. */
import { list } from '~/core/fmt';
import { driveMultiple } from '~/finance/multiples';
import { companyName, companyNames, drill, fact, facts, solution, step, trap, type Draft, type Drill, type Level, type Rng } from '~/drills/kit';
import { asked, num as plain, per, ps, round, tricks, type Maker } from '../math/_kit';
import { $, blank, cardSteps, clean, deal, draw, num, pct, places, times, whole, type Card } from './_kit';

const about = (x: number): string => pct(Math.round(x * 1000) / 1000);
const TAX = 0.25;

/** Facts about a company, all else equal, and what each does to EV/EBITDA. */
const REASONS: Card[] = [
  ['Its customers sign contracts for five years', 'up', 'Its cash is easier to count on, so investors ask for a lower return.'],
  ['It needs hardly any new equipment, so most of its EBITDA ends up as cash', 'up', 'Buyers pay for cash, and here more of each dollar of EBITDA reaches them.'],
  ['It raises its prices every year, and its customers stay', 'up', 'Its profit grows without new money going in. No growth is cheaper than that.'],
  ['Its profit hardly fell in the last recession', 'up', 'Steady cash is worth more than the same cash that comes and goes.'],
  ['Its sales grow 12% a year, and each new dollar it invests earns 25% a year', 'up', 'Growth adds value when it earns more than investors ask for, and 25% is far more than that.'],
  ['No customer is more than 2% of its sales', 'up', 'Losing one of them would hardly show.'],
  ['It has to replace most of its machines every five years', 'down', 'Money for new machines comes out of EBITDA, so less is left for the owners.'],
  ['One customer makes up half of its sales', 'down', 'If that customer leaves, half of the business goes with it.'],
  ['Its sales shrink 3% a year', 'down', 'Each year there is less of everything, so a dollar of today’s EBITDA is worth less.'],
  ['It earns three times as much in a boom as in a slump, and this is a boom', 'down', 'Buyers know that this year’s EBITDA will not last, so they pay less for each dollar of it.'],
  ['Its sales grow 12% a year, and each new dollar it invests earns 4% a year', 'down', 'Investors ask for far more than 4%. This growth costs more than it brings in.'],
  ['A patent behind a third of its profit runs out in two years', 'down', 'A third of today’s EBITDA has an end date.'],
  ['It has split its shares two for one', 'none', 'There are twice as many shares at half the price. The business is worth what it was.'],
  ['One share costs $400, and shares of the peers cost about $40', 'none', 'The price of one share depends on how many there are. It says nothing about the business.'],
  ['The twelve months are lined up already. It closes its books in June, and the peers in December', 'none', 'The months were the only difference, and lining them up takes it away.'],
  ['It borrowed money and bought back some of its own shares', 'none', 'Lenders now have a larger part and shareholders a smaller one. The whole business is worth about the same, though its P/E will move.'],
  ['It moved its listing from one American stock exchange to another', 'none', 'The same shares trade in another place. Its customers will never notice.'],
];
const BINS = [{ id: 'up', label: 'Higher' }, { id: 'down', label: 'Lower' }, { id: 'none', label: 'No effect' }];
/** Without the ones that have no effect, and without the two on what growth costs. */
const plainOnes = REASONS.filter(([text, bin]) => bin !== 'none' && !String(text).includes('each new dollar'));

interface Grower { name: string; growth: number; returns: number; rate: number }
const evEbit = (g: Omit<Grower, 'name'>): number => driveMultiple({ ...g, tax: TAX }).evEbit;

const x = (ask: string, answer: number, trick: string): ReturnType<typeof plain> => ({ ask, answer, unit: 'x', trick });
const ROUNDS: Record<1 | 2, Maker[]> = {
  1: [
    ['down', (r) => { const v = draw(r, (r) => ({ m: r.step(0.5, 4, 0.5), margin: r.pick([0.1, 0.125, 0.2, 0.25, 0.4, 0.5]) }), (v) => v.m / v.margin >= 5 && v.m / v.margin <= 20 && clean(0.5, v.m / v.margin)); return x(`${times(v.m)} revenue at a ${pct(v.margin)} EBITDA margin. EV/EBITDA?`, v.m / v.margin, `EBITDA is only ${pct(v.margin)} of revenue, so divide the multiple by ${pct(v.margin)}.`); }],
    ['up', (r) => { const v = draw(r, (r) => ({ m: r.step(6, 16, 1), margin: r.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5]) }), (v) => clean(0.5, v.m * v.margin)); return x(`${times(v.m)} EBITDA at a ${pct(v.margin)} margin. EV/revenue?`, v.m * v.margin, `Multiply by the margin: ${times(v.m)} times ${pct(v.margin)}.`); }],
    ['pe', (r) => { const eps = r.pick([1.5, 2, 2.5, 3, 4, 5]), m = r.int(9, 25); return x(`A share costs ${ps(eps * m)} and earns ${ps(eps)}. P/E?`, m, `How many times does ${ps(eps)} go into ${ps(eps * m)}?`); }],
    ['yield', (r) => { const m = r.pick([5, 8, 10, 12.5, 16, 20, 25, 40, 50]); return per(`A P/E of ${times(m)}. Earnings over price?`, 1 / m, `Turn it upside down: 1 over ${num(m)}.`); }],
    ['share', (r) => { const v = draw(r, (r) => ({ m: r.step(5, 12, 1), debt: r.step(1, 6, 1) }), (v) => v.debt <= v.m * 0.6 && clean(0.05, v.debt / v.m)); return per(`The business is worth ${times(v.m)} EBITDA, and net debt is ${times(v.debt)}. How much of the value is equity?`, 1 - v.debt / v.m, `Equity is the other ${num(v.m - v.debt)} turns out of ${num(v.m)}.`); }],
  ],
  2: [
    ['ebit', (r) => { const v = draw(r, (r) => ({ m: r.step(5, 14, 1), da: r.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5]) }), (v) => clean(0.5, v.m / (1 - v.da))); return x(`${times(v.m)} EBITDA, and D&A is ${pct(v.da)} of EBITDA. EV/EBIT?`, v.m / (1 - v.da), `EBIT is ${pct(1 - v.da)} of EBITDA, so divide by ${pct(1 - v.da)}.`); }],
    ['forward', (r) => { const v = draw(r, (r) => ({ m: r.int(10, 36), g: r.pick([0.1, 0.2, 0.25, 0.5]) }), (v) => clean(0.5, v.m / (1 + v.g))); return x(`A P/E of ${times(v.m)} on last year. Earnings grow ${pct(v.g)} this year. P/E on this year?`, v.m / (1 + v.g), `The price is the same and earnings are ${pct(v.g)} higher, so divide by ${num(1 + v.g)}.`); }],
    ['book', (r) => { const v = draw(r, (r) => ({ pe: r.int(8, 20), roe: r.pick([0.08, 0.1, 0.12, 0.15, 0.2]) }), (v) => clean(0.1, v.pe * v.roe)); return x(`A P/E of ${times(v.pe)} and a return on equity of ${pct(v.roe)}. Price to book?`, v.pe * v.roe, 'Earnings are that share of book value, so multiply the two.'); }],
    ['peg', (r) => { const v = draw(r, (r) => ({ g: r.pick([5, 8, 10, 12, 15, 20, 25]), k: r.pick([0.5, 0.8, 1, 1.2, 1.5, 2, 2.5]) }), (v) => whole(v.g * v.k) && v.g * v.k >= 8 && v.g * v.k <= 45); return plain(`A P/E of ${times(v.g * v.k)}, with earnings growing ${num(v.g)}% a year. PEG ratio?`, v.k, `Divide the P/E by the growth, written as a whole number: ${num(v.g * v.k)} over ${num(v.g)}.`); }],
    ['margin', (r) => { const v = draw(r, (r) => ({ s: r.step(0.5, 4, 0.5), m: r.step(5, 16, 1) }), (v) => clean(0.01, v.s / v.m) && v.s / v.m >= 0.05 && v.s / v.m <= 0.5); return per(`${times(v.s)} revenue and ${times(v.m)} EBITDA. EBITDA margin?`, v.s / v.m, `The same value over both, so divide one multiple by the other: ${num(v.s)} over ${num(v.m)}.`); }],
  ],
};

export const drills: Drill[] = [
  drill('val.multiples/drivers', 'Sort what lifts a multiple', [1, 2, 3], (rng, level): Draft => {
    if (level === 3) {
      const names = companyNames(rng, 4, rng.pick(['industrial', 'consumer', 'health', 'services'] as const));
      const four = draw(rng, (r) => { const rate = r.pick([0.09, 0.1]); return names.map((name, i): Grower => ({ name, growth: i === 0 ? r.pick([0.05, 0.06]) : r.pick([0.02, 0.03, 0.04]), returns: i === 0 ? r.pick([0.07, 0.08]) : r.pick([0.1, 0.12, 0.15, 0.2, 0.25]), rate: i === 3 ? rate - 0.01 : rate })); }, (xs) => { const ms = xs.map(evEbit).sort((p, q) => q - p); return ms.every((m, i) => i === 0 || ms[i - 1] - m >= 0.8) && evEbit(xs[0]) < ms[1]; });
      const rank = [...four].sort((p, q) => evEbit(q) - evEbit(p)), fast = four[0], shown = rng.shuffle(four);
      return {
        kind: 'order', prompt: `${list(shown.map((c) => c.name))} will each make $100m of EBIT next year and pay ${pct(TAX)} tax. Which gets the highest EV/EBIT, and which the lowest?`,
        show: [{ type: 'table', head: ['', 'Growth, forever', 'Return on new money, after tax', 'What investors ask'], rows: shown.map((c) => [c.name, pct(c.growth), pct(c.returns), pct(c.rate)]) }],
        items: rank.map((c) => c.name), first: 'Highest multiple', last: 'Lowest multiple',
        hints: ['Growth costs money. Ask how much of its profit each one has to put back in to grow like that.', `${fast.name} grows fastest. Each new dollar earns it ${pct(fast.returns)}, and investors ask for ${pct(fast.rate)}.`],
        solution: solution(`${rank.map((c) => `${c.name} at ${times(evEbit(c))}`).join(', then ')}.`, [
          step('To grow, a company puts back a part of its after-tax profit: growth over the return on new money. The rest is cash for investors.'),
          ...rank.map((c) => step(`**${c.name}** puts back ${about(c.growth / c.returns)} of its profit.`, `(1 - ${pct(TAX)}) * (1 - ${pct(c.growth)} / ${pct(c.returns)}) / (${pct(c.rate)} - ${pct(c.growth)}) = ${times(evEbit(c))}`)),
        ], 'Growth lifts a multiple only when each new dollar earns more than investors ask for. No company outgrows the economy forever, so use sums like this one for the order.', `${fast.name} grows fastest and still does not come first, because each new dollar earns only ${pct(fast.returns)} and investors ask for ${pct(fast.rate)}. Growth like that costs more than it is worth.`),
        seconds: 110,
      };
    }
    const cards = level === 1 ? deal(rng, plainOnes, { up: 2, down: 2 }) : deal(rng, REASONS, { up: 2, down: 2, none: 2 });
    return {
      kind: 'sort', prompt: `You compare a company with its peers. Take each fact alone, with everything else the same. ${level === 1 ? 'Should its EV/EBITDA be higher or lower than theirs?' : 'What should each one do to EV/EBITDA?'}`,
      bins: level === 1 ? BINS.slice(0, 2) : BINS, cards,
      hints: ['Three questions for each: does the cash grow, how sure is it, and how much of EBITDA turns into cash?', level === 1 ? 'A buyer pays more for cash that lasts.' : 'If the business and its cash stay as they were, so does EV/EBITDA.'],
      solution: solution('Growth that pays, steady cash and little need for new equipment lift a multiple. The reverse pulls it down.', cardSteps(cards), 'A multiple is high when cash grows cheaply, when it is easy to count on, and when little of EBITDA has to go back in.', 'I would name three things: growth and what it costs, risk, and how much of EBITDA turns into cash. If two companies differ in none of those, I would check that their numbers are measured the same way.'),
      seconds: level === 1 ? 50 : 75,
    };
  }),

  drill('val.multiples/earns', 'Work out what multiple it deserves', [1, 2, 3], (rng, level): Draft => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ e: r.step(50, 200, 10), part: r.pick([0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7]), rate: r.pick([0.08, 0.09, 0.1, 0.11, 0.12]), g: r.pick([0.02, 0.03, 0.04]) }), (v) => { const cash = v.e * v.part, ev = cash / (v.rate - v.g); return whole(cash, ev) && clean(0.1, ev / v.e) && ev / v.e >= 4 && ev / v.e <= 15; }), cash = v.e * v.part, ev = cash / (v.rate - v.g);
      return {
        kind: 'number', prompt: `${name} will make ${$(v.e)} of EBITDA next year. After tax, capex and working capital, ${$(cash)} of that is free cash flow, and it grows ${pct(v.g)} a year forever. Investors ask for ${pct(v.rate)}. What is the business worth, and what multiple of EBITDA is that?`,
        fields: [
          blank('ev', 'Enterprise value', ev, 'usdm', { decimals: 0, traps: [trap(cash / v.rate, 'That is the value without growth. Take growth off the rate before you divide.'), trap(cash / (v.rate + v.g), 'You added growth to the rate. Growth makes it worth more, so take it off.'), trap(v.e / (v.rate - v.g), 'You divided EBITDA. Investors get the free cash flow.')] }),
          blank('m', 'EV/EBITDA', ev / v.e, 'x', { traps: [trap(1 / (v.rate - v.g), 'That is the multiple of free cash flow. EBITDA is larger, so its multiple is lower.'), trap(cash / v.rate / v.e, 'That is without growth.')] }),
        ],
        hints: ['Cash that grows forever is worth next year’s cash, divided by the rate less the growth.', `The rate less the growth is ${pct(v.rate - v.g)}.`],
        solution: solution(`${$(ev)}, which is ${times(ev / v.e)} EBITDA.`, [step('Next year’s cash, over the rate less the growth.', `${$(cash)} / (${pct(v.rate)} - ${pct(v.g)}) = ${$(ev)}`), step('Hold that against EBITDA.', `${$(ev)} / ${$(v.e)} = ${times(ev / v.e)}`)], 'Behind every multiple there is a small DCF: how much cash, how fast it grows, how sure it is.', `The business is worth ${$(ev)}. On ${$(v.e)} of EBITDA that is ${times(ev / v.e)}. Faster growth or a lower rate would push it up, and more capex would pull it down.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ g: r.pick([0.02, 0.03, 0.04, 0.05]), returns: r.pick([0.1, 0.12, 0.15, 0.2, 0.25]), rate: r.pick([0.08, 0.09, 0.1, 0.11]), ebit: r.step(40, 200, 20) }), (v) => { const m = evEbit({ growth: v.g, returns: v.returns, rate: v.rate }); return v.rate - v.g >= 0.04 && clean(0.05, m) && clean(0.001, v.g / v.returns); }), d = driveMultiple({ growth: v.g, returns: v.returns, rate: v.rate, tax: TAX });
      return {
        kind: 'number', prompt: `${name} will make ${$(v.ebit)} of EBIT next year and pays ${pct(TAX)} tax. It grows ${pct(v.g)} a year forever, and each new dollar it invests earns ${pct(v.returns)} a year after tax. Investors ask for ${pct(v.rate)}. How much of its profit has to go back in, and what should EV/EBIT be?`,
        fields: [
          blank('back', 'Part of after-tax profit that goes back in', d.reinvested, 'pct', { decimals: 1, traps: [trap(1 - d.reinvested, 'That is what is left for investors. The question asks for the part that goes back in.'), trap(v.g, 'That is the growth itself. To grow by that much, it has to invest growth over the return on new money.')] }),
          blank('m', 'EV/EBIT', d.evEbit, 'x', { decimals: 2, within: { rel: 0.006 }, traps: [trap((1 - TAX) / (v.rate - v.g), 'You gave it free growth. Part of the profit has to go back in first.'), trap((1 - d.reinvested) / (v.rate - v.g), 'EBIT is before tax. Take off tax first.'), trap(((1 - TAX) * (1 - d.reinvested)) / v.rate, 'Take growth off the rate before you divide.')] }),
        ],
        hints: ['If each new dollar earns a given percentage, how many dollars does it take to grow profit by one percent?', `Follow $1 of EBIT: ${pct(1 - TAX)} is left after tax, and ${about(d.reinvested)} of that goes back in.`],
        solution: solution(`${about(d.reinvested)} goes back in, and EV/EBIT should be ${times(d.evEbit)}.`, d.steps, 'Growth is paid for out of profit. The higher the return on new money, the less it costs.', `To grow ${pct(v.g)} on a ${pct(v.returns)} return, it puts back ${about(d.reinvested)} of its profit. What is left of each dollar of EBIT, over ${pct(v.rate - v.g)}, gives ${times(d.evEbit)}.`),
        seconds: 100,
      };
    }
    const sign = rng.pick([1, 1, -1, -1, 0]), v = draw(rng, (r) => { const rate = r.pick([0.09, 0.1, 0.11, 0.12]); return { slow: r.pick([0.02, 0.03]), fast: r.pick([0.04, 0.05, 0.06]), returns: sign === 0 ? rate : r.pick([0.06, 0.07, 0.08, 0.12, 0.15, 0.2, 0.25]), rate }; }, (v) => { const at = (g: number) => evEbit({ growth: g, returns: v.returns, rate: v.rate }); return Math.sign(v.returns - v.rate) === sign && v.fast <= v.returns * 0.8 && v.rate - v.fast >= 0.04 && (sign === 0 || Math.abs(at(v.fast) - at(v.slow)) >= 0.25); });
    const one = driveMultiple({ growth: v.slow, returns: v.returns, rate: v.rate, tax: TAX }), two = driveMultiple({ growth: v.fast, returns: v.returns, rate: v.rate, tax: TAX }), way = v.returns > v.rate ? 'up' : v.returns < v.rate ? 'down' : 'flat';
    const line = (g: number, m: number): string => `(1 - ${pct(TAX)}) * (1 - ${pct(g)} / ${pct(v.returns)}) / (${pct(v.rate)} - ${pct(g)}) = ${times(m)}`;
    return {
      kind: 'number', prompt: `${name} grows ${pct(v.slow)} a year. Its new boss wants ${pct(v.fast)}. Each new dollar it invests earns ${pct(v.returns)} a year after tax, investors ask for ${pct(v.rate)}, and tax is ${pct(TAX)}. What should EV/EBIT be at each pace, on next year’s EBIT, if it keeps that pace forever?`,
      fields: ([['slow', v.slow, one], ['fast', v.fast, two]] as const).map(([id, g, d]) => blank(id, `EV/EBIT at ${pct(g)} growth`, d.evEbit, 'x', { decimals: 2, within: { rel: 0.006 }, traps: [trap((1 - TAX) / (v.rate - g), 'You gave it free growth. Growth over the return on new money has to go back in first.'), trap((1 - g / v.returns) / (v.rate - g), 'EBIT is before tax. Take off tax first.')] })),
      hints: ['At each pace, first work out how much of the profit has to go back in: growth over the return on new money.', `At ${pct(v.slow)} it puts back ${about(one.reinvested)} of its profit, and at ${pct(v.fast)} it puts back ${about(two.reinvested)}.`],
      solution: solution(way === 'flat' ? `${times(one.evEbit)} at both. Growing faster changes nothing here.` : `${times(one.evEbit)} at ${pct(v.slow)}, and ${times(two.evEbit)} at ${pct(v.fast)}. ${way === 'up' ? 'Growing faster is worth it.' : 'Growing faster makes it worth less.'}`, [
        step(`At ${pct(v.slow)}, ${about(one.reinvested)} of the profit goes back in.`, line(v.slow, one.evEbit)), step(`At ${pct(v.fast)}, ${about(two.reinvested)} goes back in.`, line(v.fast, two.evEbit)),
        step(way === 'up' ? `Each new dollar earns ${pct(v.returns)}, more than the ${pct(v.rate)} investors ask for, so more growth adds value.` : way === 'down' ? `Each new dollar earns ${pct(v.returns)}, less than the ${pct(v.rate)} investors ask for. Every step of growth loses a little value.` : `Each new dollar earns ${pct(v.returns)}, exactly what investors ask for. Growth then adds nothing and costs nothing.`),
      ], 'Hold the return on new money against what investors ask for. Above it, growth adds value. Below it, growth destroys value. No company outgrows the economy forever, so use the sum for the direction.', way === 'up' ? `Growing faster helps here, because new money earns ${pct(v.returns)} and costs ${pct(v.rate)}. The multiple goes from ${times(one.evEbit)} to ${times(two.evEbit)}.` : way === 'down' ? `I would tell the boss to slow down. New money earns ${pct(v.returns)} and costs ${pct(v.rate)}, so at ${pct(v.fast)} growth the multiple falls from ${times(one.evEbit)} to ${times(two.evEbit)}.` : `It makes no difference. New money earns ${pct(v.returns)} and costs ${pct(v.rate)}, so the multiple stays at ${times(one.evEbit)}. First raise the return, then grow.`),
      seconds: 120,
    };
  }, ['dcf.tv']),

  drill('val.multiples/rates', 'See what higher rates do', [1, 2], (rng, level): Draft => {
    if (level === 1) {
      const name = companyName(rng), v = draw(rng, (r) => ({ cash: r.step(20, 200, 5), g: r.pick([0.02, 0.03, 0.04, 0.05]), from: r.pick([0.07, 0.08, 0.09, 0.1]), up: r.pick([0.01, 0.02]) }), (v) => { const a = v.cash / (v.from - v.g), b = v.cash / (v.from + v.up - v.g); return v.from - v.g >= 0.03 && whole(a, b); }), to = v.from + v.up, before = v.cash / (v.from - v.g), after = v.cash / (to - v.g), fall = 1 - after / before;
      return {
        kind: 'number', prompt: `${name} will bring in ${$(v.cash)} of free cash flow next year, growing ${pct(v.g)} a year forever. Interest rates go up, and investors now ask for ${pct(to)} where they asked for ${pct(v.from)}. What was the business worth, what is it worth now, and how far did it fall?`,
        fields: [
          blank('before', 'Before', before, 'usdm', { decimals: 0, traps: [trap(v.cash / v.from, 'You left out growth. Take it off the rate before you divide.')] }),
          blank('after', 'After', after, 'usdm', { decimals: 0, traps: [trap(v.cash / to, 'You left out growth. Take it off the rate before you divide.'), trap(before * (1 - v.up), `You took ${pct(v.up)} off the value. The gap between the rate and the growth went from ${pct(v.from - v.g)} to ${pct(to - v.g)}, and that is a far larger change.`)] }),
          blank('fall', 'Fall', fall, 'pct', { decimals: 1, traps: [trap(before / after - 1, 'You divided by the new value. A fall is measured on the old one.'), trap(v.up, 'That is the change in the rate. The value moves by far more.')] }),
        ],
        hints: ['Next year’s cash, over the rate less the growth. Do it twice.', `The gap between rate and growth goes from ${pct(v.from - v.g)} to ${pct(to - v.g)}.`],
        solution: solution(`From ${$(before)} to ${$(after)}, a fall of ${about(fall)}.`, [step('Before.', `${$(v.cash)} / (${pct(v.from)} - ${pct(v.g)}) = ${$(before)}`), step('After.', `${$(v.cash)} / (${pct(to)} - ${pct(v.g)}) = ${$(after)}`), step('The fall, on the old value.', `1 - ${$(after)} / ${$(before)} = ${about(fall)}`)], 'Value depends on the gap between the rate and the growth. When the gap is small, a small move in the rate is a large step.', `The gap between the rate and the growth goes from ${pct(v.from - v.g)} to ${pct(to - v.g)}, so the value falls by ${about(fall)}, with the same business and the same cash.`),
        seconds: 80,
      };
    }
    const [slow, fast] = companyNames(rng, 2, rng.pick(['industrial', 'consumer', 'health', 'software', 'services'] as const));
    const v = draw(rng, (r) => ({ g1: r.pick([0.01, 0.02, 0.03]), g2: r.pick([0.04, 0.05, 0.06]), from: r.pick([0.08, 0.09, 0.1, 0.11]), up: r.pick([0.005, 0.01, 0.02]) }), (v) => v.from - v.g2 >= 0.03 && v.g2 - v.g1 >= 0.02), to = v.from + v.up, falls = [v.g1, v.g2].map((g) => 1 - (v.from - g) / (to - g)), first = rng.chance(0.5);
    const rows = [[slow, pct(v.g1)], [fast, pct(v.g2)]];
    return {
      kind: 'number', prompt: `Two companies will each bring in $100m of free cash flow next year. ${first ? slow : fast} grows ${pct(first ? v.g1 : v.g2)} a year forever, and ${first ? fast : slow} ${pct(first ? v.g2 : v.g1)}. Investors asked both for ${pct(v.from)}, and now they ask for ${pct(to)}. How far does the value of each one fall?`,
      show: [{ type: 'table', head: ['', 'Growth, forever'], rows: first ? rows : [...rows].reverse() }],
      fields: (first ? [0, 1] : [1, 0]).map((i) => { const g = [v.g1, v.g2][i]; return blank(['slow', 'fast'][i], `Fall of ${[slow, fast][i]}`, falls[i], 'pct', { decimals: 1, traps: [trap((to - g) / (v.from - g) - 1, 'You divided by the new value. A fall is measured on the old one.'), trap(v.up / v.from, 'That is the change in the rate against the old rate. What counts is the gap between the rate and the growth.'), trap(1 - v.from / to, 'You left out growth. Take it off both rates first.'), trap(falls[1 - i], 'That is the other company.')] }); }),
      hints: ['The cash does not change, so look only at what you divide by: the rate less the growth, before and after.', `For ${fast} it goes from ${pct(v.from - v.g2)} to ${pct(to - v.g2)}. For ${slow} it goes from ${pct(v.from - v.g1)} to ${pct(to - v.g1)}.`],
      solution: solution(`${slow} falls ${about(falls[0])} and ${fast} falls ${about(falls[1])}.`, [
        step(`${slow}: old gap over new gap.`, `1 - (${pct(v.from)} - ${pct(v.g1)}) / (${pct(to)} - ${pct(v.g1)}) = ${about(falls[0])}`), step(`${fast}, the same way.`, `1 - (${pct(v.from)} - ${pct(v.g2)}) / (${pct(to)} - ${pct(v.g2)}) = ${about(falls[1])}`),
        step(`More of the cash of ${fast} comes many years from now, and a higher rate takes the most off cash that is far away.`),
      ], 'When rates rise, companies that grow fast lose the most. No company outgrows the economy forever, so use the sum for the direction.', `Both fall, and ${fast} falls more, ${about(falls[1])} against ${about(falls[0])}. Its value sits further out in the future, so a higher rate hurts it more.`),
      seconds: 90,
    };
  }, ['dcf.tv']),

  drill('val.multiples/convert', 'Convert multiples in your head', [1, 2], (rng, level): Draft => {
    const r = round(rng, ROUNDS[level as Exclude<Level, 3>], 6);
    return {
      kind: 'rapid', prompt: `You are in a meeting about ${companyName(rng)} and companies like it. Each time you have one number and need another. No calculator.`, items: asked(r),
      hints: ['The value on top is the same each time. Only what you divide by changes.', level === 1 ? 'From revenue to EBITDA, divide by the margin. From EBITDA to revenue, multiply by it.' : 'EBIT is smaller than EBITDA, so its multiple is higher. Next year’s earnings are larger, so their multiple is lower.'],
      solution: solution('Keep the value, and change what it is divided by.', tricks(r), 'The smaller the number underneath, the higher the multiple.', 'I go through the value. If I know EV over revenue and the margin, I have EV over EBITDA, because the value is the same in both.'),
      seconds: level === 1 ? 60 : 80,
    };
  }),

  drill('val.multiples/normal-year', 'Value it on a normal year', [2, 3], (rng, level): Draft => {
    const what = rng.pick(['makes steel', 'makes truck trailers', 'makes wallboard for new homes', 'rents out cranes', 'makes copper pipe', 'makes farm tractors']), years = ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6, now'], whole$ = (x: number): string => x.toLocaleString('en-US');
    if (level === 2) {
      const v = draw(rng, (r) => { const base = r.step(60, 200, 10); return { xs: [0.9, 0.7, 0.5, 0.9, 1.2, 1.7].map((k) => Math.round((base * k * r.float(0.85, 1.15)) / 5) * 5), m: r.step(6, 9, 0.5) }; }, (v) => { const n = v.xs.reduce((s, x) => s + x, 0) / 6, last = v.xs[5], ev = n * v.m; return whole(n) && clean(10, ev) && clean(0.1, ev / last) && last === Math.max(...v.xs) && v.xs.filter((x) => x === last).length === 1 && last / n >= 1.4 && ev / last >= 3.5; });
      const n = v.xs.reduce((s, x) => s + x, 0) / 6, last = v.xs[5], ev = n * v.m, low = Math.min(...v.xs);
      return {
        kind: 'number', prompt: `A company ${what}. This year is the best in a long time, and its enterprise value is ${$(ev)}. What multiple is that of this year’s EBITDA, and what multiple of an average year?`,
        show: [{ type: 'table', head: ['', 'EBITDA, $ in millions'], rows: years.map((y, i) => [y, whole$(v.xs[i])]) }],
        fields: [
          blank('now', 'On this year’s EBITDA', ev / last, 'x', { traps: [trap(v.m, 'That is on the average of the six years.')] }),
          blank('usual', 'On an average year', v.m, 'x', { traps: [trap(ev / last, 'That is on this year.'), trap(ev / low, 'That is on the worst year. Take the average of all six.'), trap(ev / ((n * 6 - last) / 5), 'You left out this year. A whole cycle has the good years in it too.')] }),
        ],
        hints: ['Add up the six years and divide by six.', `An average year is ${$(n)}.`],
        solution: solution(`${times(ev / last)} on this year, and ${times(v.m)} on an average year.`, [step('On this year.', `${$(ev)} / ${$(last)} = ${times(ev / last)}`), step('An average year.', `(${v.xs.map(String).join(' + ')}) / 6 = ${num(n)}`), step('On that.', `${$(ev)} / ${$(n)} = ${times(v.m)}`)], 'A cyclical company looks cheap at the top of a boom and expensive at the bottom. Use a year in the middle.', `It looks cheap at ${times(ev / last)}, but this is a boom year. On an average year it is ${times(v.m)}, and that is the number I would hold against its peers.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const top = r.step(800, 3000, 100), mid = r.step(0.08, 0.14, 0.01); return { sales: [0.72, 0.7, 0.66, 0.8, 0.9].map((k) => Math.round((top * k * r.float(0.96, 1.04)) / 50) * 50).concat(top), margins: [0.95, 0.75, 0.5, 0.9, 1.2, 1.6].map((k) => Math.round(mid * k * r.float(0.9, 1.1) * 100) / 100), m: r.step(6, 9, 0.5) }; }, (v) => { const avg = v.margins.reduce((s, x) => s + x, 0) / 6, n = avg * v.sales[5], ev = n * v.m, now = v.margins[5] * v.sales[5]; return clean(0.01, avg) && whole(n, now) && clean(5, ev) && v.margins[5] === Math.max(...v.margins) && v.margins[4] < v.margins[5] && now / n >= 1.35 && Math.min(...v.margins) >= 0.03; });
    const avg = v.margins.reduce((s, x) => s + x, 0) / 6, sales = v.sales[5], n = avg * sales, now = v.margins[5] * sales, ev = n * v.m, old = v.sales.reduce((s, x, i) => s + x * v.margins[i], 0) / 6;
    return {
      kind: 'number', prompt: `A company ${what}. This is a boom year. Peers trade at ${times(v.m)} EBITDA of a normal year. Use the average margin of the six years on this year’s sales. What is its EBITDA in a normal year, what is the business worth, and what multiple of this year’s EBITDA is that?`,
      show: [{ type: 'table', head: ['', 'Sales, $ in millions', 'EBITDA margin'], rows: years.map((y, i) => [y, whole$(v.sales[i]), pct(v.margins[i])]) }],
      fields: [
        blank('n', 'EBITDA in a normal year', n, 'usdm', { decimals: 0, traps: [trap(now, 'That is this year, at boom margins.'), trap(old, 'That is the average of what it made in the six years. It sells more now, so put the average margin on this year’s sales.')] }),
        blank('ev', 'Enterprise value', ev, 'usdm', { decimals: 0, traps: [trap(now * v.m, 'You put the multiple on a boom year. It would only be worth that if the boom never ended.')] }),
        blank('m', 'As a multiple of this year’s EBITDA', ev / now, 'x', { decimals: 1, traps: [trap(v.m, 'That is on a normal year. This year’s EBITDA is higher.')] }),
      ],
      hints: ['Average the six margins first.', `The average margin is ${pct(avg)}.`],
      solution: solution(`${$(n)} in a normal year, worth ${$(ev)}, which is ${times(ev / now)} this year’s EBITDA.`, [
        step('The average margin over the six years.', `(${v.margins.map((x) => pct(x)).join(' + ')}) / 6 = ${pct(avg)}`), step('On this year’s sales.', `${pct(avg)} * ${$(sales)} = ${$(n)}`), step('At the peers’ multiple.', `${times(v.m)} * ${$(n)} = ${$(ev)}`), step('This year it makes more than that, so on this year the same value looks low.', `${$(ev)} / (${pct(v.margins[5])} * ${$(sales)}) = ${times(ev / now)}`),
      ], 'In a boom, a low multiple is no bargain. The market is looking at a normal year.', `In a normal year it makes about ${$(n)}, so at ${times(v.m)} it is worth ${$(ev)}. That is only ${times(ev / now)} this year’s EBITDA, and it is still a full price. Sales are high in a boom as well, so I would ask what it sells in a normal year.`),
      seconds: 130,
    };
  }),
];
