/** Growing until the money runs out: what working capital is, and what moves it. */
import { range } from '~/core/num';
import { $, ask, dial, keep, moved, out, play, scale, scene, solution, step, text, type Lesson } from './_kit';

/** Montrose sells $1m of tents a day, and they cost $0.6m to make. */
const A_DAY = 1, COST_A_DAY = 0.6, START = { customers: 44, stock: 60, suppliers: 30 };
const tied = (v: Record<string, number>) => { const owed = v.customers * A_DAY, stock = v.stock * COST_A_DAY, bills = v.suppliers * COST_A_DAY; return { owed, stock, bills, cash: owed + stock - bills, days: v.customers + v.stock - v.suppliers }; };

const YEAR = 365 * A_DAY, IN_BANK = 40, YEARS = 5, EARNS = { margin: 0.06, tax: 0.25 }, NOTHING = { receivables: 0, inventory: 0, payables: 0 };
/** Five years of growing: what the old sales earn, and what the new ones earn and tie up. */
function grow(v: Record<string, number>) {
  const t = tied({ ...START, customers: v.customers }), share = { receivables: t.owed / YEAR, inventory: t.stock / YEAR, payables: t.bills / YEAR };
  let sales = YEAR, cash = IN_BANK;
  const years = range(YEARS).map(() => {
    const old = moved('growth-uses-cash', { ...EARNS, ...NOTHING, sales }), added = moved('growth-uses-cash', { ...EARNS, ...share, sales: sales * v.growth });
    sales *= 1 + v.growth;
    cash += old('bs.cash') + added('bs.cash');
    return { profit: old('is.netIncome') + added('is.netIncome'), cash };
  });
  return { years, lowest: Math.min(IN_BANK, ...years.map((y) => y.cash)), out: years.findIndex((y) => y.cash < -1e-9) + 1 };
}

