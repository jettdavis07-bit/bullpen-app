/** A whole buyout with a pencil: each line is asked for in turn, on one sheet that fills up, and then the reader does another one alone. */
import type { Block } from '~/core/exercise';
import { sum } from '~/core/num';
import { paperLbo, runLbo, type LboInput } from '~/finance/lbo';
import { irrFrom } from '~/finance/returns';
import { $, ask, dial, fact, facts, field, keep, oneLoan, out, pct, play, scene, solution, step, text, times, trap, x, type Lesson, type Rng } from './_kit';

/** What the interviewer writes at the top of the sheet. EBITDA grows by the same number of dollars every year, which keeps the sums short. */
interface Given { ebitda: number; more: number; price: number; turns: number; rate: number; wear: number; spend: number; exit: number }
const TOLD: Given = { ebitda: 40, more: 4, price: 10, turns: 5, rate: 0.08, wear: 8, spend: 10, exit: 10 }, TAX = 0.25, YEARS = 5;
/** Revenue never comes up. The engine wants it, so it is five times EBITDA, and the yearly dollars are turned into shares of it. */
const input = (g: Given): LboInput => {
  const ebitda = Array.from({ length: YEARS + 1 }, (_, i) => g.ebitda + g.more * i), share = (dollars: number) => ebitda.slice(1).map((e) => dollars / (5 * e));
  return { revenue: 5 * g.ebitda, ebitda: g.ebitda, price: g.price, debt: [oneLoan(g.turns * g.ebitda, g.rate)], plan: { growth: ebitda.slice(1).map((e, i) => e / ebitda[i] - 1), depreciation: share(g.wear), capex: share(g.spend) }, exit: { year: YEARS, multiple: g.exit } };
};
const sheet = (g: Given) => { const p = paperLbo(input(g)), moic = p.back / p.equity; return { ...p, moic, irr: irrFrom(moic, YEARS), cash: p.years.map((y) => y.cash) }; };

const told = sheet(TOLD), [one] = told.years, last = told.years[YEARS - 1], CASH = sum(told.cash);
/** What a full model says, where interest falls as the loan is paid off, and again with fees of 3% of the price. */
const model = runLbo(input(TOLD)).irr!, withFees = runLbo({ ...input(TOLD), dealFees: 0.03 }).irr!;

const given = (g: Given, title?: string) => facts([
  fact('EBITDA this year', g.ebitda, 'usdm'), fact('It grows each year by', g.more, 'usdm'), fact('Price, times EBITDA', g.price, 'x'), fact('Loan, times EBITDA', g.turns, 'x'), fact('Interest on the loan', g.rate, 'pct'),
  fact('Depreciation each year', g.wear, 'usdm'), fact('Capital spending each year', g.spend, 'usdm'), fact('Tax rate', TAX, 'pct'), fact('Sold in year 5, times EBITDA', g.exit, 'x'),
], title);
const sofar = (...lines: [string, string][]): Block => ({ type: 'table', title: 'Your sheet so far', rows: lines });

const START = { price: TOLD.price, more: TOLD.more, rate: TOLD.rate };
const moved = (v: Record<string, number>) => (Object.keys(START) as (keyof typeof START)[]).filter((k) => Math.abs(v[k] - START[k]) > 1e-9).length;
const at = (v: Record<string, number>) => sheet({ ...TOLD, price: v.price, more: v.more, rate: v.rate });
/** What reads as 25% on the screen counts as 25%. */
const enough = (irr: number) => irr >= 0.2495;

