/** A fund tripled its money. The gain is taken apart into growth, debt paid off and a higher multiple, and then made again without the last one. */
import { $, ask, dial, field, keep, options, out, parts, play, scale, scene, solution, step, text, times, trap, until, x, type Lesson, type Rng, type Sides } from './_kit';

/** The garden centers, on the day the fund bought them and on the day it sold them. */
const DID: Sides = { ebitda: [50, 55], multiple: [7, 10], debt: [200, 100] }, did = parts(DID), [PAID] = DID.multiple;
const again = (v: Record<string, number>) => parts({ ebitda: [50, v.ebitda], multiple: [PAID, v.multiple], debt: [200, v.debt] });
const plain = again({ ebitda: 55, multiple: PAID, debt: 100 });

const another = (rng: Rng) => until(rng, (r) => {
  const e0 = r.step(30, 80, 10), up = r.pick([5, 10, 15, 20]), m0 = r.step(6, 11, 1), more = r.pick([1, 1, 2, -1]), d0 = e0 * r.pick([3, 4, 5]), off = r.step(20, 120, 10), s: Sides = { ebitda: [e0, e0 + up], multiple: [m0, m0 + more], debt: [d0, d0 - off] };
  return { s, up, more, off, p: parts(s) };
}, (d) => d.s.debt[1] >= 40 && d.p.put >= 0.35 * d.s.ebitda[0] * d.s.multiple[0] && d.p.put <= 0.6 * d.s.ebitda[0] * d.s.multiple[0] && d.p.moic >= 1.4 && d.p.moic <= 3.5 && new Set([d.p.growth, d.p.multiple, d.p.debt].map(Math.abs)).size === 3);

