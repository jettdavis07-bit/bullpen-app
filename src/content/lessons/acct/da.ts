/** One purchase, two schedules: what depreciation can change and what it never can. */
import { range, sum } from '~/core/num';
import { totalIs } from '~/finance/statements';
import { $, ask, dial, field, keep, options, out, play, scene, solution, step, text, trap, type Lesson } from './_kit';

const COST = 120, BEFORE = 60, YEARS = 15;
/** What each year carries. `extra` counts more in the first year than an even split would, and the later years carry less. */
function schedule(life: number, extra = 0): number[] {
  let left = COST;
  return range(YEARS).map((i) => {
    const d = i < life ? Math.max(left / (life - i), (left * (1 + extra)) / life) : 0;
    left -= d;
    return d;
  });
}
const profit = (depreciation: number) => totalIs({ revenue: BEFORE, depreciation }).preTax;

export const lesson: Lesson = {
  id: 'acct.da',
  title: 'Same trucks, same year. Why is one profit twice the other?',
  blurb: 'What depreciation can change, and what it never can.',
  minutes: 6,
  steps: [
    text('Two trucking companies bought the same trucks on the same day and paid the same $120m in cash. Both did the same business and brought in the same $60m before counting the trucks.\n\nThen they report profit before tax. Fairmont Freight says $20m. Ridgeway Freight says $40m.'),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'Which company had the better year?',
      options: options('Neither. The same things happened to both.', 'The trucks, the customers and the cash were the same. Only the schedule is different.', [
        ['Ridgeway. It made twice as much.', 'It says it did. Now look for one thing Ridgeway did that Fairmont did not.'],
        ['Fairmont. More of its trucks are paid for.', 'Both paid the whole $120m on the first day.'],
        ['Nobody can say until the tax is worked out.', 'These profits are before tax, so tax is not what sets them apart.'],
      ]),
      solution: solution('Neither. They disagree about how long the trucks will last.', [
        step('A truck is used for years, so its cost is spread over those years. That is [[depreciation]]. Fairmont says 3 years.', '120 / 3 = 40'),
        step('So Fairmont takes off $40m this year.', '60 - 40 = 20'),
        step('Ridgeway says 6 years, so it takes off only $20m.', '60 - 120 // 6 = 40'),
      ]),
    }),
    play({
      title: 'You are in charge of the schedule',
      text: 'This is Fairmont. The trucks are paid for, and they will be worth nothing at the end. You choose how many years they last, and whether the first year carries more than an even share.',
      dials: [dial('life', 'Years the trucks last', 'years', 3, [3, YEARS, 1], 0), dial('extra', 'Extra in the first year', 'pct', 0, [0, 1, 0.25], 0)],
      work: (v) => {
        const years = schedule(v.life, v.extra);
        return {
          out: [out('Paid for the trucks', COST), out('This year’s depreciation', years[0]), out('This year’s profit before tax', profit(years[0])), out('Depreciation over all the years', sum(years), { strong: true })],
          say: `The other ${$(COST - years[0])} of the cost is waiting in later years.`,
          chart: { kind: 'stack', title: 'Depreciation in each year', labels: years.map((_, i) => String(i + 1)), series: [{ name: 'This year', values: years.map((d, i) => (i ? 0 : d)) }, { name: 'Later years', values: years.map((d, i) => (i ? d : 0)) }], unit: 'usdm' },
        };
      },
      goal: {
        text: 'Get this year’s profit to $50m or more.',
        done: (v) => profit(schedule(v.life, v.extra)[0]) > 49.999,
        hint: 'The less this year carries, the higher its profit. How long would the trucks have to last?',
        after: 'You added at least $30m of profit, and no truck drove an extra mile. The cost did not go away. It moved to later years, and the years still add up to the $120m that was paid.',
      },
    }),
    ask((rng) => {
      const cost = rng.step(60, 300, 30), each = cost / 3, cell = (answer: number, note?: string, value = each) => ({ ask: true as const, unit: 'usdm' as const, decimals: 0, answer, traps: note ? [trap(value, note)] : undefined });
      const paid = 'Nothing is paid this year. The whole price left on the day the machine was bought.';
      return {
        kind: 'grid', seconds: 90, decimals: 0,
        prompt: `Fill in both columns. A company buys a machine for ${$(cost)} in cash. It lasts 3 years, with the same depreciation each year, and is worth nothing at the end.`,
        head: ['$ in millions', 'Cash paid', 'Depreciation'],
        rows: [
          { label: 'Year 1', cells: [cell(cost, 'That is the depreciation. The seller wanted the whole price on day one.'), cell(each, 'That is what was paid. This year only carries its share.', cost)] },
          { label: 'Year 2', cells: [cell(0, paid), cell(each)] },
          { label: 'Year 3', cells: [cell(0, paid), cell(each)] },
          { label: 'All three', total: true, cells: [cell(cost), cell(cost)] },
        ],
        hints: ['The cash leaves on the day of the purchase, all of it.', `Depreciation is ${$(cost)} shared over 3 years.`],
        solution: solution(`Both columns add up to ${$(cost)}. The cash leaves all at once, and the depreciation comes a third at a time.`, [
          step('The seller is paid on day one. That is called [[capital expenditures]], and it is the only cash that moves.'), step('The cost is shared out over the years.', `${cost} / 3 = ${each}`), step('Until a part of the cost is counted, it waits on the balance sheet, under [[PP&E]].'),
        ]),
      };
    }),
    scene(
      ['renata', 'Nobody is paid for depreciation. So is it a real cost?'],
      ['theo', 'The trucks were a real cost. They were paid for in full on the first day. Depreciation is that payment, counted a little at a time while the trucks wear out.'],
      ['hollis', 'I have seen a trucking company brag about its EBITDA for years. Then half the trucks had to be replaced in one summer, and the new ones were not free.'],
    ),
    ask((rng) => {
      const life = rng.pick([3, 4, 5]), each = rng.pick([20, 40, 60]), cost = life * each, saved = (cost - each) * 0.25;
      return {
        kind: 'number', seconds: 70,
        prompt: `The tax return has its own schedule. A company buys ${$(cost)} of trucks that last ${life} years, and it may take off the whole price in the first year. Its tax rate is 25% and it makes plenty of profit. Compared with ${$(each)} a year, how much less tax does it pay?`,
        fields: [
          field('first', 'Less tax in year 1', saved, 'usdm', { traps: [trap(cost * 0.25, `On the even schedule it would have taken off ${$(each)} anyway. Only the extra ${$(cost - each)} is new.`)] }),
          field('all', `Less tax over all ${life} years`, 0, 'usdm', { traps: [trap(saved, 'That is the first year. In the later years there is nothing left to take off, so the tax is higher than it would have been.'), trap(cost * 0.25, 'Either way it takes off the same total, so either way it pays the same total tax.')] }),
        ],
        hints: [`In year 1 it takes off ${$(cost)} and not ${$(each)}. How much more is that?`, 'Then add up everything it takes off over all the years, both ways.'],
        solution: solution(`It pays ${$(saved)} less in the first year, and nothing less in total.`, [
          step(`It takes off ${$(cost - each)} more in the first year.`, `(${cost} - ${each}) * 25% = ${saved}`), step('Over all the years it takes off the same total both ways, so the total tax is the same.'), step('It still wants the fast schedule. Tax paid later is cash it can use today.'),
        ]),
      };
    }),
    keep('The cash leaves once, on the day the machine is bought. Depreciation decides which years carry the cost, and it never changes how much the cost is.'),
  ],
};
