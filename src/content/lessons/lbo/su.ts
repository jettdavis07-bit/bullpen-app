/** The morning of the closing: what has to be paid, who pays it, and why the fund's check is always whatever is still missing. */
import { runLbo } from '~/finance/lbo';
import { $, ask, dial, fact, facts, field, keep, oneLoan, options, out, pct, play, scene, solution, step, text, trap, until, x, type Lesson, type Rng } from './_kit';

const EBITDA = 60, MULTIPLE = 8, TURNS = 5, TILL = 12, PRICE = EBITDA * MULTIPLE;
/** The day of the deal. The loan costs a fee, so a bigger loan makes the list of uses a little longer. */
const closing = (o: { turns?: number; stay?: number; note?: number } = {}) => {
  const loan = EBITDA * (o.turns ?? TURNS);
  return runLbo({
    revenue: 400, ebitda: EBITDA, price: MULTIPLE, dealFees: 0.025, minCash: TILL, rollover: o.stay ?? 0,
    debt: [{ ...oneLoan(loan, 0.08), fee: 0.02 }, ...(o.note ? [{ id: 'note', name: 'Seller note', kind: 'sellerNote' as const, amount: o.note, rate: 0.06 }] : [])],
  }).opening;
};
const line = (o: ReturnType<typeof closing>, id: string): number => [...o.uses, ...o.sources].find((l) => l.id === id)?.amount ?? 0;
const told = closing(), LOAN = line(told, 'loan'), ADVICE = line(told, 'dealFees'), FEE = line(told, 'financing'), CHECK = told.sponsor, SAID = PRICE - LOAN;
/** The table itself. `others` are the people who pay for part of it besides the lenders and the fund. */
const columns = (o: ReturnType<typeof closing>, others: [string, number][] = []) => ({
  type: 'table' as const, head: ['$ in millions', 'Amount'], totals: [4, 7 + others.length], decimals: others.length ? 1 : 0,
  rows: [['Price of the company', PRICE], ['Bankers and lawyers', line(o, 'dealFees')], ['Fee on the loan', line(o, 'financing')], ['Cash for the company', TILL], ['Total uses', o.total], ['Loan', line(o, 'loan')], ...others, ['The fund', o.sponsor], ['Total sources', o.total]],
});

/** The founder had a fifth of a company with no debt. */
const FIFTH = 0.2, WORTH = FIFTH * PRICE, NEEDS = FIFTH * CHECK;

const whole$ = { decimals: 0 } as const;
const another = (rng: Rng) => until(rng, (r) => {
  const ebitda = r.step(40, 120, 10), multiple = r.pick([7, 8, 9, 10]), turns = r.pick([4, 5]), fees = r.step(10, 30, 5), till = r.pick([5, 10, 15, 20]), price = ebitda * multiple, loan = ebitda * turns;
  return { ebitda, multiple, turns, fees, till, price, loan, total: price + fees + till, check: price + fees + till - loan };
}, (d) => d.fees >= 0.02 * d.price && d.fees <= 0.05 * d.price && d.check >= 0.35 * d.total && d.check <= 0.6 * d.total);

