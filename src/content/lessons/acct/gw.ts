/** Goodwill from the day a company is bought to the day it is written off, and the few things that notice. */
import { runPurchase } from '~/finance/ppa';
import { totalIs } from '~/finance/statements';
import { $, ask, dial, keep, moved, options, out, play, scene, solution, step, text, type Lesson } from './_kit';

const DEAL = { price: 500, owns: 250, owes: 50 }, TAX = 0.25;
/** What is left of the price once everything that can be listed is taken off. Nothing is worth more than its books say, so no deferred tax comes into it. */
const deal = (v: { price: number; owns: number; owes: number }) => runPurchase({ price: v.price, bookEquity: v.owns - v.owes, taxRate: TAX });
const GOODWILL = deal(DEAL).goodwill;

/** Westbury before the write-off, and the promise it made to its bank: debt is at most 40% of debt and equity together. */
const BEFORE = totalIs({ revenue: 900, cogs: 500, sga: 200, depreciation: 40, interestExpense: 20, taxCurrent: 35 }), CASH = 60, DEBT = 400, EQUITY = 800, LIMIT = 0.4;
function after(amount: number) {
  const x = moved('goodwill-write-down', { amount, tax: TAX }), equity = EQUITY + x('bs.retained');
  return { ebitda: BEFORE.ebitda + x('is.ebitda'), profit: BEFORE.netIncome + x('is.netIncome'), cash: CASH + x('bs.cash'), equity, debt: DEBT / (DEBT + equity) };
}

