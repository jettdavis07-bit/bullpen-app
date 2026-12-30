/** Which value goes with which line of the income statement. A P/E falls because of a loan, while EV/EBITDA stays where it is. */
import { acrossDebt, PAIRS, type RatioId } from '~/finance/multiples';
import { $, ask, dial, keep, options, out, pct, play, scene, solution, step, text, x, type Lesson } from './_kit';

/** A maker of pet food. It owed nothing a year ago, and since then it has borrowed to buy back stock. */
const EBITDA = 120, DA = 40, TAX = 0.25, RATE = 0.05, WORTH = 960, LOAN = 350;
/** The same business with no debt, and with some. */
const both = (ev: number, debt: number, rate = RATE) => { const [none, some] = acrossDebt({ ebitda: EBITDA, da: DA, ev, interestRate: rate, tax: TAX }, [0, debt]).rows; return { none, some }; };
const { none: ago, some: now } = both(WORTH, LOAN), PE = 13.05;
/** What the lenders take out of a year’s profit, once the tax that interest saves is counted, and their own multiple: what they are owed over that. */
const taken = (rate: number) => LOAN * rate * (1 - TAX), lenders = (rate: number) => LOAN / taken(rate);
/** One decimal always, so that two multiples can be compared by eye. */
const t = (v: number) => v.toFixed(1);

const CARDS: [RatioId, string][] = [['revenue', 'Revenue'], ['ebitda', 'EBITDA'], ['ebit', 'EBIT'], ['unleveredCash', 'Cash flow before interest'], ['preTaxIncome', 'Pre-tax income'], ['netIncome', 'Net income'], ['leveredCash', 'Cash flow after interest']];

