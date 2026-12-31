/** A chain of movie theaters owes $400m and is worth $220m. Pay the line from the front, find the layer where the money runs out, and see what a long case costs. */
import { sevenOrEleven, waterfall, type Claim } from '~/finance/credit/waterfall';
import { $, ask, dial, field, keep, options, out, play, scene, solution, step, text, trap, type Lesson } from './_kit';

/** First in line first. The value is that of the whole chain, kept open. */
const LOAN = 120, BONDS = 200, JUNIOR = 80, OWED = LOAN + BONDS + JUNIOR, WORTH = 220;
const CLAIMS: Claim[] = [{ id: 'loan', kind: 'secured', owed: LOAN }, { id: 'bonds', kind: 'senior', owed: BONDS }, { id: 'junior', kind: 'subordinated', owed: JUNIOR }];
const cents = (share: number) => `${Math.round(share * 100)} cents`;
function split(value: number) {
  const { rows } = waterfall(CLAIMS, value), [loan, bonds, junior, owner] = rows.map((r) => r.paid);
  return { loan, bonds, junior, owner, /** The last ones in line who still get something. */ end: rows.reduce((at, r, i) => (r.paid > 0 ? i : at), 0) };
}
/** Closed and sold in pieces the chain brings $90m. Kept open it is worth more, but the case costs $5m a month. */
const PIECES = 90, MONTH = 5;
function stay(months: number) {
  const two = sevenOrEleven({ claims: CLAIMS, pieces: [{ name: 'Buildings, seats and screens', book: PIECES, brings: 1 }], costs: 0, running: WORTH, caseCosts: MONTH * months });
  return { left: two.running.value, loan: two.rows[0].running, bonds: two.rows[1].running, better: two.running.value - two.pieces.value };
}
const TODAY = split(WORTH), HIGH = 360;

