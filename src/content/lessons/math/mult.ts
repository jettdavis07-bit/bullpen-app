/** 14 times 37 in front of somebody. Small pieces said out loud, two checks that take a second, and why rounding one number up and the other down gets you within 2%. */
import { cap } from '~/core/fmt';
import { back, ways } from '~/drills/math/mult';
import { $, about, ask, dial, field, keep, n, num, options, out, pct, play, scene, solution, sprint, step, text, trap, usd, word, x, type Lesson, type Quick, type Rng } from './_kit';

const A = 14, B = 37;
/** The company in the second half: what it makes, in millions, and what companies like it sell for. */
const REAL = { ebitda: 66, multiple: 8.6 }, EXACT = REAL.ebitda * REAL.multiple;
const moved = (to: number, from: number) => to / from - 1;

/** What other people have worked out. A last digit that cannot be, a price below its own floor, and some that are right. */
const last = (a: number, b: number) => `${a % 10} times ${b % 10} is ${(a % 10) * (b % 10)}`, tens = (v: number) => Math.round(v / 10) * 10;
const slip = (a: number, b: number, by: number) => ({ text: `${a} × ${b} = ${n(a * b + by)}`, bin: 'no', why: `${last(a, b)}, so it has to end in ${(a * b) % 10}.` });
const short = (e: number, m: number) => { const k = Math.floor(m), low = Math.floor(e / 10) * 10; return { text: `${$(e)} at ${x(m)} = ${$(e * m - 100)}`, bin: 'no', why: `${cap(word(k))} times ${$(low)} is already ${$(k * low)}, and both of the real numbers are bigger.` }; };
const fine = (a: number, b: number) => ({ text: `${a} × ${b} = ${n(a * b)}`, bin: 'yes', why: `${last(a, b)}, so the ending fits. The size does too, because ${tens(a)} times ${tens(b)} is ${n(tens(a) * tens(b))}.` });
const price = (e: number, m: 9 | 11) => ({ text: `${$(e)} at ${x(m)} = ${$(e * m)}`, bin: 'yes', why: `Ten times is ${$(10 * e)}. ${m === 9 ? 'One less' : 'One more'} is ${$(e * m)}.` });
const claims = (rng: Rng) => rng.shuffle([
  ...rng.some([[23, 47, 2], [36, 18, -4], [13, 29, -4], [27, 34, -4]], 2).map(([a, b, by]) => slip(a, b, by)),
  ...rng.some([[62, 9.5], [74, 7.5], [82, 6.5], [56, 9.5]], 2).map(([e, m]) => short(e, m)),
  fine(...rng.pick([[27, 32], [19, 21], [48, 31], [42, 29], [52, 19]] as [number, number][])), price(rng.pick([46, 54, 63, 72]), rng.pick([9, 11] as const)),
]);

/** Six where about is enough. */
function rough(rng: Rng): Quick[] {
  const products = rng.some([[296, 71], [412, 48], [612, 39], [196, 51], [788, 31]], 2).map(([a, b]) => { const p = Math.round(a / 100) * 100, q = tens(b); return num(`About ${a} × ${b}`, a * b, `${p} times ${q} is ${n(p * q)}. One went up and the other went down.`); });
  const prices = rng.some([[58, 9.5], [64, 7.5], [84, 8.5], [46, 11], [72, 12]], 2).map(([e, m]) => usd(`About ${$(e)} at ${x(m)}`, e * m, ways(e, m).map((w) => w.say).join(' ')));
  const multiples = rng.some([[430, 52], [340, 45], [610, 78], [290, 34], [520, 62]], 2).map(([p, e]): Quick => ({ ask: `About what multiple is ${$(p)} on ${$(e)} of EBITDA`, answer: p / e, unit: 'x', trick: back(p, e).join(' ') }));
  return [products[0], prices[0], multiples[0], prices[1], products[1], multiples[1]].map((q) => about(q));
}

