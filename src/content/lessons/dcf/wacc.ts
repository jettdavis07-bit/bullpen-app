/** Parking garages with no debt, a bank that lends at 5%, and a founder who cannot see why anybody would pay shareholders 10%. */
import { wacc, waccCurve } from '~/finance/wacc';
import { $, apart, ask, dial, fact, facts, field, keep, near, options, out, pct, play, range, scale, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

const TAX = 0.25, SHARES = range(17).map((i) => i * 0.05);
/** The garages at one share of debt. What shareholders and lenders ask for comes from the engine's made-up curve. */
const mix = (debt: number, tax = TAX) => waccCurve({ riskFree: 0.04, premium: 0.05, unleveredBeta: 1.2, tax, debtShares: [debt] }).points[0];
const NONE = mix(0), HALF = mix(0.5), OFFER = 0.05, BEST = SHARES.map((d) => mix(d)).reduce((a, b) => (b.wacc < a.wacc ? b : a));
/** The sum the founder did: the loan at the first price, and shareholders who never ask for more. */
const founder = (debt: number): number => wacc({ debt, equity: 1 - debt, costOfDebt: OFFER, costOfEquity: NONE.costOfEquity, tax: TAX }).value;
/** Next year the garages make $30m of free cash flow, and it grows 2% a year. */
const worth = (rate: number): number => 30 / (rate - 0.02);
const best = (debt: number, tax: number): boolean => { const all = SHARES.map((d) => mix(d, tax).wacc); return mix(debt, tax).wacc - Math.min(...all) < 0.00005; };
const split = (debt: number, tax: number): string => { const p = mix(debt, tax), d = Math.round(debt * 100); return d ? `Of every $100, $${d} comes from lenders at ${pct(p.afterTaxDebt)}${tax ? ' after tax' : ''}, and $${100 - d} from shareholders at ${pct(p.costOfEquity)}.` : `Every dollar comes from shareholders, and they want ${pct(p.costOfEquity)}.`; };

/** The page of the fresh question. `o` swaps in one number that somebody might take by mistake. */
interface Page { debt: number; value: number; book: number; equity: number; now: number; old: number }
const weigh = (c: Page, o: Partial<{ equity: number; debt: number; tax: number }> = {}): number => wacc({ debt: c.debt, equity: o.equity ?? c.value, costOfDebt: o.debt ?? c.now, costOfEquity: c.equity, tax: o.tax ?? TAX }).value;

export const lesson: Lesson = {
  id: 'dcf.wacc',
  title: 'Debt costs 5% and equity costs 10%. Why not use only debt?',
  blurb: 'What a company pays for its money, and what happens to the price when it borrows more.',
  minutes: 8,
  steps: [
    text(`A company runs parking garages and has never borrowed a dollar. Its shareholders expect to earn ${pct(NONE.costOfEquity)} a year. This week a bank offered to lend at ${pct(OFFER)}.\n\nThe founder does a sum. Interest comes off the profit that is taxed, so at a 25% tax rate the loan really costs ${pct(OFFER * (1 - TAX), 2)}. “Then let’s borrow, buy back half of the shares, and pay about ${pct(founder(0.5), 0)} for our money.” The average of what lenders and shareholders want, weighed by the size of each part, is called the [[WACC]].`),
    ask({
      kind: 'choice', fixed: true, seconds: 30,
      prompt: 'Half of the money is now a loan, and half still comes from shareholders. What do you think the WACC really is?',
      options: scale(['About 4%', 'About 7%', 'About 10%', 'About 13%'], 2, [
        'That is close to what the loan costs after tax. The other half of the money comes from shareholders.',
        'That is the founder’s sum. It takes for granted that nobody asks for more when the loan gets this big.',
        `It comes to ${pct(HALF.wacc)}. Both groups change their price.`,
        'They both ask for more, and it does not get that bad at half. The interest still saves tax.',
      ]),
      solution: solution(`About 10%. It is ${pct(HALF.wacc)}, and the founder expected ${pct(founder(0.5))}.`, [
        step('This is the founder’s sum: half of the money at each price.', `50% * 10% + 50% * 3.75% = ${pct(founder(0.5))}`),
        step(`With that much debt, the bank wants ${pct(HALF.costOfDebt, 2)}, or ${pct(HALF.afterTaxDebt)} after tax. Shareholders are now paid after the bank, and they want ${pct(HALF.costOfEquity)}.`, `50% * ${pct(HALF.costOfEquity)} + 50% * ${pct(HALF.afterTaxDebt)} = ${pct(HALF.wacc)}`),
      ]),
    }),
    play({
      title: 'Borrow a little, or a lot',
      text: 'You decide how much of the company is paid for with debt. The bank and the shareholders tell you what they want for it. These prices are made up, and the pattern is the usual one. At the end of 2026 everybody would ask for more, because the US government itself paid about 5% on a ten-year bond.',
      dials: [dial('debt', 'Share of debt', 'pct', 0.5, [0, 0.8, 0.05], 0)],
      work: (v) => {
        const p = mix(v.debt);
        return {
          out: [out('Shareholders want', p.costOfEquity, { unit: 'pct' }), out('Lenders want, after tax', p.afterTaxDebt, { unit: 'pct' }), out('The founder’s sum', founder(v.debt), { unit: 'pct', decimals: 2 }), out('WACC', p.wacc, { unit: 'pct', decimals: 2, strong: true })],
          say: split(v.debt, TAX),
          chart: { kind: 'line', title: 'WACC, and what the founder expected', x: SHARES.map((d) => pct(d, 0)), series: [{ name: 'WACC', values: SHARES.map((d) => mix(d).wacc) }, { name: 'Founder’s sum', values: SHARES.map(founder) }], unit: 'pct', xLabel: 'Share of debt' },
        };
      },
      goal: {
        text: 'Find the mix with the lowest WACC.',
        done: (v) => best(v.debt, TAX),
        hint: 'Come down from half, one step at a time, until it stops falling.',
        after: `The lowest is ${pct(BEST.wacc)}, at about a third debt. With no debt it was ${pct(NONE.wacc)}. If the garages make $30m of free cash flow next year, growing 2% a year, that takes their value from ${near(worth(NONE.wacc))} to ${near(worth(BEST.wacc))}. Past that point both groups raise their price faster than the cheap loan helps.`,
      },
    }),
    scene(
      ['renata', `Nothing about the garages changed. Why do shareholders want ${pct(HALF.costOfEquity)} at half debt?`],
      ['theo', 'They are paid last. The interest is due every year, good or bad. So in a bad year, a much bigger part of what is left for them is gone.'],
      ['renata', 'And why do you take tax off the loan and not off the shares?'],
      ['dana', 'Interest comes off before tax is worked out. Pay $4 of interest, and the tax bill is $1 lower. Pay shareholders $4, and the tax bill stays where it is.'],
    ),
    play({
      title: 'Now take the tax away',
      text: 'The same garages, with a dial for the tax rate. You start at the best mix you just found.',
      dials: [dial('tax', 'Tax rate', 'pct', TAX, [0, 0.4, 0.05], 0), dial('debt', 'Share of debt', 'pct', 0.35, [0, 0.8, 0.05], 0)],
      work: (v) => {
        const p = mix(v.debt, v.tax);
        return {
          out: [out('Shareholders want', p.costOfEquity, { unit: 'pct' }), out('Lenders want', p.costOfDebt, { unit: 'pct' }), out('Lenders want, after tax', p.afterTaxDebt, { unit: 'pct' }), out('WACC', p.wacc, { unit: 'pct', decimals: 2, strong: true })],
          say: split(v.debt, v.tax),
        };
      },
      goal: {
        text: 'Set the tax rate to zero. Then find the best mix again.',
        done: (v) => v.tax === 0 && best(v.debt, 0),
        hint: 'With no tax, does any amount of debt get you below 10%?',
        after: 'With no tax, the best mix here has no debt at all. A loan changes who is paid first. It does not bring one more car into the garages. What the company gains from borrowing is the tax it saves on the interest, and past a point the higher prices cost more than that.',
      },
    }),
    ask((rng) => {
      const c = until(rng, (r) => { const shares = r.pick([20, 25, 30, 40, 50]), price = r.pick([12, 14, 16, 18, 24, 27]), debt = r.step(60, 400, 10); return { shares, price, debt, value: shares * price, book: Math.round((shares * price * r.pick([0.3, 0.4, 0.5])) / 10) * 10, equity: r.pick([0.1, 0.11, 0.12, 0.13]), now: r.pick([0.06, 0.08]), old: r.pick([0.04, 0.05]) }; }, (d) => { const w = (d.debt / (d.debt + d.value)) * 100; return whole(w) && w % 5 === 0 && w >= 15 && w <= 40 && apart(0.0005, weigh(d), weigh(d, { tax: 0 }), weigh(d, { debt: d.old }), weigh(d, { equity: d.book })); });
      const w = c.debt / (c.debt + c.value), after = c.now * (1 - TAX), value = weigh(c);
      return {
        kind: 'number', seconds: 80,
        prompt: 'A different company, and a page with more on it than you need. Work out its WACC.',
        show: [facts([fact('Shares', c.shares, 'shares', 0), fact('Share price', `$${c.price}`), fact('Equity on the balance sheet', c.book, 'usdm', 0), fact('Debt', c.debt, 'usdm', 0), fact('Interest rate on its old bonds', c.old, 'pct', 0), fact('What a buyer of those bonds earns now', c.now, 'pct', 0), fact('Cost of equity', c.equity, 'pct', 0), fact('Tax rate', TAX, 'pct', 0)])],
        fields: [
          field('share', 'Share of debt', w, 'pct', { decimals: 0, traps: [trap(c.debt / (c.debt + c.book), 'That uses the equity on the balance sheet. Shareholders want their return on what the shares are worth today.'), trap(c.debt / c.value, 'That is debt over equity. Divide by the two together.')] }),
          field('wacc', 'WACC', value, 'pct', { decimals: 2, within: { abs: 0.00015 }, traps: [
            trap(weigh(c, { tax: 0 }), 'You left out the tax that the interest saves.'),
            trap(weigh(c, { debt: c.old }), 'That is the rate it agreed to years ago. Use what new debt would cost today.'),
            trap(weigh(c, { equity: c.book }), 'That uses the equity on the balance sheet. Use the shares times their price.'),
          ] }),
        ],
        hints: [`The equity is worth ${c.shares}m shares times $${c.price}.`, 'Debt goes in at today’s rate, after tax.'],
        solution: solution(`${pct(value, 2)}, with ${pct(w, 0)} debt.`, [
          step('Value the equity at the share price.', `${c.shares} * ${c.price} = ${c.value}`),
          step('Then the share of debt.', `${c.debt} / (${c.debt} + ${c.value}) = ${pct(w, 0)}`),
          step('Debt costs what its bonds pay a buyer today, their [[yield to maturity|yield]], less the tax it saves.', `${pct(c.now)} * (1 - 25%) = ${pct(after, 2)}`),
          step('Weigh the two.', `${pct(1 - w, 0)} * ${pct(c.equity)} + ${pct(w, 0)} * ${pct(after, 2)} = ${pct(value, 2)}`),
        ]),
      };
    }),
    ask({
      kind: 'choice', seconds: 35,
      prompt: `A large, safe company wants to buy the garages. Its own WACC is 7%, and the garages’ is ${pct(BEST.wacc)}. Which rate do you discount the garages’ cash flow at?`,
      options: options(`${pct(BEST.wacc)}, the garages’ own rate`, 'The rate goes with the risk of the cash, and that cash comes from the garages.', [
        ['7%, because it is the buyer’s money', 'The buyer’s rate is low because its own business is safe. Buying garages does not make garages safe.'],
        [`${pct((0.07 + BEST.wacc) / 2)}, halfway between the two`, 'An average would fit cash that came half from each business. This cash comes from the garages.'],
        ['The interest rate on the loan it takes for this', 'The loan is only a part of the money, and the bank looks at the buyer when it sets that rate.'],
      ]),
      solution: solution(`The garages’ own rate, ${pct(BEST.wacc)}.`, [
        step(`At ${pct(BEST.wacc)} the garages are worth ${near(worth(BEST.wacc))}. At the buyer’s 7% they look worth ${near(worth(0.07))}, and the buyer would pay far too much.`),
        step('If the buyer can run them better, that belongs in the cash flow, where people can see it.'),
      ]),
    }),
    ask({
      kind: 'recall', talk: 35, seconds: 70,
      prompt: 'Out loud. “Debt is cheaper than equity. So why doesn’t every company pay for everything with debt?”',
      points: [
        { id: 'equity', must: true, text: 'More debt makes the shares riskier, because lenders are paid first. So shareholders want more.' },
        { id: 'debt', must: true, text: 'Lenders charge more too, because there is less room for a bad year.' },
        { id: 'tax', text: 'The first loans help because interest saves tax.' },
        { id: 'shape', text: `So WACC falls a little and then climbs. For the garages: ${pct(NONE.wacc)} with no debt, ${pct(BEST.wacc)} at a third, ${pct(mix(0.8).wacc)} at 80%.` },
      ],
      solution: solution(`Because borrowing changes the price of all the money. Lenders are paid first, so the more a company owes, the riskier its shares get, and shareholders want a higher return. Lenders charge more as well. The first loans still help, because interest saves tax. Say WACC is ${pct(NONE.wacc)} with no debt. It might fall to ${pct(BEST.wacc)} at a third debt, and be up at ${pct(mix(0.8).wacc)} at 80%. And a company that can’t pay its interest may end up in bankruptcy.`, [step('Say what happens to both prices, then the tax, then the shape: down a little, and up again.')]),
      follow: [
        { ask: 'Where do you get the cost of debt?', answer: 'From what the company would pay to borrow today. If its bonds trade, that is their yield. The coupon only shows what was agreed when they were sold.' },
        { ask: 'What if the company has no share price to weigh with?', answer: 'I would use the usual mix of debt and equity at similar listed companies. It is also a fair guess at how this one will be paid for over the years.' },
      ],
    }),
    keep('WACC is what lenders and shareholders want, weighed by what each part is worth today, with the tax saving taken off the debt. A little debt lowers it, and a lot of debt raises it, because both groups ask for more.'),
  ],
};
