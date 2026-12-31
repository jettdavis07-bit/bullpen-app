/** $700 today or $1,000 in five years, and then a company whose cash comes in every day of the year. */
import { roundTo } from '~/core/num';
import { cagr, futureValue, perpetuity, presentValue } from '~/finance/tvm';
import { valueDcf } from '~/finance/dcf';
import { $, ask, dial, field, keep, n, options, out, pct, play, range, scene, solution, step, sum, text, trap, until, whole, type Lesson } from './_kit';

const NOW = 700, LATER = 1000, YEARS = 5, EVEN = cagr(NOW, LATER, YEARS), dollars = { unit: 'usd', decimals: 0 } as const;
const usd = (x: number): string => `$${Math.round(x).toLocaleString('en-US')}`;
const today = (rate: number): number => presentValue(LATER, rate, YEARS);
/** A year of cash that comes in evenly, day by day, and the same cash counted all at once after so many months. */
const CASH = 120, RATE = 0.1;
const daily = (rate: number): number => sum(range(365, 1).map((d) => presentValue(CASH / 365, rate, d / 365)));
const once = (rate: number, month: number): number => presentValue(CASH, rate, month / 12);
const LIFT = once(RATE, 6) / once(RATE, 12) - 1;
/** Five years of the same cash and a sale at the end, counted at year end and in the middle of each year. */
const PROFIT = 150;
const sale = (mid: boolean) => valueDcf({ forecast: range(5).map(() => CASH), rate: RATE, mid, terminal: { multiple: 8, metric: PROFIT } }).byMultiple!;

