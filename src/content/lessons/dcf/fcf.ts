/** A year in which a company made $50m and its bank account did not move: tax, freezers, stock, and last of all the lender. */
import { project, type FlowYear } from '~/finance/dcf';
import { $, ask, dial, fact, facts, field, keep, n, out, pct, play, range, same, scene, solution, step, text, trap, until, whole, type Lesson } from './_kit';

const TAX = 0.25, BEFORE = 200, GREW = 0.25;
/** One year at an ice cream company. Freezers wear out at 4% of sales. Each new dollar of sales needs 16 cents of new freezers, and 14 cents of stock and unpaid bills. */
const NEW = 0.16, TIED = 0.14;
const year = (growth: number, freezers = BEFORE * (0.04 * (1 + growth) + NEW * growth)): FlowYear =>
  project({ revenue: BEFORE, years: 1, growth: [growth], ebitdaMargin: [0.2], da: [0.04], capex: [freezers / (BEFORE * (1 + growth))], workingCapital: [TIED], tax: TAX })[0];
const NOW = year(GREW), LEVEL = year(0), LOAN = 100;
/** What is left once the lender has been paid: 8% interest, and 9% of the loan paid back. The interest makes the real tax bill smaller. */
function afterLender(loan: number, flow: number) {
  const interest = 0.08 * loan, paid = interest + 0.09 * loan, saved = interest * TAX;
  return { interest, paid, saved, left: flow - paid + saved };
}
const OWED = afterLender(LOAN, NOW.flow), KEPT = NOW.ebit - NOW.taxes, GROWTHS = range(8).map((i) => i * 0.05);

