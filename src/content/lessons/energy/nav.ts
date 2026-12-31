/** An oil field that nobody drills any more: a terminal value makes it worth $703m, and counting to the last barrel $400m. Then the wells still to drill, and what the share price says about them. */
import { many } from '~/core/fmt';
import { range } from '~/core/num';
import { inventory, navFromParts } from '~/finance/energy/nav';
import { annuity, perpetuity, presentValue } from '~/finance/tvm';
import { $, ask, dial, keep, MADE_UP, options, out, pct, play, ps, scale, scene, solution, step, text, type Lesson } from './_kit';

const near = (x: number): string => $(x, 0);
/** The flowing wells: next year’s cash in millions, how much less there is every year after, what a buyer wants, and the growth an ordinary DCF would end with. */
const CASH = 100, FALL = 0.15, RATE = 0.1, GROW = 0.02;
const cashIn = (year: number): number => CASH * (1 - FALL) ** (year - 1);
const WORTH = perpetuity(CASH, RATE, { growth: -FALL });
/** Count so many years, and then let the cash of the last one grow for good. */
function ending(years: number) {
  const counted = annuity(CASH, RATE, years, { growth: -FALL }), after = presentValue(perpetuity(cashIn(years) * (1 + GROW), RATE, { growth: GROW }), RATE, years);
  return { last: cashIn(years), counted, after, total: counted + after };
}
const FIVE = ending(5), ENOUGH = range(26, 5).find((y) => ending(y).after < 10)!;

/** The wells still to drill, and everybody who is paid before the shareholders. */
const PLACES = 100, EACH = 4, PACE = 10, PAPER = PLACES * EACH, OFFICE = 60, PLUG = 20, DEBT = 120, OFF = OFFICE + PLUG + DEBT, SHARES = 40, PRICE = 8;
function company(pace: number, part: number) {
  const i = inventory({ locations: PLACES, perYear: pace, each: EACH, rate: RATE, keep: part });
  return { years: i.years, full: i.value / part, undrilled: i.value, nav: navFromParts({ flowing: WORTH, undrilled: i.value, overhead: OFFICE, plugging: PLUG, netDebt: DEBT, shares: SHARES }) };
}
const HALF = company(PACE, 0.5);

