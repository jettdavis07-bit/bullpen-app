/** Terminal value: the two methods, what a multiple says about growth, how much of the answer it is, and whether the last year is fit to repeat. */
import { roundTo } from '~/core/num';
import { ECONOMY, valueDcf } from '~/finance/dcf';
import { growthFactor, perpetuity, presentValue } from '~/finance/tvm';
import { companyName, drill, fact, facts, options, solution, step, trap, type Drill, type Rich, type Trap } from '~/drills/kit';
import { $, addsUp, ask, blank, cardSteps, draw, even, num, oneYear, pct, ps, times, whole } from './_kit';

const WORD: Record<number, string> = { 5: 'five', 7: 'seven', 8: 'eight', 10: 'ten' };
const near = (x: number): string => $(Math.round(x));
/** What common slips make of the growth formula. */
const growthTraps = (flow: number, rate: number, g: number): Trap[] => [
  trap(flow / (rate - g), 'You used the last forecast year. The formula wants the year after it, so grow the cash flow once first.'),
  trap((flow * (1 + g)) / rate, 'You left out the growth. Take it off WACC before you divide.'),
  trap((flow * (1 + g)) / (rate + g), 'You added the growth to WACC. Take it off.'),
  trap((flow * (1 + g) ** 2) / (rate - g), 'You grew the cash flow twice. The formula needs one year after the forecast, so once is enough.'),
];
/** What common slips make of discounting it. */
const todayTraps = (value: number, rate: number, years: number): Trap[] => [
  trap(value, `That is what it is worth at the end of year ${WORD[years]}. Bring it back to today.`),
  trap(presentValue(value, rate, years + 1), `You went back ${years + 1} years. A terminal value stands at the end of year ${years}, even when it is worked out from the cash flow of year ${years + 1}.`),
  trap(presentValue(value, rate, years - 1), `You went back ${years - 1} years. The value is at the end of year ${years}.`),
  trap(value / (1 + rate), `You went back one year. It is ${WORD[years]} years away.`),
];
const grow = (flow: number, g: number) => step('Grow the last cash flow once. That is the first year the forecast does not have.', `${$(flow)} * ${num(1 + g, 3)} = ${$(flow * (1 + g))}`);
const byGrowth = (flow: number, rate: number, g: number) => step('Divide it by WACC less growth.', `${$(flow * (1 + g))} / (${pct(rate)} - ${pct(g)}) = ${near(perpetuity(flow * (1 + g), rate, { growth: g }))}`);
const back = (value: number, rate: number, years: number, say = `That is worth so much at the end of year ${WORD[years]}. Bring it back ${WORD[years]} years.`) => step(say, `${near(value)} / (1 + ${pct(rate)})^${years} = ${near(presentValue(value, rate, years))}`);

/** Lines of a last forecast year. Each one either can go on forever or cannot. */
const LINES: Record<'fine' | 'not', { text: (n: (from: number, to: number, by: number) => number) => string; why: Rich }>[] = [
  { fine: { text: (n) => `Free cash flow grows ${n(2, 3, 0.5)}% a year from then on`, why: 'That is no faster than the whole economy, so it can go on.' }, not: { text: (n) => `Free cash flow grows ${n(6, 9, 1)}% a year from then on`, why: 'A company that outgrows the economy forever ends up larger than the economy.' } },
  { fine: { text: (n) => `Capital spending is ${n(1.1, 1.2, 0.1)} times depreciation`, why: 'That replaces what wears out and pays for a little growth.' }, not: { text: (n) => `Capital spending is only ${n(40, 70, 10)}% of depreciation`, why: 'Its equipment wears out faster than it is replaced. One day there is nothing left to work with.' } },
  { fine: { text: () => 'Working capital grows along with sales', why: 'More sales tie up more money in stock and with customers.' }, not: { text: (n) => `Working capital shrinks and frees up $${n(5, 30, 5)}m of cash`, why: 'There is only so much to free up. After that, a company that grows usually needs more of it.' } },
  { fine: { text: (n) => `The EBITDA margin is ${n(16, 22, 1)}%, its average over ten years`, why: 'Good and bad years are both in it.' }, not: { text: (n) => `The EBITDA margin is ${n(28, 35, 1)}%, the best it has ever had`, why: 'Best years end. Take a margin that it earns on average.' } },
  { fine: { text: () => 'It pays tax at the full 25%', why: 'That is what a company with steady profits pays.' }, not: { text: (n) => `It pays ${n(5, 12, 1)}% tax, thanks to losses from earlier years`, why: 'Old losses get used up. After that it pays the full rate.' } },
  { fine: { text: () => 'Repairs that are needed every year are in the costs', why: 'They will be there next year too, so they belong in the year you repeat.' }, not: { text: (n) => `It sold some land for $${n(10, 60, 5)}m, and that is in the cash flow`, why: 'It can sell the land once. The formula would sell it again every year.' } },
  { fine: { text: (n) => `Sales growth has come down to ${n(2, 3, 0.5)}%`, why: 'The company has settled, and the formula can take over.' }, not: { text: (n) => `Sales are still growing ${n(10, 18, 1)}%`, why: 'Growth like that takes years to come down. Make the forecast longer first.' } },
  { fine: { text: () => 'Prices for what it sells are close to their ten-year average', why: 'So the year is neither a boom nor a slump.' }, not: { text: () => 'Prices for what it sells are at a ten-year high', why: 'A boom ends. On these prices the terminal value would be far too high.' } },
];

