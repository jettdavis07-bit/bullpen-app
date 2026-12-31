/** From a multiple of money to a yearly return without a calculator, and then backward, from the return somebody wants to the most they can pay. */
import { roundTo } from '~/core/num';
import { irrFrom, multipleFrom } from '~/finance/returns';
import { $, ask, dial, fact, facts, field, keep, out, pct, play, scale, scene, solution, step, text, times, trap, until, whole, x, type Lesson, type Rng } from './_kit';

const YEARS = 5, PUT = 120, BACK = 300, MULTIPLE = BACK / PUT, IRR = irrFrom(MULTIPLE, YEARS), EVEN = (MULTIPLE - 1) / YEARS;
/** The pairs to know for five years, with the yearly return a person says. */
const PAIRS = [1.5, 2, 2.5, 3, 4].map((m) => ({ m, say: roundTo(irrFrom(m, YEARS), 2) }));

/** The second half: a company that sells for so much, with a loan that does not depend on the price. */
const SALE = 560, OWED = 110, LEFT = SALE - OWED, LOAN = 220, RIVAL = 420;
const canPut = (want: number) => LEFT / multipleFrom(want, YEARS), canPay = (want: number) => canPut(want) + LOAN;

/** The same question with fresh numbers. At 20% a year the check is the amount left, divided by about 2.5; at 15%, by 2; at 25%, by 3. */
const another = (rng: Rng) => until(rng, (r) => {
  const { m, say } = r.pick(PAIRS.filter((p) => p.m === 2 || p.m === 2.5 || p.m === 3)), sale = r.step(400, 900, 20), owed = r.step(60, 240, 20), loan = r.step(120, 300, 20), put = (sale - owed) / m;
  return { m, want: say, sale, owed, loan, put, pay: put + loan };
}, (d) => d.owed < d.loan && Math.abs(d.sale / d.m - (d.sale - d.owed) / (1 + d.want * YEARS)) > 1 && whole(d.put / 10) && d.put >= 0.35 * d.pay && d.put <= 0.6 * d.pay);

