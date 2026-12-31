/** A company sold for less than it owes: who is paid, what each lender charges for its place in line, and the promise that breaks long before a payment is missed. */
import { sum } from '~/core/num';
import { shareOut, type Claim } from '~/finance/credit/waterfall';
import { runLbo } from '~/finance/lbo';
import { $, ask, dial, fact, facts, field, keep, options, out, pct, play, scene, solution, step, text, trap, until, x, type Lesson, type Rng } from './_kit';

/** The bowling alleys: three lenders, first in line first, and what the fund put in behind them. */
const LINE: (Claim & { name: string; rate: number })[] = [
  { id: 'loan', name: 'Term loan', kind: 'secured', owed: 150, rate: 0.08 },
  { id: 'notes', name: 'Notes', kind: 'senior', owed: 70, rate: 0.1 },
  { id: 'mezz', name: 'Mezzanine debt', kind: 'subordinated', owed: 40, rate: 0.125 },
];
const [LOAN, NOTES, MEZZ] = LINE, OWES = sum(LINE.map((c) => c.owed)), PUT = 140, SOLD = 190, SAFE = LOAN.owed + NOTES.owed;
const paid = (price: number) => shareOut(LINE, price), told = paid(SOLD);

/** Who is whole at this price, who is short, and who gets nothing. */
function story(price: number): string {
  const p = paid(price);
  if (p.loan < LOAN.owed) return price ? `The term loan takes all of it and is still ${$(LOAN.owed - p.loan)} short. Nobody else gets anything.` : 'Nobody wants the company, so nobody gets anything.';
  if (p.common > 0) return `Every lender is paid in full. The fund gets what is left, ${$(p.common)}${p.common < PUT ? `, on the ${$(PUT)} it put in` : ''}.`;
  if (p.mezz === MEZZ.owed) return 'Every lender is paid in full, and nothing is left for the fund.';
  if (p.mezz > 0) return `The term loan and the notes are paid in full. The mezzanine lenders get ${$(p.mezz)} of their ${$(MEZZ.owed)}, and the fund gets nothing.`;
  if (p.notes === NOTES.owed) return 'The term loan and the notes are paid in full, and nobody behind them gets anything.';
  return p.notes > 0 ? `The term loan is paid in full. The notes get ${$(p.notes)} of their ${$(NOTES.owed)}, and nobody behind them gets anything.` : 'The term loan is paid in full, and there is nothing left for anybody else.';
}

/** The same company in a year when nothing is sold. The loans are the ones above, and the contract says at most six times EBITDA. */
const LIMIT = 6, SPEND = 8, REVENUE = 250, NORMAL = 50;
const yearAt = (ebitda: number) => runLbo({
  revenue: REVENUE, ebitda: NORMAL, price: 8, debt: LINE.map((c) => ({ id: c.id, name: c.name, kind: 'seniorNotes' as const, amount: c.owed, rate: c.rate })),
  plan: { margin: ebitda / REVENUE, capex: SPEND / REVENUE, depreciation: SPEND / REVENUE, sweep: 0 }, covenants: [{ kind: 'leverage', limit: LIMIT }], exit: { year: 1 },
}).years[0];

const another = (rng: Rng) => until(rng, (r) => {
  const loan = r.step(100, 300, 20), notes = r.step(40, 160, 20), put = r.step(80, 200, 20), price = r.step(120, 480, 20);
  return { loan, notes, put, price, got: shareOut([{ id: 'loan', kind: 'secured', owed: loan }, { id: 'notes', kind: 'senior', owed: notes }], price) };
}, (d) => d.price > d.loan && d.put !== d.price - d.loan && d.price < d.loan + d.notes + d.put && Math.abs(d.price - d.loan - d.notes) >= 20 && d.notes < d.loan);

