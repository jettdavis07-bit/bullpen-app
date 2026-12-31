/** Five companies and one yardstick that does not fit them all: a bank, an owner of warehouses, a gold mine, two software companies and a pizza chain. */
import { capRateMove, priceToBook } from '~/finance/sectors';
import { annuity, perpetuity } from '~/finance/tvm';
import { $, ask, dial, fact, facts, field, keep, options, out, pct, play, range, roundTo, same, scene, solution, step, text, trap, x, type Lesson, type Rng } from './_kit';

/** The bank: what it took in and paid in interest, the shareholders’ money in it, and how fast that grows. */
const TOOK = 600, PAID = 225, BOOK = 900, GROWTH = 0.02, EARNS = 0.08, WANT = 0.11;
const bank = (earns: number, want: number) => priceToBook({ returnOnBook: earns, growth: GROWTH, costOfEquity: want });
const RETURNS = range(17).map((i) => roundTo(0.04 + i * 0.01, 2));

/** The mine: cash a year until the gold is gone, and a terminal value that would have it go on forever. */
const CASH = 40, RATE = 0.1, FOREVER = perpetuity(CASH, RATE), LIVES = range(20).map((i) => i + 1);
const real = (years: number) => annuity(CASH, RATE, years);

/** Two software companies that both went from 40 to 50: what the customers of a year ago pay now. */
const BEFORE = 40, NOW = 50, STAY = 46, LEAVE = 34;

/** Cap rates where both prices come out even: today, later, and an income that goes with them. */
const CAPS = [[0.05, 0.06, 30], [0.05, 0.07, 35], [0.06, 0.075, 30], [0.05, 0.0625, 25], [0.06, 0.08, 24], [0.07, 0.08, 28], [0.06, 0.07, 42]] as const;
const warehouses = (rng: Rng) => { const [from, to, noi] = rng.pick(CAPS); return { from, to, noi: noi * rng.pick([1, 2, 3]) }; };