export const lesson: Lesson = {
  id: 'lbo.value',
  title: 'They tripled their money. Were they good, or was it the market?',
  blurb: 'Take a return apart into its three pieces, and see which of them the fund can claim.',
  minutes: 6,
  steps: [
    text(`A university is choosing funds to give its money to, and you are helping. One fund has a page about a chain of garden centers. “We put in ${$(did.put)} and got back ${$(did.back)}. Three times our money in five years.”\n\nIt is true. You have three pairs of numbers that say how it was done.`),
    ask({
      kind: 'choice', fixed: true, seconds: 35,
      prompt: 'Which of the three made most of the gain? Make a guess before you work anything out.',
      show: [{ type: 'table', head: ['', 'Bought', 'Sold'], rows: [['EBITDA', $(DID.ebitda[0]), $(DID.ebitda[1])], ['Price, times EBITDA', x(DID.multiple[0]), x(DID.multiple[1])], ['Debt', $(DID.debt[0]), $(DID.debt[1])]] }],
      options: scale(['The garden centers make more', 'The debt was paid down', 'The buyer paid a higher multiple', 'About the same from each'], 2, [
        `EBITDA went up by ${$(5)}. At the seven times they paid, that is worth ${$(did.growth)}.`,
        `${$(did.debt)} of debt is gone, and that is worth ${$(did.debt)} to the owners.`,
        `They sold for three times EBITDA more than they paid. On ${$(DID.ebitda[1])} that is ${$(did.multiple)}, more than the other two together.`,
        'They are very different in size. The next step takes them one at a time.',
      ]),
      solution: solution(`The higher multiple, with ${$(did.multiple)} of the ${$(did.gain)}.`, [step('The fund bought at seven times EBITDA and sold at ten. Most of the gain is in that one line.')]),
    }),
    {
      type: 'walk', title: 'Take it apart',
      lines: [
        { say: 'Start with the whole gain, so that the pieces have something to add up to.', math: `${did.back} - ${did.put} = ${did.gain}` },
        { say: '**Growth.** The extra EBITDA, at the multiple they paid.', math: `(55 - 50) * 7 = ${did.growth}` },
        { say: '**Debt.** The company paid lenders out of its own cash, and the company belonged to the fund.', math: `200 - 100 = ${did.debt}` },
        { say: '**Multiple.** The three extra turns, on all the EBITDA they sold. This is called [[multiple expansion]].', math: `(10 - 7) * 55 = ${did.multiple}` },
        { say: 'The three pieces come to the whole gain. If yours do not, look for something you counted twice.', math: `${did.growth} + ${did.debt} + ${did.multiple} = ${did.gain}` },
      ],
    },
    ask((rng) => {
      const { s, up, more, off, p } = another(rng), rose = more > 0;
      return {
        kind: 'number', seconds: 90,
        prompt: `Another fund put in ${$(p.put)} and got back ${$(p.back)}, a gain of ${$(p.gain)}. Split it. If a piece made the gain smaller, write it with a minus.`,
        show: [{ type: 'table', head: ['', 'Bought', 'Sold'], rows: [['EBITDA', $(s.ebitda[0]), $(s.ebitda[1])], ['Price, times EBITDA', x(s.multiple[0]), x(s.multiple[1])], ['Debt', $(s.debt[0]), $(s.debt[1])]] }],
        fields: [
          field('growth', 'From growth', p.growth, 'usdm', { traps: [trap(up * s.multiple[1], 'Use the multiple they paid. The change in the multiple has a line of its own.'), trap(up, 'That is one year of extra EBITDA. A buyer pays a multiple of it.')] }),
          field('debt', 'From paying off debt', p.debt, 'usdm', { traps: [trap(s.debt[1], 'That is what is still owed. The gain is the part that is gone.')] }),
          field('multiple', 'From the multiple', p.multiple, 'usdm', { traps: [trap(more * s.ebitda[0], `The ${rose ? 'extra' : 'lost'} turn is on the EBITDA they sold, ${$(s.ebitda[1])}.`), ...(rose ? [] : [trap(-p.multiple, 'The multiple went down, so this piece takes away from the gain.')])] }),
        ],
        hints: ['Growth goes at the old multiple, and the change in the multiple goes on the new EBITDA. That way nothing is counted twice.', `The three have to add up to ${$(p.gain)}.`],
        solution: solution(`${$(p.growth)} from growth, ${$(p.debt)} from debt, and ${$(p.multiple)} from the multiple.`, [
          step('The extra EBITDA, at the multiple they paid.', `${$(up)} * ${s.multiple[0]} = ${$(p.growth)}`),
          step('The debt that is gone.', `${$(s.debt[0])} - ${$(s.debt[1])} = ${$(off)}`),
          step(`The change in the multiple, on the EBITDA they sold.`, `(${s.multiple[1]} - ${s.multiple[0]}) * ${$(s.ebitda[1])} = ${$(p.multiple)}`),
        ]),
      };
    }),
    scene(
      ['renata', 'The fund says it sold at ten times because it made the garden centers better.'],
      ['theo', 'Could be. Then other garden centers should not have gone from seven to ten in the same years.'],
      ['dana', `That is the question to ask. If they all did, anybody who owned one looks clever. At seven times, this deal made ${times(plain.moic, 1)} its money.`],
    ),
    play({
      title: 'Do it again without the market',
      text: `These are the fund’s own numbers for the day of the sale. Now suppose garden centers still sell for ${PAID} times EBITDA, as on the day it bought them.`,
      dials: [dial('multiple', 'Multiple at the sale', 'x', 10, [5, 11, 1], 0), dial('ebitda', 'EBITDA at the sale', 'usdm', 55, [40, 100, 5], 0), dial('debt', 'Debt at the sale', 'usdm', 100, [0, 200, 20], 0)],
      work: (v) => {
        const p = again(v), whole$ = { decimals: 0 } as const;
        return {
          out: [out('From growth', p.growth, whole$), out('From paying off debt', p.debt, whole$), out('From the multiple', p.multiple, whole$), out('The fund gets back', p.back, whole$), out('Times its money', p.moic, { unit: 'x', decimals: 2, strong: true })],
          say: p.multiple > 0 ? `The higher multiple is worth ${$(p.multiple)}. Without it the fund would get back ${$(p.back - p.multiple)}.`
            : p.multiple < 0 ? `The lower multiple costs ${$(-p.multiple)}.`
            : `Bought and sold at ${PAID} times, so the multiple adds nothing.`,
          chart: { kind: 'waterfall', unit: 'usdm', steps: [{ label: 'Put in', value: p.put, total: true }, { label: 'Growth', value: p.growth }, { label: 'Debt', value: p.debt }, { label: 'Multiple', value: p.multiple }, { label: 'Got back', value: p.back, total: true }] },
        };
      },
      goal: {
        text: `Triple the money again, this time selling at ${PAID} times.`,
        done: (v) => v.multiple === PAID && again(v).moic >= 3 - 1e-9,
        hint: `Put the multiple at ${PAID} first. After that, one more dollar of EBITDA is worth ${PAID} dollars at the sale, and one dollar less debt is worth one.`,
        after: 'However you did it, EBITDA had to grow by 30% or more. In the real deal it grew by 10%. Somebody who can do that is worth paying. Somebody who bought at the right moment may only have been lucky.',
      },
    }),
    ask({
      kind: 'choice', seconds: 40,
      prompt: 'Your own model buys a company at ten times and sells it at twelve. Renata asks why twelve. Which answer holds up?',
      options: options('“You are right. I will run it at ten, and show twelve as an extra, with the reason.”', 'Nobody controls what buyers will pay in five years. A deal should work without it.', [
        ['“Similar companies sell for twelve times, so ours should get there too.”', 'They sell for twelve today as well, and you are paying ten. What changes about this one?'],
        ['“Multiples have gone up in most of the last few years, and that will go on.”', 'That is a bet on the market. The fund’s investors can make it without the fund.'],
        ['“At ten times the return is only 16%, and the fund needs 20%.”', 'Then the model has told you something about the price. Changing the exit hides it.'],
      ]),
      solution: solution('Run it at the multiple you pay, and show anything above that on its own line.', [step('Selling at the multiple you paid is the usual assumption. If the company will be larger or safer by then, say so, and show what that part is worth.')]),
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 75,
      prompt: 'Out loud. “Where does the return in a buyout come from?” Use the garden centers if you like.',
      points: [
        { id: 'growth', must: true, text: 'EBITDA grows, so the company is worth more at the same multiple.' },
        { id: 'debt', must: true, text: 'The company pays off debt with its own cash.' },
        { id: 'multiple', must: true, text: 'It may sell at a higher multiple than it was bought for.' },
        { id: 'rely', text: 'Which ones to count on: growth and debt. Nobody controls the multiple.' },
      ],
      solution: solution(`Three places. The company makes more, it pays off debt, and sometimes it sells for a higher multiple. Take a company bought for seven times ${$(50)} and sold for ten times ${$(55)}, while debt went from ${$(200)} to ${$(100)}. Growth gave ${$(did.growth)}, paying off debt gave ${$(did.debt)}, and the multiple gave ${$(did.multiple)}. I would count on the first two, because nobody controls the third.`, [step('Name the three, give each one a number, and say which ones you trust.')]),
      follow: [
        { ask: 'Just before you sell at eight times, would you rather have $10m more EBITDA or $50m less debt?', answer: 'The EBITDA. At eight times it is worth $80m, and the debt is worth $50m. But I would check that the $10m is there to stay, because the buyer will.' },
        { ask: 'How would a fund make EBITDA grow?', answer: 'It can sell more, keep more of each sale through better prices or lower costs, or buy other companies. I would ask who does each piece, and by when.' },
      ],
    }),
    keep('A gain in a buyout is growth, debt paid off and a change in the multiple. The first two are work, and the third may only be the market.'),
  ],
};