export const lesson: Lesson = {
  id: 'acct.wc',
  title: 'Orders doubled. Why is there no money for payday?',
  blurb: 'How a growing, profitable company runs out of cash.',
  minutes: 6,
  steps: [
    text('Montrose Outdoor makes tents. Orders doubled this year, and every tent sells for more than it costs to make. On Thursday the finance director says there is not enough in the bank to pay wages on Friday.\n\nNobody stole anything. The money is sitting in tents on the shelves and in bills that stores have not paid yet.'),
    ask({
      kind: 'choice', fixed: true, seconds: 30,
      prompt: 'Montrose sells $1m of tents a day. Stores used to pay after 30 days. Now they pay after 44. What did that do to the cash in the bank?',
      options: scale(['Nothing. The sales are the same.', 'It is $1m lower.', 'It is $14m lower.', 'It is $44m lower.'], 2, [
        'Profit is the same. The cash is not, because 14 more days of sales have not been paid for.',
        'That is one day of waiting. There are 14 more of them now.',
        'Fourteen more days of sales, at $1m a day, are waiting to be collected.',
        'That is everything the stores owe now. Even before, they owed 30 days of it.',
      ]),
      solution: solution('Cash is $14m lower, and profit has not moved.', [step('The stores owe 14 more days of sales than they used to.', '14 * 1 = 14'), step('It happens once. If they keep paying after 44 days and sales stay at $1m a day, the $14m stays out there and does not grow.')]),
    }),
    play({
      title: 'Get the money back',
      text: 'The tents cost $0.6m a day to make. You can press the stores to pay sooner, keep fewer tents in stock, or take longer to pay suppliers.',
      dials: [dial('customers', 'Days until stores pay', 'days', START.customers, [20, 60, 2]), dial('stock', 'Days of tents in stock', 'days', START.stock, [30, 90, 5]), dial('suppliers', 'Days until suppliers are paid', 'days', START.suppliers, [10, 60, 5])],
      work: (v) => {
        const t = tied(v);
        return {
          out: [out('Stores owe', t.owed), out('Tents in stock', t.stock), out('Owed to suppliers', t.bills), out('Cash tied up', t.cash, { strong: true })],
          say: t.days > 0 ? `Montrose pays for a tent and waits ${t.days} days for the money.` : t.days < 0 ? `Montrose has the money for a tent ${-t.days} days before it pays for it.` : 'Montrose is paid for a tent on the day it pays for it.',
        };
      },
      goal: {
        text: 'Bring the cash tied up down to $48m, without asking the stores for anything.',
        done: (v) => v.customers >= START.customers && tied(v).cash < 48.001,
        hint: 'Every five days of tents, or of suppliers’ bills, is $3m.',
        after: 'Profit never moved, and $14m or more came back to the bank. The cash tied up in running a business is its [[working capital]]: what customers owe, plus stock, less what suppliers are owed.',
      },
    }),
    scene(
      ['theo', 'So working capital is money you have to put in before you get any out.'],
      ['renata', 'Can it be less than zero?'],
      ['dana', 'Yes. A supermarket sells its milk in two days, for cash, and pays the dairy in thirty. Its suppliers pay for the shelves, and the more it sells, the more cash it has.'],
      ['renata', 'Montrose is not a supermarket. So what does growing do to Montrose?'],
    ),
    play({
      title: 'How fast can it grow?',
      text: 'Montrose sells $365m a year, earns 6% of that before tax, and has $40m in the bank. You decide how fast it grows for the next five years.',
      dials: [dial('growth', 'Growth in sales each year', 'pct', 0.1, [0, 1, 0.05], 0), dial('customers', 'Days until stores pay', 'days', START.customers, [20, 60, 2])],
      work: (v) => {
        const g = grow(v);
        return {
          out: [out('Profit after tax in the fifth year', g.years[YEARS - 1].profit), out('Lowest bank balance', g.lowest, { strong: true })],
          say: g.out ? `It makes a profit every year, and it runs out of cash in year ${g.out}.` : 'It makes a profit every year, and it never runs out of cash.',
          chart: { kind: 'line', x: range(YEARS, 1), xLabel: 'Year', series: [{ name: 'In the bank', values: g.years.map((y) => y.cash) }, { name: 'Profit', values: g.years.map((y) => y.profit) }], unit: 'usdm' },
        };
      },
      goal: {
        text: 'Grow 50% a year and never run out of cash.',
        done: (v) => v.growth > 0.499 && grow(v).lowest >= 0,
        hint: 'Set the growth first and see what breaks. Then ask who could pay sooner.',
        after: 'Every new sale has to be paid for before the store pays you. Grow fast enough and that costs more than the profit brings in. Being paid sooner fixed it. The other way is to borrow, or to sell shares.',
      },
    }),
    ask({
      kind: 'sort',
      prompt: 'Seven things happen at Montrose. Which way does each one move the cash in the bank?',
      bins: [{ id: 'up', label: 'More cash' }, { id: 'down', label: 'Less cash' }],
      cards: [
        { text: 'Stores take a week longer to pay', bin: 'down', why: 'The sales are made, and the money is still with the stores.' },
        { text: 'A store pays now for tents it wants in the spring', bin: 'up', why: 'The store is lending Montrose money until the tents arrive.' },
        { text: 'A container of tents arrives and is paid for', bin: 'down', why: 'Cash has turned into tents on a shelf.' },
        { text: 'Last year’s tents are sold and not replaced', bin: 'up', why: 'Tents on a shelf have turned back into cash.' },
        { text: 'Suppliers agree to wait two more weeks', bin: 'up', why: 'Montrose keeps the money for two more weeks.' },
        { text: 'Next year’s rent is paid early', bin: 'down', why: 'The cash has gone, and the rent has not been used yet.' },
        { text: 'Payday for December moves from December 31 to January 5', bin: 'up', why: 'On December 31 the cash is still in the bank. The staff are waiting for it.' },
      ],
      solution: solution('Ask who is holding the money.', [step('If customers, a shelf or a landlord have it, there is less in the bank.'), step('If suppliers, staff or customers are the ones waiting, there is more in the bank.')]),
    }),
    ask({
      kind: 'recall', talk: 30, seconds: 55,
      prompt: 'Now out loud. “How can a growing, profitable company run out of cash?”',
      points: [
        { id: 'first', must: true, text: 'It pays for goods and staff before its customers pay it.' },
        { id: 'grow', must: true, text: 'More sales mean more stock and more unpaid bills, and all of that has to be paid for first.' },
        { id: 'size', text: 'If working capital grows by more than profit, cash falls.' },
        { id: 'fix', text: 'It can collect sooner, hold less stock, pay suppliers later, or raise money.' },
      ],
      solution: solution('It has to pay for goods before its customers pay for them. When sales grow, stock and unpaid bills grow too, and that uses cash right away. If those grow by more than the profit, cash falls even in a record year. It can collect faster, hold less stock, pay suppliers later, or raise money to cover the gap.', [step('Say it with numbers if you can: $100m of new sales might earn $5m and tie up $20m.')]),
      follow: [{ ask: 'On the cash flow statement, why does an increase in receivables come off?', answer: 'Net income already counts those sales. The customers have not paid yet, so the cash is not here.' }],
    }),
    keep('Growth has to be paid for before customers pay for it. When stock and unpaid bills grow faster than profit, a good year ends with less cash.'),
  ],
};