export const lesson: Lesson = {
  id: 'dcf.fcf',
  title: 'EBITDA was $50m. Why did the bank account not move?',
  blurb: 'Follow one year of profit until it is cash, and see which part of it a DCF counts.',
  minutes: 7,
  steps: [
    text(`An ice cream company has just had its best year. Sales grew by a quarter, to ${$(NOW.revenue)}, and [[EBITDA]] was ${$(NOW.ebitda)}.\n\nThe founder opens the company’s bank account. It holds exactly what it held a year ago. “So where is my ${$(NOW.ebitda)}?”`),
    ask({
      kind: 'choice', many: true, seconds: 35,
      prompt: `EBITDA is sales less the cost of running the company. Which of these still have to be paid out of the ${$(NOW.ebitda)}? Pick all of them.`,
      options: [
        { text: 'Tax on the profit', correct: true, why: 'EBITDA is measured before tax.' },
        { text: 'New freezers', correct: true, why: 'Buying equipment is [[capital expenditures|capital spending]]. It never goes through EBITDA.' },
        { text: 'Tubs that are made and not sold yet', correct: true, why: 'They cost money to make. EBITDA only counts the cost of the tubs that were sold.' },
        { text: 'Milk and sugar for the tubs it sold', why: 'That has come off already. It is a cost of running the company.' },
        { text: 'Wages of the delivery drivers', why: 'They have come off already, with the other costs of the year.' },
        { text: 'Interest on its loan', correct: true, why: 'EBITDA is measured before interest.' },
      ],
      solution: solution('Four of them: the tax, the freezers, the unsold tubs and the interest.', [
        step('Milk, sugar and wages were taken off on the way to EBITDA.'),
        step('The other four use cash, and EBITDA does not see any of them.'),
      ]),
    }),
    {
      type: 'walk', title: `Follow the ${$(NOW.ebitda)}`,
      lines: [
        { say: `**Tax.** The company may first take off ${$(NOW.da)} of [[depreciation]], the wear on freezers it bought in earlier years. That leaves [[EBIT]] of ${$(NOW.ebit)}. A quarter of it is tax, so ${$(KEPT)} is left.`, math: `${n(NOW.ebit)} - ${n(NOW.taxes)} = ${n(KEPT)}` },
        { say: `**Depreciation goes back in.** It has done its job, which was to lower the tax. Nobody was paid for it this year.`, math: `${n(KEPT)} + ${n(NOW.da)} = ${n(KEPT + NOW.da)}` },
        { say: `**Freezers.** The company bought ${$(NOW.capex)} of them. ${$(NOW.da)} replaced the ones that wore out, and the rest went to new shops.`, math: `${n(KEPT + NOW.da)} - ${n(NOW.capex)} = ${n(KEPT + NOW.da - NOW.capex)}` },
        { say: `**Stock and unpaid bills.** To sell more, it keeps more tubs in the warehouse and waits for more shops to pay. That took ${$(NOW.workingCapital)} this year. It is the increase in [[net working capital]].`, math: `${n(KEPT + NOW.da - NOW.capex)} - ${n(NOW.workingCapital)} = ${n(NOW.flow)}` },
        { say: `The ${$(NOW.flow)} that is left is the [[unlevered free cash flow]]. Nobody who lent money has been paid yet.` },
      ],
    },
    play({
      title: `Now the last ${$(NOW.flow)}`,
      text: `The company owes ${$(LOAN)}. It pays 8% interest and pays back 9% of the loan each year. You can change the loan, and what it spends on freezers.`,
      dials: [dial('loan', 'The loan', 'usdm', LOAN, [0, 200, 20], 0), dial('freezers', 'Spent on freezers', 'usdm', NOW.capex, [10, 26, 2], 0)],
      work: (v) => {
        const y = year(GREW, v.freezers), l = afterLender(v.loan, y.flow), left = Math.abs(l.left) < 1e-9 ? 0 : l.left;
        return {
          out: [out('Free cash flow', y.flow, { strong: true }), out('Paid to the lender', l.paid), out('Tax the interest saved', l.saved), out('Added to the account', left)],
          say: !v.loan ? `There is no lender to pay, so all ${$(y.flow)} stays in the account.` : left < 0 ? `The lender takes more than the business makes, so the account goes down by ${$(-left)}.` : left > 0 ? `The business made ${$(y.flow)}. Once the lender is paid, ${$(left)} of it stays.` : 'Once the lender is paid nothing is left, so the account does not move.',
          chart: { kind: 'waterfall', unit: 'usdm', steps: [{ label: 'EBITDA', value: y.ebitda, total: true }, { label: 'Tax', value: -y.taxes }, { label: 'Freezers', value: -y.capex }, { label: 'Stock', value: -y.workingCapital }, { label: 'Free cash', value: y.flow, total: true }, { label: 'Lender', value: l.saved - l.paid }, { label: 'Left', value: left, total: true }] },
        };
      },
      goal: {
        text: `Add $10m or more to the account, and leave free cash flow at ${$(NOW.flow)}.`,
        done: (v) => { const { flow } = year(GREW, v.freezers); return same(flow, NOW.flow) && afterLender(v.loan, flow).left > 10 - 1e-9; },
        hint: 'One dial changes what the business makes. The other one changes who gets it.',
        after: `The loan decides who gets the cash, and the business makes the same ${$(NOW.flow)} either way. That is why a DCF stops before interest: free cash flow is what the business makes for lenders and shareholders together.`,
      },
    }),
    scene(
      ['renata', `Its tax return says ${$((NOW.ebit - OWED.interest) * TAX)}. You charged it ${$(NOW.taxes)}. Which one is wrong?`],
      ['theo', `Neither. It really paid ${$((NOW.ebit - OWED.interest) * TAX)}, because ${$(OWED.interest)} of interest took ${$(OWED.saved)} off the bill. I work out the tax as if there were no loan.`],
      ['renata', 'Why pretend?'],
      ['dana', `Because that ${$(OWED.saved)} is counted somewhere else. The discount rate uses the cost of debt after tax. If the saving were in the cash flow too, it would be counted twice.`],
    ),
    ask((rng) => {
      const c = until(rng, (r) => { const ebitda = r.step(60, 160, 10), da = r.step(10, 40, 5); return { revenue: r.step(250, 700, 50), ebitda, da, ebit: ebitda - da, capex: da + r.pick([5, 10, 15, 20]), nwc: r.pick([3, 4, 5, 6, 8]) }; }, (d) => whole(d.ebit * TAX) && d.ebit > 30 && d.ebitda / d.revenue > 0.14 && d.ebitda / d.revenue < 0.33 && d.ebit * 0.75 + d.da - d.capex - d.nwc > 10);
      const tax = c.ebit * TAX, flow = c.ebit - tax + c.da - c.capex - c.nwc;
      return {
        kind: 'number', seconds: 75,
        prompt: `Your turn, the way it is asked. “Revenue is ${$(c.revenue)} and cash costs are ${$(c.revenue - c.ebitda)}. Depreciation is ${$(c.da)}, capital spending is ${$(c.capex)}, and working capital goes up by ${$(c.nwc)}. The tax rate is 25%.”`,
        fields: [
          field('tax', 'Tax to charge', tax, 'usdm', { traps: [trap(c.ebitda * TAX, `You taxed EBITDA. Take the ${$(c.da)} of depreciation off first.`)] }),
          field('flow', 'Unlevered free cash flow', flow, 'usdm', { traps: [
            trap(flow - c.da, 'Depreciation lowered the tax, and then it has to go back in. Nobody was paid for it.'),
            trap(flow + 2 * c.nwc, 'You added the increase in working capital. More cash is tied up, so it comes off.'),
            trap(flow - c.da * TAX, 'You taxed EBITDA. Depreciation comes off before the tax.'),
            trap(flow + c.capex, 'The new equipment still has to be paid for.'),
          ] }),
        ],
        hints: ['Revenue less cash costs is EBITDA. Take depreciation off and you have EBIT, which is what is taxed.', 'EBIT less tax, plus depreciation, less capital spending, less the increase in working capital.'],
        solution: solution(`${$(flow)}, after charging ${$(tax)} of tax.`, [
          step('EBITDA, and then EBIT.', `${c.revenue} - ${c.revenue - c.ebitda} - ${c.da} = ${c.ebit}`),
          step('Tax on EBIT, as if there were no loan.', `${c.ebit} * 25% = ${tax}`),
          step('Put depreciation back, and pay for equipment and working capital.', `${c.ebit} - ${tax} + ${c.da} - ${c.capex} - ${c.nwc} = ${flow}`),
        ]),
      };
    }),
    play({
      title: 'The same company, growing slower or faster',
      text: `Go back to the start of the year, when sales were ${$(BEFORE)}. You choose how fast they grow. Each new dollar of sales needs ${n(NEW * 100)} cents of new freezers, and ${n(TIED * 100)} cents of stock and unpaid bills. EBITDA stays at 20% of sales. The freezers that wear out each year come to 4% of sales, and they are replaced.`,
      dials: [dial('growth', 'Sales growth', 'pct', GREW, [0, 0.35, 0.05], 0)],
      work: (v) => {
        const y = year(v.growth), more = y.revenue - BEFORE;
        return {
          out: [out('EBITDA', y.ebitda), out('Spent on freezers', y.capex), out('Into stock and bills', y.workingCapital), out('Free cash flow', y.flow, { strong: true })],
          say: more < 1e-9 ? 'Sales stay level, so the company only replaces the freezers that wear out.' : `Sales grow by ${$(more)}. That takes ${$(more * (NEW + TIED))} of new freezers, stock and unpaid bills this year.`,
          chart: { kind: 'bar', title: 'Free cash flow at each rate of growth', labels: GROWTHS.map((g) => pct(g, 0)), values: GROWTHS.map((g) => year(g).flow), unit: 'usdm', highlight: Math.round(v.growth / 0.05) },
        };
      },
      goal: {
        text: `Get free cash flow up to ${$(LEVEL.flow)}.`,
        done: (v) => year(v.growth).flow > LEVEL.flow - 1e-9,
        hint: 'Faster growth raises EBITDA. Look at what it does to the two lines under it.',
        after: `With no growth, EBITDA is ${$(NOW.ebitda - LEVEL.ebitda)} lower and free cash flow is ${$(LEVEL.flow - NOW.flow)} higher. This year, growing takes more cash than it brings in. So when free cash flow is low, ask whether the cash went into growing or into standing still.`,
      },
    }),
    ask({
      kind: 'order', seconds: 45,
      prompt: 'Free cash flow is where the most common question starts: “Walk me through a DCF.” Put the steps in order.',
      items: ['Forecast unlevered free cash flow for about five years', 'Put a value on all the years after that', 'Discount both to today at the WACC', 'Take off net debt to get to the value of the shares', 'Divide by the diluted shares'],
      solution: solution('Forecast the cash, value the later years, discount both, take off net debt, divide by the shares.', [
        step('The first three give [[enterprise value]], because the cash belongs to lenders and shareholders. [[WACC]] is the return they want between them.'),
        step('Lenders are owed their part first, so net debt comes off. What is left belongs to the shares.'),
      ]),
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 75,
      prompt: `Out loud, with the ice cream company’s numbers. “EBITDA is ${$(NOW.ebitda)}. Walk me down to unlevered free cash flow. And why is there no interest in it?”`,
      show: [facts([fact('EBITDA', NOW.ebitda, 'usdm', 0), fact('Depreciation', NOW.da, 'usdm', 0), fact('Capital spending', NOW.capex, 'usdm', 0), fact('Increase in working capital', Math.round(NOW.workingCapital), 'usdm', 0), fact('Tax rate', TAX, 'pct', 0)])],
      points: [
        { id: 'tax', must: true, text: `Takes off ${$(NOW.da)} of depreciation to get EBIT of ${$(NOW.ebit)}, and taxes that: ${$(NOW.taxes)}.` },
        { id: 'back', text: 'Puts the depreciation back, because it used no cash.' },
        { id: 'uses', must: true, text: `Takes off ${$(NOW.capex)} of capital spending and the ${$(NOW.workingCapital)} that went into working capital, and lands on ${$(NOW.flow)}.` },
        { id: 'interest', must: true, text: 'Interest is left out because the cash belongs to lenders and shareholders together, and the discount rate already counts what lenders want.' },
      ],
      solution: solution(`I take ${$(NOW.da)} of depreciation off the ${$(NOW.ebitda)}, so EBIT is ${$(NOW.ebit)}. Tax at 25% is ${$(NOW.taxes)}, which leaves ${$(KEPT)}. Depreciation used no cash, so I add the ${$(NOW.da)} back. Then I take off ${$(NOW.capex)} of capital spending and ${$(NOW.workingCapital)} that went into working capital. That leaves ${$(NOW.flow)}. Interest isn’t in there because this is the cash for lenders and shareholders together. What lenders want is already in the discount rate.`, [step('Tax on EBIT, depreciation back in, then equipment and working capital. Then say whose cash it is.')]),
      follow: [
        { ask: `What if I give you net income of ${$((NOW.ebit - OWED.interest) * (1 - TAX))} instead?`, answer: `I first put the interest back after tax: ${$(OWED.interest)} less the ${$(OWED.saved)} of tax it saved, so ${$(OWED.interest - OWED.saved)}. That gives ${$(KEPT)}, the same profit as before. The rest is the same, and I land on ${$(NOW.flow)} again.` },
        { ask: 'Free cash flow is much lower than EBITDA. Is that bad?', answer: 'It depends on where the cash went. If it paid for growth that earns a good return, that is fine. If the company needs all of it just to keep going, EBITDA makes it look better than it is.' },
      ],
    }),
    keep('Free cash flow is EBIT less tax, plus depreciation, less capital spending, less the increase in working capital. It stops before interest, because it belongs to everybody who paid for the business.'),
  ],
};
