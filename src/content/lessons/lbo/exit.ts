/** Getting money out: a dividend paid with new debt, which lifts the yearly return and lowers the total, the ways to sell, and what one more year of waiting earns. */
import { roundTo } from '~/core/num';
import { runLbo, type LboInput } from '~/finance/lbo';
import { $, ask, dial, fact, facts, field, keep, oneLoan, options, out, pct, play, scene, solution, step, text, times, trap, until, whole, x, type Lesson, type Rng } from './_kit';

/** The campgrounds: EBITDA by year, from the day the fund bought them. A buyer pays the same multiple in every year. */
const EBITDA = [50, 53, 56, 59, 62, 65, 68, 71], PRICE = 8, LOAN = 200, PUT = EBITDA[0] * PRICE - LOAN, SPEND = 8, SALES = 5 * EBITDA[0], NEW_RATE = 0.1, TAX = 0.25, PLAN = 5, EARLY = 3;
const base = (year: number): LboInput => ({
  revenue: SALES, ebitda: EBITDA[0], price: PRICE, debt: [oneLoan(LOAN, 0.08)],
  plan: { growth: EBITDA.slice(1).map((e, i) => e / EBITDA[i] - 1), capex: EBITDA.slice(1).map((e) => SPEND / (5 * e)), depreciation: EBITDA.slice(1).map((e) => SPEND / (5 * e)), taxRate: TAX },
  exit: { year, multiple: PRICE },
});
const waiting = runLbo(base(PLAN)), stake = (year: number) => waiting.exits[year - 1], early = waiting.years[EARLY - 1];
/** What one more year earns on the money that a sale today would bring. */
const more = (year: number) => stake(year + 1).equity / stake(year).equity - 1;

/** The same five years with a dividend in year three, paid for with a second loan. `less` is the difference between the two totals as they are printed. */
function paidOut(pay: number) {
  const run = pay ? runLbo({ ...base(PLAN), recap: { year: EARLY, leverage: (early.debt + pay) / early.ebitda, loan: { ...oneLoan(0, NEW_RATE), id: 'new', name: 'New loan' } } }) : waiting;
  const last = run.exit.equity, all = last + pay;
  return { last, all, moic: all / PUT, irr: run.irr!, owes: (early.debt + pay) / early.ebitda, less: roundTo(waiting.exit.equity, 1) - roundTo(all, 1) };
}
const none = paidOut(0), ENOUGH = 120, some = paidOut(ENOUGH);
const OTHER = 0.17;

const dividend = (rng: Rng) => until(rng, (r) => {
  const ebitda = r.step(40, 90, 10), most = r.pick([4, 5, 6]), worth = r.pick([8, 9, 10, 11]), owes = r.step(100, 400, 10);
  return { ebitda, most, worth, owes, pay: most * ebitda - owes, before: worth * ebitda - owes, after: (worth - most) * ebitda };
}, (d) => d.pay >= 50 && d.pay <= 160 && d.owes >= 2 * d.ebitda && d.pay !== d.after && d.worth - d.most >= 3);

const offer = (rng: Rng) => until(rng, (r) => {
  const g = r.pick([0.1, 0.15, 0.2, 0.25]), now = r.step(200, 500, 10), put = r.step(120, 300, 10), later = now * (1 + g) ** 2;
  return { g, now, put, later, both: later / now - 1, sofar: (now / put) ** (1 / 3) - 1, all: (later / put) ** (1 / 5) - 1 };
}, (d) => whole(d.later) && d.sofar >= 0.18 && d.sofar <= 0.32 && [d.sofar, d.all].every((v) => Math.abs(v - d.g) > 0.02));