export const lesson: Lesson = {
  id: 'energy.nav',
  title: 'Why does nobody put a terminal value on an oil field?',
  blurb: 'Count the cash until the last barrel, add the wells nobody has drilled yet, and end with a price for one share.',
  minutes: 7,
  steps: [
    text(`An oil producer in the Eagle Ford has stopped drilling. Next year its wells will bring in ${$(CASH)}, after royalties, taxes and running costs. Every year after that it is ${pct(FALL)} less, because the wells are running out.\n\nRenata wants to know what they are worth to a buyer who asks for ${pct(RATE)} a year. “Guess first. Then open Excel.”\n\n> note: ${MADE_UP}`),
    ask({
      kind: 'choice', fixed: true, seconds: 40,
      prompt: 'What are these wells worth today?',
      options: scale([`About ${near(FIVE.counted)}`, `About ${near(WORTH)}`, 'About $700m', 'About $1bn'], 1, [
        `That is the next five years and nothing after them. In year six the wells still bring in ${near(cashIn(6))}.`,
        'That is all of the cash until the wells are empty, with each year brought back to today.',
        `That is what an ordinary DCF gives: five years of cash, and then growth of ${pct(GROW)} a year forever. These wells will never grow again.`,
        `That is ${$(CASH)} a year forever. It would be right if the wells never ran down.`,
      ]),
      solution: solution(`About ${near(WORTH)}.`, [
        step(`Year one brings ${$(CASH)}, year two ${near(cashIn(2))}, year three ${near(cashIn(3))}. Bring each one back to today, and go on until the wells are empty.`),
        step('There is a quick way to add all of that up. Divide next year’s cash by the discount rate and the decline together.', `${$(CASH)} / (${pct(RATE)} + ${pct(FALL)}) = ${near(WORTH)}`),
        step('An ordinary DCF counts five years and puts a [[terminal value]] on the end. Here that gives much more.', `${near(FIVE.counted)} + ${near(FIVE.after)} = ${near(FIVE.total)}`),
      ]),
    }),
    play({
      title: `Where does the extra ${near(FIVE.total - WORTH)} come from?`,
      text: `The ordinary DCF counts five years of cash. Then it takes the cash of the last one and lets it grow ${pct(GROW)} a year forever. Count more years before it does that, and watch what is left of the ${near(FIVE.total)}.`,
      dials: [dial('years', 'Years you count first', 'int', 5, [5, 30, 1])],
      work: ({ years }) => {
        const e = ending(years), all = range(30, 1);
        return {
          out: [out('Cash in the last year', e.last, { decimals: 0 }), out('Those years are worth', e.counted, { decimals: 0 }), out('Terminal value on top', e.after, { decimals: 0 }), out('Both together', e.total, { decimals: 0, strong: true })],
          say: `In year ${years} the wells bring in ${near(e.last)}. The model lets that grow forever, which adds ${near(e.after)}.${years > 5 ? ` The wells are the same, and the answer has come down by ${$(Math.round(FIVE.total) - Math.round(e.total))}.` : ''}`,
          chart: { kind: 'line', title: 'Cash in each year', x: all, xLabel: 'Year', unit: 'usdm', series: [{ name: 'The wells', values: all.map(cashIn) }, { name: 'The model', values: all.map((y) => (y <= years ? cashIn(y) : e.last * (1 + GROW) ** (y - years))) }] },
        };
      },
      goal: {
        text: 'Keep counting until the terminal value adds less than $10m.',
        done: ({ years }) => ending(years).after < 10,
        hint: 'The more years you count, the less cash the last one has for the terminal value to build on.',
        after: `It takes ${ENOUGH} years, and by then the answer is close to ${near(WORTH)}. The extra ${near(FIVE.total - WORTH)} was cash from oil that is not there. A terminal value stands for a business that goes on, and an oil field ends. So the model runs until the last well stops paying, and then it stops.`,
      },
    }),
    scene(
      ['renata', `Fine, ${near(WORTH)}. But the company has ${PLACES} more places to drill. What about those?`],
      ['theo', `They come next. Each one adds ${$(EACH)} on the day it is drilled, after the cost of the well. But they wait their turn, and some of them will disappoint.`],
      ['dana', 'Then take off whoever is paid before the shareholders: the head office, the crews who plug the old wells, and the lenders. Divide the rest by the diluted shares. That is the [[net asset value]], or NAV.'],
    ),
    play({
      title: 'From the wells to one share',
      text: `On paper the undrilled wells are worth ${$(PAPER)}: ${PLACES} of them at ${$(EACH)} each. Head office, plugging and net debt take off ${$(OFF)}, and there are ${SHARES} million shares. Say that it starts to drill again, ${PACE} wells a year. Its shares trade at ${ps(PRICE)}.`,
      dials: [dial('pace', 'Wells drilled a year', 'int', 50, [5, 50, 5]), dial('part', 'Part of them you count', 'pct', 1, [0.1, 1, 0.05], 0)],
      work: ({ pace, part }) => {
        const c = company(pace, part);
        return {
          out: [out('Flowing wells', WORTH, { decimals: 0 }), out('Undrilled wells', c.undrilled, { decimals: 0 }), out('Paid before shareholders', -OFF, { decimals: 0 }), out('One share', c.nav.perShare, { unit: 'ps', strong: true })],
          say: `The drilling takes ${many(c.years, 'year')}, and the waiting takes ${near(PAPER - c.full)} off the ${$(PAPER)}. ${part < 1 ? `You count ${pct(part)} of what is left.` : 'You count all of what is left.'}`,
          chart: { ...c.nav.chart, title: 'The NAV' },
        };
      },
      goal: {
        text: `Set the company’s own pace, ${PACE} wells a year. Then bring one share to within ten cents of the ${ps(PRICE)} it trades at.`,
        done: ({ pace, part }) => pace === PACE && Math.abs(company(pace, part).nav.perShare - PRICE) <= 0.1,
        hint: 'Set the pace first and leave it there. Then count a smaller part of the wells until the last line is close.',
        after: `Drilling only ${PACE} a year turns ${$(PAPER)} into ${near(HALF.full)}, and the market counts about half of that. The flowing wells alone make a share worth ${ps(HALF.nav.flowingOnly)}, so buyers pay about ${ps(PRICE - HALF.nav.flowingOnly)} for wells that nobody has drilled. Before you call the shares cheap, say why half is too little.`,
      },
    }),
    ask((rng) => {
      const pace = rng.pick([10, 12, 15, 20]), years = rng.pick([8, 10, 12]), each = rng.pick([2, 3, 4, 5]), places = pace * years, i = inventory({ locations: places, perYear: pace, each, rate: RATE }), flowing = Math.round((i.today * rng.pick([1.2, 1.5, 1.8])) / 10) * 10;
      return {
        kind: 'choice', seconds: 50,
        prompt: `A classmate sends you a NAV for a gas producer in the Haynesville, which drills ${pace} wells a year. One line has to change. Which one?`,
        show: [{ type: 'table', head: ['', 'Worth today'], rows: [['Flowing wells, until they are empty', $(flowing)], [`${places} undrilled wells at ${$(each)} each`, $(i.today)], ['Head office for 20 years', `($${rng.step(50, 90, 10)}m)`], ['Plugging the wells at the end', `($${rng.step(20, 40, 5)}m)`], ['Net debt', `($${rng.step(150, 300, 10)}m)`]] }],
        options: options('The undrilled wells', `At ${pace} a year, the last ones are ${years} years away. This line has all of them drilled today, and every one of them good.`, [
          ['The flowing wells', 'Their cash runs until they are empty, and nothing is added after that. That is how it should be.'],
          ['The head office', 'The wells pay for pumps and crews out of their own cash. Nobody has paid for the office yet, so it comes off.'],
          ['Plugging the wells', 'Every well has to be sealed when it is finished. The bill comes late, and it does come.'],
        ]),
        solution: solution('The undrilled wells.', [
          step('This is what the classmate did.', `${places} * ${$(each)} = ${$(i.today)}`),
          step(`The company adds ${$(pace * each)} a year for ${years} years. In today’s money that is much less.`, `${$(pace * each)} * (1 - 1 / 1.1^${years}) / 10% = ${near(i.value)}`),
          step('Then take a haircut, because some of the wells will disappoint. A company that drills faster gets more for the same places.'),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 60, seconds: 90,
      prompt: 'Your turn, out loud. “Walk me through a NAV. And why would you not just use a normal DCF?”',
      points: [
        { id: 'flow', must: true, text: 'Flowing wells: forecast the oil, put a price on it, take off royalties, taxes and running costs, and discount at about 10%.' },
        { id: 'drill', must: true, text: 'Undrilled wells: on a schedule, after what they cost, with a haircut.' },
        { id: 'off', must: true, text: 'Take off head office, plugging and net debt, and divide by diluted shares.' },
        { id: 'end', must: true, text: 'No terminal value. The wells run out, so the cash stops.' },
        { id: 'dcf', text: 'It is a DCF too. It ends differently, and it values each group of wells on its own.' },
      ],
      solution: solution('I start with the wells that flow today. I forecast the oil, put a price on it, take off royalties, production taxes and running costs, and discount the cash at about 10% until the wells are empty. Then I add the wells still to drill, on the company’s schedule, after their cost and with a haircut. I take off head office, plugging and net debt, and divide by diluted shares. It’s a DCF, but a normal one ends with a terminal value, and that assumes the business goes on forever. An oil field runs out, so the cash just stops.', [step('Flowing, undrilled, what comes off, one share. Then the reason: it ends.')]),
      follow: [
        { ask: 'Why 10%? Why not the company’s WACC?', answer: 'SEC rules have every company use 10% for its proved reserves, so PV-10 is a number you can compare. It is before income tax, and it is nobody’s own cost of capital. The risk goes into the haircut on undrilled wells. To hold the answer against a share price, I would take off cash income tax too. For a deal I would also run a WACC after tax and show both.' },
        { ask: 'Which oil price do you put in?', answer: 'The futures strip for the next three to five years, and then flat, less what the company loses to location and quality. The company could lock that price in, so nobody has to trust my forecast. Then I show flat cases above and below it, because the price moves the answer more than anything else.' },
        { ask: 'Oil goes up 10% and stays there. Does the value go up 10%?', answer: 'By more. Say the company keeps $50 of a barrel after royalty and production tax, and spends $25 to drill for it and bring it up. 10% more is $55, so the margin goes from $25 to $30, which is 20% more. The debt does not move either, so the shares go up by even more than that.' },
      ],
    }),
    keep('An oil field runs out, so count the cash to the last barrel and stop there. Then add the undrilled wells, after the wait and a haircut, and take off everybody who is paid before the shareholders.'),
  ],
};