export const lesson: Lesson = {
  id: 'lbo.returns',
  title: `${x(MULTIPLE)} your money in five years. What is that a year?`,
  blurb: 'A few pairs of numbers to know by heart, and how to turn a return into a price.',
  minutes: 8,
  steps: [
    text(`Renata is in the elevator with a coffee, holding the door open. “A fund put ${$(PUT)} into a company and got ${$(BACK)} back five years later. What is that a year?”\n\nThere is no time for a calculator.`),
    ask({
      kind: 'choice', fixed: true, seconds: 20,
      prompt: `${$(PUT)} became ${$(BACK)} in five years. What is the yearly return?`,
      options: scale(['About 15%', 'About 20%', 'About 25%', 'About 30%'], 1, [
        `At 15% a year, money doubles in five years. This is more than double.`,
        `At 20% a year, money grows to about 2.5 times in five years.`,
        `At 25% a year, money grows to about three times in five years.`,
        `The gain is 150%, and 150% over five years looks like ${pct(EVEN)} a year. But the gain of the first year earns a return too, and so does the gain of every year after it.`,
      ]),
      solution: solution(`About ${pct(IRR, 0)}.`, [step(`First the multiple.`, `${$(BACK)} // ${$(PUT)} = ${x(MULTIPLE)}`), step('Then you know it or you do not: 2.5 times in five years is about 20% a year. The next step shows why it is less than 30%.')]),
    }),
    play({
      title: 'Let it grow',
      text: `This starts with 30% a year, the answer you get by splitting the gain evenly. Watch what ${$(PUT)} turns into.`,
      dials: [dial('rate', 'Return each year', 'pct', EVEN, [0.05, 0.4, 0.01], 0), dial('years', 'Years', 'int', YEARS, [1, 8, 1])],
      work: ({ rate, years }) => {
        const at = (n: number) => PUT * multipleFrom(rate, n), end = at(years), first = PUT * rate, last = end - at(years - 1), near = Math.abs(end - BACK) <= 3, d = $(first, 0) === $(last, 0) ? 1 : 0;
        return {
          out: [out('Gain in the first year', first, { decimals: d }), out('Gain in the last year', last, { decimals: d }), out('What it becomes', end, { decimals: 0, strong: true }), out('Times the money', end / PUT, { unit: 'x', decimals: 2 })],
          say: years === 1 ? 'With only one year, the gain is the return.'
            : `It gains ${$(first, d)} in year 1 and ${$(last, d)} in year ${years}, because each year’s gain is on everything earned before it.${near ? ` That comes to about ${$(BACK)}.` : ''}`,
          chart: { kind: 'bar', unit: 'usdm', labels: ['Start', ...Array.from({ length: years }, (_, i) => `Year ${i + 1}`)], values: [PUT, ...Array.from({ length: years }, (_, i) => at(i + 1))], highlight: years },
        };
      },
      goal: {
        text: `Find the yearly return that turns ${$(PUT)} into about ${$(BACK)} in five years.`,
        done: ({ rate, years }) => years === YEARS && Math.abs(rate - 0.2) < 1e-9,
        hint: 'Leave the years at five. At 30% it becomes far too much, so come down.',
        after: `It takes 20%. At 30% a year the money would be at ${times(multipleFrom(0.3, YEARS), 1)} by year five. This yearly return is the [[IRR]], and the 2.5 times is the multiple of money, or [[MOIC]].`,
      },
    }),
    {
      type: 'show',
      text: 'Nobody works out a fifth root in an elevator. People learn these pairs for five years, because a buyout is usually planned to last about that long.',
      block: { type: 'table', head: ['In five years', 'A year'], rows: PAIRS.map((p) => [`${x(p.m)} the money`, `about ${pct(p.say, 0)}`]) },
      after: 'For other lengths of time there is a shortcut. Divide 72 by the years, and you have the yearly percent that doubles money. Divide 114, and you have the one that triples it. Doubling in three years is {{ 72 // 3 = 24 }}, so about 24% a year. The exact answer is 26%, because the shortcut runs a little low when returns are high.',
    },
    ask({
      kind: 'rapid', seconds: 60,
      prompt: 'Six quick ones, before the doors close. How much is each of them a year? Within about one point is right. When it is not five years, use 72 or 114 and add a little.',
      items: [
        ['2x in 5 years', 2, 5], ['3x in 5 years', 3, 5], ['2.5x in 5 years', 2.5, 5], ['2x in 4 years', 2, 4], ['4x in 5 years', 4, 5], ['3x in 7 years', 3, 7],
      ].map(([q, m, n]) => ({ ask: q as string, answer: irrFrom(m as number, n as number), unit: 'pct' as const, within: { abs: 0.0125 } })),
      solution: solution('About 15%, 25%, 20%, 19%, 32% and 17%.', [step('The ones for five years are the pairs from the table.'), step('For 2x in 4 years, divide 72 and add a little.', '72 // 4 = 18'), step('For 3x in 7 years, divide 114 and add a little.', '114 // 7 = 16.3')]),
    }),
    scene(
      ['renata', 'One fund doubled its money in three years. Another made three times in six. Who did better?'],
      ['theo', 'The first made 26% a year and the second 20%. But the second got more for each dollar it put in. The IRR says how fast, and the multiple says how much.'],
      ['dana', 'So ask what the first fund did with its money after year three. If it sat in the bank, the slow one wins. That is why people want to hear both numbers.'],
    ),
    play({
      title: 'Now turn it around: what can you pay?',
      text: `Your fund wants to buy a company. In five years it should sell for ${$(SALE)} and still owe ${$(OWED)}, so ${$(LEFT)} will be yours. Lenders will give you ${$(LOAN)} today. They go by what the company earns, so the loan stays the same whatever you pay.`,
      dials: [dial('want', 'Return you want each year', 'pct', 0.25, [0.1, 0.35, 0.01], 0)],
      work: ({ want }) => {
        const pay = canPay(want), gap = pay - RIVAL;
        return {
          out: [out('Yours in year 5', LEFT, { decimals: 0, linked: true }), out('It has to become', multipleFrom(want, YEARS), { unit: 'x', decimals: 2 }), out('So you can put in', canPut(want), { decimals: 0 }), out('With the loan, you can pay', pay, { decimals: 0, strong: true })],
          say: gap > 0 ? `You can pay ${$(pay, 0)}, which beats the other fund by ${$(gap, 0)}.` : `You can pay ${$(pay, 0)}. The other fund offers ${$(-gap, 0)} more.`,
        };
      },
      goal: {
        text: `Another fund has offered ${$(RIVAL)}. Beat it, and keep the highest return you can.`,
        done: ({ want }) => Math.abs(want - 0.17) < 1e-9,
        hint: 'A lower return means that each dollar of year five is worth more to you today. Come down one point at a time.',
        after: `At 17% you can pay ${$(canPay(0.17), 0)}. The company did not get better on the way down from 25%. You agreed to earn less. When two funds have the same plan for a company and the same loan, the one that wants less wins.`,
      },
    }),
    ask((rng) => {
      const d = another(rng), left = d.sale - d.owed;
      return {
        kind: 'number', seconds: 75,
        prompt: `You expect to sell a company in five years. You want ${pct(d.want, 0)} a year. What is the most you can put in, and what is the most you can pay?`,
        show: [facts([fact('It should sell for', d.sale, 'usdm'), fact('Still owed then', d.owed, 'usdm'), fact('Lenders give you today', d.loan, 'usdm')])],
        fields: [
          field('put', 'The most you can put in', d.put, 'usdm', { within: { rel: 0.02 }, traps: [trap(d.sale / d.m, 'The lenders are paid first. Take off what is still owed before you work back to today.'), trap(left / (1 + d.want * YEARS), `Adding ${pct(d.want, 0)} five times leaves out what each year’s gain earns. Divide by ${d.m}.`)] }),
          field('pay', 'The most you can pay', d.pay, 'usdm', { within: { rel: 0.02 }, traps: [trap(d.sale / d.m + d.loan, 'You counted the lenders’ part of the sale as yours.'), trap(d.sale / d.m, `That asks the lenders’ money to earn ${pct(d.want, 0)} as well. Only your own money has to.`)] }),
        ],
        hints: ['Start in year five. How much of the sale is yours?', `${pct(d.want, 0)} a year for five years is about ${times(d.m, 1)} the money. So divide by ${d.m}.`],
        solution: solution(`About ${$(d.put)} of your own, and ${$(d.pay)} with the loan.`, [
          step('What is yours in year five.', `${$(d.sale)} - ${$(d.owed)} = ${$(left)}`),
          step(`At ${pct(d.want, 0)} a year your money has to become ${times(d.m, 1)} as much, so divide.`, `${$(left)} // ${d.m} = ${$(d.put)}`),
          step('Add what the lenders give you.', `${$(d.put)} + ${$(d.loan)} = ${$(d.pay)}`),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 35, seconds: 75,
      prompt: 'Out loud. “What is the difference between IRR and the multiple of money? And why do you want both?”',
      points: [
        { id: 'moic', must: true, text: 'The multiple says how many times the money came back.' },
        { id: 'irr', must: true, text: 'IRR is the yearly rate, so it depends on how long it took.' },
        { id: 'example', text: 'An example with numbers, such as 2.5 times: 20% a year over five years, and 36% over three.' },
        { id: 'both', must: true, text: 'Why both: a high rate for a short time can still be few dollars, and a high multiple can take very long.' },
      ],
      solution: solution(`The multiple says how many times I got my money back, and IRR says how fast, as a yearly rate. Say I put in ${$(PUT)} and get ${$(BACK)}. That is 2.5 times. Over five years it is about 20% a year, over three it is ${pct(irrFrom(2.5, 3), 0)}, and over ten it is under 10%. I want both, because a quick sale can show a high IRR on very few dollars.`, [step('Say what each one measures, then use one example for both.')]),
      follow: [
        { ask: 'You double your money in five years. What is that a year? And if you triple it?', answer: 'About 15% for double and about 25% for triple.' },
        { ask: 'You sell for the same amount, two years later than planned. What changes?', answer: `The multiple stays the same and the IRR falls. 2.5 times in seven years is only ${pct(irrFrom(2.5, 7), 0)} a year.` },
      ],
    }),
    keep('Over five years, 2x is about 15% a year, 2.5x is 20%, 3x is 25% and 4x is 32%. To find the most you can pay, start at the sale and work back to today.'),
  ],
};
