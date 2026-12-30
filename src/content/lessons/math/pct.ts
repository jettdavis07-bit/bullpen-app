/** A chain of climbing gyms lost a fifth of its sales and then grew by a fifth. What a percent is a percent of, how to go back as well as forward, and why 100 is the only number you need. */
import { same } from '~/core/num';
import { cagr } from '~/finance/tvm';
import { $, ask, dial, keep, many, n, options, out, pct, per, play, scene, solution, sprint, step, text, usd, word, type Lesson, type Quick, type Rng } from './_kit';

/** What the gyms took in before the bad year, in millions. One part in so many is lost, and the same dollars have to be won back on what is left. */
const BEFORE = 120;
function fall(parts: number) {
  const lost = BEFORE / parts, left = BEFORE - lost;
  return { share: 1 / parts, lost, left, back: cagr(left, BEFORE, 1) };
}
/** Sales are called 100, so EBITDA at the old margin is 20. */
const MARGIN = 0.2;
const next = (grow: number, margin: number) => ({ sales: 100 * (1 + grow), ebitda: 100 * (1 + grow) * margin, up: ((1 + grow) * margin) / MARGIN - 1 });

/** Two answers to the same question: one divided, and one took the percent off the wrong number. */
const TWO: [old: number, grew: number][] = [[40, 0.15], [80, 0.15], [60, 0.2], [70, 0.2], [80, 0.2], [80, 0.25], [120, 0.25], [160, 0.25]];

function quick(rng: Rng): Quick[] {
  const debt = rng.pick([200, 360, 480, 800]), rate = rng.pick([0.045, 0.055, 0.075]), five = debt / 20;
  const [low, high] = rng.pick([[8, 10], [5, 6], [20, 25], [10, 12], [4, 5]]), p = rng.pick([0.1, 0.2, 0.3, 0.4, 0.5]);
  const [name, parts] = rng.pick([['half', 2], ['a third', 3], ['a quarter', 4], ['a tenth', 10]] as const), [old, grew] = rng.pick([[80, 0.15], [60, 0.25], [70, 0.1], [120, 0.05], [50, 0.3]]), now = old * (1 + grew);
  const [g, from, to] = rng.pick([[0.1, 0.2, 0.22], [0.2, 0.2, 0.25], [0.1, 0.2, 0.24], [0.2, 0.1, 0.12]]);
  return [
    usd(`A year’s interest on ${$(debt)} at ${pct(rate)}`, debt * rate, rate === 0.075 ? `10% is ${n(debt / 10)}, so 5% is ${n(five)} and 2.5% is ${n(five / 2)}. Add those two.` : `10% is ${n(debt / 10)}, so 5% is ${n(five)}. Half a percent is a tenth of that, so ${rate < 0.05 ? 'take off' : 'add'} ${n(five / 10)}.`),
    per(`A margin goes from ${low}% to ${high}%. The rise in percent`, high / low - 1, `${many(high - low, 'point')} on ${low}.`),
    per(`Up ${pct(p)} and then down ${pct(p)}. The loss in all`, p * p, `It is always ${pct(p)} of ${pct(p)}. Check it with 100: ${n(100 * (1 + p))}, and then ${n(100 * (1 - p * p))}.`),
    { ...per(`A share loses ${name}. The rise that brings it back`, 1 / (parts - 1), parts === 2 ? 'It has to double.' : `One part in ${word(parts)} is gone, so it needs one part in ${word(parts - 1)}.`), within: { abs: 0.005 } },
    usd(`Revenue grew ${pct(grew)} to ${$(now)}. The year before`, old, `Divide by ${n(1 + grew, 2)}. Check it going forward: ${n(old)} and ${n(now - old)} more is ${n(now)}.`),
    per(`Sales up ${pct(g)}, margin from ${pct(from)} to ${pct(to)}. EBITDA is up`, ((1 + g) * to) / from - 1, `Times ${n(1 + g, 2)} and times ${n(to / from, 2)} is times ${n(((1 + g) * to) / from, 2)}.`),
  ];
}

