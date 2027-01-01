/** Why the tax on the income statement and the tax that gets paid are different numbers, and where the difference is kept. */
import { range, sum } from '~/core/num';
import { $, ask, dial, field, keep, moved, out, play, scale, scene, solution, step, text, trap, type Lesson, type Line } from './_kit';

const RATE = 0.25, LOST = 100;
/** US federal rules: an old loss covers at most this much of a year's taxable income (26 U.S.C. 172(a)(2), losses from 2018 on). */
const LIMIT = 0.8;
/** One year of profit with an old loss to use. The limit says how much of the loss counts, and the engine works out the tax. */
function year(profit: number, loss: number) {
  const used = Math.min(loss, LIMIT * profit), x = moved('net-operating-loss', { loss: used, profit, tax: RATE }, 1);
  return { used, left: loss - used, paid: x('is.taxCurrent'), covered: x('is.taxDeferred') };
}
/** The same profit every year until the old loss is gone, five years at most. */
function ahead(profit: number, loss: number) {
  let left = loss;
  return range(5).map(() => { const y = year(profit, left); left = y.left; return y; });
}

const MACHINE = { cost: 100, life: 5, tax: RATE };
/** Everything the machine has done to one line by the end of a year. The first year has its own schedule, and the later ones are all alike. */
const soFar = (share: number, years: number, line: Line): number => moved('faster-tax-depreciation', { ...MACHINE, share })(line) + (years - 1) * moved('faster-tax-depreciation', { ...MACHINE, share }, 1)(line);