export const lesson: Lesson = {
  id: 'val.sectors',
  title: 'What is the EBITDA of a bank?',
  blurb: 'Five companies, and why EV/EBITDA does not fit them all.',
  minutes: 7,
  steps: [
    text(`Theo has a list of five kinds of company: a bank, an owner of warehouses, a gold mine, a software company and a pizza chain. He needs a way to value each one, so he writes EV/EBITDA next to all five.\n\nThe bank comes first. Last year it took in ${$(TOOK)} of interest from people it had lent to, and it paid ${$(PAID)} of interest to savers. [[EBITDA]] is profit before interest, so Theo starts to take the interest out.`),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'To get to EBITDA, Theo takes the interest out of the bank’s numbers. What goes wrong?',
      options: options('He takes out the business itself', 'A bank borrows from savers and lends to others. The interest it earns, less the interest it pays, is how it makes a living.', [
        ['He forgets the people who will not pay back their loans', 'A bank does lose money on some loans, and it counts that as a cost. The problem comes before that.'],
        ['Nothing, since every company has a profit before interest', 'You can work out a number. It would be a bank without its lending and without its savers, which is no bank at all.'],
        ['He ignores the wear on its branches and computers', 'EBITDA ignores wear at every company. At a bank that is a small matter.'],
      ]),
      solution: solution('He takes out the business itself.', [
        step(`What the bank makes from lending comes from the interest.`, `${TOOK} - ${PAID} = ${TOOK - PAID}`),
        step('[[Enterprise value]] fails too. You would have to count what savers put in as debt, and taking in savings is what a bank is for.'),
        step('So start with what belongs to the shareholders. That is the price of the shares, next to profit and next to [[book value]].'),
      ]),
    }),
    play({
      title: 'A bank for less than its book',
      text: `The shareholders have ${$(BOOK)} of their own money in this bank. That is its book value. The stock market says the bank is worth ${$(BOOK * bank(EARNS, WANT).multiple)}, a third less. You decide what it earns each year on the ${$(BOOK)}, and what investors want from a bank like it, which is its [[cost of equity]]. It grows ${pct(GROWTH)} a year.`,
      dials: [dial('earns', 'Return on equity', 'pct', EARNS, [0.04, 0.2, 0.01], 0), dial('want', 'What investors want', 'pct', WANT, [0.08, 0.14, 0.01], 0)],
      work: (v) => {
        const b = bank(v.earns, v.want);
        return {
          out: [out('Profit next year', BOOK * v.earns, { decimals: 0 }), out('Worth of the shares', BOOK * b.multiple, { decimals: 0 }), out('Price to book', b.multiple, { unit: 'x', decimals: 2, strong: true }), out('P/E', b.pe, { unit: 'x' })],
          say: same(v.earns, v.want) ? 'It earns what investors want, so a dollar in the bank is worth a dollar.' : v.earns < v.want ? 'It earns less than investors want, so a dollar in the bank is worth less than a dollar.' : 'It earns more than investors want, so a dollar in the bank is worth more than a dollar.',
          chart: { kind: 'line', title: 'Price to book at each return on equity', x: RETURNS.map((r) => pct(r)), xLabel: 'Return on equity', unit: 'x', series: [{ name: `Investors want ${pct(v.want)}`, values: RETURNS.map((r) => roundTo(bank(r, v.want).multiple, 6)) }] },
        };
      },
      goal: {
        text: 'Get the bank to be worth exactly its book value.',
        done: (v) => same(v.earns, v.want),
        hint: 'You can move either dial. Look at both numbers when it works.',
        after: `A bank is worth its book when it earns what investors want. At the start this one earned ${pct(EARNS)} and they wanted ${pct(WANT)}, so ${x(bank(EARNS, WANT).multiple, 2)} its book was a fair price, and no bargain.`,
      },
    }),
    scene(
      ['renata', 'Good. So for a bank I want price to book, with [[return on equity]] next to it. And P/E. Next one.'],
      ['theo', 'The warehouses. They have EBITDA.'],
      ['dana', 'They do. But people who buy buildings think the other way around. They ask how much of the price comes back every year.'],
    ),
    ask((rng) => {
      const d = warehouses(rng), m = capRateMove(d);
      return {
        kind: 'number', seconds: 60,
        prompt: `Take a year of rent, less the cost of running the buildings. That income as a share of the price is called the [[cap rate]]. Buyers want ${pct(d.from)} today. What are the warehouses worth? And what if buyers start to want ${pct(d.to)}?`,
        show: [facts([fact('Rent, less running costs', d.noi, 'usdm', 0), fact('Cap rate today', d.from, 'pct', 0), fact('Cap rate later', d.to, 'pct', d.to === 0.0625 ? 2 : d.to === 0.075 ? 1 : 0)])],
        fields: [
          field('before', `Worth at ${pct(d.from)}`, m.before, 'usdm', { decimals: 0, within: { abs: 0.51 }, traps: [trap(d.noi * d.from, 'You multiplied. The income is a small part of the price, so divide by the cap rate.')] }),
          field('after', `Worth at ${pct(d.to, 2)}`, m.after, 'usdm', { decimals: 0, within: { abs: 0.51 }, traps: [trap((m.before * d.to) / d.from, 'Buyers want more for each dollar they pay, so they pay less.'), trap(d.noi * d.to, 'You multiplied. Divide by the cap rate.')] }),
        ],
        hints: [`${pct(d.from)} of the price is ${$(d.noi)}.`, 'Income divided by the cap rate is the price.'],
        solution: solution(`${$(m.before)} today, and ${$(m.after)} at ${pct(d.to, 2)}.`, [
          step('Divide the income by the cap rate.', `${d.noi} / ${pct(d.from)} = ${roundTo(m.before, 2)}`),
          step('Do it again with the new one.', `${d.noi} / ${pct(d.to, 2)} = ${roundTo(m.after, 2)}`),
          step(`A higher cap rate means a lower price. The buildings are the same, and they are worth ${pct(-m.change, 0)} less.`),
          step('For a company that owns many buildings, value each one, add them up and take off the debt.'),
        ]),
      };
    }),
    play({
      title: 'The gold runs out',
      text: `The mine makes ${$(CASH)} of cash a year. Theo forecasts the years until it closes, and then adds a [[terminal value]] as he would for any company. It counts ${$(CASH)} a year forever, starting after the mine has closed. Everything is discounted at ${pct(RATE)}. You decide how many years of gold are left.`,
      dials: [dial('years', 'Years of gold left', 'years', 5, [1, 20, 1], 0)],
      work: ({ years }) => {
        const worth = real(years), wrong = FOREVER - worth;
        return {
          out: [out('Cash until it closes', worth, { decimals: 0, strong: true }), out('Terminal value today', wrong, { decimals: 0 }), out('The two together', roundTo(FOREVER, 6), { decimals: 0 })],
          say: `Of Theo’s ${$(FOREVER)}, ${$(roundTo(wrong, 0))} is for gold that is not there.`,
          chart: { kind: 'line', title: 'What the mine is worth today, by years left', x: LIVES.map(String), xLabel: 'Years of gold left', unit: 'usdm', series: [{ name: 'Until it closes', values: LIVES.map((n) => roundTo(real(n), 6)) }, { name: 'With a terminal value', values: LIVES.map(() => roundTo(FOREVER, 6)) }] },
        };
      },
      goal: {
        text: 'How long would the gold have to last before the mistake is under $100m?',
        done: ({ years }) => FOREVER - real(years) < 100,
        hint: 'Watch the terminal value. Watch the total as well.',
        after: `It takes fifteen years. And the total was ${$(FOREVER)} the whole time, whether there was gold for one year or for twenty. So for a mine or an oil field, forecast every year until it closes, and stop. Then take off the cost of cleaning up.`,
      },
    }),
    ask({
      kind: 'choice', seconds: 45,
      prompt: `Now software. Two companies both went from ${$(BEFORE)} of yearly subscriptions to ${$(NOW)}. Everything else about them is alike. Which one would you pay more for?`,
      show: [{ type: 'table', head: ['', 'First', 'Second'], rows: [['A year ago', $(BEFORE), $(BEFORE)], ['Same customers today', $(STAY), $(LEAVE)], ['New customers', $(NOW - STAY), $(NOW - LEAVE)], ['Today', $(NOW), $(NOW)]] }],
      options: options('The first, because its old customers stay and buy more', 'It grew 15% before it signed up anybody new. The other one has to win back what it lost first.', [
        ['The second, because it signs up more new customers', `It has to. It lost ${$(BEFORE - LEAVE)} from the customers it had, and must win that back before it grows at all.`],
        ['Neither, because the sales and the growth are the same', 'They are the same this year. If next year is like it, the second one loses customers again before it grows.'],
        ['The first, because it has more customers than the second', 'The table does not say how many customers there are. It says how much the old ones pay now.'],
      ]),
      solution: solution('The first, because its old customers stay and buy more.', [
        step('Compare the same customers, one year apart.', `${STAY} / ${BEFORE} = ${pct(STAY / BEFORE)}`),
        step('At the second one they pay less than they did.', `${LEAVE} / ${BEFORE} = ${pct(LEAVE / BEFORE)}`),
        step('This is called [[net revenue retention]]. When a software company has no profit yet, people compare EV with its yearly subscriptions. Then growth and this number are the first two things to look at.'),
      ]),
    }),
    ask({
      kind: 'match', seconds: 60,
      prompt: 'Theo starts his list again. What belongs next to each one?',
      pairs: [
        { left: '**The bank**', right: 'Price to book, next to its return on equity' },
        { left: '**The warehouses**', right: 'A year of income, divided by a cap rate' },
        { left: '**The gold mine**', right: 'Every year of cash until it closes, and no more' },
        { left: '**Software with no profit yet**', right: 'EV to yearly subscriptions, next to growth' },
        { left: '**A pizza chain that rents every shop**', right: 'EBITDA before rent, with the leases counted in EV' },
      ],
      extra: ['EV/EBITDA, with savings counted as debt'],
      solution: solution('Ask how each one makes its money, and whether it will go on.', [
        step('The pizza chain is new here. Rent is a cost, so EBITDA is smaller at a chain that rents than at one that owns its shops. Add the rent back, and add the value of the leases to EV. Then the two can be compared. EBITDA before rent is called EBITDAR.'),
        step('Counting savings as debt would not rescue EV/EBITDA for the bank. EBITDA would still leave out its interest.'),
      ]),
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 65,
      prompt: 'Say it out loud. “How would you value a bank? And why not use EV/EBITDA?”',
      points: [
        { id: 'book', must: true, text: 'Price to book, with P/E next to it.' },
        { id: 'interest', must: true, text: 'Interest is the business of a bank, and EBITDA leaves it out.' },
        { id: 'return', must: true, text: 'What decides price to book is the return on equity, against what investors want.' },
        { id: 'number', text: `A number, such as ${pct(EARNS)} against ${pct(WANT)}, which gives about ${x(bank(EARNS, WANT).multiple, 2)}.` },
        { id: 'debt', text: 'What savers put in is not ordinary debt, so enterprise value does not work either.' },
      ],
      solution: solution(`With price to book, and P/E next to it. Most people use tangible book, which leaves out goodwill. A bank takes in savings and lends them out, so interest is what it earns and what it pays. EBITDA leaves interest out, and that leaves out the business. Enterprise value does not work either, because I would have to count people’s savings as debt. So I look at the shares alone. What matters is return on equity. A bank that earns what investors want is worth about its book. If it earns ${pct(EARNS)} and they want ${pct(WANT)}, with ${pct(GROWTH)} growth, it is worth about ${x(bank(EARNS, WANT).multiple, 2)}.`, [
        step('Say what you would use, why the usual one fails, and what the answer depends on.'),
        step('If they ask where the number comes from, it is the return less growth, divided by what investors want less growth.', `(${pct(EARNS)} - ${pct(GROWTH)}) / (${pct(WANT)} - ${pct(GROWTH)}) = ${roundTo(bank(EARNS, WANT).multiple, 2)}`),
      ]),
      follow: [
        { ask: `A bank trades at ${x(0.7)} its book. Is it cheap?`, answer: 'Not for that reason. I would look at what it earns on its book. If that is well below what investors want, then a price below book is what I would expect.' },
        { ask: 'And how would you value a mine?', answer: 'I would forecast the cash for every year until the ore is gone, discount those years and stop. A terminal value would pay for ore that is not there. Then I would take off the cost of closing it.' },
      ],
    }),
    keep('Before you use EV/EBITDA, ask how the company makes its money and whether that will go on. A bank needs price to book, a building needs a cap rate, and a mine needs a forecast that stops.'),
  ],
};