export const lesson: Lesson = {
  id: 'lbo.exit',
  title: 'The yearly return went up and the total went down. How?',
  blurb: 'What a dividend paid with debt does to a fund, the ways to sell, and when it pays to wait.',
  minutes: 9,
  steps: [
    text(`Dana reads from an old file about a chain of campgrounds. “We put in ${$(PUT)}. In year three the company paid us a dividend of ${$(ENOUGH)}, and in year five we sold. Because of the dividend we made ${pct(some.irr)} a year instead of ${pct(none.irr)}. We also made ${$(some.less)} less.”\n\nTheo thinks somebody mixed up two columns. Nobody did.`),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'The company borrowed the money for that dividend. How can the yearly return go up while the total goes down?',
      options: options('Part of the money came two years sooner, and the new loan cost interest', 'Sooner is what lifts the yearly return, and the interest is what lowers the total.', [
        ['The dividend was extra profit, and the lenders got a part of it', 'A dividend is no extra profit. The company owes that much more, so the fund gets less at the sale.'],
        ['The company was sold for less in year five, and the dividend made up for it', 'The campgrounds were sold for the same price either way. Only the debt was different.'],
        ['The fund put in less of its own money, so each dollar earned more', `It put in ${$(PUT)} both times. The dividend came three years later.`],
      ]),
      solution: solution('The money came sooner, and that cost something.', [step('The yearly return looks at when money comes back as well as at how much. The next step lets you choose the dividend.')]),
    }),
    play({
      title: 'Take some money out early',
      text: `It is year three. The company owes ${$(early.debt, 0)}, which is ${x(early.stats.leverage!)} EBITDA. New lenders would charge ${pct(NEW_RATE, 0)}, and whatever they lend goes straight to the fund. The sale is planned for year five.`,
      dials: [dial('pay', 'Dividend in year 3', 'usdm', 0, [0, 200, 20], 0)],
      work: ({ pay }) => {
        const p = paidOut(pay), d = { decimals: 1 } as const;
        return {
          out: [out('Debt to EBITDA, year 3', p.owes, { unit: 'x', decimals: 1 }), out('The fund gets in year 5', p.last, d), out('The fund gets in all', p.all, d), out('Times its money', p.moic, { unit: 'x', decimals: 2 }), out('A year', p.irr, { unit: 'pct', decimals: 1, strong: true })],
          say: pay ? `The fund has ${$(pay)} two years early. In all it gets ${$(p.less)} less than without a dividend.` : `Nothing comes early. The fund waits until year 5 for its ${$(p.last)}.`,
          chart: { kind: 'bar', unit: 'usdm', labels: ['Year 3', 'Year 5', 'In all'], values: [pay, p.last, p.all] },
        };
      },
      goal: {
        text: 'The fund told its investors to expect 20% a year. Get there with the smallest dividend that does it.',
        done: ({ pay }) => pay === ENOUGH,
        hint: 'Bring the dividend up in small steps and watch the last line. The line for the total goes the other way.',
        after: `${$(ENOUGH)} does it. The company now owes ${x(some.owes)} EBITDA, about as much as on the day the fund bought it. This is called a [[dividend recap]]. Recap is short for recapitalization, which means changing how much of a company is paid for with debt.`,
      },
    }),
    {
      type: 'show',
      text: 'Here are the two side by side.',
      block: { type: 'table', head: ['The fund', 'No dividend', 'Dividend'], rows: [
        ['Puts in', $(PUT), $(PUT)], ['Gets in year 3', 'nothing', $(ENOUGH)], ['Gets in year 5', $(none.last), $(some.last)], ['Gets in all', $(none.all), $(some.all)], ['Times its money', x(none.moic, 2), x(some.moic, 2)], ['A year', pct(none.irr), pct(some.irr)],
      ] },
      after: `Where did the ${$(some.less)} go? The new loan costs ${$(ENOUGH * NEW_RATE)} of interest a year, or ${$(ENOUGH * NEW_RATE * (1 - TAX))} after tax, so ${$(2 * ENOUGH * NEW_RATE * (1 - TAX))} in two years. It also leaves less cash to pay down the first loan, and that costs the rest.`,
    },
    ask((rng) => {
      const d = dividend(rng);
      return {
        kind: 'number', seconds: 75,
        prompt: 'You own another company. It borrows as much as the lenders allow and pays all of the new money out to you. How much do you get? And what is your stake worth the day after?',
        show: [facts([fact('EBITDA', d.ebitda, 'usdm'), fact('It owes today', d.owes, 'usdm'), fact('Lenders allow, times EBITDA', d.most, 'x'), fact('It is worth, times EBITDA', d.worth, 'x')])],
        fields: [
          field('pay', 'The dividend', d.pay, 'usdm', { traps: [trap(d.most * d.ebitda, `That is all the debt it may have. It already owes ${$(d.owes)}.`)] }),
          field('after', 'Your stake the day after', d.after, 'usdm', { traps: [trap(d.before, 'That was the day before. The company owes more now.'), trap(d.before + d.pay, 'The dividend came out of the company, so it cannot make your stake larger.')] }),
        ],
        hints: ['Work out how much debt the company may have, and take off what it has.', 'Your stake is what the company is worth, less everything it owes now.'],
        solution: solution(`A dividend of ${$(d.pay)}, and a stake worth ${$(d.after)}.`, [
          step('The most debt it may have.', `${d.most} * ${$(d.ebitda)} = ${$(d.most * d.ebitda)}`),
          step('It has some already, and the rest is the dividend.', `${$(d.most * d.ebitda)} - ${$(d.owes)} = ${$(d.pay)}`),
          step('What the company is worth, less what it owes now.', `${d.worth} * ${$(d.ebitda)} - ${$(d.most * d.ebitda)} = ${$(d.after)}`),
          step(`The day before, your stake was worth ${$(d.before)}. Now you have ${$(d.after)} in the company and ${$(d.pay)} in the bank, which is the same. Nobody gets richer on the day of a recap.`),
        ]),
      };
    }),
    scene(
      ['renata', `The campgrounds paid us ${$(ENOUGH)}. We still own all of them. How do we get the rest?`],
      ['theo', 'We take the company public, and get paid on the first day.'],
      ['dana', 'On the first day we still own most of our shares. We would sell them in pieces over the next two or three years, and money that comes later earns less a year. Most of the time we sell the whole company at once.'],
    ),
    ask({
      kind: 'match', seconds: 50,
      prompt: 'Four ways for a fund to get its money out. Match each one to what is special about it.',
      pairs: [
        { left: 'Sale to a company in the same business', right: 'Often pays the most, because the buyer can cut costs that both have' },
        { left: 'Sale to another fund', right: 'All at once, for a price that the next buyout can carry' },
        { left: 'IPO', right: 'Shares sold in pieces, each at the market price of that day' },
        { left: 'Dividend recap', right: 'Part of the money now, and the fund keeps the company' },
      ],
      solution: solution('Two ways to sell everything on one day, one slow way, and one that is not a sale at all.', [
        step('Most buyouts end in one of the first two. A [[strategic buyer]], which is a company in the same business, can often pay more than a fund.'),
        step('An [[IPO]] suits the largest companies, where few buyers could pay the whole price.'),
      ]),
    }),
    play({
      title: 'Sell now, or wait?',
      text: `Back to the campgrounds, without the dividend. EBITDA goes up by ${$(3)} a year, the company pays off its loan, and buyers pay ${PRICE} times EBITDA in every year. The plan says to sell in year five.`,
      dials: [dial('year', 'Sell at the end of year', 'int', PLAN, [1, 6, 1])],
      work: ({ year }) => {
        const now = stake(year), next = stake(year + 1);
        return {
          out: [out('The fund gets', now.equity, { decimals: 1 }), out('Times its money', now.moic!, { unit: 'x', decimals: 2 }), out('A year, since the start', now.irr!, { unit: 'pct', decimals: 1 }), out('One more year would earn', more(year), { unit: 'pct', decimals: 1, strong: true })],
          say: `One more year would turn ${$(now.equity)} into ${$(next.equity)}.`,
          chart: { kind: 'bar', title: 'What the fund gets, by year of sale', unit: 'usdm', labels: EBITDA.slice(1).map((_, i) => `Year ${i + 1}`), values: EBITDA.slice(1).map((_, i) => stake(i + 1).equity), highlight: year - 1 },
        };
      },
      goal: {
        text: `The fund’s investors could put this money into another deal that should earn ${pct(OTHER, 0)} a year. When should the fund sell?`,
        done: ({ year }) => year === EARLY,
        hint: 'The return since the start is already earned, and a sale does not take it away. Look at what the next year would add.',
        after: `In year ${EARLY}. The fund has made ${pct(stake(EARLY).irr!, 0)} a year so far and keeps that either way. A fourth year would earn ${pct(more(EARLY), 0)} on ${$(stake(EARLY).equity, 0)}, which is less than the other deal. Each year of waiting earns less, partly because the loan shrinks and more of the money in the company is the fund’s own.`,
      },
    }),
    ask((rng) => {
      const d = offer(rng);
      return {
        kind: 'number', seconds: 60,
        prompt: `You put ${$(d.put)} into a company three years ago. Somebody offers you ${$(d.now)} for your stake today. If you wait two more years, your plan says you get ${$(d.later)}. What does waiting earn a year?`,
        fields: [field('wait', 'Waiting earns, a year', d.g, 'pct', { within: { abs: 0.01 }, traps: [trap(d.both, 'That is for both years together.'), trap(d.sofar, 'That is what you have earned so far. You keep it if you sell.'), trap(d.all, 'That is for all five years. The first three are already earned.')] })],
        hints: ['Imagine that you have the offer in cash today. What does it turn into, and how long does that take?'],
        solution: solution(`${pct(d.g, 0)} a year.`, [
          step('What each dollar of the offer would become.', `${$(d.later)} // ${$(d.now)} = ${Number((1 + d.both).toFixed(4))}`),
          step('That takes two years, so find the number that gives this when multiplied by itself.', `${1 + d.g} * ${1 + d.g} = ${Number((1 + d.both).toFixed(4))}`),
          step(`So waiting earns ${pct(d.g, 0)} a year, if the plan works. Compare that with what the money could earn somewhere else. The ${$(d.put)} you put in does not matter any more.`),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 75,
      prompt: 'Out loud. “What is a dividend recap, and what does it do to the fund’s return?”',
      points: [
        { id: 'what', must: true, text: 'The company borrows more and pays the money out to its owners.' },
        { id: 'irr', must: true, text: 'The yearly return goes up, because part of the money comes sooner.' },
        { id: 'multiple', must: true, text: 'The multiple goes down a little, because of the extra interest.' },
        { id: 'risk', text: 'The company owes more, so it has less room for a bad year.' },
      ],
      solution: solution(`The company borrows more and pays the money out to its owners. Say a fund puts in ${$(PUT)} and would get ${$(none.last)} in year five, which is ${pct(none.irr)} a year. In year three the company borrows ${$(ENOUGH)} and pays it out. The fund then gets ${$(some.last)} at the sale. The yearly return goes up to about ${pct(some.irr, 0)}, because part of the money came sooner. The multiple goes down from ${times(none.moic, 1)} to ${times(some.moic, 1)}, because of the extra interest. And the company has less room for a bad year.`, [step('Say what it is, then what goes up, what goes down, and who carries the risk.')]),
      follow: [
        { ask: 'Does the yearly return always go up?', answer: `No. It goes up when the deal earns more than the new loan costs after tax. Here that cost is ${pct(NEW_RATE * (1 - TAX))} a year. If the fund were only making 4% a year, a recap would pull its return down.` },
        { ask: 'What are the other ways for a fund to get its money out?', answer: 'It can sell the whole company, to a business in the same industry or to another fund. Or it can take the company public and sell its shares in pieces. A newer way is to move the company into another fund of the same firm, called a continuation fund. Most buyouts end in a sale, because the fund is paid in full on one day.' },
      ],
    }),
    keep('Money that comes sooner lifts the yearly return, and borrowing to get it lowers the total. When somebody offers to buy, compare what waiting would earn with what else the money could do.'),
  ],
};