export const lesson: Lesson = {
  id: 'math.pct',
  title: 'Sales fell 20%, then grew 20%. Are they back?',
  blurb: 'Every percent is a percent of something. Find out what, and most of the sum is done.',
  minutes: 7,
  steps: [
    text('A chain of climbing gyms is up for sale, and you are in the meeting to take notes. “Sales fell 20% in the bad year,” says the owner, “and this year they grew 20%. So we are back.”\n\nRenata turns to you. “Are they?”'),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'Three seconds, no calculator. Are sales back where they were?',
      options: options('No, they are 4% below.', 'The second 20% was taken of a smaller number, so it was fewer dollars than the first.', [
        ['Yes, the two cancel out.', 'It sounds fair, because both say 20%. But they are 20% of two different numbers.'],
        ['No, they are 4% above.', 'For that, the gyms would have to win back more dollars than they lost. They won back 20% of a smaller number.'],
        ['Nobody can say without the sales.', 'It feels like something is missing. But the answer is the same for one gym and for a thousand, so you may pick the number.'],
      ]),
      solution: solution('No. They are 4% below.', [
        step('Nobody gave you the sales, so say they were 100. They fell by 20.', '100 * 0.8 = 80'),
        step('Then they grew by 20% of 80, and that is only 16.', '80 * 1.2 = 96'),
      ]),
    }),
    play({
      title: 'What would it have taken?',
      text: `The gyms took in ${$(BEFORE)} before the bad year. They lost 20% of it, which is one part in five. Change how big the lost part is, and watch what it takes to get back.`,
      dials: [dial('parts', 'The bad year took one part in', 'int', 5, [2, 10, 1])],
      work: ({ parts }) => {
        const f = fall(parts);
        return {
          out: [out('The fall', f.share, { unit: 'pct' }), out('Dollars lost', f.lost), out('Dollars left', f.left), out('Growth to get back', f.back, { unit: 'pct', strong: true })],
          say: parts === 2 ? 'Half is lost and half is left. To win the lost half back, sales have to double, and that is 100%.' : `One part in ${word(parts)} is lost, and ${word(parts - 1)} are left. Those ${word(parts - 1)} have to grow by one part, and that is ${pct(f.back)}.`,
          chart: { kind: 'stack', unit: 'usdm', labels: ['Before', 'After the fall', 'Back again'], series: [{ name: 'Never lost', values: [f.left, f.left, f.left] }, { name: 'Lost, then won back', values: [f.lost, 0, f.lost] }] },
        };
      },
      goal: {
        text: 'Find the fall that takes a rise of exactly 50% to undo.',
        done: ({ parts }) => parts === 3,
        hint: 'A rise of 50% is two parts that grow by one. How many parts were there before the fall?',
        after: 'Lose a third, and it takes a half. Lose a fifth, and it takes a quarter. You win back the same dollars that you lost, but there is one part less to grow from. So the bottom of the fraction goes down by one.',
      },
    }),
    ask((rng) => {
      const [old, grew] = rng.pick(TWO), now = old * (1 + grew), off = now * (1 - grew);
      return {
        kind: 'choice', seconds: 40,
        prompt: `Another company is on the table too. “EBITDA grew ${pct(grew)} this year, to ${$(now)}.” What was it last year? One analyst has written ${$(old)} and another ${$(off)}. Who is right? One small sum will tell you.`,
        options: options(`The one with ${$(old)}.`, `${pct(grew)} of ${n(old)} is ${n(old * grew)}, and that gets you to ${n(now)}.`, [
          [`The one with ${$(off)}.`, `Go forward from there. ${pct(grew)} of ${n(off)} is ${n(off * grew)}, and that only gets you to ${n(off * (1 + grew))}. This analyst took ${pct(grew)} off the new number.`],
          ['Both. The gap is only rounding.', `The gap is ${$(old - off)}. It comes from taking ${pct(grew)} of the wrong number, and it gets wider as the growth gets bigger.`],
          ['Neither. You need the old report.', 'The new number and the growth are enough. Last year’s number is the only one that grows into this one.'],
        ]),
        hints: ['Take each answer and let it grow. Which one ends in the right place?'],
        solution: solution(`${$(old)}.`, [
          step(`Up ${pct(grew)} is times ${n(1 + grew, 2)}. To go back, divide by it.`, `${$(now)} / ${n(1 + grew, 2)} = ${$(old)}`),
          step('Then check it by going forward. This takes two seconds, and it catches the usual mistake.', `${n(old)} * ${n(1 + grew, 2)} = ${n(now)}`),
        ]),
      };
    }),
    scene(
      ['renata', 'There is no calculator in that room. How do you do these in your head?'],
      ['theo', 'I turn each change into a multiplier. Up 15% is times 1.15, and down 15% is times 0.85. Going forward is multiplying, and going back is dividing.'],
      ['dana', 'And if nobody gives me a number, I say it was 100. The answer comes out the same, and 100 is easy.'],
    ),
    play({
      title: 'Now two changes at once',
      text: `Next year, says the owner, sales will grow 10%, and the EBITDA margin will go from ${pct(MARGIN)} to 25%. Say what that does to EBITDA before you touch anything. Call sales 100, so EBITDA is 20.`,
      dials: [dial('grow', 'Sales grow', 'pct', 0.1, [0, 0.5, 0.1], 0), dial('margin', 'EBITDA margin next year', 'pct', MARGIN, [MARGIN, 0.35, 0.01], 0)],
      work: ({ grow, margin }) => {
        const r = next(grow, margin), same0 = same(grow, 0), sameM = same(margin, MARGIN), points = many(margin * 100 - MARGIN * 100, 'point');
        return {
          out: [out('Sales, from 100', r.sales, { unit: 'num', decimals: 0 }), out('EBITDA, from 20', r.ebitda, { unit: 'num' }), out('EBITDA is up', r.up, { unit: 'pct', strong: true })],
          say: same0 && sameM ? 'Nothing has changed, so EBITDA is still 20.'
            : sameM ? `The margin has not moved, so EBITDA grows as fast as sales, by ${pct(grow)}.`
              : same0 ? `The margin is up ${points}. Next to the old ${MARGIN * 100}, that is ${pct(r.up)} more.`
                : `Times ${n(1 + grow, 2)} for sales and times ${n(margin / MARGIN, 2)} for the margin is times ${n(1 + r.up, 4)}. EBITDA is up ${pct(r.up)}.`,
        };
      },
      goal: {
        text: 'Now raise EBITDA by exactly half without selling any more.',
        done: ({ grow, margin }) => same(grow, 0) && same(margin, 0.3, 1e-6),
        hint: 'Take the growth down to 0%. EBITDA is 20 now. Where does it have to be?',
        after: 'The margin went from 20% to 30%. That is ten [[percentage point|percentage points]], and it is 50% more, because ten is half of 20. Name both ends, “from 20% to 30%”, and nobody can hear it wrong.',
      },
    }),
    ask((rng) => sprint('Six quick ones. Say each answer out loud before you type it, the way you would in the room.', quick(rng), 70, 'To take a percent of something, find 10% first by moving the decimal point. Where nobody gives you a number, say it was 100.')),
    ask((rng) => {
      const f = rng.pick([0.1, 0.3, 0.4, 0.5]), low = 100 * (1 - f), end = low * (1 + f), back = pct(cagr(low, 100, 1), 0), need = `${same(f, 0.5) ? '' : 'about '}${back}`;
      return {
        kind: 'recall', talk: 25, seconds: 60,
        prompt: `Back to the first meeting, with ${f < 0.2 ? 'a milder' : 'a worse'} year. Out loud: “Sales fell ${pct(f)}, and the year after they grew ${pct(f)}. Are they back? If not, what would it have taken?”`,
        points: [
          { id: 'no', must: true, text: `No, they are still ${pct(1 - end / 100)} below.` },
          { id: 'show', must: true, text: `Shows it with a number: 100 falls to ${n(low)}, and ${pct(f)} of ${n(low)} is only ${n(low * f)}.` },
          { id: 'need', must: true, text: `It would have taken ${need}, because ${n(100 - low)} has to be won back on ${n(low)}.` },
          { id: 'why', text: 'The second percent is of a smaller number.' },
        ],
        solution: solution(`No, they’re still ${pct(1 - end / 100)} below. Say sales were 100. They fall to ${n(low)}. ${pct(f)} of ${n(low)} is ${n(low * f)}, so they end at ${n(end)}. To get back, they need ${n(100 - low)} on ${n(low)}, and that’s ${need}. It always takes a bigger percent to get back than it did to fall, because you start from a lower number.`, [step('Answer first, then 100 to show it, then what it would have taken.')]),
        follow: [
          { ask: 'The margin went from 8% to 10%. Did it go up 2%, or 25%?', answer: `It went up two points, and that is ${pct(0.1 / 0.08 - 1)} more, because 2 is a quarter of 8. I’d say “from 8% to 10%”, and then nobody has to guess.` },
          { ask: 'I buy something for $80 and sell it for $100. What is my margin, and what is my markup?', answer: `The profit is $20 either way. Margin compares it with the price, so it is ${pct(20 / 100)}. Markup compares it with the cost, so it is ${pct(20 / 80)}. A markup is always the bigger of the two.` },
          { ask: 'What is a year’s interest on $360 million at 7.5%?', answer: `$${n(360 * 0.075)} million. 10% is 36, so 5% is 18 and 2.5% is 9. And it looks right, because 8% would be a bit under 29.` },
        ],
      };
    }),
    keep('The second 20% was of a smaller number, so sales are not back. Ask what it is a percent of, multiply to go forward, and divide to go back.'),
  ],
};
