/** Pay in stock next to pay in cash: the same profit, more cash, and a smaller part of the company for everyone who was there first. */
import { say as write } from '~/core/fmt';
import { sum } from '~/core/num';
import { countShares } from '~/finance/dilution';
import { $, ask, dial, keep, moved, out, play, scene, solution, statements, step, type Lesson, type Line } from './_kit';

/** What Cinderford earns before it pays its engineers, what it pays them, and its shares: in millions, with the price in dollars. */
const EARNS = 100, PAY = 40, TAX = 0.25, SHARES = 100, PRICE = 20, YOURS = 10;

/** One year in which so much of the engineers' pay is stock and the rest is cash, and some shares may be bought back. */
function year(stock: number, buyback = 0) {
  const parts = [moved('cash-sale', { amount: EARNS, tax: TAX }), moved('cash-cost', { amount: PAY - stock, tax: TAX }), moved('stock-pay', { amount: stock, tax: TAX }), moved('buyback', { amount: buyback })];
  const of = (line: Line) => sum(parts.map((x) => x(line)));
  return { profit: of('is.netIncome'), cash: of('bs.cash') };
}
const shares = (granted: number, bought = 0): number => countShares({ basicShares: SHARES - bought / PRICE, rsus: granted / PRICE }, PRICE).shares;
const allCash = year(0);

export const lesson: Lesson = {
  id: 'acct.sbc',
  title: 'Pay people in stock and there is more cash. Is it free money?',
  blurb: 'What stock pay does to profit, to cash, and to everyone who already owns shares.',
  minutes: 7,
  steps: [
    scene(
      ['hollis', 'A founder once told me his engineers cost him nothing. He paid them in shares. Then he showed me the bank account to prove it.'],
      ['renata', 'And the bank account agreed with him?'],
      ['hollis', 'It did. I asked him who had paid the engineers, then. He is still thinking about it.'],
    ),
    ask({
      kind: 'choice', many: true, seconds: 40,
      prompt: `Cinderford Software pays its engineers ${$(PAY)} a year in cash. Next year it will pay them the same ${$(PAY)} in stock. Next to paying cash, which of these come out different?`,
      options: [
        { text: 'The cash in the bank', correct: true, why: `Nobody hands out ${$(PAY)} of cash, so it stays.` },
        { text: 'The number of shares', correct: true, why: 'The engineers are paid with new shares.' },
        { text: 'Net income', why: `The engineers did ${$(PAY)} of work either way, so the cost is the same.` },
        { text: 'EBITDA, before anyone adjusts it', why: 'Pay comes off EBITDA, whatever it is paid with.' },
      ],
      solution: solution('The cash and the share count.', [
        step('Pay in shares is still pay, so the income statement shows the same cost. It is called [[stock-based compensation]].'),
        step('The company keeps the cash and gives out new shares. Those are the two things that change.'),
      ]),
    }),
    play({
      title: 'Try it for a few years',
      text: `Cinderford earns ${$(EARNS)} a year before it pays its engineers. It has ${SHARES} million shares, and say they stay at $${PRICE}. You own ${YOURS} million of them.`,
      dials: [dial('stock', 'Part of the pay in stock', 'pct', 0, [0, 1, 0.1], 0), dial('years', 'Years of paying like this', 'int', 1, [1, 10, 1])],
      work: (v) => {
        const y = year(PAY * v.stock), all = shares(PAY * v.stock * v.years);
        return {
          out: [out('Net income each year', y.profit), out('Cash built up so far', y.cash * v.years, { strong: true }), out('Shares, in millions', all, { unit: 'num' }), out('Net income per share', y.profit / all, { unit: 'ps' })],
          say: all > SHARES ? `Your ${YOURS} million shares were 10% of the company. Now they are ${write(YOURS / all, 'pct', all < SHARES + 0.5 ? 2 : 1)}.` : `Your ${YOURS} million shares are 10% of the company.`,
        };
      },
      goal: {
        text: 'Build up $700m of cash without paying the engineers a dollar less.',
        done: (v) => year(PAY * v.stock).cash * v.years > 699.999,
        hint: `Paid all in cash, Cinderford builds up ${$(allCash.cash)} a year. Which part of the pay could stay in the bank?`,
        after: 'Net income never moved, because the work costs the same either way. The extra cash is there because the engineers took shares. You paid for it, and so did everyone else who owned shares: each of you now has a smaller part of the company.',
      },
    }),
    ask((rng) => statements(rng, 'stock-pay')),
    play({
      title: 'Undo it',
      text: `Cinderford pays all ${$(PAY)} in stock, and the owners complain that their part keeps shrinking. A company can fix that by buying shares back in the market. The price is still $${PRICE}.`,
      dials: [dial('stock', 'Paid in stock this year', 'usdm', PAY, [0, PAY, 10], 0), dial('buyback', 'Spent on buying shares back', 'usdm', 0, [0, 60, 10], 0)],
      work: (v) => {
        const y = year(v.stock, v.buyback), all = shares(v.stock, v.buyback);
        return {
          out: [out('Shares, in millions', all, { unit: 'num' }), out('Cash added this year', y.cash, { strong: true }), out('The same, with all pay in cash', allCash.cash)],
          say: all > SHARES ? `There are ${write(all - SHARES, 'num', 1)} million more shares than a year ago.` : all < SHARES ? `There are ${write(SHARES - all, 'num', 1)} million fewer shares than a year ago.` : 'There are as many shares as a year ago.',
        };
      },
      goal: {
        text: `Keep paying ${$(PAY)} in stock, and end the year with no more than ${SHARES} million shares.`,
        done: (v) => v.stock === PAY && shares(v.stock, v.buyback) < SHARES + 1e-9,
        hint: `The engineers were given ${$(PAY)} of new shares.`,
        after: `Buying back ${$(PAY)} of shares used up all the cash that stock pay had saved. Cinderford ends the year where cash pay would have put it. The cost was always there. For a while it was paid by the owners.`,
      },
    }),
    ask({
      kind: 'recall', talk: 30, seconds: 60,
      prompt: 'Out loud. “This company’s adjusted EBITDA adds back stock pay. Would you?”',
      points: [
        { id: 'cost', must: true, text: 'It is a real cost. Without the shares, the company would have to pay those people in cash.' },
        { id: 'who', must: true, text: 'The owners pay it by holding a smaller part of the company, or the company pays it by buying shares back.' },
        { id: 'why', text: 'Many companies and banks add it back because no cash leaves, so find out how a number was made before you use it.' },
        { id: 'same', text: 'Treat it the same way for every company you compare.' },
      ],
      solution: solution('I would leave it in as a cost. No cash leaves, and that is why many companies add it back. But without the shares they would have to pay those people in cash, and the owners do pay, by holding a smaller part of the company. What matters most is to treat it the same way for every company in the comparison.', [step('Stock pay is a cost with a different payer: the people who already own shares.')]),
      follow: [
        { ask: 'Why does the cash flow statement add it back, then?', answer: 'That statement only follows cash. The cost lowered net income and no cash left, so it goes back to get to the cash the business brought in.' },
      ],
    }),
    keep('Stock pay lowers profit the way cash pay does, and it leaves the cash in the bank. The people who already own shares pay for it with a smaller part of the company.'),
  ],
};
