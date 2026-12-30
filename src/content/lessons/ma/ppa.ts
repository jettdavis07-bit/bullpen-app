/** A price of $300m, books that say $120m, and the tax nobody sent a bill for: where a purchase price goes and what it does afterwards. */
import { same } from '~/core/num';
import { runPurchase } from '~/finance/ppa';
import { $, ask, dial, fact, facts, field, keep, options, out, play, scene, solution, step, text, trap, until, type Lesson } from './_kit';

const PRICE = 300, BOOKS = 120, NAMED = 160;
const split = (names: number, machines: number) => runPurchase({ price: PRICE, bookEquity: BOOKS, writeUps: { intangibles: names, ppe: machines } });
/** The first year after the deal, when so much is written off over so many years. */
const after = (names: number, years: number) => { const r = runPurchase({ price: PRICE, bookEquity: BOOKS, writeUps: { intangibles: names, years } }), y = r.years[0]; return { off: y?.amortization ?? 0, income: -(y?.netIncome ?? 0), used: r.deferredTax - (y?.deferredTax ?? 0), saved: y?.saved ?? 0 }; };

export const lesson: Lesson = {
  id: 'ma.ppa',
  title: 'You paid $300m for $120m of things. Where is the rest?',
  blurb: 'Put a purchase price away piece by piece, and meet a tax that nobody sent a bill for.',
  minutes: 7,
  steps: [
    text('Last night a food company bought all the shares of a hot sauce maker for $300m. On the sauce maker’s own books, everything it owns less everything it owes comes to $120m.\n\nAt seven in the morning an accountant calls you. “I have $180m here with no name on it. Where do I put it?”'),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'What did the buyer get for the other $180m?',
      options: options('Things the old books leave out or show too low, and then goodwill.', 'Everything that can be named goes on first, at what it is worth. What is left of the price is goodwill.', [
        ['Nothing. It overpaid, so it books a loss that day.', 'It got something for the money: a name, recipes, customers. A loss comes later, and only if they turn out to be worth less.'],
        ['Goodwill, and all of the $180m is that.', 'Goodwill is what is left at the end. Everything with a name of its own comes first.'],
        ['The debts of the sauce maker, which it now has to pay.', 'It does take those on. They are already taken off in the $120m.'],
      ]),
      solution: solution('First things with a name, then [[goodwill]].', [step('The old books show what things cost years ago. A buyer has to record them at what they are worth on the day of the deal, and look for things that were never on the books.')]),
    }),
    play({
      title: 'Give the $180m a name',
      text: 'The name on the bottle, the recipes and the customers were never on the old books. The buildings and machines are on them, for less than they are worth. Put both on at what they are worth now. The tax rate is 25%.',
      dials: [dial('names', 'Name, recipes, customers', 'usdm', 0, [0, 200, 20], 0), dial('machines', 'Buildings, above the books', 'usdm', 0, [0, 60, 20], 0)],
      work: (v) => {
        const r = split(v.names, v.machines);
        return {
          out: [out('Added to the old books', r.writeUps, { decimals: 0 }), out('Deferred tax that comes along', r.deferredTax, { decimals: 0 }), out('Everything with a name, net', r.netAssets, { decimals: 0 }), out('Goodwill', r.goodwill, { strong: true, decimals: 0 })],
          say: r.bargain > 0 ? `Now the things are worth ${$(r.bargain)} more than the price. Somebody should check those values again.` : same(r.goodwill, 0) ? 'Everything the buyer paid for has a name.' : `The buyer paid $300m for things worth ${$(r.netAssets)}. The other ${$(r.goodwill)} is goodwill.`,
        };
      },
      goal: {
        text: 'Name exactly enough to leave no goodwill at all.',
        done: (v) => { const r = split(v.names, v.machines); return same(r.goodwill, 0) && r.bargain === 0; },
        hint: 'Adding $180m is not enough. Look at the second line.',
        after: 'It takes $240m to fill a gap of $180m. Each $100m you add brings $25m of [[deferred tax liability|deferred tax]] with it, so it fills only $75m. In a real deal some goodwill is usually left. Trained staff and the savings a buyer hopes for have no line of their own.',
      },
    }),
    scene(
      ['renata', 'Where does that tax come from? Nobody sent us a bill.'],
      ['theo', 'We bought the shares, so the tax return keeps the old values. The books will write off the new, higher ones. The tax return will not, so the company pays more tax than its books suggest. That extra tax goes on as a liability today.'],
      ['dana', 'If we had bought the assets themselves, the tax return would start from the price too. Then there would be no gap, and nothing to put aside.'],
    ),
    ask((rng) => {
      const d = until(rng, (r) => { const book = r.step(60, 240, 20), names = r.step(40, 160, 20), machines = r.step(20, 60, 20), price = book + r.step(100, 300, 20), tax = (names + machines) / 4; return { book, names, machines, price, tax, goodwill: price - book - names - machines + tax }; }, (x) => x.goodwill >= 30);
      const up = d.names + d.machines;
      return {
        kind: 'number', seconds: 70,
        prompt: 'Another company, again all of its shares. Put the price away.',
        show: [facts([fact('Price', d.price, 'usdm', 0), fact('Equity on the old books', d.book, 'usdm', 0), fact('Brand and customers, not on the books', d.names, 'usdm', 0), fact('Machines, above their book value', d.machines, 'usdm', 0), fact('Tax rate', 0.25, 'pct', 0)])],
        fields: [
          field('tax', 'Deferred tax liability', d.tax, 'usdm', { decimals: 0, traps: [trap(d.names / 4, 'The machines were written up too, so they bring deferred tax as well.')] }),
          field('goodwill', 'Goodwill', d.goodwill, 'usdm', { decimals: 0, traps: [trap(d.price - d.book, 'That is the whole gap. Take out everything that has a name first.'), trap(d.price - d.book - up, 'You left out the deferred tax. It is something the company owes, so there is more left over.'), trap(d.price - d.book - up - d.tax, 'The deferred tax is owed. It makes the net assets smaller, and goodwill larger.')] }),
        ],
        hints: ['Tax at 25% on both write-ups together.', 'Old equity, plus the write-ups, less the deferred tax. What is left of the price is goodwill.'],
        solution: solution(`${$(d.tax)} of deferred tax and ${$(d.goodwill)} of goodwill.`, [
          step('Both write-ups together.', `${$(d.names)} + ${$(d.machines)} = ${$(up)}`),
          step('Tax on them, put aside.', `25% * ${$(up)} = ${$(d.tax)}`),
          step('What the buyer got, with a name on it.', `${$(d.book)} + ${$(up)} - ${$(d.tax)} = ${$(d.book + up - d.tax)}`),
          step('The rest of the price.', `${$(d.price)} - ${$(d.book + up - d.tax)} = ${$(d.goodwill)}`),
        ]),
      };
    }),
    play({
      title: 'The years after',
      text: `Say the name, the recipes and the customers go on at $${NAMED}m. They are written off a little each year, which is called [[amortization]]. The question is over how many years.`,
      dials: [dial('names', 'Put on the books', 'usdm', NAMED, [0, 200, 20], 0), dial('years', 'Written off over', 'years', 10, [5, 20, 5], 0)],
      work: (v) => {
        const a = after(v.names, v.years);
        return {
          out: [out('Written off each year', a.off), out('Net income is lower by', a.income, { strong: true }), out('Deferred tax used up', a.used), out('Cash tax saved', a.saved)],
          say: v.names === 0 ? 'With nothing to write off, profit stays as it was.' : `Profit is ${$(a.income)} lower every year for ${v.years} years, and no cash moves.`,
        };
      },
      goal: {
        text: `The CFO says that net income must not fall by more than $6m a year. Leave the $${NAMED}m as it is and get there.`,
        done: (v) => v.names === NAMED && after(v.names, v.years).income <= 6 + 1e-9,
        hint: 'The same amount spread over more years is less each year.',
        after: 'Over 20 years, $8m is written off each year. Net income falls by $6m, and the other $2m comes out of the deferred tax. The tax return sees none of this, so no cash moves. The years have to be how long those things will really last, and auditors check that. A public company does not write off goodwill this way, so they check the split of the price too.',
      },
    }),
    ask({
      kind: 'sort', seconds: 40,
      prompt: 'Three more bills from the same night, and two things the buyer hopes for. Where do they go?',
      bins: [{ id: 'gw', label: 'Goodwill' }, { id: 'now', label: 'Cost now' }, { id: 'loan', label: 'Over the loan' }],
      cards: [
        { text: 'The bankers’ fee for advice', bin: 'now', why: 'The advice is used up when the deal closes, and none of this money went to the sellers.' },
        { text: 'The fee for arranging the loan', bin: 'loan', why: 'The loan helps for as long as it lasts, so its fee is spread over the same years.' },
        { text: 'The lawyers’ bill for the contract', bin: 'now', why: 'It is a cost of doing the deal, like the bankers’ fee.' },
        { text: 'A trained staff that stays', bin: 'gw', why: 'The buyer pays for it and cannot put it on a line of its own.' },
        { text: 'Savings from sharing trucks', bin: 'gw', why: 'They are part of why the price was high, and nobody can sell them separately.' },
      ],
      solution: solution('Advice is a cost right away, the loan’s fee is spread over the loan, and what the buyer hopes for sits in goodwill.', [step('Goodwill is a part of what was paid to the sellers. The bankers, the lawyers and the lender got none of that money. They were paid for something else.')]),
    }),
    ask((rng) => {
      const book = rng.pick([100, 140, 180]), price = book + rng.pick([200, 300, 400]), names = rng.pick([80, 120, 160]), tax = names / 4, goodwill = price - book - names + tax;
      return {
        kind: 'recall', talk: 35, seconds: 60,
        prompt: `Your turn, out loud. “A buyer pays ${$(price)} for all the shares of a company with ${$(book)} of book equity. Its brand is worth ${$(names)} and was never on the books. Where does the other ${$(price - book)} go?” Use a tax rate of 25%.`,
        points: [
          { id: 'names', must: true, text: `The brand goes on the books first, at ${$(names)}.` },
          { id: 'tax', must: true, text: `Because shares were bought, a deferred tax liability of ${$(tax)} comes with it.` },
          { id: 'rest', must: true, text: `What is left is goodwill: ${$(goodwill)}.` },
          { id: 'years', text: 'The brand is written off over the years it will last, or not at all if it should last for good. Goodwill is not, and is tested for a fall in value.' },
        ],
        solution: solution(`The brand goes on at ${$(names)}. The tax return keeps the old values because shares were bought, so ${$(tax)} of deferred tax goes on as a liability. That makes net assets of ${$(price - goodwill)}, and the last ${$(goodwill)} of the price is goodwill.`, [
          step('Net assets, with the brand and the tax on it.', `${$(book)} + ${$(names)} - ${$(tax)} = ${$(price - goodwill)}`), step('The rest is goodwill.', `${$(price)} - ${$(price - goodwill)} = ${$(goodwill)}`),
        ]),
        follow: [{ ask: 'What if the target had goodwill on its own books already?', answer: 'It comes out first. It is left over from the target’s own old deals, and the new goodwill replaces it.' }],
      };
    }),
    keep('Put a value on everything that has a name, and take off the deferred tax on what was written up. Whatever is left of the price is goodwill.'),
  ],
};
