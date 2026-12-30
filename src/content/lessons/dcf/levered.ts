/** Bowling alleys valued twice in one night, before the bank is paid and after it, and what happens to both numbers once the loan is paid back. */
import { apv, leveredDcf, valueDcf } from '~/finance/dcf';
import { wacc } from '~/finance/wacc';
import { $, ask, dial, fact, facts, field, keep, n, near, options, out, pct, play, range, solution, step, text, trap, until, whole, type Lesson } from './_kit';

const TAX = 0.25, EBIT = 120, LOAN = 400, INTEREST = 0.08, SHARES = 0.11, ALONE = 0.1;
/** The same money every year: before the bank is paid, and after it. */
const BEFORE = EBIT * (1 - TAX), PAID = LOAN * INTEREST * (1 - TAX), AFTER = BEFORE - PAID, FLOWS = range(5).map(() => BEFORE);
const VALUE = AFTER / SHARES, BOTH = wacc({ debt: LOAN, equity: VALUE, costOfDebt: INTEREST, costOfEquity: SHARES, tax: TAX }).value;
const WHOLE = valueDcf({ forecast: FLOWS, rate: BOTH, terminal: { growth: 0 } }).ev;
/** The loan at the start and at the end of each year, with so much paid back in each of the five. */
const loan = (back: number): number[] => range(6).map((i) => LOAN - back * i);
const dana = (back: number): number => leveredDcf({ forecast: FLOWS, tax: TAX, debt: loan(back), interestRate: INTEREST, growth: 0, costOfEquity: SHARES }).equity;
const parts = (back: number) => apv({ forecast: FLOWS, tax: TAX, debt: loan(back), interestRate: INTEREST, growth: 0, unleveredCost: ALONE });
const big = (x: number): string => n(x, 0);
const GONE = LOAN / 5, FOREVER = parts(0), REPAID = parts(GONE);

