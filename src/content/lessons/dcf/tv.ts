/** Elevators in office buildings: how much of the value nobody has forecast, and what growth is hiding inside a multiple. */
import { ECONOMY, valueDcf } from '~/finance/dcf';
import { $, ask, dial, field, keep, last, n, near, options, out, pct, play, range, scale, scene, solution, step, text, trap, until, whole, x, type Lesson } from './_kit';

const RATE = 0.09, GROWTH = 0.025, FIVE = [36, 37, 38, 39, 40], EBITDA = 70, FAIR = 9;
/** The same company, forecast for more years. After year five the cash grows as fast as the terminal value says it will. */
const forecast = (years: number) => valueDcf({ forecast: [...FIVE, ...range(years - 5, 1).map((i) => last(FIVE) * (1 + GROWTH) ** i)], rate: RATE, terminal: { growth: GROWTH } });
/** The value at the end of year five, both ways, and what each way takes for granted about the other. */
function both(growth: number, multiple: number) {
  const { byGrowth, byMultiple } = valueDcf({ forecast: FIVE, rate: RATE, terminal: { growth, multiple, metric: EBITDA } });
  return { grown: byGrowth!.value, sold: byMultiple!.value, needs: byMultiple!.growth!, stands: byGrowth!.multiple! };
}
/** The first length of forecast that leaves less than half of the value after it. */
const MORE = range(16, 5).find((y) => forecast(y).terminalShare! < 0.5)!, LONG = forecast(MORE);
const NOW = forecast(5), SHARE = NOW.terminalShare!, TV = both(GROWTH, FAIR), HIGH = 13, OTHER = both(GROWTH, HIGH);
/** A forecast whose last year buys less equipment than it wears out, and what that adds to the value at the end of it. */
const SHORT = { worn: 40, bought: 30 }, GIFT = ((SHORT.worn - SHORT.bought) * (1 + GROWTH)) / (RATE - GROWTH);