/** Other sheets to try alone. In each of them the tax is whole in every year, and the multiple lands next to one of the pairs people know. */
const OTHERS: [ebitda: number, more: number, price: number, turns: number, rate: number, wear: number, spend: number][] = [
  [30, 4, 8, 4, 0.1, 6, 8], [30, 4, 9, 5, 0.1, 7, 10], [32, 4, 11, 5, 0.1, 4, 8], [36, 4, 10, 5, 0.1, 6, 9], [44, 4, 9, 5, 0.1, 6, 9], [50, 4, 9, 5, 0.08, 6, 8], [50, 8, 9, 4, 0.09, 12, 16], [60, 4, 9, 4, 0.1, 8, 12],
  [60, 8, 8, 4, 0.1, 12, 15], [70, 4, 8, 4, 0.1, 14, 19], [70, 8, 9, 4, 0.1, 14, 18], [80, 4, 9, 5, 0.08, 16, 19], [80, 8, 10, 5, 0.08, 12, 15], [90, 8, 8, 4, 0.1, 14, 16], [100, 4, 8, 4, 0.08, 12, 13], [100, 12, 8, 4, 0.08, 12, 15],
];
const another = (rng: Rng) => {
  const [ebitda, more, price, turns, rate, wear, spend] = rng.pick(OTHERS), g: Given = { ebitda, more, price, turns, rate, wear, spend, exit: price };
  return { g, s: sheet(g) };
};

