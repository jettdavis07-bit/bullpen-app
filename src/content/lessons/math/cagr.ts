/** Bicycle helmets: sales doubled in six years, and sixteenfold in 24. Where the 72 comes from, where it runs low, and why big jumps are only doublings to count. */
import { cap } from '~/core/fmt';
import { irrFrom } from '~/finance/returns';
import { cagr, futureValue, yearsToDouble, yearsToReach } from '~/finance/tvm';
import { $, ask, dial, keep, many, n, out, pct, per, play, scale, scene, solution, sprint, step, text, word, type Lesson, type Quick, type Rng } from './_kit';

/** Sales in millions: in the first year, six years ago and now. */
const FIRST = 5, BEFORE = 40, NOW = 80, AGE = 24, SIX = 6, PAST = 0.12;
const POINT = { abs: 0.0125 };

/** Doubling so often in so many years: how long each one takes, what 72 says about it, and the truth. */
function doublings(count: number, years: number) {
  const each = years / count, quick = 0.72 / each, real = cagr(1, 2 ** count, years);
  return { each, quick, real, low: real - quick };
}

/** Quick ones that start from the numbers on a page, so the first thing to see is whether it doubled, tripled or both. */
function quick(rng: Rng): Quick[] {
  const [a, ya] = [rng.pick([15, 20, 30, 35, 45]), rng.pick([7, 8, 9, 12])], g = rng.pick([0.04, 0.06, 0.08, 0.09, 0.12]), [t, yt] = [rng.pick([10, 20, 30]), rng.pick([8, 10, 12])], [f, yf] = [rng.pick([10, 15, 25]), rng.pick([12, 16, 18, 24])];
  const [rate, years, times] = rng.pick([[0.08, 27, 3], [0.06, 24, 2], [0.09, 24, 3], [0.08, 36, 4], [0.12, 12, 2]]), [fast, add] = rng.pick([[3, 2], [4, 1]]);
  return [
    { ...per(`Sales go from ${$(a)} to ${$(2 * a)} in ${ya} years. Growth a year`, irrFrom(2, ya), `They double. 72 over ${ya} is ${n(72 / ya)}.`), within: POINT },
    { ask: `At ${pct(g)} a year, years until sales double`, answer: yearsToDouble(g).exact, unit: 'years', within: { abs: 0.35, rel: 0.05 }, trick: `72 over ${n(g * 100)} is ${n(0.72 / g)}.` },
    { ...per(`Sales go from ${$(t)} to ${$(3 * t)} in ${yt} years. Growth a year`, irrFrom(3, yt), `They triple. 114 over ${yt} is ${n(114 / yt)}.`), within: POINT },
    { ...per(`EBITDA goes from ${$(f)} to ${$(4 * f)} in ${yf} years. Growth a year`, irrFrom(4, yf), `It doubles twice, so each doubling takes ${yf / 2} years. 72 over ${yf / 2} is ${n(144 / yf)}.`), within: POINT },
    { ask: `At ${pct(rate)} a year for ${years} years, how many times as big`, answer: futureValue(1, rate, years), unit: 'x', within: { rel: 0.05 }, trick: `72 over ${n(100 * rate)} is ${n(0.72 / rate)}, so each doubling takes ${n(0.72 / rate)} years. That makes ${word(times)} doublings: ${Array.from({ length: times }, (_, i) => 2 ** (i + 1)).join(', ')}.` },
    { ...per(`Money doubles in ${fast} years. Growth a year`, irrFrom(2, fast), `72 over ${fast} is ${72 / fast}. That is fast, so add ${word(add)}: ${72 / fast + add}%.`), within: POINT },
  ];
}