export const lesson: Lesson = {
  id: 'lbo.debt',
  title: `It sold for ${$(SOLD)} and owed ${$(OWES)}. Who got paid?`,
  blurb: 'Lenders stand in a line. See who is paid first, what the last ones charge for it, and what makes all of them nervous.',
  minutes: 9,
  steps: [
    text(`A fund bought a chain of bowling alleys. It put in ${$(PUT)} of its own money, and the company borrowed the rest from three lenders: ${$(LOAN.owed)} as a term loan, ${$(NOTES.owed)} as notes, which are a kind of bond, and ${$(MEZZ.owed)} as mezzanine debt.\n\nThen people stopped bowling. Today the company was sold for ${$(SOLD)}, and it owes ${$(OWES)}. Three lenders and the fund are on the phone, and all four want their money.`),
    ask({
      kind: 'choice', seconds: 35,
      prompt: `How is the ${$(SOLD)} shared out?`,
      options: options(`The term loan gets ${$(told.loan)}, the notes get ${$(told.notes)}, and the others get nothing`, 'They are paid in order. The next in line gets something only when the one in front has everything.', [
        [`Each lender gets ${pct(SOLD / OWES, 0)} of what it is owed, and the fund gets nothing`, 'That would be so if they all had the same place in line. They agreed on an order on the day they lent the money.'],
        [`The fund gets its ${$(PUT)} back first, and the lenders share the other ${$(SOLD - PUT)}`, 'The fund owns the company, and that puts it last. Owners get what is left when the lenders are paid.'],
        [`The mezzanine lenders are paid first, because they charged the highest rate`, 'It is the other way around. They charged the most because they are the last of the lenders to be paid.'],
      ]),
      solution: solution(`The term loan is whole, the notes get ${$(told.notes)}, and it stops there.`, [
        step(`The term loan is first in line and takes all it is owed.`, `${$(SOLD)} - ${$(LOAN.owed)} = ${$(SOLD - LOAN.owed)}`),
        step(`The notes are next. They are owed ${$(NOTES.owed)} and only ${$(told.notes)} is left.`),
        step('The mezzanine lenders and the fund get nothing.'),
      ]),
    }),
    play({
      title: 'Down the line',
      text: 'Sell the company for more, or for less, and watch where the money stops.',
      dials: [dial('price', 'The company sells for', 'usdm', SOLD, [0, 440, 10], 0)],
      work: ({ price }) => {
        const p = paid(price), got = [...LINE.map((c) => p[c.id]), p.common], owed = [...LINE.map((c) => c.owed), PUT];
        return {
          out: [...LINE.map((c) => out(`${c.name}, owed ${$(c.owed)}`, p[c.id], { decimals: 0 })), out(`The fund, put in ${$(PUT)}`, p.common, { decimals: 0 })],
          say: story(price),
          chart: { kind: 'stack', unit: 'usdm', labels: ['Term loan', 'Notes', 'Mezzanine', 'The fund'], series: [{ name: 'Got back', values: got }, { name: 'Lost', values: got.map((g, i) => Math.max(0, owed[i] - g)) }] },
        };
      },
      goal: {
        text: 'The people who hold the notes want to know how low the price can go before they lose a dollar. Find that price.',
        done: ({ price }) => price === SAFE,
        hint: 'Who has to be paid in full before the notes are? Who does not?',
        after: `At ${$(SAFE)} the term loan and the notes are both whole. By then the ${$(MEZZ.owed)} of mezzanine debt and the fund’s ${$(PUT)} are already gone. The money behind a lender is what protects it, and that is why every lender asks how much there is.`,
      },
    }),
    {
      type: 'show',
      text: 'Everybody knew their place in line on the day they lent the money, and they charged for it.',
      block: { type: 'table', head: ['In line', 'Wants a year', 'Loses when it sells below'], rows: [...LINE.map((c, i) => [c.name, pct(c.rate), $(sum(LINE.slice(0, i + 1).map((y) => y.owed)))]), ['The fund', 'about 20%', $(OWES + PUT)]] },
      after: 'Each step down the line loses sooner and asks for more. What puts the term loan first is a claim on the buildings and the lanes themselves. That is what [[secured debt|secured]] means.',
    },
    ask({
      kind: 'match', seconds: 60,
      prompt: 'Here are the kinds of debt you will be asked about, from the first in line to the last. Match each one to what it is.',
      pairs: [
        { left: 'Revolver', right: 'A credit line for the months when cash runs short' },
        { left: 'Term loan A', right: 'A bank loan, with a good part repaid every year' },
        { left: 'Term loan B', right: 'Sold to funds, with 1% repaid a year and the rest at the end' },
        { left: 'Notes', right: 'Bonds with a fixed rate, all repaid at the end' },
        { left: 'Mezzanine debt', right: 'Last of the lenders, and often gets a small share of the equity too' },
      ],
      solution: solution('The first three are loans with a claim on the assets. The other two usually have none.', [
        step('A [[revolver]] is usually empty on the day of the deal. The company draws on it and pays it back, like a credit card.'),
        step('The letters A and B say who lends and how it is repaid. The two usually have the same place in line.'),
        step('Notes and mezzanine debt wait longer and stand further back, so they cost more.'),
      ]),
    }),
    ask((rng) => {
      const d = another(rng), whole = d.price >= d.loan + d.notes, debt = d.loan + d.notes;
      return {
        kind: 'number', seconds: 60,
        prompt: `Another company sells for ${$(d.price)}. Who gets what?`,
        show: [facts([fact('Term loan, first in line', d.loan, 'usdm'), fact('Notes, next in line', d.notes, 'usdm'), fact('The fund put in', d.put, 'usdm')])],
        fields: [
          field('notes', 'The notes get', d.got.notes, 'usdm', { traps: [trap((d.price * d.notes) / debt, 'That shares the money out evenly. The term loan is paid in full first.'), ...(whole ? [trap(d.price - d.loan, `They are only owed ${$(d.notes)}. Lenders never get more than that.`)] : [trap(d.notes, 'There is not enough left for that once the term loan is paid.')])] }),
          field('fund', 'The fund gets', d.got.common, 'usdm', { traps: [trap(d.put, 'The fund gets what is left, whatever it put in.'), trap(d.price - d.loan, 'The notes come before the fund too.')] }),
        ],
        hints: ['Start with the price and go down the line, taking off what each one is owed.'],
        solution: solution(`The notes get ${$(d.got.notes)} and the fund gets ${d.got.common ? $(d.got.common) : 'nothing'}.`, [
          step('The term loan first.', `${$(d.price)} - ${$(d.loan)} = ${$(d.price - d.loan)}`),
          whole ? step(`That covers the notes, and the fund gets the rest.`, `${$(d.price - d.loan)} - ${$(d.notes)} = ${$(d.got.common)}`) : step(`The notes are owed ${$(d.notes)}, which is more than that. They take all of it, and nothing is left for the fund.`),
        ]),
      };
    }),
    scene(
      ['renata', 'Now go back two years. Nobody has sold anything, and people are only starting to stay away. When do the lenders get nervous?'],
      ['theo', 'When the company misses a payment?'],
      ['dana', `Long before that. The contract says that debt may not be more than ${LIMIT} times EBITDA, and the lenders check it every quarter. Take EBITDA down and see what gives first.`],
    ),
    play({
      title: 'What gives first',
      text: `In a normal year the bowling alleys make ${$(NORMAL)} of EBITDA. They owe ${$(OWES)}, pay ${$(yearAt(NORMAL).interest)} of interest, and spend ${$(SPEND)} on lanes and machines.`,
      dials: [dial('ebitda', 'EBITDA this year', 'usdm', NORMAL, [26, 60, 2], 0)],
      work: ({ ebitda }) => {
        const y = yearAt(ebitda), broken = !y.tests[0].ok, short = y.freeCash < -1e-9;
        return {
          out: [out('Interest', y.interest, { decimals: 1 }), out('Cash after every bill', y.freeCash, { decimals: 1 }), out('Debt to EBITDA', y.stats.leverage!, { unit: 'x', decimals: 1, strong: true }), out('The most the contract allows', LIMIT, { unit: 'x', decimals: 1, linked: true })],
          say: short ? `Now the company is ${$(-y.freeCash)} short, and it broke its promise long before this.`
            : broken ? `Every bill is paid${y.freeCash > 1e-9 ? `, with ${$(y.freeCash)} to spare` : ', with nothing to spare'}. But the debt is ${x(y.stats.leverage!)} EBITDA, and the contract allows ${x(LIMIT)}.`
            : `Every bill is paid, with ${$(y.freeCash)} to spare, and the debt is within what the contract allows.`,
        };
      },
      goal: {
        text: 'Take EBITDA down until the first thing goes wrong, and stop there.',
        done: ({ ebitda }) => { const y = yearAt(ebitda); return !y.tests[0].ok && y.freeCash >= -1e-9; },
        hint: 'Watch two lines: the cash after every bill, and the debt next to what the contract allows.',
        after: 'The company has paid everybody and has still broken a promise. That kind of promise is a [[covenant]]. The lenders could now ask for all their money back. Most of the time they agree to wait, for a fee, a higher rate, or new money from the fund. One thing is left out here: US law lets a large company deduct only about 30% of its EBITDA in interest, so the real tax bill would be higher.',
      },
    }),
    ask((rng) => {
      const d = until(rng, (r) => { const limit = r.pick([5, 6]), debt = r.step(200, 480, 20), ebitda = r.step(30, 80, 5); return { limit, debt, ebitda, cure: debt - limit * ebitda, line: debt / limit }; }, (v) => v.cure >= 10 && v.cure <= 0.2 * v.debt && Number.isInteger(v.line));
      return {
        kind: 'number', seconds: 60,
        prompt: `A company owes ${$(d.debt)}, and its contract allows ${d.limit} times EBITDA. EBITDA has dropped to ${$(d.ebitda)}. How low could it have gone without breaking the promise? And how much of the debt would have to be paid off to get back to ${d.limit} times?`,
        fields: [
          field('line', 'The lowest EBITDA allowed', d.line, 'usdm', { traps: [trap(d.ebitda * d.limit, 'That is the most debt it may have now. Turn it around: which EBITDA carries the debt it has?')] }),
          field('cure', 'Debt to pay off', d.cure, 'usdm', { traps: [trap(d.line - d.ebitda, `That is how much EBITDA is missing. Each dollar of it carries ${d.limit} dollars of debt.`)] }),
        ],
        hints: ['Debt divided by EBITDA may be at most the limit.'],
        solution: solution(`EBITDA of ${$(d.line)}, and ${$(d.cure)} of debt.`, [
          step('The EBITDA that this much debt needs.', `${$(d.debt)} // ${d.limit} = ${$(d.line)}`),
          step(`The debt that ${$(d.ebitda)} can carry.`, `${d.limit} * ${$(d.ebitda)} = ${$(d.limit * d.ebitda)}`),
          step('The difference has to go.', `${$(d.debt)} - ${$(d.limit * d.ebitda)} = ${$(d.cure)}`),
          step(`In most US contracts the fund has a cheaper way. It puts in the ${$(d.line - d.ebitda)} of EBITDA that is missing, and its money counts as EBITDA in the test.`),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 75,
      prompt: 'Out loud. “What kinds of debt go into an LBO, from the safest to the riskiest?”',
      points: [
        { id: 'order', must: true, text: 'The order: revolver and term loans, then notes, then mezzanine debt.' },
        { id: 'first', must: true, text: 'The first ones have a claim on the company’s assets and are paid first.' },
        { id: 'price', must: true, text: 'Each step down costs more, because it loses money sooner.' },
        { id: 'example', text: `An example, such as ${$(SOLD)} for a company that owes ${$(OWES)}.` },
        { id: 'fund', text: 'The fund is last in line, after every lender.' },
      ],
      solution: solution(`First the revolver and the term loans. They have a claim on the company’s assets, so they are paid first and cost the least. Then notes, usually without any claim on assets. Last is mezzanine debt, which costs the most and may get a small share of the equity. The fund is last in line, after all of them. Say a company owes ${$(LOAN.owed)}, ${$(NOTES.owed)} and ${$(MEZZ.owed)} and sells for ${$(SOLD)}. The loan gets all of its money, the notes get ${$(told.notes)}, and the rest get nothing.`, [step('Say the order, say why the price goes up, and then prove it with one sale.')]),
      follow: [
        { ask: 'Do all lenders check the debt against EBITDA every quarter?', answer: 'No. Many loans to smaller companies have that test. Most large loans that are sold to investors only have one that is checked when the company wants to do something, such as borrow more or pay a dividend.' },
        { ask: 'The company has spare cash. Which debt does it pay off first?', answer: 'The revolver first, if it has drawn on it. After that usually the term loan, although it costs less than the notes. Its contract asks for the spare cash, and notes often cost a penalty to repay early.' },
        { ask: 'How do you decide how much debt a company can carry?', answer: 'I start with what lenders give similar companies, as a number of times EBITDA. Then I take a bad year and check that the company can still pay interest, tax and the spending it cannot put off.' },
      ],
    }),
    keep('Lenders are paid in order, and each step down the line charges more because it loses sooner. A promise in the contract can break long before a payment is missed.'),
  ],
};