export const lesson: Lesson = {
  id: 'acct.gw',
  title: `It lost ${$(GOODWILL)} in one morning, and no cash left. How?`,
  blurb: 'Where goodwill comes from, and what notices when it is written off.',
  minutes: 6,
  steps: [
    text(`Three years ago Westbury Foods bought a chain of bakeries for ${$(DEAL.price)} in cash. This morning it announced a charge of ${$(GOODWILL)} on that deal, and a year of profit turned into a loss.\n\nYour roommate reads the news over your shoulder. “How do you lose ${$(GOODWILL)} before breakfast? Where did it go?”\n\nTo answer that, go back to the day of the deal.`),
    play({
      title: 'What did the price buy?',
      text: 'The buyer lists everything the bakeries own at what it is worth, and everything they owe. Whatever the list does not explain is called [[goodwill]].',
      dials: [dial('price', 'Price paid', 'usdm', DEAL.price, [200, 600, 50], 0), dial('owns', 'What the bakeries own', 'usdm', DEAL.owns, [100, 600, 50], 0), dial('owes', 'What they owe', 'usdm', DEAL.owes, [0, 150, 50], 0)],
      work: (v) => {
        const d = deal({ price: v.price, owns: v.owns, owes: v.owes });
        return {
          out: [out('The list, less debts', d.netAssets), out('Goodwill', d.goodwill, { strong: true })],
          say: d.goodwill > v.price ? `The bakeries owe more than they own, and the buyer takes that on too. So goodwill is ${$(d.goodwill)}, more than the price.` : d.goodwill ? `Of the ${$(v.price)}, ${$(d.goodwill)} paid for things that are on no list.` : d.bargain ? `The price is ${$(d.bargain)} less than the list is worth. That is rare. There is no goodwill, and the buyer books a gain.` : 'The list explains the whole price.',
        };
      },
      goal: {
        text: `Get goodwill to zero and still pay ${$(DEAL.price)}.`,
        done: (v) => v.price === DEAL.price && deal({ price: v.price, owns: v.owns, owes: v.owes }).goodwill === 0,
        hint: 'Goodwill is what the list does not explain. Make the list worth more.',
        after: 'Goodwill is only what is left over. In a real deal it is what the buyer pays for people who work well together, for growth it expects, and for savings from joining two companies. Nobody can sell those one by one.',
      },
    }),
    ask({
      kind: 'sort',
      prompt: `Today Westbury decides the ${$(GOODWILL)} of goodwill is worth nothing and writes it off. It had bought the shares, so the tax return ignores all of this. Which of these move?`,
      bins: [{ id: 'moves', label: 'Moves' }, { id: 'stays', label: 'Stays where it was' }],
      cards: [
        { text: 'EBITDA', bin: 'stays', why: 'The charge comes off below EBITDA, next to depreciation.' },
        { text: 'EBIT', bin: 'moves', why: 'It comes off before EBIT, so EBIT falls by the whole charge.' },
        { text: 'Net income', bin: 'moves', why: 'It falls by the whole charge, because no tax is saved.' },
        { text: 'The tax bill', bin: 'stays', why: 'The tax return never counted this goodwill, so losing it saves nothing.' },
        { text: 'Cash', bin: 'stays', why: `The ${$(DEAL.price)} left three years ago, on the day of the deal.` },
        { text: 'Total assets', bin: 'moves', why: 'Goodwill was one of them, and it is gone.' },
        { text: 'The owners’ equity', bin: 'moves', why: 'The loss ends up in retained earnings.' },
        { text: 'What it owes the bank', bin: 'stays', why: 'A write-off pays nobody back.' },
      ],
      solution: solution('Profit and equity move. Cash, tax, debt and EBITDA do not.', [
        step('The charge is called an [[impairment]]. It lowers EBIT, net income, goodwill and retained earnings, all by the same amount.'),
        step('On the cash flow statement it is added straight back, because no cash left this year.'),
      ]),
    }),
    play({
      title: 'So does it matter?',
      text: 'Westbury has promised its bank that debt will never be more than 40% of its debt and equity together. You decide how much goodwill it writes off.',
      dials: [dial('amount', 'Goodwill written off', 'usdm', 0, [0, GOODWILL, 20], 0)],
      work: (v) => {
        const x = after(v.amount);
        return {
          out: [out('EBITDA', x.ebitda), out('Cash in the bank', x.cash), out('Net income', x.profit), out('The owners’ equity', x.equity), out('Debt’s share', x.debt, { unit: 'pct', strong: true })],
          say: x.debt > LIMIT + 1e-9 ? 'The promise is broken. The bank can ask for a higher rate, or for its money back.' : x.profit < 0 ? 'The year is now a loss, and the promise to the bank still holds.' : v.amount ? 'Less profit, less equity, and the promise to the bank still holds.' : 'Nothing is written off yet.',
        };
      },
      goal: {
        text: 'Find a write-off that breaks the promise.',
        done: (v) => after(v.amount).debt > LIMIT + 1e-9,
        hint: 'The debt never moves. What happens to the other part?',
        after: 'Not a dollar left the company, and it can pay its loan as well as it could yesterday. It has still broken its [[covenant]], because equity is smaller. When you see a write-off, look at what the company has promised its lenders.',
      },
    }),
    ask({
      kind: 'choice', seconds: 45,
      prompt: '“A company writes off $100m of goodwill from a deal where it bought the shares. The tax rate is 25%. What happens?” Two people answer. Whose answer would you rather give?',
      show: [
        { type: 'text', text: '**First answer.** “Pre-tax income is down $100m, so at 25% tax net income is down $75m. I add back the $100m, and cash is up $25m from the tax saved.”' },
        { type: 'text', text: '**Second answer.** “Net income is down the full $100m, because the tax return ignores the charge. I add it all back, so cash does not move. Goodwill and retained earnings are both down $100m.”' },
      ],
      options: options('The second. No tax is saved, so cash stays put.', 'It gets the tax right, and it says where both sides of the balance sheet move.', [
        ['The first. An expense always saves tax.', 'Only when the tax return counts it. Here it does not.'],
        ['Neither. Cash falls by the whole $100m.', 'The cash left when the company was bought.'],
        ['Either. It depends on the tax rate.', 'The rate does not matter, because the charge is never deducted.'],
      ]),
      solution: solution('The second one.', [
        step('The first answer would be right for depreciation. It fails here because nobody gets a tax deduction for goodwill that came from buying shares.'),
        step('If a company buys the assets of a business, the tax return does deduct the goodwill, over 15 years. Then a write-off brings deferred tax with it. Say so if they ask.'),
      ]),
    }),
    scene(
      ['theo', 'So why did Westbury wait three years to say it?'],
      ['hollis', 'Nobody likes to. The day you write it down is the day you admit you paid too much. The money was gone the day you signed.'],
      ['dana', 'They do have to look. A public company in the US does not wear goodwill down a little each year. It checks at least once a year whether the business is still worth what the books say. Once written down, it never goes back up.'],
    ),
    keep('Goodwill is the part of a price that no list of assets explains. The cash left on the day of the deal, so writing goodwill off lowers profit and equity and leaves cash alone.'),
  ],
};