export const lesson: Lesson = {
  id: 'math.cagr',
  title: 'It doubled in six years. How fast is that a year?',
  blurb: 'Two numbers to know by heart, and how to count when something grew far more than double.',
  minutes: 7,
  steps: [
    text(`Hollis reads aloud from the first page of a company profile. “Bicycle helmets. Sales have doubled in six years, from ${$(BEFORE)} to ${$(NOW)}.”\n\nHe looks up at you. “How fast is that a year?”`),
    ask({
      kind: 'choice', fixed: true, seconds: 25,
      prompt: `From ${$(BEFORE)} to ${$(NOW)} in six years. How fast did sales grow a year?`,
      options: scale(['About 6%', 'About 9%', 'About 12%', 'About 17%'], 2, [
        `At 6% a year it takes ${n(yearsToReach(2, 0.06), 0)} years to double. They did it in half the time.`,
        `At 9% a year it takes ${n(yearsToReach(2, 0.09), 0)} years to double. They were faster.`,
        'Each year’s growth also grows in the years after it, so this is enough.',
        `That is 100% split evenly over six years. But every year starts from a bigger number, and at 17% they would be at ${$(futureValue(BEFORE, 0.17, SIX), 0)}.`,
      ]),
      solution: solution('About 12%.', [
        step('Divide 72 by the years it took to double.', '72 / 6 = 12'),
        step('The even split is a quick check. The real rate is always below it.', '100% / 6 = 16.7%'),
        step('This yearly rate is the [[CAGR]], the steady growth that takes you from the first number to the last. The next step shows where the 72 comes from.'),
      ]),
    }),
    play({
      title: 'Where does the 72 come from?',
      text: 'Move the growth, and see how long sales take to double. Then watch what you get when you multiply the two.',
      dials: [dial('grow', 'Growth a year', 'pct', 0.05, [0.01, 0.3, 0.01], 0)],
      work: ({ grow }) => {
        const years = yearsToReach(2, grow), product = grow * 100 * years, p = Math.round(product);
        return {
          out: [out('Years to double', years, { unit: 'num' }), out('Growth times years', product, { unit: 'num', decimals: 0, strong: true })],
          say: `At ${pct(grow)} a year, sales double in about ${many(years, 'year')}. Growth times years is ${p}${p === 72 ? '.' : p < 72 ? ', a bit below 72.' : p < 75 ? ', a bit above 72.' : ' by now, so the rule of 72 runs a little low.'}`,
        };
      },
      goal: {
        text: 'What does the rule say for doubling in four years? Start there, and then find the real answer.',
        done: ({ grow }) => Math.abs(grow - 0.19) < 1e-9,
        hint: '72 over 4 is 18. Is it four years yet at 18%?',
        after: 'The rule says 18%, and the real answer is 19%. Growth and years move a lot, and the two multiplied hardly move at all. That is the [[rule of 72]]. It is closest near 8%. Between 15% and 25% it runs low, so add a point or two before you say it. Above that it misses by more.',
      },
    }),
    scene(
      ['hollis', 'And if they had tripled in those six years?'],
      ['theo', `There is a number for that too, 114. Over 6 that is 19, and it is fast, so I add one: about ${pct(irrFrom(3, SIX), 0)}. For four times I need no new number. That is two doublings.`],
      ['dana', 'Then check it against the even split. Tripling is up 200%, and 200 over 6 is 33. Your rate has to be lower than that. If it is higher, you slipped.'],
    ),
    play({
      title: 'Count the doublings',
      text: `The company is ${AGE} years old. In its first year it sold ${$(FIRST)} of helmets, and this year ${$(NOW)}. Guess the growth a year before you touch anything.`,
      dials: [dial('count', 'Doublings', 'int', 1, [1, 6, 1]), dial('years', 'Years in all', 'int', SIX, [6, 40, 2])],
      work: ({ count, years }) => {
        const d = doublings(count, years), at = Array.from({ length: count + 1 }, (_, i) => i);
        return {
          out: [out(`Sales, from ${$(FIRST)}`, FIRST * 2 ** count, { decimals: 0 }), out('Years for each doubling', d.each, { unit: 'num' }), out('Growth a year', d.real, { unit: 'pct', strong: true })],
          say: `${count === 1 ? `One doubling in ${years} years.` : `${cap(word(count))} doublings in ${years} years is one every ${many(d.each, 'year')}.`} 72 over ${n(d.each)} is ${n(72 / d.each)}${d.low < 0.006 ? '.' : d.low < 0.03 ? ', and at this speed you add a little.' : '. For growth this fast, the rule is too low.'}`,
          chart: { kind: 'bar', title: 'Sales after each doubling', unit: 'usdm', labels: at.map((i) => `Year ${n(i * d.each)}`), values: at.map((i) => FIRST * 2 ** i), highlight: count },
        };
      },
      goal: {
        text: `Set it to ${$(NOW)} after ${AGE} years. What was the growth a year?`,
        done: ({ count, years }) => count === 4 && years === AGE,
        hint: 'Count on your fingers: 5, 10, 20, and so on. How many steps are there to 80?',
        after: `5, 10, 20, 40, 80: four doublings in ${AGE} years, so six years for each. 72 over 6 is 12. Sixteen times as big sounds enormous, and it is the same 12% a year as in the last six years.`,
      },
    }),
    ask((rng) => sprint('Six quick ones, with numbers the way you find them on a page. First see whether it doubled or tripled. Then say the short sum out loud, “72 over 8”, and type the answer. Within about a point is right.', quick(rng), 65, '72 for a double, 114 for a triple. For four or eight times, count the doublings and share out the years.')),
    ask((rng) => {
      const years = rng.pick([3, 4]), rate = irrFrom(2, years), rule = 72 / years, same = futureValue(NOW, PAST, years), gap = 2 * NOW - same;
      return {
        kind: 'recall', talk: 35, seconds: 75,
        prompt: `Hollis turns the page. Answer him out loud. “Sales have grown 12% a year. Management’s forecast doubles them again in ${word(years)} years, from ${$(NOW)} to ${$(2 * NOW)}. What do you think?”`,
        points: [
          { id: 'rate', must: true, text: `Doubling in ${word(years)} years is about ${pct(rate, 0)} a year: 72 over ${years} is ${rule}, and a little more.` },
          { id: 'compare', must: true, text: `Holds it against the past: ${pct(rate, 0)} a year, next to 12% so far.` },
          { id: 'why', must: true, text: 'Asks what will change, and names what would count as an answer: a new plant, a price rise, a customer who has signed.' },
          { id: 'same', text: `At 12% a year they would only get to about ${$(same, 0)}.` },
        ],
        solution: solution(`I’d ask them to explain it. Doubling in ${word(years)} years is about ${pct(rate, 0)} a year, because 72 over ${years} is ${rule}, and the rule runs a little low when growth is fast. So far they’ve grown 12%. At that pace they get to about $${n(same, 0)} million, so the other $${n(gap, 0)} million has to come from something new. Is it a plant, a price rise, a customer who has signed? If nobody can name it, I’d run the numbers at 12% and look at the price again.`, [step('Turn the forecast into a yearly rate, hold it against the past, and ask what changes.')]),
        follow: [
          { ask: 'So did sales grow 12% every single year?', answer: 'I can’t tell. It only uses the first number and the last one. They could have been flat for five years and then bought a competitor, so I’d look at the years in between.' },
          { ask: 'It tripled in ten years. What is that a year?', answer: `Between 11% and 12%. 114 over 10 is 11.4, and the exact answer is ${pct(irrFrom(3, 10))}.` },
          { ask: 'A fund went up 50% and then down 50%. It says its average return is zero. Is that fair?', answer: `No. $100 went to $150, and half of that is $${100 * 1.5 * 0.5}. So investors lost a quarter of their money, which is about ${pct(-cagr(100, 75, 2), 0)} a year. For years that follow each other you multiply, and an average hides that.` },
        ],
      };
    }),
    keep('It doubled in six years, and 72 over 6 is 12% a year. If it grew far more than double, count the doublings, and between 15% and 25% add a point or two.'),
  ],
};