export const lesson: Lesson = {
  id: 'math.mult',
  title: `What is ${A} times ${B}, while somebody looks at you?`,
  blurb: 'Small pieces, said out loud, and two checks that take a second.',
  minutes: 6,
  steps: [
    text(`It is the second question of your interview. “What is ${A} times ${B}?” says Renata. She puts down her pen and looks at you.\n\nAt school there was paper, with two rows and a carry. Here there is only your voice.`),
    ask({
      kind: 'choice', seconds: 30,
      prompt: `${A} × ${B}. Do not work it out yet. Two quick looks are enough to find the right one here. Which one is it?`,
      options: options(`${A * B}`, `It ends in 8, because 4 times 7 is 28. And it is a little less than ${A} times 40, which is ${A * 40}.`, [
        ['516', 'The size is right. But 4 times 7 is 28, so the answer has to end in 8.'],
        ['428', `It ends in 8, as it should. But ten ${B}s are ${10 * B}, and four more are over 100, so this is too small.`],
        ['608', `It ends in 8, as it should. But ${A} times 40 is ${A * 40}, and ${B} is less than 40, so this is too big.`],
      ]),
      hints: ['What is 4 times 7? Only the last digit of that matters.'],
      solution: solution(`${A * B}.`, [
        step('Look at the last digit. Multiply the last digits of the two numbers, and see how that ends.', '4 * 7 = 28'),
        step('Look at the size. Round to something you can do at once, and see which side you are on.', `${A} * 40 = ${A * 40}`),
        step('Both looks take a second. They tell you whether an answer can be right, before anybody else can.'),
      ]),
    }),
    scene(
      ['renata', 'I did not give you four answers to pick from. How would you get there?'],
      ['theo', `Out loud, in pieces. Ten ${B}s are ${10 * B}. Four ${B}s are ${4 * B}. Together that is ${A * B}. It ends in 8, and it is a bit under ${A * 40}.`],
      ['dana', `Every piece was small, and we heard each one. If he had slipped on the ${4 * B}, one of us would have helped him.`],
    ),
    ask((rng) => {
      const a = rng.pick([12, 13, 14, 16, 17, 18]), b = rng.pick([28, 34, 43, 46, 47, 53, 64, 67]), k = a - 10, one = b % 10, near = tens(b);
      return {
        kind: 'number', seconds: 50,
        prompt: `Your turn. What is ${a} × ${b}? Say each piece out loud before you type it.`,
        fields: [
          field('ten', `Ten ${b}s`, 10 * b, 'int', { within: { abs: 0.4 } }),
          field('rest', `${cap(word(k))} ${b}s`, k * b, 'int', { within: { abs: 0.4 }, traps: [trap(k * b - 10, 'Out by ten. A carry got lost on the way.')] }),
          field('all', 'Together', a * b, 'int', { within: { abs: 0.4 }, traps: [trap(10 * (b - one) + k * one, `You took ten times ${b - one} and ${k} times ${one}. The ten goes with all of ${b}, and so does the ${k}.`), trap(a * b - 100, 'Out by a hundred. A carry got lost on the way.')] }),
        ],
        hints: [`${cap(word(k))} ${b}s are ${word(k)} ${b - one}s and ${word(k)} ${one}s.`],
        solution: solution(`${n(a * b)}.`, [
          step('Two pieces, and then add them.', `${10 * b} + ${k * b} = ${n(a * b)}`),
          step(`The last digit fits. ${k} times ${one} is ${k * one}, so the answer has to end in ${(k * one) % 10}.`),
          step(`So does the size. ${b} is a bit ${b < near ? 'less' : 'more'} than ${near}, so the answer is a bit ${b < near ? 'less' : 'more'} than this.`, `${a} * ${near} = ${n(a * near)}`),
        ]),
      };
    }),
    play({
      title: 'Now “about” is enough',
      text: `“The company makes ${$(REAL.ebitda)} of EBITDA, and others like it sell for ${x(REAL.multiple)}. Roughly, what is it worth?” You have five seconds, so you round. Rounded the way you learned at school, that is 70 times 9.`,
      dials: [dial('ebitda', `Call the ${$(REAL.ebitda)}`, 'usdm', 70, [60, 75, 1], 0), dial('multiple', `Call the ${x(REAL.multiple)}`, 'x', 9, [7, 10, 0.5])],
      work: ({ ebitda, multiple }) => {
        const e = moved(ebitda, REAL.ebitda), m = moved(multiple, REAL.multiple), off = moved(ebitda * multiple, EXACT), side = off > 0 ? 'too high' : 'too low';
        return {
          out: [out(`The ${$(REAL.ebitda)} moved by`, e, { unit: 'pct' }), out(`The ${x(REAL.multiple)} moved by`, m, { unit: 'pct' }), out('You say', ebitda * multiple, { decimals: 0 }), out('You are off by', off, { unit: 'pct', strong: true })],
          say: e === 0 ? `Only the multiple was rounded, so nothing makes up for it. You are ${pct(Math.abs(off))} ${side}.`
            : e * m > 0 ? `Both went ${e > 0 ? 'up' : 'down'}, so the two mistakes add up. You are ${pct(Math.abs(off))} ${side}.`
              : Math.abs(off) <= 0.02 ? 'One went up and the other went down by about as much, so the two mistakes nearly cancel.'
                : `One went up and the other went down, but not by the same amount. You are ${pct(Math.abs(off))} ${side}.`,
        };
      },
      goal: {
        text: 'Get within 2%, with an EBITDA that ends in zero and a whole multiple.',
        done: ({ ebitda, multiple }) => ebitda % 10 === 0 && Number.isInteger(multiple) && Math.abs(moved(ebitda * multiple, EXACT)) <= 0.02,
        hint: 'Both of them were rounded up. Leave one of them up, and bring the other one down.',
        after: `70 times 8 is 560, and the exact answer is ${$(EXACT)}. When you multiply two rounded numbers, their mistakes in percent add up. So if you round one up, round the other one down, even if school says 9.`,
      },
    }),
    ask((rng) => ({
      kind: 'sort', seconds: 55,
      prompt: 'Six results from other people’s pages. Do not work them out. Look at the last digit and at the size. Which ones can’t be right?',
      bins: [{ id: 'no', label: 'Can’t be' }, { id: 'yes', label: 'Could be' }],
      cards: claims(rng),
      hints: ['For a price, round both numbers down. The real answer has to be more than that.'],
      solution: solution('Four of them can’t be right.', [
        step('Two have a last digit that the numbers cannot give.'),
        step('Two are smaller than what you get with both numbers rounded down. Somebody typed one digit wrong.'),
        step('You did not need the right answer to see any of that. In a meeting, say: “Could we check that one? I get something bigger.”'),
      ]),
    })),
    ask((rng) => sprint('Six more, and about is enough: within 2% counts. Say your round numbers out loud, and try for five seconds each. At the end you see how long each one took. For a multiple, start at ten times and step to the price.', rough(rng), 50, 'Round one number up and the other one down. For 9.5x, take ten times less a half.')),
    ask((rng) => {
      const [e, m] = rng.pick([[64, 8.5], [52, 7.5], [36, 9.5], [68, 8.5], [46, 6.5]]), k = Math.floor(m), worth = e * m, pieces = m === 9.5 ? `ten ${e}s are ${10 * e}, less half of ${e}, which is ${e / 2}` : `${word(k)} ${e}s are ${k * e}, plus half of ${e}, which is ${e / 2}`;
      return {
        kind: 'recall', talk: 20, seconds: 55,
        prompt: `Last one, out loud. “EBITDA is $${e} million, and companies like it sell for ${m} times. What is it worth?”`,
        points: [
          { id: 'answer', must: true, text: `${$(worth)}.` },
          { id: 'pieces', must: true, text: `The pieces, out loud: ${pieces}.` },
          { id: 'check', text: `A check of the size: between ${$(k * e)} at ${k} times and ${$((k + 1) * e)} at ${k + 1} times.` },
          { id: 'ev', text: 'This is the whole business. Net debt comes off before the owners get anything.' },
        ],
        solution: solution(`$${n(worth)} million. ${cap(pieces)}. So ${n(worth)}. That fits, because ${k} times is ${k * e} and ${k + 1} times is ${(k + 1) * e}. And it’s the value of the whole business, so net debt comes off before the owners get anything.`, [step('The answer, the pieces, one check, and what the number means.')]),
        follow: [
          { ask: 'They paid $410 million for a company with $55 million of EBITDA. What multiple is that?', answer: `About ${n(410 / 55)} times. Ten times is 550. That’s 140 too much, and 140 is about two and a half times 55. I check it by going back: 7.5 times 55 is ${n(7.5 * 55)}, so I’m close.` },
          { ask: '“6.5 times $82 million is $433 million,” says someone in the meeting. Do you believe it?', answer: `No. 6 times 80 is already ${6 * 80}, and both of the real numbers are bigger. I get ${n(6.5 * 82)}. I’d say: “Could we check that one? I get closer to 530.”` },
          { ask: 'A stock trades at 16 times earnings. What is that as a yield?', answer: `A bit over 6%. You turn it upside down, and 1 over 16 is ${pct(1 / 16, 2)}. I get there from 1 over 8, which is 12.5%, and take half.` },
        ],
      };
    }),
    keep('Say the pieces out loud, then look at the last digit and at the size. When about is enough, round one number up and the other one down.'),
  ],
};