export const lesson: Lesson = {
  id: 'acct.tax',
  title: 'It lost $100m, then made $100m. Why is there a tax bill?',
  blurb: 'Old losses, fast deductions, and why the tax on the income statement is rarely the tax that gets paid.',
  minutes: 7,
  steps: [
    text('Tremont Robotics lost $100m in its first year. In its second year it made $100m. Put the two years together and it has made nothing at all.\n\nThe tax return for the second year still asks for money, and the founder is sure somebody made a mistake. The tax rate is 25%.'),
    ask({
      kind: 'choice', fixed: true, seconds: 30,
      prompt: 'Nobody made a mistake. How much tax do you think it owes for the second year?',
      options: scale(['$5m', '$20m', '$25m'], 0, [
        'The old loss may cover 80% of this year’s profit. The other 20% is taxed.',
        'That is the profit that is left to tax. The tax is a quarter of it.',
        'That is the tax with no old loss at all. The loss does help.',
      ]),
      solution: solution('It owes $5m.', [
        step('A loss can be kept and taken off the profit of later years. It is called a [[net operating loss]].'),
        step('US federal rules let old losses cover at most 80% of one year’s profit.', '$100m * 80% = $80m'),
        step('The rest is taxed.', '($100m - $80m) * 25% = $5m'),
        step('Only $80m of the old loss was used. The other $20m waits for a later year.'),
      ]),
    }),
    play({
      title: 'Use up the old loss',
      text: 'You decide what Tremont earns from now on, the same every year, and how big the old loss was.',
      dials: [dial('profit', 'Profit each year', 'usdm', 100, [25, 200, 25], 0), dial('loss', 'The old loss', 'usdm', LOST, [0, 200, 25], 0)],
      work: (v) => {
        const years = ahead(v.profit, v.loss), now = years[0], done = years.findIndex((y) => y.left < 1e-9) + 1;
        return {
          out: [out('Old loss used this year', now.used), out('Tax paid this year', now.paid, { strong: true }), out('Old loss left for later', now.left)],
          say: !v.loss ? 'With no old loss, the whole profit is taxed.' : done === 1 ? 'The old loss is gone after one year.' : done ? `The old loss is used up in year ${done}.` : 'Five years are not enough to use up the old loss.',
          chart: { kind: 'stack', title: 'Tax on each year’s profit', labels: range(5, 1).map((n) => `Year ${n}`), series: [{ name: 'Paid', values: years.map((y) => y.paid) }, { name: 'Covered by the old loss', values: years.map((y) => y.covered) }], unit: 'usdm' },
        };
      },
      goal: {
        text: 'Leave the old loss at $100m and use all of it in one year.',
        done: (v) => v.loss === LOST && year(v.profit, v.loss).left < 1e-9,
        hint: '80% of the profit has to be as big as the whole loss.',
        after: 'It takes $125m of profit to use up a $100m loss in one year, and some of that profit is still taxed. A company that earns less gets there too. Federal losses from 2018 on do not expire, so it only takes longer.',
      },
    }),
    scene(
      ['renata', 'The income statement for the second year says tax of $25m. The company paid $5m. Which number is wrong?'],
      ['theo', 'Both are right. The income statement charges tax on the whole $100m it earned this year, and that is $25m. The company paid $5m of it in cash. The old loss took care of the other $20m.'],
      ['dana', 'The books saw that coming. In the year of the loss, the company expected to make money later. So it put $25m on the balance sheet: the tax that loss would save. That is a [[deferred tax asset]]. This year it used $20m of it.'],
    ),
    ask((rng) => {
      const profit = rng.step(50, 200, 50), loss = rng.pick([40, 60, 80, 120, 160, 200].filter((x) => x !== profit)), y = year(profit, loss), capped = loss > LIMIT * profit;
      return {
        kind: 'number', seconds: 70,
        prompt: `Your turn. A company brings an old loss of ${$(loss)} into the year and makes ${$(profit)} before tax. The tax rate is 25%, and an old loss can cover at most 80% of the year’s profit.`,
        fields: [
          field('paid', 'Tax it pays this year', y.paid, 'usdm', { traps: [trap(Math.max(0, profit - loss) * RATE, `You used more of the old loss than the rules allow. It can cover ${$(LIMIT * profit)} of this year’s profit at most.`), trap(profit * RATE, 'That is the tax without the old loss.'), trap(profit * (1 - LIMIT) * RATE, `The old loss is only ${$(loss)}, so it cannot cover the full 80%.`), trap(profit - y.used, 'That is the profit left to tax. The tax is a quarter of it.')] }),
          field('left', 'Old loss left for later', y.left, 'usdm', { traps: [trap(Math.max(0, loss - profit), `The loss covers at most 80% of the ${$(profit)}, so less of it is used than you took off.`), trap(loss, 'Some of it was used this year.')] }),
        ],
        hints: ['Work out 80% of the profit first.', 'The loss used is the smaller of that number and the whole loss.'],
        solution: solution(`It pays ${$(y.paid)}, and ${y.left ? $(y.left) : 'none'} of the old loss is left.`, [
          step('The most an old loss can cover this year.', `80% * ${profit} = ${LIMIT * profit}`),
          step(capped ? 'The old loss is bigger than that, so the limit decides.' : 'The old loss is smaller than that, so all of it is used.', `${loss} - ${y.used} = ${y.left}`),
          step('Tax is due on the rest of the profit.', `(${profit} - ${y.used}) * 25% = ${y.paid}`),
        ]),
      };
    }),
    play({
      title: 'Now the other way round',
      text: `Next Tremont buys a ${$(MACHINE.cost)} machine. Its books spread the cost over 5 years, $20m a year. The tax return may take much more of it in the first year. You choose how much, and then move through the years.`,
      dials: [dial('share', 'Deducted for tax in the first year', 'pct', 1, [0.2, 1, 0.2], 0), dial('year', 'End of year', 'int', 1, [1, 5, 1])],
      work: (v) => {
        const off = soFar(v.share, v.year, 'bs.dtl');
        return {
          out: [out('Deducted so far, tax return', -soFar(v.share, v.year, 'is.taxCurrent') / RATE), out('Deducted so far, books', soFar(v.share, v.year, 'is.depreciation')), out('Tax put off until later', off, { strong: true })],
          say: off > 1e-9 ? `The tax return is ahead of the books. Tax of ${$(off)} has been put off, and it will come due.` : v.share > 0.2001 ? 'The books have caught up. Every dollar that was put off has been paid.' : 'The tax return and the books go at the same speed, so nothing is ever put off.',
          chart: { kind: 'bar', title: 'Tax put off, at the end of each year', labels: range(5, 1).map((n) => `Year ${n}`), values: range(5, 1).map((n) => soFar(v.share, n, 'bs.dtl')), unit: 'usdm', highlight: v.year - 1 },
        };
      },
      goal: {
        text: 'Find a setting where no tax is put off any more.',
        done: (v) => Math.abs(soFar(v.share, v.year, 'bs.dtl')) < 1e-9,
        hint: 'What have the books deducted by the end of year 5?',
        after: 'The gap is zero when both have deducted the same amount. No tax was forgiven. It was paid later, and the company had the use of the cash until then. While it waits, it is a [[deferred tax liability]].',
      },
    }),
    ask({
      kind: 'sort',
      prompt: 'Each of these makes the books and the tax return disagree this year. What does that do to the tax bill in later years?',
      bins: [{ id: 'less', label: 'Less tax' }, { id: 'more', label: 'More tax' }, { id: 'never', label: 'No change' }],
      cards: [
        { text: 'A loss with no profit to use it against yet', bin: 'less', why: 'It will bring the bill down in a year with profit. Until then it is an asset.' },
        { text: 'A truck the tax return takes off in one year and the books in ten', bin: 'more', why: 'The tax return has nothing left to take off later, so those bills are higher. That is a liability.' },
        { text: 'Repairs promised this year, which the tax return deducts when they are made', bin: 'less', why: 'The books already count the cost. The deduction is still to come, so it is an asset.' },
        { text: 'Land sold now, with the gain taxed as the buyer pays over five years', bin: 'more', why: 'The books count the whole gain today, and the tax on it is still to come. That is a liability.' },
        { text: 'A government fine, which can never be deducted', bin: 'never', why: 'The tax return ignores it for good, so there is nothing to wait for.' },
        { text: 'Interest on city bonds that is free of federal tax', bin: 'never', why: 'The books count it as income, and the tax return never will.' },
      ],
      solution: solution('Ask who counted it first, and whether the other one ever will.', [
        step('If the books counted a cost first, the deduction is still to come: an asset. If the tax return deducted it first, the tax is still to come: a liability.'),
        step('If one of them will never count it, nothing is waiting, so nothing goes on the balance sheet.'),
      ]),
    }),
    keep('The income statement charges tax on this year’s profit, whenever the tax is paid. What will be saved later is an asset, what was put off is a liability, and each shrinks to nothing as the old loss or the machine behind it is used up.'),
  ],
};