export const drills: Drill[] = [
  drill('dcf.tv/both', 'Terminal value, both ways', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const c = draw(rng, (r) => ({ flow: r.step(20, 200, 10), g: r.pick([0.02, 0.025, 0.03]), rate: r.step(0.07, 0.12, 0.005) }), (c) => even(1, c.flow * (1 + c.g)) && whole((c.flow * (1 + c.g)) / (c.rate - c.g))), next = c.flow * (1 + c.g), tv = perpetuity(next, c.rate, { growth: c.g });
      return {
        kind: 'number', prompt: rng.pick([
          `${name} makes ${$(c.flow)} of free cash flow in the last year of your forecast. After that it grows ${pct(c.g)} a year forever. WACC is ${pct(c.rate)}. What is the terminal value?`,
          `“${name} makes ${$(c.flow)} of free cash flow in year five. WACC is ${pct(c.rate)}, and growth after that is ${pct(c.g)}. What’s it worth at the end of year five?”`,
          `Your forecast for ${name} ends with ${$(c.flow)} of free cash flow. Growth from there is ${pct(c.g)} a year, and WACC is ${pct(c.rate)}. Work out the terminal value.`,
        ]),
        fields: [
          blank('next', 'Cash flow in the year after', next, 'usdm', { decimals: 1, traps: [trap(c.flow, 'That is the last year of the forecast. The formula wants the year after it.')] }),
          blank('tv', 'Terminal value', tv, 'usdm', { decimals: 0, traps: growthTraps(c.flow, c.rate, c.g) }),
        ],
        hints: ['The formula needs the first cash flow that your forecast does not have.', `That is ${$(next)}. Divide it by ${pct(c.rate)} less ${pct(c.g)}.`],
        solution: solution(`The terminal value is ${$(tv)}.`, [grow(c.flow, c.g), byGrowth(c.flow, c.rate, c.g)], 'Terminal value is next year’s cash flow over WACC less growth.', `I grow the last cash flow once, to ${$(next)}, and divide by WACC less growth, which is ${pct(c.rate - c.g)}. That gives ${$(tv)} at the end of the last forecast year, so it still has to be discounted to today.`),
        seconds: 40,
      };
    }
    const full = (c: { flow: number; pace: number; n: number; rate: number; g: number; multiple: number; ebitda: number; owed: number }) => valueDcf({ forecast: Array.from({ length: c.n }, (_, k) => Math.round(c.flow / growthFactor(c.pace, c.n - 1 - k))), rate: c.rate, terminal: { growth: c.g, multiple: c.multiple, metric: c.ebitda }, claims: { debt: c.owed } });
    const c = draw(rng, (r) => { const ebitda = r.step(60, 400, 10); return { ebitda, flow: Math.round((ebitda * r.step(0.4, 0.6, 0.05)) / 5) * 5, g: r.pick([0.02, 0.025, 0.03]), rate: r.step(0.08, 0.12, 0.005), multiple: r.step(7, 14, 0.5), n: level === 2 ? r.pick([5, 7, 10]) : 5, pace: r.pick([0.04, 0.06, 0.08, 0.1]), owed: r.step(0, 6, 1) * 50, shares: r.step(20, 120, 10) }; }, (c) => { const a = (c.flow * (1 + c.g)) / (c.rate - c.g), b = c.ebitda * c.multiple; return whole(a, b) && even(2, c.flow * (1 + c.g)) && b / a > 0.8 && b / a < 1.35 && Math.abs(b / a - 1) > 0.03 && c.owed > 0 && c.owed < 2.5 * c.ebitda && (level === 2 || [full(c)].every((v) => [v.byGrowth!, v.byMultiple!].every((x) => addsUp(0, x.ev, x.present, v.forecastPresent)))); });
    const v = full(c), G = v.byGrowth!, M = v.byMultiple!, next = c.flow * (1 + c.g);
    if (level === 2) return {
      kind: 'number', prompt: rng.pick([`The forecast for ${name} stops after year ${WORD[c.n]}. Work out the terminal value both ways, and then what the first one is worth today.`, `Put a terminal value on ${name} at the end of year ${WORD[c.n]}, once with each method. Then bring the one from growth back to today.`]),
      show: [facts([fact(`Free cash flow, year ${c.n}`, c.flow, 'usdm', 0), fact(`EBITDA, year ${c.n}`, c.ebitda, 'usdm', 0), fact('WACC', pct(c.rate)), fact('Growth after that', pct(c.g)), fact('Exit multiple, on EBITDA', times(c.multiple))])],
      fields: [
        blank('growth', 'Terminal value from growth', G.value, 'usdm', { decimals: 0, traps: growthTraps(c.flow, c.rate, c.g) }),
        blank('multiple', 'Terminal value from the multiple', M.value, 'usdm', { decimals: 0, traps: [trap(c.multiple * c.flow, 'You put the multiple on free cash flow. It is a multiple of EBITDA.'), trap(M.value * (1 + c.g), 'You grew it by a year. An exit multiple goes on the last forecast year itself.')] }),
        blank('today', 'The one from growth, worth today', G.present, 'usdm', { decimals: 0, traps: [...todayTraps(G.value, c.rate, c.n), trap(M.present, 'That is the one from the multiple.')] }),
      ],
      hints: ['One method starts from next year’s cash flow. The other starts from EBITDA in the last forecast year.', `Next year’s cash flow is ${$(next)}. The terminal value stands at the end of year ${WORD[c.n]}, so it comes back ${WORD[c.n]} years.`],
      solution: solution(`${$(G.value)} from growth and ${$(M.value)} from the multiple. The first is worth ${near(G.present)} today.`, [grow(c.flow, c.g), byGrowth(c.flow, c.rate, c.g), step('The other way, ask what a buyer would pay for EBITDA in the last forecast year.', `${$(c.ebitda)} * ${num(c.multiple)} = ${$(M.value)}`), back(G.value, c.rate, c.n, `Both stand at the end of year ${WORD[c.n]}. Bring the first one back ${WORD[c.n]} years.`)], 'The growth method uses the cash flow of the year after, and is still discounted from the end of the last year.', `From growth I get ${$(next)} over ${pct(c.rate - c.g)}, which is ${$(G.value)}. From the multiple, ${times(c.multiple)} EBITDA of ${$(c.ebitda)} is ${$(M.value)}. ${G.value > M.value ? `Growth comes out higher here, because the multiple only stands for about ${pct(roundTo(M.growth!, 3))} of growth.` : `The multiple comes out higher here, because it stands for about ${pct(roundTo(M.growth!, 3))} of growth.`} The first one is worth ${near(G.present)} today.`),
      seconds: 110,
    };
    const two = (f: (x: typeof G) => number, decimals: number, unit: 'usdm' | 'ps', traps: (x: typeof G) => (Trap | false)[]) => [G, M].map((x) => ask(f(x), unit, { decimals, traps: traps(x) })), given = (x: number) => ({ given: x, unit: 'usdm' as const, decimals: 0 }), price = (x: typeof G) => x.equity / c.shares;
    return {
      kind: 'grid', prompt: `Finish the DCF of ${name} twice, once with growth of ${pct(c.g)} and once with an exit multiple of ${times(c.multiple)} EBITDA. In year five it makes ${$(c.flow)} of free cash flow and ${$(c.ebitda)} of EBITDA. WACC is ${pct(c.rate)}, and there are ${c.shares}m diluted shares.`,
      head: ['', 'Growth', 'Multiple'],
      rows: [
        { label: 'Terminal value', cells: [ask(G.value, 'usdm', { decimals: 0, traps: growthTraps(c.flow, c.rate, c.g) }), ask(M.value, 'usdm', { decimals: 0, traps: [trap(c.multiple * c.flow, 'You put the multiple on free cash flow. It goes on EBITDA.')] })] },
        { label: 'Worth today', cells: two((x) => x.present, 0, 'usdm', (x) => todayTraps(x.value, c.rate, 5)) },
        { label: 'Forecast years, worth today', cells: [given(v.forecastPresent), given(v.forecastPresent)] },
        { label: 'Enterprise value', cells: two((x) => x.ev, 0, 'usdm', (x) => [trap(x.present, 'You left out the five forecast years.'), trap(x.value + v.forecastPresent, 'You added the terminal value before discounting it.')]), total: true },
        { label: 'Less: net debt', cells: [given(c.owed), given(c.owed)] },
        { label: 'Value per share', cells: two(price, 2, 'ps', (x) => [trap(x.ev / c.shares, 'You forgot the net debt. Lenders are paid before shareholders.'), trap((x.ev + c.owed) / c.shares, 'You added the net debt. Going down to equity value it comes off.')]), total: true },
      ],
      hints: ['Start with the top row. Growth uses the cash flow of year six, and the multiple uses the EBITDA of year five.', `The terminal values are ${$(G.value)} and ${$(M.value)}. Both come back five years.`],
      solution: solution(`${ps(roundTo(price(G), 2))} a share from growth and ${ps(roundTo(price(M), 2))} from the multiple.`, [
        grow(c.flow, c.g), byGrowth(c.flow, c.rate, c.g), step('The multiple goes on EBITDA in year five.', `${$(c.ebitda)} * ${num(c.multiple)} = ${$(M.value)}`), back(G.value, c.rate, 5, 'Bring the first back five years.'), back(M.value, c.rate, 5, 'And the second.'),
        step('Add the forecast years.', `${near(G.present)} + ${near(v.forecastPresent)} = ${near(G.ev)}, ${near(M.present)} + ${near(v.forecastPresent)} = ${near(M.ev)}`), step('Take off the net debt and divide by the shares.', `(${near(G.ev)} - ${$(c.owed)}) / ${c.shares}m = ${ps(roundTo(price(G), 2))}, (${near(M.ev)} - ${$(c.owed)}) / ${c.shares}m = ${ps(roundTo(price(M), 2))}`),
        step(`Then compare what the two assume. ${times(c.multiple)} EBITDA stands for growth of about ${pct(roundTo(M.growth!, 3))} forever, against the ${pct(c.g)} in the first column.`),
      ], 'Work it out both ways, and explain the gap with the growth that the multiple stands for.', `I get ${ps(roundTo(price(G), 2))} from growth and ${ps(roundTo(price(M), 2))} from the multiple. The multiple stands for about ${pct(roundTo(M.growth!, 3))} of growth forever, and I used ${pct(c.g)}. That is why the two differ.`),
      seconds: 200,
    };
  }),

  drill('dcf.tv/implied', 'The growth inside a multiple', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const c = draw(rng, (r) => ({ ebitda: r.step(40, 400, 10), flow: r.step(20, 240, 10), g: r.pick([0.02, 0.025, 0.03]), rate: r.step(0.08, 0.12, 0.005), peers: r.step(6, 14, 0.5) }), (c) => { const tv = (c.flow * (1 + c.g)) / (c.rate - c.g), m = tv / c.ebitda; return even(2, c.flow * (1 + c.g)) && whole(tv) && even(1, m) && c.flow / c.ebitda >= 0.4 && c.flow / c.ebitda <= 0.65 && Math.abs(c.peers / m - 1) < 0.5 && Math.abs(c.peers - m) >= 0.5; });
      const v = valueDcf({ forecast: [c.flow], rate: c.rate, terminal: { growth: c.g, metric: c.ebitda } }).byGrowth!, m = roundTo(v.multiple!, 9), high = m > c.peers;
      return {
        kind: 'number', prompt: `You put a terminal value on ${name} with the growth method. Your associate asks: “What multiple of EBITDA is that?”`,
        show: [facts([fact('Free cash flow, last forecast year', c.flow, 'usdm', 0), fact('EBITDA, last forecast year', c.ebitda, 'usdm', 0), fact('Growth after that', pct(c.g)), fact('WACC', pct(c.rate)), fact('Similar companies trade at', times(c.peers))])],
        fields: [
          blank('tv', 'Terminal value', v.value, 'usdm', { decimals: 0, traps: growthTraps(c.flow, c.rate, c.g) }),
          blank('multiple', 'Multiple of EBITDA', m, 'x', { decimals: 1, traps: [trap(v.value / c.flow, 'You divided by free cash flow. The multiple is on EBITDA.'), trap(c.flow / (c.rate - c.g) / c.ebitda, 'You left out one year of growth in the cash flow.'), trap(m / (1 + c.g), 'You divided by next year’s EBITDA. An exit multiple goes on the last forecast year.')] }),
        ],
        hints: ['Get the terminal value first. Then ask how many times EBITDA it is.', `The terminal value is ${$(v.value)}. EBITDA is ${$(c.ebitda)}.`],
        solution: solution(`${times(m)} EBITDA.`, [grow(c.flow, c.g), byGrowth(c.flow, c.rate, c.g), step('See how many times EBITDA that is.', `${$(v.value)} / ${$(c.ebitda)} = ${times(m)}`), step(`Similar companies trade at ${times(c.peers)} today. ${high ? `Yours has grown up by then, so ${times(m)} asks a lot. Look at the growth and at WACC again.` : `A company that has settled down often fetches less than that, so ${times(m)} is easy to defend.`}`)], 'Turn every terminal value into the other method’s number, and ask whether you believe that too.', `The terminal value is ${$(v.value)}, which is ${times(m)} EBITDA. Similar companies trade at ${times(c.peers)}. ${high ? 'Mine is above that, for a company that has stopped growing fast, so I would look at my growth rate and WACC again.' : 'Mine is below that, which makes sense for a company that has stopped growing fast.'}`),
        seconds: 70,
      };
    }
    const c = draw(rng, (r) => ({ g: r.pick([0.01, 0.015, 0.02, 0.03, 0.045, 0.05, 0.055, 0.06]), rate: r.step(0.08, 0.12, 0.005), flow: r.step(20, 200, 5), multiple: r.step(6, 16, 0.5) }), (c) => { const tv = (c.flow * (1 + c.g)) / (c.rate - c.g), e = tv / c.multiple; return whole(tv, e) && c.rate - c.g >= 0.03 && c.flow / e >= 0.35 && c.flow / e <= 0.65; });
    const tv = (c.flow * (1 + c.g)) / (c.rate - c.g), ebitda = roundTo(tv / c.multiple, 9), last = { forecast: [c.flow], rate: c.rate }, M = valueDcf({ ...last, terminal: { multiple: c.multiple, metric: ebitda } }).byMultiple!, g = roundTo(M.growth!, 9), steady = valueDcf({ ...last, terminal: { growth: 0.03, metric: ebitda } }).byGrowth!, much = g > ECONOMY, slow = g < 0.02;
    return {
      kind: 'number', prompt: rng.pick([`An analyst put an exit multiple of ${times(c.multiple)} EBITDA on ${name}. How fast does free cash flow have to grow, forever, for that to be right? And what multiple would growth of 3% give?`, `“${times(c.multiple)} EBITDA in the last year for ${name}. What growth are you really assuming?” Work it out. Then say what multiple 3% would give.`]),
      show: [facts([fact('EBITDA, last forecast year', ebitda, 'usdm', 0), fact('Free cash flow, last forecast year', c.flow, 'usdm', 0), fact('WACC', pct(c.rate))])],
      fields: [
        blank('g', 'Growth inside the multiple', g, 'pct', { decimals: 1, traps: [trap(c.rate - c.flow / tv, 'That is the quick way: WACC less this year’s cash over the value. It is a good first answer. The exact one uses next year’s cash, which is a little more.'), trap(c.flow / tv, 'That is what the cash alone pays a buyer. Growth has to bring in the rest of WACC.'), trap((tv * c.rate - c.flow) / (tv - c.flow), 'You took the cash flow off the bottom. It has to be added.')] }),
        blank('steady', 'Multiple that 3% growth gives', steady.multiple!, 'x', { decimals: 1, traps: [trap(c.flow / (c.rate - 0.03) / ebitda, 'You left out one year of growth in the cash flow.'), trap(steady.value / c.flow, 'You divided by free cash flow. The multiple is on EBITDA.')] }),
      ],
      hints: [`At ${times(c.multiple)}, the terminal value is ${$(tv)}. Put that into the growth formula and solve it for growth.`, `For a quick answer: the cash pays ${pct(roundTo(c.flow / tv, 3))} and a buyer wants ${pct(c.rate)}, so growth has to bring in the rest. The exact answer is a little lower.`],
      solution: solution(`${pct(g)} a year forever. Growth of 3% would give ${times(roundTo(steady.multiple!, 1))}.`, [
        step('The multiple gives the terminal value.', `${$(ebitda)} * ${num(c.multiple)} = ${$(tv)}`), step('Solve the growth formula for growth.', 'g = (TV * WACC - FCF) / (TV + FCF)'), step('Put the numbers in.', `(${$(tv)} * ${pct(c.rate)} - ${$(c.flow)}) / (${$(tv)} + ${$(c.flow)}) = ${pct(g)}`),
        step(much ? `Nothing grows ${pct(g)} forever, because over the long run the whole economy grows less than that. The multiple is too high for a company that has settled down.` : slow ? `Prices alone usually rise faster than ${pct(g)} a year. The multiple is careful, and a higher one could be defended.` : `A company can keep ${pct(g)} up, since the whole economy grows at least that fast in most years. The multiple holds.`),
        step('Now the other way, with 3%.', `${$(c.flow)} * 1.03 / (${pct(c.rate)} - 3%) / ${$(ebitda)} = ${times(roundTo(steady.multiple!, 1))}`),
      ], 'Every exit multiple has a growth rate inside it. Work it out, and ask whether the company could keep it up.', `${times(c.multiple)} is a terminal value of ${$(tv)}. With WACC at ${pct(c.rate)}, that only works if cash flow grows ${pct(g)} a year forever. ${much ? `That is faster than the economy grows over the long run, so I would bring the multiple down. At 3% growth it would be about ${times(roundTo(steady.multiple!, 1))}.` : slow ? 'Prices alone usually rise faster than that, so the multiple is careful.' : 'That is no faster than the economy, so I am comfortable with it.'}`),
      seconds: 130,
    };
  }),

  drill('dcf.tv/share', 'How much is terminal value', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const c = draw(rng, (r) => ({ n: r.pick([5, 7, 10]), rate: r.pick([0.08, 0.09, 0.1, 0.11, 0.12]), tv: r.step(400, 4000, 100), first: r.step(100, 1500, 20) }), (c) => { const s = presentValue(c.tv, c.rate, c.n), x = s / (s + c.first); return x >= 0.45 && x <= 0.85 && c.first / c.n < c.tv * 0.075 && c.first / c.n > c.tv * 0.03; }), present = presentValue(c.tv, c.rate, c.n), ev = present + c.first;
      return {
        kind: 'number', prompt: rng.pick([`“How much of the value of ${name} is terminal value?” Work it out from the model’s summary.`, `Your MD does not like DCFs, and asks how much of the value of ${name} comes from the years after the forecast.`]),
        show: [facts([fact('Forecast years, worth today', c.first, 'usdm', 0), fact(`Terminal value, end of year ${c.n}`, c.tv, 'usdm', 0), fact('WACC', pct(c.rate))])],
        fields: [
          blank('present', 'Terminal value, worth today', present, 'usdm', { decimals: 0, traps: todayTraps(c.tv, c.rate, c.n) }),
          blank('ev', 'Enterprise value', ev, 'usdm', { decimals: 0, traps: [trap(c.tv + c.first, 'You added money from the end of the forecast to money today. Discount it first.')] }),
          blank('share', 'Share that is terminal value', present / ev, 'pct', { decimals: 0, traps: [trap(c.tv / (c.tv + c.first), 'You used the terminal value before discounting it. That makes it look larger than it is.'), trap(c.first / ev, 'That is the share of the forecast years.'), trap(present / c.first, 'You divided by the forecast years. Divide by the whole value.')] }),
        ],
        hints: ['Both parts have to be in today’s money before you compare them.', `Bring ${$(c.tv)} back ${WORD[c.n]} years at ${pct(c.rate)}.`],
        solution: solution(`${pct(roundTo(present / ev, 2))} of it.`, [back(c.tv, c.rate, c.n, `Bring the terminal value back ${WORD[c.n]} years.`), step('Add the forecast years.', `${near(present)} + ${$(c.first)} = ${near(ev)}`), step('Take its share.', `${near(present)} / ${near(ev)} = ${pct(roundTo(present / ev, 2))}`)], 'Compare the two parts in today’s money.', `About ${pct(roundTo(present / ev, 2))}. That is normal, because the forecast is ${WORD[c.n]} years long and the company goes on for much longer. So I would check the terminal value a second way before I trust the total.`),
        seconds: 70,
      };
    }
    const c = draw(rng, (r) => ({ flow: r.step(10, 120, 5), g: r.pick([0.02, 0.03]), rate: r.step(0.07, 0.12, 0.01) }), (c) => whole(c.flow / (c.rate - c.g)) && c.rate - c.g >= 0.04), run = (n: number) => valueDcf({ forecast: Array.from({ length: n }, (_, k) => c.flow * growthFactor(c.g, k)), rate: c.rate, terminal: { growth: c.g } }), five = run(5), ten = run(10), both = [five, ten];
    const line = (f: (v: typeof five) => number, unit: 'usdm' | 'pct', traps: (v: typeof five, n: number) => (Trap | false)[]) => both.map((v, k) => ask(f(v), unit, { decimals: 0, traps: traps(v, k ? 10 : 5) }));
    return {
      kind: 'grid', prompt: `${name} will make ${$(c.flow)} of free cash flow next year, and that grows ${pct(c.g)} a year forever. WACC is ${pct(c.rate)}. One analyst forecasts five years and another forecasts ten. After that both use the growth formula. Fill in both columns.`,
      head: ['', 'Five years', 'Ten years'],
      rows: [
        { label: 'Terminal value, end of last year', cells: line((v) => v.byGrowth!.value, 'usdm', (v, n) => [trap(c.flow * growthFactor(c.g, n - 1) / (c.rate - c.g), `You used the cash flow of year ${n}. The formula wants the year after.`), trap(c.flow / (c.rate - c.g), 'That is the value today. The cash flow has to grow until the forecast ends.')]) },
        { label: 'Terminal value, worth today', cells: line((v) => v.byGrowth!.present, 'usdm', (v, n) => todayTraps(v.byGrowth!.value, c.rate, n)) },
        { label: 'Forecast years, worth today', cells: both.map((v) => ({ given: v.forecastPresent, unit: 'usdm' as const, decimals: 0 })) },
        { label: 'Enterprise value', cells: line((v) => v.ev, 'usdm', (v) => [trap(v.byGrowth!.value + v.forecastPresent, 'You added the terminal value before discounting it.')]), total: true },
        { label: 'Share that is terminal value', cells: line((v) => v.terminalShare!, 'pct', (v) => [trap(v.byGrowth!.value / (v.byGrowth!.value + v.forecastPresent), 'You used the terminal value before discounting it.'), trap(v.forecastPresent / v.ev, 'That is the share of the forecast years.')]) },
      ],
      hints: ['The five-year column needs the cash flow of year six. The ten-year column needs year eleven.', `Year six is ${$(roundTo(c.flow * growthFactor(c.g, 5), 1))} and year eleven is ${$(roundTo(c.flow * growthFactor(c.g, 10), 1))}. Divide each by ${pct(c.rate - c.g)}.`],
      solution: solution(`Both get ${$(five.ev)}. Terminal value is ${pct(roundTo(five.terminalShare!, 2))} of it in one model and ${pct(roundTo(ten.terminalShare!, 2))} in the other.`, [
        ...both.map((v, k) => { const n = k ? 10 : 5; return step(`Year ${k ? 'eleven' : 'six'} is next year’s cash flow, grown ${WORD[n]} times. Divide it by WACC less growth.`, `${$(c.flow)} * ${num(1 + c.g, 2)}^${n} / (${pct(c.rate)} - ${pct(c.g)}) = ${near(v.byGrowth!.value)}`); }),
        back(five.byGrowth!.value, c.rate, 5, 'Bring the first back five years.'), back(ten.byGrowth!.value, c.rate, 10, 'Bring the second back ten years.'), step('Add the forecast years.', both.map((v) => `${near(v.byGrowth!.present)} + ${near(v.forecastPresent)} = ${near(v.ev)}`).join(', ')), step('The company is the same, so the value is the same. A longer forecast only moves some years from one part to the other.'),
      ], 'The share that is terminal value depends on how long the forecast is. It says little about whether the value is right.', `Both models give ${$(five.ev)}. With five years the terminal value is ${pct(roundTo(five.terminalShare!, 2))} of it, and with ten years ${pct(roundTo(ten.terminalShare!, 2))}. So a high share does not make a DCF wrong. What matters is whether the growth and WACC behind it make sense.`),
      seconds: 190,
    };
  }),

  drill('dcf.tv/set-up', 'Which sum is right?', [1, 2], (rng, level) => {
    const name = companyName(rng), ebitda = rng.step(100, 400, 20), c = { flow: roundTo(ebitda * rng.pick([0.4, 0.45, 0.5, 0.55, 0.6]), 0), g: rng.pick([0.02, 0.025, 0.03]), rate: rng.step(0.08, 0.12, 0.005), ebitda, multiple: rng.step(7, 14, 0.5), n: rng.pick([5, 7, 10]) };
    const top = `${$(c.flow)} * ${num(1 + c.g, 3)}`, less = `(${pct(c.rate)} - ${pct(c.g)})`, over = `(1 + ${pct(c.rate)})`, sum = (s: string): Rich => `{{ ${s} }}`, given = `${$(c.flow)} of free cash flow in year ${WORD[c.n]}`, grows = `growing ${pct(c.g)} a year after that`;
    if (level === 1) return {
      kind: 'choice', prompt: rng.pick([`${name} makes ${given}, ${grows}. WACC is ${pct(c.rate)}. Which sum gives its terminal value at the end of year ${WORD[c.n]}?`, `Year ${WORD[c.n]} is the last one in your forecast for ${name}. It makes ${given}, ${grows}, and WACC is ${pct(c.rate)}. Which of these is the terminal value?`]),
      options: options(sum(`${top} / ${less}`), 'Next year’s cash flow over WACC less growth.', rng.some<[Rich, Rich]>([
        [sum(`${$(c.flow)} / ${less}`), 'This uses the last forecast year. The formula wants the year after it.'], [sum(`${top} / ${pct(c.rate)}`), 'The growth is missing below the line. This is the value of a cash flow that never grows again.'],
        [sum(`${top} / (${pct(c.rate)} + ${pct(c.g)})`), 'Growth comes off WACC. Adding it would make a growing company worth less.'], [sum(`${$(c.flow)} * ${num(1 + c.rate, 3)} / ${less}`), 'This grows the cash flow at WACC. It grows at its own rate.'],
      ], 3)),
      hints: ['Which year’s cash flow goes on top?', 'The first year after the forecast goes on top. WACC less growth goes below.'],
      solution: solution('Next year’s cash flow over WACC less growth.', [step(`Whoever buys at the end of year ${WORD[c.n]} gets the cash that comes after it. So grow the last cash flow once.`, `${top} = ${$(c.flow * (1 + c.g))}`), step('Divide by WACC less growth.', `${$(c.flow * (1 + c.g))} / ${less} = ${near(perpetuity(c.flow * (1 + c.g), c.rate, { growth: c.g }))}`)], 'Terminal value is next year’s cash flow over WACC less growth.', 'Somebody who buys the company at the end of the forecast gets the cash that comes after it. So the first cash flow in the formula is the one after the last year, and that is divided by WACC less growth.'),
      seconds: 25,
    };
    const mid = rng.chance(0.6), way = rng.pick(['growth', 'multiple'] as const), value = way === 'growth' ? perpetuity(c.flow * (1 + c.g), c.rate, { growth: c.g }) : c.ebitda * c.multiple, early = `${c.n - 1}.5`, tv = way === 'growth' ? `${top} / ${less}` : `${$(c.ebitda)} * ${num(c.multiple)}`, t = way === 'growth' && mid ? c.n - 0.5 : c.n;
    const at = (power: string | null, top = tv): Rich => sum(power === null ? top : way === 'growth' ? `${top} * 1 / ${over}^${power}` : `${top} / ${over}^${power}`);
    const wrong: [Rich, Rich][] = [
      ...(mid || way === 'growth' ? [[at(t === c.n ? early : `${c.n}`), way === 'growth' ? (mid ? 'The cash comes through the year, so this formula’s answer stands half a year before the end of the forecast.' : 'Nothing here says the cash comes in mid-year, so go back the full number of years.') : 'A sale happens at the end of the last year. Mid-year discounting does not move it.'] as [Rich, Rich]] : []),
      [at(`${c.n + 1}`), way === 'growth' ? `That goes back too far. The formula uses the cash flow of year ${c.n + 1}, but its answer stands a year before that cash comes in.` : `That is one year too many. The sale is at the end of year ${c.n}.`], [at(null), 'That is the terminal value itself. It still has to come back to today.'],
      way === 'growth' ? [at(`${t}`, `${$(c.flow)} / ${less}`), 'This uses the last forecast year. Grow it once first.'] : [sum(`${$(c.flow)} * ${num(c.multiple)} / ${over}^${c.n}`), 'The multiple is on EBITDA. This puts it on free cash flow.'],
    ];
    return {
      kind: 'choice', prompt: `${name} makes ${$(c.ebitda)} of EBITDA and ${given}, the last one in the forecast. WACC is ${pct(c.rate)}${way === 'growth' ? `, and cash flow grows ${pct(c.g)} a year after that` : `, and you use an exit multiple of ${times(c.multiple)} EBITDA`}. ${mid ? 'Cash comes in evenly through each year, so you discount from the middle of the year.' : 'You discount from the end of each year.'} Which sum gives what the terminal value is worth today?`,
      options: options(at(`${t}`), way === 'growth' ? (mid ? `The growth formula carries on with the same mid-year cash, so it goes back ${t} years.` : `The answer of the formula stands at the end of year ${WORD[c.n]}.`) : `A sale happens at the end of year ${WORD[c.n]}, whatever the cash does in between.`, rng.some(wrong, 3)),
      hints: ['First the terminal value itself. Then ask how many years away it stands.', way === 'growth' ? (mid ? 'With cash in the middle of each year, the growth formula’s answer stands half a year before the end.' : `It uses the cash flow of year ${c.n + 1}, and its answer stands one year before that.`) : 'When in the year does a sale happen?'],
      solution: solution(`Go back ${t} years.`, [step(way === 'growth' ? 'First the terminal value, from next year’s cash flow.' : 'First the terminal value. The multiple goes on EBITDA.', `${tv} = ${near(value)}`), step(way === 'growth' ? (mid ? `Every cash flow comes in mid-year, and that goes on after the forecast. So the formula’s answer stands at ${t} years.` : `Its answer stands one year before the first cash flow it uses, which is the end of year ${WORD[c.n]}.`) : `A buyer pays at the end of year ${WORD[c.n]}.${mid ? ' Mid-year discounting changes the forecast years and leaves this alone.' : ''}`, `${near(value)} / ${over}^${t} = ${near(presentValue(value, c.rate, t))}`)], 'With mid-year discounting, a terminal value from growth goes back half a year less. One from a multiple still goes back the full number of years.', way === 'growth' ? `I grow the last cash flow once, divide by WACC less growth, and discount the answer by ${t} years. ${mid ? 'It is half a year less than the full forecast, because the cash after it also comes in mid-year.' : 'The formula’s answer stands at the end of the forecast, even though it uses the cash flow of the year after.'}` : `The terminal value is ${times(c.multiple)} EBITDA, and I discount it by ${c.n} years. ${mid ? 'Mid-year discounting does not change that, because a sale happens at the end of the last year.' : 'That is when the sale happens.'}`),
      seconds: 50,
    };
  }),

  drill('dcf.tv/last-year', 'Is the last year normal?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level < 3) {
      const count = level === 1 ? 6 : 8, half = count / 2, picked = rng.some(level === 1 ? LINES.slice(0, 6) : LINES, count), n = (from: number, to: number, by: number) => roundTo(rng.step(from, to, by), 2);
      const cards = rng.shuffle(picked.map((line, k) => { const bin = k < half ? 'fine' : 'not', x = line[bin]; return { text: x.text(n), bin, why: x.why }; }));
      return {
        kind: 'sort', prompt: rng.pick([`This is the last year of your forecast for ${name}. A terminal value repeats it forever. Which lines can go on forever, and which cannot?`, `Before you put a terminal value on ${name}, look at the last year. Which of these could stay like that forever?`, `The terminal value of ${name} will be built on its last forecast year. Go through the lines. Which ones can you repeat forever?`]),
        bins: [{ id: 'fine', label: 'Can go on forever' }, { id: 'not', label: 'Cannot go on' }], cards,
        hints: ['The formula takes one year and repeats it forever. Ask of each line whether that could happen.', 'Look for anything that runs out, gets used up or only happens once.'],
        solution: solution('The last year has to look like a normal one, because the terminal value repeats it forever.', cardSteps(cards), 'Before you use a terminal value, make the last year a normal year: steady growth, average margins, full tax, and capital spending a little above depreciation.', 'I want the last year to look like a normal year: growth no faster than the economy, margins at their average, the full tax rate, working capital that grows with sales, and capital spending a little above depreciation. Anything that happens once comes out.'),
        seconds: level === 1 ? 45 : 65,
      };
    }
    const c = draw(rng, (r) => ({ ebitda: r.step(100, 500, 10), da: r.step(20, 100, 10), low: r.pick([0.3, 0.4, 0.5, 0.6]), high: r.pick([1.1, 1.2]), tied: r.step(2, 12, 1), g: r.pick([0.02, 0.025, 0.03]), rate: r.step(0.08, 0.12, 0.005), tax: 0.25 }), (c) => { const k = (1 + c.g) / (c.rate - c.g), f = (c.ebitda - c.da) * 0.75 + c.da - c.tied, n = f - c.da * c.high; return whole(n, n * k, (f - c.da * c.low) * k) && c.da >= 0.12 * c.ebitda && c.da <= 0.3 * c.ebitda && n > 0; });
    const year = oneYear({ ...c, capex: c.da * c.low }), normal = oneYear({ ...c, capex: c.da * c.high }), at = (f: number) => perpetuity(f * (1 + c.g), c.rate, { growth: c.g }), off = at(year.flow) - at(normal.flow);
    return {
      kind: 'number', prompt: `The draft DCF of ${name} ends with a year in which it bought little new equipment. To stay in business it will have to spend ${num(c.high)} times its depreciation. After the forecast, cash flow grows ${pct(c.g)} a year, and WACC is ${pct(c.rate)}. What terminal value should it have, and how far off is the draft?`,
      show: [{ type: 'table', head: ['$ in millions', 'Last year of the draft'], rows: [['EBITDA', c.ebitda], ['Depreciation', c.da], ['EBIT', year.ebit], ['Tax at 25%', -year.taxes], ['Capital spending', -year.capex], ['Increase in net working capital', -c.tied], ['Unlevered free cash flow', year.flow]], decimals: 0 }],
      fields: [
        blank('normal', 'Free cash flow in a normal year', normal.flow, 'usdm', { decimals: 0, traps: [trap(year.flow - c.da * c.high, 'You took off the new spending and left the old in. Swap one for the other.'), trap(year.flow, 'That is the draft. Put in the spending it needs.')] }),
        blank('tv', 'Terminal value on a normal year', at(normal.flow), 'usdm', { decimals: 0, traps: [...growthTraps(normal.flow, c.rate, c.g), trap(at(year.flow), 'That is on the draft’s cash flow.')] }),
        blank('off', 'The draft is too high by', off, 'usdm', { decimals: 0, traps: [trap(year.flow - normal.flow, 'That is the difference in one year. The formula repeats it forever.'), trap(at(year.flow), 'That is the draft’s whole terminal value.')] }),
      ],
      hints: ['Swap the draft’s capital spending for what the company needs every year.', `It needs ${$(normal.capex)} a year, and the draft has ${$(year.capex)}. So a normal year makes ${$(normal.capex - year.capex)} less.`],
      solution: solution(`${$(at(normal.flow))}. The draft is ${$(off)} too high.`, [
        step('What it has to spend every year.', `${$(c.da)} * ${num(c.high)} = ${$(normal.capex)}`), step('Swap that for what the draft has.', `${$(year.flow)} + ${$(year.capex)} - ${$(normal.capex)} = ${$(normal.flow)}`), step('Put the growth formula on the normal year.', `${$(normal.flow)} * ${num(1 + c.g, 3)} / (${pct(c.rate)} - ${pct(c.g)}) = ${$(at(normal.flow))}`), step('And on the draft’s year.', `${$(year.flow)} * ${num(1 + c.g, 3)} / (${pct(c.rate)} - ${pct(c.g)}) = ${$(at(year.flow))}`), step(`One year’s ${$(normal.capex - year.capex)} of missing spending is repeated forever.`, `${$(at(year.flow))} - ${$(at(normal.flow))} = ${$(off)}`),
      ], 'Whatever is odd about the last year, the terminal value repeats forever. Fix the year first.', `The draft spends ${$(year.capex)} on equipment while ${$(c.da)} wears out, and that cannot go on. With ${$(normal.capex)} of spending, a normal year makes ${$(normal.flow)} of free cash flow and the terminal value is ${$(at(normal.flow))}. The draft is ${$(off)} too high, all from one line.`),
      seconds: 130,
    };
  }),
];