export const lesson: Lesson = {
  id: 'mkts.rx',
  title: 'It owes $400m and is worth $220m. Who gets the keys?',
  blurb: 'Pay the line from the front, find the layer where the money runs out, and see what a long case costs.',
  minutes: 7,
  steps: [
    text(`A chain of movie theaters owes ${$(OWED)} and has missed a payment. Its advisers think that the whole chain is worth ${$(WORTH)}, with the theaters open and the staff at work.\n\nThis morning it filed for bankruptcy. The doors stay open, and nobody may collect until it is settled who gets what. The creditors stand in a line, and each one has to be paid in full before the next one gets anything. That is the [[absolute priority rule]].`),
    ask({
      kind: 'choice', seconds: 40,
      prompt: 'Who ends up with the chain?',
      show: [{ type: 'table', head: ['In line', 'Owed'], rows: [['1. A loan, with a claim on every theater', $(LOAN)], ['2. Bonds', $(BONDS)], ['3. Junior bonds, whose holders agreed to wait', $(JUNIOR)], ['4. The owner, with all of the shares', '']] }],
      options: options('The bondholders.', `The loan takes ${$(LOAN)}. The other ${$(TODAY.bonds)} is not enough for the bonds, so the bondholders get everything that is left, and that is the company.`, [
        ['The lenders behind the loan.', `They are first, so they are paid in full. Once they have their ${$(LOAN)}, the rest is not theirs.`],
        ['The junior bondholders.', 'They wait behind the bonds, and the bonds already use up everything that is left.'],
        ['The owner.', `She is last in line. She would keep something only if the chain were worth more than the ${$(OWED)} it owes.`],
      ]),
      solution: solution('The bondholders.', [
        step('The loan comes first, and it is paid in full.', `${$(WORTH)} - ${$(LOAN)} = ${$(TODAY.bonds)}`),
        step(`The bonds are next. They get what is left, and that is ${cents(TODAY.bonds / BONDS)} on the dollar.`, `${$(TODAY.bonds)} / ${$(BONDS)} = 50%`),
        step('Nothing is left for the junior bonds or for the owner.'),
      ]),
    }),
    play({
      title: 'Now change what it is worth',
      text: `The ${$(WORTH)} is an opinion. Somebody else will have another one. The debts stay as they are, so move the value and watch how far down the line the money gets.`,
      dials: [dial('value', 'The chain is worth', 'usdm', WORTH, [40, 480, 20], 0)],
      work: ({ value }) => {
        const s = split(value), got = [s.loan, s.bonds, s.junior, s.owner];
        return {
          out: ['The loan gets', 'The bonds get', 'The junior bonds get', 'The owner keeps'].map((label, i) => out(label, got[i], { strong: i === s.end })),
          say: [
            value < LOAN ? `The chain is worth less than the loan. The lenders get all of it, which is ${cents(s.loan / LOAN)} on the dollar, and there is nothing for anybody else.` : 'The chain is worth exactly what the loan is. The lenders get all of it, and there is nothing for anybody else.',
            value < LOAN + BONDS ? `The loan is paid in full. The bondholders get all the rest, which is ${cents(s.bonds / BONDS)} on the dollar.` : 'The loan and the bonds are paid in full, and there is nothing for anybody else.',
            value < OWED ? `The loan and the bonds are paid in full. The junior bondholders get ${cents(s.junior / JUNIOR)} on the dollar.` : 'Every creditor is paid in full, and there is nothing for the owner.',
            `Every creditor is paid in full, and the owner keeps the chain. After the debts it is worth ${$(s.owner)} to her.`,
          ][s.end],
        };
      },
      goal: {
        text: 'Find a value at which the lenders behind the loan get the whole company.',
        done: ({ value }) => value <= LOAN,
        hint: `They are owed ${$(LOAN)}, and nobody else gets anything until they have it.`,
        after: `At ${$(LOAN)} or less the loan uses up everything, so the lenders own the chain. The theaters are the same, and so are the debts. One number decides who owns them, and that is the number everybody will fight about.`,
      },
    }),
    scene(
      ['renata', `So the bondholders get a check for ${$(TODAY.bonds)}.`],
      ['theo', `Only if somebody buys the whole chain for cash. If nobody does, a new loan of ${$(LOAN)} repays the old one, because the theaters can carry that much. The rest of the value is handed over as shares, and the bondholders get all of them.`],
      ['dana', 'The layer where the money runs out is the [[fulcrum security]]. Find that one first. It tells you who will own the company.'],
    ),
    ask({
      kind: 'choice', seconds: 45,
      prompt: `The bondholders’ adviser tells the judge that the chain is worth ${$(WORTH)}. The junior bondholders’ adviser says ${$(HIGH)}. Why would the bondholders argue for the lower number?`,
      options: options('At the lower number they get all of the shares.', `At ${$(HIGH)} the bonds are paid in full and ${$(split(HIGH).junior)} belongs to the junior bondholders. At ${$(WORTH)} the junior bondholders get nothing.`, [
        ['At the lower number the loan is paid less.', `The loan is owed ${$(LOAN)}, and it is paid in full at either number.`],
        ['At the lower number the case costs less.', 'The lawyers are paid by the hour. A fight about the value makes the case cost more.'],
        ['Their adviser has the more careful model.', 'Both models can be defended. Each side shows the judge the one that suits it.'],
      ]),
      solution: solution('The lower number gives them the whole company.', [
        step(`Say the judge agrees with ${$(WORTH)}, and the chain turns out to be worth ${$(HIGH)}. The new loan is still ${$(LOAN)}, so the shares are worth more than the ${$(BONDS)} that the bondholders were owed.`, `${$(HIGH)} - ${$(LOAN)} = ${$(HIGH - LOAN)}`),
        step('So those near the front argue for a low value, and those behind them for a high one. They usually settle before the judge has to choose.'),
      ]),
    }),
    play({
      title: 'What does a long case cost?',
      text: `Staying open while the creditors agree on a plan is [[Chapter 11]]. Every month of it costs ${$(MONTH)}, for lawyers, advisers and customers who stay away, and that is paid before anybody in the line. The other way is [[Chapter 7]]: close today, and let a trustee sell the buildings, the seats and the screens for ${$(PIECES)}.`,
      dials: [dial('months', 'Months in Chapter 11', 'int', 0, [0, 30, 1])],
      work: ({ months }) => {
        const a = stay(months), spent = $(MONTH * months);
        return {
          out: [out('Left after the costs', a.left), out('The loan gets', a.loan), out('The bonds get', a.bonds, { strong: true }), out('More than in Chapter 7', a.better)],
          say: months === 0 ? `Kept open, the chain is worth ${$(WORTH)}. In pieces it brings ${$(PIECES)}, and the loan takes all of that.`
            : a.bonds > 0 ? `The case has cost ${spent}, and the bondholders have paid for all of it. The loan is still paid in full.`
              : a.left === LOAN ? `The case has cost ${spent}. The loan is still paid in full, and the bondholders get nothing.`
                : a.better > 0 ? `The case has cost ${spent}. The bondholders have nothing left to lose, so now the lenders pay for it.`
                  : a.better === 0 ? `The case has cost ${spent}. The lenders get no more than if the chain had closed on the first day.`
                    : `The case has cost ${spent}. The lenders would have done better if the chain had closed on the first day.`,
        };
      },
      goal: {
        text: 'Find the month in which the bondholders have nothing left.',
        done: ({ months }) => months === (WORTH - LOAN) / MONTH,
        hint: `On the first day they get ${$(TODAY.bonds)}, and every month costs ${$(MONTH)}.`,
        after: 'Twenty months, and until then the lenders did not lose a dollar. The costs come out of the layer where the money runs out, so the bondholders are the ones in a hurry. That is also why the junior bondholders, who would get nothing at this value, are often given a few shares to agree quickly. The bondholders may give away a part of what is theirs, if their group votes for it.',
      },
    }),
    ask({
      kind: 'match', seconds: 50,
      prompt: 'Five things a company in trouble can do. What is each one called?',
      pairs: [
        { left: 'Offer $70 of new bonds, due later, for each old $100', right: 'Exchange offer' },
        { left: 'Agree on a plan with most creditors, and then file', right: 'Prepackaged bankruptcy' },
        { left: 'File first, stay open, and work out a plan in court', right: 'Chapter 11' },
        { left: 'Borrow during the case, with the new loan paid first', right: 'DIP financing' },
        { left: 'Close, and let a trustee sell what there is', right: 'Chapter 7' },
      ],
      hints: ['One of them needs no court at all. In another the company is gone at the end.'],
      solution: solution('From the mildest to the hardest: an exchange offer, a prepackaged bankruptcy, Chapter 11, and Chapter 7.', [
        step('An [[exchange offer]] binds only the holders who accept. When a few refuse, the same plan can go through a short, [[prepackaged bankruptcy]].'),
        step('There a group of creditors has accepted if those who say yes hold at least two-thirds of the money that votes and are more than half of the voters. Once the judge approves the plan, it binds the others too.'),
        step('[[DIP financing]] pays wages and suppliers during the case. The court can put it ahead of almost everybody. It goes ahead of an older loan with collateral only if that lender agrees or is protected.'),
      ]),
    }),
    ask((rng) => {
      const loan = rng.pick([100, 150, 200]), bonds = rng.pick([200, 250, 400]), share = rng.pick([0.2, 0.3, 0.4, 0.6, 0.7]), costs = rng.pick([10, 20]), junior = rng.pick([50, 100]), value = Math.round(loan + bonds * share + costs);
      const paid = waterfall([{ id: 'costs', kind: 'admin', owed: costs }, { id: 'loan', kind: 'secured', owed: loan }, { id: 'bonds', kind: 'senior', owed: bonds }, { id: 'junior', kind: 'subordinated', owed: junior }], value).rows[2];
      return {
        kind: 'number', seconds: 60,
        prompt: `Another company is worth ${$(value)}. It owes ${$(loan)} on a loan with a claim on everything it has, ${$(bonds)} on bonds and ${$(junior)} on junior bonds. The case costs ${$(costs)}. What do the bondholders get?`,
        fields: [
          field('get', 'The bondholders get', paid.paid, 'usdm', { decimals: 0, traps: [trap(value - loan, 'That forgets the costs of the case. They are paid before anybody in the line.'), trap((value * bonds) / (loan + bonds + junior), 'That shares the value in proportion. Only creditors in the same place in the line share. The others wait.')] }),
          field('cents', 'Cents on the dollar', paid.recovery! * 100, 'num', { decimals: 0, traps: [trap(((value - loan) / bonds) * 100, 'That forgets the costs of the case.'), trap(paid.recovery!, 'That is in dollars. In cents it is a hundred times as much.')] }),
        ],
        hints: ['Costs, loan, bonds, junior bonds. Pay each one in full before you go on to the next.'],
        solution: solution(`${$(paid.paid)}, or ${cents(paid.recovery!)} on the dollar.`, [
          step('Pay the costs and the loan first.', `${$(value)} - ${$(costs)} - ${$(loan)} = ${$(paid.paid)}`),
          step(`The bonds are owed ${$(bonds)}, so the money runs out here.`, `${$(paid.paid)} / ${$(bonds)} = ${Math.round(paid.recovery! * 100)}%`),
          step('The junior bonds and the owners get nothing. The bondholders get the shares. By law a lender with a claim on everything comes even before the costs. In practice it lets a set amount go first, because the case cannot run without it.'),
        ]),
      };
    }),
    ask((rng) => {
      const [value, loan, bonds, junior, price] = rng.pick([[280, 160, 200, 50, 40], [330, 230, 250, 100, 30], [260, 140, 150, 60, 50], [400, 250, 300, 80, 30]]), left = value - loan, paid = (bonds * price) / 100;
      return {
        kind: 'recall', talk: 45, seconds: 80,
        prompt: `Your turn, out loud. “A company is worth ${$(value)}. It owes ${$(loan)} on a secured loan, ${$(bonds)} on bonds and ${$(junior)} on junior bonds. Who gets what, and who ends up owning it?”`,
        points: [
          { id: 'loan', must: true, text: `The loan is first, and it gets its ${$(loan)} in full.` },
          { id: 'bonds', must: true, text: `The bonds get the ${$(left)} that is left, or ${cents(left / bonds)} on the dollar.` },
          { id: 'rest', must: true, text: 'The junior bonds and the shareholders get nothing.' },
          { id: 'keys', must: true, text: 'The bondholders end up owning it, because they are paid in shares.' },
          { id: 'costs', text: 'In a real case the costs are paid first, so the bonds get a little less.' },
        ],
        solution: solution(`Go down the line until the money runs out. The secured loan is first and gets its ${$(loan)} in full. That leaves ${$(left)} for the bonds, which are owed ${$(bonds)}, so they get ${cents(left / bonds)} on the dollar. The junior bonds and the shareholders get nothing. The ${$(left)} isn’t cash. It is paid in shares of the new company, so the bondholders end up owning it. In a real case the lawyers are paid first, so the bonds get a little less. And everybody argues about the ${$(value)}, because it decides who gets the shares.`, [step('Loan, bonds, everybody else. Then who gets the shares, and then the costs.')]),
        follow: [
          { ask: 'What is the difference between Chapter 7 and Chapter 11?', answer: 'In Chapter 7 the company closes, and a trustee sells what it has and pays the line in order. In Chapter 11 it stays open, usually with the same managers, until there is a plan. A business that runs is usually worth more than its parts, so the creditors often do better in Chapter 11.' },
          { ask: `A fund buys all of those bonds at ${price} cents. What is it hoping for?`, answer: `It pays ${$(paid)} for shares worth ${$(left)}, and it controls the company. If the company is worth only ${$(loan)}, the loan takes everything and the ${$(paid)} is gone. So the fund has to be right about the value.` },
          { ask: 'Why would anyone lend to a company that is already bankrupt?', answer: `Because the court can let the new loan be paid first, and it pays well for a short time. Take the theaters. Without money for wages they close, and the lenders behind the loan get ${$(PIECES)} of their ${$(LOAN)}. With $30m of new money they stay open and are worth ${$(WORTH)}. The new lender gets its $30m back, and the old ones get all of their ${$(LOAN)}. So the old lenders often agree, or lend the money themselves.` },
        ],
      };
    }),
    keep('Pay the line from the front until the money runs out. The layer where it runs out gets the shares, so everybody fights about what the company is worth.'),
  ],
};