export const lesson: Lesson = {
  id: 'dcf.levered',
  title: `One analyst says ${$(WHOLE)}, another says ${$(VALUE)}. Both are right.`,
  blurb: 'Cash before the bank is paid, cash after it, and which rate goes with which.',
  minutes: 7,
  steps: [
    text(`Two analysts valued the same company last night, from the same forecast. It owns bowling alleys, and it makes the same money every year. It owes a bank ${$(LOAN)}, at ${pct(INTEREST)} interest.\n\nTheo’s page says ${$(WHOLE)}. Dana’s page says ${$(VALUE)}. Renata has read both of them twice, and she cannot find a mistake.`),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'How can both of them be right?',
      options: options('Theo valued the whole company, and Dana valued only the shares', `The ${$(LOAN)} between them is what the bank is owed.`, [
        ['Theo used a lower discount rate, and everybody may pick their own', 'His rate is lower. But a rate has to fit the cash it is used on, so nobody may just pick one.'],
        ['Theo looked at profit, and Dana looked at cash', 'Both of them used cash. A DCF always does.'],
        ['Dana was careful about the forecast, and Theo was hopeful', 'They used the same forecast.'],
      ]),
      solution: solution('They answered two different questions.', [
        step('Theo’s number belongs to the bank and the shareholders together. Dana’s belongs to the shareholders.', `${big(WHOLE)} - ${LOAN} = ${VALUE}`),
      ]),
    }),
    {
      type: 'walk', title: 'Two routes to the same shares',
      lines: [
        { say: `**Theo stops before the bank is paid.** The alleys make ${$(EBIT)} before interest and tax, and a quarter of it goes to tax. They buy as much equipment as wears out, so that cancels. This is [[unlevered free cash flow]].`, math: `${EBIT} - ${EBIT * TAX} = ${BEFORE}` },
        { say: `That cash is for the bank and the shareholders. Together they want ${pct(BOTH)}, which is the [[WACC]]. The cash never grows, so he divides by the rate.`, math: `${BEFORE} / ${pct(BOTH)} = ${big(WHOLE)}` },
        { say: `**Dana pays the bank first.** Interest is ${$(LOAN * INTEREST)}, and it saves ${$(LOAN * INTEREST * TAX)} of tax. What is left is [[levered free cash flow]].`, math: `${BEFORE} - ${LOAN * INTEREST} + ${LOAN * INTEREST * TAX} = ${AFTER}` },
        { say: `That cash is for the shareholders alone, and they want ${pct(SHARES)}, the [[cost of equity]]. The bank has been paid, so nothing comes off at the end.`, math: `${AFTER} / ${pct(SHARES)} = ${VALUE}` },
      ],
    },
    play({
      title: 'An intern mixes them up',
      text: 'This page starts with the cash that is left after the bank. Then it divides by the WACC, and takes off the loan.',
      dials: [dial('paid', 'Paid to the bank first', 'usdm', PAID, [0, PAID, PAID], 0), dial('rate', 'Discount rate', 'pct', BOTH, [BOTH, SHARES, 0.01], 0), dial('debt', 'Loan taken off last', 'usdm', LOAN, [0, LOAN, LOAN], 0)],
      work: (v) => {
        const cash = BEFORE - v.paid, value = cash / v.rate, points = Math.round(v.rate * 100);
        const rate = points === 9 ? 'at the rate the bank and the shareholders want together' : points === 11 ? 'at the rate shareholders want' : 'at a rate that nobody asked for';
        const bank = v.paid && v.debt ? ' The bank is paid twice.' : v.paid || v.debt ? '' : ' The bank’s part is still in there.';
        return {
          out: [out('Cash each year', cash, { decimals: 0 }), out('Divided by the rate', value, { decimals: 0 }), out('The shares', value - v.debt, { decimals: 0, strong: true })],
          say: `Cash for ${v.paid ? 'shareholders alone' : 'the bank and the shareholders'}, ${rate}.${bank}`,
        };
      },
      goal: {
        text: `Repair the page, so that the shares come to ${$(VALUE)}.`,
        done: (v) => Math.abs((BEFORE - v.paid) / v.rate - v.debt - VALUE) < 0.5,
        hint: 'Decide whose cash you start with. Then the rate and the last step have to fit those people.',
        after: `There are two ways. Start with the cash before the bank is paid, and the rest of the page is right. Or keep the cash after the bank, divide by ${pct(SHARES)}, and take nothing off. The intern’s two mistakes pull against each other: change only the rate, and the answer falls to ${near(AFTER / SHARES - LOAN)}, which is further off than before.`,
      },
    }),
    ask((rng) => {
      const c = until(rng, (r) => ({ value: r.step(300, 2000, 50), share: r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), kd: r.pick([0.06, 0.08]), ke: r.pick([0.1, 0.11, 0.12, 0.13, 0.14]) }), (d) => {
        const k = (1 - d.share) * d.ke + d.share * d.kd * (1 - TAX), debt = d.value * d.share, interest = debt * d.kd;
        return d.ke - d.kd > 0.03 - 1e-9 && whole((d.value * k) / (1 - TAX), d.value * k, debt, interest, interest * TAX, k * 1000) && d.value !== WHOLE;
      });
      const debt = Math.round(c.value * c.share), equity = c.value - debt, rate = wacc({ debt, equity, costOfDebt: c.kd, costOfEquity: c.ke, tax: TAX }).value, before = Math.round(c.value * rate), ebit = Math.round(before / (1 - TAX)), interest = Math.round(debt * c.kd), after = before - interest * (1 - TAX);
      return {
        kind: 'number', seconds: 80,
        prompt: 'Another company that makes the same money every year, and buys as much equipment as wears out. Go both ways, and see whether you land on the same value for the shares.',
        show: [facts([fact('EBIT', ebit, 'usdm', 0), fact('Tax rate', TAX, 'pct', 0), fact('Loan', debt, 'usdm', 0), fact('Interest on it', c.kd, 'pct', 0), fact('WACC', rate, 'pct', 1), fact('Cost of equity', c.ke, 'pct', 0)])],
        fields: [
          field('before', 'Cash before the bank is paid', before, 'usdm', { traps: [trap(ebit, 'That is before tax. Take a quarter of it off.')] }),
          field('after', 'Cash after the bank is paid', after, 'usdm', { traps: [trap(before - interest, 'The interest also saves tax, so it costs only 75% of itself.'), trap(before - debt, 'The loan itself stays. Only the interest is paid each year.')] }),
          field('shares', 'Value of the shares', equity, 'usdm', { traps: [trap(c.value, 'That is the whole company. The loan still has to come off.'), trap(after / rate, 'You put the WACC on cash that belongs to shareholders. They want the cost of equity.'), trap(equity - debt, 'You took the loan off after the bank had been paid.')] }),
        ],
        hints: ['Interest costs 75% of itself, because it lowers the tax.', 'Cash before the bank goes with the WACC, and then the loan comes off. Cash after the bank goes with the cost of equity.'],
        solution: solution(`${$(before)} before the bank, ${$(after)} after it, and ${$(equity)} for the shares.`, [
          step('Before the bank, over the WACC, less the loan.', `${before} / ${pct(rate)} - ${debt} = ${big(equity)}`),
          step('What the bank gets, after the tax it saves.', `${interest} * 75% = ${n(interest * (1 - TAX))}`),
          step('After the bank, over the cost of equity.', `${n(after)} / ${pct(c.ke)} = ${big(equity)}`),
        ]),
      };
    }),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'Bankers go Theo’s way nearly every time. For which of these would you go Dana’s way?',
      options: options('A bank', 'It borrows from savers and lends the money on. Take the interest out, and there is no business left to value.', [
        ['A supermarket chain that owes a lot', 'Theo’s way works with any amount of debt, and he does not have to forecast the loans.'],
        ['A software company with no debt', 'With no debt, the two ways are the same.'],
        ['A steel maker with good and bad years', 'Those belong in the forecast. They do not change which way you go.'],
      ]),
      solution: solution('A bank. Insurance companies are valued this way too.', [
        step('You forecast what a bank can pay its shareholders, after it keeps back the capital that regulators ask for.'),
        step('Then you discount that at the cost of equity. The result is the value of the shares.'),
      ]),
    }),
    play({
      title: 'Now the loan is paid back',
      text: `Until now, the company owed ${$(LOAN)} forever. Let it pay some of that back in each of the next five years. Theo keeps his ${pct(BOTH)}, and Dana keeps her ${pct(SHARES)}.`,
      dials: [dial('back', 'Paid back each year', 'usdm', 0, [0, GONE, 10], 0)],
      work: (v) => {
        const theirs = dana(v.back), his = WHOLE - LOAN, left = LOAN - 5 * v.back;
        return {
          out: [out('The shares, says Theo', his, { decimals: 0 }), out('The shares, says Dana', theirs, { decimals: 0 }), out('They are apart by', Math.round(his) - Math.round(theirs), { decimals: 0, strong: true })],
          say: v.back ? `After five years the company owes ${left ? $(left) : 'nothing'}. Both of them still use the rates for a ${$(LOAN)} loan.` : 'The loan never changes, so both rates fit.',
        };
      },
      goal: {
        text: 'The bank wants all of its money back in five years. Set that, and look at the two.',
        done: (v) => Math.abs(v.back - GONE) < 1e-9,
        hint: `The company owes ${$(LOAN)}, and it has five years.`,
        after: `They are ${near(WHOLE - LOAN - dana(GONE))} apart, and now both are wrong. Theo’s rate counts the tax saved on ${$(LOAN)} of debt forever, so he is too high. Dana’s rate is what people want for shares with a big loan ahead of them. The loan is shrinking, so she is too low.`,
      },
    }),
    {
      type: 'walk', title: 'A way that needs no new rate every year',
      lines: [
        { say: `**Value the business as if it had no loan.** With no bank ahead of them, shareholders would want less: ${pct(ALONE)}.`, math: `${BEFORE} / ${pct(ALONE)} = ${n(FOREVER.unlevered.ev)}` },
        { say: `**Add the tax that the interest saves.** That is ${$(REPAID.shields[0].shield)} in the first year, and less each year as the loan goes down. Discounted at the loan’s ${pct(INTEREST)}, it comes to about ${near(REPAID.shieldValue)}.`, math: `${n(REPAID.unlevered.ev)} + ${n(REPAID.shieldValue, 0)} = ${n(REPAID.ev, 0)}` },
        { say: 'Take off the loan, and you have the shares.', math: `${n(REPAID.ev, 0)} - ${LOAN} = ${n(REPAID.equity, 0)}` },
        { say: `This is [[adjusted present value]], or APV. People use it when debt changes a lot, as in a buyout. If the loan stayed forever, it would save ${$(REPAID.shields[0].shield)} of tax every year, worth ${$(FOREVER.shieldValue)}, and you would be back at Theo’s ${$(WHOLE)}.` },
      ],
    },
    ask({
      kind: 'recall', talk: 40, seconds: 75,
      prompt: 'Out loud. “What’s the difference between a levered and an unlevered DCF?”',
      points: [
        { id: 'unlevered', must: true, text: 'Unlevered: cash before lenders are paid, at the WACC. It gives the value of the whole company.' },
        { id: 'bridge', must: true, text: 'Then net debt comes off to get to the shares.' },
        { id: 'levered', must: true, text: 'Levered: cash after interest and loan payments, at the cost of equity. It gives the value of the shares, and no debt comes off.' },
        { id: 'when', text: 'The unlevered one is the usual one. For banks and insurance companies you use the levered one.' },
      ],
      solution: solution(`It’s about whose cash you count. An unlevered DCF takes cash before lenders are paid, discounts it at WACC, and gives you the whole company. Then net debt comes off. A levered DCF takes what is left after interest and loan payments, discounts it at the cost of equity, and gives you the shares directly. Say a company makes ${$(BEFORE)} before its lenders and ${$(AFTER)} after them, and owes ${$(LOAN)}. At a ${pct(BOTH)} WACC, the ${$(BEFORE)} is worth ${$(WHOLE)}. Less the debt, that’s ${$(VALUE)}. At an ${pct(SHARES)} cost of equity, the ${$(AFTER)} is worth ${$(VALUE)} too.`, [step('Whose cash, which rate, whose value. Then one set of numbers that shows both.')]),
      follow: [
        { ask: 'Do the two always give the same answer?', answer: 'Only if the rates fit the debt. When debt goes up or down over the forecast, both rates should change with it, and hardly anybody does that. So in practice they come out a bit apart.' },
        { ask: 'Why do bankers prefer the unlevered one?', answer: 'You can compare companies that borrowed different amounts, and you do not have to guess which loans the company will take out or pay back.' },
      ],
    }),
    keep('Cash before lenders goes with the WACC and gives the whole company. Cash after lenders goes with the cost of equity and gives the shares, so never take the debt off twice.'),
  ],
};