export const lesson: Lesson = {
  id: 'dcf.tv',
  title: `${pct(SHARE, 0)} of the value comes after the forecast. Is that bad?`,
  blurb: 'Where the terminal value comes from, two ways to get it, and how each one checks the other.',
  minutes: 7,
  steps: [
    text(`You have valued a company that looks after elevators in office buildings. You forecast its free cash flow for five years, from ${$(FIVE[0])} up to ${$(last(FIVE))} a year. For all the years after that you used one number, the [[terminal value]].\n\nAt a discount rate of ${pct(RATE)}, the whole company comes to ${near(NOW.ev)}, and ${near(NOW.terminalPresent)} of it is the terminal value. Renata looks at the page for four seconds. “${pct(SHARE, 0)} of this is years you never forecast. Can you forecast more of them?”`),
    ask({
      kind: 'choice', fixed: true, seconds: 35,
      prompt: `You could forecast ${MORE} years, with the cash growing ${pct(GROWTH)} a year after year five, as you had assumed anyway. Make a guess: what would happen to the ${near(NOW.ev)}?`,
      options: scale(['It would fall.', 'It would stay the same.', 'It would rise.'], 1, [
        'The terminal value gets smaller, and the forecast years make up for all of it.',
        `Years 6 to ${MORE} were counted already. They only move from the terminal value into the forecast.`,
        `More years of forecast do not mean more cash. Years 6 to ${MORE} were already in the terminal value.`,
      ]),
      solution: solution(`It would stay at ${near(NOW.ev)}.`, [
        step('With five years, this is the forecast and what comes after it.', `${n(NOW.forecastPresent, 1)} + ${n(NOW.terminalPresent, 1)} = ${n(NOW.ev, 1)}`),
        step(`With ${MORE} years, more of the same cash is in the first part.`, `${n(LONG.forecastPresent, 1)} + ${n(LONG.terminalPresent, 1)} = ${n(LONG.ev, 1)}`),
      ]),
    }),
    play({
      title: 'So forecast more years',
      text: `See how far you have to go to bring the ${pct(SHARE, 0)} down. After year five, cash flow grows ${pct(GROWTH)} a year.`,
      dials: [dial('years', 'Years in the forecast', 'int', 5, [5, 20, 1])],
      work: (v) => {
        const d = forecast(v.years);
        return {
          out: [out('From the forecast years', d.forecastPresent, { decimals: 0 }), out('From the years after it', d.terminalPresent, { decimals: 0 }), out('Share after the forecast', d.terminalShare!, { unit: 'pct', decimals: 0 }), out('The whole company', d.ev, { decimals: 0, strong: true })],
          say: `With ${v.years} years forecast, ${near(d.terminalPresent)} of the value comes after them.`,
          chart: { kind: 'stack', title: 'Where the value comes from', labels: [5, 10, 15, 20].map((y) => `${y} years`), series: [{ name: 'Forecast years', values: [5, 10, 15, 20].map((y) => forecast(y).forecastPresent) }, { name: 'After them', values: [5, 10, 15, 20].map((y) => forecast(y).terminalPresent) }], unit: 'usdm' },
        };
      },
      goal: {
        text: 'Get less than half of the value to come after the forecast.',
        done: (v) => forecast(v.years).terminalShare! < 0.5,
        hint: 'Keep adding years, and watch the last line while you do.',
        after: `It takes ${MORE} years, and the company is still worth ${near(NOW.ev)}. The share tells you where the forecast stops. It says nothing about whether the answer is right. For that, look at how the one big number was made.`,
      },
    }),
    {
      type: 'walk', title: 'Two ways to make that number',
      lines: [
        { say: `**Growth.** Suppose the cash grows ${pct(GROWTH)} a year forever, so year 6 brings $41m. A buyer who wants ${pct(RATE)} a year gets ${pct(GROWTH)} of it from growth, so the cash has to supply the other ${pct(RATE - GROWTH)}.`, math: `40 * (1 + 2.5%) / (9% - 2.5%) = ${n(TV.grown, 0)}` },
        { say: `**A multiple.** Suppose somebody buys the company on the last day of year 5. Similar companies sell for ${x(FAIR)} [[EBITDA]], and in year 5 it makes ${$(EBITDA)}.`, math: `${FAIR} * ${EBITDA} = ${n(TV.sold, 0)}` },
        { say: 'Either way, that is what it is worth at the end of year 5. Bring it back five years, like the cash of year 5.', math: `${n(TV.grown, 0)} / 1.09^5 = ${n(NOW.terminalPresent, 0)}` },
      ],
    },
    ask((rng) => {
      const c = until(rng, (r) => ({ flow: r.step(15, 90, 5), g: r.pick([0.02, 0.025, 0.03]), rate: r.pick([0.08, 0.09, 0.1, 0.11, 0.12]) }), (d) => whole((d.flow * (1 + d.g)) / (d.rate - d.g)) && !(d.flow === 40 && d.rate === RATE));
      const { byGrowth } = valueDcf({ forecast: [c.flow, c.flow, c.flow, c.flow, c.flow], rate: c.rate, terminal: { growth: c.g } }), value = byGrowth!.value, today = byGrowth!.present;
      return {
        kind: 'number', seconds: 80,
        prompt: `Your turn. Free cash flow in year 5 is ${$(c.flow)}, and after that it grows ${pct(c.g)} a year forever. The discount rate is ${pct(c.rate)}. A calculator is fine.`,
        fields: [
          field('value', 'Terminal value, in year 5', value, 'usdm', { decimals: 0, traps: [trap(c.flow / (c.rate - c.g), 'You used the cash of year 5. The first cash a buyer gets is year 6, one year of growth later.'), trap((c.flow * (1 + c.g)) / c.rate, 'You divided by the discount rate alone. Take the growth off it first.')] }),
          field('today', 'The same, today', today, 'usdm', { decimals: 0, traps: [trap(today / (1 + c.rate), 'You went back six years. The formula gives the value one year before the first cash you put in, so it stands at year 5.'), trap(value, 'That is what it is worth in year 5. Bring it back to today.')] }),
        ],
        hints: ['Grow the cash once to get year 6. Then divide by the discount rate less the growth.', 'The answer stands at the end of year 5, so go back five years.'],
        solution: solution(`${near(value)} in year 5, which is ${near(today)} today.`, [
          step('The cash of year 6, over the gap between the two rates.', `${c.flow} * (1 + ${pct(c.g)}) / (${pct(c.rate)} - ${pct(c.g)}) = ${n(value, 0)}`),
          step('Go back five years. The cash is from year 6, and the value stands one year before it.', `${n(value, 0)} / (1 + ${pct(c.rate)})^5 = ${n(today, 0)}`),
        ]),
      };
    }),
    play({
      title: 'Two bankers and one company',
      text: `Another bank has valued the same elevators. They sell the company in year 5 at ${x(HIGH)} EBITDA, because that is what one like it sold for last month. You are at ${pct(GROWTH)} growth. In year 5 you are ${near(OTHER.sold - OTHER.grown)} apart.`,
      dials: [dial('growth', 'Growth forever', 'pct', GROWTH, [0, 0.05, 0.005], 1), dial('multiple', 'Multiple of EBITDA', 'x', HIGH, [6, 15, 0.5], 1)],
      work: (v) => {
        const t = both(v.growth, v.multiple), needs = Math.round(t.needs * 1000) / 1000;
        return {
          out: [out('In year 5, by growth', t.grown, { decimals: 0 }), out('In year 5, by multiple', t.sold, { decimals: 0 }), out('Multiple this growth gives', t.stands, { unit: 'x' }), out('Growth this multiple needs', t.needs, { unit: 'pct', strong: true })],
          say: needs < 0 ? `A price of ${x(v.multiple)} means the cash shrinks ${pct(-needs)} a year, forever.` : `A price of ${x(v.multiple)} only makes sense if cash flow grows ${pct(needs)} a year, forever.${needs > ECONOMY ? ' That is faster than the economy grows over the long run.' : ''}`,
        };
      },
      goal: {
        text: 'Bring the two values within $15m of each other, with growth of 3% or less.',
        done: (v) => { const t = both(v.growth, v.multiple); return Math.abs(t.grown - t.sold) < 15 + 1e-6 && v.growth < 0.03 + 1e-9; },
        hint: 'The last line turns the multiple into a growth rate. Bring that one down.',
        after: `Every multiple has a growth rate inside it. ${x(HIGH)} needs ${pct(OTHER.needs)} a year forever. Over the long run the whole US economy grows about 4% a year with inflation counted, and nothing can outgrow the economy forever. When two methods disagree, turn one into the other and ask which one you believe.`,
      },
    }),
    scene(
      ['renata', 'Couldn’t you just take the average of the two?'],
      ['dana', 'If one of them has a bad number in it, an average keeps half of the mistake. Find it first.'],
      ['theo', 'And look at the last year of the forecast. Whatever is in it is taken to go on forever.'],
    ),
    ask({
      kind: 'choice', seconds: 40,
      prompt: 'This is the last year of another forecast. The company is growing, and the terminal value will repeat this year forever. Which line would you change first?',
      show: [{ type: 'table', head: ['Year 5', ''], rows: [['Sales growth', '2.5%'], ['EBITDA margin, same as last year', '18%'], ['Depreciation', `$${SHORT.worn}m`], ['Capital spending', `$${SHORT.bought}m`], ['Increase in working capital', '$3m']] }],
      options: options(`Capital spending of $${SHORT.bought}m`, `It uses up $${SHORT.worn}m of equipment a year and buys only $${SHORT.bought}m. A growing company cannot do that forever.`, [
        ['Sales growth of 2.5%', 'That is a rate a company can keep up. It is a little slower than the economy.'],
        ['An EBITDA margin of 18%', 'It is where it was the year before, so nothing says it is unusual.'],
        ['The $3m of working capital', 'A company that grows needs a little more of it every year. This one has it.'],
      ]),
      solution: solution('Capital spending. It should be at least as high as depreciation, and higher if the company grows.', [
        step(`Bringing it up to depreciation takes $${SHORT.worn - SHORT.bought}m a year out of the cash flow.`),
        step(`That looks small. At a ${pct(RATE)} discount rate and ${pct(GROWTH)} growth, it had put ${near(GIFT)} on the terminal value.`, `10 * (1 + 2.5%) / (9% - 2.5%) = ${n(GIFT, 0)}`),
      ]),
    }),
    ask({
      kind: 'recall', talk: 35, seconds: 70,
      prompt: 'Out loud. “What is a terminal value, and how do you get one?”',
      points: [
        { id: 'what', must: true, text: 'What the company is worth at the end of the forecast. It stands for all the years after it.' },
        { id: 'ways', must: true, text: 'Two ways: cash that grows slowly forever, or a multiple of the last year’s EBITDA.' },
        { id: 'today', must: true, text: 'It has to be brought back to today, from the last year of the forecast.' },
        { id: 'check', text: `One checks the other: find the growth a multiple needs. ${x(HIGH)} needs ${pct(OTHER.needs)}, which is too much.` },
      ],
      solution: solution(`It’s what the company is worth at the end of the forecast, and it stands for every year after that. I get it two ways. Say cash flow in year five is ${$(last(FIVE))}. Growing ${pct(GROWTH)} forever at a ${pct(RATE)} discount rate, that’s about ${near(TV.grown)}. Or I take ${x(FAIR)} EBITDA of ${$(EBITDA)}, which is ${near(TV.sold)}. Then I discount it back five years, to about ${near(NOW.terminalPresent)}. If the two methods disagree, I check what growth the multiple needs.`, [step('What it is, the two ways, back to today, and the check.')]),
      follow: [
        { ask: `It is ${pct(SHARE, 0)} of your value. Doesn’t that worry you?`, answer: `No. That is normal for five years of forecast, because most of a company’s cash comes later. If I forecast ${MORE} years, it is less than half, and the value is the same. It tells me to spend my time on the growth rate and the last year.` },
        { ask: 'Why not grow it 5% forever?', answer: 'It would outgrow the economy, which grows about 4% a year with inflation over the long run. People mostly use 2% to 3%.' },
      ],
    }),
    keep('Most of a DCF sits in the terminal value, and that is normal. Get it two ways, turn the multiple into a growth rate, and ask whether you believe that rate forever.'),
  ],
};