export const lesson: Lesson = {
  id: 'lbo.su',
  title: `${$(LOAN)} from lenders, ${$(SAID)} from you. Why is ${$(PRICE)} not enough?`,
  blurb: 'Everything that has to be paid on the day a deal closes, and who ends up paying it.',
  minutes: 7,
  steps: [
    text(`It is seven in the morning, and the deal closes today. Your fund is buying a company that makes cardboard boxes. It has ${$(EBITDA)} of [[EBITDA]], and the price is eight times that, ${$(PRICE)}. The lenders are sending ${$(LOAN)}. So last night you told your boss that the fund has to send the other ${$(SAID)}.\n\nThe lawyer calls. “I have ${$(PRICE)} here. That is not enough to close.”`),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'What did you leave out?',
      options: options('The fees, and cash for the company', `Bankers, lawyers and lenders want to be paid today, and the company needs money in the bank tomorrow. Here that is ${$(told.total - PRICE)}.`, [
        ['The first year of interest', 'The company pays that during the year, out of the cash it makes.'],
        ['The old loans of the company', `The price is for a company without debt. If there are old loans, the seller pays them off out of the ${$(PRICE)}.`],
        ['The tax on what the seller gains', 'That is the seller’s own bill, and it comes later.'],
      ]),
      solution: solution('The fees, and cash for the company to run on.', [step('Ask who has to be paid on the day. The seller is only the first on the list.')]),
    }),
    {
      type: 'walk', title: 'The two columns, in the order to fill them',
      lines: [
        { say: `**What has to be paid.** These are the uses. The price is ${$(PRICE)}. Bankers and lawyers cost ${$(ADVICE)}, the lenders charge ${$(FEE)} for making the loan, and ${$(TILL)} stays in the company, which has to pay wages tomorrow.`, math: `${PRICE} + ${ADVICE} + ${FEE} + ${TILL} = ${told.total}` },
        { say: `**What others bring.** These are the first of the sources. The lenders give five times EBITDA.`, math: `${TURNS} * ${EBITDA} = ${LOAN}` },
        { say: `**What is missing.** Nobody else pays the rest, so the fund does. Its check is ${$(CHECK)}, and you told your boss ${$(SAID)}.`, math: `${told.total} - ${LOAN} = ${CHECK}` },
        { say: 'This is the [[sources and uses]] table. The two totals always match, because the last number is worked out to make them match.', show: columns(told) },
      ],
    },
    ask((rng) => {
      const d = another(rng);
      return {
        kind: 'number', seconds: 70,
        prompt: `Another deal, and this time nobody is short on the day. How big is the fund’s check? And how big would it be if the lenders gave only ${x(d.turns - 1)} EBITDA?`,
        show: [facts([fact('EBITDA', d.ebitda, 'usdm'), fact('Multiple paid', d.multiple, 'x'), fact('Lenders give, times EBITDA', d.turns, 'x'), fact('All fees', d.fees, 'usdm'), fact('Cash the company needs', d.till, 'usdm')])],
        fields: [
          field('check', 'The fund’s check', d.check, 'usdm', { traps: [trap(d.price - d.loan, `That is only the price less the loan. The ${$(d.fees + d.till)} of fees and cash has to come from somebody.`), trap(d.total, 'That is everything that has to be paid. Take off what the lenders bring.')] }),
          field('less', `The check at ${x(d.turns - 1)}`, d.check + d.ebitda, 'usdm', { traps: [trap(d.check - d.ebitda, 'The loan got smaller, so the check gets bigger.')] }),
        ],
        hints: ['Add up everything that has to be paid first.'],
        solution: solution(`${$(d.check)}, and then ${$(d.check + d.ebitda)}.`, [
          step('The uses: price, fees and cash.', `${d.multiple} * ${$(d.ebitda)} + ${$(d.fees)} + ${$(d.till)} = ${$(d.total)}`),
          step('Less what the lenders bring.', `${$(d.total)} - ${d.turns} * ${$(d.ebitda)} = ${$(d.check)}`),
          step(`Every turn of debt that lenders take away is another ${$(d.ebitda)} for the fund to find.`),
        ]),
      };
    }),
    play({
      title: 'The fund cannot send that much',
      text: `Your boss calls back. The fund can send $160m today and not a dollar more. The lenders stop at five times EBITDA, and the price is agreed. But the managers own shares and could leave some of their money in, and the seller could wait for a part of the price.`,
      dials: [dial('turns', 'Loan, times EBITDA', 'x', TURNS, [3, 5, 0.5], 1), dial('stay', 'The managers leave in', 'usdm', 0, [0, 40, 10], 0), dial('note', 'The seller lends', 'usdm', 0, [0, 40, 10], 0)],
      work: ({ turns, stay, note }) => {
        const o = closing({ turns, stay, note }), owns = o.sponsorShare;
        return {
          out: [out('Total uses', o.total), out('Loan', line(o, 'loan')), out('The fund’s check', o.sponsor, { strong: true }), out('The fund owns', owns, { unit: 'pct', decimals: 0 })],
          say: stay && note ? `The managers now own ${pct(1 - owns, 0)} of the company, and the seller has to be paid back ${$(note)} with interest.`
            : stay ? `The managers put in ${$(stay)}, and that makes them owners of ${pct(1 - owns, 0)} of the company.`
            : note ? `The seller waits for ${$(note)} of the price. The company owes it, with interest, behind the other lenders.`
            : turns < TURNS ? `The lenders bring ${$(LOAN - line(o, 'loan'))} less and nobody else steps in, so the fund has to.`
            : 'Whatever nobody else pays is the fund’s check.',
          table: columns(o, [['Managers', stay], ['Seller lends', note]]),
        };
      },
      goal: {
        text: 'Get the fund’s check down to $160m. The price stays where it is.',
        done: ({ turns, stay, note }) => closing({ turns, stay, note }).sponsor <= 160 + 1e-6,
        hint: 'Leave the loan at five times. The managers and the seller can each bring some of it.',
        after: 'The deal did not get any cheaper. You found other people to pay for a part of it. Money from the managers costs you a part of the company, and money from the seller has to be paid back with interest.',
      },
    }),
    scene(
      ['renata', 'The lenders have one question before they send anything. How much of this is your own money?'],
      ['theo', `${$(CHECK)} of ${$(told.total)}, so ${pct(CHECK / told.total, 0)}. If the company turns out to be worth less, that money is lost before theirs.`],
      ['dana', `They lent ${$(LOAN)} on a company that cost ${$(PRICE)}. Its value can fall by more than a third before they lose a dollar. That is what they are asking about. Today many of them want the owners to put in half or more, so 41% looks thin.`],
    ),
    ask((rng) => {
      const price = rng.step(300, 700, 50), debt = rng.step(60, 160, 20), cash = rng.step(10, 50, 10), home = price - debt + cash;
      return {
        kind: 'number', seconds: 50,
        prompt: `Now the other side of the table. A seller agrees to ${$(price)}, “cash-free and debt-free”. The company has ${$(debt)} of loans and ${$(cash)} in the bank. What does the seller take home, before tax and fees?`,
        fields: [field('home', 'The seller takes home', home, 'usdm', { traps: [trap(price, 'That is the price of the company by itself. The loans have to be paid off out of it.'), trap(price - debt, `The seller also keeps the ${$(cash)} in the bank.`), trap(price + debt - cash, 'The signs are the wrong way around. The seller pays off the loans and keeps the cash.')] })],
        hints: ['Think of selling a house with a mortgage on it. Who pays off the mortgage?'],
        solution: solution(`${$(home)}.`, [step('The seller pays off the old loans out of the price and keeps the cash.', `${$(price)} - ${$(debt)} + ${$(cash)} = ${$(home)}`), step('The buyer gets a company with no loans and no cash, and puts its own on it. This is why the uses had a line for cash.')]),
      };
    }),
    play({
      title: 'The founder wants to stay in',
      text: `One of the managers is the founder, who owned 20% of the box company. It had no debt and no spare cash, so at ${$(PRICE)} that part is worth ${$(WORTH)}. The founder can take the money home, or leave some of it in the new company next to the fund.`,
      dials: [dial('stay', 'The founder leaves in', 'usdm', 0, [0, 96, 6], 0)],
      work: ({ stay }) => {
        const o = closing({ stay });
        return {
          out: [out('The founder takes home', WORTH - stay, whole$), out('Equity in the new company', o.equity, { ...whole$, linked: true }), out('The founder owns', 1 - o.sponsorShare, { unit: 'pct', decimals: 0, strong: true })],
          say: stay ? `${$(stay)} of the ${$(o.equity)} of equity is ${pct(stay / o.equity, 0)}.` : `The founder takes all ${$(WORTH)} home and owns nothing.`,
        };
      },
      goal: {
        text: 'The founder wants to own 20% again, as before. How much has to stay in?',
        done: ({ stay }) => Math.abs(stay - NEEDS) < 1e-6,
        hint: 'It is 20% of the new equity. That is a much smaller number than the price.',
        after: `${$(NEEDS)} is enough, and the founder takes ${$(WORTH - NEEDS)} home. Most of the price is borrowed now, so a dollar of equity buys a larger part of the company. It is also the first money to be lost. This is called a [[management rollover|rollover]].`,
      },
    }),
    ask({
      kind: 'recall', talk: 35, seconds: 75,
      prompt: '“What is a sources and uses table? And which number in it do you work out last?” Use the box company.',
      points: [
        { id: 'what', must: true, text: 'It lists where the money comes from on the day a deal closes, and where it goes.' },
        { id: 'match', must: true, text: 'The two sides are equal.' },
        { id: 'order', must: true, text: 'Uses first: the price, the fees and cash for the company. Then the loan. The fund’s check comes last, because it is what is still missing.' },
        { id: 'numbers', text: `Numbers that add up, such as ${$(told.total)} of uses, a loan of ${$(LOAN)} and a check of ${$(CHECK)}.` },
      ],
      solution: solution(`It shows where the money comes from on the day a deal closes, and where it goes, and the two sides are equal. Say the price is ${$(PRICE)}. Add ${$(ADVICE + FEE)} of fees and ${$(TILL)} of cash for the company, and the uses are ${$(told.total)}. Lenders bring ${$(LOAN)}. The fund’s check comes last, because it is whatever is still missing: ${$(CHECK)}.`, [step('Say the uses before the sources. The check cannot be worked out until you know what everything costs.')]),
      follow: [
        { ask: 'The lenders come back with $240m. What do you do?', answer: 'The simple answer is a bigger check from the fund, which lowers its return. Or somebody else brings the money: the seller waits for part of the price, the managers leave more in, or another lender adds a loan at a higher rate.' },
        { ask: 'What does the company’s balance sheet look like the next day?', answer: 'The old owners’ equity and the old loans are gone. The new loan and the new equity stand in their place. What was paid above the value of the net assets is mostly goodwill.' },
      ],
    }),
    keep('List everything that has to be paid on the day, take off what others bring, and the fund’s check is the rest. Fees and cash that were forgotten end up on that check.'),
  ],
};