export const lesson: Lesson = {
  id: 'lbo.paper',
  title: 'One sheet, one pen, five minutes. What is the return?',
  blurb: 'A whole buyout by hand, one line at a time, and the places where people lose the thread.',
  minutes: 10,
  steps: [
    text('“Let us do one on paper,” says the associate, and slides a sheet across the table. There are nine numbers on it. “Tell me what you are doing while you do it.”\n\nThis is a [[paper LBO]]: a buyout from the price to the return, without a computer. Nobody wants decimals. They want to see you do it in the right order.'),
    ask({
      kind: 'number', seconds: 40,
      prompt: 'Here are the nine numbers. Start at the top. What does the company cost, and how much of that does the fund pay itself?',
      show: [given(TOLD)],
      fields: [
        field('price', 'The price', told.price, 'usdm', { traps: [trap(TOLD.price * one.ebitda, `That is on next year’s ${$(one.ebitda)}. The price is on what the company makes now.`)] }),
        field('check', 'The fund’s check', told.equity, 'usdm'),
      ],
      hints: ['Both the price and the loan are a number of times this year’s EBITDA.'],
      solution: solution(`${$(told.price)}, and half of it is the fund’s own.`, [step('The price.', `${TOLD.price} * ${$(TOLD.ebitda)} = ${$(told.price)}`), step(`The lenders give ${TOLD.turns} times EBITDA, and the fund pays the rest.`, `${$(told.price)} - ${TOLD.turns} * ${$(TOLD.ebitda)} = ${$(told.equity)}`)]),
    }),
    ask({
      kind: 'number', seconds: 60,
      prompt: 'Now the first year the fund owns it. How much tax does the company pay, and how much cash is left to pay off the loan?',
      show: [sofar(['Price', $(told.price)], ['Loan, at 8%', $(told.debt)], ['The fund’s check', $(told.equity)]), facts([fact('EBITDA this year', TOLD.ebitda, 'usdm'), fact('It grows each year by', TOLD.more, 'usdm'), fact('Depreciation', TOLD.wear, 'usdm'), fact('Capital spending', TOLD.spend, 'usdm'), fact('Tax rate', TAX, 'pct')])],
      fields: [
        field('tax', 'Tax in year 1', one.tax, 'usdm', { traps: [
          trap((one.ebitda - TOLD.wear) * TAX, 'You forgot the interest. It comes off before tax.'), trap((TOLD.ebitda - TOLD.wear - one.interest) * TAX, `That is on this year’s ${$(TOLD.ebitda)}. The first year the fund owns it is the next one.`), trap((one.ebitda - one.interest) * TAX, 'Depreciation comes off before tax too.'),
        ] }),
        field('cash', 'Cash left for the loan', one.cash, 'usdm', { traps: [
          trap(one.cash - TOLD.wear, 'You took depreciation off as if it were cash. It only counts for the tax.'), trap(one.cash + TOLD.spend, `The ${$(TOLD.spend)} of capital spending is paid in cash, so it comes off.`), trap(one.cash + one.interest, 'The interest is paid in cash too.'),
        ] }),
      ],
      hints: [`EBITDA in the first year is ${$(one.ebitda)}, and interest is 8% of ${$(told.debt)}.`, 'Do the tax first. Then go back to EBITDA and take off everything that is paid in cash.'],
      solution: solution(`Tax is ${$(one.tax)}, and ${$(one.cash)} is left.`, [
        step(`Interest is 8% of ${$(told.debt)}.`, `8% * ${$(told.debt)} = ${$(one.interest)}`),
        step('Tax is on what is left after depreciation and interest.', `(${one.ebitda} - ${one.depreciation} - ${one.interest}) * 25% = ${one.tax}`),
        step('Go back to EBITDA and take off what is paid in cash: interest, tax and capital spending.', `${one.ebitda} - ${one.interest} - ${one.tax} - ${one.capex} = ${one.cash}`),
        step('Depreciation was used once, to work out the tax. It is not cash, so it does not come off again.'),
      ]),
    }),
    {
      type: 'walk', title: 'The other four years, without doing them all again',
      lines: [
        { say: `Every year EBITDA is ${$(TOLD.more)} higher. A quarter of that goes to tax, so there is ${$(told.cash[1] - told.cash[0])} more cash each year.`, math: `${TOLD.more} * (1 - 25%) = ${told.cash[1] - told.cash[0]}` },
        { say: 'So write down the first year and keep adding.', math: `${told.cash.join(' + ')} = ${CASH}` },
        { say: 'All of it goes to the loan.', math: `${told.debt} - ${CASH} = ${told.owed}` },
        { say: `You kept the interest at ${$(one.interest)} in all five years. In truth it falls as the loan gets smaller. Say that out loud, so that they know you know, and go on.` },
      ],
    },
    ask({
      kind: 'number', seconds: 60,
      prompt: 'Now sell it. What does the fund get back, how many times its money is that, and what is that a year?',
      show: [sofar(['The fund’s check', $(told.equity)], ['EBITDA in year 5', $(last.ebitda)], ['Sold at', `${x(TOLD.exit)} EBITDA`], ['Loan still owed in year 5', $(told.owed)])],
      fields: [
        field('back', 'The fund gets back', told.back, 'usdm', { traps: [trap(told.sale, `That is the whole price. The lenders are still owed ${$(told.owed)}.`), trap(told.sale - told.debt, `The loan is down to ${$(told.owed)} by now.`), trap(told.price - told.owed, `That sells the EBITDA of the first day. In year 5 it is ${$(last.ebitda)}.`)] }),
        field('times', 'Times its money', told.moic, 'x', { within: { abs: 0.05 }, traps: [trap(told.back / told.price, 'Divide by the fund’s check. The lenders paid for the rest.'), trap(told.sale / told.equity, 'That counts the lenders’ part of the sale as the fund’s.')] }),
        field('irr', 'A year, about', told.irr, 'pct', { decimals: 0, within: { abs: 0.0125 }, traps: [trap((told.moic - 1) / YEARS, 'You split the gain evenly over five years. Each year’s gain earns more in the years after it, so it takes less.')] }),
      ],
      hints: ['The sale first, then take off what is still owed.', '2.5 times in five years is one of the pairs to know.'],
      solution: solution(`${$(told.back)}, about 2.5 times its money, or 20% a year.`, [
        step('The sale.', `${TOLD.exit} * ${$(last.ebitda)} = ${$(told.sale)}`), step('Less what is still owed.', `${$(told.sale)} - ${$(told.owed)} = ${$(told.back)}`),
        step(`Over the check of ${$(told.equity)}. It comes to a little under 2.5 times, and 2.5 times in five years is about 20% a year.`, `${$(told.back)} // ${$(told.equity)} = ${x(told.moic, 2)}`),
      ]),
    }),
    play({
      title: 'The fund wants 25%',
      text: 'The associate reads your sheet and nods. “Twenty. We need twenty-five. What would have to change?” The sheet is below, and three of its nine numbers are yours to move. Whatever you pay, it sells for 10 times.',
      dials: [dial('rate', 'Interest on the loan', 'pct', START.rate, [0.04, 0.1, 0.01], 0), dial('price', 'Price, times EBITDA', 'x', START.price, [8, 11, 0.5], 1), dial('more', 'EBITDA grows each year by', 'usdm', START.more, [2, 8, 1], 0)],
      work: (v) => {
        const s = at(v), n = moved(v), there = enough(s.irr);
        return {
          out: [out('The fund’s check', s.equity), out('Loan still owed in year 5', s.owed), out('The fund gets back', s.back), out('Times its money', s.moic, { unit: 'x', decimals: 2 }), out('A year', s.irr, { unit: 'pct', strong: true })],
          say: n === 0 ? 'This is your sheet. It makes about 20% a year.'
            : there && n > 1 ? `That is enough, but you changed ${n === 2 ? 'two' : 'three'} things. Find one that does it alone.`
            : `The fund makes ${pct(s.irr)} a year${there ? ', and only one number is different' : ''}.`,
        };
      },
      goal: {
        text: 'Get to 25% a year by changing only one of the three numbers.',
        done: (v) => moved(v) === 1 && enough(at(v).irr),
        hint: 'Try each one alone, as far as it goes, and put it back. One of them hardly does anything.',
        after: `One turn off the price is enough. So is EBITDA that grows by $6m a year. Cutting the interest rate in half only gets you to ${pct(at({ ...START, rate: 0.04 }).irr, 0)}. The price and the plan are the lines to argue about.`,
      },
    }),
    scene(
      ['renata', 'Good. Now tell me what is wrong with your sheet.'],
      ['theo', `I kept the interest the same every year. It really falls as the loan is paid off, so a full model says ${pct(model)} where the sheet says ${pct(told.irr)}.`],
      ['dana', `And you left out the fees. At 3% of the price they add ${$(0.03 * told.price)} to the check, and the ${pct(model)} becomes ${pct(withFees)}. The two do not cancel out, so your sheet flatters the deal a little.`],
      ['renata', `And your tax is a little low. US law lets a large company deduct interest only up to about 30% of its EBITDA in a year, and in year one yours is ${pct(one.interest / one.ebitda, 0)}. The rest moves to later years, so here it changes little.`],
    ),
    ask((rng) => {
      const { g, s } = another(rng), [y1] = s.years, end = s.years[YEARS - 1], extra = s.cash[1] - s.cash[0], total = sum(s.cash), level = s.debt - YEARS * y1.cash, worn = s.owed + YEARS * g.wear, near = [2, 2.5, 3].reduce((a, m) => (Math.abs(m - s.moic) < Math.abs(a - s.moic) ? m : a));
      return {
        kind: 'number', seconds: 150,
        prompt: 'A whole one, on your own. Get some paper, keep the interest the same every year, and put all the spare cash into the loan.',
        show: [given(g)],
        fields: [
          field('check', 'The fund’s check', s.equity, 'usdm', { traps: [trap(g.price * y1.ebitda - s.debt, `The price is on this year’s EBITDA of ${$(g.ebitda)}.`)] }),
          field('owed', 'Loan still owed in year 5', s.owed, 'usdm', { traps: [...(Math.abs(level - worn) < 1e-6
            ? [trap(worn, `Two things could be wrong here. EBITDA is ${$(g.more)} higher every year, so the cash grows. And depreciation is not paid in cash. It only counts for the tax.`)]
            : [trap(level, `The cash grows. EBITDA is ${$(g.more)} higher every year, and three quarters of that is left after tax.`), trap(worn, 'You took depreciation off as if it were cash. It only counts for the tax.')]), trap(s.owed - YEARS * g.spend, 'Capital spending is paid in cash every year.')] }),
          field('back', 'The fund gets back', s.back, 'usdm', { traps: [trap(s.sale, 'That is the whole price. Take off what is still owed.'), trap(s.sale - s.debt, 'Part of the loan has been paid off by now.')] }),
          field('irr', 'A year, about', s.irr, 'pct', { decimals: 0, within: { abs: 0.0125 }, traps: [trap((s.moic - 1) / YEARS, 'You split the gain evenly over five years. Each year’s gain earns more in the years after it, so it takes less.')] }),
        ],
        hints: [`In the first year EBITDA is ${$(y1.ebitda)}, interest is ${$(y1.interest)} and tax is ${$(y1.tax)}.`, `That leaves ${$(y1.cash)} for the loan in year 1, and ${$(extra)} more in each year after it.`],
        solution: solution(`${$(s.back)} back on ${$(s.equity)}, about ${times(near, 1)} its money, or ${pct(s.irr, 0)} a year.`, [
          step('The price, less the loan.', `${g.price} * ${$(g.ebitda)} - ${$(s.debt)} = ${$(s.equity)}`),
          step('The tax in year 1, after depreciation and interest.', `(${y1.ebitda} - ${y1.depreciation} - ${y1.interest}) * 25% = ${y1.tax}`),
          step('The cash that is left in year 1.', `${y1.ebitda} - ${y1.interest} - ${y1.tax} - ${y1.capex} = ${y1.cash}`),
          step(`Every year has ${$(extra)} more.`, `${s.cash.join(' + ')} = ${total}`),
          step('What is still owed.', `${$(s.debt)} - ${$(total)} = ${$(s.owed)}`),
          step('The sale, less what is still owed.', `${g.exit} * ${$(end.ebitda)} - ${$(s.owed)} = ${$(s.back)}`),
          step(`That is about ${times(near, 1)}, and ${times(near, 1)} in five years is about ${pct(irrFrom(near, YEARS), 0)} a year.`, `${$(s.back)} // ${$(s.equity)} = ${x(s.moic, 2)}`),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 35, seconds: 70,
      prompt: 'Without looking back: “What are the steps of a paper LBO, in order?”',
      points: [
        { id: 'price', must: true, text: 'The price first, then the loan, and the fund’s check is the rest.' },
        { id: 'cash', must: true, text: 'The cash of each year after interest, tax and capital spending. All of it goes to the loan.' },
        { id: 'sale', must: true, text: 'The sale in year five, less what is still owed.' },
        { id: 'return', must: true, text: 'What comes back over the check, and from there the yearly return.' },
        { id: 'aloud', text: 'What was left out: interest was kept the same, and there were no fees.' },
      ],
      solution: solution(`Price, check, cash, loan, sale, return. I work out the price from this year’s EBITDA and split it into the loan and my own check. Then I take each year’s EBITDA, pay interest, tax and capital spending, and put what is left into the loan. In year five I sell at the multiple I paid, take off the loan that is left, and divide by my check. ${$(told.back)} on ${$(told.equity)} is about 2.5 times, or 20% a year.`, [step('The order matters. Interest depends on the loan, and the loan and the price come first.')]),
      follow: [
        { ask: 'They do not say at what multiple you sell. What do you use?', answer: 'The one you paid, and say so. Then nobody can think you are counting on a better price.' },
        { ask: 'What if you could only sell this one for nine times?', answer: `Nine times ${$(last.ebitda)} is $540m. Less ${$(told.owed)}, the fund gets $435m, a little under 2.2 times its money, or about ${pct(sheet({ ...TOLD, exit: 9 }).irr, 0)} a year.` },
      ],
    }),
    keep('Price, check, cash, loan, sale, return. The first year you own it is next year, and depreciation only counts for the tax.'),
  ],
};