export const lesson: Lesson = {
  id: 'dcf.discount',
  title: 'Would you take $700 today, or $1,000 in five years?',
  blurb: 'What a discount rate is, how to use one in your head, and the half year that people forget.',
  minutes: 8,
  steps: [
    text('A friend owes you $1,000, and you agreed that it would be paid back in five years. This morning they call. They could give you $700 today, and then you would be even.\n\nYou are sure that they would pay the full $1,000 if you waited.'),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'What do you have to know before you can answer?',
      options: options('What the $700 could earn in five years', 'If it grows to more than $1,000, take it now. If it does not, wait.', [
        ['Nothing. Money today is always better', 'It is better when the amount is the same. Here you get $300 more for waiting.'],
        ['How much prices will rise by then', 'Prices matter for what you can buy. Both offers are in dollars, and the choice between them turns on what the $700 can earn.'],
        ['Why your friend wants to pay early', 'It may be interesting. It does not change what the two offers are worth to you.'],
      ]),
      solution: solution('What the $700 could earn, on something just as safe.', [
        step(`Say you can earn 4% a year. Then the $700 grows to less than $1,000, and waiting is better.`, `$700 * 1.04^5 = ${usd(futureValue(NOW, 0.04, YEARS))}`),
        step(`Say you can earn 10%. Then it grows to more, and you should take it.`, `$700 * 1.1^5 = ${usd(futureValue(NOW, 0.1, YEARS))}`),
      ]),
    }),
    play({
      title: 'What could you earn elsewhere?',
      text: 'Move the rate you could earn on something just as safe, and see what each offer is worth.',
      dials: [dial('rate', 'What you could earn a year', 'pct', 0.04, [0, 0.12, 0.002], 1)],
      work: (v) => {
        const pv = today(v.rate), gain = pv - NOW, even = Math.abs(gain) < 1;
        return {
          out: [out('The $700, in five years', futureValue(NOW, v.rate, YEARS), dollars), out('The $1,000, worth today', pv, dollars), out('Gained by waiting', even ? 0 : gain, { ...dollars, strong: true })],
          say: even ? 'Both offers are worth the same, to the dollar.' : `At ${pct(v.rate)}, the $1,000 is worth ${usd(pv)} today. ${gain > 0 ? 'Waiting is better.' : 'The $700 is better.'}`,
        };
      },
      goal: {
        text: 'Find the rate at which the two offers are worth the same.',
        done: (v) => Math.abs(today(v.rate) - NOW) < 1,
        hint: 'Raise the rate until there is nothing to gain by waiting.',
        after: `At ${pct(EVEN)} it makes no difference. Earn more than that elsewhere, and you take the $700. Earn less, and you wait. The gap you watched is the [[net present value]], in dollars. The rate that brings it to zero is the [[IRR]].`,
      },
    }),
    {
      type: 'walk', title: 'How the sum works',
      lines: [
        { say: 'Going forward, money grows by the rate once for every year.', math: `$700 * 1.06^5 = ${usd(futureValue(NOW, 0.06, YEARS))}` },
        { say: 'Going back, you divide by the same thing. That is discounting, and the rate you use is the [[discount rate]]: what you could earn elsewhere at the same risk.', math: `$1,000 / 1.06^5 = ${usd(today(0.06))}` },
        { say: `At 6%, a dollar in five years is worth ${n(today(0.06) / 10, 0)} cents today. In a DCF, each year’s cash is brought back like this, and later years lose more.`, math: `1 / 1.06^5 = ${n(1 / 1.06 ** 5, 3)}` },
        { say: `And cash that never stops? Put $125m to work at 8%, and it pays $10m a year without ever running down. So $10m a year forever is worth $125m. Divide by the rate.`, math: `$10m / 8% = ${$(perpetuity(10, 0.08))}` },
      ],
    },
    ask((rng) => {
      const c = until(rng, (r) => ({ one: r.pick([220, 330, 440, 550]), two: r.pick([121, 242, 363, 484]), year: r.pick([5, 6, 12, 15, 20]), r8: r.pick([0.05, 0.08, 0.1]), after: r.pick([54, 108, 216, 270]) }), (d) => whole(d.year / d.r8));
      return {
        kind: 'rapid', seconds: 60,
        prompt: 'What is each of these worth today? Do them in your head.',
        items: [
          { ask: `$${c.one} in one year, at 10%`, answer: c.one / 1.1, unit: 'usd' },
          { ask: `$${c.two} in two years, at 10%`, answer: c.two / 1.21, unit: 'usd' },
          { ask: `$${c.after} in one year, at 8%`, answer: c.after / 1.08, unit: 'usd' },
          { ask: `$${c.year}m a year forever, at ${pct(c.r8)}`, answer: perpetuity(c.year, c.r8), unit: 'usdm' },
        ],
        solution: solution('One year: divide once. Two years: divide twice. Forever: divide by the rate.', [
          step('Two years at 10% is 1.1 times 1.1.', `$${c.two} / 1.21 = $${n(c.two / 1.21)}`),
          step('Forever takes the rate alone.', `$${c.year}m / ${pct(c.r8)} = ${$(perpetuity(c.year, c.r8))}`),
        ]),
      };
    }),
    play({
      title: 'The half year people forget',
      text: `A chain of laundromats makes ${$(CASH)} a year, a little of it every day. Many models count all of it on December 31. You decide in which month to count it, as if it came all at once.`,
      dials: [dial('month', 'Count it after month', 'int', 12, [0, 12, 1]), dial('rate', 'Discount rate', 'pct', RATE, [0.04, 0.16, 0.02], 0)],
      work: (v) => {
        // The difference is taken between the two numbers as they stand on the page, so that it can be checked by eye.
        const right = daily(v.rate), yours = once(v.rate, v.month), off = roundTo(roundTo(yours, 1) - roundTo(right, 1), 1) || 0, when = v.month ? `Counting it after month ${v.month}` : 'Counting it today';
        return {
          out: [out('Worth today, day by day', right), out('With your month', yours, { strong: true }), out('Off by', off)],
          say: Math.abs(off) < 0.15 ? 'That is right, or very nearly. The early days and the late days even out.' : off < 0 ? `${when} makes it wait too long. The year comes out ${$(-off)} too low.` : `${when} brings it in too early. The year comes out ${$(off)} too high.`,
        };
      },
      goal: {
        text: 'Find the month that gives the right answer.',
        done: (v) => v.month === 6,
        hint: 'Some of the cash comes in January and some in December. When does it come on average?',
        after: `The middle of the year, whatever the rate. That is the [[mid-year convention]]: the first year’s cash is half a year away, the second year’s is one and a half. At 10%, each year of the forecast is worth ${pct(LIFT, 0)} more than if you count it in December.`,
      },
    }),
    ask({
      kind: 'choice', seconds: 40,
      prompt: 'You switch a five-year DCF to mid-year. At the end of year five you assume that the company is sold for 8x EBITDA. How many years do you discount the price of that sale?',
      options: options('Five years', 'A sale happens on one day, the last day of year five. The money does not come any earlier.', [
        ['Four and a half years', 'That is right for the cash of year five, which comes in all year. The price of a sale is paid at the end.'],
        ['Five and a half years', 'Mid-year brings cash closer. Nothing in the forecast moves further away.'],
        ['Two and a half years', 'That is the middle of the whole forecast. The sale comes at the end of it.'],
      ]),
      solution: solution('Five. Ask when the money arrives.', [
        step(`Say EBITDA is ${$(PROFIT)} that year. The price is 8 times that, paid on the last day of the year.`, `${$(sale(true).value)} / 1.1^5 = ${$(sale(true).present, 0)}`),
        step('A terminal value from steady growth is different. It stands for cash that comes in all through the later years, so it goes back four and a half. Some people use five for both, so ask how your team does it.'),
      ]),
    }),
    scene(
      ['renata', 'I don’t believe their sales forecast. Put two points on the discount rate.'],
      ['dana', 'Then nobody can see what we don’t believe. If sales will grow 4% and not 8%, let’s put 4% in the forecast, where they can argue with it.'],
      ['theo', 'It also hits the wrong years. A higher rate hardly touches next year’s cash and takes the most off the last one.'],
    ),
    ask({
      kind: 'recall', talk: 30, seconds: 65,
      prompt: 'Out loud. “What is the mid-year convention, and what does it do to the value?”',
      points: [
        { id: 'middle', must: true, text: 'It counts each year’s cash in the middle of the year, because cash comes in all year long.' },
        { id: 'count', must: true, text: 'So you discount by 0.5, 1.5 and 2.5 years, and so on.' },
        { id: 'up', must: true, text: `The value goes up: about ${pct(LIFT, 0)} on the forecast years at a 10% rate.` },
        { id: 'sale', text: 'A sale at the end of the last year is still discounted for the full number of years.' },
      ],
      solution: solution(`It’s a way to discount cash that comes in all through the year. If I count it all on December 31, I make most of it wait too long. So I count each year’s cash in the middle: half a year from now, then one and a half, and so on. That makes the forecast years worth more, about ${pct(LIFT, 0)} at a 10% rate. If the terminal value is a sale at the end of year five, that part is still five years away.`, [step('What it does, how you count, which way the value goes, and the one thing that does not move.')]),
      follow: [
        { ask: 'Why is a dollar today worth more than a dollar a year from now?', answer: `Because I can put it to work in the meantime. At 5%, it is $1.05 by then. So a dollar that comes in a year is worth about ${n(presentValue(100, 0.05, 1), 0)} cents today.` },
        { ask: 'When would you not use mid-year?', answer: 'When most of the cash really does come late in the year, as at a toy maker that sells before the holidays.' },
      ],
    }),
    keep('Cash that comes later is worth less, because of what it could have earned by then. Divide by one plus the rate once for each year you wait, and ask on which day the money really arrives.'),
  ],
};