export const lesson: Lesson = {
  id: 'ev.pairs',
  title: `Its P/E fell from ${Math.round(ago.pe!)} to ${Math.round(now.pe!)}, and the business is the same. Why?`,
  blurb: 'Which value goes with which profit, and what debt does to a multiple.',
  minutes: 7,
  steps: [
    text(`A friend sends you two screenshots of one stock, a company that makes pet food. A year ago it was at ${Math.round(ago.pe!)} times earnings. Today it is at ${Math.round(now.pe!)}. “Nearly a fifth cheaper,” your friend writes. “I’m buying.”\n\nYou read the reports. Sales are the same as a year ago, and so are the costs of making the food. The whole business was at ${ago.evEbitda} times [[EBITDA]] then, and it is at ${now.evEbitda} times now.`),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'Make a guess first. What has most likely happened?',
      options: options('It borrowed money and bought back stock', 'That leaves the business alone and changes who has a claim on it. A P/E changes with that.', [
        ['Investors like pet food less than they did', `Then the whole business would be cheaper. It still trades at ${ago.evEbitda} times EBITDA.`],
        ['It had a bad year', 'Sales and costs are what they were.'],
        ['It split its stock', 'Twice as many shares, half the price, and half the profit for each one. The P/E would be the same.'],
      ]),
      solution: solution(`It borrowed ${$(LOAN)} at ${pct(RATE)} and used the money to buy its own stock.`, [
        step('The shares that are left are worth that much less in total.', `${$(ago.equity)} - ${$(LOAN)} = ${$(now.equity)}`),
        step('Net income falls too, by the interest less the tax it saves.', `${$(LOAN)} * ${pct(RATE)} * (1 - ${pct(TAX)}) = ${$(ago.netIncome - now.netIncome)}`),
        step(`Equity value fell by ${pct(LOAN / ago.equity, 0)} and net income by ${pct(1 - now.netIncome / ago.netIncome, 0)}. So one divided by the other is lower.`, `${$(now.equity)} / ${$(now.netIncome)} = ${x(now.pe!, 1)}`),
      ]),
    }),
    play({
      title: 'Two ways to a lower P/E',
      text: `Here is the company as it was a year ago, with no debt and no spare cash. One dial is what investors pay for the whole business. The other is what the company borrows at ${pct(RATE)} to buy back stock.`,
      dials: [dial('worth', 'Price of the business', 'usdm', WORTH, [600, 1320, 60], 0), dial('debt', 'Borrowed for a buyback', 'usdm', 0, [0, 400, 50], 0)],
      work: ({ worth, debt }) => {
        const { some } = both(worth, debt), dearer = worth > WORTH ? 'higher' : 'lower';
        return {
          out: [out('Equity value', some.equity, { decimals: 0 }), out('Net income', some.netIncome), out('P/E', some.pe!, { unit: 'x', strong: true }), out('EV/EBITDA', some.evEbitda, { unit: 'x' })],
          say: worth === WORTH ? (debt ? 'The business costs what it did, so EV/EBITDA has not moved. The debt alone has moved the P/E.' : 'There is no debt, so the shares are the whole business.')
            : debt ? `EV/EBITDA is ${dearer} because the price of the business is. The P/E depends on that and on the debt.`
            : `The whole business has a ${dearer} price, so both multiples are ${dearer}.`,
        };
      },
      goal: {
        text: `Bring the P/E down to ${Math.round(now.pe!)} or lower, and leave EV/EBITDA at ${x(ago.evEbitda, 1)}.`,
        done: ({ worth, debt }) => worth === WORTH && both(worth, debt).some.pe! <= PE,
        hint: 'A lower price for the business brings both multiples down. Put that dial back and try the other one.',
        after: 'Nobody thinks less of the business. Its shares have become riskier, because lenders are paid first now, and investors pay less for a dollar of riskier profit. That is all the lower P/E says.',
      },
    }),
    text(`One question tells you which value goes with which number. **Has interest been paid yet?**\n\nEBITDA is counted before interest, so it still has to pay the lenders and the shareholders. [[Enterprise value]] is what both groups own together, so the two match. [[Net income]] is what is left after interest. It is for shareholders alone, and so is [[equity value]].\n\nMix them, and a loan looks like a price cut. Equity value over EBITDA was ${t(ago.mixed)}x before this loan and is ${t(now.mixed)}x after it.`),
    ask((rng) => ({
      kind: 'sort', seconds: 50,
      prompt: 'Which value goes with each of these? Ask whether interest has come out of it yet.',
      bins: [{ id: 'ev', label: 'Enterprise value' }, { id: 'equity', label: 'Equity value' }],
      cards: rng.shuffle(CARDS).map(([id, name]) => ({ text: name, bin: PAIRS[id].side, why: PAIRS[id].why })),
      hints: ['Picture the income statement from top to bottom. Interest comes off between EBIT and pre-tax income.'],
      solution: solution('Everything above the interest line goes with enterprise value, and everything below it with equity value.', [
        step('Revenue, EBITDA, EBIT and cash flow before interest still belong to lenders and shareholders together.'),
        step('Pre-tax income, net income and cash flow after interest have already paid the lenders.'),
      ]),
    })),
    scene(
      ['renata', 'So is this stock a bargain?'],
      ['theo', `It is the same business at the same price, ${ago.evEbitda} times EBITDA. You get a dollar of profit for less, and more debt comes with it.`],
      ['renata', 'And debt always brings a P/E down?'],
      ['dana', `For a company at ${Math.round(ago.pe!)} times earnings, debt like this does. There is a point where it turns around. Find it.`],
    ),
    play({
      title: 'Where it turns around',
      text: `The company keeps its ${$(LOAN)} of debt. So ${$(LOAN)} of the value is now the lenders’, and after tax they take ${$(taken(RATE))} of the profit each year. That gives them a multiple of their own: ${t(lenders(RATE))} times. You can change the price of the business, and the interest rate.`,
      dials: [dial('times', 'EV/EBITDA', 'x', ago.evEbitda, [6, 20, 1], 0), dial('rate', 'Interest rate on the loan', 'pct', RATE, [0.03, 0.09, 0.01], 0)],
      work: ({ times, rate }) => {
        const { none, some } = both(times * EBITDA, LOAN, rate), [without, w, theirs] = [none.pe!, some.pe!, lenders(rate)];
        return {
          out: [out('P/E with no debt', without, { unit: 'x' }), out('The lenders’ part', theirs, { unit: 'x' }), out('P/E with the debt', w, { unit: 'x', strong: true })],
          say: `The whole company is at ${t(without)} times, and the lenders have a part of it at ${t(theirs)}. What is left for shareholders is at ${t(w)}, which is ${w > without ? 'higher' : 'lower'} than the whole.`,
        };
      },
      goal: {
        text: 'Find a setting where the debt makes the P/E go up.',
        done: ({ times, rate }) => { const { none, some } = both(times * EBITDA, LOAN, rate); return some.pe! > none.pe!; },
        hint: 'Look at the first two results. Which of them has to be the bigger one?',
        after: `It works like any average. Take out a part that is above it, and the rest comes out lower. Take out a part that is below it, and the rest comes out higher. At ${pct(RATE)} interest, the second case takes a company at more than ${t(lenders(RATE))} times earnings, so debt usually brings a P/E down.`,
      },
    }),
    ask({
      kind: 'recall', talk: 35, seconds: 60,
      prompt: 'Your turn, out loud. “Why does enterprise value go with EBITDA, and equity value with net income?”',
      points: [
        { id: 'ebitda', must: true, text: 'EBITDA is before interest, so it belongs to lenders and shareholders together, and so does enterprise value.' },
        { id: 'income', must: true, text: 'Net income is after interest, so it belongs to shareholders alone, and so does equity value.' },
        { id: 'mix', text: 'Says what goes wrong if you mix them: the multiple changes with the debt while the business stays the same.' },
      ],
      solution: solution(`It depends on who the money belongs to. EBITDA is counted before interest, so lenders and shareholders both have a claim on it, and enterprise value is what both of them own. Net income is what is left once the lenders are paid, so it goes with equity value. If I mixed them, a company could borrow money, buy back stock and look cheaper, and the business would be exactly the same.`, [step('Ask whether interest has been paid yet. Before it, use enterprise value. After it, use equity value.')]),
      follow: [
        { ask: 'Two companies are the same, except that one has debt. Which one has the higher P/E?', answer: `Usually the one with no debt. It turns around at a high P/E: above about ${Math.round(lenders(RATE))} times, if the debt costs ${pct(RATE)} and the tax rate is ${pct(TAX)}.` },
        { ask: 'And which one has the higher EV/EBITDA?', answer: 'It is the same for both. EBITDA is before interest, and enterprise value counts the lenders as well.' },
      ],
    }),
    keep('Before interest is paid, a number goes with enterprise value. After interest it goes with equity value, and every multiple built on it moves with the debt.'),
  ],
};
